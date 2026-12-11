/** Types, reference ranges and small helpers shared by the rating rows and "Das Wichtigste" (D-215). */
import { checkpointFor, intensityOf, type Intensity } from './checkpoint.ts';
import { type EnergyBalance } from './energy.ts';
import type { CompareTopic } from './insightCompare.ts';
import type { ProcessingSummary } from './processing.ts';
import { isoWeekday, type HistoryDay } from './history.ts';
import { toLogicalMinute } from './time.ts';
import type { CheckpointRule } from './types.ts';
import type { ActivityLevel, Weighing } from './weight.ts';

/** `mid` only for processing: medium share, ochre with a dash as in D-190. */
export type Tone = 'ok' | 'low' | 'mid' | 'high' | 'none';
export type InsightKey =
  'preworkout' | 'carbs' | 'sugar' | 'fat' | 'protein' | 'kcal' | 'energy' | 'processing';

export interface Scale {
  min: number;
  max: number;
  bandMin: number;
  bandMax: number;
  value: number;
  /** Label above the marker, e.g. "4,7". */
  label: string;
  /** Labels under both ends, e.g. "0" and "10 g/kg". */
  from: string;
  to: string;
}

export interface InsightRow {
  key: InsightKey;
  name: string;
  verdict: string;
  tone: Tone;
  /** Short value next to the name, e.g. "310 g · 4,7 g/kg". */
  value: string;
  scale: Scale | null;
  /** Why the value matters for performance or health. */
  meaning: string;
  /** Concrete suggestion, only when the value is off. */
  tip: string | null;
  /** How the value is computed, shown muted (energy balance, D-218). */
  detail?: string | null;
}

export interface Insights {
  focus: { headline: string; sentences: string[]; key: InsightKey | null };
  rows: InsightRow[];
}

export interface InsightSettings {
  tolerancePct: number;
  dayBoundaryMin: number;
  checkpoint: CheckpointRule;
  restDayCarbs: number | null;
  bodyWeightKg: number | null;
  heightCm: number | null;
  birthYear: number | null;
  sex: 'female' | 'male' | null;
  /** Energy balance (D-217, D-218); without them the row is left out. */
  activityLevel?: ActivityLevel;
  goalWeightKg?: number | null;
  startWeightKg?: number | null;
  startWeightDate?: string | null;
  weighings?: readonly Weighing[];
}

/** Share of Gönnertage among the counted days from which "Das Wichtigste" mentions them (D-216). */
export const FLEX_NOTE_SHARE = 0.15;
/** Tracked days from which the Gönnertage note appears in any period (D-230). */
export const FLEX_NOTE_MIN_DAYS = 7;
/** Tracked days of a week from which "Das Wichtigste" rates it (D-230); before, a placeholder. */
export const WEEK_FOCUS_MIN_DAYS = 4;
export const FOCUS_PLACEHOLDER =
  'Trag weiter ein. Einordnung und Hinweise kommen ab 4 erfassten Tagen dieser Woche.';

export type Period = 'week' | 'month' | 'year';

/** "Das Wichtigste" says at most this many sentences, the details are in the rows (D-234). */
export const FOCUS_MAX = 3;
/** Month and year mention missing carbs on the eve of intensive days from this many cases and share (D-234). */
export const EVE_MIN = 2;
export const EVE_SHARE = 1 / 3;

/** The card needs at least three counted days; fewer would be chance. */
export const MIN_DAYS = 3;
/** A pre-workout target counts as reached at 90 % of its carbs. */
export const PREWORKOUT_REACHED = 0.9;
/** Share of days in range for "passt". */
export const MOSTLY = 0.8;

/** Carbohydrate range in g/kg per day by training load (ACSM 2016); rest days like light days. */
export const CARB_RANGE: Record<Intensity | 'rest', readonly [number, number]> = {
  rest: [3, 5],
  light: [3, 5],
  moderate: [5, 7],
  hard: [6, 10],
};
export const PROTEIN_RANGE = [1.2, 2.0] as const;
/** While losing weight (D-250): ISSN 2017, Morton et al. 2018 (1.6 g/kg), Helms et al. 2014 (more in a deficit). */
export const PROTEIN_RANGE_LOSE = [1.6, 2.4] as const;
/** Finer levels of the rows (D-250). */
export const PROTEIN_CLEARLY_LOW = 1.0;
/** Share of the lower carb bound below which carbs are "deutlich zu wenig". */
export const CARB_CLEARLY_LOW = 0.7;
export const FAT_CLEARLY_LOW = 15;
export const FAT_CLEARLY_HIGH = 40;
export const FAT_RANGE = [20, 35] as const;
export const SUGAR_MAX = 10;

export const range = (r: readonly [number, number]): string => `${String(r[0])}–${String(r[1])}`;

/** Resting energy expenditure (Mifflin-St Jeor 1990) or null without all four values. */
export function restingEnergy(s: InsightSettings, year: number): number | null {
  if (s.bodyWeightKg === null || s.heightCm === null || s.birthYear === null || s.sex === null) {
    return null;
  }
  const age = year - s.birthYear;
  return 10 * s.bodyWeightKg + 6.25 * s.heightCm - 5 * age + (s.sex === 'male' ? 5 : -161);
}

export interface DayFacts {
  day: HistoryDay;
  training: boolean;
  intensity: Intensity | 'rest';
  /** null when the day has no checkpoint (rest day, too early) */
  preworkoutReached: boolean | null;
  kcalDev: number;
}

export function factsOf(day: HistoryDay, s: InsightSettings): DayFacts {
  const training = day.isTraining && (day.trainingStart ?? null) !== null;
  const intensity: Intensity | 'rest' = training ? intensityOf(day.targets.carbs, s.restDayCarbs) : 'rest';
  let preworkoutReached: boolean | null = null;
  if (training) {
    const cp = checkpointFor(
      { isTraining: true, trainingStart: day.trainingStart ?? null, durationMin: day.durationMin ?? null },
      day.targets,
      s.checkpoint,
      { bodyWeightKg: s.bodyWeightKg, restDayCarbs: s.restDayCarbs },
    );
    if (cp !== null && cp.carbs > 0) {
      const carbs = (day.meals ?? [])
        .filter((m) => toLogicalMinute(m.timeMin, s.dayBoundaryMin) <= cp.time)
        .reduce((sum, m) => sum + m.carbs, 0);
      preworkoutReached = carbs >= cp.carbs * PREWORKOUT_REACHED;
    }
  }
  const kcalDev = day.targets.kcal > 0 ? ((day.eaten.kcal - day.targets.kcal) / day.targets.kcal) * 100 : 0;
  return { day, training, intensity, preworkoutReached, kcalDev };
}

export const avg = (xs: number[]): number =>
  xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length;

export interface FocusInput {
  facts: DayFacts[];
  rows: InsightRow[];
  s: InsightSettings;
  period: Period;
  year: number;
  eatenKcalAvg: number;
  dev: number;
  kcalPerDay: number;
  allDays: readonly HistoryDay[];
  energy: EnergyBalance | null;
  /** Degree of processing of the period (17.4); null without data or when switched off. */
  processing: ProcessingSummary | null;
  /** One sentence about the clearest change against the previous period (17.10), or null. */
  comparison?: { topic: CompareTopic; text: string } | null;
  /** Rates one month on its own (the year counts months without findings); passed in to avoid an import cycle. */
  rateMonth: (days: HistoryDay[]) => Insights | null;
}

export function mostCommon<T>(xs: T[]): T {
  const counted = new Map<T, number>();
  for (const x of xs) {
    counted.set(x, (counted.get(x) ?? 0) + 1);
  }
  let best = xs[0] as T;
  let bestN = 0;
  for (const [x, c] of counted) {
    if (c > bestN) {
      best = x;
      bestN = c;
    }
  }
  return best;
}

const WEEKDAY_NAMES = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/** Short weekday name, "Mo" … "So". */
export function weekday(date: string): string {
  return WEEKDAY_NAMES[isoWeekday(date) - 1] ?? '';
}
