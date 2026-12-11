import { Camera, ChefHat, Plus, ScanBarcode, Search } from 'lucide-react';
import type { Dish } from '../../api/dishes.ts';
import { useEffect, useState } from 'react';
import type { Shake } from '../../api/entries.ts';
import {
  fetchFrequentFoods,
  searchFoods,
  searchOnline,
  searchReferences,
  type Food,
  type OffProduct,
  type ReferenceFood,
} from '../../api/foods.ts';
import { Button } from '../../components/Button/Button.tsx';
import { Sheet } from '../../components/Sheet/Sheet.tsx';
import { Bone, Loading, SkeletonRows } from '../../components/Skeleton/Skeleton.tsx';
import { formatDecimal, formatInt } from '../../domain/format.ts';
import { unitValues } from '../dishes/dishModel.ts';
import { FoodList, OnlineList, ReferenceList } from './FoodLists.tsx';
import styles from './AddSheet.module.css';

const ONLINE_MIN_CHARS = 3;

type ResultTab = 'library' | 'online' | 'references';
const TAB_LABELS: Record<ResultTab, string> = {
  library: 'Bibliothek',
  online: 'Online',
  references: 'Richtwerte',
};

interface AddSheetProps {
  open: boolean;
  shakes: Shake[];
  onPickFood: (food: Food) => void;
  onPickOnline: (product: OffProduct) => void;
  /** A shared reference value not in the library yet (D-170). */
  onPickReference: (reference: ReferenceFood) => void;
  onShake: (shake: Shake) => void;
  onScan: () => void;
  /**
   * Photo + AI (D-197); the camera button only shows when this is set (switched on, own account).
   * With `hint` the AI sheet starts with that description (no hits, D-207).
   */
  onAi?: ((hint?: string) => void) | undefined;
  onCreate: (name: string) => void;
  onClose: () => void;
  error?: string | null;
  dishes?: Dish[];
  onPickDish?: (dish: Dish) => void;
  onCook?: () => void;
  /** Logging on a past day: "Für Montag, 19.10." under the title (D-177). */
  subtitle?: string | undefined;
  /** Shakes and dishes are still loading (placeholders until everything is there, D-157). */
  loading?: boolean;
}

const LIQUID_SHORT: Record<Shake['liquid'], string> = {
  milk_low: '1,5 %',
  milk_high: '3,5 %',
  water: 'Wasser',
};

/** Screens 04 + 05: quick add (shakes, frequent at this time) and search (library, online, reference values). */
export function AddSheet({
  open,
  shakes,
  onPickFood,
  onPickOnline,
  onPickReference,
  onShake,
  onScan,
  onAi,
  onCreate,
  onClose,
  error = null,
  dishes = [],
  onPickDish,
  onCook,
  loading = false,
  subtitle,
}: AddSheetProps) {
  const [query, setQuery] = useState('');
  const [frequent, setFrequent] = useState<Food[] | null>(null);
  const [library, setLibrary] = useState<Food[] | null>(null);
  const [shared, setShared] = useState<ReferenceFood[] | null>(null);
  const [online, setOnline] = useState<OffProduct[] | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  // null = follow the first tab with hits; set once the user picks a tab (reset with the query, D-166).
  const [pickedTab, setPickedTab] = useState<ResultTab | null>(null);
  const trimmed = query.trim();

  useEffect(() => {
    let cancelled = false;
    fetchFrequentFoods()
      .then((foods) => {
        if (!cancelled) {
          setFrequent(foods);
        }
      })
      .catch(() => {
        // Optional section; the search still works.
        if (!cancelled) {
          setFrequent([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Library search (debounced).
  useEffect(() => {
    if (trimmed === '') {
      return;
    }
    let cancelled = false;
    const id = window.setTimeout(() => {
      searchFoods({ q: trimmed })
        .then((foods) => {
          if (!cancelled) {
            setLibrary(foods);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setLibrary([]);
          }
        });
      searchReferences(trimmed)
        .then((references) => {
          if (!cancelled) {
            setShared(references);
          }
        })
        .catch(() => {
          // Optional: own reference values still show.
          if (!cancelled) {
            setShared([]);
          }
        });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [trimmed]);

  // Online search (Open Food Facts via the API, debounced, at least 3 characters).
  useEffect(() => {
    if (trimmed.length < ONLINE_MIN_CHARS) {
      return;
    }
    let cancelled = false;
    const id = window.setTimeout(() => {
      searchOnline(trimmed)
        .then((products) => {
          if (!cancelled) {
            setOnline(products);
            setOnlineError(null);
          }
        })
        .catch((e: unknown) => {
          if (!cancelled) {
            setOnline([]);
            setOnlineError(e instanceof Error ? e.message : 'Online-Suche nicht möglich.');
          }
        });
    }, 600);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
    };
  }, [trimmed]);

  const own = library?.filter((f) => f.type !== 'reference') ?? null;
  const references = library?.filter((f) => f.type === 'reference') ?? null;
  const referenceCount = references === null || shared === null ? null : references.length + shared.length;
  const onlineEnabled = trimmed.length >= ONLINE_MIN_CHARS;
  const counts: Record<ResultTab, number | null> = {
    library: own?.length ?? null,
    online: onlineEnabled ? (online?.length ?? (onlineError === null ? null : 0)) : 0,
    references: referenceCount,
  };
  const autoTab = (Object.keys(TAB_LABELS) as ResultTab[]).find((t) => (counts[t] ?? 0) > 0) ?? 'library';
  const tab = pickedTab ?? autoTab;
  // Nothing anywhere (all tabs searched, no error): one card with two ways out instead of three empty tabs (D-207).
  const noHits =
    onlineEnabled &&
    onlineError === null &&
    counts.library === 0 &&
    counts.online === 0 &&
    counts.references === 0;

  const sheetHeader = (
    <div className={styles['searchRow']}>
      <label className={styles['search']}>
        <Search size={18} strokeWidth={2.2} aria-hidden="true" />
        <input
          type="search"
          placeholder="Suchen …"
          aria-label="Lebensmittel suchen"
          autoComplete="off"
          maxLength={60}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (e.target.value.trim() === '') {
              setLibrary(null);
              setShared(null);
              setOnline(null);
              setPickedTab(null);
            }
          }}
        />
      </label>
      <button type="button" className={styles['scan']} aria-label="Barcode scannen" onClick={onScan}>
        <ScanBarcode size={22} strokeWidth={2.2} aria-hidden="true" />
      </button>
      {onAi !== undefined && (
        <button
          type="button"
          className={styles['ai']}
          aria-label="Mit Foto und KI erfassen"
          onClick={() => {
            onAi();
          }}
        >
          <Camera size={22} strokeWidth={2.2} aria-hidden="true" />
          <span className={styles['aiBadge']} aria-hidden="true">
            KI
          </span>
        </button>
      )}
    </div>
  );
  const tabs = trimmed !== '' && (
    <div className={styles['tabs']} role="group" aria-label="Treffer">
      {(Object.keys(TAB_LABELS) as ResultTab[]).map((t) => (
        <button
          key={t}
          type="button"
          aria-pressed={tab === t}
          onClick={() => {
            setPickedTab(t);
          }}
        >
          {TAB_LABELS[t]}{' '}
          <span className={styles['count']}>{counts[t] === null ? '…' : String(counts[t])}</span>
        </button>
      ))}
    </div>
  );
  const sheetFooter = (
    <div className={styles['footer']}>
      <Button variant="tonal" onClick={onCook}>
        <ChefHat size={18} strokeWidth={2.2} aria-hidden="true" /> Gericht zubereiten
      </Button>
      <Button
        variant="tonal"
        onClick={() => {
          onCreate(trimmed);
        }}
      >
        <Plus size={18} strokeWidth={2.2} aria-hidden="true" /> Produkt anlegen
      </Button>
    </div>
  );

  return (
    <Sheet
      open={open}
      title="Hinzufügen"
      subtitle={subtitle}
      onClose={onClose}
      tone="bg"
      header={
        <>
          {sheetHeader}
          {tabs}
        </>
      }
      footer={sheetFooter}
    >
      {error !== null && (
        <p className={styles['error']} role="alert">
          {error}
        </p>
      )}

      {trimmed === '' && (loading || frequent === null) ? (
        <Loading className={styles['section']}>
          <Bone width={110} height={12} />
          <SkeletonRows count={4} />
        </Loading>
      ) : trimmed === '' ? (
        <QuickAdd
          dishes={dishes}
          shakes={shakes}
          frequent={frequent ?? []}
          onPickDish={onPickDish}
          onShake={onShake}
          onPickFood={onPickFood}
        />
      ) : (
        <>
          {noHits && <NoHits query={trimmed} onAi={onAi} onCreate={onCreate} />}
          {!noHits && tab === 'library' && (
            <section className={styles['section']} aria-label="Deine Bibliothek">
              {own === null ? (
                <Loading>
                  <SkeletonRows count={3} />
                </Loading>
              ) : own.length === 0 ? (
                <p className={styles['empty']}>Noch nichts mit „{trimmed}“ gespeichert.</p>
              ) : (
                <FoodList foods={own} onPick={onPickFood} />
              )}
            </section>
          )}
          {!noHits && tab === 'online' && (
            <section className={styles['section']} aria-label="Online-Treffer">
              <h3 className={styles['sectionTitle']}>
                <small>Daten: Open Food Facts</small>
              </h3>
              {!onlineEnabled && <p className={styles['empty']}>Ab {ONLINE_MIN_CHARS} Zeichen.</p>}
              {onlineEnabled && onlineError !== null && <p className={styles['empty']}>{onlineError}</p>}
              {onlineEnabled && online === null && onlineError === null && (
                <Loading>
                  <SkeletonRows count={2} />
                </Loading>
              )}
              {onlineEnabled && online !== null && online.length === 0 && onlineError === null && (
                <p className={styles['empty']}>Keine Online-Treffer.</p>
              )}
              {onlineEnabled && online !== null && <OnlineList products={online} onPick={onPickOnline} />}
            </section>
          )}
          {!noHits && tab === 'references' && (
            <section className={styles['section']} aria-label="Richtwerte">
              {references === null || shared === null ? (
                <Loading>
                  <SkeletonRows count={2} />
                </Loading>
              ) : references.length + shared.length === 0 ? (
                <p className={styles['empty']}>Keine Richtwerte mit „{trimmed}“.</p>
              ) : (
                <>
                  <FoodList foods={references} onPick={onPickFood} />
                  <ReferenceList references={shared} onPick={onPickReference} />
                  {shared.length > 0 && (
                    <p className={styles['source']}>Quelle: BLS 4.0 (Max Rubner-Institut, CC BY 4.0)</p>
                  )}
                </>
              )}
            </section>
          )}
        </>
      )}
    </Sheet>
  );
}

/** Without a query: dishes with portions left, shakes and what you often eat at this time (screen 04). */
function QuickAdd({
  dishes,
  shakes,
  frequent,
  onPickDish,
  onShake,
  onPickFood,
}: {
  dishes: Dish[];
  shakes: Shake[];
  frequent: Food[];
  onPickDish: ((dish: Dish) => void) | undefined;
  onShake: (shake: Shake) => void;
  onPickFood: (food: Food) => void;
}) {
  return (
    <>
      {dishes.length > 0 && (
        <section className={styles['section']} aria-label="Gerichte">
          <h3 className={styles['sectionTitle']}>Gerichte</h3>
          <div className={styles['dishes']}>
            {dishes.map((dish) => {
              const unit = unitValues(dish);
              return (
                <button
                  key={dish.id}
                  type="button"
                  className={styles['dish']}
                  onClick={() => onPickDish?.(dish)}
                >
                  <span className={styles['itemName']}>{dish.name}</span>
                  <span className={styles['itemMeta']}>
                    {formatInt(unit.kcal)} kcal ·{' '}
                    <span className={styles['protein']}>{formatInt(unit.protein)} g P</span>
                    {dish.split === 'weight' ? ' je 100 g' : ''}
                  </span>
                  <span className={styles['left']}>
                    {dish.split === 'weight'
                      ? `${formatInt(dish.weightLeftG ?? 0)} g übrig`
                      : `${formatDecimal(dish.portionsLeft ?? 0)} übrig`}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}
      {shakes.length > 0 && (
        <section className={styles['section']} aria-label="Shakes">
          <h3 className={styles['sectionTitle']}>Shakes</h3>
          <div className={styles['shakes']}>
            {shakes.map((shake) => (
              <button
                key={shake.id}
                type="button"
                className={styles['shake']}
                aria-label={`${shake.name} eintragen: ${formatInt(shake.nutrients.kcal)} kcal, ${formatInt(shake.nutrients.protein)} g Protein`}
                onClick={() => {
                  onShake(shake);
                }}
              >
                <strong>
                  {shake.size === 'big' ? 'Groß' : 'Klein'} · {LIQUID_SHORT[shake.liquid]}
                </strong>
                <span>
                  {formatInt(shake.nutrients.kcal)} · {formatInt(shake.nutrients.protein)} g P
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
      {frequent.length > 0 && (
        <section className={styles['section']} aria-label="Häufig um diese Zeit">
          <h3 className={styles['sectionTitle']}>Häufig um diese Zeit</h3>
          <FoodList foods={frequent} onPick={onPickFood} showAmount />
        </section>
      )}
    </>
  );
}

/** Nothing anywhere (all tabs searched, no error): one card with two ways out instead of three empty tabs (D-207). */
function NoHits({
  query,
  onAi,
  onCreate,
}: {
  query: string;
  onAi: ((hint?: string) => void) | undefined;
  onCreate: (name: string) => void;
}) {
  return (
    <div className={styles['noHits']} role="status">
      <span className={styles['noHitsIcon']} aria-hidden="true">
        <Search size={20} strokeWidth={2.2} />
      </span>
      <h3 className={styles['noHitsTitle']}>Nichts zu „{query}“.</h3>
      <p className={styles['noHitsText']}>
        Weder in deiner Bibliothek noch online. Versuch es mit weniger Wörtern, oder leg es selbst an.
      </p>
      <div className={styles['noHitsActions']}>
        {onAi !== undefined && (
          <Button
            block
            onClick={() => {
              onAi(query);
            }}
          >
            <Camera size={18} strokeWidth={2.2} aria-hidden="true" /> Mit KI schätzen
          </Button>
        )}
        <Button
          block
          variant={onAi === undefined ? 'primary' : 'tonal'}
          onClick={() => {
            onCreate(query);
          }}
        >
          <Plus size={18} strokeWidth={2.2} aria-hidden="true" /> Produkt anlegen
        </Button>
      </div>
    </div>
  );
}
