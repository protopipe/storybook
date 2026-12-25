import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { type TestContext } from 'node:test';
import vm from 'node:vm';
import { compileRfaTree } from '@protopipe/frontend-tooling';
import { createHost } from '@protopipe/frontend-runtime';

function fixture(t: TestContext) {
  fs.mkdirSync('.test-data', { recursive: true });
  const sourceRoot = fs.mkdtempSync('.test-data/tsx-');
  t.after(() => fs.rmSync(sourceRoot, { recursive: true, force: true }));
  const write = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(sourceRoot, file)), { recursive: true });
    fs.writeFileSync(path.join(sourceRoot, file), text);
  };
  write('page.hbs', '{{#each items}}{{> "row" .}}{{/each}}');
  write('leaf/index.hbs', '<strong>{{name}}</strong>');
  return {
    write,
    compile(body: string, runtime = '@protopipe/frontend-runtime/react') {
      write('row/index.tsx', `import { Rfa } from '${runtime}';
        export default function Row({ data }) { return ${body}; }`);
      return compileRfaTree({ sourceRoot, pageTemplate: path.join(sourceRoot, 'page.hbs'), id: 'page', dataBinding: 'model' });
    },
  };
}

const row = '<div className="row">{data.title}<Rfa id="leaf" data={data.child} /></div>';

test('mixed sources compile children first and preserve bindings, indices and namespaces', t => {
  const { compile } = fixture(t);
  const tree = compile(row);
  assert.deepEqual(compile(row, '@protopipeio/frontend-runtime/react'), tree);
  assert.deepEqual([...tree.keys()], ['leaf', 'row', 'page']);
  assert.doesNotMatch(tree.get('row')!, /react|jsx|require\(|import /i);
  const registry = new Map([...tree].map(([id, code]) => [id, vm.runInNewContext(code)]));
  const data = { model: { items: [{ title: '<', child: { name: '&' } }, { title: 0, child: { name: 'B' } }] } };
  assert.equal(createHost(registry)('page', data),
    '<div class="row">&lt;<strong>&amp;</strong></div><div class="row">0<strong>B</strong></div>');
  registry.set('leaf', ({ namespace, rfaIndex }: { namespace: string; rfaIndex: number }) => namespace + ':' + rfaIndex);
  assert.match(createHost(registry)('page', data), /page\.0\.row\.leaf:0.*page\.1\.row\.leaf:1/);
});

test('TSX rejects unsupported behavior and unsafe or ambiguous child discovery', t => {
  const { compile, write } = fixture(t);
  for (const body of ['<div onClick={run} />', '<span>{run()}</span>', '<span>{data.constructor}</span>',
    '<Rfa id={data.name} data={data} />', '<div>{data.title}</p>']) {
    assert.throws(() => compile(body), /index.tsx:.*Unsupported TSX/);
  }
  assert.throws(() => compile(row.replace('leaf', '../leaf')), /Unsafe partial/);
  assert.throws(() => compile(row.replace('leaf', 'missing')), /Missing partial/);
  write('leaf/index.hbs', '{{> "row"}}');
  assert.throws(() => compile(row), /Cyclic template/);
  write('leaf/index.tsx', '');
  assert.throws(() => compile(row), /Ambiguous partial/);
});
