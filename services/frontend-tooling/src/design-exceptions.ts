import type { GroupItem, Line, Rule } from './design-parser.ts';

export type Measurement = Extract<Rule, { kind: 'measure' }>;
type Target = { index: number; item?: number; key: string; identity: string; value: number };
type Change = { source?: string; key: string; pixels?: number; guard?: number };
const names = { 'at least': 'minimum', 'at most': 'maximum', exactly: 'exact' };

export function predicate(rule: Measurement): string {
  return `${names[rule.bound]} ${rule.property}`;
}

function collective(item: GroupItem): string | undefined {
  switch (item.kind) {
    case 'compare': return item.property === 'top' ? 'aligned top' : `same ${item.property}`;
    case 'spacing': return 'equally spaced';
    case 'disjoint': return 'not overlapping';
  }
}

function targets(rules: Rule[]): Target[] {
  const result: Target[] = [];
  rules.forEach((rule, index) => {
    if (rule.kind === 'measure') {
      result.push({ index, key: predicate(rule), identity: String(rule.pixels), value: rule.pixels });
    } else if (rule.kind === 'count') {
      result.push({ index, key: `minimum count of "${rule.name}"`, identity: String(rule.minimum), value: rule.minimum });
    } else if (rule.kind === 'group') {
      rule.items.forEach((item, position) => {
        const key = collective(item);
        if (!key) return;
        const value = 'tolerance' in item ? item.tolerance : 0;
        const identity = JSON.stringify([rule.name, rule.axis, value]);
        result.push({ index, item: position, key, identity, value });
      });
    }
  });
  return result;
}

function parseChange(id: string, line: Line, source?: string): Change {
  const text = line.text;
  if (line.children.length) throw new SyntaxError(`${id} line ${line.number}: Nested exceptions are unsupported`);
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

/** Match every edit against the unchanged template, including all contributing paths. */
export function editTemplate(id: string, template: string, lines: Line[], rules: Rule[], replacements: Measurement[]) {
  if (!lines.length) return rules;
  const candidates = targets(rules);
  const edits = new Map<number, number | null>();
  const omissions = new Set<Target>();
  function setEdit(index: number, value: number | null) {
    if (edits.has(index)) throw new Error(`Overlapping edits in "${id}" for "${template}"`);
    edits.set(index, value);
  }
  function apply({ source, key, guard, pixels }: Change) {
    const matches = candidates.filter(candidate => candidate.key === key &&
      (!source || rules[candidate.index].sources?.includes(source)));
    const count = new Set(matches.map(match => match.identity)).size;
    if (!count) throw new Error(`Expected one match for ${key}, found 0 in "${template}"`);
    if (count > 1) throw new Error(`Ambiguous exception for ${key}: ${count} matches in "${template}"`);
    if (guard !== undefined && guard !== matches[0].value)
      throw new Error(`Expected ${key} ${guard}px, found ${matches[0].value}px`);
    for (const match of matches) {
      if (match.item === undefined) setEdit(match.index, pixels ?? null);
      else if (omissions.has(match)) throw new Error(`Duplicate omission of ${key}`);
      else omissions.add(match);
    }
  }

  for (const line of lines) {
    const block = /^except(?: +in +"([^"]+)"(?: +of +"([^"]+)")?)?$/i.exec(line.text);
    if (block && line.children.length) {
      const source = block[1] && `"${block[1]}" of "${block[2] ?? template}"`;
      for (const child of line.children) apply(parseChange(id, child, source));
      continue;
    }
    if (!/^without +/i.test(line.text) || line.children.length)
      throw new SyntaxError(`${id} line ${line.number}: Expected except block or without`);
    const omit = /^without +"([^"]+)"(?: +of +"([^"]+)")?$/i.exec(line.text);
    if (!omit) apply(parseChange(id, line));
    else {
      const source = `"${omit[1]}" of "${omit[2] ?? template}"`;
      const before = edits.size;
      rules.forEach((rule, index) => {
        if (rule.sources?.includes(source)) setEdit(index, null);
      });
      if (before === edits.size) throw new Error(`Missing ruleset contribution ${source}`);
    }
  }

  return rules.flatMap((rule, index): Rule[] => {
    const pixels = edits.get(index);
    if (pixels === null) return [];
    if (pixels !== undefined && rule.kind === 'measure') {
      const replacement = { ...rule, pixels };
      replacements.push(replacement);
      return [replacement];
    }
    if (rule.kind !== 'group' || !omissions.size) return [rule];
    const omitted = new Set([...omissions].filter(target => target.index === index).map(target => target.item));
    const items = rule.items.filter((_, position) => !omitted.has(position));
    return items.length ? [{ ...rule, items }] : [];
  });
}
