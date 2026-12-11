import { Check, ChevronDown, Hamburger, Moon, PersonRunning } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import {
  FOCUS_PLACEHOLDER,
  type InsightRow,
  type Insights,
  type Scale,
  type Tone,
} from '../../domain/insights.ts';
import styles from './Insights.module.css';

/** "Das Wichtigste" (D-215): the one thing that matters most in this period, then up to four sentences. */
/** The activity line under "Das Wichtigste" (D-225, draft gesamt.html `.xact`). */
export interface FocusActivity {
  active: number;
  rest: number;
  flex: number;
}

export function FocusCard({ focus, activity }: { focus: Insights['focus']; activity?: FocusActivity }) {
  return (
    <section className={styles['focus']} aria-labelledby="focus-title">
      <span className={styles['focusLabel']}>Das Wichtigste</span>
      <h2 id="focus-title" className={styles['focusTitle']}>
        {focus.headline}
      </h2>
      {focus.sentences.map((sentence) => (
        <p key={sentence} className={styles['focusText']}>
          {sentence}
        </p>
      ))}
      {activity !== undefined && (
        <p className={styles['activity']}>
          <span>
            <PersonRunning size={18} strokeWidth={2.2} aria-hidden="true" />
            <b>{activity.active}</b> Aktivität
          </span>
          <span>
            <Moon size={14} strokeWidth={2.2} aria-hidden="true" />
            <b>{activity.rest}</b> {activity.rest === 1 ? 'Ruhetag' : 'Ruhetage'}
          </span>
          <span>
            <Hamburger size={14} strokeWidth={2.2} aria-hidden="true" />
            <b>{activity.flex}</b> {activity.flex === 1 ? 'Gönnertag' : 'Gönnertage'}
          </span>
        </p>
      )}
    </section>
  );
}

/** Stands in for "Das Wichtigste" while a week has too few tracked days (D-230). */
export function FocusPlaceholder() {
  return (
    <section className={styles['focus']} aria-label="Das Wichtigste">
      <span className={styles['focusLabel']}>Das Wichtigste</span>
      <p className={`${styles['focusText'] ?? ''} ${styles['focusMuted'] ?? ''}`}>{FOCUS_PLACEHOLDER}</p>
    </section>
  );
}

function ToneMark({ tone }: { tone: Tone }) {
  return (
    <span className={`${styles['mark'] ?? ''} ${styles[tone] ?? ''}`} aria-hidden="true">
      {tone === 'ok' ? (
        <Check size={12} strokeWidth={3.2} />
      ) : tone === 'low' ? (
        '↓'
      ) : tone === 'mid' ? (
        '–'
      ) : tone === 'high' ? (
        '↑'
      ) : (
        '·'
      )}
    </span>
  );
}

function ScaleBar({ scale }: { scale: Scale }) {
  const pos = (x: number) => Math.max(0, Math.min(100, ((x - scale.min) / (scale.max - scale.min)) * 100));
  return (
    <div className={styles['scale']} aria-hidden="true">
      <div className={styles['track']}>
        <div
          className={styles['band']}
          style={{
            left: `${String(pos(scale.bandMin))}%`,
            width: `${String(pos(scale.bandMax) - pos(scale.bandMin))}%`,
          }}
        />
        <div className={styles['marker']} style={{ left: `${String(pos(scale.value))}%` }}>
          {/* Near the ends the label hangs inwards so it is not cut off. */}
          <span
            className={`${styles['markerLabel'] ?? ''} ${
              pos(scale.value) < 8
                ? (styles['labelStart'] ?? '')
                : pos(scale.value) > 92
                  ? (styles['labelEnd'] ?? '')
                  : ''
            }`}
          >
            {scale.label}
          </span>
        </div>
      </div>
      <div className={styles['ends']}>
        <span>{scale.from}</span>
        <span>{scale.to}</span>
      </div>
    </div>
  );
}

function Row({
  row,
  open,
  onToggle,
  extra,
}: {
  row: InsightRow;
  open: boolean;
  onToggle: () => void;
  extra?: ReactNode;
}) {
  const panelId = useId();
  return (
    <li className={styles['row']}>
      <button
        type="button"
        className={styles['head']}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={`${row.name}: ${row.verdict}, ${row.value}. ${open ? 'Erklärung ausblenden' : 'Erklärung zeigen'}`}
        onClick={onToggle}
      >
        <span className={styles['name']}>{row.name}</span>
        <span className={`${styles['verdict'] ?? ''} ${styles[row.tone] ?? ''}`}>
          <ToneMark tone={row.tone} />
          {row.verdict}
        </span>
        <span className={`${styles['value'] ?? ''} num`}>{row.value}</span>
        <ChevronDown
          size={16}
          strokeWidth={2.4}
          className={`${styles['chevron'] ?? ''} ${open ? (styles['up'] ?? '') : ''}`}
          aria-hidden="true"
        />
      </button>
      {row.scale !== null && <ScaleBar scale={row.scale} />}
      {open && (
        <div id={panelId} className={styles['details']}>
          {/* Statement, tip, then the explanations collected at the end, small and set off (12.35). */}
          <p className={styles['meaning']}>{row.meaning}</p>
          {row.tip !== null && (
            <p>
              <strong>Tipp:</strong> {row.tip}
            </p>
          )}
          {extra}
          {row.detail !== undefined && row.detail !== null && <p className={styles['calc']}>{row.detail}</p>}
        </div>
      )}
    </li>
  );
}

/**
 * The values of the balance card with verdict, scale (recommended range as band, your value as marker) and, on tap,
 * meaning and tip (D-215). All rows start closed (D-222).
 */
export function InsightRows({
  rows,
  extras = {},
}: {
  rows: InsightRow[];
  /** More content inside an open row, after statement and tip (the processing shares, 17.2). */
  extras?: Partial<Record<InsightRow['key'], ReactNode>>;
}) {
  const [open, setOpen] = useState<InsightRow['key'] | null>(null);
  return (
    <ul className={styles['rows']} aria-label="Werte im Überblick">
      {rows.map((row) => (
        <Row
          key={row.key}
          row={row}
          open={open === row.key}
          extra={extras[row.key]}
          onToggle={() => {
            setOpen((current) => (current === row.key ? null : row.key));
          }}
        />
      ))}
    </ul>
  );
}
