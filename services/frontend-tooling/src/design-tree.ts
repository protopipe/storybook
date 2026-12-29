import type { GroupItem, Rule } from './design-parser.ts';

export type Branch = Extract<Rule | GroupItem, { kind: 'group' | 'filter' | 'select' | 'edge' | 'member' }>;
export type Assertion = Exclude<Rule | GroupItem, Branch>;
export type Measurement = Extract<Rule, { kind: 'measure' }>;
type Visit = (assertion: Assertion, path: Branch[]) => number | null | undefined;

/** Visit each application separately, even when two rulesets share a definition.
 * A visitor can omit a leaf (null) or replace a numeric bound (number).
 * The original declaration and its references are never modified.
 */
export function mapAssertions(rules: Rule[], visit: Visit, path: Branch[] = [], replacements?: Set<Measurement>): Rule[] {
  function mapGroup(items: GroupItem[], parents: Branch[]): GroupItem[] {
    return items.flatMap((item): GroupItem[] => {
      if (item.kind === 'edge') {
        const children = mapGroup(item.items, [...parents, item]);
        return children.length ? [{ ...item, items: children }] : [];
      }
      if (item.kind === 'member' || item.kind === 'select') {
        return [{ ...item, rules: mapAssertions(item.rules, visit, [...parents, item], replacements) }];
      }
      return visit(item, parents) === null ? [] : [item];
    });
  }
  return rules.flatMap((rule): Rule[] => {
    if (rule.kind === 'filter' || rule.kind === 'select') {
      return [{ ...rule, rules: mapAssertions(rule.rules, visit, [...path, rule], replacements) }];
    }
    if (rule.kind === 'group') {
      const items = mapGroup(rule.items, [...path, rule]);
      return items.length ? [{ ...rule, items }] : [];
    }
    const value = visit(rule, path);
    if (value === null) return [];
    if (value !== undefined && rule.kind === 'measure') {
      const replacement = { ...rule, pixels: value };
      replacements?.add(replacement);
      return [replacement];
    }
    return [rule];
  });
}

export function branchName(branch: Branch, group?: string): string {
  switch (branch.kind) {
    case 'group': return `all "${branch.name}"` + (branch.axis ? ` grouped by ${branch.axis}` : '');
    case 'filter': return branch.tag ? `on ${branch.tag}` : `when "${branch.when}"`;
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
