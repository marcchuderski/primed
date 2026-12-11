import { counts, type HistoryDay } from './history.ts';

/** kcal by degree of processing (D-190): NOVA 1, NOVA 2–3, NOVA 4, supplements (not rated). */
export interface Processing {
  min: number;
  proc: number;
  upf: number;
  sport: number;
}

export const ZERO_PROCESSING: Processing = { min: 0, proc: 0, upf: 0, sport: 0 };

/** Rating by the share of ultra-processed kcal (NOVA 4) of the rated kcal. */
export type ProcessingLevel = 'low' | 'medium' | 'high';

/**
 * Thresholds in percent of the rated kcal (D-190). Below 20 % is the range of the lowest intake groups in the
 * cohorts and of the countries with the lowest shares in Europe (14–20 %); 20–40 % covers the European average;
 * above 40 % is the high end (UK, Sweden 40–44 %).
 */
export const LOW_BELOW_PCT = 20;
export const HIGH_FROM_PCT = 40;
/** Below this share of kcal with a known NOVA group the result is marked as uncertain. */
export const MIN_COVERAGE_PCT = 50;

export interface ProcessingSummary {
  /** kcal of counted days; rated = with known NOVA group, without supplements. */
  totalKcal: number;
  ratedKcal: number;
  sportKcal: number;
  /** Shares of the rated kcal in percent (rounded, add up to about 100). */
  minPct: number;
  procPct: number;
  upfPct: number;
  /** Share of all kcal (without supplements) that has a known NOVA group. */
  coveragePct: number;
  level: ProcessingLevel;
}

export function classifyProcessing(upfPct: number): ProcessingLevel {
  if (upfPct < LOW_BELOW_PCT) {
    return 'low';
  }
  return upfPct < HIGH_FROM_PCT ? 'medium' : 'high';
}

/** Sums the counted days of a period (same days as the balance, D-180); null without rated kcal. */
export function summarizeProcessing(days: readonly HistoryDay[]): ProcessingSummary | null {
  let total = 0;
  const sum = { ...ZERO_PROCESSING };
  for (const day of days) {
    if (!counts(day)) {
      continue;
    }
    total += day.eaten.kcal;
    sum.min += day.processing.min;
    sum.proc += day.processing.proc;
    sum.upf += day.processing.upf;
    sum.sport += day.processing.sport;
  }
  const rated = sum.min + sum.proc + sum.upf;
  if (rated <= 0) {
    return null;
  }
  const pct = (value: number) => Math.round((value / rated) * 100);
  const upfPct = pct(sum.upf);
  const withoutSport = Math.max(total - sum.sport, rated);
  return {
    totalKcal: total,
    ratedKcal: rated,
    sportKcal: sum.sport,
    minPct: pct(sum.min),
    procPct: pct(sum.proc),
    upfPct,
    coveragePct: Math.round((rated / withoutSport) * 100),
    level: classifyProcessing(upfPct),
  };
}

/**
 * Short hints per level (D-190), German, Du-form. Placeholders: {upf}, {min} (percent).
 * Sources: Hall et al. 2019, Cell Metab 30(1) (ad libitum ~500 kcal/day more on an ultra-processed diet);
 * Lane et al. 2024, BMJ 384:e077310 (umbrella review, 32 outcomes; convincing: cardiovascular mortality,
 * type 2 diabetes, common mental disorders); dose-response meta-analysis 2025, Syst Rev (≈ +10 % all-cause
 * mortality per +10 % share); Mertens et al. 2022, Eur J Nutr (Europe 14–44 % of energy). All observational
 * except Hall, so the texts speak of associations, not causes.
 */
export const PROCESSING_HINTS: Record<ProcessingLevel, readonly string[]> = {
  low: [
    'Nur {upf} % deiner Kalorien kamen aus hochverarbeiteten Lebensmitteln. In großen Studien haben Menschen mit so wenig das geringste Risiko für Herz-Kreislauf-Erkrankungen und Typ-2-Diabetes.',
    '{min} % aus unverarbeiteten Lebensmitteln: viele Ballaststoffe und Mikronährstoffe für Regeneration und Leistung. Weiter so.',
    'Mit {upf} % Hochverarbeitetem liegst du klar unter dem europäischen Schnitt, der je nach Land bei 14 bis 44 % liegt.',
  ],
  medium: [
    '{upf} % hochverarbeitet, etwa europäischer Durchschnitt. Ein bis zwei Tausche pro Tag bringen dich in den grünen Bereich.',
    '{upf} % hochverarbeitet. Tausch ein bis zwei Fertigprodukte am Tag gegen Unverarbeitetes, z. B. Quark mit Obst statt Riegel oder Brot vom Bäcker statt abgepacktem.',
    'Hochverarbeitetes macht es leicht, mehr zu essen: Im Experiment aßen Menschen damit rund 500 kcal am Tag mehr als mit unverarbeiteter Kost. Bei dir waren es {upf} %.',
  ],
  high: [
    '{upf} % deiner Kalorien kamen aus hochverarbeiteten Lebensmitteln. Ein hoher Anteil hängt in Studien mit Herz-Kreislauf-Erkrankungen, Typ-2-Diabetes und Depressionen zusammen. Ersetz pro Tag ein Fertigprodukt durch etwas aus Grundzutaten, zum Beispiel Haferflocken statt Müsliriegel.',
    'Mit {upf} % Hochverarbeitetem fehlen oft Ballaststoffe und Mikronährstoffe, die du für Regeneration brauchst. Selbst gekochte Gerichte aus Grundzutaten senken den Anteil am schnellsten.',
    'Bei {upf} % Hochverarbeitetem isst man leicht unbemerkt mehr: im Experiment rund 500 kcal am Tag. Plane ein paar feste Mahlzeiten aus unverarbeiteten Zutaten ein.',
    '{upf} % deiner Kalorien waren hochverarbeitet. In Studien geht jeder um 10 Prozentpunkte geringere Anteil mit rund 10 % geringerem Sterberisiko einher.',
  ],
};

/** One hint per period, stable for the same period (key, e.g. its first date) and changing between periods. */
export function processingHint(summary: ProcessingSummary, periodKey: string): string {
  const hints = PROCESSING_HINTS[summary.level];
  let hash = 0;
  for (const ch of periodKey) {
    hash = (hash * 31 + ch.charCodeAt(0)) % 9973;
  }
  const template = hints[hash % hints.length] ?? hints[0] ?? '';
  return template.replace('{upf}', String(summary.upfPct)).replace('{min}', String(summary.minPct));
}

export const PROCESSING_LABEL: Record<ProcessingLevel, string> = {
  low: 'wenig hochverarbeitet',
  medium: 'mittel',
  high: 'viel hochverarbeitet',
};

/** A source of ultra-processed kcal with its share of the rated kcal, so the shares add up to upfPct. */
export interface UpfShare {
  name: string;
  kcal: number;
  pct: number;
}

/** "Woher kommt der Anteil?" (14.3, D-244): the largest NOVA-4 sources of the counted days. */
export function topUpfSources(days: readonly HistoryDay[], limit = 3): UpfShare[] {
  let rated = 0;
  const byName = new Map<string, number>();
  for (const day of days) {
    if (!counts(day)) {
      continue;
    }
    rated += day.processing.min + day.processing.proc + day.processing.upf;
    for (const s of day.upfSources ?? []) {
      byName.set(s.name, (byName.get(s.name) ?? 0) + s.kcal);
    }
  }
  if (rated <= 0) {
    return [];
  }
  return [...byName]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de'))
    .slice(0, limit)
    .map(([name, kcal]) => ({ name, kcal, pct: Math.round((kcal / rated) * 100) }));
}
