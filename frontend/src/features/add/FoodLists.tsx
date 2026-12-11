import type { ReactNode } from 'react';
import type { Food, OffProduct, ReferenceFood } from '../../api/foods.ts';
import { displayName } from '../../domain/categories.ts';
import { defaultAmount, nutrientsFor } from '../../domain/foodAmounts.ts';
import { formatDecimal, formatInt } from '../../domain/format.ts';
import { basisLabel, unitLabel } from '../../domain/units.ts';
import styles from './AddSheet.module.css';

/** One hit in a list: name, "kcal · g P · rest" and optional tags; the whole row is the button. */
function ResultItem({
  name,
  kcal,
  protein,
  rest,
  tags = [],
  onPick,
}: {
  name: string;
  kcal: number;
  protein: number;
  rest: ReactNode;
  tags?: string[];
  onPick: () => void;
}) {
  return (
    <li>
      <button type="button" className={styles['item']} onClick={onPick}>
        <span className={styles['itemTexts']}>
          <span className={styles['itemName']}>{name}</span>
          <span className={styles['itemMeta']}>
            {formatInt(kcal)} kcal · <span className={styles['protein']}>{formatInt(protein)} g P</span> ·{' '}
            {rest}
          </span>
        </span>
        {tags.map((tag) => (
          <span key={tag} className={styles['tag']}>
            {tag}
          </span>
        ))}
      </button>
    </li>
  );
}

/** Own foods; with `showAmount` the values belong to the usual amount (screen 04), otherwise per basis. */
export function FoodList({
  foods,
  onPick,
  showAmount = false,
}: {
  foods: Food[];
  onPick: (food: Food) => void;
  showAmount?: boolean;
}) {
  return (
    <ul className={styles['list']}>
      {foods.map((food) => {
        const { amount, unit } = defaultAmount(food);
        const values = showAmount ? (nutrientsFor(food, amount, unit) ?? food.nutrients) : food.nutrients;
        const tags = [...(food.type === 'reference' ? ['Richtwert'] : []), ...(food.isAi ? ['KI'] : [])];
        return (
          <ResultItem
            key={food.id}
            name={food.name}
            kcal={values.kcal}
            protein={values.protein}
            rest={showAmount ? `${formatDecimal(amount)} ${unitLabel(unit, amount)}` : basisLabel(food.basis)}
            tags={tags}
            onPick={() => {
              onPick(food);
            }}
          />
        );
      })}
    </ul>
  );
}

/** Open Food Facts hits. */
export function OnlineList({
  products,
  onPick,
}: {
  products: OffProduct[];
  onPick: (product: OffProduct) => void;
}) {
  return (
    <ul className={styles['list']}>
      {products.map((product) => (
        <ResultItem
          key={product.barcode}
          name={displayName(product.name, product.brand)}
          kcal={product.nutrients.kcal}
          protein={product.nutrients.protein}
          rest={basisLabel(product.basis)}
          onPick={() => {
            onPick(product);
          }}
        />
      ))}
    </ul>
  );
}

/** Shared reference values (D-170): per 100 g/ml, with the piece weight if there is one. */
export function ReferenceList({
  references,
  onPick,
}: {
  references: ReferenceFood[];
  onPick: (reference: ReferenceFood) => void;
}) {
  return (
    <ul className={styles['list']}>
      {references.map((reference) => (
        <ResultItem
          key={reference.id}
          name={reference.name}
          kcal={reference.nutrients.kcal}
          protein={reference.nutrients.protein}
          rest={
            <>
              {basisLabel(reference.basis)}
              {reference.pieceWeight !== null &&
                ` · 1 Stück ≈ ${formatInt(reference.pieceWeight)} ${reference.basis === 'per_100ml' ? 'ml' : 'g'}`}
            </>
          }
          tags={['Richtwert']}
          onPick={() => {
            onPick(reference);
          }}
        />
      ))}
    </ul>
  );
}
