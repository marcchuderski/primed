import { ArrowDown, ArrowUp, Check } from 'lucide-react';
import { formatInt } from '../../domain/format.ts';
import type { BarMark } from '../../domain/dayMarks.ts';
import styles from './MacroBar.module.css';

const MARK_ICON = { ok: Check, primed: Check, low: ArrowDown, high: ArrowUp } as const;
const MARK_LABEL: Record<BarMark, string> = {
  ok: 'im Rahmen',
  primed: 'erreicht',
  low: 'unter Soll',
  high: 'über Soll',
};

interface MacroBarProps {
  label: string;
  eaten: number;
  target: number;
  unit?: string;
  variant?: 'main' | 'protein' | 'small';
  /** Target is only a reference ("~67 g"). */
  approximate?: boolean;
  /** Position of the training marker in percent of the target, if any. */
  markerPct?: number | null;
  /** Short-lived change label next to the value, e.g. "+28 g" after adding (D-206). */
  delta?: string | null;
  /** Status symbol next to the track (D-227); null leaves the bar without one. */
  mark?: BarMark | null;
  /** Room for the symbol is reserved on every bar once the symbols show (D-227). */
  markRoom?: boolean;
  expanded?: boolean;
  controls?: string;
  onToggle?: () => void;
}

/** Macro bar (DESIGN.md §6): empty, eaten, exceeded (full width + "+180"), optional training marker. */
export function MacroBar({
  label,
  eaten,
  target,
  unit = '',
  variant = 'main',
  approximate = false,
  markerPct = null,
  delta = null,
  mark = null,
  markRoom = false,
  expanded,
  controls,
  onToggle,
}: MacroBarProps) {
  const over = target > 0 && eaten > target;
  const width = target > 0 ? Math.min(100, (eaten / target) * 100) : 0;
  const suffix = unit === '' ? '' : ` ${unit}`;
  const targetText = `${approximate ? '~' : ''}${formatInt(target)}${suffix}`;
  const classes = [
    styles['row'],
    variant === 'protein' ? styles['protein'] : undefined,
    variant === 'small' ? styles['small'] : undefined,
    over ? styles['over'] : undefined,
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      <span className={styles['head']}>
        <span className={styles['label']}>{label}</span>
        <span className="num">
          {variant === 'small' ? (
            `${formatInt(eaten)} / ${targetText}`
          ) : (
            <span className={styles['value']}>
              {delta !== null && (
                <span className={styles['delta']} role="status">
                  {delta}
                </span>
              )}
              <strong>{formatInt(eaten)}</strong> <span className={styles['target']}>/ {targetText}</span>
            </span>
          )}
          {over && <span className={styles['overLabel']}>+{formatInt(eaten - target)}</span>}
        </span>
      </span>
      <span className={markRoom ? styles['trackRow'] : undefined}>
        <span className={styles['track']} aria-hidden="true">
          <span className={styles['fill']} style={{ width: `${String(width)}%`, display: 'block' }} />
          {markerPct !== null && (
            <span className={styles['marker']} style={{ left: `${String(markerPct)}%` }} />
          )}
        </span>
        {markRoom && <span className={styles['markSlot']}>{mark !== null && <MarkIcon mark={mark} />}</span>}
      </span>
    </>
  );

  if (onToggle === undefined) {
    return <div className={classes}>{content}</div>;
  }

  return (
    <button
      type="button"
      className={classes}
      aria-expanded={expanded}
      aria-controls={controls}
      aria-label={`${label}: ${formatInt(eaten)} von ${targetText}. Details anzeigen`}
      onClick={onToggle}
    >
      {content}
    </button>
  );
}

function MarkIcon({ mark }: { mark: BarMark }) {
  const Icon = MARK_ICON[mark];
  return (
    <span className={styles[mark]} role="img" aria-label={MARK_LABEL[mark]}>
      <Icon size={14} strokeWidth={3} aria-hidden="true" />
    </span>
  );
}
