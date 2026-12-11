import { describe, expect, it } from 'vitest';
import { defaultGrams, editorRows, gramChips, ingredientsWeight, splitPreview } from './dishSplit.ts';

const totals = { kcal: 1600, protein: 120, carbs: 160, sugar: 16, fat: 40 };

describe('defaultGrams', () => {
  it('uses the last amount, the first time 100 g, never more than is left', () => {
    expect(defaultGrams(null, 1000)).toBe(100);
    expect(defaultGrams(300, 1000)).toBe(300);
    expect(defaultGrams(300, 240)).toBe(240);
  });
});

describe('gramChips', () => {
  it('keeps only amounts below what is left', () => {
    expect(gramChips(1000)).toEqual([100, 200, 300]);
    expect(gramChips(250)).toEqual([100, 200]);
    expect(gramChips(80)).toEqual([]);
  });
});

describe('splitPreview', () => {
  it('takes the input as the whole dish while nothing is eaten', () => {
    expect(splitPreview({ split: 'weight', input: 1850, leftShare: 1 })).toEqual({
      whole: 1850,
      leftShare: 1,
    });
    const saved = { split: 'portions' as const, whole: 4, left: 4 };
    expect(splitPreview({ split: 'portions', input: 3, leftShare: 1, saved })).toEqual({
      whole: 3,
      leftShare: 1,
    });
  });

  it('counts less left as gone after something was eaten (values per portion stay)', () => {
    const saved = { split: 'portions' as const, whole: 4, left: 2 };
    expect(splitPreview({ split: 'portions', input: 1, leftShare: 0.5, saved })).toEqual({
      whole: 4,
      leftShare: 0.25,
    });
  });

  it('rescales when more is left or the split changes', () => {
    const saved = { split: 'portions' as const, whole: 4, left: 2 };
    expect(splitPreview({ split: 'portions', input: 3, leftShare: 0.5, saved })).toEqual({
      whole: 6,
      leftShare: 0.5,
    });
    expect(splitPreview({ split: 'weight', input: 1200, leftShare: 0.75, saved })).toEqual({
      whole: 1600,
      leftShare: 0.75,
    });
  });

  it('keeps the exact scale when the rest did not change', () => {
    const saved = { split: 'portions' as const, whole: 2.857, left: 2 };
    expect(splitPreview({ split: 'portions', input: 2, leftShare: 0.7, saved }).whole).toBe(2.857);
  });

  it('is empty without an amount', () => {
    expect(splitPreview({ split: 'weight', input: 0, leftShare: 1 })).toEqual({ whole: 0, leftShare: 0 });
  });
});

describe('editorRows', () => {
  it('shows the whole dish and 100 g', () => {
    const rows = editorRows(totals, 'weight', { whole: 1600, leftShare: 1 });
    expect(rows.amount.kcal).toBe(1600);
    expect(rows.unit.kcal).toBe(100);
    expect(rows.unit.protein).toBe(7.5);
  });

  it('shows the rest and one portion', () => {
    const rows = editorRows(totals, 'portions', { whole: 4, leftShare: 0.25 });
    expect(rows.amount.kcal).toBe(400);
    expect(rows.unit.kcal).toBe(400);
  });
});

describe('ingredientsWeight', () => {
  it('sums the grams or gives up when one is unknown', () => {
    expect(ingredientsWeight([500, 250, 300, 200])).toBe(1250);
    expect(ingredientsWeight([500, null])).toBeNull();
    expect(ingredientsWeight([])).toBeNull();
  });
});
