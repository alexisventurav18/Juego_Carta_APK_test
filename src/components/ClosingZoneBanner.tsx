import { AlertTriangle } from 'lucide-react';
import { CASINO_TARGET, type ClosingNeeds } from '@/games/casino';
import { PANEL_BUTTON } from './wood/styles';
import { useT, type TranslationKey } from '../i18n';

export interface ClosingAlert {
  team: string;
  score: number;
  needs: ClosingNeeds;
  entered: boolean;
}

interface ClosingZoneBannerProps {
  alerts: ClosingAlert[];
  onDismiss: () => void;
}

// Las mayorías que faltan, con las mismas palabras que closingLabel() de
// games/casino, pero como claves para que se traduzcan al pintar.
function closingNeedsKey(needs: ClosingNeeds): TranslationKey {
  if (needs.cards && needs.spades) return 'results.closingNeedsBoth';
  return needs.cards ? 'results.closingNeedsCards' : 'results.closingNeedsSpades';
}

export default function ClosingZoneBanner({ alerts, onDismiss }: ClosingZoneBannerProps) {
  const t = useT();
  return (
    <div className="fixed inset-0 z-[45] flex items-center justify-center bg-black/55 p-3">
      <section role="status" className="wood-panel flex w-full max-w-lg flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-1 gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          <div className="space-y-2">
            <p className="text-sm font-extrabold text-amber-300">{t('results.closingZone')}</p>
            {alerts.map((alert) => (
              <p key={alert.team} className="text-sm leading-relaxed text-amber-50">
                <span className="font-bold">{alert.team}</span>
                {alert.entered ? ` ${t('results.closingEntered')}` : ''}{' '}
                {t('results.closingDetail', {
                  score: alert.score,
                  target: CASINO_TARGET,
                  needs: t(closingNeedsKey(alert.needs)),
                  missing: CASINO_TARGET - alert.score,
                })}
              </p>
            ))}
          </div>
        </div>
        <button type="button" onClick={onDismiss} className={`${PANEL_BUTTON} self-end`}>
          {t('results.gotIt')}
        </button>
      </section>
    </div>
  );
}
