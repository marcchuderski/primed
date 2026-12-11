import { Minus, Plus, ScanBarcode, Search } from 'lucide-react';
import { useState } from 'react';
import { createDish, updateDish, type Dish } from '../../api/dishes.ts';
import {
  adoptReference,
  createFood,
  draftFromOff,
  lookupBarcode,
  type Food,
  type FoodDraft,
} from '../../api/foods.ts';
import { Button } from '../../components/Button/Button.tsx';
import { Sheet } from '../../components/Sheet/Sheet.tsx';
import { selectOnFocus } from '../../components/selectOnFocus.ts';
import {
  editorRows,
  ingredientsWeight,
  MAX_DISH_WEIGHT_G,
  splitPreview,
  type DishSplit,
} from '../../domain/dishSplit.ts';
import { formatDecimal, formatInt } from '../../domain/format.ts';
import type { Macros } from '../../domain/types.ts';
import { allowedUnits, basisLabel, toQuantity, unitLabel } from '../../domain/units.ts';
import { ScannerSheet } from '../add/ScannerSheet.tsx';
import { QuantitySheet } from '../entries/QuantitySheet.tsx';
import { ProductSheet } from '../foods/ProductSheet.tsx';
import {
  dishTotals,
  ingredientFromDish,
  ingredientFromFood,
  ingredientGrams,
  ingredientNutrients,
  isDishForm,
  rekeyIngredients,
  type DishForm,
  type EditorIngredient,
  type FoodUnit,
} from './dishModel.ts';
import { useDraftSync, useRestoredDraft } from '../drafts/useDraft.ts';
import styles from './DishEditorSheet.module.css';
import { IngredientSearchSheet } from './IngredientSearchSheet.tsx';

type Sub =
  | { kind: 'none' }
  | { kind: 'search' }
  | { kind: 'scan' }
  | { kind: 'product'; initial: Partial<FoodDraft> }
  | { kind: 'amount'; ingredient: EditorIngredient; isNew: boolean };

const ZERO_TARGETS = { kcal: 0, protein: 0, carbs: 0, sugar: 0 };
const ZERO = { kcal: 0, protein: 0, carbs: 0, fat: 0, sugar: 0 };

function amountText(i: EditorIngredient): string {
  const base = `${formatDecimal(i.amount)} ${unitLabel(i.unit, i.amount)}`;
  if (i.unit === 'g' || i.unit === 'ml' || i.unit === 'stueck') {
    return base;
  }
  try {
    const q = toQuantity(i.basis, i.unit, i.amount, i.packageAmount, i.pieceWeight);
    return `${base} · ${formatDecimal(q)} ${i.basis === 'per_100ml' ? 'ml' : 'g'}`;
  } catch {
    return base;
  }
}

/**
 * Screen 12 "Neues Gericht": name, ingredients (scan, search, reference values; default whole package),
 * live sum, portions (½ steps). Also edits a dish (D-046) and pre-fills "Nochmal kochen" (D-118).
 */
export function DishEditorSheet({
  open,
  dish,
  mode,
  onSaved,
  onDiscard,
  onClose,
}: {
  open: boolean;
  /** Existing dish (edit) or template (cook again). */
  dish?: Dish | undefined;
  mode: 'new' | 'edit' | 'again';
  onSaved: (dish: Dish) => void;
  onDiscard?: (() => void) | undefined;
  onClose: () => void;
}) {
  // Once something was eaten, the editor describes what is left (D-246, F3).
  const eaten = mode === 'edit' && dish !== undefined && dish.leftShare < 1 - 1e-6;
  const [startForm] = useState<Required<DishForm>>(() => ({
    name: dish?.name ?? '',
    split: dish?.split ?? 'portions',
    portions:
      dish === undefined
        ? 4
        : eaten
          ? (dish.portionsLeft ?? 1)
          : mode === 'edit'
            ? (dish.portionsTotal ?? 4)
            : Math.round((dish.portionsTotal ?? 4) * 2) / 2 || 4,
    // Cooking again means weighing again (F2); editing shows the saved weight or rest.
    weight:
      mode === 'edit' && dish !== undefined
        ? formatInt((eaten ? dish.weightLeftG : dish.weightG) ?? 0).replace(/^0$/, '')
        : '',
    ingredients: (dish?.ingredients ?? [])
      .map(ingredientFromDish)
      .filter((i): i is EditorIngredient => i !== null),
  }));
  // One draft per editor purpose (D-192): new dish, editing dish X, cooking dish X again.
  const draftKey = dish === undefined || mode === 'new' ? 'dish.new' : `dish.${mode}.${String(dish.id)}`;
  const restored = useRestoredDraft(draftKey, isDishForm);
  const [name, setName] = useState(restored?.name ?? startForm.name);
  const [split, setSplit] = useState<DishSplit>(restored?.split ?? startForm.split);
  const [portions, setPortions] = useState(restored?.portions ?? startForm.portions);
  const [weight, setWeight] = useState(restored?.weight ?? startForm.weight);
  const [ingredients, setIngredients] = useState<EditorIngredient[]>(() =>
    restored === null ? startForm.ingredients : rekeyIngredients(restored.ingredients),
  );
  const [sub, setSub] = useState<Sub>({ kind: 'none' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRestored, setShowRestored] = useState(restored !== null);
  // Swiping the sheet away asks first once something was changed (D-185). Keys are left out of the
  // comparison, since restored ingredients get new ones.
  const comparable = (form: DishForm) =>
    JSON.stringify({ ...form, ingredients: form.ingredients.map((i) => ({ ...i, key: '' })) });
  const current: Required<DishForm> = { name, split, portions, weight, ingredients };
  const dirty = comparable(current) !== comparable(startForm);
  const clearDraft = useDraftSync(draftKey, current, dirty);

  function discardDraft() {
    setName(startForm.name);
    setSplit(startForm.split);
    setPortions(startForm.portions);
    setWeight(startForm.weight);
    setIngredients(startForm.ingredients);
    setShowRestored(false);
  }

  function close() {
    clearDraft();
    onClose();
  }

  const totals = dishTotals(ingredients);
  const grams = parseGrams(weight);
  const input = split === 'weight' ? (grams ?? 0) : portions;
  const saved =
    mode === 'edit' && dish !== undefined
      ? {
          split: dish.split,
          whole: (dish.split === 'weight' ? dish.weightG : dish.portionsTotal) ?? 0,
          left: (dish.split === 'weight' ? dish.weightLeftG : dish.portionsLeft) ?? 0,
        }
      : undefined;
  const preview = splitPreview({ split, input, leftShare: eaten ? dish.leftShare : 1, saved });
  const rows = editorRows(totals, split, preview);
  const rawWeight = ingredientsWeight(ingredients.map(ingredientGrams));

  function addFood(food: Food) {
    setSub({ kind: 'amount', ingredient: ingredientFromFood(food), isNew: true });
  }

  function onBarcode(ean: string) {
    lookupBarcode(ean)
      .then(async (result) => {
        if (result === null) {
          // New foods from the meal prep editor are normal products, findable everywhere (D-193, was "Zutat", D-053).
          setSub({ kind: 'product', initial: { barcode: ean, type: 'product' } });
        } else if (result.source === 'library') {
          addFood(result.food);
        } else {
          addFood(await createFood(draftFromOff(result.product)));
        }
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Barcode konnte nicht geprüft werden.');
        setSub({ kind: 'none' });
      });
  }

  async function save() {
    if (name.trim() === '') {
      setError('Bitte gib dem Gericht einen Namen.');
      return;
    }
    if (ingredients.length === 0) {
      setError('Füge mindestens eine Zutat hinzu.');
      return;
    }
    if (split === 'weight' && grams === null) {
      setError(eaten ? 'Bitte wieg den Rest.' : 'Bitte wieg das fertige Gericht.');
      return;
    }
    setBusy(true);
    setError(null);
    const base = {
      name: name.trim(),
      ingredients: ingredients.map((i) => ({ foodId: i.foodId, amount: i.amount, unit: i.unit })),
    };
    const g = grams ?? 0;
    try {
      const result =
        mode === 'edit' && dish !== undefined
          ? await updateDish(
              dish.id,
              split === 'weight'
                ? { ...base, split, weightLeftG: g }
                : { ...base, split, portionsLeft: portions },
            )
          : await createDish({
              ...base,
              ...(split === 'weight' ? { split, weightG: g } : { split, portions }),
              basedOnDishId: mode === 'again' ? (dish?.id ?? null) : null,
            });
      clearDraft();
      onSaved(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.');
      setBusy(false);
    }
  }

  const title = mode === 'edit' ? 'Gericht bearbeiten' : 'Neues Gericht';
  const amountLabel =
    split === 'weight'
      ? grams === null
        ? null
        : `${formatInt(grams)} g`
      : `${formatDecimal(portions)} ${portions === 1 ? 'Portion' : 'Portionen'}`;
  const buttonLabel =
    (mode === 'edit' ? 'Speichern' : 'Zu den Gerichten') +
    (amountLabel === null ? '' : ` · ${amountLabel}${eaten ? ' übrig' : ''}`);
  const eatenText = !eaten
    ? null
    : dish.split === 'weight'
      ? `${formatInt((dish.weightG ?? 0) - (dish.weightLeftG ?? 0))} von ${formatInt(dish.weightG ?? 0)} g gegessen`
      : `${formatDecimal(Math.round(((dish.portionsTotal ?? 0) - (dish.portionsLeft ?? 0)) * 2) / 2)} von ${formatDecimal(Math.round((dish.portionsTotal ?? 0) * 2) / 2)} Portionen gegessen`;

  return (
    <>
      <Sheet
        open={open}
        title={title}
        subtitle={mode === 'again' ? 'Nochmal kochen · Werte anpassen' : undefined}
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

        <div className={styles['head']}>
          <span className={styles['label']}>Zutaten · {ingredients.length}</span>
          <span className={styles['headButtons']}>
            <button
              type="button"
              className={styles['small']}
              onClick={() => {
                setSub({ kind: 'scan' });
              }}
            >
              <ScanBarcode size={16} strokeWidth={2.2} aria-hidden="true" /> Scannen
            </button>
            <button
              type="button"
              className={styles['small']}
              onClick={() => {
                setSub({ kind: 'search' });
              }}
            >
              <Search size={16} strokeWidth={2.2} aria-hidden="true" /> Suchen
            </button>
          </span>
        </div>

        <ul className={styles['list']}>
          {ingredients.length === 0 && (
            <li className={styles['empty']}>
              Noch keine Zutaten. Suche sie in deiner Bibliothek oder scanne die Packung.
            </li>
          )}
          {ingredients.map((i) => {
            const n = ingredientNutrients(i);
            return (
              <li key={i.key}>
                <button
                  type="button"
                  className={styles['row']}
                  aria-label={`${i.name}, ${amountText(i)}. Menge ändern`}
                  onClick={() => {
                    setSub({ kind: 'amount', ingredient: i, isNew: false });
                  }}
                >
                  <span className={styles['rowTexts']}>
                    <span className={styles['rowName']}>{i.name}</span>
                    <span className={styles['rowMeta']}>
                      {amountText(i)}
                      {i.foodType === 'reference' ? ' · Richtwert' : ''}
                    </span>
                  </span>
                  <span className={styles['rowValues']}>
                    <span>{formatInt(n.kcal)} kcal</span>
                    <span className={styles['protein']}>{formatInt(n.protein)} g P</span>
                  </span>
                </button>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              className={styles['addRow']}
              onClick={() => {
                setSub({ kind: 'search' });
              }}
            >
              <Plus size={18} strokeWidth={2.2} aria-hidden="true" /> Zutat hinzufügen
            </button>
          </li>
        </ul>

        <section className={styles['split']} aria-label="Aufteilen">
          <span className={styles['label']}>Aufteilen</span>
          <div className={styles['splitCard']}>
            <div className={styles['segment']} role="group" aria-label="Aufteilen">
              <button
                type="button"
                aria-pressed={split === 'portions'}
                onClick={() => {
                  setSplit('portions');
                }}
              >
                Portionen
              </button>
              <button
                type="button"
                aria-pressed={split === 'weight'}
                onClick={() => {
                  setSplit('weight');
                }}
              >
                Nach Gewicht
              </button>
            </div>

            {split === 'weight' ? (
              <label className={styles['main']}>
                <span className={styles['mainTexts']}>
                  <strong>{eaten ? 'Rest wiegt' : 'Fertig gewogen'}</strong>
                  {eaten ? (
                    <span>{eatenText}</span>
                  ) : (
                    rawWeight !== null && <span>Zutaten: {formatInt(rawWeight)} g</span>
                  )}
                </span>
                <span className={styles['weightField']}>
                  <input
                    className={styles['weightInput']}
                    inputMode="numeric"
                    placeholder="–"
                    aria-label={eaten ? 'Rest in Gramm' : 'Fertiges Gericht in Gramm'}
                    value={weight}
                    onFocus={selectOnFocus}
                    onChange={(e) => {
                      setWeight(e.target.value.replace(/[^\d.]/g, '').slice(0, 6));
                    }}
                  />
                  <span>g</span>
                </span>
              </label>
            ) : (
              <div className={styles['main']}>
                <span className={styles['mainTexts']}>
                  <strong>{eaten ? 'Übrig' : 'Portionen'}</strong>
                  <span>{eatenText ?? 'in Schritten von 0,5'}</span>
                </span>
                <span className={styles['stepper']}>
                  <button
                    type="button"
                    className={styles['step']}
                    aria-label="Weniger Portionen"
                    disabled={portions <= 0.5}
                    onClick={() => {
                      setPortions((p) => Math.max(0.5, p - 0.5));
                    }}
                  >
                    <Minus size={16} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                  <span className={styles['count']} aria-live="polite">
                    {formatDecimal(portions)}
                  </span>
                  <button
                    type="button"
                    className={styles['step']}
                    aria-label="Mehr Portionen"
                    disabled={portions >= 50}
                    onClick={() => {
                      setPortions((p) => Math.min(50, p + 0.5));
                    }}
                  >
                    <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                </span>
              </div>
            )}

            <ValueRow title={eaten ? 'Rest' : 'Gesamt'} values={rows.amount} empty={input <= 0} />
            <ValueRow
              title={split === 'weight' ? 'pro 100 g' : 'pro Portion'}
              values={rows.unit}
              empty={input <= 0}
            />
          </div>
        </section>

        {error !== null && (
          <p className={styles['error']} role="alert">
            {error}
          </p>
        )}
        <Button size="large" block busy={busy} onClick={() => void save()}>
          {buttonLabel}
        </Button>
        {mode === 'edit' && onDiscard !== undefined && dish?.status === 'active' && (
          <button type="button" className={styles['link']} onClick={onDiscard}>
            Rest entsorgen
          </button>
        )}
        {(split === 'weight' || eaten) && (
          <div className={styles['notes']}>
            {split === 'weight' && !eaten && (
              <p>
                <b>Fertig gewogen:</b> das Gericht nach dem Kochen, ohne Topf. Beim Kochen ändert sich das
                Gewicht – Nudeln nehmen Wasser auf, Fleisch verliert welches.
              </p>
            )}
            {eaten && (
              <p>
                <b>Rest:</b> Ist weniger übrig als berechnet, zählt der Unterschied als weg (z. B.
                verschenkt); die Werte {split === 'weight' ? 'pro 100 g' : 'pro Portion'} bleiben. Ist mehr
                übrig oder wechselst du die Art, wird der Rest neu verteilt. Schon eingetragene Einträge
                bleiben, wie sie sind.
              </p>
            )}
          </div>
        )}
      </Sheet>

      {sub.kind === 'search' && (
        <IngredientSearchSheet
          open
          dishName={name}
          onClose={() => {
            setSub({ kind: 'none' });
          }}
          onPickFood={addFood}
          onPickReference={(reference) => {
            adoptReference(reference.id)
              .then(addFood)
              .catch((e: unknown) => {
                setError(e instanceof Error ? e.message : 'Richtwert konnte nicht geladen werden.');
                setSub({ kind: 'none' });
              });
          }}
          onPickOnline={(product) => {
            createFood(draftFromOff(product))
              .then(addFood)
              .catch((e: unknown) => {
                setError(e instanceof Error ? e.message : 'Produkt konnte nicht gespeichert werden.');
                setSub({ kind: 'none' });
              });
          }}
          onScan={() => {
            setSub({ kind: 'scan' });
          }}
          onCreate={(query) => {
            setSub({
              kind: 'product',
              initial: { type: 'product', ...(query === '' ? {} : { name: query }) },
            });
          }}
        />
      )}

      {sub.kind === 'scan' && (
        <ScannerSheet
          open
          onDetected={onBarcode}
          onClose={() => {
            setSub({ kind: 'none' });
          }}
        />
      )}

      {sub.kind === 'product' && (
        <ProductSheet
          open
          initial={sub.initial}
          submitLabel="Speichern & Menge wählen"
          onClose={() => {
            setSub({ kind: 'none' });
          }}
          onSubmit={async (draft) => {
            addFood(await createFood({ ...draft, type: sub.initial.type ?? draft.type }));
          }}
        />
      )}

      {sub.kind === 'amount' && (
        <QuantitySheet
          open
          mode="ingredient"
          food={{
            name: sub.ingredient.name,
            subtitle: `Zutat für ${name === '' ? 'dein Gericht' : name} · ${basisLabel(sub.ingredient.basis)}`,
            basis: sub.ingredient.basis,
            packageAmount: sub.ingredient.packageAmount,
            pieceWeight: sub.ingredient.pieceWeight,
            units: allowedUnits(
              sub.ingredient.basis,
              sub.ingredient.packageAmount,
              sub.ingredient.pieceWeight,
            ),
            nutrientsFor: (amount, unit) =>
              unit === 'portion' ? null : ingredientNutrients({ ...sub.ingredient, amount, unit }),
          }}
          initial={{ amount: sub.ingredient.amount, unit: sub.ingredient.unit, timeMin: 0 }}
          targets={ZERO_TARGETS}
          eatenBefore={ZERO}
          onClose={() => {
            setSub({ kind: 'none' });
          }}
          {...(sub.isNew
            ? {}
            : {
                onDelete: () => {
                  setIngredients((list) => list.filter((x) => x.key !== sub.ingredient.key));
                  setSub({ kind: 'none' });
                },
              })}
          onSubmit={({ amount, unit }) => {
            if (unit === 'portion') {
              return Promise.resolve();
            }
            const updated: EditorIngredient = { ...sub.ingredient, amount, unit: unit satisfies FoodUnit };
            setIngredients((list) =>
              sub.isNew ? [...list, updated] : list.map((x) => (x.key === updated.key ? updated : x)),
            );
            setSub({ kind: 'none' });
            return Promise.resolve();
          }}
        />
      )}
    </>
  );
}

function parseGrams(text: string): number | null {
  const value = Number(text.replace(/\./g, ''));
  return text !== '' && Number.isFinite(value) && value >= 1 && value <= MAX_DISH_WEIGHT_G ? value : null;
}

/** One of the two value rows (variant B, D-246): title, then kcal, protein, carbs, fat side by side. */
function ValueRow({ title, values, empty }: { title: string; values: Macros; empty: boolean }) {
  const show = (v: number, unit = ' g') => (empty ? '–' : `${formatInt(v)}${unit}`);
  return (
    <div className={styles['valueRow']}>
      <span className={styles['valueTitle']}>{title}</span>
      <div className={styles['values']}>
        <span>
          <strong>{show(values.kcal, '')}</strong>kcal
        </span>
        <span className={styles['p']}>
          <strong>{show(values.protein)}</strong>Protein
        </span>
        <span>
          <strong>{show(values.carbs)}</strong>KH
        </span>
        <span>
          <strong>{show(values.fat)}</strong>Fett
        </span>
      </div>
    </div>
  );
}
