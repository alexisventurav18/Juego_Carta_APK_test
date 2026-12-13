import { useEffect, useState } from 'react';
import { Check, Coins, Copy, Gift, Loader2, Play, Plus, Star, Trophy, UserPlus, Users, X } from 'lucide-react';
import { GAMES } from '@/games';
import { avatarFromSeed } from '@/games/avatar';
import type { GameId } from '@/games/shared';
import { copyText } from '@/lib/clipboard';
import { claimPrize } from '@/lib/economy';
import { getPlayerId } from '@/lib/identity';
import {
  claimPrivateTournament,
  createPrivateTournament,
  joinPrivateTournament,
  privateTournaments,
  PRIVATE_TOURNAMENT_DURATIONS,
  tournamentClaim,
  tournamentInfo,
  type PrivateTournamentData,
  type TournamentData,
  type TournamentEntry,
} from '@/lib/rooms';
import { formatCountdown, TOURNAMENT_PRIZES } from '@/lib/tournament';
import { useGameSounds } from '@/hooks/useGameSounds';
import { useT } from '../i18n';
import { translateServerMessage } from '@/lib/functionsError';
import Avatar from './avatar/Avatar';

/**
 * Torneo del fin de semana: un modo, carrera de puntos (cada victoria suma
 * los puntos del modo), top 10, mi posición y el reclamo del premio del
 * podio. "Jugar torneo" entra al matchmaking de ese modo: cada partida que
 * juegue durante el torneo suma puntos.
 */
export default function TournamentModal({
  onClose,
  onPlayTournament,
}: {
  onClose: () => void;
  /** Lanza el matchmaking ("Jugar online") en el modo del torneo. */
  onPlayTournament: (game: GameId) => void;
}) {
  const t = useT();
  const [data, setData] = useState<TournamentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState<{ coins: number; place: number } | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  // Torneos privados con amigos: crear (modo + duración), unirse por código
  // y la tabla en vivo de cada uno, con su reclamo al cerrar.
  const [privates, setPrivates] = useState<PrivateTournamentData[]>([]);
  const [privatesLoading, setPrivatesLoading] = useState(true);
  const [privatesError, setPrivatesError] = useState<string | null>(null);
  const [createGame, setCreateGame] = useState<GameId>('casino');
  const [createDuration, setCreateDuration] = useState<number>(48);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [claimingPrivate, setClaimingPrivate] = useState<string | null>(null);
  const [claimedPrivate, setClaimedPrivate] = useState<Record<string, { coins: number; place: number }>>({});
  const [claimPrivateError, setClaimPrivateError] = useState<Record<string, string>>({});
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const { playSound } = useGameSounds();
  const myId = getPlayerId();

  useEffect(() => {
    let cancelled = false;
    void tournamentInfo()
      .then((info) => {
        if (!cancelled) setData(info);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? translateServerMessage(err.message) : t('social.tournamentLoadError'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    void privateTournaments()
      .then((list) => {
        if (!cancelled) setPrivates(list.tournaments);
      })
      .catch((err) => {
        if (!cancelled)
          setPrivatesError(err instanceof Error ? translateServerMessage(err.message) : t('social.privateLoadError'));
      })
      .finally(() => {
        if (!cancelled) setPrivatesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const reloadPrivates = () => {
    void privateTournaments()
      .then((list) => setPrivates(list.tournaments))
      .catch((err) => setPrivatesError(err instanceof Error ? translateServerMessage(err.message) : t('social.privateLoadError')));
  };

  const createPrivate = () => {
    if (creating) return;
    setCreating(true);
    setCreateError(null);
    void createPrivateTournament(createGame, createDuration)
      .then(() => {
        reloadPrivates();
      })
      .catch((err) => {
        setCreateError(err instanceof Error ? translateServerMessage(err.message) : t('social.createPrivateError'));
      })
      .finally(() => setCreating(false));
  };

  const joinPrivate = () => {
    if (joining || joinCode.trim().length === 0) return;
    setJoining(true);
    setJoinError(null);
    void joinPrivateTournament(joinCode.trim())
      .then(() => {
        setJoinCode('');
        reloadPrivates();
      })
      .catch((err) => {
        setJoinError(err instanceof Error ? translateServerMessage(err.message) : t('social.joinPrivateError'));
      })
      .finally(() => setJoining(false));
  };

  const claimPrivate = (tournament: PrivateTournamentData) => {
    if (claimingPrivate) return;
    setClaimingPrivate(tournament.id);
    setClaimPrivateError((prev) => ({ ...prev, [tournament.id]: '' }));
    void claimPrivateTournament(tournament.id)
      .then((result) => {
        const granted = claimPrize(`tournament:${tournament.id}`, result.coins);
        setClaimedPrivate((prev) => ({
          ...prev,
          [tournament.id]: { coins: granted > 0 ? granted : result.coins, place: result.place },
        }));
        if (granted > 0) playSound('coin');
        reloadPrivates();
      })
      .catch((err) => {
        setClaimPrivateError((prev) => ({
          ...prev,
          [tournament.id]: err instanceof Error ? translateServerMessage(err.message) : t('social.claimPrizeError'),
        }));
      })
      .finally(() => setClaimingPrivate(null));
  };

  const copyCode = (code: string) => {
    void copyText(code).then((ok) => {
      if (ok) {
        setCopiedCode(code);
        window.setTimeout(() => setCopiedCode((current) => (current === code ? null : current)), 2000);
      }
    });
  };

  // La cuenta atrás se mueve cada segundo mientras el modal está abierto.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const tournament = data?.tournament ?? null;
  // La sección de clasificación se muestra cuando hay torneo (data no nulo),
  // pero TypeScript no estrecha `data` a partir de `tournament`: se sacan
  // aquí sus campos con valores seguros.
  const entries = data?.entries ?? [];
  const me = data?.me ?? null;
  const myRank =
    data?.me?.rank ??
    (data && data.me ? data.entries.findIndex((entry) => entry.playerId === data.me?.playerId) + 1 || null : null);
  const canClaim = tournament?.status === 'ended' && myRank !== null && myRank >= 1 && myRank <= 3;

  const claim = () => {
    if (claiming || claimed || !tournament) return;
    setClaiming(true);
    setClaimError(null);
    void tournamentClaim()
      .then((result) => {
        // Las monedas solo se suman si el servidor confirmó el premio, y la
        // clave del torneo impide pagar dos veces la misma respuesta.
        const granted = claimPrize(`tournament:${tournament.id}`, result.coins);
        setClaimed({ coins: granted > 0 ? granted : result.coins, place: result.place });
        if (granted > 0) playSound('coin');
      })
      .catch((err) => {
        setClaimError(err instanceof Error ? translateServerMessage(err.message) : t('social.claimPrizeError'));
      })
      .finally(() => setClaiming(false));
  };

  const countdownTarget =
    tournament?.status === 'upcoming' ? tournament.startsAt : tournament?.endsAt;
  const countdownLabel =
    tournament?.status === 'upcoming'
      ? t('social.startsIn')
      : tournament?.status === 'active'
        ? t('social.endsIn')
        : t('social.ended');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3"
      role="dialog"
      aria-label={t('common.tournament')}
      onClick={onClose}
    >
      <div
        className="wood-panel flex max-h-full w-full max-w-2xl flex-col overflow-hidden p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex shrink-0 items-center justify-between gap-3">
          <h2 className="flex min-w-0 items-center gap-2 text-base font-extrabold text-amber-50">
            <Trophy className="h-5 w-5 shrink-0 text-amber-300" aria-hidden />
            <span className="truncate">{t('common.tournament')}</span>
            {tournament && (
              <span className="shrink-0 rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] font-extrabold text-amber-300 ring-1 ring-amber-300/50">
                {GAMES[tournament.game].name}
              </span>
            )}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('social.closeTournament')}
            className="wood-chip grid h-10 w-10 shrink-0 touch-manipulation place-items-center rounded-lg transition-transform active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading ? (
            <p className="flex items-center justify-center gap-2 py-8 text-sm font-bold text-amber-100/70">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {t('social.loadingTournament')}
            </p>
          ) : error ? (
            <p className="py-8 text-center text-sm font-bold text-rose-200" role="alert">
              {error}
            </p>
          ) : !tournament ? (
            <p className="py-8 text-center text-sm text-amber-100/70">
              {t('social.noTournamentNow')}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl bg-black/25 px-3 py-3 text-center ring-1 ring-amber-100/10">
                <p className="text-xs font-bold text-amber-100/70">{countdownLabel}</p>
                <p className="mt-0.5 font-mono text-xl font-extrabold tabular-nums text-amber-50">
                  {countdownTarget ? formatCountdown(countdownTarget - now) : '—'}
                </p>
                <p className="mt-1 text-xs leading-snug text-amber-100/70">
                  {t('social.tournamentHowItWorks', { game: GAMES[tournament.game].name })}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {TOURNAMENT_PRIZES.map((coins, index) => (
                  <span
                    key={coins}
                    className="flex items-center gap-1 rounded-full bg-amber-400/20 px-3 py-1.5 text-xs font-extrabold text-amber-300 ring-1 ring-amber-300/60"
                  >
                    <Trophy className="h-3.5 w-3.5" aria-hidden />
                    {t('social.podiumPrize', { place: index + 1, coins })}
                  </span>
                ))}
              </div>

              {claimed ? (
                <p className="rounded-xl bg-amber-400/15 px-3 py-2 text-center text-sm font-extrabold text-amber-300 ring-1 ring-amber-300/50" role="status">
                  {t('social.tournamentPlace', { place: claimed.place, coins: claimed.coins })}
                </p>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {tournament.status !== 'ended' && (
                    <button
                      type="button"
                      onClick={() => onPlayTournament(tournament.game)}
                      className="btn-gold flex touch-manipulation items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-extrabold transition-transform active:scale-95"
                    >
                      <Play className="h-4 w-4" aria-hidden />
                      {t('social.playTournament')}
                    </button>
                  )}
                  {canClaim && (
                    <button
                      type="button"
                      onClick={claim}
                      disabled={claiming}
                      className="btn-gold flex touch-manipulation items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-extrabold transition-transform active:scale-95 disabled:opacity-60"
                    >
                      <Gift className="h-4 w-4" aria-hidden />
                      {claiming ? t('social.claiming') : t('social.claimPrize')}
                    </button>
                  )}
                </div>
              )}
              {claimError && (
                <p className="rounded-xl bg-rose-700/40 px-3 py-2 text-center text-xs font-bold text-rose-100 ring-1 ring-rose-300/40" role="alert">
                  {claimError}
                </p>
              )}

              <section>
                <h3 className="mb-2 text-sm font-extrabold uppercase tracking-wide text-amber-50">
                  {t('social.standings')}
                </h3>
                {entries.length === 0 ? (
                  <p className="py-3 text-center text-sm text-amber-100/70">
                    {t('social.nobodyScoredYetFirst')}
                  </p>
                ) : (
                  <ol className="space-y-1.5">
                    {entries.map((entry, index) => (
                      <TournamentRow key={entry.playerId} entry={entry} rank={entry.rank ?? index + 1} isMe={entry.playerId === myId} />
                    ))}
                    {me && !entries.some((entry) => entry.playerId === me.playerId) && (
                      <li className="mt-2">
                        <p className="mb-1 text-center text-xs font-bold text-amber-100/60">
                          {myRank ? t('social.yourPlace', { rank: myRank }) : t('social.noPointsYet')}
                        </p>
                        <TournamentRow entry={me} rank={myRank ?? 0} isMe />
                      </li>
                    )}
                  </ol>
                )}
              </section>
            </div>
          )}

          {!loading && !error && (
            <section className="mt-5 border-t border-amber-100/15 pt-4">
              <h3 className="mb-1 flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide text-amber-50">
                <Users className="h-4 w-4 text-amber-300" aria-hidden />
                {t('social.privateTournaments')}
              </h3>
              <p className="mb-3 text-xs leading-snug text-amber-100/70">
                {t('social.privateHowItWorks')}
              </p>

              <div className="mb-3 rounded-xl bg-black/25 p-3 ring-1 ring-amber-100/10">
                <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-amber-100/70">
                  {t('social.createPrivateTournament')}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor="priv-game">
                    {t('social.tournamentMode')}
                  </label>
                  <select
                    id="priv-game"
                    value={createGame}
                    onChange={(e) => setCreateGame(e.target.value as GameId)}
                    className="min-w-0 flex-1 touch-manipulation rounded-lg bg-amber-950/60 px-2.5 py-2 text-sm font-bold text-amber-50 ring-1 ring-amber-100/20"
                  >
                    {(Object.keys(GAMES) as GameId[]).map((game) => (
                      <option key={game} value={game}>
                        {GAMES[game].name}
                      </option>
                    ))}
                  </select>
                  <label className="sr-only" htmlFor="priv-duration">
                    {t('social.tournamentDuration')}
                  </label>
                  <select
                    id="priv-duration"
                    value={createDuration}
                    onChange={(e) => setCreateDuration(Number(e.target.value))}
                    className="touch-manipulation rounded-lg bg-amber-950/60 px-2.5 py-2 text-sm font-bold text-amber-50 ring-1 ring-amber-100/20"
                  >
                    {PRIVATE_TOURNAMENT_DURATIONS.map((hours) => (
                      <option key={hours} value={hours}>
                        {hours} h
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={createPrivate}
                    disabled={creating}
                    className="btn-gold flex touch-manipulation items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-extrabold transition-transform active:scale-95 disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4" aria-hidden />
                    {creating ? t('social.creating') : t('social.create')}
                  </button>
                </div>
                {createError && (
                  <p className="mt-2 text-xs font-bold text-rose-200" role="alert">
                    {createError}
                  </p>
                )}
              </div>

              <div className="mb-3 rounded-xl bg-black/25 p-3 ring-1 ring-amber-100/10">
                <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-amber-100/70">
                  {t('social.joinWithCode')}
                </p>
                <div className="flex items-center gap-2">
                  <label className="sr-only" htmlFor="priv-code">
                    {t('social.privateTournamentCode')}
                  </label>
                  <input
                    id="priv-code"
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                    placeholder={t('social.codePlaceholder')}
                    autoCapitalize="characters"
                    autoComplete="off"
                    className="min-w-0 flex-1 touch-manipulation rounded-lg bg-amber-950/60 px-2.5 py-2 font-mono text-sm font-bold uppercase tracking-widest text-amber-50 ring-1 ring-amber-100/20 placeholder:text-amber-100/40"
                  />
                  <button
                    type="button"
                    onClick={joinPrivate}
                    disabled={joining || joinCode.trim().length < 6}
                    className="btn-gold flex shrink-0 touch-manipulation items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-extrabold transition-transform active:scale-95 disabled:opacity-60"
                  >
                    <UserPlus className="h-4 w-4" aria-hidden />
                    {joining ? t('social.joining') : t('social.join')}
                  </button>
                </div>
                {joinError && (
                  <p className="mt-2 text-xs font-bold text-rose-200" role="alert">
                    {joinError}
                  </p>
                )}
              </div>

              {privatesLoading ? (
                <p className="flex items-center justify-center gap-2 py-4 text-sm font-bold text-amber-100/70">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  {t('social.loadingYourTournaments')}
                </p>
              ) : privatesError ? (
                <p className="py-4 text-center text-sm font-bold text-rose-200" role="alert">
                  {privatesError}
                </p>
              ) : privates.length === 0 ? (
                <p className="py-3 text-center text-sm text-amber-100/70">
                  {t('social.noPrivateYet')}
                </p>
              ) : (
                <ul className="space-y-3">
                  {privates.map((priv) => (
                    <PrivateTournamentCard
                      key={priv.id}
                      tournament={priv}
                      myId={myId}
                      now={now}
                      copiedCode={copiedCode}
                      onCopyCode={copyCode}
                      onClaim={() => claimPrivate(priv)}
                      claiming={claimingPrivate === priv.id}
                      claimed={claimedPrivate[priv.id] ?? null}
                      claimError={claimPrivateError[priv.id] ?? null}
                    />
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function PrivateTournamentCard({
  tournament,
  myId,
  now,
  copiedCode,
  onCopyCode,
  onClaim,
  claiming,
  claimed,
  claimError,
}: {
  tournament: PrivateTournamentData;
  myId: string;
  now: number;
  copiedCode: string | null;
  onCopyCode: (code: string) => void;
  onClaim: () => void;
  claiming: boolean;
  claimed: { coins: number; place: number } | null;
  claimError: string | null;
}) {
  const t = useT();
  const myRank = tournament.me?.rank ?? null;
  return (
    <li className="rounded-xl bg-black/25 p-3 ring-1 ring-amber-100/10">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[11px] font-extrabold text-amber-300 ring-1 ring-amber-300/50">
          {GAMES[tournament.game].name}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-bold text-amber-100/70">
          {t('social.createdByPlayers', { name: tournament.creatorName, count: tournament.playerCount })}
        </span>
        <span className="shrink-0 font-mono text-xs font-extrabold tabular-nums text-amber-50">
          {tournament.status === 'active'
            ? `${t('social.endsIn')} ${formatCountdown(tournament.endsAt - now)}`
            : t('social.ended')}
        </span>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <span className="text-xs font-bold text-amber-100/70">{t('social.codeLabel')}</span>
        <span className="font-mono text-sm font-extrabold tracking-widest text-amber-50">{tournament.code}</span>
        <button
          type="button"
          onClick={() => onCopyCode(tournament.code)}
          className="wood-chip flex touch-manipulation items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-extrabold transition-transform active:scale-95"
        >
          {copiedCode === tournament.code ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden />
              {t('social.copied')}
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden />
              {t('social.copyCode')}
            </>
          )}
        </button>
      </div>

      {tournament.entries.length === 0 ? (
        <p className="py-2 text-center text-xs text-amber-100/70">
          {t('social.nobodyScoredYetPlay')}
        </p>
      ) : (
        <ol className="mt-2 space-y-1.5">
          {tournament.entries.map((entry, index) => (
            <TournamentRow
              key={entry.playerId}
              entry={entry}
              rank={entry.rank ?? index + 1}
              isMe={entry.playerId === myId}
            />
          ))}
          {tournament.me && !tournament.entries.some((entry) => entry.playerId === tournament.me?.playerId) && (
            <li className="mt-2">
              <p className="mb-1 text-center text-xs font-bold text-amber-100/60">
                {myRank ? t('social.yourPlace', { rank: myRank }) : t('social.noPointsYet')}
              </p>
              <TournamentRow entry={tournament.me} rank={myRank ?? 0} isMe />
            </li>
          )}
        </ol>
      )}

      {claimed ? (
        <p className="mt-2 rounded-xl bg-amber-400/15 px-3 py-2 text-center text-sm font-extrabold text-amber-300 ring-1 ring-amber-300/50" role="status">
          {t('social.tournamentPlace', { place: claimed.place, coins: claimed.coins })}
        </p>
      ) : tournament.claimed ? (
        <p className="mt-2 text-center text-xs font-bold text-amber-100/60">{t('social.alreadyClaimedPrivate')}</p>
      ) : tournament.canClaim ? (
        <div className="mt-2 flex justify-center">
          <button
            type="button"
            onClick={onClaim}
            disabled={claiming}
            className="btn-gold flex touch-manipulation items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-extrabold transition-transform active:scale-95 disabled:opacity-60"
          >
            <Gift className="h-4 w-4" aria-hidden />
            {claiming ? t('social.claiming') : t('social.claimPrize')}
          </button>
        </div>
      ) : null}
      {claimError && (
        <p className="mt-2 rounded-xl bg-rose-700/40 px-3 py-2 text-center text-xs font-bold text-rose-100 ring-1 ring-rose-300/40" role="alert">
          {claimError}
        </p>
      )}
    </li>
  );
}

function TournamentRow({ entry, rank, isMe }: { entry: TournamentEntry; rank: number; isMe: boolean }) {
  const t = useT();
  return (
    <li
      className={`flex items-center gap-2 rounded-xl px-2.5 py-2 ring-1 ${
        isMe ? 'bg-amber-400/15 ring-amber-300/60' : 'bg-black/25 ring-amber-100/10'
      }`}
    >
      <span className={`w-8 shrink-0 text-center text-sm font-extrabold ${rank <= 3 ? 'text-amber-300' : 'text-amber-100/70'}`}>
        {rank > 0 ? `#${rank}` : '—'}
      </span>
      {entry.photoUrl || entry.avatar ? (
        <Avatar code={entry.avatar ?? avatarFromSeed(entry.playerId)} photoUrl={entry.photoUrl} className="h-8 w-8 shrink-0 border border-amber-900/70" />
      ) : (
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-amber-400/20 text-sm font-extrabold text-amber-300">
          {(entry.name || '?').charAt(0).toUpperCase()}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-sm font-extrabold text-amber-50">{entry.name}</span>
          {entry.level !== undefined && (
            <span className="flex shrink-0 items-center gap-0.5 text-[11px] font-extrabold text-sky-300">
              <Star className="h-3 w-3 fill-sky-300" aria-hidden />
              {entry.level}
            </span>
          )}
          {isMe && (
            <span className="shrink-0 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-950">
              {t('common.you')}
            </span>
          )}
        </span>
        <span className="block text-[11px] font-bold text-amber-100/60">
          {t('social.record', { wins: entry.wins, matches: entry.matches })}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-sm font-extrabold text-amber-300">
        <Coins className="h-3.5 w-3.5" aria-hidden />
        {entry.points}
      </span>
    </li>
  );
}
