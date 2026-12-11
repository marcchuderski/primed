import { ChevronRight, ChefHat, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { discardDish, fetchDish, fetchDishes, type Dish } from '../../api/dishes.ts';
import { Button } from '../../components/Button/Button.tsx';
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog.tsx';
import { Sheet } from '../../components/Sheet/Sheet.tsx';
import { Bone, Loading, SkeletonRows } from '../../components/Skeleton/Skeleton.tsx';
import { formatDecimal, formatInt } from '../../domain/format.ts';
import { cookedText, leftText, unitText, unitValues } from './dishModel.ts';
import { DishEditorSheet } from './DishEditorSheet.tsx';
import styles from './DishesView.module.css';
import searchStyles from '../add/AddSheet.module.css';
import { LoadError } from '../../components/LoadError/LoadError.tsx';

function PortionDots({ dish }: { dish: Dish }) {
  const count = Math.ceil(dish.portionsTotal ?? 0);
  return (
    <span className={styles['dots']} aria-hidden="true">
      {Array.from({ length: Math.min(count, 12) }, (_, i) => {
        const left = (dish.portionsLeft ?? 0) - i;
        const cls = left >= 1 ? '' : left >= 0.5 ? styles['half'] : styles['empty'];
        return <span key={i} className={`${styles['dot'] ?? ''} ${cls ?? ''}`} />;
      })}
    </span>
  );
}

/** Dishes by weight: a bar for the rest instead of portion squares (D-246). */
function RestBar({ dish }: { dish: Dish }) {
  return (
    <span className={styles['bar']} aria-hidden="true">
      <span style={{ width: `${String(Math.round(Math.min(1, Math.max(0, dish.leftShare)) * 100))}%` }} />
    </span>
  );
}

type Editor = { mode: 'new' } | { mode: 'edit' | 'again'; dish: Dish };

/** Screen 10: dishes with portions left, "Neues Gericht kochen", archive with "Nochmal kochen" (D-118). */
export function DishesView() {
  const [dishes, setDishes] = useState<Dish[] | null>(null);
  const [archive, setArchive] = useState<Dish[] | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [editor, setEditor] = useState<Editor | null>(null);
  const [discarding, setDiscarding] = useState<Dish | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchDishes('active'), fetchDishes('archived')])
      .then(([active, archived]) => {
        if (!cancelled) {
          setDishes(active);
          setArchive(archived);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Gerichte konnten nicht geladen werden.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  function open(mode: 'edit' | 'again', id: number) {
    fetchDish(id)
      .then((dish) => {
        setArchiveOpen(false);
        setEditor({ mode, dish });
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Gericht konnte nicht geladen werden.');
      });
  }

  // Archive search (17.1): the API returns the whole archive, so the list is filtered here by name.
  const needle = query.trim().toLocaleLowerCase('de');
  const hits = (archive ?? []).filter((d) => d.name.toLocaleLowerCase('de').includes(needle));

  return (
    <>
      <button
        type="button"
        className={styles['newButton']}
        onClick={() => {
          setEditor({ mode: 'new' });
        }}
      >
        <ChefHat size={18} strokeWidth={2.2} aria-hidden="true" /> Neues Gericht kochen
      </button>

      {error !== null &&
        (dishes === null ? (
          <LoadError
            title="Deine Gerichte lassen sich gerade nicht laden."
            message={error}
            onRetry={() => {
              setError(null);
              setReload((r) => r + 1);
            }}
          />
        ) : (
          <p role="alert">{error}</p>
        ))}
      {dishes === null && error === null && (
        <Loading className={styles['cards']}>
          <Bone height={112} radius="card" />
          <Bone height={112} radius="card" />
        </Loading>
      )}
      {dishes !== null && dishes.length === 0 && (
        <p className={styles['empty']}>Gerade nichts vorgekocht. Leg dein nächstes Gericht an.</p>
      )}
      <ul className={styles['cards']}>
        {(dishes ?? []).map((dish) => {
          const unit = unitValues(dish);
          return (
            <li key={dish.id}>
              <button
                type="button"
                className={styles['card']}
                aria-label={`${dish.name}, ${leftText(dish)}${dish.split === 'weight' ? '' : ' Portionen'} übrig. Bearbeiten`}
                onClick={() => {
                  open('edit', dish.id);
                }}
              >
                <span className={styles['cardHead']}>
                  <span>
                    <span className={styles['cardName']}>{dish.name}</span>
                    <br />
                    <span className={styles['cardMeta']}>
                      {cookedText(dish)} · {unitText(dish)}
                    </span>
                  </span>
                  <span className={styles['count']}>
                    {leftText(dish)}
                    {dish.split === 'weight' ? <RestBar dish={dish} /> : <PortionDots dish={dish} />}
                  </span>
                </span>
                <span className={styles['macros']}>
                  <span className={styles['macro']}>
                    <strong>{formatInt(unit.kcal)}</strong>
                    <span>kcal</span>
                  </span>
                  <span className={`${styles['macro'] ?? ''} ${styles['p'] ?? ''}`}>
                    <strong>{formatInt(unit.protein)} g</strong>
                    <span>Protein</span>
                  </span>
                  <span className={styles['macro']}>
                    <strong>{formatInt(unit.carbs)} g</strong>
                    <span>KH</span>
                  </span>
                  <span className={styles['macro']}>
                    <strong>{formatInt(unit.fat)} g</strong>
                    <span>Fett</span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      <button
        type="button"
        className={styles['archiveLink']}
        aria-haspopup="dialog"
        onClick={() => {
          setQuery('');
          setArchiveOpen(true);
        }}
      >
        Archiv
        <span>
          vergangene Gerichte <ChevronRight size={16} strokeWidth={2.2} aria-hidden="true" />
        </span>
      </button>

      <Sheet
        open={archiveOpen}
        title="Archiv"
        subtitle="Vergangene Gerichte · zählen weiter im Verlauf"
        onClose={() => {
          setArchiveOpen(false);
        }}
        tone="bg"
        fullHeight
      >
        {archive === null && error === null && (
          <Loading>
            <SkeletonRows count={3} />
          </Loading>
        )}
        {archive !== null && archive.length === 0 && (
          <p className={styles['empty']}>Noch nichts im Archiv.</p>
        )}
        {archive !== null && archive.length > 0 && (
          <label className={`${searchStyles['search'] ?? ''} ${styles['archiveSearch'] ?? ''}`}>
            <Search size={18} strokeWidth={2.2} aria-hidden="true" />
            <input
              type="search"
              placeholder="Gericht suchen …"
              aria-label="Gericht suchen"
              autoComplete="off"
              maxLength={60}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
              }}
            />
          </label>
        )}
        {archive !== null && archive.length > 0 && hits.length === 0 && (
          <p className={styles['empty']}>Kein Gericht gefunden.</p>
        )}
        {hits.map((dish) => (
          <div key={dish.id} className={styles['archiveItem']}>
            <span className={styles['archiveTexts']}>
              <strong>{dish.name}</strong>
              <span className={styles['cardMeta']}>
                {cookedText(dish)} · {formatInt(unitValues(dish).kcal)} kcal ·{' '}
                {formatInt(unitValues(dish).protein)} g P {unitText(dish)}
                {dish.status === 'discarded' ? ' · Rest entsorgt' : ''}
              </span>
            </span>
            <Button
              variant="tonal"
              onClick={() => {
                open('again', dish.id);
              }}
            >
              Nochmal kochen
            </Button>
          </div>
        ))}
      </Sheet>

      {editor !== null && (
        <DishEditorSheet
          open
          mode={editor.mode}
          dish={editor.mode === 'new' ? undefined : editor.dish}
          onClose={() => {
            setEditor(null);
          }}
          onSaved={() => {
            setEditor(null);
            setReload((r) => r + 1);
          }}
          onDiscard={
            editor.mode === 'edit'
              ? () => {
                  setDiscarding(editor.dish);
                }
              : undefined
          }
        />
      )}

      <ConfirmDialog
        open={discarding !== null}
        title="Rest entsorgen?"
        text={
          discarding === null
            ? ''
            : discarding.split === 'weight'
              ? `${discarding.name} kommt ins Archiv. Die restlichen ${formatInt(discarding.weightLeftG ?? 0)} g werden nicht eingetragen.`
              : `${discarding.name} kommt ins Archiv. Die restlichen ${formatDecimal(discarding.portionsLeft ?? 0)} Portionen werden nicht eingetragen.`
        }
        confirmLabel="Entsorgen"
        onCancel={() => {
          setDiscarding(null);
        }}
        onConfirm={() => {
          if (discarding === null) {
            return;
          }
          discardDish(discarding.id)
            .then(() => {
              setDiscarding(null);
              setEditor(null);
              setReload((r) => r + 1);
            })
            .catch((e: unknown) => {
              setError(e instanceof Error ? e.message : 'Entsorgen fehlgeschlagen.');
              setDiscarding(null);
            });
        }}
      />
    </>
  );
}
