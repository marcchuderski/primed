/** Sentence rules of "Das Wichtigste" over a month or a year: patterns, seasons, turning points (D-220, D-234). */
import { formatFixed1, formatInt } from './format.ts';
import { type EnergyBalance } from './energy.ts';
import { isoWeek, monthName, rates, type HistoryDay } from './history.ts';
import {
  CARB_RANGE,
  factsOf,
  avg,
  mostCommon,
  type DayFacts,
  type FocusInput,
  type InsightSettings,
} from './insightsBase.ts';

const SEASONS = [
  { name: 'Sommer', months: ['06', '07', '08'] },
  { name: 'Winter', months: ['12', '01', '02'] },
] as const;

/** Sugar or fat in summer or winter at least 3 percentage points off the rest of the year; the largest wins. */
function seasonSentence(months: [string, HistoryDay[]][]): string | null {
  const share = (ds: HistoryDay[], g: (d: HistoryDay) => number, kcalPerG: number) => {
    const kcal = ds.reduce((a, d) => a + d.eaten.kcal, 0);
    return kcal > 0 ? (ds.reduce((a, d) => a + g(d), 0) * kcalPerG * 100) / kcal : 0;
  };
  const nutrients = [
    { label: 'der Zucker', g: (d: HistoryDay) => d.eaten.sugar, kcalPerG: 4 },
    { label: 'das Fett', g: (d: HistoryDay) => d.eaten.fat, kcalPerG: 9 },
  ];
  let best: { diff: number; text: string } | null = null;
  for (const season of SEASONS) {
    const inSeason = (m: string) => (season.months as readonly string[]).includes(m.slice(5, 7));
    const a = months.filter(([m]) => inSeason(m)).flatMap(([, ds]) => ds);
    const b = months.filter(([m]) => !inSeason(m)).flatMap(([, ds]) => ds);
    if (a.length < 10 || b.length < 10) {
      continue;
    }
    for (const n of nutrients) {
      const x = share(a, n.g, n.kcalPerG);
      const y = share(b, n.g, n.kcalPerG);
      const diff = Math.abs(x - y);
      if (diff >= 3 && (best === null || diff > best.diff)) {
        best = {
          diff,
          text: `Im ${season.name} lag ${n.label} bei ${formatInt(x)} % der Kalorien, im Rest des Jahres bei ${formatInt(y)} %.`,
        };
      }
    }
  }
  return best?.text ?? null;
}

/**
 * Turning point of the carbs on training days (needs weight): from one month on permanently (at least two months)
 * in range and below before, or the other way round.
 */
function turningPoint(months: [string, HistoryDay[]][], s: InsightSettings): string | null {
  const kg = s.bodyWeightKg;
  if (kg === null) {
    return null;
  }
  const perMonth = months.flatMap(([m, ds]) => {
    const tr = ds.map((d) => factsOf(d, s)).filter((f) => f.training);
    if (tr.length < 2) {
      return [];
    }
    const value = avg(tr.map((f) => f.day.eaten.carbs / kg));
    const [low, high] = CARB_RANGE[mostCommon(tr.map((f) => f.intensity))];
    return [{ m, value, state: value < low ? 'low' : value > high ? 'high' : 'ok' }];
  });
  for (let i = 1; i <= perMonth.length - 2; i++) {
    const before = perMonth.slice(0, i);
    const after = perMonth.slice(i);
    const since = monthName(`${perMonth[i]?.m ?? ''}-01`);
    if (before.every((x) => x.state === 'low') && after.every((x) => x.state === 'ok')) {
      return `Seit ${since} liegen die Kohlenhydrate an Trainingstagen im empfohlenen Bereich, davor im Schnitt bei ${formatFixed1(avg(before.map((x) => x.value)))} g/kg.`;
    }
    if (before.every((x) => x.state === 'ok') && after.every((x) => x.state === 'low')) {
      return `Seit ${since} liegen die Kohlenhydrate an Trainingstagen unter dem Bereich (${formatFixed1(avg(after.map((x) => x.value)))} g/kg).`;
    }
  }
  return null;
}

/** 4.3 over the year when no training/rest day block was said already. */
function trainingRestYear(facts: DayFacts[]): string | null {
  const tr = facts.filter((f) => f.training);
  const rs = facts.filter((f) => !f.training);
  if (tr.length < 2 || rs.length < 2) {
    return null;
  }
  const side = (x: number) =>
    Math.round(Math.abs(x)) === 0
      ? 'im Soll'
      : `${formatInt(Math.abs(x))} % ${x < 0 ? 'unter' : 'über'} Soll`;
  return `Übers Jahr lagen Trainingstage im Schnitt ${side(avg(tr.map((f) => f.kcalDev)))}, Ruhetage ${side(avg(rs.map((f) => f.kcalDev)))}.`;
}

/** `carbsSaid`: the pre-workout and turning-point sentences only when carbs are among the findings (D-249). */
export function yearPatterns(input: FocusInput, trainingRestSaid: boolean, carbsSaid: boolean): string[] {
  const { s, allDays } = input;
  const byMonth = new Map<string, HistoryDay[]>();
  for (const d of allDays.filter(rates)) {
    const key = d.date.slice(0, 7);
    byMonth.set(key, [...(byMonth.get(key) ?? []), d]);
  }
  const months = [...byMonth.entries()]
    .filter(([, ds]) => ds.length >= 10)
    .sort(([a], [b]) => a.localeCompare(b));
  const out: string[] = [];
  if (months.length >= 2) {
    const fine = months.filter(([, ds]) => {
      const r = input.rateMonth(ds);
      return (
        r?.rows.every(
          (x) =>
            x.key === 'kcal' ||
            x.key === 'protein' ||
            x.key === 'energy' ||
            x.tone === 'ok' ||
            x.tone === 'none',
        ) === true
      );
    }).length;
    // "In 0 von …" says nothing (D-249).
    if (fine > 0) {
      out.push(
        `In ${String(fine)} von ${String(months.length)} Monaten lagen Vorbereitung, Kohlenhydrate, Zucker und Fett im empfohlenen Bereich.`,
      );
    }
    const quota = months
      .map(([m, ds]) => {
        const f = ds.map((d) => factsOf(d, s)).filter((x) => x.preworkoutReached !== null);
        const hit = f.filter((x) => x.preworkoutReached === true).length;
        return { m, hit, total: f.length, q: f.length === 0 ? null : hit / f.length };
      })
      .filter((x) => x.q !== null);
    if (carbsSaid && quota.length >= 2) {
      const sorted = [...quota].sort((a, b) => (b.q ?? 0) - (a.q ?? 0));
      const best = sorted[0];
      const worst = sorted[sorted.length - 1];
      if (best !== undefined && worst !== undefined && (best.q ?? 0) - (worst.q ?? 0) >= 0.2) {
        out.push(
          `Vor dem Training am besten versorgt warst du im ${monthName(`${best.m}-01`)} (${String(best.hit)} von ${String(best.total)} Trainingstagen), am knappsten im ${monthName(`${worst.m}-01`)} (${String(worst.hit)} von ${String(worst.total)}).`,
        );
      }
    }
    const turn = carbsSaid ? turningPoint(months, s) : null;
    if (turn !== null) {
      out.push(turn);
    }
    const season = seasonSentence(months);
    if (season !== null) {
      out.push(season);
    }
  }
  if (!trainingRestSaid) {
    const said = trainingRestYear(input.facts);
    if (said !== null) {
      out.push(said);
    }
  }
  return out;
}

/** Weight effect over the year against the estimated expenditure (D-218); always the last sentence of the year. */
export function yearClosing(energy: EnergyBalance | null): string | null {
  if (energy === null) {
    return null;
  }
  const kgDelta = Math.abs(energy.kg);
  return `Rechnerisch entspricht deine Energiebilanz im Jahr etwa ${formatFixed1(kgDelta)} kg ${energy.kg < 0 ? 'weniger' : 'mehr'}${kgDelta < 1 ? ', also praktisch gehalten' : ''}.`;
}

export function monthPatterns(input: FocusInput): string[] {
  const { s, allDays } = input;
  const byWeek = new Map<number, DayFacts[]>();
  for (const d of allDays.filter(rates)) {
    const w = isoWeek(d.date).week;
    byWeek.set(w, [...(byWeek.get(w) ?? []), factsOf(d, s)]);
  }
  const weeks = [...byWeek.entries()]
    .map(([w, fs]) => {
      const f = fs.filter((x) => x.preworkoutReached !== null);
      return { w, missed: f.filter((x) => x.preworkoutReached === false).length, total: f.length };
    })
    .filter((x) => x.total >= 2);
  if (weeks.length < 2) {
    return [];
  }
  const sorted = [...weeks].sort((a, b) => a.missed / a.total - b.missed / b.total);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  // Only worth a sentence from two missed sessions in a week (D-234).
  if (best === undefined || worst === undefined || worst.missed < 2 || best.w === worst.w) {
    return [];
  }
  return [
    `Am besten versorgt warst du in KW ${String(best.w)}, am knappsten in KW ${String(worst.w)}: Dort fehlten vor ${String(worst.missed)} ${worst.missed === 1 ? 'Einheit' : 'Einheiten'} die Kohlenhydrate.`,
  ];
}
