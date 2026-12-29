import type { Page } from '@playwright/test';
import { parseDesigns, type Rule } from './design-parser.ts';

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
  const designs = parseDesigns(contracts, catalog?.tags);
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
        evaluateSelection(matches(scope, rule.name), rule, owner);
      }
    }
  }

  function evaluateSelection(
    elements: RenderedObject[], rule: Extract<Rule, {name: string}>, owner: RenderedObject,
  ) {
    const { name } = rule;
    if (rule.kind === 'count') {
      report(owner, name, elements.length >= rule.minimum,
        `${contract} requires at least ${rule.minimum} "${name}" but found ${elements.length}.`);
      return;
    }
    if (rule.kind === 'group') {
      const rows = rule.byRow ? visualRows(elements) : [elements];
      if (typeof rows === 'string') {
        report(owner, name, false, `Cannot group "${name}" by row because ${rows}.`);
        return;
      }
      for (const row of rows) {
        for (const { property, tolerance } of rule.comparisons) {
          const values = row.map(element => element[property]);
          const spread = values.length ? Math.max(...values) - Math.min(...values) : 0;
          const expected = property === 'top' ? 'aligned top' : `same ${property}`;
          report(owner, name, spread <= tolerance,
            `${name} requires ${expected} within ${tolerance}px and varied by ${spread}px.`);
        }
      }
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

/** A valid row shares a positive vertical span. Touching edges start a new row. */
function visualRows(elements: RenderedObject[]): RenderedObject[][] | string {
  // A zero-height box cannot overlap any other vertical span.
  const isolated = elements.filter(item => item.height === 0).map(item => [item]);
  const rows: RenderedObject[][] = [];
  let commonBottom = -Infinity;
  let lastBottom = -Infinity;
  for (const item of elements.filter(item => item.height > 0).sort((a, b) => a.top - b.top)) {
    if (item.top >= lastBottom) {
      rows.push([item]);
      commonBottom = lastBottom = item.bottom;
      continue;
    }
    const row = rows.at(-1)!;
    if (item.top >= commonBottom) {
      // An earlier member reaches this item but another member ends above it.
      const bridge = row.find(member => member.bottom > item.top)!;
      return `member ${elements.indexOf(bridge) + 1} belongs to more than one row`;
    }
    row.push(item);
    commonBottom = Math.min(commonBottom, item.bottom);
    lastBottom = Math.max(lastBottom, item.bottom);
  }
  for (const row of rows) {
    row.sort((a, b) => a.left - b.left);
    let right = -Infinity;
    for (const member of row) {
      if (member.width === 0) continue;
      if (member.left < right) return 'members overlap in area';
      right = member.right;
    }
  }
  return rows.concat(isolated);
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
    return elements.map(element => {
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
        scenario: element.getAttribute('data-scenario'),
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
