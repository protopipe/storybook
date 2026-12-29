import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { discoverDesignContracts } from '@protopipe/frontend-tooling/design-artifacts';
import type { DesignContract } from '@protopipe/frontend-tooling/design-contracts';
import { cockpitDesignGate } from './designs.ts';
import { compileRfaTree } from '@protopipe/frontend-tooling';
import { createHost, type Render } from '@protopipe/frontend-runtime';
import { Ajv } from 'ajv';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'));
export interface CockpitData { title: string; hero: { title: string; description: string }; strategies: Array<{slug: string; name: string; burnRate: number; chart: {path: string; [key: string]: unknown}; [key: string]: unknown}>; detail: {ctaTarget: string; question: string; [key: string]: unknown}; direction: {health: {score: number; statusRows: Array<{label: string; value: string | number}>; [key: string]: unknown}; [key: string]: unknown}; [key: string]: unknown }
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

export const componentIds = {
  'pages/cockpit': 'p_cockpit_v1',
  'atoms/status-value/v1': 'a_status-value_v1',
  'molecules/status-row/v1': 'm_status-row_v1',
  'organisms/strategy-card/v1': 'o_strategy-card_v1',
  'organisms/trend/v1': 'o_trend_v1',
} as const;
const pageId = componentIds['pages/cockpit'];
const pageTemplate = path.join(root, 'src/pages/cockpit/index.hbs');

export function cockpitStyles() {
  return [
    'pages/cockpit/shared.css',
    'pages/cockpit/index.css',
    'molecules/status-row/v1/index.css',
    'organisms/trend/v1/index.css',
    'organisms/strategy-card/v1/index.css',
  ].map(file => fs.readFileSync(path.join(root, 'src', file), 'utf8')).join('\n');
}

export function cockpitTemplate() {
  return fs.readFileSync(pageTemplate, 'utf8').replace('<!-- cockpit styles -->', () => `<style>\n${cockpitStyles()}</style>`);
}

function compileComposition(version?: string) {
  const sources = new Map<string, string>();
  const tree = compileRfaTree({
    id: 'pages/cockpit', sourceRoot: path.join(root, 'src'), pageTemplate, pageSource: cockpitTemplate(),
    artifactId(sourceId) {
      const baseId = componentIds[sourceId as keyof typeof componentIds];
      const id = version && baseId ? baseId.replace(/_v1$/, `_${version}`)
        : sourceId === 'pages/cockpit' ? pageId : sourceId;
      sources.set(id, sourceId);
      return id;
    },
  });
  const page = version ? pageId.replace(/_v1$/, `_${version}`) : pageId;
  return { tree, sources, page };
}

export function compileCockpitTree(version?: string) {
  return compileComposition(version).tree;
}

export function instantiate(tree: Map<string, string>, record?: (id: string, html: string) => void) {
  const registry = new Map<string, Render>();
  for (const [id, source] of tree) {
    const render: Render = vm.runInNewContext(source, {}, { timeout: 5000 });
    registry.set(id, record ? (context, partials) => {
      const html = render(context, partials);
      record(id, html);
      return html;
    } : render);
  }
  return createHost(registry);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
export async function prepareCockpitBuild(version?: string, contracts: DesignContract[] = []) {
  const { tree, sources, page } = compileComposition(version);
  const designs = discoverDesignContracts(path.join(root, 'src'), sources);
  const verify = cockpitDesignGate(root, sources, designs, contracts);
  const instances = new Map<string, string[]>();
  const render = instantiate(tree, (id, html) => {
    if (!designs.has(id)) return;
    const outputs = instances.get(id) ?? [];
    outputs.push(html);
    instances.set(id, outputs);
  });
  const states = story.states.map(item => {
    instances.clear();
    const data = loadState(item.id);
    const html = render(page, { data });
    if (/<script\b/i.test(html)) throw new Error('Pure page RFA must not emit interaction scripts');
    return { ...item, data, html, instances: new Map(instances) };
  });
  await verify(states);
  return { states, tree, sources, designs };
}

export async function build({
  output = path.join(root, 'dist'), state, contracts,
}: {
  output?: string;
  state?: string;
  contracts?: DesignContract[];
} = {}) {
  if (state && !story.states.some(item => item.id === state)) throw new Error(`Unknown cockpit state: ${state}`);
  // Always export all linked states; --state selects the entry page only.
  const { states, tree, designs } = await prepareCockpitBuild(undefined, contracts);
  const hash = createHash('sha256').update(JSON.stringify([...tree]));
  if (designs.size) hash.update(JSON.stringify([...designs]));
  const version = hash.digest('hex');
  const pageDir = path.join(output, 'cockpit');
  for (const dir of ['assets', 'contracts', 'mocks']) fs.mkdirSync(path.join(pageDir, dir), { recursive: true });
  fs.cpSync(path.join(root, 'src/pages/cockpit/assets'), path.join(pageDir, 'assets'), { recursive: true });
  const writeJson = (name: string, value: unknown) => fs.writeFileSync(path.join(pageDir, name), `${JSON.stringify(value, null, 2)}\n`);
  for (const legacy of ['cockpit.js', 'cockpit.browser.js', 'protopipe-abi.js']) {
    fs.rmSync(path.join(pageDir, 'assets', legacy), {force:true});
  }
  fs.rmSync(path.join(output, 'protopipe-abi.js'), {force: true});
  const registrations = [];
  const designPaths: string[] = [];
  for (const [id, source] of tree) {
    const stem = id === pageId ? 'cockpit' : id;
    const record = stem + '.rfa.json';
    const script = 'assets/' + stem + '.rfa.js';
    fs.mkdirSync(path.dirname(path.join(pageDir, record)), {recursive:true});
    fs.mkdirSync(path.dirname(path.join(pageDir, script)), {recursive:true});
    const design = designs.get(id);
    const revision = id === pageId ? version : createHash('sha256')
      .update(design ? JSON.stringify([source, design.source]) : source).digest('hex');
    const designPath = `${stem}.design`;
    if (design) {
      fs.writeFileSync(path.join(pageDir, designPath), design.source);
      designPaths.push(`cockpit/${designPath}`);
    } else fs.rmSync(path.join(pageDir, designPath), { force: true });
    writeJson(record, {id, version: revision, source, design: design && {name: design.id, path: designPath}});
    const register = `window.protopipeAbi.registerRfa(${JSON.stringify(id)}, ${source});
`;
    fs.writeFileSync(path.join(pageDir, script), register);
    registrations.push({id, record, script});
  }
  writeJson('registrations.json', {root: pageId, registrations});
  writeJson('contracts/cockpit-page.schema.json', schema);
  writeJson('contracts/cockpit-visual.contract.json', readJson(path.join(root, 'contracts/cockpit-visual.contract.json')));
  writeJson('story.json', { ...story, entry: `${state || 'default'}.html` });
  writeJson('contracts/consumer-contract.json', {
    status: 'consumer-candidate', artifact: 'p_cockpit_v1', version,
    inputSchema: './cockpit-page.schema.json', binding: 'context.data',
    providerVerified: false, transport: null,
    examples: states.map(item => ({ state: item.id, input: `../mocks/${item.id}.json`, preview: `../${item.id}.html` })),
  });
  for (const item of states) {
    const { html } = item;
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
      contracts: ['cockpit/contracts/cockpit-page.schema.json', 'cockpit/contracts/cockpit-visual.contract.json', ...designPaths],
      internalTemplates: [...tree.keys()].filter(id => id !== pageId) }],
  }, null, 2)}\n`);
  fs.writeFileSync(path.join(output, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><title>Cockpit stories</title><h1>Cockpit page RFA</h1><a href="./cockpit/${state || 'default'}.html">Open cockpit</a></html>\n`);
  return { pageDir, version, states: states.map(item => item.id) };
}
