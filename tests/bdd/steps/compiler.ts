import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { Given, When, Then } from '@cucumber/cucumber';
import { compileRfa } from '@protopipe/frontend-tooling';
import type { AcceptanceWorld } from '../support/world.ts';

Then('the generated function contains no Handlebars runtime', function (this: AcceptanceWorld) {
  assert.equal(/Handlebars|registerPartial|\.template\(/i.test(this.artifactSource), false);
});
Given('a list template with two named cards', function (this: AcceptanceWorld) {
  fs.mkdirSync(path.join(this.directory, 'organisms/card'), { recursive: true });
  fs.writeFileSync(path.join(this.directory, 'organisms/card/index.hbs'), '<b>{{name}}</b>');
  this.componentTemplate = path.join(this.directory, 'page.hbs');
  fs.writeFileSync(this.componentTemplate, '{{#each cards}}{{> "organisms/card" .}}{{/each}}');
});
When('the host replaces the second card', async function (this: AcceptanceWorld) {
  const { compileRfaTree } = await import('@protopipe/frontend-tooling');
  const { createHost } = await import('@protopipe/frontend-tooling/host');
  const tree = compileRfaTree({
    id: 'page',
    sourceRoot: this.directory,
    pageTemplate: this.componentTemplate,
  });
  const registry = new Map([...tree].map(([id, source]) => [id, vm.runInNewContext(source, {})]));
  registry.set('alternative', () => '<i>Alternative</i>');
  const render = createHost(registry, [
    { old: 'organisms/card', new: 'alternative', namespace: 'page.1.organisms/card' },
  ]);
  this.rendered = render('page', { data: { cards: [{ name: 'First' }, { name: 'Second' }] } });
});
Then(
  'the first card retains its name and only the second renders the alternative',
  function (this: AcceptanceWorld) {
    assert.equal(this.rendered, '<b>First</b><i>Alternative</i>');
  },
);
Then('compilation fails with a diagnostic for the unsupported expression', function (this: AcceptanceWorld) {
  assert.throws(
    () =>
      compileRfa({ sourceRoot: path.dirname(this.componentTemplate), pageTemplate: this.componentTemplate }),
    /unsupported/i,
  );
});
