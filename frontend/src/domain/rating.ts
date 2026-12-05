/** Day rating: only kcal vs. target; tolerance from the settings, default ±5 % (D-009). */
export type KcalRating = 'ok' | 'low' | 'high';

export const DEFAULT_TOLERANCE_PCT = 5;

/**
 * Boundaries are inclusive: exactly ±5 % still counts as "passt". Under R1 (D-224) a deficit is "passt", except
 * when the goal is to gain weight: then below the band is "zu wenig" (low).
 */
export function rateKcal(
  actual: number,
  target: number,
  tolerancePct = DEFAULT_TOLERANCE_PCT,
  gaining = false,
): KcalRating {
  if (target <= 0) {
    return actual > 0 ? 'high' : 'ok';
  }
  const deviation = ((actual - target) / target) * 100;
  if (deviation > tolerancePct) {
    return 'high';
  }
  if (deviation < -tolerancePct && gaining) {
    return 'low';
  }
  return 'ok';
}
