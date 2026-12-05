import { describe, expect, it } from 'vitest';
import type { HistoryDay } from './history.ts';
import {
  activitySummary,
  activeByWeek,
  monthSentence,
  perWeek,
  sharePct,
  weekSentence,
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
  });

  it('writes the week sentence by the rules, and nothing without tracked days', () => {
    expect(weekSentence({ active: 6, rest: 1, flex: 0, tracked: 7, notCounted: 0 })).toMatch(
      /Viel Belastung/,
    );
    expect(weekSentence({ active: 5, rest: 0, flex: 0, tracked: 5, notCounted: 0 })).toMatch(
      /Keine Ruhetage/,
    );
    expect(weekSentence({ active: 0, rest: 0, flex: 0, tracked: 0, notCounted: 7 })).toBeNull();
  });

  it('writes the month sentence and the year phases', () => {
    expect(monthSentence({ active: 14, rest: 14, flex: 2, tracked: 28, notCounted: 2 })).toBe(
      'Im Schnitt 3,5 Aktivitätstage pro Woche.',
    );
    expect(
      yearSentence([
        { month: '2026-09', active: 12, tracked: 28 },
        { month: '2026-10', active: 4, tracked: 28 },
      ]),
    ).toBe('Aktivste Phase: September mit Ø 3,0 pro Woche. Ruhigste: Oktober.');
    expect(yearSentence([{ month: '2026-09', active: 12, tracked: 28 }])).toBeNull();
  });

  it('uses singular and waits for 5 tracked days before the missing rest day hint (D-229)', () => {
    const base = { flex: 0, notCounted: 0 };
    expect(weekSentence({ ...base, active: 1, rest: 1, tracked: 2 })).toBe(
      '1 Aktivitätstag und 1 Ruhetag. Gut verteilt.',
    );
    expect(weekSentence({ ...base, active: 1, rest: 0, tracked: 1 })).toBe(
      '1 Aktivitätstag und 0 Ruhetage. Gut verteilt.',
    );
    expect(weekSentence({ ...base, active: 5, rest: 0, tracked: 5 })).toContain('Keine Ruhetage');
  });
});
