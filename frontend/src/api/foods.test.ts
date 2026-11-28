import { describe, expect, it } from 'vitest';
import { draftFromOff, parseOffProduct, type OffProduct } from './foods.ts';

const banana: OffProduct = {
  barcode: '2000000000001',
  name: 'Banane',
  brand: null,
  category: 'produce',
  basis: 'per_100g',
  nutrients: { kcal: 95, protein: 1, carbs: 21, sugar: 17, fat: 0.2 },
  packageAmount: null,
  servingAmount: null,
  novaGroup: 1,
};

describe('draftFromOff', () => {
  it('keeps a barcode with a valid check digit', () => {
    expect(draftFromOff({ ...banana, barcode: '4006381333931' }).barcode).toBe('4006381333931');
  });

  it('drops store-internal codes with an invalid check digit (server would reject them)', () => {
    const draft = draftFromOff(banana);
    expect(draft.barcode).toBeNull();
    expect(draft.name).toBe('Banane');
    expect(draft.source).toBe('off');
    expect(draft.novaGroup).toBe(1);
  });
});

describe('parseOffProduct', () => {
  it('reads the serving amount and treats a missing one (older cache entries) as unknown', () => {
    const raw = { ...banana, nutrients: { ...banana.nutrients } };
    expect(parseOffProduct({ ...raw, servingAmount: 118 }).servingAmount).toBe(118);
    const withoutServing: Record<string, unknown> = { ...raw };
    delete withoutServing['servingAmount'];
    expect(parseOffProduct(withoutServing).servingAmount).toBeNull();
  });
});

describe('parseOffProduct novaGroup (D-190)', () => {
  it('accepts only NOVA groups 1–4', () => {
    expect(parseOffProduct({ ...banana, novaGroup: 4 }).novaGroup).toBe(4);
    expect(parseOffProduct({ ...banana, novaGroup: 5 }).novaGroup).toBeNull();
    expect(parseOffProduct({ ...banana, novaGroup: '4' }).novaGroup).toBeNull();
    const without: Record<string, unknown> = { ...banana };
    delete without['novaGroup'];
    expect(parseOffProduct(without).novaGroup).toBeNull();
  });
});
