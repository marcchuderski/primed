/**
 * Body weight as start, current and goal (D-217) and everyday activity (D-218). Pure helpers, no UI.
 */

export const MIN_KG = 30;
export const MAX_KG = 250;

/** Everyday activity without training, same answers as question 6 of the guidance questionnaire. */
export type ActivityLevel = 'sitting' | 'standing' | 'heavy';

/** PAL factors without training (lower values of the DGE levels, training is added separately, D-218). */
export const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sitting: 1.4,
  standing: 1.6,
  heavy: 1.8,
};

export const ACTIVITY_LABEL: Record<ActivityLevel, string> = {
  sitting: 'Überwiegend sitzend',
  standing: 'Viel stehend/gehend',
  heavy: 'Körperlich schwer',
};

/**
 * Reads a typed weight ("79,4", "79.4", "80"): 30–250 kg with at most one decimal, otherwise null.
 * Empty text is null as well; the caller decides whether empty means "no value".
 */
export function parseKg(text: string): number | null {
  const trimmed = text.trim().replace(',', '.');
  if (!/^\d{2,3}(\.\d)?$/.test(trimmed)) {
    return null;
  }
  const kg = Number(trimmed);
  return kg >= MIN_KG && kg <= MAX_KG ? kg : null;
}

/** German format with one decimal only when needed: 77 → "77", 77.4 → "77,4". */
export function formatKg(kg: number): string {
  return Number.isInteger(kg) ? String(kg) : kg.toFixed(1).replace('.', ',');
}

/** One weighing: the current weight entered on that logical day. */
export interface Weighing {
  date: string;
  kg: number;
}

/**
 * Weight valid on a day (D-217): the last weighing up to that date, before the first one the earliest.
 * `weighings` must be sorted by date. Null without any weighing.
 */
export function weightOn(date: string, weighings: readonly Weighing[]): number | null {
  let valid: number | null = weighings[0]?.kg ?? null;
  for (const w of weighings) {
    if (w.date > date) {
      break;
    }
    valid = w.kg;
  }
  return valid;
}
