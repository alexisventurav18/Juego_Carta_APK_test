import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  dpadDirection,
  GamepadInput,
  GAMEPAD_DEADZONE,
  GAMEPAD_REPEAT_DELAY_MS,
  GAMEPAD_REPEAT_INTERVAL_MS,
  snapshotFromGamepad,
  stickDirection,
  type GamepadSnapshotLike,
} from '../src/lib/gamepad';

/** Instantánea de mando con los botones indicados pulsados (el resto, sueltos). */
function snap(pressed: number[] = [], axes: number[] = [0, 0, 0, 0], id = 'Mando de prueba'): GamepadSnapshotLike {
  return {
    id,
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: pressed.includes(i), value: pressed.includes(i) ? 1 : 0 })),
    axes,
  };
}

describe('mando: mapeo estándar (gamepad)', () => {
  it('A activa, B vuelve atrás, X/Y son las acciones del turno', () => {
    const input = new GamepadInput();
    input.update(snap(), 0);
    assert.deepEqual(input.update(snap([0]), 10), [{ type: 'activate' }]);
    assert.deepEqual(input.update(snap([1]), 20), [{ type: 'back' }]);
    assert.deepEqual(input.update(snap([2]), 30), [{ type: 'primary' }]);
    assert.deepEqual(input.update(snap([3]), 40), [{ type: 'secondary' }]);
  });

  it('LB/RB cambian de zona y Start abre el menú; Select no hace nada', () => {
    const input = new GamepadInput();
    input.update(snap(), 0);
    assert.deepEqual(input.update(snap([4]), 10), [{ type: 'zone', direction: 'prev' }]);
    assert.deepEqual(input.update(snap([5]), 20), [{ type: 'zone', direction: 'next' }]);
    assert.deepEqual(input.update(snap([9]), 30), [{ type: 'menu' }]);
    assert.deepEqual(input.update(snap([8]), 40), []);
  });

  it('la cruceta mueve en los cuatro sentidos', () => {
    const input = new GamepadInput();
    input.update(snap(), 0);
    assert.deepEqual(input.update(snap([12]), 10), [{ type: 'move', direction: 'up' }]);
    assert.deepEqual(input.update(snap([13]), 20), [{ type: 'move', direction: 'down' }]);
    assert.deepEqual(input.update(snap([14]), 30), [{ type: 'move', direction: 'left' }]);
    assert.deepEqual(input.update(snap([15]), 40), [{ type: 'move', direction: 'right' }]);
  });

  it('dos sentidos opuestos de la cruceta se anulan', () => {
    assert.equal(dpadDirection(snap([12, 13]).buttons), null);
    assert.equal(dpadDirection(snap([14, 15]).buttons), null);
  });
});

describe('mando: flanco, repetición y zona muerta (gamepad)', () => {
  it('mantener A pulsado dispara una sola vez (flanco)', () => {
    const input = new GamepadInput();
    input.update(snap(), 0);
    assert.deepEqual(input.update(snap([0]), 10), [{ type: 'activate' }]);
    assert.deepEqual(input.update(snap([0]), 20), []);
    assert.deepEqual(input.update(snap([0]), 30), []);
    assert.deepEqual(input.update(snap(), 40), []);
    assert.deepEqual(input.update(snap([0]), 50), [{ type: 'activate' }]);
  });

  it('mantener una dirección repite: inmediata, pausa y luego cada intervalo', () => {
    const input = new GamepadInput();
    input.update(snap(), 0);
    // Primera pulsación: inmediata.
    assert.deepEqual(input.update(snap([14]), 100), [{ type: 'move', direction: 'left' }]);
    // Antes del retardo: nada.
    assert.deepEqual(input.update(snap([14]), 100 + GAMEPAD_REPEAT_DELAY_MS - 1), []);
    // Al cumplir el retardo: repite.
    assert.deepEqual(input.update(snap([14]), 100 + GAMEPAD_REPEAT_DELAY_MS), [{ type: 'move', direction: 'left' }]);
    // Antes del intervalo: nada; al cumplirlo: repite.
    assert.deepEqual(input.update(snap([14]), 100 + GAMEPAD_REPEAT_DELAY_MS + GAMEPAD_REPEAT_INTERVAL_MS - 1), []);
    assert.deepEqual(input.update(snap([14]), 100 + GAMEPAD_REPEAT_DELAY_MS + GAMEPAD_REPEAT_INTERVAL_MS), [
      { type: 'move', direction: 'left' },
    ]);
    // Al soltar, la repetición se corta.
    assert.deepEqual(input.update(snap(), 1000), []);
    assert.deepEqual(input.update(snap([14]), 1010), [{ type: 'move', direction: 'left' }]);
  });

  it('cambiar de sentido mientras se mantiene reinicia la repetición', () => {
    const input = new GamepadInput();
    input.update(snap(), 0);
    assert.deepEqual(input.update(snap([14]), 100), [{ type: 'move', direction: 'left' }]);
    assert.deepEqual(input.update(snap([15]), 200), [{ type: 'move', direction: 'right' }]);
    assert.deepEqual(input.update(snap([15]), 200 + GAMEPAD_REPEAT_DELAY_MS - 1), []);
  });

  it('la zona muerta ignora el stick casi centrado', () => {
    assert.equal(stickDirection([0.2, 0.1]), null);
    assert.equal(stickDirection([-0.29, 0]), null);
    assert.equal(stickDirection([0, 0.3]), 'down');
    assert.equal(stickDirection([0.5, 0.1]), 'right');
    assert.equal(stickDirection([-0.4, -0.9]), 'up');
    assert.equal(stickDirection([0.9, 0.8]), 'right');
    assert.equal(GAMEPAD_DEADZONE, 0.3);
  });

  it('el stick mueve como la cruceta y repite igual', () => {
    const input = new GamepadInput();
    input.update(snap(), 0);
    assert.deepEqual(input.update(snap([], [0, -0.8]), 10), [{ type: 'move', direction: 'up' }]);
    assert.deepEqual(input.update(snap([], [0, -0.8]), 20), []);
    // La cruceta manda sobre el stick si se usan los dos a la vez.
    assert.deepEqual(input.update(snap([15], [0, -0.8]), 30), [{ type: 'move', direction: 'right' }]);
  });

  it('un gatillo analógico a más de la mitad cuenta como pulsado', () => {
    const input = new GamepadInput();
    const half = { id: 'Mando de prueba', buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), axes: [0, 0] };
    half.buttons[0] = { pressed: false, value: 0.6 };
    input.update(snap(), 0);
    assert.deepEqual(input.update(half, 10), [{ type: 'activate' }]);
  });
});

describe('mando: conexión y desconexión (gamepad)', () => {
  it('avisa al conectar y al desconectar, y no repite el aviso', () => {
    const input = new GamepadInput();
    assert.deepEqual(input.update(snap(), 0), [{ type: 'connected', id: 'Mando de prueba' }]);
    assert.deepEqual(input.update(snap(), 10), []);
    assert.deepEqual(input.update(null, 20), [{ type: 'disconnected' }]);
    assert.deepEqual(input.update(null, 30), []);
    assert.deepEqual(input.update(snap(), 40), [{ type: 'connected', id: 'Mando de prueba' }]);
  });

  it('cambiar de mando avisa desconexión y conexión', () => {
    const input = new GamepadInput();
    input.update(snap(), 0);
    assert.deepEqual(input.update(snap([], [0, 0], 'Otro mando'), 10), [
      { type: 'disconnected' },
      { type: 'connected', id: 'Otro mando' },
    ]);
  });

  it('al desconectar se resetea el estado: al volver no hay flancos fantasma', () => {
    const input = new GamepadInput();
    input.update(snap(), 0);
    input.update(snap([0]), 10);
    input.update(null, 20);
    // El botón sigue pulsado al reconectar, pero como el flanco se reseteó,
    // se trata como pulsación nueva (es lo seguro: el usuario lo está pulsando).
    // La reconexión avisa primero con `connected`.
    assert.deepEqual(input.update(snap([0]), 30), [
      { type: 'connected', id: 'Mando de prueba' },
      { type: 'activate' },
    ]);
  });

  it('snapshotFromGamepad: null sin mando o desconectado', () => {
    assert.equal(snapshotFromGamepad(null), null);
    const fake = {
      id: 'x',
      connected: false,
      buttons: [],
      axes: [],
      index: 0,
      mapping: 'standard' as const,
      timestamp: 0,
      vibrationActuator: null,
    } as unknown as Gamepad;
    assert.equal(snapshotFromGamepad(fake), null);
    const on = { ...fake, connected: true, buttons: [{ pressed: true, value: 1 }], axes: [0.5] } as unknown as Gamepad;
    assert.deepEqual(snapshotFromGamepad(on), {
      id: 'x',
      buttons: [{ pressed: true, value: 1 }],
      axes: [0.5],
    });
  });
});
