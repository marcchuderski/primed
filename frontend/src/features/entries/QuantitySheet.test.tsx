import { render, screen, within } from '@testing-library/react';
import { QuantitySheet, type QuantityFood } from './QuantitySheet.tsx';

const food: QuantityFood = {
  name: 'Haferflocken',
  subtitle: '',
  basis: 'per_100g',
  packageAmount: 500,
  units: ['g'],
  nutrientsFor: (amount) => ({
    kcal: amount * 3.7,
    protein: amount * 0.13,
    carbs: amount * 0.6,
    sugar: 0,
    fat: 0,
  }),
};
const targets = { kcal: 2600, protein: 150, carbs: 350, sugar: 50 };
const zero = { kcal: 0, protein: 0, carbs: 0, fat: 0, sugar: 0 };

function markers(): HTMLElement[] {
  const sheet = screen.getByRole('dialog', { name: 'Haferflocken' });
  return Array.from(
    within(sheet).getByText('Danach offen').closest('div')?.parentElement?.querySelectorAll('span') ?? [],
  ).filter((el): el is HTMLElement => el.className.includes('miniMarker'));
}

describe('QuantitySheet "Danach offen" (D-188)', () => {
  it('shows the pre-workout target as markers on a training day', () => {
    render(
      <QuantitySheet
        open
        mode="add"
        food={food}
        initial={{ amount: 50, unit: 'g', timeMin: 600 }}
        targets={targets}
        eatenBefore={zero}
        checkpoint={{ time: 600, kcal: 1300, protein: 75, carbs: 154 }}
        onSubmit={() => Promise.resolve()}
        onClose={() => undefined}
      />,
    );
    expect(markers().map((m) => m.style.left)).toEqual(['50%', '50%']);
  });

  it('has no markers without a checkpoint', () => {
    render(
      <QuantitySheet
        open
        mode="add"
        food={food}
        initial={{ amount: 50, unit: 'g', timeMin: 600 }}
        targets={targets}
        eatenBefore={zero}
        onSubmit={() => Promise.resolve()}
        onClose={() => undefined}
      />,
    );
    expect(markers()).toEqual([]);
  });
});
