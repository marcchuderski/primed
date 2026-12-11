import type { HistoryDay } from './history.ts';
import { ZERO_PROCESSING } from './processing.ts';
import {
  buildInsights,
  focusPending,
  processingRow,
  restingEnergy,
  type InsightSettings,
} from './insights.ts';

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
/** Complete body data for the energy balance (D-218): the user's own values. */
const energySettings: InsightSettings = {
  ...withWeight,
  heightCm: 170,
  birthYear: 1995,
  sex: 'male',
  activityLevel: 'sitting',
  goalWeightKg: null,
  weighings: [],
};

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

  it('gives a week without findings a verdict (D-249)', () => {
    const r = buildInsights(goodWeek(), withWeight, 'week', 2026);
    expect(r?.focus.headline).toBe('Ausgezeichnete Woche: 5 von 5 Tagen Primed.');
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
    // The sentence says when, the row says how often (no doubles, D-249).
    expect(r?.focus.sentences[0]).toContain('Vor dem Training fehlten die Kohlenhydrate am Mo und Mi.');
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
    expect(r?.focus.sentences.some((x) => x.startsWith('Beim Zucker'))).toBe(true);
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
    // Where protein was missed, not the row's own sentence (D-249).
    expect(r?.focus.sentences.some((x) => x.startsWith('Beim Protein'))).toBe(true);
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

  it('adds the energy balance row against the estimated expenditure (D-218)', () => {
    const r = buildInsights(goodWeek(), energySettings, 'week', 2026);
    const energy = row(r, 'energy');
    expect(energy?.name).toBe('Energiebilanz');
    expect(energy?.value).toMatch(/kg rechnerisch$/);
    expect(energy?.detail).toContain('Grundumsatz');
    expect(energy?.detail).toContain('(Überwiegend sitzend)');
    // Without complete body data there is no row.
    expect(row(buildInsights(goodWeek(), withWeight, 'week', 2026), 'energy')).toBeUndefined();
  });

  it('mentions the energy balance only when it stands out (D-218)', () => {
    // A small deficit against the expenditure with a loss goal: slow, not notable.
    const quiet = buildInsights(goodWeek(), { ...energySettings, goalWeightKg: 74 }, 'week', 2026);
    expect(quiet?.focus.key).not.toBe('energy');
    // Far above the expenditure with a loss goal: wrong way, in "Das Wichtigste".
    const over = goodWeek().map((d) => ({ ...d, eaten: { ...d.eaten, kcal: 4200 } }));
    const loud = buildInsights(over, { ...energySettings, goalWeightKg: 74 }, 'week', 2026);
    expect(row(loud, 'energy')?.verdict).toBe('Zunahme statt Abnahme');
    expect(loud?.focus.key).toBe('energy');
    expect(loud?.focus.sentences[0]).toContain('Dein Ziel ist abnehmen, laut Energiebilanz');
  });

  it('notes many Gönnertage in "Das Wichtigste" (D-216)', () => {
    const week = [
      ...goodWeek(),
      { ...rest('2026-10-17'), flexDay: true },
      { ...rest('2026-10-18'), flexDay: true },
    ];
    const r = buildInsights(week, settings, 'week', 2026);
    expect(r?.focus.sentences).toContain(
      '2 von 7 Tagen waren Gönnertage. Die Bewertung zeigt nur die übrigen Tage.',
    );
  });

  it('keeps quiet about a few Gönnertage below seven tracked days (D-230)', () => {
    const week = [...goodWeek(), { ...rest('2026-10-17'), flexDay: true }];
    const r = buildInsights(week, settings, 'week', 2026);
    expect(r?.focus.sentences.some((x) => x.includes('Gönnertage'))).toBe(false);
  });

  it('holds "Das Wichtigste" of a week back below four tracked days (D-230)', () => {
    const three = goodWeek().slice(0, 3);
    expect(focusPending(three, 'week')).toBe(true);
    expect(focusPending(three, 'month')).toBe(false);
    // Today and days left out do not count; a Gönnertag does.
    expect(focusPending([...three, { ...rest('2026-10-15'), isToday: true }], 'week')).toBe(true);
    expect(focusPending([...three, { ...rest('2026-10-15'), statsExcluded: true }], 'week')).toBe(true);
    expect(focusPending([...three, { ...rest('2026-10-15'), flexDay: true }], 'week')).toBe(false);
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

  it('names the day before an intensive day with too few carbs (4.0, needs weight)', () => {
    const game = (date: string): HistoryDay => ({
      ...training(date, { carbs: 500 }),
      dayTypeName: 'Spieltag',
      targets: { kcal: 3200, protein: 150, carbs: 400, sugar: 50 },
    });
    const week = [
      training('2026-10-12'),
      rest('2026-10-13'),
      training('2026-10-14'),
      rest('2026-10-16'),
      game('2026-10-17'),
    ];
    const r = buildInsights(week, withWeight, 'week', 2026);
    expect(r?.focus.sentences).toContain(
      'Am Tag vor dem Spiel am Sa, 17.10. lagen die Kohlenhydrate unter 6 g/kg. Lade schon am Vortag auf.',
    );
    // Month and year never name a single day (D-234): one case of one is not enough for a count.
    expect(buildInsights(week, withWeight, 'month', 2026)?.focus.sentences.join(' ')).not.toContain('Vortag');
    const month = [
      ...week,
      rest('2026-10-23'),
      game('2026-10-24'),
      rest('2026-10-30', { carbs: 500 }),
      game('2026-10-31'),
    ];
    const m = buildInsights(month, withWeight, 'month', 2026);
    expect(m?.focus.sentences).toContain(
      'Vor 2 von 3 intensiven Tagen lagen die Kohlenhydrate am Vortag unter 6 g/kg. Lade schon am Vortag auf.',
    );
    // One sentence per topic: no second carbs sentence next to the eve.
    const carbSentences = m?.focus.sentences.filter((x) => x.includes('Kohlenhydrat')) ?? [];
    expect(carbSentences, carbSentences.join(' | ')).toHaveLength(1);
    expect(m?.focus.sentences.join(' ')).not.toMatch(/\d\d\.10\./);
    // Well fuelled the day before: no sentence; without weight none either.
    const fuelled = week.map((d) => (d.date === '2026-10-16' ? rest(d.date, { carbs: 500 }) : d));
    expect(buildInsights(fuelled, withWeight, 'week', 2026)?.focus.sentences.join(' ')).not.toContain(
      'Vortag',
    );
    expect(buildInsights(week, settings, 'week', 2026)?.focus.sentences.join(' ')).not.toContain('Vortag');
  });

  it('says at most three findings and one good thing in every period (D-234, D-249)', () => {
    const bad = goodWeek().map((d) => ({
      ...d,
      eaten: { ...d.eaten, protein: 80, sugar: (d.eaten.kcal * 0.12) / 4, fat: (d.eaten.kcal * 0.4) / 9 },
    }));
    for (const period of ['week', 'month', 'year'] as const) {
      const sentences = buildInsights(bad, withWeight, period, 2026)?.focus.sentences ?? [];
      expect(sentences.filter((x) => !x.startsWith('Gut lief')).length).toBeLessThanOrEqual(3);
      expect(sentences.filter((x) => x.startsWith('Gut lief')).length).toBeLessThanOrEqual(1);
    }
  });

  it('leaves out the surplus sentence when training days are under their target (4.7)', () => {
    const week = [
      training('2026-10-12', { kcal: 2600 }),
      rest('2026-10-13', { kcal: 3200 }),
      training('2026-10-14', { kcal: 2600 }),
      rest('2026-10-15', { kcal: 3200 }),
      training('2026-10-16', { kcal: 2600 }),
    ];
    const r = buildInsights(week, withWeight, 'week', 2026);
    expect(r?.focus.headline).toBe('Die Kalorien landen am falschen Tag.');
    expect(r?.focus.sentences.join(' ')).not.toContain('Wenn du gerade aufbauen willst');
  });
  /** Ten training days per month, with per-month options. */
  const month = (m: string, o: DayOpts = {}) =>
    Array.from({ length: 10 }, (_, i) => training(`2026-${m}-${String(i + 10).padStart(2, '0')}`, o));

  it('finds the turning point of the carbs on training days over the year (4.10)', () => {
    const year = [...month('01', { carbs: 300 }), ...month('02'), ...month('03')];
    const r = buildInsights(year, withWeight, 'year', 2026);
    expect(r?.focus.sentences).toContain(
      'Seit Februar liegen die Kohlenhydrate an Trainingstagen im empfohlenen Bereich, davor im Schnitt bei 3,9 g/kg.',
    );
    const down = [...month('01'), ...month('02', { carbs: 300 }), ...month('03', { carbs: 300 })];
    expect(buildInsights(down, withWeight, 'year', 2026)?.focus.sentences).toContain(
      'Seit Februar liegen die Kohlenhydrate an Trainingstagen unter dem Bereich (3,9 g/kg).',
    );
  });

  it('compares sugar or fat in summer or winter with the rest of the year (4.10)', () => {
    const year = [...month('01', { fat: 120 }), ...month('02', { fat: 120 }), ...month('03'), ...month('04')];
    expect(buildInsights(year, withWeight, 'year', 2026)?.focus.sentences).toContain(
      'Im Winter lag das Fett bei 37 % der Kalorien, im Rest des Jahres bei 25 %.',
    );
  });

  it('sums up training and rest days over the year (4.10)', () => {
    const days = (m: string) =>
      Array.from({ length: 10 }, (_, i) => {
        const date = `2026-${m}-${String(i + 10).padStart(2, '0')}`;
        return i % 2 === 0 ? training(date) : rest(date);
      });
    const r = buildInsights([...days('03'), ...days('04')], withWeight, 'year', 2026);
    expect(r?.focus.sentences).toContain(
      'Übers Jahr lagen Trainingstage im Schnitt im Soll, Ruhetage im Soll.',
    );
    expect(r?.focus.sentences.length).toBeGreaterThanOrEqual(2);
  });

  it('leaves the weight effect of the year to the energy row (no doubles, D-249)', () => {
    const year = Array.from({ length: 12 }, (_, i) => training(`2026-03-${String(i + 10).padStart(2, '0')}`));
    const r = buildInsights(year, energySettings, 'year', 2026);
    expect(r?.focus.sentences.some((x) => x.startsWith('Rechnerisch'))).toBe(false);
    // Without findings the strongest good thing heads the year, the next one follows with its number.
    expect(r?.focus.headline).toMatch(/: Protein fast immer erreicht\.$/);
    expect(r?.focus.sentences.at(-1)).toBe(
      'Gut lief die Vorbereitung: Vor 12 von 12 Einheiten hattest du genug Kohlenhydrate.',
    );
  });
});

describe('"Das Wichtigste" by relevance (17.4, D-249)', () => {
  /** A month of alternating training and rest days, 1st to `n`th. */
  const monthDays = (n: number, pick: (i: number) => DayOpts = () => ({})) =>
    Array.from({ length: n }, (_, i) => {
      const date = `2026-11-${String(i + 1).padStart(2, '0')}`;
      return i % 2 === 0 ? training(date, pick(i)) : rest(date, pick(i));
    });
  const highUpf = {
    totalKcal: 60000,
    ratedKcal: 58000,
    sportKcal: 0,
    minPct: 25,
    procPct: 20,
    upfPct: 55,
    coveragePct: 95,
    level: 'high' as const,
  };

  it('keeps pre-workout carbs out of a month when only a quarter of the sessions missed them', () => {
    // 4 of 15 training days miss the checkpoint: the row says it, the summary does not.
    const days = monthDays(30, (i) => (i % 8 === 0 ? { carbsBefore: 100 } : {}));
    const r = buildInsights(days, withWeight, 'month', 2026);
    expect(row(r, 'preworkout')?.tone).toBe('low');
    expect(r?.focus.key).not.toBe('preworkout');
    expect(r?.focus.headline).toBe('Ausgezeichneter Monat: Protein fast immer erreicht.');
    expect(r?.focus.sentences.join(' ')).not.toContain('Checkpoint');
  });

  it('still names pre-workout carbs in a month when half of the sessions missed them', () => {
    const days = monthDays(16, (i) => (i % 4 === 0 ? { carbsBefore: 100 } : {}));
    const r = buildInsights(days, withWeight, 'month', 2026);
    expect(r?.focus.headline).toBe('Starker Monat, aber vor dem Training fehlen oft Kohlenhydrate.');
  });

  it('leads with a high processed share over a carb finding', () => {
    const days = monthDays(16, (i) => (i % 4 === 0 ? { carbsBefore: 100 } : {}));
    const r = buildInsights(days, withWeight, 'month', 2026, highUpf);
    expect(r?.focus.key).toBe('processing');
    expect(r?.focus.headline).toBe('Starker Monat, aber viel Hochverarbeitetes.');
    expect(r?.focus.sentences[0]).toContain('Mehr als 40 % deiner Kalorien kamen aus Fertigprodukten');
    // The carb finding follows as the second sentence.
    expect(r?.focus.sentences[1]).toContain('Vor dem Training fehlten die Kohlenhydrate');
  });

  it('ranks missing protein above sugar in the week', () => {
    const week = goodWeek().map((d) => ({ ...d, eaten: { ...d.eaten, protein: 70, sugar: 110 } }));
    const r = buildInsights(week, withWeight, 'week', 2026);
    expect(r?.focus.key).toBe('protein');
    expect(r?.focus.headline).toBe('Protein fehlt.');
  });

  it('grades the period in five levels by the share of days within the range', () => {
    const over = (every: number) => monthDays(20, (i) => (i % every === 0 ? { kcal: 3500 } : {}));
    // 15 of 20 within the range → solid; 10 of 20 → mixed; none → hard.
    expect(buildInsights(over(4), settings, 'month', 2026)?.focus.headline).toMatch(/^Solider Monat/);
    expect(buildInsights(over(2), settings, 'month', 2026)?.focus.headline).toMatch(
      /^Durchwachsener Monat: /,
    );
    expect(buildInsights(over(1), settings, 'month', 2026)?.focus.headline).toMatch(/^Schwieriger Monat: /);
  });

  it('calls the first days of a running month a start', () => {
    const days = monthDays(5).map((d, i, all) => (i === all.length - 1 ? { ...d, isToday: true } : d));
    expect(buildInsights(days, withWeight, 'month', 2026)?.focus.headline).toBe(
      'Guter Start in den November: Protein fast immer erreicht.',
    );
  });

  it('names a missing value in a solid month instead of praising it', () => {
    const days = monthDays(10, () => ({ protein: 130 }));
    expect(buildInsights(days, settings, 'month', 2026)?.focus.headline).toBe(
      'Solider Monat, aber zu wenig Protein.',
    );
  });

  it('ignores the processed share with too little data', () => {
    const r = buildInsights(monthDays(10), withWeight, 'month', 2026, { ...highUpf, coveragePct: 30 });
    expect(r?.focus.key).toBeNull();
  });
});

describe('finer levels of the rows (17.8, D-250)', () => {
  const week = (o: (d: HistoryDay) => Partial<HistoryDay['eaten']>) =>
    goodWeek().map((d) => ({ ...d, eaten: { ...d.eaten, ...o(d) } }));

  it('grades sugar in four and fat in five levels', () => {
    const sugar = (pct: number) =>
      row(
        buildInsights(
          week((d) => ({ sugar: (d.eaten.kcal * pct) / 400 })),
          withWeight,
          'week',
          2026,
        ),
        'sugar',
      );
    expect(sugar(8)?.verdict).toBe('im Rahmen');
    expect(sugar(13)?.verdict).toBe('etwas viel');
    expect(sugar(18)?.verdict).toBe('viel');
    expect(sugar(24)?.verdict).toBe('sehr viel');
    const fat = (pct: number) =>
      row(
        buildInsights(
          week((d) => ({ fat: (d.eaten.kcal * pct) / 900 })),
          withWeight,
          'week',
          2026,
        ),
        'fat',
      );
    expect(fat(12)?.verdict).toBe('sehr wenig');
    expect(fat(17)?.verdict).toBe('wenig');
    expect(fat(28)?.verdict).toBe('im Rahmen');
    expect(fat(38)?.verdict).toBe('viel');
    expect(fat(45)?.verdict).toBe('sehr viel');
    expect(fat(45)?.tip).toContain('Frittiertes');
  });

  it('grades pre-workout carbs in four levels', () => {
    const days = (missed: number) =>
      [0, 1, 2, 3].map((i) => training(`2026-10-1${String(i + 2)}`, i < missed ? { carbsBefore: 100 } : {}));
    const v = (missed: number) =>
      row(buildInsights(days(missed), withWeight, 'week', 2026), 'preworkout')?.verdict;
    expect(v(0)).toBe('immer versorgt');
    expect(v(2)).toBe('oft zu wenig');
    expect(v(3)).toBe('selten versorgt');
  });

  it('raises the protein lower bound to 1.6 g/kg while losing weight', () => {
    // 77 kg, 100 g = 1.3 g/kg: fine without goal, too little when losing.
    const days = week(() => ({ protein: 100 }));
    expect(row(buildInsights(days, withWeight, 'week', 2026), 'protein')).toMatchObject({
      verdict: 'im Rahmen',
    });
    const losing = { ...withWeight, goalWeightKg: 72 };
    const r = row(buildInsights(days, losing, 'week', 2026), 'protein');
    expect(r).toMatchObject({ verdict: 'zu wenig', tone: 'low' });
    expect(r?.meaning).toContain('Beim Abnehmen schützt mehr Protein deine Muskeln');
    expect(r?.scale).toMatchObject({ bandMin: 1.6, bandMax: 2.4 });
    expect(
      row(
        buildInsights(
          week(() => ({ protein: 70 })),
          withWeight,
          'week',
          2026,
        ),
        'protein',
      )?.verdict,
    ).toBe('deutlich zu wenig');
  });
});

describe('comparison with the previous period (17.10, D-250)', () => {
  const prevWeek = () => goodWeek().map((d) => ({ ...d, date: d.date.replace('2026-10-1', '2026-10-0') }));

  it('names the clearest change in one sentence before the good thing', () => {
    // The week before had 110 g protein a day, so no Primed-Tag.
    const before = prevWeek().map((d) => ({ ...d, eaten: { ...d.eaten, protein: 110 } }));
    const r = buildInsights(goodWeek(), withWeight, 'week', 2026, null, {
      days: before,
      than: 'als in der Vorwoche',
    });
    const s = r?.focus.sentences ?? [];
    // The Primed-Tage changed most (0 % → 100 %); the good thing after it praises something else.
    const i = s.indexOf('Mehr Primed-Tage als in der Vorwoche: 100 % statt 0 % der bewerteten Tage.');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(s.slice(i + 1).every((x) => x.startsWith('Gut lief'))).toBe(true);
    expect(s.join(' ')).not.toContain('waren Primed-Tage');
  });

  it('stays quiet without a clear change or with too few days before', () => {
    const same = buildInsights(goodWeek(), withWeight, 'week', 2026, null, {
      days: prevWeek(),
      than: 'als in der Vorwoche',
    });
    expect(same?.focus.sentences.join(' ')).not.toContain('Vorwoche');
    const few = prevWeek()
      .slice(0, 2)
      .map((d) => ({ ...d, eaten: { ...d.eaten, protein: 60 } }));
    const r = buildInsights(goodWeek(), withWeight, 'week', 2026, null, {
      days: few,
      than: 'als in der Vorwoche',
    });
    expect(r?.focus.sentences.join(' ')).not.toContain('Vorwoche');
  });
});

describe('processingRow (17.2)', () => {
  const summary = {
    totalKcal: 2000,
    ratedKcal: 1800,
    sportKcal: 0,
    minPct: 30,
    procPct: 25,
    upfPct: 45,
    coveragePct: 90,
    level: 'high' as const,
  };

  it('rates the ultra-processed share in three levels as in D-190: wenig, mittel, viel', () => {
    expect(processingRow({ ...summary, upfPct: 12, level: 'low' }, 'k')).toMatchObject({
      verdict: 'wenig',
      tone: 'ok',
    });
    expect(processingRow({ ...summary, upfPct: 30, level: 'medium' }, 'k')).toMatchObject({
      verdict: 'mittel',
      tone: 'mid',
    });
    const high = processingRow(summary, 'k');
    expect(high).toMatchObject({ verdict: 'viel', tone: 'high', value: '45 % hochverarbeitet' });
    expect(high.detail).toContain('Grundlage: 90 %');
  });

  it('caps the marker at the end of the scale and has a note without data', () => {
    expect(processingRow({ ...summary, upfPct: 75 }, 'k').scale).toMatchObject({ value: 60, label: '75 %' });
    expect(processingRow(null, 'k')).toMatchObject({ verdict: 'keine Angaben', tone: 'none', scale: null });
  });
});
