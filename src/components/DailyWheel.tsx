import { useEffect, useRef, useState } from "react";
import { Coins, Flame, Gift, Sparkles, Trophy, X } from "lucide-react";
import {
  claimDailyPrize,
  DAILY_WHEEL_PRIZES,
  rollDailyPrize,
} from "@/lib/economy";
import { WHEEL_COLORS, WHEEL_LABEL_COLORS } from "../lib/dominicanPalette";
import { useGameSounds } from "@/hooks/useGameSounds";
import { vibrate } from "@/lib/haptics";
import RewardedDoubleButton from "./RewardedDoubleButton";
import { useT, type TranslationKey } from "../i18n";

/** Colores de los segmentos, en el mismo orden que DAILY_WHEEL_PRIZES: un color distinto por premio. */
const SEGMENT_COLORS = WHEEL_COLORS;
/** Color del texto de cada segmento, en el mismo orden. */
const SEGMENT_LABEL_COLORS = WHEEL_LABEL_COLORS;

/** Vueltas completas antes de frenar en el premio. */
const FULL_SPINS = 5;
/** Duración del giro, en milisegundos. */
const SPIN_MS = 2900;

function wheelBackground(): string {
  const step = 360 / DAILY_WHEEL_PRIZES.length;
  const stops = DAILY_WHEEL_PRIZES.map(
    (prize, i) =>
      `${SEGMENT_COLORS[i % SEGMENT_COLORS.length]} ${i * step}deg ${
        (i + 1) * step
      }deg`
  );
  return `conic-gradient(${stops.join(", ")})`;
}

export default function DailyWheel({ onClose }: { onClose: () => void }) {
  const t = useT();
  const { playSound } = useGameSounds();
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [prize, setPrize] = useState<number | null>(null);
  const [granted, setGranted] = useState<number | null>(null);
  // Extra de la racha diaria y logros que se desbloquearon al girar.
  const [streakBonus, setStreakBonus] = useState(0);
  const [streakDays, setStreakDays] = useState(0);
  const [unlockedTitles, setUnlockedTitles] = useState<TranslationKey[]>([]);
  // Duplicado con rewarded del premio de hoy (una sola vez por giro) y si
  // el último intento de anuncio no se completó (no se otorga nada).
  const [doubled, setDoubled] = useState(0);
  const [doubleFailed, setDoubleFailed] = useState(false);
  const grantedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const spin = () => {
    if (spinning || prize !== null) return;
    const amount = rollDailyPrize();
    const index = DAILY_WHEEL_PRIZES.findIndex((p) => p.amount === amount);
    const step = 360 / DAILY_WHEEL_PRIZES.length;
    // El centro del segmento elegido debe quedar bajo el puntero (arriba):
    // se gira vueltas completas más lo que falta para llevar su centro a 0°.
    const center = index * step + step / 2;
    const jitter = (Math.random() - 0.5) * (step - 24);
    const target = FULL_SPINS * 360 + (360 - center) + jitter;
    setPrize(amount);
    setSpinning(true);
    playSound("cardShuffle");
    setRotation(target);
    timersRef.current.push(
      window.setTimeout(() => {
        setSpinning(false);
        if (!grantedRef.current) {
          grantedRef.current = true;
          const claim = claimDailyPrize(amount);
          setGranted(claim.granted);
          setStreakBonus(claim.streakBonus);
          setStreakDays(claim.streakDays);
          setUnlockedTitles(claim.achievements.map((a) => a.titleKey));
          playSound("coin");
          vibrate([20, 40, 30]);
        }
      }, SPIN_MS + 120)
    );
  };

  const step = 360 / DAILY_WHEEL_PRIZES.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-label={t("store.dailyWheel")}
    >
      {/* El panel nunca desborda la pantalla: la rueda se dimensiona con la
          medida menor entre ancho y alto, y el scroll interno solo queda como
          red de seguridad para pantallas muy bajas. En horizontal corto la
          rueda se ata a 34dvh y todo se compacta (título, espacios, botón),
          así título + rueda + botón —y también el estado con premio y racha—
          caben en 360 px de alto sin scroll: ~297 px en el peor caso. */}
      <div className="wood-panel relative max-h-[94dvh] w-full max-w-sm space-y-3 overflow-y-auto p-4 text-center [@media(max-height:500px)]:space-y-1.5 [@media(max-height:500px)]:p-2.5">
        <button
          type="button"
          onClick={onClose}
          aria-label={t("common.close")}
          disabled={spinning}
          className="wood-chip absolute right-3 top-3 grid h-8 w-8 place-items-center rounded-lg transition-transform active:scale-95 disabled:opacity-40"
        >
          <X className="h-4 w-4" />
        </button>
        <div>
          <p className="flex items-center justify-center gap-2 text-[clamp(1rem,3.6dvh,1.125rem)] font-extrabold text-amber-50 [@media(max-height:500px)]:text-sm [@media(max-height:500px)]:leading-tight">
            <Gift
              className="h-[clamp(1rem,3.6dvh,1.25rem)] w-[clamp(1rem,3.6dvh,1.25rem)] text-amber-300"
              aria-hidden
            />
            {t("store.dailyWheel")}
          </p>
          <p className="mt-0.5 text-[clamp(0.75rem,2.8dvh,0.875rem)] text-amber-100/80 [@media(max-height:500px)]:text-[11px]">
            {t("store.dailyWheelHint")}
          </p>
        </div>

        {/* La rueda mide lo que quepa: el menor entre el ancho y el alto
            disponible, para que se integre igual en vertical y en horizontal.
            En horizontal corto se ata a 34dvh para que el conjunto entero
            quepa sin scroll (ver comentario del panel).
            OJO: el alto NO puede venir de un `size-` con un `min()` que
            incluya `100%`: el panel tiene altura indefinida (se ajusta al
            contenido), así que un 100% de alto se resuelve a `auto` y la
            altura queda en 0 — todos los hijos de la rueda son absolutos y
            no aportan altura en flujo — y el disco desaparece (solo se
            veía su anillo como una franja dorada). Por eso el ancho se
            fija con `w-[min(...)]` (el ancho del panel sí es definido) y
            el alto lo deriva `aspect-square` del ancho. */}
        <div className="relative mx-auto aspect-square w-[min(62vw,44dvh,100%)] [@media(max-height:500px)]:w-[min(62vw,34dvh,100%)]">
          {/* Puntero fijo arriba */}
          <div
            aria-hidden
            className="absolute -top-1 left-1/2 z-10 -translate-x-1/2 border-x-[10px] border-t-[16px] border-x-transparent border-t-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
          />
          <div
            className="relative h-full w-full overflow-hidden rounded-full ring-4 ring-amber-300/70 shadow-[0_0_36px_rgba(252,211,77,0.35)]"
            style={{
              background: wheelBackground(),
              transform: `rotate(${rotation}deg)`,
              transition: spinning
                ? `transform ${SPIN_MS}ms cubic-bezier(0.12, 0.8, 0.08, 1)`
                : undefined,
            }}
          >
            {/* Separadores finos entre segmentos: con un color distinto por
                premio y el puntero arriba, cada premio queda delimitado y se
                ve sin ambigüedad dónde cae la flecha. */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                background:
                  "repeating-conic-gradient(from 0deg, rgba(255,255,255,0.6) 0deg 1.5deg, transparent 1.5deg 72deg)",
              }}
            />
            {/* Cada etiqueta va en un envoltorio de tamaño completo que rota
                hasta el centro de su segmento; la etiqueta se asienta arriba
                por porcentaje (~10%), así su radio sigue al tamaño de la
                rueda en vez de depender de píxeles fijos. El texto interior
                contra-rota con el giro de la rueda (misma transición que el
                disco), así se lee derecho siempre: en reposo y al frenar en
                el premio. Antes el texto giraba con el segmento y el +100
                quedaba boca abajo ("00L+"). */}
            {DAILY_WHEEL_PRIZES.map((prizeItem, i) => {
              const angle = i * step + step / 2;
              return (
                <span
                  key={prizeItem.amount}
                  aria-hidden
                  className="absolute inset-0"
                  style={{ transform: `rotate(${angle}deg)` }}
                >
                  <span
                    className="absolute left-1/2 top-[10%] -translate-x-1/2 whitespace-nowrap text-[clamp(0.65rem,3dvh,0.875rem)] font-extrabold drop-shadow-[0_1px_2px_rgba(0,0,0,0.7)]"
                    style={{
                      color:
                        SEGMENT_LABEL_COLORS[i % SEGMENT_LABEL_COLORS.length],
                    }}
                  >
                    <span
                      style={{
                        display: "inline-block",
                        transform: `rotate(${-angle - rotation}deg)`,
                        transition: spinning
                          ? `transform ${SPIN_MS}ms cubic-bezier(0.12, 0.8, 0.08, 1)`
                          : undefined,
                      }}
                    >
                      {prizeItem.label}
                    </span>
                  </span>
                </span>
              );
            })}
            <span
              aria-hidden
              className="absolute left-1/2 top-1/2 grid size-[clamp(2.5rem,11dvh,4rem)] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-amber-950 ring-2 ring-amber-300/70"
            >
              <Sparkles className="size-[clamp(1.25rem,5.5dvh,1.75rem)] text-amber-300" />
            </span>
          </div>
        </div>

        {granted !== null ? (
          <div className="space-y-2 [@media(max-height:500px)]:space-y-1">
            <p className="text-[clamp(1.05rem,4dvh,1.25rem)] font-extrabold text-amber-300 [@media(max-height:500px)]:text-base">
              {t("store.wheelWon", { granted })}
            </p>
            {streakBonus > 0 && (
              <p
                className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-orange-300 sm:text-sm [@media(max-height:500px)]:text-[11px]"
                role="status"
              >
                <Flame className="h-4 w-4 shrink-0" aria-hidden />
                {t(
                  streakDays === 1
                    ? "store.streakOneDay"
                    : "store.streakManyDays",
                  {
                    days: streakDays,
                    bonus: streakBonus,
                  }
                )}
              </p>
            )}
            {unlockedTitles.length > 0 && (
              <p
                className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-amber-200 sm:text-sm [@media(max-height:500px)]:text-[11px]"
                role="status"
              >
                <Trophy className="h-4 w-4 shrink-0" aria-hidden />
                {t("store.achievementUnlocked", {
                  titles: unlockedTitles.map((key) => t(key)).join(", "),
                })}
              </p>
            )}
            {/* Duplicar el TOTAL ganado (premio + extra de racha) viendo un
                anuncio rewarded completo. Una sola vez por giro; si el
                anuncio no se completa no se otorga nada y se puede reintentar. */}
            {doubled > 0 && (
              <p
                className="text-sm font-extrabold text-emerald-300 [@media(max-height:500px)]:text-xs"
                role="status"
              >
                {t("store.doubledExtra", { doubled })}
              </p>
            )}
            {doubleFailed && doubled === 0 && (
              <p
                className="text-xs font-bold text-amber-100/70 [@media(max-height:500px)]:text-[11px]"
                role="status"
              >
                {t("store.doubleAdFailed")}
              </p>
            )}
            <div className="flex gap-2">
              {doubled === 0 && (
                <RewardedDoubleButton
                  baseAmount={granted}
                  label={t("store.double")}
                  onResult={(extra, rewarded) => {
                    if (rewarded && extra > 0) {
                      setDoubled(extra);
                      setDoubleFailed(false);
                      playSound("coin");
                      vibrate([20, 40, 30]);
                    } else if (!rewarded) {
                      setDoubleFailed(true);
                    }
                  }}
                  className="btn-gold flex-1"
                />
              )}
              <button
                type="button"
                onClick={onClose}
                className="btn-gold min-h-[clamp(40px,9dvh,44px)] flex-1 rounded-lg px-6 py-2.5 text-sm font-extrabold transition-transform active:scale-95 [@media(max-height:500px)]:min-h-[36px]"
              >
                {t("store.letsPlay")}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={spin}
            disabled={spinning}
            className="btn-gold flex min-h-[clamp(40px,9dvh,48px)] w-full touch-manipulation items-center justify-center gap-2 rounded-lg px-6 py-2.5 text-[clamp(0.875rem,3.2dvh,1rem)] font-extrabold transition-transform active:scale-95 disabled:opacity-60 [@media(max-height:500px)]:min-h-[36px]"
          >
            <Coins className="h-5 w-5" aria-hidden />
            {spinning ? t("store.spinning") : t("store.spinWheel")}
          </button>
        )}
      </div>
    </div>
  );
}
