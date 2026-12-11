import { Check, CircleSlash2, Hamburger } from 'lucide-react';
import { Fragment, useEffect, useId, useState, type ReactNode } from 'react';
import type { Day } from '../../api/days.ts';
import { MacroBar } from '../../components/MacroBar/MacroBar.tsx';
import { checkpointSummary, eatenUntil, markerPercent, type Checkpoint } from '../../domain/checkpoint.ts';
import type { DayMarks } from '../../domain/dayMarks.ts';
import { formatInt } from '../../domain/format.ts';
import { formatShortDay } from '../../domain/pastDay.ts';
import type { KcalRating } from '../../domain/rating.ts';
import { fatReference, sumMacros } from '../../domain/targets.ts';
import { formatClock } from '../../domain/time.ts';
import type { EntryMacros } from '../../domain/types.ts';
import styles from './TodayScreen.module.css';

type BarKey = 'kcal' | 'protein' | 'carbs';

const RATING_LABEL: Record<KcalRating, string> = { ok: 'passt', low: 'zu wenig', high: 'über Soll' };

/**
 * The card on Heute (DESIGN.md §6): day balance on past days, the three main bars with checkpoint markers and
 * status symbols (D-227), fat and sugar small, and the checkpoint result (D-205). Tapping a bar shows its details.
 */
export function MacroCard({
  day,
  checkpoint,
  entries,
  eaten,
  rating,
  now,
  proteinDelta,
  marks,
}: {
  day: Day;
  checkpoint: Checkpoint | null;
  entries: EntryMacros[];
  eaten: ReturnType<typeof sumMacros>;
  /** Current minute on the scale of the checkpoint time (see greeting.ts). */
  now: number;
  /** Protein of the entries just added, shown briefly next to the value (D-206). */
  proteinDelta: number | null;
  /** Past days: the rating as in the history (kcal ±tolerance), shown in the head of the card. */
  rating: { status: KcalRating; deviation: number | null } | null;
  /** Status symbols next to the bars (D-227). */
  marks: DayMarks;
}) {
  const [open, setOpen] = useState<BarKey | null>(null);
  const popoverId = useId();

  useEffect(() => {
    if (open === null) {
      return;
    }
    const close = (event: KeyboardEvent | PointerEvent) => {
      if (event instanceof KeyboardEvent && event.key !== 'Escape') {
        return;
      }
      if (event instanceof PointerEvent && (event.target as Element | null)?.closest('[data-macro-bar]')) {
        return;
      }
      setOpen(null);
    };
    document.addEventListener('keydown', close);
    document.addEventListener('pointerdown', close);
    return () => {
      document.removeEventListener('keydown', close);
      document.removeEventListener('pointerdown', close);
    };
  }, [open]);

  const until = checkpoint === null ? null : eatenUntil(entries, checkpoint.time);
  const summary = checkpoint === null || until === null ? null : checkpointSummary(checkpoint, until, now);
  const fatRef = fatReference(day.targets);

  const bars: {
    key: BarKey;
    label: string;
    unit: string;
    target: number;
    eaten: number;
    variant: 'main' | 'protein';
  }[] = [
    {
      key: 'kcal',
      label: 'Kalorien',
      unit: '',
      target: day.targets.kcal,
      eaten: eaten.kcal,
      variant: 'main',
    },
    {
      key: 'protein',
      label: 'Protein',
      unit: 'g',
      target: day.targets.protein,
      eaten: eaten.protein,
      variant: 'protein',
    },
    {
      key: 'carbs',
      label: 'Kohlenhydrate',
      unit: 'g',
      target: day.targets.carbs,
      eaten: eaten.carbs,
      variant: 'main',
    },
  ];

  return (
    <div className={styles['card']}>
      <DayBalance day={day} entryCount={entries.length} rating={rating} />
      {bars.map((bar) => (
        <div key={bar.key} className={styles['barWrap']} data-macro-bar>
          <MacroBar
            label={bar.label}
            eaten={bar.eaten}
            target={bar.target}
            unit={bar.unit}
            variant={bar.variant}
            mark={marks.marks[bar.key] ?? null}
            markRoom={marks.show}
            markerPct={checkpoint === null ? null : markerPercent(checkpoint[bar.key], bar.target)}
            delta={bar.key === 'protein' && proteinDelta !== null ? `+${formatInt(proteinDelta)} g` : null}
            expanded={open === bar.key}
            controls={popoverId}
            onToggle={() => {
              setOpen((current) => (current === bar.key ? null : bar.key));
            }}
          />
          {open === bar.key && (
            <div id={popoverId} className={styles['popover']} role="status">
              <BarDetails
                bar={bar}
                checkpoint={checkpoint}
                until={until}
                title={day.isToday ? 'Heute' : formatShortDay(day.date)}
              />
            </div>
          )}
        </div>
      ))}

      <div className={styles['smallBars']}>
        <MacroBar
          label="Fett"
          eaten={eaten.fat}
          target={fatRef}
          unit="g"
          variant="small"
          approximate
          mark={marks.marks.fat ?? null}
          markRoom={marks.show}
        />
        <MacroBar
          label="Zucker"
          eaten={eaten.sugar}
          target={day.targets.sugar}
          unit="g"
          variant="small"
          approximate
          mark={marks.marks.sugar ?? null}
          markRoom={marks.show}
        />
      </div>

      {summary !== null && (
        // Result instead of instructions (D-205); the mark doubles as the legend for the markers.
        <p className={styles['legend']}>
          <span className={styles['legendMark']} aria-hidden="true" />
          <span className={styles['legendTexts']}>
            <span>{summary.head}</span>
            <span className={`${styles['legendValues'] ?? ''} num`}>
              {summary.parts.map((part, i) => (
                <Fragment key={part.key}>
                  {i > 0 && ' · '}
                  <span className={part.accent ? styles['legendProtein'] : styles['legendValue']}>
                    {part.text}
                  </span>
                </Fragment>
              ))}
            </span>
          </span>
        </p>
      )}
    </div>
  );
}

function BarDetails({
  bar,
  checkpoint,
  until,
  title,
}: {
  bar: { key: BarKey; unit: string; target: number; eaten: number };
  checkpoint: Checkpoint | null;
  until: ReturnType<typeof sumMacros> | null;
  title: string;
}) {
  const unit = bar.unit === '' ? 'kcal' : bar.unit;
  if (checkpoint === null || until === null) {
    const open = bar.target - bar.eaten;
    return (
      <>
        <span className={styles['popTitle']}>{title}</span>
        <span className={`${styles['popMain'] ?? ''} num`}>
          {formatInt(bar.eaten)} von {formatInt(bar.target)} {unit} ·{' '}
          <strong>{open >= 0 ? `noch ${formatInt(open)}` : `${formatInt(-open)} drüber`}</strong>
        </span>
      </>
    );
  }
  const goal = checkpoint[bar.key];
  const eatenUntilCp = until[bar.key];
  const open = goal - eatenUntilCp;
  return (
    <>
      <span className={styles['popTitle']}>Bis {formatClock(checkpoint.time)} · Pre-Workout</span>
      <span className={`${styles['popMain'] ?? ''} num`}>
        {formatInt(eatenUntilCp)} von {formatInt(goal)} {unit} ·{' '}
        <strong>{open > 0 ? `noch ${formatInt(open)}` : 'erreicht'}</strong>
      </span>
      <span className={`${styles['popSub'] ?? ''} num`}>
        Gesamt heute: {formatInt(bar.target)} {unit}
      </span>
    </>
  );
}

/**
 * Head of the card: "nicht (mit)gezählt" (D-180, D-228), Gönnertag (D-216) or, on finished days, the rating with
 * the deviation as in the history. Nothing on the running day.
 */
function DayBalance({
  day,
  entryCount,
  rating,
}: {
  day: Day;
  entryCount: number;
  rating: { status: KcalRating; deviation: number | null } | null;
}) {
  let pill: ReactNode;
  if (day.statsExcluded || (!day.isToday && entryCount === 0)) {
    pill = (
      <span className={`${styles['rating'] ?? ''} ${styles['excluded'] ?? ''}`}>
        <CircleSlash2 size={14} strokeWidth={2.6} aria-hidden="true" />
        {day.statsExcluded ? 'nicht mitgezählt' : 'nicht gezählt'}
      </span>
    );
  } else if (day.flexDay === true) {
    // Targets and bars stay, the pill replaces the rating.
    pill = (
      <span className={`${styles['rating'] ?? ''} ${styles['flex'] ?? ''}`}>
        <Hamburger size={14} strokeWidth={2.4} aria-hidden="true" />
        Gönnertag
      </span>
    );
  } else if (rating !== null) {
    pill = (
      <span className={`${styles['rating'] ?? ''} ${styles[rating.status] ?? ''}`}>
        {rating.status === 'ok' ? (
          <Check size={14} strokeWidth={3} aria-hidden="true" />
        ) : (
          <span aria-hidden="true">{rating.status === 'low' ? '↓' : '↑'}</span>
        )}
        {RATING_LABEL[rating.status]}
        {rating.deviation !== null && (
          <span className={styles['ratingPct']}>
            {rating.deviation > 0 ? '+' : rating.deviation < 0 ? '−' : '±'}
            {Math.abs(rating.deviation)} %
          </span>
        )}
      </span>
    );
  } else {
    return null;
  }
  return (
    <div className={styles['ratingHead']}>
      <span className={styles['ratingLabel']}>Tagesbilanz</span>
      {pill}
    </div>
  );
}
