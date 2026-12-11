import type { ProcessingSummary, UpfShare } from '../../domain/processing.ts';
import styles from './History.module.css';

/**
 * Inside the open "Verarbeitung" row (17.2, D-190): the shares of unprocessed, processed and ultra-processed kcal
 * (NOVA) and the largest NOVA-4 sources (14.3, D-244). Statement and explanation come from the row itself.
 */
export function ProcessingDetails({ summary, sources }: { summary: ProcessingSummary; sources: UpfShare[] }) {
  return (
    <>
      <div className={styles['processingBar']} aria-hidden="true">
        <span className={styles['segMin']} style={{ flexGrow: summary.minPct }} />
        <span className={styles['segProc']} style={{ flexGrow: summary.procPct }} />
        <span className={styles['segUpf']} style={{ flexGrow: summary.upfPct }} />
      </div>
      <dl className={styles['processingLegend']}>
        <div>
          <dt>unverarbeitet</dt>
          <dd className="num">
            <span className={`${styles['swatch'] ?? ''} ${styles['segMin'] ?? ''}`} aria-hidden="true" />
            {summary.minPct} %
          </dd>
        </div>
        <div>
          <dt>verarbeitet</dt>
          <dd className="num">
            <span className={`${styles['swatch'] ?? ''} ${styles['segProc'] ?? ''}`} aria-hidden="true" />
            {summary.procPct} %
          </dd>
        </div>
        <div>
          <dt>hochverarbeitet</dt>
          <dd className="num">
            <span className={`${styles['swatch'] ?? ''} ${styles['segUpf'] ?? ''}`} aria-hidden="true" />
            {summary.upfPct} %
          </dd>
        </div>
      </dl>
      {summary.upfPct > 0 && sources.length > 0 && (
        <div className={styles['upfSources']}>
          <h3 className={styles['upfTitle']}>Woher die {summary.upfPct} % kommen</h3>
          <ul>
            {sources.map((s) => (
              <li key={s.name}>
                <span className={styles['upfName']}>{s.name}</span>
                <span className="num">{s.pct < 1 ? '< 1' : s.pct} %</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
