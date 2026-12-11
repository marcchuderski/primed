/** "Das Wichtigste": blocks by priority, at most FOCUS_MAX short sentences per period (D-215, D-234). */
import { formatFixed1, formatInt } from './format.ts';
import { energyIsNotable } from './energy.ts';
import { addDays, counts, type HistoryDay } from './history.ts';
import { formatShortDay } from './pastDay.ts';
import {
  FLEX_NOTE_SHARE,
  FLEX_NOTE_MIN_DAYS,
  FOCUS_MAX,
  EVE_MIN,
  EVE_SHARE,
  CARB_RANGE,
  restingEnergy,
  avg,
  weekday,
  type DayFacts,
  type FocusInput,
  type InsightKey,
  type Insights,
} from './insightsBase.ts';
import { energyHeadline } from './insightRows.ts';
import { yearPatterns, yearClosing, monthPatterns } from './insightPatterns.ts';

interface Block {
  key: InsightKey | null;
  headline: string;
  sentence: string;
  /** Always included when it applies (user's wish), may extend the text to four sentences. */
  keep?: boolean;
}

export function buildFocus(input: FocusInput): Insights['focus'] {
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

/**
 * Intensive days whose day before had carbs below the range for hard days (ACSM 2016: 6–10 g/kg; fuelling for
 * the next day happens the day before). The day before only needs to be counted, Gönnertage included.
 */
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
