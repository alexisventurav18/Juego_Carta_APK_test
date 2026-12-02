export type GameId = 'casino' | 'tresydos' | 'cagao' | 'robaito';

export interface Player {
  id: string;
  name: string;
  /** Código del avatar (ver avatar.ts). Opcional: quien no lo envía recibe uno estable según su id. */
  avatar?: string;
  /**
   * Foto de perfil de la cuenta vinculada (Google/Facebook), si el jugador
   * eligió mostrarla: URL https de la lista permitida (ver photoUrl.ts).
   * Opcional: sin ella se muestra el avatar SVG. Nunca va en el progreso
   * en la nube: se refresca desde la sesión en cada inicio.
   */
  photoUrl?: string;
  /**
   * Nivel de experiencia (1-100, ver src/lib/experience.ts). Opcional: un
   * cliente viejo no lo envía y la placa simplemente no muestra insignia.
   */
  level?: number;
}

/** Nivel máximo de experiencia (la curva completa vive en src/lib/experience.ts). */
export const MAX_LEVEL = 100;

/**
 * Nivel de un bot cercano al del humano: el nivel del humano ± hasta 5,
 * entre 1 y 100. Así los rivales se sienten de tu liga sin ser idénticos.
 * El azar se inyecta para poder probarlo con valores fijos.
 */
export function botLevelFor(humanLevel: number, random: () => number = Math.random): number {
  const base = Math.max(1, Math.min(MAX_LEVEL, Math.floor(humanLevel) || 1));
  return Math.max(1, Math.min(MAX_LEVEL, base + Math.floor(random() * 11) - 5));
}

export interface ScoreLine {
  label: string;
  detail?: string;
  points: number;
  /** La línea se muestra pero no suma (p. ej. la regla de cierre del Casino). */
  muted?: boolean;
}

export type MoveResult<S> = { state: S } | { error: string };

export function isBotPlayer(player: Player): boolean {
  return player.id.startsWith('bot-');
}

/**
 * Asiento del anfitrión efectivo: quien creó la sala (asiento 0) mientras
 * siga siendo humano. Si abandonó y un bot ocupa su asiento, el primer
 * humano que queda hereda el papel (empezar la partida y jugar otra), para
 * que la sala no se quede sin nadie que pueda arrancar. Sin humanos, 0.
 */
export function hostSeat(players: Player[]): number {
  const firstHuman = players.findIndex((p) => !isBotPlayer(p));
  return firstHuman === -1 ? 0 : firstHuman;
}

export function teamOf(seat: number): number {
  return seat % 2;
}

export function teamName(players: Player[], team: number): string {
  return players
    .filter((_, seat) => teamOf(seat) === team)
    .map((p) => p.name)
    .join(' y ');
}
