import type { Checkpoint } from './checkpoint.ts';
import { formatInt, formatRemaining } from './format.ts';
import { rateKcal } from './rating.ts';
import type { Macros, Targets, TrainingInfo } from './types.ts';
import { recoveryProteinG } from './weight.ts';

/** Short names of the default day types (BRIEFING §4a); other names are used as they are. */
const SHORT_NAMES: Readonly<Record<string, string>> = {
  Ruhetag: 'Ruhetag',
  'Leichtes Training': 'leichtes Training',
  'Normal · Fitness': 'Fitness',
  'Normal · Basketball': 'Basketball',
  'Intensiv / Spiel': 'Spieltag',
};

const DAILY_LINES = [
  'Schön, dass du da bist.',
  'Ein guter Tag zum Dranbleiben.',
  'Schritt für Schritt.',
  'Bleib dran.',
] as const;

const MORNING_END = 11 * 60;
const PROTEIN_ALMOST_DONE_G = 15;

export interface GreetingInput {
  /** Logical day (YYYY-MM-DD); picks the daily line. */
  date: string;
  /** Current time as logical minute (≥ 1440 after midnight). */
  now: number;
  dayBoundaryMin: number;
  dayTypeName: string;
  day: TrainingInfo;
  checkpoint: Checkpoint | null;
  targets: Targets;
  eaten: Macros;
  entryCount: number;
  tolerancePct?: number;
  /** Gönnertag (D-216): no hint about being over the target. */
  flexDay?: boolean;
  /** Body weight (D-217): concrete amounts before and after the training. */
  bodyWeightKg?: number | null;
  /** Goal "aufbauen": a deficit is "zu wenig" (D-224). */
  gaining?: boolean;
}

export function shortDayTypeName(name: string): string {
  return SHORT_NAMES[name] ?? name;
}

/**
 * The situational sentence after "Hey, [Name]." (BRIEFING §4a, D-101). The first matching rule wins.
 */
export function greetingLine(input: GreetingInput): string {
  const { now, day, checkpoint, targets, eaten, entryCount } = input;
  const proteinOpen = targets.protein - eaten.protein;

  // 1. Morning, nothing logged yet (only 02:00–11:00, not right after midnight).
  if (entryCount === 0 && now >= input.dayBoundaryMin && now < MORNING_END) {
    return `Guten Morgen. Heute ist ${shortDayTypeName(input.dayTypeName)}.`;
  }

  if (day.isTraining && day.trainingStart !== null) {
    const start = day.trainingStart;
    const end = start + (day.durationMin ?? 0);
    // 2. Before the checkpoint; with body weight the carbs still open until then (catalogue 5, ACSM 2016).
    if (checkpoint !== null && now < checkpoint.time) {
      const left = checkpoint.time - now;
      const carbsOpen = Math.round((checkpoint.carbs - input.eaten.carbs) / 5) * 5;
      if (left >= 30 && input.bodyWeightKg != null && carbsOpen > 0) {
        return `Noch ${formatRemaining(left)} bis zum Pre-Workout. Plane etwa ${formatInt(carbsOpen)} g Kohlenhydrate ein.`;
      }
      return left < 30
        ? 'Gleich ist Zeit für dein Pre-Workout.'
        : `Noch ${formatRemaining(left)} bis zu deinem Pre-Workout.`;
    }
    // 3. Between checkpoint and training start.
    if (now < start) {
      const left = start - now;
      return left < 30
        ? "Gleich geht's los mit der nächsten Einheit."
        : `Noch ${formatRemaining(left)} bis zur nächsten Einheit.`;
    }
    // 4. After the training.
    if (now >= end) {
      const protein = recoveryProteinG(input.bodyWeightKg);
      return protein === null
        ? 'Starke Einheit. Jetzt zählt die Regeneration.'
        : `Starke Einheit. Jetzt ${formatInt(protein)} g Protein für die Regeneration.`;
    }
  }

  // 5. Almost there.
  if (proteinOpen > 0 && proteinOpen <= PROTEIN_ALMOST_DONE_G) {
    return `Nur noch ${formatInt(Math.ceil(proteinOpen))} g Protein. Fast geschafft.`;
  }

  const rating = rateKcal(eaten.kcal, targets.kcal, input.tolerancePct, input.gaining ?? false);
  // 6. All good.
  if (rating === 'ok' && proteinOpen <= 0) {
    return 'Alles im Rahmen. Stark gemacht.';
  }
  // 7. Over the calorie target; on a Gönnertag without any hint about it (D-216).
  if (rating === 'high') {
    return input.flexDay === true
      ? "Gönnertag. Genieß es, morgen geht's normal weiter."
      : 'Kalorien über dem Soll. Kein Drama, die Woche zählt.';
  }

  // 8. Default.
  if (entryCount > 0) {
    return proteinOpen > 0
      ? `Noch ${formatInt(Math.ceil(proteinOpen))} g Protein für heute.`
      : 'Protein-Soll erreicht.';
  }
  return dailyLine(input.date);
}

/** Stable per date: the same line all day, a different one on most days. */
export function dailyLine(date: string): string {
  let hash = 0;
  for (const char of date) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return DAILY_LINES[hash % DAILY_LINES.length] ?? DAILY_LINES[0];
}
