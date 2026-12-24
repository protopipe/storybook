import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stringify, parse } from 'yaml';
import { packageArtifact } from '../../services/frontend-tooling/src/artifacts.ts';
import { generateRepository } from '../../services/artifact-repository/src/generate.ts';

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-test-'));
  const source = path.join(root, 'source'); fs.mkdirSync(source);
  fs.writeFileSync(path.join(source, 'main.js'), 'render');
  const artifact = packageArtifact({directory: source, output: path.join(root, 'packages'), id: 'constructor', version: '1.0.0', level: 'atom', main: 'main.js', files: [{path: 'main.js', kind: 'javascript'}]});
  const config = path.join(root, 'repository.yaml'); const output = path.join(root, 'public');
  fs.writeFileSync(config, stringify({apiVersion: 'protopipe.dev/v1', packages: [{archive: path.relative(root, artifact.archive)}]}));
  return {root, artifact, config, output};
}
test('generation is idempotent, retains old versions without source archives, and uses explicit keys', () => {
  const input = setup();
  try {
    generateRepository(input);
    const index = fs.readFileSync(path.join(input.output, 'index.yaml'));
    generateRepository(input);
    assert.deepEqual(fs.readFileSync(path.join(input.output, 'index.yaml')), index);
    assert.equal(parse(index.toString()).entries.constructor.length, 1);
    fs.rmSync(input.artifact.archive);
    fs.writeFileSync(input.config, stringify({apiVersion: 'protopipe.dev/v1', packages: []}));
    generateRepository(input);
    assert.deepEqual(fs.readFileSync(path.join(input.output, 'index.yaml')), index);
  } finally {fs.rmSync(input.root, {recursive: true, force: true});}
});
test('rejects changed retained archives, foreign output, nested config and concurrent writers', () => {
  const input = setup();
  try {
    generateRepository(input);
    const indexed = parse(fs.readFileSync(path.join(input.output, 'index.yaml'), 'utf8'));
    const archive = path.join(input.output, indexed.entries.constructor[0].url);
    const before = fs.readFileSync(path.join(input.output, 'index.yaml'));
    fs.writeFileSync(archive, 'not an archive');
    assert.throws(() => generateRepository(input));
    assert.deepEqual(fs.readFileSync(path.join(input.output, 'index.yaml')), before);
    const foreign = path.join(input.root, 'foreign'); fs.mkdirSync(foreign);
    fs.writeFileSync(path.join(foreign, 'keep.txt'), 'preserve');
    assert.throws(() => generateRepository({...input, output: foreign}), /non-repository/);
    assert.equal(fs.readFileSync(path.join(foreign, 'keep.txt'), 'utf8'), 'preserve');
    assert.throws(() => generateRepository({...input, config: path.join(input.output, 'config.yaml')}), /outside/);
    fs.mkdirSync(input.output + '.lock');
    assert.throws(() => generateRepository(input), /EEXIST/);
  } finally {fs.rmSync(input.root, {recursive: true, force: true});}
});
test('existing index may not redirect retained package paths or follow symlinks', () => {
  const input = setup();
  try {
    generateRepository(input);
    const indexFile = path.join(input.output, 'index.yaml');
    const index = parse(fs.readFileSync(indexFile, 'utf8'));
    const entry = index.entries.constructor[0]; const original = entry.url;
    entry.url = '../escape.tgz'; fs.writeFileSync(indexFile, stringify(index));
    assert.throws(() => generateRepository(input), /Invalid repository URL/);
    entry.url = original; fs.writeFileSync(indexFile, stringify(index));
    const archive = path.join(input.output, original); fs.rmSync(archive); fs.symlinkSync(input.artifact.archive, archive);
    assert.throws(() => generateRepository(input), /Symlink/);
  } finally {fs.rmSync(input.root, {recursive: true, force: true});}
});

test('generated repository is readable by the host deployment user even with a private build umask', () => {
  const previous = process.umask(0o077);
  const input = setup();
  try {
    function check(directory: string) {
      assert.equal(fs.statSync(directory).mode & 0o005, 0o005, `Untraversable output: ${directory}`);
      for (const name of fs.readdirSync(directory)) {
        const file = path.join(directory, name); const stat = fs.statSync(file);
        if (stat.isDirectory()) check(file);
        else assert.equal(stat.mode & 0o004, 0o004, `Unreadable output: ${file}`);
      }
    }
    generateRepository(input);
    check(input.output);
  } finally {process.umask(previous);fs.rmSync(input.root, {recursive: true, force: true});}
});

test('a shared branch snapshot survives until its last publishing branch disappears', t => {
  const input = setup();
  t.after(() => fs.rmSync(input.root, {recursive: true, force: true}));
  generateRepository(input); // Retain an existing untracked version as well.
  const id = 'o_trend_s0123456789ab';
  const version = 's0123456789ab';
  const snapshot = packageArtifact({
    directory: path.join(input.root, 'source'), output: path.join(input.root, 'packages'), id, version,
    main: 'main.js', level: 'organism', files: [{path: 'main.js', kind: 'javascript'}], cdnLayout: 'component-id',
  });
  fs.writeFileSync(input.config, stringify({apiVersion: 'protopipe.dev/v1', packages: [{archive: snapshot.archive}]}));
  const liveBranches = new Set(['main', 'feature/one', 'feature/two']);
  for (const snapshotBranch of ['feature/one', 'feature/two']) {
    generateRepository({...input, retention: {liveBranches, snapshotBranch}});
  }
  const maintain = (branches: string[]) => generateRepository({output: input.output, retention: {liveBranches: new Set(branches)}});
  const retained = maintain(['main', 'feature/two']);
  const entry = retained.index.entries[id][0];
  assert.deepEqual(entry.branches, ['feature/two']);
  assert.deepEqual(retained.removed, []);
  const pruned = maintain(['main']);
  assert.deepEqual(pruned.removed, [`${id}/${version}`]);
  assert.equal(pruned.index.entries[id], undefined);
  assert.deepEqual(Object.keys(pruned.index.entries), ['constructor']);
  for (const url of [entry.url, ...entry.resources!.map(item => item.url)]) {
    assert.equal(fs.existsSync(path.join(input.output, url)), false);
  }
});

test('manual cleanup previews exact versions and rejects unknown selectors without applying changes', t => {
  const input = setup();
  t.after(() => fs.rmSync(input.root, {recursive: true, force: true}));
  const original = generateRepository(input);
  const [entry] = Object.values(original.index.entries).flat();
  const archive = path.join(input.output, entry.url);
  const indexFile = path.join(input.output, 'index.yaml');
  const before = fs.readFileSync(indexFile);
  const remove = ['constructor/1.0.0'];
  const preview = generateRepository({output: input.output, retention: {remove, dryRun: true}});
  assert.deepEqual(preview.removed, remove);
  assert.deepEqual(fs.readFileSync(indexFile), before);
  assert.ok(fs.existsSync(archive));
  assert.throws(() => generateRepository({output: input.output, retention: {remove: [...remove, 'missing/v1']}}), /Unknown artifact version/);
  assert.deepEqual(fs.readFileSync(indexFile), before);
  const applied = generateRepository({output: input.output, retention: {remove}});
  assert.deepEqual(applied.removed, remove);
  assert.deepEqual(Object.keys(applied.index.entries), []);
  assert.equal(fs.existsSync(archive), false);
});
