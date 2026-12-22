import fs from 'node:fs';
import path from 'node:path';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { World, setWorldConstructor, Before, After, Status, setDefaultTimeout } from '@cucumber/cucumber';
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { createApplication, defaultSources } from '../../../services/storybook/src/server.ts';
import type { PublicApplication, Revision } from '../../../services/storybook/src/models.ts';

export class AcceptanceWorld extends World {
  directory!: string;
  source!: string;
  dataDir!: string;
  baseURL!: string;
  server?: Server;
  browser?: Browser;
  context?: BrowserContext;
  page?: Page;
  catalog?: { applications: PublicApplication[] };
  story?: Revision;
  lab?: Revision;
  originalLab?: Revision;
  resolved?: Revision;
  lastStatus = 0;
  rendered = '';
  renderTitle = '';
  componentTemplate = '';
  artifactSource = '';
  async start(): Promise<void> {
    this.server = createApplication({ sources: [this.source], dataDir: this.dataDir });
    await new Promise<void>(resolve => this.server!.listen(0, '127.0.0.1', resolve));
    this.baseURL = `http://127.0.0.1:${(this.server.address() as AddressInfo).port}`;
  }
  async request<T>(method: string, route: string, data?: unknown): Promise<T> {
    const response = await fetch(this.baseURL + route, { method, headers: { 'Content-Type': 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data) });
    this.lastStatus = response.status;
    return await response.json() as T;
  }
  async openBrowser(): Promise<Page> {
    if (!this.browser) {
      this.browser = await chromium.launch({ headless: true, ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {}) });
      this.context = await this.browser.newContext({ viewport: { width: 1440, height: 1000 } });
      this.page = await this.context.newPage();
    }
    return this.page!;
  }
  async closeServer(): Promise<void> {
    if (this.server) await new Promise<void>((resolve, reject) => this.server!.close(error => error ? reject(error) : resolve()));
  }
}
setWorldConstructor(AcceptanceWorld);
setDefaultTimeout(15_000);
Before(async function (this: AcceptanceWorld) {
  fs.mkdirSync('.test-data', { recursive: true });
  this.directory = fs.mkdtempSync(path.resolve('.test-data/bdd-'));
  this.source = path.join(this.directory, 'published');
  this.dataDir = path.join(this.directory, 'store');
  fs.cpSync(defaultSources[0], this.source, { recursive: true });
  await this.start();
});
After(async function (this: AcceptanceWorld, { result }) {
  try {
    if (result?.status === Status.FAILED && this.page) await this.attach(await this.page.screenshot(), 'image/png');
  } finally {
    await this.browser?.close();
    await this.closeServer();
    if (this.directory) fs.rmSync(this.directory, { recursive: true, force: true });
  }
});
