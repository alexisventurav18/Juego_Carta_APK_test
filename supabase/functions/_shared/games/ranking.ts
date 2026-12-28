import { randomInt } from './cards.ts';
import type { GameState } from './index.ts';
import { teamOf, type GameId } from './shared.ts';

/*
 * Ranking, temporadas y torneos: reglas puras del lado del servidor.
 *
 * - Puntos por partida: los mismos valores que las monedas por ganar
 *   (Casino 100, Tres y Dos 80, Robaíto 70, Cagao 60); empate la mitad,
 *   derrota 0. Solo suman los jugadores humanos (los bots no tienen perfil).
 * - Temporada: el mes en America/Santo_Domingo ('YYYY-MM').
 * - Torneo: cada fin de semana, de sábado 00:00 a domingo 23:59 en
 *   America/Santo_Domingo (sábado 04:00 UTC a lunes 04:00 UTC, porque la
 *   isla no tiene horario de verano). El juego rota cada fin de semana:
 *   casino -> tresydos -> cagao -> robaito, contando semanas continuas
 *   desde el sábado 2026-12-26 (Casino). Contar por semana ISO repetía
 *   modo en el cambio de año (semana 53 de 2026 y semana 1 de 2027
 *   daban el mismo resto), así que la cuenta es continua y sin reinicio.
 */

export const RANK_POINTS: Record<GameId, number> = { casino: 100, tresydos: 80, robaito: 70, cagao: 60 };

export type MatchOutcome = 'win' | 'tie' | 'loss';

/** Puntos de ranking (y de torneo) por resultado en ese juego. */
export function pointsFor(game: GameId, outcome: MatchOutcome): number {
  const total = RANK_POINTS[game];
  if (outcome === 'win') return total;
  if (outcome === 'tie') return total / 2;
  return 0;
}

/** Premios en monedas para los 3 primeros (temporada y torneo). */
export const PRIZES = [500, 300, 150] as const;

/** Monedas por quedar en ese puesto (1-3); 0 fuera del podio. */
export function prizeForPlace(place: number): number {
  return place >= 1 && place <= 3 ? PRIZES[place - 1] : 0;
}

/** Alfabeto del código de amigo: sin 0/O/1/I para que no se confunda al dictarlo. */
export const FRIEND_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const FRIEND_CODE_LENGTH = 6;

/** Código de amigo de 6 caracteres, aleatorio con crypto. */
export function makeFriendCode(): string {
  let code = '';
  for (let i = 0; i < FRIEND_CODE_LENGTH; i++) code += FRIEND_CODE_ALPHABET[randomInt(FRIEND_CODE_ALPHABET.length)];
  return code;
}

/** America/Santo_Domingo es UTC-4 todo el año (sin horario de verano). */
const AST_OFFSET_MS = -4 * 60 * 60 * 1000;

interface AstParts {
  year: number;
  month: number;
  day: number;
  weekday: number;
}

/** Año/mes/día/día de semana de esa fecha en Santo Domingo. */
function astParts(date: Date): AstParts {
  const ast = new Date(date.getTime() + AST_OFFSET_MS);
  return {
    year: ast.getUTCFullYear(),
    month: ast.getUTCMonth(),
    day: ast.getUTCDate(),
    weekday: ast.getUTCDay(),
  };
}

/** Temporada de esa fecha: 'YYYY-MM' en Santo Domingo. */
export function seasonId(date: Date): string {
  const { year, month } = astParts(date);
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

/** Temporada anterior a la de esa fecha (la última completada). */
export function previousSeasonId(date: Date): string {
  const { year, month } = astParts(date);
  const prev = month === 0 ? { year: year - 1, month: 11 } : { year, month: month - 1 };
  return `${prev.year}-${String(prev.month + 1).padStart(2, '0')}`;
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Sábado ancla de la rotación: 2026-12-26 00:00 AST (04:00 UTC) fue
 * Casino, y cada sábado siguiente avanza un modo. Contar semanas
 * continuas desde aquí (también hacia atrás) reproduce la rotación
 * histórica y nunca repite modo en el cambio de año.
 */
const ROTATION_ANCHOR_SATURDAY_MS = Date.UTC(2026, 11, 26, 4);

/** Índice de rotación (0-3) del sábado que empieza en `saturdayStart`. */
function rotationIndex(saturdayStart: number): number {
  const weeks = Math.round((saturdayStart - ROTATION_ANCHOR_SATURDAY_MS) / WEEK_MS);
  return ((weeks % TOURNAMENT_GAMES.length) + TOURNAMENT_GAMES.length) % TOURNAMENT_GAMES.length;
}

export const TOURNAMENT_GAMES: GameId[] = ['casino', 'tresydos', 'cagao', 'robaito'];

export type TournamentStatus = 'upcoming' | 'active' | 'finished';

export interface TournamentInfo {
  id: string;
  game: GameId;
  /** Inicio de la ventana (sábado 00:00 AST), en milisegundos desde epoch. */
  startsAt: number;
  /** Fin de la ventana (lunes 00:00 AST, exclusivo), en milisegundos desde epoch. */
  endsAt: number;
  status: TournamentStatus;
}

/** Milisegundos desde epoch del sábado 00:00 AST de esa fecha (el sábado más reciente). */
function saturdayStartMs(date: Date): number {
  const { year, month, day, weekday } = astParts(date);
  const daysSinceSaturday = (weekday + 1) % 7; // sábado = 0
  const saturday = new Date(Date.UTC(year, month, day - daysSinceSaturday));
  // 00:00 AST = 04:00 UTC.
  return saturday.getTime() + 4 * 60 * 60 * 1000;
}

/** El torneo del sábado que empieza en `saturdayStart` (ms desde epoch). */
function tournamentForSaturday(saturdayStart: number): TournamentInfo {
  const saturday = new Date(saturdayStart);
  const { year, month, day } = astParts(saturday);
  const game = TOURNAMENT_GAMES[rotationIndex(saturdayStart)];
  return {
    id: `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}-${game}`,
    game,
    startsAt: saturdayStart,
    endsAt: saturdayStart + 48 * 60 * 60 * 1000,
    status: 'active',
  };
}

/**
 * El torneo vigente en esa fecha: el del fin de semana que está corriendo
 * ('active', sábado y domingo) o el que acaba de terminar ('finished', de
 * lunes a viernes, con la tabla final y el premio por reclamar).
 */
export function currentTournament(date: Date): TournamentInfo {
  const tournament = tournamentForSaturday(saturdayStartMs(date));
  const now = date.getTime();
  return { ...tournament, status: now >= tournament.endsAt ? 'finished' : 'active' };
}

/** El torneo del próximo fin de semana ('upcoming'). */
export function nextTournament(date: Date): TournamentInfo {
  const tournament = tournamentForSaturday(saturdayStartMs(date) + 7 * 24 * 60 * 60 * 1000);
  return { ...tournament, status: 'upcoming' };
}

/** El torneo activo en esa fecha, o null si no hay ventana abierta. */
export function tournamentAt(date: Date): TournamentInfo | null {
  const tournament = currentTournament(date);
  return tournament.status === 'active' ? tournament : null;
}

/** El último torneo terminado en esa fecha (para reclamar su premio). */
export function lastFinishedTournament(date: Date): TournamentInfo {
  const current = currentTournament(date);
  if (current.status === 'finished') return current;
  const previous = tournamentForSaturday(saturdayStartMs(date) - 7 * 24 * 60 * 60 * 1000);
  return { ...previous, status: 'finished' };
}

export interface SeatOutcome {
  seat: number;
  outcome: MatchOutcome;
}

/* ------------------------------------------------------------------ */
/* Torneos privados con amigos                                         */
/*                                                                     */
/* Carrera de puntos como el torneo del fin de semana, pero creada por */
/* un jugador: un modo, 24/48/72 h, hasta 8 jugadores, premios         */
/* 500/300/150 pagados por la casa. Los puntos viven en la misma tabla */
/* `tournament_entries` que el torneo normal, con id `priv-<uuid>`;    */
/* el reclamo también reutiliza `tournament_prize_claims` (sin clave   */
/* foránea al torneo del fin de semana). Lo que NO se puede reutilizar */
/* es `tournament_awards`: su clave es solo (sala, versión), así que   */
/* una partida que ya premió el torneo del fin de semana no podría     */
/* premiar además un torneo privado. Por eso los premios por partida   */
/* de torneos privados tienen su propia tabla (y su propio método en   */
/* el almacén), con clave (sala, versión, torneo).                     */
/* ------------------------------------------------------------------ */

/** Máximo de jugadores en un torneo privado (creador incluido). */
export const PRIVATE_TOURNAMENT_MAX_PLAYERS = 8;

/** Duraciones permitidas de un torneo privado, en horas. */
export const PRIVATE_TOURNAMENT_DURATIONS_HOURS = [24, 48, 72] as const;
export type PrivateTournamentDurationHours = (typeof PRIVATE_TOURNAMENT_DURATIONS_HOURS)[number];

/** Una duración es válida solo si es 24, 48 o 72 horas. */
export function isPrivateTournamentDuration(hours: number): hours is PrivateTournamentDurationHours {
  return (PRIVATE_TOURNAMENT_DURATIONS_HOURS as readonly number[]).includes(hours);
}

/** Prefijo de los ids de torneos privados (el resto es un uuid). */
export const PRIVATE_TOURNAMENT_ID_PREFIX = 'priv-';

/** Id de un torneo privado nuevo: `priv-<uuid>`. */
export function makePrivateTournamentId(): string {
  return `${PRIVATE_TOURNAMENT_ID_PREFIX}${crypto.randomUUID()}`;
}

/** True si ese id es de un torneo privado (y no del fin de semana). */
export function isPrivateTournamentId(id: string): boolean {
  return id.startsWith(PRIVATE_TOURNAMENT_ID_PREFIX);
}

export type PrivateTournamentStatus = 'active' | 'finished';

/** Estado de un torneo privado en ese momento: activo hasta que cierra. */
export function privateTournamentStatus(now: number, endsAt: number): PrivateTournamentStatus {
  return now < endsAt ? 'active' : 'finished';
}

export interface PrivateTournamentCandidate {
  id: string;
  game: GameId;
  endsAt: number;
  participantIds: string[];
}

export interface PrivateTournamentAward {
  tournamentId: string;
  results: { playerId: string; name: string; avatar?: string; level?: number; points: number; outcome: MatchOutcome }[];
}

/**
 * A qué torneos privados les suma puntos una partida terminada, y con qué
 * jugadores: solo cuentan los torneos del mismo modo, todavía activos, en
 * los que al menos 2 humanos de la partida sean participantes; y dentro de
 * cada torneo solo suman los participantes (los demás humanos de la mesa no
 * reciben puntos de ese torneo). Una victoria puede contar para varios
 * torneos a la vez si comparten a los dos jugadores y el modo.
 */
export function privateTournamentAwardsForMatch(
  tournaments: PrivateTournamentCandidate[],
  game: GameId,
  results: { playerId: string; name: string; avatar?: string; level?: number; points: number; outcome: MatchOutcome }[],
  now: number,
): PrivateTournamentAward[] {
  const awards: PrivateTournamentAward[] = [];
  for (const tournament of tournaments) {
    if (tournament.game !== game) continue;
    if (privateTournamentStatus(now, tournament.endsAt) !== 'active') continue;
    const participants = new Set(tournament.participantIds);
    const inTournament = results.filter((r) => participants.has(r.playerId));
    if (inTournament.length < 2) continue;
    awards.push({ tournamentId: tournament.id, results: inTournament });
  }
  return awards;
}

/**
 * Quién ganó, empató o perdió una partida terminada, leído del estado real
 * de cada juego:
 * - Casino: gana el equipo de `winnerTeam` (si es null, empate de todos:
 *   el desempate por picas siempre decide, pero sin datos se juega otra ronda).
 * - Tres y Dos: gana `winnerSeat`.
 * - El Cagao: pierden solo quien queda con el A♠ (`loserSeat`); los demás ganan.
 * - El Robaíto: gana el asiento de `winnerSeats`; si hay varios, empatan entre ellos.
 */
export function matchOutcomes(state: GameState): SeatOutcome[] {
  const seats = state.players.map((_, seat) => seat);
  if (state.game === 'casino') {
    if (state.winnerTeam === null) return seats.map((seat) => ({ seat, outcome: 'tie' as const }));
    return seats.map((seat) => ({
      seat,
      outcome: teamOf(seat) === state.winnerTeam ? ('win' as const) : ('loss' as const),
    }));
  }
  if (state.game === 'tresydos') {
    if (state.winnerSeat === null) return seats.map((seat) => ({ seat, outcome: 'tie' as const }));
    return seats.map((seat) => ({ seat, outcome: seat === state.winnerSeat ? ('win' as const) : ('loss' as const) }));
  }
  if (state.game === 'cagao') {
    if (state.loserSeat === null) return seats.map((seat) => ({ seat, outcome: 'tie' as const }));
    return seats.map((seat) => ({ seat, outcome: seat === state.loserSeat ? ('loss' as const) : ('win' as const) }));
  }
  if (state.winnerSeats.length === 0) return seats.map((seat) => ({ seat, outcome: 'tie' as const }));
  if (state.winnerSeats.length === 1) {
    return seats.map((seat) => ({
      seat,
      outcome: seat === state.winnerSeats[0] ? ('win' as const) : ('loss' as const),
    }));
  }
  const winners = new Set(state.winnerSeats);
  return seats.map((seat) => ({ seat, outcome: winners.has(seat) ? ('tie' as const) : ('loss' as const) }));
}
