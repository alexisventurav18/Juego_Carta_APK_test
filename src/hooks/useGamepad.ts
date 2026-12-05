/**
 * Estado del mando (contexto): lo lee la píldora "Mando conectado" del menú
 * y la ayuda de Opciones. El proveedor que lo alimenta vive en
 * `src/components/GamepadProvider.tsx`.
 */
import { createContext, useContext } from 'react';

export interface GamepadStatus {
  connected: boolean;
  id: string | null;
}

export const GamepadContext = createContext<GamepadStatus>({ connected: false, id: null });

export function useGamepadStatus(): GamepadStatus {
  return useContext(GamepadContext);
}
