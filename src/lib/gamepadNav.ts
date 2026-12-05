/**
 * Navegación por foco para el mando: mueve el foco del DOM por la pantalla
 * (navegación espacial: arriba/abajo/izquierda/derecha buscan el elemento
 * más cercano en ese sentido), cambia de zona y activa lo enfocado.
 *
 * La geometría es pura (se prueba con rectángulos); el DOM solo se toca en
 * las funciones `collectFocusable`, `moveFocus`, `focusZone`,
 * `activateFocused`, `pressBack` y `activateAction`.
 *
 * Reglas de activación: los botones nativos se pulsan con `click()`; los
 * divs con `role="button"` (cartas del abanico, grupos de la mesa) reciben
 * un Enter por teclado, porque muchos tienen `onClick` Y `onKeyDown` y el
 * clic duplicaría la acción. B despacha Escape a `window`, que es lo que
 * escuchan los modales para cerrarse.
 */

export type NavDirection = 'up' | 'down' | 'left' | 'right';

export interface NavRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Botones nativos que se activan con click(); el resto, con Enter. */
const NATIVE_CLICKABLE = new Set(['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA', 'A']);

function rectCenter(rect: NavRect): { x: number; y: number } {
  return { x: (rect.left + rect.right) / 2, y: (rect.top + rect.bottom) / 2 };
}

/**
 * Mejor candidato en una dirección: tiene que estar en ese semiplano y se
 * puntúa por la distancia en el eje principal más el doble de la desviación
 * perpendicular; los que se solapan en el eje perpendicular llevan ventaja.
 * Devuelve el índice o -1 si no hay ninguno en ese sentido.
 */
export function pickInDirection(from: NavRect, candidates: NavRect[], direction: NavDirection): number {
  const center = rectCenter(from);
  let best = -1;
  let bestScore = Infinity;
  candidates.forEach((rect, index) => {
    const point = rectCenter(rect);
    const dx = point.x - center.x;
    const dy = point.y - center.y;
    let primary: number;
    let perp: number;
    let overlap: number;
    if (direction === 'right') {
      if (dx <= 0) return;
      primary = dx;
      perp = Math.abs(dy);
      overlap = Math.max(0, Math.min(rect.bottom, from.bottom) - Math.max(rect.top, from.top));
    } else if (direction === 'left') {
      if (dx >= 0) return;
      primary = -dx;
      perp = Math.abs(dy);
      overlap = Math.max(0, Math.min(rect.bottom, from.bottom) - Math.max(rect.top, from.top));
    } else if (direction === 'down') {
      if (dy <= 0) return;
      primary = dy;
      perp = Math.abs(dx);
      overlap = Math.max(0, Math.min(rect.right, from.right) - Math.max(rect.left, from.left));
    } else {
      if (dy >= 0) return;
      primary = -dy;
      perp = Math.abs(dx);
      overlap = Math.max(0, Math.min(rect.right, from.right) - Math.max(rect.left, from.left));
    }
    const score = primary + 2 * perp - Math.min(overlap, 40);
    if (score < bestScore) {
      bestScore = score;
      best = index;
    }
  });
  return best;
}

/**
 * Siguiente zona en el ciclo (con vuelta). Sin zona actual, `next` empieza
 * por la primera y `prev` por la última. Sin zonas, -1.
 */
export function nextZoneIndex(zones: string[], current: string | null, dir: 'next' | 'prev'): number {
  if (zones.length === 0) return -1;
  const index = current === null ? -1 : zones.indexOf(current);
  if (index === -1) return dir === 'next' ? 0 : zones.length - 1;
  return dir === 'next' ? (index + 1) % zones.length : (index - 1 + zones.length) % zones.length;
}

function isVisibleElement(el: HTMLElement): boolean {
  if (el.closest('[aria-hidden="true"], [hidden]')) return false;
  if (el.getClientRects().length === 0) return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

/**
 * Diálogo visible más alto (el último en el documento: los modales se
 * montan al final o en un portal). Con un diálogo abierto, el foco no sale
 * de él: lo de detrás no se puede tocar ni con el dedo.
 */
function topDialog(doc: Document): HTMLElement | null {
  const dialogs = Array.from(doc.querySelectorAll('[role="dialog"]')) as HTMLElement[];
  const visible = dialogs.filter(isVisibleElement);
  return visible.length > 0 ? visible[visible.length - 1] : null;
}

/** Elementos enfocables visibles, en orden del documento. */
export function collectFocusable(doc: Document): HTMLElement[] {
  const scope = topDialog(doc) ?? doc;
  const found = Array.from(scope.querySelectorAll(FOCUSABLE_SELECTOR)) as HTMLElement[];
  return found.filter((el) => !el.hasAttribute('disabled') && el.tabIndex >= 0 && isVisibleElement(el));
}

/** Pone el foco en el primer elemento enfocable (al conectar el mando). */
export function focusFirst(doc: Document): boolean {
  const found = collectFocusable(doc);
  if (found.length === 0) return false;
  found[0].focus();
  return true;
}

/** Mueve el foco en una dirección. Sin foco previo, empieza por el primero. */
export function moveFocus(doc: Document, direction: NavDirection): boolean {
  const found = collectFocusable(doc);
  if (found.length === 0) return false;
  const active = doc.activeElement as HTMLElement | null;
  const currentIndex = active ? found.indexOf(active) : -1;
  if (currentIndex === -1) {
    found[0].focus();
    return true;
  }
  const from = found[currentIndex].getBoundingClientRect();
  const rects = found.map((el) => el.getBoundingClientRect());
  const next = pickInDirection(from, rects, direction);
  if (next === -1) return false;
  found[next].focus();
  return true;
}

/** Salta a la zona siguiente o anterior (`data-gp-zone`: mano, mesa, acciones). */
export function focusZone(doc: Document, dir: 'next' | 'prev'): boolean {
  const found = collectFocusable(doc);
  const zones: string[] = [];
  for (const el of found) {
    const zone = el.closest('[data-gp-zone]')?.getAttribute('data-gp-zone');
    if (zone && !zones.includes(zone)) zones.push(zone);
  }
  if (zones.length === 0) return false;
  const active = doc.activeElement as HTMLElement | null;
  const current = active?.closest('[data-gp-zone]')?.getAttribute('data-gp-zone') ?? null;
  const target = zones[nextZoneIndex(zones, current, dir)];
  const first = found.find((el) => el.closest('[data-gp-zone]')?.getAttribute('data-gp-zone') === target);
  if (!first) return false;
  first.focus();
  return true;
}

/** Activa el elemento enfocado: click en botones nativos, Enter en el resto. */
export function activateFocused(doc: Document): boolean {
  const el = doc.activeElement as HTMLElement | null;
  if (!el || el === doc.body) return false;
  if (NATIVE_CLICKABLE.has(el.tagName)) {
    el.click();
    return true;
  }
  el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  return true;
}

/** B: Escape, lo que escuchan los modales para cerrarse. */
export function pressBack(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
}

/**
 * Pulsa el botón de acción contextual (`data-gp-action`): `primary` (X),
 * `secondary` (Y) o `menu` (Start). Dentro de un diálogo, solo vale el
 * botón del propio diálogo.
 */
export function activateAction(doc: Document, name: 'primary' | 'secondary' | 'menu'): boolean {
  const scope = topDialog(doc) ?? doc;
  const el = scope.querySelector(`[data-gp-action="${name}"]:not([disabled])`) as HTMLElement | null;
  if (!el || !isVisibleElement(el)) return false;
  el.click();
  return true;
}
