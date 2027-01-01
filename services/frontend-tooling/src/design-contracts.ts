import type { Page } from '@playwright/test';
import { edgeGaps, edgeMembers, hasOverlap, visualGroups } from './design-groups.ts';
import { readObjects, observe, type RenderedObject, type Landing, type SurfaceObservation } from './design-view.ts';
import { parseDesigns, type GroupItem, type Rule } from './design-parser.ts';

export interface DesignContract {
  id: string;
  source?: string;
}

export interface DesignContext {
  scenario: string;
  tags: string[];
}

export interface DesignCatalog {
  tags: readonly string[];
  contexts?: readonly { tags: readonly string[] }[];
}

export interface DesignCheck {
  scenario: string;
  contract: string;
  object: string;
  instance: string;
  landing: Landing[];
  passed: boolean;
  message: string;
}

export class DesignAdapterCapabilityError extends Error {
  constructor(readonly predicate: SurfaceObservation, readonly contract: string, readonly scenario: string) {
    super(`Browser adapter does not support "${predicate}" in "${contract}" for scenario "${scenario}".`);
    this.name = 'DesignAdapterCapabilityError';
  }
}

export async function checkDesignContracts(
  page: Page, contracts: DesignContract[], context: DesignContext,
): Promise<DesignCheck[]> {
  return compileDesignContracts(contracts)(page, context);
}

export function compileDesignContracts(contracts: DesignContract[], catalog?: DesignCatalog) {
  const designs = parseDesigns(contracts, catalog?.tags, catalog?.contexts);
  const ids = designs.map(design => design.id);
  const visibility = new Set<string>();
  const pointer = new Set<string>();
  for (const { id, rules } of designs) collectSurfaceTargets(rules, id, visibility, pointer);
  const request = { visibility: [...visibility], pointer: [...pointer] };
  return async (page: Page, context: DesignContext): Promise<DesignCheck[]> => {
    const session = (visibility.size || pointer.size) && page.context().browser()?.browserType().name() === 'chromium'
      ? await page.context().newCDPSession(page) : undefined;
    try {
      const prepare = (steps: Landing[]) => readObjects(page, ids, steps, session ? { session, request } : undefined);
      const objects = await prepare([]);
      const checks: DesignCheck[] = [];
      for (const { id, rules } of designs) {
        for (const root of objects.filter(object => object.names.includes(id))) {
          checks.push(...await evaluateInstance(root, id, rules, context, objects, prepare));
        }
      }
      return checks;
    } finally {
      await session?.detach();
    }
  };
}

function collectSurfaceTargets(items: (Rule | GroupItem)[], object: string, visibility: Set<string>, pointer: Set<string>) {
  for (const item of items) {
    if (item.kind === 'observe') {
      if (item.predicate === 'visible' || item.predicate === 'partially visible') visibility.add(object);
      if (item.predicate === 'clickable') pointer.add(object);
    } else if (item.kind === 'select') collectSurfaceTargets(item.rules, item.name, visibility, pointer);
    else if (item.kind === 'group') collectSurfaceTargets(item.items, item.name, visibility, pointer);
    else if ('rules' in item) collectSurfaceTargets(item.rules, object, visibility, pointer);
    else if ('items' in item) collectSurfaceTargets(item.items, object, visibility, pointer);
  }
}

async function evaluateInstance(
  root: RenderedObject, contract: string, rules: Rule[], context: DesignContext,
  initial: RenderedObject[], prepare: (steps: Landing[]) => Promise<RenderedObject[]>,
) {
  const steps: Landing[] = [];
  const checks: DesignCheck[] = [];
  function report(owner: RenderedObject, object: string, passed: boolean, message: string) {
    checks.push({
      contract, instance: owner.selector, scenario: owner.scenario ?? context.scenario,
      object, passed, message, landing: [...steps],
    });
  }

  async function checkView(
    scope: RenderedObject, object: string, owner: RenderedObject, at: string, rules: Rule[],
  ) {
    if (at === 'top' || at === 'bottom') steps.push(at);
    else {
      const name = at.slice(1, -1);
      const targets = matches(scope, name);
      if (targets.length !== 1) {
        report(owner, name, false, `Expected exactly one scroll target ${at} but found ${targets.length}.`);
        return;
      }
      if (!targets[0].hasBox) {
        report(owner, name, false, `Cannot prepare scroll target ${at} because it has no rendered box.`);
        return;
      }
      steps.push(targets[0].index);
    }
    try {
      const view = await prepare(steps);
      await evaluate(view[scope.index], object, rules, view[owner.index]);
    } finally {
      steps.pop();
    }
  }

  async function evaluate(scope: RenderedObject, object: string, rules: Rule[], owner: RenderedObject): Promise<void> {
    for (const rule of rules) {
      if (rule.kind === 'filter') {
        if (rule.tag && !context.tags.includes(rule.tag)) continue;
        if (rule.when && (owner.scenario ?? context.scenario) !== rule.when) continue;
        if (rule.at) await checkView(scope, object, owner, rule.at, rule.rules);
        else await evaluate(scope, object, rule.rules, owner);
      } else if (rule.kind === 'observe') {
        const { predicate } = rule;
        const pass = () => {
          if (predicate === 'visible' || predicate === 'partially visible') {
            if (scope.visibility !== null) return scope.visibility === (predicate === 'visible' ? 'full' : 'partial');
          } else if (predicate === 'clickable') {
            if (scope.activation !== 'enabled') return false;
            if (scope.clickable !== null) return scope.clickable;
          } else return observe(predicate, scope, initial[scope.index]);
          throw new DesignAdapterCapabilityError(predicate, contract, owner.scenario ?? context.scenario);
        };
        const passed = pass();
        report(owner, object, passed, `${object} ${passed ? 'is' : 'is not'} ${rule.predicate}.`);
      } else if (rule.kind === 'measure') {
        const values = [scope[rule.property]].flat();
        const passed = values.every(value => {
          if (rule.bound === 'at least') return value >= rule.pixels;
          if (rule.bound === 'at most') return value <= rule.pixels;
          return value === rule.pixels;
        });
        report(owner, object, passed, `${object} requires ${rule.property} ${rule.bound} ${rule.pixels}px and measured ${values.join('px, ')}px.`);
      } else {
        const elements = matches(scope, rule.name);
        if (rule.kind === 'group') {
          const groups = rule.axis ? visualGroups(elements, rule.axis, rule.axis === 'column' && sharedDirectionIsRtl(elements)) : [elements];
          if (typeof groups === 'string') {
            report(owner, rule.name, false, `Cannot group "${rule.name}" by ${rule.axis} because ${groups}.`);
          } else {
            await evaluateGroups(groups, rule.items, rule.name, owner);
          }
        } else await evaluateSelection(elements, rule, owner);
      }
    }
  }

  async function evaluateGroups(
    groups: RenderedObject[][], items: GroupItem[], name: string,
    owner: RenderedObject,
  ) {
    for (const item of items) {
      if (item.kind === 'edge') {
        const group = groups.at(item.edge === 'first' ? 0 : -1);
        if (group) await evaluateGroups([group], item.items, name, owner);
        continue;
      }
      for (const members of groups) {
        if (item.kind === 'select') await evaluateSelection(members, item, owner);
        else if (item.kind === 'member') {
          const rtl = item.axis === 'row' && sharedDirectionIsRtl(members);
          for (const member of edgeMembers(members, item.axis, item.edge, rtl)) {
            await evaluate(member, name, item.rules, member.selector ? member : owner);
          }
        } else if (item.kind === 'disjoint') {
          const overlap = hasOverlap(members);
          report(owner, name, !overlap, `Members of "${name}" ${overlap ? 'overlap' : 'do not overlap'} in area.`);
        } else {
          const values = item.kind === 'spacing'
            ? edgeGaps(members, item.axis)
            : members.map(element => element[item.property]);
          const expected = item.kind === 'spacing' ? 'equally spaced'
            : item.property === 'top' ? 'aligned top' : `same ${item.property}`;
          const spread = values.length ? Math.max(...values) - Math.min(...values) : 0;
          report(owner, name, spread <= item.tolerance,
            `${name} requires ${expected} within ${item.tolerance}px and varied by ${spread}px.`);
        }
      }
    }
  }

  async function evaluateSelection(
    elements: RenderedObject[], rule: Extract<Rule, {kind: 'select' | 'count'}>, owner: RenderedObject,
  ) {
    const { name } = rule;
    if (rule.kind === 'count') {
      report(owner, name, elements.length >= rule.minimum,
        `${contract} requires at least ${rule.minimum} "${name}" but found ${elements.length}.`);
      return;
    }
    if (rule.quantifier === 'its' && elements.length !== 1) {
      report(owner, name, false, `${contract} expected exactly one "${name}" but found ${elements.length}.`);
      return;
    }
    if (rule.quantifier === 'optional' && elements.length > 1) {
      report(owner, name, false, `${contract} expected at most one "${name}" but found ${elements.length}.`);
      return;
    }
    for (const element of elements) {
      await evaluate(element, name, rule.rules, element.selector ? element : owner);
    }
  }
  await evaluate(root, contract, rules, root);
  return checks;
}

/** The nearest common container sets visual order, even across unclassified wrappers. */
function sharedDirectionIsRtl(members: RenderedObject[]): boolean {
  const path = members[0]?.containers ?? [];
  for (let depth = path.length - 1; depth >= 0; depth--) {
    const ancestor = path[depth];
    if (members.every(member => member.containers[depth]?.id === ancestor.id)) return ancestor.rtl;
  }
  return false;
}

function matches(scope: RenderedObject, name: string): RenderedObject[] {
  const found: RenderedObject[] = [];
  for (const child of scope.children) {
    if (child.names.includes(name)) found.push(child);
    // Component roots can be selected explicitly. Their internals require a nested selection.
    if (!child.selector) found.push(...matches(child, name));
  }
  return found;
}
