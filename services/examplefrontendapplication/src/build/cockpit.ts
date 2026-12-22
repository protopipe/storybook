import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { compileRfa as compileTemplateRfa } from '@protopipe/frontend-tooling';
import { Ajv } from 'ajv';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'));
export interface CockpitData { title: string; hero: { title: string; description: string }; strategies: Array<{slug: string; name: string; burnRate: number; chart: {path: string; [key: string]: unknown}; [key: string]: unknown}>; detail: {ctaTarget: string; question: string; [key: string]: unknown}; direction: {health: {score: number; [key: string]: unknown}; [key: string]: unknown}; [key: string]: unknown }
const schema = readJson(path.join(root, 'contracts/cockpit-page.schema.json'));
const validate = new Ajv({ allErrors: true, strict: true }).compile(schema);
export const story = readJson(path.join(root, 'src/pages/cockpit/story.json')) as {id: string; states: Array<{id: string; name: string}>};

function plain(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export function merge(base: Record<string, unknown>, override: Record<string, unknown>): Record<string, unknown> {
  const result = { ...base };
  for (const [key, value] of Object.entries(override)) {
    result[key] = plain(value) && plain(result[key]) ? merge(result[key], value) : value;
  }
  return result;
}
export function validateData(data: CockpitData): CockpitData {
  if (!validate(data)) throw new Error(`Invalid cockpit data: ${JSON.stringify(validate.errors)}`);
  const slugs = data.strategies.map(strategy => strategy.slug);
  if (new Set(slugs).size !== slugs.length) throw new Error('Strategy slugs must be unique');
  if (!slugs.includes(data.detail.ctaTarget)) throw new Error('Detail target must identify a strategy');
  return data;
}
export function loadState(id: string): CockpitData {
  if (!story.states.some(state => state.id === id)) throw new Error(`Unknown cockpit state: ${id}`);
  const directory = path.join(root, 'src/pages/cockpit/data');
  const base = readJson(path.join(directory, 'default.json'));
  return validateData(id === 'default' ? base : merge(base, readJson(path.join(directory, `${id}.json`))) as unknown as CockpitData);
}

// Package the template runtime and helpers in the artifact, not in the host.
// One page RFA is intentional: partials are implementation details in this slice.
export function compileRfa() {
  return compileTemplateRfa({ sourceRoot: path.join(root, 'src'), pageTemplate: path.join(root, 'src/pages/cockpit/index.hbs') });
}
export function instantiate(source: string): (context: {data: CockpitData}, partials: object) => string {
  return vm.runInNewContext(source, {}, { timeout: 5000 });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
export function build({ output = path.join(root, 'dist'), state }: {output?: string; state?: string} = {}) {
  if (state && !story.states.some(item => item.id === state)) throw new Error(`Unknown cockpit state: ${state}`);
  // Always export all linked states; --state selects the entry page only.
  const states = story.states.map(item => ({ ...item, data: loadState(item.id) }));
  const source = compileRfa();
  const render = instantiate(source);
  const version = createHash('sha256').update(source).digest('hex');
  const pageDir = path.join(output, 'cockpit');
  for (const dir of ['assets', 'contracts', 'mocks']) fs.mkdirSync(path.join(pageDir, dir), { recursive: true });
  fs.cpSync(path.join(root, 'src/pages/cockpit/assets'), path.join(pageDir, 'assets'), { recursive: true });
  const writeJson = (name: string, value: unknown) => fs.writeFileSync(path.join(pageDir, name), `${JSON.stringify(value, null, 2)}\n`);
  fs.writeFileSync(path.join(pageDir, 'assets/cockpit.rfa.js'), source);
  fs.writeFileSync(path.join(pageDir, 'assets/protopipe-abi.js'), ts.transpileModule(fs.readFileSync(path.join(root, 'src/abi/protopipe-abi.ts'), 'utf8'), { compilerOptions: { module: ts.ModuleKind.None, target: ts.ScriptTarget.ES2022 } }).outputText);
  fs.writeFileSync(path.join(pageDir, 'assets/cockpit.browser.js'), `(function(){const render=${source};window.protopipeAbi.registerTemplate('cockpit',function(data){return render({data:data},{});});})();\n`);
  writeJson('contracts/cockpit-page.schema.json', schema);
  writeJson('contracts/cockpit-visual.contract.json', readJson(path.join(root, 'contracts/cockpit-visual.contract.json')));
  writeJson('cockpit.rfa.json', { id: 'p_cockpit_v1', version, source });
  writeJson('story.json', { ...story, entry: `${state || 'default'}.html` });
  writeJson('contracts/consumer-contract.json', {
    status: 'consumer-candidate', artifact: 'p_cockpit_v1', version,
    inputSchema: './cockpit-page.schema.json', binding: 'context.data',
    providerVerified: false, transport: null,
    examples: states.map(item => ({ state: item.id, input: `../mocks/${item.id}.json`, preview: `../${item.id}.html` })),
  });
  for (const item of states) {
    const html = render({ data: item.data }, {});
    if (/<script\b/i.test(html)) throw new Error('Pure page RFA must not emit interaction scripts');
    fs.writeFileSync(path.join(pageDir, `${item.id}.rfa.html`), html.replace(/[ \t]+$/gm, ''));
    const nav = `<nav aria-label="Story states" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px;background:#0d2420;color:#b6ccc5">Page RFA preview · ${states.map(target => `<a style="display:inline-flex;align-items:center;min-height:44px;min-width:44px;padding:4px 8px;color:#e9f3f0" href="./${target.id}.html"${target.id === item.id ? ' aria-current="page"' : ''}>${escapeHtml(target.name)}</a>`).join('')} · <a style="display:inline-flex;align-items:center;min-height:44px;padding:4px 8px;color:#e9f3f0" href="./contracts/consumer-contract.json">Consumer contract</a></nav>`;
    fs.writeFileSync(path.join(pageDir, `${item.id}.html`), html.replace('<body>', `<body>\n${nav}`).replace(/[ \t]+$/gm, ''));
    writeJson(`mocks/${item.id}.json`, item.data);
    writeJson(`mocks/${item.id}.page.json`, {
      path: `/cockpit/${item.id}.html`, page_id: `cockpit-${item.id}`,
      type: 'rfa', rfa: 'p_cockpit_v1', timeout_ms: 3000,
      content_type: 'text/html; charset=utf-8',
      data: { data: { type: 'static', value: item.data } },
    });
  }
  fs.writeFileSync(path.join(output, 'catalog.manifest.json'), `${JSON.stringify({
    schemaVersion: 1,
    application: { id: 'examplefrontendapplication', name: 'Example Frontend Application', description: 'The Cockpit reference application, built independently from Storybook.' },
    components: [{ id: 'p_cockpit_v1', name: 'Executive Cockpit', kind: 'rfa', level: 'page',
      artifact: 'cockpit/cockpit.rfa.json', version, routeScope: '/cockpit/*',
      states: states.map(item => ({ id: item.id, name: item.name, preview: `cockpit/${item.id}.rfa.html`, input: `cockpit/mocks/${item.id}.json` })),
      contracts: ['cockpit/contracts/cockpit-page.schema.json', 'cockpit/contracts/cockpit-visual.contract.json'],
      internalTemplates: ['organisms/strategy-card/v1', 'organisms/trend/v1'] }],
  }, null, 2)}\n`);
  fs.writeFileSync(path.join(output, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><title>Cockpit stories</title><h1>Cockpit page RFA</h1><a href="./cockpit/${state || 'default'}.html">Open cockpit</a></html>\n`);
  return { pageDir, version, states: states.map(item => item.id) };
}
