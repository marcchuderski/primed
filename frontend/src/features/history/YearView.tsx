import { formatInt } from '../../domain/format.ts';
import { monthName, type MonthSummary } from '../../domain/history.ts';
import styles from './History.module.css';

/** List of months, newest first: Ø protein and days within the range. */
export function MonthList({ months }: { months: MonthSummary[] }) {
  const rows = [...months].filter((m) => m.summary.days > 0).reverse();
  if (rows.length === 0) {
    return null;
  }
  return (
    <ul className={styles['monthList']}>
      {rows.map(({ month, summary }) => (
        <li key={month}>
          <span className={styles['monthName']}>{monthName(`${month}-01`)}</span>
          <span className={styles['monthMeta']}>
            <span className={styles['protein']}>Ø {formatInt(summary.avgProtein ?? 0)} g P</span> ·{' '}
            {summary.ok} / {summary.days} passt
          </span>
        </li>
      ))}
    </ul>
  );
}
