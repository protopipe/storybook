import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { compileRfa } from '@protopipe/frontend-tooling';

test('shared compiler builds an independent application without Cockpit paths', () => {
  fs.mkdirSync('.test-data', { recursive: true }); const root = fs.mkdtempSync('.test-data/compiler-');
  try {
    fs.mkdirSync(path.join(root, 'organisms/hello/v1'), { recursive: true });
    fs.writeFileSync(path.join(root, 'organisms/hello/v1/index.hbs'), '<p>{{name}}</p>');
    fs.writeFileSync(path.join(root, 'page.hbs'), '<main>{{> "organisms/hello/v1" person}}</main>');
    const source = compileRfa({ sourceRoot: root, pageTemplate: path.join(root, 'page.hbs') });
    const render = vm.runInNewContext(source, {});
    assert.equal(render({ data: { person: { name: '<Frontend>' } } }, {}), '<main><p>&lt;Frontend&gt;</p></main>');
    assert.throws(() => compileRfa({ sourceRoot: root, pageTemplate: path.join(root, 'page.hbs'), dataBinding: 'data);process.exit()' }), /Invalid context/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
