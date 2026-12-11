import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import { selectOnFocus } from '../selectOnFocus.ts';
import styles from './Stepper.module.css';

interface StepperProps {
  /** Accessible name, e.g. "Protein" → "Protein verringern" / "Protein erhöhen". */
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  /** Formatted value; defaults to the plain number. */
  format?: (value: number) => string;
  unit?: string;
  disabled?: boolean;
  /** Whole numbers only: the value can also be tapped and typed, clamped to min–max on leaving (12.27). */
  editable?: boolean;
}

/** Minus / value / plus (screen 19). Values are clamped to the server's ranges. */
export function Stepper({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format = String,
  unit,
  disabled = false,
  editable = false,
}: StepperProps) {
  return (
    <span className={styles['stepper']} role="group" aria-label={label}>
      <button
        type="button"
        className={styles['minus']}
        aria-label={`${label} verringern`}
        disabled={disabled || value <= min}
        onClick={() => {
          onChange(Math.max(min, value - step));
        }}
      >
        <Minus size={18} strokeWidth={2.2} aria-hidden="true" />
      </button>
      {editable ? (
        <span className={styles['value']}>
          <TypedValue
            label={label}
            value={value}
            min={min}
            max={max}
            disabled={disabled}
            onChange={onChange}
          />
          {unit !== undefined && <span className={styles['unit']}> {unit}</span>}
        </span>
      ) : (
        <span className={styles['value']} aria-live="polite">
          {format(value)}
          {unit !== undefined && <span className={styles['unit']}> {unit}</span>}
        </span>
      )}
      <button
        type="button"
        className={styles['plus']}
        aria-label={`${label} erhöhen`}
        disabled={disabled || value >= max}
        onClick={() => {
          onChange(Math.min(max, value + step));
        }}
      >
        <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
      </button>
    </span>
  );
}

/** The tappable number of an editable stepper; the text follows the value unless it is being typed. */
function TypedValue({
  label,
  value,
  min,
  max,
  disabled,
  onChange,
}: Pick<StepperProps, 'label' | 'value' | 'min' | 'max' | 'onChange'> & { disabled: boolean }) {
  const [text, setText] = useState<string | null>(null);
  const commit = () => {
    const n = Number(text);
    if (text !== null && text !== '' && Number.isFinite(n)) {
      onChange(Math.min(max, Math.max(min, Math.round(n))));
    }
    setText(null);
  };
  const shown = text ?? String(value);
  return (
    <input
      className={styles['input']}
      style={{ width: `${String(Math.max(2, shown.length) + 0.4)}ch` }}
      inputMode="numeric"
      aria-label={label}
      disabled={disabled}
      value={shown}
      onFocus={selectOnFocus}
      onChange={(e) => {
        setText(e.target.value.replace(/\D/g, '').slice(0, String(max).length));
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.currentTarget.blur();
        }
      }}
    />
  );
}
