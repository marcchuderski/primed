import { formatInt } from './format.ts';
import { formatClock } from './time.ts';
import { sumMacros } from './targets.ts';
import type { CheckpointRule, EntryMacros, Macros, Targets, TrainingInfo } from './types.ts';

export interface Checkpoint {
  /** Wall-clock minutes since midnight. */
  time: number;
  /** Targets to reach by the checkpoint (rounded). */
  kcal: number;
  protein: number;
  carbs: number;
}

/** What the pre-workout target is derived from besides the day targets (D-188). */
export interface PreWorkoutBasis {
  /** Optional body weight; without it the rest-day difference is used as an approximation. */
  bodyWeightKg: number | null;
  /** Carbs of the rest day type; training intensity = extra carbs compared to it. */
  restDayCarbs: number | null;
}

/** Typical eating window used to spread the day targets over the clock (07:00–21:00). */
export const EATING_START_MIN = 7 * 60;
export const EATING_END_MIN = 21 * 60;

/** Carbohydrates in g per kg body weight by the checkpoint, by training intensity (ACSM/AND/DC 2016: 1–4 g/kg). */
const CARBS_PER_KG = { light: 1, moderate: 1.5, hard: 2 } as const;
/** One protein meal: 0.3 g/kg (ACSM/AND/DC 2016, ISSN 2017). */
const PROTEIN_PER_KG = 0.3;
/** Little fat before training: 0.2 g/kg. */
const FAT_PER_KG = 0.2;
/** Without body weight: half of the training day's extra carbs belong before the session. */
const REST_DIFF_SHARE = 0.5;

export type Intensity = keyof typeof CARBS_PER_KG;

/** Intensity from the extra carbs of the day type compared to the rest day (≤ 30 % light, ≤ 60 % moderate, else hard). */
export function intensityOf(dayCarbs: number, restDayCarbs: number | null): Intensity {
  if (restDayCarbs === null || restDayCarbs <= 0) {
    return 'moderate';
  }
  const extra = (dayCarbs - restDayCarbs) / restDayCarbs;
  if (extra <= 0.3) {
    return 'light';
  }
  return extra <= 0.6 ? 'moderate' : 'hard';
}

/** Share of the eating window that has passed at the given wall minute (0–1). */
export function timeShare(wallMinute: number): number {
  const share = (wallMinute - EATING_START_MIN) / (EATING_END_MIN - EATING_START_MIN);
  return Math.min(1, Math.max(0, share));
}

/**
 * Checkpoint of a training day (BRIEFING §4, D-188): training start − offset.
 * Target per macro = the higher of "what the clock suggests" (day target spread over 07–21 h) and
 * "what the training needs" (g/kg by intensity, or half the extra carbs compared to the rest day),
 * never more than pct of the day target. Midday sessions no longer ask for 70 % of the day by the morning.
 * None on rest days, and none if it would fall before the earliest checkpoint (D-054).
 */
export function checkpointFor(
  day: TrainingInfo,
  targets: Targets,
  rule: CheckpointRule,
  basis: PreWorkoutBasis = { bodyWeightKg: null, restDayCarbs: null },
): Checkpoint | null {
  if (!day.isTraining || day.trainingStart === null) {
    return null;
  }
  const time = day.trainingStart - rule.offsetMin;
  if (time < rule.earliestMin) {
    return null;
  }
  const cap = rule.pct / 100;
  const share = timeShare(time);
  const byClock = {
    kcal: targets.kcal * share,
    protein: targets.protein * share,
    carbs: targets.carbs * share,
  };

  let target: { kcal: number; protein: number; carbs: number };
  if (basis.bodyWeightKg !== null && basis.bodyWeightKg > 0) {
    const kg = basis.bodyWeightKg;
    const carbs = CARBS_PER_KG[intensityOf(targets.carbs, basis.restDayCarbs)] * kg;
    const protein = PROTEIN_PER_KG * kg;
    const need = { carbs, protein, kcal: carbs * 4 + protein * 4 + FAT_PER_KG * kg * 9 };
    target = {
      kcal: Math.max(byClock.kcal, need.kcal),
      protein: Math.max(byClock.protein, need.protein),
      carbs: Math.max(byClock.carbs, need.carbs),
    };
  } else {
    // Approximation without body weight: clock share plus half of the extra carbs for the session.
    const extraCarbs =
      basis.restDayCarbs === null ? 0 : Math.max(0, targets.carbs - basis.restDayCarbs) * REST_DIFF_SHARE;
    target = {
      kcal: byClock.kcal + extraCarbs * 4,
      protein: byClock.protein,
      carbs: byClock.carbs + extraCarbs,
    };
  }

  return {
    time,
    kcal: Math.round(Math.min(target.kcal, targets.kcal * cap)),
    protein: Math.round(Math.min(target.protein, targets.protein * cap)),
    carbs: Math.round(Math.min(target.carbs, targets.carbs * cap)),
  };
}

/** Marker position of a checkpoint goal on a bar, in percent of the day target (null without target). */
export function markerPercent(goal: number, dayTarget: number): number | null {
  return dayTarget > 0 ? Math.min(100, (goal / dayTarget) * 100) : null;
}

/** What was eaten up to and including the checkpoint time (entry times are inclusive). */
export function eatenUntil(entries: readonly EntryMacros[], wallMinute: number): Macros {
  return sumMacros(entries.filter((e) => e.logicalMinute <= wallMinute));
}

/** Training end in wall-clock minutes, or null on rest days. */
export function trainingEnd(day: TrainingInfo): number | null {
  if (!day.isTraining || day.trainingStart === null) {
    return null;
  }
  return day.trainingStart + (day.durationMin ?? 0);
}

/** One value of the checkpoint summary; `accent` marks protein (DESIGN.md §3: orange only for protein). */
export interface CheckpointPart {
  key: 'kcal' | 'protein' | 'carbs';
  text: string;
  accent: boolean;
}

/** Result line under the bars on training days (D-205): what is still open by the checkpoint. */
export interface CheckpointSummary {
  /** First line, e.g. "Bis 18:00 Uhr noch". */
  head: string;
  /** Second line, joined with " · " in the UI. */
  parts: CheckpointPart[];
}

const REACHED: Record<CheckpointPart['key'], string> = {
  kcal: 'Kalorien erreicht',
  protein: 'Protein erreicht',
  carbs: 'KH erreicht',
};

function openText(key: CheckpointPart['key'], open: number): string {
  if (key === 'kcal') {
    return `${formatInt(open)} kcal`;
  }
  return key === 'protein' ? `${formatInt(open)} g Protein` : `${formatInt(open)} g KH`;
}

/**
 * Summary of the checkpoint goals against what was eaten up to the checkpoint (D-205).
 * `now` uses the same minute scale as `checkpoint.time` (see greeting.ts).
 */
export function checkpointSummary(checkpoint: Checkpoint, until: Macros, now: number): CheckpointSummary {
  const clock = `Bis ${formatClock(checkpoint.time)} Uhr`;
  const keys: CheckpointPart['key'][] = ['kcal', 'protein', 'carbs'];
  const open = keys.map((key) => ({ key, open: Math.max(0, Math.round(checkpoint[key] - until[key])) }));
  if (open.every((o) => o.open === 0)) {
    return { head: clock, parts: [{ key: 'kcal', text: 'Alles erreicht', accent: false }] };
  }
  const past = now >= checkpoint.time;
  const nothingYet = keys.every((key) => until[key] <= 0);
  const head = past ? `${clock} fehlten` : nothingYet ? `${clock} brauchst du` : `${clock} noch`;
  return {
    head,
    parts: open.map(({ key, open: value }) => ({
      key,
      text: value > 0 ? openText(key, value) : REACHED[key],
      accent: key === 'protein',
    })),
  };
}
