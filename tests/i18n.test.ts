import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { en, es, fragments } from '../src/i18n/strings';
import {
  LANGUAGE_STORAGE_KEY,
  getLanguage,
  readStoredLanguage,
  reloadLanguageFromStorage,
  setLanguage,
} from '../src/i18n/language';
import { translate } from '../src/i18n';

/**
 * Valores que legítimamente coinciden en ambos idiomas (nombres propios y
 * préstamos ya asentados). Todo lo demás debe estar traducido de verdad:
 * si una clave nueva cae aquí por accidente, el test lo caza.
 */
const IDENTICAL_ALLOWED = new Set([
  'common.no', // No / No
  'common.ranking', // Ranking / Ranking
  'profile.avatar', // Avatar / Avatar
  'profile.avatarHairAfro', // Afro / Afro
  'profile.avatarHairPixie', // Pixie / Pixie
]);

function placeholders(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

describe('diccionarios i18n', () => {
  it('español e inglés tienen exactamente las mismas claves', () => {
    assert.deepEqual(Object.keys(en).sort(), Object.keys(es).sort());
  });

  it('ningún valor está vacío', () => {
    for (const [key, value] of Object.entries(es)) assert.ok(value.trim(), `es vacío: ${key}`);
    for (const [key, value] of Object.entries(en)) assert.ok(value.trim(), `en vacío: ${key}`);
  });

  it('cada fragmento usa su prefijo y no duplica claves de otro', () => {
    const seen = new Map<string, string>();
    for (const [name, fragment] of Object.entries(fragments)) {
      for (const key of Object.keys(fragment.es)) {
        assert.ok(key.startsWith(`${name}.`), `${key} no lleva el prefijo ${name}.`);
        assert.ok(!seen.has(key), `${key} duplicada en ${seen.get(key)} y ${name}`);
        seen.set(key, name);
      }
      assert.deepEqual(
        Object.keys(fragment.en).sort(),
        Object.keys(fragment.es).sort(),
        `fragmento ${name} sin paridad`,
      );
    }
  });

  it('los marcadores {param} coinciden entre idiomas', () => {
    for (const key of Object.keys(es) as (keyof typeof es)[]) {
      assert.deepEqual(placeholders(en[key]), placeholders(es[key]), `marcadores distintos en ${key}`);
    }
  });

  it('el inglés está traducido, no copiado del español', () => {
    for (const key of Object.keys(es) as (keyof typeof es)[]) {
      if (IDENTICAL_ALLOWED.has(key)) continue;
      if (!/[a-záéíóúñ]/i.test(es[key])) continue; // solo símbolos/números
      assert.notEqual(en[key], es[key], `${key} sin traducir: ${es[key]}`);
    }
  });
});

describe('translate', () => {
  it('traduce al idioma pedido y rellena marcadores', () => {
    assert.equal(translate('common.options', undefined, 'es'), 'Opciones');
    assert.equal(translate('common.options', undefined, 'en'), 'Options');
    assert.equal(
      translate('options.gamepadConnected', { name: 'Xbox' }, 'en'),
      'Controller connected: Xbox',
    );
    assert.equal(
      translate('options.gamepadConnected', { name: 'Xbox' }, 'es'),
      'Mando conectado: Xbox',
    );
  });

  it('un marcador sin valor se deja visible en vez de esconder texto', () => {
    assert.equal(translate('options.gamepadConnected', {}, 'en'), 'Controller connected: {name}');
  });
});

describe('persistencia del idioma', () => {
  function withStorage(initial: Record<string, string>, run: () => void): Map<string, string> {
    const data = new Map(Object.entries(initial));
    const stub = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    };
    const previous = (globalThis as { localStorage?: unknown }).localStorage;
    (globalThis as { localStorage?: unknown }).localStorage = stub;
    try {
      run();
    } finally {
      (globalThis as { localStorage?: unknown }).localStorage = previous;
      reloadLanguageFromStorage();
    }
    return data;
  }

  it('sin elección guardada, español por defecto', () => {
    withStorage({}, () => {
      assert.equal(readStoredLanguage(), 'es');
      assert.equal(reloadLanguageFromStorage(), 'es');
      assert.equal(getLanguage(), 'es');
    });
  });

  it('setLanguage guarda la elección y se recupera al recargar', () => {
    const data = withStorage({}, () => {
      setLanguage('en');
      assert.equal(getLanguage(), 'en');
    });
    assert.equal(data.get(LANGUAGE_STORAGE_KEY), 'en');
    withStorage({ [LANGUAGE_STORAGE_KEY]: 'en' }, () => {
      assert.equal(reloadLanguageFromStorage(), 'en');
      setLanguage('es');
      assert.equal(getLanguage(), 'es');
    });
  });

  it('un valor guardado no válido cae a español', () => {
    withStorage({ [LANGUAGE_STORAGE_KEY]: 'fr' }, () => {
      assert.equal(readStoredLanguage(), 'es');
      assert.equal(reloadLanguageFromStorage(), 'es');
    });
  });
});
