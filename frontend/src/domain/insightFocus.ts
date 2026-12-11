/** "Das Wichtigste": findings by relevance, at most FOCUS_MAX short sentences per period (D-215, D-234, D-249). */
import { formatFixed1, formatInt } from './format.ts';
import { directionOf, energyIsNotable } from './energy.ts';
import { addDays, counts, summarize, type HistoryDay } from './history.ts';
import { HIGH_FROM_PCT, MIN_COVERAGE_PCT } from './processing.ts';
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
  type InsightRow,
  type Insights,
} from './insightsBase.ts';
import { energyHeadline, energyShort } from './insightRows.ts';
import { yearPatterns, yearClosing, monthPatterns } from './insightPatterns.ts';

interface Block {
  key: InsightKey | null;
  /** Headline of the week, which stays concrete (D-234). */
  headline: string;
  /** The same finding as a short phrase for the verdict of a month or year ("…, aber viel Hochverarbeitetes."). */
  short: string;
  sentence: string;
  /** Relevance = weight of the topic × extent (D-249); the highest leads. */
  score: number;
}

/**
 * Weight of a topic for health and goal (D-249): resting energy first (safety), then the energy balance against
 * the goal, protein, processing, kcal on the wrong days, sugar, carbs before training or on the eve, fat.
 */
const WEIGHT = {
  ree: 100,
  reeTarget: 7,
  energy: 6,
  protein: 5,
  processing: 4,
  kcalDays: 4,
  surplus: 3.5,
  sugar: 3,
  flex: 2.5,
  carbs: 2.5,
  fat: 2,
  restUnder: 1.5,
} as const;

/** Extent of a finding, 0.3 (just off) … 1 (far off or on most days). */
const extent = (x: number): number => Math.max(0.3, Math.min(1, x));

/** How far a row's value lies outside its band, as extent: half a band width off counts as far off. */
function rowExtent(row: InsightRow): number {
  const sc = row.scale;
  if (sc === null) {
    return 0.5;
  }
  const width = Math.max(1e-9, sc.bandMax - sc.bandMin);
  const off = sc.value < sc.bandMin ? sc.bandMin - sc.value : Math.max(0, sc.value - sc.bandMax);
  return extent(0.3 + (off / width) * 1.4);
}

/** Month and year mention pre-workout carbs only from this share of missed sessions on (D-249). */
export const PREWORKOUT_FOCUS_SHARE = 0.5;
/** Share of rated days in the kcal range for "Starker" / "Solider" month or year (D-249). */
const STRONG_SHARE = 0.8;
const SOLID_SHARE = 0.6;

export function buildFocus(input: FocusInput): Insights['focus'] {
  const { facts, rows, s, period, year, eatenKcalAvg, dev, kcalPerDay, energy, allDays, processing } = input;
  const row = (k: InsightKey) => rows.find((r) => r.key === k);
  const tol = s.tolerancePct;
  const blocks: Block[] = [];

  // 4.1 Resting energy (needs all body data).
  const ree = restingEnergy(s, year);
  if (ree !== null && eatenKcalAvg < ree) {
    blocks.push({
      key: 'kcal',
      headline: 'Du isst weniger als dein Grundumsatz.',
      short: 'du isst weniger als dein Grundumsatz',
      sentence: `Im Schnitt ${formatInt(eatenKcalAvg)} kcal, weniger als dein geschätzter Grundumsatz von ${formatInt(ree)} kcal. Iss an Trainingstagen mindestens bis zum Soll.`,
      score: WEIGHT.ree,
    });
  } else if (ree !== null) {
    const low = facts.find((f) => f.training && f.day.targets.kcal < ree);
    if (low !== undefined) {
      blocks.push({
        key: 'kcal',
        headline: 'Dein Soll liegt unter deinem Grundumsatz.',
        short: 'dein Soll liegt unter dem Grundumsatz',
        sentence: `Dein Soll für ${low.day.dayTypeName} liegt unter deinem geschätzten Grundumsatz (${formatInt(ree)} kcal). Prüf es unter Einstellungen › Tagesarten & Sollwerte.`,
        score: WEIGHT.reeTarget,
      });
    }
  }

  // 4.0 Pre-workout. The week names it as soon as the row is low; month and year only when at least half of the
  // sessions missed it, otherwise it stays in its row (D-249).
  const pre = row('preworkout');
  const checked = facts.filter((f) => f.preworkoutReached !== null);
  const missed = checked.filter((f) => f.preworkoutReached === false).length;
  const missedShare = checked.length === 0 ? 0 : missed / checked.length;
  const preSaid = pre?.tone === 'low' && (period === 'week' || missedShare >= PREWORKOUT_FOCUS_SHARE);
  if (preSaid) {
    blocks.push({
      key: 'preworkout',
      headline: 'Vor dem Training fehlen dir Kohlenhydrate.',
      short: 'vor dem Training fehlen oft Kohlenhydrate',
      sentence: `An ${String(missed)} von ${String(checked.length)} Trainingstagen hast du das Ziel bis zum Checkpoint verfehlt. Eine Banane eine Stunde vorher reicht oft.`,
      score: WEIGHT.carbs * extent(missedShare),
    });
  }

  // 4.0 Eve of an intensive day (needs weight). Week: the latest day; month and year only as a count (D-234).
  const eves = eveShortfalls(facts, allDays, s.bodyWeightKg);
  const eve = eves.at(-1);
  const hardDays = eveChecked(facts, allDays, s.bodyWeightKg);
  const eveBlock = {
    key: 'carbs' as const,
    headline: 'Vor intensiven Tagen fehlen Kohlenhydrate.',
    short: 'vor intensiven Tagen fehlen Kohlenhydrate',
  };
  if (period === 'week' && eve !== undefined) {
    blocks.push({
      ...eveBlock,
      sentence: `Am Tag vor ${/spiel/i.test(eve.day.dayTypeName) ? 'dem Spiel' : 'dem intensiven Tag'} am ${formatShortDay(eve.day.date)} lagen die Kohlenhydrate unter ${String(CARB_RANGE.hard[0])} g/kg. Lade schon am Vortag auf.`,
      score: WEIGHT.carbs * 0.6,
    });
  } else if (period !== 'week' && eves.length >= EVE_MIN && eves.length / hardDays >= EVE_SHARE) {
    blocks.push({
      ...eveBlock,
      sentence: `Vor ${String(eves.length)} von ${String(hardDays)} intensiven Tagen lagen die Kohlenhydrate am Vortag unter ${String(CARB_RANGE.hard[0])} g/kg. Lade schon am Vortag auf.`,
      score: WEIGHT.carbs * extent(eves.length / hardDays),
    });
  }

  // 4.3 Training vs. rest days.
  const tr = facts.filter((f) => f.training);
  const rs = facts.filter((f) => !f.training);
  const trDev = avg(tr.map((f) => f.kcalDev));
  const rsDev = avg(rs.map((f) => f.kcalDev));
  const blocksBefore = blocks.length;
  const offBy = (x: number) => extent(Math.abs(x) / (2 * Math.max(1, tol)));
  if (tr.length >= 2 && rs.length >= 2) {
    if (trDev < -tol && rsDev > tol) {
      blocks.push({
        key: 'kcal',
        headline: 'Die Kalorien landen am falschen Tag.',
        short: 'die Kalorien landen am falschen Tag',
        sentence: `An Trainingstagen lagst du im Schnitt ${formatInt(-trDev)} % unter Soll, an Ruhetagen ${formatInt(rsDev)} % darüber. Verschieb etwas auf die Tage mit Training.`,
        score: WEIGHT.kcalDays * offBy((rsDev - trDev) / 2),
      });
    } else if (trDev < -tol) {
      blocks.push({
        key: 'kcal',
        headline: 'An Trainingstagen fehlt Energie.',
        short: 'an Trainingstagen fehlt Energie',
        sentence: `An Trainingstagen lagst du im Schnitt ${formatInt(-trDev)} % unter Soll. Eine Mahlzeit mehr vor der Einheit schließt die Lücke.`,
        score: WEIGHT.kcalDays * offBy(trDev),
      });
    } else if (dev < -tol && Math.abs(trDev) <= tol && rsDev < -tol) {
      blocks.push({
        key: 'kcal',
        headline: 'Unter Soll an den richtigen Tagen.',
        short: 'unter Soll nur an Ruhetagen',
        sentence: 'An Trainingstagen lagst du im Rahmen, unter Soll lagst du an den Ruhetagen.',
        score: WEIGHT.restUnder * offBy(rsDev),
      });
    } else if (rsDev > tol) {
      blocks.push({
        key: 'kcal',
        headline: 'Ruhetage über Soll.',
        short: 'Ruhetage über Soll',
        sentence: `An Ruhetagen lagst du im Schnitt ${formatInt(rsDev)} % über Soll, dort reicht weniger.`,
        score: WEIGHT.kcalDays * 0.8 * offBy(rsDev),
      });
    } else if (period === 'week') {
      // Single days in the week (largest deviations).
      const worstTr = [...tr].sort((a, b) => a.kcalDev - b.kcalDev)[0];
      const worstRs = [...rs].sort((a, b) => b.kcalDev - a.kcalDev)[0];
      if (worstTr !== undefined && worstRs !== undefined && worstTr.kcalDev < -tol && worstRs.kcalDev > tol) {
        blocks.push({
          key: 'kcal',
          headline: 'Die Kalorien landen am falschen Tag.',
          short: 'die Kalorien landen am falschen Tag',
          sentence: `Am Trainingstag ${weekday(worstTr.day.date)} lagst du ${formatInt(-worstTr.kcalDev)} % unter Soll, am Ruhetag ${weekday(worstRs.day.date)} ${formatInt(worstRs.kcalDev)} % darüber.`,
          score: WEIGHT.kcalDays * 0.6,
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
      headline: 'Viele Gönnertage.',
      short: 'viele Gönnertage',
      sentence: `${String(flexDays)} von ${String(counted.length)} Tagen waren Gönnertage. Die Bewertung zeigt nur die übrigen Tage.`,
      score: WEIGHT.flex * extent((flexDays / counted.length) * 2),
    });
  }

  // Energy balance only when it stands out (D-218); replaces the former deficit-rate sentence (4.2).
  if (energy !== null && energyIsNotable(energy)) {
    blocks.push({
      key: 'energy',
      headline: energyHeadline(energy),
      short: energyShort(energy),
      sentence: `Im Schnitt ${formatInt(Math.abs(energy.perDay))} kcal pro Tag ${energy.perDay < 0 ? 'unter' : 'über'} deinem geschätzten Verbrauch, rechnerisch etwa ${formatFixed1(Math.abs(energy.kg))} kg ${energy.kg < 0 ? 'weniger' : 'mehr'}.`,
      score: WEIGHT.energy,
    });
  }

  const protein = row('protein');
  if (protein?.tone === 'low') {
    blocks.push({
      key: 'protein',
      headline: 'Protein fehlt.',
      short: 'zu wenig Protein',
      sentence: firstSentence(protein.meaning),
      score: WEIGHT.protein * rowExtent(protein),
    });
  }

  // Processing (17.4): only a high share with enough data; the row says the rest.
  if (processing !== null && processing.level === 'high' && processing.coveragePct >= MIN_COVERAGE_PCT) {
    blocks.push({
      key: 'processing',
      headline: 'Viel Hochverarbeitetes.',
      short: 'viel Hochverarbeitetes',
      sentence: `${String(processing.upfPct)} % deiner Kalorien kamen aus hochverarbeiteten Lebensmitteln, ab ${String(HIGH_FROM_PCT)} % gilt als viel. Ein Fertigprodukt am Tag weniger senkt den Anteil am schnellsten.`,
      score: WEIGHT.processing * extent(0.6 + (processing.upfPct - HIGH_FROM_PCT) / 40),
    });
  }

  // 4.6 / 4.5 / 4.4 / carbs
  const carbs = row('carbs');
  // One sentence per topic (D-234): the eve sentence already speaks about carbs.
  if (carbs?.tone === 'low' && !preSaid && !blocks.some((b) => b.key === 'carbs')) {
    blocks.push({
      key: 'carbs',
      headline: 'An Trainingstagen fehlen Kohlenhydrate.',
      short: 'an Trainingstagen fehlen Kohlenhydrate',
      sentence: firstSentence(carbs.meaning),
      score: WEIGHT.carbs * rowExtent(carbs),
    });
  }
  const sugar = row('sugar');
  if (sugar?.tone === 'high' && sugar.scale !== null) {
    blocks.push({
      key: 'sugar',
      headline: 'Der Zucker ist etwas hoch.',
      short: 'etwas viel Zucker',
      sentence: `Zucker machte ${sugar.scale.label} deiner Kalorien aus, empfohlen sind höchstens 10 %. Süßes passt am besten rund ums Training.`,
      score: WEIGHT.sugar * rowExtent(sugar),
    });
  }
  const fat = row('fat');
  if (fat !== undefined && fat.tone !== 'ok' && fat.tone !== 'none') {
    blocks.push({
      key: 'fat',
      headline: fat.tone === 'low' ? 'Wenig Fett.' : 'Viel Fett.',
      short: fat.tone === 'low' ? 'wenig Fett' : 'viel Fett',
      sentence: firstSentence(fat.meaning),
      score: WEIGHT.fat * rowExtent(fat),
    });
  }
  // 4.7 Surplus, only when training days are not under their target; with a gain goal the energy row says it.
  if (dev > tol && !(tr.length > 0 && trDev < -tol) && energy?.direction !== 'gain') {
    blocks.push({
      key: 'kcal',
      headline: 'Über dem Soll.',
      short: 'über dem Soll',
      sentence: `Im Schnitt ${formatInt(kcalPerDay)} kcal über Soll. An Ruhetagen reicht etwas weniger.`,
      score: WEIGHT.surplus * offBy(dev),
    });
  }

  // Most relevant first (D-249); equal scores keep the order above.
  const ranked = blocks
    .map((b, i) => ({ b, i }))
    .sort((a, b) => b.b.score - a.b.score || a.i - b.i)
    .map((x) => x.b);

  // The year closes with the weight effect (D-218), unless the energy finding leads and says it already.
  const energyLeads = ranked.slice(0, FOCUS_MAX - 1).some((b) => b.key === 'energy');
  const closing = period === 'year' && !energyLeads ? yearClosing(energy) : null;
  const end = closing === null ? [] : [closing];
  // At most FOCUS_MAX sentences (D-234); the year keeps its closing and at least one pattern.
  const room = FOCUS_MAX - end.length;

  // Carb patterns only when carbs are one of the findings said (D-249).
  // The year keeps one place for a pattern, so its findings get one place less.
  const findingRoom = Math.max(1, period === 'year' ? room - 1 : room);
  const carbsSaidFirst = ranked
    .slice(0, findingRoom)
    .some((b) => b.key === 'preworkout' || b.key === 'carbs');
  const patterns =
    period === 'year'
      ? yearPatterns(input, trainingRestSaid, carbsSaidFirst)
      : period === 'month' && carbsSaidFirst
        ? monthPatterns(input)
        : [];

  const blockRoom = Math.max(1, room - (period === 'year' ? Math.min(1, patterns.length) : 0));
  const kept = ranked.slice(0, blockRoom);
  const first = kept[0];
  const sentences =
    first === undefined && patterns.length === 0 && closing === null
      ? ['Alle Werte liegen im empfohlenen Bereich.']
      : [...kept.map((b) => b.sentence), ...patterns].slice(0, room);
  const headline =
    period === 'week' ? (first?.headline ?? 'Rundum gut versorgt.') : periodHeadline(period, input, first);
  return { headline, sentences: [...sentences, ...end], key: first?.key ?? null };
}

/**
 * Month and year start with a verdict of the whole period (D-249): "Starker", "Solider" or "Durchwachsener" by the
 * share of rated days within the kcal range, then the most relevant finding, or without one the Primed-Tage.
 * Eating below the resting energy keeps its own headline (safety).
 */
function periodHeadline(period: 'month' | 'year', input: FocusInput, first: Block | undefined): string {
  if (first !== undefined && first.score >= WEIGHT.ree) {
    return first.headline;
  }
  const { s, allDays, rows } = input;
  const gaining = directionOf(s.bodyWeightKg, s.goalWeightKg ?? null) === 'gain';
  const sum = summarize([...allDays], s.tolerancePct, gaining);
  const share = sum.rated.days === 0 ? 0 : sum.ok / sum.rated.days;
  const proteinOk = rows.find((r) => r.key === 'protein')?.tone !== 'low';
  const level = share >= STRONG_SHARE && proteinOk ? 'strong' : share >= SOLID_SHARE ? 'solid' : 'mixed';
  const word = {
    month: { strong: 'Starker Monat', solid: 'Solider Monat', mixed: 'Durchwachsener Monat' },
    year: { strong: 'Starkes Jahr', solid: 'Solides Jahr', mixed: 'Durchwachsenes Jahr' },
  }[period][level];
  if (first !== undefined) {
    return level === 'mixed' ? `${word}: ${first.short}.` : `${word}, aber ${first.short}.`;
  }
  return `${word}: ${String(sum.primed)} von ${String(sum.rated.days)} Tagen Primed.`;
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
