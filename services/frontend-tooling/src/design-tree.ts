import type { GroupItem, Rule } from './design-parser.ts';

export type Branch = Extract<Rule | GroupItem, { kind: 'group' | 'filter' | 'select' | 'edge' | 'member' }>;
export type Assertion = Exclude<Rule | GroupItem, Branch>;
export type Measurement = Extract<Rule, { kind: 'measure' }>;
type Visit = (assertion: Assertion, path: Branch[], omitted: boolean) => number | null | undefined;

export function canonicalObservation(text: string): string {
  const normalized = text.toLowerCase().replace(/ +/g, ' ');
  if (normalized === 'fully in viewport') return 'in viewport';
  if (normalized === 'fully visible') return 'visible';
  return normalized;
}

interface Transform {
  replacements?: Set<Measurement>;
  omitRule?: (rule: Rule | Branch, path: Branch[], removedParent: boolean) => boolean;
}

/** Visit each application separately, even when two rulesets share a definition.
 * A visitor can omit a leaf (null) or replace a numeric bound (number).
 * The original declaration and its references are never modified.
 */
export function mapAssertions(rules: Rule[], visit: Visit, transform: Transform = {}): Rule[] {
  function mapGroup(items: GroupItem[], parents: Branch[], removedParent: boolean): GroupItem[] {
    return items.flatMap((item): GroupItem[] => {
      const branch = item.kind === 'edge' || item.kind === 'member' || item.kind === 'select';
      const omitted = (branch && transform.omitRule?.(item, parents, removedParent)) || removedParent;
      if (item.kind === 'edge') {
        const children = mapGroup(item.items, [...parents, item], omitted);
        return !omitted && children.length ? [{ ...item, items: children }] : [];
      }
      if (item.kind === 'member' || item.kind === 'select') {
        const children = mapRules(item.rules, [...parents, item], omitted);
        return omitted ? [] : [{ ...item, rules: children }];
      }
      return visit(item, parents, omitted) === null ? [] : [item];
    });
  }

  function mapRules(items: Rule[], path: Branch[], removedParent: boolean): Rule[] {
    return items.flatMap((rule): Rule[] => {
      // Visit omitted branches too, so an overlapping edit cannot silently retarget a sibling.
      const omitted = transform.omitRule?.(rule, path, removedParent) || removedParent;
      if (rule.kind === 'filter' || rule.kind === 'select') {
        const children = mapRules(rule.rules, [...path, rule], omitted);
        return omitted ? [] : [{ ...rule, rules: children }];
      }
      if (rule.kind === 'group') {
        const items = mapGroup(rule.items, [...path, rule], omitted);
        return !omitted && items.length ? [{ ...rule, items }] : [];
      }
      const value = visit(rule, path, omitted);
      if (omitted || value === null) return [];
      if (value !== undefined && rule.kind === 'measure') {
        const replacement = { ...rule, pixels: value };
        transform.replacements?.add(replacement);
        return [replacement];
      }
      return [rule];
    });
  }
  return mapRules(rules, [], false);
}

export function branchName(branch: Branch, group?: string): string {
  switch (branch.kind) {
    case 'group': return `all "${branch.name}"` + (branch.axis ? ` grouped by ${branch.axis}` : '');
    case 'filter': return branch.at ? `at ${branch.at}` : branch.tag ? `on ${branch.tag}` : `when "${branch.when}"`;
    case 'select': return `${branch.quantifier} "${branch.name}"`;
    case 'edge': return `${branch.edge} ${group}`;
    case 'member': return `${branch.edge} "${group}"`;
  }
}

export function targetNames(path: Branch[]): string[] {
  let group: Extract<Rule, { kind: 'group' }> | undefined;
  return path.map(branch => {
    if (branch.kind === 'group') group = branch;
    return branchName(branch, branch.kind === 'edge' ? group?.axis : group?.name);
  });
}
