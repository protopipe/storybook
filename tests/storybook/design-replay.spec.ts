import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { compileDesignContractBuild, DesignContractBuildError } from '@protopipe/frontend-tooling/design-contract-build';
import { createApplication } from '../../services/storybook/src/server.ts';

test('a failed check reopens the retained composition at its recorded landing under a CI path', async ({ page }, testInfo) => {
  const dataDir = testInfo.outputPath('data');
  const replayDir = testInfo.outputPath('replays');
  const application = createApplication({ sources: [], dataDir, replayDir });
  const prefix = '/ci/storybook';
  const server = http.createServer((request, response) => {
    if (!request.url?.startsWith(prefix + '/')) {
      response.writeHead(404).end();
      return;
    }
    request.url = request.url.slice(prefix.length);
    application.emit('request', request, response);
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}${prefix}`;
    const html = `<!doctype html><html><style>body{margin:0} button{width:50px}</style><body>
      <main class="Checkout"><div style="height:1200px"></div>
        <section class="purchaseSection"><button class="buyButton">Buy</button><img src="assets/mark.svg"><div style="height:1000px"></div></section>
      </main></body></html>`;
    const assets = new Map([['assets/mark.svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>')]]);
    const check = compileDesignContractBuild([{
      id: 'Checkout',
      source: 'Design of "Checkout"\n  at "purchaseSection"\n    its "buyButton"\n      width at least 100px',
    }], undefined, { replay: { directory: replayDir, baseUrl } });
    const run = () => check(page, [{
      context: { scenario: 'Checkout payment', tags: ['mobile'] },
      async prepare(view) {
        await view.setViewportSize({ width: 500, height: 300 });
        await view.goto('about:blank');
        await view.setContent(html);
      },
      replay: { html, assets },
    }]);
    let replayUrl: string | undefined;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await run();
        throw new Error('Expected the width check to fail');
      } catch (error) {
        if (!(error instanceof DesignContractBuildError)) throw error;
        expect(error.checks).toHaveLength(1);
        const url = error.checks[0].replayUrl;
        expect(url).toMatch(new RegExp(`^${baseUrl}/design-checks/[a-f0-9]{64}/$`));
        expect(error.message).toContain(url);
        if (replayUrl) expect(url).toBe(replayUrl);
        replayUrl = url;
      }
    }
    expect(fs.readdirSync(replayDir)).toHaveLength(1);

    await page.goto(replayUrl!);
    await expect(page.getByRole('status')).toContainText('buyButton requires width at least 100px');
    await expect(page.locator('#context')).toHaveText('Checkout payment · mobile · 500 × 300');
    await expect(page.locator('#surface')).toHaveAttribute('data-ready', 'true');
    const replay = page.frameLocator('#preview');
    await expect(replay.getByRole('button', { name: 'Buy' })).toBeVisible();
    await expect(replay.locator('.Checkout')).toHaveCSS('outline-style', 'dashed');
    expect(await replay.locator('body').evaluate(() => [innerWidth, innerHeight, scrollY])).toEqual([500, 300, 1200]);
    expect(await replay.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(10);

    await page.reload();
    await expect(page.locator('#surface')).toHaveAttribute('data-ready', 'true');
    expect(await replay.locator('body').evaluate(() => scrollY)).toBe(1200);
    expect(fs.readdirSync(dataDir)).toEqual([]);

    const [id] = fs.readdirSync(replayDir);
    fs.writeFileSync(path.join(replayDir, id, 'assets', 'mark.svg'), '<svg/>');
    expect((await page.request.get(replayUrl!)).status()).toBe(410);
    await expect(run()).rejects.toThrow(/Could not retain the recorded view/);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
