import { useEffect, useId, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Bell, BellOff, Check, ChevronRight, CloudDownload, Copy, Gamepad2, KeyRound, Languages, Music, Settings, ShoppingBag, Volume2, VolumeX, X, Zap } from 'lucide-react';
import { useGameSounds } from '@/hooks/useGameSounds';
import { useGamepadStatus } from '@/hooks/useGamepad';
import { copyText } from '@/lib/clipboard';
import { requestNotificationPermission } from '@/lib/notify';
import { getIdentityForRecovery, getSyncStatus } from '@/lib/progress';
import { encodeRecoveryCode } from '@/lib/recoveryCode';
import { usePrefs } from '@/lib/soundPrefs';
import { localeFor, setLanguage, useLanguage, useT, type Language } from '../../i18n';
import { OPEN_RECOVERY_EVENT } from '../RecoveryModal';
import { OPEN_STORE_EVENT } from '../Store';

interface OptionsModalProps {
  onClose: () => void;
}

/** Interruptor accesible con el aspecto de madera y dorado del resto de la app. */
function Switch({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-7 w-12 shrink-0 touch-manipulation rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 ${
        checked ? 'bg-amber-400' : 'bg-black/50 ring-1 ring-amber-200/30'
      }`}
    >
      <span
        aria-hidden
        className={`absolute left-0 top-0.5 h-6 w-6 rounded-full shadow transition-transform ${
          checked ? 'translate-x-[22px] bg-amber-950' : 'translate-x-0.5 bg-amber-100'
        }`}
      />
    </button>
  );
}

function Slider({
  value,
  onChange,
  onCommit,
  label,
  disabled,
}: {
  value: number;
  onChange: (value: number) => void;
  onCommit?: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={Math.round(value * 100)}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        onPointerUp={onCommit}
        onKeyUp={onCommit}
        className="h-7 min-w-0 flex-1 cursor-pointer accent-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
      />
      <span className="w-9 shrink-0 text-right text-xs font-bold tabular-nums text-amber-200">{Math.round(value * 100)}%</span>
    </div>
  );
}

function Row({ icon, title, hint, control, children }: { icon: ReactNode; title: string; hint?: string; control?: ReactNode; children?: ReactNode }) {
  return (
    <div className="rounded-xl bg-black/25 px-3 py-1.5 ring-1 ring-amber-200/15">
      <div className="flex items-center gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-black/35 text-amber-300">{icon}</span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-sm font-bold text-amber-50">{title}</p>
          {hint && <p className="text-[11px] text-amber-100/65 [@media(max-height:420px)]:hidden">{hint}</p>}
        </div>
        {control}
      </div>
      {children && <div className="-mt-0.5 pl-11">{children}</div>}
    </div>
  );
}

/** Selector de idioma: Español / English, aplicado al instante. */
function LanguageSwitch({ language, label }: { language: Language; label: string }) {
  const options: { value: Language; text: string }[] = [
    { value: 'es', text: 'Español' },
    { value: 'en', text: 'English' },
  ];
  return (
    <div
      role="group"
      aria-label={label}
      className="flex shrink-0 items-center gap-0.5 rounded-lg bg-black/40 p-0.5 ring-1 ring-amber-200/15"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={language === option.value}
          onClick={() => setLanguage(option.value)}
          className={`min-h-[36px] touch-manipulation rounded-md px-3 text-[13px] font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 ${
            language === option.value ? 'bg-amber-400 text-amber-950' : 'text-amber-100/70 active:scale-95'
          }`}
        >
          {option.text}
        </button>
      ))}
    </div>
  );
}

/** Panel de opciones: idioma, audio, avisos y personalización visual. */
export default function OptionsModal({ onClose }: OptionsModalProps) {
  const t = useT();
  const language = useLanguage();
  const { prefs, update } = usePrefs();
  const { playSound } = useGameSounds();
  const { connected: gamepadConnected, id: gamepadId } = useGamepadStatus();
  const titleId = useId();
  // El código de respaldo codifica la identidad (id + clave secreta): la
  // misma fuente que usaba el Perfil, ahora aquí (B4).
  const identity = getIdentityForRecovery();
  const recoveryCode = encodeRecoveryCode(identity.playerId, identity.key);
  const sync = getSyncStatus();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const toggleNotifications = (value: boolean) => {
    update({ notifications: value });
    if (value) void requestNotificationPermission();
  };

  async function copyCode(): Promise<void> {
    if (!recoveryCode) return;
    await copyText(recoveryCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  /**
   * Abre el flujo de recuperación: el modal vive en el menú, así que se
   * cierran las Opciones y se le pide al menú que lo abra. Sin este cierre,
   * el modal de recuperación quedaría tapado por el de Opciones.
   */
  const openRecovery = () => {
    onClose();
    window.dispatchEvent(new CustomEvent(OPEN_RECOVERY_EVENT));
  };

  /**
   * Abre la Tienda desde Opciones (fila "Apariencia"): mismo patrón que la
   * recuperación — el catálogo vive en la Tienda, aquí no hay selectores
   * duplicados. Un toque más para llegar, a cambio de una sola tienda.
   */
  const openStore = () => {
    onClose();
    window.dispatchEvent(new CustomEvent(OPEN_STORE_EVENT));
  };

  return createPortal(
    <div
      className="fixed z-[100] flex items-center justify-center bg-black/65 p-3"
      style={{ top: 0, right: 0, bottom: 0, left: 0, paddingTop: 'calc(var(--sat) + 0.75rem)', paddingBottom: 'calc(var(--sab) + 0.75rem)', paddingLeft: 'calc(var(--sal) + 0.75rem)', paddingRight: 'calc(var(--sar) + 0.75rem)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
        className="wood-panel flex max-h-full w-full max-w-md flex-col p-4"
      >
        <div className="mb-3 flex shrink-0 items-center justify-between gap-3">
          <h2 id={titleId} className="flex items-center gap-2 text-base font-extrabold text-amber-50">
            <Settings className="h-4 w-4 text-amber-300" aria-hidden />
            {t('common.options')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('options.close')}
            className="wood-chip grid h-9 w-9 shrink-0 place-items-center rounded-lg active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 space-y-1.5 overflow-y-auto pr-1">
          <Row
            icon={<Languages className="h-4 w-4" />}
            title={t('options.language')}
            hint={t('options.languageHint')}
            control={<LanguageSwitch language={language} label={t('options.language')} />}
          />

          <Row
            icon={prefs.notifications ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
            title={t('options.notifications')}
            hint={t('options.notificationsHint')}
            control={<Switch checked={prefs.notifications} onChange={toggleNotifications} label={t('options.notifications')} />}
          />

          <Row
            icon={prefs.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            title={t('options.muteAll')}
            hint={t('options.muteAllHint')}
            control={<Switch checked={prefs.muted} onChange={(value) => update({ muted: value })} label={t('options.muteAllLabel')} />}
          >
            <Slider
              value={prefs.master}
              onChange={(value) => update({ master: value })}
              onCommit={() => playSound('cardSlide')}
              label={t('options.masterVolume')}
              disabled={prefs.muted}
            />
          </Row>

          <Row
            icon={<Music className="h-4 w-4" />}
            title={t('options.music')}
            control={<Switch checked={prefs.musicOn} onChange={(value) => update({ musicOn: value })} label={t('options.music')} />}
          >
            <Slider
              value={prefs.music}
              onChange={(value) => update({ music: value })}
              label={t('options.musicVolume')}
              disabled={prefs.muted || !prefs.musicOn}
            />
          </Row>

          <Row
            icon={<Zap className="h-4 w-4" />}
            title={t('options.effects')}
            hint={t('options.effectsHint')}
            control={<Switch checked={prefs.sfxOn} onChange={(value) => update({ sfxOn: value })} label={t('options.effectsLabel')} />}
          >
            <Slider
              value={prefs.sfx}
              onChange={(value) => update({ sfx: value })}
              onCommit={() => playSound('pairMatch')}
              label={t('options.effectsVolume')}
              disabled={prefs.muted || !prefs.sfxOn}
            />
          </Row>

          {/* Apariencia: una sola fila que abre la Tienda, donde vive el
              catálogo completo con vista previa. Antes había aquí 3
              selectores con compra integrada: el mismo catálogo en dos
              sitios. Un toque más para llegar, a cambio de una sola tienda. */}
          <Row
            icon={<ShoppingBag className="h-4 w-4" />}
            title={t('options.appearance')}
            hint={t('options.appearanceHint')}
            control={
              <button
                type="button"
                onClick={openStore}
                aria-label={t('options.openStoreLabel')}
                className="btn-wood flex min-h-[36px] shrink-0 touch-manipulation items-center gap-1 rounded-lg px-3 text-[13px] font-bold transition-transform active:scale-95"
              >
                {t('options.openStore')}
                <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
              </button>
            }
          />

          {/* Mando: conecta un mando por Bluetooth o USB y juega sin tocar
              la pantalla. El mapeo es el estándar (Xbox, PlayStation y
              genéricos): cruceta o stick para moverse, A para elegir, B
              para atrás, X/Y para la acción del turno, LB/RB para cambiar
              de zona y Start para el menú. */}
          <Row
            icon={<Gamepad2 className="h-4 w-4" />}
            title={t('options.gamepad')}
            hint={
              gamepadConnected
                ? t('options.gamepadConnected', { name: gamepadId ?? t('options.gamepadUnnamed') })
                : t('options.gamepadHint')
            }
          >
            <ul className="space-y-0.5 text-[11px] leading-relaxed text-amber-100/75">
              <li>
                <b className="text-amber-200">{t('options.gamepadHelpDpadKey')}</b> {t('options.gamepadHelpDpad')}
              </li>
              <li>
                <b className="text-amber-200">A:</b> {t('options.gamepadHelpA')}{' '}
                <b className="text-amber-200">· B:</b> {t('options.gamepadHelpB')}
              </li>
              <li>
                <b className="text-amber-200">X:</b> {t('options.gamepadHelpX')}{' '}
                <b className="text-amber-200">· Y:</b> {t('options.gamepadHelpY')}
              </li>
              <li>
                <b className="text-amber-200">LB / RB:</b> {t('options.gamepadHelpBumpers')}{' '}
                <b className="text-amber-200">· Start:</b> {t('options.gamepadHelpStart')}
              </li>
            </ul>
          </Row>

          {/* Progreso en la nube: restaurar en este teléfono el progreso
              guardado con el código de respaldo de otro teléfono. El código
              también vive aquí (antes solo estaba en Perfil). */}
          <section className="space-y-2 rounded-xl bg-black/25 p-3 ring-1 ring-amber-200/15" aria-label={t('options.cloudProgress')}>
            <h3 className="flex items-center gap-2 text-sm font-bold text-amber-50">
              <CloudDownload className="h-4 w-4 text-amber-300" aria-hidden />
              {t('options.cloudProgress')}
            </h3>
            <p className="text-xs leading-relaxed text-amber-100/70">
              {t('options.cloudProgressHint')}
            </p>
            <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-300">
              <KeyRound className="h-3.5 w-3.5" aria-hidden />
              {t('options.myBackupCode')}
            </p>
            <p className="text-xs leading-relaxed text-amber-100/70">
              {t('options.myBackupCodeHint')}
            </p>
            {recoveryCode ? (
              <>
                <p className="break-all rounded-lg bg-black/40 px-2.5 py-2 font-mono text-[12px] leading-relaxed tracking-wide text-amber-50 ring-1 ring-amber-200/15">
                  {recoveryCode}
                </p>
                <button
                  type="button"
                  onClick={copyCode}
                  className="btn-wood flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-bold transition-transform active:scale-95"
                >
                  {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
                  {copied ? t('options.copied') : t('options.copyCode')}
                </button>
              </>
            ) : (
              <p className="text-xs text-amber-100/70">{t('options.noCode')}</p>
            )}
            <p className="text-xs font-bold text-amber-100/70">
              {sync.hasConflict
                ? t('options.syncConflict', { date: formatSyncDate(sync.conflictAt) })
                : sync.lastSyncedAt
                  ? t('options.syncLast', { date: formatSyncDate(sync.lastSyncedAt) })
                  : t('options.noBackupYet')}
            </p>
            <button
              type="button"
              onClick={openRecovery}
              className="btn-gold flex min-h-[40px] w-full touch-manipulation items-center justify-center gap-2 rounded-lg px-3 text-sm font-extrabold transition-transform active:scale-[0.98]"
            >
              <CloudDownload className="h-4 w-4 shrink-0" aria-hidden />
              {t('options.recoverProgress')}
            </button>
          </section>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function formatSyncDate(timestamp: number | null): string {
  if (!timestamp) return '';
  return new Date(timestamp).toLocaleDateString(localeFor(), {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
