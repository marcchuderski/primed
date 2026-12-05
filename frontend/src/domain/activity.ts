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

/** Share of the tracked days in percent, rounded; null without tracked days. */
export function sharePct(part: number, tracked: number): number | null {
  return tracked > 0 ? Math.round((part / tracked) * 100) : null;
}

/** Average per week over the tracked days (D-225): 7 × part ÷ tracked. Null without tracked days. */
export function perWeek(part: number, tracked: number): number | null {
  return tracked > 0 ? (7 * part) / tracked : null;
}

/** Average per month over the tracked days: 30.4 × part ÷ tracked. */
export function perMonth(part: number, tracked: number): number | null {
  return tracked > 0 ? (30.4 * part) / tracked : null;
}

/** Activity days per ISO week of a period, in date order (for the bars of Monat). */
export function activeByWeek(days: HistoryDay[]): { label: string; active: number }[] {
  const weeks = new Map<string, number>();
  for (const day of days) {
    const key = isoWeekKey(day.date);
    const add = counts(day) && day.flexDay !== true && day.isTraining ? 1 : 0;
    weeks.set(key, (weeks.get(key) ?? 0) + add);
  }
  return [...weeks.entries()].map(([key, active]) => ({ label: key.slice(-2), active }));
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

/** Sentence for the month: average per week and the spread (D-225). */
export function monthSentence(s: ActivitySummary): string | null {
  const avg = perWeek(s.active, s.tracked);
  if (avg === null) {
    return null;
  }
  return `Im Schnitt ${formatAvg(avg)} Aktivitätstage pro Woche.`;
}

/** Sentence for the year: the most and the least active month (needs at least two months with tracking). */
export function yearSentence(series: { month: string; active: number; tracked: number }[]): string | null {
  const rated = series.filter((m) => m.tracked >= 7);
  if (rated.length < 2) {
    return null;
  }
  const avg = rated.map((m) => ({ month: m.month, avg: (7 * m.active) / m.tracked }));
  const most = avg.reduce((a, b) => (b.avg > a.avg ? b : a));
  const least = avg.reduce((a, b) => (b.avg < a.avg ? b : a));
  return `Aktivste Phase: ${monthName(most.month)} mit Ø ${formatAvg(most.avg)} pro Woche. Ruhigste: ${monthName(least.month)}.`;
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
