import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { root } from '../src/build/cockpit.ts';

test('a malformed contract in a selected grandchild blocks preview and packaging before writing output', t => {
  const scratch = path.join(root, '.build');
  fs.mkdirSync(scratch, { recursive: true });
  const cwd = fs.mkdtempSync(path.join(scratch, 'design-'));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
  for (const file of ['src', 'contracts', 'render.ts'])
    fs.cpSync(path.join(root, file), path.join(cwd, file), { recursive: true });
  fs.writeFileSync(path.join(cwd, 'src/atoms/status-value/v1/index.design'), 'Design of "value"\n  follows "Unknown"');
  for (const entry of ['render.ts', 'src/build/package.ts']) {
    const child = spawnSync(process.execPath, ['--import', 'tsx', entry], {
      cwd, encoding: 'utf8', env: { ...process.env, PROTOPIPE_GIT_SHA: 'a'.repeat(40) },
    });
    assert.notEqual(child.status, 0, entry);
    assert.match(child.stderr, /Unknown ruleset "Unknown"/);
  }
  assert.equal(fs.existsSync(path.join(cwd, 'dist/catalog.manifest.json')), false);
  assert.equal(fs.existsSync(path.join(cwd, '.build/packages')), false);
});
