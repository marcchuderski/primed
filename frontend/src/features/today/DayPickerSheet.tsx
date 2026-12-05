import { CircleDashed, CircleSlash2, Hamburger } from 'lucide-react';
import { useEffect, useState } from 'react';
import { setFlexDay, setStatsExcluded, type Day } from '../../api/days.ts';
import { fetchHistory } from '../../api/history.ts';
import { Sheet } from '../../components/Sheet/Sheet.tsx';
import { Loading, SkeletonRows } from '../../components/Skeleton/Skeleton.tsx';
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
 * Today and the days of the edit window with their status; tap opens the day (D-178). Layout: proposal
 * tag-waehlen, variant C (D-223): one grouped list, the status mark in its own column (dashed circle while
 * today runs), then two quiet toggles. ⊘ leaves the day out of the statistics or counts it again (D-180);
 * the burger marks a Gönnertag (D-216). Both flags exclude each other; the server clears the other one.
 */
export function DayPickerSheet({
  today,
  selected,
  tolerancePct,
  gaining = false,
  onPick,
  onFlagsChange,
  onClose,
}: {
  today: string;
  selected: string;
  tolerancePct: number;
  /** Goal "aufbauen" (D-224). */
  gaining?: boolean;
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
        // The list still works without the status.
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
      <p className={styles['hint']}>Tag antippen zum Nachtragen, bis {EDIT_WINDOW_DAYS} Tage zurück.</p>
      {/* One-line legend for the two buttons in each row (same order as the buttons). */}
      <p className={styles['legend']}>
        <Hamburger size={15} strokeWidth={2.2} aria-hidden="true" /> Gönnertag
        <span className={styles['dot']} aria-hidden="true">
          ·
        </span>
        <CircleSlash2 size={15} strokeWidth={2.2} aria-hidden="true" /> Nicht mitzählen
      </p>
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
        <ul className={styles['group']}>
          {dates.map((date, i) => {
            const day = days.get(date);
            const label = i === 0 ? 'Heute' : i === 1 ? 'Gestern' : formatWeekday(date);
            // Today runs until it is marked: a flag set on today replaces the dashed circle at once.
            const status =
              day === undefined
                ? null
                : day.isToday
                  ? day.flexDay === true
                    ? 'flex'
                    : day.statsExcluded
                      ? 'excluded'
                      : 'running'
                  : dayStatus(day, tolerancePct, gaining);
            // One spoken name instead of the texts read without separators.
            const name = [
              `${i < 2 ? `${label} · ` : ''}${formatShortDay(date)}`,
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
                  {/* Variant C (D-223): label and date on one line, the status mark in its own column. */}
                  <span className={styles['label']}>
                    <span className={styles['name']}>{label}</span>
                    <span className={`${styles['meta'] ?? ''} num`}>
                      {i < 2 ? formatShortDay(date) : formatDayMonth(date)}
                    </span>
                  </span>
                  <span className={styles['status']}>
                    {status === 'running' ? (
                      <CircleDashed
                        size={20}
                        strokeWidth={2.2}
                        className={styles['running']}
                        aria-hidden="true"
                      />
                    ) : (
                      status !== null && <StatusMark status={status} />
                    )}
                  </span>
                </button>
                <span className={styles['sep']} aria-hidden="true" />
                {day === undefined ? (
                  <>
                    <span className={styles['toggle']} aria-hidden="true" />
                    <span className={styles['toggle']} aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      className={styles['toggle']}
                      aria-label={`${formatShortDay(date)} als Gönnertag`}
                      aria-pressed={day.flexDay === true}
                      disabled={busy !== null}
                      onClick={() => {
                        toggle(day, 'flex');
                      }}
                    >
                      <Hamburger size={18} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={styles['toggle']}
                      aria-label={`${formatShortDay(date)} nicht mitzählen`}
                      aria-pressed={day.statsExcluded}
                      disabled={busy !== null}
                      onClick={() => {
                        toggle(day, 'excluded');
                      }}
                    >
                      <CircleSlash2 size={18} strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Sheet>
  );
}
