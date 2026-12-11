import {
  byMonth,
  periodAverages,
  type PeriodSummary,
  formatWeekRange,
  tableDayTypeName,
  classifyBalance,
  dateRange,
  dayStatus,
  isoWeek,
  kcalRange,
  monthEnd,
  shiftMonth,
  summarize,
  weekStart,
  type HistoryDay,
} from './history.ts';

const day = (date: string, kcal: number, protein: number, over: Partial<HistoryDay> = {}): HistoryDay => ({
  date,
  isToday: false,
  dayTypeName: 'Ruhetag',
  isTraining: false,
  targets: { kcal: 2000, protein: 150, carbs: 200, sugar: 50 },
  eaten: { kcal, protein, carbs: 0, fat: 0, sugar: 0 },
  entryCount: kcal > 0 ? 3 : 0,
  statsExcluded: false,
  processing: { min: 0, proc: 0, upf: 0, sport: 0 },
  ...over,
});

describe('history (6.1)', () => {
  it('leaves excluded days out of status, sums and averages (D-180)', () => {
    const excluded = day('2026-10-18', 4000, 60, { statsExcluded: true });
    expect(dayStatus(excluded, 5)).toBe('excluded');
    // Goal "aufbauen" (12.29): under target with protein reached is a Primed-Tag, without protein "zu wenig".
    expect(dayStatus(day('2026-10-16', 1500, 150), 5, true)).toBe('primed');
    expect(dayStatus(day('2026-10-16', 1500, 100), 5, true)).toBe('low');
    expect(dayStatus(day('2026-10-16', 2500, 150), 5, true)).toBe('high');
    expect(dayStatus(day('2026-10-17', 0, 0, { statsExcluded: true }), 5)).toBe('excluded');
    expect(dayStatus(day('2026-10-20', 900, 50, { isToday: true, statsExcluded: true }), 5)).toBe('running');

    const s = summarize([day('2026-10-19', 2000, 150), excluded], 5);
    expect(s.days).toBe(1);
    expect(s.eaten.kcal).toBe(2000);
    expect(s.balanceKcal).toBe(0);
    expect(s.avgProtein).toBe(150);
    expect(s.high).toBe(0);
    expect(summarize([excluded], 5).deviationPct).toBeNull();
  });

  it('rates days: running today, "/" without entries, otherwise kcal vs. target', () => {
    expect(dayStatus(day('2026-10-20', 1200, 90, { isToday: true }), 5)).toBe('running');
    expect(dayStatus(day('2026-10-19', 0, 0), 5)).toBe('excluded');
    expect(dayStatus(day('2026-10-18', 2100, 100), 5)).toBe('ok');
    expect(dayStatus(day('2026-10-18', 2100, 150), 5)).toBe('primed');
    expect(dayStatus(day('2026-10-18', 2101, 150), 5)).toBe('high');
    expect(dayStatus(day('2026-10-18', 1899, 100), 5)).toBe('ok');
    expect(dayStatus(day('2026-10-18', 1899, 100), 5, true)).toBe('low');
    expect(dayStatus(day('2026-10-18', 2150, 150), 10)).toBe('primed');
  });

  it('classifies balances (D-044)', () => {
    expect(classifyBalance(-5, 5)).toBe('im Soll');
    expect(classifyBalance(5, 5)).toBe('im Soll');
    expect(classifyBalance(-5.1, 5)).toBe('leicht unter Soll');
    expect(classifyBalance(-15, 5)).toBe('leicht unter Soll');
    expect(classifyBalance(-15.1, 5)).toBe('unter Soll');
    expect(classifyBalance(10, 5)).toBe('leicht über Soll');
    expect(classifyBalance(10.1, 5)).toBe('über Soll');
    expect(classifyBalance(8, 10)).toBe('im Soll');
  });

  it('summarizes only finished days with entries', () => {
    const s = summarize(
      [
        day('2026-10-14', 1800, 140), // ok: deficit counts as passt
        day('2026-10-15', 2000, 160), // ok
        day('2026-10-16', 0, 0), // empty → ignored
        day('2026-10-17', 2300, 120), // high
        day('2026-10-18', 900, 50, { isToday: true }), // running → ignored
      ],
      5,
    );
    expect(s.days).toBe(3);
    expect(s.eaten.kcal).toBe(6100);
    expect(s.targets.kcal).toBe(6000);
    expect(s.balanceKcal).toBe(100);
    expect(s.deviationPct).toBeCloseTo(1.667, 2);
    expect(s.label).toBe('im Soll');
    expect(s.avgProtein).toBe(140);
    expect([s.ok, s.low, s.high]).toEqual([2, 0, 1]);
    expect(s.excludedDays).toBe(1); // finished without entries counts as not counted (D-228)
  });

  it('has no balance without counted days', () => {
    const s = summarize([day('2026-10-16', 0, 0)], 5);
    expect(s).toMatchObject({ days: 0, deviationPct: null, label: null, avgProtein: null });
  });

  it('gives the kcal range of a target', () => {
    expect(kcalRange(2000, 5)).toEqual([1900, 2100]);
  });

  it('computes ISO weeks and calendar ranges', () => {
    expect(isoWeek('2026-10-20')).toEqual({ year: 2026, week: 43 });
    expect(isoWeek('2027-01-01')).toEqual({ year: 2026, week: 53 });
    expect(isoWeek('2024-12-30')).toEqual({ year: 2025, week: 1 });
    expect(weekStart('2026-10-25')).toBe('2026-10-19');
    expect(weekStart('2026-10-19')).toBe('2026-10-19');
    expect(monthEnd('2026-02-10')).toBe('2026-02-28');
    expect(monthEnd('2028-02-10')).toBe('2028-02-29');
    expect(shiftMonth('2026-01-31', -1)).toBe('2025-12-01');
    expect(dateRange('2026-03-28', '2026-03-31')).toEqual([
      '2026-03-28',
      '2026-03-29',
      '2026-03-30',
      '2026-03-31',
    ]);
    expect([...byMonth([day('2026-09-30', 1, 1), day('2026-10-01', 1, 1)]).keys()]).toEqual([
      '2026-09',
      '2026-10',
    ]);
  });

  it('formats week ranges and short day type names', () => {
    expect(formatWeekRange('2026-10-12', '2026-10-18')).toBe('12.–18. Oktober');
    expect(formatWeekRange('2026-09-28', '2026-10-04')).toBe('28. September – 4. Oktober');
    expect(formatWeekRange('2026-12-28', '2027-01-03')).toBe('28. Dezember 2026 – 3. Januar');
    expect(tableDayTypeName('Normal · Basketball')).toBe('Basket.');
    expect(tableDayTypeName('Yoga')).toBe('Yoga');
    expect(tableDayTypeName('Kraft · Oberkörper')).toBe('Oberkö.');
  });
});

describe('periodAverages', () => {
  const base: PeriodSummary = {
    days: 2,
    eaten: { kcal: 4000, protein: 300, carbs: 500, fat: 140, sugar: 80 },
    targets: { kcal: 4200, protein: 300, carbs: 520, sugar: 100 },
    balanceKcal: -200,
    deviationPct: -4.8,
    label: 'im Soll',
    avgProtein: 150,
    primed: 0,
    ok: 2,
    low: 0,
    high: 0,
    rated: {
      days: 2,
      eaten: { kcal: 4000, protein: 300, carbs: 500, fat: 140, sugar: 80 },
      targets: { kcal: 4200, protein: 300, carbs: 520, sugar: 100 },
    },
    flex: { days: 0, overKcal: 0 },
    excludedDays: 0,
  };

  it('divides sums by the rated days', () => {
    expect(periodAverages(base)).toEqual({
      eaten: { kcal: 2000, protein: 150, carbs: 250, fat: 70, sugar: 40 },
      targets: { kcal: 2100, protein: 150, carbs: 260, sugar: 50 },
    });
  });

  it('is null without counted days', () => {
    expect(periodAverages({ ...base, rated: { ...base.rated, days: 0 } })).toBeNull();
  });

  it('leaves Gönnertage out of the averages (D-216)', () => {
    const withFlex = summarize(
      [
        day('2026-10-17', 2000, 150, { targets: { kcal: 2000, protein: 150, carbs: 200, sugar: 50 } }),
        day('2026-10-18', 3000, 90, {
          flexDay: true,
          targets: { kcal: 2000, protein: 150, carbs: 200, sugar: 50 },
        }),
      ],
      5,
    );
    expect(withFlex.balanceKcal).toBe(1000);
    expect(withFlex.rated.days).toBe(1);
    expect(periodAverages(withFlex)?.eaten.protein).toBe(150);
    expect(withFlex.flex).toEqual({ days: 1, overKcal: 1000 });
  });
});

describe('Gönnertage in ratings (D-216)', () => {
  it('shows a Gönnertag with its own status and never as ok/low/high', () => {
    const flex = day('2026-10-18', 3000, 90, { flexDay: true });
    expect(dayStatus(flex, 5)).toBe('flex');
    const s = summarize([flex], 5);
    expect(s.ok + s.low + s.high).toBe(0);
    expect(s.rated.days).toBe(0);
    expect(s.days).toBe(1);
  });

  it('keeps a Gönnertag in the balance', () => {
    const s = summarize([day('2026-10-17', 1500, 150), day('2026-10-18', 3000, 90, { flexDay: true })], 5);
    expect(s.balanceKcal).toBe(4500 - 4000);
  });
});
