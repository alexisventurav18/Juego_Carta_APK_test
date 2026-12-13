/**
 * Píldora discreta "Mando conectado" del menú: mismo estilo que la banda
 * "Conectado al servidor" de la sala de espera. Sin mando no se dibuja
 * nada, así el menú queda exactamente como antes.
 */
import { Gamepad2 } from 'lucide-react';
import { useGamepadStatus } from '@/hooks/useGamepad';
import { useT } from '../i18n';

export default function GamepadStatus() {
  const t = useT();
  const { connected } = useGamepadStatus();
  if (!connected) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto flex w-fit shrink-0 items-center justify-center gap-1.5 rounded-full bg-lime-600/25 px-2.5 py-0.5 text-[10px] font-medium text-lime-200 ring-1 ring-lime-400/40 sm:px-3 sm:py-1 sm:text-[11px]"
    >
      <Gamepad2 className="h-3 w-3" aria-hidden />
      {t('menu.gamepadConnected')}
    </div>
  );
}
