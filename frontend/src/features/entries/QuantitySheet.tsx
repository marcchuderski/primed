import { History, Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import type { EntryNutrients } from '../../api/entries.ts';
import { Button } from '../../components/Button/Button.tsx';
import { Sheet } from '../../components/Sheet/Sheet.tsx';
import { selectOnFocus } from '../../components/selectOnFocus.ts';
import { TimeWheel } from '../../components/Wheel/TimeWheel.tsx';
import { markerPercent, type Checkpoint } from '../../domain/checkpoint.ts';
import { gramChips } from '../../domain/dishSplit.ts';
import { formatDecimal, formatInput, formatInt } from '../../domain/format.ts';
import { formatClock, roundUpToQuarterHour, berlinWallMinute, MINUTES_PER_DAY } from '../../domain/time.ts';
import type { Macros, Targets } from '../../domain/types.ts';
import {
  baseUnit,
  minAmount,
  quickAmounts,
  stepAmount,
  switcherUnits,
  toQuantity,
  unitLabel,
  type Basis,
  type Unit,
} from '../../domain/units.ts';
import styles from './QuantitySheet.module.css';

export interface QuantityFood {
  name: string;
  /** e.g. "Snacks · pro 100 g" */
  subtitle: string;
  basis: Basis;
  packageAmount: number | null;
  /** g or ml of one piece on a g/ml basis (unit Stück, D-170). */
  pieceWeight?: number | null;
  /** Units that may be chosen (others are shown disabled). */
  units: Unit[];
  /** Nutrients for an amount in a unit, or null if not computable. */
  nutrientsFor: (amount: number, unit: Unit) => EntryNutrients | null;
  /** Units shown in the switcher; default depends on the basis (dishes: portions only). */
  switcher?: Unit[] | undefined;
  /**
   * Dishes by weight (D-246): grams left of the whole dish. Quick picks up to the rest plus "Rest", never more than
   * is left, and "Danach übrig" with a bar.
   */
  rest?: { leftG: number; totalG: number } | undefined;
}

interface QuantitySheetProps {
  open: boolean;
  /** add/edit a diary entry, or an ingredient of a dish (no time, no "Danach offen"). */
  mode: 'add' | 'edit' | 'ingredient';
  food: QuantityFood;
  initial: { amount: number; unit: Unit; timeMin: number };
  targets: Targets;
  /** Eaten today without this entry. */
  eatenBefore: Macros;
  /** Pre-workout target of a training day: shown as markers on the mini bars (D-188). */
  checkpoint?: Checkpoint | null | undefined;
  onSubmit: (value: { amount: number; unit: Unit; timeMin: number }) => Promise<void>;
  /** Logging on a past day (D-177): shown above the amount and in the button; no "Jetzt". */
  forDay?: { short: string; long: string } | undefined;
  onDelete?: () => void;
  onClose: () => void;
}

const MAX_AMOUNT = 10000;

function parseAmount(text: string): number | null {
  const value = Number(text.replace(',', '.'));
  return Number.isFinite(value) && value > 0 && value <= MAX_AMOUNT ? value : null;
}

function nowRounded(): number {
  return roundUpToQuarterHour(berlinWallMinute(new Date())) % MINUTES_PER_DAY;
}

/** Screen 06 "Menge": unit switch, amount stepper, quick chips, time wheel, "Danach offen". */
export function QuantitySheet({
  open,
  mode,
  food,
  initial,
  targets,
  eatenBefore,
  checkpoint = null,
  onSubmit,
  onDelete,
  onClose,
  forDay,
}: QuantitySheetProps) {
  const [unit, setUnit] = useState<Unit>(initial.unit);
  const [text, setText] = useState(formatInput(initial.amount));
  const [timeMin, setTimeMin] = useState(initial.timeMin);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rest = food.rest;
  const amount = parseAmount(text);
  const tooMuch = rest !== undefined && amount !== null && amount > rest.leftG + 0.5;
  const nutrients = amount === null ? null : food.nutrientsFor(amount, unit);
  const chips = rest === undefined ? quickAmounts(unit) : gramChips(rest.leftG);
  const pieceWeight = food.pieceWeight ?? null;
  const switcher = food.switcher ?? switcherUnits(food.basis, pieceWeight);
  const isEntry = mode !== 'ingredient';
  const base = baseUnit(food.basis);

  function setAmount(value: number) {
    const max = rest === undefined ? MAX_AMOUNT : Math.max(minAmount(unit), rest.leftG);
    const clamped = Math.min(max, Math.max(minAmount(unit), Math.round(value * 100) / 100));
    setText(formatInput(clamped));
  }

  function changeUnit(next: Unit) {
    setUnit(next);
    // One piece, like the prefill of new foods; other units start at their first chip.
    setText(formatInput(next === 'stueck' ? 1 : (quickAmounts(next)[0] ?? 1)));
  }

  async function submit() {
    if (amount === null) {
      setError('Bitte gib eine Menge größer 0 ein.');
      return;
    }
    if (tooMuch) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({ amount, unit, timeMin });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.');
      setBusy(false);
    }
  }

  let conversion: string | null = null;
  const converts =
    unit === 'stueck' ? food.basis !== 'per_unit' : unit !== 'g' && unit !== 'ml' && unit !== 'portion';
  if (amount !== null && converts) {
    try {
      const quantity = toQuantity(food.basis, unit, amount, food.packageAmount, pieceWeight);
      const one = toQuantity(food.basis, unit, 1, food.packageAmount, pieceWeight);
      conversion = `= ${formatDecimal(quantity)} ${base} · 1 ${unitLabel(unit)} = ${formatDecimal(one)} ${base}`;
    } catch {
      conversion = null;
    }
  }

  const afterKcal = targets.kcal - eatenBefore.kcal - (nutrients?.kcal ?? 0);
  const afterProtein = targets.protein - eatenBefore.protein - (nutrients?.protein ?? 0);
  const pct = (value: number, target: number) =>
    target > 0 ? Math.max(0, Math.min(100, (value / target) * 100)) : 0;

  return (
    <Sheet open={open} title={food.name} subtitle={food.subtitle} onClose={onClose} tone="bg">
      {forDay !== undefined && (
        <p className={styles['forDay']}>
          <History size={18} strokeWidth={2.2} aria-hidden="true" />
          Für {forDay.long}
        </p>
      )}
      <div className={styles['card']}>
        <div className={styles['segment']} role="group" aria-label="Einheit">
          {switcher.map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={u === unit}
              disabled={!food.units.includes(u)}
              onClick={() => {
                changeUnit(u);
              }}
            >
              {u === 'packung' ? 'Packung' : unitLabel(u)}
            </button>
          ))}
        </div>

        <div className={styles['stepper']}>
          <button
            type="button"
            className={styles['round']}
            aria-label="Weniger"
            onClick={() => {
              setAmount(stepAmount(unit, amount ?? 0, -1));
            }}
          >
            <Minus size={20} strokeWidth={2.2} aria-hidden="true" />
          </button>
          <div className={styles['amountBox']}>
            <span className={styles['amountLine']}>
              <input
                className={styles['amount']}
                style={{ width: `${String(Math.max(1, text.length) + 0.4)}ch` }}
                inputMode="decimal"
                onFocus={selectOnFocus}
                aria-label={`Menge in ${unitLabel(unit, 2)}`}
                value={text}
                onChange={(e) => {
                  setText(e.target.value.replace(/[^\d,.]/g, '').slice(0, 7));
                }}
              />
              <span className={styles['unit']}>{unitLabel(unit, amount ?? 1)}</span>
            </span>
            {conversion !== null && <span className={styles['conversion']}>{conversion}</span>}
          </div>
          <button
            type="button"
            className={`${styles['round'] ?? ''} ${styles['plus'] ?? ''}`}
            aria-label="Mehr"
            onClick={() => {
              setAmount(stepAmount(unit, amount ?? 0, 1));
            }}
          >
            <Plus size={20} strokeWidth={2.2} aria-hidden="true" />
          </button>
        </div>

        <div className={styles['chips']} role="group" aria-label="Schnellwahl">
          {chips.map((q) => (
            <button
              key={q}
              type="button"
              className={styles['chip']}
              aria-pressed={amount === q}
              onClick={() => {
                setAmount(q);
              }}
            >
              {formatDecimal(q)} {unitLabel(unit, q)}
            </button>
          ))}
          {rest !== undefined && (
            <button
              type="button"
              className={styles['chip']}
              aria-pressed={amount !== null && Math.abs(amount - rest.leftG) < 0.5}
              onClick={() => {
                setText(formatInput(rest.leftG));
              }}
            >
              Rest
            </button>
          )}
        </div>

        <div className={styles['nutrients']}>
          <span className={styles['nutrient']}>
            <strong>{nutrients === null ? '–' : formatInt(nutrients.kcal)}</strong>
            <span>kcal</span>
          </span>
          <span className={`${styles['nutrient'] ?? ''} ${styles['protein'] ?? ''}`}>
            <strong>{nutrients === null ? '–' : `${formatInt(nutrients.protein)} g`}</strong>
            <span>Protein</span>
          </span>
          <span className={styles['nutrient']}>
            <strong>{nutrients === null ? '–' : `${formatInt(nutrients.carbs)} g`}</strong>
            <span>KH</span>
          </span>
          <span className={styles['nutrient']}>
            <strong>{nutrients === null ? '–' : `${formatInt(nutrients.fat)} g`}</strong>
            <span>Fett</span>
          </span>
        </div>

        {rest !== undefined && (
          <div className={styles['rest']}>
            <span className={styles['restLine']}>
              <span>Danach übrig</span>
              <strong>
                {formatInt(Math.max(0, rest.leftG - (amount ?? 0)))} von {formatInt(rest.totalG)} g
              </strong>
            </span>
            <span className={styles['restBar']} aria-hidden="true">
              <span
                style={{
                  width: `${String(rest.totalG > 0 ? Math.max(0, Math.min(100, ((rest.leftG - (amount ?? 0)) / rest.totalG) * 100)) : 0)}%`,
                }}
              />
            </span>
          </div>
        )}
      </div>

      {isEntry && (
        <>
          <div className={styles['group']}>
            <div className={styles['groupHead']}>
              <span className={styles['label']}>Uhrzeit</span>
              {forDay === undefined && (
                <button
                  type="button"
                  className={styles['now']}
                  onClick={() => {
                    setTimeMin(nowRounded());
                  }}
                >
                  Jetzt
                </button>
              )}
            </div>
            <TimeWheel value={timeMin} onChange={setTimeMin} label="Uhrzeit" tone="surface" />
          </div>

          <div className={styles['after']}>
            <div className={styles['afterHead']}>
              <span className={styles['label']}>Danach offen</span>
              <span className={styles['legend']}>
                <span className={styles['legendSwatch']} aria-hidden="true" />
                dieser Eintrag
              </span>
            </div>
            <div className={styles['afterRow']}>
              <span className={styles['afterValues']}>
                <span>Kalorien</span>
                <span>
                  <strong>{formatInt(afterKcal)}</strong> <span className={styles['muted']}>kcal</span>
                </span>
              </span>
              <span className={styles['miniWrap']} aria-hidden="true">
                <span className={styles['miniBar']}>
                  <span
                    className={styles['miniEaten']}
                    style={{ width: `${String(pct(eatenBefore.kcal, targets.kcal))}%` }}
                  />
                  <span
                    className={styles['miniThis']}
                    style={{ width: `${String(pct(nutrients?.kcal ?? 0, targets.kcal))}%` }}
                  />
                </span>
                {checkpoint !== null && markerPercent(checkpoint.kcal, targets.kcal) !== null && (
                  <span
                    className={styles['miniMarker']}
                    style={{ left: `${String(markerPercent(checkpoint.kcal, targets.kcal))}%` }}
                  />
                )}
              </span>
            </div>
            <div className={styles['afterRow']}>
              <span className={styles['afterValues']}>
                <span>Protein</span>
                <span>
                  <strong className={styles['afterProtein']}>{formatInt(afterProtein)}</strong>{' '}
                  <span className={styles['muted']}>g</span>
                </span>
              </span>
              <span className={styles['miniWrap']} aria-hidden="true">
                <span className={styles['miniBar']}>
                  <span
                    className={styles['miniEaten']}
                    style={{ width: `${String(pct(eatenBefore.protein, targets.protein))}%` }}
                  />
                  <span
                    className={styles['miniThis']}
                    style={{ width: `${String(pct(nutrients?.protein ?? 0, targets.protein))}%` }}
                  />
                </span>
                {checkpoint !== null && markerPercent(checkpoint.protein, targets.protein) !== null && (
                  <span
                    className={styles['miniMarker']}
                    style={{ left: `${String(markerPercent(checkpoint.protein, targets.protein))}%` }}
                  />
                )}
              </span>
            </div>
          </div>
        </>
      )}

      {(error !== null || tooMuch) && (
        <p className={styles['error']} role="alert">
          {tooMuch ? `Es sind nur noch ${formatInt(rest.leftG)} g übrig.` : error}
        </p>
      )}
      <Button
        size="large"
        block
        busy={busy}
        disabled={amount === null || tooMuch}
        onClick={() => void submit()}
      >
        {mode === 'ingredient'
          ? onDelete === undefined
            ? 'Zur Zutatenliste hinzufügen'
            : 'Zutat übernehmen'
          : mode === 'add' && forDay !== undefined
            ? `Für ${forDay.short} hinzufügen · ${formatClock(timeMin)}`
            : `${mode === 'add' ? 'Hinzufügen' : 'Speichern'} · ${formatClock(timeMin)}`}
      </Button>
      {mode !== 'add' && onDelete !== undefined && (
        <button type="button" className={styles['deleteLink']} onClick={onDelete}>
          {mode === 'ingredient' ? 'Zutat entfernen' : 'Eintrag löschen'}
        </button>
      )}
      {rest !== undefined && (
        <p className={styles['notes']}>
          <b>Menge:</b> antippen und eintippen oder mit − und + in 10-g-Schritten. Mehr als der Rest geht
          nicht; „Rest“ trägt genau das Übrige ein.
        </p>
      )}
    </Sheet>
  );
}
