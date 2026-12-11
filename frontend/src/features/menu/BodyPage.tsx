import { useRef, useState } from 'react';
import { updateSettings, type Settings } from '../../api/days.ts';
import { selectOnFocus } from '../../components/selectOnFocus.ts';
import { formatKg, parseKg, type ActivityLevel } from '../../domain/weight.ts';
import { changedFields, type Draft } from './bodyDraft.ts';
import { SettingRow, SettingsPage } from './SettingsPage.tsx';
import { useAutoSave } from './useAutoSave.ts';
import menu from './MenuScreen.module.css';
import styles from './Settings.module.css';

const SEXES: { id: Settings['sex']; label: string }[] = [
  { id: 'female', label: 'Weiblich' },
  { id: 'male', label: 'Männlich' },
  { id: null, label: 'Keine Angabe' },
];

/** Short labels for the segment (16.1); the history keeps the long ones from weight.ts. */
const ACTIVITIES: { id: ActivityLevel; label: string }[] = [
  { id: 'sitting', label: 'Sitzend' },
  { id: 'standing', label: 'Auf den Beinen' },
  { id: 'heavy', label: 'Schwer' },
];

const MIN_HEIGHT = 120;
const MAX_HEIGHT = 230;
const MIN_BIRTH_YEAR = 1920;

/** Local calendar day (YYYY-MM-DD); the server checks the logical day again. */
function localToday(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${String(d.getFullYear())}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "2025-12-06" → "06.12.2025". */
function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d ?? ''}.${m ?? ''}.${y ?? ''}`;
}

function wholeNumber(text: string, digits: number, min: number, max: number): number | null {
  const trimmed = text.trim();
  if (!new RegExp(`^\\d{${String(digits)}}$`).test(trimmed)) {
    return null;
  }
  const n = Number(trimmed);
  return n >= min && n <= max ? n : null;
}

/**
 * A typed number (16.1): empty means "no value" and clears it, invalid text is marked and not saved. Every field
 * has the same width and a unit column (empty when there is no unit), so all values end on one edge.
 */
function NumberField({
  label,
  value,
  unit,
  decimal = false,
  maxLength,
  format,
  parse,
  onChange,
}: {
  label: string;
  value: number | null;
  unit: string;
  decimal?: boolean;
  maxLength: number;
  format: (n: number) => string;
  parse: (text: string) => number | null;
  onChange: (n: number | null) => void;
}) {
  const [text, setText] = useState(value === null ? '' : format(value));
  const invalid = text.trim() !== '' && parse(text) === null;
  return (
    <span className={styles['kg']}>
      <input
        inputMode={decimal ? 'decimal' : 'numeric'}
        aria-label={unit === '' ? label : `${label} in ${unit}`}
        aria-invalid={invalid}
        value={text}
        placeholder="–"
        onFocus={selectOnFocus}
        onChange={(e) => {
          const next = e.target.value.replace(decimal ? /[^\d,.]/g : /\D/g, '').slice(0, maxLength);
          setText(next);
          if (next.trim() === '') {
            onChange(null);
            return;
          }
          const n = parse(next);
          if (n !== null) {
            onChange(n);
          }
        }}
      />
      <span>{unit}</span>
    </span>
  );
}

/**
 * Optional body data (D-214, D-215, D-217, D-218), cleaned up in 16.1: weight as current, start and goal for the
 * pre-workout need and the history; everyday activity, height, birth year and sex for the estimated expenditure.
 * An empty field is "no value", so there are no switches; explanations are collected at the end.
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
  const kgField = { unit: 'kg', decimal: true, maxLength: 5, format: formatKg, parse: parseKg };

  return (
    <SettingsPage title="Körperdaten" onBack={onBack} status={saver.status} error={saver.error}>
      <p className={styles['hint']}>Alles freiwillig. Leere Felder lässt Primed einfach weg.</p>

      <section className={styles['section']} aria-labelledby="body-weight">
        <h2 id="body-weight" className={styles['sectionLabel']}>
          Gewicht
        </h2>
        <div className={styles['card']}>
          <SettingRow label="Aktuell" hint="Morgens gewogen">
            <NumberField
              label="Aktuelles Gewicht"
              value={draft.bodyWeightKg}
              {...kgField}
              onChange={(kg) => {
                change({ ...draft, bodyWeightKg: kg });
              }}
            />
          </SettingRow>
          <div className={styles['row']}>
            <span className={styles['rowTexts']}>
              <span className={styles['rowLabel']}>Start</span>
              {draft.startWeightKg !== null && (
                <span className={styles['rowHint']}>
                  am{' '}
                  <span className={styles['dateInline']}>
                    {formatDate(draft.startWeightDate ?? today)}
                    <input
                      type="date"
                      aria-label="Datum des Startgewichts"
                      value={draft.startWeightDate ?? today}
                      max={today}
                      onClick={(e) => {
                        // The input is invisible over the date; open the picker on click (iOS does this by itself).
                        try {
                          e.currentTarget.showPicker();
                        } catch {
                          // Not supported or not allowed here; typing still works.
                        }
                      }}
                      onChange={(e) => {
                        if (e.target.value !== '' && e.target.value <= today) {
                          change({ ...draft, startWeightDate: e.target.value });
                        }
                      }}
                    />
                  </span>
                </span>
              )}
            </span>
            <NumberField
              label="Startgewicht"
              value={draft.startWeightKg}
              {...kgField}
              onChange={(kg) => {
                change({ ...draft, startWeightKg: kg, startWeightDate: draft.startWeightDate ?? today });
              }}
            />
          </div>
          <SettingRow label="Ziel">
            <NumberField
              label="Zielgewicht"
              value={draft.goalWeightKg}
              {...kgField}
              onChange={(kg) => {
                change({ ...draft, goalWeightKg: kg });
              }}
            />
          </SettingRow>
        </div>
      </section>

      <section className={styles['section']} aria-labelledby="body-activity">
        <h2 id="body-activity" className={styles['sectionLabel']}>
          Alltag ohne Training
        </h2>
        <div
          className={`${menu['segment'] ?? ''} ${styles['oneLine'] ?? ''}`}
          role="group"
          aria-labelledby="body-activity"
        >
          {ACTIVITIES.map((a) => (
            <button
              key={a.id}
              type="button"
              aria-pressed={draft.activityLevel === a.id}
              onClick={() => {
                change({ ...draft, activityLevel: a.id });
              }}
            >
              {a.label}
            </button>
          ))}
        </div>
      </section>

      <section className={styles['section']} aria-labelledby="body-ree">
        <h2 id="body-ree" className={styles['sectionLabel']}>
          Für den Grundumsatz
        </h2>
        <div className={styles['card']}>
          <SettingRow label="Größe">
            <NumberField
              label="Größe"
              value={draft.heightCm}
              unit="cm"
              maxLength={3}
              format={String}
              parse={(t) => wholeNumber(t, 3, MIN_HEIGHT, MAX_HEIGHT)}
              onChange={(heightCm) => {
                change({ ...draft, heightCm });
              }}
            />
          </SettingRow>
          <SettingRow label="Geburtsjahr">
            <NumberField
              label="Geburtsjahr"
              value={draft.birthYear}
              unit=""
              maxLength={4}
              format={String}
              parse={(t) => wholeNumber(t, 4, MIN_BIRTH_YEAR, maxBirthYear)}
              onChange={(birthYear) => {
                change({ ...draft, birthYear });
              }}
            />
          </SettingRow>
          <div className={styles['segmentRow']}>
            <span id="body-sex" className={styles['rowLabel']}>
              Geschlecht
            </span>
            <div
              className={`${menu['segment'] ?? ''} ${styles['oneLine'] ?? ''}`}
              role="group"
              aria-labelledby="body-sex"
            >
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
          </div>
        </div>
      </section>

      <div className={styles['notes']}>
        <p>
          <b>Gewicht</b> für den Bedarf vor dem Training und den Verlauf. Trag es ein, wenn du dich gewogen
          hast, etwa alle ein bis zwei Monate. Frühere Werte bleiben, damit vergangene Zeiträume mit dem
          damaligen Gewicht rechnen.
        </p>
        <p>
          <b>Alltag</b> für den geschätzten Verbrauch im Verlauf.
        </p>
        <p>
          <b>Größe, Geburtsjahr und Geschlecht</b> für den Grundumsatz (Mifflin-St Jeor). Liegt dein Soll oder
          dein Essen darunter, weist dich der Verlauf darauf hin.
        </p>
      </div>
    </SettingsPage>
  );
}
