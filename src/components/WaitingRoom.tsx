import { useEffect, useState } from 'react';
import { Check, Copy, Play, Share2, Users, X } from 'lucide-react';
import { canStartGame, GAMES } from '@/games';
import { QUICKPLAY_WAIT_MS } from '@/games/roomService';
import type { GameId, Player } from '@/games/shared';
import { createRoomInviteUrl } from '@/lib/invitation';
import type { RoomRow } from '@/lib/rooms';
import Avatar from './avatar/Avatar';
import MatchmakingAnimation from './MatchmakingAnimation';
import { resolveAvatarCode } from './avatar/resolve';
import { GAME_ENVIRONMENTS } from '@/lib/visualPrefs';
import { t as translate, useT, type TranslationKey } from '../i18n';

// La descripción y el nº de jugadores vienen de la lógica compartida (games/index.ts, en español):
// se mapean aquí por modo, igual que en GameCards, para mostrarlos en el idioma elegido.
const TAGLINE_KEY: Record<GameId, TranslationKey> = {
  casino: 'casino.taglineCasino',
  tresydos: 'casino.taglineTresYDos',
  cagao: 'casino.taglineCagao',
  robaito: 'casino.taglineRobaito',
};
const PLAYER_COUNT_KEY: Record<GameId, TranslationKey> = {
  casino: 'casino.playersCasino',
  tresydos: 'casino.players2to4',
  cagao: 'casino.players2to6',
  robaito: 'casino.players2to4',
};

interface WaitingRoomProps {
  room: RoomRow;
  myId: string;
  busy: boolean;
  onStart: () => void;
  /** Sala de matchmaking: sin código para compartir, con cuenta atrás y salida. */
  matchmaking?: boolean;
  onLeave?: () => void;
}

export default function WaitingRoom({ room, myId, busy, onStart, matchmaking = false, onLeave }: WaitingRoomProps) {
  const t = useT();
  const isHost = room.players[0]?.id === myId;
  const info = GAMES[room.game];
  const env = GAME_ENVIRONMENTS[room.game];
  const canStart = canStartGame(room.game, room.players.length);
  const slots = Math.max(info.maxPlayers - room.players.length, 0);
  const [copied, setCopied] = useState(false);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  // Cuenta atrás de la espera: cuando llega a cero el servidor completa con bots y arranca.
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.ceil((room.createdAt + QUICKPLAY_WAIT_MS - Date.now()) / 1000)),
  );
  useEffect(() => {
    if (!matchmaking) return undefined;
    setSecondsLeft(Math.max(0, Math.ceil((room.createdAt + QUICKPLAY_WAIT_MS - Date.now()) / 1000)));
    const timer = window.setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((room.createdAt + QUICKPLAY_WAIT_MS - Date.now()) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [matchmaking, room.createdAt]);
  const inviteUrl = createRoomInviteUrl(room.code, import.meta.env.VITE_APP_URL, window.location.href);
  // Las salas de 4 o más jugadores muestran la lista en dos columnas para ahorrar altura en móvil.
  const twoColumns = info.maxPlayers >= 4;

  const copyCode = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(room.code);
      } else {
        const input = document.createElement('textarea');
        input.value = room.code;
        input.setAttribute('readonly', '');
        input.style.position = 'fixed';
        input.style.opacity = '0';
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        input.remove();
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const shareInvite = async () => {
    const text = inviteUrl
      ? t('room.shareTextWithUrl', { game: info.name, code: room.code })
      : t('room.shareTextNoUrl', { game: info.name, code: room.code });
    try {
      if (navigator.share) {
        await navigator.share({
          title: t('room.shareTitle', { game: info.name }),
          text,
          ...(inviteUrl ? { url: inviteUrl } : {}),
        });
        setShareMessage(inviteUrl ? t('room.inviteShared') : t('room.codeSharedNoUrl'));
      } else {
        await copyText(inviteUrl ? `${text}\n${inviteUrl}` : text);
        setShareMessage(inviteUrl ? t('room.linkAndCodeCopied') : t('room.codeCopiedNoUrl'));
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setShareMessage(t('room.shareFailed'));
    }
    window.setTimeout(() => setShareMessage(null), 3000);
  };

  return (
    <div className="room-waiting-grid mx-auto grid w-full max-w-3xl gap-2 min-[600px]:grid-cols-[1fr_1.2fr] sm:gap-5">
      {/* Banda del modo: el color del juego que se va a jugar tiñe la sala. */}
      <div
        aria-hidden
        className="room-waiting-mode-banner flex flex-col items-center justify-center rounded-xl px-3 py-1 text-center ring-1 ring-white/20 min-[600px]:col-span-2"
        style={{
          background: `linear-gradient(90deg, ${env.accent}66, ${env.accent}26 55%, ${env.accent}66)`,
          boxShadow: `0 0 24px ${env.accent}55`,
        }}
      >
        <p className="room-waiting-mode-name text-xs font-extrabold leading-tight tracking-wide text-white sm:text-sm">{info.name}</p>
        <p className="room-waiting-mode-tagline text-[11px] leading-tight text-white/85 sm:text-xs">{t(TAGLINE_KEY[room.game])}</p>
      </div>
      {matchmaking ? (
        <div className="room-waiting-info flex flex-col items-center gap-2 self-start wood-panel p-3 sm:gap-4 sm:p-5">
          <MatchmakingAnimation playersFound={room.players.length} maxPlayers={info.maxPlayers} secondsLeft={secondsLeft} />
          <div className="space-y-1 text-center">
            <p className="text-xs font-bold text-amber-200 sm:text-sm">{t('room.searchingPlayers')}</p>
            <p className="room-waiting-matchmaking-note text-xs text-amber-100/85 sm:text-sm">
              {secondsLeft > 0
                ? t('room.matchmakingBotsNote')
                : t('room.fillingWithBots')}
            </p>
          </div>
          <p className="font-mono text-[clamp(1.5rem,8vw,2.25rem)] font-semibold tracking-[0.2em] text-amber-300">
            0:{String(secondsLeft).padStart(2, '0')}
          </p>
          {onLeave && (
            <button
              type="button"
              onClick={onLeave}
              disabled={busy}
              className="btn-wood inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition-transform active:scale-95 sm:min-h-[44px] sm:gap-2 sm:px-3 sm:py-2 sm:text-sm"
            >
              <X className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              {t('room.cancelSearch')}
            </button>
          )}
        </div>
      ) : (
        <div className="room-waiting-info flex flex-col gap-2 self-start wood-panel p-3 sm:gap-4 sm:p-5">
          <div className="space-y-1">
            <p className="text-xs font-bold text-amber-200 sm:text-sm">{t('room.roomOfGame', { game: info.name })}</p>
            <p className="text-xs text-amber-100/85 sm:text-sm">{t('room.shareCodeHint')}</p>
          </div>
        <div className="room-waiting-code space-y-2">
          <p className="font-mono text-[clamp(1.5rem,8vw,2.25rem)] font-semibold tracking-[0.2em] text-amber-300 sm:tracking-[0.3em]">{room.code}</p>
          <button
            type="button"
            onClick={copyCode}
            className="btn-wood inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold transition-transform active:scale-95 sm:min-h-[44px] sm:gap-2 sm:px-3 sm:py-2 sm:text-sm"
          >
            {copied ? <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <Copy className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
            {copied ? t('room.codeCopied') : t('room.copyCode')}
          </button>
          <button
            type="button"
            onClick={() => void shareInvite()}
            className="btn-gold inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-extrabold transition-transform active:scale-95 sm:min-h-[44px] sm:gap-2 sm:px-3 sm:py-2 sm:text-sm"
          >
            <Share2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            {t('room.shareInvite')}
          </button>
          {/* El hueco del mensaje siempre está reservado: si aparece solo al compartir, la sala se mueve. */}
          <p role="status" className="min-h-8 text-xs text-amber-200">{shareMessage ?? '\u00A0'}</p>
        </div>
        </div>
      )}

      <div className="room-waiting-player-panel wood-panel space-y-2 p-3 sm:space-y-4 sm:p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-amber-50 sm:text-lg">{t('room.players')}</h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-amber-100/70 sm:text-sm">
            <Users className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            {t('room.playersOfMax', { count: room.players.length, max: info.maxPlayers })}
          </span>
        </div>

        <ul className={`room-waiting-player-list grid gap-1 ${twoColumns ? 'grid-cols-2' : ''}`}>
          {room.players.map((player, index) => (
            <PlayerRow key={player.id} player={player} index={index} isMe={player.id === myId} compact={twoColumns} />
          ))}
          {Array.from({ length: slots }, (_, i) => (
            <li
              key={`empty-${i}`}
              className="room-waiting-empty-slot flex min-h-9 items-center rounded-xl border border-dashed border-amber-200/30 px-3 py-1.5 text-sm text-amber-100/50 sm:min-h-[44px]"
            >
              {t('room.waitingPlayer')}
            </li>
          ))}
        </ul>

        <p className="text-[11px] leading-tight text-amber-100/70 sm:text-sm">
          {canStart
            ? t('room.enoughPlayers')
            : t('room.playersNeeded', { label: t(PLAYER_COUNT_KEY[room.game]).toLowerCase() })}
        </p>

        {isHost ? (
          <button
            type="button"
            onClick={onStart}
            disabled={!canStart || busy}
            className="room-waiting-start btn-gold flex min-h-10 w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-extrabold transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-[44px] sm:px-4 sm:py-3 sm:text-sm"
          >
            <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            {busy ? t('room.dealing') : t('room.startMatch')}
          </button>
        ) : (
          <p className="room-waiting-start-message rounded-xl bg-black/30 px-3 py-2 text-center text-xs text-amber-100/80 sm:px-4 sm:py-3 sm:text-sm">
            {t('room.waitingHostStart', { name: room.players[0]?.name ?? '' })}
          </p>
        )}
      </div>
    </div>
  );
}

async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const input = document.createElement('textarea');
  input.value = text;
  input.setAttribute('readonly', '');
  input.style.position = 'fixed';
  input.style.opacity = '0';
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand('copy');
  input.remove();
  if (!copied) throw new Error(translate('room.copyInviteFailed'));
}

function PlayerRow({ player, index, isMe, compact }: { player: Player; index: number; isMe: boolean; compact: boolean }) {
  const t = useT();
  return (
    <li className="room-waiting-player-row flex min-h-9 min-w-0 items-center gap-1.5 rounded-lg bg-black/25 px-2 py-1 ring-1 ring-amber-200/15 sm:min-h-[44px] sm:gap-2.5 sm:rounded-xl sm:px-3 sm:py-1.5">
      <Avatar code={resolveAvatarCode(player, isMe)} photoUrl={player.photoUrl} className="h-7 w-7 shrink-0 border-2 border-amber-900/70 sm:h-8 sm:w-8" />
      <span className="min-w-0 flex-1 truncate text-xs font-bold text-amber-50 sm:text-sm">{player.name}</span>
      {index === 0 && !compact && <span className="shrink-0 rounded-md bg-amber-400/20 px-1 py-0.5 text-[9px] font-bold text-amber-200 sm:px-1.5 sm:text-[10px]">{t('room.host')}</span>}
      {isMe && <span className="shrink-0 text-[10px] font-bold text-lime-400 sm:text-xs">{t('common.you')}</span>}
    </li>
  );
}
