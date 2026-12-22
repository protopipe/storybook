import type { Page } from '@playwright/test';
export interface VisualContract {rules: {
  noHorizontalOverflow: boolean;
  contained: Array<{parent: string; child: string}>;
  minimumPadding: Array<{selector: string; pixels: number}>;
  minimumFontSize: Array<{selector: string; pixels: number}>;
  sidebar: {selector: string; relativeTo: string; breakpoint: number};
  stateLinks: {minimumWidth: number; minimumHeight: number};
  theme?: Record<string, string>;
  columns?: Array<{selector: string; breakpoint: number; wide: number; narrow: number}>;
}}
// Evaluate declared invariants against rendered output, independent of source CSS.
export async function visualViolations(page: Page, contract: VisualContract) {
  return page.evaluate(({ rules }) => {
    const violations = [];
    const box = (element: Element) => element.getBoundingClientRect();
    function elements(selector: string) {
      const matches = [...document.querySelectorAll(selector)];
      if (!matches.length) violations.push(`Missing contract selector: ${selector}`);
      return matches;
    }
    for (const [token, expected] of Object.entries(rules.theme || {})) {
      if (getComputedStyle(document.documentElement).getPropertyValue(token).trim() !== expected) {
        violations.push(`Pitch theme token differs: ${token}`);
      }
    }
    for (const rule of rules.columns || []) {
      for (const element of elements(rule.selector)) {
        const count = getComputedStyle(element).gridTemplateColumns.split(/\s+/).length;
        const expected = innerWidth > rule.breakpoint ? rule.wide : rule.narrow;
        if (count !== expected) violations.push(`${rule.selector} expected ${expected} columns`);
      }
    }
    if (rules.noHorizontalOverflow && document.documentElement.scrollWidth > innerWidth + 1) {
      violations.push('Page has horizontal overflow');
    }
    for (const rule of rules.contained) {
      for (const parent of elements(rule.parent)) {
        const bounds = box(parent);
        const children = [...parent.querySelectorAll(rule.child)];
        if (!children.length) violations.push(`Missing ${rule.child} inside ${rule.parent}`);
        for (const child of children) {
          const rect = box(child);
          if (rect.left < bounds.left - 1 || rect.right > bounds.right + 1 || rect.top < bounds.top - 1 || rect.bottom > bounds.bottom + 1) {
            violations.push(`${rule.child} escapes ${rule.parent}`);
          }
        }
      }
    }
    for (const rule of rules.minimumPadding) {
      for (const element of elements(rule.selector)) {
        const style = getComputedStyle(element);
        if (['Top', 'Right', 'Bottom', 'Left'].some(side => parseFloat(style.getPropertyValue(`padding-${side.toLowerCase()}`)) < rule.pixels)) {
          violations.push(`${rule.selector} padding below ${rule.pixels}px`);
        }
      }
    }
    for (const rule of rules.minimumFontSize) {
      for (const element of elements(rule.selector)) {
        if (parseFloat(getComputedStyle(element).fontSize) < rule.pixels) {
          violations.push(`${rule.selector} font below ${rule.pixels}px`);
        }
      }
    }
    const side = elements(rules.sidebar.selector)[0];
    const grid = elements(rules.sidebar.relativeTo)[0];
    if (side && grid) {
      const s = box(side); const g = box(grid);
      if (innerWidth > rules.sidebar.breakpoint && s.left < g.right - 1) violations.push('Desktop sidebar is not beside strategy grid');
      if (innerWidth <= rules.sidebar.breakpoint && s.top < g.bottom - 1) violations.push('Mobile sidebar is not below strategy grid');
    }
    for (const link of elements('nav[aria-label="Story states"] a')) {
      const rect = box(link);
      if (rect.width < rules.stateLinks.minimumWidth || rect.height < rules.stateLinks.minimumHeight) violations.push('Story link touch target is too small');
    }
    return violations;
  }, contract);
}
