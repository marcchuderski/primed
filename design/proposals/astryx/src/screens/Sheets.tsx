import { Button } from '@astryxdesign/core/Button';
import { IconButton } from '@astryxdesign/core/IconButton';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { List, ListItem } from '@astryxdesign/core/List';
import { Card } from '@astryxdesign/core/Card';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Camera, Check, ChevronLeft, Minus, Plus, ScanBarcode, Search } from 'lucide-react';
import { Marker, SheetFrame, type Note } from '../kit';

/* ---------- V2 · Hinzufügen (Screen 04) ---------- */

export function HinzufuegenScreen() {
  return (
    <div className="screen">
      <SheetFrame title="Hinzufügen">
        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ flex: 1 }}>
            <TextInput
              label="Lebensmittel suchen"
              isLabelHidden
              placeholder="Suchen …"
              value=""
              onChange={() => undefined}
              startIcon={<Search size={18} />}
            />
          </div>
          <IconButton label="Barcode scannen" icon={<ScanBarcode size={20} />} variant="primary" />
          <IconButton label="Mit Foto und KI erfassen" icon={<Camera size={20} />} variant="secondary" />
        </div>

        <p className="group-label">Gerichte</p>
        <div className="grid-2">
          {[
            ['Bolognese', '640 kcal', '42 g P', '3 übrig'],
            ['Hähnchen-Curry', '590 kcal', '45 g P', '2 übrig'],
          ].map(([name, kcal, p, left]) => (
            <Card key={name} padding={3}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
                <strong style={{ fontSize: 15 }}>{name}</strong>
                <span className="muted">
                  {kcal} · <span className="protein">{p}</span>
                </span>
                <span className="muted">{left}</span>
              </div>
            </Card>
          ))}
        </div>

        <p className="group-label">Shakes</p>
        <div style={{ display: 'flex', gap: 8 }}>
          <Button label="Groß" size="sm" variant="secondary" />
          <Button label="Klein 1,5 %" size="sm" variant="secondary" />
          <Button label="Klein 3,5 %" size="sm" variant="secondary" />
        </div>

        <p className="group-label">Häufig um diese Zeit</p>
        <List hasDividers className="settings-list">
          {[
            ['Proteinriegel', '163 kcal', '23 g P', '1 Stück'],
            ['Quarkcreme', '134 kcal', '25 g P', '200 g'],
          ].map(([name, kcal, p, amount]) => (
            <ListItem
              key={name}
              label={name}
              description={
                <>
                  {kcal} · <span className="protein">{p}</span> · {amount}
                </>
              }
              endContent={<IconButton label={`${name ?? ''} hinzufügen`} icon={<Plus size={18} />} size="sm" variant="secondary" />}
            />
          ))}
        </List>
      </SheetFrame>
      <Marker n={1} x={1} y={434} />
      <Marker n={2} x={368} y={372} />
      <Marker n={3} x={1} y={340} />
    </div>
  );
}

export const hinzufuegenNotes: Note[] = [
  {
    kind: 'sync',
    title: '„Gerichte“ statt „Vorrat“',
    body: 'Screen 04 zeigt noch den Abschnitt „Vorrat“. Seit D-118 heißt er „Gerichte“, so steht es auch in der App (AddSheet).',
  },
  {
    kind: 'sync',
    title: 'Kamera-Knopf für Foto + KI',
    body: 'Seit Version 2.0 steht neben „Barcode scannen“ ein Kamera-Knopf (D-197, KI-Badge D-200). Er fehlt in Screen 04 und in DESIGN §11.',
  },
  {
    kind: 'astryx',
    title: 'Sheet: statisch nachgebaut, echtes BottomSheet in der Live-Demo',
    body: 'Astryx BottomSheet kann Ziehen zum Schließen, Snap-Punkte und Fokus-Rückgabe. Es animiert aber auch das Schließen. Das widerspricht D-155 (Schließen ohne Animation) und müsste überschrieben werden. Unten in der Live-Demo ausprobieren.',
  },
];

/* ---------- V3 · Menge (Screen 06) ---------- */

export function MengeScreen() {
  return (
    <div className="screen">
      <div className="scrim" />
      <div className="sheet" style={{ gap: 14 }}>
        <div className="grabber" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <IconButton label="Zurück" icon={<ChevronLeft size={20} />} variant="secondary" />
          <div>
            <strong style={{ fontSize: 16 }}>Erdnussbutter</strong>
            <div className="muted" style={{ fontSize: 13 }}>
              Snacks · pro 100 g
            </div>
          </div>
        </div>

        <Card padding={4}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <SegmentedControl label="Einheit" value="EL" onChange={() => undefined} layout="fill" size="sm">
              <SegmentedControlItem value="g" label="g" />
              <SegmentedControlItem value="ml" label="ml" isDisabled />
              <SegmentedControlItem value="EL" label="EL" />
              <SegmentedControlItem value="TL" label="TL" />
              <SegmentedControlItem value="Packung" label="Packung" />
            </SegmentedControl>
            <div className="amount">
              <IconButton label="Weniger" icon={<Minus size={20} />} variant="secondary" size="lg" />
              <span className="big-num">
                <span className="value">2</span>
                <span className="unit">EL</span>
              </span>
              <IconButton label="Mehr" icon={<Plus size={20} />} variant="secondary" size="lg" />
            </div>
            <div className="muted" style={{ textAlign: 'center', fontSize: 13 }}>
              2 EL = 30 g · 1 EL = 15 g
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
              <Button label="1 EL" size="sm" variant="secondary" />
              <Button label="2 EL" size="sm" variant="primary" />
              <Button label="3 EL" size="sm" variant="secondary" />
            </div>
            <div className="macro-row" style={{ textAlign: 'center' }}>
              <span>
                <strong>180</strong>kcal
              </span>
              <span className="p">
                <strong>8 g</strong>Protein
              </span>
              <span>
                <strong>4 g</strong>KH
              </span>
              <span>
                <strong>15 g</strong>Fett
              </span>
            </div>
          </div>
        </Card>

        <p className="group-label">Uhrzeit</p>
        <div className="wheel">
          <div className="col">
            <span>13</span>
            <strong>14</strong>
            <span>15</span>
          </div>
          <strong>:</strong>
          <div className="col">
            <span>15</span>
            <strong>30</strong>
            <span>45</span>
          </div>
          <Button label="Jetzt" size="sm" variant="secondary" />
        </div>

        <Button label="Hinzufügen · 14:30" variant="primary" size="lg" width="100%" />
      </div>
      <Marker n={1} x={1} y={388} />
      <Marker n={2} x={1} y={440} />
      <Marker n={3} x={1} y={640} />
    </div>
  );
}

export const mengeNotes: Note[] = [
  {
    kind: 'sync',
    title: 'Nur passende Einheiten aktiv',
    body: 'Bei einem Produkt pro 100 g sind g, EL, TL und Packung aktiv, ml nicht (DESIGN §6). Screen 06 zeigt alle fünf als aktiv. Astryx SegmentedControlItem hat isDisabled dafür.',
  },
  {
    kind: 'sync',
    title: 'Kompakte Maße aus D-163',
    body: 'Zahl 52 px, Einheit 22 px, −/+ 44 px. Screen 06 hat noch die alten Maße (68 px, −/+ 52 px). Astryx IconButton size="lg" ist 44 px hoch und passt genau.',
  },
  {
    kind: 'astryx',
    title: 'Uhrzeit-Rad bleibt eigene Komponente',
    body: 'Astryx hat TimeInput (Eingabefeld) und kein Scroll-Rad wie beim iOS-Wecker. Das Rad mit 15-Minuten-Schritten (DESIGN §6) müsste Primed weiter selbst bauen.',
  },
];

/* ---------- V4 · Tagesart (Screen 08) ---------- */

export function TagesartScreen() {
  return (
    <div className="screen">
      <SheetFrame title="Tagesart" subtitle="Dienstag · aus Wochenvorlage">
        <List hasDividers className="settings-list">
          <ListItem
            label="Normal · Basketball"
            description="2.600 kcal · 350 g KH"
            isSelected
            endContent={<Check size={20} color="var(--accent-text)" />}
          />
        </List>
        <Button label="Auswahl ändern" variant="ghost" size="sm" />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <p className="group-label">Training um</p>
            <div className="wheel" style={{ gridTemplateColumns: '1fr auto 1fr' }}>
              <div className="col">
                <span>19</span>
                <strong>20</strong>
                <span>21</span>
              </div>
              <strong>:</strong>
              <div className="col">
                <span>45</span>
                <strong>00</strong>
                <span>15</span>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <p className="group-label">Dauer</p>
            <div className="grid-2" style={{ height: 96, gridAutoRows: '1fr' }}>
              {['30', '60', '90', '120'].map((m) => (
                <Button key={m} label={`${m} min`} size="sm" variant={m === '90' ? 'primary' : 'secondary'} width="100%" className="no-shrink" />
              ))}
            </div>
          </div>
        </div>

        <Button label="Übernehmen" variant="primary" size="lg" width="100%" />
      </SheetFrame>
      <Marker n={1} x={368} y={512} />
      <Marker n={2} x={368} y={640} />
    </div>
  );
}

export const tagesartNotes: Note[] = [
  {
    kind: 'sync',
    title: 'Trainingstag: Liste klappt zur Auswahl zusammen',
    body: 'Ist eine Trainings-Tagesart gewählt, zeigt die Liste nur die Auswahl plus „Auswahl ändern“, damit die Trainingszeit ins Blickfeld rückt (DESIGN §6). Screen 08 zeigt noch alle fünf Tagesarten.',
  },
  {
    kind: 'sync',
    title: 'Dauer 30 · 60 · 90 · 120 als 2×2-Raster',
    body: 'Gleich hoch wie das Uhrzeit-Rad (96 px), laut DESIGN §6. Screen 08 zeigt drei Pills (60, 90, 120) ohne Raster.',
  },
];
