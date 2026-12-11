import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { FoodDraft } from '../../api/foods.ts';
import { clearAllDrafts, setDraftOwner } from '../drafts/drafts.ts';
import { ProductSheet } from './ProductSheet.tsx';

const values = {
  name: 'Döner',
  kcal: 215,
  protein: 12,
  carbs: 20,
  sugar: 2,
  fat: 9,
  category: 'meals' as const,
};

function setup(novaGroup: number | null) {
  const onSubmit = vi.fn<(draft: FoodDraft) => Promise<void>>(() => Promise.resolve());
  render(
    <ProductSheet
      open
      submitLabel="Speichern"
      initial={{ ...values, novaGroup }}
      onSubmit={onSubmit}
      onClose={() => undefined}
    />,
  );
  return onSubmit;
}

describe('ProductSheet processing (14.2, D-244)', () => {
  beforeEach(() => {
    localStorage.clear();
    setDraftOwner(1);
  });

  afterEach(() => {
    clearAllDrafts();
  });

  it('sets the NOVA group by hand and explains the choice', async () => {
    const onSubmit = setup(null);
    expect(screen.getByRole('button', { name: 'unbekannt' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Zählt nicht in den Anteil der Verarbeitung.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'hoch' }));
    expect(screen.getByText(/Hochverarbeitet \(NOVA 4\)/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ novaGroup: 4 }));
  });

  it('keeps NOVA 2 when "mittel" is chosen again', async () => {
    const onSubmit = setup(2);
    expect(screen.getByRole('button', { name: 'mittel' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'mittel' }));
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ novaGroup: 2 }));
  });

  it('hides the choice for supplements, which are not rated, and shows it again', async () => {
    const onSubmit = setup(4);
    await userEvent.click(screen.getByRole('button', { name: 'Supplements' }));
    expect(screen.queryByRole('group', { name: 'Verarbeitung' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Fertigessen' }));
    await userEvent.click(screen.getByRole('button', { name: 'unbekannt' }));
    await userEvent.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ novaGroup: null }));
  });
});
