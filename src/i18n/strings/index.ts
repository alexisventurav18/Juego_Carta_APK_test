/**
 * Diccionarios completos: un fragmento por área de la app, cada uno con sus
 * claves prefijadas (menu., store., casino.…). Cada fragmento declara su
 * inglés como Record de las claves de su español, así que una clave sin
 * traducir rompe el typecheck; tests/i18n.test.ts además comprueba la
 * paridad en runtime, que no haya claves duplicadas entre fragmentos y que
 * los marcadores {param} coincidan entre idiomas.
 */
import * as cagao from './cagao';
import * as casino from './casino';
import * as common from './common';
import * as menu from './menu';
import * as options from './options';
import * as profile from './profile';
import * as results from './results';
import * as robaito from './robaito';
import * as room from './room';
import * as server from './server';
import * as social from './social';
import * as store from './store';
import * as tresydos from './tresydos';
import * as tutorial from './tutorial';

export const fragments = {
  cagao,
  casino,
  common,
  menu,
  options,
  profile,
  results,
  robaito,
  room,
  server,
  social,
  store,
  tresydos,
  tutorial,
} as const;

export const es = {
  ...common.es,
  ...menu.es,
  ...options.es,
  ...store.es,
  ...profile.es,
  ...social.es,
  ...room.es,
  ...casino.es,
  ...tresydos.es,
  ...cagao.es,
  ...robaito.es,
  ...results.es,
  ...tutorial.es,
  ...server.es,
};

export const en: Record<keyof typeof es, string> = {
  ...common.en,
  ...menu.en,
  ...options.en,
  ...store.en,
  ...profile.en,
  ...social.en,
  ...room.en,
  ...casino.en,
  ...tresydos.en,
  ...cagao.en,
  ...robaito.en,
  ...results.en,
  ...tutorial.en,
  ...server.en,
};

export type TranslationKey = keyof typeof es;

export const dictionaries = { es, en } as const;
