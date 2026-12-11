/**
 * Rating of a history period (D-215, design/proposals/verlauf-zusammenfassung/aufbau.html, texte.html):
 * one row per value (pre-workout, carbs, sugar, fat, protein, kcal) with verdict, scale, meaning and tip, plus
 * "Das Wichtigste" (headline and up to four sentences). Rule-based, no AI. Reference values, checked 2026-11-29:
 * - ACSM/AND/DC 2016 (Thomas, Erdman, Burke): protein 1.2–2.0 g/kg; carbs light 3–5, moderate 5–7, high 6–10 g/kg;
 *   fat 20–35 % of energy; 1–4 g/kg carbs 1–4 h before exercise.
 * - ISSN 2017 (Jäger et al.): 1.4–2.0 g/kg, 20–40 g per meal; 2.3–3.1 g/kg in energy deficits with resistance training.
 * - Helms, Aragon, Fitschen 2014: weight loss of 0.5–1 % body weight per week keeps lean mass.
 * - WHO 2015, DAG/DDG/DGE 2018: free sugars below 10 % of energy (Primed counts total sugar).
 * - EFSA 2010: fat 20–35 % of energy. Mifflin & St Jeor 1990: resting energy expenditure.
 *
 * Split (16.3): insightsBase.ts (types, ranges, helpers), insightRows.ts (rows), insightFocus.ts ("Das Wichtigste"),
 * insightPatterns.ts (month and year sentence rules). This file builds the result and is the public entry.
 */
import { directionOf, energyBalance } from './energy.ts';
import { counts, rates, type HistoryDay } from './history.ts';
import {
  WEEK_FOCUS_MIN_DAYS,
  MIN_DAYS,
  factsOf,
  type Period,
  type InsightRow,
  type Insights,
  type InsightSettings,
} from './insightsBase.ts';
import { carbsRow, energyRow, fatRow, kcalRow, preworkoutRow, proteinRow, sugarRow } from './insightRows.ts';
import { buildFocus } from './insightFocus.ts';
import { compareSentence } from './insightCompare.ts';
import type { ProcessingSummary } from './processing.ts';

export {
  CARB_RANGE,
  FAT_RANGE,
  FLEX_NOTE_MIN_DAYS,
  FLEX_NOTE_SHARE,
  FOCUS_MAX,
  FOCUS_PLACEHOLDER,
  MIN_DAYS,
  PROTEIN_RANGE,
  restingEnergy,
  SUGAR_MAX,
  WEEK_FOCUS_MIN_DAYS,
} from './insightsBase.ts';
export { processingRow } from './insightRows.ts';
export type {
  InsightKey,
  InsightRow,
  Insights,
  InsightSettings,
  Period,
  Scale,
  Tone,
} from './insightsBase.ts';

/**
 * True while a week has too few tracked days (counted, Gönnertage included) for "Das Wichtigste" (D-230).
 * Month and year keep MIN_DAYS inside buildInsights.
 */
export function focusPending(allDays: readonly HistoryDay[], period: Period): boolean {
  return period === 'week' && allDays.filter(counts).length < WEEK_FOCUS_MIN_DAYS;
}

/**
 * Everything about a period, or null below MIN_DAYS counted days. `year` is the current calendar year (for the age).
 */
export function buildInsights(
  allDays: readonly HistoryDay[],
  s: InsightSettings,
  period: Period,
  year: number,
  /** Degree of processing of the period for "Das Wichtigste" (17.4); leave out when switched off. */
  processing: ProcessingSummary | null = null,
  /** The previous period for one comparison sentence (17.10); `than` like "als im November". */
  previous: { days: readonly HistoryDay[]; than: string } | null = null,
): Insights | null {
  const days = allDays.filter(rates);
  if (days.length < MIN_DAYS) {
    return null;
  }
  const facts = days.map((d) => factsOf(d, s));
  const n = days.length;
  const sum = (f: (d: HistoryDay) => number) => days.reduce((a, d) => a + f(d), 0);
  const eaten = {
    kcal: sum((d) => d.eaten.kcal),
    protein: sum((d) => d.eaten.protein),
    carbs: sum((d) => d.eaten.carbs),
    sugar: sum((d) => d.eaten.sugar),
    fat: sum((d) => d.eaten.fat),
  };
  const target = {
    kcal: sum((d) => d.targets.kcal),
    protein: sum((d) => d.targets.protein),
    carbs: sum((d) => d.targets.carbs),
  };
  const kg = s.bodyWeightKg;
  const dev = target.kcal > 0 ? ((eaten.kcal - target.kcal) / target.kcal) * 100 : 0;
  const tol = s.tolerancePct;

  const training = facts.filter((f) => f.training);
  const checked = training.filter((f) => f.preworkoutReached !== null);
  const hits = checked.filter((f) => f.preworkoutReached === true).length;

  const rows: InsightRow[] = [
    preworkoutRow(checked.length, hits, training.length),
    carbsRow(facts, eaten.carbs / n, target.carbs / n, kg),
    sugarRow(eaten.kcal > 0 ? ((eaten.sugar * 4) / eaten.kcal) * 100 : 0, eaten.sugar / n),
    fatRow(eaten.kcal > 0 ? ((eaten.fat * 9) / eaten.kcal) * 100 : 0, eaten.fat / n),
    proteinRow(days, eaten.protein / n, kg, directionOf(s.bodyWeightKg, s.goalWeightKg ?? null)),
    kcalRow(dev, (eaten.kcal - target.kcal) / n, tol, directionOf(s.bodyWeightKg, s.goalWeightKg ?? null)),
  ];
  // Energy balance over all counted days, Gönnertage included (D-216, D-218).
  const energy =
    s.activityLevel === undefined
      ? null
      : energyBalance(allDays, s.weighings ?? [], {
          heightCm: s.heightCm,
          birthYear: s.birthYear,
          sex: s.sex,
          activityLevel: s.activityLevel,
          currentKg: s.bodyWeightKg,
          goalKg: s.goalWeightKg ?? null,
          startKg: s.startWeightKg ?? null,
          startDate: s.startWeightDate ?? null,
          restDayCarbs: s.restDayCarbs,
        });
  if (energy !== null) {
    rows.push(energyRow(energy));
  }

  const focus = buildFocus({
    facts,
    rows,
    s,
    period,
    year,
    eatenKcalAvg: eaten.kcal / n,
    dev,
    kcalPerDay: (eaten.kcal - target.kcal) / n,
    allDays,
    energy,
    processing,
    comparison:
      previous === null
        ? null
        : compareSentence(
            allDays,
            previous.days,
            previous.than,
            s.tolerancePct,
            directionOf(s.bodyWeightKg, s.goalWeightKg ?? null) === 'gain',
          ),
    rateMonth: (ds) => buildInsights(ds, s, 'month', year),
  });
  return { focus, rows };
}
