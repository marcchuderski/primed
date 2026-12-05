import { intensityOf, type Intensity } from './checkpoint.ts';
import { counts, type HistoryDay } from './history.ts';
import { ACTIVITY_FACTOR, ACTIVITY_LABEL, weightOn, type ActivityLevel, type Weighing } from './weight.ts';

/**
 * Energy balance against the estimated expenditure (D-218), including Gönnertage, without days left out.
 *
 * Expenditure per day = resting energy (Mifflin-St Jeor 1990, with the weight valid that day, D-217)
 * × everyday activity (PAL without training: 1.4 / 1.6 / 1.8, lower values of the DGE levels)
 * + training (duration × (MET − 1) × kg; MET by intensity: light 4, moderate 6, hard 8, after the
 * Compendium of Physical Activities 2024). Weight effect with 7,700 kcal per kg, always "rechnerisch".
 * Bands in % body weight per week: lose 0.5–1 (Helms et al. 2014), gain 0.25–0.5 (Iraki et al. 2019),
 * keep ±0.25.
 */

export const KCAL_PER_KG = 7700;

const MET: Record<Intensity, number> = { light: 4, moderate: 6, hard: 8 };

export type Direction = 'lose' | 'keep' | 'gain';

/** Goal more than 1 kg below the current weight = lose, more than 1 kg above = gain, else keep (D-217). */
export function directionOf(currentKg: number | null, goalKg: number | null): Direction | null {
  if (currentKg === null || goalKg === null) {
    return null;
  }
  if (goalKg < currentKg - 1) {
    return 'lose';
  }
  return goalKg > currentKg + 1 ? 'gain' : 'keep';
}

/** Recommended band in % body weight per week (negative = loss). */
export const BAND: Record<Direction, readonly [number, number]> = {
  lose: [-1, -0.5],
  keep: [-0.25, 0.25],
  gain: [0.25, 0.5],
};

export interface EnergyBody {
  heightCm: number | null;
  birthYear: number | null;
  sex: 'female' | 'male' | null;
  activityLevel: ActivityLevel;
  /** Current weight (settings); used before the first weighing and as reference for the direction. */
  currentKg: number | null;
  goalKg: number | null;
  /** Start weight with its date counts as a weighing (D-217). */
  startKg: number | null;
  startDate: string | null;
  restDayCarbs: number | null;
}

export interface ScaleCheck {
  from: string;
  to: string;
  measuredKg: number;
  computedKg: number;
}

export interface EnergyBalance {
  /** Counted days (Gönnertage included). */
  days: number;
  eatenAvg: number;
  expenditureAvg: number;
  restingAvg: number;
  trainingAvg: number;
  factor: number;
  activityLabel: string;
  /** Eaten − expenditure per day (negative = deficit). */
  perDay: number;
  /** Computed weight change over the period in kg. */
  kg: number;
  /** % of body weight per week (negative = loss). */
  pctPerWeek: number;
  avgWeightKg: number;
  direction: Direction | null;
  /** Measured against computed change between two weighings, if they qualify. */
  scale: ScaleCheck | null;
}

/** All weighings: the stored ones plus the start weight with its date, sorted, one per day. */
export function weighingsWithStart(weighings: readonly Weighing[], body: EnergyBody): Weighing[] {
  const all = [...weighings];
  if (body.startKg !== null && body.startDate !== null && !all.some((w) => w.date === body.startDate)) {
    all.push({ date: body.startDate, kg: body.startKg });
  }
  return all.sort((a, b) => a.date.localeCompare(b.date));
}

function resting(kg: number, body: EnergyBody, year: number): number | null {
  if (body.heightCm === null || body.birthYear === null || body.sex === null) {
    return null;
  }
  return 10 * kg + 6.25 * body.heightCm - 5 * (year - body.birthYear) + (body.sex === 'male' ? 5 : -161);
}

interface DayEnergy {
  date: string;
  eaten: number;
  resting: number;
  training: number;
  expenditure: number;
  kg: number;
}

function dayEnergy(day: HistoryDay, body: EnergyBody, weighings: readonly Weighing[]): DayEnergy | null {
  const kg = weightOn(day.date, weighings) ?? body.currentKg;
  if (kg === null) {
    return null;
  }
  const ree = resting(kg, body, Number(day.date.slice(0, 4)));
  if (ree === null) {
    return null;
  }
  const minutes = day.isTraining ? (day.durationMin ?? 0) : 0;
  const met = MET[intensityOf(day.targets.carbs, body.restDayCarbs)];
  const training = minutes > 0 ? (met - 1) * kg * (minutes / 60) : 0;
  const factor = ACTIVITY_FACTOR[body.activityLevel];
  return {
    date: day.date,
    eaten: day.eaten.kcal,
    resting: ree,
    training,
    expenditure: ree * factor + training,
    kg,
  };
}

const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);

/**
 * Scale check (D-218): the first and last weighing inside the period, at least 21 days apart, with at least
 * 70 % of the days in between counted. Computed change = balance of the counted days from the first weighing
 * up to the day before the last one.
 */
function scaleCheck(per: readonly DayEnergy[], weighings: readonly Weighing[], from: string, to: string) {
  const inside = weighings.filter((w) => w.date >= from && w.date <= to);
  const first = inside[0];
  const last = inside[inside.length - 1];
  if (first === undefined || last === undefined) {
    return null;
  }
  const span = daysBetween(first.date, last.date);
  if (span < 21) {
    return null;
  }
  const between = per.filter((d) => d.date >= first.date && d.date < last.date);
  if (between.length < span * 0.7) {
    return null;
  }
  const balance = between.reduce((a, d) => a + d.eaten - d.expenditure, 0);
  return {
    from: first.date,
    to: last.date,
    measuredKg: last.kg - first.kg,
    computedKg: balance / KCAL_PER_KG,
  };
}

/** Null without weight, height, birth year or sex, or without counted days. */
export function energyBalance(
  allDays: readonly HistoryDay[],
  storedWeighings: readonly Weighing[],
  body: EnergyBody,
): EnergyBalance | null {
  const weighings = weighingsWithStart(storedWeighings, body);
  const per: DayEnergy[] = [];
  for (const day of allDays) {
    if (!counts(day)) {
      continue;
    }
    const e = dayEnergy(day, body, weighings);
    if (e === null) {
      return null;
    }
    per.push(e);
  }
  const n = per.length;
  const first = per[0];
  const last = per[n - 1];
  if (n === 0 || first === undefined || last === undefined) {
    return null;
  }
  const avg = (f: (d: DayEnergy) => number) => per.reduce((a, d) => a + f(d), 0) / n;
  const perDay = avg((d) => d.eaten - d.expenditure);
  const avgWeightKg = avg((d) => d.kg);
  const periodFrom = allDays[0]?.date ?? first.date;
  const periodTo = allDays[allDays.length - 1]?.date ?? last.date;
  return {
    days: n,
    eatenAvg: avg((d) => d.eaten),
    expenditureAvg: avg((d) => d.expenditure),
    restingAvg: avg((d) => d.resting),
    trainingAvg: avg((d) => d.training),
    factor: ACTIVITY_FACTOR[body.activityLevel],
    activityLabel: ACTIVITY_LABEL[body.activityLevel],
    perDay,
    kg: (perDay * n) / KCAL_PER_KG,
    pctPerWeek: ((perDay * 7) / KCAL_PER_KG / avgWeightKg) * 100,
    avgWeightKg,
    direction: directionOf(body.currentKg, body.goalKg),
    scale: scaleCheck(per, weighings, periodFrom, periodTo),
  };
}

export type EnergyTone = 'ok' | 'low' | 'high' | 'none';

/** Verdict words approved by the user (D-218). Tone: low = below the band, high = above or wrong way. */
export function energyVerdict(e: Pick<EnergyBalance, 'pctPerWeek' | 'direction'>): {
  verdict: string;
  tone: EnergyTone;
} {
  const p = e.pctPerWeek;
  switch (e.direction) {
    case 'lose':
      if (p > 0.1) {
        return { verdict: 'Zunahme statt Abnahme', tone: 'high' };
      }
      if (p > -0.5) {
        return { verdict: 'Abnahme, langsam', tone: 'low' };
      }
      return p >= -1
        ? { verdict: 'Abnahme, schonend', tone: 'ok' }
        : { verdict: 'Abnahme, sehr schnell', tone: 'high' };
    case 'keep':
      if (p < -0.25) {
        return { verdict: 'leichte Abnahme', tone: 'low' };
      }
      return p > 0.25
        ? { verdict: 'leichte Zunahme', tone: 'high' }
        : { verdict: 'Gewicht gehalten', tone: 'ok' };
    case 'gain':
      if (p < -0.1) {
        return { verdict: 'Abnahme statt Aufbau', tone: 'low' };
      }
      if (p < 0.25) {
        return { verdict: 'Aufbau, langsam', tone: 'low' };
      }
      return p <= 0.5
        ? { verdict: 'Aufbau, mager', tone: 'ok' }
        : { verdict: 'Aufbau, schnell', tone: 'high' };
    default:
      // Without a goal no band; only a loss above 1 % per week is a warning (D-218).
      if (p < -1) {
        return { verdict: 'Abnahme, sehr schnell', tone: 'high' };
      }
      if (Math.abs(p) <= 0.25) {
        return { verdict: 'rechnerisch stabil', tone: 'none' };
      }
      return { verdict: p < 0 ? 'rechnerisch Abnahme' : 'rechnerisch Zunahme', tone: 'none' };
  }
}

/** Something in "Das Wichtigste" (D-218): wrong way, loss above 1 %/week, scale off by more than 1 kg. */
export function energyIsNotable(e: EnergyBalance): boolean {
  const { verdict } = energyVerdict(e);
  const wrongWay = verdict === 'Zunahme statt Abnahme' || verdict === 'Abnahme statt Aufbau';
  const tooFast = e.pctPerWeek < -1;
  const scaleOff = e.scale !== null && Math.abs(e.scale.measuredKg - e.scale.computedKg) > 1;
  return wrongWay || tooFast || scaleOff;
}

/** kcal per day for a rate in % body weight per week. */
export function kcalForRate(pctPerWeek: number, kg: number): number {
  return ((pctPerWeek / 100) * kg * KCAL_PER_KG) / 7;
}
