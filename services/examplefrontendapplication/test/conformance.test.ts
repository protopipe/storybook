import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import Handlebars from 'handlebars';
import { createHost, type Render } from '@protopipe/frontend-runtime';
import { compileCockpitTree, loadState, root } from '../src/build/cockpit.ts';

const pageId = 'p_cockpit_v1';
const cardId = 'organisms/strategy-card/v1';
const states = ['default', 'market-pressure', 'growth-acceleration'];
const sources = compileCockpitTree();
function renderers() {
  return new Map<string, Render>(
    [...sources].map(([id, source]) => [id, vm.runInNewContext(source, {}, { timeout: 5000 }) as Render]),
  );
}

// Independent oracle: compile the original templates with the legacy engine.
function legacyReference() {
  const h = Handlebars.create();
  const sourceRoot = path.join(root, 'src');
  function register(directory: string) {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) register(file);
      else if (entry.name === 'index.hbs') {
        const id = path.relative(sourceRoot, path.dirname(file)).split(path.sep).join('/');
        h.registerPartial(id, h.compile(fs.readFileSync(file, 'utf8')));
      }
    }
  }
  for (const category of ['atoms', 'molecules', 'organisms', 'templates'])
    register(path.join(sourceRoot, category));
  // Reconstruct the pre-extraction template, including standalone-line whitespace.
  const page = fs.readFileSync(path.join(sourceRoot, 'pages/cockpit/index.hbs'), 'utf8');
  return h.compile(page.replace(
    '{{#each direction.health.statusRows}}            {{> "molecules/status-row/v1" .}}',
    '            {{#each direction.health.statusRows}}\n            <div class="status-row"><span>{{label}}</span><strong>{{value}}</strong></div>',
  ));
}
const legacy = legacyReference();

for (const state of states) {
  test(`plain JavaScript rendering is byte-identical to legacy Handlebars: ${state}`, () => {
    const data = loadState(state);
    const before = JSON.stringify(data);
    const render = createHost(renderers());
    const expected = legacy(data);
    assert.deepEqual(Buffer.from(render(pageId, { data })), Buffer.from(expected));
    assert.equal(render(pageId, { data }), expected);
    assert.equal(JSON.stringify(data), before);
  });
}

const atom = 'atoms/status-value/v1';
const secondValue = `${pageId}.1.molecules/status-row/v1.${atom}`;
const replacements = [
  { old: atom, new: 'test/value', namespace: secondValue },
  { old: cardId, new: 'test/strategy-card', namespace: `${pageId}.0.${cardId}` },
  { old: 'organisms/trend/v1', new: 'test/trend', namespace: `${pageId}.1.${cardId}.organisms/trend/v1` },
];
const trend: Render = () => '<span>Alternative trend</span>';
const replacement: Render = (context) =>
  `<article data-test="replacement">${(context.data as { slug: string }).slug}</article>`;
function overriddenRenderers() {
  const result = renderers();
  result.set('test/value', () => '<strong>Replaced value</strong>');
  result.set('test/strategy-card', replacement);
  result.set('test/trend', trend);
  return result;
}
test('indexed override affects only the first strategy and cannot leak into a fresh host', () => {
  const data = loadState('default');
  const html = createHost(overriddenRenderers(), replacements)(pageId, { data });
  assert.equal(html.split('Alternative trend').length - 1, 1);
  assert.equal(html.split('data-test="replacement"').length - 1, 1);
  assert.ok(html.includes(`data-test="replacement">${data.strategies[0].slug}</article>`));
  assert.ok(!html.includes(`<article id="${data.strategies[0].slug}"`));
  for (const strategy of data.strategies.slice(1)) assert.ok(html.includes(`<article id="${strategy.slug}"`));
  assert.equal(createHost(renderers())(pageId, { data }), legacy(data));
});

test('an indexed page replacement crosses the TSX molecule and changes only its second atom', () => {
  const data = loadState('default');
  const html = createHost(overriddenRenderers(), replacements)(pageId, { data });
  const rows = [...html.matchAll(/<div class="status-row"><span>.*?<\/span><strong>(.*?)<\/strong>/g)];
  assert.deepEqual(rows.map(row => row[1]), data.direction.health.statusRows.map(
    ({ value }, index) => index === 1 ? 'Replaced value' : Handlebars.escapeExpression(String(value)),
  ));
});

// Read actual Composer sources when available; never vendor a second reference implementation.
const composerRoot =
  process.env.COMPOSER_REPO_PATH || path.resolve(root, '../../../protopipe-ui-composition-platform');
const composerJs = path.join(composerRoot, 'services/composer/src/render/js');
const composerFiles = ['registry', 'namespace', 'replacements', 'partials', 'output', 'render'];
const composerAvailable = composerFiles.every((name) => fs.existsSync(path.join(composerJs, `${name}.js`)));
if (process.env.COMPOSER_REPO_PATH && !composerAvailable)
  throw new Error(`Incomplete Composer JS reference: ${composerJs}`);
test(
  'actual isolated Composer JS reference agrees for all states and indexed overrides',
  {
    skip: composerAvailable
      ? false
      : 'Composer sibling repository unavailable; set COMPOSER_REPO_PATH to enable',
  },
  () => {
    type Runtime = {
      registerRfa: (id: string, render: Render) => void;
      renderRfa: (request: { rfaId: string; contextJson: string; rfaReplacementsJson: string }) => string;
    };
    function composerRender(override: boolean) {
      const sandbox = vm.createContext({});
      for (const name of composerFiles)
        vm.runInContext(fs.readFileSync(path.join(composerJs, `${name}.js`), 'utf8'), sandbox, {
          timeout: 5000,
        });
      const runtime = sandbox.protopipeRenderRuntime as Runtime;
      for (const [id, source] of sources)
        runtime.registerRfa(id, vm.runInContext(source, sandbox, { timeout: 5000 }) as Render);
      if (override) {
        runtime.registerRfa('test/value', () => '<strong>Replaced value</strong>');
        runtime.registerRfa('test/strategy-card', replacement);
        runtime.registerRfa('test/trend', trend);
      }
      return (data: Record<string, unknown>) =>
        runtime.renderRfa({
          rfaId: pageId,
          contextJson: JSON.stringify({ data }),
          rfaReplacementsJson: JSON.stringify(override ? replacements : []),
        });
    }
    for (const state of states) {
      const data = loadState(state);
      assert.equal(composerRender(false)(data), legacy(data));
      assert.equal(
        composerRender(true)(data),
        createHost(overriddenRenderers(), replacements)(pageId, { data }),
      );
    }
  },
);
