import { CircleSlash2, Hamburger } from 'lucide-react';
import { useEffect, useState } from 'react';
import { setFlexDay, setStatsExcluded, type Day } from '../../api/days.ts';
import { fetchHistory } from '../../api/history.ts';
import { Sheet } from '../../components/Sheet/Sheet.tsx';
import { Loading, SkeletonRows } from '../../components/Skeleton/Skeleton.tsx';
import { formatInt } from '../../domain/format.ts';
import { dayStatus, STATUS_LABEL, type HistoryDay } from '../../domain/history.ts';
import {
  EDIT_WINDOW_DAYS,
  formatDayMonth,
  formatShortDay,
  formatWeekday,
  windowDates,
} from '../../domain/pastDay.ts';
import { StatusMark } from '../history/StatusMark.tsx';
import styles from './DayPickerSheet.module.css';

/**
 * Mockup a2b: today and the days of the edit window with kcal and rating; tap opens the day (D-178).
 * ⊘ next to each day leaves it out of the statistics or counts it again (D-180); the burger marks a
 * Gönnertag (D-216). Both flags exclude each other; the server clears the other one.
 */
export function DayPickerSheet({
  today,
  selected,
  tolerancePct,
  onPick,
  onFlagsChange,
  onClose,
}: {
  today: string;
  selected: string;
  tolerancePct: number;
  onPick: (date: string) => void;
  /** The saved day after ⊘ or the Gönnertag was toggled. */
  onFlagsChange: (day: Day) => void;
  onClose: () => void;
}) {
  const [days, setDays] = useState<Map<string, HistoryDay> | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dates = windowDates(today);

  useEffect(() => {
    let cancelled = false;
    const range = windowDates(today);
    fetchHistory(range[range.length - 1] ?? today, today)
      .then((history) => {
        if (!cancelled) {
          setDays(new Map(history.days.map((d) => [d.date, d])));
        }
      })
      .catch(() => {
        // The list still works without kcal and rating.
        if (!cancelled) {
          setDays(new Map());
        }
      });
    return () => {
      cancelled = true;
    };
  }, [today]);

  function toggle(day: HistoryDay, flag: 'excluded' | 'flex') {
    setBusy(day.date);
    setError(null);
    const request =
      flag === 'excluded'
        ? setStatsExcluded(day.date, !day.statsExcluded)
        : setFlexDay(day.date, day.flexDay !== true);
    request
      .then((saved) => {
        setDays((current) =>
          current === null
            ? current
            : new Map(current).set(day.date, {
                ...day,
                statsExcluded: saved.statsExcluded,
                flexDay: saved.flexDay === true,
              }),
        );
        onFlagsChange(saved);
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.');
      })
      .finally(() => {
        setBusy(null);
      });
  }

  return (
    <Sheet open title="Tag wählen" onClose={onClose} tone="bg">
      <p className={styles['hint']}>
        Bis zu {EDIT_WINDOW_DAYS} Tage zurück nachtragen oder ganze Tage markieren. Zum Nachtragen den Tag
        antippen.
      </p>
      {/* Legend for the two buttons next to each day, one line per symbol (same order as the buttons). */}
      <ul className={styles['legend']}>
        <li>
          <Hamburger size={16} strokeWidth={2.2} aria-hidden="true" />
          <span>
            <strong>Gönnertag:</strong> für Ausnahmen wie Feiern oder Essen gehen. Zählt in die Energiebilanz,
            nicht in die Bewertung.
          </span>
        </li>
        <li>
          <CircleSlash2 size={16} strokeWidth={2.4} aria-hidden="true" />
          <span>
            <strong>Nicht mitzählen:</strong> z. B. bei Krankheit oder Urlaub.
          </span>
        </li>
      </ul>
      {error !== null && (
        <p className={styles['error']} role="alert">
          {error}
        </p>
      )}
      {days === null ? (
        <Loading>
          <SkeletonRows count={6} />
        </Loading>
      ) : (
        <ul className={styles['list']}>
          {dates.map((date, i) => {
            const day = days.get(date);
            const label = i === 0 ? 'Heute' : i === 1 ? 'Gestern' : formatWeekday(date);
            const status = day === undefined || day.isToday ? null : dayStatus(day, tolerancePct);
            // One spoken name instead of the four texts read without separators.
            const name = [
              `${i < 2 ? `${label} · ` : ''}${formatShortDay(date)}`,
              day !== undefined && day.entryCount > 0 ? `${formatInt(day.eaten.kcal)} kcal` : null,
              day?.dayTypeName ?? null,
              status !== null && status !== 'empty' ? STATUS_LABEL[status] : null,
            ]
              .filter((x) => x !== null)
              .join(', ');
            return (
              <li key={date} className={styles['row']}>
                <button
                  type="button"
                  className={styles['day']}
                  aria-label={name}
                  aria-current={date === selected ? 'date' : undefined}
                  onClick={() => {
                    onPick(date);
                  }}
                >
                  {/* Left: label and date; right: kcal and day type. Flags show as status mark and button. */}
                  <span className={styles['texts']}>
                    <span className={styles['name']}>{label}</span>
                    <span className={styles['meta']}>{formatDayMonth(date)}</span>
                  </span>
                  <span className={`${styles['texts'] ?? ''} ${styles['end'] ?? ''}`}>
                    <span className={`${styles['kcal'] ?? ''} num`}>
                      {day === undefined || day.entryCount === 0 ? '–' : `${formatInt(day.eaten.kcal)} kcal`}
                    </span>
                    {day !== undefined && <span className={styles['meta']}>{day.dayTypeName}</span>}
                  </span>
                  <span className={styles['status']}>
                    {status !== null && status !== 'empty' && <StatusMark status={status} />}
                  </span>
                </button>
                {day !== undefined && (
                  <button
                    type="button"
                    className={styles['exclude']}
                    aria-label={`${formatShortDay(date)} als Gönnertag`}
                    aria-pressed={day.flexDay === true}
                    disabled={busy !== null}
                    onClick={() => {
                      toggle(day, 'flex');
                    }}
                  >
                    <Hamburger size={20} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                )}
                {day !== undefined && (
                  <button
                    type="button"
                    className={styles['exclude']}
                    aria-label={`${formatShortDay(date)} nicht mitzählen`}
                    aria-pressed={day.statsExcluded}
                    disabled={busy !== null}
                    onClick={() => {
                      toggle(day, 'excluded');
                    }}
                  >
                    <CircleSlash2 size={20} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
