import type { HistoryDay, Meal, UpfSource } from '../domain/history.ts';
import { ZERO_PROCESSING, type Processing } from '../domain/processing.ts';
import type { Weighing } from '../domain/weight.ts';
import { ApiError, apiRequest, isRecord } from './client.ts';

const invalid = () => new ApiError(200, 'invalid_response', 'Unerwartete Antwort vom Server.');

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

function parseDay(v: unknown): HistoryDay {
  const d = rec(v);
  const t = rec(d['targets']);
  const e = rec(d['eaten']);
  if (typeof d['date'] !== 'string' || typeof d['dayTypeName'] !== 'string') {
    throw invalid();
  }
  return {
    date: d['date'],
    isToday: d['isToday'] === true,
    dayTypeName: d['dayTypeName'],
    isTraining: d['isTraining'] === true,
    targets: {
      kcal: num(t['kcal']),
      protein: num(t['protein']),
      carbs: num(t['carbs']),
      sugar: num(t['sugar']),
    },
    eaten: {
      kcal: num(e['kcal']),
      protein: num(e['protein']),
      carbs: num(e['carbs']),
      fat: num(e['fat']),
      sugar: num(e['sugar']),
    },
    entryCount: num(d['entryCount']),
    statsExcluded: d['statsExcluded'] === true,
    flexDay: d['flexDay'] === true,
    processing: parseProcessing(d['processing']),
    upfSources: Array.isArray(d['upfSources']) ? d['upfSources'].map(parseUpfSource) : [],
    trainingStart: optionalNum(d['trainingStart']),
    durationMin: optionalNum(d['durationMin']),
    meals: Array.isArray(d['meals']) ? d['meals'].map(parseMeal) : [],
  };
}

function optionalNum(v: unknown): number | null {
  return v === null || v === undefined ? null : num(v);
}

function parseUpfSource(v: unknown): UpfSource {
  const s = rec(v);
  if (typeof s['name'] !== 'string') {
    throw invalid();
  }
  return { name: s['name'], kcal: num(s['kcal']) };
}

function parseMeal(v: unknown): Meal {
  const m = rec(v);
  return {
    timeMin: num(m['timeMin']),
    kcal: num(m['kcal']),
    protein: num(m['protein']),
    carbs: num(m['carbs']),
  };
}

/** Older servers send no processing; then every bucket is 0 (no rating shown). */
function parseProcessing(v: unknown): Processing {
  if (v === undefined) {
    return { ...ZERO_PROCESSING };
  }
  const p = rec(v);
  return { min: num(p['min']), proc: num(p['proc']), upf: num(p['upf']), sport: num(p['sport']) };
}

export interface History {
  today: string;
  days: HistoryDay[];
  /** Changes of the current weight with their date, sorted (D-217); older servers send none. */
  weights: Weighing[];
}

function parseWeights(v: unknown): Weighing[] {
  if (!Array.isArray(v)) {
    return [];
  }
  return v.map((w) => {
    const r = rec(w);
    if (typeof r['date'] !== 'string') {
      throw invalid();
    }
    return { date: r['date'], kg: num(r['kg']) };
  });
}

/** Days from `from` to `to` (inclusive, at most 366), limited by the server to account start … today. */
export async function fetchHistory(from: string, to: string): Promise<History> {
  const q = new URLSearchParams({ from, to }).toString();
  const data = rec(await apiRequest('GET', `/history?${q}`));
  const list = data['days'];
  if (typeof data['today'] !== 'string' || !Array.isArray(list)) {
    throw invalid();
  }
  return { today: data['today'], days: list.map(parseDay), weights: parseWeights(data['weights']) };
}
