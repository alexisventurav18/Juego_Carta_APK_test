import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bot, LoaderCircle, RotateCcw, Wifi, WifiOff, X } from 'lucide-react';
import { canStartGame, GAMES, isGameFinished } from '@/games';
import type { CasinoMove } from '@/games/casino';
import type { TresYDosMove } from '@/games/tresYDos';
import type { CagaoMove } from '@/games/cagao';
import type { RobaitoMove } from '@/games/robaito';
import { botTickDelay } from '@/games/bots';
import { hostSeat, isBotPlayer, type Player } from '@/games/shared';
import { getPlayerId, storeRoomId } from '@/lib/identity';
import { leaveConfirmContent } from '@/lib/leaveConfirm';
import ConfirmDialog from './ConfirmDialog';
import { maybeShowInterstitialOnMatchExit } from '@/lib/ads';
import { abandonNoticeText, detectAbandonedPlayers } from '@/lib/abandonedPlayers';
import { setMusicTheme } from '@/lib/music';
import { themeForGame } from '@/lib/musicThemes';
import { useGameSounds } from '@/hooks/useGameSounds';
import { abandonRoom, botTick, fetchRoom, joinRoom, leaveRoom, requestRematch, requestStart, type RoomConnectionStatus, type RoomRow, type RoomSubscription, sendMove, subscribeToRoom } from '@/lib/rooms';
import { createConnectionAlert, type ConnectionAlert } from '@/lib/connectionAlert';
import { isAllowedRematchSender, REMATCH_INVITE_MS, type RematchInvite } from '@/lib/roomRematch';
import { GAME_ENVIRONMENTS } from '@/lib/visualPrefs';
import { CHAT_TOAST_MS, isAllowedChatSender, type RoomChatMessage } from '@/lib/roomChat';
import RoomChat from './RoomChat';
import { OptionsButton } from './table/chips';
import WaitingRoom from './WaitingRoom';
import CasinoTable from './CasinoTable';
import TresYDosTable from './TresYDosTable';
import CagaoTable from './CagaoTable';
import RobaitoTable from './robaito/RobaitoTable';
import CoinToss from './CoinToss';
import { t as translate, useT, type TranslationKey } from '../i18n';
import { matchesServerMessage, translateServerMessage } from '@/lib/functionsError';

interface RoomViewProps {
  roomId: string;
  onLeave: () => void;
}

// Errores tras los cuales no tiene sentido seguir en la sala, por clave del
// servidor: la comparación casa el mensaje en español o ya traducido.
const FATAL_MESSAGE_KEYS: TranslationKey[] = ['server.roomGone', 'server.notInRoom'];

function isFatalMessage(message: string): boolean {
  return FATAL_MESSAGE_KEYS.some((key) => matchesServerMessage(message, key));
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? translateServerMessage(err.message) : translate('room.genericError');
}

export default function RoomView({ roomId, onLeave }: RoomViewProps) {
  const t = useT();
  const [playerId] = useState(getPlayerId);
  // Sala que se está viendo: empieza siendo la de la prop y cambia sin pasar
  // por el menú al entrar a una revancha (App no se toca: el `key` sigue
  // siendo la sala con la que se entró).
  const [activeRoomId, setActiveRoomId] = useState(roomId);
  const [room, setRoom] = useState<RoomRow | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Si la sala no carga en 12 s, no se queda en "Cargando sala..." para
  // siempre: se ofrece reintentar o volver al inicio.
  const [loadTimedOut, setLoadTimedOut] = useState(false);
  // Aviso de revancha de otro humano de la sala terminada: dura lo que tarda
  // la sala nueva en arrancar sola, y se entra con un toque, sin código.
  const [rematchInvite, setRematchInvite] = useState<RematchInvite | null>(null);
  const [joiningRematch, setJoiningRematch] = useState(false);
  const rematchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Doble toque en Revancha: el botón no tiene estado de carga y la acción es lenta.
  const rematchBusyRef = useRef(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  // Confirmación al salir de una sala en espera (botón del encabezado y
  // "Cancelar búsqueda"): es otro diálogo que el de la mesa, porque la
  // mesa y la sala en espera se renderizan en ramas distintas.
  const [confirmLeaveWaiting, setConfirmLeaveWaiting] = useState(false);
  const [leavingGame, setLeavingGame] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [coinOpen, setCoinOpen] = useState(false);
  const [connection, setConnection] = useState<RoomConnectionStatus>('connecting');
  // Aviso de conexión con retardo: solo se enseña si el estado sin conexión
  // dura más de ~3 s seguidos (ver el efecto más abajo).
  const [connectionAlertVisible, setConnectionAlertVisible] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const versionRef = useRef(-1);
  // Reintentos del turno del bot: si el tick falla (p. ej. un error transitorio del
  // servidor) se reintenta con espera en lugar de depender del sondeo de 15 s.
  const [botRetries, setBotRetries] = useState(0);
  const botVersionRef = useRef(-1);
  const botRetryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const BOT_TICK_MAX_RETRIES = 3;
  const BOT_TICK_RETRY_MS = 2500;
  // Chat de texto de la sala: aviso temporal con el último mensaje, y el
  // envío por Broadcast (el remitente no recibe su propio mensaje).
  const [chatToast, setChatToast] = useState<RoomChatMessage | null>(null);
  const chatTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roomRef = useRef<RoomRow | null>(null);
  const subscriptionRef = useRef<RoomSubscription | null>(null);
  // Aviso de abandono: nombres de los humanos sustituidos por un bot desde
  // que se está en la sala. Persiste hasta que el jugador lo cierra.
  const [abandonedNames, setAbandonedNames] = useState<string[]>([]);
  // Reparto en pantalla: la mesa avisa de cuándo se está repartiendo y mientras dura ningún
  // bot juega (el humano ya lo bloquea la mesa). Sin este bloqueo el bot movía a ~1 s de
  // empezar, con el reparto aún en pantalla.
  const dealingRef = useRef(false);
  const [dealing, setDealing] = useState(false);
  const handleDealingChange = useCallback((value: boolean) => {
    if (dealingRef.current === value) return;
    dealingRef.current = value;
    setDealing(value);
  }, []);
  // Jugadores de la última sala vista: contra ellos se compara cada sala
  // nueva para detectar el abandono.
  const prevPlayersRef = useRef<Player[] | null>(null);
  const { playSound } = useGameSounds();

  const retryConnection = () => {
    setConnection('connecting');
    setRetryToken((value) => value + 1);
  };

  /**
   * Salir de una sala en espera: se avisa al servidor para liberar el asiento (y borrarla si queda vacía). Si el servidor no responde en 8 s, se vuelve al menú igualmente: no se queda colgado.
   *
   * OJO: estos dos callbacks son hooks y van ANTES de cualquier `return` del componente. Si se
   * definen después de los retornos tempranos ("Cargando sala...", error...), la primera vez que
   * la sala carga se ejecutan más hooks que en el render anterior y React desmonta toda la app
   * (pantalla marrón en blanco al crear o unirse a una sala).
   */
  const leaveWaitingRoom = useCallback(() => {
    if (!room || room.status !== 'waiting') {
      onLeave();
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onLeave();
    };
    void leaveRoom(room.id)
      .catch(() => undefined)
      .finally(finish);
    window.setTimeout(finish, 8000);
  }, [room, onLeave]);

  /**
   * Salir de una partida en curso: se abandona en el servidor (un bot toma
   * tu asiento y la partida sigue para los demás) y se vuelve al menú. Si el
   * servidor no responde en 8 s, se sale igualmente. En sala en espera o con
   * la partida terminada no hay nada que abandonar: se sale directo.
   */
  const leaveGame = useCallback(() => {
    if (!room || room.status === 'waiting') {
      leaveWaitingRoom();
      return;
    }
    if (!room.state || isGameFinished(room.state)) {
      // Partida terminada: salir del panel de resultados puede tocar un
      // interstitial (entre partidas, nunca durante el juego). Se sale
      // igual, haya anuncio o no.
      if (room.state && isGameFinished(room.state)) maybeShowInterstitialOnMatchExit(true);
      onLeave();
      return;
    }
    setLeavingGame(true);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      onLeave();
    };
    void abandonRoom(room.id)
      .catch(() => undefined)
      .finally(finish);
    window.setTimeout(finish, 8000);
  }, [room, leaveWaitingRoom, onLeave]);

  const acceptRow = useCallback((row: RoomRow) => {
    setRoom((prev) => {
      const next = !prev || row.version >= prev.version ? row : prev;
      versionRef.current = next.version;
      return next;
    });
  }, []);

  /** Muestra un mensaje de chat como aviso temporal (~4 s). El nombre que se ve es el de la sala, no el que traiga el mensaje. */
  const showChatMessage = useCallback((msg: RoomChatMessage) => {
    const sender = roomRef.current?.players.find((player) => player.id === msg.fromId);
    setChatToast({ ...msg, fromName: sender?.name ?? msg.fromName });
    if (chatTimerRef.current !== null) clearTimeout(chatTimerRef.current);
    chatTimerRef.current = setTimeout(() => setChatToast(null), CHAT_TOAST_MS);
  }, []);

  /** Envía un mensaje de chat y muestra el eco local (el remitente no recibe su propio Broadcast). */
  const sendChatMessage = useCallback(
    (msg: RoomChatMessage) => {
      subscriptionRef.current?.sendChat(msg);
      showChatMessage(msg);
    },
    [showChatMessage],
  );

  /**
   * Cambiar a otra sala sin pasar por el menú (revancha): se guarda la sala
   * nueva para reanudarla si se recarga la app, se resetean los contadores
   * y avisos de la sala vieja, y el efecto de suscripción vuelve a correr
   * con el canal de la sala nueva. La sala que se pasa ya viene del servidor,
   * así que se muestra sin pasar por "Cargando sala...".
   */
  const switchRoom = useCallback(
    (row: RoomRow) => {
      storeRoomId(row.id);
      versionRef.current = -1;
      botVersionRef.current = -1;
      prevPlayersRef.current = null;
      if (chatTimerRef.current !== null) {
        clearTimeout(chatTimerRef.current);
        chatTimerRef.current = null;
      }
      if (rematchTimerRef.current !== null) {
        clearTimeout(rematchTimerRef.current);
        rematchTimerRef.current = null;
      }
      if (botRetryTimerRef.current !== null) {
        clearTimeout(botRetryTimerRef.current);
        botRetryTimerRef.current = null;
      }
      setRematchInvite(null);
      setJoiningRematch(false);
      setChatToast(null);
      setAbandonedNames([]);
      setNotice(null);
      setLoadError(null);
      setLoadTimedOut(false);
      setConfirmLeave(false);
      setConfirmLeaveWaiting(false);
      setLeavingGame(false);
      setBotRetries(0);
      acceptRow(row);
      setActiveRoomId(row.id);
    },
    [acceptRow],
  );

  /**
   * Invitación a la revancha de otro humano: solo vale en la pantalla de fin
   * de partida (si la partida no terminó, es un aviso viejo o ajeno y se
   * ignora). El aviso dura lo que tarda la sala nueva en arrancar sola; el
   * aviso de chat se quita para no solaparse con él.
   */
  const handleRematchInvite = useCallback((invite: RematchInvite) => {
    const current = roomRef.current;
    if (!current || !current.state || !isGameFinished(current.state)) return;
    if (!isAllowedRematchSender(invite, current.players)) return;
    if (invite.code === current.code) return;
    if (chatTimerRef.current !== null) {
      clearTimeout(chatTimerRef.current);
      chatTimerRef.current = null;
    }
    setChatToast(null);
    setRematchInvite(invite);
    if (rematchTimerRef.current !== null) clearTimeout(rematchTimerRef.current);
    rematchTimerRef.current = setTimeout(() => setRematchInvite(null), REMATCH_INVITE_MS);
  }, []);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  // Música de fondo de la sala: el tema del modo de juego. Cambiar de tema es barato (no hace nada si
  // ya suena ese), así que se revisa con cada sala nueva que llega por sondeo o por Realtime.
  const roomGame = room?.game;
  useEffect(() => {
    if (roomGame) setMusicTheme(themeForGame(roomGame));
  }, [roomGame]);

  // Cuando un asiento que era humano pasa a ser bot, el jugador que queda se
  // entera con un banner (no solo con el cambio de nombre en la mesa). Se
  // dispara una sola vez por abandono: la comparación es contra los jugadores
  // de la última sala vista, así que los sondeos de 15 s no lo repiten.
  useEffect(() => {
    if (!room) return;
    const prev = prevPlayersRef.current;
    prevPlayersRef.current = room.players;
    const names = detectAbandonedPlayers(prev, room.players);
    if (names.length === 0) return;
    setAbandonedNames((current) => [...current, ...names.filter((name) => !current.includes(name))]);
    playSound('turn');
  }, [room, playSound]);

  useEffect(() => {
    let active = true;

    const refresh = () => {
      setConnection('connecting');
      fetchRoom(activeRoomId)
        .then((row) => {
          if (!active) return;
          setLoadError(null);
          setConnection('connected');
          acceptRow(row);
        })
        .catch((err: unknown) => {
          if (!active) return;
          const message = errorMessage(err);
          setConnection('offline');
          if (isFatalMessage(message) || versionRef.current === -1) setLoadError(message);
          else setNotice(message);
        });
    };

    refresh();
    const subscription = subscribeToRoom(
      activeRoomId,
      (version) => {
        if (version > versionRef.current) refresh();
      },
      setConnection,
      (msg) => {
        // Solo mensajes de un jugador humano de esta sala; el resto se descarta.
        if (!isAllowedChatSender(msg, roomRef.current?.players ?? [])) return;
        showChatMessage(msg);
      },
      handleRematchInvite,
    );
    subscriptionRef.current = subscription;
    const refreshTimer = window.setInterval(refresh, 15000);
    const handleOffline = () => setConnection('offline');
    window.addEventListener('focus', refresh);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', handleOffline);
    return () => {
      active = false;
      subscription.unsubscribe();
      subscriptionRef.current = null;
      if (chatTimerRef.current !== null) clearTimeout(chatTimerRef.current);
      if (rematchTimerRef.current !== null) clearTimeout(rematchTimerRef.current);
      window.clearInterval(refreshTimer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', handleOffline);
    };
  }, [activeRoomId, acceptRow, retryToken, showChatMessage, handleRematchInvite]);

  /**
   * Aviso de conexión con retardo (lógica en src/lib/connectionAlert.ts, sin
   * React, para poder probarla): solo se enseña si el estado sin conexión
   * dura más de ~3 s seguidos. Al volver a conectar se oculta de inmediato;
   * al cambiar el estado o al desmontar, el temporizador se limpia, así que
   * no hay avisos fantasma de una desconexión ya resuelta.
   */
  const connectionAlertRef = useRef<ConnectionAlert | null>(null);
  if (connectionAlertRef.current === null) {
    connectionAlertRef.current = createConnectionAlert();
  }
  useEffect(() => {
    const alert = connectionAlertRef.current;
    if (!alert) return;
    alert.update(connection, setConnectionAlertVisible);
    return () => alert.dispose();
  }, [connection]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (room || loadError) return undefined;
    const timer = window.setTimeout(() => setLoadTimedOut(true), 12000);
    return () => window.clearTimeout(timer);
  }, [room, loadError]);

  // En una sala pública en espera, el servidor arranca la partida sola cuando
  // se llena o pasan ~30 s: se consulta cada 5 s para no perderse el arranque.
  useEffect(() => {
    if (!room || room.status !== 'waiting' || !room.isPublic) return undefined;
    const timer = window.setInterval(() => {
      fetchRoom(room.id)
        .then((row) => {
          setConnection('connected');
          acceptRow(row);
        })
        .catch(() => undefined);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [room, acceptRow]);

  // El primer humano de la sala pide al servidor las jugadas de los bots; el servidor es quien las calcula.
  // Si el tick falla, se reintenta hasta 3 veces con 2,5 s de espera; el contador se
  // reinicia cuando la versión de la sala cambia (es decir, cuando alguien jugó).
  // El tick se programa en la misma ejecución en que llega el estado nuevo: antes
  // se salía sin programarlo al cambiar la versión, y el bot solo se movía con
  // el refresco de 15 s (hasta ~21 s para repartir la siguiente ronda, y nada
  // si el refresco fallaba). La limpieza del efecto cancela el temporizador
  // anterior, y el servidor rechaza ticks con versión vieja, así que no se duplica.
  useEffect(() => {
    if (!room?.state || !room.players.some(isBotPlayer)) return;
    if (room.players.find((p) => !isBotPlayer(p))?.id !== playerId) return;
    if (room.version !== botVersionRef.current) {
      botVersionRef.current = room.version;
      if (botRetries !== 0) setBotRetries(0);
    }
    const delay = botTickDelay(room.state, dealing);
    if (delay === null) return;
    const timer = setTimeout(() => {
      botTick(room.id, room.version)
        .then((row) => {
          setBotRetries(0);
          acceptRow(row);
        })
        .catch((err: unknown) => {
          setNotice(errorMessage(err));
          if (botRetries < BOT_TICK_MAX_RETRIES) {
            botRetryTimerRef.current = setTimeout(() => setBotRetries((value) => value + 1), BOT_TICK_RETRY_MS);
          }
        });
    }, delay);
    return () => {
      clearTimeout(timer);
      if (botRetryTimerRef.current !== null) {
        clearTimeout(botRetryTimerRef.current);
        botRetryTimerRef.current = null;
      }
    };
  }, [room, playerId, acceptRow, botRetries, dealing]);

  // Lo que ven los avisos de conexión (la banda de la sala en espera y las
  // mesas, vía TableNotices): mientras la desconexión es breve se muestra
  // como conectado, es decir, sin aviso.
  const shownConnection: RoomConnectionStatus = connectionAlertVisible ? connection : 'connected';

  if (loadError) {
    return (
      <StatusMessage
        message={loadError}
        onRetry={() => {
          versionRef.current = -1;
          setRoom(null);
          setLoadError(null);
          setLoadTimedOut(false);
          retryConnection();
        }}
        onLeave={onLeave}
      />
    );
  }
  if (!room) {
    if (loadTimedOut) {
      return (
        <StatusMessage
          message={t('room.loadRoomFailed')}
          onRetry={() => {
            versionRef.current = -1;
            setRoom(null);
            setLoadTimedOut(false);
            retryConnection();
          }}
          onLeave={onLeave}
        />
      );
    }
    return (
      <div className="wood-stage safe-screen flex items-center justify-center">
        <p className="text-center text-sm text-amber-100/80">{t('room.loadingRoom')}</p>
      </div>
    );
  }

  const seat = room.players.findIndex((p) => p.id === playerId);
  if (seat === -1) {
    return <StatusMessage message={t('room.notInRoom')} onLeave={onLeave} />;
  }

  const run = async (action: () => Promise<RoomRow>) => {
    setSaving(true);
    try {
      acceptRow(await action());
    } catch (err) {
      setNotice(errorMessage(err));
      fetchRoom(room.id).then(acceptRow).catch(() => undefined);
    } finally {
      setSaving(false);
    }
  };

  const startGame = () => {
    if (!canStartGame(room.game, room.players.length)) {
      setNotice(t('room.gameNeedsPlayers', { label: GAMES[room.game].playerCountLabel.toLowerCase() }));
      return;
    }
    if (room.game === 'casino' && room.players.some(isBotPlayer)) {
      setCoinOpen(true);
      return;
    }
    void run(() => requestStart(room.id));
  };

  const startSoloGame = (humanWonToss: boolean) => {
    setCoinOpen(false);
    const dealer = humanWonToss ? room.players.findIndex(isBotPlayer) : seat;
    void run(() => requestStart(room.id, dealer));
  };

  /**
   * Pedir la revancha: el servidor crea la sala nueva (o devuelve la que ya
   * se creó para esta partida) y se avisa a los demás por Broadcast. Se
   * cambia a la sala nueva y LUEGO se abandona la vieja: si se abandona
   * antes, el sondeo de la sala vieja vería la clave borrada y enseñaría
   * el error fatal "No estás en esta sala.". Si el aviso falla, la revancha
   * sigue: quien no lo recibió puede tocar Revancha y el servidor le
   * devuelve la misma sala. Si la revancha falla (sala no terminó, sin
   * conexión), se enseña el error y se sigue en la partida terminada.
   */
  const handleRematch = async () => {
    if (!state || !isGameFinished(state) || rematchBusyRef.current) return;
    rematchBusyRef.current = true;
    const oldRoom = room;
    let switched = false;
    try {
      const next = await requestRematch(oldRoom.id);
      const invite: RematchInvite = {
        code: next.code,
        game: next.game,
        fromId: playerId,
        fromName: oldRoom.players.find((p) => p.id === playerId)?.name ?? t('common.player'),
        at: Date.now(),
      };
      const sendInvite = subscriptionRef.current
        ? subscriptionRef.current.sendRematchInvite(invite)
        : Promise.resolve();
      // El aviso no bloquea el cambio de sala: 3 s como máximo, y si falla
      // es mejor esfuerzo (la revancha ya está creada).
      await Promise.race([sendInvite, new Promise<void>((resolve) => setTimeout(resolve, 3_000))]).catch(
        () => undefined,
      );
      switchRoom(next);
      switched = true;
    } catch (err) {
      setNotice(errorMessage(err));
    } finally {
      rematchBusyRef.current = false;
    }
    if (!switched) {
      // El cambio de sala no se dio (revancha fallida): no se abandona nada.
      return;
    }
    void abandonRoom(oldRoom.id).catch(() => undefined);
  };

  /**
   * Unirse a la revancha desde el aviso, con un toque y sin escribir código:
   * se entra a la sala nueva con el mismo nombre/avatar/nivel y se cambia
   * a ella; la sala vieja se abandona después, como al pedirla uno mismo.
   * Si la entrada falla (sala llena, ya arrancó, ya no existe), se quita el
   * aviso y se enseña el error.
   */
  const joinRematchInvite = async () => {
    if (!rematchInvite || joiningRematch) return;
    setJoiningRematch(true);
    const oldRoom = room;
    try {
      const next = await joinRoom(rematchInvite.code, oldRoom.players[seat]);
      switchRoom(next);
      void abandonRoom(oldRoom.id).catch(() => undefined);
    } catch (err) {
      setRematchInvite(null);
      setNotice(errorMessage(err));
    } finally {
      setJoiningRematch(false);
    }
  };

  const state = room.state;
  const info = GAMES[room.game];

  // El chat solo tiene sentido con otro humano en la mesa: contra bots no hay con quién hablar.
  const hasOtherHuman = room.players.some((player) => player.id !== playerId && !isBotPlayer(player));
  const myName = room.players.find((player) => player.id === playerId)?.name ?? '';

  // Los juegos ocupan toda la pantalla: sale, estado de conexión y avisos van dentro de su barra superior.
  if (state !== null && room.status !== 'waiting') {
    const tableProps = {
      seat,
      // El botón "Salir" de la mesa pide confirmación antes de abandonar.
      onLeave: () => setConfirmLeave(true),
      roomLabel: t('room.roomLabel', { game: info.name, code: room.code }),
      connection: shownConnection,
      onRetry: retryConnection,
      notice,
      onDealingChange: handleDealingChange,
      // Revancha online: las mesas la muestran solo en la pantalla de fin de partida.
      onRematch: handleRematch,
      resultFooter:
        // Jugar otra partida lo ofrece el anfitrión efectivo: si quien creó la
        // sala abandonó, el primer humano que queda hereda el papel.
        isGameFinished(state) && seat === hostSeat(room.players) ? (
          <button
            type="button"
            onClick={() => {
              // Salir del panel de resultados para otra partida: puede tocar
              // un interstitial (entre partidas, nunca durante el juego).
              maybeShowInterstitialOnMatchExit(true);
              startGame();
            }}
            className="btn-gold inline-flex min-h-[44px] items-center gap-2 rounded-lg px-5 py-2 text-sm font-extrabold active:scale-95"
          >
            <RotateCcw className="h-4 w-4" />
            {t('room.playAnother')}
          </button>
        ) : undefined,
    };
    return (
      <div className={`transition ${saving ? 'pointer-events-none opacity-80' : ''}`}>
        {state.game === 'casino' ? (
          <CasinoTable
            state={state}
            {...tableProps}
            onMove={(move: CasinoMove) => void run(() => sendMove(room.id, move))}
          />
        ) : state.game === 'tresydos' ? (
          <TresYDosTable
            state={state}
            {...tableProps}
            onMove={(move: TresYDosMove) => void run(() => sendMove(room.id, move))}
          />
        ) : state.game === 'robaito' ? (
          <RobaitoTable
            state={state}
            {...tableProps}
            onMove={(move: RobaitoMove) => void run(() => sendMove(room.id, move))}
          />
        ) : (
          <CagaoTable
            state={state}
            {...tableProps}
            onMove={(move: CagaoMove) => void run(() => sendMove(room.id, move))}
          />
        )}
        {/* Chat de texto: vive aquí, en la rama que envuelve las 4 mesas, así
            funciona igual en Casino, Tres y Dos, El Cagao y El Robaíto. */}
        {hasOtherHuman && <RoomChat toast={chatToast} myId={playerId} myName={myName} onSend={sendChatMessage} />}

        {/* Aviso de abandono: persiste hasta que el jugador lo cierra, para
            que no se pierda en mitad de la partida. Va en la misma banda que
            el aviso de chat, con el mismo estilo de píldora flotante. */}
        {abandonedNames.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="fixed left-1/2 top-12 z-50 flex w-[min(92vw,26rem)] -translate-x-1/2 items-center gap-2 rounded-xl bg-amber-500 px-3 py-2 text-left text-xs font-bold text-stone-900 shadow-xl ring-1 ring-amber-200/60 sm:text-sm"
          >
            <Bot className="h-4 w-4 shrink-0" aria-hidden />
            <p className="min-w-0 flex-1">{abandonNoticeText(abandonedNames)}</p>
            <button
              type="button"
              aria-label={t('room.closeNotice')}
              onClick={() => setAbandonedNames([])}
              className="flex min-h-[32px] min-w-[32px] shrink-0 items-center justify-center rounded-lg bg-black/15 text-stone-900 transition-transform active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Aviso de revancha: otro humano de la partida terminada creó una
            sala nueva y te invita a entrar con un toque, sin escribir código.
            Va debajo del aviso de abandono y en el mismo sitio que el aviso
            de chat, que se quita al llegar este para no solaparse. Después
            en el DOM que el aviso de fin de partida, así pinta por encima. */}
        {state && isGameFinished(state) && rematchInvite && (
          <div
            role="status"
            aria-live="polite"
            className="fixed left-1/2 top-[6.75rem] z-50 flex w-[min(92vw,26rem)] flex-col gap-2 rounded-xl bg-emerald-600 px-3 py-2 text-left text-xs font-bold text-white shadow-xl ring-1 ring-emerald-300/60 sm:text-sm"
          >
            <p>
              {t('room.rematchInviteText', { name: rematchInvite.fromName, game: GAMES[rematchInvite.game].name })}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={joinRematchInvite}
                disabled={joiningRematch}
                className="btn-gold min-h-[44px] flex-1 rounded-lg px-3 py-2 text-sm font-extrabold transition-transform active:scale-95 disabled:opacity-60"
              >
                {joiningRematch ? t('room.joining') : t('room.joinRematch')}
              </button>
              <button
                type="button"
                onClick={() => setRematchInvite(null)}
                className="btn-wood min-h-[44px] rounded-lg px-3 py-2 text-sm font-bold transition-transform active:scale-95"
              >
                {t('room.dismiss')}
              </button>
            </div>
          </div>
        )}

        {/* Confirmación al salir: el texto depende del caso (en curso un bot
            toma tu lugar; terminada solo se vuelve al menú). El anuncio, si
            toca, se dispara dentro de `leaveGame`, solo tras confirmar. */}
        {confirmLeave && (
          <ConfirmDialog
            {...leaveConfirmContent('online', isGameFinished(state))}
            onConfirm={leaveGame}
            onCancel={() => setConfirmLeave(false)}
            busy={leavingGame}
            busyLabel={t('room.leaving')}
          />
        )}
      </div>
    );
  }

  return (
    <div
      className="wood-stage safe-screen overflow-y-auto room-waiting-screen"
      style={{
        /* La sala muestra el fondo de menú equipado (como el menú), con el
           tinte del acento del modo por encima. Con 'madera' equipada las
           variables valen su degradado, así que se ve exactamente como
           antes: el degradado marrón era el fondo de ese tema. */
        backgroundColor: 'var(--menu-bg-color, #2a160a)',
        backgroundImage: `radial-gradient(ellipse at 50% 0%, ${GAME_ENVIRONMENTS[room.game].accent}40 0%, transparent 55%), var(--menu-bg-image, radial-gradient(ellipse at 50% 35%, #4a2a12, #1e0e05 75%))`,
        backgroundPosition: '0% 0%, center',
        backgroundRepeat: 'no-repeat',
        backgroundSize: 'auto, cover',
      }}
    >
      {/* Resplandor animado en colores de bandera sobre el fondo de la sala. */}
      <div aria-hidden className="dominican-glow" />
      <div className="room-waiting-content mx-auto w-full max-w-6xl px-3 py-2 sm:px-6 sm:py-5">
      <header className="room-waiting-header mb-2 flex items-center justify-between gap-2 sm:mb-6 sm:gap-4">
        <button
          type="button"
          onClick={() => setConfirmLeaveWaiting(true)}
          className="wood-chip inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-transform active:scale-95 sm:gap-2 sm:text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('room.leaveRoomButton')}
        </button>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="room-waiting-header-game text-xs font-bold text-amber-200/80">{info.name}</p>
            <p className="font-mono text-base font-semibold tracking-[0.3em] text-amber-50 sm:text-lg">{room.code}</p>
          </div>
          <OptionsButton />
        </div>
      </header>

      {/* Píldora fina y discreta: solo ocupa su ancho y no empuja la sala.
          Conectado se ve siempre; "Conectando..." / "Sin conexión" solo
          aparecen si la desconexión dura más de ~3 s (shownConnection). */}
      {(connection === 'connected' || connectionAlertVisible) && (
        <div
          role="status"
          aria-live="polite"
          className={`room-waiting-connection mx-auto mb-1 flex w-fit items-center justify-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-medium sm:mb-2 sm:px-3 sm:py-1 sm:text-[11px] ${
            shownConnection === 'connected'
              ? 'bg-lime-600/25 text-lime-200 ring-1 ring-lime-400/40'
              : shownConnection === 'offline'
                ? 'bg-rose-700/40 text-rose-100 ring-1 ring-rose-300/40'
                : 'bg-amber-500/25 text-amber-100 ring-1 ring-amber-300/40'
          }`}
        >
          {shownConnection === 'connected' && <Wifi className="h-3 w-3" />}
          {shownConnection === 'offline' && <WifiOff className="h-3 w-3" />}
          {shownConnection === 'connecting' && <LoaderCircle className="h-3 w-3 animate-spin" />}
          {shownConnection === 'connected' ? t('room.connected') : shownConnection === 'offline' ? t('room.offlineRetrying') : t('room.connecting')}
          {shownConnection === 'offline' && (
            <button type="button" onClick={retryConnection} className="ml-1 rounded-full bg-black/25 px-2 py-0.5 font-bold text-amber-50 underline">
              {t('common.retry')}
            </button>
          )}
        </div>
      )}

      {/* Aviso flotante, fuera del flujo: si va dentro, al aparecer empuja toda la sala hacia abajo. */}
      {notice && (
        <p role="alert" className="fixed left-1/2 top-2 z-50 w-[min(92vw,28rem)] -translate-x-1/2 rounded-xl bg-rose-700/90 px-4 py-3 text-center text-sm font-medium text-rose-50 shadow-xl ring-1 ring-rose-300/60">
          {notice}
        </p>
      )}

      {coinOpen && <CoinToss onDone={startSoloGame} />}

      <WaitingRoom room={room} myId={playerId} busy={saving} onStart={startGame} matchmaking={room.isPublic} onLeave={() => setConfirmLeaveWaiting(true)} />
    </div>
      {/* Confirmación al salir de la sala en espera: se liberará el asiento. */}
      {confirmLeaveWaiting && (
        <ConfirmDialog
          {...leaveConfirmContent('waiting', false)}
          onConfirm={leaveWaitingRoom}
          onCancel={() => setConfirmLeaveWaiting(false)}
        />
      )}
    </div>
  );
}

function StatusMessage({ message, onRetry, onLeave }: { message: string; onRetry?: () => void; onLeave: () => void }) {
  const t = useT();
  return (
    <div className="wood-stage safe-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="max-w-md text-amber-50">{message}</p>
      <div className="flex flex-wrap justify-center gap-3">
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="btn-gold min-h-[44px] rounded-lg px-5 py-2.5 text-sm font-extrabold transition-transform active:scale-95"
          >
            {t('common.retry')}
          </button>
        )}
        <button
          type="button"
          onClick={onLeave}
          className="btn-wood min-h-[44px] rounded-lg px-5 py-2.5 text-sm font-bold transition-transform active:scale-95"
        >
          {t('room.backHome')}
        </button>
      </div>
    </div>
  );
}
