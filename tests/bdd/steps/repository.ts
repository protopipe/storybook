import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { Given, When, Then } from '@cucumber/cucumber';
import { parse, stringify } from 'yaml';
import * as tar from 'tar';
import { packageArtifact, digest } from '../../../services/frontend-tooling/src/artifacts.ts';
import { generateRepository } from '../../../services/artifact-repository/src/generate.ts';
import type { AcceptanceWorld } from '../support/world.ts';

interface Entry {version: string; url: string; digest: string}
let config: string;
let output: string;
let before: string;
let failure: Error | undefined;
function fixture(root: string, id: string, version: string, text = 'original') {
  const source = fs.mkdtempSync(path.join(root, 'component-'));
  fs.writeFileSync(path.join(source, 'main.js'), text);
  return packageArtifact({directory: source, output: path.join(root, 'archives'), id, version, level: 'atom', main: 'main.js', files: [{path: 'main.js', kind: 'javascript'}]});
}
function configure(root: string, archives: string[]) {
  config = path.join(root, 'repository.yaml');
  output = path.join(root, 'repository');
  fs.writeFileSync(config, stringify({apiVersion: 'protopipe.dev/v1', packages: archives.map(archive => ({archive: path.relative(root, archive)}))}));
}
function entries(): Record<string, Entry[]> {return parse(fs.readFileSync(path.join(output, 'index.yaml'), 'utf8')).entries;}
function snapshot(): string {
  const files: Array<[string, string]> = [];
  function walk(root: string, relative = '') {
    for (const name of fs.readdirSync(root).sort()) {
      const file = path.join(root, name); const rel = relative + name;
      if (fs.statSync(file).isDirectory()) walk(file, rel + '/');
      else files.push([rel, digest(fs.readFileSync(file))]);
    }
  }
  walk(output); return JSON.stringify(files);
}
Given('a repository list contains card versions {string} and {string} and badge version {string}', function (this: AcceptanceWorld, one: string, two: string, badge: string) {
  configure(this.directory, [fixture(this.directory, 'card', one).archive, fixture(this.directory, 'card', two).archive, fixture(this.directory, 'badge', badge).archive]);
});
When('I generate the static artifact repository', function () {generateRepository({config, output});});
Then('its YAML index exposes all three versions with matching archive digests', function () {
  const records = entries();
  assert.equal(Object.values(records).flat().length, 3);
  for (const entry of Object.values(records).flat()) {
    assert.ok(!entry.url.startsWith('/'));
    assert.equal(digest(fs.readFileSync(path.join(output, entry.url))), entry.digest);
  }
  assert.ok(fs.existsSync(path.join(output, '.nojekyll')));
  assert.match(fs.readFileSync(path.join(output, 'index.html'), 'utf8'), /index.yaml/);
});
Then('the packages can be fetched beneath a GitHub Pages project path', async function () {
  const server = http.createServer((request, response) => {
    const relative = request.url?.replace(/^\/project\//, '') ?? '';
    const file = path.join(output, relative);
    if (!request.url?.startsWith('/project/') || !fs.existsSync(file)) {response.writeHead(404).end(); return;}
    response.end(fs.readFileSync(file));
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/project/`;
    const response = await fetch(base + 'index.yaml'); assert.equal(response.status, 200);
    const index = parse(await response.text());
    for (const entry of Object.values(index.entries).flat() as Entry[]) {
      const archive = await fetch(new URL(entry.url, base)); assert.equal(archive.status, 200);
      assert.equal(digest(Buffer.from(await archive.arrayBuffer())), entry.digest);
    }
  } finally { await new Promise<void>(resolve => server.close(() => resolve())); }
});
Given('an existing repository contains card version {string}', function (this: AcceptanceWorld, version: string) {
  configure(this.directory, [fixture(this.directory, 'card', version).archive]);
  generateRepository({config, output}); before = snapshot(); failure = undefined;
});
When('I generate it with only card version {string} in the input list', function (this: AcceptanceWorld, version: string) {
  configure(this.directory, [fixture(this.directory, 'card', version).archive]); generateRepository({config, output});
});
Then('both card versions are still available', function () {
  assert.deepEqual(entries().card.map(entry => entry.version).sort(), ['1.0.0', '2.0.0']);
});
When('I attempt to publish different content as card version {string}', function (this: AcceptanceWorld, version: string) {
  configure(this.directory, [fixture(this.directory, 'card', version, 'changed').archive]);
  try { generateRepository({config, output}); } catch (error) {failure = error as Error;}
});
Then('generation fails with a version conflict', function () {assert.match(failure?.message ?? '', /conflict/i);});
Then('the previous repository remains unchanged', function () {assert.equal(snapshot(), before);});
When('I attempt to add an archive with invalid file checksums', function (this: AcceptanceWorld) {
  const artifact = fixture(this.directory, 'broken', '1.0.0');
  fs.writeFileSync(path.join(artifact.directory, 'main.js'), 'tampered');
  const corrupt = path.join(this.directory, 'corrupt.tgz');
  tar.create({file: corrupt, cwd: artifact.directory, sync: true, gzip: true}, ['artifact.manifest.json', 'main.js']);
  configure(this.directory, [corrupt]);
  try {generateRepository({config, output});} catch (error) {failure = error as Error;}
});
Then('generation fails with a checksum error', function () {assert.match(failure?.message ?? '', /checksum/i);});
