/**
 * Comparison with the previous period for "Das Wichtigste" (17.10, D-250): one sentence about the clearest change,
 * only when something changed clearly. Values that the rows show are not repeated, only the change.
 */
import { formatInt } from './format.ts';
import { rates, summarize, type HistoryDay } from './history.ts';
import { MIN_COVERAGE_PCT, summarizeProcessing } from './processing.ts';

/** Rated days both periods need before they are compared. */
export const COMPARE_MIN_DAYS = 4;
/** Changes from which a value counts as clearly changed (D-250). */
export const COMPARE_THRESHOLDS = {
  /** Share of Primed-Tage among the rated days, in percentage points. */
  primed: 20,
  /** Ø protein per rated day, in percent of the previous value (and at least 10 g). */
  protein: 10,
  /** Ultra-processed share, in percentage points. */
  upf: 10,
  /** Sugar share of the kcal, in percentage points. */
  sugar: 5,
} as const;

interface Metrics {
  primedPct: number;
  protein: number;
  upf: number | null;
  sugarPct: number;
  /** Distance of the kcal from the target in percent (absolute). */
  kcalOff: number;
}

function metrics(days: readonly HistoryDay[], tolerancePct: number, gaining: boolean): Metrics | null {
  const rated = days.filter(rates);
  if (rated.length < COMPARE_MIN_DAYS) {
    return null;
  }
  const sum = summarize([...days], tolerancePct, gaining);
  const n = sum.rated.days;
  const p = summarizeProcessing(days);
  const kcal = sum.rated.eaten.kcal;
  return {
    primedPct: (sum.primed / n) * 100,
    protein: sum.rated.eaten.protein / n,
    upf: p !== null && p.coveragePct >= MIN_COVERAGE_PCT ? p.upfPct : null,
    sugarPct: kcal > 0 ? ((sum.rated.eaten.sugar * 4) / kcal) * 100 : 0,
    kcalOff:
      sum.rated.targets.kcal > 0
        ? Math.abs((kcal - sum.rated.targets.kcal) / sum.rated.targets.kcal) * 100
        : 0,
  };
}

/** Topic of a comparison, so the good thing after it does not praise the same (D-250). */
export type CompareTopic = 'primed' | 'protein' | 'processing' | 'sugar' | 'kcal';

/**
 * The clearest change against the previous period as one sentence, or null. `than` completes the comparison, e.g.
 * "als in der Vorwoche", "als im November", "als 2025".
 */
export function compareSentence(
  current: readonly HistoryDay[],
  previous: readonly HistoryDay[],
  than: string,
  tolerancePct: number,
  gaining: boolean,
): { topic: CompareTopic; text: string } | null {
  const a = metrics(current, tolerancePct, gaining);
  const b = metrics(previous, tolerancePct, gaining);
  if (a === null || b === null) {
    return null;
  }
  const t = COMPARE_THRESHOLDS;
  const candidates: { topic: CompareTopic; strength: number; text: string }[] = [];
  const primed = a.primedPct - b.primedPct;
  candidates.push({
    topic: 'primed',
    strength: Math.abs(primed) / t.primed,
    text: `${primed > 0 ? 'Mehr' : 'Weniger'} Primed-Tage ${than}: ${formatInt(a.primedPct)} % statt ${formatInt(b.primedPct)} % der bewerteten Tage.`,
  });
  const protein = a.protein - b.protein;
  if (Math.abs(protein) >= 10 && b.protein > 0) {
    candidates.push({
      topic: 'protein',
      strength: (Math.abs(protein / b.protein) * 100) / t.protein,
      text: `Beim Protein im Schnitt ${formatInt(Math.abs(protein))} g ${protein > 0 ? 'mehr' : 'weniger'} pro Tag ${than}.`,
    });
  }
  if (a.upf !== null && b.upf !== null) {
    const upf = a.upf - b.upf;
    candidates.push({
      topic: 'processing',
      strength: Math.abs(upf) / t.upf,
      text: `${upf < 0 ? 'Weniger' : 'Mehr'} Hochverarbeitetes ${than}, ${formatInt(Math.abs(upf))} Prozentpunkte ${upf < 0 ? 'weniger' : 'mehr'}.`,
    });
  }
  const sugar = a.sugarPct - b.sugarPct;
  candidates.push({
    topic: 'sugar',
    strength: Math.abs(sugar) / t.sugar,
    text: `${sugar < 0 ? 'Weniger' : 'Mehr'} Zucker ${than}, ${formatInt(Math.abs(sugar))} Prozentpunkte der Kalorien ${sugar < 0 ? 'weniger' : 'mehr'}.`,
  });
  // The kcal count from twice the tolerance on.
  const off = a.kcalOff - b.kcalOff;
  candidates.push({
    topic: 'kcal',
    strength: Math.abs(off) / Math.max(1, 2 * tolerancePct),
    text:
      off < 0 ? `Bei den Kalorien näher am Soll ${than}.` : `Bei den Kalorien weiter weg vom Soll ${than}.`,
  });
  const best = candidates.sort((x, y) => y.strength - x.strength)[0];
  return best !== undefined && best.strength >= 1 ? { topic: best.topic, text: best.text } : null;
}
