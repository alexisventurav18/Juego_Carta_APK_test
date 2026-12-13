import { useState } from "react";
import { Clapperboard } from "lucide-react";
import { useT } from "../i18n";
import { noteRewardedShownInResults, showRewardedAdForReward } from "@/lib/ads";
import {
  claimDoubleReward,
  REWARDED_DOUBLE_MAX_PER_DAY,
  rewardedDoublesLeft,
  useEconomy,
} from "@/lib/economy";

interface RewardedDoubleButtonProps {
  /** Cantidad ya cobrada que se duplicaría (premio de la rueda o monedas de la victoria). */
  baseAmount: number;
  /** Texto del botón, p. ej. "Duplicar" o "Duplicar recompensa". */
  label: string;
  /**
   * true cuando el botón vive en la pantalla de resultados: un rewarded
   * completo suprime el interstitial de salida de esa pantalla.
   */
  inResults?: boolean;
  /** Se llama con las monedas extra otorgadas (0 si el anuncio no se completó o no quedaban duplicados). */
  onResult: (granted: number, rewarded: boolean) => void;
  className?: string;
}

/**
 * Botón "Duplicar" con anuncio rewarded: muestra el anuncio y, SOLO si se
 * ve completo, duplica la cantidad ya cobrada (premio de la rueda o monedas
 * de la victoria). Máx. 5 duplicados al día, compartido entre la rueda y
 * las victorias; el contador vive en la economía y se ve en el botón.
 */
export default function RewardedDoubleButton({
  baseAmount,
  label,
  inResults = false,
  onResult,
  className = "",
}: RewardedDoubleButtonProps) {
  const t = useT();
  const economy = useEconomy();
  const [loading, setLoading] = useState(false);
  const left = rewardedDoublesLeft(economy);
  // Progreso del día: cuántos duplicados ya se usaron de 5.
  const used = REWARDED_DOUBLE_MAX_PER_DAY - left;
  const exhausted = left <= 0;
  const disabled = loading || exhausted || baseAmount <= 0;

  const double = async () => {
    if (disabled) return;
    setLoading(true);
    try {
      const rewarded = await showRewardedAdForReward();
      if (!rewarded) {
        onResult(0, false);
        return;
      }
      const granted = claimDoubleReward(baseAmount);
      if (granted > 0 && inResults) noteRewardedShownInResults();
      onResult(granted, true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={double}
      disabled={disabled}
      className={`flex min-h-[44px] w-full touch-manipulation items-center justify-center gap-2 rounded-lg px-6 py-2.5 text-sm font-extrabold transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      aria-label={
        exhausted
          ? t("store.doubleLimitAria", {
              label,
              max: REWARDED_DOUBLE_MAX_PER_DAY,
            })
          : t("store.doubleWatchAria", {
              label,
              amount: baseAmount,
              used,
              max: REWARDED_DOUBLE_MAX_PER_DAY,
            })
      }
    >
      <Clapperboard className="h-5 w-5 shrink-0" aria-hidden />
      {loading
        ? t("store.loadingAd")
        : `${label} · ${used}/${REWARDED_DOUBLE_MAX_PER_DAY}`}
    </button>
  );
}
