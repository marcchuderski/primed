import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import type { Food, FoodDraft, FoodType } from '../../api/foods.ts';
import { Button } from '../../components/Button/Button.tsx';
import { Sheet } from '../../components/Sheet/Sheet.tsx';
import { selectOnFocus } from '../../components/selectOnFocus.ts';
import { CATEGORIES, type Category } from '../../domain/categories.ts';
import { formatDecimal } from '../../domain/format.ts';
import type { Basis } from '../../domain/units.ts';
import { useDraftSync, useRestoredDraft } from '../drafts/useDraft.ts';
import styles from './ProductSheet.module.css';

type Field = 'kcal' | 'protein' | 'carbs' | 'sugar' | 'fat' | 'packageAmount';
const FIELDS: readonly Field[] = ['kcal', 'protein', 'carbs', 'sugar', 'fat', 'packageAmount'];

/** The form as typed, also kept as a draft on the device (D-192). */
interface ProductForm {
  name: string;
  type: FoodType;
  category: Category;
  basis: Basis;
  values: Record<Field, string>;
  /** NOVA group 1–4 or null; missing in drafts from before 14.2. */
  nova?: number | null;
}

function isProductForm(data: unknown): data is ProductForm {
  if (typeof data !== 'object' || data === null) {
    return false;
  }
  const d = data as Record<string, unknown>;
  const values = d['values'];
  return (
    typeof d['name'] === 'string' &&
    d['name'].length <= 120 &&
    TYPES.some((t) => t.id === d['type']) &&
    CATEGORIES.some((c) => c.id === d['category']) &&
    BASES.some((b) => b.id === d['basis']) &&
    (d['nova'] === undefined || d['nova'] === null || [1, 2, 3, 4].includes(d['nova'] as number)) &&
    typeof values === 'object' &&
    values !== null &&
    FIELDS.every((f) => {
      const v = (values as Record<string, unknown>)[f];
      return typeof v === 'string' && v.length <= 12;
    })
  );
}

/** Step per value (D-011): kcal ±20, protein/carbs/sugar ±1, fat ±0,5, package ±50. */
const ROWS: { field: Field; label: string; step: number; unit: (basis: Basis) => string; max: number }[] = [
  { field: 'kcal', label: 'Kalorien', step: 20, unit: () => 'kcal', max: 3000 },
  { field: 'protein', label: 'Protein', step: 1, unit: () => 'g', max: 500 },
  { field: 'carbs', label: 'Kohlenhydrate', step: 1, unit: () => 'g', max: 500 },
  { field: 'sugar', label: 'davon Zucker', step: 1, unit: () => 'g', max: 500 },
  { field: 'fat', label: 'Fett', step: 0.5, unit: () => 'g', max: 500 },
  {
    field: 'packageAmount',
    label: 'Packungsgröße',
    step: 50,
    unit: (b) => (b === 'per_100g' ? 'g' : b === 'per_100ml' ? 'ml' : 'Stück'),
    max: 100000,
  },
];

const BASES: { id: Basis; label: string }[] = [
  { id: 'per_100g', label: '100 g' },
  { id: 'per_100ml', label: '100 ml' },
  { id: 'per_unit', label: 'Stück' },
];

const TYPES: { id: FoodType; label: string }[] = [
  { id: 'product', label: 'Markenprodukt' },
  { id: 'reference', label: 'Richtwert' },
  { id: 'ingredient', label: 'Zutat' },
];

/** Processing (14.2, D-244): NOVA 2 and 3 share one choice, as in the rating. */
const NOVA: { id: 'none' | 1 | 3 | 4; label: string; hint: string }[] = [
  { id: 'none', label: 'unbekannt', hint: 'Zählt nicht in den Anteil der Verarbeitung.' },
  {
    id: 1,
    label: 'gering',
    hint: 'Unverarbeitet (NOVA 1): z. B. Obst, Gemüse, Fleisch, Milch, Haferflocken.',
  },
  { id: 3, label: 'mittel', hint: 'Verarbeitet (NOVA 2–3): z. B. Käse, Brot vom Bäcker, Butter, Konserven.' },
  {
    id: 4,
    label: 'hoch',
    hint: 'Hochverarbeitet (NOVA 4): mit Emulgatoren, Süßstoffen oder Aromen, z. B. Fertiggerichte, Abpackbrot, Riegel.',
  },
];

function novaChoice(nova: number | null): (typeof NOVA)[number]['id'] {
  return nova === null ? 'none' : nova === 2 ? 3 : (nova as 1 | 3 | 4);
}

function parse(text: string): number | null {
  if (text.trim() === '') {
    return null;
  }
  const value = Number(text.replace(',', '.'));
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export interface ProductSheetProps {
  open: boolean;
  /** Existing food (edit) or initial values (create, e.g. from a scan or search term). */
  food?: Food | undefined;
  initial?: Partial<FoodDraft> | undefined;
  submitLabel: string;
  onSubmit: (draft: FoodDraft) => Promise<void>;
  onDelete?: (() => void) | undefined;
  onClose: () => void;
}

/** Screen 07 "Neues Produkt": stepper list, values as on the package (D-011, D-073). */
export function ProductSheet({
  open,
  food,
  initial,
  submitLabel,
  onSubmit,
  onDelete,
  onClose,
}: ProductSheetProps) {
  const start: Partial<FoodDraft> = food === undefined ? (initial ?? {}) : { ...food, ...food.nutrients };
  const startForm: ProductForm = {
    name: start.name ?? '',
    type: start.type ?? 'product',
    category: start.category ?? 'other',
    basis: start.basis ?? 'per_100g',
    values: {
      kcal: start.kcal === undefined ? '' : formatDecimal(start.kcal),
      protein: start.protein === undefined ? '' : formatDecimal(start.protein),
      carbs: start.carbs === undefined ? '' : formatDecimal(start.carbs),
      sugar: start.sugar === undefined ? '' : formatDecimal(start.sugar),
      fat: start.fat === undefined ? '' : formatDecimal(start.fat),
      packageAmount:
        start.packageAmount === undefined || start.packageAmount === null
          ? ''
          : formatDecimal(start.packageAmount),
    },
    nova: start.novaGroup ?? null,
  };
  // A product being created is keyed by its barcode, so a draft only comes back for the same product (D-192).
  const draftKey =
    food === undefined ? `product.new.${initial?.barcode ?? 'none'}` : `product.${String(food.id)}`;
  const restored = useRestoredDraft(draftKey, isProductForm);
  const form = restored ?? startForm;
  const [name, setName] = useState(form.name);
  const [type, setType] = useState<FoodType>(form.type);
  const [category, setCategory] = useState<Category>(form.category);
  const [basis, setBasis] = useState<Basis>(form.basis);
  const [values, setValues] = useState<Record<Field, string>>(form.values);
  const [nova, setNova] = useState<number | null>(form.nova ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRestored, setShowRestored] = useState(restored !== null);
  // Swiping the sheet away asks first once something was changed (D-185); the start is never the draft.
  const current: ProductForm = { name, type, category, basis, values, nova };
  const snapshot = JSON.stringify(current);
  const [initialSnapshot] = useState(() => JSON.stringify(startForm));
  const dirty = snapshot !== initialSnapshot;
  const clearDraft = useDraftSync(draftKey, current, dirty);

  function discardDraft() {
    setName(startForm.name);
    setType(startForm.type);
    setCategory(startForm.category);
    setBasis(startForm.basis);
    setValues(startForm.values);
    setNova(startForm.nova ?? null);
    setShowRestored(false);
  }

  function close() {
    clearDraft();
    onClose();
  }

  function step(row: (typeof ROWS)[number], direction: 1 | -1) {
    const current = parse(values[row.field]) ?? 0;
    const next = Math.min(row.max, Math.max(0, Math.round((current + direction * row.step) * 10) / 10));
    setValues({ ...values, [row.field]: formatDecimal(next) });
  }

  async function submit() {
    const kcal = parse(values.kcal);
    const protein = parse(values.protein);
    const carbs = parse(values.carbs);
    const sugar = parse(values.sugar) ?? 0;
    const fat = parse(values.fat);
    const packageAmount = parse(values.packageAmount);
    if (name.trim() === '') {
      setError('Bitte gib einen Namen ein.');
      return;
    }
    if (kcal === null || protein === null || carbs === null || fat === null) {
      setError('Bitte fülle Kalorien, Protein, Kohlenhydrate und Fett aus.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        type,
        name: name.trim(),
        brand: food?.brand ?? initial?.brand ?? null,
        barcode: food?.barcode ?? initial?.barcode ?? null,
        category,
        basis,
        kcal,
        protein,
        carbs,
        sugar,
        fat,
        packageAmount: packageAmount === null || packageAmount === 0 ? null : packageAmount,
        ...(initial?.source === undefined ? {} : { source: initial.source }),
        novaGroup: nova,
      });
      clearDraft();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.');
      setBusy(false);
    }
  }

  const barcode = food?.barcode ?? initial?.barcode ?? null;

  return (
    <Sheet
      open={open}
      title={food === undefined ? 'Neues Produkt' : 'Produkt bearbeiten'}
      onClose={close}
      tone="bg"
      dirty={dirty}
    >
      {showRestored && (
        <p className={styles['restored']} role="status">
          Entwurf wiederhergestellt.{' '}
          <button type="button" className={styles['restoredDiscard']} onClick={discardDraft}>
            Verwerfen
          </button>
        </p>
      )}
      <label className={styles['name']}>
        <span>Name</span>
        <input
          value={name}
          maxLength={120}
          autoComplete="off"
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
      </label>
      {barcode !== null && <p className={styles['barcode']}>Barcode {barcode} wird verknüpft.</p>}

      <div className={styles['pills']} role="group" aria-label="Kategorie">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={styles['pill']}
            aria-pressed={c.id === category}
            onClick={() => {
              setCategory(c.id);
            }}
          >
            {c.short}
          </button>
        ))}
      </div>

      {food !== undefined && (
        <div className={styles['group']}>
          <span className={styles['label']}>Typ</span>
          <div className={`${styles['segment'] ?? ''} ${styles['fit'] ?? ''}`} role="group" aria-label="Typ">
            {TYPES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={t.id === type}
                onClick={() => {
                  setType(t.id);
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={styles['group']}>
        <span className={styles['label']} id="basis-label">
          Nährwerte angeben pro
        </span>
        <div className={styles['segment']} role="group" aria-labelledby="basis-label">
          {BASES.map((b) => (
            <button
              key={b.id}
              type="button"
              aria-pressed={b.id === basis}
              onClick={() => {
                setBasis(b.id);
              }}
            >
              {b.label}
            </button>
          ))}
        </div>
        <span className={styles['hint']}>So, wie es auf der Packung steht.</span>
      </div>

      <div className={styles['list']}>
        {ROWS.map((row) => (
          <div key={row.field} className={styles['row']}>
            <span
              className={`${styles['rowLabel'] ?? ''} ${row.field === 'protein' ? (styles['protein'] ?? '') : ''}`}
            >
              <strong>{row.label}</strong>
              <span>
                ±{formatDecimal(row.step)} {row.unit(basis)}
              </span>
            </span>
            <span className={styles['stepper']}>
              <button
                type="button"
                className={styles['step']}
                aria-label={`${row.label} verringern`}
                onClick={() => {
                  step(row, -1);
                }}
              >
                <Minus size={15} strokeWidth={2.2} aria-hidden="true" />
              </button>
              <span className={styles['value']}>
                <input
                  inputMode="decimal"
                  onFocus={selectOnFocus}
                  aria-label={`${row.label} in ${row.unit(basis)}`}
                  value={values[row.field]}
                  placeholder="0"
                  onChange={(e) => {
                    setValues({ ...values, [row.field]: e.target.value.replace(/[^\d,.]/g, '').slice(0, 7) });
                  }}
                />
                <span>{row.unit(basis)}</span>
              </span>
              <button
                type="button"
                className={`${styles['step'] ?? ''} ${styles['plus'] ?? ''}`}
                aria-label={`${row.label} erhöhen`}
                onClick={() => {
                  step(row, 1);
                }}
              >
                <Plus size={15} strokeWidth={2.2} aria-hidden="true" />
              </button>
            </span>
          </div>
        ))}
      </div>

      {category !== 'supplements' && (
        <div className={styles['group']}>
          <span className={styles['label']} id="nova-label">
            Verarbeitung
          </span>
          <div className={styles['segment']} role="group" aria-labelledby="nova-label">
            {NOVA.map((n) => (
              <button
                key={n.id}
                type="button"
                aria-pressed={n.id === novaChoice(nova)}
                onClick={() => {
                  setNova(n.id === 'none' ? null : n.id === 3 && nova === 2 ? 2 : n.id);
                }}
              >
                {n.label}
              </button>
            ))}
          </div>
          <span className={styles['hint']}>{NOVA.find((n) => n.id === novaChoice(nova))?.hint}</span>
        </div>
      )}

      {error !== null && (
        <p className={styles['error']} role="alert">
          {error}
        </p>
      )}
      <Button size="large" block busy={busy} onClick={() => void submit()}>
        {submitLabel}
      </Button>
      {onDelete !== undefined && (
        <button type="button" className={styles['deleteLink']} onClick={onDelete}>
          Produkt löschen
        </button>
      )}
    </Sheet>
  );
}
