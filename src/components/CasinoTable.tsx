import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { resolveAvatarCode } from './avatar/resolve';
import { Layers, Lock, Sparkles, X } from 'lucide-react';
import {
  CASINO_TARGET,
  type CasinoMove,
  type CasinoState,
  closingNeeds,
  isCaptureForced,
  nextDealerSeat,
} from '@/games/casino';
import {
  canCapture,
  captureValues,
  convertValue,
  expansionToPairsValue,
  expansionValue,
  formationValue,
  isLegalCapture,
  raiseValue,
  tableItems,
} from '@/games/casinoCapture';
import type { Card } from '@/games/cards';
import { isBotPlayer, teamOf } from '@/games/shared';
import type { ScoreLine } from '@/games/shared';
import { useGameSounds } from '@/hooks/useGameSounds';
import { useWinReward } from '@/hooks/useWinReward';
import { GAME_ENVIRONMENTS } from '@/lib/visualPrefs';
import { useNotificationsOn } from '@/lib/soundPrefs';
import CapturedPile from './CapturedPile';
import CaptureFlight from './CaptureFlight';
import CartaUI, { DorsoUI } from './CartaUI';
import ClosingZoneBanner, { type ClosingAlert } from './ClosingZoneBanner';
import DealerReveal from './DealerReveal';
import DefeatNotice from './DefeatNotice';
import RoundResultPanel from './RoundResultPanel';
import CompletionRow from './CompletionRow';
import TableBuild from './TableBuild';
import { useDealIntro } from './useDealIntro';
import VictoryCelebration from './VictoryCelebration';
import FlightLayer from './cagao/FlightLayer';
import { HandFan } from './cagao/Fans';
import PlayerSeat, { SeatPlaque } from './cagao/PlayerSeat';
import type { Point } from './cagao/types';
import TableLayout from './table/TableLayout';
import { CORNER_CHIP, LeaveButton, OptionsButton, TableNotices, TurnSound } from './table/chips';
import { teamColor } from './table/teamColors';
import { useStartHint } from './table/useStartHint';
import { seatLayout } from './table/seatLayout';
import { TB_DROP, TB_FORM, TB_MAIN } from './table/styles';
import { useDealFlights } from './table/useDealFlights';
import { centerOf, useFlights } from './table/useFlights';
import { PANEL_BUTTON_QUIET, CHIP_BUTTON } from './wood/styles';
import { useT, type TranslationKey } from '../i18n';

interface CasinoTableProps {
  state: CasinoState;
  seat: number;
  onMove: (move: CasinoMove) => void;
  /** Botón de salir dentro de la mesa (ocupa todo el viewport). */
  onLeave?: () => void;
  /** Texto de la sala o partida, visible en la hoja de cartas capturadas. */
  roomLabel?: string;
  connection?: 'connected' | 'connecting' | 'offline';
  onRetry?: () => void;
  /** Aviso de error o información pasajera. */
  notice?: string | null;
  /** Contenido extra del panel de resultados (p. ej. el botón "Jugar otra partida"). */
  resultFooter?: ReactNode;
  /** Revancha inmediata en la pantalla de fin de partida (online y sin conexión). */
  onRematch?: () => void;
  /**
   * Aviso de cuándo se está repartiendo en pantalla: mientras el reparto está activo nadie
   * juega (ni el humano, que ya lo bloquea la mesa, ni los bots, que esperan a que termine).
   */
  onDealingChange?: (dealing: boolean) => void;
}

/** Cartas de la mesa suelta y dentro de combinaciones. */
const allTableCards = (st: CasinoState): Card[] => [...st.table, ...st.builds.flatMap((b) => b.cards)];

function tableTargetAt(point: Point): string | null {
  for (const el of document.elementsFromPoint(point.x, point.y)) {
    const id = el.closest('[data-table-id]')?.getAttribute('data-table-id');
    if (id) return id;
  }
  return null;
}

function isCasinoPointCard(card: { rank: number; suit: string }): boolean {
  return card.rank === 1 || (card.suit === 'diamantes' && card.rank === 10) || (card.suit === 'picas' && card.rank === 2);
}

/**
 * Mesa del Casino. Usa el mismo esqueleto, la misma mano en abanico, los mismos vuelos de cartas y los
 * mismos sonidos que El Cagao. Se juega igual con el dedo o con el ratón: toca una carta para elegirla,
 * toca las cartas de la mesa que quieres, y pulsa el botón; o arrastra la carta a la mesa (y suéltala
 * sobre una carta de la mesa para capturarla).
 */
export default function CasinoTable({ state, seat, onMove, onLeave, roomLabel, connection, onRetry, notice, resultFooter, onRematch, onDealingChange }: CasinoTableProps) {
  const t = useT();
  const [cardId, setCardId] = useState<string | null>(null);
  const [capturedOpen, setCapturedOpen] = useState(false);
  const [tableIds, setTableIds] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [dealerOpen, setDealerOpen] = useState(state.roundNo === 1 && !state.players.some(isBotPlayer));
  // El reparto espera a que se cierre el sorteo del repartidor: así se ve repartir en pantalla
  // en vez de pasar por detrás del sorteo.
  const deal = useDealIntro(state.roundNo, state.players.length, 4, 4, !dealerOpen);
  // El reparto en pantalla también bloquea a los bots: la mesa avisa a quien la monta (sin
  // conexión o en sala) de cuándo se está repartiendo, y esa persona no pide jugadas de bot.
  useEffect(() => {
    onDealingChange?.(deal.dealing);
  }, [deal.dealing, onDealingChange]);
  const deckDisplayCount = deal.dealing
    ? state.deck.length + Math.max(0, deal.dealSteps - Math.min(deal.revealed, deal.dealSteps))
    : state.deck.length;
  const [endNoticeDismissedRound, setEndNoticeDismissedRound] = useState<number | null>(null);
  const [closingDismissedRound, setClosingDismissedRound] = useState<number | null>(null);
  const [pointCardId, setPointCardId] = useState<string | null>(null);
  const [captureFlightKey, setCaptureFlightKey] = useState<string | null>(null);
  const lastAnimatedCaptureKey = useRef<string | null>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const { flights, spawn, endFlight, registerAnchor, anchorCenter } = useFlights();
  const { playSound } = useGameSounds();
  const notificationsOn = useNotificationsOn();

  const myTurn = state.phase === 'playing' && state.turn === seat && !deal.dealing;
  // Los avisos de instrucciones salen solo al inicio de la partida (hasta que termina tu primer turno).
  const showStartHint = useStartHint(myTurn, state.roundNo, state.phase === 'gameOver');
  const card = state.hands[seat].find((c) => c.id === cardId) ?? null;
  const handAfter = card ? state.hands[seat].filter((c) => c.id !== card.id) : [];
  const items = tableItems(state.table, state.builds);
  const selectedItems = items.filter((item) => tableIds.includes(item.id));
  const selectedLoose = state.table.filter((c) => tableIds.includes(c.id));
  const selectedBuilds = state.builds.filter((build) => tableIds.includes(build.id));
  const capturedTotal = state.captured.reduce(
    (total, groups) => total + groups.reduce((groupTotal, group) => groupTotal + group.cards.length, 0),
    0,
  );
  const mustCapture = myTurn && isCaptureForced(state, seat);
  const cardCanCapture = card !== null && canCapture(card, items, seat);
  const captureReady = card !== null && isLegalCapture(card, selectedItems, seat);
  const canDrop = card !== null && selectedItems.length === 0 && !mustCapture;
  const canFormCombination = card !== null;
  const noBuildSelected = canFormCombination && selectedBuilds.length === 0;
  const sumValue = noBuildSelected ? formationValue('sum', card, selectedLoose, handAfter) : null;
  const pairsValue = noBuildSelected ? formationValue('pairs', card, selectedLoose, handAfter) : null;
  const raiseTarget =
    // Subir solo vale para sumatorias: un par no se sube, se le añaden cartas del mismo valor (Ampliar).
    canFormCombination && selectedBuilds.length === 1 && selectedLoose.length === 0 && selectedBuilds[0].kind === 'sum'
      ? selectedBuilds[0]
      : null;
  const raisedValue = raiseTarget && card ? raiseValue(card, raiseTarget, handAfter) : null;
  const expandTarget =
    // Ampliar vale con cartas sueltas, y también con la carta sola sobre un par del mismo valor.
    canFormCombination && selectedBuilds.length === 1 && (selectedLoose.length > 0 || selectedBuilds[0].kind === 'pairs')
      ? selectedBuilds[0]
      : null;
  // Si la combinación es del compañero, es él quien guarda la carta para
  // llevársela: no hace falta tener otra en la mano para convertirla en pares.
  // (Ampliar un par no necesita este permiso: el par mantiene su valor y lo
  // puede llevarse cualquiera que tenga una.)
  const partnerRaiseBuild =
    raiseTarget !== null && raiseTarget.owner !== seat && teamOf(raiseTarget.owner) === teamOf(seat);
  const expandedPairsValue = expandTarget && card
    ? expansionToPairsValue(card, expandTarget, selectedLoose, handAfter)
    : null;
  const expandedValue = expandTarget && card
    ? expandedPairsValue ?? expansionValue(card, expandTarget, selectedLoose, handAfter)
    : null;
  const convertedValue = raiseTarget && card ? convertValue(card, raiseTarget, handAfter, partnerRaiseBuild) : null;
  const mergeCard =
    sumValue !== null
      ? (state.table.find((c) => captureValues(c).includes(sumValue) && !tableIds.includes(c.id)) ?? null)
      : null;
  const nextDealer = nextDealerSeat(state);
  const showEndNotice = state.phase === 'gameOver' && endNoticeDismissedRound !== state.roundNo;
  const iWon = state.winnerTeam === teamOf(seat);
  const winReward = useWinReward(state, seat);
  const myTeam = teamOf(seat);
  // Nombre del equipo ("A y B"): la lógica compartida lo une siempre con "y", así que se
  // compone aquí para que la conjunción siga el idioma elegido.
  const teamLabel = (team: number): string =>
    state.players
      .filter((_, s) => teamOf(s) === team)
      .map((player) => player.name)
      .reduce((acc, name) => (acc ? t('casino.teamAnd', { first: acc, second: name }) : name), '');
  // Líneas de puntuación: la lógica compartida las genera en español; se mapean aquí por
  // su texto exacto (etiqueta y detalle) para mostrarlas en el idioma elegido.
  const scoreLabelKey: Record<string, TranslationKey> = {
    'Mayoría de cartas': 'casino.scoreCardsMajority',
    'Gran Casino': 'casino.scoreBigCasino',
    'Dueño': 'casino.scoreLittleCasino',
    'Mayoría de picas': 'casino.scoreSpadesMajority',
    Ases: 'casino.scoreAces',
    Viraos: 'casino.scoreSweeps',
  };
  const translateScoreDetail = (detail: string | undefined): string | undefined => {
    if (!detail) return detail;
    const notCounted = ' · no cuenta en el cierre';
    if (detail.endsWith(notCounted)) {
      const core = translateScoreDetail(detail.slice(0, -notCounted.length)) ?? '';
      return t('casino.scoreNotCounted', { detail: core });
    }
    if (detail === '10 de diamantes') return t('casino.scoreTenOfDiamonds');
    if (detail === '2 de picas') return t('casino.scoreTwoOfSpades');
    if (detail === '1 mesa limpia · 1 punto cada una') return t('casino.scoreSweepDetailOne');
    let match = /^(\d+) de (\d+) cartas$/.exec(detail);
    if (match) return t('casino.scoreCardsOfTotal', { count: match[1], total: match[2] });
    match = /^(\d+) de (\d+) picas$/.exec(detail);
    if (match) return t('casino.scoreSpadesOfTotal', { count: match[1], total: match[2] });
    match = /^(\d+) de 4 · 1 punto cada uno$/.exec(detail);
    if (match) return t('casino.scoreAcesDetail', { count: match[1] });
    match = /^(\d+) mesas limpias · 1 punto cada una$/.exec(detail);
    if (match) return t('casino.scoreSweepDetailMany', { count: match[1] });
    return detail;
  };
  const translatedLines = state.summary?.lines.map((teamLines) =>
    teamLines.map((line) => ({
      ...line,
      label: scoreLabelKey[line.label] ? t(scoreLabelKey[line.label]) : line.label,
      detail: translateScoreDetail(line.detail),
    })),
  ) as [ScoreLine[], ScoreLine[]] | undefined;
  const closingAlerts: ClosingAlert[] = [0, 1].flatMap((team) => {
    const needs = closingNeeds(state.scores[team]);
    if (!needs) return [];
    const entered = state.summary !== null && (state.summary.needs?.[team] ?? null) === null;
    return [{ team: teamLabel(team), score: state.scores[team], needs, entered }];
  });
  const showClosingAlert =
    notificationsOn &&
    closingAlerts.length > 0 &&
    state.phase !== 'gameOver' &&
    !deal.dealing &&
    closingDismissedRound !== state.roundNo;

  const captureNotice = state.lastCapture;
  const currentCaptureKey = captureNotice
    ? `${state.roundNo}:${captureNotice.seat}:${captureNotice.card.id}:${captureNotice.capturedCount}:${captureNotice.virao ? 'v' : 'n'}`
    : null;

  useEffect(() => {
    if (!currentCaptureKey || currentCaptureKey === lastAnimatedCaptureKey.current) return;
    lastAnimatedCaptureKey.current = currentCaptureKey;
    setCaptureFlightKey(currentCaptureKey);
    // Barrido de mesa: suena distinto al de una captura normal.
    if (currentCaptureKey.endsWith(':v')) playSound('virao');
    const timer = window.setTimeout(() => setCaptureFlightKey(null), 950);
    return () => window.clearTimeout(timer);
  }, [currentCaptureKey, playSound]);

  /* ------------------------- reparto, vuelos y sonidos ------------------------- */

  const tableCardAt = useCallback((index: number) => state.table[index] ?? null, [state.table]);
  useDealFlights({
    deal,
    roundKey: state.roundNo,
    seats: state.players.length,
    cardsPerHand: 4,
    deckRef,
    boardRef,
    anchorCenter,
    spawn,
    tableCardAt,
    playSound,
  });

  // Jugadas de los demás: su carta vuela del asiento al tablero y, si capturan, se llevan las cartas a su asiento.
  const previous = useRef(state);
  useEffect(() => {
    const before = previous.current;
    previous.current = state;
    if (before === state || before.roundNo !== state.roundNo) return;
    let actor = -1;
    state.hands.forEach((hand, s) => {
      if (s !== seat && hand.length < before.hands[s].length) actor = s;
    });
    if (actor === -1) return;
    const board = centerOf(boardRef.current);
    const from = anchorCenter(actor);
    if (!board || !from) return;

    const nowCards = allTableCards(state);
    const nowIds = new Set(nowCards.map((c) => c.id));
    const beforeCards = allTableCards(before);
    const beforeIds = new Set(beforeCards.map((c) => c.id));
    const capture = state.lastCapture;
    const isNewCapture =
      capture !== null &&
      capture.seat === actor &&
      (before.lastCapture === null ||
        before.lastCapture.card.id !== capture.card.id ||
        before.lastCapture.capturedCount !== capture.capturedCount);

    if (isNewCapture && capture) {
      spawn([{ from, to: board, card: capture.card, heightVar: '--ch', durationMs: 420, plain: true }]);
      beforeCards
        .filter((c) => !nowIds.has(c.id))
        .slice(0, 10)
        .forEach((c, i) =>
          spawn([{ from: board, to: from, card: c, heightVar: '--ph', durationMs: 460, delayMs: 440 + i * 45, plain: true }]),
        );
      playSound('pairMatch');
    } else {
      nowCards
        .filter((c) => !beforeIds.has(c.id))
        .slice(0, 2)
        .forEach((c) => spawn([{ from, to: board, card: c, heightVar: '--ch', durationMs: 420, plain: true }]));
      playSound('cardSlide');
    }
  }, [state, seat, spawn, anchorCenter, playSound]);

  // Fin de la partida: ganaste o perdiste.
  useEffect(() => {
    if (state.phase !== 'gameOver') return;
    const timer = window.setTimeout(() => playSound(iWon ? 'win' : 'lose'), 500);
    return () => window.clearTimeout(timer);
  }, [state.phase, state.roundNo, iWon, playSound]);

  // Aviso de turno: suena solo cuando el turno pasa a ser tuyo (no al montar la mesa).
  const wasMyTurn = useRef<boolean | null>(null);
  useEffect(() => {
    if (wasMyTurn.current === false && myTurn) playSound('turn');
    wasMyTurn.current = myTurn;
  }, [myTurn, playSound]);

  /** Mi jugada: la carta vuela de la mano al tablero y, si capturo, las cartas de la mesa vuelan hacia mí. */
  const flyMyMove = (played: Card, captured: { id: string; cards: Card[] }[]) => {
    const board = centerOf(boardRef.current);
    const from =
      centerOf(document.querySelector(`[data-hand-id="${played.id}"]`)) ?? anchorCenter(seat);
    const mine = anchorCenter(seat);
    if (board && from) spawn([{ from, to: board, card: played, heightVar: '--ch', durationMs: 420, plain: true }]);
    if (mine) {
      captured
        .flatMap((item) => {
          const origin = centerOf(document.querySelector(`[data-table-id="${item.id}"]`)) ?? board;
          return item.cards.map((c) => ({ c, origin }));
        })
        .slice(0, 10)
        .forEach(({ c, origin }, i) => {
          if (origin) {
            spawn([{ from: origin, to: mine, card: c, heightVar: '--ph', durationMs: 460, delayMs: 440 + i * 45, plain: true }]);
          }
        });
    }
    playSound(captured.length > 0 ? 'pairMatch' : 'cardSlide');
  };

  const reset = () => {
    setCardId(null);
    setTableIds([]);
  };

  const pickCard = (id: string): boolean => {
    if (!myTurn) return false;
    setCardId((prev) => (prev === id ? null : id));
    setTableIds([]);
    return true;
  };

  const pickTableItem = (id: string) => {
    if (!myTurn || !card) return;
    setTableIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  };

  const submit = (move: CasinoMove, played: Card, captured: typeof selectedItems = []) => {
    flyMyMove(played, captured);
    onMove(move);
    reset();
  };

  const dropCard = (played: Card) => {
    if (isCasinoPointCard(played)) {
      setPointCardId(played.id);
      window.setTimeout(() => setPointCardId(null), 1000);
    }
    submit({ type: 'play', cardId: played.id, captureIds: [] }, played);
  };

  const capture = () => {
    if (card) submit({ type: 'play', cardId: card.id, captureIds: tableIds }, card, selectedItems);
  };
  const drop = () => {
    if (card) dropCard(card);
  };
  const buildSum = () => {
    if (card) submit({ type: 'build', cardId: card.id, kind: 'sum', tableIds: selectedLoose.map((c) => c.id) }, card);
  };
  const buildPairs = () => {
    if (card) submit({ type: 'build', cardId: card.id, kind: 'pairs', tableIds: selectedLoose.map((c) => c.id) }, card);
  };
  const raise = () => {
    if (card && raiseTarget) submit({ type: 'raise', cardId: card.id, buildId: raiseTarget.id }, card);
  };
  const expand = () => {
    if (card && expandTarget) {
      submit({ type: 'expand', cardId: card.id, buildId: expandTarget.id, tableIds: selectedLoose.map((c) => c.id) }, card);
    }
  };
  const convert = () => {
    if (card && raiseTarget) submit({ type: 'convert', cardId: card.id, buildId: raiseTarget.id }, card);
  };
  const buildSumAndPairs = () => {
    if (card && mergeCard) {
      submit(
        { type: 'build', cardId: card.id, kind: 'sum', tableIds: selectedLoose.map((c) => c.id), mergeId: mergeCard.id },
        card,
      );
    }
  };

  /** Soltar una carta sobre la mesa: si la sueltas sobre una carta de la mesa, intenta capturarla; si no, la tira. */
  const dropOnBoard = (played: Card, point: Point): boolean => {
    if (!myTurn) return false;
    const targetId = tableTargetAt(point);
    let ids = played.id === cardId ? tableIds : [];
    if (targetId && !ids.includes(targetId)) ids = [...ids, targetId];
    const chosen = items.filter((item) => ids.includes(item.id));
    if (chosen.length > 0) {
      if (isLegalCapture(played, chosen, seat)) {
        submit({ type: 'play', cardId: played.id, captureIds: ids }, played, chosen);
        return true;
      }
      // Captura no válida: la carta queda elegida con esa selección para que el aviso explique por qué.
      setCardId(played.id);
      setTableIds(ids);
      return false;
    }
    if (mustCapture) {
      setCardId(played.id);
      setTableIds([]);
      return false;
    }
    dropCard(played);
    return true;
  };

  const hint = (() => {
    if (state.phase !== 'playing') return '';
    if (deal.dealing) {
      if (deal.dealingTo === null) return t('casino.shuffling');
      if (deal.dealingTo === 'table') return t('casino.placingTable');
      return t('casino.dealingTo', { name: state.players[deal.dealingTo].name });
    }
    if (!myTurn) return t('casino.turnOf', { name: state.players[state.turn].name });
    if (!card) return mustCapture ? t('casino.mustCaptureChoose') : t('casino.chooseCard');
    if (captureReady) return t('casino.captureReady');
    if (expandedValue !== null) {
      if (expandTarget?.kind === 'pairs') {
        return selectedLoose.length === 0
          ? t('casino.addToPair', { value: expandedValue })
          : t('casino.stackOnPair', { value: expandedValue });
      }
      return t('casino.expandBuild', { value: expandedValue });
    }
    if (raisedValue !== null) return t('casino.raiseBuild', { value: raisedValue });
    if (convertedValue !== null) {
      return raiseTarget?.kind === 'pairs'
        ? t('casino.addToPairs', { value: convertedValue })
        : t('casino.convertToPairs', { value: convertedValue });
    }
    if (sumValue !== null && mergeCard) {
      return t('casino.sumAndPair', { value: sumValue });
    }
    if (sumValue !== null) return t('casino.makeSum', { value: sumValue });
    if (pairsValue !== null) return t('casino.makePairs', { value: pairsValue });
    if (selectedItems.length > 0) return t('casino.invalidSelection');
    if (mustCapture) {
      return cardCanCapture ? t('casino.mustCapturePick') : t('casino.cannotTake');
    }
    return t('casino.dropOrBuild');
  })();

  // Con muchos grupos en la mesa las cartas se achican solas para que nada quede fuera de pantalla.
  const mesaWeight = state.table.length + state.builds.length * 2.2;
  const mesaVars = (
    mesaWeight > 16
      ? { '--mesa-h': '9.5dvh', '--mesa-h-sm': '9.5dvh' }
      : mesaWeight > 10
        ? { '--mesa-h': '11.8dvh', '--mesa-h-sm': '11.8dvh' }
        : { '--mesa-h': '15.1dvh', '--mesa-h-sm': '15.1dvh' }
  ) as CSSProperties;

  const statusText =
    state.phase === 'gameOver'
      ? t('casino.statusEnd')
      : state.phase === 'roundEnd'
        ? t('casino.statusRoundEnd')
        : deal.dealing
          ? t('casino.statusDealing')
          : '';
  const turnLabel =
    state.phase === 'playing' && !deal.dealing
      ? state.turn === seat
        ? t('casino.yourTurn')
        : state.players[state.turn].name
      : statusText;
  const handAll = state.hands[seat];
  const shownHand = useMemo(
    () => handAll.filter((_, i) => deal.isHandDealt(seat, i)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handAll, deal.dealing, deal.revealed, seat],
  );
  const dealtCount = (s: number) => state.hands[s].filter((_, i) => deal.isHandDealt(s, i)).length;
  const layout = useMemo(() => seatLayout(state.players.length, seat), [state.players.length, seat]);
  const showRaise = raiseTarget !== null;
  const showExpand = expandTarget !== null;
  const showFormation = !showRaise && !showExpand;
  const playing = state.phase === 'playing';
  const playableIds = useMemo(
    () => new Set(myTurn ? shownHand.filter((c) => canCapture(c, items, seat)).map((c) => c.id) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [myTurn, shownHand, state.table, state.builds, seat],
  );
  // Cartas de puntos en la mano (10♦, 2♠ y ases): aro dorado permanente.
  const pointCardIds = useMemo(
    () => new Set(shownHand.filter(isCasinoPointCard).map((c) => c.id)),
    [shownHand],
  );
  const selectedIds = useMemo(() => new Set(cardId ? [cardId] : []), [cardId]);
  const mineRef = useCallback((el: HTMLDivElement | null) => registerAnchor(seat, el), [registerAnchor, seat]);

  const renderSeat = (s: number, side: 'left' | 'top' | 'right') => (
    <PlayerSeat
      key={s}
      side={side}
      seat={s}
      name={state.players[s].name}
      avatar={resolveAvatarCode(state.players[s], s === seat)}
      photoUrl={state.players[s].photoUrl}
      count={dealtCount(s)}
      isTurn={playing && !deal.dealing && state.turn === s}
      isVictim={false}
      out={false}
      pickable={false}
      onPick={() => undefined}
      registerAnchor={registerAnchor}
      team={teamColor(teamOf(s), myTeam)}
      level={state.players[s].level}
    />
  );

  /** Tarjeta de puntuación de un equipo (flanquea al asiento de arriba en la fila de rivales), con el color de su equipo. */
  const scoreChip = (team: 0 | 1) => {
    const color = teamColor(team, myTeam);
    const needs = closingNeeds(state.scores[team]);
    const progress = Math.min(100, (state.scores[team] / CASINO_TARGET) * 100);
    return (
      <div
        key={`score-${team}`}
        title={teamLabel(team)}
        style={{ boxShadow: `inset 0 0 0 2px ${color.main}, inset 0 -4px 8px rgb(0 0 0 / 0.45), 0 3px 8px rgb(0 0 0 / 0.5)` }}
        className="wood-block pointer-events-none relative z-30 flex w-[clamp(96px,15dvw,136px)] shrink-0 flex-col rounded-lg px-1.5 py-0.5"
      >
        <span className="flex items-center justify-between gap-1 text-[12px] font-semibold leading-tight text-amber-100">
          <span className="flex min-w-0 items-center gap-1 truncate">
            <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color.main }} />
            {/* El candado siempre ocupa su hueco: si aparece solo al entrar en cierre, la etiqueta se mueve. */}
            <Lock
              className={`h-2.5 w-2.5 shrink-0 text-amber-300 ${needs ? '' : 'invisible'}`}
              aria-label={needs ? t('casino.closingRequired') : undefined}
            />
            <span className="truncate">{t(color.labelKey)}</span>
          </span>
          <span className="flex shrink-0 items-center gap-0.5 tabular-nums text-amber-300">
            <Sparkles className="h-2.5 w-2.5" aria-hidden />
            {state.viraos[team]}
          </span>
        </span>
        <span className="flex items-baseline gap-0.5 leading-none">
          <span className="text-sm font-extrabold tabular-nums text-amber-50">{state.scores[team]}</span>
          <span className="text-[12px] text-amber-200/70">/{CASINO_TARGET}</span>
        </span>
        <span className="mt-0.5 h-1 overflow-hidden rounded-full bg-black/40">
          <span
            className="block h-full rounded-full transition-all duration-500"
            style={{ width: `${progress}%`, backgroundColor: color.main }}
          />
        </span>
      </div>
    );
  };

  return (
    <TableLayout
      vars={{ '--ch': 'clamp(54px, 21.3dvh, var(--ch-max, 143px))' } as CSSProperties}
      // Mismas columnas laterales que los demás modos (16%): con 17% el tablero de Casino medía
      // 15 px menos de ancho que el de Tres y Dos, El Cagao y El Robaíto a igualdad de pantalla.
      sideCols="16%"
      accent={GAME_ENVIRONMENTS[state.game].accent}
      centerRef={boardRef}
      bottomCenterRef={mineRef}
      controlsLeft={
        <>
          <LeaveButton onLeave={onLeave} />
          <button
            type="button"
            onClick={() => setCapturedOpen(true)}
            aria-label={t('casino.capturedCount', { count: capturedTotal })}
            // En pantallas muy estrechas se oculta: con Salir + este chip + el chip del mazo +
            // la píldora + el engranaje la barra no cabe y este chip se montaba sobre el del
            // mazo. El puntaje sigue visible en los paneles Nosotros/Ellos.
            className={`${CORNER_CHIP} w-[4.5rem] justify-center max-[480px]:hidden`}
          >
            <Layers className="h-4 w-4" aria-hidden />
            {capturedTotal}
          </button>
        </>
      }
      // Los paneles de puntos flanquean al asiento de arriba en su propio carril: antes vivían en la
      // misma fila estrecha que el asiento y la píldora, y el panel "Nosotros" se comía la ficha de
      // capturadas mientras "Tu turno" tapaba el texto de "Ellos".
      topSeats={
        <>
          {scoreChip(myTeam as 0 | 1)}
          {layout.top.map((s) => renderSeat(s, 'top'))}
          {scoreChip((1 - myTeam) as 0 | 1)}
        </>
      }
      controlsCenter={
        <>
          <span className={`${CORNER_CHIP} w-[4.5rem] cursor-default justify-center`} title={t('casino.deckCountTitle', { count: deckDisplayCount })}>
            <Layers className="h-4 w-4 text-amber-300" aria-hidden />
            {deckDisplayCount}
          </span>
          <TurnSound label={turnLabel} myTurn={myTurn} />
        </>
      }
      controlsRight={<OptionsButton />}
      hint={
        playing && showStartHint && hint ? (
          <p className="pointer-events-none max-w-full rounded-full bg-black/55 px-3 py-0.5 text-center text-[11px] font-medium leading-tight text-amber-50 ring-1 ring-white/10 sm:text-xs">
            {hint}
          </p>
        ) : undefined
      }
      left={layout.left !== null && renderSeat(layout.left, 'left')}
      right={layout.right !== null && renderSeat(layout.right, 'right')}
      center={
        <>
          {/* Tablero de madera en perspectiva 2.5D: solo el fondo se inclina; las cartas quedan planas para tocarlas bien. */}
          <div aria-hidden className="pointer-events-none absolute inset-0 [perspective:1100px]">
            <div
              className={`cagao-board absolute inset-0 rounded-[3.5%] [transform-origin:50%_100%] [transform:rotateX(16deg)] ${
                dragging && myTurn ? 'cagao-board-drop' : ''
              }`}
            />
          </div>
          <div
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-1/2 aspect-square h-[min(70%,22dvh)] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-amber-200/30"
          />

          {/* Mazo: de aquí salen las cartas del reparto. El contador vive en su ficha de la barra de
              controles, no pintado sobre el dorso (encima del dibujo se leía mal y tapaba la carta). */}
          <div
            ref={deckRef}
            title={t('casino.deckTitle', { count: deckDisplayCount })}
            className="absolute left-[3%] top-1/2 z-10 -translate-y-1/2"
          >
            <span className="relative block rounded-lg shadow-[2px_2px_0_rgba(255,255,255,0.18),4px_4px_0_rgba(255,255,255,0.1)]">
              <DorsoUI className="h-[clamp(34px,12dvh,76px)]" />
            </span>
          </div>

          {/* Cartas y combinaciones de la mesa: se reacomodan solas sin desbordarse */}
          <div
            style={mesaVars}
            className="absolute inset-x-[15%] bottom-[24%] top-[14%] z-10 flex flex-wrap content-center items-center justify-center gap-x-2 gap-y-3 overflow-visible"
          >
            {state.table.length === 0 && state.builds.length === 0 && !deal.dealing && (
              <p className="rounded-full bg-black/45 px-3 py-1 text-center text-sm text-amber-100/90">{t('casino.emptyTable')}</p>
            )}
            {state.table.map((c, i) =>
              deal.isTableDealt(i) ? (
                <div
                  key={c.id}
                  data-table-id={c.id}
                  className={`${c.id === pointCardId ? 'animate-point-drop ' : ''}relative rounded-xl ${isCasinoPointCard(c) ? 'point-card-ring' : ''}`}
                >
                  <CartaUI
                    card={c}
                    size="mesa"
                    isSelected={tableIds.includes(c.id)}
                    isDisabled={!myTurn}
                    onClick={() => pickTableItem(c.id)}
                  />
                  {c.id === pointCardId && (
                    <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap btn-gold rounded-full px-2 py-1 text-[10px] font-extrabold shadow-md">
                      {t('casino.pointCard')}
                    </span>
                  )}
                </div>
              ) : null,
            )}
            {state.builds.map((b) => (
              <div key={b.id} data-table-id={b.id} className="contents">
                <TableBuild
                  build={b}
                  selected={tableIds.includes(b.id)}
                  disabled={!myTurn}
                  onSelect={() => pickTableItem(b.id)}
                  team={teamColor(teamOf(b.owner), myTeam)}
                />
              </div>
            ))}
          </div>

          {captureNotice && captureFlightKey === currentCaptureKey && (
            <CaptureFlight
              playerName={state.players[captureNotice.seat]?.name ?? t('common.player')}
              card={captureNotice.card}
              capturedCount={captureNotice.capturedCount}
              virao={captureNotice.virao}
              team={teamColor(teamOf(captureNotice.seat), myTeam)}
            />
          )}
        </>
      }
      bottomLeft={
        <SeatPlaque
          name={state.players[seat].name}
          avatar={resolveAvatarCode(state.players[seat], true)}
          photoUrl={state.players[seat].photoUrl}
          isTurn={myTurn}
          out={false}
          isMe
          team={teamColor(myTeam, myTeam)}
          level={state.players[seat].level}
        />
      }
      bottomCenter={
        <HandFan
          cards={shownHand}
          heightVar="--ch"
          avail="min(54dvw, 600px)"
          plain
          selectedIds={selectedIds}
          playableIds={playableIds}
          pointCardIds={pointCardIds}
          interactive={myTurn}
          canDrag={() => myTurn}
          dropRef={boardRef}
          onTap={(c) => pickCard(c.id)}
          onDrop={dropOnBoard}
          onDragStart={(c) => {
            if (c.id !== cardId) {
              setCardId(c.id);
              setTableIds([]);
            }
          }}
          onDraggingChange={setDragging}
        />
      }
      bottomRight={
        playing ? (
          <div className="grid w-full grid-cols-2 gap-1">
            <button type="button" onClick={capture} disabled={!captureReady} data-gp-action="primary" className={TB_MAIN}>
              {t('casino.capture')}
            </button>
            {showRaise && (
              <>
                <button type="button" onClick={raise} disabled={raisedValue === null} className={TB_FORM}>
                  {t('casino.raise')}
                </button>
                <button type="button" onClick={convert} disabled={convertedValue === null} className={TB_FORM}>
                  {t('casino.convert')}
                </button>
              </>
            )}
            {showExpand && (
              <button type="button" onClick={expand} disabled={expandedValue === null} className={TB_FORM}>
                {t('casino.expand')}
              </button>
            )}
            {showFormation && (
              <>
                <button type="button" onClick={buildSum} disabled={sumValue === null} className={TB_FORM}>
                  {t('casino.sum')}
                </button>
                {mergeCard && (
                  <button type="button" onClick={buildSumAndPairs} title={t('casino.sumPlusPairTitle')} className={TB_FORM}>
                    {t('casino.sumPlusPair')}
                  </button>
                )}
                <button type="button" onClick={buildPairs} disabled={pairsValue === null} className={TB_FORM}>
                  {t('casino.makePair')}
                </button>
              </>
            )}
            <button type="button" onClick={drop} disabled={!canDrop || !card} data-gp-action="secondary" className={TB_DROP}>
              {t('casino.drop')}
            </button>
          </div>
        ) : null
      }
      overlays={
        <>
          {dealerOpen && (
            <DealerReveal players={state.players} dealer={state.dealer} onDone={() => setDealerOpen(false)} />
          )}
          {showEndNotice &&
            (iWon ? (
              <VictoryCelebration
                rewardCoins={iWon ? (winReward?.coins ?? null) : null}
                xpGain={iWon ? (winReward?.xpGain ?? null) : null}
                onRematch={onRematch}
                onContinue={() => setEndNoticeDismissedRound(state.roundNo)}
              />
            ) : (
              <DefeatNotice onRematch={onRematch} onContinue={() => setEndNoticeDismissedRound(state.roundNo)} />
            ))}
          {showClosingAlert && (
            <ClosingZoneBanner alerts={closingAlerts} onDismiss={() => setClosingDismissedRound(state.roundNo)} />
          )}

          {capturedOpen && (
            <div
              className="fixed inset-0 z-[60] flex items-center justify-center bg-black/65 p-3"
              onClick={() => setCapturedOpen(false)}
            >
              <div
                role="dialog"
                aria-label={t('casino.capturedCards')}
                className="wood-panel max-h-[85dvh] w-full max-w-2xl overflow-y-auto p-4"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="mb-3 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-extrabold">{t('casino.capturedCards')}</h2>
                    {roomLabel && <p className="text-xs text-amber-200/70">{roomLabel}</p>}
                  </div>
                  <button type="button" onClick={() => setCapturedOpen(false)} aria-label={t('common.close')} className={CHIP_BUTTON}>
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {([0, 1] as const).map((team) => (
                    <CapturedPile key={team} title={teamLabel(team)} groups={state.captured[team]} />
                  ))}
                </div>
              </div>
            </div>
          )}

          {state.summary && state.phase !== 'playing' && !showEndNotice && (
            <div className="casino-round-result-overlay fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/65 p-2 sm:p-3">
              <div className="casino-round-result-frame max-h-[calc(100dvh_-_var(--sat)_-_var(--sab)_-_1rem)] w-full max-w-3xl space-y-2 overflow-y-auto sm:space-y-3">
                <RoundResultPanel
                  title={
                    state.phase === 'gameOver' && state.winnerTeam !== null
                      ? t('casino.teamWon', { team: teamLabel(state.winnerTeam) })
                      : t('casino.roundResult', { round: state.roundNo })
                  }
                  lines={translatedLines ?? state.summary.lines}
                  totals={state.summary.totals}
                  teamNames={[teamLabel(0), teamLabel(1)]}
                  compact
                  onNextRound={state.phase === 'roundEnd' && seat === nextDealer ? () => onMove({ type: 'nextRound' }) : undefined}
                  waitingFor={state.phase === 'roundEnd' ? state.players[nextDealer].name : undefined}
                />
                <CompletionRow
                  show={
                    state.phase === 'gameOver' &&
                    (winReward?.completed.length ?? 0) + (winReward?.achievements.length ?? 0) > 0
                  }
                />
                {resultFooter && <div className="flex justify-center">{resultFooter}</div>}
                {onLeave && state.phase === 'gameOver' && (
                  <div className="flex justify-center">
                    <button type="button" onClick={onLeave} className={PANEL_BUTTON_QUIET}>
                      {t('common.exit')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <FlightLayer flights={flights} onDone={endFlight} />
          <TableNotices connection={connection} notice={notice} onRetry={onRetry} />
        </>
      }
    />
  );
}
