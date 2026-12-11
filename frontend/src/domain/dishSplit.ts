import type { Macros } from './types.ts';

/** How a meal prep dish is taken (D-246): in portions or by weight. */
export type DishSplit = 'portions' | 'weight';

/** Grams pre-filled the first time a dish is taken by weight (D-246, F5). */
export const FIRST_GRAMS = 100;
/** Quick amounts when taking a dish by weight; "Rest" comes on top. */
export const GRAM_CHIPS = [100, 200, 300] as const;
export const MAX_DISH_WEIGHT_G = 20000;

export function scaleMacros(n: Macros, factor: number): Macros {
  return {
    kcal: n.kcal * factor,
    protein: n.protein * factor,
    carbs: n.carbs * factor,
    sugar: n.sugar * factor,
    fat: n.fat * factor,
  };
}

/** Pre-filled grams: the amount taken last time, the first time 100 g; never more than is left. */
export function defaultGrams(lastGrams: number | null, leftG: number): number {
  return Math.max(0, Math.min(lastGrams ?? FIRST_GRAMS, leftG));
}

/** Quick amounts that still fit into what is left. */
export function gramChips(leftG: number): number[] {
  return GRAM_CHIPS.filter((g) => g < leftG);
}

/**
 * What the editor shows and the server will store (mirrors DishService::update, D-246).
 * `input` is the whole dish while nothing is eaten (leftShare 1), otherwise what is left.
 * - same split, less left than now after something was eaten: the difference is gone, the scale stays;
 * - otherwise the whole dish is rescaled from the input.
 * Returns the whole-dish scale (portions or grams) and the share that will be left.
 */
export function splitPreview(args: {
  split: DishSplit;
  input: number;
  leftShare: number;
  /** The saved dish, when editing. */
  saved?: { split: DishSplit; whole: number; left: number } | undefined;
}): { whole: number; leftShare: number } {
  const { split, input, leftShare, saved } = args;
  if (input <= 0 || leftShare <= 0) {
    return { whole: 0, leftShare: 0 };
  }
  if (saved?.split === split && saved.whole > 0) {
    if (Math.abs(saved.left - input) < 0.05) {
      return { whole: saved.whole, leftShare };
    }
    if (leftShare < 1 - 1e-6 && input < saved.left) {
      return { whole: saved.whole, leftShare: input / saved.whole };
    }
  }
  return { whole: input / leftShare, leftShare };
}

/**
 * The two value rows of the editor (variant B, D-246): the whole dish (or the rest, once something was eaten)
 * and one portion or 100 g.
 */
export function editorRows(
  totals: Macros,
  split: DishSplit,
  preview: { whole: number; leftShare: number },
): { amount: Macros; unit: Macros } {
  const unitShare = preview.whole > 0 ? (split === 'weight' ? 100 : 1) / preview.whole : 0;
  return {
    amount: scaleMacros(totals, preview.leftShare),
    unit: scaleMacros(totals, unitShare),
  };
}

/**
 * Raw weight of the ingredients in g (ml counted as g), shown next to "Fertig gewogen" for comparison.
 * Null if an ingredient has no weight (pieces without a piece weight) or there are no ingredients.
 */
export function ingredientsWeight(grams: readonly (number | null)[]): number | null {
  if (grams.length === 0 || grams.some((g) => g === null)) {
    return null;
  }
  return grams.reduce<number>((sum, g) => sum + (g ?? 0), 0);
}
