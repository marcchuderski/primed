import { ApiError, apiRequest, isRecord } from './client.ts';
import type { Entry, EntryNutrients } from './entries.ts';
import { parseEntryResponse } from './entries.ts';
import type { FoodType } from './foods.ts';
import type { DishSplit } from '../domain/dishSplit.ts';
import type { Basis, Unit } from '../domain/units.ts';

export interface DishIngredient {
  foodId: number | null;
  name: string;
  foodType: FoodType;
  amount: number;
  unit: Exclude<Unit, 'portion'>;
  quantity: number;
  basis: Basis | null;
  nutrients: EntryNutrients;
}

/**
 * A meal prep dish, split in portions or by weight (D-246). Only the fields of its split are set:
 * portions → portionsTotal, portionsLeft, perPortion; weight → weightG, weightLeftG, per100g.
 */
export interface Dish {
  id: number;
  name: string;
  cookedOn: string;
  split: DishSplit;
  portionsTotal: number | null;
  portionsLeft: number | null;
  weightG: number | null;
  weightLeftG: number | null;
  /** Part of the whole dish that is left (1 = nothing eaten yet). */
  leftShare: number;
  /** Grams taken last time (dishes by weight), the default for the next entry. */
  lastGrams: number | null;
  status: 'active' | 'archived' | 'discarded';
  totals: EntryNutrients;
  perPortion: EntryNutrients | null;
  per100g: EntryNutrients | null;
  basedOnDishId: number | null;
  ingredients: DishIngredient[];
}

interface DraftIngredient {
  foodId: number;
  amount: number;
  unit: Exclude<Unit, 'portion'>;
}

/** New dish: the whole dish in portions or grams. */
export type DishDraft = { name: string; ingredients: DraftIngredient[]; basedOnDishId?: number | null } & (
  { split: 'portions'; portions: number } | { split: 'weight'; weightG: number }
);

/** Editing: what is left, in portions or grams (D-246, F3). */
export type DishUpdate = { name: string; ingredients: DraftIngredient[] } & (
  { split: 'portions'; portionsLeft: number } | { split: 'weight'; weightLeftG: number }
);

const invalid = () => new ApiError(200, 'invalid_response', 'Unerwartete Antwort vom Server.');
const UNITS = ['g', 'ml', 'el', 'tl', 'packung', 'stueck'] as const;
const BASES = ['per_100g', 'per_100ml', 'per_unit'] as const;
const TYPES = ['product', 'reference', 'ingredient'] as const;
const STATUSES = ['active', 'archived', 'discarded'] as const;
const SPLITS = ['portions', 'weight'] as const;

function rec(v: unknown): Record<string, unknown> {
  if (!isRecord(v)) {
    throw invalid();
  }
  return v;
}

function num(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    throw invalid();
  }
  return v;
}

function oneOf<T extends string>(list: readonly T[], v: unknown): T {
  const found = list.find((x) => x === v);
  if (found === undefined) {
    throw invalid();
  }
  return found;
}

function numOrNull(v: unknown): number | null {
  return v === null ? null : num(v);
}

function nutrients(v: unknown): EntryNutrients {
  const n = rec(v);
  return {
    kcal: num(n['kcal']),
    protein: num(n['protein']),
    carbs: num(n['carbs']),
    sugar: num(n['sugar']),
    fat: num(n['fat']),
  };
}

function parseDish(v: unknown): Dish {
  const d = rec(v);
  const ingredients = d['ingredients'];
  if (!Array.isArray(ingredients) || typeof d['name'] !== 'string' || typeof d['cookedOn'] !== 'string') {
    throw invalid();
  }
  return {
    id: num(d['id']),
    name: d['name'],
    cookedOn: d['cookedOn'],
    split: oneOf(SPLITS, d['split']),
    portionsTotal: numOrNull(d['portionsTotal']),
    portionsLeft: numOrNull(d['portionsLeft']),
    weightG: numOrNull(d['weightG']),
    weightLeftG: numOrNull(d['weightLeftG']),
    leftShare: num(d['leftShare']),
    lastGrams: numOrNull(d['lastGrams']),
    status: oneOf(STATUSES, d['status']),
    totals: nutrients(d['totals']),
    perPortion: d['perPortion'] === null ? null : nutrients(d['perPortion']),
    per100g: d['per100g'] === null ? null : nutrients(d['per100g']),
    basedOnDishId: d['basedOnDishId'] === null ? null : num(d['basedOnDishId']),
    ingredients: ingredients.map((value): DishIngredient => {
      const i = rec(value);
      if (typeof i['name'] !== 'string') {
        throw invalid();
      }
      return {
        foodId: i['foodId'] === null ? null : num(i['foodId']),
        name: i['name'],
        foodType: oneOf(TYPES, i['foodType']),
        amount: num(i['amount']),
        unit: oneOf(UNITS, i['unit']),
        quantity: num(i['quantity']),
        basis: i['basis'] === null ? null : oneOf(BASES, i['basis']),
        nutrients: nutrients(i['nutrients']),
      };
    }),
  };
}

export async function fetchDishes(status: 'active' | 'archived'): Promise<Dish[]> {
  const list = rec(await apiRequest('GET', `/dishes?status=${status}`))['dishes'];
  if (!Array.isArray(list)) {
    throw invalid();
  }
  return list.map(parseDish);
}

export async function fetchDish(id: number): Promise<Dish> {
  return parseDish(rec(await apiRequest('GET', `/dishes/${String(id)}`))['dish']);
}

export async function createDish(draft: DishDraft): Promise<Dish> {
  return parseDish(rec(await apiRequest('POST', '/dishes', draft))['dish']);
}

export async function updateDish(id: number, draft: DishUpdate): Promise<Dish> {
  return parseDish(rec(await apiRequest('PUT', `/dishes/${String(id)}`, draft))['dish']);
}

export async function discardDish(id: number): Promise<Dish> {
  return parseDish(rec(await apiRequest('POST', `/dishes/${String(id)}/discard`))['dish']);
}

/** Logs portions, or grams of a dish split by weight (D-246). */
export async function logDishEntry(input: {
  date: string;
  timeMin: number;
  dishId: number;
  amount: number;
  unit: 'portion' | 'g';
}): Promise<Entry> {
  const { amount, unit, ...rest } = input;
  return parseEntryResponse(
    await apiRequest(
      'POST',
      '/entries/dish',
      unit === 'g' ? { ...rest, grams: amount } : { ...rest, portions: amount },
    ),
  );
}
