import { useState } from 'react';
import { Theme } from '@astryxdesign/core/theme';
import { Button } from '@astryxdesign/core/Button';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { Switch } from '@astryxdesign/core/Switch';
import { MacroBar, Proposal } from './kit';
import { primedTheme } from './theme';
import { HeuteScreen, heuteNotes } from './screens/Heute';
import {
  HinzufuegenScreen,
  hinzufuegenNotes,
  MengeScreen,
  mengeNotes,
  TagesartScreen,
  tagesartNotes,
} from './screens/Sheets';
import {
  EssenScreen,
  essenNotes,
  LoginScreen,
  loginNotes,
  MenueScreen,
  menueNotes,
  VerlaufScreen,
  verlaufNotes,
} from './screens/Tabs';

const fit: Array<[string, string, string, string]> = [
  ['Text-Tabs oben (D-024)', 'TabList / Tab', 'gut', 'Unterstrich in Akzent über --color-accent.'],
  ['Button primär / tonal', 'Button primary / secondary', 'gut', 'Höhen sm 32 · md 36 · lg 44 px. Kürzt Beschriftungen ab, dafür ist eine Klasse nötig.'],
  ['Segment-Schalter', 'SegmentedControl', 'gut', 'isDisabled pro Segment deckt „nur passende Einheiten“ ab.'],
  ['Listeneintrag', 'List / ListItem', 'gut', 'Bringt swipeActions mit. „Wischen löscht“ mit Dialog (D-052) bleibt eigene Logik. Kürzt lange Titel ab („Verarbeitungsgrad … (NO…“), die App bricht um.'],
  ['Bottom-Sheet', 'BottomSheet', 'mit Anpassung', 'Ziehen zum Schließen ist vorhanden. Animiertes Schließen widerspricht D-155, feste Kopf- und Fußbereiche (D-142) prüfen.'],
  ['Makro-Balken mit Trainings-Marker', 'ProgressBar (marks)', 'schwach', 'marks zeichnet Teilstriche, keinen 3-px-Marker in Kontrastfarbe. Überschritten-Zustand mit „+180“ fehlt. Eigener Balken bleibt nötig.'],
  ['Skeleton (D-157)', 'Skeleton', 'mit Anpassung', 'Pulst nur über die Deckkraft (in 10 Stufen, nicht weich) und ist bei Reduced Motion statisch, passt also zu D-157. Die Doku nennt es „Schimmer“, der Code hat keinen Verlauf. Abweichungen: 1 s Startverzögerung, Takt aus --duration-medium-max statt 1,4 s, Fläche aus --color-skeleton (hier auf --tonal gesetzt).'],
  ['Uhrzeit-Rad (15 min)', 'TimeInput', 'fehlt', 'Kein Scroll-Rad. Eigene Wheel-Komponente bleibt.'],
  ['Stepper-Liste (Produkt anlegen)', 'NumberInput (hasNumberSteppers)', 'mit Anpassung', 'Schrittweite pro Feld geht über step. Die Optik (−/+ rund, Zahl groß) müsste nachgestellt werden.'],
  ['Status-Pill ✓ ↓ ↑', 'Badge success / warning / error', 'gut', 'Ohne Anpassung kräftiges Grün/Gelb/Rot (Ampel, DESIGN §3 verbietet das). Mit Tokens auf die Terrakotta-Statusfarben umgestellt. Die Rollennamen („error“) passen nicht zu „über Soll ist kein Fehler“.'],
  ['Wochentabelle', 'Table + useTableStickyColumns', 'gut', 'Erste Spalte bleibt stehen. Schatten der Plugins prüfen.'],
  ['Icons', 'lucide-react (eigene Instanz)', 'gut', 'Astryx-Komponenten nehmen ReactNode-Icons, Lucide bleibt (D-026).'],
];

export function App() {
  const [markers, setMarkers] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <Theme theme={primedTheme} mode="system">
      <main className={`board ${markers ? '' : 'hide-markers'}`}>
        <header className="board-head">
          <h1>Astryx-Vorschläge</h1>
          <p>
            Alle 20 Referenz-Screens unter <code>design/screens/</code> geprüft. Die Korrekturen sind hier mit der
            React-Bibliothek Astryx (<code>@astryxdesign/core</code> 0.7.17, Meta, MIT) nachgebaut, mit einem Primed-Theme, das
            nur auf <code>design/tokens.css</code> zeigt.
          </p>
          <p>
            <strong>Doku-Abgleich</strong> = schon entschieden, nur die Referenz ist veraltet. <strong>Neu</strong> = braucht
            deine Entscheidung. <strong>Astryx</strong> = Befund zur Bibliothek selbst. Befunde im README.
          </p>
          <div style={{ marginTop: 12 }}>
            <Switch label="Markierungen zeigen" value={markers} onChange={setMarkers} />
          </div>
          <nav className="board-nav" aria-label="Vorschläge">
            <a href="#heute">V1 Heute</a>
            <a href="#hinzufuegen">V2 Hinzufügen</a>
            <a href="#menge">V3 Menge</a>
            <a href="#tagesart">V4 Tagesart</a>
            <a href="#essen">V5 Essen</a>
            <a href="#verlauf">V6 Verlauf</a>
            <a href="#menue">V7 Menü</a>
            <a href="#login">V8 Login</a>
            <a href="#eignung">Astryx-Eignung</a>
          </nav>
        </header>

        <Proposal id="heute" title="V1 · Heute" reference="Referenz: Screen 03 · D-145, D-178, D-183, D-184" notes={heuteNotes} screen={() => <HeuteScreen />} />
        <Proposal id="hinzufuegen" title="V2 · Hinzufügen" reference="Referenz: Screen 04 · D-118, D-197, D-200" notes={hinzufuegenNotes} screen={() => <HinzufuegenScreen />} />
        <Proposal id="menge" title="V3 · Menge" reference="Referenz: Screen 06 (gleiches Muster Screen 17) · D-163" notes={mengeNotes} screen={() => <MengeScreen />} />
        <Proposal id="tagesart" title="V4 · Tagesart" reference="Referenz: Screen 08 · DESIGN §6" notes={tagesartNotes} screen={() => <TagesartScreen />} />
        <Proposal id="essen" title="V5 · Essen · Gerichte" reference="Referenz: Screens 10–12 · D-118, D-145" notes={essenNotes} screen={() => <EssenScreen />} />
        <Proposal id="verlauf" title="V6 · Verlauf · Woche" reference="Referenz: Screens 13–15 · DESIGN §6, D-186" notes={verlaufNotes} screen={() => <VerlaufScreen />} />
        <Proposal id="menue" title="V7 · Menü" reference="Referenz: Screen 16 · D-145, D-188, D-190, D-195, D-197" notes={menueNotes} screen={() => <MenueScreen />} />
        <Proposal id="login" title="V8 · Login" reference="Referenz: Screen 02 · DESIGN §11" notes={loginNotes} screen={() => <LoginScreen />} />

        <section id="eignung" className="notes" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2>Astryx-Eignung</h2>
          <p className="ref">Welche Primed-Bausteine Astryx abdeckt. Nur zur Einordnung, Astryx ist für die App nicht beschlossen.</p>
          <div style={{ overflowX: 'auto' }}>
            <table className="fit-table">
              <thead>
                <tr>
                  <th>Primed</th>
                  <th>Astryx</th>
                  <th>Passung</th>
                  <th>Anmerkung</th>
                </tr>
              </thead>
              <tbody>
                {fit.map(([primed, astryx, grade, note]) => (
                  <tr key={primed}>
                    <td>{primed}</td>
                    <td>
                      <code>{astryx}</code>
                    </td>
                    <td>{grade}</td>
                    <td>{note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="live-demo" style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <strong>Live: Astryx BottomSheet</strong>
              <span className="muted" style={{ fontSize: 14 }}>
                Am Griff nach unten ziehen schließt das Sheet. Achte auf die Schließ-Animation (vgl. D-155).
              </span>
              <div>
                <Button label="Sheet öffnen" variant="primary" onClick={() => setSheetOpen(true)} />
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <strong>Balken: Primed (oben) und Astryx ProgressBar mit marks (unten)</strong>
              <MacroBar label="Protein" eaten={95} target={150} unit="g" marker={70} protein />
              <MacroBar label="Protein" eaten={95} target={150} unit="g" marker={70} protein astryx />
            </div>
          </div>
        </section>

        <BottomSheet isOpen={sheetOpen} onOpenChange={setSheetOpen} label="Tagesart" height="hug">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 12 }}>
            <strong style={{ fontFamily: 'var(--font-display)', fontSize: 22 }}>Tagesart</strong>
            <span className="muted">Dienstag · aus Wochenvorlage</span>
            <Button label="Übernehmen" variant="primary" size="lg" width="100%" onClick={() => setSheetOpen(false)} />
          </div>
        </BottomSheet>
      </main>
    </Theme>
  );
}
