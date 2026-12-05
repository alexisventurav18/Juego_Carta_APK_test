/**
 * Mando en React: escucha `gamepadconnected`, sondea el mando con
 * `requestAnimationFrame` (el bucle solo corre con un mando conectado) y
 * aplica cada acción al DOM con la navegación por foco.
 *
 * Va en la raíz de la app (App.tsx) y alimenta el contexto que leen la
 * píldora "Mando conectado" y la ayuda de Opciones. Sin mando no cambia
 * nada: ni bucle, ni foco, ni CSS.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { GamepadInput, snapshotFromGamepad, type GamepadAction } from '@/lib/gamepad';
import {
  activateAction,
  activateFocused,
  focusFirst,
  focusZone,
  moveFocus,
  pressBack,
} from '@/lib/gamepadNav';
import { GamepadContext, type GamepadStatus } from '@/hooks/useGamepad';

function applyAction(action: GamepadAction): void {
  switch (action.type) {
    case 'move':
      moveFocus(document, action.direction);
      break;
    case 'activate':
      activateFocused(document);
      break;
    case 'back':
      pressBack();
      break;
    case 'primary':
      activateAction(document, 'primary');
      break;
    case 'secondary':
      activateAction(document, 'secondary');
      break;
    case 'zone':
      focusZone(document, action.direction);
      break;
    case 'menu':
      activateAction(document, 'menu');
      break;
    default:
      break;
  }
}

export function GamepadProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<GamepadStatus>({ connected: false, id: null });
  const inputRef = useRef<GamepadInput | null>(null);
  if (inputRef.current === null) inputRef.current = new GamepadInput();

  useEffect(() => {
    const input = inputRef.current!;
    let raf = 0;
    let running = false;

    const tick = () => {
      if (!running) return;
      const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
      let snapshot = null;
      for (const pad of pads) {
        if (pad && pad.connected) {
          snapshot = snapshotFromGamepad(pad);
          break;
        }
      }
      const actions = input.update(snapshot, performance.now());
      let disconnected = false;
      for (const action of actions) {
        if (action.type === 'connected') {
          setStatus({ connected: true, id: action.id });
          document.body.classList.add('gamepad-on');
        } else if (action.type === 'disconnected') {
          setStatus({ connected: false, id: null });
          document.body.classList.remove('gamepad-on');
          disconnected = true;
        } else {
          applyAction(action);
        }
      }
      // Sin mando el bucle se para: vuelve a arrancar al conectar otro.
      if (disconnected) {
        running = false;
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    const onConnect = () => {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(tick);
      // Deja el foco en el primer elemento para que la cruceta responda ya.
      window.setTimeout(() => focusFirst(document), 50);
    };

    window.addEventListener('gamepadconnected', onConnect);
    // Si el mando ya estaba conectado al montar (recarga con el mando puesto).
    if (typeof navigator.getGamepads === 'function') {
      for (const pad of navigator.getGamepads()) {
        if (pad && pad.connected) {
          onConnect();
          break;
        }
      }
    }
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('gamepadconnected', onConnect);
      document.body.classList.remove('gamepad-on');
    };
  }, []);

  return <GamepadContext.Provider value={status}>{children}</GamepadContext.Provider>;
}
