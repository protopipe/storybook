import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Given, When, Then } from '@cucumber/cucumber';
import { AcceptanceWorld } from '../support/world.ts';

interface PackageResult { archive: string; manifest: { version: string; main: string; files: Array<{path: string; kind: string; sha256: string}> }; directory: string }
let result: PackageResult;
let second: PackageResult;
let failure: Error | undefined;
When('I package the current Cockpit', async function (this: AcceptanceWorld) {
  const { packageCockpit } = await import('../../../services/examplefrontendapplication/src/build/package.ts');
  result = packageCockpit({ output: path.join(this.directory, 'packages') });
});
Then('its manifest identifies the executable main template', function () {
  assert.equal(result.manifest.main, 'runtime/cockpit/cockpit.rfa.json');
  assert.ok(fs.existsSync(path.join(result.directory, result.manifest.main)));
});
Then('it includes CSS, JavaScript, TypeScript, images, templates, contracts and scenario data', function () {
  for (const kind of ['css', 'javascript', 'typescript', 'image', 'template', 'contract', 'stubdata']) {
    assert.ok(result.manifest.files.some(file => file.kind === kind), `Missing ${kind}`);
  }
});
Then('each packaged file matches its manifest checksum', async function () {
  const { validateArtifactDirectory } = await import('../../../services/frontend-tooling/src/artifacts.ts');
  assert.deepEqual(validateArtifactDirectory(result.directory), result.manifest);
});
When('I package the current Cockpit twice', async function (this: AcceptanceWorld) {
  const { packageCockpit } = await import('../../../services/examplefrontendapplication/src/build/package.ts');
  result = packageCockpit({ output: path.join(this.directory, 'first') });
  second = packageCockpit({ output: path.join(this.directory, 'second') });
});
Then('both complete artifact archives have identical bytes and versions', function () {
  assert.equal(result.manifest.version, second.manifest.version);
  assert.deepEqual(fs.readFileSync(result.archive), fs.readFileSync(second.archive));
});
Given('a component package declares an image that is missing', function (this: AcceptanceWorld) {
  fs.mkdirSync(path.join(this.directory, 'broken'));
  failure = undefined;
});
When('I attempt to package that component', async function (this: AcceptanceWorld) {
  const { packageArtifact } = await import('../../../services/frontend-tooling/src/artifacts.ts');
  try {
    packageArtifact({ directory: path.join(this.directory, 'broken'), output: path.join(this.directory, 'out'), id: 'test-card', level: 'organism', main: 'missing.svg', files: [{path: 'missing.svg', kind: 'image'}] });
  } catch (error) { failure = error as Error; }
});
Then('packaging fails identifying the missing image', function () {
  assert.match(failure?.message ?? '', /missing.svg/);
});
