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
import { formatInt } from './format.ts';
import { classifyBalance, counts, isoWeek, monthName, type HistoryDay } from './history.ts';
import { toLogicalMinute } from './time.ts';
import type { CheckpointRule } from './types.ts';

export type Tone = 'ok' | 'low' | 'high' | 'none';
export type InsightKey = 'preworkout' | 'carbs' | 'sugar' | 'fat' | 'protein' | 'kcal';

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
}

export type Period = 'week' | 'month' | 'year';

/** The card needs at least three counted days; fewer would be chance. */
export const MIN_DAYS = 3;
/** A pre-workout target counts as reached at 90 % of its carbs. */
const PREWORKOUT_REACHED = 0.9;
/** Share of days in range for "passt". */
const MOSTLY = 0.8;
const KCAL_PER_KG = 7700;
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

const dec1 = (x: number): string => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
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
 * Everything about a period, or null below MIN_DAYS counted days. `year` is the current calendar year (for the age).
 */
export function buildInsights(
  allDays: readonly HistoryDay[],
  s: InsightSettings,
  period: Period,
  year: number,
): Insights | null {
  const days = allDays.filter(counts);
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
    kcalRow(dev, (eaten.kcal - target.kcal) / n, tol),
  ];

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
    value: `Ø ${formatInt(avgG)} g · ${dec1(value)} g/kg`,
    scale: {
      min: 0,
      max: 10,
      bandMin: r[0],
      bandMax: r[1],
      value,
      label: dec1(value),
      from: '0',
      to: '10 g/kg',
    },
    meaning:
      `${where[0]?.toUpperCase() ?? ''}${where.slice(1)} ${dec1(value)} g pro kg, empfohlen sind ${range(r)} g/kg für diese Belastung (ACSM).` +
      (restAvg === null ? '' : ` An Ruhetagen ${dec1(restAvg)} g/kg, empfohlen ${range(CARB_RANGE.rest)}.`),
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
    value: `Ø ${formatInt(avgG)} g · ${dec1(gkg)} g/kg`,
    scale: {
      min: 0,
      max: 3,
      bandMin: PROTEIN_RANGE[0],
      bandMax: PROTEIN_RANGE[1],
      value: Math.min(gkg, 3),
      label: dec1(gkg),
      from: '0',
      to: '3 g/kg',
    },
    meaning:
      gkg < PROTEIN_RANGE[0]
        ? `Mit ${dec1(gkg)} g pro kg liegst du unter den 1,2–2,0 g/kg, die für Sportler empfohlen werden. Für Muskelaufbau und Regeneration fehlt dir Protein.`
        : gkg > PROTEIN_RANGE[1]
          ? `${dec1(gkg)} g pro kg ist mehr als die üblichen 1,2–2,0 g/kg. Bei gesunden Sportlern sind keine Nachteile bekannt; im Defizit hilft es, Muskeln zu halten.`
          : `${dec1(gkg)} g pro kg, im empfohlenen Bereich von 1,2–2,0 g/kg für Sportler (ACSM, ISSN).`,
    tip:
      tone === 'low'
        ? '20–40 g Protein pro Mahlzeit, zum Beispiel Skyr, Quark oder ein Shake nach dem Training.'
        : null,
  };
}

function kcalRow(dev: number, perDay: number, tol: number): InsightRow {
  const label = classifyBalance(dev, tol);
  const tone: Tone = Math.abs(dev) <= tol ? 'ok' : dev < 0 ? 'low' : 'high';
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
        : `Im Schnitt ${formatInt(Math.abs(perDay))} kcal ${side} deinem Soll: ${label}. Unter Soll ist kein Fehler, wenn du gerade abnehmen willst.`,
    tip: null,
  };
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
}

interface Block {
  key: InsightKey | null;
  headline: string;
  sentence: string;
  /** Always included when it applies (user's wish), may extend the text to four sentences. */
  keep?: boolean;
}

function buildFocus(input: FocusInput): Insights['focus'] {
  const { facts, rows, s, period, year, eatenKcalAvg, dev, kcalPerDay } = input;
  const row = (k: InsightKey) => rows.find((r) => r.key === k);
  const tol = s.tolerancePct;
  const blocks: Block[] = [];

  // 4.1 Resting energy (needs all body data).
  const ree = restingEnergy(s, year);
  if (ree !== null && eatenKcalAvg < ree) {
    blocks.push({
      key: 'kcal',
      headline: 'Du isst weniger als dein Grundumsatz.',
      sentence: `Im Schnitt hast du ${formatInt(eatenKcalAvg)} kcal gegessen, weniger als dein geschätzter Grundumsatz von ${formatInt(ree)} kcal. Mit Training ist das auf Dauer zu wenig für Leistung, Hormone und Knochen; iss an Trainingstagen mindestens bis zum Soll.`,
    });
  } else if (ree !== null) {
    const low = facts.find((f) => f.training && f.day.targets.kcal < ree);
    if (low !== undefined) {
      blocks.push({
        key: 'kcal',
        headline: 'Dein Soll liegt unter deinem Grundumsatz.',
        sentence: `Dein Soll für ${low.day.dayTypeName} liegt unter deinem geschätzten Grundumsatz (${formatInt(ree)} kcal). Prüf deine Richtwerte unter Einstellungen › Tagesarten & Sollwerte.`,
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
      sentence: `An ${String(missed)} von ${String(checked.length)} Trainingstagen hast du das Ziel bis zum Checkpoint verfehlt. 1–4 g Kohlenhydrate pro kg in den 1–4 Stunden davor halten die Speicher voll; eine Banane oder ein Brötchen mit Honig eine Stunde vorher reicht oft.`,
    });
  }

  // 4.3 Training vs. rest days.
  const tr = facts.filter((f) => f.training);
  const rs = facts.filter((f) => !f.training);
  if (tr.length >= 2 && rs.length >= 2) {
    const trDev = avg(tr.map((f) => f.kcalDev));
    const rsDev = avg(rs.map((f) => f.kcalDev));
    if (trDev < -tol && rsDev > tol) {
      blocks.push({
        key: 'kcal',
        keep: true,
        headline: 'Die Kalorien landen am falschen Tag.',
        sentence: `An Trainingstagen lagst du im Schnitt ${formatInt(-trDev)} % unter Soll, an Ruhetagen ${formatInt(rsDev)} % darüber. Verschieb etwas vom Ruhetag auf den Tag mit Training, am einfachsten als Kohlenhydrate vor der Einheit.`,
      });
    } else if (trDev < -tol) {
      blocks.push({
        key: 'kcal',
        keep: true,
        headline: 'An Trainingstagen fehlt Energie.',
        sentence: `An Trainingstagen lagst du im Schnitt ${formatInt(-trDev)} % unter Soll, gerade dort brauchst du die Energie. Eine zusätzliche kohlenhydratreiche Mahlzeit 2–3 Stunden vor der Einheit schließt die Lücke.`,
      });
    } else if (dev < -tol && Math.abs(trDev) <= tol && rsDev < -tol) {
      blocks.push({
        key: 'kcal',
        keep: true,
        headline: 'Defizit an den richtigen Tagen.',
        sentence:
          'An Trainingstagen lagst du im Rahmen, das Defizit kommt von den Ruhetagen. So bleibt die Energie fürs Training erhalten.',
      });
    } else if (rsDev > tol) {
      blocks.push({
        key: 'kcal',
        keep: true,
        headline: 'Ruhetage über Soll.',
        sentence: `An Ruhetagen lagst du im Schnitt ${formatInt(rsDev)} % über Soll. Dort reicht weniger, vor allem weniger Kohlenhydrate.`,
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
          sentence: `Am Trainingstag ${weekday(worstTr.day.date)} lagst du ${formatInt(-worstTr.kcalDev)} % unter Soll, am Ruhetag ${weekday(worstRs.day.date)} ${formatInt(worstRs.kcalDev)} % darüber. Die Kalorien sind eher am falschen Tag gelandet: Verschieb etwas vom Ruhetag auf den Tag mit Training.`,
        });
      }
    }
  }

  // 4.2 Deficit rate (needs weight).
  const belowRee = blocks.some((b) => b.headline.includes('Grundumsatz'));
  if (s.bodyWeightKg !== null && dev < -tol && period !== 'year' && !belowRee) {
    const rate = ((-kcalPerDay * 7) / KCAL_PER_KG / s.bodyWeightKg) * 100;
    blocks.push({
      key: 'kcal',
      keep: true,
      headline: rate > 1 ? 'Dein Defizit ist sehr groß.' : 'Ein Defizit, das Muskeln schont.',
      sentence:
        rate > 1
          ? `Rechnerisch wären das etwa ${dec1(rate)} % deines Körpergewichts pro Woche, mehr als die empfohlenen 0,5–1 %. Das kostet leicht Muskeln und Leistung; ein etwas kleineres Defizit hält beides besser.`
          : `Rechnerisch verlierst du so etwa ${dec1(rate)} % deines Körpergewichts pro Woche, ein Tempo, bei dem Muskeln gut erhalten bleiben.`,
    });
  }

  // 4.6 / 4.5 / 4.4 / carbs
  const carbs = row('carbs');
  if (carbs?.tone === 'low' && pre?.tone !== 'low') {
    blocks.push({
      key: 'carbs',
      headline: 'An Trainingstagen fehlen Kohlenhydrate.',
      sentence: carbs.meaning,
    });
  }
  const sugar = row('sugar');
  if (sugar?.tone === 'high' && sugar.scale !== null) {
    blocks.push({
      key: 'sugar',
      headline: 'Der Zucker ist etwas hoch.',
      sentence: `Zucker machte ${sugar.scale.label} deiner Kalorien aus, empfohlen sind höchstens 10 % freier Zucker (Zucker aus Milch und Obst zählt dort nicht mit). Süßes rund ums Training ist sinnvoll, im Rest des Tages lohnt sich der Tausch gegen Vollkorn und Obst.`,
    });
  }
  const fat = row('fat');
  if (fat !== undefined && fat.tone !== 'ok') {
    blocks.push({
      key: 'fat',
      headline: fat.tone === 'low' ? 'Wenig Fett.' : 'Viel Fett.',
      sentence: fat.meaning,
    });
  }
  const protein = row('protein');
  if (protein?.tone === 'low') {
    blocks.push({
      key: 'protein',
      headline: 'Protein fehlt.',
      sentence: `${protein.meaning} ${protein.tip ?? ''}`.trim(),
    });
  }
  if (dev > tol && !blocks.some((b) => b.headline.includes('Trainingstag'))) {
    blocks.push({
      key: 'kcal',
      headline: 'Über dem Soll.',
      sentence: `Im Schnitt ${formatInt(kcalPerDay)} kcal über Soll. Wenn du gerade aufbauen willst, passt das; sonst reicht es, an Ruhetagen etwas weniger zu essen.`,
    });
  }

  // Year / month patterns (4.10, 4.11).
  const patterns = period === 'year' ? yearPatterns(input) : period === 'month' ? monthPatterns(input) : [];

  if (blocks.length === 0) {
    const base = period === 'year' ? 'Über das ganze Jahr gut versorgt.' : 'Rundum gut versorgt.';
    const sentences =
      patterns.length > 0
        ? patterns
        : ['Alle Werte liegen im empfohlenen Bereich. Genau so versorgst du Training und Regeneration gut.'];
    return { headline: base, sentences: sentences.slice(0, 4), key: null };
  }

  const kept = blocks.filter((b, i) => i < 3 || b.keep === true).slice(0, 4);
  const [first] = kept;
  const sentences = [...kept.map((b) => b.sentence), ...patterns].slice(0, period === 'year' ? 5 : 4);
  return { headline: first?.headline ?? '', sentences, key: first?.key ?? null };
}

function weekday(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  return WEEKDAY_NAMES[(d.getUTCDay() + 6) % 7] ?? '';
}

function yearPatterns(input: FocusInput): string[] {
  const { s, allDays } = input;
  const byMonth = new Map<string, HistoryDay[]>();
  for (const d of allDays.filter(counts)) {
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
          (x) => x.key === 'kcal' || x.key === 'protein' || x.tone === 'ok' || x.tone === 'none',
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
    const share = (ds: HistoryDay[]) => {
      const kcal = ds.reduce((a, d) => a + d.eaten.kcal, 0);
      return kcal > 0 ? (ds.reduce((a, d) => a + d.eaten.sugar, 0) * 4 * 100) / kcal : 0;
    };
    const summer = months.filter(([m]) => ['06', '07', '08'].includes(m.slice(5, 7))).flatMap(([, ds]) => ds);
    const others = months
      .filter(([m]) => !['06', '07', '08'].includes(m.slice(5, 7)))
      .flatMap(([, ds]) => ds);
    if (summer.length >= 10 && others.length >= 10 && Math.abs(share(summer) - share(others)) >= 3) {
      out.push(
        `Im Sommer lag der Zucker bei ${formatInt(share(summer))} % der Kalorien, im Rest des Jahres bei ${formatInt(share(others))} %.`,
      );
    }
  }
  if (s.bodyWeightKg !== null) {
    const balance = input.kcalPerDay * allDays.filter(counts).length;
    const kgDelta = Math.abs(balance) / KCAL_PER_KG;
    out.push(
      `Rechnerisch entspricht deine Jahresbilanz etwa ${dec1(kgDelta)} kg ${balance < 0 ? 'weniger' : 'mehr'}${kgDelta < 1 ? ', also praktisch gehalten' : ''}.`,
    );
  }
  return out;
}

function monthPatterns(input: FocusInput): string[] {
  const { s, allDays } = input;
  const byWeek = new Map<number, DayFacts[]>();
  for (const d of allDays.filter(counts)) {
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
  if (best === undefined || worst === undefined || worst.missed === 0 || best.w === worst.w) {
    return [];
  }
  return [
    `Am besten versorgt warst du in KW ${String(best.w)}, am knappsten in KW ${String(worst.w)}: Dort fehlten vor ${String(worst.missed)} ${worst.missed === 1 ? 'Einheit' : 'Einheiten'} die Kohlenhydrate.`,
  ];
}
