import { describe, expect, it } from 'vitest';
import {
  directionOf,
  energyBalance,
  energyIsNotable,
  energyVerdict,
  kcalForRate,
  weighingsWithStart,
  type EnergyBody,
} from './energy.ts';
import type { HistoryDay } from './history.ts';
import { ZERO_PROCESSING } from './processing.ts';

// The user's data (D-218 discussion): male, 170 cm, born 1995, office job, 77 kg.
const body: EnergyBody = {
  heightCm: 170,
  birthYear: 1995,
  sex: 'male',
  activityLevel: 'sitting',
  currentKg: 77,
  goalKg: null,
  startKg: null,
  startDate: null,
  restDayCarbs: 200,
};

function day(date: string, kcal: number, o: Partial<HistoryDay> = {}): HistoryDay {
  return {
    date,
    isToday: false,
    dayTypeName: 'Ruhetag',
    isTraining: false,
    trainingStart: null,
    durationMin: null,
    targets: { kcal: 2000, protein: 150, carbs: 200, sugar: 50 },
    eaten: { kcal, protein: 150, carbs: 250, fat: 70, sugar: 40 },
    entryCount: 3,
    statsExcluded: false,
    processing: { ...ZERO_PROCESSING },
    ...o,
  };
}

const light = (date: string, kcal: number) =>
  day(date, kcal, {
    dayTypeName: 'Leichtes Training',
    isTraining: true,
    trainingStart: 18 * 60,
    durationMin: 85,
    targets: { kcal: 2300, protein: 150, carbs: 250, sugar: 50 },
  });

describe('energyBalance (D-218)', () => {
  it('estimates a rest day: resting energy × 1.4 (sitting)', () => {
    // Mifflin-St Jeor 2026: 770 + 1062.5 − 155 + 5 = 1682.5; × 1.4 = 2355.5
    const e = energyBalance([day('2026-11-02', 2379)], [], body);
    expect(e?.restingAvg).toBeCloseTo(1682.5, 1);
    expect(e?.expenditureAvg).toBeCloseTo(2355.5, 1);
    expect(e?.perDay).toBeCloseTo(23.5, 1);
  });

  it('adds training: duration × (MET − 1) × kg, light training = MET 4', () => {
    const e = energyBalance([light('2026-11-03', 2343)], [], body);
    expect(e?.trainingAvg).toBeCloseTo(3 * 77 * (85 / 60), 1);
    expect(e?.expenditureAvg).toBeCloseTo(2355.5 + 327.25, 1);
  });

  it('counts Gönnertage and leaves out excluded days', () => {
    const e = energyBalance(
      [
        day('2026-11-02', 2355.5),
        day('2026-11-03', 4355.5, { flexDay: true }),
        day('2026-11-04', 9000, { statsExcluded: true }),
      ],
      [],
      body,
    );
    expect(e?.days).toBe(2);
    expect(e?.perDay).toBeCloseTo(1000, 1);
  });

  it('uses the weight valid on each day (D-217)', () => {
    const e = energyBalance(
      [day('2026-11-02', 2000), day('2026-11-20', 2000)],
      [
        { date: '2026-11-01', kg: 80 },
        { date: '2026-11-15', kg: 78 },
      ],
      body,
    );
    expect(e?.avgWeightKg).toBe(79);
  });

  it('is null without complete body data', () => {
    expect(energyBalance([day('2026-11-02', 2000)], [], { ...body, sex: null })).toBeNull();
    expect(energyBalance([day('2026-11-02', 2000)], [], { ...body, currentKg: null })).toBeNull();
  });

  it('computes the weight effect in kg and % per week', () => {
    const days = Array.from({ length: 7 }, (_, i) => day(`2026-11-0${String(i + 1)}`, 2355.5 - 1100));
    const e = energyBalance(days, [], body);
    expect(e?.kg).toBeCloseTo(-1, 2);
    expect(e?.pctPerWeek).toBeCloseTo(-100 / 77, 2);
  });

  it('compares with the scale between two weighings at least 21 days apart', () => {
    const days = Array.from({ length: 28 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 10, 1 + i)).toISOString().slice(0, 10);
      return day(d, 2355.5 - 275);
    });
    const e = energyBalance(days, [{ date: '2026-11-28', kg: 76 }], {
      ...body,
      startKg: 77,
      startDate: '2026-11-01',
    });
    expect(e?.scale?.from).toBe('2026-11-01');
    expect(e?.scale?.measuredKg).toBe(-1);
    expect(e?.scale?.computedKg).toBeCloseTo((-275 * 27) / 7700, 2);
  });

  it('has no scale check below 21 days', () => {
    const e = energyBalance([day('2026-11-02', 2000)], [{ date: '2026-11-10', kg: 76 }], {
      ...body,
      startKg: 77,
      startDate: '2026-11-01',
    });
    expect(e?.scale).toBeNull();
  });
});

describe('directionOf and verdicts (D-217, D-218)', () => {
  it('derives the direction with 1 kg tolerance', () => {
    expect(directionOf(77, 75)).toBe('lose');
    expect(directionOf(77, 76.5)).toBe('keep');
    expect(directionOf(77, 79)).toBe('gain');
    expect(directionOf(77, null)).toBeNull();
  });

  it.each([
    ['lose', 0.2, 'Zunahme statt Abnahme', 'high'],
    ['lose', -0.2, 'Abnahme, langsam', 'low'],
    ['lose', -0.7, 'Abnahme, schonend', 'ok'],
    ['lose', -1.3, 'Abnahme, sehr schnell', 'high'],
    ['keep', 0.1, 'Gewicht gehalten', 'ok'],
    ['keep', -0.4, 'leichte Abnahme', 'low'],
    ['keep', 0.4, 'leichte Zunahme', 'high'],
    ['gain', -0.3, 'Abnahme statt Aufbau', 'low'],
    ['gain', 0.1, 'Aufbau, langsam', 'low'],
    ['gain', 0.4, 'Aufbau, mager', 'ok'],
    ['gain', 0.8, 'Aufbau, schnell', 'high'],
    [null, 0.1, 'rechnerisch stabil', 'none'],
    [null, -0.5, 'rechnerisch Abnahme', 'none'],
    [null, 0.5, 'rechnerisch Zunahme', 'none'],
    [null, -1.2, 'Abnahme, sehr schnell', 'high'],
  ] as const)('%s at %s %%/week → %s', (direction, pctPerWeek, verdict, tone) => {
    expect(energyVerdict({ direction, pctPerWeek })).toEqual({ verdict, tone });
  });
});

describe('energyIsNotable (D-218)', () => {
  const base = energyBalance([day('2026-11-02', 2355.5)], [], body);
  it('is quiet when nothing stands out', () => {
    expect(base === null ? null : energyIsNotable(base)).toBe(false);
  });
  it('speaks up for the wrong way, a fast loss and a scale off by more than 1 kg', () => {
    if (base === null) {
      throw new Error('missing');
    }
    expect(energyIsNotable({ ...base, direction: 'lose', pctPerWeek: 0.3 })).toBe(true);
    expect(energyIsNotable({ ...base, pctPerWeek: -1.2 })).toBe(true);
    expect(
      energyIsNotable({ ...base, scale: { from: 'a', to: 'b', measuredKg: -2.5, computedKg: -1 } }),
    ).toBe(true);
  });
});

describe('helpers', () => {
  it('adds the start weight as a weighing once', () => {
    const ws = weighingsWithStart([{ date: '2026-11-20', kg: 76 }], {
      ...body,
      startKg: 77,
      startDate: '2026-11-01',
    });
    expect(ws.map((w) => w.date)).toEqual(['2026-11-01', '2026-11-20']);
  });
  it('converts a weekly rate into kcal per day', () => {
    expect(kcalForRate(-0.5, 77)).toBeCloseTo(-423.5, 1);
  });
});
