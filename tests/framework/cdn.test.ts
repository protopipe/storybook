import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {parse, stringify} from 'yaml';
import {packageArtifact} from '../../services/frontend-tooling/src/artifacts.ts';
import {generateRepository} from '../../services/artifact-repository/src/generate.ts';

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cdn-'));
  const source = path.join(root, 'source');fs.mkdirSync(source);
  fs.writeFileSync(path.join(source, 'main.js'), 'export const value = 1;');
  const pkg = packageArtifact({directory: source, output: path.join(root, 'packages'), id: 'card', level: 'atom', version: '1.0.0', main: 'main.js', files: [{path: 'main.js', kind: 'javascript'}]});
  const config = path.join(root, 'repository.yaml');const output = path.join(root, 'public');
  fs.writeFileSync(config, stringify({apiVersion: 'protopipe.dev/v1', packages: [{archive: pkg.archive}]}));
  generateRepository({config, output});
  return {root, config, output, indexFile: path.join(output, 'index.yaml')};
}
test('CDN metadata is validated against archive contents independently of YAML key ordering', () => {
  const input = setup();
  try {
    const index = parse(fs.readFileSync(input.indexFile, 'utf8'));
    index.entries.card[0].resources[0] = Object.fromEntries(Object.entries(index.entries.card[0].resources[0]).reverse());
    fs.writeFileSync(input.indexFile, stringify(index));generateRepository(input);
    const changed = parse(fs.readFileSync(input.indexFile, 'utf8'));changed.entries.card[0].resources[0].url = 'https://elsewhere.test/asset.js';
    fs.writeFileSync(input.indexFile, stringify(changed));const before = fs.readFileSync(input.indexFile);
    assert.throws(() => generateRepository(input), /CDN index integrity/);
    assert.deepEqual(fs.readFileSync(input.indexFile), before);
  } finally {fs.rmSync(input.root, {recursive: true, force: true});}
});
test('archive-only migration rejects present corrupt assets and dangling symlink parents', () => {
  const input = setup();
  try {
    const index = parse(fs.readFileSync(input.indexFile, 'utf8'));delete index.entries.card[0].resources;
    fs.writeFileSync(input.indexFile, stringify(index));
    const file = path.join(input.output, 'cdn/atom/card/1.0.0/main.js');
    fs.writeFileSync(file, 'tampered');assert.throws(() => generateRepository(input), /CDN checksum/);
    fs.rmSync(path.join(input.output, 'cdn'), {recursive: true});
    fs.symlinkSync(path.join(input.root, 'missing'), path.join(input.output, 'cdn'));
    assert.throws(() => generateRepository(input), /Symlink/);
  } finally {fs.rmSync(input.root, {recursive: true, force: true});}
});

test('migration removes old RFA and ABI CDN entries while retaining the original archive', () => {
  const input = setup();
  try {
    const source = path.join(input.root, 'source');
    const scripts = ['runtime/protopipe-abi.js', 'runtime/cockpit/assets/cockpit.rfa.js'];
    fs.mkdirSync(path.join(source, 'runtime/cockpit/assets'), {recursive: true});
    for (const script of scripts) fs.writeFileSync(path.join(source, script), script);
    const artifact = packageArtifact({
      directory: source, output: path.join(input.root, 'packages'), id: 'p_cockpit_v1',
      version: '1.0.0', level: 'page', main: scripts[1],
      files: scripts.map(script => ({path: script, kind: 'javascript'})),
    });
    fs.writeFileSync(input.config, stringify({apiVersion: 'protopipe.dev/v1', packages: [{archive: artifact.archive}]}));
    const {index} = generateRepository(input);
    const entry = index.entries.p_cockpit_v1[0];
    const bytes = fs.readFileSync(path.join(input.output, entry.url));
    entry.resources = artifact.manifest.files.map(file => {
      const url = 'cdn/page/p_cockpit_v1/1.0.0/' + file.path;
      const target = path.join(input.output, url);
      fs.mkdirSync(path.dirname(target), {recursive: true});
      fs.copyFileSync(path.join(source, file.path), target);
      return {source: file.path, kind: 'javascript', url, sha256: file.sha256, size: fs.statSync(target).size};
    });
    fs.writeFileSync(input.indexFile, stringify(index));
    const migrated = generateRepository(input).index.entries.p_cockpit_v1[0];
    assert.deepEqual(migrated.resources, []);
    assert.deepEqual(fs.readFileSync(path.join(input.output, migrated.url)), bytes);
    for (const resource of entry.resources) assert.equal(fs.existsSync(path.join(input.output, resource.url)), false);
    assert.deepEqual(generateRepository(input).index.entries.p_cockpit_v1[0], migrated);
  } finally {fs.rmSync(input.root, {recursive: true, force: true});}
});
