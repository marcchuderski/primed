import { ChevronDown, ChevronRight, Lock } from 'lucide-react';
import { useId, useState } from 'react';
import { formatInt } from '../../domain/format.ts';
import { dayStatus, STATUS_LABEL, type HistoryDay, type PeriodSummary } from '../../domain/history.ts';
import { isInWindow, kcalDeviationPct } from '../../domain/pastDay.ts';
import { fatReference } from '../../domain/targets.ts';
import { Legend, StatusMark } from './StatusMark.tsx';
import styles from './History.module.css';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

/** "Basketball" from "Normal · Basketball": the row has room for one word (D-209). */
function shortTypeName(name: string): string {
  return name.split(' · ').at(-1) ?? name;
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
  today,
  onOpenDay,
}: {
  dates: string[];
  days: Map<string, HistoryDay>;
  summary: PeriodSummary;
  tolerancePct: number;
  today: string;
  /** Opens the day; days older than the edit window are read only (lock). */
  onOpenDay: (date: string, isToday: boolean) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const rows = dates.map((date, i) => ({ date, weekday: WEEKDAYS[i] ?? '', day: days.get(date) }));

  return (
    <>
      <Legend tolerancePct={tolerancePct} excluded={rows.some(({ day }) => day?.statsExcluded === true)} />
      <ul className={styles['dayList']} aria-label="Tage der Woche">
        {rows.map(({ date, weekday, day }) => (
          <DayRow
            key={date}
            date={date}
            weekday={weekday}
            day={day}
            tolerancePct={tolerancePct}
            editable={isInWindow(date, today)}
            expanded={open === date}
            onToggle={() => {
              setOpen((current) => (current === date ? null : date));
            }}
            onOpenDay={onOpenDay}
          />
        ))}
        <li className={styles['sumRow']}>
          <span className={styles['sumSign']} aria-hidden="true">
            Σ
          </span>
          <span className={styles['dayType']}>
            {summary.days} {summary.days === 1 ? 'Tag' : 'Tage'} gezählt
          </span>
          <span className={`${styles['dayValues'] ?? ''} num`}>
            {summary.days > 0 ? (
              <>
                <span>{formatInt(summary.eaten.kcal)} kcal</span>
                <span className={styles['protein']}>Ø {formatInt(summary.avgProtein ?? 0)} g P</span>
              </>
            ) : (
              <span className={styles['muted']}>–</span>
            )}
          </span>
          <span className={styles['dayMarkSlot']} />
        </li>
      </ul>
    </>
  );
}

function DayRow({
  date,
  weekday,
  day,
  tolerancePct,
  editable,
  expanded,
  onToggle,
  onOpenDay,
}: {
  date: string;
  weekday: string;
  day: HistoryDay | undefined;
  tolerancePct: number;
  editable: boolean;
  expanded: boolean;
  onToggle: () => void;
  onOpenDay: (date: string, isToday: boolean) => void;
}) {
  const panelId = useId();
  const dayNumber = `${String(Number(date.slice(8, 10)))}.`;
  const head = (
    <>
      <span className={styles['dayName']}>
        <strong>{weekday}</strong>
        <span>{dayNumber}</span>
      </span>
      <span className={styles['dayType']}>{day === undefined ? '' : shortTypeName(day.dayTypeName)}</span>
    </>
  );

  // Days before the account start or in the future: shown, but nothing to unfold (D-136).
  if (day === undefined) {
    return (
      <li className={`${styles['dayRow'] ?? ''} ${styles['dayIdle'] ?? ''}`}>
        <div className={styles['dayHead']}>
          {head}
          <span className={styles['dayValues']} />
          <span className={styles['dayMarkSlot']} />
        </div>
      </li>
    );
  }

  const empty = day.entryCount === 0 && !day.isToday;
  const deviation = kcalDeviationPct(day.eaten.kcal, day.targets.kcal);
  const status = dayStatus(day, tolerancePct);
  const values = empty
    ? ''
    : `, ${formatInt(day.eaten.kcal)} kcal, ${formatInt(day.eaten.protein)} g Protein`;
  const label = `${weekday} ${dayNumber} ${shortTypeName(day.dayTypeName)}${values}, ${STATUS_LABEL[status]}`;
  return (
    <li className={`${styles['dayRow'] ?? ''} ${day.statsExcluded ? (styles['excludedRow'] ?? '') : ''}`}>
      <button
        type="button"
        className={styles['dayHead']}
        aria-expanded={expanded}
        aria-controls={panelId}
        aria-label={label}
        onClick={onToggle}
      >
        {head}
        <span className={`${styles['dayValues'] ?? ''} num`}>
          {empty ? (
            <span className={styles['muted']}>–</span>
          ) : (
            <>
              <span>{formatInt(day.eaten.kcal)} kcal</span>
              <span className={styles['protein']}>{formatInt(day.eaten.protein)} g P</span>
            </>
          )}
        </span>
        <span className={styles['dayMarkSlot']}>
          <StatusMark status={status} />
        </span>
        <ChevronDown
          size={18}
          strokeWidth={2.2}
          className={`${styles['dayChevron'] ?? ''} ${expanded ? (styles['up'] ?? '') : ''}`}
          aria-hidden="true"
        />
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
