import type { Card } from '@/games/cards';
import { DOMINICAN_PALETTE } from '../lib/dominicanPalette';
import PlayingCard, { CardBack } from './PlayingCard';
import type { TeamColor } from './table/teamColors';
import { useT } from '../i18n';

interface CaptureFlightProps {
  playerName: string;
  card: Card;
  capturedCount: number;
  virao: boolean;
  /** Equipo que hizo la jugada: el aviso toma su color. */
  team?: TeamColor;
}

/** Muestra la carta pública jugada y el resto de la captura como cartas ocultas. */
export default function CaptureFlight({ playerName, card, capturedCount, virao, team }: CaptureFlightProps) {
  const t = useT();
  const visibleBacks = Math.min(capturedCount, 5);

  return (
    <div className="pointer-events-none absolute inset-x-2 bottom-4 z-20 flex justify-center">
      <div
        className="animate-capture-flight wood-panel relative flex items-end gap-1.5 !rounded-2xl px-3 py-2 shadow-xl"
        style={team ? { boxShadow: `0 0 0 3px ${team.main}, 0 0 18px 2px ${team.main}, 0 18px 40px rgb(0 0 0 / 0.6)` } : undefined}
        role="status"
        aria-live="polite"
      >
        {/* Destello al capturar: un pulso de luz del color del equipo (o ámbar)
            que se expande y se apaga mientras dura el aviso. */}
        <span
          aria-hidden
          className="capture-glow"
          style={{
            background: `radial-gradient(ellipse at center, ${team?.main ?? DOMINICAN_PALETTE.ambar}59 0%, transparent 70%)`,
          }}
        />
        <div className="flex flex-col items-center gap-1">
          <PlayingCard card={card} size="sm" />
          <span className="max-w-24 truncate text-[10px] font-medium">{playerName}</span>
          {team && (
            <span
              className="rounded-full px-1.5 py-px text-[9px] font-extrabold leading-none"
              style={{ backgroundColor: team.main, color: team.ink }}
            >
              {t(team.labelKey)}
            </span>
          )}
        </div>
        {visibleBacks > 0 && (
          <div className="flex -space-x-3 pb-4">
            {Array.from({ length: visibleBacks }, (_, index) => (
              <div key={index} className="animate-card-turn" style={{ animationDelay: `${index * 45}ms` }}>
                <CardBack size="sm" />
              </div>
            ))}
          </div>
        )}
        <span className="pb-1 text-[10px] font-extrabold text-amber-300">
          {virao
            ? t('results.virao')
            : t(capturedCount === 1 ? 'results.capturedOne' : 'results.capturedMany', { count: capturedCount })}
        </span>
      </div>
    </div>
  );
}
