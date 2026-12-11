import { formatFixed1 } from './format.ts';
import { addDays, counts, isoWeek, monthName, type HistoryDay } from './history.ts';

/**
 * Activity in a period (D-225): training days ("Aktivität"), rest days, Gönnertage. Only days that count take part
 * (finished, with entries, not left out); Gönnertage are counted separately, as in the rest of the history (D-216).
 */
export interface ActivitySummary {
  active: number;
  rest: number;
  flex: number;
  /** Days with entries that count: active + rest + flex (D-225, "erfasst"). */
  tracked: number;
  /** Days left out, or finished without entries (D-228); shown small, not in the shares. */
  notCounted: number;
}

export function activitySummary(days: HistoryDay[]): ActivitySummary {
  let active = 0;
  let rest = 0;
  let flex = 0;
  let notCounted = 0;
  for (const day of days) {
    if (day.flexDay === true && day.entryCount > 0 && !day.isToday && !day.statsExcluded) {
      flex += 1;
    } else if (counts(day) && day.flexDay !== true) {
      if (day.isTraining) {
        active += 1;
      } else {
        rest += 1;
      }
    } else if (!day.isToday && (day.statsExcluded || day.entryCount === 0)) {
      notCounted += 1;
    }
  }
  return { active, rest, flex, tracked: active + rest + flex, notCounted };
}

/**
 * Calendar days of a period up to yesterday, and how many of them were tracked (12.26, D-233). They start with the
 * account (17.3, D-248): `start` is the first day the history returns for the period (the API leaves out days
 * before the account existed), null when it returns none. "Nicht erfasst" is everything else from there up to
 * yesterday: left out or no entries.
 */
export function calendarSummary(
  dates: readonly string[],
  today: string,
  tracked: number,
  start: string | null,
): { calendar: number; tracked: number; untracked: number } {
  const calendar = start === null ? 0 : dates.filter((d) => d >= start && d < today).length;
  return { calendar, tracked, untracked: Math.max(0, calendar - tracked) };
}

/** Share of a base (the calendar days up to yesterday in the card, D-240) in percent, rounded; null without a base. */
export function sharePct(part: number, tracked: number): number | null {
  return tracked > 0 ? Math.round((part / tracked) * 100) : null;
}

/** Average per week over the tracked days (D-225): 7 × part ÷ tracked. Null without tracked days. */
export function perWeek(part: number, tracked: number): number | null {
  return tracked > 0 ? (7 * part) / tracked : null;
}

/** Activity days and tracked days per ISO week of a period, in date order (for the bars of Monat). */
export function activeByWeek(days: HistoryDay[]): { label: string; active: number; tracked: number }[] {
  const weeks = new Map<string, { active: number; tracked: number }>();
  for (const day of days) {
    const { year, week } = isoWeek(day.date);
    const key = `${String(year)}-W${String(week).padStart(2, '0')}`;
    const entry = weeks.get(key) ?? { active: 0, tracked: 0 };
    const s = activitySummary([day]);
    entry.active += s.active;
    entry.tracked += s.tracked;
    weeks.set(key, entry);
  }
  return [...weeks.entries()].map(([key, v]) => ({ label: key.slice(-2), ...v }));
}

/** Activity days and tracked days per calendar month of a period (for the bars of Jahr). */
export function monthSeries(days: HistoryDay[]): { month: string; active: number; tracked: number }[] {
  const map = new Map<string, { active: number; tracked: number }>();
  for (const day of days) {
    const month = day.date.slice(0, 7);
    const entry = map.get(month) ?? { active: 0, tracked: 0 };
    const s = activitySummary([day]);
    entry.active += s.active;
    entry.tracked += s.tracked;
    map.set(month, entry);
  }
  return [...map.entries()].map(([month, v]) => ({ month, ...v }));
}

/** Training days in a row from which the card points to a rest day (D-250). */
export const STREAK_NOTE = 4;
/** Tracked days of a week from which it gets a level such as "Ruhige Woche" (as for the rest-day note, D-229). */
const WEEK_LEVEL_DAYS = 5;

/** Longest run of training days on consecutive dates (counted, no Gönnertage, D-250). */
export function longestStreak(days: readonly HistoryDay[]): number {
  const training = new Set(
    days.filter((d) => counts(d) && d.flexDay !== true && d.isTraining).map((d) => d.date),
  );
  let best = 0;
  for (const date of training) {
    if (training.has(addDays(date, -1))) {
      continue;
    }
    let n = 1;
    while (training.has(addDays(date, n))) {
      n++;
    }
    best = Math.max(best, n);
  }
  return best;
}

/**
 * Sentence for the week (D-225, levels D-250): very much load from 6 activity days, a streak of 4 training days, no
 * rest day; then high (5), balanced (3–4) or quiet (0–2). Levels only from 5 tracked days on, so a Monday with one
 * training is no verdict (D-229). Null when nothing is tracked.
 */
export function weekSentence(s: ActivitySummary, days: readonly HistoryDay[] = []): string | null {
  if (s.tracked === 0) {
    return null;
  }
  if (s.active >= 6) {
    return 'Sehr viel Belastung diese Woche. Achte auf Kohlenhydrate und Schlaf.';
  }
  const streak = longestStreak(days);
  if (streak >= STREAK_NOTE) {
    return `${String(streak)} Trainingstage am Stück. Plan danach einen Ruhetag ein, damit dein Körper sich erholt.`;
  }
  if (s.rest === 0 && s.active > 0 && s.tracked >= WEEK_LEVEL_DAYS) {
    return 'Keine Ruhetage in dieser Woche. Ein Tag Pause hilft der Erholung.';
  }
  const counted = `${plural(s.active, 'Aktivitätstag', 'Aktivitätstage')} und ${plural(s.rest, 'Ruhetag', 'Ruhetage')}`;
  if (s.tracked < WEEK_LEVEL_DAYS) {
    return `Bisher ${counted}.`;
  }
  if (s.active === 5) {
    return `Hohe Belastung mit ${counted}. Die Pause dazwischen hilft, Kohlenhydrate an den Trainingstagen auch.`;
  }
  if (s.active >= 3) {
    return `${counted}. Ausgewogen verteilt.`;
  }
  return s.active === 0
    ? `Ruhige Woche ohne Training, ${plural(s.rest, 'Ruhetag', 'Ruhetage')}.`
    : `Ruhige Woche mit ${counted}. Gut zum Erholen.`;
}

/** Level of an average per week for month and year (D-250). */
function loadLevel(avg: number): string {
  return avg >= 5 ? 'sehr aktiv' : avg >= 3.5 ? 'aktiv' : avg >= 2 ? 'ausgewogen' : 'eher ruhig';
}

function plural(n: number, one: string, many: string): string {
  return `${String(n)} ${n === 1 ? one : many}`;
}

/** Difference in activity days needed before the month mentions the previous month (D-225). */
export const MONTH_DIFF_MIN = 2;
/** Tracked days a week needs inside the month to be the most or least active one (edge weeks are partial). */
export const WEEK_MIN_TRACKED = 4;
/** Activity days per week a month must lie above or below the year's average to belong to a phase (D-225). */
export const PHASE_DIFF = 1;
/** Months in a row that make a phase (D-225). */
export const PHASE_MIN_MONTHS = 2;
/** Tracked days a month needs to take part in the year's phases. */
const MONTH_MIN_TRACKED = 7;

export interface MonthComparison {
  /** Activity days of this month minus those of the previous month (same days while the month runs). */
  diff: number;
  /** "Oktober". */
  prevName: string;
  /** True while the month runs: the previous month is compared up to the same day. */
  running: boolean;
}

/**
 * This month against the previous one (D-225), null below MONTH_DIFF_MIN or without tracked days before. While the
 * month runs (today inside it), only the previous month's days up to yesterday's day of the month count.
 */
export function compareMonths(
  current: HistoryDay[],
  previous: HistoryDay[],
  month: string,
  today: string,
): MonthComparison | null {
  const running = today.slice(0, 7) === month;
  const cutoff = running ? Number(today.slice(8, 10)) - 1 : 31;
  const prev = activitySummary(previous.filter((d) => Number(d.date.slice(8, 10)) <= cutoff));
  if (prev.tracked === 0) {
    return null;
  }
  const diff = activitySummary(current).active - prev.active;
  if (Math.abs(diff) < MONTH_DIFF_MIN) {
    return null;
  }
  return { diff, prevName: monthName(previousMonth(month)), running };
}

/**
 * Sentence for the month (D-225): comparison with the previous month, then the most and the least active week
 * (weeks with at least WEEK_MIN_TRACKED tracked days); the average per week when neither applies.
 */
export function monthSentence(
  s: ActivitySummary,
  weeks: { label: string; active: number; tracked: number }[],
  comparison: MonthComparison | null,
  days: readonly HistoryDay[] = [],
): string | null {
  const avg = perWeek(s.active, s.tracked);
  if (avg === null) {
    return null;
  }
  const parts: string[] = [];
  if (comparison !== null) {
    const n = Math.abs(comparison.diff);
    const what = `${String(n)} Aktivitätstage ${comparison.diff > 0 ? 'mehr' : 'weniger'} als im ${comparison.prevName}`;
    parts.push(comparison.running ? `Bisher ${what} zur gleichen Zeit.` : `${what}.`);
  }
  const full = weeks.filter((w) => w.tracked >= WEEK_MIN_TRACKED);
  if (full.length >= 2) {
    const most = full.reduce((a, b) => (b.active > a.active ? b : a));
    const least = full.reduce((a, b) => (b.active < a.active ? b : a));
    if (most.active - least.active >= MONTH_DIFF_MIN) {
      parts.push(
        `Am meisten war in KW ${weekNr(most.label)} los (${plural(most.active, 'Tag', 'Tage')}), in KW ${weekNr(least.label)} nur ${String(least.active)}.`,
      );
    }
  }
  const streak = longestStreak(days);
  if (streak >= STREAK_NOTE) {
    parts.push(`Längste Serie: ${String(streak)} Trainingstage am Stück.`);
  }
  return parts.length > 0
    ? parts.join(' ')
    : `Im Schnitt ${formatFixed1(avg)} Aktivitätstage pro Woche, ${loadLevel(avg)}.`;
}

export interface Phase {
  kind: 'active' | 'quiet';
  /** First and last month, "2026-09". */
  from: string;
  to: string;
  /** Activity days per week over the phase. */
  avg: number;
}

/**
 * Active and quiet phases of a year (D-225): at least PHASE_MIN_MONTHS months in a row, each at least PHASE_DIFF
 * activity days per week above (active) or below (quiet) the year's average. Months with fewer than seven tracked
 * days are left out and break a phase. Returns the longest phase of each kind (on a tie the stronger one).
 */
export function yearPhases(series: { month: string; active: number; tracked: number }[]): {
  avg: number;
  active: Phase | null;
  quiet: Phase | null;
} | null {
  const rated = series.filter((m) => m.tracked >= MONTH_MIN_TRACKED);
  if (rated.length < 2) {
    return null;
  }
  const avg = (7 * sumOf(rated, 'active')) / sumOf(rated, 'tracked');
  const find = (kind: Phase['kind']): Phase | null => {
    const side = (m: { active: number; tracked: number }) => {
      const a = (7 * m.active) / m.tracked;
      return kind === 'active' ? a >= avg + PHASE_DIFF : a <= avg - PHASE_DIFF;
    };
    let best: Phase | null = null;
    let run: typeof rated = [];
    const close = () => {
      if (run.length >= PHASE_MIN_MONTHS) {
        const first = run[0];
        const last = run[run.length - 1];
        if (first !== undefined && last !== undefined) {
          const phase = {
            kind,
            from: first.month,
            to: last.month,
            avg: (7 * sumOf(run, 'active')) / sumOf(run, 'tracked'),
          };
          const len = (p: Phase) => monthIndex(p.to) - monthIndex(p.from);
          const stronger = (p: Phase, q: Phase) => (kind === 'active' ? p.avg > q.avg : p.avg < q.avg);
          if (
            best === null ||
            len(phase) > len(best) ||
            (len(phase) === len(best) && stronger(phase, best))
          ) {
            best = phase;
          }
        }
      }
      run = [];
    };
    for (const m of rated) {
      const prev = run[run.length - 1];
      if (side(m) && (prev === undefined || monthIndex(m.month) === monthIndex(prev.month) + 1)) {
        run.push(m);
      } else {
        close();
        if (side(m)) {
          run.push(m);
        }
      }
    }
    close();
    return best;
  };
  return { avg, active: find('active'), quiet: find('quiet') };
}

/** Sentence for the year from its phases (D-225); null with fewer than two months of tracking. */
export function yearSentence(
  series: { month: string; active: number; tracked: number }[],
  days: readonly HistoryDay[] = [],
): string | null {
  const p = yearPhases(series);
  if (p === null) {
    return null;
  }
  const span = (ph: Phase) => `${monthName(ph.from)} bis ${monthName(ph.to)}`;
  const parts: string[] = [];
  if (p.active !== null) {
    parts.push(`Aktivste Phase: ${span(p.active)} mit Ø ${formatFixed1(p.active.avg)} Tagen pro Woche.`);
  }
  if (p.quiet !== null) {
    parts.push(`Ruhigste Phase: ${span(p.quiet)} mit Ø ${formatFixed1(p.quiet.avg)}.`);
  }
  const streak = longestStreak(days);
  if (streak >= STREAK_NOTE) {
    parts.push(`Längste Serie: ${String(streak)} Trainingstage am Stück.`);
  }
  return parts.length > 0 && (p.active !== null || p.quiet !== null)
    ? parts.join(' ')
    : `Gleichmäßig übers Jahr, ohne längere aktive oder ruhige Phase. Im Schnitt ${formatFixed1(p.avg)} Aktivitätstage pro Woche, ${loadLevel(p.avg)}.${parts.length > 0 ? ` ${parts.join(' ')}` : ''}`;
}

function sumOf<K extends 'active' | 'tracked'>(xs: Record<K, number>[], key: K): number {
  return xs.reduce((a, x) => a + x[key], 0);
}

function monthIndex(yyyyMm: string): number {
  return Number(yyyyMm.slice(0, 4)) * 12 + Number(yyyyMm.slice(5, 7)) - 1;
}

/** "2026-11" for "2026-12", "2025-12" for "2026-01". */
export function previousMonth(yyyyMm: string): string {
  const i = monthIndex(yyyyMm) - 1;
  return `${String(Math.floor(i / 12))}-${String((i % 12) + 1).padStart(2, '0')}`;
}

function weekNr(label: string): string {
  return String(Number(label));
}
