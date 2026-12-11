/** One rated row per value: verdict, scale, meaning and tip (D-215, D-218); sources in insights.ts. */
import { formatFixed1, formatInt } from './format.ts';
import { BAND, energyVerdict, kcalForRate, type Direction, type EnergyBalance } from './energy.ts';
import { classifyBalance, type HistoryDay } from './history.ts';
import {
  MOSTLY,
  CARB_RANGE,
  PROTEIN_RANGE,
  PROTEIN_RANGE_LOSE,
  PROTEIN_CLEARLY_LOW,
  CARB_CLEARLY_LOW,
  FAT_CLEARLY_LOW,
  FAT_CLEARLY_HIGH,
  FAT_RANGE,
  SUGAR_MAX,
  range,
  avg,
  mostCommon,
  type DayFacts,
  type Tone,
  type InsightRow,
} from './insightsBase.ts';
import {
  HIGH_FROM_PCT,
  LOW_BELOW_PCT,
  MIN_COVERAGE_PCT,
  processingHint,
  type ProcessingSummary,
} from './processing.ts';

export function preworkoutRow(checked: number, hits: number, trainingDays: number): InsightRow {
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
  const share = hits / checked;
  const ok = share >= MOSTLY;
  const missed = checked - hits;
  // Four levels (D-250): always, mostly (80 %), often too little (50 %), rarely.
  const verdict =
    share >= 1 ? 'immer versorgt' : ok ? 'meist versorgt' : share >= 0.5 ? 'oft zu wenig' : 'selten versorgt';
  return {
    ...base,
    verdict,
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
    meaning:
      share >= 1
        ? 'Vor jeder Einheit hattest du genug Kohlenhydrate bis zum Checkpoint. Mit vollen Speichern bleiben Ausdauer und Sprintkraft bis zum Ende.'
        : ok
          ? `Vor fast jeder Einheit hattest du genug Kohlenhydrate bis zum Checkpoint, ${String(missed)}-mal war es knapp. Mit vollen Speichern bleiben Ausdauer und Sprintkraft bis zum Ende.`
          : `Vor ${String(missed)} von ${String(checked)} Einheiten hast du das Kohlenhydrat-Ziel bis zum Checkpoint verfehlt. Mit leeren Speichern sinken Ausdauer und Sprintleistung in der zweiten Hälfte.`,
    tip: ok
      ? null
      : share >= 0.5
        ? '1–4 g Kohlenhydrate pro kg in den 1–4 Stunden davor, z. B. eine Banane oder ein Brötchen mit Honig eine Stunde vorher.'
        : 'Mach den Snack vor dem Training zur Gewohnheit: 1–4 g Kohlenhydrate pro kg in den 1–4 Stunden davor, z. B. eine Banane oder ein Brötchen mit Honig, am besten mit fester Uhrzeit.',
  };
}

export function carbsRow(facts: DayFacts[], avgG: number, avgTarget: number, kg: number | null): InsightRow {
  const base = { key: 'carbs' as const, name: 'Kohlenhydrate' };
  if (kg === null) {
    const pct = avgTarget > 0 ? (avgG / avgTarget) * 100 : 100;
    const tone: Tone = pct < 90 ? 'low' : pct > 110 ? 'high' : 'ok';
    return {
      ...base,
      verdict:
        tone === 'ok'
          ? 'im Soll'
          : tone === 'high'
            ? 'über Soll'
            : pct < 70
              ? 'deutlich unter Soll'
              : 'unter Soll',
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
    // Four levels (D-250): clearly too little below 70 % of the lower bound, short, fits, plenty.
    verdict: ok
      ? 'passt'
      : tone === 'low'
        ? value < r[0] * CARB_CLEARLY_LOW
          ? 'deutlich zu wenig'
          : 'knapp'
        : tone === 'high'
          ? 'reichlich'
          : 'gemischt',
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
        ? value < r[0] * CARB_CLEARLY_LOW
          ? 'An Trainingstagen zu jeder Mahlzeit eine Portion Reis, Nudeln, Kartoffeln oder Brot, dazu Obst vor der Einheit. So kommst du ohne große Portionen in den Bereich.'
          : 'Mehr Kohlenhydrate an Trainingstagen, vor allem in den Stunden vor der Einheit: Reis, Nudeln, Brot, Obst.'
        : tone === 'high'
          ? 'Weniger Kohlenhydrate an Tagen mit wenig Belastung; die Energie zählt vor allem an Trainingstagen.'
          : null,
  };
}

export function sugarRow(pct: number, avgG: number): InsightRow {
  const tone: Tone = pct <= SUGAR_MAX ? 'ok' : 'high';
  return {
    key: 'sugar',
    name: 'Zucker',
    // Four levels (D-250): up to 10 %, 15 %, 20 %, above.
    verdict: pct <= SUGAR_MAX ? 'im Rahmen' : pct <= 15 ? 'etwas viel' : pct <= 20 ? 'viel' : 'sehr viel',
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
      tone !== 'high'
        ? null
        : pct <= 15
          ? 'Süßes rund ums Training ist sinnvoll; im Rest des Tages Vollkorn und Obst statt Süßigkeiten.'
          : 'Fang bei Getränken und Snacks an: Limo, Saft und Süßigkeiten bringen am meisten Zucker. Rund ums Training bleibt Süßes sinnvoll.',
  };
}

export function fatRow(pct: number, avgG: number): InsightRow {
  const tone: Tone = pct < FAT_RANGE[0] ? 'low' : pct > FAT_RANGE[1] ? 'high' : 'ok';
  return {
    key: 'fat',
    name: 'Fett',
    // Five levels (D-250): below 15 %, below 20 %, 20–35 %, up to 40 %, above.
    verdict:
      tone === 'ok'
        ? 'im Rahmen'
        : tone === 'low'
          ? pct < FAT_CLEARLY_LOW
            ? 'sehr wenig'
            : 'wenig'
          : pct > FAT_CLEARLY_HIGH
            ? 'sehr viel'
            : 'viel',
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
        ? pct < FAT_CLEARLY_LOW
          ? 'Gönn dir täglich eine Fettquelle: eine Handvoll Nüsse, ein Esslöffel Öl im Essen oder zweimal pro Woche fetten Fisch wie Lachs.'
          : 'Nüsse, Öl, Avocado oder Lachs bringen leicht mehr gesundes Fett dazu.'
        : tone === 'high'
          ? pct > FAT_CLEARLY_HIGH
            ? 'Schau zuerst auf Frittiertes, Käse, Wurst und Gebäck, dort steckt das meiste Fett. An Trainingstagen lieber kohlenhydratreiche Beilagen.'
            : 'Fettiges vor allem an Trainingstagen gegen kohlenhydratreiche Beilagen tauschen.'
          : null,
  };
}

export function proteinRow(
  days: HistoryDay[],
  avgG: number,
  kg: number | null,
  direction: Direction | null = null,
): InsightRow {
  const base = { key: 'protein' as const, name: 'Protein' };
  if (kg === null) {
    const reached = days.filter((d) => d.eaten.protein >= d.targets.protein).length;
    const ok = reached / days.length >= MOSTLY;
    return {
      ...base,
      verdict: ok ? 'im Soll' : reached / days.length >= 0.5 ? 'oft unter Soll' : 'meist unter Soll',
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
  // The lower bound depends on the goal (D-250): 1.6 g/kg while losing weight, else 1.2.
  const band = direction === 'lose' ? PROTEIN_RANGE_LOSE : PROTEIN_RANGE;
  const tone: Tone = gkg < band[0] ? 'low' : 'ok';
  const verdict =
    gkg < PROTEIN_CLEARLY_LOW
      ? 'deutlich zu wenig'
      : gkg < band[0]
        ? 'zu wenig'
        : gkg > band[1]
          ? 'reichlich'
          : 'im Rahmen';
  const bandText = `${formatFixed1(band[0])}–${formatFixed1(band[1])} g/kg`;
  const why =
    direction === 'lose'
      ? 'Beim Abnehmen schützt mehr Protein deine Muskeln, deshalb gilt für dich'
      : direction === 'gain'
        ? 'Für den Aufbau zählt vor allem, dass du die Untergrenze sicher erreichst; empfohlen sind'
        : 'Für Sportler empfohlen sind';
  return {
    ...base,
    verdict,
    tone,
    value: `Ø ${formatInt(avgG)} g · ${formatFixed1(gkg)} g/kg`,
    scale: {
      min: 0,
      max: 3,
      bandMin: band[0],
      bandMax: band[1],
      value: Math.min(gkg, 3),
      label: formatFixed1(gkg),
      from: '0',
      to: '3 g/kg',
    },
    meaning:
      gkg < band[0]
        ? `Mit ${formatFixed1(gkg)} g pro kg liegst du unter dem Bereich. ${why} ${bandText}. Für Muskeln und Regeneration fehlt dir Protein.`
        : gkg > band[1]
          ? `${formatFixed1(gkg)} g pro kg ist mehr als die üblichen ${bandText}. Bei gesunden Sportlern sind keine Nachteile bekannt.`
          : `${formatFixed1(gkg)} g pro kg, im Bereich. ${why} ${bandText} (ACSM, ISSN).`,
    tip:
      tone !== 'low'
        ? null
        : gkg < PROTEIN_CLEARLY_LOW
          ? 'Plane zu jeder Mahlzeit eine Proteinquelle ein, z. B. Eier, Quark, Fleisch, Fisch oder Hülsenfrüchte, und nimm nach dem Training einen Shake.'
          : '20–40 g Protein pro Mahlzeit, zum Beispiel Skyr, Quark oder ein Shake nach dem Training.',
  };
}

export function kcalRow(dev: number, perDay: number, tol: number, direction: Direction | null): InsightRow {
  const gaining = direction === 'gain';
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
        : `Im Schnitt ${formatInt(Math.abs(perDay))} kcal ${side} deinem Soll, außerhalb deiner Toleranz von ±${String(tol)} %. ${goalNote(dev, direction)}`,
    tip: null,
  };
}

/** What a deviation from the target means for the goal (D-250). */
function goalNote(dev: number, direction: Direction | null): string {
  if (dev < 0) {
    return direction === 'gain'
      ? 'Für den Aufbau brauchst du dein Soll, darunter bremst du ihn.'
      : direction === 'lose'
        ? 'Das passt zu deinem Ziel abzunehmen, solange du an Trainingstagen genug isst.'
        : 'Unter Soll ist kein Fehler, wenn du gerade abnehmen willst.';
  }
  return direction === 'lose'
    ? 'Über Soll bremst das Abnehmen, am leichtesten sparst du an Ruhetagen.'
    : direction === 'gain'
      ? 'Etwas über Soll ist beim Aufbau in Ordnung, deutlich darüber setzt eher Fett an.'
      : 'Auf Dauer verschiebt das dein Gewicht nach oben.';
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
export function energyRow(e: EnergyBalance): InsightRow {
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

export function energyHeadline(e: EnergyBalance): string {
  const { verdict } = energyVerdict(e);
  if (verdict === 'Zunahme statt Abnahme' || verdict === 'Abnahme statt Aufbau') {
    return 'Deine Energiebilanz passt nicht zu deinem Ziel.';
  }
  if (e.pctPerWeek < -1) {
    return 'Du nimmst sehr schnell ab.';
  }
  return 'Waage und Rechnung gehen auseinander.';
}

/** The energy headline as a phrase after "Solider Monat, aber …" (D-249). */
export function energyShort(e: EnergyBalance): string {
  const { verdict } = energyVerdict(e);
  if (verdict === 'Zunahme statt Abnahme' || verdict === 'Abnahme statt Aufbau') {
    return 'die Energiebilanz passt nicht zu deinem Ziel';
  }
  if (e.pctPerWeek < -1) {
    return 'du nimmst sehr schnell ab';
  }
  return 'Waage und Rechnung gehen auseinander';
}

/** Upper end of the processing scale; higher shares sit at its end. */
const PROCESSING_SCALE_MAX = 60;

/**
 * Degree of processing as the last row of the balance card (17.2, D-190): share of ultra-processed kcal (NOVA 4)
 * against the range below 20 %. Three levels with the colours of D-190: wenig (olive ✓), mittel (ochre –), viel
 * (old rose ↑).
 */
export function processingRow(summary: ProcessingSummary | null, periodKey: string): InsightRow {
  const base = { key: 'processing' as const, name: 'Verarbeitung', tip: null };
  if (summary === null) {
    return {
      ...base,
      verdict: 'keine Angaben',
      tone: 'none',
      value: '–',
      scale: null,
      meaning:
        'Noch keine Angaben. Produkte per Barcode oder aus der Online-Suche bringen den Verarbeitungsgrad mit, bei eigenen Produkten wählst du ihn im Formular.',
    };
  }
  const upf = summary.upfPct;
  return {
    ...base,
    verdict: summary.level === 'low' ? 'wenig' : summary.level === 'medium' ? 'mittel' : 'viel',
    tone: summary.level === 'low' ? 'ok' : summary.level === 'medium' ? 'mid' : 'high',
    value: `${String(upf)} % hochverarbeitet`,
    scale: {
      min: 0,
      max: PROCESSING_SCALE_MAX,
      bandMin: 0,
      bandMax: LOW_BELOW_PCT,
      value: Math.min(upf, PROCESSING_SCALE_MAX),
      label: `${String(upf)} %`,
      from: '0',
      to: `${String(PROCESSING_SCALE_MAX)} % der kcal`,
    },
    meaning: processingHint(summary, periodKey),
    detail:
      (summary.coveragePct < MIN_COVERAGE_PCT
        ? `Nur ${String(summary.coveragePct)} % deiner Kalorien haben eine Angabe, die Einordnung ist unsicher. `
        : `Grundlage: ${String(summary.coveragePct)} % deiner Kalorien mit Angabe. `) +
      (summary.sportKcal > 0
        ? `Proteinpulver und Supplements (${formatInt(summary.sportKcal)} kcal) zählen nicht mit. `
        : '') +
      `Einordnung nach NOVA (Open Food Facts oder deine Angabe im Produkt); unter ${String(LOW_BELOW_PCT)} % gilt als wenig, ab ${String(HIGH_FROM_PCT)} % als viel.`,
  };
}
