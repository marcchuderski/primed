import { ChevronDown, ChevronRight, Lock } from 'lucide-react';
import { useId, useState } from 'react';
import { formatInt } from '../../domain/format.ts';
import {
  dayStatus,
  STATUS_LABEL,
  type DayStatus,
  type HistoryDay,
  type PeriodSummary,
} from '../../domain/history.ts';
import { formatDayMonth, formatWeekday, isInWindow, kcalDeviationPct } from '../../domain/pastDay.ts';
import { fatReference } from '../../domain/targets.ts';
import styles from './History.module.css';

/** ISO weekday of a date (1 = Monday). */
function isoWeekday(date: string): number {
  const sunday0 = new Date(`${date}T12:00:00Z`).getUTCDay();
  return sunday0 === 0 ? 7 : sunday0;
}

/**
 * The one word under the date (D-225, D-228): Aktivität or Ruhetag, Gönnertag or nicht gezählt.
 * A finished day without entries is left out automatically; nothing is saved for it.
 */
function kindWord(day: HistoryDay): string {
  if (day.statsExcluded || (!day.isToday && day.entryCount === 0)) {
    return 'nicht gezählt';
  }
  if (day.flexDay === true) {
    return 'Gönnertag';
  }
  return day.isTraining ? 'Aktivität' : 'Ruhetag';
}

/**
 * The stripe on the left of a day row (D-225 K2): one meaning, the kcal status of the day by the colour roles of
 * D-224. Gönnertag and nicht gezählt: grey outline; today: grey outline filled up to the share of the target, unless
 * today is a Gönnertag or left out (then the plain outline, D-233).
 */
export function Stripe({
  status,
  fillPct,
  horizontal = false,
}: {
  status: DayStatus | 'idle';
  fillPct?: number | undefined;
  /** The short horizontal stripe of the calendar (D-225 draft). */
  horizontal?: boolean;
}) {
  const kind =
    status === 'primed'
      ? 'stripePrimed'
      : status === 'ok'
        ? 'stripeOk'
        : status === 'high'
          ? 'stripeHigh'
          : status === 'low'
            ? 'stripeLow'
            : 'stripeOutline';
  return (
    <span
      className={`${styles['stripe'] ?? ''} ${styles[kind] ?? ''} ${horizontal ? (styles['stripeH'] ?? '') : ''}`}
      aria-hidden="true"
    >
      {fillPct !== undefined && <i style={{ height: `${String(fillPct)}%` }} />}
    </span>
  );
}

/** Legend for the stripes, right under the days or the calendar (D-225 K2). */
export function StripeLegend({ gaining }: { gaining: boolean }) {
  const item = (cls: string, text: string) => (
    <span key={text}>
      <i className={`${styles['stripe'] ?? ''} ${styles[cls] ?? ''}`} aria-hidden="true" />
      {text}
    </span>
  );
  return (
    <p className={styles['stripeLegend']}>
      {item('stripeOk', gaining ? 'im Rahmen' : 'im Rahmen oder darunter')}
      {gaining && item('stripeLow', 'zu wenig')}
      {item('stripeHigh', 'über Soll')}
      {item('stripePrimed', 'Primed-Tag: kcal passen und Protein erreicht')}
      {item('stripeOutline', 'Gönnertag, nicht gezählt')}
    </p>
  );
}

/**
 * Screen 13, week (D-209, promax proposal B): one row per day with kcal, protein and status; a tap unfolds the
 * details and the way into the day (D-178). Last row Σ over the counted days.
 */
export function WeekView({
  dates,
  days,
  summary,
  tolerancePct,
  gaining = false,
  today,
  planned,
  onOpenDay,
}: {
  dates: string[];
  days: Map<string, HistoryDay>;
  summary: PeriodSummary;
  tolerancePct: number;
  /** Goal "aufbauen" (D-224). */
  gaining?: boolean;
  today: string;
  /** Planned training per ISO weekday from the week template, for days not yet reached (D-225). */
  planned: Map<number, boolean>;
  /** Opens the day; days older than the edit window are read only (lock). */
  onOpenDay: (date: string, isToday: boolean) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const rows = dates.map((date) => ({ date, day: days.get(date) }));
  // Averages and count over the rated days only (without Gönnertage, D-216).
  const rated = summary.rated;

  return (
    <>
      <ul className={styles['dayList']} aria-label="Tage der Woche">
        {rows.map(({ date, day }) => (
          <DayRow
            key={date}
            date={date}
            label={date === today ? 'Heute' : formatWeekday(date)}
            plannedTraining={planned.get(isoWeekday(date)) ?? null}
            day={day}
            tolerancePct={tolerancePct}
            gaining={gaining}
            editable={isInWindow(date, today)}
            expanded={open === date}
            onToggle={() => {
              setOpen((current) => (current === date ? null : date));
            }}
            onOpenDay={onOpenDay}
          />
        ))}
        <li className={styles['sumRow']}>
          <strong className={styles['dayLabel']}>Woche</strong>
          <span className={`${styles['dayKcal'] ?? ''} num`}>
            {rated.days > 0 ? `Ø ${formatInt(rated.eaten.kcal / rated.days)} kcal` : '–'}
          </span>
          <span className={styles['dayMeta']}>
            {rated.days} {rated.days === 1 ? 'Tag' : 'Tage'} bewertet
          </span>
          {rated.days > 0 && (
            <span className={`${styles['dayDev'] ?? ''} ${styles['protein'] ?? ''} num`}>
              Ø {formatInt(summary.avgProtein ?? 0)} g Protein
            </span>
          )}
        </li>
      </ul>
      <StripeLegend gaining={gaining} />
    </>
  );
}

function DayRow({
  date,
  label,
  plannedTraining,
  day,
  tolerancePct,
  gaining,
  editable,
  expanded,
  onToggle,
  onOpenDay,
}: {
  date: string;
  label: string;
  plannedTraining: boolean | null;
  day: HistoryDay | undefined;
  tolerancePct: number;
  gaining: boolean;
  editable: boolean;
  expanded: boolean;
  onToggle: () => void;
  onOpenDay: (date: string, isToday: boolean) => void;
}) {
  const panelId = useId();
  const dayMonth = formatDayMonth(date);
  // Days not reached yet: the planned kind from the week template, greyed out (D-225).
  if (day === undefined) {
    const planned = plannedTraining === null ? '' : plannedTraining ? 'Aktivität' : 'Ruhetag';
    return (
      <li className={`${styles['dayRow'] ?? ''} ${styles['dayIdle'] ?? ''}`}>
        <div className={styles['dayHead']}>
          <Stripe status="idle" />
          <strong className={styles['dayLabel']}>{label}</strong>
          <span className={styles['dayMeta']}>{planned === '' ? dayMonth : `${dayMonth} · ${planned}`}</span>
        </div>
      </li>
    );
  }

  const empty = day.entryCount === 0 && !day.isToday;
  const deviation = kcalDeviationPct(day.eaten.kcal, day.targets.kcal);
  const status = dayStatus(day, tolerancePct, gaining);
  const kind = kindWord(day);
  // Unrated days (today, Gönnertag, nicht gezählt) show their kcal muted and no deviation (K2).
  const rated = status === 'ok' || status === 'primed' || status === 'high' || status === 'low';
  const deviationText =
    rated && deviation !== null && Math.abs(deviation) > tolerancePct
      ? `${deviation > 0 ? '+' : '−'}${String(Math.abs(deviation))} %`
      : null;
  const values = empty ? '' : `, ${formatInt(day.eaten.kcal)} kcal`;
  // Today as Gönnertag or left out keeps the plain grey outline, no fill level (D-233, 12.31).
  const markedToday = day.flexDay === true || day.statsExcluded;
  const fillPct =
    status === 'running' && !markedToday && day.targets.kcal > 0
      ? Math.min(100, Math.round((day.eaten.kcal / day.targets.kcal) * 100))
      : undefined;
  const name = `${label}, ${dayMonth}, ${kind}${values}, ${STATUS_LABEL[status]}`;
  return (
    <li className={`${styles['dayRow'] ?? ''} ${rated ? '' : (styles['unratedRow'] ?? '')}`}>
      <button
        type="button"
        className={styles['dayHead']}
        aria-expanded={expanded}
        aria-controls={panelId}
        aria-label={name}
        onClick={onToggle}
      >
        <Stripe status={status} fillPct={fillPct} />
        {/* Line 1: weekday, kcal, chevron; line 2: date and kind, deviation (D-225 K2). */}
        <strong className={styles['dayLabel']}>{label}</strong>
        <span className={`${styles['dayKcal'] ?? ''} num`}>
          {empty ? '–' : `${formatInt(day.eaten.kcal)} kcal`}
        </span>
        <ChevronDown
          size={18}
          strokeWidth={2.2}
          className={`${styles['dayChevron'] ?? ''} ${expanded ? (styles['up'] ?? '') : ''}`}
          aria-hidden="true"
        />
        <span className={styles['dayMeta']}>{`${dayMonth} · ${kind}`}</span>
        {deviationText !== null && <span className={`${styles['dayDev'] ?? ''} num`}>{deviationText}</span>}
      </button>
      {expanded && (
        <div id={panelId} className={styles['dayDetails']}>
          <dl className={`${styles['detailGrid'] ?? ''} num`}>
            <div>
              <dt>kcal</dt>
              <dd>
                {formatInt(day.eaten.kcal)} <small>/ {formatInt(day.targets.kcal)}</small>
                {!empty && deviation !== null && (
                  <small className={styles['detailSub']}>
                    {deviation > 0 ? '+' : deviation < 0 ? '−' : '±'}
                    {Math.abs(deviation)} %
                  </small>
                )}
              </dd>
            </div>
            <div>
              <dt>Protein</dt>
              <dd>
                <span className={styles['protein']}>{formatInt(day.eaten.protein)}</span>{' '}
                <small>/ {formatInt(day.targets.protein)} g</small>
              </dd>
            </div>
            <div>
              <dt>KH</dt>
              <dd>
                {formatInt(day.eaten.carbs)} <small>/ {formatInt(day.targets.carbs)} g</small>
              </dd>
            </div>
            <div>
              <dt>Fett</dt>
              <dd>
                {formatInt(day.eaten.fat)} <small>/ ~{formatInt(fatReference(day.targets))} g</small>
              </dd>
            </div>
            <div>
              <dt>Zucker</dt>
              <dd>
                {formatInt(day.eaten.sugar)} <small>/ ~{formatInt(day.targets.sugar)} g</small>
              </dd>
            </div>
            <div>
              <dt>Einträge</dt>
              <dd>{day.entryCount}</dd>
            </div>
          </dl>
          <button
            type="button"
            className={styles['openDay']}
            onClick={() => {
              onOpenDay(date, day.isToday);
            }}
          >
            {editable ? 'Tag öffnen' : 'Tag ansehen'}
            {editable ? (
              <ChevronRight size={16} strokeWidth={2.4} aria-hidden="true" />
            ) : (
              <Lock size={14} strokeWidth={2.4} aria-hidden="true" />
            )}
          </button>
        </div>
      )}
    </li>
  );
}
