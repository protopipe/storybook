import type { Line, Rule } from './design-parser.ts';
import { mapAssertions, targetNames, type Assertion, type Measurement } from './design-tree.ts';

type Change = { source?: string; key: string; pixels?: number; guard?: number };
const names = { 'at least': 'minimum', 'at most': 'maximum', exactly: 'exact' };

export function predicate(rule: Measurement): string {
  return `${names[rule.bound]} ${rule.property}`;
}

function assertionKey(item: Assertion): string {
  switch (item.kind) {
    case 'measure': return predicate(item);
    case 'count': return `minimum count of "${item.name}"`;
    case 'compare': return item.property === 'top' ? 'aligned top' : `same ${item.property}`;
    case 'spacing': return 'equally spaced';
    case 'disjoint': return 'not overlapping';
  }
}

function assertionValue(item: Assertion): number {
  if (item.kind === 'measure') return item.pixels;
  if (item.kind === 'count') return item.minimum;
  return 'tolerance' in item ? item.tolerance : 0;
}

function parseChange(id: string, line: Line, source?: string): Change {
  const text = line.text;
  const omit = /^without +(.+)$/i.exec(text);
  if (omit) {
    const count = /^minimum +count +of +"([^"]+)"$/i.exec(omit[1]);
    const key = count ? `minimum count of "${count[1]}"` : omit[1].toLowerCase().replace(/ +/g, ' ');
    return { key, source };
  }
  const match = /^(width|height|font +size|padding) +at +(least|most) +([0-9]+(?:\.[0-9]+)?)px(?: +instead +of +([0-9]+(?:\.[0-9]+)?)px)?$/i.exec(text);
  if (!match || !Number.isFinite(Number(match[3])) || !Number.isFinite(Number(match[4] ?? 0)))
    throw new SyntaxError(`${id} line ${line.number}: Invalid comparison edit`);
  const bound = match[2].toLowerCase() === 'least' ? 'minimum' : 'maximum';
  const key = `${bound} ${match[1].toLowerCase().replace(/ +/, ' ')}`;
  return { source, key, pixels: Number(match[3]), guard: match[4] === undefined ? undefined : Number(match[4]) };
}

interface Edit extends Change {
  path: string[];
  matches: Map<string, number>;
}

function target(id: string, line: Line): string {
  const tag = /^on +([a-z][a-z0-9_-]*)$/i.exec(line.text);
  if (tag) return `on ${tag[1]}`;
  const group = /^(first|last) +(row|column)$/i.exec(line.text);
  if (group) return `${group[1]} ${group[2]}`.toLowerCase();
  const selection = /^(its|optional|each|first|last|when|all) +"([^"]+)"(?: +grouped +by +(row|column))?$/i.exec(line.text);
  if (!selection || (selection[3] && selection[1].toLowerCase() !== 'all'))
    throw new SyntaxError(`${id} line ${line.number}: Invalid exception target`);
  const axis = selection[3] ? ` grouped by ${selection[3].toLowerCase()}` : '';
  return `${selection[1].toLowerCase()} "${selection[2]}"${axis}`;
}

function parseEdits(id: string, template: string, lines: Line[]) {
  const edits: Edit[] = [];
  const omitted = new Set<string>();
  function add(line: Line, path: string[], source?: string) {
    if (!line.children.length) {
      edits.push({ ...parseChange(id, line, source), path, matches: new Map() });
      return;
    }
    const nested = [...path, target(id, line)];
    for (const child of line.children) add(child, nested, source);
  }
  for (const line of lines) {
    const block = /^except(?: +in +"([^"]+)"(?: +of +"([^"]+)")?)?$/i.exec(line.text);
    if (block && line.children.length) {
      const source = block[1] && `"${block[1]}" of "${block[2] ?? template}"`;
      for (const child of line.children) add(child, [], source);
      continue;
    }
    if (!/^without +/i.test(line.text) || line.children.length)
      throw new SyntaxError(`${id} line ${line.number}: Expected except block or without`);
    const omit = /^without +"([^"]+)"(?: +of +"([^"]+)")?$/i.exec(line.text);
    if (!omit) add(line, []);
    else {
      const source = `"${omit[1]}" of "${omit[2] ?? template}"`;
      if (omitted.has(source)) throw new Error(`Duplicate omission of ${source}`);
      omitted.add(source);
    }
  }
  return { edits, omitted };
}

function verifyMatch(edit: Edit, template: string) {
  const { matches, key, guard } = edit;
  if (!matches.size) throw new Error(`Expected one match for ${key}, found 0 in "${template}"`);
  if (matches.size > 1) throw new Error(`Ambiguous exception for ${key}: ${matches.size} matches in "${template}"`);
  const [value] = matches.values();
  if (guard !== undefined && guard !== value) throw new Error(`Expected ${key} ${guard}px, found ${value}px`);
}

/** Match all edits against unchanged assertions. Keep source information on every
 * enclosing path so lexical applications and repeated uses stay independent.
 */
export function editTemplate(id: string, template: string, lines: Line[], rules: Rule[], replacements: Set<Measurement>) {
  if (!lines.length) return rules;
  const { edits, omitted } = parseEdits(id, template, lines);
  for (const source of omitted) {
    if (!rules.some(rule => rule.sources?.includes(source))) throw new Error(`Missing ruleset contribution ${source}`);
  }
  const result = rules.flatMap(root => {
    const removeRoot = root.sources?.some(source => omitted.has(source));
    const mapped = mapAssertions([root], (item, parents) => {
      const key = assertionKey(item);
      const path = targetNames(parents);
      const shorthand = parents.length === 1 && parents[0].kind === 'group';
      const matching = edits.filter(edit => {
        if (edit.key !== key) return false;
        if (edit.source && ![...parents, item].some(node => 'sources' in node && node.sources?.includes(edit.source!))) return false;
        if (!edit.path.length && shorthand) return true;
        return path.length === edit.path.length && path.every((step, i) => step === edit.path[i]);
      });
      if (!matching.length) return undefined;
      if (removeRoot || matching.length > 1) throw new Error(`Overlapping edits in "${id}" for "${template}"`);
      const [edit] = matching;
      const value = assertionValue(item);
      edit.matches.set(JSON.stringify([path, value]), value);
      return edit.pixels ?? null;
    }, [], replacements);
    return removeRoot ? [] : mapped;
  });
  for (const edit of edits) verifyMatch(edit, template);
  return result;
}
