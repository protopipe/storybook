import type { Page } from '@playwright/test';
import { replayBaseUrl, retainDesignReplay, type DesignReplayOptions, type DesignReplayView } from './design-replay.ts';
import { compileDesignContracts, type DesignCatalog, type DesignCheck, type DesignContract, type DesignContext } from './design-contracts.ts';

export { DesignAdapterCapabilityError } from './design-contracts.ts';

export interface DesignBuildView {
  context: DesignContext;
  prepare(page: Page): Promise<void>;
  replay?: DesignReplayView;
}

export interface DesignBuildCheck extends DesignCheck {
  context: DesignContext;
  replayUrl?: string;
  replayError?: string;
}

export class DesignContractBuildError extends Error {
  constructor(readonly checks: readonly DesignBuildCheck[]) {
    const failures = checks.filter(check => !check.passed);
    super(failures.map(({ context, contract, instance, message, scenario, replayUrl, replayError }) => {
      const view = [scenario, ...context.tags].join(', ');
      const replay = replayUrl ?? (replayError && `Could not retain the recorded view: ${replayError}`);
      return `${contract} (${view}) ${instance}: ${message}${replay ? `\n${replay}` : ''}`;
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
  options: { replay?: DesignReplayOptions } = {},
) {
  const hasAssertions = contracts.some(contract => contract.source !== undefined);
  const check = compileDesignContracts(contracts, catalog);
  const baseUrl = options.replay && replayBaseUrl(options.replay.baseUrl);
  return async (page: Page, views: readonly DesignBuildView[]): Promise<DesignBuildCheck[]> => {
    if (!hasAssertions) return [];
    if (views.length === 0) throw new Error('A build with design contracts requires a rendered view');

    const checks: DesignBuildCheck[] = [];
    for (const view of views) {
      await view.prepare(page);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      const results = await check(page, view.context);
      const viewChecks: DesignBuildCheck[] = results.map(result => ({ ...result, context: view.context }));
      const failures = viewChecks.filter(result => !result.passed);
      if (baseUrl && options.replay && view.replay && failures.length) {
        const size = page.viewportSize();
        const viewport = await page.evaluate(size => ({
          width: size?.width ?? innerWidth,
          height: size?.height ?? innerHeight,
          scroll: { left: scrollX, top: scrollY },
          containers: [...document.querySelectorAll('*')].flatMap((element, index) =>
            element.scrollLeft || element.scrollTop ? [{ index, left: element.scrollLeft, top: element.scrollTop }] : []),
        }), size);
        for (const failure of failures) {
          try {
            failure.replayUrl = retainDesignReplay(options.replay.directory, baseUrl, view.replay, viewport, failure);
          } catch (error) {
            failure.replayError = error instanceof Error ? error.message : String(error);
          }
        }
      }
      checks.push(...viewChecks);
    }
    if (checks.some(result => !result.passed)) throw new DesignContractBuildError(checks);
    return checks;
  };
}
