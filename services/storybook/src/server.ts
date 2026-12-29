import {browserAdapter} from '@protopipe/frontend-runtime/browser';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Collection, Selection } from './models.ts';
import http from 'node:http';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { discover, publicCatalog, resolveFile } from './catalog.ts';
import { Store, InvalidSelection, Unavailable } from './store.ts';

const serviceRoot = fileURLToPath(new URL('../', import.meta.url));
export const defaultSources = [path.resolve(serviceRoot, '../examplefrontendapplication/dist')];
const mime: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
function sendFile(res: ServerResponse, file: string) {
  res.setHeader('Content-Type', `${mime[path.extname(file)] || 'application/octet-stream'}; charset=utf-8`);
  res.end(fs.readFileSync(file));
}
const checksum = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

function replayManifest(root: string, id: string): Record<string, string> {
  const manifest = fs.readFileSync(resolveFile(root, 'manifest.json'));
  if (checksum(manifest) !== id) throw new Unavailable('The design check recording has changed.');
  return JSON.parse(manifest.toString()) as Record<string, string>;
}

function replayFile(root: string, files: Record<string, string>, resource: string) {
  if (!Object.hasOwn(files, resource)) throw new Unavailable('The recorded resource is unavailable.');
  const file = resolveFile(root, resource);
  const bytes = fs.readFileSync(file);
  if (checksum(bytes) !== files[resource]) throw new Unavailable('The design check recording has changed.');
  return { file, bytes };
}
async function body(req: IncomingMessage): Promise<Selection> {
  let text = '';
  for await (const chunk of req) { text += chunk; if (Buffer.byteLength(text) > 64_000) throw new InvalidSelection('Request too large'); }
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
    return value as Selection;
  } catch { throw new InvalidSelection('Invalid JSON object'); }
}
export function createApplication({
  sources = defaultSources, dataDir = path.join(serviceRoot, '.data'), replayDir = path.join(dataDir, 'design-checks'),
}: { sources?: string[]; dataDir?: string; replayDir?: string } = {}) {
  const store = new Store(dataDir);
  const runtime = browserAdapter();
  return http.createServer(async (req, res) => {
    const json = (status: number, value: unknown) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); };
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      if (pathname === '/health') { json(200, { status: 'ok' }); return; }
      if (pathname === '/api/catalog' && req.method === 'GET') { json(200, publicCatalog(discover(sources))); return; }
      const collection = pathname.match(/^\/api\/(stories|labs)$/);
      if (collection && req.method === 'GET') { json(200, store.list(collection[1] as Collection)); return; }
      const revision = pathname.match(/^\/api\/(stories|labs)\/([a-f0-9-]+)\/revisions(?:\/(\d+))?$/);
      if (req.method === 'POST' && (collection || (revision && !revision[3]))) {
        const input = await body(req);
        json(201, store.create((collection || revision)![1] as Collection, input, discover(sources), revision?.[2])); return;
      }
      if (revision && revision[3] && req.method === 'GET') { json(200, store.public(store.read(revision[1] as Collection, revision[2], revision[3]))); return; }
      const experimentExport = pathname.match(/^\/api\/labs\/([a-f0-9-]+)\/revisions\/(\d+)\/experiment\.json$/);
      if (experimentExport && req.method === 'GET') {
        const record = store.read('labs', experimentExport[1], experimentExport[2]);
        if (!record.experiments.length) throw new Unavailable('This Lab has no Composer configuration.');
        json(200, record.experiments[0]); return;
      }
      if (req.method !== 'GET') { json(405, { error: 'Method not allowed' }); return; }
      if (pathname === '/runtime/protopipe-abi.js') {
        res.writeHead(200, {'Content-Type': 'text/javascript; charset=utf-8'});
        res.end(runtime); return;
      }
      const replay = pathname.match(/^\/design-checks\/([a-f0-9]{64})\/(.*)$/);
      if (replay) {
        const root = path.join(replayDir, replay[1]);
        const files = replayManifest(root, replay[1]);
        if (!replay[2]) {
          for (const resource of Object.keys(files)) replayFile(root, files, resource);
          sendFile(res, path.join(serviceRoot, 'src/public/design-replay.html'));
        } else {
          const { file, bytes } = replayFile(root, files, replay[2]);
          res.setHeader('Content-Security-Policy',
            "sandbox allow-same-origin; default-src 'self' data:; script-src 'none'; style-src 'self' 'unsafe-inline'; base-uri 'none'");
          res.setHeader('Content-Type', `${mime[path.extname(file)] || 'application/octet-stream'}; charset=utf-8`);
          res.end(bytes);
        }
        return;
      }
      const artifact = pathname.match(/^\/artifacts\/([a-z0-9-]+)\/(.+)$/);
      if (artifact) {
        const application = discover(sources).find(item => item.id === artifact[1]);
        if (!application) throw new Unavailable('Unknown application');
        sendFile(res, resolveFile(application.root, artifact[2])); return;
      }
      const snapshot = pathname.match(/^\/snapshots\/(stories|labs)\/([a-f0-9-]+)\/(\d+)\/(.+)$/);
      if (snapshot) {
        store.read(snapshot[1] as Collection, snapshot[2], snapshot[3]);
        sendFile(res, resolveFile(path.join(store.directory(snapshot[1] as Collection, snapshot[2], snapshot[3]), 'artifacts'), snapshot[4])); return;
      }
      const publicRoot = path.join(serviceRoot, 'src/public');
      if (pathname === '/app.js' || pathname === '/design-replay.js') {
        sendFile(res, resolveFile(path.join(serviceRoot, '.build/public'), pathname.slice(1))); return;
      }
      sendFile(res, resolveFile(publicRoot, pathname === '/' || pathname === '/index.html' ? 'index.html' : pathname.slice(1)));
    } catch (caught) {
      const error = caught as NodeJS.ErrnoException;
      json(error instanceof InvalidSelection ? 400 : error instanceof Unavailable ? 410 : error.code === 'ENOENT' ? 404 : 500, { error: error.message });
    }
  });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createApplication({
    sources: process.env.STORYBOOK_SOURCES ? process.env.STORYBOOK_SOURCES.split(path.delimiter) : defaultSources,
    dataDir: process.env.STORYBOOK_DATA_DIR || path.join(serviceRoot, '.data'),
    replayDir: process.env.STORYBOOK_DESIGN_REPLAY_DIR,
  });
  const port = Number(process.env.PORT || 3000);
  server.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`Storybook listening on ${port}`));
}
