import fs from 'node:fs';
import path from 'node:path';
import { digest, safePath } from './artifacts.ts';
import type { DesignBuildCheck } from './design-contract-build.ts';

export interface DesignReplayOptions {
  directory: string;
  baseUrl: string;
}

export interface DesignReplayView {
  html: string;
  assets?: ReadonlyMap<string, Buffer>;
}

export interface ReplayViewport {
  width: number;
  height: number;
  scroll: { left: number; top: number };
  containers: { index: number; left: number; top: number }[];
}

export function replayBaseUrl(value: string): URL {
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error('Storybook replay requires an HTTP(S) base URL, optionally with a path prefix');
  }
  url.pathname = url.pathname.replace(/\/?$/, '/');
  return url;
}

export function retainDesignReplay(
  directory: string, baseUrl: URL, view: DesignReplayView, viewport: ReplayViewport, check: DesignBuildCheck,
): string {
  const files = new Map<string, string | Buffer>([
    ['view.html', view.html],
    ['replay.json', JSON.stringify({
      viewport, landing: check.landing, instance: check.instance, contract: check.contract,
      scenario: check.scenario, viewScenario: check.context.scenario, tags: check.context.tags, message: check.message,
    })],
  ]);
  for (const [name, bytes] of view.assets ?? []) {
    safePath(name);
    if (files.has(name) || ['index.html', 'manifest.json'].includes(name)) throw new Error(`Reserved replay resource: ${name}`);
    files.set(name, bytes);
  }
  const entries = [...files].sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0);
  const manifest = JSON.stringify(Object.fromEntries(entries.map(([name, bytes]) => [name, digest(bytes)])));
  const id = digest(manifest);
  const destination = path.join(directory, id);
  fs.mkdirSync(directory, { recursive: true });
  if (!fs.existsSync(destination)) {
    const staging = fs.mkdtempSync(path.join(directory, '.replay-'));
    try {
      for (const [name, bytes] of entries) {
        const file = path.join(staging, name);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, bytes);
      }
      fs.writeFileSync(path.join(staging, 'manifest.json'), manifest);
      try { fs.renameSync(staging, destination); }
      catch (error) {
        if (!['EEXIST', 'ENOTEMPTY'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error;
      }
    } finally {
      fs.rmSync(staging, { recursive: true, force: true });
    }
  }
  const saved = fs.readFileSync(path.join(destination, 'manifest.json'), 'utf8');
  if (saved !== manifest || entries.some(([name, bytes]) =>
    digest(fs.readFileSync(path.join(destination, name))) !== digest(bytes))) {
    throw new Error('The retained design check recording has changed.');
  }
  return new URL(`design-checks/${id}/`, baseUrl).href;
}
