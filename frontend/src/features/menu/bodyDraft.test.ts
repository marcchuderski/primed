import { describe, expect, it } from 'vitest';
import { changedFields, type Draft } from './bodyDraft.ts';

const base: Draft = {
  bodyWeightKg: 77,
  startWeightKg: 80,
  startWeightDate: '2026-10-19',
  goalWeightKg: 75,
  activityLevel: 'sitting',
  heightCm: 170,
  birthYear: 1995,
  sex: 'male',
};

describe('changedFields (D-217)', () => {
  it('never sends an unchanged current weight', () => {
    expect(changedFields(base, { ...base, goalWeightKg: 74 })).toEqual({ goalWeightKg: 74 });
    expect(changedFields(base, base)).toEqual({});
  });

  it('sends start weight and date together', () => {
    expect(changedFields(base, { ...base, startWeightDate: '2026-10-01' })).toEqual({
      startWeightKg: 80,
      startWeightDate: '2026-10-01',
    });
    expect(changedFields(base, { ...base, startWeightKg: null })).toEqual({ startWeightKg: null });
  });

  it('sends switching the weight off as null', () => {
    expect(changedFields(base, { ...base, bodyWeightKg: null })).toEqual({ bodyWeightKg: null });
  });
});
