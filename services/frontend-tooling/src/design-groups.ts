import type { Axis } from './design-parser.ts';

interface Bounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** All members share a positive span. Touching edges start a new group. */
export function visualGroups<T extends Bounds>(elements: T[], axis: Axis, rtl: boolean): T[][] | string {
  const start = axis === 'row' ? 'top' : 'left';
  const end = axis === 'row' ? 'bottom' : 'right';
  const groups: T[][] = [];
  const isolated: T[][] = [];
  let commonEnd = -Infinity;
  let lastEnd = -Infinity;
  for (const item of [...elements].sort((a, b) => a[start] - b[start])) {
    if (item[start] === item[end]) {
      isolated.push([item]);
      continue;
    }
    if (item[start] >= lastEnd) {
      groups.push([item]);
      commonEnd = lastEnd = item[end];
      continue;
    }
    const group = groups.at(-1)!;
    if (item[start] >= commonEnd) {
      // An earlier member reaches this item but another ends before it.
      const bridge = group.find(member => member[end] > item[start])!;
      return `member ${elements.indexOf(bridge) + 1} belongs to more than one ${axis}`;
    }
    group.push(item);
    commonEnd = Math.min(commonEnd, item[end]);
    lastEnd = Math.max(lastEnd, item[end]);
  }
  if (axis === 'row') {
    for (const row of groups) {
      row.sort((a, b) => a.left - b.left);
      let previous: T | undefined;
      for (const member of row) {
        if (member.left === member.right) continue;
        if (previous && member.left < previous.right)
          return `members ${elements.indexOf(previous) + 1} and ${elements.indexOf(member) + 1} overlap in area`;
        previous = member;
      }
    }
  }
  const ordered = groups.concat(isolated).sort((a, b) => a[0][start] - b[0][start]);
  if (axis === 'column' && rtl) ordered.reverse();
  return ordered;
}

export function edgeMembers<T extends Bounds>(
  members: T[], axis: Axis, edge: 'first' | 'last', rtl: boolean,
): T[] {
  const minimum = (edge === 'first') !== (axis === 'row' && rtl);
  const side = axis === 'column' ? (minimum ? 'top' : 'bottom') : (minimum ? 'left' : 'right');
  const coordinate = members.map(item => item[side]).reduce(
    (a, b) => minimum ? Math.min(a, b) : Math.max(a, b),
  );
  return members.filter(item => item[side] === coordinate);
}

/** Physical edge gaps have the same spread in either reading direction. */
export function edgeGaps(members: Bounds[], axis: Axis): number[] {
  const start = axis === 'row' ? 'left' : 'top';
  const end = axis === 'row' ? 'right' : 'bottom';
  const ordered = [...members].sort((a, b) => a[start] - b[start] || a[end] - b[end]);
  return ordered.slice(1).map((item, index) => item[start] - ordered[index][end]);
}

/** An intersection must have positive length on both axes. */
export function hasOverlap(members: Bounds[]): boolean {
  const ordered = [...members].sort((a, b) => a.left - b.left);
  return ordered.some((item, index) => {
    for (let i = index + 1; i < ordered.length && ordered[i].left < item.right; i++) {
      const other = ordered[i];
      if (other.right > other.left && item.right > item.left &&
          Math.max(item.top, other.top) < Math.min(item.bottom, other.bottom)) return true;
    }
    return false;
  });
}
