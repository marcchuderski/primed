import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductSheet } from '../foods/ProductSheet.tsx';
import { clearAllDrafts, DRAFT_TTL_MS, loadDraft, saveDraft, setDraftOwner } from './drafts.ts';

const isText = (v: unknown): v is string => typeof v === 'string';

describe('drafts (10.5, D-192)', () => {
  beforeEach(() => {
    localStorage.clear();
    setDraftOwner(1);
  });

  afterEach(() => {
    clearAllDrafts();
  });

  it('keeps a draft for its owner for 24 hours', () => {
    saveDraft('x', 'Haferflocken', 1000);
    expect(loadDraft('x', isText, 1000 + DRAFT_TTL_MS)).toBe('Haferflocken');
    expect(loadDraft('x', isText, 1001 + DRAFT_TTL_MS)).toBeNull();
    // Expired drafts are removed.
    expect(loadDraft('x', isText, 1000)).toBeNull();
  });

  it('hides drafts of other users and removes them when another user logs in', () => {
    saveDraft('x', 'von Nutzer 1');
    setDraftOwner(2);
    expect(loadDraft('x', isText)).toBeNull();
    expect(localStorage.length).toBe(0);
  });

  it('rejects drafts with an unexpected shape', () => {
    saveDraft('x', { not: 'text' });
    expect(loadDraft('x', isText)).toBeNull();
  });

  it('removes every draft on logout and saves nothing without a user', () => {
    saveDraft('a', 'eins');
    saveDraft('b', 'zwei');
    localStorage.setItem('primed.theme', 'dark');
    clearAllDrafts();
    expect(Object.keys(localStorage)).toEqual(['primed.theme']);
    saveDraft('c', 'drei');
    expect(localStorage.getItem('primed.draft.c')).toBeNull();
  });

  it('brings a half-filled product back after the app was closed, and forgets it on close', async () => {
    const props = {
      open: true,
      submitLabel: 'Speichern',
      onSubmit: () => Promise.resolve(),
      onClose: vi.fn(),
    };
    const first = render(<ProductSheet {...props} initial={{ barcode: '4006381333931' }} />);
    await userEvent.type(screen.getByLabelText('Name'), 'Skyr Vanille');
    // iOS ends the app: the sheet disappears without being closed.
    first.unmount();

    const second = render(<ProductSheet {...props} initial={{ barcode: '4006381333931' }} />);
    expect(screen.getByLabelText('Name')).toHaveValue('Skyr Vanille');
    expect(screen.getByRole('status')).toHaveTextContent('Entwurf wiederhergestellt.');
    second.unmount();

    // Another product (other barcode) does not get this draft.
    const other = render(<ProductSheet {...props} initial={{ barcode: '4000000000006' }} />);
    expect(screen.getByLabelText('Name')).toHaveValue('');
    other.unmount();

    render(<ProductSheet {...props} initial={{ barcode: '4006381333931' }} />);
    await userEvent.click(screen.getByRole('button', { name: 'Schließen' }));
    expect(props.onClose).toHaveBeenCalled();
    expect(Object.keys(localStorage).filter((k) => k.startsWith('primed.draft.'))).toEqual([]);
  });

  it('can discard a restored draft', async () => {
    saveDraft('product.new.none', {
      name: 'Alter Entwurf',
      type: 'product',
      category: 'other',
      basis: 'per_100g',
      values: { kcal: '100', protein: '', carbs: '', sugar: '', fat: '', packageAmount: '' },
    });
    render(
      <ProductSheet
        open
        submitLabel="Speichern"
        onSubmit={() => Promise.resolve()}
        onClose={() => undefined}
      />,
    );
    expect(screen.getByLabelText('Name')).toHaveValue('Alter Entwurf');
    await userEvent.click(screen.getByRole('button', { name: 'Verwerfen' }));
    expect(screen.getByLabelText('Name')).toHaveValue('');
    expect(localStorage.getItem('primed.draft.product.new.none')).toBeNull();
  });
});
