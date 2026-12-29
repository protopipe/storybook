import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { build, root } from './src/build/cockpit.ts';
import type { DesignContract } from '@protopipe/frontend-tooling/design-contracts';

const args = process.argv.slice(2);
let state: string | undefined;
let watch = false;
const contracts: DesignContract[] = [];
for (let index = 0; index < args.length; index++) {
  const arg = args[index];
  if (arg === '--watch') watch = true;
  else if (arg === '--design-contract' || arg === '--design-root') {
    const value = args[++index];
    if (!value || value.startsWith('--')) throw new Error(`Missing value for ${arg}`);
    if (arg === '--design-root') contracts.push({ id: value });
    else {
      const delimiter = value.indexOf('=');
      if (delimiter < 1 || delimiter === value.length - 1) throw new Error('Expected --design-contract CLASS=FILE');
      contracts.push({ id: value.slice(0, delimiter), source: fs.readFileSync(value.slice(delimiter + 1), 'utf8') });
    }
  } else if (arg === '--state' || arg === '--page') {
    const value = args[++index];
    if (!value || value.startsWith('--')) throw new Error(`Missing value for ${arg}`);
    if (arg === '--state') state = value;
    else if (value !== 'cockpit') throw new Error(`Unknown page: ${value}`);
  } else throw new Error(`Unknown argument: ${arg}`);
}
async function render() {
  const result = await build({ state, contracts });
  console.log(`Built pure page RFA and ${result.states.length} validated states in ${result.pageDir}`);
}
await render();
if (watch) {
  let timer: ReturnType<typeof setTimeout>;
  const watchers = ['src', 'contracts'].map(directory => fs.watch(path.join(root, directory), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      // A fresh process also reloads changed schemas, story metadata and adapters.
      const result = spawnSync(process.execPath, ['--import', 'tsx', path.join(root, 'render.ts'), ...args.filter(arg => arg !== '--watch')], { stdio: 'inherit' });
      if (result.error) console.error(result.error.message);
    }, 100);
  }));
  process.on('SIGINT', () => { clearTimeout(timer); watchers.forEach(watcher => watcher.close()); });
  console.log('Watching sources and contracts. Serve dist separately for a preview.');
}
