import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import type {AddressInfo} from 'node:net';
import {Given, When, Then} from '@cucumber/cucumber';
import {parse, stringify} from 'yaml';
import {packageArtifact, digest, type FileKind} from '../../../services/frontend-tooling/src/artifacts.ts';
import {generateRepository, type RepositoryIndex} from '../../../services/artifact-repository/src/generate.ts';
import type {AcceptanceWorld} from '../support/world.ts';

let config: string;
let output: string;
let originals: Map<string, Buffer>;
let before: string;
let failure: Error | undefined;
function fixture(root: string, version = '1.0.0') {
  const directory = fs.mkdtempSync(path.join(root, 'cdn-source-'));
  const contents: Array<[string, FileKind, string]> = [
    ['assets/style.css', 'css', 'body{background-image:url("./icon%20%231.svg")}'],
    ['assets/main.js', 'javascript', 'import {value} from "./chunk.js";export {value};'],
    ['assets/chunk.js', 'javascript', `export const value=${JSON.stringify(version)};`],
    ['assets/icon #1.svg', 'image', '<svg xmlns="http://www.w3.org/2000/svg"/>'],
    ['sources/main.ts', 'typescript', 'export const value: string = "source";'],
    ['contracts/input.json', 'contract', '{}'], ['mocks/state.json', 'stubdata', '{}'],
    ['sources/main.hbs', 'template', '<h1>{{title}}</h1>'],
  ];
  for (const [file, , bytes] of contents) {fs.mkdirSync(path.dirname(path.join(directory, file)), {recursive: true});fs.writeFileSync(path.join(directory, file), bytes);}
  return packageArtifact({directory, output: path.join(root, 'archives'), id: 'card', version, level: 'organism', main: 'assets/main.js', files: contents.map(([file, kind]) => ({path: file, kind}))});
}
function configure(root: string, archives: string[]) {
  config = path.join(root, 'cdn-repository.yaml'); output = path.join(root, 'cdn-public');
  fs.writeFileSync(config, stringify({apiVersion: 'protopipe.dev/v1', packages: archives.map(archive => ({archive}))}));
}
function index(): RepositoryIndex {return parse(fs.readFileSync(path.join(output, 'index.yaml'), 'utf8'));}
function snapshot() {
  const files: string[] = [];
  function walk(directory: string) {for (const name of fs.readdirSync(directory).sort()) {const file = path.join(directory, name);if (fs.statSync(file).isDirectory()) walk(file);else files.push(`${path.relative(output, file)}:${digest(fs.readFileSync(file))}`);}}
  walk(output); return files.join('\n');
}
Given('a component archive has CSS, JavaScript, images and supporting source files', function (this: AcceptanceWorld) {
  const artifact = fixture(this.directory); originals = new Map(artifact.manifest.files.map(file => [file.path, fs.readFileSync(path.join(artifact.directory, file.path))]));
  configure(this.directory, [artifact.archive]);
});
Given('a versioned component archive declares CSS, JavaScript and nested media', function (this: AcceptanceWorld) {
  const directory = fs.mkdtempSync(path.join(this.directory, 'modern-cdn-'));
  const files: Array<[string, FileKind, string]> = [
    ['component.rfa.json', 'metadata', '{"id":"o_card_s0123456789ab","version":"s0123456789ab"}'],
    ['styles.css', 'css', 'body{background:url("../images/o_card_s0123456789ab/icon%20%231.svg")}'],
    ['bundle.js', 'javascript', 'export const card=true;'],
    ['images/icon #1.svg', 'image', '<svg/>'], ['media/demo clip.webm', 'media', 'video-bytes'],
  ];
  for (const [file, , bytes] of files) {fs.mkdirSync(path.dirname(path.join(directory, file)), {recursive: true});fs.writeFileSync(path.join(directory, file), bytes);}
  const artifact = packageArtifact({directory, output: path.join(this.directory, 'archives'), id: 'o_card_s0123456789ab', version: 's0123456789ab', level: 'organism', main: 'component.rfa.json', cdnLayout: 'component-id', files: files.map(([file, kind]) => ({path: file, kind}))});
  originals = new Map(artifact.manifest.files.map(file => [file.path, fs.readFileSync(path.join(artifact.directory, file.path))]));
  configure(this.directory, [artifact.archive]);
});
When('I generate its CDN repository', function () {generateRepository({config, output});});
Then('its archive remains downloadable under packages', function () {assert.ok(fs.existsSync(path.join(output, index().entries.card[0].url)));assert.ok(index().entries.card[0].url.startsWith('packages/'));});
Then('only declared CSS, JavaScript and images appear under cdn', function () {
  const resources = index().entries.card[0].resources!; assert.equal(resources.length, 4);
  assert.deepEqual(resources.map(resource => resource.kind).sort(), ['css', 'image', 'javascript', 'javascript']);
  for (const resource of resources) {assert.ok(resource.url.startsWith('cdn/organism/card/1.0.0/'));assert.equal(resource.sha256, digest(originals.get(resource.source)!));}
});
Then('the repository page has a separate static resources section', function () {assert.match(fs.readFileSync(path.join(output, 'index.html'), 'utf8'), /<h2>Static resources \(CDN\)<\/h2>/);});
Then('every CDN URL returns its original bytes beneath a project path', async function () {
  const server = http.createServer((request, response) => {
    const pathname = new URL(request.url!, 'http://localhost').pathname;
    const relative = decodeURIComponent(pathname.slice('/project/'.length));
    const file = path.resolve(output, relative);
    if (!pathname.startsWith('/project/') || !file.startsWith(output + path.sep) || !fs.existsSync(file)) {response.writeHead(404).end();return;}
    response.end(fs.readFileSync(file));
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/project/`;
    for (const resource of index().entries.card[0].resources!) {
      const response = await fetch(new URL(resource.url, base));assert.equal(response.status, 200);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), originals.get(resource.source));
    }
  } finally {await new Promise<void>(resolve => server.close(() => resolve()));}
});
Then('the stylesheet image and JavaScript import resolve within that version', function () {
  const resources = index().entries.card[0].resources!;
  const url = (source: string) => new URL(resources.find(resource => resource.source === source)!.url, 'https://example.test/project/');
  assert.equal(new URL('./icon%20%231.svg', url('assets/style.css')).href, url('assets/icon #1.svg').href);
  assert.equal(new URL('./chunk.js', url('assets/main.js')).href, url('assets/chunk.js').href);
});
Then('CSS and JavaScript use flat component ID filenames', function () {
  const resources = index().entries['o_card_s0123456789ab'][0].resources!;
  assert.ok(resources.some(resource => resource.url === 'cdn/css/o_card_s0123456789ab.css'));
  assert.ok(resources.some(resource => resource.url === 'cdn/js/o_card_s0123456789ab.js'));
});
Then('images and media use a component ID directory', function () {
  const resources = index().entries['o_card_s0123456789ab'][0].resources!;
  assert.ok(resources.some(resource => resource.url === 'cdn/images/o_card_s0123456789ab/icon%20%231.svg'));
  assert.ok(resources.some(resource => resource.url === 'cdn/media/o_card_s0123456789ab/demo%20clip.webm'));
});
Then('every component CDN URL returns its original bytes', function () {
  for (const resource of index().entries['o_card_s0123456789ab'][0].resources!) {
    assert.equal(digest(fs.readFileSync(path.join(output, decodeURIComponent(resource.url)))), resource.sha256);
    assert.equal(resource.sha256, digest(originals.get(resource.source)!));
  }
});
Given('a CDN repository already contains card version {string}', function (this: AcceptanceWorld, version: string) {configure(this.directory, [fixture(this.directory, version).archive]);generateRepository({config, output});failure = undefined;});
When('I add card version {string} without relisting the original', function (this: AcceptanceWorld, version: string) {configure(this.directory, [fixture(this.directory, version).archive]);generateRepository({config, output});});
Then('both versions keep their own CDN URLs and bytes', function () {
  assert.equal(index().entries.card.length, 2);
  for (const entry of index().entries.card) {for (const resource of entry.resources!) {assert.ok(resource.url.includes(`/${entry.version}/`));assert.equal(digest(fs.readFileSync(path.join(output, decodeURIComponent(resource.url)))), resource.sha256);}}
});
Given('an archive-only repository contains card version {string}', function (this: AcceptanceWorld, version: string) {
  configure(this.directory, [fixture(this.directory, version).archive]);generateRepository({config, output});
  const old = index();delete old.entries.card[0].resources;fs.writeFileSync(path.join(output, 'index.yaml'), stringify(old));fs.rmSync(path.join(output, 'cdn'), {recursive: true});
});
When('I regenerate it without new package inputs', function (this: AcceptanceWorld) {configure(this.directory, []);generateRepository({config, output});});
Then('the retained version has verified direct CDN resources', function () {assert.equal(index().entries.card[0].resources!.length, 4);for (const resource of index().entries.card[0].resources!) assert.equal(digest(fs.readFileSync(path.join(output, decodeURIComponent(resource.url)))), resource.sha256);});
When('I regenerate it after its published stylesheet was modified', function () {
  const resource = index().entries.card[0].resources!.find(item => item.kind === 'css')!;
  fs.writeFileSync(path.join(output, decodeURIComponent(resource.url)), 'tampered');before = snapshot();
  try {generateRepository({config, output});} catch (error) {failure = error as Error;}
});
Then('CDN generation fails identifying the corrupted resource', function () {assert.match(failure?.message ?? '', /CDN checksum mismatch:.*style.css/);});
Then('its previous generated files remain unchanged', function () {assert.equal(snapshot(), before);});
