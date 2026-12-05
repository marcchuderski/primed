import { describe, expect, it } from 'vitest';
import { dayMarks, type DayMarkInput } from './dayMarks.ts';

const base: DayMarkInput = {
  eaten: { kcal: 0, protein: 0, carbs: 0, fat: 0, sugar: 0 },
  targets: { kcal: 2900, protein: 160, carbs: 420, sugar: 70 },
  fatReference: 85,
  isTraining: true,
  direction: 'keep',
  tolerancePct: 5,
  wallMinute: 15 * 60,
  isPast: false,
  rated: true,
};

describe('dayMarks (D-227)', () => {
  it('shows nothing before 20:00 while no bar has reached its target', () => {
    expect(
      dayMarks({ ...base, eaten: { kcal: 1420, protein: 98, carbs: 180, fat: 48, sugar: 30 } }).show,
    ).toBe(false);
  });

  it('shows from 20:00 on', () => {
    expect(dayMarks({ ...base, wallMinute: 20 * 60 }).show).toBe(true);
  });

  it('shows as soon as protein reaches its target minus tolerance', () => {
    const r = dayMarks({ ...base, eaten: { kcal: 2180, protein: 152, carbs: 250, fat: 64, sugar: 38 } });
    expect(r.show).toBe(true);
    expect(r.marks.protein).toBe('primed');
  });

  it('always shows marks on finished days', () => {
    expect(dayMarks({ ...base, isPast: true }).show).toBe(true);
  });

  it('gives no marks to Gönnertage or days left out', () => {
    expect(dayMarks({ ...base, rated: false, isPast: true })).toEqual({ show: false, marks: {} });
  });

  it('kcal: ✓ under and within the band, ↑ above, ↓ under only with the goal "aufbauen"', () => {
    const under = { ...base, eaten: { kcal: 2000, protein: 0, carbs: 0, fat: 0, sugar: 0 } };
    expect(dayMarks(under).marks.kcal).toBe('ok');
    expect(dayMarks({ ...under, direction: 'gain' }).marks.kcal).toBe('low');
    expect(dayMarks({ ...base, eaten: { ...base.eaten, kcal: 3050 } }).marks.kcal).toBe('high');
    expect(dayMarks({ ...base, eaten: { ...base.eaten, kcal: 2950 } }).marks.kcal).toBe('ok');
  });

  it('protein: ↓ below the band, ✓ in accent otherwise, never ↑', () => {
    expect(dayMarks({ ...base, eaten: { ...base.eaten, protein: 100 } }).marks.protein).toBe('low');
    expect(dayMarks({ ...base, eaten: { ...base.eaten, protein: 172 } }).marks.protein).toBe('primed');
  });

  it('carbs: ✓ above on training days, ↑ above on rest days', () => {
    const over = { ...base, eaten: { ...base.eaten, carbs: 480 } };
    expect(dayMarks(over).marks.carbs).toBe('ok');
    expect(dayMarks({ ...over, isTraining: false }).marks.carbs).toBe('high');
    expect(dayMarks({ ...base, eaten: { ...base.eaten, carbs: 300 } }).marks.carbs).toBe('low');
  });

  it('sugar and fat: ✓ up to the limit, ↑ above, never ↓', () => {
    expect(dayMarks({ ...base, eaten: { ...base.eaten, sugar: 40, fat: 40 } }).marks).toMatchObject({
      sugar: 'ok',
      fat: 'ok',
    });
    expect(dayMarks({ ...base, eaten: { ...base.eaten, sugar: 80, fat: 90 } }).marks).toMatchObject({
      sugar: 'high',
      fat: 'high',
    });
  });
});
describe('dayMarks trigger (12.21)', () => {
  it('shows when kcal is above the target, not only within the band', () => {
    expect(
      dayMarks({ ...base, eaten: { kcal: 3300, protein: 90, carbs: 200, fat: 60, sugar: 40 } }).show,
    ).toBe(true);
  });

  it('never triggers on a target of 0', () => {
    const zero = { kcal: 0, protein: 0, carbs: 0, sugar: 0 };
    expect(dayMarks({ ...base, targets: zero }).show).toBe(false);
  });
});
