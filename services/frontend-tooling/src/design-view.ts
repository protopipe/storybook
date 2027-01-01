import { readSurfaces, type Visibility, type SurfaceRequest } from './design-surfaces.ts';
import type { CDPSession, Page } from '@playwright/test';
import type { Observation } from './design-parser.ts';

export type Landing = 'top' | 'bottom' | number;
export type SurfaceObservation = Extract<Observation, 'visible' | 'partially visible' | 'clickable'>;

export interface RenderedObject {
  names: string[];
  visibility: Visibility;
  clickable: boolean | null;
  index: number;
  hasBox: boolean;
  activation: 'enabled' | 'disabled' | null;
  viewportWidth: number;
  viewportHeight: number;
  containers: { id: number; rtl: boolean }[];
  selector: string;
  scenario: string | null;
  'font size': number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  padding: number[];
  children: RenderedObject[];
}

export function observe(
  predicate: Exclude<Observation, SurfaceObservation>, current: RenderedObject, initial: RenderedObject,
): boolean {
  if (predicate === 'enabled' || predicate === 'disabled') return current.activation === predicate;
  const fold = initial.viewportHeight;
  if (predicate === 'above the fold') return initial.height > 0 && initial.bottom <= fold;
  if (predicate === 'below the fold') return initial.height > 0 && initial.top >= fold;
  if (predicate === 'across the fold') return initial.top < fold && initial.bottom > fold;

  const { left, right, top, bottom, viewportHeight, viewportWidth } = current;
  if (!current.hasBox || current.width <= 0 || current.height <= 0) return false;
  const inside = left >= 0 && top >= 0 && right <= viewportWidth && bottom <= viewportHeight;
  const outside = right <= 0 || bottom <= 0 || left >= viewportWidth || top >= viewportHeight;
  if (predicate === 'outside viewport') return outside;
  if (predicate === 'partially in viewport') return !inside && !outside;
  return inside;
}

export async function readObjects(
  page: Page, ids: string[], steps: Landing[], surfaceRequest?: { session: CDPSession; request: SurfaceRequest },
): Promise<RenderedObject[]> {
  const landing = steps.length ? await prepareLanding(page, steps) : undefined;
  try {
    const snapshot = await page.evaluate(ids => {
      const elements = [...document.querySelectorAll('[class]')];
      // client dimensions exclude space reserved for classic scrollbars.
      const viewport = document.compatMode === 'BackCompat' && document.body ? document.body : document.documentElement;
      const controlRoles = new Set([
        'button', 'checkbox', 'combobox', 'gridcell', 'link', 'listbox', 'menuitem',
        'menuitemcheckbox', 'menuitemradio', 'option', 'radio', 'scrollbar', 'searchbox',
        'slider', 'spinbutton', 'switch', 'tab', 'textbox', 'treeitem',
      ]);
      const indices = new Map(elements.map((element, index) => [element, index]));
      const containers = new Map<Element, { id: number; rtl: boolean }>();
      return elements.map((element, index) => {
        const ancestry = [];
        for (let node = element.parentElement; node; node = node.parentElement) {
          let container = containers.get(node);
          if (!container) {
            container = { id: containers.size, rtl: getComputedStyle(node).direction === 'rtl' };
            containers.set(node, container);
          }
          ancestry.push(container);
        }
        const names = [...element.classList];
        const parent = element.parentElement?.closest('[class]');
        const path: string[] = [];
        if (names.some(name => ids.includes(name))) {
          for (let node: Element | null = element; node; node = node.parentElement) {
            if (!node.parentElement) path.unshift(':root');
            else path.unshift(`:nth-child(${[...node.parentElement.children].indexOf(node) + 1})`);
          }
        }
        // Native :disabled includes the disabled fieldset and first legend rules.
        // Only a recognized first role token can establish a custom control.
        // Do not guess a fallback when an earlier role is unsupported.
        const role = element.getAttribute('role')?.trim().toLowerCase().split(/\s+/)[0] ?? '';
        const control = element.matches(':enabled, :disabled, a[href], area[href]') || controlRoles.has(role);
        // The closest valid ARIA token wins. Explicit false clears inherited
        // ARIA state but cannot re-enable a natively disabled control.
        const aria = element.closest('[aria-disabled="true" i], [aria-disabled="false" i]');
        const disabled = element.matches(':disabled') || aria?.matches('[aria-disabled="true" i]');
        const activation: RenderedObject['activation'] = control ? (disabled ? 'disabled' : 'enabled') : null;
        const style = getComputedStyle(element);
        const { width, height, top, bottom, left, right } = element.getBoundingClientRect();
        return {
          index, activation, hasBox: element.getClientRects().length > 0,
          viewportWidth: viewport.clientWidth, viewportHeight: viewport.clientHeight,
          containers: ancestry.reverse(), scenario: element.getAttribute('data-scenario'),
          width, height, top, bottom, left, right, names, parent: parent && indices.get(parent), selector: path.join(' > '),
          'font size': parseFloat(style.fontSize),
          padding: [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map(parseFloat),
        };
      });
    }, ids);
    const surfaces = surfaceRequest
      ? await readSurfaces(page, surfaceRequest.session, surfaceRequest.request) : undefined;
    const objects: RenderedObject[] = snapshot.map((item, index) => ({
      ...item, visibility: surfaces?.visibility[index] ?? null,
      clickable: surfaces?.clickable[index] ?? null, children: [],
    }));
    snapshot.forEach(({ parent }, index) => {
      if (parent != null) objects[parent].children.push(objects[index]);
    });
    return objects;
  } finally {
    if (landing) await page.evaluate(({ original, offsets }) => {
      const elements = document.querySelectorAll('*');
      for (const [index, offset] of offsets) {
        const element = elements[index];
        if (element.scrollLeft !== offset.left || element.scrollTop !== offset.top)
          element.scrollTo({ ...offset, behavior: 'instant' });
      }
      if (scrollX !== original.left || scrollY !== original.top)
        window.scrollTo({ ...original, behavior: 'instant' });
    }, landing);
  }
}

function prepareLanding(page: Page, steps: Landing[]) {
  return page.evaluate(steps => {
    const elements = [...document.querySelectorAll('*')];
    const targets = elements.filter(element => element.hasAttribute('class'));
    const indices = new Map(elements.map((element, index) => [element, index]));
    const original = { left: scrollX, top: scrollY };
    const offsets = new Map<number, { left: number; top: number }>();
    try {
      for (const step of steps) {
        if (typeof step === 'number') {
          const target = targets[step];
          for (let parent = target.parentElement; parent; parent = parent.parentElement) {
            const index = indices.get(parent)!;
            if (!offsets.has(index)) offsets.set(index, { left: parent.scrollLeft, top: parent.scrollTop });
          }
          target.scrollIntoView({ behavior: 'instant', block: 'start', inline: 'nearest' });
        } else {
          // BackCompat can have no scrollingElement. The browser clamps
          // the requested document height to its actual maximum scroll.
          const top = step === 'top' ? 0 : Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0);
          window.scrollTo({ top, behavior: 'instant' });
        }
      }
      return { original, offsets: [...offsets] };
    } catch (error) {
      for (const [index, offset] of offsets) elements[index].scrollTo({ ...offset, behavior: 'instant' });
      window.scrollTo({ ...original, behavior: 'instant' });
      throw error;
    }
  }, steps);
}
