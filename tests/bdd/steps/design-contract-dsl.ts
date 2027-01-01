import assert from 'node:assert/strict';
import { Given, Then, When } from '@cucumber/cucumber';
import { createHost, type Render } from '@protopipe/frontend-runtime';
import { DesignAdapterCapabilityError, DesignContractBuildError, compileDesignContractBuild, type DesignBuildCheck } from '@protopipe/frontend-tooling/design-contract-build';
import type { AcceptanceWorld } from '../support/world.ts';

interface Fixture {
  contracts: { id: string; source?: string }[];
  checks: readonly DesignBuildCheck[];
  failed?: boolean;
  html?: string;
  resolutionError?: Error;
  capabilityError?: DesignAdapterCapabilityError;
  prepared?: boolean;
  declaredTags?: string[];
  contexts?: { tags: string[] }[];
}
const fixtures = new WeakMap<AcceptanceWorld, Fixture>();

Given('a page contains two cards inside a grid without a design contract', function (this: AcceptanceWorld) {
  fixtures.set(this, { contracts: [{ id: 'Page' }, { id: 'Grid' }], checks: [] });
});

Given('the card design requires its title font size to be at least 16px', function (this: AcceptanceWorld) {
  fixtures.get(this)!.contracts.push({
    id: 'Card',
    source: 'Design of "Card"\n  its "title"\n    font size at least 16px',
  });
});

When('the page builds with card A at {int}px and card B at {int}px', async function (this: AcceptanceWorld, a: number, b: number) {
  const renders = new Map<string, Render>([
    ['Page', (context, partials) => `<main class="Page">${partials.include('Grid', context)}</main>`],
    ['Grid', (context, partials) => `<section class="Grid">${partials.include('Card', { ...context, key: 'a', size: a }, 0)}${partials.include('Card', { ...context, key: 'b', size: b }, 1)}</section>`],
    ['Card', ({ key, size }) => `<article class="Card" id="${key}"><h2 class="title" style="font-size:${size}px">Card</h2></article>`],
  ]);
  await checkComposition(this, createHost(renders)('Page', {}), 'Default', []);
});

async function checkComposition(world: AcceptanceWorld, html: string, scenario: string, tags: string[]) {
  const fixture = fixtures.get(world)!;
  fixture.failed = false;
  fixture.prepared = false;
  fixture.resolutionError = undefined;
  fixture.capabilityError = undefined;
  fixture.checks = [];
  try {
    const verify = compileDesignContractBuild(fixture.contracts, fixture.declaredTags && { tags: fixture.declaredTags, contexts: fixture.contexts });
    const page = await world.openBrowser();
    fixture.checks = await verify(page, [{
      context: { scenario, tags },
      prepare(view) {
        fixture.prepared = true;
        return view.setContent(html);
      },
    }]);
  } catch (error) {
    if (error instanceof DesignAdapterCapabilityError) {
      fixture.capabilityError = error;
      return;
    }
    if (!(error instanceof DesignContractBuildError)) {
      if (fixture.prepared || !(error instanceof Error)) throw error;
      fixture.resolutionError = error;
      return;
    }
    fixture.failed = true;
    fixture.checks = error.checks;
  }
}

Then('the build fails only the title requirement of card B', async function (this: AcceptanceWorld) {
  const fixture = fixtures.get(this)!;
  const checks = fixture.checks.filter(check => check.contract === 'Card' && check.object === 'title');
  assert.deepEqual(checks.map(check => check.passed), [true, false]);
  assert.equal(fixture.failed, true);
  assert.equal(fixture.checks.filter(check => !check.passed).length, 1);
  assert.equal(await this.page!.locator(checks[1].instance).getAttribute('id'), 'b');
});

Given('the rendered composition is', function (this: AcceptanceWorld, html: string) {
  fixtures.set(this, { contracts: [], checks: [], html });
});

Given(/^the (\w+) design is$/, function (this: AcceptanceWorld, id: string, source: string) {
  fixtures.get(this)!.contracts.push({ id, source });
});

When(/^the composition build checks the (\w+) scenario(?: tagged (\w+))?$/, async function (this: AcceptanceWorld, scenario: string, tag?: string) {
  await checkComposition(this, fixtures.get(this)!.html!, scenario, tag ? [tag] : []);
});

Then('the build fails with {int} failed check(s)', function (this: AcceptanceWorld, count: number) {
  const fixture = fixtures.get(this)!;
  assert.ifError(fixture.resolutionError);
  assert.equal(fixture.failed, true);
  assert.equal(fixture.checks.filter(check => !check.passed).length, count);
});

Then('the build passes', function (this: AcceptanceWorld) {
  const fixture = fixtures.get(this)!;
  assert.ifError(fixture.resolutionError);
  assert.ifError(fixture.capabilityError);
  assert.equal(fixture.failed, false);
});

Then('the browser adapter reports unsupported {string} for {word} in {word}', function (
  this: AcceptanceWorld, predicate: string, contract: string, scenario: string,
) {
  const fixture = fixtures.get(this)!;
  assert.ifError(fixture.resolutionError);
  assert.equal(fixture.failed, false);
  assert.equal(fixture.capabilityError?.message,
    `Browser adapter does not support "${predicate}" in "${contract}" for scenario "${scenario}".`);
  assert.deepEqual(fixture.checks, []);
});

Then(/^the (\w+) check on (\w+) (passes|fails)$/, function (this: AcceptanceWorld, contract: string, object: string, outcome: string) {
  const fixture = fixtures.get(this)!;
  assert.ifError(fixture.resolutionError);
  const checks = fixture.checks.filter(check => check.contract === contract && check.object === object);
  assert.deepEqual(checks.map(check => check.passed), [outcome === 'passes']);
});

Then('the {word} checks on {word} include {int} pass(es) and {int} failure(s)', function (this: AcceptanceWorld, contract: string, object: string, passes: number, failures: number) {
  const fixture = fixtures.get(this)!;
  assert.ifError(fixture.resolutionError);
  const checks = fixture.checks.filter(check => check.contract === contract && check.object === object);
  assert.equal(checks.filter(check => check.passed).length, passes);
  assert.equal(checks.filter(check => !check.passed).length, failures);
});

Given(/^([A-Z]\w*) is a component without a design contract$/, function (this: AcceptanceWorld, id: string) {
  fixtures.get(this)!.contracts.push({ id });
});

Then('that failure identifies the element named {word}', async function (this: AcceptanceWorld, id: string) {
  const failed = fixtures.get(this)!.checks.filter(check => !check.passed);
  assert.equal(failed.length, 1);
  const element = this.page!.locator(failed[0].instance);
  assert.equal(await element.count(), 1);
  assert.equal(await element.getAttribute('id'), id);
});

Then('contract resolution fails before view preparation with {string}', function (this: AcceptanceWorld, message: string) {
  const fixture = fixtures.get(this)!;
  assert.equal(fixture.resolutionError?.message, message);
  assert.equal(fixture.prepared, false);
});

Given('the publisher catalog declares only {word}', function (this: AcceptanceWorld, tag: string) {
  fixtures.get(this)!.declaredTags = [tag];
});

Then('the failing check reports {string}', function (this: AcceptanceWorld, message: string) {
  const failures = fixtures.get(this)!.checks.filter(check => !check.passed);
  assert.equal(failures.length, 1);
  assert.ok(failures[0].message.includes(message), failures[0].message);
});

Then('contract resolution fails before view preparation and reports {string}', function (this: AcceptanceWorld, message: string) {
  const fixture = fixtures.get(this)!;
  assert.equal(fixture.prepared, false);
  assert.ok(fixture.resolutionError, 'Expected contract resolution to fail');
  assert.ok(fixture.resolutionError.message.toLowerCase().includes(message.toLowerCase()), fixture.resolutionError.message);
});

Given('the publisher catalog includes a context tagged {word} and {word}', function (this: AcceptanceWorld, one: string, two: string) {
  const fixture = fixtures.get(this)!;
  fixture.declaredTags = [one, two];
  fixture.contexts = [{ tags: [one, two] }];
});

Given('the publisher catalog has separate contexts tagged {word} and {word}', function (this: AcceptanceWorld, one: string, two: string) {
  const fixture = fixtures.get(this)!;
  fixture.declaredTags = [one, two];
  fixture.contexts = [{ tags: [one] }, { tags: [two] }];
});

Then('the document and scroller return to the initial scroll position', async function (this: AcceptanceWorld) {
  const offsets = await this.page!.locator('.scroller').evaluate(element => [scrollY, element.scrollTop]);
  assert.deepEqual(offsets, [0, 0]);
});

Then('the browser has sent no click or scroll to buyButton', async function (this: AcceptanceWorld) {
  const viewport = await this.page!.locator('.buyButton').evaluate(element => ({
    clicked: element.hasAttribute('data-clicked'),
    scroll: scrollY,
  }));
  assert.deepEqual(viewport, { clicked: false, scroll: 0 });
});
