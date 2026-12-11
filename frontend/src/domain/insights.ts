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
 */
import { checkpointFor, intensityOf, type Intensity } from './checkpoint.ts';
import { formatFixed1, formatInt } from './format.ts';
import {
  BAND,
  directionOf,
  energyBalance,
  energyIsNotable,
  energyVerdict,
  kcalForRate,
  type EnergyBalance,
} from './energy.ts';
import { addDays, classifyBalance, counts, isoWeek, monthName, rates, type HistoryDay } from './history.ts';
import { formatShortDay } from './pastDay.ts';
import { toLogicalMinute } from './time.ts';
import type { CheckpointRule } from './types.ts';
import type { ActivityLevel, Weighing } from './weight.ts';

export type Tone = 'ok' | 'low' | 'high' | 'none';
export type InsightKey = 'preworkout' | 'carbs' | 'sugar' | 'fat' | 'protein' | 'kcal' | 'energy';

export interface Scale {
  min: number;
  max: number;
  bandMin: number;
  bandMax: number;
  value: number;
  /** Label above the marker, e.g. "4,7". */
  label: string;
  /** Labels under both ends, e.g. "0" and "10 g/kg". */
  from: string;
  to: string;
}

export interface InsightRow {
  key: InsightKey;
  name: string;
  verdict: string;
  tone: Tone;
  /** Short value next to the name, e.g. "310 g · 4,7 g/kg". */
  value: string;
  scale: Scale | null;
  /** Why the value matters for performance or health. */
  meaning: string;
  /** Concrete suggestion, only when the value is off. */
  tip: string | null;
  /** How the value is computed, shown muted (energy balance, D-218). */
  detail?: string | null;
}

export interface Insights {
  focus: { headline: string; sentences: string[]; key: InsightKey | null };
  rows: InsightRow[];
}

export interface InsightSettings {
  tolerancePct: number;
  dayBoundaryMin: number;
  checkpoint: CheckpointRule;
  restDayCarbs: number | null;
  bodyWeightKg: number | null;
  heightCm: number | null;
  birthYear: number | null;
  sex: 'female' | 'male' | null;
  /** Energy balance (D-217, D-218); without them the row is left out. */
  activityLevel?: ActivityLevel;
  goalWeightKg?: number | null;
  startWeightKg?: number | null;
  startWeightDate?: string | null;
  weighings?: readonly Weighing[];
}

/** Share of Gönnertage among the counted days from which "Das Wichtigste" mentions them (D-216). */
export const FLEX_NOTE_SHARE = 0.15;
/** Tracked days from which the Gönnertage note appears in any period (D-230). */
export const FLEX_NOTE_MIN_DAYS = 7;
/** Tracked days of a week from which "Das Wichtigste" rates it (D-230); before, a placeholder. */
export const WEEK_FOCUS_MIN_DAYS = 4;
export const FOCUS_PLACEHOLDER =
  'Trag weiter ein. Einordnung und Hinweise kommen ab 4 erfassten Tagen dieser Woche.';

export type Period = 'week' | 'month' | 'year';

/** "Das Wichtigste" says at most this many sentences, the details are in the rows (D-234). */
export const FOCUS_MAX = 3;
/** Month and year mention missing carbs on the eve of intensive days from this many cases and share (D-234). */
const EVE_MIN = 2;
const EVE_SHARE = 1 / 3;

/** The card needs at least three counted days; fewer would be chance. */
export const MIN_DAYS = 3;
/** A pre-workout target counts as reached at 90 % of its carbs. */
const PREWORKOUT_REACHED = 0.9;
/** Share of days in range for "passt". */
const MOSTLY = 0.8;
const WEEKDAY_NAMES = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/** Carbohydrate range in g/kg per day by training load (ACSM 2016); rest days like light days. */
export const CARB_RANGE: Record<Intensity | 'rest', readonly [number, number]> = {
  rest: [3, 5],
  light: [3, 5],
  moderate: [5, 7],
  hard: [6, 10],
};
export const PROTEIN_RANGE = [1.2, 2.0] as const;
export const FAT_RANGE = [20, 35] as const;
export const SUGAR_MAX = 10;

const range = (r: readonly [number, number]): string => `${String(r[0])}–${String(r[1])}`;

/** Resting energy expenditure (Mifflin-St Jeor 1990) or null without all four values. */
export function restingEnergy(s: InsightSettings, year: number): number | null {
  if (s.bodyWeightKg === null || s.heightCm === null || s.birthYear === null || s.sex === null) {
    return null;
  }
  const age = year - s.birthYear;
  return 10 * s.bodyWeightKg + 6.25 * s.heightCm - 5 * age + (s.sex === 'male' ? 5 : -161);
}

interface DayFacts {
  day: HistoryDay;
  training: boolean;
  intensity: Intensity | 'rest';
  /** null when the day has no checkpoint (rest day, too early) */
  preworkoutReached: boolean | null;
  kcalDev: number;
}

function factsOf(day: HistoryDay, s: InsightSettings): DayFacts {
  const training = day.isTraining && (day.trainingStart ?? null) !== null;
  const intensity: Intensity | 'rest' = training ? intensityOf(day.targets.carbs, s.restDayCarbs) : 'rest';
  let preworkoutReached: boolean | null = null;
  if (training) {
    const cp = checkpointFor(
      { isTraining: true, trainingStart: day.trainingStart ?? null, durationMin: day.durationMin ?? null },
      day.targets,
      s.checkpoint,
      { bodyWeightKg: s.bodyWeightKg, restDayCarbs: s.restDayCarbs },
    );
    if (cp !== null && cp.carbs > 0) {
      const carbs = (day.meals ?? [])
        .filter((m) => toLogicalMinute(m.timeMin, s.dayBoundaryMin) <= cp.time)
        .reduce((sum, m) => sum + m.carbs, 0);
      preworkoutReached = carbs >= cp.carbs * PREWORKOUT_REACHED;
    }
  }
  const kcalDev = day.targets.kcal > 0 ? ((day.eaten.kcal - day.targets.kcal) / day.targets.kcal) * 100 : 0;
  return { day, training, intensity, preworkoutReached, kcalDev };
}

const avg = (xs: number[]): number => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length);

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
    proteinRow(days, eaten.protein / n, kg),
    kcalRow(
      dev,
      (eaten.kcal - target.kcal) / n,
      tol,
      directionOf(s.bodyWeightKg, s.goalWeightKg ?? null) === 'gain',
    ),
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
  });
  return { focus, rows };
}

function preworkoutRow(checked: number, hits: number, trainingDays: number): InsightRow {
  const base = { key: 'preworkout' as const, name: 'Vor dem Training' };
  if (trainingDays === 0 || checked === 0) {
    return {
      ...base,
      verdict: trainingDays === 0 ? 'keine Trainingstage' : 'kein Checkpoint',
      tone: 'none',
      value: '–',
      scale: null,
      meaning:
        trainingDays === 0
          ? 'In diesem Zeitraum gab es nur Ruhetage, deshalb gibt es kein Ziel vor dem Training.'
          : 'Die Trainings lagen so früh, dass kein Checkpoint davor möglich war.',
      tip: null,
    };
  }
  const ok = hits / checked >= MOSTLY;
  const missed = checked - hits;
  return {
    ...base,
    verdict: ok ? 'versorgt' : 'oft zu wenig',
    tone: ok ? 'ok' : 'low',
    value: `${String(hits)} von ${String(checked)} ${checked === 1 ? 'Tag' : 'Tagen'}`,
    scale: {
      min: 0,
      max: checked,
      bandMin: checked * MOSTLY,
      bandMax: checked,
      value: hits,
      label: String(hits),
      from: '0',
      to: `${String(checked)} Trainingstage`,
    },
    meaning: ok
      ? 'Vor fast jeder Einheit hattest du genug Kohlenhydrate bis zum Checkpoint. Mit vollen Speichern bleiben Ausdauer und Sprintkraft bis zum Ende.'
      : `Vor ${String(missed)} von ${String(checked)} Einheiten hast du das Kohlenhydrat-Ziel bis zum Checkpoint verfehlt. Mit leeren Speichern sinken Ausdauer und Sprintleistung in der zweiten Hälfte.`,
    tip: ok
      ? null
      : '1–4 g Kohlenhydrate pro kg in den 1–4 Stunden davor, z. B. eine Banane oder ein Brötchen mit Honig eine Stunde vorher.',
  };
}

function carbsRow(facts: DayFacts[], avgG: number, avgTarget: number, kg: number | null): InsightRow {
  const base = { key: 'carbs' as const, name: 'Kohlenhydrate' };
  if (kg === null) {
    const pct = avgTarget > 0 ? (avgG / avgTarget) * 100 : 100;
    const tone: Tone = pct < 90 ? 'low' : pct > 110 ? 'high' : 'ok';
    return {
      ...base,
      verdict: tone === 'ok' ? 'im Soll' : tone === 'low' ? 'unter Soll' : 'über Soll',
      tone,
      value: `Ø ${formatInt(avgG)} g`,
      scale: {
        min: 0,
        max: 150,
        bandMin: 90,
        bandMax: 110,
        value: pct,
        label: `${formatInt(pct)} %`,
        from: '0',
        to: '150 % vom Soll',
      },
      meaning: `Im Schnitt ${formatInt(avgG)} g Kohlenhydrate bei einem Soll von ${formatInt(avgTarget)} g. Kohlenhydrate sind der Treibstoff für intensive Einheiten.`,
      tip:
        tone === 'low'
          ? 'Mit Körpergewicht unter Einstellungen › Körperdaten ordnet Primed die Menge nach Empfehlungen für deine Belastung ein.'
          : null,
    };
  }
  const tr = facts.filter((f) => f.training);
  const group = tr.length > 0 ? tr : facts;
  const gkg = group.map((f) => f.day.eaten.carbs / kg);
  const inRange = group.filter((f, i) => {
    const r = CARB_RANGE[f.intensity];
    const v = gkg[i] ?? 0;
    return v >= r[0] && v <= r[1];
  }).length;
  const value = avg(gkg);
  // Show the range of the most common load in the group.
  const common = mostCommon(group.map((f) => f.intensity));
  const r = CARB_RANGE[common];
  const ok = inRange / group.length >= MOSTLY;
  const tone: Tone = ok ? 'ok' : value < r[0] ? 'low' : value > r[1] ? 'high' : 'ok';
  const where = tr.length > 0 ? 'an Trainingstagen' : 'an Ruhetagen';
  const restAvg =
    tr.length > 0 && tr.length < facts.length
      ? avg(facts.filter((f) => !f.training).map((f) => f.day.eaten.carbs / kg))
      : null;
  return {
    ...base,
    verdict: ok ? 'passt' : tone === 'low' ? 'knapp' : tone === 'high' ? 'über Bedarf' : 'gemischt',
    tone,
    value: `Ø ${formatInt(avgG)} g · ${formatFixed1(value)} g/kg`,
    scale: {
      min: 0,
      max: 10,
      bandMin: r[0],
      bandMax: r[1],
      value,
      label: formatFixed1(value),
      from: '0',
      to: '10 g/kg',
    },
    meaning:
      `${where[0]?.toUpperCase() ?? ''}${where.slice(1)} ${formatFixed1(value)} g pro kg, empfohlen sind ${range(r)} g/kg für diese Belastung (ACSM).` +
      (restAvg === null
        ? ''
        : ` An Ruhetagen ${formatFixed1(restAvg)} g/kg, empfohlen ${range(CARB_RANGE.rest)}.`),
    tip:
      tone === 'low'
        ? 'Mehr Kohlenhydrate an Trainingstagen, vor allem in den Stunden vor der Einheit: Reis, Nudeln, Brot, Obst.'
        : tone === 'high'
          ? 'Weniger Kohlenhydrate an Tagen mit wenig Belastung; die Energie zählt vor allem an Trainingstagen.'
          : null,
  };
}

function mostCommon<T>(xs: T[]): T {
  const counted = new Map<T, number>();
  for (const x of xs) {
    counted.set(x, (counted.get(x) ?? 0) + 1);
  }
  let best = xs[0] as T;
  let bestN = 0;
  for (const [x, c] of counted) {
    if (c > bestN) {
      best = x;
      bestN = c;
    }
  }
  return best;
}

function sugarRow(pct: number, avgG: number): InsightRow {
  const tone: Tone = pct <= SUGAR_MAX ? 'ok' : 'high';
  return {
    key: 'sugar',
    name: 'Zucker',
    verdict: pct <= SUGAR_MAX ? 'im Rahmen' : pct <= 20 ? 'etwas viel' : 'viel',
    tone,
    value: `Ø ${formatInt(avgG)} g · ${formatInt(pct)} %`,
    scale: {
      min: 0,
      max: 25,
      bandMin: 0,
      bandMax: SUGAR_MAX,
      value: Math.min(pct, 25),
      label: `${formatInt(pct)} %`,
      from: '0',
      to: '25 % der kcal',
    },
    meaning:
      `${formatInt(pct)} % deiner Kalorien kamen aus Zucker. WHO und DGE empfehlen höchstens 10 % freien Zucker; mehr hängt mit Karies, Übergewicht und Typ-2-Diabetes zusammen. ` +
      'Primed zählt allen Zucker, auch aus Milch und Obst, der dort nicht mitzählt.',
    tip:
      tone === 'high'
        ? 'Süßes rund ums Training ist sinnvoll; im Rest des Tages Vollkorn und Obst statt Süßigkeiten.'
        : null,
  };
}

function fatRow(pct: number, avgG: number): InsightRow {
  const tone: Tone = pct < FAT_RANGE[0] ? 'low' : pct > FAT_RANGE[1] ? 'high' : 'ok';
  return {
    key: 'fat',
    name: 'Fett',
    verdict: tone === 'ok' ? 'im Rahmen' : tone === 'low' ? 'wenig' : 'viel',
    tone,
    value: `Ø ${formatInt(avgG)} g · ${formatInt(pct)} %`,
    scale: {
      min: 0,
      max: 50,
      bandMin: FAT_RANGE[0],
      bandMax: FAT_RANGE[1],
      value: Math.min(pct, 50),
      label: `${formatInt(pct)} %`,
      from: '0',
      to: '50 % der kcal',
    },
    meaning:
      tone === 'low'
        ? `${formatInt(pct)} % deiner Kalorien kamen aus Fett, empfohlen sind 20–35 %. Dauerhaft weniger raten Sportfachgesellschaften ab, weil essenzielle Fettsäuren und fettlösliche Vitamine zu kurz kommen können.`
        : tone === 'high'
          ? `${formatInt(pct)} % deiner Kalorien kamen aus Fett, mehr als die empfohlenen 35 %. Das nimmt Platz für Kohlenhydrate, die du fürs Training brauchst.`
          : `${formatInt(pct)} % deiner Kalorien kamen aus Fett, im empfohlenen Bereich von 20–35 % (EFSA, ACSM).`,
    tip:
      tone === 'low'
        ? 'Nüsse, Öl, Avocado oder Lachs bringen leicht mehr gesundes Fett dazu.'
        : tone === 'high'
          ? 'Fettiges vor allem an Trainingstagen gegen kohlenhydratreiche Beilagen tauschen.'
          : null,
  };
}

function proteinRow(days: HistoryDay[], avgG: number, kg: number | null): InsightRow {
  const base = { key: 'protein' as const, name: 'Protein' };
  if (kg === null) {
    const reached = days.filter((d) => d.eaten.protein >= d.targets.protein).length;
    const ok = reached / days.length >= MOSTLY;
    return {
      ...base,
      verdict: ok ? 'im Soll' : 'oft unter Soll',
      tone: ok ? 'ok' : 'low',
      value: `Ø ${formatInt(avgG)} g`,
      scale: {
        min: 0,
        max: days.length,
        bandMin: days.length * MOSTLY,
        bandMax: days.length,
        value: reached,
        label: String(reached),
        from: '0',
        to: `${String(days.length)} Tage`,
      },
      meaning: `Dein Protein-Soll hast du an ${String(reached)} von ${String(days.length)} Tagen erreicht.`,
      tip: ok
        ? null
        : 'Verteil es auf 3–4 Mahlzeiten mit je 20–40 g, das fällt leichter als ein großer Rest am Abend.',
    };
  }
  const gkg = avgG / kg;
  const tone: Tone = gkg < PROTEIN_RANGE[0] ? 'low' : 'ok';
  return {
    ...base,
    verdict: gkg < PROTEIN_RANGE[0] ? 'zu wenig' : gkg > PROTEIN_RANGE[1] ? 'reichlich' : 'im Rahmen',
    tone,
    value: `Ø ${formatInt(avgG)} g · ${formatFixed1(gkg)} g/kg`,
    scale: {
      min: 0,
      max: 3,
      bandMin: PROTEIN_RANGE[0],
      bandMax: PROTEIN_RANGE[1],
      value: Math.min(gkg, 3),
      label: formatFixed1(gkg),
      from: '0',
      to: '3 g/kg',
    },
    meaning:
      gkg < PROTEIN_RANGE[0]
        ? `Mit ${formatFixed1(gkg)} g pro kg liegst du unter den 1,2–2,0 g/kg, die für Sportler empfohlen werden. Für Muskelaufbau und Regeneration fehlt dir Protein.`
        : gkg > PROTEIN_RANGE[1]
          ? `${formatFixed1(gkg)} g pro kg ist mehr als die üblichen 1,2–2,0 g/kg. Bei gesunden Sportlern sind keine Nachteile bekannt; im Defizit hilft es, Muskeln zu halten.`
          : `${formatFixed1(gkg)} g pro kg, im empfohlenen Bereich von 1,2–2,0 g/kg für Sportler (ACSM, ISSN).`,
    tip:
      tone === 'low'
        ? '20–40 g Protein pro Mahlzeit, zum Beispiel Skyr, Quark oder ein Shake nach dem Training.'
        : null,
  };
}

function kcalRow(dev: number, perDay: number, tol: number, gaining: boolean): InsightRow {
  const label = classifyBalance(dev, tol);
  // R1 (D-224): a deficit is "passt", except with the goal "aufbauen".
  const tone: Tone = dev > tol ? 'high' : dev < -tol && gaining ? 'low' : 'ok';
  const side = perDay < 0 ? 'unter' : 'über';
  return {
    key: 'kcal',
    name: 'Kalorien',
    verdict: label,
    tone,
    value: `Ø ${formatInt(Math.abs(perDay))} kcal ${side} Soll`,
    scale: {
      min: -20,
      max: 20,
      bandMin: -tol,
      bandMax: tol,
      value: Math.max(-20, Math.min(20, dev)),
      label: `${dev > 0 ? '+' : dev < 0 ? '−' : '±'}${formatInt(Math.abs(dev))} %`,
      from: '−20 %',
      to: '+20 %',
    },
    meaning:
      tone === 'ok'
        ? `Im Schnitt ${formatInt(Math.abs(perDay))} kcal ${side} deinem Soll, innerhalb deiner Toleranz von ±${String(tol)} %.`
        : `Im Schnitt ${formatInt(Math.abs(perDay))} kcal ${side} deinem Soll, außerhalb deiner Toleranz von ±${String(tol)} %. Unter Soll ist kein Fehler, wenn du gerade abnehmen willst.`,
    tip: null,
  };
}

const signedKg = (kg: number) => `${kg < 0 ? '−' : kg > 0 ? '+' : '±'}${formatFixed1(Math.abs(kg))} kg`;
const round50 = (x: number) => Math.round(x / 50) * 50;

/** kcal range per day for a band, rounded to 50, e.g. "300–600". */
function bandKcal(band: readonly [number, number], kg: number): string {
  const [a, b] = band.map((p) => round50(Math.abs(kcalForRate(p, kg)))).sort((x, y) => x - y);
  return `${formatInt(a ?? 0)}–${formatInt(b ?? 0)}`;
}

function energyTip(e: EnergyBalance, verdict: string): string | null {
  const kg = e.avgWeightKg;
  switch (verdict) {
    case 'Abnahme, langsam':
      return `Bis zu deinem Ziel darf es etwas schneller gehen: 0,5–1 % pro Woche schont noch Muskeln, etwa ${bandKcal(BAND.lose, kg)} kcal am Tag unter Verbrauch.`;
    case 'Zunahme statt Abnahme':
      return `Für dein Ziel brauchst du ein Defizit: etwa ${bandKcal(BAND.lose, kg)} kcal am Tag unter Verbrauch, am besten an Ruhetagen.`;
    case 'Abnahme, sehr schnell':
      return 'Iss etwas mehr, vor allem an Trainingstagen: 0,5–1 % pro Woche hält Muskeln und Leistung besser.';
    case 'leichte Abnahme':
    case 'leichte Zunahme':
      return `Zum Halten reichen im Schnitt etwa ${formatInt(round50(e.expenditureAvg))} kcal am Tag.`;
    case 'Aufbau, langsam':
    case 'Abnahme statt Aufbau':
      return `Für mageren Aufbau etwa ${bandKcal(BAND.gain, kg)} kcal am Tag über Verbrauch.`;
    case 'Aufbau, schnell':
      return 'Etwas weniger Überschuss: 0,25–0,5 % pro Woche baut auf, ohne viel Fett anzusetzen.';
    default:
      return null;
  }
}

/** Energy balance row (D-218): computed weight effect against the estimated expenditure. */
function energyRow(e: EnergyBalance): InsightRow {
  const { verdict, tone } = energyVerdict(e);
  const band = e.direction === null ? ([0, 0] as const) : BAND[e.direction];
  const pct = e.pctPerWeek;
  const side = e.perDay < 0 ? 'weniger' : 'mehr';
  const scaleText = e.scale === null ? '' : `, die Waage sagt ${signedKg(e.scale.measuredKg)}`;
  return {
    key: 'energy',
    name: 'Energiebilanz',
    verdict,
    tone,
    value: `${signedKg(e.kg)} rechnerisch`,
    scale: {
      min: -1.5,
      max: 1.5,
      bandMin: band[0],
      bandMax: band[1],
      value: Math.max(-1.5, Math.min(1.5, pct)),
      label: `${pct < 0 ? '−' : pct > 0 ? '+' : '±'}${Math.abs(pct).toFixed(2).replace('.', ',')} %/Wo`,
      from: '−1,5 %',
      to: '+1,5 % pro Woche',
    },
    meaning: `Gegen deinen geschätzten Verbrauch hast du im Schnitt ${formatInt(Math.abs(e.perDay))} kcal pro Tag ${side} gegessen, Gönnertage eingerechnet. Rechnerisch etwa ${formatFixed1(Math.abs(e.kg))} kg ${e.kg < 0 ? 'weniger' : 'mehr'}${scaleText}.`,
    tip: tone === 'ok' || tone === 'none' ? null : energyTip(e, verdict),
    detail: `Verbrauch Ø ${formatInt(e.expenditureAvg)} kcal = Grundumsatz ${formatInt(e.restingAvg)} × ${String(e.factor).replace('.', ',')} (${e.activityLabel}) + Training Ø ${formatInt(e.trainingAvg)} · gegessen Ø ${formatInt(e.eatenAvg)} kcal`,
  };
}

function energyHeadline(e: EnergyBalance): string {
  const { verdict } = energyVerdict(e);
  if (verdict === 'Zunahme statt Abnahme' || verdict === 'Abnahme statt Aufbau') {
    return 'Deine Energiebilanz passt nicht zu deinem Ziel.';
  }
  if (e.pctPerWeek < -1) {
    return 'Du nimmst sehr schnell ab.';
  }
  return 'Waage und Rechnung gehen auseinander.';
}

interface FocusInput {
  facts: DayFacts[];
  rows: InsightRow[];
  s: InsightSettings;
  period: Period;
  year: number;
  eatenKcalAvg: number;
  dev: number;
  kcalPerDay: number;
  allDays: readonly HistoryDay[];
  energy: EnergyBalance | null;
}

interface Block {
  key: InsightKey | null;
  headline: string;
  sentence: string;
  /** Always included when it applies (user's wish), may extend the text to four sentences. */
  keep?: boolean;
}

function buildFocus(input: FocusInput): Insights['focus'] {
  const { facts, rows, s, period, year, eatenKcalAvg, dev, kcalPerDay, energy, allDays } = input;
  const row = (k: InsightKey) => rows.find((r) => r.key === k);
  const tol = s.tolerancePct;
  const blocks: Block[] = [];

  // 4.1 Resting energy (needs all body data).
  const ree = restingEnergy(s, year);
  if (ree !== null && eatenKcalAvg < ree) {
    blocks.push({
      key: 'kcal',
      headline: 'Du isst weniger als dein Grundumsatz.',
      sentence: `Im Schnitt ${formatInt(eatenKcalAvg)} kcal, weniger als dein geschätzter Grundumsatz von ${formatInt(ree)} kcal. Iss an Trainingstagen mindestens bis zum Soll.`,
    });
  } else if (ree !== null) {
    const low = facts.find((f) => f.training && f.day.targets.kcal < ree);
    if (low !== undefined) {
      blocks.push({
        key: 'kcal',
        headline: 'Dein Soll liegt unter deinem Grundumsatz.',
        sentence: `Dein Soll für ${low.day.dayTypeName} liegt unter deinem geschätzten Grundumsatz (${formatInt(ree)} kcal). Prüf es unter Einstellungen › Tagesarten & Sollwerte.`,
      });
    }
  }

  // 4.0 Pre-workout.
  const pre = row('preworkout');
  if (pre?.tone === 'low') {
    const checked = facts.filter((f) => f.preworkoutReached !== null);
    const missed = checked.filter((f) => f.preworkoutReached === false).length;
    blocks.push({
      key: 'preworkout',
      headline: 'Vor dem Training fehlen dir Kohlenhydrate.',
      sentence: `An ${String(missed)} von ${String(checked.length)} Trainingstagen hast du das Ziel bis zum Checkpoint verfehlt. Eine Banane eine Stunde vorher reicht oft.`,
    });
  }

  // 4.0 Eve of an intensive day (needs weight). Week: the latest day; month and year only as a count (D-234).
  const eves = eveShortfalls(facts, allDays, s.bodyWeightKg);
  const eve = eves.at(-1);
  const hardDays = eveChecked(facts, allDays, s.bodyWeightKg);
  if (period === 'week' && eve !== undefined) {
    blocks.push({
      key: 'carbs',
      headline: 'Vor intensiven Tagen fehlen Kohlenhydrate.',
      sentence: `Am Tag vor ${/spiel/i.test(eve.day.dayTypeName) ? 'dem Spiel' : 'dem intensiven Tag'} am ${formatShortDay(eve.day.date)} lagen die Kohlenhydrate unter ${String(CARB_RANGE.hard[0])} g/kg. Lade schon am Vortag auf.`,
    });
  } else if (period !== 'week' && eves.length >= EVE_MIN && eves.length / hardDays >= EVE_SHARE) {
    blocks.push({
      key: 'carbs',
      headline: 'Vor intensiven Tagen fehlen Kohlenhydrate.',
      sentence: `Vor ${String(eves.length)} von ${String(hardDays)} intensiven Tagen lagen die Kohlenhydrate am Vortag unter ${String(CARB_RANGE.hard[0])} g/kg. Lade schon am Vortag auf.`,
    });
  }

  // 4.3 Training vs. rest days.
  const tr = facts.filter((f) => f.training);
  const rs = facts.filter((f) => !f.training);
  const trDev = avg(tr.map((f) => f.kcalDev));
  const rsDev = avg(rs.map((f) => f.kcalDev));
  const blocksBefore = blocks.length;
  if (tr.length >= 2 && rs.length >= 2) {
    if (trDev < -tol && rsDev > tol) {
      blocks.push({
        key: 'kcal',
        keep: true,
        headline: 'Die Kalorien landen am falschen Tag.',
        sentence: `An Trainingstagen lagst du im Schnitt ${formatInt(-trDev)} % unter Soll, an Ruhetagen ${formatInt(rsDev)} % darüber. Verschieb etwas auf die Tage mit Training.`,
      });
    } else if (trDev < -tol) {
      blocks.push({
        key: 'kcal',
        keep: true,
        headline: 'An Trainingstagen fehlt Energie.',
        sentence: `An Trainingstagen lagst du im Schnitt ${formatInt(-trDev)} % unter Soll. Eine Mahlzeit mehr vor der Einheit schließt die Lücke.`,
      });
    } else if (dev < -tol && Math.abs(trDev) <= tol && rsDev < -tol) {
      blocks.push({
        key: 'kcal',
        keep: true,
        headline: 'Unter Soll an den richtigen Tagen.',
        sentence: 'An Trainingstagen lagst du im Rahmen, unter Soll lagst du an den Ruhetagen.',
      });
    } else if (rsDev > tol) {
      blocks.push({
        key: 'kcal',
        keep: true,
        headline: 'Ruhetage über Soll.',
        sentence: `An Ruhetagen lagst du im Schnitt ${formatInt(rsDev)} % über Soll, dort reicht weniger.`,
      });
    } else if (period === 'week') {
      // Single days in the week (largest deviations).
      const worstTr = [...tr].sort((a, b) => a.kcalDev - b.kcalDev)[0];
      const worstRs = [...rs].sort((a, b) => b.kcalDev - a.kcalDev)[0];
      if (worstTr !== undefined && worstRs !== undefined && worstTr.kcalDev < -tol && worstRs.kcalDev > tol) {
        blocks.push({
          key: 'kcal',
          keep: true,
          headline: 'Die Kalorien landen am falschen Tag.',
          sentence: `Am Trainingstag ${weekday(worstTr.day.date)} lagst du ${formatInt(-worstTr.kcalDev)} % unter Soll, am Ruhetag ${weekday(worstRs.day.date)} ${formatInt(worstRs.kcalDev)} % darüber.`,
        });
      }
    }
  }

  const trainingRestSaid = blocks.length > blocksBefore;

  // Many Gönnertage (D-216): the rated values show only part of the period.
  const counted = allDays.filter(counts);
  const flexDays = counted.filter((d) => d.flexDay === true).length;
  if (counted.length >= FLEX_NOTE_MIN_DAYS && flexDays / counted.length > FLEX_NOTE_SHARE) {
    blocks.push({
      key: null,
      keep: true,
      headline: 'Viele Gönnertage.',
      sentence: `${String(flexDays)} von ${String(counted.length)} Tagen waren Gönnertage. Die Bewertung zeigt nur die übrigen Tage.`,
    });
  }

  // Energy balance only when it stands out (D-218); replaces the former deficit-rate sentence (4.2).
  if (energy !== null && energyIsNotable(energy)) {
    blocks.push({
      key: 'energy',
      keep: true,
      headline: energyHeadline(energy),
      sentence: `Im Schnitt ${formatInt(Math.abs(energy.perDay))} kcal pro Tag ${energy.perDay < 0 ? 'unter' : 'über'} deinem geschätzten Verbrauch, rechnerisch etwa ${formatFixed1(Math.abs(energy.kg))} kg ${energy.kg < 0 ? 'weniger' : 'mehr'}.`,
    });
  }

  // 4.6 / 4.5 / 4.4 / carbs
  const carbs = row('carbs');
  // One sentence per topic (D-234): the eve sentence already speaks about carbs.
  if (carbs?.tone === 'low' && pre?.tone !== 'low' && !blocks.some((b) => b.key === 'carbs')) {
    blocks.push({
      key: 'carbs',
      headline: 'An Trainingstagen fehlen Kohlenhydrate.',
      sentence: firstSentence(carbs.meaning),
    });
  }
  const sugar = row('sugar');
  if (sugar?.tone === 'high' && sugar.scale !== null) {
    blocks.push({
      key: 'sugar',
      headline: 'Der Zucker ist etwas hoch.',
      sentence: `Zucker machte ${sugar.scale.label} deiner Kalorien aus, empfohlen sind höchstens 10 %. Süßes passt am besten rund ums Training.`,
    });
  }
  const fat = row('fat');
  if (fat !== undefined && fat.tone !== 'ok') {
    blocks.push({
      key: 'fat',
      headline: fat.tone === 'low' ? 'Wenig Fett.' : 'Viel Fett.',
      sentence: firstSentence(fat.meaning),
    });
  }
  const protein = row('protein');
  if (protein?.tone === 'low') {
    blocks.push({
      key: 'protein',
      headline: 'Protein fehlt.',
      sentence: firstSentence(protein.meaning),
    });
  }
  // 4.7 Surplus, only when training days are not under their target; with a gain goal the energy row says it.
  if (dev > tol && !(tr.length > 0 && trDev < -tol) && energy?.direction !== 'gain') {
    blocks.push({
      key: 'kcal',
      headline: 'Über dem Soll.',
      sentence: `Im Schnitt ${formatInt(kcalPerDay)} kcal über Soll. An Ruhetagen reicht etwas weniger.`,
    });
  }

  // Year / month patterns (4.10, 4.11).
  const patterns =
    period === 'year'
      ? yearPatterns(input, trainingRestSaid)
      : period === 'month'
        ? monthPatterns(input)
        : [];

  const closing = period === 'year' ? yearClosing(energy) : null;
  const end = closing === null ? [] : [closing];
  // At most FOCUS_MAX sentences (D-234); the year keeps its closing and at least one pattern.
  const room = FOCUS_MAX - end.length;

  if (blocks.length === 0) {
    const base = period === 'year' ? 'Über das ganze Jahr gut versorgt.' : 'Rundum gut versorgt.';
    const sentences =
      patterns.length > 0 || closing !== null
        ? patterns.slice(0, room)
        : ['Alle Werte liegen im empfohlenen Bereich.'];
    return { headline: base, sentences: [...sentences, ...end], key: null };
  }

  const blockRoom = room - (period === 'year' ? Math.min(1, patterns.length) : 0);
  // The first block names the headline; then the blocks that must be said, then the rest, in their order.
  const indexed = blocks.map((b, i) => ({ b, i }));
  const kept = [
    ...indexed.slice(0, 1),
    ...indexed.slice(1).filter((x) => x.b.keep === true),
    ...indexed.slice(1).filter((x) => x.b.keep !== true),
  ]
    .slice(0, Math.max(1, blockRoom))
    .sort((a, b) => a.i - b.i)
    .map((x) => x.b);
  const [first] = kept;
  const sentences = [...kept.map((b) => b.sentence), ...patterns].slice(0, room);
  return { headline: first?.headline ?? '', sentences: [...sentences, ...end], key: first?.key ?? null };
}

/**
 * Intensive days whose day before had carbs below the range for hard days (ACSM 2016: 6–10 g/kg; fuelling for
 * the next day happens the day before). The day before only needs to be counted, Gönnertage included.
 */
/** Intensive days whose eve was tracked (the base of the eve count, D-234); 0 without weight. */
function eveChecked(facts: DayFacts[], allDays: readonly HistoryDay[], kg: number | null): number {
  if (kg === null) {
    return 0;
  }
  const tracked = new Set(allDays.filter(counts).map((d) => d.date));
  return facts.filter((f) => f.intensity === 'hard' && tracked.has(addDays(f.day.date, -1))).length;
}

/** The first sentence of a row's meaning, for the short form in "Das Wichtigste". */
function firstSentence(text: string): string {
  const end = text.indexOf('. ');
  return end === -1 ? text : text.slice(0, end + 1);
}

function eveShortfalls(facts: DayFacts[], allDays: readonly HistoryDay[], kg: number | null): DayFacts[] {
  if (kg === null) {
    return [];
  }
  const byDate = new Map(allDays.filter(counts).map((d) => [d.date, d]));
  return facts.filter((f) => {
    const before = byDate.get(addDays(f.day.date, -1));
    return f.intensity === 'hard' && before !== undefined && before.eaten.carbs / kg < CARB_RANGE.hard[0];
  });
}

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

function weekday(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  return WEEKDAY_NAMES[(d.getUTCDay() + 6) % 7] ?? '';
}

function yearPatterns(input: FocusInput, trainingRestSaid: boolean): string[] {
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
      const r = buildInsights(ds, s, 'month', input.year);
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
    out.push(
      `In ${String(fine)} von ${String(months.length)} Monaten lagen Vorbereitung, Kohlenhydrate, Zucker und Fett im empfohlenen Bereich.`,
    );
    const quota = months
      .map(([m, ds]) => {
        const f = ds.map((d) => factsOf(d, s)).filter((x) => x.preworkoutReached !== null);
        const hit = f.filter((x) => x.preworkoutReached === true).length;
        return { m, hit, total: f.length, q: f.length === 0 ? null : hit / f.length };
      })
      .filter((x) => x.q !== null);
    if (quota.length >= 2) {
      const sorted = [...quota].sort((a, b) => (b.q ?? 0) - (a.q ?? 0));
      const best = sorted[0];
      const worst = sorted[sorted.length - 1];
      if (best !== undefined && worst !== undefined && (best.q ?? 0) - (worst.q ?? 0) >= 0.2) {
        out.push(
          `Vor dem Training am besten versorgt warst du im ${monthName(`${best.m}-01`)} (${String(best.hit)} von ${String(best.total)} Trainingstagen), am knappsten im ${monthName(`${worst.m}-01`)} (${String(worst.hit)} von ${String(worst.total)}).`,
        );
      }
    }
    const turn = turningPoint(months, s);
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
function yearClosing(energy: EnergyBalance | null): string | null {
  if (energy === null) {
    return null;
  }
  const kgDelta = Math.abs(energy.kg);
  return `Rechnerisch entspricht deine Energiebilanz im Jahr etwa ${formatFixed1(kgDelta)} kg ${energy.kg < 0 ? 'weniger' : 'mehr'}${kgDelta < 1 ? ', also praktisch gehalten' : ''}.`;
}

function monthPatterns(input: FocusInput): string[] {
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
