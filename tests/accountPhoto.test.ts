import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// tsx compila los .tsx con el runtime clásico de JSX (`React.createElement`):
// se expone React como global para que los componentes rendericen en Node.
(globalThis as unknown as { React: typeof React }).React = React;

import { chooseCasinoMove } from '../src/games/casinoBot';
import { extractAccountPhotoUrl, isValidPhotoUrl } from '../src/games/photoUrl';
import { seasonId } from '../src/games/ranking';
import {
  handleRequest,
  type RoomRequest,
  type RoomStore,
  type RoomView,
  type SocialPayload,
} from '../src/games/roomService';
import {
  getAccountPhotoUrl,
  getShareablePhotoUrl,
  getShowPhotoToOthers,
  setShowPhotoToOthers,
  storeAccountPhotoUrl,
} from '../src/lib/identity';
import Avatar from '../src/components/avatar/Avatar';
import { MemoryStore } from './memoryStore';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel: string) => readFileSync(join(root, rel), 'utf-8');

const GOOGLE_PHOTO = 'https://lh3.googleusercontent.com/a-/AAuE7mCJ7pQ1x2y3z4';
const FACEBOOK_PHOTO = 'https://graph.facebook.com/123456789/picture?type=large';
const FBCDN_PHOTO = 'https://scontent-mia3-1.xx.fbcdn.net/v/t1.0-9/s960x960/foto.jpg';

const KEY_A = 'clave-secreta-de-ana-0123456789';
const KEY_B = 'clave-secreta-de-beto-012345678';
const A = { playerId: 'jugador-ana-0001', key: KEY_A };
const B = { playerId: 'jugador-beto-0002', key: KEY_B };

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

/** Imitación mínima de Storage para Node, donde no hay localStorage. */
function stubStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

function installStorage() {
  const local = stubStorage();
  (globalThis as unknown as { localStorage: unknown }).localStorage = local;
  return local;
}

/** Juega una partida completa de Casino entre dos humanos (sin bots), con foto en crear y unirse. */
async function playDuoCasinoWithPhotos(store: MemoryStore): Promise<void> {
  const created = await ok(store, { action: 'create', game: 'casino', name: 'Ana', photoUrl: GOOGLE_PHOTO, ...A });
  await ok(store, { action: 'join', code: created.code, name: 'Beto', photoUrl: FACEBOOK_PHOTO, ...B });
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
}

describe('foto de perfil: validación de la URL', () => {
  it('acepta las fotos de Google y Facebook', () => {
    assert.equal(isValidPhotoUrl(GOOGLE_PHOTO), true);
    assert.equal(isValidPhotoUrl('https://lh4.googleusercontent.com/a-/foto'), true);
    assert.equal(isValidPhotoUrl(FACEBOOK_PHOTO), true);
    assert.equal(isValidPhotoUrl(FBCDN_PHOTO), true);
    assert.equal(isValidPhotoUrl('https://platform-lookaside.fbsbx.com/platform/profilepic/?x=1'), true);
    assert.equal(isValidPhotoUrl('https://LH3.GOOGLEUSERCONTENT.COM/a-/foto'), true);
  });

  it('rechaza javascript:, http y hosts que no son de Google/Facebook', () => {
    assert.equal(isValidPhotoUrl('javascript:alert(1)'), false);
    assert.equal(isValidPhotoUrl('http://lh3.googleusercontent.com/a-/foto'), false);
    assert.equal(isValidPhotoUrl('https://evil.com/foto.jpg'), false);
    assert.equal(isValidPhotoUrl('https://lh3.googleusercontent.com.evil.com/foto.jpg'), false);
    assert.equal(isValidPhotoUrl('https://evilgoogleusercontent.com/foto.jpg'), false);
    assert.equal(isValidPhotoUrl('https://googleusercontent.com.evil.com/foto.jpg'), false);
    assert.equal(isValidPhotoUrl('https://fbcdn.net.evil.com/foto.jpg'), false);
  });

  it('rechaza lo que no es texto, el texto vacío y URLs de más de 500 caracteres', () => {
    assert.equal(isValidPhotoUrl(''), false);
    assert.equal(isValidPhotoUrl(null), false);
    assert.equal(isValidPhotoUrl(undefined), false);
    assert.equal(isValidPhotoUrl(123), false);
    assert.equal(isValidPhotoUrl('nota-url'), false);
    assert.equal(isValidPhotoUrl(`https://lh3.googleusercontent.com/${'x'.repeat(500)}`), false);
    assert.equal(isValidPhotoUrl(`https://lh3.googleusercontent.com/${'x'.repeat(400)}`), true);
  });
});

describe('foto de perfil: lectura desde la sesión de Supabase', () => {
  it('Google trae avatar_url y Facebook trae picture (directa o en data.url)', () => {
    assert.equal(extractAccountPhotoUrl({ avatar_url: GOOGLE_PHOTO }), GOOGLE_PHOTO);
    assert.equal(extractAccountPhotoUrl({ picture: FACEBOOK_PHOTO }), FACEBOOK_PHOTO);
    assert.equal(extractAccountPhotoUrl({ picture: { data: { url: FBCDN_PHOTO } } }), FBCDN_PHOTO);
  });

  it('si la foto no pasa la lista permitida, no hay foto (no se inventa ninguna)', () => {
    assert.equal(extractAccountPhotoUrl({ avatar_url: 'https://evil.com/foto.jpg' }), null);
    assert.equal(extractAccountPhotoUrl({ picture: { data: { url: 'javascript:alert(1)' } } }), null);
    assert.equal(extractAccountPhotoUrl({}), null);
    assert.equal(extractAccountPhotoUrl(null), null);
    assert.equal(extractAccountPhotoUrl('texto'), null);
  });

  it('con las dos, manda avatar_url (Google)', () => {
    assert.equal(extractAccountPhotoUrl({ avatar_url: GOOGLE_PHOTO, picture: FACEBOOK_PHOTO }), GOOGLE_PHOTO);
  });
});

describe('foto de perfil: el interruptor decide si se comparte', () => {
  it('por defecto está apagado y no se comparte nada', () => {
    installStorage();
    storeAccountPhotoUrl(GOOGLE_PHOTO);
    assert.equal(getShowPhotoToOthers(), false);
    assert.equal(getShareablePhotoUrl(), undefined);
  });

  it('con el interruptor activado se comparte la foto guardada', () => {
    installStorage();
    storeAccountPhotoUrl(GOOGLE_PHOTO);
    setShowPhotoToOthers(true);
    assert.equal(getShowPhotoToOthers(), true);
    assert.equal(getShareablePhotoUrl(), GOOGLE_PHOTO);
  });

  it('sin foto guardada no se comparte nada aunque el interruptor esté activado', () => {
    installStorage();
    setShowPhotoToOthers(true);
    assert.equal(getShareablePhotoUrl(), undefined);
  });

  it('una foto guardada que no pasa la lista no se comparte ni se muestra', () => {
    const local = installStorage();
    local.setItem('cartas.accountPhotoUrl', 'https://evil.com/foto.jpg');
    setShowPhotoToOthers(true);
    assert.equal(getAccountPhotoUrl(), null);
    assert.equal(getShareablePhotoUrl(), undefined);
  });

  it('al guardar null se borra la foto (desvincular, cerrar sesión, jugar sin cuenta)', () => {
    installStorage();
    storeAccountPhotoUrl(GOOGLE_PHOTO);
    storeAccountPhotoUrl(null);
    assert.equal(getAccountPhotoUrl(), null);
  });
});

describe('foto de perfil: el cliente solo la envía con el interruptor activado', () => {
  it('rooms.ts adjunta photoUrl en crear, solo, unirse y matchmaking desde el gating compartido', () => {
    const rooms = read('src/lib/rooms.ts');
    for (const fn of ['createRoom', 'createSoloRoom', 'joinRoom', 'quickplayRoom']) {
      assert.ok(rooms.includes(`export function ${fn}`), `rooms: debe existir ${fn}()`);
    }
    assert.ok(rooms.includes('getShareablePhotoUrl'), 'rooms: el envío pasa por getShareablePhotoUrl()');
    assert.ok(rooms.includes('...photoField()'), 'rooms: las cuatro acciones adjuntan el campo de foto');
    assert.ok(rooms.includes("return photoUrl ? { photoUrl } : {}"), 'rooms: sin foto compartible no se envía nada');
  });

  it('account.ts refresca la foto al entrar y la borra al desvincular o cerrar sesión', () => {
    const account = read('src/lib/account.ts');
    assert.ok(account.includes('export async function refreshAccountPhoto'), 'account: existe refreshAccountPhoto()');
    assert.ok(account.includes('extractAccountPhotoUrl'), 'account: la foto se lee de user_metadata');
    assert.ok(account.includes('await refreshAccountPhoto()'), 'account: se refresca tras entrar');
    for (const fn of ['unlinkAccount', 'signOut', 'chooseLocalOnly']) {
      const start = account.indexOf(`export ${fn.includes('choose') ? 'function' : 'async function'} ${fn}`);
      assert.ok(start !== -1, `account: existe ${fn}()`);
      const body = account.slice(start, start + 600);
      assert.ok(body.includes('storeAccountPhotoUrl(null)'), `account: ${fn}() borra la foto`);
    }
  });
});

describe('foto de perfil: el servidor la acepta fail-soft en la sala', () => {
  it('crear con foto válida la proyecta en el jugador; con foto inválida la sala se crea igual pero sin foto', async () => {
    const store = new MemoryStore();
    const good = await ok(store, { action: 'create', game: 'casino', name: 'Ana', photoUrl: GOOGLE_PHOTO, ...A });
    assert.equal(good.players[0].photoUrl, GOOGLE_PHOTO);

    const bad = await ok(store, { action: 'create', game: 'tresydos', name: 'Beto', photoUrl: 'https://evil.com/foto.jpg', ...B });
    assert.equal(bad.players[0].photoUrl, undefined);
    const tooLong = await ok(store, {
      action: 'create',
      game: 'casino',
      name: 'Beto',
      photoUrl: `https://lh3.googleusercontent.com/${'x'.repeat(500)}`,
      ...B,
    });
    assert.equal(tooLong.players[0].photoUrl, undefined);
  });

  it('unirse y matchmaking también proyectan la foto', async () => {
    const store = new MemoryStore();
    const created = await ok(store, { action: 'create', game: 'casino', name: 'Ana', photoUrl: GOOGLE_PHOTO, ...A });
    const joined = await ok(store, { action: 'join', code: created.code, name: 'Beto', photoUrl: FACEBOOK_PHOTO, ...B });
    assert.equal(joined.players[1].photoUrl, FACEBOOK_PHOTO);
    assert.equal(joined.players[0].photoUrl, GOOGLE_PHOTO);

    const quick = await ok(store, { action: 'quickplay', game: 'tresydos', name: 'Ana', photoUrl: GOOGLE_PHOTO, ...A });
    assert.equal(quick.players[0].photoUrl, GOOGLE_PHOTO);
  });

  it('un cliente viejo que no envía foto no rompe nada (la sala se crea sin foto)', async () => {
    const store = new MemoryStore();
    const created = await ok(store, { action: 'create', game: 'casino', name: 'Ana', ...A });
    assert.equal(created.players[0].photoUrl, undefined);
  });
});

describe('foto de perfil: amigos y ranking la muestran cuando se compartió', () => {
  it('la lista de amigos trae la foto del amigo que la compartió', async () => {
    const store = new MemoryStore();
    const created = await ok(store, { action: 'create', game: 'casino', name: 'Ana', photoUrl: GOOGLE_PHOTO, ...A });
    await ok(store, { action: 'join', code: created.code, name: 'Beto', ...B });
    await okData(store, { action: 'friend_request', targetId: B.playerId, ...A });
    await okData(store, { action: 'friend_accept', requesterId: A.playerId, ...B });
    const list = await okData(store, { action: 'friends_list', ...B });
    assert.equal(list.kind, 'friends');
    if (list.kind !== 'friends') throw new Error('tipo inesperado');
    assert.equal(list.friends.length, 1);
    assert.equal(list.friends[0].photoUrl, GOOGLE_PHOTO);
  });

  it('si el amigo no compartió foto, la lista no trae ninguna (sin romper nada)', async () => {
    const store = new MemoryStore();
    const created = await ok(store, { action: 'create', game: 'casino', name: 'Ana', ...A });
    await ok(store, { action: 'join', code: created.code, name: 'Beto', ...B });
    await okData(store, { action: 'friend_request', targetId: B.playerId, ...A });
    await okData(store, { action: 'friend_accept', requesterId: A.playerId, ...B });
    const list = await okData(store, { action: 'friends_list', ...B });
    if (list.kind !== 'friends') throw new Error('tipo inesperado');
    assert.equal(list.friends[0].photoUrl, undefined);
  });

  it('la búsqueda de amigos también trae la foto', async () => {
    const store = new MemoryStore();
    await ok(store, { action: 'create', game: 'casino', name: 'Ana', photoUrl: GOOGLE_PHOTO, ...A });
    await ok(store, { action: 'create', game: 'casino', name: 'Beto', ...B });
    const found = await okData(store, { action: 'friend_search', query: 'Ana', ...B });
    assert.equal(found.kind, 'friendSearch');
    if (found.kind !== 'friendSearch') throw new Error('tipo inesperado');
    assert.equal(found.players[0].photoUrl, GOOGLE_PHOTO);
  });

  it('el ranking trae la foto de los dos humanos tras una partida completa', async () => {
    const store = new MemoryStore();
    await playDuoCasinoWithPhotos(store);
    const season = seasonId(new Date());
    const board = await okData(store, { action: 'ranking', season, ...A });
    assert.equal(board.kind, 'ranking');
    if (board.kind !== 'ranking') throw new Error('tipo inesperado');
    assert.equal(board.entries.length, 2);
    const ana = board.entries.find((e) => e.name === 'Ana');
    const beto = board.entries.find((e) => e.name === 'Beto');
    assert.ok(ana && beto);
    assert.equal(ana.photoUrl, GOOGLE_PHOTO);
    assert.equal(beto.photoUrl, FACEBOOK_PHOTO);
  });

  it('apagar el interruptor no borra la última foto compartida del perfil', async () => {
    const store = new MemoryStore();
    // Primero comparte la foto; luego entra a otra sala sin enviarla.
    const first = await ok(store, { action: 'create', game: 'casino', name: 'Ana', photoUrl: GOOGLE_PHOTO, ...A });
    await ok(store, { action: 'join', code: first.code, name: 'Ana', ...A });
    const profile = await store.getProfile(A.playerId);
    assert.equal(profile?.photoUrl, GOOGLE_PHOTO);
    // La sala nueva no lleva la foto (el interruptor está apagado).
    const second = await ok(store, { action: 'create', game: 'tresydos', name: 'Ana', ...A });
    assert.equal(second.players[0].photoUrl, undefined);
    assert.equal((await store.getProfile(A.playerId))?.photoUrl, GOOGLE_PHOTO);
  });
});

describe('foto de perfil: el Avatar pinta la foto y cae al SVG si falla', () => {
  const CODE = 'm3.2.5.1.2.0.1.0.0.0.0.0.0';

  function renderAvatar(props: { code: string; photoUrl?: string }): string {
    return renderToStaticMarkup(React.createElement(Avatar, { ...props, className: 'h-8 w-8' }));
  }

  it('con foto pinta un <img> con la URL; sin foto pinta el SVG de siempre', () => {
    const withPhoto = renderAvatar({ code: CODE, photoUrl: GOOGLE_PHOTO });
    assert.match(withPhoto, new RegExp(`<img[^>]*src="${GOOGLE_PHOTO.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
    assert.match(withPhoto, /object-cover/);
    const withoutPhoto = renderAvatar({ code: CODE });
    assert.doesNotMatch(withoutPhoto, /<img/);
    assert.match(withoutPhoto, /<svg/);
  });

  it('con foto pero sin código de avatar válido, la foto manda (el SVG no existe)', () => {
    const html = renderAvatar({ code: 'no-es-un-avatar', photoUrl: GOOGLE_PHOTO });
    assert.match(html, /<img/);
  });

  it('el fallo de carga vuelve al SVG (onError) y al cambiar de foto se reintenta', () => {
    const avatar = read('src/components/avatar/Avatar.tsx');
    assert.ok(avatar.includes('onError'), 'Avatar: la <img> tiene onError');
    assert.ok(avatar.includes('setPhotoFailed(true)'), 'Avatar: al fallar se marca la foto como fallida');
    assert.ok(avatar.includes('useEffect'), 'Avatar: al cambiar photoUrl se reintenta');
    assert.ok(avatar.includes('photoUrl && !photoFailed'), 'Avatar: sin foto o con foto fallida, va al SVG');
  });

  it('los asientos, la espera y los modales pasan la foto al Avatar', () => {
    assert.ok(read('src/components/cagao/PlayerSeat.tsx').includes('photoUrl={photoUrl}'), 'PlayerSeat: la placa recibe la foto');
    for (const table of [
      'src/components/CasinoTable.tsx',
      'src/components/TresYDosTable.tsx',
      'src/components/robaito/RobaitoTable.tsx',
      'src/components/cagao/GameTable.tsx',
    ]) {
      const src = read(table);
      assert.ok(src.includes('photoUrl={state.players[s].photoUrl}'), `${table}: el asiento pasa la foto`);
      assert.ok(src.includes('photoUrl={state.players[seat].photoUrl}'), `${table}: mi placa pasa la foto`);
    }
    assert.ok(read('src/components/WaitingRoom.tsx').includes('photoUrl={player.photoUrl}'), 'WaitingRoom: la fila pasa la foto');
    for (const modal of ['src/components/RankingModal.tsx', 'src/components/TournamentModal.tsx']) {
      assert.ok(read(modal).includes('photoUrl={entry.photoUrl}'), `${modal}: la fila pasa la foto`);
    }
    assert.ok(read('src/components/FriendsModal.tsx').includes('photoUrl={friend.photoUrl}'), 'FriendsModal: la fila pasa la foto');
  });

  it('el perfil muestra la foto y el interruptor solo cuando hay foto vinculada', () => {
    const profile = read('src/components/ProfileModal.tsx');
    assert.ok(profile.includes('photoUrl={photoUrl ?? undefined}'), 'ProfileModal: el encabezado pinta la foto');
    assert.ok(profile.includes('Mostrar mi foto a los demás jugadores'), 'ProfileModal: el interruptor existe');
    assert.ok(profile.includes('role="switch"'), 'ProfileModal: el interruptor es un switch accesible');
    assert.ok(profile.includes('{photoUrl && ('), 'ProfileModal: el interruptor solo sale con foto');
    const lobby = read('src/components/Lobby.tsx');
    assert.ok(lobby.includes('photoUrl={photoUrl ?? undefined}'), 'Lobby: el encabezado pinta la foto');
  });
});
