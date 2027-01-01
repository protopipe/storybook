import { mapAssertions, targetNames, type Branch, type Measurement } from './design-tree.ts';
import { editTemplate, predicate } from './design-exceptions.ts';
import type { Line, Rule } from './design-parser.ts';

interface Design {
  id: string;
  comparisons: { name: string; line: Line }[];
  rules: Rule[];
}

type Contexts = readonly { tags: readonly string[] }[];

export function resolveComparisons(inputs: Design[], available: string[], contexts?: Contexts) {
  const components = new Set(inputs.map(input => input.id));
  const templates = new Map(inputs.filter(input => available.includes(input.id)).map(input => [input.id, input]));
  const resolved = new Map<string, Rule[]>();
  const path: string[] = [];

  function visit(design: Design): Rule[] {
    const { id, rules, comparisons } = design;
    const cached = resolved.get(id);
    if (cached) return cached;
    if (path.includes(id)) throw new Error(`Comparison cycle: ${[...path, id].join(' -> ')}`);
    path.push(id);
    const replacements = new Set<Measurement>();
    const inherited = comparisons.flatMap(({ name, line }) => {
      const template = templates.get(name);
      if (!template) throw new Error(`Unknown design "${name}"`);
      return editTemplate(id, name, line.children, visit(template), replacements);
    });
    path.pop();
    const result = [...rules, ...inherited];
    if (comparisons.length) validateBounds(id, result, replacements, components, contexts);
    resolved.set(id, result);
    return result;
  }

  // Keep every origin while resolving downstream comparisons. Collapse identical
  // obligations only for the final checks on this rendered design.
  return inputs.map(design => {
    const all = visit(design);
    if (!design.comparisons.length) return { id: design.id, rules: all };
    const seen = new Set<string>();
    const rules = mapAssertions(all, (rule, parents) => {
      if (rule.kind !== 'measure') return undefined;
      const key = JSON.stringify([targetNames(parents), predicate(rule), rule.pixels]);
      if (seen.has(key)) return null;
      seen.add(key);
      return undefined;
    });
    return { id: design.id, rules };
  });
}

interface Step {
  name: string;
  axis?: string;
  groupEdge?: string;
  memberEdge?: string;
}

interface ScopedBound {
  path: Step[];
  scenarios: Map<number, string>;
  tags: string[];
  positions: string[];
  rule: Measurement;
}

function scopeOf(rule: Measurement, parents: Branch[], components: Set<string>): ScopedBound | undefined {
  const path: Step[] = [];
  const scenarios = new Map<number, string>();
  const tags: string[] = [];
  const positions: string[] = [];
  let ownerDepth = 0;
  let group: Step | undefined;
  for (const node of parents) {
    if (node.kind === 'filter') {
      if (node.at) {
        // Window positions are global. Named targets resolve in the current object.
        positions.push(node.at === 'top' || node.at === 'bottom' ? node.at : JSON.stringify([path, node.at]));
      }
      if (node.tag) tags.push(node.tag);
      if (node.when) {
        if (scenarios.has(ownerDepth) && scenarios.get(ownerDepth) !== node.when) return;
        scenarios.set(ownerDepth, node.when);
      }
    } else if (node.kind === 'group') group = { name: node.name, axis: node.axis };
    else if (node.kind === 'edge') group = { ...group!, groupEdge: node.edge };
    else {
      const step = node.kind === 'member' ? { ...group!, memberEdge: node.edge } : group ?? { name: node.name };
      path.push(step);
      if (components.has(step.name)) ownerDepth = path.length;
      group = undefined;
    }
  }
  return { rule, path, scenarios, tags, positions };
}

// A check on every row also applies to its first row. First and last are
// distinct symbolic targets even if a particular render has only one row.
function sharesTarget(a: Step, b: Step): boolean {
  if (a.name !== b.name) return false;
  if (a.axis && b.axis && a.axis !== b.axis) return false;
  if (a.groupEdge && b.groupEdge && a.groupEdge !== b.groupEdge) return false;
  return !a.memberEdge || !b.memberEdge || a.memberEdge === b.memberEdge;
}

function coexist(a: ScopedBound, b: ScopedBound, contexts?: Contexts): boolean {
  if (a.positions.length !== b.positions.length || a.positions.some((position, i) => position !== b.positions[i])) return false;
  if (a.path.length !== b.path.length || a.path.some((step, index) => !sharesTarget(step, b.path[index]))) return false;
  for (const [level, scenario] of a.scenarios) {
    if (b.scenarios.has(level) && b.scenarios.get(level) !== scenario) return false;
  }
  const required = [...a.tags, ...b.tags];
  if (!required.length) return true;
  if (contexts) return contexts.some(context => required.every(tag => context.tags.includes(tag)));
  // Without an exhaustive catalog, only equal or nested conditions imply overlap.
  return a.tags.every(tag => b.tags.includes(tag)) || b.tags.every(tag => a.tags.includes(tag));
}

function permits(rule: Measurement, pixels: number): boolean {
  if (rule.bound === 'at least') return pixels >= rule.pixels;
  if (rule.bound === 'at most') return pixels <= rule.pixels;
  return pixels === rule.pixels;
}

function validateBounds(
  id: string, rules: Rule[], replacements: Set<Measurement>, components: Set<string>, contexts?: Contexts,
) {
  const bounds: ScopedBound[] = [];
  mapAssertions(rules, (item, parents) => {
    if (item.kind === 'measure') {
      const bound = scopeOf(item, parents, components);
      if (bound) bounds.push(bound);
    }
    return undefined;
  });
  for (const target of bounds) {
    const edit = target.rule;
    if (!replacements.has(edit)) continue;
    const blocker = bounds.find(bound => bound.rule.property === edit.property &&
      coexist(target, bound, contexts) && !permits(bound.rule, edit.pixels));
    if (blocker) {
      throw new Error(`Blocked exception for ${predicate(edit)} at ${edit.pixels}px in "${id}" by ${predicate(blocker.rule)} ${blocker.rule.pixels}px`);
    }
  }
  for (const [index, a] of bounds.entries()) {
    for (let next = index + 1; next < bounds.length; next++) {
      const b = bounds[next];
      if (a.rule.property !== b.rule.property || !coexist(a, b, contexts)) continue;
      if (permits(a.rule, b.rule.pixels) || permits(b.rule, a.rule.pixels)) continue;
      throw new Error(`Conflicting ${a.rule.property} requirements in "${id}": ${predicate(a.rule)} ${a.rule.pixels}px and ${predicate(b.rule)} ${b.rule.pixels}px`);
    }
  }
}
