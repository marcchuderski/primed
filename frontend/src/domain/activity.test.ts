import { describe, expect, it } from 'vitest';
import type { HistoryDay } from './history.ts';
import {
  activitySummary,
  activeByWeek,
  calendarSummary,
  compareMonths,
  longestStreak,
  monthSentence,
  previousMonth,
  perWeek,
  sharePct,
  weekSentence,
  yearPhases,
  yearSentence,
} from './activity.ts';

function day(date: string, o: Partial<HistoryDay> = {}): HistoryDay {
  return {
    date,
    isToday: false,
    dayTypeName: 'Normal',
    isTraining: false,
    targets: { kcal: 2500, protein: 150, carbs: 300, sugar: 50 },
    eaten: { kcal: 2400, protein: 150, carbs: 300, fat: 80, sugar: 40 },
    entryCount: 3,
    statsExcluded: false,
    processing: { kcal: 0, nova4: 0 } as never,
    ...o,
  };
}

describe('activitySummary (D-225)', () => {
  it('counts training days, rest days and Gönnertage separately', () => {
    const s = activitySummary([
      day('2026-12-01', { isTraining: true }),
      day('2026-12-02'),
      day('2026-12-03', { flexDay: true }),
      day('2026-12-04', { statsExcluded: true }),
      day('2026-12-05', { isToday: true, isTraining: true }),
      day('2026-12-06', { entryCount: 0 }),
    ]);
    expect(s).toEqual({ active: 1, rest: 1, flex: 1, tracked: 3, notCounted: 2 });
  });

  it('counts calendar days up to yesterday and the untracked rest (12.26)', () => {
    const dates = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];
    expect(calendarSummary(dates, '2026-12-04', 2, '2026-12-01')).toEqual({
      calendar: 3,
      tracked: 2,
      untracked: 1,
    });
    // A finished period counts all its days.
    expect(calendarSummary(dates, '2027-01-01', 5, '2026-12-01')).toEqual({
      calendar: 5,
      tracked: 5,
      untracked: 0,
    });
  });

  it('counts calendar days only from the account start on (17.3)', () => {
    const dates = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];
    expect(calendarSummary(dates, '2027-01-01', 2, '2026-12-04')).toEqual({
      calendar: 2,
      tracked: 2,
      untracked: 0,
    });
    // A period before the account existed has no calendar days.
    expect(calendarSummary(dates, '2027-01-01', 0, null)).toEqual({ calendar: 0, tracked: 0, untracked: 0 });
  });

  it('shares and averages use the tracked days as base', () => {
    expect(sharePct(151, 320)).toBe(47);
    expect(perWeek(151, 320)).toBeCloseTo(3.3, 1);
    expect(perWeek(0, 0)).toBeNull();
  });

  it('groups activity days per ISO week', () => {
    const weeks = activeByWeek([
      day('2026-11-30', { isTraining: true }),
      day('2026-12-01', { isTraining: true }),
      day('2026-12-07', { isTraining: true }),
    ]);
    expect(weeks.map((w) => w.active)).toEqual([2, 1]);
    expect(weeks.map((w) => w.tracked)).toEqual([2, 1]);
  });

  it('keeps an ISO week together across the turn of the year', () => {
    // 2026-12-31 (Thu) and 2027-01-03 (Sun) both belong to ISO week 53 of 2026.
    const weeks = activeByWeek([
      day('2026-12-31', { isTraining: true }),
      day('2027-01-03', { isTraining: true }),
      day('2027-01-04', { isTraining: true }),
    ]);
    expect(weeks.map((w) => [w.label, w.active])).toEqual([
      ['53', 2],
      ['01', 1],
    ]);
  });

  it('writes the week sentence by the rules, and nothing without tracked days', () => {
    expect(weekSentence({ active: 6, rest: 1, flex: 0, tracked: 7, notCounted: 0 })).toMatch(
      /Sehr viel Belastung/,
    );
    expect(weekSentence({ active: 5, rest: 0, flex: 0, tracked: 5, notCounted: 0 })).toMatch(
      /Keine Ruhetage/,
    );
    expect(weekSentence({ active: 0, rest: 0, flex: 0, tracked: 0, notCounted: 7 })).toBeNull();
  });

  it('writes the month sentence: previous month, busiest and quietest week, else the average (D-225)', () => {
    const s = { active: 14, rest: 14, flex: 2, tracked: 28, notCounted: 2 };
    const weeks = [
      { label: '44', active: 1, tracked: 2 },
      { label: '45', active: 2, tracked: 7 },
      { label: '46', active: 5, tracked: 7 },
      { label: '48', active: 2, tracked: 7 },
    ];
    expect(monthSentence(s, weeks, { diff: 3, prevName: 'Oktober', running: false })).toBe(
      '3 Aktivitätstage mehr als im Oktober. Am meisten war in KW 46 los (5 Tage), in KW 45 nur 2.',
    );
    expect(monthSentence(s, [], { diff: -2, prevName: 'November', running: true })).toBe(
      'Bisher 2 Aktivitätstage weniger als im November zur gleichen Zeit.',
    );
    expect(monthSentence(s, [], null)).toBe('Im Schnitt 3,5 Aktivitätstage pro Woche, aktiv.');
    // A difference of one day between the weeks is not worth a sentence.
    const close = [
      { label: '49', active: 2, tracked: 6 },
      { label: '50', active: 3, tracked: 4 },
    ];
    expect(monthSentence(s, close, null)).toBe('Im Schnitt 3,5 Aktivitätstage pro Woche, aktiv.');
    expect(monthSentence({ ...s, active: 0, rest: 0, flex: 0, tracked: 0 }, [], null)).toBeNull();
  });

  it('compares a month with the previous one from 2 days on, a running month up to the same day', () => {
    const train = (date: string) => day(date, { isTraining: true });
    const nov = [train('2026-11-02'), train('2026-11-04'), train('2026-11-06'), train('2026-11-20')];
    const dec = [train('2026-12-01'), day('2026-12-02'), { ...day('2026-12-08'), isToday: true }];
    // Running December (today the 8th): November up to the 7th has 3 activity days, December 1.
    expect(compareMonths(dec, nov, '2026-12', '2026-12-08')).toEqual({
      diff: -2,
      prevName: 'November',
      running: true,
    });
    // Finished month: the whole previous month; a difference of 1 is not mentioned.
    expect(compareMonths(nov.slice(0, 3), nov, '2026-12', '2027-01-05')).toBeNull();
    expect(compareMonths(nov, [], '2026-12', '2027-01-05')).toBeNull();
    expect(previousMonth('2026-01')).toBe('2025-12');
  });

  it('finds active and quiet phases of at least two months in a row (D-225)', () => {
    // Year average 3,0 per week (12 of 28 days → 3,0; 20 → 5,0; 4 → 1,0).
    const m = (month: string, active: number, tracked = 28) => ({ month, active, tracked });
    const series = [
      m('2026-01', 12),
      m('2026-02', 4),
      m('2026-03', 4),
      m('2026-04', 12),
      m('2026-09', 20),
      m('2026-10', 20),
      m('2026-11', 20),
      m('2026-12', 2, 5),
    ];
    const p = yearPhases(series);
    expect(p?.active).toMatchObject({ from: '2026-09', to: '2026-11' });
    expect(p?.quiet).toMatchObject({ from: '2026-02', to: '2026-03' });
    expect(yearSentence(series)).toBe(
      'Aktivste Phase: September bis November mit Ø 5,0 Tagen pro Woche. Ruhigste Phase: Februar bis März mit Ø 1,0.',
    );
    // One strong month alone is no phase; a gap in tracking breaks a phase.
    expect(yearPhases([m('2026-01', 12), m('2026-02', 20), m('2026-03', 12)])?.active).toBeNull();
    expect(
      yearPhases([m('2026-05', 20), m('2026-06', 4, 3), m('2026-07', 20), m('2026-08', 8)])?.active,
    ).toBeNull();
    expect(yearSentence([m('2026-01', 12), m('2026-02', 12)])).toBe(
      'Gleichmäßig übers Jahr, ohne längere aktive oder ruhige Phase. Im Schnitt 3,0 Aktivitätstage pro Woche, ausgewogen.',
    );
    expect(yearSentence([m('2026-09', 12)])).toBeNull();
  });

  it('uses singular and waits for 5 tracked days before the missing rest day hint (D-229)', () => {
    const base = { flex: 0, notCounted: 0 };
    // Below 5 tracked days only the counts, no level (D-250).
    expect(weekSentence({ ...base, active: 1, rest: 1, tracked: 2 })).toBe(
      'Bisher 1 Aktivitätstag und 1 Ruhetag.',
    );
    expect(weekSentence({ ...base, active: 1, rest: 0, tracked: 1 })).toBe(
      'Bisher 1 Aktivitätstag und 0 Ruhetage.',
    );
    expect(weekSentence({ ...base, active: 5, rest: 0, tracked: 5 })).toContain('Keine Ruhetage');
  });

  it('grades the week by its activity days from 5 tracked days on (D-250)', () => {
    const base = { flex: 0, notCounted: 0 };
    expect(weekSentence({ ...base, active: 5, rest: 2, tracked: 7 })).toMatch(
      /^Hohe Belastung mit 5 Aktivitätstage/,
    );
    expect(weekSentence({ ...base, active: 3, rest: 4, tracked: 7 })).toBe(
      '3 Aktivitätstage und 4 Ruhetage. Ausgewogen verteilt.',
    );
    expect(weekSentence({ ...base, active: 1, rest: 5, tracked: 6 })).toMatch(
      /^Ruhige Woche mit 1 Aktivitätstag/,
    );
    expect(weekSentence({ ...base, active: 0, rest: 5, tracked: 5 })).toBe(
      'Ruhige Woche ohne Training, 5 Ruhetage.',
    );
  });

  it('points to a rest day after 4 training days in a row (D-250)', () => {
    const days = [
      day('2026-12-07', { isTraining: true }),
      day('2026-12-08', { isTraining: true }),
      day('2026-12-09', { isTraining: true }),
      day('2026-12-10', { isTraining: true }),
      day('2026-12-11'),
    ];
    expect(longestStreak(days)).toBe(4);
    expect(weekSentence(activitySummary(days), days)).toBe(
      '4 Trainingstage am Stück. Plan danach einen Ruhetag ein, damit dein Körper sich erholt.',
    );
    // A Gönnertag breaks the streak.
    const broken = days.map((d) => (d.date === '2026-12-09' ? { ...d, flexDay: true } : d));
    expect(longestStreak(broken)).toBe(2);
    expect(monthSentence(activitySummary(days), [], null, days)).toContain(
      'Längste Serie: 4 Trainingstage am Stück.',
    );
  });
});
