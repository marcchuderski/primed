import type { HistoryDay } from './history.ts';
import {
  classifyProcessing,
  PROCESSING_HINTS,
  processingHint,
  summarizeProcessing,
  topUpfSources,
  type Processing,
} from './processing.ts';

const day = (
  date: string,
  kcal: number,
  processing: Processing,
  over: Partial<HistoryDay> = {},
): HistoryDay => ({
  date,
  isToday: false,
  dayTypeName: 'Ruhetag',
  isTraining: false,
  targets: { kcal: 2000, protein: 150, carbs: 200, sugar: 50 },
  eaten: { kcal, protein: 0, carbs: 0, fat: 0, sugar: 0 },
  entryCount: 3,
  statsExcluded: false,
  processing,
  ...over,
});

describe('processing (D-190)', () => {
  it('classifies the ultra-processed share: < 20 low, < 40 medium, else high', () => {
    expect(classifyProcessing(19)).toBe('low');
    expect(classifyProcessing(20)).toBe('medium');
    expect(classifyProcessing(39)).toBe('medium');
    expect(classifyProcessing(40)).toBe('high');
  });

  it('sums counted days only, without supplements and unknown kcal', () => {
    const summary = summarizeProcessing([
      day('2026-10-19', 2000, { min: 1000, proc: 300, upf: 500, sport: 200 }),
      day('2026-10-20', 2000, { min: 0, proc: 0, upf: 2000, sport: 0 }, { isToday: true }),
      day('2026-10-18', 2000, { min: 0, proc: 0, upf: 2000, sport: 0 }, { statsExcluded: true }),
    ]);
    expect(summary).toEqual({
      totalKcal: 2000,
      ratedKcal: 1800,
      sportKcal: 200,
      minPct: 56,
      procPct: 17,
      upfPct: 28,
      coveragePct: 100,
      level: 'medium',
    });
  });

  it('reports the coverage of known kcal and is null without data', () => {
    const summary = summarizeProcessing([day('2026-10-19', 2000, { min: 600, proc: 0, upf: 0, sport: 0 })]);
    expect(summary?.coveragePct).toBe(30);
    expect(summary?.level).toBe('low');
    expect(
      summarizeProcessing([day('2026-10-19', 2000, { min: 0, proc: 0, upf: 0, sport: 300 })]),
    ).toBeNull();
  });

  it('picks a stable hint per period and fills in the shares', () => {
    const summary = summarizeProcessing([day('2026-10-19', 1000, { min: 500, proc: 0, upf: 500, sport: 0 })]);
    if (summary === null) {
      throw new Error('summary expected');
    }
    const hint = processingHint(summary, '2026-10-19');
    expect(hint).toBe(processingHint(summary, '2026-10-19'));
    expect(hint).toContain('50 %');
    expect(hint).not.toMatch(/\{(upf|min)\}/);
    const all = new Set(
      ['2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02'].map((k) => processingHint(summary, k)),
    );
    expect(all.size).toBeGreaterThan(1);
  });

  it('has at least three hints per level', () => {
    for (const hints of Object.values(PROCESSING_HINTS)) {
      expect(hints.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('names the largest NOVA-4 sources of counted days with their share of the rated kcal (14.3)', () => {
    const p = { min: 500, proc: 0, upf: 500, sport: 0 };
    const sources = topUpfSources([
      day('2026-10-19', 1000, p, {
        upfSources: [
          { name: 'Pommes', kcal: 300 },
          { name: 'Toast', kcal: 200 },
        ],
      }),
      day('2026-10-20', 1000, p, {
        upfSources: [
          { name: 'Toast', kcal: 200 },
          { name: 'Riegel', kcal: 200 },
          { name: 'Flips', kcal: 100 },
        ],
      }),
      // Not counted: excluded day.
      day('2026-10-18', 1000, p, { statsExcluded: true, upfSources: [{ name: 'Pizza', kcal: 900 }] }),
    ]);
    // Rated kcal: 2000; Toast 400 = 20 %, Pommes 300 = 15 %, Riegel 200 = 10 %.
    expect(sources).toEqual([
      { name: 'Toast', kcal: 400, pct: 20 },
      { name: 'Pommes', kcal: 300, pct: 15 },
      { name: 'Riegel', kcal: 200, pct: 10 },
    ]);
    expect(topUpfSources([day('2026-10-19', 1000, { min: 0, proc: 0, upf: 0, sport: 0 })])).toEqual([]);
  });
});
