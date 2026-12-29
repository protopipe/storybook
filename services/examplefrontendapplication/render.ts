import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { build, prepareCockpitBuild, root } from './src/build/cockpit.ts';
import { compileDesignContractBuild } from '@protopipe/frontend-tooling/design-contract-build';
import type { DesignContract } from '@protopipe/frontend-tooling/design-contracts';
import { chromium } from '@playwright/test';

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
  const contexts = [
    { tag: 'desktop', viewport: { width: 1440, height: 1000 } },
    { tag: 'mobile', viewport: { width: 390, height: 844 } },
  ];
  const verify = compileDesignContractBuild(contracts, {
    tags: contexts.map(({ tag }) => tag),
    contexts: contexts.map(({ tag }) => ({ tags: [tag] })),
  });
  const prepared = prepareCockpitBuild();
  if (contracts.some(contract => contract.source !== undefined)) {
    const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
    try {
      const page = await browser.newPage();
      const origin = 'http://cockpit-build.test';
      const documents = new Map(prepared.states.map(item => [`/cockpit/${item.id}.rfa.html`, item.html]));
      const assetDirectory = path.join(root, 'src/pages/cockpit/assets');
      const assets = new Map(fs.readdirSync(assetDirectory, { withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => [`/cockpit/assets/${encodeURIComponent(entry.name)}`, path.join(assetDirectory, entry.name)]));
      await page.route(`${origin}/**`, async route => {
        const pathname = new URL(route.request().url()).pathname;
        const html = documents.get(pathname);
        const asset = assets.get(pathname);
        if (html !== undefined) await route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
        else if (asset) await route.fulfill({ path: asset });
        else await route.fulfill({ status: 404 });
      });
      await verify(page, prepared.states.flatMap(item => contexts.map(({ tag, viewport }) => ({
        context: { scenario: item.name, tags: [tag] },
        async prepare(view) {
          await view.setViewportSize(viewport);
          await view.goto(`${origin}/cockpit/${item.id}.rfa.html`);
        },
      }))));
    } finally {
      await browser.close();
    }
  }
  const result = build({ state, prepared });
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
