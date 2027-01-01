import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Given, Then, When } from '@cucumber/cucumber';
import { readArtifact } from '@protopipe/frontend-tooling/artifacts';
import type { AcceptanceWorld } from '../support/world.ts';

Given('the Cockpit status value owns this design', function (this: AcceptanceWorld, source: string) {
  const application = path.resolve('services/examplefrontendapplication');
  const dependencies = path.join(application, 'node_modules');
  if (fs.existsSync(dependencies)) fs.symlinkSync(dependencies, path.join(this.directory, 'node_modules'), 'junction');
  for (const file of ['src', 'contracts', 'render.ts'])
    fs.cpSync(path.join(application, file), path.join(this.directory, file), { recursive: true });
  const atom = path.join(this.directory, 'src/atoms/status-value/v1');
  fs.writeFileSync(path.join(atom, 'index.hbs'), '<strong class="status-value">{{value}}</strong>');
  fs.writeFileSync(path.join(atom, 'index.design'), source);
  this.artifactSource = source;
  const unused = path.join(this.directory, 'src/atoms/unused');
  fs.mkdirSync(unused);
  fs.writeFileSync(path.join(unused, 'index.design'), 'not a design');
});

function run(world: AcceptanceWorld, entry: string) {
  const result = spawnSync(process.execPath, ['--import', 'tsx', entry], {
    cwd: world.directory, encoding: 'utf8',
    env: { ...process.env, PROTOPIPE_GIT_SHA: 'a'.repeat(40), PROTOPIPE_RELEASE_VERSION: '8', STORYBOOK_DESIGN_REPLAY_DIR: path.join(world.directory, 'replays'),
      STORYBOOK_BASE_URL: 'https://storybook.example.test/preview' },
  });
  if (result.error) throw result.error;
  assert.notEqual(result.status, null, result.stderr);
  world.lastStatus = result.status!;
  world.rendered = result.stderr;
}

When('I build the isolated Cockpit preview', { timeout: 90_000 }, function (this: AcceptanceWorld) {
  run(this, 'render.ts');
});

Then('the preview is rejected for the status value font size before export', function (this: AcceptanceWorld) {
  assert.notEqual(this.lastStatus, 0);
  assert.match(this.rendered, /status-value requires font size at least 900px/);
  assert.match(this.rendered, /desktop/);
  assert.match(this.rendered, /mobile/);
  const replay = /https:\/\/storybook\.example\.test\/preview\/design-checks\/([a-f0-9]{64})\//.exec(this.rendered);
  assert.ok(replay, this.rendered);
  const view = path.join(this.directory, 'replays', replay[1]);
  assert.match(fs.readFileSync(path.join(view, 'view.html'), 'utf8'), /class="status-value"/);
  assert.ok(fs.existsSync(path.join(view, 'assets/protopipe-logo-color-small.svg')));
  assert.equal(fs.existsSync(path.join(this.directory, 'dist')), false);
});

When('I package the isolated Cockpit release', { timeout: 90_000 }, function (this: AcceptanceWorld) {
  run(this, 'src/build/package.ts');
});

Then('the status value archive alone declares and contains the original design', function (this: AcceptanceWorld) {
  assert.equal(this.lastStatus, 0, this.rendered);
  const directory = path.join(this.directory, '.build/packages');
  const packages = fs.readdirSync(directory).filter(name => name.endsWith('.tgz'))
    .map(name => readArtifact(path.join(directory, name)));
  assert.equal(packages.length, 5);
  const owners = packages.filter(item => item.manifest.design);
  assert.equal(owners.length, 1);
  const [{ manifest, files }] = owners;
  assert.equal(manifest.id, 'a_status-value_v8');
  assert.deepEqual(manifest.design, { name: 'status-value', path: 'index.design' });
  assert.equal(files.get(manifest.design!.path)?.toString(), this.artifactSource);
});

Then("the preview is rejected for the status value claiming its parent's root", function (this: AcceptanceWorld) {
  assert.notEqual(this.lastStatus, 0);
  assert.match(this.rendered, /atoms\/status-value\/v1 must render one root with class "status-row"/);
  assert.equal(fs.existsSync(path.join(this.directory, 'dist')), false);
});
