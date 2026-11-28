import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AdMobPlugin, RewardAdPluginEvents } from '@capacitor-community/admob';
import {
  consumeRewardedSuppression,
  interstitialAds,
  maybeShowInterstitialOnMatchExit,
  noteRewardedShownInResults,
  REWARDED_AD_UNIT_ID,
  RewardedAds,
} from '../src/lib/ads';
import {
  defaultEconomy,
  grantDoubleReward,
  grantFreeCoinsReward,
  loadEconomy,
  REWARDED_DOUBLE_MAX_PER_DAY,
  REWARDED_FREE_COINS_AMOUNT,
  REWARDED_FREE_COINS_MAX_PER_DAY,
  rewardedDoublesLeft,
  rewardedFreeCoinsLeft,
  sanitizeRewardedDaily,
  todayKey,
} from '../src/lib/economy';
import { sanitizeProgressSnapshot } from '../src/games/progress';
import { DEFAULT_VISUAL_PREFS } from '../src/lib/visualPrefs';

/** Nombres de evento del plugin rewarded, sin cargar el paquete real en los tests. */
const EVENTS = {
  Loaded: 'onRewardedVideoAdLoaded',
  FailedToLoad: 'onRewardedVideoAdFailedToLoad',
  Showed: 'onRewardedVideoAdShowed',
  FailedToShow: 'onRewardedVideoAdFailedToShow',
  Dismissed: 'onRewardedVideoAdDismissed',
  Rewarded: 'onRewardedVideoAdReward',
} as unknown as typeof RewardAdPluginEvents;

type ShowMode = 'reward' | 'dismiss' | 'fail' | 'event-only' | 'hang';

interface FakeRewardedPlugin {
  initialize: () => Promise<void>;
  prepareRewardVideoAd: (options: { adId: string }) => Promise<{ adUnitId: string }>;
  showRewardVideoAd: () => Promise<{ type: string; amount: number }>;
  addListener: (event: string, cb: (...args: never[]) => void) => Promise<{ remove: () => Promise<void> }>;
  emit: (event: string) => void;
  counts: () => { init: number; prepare: number; show: number };
  lastAdId: () => string | null;
}

function makeFakeRewardedPlugin(
  opts: { initFails?: boolean; prepareFails?: boolean; showMode?: ShowMode } = {},
): FakeRewardedPlugin {
  const listeners = new Map<string, Array<(...args: never[]) => void>>();
  let init = 0;
  let prepare = 0;
  let show = 0;
  let lastAdId: string | null = null;
  const mode = opts.showMode ?? 'reward';
  return {
    initialize: async () => {
      init++;
      if (opts.initFails) throw new Error('init fail');
    },
    prepareRewardVideoAd: async (options: { adId: string }) => {
      prepare++;
      lastAdId = options.adId;
      if (opts.prepareFails) throw new Error('prepare fail');
      return { adUnitId: options.adId };
    },
    showRewardVideoAd: async () => {
      show++;
      if (mode === 'fail') throw new Error('show fail');
      if (mode === 'reward') {
        for (const cb of listeners.get(EVENTS.Rewarded as unknown as string) ?? []) cb();
        return { type: 'coins', amount: 1 };
      }
      if (mode === 'event-only') {
        for (const cb of listeners.get(EVENTS.Rewarded as unknown as string) ?? []) cb();
      }
      // 'dismiss' y 'hang': la promesa no se resuelve (el cierre sin
      // recompensa solo llega por el evento Dismissed, que emite el test).
      return new Promise(() => undefined);
    },
    addListener: async (event: string, cb: (...args: never[]) => void) => {
      const list = listeners.get(event) ?? [];
      list.push(cb);
      listeners.set(event, list);
      return { remove: async () => undefined };
    },
    emit: (event: string) => {
      for (const cb of listeners.get(event) ?? []) cb();
    },
    counts: () => ({ init, prepare, show }),
    lastAdId: () => lastAdId,
  };
}

function asPlugin(fake: FakeRewardedPlugin): AdMobPlugin {
  return fake as unknown as AdMobPlugin;
}

describe('RewardedAds con plugin falso', () => {
  it('inicializa y precarga el rewarded con la ID real "Duplicar ganancia"', async () => {
    const fake = makeFakeRewardedPlugin();
    const ads = new RewardedAds();
    await ads.initWithPlugin(asPlugin(fake), EVENTS);
    assert.equal(fake.counts().init, 1);
    assert.equal(fake.counts().prepare, 1);
    assert.equal(fake.lastAdId(), REWARDED_AD_UNIT_ID);
    assert.equal(REWARDED_AD_UNIT_ID, 'ca-app-pub-3081002488082091/5903543186');
    assert.equal(ads.isReady(), true);
  });

  it('anuncio completo (recompensa) devuelve true y recarga el siguiente', async () => {
    const fake = makeFakeRewardedPlugin({ showMode: 'reward' });
    const ads = new RewardedAds();
    await ads.initWithPlugin(asPlugin(fake), EVENTS);
    assert.equal(await ads.showForReward(false), true);
    assert.equal(fake.counts().show, 1);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(fake.counts().prepare, 2, 'tras mostrar se precarga el siguiente');
  });

  it('la recompensa llega aunque solo dispare el evento Rewarded', async () => {
    const fake = makeFakeRewardedPlugin({ showMode: 'event-only' });
    const ads = new RewardedAds();
    await ads.initWithPlugin(asPlugin(fake), EVENTS);
    assert.equal(await ads.showForReward(false), true);
  });

  it('cerrado antes (Dismissed sin recompensa) devuelve false', async () => {
    const fake = makeFakeRewardedPlugin({ showMode: 'dismiss' });
    const ads = new RewardedAds();
    await ads.initWithPlugin(asPlugin(fake), EVENTS);
    const pending = ads.showForReward(false);
    // El cierre llega por el evento, no por la promesa de show.
    await new Promise((resolve) => setTimeout(resolve, 0));
    fake.emit(EVENTS.Dismissed as unknown as string);
    assert.equal(await pending, false);
    assert.equal(fake.counts().show, 1);
  });

  it('si mostrar falla devuelve false y no lanza', async () => {
    const fake = makeFakeRewardedPlugin({ showMode: 'fail' });
    const ads = new RewardedAds();
    await ads.initWithPlugin(asPlugin(fake), EVENTS);
    assert.equal(await ads.showForReward(false), false);
  });

  it('sin anuncio listo no muestra nada', async () => {
    const fake = makeFakeRewardedPlugin({ prepareFails: true });
    const ads = new RewardedAds();
    await ads.initWithPlugin(asPlugin(fake), EVENTS);
    assert.equal(ads.isReady(), false);
    assert.equal(await ads.showForReward(false), false);
    assert.equal(fake.counts().show, 0);
  });

  it('con "quitar anuncios" no muestra aunque esté listo', async () => {
    const fake = makeFakeRewardedPlugin();
    const ads = new RewardedAds();
    await ads.initWithPlugin(asPlugin(fake), EVENTS);
    assert.equal(await ads.showForReward(true), false);
    assert.equal(fake.counts().show, 0);
  });

  it('mientras se muestra un rewarded no se puede mostrar otro', async () => {
    const fake = makeFakeRewardedPlugin({ showMode: 'dismiss' });
    const ads = new RewardedAds();
    await ads.initWithPlugin(asPlugin(fake), EVENTS);
    const first = ads.showForReward(false);
    assert.equal(await ads.showForReward(false), false, 'el segundo intento se rechaza en el acto');
    fake.emit(EVENTS.Dismissed as unknown as string);
    assert.equal(await first, false);
    assert.equal(fake.counts().show, 1);
  });

  it('si inicializar falla, todo es no-op y no lanza', async () => {
    const fake = makeFakeRewardedPlugin({ initFails: true });
    const ads = new RewardedAds();
    await ads.initWithPlugin(asPlugin(fake), EVENTS);
    assert.equal(ads.isReady(), false);
    assert.equal(await ads.showForReward(false), false);
    assert.equal(fake.counts().show, 0);
  });

  it('sin plugin (web) no muestra nada', async () => {
    const ads = new RewardedAds();
    assert.equal(await ads.showForReward(false), false);
  });
});

describe('supresión del interstitial tras un rewarded en resultados', () => {
  it('el flag se consume de un solo uso', () => {
    assert.equal(consumeRewardedSuppression(), false, 'empieza apagado');
    noteRewardedShownInResults();
    assert.equal(consumeRewardedSuppression(), true);
    assert.equal(consumeRewardedSuppression(), false, 'la segunda lectura ya no lo ve');
  });

  it('salir sin partida terminada no consume el flag', () => {
    noteRewardedShownInResults();
    maybeShowInterstitialOnMatchExit(false);
    assert.equal(consumeRewardedSuppression(), true, 'sigue ahí para la salida de resultados');
  });

  it('salir de resultados tras un rewarded no muestra el interstitial, y la siguiente salida sí', async () => {
    const listeners = new Map<string, Array<(...args: never[]) => void>>();
    let show = 0;
    let prepare = 0;
    const fake = {
      initialize: async () => undefined,
      prepareInterstitial: async () => {
        prepare++;
        return { adId: 'x' };
      },
      showInterstitial: async () => {
        show++;
      },
      addListener: async (event: string, cb: (...args: never[]) => void) => {
        const list = listeners.get(event) ?? [];
        list.push(cb);
        listeners.set(event, list);
        return { remove: async () => undefined };
      },
    };
    const events = {
      Loaded: 'interstitialAdLoaded',
      FailedToLoad: 'interstitialAdFailedToLoad',
      Showed: 'interstitialAdShowed',
      FailedToShow: 'interstitialAdFailedToShow',
      Dismissed: 'interstitialAdDismissed',
    } as unknown as Parameters<(typeof interstitialAds)['initWithPlugin']>[1];
    await interstitialAds.initWithPlugin(fake as unknown as AdMobPlugin, events);
    assert.equal(prepare, 1);
    noteRewardedShownInResults();
    maybeShowInterstitialOnMatchExit(true);
    assert.equal(show, 0, 'con rewarded en esta pantalla no hay interstitial');
    maybeShowInterstitialOnMatchExit(true);
    // La segunda salida cae en el cooldown del intento anterior? No: el
    // intento suprimido no anota lastShownAtMs, así que esta sí muestra.
    assert.equal(show, 1, 'la siguiente salida vuelve a poder mostrarlo');
  });
});

describe('contadores diarios de rewarded (economía pura)', () => {
  const DAY = new Date(2026, 10, 28, 12, 0, 0);
  const NEXT_DAY = new Date(2026, 10, 29, 12, 0, 0);
  const TODAY = todayKey(DAY);

  it('empiezan a 0 con 5 duplicados y 5 monedas gratis al día', () => {
    const state = defaultEconomy();
    assert.deepEqual(state.rewardedDaily, { date: null, doubles: 0, freeCoins: 0 });
    assert.equal(REWARDED_DOUBLE_MAX_PER_DAY, 5);
    assert.equal(REWARDED_FREE_COINS_MAX_PER_DAY, 5);
    assert.equal(REWARDED_FREE_COINS_AMOUNT, 50);
    assert.equal(rewardedDoublesLeft(state, DAY), 5);
    assert.equal(rewardedFreeCoinsLeft(state, DAY), 5);
  });

  it('duplicar otorga otra vez la misma cantidad y gasta un duplicado', () => {
    const base = { ...defaultEconomy(), coins: 100 };
    const first = grantDoubleReward(base, 100, DAY);
    assert.equal(first.granted, 100);
    assert.equal(first.state.coins, 200);
    assert.deepEqual(first.state.rewardedDaily, { date: TODAY, doubles: 1, freeCoins: 0 });
    assert.equal(rewardedDoublesLeft(first.state, DAY), 4);
  });

  it('el tope de duplicados es 5 al día y al día siguiente vuelve a 0', () => {
    let state = { ...defaultEconomy(), coins: 0 };
    for (let i = 0; i < 5; i++) {
      const result = grantDoubleReward(state, 10, DAY);
      assert.equal(result.granted, 10, `duplicado ${i + 1}`);
      state = result.state;
    }
    assert.equal(rewardedDoublesLeft(state, DAY), 0);
    const sixth = grantDoubleReward(state, 10, DAY);
    assert.equal(sixth.granted, 0, 'el sexto duplicado no paga');
    assert.equal(sixth.state.coins, state.coins);
    const nextDay = grantDoubleReward(state, 10, NEXT_DAY);
    assert.equal(nextDay.granted, 10, 'al cambiar de día el contador vuelve a 0');
    assert.deepEqual(nextDay.state.rewardedDaily, { date: todayKey(NEXT_DAY), doubles: 1, freeCoins: 0 });
  });

  it('duplicar 0 no gasta duplicado', () => {
    const result = grantDoubleReward(defaultEconomy(), 0, DAY);
    assert.equal(result.granted, 0);
    assert.deepEqual(result.state.rewardedDaily, { date: null, doubles: 0, freeCoins: 0 });
  });

  it('las monedas gratis son +50, máx. 5 al día, y no gastan duplicados', () => {
    let state = defaultEconomy();
    for (let i = 0; i < 5; i++) {
      const result = grantFreeCoinsReward(state, DAY);
      assert.equal(result.granted, 50, `moneda gratis ${i + 1}`);
      state = result.state;
    }
    assert.equal(state.coins, 250);
    assert.equal(rewardedFreeCoinsLeft(state, DAY), 0);
    assert.equal(rewardedDoublesLeft(state, DAY), 5, 'el tope de duplicados sigue intacto');
    const sixth = grantFreeCoinsReward(state, DAY);
    assert.equal(sixth.granted, 0, 'la sexta no paga');
    const nextDay = grantFreeCoinsReward(state, NEXT_DAY);
    assert.equal(nextDay.granted, 50, 'al día siguiente vuelve a haber');
  });

  it('duplicar no gasta monedas gratis y viceversa (topes separados)', () => {
    const afterDouble = grantDoubleReward(defaultEconomy(), 80, DAY).state;
    assert.equal(rewardedFreeCoinsLeft(afterDouble, DAY), 5);
    const afterFree = grantFreeCoinsReward(defaultEconomy(), DAY).state;
    assert.equal(rewardedDoublesLeft(afterFree, DAY), 5);
  });

  it('sanitize acepta valores válidos y limpia los raros', () => {
    assert.deepEqual(sanitizeRewardedDaily({ date: TODAY, doubles: 2, freeCoins: 3 }), {
      date: TODAY,
      doubles: 2,
      freeCoins: 3,
    });
    assert.deepEqual(sanitizeRewardedDaily({ date: 'ayer', doubles: 9, freeCoins: -1 }), {
      date: null,
      doubles: 5,
      freeCoins: 0,
    });
    assert.deepEqual(sanitizeRewardedDaily(null), { date: null, doubles: 0, freeCoins: 0 });
    assert.deepEqual(sanitizeRewardedDaily('nada'), { date: null, doubles: 0, freeCoins: 0 });
  });

  it('una economía vieja sin el campo queda a 0 y se guarda', () => {
    const loaded = loadEconomy(JSON.stringify({ coins: 50 }), DEFAULT_VISUAL_PREFS);
    assert.deepEqual(loaded.rewardedDaily, { date: null, doubles: 0, freeCoins: 0 });
    const kept = loadEconomy(
      JSON.stringify({ coins: 50, rewardedDaily: { date: TODAY, doubles: 2, freeCoins: 1 } }),
      DEFAULT_VISUAL_PREFS,
    );
    assert.deepEqual(kept.rewardedDaily, { date: TODAY, doubles: 2, freeCoins: 1 });
  });
});

function fullEconomy(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    coins: 10,
    wins: 0,
    gamesPlayed: 0,
    losses: 0,
    streak: 0,
    bestStreak: 0,
    winsByGame: { casino: 0, tresydos: 0, robaito: 0, cagao: 0 },
    xp: 0,
    lastDailyDate: null,
    ownedCardBacks: [],
    ownedTables: [],
    ownedMenus: [],
    awarded: [],
    missions: { daily: [], weekly: [] },
    dailyStreak: { days: 0, lastDate: null },
    achievements: { unlocked: [], claimed: [] },
    adsRemoved: false,
    ...overrides,
  };
}

describe('contadores rewarded en la foto de la nube', () => {
  it('la foto conserva los contadores', () => {
    const snapshot = sanitizeProgressSnapshot({
      economy: fullEconomy({ rewardedDaily: { date: '2026-11-28', doubles: 4, freeCoins: 2 } }),
      visualPrefs: null,
    });
    assert.deepEqual(snapshot?.economy.rewardedDaily, { date: '2026-11-28', doubles: 4, freeCoins: 2 });
  });

  it('la foto sin el campo lo deja a 0', () => {
    const snapshot = sanitizeProgressSnapshot({ economy: fullEconomy(), visualPrefs: null });
    assert.deepEqual(snapshot?.economy.rewardedDaily, { date: null, doubles: 0, freeCoins: 0 });
  });

  it('la foto con contadores imposibles los limita', () => {
    const snapshot = sanitizeProgressSnapshot({
      economy: fullEconomy({ rewardedDaily: { date: 'no-fecha', doubles: 99, freeCoins: -3 } }),
      visualPrefs: null,
    });
    assert.deepEqual(snapshot?.economy.rewardedDaily, { date: null, doubles: 5, freeCoins: 0 });
  });
});
