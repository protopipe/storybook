import type { CDPSession, Page } from '@playwright/test';

export type Visibility = 'full' | 'partial' | 'none' | null;

interface Rectangle {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function intersect(a: Rectangle, b: Rectangle): Rectangle | undefined {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const right = Math.min(a.right, b.right);
  const bottom = Math.min(a.bottom, b.bottom);
  if (left < right && top < bottom) return { left, top, right, bottom };
}

function subtract(area: Rectangle, cover: Rectangle): Rectangle[] {
  const cut = intersect(area, cover);
  if (!cut) return [area];
  return [
    { ...area, bottom: cut.top },
    { ...area, top: cut.bottom },
    { ...cut, left: area.left, right: cut.left },
    { ...cut, left: cut.right, right: area.right },
  ].filter(rect => rect.left < rect.right && rect.top < rect.bottom);
}

type Paint = 'none' | 'opaque' | 'unknown';
interface Surface {
  box: Rectangle;
  clip: Rectangle | null;
  path: string;
  parent: number;
  hasClass: boolean;
  hidden: boolean;
  complex: boolean;
  paintOutsideBox: boolean;
  untrackedLayers: boolean;
  scale: number;
  paint: Paint;
  selfPaint: boolean;
  rectangularPaint: boolean;
}

export async function readVisibility(page: Page, session: CDPSession): Promise<Visibility[]> {
  const [surfaces, paintOrder] = await Promise.all([
    page.evaluate(measureSurfaces),
    readPaintOrder(session),
  ]);
  const { order, closedShadow } = paintOrder;
  function related(first: number, second: number): boolean {
    for (let index = first; index >= 0; index = surfaces[index].parent) {
      if (index === second) return true;
    }
    return false;
  }

  return surfaces.flatMap((surface, index) => {
    if (!surface.hasClass) return [];
    if (surface.hidden || !intersect(surface.box, surface.box)) return ['none'];
    if (surface.complex || !surface.clip || closedShadow) return [null];
    if (surface.paint === 'none' && !surface.untrackedLayers &&
      !surfaces.some((child, childIndex) => childIndex !== index && related(childIndex, index) &&
        ((!child.hidden && child.paint !== 'none') || child.untrackedLayers))) return ['none'];
    if (!surface.selfPaint) return [null];
    const clipped = intersect(surface.box, surface.clip);
    if (!clipped) return ['none'];

    let visible = [clipped];
    let partial = subtract(surface.box, clipped).length > 0;
    if (partial && !aligned(clipped, surface.scale)) return [null];
    const targetOrder = order.get(surface.path);
    if (targetOrder === undefined) return [null];
    const descendantsPaintSeparately = surfaces.some((child, childIndex) =>
      childIndex !== index && related(childIndex, index) &&
      (child.untrackedLayers || (order.get(child.path) ?? targetOrder) > targetOrder));
    const uncertain: Rectangle[] = [];
    for (const [otherIndex, other] of surfaces.entries()) {
      if (related(otherIndex, index)) continue;
      if (other.untrackedLayers) {
        uncertain.push(clipped);
        continue;
      }
      if (other.hidden || other.paint === 'none') continue;
      if (related(index, otherIndex)) {
        if (other.paintOutsideBox) uncertain.push(clipped);
        continue;
      }
      const position = order.get(other.path);
      if (position !== undefined && position < targetOrder) continue;

      if (other.paintOutsideBox) {
        uncertain.push(clipped);
        continue;
      }
      const bounds = other.complex ? other.box : other.clip ?? other.box;
      const overlap = intersect(clipped, bounds);
      if (!overlap) continue;
      if (position === undefined || position === targetOrder || other.complex || !other.clip ||
        other.paint !== 'opaque' || descendantsPaintSeparately || !aligned(overlap, surface.scale)) {
        uncertain.push(overlap);
      } else {
        visible = visible.flatMap(rect => subtract(rect, overlap));
        partial = true;
        if (!visible.length) return ['none'];
      }
    }
    if (uncertain.some(cover => visible.some(rect => intersect(rect, cover)))) return [null];
    if (partial && !surface.rectangularPaint) return [null];
    return [partial ? 'partial' : 'full'];
  });
}

function aligned(rectangle: Rectangle, scale: number): boolean {
  return Object.values(rectangle).every(edge => Number.isInteger(edge * scale));
}

async function readPaintOrder(session: CDPSession) {
  const snapshot = await session.send('DOMSnapshot.captureSnapshot', { computedStyles: [], includePaintOrder: true });
  const { nodes, layout } = snapshot.documents[0];
  const paths: (string | undefined)[] = [];
  const children: number[] = [];
  // Snapshot nodes are in preorder. Ignore non-elements, including pseudo and
  // shadow subtrees, so paths match querySelectorAll in the document.
  nodes.nodeType!.forEach((type, index) => {
    const parent = nodes.parentIndex![index];
    if (type !== 1 || nodes.pseudoType?.index.includes(index)) return;
    if (parent === 0) paths[index] = '1';
    else if (paths[parent]) {
      children[parent] = (children[parent] ?? 0) + 1;
      paths[index] = `${paths[parent]}/${children[parent]}`;
    }
  });
  const order = new Map<string, number>();
  layout.nodeIndex.forEach((node, index) => {
    const path = paths[node];
    if (path && layout.paintOrders) order.set(path, layout.paintOrders[index]);
  });
  const closedShadow = nodes.shadowRootType?.value.some(index => snapshot.strings[index] === 'closed');
  return { order, closedShadow };
}

/** Runs in the rendered document. Expanding the root only removes the viewport
 * boundary. Chromium still intersects the target with its actual scroll clips.
 */
async function measureSurfaces(): Promise<Surface[]> {
  const elements = [...document.querySelectorAll('*')];
  const indices = new Map(elements.map((element, index) => [element, index]));
  const children = new Map<Element, number>();
  const surfaces: Surface[] = [];

  const geometry = {
    rectangle({ left, top, right, bottom }: DOMRectReadOnly): Rectangle {
      return { left, top, right, bottom };
    },
    ancestorOpacity(element: Element, zeroOnly = false): boolean {
      for (let node = zeroOnly ? element : element.parentElement; node; node = node.parentElement) {
        const opacity = getComputedStyle(node).opacity;
        if (getComputedStyle(node).display !== 'contents' && (zeroOnly ? opacity === '0' : opacity !== '1')) return true;
      }
      return false;
    },
  };

  for (const element of elements) {
    const style = getComputedStyle(element);
    const parentElement = element.parentElement;
    const parent = parentElement ? indices.get(parentElement)! : -1;
    const ancestor = surfaces[parent];
    const count = parentElement ? (children.get(parentElement) ?? 0) + 1 : 1;
    if (parentElement) children.set(parentElement, count);
    const path = ancestor ? `${ancestor.path}/${count}` : String(count);
    const box = geometry.rectangle(element.getBoundingClientRect());
    const transparent = /^rgba\([^)]*, 0\)$/.test(style.backgroundColor);
    const rounded = [style.borderTopLeftRadius, style.borderTopRightRadius,
      style.borderBottomLeftRadius, style.borderBottomRightRadius].some(radius => radius !== '0px');
    const pseudo = ['::before', '::after'].some(part => {
      const content = getComputedStyle(element, part).content;
      return content !== 'none' && content !== 'normal';
    });
    const complex = Boolean(ancestor?.complex || element.getClientRects().length > 1 ||
      style.transform !== 'none' || style.rotate !== 'none' || style.scale !== 'none' || style.translate !== 'none' ||
      style.clipPath !== 'none' || style.clip !== 'auto' || style.maskImage !== 'none' ||
      style.filter !== 'none' || style.backdropFilter !== 'none' || style.mixBlendMode !== 'normal' ||
      style.contentVisibility !== 'visible' || style.perspective !== 'none' ||
      Number(style.zIndex) < 0 ||
      (rounded && (style.overflowX !== 'visible' || style.overflowY !== 'visible')));
    const replaced = element.matches('img, svg, canvas, video, iframe, object, embed') ||
      (style.appearance !== 'none' && element.matches('input, select, textarea, button'));
    const text = [...element.childNodes].filter(node => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
    const border = [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth]
      .some(width => width !== '0px');
    const opaque = !replaced && /^rgb\(/.test(style.backgroundColor) && style.opacity === '1' &&
      !rounded && style.backgroundClip === 'border-box' && !geometry.ancestorOpacity(element);
    const textOverflows = text.some(node => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const rect = range.getBoundingClientRect();
      return rect.left < box.left || rect.right > box.right || rect.top < box.top || rect.bottom > box.bottom;
    });
    const paintOutsideBox = pseudo || textOverflows || style.boxShadow !== 'none' || style.outlineStyle !== 'none' ||
      style.filter !== 'none' || style.backdropFilter !== 'none' || style.textShadow !== 'none' ||
      style.borderImageOutset !== '0';
    const paint = opaque ? 'opaque'
      : transparent && !replaced && !text.length && !border && style.backgroundImage === 'none' &&
        !paintOutsideBox ? 'none' : 'unknown';
    const selfPaint = !transparent || replaced ||
      (text.length > 0 && !/^rgba\([^)]*, 0\)$/.test(style.color) && style.webkitTextFillColor === style.color);
    const rectangularPaint = !transparent && !rounded && style.backgroundClip === 'border-box' &&
      (!replaced || element.localName === 'button');
    const untrackedLayers = style.display !== 'none' && (pseudo || Boolean(element.shadowRoot) ||
      element.localName.includes('-') || element.matches(':modal, :popover-open') ||
      (style.display === 'list-item' && (style.listStyleType !== 'none' || style.listStyleImage !== 'none')));
    surfaces.push({
      box, clip: null, parent, path, hasClass: element.hasAttribute('class'), complex, paintOutsideBox,
      untrackedLayers, scale: devicePixelRatio,
      hidden: style.visibility !== 'visible' || geometry.ancestorOpacity(element, true) ||
        (!element.getClientRects().length && style.display !== 'contents'),
      paint, selfPaint, rectangularPaint,
    });
  }

  const selected = elements.filter((_, index) => !surfaces[index].hidden && !surfaces[index].complex);
  let margin = 1;
  for (const { box } of surfaces) {
    margin = Math.max(margin, Math.ceil(Math.abs(box.left)), Math.ceil(Math.abs(box.right)),
      Math.ceil(Math.abs(box.top)), Math.ceil(Math.abs(box.bottom)));
  }
  // Blink clamps root margins to its layout-coordinate range.
  if (!selected.length || margin > 1_000_000) return surfaces;

  await new Promise<void>(resolve => {
    let remaining = selected.length;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const surface = surfaces[indices.get(entry.target)!];
        surface.clip = geometry.rectangle(entry.intersectionRect);
        remaining--;
      }
      if (!remaining) {
        observer.disconnect();
        resolve();
      }
    }, { rootMargin: `${margin + 1}px` });
    selected.forEach(element => observer.observe(element));
  });
  return surfaces;
}
