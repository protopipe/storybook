import {browserAdapter} from '@protopipe/frontend-runtime/browser';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { build, compileCockpitTree, instantiate, loadState, root, validateData } from '../src/build/cockpit.ts';

const tree = compileCockpitTree();
const source = tree.get('p_cockpit_v1');
const host = instantiate(tree);
const render = (context: {data: ReturnType<typeof loadState>}) => host('p_cockpit_v1', context);

test('the page embeds each component stylesheet once', () => {
  const html = render({ data: loadState('default') });
  for (const component of ['pages/cockpit', 'molecules/status-row/v1', 'organisms/trend/v1', 'organisms/strategy-card/v1']) {
    const css = fs.readFileSync(path.join(root, 'src', component, 'index.css'), 'utf8');
    assert.equal(html.split(css).length, 2, component);
  }
});

test('whole-page contexts are distinct, deterministic and do not mutate input', () => {
  const results = ['default', 'market-pressure', 'growth-acceleration'].map(id => {
    const data = loadState(id);
    const before = JSON.stringify(data);
    const html = render({ data });
    assert.equal(render({ data }), html);
    assert.equal(JSON.stringify(data), before);
    assert.ok(html.includes(data.hero.title));
    assert.ok(html.includes(data.strategies[0].name));
    assert.ok(html.includes(data.detail.question));
    assert.doesNotMatch(html, /<script\b|onclick=|addEventListener|const strategies=/i);
    return html;
  });
  assert.equal(new Set(results).size, 3);
});

test('consumer contract rejects invalid nested data and broken references', () => {
  const missing = loadState('default'); delete (missing.direction.health as Partial<typeof missing.direction.health>).score;
  assert.throws(() => validateData(missing), /score/);
  const invalid = loadState('default'); invalid.strategies[0].burnRate = 101;
  assert.throws(() => validateData(invalid), /burnRate/);
  const dangling = loadState('default'); dangling.detail.ctaTarget = 'missing';
  assert.throws(() => validateData(dangling), /Detail target/);
  const markup = loadState('default'); markup.strategies[0].chart.path = '<svg onload="alert(1)">';
  assert.throws(() => validateData(markup), /path/);
  assert.throws(() => loadState('../default'), /Unknown cockpit state/);
});

test('RFA escapes provider text and works without browser or Node host globals', () => {
  const data = loadState('default');
  data.hero.title = '<script>alert("provider input")</script>';
  const html = render({ data });
  assert.ok(html.includes('&lt;script&gt;'));
  assert.doesNotMatch(html, /<script\b/);
});

test('export contains separate ABI registrations, fixture contracts and usable static story links', async () => {
  fs.mkdirSync(path.join(root, 'test/.tmp'), { recursive: true });
  const output = fs.mkdtempSync(path.join(root, 'test/.tmp/cockpit-rfa-'));
  try {
    const result = await build({ output, state: 'market-pressure' });
    const artifact = JSON.parse(fs.readFileSync(path.join(result.pageDir, 'cockpit.rfa.json'), 'utf8'));
    assert.equal(artifact.id, 'p_cockpit_v1');
    assert.equal(artifact.source, source);
    const contract = JSON.parse(fs.readFileSync(path.join(result.pageDir, 'contracts/consumer-contract.json'), 'utf8'));
    assert.equal(contract.providerVerified, false);
    assert.equal(contract.transport, null);
    assert.equal(contract.examples.length, 3);
    for (const example of contract.examples) {
      const fixture = JSON.parse(fs.readFileSync(path.resolve(result.pageDir, 'contracts', example.input), 'utf8'));
      validateData(fixture);
      const config = JSON.parse(fs.readFileSync(path.join(result.pageDir, `mocks/${example.state}.page.json`), 'utf8'));
      assert.equal(config.type, 'rfa');
      assert.deepEqual(config.data.data.value, fixture);
      assert.equal(config.interaction, undefined);
      const html = fs.readFileSync(path.resolve(result.pageDir, 'contracts', example.preview), 'utf8');
      for (const id of result.states) assert.ok(html.includes(`./${id}.html`));
      assert.ok(html.includes('aria-current="page"'));
    }
    const sandbox = { window: {} as Window };
    assert.equal(fs.existsSync(path.join(output, 'protopipe-abi.js')), false);
    vm.runInNewContext(browserAdapter(), sandbox);
    const {registrations} = JSON.parse(fs.readFileSync(path.join(result.pageDir, 'registrations.json'), 'utf8'));
    assert.equal(registrations.length, 5);
    for (const {script, record, id} of registrations) {
      assert.equal(JSON.parse(fs.readFileSync(path.join(result.pageDir, record), 'utf8')).source, tree.get(id));
      vm.runInNewContext(fs.readFileSync(path.join(result.pageDir, script), 'utf8'), sandbox);
    }
    const data = loadState('default');
    assert.equal(sandbox.window.protopipeAbi.renderTemplate('p_cockpit_v1', data), render({ data }));
    assert.match(fs.readFileSync(path.join(output, 'index.html'), 'utf8'), /cockpit\/market-pressure.html/);
  } finally { fs.rmSync(output, { recursive: true, force: true }); }
});
