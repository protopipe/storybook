import type { CDPSession, Page } from '@playwright/test';

export type Visibility = 'full' | 'partial' | 'none' | null;
export interface SurfaceRequest {
  visibility: string[];
  pointer: string[];
}

interface Point {
  x: number;
  y: number;
}

interface PointerProbe {
  surface: number;
  result: number;
  points: Point[];
  clearGeometry: boolean;
}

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
  observeVisibility: boolean;
  observePointer: boolean;
  hidden: boolean;
  complex: boolean;
  paintOutsideBox: boolean;
  untrackedLayers: boolean;
  scale: number;
  paint: Paint;
  selfPaint: boolean;
  rectangularPaint: boolean;
  pointerShape: boolean;
  pointerEvents: string;
  rendered: boolean;
  pointerVisible: boolean;
  boxlessControl: boolean;
  pointerOutsideBox: boolean;
  separateReceiver: boolean;
  svgBounds: Rectangle | null;
}

interface PreparedSurfaces {
  surfaces: Surface[];
  viewport: Rectangle;
}

export async function readSurfaces(page: Page, session: CDPSession, request: SurfaceRequest) {
  const [{ surfaces, viewport }, { order, closedShadow }] = await Promise.all([
    page.evaluate(measureSurfaces, request),
    readPaintOrder(session),
  ]);
  const visibility = request.visibility.length ? classifyVisibility(surfaces, order, Boolean(closedShadow)) : [];
  const clickable = request.pointer.length ? await classifyPointer(page, surfaces, viewport, Boolean(closedShadow)) : [];
  return { visibility, clickable };
}

function related(surfaces: Surface[], first: number, second: number): boolean {
  for (let index = first; index >= 0; index = surfaces[index].parent) {
    if (index === second) return true;
  }
  return false;
}

function classifyVisibility(surfaces: Surface[], order: Map<string, number>, closedShadow: boolean): Visibility[] {
  return surfaces.flatMap((surface, index) => {
    if (!surface.hasClass) return [];
    if (!surface.observeVisibility) return [null];
    if (surface.hidden || !intersect(surface.box, surface.box)) return ['none'];
    if (surface.complex || !surface.clip || closedShadow) return [null];
    if (surface.paint === 'none' && !surface.untrackedLayers &&
      !surfaces.some((child, childIndex) => childIndex !== index && related(surfaces, childIndex, index) &&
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
      childIndex !== index && related(surfaces, childIndex, index) &&
      (child.untrackedLayers || (order.get(child.path) ?? targetOrder) > targetOrder));
    const uncertain: Rectangle[] = [];
    for (const [otherIndex, other] of surfaces.entries()) {
      if (related(surfaces, otherIndex, index)) continue;
      if (other.untrackedLayers) {
        uncertain.push(clipped);
        continue;
      }
      if (other.hidden || other.paint === 'none') continue;
      if (related(surfaces, index, otherIndex)) {
        if (other.paintOutsideBox) uncertain.push(clipped);
        continue;
      }
      const position = order.get(other.path);
      if (position !== undefined && position < targetOrder) continue;

      if (other.paintOutsideBox) {
        uncertain.push(clipped);
        continue;
      }
      // The painted edge of a complex layer can straddle its reported CSS
      // bounds after rasterization. Treat that fringe as uncertain.
      const { left, top, right, bottom } = other.box;
      const fringe = Math.max(1, 1 / surface.scale);
      const bounds = other.svgBounds ?? (other.complex
        ? { left: left - fringe, top: top - fringe, right: right + fringe, bottom: bottom + fringe }
        : other.clip ?? other.box);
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

function center(area: Rectangle): Point {
  return { x: (area.left + area.right) / 2, y: (area.top + area.bottom) / 2 };
}

async function classifyPointer(page: Page, surfaces: Surface[], viewport: Rectangle, closedShadow: boolean) {
  const probes: PointerProbe[] = [];
  const result: (boolean | null)[] = [];

  for (const [index, target] of surfaces.entries()) {
    if (!target.hasClass) continue;
    const resultIndex = result.push(null) - 1;
    if (!target.observePointer) continue;
    if (target.boxlessControl) continue;
    if (!target.rendered || !intersect(target.box, target.box)) {
      result[resultIndex] = false;
      continue;
    }
    if (target.complex || !target.pointerShape || !target.clip) continue;
    if (subtract(target.box, viewport).length || subtract(target.box, target.clip).length) {
      result[resultIndex] = false;
      continue;
    }

    const points = [center(target.box)];
    let clearGeometry = !closedShadow && !target.untrackedLayers && target.pointerVisible &&
      target.pointerEvents === 'auto' && aligned(target.box, 1);
    for (const [otherIndex, other] of surfaces.entries()) {
      if (index === otherIndex) continue;
      if (other.untrackedLayers) clearGeometry = false;
      if (related(surfaces, otherIndex, index)) {
        if (other.rendered && other.separateReceiver) clearGeometry = false;
        continue;
      }
      if (related(surfaces, index, otherIndex)) continue;
      if (other.pointerOutsideBox && other.pointerVisible && other.pointerEvents !== 'none') clearGeometry = false;
      if ((!other.rendered && !other.svgBounds) || !other.pointerVisible || other.pointerEvents === 'none') continue;
      // Blink's hit test can report an element almost one CSS pixel before a
      // layout edge. Expand the potential receiver before ruling it out.
      const { left, top, right, bottom } = other.svgBounds ?? other.box;
      const overlap = intersect(target.box, { left: left - 1, top: top - 1, right, bottom });
      if (overlap) {
        clearGeometry = false;
        points.push(center(overlap));
      }
    }
    probes.push({ surface: index, result: resultIndex, points, clearGeometry });
  }

  if (!probes.length) return result;
  const outcomes = await page.evaluate(probes => {
    const elements = document.querySelectorAll('*');
    return probes.map(({ surface, points, clearGeometry }) => {
      const target = elements[surface];
      const blocked = points.some(({ x, y }) => !target.contains(document.elementFromPoint(x, y)));
      return blocked ? false : clearGeometry ? true : null;
    });
  }, probes);
  probes.forEach((probe, index) => { result[probe.result] = outcomes[index]; });
  return result;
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
async function measureSurfaces(request: SurfaceRequest): Promise<PreparedSurfaces> {
  const viewportElement = document.compatMode === 'BackCompat' && document.body ? document.body : document.documentElement;
  const viewport = { left: 0, top: 0, right: viewportElement.clientWidth, bottom: viewportElement.clientHeight };
  const elements = [...document.querySelectorAll('*')];
  const visibilityNames = new Set(request.visibility);
  const pointerNames = new Set(request.pointer);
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
    const svg = element instanceof SVGElement;
    const svgViewport = element instanceof SVGSVGElement;
    const transform = style.transform === 'none' ? null : new DOMMatrixReadOnly(style.transform);
    const translatesOnly = !transform || (transform.is2D && transform.a === 1 && transform.b === 0 &&
      transform.c === 0 && transform.d === 1 &&
      [transform.e, transform.f].every(offset => Number.isInteger(offset) && Number.isInteger(offset * devicePixelRatio)));
    const movesAsRectangle = translatesOnly && style.rotate === 'none' && style.scale === 'none' &&
      style.translate === 'none' && style.offsetPath === 'none' && style.zoom === '1';
    // All strokes in an ordinary, clipped SVG are bounded by its outer
    // viewport. Individual path rectangles may omit their stroke entirely.
    const clipsSvg = svgViewport && !element.ownerSVGElement &&
      style.overflowX === 'hidden' && style.overflowY === 'hidden' &&
      ['0px', 'content-box'].includes(style.overflowClipMargin) && element.getClientRects().length === 1 &&
      movesAsRectangle && !ancestor?.complex &&
      Object.values(box).every(edge => Number.isInteger(edge) && Number.isInteger(edge * devicePixelRatio)) &&
      style.filter === 'none' && style.boxShadow === 'none' && style.outlineStyle === 'none' &&
      !element.querySelector('foreignObject');
    const svgBounds = svg ? ancestor?.svgBounds ?? (clipsSvg ? box : null) : null;
    const overflowingSvg = svgViewport && !svgBounds;
    const complex = Boolean(ancestor?.complex || svg || element.getClientRects().length > 1 ||
      !movesAsRectangle ||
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
    const paint = opaque && !svg ? 'opaque'
      : transparent && !svg && !replaced && !text.length && !border && style.backgroundImage === 'none' &&
        !paintOutsideBox ? 'none' : 'unknown';
    const selfPaint = !transparent || replaced ||
      (text.length > 0 && !/^rgba\([^)]*, 0\)$/.test(style.color) && style.webkitTextFillColor === style.color);
    const rectangularPaint = !transparent && !rounded && style.backgroundClip === 'border-box' &&
      (!replaced || element.localName === 'button');
    const untrackedLayers = style.display !== 'none' && (pseudo || Boolean(element.shadowRoot) ||
      element.localName.includes('-') || element.matches(':modal, :popover-open') ||
      overflowingSvg ||
      (style.display === 'list-item' && (style.listStyleType !== 'none' || style.listStyleImage !== 'none')));
    surfaces.push({
      box, clip: null, parent, path, hasClass: element.hasAttribute('class'), complex, paintOutsideBox,
      untrackedLayers, scale: devicePixelRatio,
      hidden: (!svgViewport && style.visibility !== 'visible') || geometry.ancestorOpacity(element, true) ||
        (!element.getClientRects().length && style.display !== 'contents'),
      paint, selfPaint, rectangularPaint,
      observeVisibility: [...element.classList].some(name => visibilityNames.has(name)),
      observePointer: [...element.classList].some(name => pointerNames.has(name)),
      rendered: element.getClientRects().length > 0,
      pointerVisible: style.visibility === 'visible' || svg,
      pointerEvents: style.pointerEvents,
      pointerShape: !rounded && !element.closest('svg, canvas, iframe, object, embed, area') &&
        style.display !== 'inline',
      boxlessControl: element.matches('area'),
      pointerOutsideBox: ((svg && !svgBounds) || textOverflows) && style.display !== 'none',
      separateReceiver: element.matches('a[href], area[href], button, input, select, textarea, label, summary, ' +
        'iframe, object, embed, [contenteditable], [tabindex], [role="button" i], [role="link" i]'),
      svgBounds,
    });
  }

  const selected = elements.filter((_, index) => surfaces[index].rendered && !surfaces[index].complex);
  let margin = 1;
  for (const { box } of surfaces) {
    margin = Math.max(margin, Math.ceil(Math.abs(box.left)), Math.ceil(Math.abs(box.right)),
      Math.ceil(Math.abs(box.top)), Math.ceil(Math.abs(box.bottom)));
  }
  // Blink clamps root margins to its layout-coordinate range.
  if (!selected.length || margin > 1_000_000) return { surfaces, viewport };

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
  return { surfaces, viewport };
}
