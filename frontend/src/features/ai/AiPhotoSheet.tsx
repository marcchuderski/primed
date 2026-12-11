import { Camera, Check, Info, Pencil, RotateCcw, Sparkles, Table2, TriangleAlert } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  analyzePhoto,
  draftFromAi,
  portionNutrients,
  type AiAnswer,
  type AiConfidence,
  type AiMode,
  type AiNutrient,
  type AiResult,
} from '../../api/ai.ts';
import type { FoodDraft, OffProduct } from '../../api/foods.ts';
import { Button } from '../../components/Button/Button.tsx';
import { Sheet } from '../../components/Sheet/Sheet.tsx';
import { Stepper } from '../../components/Stepper/Stepper.tsx';
import { categoryLabel } from '../../domain/categories.ts';
import { formatDecimal, formatInt } from '../../domain/format.ts';
import type { Macros, Targets } from '../../domain/types.ts';
import { preparePhoto, type PreparedPhoto } from './photo.ts';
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

export interface AiPhotoSheetProps {
  open: boolean;
  remainingToday: number;
  dailyLimit: number;
  /** Button label time, e.g. "15:30" or "Für Mo, 19.10. · 12:00". */
  addLabel: string;
  targets: Targets;
  eatenBefore: Macros;
  onClose: () => void;
  /** Photos left after an analysis (the settings show the same number). */
  onRemaining: (remaining: number) => void;
  /** Log the AI estimate right away: saved as product with tag "KI", then entered with this amount. */
  onAddNow: (draft: FoodDraft, amount: number) => Promise<void>;
  /** Product form prefilled (edit values or name), then the quantity sheet. */
  onEdit: (draft: FoodDraft) => void;
  /** Nutrition label: save as product, then the quantity sheet. */
  onSaveLabel: (draft: FoodDraft) => Promise<void>;
  /** An Open Food Facts match instead of the estimate. */
  onUseOff: (product: OffProduct) => void;
  /** Prefilled description, e.g. the search text when nothing was found (D-207). */
  initialHint?: string | undefined;
}

/** Photo + AI (10.8, D-197, screens design/proposals/ki-foto 02–05). */
export function AiPhotoSheet(props: AiPhotoSheetProps) {
  const [mode, setMode] = useState<AiMode>('food');
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [hint, setHint] = useState(props.initialHint ?? '');
  const [ownWeight, setOwnWeight] = useState<number | null>(null);
  const [phase, setPhase] = useState<'capture' | 'loading' | 'result'>('capture');
  const [answer, setAnswer] = useState<AiAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = useRef(0);

  async function pick(file: File | undefined) {
    if (file === undefined) {
      return;
    }
    setError(null);
    try {
      setPhoto(await preparePhoto(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Das Foto konnte nicht gelesen werden.');
    }
  }

  // Food can also be estimated from a description alone (D-200); a nutrition label needs the photo.
  const canAnalyze = photo !== null || (mode === 'food' && hint.trim() !== '');

  async function analyze() {
    if (!canAnalyze) {
      return;
    }
    const id = ++run.current;
    setPhase('loading');
    setError(null);
    try {
      const result = await analyzePhoto({
        mode,
        image: photo === null ? null : photo.base64,
        hint: hint.trim() === '' ? null : hint.trim(),
        weightG: mode === 'food' ? ownWeight : null,
      });
      if (id !== run.current) {
        return; // cancelled meanwhile
      }
      props.onRemaining(result.remainingToday);
      setAnswer(result);
      setPhase('result');
    } catch (e) {
      if (id === run.current) {
        setError(e instanceof Error ? e.message : 'Auswertung gerade nicht möglich.');
        setPhase('capture');
      }
    }
  }

  function retake() {
    run.current++;
    setAnswer(null);
    setPhoto(null);
    setPhase('capture');
  }

  const title =
    phase === 'result' && answer?.result != null
      ? answer.result.name
      : phase === 'result'
        ? 'Nichts erkannt'
        : 'Mit Foto erfassen';
  const subtitle =
    phase === 'result' && answer?.result != null
      ? mode === 'label'
        ? 'Von der Nährwerttabelle gelesen'
        : `KI-Schätzung · ${categoryLabel(answer.result.category)}`
      : mode === 'label'
        ? 'KI liest die Tabelle ab'
        : 'KI schätzt, du bestätigst';

  return (
    <Sheet open={props.open} title={title} subtitle={subtitle} onClose={props.onClose} tone="bg" fullHeight>
      {phase === 'result' && answer !== null ? (
        answer.result === null ? (
          <div className={styles['stack']}>
            <p className={styles['note']}>
              <TriangleAlert size={18} strokeWidth={2.2} aria-hidden="true" />
              <span>
                Auf dem Foto war kein Essen bzw. keine Nährwerttabelle zu erkennen. Versuch es heller, näher
                oder mit einem Hinweis.
              </span>
            </p>
            <Button block onClick={retake}>
              <RotateCcw size={18} strokeWidth={2.2} aria-hidden="true" /> Neues Foto
            </Button>
          </div>
        ) : (
          <>
            <ResultView
              mode={mode}
              result={answer.result}
              offMatches={answer.offMatches}
              ownWeight={mode === 'food' && ownWeight !== null}
              busy={busy}
              {...props}
              onRetake={retake}
              onBusy={setBusy}
              onError={setError}
            />
            {error !== null && (
              <p className={styles['error']} role="alert">
                {error}
              </p>
            )}
          </>
        )
      ) : (
        <div className={styles['stack']}>
          <div className={styles['segment']} role="group" aria-label="Was ist auf dem Foto?">
            <button
              type="button"
              aria-pressed={mode === 'food'}
              disabled={phase === 'loading'}
              onClick={() => {
                setMode('food');
              }}
            >
              <Camera size={16} strokeWidth={2.2} aria-hidden="true" /> Essen
            </button>
            <button
              type="button"
              aria-pressed={mode === 'label'}
              disabled={phase === 'loading'}
              onClick={() => {
                setMode('label');
              }}
            >
              <Table2 size={16} strokeWidth={2.2} aria-hidden="true" /> Nährwerttabelle
            </button>
          </div>

          <PhotoArea
            photo={photo}
            mode={mode}
            disabled={phase === 'loading'}
            onPick={(f) => void pick(f)}
            onRetake={retake}
          />

          {phase === 'loading' ? (
            <div className={styles['loading']} role="status">
              <span className={styles['spinner']} aria-hidden="true" />
              Wird ausgewertet … meist 3–8 Sekunden
            </div>
          ) : (
            <>
              <label className={styles['field']}>
                <span className={styles['label']}>
                  {mode === 'label'
                    ? 'Produktname (optional)'
                    : photo === null
                      ? 'Hinweis oder Beschreibung'
                      : 'Hinweis (optional)'}
                </span>
                <input
                  value={hint}
                  maxLength={120}
                  autoComplete="off"
                  placeholder={
                    mode === 'label' ? 'z. B. Proteinriegel Cookie Dough' : 'z. B. Zupfkuchen von Bäckerei X'
                  }
                  onChange={(e) => {
                    setHint(e.target.value);
                  }}
                />
              </label>
              {mode === 'food' && (
                <div className={styles['field']}>
                  <span className={styles['label']}>Gewicht</span>
                  <div className={styles['segment']} role="group" aria-label="Gewicht">
                    <button
                      type="button"
                      aria-pressed={ownWeight === null}
                      onClick={() => {
                        setOwnWeight(null);
                      }}
                    >
                      KI schätzt
                    </button>
                    <button
                      type="button"
                      aria-pressed={ownWeight !== null}
                      onClick={() => {
                        setOwnWeight((w) => w ?? 150);
                      }}
                    >
                      Ich gebe an
                    </button>
                  </div>
                  {ownWeight !== null && (
                    <div className={styles['weight']}>
                      <Stepper
                        label="Gewicht"
                        value={ownWeight}
                        min={10}
                        max={3000}
                        step={10}
                        unit="g"
                        editable
                        onChange={setOwnWeight}
                      />
                    </div>
                  )}
                </div>
              )}
              <p className={styles['fine']}>
                <Info size={16} strokeWidth={2.2} aria-hidden="true" />
                <span>
                  {mode === 'label'
                    ? 'Tabelle gerade und vollständig aufnehmen. Hat die Packung einen Barcode, ist Scannen meist genauer.'
                    : photo === null
                      ? 'Kein Foto zur Hand? Eine Beschreibung reicht, z. B. „Zupfkuchen von Bäckerei X“. Die KI schätzt dann typische Werte und ein übliches Stück.'
                      : 'Schätzung, kann deutlich danebenliegen. Keine Personen fotografieren. Das Foto geht nur zur Auswertung an Google Gemini und wird nicht gespeichert.'}
                </span>
              </p>
            </>
          )}

          {error !== null && (
            <p className={styles['error']} role="alert">
              {error}
            </p>
          )}

          {phase === 'loading' ? (
            <Button
              variant="tonal"
              block
              onClick={() => {
                run.current++;
                setPhase('capture');
              }}
            >
              Abbrechen
            </Button>
          ) : (
            <Button block disabled={!canAnalyze || props.remainingToday <= 0} onClick={() => void analyze()}>
              <Sparkles size={18} strokeWidth={2.2} aria-hidden="true" />{' '}
              {photo === null && mode === 'food' ? 'Ohne Foto schätzen' : 'Auswerten'}
            </Button>
          )}
          <p className={styles['counter']}>
            {props.remainingToday > 0
              ? `Heute noch ${String(props.remainingToday)} von ${String(props.dailyLimit)} Fotos`
              : `${String(props.dailyLimit)} von ${String(props.dailyLimit)} Fotos heute genutzt. Morgen geht es weiter.`}
          </p>
        </div>
      )}
    </Sheet>
  );
}

function PhotoArea({
  photo,
  mode,
  disabled,
  onPick,
  onRetake,
}: {
  photo: PreparedPhoto | null;
  mode: AiMode;
  disabled: boolean;
  onPick: (file: File | undefined) => void;
  onRetake: () => void;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const target = preview.current;
    if (photo === null || target === null) {
      return;
    }
    target.width = photo.canvas.width;
    target.height = photo.canvas.height;
    target.getContext('2d')?.drawImage(photo.canvas, 0, 0);
  }, [photo]);

  const inputs = (
    <>
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => {
          onPick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={library}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          onPick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </>
  );

  if (photo !== null) {
    return (
      <div className={styles['photo']}>
        <canvas ref={preview} className={styles['preview']} aria-label="Dein Foto" role="img" />
        {!disabled && (
          <button type="button" className={styles['retake']} onClick={onRetake}>
            <RotateCcw size={16} strokeWidth={2.2} aria-hidden="true" /> Neu
          </button>
        )}
      </div>
    );
  }
  return (
    <div className={styles['photo']}>
      {inputs}
      <Camera size={30} strokeWidth={1.8} aria-hidden="true" />
      <span>
        {mode === 'label' ? 'Nährwerttabelle fotografieren' : 'Teller, Snack oder Gebäck fotografieren'}
      </span>
      <div className={styles['photoButtons']}>
        <Button onClick={() => camera.current?.click()}>Kamera</Button>
        <Button variant="tonal" onClick={() => library.current?.click()}>
          Aus Fotos
        </Button>
      </div>
    </div>
  );
}

function ResultView({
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
