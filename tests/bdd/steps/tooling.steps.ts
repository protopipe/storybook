import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { Given, When, Then } from '@cucumber/cucumber';
import { compileRfa } from '@protopipe/frontend-tooling';
import type { AcceptanceWorld } from '../support/world.ts';
Given('an independent frontend template:', function (this: AcceptanceWorld, source: string) {
  const root = path.join(this.directory, 'component'); fs.mkdirSync(root); this.componentTemplate = path.join(root, 'index.hbs'); fs.writeFileSync(this.componentTemplate, source);
});
When('I compile the template as an RFA', function (this: AcceptanceWorld) { this.artifactSource = compileRfa({ sourceRoot: path.dirname(this.componentTemplate), pageTemplate: this.componentTemplate }); });
When('I render it with the title {string}', function (this: AcceptanceWorld, title: string) {
  this.renderTitle = title;
  this.rendered = vm.runInNewContext(this.artifactSource, {})({ data: { title } }, {});
});
Then('the rendered HTML is {string}', function (this: AcceptanceWorld, html: string) { assert.equal(this.rendered, html); });
Then('rendering the same input produces the same HTML', function (this: AcceptanceWorld) {
  const render = vm.runInNewContext(this.artifactSource, {}); assert.equal(render({ data: { title: this.renderTitle } }, {}), this.rendered);
});
