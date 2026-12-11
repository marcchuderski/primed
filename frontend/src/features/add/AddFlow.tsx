import { useCallback, useEffect, useState } from 'react';
import type { AiStatus, Day } from '../../api/days.ts';
import type { Checkpoint } from '../../domain/checkpoint.ts';
import { AiPhotoSheet } from '../ai/AiPhotoSheet.tsx';
import { createEntry, createShakeEntry, fetchShakes, type Entry, type Shake } from '../../api/entries.ts';
import { fetchDishes, logDishEntry, type Dish } from '../../api/dishes.ts';
import {
  adoptReference,
  createFood,
  draftFromOff,
  lookupBarcode,
  type Food,
  type FoodDraft,
  type OffProduct,
} from '../../api/foods.ts';
import { categoryLabel, displayName } from '../../domain/categories.ts';
import { defaultAmount, nutrientsFor } from '../../domain/foodAmounts.ts';
import { berlinWallMinute, formatClock, MINUTES_PER_DAY, roundUpToQuarterHour } from '../../domain/time.ts';
import type { Macros } from '../../domain/types.ts';
import { allowedUnits, basisLabel } from '../../domain/units.ts';
import { cookedText, leftText } from '../dishes/dishModel.ts';
import { defaultGrams } from '../../domain/dishSplit.ts';
import { DishEditorSheet } from '../dishes/DishEditorSheet.tsx';
import { QuantitySheet, type QuantityFood } from '../entries/QuantitySheet.tsx';
import { ProductSheet } from '../foods/ProductSheet.tsx';
import { AddSheet } from './AddSheet.tsx';
import { ScannerSheet } from './ScannerSheet.tsx';

type View =
  | { kind: 'search' }
  | { kind: 'scan' }
  | { kind: 'quantity'; item: { source: 'library'; food: Food } | { source: 'off'; product: OffProduct } }
  | { kind: 'product'; initial: Partial<FoodDraft>; notice: string | null }
  | { kind: 'dish'; dish: Dish }
  | { kind: 'cook' }
  /** `hint`: search text handed over from "Mit KI schätzen" when nothing was found (D-207). */
  | { kind: 'ai'; hint?: string };

function nowMinute(): number {
  return roundUpToQuarterHour(berlinWallMinute(new Date())) % MINUTES_PER_DAY;
}

function quantityFood(
  item: { source: 'library'; food: Food } | { source: 'off'; product: OffProduct },
): QuantityFood {
  const f = item.source === 'library' ? item.food : item.product;
  const isNew = item.source === 'off';
  return {
    name: item.source === 'off' ? displayName(item.product.name, item.product.brand) : f.name,
    subtitle: `${categoryLabel(f.category)} · ${isNew ? 'Neu · wird gespeichert' : basisLabel(f.basis)}`,
    basis: f.basis,
    packageAmount: f.packageAmount,
    pieceWeight: item.source === 'library' ? item.food.pieceWeight : null,
    units: allowedUnits(f.basis, f.packageAmount, item.source === 'library' ? item.food.pieceWeight : null),
    nutrientsFor: (amount, unit) => nutrientsFor(f, amount, unit),
  };
}

/**
 * The "+" flow (BRIEFING §7): search/quick add → amount; scan → amount or "Produkt anlegen".
 * Online products are saved to the library when they are logged for the first time (BRIEFING §6).
 */
export function AddFlow({
  day,
  eatenBefore,
  checkpoint = null,
  ai = null,
  onClose,
  onAdded,
  pastDay,
}: {
  day: Day;
  eatenBefore: Macros;
  /** Pre-workout target of today, shown in "Danach offen" (D-188). */
  checkpoint?: Checkpoint | null;
  /** Photo + AI status (D-197); the camera button shows only when switched on. */
  ai?: AiStatus | null;
  onClose: () => void;
  onAdded: (entry: Entry) => void;
  /** Logging on a past day (D-177): preset time and the day's labels; today uses "now". */
  pastDay?: { defaultTime: number; short: string; long: string } | undefined;
}) {
  const forDay = pastDay === undefined ? undefined : { short: pastDay.short, long: pastDay.long };
  const startTime = () => pastDay?.defaultTime ?? nowMinute();
  const [view, setView] = useState<View>({ kind: 'search' });
  const [aiRemaining, setAiRemaining] = useState(ai?.remainingToday ?? 0);
  const [shakes, setShakes] = useState<Shake[]>([]);
  const [dishes, setDishes] = useState<Dish[]>([]);
  // The quick view fills in one go once shakes and dishes are settled (D-157), instead of section by section.
  const [quickReady, setQuickReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const shakesLoaded = fetchShakes()
      .then((list) => {
        if (!cancelled) {
          setShakes(list);
        }
      })
      .catch(() => {
        // Shakes are optional (e.g. protein powder deleted).
      });
    const dishesLoaded = fetchDishes('active')
      .then((list) => {
        if (!cancelled) {
          setDishes(list);
        }
      })
      .catch(() => {
        // Optional section.
      });
    void Promise.all([shakesLoaded, dishesLoaded]).then(() => {
      if (!cancelled) {
        setQuickReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const onDetected = useCallback((ean: string) => {
    lookupBarcode(ean)
      .then((result) => {
        if (result === null) {
          setView({
            kind: 'product',
            initial: { barcode: ean },
            notice: 'Dieses Produkt kennen wir noch nicht. Leg es einmal an, danach findest du es per Scan.',
          });
        } else if (result.source === 'library') {
          setView({ kind: 'quantity', item: { source: 'library', food: result.food } });
        } else {
          setView({ kind: 'quantity', item: { source: 'off', product: result.product } });
        }
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Barcode konnte nicht geprüft werden.');
        setView({ kind: 'search' });
      });
  }, []);

  async function logShake(shake: Shake) {
    try {
      onAdded(await createShakeEntry({ date: day.date, timeMin: startTime(), shake: shake.id }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Shake konnte nicht eingetragen werden.');
    }
  }

  return (
    <>
      {view.kind === 'search' && (
        <AddSheet
          open
          shakes={shakes}
          dishes={dishes}
          loading={!quickReady}
          subtitle={forDay === undefined ? undefined : `Für ${forDay.long}`}
          onPickDish={(dish) => {
            setView({ kind: 'dish', dish });
          }}
          onCook={() => {
            setView({ kind: 'cook' });
          }}
          error={error}
          onClose={onClose}
          onPickFood={(food) => {
            setView({ kind: 'quantity', item: { source: 'library', food } });
          }}
          onPickOnline={(product) => {
            setView({ kind: 'quantity', item: { source: 'off', product } });
          }}
          onPickReference={(reference) => {
            setError(null);
            adoptReference(reference.id)
              .then((food) => {
                setView({ kind: 'quantity', item: { source: 'library', food } });
              })
              .catch((e: unknown) => {
                setError(e instanceof Error ? e.message : 'Richtwert konnte nicht geladen werden.');
              });
          }}
          onShake={(shake) => void logShake(shake)}
          onScan={() => {
            setView({ kind: 'scan' });
          }}
          onAi={
            ai?.enabled === true
              ? (hint?: string) => {
                  setView(hint === undefined ? { kind: 'ai' } : { kind: 'ai', hint });
                }
              : undefined
          }
          onCreate={(name) => {
            setView({ kind: 'product', initial: name === '' ? {} : { name }, notice: null });
          }}
        />
      )}

      {view.kind === 'ai' && ai !== null && (
        <AiPhotoSheet
          open
          initialHint={view.hint}
          remainingToday={aiRemaining}
          dailyLimit={ai.dailyLimit}
          addLabel={
            forDay === undefined ? formatClock(startTime()) : `${forDay.short} · ${formatClock(startTime())}`
          }
          targets={day.targets}
          eatenBefore={eatenBefore}
          onClose={() => {
            setView({ kind: 'search' });
          }}
          onRemaining={setAiRemaining}
          onAddNow={async (draft, amount) => {
            const food = await createFood(draft);
            onAdded(
              await createEntry({
                date: day.date,
                timeMin: startTime(),
                foodId: food.id,
                amount,
                unit: food.basis === 'per_100ml' ? 'ml' : 'g',
              }),
            );
          }}
          onEdit={(draft) => {
            setView({ kind: 'product', initial: draft, notice: null });
          }}
          onSaveLabel={async (draft) => {
            const food = await createFood(draft);
            setView({ kind: 'quantity', item: { source: 'library', food } });
          }}
          onUseOff={(product) => {
            setView({ kind: 'quantity', item: { source: 'off', product } });
          }}
        />
      )}

      {view.kind === 'scan' && (
        <ScannerSheet
          open
          onDetected={onDetected}
          onClose={() => {
            setView({ kind: 'search' });
          }}
        />
      )}

      {view.kind === 'product' && (
        <ProductSheet
          open
          initial={view.initial}
          submitLabel="Speichern & Menge wählen"
          onClose={() => {
            setView({ kind: 'search' });
          }}
          onSubmit={async (draft) => {
            const food = await createFood(draft);
            setView({ kind: 'quantity', item: { source: 'library', food } });
          }}
        />
      )}

      {view.kind === 'cook' && (
        <DishEditorSheet
          open
          mode="new"
          onClose={() => {
            setView({ kind: 'search' });
          }}
          onSaved={(dish) => {
            setDishes((list) => [dish, ...list]);
            setView({ kind: 'dish', dish });
          }}
        />
      )}

      {view.kind === 'dish' && (
        <QuantitySheet
          open
          mode="add"
          food={dishQuantityFood(view.dish)}
          initial={{
            amount:
              view.dish.split === 'weight'
                ? defaultGrams(view.dish.lastGrams, view.dish.weightLeftG ?? 0)
                : Math.min(1, view.dish.portionsLeft ?? 0),
            unit: view.dish.split === 'weight' ? 'g' : 'portion',
            timeMin: startTime(),
          }}
          forDay={forDay}
          targets={day.targets}
          eatenBefore={eatenBefore}
          checkpoint={checkpoint}
          onClose={() => {
            setView({ kind: 'search' });
          }}
          onSubmit={async ({ amount, timeMin }) => {
            onAdded(
              await logDishEntry({
                date: day.date,
                timeMin,
                dishId: view.dish.id,
                amount,
                unit: view.dish.split === 'weight' ? 'g' : 'portion',
              }),
            );
          }}
        />
      )}

      {view.kind === 'quantity' && (
        <QuantitySheet
          open
          mode="add"
          food={quantityFood(view.item)}
          initial={{
            ...defaultAmount(view.item.source === 'library' ? view.item.food : view.item.product),
            timeMin: startTime(),
          }}
          forDay={forDay}
          targets={day.targets}
          eatenBefore={eatenBefore}
          checkpoint={checkpoint}
          onClose={() => {
            setView({ kind: 'search' });
          }}
          onSubmit={async ({ amount, unit, timeMin }) => {
            const item = view.item;
            const food = item.source === 'library' ? item.food : await createFood(draftFromOff(item.product));
            const entry = await createEntry({
              date: day.date,
              timeMin,
              foodId: food.id,
              amount,
              unit,
            });
            onAdded(entry);
          }}
        />
      )}
    </>
  );
}

/** The quantity sheet for a dish: portions as before, or grams up to the rest (D-246). */
function dishQuantityFood(dish: Dish): QuantityFood {
  const byWeight = dish.split === 'weight';
  return {
    name: dish.name,
    subtitle: `${cookedText(dish)} · ${leftText(dish)} übrig`,
    basis: byWeight ? 'per_100g' : 'per_unit',
    packageAmount: null,
    units: [byWeight ? 'g' : 'portion'],
    switcher: [byWeight ? 'g' : 'portion'],
    rest: byWeight ? { leftG: dish.weightLeftG ?? 0, totalG: dish.weightG ?? 0 } : undefined,
    nutrientsFor: (amount) => {
      // Exact values per portion / 100 g from the server; the totals shown in the list are rounded.
      const unit = byWeight ? dish.per100g : dish.perPortion;
      if (unit === null) {
        return null;
      }
      const f = byWeight ? amount / 100 : amount;
      const r = (v: number) => Math.round(v * f * 10) / 10;
      return {
        kcal: r(unit.kcal),
        protein: r(unit.protein),
        carbs: r(unit.carbs),
        sugar: r(unit.sugar),
        fat: r(unit.fat),
      };
    },
  };
}
