import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Day } from '../../api/days.ts';
import { AddFlow } from '../add/AddFlow.tsx';
import { DishesView } from './DishesView.tsx';

const n = (kcal: number, protein: number) => ({ kcal, protein, carbs: 10, sugar: 1, fat: 5 });
const chili = {
  id: 7,
  name: 'Chili',
  cookedOn: '2026-10-18',
  split: 'portions',
  portionsTotal: 4,
  portionsLeft: 2.5,
  weightG: null,
  weightLeftG: null,
  leftShare: 0.625,
  lastGrams: null,
  status: 'active',
  totals: n(2400, 160),
  perPortion: n(600, 40),
  per100g: null,
  basedOnDishId: null,
  ingredients: [
    {
      foodId: 1,
      name: 'Reis, roh',
      foodType: 'reference',
      amount: 400,
      unit: 'g',
      quantity: 400,
      basis: 'per_100g',
      nutrients: n(1404, 31.6),
    },
  ],
};
const archived = { ...chili, id: 6, name: 'Curry', portionsLeft: 0, leftShare: 0, status: 'archived' };
const salad = {
  ...chili,
  id: 8,
  name: 'Nudelsalat',
  split: 'weight',
  portionsTotal: null,
  portionsLeft: null,
  weightG: 1850,
  weightLeftG: 1240,
  leftShare: 0.67,
  lastGrams: null,
  totals: { kcal: 3370, protein: 131, carbs: 391, sugar: 20, fat: 130 },
  perPortion: null,
  per100g: { kcal: 182.2, protein: 7.1, carbs: 21.1, sugar: 1.1, fat: 7 },
};
const rice = {
  id: 1,
  type: 'reference',
  name: 'Reis, roh',
  brand: null,
  barcode: null,
  category: 'grains',
  basis: 'per_100g',
  nutrients: { kcal: 351, protein: 7.9, carbs: 77.1, sugar: 0.3, fat: 0.6 },
  packageAmount: null,
  usageCount: 0,
  lastAmount: null,
  lastUnit: null,
};

function urlOf(input: RequestInfo | URL): string {
  return input instanceof Request ? input.url : input.toString();
}

describe('Dishes UI', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const respond = (body: unknown, status = 200) =>
    Promise.resolve(new Response(JSON.stringify(body), { status }));

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    fetchMock.mockImplementation((input, init) => {
      const url = urlOf(input);
      const method = init?.method ?? 'GET';
      if (url.includes('/dishes?status=active')) return respond({ dishes: [chili, salad] });
      if (url.includes('/dishes?status=archived')) return respond({ dishes: [archived] });
      if (url.endsWith('/dishes/6')) return respond({ dish: archived });
      if (url.endsWith('/dishes/7') && method === 'PUT') return respond({ dish: chili });
      if (url.endsWith('/dishes/7')) return respond({ dish: chili });
      if (url.endsWith('/dishes/7/discard'))
        return respond({ dish: { ...chili, status: 'discarded', portionsLeft: 0 } });
      if (url.endsWith('/dishes') && method === 'POST') return respond({ dish: { ...chili, id: 9 } }, 201);
      if (url.includes('/foods?')) return respond({ foods: [rice] });
      if (url.endsWith('/shakes')) return respond({ shakes: [] });
      if (url.endsWith('/foods/frequent')) return respond({ foods: [] });
      if (url.endsWith('/entries/dish')) {
        return respond(
          {
            entry: {
              id: 1,
              date: '2026-10-19',
              timeMin: 780,
              kind: 'dish',
              foodId: null,
              dishId: 7,
              name: 'Chili',
              amount: 1.5,
              unit: 'portion',
              quantity: 1.5,
              nutrients: n(900, 60),
              basis: null,
              packageAmount: null,
            },
          },
          201,
        );
      }
      return respond({ error: { code: 'x', message: `unexpected ${method} ${url}` } }, 500);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function body(path: string): unknown {
    const call = [...fetchMock.mock.calls].reverse().find(([u]) => urlOf(u).endsWith(path));
    const b = call?.[1]?.body;
    return typeof b === 'string' ? (JSON.parse(b) as unknown) : null;
  }

  it('shows dishes with portions left and creates a new dish from ingredients', async () => {
    render(<DishesView />);
    expect(await screen.findByRole('button', { name: /Chili, 2,5 von 4 Portionen übrig/ })).toHaveTextContent(
      '600',
    );

    await userEvent.click(screen.getByRole('button', { name: /Neues Gericht kochen/ }));
    const editor = screen.getByRole('dialog', { name: 'Neues Gericht' });
    expect(
      within(editor).getByText(/Noch keine Zutaten\. Suche sie in deiner Bibliothek/),
    ).toBeInTheDocument();
    expect(within(editor).getByRole('button', { name: 'Zutat hinzufügen' })).toBeInTheDocument();
    await userEvent.type(within(editor).getByRole('textbox', { name: /Name/ }), 'Reispfanne');
    await userEvent.click(within(editor).getByRole('button', { name: /Suchen/ }));
    await userEvent.click(await screen.findByRole('button', { name: /Reis, roh/ }));
    const amount = screen.getByRole('dialog', { name: 'Reis, roh' });
    await userEvent.click(within(amount).getByRole('button', { name: 'Zur Zutatenliste hinzufügen' }));

    expect(within(editor).getByText('Zutaten · 1')).toBeInTheDocument();
    await userEvent.click(within(editor).getByRole('button', { name: 'Weniger Portionen' }));
    await userEvent.click(within(editor).getByRole('button', { name: /Zu den Gerichten · 3,5 Portionen/ }));
    await waitFor(() => {
      expect(body('/dishes')).toEqual({
        name: 'Reispfanne',
        split: 'portions',
        portions: 3.5,
        ingredients: [{ foodId: 1, amount: 100, unit: 'g' }],
        basedOnDishId: null,
      });
    });
  });

  it('cooks an archived dish again with its ingredients prefilled', async () => {
    render(<DishesView />);
    await userEvent.click(await screen.findByRole('button', { name: /Archiv/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Nochmal kochen' }));

    const editor = await screen.findByRole('dialog', { name: 'Neues Gericht' });
    expect(within(editor).getByRole('textbox', { name: /Name/ })).toHaveValue('Curry');
    expect(within(editor).getByRole('button', { name: /Reis, roh, 400 g/ })).toBeInTheDocument();
    await userEvent.click(within(editor).getByRole('button', { name: /Zu den Gerichten/ }));
    await waitFor(() => {
      expect(body('/dishes')).toMatchObject({ name: 'Curry', basedOnDishId: 6 });
    });
  });

  it('searches the archive by name (17.1)', async () => {
    render(<DishesView />);
    await userEvent.click(await screen.findByRole('button', { name: /Archiv/ }));
    const search = await screen.findByRole('searchbox', { name: 'Gericht suchen' });
    await userEvent.type(search, 'cur');
    expect(screen.getByText('Curry')).toBeInTheDocument();
    await userEvent.clear(search);
    await userEvent.type(search, 'Lasagne');
    expect(screen.queryByText('Curry')).not.toBeInTheDocument();
    expect(screen.getByText('Kein Gericht gefunden.')).toBeInTheDocument();
  });

  it('discards the rest only after confirmation', async () => {
    render(<DishesView />);
    await userEvent.click(await screen.findByRole('button', { name: /Chili, 2,5 von 4/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Rest entsorgen' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Rest entsorgen?' });
    expect(dialog).toHaveTextContent('Die restlichen 2,5 Portionen werden nicht eingetragen.');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Entsorgen' }));
    await waitFor(() => {
      expect(fetchMock.mock.calls.some(([u]) => urlOf(u).endsWith('/dishes/7/discard'))).toBe(true);
    });
  });

  it('logs half portions from the "+" sheet', async () => {
    const day: Day = {
      date: '2026-10-19',
      isToday: true,
      editable: true,
      dayTypeId: 1,
      dayTypeName: 'Ruhetag',
      isTraining: false,
      trainingStart: null,
      durationMin: null,
      source: 'template',
      statsExcluded: false,
      targets: { kcal: 2000, protein: 150, carbs: 200, sugar: 50 },
    };
    const onAdded = vi.fn();
    render(
      <AddFlow
        day={day}
        eatenBefore={{ kcal: 0, protein: 0, carbs: 0, fat: 0, sugar: 0 }}
        onClose={vi.fn()}
        onAdded={onAdded}
      />,
    );

    const dishes = await screen.findByRole('region', { name: 'Gerichte' });
    await userEvent.click(within(dishes).getByRole('button', { name: /Chili/ }));
    const sheet = screen.getByRole('dialog', { name: 'Chili' });
    await userEvent.click(within(sheet).getByRole('button', { name: '1,5 Portionen' }));
    expect(within(sheet).getByText('900')).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole('button', { name: /^Hinzufügen/ }));
    await waitFor(() => {
      expect(onAdded).toHaveBeenCalledOnce();
    });
    expect(body('/entries/dish')).toMatchObject({ dishId: 7, portions: 1.5, date: '2026-10-19' });
  });

  it('shows a dish by weight with the rest in grams', async () => {
    render(<DishesView />);
    const card = await screen.findByRole('button', { name: /Nudelsalat, 1\.240 von 1\.850 g übrig/ });
    expect(card).toHaveTextContent('pro 100 g');
    expect(card).toHaveTextContent('182');
  });

  it('creates a dish by weight only once it is weighed', async () => {
    render(<DishesView />);
    await userEvent.click(await screen.findByRole('button', { name: /Neues Gericht kochen/ }));
    const editor = screen.getByRole('dialog', { name: 'Neues Gericht' });
    await userEvent.type(within(editor).getByRole('textbox', { name: /Name/ }), 'Nudelsalat');
    await userEvent.click(within(editor).getByRole('button', { name: /Suchen/ }));
    await userEvent.click(await screen.findByRole('button', { name: /Reis, roh/ }));
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Reis, roh' })).getByRole('button', {
        name: 'Zur Zutatenliste hinzufügen',
      }),
    );

    await userEvent.click(within(editor).getByRole('button', { name: 'Nach Gewicht' }));
    expect(within(editor).getByText('Zutaten: 100 g')).toBeInTheDocument();
    await userEvent.click(within(editor).getByRole('button', { name: 'Zu den Gerichten' }));
    expect(within(editor).getByRole('alert')).toHaveTextContent('Bitte wieg das fertige Gericht.');

    await userEvent.type(within(editor).getByRole('textbox', { name: 'Fertiges Gericht in Gramm' }), '250');
    expect(within(editor).getByText('pro 100 g')).toBeInTheDocument();
    await userEvent.click(within(editor).getByRole('button', { name: 'Zu den Gerichten · 250 g' }));
    await waitFor(() => {
      expect(body('/dishes')).toEqual({
        name: 'Nudelsalat',
        split: 'weight',
        weightG: 250,
        ingredients: [{ foodId: 1, amount: 100, unit: 'g' }],
        basedOnDishId: null,
      });
    });
  });

  it('edits what is left once something was eaten', async () => {
    render(<DishesView />);
    await userEvent.click(await screen.findByRole('button', { name: /Chili, 2,5 von 4/ }));
    const editor = await screen.findByRole('dialog', { name: 'Gericht bearbeiten' });
    expect(within(editor).getByText('Übrig')).toBeInTheDocument();
    expect(within(editor).getByText('1,5 von 4 Portionen gegessen')).toBeInTheDocument();
    await userEvent.click(within(editor).getByRole('button', { name: 'Weniger Portionen' }));
    await userEvent.click(within(editor).getByRole('button', { name: 'Speichern · 2 Portionen übrig' }));
    await waitFor(() => {
      expect(body('/dishes/7')).toMatchObject({ split: 'portions', portionsLeft: 2 });
    });
  });

  it('logs a dish by weight in grams, up to the rest', async () => {
    const day: Day = {
      date: '2026-10-19',
      isToday: true,
      editable: true,
      dayTypeId: 1,
      dayTypeName: 'Ruhetag',
      isTraining: false,
      trainingStart: null,
      durationMin: null,
      source: 'template',
      statsExcluded: false,
      targets: { kcal: 2000, protein: 150, carbs: 200, sugar: 50 },
    };
    render(
      <AddFlow
        day={day}
        eatenBefore={{ kcal: 0, protein: 0, carbs: 0, fat: 0, sugar: 0 }}
        onClose={vi.fn()}
        onAdded={vi.fn()}
      />,
    );

    const dishes = await screen.findByRole('region', { name: 'Gerichte' });
    await userEvent.click(within(dishes).getByRole('button', { name: /Nudelsalat/ }));
    const sheet = screen.getByRole('dialog', { name: 'Nudelsalat' });
    const amount = within(sheet).getByRole('textbox', { name: /Menge/ });
    expect(amount).toHaveValue('100');
    expect(within(sheet).getByText('1.140 von 1.850 g')).toBeInTheDocument();

    await userEvent.clear(amount);
    await userEvent.type(amount, '1300');
    expect(within(sheet).getByRole('alert')).toHaveTextContent('Es sind nur noch 1.240 g übrig.');
    expect(within(sheet).getByRole('button', { name: /^Hinzufügen/ })).toBeDisabled();

    await userEvent.click(within(sheet).getByRole('button', { name: 'Rest' }));
    expect(within(sheet).getByText('0 von 1.850 g')).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole('button', { name: /^Hinzufügen/ }));
    await waitFor(() => {
      expect(body('/entries/dish')).toMatchObject({ dishId: 8, grams: 1240 });
    });
  });
});
