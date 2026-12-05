import { CircleSlash2, Hamburger } from 'lucide-react';
import { formatSigned, periodAverages, type PeriodSummary } from '../../domain/history.ts';
import { fatReference } from '../../domain/targets.ts';
import { formatInt } from '../../domain/format.ts';
import type { Insights } from '../../domain/insights.ts';
import { InsightRows } from './Insights.tsx';
import styles from './History.module.css';

/** Balance card (screens 13–15): kcal balance with classification, Ø protein, ok/low/high tiles. */
export function BalanceCard({
  title,
  summary,
  proteinTarget,
  tiles = true,
  insights = null,
}: {
  title: string;
  summary: PeriodSummary;
  /** Ø protein target of the counted days. */
  proteinTarget: number | null;
  /** Week shows the status per day in the rows instead of the ok/low/high tiles (D-209). */
  tiles?: boolean;
  /** Rated values (D-215); without them (fewer than 3 counted days) the plain averages are shown. */
  insights?: Insights | null;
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
          <SpecialDays summary={summary} />
          {/* Every average with verdict, scale, meaning and tip (D-215); plain averages as fallback (D-211). */}
          {insights === null ? <Averages summary={summary} /> : <InsightRows rows={insights.rows} />}
          {tiles && (
            // Primed-Tage, the other days that fit, over target; separate counts (D-224, D-225 draft).
            // "zu wenig" only exists with the goal "aufbauen", so its tile only shows then.
            <div className={`${styles['tiles'] ?? ''} ${summary.low > 0 ? (styles['tiles4'] ?? '') : ''}`}>
              <div className={`${styles['tile'] ?? ''} ${styles['tilePrimed'] ?? ''}`}>
                <strong>{tile(summary.primed)}</strong>
                <span>Primed-Tage</span>
              </div>
              <div className={`${styles['tile'] ?? ''} ${styles['tileOk'] ?? ''}`}>
                <strong>{tile(summary.ok - summary.primed)}</strong>
                <span>{summary.low > 0 ? 'im Rahmen' : 'im Rahmen o. darunter'}</span>
              </div>
              {summary.low > 0 && (
                <div className={`${styles['tile'] ?? ''} ${styles['tileLow'] ?? ''}`}>
                  <strong>{tile(summary.low)}</strong>
                  <span>zu wenig</span>
                </div>
              )}
              <div className={`${styles['tile'] ?? ''} ${styles['tileHigh'] ?? ''}`}>
                <strong>{tile(summary.high)}</strong>
                <span>über Soll</span>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/**
 * Gönnertage with their Ø kcal over target and days left out, only when there are some (D-216, mockup
 * bilanzkarte.html variant A). The tiles and averages above and below leave both out.
 */
function SpecialDays({ summary }: { summary: PeriodSummary }) {
  const { flex, excludedDays } = summary;
  if (flex.days === 0 && excludedDays === 0) {
    return null;
  }
  const flexAvg = flex.days === 0 ? 0 : flex.overKcal / flex.days;
  return (
    <p className={styles['special']}>
      {flex.days > 0 && (
        <span>
          <Hamburger size={14} strokeWidth={2.2} aria-hidden="true" />
          <strong>
            {flex.days} {flex.days === 1 ? 'Gönnertag' : 'Gönnertage'}
          </strong>{' '}
          {/* Direction in words, so a Gönnertag under target reads "Ø 130 kcal unter Soll". */}
          {flexAvg < 0
            ? `Ø ${formatInt(-flexAvg)} kcal unter Soll`
            : `Ø ${formatSigned(flexAvg)} kcal über Soll`}
        </span>
      )}
      {excludedDays > 0 && (
        <span>
          <CircleSlash2 size={14} strokeWidth={2.2} aria-hidden="true" />
          <strong>{excludedDays}</strong> nicht mitgezählt
        </span>
      )}
    </p>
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
