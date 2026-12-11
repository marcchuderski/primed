import { formatSigned, periodAverages, type PeriodSummary } from '../../domain/history.ts';
import { fatReference } from '../../domain/targets.ts';
import { formatInt } from '../../domain/format.ts';
import type { InsightRow, Insights } from '../../domain/insights.ts';
import type { ReactNode } from 'react';
import { InsightRows } from './Insights.tsx';
import styles from './History.module.css';

/**
 * Balance card (screens 13–15): kcal balance with classification, Ø protein and the rated values. Gönnertage and
 * days left out are in the activity card (12.34). Month and year show the day tiles before the rated values (12.33).
 */
export function BalanceCard({
  title,
  summary,
  proteinTarget,
  tiles = false,
  insights = null,
  processing = null,
}: {
  title: string;
  summary: PeriodSummary;
  /** Ø protein target of the counted days. */
  proteinTarget: number | null;
  /** Month and year: the day tiles before the rated values (12.33); the week shows the status per day row. */
  tiles?: boolean;
  /** Rated values (D-215); without them (fewer than 3 counted days) the plain averages are shown. */
  insights?: Insights | null;
  /** Degree of processing as the last row (17.2), with the shares and sources inside; null when switched off. */
  processing?: { row: InsightRow; details: ReactNode } | null;
}) {
  const extra = processing === null ? [] : [processing.row];
  const extras = processing === null ? {} : { processing: processing.details };
  return (
    <section className={styles['card']} aria-label={title}>
      <h2 className={styles['cardTitle']}>{title}</h2>
      {summary.days === 0 ? (
        <p className={styles['emptyNote']}>Noch keine abgeschlossenen Tage mit Einträgen.</p>
      ) : (
        <>
          <div className={styles['figures']}>
            <div className={styles['figure']}>
              <span className={styles['big']}>
                {formatSigned(summary.balanceKcal)} <small>kcal</small>
              </span>
              <span className={styles['caption']}>{summary.label}</span>
            </div>
            <div className={`${styles['figure'] ?? ''} ${styles['right'] ?? ''}`}>
              <span className={`${styles['big'] ?? ''} ${styles['protein'] ?? ''}`}>
                {formatInt(summary.avgProtein ?? 0)} <small>g</small>
              </span>
              <span className={styles['caption']}>
                Ø Protein{proteinTarget === null ? '' : ` / ${formatInt(proteinTarget)}`}
              </span>
            </div>
          </div>
          {tiles && <DayTiles summary={summary} />}
          {/* Every average with verdict, scale, meaning and tip (D-215); plain averages as fallback (D-211). */}
          {insights === null && <Averages summary={summary} />}
          {(insights !== null || extra.length > 0) && (
            <InsightRows rows={[...(insights?.rows ?? []), ...extra]} extras={extras} />
          )}
        </>
      )}
    </section>
  );
}

/**
 * Primed-Tage, the other days that fit, over target; separate counts (D-224, D-225 draft). In the balance card of
 * month and year, before the rated values (12.33). "zu wenig" only exists with the goal "aufbauen", so its tile only shows then.
 */
function DayTiles({ summary }: { summary: PeriodSummary }) {
  if (summary.days === 0) {
    return null;
  }
  return (
    <div className={`${styles['tiles'] ?? ''} ${summary.low > 0 ? (styles['tiles4'] ?? '') : ''}`}>
      <div className={`${styles['tile'] ?? ''} ${styles['tilePrimed'] ?? ''}`}>
        <strong>{summary.primed}</strong>
        <span>Primed-Tage</span>
      </div>
      <div className={`${styles['tile'] ?? ''} ${styles['tileOk'] ?? ''}`}>
        <strong>{summary.ok - summary.primed}</strong>
        <span>{summary.low > 0 ? 'im Rahmen' : 'im Rahmen o. darunter'}</span>
      </div>
      {summary.low > 0 && (
        <div className={`${styles['tile'] ?? ''} ${styles['tileLow'] ?? ''}`}>
          <strong>{summary.low}</strong>
          <span>zu wenig</span>
        </div>
      )}
      <div className={`${styles['tile'] ?? ''} ${styles['tileHigh'] ?? ''}`}>
        <strong>{summary.high}</strong>
        <span>über Soll</span>
      </div>
    </div>
  );
}

/** Ø carbs, sugar and fat per counted day against the Ø targets (D-209). */
function Averages({ summary }: { summary: PeriodSummary }) {
  const avg = periodAverages(summary);
  if (avg === null) {
    return null;
  }
  const items = [
    { label: 'Ø KH', value: avg.eaten.carbs, target: formatInt(avg.targets.carbs) },
    { label: 'Ø Zucker', value: avg.eaten.sugar, target: `~${formatInt(avg.targets.sugar)}` },
    { label: 'Ø Fett', value: avg.eaten.fat, target: `~${formatInt(fatReference(avg.targets))}` },
  ];
  return (
    <dl className={`${styles['averages'] ?? ''} num`}>
      {items.map((item) => (
        <div key={item.label}>
          <dt>{item.label}</dt>
          <dd>
            {formatInt(item.value)} <small>/ {item.target} g</small>
          </dd>
        </div>
      ))}
    </dl>
  );
}
