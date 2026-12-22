import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Given, When, Then, type DataTable } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { PublicApplication, Revision } from '../../../services/storybook/src/models.ts';
import type { AcceptanceWorld } from '../support/world.ts';
const selection = { applicationId: 'examplefrontendapplication', componentId: 'p_cockpit_v1' };

Given('the example frontend application has been published', async function (this: AcceptanceWorld) {
  this.catalog = await this.request('GET', '/api/catalog'); assert.equal(this.lastStatus, 200);
});
When('I browse the application catalog', async function (this: AcceptanceWorld) { this.catalog = await this.request('GET', '/api/catalog'); });
Then('the application {string} is listed', function (this: AcceptanceWorld, name: string) { assert.ok(this.catalog!.applications.some(app => app.name === name)); });
Then('the page {string} offers these states:', function (this: AcceptanceWorld, name: string, table: DataTable) {
  const component = this.catalog!.applications.flatMap(app => app.components).find(item => item.name === name);
  assert.ok(component); assert.deepEqual(component.states.map(state => state.id), table.hashes().map(row => row.state));
});
Then('the page exposes its data and visual contracts', async function (this: AcceptanceWorld) {
  const urls = this.catalog!.applications[0].components[0].contractUrls!; assert.equal(urls.length, 2);
  for (const url of urls) assert.equal((await fetch(this.baseURL + url)).status, 200);
});
When('I save the story {string} with these steps:', async function (this: AcceptanceWorld, title: string, table: DataTable) {
  this.story = await this.request('POST', '/api/stories', { ...selection, title, stateIds: table.hashes().map(row => row.state) }); assert.equal(this.lastStatus, 201);
});
When('the Storybook service restarts', async function (this: AcceptanceWorld) { await this.closeServer(); await this.start(); });
Then('another reader can find the story {string}', async function (this: AcceptanceWorld, title: string) {
  const stories = await this.request<Revision[]>('GET', '/api/stories'); this.story = stories.find(story => story.title === title); assert.ok(this.story);
});
Then('its steps remain in this order:', function (this: AcceptanceWorld, table: DataTable) { assert.deepEqual(this.story!.steps.map(step => step.stateId), table.hashes().map(row => row.state)); });
Given('a saved Lab {string} selects {string}', async function (this: AcceptanceWorld, title: string, stateId: string) {
  this.lab = await this.request('POST', '/api/labs', { ...selection, title, stateId }); assert.equal(this.lastStatus, 201); this.originalLab = this.lab;
});
When('I publish a new revision selecting {string}', async function (this: AcceptanceWorld, stateId: string) {
  this.lab = await this.request('POST', `/api/labs/${this.lab!.id}/revisions`, { ...selection, title: this.lab!.title, stateId }); assert.equal(this.lastStatus, 201);
});
When('I resolve the original Lab link', async function (this: AcceptanceWorld) { this.resolved = await this.request('GET', `/api/labs/${this.originalLab!.id}/revisions/1`); });
Then('the resolved Lab still selects {string}', function (this: AcceptanceWorld, state: string) { assert.equal(this.lastStatus, 200); assert.equal(this.resolved!.stateId, state); });
Then('the saved Lab has two distinct revisions', async function (this: AcceptanceWorld) {
  const revisions = (await this.request<Revision[]>('GET', '/api/labs')).filter(item => item.id === this.originalLab!.id);
  assert.deepEqual(revisions.map(item => item.revision).sort(), [1, 2]); assert.notEqual(this.originalLab!.previewUrl, this.lab!.previewUrl);
});
Given('the current application build is no longer available', function (this: AcceptanceWorld) { fs.rmSync(this.source, { recursive: true }); });
Then('the pinned preview remains available', async function (this: AcceptanceWorld) { assert.equal((await fetch(this.baseURL + this.resolved!.previewUrl)).status, 200); });
Given('the saved Lab has been cleaned up', function (this: AcceptanceWorld) { fs.rmSync(path.join(this.dataDir, 'labs', this.lab!.id), { recursive: true }); });
Then('the Lab is reported as unavailable', function (this: AcceptanceWorld) { assert.equal(this.lastStatus, 410); assert.match((this.resolved as unknown as {error: string}).error, /This Lab no longer exists/); });
When('a visitor opens the original Lab link', async function (this: AcceptanceWorld) { const page = await this.openBrowser(); await page.goto(`${this.baseURL}/?lab=${this.originalLab!.id}&revision=1`); });
Then('a banner identifies the active Lab {string}', async function (this: AcceptanceWorld, title: string) { await expect(this.page!.locator('#lab-banner')).toContainText(`Lab active: ${title}`); });
Then('the visitor sees the {string} preview', async function (this: AcceptanceWorld, title: string) { await expect(this.page!.frameLocator('#preview').locator('#detailTitle')).toHaveText(title); });
When('the visitor leaves the Lab', async function (this: AcceptanceWorld) { await this.page!.getByRole('button', { name: 'Leave Lab', exact: true }).click(); });
Then('the active Lab banner disappears', async function (this: AcceptanceWorld) { await expect(this.page!.locator('#lab-banner')).not.toBeVisible(); });
