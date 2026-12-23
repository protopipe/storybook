import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { compileRfa, compileRfaTree } from '@protopipe/frontend-tooling';

test('shared compiler builds an independent application without Cockpit paths', () => {
  fs.mkdirSync('.test-data', { recursive: true });
  const root = fs.mkdtempSync('.test-data/compiler-');
  try {
    fs.mkdirSync(path.join(root, 'organisms/hello/v1'), { recursive: true });
    fs.writeFileSync(path.join(root, 'organisms/hello/v1/index.hbs'), '<p>{{name}}</p>');
    fs.writeFileSync(path.join(root, 'page.hbs'), '<main>{{> "organisms/hello/v1" person}}</main>');
    const tree = compileRfaTree({ id: 'page', sourceRoot: root, pageTemplate: path.join(root, 'page.hbs') });
    const source = tree.get('page')!;
    const render = vm.runInNewContext(source, {});
    const partials = {
      include(id: string, context: unknown) {
        return vm.runInNewContext(tree.get(id)!, {})(context, partials);
      },
    };
    assert.equal(
      render({ data: { person: { name: '<Frontend>' } } }, partials),
      '<main><p>&lt;Frontend&gt;</p></main>',
    );
    assert.throws(
      () =>
        compileRfa({
          sourceRoot: root,
          pageTemplate: path.join(root, 'page.hbs'),
          dataBinding: 'data);process.exit()',
        }),
      /Invalid context/,
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('pure renderer preserves nested scopes, inherited indexes and standalone indentation', async () => {
  const { default: Handlebars } = await import('handlebars');
  const root = fs.mkdtempSync('/tmp/pure-rfa-');
  try {
    fs.mkdirSync(path.join(root, 'children/card'), { recursive: true });
    const child = '<b>{{@index}}:{{name}}</b>\n';
    const page = '{{#each people}}\n  {{> "children/card" .}}\n{{else}}empty{{/each}}';
    fs.writeFileSync(path.join(root, 'children/card/index.hbs'), child);
    fs.writeFileSync(path.join(root, 'page.hbs'), page);
    const tree = compileRfaTree({ id: 'root', sourceRoot: root, pageTemplate: path.join(root, 'page.hbs') });
    const calls: unknown[] = [];
    const partials = {
      include(id: string, context: unknown, index: unknown): string {
        calls.push(index);
        return vm.runInNewContext(tree.get(id)!, {})(context, partials);
      },
    };
    const h = Handlebars.create();
    h.registerPartial('children/card', child);
    const data = { people: [{ name: '<&=\u0060' }, { name: 'second' }] };
    assert.equal(vm.runInNewContext(tree.get('root')!, {})({ data }, partials), h.compile(page)(data));
    assert.deepEqual(calls, [0, 1]);
    assert.ok([...tree.values()].every((source) => !source.includes('Handlebars')));
    fs.writeFileSync(path.join(root, 'page.hbs'), '{{unknown name}}');
    assert.throws(
      () => compileRfa({ sourceRoot: root, pageTemplate: path.join(root, 'page.hbs') }),
      /Unsupported.*helper/,
    );
    fs.writeFileSync(path.join(root, 'page.hbs'), '{{> "../escape"}}');
    assert.throws(
      () => compileRfaTree({ id: 'root', sourceRoot: root, pageTemplate: path.join(root, 'page.hbs') }),
      /Unsafe partial/,
    );
    fs.writeFileSync(path.join(root, 'page.hbs'), '{{> "children/card"}}');
    fs.writeFileSync(path.join(root, 'children/card/index.hbs'), '{{> "children/card"}}');
    assert.throws(
      () => compileRfaTree({ id: 'root', sourceRoot: root, pageTemplate: path.join(root, 'page.hbs') }),
      /Cyclic/,
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('nested loops cannot silently issue colliding child namespaces', () => {
  const root = fs.mkdtempSync('/tmp/namespace-rfa-');
  try {
    const pageTemplate = path.join(root, 'page.hbs');
    fs.writeFileSync(
      pageTemplate,
      '{{#each groups}}{{#each rows}}{{#if active}}{{> "card" .}}{{/if}}{{/each}}{{/each}}',
    );
    assert.throws(() => compileRfa({ sourceRoot: root, pageTemplate }), /page.hbs:1:.*nested loop/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
