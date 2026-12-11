import { formatInt } from './format.ts';
import { rateKcal, type KcalRating } from './rating.ts';
import type { Processing } from './processing.ts';
import type { Macros, Targets } from './types.ts';

/** One day of the history as delivered by GET /history. */
export interface HistoryDay {
  date: string;
  isToday: boolean;
  dayTypeName: string;
  isTraining: boolean;
  targets: Targets;
  eaten: Macros;
  entryCount: number;
  /** Left out of ratings, sums and averages (D-180). */
  statsExcluded: boolean;
  /** Gönnertag (D-216): in the kcal sum and energy balance, not in ratings, averages or tiles. Missing = false. */
  flexDay?: boolean;
  /** kcal by degree of processing (D-190). */
  processing: Processing;
  /** Where the NOVA-4 kcal of the day come from (14.3, D-244); missing = none. */
  upfSources?: UpfSource[];
  /** Training start and duration (wall-clock minutes); null on rest days. */
  trainingStart?: number | null;
  durationMin?: number | null;
  /** Training days only: entries with time for the pre-workout check (D-215). */
  meals?: Meal[];
}

/** NOVA-4 kcal of one food or dish on a day. */
export interface UpfSource {
  name: string;
  kcal: number;
}

/** One entry of a training day, as far as the pre-workout check needs it. */
export interface Meal {
  timeMin: number;
  kcal: number;
  protein: number;
  carbs: number;
}

/** "läuft" for today (BRIEFING §11), ⊘ for days left out (D-180) and finished days without entries (D-228). */
export type DayStatus = KcalRating | 'running' | 'excluded' | 'flex' | 'primed';

/** Screen-reader and legend texts per status. */
export const STATUS_LABEL: Record<DayStatus, string> = {
  ok: 'passt',
  low: 'zu wenig',
  high: 'über Soll',
  running: 'läuft',
  excluded: 'nicht mitgezählt',
  flex: 'Gönnertag',
  primed: 'Primed-Tag',
};

export function dayStatus(day: HistoryDay, tolerancePct: number, gaining = false): DayStatus {
  if (day.isToday) {
    return 'running';
  }
  if (day.statsExcluded) {
    return 'excluded';
  }
  if (day.flexDay === true && day.entryCount > 0) {
    return 'flex';
  }
  // A finished day without entries is left out automatically (D-228); entering something later counts it again.
  if (day.entryCount === 0) {
    return 'excluded';
  }
  const rating = rateKcal(day.eaten.kcal, day.targets.kcal, tolerancePct, gaining);
  // Primed-Tag (D-224): kcal not over the band and protein reached from target minus tolerance. With the goal
  // "aufbauen" a day under target ("zu wenig") counts as well when the protein is reached (D-233, 12.29).
  if (
    rating !== 'high' &&
    day.targets.protein > 0 &&
    day.eaten.protein >= day.targets.protein * (1 - tolerancePct / 100)
  ) {
    return 'primed';
  }
  return rating;
}

/** Only finished days with entries that are not left out count towards sums and the energy balance. */
export function counts(day: HistoryDay): boolean {
  return !day.isToday && day.entryCount > 0 && !day.statsExcluded;
}

/**
 * Counted days that are rated: ratings, tiles, averages of protein, carbs, sugar and fat (D-216).
 * Gönnertage count in the kcal sum and the balance, but not here.
 */
export function rates(day: HistoryDay): boolean {
  return counts(day) && day.flexDay !== true;
}

/** Against the target, never "Defizit"/"Überschuss": those words belong to the energy balance (12.32). */
export type BalanceLabel = 'im Soll' | 'leicht unter Soll' | 'unter Soll' | 'leicht über Soll' | 'über Soll';

/**
 * Balance classification of a period (D-044): within the tolerance balanced, down to −15 % a slight deficit,
 * up to +10 % a slight surplus. The inner band follows the rating tolerance.
 */
export function classifyBalance(deviationPct: number, tolerancePct: number): BalanceLabel {
  if (Math.abs(deviationPct) <= tolerancePct) {
    return 'im Soll';
  }
  if (deviationPct < 0) {
    return deviationPct >= -15 ? 'leicht unter Soll' : 'unter Soll';
  }
  return deviationPct <= 10 ? 'leicht über Soll' : 'über Soll';
}

export interface PeriodSummary {
  /** Days that count (finished, with entries). */
  days: number;
  eaten: Macros;
  targets: Targets;
  /** kcal eaten − kcal target over all counted days, Gönnertage included. */
  balanceKcal: number;
  /** Deviation of the kcal sum from the target sum in percent; null without counted days. */
  deviationPct: number | null;
  label: BalanceLabel | null;
  avgProtein: number | null;
  /** Rated days by kcal: ok includes the Primed-Tage (D-224). */
  ok: number;
  low: number;
  high: number;
  /** Primed-Tage among the ok days (D-224), for the tiles (D-225). */
  primed: number;
  /** Rated days only (without Gönnertage): base of the averages and tiles (D-216). */
  rated: {
    days: number;
    eaten: Macros;
    targets: Targets;
  };
  /** Gönnertage among the counted days, and their kcal over target in sum (D-216). */
  flex: {
    days: number;
    overKcal: number;
  };
  /** Finished days left out of the statistics (D-180), for the line under the balance (D-216). */
  excludedDays: number;
}

const zeroMacros = (): Macros => ({ kcal: 0, protein: 0, carbs: 0, fat: 0, sugar: 0 });

export function summarize(days: HistoryDay[], tolerancePct: number, gaining = false): PeriodSummary {
  const eaten = zeroMacros();
  const targets: Targets = { kcal: 0, protein: 0, carbs: 0, sugar: 0 };
  const ratedEaten = zeroMacros();
  const ratedTargets: Targets = { kcal: 0, protein: 0, carbs: 0, sugar: 0 };
  const tally = { ok: 0, low: 0, high: 0 };
  let primed = 0;
  let n = 0;
  let ratedDays = 0;
  let flexDays = 0;
  let flexOverKcal = 0;
  let excludedDays = 0;
  for (const day of days) {
    // Left out by hand, or finished without entries (D-228).
    if (!day.isToday && (day.statsExcluded || day.entryCount === 0)) {
      excludedDays++;
    }
    if (!counts(day)) {
      continue;
    }
    n++;
    eaten.kcal += day.eaten.kcal;
    targets.kcal += day.targets.kcal;
    if (day.flexDay === true) {
      flexDays++;
      flexOverKcal += day.eaten.kcal - day.targets.kcal;
      continue;
    }
    ratedDays++;
    ratedEaten.kcal += day.eaten.kcal;
    ratedEaten.protein += day.eaten.protein;
    ratedEaten.carbs += day.eaten.carbs;
    ratedEaten.fat += day.eaten.fat;
    ratedEaten.sugar += day.eaten.sugar;
    ratedTargets.kcal += day.targets.kcal;
    ratedTargets.protein += day.targets.protein;
    ratedTargets.carbs += day.targets.carbs;
    ratedTargets.sugar += day.targets.sugar;
    tally[rateKcal(day.eaten.kcal, day.targets.kcal, tolerancePct, gaining)]++;
    if (dayStatus(day, tolerancePct, gaining) === 'primed') {
      primed++;
    }
  }
  const deviationPct =
    n === 0 || targets.kcal <= 0 ? null : ((eaten.kcal - targets.kcal) / targets.kcal) * 100;
  return {
    days: n,
    eaten,
    targets,
    balanceKcal: eaten.kcal - targets.kcal,
    deviationPct,
    label: deviationPct === null ? null : classifyBalance(deviationPct, tolerancePct),
    avgProtein: ratedDays === 0 ? null : ratedEaten.protein / ratedDays,
    ...tally,
    primed,
    rated: { days: ratedDays, eaten: ratedEaten, targets: ratedTargets },
    flex: { days: flexDays, overKcal: flexOverKcal },
    excludedDays,
  };
}

/** Deviation of one day in percent (for the week table). */
export function dayDeviationPct(day: HistoryDay): number | null {
  return day.targets.kcal > 0 ? ((day.eaten.kcal - day.targets.kcal) / day.targets.kcal) * 100 : null;
}

/** Lower and upper kcal bound "im Rahmen" for a target. */
export function kcalRange(target: number, tolerancePct: number): [number, number] {
  return [Math.round(target * (1 - tolerancePct / 100)), Math.round(target * (1 + tolerancePct / 100))];
}

// ---- Calendar helpers (dates as YYYY-MM-DD, computed in UTC to avoid DST shifts) ----

const toDate = (date: string) => new Date(`${date}T12:00:00Z`);
const toKey = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(date: string, days: number): string {
  const d = toDate(date);
  d.setUTCDate(d.getUTCDate() + days);
  return toKey(d);
}

/** ISO weekday, 1 = Monday … 7 = Sunday. */
export function isoWeekday(date: string): number {
  return ((toDate(date).getUTCDay() + 6) % 7) + 1;
}

/** Monday of the ISO week containing the date. */
export function weekStart(date: string): string {
  return addDays(date, 1 - isoWeekday(date));
}

/** ISO 8601 week number and week-based year. */
export function isoWeek(date: string): { year: number; week: number } {
  const thursday = toDate(addDays(date, 4 - isoWeekday(date)));
  const year = thursday.getUTCFullYear();
  const jan1 = Date.UTC(year, 0, 1, 12);
  const week = Math.floor((thursday.getTime() - jan1) / 86_400_000 / 7) + 1;
  return { year, week };
}

export function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

export function monthEnd(date: string): string {
  const d = toDate(monthStart(date));
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return toKey(d);
}

export function shiftMonth(date: string, months: number): string {
  const d = toDate(monthStart(date));
  d.setUTCMonth(d.getUTCMonth() + months);
  return toKey(d);
}

/** All dates from `from` to `to` inclusive. */
export function dateRange(from: string, to: string): string[] {
  const result: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    result.push(d);
  }
  return result;
}

/** Days grouped by month ("YYYY-MM"), in order. */
export function byMonth(days: HistoryDay[]): Map<string, HistoryDay[]> {
  const groups = new Map<string, HistoryDay[]>();
  for (const day of days) {
    const key = day.date.slice(0, 7);
    const list = groups.get(key) ?? [];
    list.push(day);
    groups.set(key, list);
  }
  return groups;
}

const TABLE_NAMES: Readonly<Record<string, string>> = {
  Ruhetag: 'Ruhe',
  'Leichtes Training': 'Leicht',
  'Normal · Fitness': 'Fitness',
  'Normal · Basketball': 'Basket.',
  'Intensiv / Spiel': 'Spiel',
};

/** Short day type name for the narrow week table (screen 13): "Basket.", "Ruhe" … */
export function tableDayTypeName(name: string): string {
  const known = TABLE_NAMES[name];
  if (known !== undefined) {
    return known;
  }
  const last = name.split(/ [·/] /).at(-1) ?? name;
  return last.length > 7 ? `${last.slice(0, 6)}.` : last;
}

const MONTHS = [
  'Januar',
  'Februar',
  'März',
  'April',
  'Mai',
  'Juni',
  'Juli',
  'August',
  'September',
  'Oktober',
  'November',
  'Dezember',
];

export function monthName(date: string): string {
  return MONTHS[Number(date.slice(5, 7)) - 1] ?? '';
}

/** "12.–18. Oktober", "28. September – 4. Oktober", across years with the year. */
export function formatWeekRange(start: string, end: string): string {
  const d1 = Number(start.slice(8, 10));
  const d2 = Number(end.slice(8, 10));
  if (start.slice(0, 7) === end.slice(0, 7)) {
    return `${String(d1)}.–${String(d2)}. ${monthName(end)}`;
  }
  const y = start.slice(0, 4) === end.slice(0, 4) ? '' : ` ${start.slice(0, 4)}`;
  return `${String(d1)}. ${monthName(start)}${y} – ${String(d2)}. ${monthName(end)}`;
}

/** "+1.250", "−210", "±0" (typographic minus). */
export function formatSigned(value: number): string {
  const rounded = Math.round(value);
  if (rounded === 0) {
    return '±0';
  }
  return rounded > 0 ? `+${formatInt(rounded)}` : `−${formatInt(-rounded)}`;
}

export interface MonthSummary {
  /** "YYYY-MM" */
  month: string;
  summary: PeriodSummary;
}

export function monthSummaries(days: HistoryDay[], tolerancePct: number, gaining = false): MonthSummary[] {
  return [...byMonth(days).entries()].map(([month, list]) => ({
    month,
    summary: summarize(list, tolerancePct, gaining),
  }));
}

/** Daily averages over the counted days of a period (week balance card, D-209); null without counted days. */
export function periodAverages(summary: PeriodSummary): { eaten: Macros; targets: Targets } | null {
  if (summary.rated.days === 0) {
    return null;
  }
  const n = summary.rated.days;
  return {
    eaten: {
      kcal: summary.rated.eaten.kcal / n,
      protein: summary.rated.eaten.protein / n,
      carbs: summary.rated.eaten.carbs / n,
      fat: summary.rated.eaten.fat / n,
      sugar: summary.rated.eaten.sugar / n,
    },
    targets: {
      kcal: summary.rated.targets.kcal / n,
      protein: summary.rated.targets.protein / n,
      carbs: summary.rated.targets.carbs / n,
      sugar: summary.rated.targets.sugar / n,
    },
  };
}
