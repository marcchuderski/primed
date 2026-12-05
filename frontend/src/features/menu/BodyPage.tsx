import { useRef, useState } from 'react';
import { updateSettings, type Settings } from '../../api/days.ts';
import { selectOnFocus } from '../../components/selectOnFocus.ts';
import { Stepper } from '../../components/Stepper/Stepper.tsx';
import { Switch } from '../../components/Switch/Switch.tsx';
import { ACTIVITY_LABEL, formatKg, parseKg, type ActivityLevel } from '../../domain/weight.ts';
import { changedFields, type Draft } from './bodyDraft.ts';
import { SettingRow, SettingsPage } from './SettingsPage.tsx';
import { useAutoSave } from './useAutoSave.ts';
import menu from './MenuScreen.module.css';
import styles from './Settings.module.css';

/** Presets when a value is switched on. */
const DEFAULTS = { bodyWeightKg: 75, heightCm: 175, birthYear: 1990 } as const;

const SEXES: { id: Settings['sex']; label: string }[] = [
  { id: 'female', label: 'Weiblich' },
  { id: 'male', label: 'Männlich' },
  { id: null, label: 'Keine Angabe' },
];

const ACTIVITIES: ActivityLevel[] = ['sitting', 'standing', 'heavy'];

/** Local calendar day (YYYY-MM-DD); the server checks the logical day again. */
function localToday(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Weight in kg, typed with comma (D-217): 30–250, one decimal. Invalid text is marked and not saved;
 * empty text clears the value when `optional`, otherwise it keeps the last value.
 */
function KgField({
  label,
  value,
  optional,
  onChange,
}: {
  label: string;
  value: number | null;
  optional: boolean;
  onChange: (kg: number | null) => void;
}) {
  const [text, setText] = useState(value === null ? '' : formatKg(value));
  const invalid = text.trim() !== '' && parseKg(text) === null;
  return (
    <span className={styles['kg']}>
      <input
        inputMode="decimal"
        aria-label={`${label} in kg`}
        aria-invalid={invalid}
        value={text}
        placeholder="–"
        onFocus={selectOnFocus}
        onChange={(e) => {
          const next = e.target.value.replace(/[^\d,.]/g, '').slice(0, 5);
          setText(next);
          if (next.trim() === '') {
            if (optional) {
              onChange(null);
            }
            return;
          }
          const kg = parseKg(next);
          if (kg !== null) {
            onChange(kg);
          }
        }}
      />
      <span>kg</span>
    </span>
  );
}

/**
 * Optional body data (D-214, D-215, D-217, D-218): weight as start, current and goal for the pre-workout need
 * and the history; everyday activity, height, birth year and sex for the estimated expenditure. Every value can
 * stay empty.
 */
export function BodyPage({ settings, onBack }: { settings: Settings; onBack: () => void }) {
  const initial: Draft = {
    bodyWeightKg: settings.bodyWeightKg,
    startWeightKg: settings.startWeightKg,
    startWeightDate: settings.startWeightDate,
    goalWeightKg: settings.goalWeightKg,
    activityLevel: settings.activityLevel,
    heightCm: settings.heightCm,
    birthYear: settings.birthYear,
    sex: settings.sex,
  };
  const [draft, setDraft] = useState<Draft>(initial);
  const saved = useRef<Draft>(initial);
  const saver = useAutoSave(async (value: Draft) => {
    const patch = changedFields(saved.current, value);
    if (Object.keys(patch).length === 0) {
      return;
    }
    await updateSettings(patch);
    saved.current = value;
  });
  const change = (next: Draft) => {
    setDraft(next);
    saver.schedule(next);
  };
  const maxBirthYear = new Date().getFullYear() - 14;
  const today = localToday();

  return (
    <SettingsPage title="Körperdaten" onBack={onBack} status={saver.status} error={saver.error}>
      <p className={styles['hint']}>
        Alles optional. Damit ordnet Primed Kohlenhydrate, Protein und dein Kaloriensoll nach Empfehlungen für
        Sportler ein.
      </p>
      <div className={styles['card']}>
        <SettingRow label="Körpergewicht angeben" hint="Bedarf vor dem Training, Auswertung im Verlauf">
          <Switch
            label="Körpergewicht angeben"
            checked={draft.bodyWeightKg !== null}
            onChange={(on) => {
              change({ ...draft, bodyWeightKg: on ? (draft.startWeightKg ?? DEFAULTS.bodyWeightKg) : null });
            }}
          />
        </SettingRow>
        {draft.bodyWeightKg !== null && (
          <>
            <SettingRow label="Aktuell" hint="Morgens gewogen, vor dem Frühstück">
              <KgField
                label="Aktuelles Gewicht"
                value={draft.bodyWeightKg}
                optional={false}
                onChange={(kg) => {
                  change({ ...draft, bodyWeightKg: kg });
                }}
              />
            </SettingRow>
            <SettingRow label="Start">
              <KgField
                label="Startgewicht"
                value={draft.startWeightKg}
                optional
                onChange={(kg) => {
                  change({ ...draft, startWeightKg: kg, startWeightDate: draft.startWeightDate ?? today });
                }}
              />
            </SettingRow>
            {draft.startWeightKg !== null && (
              <SettingRow label="Start am">
                <input
                  type="date"
                  className={styles['date']}
                  aria-label="Datum des Startgewichts"
                  value={draft.startWeightDate ?? today}
                  max={today}
                  onChange={(e) => {
                    if (e.target.value !== '' && e.target.value <= today) {
                      change({ ...draft, startWeightDate: e.target.value });
                    }
                  }}
                />
              </SettingRow>
            )}
            <SettingRow label="Ziel" hint="Leer lassen, wenn du kein Ziel hast">
              <KgField
                label="Zielgewicht"
                value={draft.goalWeightKg}
                optional
                onChange={(kg) => {
                  change({ ...draft, goalWeightKg: kg });
                }}
              />
            </SettingRow>
          </>
        )}
      </div>
      {draft.bodyWeightKg !== null && (
        <p className={styles['hint']}>
          Trag dein Gewicht ein, wenn du dich gewogen hast, etwa alle ein bis zwei Monate. Frühere Werte
          bleiben gespeichert, damit vergangene Zeiträume mit dem damaligen Gewicht rechnen. Ausschalten
          behält sie.
        </p>
      )}
      <div className={menu['segment']} role="group" aria-label="Alltag">
        {ACTIVITIES.map((level) => (
          <button
            key={level}
            type="button"
            aria-pressed={draft.activityLevel === level}
            onClick={() => {
              change({ ...draft, activityLevel: level });
            }}
          >
            {ACTIVITY_LABEL[level]}
          </button>
        ))}
      </div>
      <p className={styles['hint']}>
        Dein Alltag ohne Training, wie im Fragebogen. Damit schätzt der Verlauf deinen Verbrauch.
      </p>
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
