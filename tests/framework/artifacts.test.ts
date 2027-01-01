import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import { readDesignContracts } from '../../services/frontend-tooling/src/design-artifacts.ts';
import path from 'node:path';
import * as tar from 'tar';
import { gzipSync } from 'node:zlib';
import { packageArtifact, inspectArtifact, validateArtifactDirectory, safePath } from '../../services/frontend-tooling/src/artifacts.ts';

test('complete archive survives inspection and is independent of file timestamps and modes', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'artifact-'));
  try {
    const source = path.join(directory, 'source'); fs.mkdirSync(source);
    fs.writeFileSync(path.join(source, 'main.js'), 'function(context){return context.title;}');
    const options = {directory: source, output: path.join(directory, 'one'), id: 'card', level: 'organism' as const, main: 'main.js', files: [{path: 'main.js', kind: 'javascript' as const}]};
    const first = packageArtifact(options);
    const bytes = fs.readFileSync(first.archive);
    fs.chmodSync(path.join(source, 'main.js'), 0o755);
    fs.utimesSync(path.join(source, 'main.js'), new Date(), new Date());
    const second = packageArtifact({...options, output: path.join(directory, 'two')});
    assert.deepEqual(fs.readFileSync(second.archive), bytes);
    assert.deepEqual(inspectArtifact(first.archive), first.manifest);
    assert.equal(readDesignContracts([first.archive]).size, 0);
    fs.writeFileSync(path.join(source, 'main.js'), 'changed');
    assert.throws(() => validateArtifactDirectory(source), /checksum/);
    const forged = path.join(directory, 'forged.tgz');
    tar.create({file: forged, cwd: source, sync: true, gzip: true}, ['artifact.manifest.json', 'main.js']);
    assert.throws(() => inspectArtifact(forged), /checksum/);
  } finally { fs.rmSync(directory, {recursive: true, force: true}); }
});

test('package paths reject traversal, duplicates and symlinks', () => {
  for (const name of ['../escape', '/absolute', 'x/../y', 'x\\y', './x', 'x//y']) assert.throws(() => safePath(name), /Unsafe/);
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'artifact-'));
  try {
    fs.writeFileSync(path.join(directory, 'main.js'), 'ok');
    fs.symlinkSync('main.js', path.join(directory, 'alias.js'));
    const options = {directory, output: path.join(directory, 'out'), id: 'card', level: 'atom' as const, main: 'main.js', files: [{path: 'main.js', kind: 'javascript' as const}]};
    assert.throws(() => packageArtifact({...options, files: [...options.files, {path: 'alias.js', kind: 'javascript'}]}), /regular/);
    assert.throws(() => packageArtifact({...options, files: [...options.files, ...options.files]}), /Invalid artifact file/);
    const archive = path.join(directory, 'symlink.tgz');
    tar.create({file: archive, cwd: directory, sync: true, gzip: true}, ['alias.js']);
    assert.throws(() => inspectArtifact(archive), /Invalid artifact member/);
  } finally { fs.rmSync(directory, {recursive: true, force: true}); }
});

// No valid tar header is needed to trigger this: the gzip budget must be
// independent of declared archive-member sizes.
test('compressed input cannot exceed the total decompression budget', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'artifact-limit-'));
  try {
    const archive = path.join(directory, 'oversized.tgz');
    fs.writeFileSync(archive, gzipSync(Buffer.alloc(129 * 1024 * 1024)));
    assert.throws(() => inspectArtifact(archive), /larger than|output length|size/i);
  } finally { fs.rmSync(directory, {recursive: true, force: true}); }
});

test('a packaged design must identify its declared source and checksummed contract file', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'design-artifact-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  fs.writeFileSync(path.join(directory, 'component.json'), '{}');
  fs.writeFileSync(path.join(directory, 'index.design'), 'Design of "card"\n  width at least 44px');
  const options = {
    directory, output: path.join(directory, 'out'), id: 'o_card_v8', level: 'organism' as const, main: 'component.json',
    files: [{ path: 'component.json', kind: 'metadata' as const }, { path: 'index.design', kind: 'contract' as const }],
  };
  assert.throws(() => packageArtifact(options), /Missing artifact design declaration/);
  assert.throws(() => packageArtifact({ ...options, design: { name: 'card', path: 'component.json' } }), /Invalid artifact design/);
  assert.throws(() => packageArtifact({ ...options, design: { name: 'Card', path: 'index.design' } }), /Design name does not match/);
  const packaged = packageArtifact({ ...options, design: { name: 'card', path: 'index.design' } });
  assert.deepEqual(readDesignContracts([packaged.archive]).get('o_card_v8'), {
    id: 'card', source: fs.readFileSync(path.join(directory, 'index.design'), 'utf8'),
  });
  assert.throws(() => readDesignContracts([packaged.archive, packaged.archive]), /Duplicate selected artifact/);
  assert.deepEqual(inspectArtifact(packaged.archive).design, { name: 'card', path: 'index.design' });
  fs.writeFileSync(path.join(directory, 'index.design'), 'Design of "card"\n  width at least 30px');
  assert.throws(() => validateArtifactDirectory(directory), /checksum mismatch/);
});
