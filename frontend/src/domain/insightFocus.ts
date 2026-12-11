/** "Das Wichtigste": findings by relevance, at most FOCUS_MAX short sentences per period (D-215, D-234, D-249). */
import { formatInt } from './format.ts';
import { directionOf, energyIsNotable, energyVerdict, type EnergyBalance } from './energy.ts';
import { addDays, counts, isoWeekday, monthName, summarize, type HistoryDay } from './history.ts';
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
  type Period,
} from './insightsBase.ts';
import { energyHeadline, energyShort } from './insightRows.ts';
import { yearPatterns, monthPatterns } from './insightPatterns.ts';
import type { CompareTopic } from './insightCompare.ts';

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
/**
 * Verdict of a period by the share of rated days within the kcal range (D-249): from 90 % with protein fine and at
 * least 70 % Primed-Tage "Ausgezeichnet", from 80 % with protein fine "Stark", from 60 % "Solide", from 40 %
 * "Durchwachsen", below "Schwierig".
 */
const EXCELLENT_SHARE = 0.9;
const EXCELLENT_PRIMED = 0.7;
const STRONG_SHARE = 0.8;
const SOLID_SHARE = 0.6;
const MIXED_SHARE = 0.4;
/** A running month below this many rated days is a "Start" (D-249). */
const START_DAYS = 10;
/** The positive headline names the Primed-Tage from this share on (D-249). */
const PRIMED_NAME_SHARE = 0.5;

type Level = 'excellent' | 'strong' | 'solid' | 'mixed' | 'hard';
const GOOD: readonly Level[] = ['excellent', 'strong', 'solid'];
const VERDICT: Record<Period, Record<Level, string>> = {
  week: {
    excellent: 'Ausgezeichnete Woche',
    strong: 'Starke Woche',
    solid: 'Solide Woche',
    mixed: 'Durchwachsene Woche',
    hard: 'Schwierige Woche',
  },
  month: {
    excellent: 'Ausgezeichneter Monat',
    strong: 'Starker Monat',
    solid: 'Solider Monat',
    mixed: 'Durchwachsener Monat',
    hard: 'Schwieriger Monat',
  },
  year: {
    excellent: 'Ausgezeichnetes Jahr',
    strong: 'Starkes Jahr',
    solid: 'Solides Jahr',
    mixed: 'Durchwachsenes Jahr',
    hard: 'Schwieriges Jahr',
  },
};

export function buildFocus(input: FocusInput): Insights['focus'] {
  const { facts, rows, s, period, year, eatenKcalAvg, dev, energy, allDays, processing } = input;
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
      sentence: `Im Schnitt ${formatInt(eatenKcalAvg)} kcal, weniger als dein geschätzter Grundumsatz von ${formatInt(ree)} kcal. Auf Dauer kostet das Muskeln und Leistung, iss an Trainingstagen mindestens bis zum Soll.`,
      score: WEIGHT.ree,
    });
  } else if (ree !== null) {
    const low = facts.find((f) => f.training && f.day.targets.kcal < ree);
    if (low !== undefined) {
      blocks.push({
        key: 'kcal',
        headline: 'Dein Soll liegt unter deinem Grundumsatz.',
        short: 'dein Soll liegt unter dem Grundumsatz',
        sentence: `Dein Soll für ${low.day.dayTypeName} liegt unter deinem geschätzten Grundumsatz (${formatInt(ree)} kcal). An diesen Tagen fehlt Energie für Training und Erholung, prüf es unter Einstellungen › Tagesarten & Sollwerte.`,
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
      sentence: missedWhen(checked, period),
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
      sentence: energySentence(energy),
      score: WEIGHT.energy,
    });
  }

  const protein = row('protein');
  if (protein?.tone === 'low') {
    blocks.push({
      key: 'protein',
      headline: 'Protein fehlt.',
      short: 'zu wenig Protein',
      sentence: proteinSentence(facts),
      score: WEIGHT.protein * rowExtent(protein),
    });
  }

  // Processing (17.4): only a high share with enough data; the row says the rest.
  if (processing !== null && processing.level === 'high' && processing.coveragePct >= MIN_COVERAGE_PCT) {
    blocks.push({
      key: 'processing',
      headline: 'Viel Hochverarbeitetes.',
      short: 'viel Hochverarbeitetes',
      sentence:
        `Mehr als ${String(HIGH_FROM_PCT)} % deiner Kalorien kamen aus Fertigprodukten und anderem Hochverarbeiteten.` +
        (dev > tol
          ? ' Das passt zum Überschuss: Damit isst man leicht mehr, als man merkt.'
          : ' Am schnellsten sinkt der Anteil, wenn du die größten Quellen gezielt tauschst.'),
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
      sentence: carbsSentence(tr),
      score: WEIGHT.carbs * rowExtent(carbs),
    });
  }
  const sugar = row('sugar');
  if (sugar?.tone === 'high' && sugar.scale !== null) {
    blocks.push({
      key: 'sugar',
      headline: 'Der Zucker ist etwas hoch.',
      short: 'etwas viel Zucker',
      sentence: shareSentence('Zucker', true, tr, rs, (d) => d.eaten.sugar * 4),
      score: WEIGHT.sugar * rowExtent(sugar),
    });
  }
  const fat = row('fat');
  if (fat !== undefined && fat.tone !== 'ok' && fat.tone !== 'none') {
    blocks.push({
      key: 'fat',
      headline: fat.tone === 'low' ? 'Wenig Fett.' : 'Viel Fett.',
      short: fat.tone === 'low' ? 'wenig Fett' : 'viel Fett',
      sentence: shareSentence('Fett', fat.tone === 'high', tr, rs, (d) => d.eaten.fat * 9),
      score: WEIGHT.fat * rowExtent(fat),
    });
  }
  // 4.7 Surplus, only when training days are not under their target; with a gain goal the energy row says it.
  if (dev > tol && !(tr.length > 0 && trDev < -tol) && energy?.direction !== 'gain') {
    blocks.push({
      key: 'kcal',
      headline: 'Über dem Soll.',
      short: 'oft über dem Soll',
      sentence: surplusSentence(tr, rs, trDev, rsDev),
      score: WEIGHT.surplus * offBy(dev),
    });
  }

  // Most relevant first (D-249); equal scores keep the order above. One paragraph per topic (D-234): of the carb
  // findings (pre-workout, eve, training days) only the strongest stays.
  const carbFamily = (b: Block) => b.key === 'preworkout' || b.key === 'carbs';
  const ranked = blocks
    .map((b, i) => ({ b, i }))
    .sort((a, b) => b.b.score - a.b.score || a.i - b.i)
    .map((x) => x.b)
    .filter((b, i, all) => !carbFamily(b) || all.findIndex(carbFamily) === i);

  // No closing weight sentence in the year any more: the energy row shows it (no doubles, D-249).
  const end: string[] = [];
  // At most FOCUS_MAX finding paragraphs (D-234); the year keeps at least one pattern.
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
  const sentences = [...kept.map((b) => b.sentence), ...patterns].slice(0, room);
  // Strengths (D-249): without findings the first one is in the headline, then the next one is the sentence.
  const good = strengths(input, new Set(ranked.map((b) => b.key)), input.comparison?.topic ?? null);
  const praise = first === undefined ? good[1] : good[0];
  // The week stays concrete with its finding; without one it gets a verdict like month and year (D-249).
  const headline =
    period === 'week' && first !== undefined
      ? first.headline
      : periodHeadline(period, input, first, good[0]?.short ?? 'alle Werte im Bereich');
  // The comparison with the previous period comes after the findings and before the good thing (17.10).
  const compared = input.comparison?.text ?? null;
  const all = [
    ...sentences,
    ...end,
    ...(compared === null ? [] : [compared]),
    ...(praise === undefined ? [] : [praise.sentence]),
  ];
  return {
    headline,
    sentences: all.length === 0 ? ['Alle Werte liegen im empfohlenen Bereich.'] : all,
    key: first?.key ?? null,
  };
}

/**
 * Verdict of the whole period (D-249) in five levels, then the most relevant finding ("…, aber viel
 * Hochverarbeitetes.") or, without one, the strongest good thing. A running month with few rated days is a start
 * ("Guter Start in den Dezember"). Eating below the resting energy keeps its own headline (safety).
 */
function periodHeadline(period: Period, input: FocusInput, first: Block | undefined, best: string): string {
  if (first !== undefined && first.score >= WEIGHT.ree) {
    return first.headline;
  }
  const { s, allDays, rows } = input;
  const gaining = directionOf(s.bodyWeightKg, s.goalWeightKg ?? null) === 'gain';
  const sum = summarize([...allDays], s.tolerancePct, gaining);
  const rated = sum.rated.days;
  const share = rated === 0 ? 0 : sum.ok / rated;
  const primedShare = rated === 0 ? 0 : sum.primed / rated;
  const proteinOk = rows.find((r) => r.key === 'protein')?.tone !== 'low';
  // "Ausgezeichnet" only without a finding; with one the period is at best "Stark".
  const level: Level =
    share >= EXCELLENT_SHARE && proteinOk && primedShare >= EXCELLENT_PRIMED && first === undefined
      ? 'excellent'
      : share >= STRONG_SHARE && proteinOk
        ? 'strong'
        : share >= SOLID_SHARE
          ? 'solid'
          : share >= MIXED_SHARE
            ? 'mixed'
            : 'hard';
  const good = GOOD.includes(level);
  const running = allDays.some((d) => d.isToday);
  const firstDate = allDays[0]?.date;
  const word =
    period === 'month' && running && rated < START_DAYS && firstDate !== undefined
      ? `${good ? 'Guter' : 'Holpriger'} Start in den ${monthName(firstDate)}`
      : VERDICT[period][level];
  if (first !== undefined) {
    return good ? `${word}, aber ${first.short}.` : `${word}: ${first.short}.`;
  }
  return `${word}: ${best}.`;
}

interface Strength {
  /** Phrase for the headline without findings ("Starker Monat: …"). */
  short: string;
  /** The positive sentence after the findings, with its number (D-249). */
  sentence: string;
}

/** Share of the period from which a value counts as a strength (D-249). */
const STRENGTH_SHARE = 0.8;

/**
 * Good things of a period, strongest first (D-249): Primed-Tage, protein, low processing, energy balance in line
 * with the goal, pre-workout. Topics with a finding are left out.
 */
function strengths(
  input: FocusInput,
  findings: Set<InsightKey | null>,
  compared: CompareTopic | null,
): Strength[] {
  const { facts, s, allDays, processing, energy } = input;
  const out: Strength[] = [];
  const gaining = directionOf(s.bodyWeightKg, s.goalWeightKg ?? null) === 'gain';
  const sum = summarize([...allDays], s.tolerancePct, gaining);
  const rated = sum.rated.days;
  // Month and year show the Primed-Tage as a tile right below, so only the week names them (no doubles).
  if (
    compared !== 'primed' &&
    input.period === 'week' &&
    rated > 0 &&
    sum.primed / rated >= PRIMED_NAME_SHARE
  ) {
    out.push({
      short: `${String(sum.primed)} von ${String(rated)} Tagen Primed`,
      sentence: `Gut lief: ${String(sum.primed)} von ${String(rated)} Tagen waren Primed-Tage, Kalorien und Protein haben gepasst.`,
    });
  }
  const proteinHit = facts.filter((f) => f.day.eaten.protein >= f.day.targets.protein).length;
  if (
    compared !== 'protein' &&
    !findings.has('protein') &&
    facts.length > 0 &&
    proteinHit / facts.length >= STRENGTH_SHARE
  ) {
    out.push({
      short: 'Protein fast immer erreicht',
      // Without body weight the protein row counts these days itself, so no number then.
      sentence:
        s.bodyWeightKg === null
          ? 'Gut lief das Protein: Du hast dein Soll fast immer erreicht.'
          : `Gut lief das Protein: an ${String(proteinHit)} von ${String(facts.length)} Tagen erreicht.`,
    });
  }
  if (
    compared !== 'processing' &&
    processing !== null &&
    processing.level === 'low' &&
    processing.coveragePct >= MIN_COVERAGE_PCT
  ) {
    out.push({
      short: 'wenig Hochverarbeitetes',
      // The share itself is in the row (no doubles).
      sentence:
        'Gut lief die Verarbeitung: Du hast überwiegend unverarbeitet oder wenig verarbeitet gegessen.',
    });
  }
  if (energy?.direction != null && !findings.has('energy') && energyVerdict(energy).tone === 'ok') {
    out.push({
      short: 'Energiebilanz im Plan',
      sentence: 'Gut lief die Energiebilanz: Richtung und Tempo passen zu deinem Ziel.',
    });
  }
  const checked = facts.filter((f) => f.preworkoutReached !== null);
  const hits = checked.filter((f) => f.preworkoutReached === true).length;
  // No praise for carbs next to a carb finding (eve or training days).
  if (
    !findings.has('preworkout') &&
    !findings.has('carbs') &&
    checked.length >= 3 &&
    hits / checked.length >= STRENGTH_SHARE
  ) {
    out.push({
      short: 'vor dem Training gut versorgt',
      sentence: `Gut lief die Vorbereitung: Vor ${String(hits)} von ${String(checked.length)} Einheiten hattest du genug Kohlenhydrate.`,
    });
  }
  return out;
}

/** "Di", "Di und Do", "Mo, Di und Do". */
const list = (xs: string[]): string =>
  xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} und ${xs.at(-1) ?? ''}`;

const WEEKDAY_LONG = ['montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags', 'sonntags'];

/** Which sessions missed the pre-workout target (D-249): weekdays in the week, the most common weekday otherwise. */
function missedWhen(checked: DayFacts[], period: Period): string {
  const missed = checked.filter((f) => f.preworkoutReached === false);
  const tip = ' Plan vor diesen Einheiten einen kleinen Snack mit Kohlenhydraten fest ein.';
  if (period === 'week') {
    return `Vor dem Training fehlten die Kohlenhydrate am ${list(missed.map((f) => weekday(f.day.date)))}.${tip}`;
  }
  const byDay = new Map<number, number>();
  for (const f of missed) {
    const wd = isoWeekday(f.day.date);
    byDay.set(wd, (byDay.get(wd) ?? 0) + 1);
  }
  const [top] = [...byDay.entries()].sort((a, b) => b[1] - a[1]);
  if (top !== undefined && top[1] >= 2 && top[1] * 2 >= missed.length) {
    return `Vor dem Training fehlten die Kohlenhydrate am häufigsten ${WEEKDAY_LONG[top[0] - 1] ?? ''} (${String(top[1])} von ${String(missed.length)} Mal).${tip}`;
  }
  return `Vor dem Training fehlten die Kohlenhydrate an verschiedenen Wochentagen, es liegt also eher am Ablauf davor als an einem festen Termin.${tip}`;
}

/** Why the energy balance stands out, without its numbers (they are in the row, D-249). */
function energySentence(e: EnergyBalance): string {
  const { verdict } = energyVerdict(e);
  if (verdict === 'Zunahme statt Abnahme') {
    return 'Dein Ziel ist abnehmen, laut Energiebilanz hast du aber mehr gegessen als verbraucht. Prüf, ob dein Soll unter dem Verbrauch liegt.';
  }
  if (verdict === 'Abnahme statt Aufbau') {
    return 'Dein Ziel ist aufbauen, laut Energiebilanz hast du aber weniger gegessen als verbraucht. Ohne Überschuss wächst kaum Muskulatur.';
  }
  if (e.pctPerWeek < -1) {
    return 'Laut Energiebilanz verlierst du mehr als 1 % deines Gewichts pro Woche, dabei geht leicht Muskelmasse verloren. Ein etwas kleineres Defizit schützt sie.';
  }
  return 'Bei der Energiebilanz weicht die Waage mehr als 1 kg von der Rechnung ab. Meist liegt das am geschätzten Alltagsverbrauch oder an Essen, das nicht eingetragen ist.';
}

/** On which kind of day protein was missed (D-249); the row only shows the overall value. */
function proteinSentence(facts: DayFacts[]): string {
  const reached = (fs: DayFacts[]) =>
    fs.length === 0
      ? null
      : fs.filter((f) => f.day.eaten.protein >= f.day.targets.protein).length / fs.length;
  const tr = reached(facts.filter((f) => f.training));
  const rs = reached(facts.filter((f) => !f.training));
  const tip =
    ' Eine eiweißreiche Mahlzeit mehr am Tag, etwa Quark, Skyr oder ein Shake, schließt die Lücke meist.';
  if (tr !== null && rs !== null && Math.abs(tr - rs) >= 0.2) {
    return `Beim Protein wurde es vor allem an ${tr < rs ? 'Trainingstagen' : 'Ruhetagen'} knapp, dort hast du das Soll seltener erreicht.${tip}`;
  }
  return `Beim Protein betraf es Trainings- und Ruhetage ähnlich oft.${tip}`;
}

/** Training days with too few carbs: at which load the gap was largest (D-249). */
function carbsSentence(tr: DayFacts[]): string {
  const gap = new Map<string, number[]>();
  for (const f of tr) {
    if (f.day.targets.carbs > 0) {
      gap.set(f.intensity, [...(gap.get(f.intensity) ?? []), f.day.eaten.carbs / f.day.targets.carbs]);
    }
  }
  const name: Record<string, string> = { light: 'leichten', moderate: 'mittleren', hard: 'intensiven' };
  const worst = [...gap.entries()].map(([k, v]) => [k, avg(v)] as const).sort((a, b) => a[1] - b[1])[0];
  return gap.size >= 2 && worst !== undefined
    ? `Bei den Kohlenhydraten war die Lücke an ${name[worst[0]] ?? ''} Trainingstagen am größten. Dort brauchst du sie als Treibstoff am meisten.`
    : 'Kohlenhydrate sind der Treibstoff für die Einheit, gerade gegen Ende. Eine Beilage mehr am Trainingstag reicht oft.';
}

/** Share of a nutrient on training vs. rest days (D-249); the row shows only the overall share. */
function shareSentence(
  label: 'Zucker' | 'Fett',
  /** Too much: names the kind of day with the higher share; too little: the one with the lower share. */
  high: boolean,
  tr: DayFacts[],
  rs: DayFacts[],
  kcalOf: (d: HistoryDay) => number,
): string {
  const share = (fs: DayFacts[]) => {
    const kcal = fs.reduce((a, f) => a + f.day.eaten.kcal, 0);
    return kcal > 0 ? (fs.reduce((a, f) => a + kcalOf(f.day), 0) / kcal) * 100 : null;
  };
  const a = share(tr);
  const b = share(rs);
  if (a === null || b === null || Math.abs(a - b) < 2) {
    return `Beim ${label} lag der Anteil an Trainings- und Ruhetagen ähnlich hoch.`;
  }
  const restMore = b > a;
  const day = restMore === high ? 'Ruhetagen' : 'Trainingstagen';
  const [x, y] = high ? [Math.max(a, b), Math.min(a, b)] : [Math.min(a, b), Math.max(a, b)];
  const why =
    label === 'Zucker'
      ? restMore
        ? ' Dort nützt er am wenigsten, rund ums Training ist Süßes besser aufgehoben.'
        : ' Rund um die Einheit ist das in Ordnung, über den Tag verteilt lieber Obst und Vollkorn.'
      : high
        ? ''
        : ' Dort fehlt es am ehesten, eine Handvoll Nüsse oder etwas Öl im Essen gleicht das aus.';
  return `Beim ${label} war der Anteil an ${day} am ${high ? 'höchsten' : 'niedrigsten'} (${formatInt(x)} % gegenüber ${formatInt(y)} % der Kalorien).${why}`;
}

/** Where a surplus came from (D-249); the kcal row shows only the average. */
function surplusSentence(tr: DayFacts[], rs: DayFacts[], trDev: number, rsDev: number): string {
  if (tr.length > 0 && rs.length > 0 && Math.abs(trDev - rsDev) >= 3) {
    return rsDev > trDev
      ? `Der Kalorienüberschuss kam vor allem an Ruhetagen (im Schnitt ${formatInt(rsDev)} % über Soll), dort reicht etwas weniger.`
      : `Der Kalorienüberschuss kam vor allem an Trainingstagen (im Schnitt ${formatInt(trDev)} % über Soll). Rund ums Training ist etwas mehr in Ordnung, prüf aber die Portionen danach.`;
  }
  return 'Der Kalorienüberschuss verteilt sich auf Trainings- und Ruhetage. Kleinere Portionen bei den Hauptmahlzeiten wirken am einfachsten.';
}

/** Intensive days whose eve was tracked (the base of the eve count, D-234); 0 without weight. */
function eveChecked(facts: DayFacts[], allDays: readonly HistoryDay[], kg: number | null): number {
  if (kg === null) {
    return 0;
  }
  const tracked = new Set(allDays.filter(counts).map((d) => d.date));
  return facts.filter((f) => f.intensity === 'hard' && tracked.has(addDays(f.day.date, -1))).length;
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
