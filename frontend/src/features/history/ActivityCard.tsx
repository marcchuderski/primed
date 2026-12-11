import { Calendar, CalendarCheck, CircleSlash2, Hamburger, Moon, PersonRunning } from 'lucide-react';
import { formatInt } from '../../domain/format.ts';
import type { HistoryDay } from '../../domain/history.ts';
import {
  activeByWeek,
  activitySummary,
  calendarSummary,
  monthSentence,
  monthSeries,
  sharePct,
  weekSentence,
  yearSentence,
  type MonthComparison,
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
  comparison = null,
}: {
  scope: 'week' | 'month' | 'year';
  /** Dates of the period in order (the week strip uses them). */
  dates: string[];
  days: Map<string, HistoryDay>;
  today: string;
  /** Planned training per ISO weekday from the week template, for days not reached yet (D-225). */
  planned?: Map<number, boolean>;
  /** Month against the previous month (D-232); null while loading, on failure or below the threshold. */
  comparison?: MonthComparison | null;
}) {
  const list = dates.flatMap((d) => {
    const day = days.get(d);
    return day === undefined ? [] : [day];
  });
  const s = activitySummary(list);
  // Month and year (12.26): calendar days up to yesterday, tracked and untracked. Every share uses the calendar
  // days as base, so activity, rest, Gönnertage and untracked add up to 100 % (D-240).
  const cal = calendarSummary(dates, today, s.tracked);
  const share = (n: number) => sharePct(n, cal.calendar);
  const sentence =
    scope === 'week'
      ? weekSentence(s)
      : scope === 'month'
        ? monthSentence(s, activeByWeek(list), comparison)
        : yearSentence(monthSeries(list));

  return (
    <section className={styles['card']} aria-labelledby="activity-title">
      <h2 id="activity-title" className={styles['title']}>
        Aktivität
      </h2>

      {scope === 'week' && <WeekStrip dates={dates} days={days} today={today} planned={planned} />}

      <dl className={styles['figures']}>
        {scope !== 'week' && (
          <>
            <Figure icon={<Calendar {...ICON} size={16} />} value={cal.calendar} label="Kalendertage" />
            <Figure
              icon={<CalendarCheck {...ICON} size={16} />}
              value={cal.tracked}
              pct={share(cal.tracked)}
              label="Erfasst"
            />
            <Figure
              icon={<CircleSlash2 {...ICON} />}
              value={cal.untracked}
              pct={share(cal.untracked)}
              label="Nicht erfasst"
            />
          </>
        )}
        <Figure
          icon={<PersonRunning {...ICON} size={18} />}
          value={s.active}
          pct={scope === 'week' ? null : share(s.active)}
          label="Aktivitätstage"
        />
        <Figure
          icon={<Moon {...ICON} />}
          value={s.rest}
          pct={scope === 'week' ? null : share(s.rest)}
          label={s.rest === 1 ? 'Ruhetag' : 'Ruhetage'}
        />
        <Figure
          icon={<Hamburger {...ICON} />}
          value={s.flex}
          pct={scope === 'week' ? null : share(s.flex)}
          label={s.flex === 1 ? 'Gönnertag' : 'Gönnertage'}
        />
      </dl>

      {scope === 'week' && s.notCounted > 0 && (
        <p className={styles['notCounted']}>{`${formatInt(s.notCounted)} nicht gezählt`}</p>
      )}

      {scope === 'month' && <WeeksBars days={list} />}
      {scope === 'year' && <MonthsBars days={list} year={dates[0]?.slice(0, 4) ?? ''} />}

      {sentence !== null && <p className={styles['sentence']}>{sentence}</p>}
    </section>
  );
}

// The glyphs differ in size inside their box; running figure and calendars are drawn larger to look equal.
const ICON = { size: 14, strokeWidth: 2.2, 'aria-hidden': true } as const;

/** Icon and label, then the count large and its share small beside it, on the number's baseline (12.26). */
function Figure({
  icon,
  value,
  pct = null,
  label,
}: {
  icon: React.ReactNode;
  value: number;
  pct?: number | null;
  label: string;
}) {
  return (
    <div className={styles['figure']}>
      <dt className={styles['figureLabel']}>
        {icon}
        {label}
      </dt>
      <dd className={styles['figureValue']}>
        {formatInt(value)}
        {pct !== null && <span className={styles['figurePct']}>{`${String(pct)}\u00a0%`}</span>}
      </dd>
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
              {kind === 'active' && <PersonRunning size={19} strokeWidth={2.2} />}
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
