import type { Line, Rule } from './design-parser.ts';
import { mapAssertions, targetNames, type Assertion, type Branch, type Measurement } from './design-tree.ts';

type Change = { source?: string; key: string; pixels?: number; guard?: number };
const names = { 'at least': 'minimum', 'at most': 'maximum', exactly: 'exact' };

export function predicate(rule: Measurement): string {
  return `${names[rule.bound]} ${rule.property}`;
}

function assertionKey(item: Assertion): string {
  switch (item.kind) {
    case 'observe': return item.predicate;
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

function parseChange(id: string, line: Line, text: string, source?: string): Change {
  const omit = /^without +(.+)$/i.exec(text);
  if (omit) {
    const count = /^minimum +count +of +"([^"]+)"$/i.exec(omit[1]);
    const key = count ? `minimum count of "${count[1]}"` : omit[1].toLowerCase().replace(/ +/g, ' ');
    return { key: key === 'fully in viewport' ? 'in viewport' : key, source };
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
  const at = /^at +("[^"]+"|top|bottom)$/i.exec(line.text);
  if (at) return `at ${at[1].startsWith('"') ? at[1] : at[1].toLowerCase()}`;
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

interface Omission {
  path: string[];
  source: string;
  within?: string;
  matched: boolean;
}

function samePath(left: string[], right: string[]): boolean {
  return left.length === right.length && left.every((step, index) => step === right[index]);
}

function parseEdits(id: string, template: string, lines: Line[]) {
  const edits: Edit[] = [];
  const omissions: Omission[] = [];
  function add(line: Line, path: string[]) {
    if (line.children.length && !/^except(?: |$)/i.test(line.text)) {
      const nested = [...path, target(id, line)];
      for (const child of line.children) add(child, nested);
      return;
    }

    const edit = /^except +(?:in +"([^"]+)"(?: +of +"([^"]+)")? +)?(.+)$/i.exec(line.text);
    if (!edit || line.children.length || /^in(?: |$)/i.test(edit[3]))
      throw new SyntaxError(`${id} line ${line.number}: Expected an inline except edit`);
    const source = edit[1] && `"${edit[1]}" of "${edit[2] ?? template}"`;
    const omit = /^without +"([^"]+)"(?: +of +"([^"]+)")?$/i.exec(edit[3]);
    if (omit) {
      const name = `"${omit[1]}" of "${omit[2] ?? template}"`;
      if (omissions.some(item => item.source === name && item.within === source && samePath(item.path, path)))
        throw new Error(`Duplicate omission of ${name}`);
      omissions.push({ path, source: name, within: source, matched: false });
    } else {
      edits.push({ ...parseChange(id, line, edit[3], source), path, matches: new Map() });
    }
  }
  for (const line of lines) add(line, []);
  return { edits, omissions };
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
  const { edits, omissions } = parseEdits(id, template, lines);

  function omitRule(rule: Rule | Branch, parents: Branch[], removedParent: boolean): boolean {
    if (!omissions.length) return false;
    const sources = 'sources' in rule ? rule.sources ?? [] : [];
    const chain = parents.flatMap(node => 'sources' in node ? node.sources ?? [] : []).concat(sources);
    if (!chain.length) return false;
    const path = targetNames(parents);
    const branch = rule.kind === 'measure' || rule.kind === 'observe' || rule.kind === 'count' ? undefined : targetNames([...parents, rule]);
    const matches = omissions.filter(({ source, within, path: requested }) => {
      const index = chain.indexOf(source);
      if (index < 0 || (within && !chain.slice(0, index + 1).includes(within))) return false;
      // A source applied inside a selector owns its rules. A source declaring
      // the selector itself also owns that branch's cardinality requirement.
      return (sources.includes(source) && samePath(path, requested)) ||
        (branch && samePath(branch, requested));
    });
    if (!matches.length) return false;
    if (removedParent || matches.length > 1) throw new Error(`Overlapping edits in "${id}" for "${template}"`);
    matches[0].matched = true;
    return true;
  }

  const result = mapAssertions(rules, (item, parents, omitted) => {
    const key = assertionKey(item);
    const path = targetNames(parents);
    const shorthand = parents.length === 1 && parents[0].kind === 'group';
    const matching = edits.filter(({ key: requested, source, path: steps }) => {
      if (requested !== key) return false;
      if (source && ![...parents, item].some(node => 'sources' in node && node.sources?.includes(source))) return false;
      return (!steps.length && shorthand) || samePath(steps, path);
    });
    if (!matching.length) return undefined;
    if (omitted || matching.length > 1) throw new Error(`Overlapping edits in "${id}" for "${template}"`);
    const [edit] = matching;
    const value = assertionValue(item);
    edit.matches.set(JSON.stringify([path, value]), value);
    return edit.pixels ?? null;
  }, { replacements, omitRule });

  for (const { source, path, matched } of omissions) {
    const location = path.length ? ` at ${path.join(' / ')}` : '';
    if (!matched) throw new Error(`Missing ruleset contribution ${source}${location}`);
  }
  for (const edit of edits) verifyMatch(edit, template);
  return result;
}
