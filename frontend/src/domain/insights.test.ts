import type { HistoryDay } from './history.ts';
import { ZERO_PROCESSING } from './processing.ts';
import { buildInsights, restingEnergy, type InsightSettings } from './insights.ts';

const settings: InsightSettings = {
  tolerancePct: 5,
  dayBoundaryMin: 120,
  checkpoint: { offsetMin: 120, pct: 70, earliestMin: 360 },
  restDayCarbs: 200,
  bodyWeightKg: null,
  heightCm: null,
  birthYear: null,
  sex: null,
};
const withWeight: InsightSettings = { ...settings, bodyWeightKg: 77 };

interface DayOpts {
  kcal?: number;
  protein?: number;
  carbs?: number;
  sugar?: number;
  fat?: number;
  /** Carbs eaten before the 18:00 checkpoint (training days). */
  carbsBefore?: number;
  targetKcal?: number;
}

/** Training day: Basketball 20:00, moderate load (300 g carbs vs. 200 on rest days → 5–7 g/kg). */
function training(date: string, o: DayOpts = {}): HistoryDay {
  const carbs = o.carbs ?? 420;
  return {
    date,
    isToday: false,
    dayTypeName: 'Normal · Basketball',
    isTraining: true,
    trainingStart: 20 * 60,
    durationMin: 90,
    targets: { kcal: o.targetKcal ?? 2900, protein: 150, carbs: 300, sugar: 50 },
    eaten: { kcal: o.kcal ?? 2900, protein: o.protein ?? 150, carbs, fat: o.fat ?? 80, sugar: o.sugar ?? 40 },
    entryCount: 4,
    statsExcluded: false,
    processing: { ...ZERO_PROCESSING },
    meals: [
      { timeMin: 12 * 60, kcal: 1500, protein: 80, carbs: o.carbsBefore ?? 250 },
      { timeMin: 21 * 60, kcal: 1400, protein: 70, carbs: carbs - (o.carbsBefore ?? 250) },
    ],
  };
}

function rest(date: string, o: DayOpts = {}): HistoryDay {
  return {
    date,
    isToday: false,
    dayTypeName: 'Ruhetag',
    isTraining: false,
    trainingStart: null,
    durationMin: null,
    targets: { kcal: o.targetKcal ?? 2200, protein: 150, carbs: 200, sugar: 50 },
    eaten: {
      kcal: o.kcal ?? 2200,
      protein: o.protein ?? 150,
      carbs: o.carbs ?? 300,
      fat: o.fat ?? 65,
      sugar: o.sugar ?? 30,
    },
    entryCount: 3,
    statsExcluded: false,
    processing: { ...ZERO_PROCESSING },
    meals: [],
  };
}

const goodWeek = (): HistoryDay[] => [
  training('2026-10-12'),
  rest('2026-10-13'),
  training('2026-10-14'),
  rest('2026-10-15'),
  training('2026-10-16'),
];
const row = (r: ReturnType<typeof buildInsights>, key: string) => r?.rows.find((x) => x.key === key);

describe('buildInsights', () => {
  it('leaves Gönnertage out of the rated rows (D-216)', () => {
    const base = buildInsights(goodWeek(), settings, 'week', 2026);
    const withFlex = buildInsights(
      [...goodWeek(), { ...rest('2026-10-17', { kcal: 4200, sugar: 220, fat: 190 }), flexDay: true }],
      settings,
      'week',
      2026,
    );
    expect(row(withFlex, 'sugar')?.value).toBe(row(base, 'sugar')?.value);
    expect(row(withFlex, 'fat')?.value).toBe(row(base, 'fat')?.value);
    expect(row(withFlex, 'kcal')?.value).toBe(row(base, 'kcal')?.value);
  });

  it('needs three rated days; Gönnertage do not fill them up (D-216)', () => {
    const flex = (date: string) => ({ ...rest(date), flexDay: true });
    expect(
      buildInsights([rest('2026-10-12'), rest('2026-10-13'), flex('2026-10-14')], settings, 'week', 2026),
    ).toBeNull();
  });

  it('needs at least three counted days', () => {
    expect(buildInsights([training('2026-10-12'), rest('2026-10-13')], withWeight, 'week', 2026)).toBeNull();
    expect(
      buildInsights(
        [...goodWeek().slice(0, 2), { ...rest('2026-10-14'), isToday: true }],
        withWeight,
        'week',
        2026,
      ),
    ).toBeNull();
  });

  it('says "Rundum gut versorgt" when every value is in range', () => {
    const r = buildInsights(goodWeek(), withWeight, 'week', 2026);
    expect(r?.focus.headline).toBe('Rundum gut versorgt.');
    expect(r?.rows.map((x) => [x.key, x.tone])).toEqual([
      ['preworkout', 'ok'],
      ['carbs', 'ok'],
      ['sugar', 'ok'],
      ['fat', 'ok'],
      ['protein', 'ok'],
      ['kcal', 'ok'],
    ]);
    expect(row(r, 'preworkout')?.value).toBe('3 von 3 Tagen');
    expect(row(r, 'carbs')?.value).toBe('Ø 372 g · 5,5 g/kg');
    expect(row(r, 'protein')?.value).toBe('Ø 150 g · 1,9 g/kg');
  });

  it('puts a missed pre-workout target first and explains it', () => {
    const week = [
      training('2026-10-12', { carbsBefore: 100 }),
      rest('2026-10-13'),
      training('2026-10-14', { carbsBefore: 100 }),
      training('2026-10-16'),
    ];
    const r = buildInsights(week, withWeight, 'week', 2026);
    expect(r?.focus.headline).toBe('Vor dem Training fehlen dir Kohlenhydrate.');
    expect(r?.focus.key).toBe('preworkout');
    expect(r?.focus.sentences[0]).toContain('An 2 von 3 Trainingstagen');
    const pre = row(r, 'preworkout');
    expect(pre?.tone).toBe('low');
    expect(pre?.value).toBe('1 von 3 Tagen');
    expect(pre?.tip).toContain('1–4 g Kohlenhydrate pro kg');
  });

  it('rates carbs per kg against the training load and flags low days', () => {
    const week = [
      training('2026-10-12', { carbs: 330 }),
      rest('2026-10-13'),
      training('2026-10-14', { carbs: 330 }),
    ];
    const carbs = row(buildInsights(week, withWeight, 'week', 2026), 'carbs');
    expect(carbs?.tone).toBe('low');
    expect(carbs?.verdict).toBe('knapp');
    expect(carbs?.scale).toMatchObject({ bandMin: 5, bandMax: 7 });
    expect(carbs?.meaning).toContain('An Trainingstagen 4,3 g pro kg, empfohlen sind 5–7 g/kg');
    expect(carbs?.meaning).toContain('An Ruhetagen 3,9 g/kg');
  });

  it('rates sugar and fat as share of the calories', () => {
    const sweet = goodWeek().map((d) => ({
      ...d,
      eaten: { ...d.eaten, sugar: (d.eaten.kcal * 0.12) / 4, fat: (d.eaten.kcal * 0.4) / 9 },
    }));
    const r = buildInsights(sweet, withWeight, 'week', 2026);
    expect(row(r, 'sugar')).toMatchObject({ tone: 'high', verdict: 'etwas viel' });
    expect(row(r, 'sugar')?.value).toContain('12 %');
    expect(row(r, 'fat')).toMatchObject({ tone: 'high', verdict: 'viel' });
    expect(r?.focus.sentences.some((x) => x.includes('höchstens 10 % freier Zucker'))).toBe(true);
  });

  it('treats generous protein as fine, low protein as a problem', () => {
    const lots = goodWeek().map((d) => ({ ...d, eaten: { ...d.eaten, protein: 180 } }));
    expect(row(buildInsights(lots, withWeight, 'week', 2026), 'protein')).toMatchObject({
      tone: 'ok',
      verdict: 'reichlich',
    });
    const little = goodWeek().map((d) => ({ ...d, eaten: { ...d.eaten, protein: 80 } }));
    const r = buildInsights(little, withWeight, 'week', 2026);
    expect(row(r, 'protein')).toMatchObject({ tone: 'low', verdict: 'zu wenig' });
    expect(r?.focus.sentences.some((x) => x.includes('20–40 g Protein'))).toBe(true);
  });

  it('notices calories landing on the wrong days', () => {
    const week = [
      training('2026-10-12', { kcal: 2600 }),
      rest('2026-10-13', { kcal: 2420 }),
      training('2026-10-14', { kcal: 2600 }),
      rest('2026-10-15', { kcal: 2420 }),
    ];
    const r = buildInsights(week, withWeight, 'week', 2026);
    expect(
      r?.focus.sentences.some((x) =>
        x.includes('An Trainingstagen lagst du im Schnitt 10 % unter Soll, an Ruhetagen 10 % darüber'),
      ),
    ).toBe(true);
  });

  it('names single days in the week when only they stand out', () => {
    const week = [
      training('2026-10-12'),
      rest('2026-10-13', { kcal: 2400 }),
      training('2026-10-15', { kcal: 2600 }),
      rest('2026-10-18'),
      training('2026-10-17'),
    ];
    const r = buildInsights(week, withWeight, 'week', 2026);
    expect(
      r?.focus.sentences.some((x) =>
        x.startsWith('Am Trainingstag Do lagst du 10 % unter Soll, am Ruhetag Di 9 % darüber'),
      ),
    ).toBe(true);
  });

  it('turns a deficit into percent of body weight per week', () => {
    const week = goodWeek().map((d) => ({ ...d, eaten: { ...d.eaten, kcal: d.targets.kcal - 300 } }));
    const r = buildInsights(week, withWeight, 'week', 2026);
    // 300 kcal × 7 / 7700 / 77 kg ≈ 0,35 % per week
    expect(r?.focus.sentences.some((x) => x.includes('etwa 0,4 % deines Körpergewichts pro Woche'))).toBe(
      true,
    );
    const big = goodWeek().map((d) => ({ ...d, eaten: { ...d.eaten, kcal: d.targets.kcal - 1000 } }));
    expect(
      buildInsights(big, withWeight, 'week', 2026)?.focus.sentences.some((x) =>
        x.includes('mehr als die empfohlenen 0,5–1 %'),
      ),
    ).toBe(true);
  });

  it('warns first when the intake is below the resting energy expenditure', () => {
    const body: InsightSettings = { ...withWeight, heightCm: 184, birthYear: 1990, sex: 'male' };
    expect(restingEnergy(body, 2026)).toBe(1745);
    const low = goodWeek().map((d) => ({ ...d, eaten: { ...d.eaten, kcal: 1600 } }));
    const r = buildInsights(low, body, 'week', 2026);
    expect(r?.focus.headline).toBe('Du isst weniger als dein Grundumsatz.');
    expect(r?.focus.sentences[0]).toContain('geschätzter Grundumsatz von 1.745 kcal');
    // No reassuring deficit-rate sentence next to the warning.
    expect(r?.focus.sentences.some((x) => x.includes('Muskeln gut erhalten'))).toBe(false);
    expect(restingEnergy({ ...body, sex: null }, 2026)).toBeNull();
  });

  it('falls back to the targets without body weight', () => {
    const r = buildInsights(goodWeek(), settings, 'week', 2026);
    expect(row(r, 'carbs')).toMatchObject({ verdict: 'über Soll', value: 'Ø 372 g' });
    expect(row(r, 'protein')).toMatchObject({ tone: 'ok', verdict: 'im Soll' });
    expect(row(r, 'protein')?.meaning).toBe('Dein Protein-Soll hast du an 5 von 5 Tagen erreicht.');
  });

  it('adds the yearly balance in kg in the year view', () => {
    const year = Array.from({ length: 12 }, (_, i) => training(`2026-03-${String(i + 10).padStart(2, '0')}`));
    const r = buildInsights(year, withWeight, 'year', 2026);
    expect(r?.focus.headline).toBe('Über das ganze Jahr gut versorgt.');
    expect(r?.focus.sentences.at(-1)).toBe(
      'Rechnerisch entspricht deine Jahresbilanz etwa 0,0 kg mehr, also praktisch gehalten.',
    );
  });
});
