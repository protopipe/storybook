import { resolveComparisons } from './design-comparisons.ts';
import { canonicalObservation } from './design-tree.ts';

type Property = 'font size' | 'width' | 'height' | 'padding';
type Bound = 'at least' | 'at most' | 'exactly';

export type Axis = 'row' | 'column';
type Edge = 'first' | 'last';
interface Selection {
  kind: 'select';
  quantifier: 'its' | 'optional' | 'each';
  name: string;
  rules: Rule[];
}

interface Comparison {
  kind: 'compare';
  property: 'width' | 'height' | 'top';
  tolerance: number;
}

export type GroupItem = Comparison | Selection
  | { kind: 'disjoint' }
  | { kind: 'spacing'; axis: Axis; tolerance: number }
  | { kind: 'member'; axis: Axis; edge: Edge; rules: Rule[] }
  | { kind: 'edge'; edge: Edge; items: GroupItem[] };

const observations = [
  'enabled', 'disabled',
  'visible', 'partially visible', 'clickable',
  'in viewport', 'partially in viewport', 'outside viewport',
  'above the fold', 'across the fold', 'below the fold',
] as const;

export type Observation = typeof observations[number];

export type Rule = { sources?: string[] } & (
  | Selection
  | { kind: 'filter'; when?: string; tag?: string; at?: string; rules: Rule[] }
  | { kind: 'observe'; predicate: Observation }
  | { kind: 'count'; name: string; minimum: number }
  | { kind: 'group'; name: string; axis?: Axis; items: GroupItem[] }
  | { kind: 'measure'; property: Property; bound: Bound; pixels: number }
);

export interface Line {
  number: number;
  indent: number;
  text: string;
  children: Line[];
}

function readLines(id: string, source: string): Line {
  const root: Line = { number: 0, indent: -1, text: '', children: [] };
  const stack = [root];
  for (const [index, raw] of source.split(/\r?\n/).entries()) {
    const text = raw.trim();
    if (!text) continue;
    const number = index + 1;
    if ((text.match(/"/g)?.length ?? 0) % 2) throw new SyntaxError(`${id} line ${number}: Unclosed quote`);
    const indent = raw.length - raw.trimStart().length;
    if (/[^ ]/.test(raw.slice(0, indent))) throw new SyntaxError(`${id} line ${number}: Use spaces for indentation`);
    while (stack.at(-1)!.indent >= indent) stack.pop();
    const parent = stack.at(-1)!;
    const sibling = parent.children[0];
    if ((parent === root && indent !== 0) || (sibling && indent !== sibling.indent))
      throw new SyntaxError(`${id} line ${number}: Unexpected indentation`);
    const line: Line = { number, indent, text, children: [] };
    parent.children.push(line);
    stack.push(line);
  }
  const header = root.children[0];
  if (root.children.length !== 1 || /^design +of +"([^"]+)"$/i.exec(header.text)?.[1] !== id)
    throw new SyntaxError(`${id} line ${root.children[1]?.number ?? header?.number ?? 1}: Expected one Design of "${id}"`);
  return header;
}

interface Declaration {
  id: string;
  name: string;
  line: Line;
  resolved?: Rule[];
}

/** Collect declarations before binding references, including unused and conditional ones. */
export function parseDesigns(
  contracts: { id: string; source?: string }[], tags?: readonly string[],
  contexts?: readonly { tags: readonly string[] }[],
) {
  const declarations = new Map<string, Map<string, Declaration>>();
  const designs = contracts.map(({ id, source }) => {
    if (declarations.has(id)) throw new Error(`Duplicate design identifier "${id}"`);
    const local = new Map<string, Declaration>();
    declarations.set(id, local);
    const items: Line[] = [];
    if (source === undefined) return { id, items };
    const header = readLines(id, source);
    if (!header.children.length) throw new SyntaxError(`${id} line ${header.number}: Expected a design block`);
    for (const line of header.children) {
      const name = /^ruleset +"([^"]+)"$/i.exec(line.text)?.[1];
      if (!name) items.push(line);
      else {
        if (local.has(name)) throw new SyntaxError(`${id} line ${line.number}: Duplicate ruleset "${name}"`);
        local.set(name, { id, name, line });
      }
    }
    return { id, items };
  });

  const path: Declaration[] = [];
  function resolve(declaration: Declaration): Rule[] {
    if (declaration.resolved) return declaration.resolved;
    if (path.includes(declaration)) {
      const chain = [...path, declaration].map(item => `${item.id}.${item.name}`).join(' -> ');
      throw new Error(`Ruleset cycle: ${chain}`);
    }
    path.push(declaration);
    const { id, line } = declaration;
    if (!line.children.length) throw new SyntaxError(`${id} line ${line.number}: Empty ruleset`);
    declaration.resolved = parseRules(id, line.children, lookup, tags);
    path.pop();
    return declaration.resolved;
  }

  function lookup(design: string, name: string): Rule[] {
    const declaration = declarations.get(design)?.get(name);
    if (!declaration) throw new Error(`Unknown ruleset "${name}" of "${design}"`);
    return resolve(declaration);
  }

  for (const local of declarations.values()) {
    for (const declaration of local.values()) resolve(declaration);
  }
  const inputs = designs.map(({ id, items }) => {
    const comparisons: { name: string; line: Line }[] = [];
    const direct = items.filter(line => {
      const match = /^is +similar +to +"([^"]+)"$/i.exec(line.text);
      if (match) comparisons.push({ name: match[1], line });
      return !match;
    });
    return { id, comparisons, rules: parseRules(id, direct, lookup, tags) };
  });
  return resolveComparisons(inputs, contracts.filter(item => item.source !== undefined).map(item => item.id), contexts);
}

function parseRules(
  id: string, items: Line[], lookup: (id: string, name: string) => Rule[], tags?: readonly string[],
): Rule[] {
  function fail(line: Line, reason: string): never {
    throw new SyntaxError(`${id} line ${line.number}: ${reason}`);
  }

  function block(parent: Line): Rule[] {
    if (!parent.children.length) fail(parent, 'Expected an indented block');
    return parent.children.flatMap(statement);
  }

  function comparison(line: Line, axis?: Axis): GroupItem {
    if (line.children.length) fail(line.children[0], 'Unexpected indentation');
    if (/^not +overlapping$/i.test(line.text)) return { kind: 'disjoint' };
    const spacing = /^equally +spaced(?: +within +([0-9]+(?:\.[0-9]+)?)px)?$/i.exec(line.text);
    if (spacing) {
      if (!axis) return fail(line, 'Equally spaced requires grouping by row or column');
      const tolerance = Number(spacing[1] ?? 0.5);
      if (!Number.isFinite(tolerance)) fail(line, 'Invalid tolerance');
      return { kind: 'spacing', axis, tolerance };
    }
    const match = /^(?:same +(width|height)|aligned +top)(?: +within +([0-9]+(?:\.[0-9]+)?)px)?$/i.exec(line.text);
    if (!match) return fail(line, 'Unsupported group assertion');
    const tolerance = Number(match[2] ?? 0.5);
    if (!Number.isFinite(tolerance)) fail(line, 'Invalid tolerance');
    const dimension = match[1]?.toLowerCase();
    return { kind: 'compare', property: dimension === 'width' || dimension === 'height' ? dimension : 'top', tolerance };
  }

  function selectionRule(line: Line): Selection | undefined {
    const selection = /^(its|optional|each) +"([^"]+)"(?: +(follows? +"[^"]+"(?: +of +"[^"]+")?))?$/i.exec(line.text);
    if (selection?.[3] && line.children.length) fail(line.children[0], 'Unexpected indentation');
    if (selection) return {
      kind: 'select', quantifier: selection[1].toLowerCase() as 'its' | 'optional' | 'each',
      name: selection[2], rules: selection[3] ? application(selection[3])! : block(line),
    };
  }

  function groupBlock(parent: Line, name: string, axis?: Axis, insideEdge = false): GroupItem[] {
    if (!parent.children.length) fail(parent, 'Expected a group assertion');
    return parent.children.map((line): GroupItem => {
      if (!axis) return comparison(line);
      const target = /^(first|last) +(?:"([^"]+)"|(row|column))$/i.exec(line.text);
      if (target) {
        const edge = target[1].toLowerCase() as Edge;
        if (target[2]) {
          if (target[2] !== name) fail(line, `Expected member "${name}"`);
          return { kind: 'member', axis, edge, rules: block(line) };
        }
        if (insideEdge || target[3].toLowerCase() !== axis) fail(line, `Invalid edge for ${axis} grouping`);
        return { kind: 'edge', edge, items: groupBlock(line, name, axis, true) };
      }
      const selected = insideEdge && selectionRule(line);
      if (selected) {
        if (selected.name !== name) fail(line, `Expected member "${name}"`);
        return selected;
      }
      return comparison(line, axis);
    });
  }

  function statement(line: Line): Rule | Rule[] {
    const when = /^when +"([^"]+)"$/i.exec(line.text);
    const tag = /^on +([a-z][a-z0-9_-]*)$/i.exec(line.text);
    if (tag && tags && !tags.includes(tag[1])) throw new Error(`Unknown context tag "${tag[1]}" in "${id}"`);
    if (when || tag) return { kind: 'filter', when: when?.[1], tag: tag?.[1], rules: block(line) };
    const at = /^at +("[^"]+"|top|bottom)$/i.exec(line.text);
    if (at) return { kind: 'filter', at: at[1].startsWith('"') ? at[1] : at[1].toLowerCase(), rules: block(line) };
    const all = /^all +"([^"]+)"(?: +grouped +by +(row|column))?$/i.exec(line.text);
    if (all) {
      const axis = all[2]?.toLowerCase() as Axis | undefined;
      return { kind: 'group', name: all[1], axis, items: groupBlock(line, all[1], axis) };
    }
    const selected = selectionRule(line);
    if (selected) return selected;
    if (line.children.length) fail(line.children[0], 'Unexpected indentation');
    const canonical = canonicalObservation(line.text);
    const observation = observations.find(key => key === canonical);
    if (observation) return { kind: 'observe', predicate: observation };
    const reference = application(line.text);
    if (reference) return reference;
    const count = /^at +least +(one|two|three|[0-9]+) +"([^"]+)"$/i.exec(line.text);
    if (count) {
      const word = ['one', 'two', 'three'].indexOf(count[1].toLowerCase());
      const minimum = word < 0 ? Number(count[1]) : word + 1;
      if (!Number.isSafeInteger(minimum)) fail(line, 'Invalid count');
      return { kind: 'count', name: count[2], minimum };
    }
    const measure = /^(font +size|width|height|padding) +(?:(at +least|at +most) +)?([0-9]+(?:\.[0-9]+)?)px$/i.exec(line.text);
    if (measure && Number.isFinite(Number(measure[3]))) return {
      kind: 'measure', property: measure[1].toLowerCase().replace(/ +/, ' ') as Property,
      bound: (measure[2]?.toLowerCase().replace(/ +/, ' ') ?? 'exactly') as Bound,
      pixels: Number(measure[3]),
    };
    return fail(line, `Unsupported design statement: ${line.text}`);
  }
  function application(text: string): Rule[] | undefined {
    const ref = /^follows? +"([^"]+)"(?: +of +"([^"]+)")?$/i.exec(text);
    if (!ref) return undefined;
    const design = ref[2] ?? id;
    const source = `"${ref[1]}" of "${design}"`;
    return lookup(design, ref[1]).map(rule => ({ ...rule, sources: [source, ...rule.sources ?? []] }));
  }
  return items.flatMap(statement);
}
