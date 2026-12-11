import { Camera, Info, RotateCcw, Sparkles, Table2, TriangleAlert } from 'lucide-react';
import { useRef, useState } from 'react';
import { analyzePhoto, type AiAnswer, type AiMode } from '../../api/ai.ts';
import type { FoodDraft, OffProduct } from '../../api/foods.ts';
import { Button } from '../../components/Button/Button.tsx';
import { Sheet } from '../../components/Sheet/Sheet.tsx';
import { Stepper } from '../../components/Stepper/Stepper.tsx';
import { categoryLabel } from '../../domain/categories.ts';
import type { Macros, Targets } from '../../domain/types.ts';
import { AiResultView } from './AiResultView.tsx';
import { PhotoArea } from './PhotoArea.tsx';
import { preparePhoto, type PreparedPhoto } from './photo.ts';
import styles from './AiPhotoSheet.module.css';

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

  const errorText = error !== null && (
    <p className={styles['error']} role="alert">
      {error}
    </p>
  );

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
            <AiResultView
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
            {errorText}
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

          {errorText}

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
