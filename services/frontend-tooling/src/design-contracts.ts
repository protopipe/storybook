import type { Page } from '@playwright/test';
import { edgeGaps, edgeMembers, hasOverlap, visualGroups } from './design-groups.ts';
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
  passed: boolean;
  message: string;
}

export async function checkDesignContracts(
  page: Page, contracts: DesignContract[], context: DesignContext,
): Promise<DesignCheck[]> {
  return compileDesignContracts(contracts)(page, context);
}

export function compileDesignContracts(contracts: DesignContract[], catalog?: DesignCatalog) {
  const designs = parseDesigns(contracts, catalog?.tags, catalog?.contexts);
  const ids = designs.map(design => design.id);
  return async (page: Page, context: DesignContext): Promise<DesignCheck[]> => {
    const objects = await readObjects(page, ids);
    const checks: DesignCheck[] = [];
    for (const { id, rules } of designs) {
      for (const root of objects.filter(object => object.names.includes(id))) {
        checks.push(...evaluateInstance(root, id, rules, context));
      }
    }
    return checks;
  };
}

function evaluateInstance(root: RenderedObject, contract: string, rules: Rule[], context: DesignContext) {
  const checks: DesignCheck[] = [];
  function report(owner: RenderedObject, object: string, passed: boolean, message: string) {
    checks.push({
      contract, instance: owner.selector, scenario: owner.scenario ?? context.scenario,
      object, passed, message,
    });
  }

  function evaluate(scope: RenderedObject, object: string, rules: Rule[], owner: RenderedObject) {
    for (const rule of rules) {
      if (rule.kind === 'filter') {
        if (rule.tag && !context.tags.includes(rule.tag)) continue;
        if (rule.when && (owner.scenario ?? context.scenario) !== rule.when) continue;
        evaluate(scope, object, rule.rules, owner);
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
            evaluateGroups(groups, rule.items, rule.name, owner);
          }
        } else evaluateSelection(elements, rule, owner);
      }
    }
  }

  function evaluateGroups(
    groups: RenderedObject[][], items: GroupItem[], name: string,
    owner: RenderedObject,
  ) {
    for (const item of items) {
      if (item.kind === 'edge') {
        const group = groups.at(item.edge === 'first' ? 0 : -1);
        if (group) evaluateGroups([group], item.items, name, owner);
        continue;
      }
      for (const members of groups) {
        if (item.kind === 'select') evaluateSelection(members, item, owner);
        else if (item.kind === 'member') {
          const rtl = item.axis === 'row' && sharedDirectionIsRtl(members);
          for (const member of edgeMembers(members, item.axis, item.edge, rtl)) {
            evaluate(member, name, item.rules, member.selector ? member : owner);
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

  function evaluateSelection(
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
      evaluate(element, name, rule.rules, element.selector ? element : owner);
    }
  }
  evaluate(root, contract, rules, root);
  return checks;
}

interface RenderedObject {
  names: string[];
  containers: { id: number; rtl: boolean }[];
  selector: string;
  scenario: string | null;
  'font size': number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  padding: number[];
  children: RenderedObject[];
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

async function readObjects(page: Page, ids: string[]): Promise<RenderedObject[]> {
  // Take one consistent snapshot. Only elements with classes can be addressed by the DSL.
  const snapshot = await page.evaluate(ids => {
    const elements = [...document.querySelectorAll('[class]')];
    const indices = new Map(elements.map((element, index) => [element, index]));
    const containers = new Map<Element, { id: number; rtl: boolean }>();
    return elements.map(element => {
      const ancestry = [];
      for (let node = element.parentElement; node; node = node.parentElement) {
        let container = containers.get(node);
        if (!container) {
          container = { id: containers.size, rtl: getComputedStyle(node).direction === 'rtl' };
          containers.set(node, container);
        }
        ancestry.push(container);
      }
      const names = [...element.classList];
      const parent = element.parentElement?.closest('[class]');
      const path: string[] = [];
      if (names.some(name => ids.includes(name))) {
        for (let node: Element | null = element; node; node = node.parentElement) {
          if (!node.parentElement) path.unshift(':root');
          else path.unshift(`:nth-child(${[...node.parentElement.children].indexOf(node) + 1})`);
        }
      }
      const style = getComputedStyle(element);
      const { width, height, top, bottom, left, right } = element.getBoundingClientRect();
      return {
        containers: ancestry.reverse(), scenario: element.getAttribute('data-scenario'),
        width, height, top, bottom, left, right, names, parent: parent && indices.get(parent), selector: path.join(' > '),
        'font size': parseFloat(style.fontSize),
        padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(parseFloat),
      };
    });
  }, ids);
  const objects: RenderedObject[] = snapshot.map(item => ({ ...item, children: [] }));
  snapshot.forEach(({ parent }, index) => {
    if (parent != null) objects[parent].children.push(objects[index]);
  });
  return objects;
}
