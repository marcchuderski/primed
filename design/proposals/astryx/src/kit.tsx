import type { ReactNode } from 'react';
import { Theme } from '@astryxdesign/core/theme';
import { TabList, Tab } from '@astryxdesign/core/TabList';
import { IconButton } from '@astryxdesign/core/IconButton';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';
import { Menu, X } from 'lucide-react';
import { primedTheme } from './theme';

export type Mode = 'light' | 'dark';

/** 390 × 844 frame. `data-theme` drives tokens.css, `Theme` drives Astryx. */
export function Phone({ mode, children }: { mode: Mode; children: ReactNode }) {
  return (
    <div className="phone" data-theme={mode}>
      <Theme theme={primedTheme} mode={mode}>
        {children}
      </Theme>
    </div>
  );
}

/** Numbered marker matching the notes list. Position in px inside the phone. */
export function Marker({ n, x, y }: { n: number; x: number; y: number }) {
  return (
    <span className="marker" style={{ left: x, top: y }} aria-hidden="true">
      {n}
    </span>
  );
}

export type NoteKind = 'sync' | 'new' | 'astryx' | 'open';

export interface Note {
  title: string;
  body: ReactNode;
  kind: NoteKind;
}

const kindLabel: Record<NoteKind, string> = {
  sync: 'Doku-Abgleich',
  new: 'Neu · Entscheidung',
  astryx: 'Astryx',
  open: 'Offen (Taste-Review)',
};

/** One proposal: light and dark phone plus the numbered notes. */
export function Proposal(props: {
  id: string;
  title: string;
  reference: string;
  notes: Note[];
  screen: (mode: Mode) => ReactNode;
}) {
  return (
    <section className="proposal" id={props.id}>
      <div className="phones">
        {(['light', 'dark'] as const).map((mode) => (
          <div className="phone-col" key={mode}>
            <span className="phone-caption">{mode === 'light' ? 'Hell · Sand & Glut' : 'Dunkel · Night Court'}</span>
            <Phone mode={mode}>{props.screen(mode)}</Phone>
          </div>
        ))}
      </div>
      <div className="notes">
        <h2>{props.title}</h2>
        <p className="ref">{props.reference}</p>
        <ol>
          {props.notes.map((note, i) => (
            <li key={note.title}>
              <span className="num">{i + 1}</span>
              <div>
                <strong>{note.title}</strong>
                <span className={`tag ${note.kind === 'new' ? 'tag-new' : note.kind === 'astryx' ? 'tag-astryx' : ''}`}>
                  {kindLabel[note.kind]}
                </span>
                <p>{note.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function TopNav({ active }: { active: 'heute' | 'essen' | 'verlauf' }) {
  return (
    <div className="top-nav">
      <TabList value={active} onChange={() => undefined} aria-label="Bereiche">
        <Tab value="heute" label="Heute" />
        <Tab value="essen" label="Essen" />
        <Tab value="verlauf" label="Verlauf" />
      </TabList>
      <IconButton label="Menü" icon={<Menu size={20} strokeWidth={2.2} />} variant="secondary" />
    </div>
  );
}

export function Footer() {
  return (
    <footer className="footer">
      <span className="wordmark">primed</span>
      <span>v2.0.1 · Bereit für heute.</span>
    </footer>
  );
}

/** Static sheet in the frame. Title left (22 px), close top right (DESIGN.md §6). */
export function SheetFrame(props: {
  title: ReactNode;
  subtitle?: ReactNode;
  tone?: 'surface' | 'bg';
  children: ReactNode;
}) {
  return (
    <>
      <div className="scrim" />
      <div className={`sheet ${props.tone === 'bg' ? 'tone-bg' : ''}`}>
        <div className="grabber" />
        <div className="sheet-head">
          <div>
            <h2 className="sheet-title">{props.title}</h2>
            {props.subtitle !== undefined && <div className="muted" style={{ fontSize: 13 }}>{props.subtitle}</div>}
          </div>
          <IconButton label="Schließen" icon={<X size={20} strokeWidth={2.2} />} variant="secondary" />
        </div>
        {props.children}
      </div>
    </>
  );
}

/**
 * Macro bar. `astryx` renders the Astryx ProgressBar (marks = training
 * marker); the default renders Primed's own bar for comparison.
 */
export function MacroBar(props: {
  label: string;
  eaten: number;
  target: number;
  unit?: string;
  marker?: number;
  protein?: boolean;
  small?: boolean;
  astryx?: boolean;
}) {
  const pct = Math.min(100, (props.eaten / props.target) * 100);
  const fmt = (n: number) => n.toLocaleString('de-DE');
  return (
    <div>
      <div className="bar-head" style={props.small ? { fontSize: 13 } : undefined}>
        <span className={props.protein ? 'protein' : undefined} style={{ fontWeight: props.small ? 500 : 600 }}>
          {props.label}
        </span>
        <span>
          <strong>{fmt(props.eaten)}</strong>{' '}
          <span className="muted">
            / {props.small ? '~' : ''}
            {fmt(props.target)}
            {props.unit !== undefined ? ` ${props.unit}` : ''}
          </span>
        </span>
      </div>
      {props.astryx === true ? (
        <ProgressBar
          label={props.label}
          isLabelHidden
          value={pct}
          variant={props.protein ? 'accent' : 'neutral'}
          marks={props.marker !== undefined ? [{ value: props.marker, label: 'Ziel bis Training' }] : undefined}
        />
      ) : (
        <div
          className={`bar ${props.small ? 'small' : ''} ${props.protein ? 'is-protein' : ''}`}
          role="img"
          aria-label={`${props.label}: ${fmt(props.eaten)} von ${fmt(props.target)}`}
        >
          <div className="fill" style={{ width: `${pct}%` }} />
          {props.marker !== undefined && <div className="tick" style={{ left: `${props.marker}%` }} />}
        </div>
      )}
    </div>
  );
}
