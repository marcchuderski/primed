import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { testSettings } from '../../test/fixtures.ts';
import { HistoryScreen } from './HistoryScreen.tsx';

const targets = { kcal: 2000, protein: 150, carbs: 200, sugar: 50 };
const day = (date: string, kcal: number, protein: number, extra: Record<string, unknown> = {}) => ({
  date,
  isToday: false,
  dayTypeName: 'Ruhetag',
  isTraining: false,
  targets,
  eaten: { kcal, protein, carbs: 180, fat: 60, sugar: 40 },
  entryCount: kcal > 0 ? 4 : 0,
  ...extra,
});
// Account created Thu 15.10.; today Tue 20.10.2026.
const october = [
  day('2026-10-15', 1800, 140), // low
  day('2026-10-16', 2000, 160), // ok
  day('2026-10-17', 0, 0), // empty
  day('2026-10-18', 2300, 120, { dayTypeName: 'Normal · Basketball', isTraining: true }), // high
  day('2026-10-19', 1950, 150, {
    processing: { min: 1000, proc: 300, upf: 450, sport: 200 },
    upfSources: [
      { name: 'Chips', kcal: 300 },
      { name: 'Toast', kcal: 150 },
    ],
  }), // ok
  day('2026-10-20', 900, 60, { isToday: true }), // running
];

function urlOf(input: RequestInfo | URL): string {
  return input instanceof Request ? input.url : input.toString();
}

describe('HistoryScreen (6.2–6.4)', () => {
  const fetchMock = vi.fn<typeof fetch>();
  const respond = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-20T10:00:00Z'));
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
    fetchMock.mockImplementation((input) => {
      const url = new URL(urlOf(input), 'https://primed.test');
      if (url.pathname.endsWith('/settings')) return respond({ settings: testSettings });
      const from = url.searchParams.get('from') ?? '';
      const to = url.searchParams.get('to') ?? '';
      return respond({ today: '2026-10-20', days: october.filter((d) => d.date >= from && d.date <= to) });
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const ranges = () =>
    fetchMock.mock.calls
      .map(([u]) => new URL(urlOf(u), 'https://primed.test'))
      .filter((u) => u.pathname.endsWith('/history'))
      .map((u) => `${u.searchParams.get('from') ?? ''}..${u.searchParams.get('to') ?? ''}`);

  it('shows the current ISO week with balance, averages, processing and one row per day (D-209)', async () => {
    render(<HistoryScreen />);
    expect(await screen.findByText('KW 43')).toBeInTheDocument();
    expect(screen.getByText('19.–25. Oktober')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toHaveTextContent('Bereit für heute.');
    await waitFor(() => {
      // The week and its previous week for the comparison in "Das Wichtigste" (17.10).
      expect(ranges()).toEqual(['2026-10-19..2026-10-25', '2026-10-12..2026-10-18']);
    });
    expect(screen.getByRole('button', { name: 'Nächste Woche' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Nächste Woche' }));
    expect(screen.getByText('KW 43')).toBeInTheDocument();

    // Only Monday counts this week (today is running): 1950 vs 2000.
    const card = await screen.findByRole('region', { name: 'Wochenbilanz' });
    expect(card).toHaveTextContent('−50 kcal');
    expect(card).toHaveTextContent('im Soll');
    // Averages of the counted days; fat and sugar against their reference values like on "Heute".
    expect(card).toHaveTextContent('Ø KH180 / 200 g');
    expect(card).toHaveTextContent('Ø Zucker40 / ~50 g');
    expect(card).toHaveTextContent('Ø Fett60 / ~67 g');
    expect(card).not.toHaveTextContent('im Rahmen');

    // Processing is the last row of the balance card (17.2); the card itself is gone.
    expect(screen.queryByRole('region', { name: 'Verarbeitung' })).not.toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Tage der Woche' });
    expect(screen.getByText('Gönnertag, nicht gezählt')).toBeInTheDocument();
    expect(screen.queryByText(/^passt, bis ±/)).not.toBeInTheDocument();
    const rows = within(card).getAllByRole('listitem');
    const processing = rows.at(-1);
    expect(processing).toHaveTextContent('Verarbeitung');
    expect(processing).toHaveTextContent('mittel');
    expect(processing).toHaveTextContent('26 % hochverarbeitet');
    await userEvent.click(within(card).getByRole('button', { name: /^Verarbeitung:/ }));
    expect(processing).toHaveTextContent('hochverarbeitet26 %');
    // 14.3: where the share comes from, as shares of the rated kcal (300 and 150 of 1750).
    expect(processing).toHaveTextContent('Woher die 26 % kommen');
    expect(processing).toHaveTextContent('Chips17 %');
    expect(processing).toHaveTextContent('Toast9 %');
    expect(processing).toHaveTextContent('Proteinpulver und Supplements (200 kcal) zählen nicht mit.');

    const monday = within(list).getByRole('button', { name: /^Montag, 19\.10\./ });
    expect(monday).toHaveTextContent('1.950 kcal');
    // Protein is not in the row any more (D-225); the kind word stands under the date.
    expect(monday).toHaveTextContent('Ruhetag');
    expect(monday).not.toHaveTextContent('g P');
    expect(within(list).getByRole('button', { name: /^Heute, .*läuft$/ })).toBeInTheDocument();
    expect(within(list).getByText('1 Tag bewertet')).toBeInTheDocument();

    // A tap unfolds the details of the day.
    await userEvent.click(monday);
    expect(monday).toHaveAttribute('aria-expanded', 'true');
    expect(within(list).getByText('Zucker').closest('div')).toHaveTextContent('40 / ~50 g');
  });

  it('hides the processing card when the analysis is switched off (D-195)', async () => {
    fetchMock.mockImplementation((input) => {
      const url = new URL(urlOf(input), 'https://primed.test');
      if (url.pathname.endsWith('/settings')) {
        return respond({ settings: { ...testSettings, processingEnabled: false } });
      }
      return respond({ today: '2026-10-20', days: october });
    });
    render(<HistoryScreen />);
    expect(await screen.findByRole('region', { name: 'Wochenbilanz' })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Verarbeitung' })).not.toBeInTheDocument();
    });
  });

  it('shows a note instead of shares when no NOVA data exists (D-190)', async () => {
    render(<HistoryScreen />);
    await userEvent.click(await screen.findByRole('button', { name: 'Vorherige Woche' }));
    const row = await screen.findByRole('button', { name: /^Verarbeitung: keine Angaben/ });
    await userEvent.click(row);
    expect(row.closest('li')).toHaveTextContent('Noch keine Angaben.');
  });

  it('opens a day from its unfolded row; days older than the edit window are only viewed (D-178)', async () => {
    const extra = [...october, day('2026-10-12', 2000, 150)];
    fetchMock.mockImplementation((input) => {
      const url = new URL(urlOf(input), 'https://primed.test');
      if (url.pathname.endsWith('/settings')) return respond({ settings: testSettings });
      const from = url.searchParams.get('from') ?? '';
      const to = url.searchParams.get('to') ?? '';
      return respond({ today: '2026-10-20', days: extra.filter((d) => d.date >= from && d.date <= to) });
    });
    const onOpenDay = vi.fn();
    render(<HistoryScreen onOpenDay={onOpenDay} />);

    await userEvent.click(await screen.findByRole('button', { name: /^Montag, 19\.10\./ }));
    await userEvent.click(screen.getByRole('button', { name: 'Tag öffnen' }));
    expect(onOpenDay).toHaveBeenLastCalledWith('2026-10-19', false);
    await userEvent.click(screen.getByRole('button', { name: /^Heute, 20\.10\./ }));
    await userEvent.click(screen.getByRole('button', { name: 'Tag öffnen' }));
    expect(onOpenDay).toHaveBeenLastCalledWith('2026-10-20', true);
    // Future days are listed but cannot be opened.
    expect(screen.queryByRole('button', { name: /^Mittwoch, 21\.10\./ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Vorherige Woche' }));
    await userEvent.click(await screen.findByRole('button', { name: /^Montag, 12\.10\./ }));
    await userEvent.click(screen.getByRole('button', { name: 'Tag ansehen' }));
    expect(onOpenDay).toHaveBeenLastCalledWith('2026-10-12', false);
  });

  it('goes back a week and excludes empty and running days from the balance', async () => {
    render(<HistoryScreen />);
    await screen.findByText('KW 43');
    await userEvent.click(screen.getByRole('button', { name: 'Vorherige Woche' }));
    expect(await screen.findByText('KW 42')).toBeInTheDocument();
    const card = await screen.findByRole('region', { name: 'Wochenbilanz' });
    // 15.–18.: 1800 + 2000 + 2300 = 6100 vs 6000 target (17. has no entries).
    expect(card).toHaveTextContent('+100 kcal');
    expect(card).toHaveTextContent('140 g'); // Ø protein (140+160+120)/3
    const list = screen.getByRole('list', { name: 'Tage der Woche' });
    expect(within(list).getAllByRole('button', { name: /nicht mitgezählt$/ })).toHaveLength(1);
    expect(within(list).getByText(/Aktivität/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nächste Woche' })).toBeEnabled();
  });

  it('shows the month calendar with today, training days and empty days', async () => {
    render(<HistoryScreen />);
    await screen.findByText('KW 43');
    await userEvent.click(screen.getByRole('button', { name: 'Monat' }));
    expect(await screen.findByText('Oktober 2026')).toBeInTheDocument();
    await waitFor(() => {
      expect(ranges()).toContain('2026-10-01..2026-10-31');
    });
    const calendar = await screen.findByRole('grid', { name: 'Kalender' });
    expect(within(calendar).getByRole('button', { name: '20.: heute. öffnen' })).toBeInTheDocument();
    expect(
      within(calendar).getByRole('button', { name: '18.: über Soll, Trainingstag. öffnen' }),
    ).toBeInTheDocument();
    expect(
      within(calendar).getByRole('button', { name: '17.: nicht mitgezählt. öffnen' }),
    ).toBeInTheDocument();
    const monthCard = screen.getByRole('region', { name: 'Monatsbilanz bis heute' });
    // From three counted days on, every average is rated (D-215): verdict, value, scale; tap for meaning and tip.
    const values = within(monthCard).getByRole('list', { name: 'Werte im Überblick' });
    // Every row starts closed (D-222).
    for (const button of within(values).getAllByRole('button')) {
      expect(button).toHaveAttribute('aria-expanded', 'false');
    }
    expect(within(values).getByRole('button', { name: /^Kohlenhydrate: / })).toHaveTextContent('Ø 180 g');
    expect(within(values).getByRole('button', { name: /^Fett: im Rahmen/ })).toBeInTheDocument();
    const sugar = within(values).getByRole('button', { name: /^Zucker: / });
    await userEvent.click(sugar);
    expect(sugar).toHaveAttribute('aria-expanded', 'true');
    expect(values).toHaveTextContent('WHO und DGE empfehlen höchstens 10 % freien Zucker');
    expect(screen.getByText('Das Wichtigste')).toBeInTheDocument();
  });

  it('shows Gönnertage, the pre-workout check from meals and the energy balance (D-216, D-218)', async () => {
    const days = [
      day('2026-10-15', 1800, 140),
      day('2026-10-16', 3500, 160, { flexDay: true }),
      day('2026-10-17', 0, 0),
      day('2026-10-18', 2300, 120, {
        dayTypeName: 'Normal · Basketball',
        isTraining: true,
        trainingStart: 20 * 60,
        durationMin: 90,
        meals: [
          { timeMin: 12 * 60, kcal: 1200, protein: 60, carbs: 150 },
          { timeMin: 21 * 60 + 30, kcal: 1100, protein: 60, carbs: 30 },
        ],
      }),
      day('2026-10-19', 1950, 150),
      day('2026-10-20', 900, 60, { isToday: true }),
    ];
    const body = {
      ...testSettings,
      bodyWeightKg: 77,
      heightCm: 170,
      birthYear: 1995,
      sex: 'male',
      activityLevel: 'sitting',
      goalWeightKg: null,
      startWeightKg: 77,
      startWeightDate: '2026-10-15',
    };
    fetchMock.mockImplementation((input) => {
      const url = new URL(urlOf(input), 'https://primed.test');
      if (url.pathname.endsWith('/settings')) return respond({ settings: body });
      const from = url.searchParams.get('from') ?? '';
      const to = url.searchParams.get('to') ?? '';
      return respond({
        today: '2026-10-20',
        days: days.filter((d) => d.date >= from && d.date <= to),
        weights: [{ date: '2026-10-15', kg: 77 }],
      });
    });
    render(<HistoryScreen />);
    await screen.findByText('KW 43');
    await userEvent.click(screen.getByRole('button', { name: 'Vorherige Woche' }));
    const week = await screen.findByRole('region', { name: 'Wochenbilanz' });
    // Gönnertage are counted in the activity card, not again in the balance (12.34).
    expect(week).not.toHaveTextContent('Gönnertag');
    expect(screen.getByRole('region', { name: 'Aktivität' })).toHaveTextContent('1Gönnertag');

    await userEvent.click(screen.getByRole('button', { name: 'Monat' }));
    const month = await screen.findByRole('region', { name: 'Monatsbilanz bis heute' });
    const values = within(month).getByRole('list', { name: 'Werte im Überblick' });
    // 150 g carbs before the checkpoint at 17:00 (target 70 % of 200 g = 140 g): reached.
    expect(within(values).getByRole('button', { name: /^Vor dem Training: / })).toHaveTextContent(
      '1 von 1 Tag',
    );
    const energy = within(values).getByRole('button', { name: /^Energiebilanz: / });
    expect(energy).toHaveTextContent('rechnerisch');
    await userEvent.click(energy);
    expect(values).toHaveTextContent('Gönnertage eingerechnet');
    expect(values).toHaveTextContent('Überwiegend sitzend');
  });

  it('holds "Das Wichtigste" of a young week back, the month gets an activity line (D-230, 12.17)', async () => {
    const training = { dayTypeName: 'Normal · Basketball', isTraining: true };
    const september = ['2026-09-02', '2026-09-04', '2026-09-08'].map((d) => day(d, 2000, 150, training));
    fetchMock.mockImplementation((input) => {
      const url = new URL(urlOf(input), 'https://primed.test');
      if (url.pathname.endsWith('/settings')) return respond({ settings: testSettings });
      const from = url.searchParams.get('from') ?? '';
      const to = url.searchParams.get('to') ?? '';
      const all = [...september, ...october];
      return respond({ today: '2026-10-20', days: all.filter((d) => d.date >= from && d.date <= to) });
    });
    render(<HistoryScreen />);
    // KW 43: only Monday is tracked so far (today does not count).
    const placeholder = await screen.findByRole('region', { name: 'Das Wichtigste' });
    expect(placeholder).toHaveTextContent('Trag weiter ein.');

    await userEvent.click(screen.getByRole('button', { name: 'Monat' }));
    // October up to the 19th: 1 activity day; September up to the 19th: 3 (sentence of the activity card, D-232).
    await waitFor(() => {
      expect(screen.getByRole('region', { name: 'Aktivität' })).toHaveTextContent(
        'Bisher 2 Aktivitätstage weniger als im September zur gleichen Zeit.',
      );
    });
    expect(ranges()).toContain('2026-09-01..2026-09-30');
  });

  it("fills today's stripe up to the target, but not when today is a Gönnertag (12.31)", async () => {
    render(<HistoryScreen />);
    const row = await screen.findByRole('button', { name: /^Heute, / });
    expect(row.querySelector('i')).not.toBeNull();

    const flexToday = october.map((d) => (d.isToday ? { ...d, flexDay: true } : d));
    fetchMock.mockImplementation((input) => {
      const url = new URL(urlOf(input), 'https://primed.test');
      if (url.pathname.endsWith('/settings')) return respond({ settings: testSettings });
      const from = url.searchParams.get('from') ?? '';
      const to = url.searchParams.get('to') ?? '';
      return respond({ today: '2026-10-20', days: flexToday.filter((d) => d.date >= from && d.date <= to) });
    });
    await userEvent.click(screen.getByRole('button', { name: 'Vorherige Woche' }));
    await userEvent.click(screen.getByRole('button', { name: 'Nächste Woche' }));
    const marked = await screen.findByRole('button', { name: /^Heute, / });
    await waitFor(() => {
      expect(marked.querySelector('i')).toBeNull();
    });
  });

  it('shows the year as balance, then the bars, then the month list (D-209)', async () => {
    render(<HistoryScreen />);
    await screen.findByText('KW 43');
    await userEvent.click(screen.getByRole('button', { name: 'Jahr' }));
    expect(await screen.findByText('2026')).toBeInTheDocument();
    await waitFor(() => {
      expect(ranges()).toContain('2026-01-01..2026-12-31');
    });
    const card = await screen.findByRole('region', { name: 'Jahresbilanz bis heute' });
    // Tiles as absolute day counts (D-209): 3 of 4 counted days within the range (deficit counts as passt, D-224), 1 above.
    // Tiles of the draft (D-225, 12.18): Primed-Tage, the other fitting days, over target; no "zu wenig" tile
    // without the goal "aufbauen".
    expect(card).toHaveTextContent('2Primed-Tage');
    expect(card).toHaveTextContent('1im Rahmen o. darunter');
    expect(card).toHaveTextContent('1über Soll');
    expect(card).not.toHaveTextContent('zu wenig');
    expect(card).not.toHaveTextContent('Ø Protein / 0'); // 12.23
    expect(card).not.toHaveTextContent(/\d+ % ✓ im Rahmen/);
    expect(within(card).getByRole('list', { name: 'Werte im Überblick' })).toBeInTheDocument(); // D-215
    // No sentence about the months, the tiles say it (D-209).
    expect(card).not.toHaveTextContent('Soll:');
    expect(screen.queryByRole('region', { name: 'Monate im Vergleich' })).not.toBeInTheDocument();
    expect(screen.getByText('Oktober')).toBeInTheDocument();
    expect(screen.getByText(/3 \/ 4 passt/)).toBeInTheDocument();
    // No stripe legend under the month list (17.5).
    expect(screen.queryByText('Gönnertag, nicht gezählt')).not.toBeInTheDocument();
  });
});
