import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  activateAction,
  activateFocused,
  collectFocusable,
  focusZone,
  moveFocus,
  nextZoneIndex,
  pickInDirection,
  pressBack,
  type NavRect,
} from '../src/lib/gamepadNav';

// Sin DOM en Node: el teclado y `window` se simulan para las pruebas.
class FakeKeyboardEvent {
  type: string;
  key: string;
  bubbles: boolean;
  cancelable: boolean;
  constructor(type: string, init: { key: string; bubbles?: boolean; cancelable?: boolean }) {
    this.type = type;
    this.key = init.key;
    this.bubbles = init.bubbles ?? false;
    this.cancelable = init.cancelable ?? false;
  }
}
(globalThis as unknown as { KeyboardEvent: typeof FakeKeyboardEvent }).KeyboardEvent = FakeKeyboardEvent;

const rect = (left: number, top: number, width = 40, height = 56): NavRect & { width: number; height: number } => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
  width,
  height,
});

describe('navegación por foco: geometría (gamepadNav)', () => {
  it('derecha/izquierda recorren la mano en orden', () => {
    const hand = [rect(100, 300), rect(160, 300), rect(220, 300)];
    assert.equal(pickInDirection(hand[0], hand, 'right'), 1);
    assert.equal(pickInDirection(hand[1], hand, 'right'), 2);
    assert.equal(pickInDirection(hand[2], hand, 'right'), -1);
    assert.equal(pickInDirection(hand[2], hand, 'left'), 1);
    assert.equal(pickInDirection(hand[0], hand, 'left'), -1);
  });

  it('arriba sube de la mano a la mesa y abajo vuelve', () => {
    const hand = rect(300, 300);
    const table = rect(300, 150);
    assert.equal(pickInDirection(hand, [hand, table], 'up'), 1);
    assert.equal(pickInDirection(table, [hand, table], 'down'), 0);
    assert.equal(pickInDirection(hand, [hand, table], 'down'), -1);
  });

  it('el alineado gana al más cercano pero desviado', () => {
    const from = rect(100, 100);
    const aligned = rect(200, 100); // a la derecha, misma altura
    const closer = rect(150, 220); // más cerca en x, muy desviado en y
    assert.equal(pickInDirection(from, [from, aligned, closer], 'right'), 1);
  });

  it('el ciclo de zonas da la vuelta en ambos sentidos', () => {
    const zones = ['hand', 'table', 'actions'];
    assert.equal(nextZoneIndex(zones, 'hand', 'next'), 1);
    assert.equal(nextZoneIndex(zones, 'actions', 'next'), 0);
    assert.equal(nextZoneIndex(zones, 'hand', 'prev'), 2);
    assert.equal(nextZoneIndex(zones, null, 'next'), 0);
    assert.equal(nextZoneIndex(zones, null, 'prev'), 2);
    assert.equal(nextZoneIndex([], 'hand', 'next'), -1);
  });
});

/** DOM mínimo para probar la navegación sin navegador. */
class FakeEl {
  tagName: string;
  tabIndex: number;
  disabled = false;
  hidden = false;
  rect: NavRect & { width: number; height: number };
  zone: string | null = null;
  action: string | null = null;
  role: string | null = null;
  parent: FakeEl | null = null;
  children: FakeEl[] = [];
  clicked = false;
  keys: string[] = [];
  constructor(opts: { tagName?: string; tabIndex?: number; rect: NavRect & { width: number; height: number }; zone?: string; action?: string; role?: string }) {
    this.tagName = opts.tagName ?? 'BUTTON';
    this.tabIndex = opts.tabIndex ?? 0;
    this.rect = opts.rect;
    this.zone = opts.zone ?? null;
    this.action = opts.action ?? null;
    this.role = opts.role ?? null;
  }
  getAttribute(name: string): string | null {
    if (name === 'data-gp-zone') return this.zone;
    if (name === 'data-gp-action') return this.action;
    if (name === 'role') return this.role;
    return null;
  }
  hasAttribute(name: string): boolean {
    return name === 'disabled' ? this.disabled : false;
  }
  closest(selector: string): FakeEl | null {
    let el: FakeEl | null = this;
    while (el) {
      if (selector === '[data-gp-zone]' && el.zone) return el;
      if (selector === '[aria-hidden="true"], [hidden]' && el.hidden) return el;
      el = el.parent;
    }
    return null;
  }
  getClientRects(): NavRect[] {
    return this.hidden ? [] : [this.rect];
  }
  getBoundingClientRect(): NavRect & { width: number; height: number } {
    return this.rect;
  }
  focus(): void {
    FakeDoc.current.activeElement = this;
  }
  click(): void {
    this.clicked = true;
  }
  dispatchEvent(event: { key?: string }): boolean {
    if (event.key) this.keys.push(event.key);
    return true;
  }
  querySelectorAll(selector: string): FakeEl[] {
    if (selector.includes('data-gp-action')) {
      const name = selector.match(/"([^"]+)"/)?.[1] ?? '';
      return this.children.filter((c) => c.action === name && !c.disabled);
    }
    return this.children.filter((c) => !c.disabled && c.tabIndex >= 0 && !c.hidden);
  }
  querySelector(selector: string): FakeEl | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

class FakeDoc {
  static current: FakeDoc;
  elements: FakeEl[] = [];
  dialogs: FakeEl[] = [];
  activeElement: FakeEl | null = null;
  body: FakeEl;
  constructor() {
    this.body = new FakeEl({ tagName: 'BODY', rect: rect(0, 0, 800, 400) });
    FakeDoc.current = this;
  }
  querySelectorAll(selector: string): FakeEl[] {
    if (selector.includes('role="dialog"')) return this.dialogs;
    if (selector.includes('data-gp-action')) {
      const name = selector.match(/"([^"]+)"/)?.[1] ?? '';
      return this.elements.filter((c) => c.action === name && !c.disabled);
    }
    return this.elements.filter((c) => !c.disabled && c.tabIndex >= 0 && !c.hidden);
  }
  querySelector(selector: string): FakeEl | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

const asDoc = (doc: FakeDoc) => doc as unknown as Document;

describe('navegación por foco: DOM (gamepadNav)', () => {
  it('collectFocusable descarta deshabilitados, tabIndex -1 y ocultos', () => {
    const doc = new FakeDoc();
    const ok = new FakeEl({ rect: rect(10, 10) });
    const disabled = new FakeEl({ rect: rect(60, 10) });
    disabled.disabled = true;
    const noTab = new FakeEl({ rect: rect(110, 10), tabIndex: -1 });
    const hidden = new FakeEl({ rect: rect(160, 10) });
    hidden.hidden = true;
    doc.elements = [ok, disabled, noTab, hidden];
    assert.deepEqual(collectFocusable(asDoc(doc)), [ok]);
  });

  it('con un diálogo abierto el foco no sale de él', () => {
    const doc = new FakeDoc();
    const behind = new FakeEl({ rect: rect(10, 10) });
    const dialog = new FakeEl({ tagName: 'DIV', rect: rect(100, 100, 300, 200), role: 'dialog' });
    const inside = new FakeEl({ rect: rect(120, 120) });
    const inside2 = new FakeEl({ rect: rect(180, 120) });
    dialog.children = [inside, inside2];
    doc.elements = [behind, inside, inside2];
    doc.dialogs = [dialog];
    assert.deepEqual(collectFocusable(asDoc(doc)), [inside, inside2]);
  });

  it('moveFocus recorre la mano y sube a la mesa', () => {
    const doc = new FakeDoc();
    const table = new FakeEl({ tagName: 'DIV', rect: rect(160, 100), zone: 'table' });
    const c1 = new FakeEl({ rect: rect(100, 300), zone: 'hand' });
    const c2 = new FakeEl({ rect: rect(160, 300), zone: 'hand' });
    const c3 = new FakeEl({ rect: rect(220, 300), zone: 'hand' });
    doc.elements = [table, c1, c2, c3];
    assert.equal(moveFocus(asDoc(doc), 'right'), true);
    assert.equal(doc.activeElement, table);
    assert.equal(moveFocus(asDoc(doc), 'down'), true);
    assert.equal(doc.activeElement, c2);
    assert.equal(moveFocus(asDoc(doc), 'right'), true);
    assert.equal(doc.activeElement, c3);
    assert.equal(moveFocus(asDoc(doc), 'right'), false);
    assert.equal(doc.activeElement, c3);
    assert.equal(moveFocus(asDoc(doc), 'up'), true);
    assert.equal(doc.activeElement, table);
  });

  it('focusZone salta entre mano, mesa y acciones con vuelta', () => {
    const doc = new FakeDoc();
    const hand = new FakeEl({ rect: rect(100, 300), zone: 'hand' });
    const table = new FakeEl({ tagName: 'DIV', rect: rect(100, 100), zone: 'table' });
    const action = new FakeEl({ rect: rect(700, 300), zone: 'actions' });
    doc.elements = [table, hand, action];
    doc.activeElement = hand;
    assert.equal(focusZone(asDoc(doc), 'next'), true);
    assert.equal(doc.activeElement, action);
    assert.equal(focusZone(asDoc(doc), 'next'), true);
    assert.equal(doc.activeElement, table);
    assert.equal(focusZone(asDoc(doc), 'prev'), true);
    assert.equal(doc.activeElement, action);
  });

  it('activateFocused: click en botones, Enter en divs con role=button', () => {
    const doc = new FakeDoc();
    const button = new FakeEl({ rect: rect(10, 10) });
    doc.activeElement = button;
    assert.equal(activateFocused(asDoc(doc)), true);
    assert.equal(button.clicked, true);
    assert.deepEqual(button.keys, []);
    const fanCard = new FakeEl({ tagName: 'DIV', rect: rect(60, 10) });
    doc.activeElement = fanCard;
    assert.equal(activateFocused(asDoc(doc)), true);
    assert.equal(fanCard.clicked, false);
    assert.deepEqual(fanCard.keys, ['Enter']);
    doc.activeElement = null;
    assert.equal(activateFocused(asDoc(doc)), false);
  });

  it('activateAction pulsa el botón de acción y salta el deshabilitado', () => {
    const doc = new FakeDoc();
    const capture = new FakeEl({ rect: rect(700, 300), action: 'primary' });
    const drop = new FakeEl({ rect: rect(700, 350), action: 'secondary' });
    drop.disabled = true;
    doc.elements = [capture, drop];
    assert.equal(activateAction(asDoc(doc), 'primary'), true);
    assert.equal(capture.clicked, true);
    assert.equal(activateAction(asDoc(doc), 'secondary'), false);
    assert.equal(activateAction(asDoc(doc), 'menu'), false);
  });

  it('pressBack despacha Escape a window', () => {
    const keys: string[] = [];
    (globalThis as unknown as { window: { dispatchEvent: (e: { key: string }) => void } }).window = {
      dispatchEvent: (e) => {
        keys.push(e.key);
      },
    };
    pressBack();
    assert.deepEqual(keys, ['Escape']);
  });
});
