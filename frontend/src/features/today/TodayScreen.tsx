import { ArrowDown, ChevronDown, History, Lock, Moon, PersonRunning, Plus, WandSparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fetchDay, fetchSettings, fetchToday, type Day, type Settings } from '../../api/days.ts';
import { Button } from '../../components/Button/Button.tsx';
import { Footer } from '../../components/Footer/Footer.tsx';
import { LoadError } from '../../components/LoadError/LoadError.tsx';
import { checkpointFor, eatenUntil } from '../../domain/checkpoint.ts';
import { greetingLine } from '../../domain/greeting.ts';
import {
  EDIT_WINDOW_DAYS,
  formatLongDay,
  formatShortDay,
  kcalDeviationPct,
  pastDayDefaultTime,
} from '../../domain/pastDay.ts';
import { rateKcal } from '../../domain/rating.ts';
import { fatReference, sumMacros } from '../../domain/targets.ts';
import { berlinLogicalDate, berlinWallMinute, formatClock, toLogicalMinute } from '../../domain/time.ts';
import { dayMarks } from '../../domain/dayMarks.ts';
import { directionOf } from '../../domain/energy.ts';
import type { EntryMacros } from '../../domain/types.ts';
import { deleteEntry, fetchEntries, updateEntry, type Entry } from '../../api/entries.ts';
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog.tsx';
import { EntryItem } from '../entries/EntryItem.tsx';
import { entryAmountText } from '../entries/entryText.ts';
import { quantityFoodForEntry } from '../entries/entryQuantity.ts';
import { QuantitySheet } from '../entries/QuantitySheet.tsx';
import { AddFlow } from '../add/AddFlow.tsx';
import { SuggestionsSheet } from '../suggestions/SuggestionsSheet.tsx';
import { DayPickerSheet } from './DayPickerSheet.tsx';
import { MacroCard } from './MacroCard.tsx';
import { TodaySkeleton } from './TodaySkeleton.tsx';
import { DayTypeSheet } from './DayTypeSheet.tsx';
import { useNow } from './useNow.ts';
import styles from './TodayScreen.module.css';

/** How long a new entry and the protein delta stay highlighted (D-206). */
const FRESH_MS = 1500;

const DEFAULT_DAY_BOUNDARY_MIN = 120;

interface TodayData {
  day: Day;
  settings: Settings;
  entries: Entry[];
}

function toEntryMacros(entries: readonly Entry[], dayBoundaryMin: number): EntryMacros[] {
  return entries.map((e) => ({ ...e.nutrients, logicalMinute: toLogicalMinute(e.timeMin, dayBoundaryMin) }));
}

/**
 * Screen 03 "Heute" (DESIGN.md §6, BRIEFING §4/§4a) for today or a past day (D-178): `date` null shows today.
 * Past days inside the edit window can be changed; older days are read only (D-176).
 */
export function TodayScreen({
  displayName,
  date = null,
  onDateChange = () => undefined,
}: {
  displayName: string;
  date?: string | null;
  onDateChange?: (date: string | null) => void;
}) {
  const [data, setData] = useState<TodayData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [dayPickerOpen, setDayPickerOpen] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);
  const [adding, setAdding] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [deleting, setDeleting] = useState<Entry | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  // Bumped by "Nochmal versuchen" to load again after an error (D-207).
  const [attempt, setAttempt] = useState(0);
  // Entries just added and their protein: highlighted for a moment after the sheet closes (D-206).
  const [fresh, setFresh] = useState<{ ids: number[]; protein: number } | null>(null);

  useEffect(() => {
    if (fresh === null) {
      return;
    }
    const timer = window.setTimeout(() => {
      setFresh(null);
    }, FRESH_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [fresh]);
  const now = useNow();
  // Reload whenever a new logical day starts while the app is open (day boundary 02:00).
  const dayKey = berlinLogicalDate(now, data?.settings.dayBoundaryMin ?? DEFAULT_DAY_BOUNDARY_MIN);

  useEffect(() => {
    let cancelled = false;
    Promise.all([date === null ? fetchToday() : fetchDay(date), fetchSettings()])
      .then(async ([day, settings]) => ({ day, settings, entries: await fetchEntries(day.date) }))
      .then((loaded) => {
        if (!cancelled) {
          setData(loaded);
          setError(null);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Es ist ein Fehler aufgetreten.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [dayKey, date, attempt]);

  function replaceEntries(entries: Entry[]) {
    setData((current) => (current === null ? current : { ...current, entries }));
  }

  /** Replaces the list after adding and marks what is new compared to `before`. */
  function showAdded(before: readonly Entry[], entries: Entry[]) {
    replaceEntries(entries);
    const known = new Set(before.map((e) => e.id));
    const added = entries.filter((e) => !known.has(e.id));
    if (added.length > 0) {
      setFresh({
        ids: added.map((e) => e.id),
        protein: added.reduce((sum, e) => sum + e.nutrients.protein, 0),
      });
    }
  }

  const minuteNow = data === null ? 0 : toLogicalMinute(berlinWallMinute(now), data.settings.dayBoundaryMin);

  if (data === null) {
    if (error === null) {
      return <TodaySkeleton />;
    }
    return (
      <div className={styles['screen']}>
        <div className={styles['intro']}>
          <h1 className={styles['hello']}>Hey, {displayName}.</h1>
        </div>
        <LoadError
          title={
            date === null
              ? 'Dein Tag lässt sich gerade nicht laden.'
              : 'Der Tag lässt sich gerade nicht laden.'
          }
          message={error}
          onRetry={() => {
            setError(null);
            setAttempt((n) => n + 1);
          }}
        />
      </div>
    );
  }

  const { day, settings } = data;
  const isToday = day.isToday;
  const editable = day.editable;
  const entries = toEntryMacros(data.entries, settings.dayBoundaryMin);
  const eaten = sumMacros(entries);
  // Checkpoints and suggestions only make sense for the running day (D-178).
  const checkpoint = isToday
    ? checkpointFor(day, day.targets, settings.checkpoint, {
        bodyWeightKg: settings.bodyWeightKg,
        restDayCarbs: settings.restDayCarbs,
      })
    : null;
  // Goal "aufbauen": a deficit is "zu wenig" then (D-217, D-224).
  const gaining = directionOf(settings.bodyWeightKg, settings.goalWeightKg) === 'gain';
  const rating =
    isToday || data.entries.length === 0
      ? null
      : {
          status: rateKcal(eaten.kcal, day.targets.kcal, settings.tolerancePct, gaining),
          deviation: kcalDeviationPct(eaten.kcal, day.targets.kcal),
        };
  // Status symbols next to the bars (D-227): finished days always, the running day from 20:00 or once a target is reached.
  const marks = dayMarks({
    eaten,
    targets: day.targets,
    fatReference: fatReference(day.targets),
    isTraining: day.isTraining,
    direction: directionOf(settings.bodyWeightKg, settings.goalWeightKg),
    tolerancePct: settings.tolerancePct,
    wallMinute: berlinWallMinute(now),
    isPast: !day.isToday,
    // Gönnertage and days that do not count (left out, or finished without entries, D-228) show no symbols.
    rated: day.flexDay !== true && !day.statsExcluded && (day.isToday || entries.length > 0),
  });
  const greeting = greetingLine({
    date: day.date,
    now: minuteNow,
    dayBoundaryMin: settings.dayBoundaryMin,
    dayTypeName: day.dayTypeName,
    day,
    checkpoint,
    targets: day.targets,
    eaten,
    entryCount: entries.length,
    tolerancePct: settings.tolerancePct,
    flexDay: day.flexDay === true,
    bodyWeightKg: settings.bodyWeightKg,
    gaining,
  });
  // PersonRunning as for "Aktivität" in the history (D-233); drawn larger, its glyph is smaller than the moon.
  const ChipIcon = day.isTraining ? PersonRunning : Moon;
  const chipText =
    day.isTraining && day.trainingStart !== null
      ? `${day.dayTypeName} · ${formatClock(day.trainingStart)}`
      : day.dayTypeName;

  const dayTypeChip = (
    <button
      type="button"
      className={styles['chip']}
      aria-haspopup="dialog"
      aria-label={editable ? `Tagesart: ${chipText}. Ändern` : `Tagesart: ${chipText}`}
      disabled={!editable}
      onClick={() => {
        setPickerOpen(true);
      }}
    >
      <ChipIcon
        size={day.isTraining ? 18 : 16}
        strokeWidth={2.4}
        className={styles['chipIcon']}
        aria-hidden="true"
      />
      <span className={styles['chipText']}>{chipText}</span>
      {editable && <ChevronDown size={14} strokeWidth={2.4} aria-hidden="true" />}
    </button>
  );

  // Date and day type look the same on every day; only the banner marks a past day (D-178).
  const chipRow = (
    <div className={styles['chips']}>
      <button
        type="button"
        className={`${styles['chip'] ?? ''} ${styles['dateChip'] ?? ''}`}
        aria-haspopup="dialog"
        aria-label={`${formatLongDay(day.date)}, anderen Tag wählen`}
        onClick={() => {
          setDayPickerOpen(true);
        }}
      >
        {formatShortDay(day.date)}
        <ChevronDown size={14} strokeWidth={2.4} aria-hidden="true" />
      </button>
      {dayTypeChip}
    </div>
  );

  return (
    <div className={styles['screen']}>
      {isToday ? (
        <>
          <div className={styles['intro']}>
            <h1 className={styles['hello']}>Hey, {displayName}.</h1>
            <p className={styles['greeting']}>{greeting}</p>
          </div>
          {chipRow}
        </>
      ) : (
        <>
          <div className={styles['banner']} role="status">
            {editable ? (
              <History size={20} strokeWidth={2.2} aria-hidden="true" />
            ) : (
              <Lock size={18} strokeWidth={2.2} aria-hidden="true" />
            )}
            <span className={styles['bannerText']}>
              {editable ? (
                <strong>Du bearbeitest {formatShortDay(day.date)}</strong>
              ) : (
                <>
                  <strong>Nur ansehen</strong>
                  <span>Nachtragen geht bis {EDIT_WINDOW_DAYS} Tage zurück.</span>
                </>
              )}
            </span>
            <button
              type="button"
              className={styles['bannerButton']}
              onClick={() => {
                onDateChange(null);
              }}
            >
              Zu heute
            </button>
          </div>
          {chipRow}
        </>
      )}

      <MacroCard
        day={day}
        checkpoint={checkpoint}
        entries={entries}
        eaten={eaten}
        rating={rating}
        now={minuteNow}
        proteinDelta={fresh !== null && fresh.protein >= 1 ? fresh.protein : null}
        marks={marks}
      />

      <section className={styles['section']} aria-labelledby="today-entries">
        <h2 id="today-entries" className={styles['sectionTitle']}>
          Einträge
        </h2>
        {data.entries.length === 0 ? (
          // Empty day with a next step (D-207, reference screen 21); read-only days only say so.
          <div className={styles['empty']}>
            <p className={styles['emptyText']}>
              {editable ? 'Noch nichts eingetragen.' : 'Nichts eingetragen.'}
            </p>
            {editable && (
              <p className={styles['emptyHint']}>
                <ArrowDown size={16} strokeWidth={2.2} aria-hidden="true" />
                {isToday
                  ? 'Unten über „Hinzufügen“ oder „Vorschläge“'
                  : `Unten über „Für ${formatShortDay(day.date)} hinzufügen“`}
              </p>
            )}
          </div>
        ) : (
          <ul className={styles['list']}>
            {[...data.entries].reverse().map((entry) => (
              <EntryItem
                key={entry.id}
                entry={entry}
                fresh={fresh?.ids.includes(entry.id) === true}
                onEdit={editable ? setEditing : undefined}
                onDelete={editable ? setDeleting : undefined}
              />
            ))}
          </ul>
        )}
      </section>

      {/* Main actions within thumb reach, like the fixed bar in the Essen tab (D-183). */}
      {editable && (
        <div className={styles['actionBar']}>
          {isToday && (
            <Button
              variant="tonal"
              aria-haspopup="dialog"
              onClick={() => {
                setSuggesting(true);
              }}
            >
              <WandSparkles size={20} strokeWidth={2} aria-hidden="true" />
              Vorschläge
            </Button>
          )}
          <Button
            className={styles['addButton']}
            aria-haspopup="dialog"
            onClick={() => {
              setAdding(true);
            }}
          >
            <Plus size={20} strokeWidth={2.4} aria-hidden="true" />
            {isToday ? 'Hinzufügen' : `Für ${formatShortDay(day.date)} hinzufügen`}
          </Button>
        </div>
      )}

      <Footer />

      {suggesting && (
        <SuggestionsSheet
          day={day}
          settings={settings}
          now={minuteNow}
          checkpoint={checkpoint}
          eaten={eaten}
          eatenUntilCheckpoint={checkpoint === null ? null : eatenUntil(entries, checkpoint.time)}
          onClose={() => {
            setSuggesting(false);
          }}
          onAdded={() => {
            fetchEntries(day.date)
              .then((next) => {
                showAdded(data.entries, next);
              })
              .catch(() => {
                // The list refreshes on the next load.
              });
          }}
        />
      )}

      {adding && (
        <AddFlow
          day={day}
          eatenBefore={eaten}
          checkpoint={checkpoint}
          ai={settings.ai}
          pastDay={
            isToday
              ? undefined
              : {
                  defaultTime: pastDayDefaultTime(data.entries, settings.dayBoundaryMin),
                  short: formatShortDay(day.date),
                  long: formatLongDay(day.date),
                }
          }
          onClose={() => {
            setAdding(false);
          }}
          onAdded={(entry) => {
            setAdding(false);
            if (entry.date === day.date) {
              fetchEntries(day.date)
                .then((next) => {
                  showAdded(data.entries, next);
                })
                .catch(() => {
                  showAdded(data.entries, [...data.entries, entry]);
                });
            }
          }}
        />
      )}

      {editing !== null && (
        <QuantitySheet
          open
          mode="edit"
          food={quantityFoodForEntry(editing)}
          initial={{
            amount: editing.amount,
            unit: editing.unit,
            timeMin: editing.timeMin,
          }}
          targets={day.targets}
          checkpoint={checkpoint}
          eatenBefore={sumMacros(
            toEntryMacros(
              data.entries.filter((e) => e.id !== editing.id),
              settings.dayBoundaryMin,
            ),
          )}
          onClose={() => {
            setEditing(null);
          }}
          onDelete={() => {
            setDeleting(editing);
          }}
          onSubmit={async ({ amount, unit, timeMin }) => {
            const saved = await updateEntry(editing.id, { amount, unit, timeMin });
            setEditing(null);
            replaceEntries(data.entries.map((e) => (e.id === saved.id ? saved : e)));
          }}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="Eintrag löschen?"
        text={
          deleting === null
            ? ''
            : `${deleting.name} · ${entryAmountText(deleting)} wird aus diesem Tag entfernt.`
        }
        confirmLabel="Löschen"
        busy={deleteBusy}
        onCancel={() => {
          setDeleting(null);
        }}
        onConfirm={() => {
          if (deleting === null) {
            return;
          }
          setDeleteBusy(true);
          deleteEntry(deleting.id)
            .then(() => {
              replaceEntries(data.entries.filter((e) => e.id !== deleting.id));
              setEditing(null);
              setDeleting(null);
            })
            .catch((e: unknown) => {
              setError(e instanceof Error ? e.message : 'Löschen fehlgeschlagen.');
              setDeleting(null);
            })
            .finally(() => {
              setDeleteBusy(false);
            });
        }}
      />

      {dayPickerOpen && (
        <DayPickerSheet
          today={dayKey}
          selected={day.date}
          tolerancePct={settings.tolerancePct}
          gaining={gaining}
          onClose={() => {
            setDayPickerOpen(false);
          }}
          onPick={(picked) => {
            setDayPickerOpen(false);
            onDateChange(picked === dayKey ? null : picked);
          }}
          onFlagsChange={(saved) => {
            setData((current) => (current?.day.date === saved.date ? { ...current, day: saved } : current));
          }}
        />
      )}

      {pickerOpen && (
        <DayTypeSheet
          open
          day={day}
          settings={settings}
          onClose={() => {
            setPickerOpen(false);
          }}
          onSaved={(saved) => {
            setData({ ...data, day: saved });
            setPickerOpen(false);
          }}
        />
      )}
    </div>
  );
}
