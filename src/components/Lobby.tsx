import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import { BookOpen, Bot, Coins, DoorOpen, Flame, Gift, Globe, GraduationCap, Maximize2, Medal, Minimize2, Pencil, RefreshCw, Settings, Spade, Star, Target, Trophy, Users, VolumeX, X, Zap } from 'lucide-react';
import { GAMES } from '@/games';
import type { GameId, Player } from '@/games/shared';
import { TARGET_WINS } from '@/games/tresYDos';
import { createRoom, friendsList, joinRoom, leaveRoom, quickplayRoom, tournamentInfo, type TournamentData } from '@/lib/rooms';
import { getAccountPhotoUrl, getMyAvatar, getPlayerId, getStoredName, hasChosenAvatar, resetPlayerIdentity, storeAvatar, storeName } from '@/lib/identity';
import { refreshAccountPhoto } from '@/lib/account';
import { isDailyAvailableNow, useEconomy } from '@/lib/economy';
import { levelFromXp, MAX_LEVEL } from '@/lib/experience';
import { ACHIEVEMENTS, unclaimedAchievementRewards } from '@/lib/achievements';
import { unclaimedCompleted } from '@/lib/missions';
import { useFullscreen } from '@/lib/platform';
import { useMuted } from '@/lib/soundPrefs';
import { formatCountdown } from '@/lib/tournament';
import { useGameSounds } from '@/hooks/useGameSounds';
import Avatar from './avatar/Avatar';
import AvatarEditor from './avatar/AvatarEditor';
import ErrorBoundary from './ErrorBoundary';
import { useOptions } from './options/OptionsProvider';
import Tutorial from './tutorial/Tutorial';
import Store, { OPEN_STORE_EVENT } from './Store';
import MissionsAchievementsModal, { type ProgressTab } from './MissionsAchievementsModal';
import DailyWheel from './DailyWheel';
import ProfileModal from './ProfileModal';
import RecoveryModal, { OPEN_RECOVERY_EVENT } from './RecoveryModal';
import RankingModal from './RankingModal';
import FriendsModal from './FriendsModal';
import TournamentModal from './TournamentModal';
import TournamentTicker from './TournamentTicker';
import { WoodFrame } from './cagao/CardAssets';
import GamepadStatus from './GamepadStatus';
import GameCards from './GameCards';
import type { OfflineSetup } from './OfflineBotGame';
import { useT, type TranslationKey } from '../i18n';
import { translateServerMessage } from '@/lib/functionsError';

interface LobbyProps {
  initialJoinCode?: string;
  onEnter: (roomId: string) => void;
  onStartOffline: (setup: OfflineSetup) => void;
}

const GAME_ORDER: GameId[] = ['casino', 'tresydos', 'cagao', 'robaito'];

// Las reglas vienen de la lógica compartida (games/index.ts, en español, también
// la usa el servidor): se mapean aquí por modo e índice para mostrarlas en el
// idioma elegido sin tocar esa lógica. El orden de cada lista es el de
// quickRules/rules de su modo; si algún día no coinciden en longitud, se pinta
// el texto original (ver translatedRules).
const QUICK_RULE_KEYS: Record<GameId, TranslationKey[]> = {
  casino: [
    'menu.quickRulesCasino1',
    'menu.quickRulesCasino2',
    'menu.quickRulesCasino3',
    'menu.quickRulesCasino4',
  ],
  tresydos: [
    'menu.quickRulesTresYDos1',
    'menu.quickRulesTresYDos2',
    'menu.quickRulesTresYDos3',
    'menu.quickRulesTresYDos4',
  ],
  cagao: [
    'menu.quickRulesCagao1',
    'menu.quickRulesCagao2',
    'menu.quickRulesCagao3',
    'menu.quickRulesCagao4',
  ],
  robaito: [
    'menu.quickRulesRobaito1',
    'menu.quickRulesRobaito2',
    'menu.quickRulesRobaito3',
    'menu.quickRulesRobaito4',
  ],
};
const RULE_KEYS: Record<GameId, TranslationKey[]> = {
  casino: [
    'menu.rulesCasino1',
    'menu.rulesCasino2',
    'menu.rulesCasino3',
    'menu.rulesCasino4',
    'menu.rulesCasino5',
    'menu.rulesCasino6',
    'menu.rulesCasino7',
    'menu.rulesCasino8',
    'menu.rulesCasino9',
    'menu.rulesCasino10',
    'menu.rulesCasino11',
    'menu.rulesCasino12',
    'menu.rulesCasino13',
    'menu.rulesCasino14',
  ],
  tresydos: [
    'menu.rulesTresYDos1',
    'menu.rulesTresYDos2',
    'menu.rulesTresYDos3',
    'menu.rulesTresYDos4',
    'menu.rulesTresYDos5',
    'menu.rulesTresYDos6',
    'menu.rulesTresYDos7',
  ],
  cagao: [
    'menu.rulesCagao1',
    'menu.rulesCagao2',
    'menu.rulesCagao3',
    'menu.rulesCagao4',
    'menu.rulesCagao5',
    'menu.rulesCagao6',
    'menu.rulesCagao7',
  ],
  robaito: [
    'menu.rulesRobaito1',
    'menu.rulesRobaito2',
    'menu.rulesRobaito3',
    'menu.rulesRobaito4',
    'menu.rulesRobaito5',
    'menu.rulesRobaito6',
    'menu.rulesRobaito7',
    'menu.rulesRobaito8',
    'menu.rulesRobaito9',
  ],
};

/** Reglas traducidas de un modo; si las claves no cuadran con las reglas, el texto original. */
function translatedRules(
  rules: string[],
  keys: TranslationKey[],
  t: ReturnType<typeof useT>,
): string[] {
  if (keys.length !== rules.length) return rules;
  return keys.map((key) => t(key, { wins: TARGET_WINS }));
}

/** Medidas del marco del menú: más finas que las de la mesa para dejar sitio a las tarjetas. */
const FRAME_VARS = {
  '--frame': 'clamp(8px, 2.2dvh, 18px)',
  '--corner': 'clamp(22px, 6dvh, 44px)',
  '--medal': 'clamp(20px, 5dvh, 38px)',
} as CSSProperties;

/** Cantidad de bots que se pueden elegir: solo las mesas que el juego permite (el Casino, 2 o 4 jugadores). */
function botOptions(game: GameId): number[] {
  return GAMES[game].playerCounts.map((count) => count - 1);
}

function botCaption(game: GameId, bots: number, t: ReturnType<typeof useT>): string {
  // Corto y en una línea: la leyenda larga de Casino (dos líneas) hacía
  // crecer la fila de configuración y encogía las tarjetas de modo, que son
  // flex-1 y toman lo que sobra en vertical.
  if (game === 'casino') return bots === 3 ? t('menu.botCaptionTeams') : t('menu.botCaptionOneOnOne');
  return t('menu.botCaptionPlayers', { count: bots + 1 });
}

/** Última partida sin conexión: el botón "Jugar rápido" la repite sin configurar nada. */
const LAST_OFFLINE_KEY = 'cartas-dominicanas:last-offline';

interface LastOffline {
  game: GameId;
  playerCount: number;
}

function readLastOffline(): LastOffline | null {
  try {
    const raw = localStorage.getItem(LAST_OFFLINE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastOffline>;
    if (parsed.game && parsed.playerCount && GAMES[parsed.game]) {
      return { game: parsed.game, playerCount: parsed.playerCount };
    }
  } catch {
    // Sin almacenamiento: no hay última partida, se juega con los valores por defecto.
  }
  return null;
}

function storeLastOffline(setup: LastOffline): void {
  try {
    localStorage.setItem(LAST_OFFLINE_KEY, JSON.stringify(setup));
  } catch {
    // Sin almacenamiento: la partida arranca igual, solo no se recuerda.
  }
}

const BTN = 'flex min-h-[clamp(36px,10dvh,46px)] touch-manipulation items-center justify-center gap-1.5 rounded-lg px-[clamp(8px,1.6dvw,18px)] text-[clamp(13px,2.8dvh,14px)] transition-transform active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60';
const ICON_BTN = 'wood-chip grid h-[clamp(32px,9dvh,40px)] w-[clamp(32px,9dvh,40px)] shrink-0 touch-manipulation place-items-center rounded-lg transition-transform active:scale-95';

export default function Lobby({ initialJoinCode, onEnter, onStartOffline }: LobbyProps) {
  const t = useT();
  const [name, setName] = useState(getStoredName);
  // La última partida sin conexión: el lobby abre en ese juego y "Jugar rápido" la repite.
  const [lastOffline, setLastOffline] = useState<LastOffline | null>(readLastOffline);
  const [game, setGame] = useState<GameId>(() => readLastOffline()?.game ?? 'casino');
  const [code, setCode] = useState(initialJoinCode ?? '');
  const [panel, setPanel] = useState<'rules' | 'join' | null>(initialJoinCode ? 'join' : null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(false);
  // Misiones y Logros comparten un solo modal con dos pestañas: qué pestaña
  // abre (null = cerrado). Cada botón del encabezado abre su apartado.
  const [progressTab, setProgressTab] = useState<ProgressTab | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [rankingOpen, setRankingOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [tournamentOpen, setTournamentOpen] = useState(false);
  /** Solicitudes e invitaciones pendientes: insignia del botón Amigos. */
  const [friendsBadge, setFriendsBadge] = useState(0);
  /** Torneo del momento, si lo hay: alimenta la tarjeta del menú. */
  const [tournamentSummary, setTournamentSummary] = useState<TournamentData | null>(null);
  /** Reloj de la tarjeta del torneo: se actualiza cada 30 s. */
  const [now, setNow] = useState(() => Date.now());
  // Rueda diaria: se abre sola la primera vez que se entra cada día; si se
  // cierra sin girar, queda el botón del regalo hasta reclamarla.
  const [dailyWheelOpen, setDailyWheelOpen] = useState(isDailyAvailableNow);
  const economy = useEconomy();
  const level = levelFromXp(economy.xp);
  const dailyAvailable = isDailyAvailableNow() && !dailyWheelOpen;
  const missionsReady = unclaimedCompleted(economy.missions);
  // Logros: cuántos hay por reclamar y cuántos se desbloquearon (3/12).
  const achievementsReady = unclaimedAchievementRewards(economy.achievements).count;
  const achievementsUnlocked = economy.achievements.unlocked.length;
  const streakDays = economy.dailyStreak.days;
  const [avatar, setAvatar] = useState(getMyAvatar);
  const [avatarChosen, setAvatarChosen] = useState(hasChosenAvatar);
  // Foto de la cuenta vinculada (Google/Facebook), si la hay: se refresca
  // desde la sesión al entrar al menú (ver refreshAccountPhoto).
  const [photoUrl, setPhotoUrl] = useState<string | null>(() => getAccountPhotoUrl());
  const [busy, setBusy] = useState<'create' | 'join' | 'quickplay' | null>(null);
  // Marca de la búsqueda en curso: si cambia, la búsqueda se canceló y su
  // resultado (llegue tarde o no) se descarta en lugar de entrar a la sala.
  const searchRef = useRef(0);
  const [error, setError] = useState<string | null>(null);
  // Cantidad de bots elegida para jugar sin conexión, por juego (si no se tocó, la recomendada).
  // Al abrir, se recupera la de la última partida jugada.
  const [botCounts, setBotCounts] = useState<Partial<Record<GameId, number>>>(() =>
    lastOffline ? { [lastOffline.game]: lastOffline.playerCount - 1 } : {},
  );
  const { muted } = useMuted();
  const options = useOptions();
  const fullscreen = useFullscreen();
  const { playSound } = useGameSounds();

  // Al entrar al menú se piden (sin bloquear nada) la insignia de Amigos y la
  // tarjeta del torneo. Si no hay conexión, simplemente no aparecen: el menú
  // sigue funcionando sin conexión, como siempre.
  useEffect(() => {
    let cancelled = false;
    void refreshAccountPhoto().then((photo) => {
      if (!cancelled) setPhotoUrl(photo);
    });
    void friendsList()
      .then((list) => {
        if (!cancelled) setFriendsBadge(list.pendingIn.length + list.invites.length);
      })
      .catch(() => undefined);
    void tournamentInfo()
      .then((info) => {
        if (!cancelled) setTournamentSummary(info);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  // La cuenta atrás de la tarjeta del torneo avanza cada 30 s.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // La recuperación vive en Opciones (su propio apartado) pero el modal sigue
  // aquí: al restaurar hay que refrescar nombre y avatar del menú.
  useEffect(() => {
    const openRecovery = () => setRecoveryOpen(true);
    window.addEventListener(OPEN_RECOVERY_EVENT, openRecovery);
    return () => window.removeEventListener(OPEN_RECOVERY_EVENT, openRecovery);
  }, []);

  // La Tienda también se abre desde Opciones (fila "Apariencia"): mismo
  // patrón que la recuperación, el modal vive aquí.
  useEffect(() => {
    const openStore = () => setStoreOpen(true);
    window.addEventListener(OPEN_STORE_EVENT, openStore);
    return () => window.removeEventListener(OPEN_STORE_EVENT, openStore);
  }, []);

  /** Vuelve a pedir la insignia de Amigos (al cerrar su modal, p. ej.). */
  const refreshFriendsBadge = () => {
    void friendsList()
      .then((list) => setFriendsBadge(list.pendingIn.length + list.invites.length))
      .catch(() => undefined);
  };

  const info = GAMES[game];
  const trimmedName = name.trim();
  const bots = botCounts[game] ?? info.soloPlayerCount - 1;
  const botChoices = botOptions(game);

  // Texto de la tarjeta del torneo, según su estado (próximo, en curso o terminado).
  const tournament = tournamentSummary?.tournament ?? null;
  const tournamentBanner =
    tournament === null
      ? null
      : tournament.status === 'upcoming'
        ? t('menu.tournamentStartsIn', {
            game: GAMES[tournament.game].name,
            countdown: formatCountdown(tournament.startsAt - now),
          })
        : tournament.status === 'active'
          ? t('menu.tournamentEndsIn', {
              game: GAMES[tournament.game].name,
              countdown: formatCountdown(tournament.endsAt - now),
              points: tournamentSummary?.me
                ? t('menu.tournamentYourPoints', { points: tournamentSummary.me.points })
                : '',
            })
          : t('menu.tournamentFinished', {
              game: GAMES[tournament.game].name,
              rank: tournamentSummary?.me?.rank
                ? t('menu.tournamentYourRank', { rank: tournamentSummary.me.rank })
                : '',
            });

  const selectGame = (id: GameId) => {
    if (id !== game) playSound('cardSlide');
    setGame(id);
    setError(null);
  };

  const run = async (kind: 'create' | 'join' | 'quickplay', action: (player: Player) => Promise<string>) => {
    if (!trimmedName) {
      setError(t('menu.nameRequired'));
      setPanel(kind === 'join' ? 'join' : null);
      return;
    }
    const token = ++searchRef.current;
    setBusy(kind);
    setError(null);
    storeName(trimmedName);
    try {
      const roomId = await action({ id: getPlayerId(), name: trimmedName, avatar, level: level.level });
      if (token !== searchRef.current) {
        // Se canceló mientras se buscaba: la sala quedó creada con tu asiento,
        // se libera para no dejarla ocupada y te quedas en el menú.
        void leaveRoom(roomId).catch(() => undefined);
        return;
      }
      onEnter(roomId);
    } catch (err) {
      if (token !== searchRef.current) return;
      setError(err instanceof Error ? translateServerMessage(err.message) : t('menu.genericError'));
      setPanel(kind === 'join' ? 'join' : null);
    } finally {
      if (token === searchRef.current) setBusy(null);
    }
  };

  /** Cancela la búsqueda en curso (crear, unirse o "Jugar online") y vuelve al menú. */
  const cancelSearch = () => {
    searchRef.current += 1;
    setBusy(null);
    setError(null);
  };

  const handleCreate = () => run('create', async (player) => (await createRoom(game, player)).id);

  /** Matchmaking: busca una sala pública de este juego o crea una; si no se llena, se completa con bots. */
  const handleQuickplay = () => run('quickplay', async (player) => (await quickplayRoom(game, player)).id);

  const handleJoin = (event: FormEvent) => {
    event.preventDefault();
    if (!code.trim()) {
      setError(t('menu.roomCodeRequired'));
      return;
    }
    void run('join', async (player) => (await joinRoom(code, player)).id);
  };

  /** Entra a una sala por su código (invitación de un amigo, o sala que yo creé al invitar). */
  const joinByCode = (roomCode: string) => {
    setFriendsOpen(false);
    setCode(roomCode.trim().toUpperCase());
    void run('join', async (player) => (await joinRoom(roomCode.trim().toUpperCase(), player)).id);
  };

  /** "Jugar torneo": matchmaking en el modo del torneo; cada partida suma puntos de torneo. */
  const playTournament = (tournamentGame: GameId) => {
    setTournamentOpen(false);
    setGame(tournamentGame);
    void run('quickplay', async (player) => (await quickplayRoom(tournamentGame, player)).id);
  };

  /** Cierra todas las ventanas del menú: es el reset del seguro de errores
      de los modales (si uno rompe, solo se cierra esa ventana y el menú
      sigue entero; sin esto, el error tumbaría todo el menú). */
  const closeAllModals = () => {
    setStoreOpen(false);
    setProgressTab(null);
    setRankingOpen(false);
    setFriendsOpen(false);
    setTournamentOpen(false);
    setDailyWheelOpen(false);
    setProfileOpen(false);
    setRecoveryOpen(false);
    setEditorOpen(false);
    setTutorialOpen(false);
  };

  const changePlayer = () => {
    resetPlayerIdentity();
    setAvatar(getMyAvatar());
    setAvatarChosen(false);
    setPhotoUrl(null);
    setName('');
    setCode('');
    setError(null);
  };

  const startOffline = () => {
    if (!trimmedName) {
      setError(t('menu.nameRequired'));
      return;
    }
    setError(null);
    storeName(trimmedName);
    const setup = { game, playerName: trimmedName, playerCount: bots + 1 };
    storeLastOffline({ game: setup.game, playerCount: setup.playerCount });
    setLastOffline({ game: setup.game, playerCount: setup.playerCount });
    onStartOffline(setup);
  };

  /** Un toque: repite la última partida sin conexión (mismo juego y mismos bots). */
  const quickPlay = () => {
    if (!lastOffline) return;
    if (!trimmedName) {
      setError(t('menu.nameRequired'));
      return;
    }
    setError(null);
    storeName(trimmedName);
    onStartOffline({ game: lastOffline.game, playerName: trimmedName, playerCount: lastOffline.playerCount });
  };

  return (
    <div className="wood-stage lobby-stage fixed inset-0 overflow-hidden" style={FRAME_VARS}>
      {/* Marco a sangre: llega a los bordes físicos de la pantalla; solo el contenido esquiva el notch. */}
      <WoodFrame />
      {/* Resplandor animado en colores de bandera sobre el fondo del menú. */}
      <div aria-hidden className="dominican-glow" />
      <div className="absolute" style={{ top: 'var(--sat)', right: 'var(--sar)', bottom: 'var(--sab)', left: 'var(--sal)' }}>
        {/* El relleno lateral también mira el ancho: en vertical el marco (que
            escala con la altura) se comería media pantalla. */}
        <div className="absolute inset-[calc(var(--frame)+4px)] flex flex-col gap-[1.6dvh] px-[clamp(8px,4vw,calc(var(--corner)*0.9))] pb-[calc(var(--corner)*0.25)] pt-[calc(var(--corner)*0.2)] [@media(max-height:500px)]:gap-[1.1dvh]">
          {/* Barra superior: perfil, título y ajustes. En pantallas angostas el
              título ocupa su propia fila arriba; en horizontal corto la barra
              derecha colapsa a solo iconos para no apretarlo nunca. */}
          <header className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
            <div className="wood-block flex min-w-0 max-w-[34%] items-center gap-2 rounded-xl py-1 pl-1 pr-2 [@media(max-height:500px)]:max-w-[150px]">
              <button
                type="button"
                onClick={() => setEditorOpen(true)}
                aria-label={t('menu.editAvatar')}
                title={t('menu.editAvatar')}
                className="relative shrink-0 touch-manipulation rounded-full transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 active:scale-95"
              >
                <Avatar code={avatar} photoUrl={photoUrl ?? undefined} className="h-[clamp(28px,8dvh,38px)] w-[clamp(28px,8dvh,38px)] border-2 border-amber-900/70" />
                <span
                  aria-hidden
                  className={`absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full ring-1 ring-amber-950/60 ${
                    avatarChosen ? 'bg-amber-200 text-amber-950' : 'animate-pulse bg-amber-400 text-amber-950'
                  }`}
                >
                  <Pencil className="h-2.5 w-2.5" />
                </span>
              </button>
              <input
                value={name}
                onChange={(e) => setName(e.target.value.slice(0, 24))}
                placeholder={t('menu.yourName')}
                aria-label={t('menu.yourName')}
                className="min-w-0 flex-1 bg-transparent text-[clamp(13px,3dvh,15px)] font-bold text-amber-50 placeholder:text-amber-100/45 focus:outline-none"
              />
              {trimmedName && (
                <button
                  type="button"
                  onClick={changePlayer}
                  aria-label={t('menu.switchPlayer')}
                  title={t('menu.switchPlayer')}
                  className="shrink-0 text-amber-300 transition hover:text-amber-200 active:scale-90"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Título con espacio reservado: flex-1 en horizontal, fila propia
                en vertical; nunca se parte ni se solapa con los controles. */}
            <div className="order-first flex min-w-0 basis-full flex-col items-center text-center leading-none min-[640px]:order-none min-[640px]:basis-auto min-[640px]:flex-1">
              <h1 className="flex w-full min-w-0 items-center justify-center gap-2 whitespace-nowrap text-[clamp(15px,4.6dvh,28px)] font-extrabold uppercase tracking-[0.12em] text-amber-50 max-[640px]:text-[20px] [@media(max-height:500px)]:text-[15px]">
                <Spade className="h-[1em] w-[1em] shrink-0 text-amber-300" aria-hidden />
                {/* En horizontal corto el título largo no cabe en la fila con
                    el perfil y los botones: se acorta a "Cartas" para que la
                    barra superior sea una sola fila y las tarjetas ganen
                    ~40 px de altura (el arte se veía recortado al 23%). */}
                <span className="min-w-0 truncate [@media(max-height:500px)]:hidden">Cartas Dominicanas</span>
                <span className="hidden min-w-0 truncate [@media(max-height:500px)]:inline">Cartas</span>
              </h1>
              <p className="mt-1 text-[12px] text-amber-100/70 [@media(max-height:500px)]:hidden">
                {t('menu.chooseGame')}
              </p>
            </div>

            <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5 [@media(max-height:500px)]:gap-1">
              {dailyAvailable && (
                <button
                  type="button"
                  onClick={() => setDailyWheelOpen(true)}
                  aria-label={t('menu.spinDailyWheel')}
                  title={t('menu.dailyWheelTitle')}
                  className="btn-gold relative flex min-h-[clamp(32px,9dvh,40px)] shrink-0 touch-manipulation items-center gap-1.5 rounded-lg px-3 text-[clamp(13px,2.8dvh,14px)] font-extrabold transition-transform active:scale-95"
                >
                  <Gift className="h-4 w-4 shrink-0 animate-pulse" aria-hidden />
                  <span className="hidden min-[760px]:inline [@media(max-height:500px)]:hidden">{t('menu.wheel')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setStoreOpen(true)}
                aria-label={t('menu.storeAria', { coins: economy.coins })}
                title={t('menu.storeTitle')}
                className="flex min-h-[clamp(32px,9dvh,40px)] shrink-0 touch-manipulation items-center gap-1.5 rounded-lg bg-amber-400/20 px-3 text-[clamp(13px,2.8dvh,14px)] font-extrabold text-amber-300 ring-1 ring-amber-300/60 transition-transform active:scale-95"
              >
                <Coins className="h-4 w-4 shrink-0" aria-hidden />
                {economy.coins}
              </button>
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                aria-label={
                  level.level >= MAX_LEVEL
                    ? t('menu.maxLevel')
                    : t('menu.levelProgress', {
                        level: level.level,
                        xp: level.xpIntoLevel,
                        needed: level.xpNeeded,
                      })
                }
                title={t('menu.levelTitle')}
                className="flex min-h-[clamp(32px,9dvh,40px)] shrink-0 touch-manipulation items-center gap-1.5 rounded-lg bg-amber-400/20 px-3 text-[clamp(13px,2.8dvh,14px)] font-extrabold text-amber-300 ring-1 ring-amber-300/60 transition-transform active:scale-95"
              >
                <Star className="h-4 w-4 shrink-0 fill-amber-300" aria-hidden />
                <span className="max-[760px]:hidden [@media(max-height:500px)]:hidden">{t('menu.levelShort')}</span>
                {level.level}
              </button>
              <button
                type="button"
                onClick={() => setProgressTab('missions')}
                aria-label={
                  missionsReady > 0
                    ? t(missionsReady === 1 ? 'menu.missionsReadyOne' : 'menu.missionsReadyMany', {
                        count: missionsReady,
                      })
                    : t('menu.missionsTitle')
                }
                title={t('menu.missionsTitle')}
                className="btn-wood relative flex min-h-[clamp(32px,9dvh,40px)] shrink-0 touch-manipulation items-center gap-1.5 rounded-lg px-3 text-[clamp(13px,2.8dvh,14px)] font-bold transition-transform active:scale-95"
              >
                <Target className="h-4 w-4 shrink-0 text-amber-300" aria-hidden />
                <span className="max-[760px]:hidden [@media(max-height:500px)]:hidden">{t('menu.missions')}</span>
                {missionsReady > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-amber-400 px-1 text-[11px] font-extrabold text-amber-950 ring-2 ring-amber-950/60">
                    {missionsReady}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setProgressTab('achievements')}
                aria-label={
                  (achievementsReady > 0
                    ? t(achievementsReady === 1 ? 'menu.achievementsReadyOne' : 'menu.achievementsReadyMany', {
                        count: achievementsReady,
                      })
                    : t('menu.achievementsProgress', {
                        unlocked: achievementsUnlocked,
                        total: ACHIEVEMENTS.length,
                      })) +
                  (streakDays > 0
                    ? t(streakDays === 1 ? 'menu.streakSuffixOne' : 'menu.streakSuffixMany', {
                        days: streakDays,
                      })
                    : '')
                }
                title={t('menu.achievementsTitle')}
                className="btn-wood relative flex min-h-[clamp(32px,9dvh,40px)] shrink-0 touch-manipulation items-center gap-1.5 rounded-lg px-3 text-[clamp(13px,2.8dvh,14px)] font-bold transition-transform active:scale-95"
              >
                <Trophy className="h-4 w-4 shrink-0 text-amber-300" aria-hidden />
                <span className="max-[760px]:hidden [@media(max-height:500px)]:hidden">{t('menu.achievements')}</span>
                {/* En horizontal corto el botón es casi solo-icono (trofeo +
                    llama): el "4/12" y los días de racha se ocultan para que
                    el encabezado quepa en una sola fila; ambos se siguen
                    viendo dentro del modal, en la pestaña Logros. */}
                <span className="shrink-0 text-xs font-extrabold tabular-nums text-amber-200 [@media(max-height:500px)]:hidden">
                  {achievementsUnlocked}/{ACHIEVEMENTS.length}
                </span>
                {streakDays > 0 && (
                  <span className="flex shrink-0 items-center gap-0.5 text-xs font-extrabold tabular-nums text-orange-200">
                    <Flame className="h-4 w-4 shrink-0 text-orange-300" aria-hidden />
                    <span className="[@media(max-height:500px)]:hidden">{streakDays}</span>
                  </span>
                )}
                {achievementsReady > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-amber-400 px-1 text-[11px] font-extrabold text-amber-950 ring-2 ring-amber-950/60">
                    {achievementsReady}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setRankingOpen(true)}
                aria-label={t('menu.rankingAria')}
                title={t('menu.rankingTitle')}
                className="btn-wood flex min-h-[clamp(32px,9dvh,40px)] shrink-0 touch-manipulation items-center gap-1.5 rounded-lg px-3 text-[clamp(13px,2.8dvh,14px)] font-bold transition-transform active:scale-95"
              >
                {/* Medalla, no trofeo: Logros ya usa Trophy y los dos botones
                    se confundían a simple vista. */}
                <Medal className="h-4 w-4 shrink-0 text-amber-300" aria-hidden />
                <span className="max-[760px]:hidden [@media(max-height:500px)]:hidden">{t('common.ranking')}</span>
              </button>
              <button
                type="button"
                onClick={() => setFriendsOpen(true)}
                aria-label={
                  friendsBadge > 0
                    ? t(friendsBadge === 1 ? 'menu.friendsPendingOne' : 'menu.friendsPendingMany', {
                        count: friendsBadge,
                      })
                    : t('common.friends')
                }
                title={t('menu.friendsTitle')}
                className="btn-wood relative flex min-h-[clamp(32px,9dvh,40px)] shrink-0 touch-manipulation items-center gap-1.5 rounded-lg px-3 text-[clamp(13px,2.8dvh,14px)] font-bold transition-transform active:scale-95"
              >
                <Users className="h-4 w-4 shrink-0 text-amber-300" aria-hidden />
                <span className="max-[760px]:hidden [@media(max-height:500px)]:hidden">{t('common.friends')}</span>
                {friendsBadge > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-amber-400 px-1 text-[11px] font-extrabold text-amber-950 ring-2 ring-amber-950/60">
                    {friendsBadge}
                  </span>
                )}
              </button>
              {lastOffline && (
                <button
                  type="button"
                  onClick={quickPlay}
                  title={t(lastOffline.playerCount - 1 === 1 ? 'menu.quickPlayTitleOne' : 'menu.quickPlayTitleMany', {
                    game: GAMES[lastOffline.game].name,
                    count: lastOffline.playerCount - 1,
                  })}
                  className="btn-gold flex min-h-[clamp(32px,9dvh,40px)] shrink-0 touch-manipulation items-center gap-1.5 rounded-lg px-3 text-[clamp(13px,2.8dvh,14px)] font-extrabold transition-transform active:scale-95"
                >
                  <Zap className="h-4 w-4 shrink-0" aria-hidden />
                  <span className="max-[760px]:hidden [@media(max-height:500px)]:hidden">{t('menu.quickPlay')}</span>
                </button>
              )}
              <button type="button" onClick={() => setPanel('rules')} aria-label={t('menu.rulesOf', { game: info.name })} title={t('menu.rules')} className={ICON_BTN}>
                <BookOpen className="h-4 w-4" />
              </button>
              <button type="button" onClick={options.open} aria-label={t('common.options')} title={t('common.options')} data-gp-action="menu" className={`${ICON_BTN} relative`}>
                <Settings className="h-4 w-4" />
                {muted && (
                  <span aria-hidden className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-rose-600 text-white ring-1 ring-rose-200/70">
                    <VolumeX className="h-2.5 w-2.5" />
                  </span>
                )}
              </button>
              {fullscreen.supported && (
                <button
                  type="button"
                  onClick={fullscreen.toggle}
                  aria-label={fullscreen.active ? t('menu.exitFullscreen') : t('menu.fullscreen')}
                  title={fullscreen.active ? t('menu.exitFullscreen') : t('menu.fullscreen')}
                  className={`${ICON_BTN} max-[560px]:hidden`}
                >
                  {fullscreen.active ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </button>
              )}
            </div>
          </header>

          {/* Mando conectado: píldora discreta, como la de conexión de la
              sala. Sin mando no se dibuja nada. */}
          <GamepadStatus />

          {/* Aviso del torneo como marquesina fina entre el encabezado y las
              tarjetas: se lee, se oculta sola a los ~10 s y las tarjetas
              ocupan su espacio. Es la única entrada al torneo desde el menú. */}
          {tournamentBanner && (
            <TournamentTicker text={tournamentBanner} onOpen={() => setTournamentOpen(true)} />
          )}

          {/* Los modos de juego, lado a lado y todos a la vista */}
          <GameCards games={GAME_ORDER} selected={game} onSelect={selectGame} />

          {/* Configuración de la partida: cuántos bots y el tutorial */}
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-[clamp(8px,2dvw,20px)]">
            <div className="wood-block flex min-w-0 items-center gap-2 rounded-xl px-2.5 py-1">
              <Users className="h-4 w-4 shrink-0 text-amber-300" aria-hidden />
              <span className="text-[clamp(13px,2.8dvh,14px)] font-bold text-amber-50">Bots</span>
              <div className="flex items-center gap-1" role="radiogroup" aria-label={t('menu.botsInGame', { game: info.name })}>
                {botChoices.map((count) => {
                  const active = count === bots;
                  return (
                    <button
                      key={count}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={`${count} ${count === 1 ? 'bot' : 'bots'}`}
                      onClick={() => setBotCounts((current) => ({ ...current, [game]: count }))}
                      className={`grid h-[clamp(26px,7.4dvh,32px)] w-[clamp(26px,7.4dvh,32px)] touch-manipulation place-items-center rounded-lg text-[clamp(13px,3dvh,15px)] font-extrabold transition-transform active:scale-90 ${
                        active ? 'btn-gold' : 'btn-wood'
                      }`}
                    >
                      {count}
                    </button>
                  );
                })}
              </div>
              {/* La leyenda es corta (una línea en Casino): si creciera a dos
                  líneas, la fila de configuración robaría alto a las tarjetas
                  de modo, que son flex-1. */}
              <span className="hidden max-w-[19rem] text-left text-[13px] leading-snug text-amber-100/70 line-clamp-2 min-[760px]:inline [@media(max-height:340px)]:hidden">
                {botCaption(game, bots, t)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTutorialOpen(true)}
              aria-label={t('menu.learnToPlayGame', { game: info.name })}
              className="btn-wood flex min-h-[clamp(30px,8.4dvh,38px)] touch-manipulation items-center gap-1.5 rounded-xl px-3 text-[clamp(13px,2.8dvh,14px)] font-bold transition-transform active:scale-95"
            >
              <GraduationCap className="h-4 w-4 shrink-0 text-amber-300" aria-hidden />
              {t('menu.learnToPlay')}
            </button>
          </div>

          {/* Acciones del juego elegido: contra bots, sala en línea o unirse.
              En vertical, la acción principal ocupa su fila y las tres
              secundarias comparten la siguiente con el mismo ancho. */}
          <footer className="flex w-full shrink-0 flex-wrap items-stretch justify-center gap-[clamp(6px,1.4dvw,14px)]">
            <button type="button" onClick={startOffline} className={`${BTN} min-w-0 max-w-[22rem] basis-full btn-gold font-extrabold min-[640px]:basis-0 min-[640px]:flex-[2]`}>
              <Bot className="h-4 w-4 shrink-0" />
              <span className="truncate">{t(bots === 1 ? 'menu.playAgainstBotOne' : 'menu.playAgainstBotMany', { game: info.name, count: bots })}</span>
            </button>
            <button type="button" onClick={handleQuickplay} disabled={busy !== null} className={`${BTN} min-w-0 max-w-[13rem] flex-1 btn-leaf font-bold`}>
              <Globe className="h-4 w-4 shrink-0 max-[640px]:hidden" />
              <span className="truncate max-[640px]:text-[12px]">{busy === 'quickplay' ? t('menu.searching') : t('menu.playOnline')}</span>
            </button>
            <button type="button" onClick={handleCreate} disabled={busy !== null} className={`${BTN} min-w-0 max-w-[13rem] flex-1 btn-wood font-bold`}>
              <Spade className="h-4 w-4 shrink-0 max-[640px]:hidden" />
              <span className="truncate max-[640px]:text-[12px]">{busy === 'create' ? t('menu.creating') : t('menu.createRoom')}</span>
            </button>
            <button type="button" onClick={() => setPanel('join')} disabled={busy !== null} className={`${BTN} min-w-0 max-w-[13rem] flex-1 btn-wood font-bold`}>
              <DoorOpen className="h-4 w-4 shrink-0 max-[640px]:hidden" />
              <span className="truncate max-[640px]:text-[12px]">{t('menu.join')}</span>
            </button>
          </footer>

          {/* Mientras se busca partida (crear, unirse u online) se puede cancelar y quedarse en el menú. */}
          {busy !== null && (
            <div className="flex shrink-0 justify-center">
              <button
                type="button"
                onClick={cancelSearch}
                className="btn-wood flex min-h-[40px] touch-manipulation items-center gap-1.5 rounded-lg px-4 text-[13px] font-bold transition-transform active:scale-95"
              >
                <X className="h-4 w-4 shrink-0" />
                {t('menu.cancelSearch')}
              </button>
            </div>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="pointer-events-none absolute bottom-[calc(var(--frame)+4px)] left-1/2 z-40 max-w-[80%] -translate-x-1/2 rounded-xl bg-rose-700/90 px-4 py-2 text-center text-[13px] font-medium text-rose-50 ring-1 ring-rose-300/60"
          >
            {error}
          </p>
        )}

        {panel === 'rules' && (
          <Modal title={t('menu.rulesOf', { game: info.name })} onClose={() => setPanel(null)}>
            {info.quickRules && (
              <div className="space-y-2 border-b border-amber-200/15 pb-3">
                <p className="text-sm font-extrabold text-amber-300">{t('menu.essentials')}</p>
                <ul className="space-y-1.5 text-sm leading-relaxed text-amber-50/90">
                  {translatedRules(info.quickRules, QUICK_RULE_KEYS[game], t).map((rule) => (
                    <li key={rule} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <ul className="space-y-1.5 pt-3 text-sm leading-relaxed text-amber-100/80">
              {translatedRules(info.rules, RULE_KEYS[game], t).map((rule) => (
                <li key={rule} className="flex gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-lime-500" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </Modal>
        )}

        {panel === 'join' && (
          <Modal title={t('menu.joinRoomTitle')} onClose={() => setPanel(null)} narrow>
            <form onSubmit={handleJoin} className="space-y-3">
              <p className="text-sm text-amber-100/80">{t('menu.joinRoomHint')}</p>
              <input
                autoFocus
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 8))}
                placeholder="ABC12"
                aria-label={t('menu.roomCode')}
                className="w-full rounded-xl bg-black/35 px-4 py-2.5 text-center font-mono text-lg tracking-[0.3em] text-amber-50 ring-1 ring-amber-200/30 placeholder:text-amber-100/40 focus:outline-none focus:ring-2 focus:ring-amber-300"
              />
              <button type="submit" disabled={busy !== null} className={`${BTN} btn-gold w-full font-extrabold`}>
                <DoorOpen className="h-4 w-4" />
                {busy === 'join' ? t('menu.joining') : t('menu.joinRoomButton')}
              </button>
            </form>
          </Modal>
        )}
      </div>
      {/* Capa de modales con su propio seguro: si una ventana rompe al
          dibujarse (como Amigos), solo se cierra esa ventana con un aviso y
          el menú sigue entero, en vez de quedar la app en blanco. */}
      <ErrorBoundary compact onReset={closeAllModals}>
      {storeOpen && <Store onClose={() => setStoreOpen(false)} />}
      {progressTab !== null && (
        <MissionsAchievementsModal initialTab={progressTab} onClose={() => setProgressTab(null)} />
      )}
      {rankingOpen && <RankingModal onClose={() => setRankingOpen(false)} />}
      {friendsOpen && (
        <FriendsModal
          onClose={() => {
            setFriendsOpen(false);
            refreshFriendsBadge();
          }}
          onJoinRoom={joinByCode}
        />
      )}
      {tournamentOpen && (
        <TournamentModal onClose={() => setTournamentOpen(false)} onPlayTournament={playTournament} />
      )}
      {dailyWheelOpen && <DailyWheel onClose={() => setDailyWheelOpen(false)} />}
      {profileOpen && (
        <ProfileModal
          economy={economy}
          avatar={avatar}
          name={name}
          onClose={() => {
            setProfileOpen(false);
            // Al vincular dentro del perfil, la foto cambia: releerla.
            setPhotoUrl(getAccountPhotoUrl());
          }}
          onEditAvatar={() => {
            setProfileOpen(false);
            setEditorOpen(true);
          }}
          onOpenOptions={() => {
            setProfileOpen(false);
            options.open();
          }}
        />
      )}
      {recoveryOpen && (
        <RecoveryModal
          onClose={() => setRecoveryOpen(false)}
          onRestored={() => {
            setName(getStoredName());
            setAvatar(getMyAvatar());
            setAvatarChosen(hasChosenAvatar());
          }}
        />
      )}
      {editorOpen && (
        <AvatarEditor
          initial={avatarChosen ? avatar : null}
          onClose={() => setEditorOpen(false)}
          onSave={(code) => {
            storeAvatar(code, true);
            setAvatar(code);
            setAvatarChosen(true);
            setEditorOpen(false);
          }}
        />
      )}
      {tutorialOpen && (
        <Tutorial
          game={game}
          onClose={() => setTutorialOpen(false)}
          onPlay={() => {
            setTutorialOpen(false);
            startOffline();
          }}
        />
      )}
      </ErrorBoundary>
    </div>
  );
}

function Modal({
  title,
  onClose,
  narrow = false,
  children,
}: {
  title: string;
  onClose: () => void;
  narrow?: boolean;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/65 p-3" onClick={onClose}>
      <div
        role="dialog"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`wood-panel flex max-h-full w-full flex-col p-4 ${narrow ? 'max-w-sm' : 'max-w-2xl'}`}
      >
        <div className="mb-3 flex shrink-0 items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-amber-50">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t('common.close')} className={ICON_BTN}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto pr-1">{children}</div>
      </div>
    </div>
  );
}
