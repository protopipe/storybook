import { editTemplate, predicate, type Measurement } from './design-exceptions.ts';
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
    const replacements: Measurement[] = [];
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
    const seen = new Set<string>();
    const rules = all.filter(rule => {
      if (!design.comparisons.length || rule.kind !== 'measure') return true;
      const key = `${predicate(rule)} ${rule.pixels}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return { id: design.id, rules };
  });
}

interface Scope {
  path: string[];
  ownerDepth: number;
  scenarios: Map<number, string>;
  tags: string[];
}

interface ScopedBound extends Scope {
  rule: Measurement;
}

function collectBounds(rules: Rule[], scope: Scope, components: Set<string>, bounds: ScopedBound[]) {
  for (const rule of rules) {
    if (rule.kind === 'measure') bounds.push({ ...scope, rule });
    if (rule.kind === 'select') {
      const path = [...scope.path, rule.name];
      const ownerDepth = components.has(rule.name) ? path.length : scope.ownerDepth;
      collectBounds(rule.rules, { ...scope, path, ownerDepth }, components, bounds);
    }
    if (rule.kind === 'filter') {
      const scenarios = new Map(scope.scenarios);
      if (rule.when) {
        const previous = scenarios.get(scope.ownerDepth);
        if (previous && previous !== rule.when) continue;
        scenarios.set(scope.ownerDepth, rule.when);
      }
      const tags = rule.tag ? [...scope.tags, rule.tag] : scope.tags;
      collectBounds(rule.rules, { ...scope, scenarios, tags }, components, bounds);
    }
  }
}

function coexist(a: ScopedBound, b: ScopedBound, contexts?: Contexts): boolean {
  if (a.path.length !== b.path.length || a.path.some((name, index) => name !== b.path[index])) return false;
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
  id: string, rules: Rule[], replacements: Measurement[], components: Set<string>, contexts?: Contexts,
) {
  const bounds: ScopedBound[] = [];
  const root: Scope = { path: [], ownerDepth: 0, scenarios: new Map(), tags: [] };
  collectBounds(rules, root, components, bounds);
  for (const edit of replacements) {
    const target = { ...root, rule: edit };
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
