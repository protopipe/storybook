import { test, expect, type Page } from '@playwright/test';

async function explore(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Explore Executive Cockpit', exact: true }).click();
  await expect(page.frameLocator('#preview').getByRole('heading', { name: 'Overall Strategy Health', exact: true })).toBeVisible();
}
async function save(page: Page, title: string, states: string | string[]) {
  await page.getByLabel('Name', { exact: true }).fill(title);
  await page.locator('#record-states').selectOption(states);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('#author-dialog')).not.toBeVisible();
}

test('catalog discovers the example build and previews page states', async ({ page }) => {
  await explore(page);
  await expect(page.getByRole('heading', { name: 'Your application landscape.' })).toBeVisible();
  const catalog = await (await page.request.get('/api/catalog')).json();
  expect(catalog.applications[0].id).toBe('examplefrontendapplication');
  expect(catalog.applications[0].components[0].kind).toBe('rfa');
  await page.locator('#state-select').selectOption('market-pressure');
  await expect(page.frameLocator('#preview').locator('#detailTitle')).toHaveText('Market Response Strategy');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('a shared story persists, walks its ordered steps and survives reload', async ({ page }, testInfo) => {
  await explore(page);
  await page.getByRole('button', { name: 'Create story', exact: true }).click();
  const title = `Strategy review ${testInfo.project.name}`;
  await save(page, title, ['default', 'market-pressure']);
  await expect(page.locator('#preview-label')).toContainText('1/2: Default');
  await page.getByRole('button', { name: 'Next step', exact: true }).click();
  await expect(page.frameLocator('#preview').locator('#detailTitle')).toHaveText('Market Response Strategy');
  const url = page.url(); await page.reload();
  await expect(page.locator('#preview-label')).toContainText(title);
  await expect(page.locator('#preview-label')).toContainText('1/2: Default');
  await page.getByRole('button', { name: /^Stories/ }).click();
  await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  expect(url).toContain('?story=');
});

test('Lab deeplinks pin revisions, activate only the visitor and can be left', async ({ page, browser, baseURL }, testInfo) => {
  await explore(page);
  await page.getByRole('button', { name: 'Create Lab', exact: true }).click();
  const title = `Market Lab ${testInfo.project.name}`;
  await save(page, title, 'market-pressure');
  await expect(page.locator('#lab-banner')).toContainText(`Lab active: ${title}`);
  await expect(page.locator('#state-select')).toHaveValue('market-pressure');
  await page.evaluate(() => scrollTo(0, 600));
  await expect.poll(async () => Math.round((await page.locator('#lab-banner').boundingBox())!.y)).toBe(0);
  await expect(page.frameLocator('#preview').locator('#detailTitle')).toHaveText('Market Response Strategy');
  const firstUrl = page.url();
  const other = await browser.newContext();
  try {
    const visitor = await other.newPage(); await visitor.goto(baseURL!);
    await expect(visitor.locator('#lab-banner')).not.toBeVisible();
    await visitor.getByRole('button', { name: /^Labs/ }).click();
    await expect(visitor.getByRole('heading', { name: title, exact: true })).toBeVisible();
    await visitor.goto(firstUrl);
    await expect(visitor.locator('#lab-banner')).toContainText('Revision 1');
    await expect(visitor.frameLocator('#preview').locator('#detailTitle')).toHaveText('Market Response Strategy');
    await visitor.getByRole('button', { name: 'Leave Lab', exact: true }).click();
    await expect(visitor.locator('#lab-banner')).not.toBeVisible();
    await expect(visitor.frameLocator('#preview').locator('#detailTitle')).toHaveText('Enterprise Expansion');
  } finally { await other.close(); }
  await page.getByRole('button', { name: /^Labs/ }).click();
  await page.locator('#labs .catalog-card').filter({ has: page.getByRole('heading', { name: title, exact: true }) }).getByRole('button', { name: 'Create new revision' }).click();
  await save(page, title, 'growth-acceleration');
  await expect(page.locator('#lab-banner')).toContainText('Revision 2');
  await expect(page.frameLocator('#preview').locator('#detailTitle')).toHaveText('Growth Acceleration Program');
  await page.goto(firstUrl);
  await expect(page.locator('#lab-banner')).toContainText('Revision 1');
  await expect(page.frameLocator('#preview').locator('#detailTitle')).toHaveText('Market Response Strategy');
});

test('an unavailable Lab shows an explicit error instead of default playback', async ({ page }) => {
  await page.goto('/?lab=00000000-0000-0000-0000-000000000000&revision=1');
  await expect(page.locator('#lab-banner')).toContainText('This Lab no longer exists.');
  await expect(page.locator('#preview')).not.toBeVisible();
  await page.getByRole('button', { name: 'Leave Lab', exact: true }).click();
  // Returning is an explicit action, not a silent fallback.
  await expect(page.frameLocator('#preview').locator('#detailTitle')).toHaveText('Enterprise Expansion');
});

test('a retained Lab opens even when current discovery is unavailable', async ({ page }, testInfo) => {
  const response = await page.request.post('/api/labs', { data: {
    title: `Retained review ${testInfo.project.name}`, applicationId: 'examplefrontendapplication', componentId: 'p_cockpit_v1', stateId: 'market-pressure',
  } });
  expect(response.ok()).toBe(true);
  const lab = await response.json();
  await page.route('**/api/catalog', route => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Current build unavailable' }) }));
  await page.goto(`/?lab=${lab.id}&revision=1`);
  await expect(page.locator('#lab-banner')).toContainText('Lab active: Retained review');
  await expect(page.frameLocator('#preview').locator('#detailTitle')).toHaveText('Market Response Strategy');
  await page.getByRole('button', { name: 'Leave Lab', exact: true }).click();
  await expect(page.locator('#message')).toHaveText('No current default is available.');
  await expect(page.locator('#preview')).not.toBeVisible();
});
