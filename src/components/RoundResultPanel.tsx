import { Trophy } from 'lucide-react';
import type { ScoreLine } from '@/games/shared';
import { PANEL_BUTTON } from './wood/styles';
import { useT } from '../i18n';

interface RoundResultPanelProps {
  title: string;
  lines: [ScoreLine[], ScoreLine[]];
  totals: [number, number];
  teamNames: [string, string];
  compact?: boolean;
  onNextRound?: () => void;
  waitingFor?: string;
}

export default function RoundResultPanel({ title, lines, totals, teamNames, compact = false, onNextRound, waitingFor }: RoundResultPanelProps) {
  const t = useT();
  return (
    <section className={`wood-panel space-y-3 p-4 sm:space-y-4 sm:p-6 ${compact ? 'round-result-panel-compact' : ''}`}>
      <div className="flex items-center gap-2">
        <Trophy className="h-5 w-5 shrink-0 text-amber-300 sm:h-6 sm:w-6" />
        <h2 className="min-w-0 text-lg font-extrabold text-amber-50 sm:text-xl">{title}</h2>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {([0, 1] as const).map((team) => (
          <div key={team} className="min-w-0 rounded-xl bg-black/30 p-3 ring-1 ring-amber-200/20 sm:p-4">
            <div className="flex items-center justify-between gap-1.5">
              <span className="min-w-0 truncate text-sm font-bold text-amber-50 sm:text-base">{teamNames[team]}</span>
              <span className="shrink-0 text-sm font-extrabold text-amber-300 sm:text-base">
                {totals[team] >= 0 ? `+${totals[team]}` : totals[team]}
              </span>
            </div>
            <ul className="mt-2 space-y-1.5 text-sm leading-snug text-amber-100/80 sm:mt-3 sm:space-y-2 sm:text-base sm:leading-normal">
              {lines[team].length === 0 && <li>{t('results.noPointsThisRound')}</li>}
              {lines[team].map((line) => (
                <li key={line.label} className="flex items-start justify-between gap-1.5">
                  <span className="min-w-0 flex-1">
                    <span className={`block ${line.muted ? 'text-amber-100/40 line-through' : 'text-amber-50'}`}>
                      {line.label}
                    </span>
                    {line.detail && (
                      <span className={`round-result-detail block text-xs sm:text-sm ${line.muted ? 'text-amber-300' : 'text-amber-100/60'}`}>
                        {line.detail}
                      </span>
                    )}
                  </span>
                  <span className={`shrink-0 font-bold ${line.muted ? 'text-amber-100/40' : 'text-amber-50'}`}>
                    {line.muted ? '0' : line.points >= 0 ? `+${line.points}` : line.points}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {onNextRound && (
        <div className="flex justify-center">
          <button type="button" onClick={onNextRound} className={PANEL_BUTTON}>
            {t('results.dealAndContinue')}
          </button>
        </div>
      )}
      {!onNextRound && waitingFor && (
        <p className="text-center text-base text-amber-100/70">{t('results.waitingToDeal', { name: waitingFor })}</p>
      )}
    </section>
  );
}
