import { CircleSlash2, Hamburger, Moon, PersonRunning } from 'lucide-react';
import { formatInt } from '../../domain/format.ts';
import type { HistoryDay } from '../../domain/history.ts';
import {
  activeByWeek,
  compareMonths,
  activitySummary,
  monthSentence,
  monthSeries,
  perMonth,
  perWeek,
  sharePct,
  weekSentence,
  yearSentence,
} from '../../domain/activity.ts';
import { formatWeekday } from '../../domain/pastDay.ts';
import styles from './ActivityCard.module.css';

const WEEK_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/**
 * Card "Aktivität" under the balance (D-225): training days, rest days and Gönnertage of the period, their
 * shares and averages, and one sentence. An addition, not a replacement of "Das Wichtigste" or the balance.
 */
export function ActivityCard({
  scope,
  dates,
  days,
  today,
  planned,
  previous,
}: {
  scope: 'week' | 'month' | 'year';
  /** Dates of the period in order (the week strip uses them). */
  dates: string[];
  days: Map<string, HistoryDay>;
  today: string;
  /** Planned training per ISO weekday from the week template, for days not reached yet (D-225). */
  planned?: Map<number, boolean>;
  /** Days of the previous month, for the month's comparison (D-225); absent while loading or on failure. */
  previous?: HistoryDay[] | undefined;
}) {
  const list = dates.flatMap((d) => {
    const day = days.get(d);
    return day === undefined ? [] : [day];
  });
  const s = activitySummary(list);
  const share = (n: number) => sharePct(n, s.tracked);
  const sentence =
    scope === 'week'
      ? weekSentence(s)
      : scope === 'month'
        ? monthSentence(
            s,
            activeByWeek(list),
            previous === undefined ? null : compareMonths(list, previous, dates[0]?.slice(0, 7) ?? '', today),
          )
        : yearSentence(monthSeries(list));

  return (
    <section className={styles['card']} aria-labelledby="activity-title">
      <h2 id="activity-title" className={styles['title']}>
        Aktivität
      </h2>

      {scope === 'week' && <WeekStrip dates={dates} days={days} today={today} planned={planned} />}

      <dl className={styles['figures']}>
        <Figure
          icon={<PersonRunning size={14} strokeWidth={2.2} aria-hidden="true" />}
          value={s.active}
          label="Aktivitätstage"
        />
        <Figure
          icon={<Moon size={14} strokeWidth={2.2} aria-hidden="true" />}
          value={s.rest}
          label="Ruhetage"
        />
        <Figure
          icon={<Hamburger size={14} strokeWidth={2.2} aria-hidden="true" />}
          value={s.flex}
          label={s.flex === 1 ? 'Gönnertag' : 'Gönnertage'}
        />
      </dl>

      {scope !== 'week' && s.tracked > 0 && (
        <p className={styles['shares']}>
          {`Anteil an ${formatInt(s.tracked)} erfassten Tagen: ${pct(share(s.active))} Aktivität, ${pct(share(s.rest))} Ruhe, ${pct(share(s.flex))} Gönner`}
        </p>
      )}
      {scope === 'year' && s.tracked > 0 && (
        <p className={styles['shares']}>
          {`Ø ${fmt(perWeek(s.active, s.tracked))} Aktivitätstage pro Woche · Ø ${fmt(perWeek(s.rest, s.tracked))} Ruhetage pro Woche · Ø ${fmt(perMonth(s.flex, s.tracked))} Gönnertage pro Monat`}
        </p>
      )}
      {s.notCounted > 0 && (
        <p className={styles['notCounted']}>{`${formatInt(s.notCounted)} nicht gezählt`}</p>
      )}

      {scope === 'month' && <WeeksBars days={list} />}
      {scope === 'year' && <MonthsBars days={list} year={dates[0]?.slice(0, 4) ?? ''} />}

      {sentence !== null && <p className={styles['sentence']}>{sentence}</p>}
    </section>
  );
}

function Figure({ icon, value, label }: { icon: React.ReactNode; value: number; label: string }) {
  return (
    <div className={styles['figure']}>
      <dt className={styles['figureLabel']}>
        {icon}
        {label}
      </dt>
      <dd className={styles['figureValue']}>{formatInt(value)}</dd>
    </div>
  );
}

/** ISO weekday of a date (1 = Monday). */
function isoWeekday(date: string): number {
  const sunday0 = new Date(`${date}T12:00:00Z`).getUTCDay();
  return sunday0 === 0 ? 7 : sunday0;
}

/**
 * Seven cells (D-225, D-229): Aktivität filled, Ruhetag with a quiet frame; a Gönnertag keeps its kind and gets a
 * small burger badge; nicht gezählt (left out or finished without entries, D-228) with `CircleSlash2`; days not
 * reached yet with the planned kind from the week template, faded.
 */
function WeekStrip({
  dates,
  days,
  today,
  planned,
}: {
  dates: string[];
  days: Map<string, HistoryDay>;
  today: string;
  planned: Map<number, boolean> | undefined;
}) {
  return (
    <ol className={styles['strip']} aria-label="Aktivität der Woche">
      {dates.map((date, i) => {
        const day = days.get(date);
        const notCounted = day !== undefined && !day.isToday && (day.statsExcluded || day.entryCount === 0);
        const future = day === undefined && date > today;
        const training = day !== undefined ? day.isTraining : (planned?.get(isoWeekday(date)) ?? null);
        const kind =
          notCounted || (day === undefined && !future)
            ? 'none'
            : training === true
              ? 'active'
              : training === false
                ? 'rest'
                : 'none';
        const flex = day?.flexDay === true && !notCounted;
        const word = kind === 'active' ? 'Aktivität' : kind === 'rest' ? 'Ruhetag' : 'nicht gezählt';
        const label = `${formatWeekday(date)}: ${future ? `geplant, ${word}` : flex ? `${word}, Gönnertag` : word}`;
        return (
          <li
            key={date}
            className={`${styles['cell'] ?? ''} ${styles[kind] ?? ''} ${future ? (styles['future'] ?? '') : ''}`}
            aria-label={label}
          >
            <span className={styles['cellIcon']} aria-hidden="true">
              {kind === 'active' && <PersonRunning size={16} strokeWidth={2.2} />}
              {kind === 'rest' && <Moon size={16} strokeWidth={2.2} />}
              {kind === 'none' && !future && <CircleSlash2 size={16} strokeWidth={2.2} />}
              {flex && (
                <em className={styles['badge']}>
                  <Hamburger size={11} strokeWidth={2.4} />
                </em>
              )}
            </span>
            <span className={styles['cellDay']} aria-hidden="true">
              {WEEK_SHORT[i] ?? ''}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function WeeksBars({ days }: { days: HistoryDay[] }) {
  const weeks = activeByWeek(days);
  return (
    <div className={styles['bars']} aria-label="Aktivitätstage je Woche">
      <span className={styles['barsCaption']}>Aktivitätstage je Woche</span>
      <div className={styles['barRow']}>
        {weeks.map((w, i) => (
          <span key={`${w.label}-${String(i)}`} className={styles['barCol']}>
            <span className={styles['barTrack']}>
              <i
                className={styles['barFill']}
                style={{ height: `${String(Math.min(100, (w.active / 7) * 100))}%` }}
              />
            </span>
            <b>{String(w.active)}</b>
            <small>KW {w.label}</small>
          </span>
        ))}
      </div>
    </div>
  );
}

const MONTH_INITIAL = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

function MonthsBars({ days, year }: { days: HistoryDay[]; year: string }) {
  // All twelve months of the year, empty ones as empty bars.
  const byMonth = new Map(monthSeries(days).map((m) => [m.month, m]));
  const series = MONTH_INITIAL.map((_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, '0')}`;
    return byMonth.get(month) ?? { month, active: 0, tracked: 0 };
  });
  return (
    <div className={styles['bars']} aria-label="Aktivitätstage je Monat">
      <span className={styles['barsCaption']}>Aktivitätstage je Monat</span>
      <div className={styles['barRow']}>
        {series.map((m) => (
          <span key={m.month} className={styles['barCol']}>
            <span className={styles['barTrack']}>
              <i
                className={styles['barFill']}
                style={{ height: `${String(Math.min(100, (m.active / 31) * 100))}%` }}
              />
            </span>
            <b>{String(m.active)}</b>
            <small>{MONTH_INITIAL[Number(m.month.slice(5, 7)) - 1]}</small>
          </span>
        ))}
      </div>
    </div>
  );
}

function pct(n: number | null): string {
  return n === null ? '–' : `${formatInt(n)}\u00a0%`;
}

function fmt(n: number | null): string {
  return n === null ? '–' : n.toFixed(1).replace('.', ',');
}
