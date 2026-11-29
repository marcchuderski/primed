import { Button } from '@astryxdesign/core/Button';
import { List, ListItem } from '@astryxdesign/core/List';
import { CalendarDays, ChevronDown, Plus, Trophy, WandSparkles } from 'lucide-react';
import { Footer, MacroBar, Marker, TopNav, type Note } from '../kit';

const entries = [
  { title: 'Bolognese · 1 Portion', macros: ['640 kcal', '42 g P', '78 g KH', '16 g F'], time: '13:00' },
  { title: 'Quarkcreme · 200 g', macros: ['134 kcal', '25 g P', '6 g KH', '1 g F'], time: '10:30' },
  { title: 'Körniger Frischkäse · 100 g', macros: ['97 kcal', '19 g P', '4 g KH', '1 g F'], time: '08:10' },
];

export function HeuteScreen() {
  return (
    <div className="screen has-bar">
      <TopNav active="heute" />

      {/* H1 head (D-178): greeting, situational line, chip row */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 className="title-xl">Hey, [Name].</h1>
        <p className="lead">Noch 2½ Stunden bis zu deinem Pre-Workout.</p>
      </div>
      <div className="chip-row">
        <Button
          label="Di, 20.10."
          size="sm"
          variant="secondary"
          className="chip-date no-shrink"
          icon={<CalendarDays size={16} />}
          endContent={<ChevronDown size={14} />}
        />
        <Button
          label="Normal Basketball · 20:00"
          size="sm"
          variant="secondary"
          className="chip-type"
          icon={<Trophy size={16} color="var(--accent-text)" />}
          endContent={<ChevronDown size={14} />}
        />
      </div>

      <div className="bars">
        <MacroBar label="Kalorien" eaten={1092} target={2600} marker={70} />
        <MacroBar label="Protein" eaten={95} target={150} unit="g" marker={70} protein />
        <MacroBar label="Kohlenhydrate" eaten={180} target={350} unit="g" marker={70} />
        <div className="bar-pair">
          <MacroBar label="Fett" eaten={19} target={67} unit="g" small />
          <MacroBar label="Zucker" eaten={21} target={50} unit="g" small />
        </div>
      </div>

      <h2 className="sheet-title" style={{ margin: 0 }}>
        Einträge
      </h2>
      <List hasDividers className="settings-list">
        {entries.map((e) => (
          <ListItem
            key={e.title}
            label={e.title}
            description={
              <>
                {e.macros[0]} · <span className="protein">{e.macros[1]}</span> · {e.macros[2]} · {e.macros[3]}
              </>
            }
            endContent={<span className="muted">{e.time}</span>}
            onClick={() => undefined}
          />
        ))}
      </List>

      <Footer />

      {/* Action bar (D-183) */}
      <div className="action-bar">
        <Button label="Vorschläge" variant="secondary" size="lg" className="no-shrink" icon={<WandSparkles size={18} />} />
        <Button label="Hinzufügen" variant="primary" size="lg" icon={<Plus size={18} />} width="100%" />
      </div>

      <Marker n={1} x={1} y={104} />
      <Marker n={2} x={1} y={196} />
      <Marker n={3} x={1} y={556} />
      <Marker n={4} x={1} y={780} />
    </div>
  );
}

export const heuteNotes: Note[] = [
  {
    kind: 'sync',
    title: 'Kopf H1 statt Datum als Überschrift',
    body: 'Screen 03 zeigt noch „Dienstag, 20. Okt.“ als h1. Beschlossen ist „Hey, [Name].“ + situativer Satz + Datum-Chip und Tagesart-Chip in einer Zeile (D-178, DESIGN §6).',
  },
  {
    kind: 'sync',
    title: 'Chips: Datum mit Rahmen, Tagesart tonal',
    body: 'Datum-Chip auf --surface mit --input-border, Tagesart-Chip tonal mit „…“. Astryx Button size="sm" ist 32 px hoch. Die 44-px-Trefferfläche wurde in D-186 (V1) bewusst verworfen, deshalb bleibt die Optik.',
  },
  {
    kind: 'astryx',
    title: 'Einträge als eine Liste (Astryx List/ListItem)',
    body: 'ListItem bringt Label, Beschreibung, Endinhalt und Tipp-Zustand mit. Es hat zusätzlich swipeActions. Das Wischen mit sichtbarem „Löschen“-Knopf war V5 und ist verworfen (D-186). Gruppieren statt Einzelkarten ist Vorschlag U7 aus dem offenen Taste-Review.',
  },
  {
    kind: 'sync',
    title: 'Aktionsleiste unten, Footer',
    body: '„Vorschläge“ (tonal) und „Hinzufügen“ (Primär, volle Breite) fest am unteren Rand statt Zauberstab und „+“ im Kopf (D-183). Footer mit Version am Ende (D-145), Screen 03 zeigt noch „v0.1“.',
  },
];
