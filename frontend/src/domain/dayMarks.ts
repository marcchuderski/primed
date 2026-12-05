import type { Direction } from './energy.ts';
import type { Macros, Targets } from './types.ts';

/**
 * Status marks next to the bars on Heute (D-227). Pure rules, no UI.
 * ok = ✓ (in range, or the allowed side), low = ↓ (too little where more is good), high = ↑ (too much),
 * primed = ✓ in the accent colour (protein reached, D-224).
 */
export type BarMark = 'ok' | 'primed' | 'low' | 'high';

export type MarkKey = 'kcal' | 'protein' | 'carbs' | 'sugar' | 'fat';

export interface DayMarkInput {
  eaten: Macros;
  targets: Targets;
  /** Fat has no target, only a reference (fatReference). */
  fatReference: number;
  isTraining: boolean;
  /** Goal direction from body weight and goal (D-217); null without a goal. */
  direction: Direction | null;
  tolerancePct: number;
  /** Wall-clock minute of the day, Berlin time (0–1439). */
  wallMinute: number;
  /** A finished day shows its marks at any time (D-227). */
  isPast: boolean;
  /** Gönnertage and days left out are not rated and never get marks. */
  rated: boolean;
}

export interface DayMarks {
  /** Symbols appear, and every bar reserves room for them. */
  show: boolean;
  marks: Partial<Record<MarkKey, BarMark>>;
}

/** The symbols start at 20:00 wall clock (fixed, D-227). */
export const MARKS_FROM_MINUTE = 20 * 60;

export function dayMarks(input: DayMarkInput): DayMarks {
  if (!input.rated) {
    return { show: false, marks: {} };
  }
  const { eaten, targets, tolerancePct } = input;
  const tol = tolerancePct / 100;

  // kcal: within ±tolerance is "passt" (✓); above is ↑; under is ✓, except with the goal "aufbauen" (D-217).
  const kcalDiff = targets.kcal > 0 ? (eaten.kcal - targets.kcal) / targets.kcal : 0;
  let kcal: BarMark;
  if (kcalDiff > tol) {
    kcal = 'high';
  } else if (kcalDiff < -tol && input.direction === 'gain') {
    kcal = 'low';
  } else {
    kcal = 'ok';
  }

  // Protein: reached from target minus tolerance (✓ in accent), never ↑.
  const proteinReached = eaten.protein >= targets.protein * (1 - tol);
  const protein: BarMark = proteinReached ? 'primed' : 'low';

  // Carbs: under the band ↓, in the band or over on a training day ✓, over on a rest day ↑.
  const carbsLow = eaten.carbs < targets.carbs * (1 - tol);
  const carbsHigh = eaten.carbs > targets.carbs * (1 + tol);
  let carbs: BarMark;
  if (carbsLow) {
    carbs = 'low';
  } else if (carbsHigh && !input.isTraining) {
    carbs = 'high';
  } else {
    carbs = 'ok';
  }

  // Sugar and fat are upper limits: ✓ up to the limit, ↑ above, never ↓.
  const sugar: BarMark = eaten.sugar <= targets.sugar ? 'ok' : 'high';
  const fat: BarMark = eaten.fat <= input.fatReference ? 'ok' : 'high';

  // Shown from 20:00, or as soon as kcal, protein or carbs reach their target (D-227); above the target counts as
  // reached. A target of 0 never triggers.
  const reached = (value: number, target: number) => target > 0 && value >= target * (1 - tol);
  const show =
    input.isPast ||
    input.wallMinute >= MARKS_FROM_MINUTE ||
    reached(eaten.kcal, targets.kcal) ||
    reached(eaten.protein, targets.protein) ||
    reached(eaten.carbs, targets.carbs);

  return { show, marks: { kcal, protein, carbs, sugar, fat } };
}
