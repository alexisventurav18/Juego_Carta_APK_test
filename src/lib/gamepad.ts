/**
 * Mando (Gamepad API estándar): lógica pura y testeable, sin React ni DOM.
 *
 * El juego completo se juega con un mando: la cruceta o el stick izquierdo
 * mueven el foco por la pantalla, A activa lo enfocado, B vuelve atrás, X/Y
 * disparan la acción principal/secundaria del turno, LB/RB cambian de zona
 * (mano ↔ mesa ↔ botones) y Start abre el menú. Select no se usa por ahora.
 *
 * Mapeo estándar (el que usan Xbox, PlayStation y la mayoría de mandos
 * genéricos en el navegador):
 *   0 A · 1 B · 2 X · 3 Y · 4 LB · 5 RB · 8 Select · 9 Start ·
 *   12-15 cruceta (arriba, abajo, izquierda, derecha) · ejes 0/1 stick izquierdo
 *
 * La clase `GamepadInput` convierte instantáneas del mando en acciones:
 * detección de flanco (una pulsación = una acción, no una por fotograma) y
 * repetición al mantener una dirección (primero inmediata, luego cada 120 ms
 * tras 350 ms de espera). La zona muerta del stick es ~0.3.
 */

export type GamepadDirection = 'up' | 'down' | 'left' | 'right';

export type GamepadAction =
  | { type: 'move'; direction: GamepadDirection }
  | { type: 'activate' }
  | { type: 'back' }
  | { type: 'primary' }
  | { type: 'secondary' }
  | { type: 'zone'; direction: 'next' | 'prev' }
  | { type: 'menu' }
  | { type: 'connected'; id: string }
  | { type: 'disconnected' };

export interface GamepadButtonLike {
  pressed: boolean;
  value: number;
}

export interface GamepadSnapshotLike {
  id: string;
  buttons: readonly GamepadButtonLike[];
  axes: readonly number[];
}

/** Por debajo de este valor el stick se considera centrado. */
export const GAMEPAD_DEADZONE = 0.3;
/** Espera antes de empezar a repetir una dirección mantenida. */
export const GAMEPAD_REPEAT_DELAY_MS = 350;
/** Ritmo de repetición mientras la dirección sigue mantenida. */
export const GAMEPAD_REPEAT_INTERVAL_MS = 120;

/** Botón pulsado: el booleano estándar, o un gatillo analógico a más de la mitad. */
export function buttonPressed(button: GamepadButtonLike | undefined): boolean {
  return !!button && (button.pressed || button.value > 0.5);
}

/** Dirección de la cruceta. Si se pulsan dos sentidos opuestos a la vez, se anulan. */
export function dpadDirection(buttons: readonly GamepadButtonLike[]): GamepadDirection | null {
  const up = buttonPressed(buttons[12]);
  const down = buttonPressed(buttons[13]);
  const left = buttonPressed(buttons[14]);
  const right = buttonPressed(buttons[15]);
  if (up && !down) return 'up';
  if (down && !up) return 'down';
  if (left && !right) return 'left';
  if (right && !left) return 'right';
  return null;
}

/**
 * Dirección del stick izquierdo con zona muerta: manda el eje con más
 * inclinación (una diagonal se resuelve a un solo sentido).
 */
export function stickDirection(
  axes: readonly number[],
  deadzone: number = GAMEPAD_DEADZONE,
): GamepadDirection | null {
  const x = axes[0] ?? 0;
  const y = axes[1] ?? 0;
  if (Math.abs(x) < deadzone && Math.abs(y) < deadzone) return null;
  if (Math.abs(x) >= Math.abs(y)) return x > 0 ? 'right' : 'left';
  return y > 0 ? 'down' : 'up';
}

/** Instantánea mínima de un Gamepad real (o de un mock con la misma forma). */
export function snapshotFromGamepad(gamepad: Gamepad | null): GamepadSnapshotLike | null {
  if (!gamepad || !gamepad.connected) return null;
  return {
    id: gamepad.id,
    buttons: gamepad.buttons.map((b) => ({ pressed: b.pressed, value: b.value })),
    axes: [...gamepad.axes],
  };
}

/**
 * Máquina de estados de un mando: flanco en los botones, repetición en las
 * direcciones y avisos de conexión/desconexión. Un `update` por fotograma
 * con la instantánea actual (`null` si no hay mando) y el tiempo en ms.
 */
export class GamepadInput {
  private prevButtons: boolean[] = [];
  private connectedId: string | null = null;
  private heldDirection: GamepadDirection | null = null;
  private nextRepeatAt = 0;

  update(snapshot: GamepadSnapshotLike | null, now: number): GamepadAction[] {
    const actions: GamepadAction[] = [];
    if (!snapshot) {
      if (this.connectedId !== null) {
        actions.push({ type: 'disconnected' });
        this.connectedId = null;
      }
      this.prevButtons = [];
      this.heldDirection = null;
      this.nextRepeatAt = 0;
      return actions;
    }
    if (this.connectedId !== snapshot.id) {
      if (this.connectedId !== null) actions.push({ type: 'disconnected' });
      actions.push({ type: 'connected', id: snapshot.id });
      this.connectedId = snapshot.id;
      this.prevButtons = [];
      this.heldDirection = null;
      this.nextRepeatAt = 0;
    }

    // Dirección: la cruceta manda sobre el stick si se usan los dos a la vez.
    const direction = dpadDirection(snapshot.buttons) ?? stickDirection(snapshot.axes);
    if (direction !== null) {
      if (direction !== this.heldDirection) {
        actions.push({ type: 'move', direction });
        this.heldDirection = direction;
        this.nextRepeatAt = now + GAMEPAD_REPEAT_DELAY_MS;
      } else if (now >= this.nextRepeatAt) {
        actions.push({ type: 'move', direction });
        this.nextRepeatAt = now + GAMEPAD_REPEAT_INTERVAL_MS;
      }
    } else {
      this.heldDirection = null;
      this.nextRepeatAt = 0;
    }

    // Botones de acción: solo el flanco (pulsar, no mantener).
    const singles: Array<[number, GamepadAction]> = [
      [0, { type: 'activate' }],
      [1, { type: 'back' }],
      [2, { type: 'primary' }],
      [3, { type: 'secondary' }],
      [4, { type: 'zone', direction: 'prev' }],
      [5, { type: 'zone', direction: 'next' }],
      [9, { type: 'menu' }],
    ];
    for (const [index, action] of singles) {
      const pressed = buttonPressed(snapshot.buttons[index]);
      if (pressed && !this.prevButtons[index]) actions.push(action);
      this.prevButtons[index] = pressed;
    }
    return actions;
  }
}
