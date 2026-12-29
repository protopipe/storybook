import type { Page } from '@playwright/test';
import { compileDesignContracts, type DesignCatalog, type DesignCheck, type DesignContract, type DesignContext } from './design-contracts.ts';

export { DesignAdapterCapabilityError } from './design-contracts.ts';

export interface DesignBuildView {
  context: DesignContext;
  prepare(page: Page): Promise<void>;
}

export interface DesignBuildCheck extends DesignCheck {
  context: DesignContext;
}

export class DesignContractBuildError extends Error {
  constructor(readonly checks: readonly DesignBuildCheck[]) {
    const failures = checks.filter(check => !check.passed);
    super(failures.map(({ context, contract, instance, message, scenario }) => {
      const view = [scenario, ...context.tags].join(', ');
      return `${contract} (${view}) ${instance}: ${message}`;
    }).join('\n'));
    this.name = 'DesignContractBuildError';
  }
}

/**
 * Verify the declared build views before publishing the rendered composition.
 * Each build view prepares its own rendering and viewport.
 */
export function compileDesignContractBuild(
  contracts: DesignContract[],
  catalog?: DesignCatalog,
) {
  const hasAssertions = contracts.some(contract => contract.source !== undefined);
  const check = compileDesignContracts(contracts, catalog);
  return async (page: Page, views: readonly DesignBuildView[]): Promise<DesignBuildCheck[]> => {
    if (!hasAssertions) return [];
    if (views.length === 0) throw new Error('A build with design contracts requires a rendered view');

    const checks: DesignBuildCheck[] = [];
    for (const view of views) {
      await view.prepare(page);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const results = await check(page, view.context);
      checks.push(...results.map(result => ({ ...result, context: view.context })));
    }
    if (checks.some(result => !result.passed)) throw new DesignContractBuildError(checks);
    return checks;
  };
}
