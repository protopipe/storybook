import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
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
