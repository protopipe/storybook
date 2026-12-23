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
