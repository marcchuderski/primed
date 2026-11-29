import { formatSigned, periodAverages, type PeriodSummary } from '../../domain/history.ts';
import { fatReference } from '../../domain/targets.ts';
import { formatInt } from '../../domain/format.ts';
import type { ReactNode } from 'react';
import styles from './History.module.css';

/** Balance card (screens 13–15): kcal balance with classification, Ø protein, ok/low/high tiles. */
export function BalanceCard({
  title,
  summary,
  proteinTarget,
  averages = false,
  tiles = true,
  children,
}: {
  title: string;
  summary: PeriodSummary;
  /** Ø protein target of the counted days. */
  proteinTarget: number | null;
  /** Week: Ø KH, sugar and fat of the counted days under the big figures (D-209). */
  averages?: boolean;
  /** Week shows the status per day in the rows instead of the ok/low/high tiles (D-209). */
  tiles?: boolean;
  children?: ReactNode;
}) {
  // Absolute day counts in every view (D-209).
  const tile = (n: number) => String(n);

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
          {averages && <Averages summary={summary} />}
          {children}
          {tiles && (
            <div className={styles['tiles']}>
              <div className={`${styles['tile'] ?? ''} ${styles['ok'] ?? ''}`}>
                <strong>{tile(summary.ok)}</strong>
                <span>✓ im Rahmen</span>
              </div>
              <div className={`${styles['tile'] ?? ''} ${styles['low'] ?? ''}`}>
                <strong>{tile(summary.low)}</strong>
                <span>↓ unter Soll</span>
              </div>
              <div className={`${styles['tile'] ?? ''} ${styles['high'] ?? ''}`}>
                <strong>{tile(summary.high)}</strong>
                <span>↑ über Soll</span>
              </div>
            </div>
          )}
        </>
      )}
    </section>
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
