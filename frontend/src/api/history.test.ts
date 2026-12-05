import { fetchHistory } from './history.ts';

const day = {
  date: '2026-10-19',
  isToday: false,
  dayTypeName: 'Ruhetag',
  isTraining: false,
  targets: { kcal: 2000, protein: 150, carbs: 200, sugar: 50 },
  eaten: { kcal: 1950, protein: 150, carbs: 180, fat: 60, sugar: 40 },
  entryCount: 3,
  statsExcluded: false,
};

describe('fetchHistory', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const respond = (body: unknown) => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));
  };

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('reads the Gönnertag flag, meals and weighings (D-216, D-217)', async () => {
    respond({
      today: '2026-10-20',
      days: [
        { ...day, flexDay: true, meals: [{ timeMin: 720, kcal: 600, protein: 40, carbs: 70 }] },
        { ...day, date: '2026-10-18' },
      ],
      weights: [
        { date: '2026-10-01', kg: 78.4 },
        { date: '2026-10-15', kg: 77.1 },
      ],
    });
    const h = await fetchHistory('2026-10-18', '2026-10-19');
    expect(h.days[0]?.flexDay).toBe(true);
    expect(h.days[0]?.meals).toEqual([{ timeMin: 720, kcal: 600, protein: 40, carbs: 70 }]);
    expect(h.days[1]?.flexDay).toBe(false);
    expect(h.days[1]?.meals).toEqual([]);
    expect(h.weights).toEqual([
      { date: '2026-10-01', kg: 78.4 },
      { date: '2026-10-15', kg: 77.1 },
    ]);
  });

  it('treats a missing weight list (older server) as none', async () => {
    respond({ today: '2026-10-20', days: [day] });
    expect((await fetchHistory('2026-10-19', '2026-10-19')).weights).toEqual([]);
  });

  it('rejects malformed weighings and days', async () => {
    respond({ today: '2026-10-20', days: [day], weights: [{ date: '2026-10-01', kg: '78' }] });
    await expect(fetchHistory('2026-10-19', '2026-10-19')).rejects.toThrow('Unerwartete Antwort');
    respond({ today: '2026-10-20', days: [{ ...day, eaten: { ...day.eaten, kcal: null } }] });
    await expect(fetchHistory('2026-10-19', '2026-10-19')).rejects.toThrow('Unerwartete Antwort');
  });
});
