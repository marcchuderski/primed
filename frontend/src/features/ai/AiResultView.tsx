import { Check, Pencil, RotateCcw, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import {
  draftFromAi,
  portionNutrients,
  type AiConfidence,
  type AiMode,
  type AiNutrient,
  type AiResult,
} from '../../api/ai.ts';
import type { OffProduct } from '../../api/foods.ts';
import { Button } from '../../components/Button/Button.tsx';
import { formatDecimal, formatInt } from '../../domain/format.ts';
import type { AiPhotoSheetProps } from './AiPhotoSheet.tsx';
import styles from './AiPhotoSheet.module.css';

const CONFIDENCE: Record<AiConfidence, { label: string; cls: string }> = {
  high: { label: 'Sicherheit hoch', cls: 'ok' },
  medium: { label: 'Sicherheit mittel', cls: 'mid' },
  low: { label: 'Sicherheit niedrig', cls: 'low' },
};
const ROWS: { key: AiNutrient; label: string; unit: string }[] = [
  { key: 'kcal', label: 'Kalorien', unit: 'kcal' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbs', label: 'Kohlenhydrate', unit: 'g' },
  { key: 'sugar', label: 'davon Zucker', unit: 'g' },
  { key: 'fat', label: 'Fett', unit: 'g' },
];
const BASIS_TEXT = { per_100g: 'pro 100 g', per_100ml: 'pro 100 ml', per_unit: 'pro Stück' } as const;

/**
 * The answer (screens design/proposals/ki-foto 03–05): Open Food Facts matches first, then the estimate or the read
 * label, what is left of the day afterwards, the name for the library and the actions.
 */
export function AiResultView({
  mode,
  result,
  offMatches,
  ownWeight,
  busy,
  addLabel,
  targets,
  eatenBefore,
  onAddNow,
  onEdit,
  onSaveLabel,
  onUseOff,
  onRetake,
  onBusy,
  onError,
}: AiPhotoSheetProps & {
  mode: AiMode;
  result: AiResult;
  offMatches: OffProduct[];
  ownWeight: boolean;
  busy: boolean;
  onRetake: () => void;
  onBusy: (busy: boolean) => void;
  onError: (message: string | null) => void;
}) {
  const [name, setName] = useState(result.name);
  const confidence = CONFIDENCE[result.confidence];
  const portion = mode === 'food' ? portionNutrients(result) : null;
  const unit = result.basis === 'per_100ml' ? 'ml' : 'g';
  const draft = () => draftFromAi(result, name);

  async function act(action: () => Promise<void>) {
    onBusy(true);
    onError(null);
    try {
      await action();
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.');
      onBusy(false);
    }
  }

  return (
    <div className={styles['stack']}>
      {offMatches.length > 0 && (
        <section className={styles['card']} aria-label="Bei Open Food Facts gefunden">
          <span className={styles['kicker']}>Bei Open Food Facts gefunden</span>
          {offMatches.map((p) => (
            <button
              key={p.barcode}
              type="button"
              className={styles['match']}
              onClick={() => {
                onUseOff(p);
              }}
            >
              <span>
                <span className={styles['matchName']}>
                  {p.brand === null ? p.name : `${p.name} · ${p.brand}`}
                </span>
                <span className={`${styles['matchMeta'] ?? ''} num`}>
                  {BASIS_TEXT[p.basis]} · {formatInt(p.nutrients.kcal)} kcal ·{' '}
                  <b>{formatDecimal(p.nutrients.protein)} g P</b> · {formatDecimal(p.nutrients.carbs)} g KH
                </span>
              </span>
              <span className={styles['pill']}>Übernehmen</span>
            </button>
          ))}
          <p className={styles['why']}>Echte Herstellerwerte sind genauer als die Schätzung.</p>
        </section>
      )}

      <section className={styles['card']} aria-label={mode === 'label' ? 'Abgelesene Werte' : 'Schätzung'}>
        <div className={styles['cardHead']}>
          <span className={styles['kicker']}>
            {mode === 'label'
              ? `${BASIS_TEXT[result.basis]}${result.packageAmount === null ? '' : ` · Packung ${formatDecimal(result.packageAmount)} ${unit}`}`
              : `${formatInt(result.portionAmount ?? 0)} ${unit} · ${ownWeight ? 'von dir gewogen' : 'geschätzt'}`}
          </span>
          {mode === 'label' ? (
            <span
              className={`${styles['pill'] ?? ''} ${styles[result.uncertain.length === 0 ? 'ok' : 'mid'] ?? ''}`}
            >
              {result.uncertain.length === 0 ? 'Gut lesbar' : 'Teilweise unscharf'}
            </span>
          ) : (
            <span className={`${styles['pill'] ?? ''} ${styles[confidence.cls] ?? ''}`}>
              {result.confidence === 'low' && (
                <TriangleAlert size={13} strokeWidth={2.4} aria-hidden="true" />
              )}
              {confidence.label}
            </span>
          )}
        </div>

        {mode === 'label' ? (
          <dl className={styles['rows']}>
            {ROWS.map((row) => {
              const unsure = result.uncertain.includes(row.key);
              return (
                <div key={row.key}>
                  <dt>{row.label}</dt>
                  <dd
                    className={`num ${unsure ? (styles['unsure'] ?? '') : ''} ${row.key === 'protein' ? (styles['protein'] ?? '') : ''}`}
                  >
                    {formatDecimal(result.nutrients[row.key])} {row.unit}{' '}
                    {unsure ? '?' : <Check size={15} strokeWidth={2.6} aria-label="sicher gelesen" />}
                  </dd>
                </div>
              );
            })}
          </dl>
        ) : (
          portion !== null && (
            <div className={styles['macros']}>
              <div>
                <b className="num">{formatInt(portion.kcal)}</b>
                <span>kcal</span>
              </div>
              <div className={styles['protein']}>
                <b className="num">{formatInt(portion.protein)}</b>
                <span>Protein g</span>
              </div>
              <div>
                <b className="num">{formatInt(portion.carbs)}</b>
                <span>KH g</span>
              </div>
              <div>
                <b className="num">{formatInt(portion.fat)}</b>
                <span>Fett g</span>
              </div>
            </div>
          )
        )}
        {mode === 'food' && (
          <p className={`${styles['per100'] ?? ''} num`}>
            {BASIS_TEXT[result.basis]}: {formatInt(result.nutrients.kcal)} kcal ·{' '}
            {formatDecimal(result.nutrients.protein)} g P · {formatDecimal(result.nutrients.carbs)} g KH
            (davon {formatDecimal(result.nutrients.sugar)} g Zucker) · {formatDecimal(result.nutrients.fat)} g
            F
          </p>
        )}
        {result.reason !== '' && <p className={styles['why']}>{result.reason}</p>}
      </section>

      {portion !== null && (
        <section className={styles['card']} aria-label="Danach offen">
          <span className={styles['kicker']}>Danach offen</span>
          <p className={`${styles['after'] ?? ''} num`}>
            {formatInt(targets.kcal - eatenBefore.kcal - portion.kcal)} kcal ·{' '}
            <b>{formatInt(targets.protein - eatenBefore.protein - portion.protein)} g Protein</b> ·{' '}
            {formatInt(targets.carbs - eatenBefore.carbs - portion.carbs)} g KH
          </p>
        </section>
      )}

      <label className={styles['field']}>
        <span className={styles['label']}>Name in der Bibliothek</span>
        <input
          value={name}
          maxLength={120}
          autoComplete="off"
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
      </label>

      <div className={styles['actions']}>
        {mode === 'label' ? (
          <Button block busy={busy} onClick={() => void act(() => onSaveLabel(draft()))}>
            Speichern und Menge wählen
          </Button>
        ) : (
          portion !== null &&
          result.portionAmount !== null && (
            <Button
              block
              busy={busy}
              onClick={() => void act(() => onAddNow(draft(), result.portionAmount ?? 0))}
            >
              {offMatches.length > 0 ? 'Schätzung hinzufügen' : 'Hinzufügen'} · {addLabel}
            </Button>
          )
        )}
        <div className={styles['row2']}>
          <Button
            variant="tonal"
            disabled={busy}
            onClick={() => {
              onEdit(draft());
            }}
          >
            <Pencil size={18} strokeWidth={2.2} aria-hidden="true" />{' '}
            {mode === 'label' ? 'Werte ändern' : 'Bearbeiten'}
          </Button>
          <Button variant="tonal" disabled={busy} onClick={onRetake}>
            <RotateCcw size={18} strokeWidth={2.2} aria-hidden="true" /> Neues Foto
          </Button>
        </div>
      </div>
    </div>
  );
}
