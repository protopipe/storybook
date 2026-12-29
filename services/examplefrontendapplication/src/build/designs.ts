import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { compileDesignContractBuild } from '@protopipe/frontend-tooling/design-contract-build';
import type { DesignContract } from '@protopipe/frontend-tooling/design-contracts';

const assetTypes: Record<string, string> = {
  '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.woff2': 'font/woff2',
};

const contexts = [
  { tag: 'desktop', viewport: { width: 1440, height: 1000 } },
  { tag: 'mobile', viewport: { width: 390, height: 844 } },
];

// Cockpit template roots that remain boundaries when they have no design file.
const roots = new Map([
  ['pages/cockpit', ['app']],
  ['molecules/status-row/v1', ['status-row']],
  ['organisms/strategy-card/v1', ['card']],
  ['organisms/trend/v1', ['spark', 'mini-spark']],
]);

interface State {
  id: string;
  name: string;
  html: string;
  instances: Map<string, string[]>;
}

export function cockpitDesignGate(
  root: string, sources: Map<string, string>, designs: Map<string, Required<DesignContract>>, extra: DesignContract[],
) {
  const contracts: DesignContract[] = [...designs.values(), ...extra];
  for (const [artifact, source] of sources) {
    if (designs.has(artifact)) continue;
    for (const id of roots.get(source) ?? []) {
      if (!contracts.some(item => item.id === id)) contracts.push({ id });
    }
  }
  if (!contracts.some(contract => contract.source !== undefined)) return async () => {};
  const dataDirectory = process.env.STORYBOOK_DATA_DIR || path.resolve(root, '../storybook/.data');
  const directory = process.env.STORYBOOK_DESIGN_REPLAY_DIR ?? path.join(dataDirectory, 'design-checks');
  const replay = { directory, baseUrl: process.env.STORYBOOK_BASE_URL || 'http://localhost:3000' };
  const verify = compileDesignContractBuild(contracts, {
    tags: contexts.map(({ tag }) => tag),
    contexts: contexts.map(({ tag }) => ({ tags: [tag] })),
  }, { replay });

  return async (states: State[]) => {
    const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
    try {
      const page = await browser.newPage();
      const origin = 'http://cockpit-build.test';
      const documents = new Map(states.map(item => [`/cockpit/${item.id}.rfa.html`, item.html]));
      const assetDirectory = path.join(root, 'src/pages/cockpit/assets');
      const assets = new Map(fs.readdirSync(assetDirectory, { withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => [`assets/${entry.name}`, fs.readFileSync(path.join(assetDirectory, entry.name))]));
      const assetPaths = new Map([...assets].map(([file, body]) => [
        `/cockpit/assets/${encodeURIComponent(path.basename(file))}`,
        { body, contentType: assetTypes[path.extname(file).toLowerCase()] ?? 'application/octet-stream' },
      ]));
      await page.route(`${origin}/**`, async route => {
        const pathname = new URL(route.request().url()).pathname;
        const html = documents.get(pathname);
        const asset = assetPaths.get(pathname);
        if (html !== undefined) await route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
        else if (asset) await route.fulfill(asset);
        else await route.fulfill({ status: 404 });
      });
      await verify(page, states.flatMap(item => contexts.map(({ tag, viewport }) => ({
        context: { scenario: item.name, tags: [tag] },
        replay: { html: item.html, assets },
        async prepare(view) {
          await view.setViewportSize(viewport);
          await view.goto(`${origin}/cockpit/${item.id}.rfa.html`);
          for (const [artifact, design] of designs) {
            const outputs = item.instances.get(artifact) ?? [];
            const { valid, count } = await view.evaluate(({ outputs, name }) => {
              // Check ownership on each RFA return, independently of unrelated matching classes.
              const parser = new DOMParser();
              const valid = outputs.every(html => {
                const body = parser.parseFromString(html, 'text/html').body;
                return body.childElementCount === 1 && body.firstElementChild!.classList.contains(name)
                  && !Array.from(body.childNodes).some(node => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
              });
              return { valid, count: document.getElementsByClassName(name).length };
            }, { outputs, name: design.id });
            if (!valid) throw new Error(`${artifact} must render one root with class "${design.id}"`);
            if (count !== outputs.length)
              throw new Error(`Design "${design.id}" expected ${outputs.length} roots for ${artifact} but found ${count}`);
          }
        },
      }))));
    } finally {
      await browser.close();
    }
  };
}
