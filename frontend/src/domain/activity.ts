import { counts, type HistoryDay } from './history.ts';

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
 * Calendar days of a period up to yesterday, and how many of them were tracked (12.26, D-233). "Nicht erfasst" is
 * everything else up to yesterday: left out, no entries, or before the account existed.
 */
export function calendarSummary(
  dates: readonly string[],
  today: string,
  tracked: number,
): { calendar: number; tracked: number; untracked: number } {
  const calendar = dates.filter((d) => d < today).length;
  return { calendar, tracked, untracked: Math.max(0, calendar - tracked) };
}

/** Share of the tracked days in percent, rounded; null without tracked days. */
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
    const key = isoWeekKey(day.date);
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

/** Sentence for the week (D-225 rules); null when nothing is tracked. */
export function weekSentence(s: ActivitySummary): string | null {
  if (s.tracked === 0) {
    return null;
  }
  if (s.active >= 6) {
    return 'Viel Belastung diese Woche. Achte auf Kohlenhydrate und Schlaf.';
  }
  // Only from 5 tracked days on, so a Monday with one training is no warning (D-229).
  if (s.rest === 0 && s.active > 0 && s.tracked >= 5) {
    return 'Keine Ruhetage in dieser Woche. Ein Tag Pause hilft der Erholung.';
  }
  return `${plural(s.active, 'Aktivitätstag', 'Aktivitätstage')} und ${plural(s.rest, 'Ruhetag', 'Ruhetage')}. Gut verteilt.`;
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

/** Short form for "Das Wichtigste" (12.17): "3 mehr als im Oktober", while the month runs "bisher 3 mehr …". */
export function comparisonShort(c: MonthComparison): string {
  const text = `${String(Math.abs(c.diff))} ${c.diff > 0 ? 'mehr' : 'weniger'} als im ${c.prevName}`;
  return c.running ? `bisher ${text}` : text;
}

/**
 * Sentence for the month (D-225): comparison with the previous month, then the most and the least active week
 * (weeks with at least WEEK_MIN_TRACKED tracked days); the average per week when neither applies.
 */
export function monthSentence(
  s: ActivitySummary,
  weeks: { label: string; active: number; tracked: number }[],
  comparison: MonthComparison | null,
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
  return parts.length > 0 ? parts.join(' ') : `Im Schnitt ${formatAvg(avg)} Aktivitätstage pro Woche.`;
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
export function yearSentence(series: { month: string; active: number; tracked: number }[]): string | null {
  const p = yearPhases(series);
  if (p === null) {
    return null;
  }
  const span = (ph: Phase) => `${monthName(ph.from)} bis ${monthName(ph.to)}`;
  const parts: string[] = [];
  if (p.active !== null) {
    parts.push(`Aktivste Phase: ${span(p.active)} mit Ø ${formatAvg(p.active.avg)} Tagen pro Woche.`);
  }
  if (p.quiet !== null) {
    parts.push(`Ruhigste Phase: ${span(p.quiet)} mit Ø ${formatAvg(p.quiet.avg)}.`);
  }
  return parts.length > 0
    ? parts.join(' ')
    : `Gleichmäßig übers Jahr, ohne längere aktive oder ruhige Phase. Im Schnitt ${formatAvg(p.avg)} Aktivitätstage pro Woche.`;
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

function formatAvg(n: number): string {
  return n.toFixed(1).replace('.', ',');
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

function monthName(yyyyMm: string): string {
  return MONTHS[Number(yyyyMm.slice(5, 7)) - 1] ?? yyyyMm;
}

/** "2026-W49"-like key from the date, the Thursday of its ISO week decides the year (only used to group). */
function isoWeekKey(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  const dayNr = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dayNr + 3);
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const week =
    1 +
    Math.round(
      ((d.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7,
    );
  return `${String(d.getUTCFullYear())}-W${String(week).padStart(2, '0')}`;
}
