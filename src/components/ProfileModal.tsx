import { useEffect, useState } from 'react';
import { BarChart3, Coins, Flame, KeyRound, Pencil, Star, Trophy, X } from 'lucide-react';
import { GAMES } from '@/games';
import type { GameId } from '@/games/shared';
import { refreshAccountPhoto } from '@/lib/account';
import type { EconomyState } from '@/lib/economy';
import { levelFromXp, MAX_LEVEL } from '@/lib/experience';
import { getAccountPhotoUrl, getShowPhotoToOthers, setShowPhotoToOthers } from '@/lib/identity';
import { getSyncStatus } from '@/lib/progress';
import { localeFor, useT } from '../i18n';
import AccountSection from './AccountSection';
import Avatar from './avatar/Avatar';

const GAME_ORDER: GameId[] = ['casino', 'tresydos', 'cagao', 'robaito'];

/** Interruptor accesible con el aspecto de madera y dorado del resto de la app (ver OptionsModal). */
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

interface ProfileModalProps {
  economy: EconomyState;
  avatar: string;
  name: string;
  onClose: () => void;
  onEditAvatar: () => void;
  /** Abre Opciones (donde vive el código de respaldo): cierra el Perfil. */
  onOpenOptions: () => void;
}

export default function ProfileModal({ economy, avatar, name, onClose, onEditAvatar, onOpenOptions }: ProfileModalProps) {
  const t = useT();
  const winRate = economy.gamesPlayed > 0 ? Math.round((economy.wins / economy.gamesPlayed) * 100) : null;
  const maxWins = Math.max(1, ...GAME_ORDER.map((game) => economy.winsByGame[game]));
  const level = levelFromXp(economy.xp);
  const isMaxLevel = level.level >= MAX_LEVEL;
  const sync = getSyncStatus();
  // Foto de la cuenta vinculada (Google/Facebook): se refresca desde la
  // sesión al abrir el perfil; sin cuenta vinculada no hay foto y el
  // avatar SVG sigue siendo la foto de perfil.
  const [photoUrl, setPhotoUrl] = useState<string | null>(() => getAccountPhotoUrl());
  // Mostrar mi foto a los demás jugadores: OFF por defecto (en salas
  // públicas la verían desconocidos). Solo se ofrece si hay foto.
  const [showPhoto, setShowPhoto] = useState<boolean>(() => getShowPhotoToOthers());
  useEffect(() => {
    let cancelled = false;
    void refreshAccountPhoto().then((photo) => {
      if (!cancelled) setPhotoUrl(photo);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleShowPhoto = (value: boolean) => {
    setShowPhoto(value);
    setShowPhotoToOthers(value);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex overflow-y-auto bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-label={t('profile.myProfile')}
    >
      <div className="profile-panel wood-panel relative m-auto w-full max-w-sm space-y-5 p-5">
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="wood-chip absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg transition-transform active:scale-95"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="profile-header flex items-center gap-3">
          <Avatar code={avatar} photoUrl={photoUrl ?? undefined} className="profile-avatar h-16 w-16 border-2 border-amber-900/70" />
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-lg font-extrabold text-amber-50">
              <BarChart3 className="h-5 w-5 shrink-0 text-amber-300" aria-hidden />
              <span className="truncate">{name.trim() || t('common.player')}</span>
            </p>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-amber-300">
              <Coins className="h-4 w-4" aria-hidden />
              {economy.coins} {t('common.coins')}
            </p>
          </div>
          <button
            type="button"
            onClick={onEditAvatar}
            className="btn-wood ml-auto flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-bold transition-transform active:scale-95"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden />
            {t('profile.avatar')}
          </button>
        </div>

        {photoUrl && (
          <div className="profile-photo flex items-center gap-3 rounded-xl bg-black/25 px-3 py-3 ring-1 ring-amber-200/15">
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-sm font-bold text-amber-50">{t('profile.showPhoto')}</p>
              <p className="text-[11px] text-amber-100/65">{t('profile.showPhotoHint')}</p>
            </div>
            <Switch checked={showPhoto} onChange={toggleShowPhoto} label={t('profile.showPhoto')} />
          </div>
        )}

        <div className="profile-level space-y-2 rounded-xl bg-black/25 px-3 py-3 ring-1 ring-amber-200/15">
          <p className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-base font-extrabold text-amber-50">
              <Star className="h-4 w-4 fill-amber-300 text-amber-300" aria-hidden />
              {t('common.level')} {level.level}
            </span>
            <span className="text-sm font-extrabold text-sky-300">
              {isMaxLevel ? `${economy.xp} XP` : `${level.xpIntoLevel} / ${level.xpNeeded} XP`}
            </span>
          </p>
          <div className="h-3 overflow-hidden rounded-full bg-black/35 ring-1 ring-amber-200/15">
            <div
              className={`h-full rounded-full ${
                isMaxLevel ? 'bg-gradient-to-r from-amber-500 to-amber-300' : 'bg-gradient-to-r from-[#7FB5D5] to-[#0EA5B7]'
              }`}
              style={{ width: `${isMaxLevel ? 100 : (level.xpIntoLevel / level.xpNeeded) * 100}%` }}
            />
          </div>
          <p className="text-xs font-bold text-amber-100/70">
            {isMaxLevel
              ? t('profile.maxLevel')
              : t('profile.xpToNextLevel', { xp: level.xpNeeded - level.xpIntoLevel, level: level.level + 1 })}
          </p>
        </div>

        <div className="profile-stats grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl bg-black/25 px-2 py-3 ring-1 ring-amber-200/15">
            <p className="flex items-center justify-center gap-1 text-xl font-extrabold text-amber-50">
              <Trophy className="h-4 w-4 text-amber-300" aria-hidden />
              {economy.wins}
            </p>
            <p className="mt-0.5 text-xs text-amber-100/70">{t('profile.wins')}</p>
          </div>
          <div className="rounded-xl bg-black/25 px-2 py-3 ring-1 ring-amber-200/15">
            <p className="text-xl font-extrabold text-amber-50">
              {winRate === null ? '—' : `${winRate}%`}
            </p>
            <p className="mt-0.5 text-xs text-amber-100/70">
              {economy.gamesPlayed} {t(economy.gamesPlayed === 1 ? 'profile.match' : 'profile.matches')}
            </p>
          </div>
          <div className="rounded-xl bg-black/25 px-2 py-3 ring-1 ring-amber-200/15">
            <p className="flex items-center justify-center gap-1 text-xl font-extrabold text-amber-50">
              <Flame className="h-4 w-4 text-orange-400" aria-hidden />
              {economy.streak}
            </p>
            <p className="mt-0.5 text-xs text-amber-100/70">{t('profile.streakBest', { best: economy.bestStreak })}</p>
          </div>
        </div>

        <div className="profile-modes space-y-2.5">
          <p className="text-sm font-extrabold text-amber-300">{t('profile.winsByGame')}</p>
          {GAME_ORDER.map((game) => {
            const wins = economy.winsByGame[game];
            return (
              <div key={game} className="flex items-center gap-2">
                <span className="w-24 shrink-0 truncate text-sm font-bold text-amber-50">{GAMES[game].name}</span>
                <div className="h-3 min-w-0 flex-1 overflow-hidden rounded-full bg-black/35 ring-1 ring-amber-200/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-[width] duration-500"
                    style={{ width: `${Math.max(wins > 0 ? 6 : 0, (wins / maxWins) * 100)}%` }}
                  />
                </div>
                <span className="w-8 shrink-0 text-right text-sm font-extrabold text-amber-300">{wins}</span>
              </div>
            );
          })}
          {economy.gamesPlayed === 0 && (
            <p className="text-sm text-amber-100/70">{t('profile.noMatchesYet')}</p>
          )}
        </div>

        {/* El código de respaldo vive en Opciones → Progreso en la nube:
            aquí queda solo el enlace, para no mostrar el secreto en dos
            sitios. El estado del último respaldo sí se ve aquí. */}
        <div className="profile-backup space-y-2 rounded-xl bg-black/25 px-3 py-3 ring-1 ring-amber-200/15">
          <p className="flex items-center gap-1.5 text-sm font-extrabold text-amber-300">
            <KeyRound className="h-4 w-4" aria-hidden />
            {t('profile.backupCode')}
          </p>
          <p className="text-xs leading-relaxed text-amber-100/70">{t('profile.backupCodeHint')}</p>
          <button
            type="button"
            onClick={onOpenOptions}
            className="btn-wood flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-bold transition-transform active:scale-95"
          >
            {t('profile.viewInOptions')}
          </button>
          <p className="text-xs font-bold text-amber-100/70">
            {sync.hasConflict
              ? t('profile.syncConflict', { date: formatSyncDate(sync.conflictAt) })
              : sync.lastSyncedAt
                ? t('profile.lastBackup', { date: formatSyncDate(sync.lastSyncedAt) })
                : t('profile.noBackupYet')}
          </p>
        </div>

        {/* Cuenta real (Google/Facebook/correo): opcional, nunca obligatoria.
            El código de respaldo de arriba sigue existiendo como alternativa. */}
        <AccountSection />
      </div>
    </div>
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
