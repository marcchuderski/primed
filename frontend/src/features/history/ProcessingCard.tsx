import {
  MIN_COVERAGE_PCT,
  PROCESSING_LABEL,
  processingHint,
  type ProcessingLevel,
  type ProcessingSummary,
  type UpfShare,
} from '../../domain/processing.ts';
import { formatInt } from '../../domain/format.ts';
import styles from './History.module.css';

/** Status colours as for the kcal rating (DESIGN.md §3): little = olive, medium = ochre, much = old rose. */
const LEVEL_CLASS: Record<ProcessingLevel, string> = { low: 'ok', medium: 'low', high: 'high' };
const LEVEL_MARK: Record<ProcessingLevel, string> = { low: '✓', medium: '–', high: '↑' };

/**
 * Degree of processing of a period (10.3, D-190): shares of unprocessed, processed and ultra-processed kcal
 * (NOVA), a rating by the ultra-processed share and a short, evidence-based hint.
 */
export function ProcessingCard({
  summary,
  periodKey,
  sources = [],
}: {
  summary: ProcessingSummary | null;
  periodKey: string;
  /** Largest NOVA-4 sources with their share of the rated kcal (14.3, D-244). */
  sources?: UpfShare[];
}) {
  return (
    <section className={styles['card']} aria-label="Verarbeitung">
      <div className={styles['processingHead']}>
        <h2 className={styles['cardTitle']}>Verarbeitung</h2>
        {summary !== null && (
          <span className={`${styles['pill'] ?? ''} ${styles[LEVEL_CLASS[summary.level]] ?? ''}`}>
            <span aria-hidden="true">{LEVEL_MARK[summary.level]}</span> {PROCESSING_LABEL[summary.level]}
          </span>
        )}
      </div>
      {summary === null ? (
        <p className={styles['emptyNote']}>
          Noch keine Angaben. Produkte per Barcode oder aus der Online-Suche bringen den Verarbeitungsgrad
          mit, bei eigenen Produkten wählst du ihn im Formular.
        </p>
      ) : (
        <>
          <div className={styles['processingBar']} aria-hidden="true">
            <span className={styles['segMin']} style={{ flexGrow: summary.minPct }} />
            <span className={styles['segProc']} style={{ flexGrow: summary.procPct }} />
            <span className={styles['segUpf']} style={{ flexGrow: summary.upfPct }} />
          </div>
          <dl className={styles['processingLegend']}>
            <div>
              <dt>
                <span className={`${styles['swatch'] ?? ''} ${styles['segMin'] ?? ''}`} aria-hidden="true" />
                unverarbeitet
              </dt>
              <dd className="num">{summary.minPct} %</dd>
            </div>
            <div>
              <dt>
                <span className={`${styles['swatch'] ?? ''} ${styles['segProc'] ?? ''}`} aria-hidden="true" />
                verarbeitet
              </dt>
              <dd className="num">{summary.procPct} %</dd>
            </div>
            <div>
              <dt>
                <span className={`${styles['swatch'] ?? ''} ${styles['segUpf'] ?? ''}`} aria-hidden="true" />
                hochverarbeitet
              </dt>
              <dd className="num">{summary.upfPct} %</dd>
            </div>
          </dl>
          <p className={styles['processingHint']}>{processingHint(summary, periodKey)}</p>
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
          <p className={styles['processingNote']}>
            {summary.coveragePct < MIN_COVERAGE_PCT
              ? `Nur ${String(summary.coveragePct)} % deiner Kalorien haben eine Angabe, die Einordnung ist unsicher. `
              : `Grundlage: ${String(summary.coveragePct)} % deiner Kalorien mit Angabe. `}
            {summary.sportKcal > 0 &&
              `Proteinpulver und Supplements (${formatInt(summary.sportKcal)} kcal) zählen nicht mit. `}
            Einordnung nach NOVA (Open Food Facts oder deine Angabe im Produkt); unter 20 % gilt als wenig, ab
            40 % als viel.
          </p>
        </>
      )}
    </section>
  );
}
