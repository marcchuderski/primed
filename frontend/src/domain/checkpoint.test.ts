import {
  checkpointFor,
  checkpointSummary,
  eatenUntil,
  intensityOf,
  markerPercent,
  timeShare,
  trainingEnd,
} from './checkpoint.ts';

const rule = { offsetMin: 180, pct: 70, earliestMin: 360 };
const targets = { kcal: 2600, protein: 150, carbs: 350, sugar: 50 };
const training = { isTraining: true, trainingStart: 20 * 60, durationMin: 90 };

describe('checkpointFor', () => {
  const evening = { ...training, trainingStart: 20 * 60 };
  const weight = { bodyWeightKg: 77, restDayCarbs: 200 };

  it('stays at 70 % for evening sessions (clock share above the cap)', () => {
    expect(checkpointFor(evening, targets, { ...rule, offsetMin: 120 }, weight)).toEqual({
      time: 18 * 60,
      kcal: 1820,
      protein: 105,
      carbs: 245,
    });
  });

  it('asks only for what a midday session needs (body weight, hard: 2 g/kg)', () => {
    // 12:00 training, checkpoint 10:00: clock share 3/14; need 154 g carbs, 23 g protein, 847 kcal.
    expect(
      checkpointFor({ ...training, trainingStart: 12 * 60 }, targets, { ...rule, offsetMin: 120 }, weight),
    ).toEqual({
      time: 10 * 60,
      kcal: 847,
      protein: 32,
      carbs: 154,
    });
  });

  it('uses the clock share in the afternoon when it is higher than the need', () => {
    const cp = checkpointFor(
      { ...training, trainingStart: 17 * 60 },
      targets,
      { ...rule, offsetMin: 120 },
      weight,
    );
    expect(cp).toEqual({ time: 15 * 60, kcal: 1486, protein: 86, carbs: 200 });
  });

  it('scales the need with the intensity', () => {
    const light = { kcal: 2300, protein: 150, carbs: 250, sugar: 50 };
    const cp = checkpointFor(
      { ...training, trainingStart: 12 * 60 },
      light,
      { ...rule, offsetMin: 120 },
      weight,
    );
    expect(cp?.carbs).toBe(77);
  });

  it('approximates without body weight: clock share plus half the extra carbs', () => {
    const cp = checkpointFor(
      { ...training, trainingStart: 12 * 60 },
      targets,
      { ...rule, offsetMin: 120 },
      { bodyWeightKg: null, restDayCarbs: 200 },
    );
    expect(cp).toEqual({ time: 10 * 60, kcal: 857, protein: 32, carbs: 150 });
  });

  it('never exceeds the cap', () => {
    const cp = checkpointFor(
      { ...training, trainingStart: 12 * 60 },
      targets,
      { ...rule, offsetMin: 120 },
      {
        bodyWeightKg: 200,
        restDayCarbs: 200,
      },
    );
    expect(cp).toEqual({ time: 10 * 60, kcal: 1820, protein: 60, carbs: 245 });
  });

  it('does not exist on rest days', () => {
    expect(
      checkpointFor({ isTraining: false, trainingStart: null, durationMin: null }, targets, rule),
    ).toBeNull();
  });

  it('is dropped before the earliest checkpoint (06:00), kept exactly at it', () => {
    expect(checkpointFor({ ...training, trainingStart: 9 * 60 }, targets, rule)?.time).toBe(6 * 60);
    expect(checkpointFor({ ...training, trainingStart: 8 * 60 + 45 }, targets, rule)).toBeNull();
  });
});

describe('intensityOf', () => {
  it('classifies by the extra carbs compared to the rest day', () => {
    expect(intensityOf(250, 200)).toBe('light');
    expect(intensityOf(300, 200)).toBe('moderate');
    expect(intensityOf(350, 200)).toBe('hard');
    expect(intensityOf(350, null)).toBe('moderate');
  });
});

describe('timeShare / markerPercent', () => {
  it('spreads the day over 07:00–21:00', () => {
    expect(timeShare(6 * 60)).toBe(0);
    expect(timeShare(14 * 60)).toBe(0.5);
    expect(timeShare(23 * 60)).toBe(1);
    expect(markerPercent(154, 350)).toBe(44);
    expect(markerPercent(10, 0)).toBeNull();
  });
});

describe('eatenUntil', () => {
  const entry = (logicalMinute: number, kcal: number) => ({
    logicalMinute,
    kcal,
    protein: 0,
    carbs: 0,
    fat: 0,
    sugar: 0,
  });

  it('includes entries up to and including the checkpoint time', () => {
    const entries = [
      entry(8 * 60, 100),
      entry(17 * 60, 200),
      entry(17 * 60 + 15, 400),
      entry(24 * 60 + 30, 800),
    ];
    expect(eatenUntil(entries, 17 * 60).kcal).toBe(300);
  });
});

describe('trainingEnd', () => {
  it('adds the duration', () => {
    expect(trainingEnd(training)).toBe(21 * 60 + 30);
    expect(trainingEnd({ isTraining: false, trainingStart: null, durationMin: null })).toBeNull();
  });
});

describe('checkpointSummary', () => {
  const cp = { time: 18 * 60, kcal: 1640, protein: 110, carbs: 200 };
  const eaten = (kcal: number, protein: number, carbs: number) => ({
    kcal,
    protein,
    carbs,
    sugar: 0,
    fat: 0,
  });

  it('lists what is still open before the checkpoint', () => {
    expect(checkpointSummary(cp, eaten(1092, 95, 128), 16 * 60)).toEqual({
      head: 'Bis 18:00 Uhr noch',
      parts: [
        { key: 'kcal', text: '548 kcal', accent: false },
        { key: 'protein', text: '15 g Protein', accent: true },
        { key: 'carbs', text: '72 g KH', accent: false },
      ],
    });
  });

  it('marks single values as reached', () => {
    const parts = checkpointSummary(cp, eaten(1250, 123, 138), 16 * 60).parts.map((p) => p.text);
    expect(parts).toEqual(['390 kcal', 'Protein erreicht', '62 g KH']);
  });

  it('says "brauchst du" while nothing is eaten yet', () => {
    expect(checkpointSummary(cp, eaten(0, 0, 0), 8 * 60).head).toBe('Bis 18:00 Uhr brauchst du');
  });

  it('uses the past tense after the checkpoint', () => {
    expect(checkpointSummary(cp, eaten(1500, 90, 180), 19 * 60).head).toBe('Bis 18:00 Uhr fehlten');
  });

  it('collapses to one line when everything is reached', () => {
    expect(checkpointSummary(cp, eaten(1700, 120, 210), 17 * 60)).toEqual({
      head: 'Bis 18:00 Uhr',
      parts: [{ key: 'kcal', text: 'Alles erreicht', accent: false }],
    });
  });

  it('formats thousands the German way', () => {
    expect(checkpointSummary(cp, eaten(0, 0, 0), 8 * 60).parts[0]?.text).toBe('1.640 kcal');
  });
});
