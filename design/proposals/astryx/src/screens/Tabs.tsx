import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { List, ListItem } from '@astryxdesign/core/List';
import { Card } from '@astryxdesign/core/Card';
import { Badge } from '@astryxdesign/core/Badge';
import { Table, useTableStickyColumns, type TableColumn } from '@astryxdesign/core/Table';
import { TextInput } from '@astryxdesign/core/TextInput';
import { ArrowDown, ArrowUp, Check, ChefHat, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Footer, Marker, TopNav, type Note } from '../kit';

/* ---------- V5 · Essen · Gerichte (Screen 10) ---------- */

const dishes = [
  { name: 'Bolognese', meta: 'gekocht So, 18.10. · pro Portion', left: '3 von 4', m: ['640', '42 g', '78 g', '16 g'] },
  { name: 'Hähnchen-Curry', meta: 'gekocht So, 18.10. · pro Portion', left: '2 von 3', m: ['590', '45 g', '62 g', '14 g'] },
];

export function EssenScreen() {
  return (
    <div className="screen">
      <TopNav active="essen" />
      <h1 className="title-xl">Essen</h1>
      <SegmentedControl label="Ansicht" value="gerichte" onChange={() => undefined} layout="fill">
        <SegmentedControlItem value="gerichte" label="Gerichte" />
        <SegmentedControlItem value="bibliothek" label="Bibliothek" />
      </SegmentedControl>
      <Button label="Neues Gericht kochen" variant="secondary" size="lg" icon={<ChefHat size={18} />} className="dashed" width="100%" />
      {dishes.map((d) => (
        <Card key={d.name} padding={4}>
          <div className="dish">
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div>
                <strong style={{ fontSize: 16 }}>{d.name}</strong>
                <div className="muted" style={{ fontSize: 13 }}>
                  {d.meta}
                </div>
              </div>
              <strong style={{ fontSize: 13 }}>{d.left}</strong>
            </div>
            <div className="macro-row">
              <span>
                <strong>{d.m[0]}</strong>kcal
              </span>
              <span className="p">
                <strong>{d.m[1]}</strong>Protein
              </span>
              <span>
                <strong>{d.m[2]}</strong>KH
              </span>
              <span>
                <strong>{d.m[3]}</strong>Fett
              </span>
            </div>
          </div>
        </Card>
      ))}
      <List className="settings-list">
        <ListItem label="Archiv" endContent={<span className="muted" style={{ fontSize: 13 }}>vergangene Gerichte ›</span>} onClick={() => undefined} />
      </List>
      <Footer />
      <Marker n={1} x={1} y={176} />
      <Marker n={2} x={1} y={120} />
      <Marker n={3} x={1} y={760} />
    </div>
  );
}

export const essenNotes: Note[] = [
  {
    kind: 'sync',
    title: 'Segment „Gerichte · Bibliothek“',
    body: 'Screen 10 und 11 heißen noch „Vorrat“ (Segment und Dateiname), Screen 12 hat den Button „In den Vorrat“. Seit D-118 heißt es „Gerichte“.',
  },
  {
    kind: 'open',
    title: 'Doppelter Titel',
    body: 'Tab „Essen“ und darunter die h1 „Essen“. Das ist Befund U3 aus dem Taste-Review und noch nicht entschieden. Hier bleibt der Titel, damit nichts vorweggenommen wird.',
  },
  {
    kind: 'sync',
    title: 'Footer auch auf Essen',
    body: 'D-145: Footer am Ende von Heute, Essen, Verlauf, Menü und allen Einstellungsseiten. In den Screens hat ihn nur Heute.',
  },
];

/* ---------- V6 · Verlauf · Woche (Screen 13) ---------- */

type Row = {
  id: string;
  label: string;
  mo: string;
  di: string;
  mi: string;
  do: string;
  fr: string;
  sum: string;
};

const rows: Row[] = [
  { id: 'type', label: 'Tagesart', mo: 'Ruhe', di: 'Basket.', mi: 'Ruhe', do: 'Basket.', fr: 'Fitness', sum: '' },
  { id: 'kcal', label: 'kcal', mo: '1.960', di: '2.540', mi: '2.180', do: '2.610', fr: '2.590', sum: '11.880' },
  { id: 'p', label: 'Protein', mo: '148', di: '152', mi: '131', do: '155', fr: '149', sum: 'Ø 147' },
  { id: 'kh', label: 'KH', mo: '195', di: '340', mi: '215', do: '362', fr: '298', sum: '1.410' },
  { id: 'fat', label: 'Fett', mo: '58', di: '70', mi: '78', do: '66', fr: '61', sum: '333' },
];

const days: Array<[keyof Row, string]> = [
  ['mo', 'Mo 12.'],
  ['di', 'Di 13.'],
  ['mi', 'Mi 14.'],
  ['do', 'Do 15.'],
  ['fr', 'Fr 16.'],
  ['sum', 'Σ Woche'],
];

const columns: TableColumn<Row>[] = [
  { key: 'label', header: '', renderCell: (r) => <strong>{r.label}</strong> },
  ...days.map(
    ([key, header]): TableColumn<Row> => ({
      key,
      header,
      renderCell: (r) => <span className={r.id === 'p' ? 'protein' : undefined}>{r[key]}</span>,
    }),
  ),
];

export function VerlaufScreen() {
  const sticky = useTableStickyColumns<Row>({ startKeys: ['label'] });
  return (
    <div className="screen">
      <TopNav active="verlauf" />
      <h1 className="title-xl">Verlauf</h1>
      <SegmentedControl label="Zeitraum" value="woche" onChange={() => undefined} layout="fill">
        <SegmentedControlItem value="woche" label="Woche" />
        <SegmentedControlItem value="monat" label="Monat" />
        <SegmentedControlItem value="jahr" label="Jahr" />
      </SegmentedControl>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton label="Vorherige Woche" icon={<ChevronLeft size={20} />} variant="secondary" />
        <div style={{ textAlign: 'center' }}>
          <strong>KW 42</strong>
          <div className="muted" style={{ fontSize: 13 }}>
            12.–18. Oktober
          </div>
        </div>
        <IconButton label="Nächste Woche" icon={<ChevronRight size={20} />} variant="secondary" />
      </div>
      <Card padding={4}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div>
              <span className="big-num" style={{ fontSize: 36 }}>
                −210
              </span>{' '}
              <span className="muted">kcal</span>
              <div className="muted" style={{ fontSize: 13 }}>
                leichtes Defizit
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span className="big-num protein" style={{ fontSize: 36 }}>
                145
              </span>{' '}
              <span className="muted">g</span>
              <div className="muted" style={{ fontSize: 13 }}>
                Ø Protein / 150
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <Badge variant="success" icon={<Check size={14} />} label="5 im Rahmen" />
            <Badge variant="warning" icon={<ArrowDown size={14} />} label="1 unter Soll" />
            <Badge variant="error" icon={<ArrowUp size={14} />} label="1 über Soll" />
          </div>
        </div>
      </Card>
      <div className="week-table">
        <Table<Row> data={rows} columns={columns} idKey="id" density="compact" plugins={{ sticky }} />
      </div>
      <Footer />
      <Marker n={1} x={1} y={430} />
      <Marker n={2} x={1} y={530} />
      <Marker n={3} x={1} y={130} />
    </div>
  );
}

export const verlaufNotes: Note[] = [
  {
    kind: 'new',
    title: 'Status als Pills statt drei getönter Kacheln',
    body: 'Astryx Badge mit Symbol und Text (✓ ↓ ↑, DESIGN §10 bleibt erfüllt). Das nimmt Taste-Befund U4 auf. Es ändert die Bilanzkarte aus DESIGN §6 („drei getrennte Status-Kacheln“), deshalb deine Entscheidung.',
  },
  {
    kind: 'new',
    title: 'Erste Spalte bleibt beim Scrollen stehen',
    body: 'Die Wochentabelle scrollt horizontal, dabei verschwinden die Zeilennamen (in der App gibt es kein sticky). Astryx Table hat dafür useTableStickyColumns. Die Plugin-Schatten müssten auf „keine harten Schatten“ geprüft werden.',
  },
  {
    kind: 'open',
    title: 'Schriftgrößen 10/11 px in der Tabelle',
    body: 'Mindestens 12 px (C2) ist in D-186 verworfen. Astryx Table compact nutzt die Theme-Größe (hier 13 px). Wer Astryx übernimmt, müsste die alten Größen bewusst nachstellen oder D-186 neu öffnen.',
  },
];

/* ---------- V7 · Menü (Screen 16) ---------- */

const settings = [
  ['Tagesarten & Sollwerte', '5 Stufen · kcal, Protein, KH'],
  ['Wochenvorlage', 'Di + Do Basketball 20:00'],
  ['Checkpoints', 'Bis 2 h vor Training, höchstens 70 %'],
  ['Bewertung', 'Toleranz ±5 %'],
  ['Shakes', 'Milch 1,5 % · Wasser · 30 g Pulver'],
  ['Verarbeitungsgrad von Lebensmitteln (NOVA)', 'Analyse im Verlauf an'],
  ['KI-Funktionen', 'Foto + KI an'],
];

export function MenueScreen() {
  return (
    <div className="screen">
      <div className="top-nav">
        <h1 className="title-xl">Menü</h1>
        <IconButton label="Menü schließen" icon={<X size={20} />} variant="secondary" />
      </div>
      <List className="settings-list">
        <ListItem label="[Display-Name]" description="@[username] · Profil bearbeiten" onClick={() => undefined} endContent={<ChevronRight size={18} />} />
      </List>
      <p className="group-label">Darstellung</p>
      <SegmentedControl label="Darstellung" value="hell" onChange={() => undefined} layout="fill">
        <SegmentedControlItem value="system" label="System" />
        <SegmentedControlItem value="hell" label="Hell" />
        <SegmentedControlItem value="dunkel" label="Dunkel" />
      </SegmentedControl>
      <p className="group-label">Einstellungen</p>
      <List hasDividers className="settings-list">
        {settings.map(([name, meta]) => (
          <ListItem key={name} label={name} description={meta} onClick={() => undefined} endContent={<ChevronRight size={18} />} />
        ))}
      </List>
      <List className="settings-list">
        <ListItem label="Changelog" onClick={() => undefined} endContent={<ChevronRight size={18} />} />
      </List>
      <Button label="Abmelden" variant="secondary" size="lg" width="100%" />
      <Footer />
      <Marker n={1} x={1} y={320} />
      <Marker n={2} x={1} y={462} />
      <Marker n={3} x={1} y={816} />
    </div>
  );
}

export const menueNotes: Note[] = [
  {
    kind: 'sync',
    title: 'Einstellungsliste wie in der App',
    body: 'Screen 16 zeigt noch „Vorschläge · Shake-Schwellen“ und kennt NOVA (D-190, D-195), KI-Funktionen (D-197) und Changelog nicht. Reihenfolge und Texte hier aus MenuScreen.tsx.',
  },
  {
    kind: 'sync',
    title: 'Checkpoint-Text nach D-188',
    body: 'Screen 16 sagt „Bis 3 h vor Training: 70 %“. Seit D-188 gilt Checkpoint − 2 h nach Bedarf, die App zeigt „Bis 2 h vor Training, höchstens 70 %“.',
  },
  {
    kind: 'sync',
    title: 'Footer im Menü',
    body: 'D-145 verlangt den Footer auch im Menü. Er fehlt in Screen 16.',
  },
];

/* ---------- V8 · Login (Screen 02) ---------- */

export function LoginScreen() {
  return (
    <div className="screen" style={{ paddingBottom: 32 }}>
      <div style={{ marginTop: 40, display: 'flex', flexDirection: 'column', gap: 6 }}>
        <span className="big-num" style={{ fontSize: 34, letterSpacing: '-0.05em' }}>
          <span style={{ color: 'var(--accent)' }}>p</span>rimed
        </span>
        <span className="big-num" style={{ fontSize: 24, color: 'var(--accent-text)' }}>
          Primed for performance.
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 className="title-xl">Willkommen zurück.</h1>
        <p className="lead">Melde dich an und mach da weiter, wo du aufgehört hast.</p>
      </div>
      <TextInput label="Username" value="" placeholder="[username]" onChange={() => undefined} autoComplete="username" />
      <TextInput label="Passwort" value="" onChange={() => undefined} type="password" autoComplete="current-password" />
      <div style={{ marginTop: 'auto' }}>
        <Button label="Einloggen" variant="primary" size="lg" width="100%" />
      </div>
      <Marker n={1} x={1} y={128} />
      <Marker n={2} x={1} y={330} />
    </div>
  );
}

export const loginNotes: Note[] = [
  {
    kind: 'sync',
    title: 'Claim „Primed for performance.“',
    body: 'DESIGN §11 und die App zeigen den Claim unter dem Lockup (24 px, --accent-text). Screen 02 hat ihn nicht. Das Lockup ist hier nur angedeutet, das echte Zeichen kommt aus design/brand/.',
  },
  {
    kind: 'astryx',
    title: 'TextInput mit Label, Fehlerstatus und Autofill',
    body: 'Astryx TextInput setzt Label, aria-Verknüpfung und Statusmeldung selbst. Primed hat dafür eine eigene TextField-Komponente. Ein Mehrwert entsteht nur, wenn man mehr als die Felder übernimmt.',
  },
];
