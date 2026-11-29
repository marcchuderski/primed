import { useState } from 'react';
import { updateSettings, type Settings } from '../../api/days.ts';
import { Stepper } from '../../components/Stepper/Stepper.tsx';
import { Switch } from '../../components/Switch/Switch.tsx';
import { SettingRow, SettingsPage } from './SettingsPage.tsx';
import { useAutoSave } from './useAutoSave.ts';
import menu from './MenuScreen.module.css';
import styles from './Settings.module.css';

interface Draft {
  bodyWeightKg: number | null;
  heightCm: number | null;
  birthYear: number | null;
  sex: Settings['sex'];
}

/** Presets when a value is switched on. */
const DEFAULTS = { bodyWeightKg: 75, heightCm: 175, birthYear: 1990 } as const;

const SEXES: { id: Settings['sex']; label: string }[] = [
  { id: 'female', label: 'Weiblich' },
  { id: 'male', label: 'Männlich' },
  { id: null, label: 'Keine Angabe' },
];

/**
 * Optional body data (D-214, D-215): weight for the pre-workout need and the rating in the history; height, birth
 * year and sex for the resting energy estimate (Mifflin-St Jeor). Every value can stay empty.
 */
export function BodyPage({ settings, onBack }: { settings: Settings; onBack: () => void }) {
  const [draft, setDraft] = useState<Draft>({
    bodyWeightKg: settings.bodyWeightKg,
    heightCm: settings.heightCm,
    birthYear: settings.birthYear,
    sex: settings.sex,
  });
  const saver = useAutoSave(async (value: Draft) => {
    await updateSettings(value);
  });
  const change = (next: Draft) => {
    setDraft(next);
    saver.schedule(next);
  };
  const maxBirthYear = new Date().getFullYear() - 14;

  return (
    <SettingsPage title="Körperdaten" onBack={onBack} status={saver.status} error={saver.error}>
      <p className={styles['hint']}>
        Alles optional. Damit ordnet Primed Kohlenhydrate, Protein und dein Kaloriensoll nach Empfehlungen für
        Sportler ein.
      </p>
      <div className={styles['card']}>
        <SettingRow label="Körpergewicht angeben" hint="Bedarf vor dem Training, g pro kg im Verlauf">
          <Switch
            label="Körpergewicht angeben"
            checked={draft.bodyWeightKg !== null}
            onChange={(on) => {
              change({ ...draft, bodyWeightKg: on ? DEFAULTS.bodyWeightKg : null });
            }}
          />
        </SettingRow>
        {draft.bodyWeightKg !== null && (
          <SettingRow label="Körpergewicht">
            <Stepper
              label="Körpergewicht"
              value={draft.bodyWeightKg}
              min={30}
              max={250}
              step={1}
              unit="kg"
              onChange={(bodyWeightKg) => {
                change({ ...draft, bodyWeightKg });
              }}
            />
          </SettingRow>
        )}
      </div>
      <p className={styles['hint']}>
        Größe, Geburtsjahr und Geschlecht schätzen deinen Grundumsatz. Liegt dein Soll oder dein Essen
        darunter, weist dich der Verlauf darauf hin.
      </p>
      <div className={styles['card']}>
        <SettingRow label="Größe angeben">
          <Switch
            label="Größe angeben"
            checked={draft.heightCm !== null}
            onChange={(on) => {
              change({ ...draft, heightCm: on ? DEFAULTS.heightCm : null });
            }}
          />
        </SettingRow>
        {draft.heightCm !== null && (
          <SettingRow label="Größe">
            <Stepper
              label="Größe"
              value={draft.heightCm}
              min={120}
              max={230}
              step={1}
              unit="cm"
              onChange={(heightCm) => {
                change({ ...draft, heightCm });
              }}
            />
          </SettingRow>
        )}
        <SettingRow label="Geburtsjahr angeben">
          <Switch
            label="Geburtsjahr angeben"
            checked={draft.birthYear !== null}
            onChange={(on) => {
              change({ ...draft, birthYear: on ? Math.min(DEFAULTS.birthYear, maxBirthYear) : null });
            }}
          />
        </SettingRow>
        {draft.birthYear !== null && (
          <SettingRow label="Geburtsjahr">
            <Stepper
              label="Geburtsjahr"
              value={draft.birthYear}
              min={1920}
              max={maxBirthYear}
              step={1}
              format={String}
              onChange={(birthYear) => {
                change({ ...draft, birthYear });
              }}
            />
          </SettingRow>
        )}
      </div>
      <div className={menu['segment']} role="group" aria-label="Geschlecht">
        {SEXES.map((s) => (
          <button
            key={s.label}
            type="button"
            aria-pressed={draft.sex === s.id}
            onClick={() => {
              change({ ...draft, sex: s.id });
            }}
          >
            {s.label}
          </button>
        ))}
      </div>
      <p className={styles['hint']}>
        Nur für die Formel des Grundumsatzes (Mifflin-St Jeor), die zwischen Frauen und Männern unterscheidet.
      </p>
    </SettingsPage>
  );
}
