import type { Thresholds } from '../../api/days.ts';
import { Stepper } from '../../components/Stepper/Stepper.tsx';
import { formatInt } from '../../domain/format.ts';
import { formatClock } from '../../domain/time.ts';
import { SettingRow } from './SettingsPage.tsx';
import styles from './Settings.module.css';

interface Field {
  key: keyof Thresholds;
  label: string;
  hint?: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
  format?: (v: number) => string;
}

interface Group {
  id: string;
  title: string;
  fields: Field[];
}

/**
 * Grouped by what is still open (16.2, D-243). Ranges match the server (SettingsController::THRESHOLD_RANGES);
 * steps are coarser for quick tapping.
 */
const GROUPS: Group[] = [
  {
    id: 'shake-protein',
    title: 'Vorschlag ab Protein offen',
    fields: [
      { key: 'minProteinGap', label: 'Shake', min: 10, max: 60, step: 5, unit: 'g' },
      { key: 'bigShakeProtein', label: 'Großer Shake', min: 20, max: 80, step: 5, unit: 'g' },
      {
        key: 'overKcalProtein',
        label: 'Leichter Shake',
        hint: 'wenn die kcal erreicht sind',
        min: 10,
        max: 80,
        step: 5,
        unit: 'g',
      },
    ],
  },
  {
    id: 'shake-kcal',
    title: 'Vorschlag ab kcal offen',
    fields: [
      {
        key: 'bigShakeKcal',
        label: 'Großer Shake',
        hint: 'zusätzlich zum Protein',
        min: 200,
        max: 1500,
        step: 50,
        unit: 'kcal',
        format: formatInt,
      },
      {
        key: 'richMilkKcal',
        label: 'Reichhaltigere Milch',
        min: 100,
        max: 1000,
        step: 50,
        unit: 'kcal',
        format: formatInt,
      },
      {
        key: 'lightMealKcal',
        label: 'Mahlzeit + Shake',
        hint: 'nach dem Training',
        min: 300,
        max: 2000,
        step: 50,
        unit: 'kcal',
        format: formatInt,
      },
    ],
  },
  {
    id: 'shake-evening',
    title: 'Abends',
    fields: [
      {
        key: 'restShakeFrom',
        label: 'Shake an Ruhetagen',
        hint: 'ab dieser Uhrzeit',
        min: 960,
        max: 1380,
        step: 15,
        format: formatClock,
      },
    ],
  },
];

/** Shake thresholds for the suggestions (BRIEFING §10), three groups inside the shakes page. */
export function ShakeRulesSection({
  values,
  onChange,
}: {
  values: Thresholds;
  onChange: (next: Thresholds) => void;
}) {
  return (
    <>
      {GROUPS.map((g) => (
        <section key={g.id} className={styles['section']} aria-labelledby={g.id}>
          <h2 id={g.id} className={styles['sectionLabel']}>
            {g.title}
          </h2>
          <div className={styles['card']}>
            {g.fields.map((f) => (
              <SettingRow key={f.key} label={f.label} {...(f.hint === undefined ? {} : { hint: f.hint })}>
                <Stepper
                  label={`${g.title}: ${f.label}`}
                  value={values[f.key]}
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  {...(f.unit === undefined ? {} : { unit: f.unit })}
                  {...(f.format === undefined ? {} : { format: f.format })}
                  onChange={(v) => {
                    onChange({ ...values, [f.key]: v });
                  }}
                />
              </SettingRow>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
