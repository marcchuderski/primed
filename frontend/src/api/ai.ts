import { ApiError, apiRequest, isRecord } from './client.ts';
import { parseOffProduct, type FoodDraft, type OffProduct } from './foods.ts';
import { CATEGORIES, type Category } from '../domain/categories.ts';
import type { Basis } from '../domain/units.ts';

/** Photo + AI (10.8, D-197). The server validates the model's answer; this checks the shape once more. */
export type AiMode = 'food' | 'label';
export type AiConfidence = 'high' | 'medium' | 'low';
export type AiNutrient = 'kcal' | 'protein' | 'carbs' | 'sugar' | 'fat';

export interface AiResult {
  name: string;
  brand: string | null;
  category: Category;
  basis: Basis;
  nutrients: Record<AiNutrient, number>;
  /** g or ml on the photo (food mode), null for a nutrition label. */
  portionAmount: number | null;
  packageAmount: number | null;
  novaGroup: number | null;
  confidence: AiConfidence;
  reason: string;
  uncertain: AiNutrient[];
}

export interface AiAnswer {
  /** null: nothing recognisable on the photo. */
  result: AiResult | null;
  offMatches: OffProduct[];
  remainingToday: number;
}

export interface AiRequest {
  mode: AiMode;
  /** Base64 of the downscaled JPEG, without data: prefix; null = estimate from the description (D-200). */
  image: string | null;
  hint: string | null;
  weightG: number | null;
}

const invalid = () => new ApiError(200, 'invalid_response', 'Unerwartete Antwort vom Server.');
const NUTRIENTS: readonly AiNutrient[] = ['kcal', 'protein', 'carbs', 'sugar', 'fat'];
const BASES: readonly Basis[] = ['per_100g', 'per_100ml', 'per_unit'];
const CONFIDENCE: readonly AiConfidence[] = ['high', 'medium', 'low'];

function finite(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    throw invalid();
  }
  return v;
}

function optFinite(v: unknown): number | null {
  return v === null || v === undefined ? null : finite(v);
}

function pick<T extends string>(list: readonly T[], v: unknown): T {
  const found = list.find((x) => x === v);
  if (found === undefined) {
    throw invalid();
  }
  return found;
}

export function parseAiResult(v: unknown): AiResult | null {
  if (v === null) {
    return null;
  }
  if (!isRecord(v) || typeof v['name'] !== 'string' || !isRecord(v['nutrients'])) {
    throw invalid();
  }
  const n = v['nutrients'];
  const uncertain = Array.isArray(v['uncertain']) ? v['uncertain'] : [];
  return {
    name: v['name'],
    brand: typeof v['brand'] === 'string' ? v['brand'] : null,
    category: pick(
      CATEGORIES.map((c) => c.id),
      v['category'],
    ),
    basis: pick(BASES, v['basis']),
    nutrients: {
      kcal: finite(n['kcal']),
      protein: finite(n['protein']),
      carbs: finite(n['carbs']),
      sugar: finite(n['sugar']),
      fat: finite(n['fat']),
    },
    portionAmount: optFinite(v['portionAmount']),
    packageAmount: optFinite(v['packageAmount']),
    novaGroup: typeof v['novaGroup'] === 'number' ? v['novaGroup'] : null,
    confidence: pick(CONFIDENCE, v['confidence']),
    reason: typeof v['reason'] === 'string' ? v['reason'] : '',
    uncertain: uncertain.filter((x): x is AiNutrient => NUTRIENTS.some((k) => k === x)),
  };
}

export async function analyzePhoto(request: AiRequest): Promise<AiAnswer> {
  const data = await apiRequest('POST', '/ai/food-photo', {
    mode: request.mode,
    ...(request.image === null ? {} : { mimeType: 'image/jpeg', image: request.image }),
    ...(request.hint === null ? {} : { hint: request.hint }),
    ...(request.weightG === null || request.mode === 'label' ? {} : { weightG: request.weightG }),
  });
  if (!isRecord(data) || !Array.isArray(data['offMatches'])) {
    throw invalid();
  }
  return {
    result: parseAiResult(data['result']),
    offMatches: data['offMatches'].map(parseOffProduct),
    remainingToday: finite(data['remainingToday']),
  };
}

/** The result as a new library product with the tag "KI" (source "ai"); name as edited by the user. */
export function draftFromAi(result: AiResult, name: string): FoodDraft {
  return {
    type: 'product',
    name: name.trim() === '' ? result.name : name.trim(),
    brand: result.brand,
    barcode: null,
    category: result.category,
    basis: result.basis,
    ...result.nutrients,
    packageAmount: result.packageAmount,
    source: 'ai',
    novaGroup: result.novaGroup,
  };
}

/** Nutrients of the portion on the photo (per-100 values × amount). */
export function portionNutrients(result: AiResult): Record<AiNutrient, number> | null {
  if (result.portionAmount === null || result.basis === 'per_unit') {
    return null;
  }
  const f = result.portionAmount / 100;
  const r = (x: number) => Math.round(x * f);
  const n = result.nutrients;
  return { kcal: r(n.kcal), protein: r(n.protein), carbs: r(n.carbs), sugar: r(n.sugar), fat: r(n.fat) };
}
