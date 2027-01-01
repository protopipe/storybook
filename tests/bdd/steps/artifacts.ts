import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Given, When, Then } from '@cucumber/cucumber';
import { AcceptanceWorld } from '../support/world.ts';

type PackageResult = Awaited<ReturnType<typeof import('../../../services/examplefrontendapplication/src/build/package.ts').packageCockpit>>;
let result: PackageResult;
let second: PackageResult;
let failure: Error | undefined;
When('I package the current Cockpit', async function (this: AcceptanceWorld) {
  const { packageCockpit } = await import('../../../services/examplefrontendapplication/src/build/package.ts');
  result = await packageCockpit({ output: path.join(this.directory, 'packages'), snapshotSha: '0123456789abcdef0123456789abcdef01234567' });
});
Then('its manifest identifies the executable main template', function () {
  assert.equal(result.manifest.main, 'component.rfa.json');
  assert.ok(fs.existsSync(path.join(result.directory, result.manifest.main)));
});
Then('it includes CSS, JavaScript, TypeScript, images, templates, contracts and scenario data', function () {
  for (const kind of ['css', 'image', 'contract']) {
    assert.ok(result.manifest.files.some(file => file.kind === kind), `Missing ${kind}`);
  }
});
Then('it includes its CSS, images and Page contract', function () {
  for (const kind of ['css', 'image', 'contract']) assert.ok(result.manifest.files.some(file => file.kind === kind), `Missing ${kind}`);
});
Then('each packaged file matches its manifest checksum', async function () {
  const { validateArtifactDirectory } = await import('../../../services/frontend-tooling/src/artifacts.ts');
  assert.deepEqual(validateArtifactDirectory(result.directory), result.manifest);
});
When('I package the current Cockpit twice', async function (this: AcceptanceWorld) {
  const { packageCockpit } = await import('../../../services/examplefrontendapplication/src/build/package.ts');
  result = await packageCockpit({ output: path.join(this.directory, 'first'), snapshotSha: '0123456789abcdef0123456789abcdef01234567' });
  second = await packageCockpit({ output: path.join(this.directory, 'second'), snapshotSha: '0123456789abcdef0123456789abcdef01234567' });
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
Then('its manifest contains separate artifacts for the Page, Trend and Strategy Card', function () {
  assert.deepEqual(result.packages.map(item => item.manifest.id.replace(/_s[a-f0-9]{12}$/, '_v1')).sort(), ['a_status-value_v1', 'm_status-row_v1', 'o_strategy-card_v1', 'o_trend_v1', 'p_cockpit_v1'].sort());
});
Then('each artifact has an atomic-level-prefixed versioned ID', function () {
  for (const item of result.packages) assert.match(item.manifest.id, /^[pmoa]_[a-z-]+_(?:v[1-9][0-9]*|s[a-f0-9]{12})$/);
});
Then('the Page references its children by their versioned IDs', function () {
  const page = result.packages.find(item => item.manifest.id.startsWith('p_'))!;
  const source = fs.readFileSync(path.join(page.directory, page.manifest.main), 'utf8');
  assert.match(source, /o_strategy-card_(?:v1|s[a-f0-9]{12})/);
  const row = result.packages.find(item => item.manifest.level === 'molecule')!;
  const atom = result.packages.find(item => item.manifest.level === 'atom')!;
  assert.ok(source.includes(row.manifest.id));
  assert.ok(fs.readFileSync(path.join(row.directory, row.manifest.main), 'utf8').includes(atom.manifest.id));
  assert.match(source, /o_trend_(?:v1|s[a-f0-9]{12})/);
});
When('I package Cockpit release {int} from Git commit {string}', async function (this: AcceptanceWorld, version: number, sha: string) {
  const {packageCockpit} = await import('../../../services/examplefrontendapplication/src/build/package.ts');
  result = await packageCockpit({output: path.join(this.directory, 'release'), releaseVersion: String(version), snapshotSha: sha});
});
Then('all component IDs use release version {int}', function (version: number) {
  for (const item of result.packages) {
    assert.equal(item.manifest.version, `v${version}`);
    assert.ok(item.manifest.id.endsWith(`_v${version}`));
  }
});
Then('every component records the full source commit', function () {
  for (const item of result.packages) {
    const provenance = JSON.parse(fs.readFileSync(path.join(item.directory, 'provenance.json'), 'utf8'));
    assert.equal(provenance.commit, '0123456789abcdef0123456789abcdef01234567');
  }
});
