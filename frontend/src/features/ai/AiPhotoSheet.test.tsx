import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Day } from '../../api/days.ts';
import { draftFromAi, parseAiResult, portionNutrients } from '../../api/ai.ts';
import { AddFlow } from '../add/AddFlow.tsx';
import { fitWithin } from './photo.ts';

// jsdom has no image decoding: the prepared photo is faked, everything after it is real.
vi.mock('./photo.ts', async (original) => ({
  ...(await original<typeof import('./photo.ts')>()),
  preparePhoto: () => Promise.resolve({ base64: 'QUJD', canvas: document.createElement('canvas') }),
}));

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
const zero = { kcal: 0, protein: 0, carbs: 0, fat: 0, sugar: 0 };
const cake = {
  name: 'Zupfkuchen Bäckerei Schwerdtner',
  brand: null,
  category: 'snacks',
  basis: 'per_100g',
  nutrients: { kcal: 310, protein: 7, carbs: 38, sugar: 22, fat: 14 },
  portionAmount: 140,
  packageAmount: null,
  novaGroup: 4,
  confidence: 'medium',
  reason: 'Russischer Zupfkuchen.',
  offQuery: null,
  uncertain: [],
};
const aiOn = { allowed: true, configured: true, enabled: true, dailyLimit: 5, remainingToday: 5 };

function urlOf(input: RequestInfo | URL): string {
  return input instanceof Request ? input.url : input.toString();
}

describe('Photo + AI (10.8, D-197)', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const body = (path: string) => {
    const call = fetchMock.mock.calls.find(([u, i]) => urlOf(u).endsWith(path) && i?.method === 'POST');
    const raw = call?.[1]?.body;
    return JSON.parse(typeof raw === 'string' ? raw : 'null') as Record<string, unknown>;
  };

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    fetchMock.mockImplementation((input, init) => {
      const url = urlOf(input);
      let data: unknown = {};
      if (url.endsWith('/ai/food-photo')) {
        data = { result: cake, offMatches: [], remainingToday: 4 };
      } else if (url.endsWith('/foods') && init?.method === 'POST') {
        data = {
          food: {
            id: 77,
            type: 'product',
            name: 'Zupfkuchen',
            brand: null,
            barcode: null,
            category: 'snacks',
            basis: 'per_100g',
            nutrients: cake.nutrients,
            packageAmount: null,
            pieceWeight: null,
            usageCount: 0,
            lastAmount: null,
            lastUnit: null,
            source: 'ai',
          },
        };
      } else if (url.endsWith('/entries') && init?.method === 'POST') {
        data = {
          entry: {
            id: 1,
            date: day.date,
            timeMin: 600,
            kind: 'food',
            foodId: 77,
            dishId: null,
            name: 'Zupfkuchen',
            amount: 140,
            unit: 'g',
            quantity: 140,
            nutrients: zero,
            basis: 'per_100g',
            packageAmount: null,
          },
        };
      } else if (url.includes('/shakes')) {
        data = { shakes: [] };
      } else if (url.includes('/dishes')) {
        data = { dishes: [] };
      }
      return Promise.resolve(
        new Response(JSON.stringify(data), { status: url.endsWith('/foods') ? 201 : 200 }),
      );
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('hides the camera button unless the feature is switched on', () => {
    render(<AddFlow day={day} eatenBefore={zero} onClose={() => undefined} onAdded={() => undefined} />);
    expect(screen.queryByRole('button', { name: 'Mit Foto und KI erfassen' })).not.toBeInTheDocument();
  });

  it('analyses a photo and logs the estimate as a product with the tag KI', async () => {
    const onAdded = vi.fn();
    render(<AddFlow day={day} eatenBefore={zero} ai={aiOn} onClose={() => undefined} onAdded={onAdded} />);
    await userEvent.click(screen.getByRole('button', { name: 'Mit Foto und KI erfassen' }));

    const sheet = screen.getByRole('dialog', { name: 'Mit Foto erfassen' });
    expect(within(sheet).getByText('Heute noch 5 von 5 Fotos')).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: /Ohne Foto schätzen/ })).toBeDisabled();
    const [camera] = sheet.querySelectorAll<HTMLInputElement>('input[type="file"]');
    if (camera === undefined) {
      throw new Error('camera input missing');
    }
    expect(camera).toHaveAttribute('capture', 'environment');
    await userEvent.upload(camera, new File(['x'], 'kuchen.jpg', { type: 'image/jpeg' }));
    await userEvent.type(
      within(sheet).getByLabelText('Hinweis (optional)'),
      'Zupfkuchen von Bäckerei Schwerdtner',
    );
    await userEvent.click(within(sheet).getByRole('button', { name: /Auswerten/ }));

    const result = await screen.findByRole('dialog', {
      name: 'Zupfkuchen Bäckerei Schwerdtner',
    });
    expect(body('/ai/food-photo')).toEqual({
      mode: 'food',
      mimeType: 'image/jpeg',
      image: 'QUJD',
      hint: 'Zupfkuchen von Bäckerei Schwerdtner',
    });
    expect(within(result).getByText('Sicherheit mittel')).toBeInTheDocument();
    // 140 g of 310 kcal/100 g.
    expect(within(result).getByText('434')).toBeInTheDocument();

    const name = within(result).getByLabelText('Name in der Bibliothek');
    await userEvent.clear(name);
    await userEvent.type(name, 'Zupfkuchen');
    await userEvent.click(within(result).getByRole('button', { name: /^Hinzufügen · / }));
    await waitFor(() => {
      expect(onAdded).toHaveBeenCalled();
    });
    expect(body('/foods')).toMatchObject({ name: 'Zupfkuchen', source: 'ai', novaGroup: 4, kcal: 310 });
    expect(body('/entries')).toMatchObject({ foodId: 77, amount: 140, unit: 'g' });
  });

  it('sends the own weight and shows the daily limit', async () => {
    render(
      <AddFlow
        day={day}
        eatenBefore={zero}
        ai={{ ...aiOn, remainingToday: 0 }}
        onClose={() => undefined}
        onAdded={() => undefined}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Mit Foto und KI erfassen' }));
    const sheet = screen.getByRole('dialog', { name: 'Mit Foto erfassen' });
    expect(
      within(sheet).getByText('5 von 5 Fotos heute genutzt. Morgen geht es weiter.'),
    ).toBeInTheDocument();
    const [camera] = sheet.querySelectorAll<HTMLInputElement>('input[type="file"]');
    if (camera === undefined) {
      throw new Error('camera input missing');
    }
    await userEvent.upload(camera, new File(['x'], 'k.jpg', { type: 'image/jpeg' }));
    expect(within(sheet).getByRole('button', { name: /Auswerten/ })).toBeDisabled();
  });
});

describe('Description without photo (D-200)', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    fetchMock.mockImplementation((input) => {
      const url = urlOf(input);
      const data = url.endsWith('/ai/food-photo')
        ? { result: cake, offMatches: [], remainingToday: 4 }
        : url.includes('/shakes')
          ? { shakes: [] }
          : { dishes: [] };
      return Promise.resolve(new Response(JSON.stringify(data)));
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('estimates food from a description alone, not a nutrition label', async () => {
    render(
      <AddFlow day={day} eatenBefore={zero} ai={aiOn} onClose={() => undefined} onAdded={() => undefined} />,
    );
    const camera = screen.getByRole('button', { name: 'Mit Foto und KI erfassen' });
    expect(camera).toHaveTextContent('KI');
    await userEvent.click(camera);
    const sheet = screen.getByRole('dialog', { name: 'Mit Foto erfassen' });
    expect(within(sheet).getByRole('button', { name: /Ohne Foto schätzen/ })).toBeDisabled();
    await userEvent.type(within(sheet).getByLabelText('Hinweis oder Beschreibung'), 'Zupfkuchen');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Nährwerttabelle' }));
    expect(within(sheet).getByRole('button', { name: /Auswerten/ })).toBeDisabled();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Essen' }));
    await userEvent.click(within(sheet).getByRole('button', { name: /Ohne Foto schätzen/ }));
    expect(
      await screen.findByRole('dialog', { name: 'Zupfkuchen Bäckerei Schwerdtner' }),
    ).toBeInTheDocument();
    const call = fetchMock.mock.calls.find(([u]) => urlOf(u).endsWith('/ai/food-photo'));
    const raw = call?.[1]?.body;
    expect(JSON.parse(typeof raw === 'string' ? raw : 'null')).toEqual({ mode: 'food', hint: 'Zupfkuchen' });
  });
});

describe('ai helpers', () => {
  it('builds the draft and the portion from a result', () => {
    const result = parseAiResult(cake);
    if (result === null) {
      throw new Error('result expected');
    }
    expect(portionNutrients(result)).toEqual({ kcal: 434, protein: 10, carbs: 53, sugar: 31, fat: 20 });
    expect(draftFromAi(result, '  ')).toMatchObject({ name: cake.name, source: 'ai', type: 'product' });
    expect(parseAiResult(null)).toBeNull();
    expect(() => parseAiResult({ ...cake, category: 'evil' })).toThrow();
    expect(fitWithin(4032, 3024)).toEqual({ width: 1024, height: 768 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
  });
});
