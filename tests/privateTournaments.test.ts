import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chooseCasinoMove } from '../src/games/casinoBot';
import {
  isPrivateTournamentDuration,
  isPrivateTournamentId,
  makePrivateTournamentId,
  privateTournamentAwardsForMatch,
  privateTournamentStatus,
  PRIVATE_TOURNAMENT_MAX_PLAYERS,
} from '../src/games/ranking';
import {
  handleRequest,
  type RoomRequest,
  type RoomResponse,
  type RoomStore,
  type RoomView,
  type SocialPayload,
} from '../src/games/roomService';
import { MemoryStore } from './memoryStore';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => readFileSync(join(root, rel), 'utf-8');

// Tras la i18n, el texto español vive en el diccionario y el componente usa
// la clave: se afirman ambas cosas (clave en el fuente + texto exacto).
const social = read('src/i18n/strings/social.ts');

const KEY_A = 'clave-secreta-de-ana-0123456789';
const KEY_B = 'clave-secreta-de-beto-012345678';
const KEY_C = 'clave-secreta-de-carla-01234567';
const KEY_D = 'clave-secreta-de-diego-012345678';
const KEY_E = 'clave-secreta-de-elena-01234567';
const KEY_F = 'clave-secreta-de-felix-012345678';
const KEY_G = 'clave-secreta-de-gabi-0123456789';
const KEY_H = 'clave-secreta-de-hugo-0123456789';
const A = { playerId: 'jugador-ana-0001', key: KEY_A };
const B = { playerId: 'jugador-beto-0002', key: KEY_B };
const C = { playerId: 'jugador-carla-0003', key: KEY_C };
const D = { playerId: 'jugador-diego-0004', key: KEY_D };
const E = { playerId: 'jugador-elena-0005', key: KEY_E };
const F = { playerId: 'jugador-felix-0006', key: KEY_F };
const G = { playerId: 'jugador-gabi-0007', key: KEY_G };
const H = { playerId: 'jugador-hugo-0008', key: KEY_H };
const ALL = [A, B, C, D, E, F, G, H];
const NAMES = ['Ana', 'Beto', 'Carla', 'Diego', 'Elena', 'Félix', 'Gabi', 'Hugo'];

async function ok(store: RoomStore, req: RoomRequest): Promise<RoomView> {
  const res = await handleRequest(store, req);
  assert.ok(res.ok, res.ok ? '' : res.error);
  assert.ok('room' in res, 'se esperaba una sala');
  return res.room;
}
async function okData(store: RoomStore, req: RoomRequest): Promise<SocialPayload> {
  const res = await handleRequest(store, req);
  assert.ok(res.ok, res.ok ? '' : res.error);
  assert.ok('data' in res, 'se esperaban datos');
  return res.data;
}
async function fail(store: RoomStore, req: unknown): Promise<string> {
  const res: RoomResponse = await handleRequest(store, req);
  assert.ok(!res.ok, 'se esperaba un error');
  return res.ok ? '' : res.error;
}

/** Crea el perfil de un jugador con una sala propia (cada create guarda el perfil). */
async function makeProfile(store: MemoryStore, auth: (typeof A), name: string) {
  return ok(store, { action: 'create', game: 'casino', name, ...auth });
}

/** Juega una partida completa de Casino entre dos humanos (sin bots). */
async function playDuoCasino(store: MemoryStore): Promise<{ winnerTeam: number | null }> {
  const created = await ok(store, { action: 'create', game: 'casino', name: 'Ana', ...A });
  await ok(store, { action: 'join', code: created.code, name: 'Beto', ...B });
  let view = await ok(store, { action: 'start', roomId: created.id, ...A });
  let guard = 0;
  while (view.state && view.state.phase !== 'gameOver') {
    assert.ok(++guard < 3000, 'partida sin fin');
    const full = store.fullState(created.id);
    if (full.game !== 'casino') throw new Error('juego inesperado');
    const seats = full.players.length;
    const humanTurn = full.phase === 'playing' && (full.turn === 0 || full.turn === 1);
    const nextDealer = (full.dealer + 1) % seats;
    const humanDeals = full.phase === 'roundEnd' && (nextDealer === 0 || nextDealer === 1);
    if (humanTurn) {
      const move = chooseCasinoMove(full as Parameters<typeof chooseCasinoMove>[0]);
      assert.ok(move);
      view = await ok(store, { action: 'move', roomId: created.id, move, ...(full.turn === 0 ? A : B) });
    } else if (humanDeals) {
      view = await ok(store, { action: 'move', roomId: created.id, move: { type: 'nextRound' }, ...(nextDealer === 0 ? A : B) });
    } else {
      view = await ok(store, { action: 'tick', roomId: created.id, expectedVersion: view.version, ...A });
    }
  }
  const full = store.fullState(created.id);
  if (full.game !== 'casino') throw new Error('juego inesperado');
  return { winnerTeam: full.winnerTeam };
}

async function createPrivate(
  store: MemoryStore,
  auth: (typeof A),
  game: 'casino' | 'tresydos' | 'cagao' | 'robaito' = 'casino',
  durationHours = 48,
) {
  const res = await okData(store, { action: 'private_tournament_create', game, durationHours, ...auth });
  assert.equal(res.kind, 'privateTournament');
  if (res.kind !== 'privateTournament') throw new Error('tipo inesperado');
  return res.tournament;
}

async function myPrivates(store: MemoryStore, auth: (typeof A)) {
  const res = await okData(store, { action: 'private_tournaments', ...auth });
  assert.equal(res.kind, 'privateTournaments');
  if (res.kind !== 'privateTournaments') throw new Error('tipo inesperado');
  return res.tournaments;
}

describe('torneos privados: lógica pura', () => {
  it('solo 24, 48 o 72 horas son duraciones válidas', () => {
    assert.equal(isPrivateTournamentDuration(24), true);
    assert.equal(isPrivateTournamentDuration(48), true);
    assert.equal(isPrivateTournamentDuration(72), true);
    assert.equal(isPrivateTournamentDuration(12), false);
    assert.equal(isPrivateTournamentDuration(96), false);
    assert.equal(isPrivateTournamentDuration(0), false);
  });

  it('el id empieza por priv- y no choca con el del fin de semana', () => {
    const id = makePrivateTournamentId();
    assert.ok(id.startsWith('priv-'));
    assert.notEqual(id, makePrivateTournamentId());
    assert.equal(isPrivateTournamentId(id), true);
    assert.equal(isPrivateTournamentId('2026-11-28-casino'), false);
  });

  it('el torneo está activo hasta que cierra y luego terminado', () => {
    assert.equal(privateTournamentStatus(1000, 2000), 'active');
    assert.equal(privateTournamentStatus(2000, 2000), 'finished');
    assert.equal(privateTournamentStatus(3000, 2000), 'finished');
  });

  it('el cupo máximo es 8 jugadores', () => {
    assert.equal(PRIVATE_TOURNAMENT_MAX_PLAYERS, 8);
  });

  const results = [
    { playerId: 'ana', name: 'Ana', points: 100, outcome: 'win' as const },
    { playerId: 'beto', name: 'Beto', points: 0, outcome: 'loss' as const },
    { playerId: 'carla', name: 'Carla', points: 0, outcome: 'loss' as const },
  ];

  it('una victoria cuenta si los dos son participantes y el modo coincide', () => {
    const awards = privateTournamentAwardsForMatch(
      [{ id: 'priv-1', game: 'casino', endsAt: 9999, participantIds: ['ana', 'beto'] }],
      'casino',
      results,
      1000,
    );
    assert.equal(awards.length, 1);
    assert.equal(awards[0].tournamentId, 'priv-1');
    assert.deepEqual(
      awards[0].results.map((r) => r.playerId),
      ['ana', 'beto'],
    );
  });

  it('con un solo participante en la mesa no suma (como contra bots)', () => {
    const awards = privateTournamentAwardsForMatch(
      [{ id: 'priv-1', game: 'casino', endsAt: 9999, participantIds: ['ana', 'diego'] }],
      'casino',
      results,
      1000,
    );
    assert.deepEqual(awards, []);
  });

  it('los humanos que no participan no reciben puntos de ese torneo', () => {
    const awards = privateTournamentAwardsForMatch(
      [{ id: 'priv-1', game: 'casino', endsAt: 9999, participantIds: ['ana', 'beto', 'carla'] }],
      'casino',
      results,
      1000,
    );
    assert.equal(awards.length, 1);
    // Los tres participan: los tres suman (la que no participa se filtra en el caso siguiente).
    assert.equal(awards[0].results.length, 3);
    const filtered = privateTournamentAwardsForMatch(
      [{ id: 'priv-1', game: 'casino', endsAt: 9999, participantIds: ['ana', 'beto'] }],
      'casino',
      results,
      1000,
    );
    assert.deepEqual(
      filtered[0].results.map((r) => r.playerId),
      ['ana', 'beto'],
    );
  });

  it('otro modo, o un torneo ya cerrado, no suma', () => {
    const tournaments = [
      { id: 'priv-1', game: 'tresydos', endsAt: 9999, participantIds: ['ana', 'beto'] },
      { id: 'priv-2', game: 'casino', endsAt: 500, participantIds: ['ana', 'beto'] },
    ];
    assert.deepEqual(privateTournamentAwardsForMatch(tournaments, 'casino', results, 1000), []);
  });

  it('una victoria cuenta para varios torneos que comparten a los dos jugadores y el modo', () => {
    const tournaments = [
      { id: 'priv-1', game: 'casino', endsAt: 9999, participantIds: ['ana', 'beto'] },
      { id: 'priv-2', game: 'casino', endsAt: 9999, participantIds: ['ana', 'beto', 'carla'] },
      { id: 'priv-3', game: 'casino', endsAt: 9999, participantIds: ['ana', 'carla'] },
    ];
    const awards = privateTournamentAwardsForMatch(tournaments, 'casino', results, 1000);
    assert.deepEqual(
      awards.map((a) => a.tournamentId),
      ['priv-1', 'priv-2', 'priv-3'],
    );
  });
});

describe('torneos privados en el servidor: crear y unirse', () => {
  it('crear deja al creador como participante, con código de 6 caracteres y 48 h por defecto', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    const tournament = await createPrivate(store, A, 'tresydos', 48);
    assert.ok(tournament.id.startsWith('priv-'));
    assert.match(tournament.code, /^[A-HJ-NP-Z2-9]{6}$/);
    assert.equal(tournament.game, 'tresydos');
    assert.equal(tournament.creatorName, 'Ana');
    assert.equal(tournament.endsAt - tournament.startsAt, 48 * 60 * 60 * 1000);
    assert.equal(tournament.status, 'active');
    assert.equal(tournament.playerCount, 1);
    assert.deepEqual(tournament.entries, []);
    assert.equal(tournament.me, null);
    assert.equal(tournament.canClaim, false);
    const mine = await myPrivates(store, A);
    assert.equal(mine.length, 1);
    assert.equal(mine[0].id, tournament.id);
  });

  it('la duración 24 y 72 h también valen; otras duraciones y otros juegos se rechazan', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    assert.equal((await createPrivate(store, A, 'casino', 24)).endsAt - Date.now() <= 24 * 60 * 60 * 1000, true);
    await createPrivate(store, A, 'robaito', 72);
    assert.match(await fail(store, { action: 'private_tournament_create', game: 'casino', durationHours: 12, ...A }), /24, 48 o 72/);
    assert.match(await fail(store, { action: 'private_tournament_create', game: 'casino', durationHours: 0, ...A }), /24, 48 o 72/);
    assert.match(
      await fail(store, { action: 'private_tournament_create', game: 'noexiste', durationHours: 48, ...A }),
      /Juego no válido/,
    );
  });

  it('unirse por código suma al jugador; unirse dos veces no duplica', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    await makeProfile(store, B, 'Beto');
    const tournament = await createPrivate(store, A);
    const joined = await okData(store, { action: 'private_tournament_join', code: tournament.code, ...B });
    assert.equal(joined.kind, 'privateTournament');
    if (joined.kind !== 'privateTournament') throw new Error('tipo inesperado');
    assert.equal(joined.tournament.playerCount, 2);
    // Beto ya lo ve en su lista; Ana también lo sigue viendo.
    assert.equal((await myPrivates(store, B)).length, 1);
    assert.equal((await myPrivates(store, A))[0].playerCount, 2);
    // Segunda vez: no es un error y no duplica.
    const again = await okData(store, { action: 'private_tournament_join', code: tournament.code, ...B });
    if (again.kind !== 'privateTournament') throw new Error('tipo inesperado');
    assert.equal(again.tournament.playerCount, 2);
  });

  it('un código que no existe, o mal formado, se rechaza', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    assert.match(await fail(store, { action: 'private_tournament_join', code: 'ZZZZZZ', ...A }), /No encontramos/);
    assert.match(await fail(store, { action: 'private_tournament_join', code: 'ABC', ...A }), /No encontramos/);
    assert.match(await fail(store, { action: 'private_tournament_join', code: '', ...A }), /No encontramos/);
  });

  it('el código vale en minúsculas y con espacios alrededor', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    await makeProfile(store, B, 'Beto');
    const tournament = await createPrivate(store, A);
    const joined = await okData(store, {
      action: 'private_tournament_join',
      code: `  ${tournament.code.toLowerCase()}  `,
      ...B,
    });
    if (joined.kind !== 'privateTournament') throw new Error('tipo inesperado');
    assert.equal(joined.tournament.playerCount, 2);
  });

  it('a los 8 jugadores se cierra el cupo', async () => {
    const store = new MemoryStore();
    for (let i = 0; i < ALL.length; i++) await makeProfile(store, ALL[i], NAMES[i]);
    const tournament = await createPrivate(store, A);
    for (const auth of [B, C, D, E, F, G, H]) {
      const joined = await okData(store, { action: 'private_tournament_join', code: tournament.code, ...auth });
      if (joined.kind !== 'privateTournament') throw new Error('tipo inesperado');
    }
    assert.equal((await myPrivates(store, A))[0].playerCount, 8);
    // Un noveno jugador (con perfil) ya no entra.
    const extra = { playerId: 'jugador-ivan-0009', key: 'clave-secreta-de-ivan-01234567' };
    await makeProfile(store, extra, 'Iván');
    assert.match(
      await fail(store, { action: 'private_tournament_join', code: tournament.code, ...extra }),
      /8 jugadores/,
    );
  });

  it('unirse cuando el torneo ya cerró se rechaza', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    await makeProfile(store, B, 'Beto');
    const tournament = await createPrivate(store, A);
    store.setPrivateTournamentEndsAt(tournament.id, Date.now() - 1000);
    assert.match(
      await fail(store, { action: 'private_tournament_join', code: tournament.code, ...B }),
      /ya terminó/,
    );
  });

  it('sin perfil no se puede crear ni ver torneos privados', async () => {
    const store = new MemoryStore();
    assert.match(await fail(store, { action: 'private_tournaments', ...A }), /perfil/);
    assert.match(
      await fail(store, { action: 'private_tournament_create', game: 'casino', durationHours: 48, ...A }),
      /perfil/,
    );
  });

  it('cada uno solo ve sus torneos', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    await makeProfile(store, B, 'Beto');
    await createPrivate(store, A);
    assert.deepEqual(await myPrivates(store, B), []);
    assert.equal((await myPrivates(store, A)).length, 1);
  });
});

describe('torneos privados en el servidor: puntos por partida', () => {
  it('una partida entre dos participantes suma en el torneo privado (y no bloquea el del fin de semana)', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    await makeProfile(store, B, 'Beto');
    const tournament = await createPrivate(store, A, 'casino', 48);
    await okData(store, { action: 'private_tournament_join', code: tournament.code, ...B });
    const { winnerTeam } = await playDuoCasino(store);
    const mine = await myPrivates(store, A);
    assert.equal(mine.length, 1);
    assert.equal(mine[0].entries.length, 2, 'los dos participantes suman');
    assert.equal(mine[0].me?.points, winnerTeam === 0 ? 100 : winnerTeam === 1 ? 0 : 50);
    assert.equal(mine[0].me?.matches, 1);
    // La misma partida también premió el torneo del fin de semana si era su
    // modo y ventana: el premio privado no se lo come (clave por torneo).
    const weekend = await okData(store, { action: 'tournament', ...A });
    if (weekend.kind !== 'tournament') throw new Error('tipo inesperado');
    if (weekend.tournament.status === 'active' && weekend.tournament.game === 'casino') {
      assert.equal(weekend.entries.length, 2, 'el torneo del fin de semana también premió');
    }
  });

  it('si solo uno de los dos participa, la partida no suma en el privado', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    await makeProfile(store, B, 'Beto');
    await createPrivate(store, A, 'casino', 48);
    await playDuoCasino(store);
    assert.deepEqual((await myPrivates(store, A))[0].entries, []);
  });

  it('una partida de otro modo no suma en el torneo privado', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    await makeProfile(store, B, 'Beto');
    const tournament = await createPrivate(store, A, 'tresydos', 48);
    await okData(store, { action: 'private_tournament_join', code: tournament.code, ...B });
    await playDuoCasino(store);
    assert.deepEqual((await myPrivates(store, A))[0].entries, []);
    assert.equal((await myPrivates(store, A))[0].id, tournament.id);
  });

  it('una victoria cuenta para dos torneos privados a la vez', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    await makeProfile(store, B, 'Beto');
    const first = await createPrivate(store, A, 'casino', 48);
    await okData(store, { action: 'private_tournament_join', code: first.code, ...B });
    const second = await createPrivate(store, B, 'casino', 72);
    await okData(store, { action: 'private_tournament_join', code: second.code, ...A });
    const { winnerTeam } = await playDuoCasino(store);
    const mine = await myPrivates(store, A);
    assert.equal(mine.length, 2);
    for (const tournament of mine) {
      assert.equal(tournament.entries.length, 2, 'ambos torneos premiaron la misma partida');
      assert.equal(tournament.me?.points, winnerTeam === 0 ? 100 : winnerTeam === 1 ? 0 : 50);
    }
  });

  it('premiar dos veces la misma partida en el mismo torneo no suma', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    const tournament = await createPrivate(store, A, 'casino', 48);
    const results = [{ playerId: A.playerId, name: 'Ana', points: 100, outcome: 'win' as const }];
    assert.equal(await store.awardPrivateTournament('sala-1:7', tournament.id, results), true);
    assert.equal(await store.awardPrivateTournament('sala-1:7', tournament.id, results), false);
    // Pero la misma partida SÍ premia otro torneo privado distinto.
    const other = await createPrivate(store, A, 'casino', 48);
    assert.equal(await store.awardPrivateTournament('sala-1:7', other.id, results), true);
    const mine = await myPrivates(store, A);
    assert.equal(mine.find((t) => t.id === tournament.id)?.me?.points, 100);
    assert.equal(mine.find((t) => t.id === other.id)?.me?.points, 100);
  });
});

describe('torneos privados en el servidor: reclamo del premio', () => {
  async function finishedTournamentWithPoints(store: MemoryStore) {
    await makeProfile(store, A, 'Ana');
    await makeProfile(store, B, 'Beto');
    const tournament = await createPrivate(store, A, 'casino', 48);
    await okData(store, { action: 'private_tournament_join', code: tournament.code, ...B });
    const { winnerTeam } = await playDuoCasino(store);
    store.setPrivateTournamentEndsAt(tournament.id, Date.now() - 1000);
    return { tournament, winnerTeam };
  }

  it('al cerrar, el podio reclama 500/300 una sola vez por jugador', async () => {
    const store = new MemoryStore();
    const { tournament } = await finishedTournamentWithPoints(store);
    const mine = await myPrivates(store, A);
    assert.equal(mine[0].status, 'finished');
    assert.equal(mine[0].entries.length, 2, 'los dos participantes suman');
    // La partida pudo terminar en victoria (100/0) o en empate (50/50):
    // el podio es el orden de la tabla, no el ganador supuesto.
    assert.equal(mine[0].entries[0].points + mine[0].entries[1].points, 100);
    // Con solo dos jugadores, los dos están en el podio y pueden reclamar.
    assert.equal(mine[0].canClaim, true, 'los dos están en el podio y pueden reclamar');
    const [first, second] = mine[0].entries;
    const firstAuth = first.playerId === A.playerId ? A : B;
    const secondAuth = second.playerId === A.playerId ? A : B;
    const firstClaim = await okData(store, { action: 'private_tournament_claim', tournamentId: tournament.id, ...firstAuth });
    assert.deepEqual(firstClaim, { kind: 'claim', scope: 'tournament', ref: tournament.id, coins: 500, place: 1 });
    assert.match(
      await fail(store, { action: 'private_tournament_claim', tournamentId: tournament.id, ...firstAuth }),
      /Ya reclamaste/,
    );
    const secondClaim = await okData(store, { action: 'private_tournament_claim', tournamentId: tournament.id, ...secondAuth });
    assert.deepEqual(secondClaim, { kind: 'claim', scope: 'tournament', ref: tournament.id, coins: 300, place: 2 });
    // Tras reclamar, la lista ya marca el premio como cobrado.
    const after = await myPrivates(store, firstAuth);
    assert.equal(after[0].claimed, true);
    assert.equal(after[0].canClaim, false);
  });

  it('con un empate (50/50) el podio también reclama 500/300 según la tabla', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    await makeProfile(store, B, 'Beto');
    const tournament = await createPrivate(store, A, 'casino', 48);
    await okData(store, { action: 'private_tournament_join', code: tournament.code, ...B });
    // Empate: mitad de puntos para cada uno (100/2 = 50).
    assert.equal(
      await store.awardPrivateTournament('sala-1:7', tournament.id, [
        { playerId: A.playerId, name: 'Ana', points: 50, outcome: 'tie' as const },
        { playerId: B.playerId, name: 'Beto', points: 50, outcome: 'tie' as const },
      ]),
      true,
    );
    store.setPrivateTournamentEndsAt(tournament.id, Date.now() - 1000);
    const mine = await myPrivates(store, A);
    assert.equal(mine[0].status, 'finished');
    assert.equal(mine[0].entries[0].points, 50);
    assert.equal(mine[0].entries[1].points, 50);
    // Desempate de la tabla por id de jugador: Ana queda 1ª y Beto 2º.
    const first = await okData(store, { action: 'private_tournament_claim', tournamentId: tournament.id, ...A });
    assert.deepEqual(first, { kind: 'claim', scope: 'tournament', ref: tournament.id, coins: 500, place: 1 });
    const second = await okData(store, { action: 'private_tournament_claim', tournamentId: tournament.id, ...B });
    assert.deepEqual(second, { kind: 'claim', scope: 'tournament', ref: tournament.id, coins: 300, place: 2 });
  });

  it('antes de cerrar no se puede reclamar', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    await makeProfile(store, B, 'Beto');
    const tournament = await createPrivate(store, A, 'casino', 48);
    await okData(store, { action: 'private_tournament_join', code: tournament.code, ...B });
    await playDuoCasino(store);
    assert.match(
      await fail(store, { action: 'private_tournament_claim', tournamentId: tournament.id, ...A }),
      /todavía no terminó/,
    );
  });

  it('sin podio no hay nada que reclamar, y un id que no es privado se rechaza', async () => {
    const store = new MemoryStore();
    await makeProfile(store, A, 'Ana');
    const tournament = await createPrivate(store, A, 'casino', 48);
    store.setPrivateTournamentEndsAt(tournament.id, Date.now() - 1000);
    assert.match(
      await fail(store, { action: 'private_tournament_claim', tournamentId: tournament.id, ...A }),
      /3 primeros/,
    );
    assert.match(
      await fail(store, { action: 'private_tournament_claim', tournamentId: '2026-11-28-casino', ...A }),
      /No encontramos/,
    );
    assert.match(
      await fail(store, { action: 'private_tournament_claim', tournamentId: 'priv-noexiste', ...A }),
      /No encontramos/,
    );
  });
});

describe('torneos privados (cliente): cableado', () => {
  it('rooms.ts tiene las cuatro acciones y no calcula puntos ni clasificaciones', () => {
    const rooms = read('src/lib/rooms.ts');
    assert.ok(rooms.includes("action: 'private_tournaments'"), 'rooms: debe listar mis torneos privados');
    assert.ok(rooms.includes("action: 'private_tournament_create'"), 'rooms: debe crear torneos privados');
    assert.ok(rooms.includes("action: 'private_tournament_join'"), 'rooms: debe unirse por código');
    assert.ok(rooms.includes("action: 'private_tournament_claim'"), 'rooms: debe reclamar el premio privado');
    assert.ok(rooms.includes('export async function privateTournaments'), 'rooms: debe existir privateTournaments()');
    assert.ok(rooms.includes('export function createPrivateTournament'), 'rooms: debe existir createPrivateTournament()');
    assert.ok(rooms.includes('export function joinPrivateTournament'), 'rooms: debe existir joinPrivateTournament()');
    assert.ok(rooms.includes('export function claimPrivateTournament'), 'rooms: debe existir claimPrivateTournament()');
    assert.ok(rooms.includes('PRIVATE_TOURNAMENT_DURATIONS'), 'rooms: las duraciones 24/48/72 viven en el cliente');
    assert.ok(rooms.includes('canClaim: boolean'), 'rooms: el servidor dice si se puede reclamar');
  });

  it('el modal tiene la sección Privados: crear, unirse por código, tabla y reclamo', () => {
    const modal = read('src/components/TournamentModal.tsx');
    assert.ok(modal.includes("t('social.privateTournaments')"), 'TournamentModal: sección "Privados" (clave social.privateTournaments)');
    assert.ok(social.includes("'social.privateTournaments': 'Privados'"), 'diccionario social: "Privados" sigue en español (social.privateTournaments)');
    assert.ok(
      modal.includes("t('social.createPrivateTournament')"),
      'TournamentModal: crear con modo y duración (clave social.createPrivateTournament)',
    );
    assert.ok(
      social.includes("'social.createPrivateTournament': 'Crear torneo privado'"),
      'diccionario social: "Crear torneo privado" sigue en español (social.createPrivateTournament)',
    );
    assert.ok(modal.includes('createPrivateTournament('), 'TournamentModal: crear llama al servidor');
    assert.ok(modal.includes("t('social.joinWithCode')"), 'TournamentModal: unirse por código (clave social.joinWithCode)');
    assert.ok(social.includes("'social.joinWithCode': 'Unirse con un código'"), 'diccionario social: "Unirse con un código" sigue en español (social.joinWithCode)');
    assert.ok(modal.includes('joinPrivateTournament('), 'TournamentModal: unirse llama al servidor');
    assert.ok(modal.includes("t('social.copyCode')"), 'TournamentModal: el código se puede copiar para compartirlo (clave social.copyCode)');
    assert.ok(social.includes("'social.copyCode': 'Copiar código'"), 'diccionario social: "Copiar código" sigue en español (social.copyCode)');
    assert.ok(modal.includes('claimPrivateTournament('), 'TournamentModal: reclamar llama al servidor');
    assert.ok(modal.includes("claimPrize(`tournament:${tournament.id}`"), 'TournamentModal: el premio usa la clave del torneo privado');
    assert.ok(modal.includes('privateTournaments()'), 'TournamentModal: la lista viene del servidor');
    assert.ok(
      modal.includes("t('social.createdByPlayers', { name: tournament.creatorName, count: tournament.playerCount })"),
      'TournamentModal: muestra el cupo de 8 (clave social.createdByPlayers)',
    );
    assert.ok(
      social.includes("'social.createdByPlayers': 'De {name} · {count}/8 jugadores'"),
      'diccionario social: "/8 jugadores" sigue en español (social.createdByPlayers)',
    );
    assert.ok(!modal.includes('privateTournamentAwardsForMatch'), 'TournamentModal: sin cálculo de puntos en el cliente');
  });

  it('el torneo del fin de semana sigue intacto en el modal', () => {
    const modal = read('src/components/TournamentModal.tsx');
    assert.ok(modal.includes('tournamentInfo()'), 'TournamentModal: el torneo del fin de semana sigue cargando');
    assert.ok(modal.includes("t('social.playTournament')"), 'TournamentModal: "Jugar torneo" sigue ahí (clave social.playTournament)');
    assert.ok(social.includes("'social.playTournament': 'Jugar torneo'"), 'diccionario social: "Jugar torneo" sigue en español (social.playTournament)');
    assert.ok(modal.includes("t('social.standings')"), 'TournamentModal: la clasificación del fin de semana sigue ahí (clave social.standings)');
    assert.ok(social.includes("'social.standings': 'Clasificación'"), 'diccionario social: "Clasificación" sigue en español (social.standings)');
  });
});
