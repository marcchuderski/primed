import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { fetchSettings, type Settings } from '../../api/days.ts';
import { Footer } from '../../components/Footer/Footer.tsx';
import { Bone, Loading } from '../../components/Skeleton/Skeleton.tsx';
import { fetchHistory, type History } from '../../api/history.ts';
import { directionOf } from '../../domain/energy.ts';
import { fetchDayTypes, fetchWeekTemplate } from '../../api/days.ts';
import {
  addDays,
  dateRange,
  formatWeekRange,
  isoWeek,
  monthEnd,
  monthName,
  monthStart,
  monthSummaries,
  shiftMonth,
  summarize,
  weekStart,
} from '../../domain/history.ts';
import { berlinLogicalDate } from '../../domain/time.ts';
import { ActivityCard } from './ActivityCard.tsx';
import { activitySummary, compareMonths } from '../../domain/activity.ts';
import { BalanceCard } from './BalanceCard.tsx';
import { FocusCard, FocusPlaceholder } from './Insights.tsx';
import { buildInsights, focusPending, processingRow } from '../../domain/insights.ts';
import { ProcessingDetails } from './ProcessingDetails.tsx';
import { summarizeProcessing, topUpfSources } from '../../domain/processing.ts';
import { MonthView } from './MonthView.tsx';
import { StripeLegend, WeekView } from './WeekView.tsx';
import { MonthList } from './YearView.tsx';
import styles from './History.module.css';
import { LoadError } from '../../components/LoadError/LoadError.tsx';

type View = 'week' | 'month' | 'year';

const VIEWS: { id: View; label: string }[] = [
  { id: 'week', label: 'Woche' },
  { id: 'month', label: 'Monat' },
  { id: 'year', label: 'Jahr' },
];

function period(view: View, anchor: string): { from: string; to: string } {
  if (view === 'week') {
    const from = weekStart(anchor);
    return { from, to: addDays(from, 6) };
  }
  if (view === 'month') {
    return { from: monthStart(anchor), to: monthEnd(anchor) };
  }
  const year = anchor.slice(0, 4);
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

function shift(view: View, anchor: string, step: -1 | 1): string {
  if (view === 'week') {
    return addDays(anchor, step * 7);
  }
  if (view === 'month') {
    return shiftMonth(anchor, step);
  }
  return `${String(Number(anchor.slice(0, 4)) + step)}-01-01`;
}

/** End of the comparison sentence (17.10): "als in der Vorwoche", "als im November", "als 2025". */
function thanPrevious(view: View, from: string): string {
  return view === 'week'
    ? 'als in der Vorwoche'
    : view === 'month'
      ? `als im ${monthName(from)}`
      : `als ${from.slice(0, 4)}`;
}

/** Screens 13–15: history by week, month and year (BRIEFING §11). */
export function HistoryScreen({
  onOpenDay = () => undefined,
}: {
  /** Opens a day on the "Heute" tab (D-178); older days there are read only. */
  onOpenDay?: (date: string, isToday: boolean) => void;
} = {}) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [view, setView] = useState<View>('week');
  const [anchor, setAnchor] = useState<string | null>(null);
  // Logical today from the device clock, known before any history arrives (limits "Weiter").
  const [today, setToday] = useState<string | null>(null);
  const [data, setData] = useState<{ key: string; history: History } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Bumped by "Nochmal versuchen" (D-207).
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    fetchSettings()
      .then((s) => {
        const now = berlinLogicalDate(new Date(), s.dayBoundaryMin);
        setSettings(s);
        setToday(now);
        setAnchor(now);
      })
      .catch((e: unknown) => {
        setError(e instanceof Error ? e.message : 'Verlauf konnte nicht geladen werden.');
      });
  }, [attempt]);

  function retry() {
    setError(null);
    setAttempt((n) => n + 1);
  }

  // Planned activity per ISO weekday (1 = Monday) from the week template (D-225); absent on failure.
  const [planned, setPlanned] = useState<Map<number, boolean>>(new Map());
  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchWeekTemplate(), fetchDayTypes()])
      .then(([template, types]) => {
        const training = new Map(types.map((t) => [t.id, t.isTraining]));
        if (!cancelled) {
          setPlanned(new Map(template.map((d) => [d.weekday, training.get(d.dayTypeId) === true])));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPlanned(new Map());
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const range = anchor === null ? null : period(view, anchor);
  const key = range === null ? '' : `${range.from}_${range.to}`;

  useEffect(() => {
    if (range === null) {
      return;
    }
    let cancelled = false;
    fetchHistory(range.from, range.to)
      .then((history) => {
        if (!cancelled) {
          setData({ key: `${range.from}_${range.to}`, history });
          setError(null);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Verlauf konnte nicht geladen werden.');
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the key covers the range
  }, [key, attempt]);

  // The previous period: the month's activity comparison (D-225) and the comparison sentence in "Das Wichtigste"
  // (17.10). A second request; without it both leave the comparison out.
  const prevRange = anchor === null ? null : period(view, shift(view, anchor, -1));
  const prevKey = prevRange === null ? '' : `${prevRange.from}_${prevRange.to}`;
  const [prevPeriod, setPrevPeriod] = useState<{ key: string; days: History['days'] } | null>(null);
  useEffect(() => {
    if (prevRange === null) {
      return;
    }
    let cancelled = false;
    fetchHistory(prevRange.from, prevRange.to)
      .then((h) => {
        if (!cancelled) {
          setPrevPeriod({ key: `${prevRange.from}_${prevRange.to}`, days: h.days });
        }
      })
      .catch(() => {
        // Without it the comparisons are left out.
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the key covers the range
  }, [prevKey]);
  const previousDays = prevPeriod?.key === prevKey ? prevPeriod.days : null;

  const history = data?.key === key ? data.history : null;
  const tolerance = settings?.tolerancePct ?? 5;
  const days = useMemo(() => new Map((history?.days ?? []).map((d) => [d.date, d])), [history]);
  // Goal "aufbauen": a deficit is "zu wenig" then (D-224).
  const gaining = settings !== null && directionOf(settings.bodyWeightKg, settings.goalWeightKg) === 'gain';
  const summary = useMemo(
    () => summarize(history?.days ?? [], tolerance, gaining),
    [history, tolerance, gaining],
  );
  const processing = useMemo(() => summarizeProcessing(history?.days ?? []), [history]);
  const upfSources = useMemo(() => topUpfSources(history?.days ?? []), [history]);
  // Activity of the period for "Das Wichtigste" and the month's comparison (D-225, D-232).
  const comparison = useMemo(
    () =>
      view !== 'month' || history === null || previousDays === null
        ? null
        : compareMonths(history.days, previousDays, key.slice(0, 7), history.today),
    [view, history, previousDays, key],
  );
  // The simple activity line under "Das Wichtigste" (12.34): counts only, the rest is in the activity card.
  const focusActivity = useMemo(() => activitySummary(history?.days ?? []), [history]);
  // Rating of the period (D-215); null below three counted days.
  const insights = useMemo(
    () =>
      settings === null || history === null
        ? null
        : buildInsights(
            history.days,
            {
              tolerancePct: settings.tolerancePct,
              dayBoundaryMin: settings.dayBoundaryMin,
              checkpoint: settings.checkpoint,
              restDayCarbs: settings.restDayCarbs,
              bodyWeightKg: settings.bodyWeightKg,
              heightCm: settings.heightCm,
              birthYear: settings.birthYear,
              sex: settings.sex,
              activityLevel: settings.activityLevel,
              goalWeightKg: settings.goalWeightKg,
              startWeightKg: settings.startWeightKg,
              startWeightDate: settings.startWeightDate,
              weighings: history.weights,
            },
            view,
            Number(history.today.slice(0, 4)),
            settings.processingEnabled ? processing : null,
            previousDays === null || prevRange === null
              ? null
              : { days: previousDays, than: thanPrevious(view, prevRange.from) },
          ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- prevRange follows prevKey
    [settings, history, view, processing, previousDays, prevKey],
  );

  const segment = (
    <div className={styles['segment']} role="group" aria-label="Zeitraum">
      {VIEWS.map((v) => (
        <button
          key={v.id}
          type="button"
          aria-pressed={view === v.id}
          onClick={() => {
            setView(v.id);
          }}
        >
          {v.label}
        </button>
      ))}
    </div>
  );

  if (range === null || anchor === null || today === null) {
    return (
      <div className={styles['screen']}>
        <h1 className={styles['title']}>Verlauf</h1>
        {segment}
        {error !== null ? (
          <LoadError title="Dein Verlauf lässt sich gerade nicht laden." message={error} onRetry={retry} />
        ) : (
          <>
            <div className={styles['nav']} aria-hidden="true">
              <Bone width={48} height={48} radius="pill" />
              <Bone width={120} height={20} />
              <Bone width={48} height={48} radius="pill" />
            </div>
            <HistorySkeleton title={null} />
          </>
        )}
        <Footer />
      </div>
    );
  }

  const atEnd = range.to >= today;
  // Ø protein target over the rated days; the sum of all counted days has no protein target (D-216).
  const proteinTarget = summary.rated.days === 0 ? null : summary.rated.targets.protein / summary.rated.days;
  const year = anchor.slice(0, 4);
  const label =
    view === 'week'
      ? { main: `KW ${String(isoWeek(range.from).week)}`, sub: formatWeekRange(range.from, range.to) }
      : view === 'month'
        ? { main: `${monthName(range.from)} ${range.from.slice(0, 4)}`, sub: null }
        : { main: year, sub: null };
  const names = {
    week: ['Vorherige Woche', 'Nächste Woche'],
    month: ['Vorheriger Monat', 'Nächster Monat'],
    year: ['Vorheriges Jahr', 'Nächstes Jahr'],
  }[view];
  const running = range.to >= today ? ' bis heute' : '';
  const title = { week: 'Wochenbilanz', month: `Monatsbilanz${running}`, year: `Jahresbilanz${running}` }[
    view
  ];
  const months = view === 'year' ? monthSummaries(history?.days ?? [], tolerance, gaining) : [];

  return (
    <div className={styles['screen']}>
      <h1 className={styles['title']}>Verlauf</h1>
      {segment}

      <div className={styles['nav']}>
        <button
          type="button"
          className={styles['navButton']}
          aria-label={names[0]}
          onClick={() => {
            setAnchor(shift(view, anchor, -1));
          }}
        >
          <ChevronLeft size={20} strokeWidth={2.2} aria-hidden="true" />
        </button>
        <div className={styles['navLabel']} aria-live="polite">
          <span>{label.main}</span>
          {label.sub !== null && <small>{label.sub}</small>}
        </div>
        <button
          type="button"
          className={styles['navButton']}
          aria-label={names[1]}
          disabled={atEnd}
          onClick={() => {
            setAnchor(shift(view, anchor, 1));
          }}
        >
          <ChevronRight size={20} strokeWidth={2.2} aria-hidden="true" />
        </button>
      </div>

      {error !== null && (
        <LoadError title="Dein Verlauf lässt sich gerade nicht laden." message={error} onRetry={retry} />
      )}
      {history === null && error === null && <HistorySkeleton title={title} />}

      {history !== null && (
        <>
          {focusPending(history.days, view) ? (
            <FocusPlaceholder />
          ) : (
            insights !== null && <FocusCard focus={insights.focus} activity={focusActivity} />
          )}
          <BalanceCard
            key={key}
            insights={insights}
            title={title}
            summary={summary}
            proteinTarget={proteinTarget}
            tiles={view !== 'week'}
            processing={
              settings?.processingEnabled === false
                ? null
                : {
                    row: processingRow(processing, key),
                    details:
                      processing === null ? null : (
                        <ProcessingDetails summary={processing} sources={upfSources} />
                      ),
                  }
            }
          />
          <ActivityCard
            scope={view}
            dates={dateRange(range.from, range.to)}
            days={days}
            today={history.today}
            planned={planned}
            comparison={comparison}
          />
          {view === 'week' && (
            <WeekView
              dates={dateRange(range.from, range.to)}
              days={days}
              summary={summary}
              tolerancePct={tolerance}
              gaining={gaining}
              today={history.today}
              planned={planned}
              onOpenDay={onOpenDay}
            />
          )}
          {view === 'month' && (
            <MonthView
              dates={dateRange(range.from, range.to)}
              days={days}
              tolerancePct={tolerance}
              gaining={gaining}
              today={history.today}
              onOpenDay={onOpenDay}
            />
          )}
          {view === 'year' && <MonthList months={months} />}
          {/* The colour legend under the calendar, as under the week days (D-225 draft); not in the year (17.5). */}
          {view === 'month' && <StripeLegend gaining={gaining} />}
        </>
      )}
      <Footer />
    </div>
  );
}

/** Loading state in the final layout (D-157): balance card with bones, then the block for table/calendar/bars. */
function HistorySkeleton({ title }: { title: string | null }) {
  return (
    <Loading className={styles['skeleton']}>
      <section className={styles['card']}>
        {title === null ? <Bone width="40%" height={12} /> : <h2 className={styles['cardTitle']}>{title}</h2>}
        <div className={styles['figures']}>
          <div className={styles['figure']}>
            <Bone width={130} height={36} />
            <Bone width={90} height={12} />
          </div>
          <div className={`${styles['figure'] ?? ''} ${styles['boneRight'] ?? ''}`}>
            <Bone width={96} height={36} />
            <Bone width={72} height={12} />
          </div>
        </div>
        <div className={styles['tiles']}>
          {[0, 1, 2].map((i) => (
            <Bone key={i} height={58} radius="card" />
          ))}
        </div>
      </section>
      <Bone height={240} radius="card" />
    </Loading>
  );
}
