import { CircleSlash2, Hamburger, Moon, PersonRunning } from 'lucide-react';
import { formatInt } from '../../domain/format.ts';
import type { HistoryDay } from '../../domain/history.ts';
import {
  activeByWeek,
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
}: {
  scope: 'week' | 'month' | 'year';
  /** Dates of the period in order (the week strip uses them). */
  dates: string[];
  days: Map<string, HistoryDay>;
  today: string;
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
        ? monthSentence(s)
        : yearSentence(monthSeries(list));

  return (
    <section className={styles['card']} aria-labelledby="activity-title">
      <h2 id="activity-title" className={styles['title']}>
        Aktivität
      </h2>

      {scope === 'week' && <WeekStrip dates={dates} days={days} today={today} />}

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
      {scope === 'year' && <MonthsBars days={list} />}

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

function WeekStrip({
  dates,
  days,
  today,
}: {
  dates: string[];
  days: Map<string, HistoryDay>;
  today: string;
}) {
  return (
    <ol className={styles['strip']} aria-label="Aktivität der Woche">
      {dates.map((date, i) => {
        const day = days.get(date);
        const future = day === undefined && date > today;
        const kind = future
          ? 'future'
          : day === undefined
            ? 'none'
            : day.flexDay === true
              ? 'flex'
              : day.isTraining
                ? 'active'
                : 'rest';
        const label = `${formatWeekday(date)}: ${kind === 'active' ? 'Aktivität' : kind === 'rest' ? 'Ruhetag' : kind === 'flex' ? 'Gönnertag' : kind === 'future' ? 'noch offen' : 'nicht gezählt'}`;
        return (
          <li key={date} className={`${styles['cell'] ?? ''} ${styles[kind] ?? ''}`} aria-label={label}>
            <span className={styles['cellIcon']} aria-hidden="true">
              {kind === 'active' && <PersonRunning size={16} strokeWidth={2.2} />}
              {kind === 'rest' && <Moon size={16} strokeWidth={2.2} />}
              {kind === 'flex' && <Hamburger size={16} strokeWidth={2.2} />}
              {kind === 'none' && <CircleSlash2 size={16} strokeWidth={2.2} />}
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
          </span>
        ))}
      </div>
    </div>
  );
}

function MonthsBars({ days }: { days: HistoryDay[] }) {
  const series = monthSeries(days);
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
          </span>
        ))}
      </div>
    </div>
  );
}

function pct(n: number | null): string {
  return n === null ? '–' : `${formatInt(n)} %`;
}

function fmt(n: number | null): string {
  return n === null ? '–' : n.toFixed(1).replace('.', ',');
}
