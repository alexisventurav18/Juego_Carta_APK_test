import { useEffect, useState } from 'react';
import { Check, Chrome, CloudDownload, Facebook, KeyRound, X } from 'lucide-react';
import { afterSignIn, linkCurrentIdentity, restoreFromAccount, signInWithProvider } from '@/lib/account';
import { getEconomy } from '@/lib/economy';
import { levelFromXp } from '@/lib/experience';
import { restoreIdentity } from '@/lib/identity';
import {
  applySnapshot,
  downloadProgress,
  getSyncStatus,
  uploadProgress,
  type CloudCopy,
} from '@/lib/progress';
import { decodeRecoveryCode } from '@/lib/recoveryCode';
import { localeFor, useT } from '../i18n';

interface RecoveryModalProps {
  onClose: () => void;
  /** Se llama cuando la identidad o el progreso cambiaron: el menú refresca nombre y avatar. */
  onRestored: () => void;
}

/**
 * Evento que abre el modal de recuperación desde otro sitio de la app (hoy,
 * el apartado de Opciones): el modal vive en el menú, que es quien escucha
 * este evento y lo abre.
 */
export const OPEN_RECOVERY_EVENT = 'cartas:open-recovery';

type Step = 'code' | 'checking' | 'conflict' | 'done' | 'error';

/** La economía local está vacía cuando nunca se jugó ni se ganó nada en este teléfono. */
function isLocalEmpty(): boolean {
  const economy = getEconomy();
  return (
    economy.gamesPlayed === 0 &&
    economy.coins === 0 &&
    economy.xp === 0 &&
    economy.awarded.length === 0 &&
    economy.ownedCardBacks.length === 0 &&
    economy.ownedTables.length === 0 &&
    economy.ownedMenus.length === 0
  );
}

function formatCloudDate(timestamp: number | null, t: ReturnType<typeof useT>): string {
  if (!timestamp) return t('options.recoveryNoDate');
  return new Date(timestamp).toLocaleDateString(localeFor(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function RecoveryModal({ onClose, onRestored }: RecoveryModalProps) {
  const t = useT();
  const [step, setStep] = useState<Step>('code');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [cloud, setCloud] = useState<CloudCopy | null>(null);
  const [busyProvider, setBusyProvider] = useState<string | null>(null);

  // Si ya hay un conflicto registrado (la nube tiene una copia más nueva
  // que la de este teléfono), se ofrece la elección sin pedir el código:
  // la identidad de este teléfono ya es la dueña de esa copia.
  useEffect(() => {
    if (!getSyncStatus().hasConflict) return;
    let cancelled = false;
    setStep('checking');
    downloadProgress()
      .then((copy) => {
        if (cancelled) return;
        if (copy.snapshot) {
          setCloud(copy);
          setStep('conflict');
        } else {
          setStep('code');
        }
      })
      .catch(() => {
        if (!cancelled) setStep('code');
      });
    return () => {
      cancelled = true;
    };
  }, []);


  async function recoverWithProvider(provider: 'google' | 'facebook'): Promise<void> {
    setBusyProvider(provider);
    try {
      const result = await signInWithProvider(provider);
      if (result !== 'signed-in') return;
      setStep('checking');
      const after = await afterSignIn();
      if (after.step === 'needs-restore') {
        const ok = await restoreFromAccount();
        if (!ok) throw new Error('restore');
        const economy = getEconomy();
        setMessage(t('options.recoveryProgressRestored', { coins: economy.coins, level: levelFromXp(economy.xp).level }));
      } else if (after.step === 'link-available') {
        await linkCurrentIdentity();
        setMessage(t('options.recoveryIdentityRestored'));
      } else {
        setMessage(t('options.recoveryIdentityRestored'));
      }
      onRestored();
      setStep('done');
    } catch {
      setMessage(t('options.recoveryNoConnection'));
      setStep('error');
    } finally {
      setBusyProvider(null);
    }
  }

  async function recoverWithCode(): Promise<void> {
    const decoded = decodeRecoveryCode(code);
    if (!decoded) {
      setMessage(t('options.recoveryCodeInvalid'));
      setStep('error');
      return;
    }
    if (!restoreIdentity(decoded.playerId, decoded.key)) {
      setMessage(t('options.recoveryCodeInvalid'));
      setStep('error');
      return;
    }
    setStep('checking');
    try {
      const copy = await downloadProgress();
      if (!copy.snapshot) {
        setMessage(t('options.recoveryIdentityRestored'));
        onRestored();
        setStep('done');
        return;
      }
      if (isLocalEmpty()) {
        applySnapshot(copy.snapshot, copy.profile, copy.updatedAt);
        setMessage(
          t('options.recoveryProgressRestored', {
            coins: copy.snapshot.economy.coins,
            level: levelFromXp(copy.snapshot.economy.xp).level,
          }),
        );
        onRestored();
        setStep('done');
        return;
      }
      setCloud(copy);
      setStep('conflict');
    } catch (error) {
      const text = error instanceof Error ? error.message : '';
      setMessage(
        text.includes('perfil') || text.includes('profile')
          ? t('options.recoveryCodeNoProgress')
          : t('options.recoveryNoConnection'),
      );
      setStep('error');
    }
  }

  async function useCloudCopy(): Promise<void> {
    if (!cloud?.snapshot) return;
    applySnapshot(cloud.snapshot, cloud.profile, cloud.updatedAt);
    setMessage(
      t('options.recoveryProgressRestored', {
        coins: cloud.snapshot.economy.coins,
        level: levelFromXp(cloud.snapshot.economy.xp).level,
      }),
    );
    onRestored();
    setStep('done');
  }

  async function keepLocalCopy(): Promise<void> {
    setStep('checking');
    const result = await uploadProgress(true);
    if (result === 'saved') {
      setMessage(t('options.recoveryKeptLocal'));
      setStep('done');
      return;
    }
    if (result === 'conflict') {
      try {
        const copy = await downloadProgress();
        if (copy.snapshot) {
          setCloud(copy);
          setStep('conflict');
          return;
        }
      } catch {
        // Si la nube ya no responde, se cae al error genérico.
      }
    }
    setMessage(t('options.recoveryNoConnection'));
    setStep('error');
  }

  const cloudLevel = cloud?.snapshot ? levelFromXp(cloud.snapshot.economy.xp).level : null;

  return (
    <div
      className="fixed inset-0 z-50 flex overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-label={t('options.recoverProgress')}
    >
      <div className="wood-panel relative m-auto w-full max-w-sm space-y-4 p-5">
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="wood-chip absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg transition-transform active:scale-95"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="flex items-center gap-2 pr-8 text-lg font-extrabold text-amber-50">
          <CloudDownload className="h-5 w-5 shrink-0 text-amber-300" aria-hidden />
          {t('options.recoverProgress')}
        </p>

        {step === 'code' && (
          <>
            <p className="text-sm leading-relaxed text-amber-100/80">{t('options.recoveryAccountIntro')}</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => recoverWithProvider('google')}
                disabled={busyProvider !== null}
                className="btn-wood flex min-h-[40px] touch-manipulation items-center justify-center gap-2 rounded-lg px-3 text-sm font-bold transition-transform active:scale-[0.98] disabled:opacity-50"
              >
                <Chrome className="h-4 w-4 shrink-0" aria-hidden />
                Google
              </button>
              <button
                type="button"
                onClick={() => recoverWithProvider('facebook')}
                disabled={busyProvider !== null}
                className="btn-wood flex min-h-[40px] touch-manipulation items-center justify-center gap-2 rounded-lg px-3 text-sm font-bold transition-transform active:scale-[0.98] disabled:opacity-50"
              >
                <Facebook className="h-4 w-4 shrink-0" aria-hidden />
                Facebook
              </button>
            </div>
            <p className="text-sm leading-relaxed text-amber-100/80">{t('options.recoveryIntro')}</p>
            <textarea
              value={code}
              onChange={(event) => setCode(event.target.value)}
              rows={3}
              spellCheck={false}
              autoCapitalize="characters"
              placeholder="AAAAAA-BBBBBB-CCCCCC-…"
              aria-label={t('options.backupCode')}
              className="w-full resize-none rounded-lg bg-black/40 px-3 py-2 font-mono text-[13px] leading-relaxed tracking-wide text-amber-50 ring-1 ring-amber-200/15 placeholder:text-amber-100/40"
            />
            <button
              type="button"
              onClick={recoverWithCode}
              disabled={code.trim().length === 0}
              className="btn-gold flex min-h-[40px] w-full touch-manipulation items-center justify-center gap-2 rounded-lg px-3 text-sm font-extrabold transition-transform active:scale-[0.98] disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4 shrink-0" aria-hidden />
              {t('options.recoverySubmit')}
            </button>
          </>
        )}

        {step === 'checking' && (
          <p className="text-sm leading-relaxed text-amber-100/80">{t('options.recoveryChecking')}</p>
        )}

        {step === 'conflict' && cloud?.snapshot && (
          <>
            <p className="text-sm leading-relaxed text-amber-100/80">
              {t('options.recoveryConflictCopy')}{' '}
              <strong className="text-amber-50">{formatCloudDate(cloud.updatedAt, t)}</strong>{' '}
              {t('options.recoveryConflictWith')}{' '}
              <strong className="text-amber-50">
                {cloud.snapshot.economy.coins} {t('common.coins')}
              </strong>
              {cloudLevel !== null && (
                <>
                  {' '}
                  {t('options.recoveryConflictLevel')}{' '}
                  <strong className="text-amber-50">{cloudLevel}</strong>
                </>
              )}
              {t('options.recoveryConflictQuestion')}
            </p>
            <button
              type="button"
              onClick={useCloudCopy}
              className="btn-gold flex min-h-[40px] w-full touch-manipulation items-center justify-center gap-2 rounded-lg px-3 text-sm font-extrabold transition-transform active:scale-[0.98]"
            >
              <CloudDownload className="h-4 w-4 shrink-0" aria-hidden />
              {t('options.recoveryRestoreCloud')}
            </button>
            <button
              type="button"
              onClick={keepLocalCopy}
              className="btn-wood flex min-h-[40px] w-full touch-manipulation items-center justify-center gap-2 rounded-lg px-3 text-sm font-bold transition-transform active:scale-[0.98]"
            >
              {t('options.recoveryKeepLocal')}
            </button>
          </>
        )}

        {step === 'done' && (
          <>
            <p className="flex items-start gap-2 text-sm leading-relaxed text-amber-100/80">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden />
              {message}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="btn-gold flex min-h-[40px] w-full touch-manipulation items-center justify-center rounded-lg px-3 text-sm font-extrabold transition-transform active:scale-[0.98]"
            >
              {t('options.recoveryUnderstood')}
            </button>
          </>
        )}

        {step === 'error' && (
          <>
            <p className="text-sm leading-relaxed text-amber-100/80">{message}</p>
            <button
              type="button"
              onClick={() => setStep('code')}
              className="btn-wood flex min-h-[40px] w-full touch-manipulation items-center justify-center rounded-lg px-3 text-sm font-bold transition-transform active:scale-[0.98]"
            >
              {t('options.recoveryTryAgain')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
