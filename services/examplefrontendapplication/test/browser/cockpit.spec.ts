import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import { visualViolations } from './visual-contract.ts';
const read = (name: string) => JSON.parse(fs.readFileSync(new URL(name, import.meta.url), 'utf8'));
const story = read('../../src/pages/cockpit/story.json');
const visualContract = read('../../contracts/cockpit-visual.contract.json');

for (const state of story.states) {
  test(`${state.id}: static content, resources and visual contract`, async ({ page, baseURL }, testInfo) => {
    const failures: string[] = [];
    page.on('pageerror', error => failures.push(error.message));
    page.on('requestfailed', request => failures.push(`Failed resource: ${request.url()}`));
    page.on('response', response => { if (response.status() >= 400) failures.push(`HTTP ${response.status()}: ${response.url()}`); });
    await page.route('**/*', route => {
      if (new URL(route.request().url()).origin !== new URL(baseURL!).origin) {
        failures.push(`External dependency: ${route.request().url()}`);
        return route.abort();
      }
      return route.continue();
    });
    await page.goto(`/artifacts/examplefrontendapplication/cockpit/${state.id}.html`);
    const data = read(`../../dist/cockpit/mocks/${state.id}.json`);
    await expect(page).toHaveTitle(data.title);
    await expect(page.getByRole('heading', { name: data.hero.title, exact: true, includeHidden: true }).first()).toHaveText(data.hero.title);
    await expect(page.locator('#strategyGrid .card')).toHaveCount(data.strategies.length);
    await expect(page.locator('.status-row strong')).toHaveText(
      data.direction.health.statusRows.map(({ value }: { value: string | number }) => String(value)),
    );
    await expect(page.locator('.side #question')).toHaveText(data.detail.question);
    await expect(page.locator('script')).toHaveCount(0);
    const nav = page.getByRole('navigation', { name: 'Story states' });
    await expect(nav.locator('[aria-current="page"]')).toHaveText(state.name);
    await expect(page.locator('img')).toHaveCount(1);
    expect(await page.locator('img').evaluateAll(images => images.every(image => (image as HTMLImageElement).complete && (image as HTMLImageElement).naturalWidth > 0))).toBe(true);
    expect(await visualViolations(page, visualContract)).toEqual([]);
    await testInfo.attach(`${state.id}-rendered-page`, { body: await page.screenshot({ fullPage: false }), contentType: 'image/png' });
    expect(failures).toEqual([]);
  });
}

test('story links switch resolved states and expose the consumer contract', async ({ page }) => {
  await page.goto('/artifacts/examplefrontendapplication/index.html');
  await page.getByRole('link', { name: 'Open cockpit' }).click();
  const nav = page.getByRole('navigation', { name: 'Story states' });
  for (const state of story.states) {
    await nav.getByRole('link', { name: state.name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/cockpit/${state.id}\\.html$`));
    await expect(nav.locator('[aria-current="page"]')).toHaveText(state.name);
  }
  const response = await page.request.get('/artifacts/examplefrontendapplication/cockpit/contracts/consumer-contract.json');
  expect(response.ok()).toBe(true);
  const contract = await response.json();
  expect(contract.providerVerified).toBe(false);
  expect(contract.examples).toHaveLength(story.states.length);
});

test('same RFA renders through the browser ABI without external template dependencies', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => Boolean(window.protopipeAbi));
  const data = read('../../dist/cockpit/mocks/default.json');
  const {registrations} = read('../../dist/cockpit/registrations.json');
  for (const {script} of registrations) {
    await page.addScriptTag({url: '/artifacts/examplefrontendapplication/cockpit/' + script});
  }
  const result = await page.evaluate(input => {
    const first = window.protopipeAbi.renderTemplate('p_cockpit_v1', input);
    return { deterministic: first === window.protopipeAbi.renderTemplate('p_cockpit_v1', input), html: first };
  }, data);
  const variant = await page.evaluate(input => {
    window.protopipeAbi.registerRfa('alternative', context => '<aside>' + context.namespace + '</aside>');
    return window.protopipeAbi.renderTemplate('p_cockpit_v1', input, [{
      old: 'organisms/strategy-card/v1', new: 'alternative', namespace: 'p_cockpit_v1.1.organisms/strategy-card/v1',
    }]);
  }, data);
  expect(variant).toContain('<aside>p_cockpit_v1.1.organisms/strategy-card/v1</aside>');
  expect(variant.match(/<aside>p_cockpit_v1/g)).toHaveLength(1);
  expect(result.deterministic).toBe(true);
  expect(result.html).toContain(data.hero.title);
  expect(result.html).not.toMatch(/<script\b/i);
});

test('parent CSS cannot silently weaken the declared card padding', async ({ page }) => {
  await page.goto('/artifacts/examplefrontendapplication/cockpit/default.html');
  expect(await visualViolations(page, visualContract)).toEqual([]);
  await page.addStyleTag({ content: '.app .card { padding: 0 !important; }' });
  await expect.poll(() => visualViolations(page, visualContract)).toContain('.card padding below 16px');
});

test('default overview preserves the published pitch content and real logo', async ({ page }) => {
  await page.goto('/artifacts/examplefrontendapplication/cockpit/default.html');
  await expect(page.locator('.app')).toHaveClass(/pitch-overview/);
  await expect(page.locator('.hero')).toBeHidden();
  await expect(page.locator('.signal-quadrant')).toHaveCount(4);
  await expect(page.locator('.financial-mini')).toHaveCount(4);
  await expect(page.locator('#strategyGrid .card')).toHaveCount(5);
  await expect(page.locator('.mini-spark')).toHaveCount(4);
  await expect(page.locator('.card .spark')).toHaveCount(5);
  await expect(page.locator('.logo-img')).toHaveAttribute('src', './assets/protopipe-logo-color-small.svg');
});

test('pitch layout retains its contracts across responsive breakpoints', async ({ page }) => {
  await page.goto('/artifacts/examplefrontendapplication/cockpit/default.html');
  for (const width of [1180, 1090, 900, 768, 560, 390, 320]) {
    await page.setViewportSize({ width, height: 1000 });
    await expect.poll(() => visualViolations(page, visualContract), { message: `Visual contract at ${width}px` }).toEqual([]);
  }
});
