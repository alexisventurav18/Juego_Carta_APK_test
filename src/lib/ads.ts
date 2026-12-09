/*
 * Anuncios (AdMob) — interstitials entre partidas y rewarded opcionales.
 *
 * Reglas que cumple este módulo:
 *  - Un interstitial solo se muestra al SALIR del panel de resultados de
 *    una partida terminada (al tocar "Salir" o "Jugar otra partida"), nunca
 *    durante una partida y nunca mientras el panel sigue visible.
 *  - Como mucho 1 interstitial cada 3 minutos.
 *  - Si el jugador compró "quitar anuncios" (economy.adsRemoved), no hay
 *    anuncios en absoluto.
 *  - Degradación elegante: en web, sin plugin, si AdMob no inicializa o si
 *    cargar/mostrar falla, todo es un no-op silencioso. El juego nunca se
 *    bloquea, nunca espera un anuncio y nunca muestra un error por anuncios.
 *
 * Además, anuncios con recompensa (rewarded, opcionales y a petición del
 * jugador): duplicar una ganancia o llevarse monedas gratis en la Tienda.
 * La recompensa SOLO se otorga si el anuncio se ve completo: el plugin
 * resuelve `showRewardVideoAd()` únicamente cuando el usuario gana la
 * recompensa (ver RewardedAds.showForReward). Si se cierra antes o falla,
 * no se otorga nada.
 *
 * IDs reales de la cuenta AdMob de Alexis (cuenta nueva creada 2026-12-09,
 * pub-6264782089216023; la anterior pub-3081002488082091 se canceló al
 * corregir el perfil de pagos a Particular). La cuenta está en USD;
 * método de pago e info fiscal US todavía pendientes (AdMob avisa que las
 * unidades no sirven anuncios hasta añadir los datos de pago) y la cuenta
 * está en revisión (suele tardar 24 h).
 */

import { Capacitor } from '@capacitor/core';
import type {
  AdMobPlugin,
  InterstitialAdPluginEvents,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';
import { getEconomy } from './economy';

/** ID de la app en AdMob (Android). Cuenta real de Alexis. */
export const ADMOB_APP_ID = 'ca-app-pub-6264782089216023~5688996166';
/** Bloque interstitial "Intersticial entre partidas". Cuenta real de Alexis. */
export const INTERSTITIAL_AD_UNIT_ID = 'ca-app-pub-6264782089216023/5673905484';
/**
 * Bloque rewarded "Duplicar ganancia". Cuenta real de Alexis: para cambiarlo
 * hay que crear otro bloque rewarded en AdMob y poner aquí su ID.
 */
export const REWARDED_AD_UNIT_ID = 'ca-app-pub-6264782089216023/4360823819';

/** Como mucho un interstitial cada 3 minutos. */
export const AD_COOLDOWN_MS = 3 * 60 * 1000;

export interface AdGateState {
  /** "Quitar anuncios" comprado: sin anuncios. */
  adsRemoved: boolean;
  /** Cuándo se mostró el último interstitial (ms desde epoch), o null. */
  lastShownAtMs: number | null;
}

/**
 * Pura: ¿toca mostrar un interstitial ahora?
 * Solo tras una partida completada, sin "quitar anuncios" y con el
 * cooldown cumplido desde el último anuncio.
 */
export function shouldShowInterstitial(gate: AdGateState, matchFinished: boolean, nowMs: number): boolean {
  if (!matchFinished) return false;
  if (gate.adsRemoved) return false;
  if (gate.lastShownAtMs !== null && nowMs - gate.lastShownAtMs < AD_COOLDOWN_MS) return false;
  return true;
}

/**
 * Controla un interstitial de AdMob: inicializa el SDK una vez, precarga
 * el anuncio para tenerlo listo entre partidas y lo muestra cuando toca.
 * Nunca lanza: cualquier fallo del plugin deja el controlador sin anuncio
 * listo y el juego sigue igual.
 */
export class InterstitialAds {
  private plugin: AdMobPlugin | null = null;
  private initialized = false;
  private initializing = false;
  private ready = false;
  private lastShownAtMs: number | null = null;

  /** ¿Hay un anuncio cargado y listo para mostrar? (Solo para tests.) */
  isReady(): boolean {
    return this.ready;
  }

  /** ¿Cuándo se mostró el último interstitial? (Solo para tests.) */
  getLastShownAtMs(): number | null {
    return this.lastShownAtMs;
  }

  /** Inicializa AdMob y precarga el primer interstitial. No lanza nunca. */
  async init(): Promise<void> {
    if (this.initialized || this.initializing) return;
    // En web no hay SDK de AdMob: no se inicializa nada.
    if (!Capacitor.isNativePlatform()) return;
    this.initializing = true;
    try {
      const { AdMob, InterstitialAdPluginEvents } = await import('@capacitor-community/admob');
      await this.initWithPlugin(AdMob, InterstitialAdPluginEvents);
    } catch {
      // Sin AdMob no hay anuncios, pero el juego sigue igual.
      this.plugin = null;
    } finally {
      this.initializing = false;
    }
  }

  /**
   * Inicializa con un plugin ya cargado (el real en `init()`, uno falso en
   * los tests). No lanza nunca.
   */
  async initWithPlugin(
    plugin: AdMobPlugin,
    events: typeof InterstitialAdPluginEvents,
  ): Promise<void> {
    if (this.initialized) return;
    this.plugin = plugin;
    try {
      await plugin.initialize();
      this.initialized = true;
      // Los eventos mandan: el anuncio está listo cuando carga, deja de
      // estarlo al mostrarse o si falla, y se recarga al descartarse.
      void plugin
        .addListener(events.Loaded, () => {
          this.ready = true;
        })
        .catch(() => undefined);
      void plugin
        .addListener(events.FailedToLoad, () => {
          this.ready = false;
        })
        .catch(() => undefined);
      void plugin
        .addListener(events.Dismissed, () => {
          this.ready = false;
          void this.preload();
        })
        .catch(() => undefined);
      void plugin
        .addListener(events.FailedToShow, () => {
          this.ready = false;
          void this.preload();
        })
        .catch(() => undefined);
      await this.preload();
    } catch {
      this.plugin = null;
      this.initialized = false;
    }
  }

  /** Carga un interstitial para tenerlo listo. No lanza nunca. */
  private async preload(): Promise<void> {
    if (!this.plugin) return;
    try {
      // Sin `isTesting`: las IDs de prueba ya sirven anuncios de prueba
      // solas, y con las IDs reales no queremos forzar el modo prueba.
      await this.plugin.prepareInterstitial({ adId: INTERSTITIAL_AD_UNIT_ID });
      this.ready = true;
    } catch {
      this.ready = false;
    }
  }

  /**
   * Intenta mostrar un interstitial al salir de una partida terminada.
   * Fire-and-forget: nunca lanza y nunca bloquea a quien llama. Si no
   * toca (cooldown, sin partida terminada, anuncios quitados) o no hay
   * anuncio listo, no pasa nada y el juego sigue.
   */
  maybeShow(matchFinished: boolean, adsRemoved: boolean, nowMs: number = Date.now()): void {
    if (
      !shouldShowInterstitial({ adsRemoved, lastShownAtMs: this.lastShownAtMs }, matchFinished, nowMs)
    ) {
      return;
    }
    if (!this.plugin || !this.ready) return;
    // Se anota ANTES de mostrar: un doble toque no muestra dos anuncios
    // y el cooldown cuenta desde el intento, no desde el cierre.
    this.lastShownAtMs = nowMs;
    this.ready = false;
    void this.plugin.showInterstitial().catch(() => {
      // Si no se pudo mostrar, se recarga para el próximo intento.
      void this.preload();
    });
  }
}

/** Controlador único que usa la app. */
export const interstitialAds = new InterstitialAds();

/**
 * Controla un anuncio con recompensa (rewarded) de AdMob: lo precarga para
 * tenerlo listo y lo muestra cuando el jugador lo pide (duplicar una
 * ganancia o monedas gratis en la Tienda). Nunca lanza.
 *
 * La recompensa solo existe si el anuncio se ve completo: en Android el
 * plugin resuelve `showRewardVideoAd()` únicamente desde
 * `OnUserEarnedRewardListener`, y además emite el evento `Rewarded`. Si el
 * usuario cierra el anuncio antes, la promesa no se resuelve y llega el
 * evento `Dismissed` sin recompensa. `showForReward()` compite ambas
 * señales: devuelve true solo si llegó la recompensa, false en cualquier
 * otro caso (cerrado antes, fallo al mostrar, sin anuncio listo, web o
 * "quitar anuncios").
 */
export class RewardedAds {
  private plugin: AdMobPlugin | null = null;
  private events: typeof RewardAdPluginEvents | null = null;
  private initialized = false;
  private initializing = false;
  private ready = false;
  private showing = false;

  /** ¿Hay un anuncio cargado y listo para mostrar? (Solo para tests.) */
  isReady(): boolean {
    return this.ready;
  }

  /** Inicializa AdMob y precarga el primer rewarded. No lanza nunca. */
  async init(): Promise<void> {
    if (this.initialized || this.initializing) return;
    // En web no hay SDK de AdMob: no se inicializa nada.
    if (!Capacitor.isNativePlatform()) return;
    this.initializing = true;
    try {
      const { AdMob, RewardAdPluginEvents } = await import('@capacitor-community/admob');
      await this.initWithPlugin(AdMob, RewardAdPluginEvents);
    } catch {
      this.plugin = null;
    } finally {
      this.initializing = false;
    }
  }

  /**
   * Inicializa con un plugin ya cargado (el real en `init()`, uno falso en
   * los tests o en el harness). No lanza nunca.
   */
  async initWithPlugin(
    plugin: AdMobPlugin,
    events: typeof RewardAdPluginEvents,
  ): Promise<void> {
    if (this.initialized) return;
    this.plugin = plugin;
    this.events = events;
    try {
      await plugin.initialize();
      this.initialized = true;
      // Los eventos mandan: el anuncio está listo cuando carga y deja de
      // estarlo al mostrarse o si falla; al descartarse se recarga.
      void plugin
        .addListener(events.Loaded, () => {
          this.ready = true;
        })
        .catch(() => undefined);
      void plugin
        .addListener(events.FailedToLoad, () => {
          this.ready = false;
        })
        .catch(() => undefined);
      void plugin
        .addListener(events.Dismissed, () => {
          this.ready = false;
          void this.preload();
        })
        .catch(() => undefined);
      void plugin
        .addListener(events.FailedToShow, () => {
          this.ready = false;
          void this.preload();
        })
        .catch(() => undefined);
      await this.preload();
    } catch {
      this.plugin = null;
      this.initialized = false;
    }
  }

  /** Carga un rewarded para tenerlo listo. No lanza nunca. */
  private async preload(): Promise<void> {
    if (!this.plugin) return;
    try {
      // Sin `isTesting`: las IDs de prueba ya sirven anuncios de prueba
      // solas, y con las IDs reales no queremos forzar el modo prueba.
      await this.plugin.prepareRewardVideoAd({ adId: REWARDED_AD_UNIT_ID });
      this.ready = true;
    } catch {
      this.ready = false;
    }
  }

  /**
   * Muestra un rewarded y dice si el jugador ganó la recompensa (vio el
   * anuncio completo). Nunca lanza: cualquier fallo devuelve false y el
   * juego sigue igual, sin otorgar nada. Mientras se muestra un rewarded
   * no se puede mostrar otro.
   */
  async showForReward(adsRemoved: boolean): Promise<boolean> {
    if (adsRemoved || !this.plugin || !this.events || this.showing) return false;
    if (!this.ready) {
      await this.preload();
      if (!this.ready) return false;
    }
    this.showing = true;
    this.ready = false;
    try {
      return await this.showAndWaitForReward();
    } finally {
      this.showing = false;
      // Haya recompensa o no, se precarga el siguiente para la próxima vez.
      void this.preload();
    }
  }

  /** Compite la recompensa contra el cierre sin recompensa. Nunca lanza. */
  private async showAndWaitForReward(): Promise<boolean> {
    const plugin = this.plugin;
    const events = this.events;
    if (!plugin || !events) return false;
    let settled = false;
    let removeRewarded: (() => Promise<void>) | null = null;
    let removeDismissed: (() => Promise<void>) | null = null;
    let removeFailedToShow: (() => Promise<void>) | null = null;
    const cleanup = () => {
      void removeRewarded?.().catch(() => undefined);
      void removeDismissed?.().catch(() => undefined);
      void removeFailedToShow?.().catch(() => undefined);
    };
    try {
      return await new Promise<boolean>((resolve) => {
        const settle = (rewarded: boolean) => {
          if (settled) return;
          settled = true;
          cleanup();
          resolve(rewarded);
        };
        // La recompensa llega por el evento Y por la resolución de show:
        // cualquiera de las dos vale; el cierre sin recompensa pierde.
        void plugin
          .addListener(events.Rewarded, () => settle(true))
          .then((handle) => {
            removeRewarded = () => handle.remove();
          })
          .catch(() => undefined);
        void plugin
          .addListener(events.Dismissed, () => settle(false))
          .then((handle) => {
            removeDismissed = () => handle.remove();
          })
          .catch(() => undefined);
        void plugin
          .addListener(events.FailedToShow, () => settle(false))
          .then((handle) => {
            removeFailedToShow = () => handle.remove();
          })
          .catch(() => undefined);
        void plugin
          .showRewardVideoAd()
          .then(() => settle(true))
          .catch(() => settle(false));
      });
    } catch {
      cleanup();
      return false;
    }
  }
}

/** Controlador único de rewarded que usa la app. */
export const rewardedAds = new RewardedAds();

/**
 * Muestra un rewarded y dice si se completó (recompensa ganada). La única
 * entrada que usa la UI (rueda, resultados y Tienda): lee si el jugador
 * quitó los anuncios de su economía y nunca lanza.
 */
export async function showRewardedAdForReward(): Promise<boolean> {
  let adsRemoved = false;
  try {
    adsRemoved = getEconomy().adsRemoved === true;
  } catch {
    adsRemoved = false;
  }
  try {
    return await rewardedAds.showForReward(adsRemoved);
  } catch {
    return false;
  }
}

/**
 * En la pantalla de resultados ya se mostró (y completó) un rewarded: al
 * salir de esa pantalla NO toca además el interstitial. Es un flag de un
 * solo uso: la primera salida tras el rewarded lo consume y la siguiente
 * partida vuelve a poder mostrar su interstitial.
 */
let rewardedShownInResults = false;

/** Marca que en esta pantalla de resultados ya hubo un rewarded completo. */
export function noteRewardedShownInResults(): void {
  rewardedShownInResults = true;
}

/** ¿Se mostró un rewarded en esta pantalla de resultados? (Solo tests.) */
export function consumeRewardedSuppression(): boolean {
  const shown = rewardedShownInResults;
  rewardedShownInResults = false;
  return shown;
}

/**
 * Inicialización perezosa de AdMob: la llama App al arrancar. No bloquea
 * nada y no hace nada en web.
 */
export function initAds(): void {
  void interstitialAds.init().catch(() => undefined);
  void rewardedAds.init().catch(() => undefined);
}

/**
 * Entrada única que usa la UI al salir del panel de resultados de una
 * partida terminada. Lee si el jugador quitó los anuncios de su economía
 * y dispara el intento (fire-and-forget, nunca bloquea la salida). Si en
 * esa pantalla de resultados ya se completó un rewarded, no se muestra
 * además el interstitial (dos anuncios seguidos, no): el flag se consume.
 */
export function maybeShowInterstitialOnMatchExit(matchFinished: boolean): void {
  if (matchFinished && consumeRewardedSuppression()) return;
  let adsRemoved = false;
  try {
    adsRemoved = getEconomy().adsRemoved === true;
  } catch {
    adsRemoved = false;
  }
  interstitialAds.maybeShow(matchFinished, adsRemoved);
}
