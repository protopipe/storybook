import type { AddressInfo } from 'node:net';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { discover } from '../../services/storybook/src/catalog.ts';
import { Store, Unavailable } from '../../services/storybook/src/store.ts';
import { createApplication } from '../../services/storybook/src/server.ts';

function fixture() {
  fs.mkdirSync('.test-data', { recursive: true }); const root = fs.mkdtempSync('.test-data/store-');
  const source = path.join(root, 'source'); fs.mkdirSync(source);
  const manifest = { schemaVersion: 1, application: { id: 'independent-app', name: 'Independent' }, components: [{ id: 'page', name: 'Page', kind: 'rfa', level: 'page', version: 'build-1', artifact: 'page.json', routeScope: '/independent/*', states: [
    { id: 'empty', name: 'Empty', preview: 'empty.html', input: 'empty.json' }, { id: 'filled', name: 'Filled', preview: 'filled.html', input: 'filled.json' },
  ] }] };
  fs.writeFileSync(path.join(source, 'catalog.manifest.json'), JSON.stringify(manifest));
  fs.writeFileSync(path.join(source, 'page.json'), JSON.stringify({ id: 'page', version: 'build-1', source: 'function(){return "html";}' }));
  for (const state of ['empty', 'filled']) { fs.writeFileSync(path.join(source, `${state}.html`), `<h1>${state}</h1>`); fs.writeFileSync(path.join(source, `${state}.json`), JSON.stringify({ state })); }
  return { root, source, input: { title: 'Review', applicationId: 'independent-app', componentId: 'page', stateId: 'filled', stateIds: ['empty', 'filled'] } };
}

test('discovery rejects missing artifacts and duplicate identities', () => {
  const f = fixture(); try {
    assert.equal(discover([f.source])[0].components[0].id, 'page');
    assert.throws(() => discover([f.source, f.source]), /Duplicate application/);
    fs.unlinkSync(path.join(f.source, 'page.json'));
    assert.throws(() => discover([f.source]), /ENOENT/);
  } finally { fs.rmSync(f.root, { recursive: true, force: true }); }
});

test('shared Lab revisions are immutable, pin inputs and survive source cleanup', () => {
  const f = fixture(); try {
    const store = new Store(path.join(f.root, 'data')); const apps = discover([f.source]);
    const first = store.create('labs', f.input, apps);
    const second = store.create('labs', { ...f.input, stateId: 'empty' }, apps, first.id);
    assert.equal(second.revision, 2);
    assert.equal(store.read('labs', first.id, 1).stateId, 'filled');
    assert.equal(first.experiments[0]!.scope.path, '/independent/*');
    assert.equal((first.experiments[0]!.variants[0]!.overrides?.data?.data.value as {state: string}).state, 'filled');
    fs.rmSync(f.source, { recursive: true });
    assert.equal(new Store(path.join(f.root, 'data')).read('labs', first.id, 1).inputDigest, first.inputDigest);
    assert.equal(store.list('labs').length, 2);
    fs.unlinkSync(path.join(store.directory('labs', first.id, 1), 'artifacts/filled.html'));
    assert.throws(() => store.read('labs', first.id, 1), Unavailable);
  } finally { fs.rmSync(f.root, { recursive: true, force: true }); }
});

test('HTTP authoring shares saved stories and reports removed Labs without fallback', async () => {
  const f = fixture(); const server = createApplication({ sources: [f.source], dataDir: path.join(f.root, 'data') });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve)); const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    const post = (url: string, input: unknown) => fetch(base + url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) });
    assert.equal((await post('/api/labs', { ...f.input, stateId: 'unknown' })).status, 400);
    const story = await (await post('/api/stories', f.input)).json(); assert.equal(story.steps.length, 2);
    const shared = await (await fetch(base + '/api/stories')).json(); assert.equal(shared[0].id, story.id);
    const lab = await (await post('/api/labs', f.input)).json();
    assert.match(await (await fetch(base + lab.previewUrl)).text(), /filled/);
    fs.rmSync(path.join(f.root, 'data/labs', lab.id), { recursive: true });
    const unavailable = await fetch(base + `/api/labs/${lab.id}/revisions/1`);
    assert.equal(unavailable.status, 410); assert.match((await unavailable.json()).error, /no longer exists/);
  } finally { await new Promise(resolve => server.close(resolve)); fs.rmSync(f.root, { recursive: true, force: true }); }
});
