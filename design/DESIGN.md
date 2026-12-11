# Primed – Design-Richtlinien

Verbindliche Gestaltungsregeln für die Umsetzung. Werte als CSS-Variablen in [`tokens.css`](tokens.css), Live-Übersicht in [`kitchen-sink.html`](kitchen-sink.html), Aufnahmen aller Screens unter [`screens/`](screens/index.html) (D-210).

Bei Abweichungen oder Lücken gilt die Arbeitsregel aus `CLAUDE.md`: Trade-offs zwischen Design, Benutzerfreundlichkeit und Sicherheit werden nicht selbst entschieden, sondern mit Optionen vorgelegt.

---

## 1. Haltung

- **Ruhig und minimalistisch.** Ein Screen, eine Aufgabe. Kein Dashboard-Dschungel.
- **Der aktuelle Tag steht im Mittelpunkt.** Startscreen ist immer „Heute“.
- **Klare visuelle Hierarchie (D-178):** Begrüßung → Datum und Tagesart (als Chips) → Balken → Einträge. Das Datum ist Bedienelement, nicht Überschrift.
- **Aussage vor Erklärung (12.35):** In jedem Textblock zuerst die Aussage (am stärksten), dann der Tipp; Erklärungen, Rechenwege und Quellen gesammelt am Ende, klein, gedämpft und durch eine Linie abgesetzt, nie zwischen Aussage und Tipp.
- **Jede Zahl an einer Stelle (D-239):** Werte, die eine andere Karte schon zeigt, nicht wiederholen.
- **Weiche Übergänge.** Flächen heben sich nur minimal voneinander ab, Kontrast entsteht durch Schrift und Akzentfarbe, nicht durch harte Flächenwechsel.
- **Orange ist positiv.** Die Akzentfarbe markiert Protein, Hauptaktionen und Trainingsbezug, niemals Fehler oder Überschreitungen.
- **Zahlen zuerst.** Große, gut lesbare Zahlen mit gleich breiten Ziffern.
- **Möglichst wenig tippen.** Vorausgefüllte Werte, Stepper, Schnellwahl-Chips, Scroll-Räder.

## 2. Marke

- **Name:** Primed (das P steht auch für Protein)
- **Zeichen:** P, dessen Bauch ein zu ca. ¾ gefüllter Fortschrittsring ist. Stiel liegt **über** dem Ring.
- **Wortmarke:** „primed“ kleingeschrieben in Bricolage Grotesque 800, das „p“ in Akzentfarbe.
- **Logo-Lockup in der App (verbindlich, wie Screen 18):** Zeichen als „p“ + „rimed“ auf gemeinsamer Grundlinie; Zeichen ≈ 0,81 × Schriftgröße hoch (viewBox `26 13 75 90`), Abstand ≈ 0,06 em, „rimed“ mit Laufweite −0,05 em. Gilt für Loading, Login, Footer und alle weiteren Screens; „primed“ mit Text-„p“ nur in Fließtext.
- **App-Icon:** Zeichen auf Night Court (`#17191D`, Stiel `#E8E3DB`, Ring `#F27A4B`, D-160); Favicon im Browser-Tab bleibt auf Sand. Dateien in [`brand/`](brand/), gerendert aus `primed-icon.svg` mit Chrome (ImageMagick zeichnet den Ring-Bogen nicht):
  - `apple-touch-icon.png` (180 px, iOS rundet selbst)
  - `icon-192.png`, `icon-512.png` (PWA-Manifest)
  - `icon-maskable-512.png` (mit Sicherheitszone, `purpose: maskable`)
  - `favicon.svg`, `favicon-32.png`
  - `primed-icon.svg` (Master, abgerundet)

## 3. Farben

Zwei Themes: **Light „Sand & Glut“** und **Dark „Night Court“**.

| Token | Light | Dark | Einsatz |
|---|---|---|---|
| `--bg` | `#ECE3D6` | `#17191D` | Seitenhintergrund |
| `--surface` | `#F5EEE4` | `#1F2227` | Karten, Listen, Sheets |
| `--tonal` | `#DED1BF` | `#2B2F36` | Chips, sekundäre Buttons, Segment-Track |
| `--text` | `#2E2721` | `#E8E3DB` | Schrift |
| `--text-muted` | `#63574B` | `#9F9A92` | Sekundärtext, Labels (Light ≥ 4,5 : 1 auch auf `--tonal`, D-184) |
| `--accent` | `#F2622E` | `#F27A4B` | Protein-Balken, Primär-Buttons, Plus, Marker |
| `--accent-text` | `#A8410F` | `#F59A73` | Protein-Zahlen als Schrift |
| `--on-accent` | `#2E2721` | `#17191D` | Schrift auf Akzentfläche (nie Weiß) |
| `--scrim` | `#B9AE9F` | `#07080A` | Hintergrund hinter Bottom-Sheets |
| `--input-border` | Text 14 % | Text 14 % | Rahmen von Eingabefeldern (aus Login-Mockup) |
| `--ring-track` | Text 12 % | Text 12 % | unbefüllter Teil des Logo-Rings (aus Mockups) |

**Regeln**
- Nur **Protein** bekommt einen farbigen Balken. Kalorien, KH, Fett, Zucker sind neutral.
- Primäre Aktion pro Screen: Akzentfläche mit dunkler Schrift. Sekundär: tonal.
- Keine Verläufe, keine Glas-Effekte, keine harten Schatten.

### Statusfarben (Bewertung)

Bewertet wird nur die **kcal-Bilanz gegen das Tagessoll, Toleranz ±5 %**. Drei Zustände, aus der Terrakotta-Familie, **nie in voller Deckkraft** als Fläche:

| Zustand | Symbol | Farbe | Fläche Light | Schrift Light |
|---|---|---|---|---|
| Im Rahmen | ✓ | Oliv | `rgba(125,132,80,.24)` | `#59603A` |
| Zu wenig (nur wo mehr gut ist) | ↓ | Ocker | `rgba(212,154,58,.26)` | `#875C12` |
| Über Soll | ↑ | Altrosa | `rgba(183,134,127,.34)` | `#87483F` |

- Alle drei gleich gewichtet, Unterscheidung über Farbe **und** Symbol (barrierearm).
- Ein kcal-Defizit ist kein Fehler und gilt als „passt“ (außer beim Ziel „aufbauen“), über Soll soll erkennbar sein.
- Keine Ampel in Vollfarbe. Orange steht seit R1 auch für den Primed-Tag als Erfolg, nie für Fehler oder Hinweise (D-224).

### Farbrollen (R1, D-224, seit 2.3.0)

Eine Farbe sagt, ob ein Wert **gut oder schlecht** ist, nicht in welche Richtung. Fünf Rollen, die Farbwerte bleiben die bestehenden Tokens (Oliv, Ocker, Altrosa in gedämpfter Deckkraft, keine Ampel in Vollfarbe). Entwurf: `design/proposals/farbregeln/index.html`. Tokens in `tokens.css`: `--role-primed`/`-text`, `--role-fits`/`-bg`, `--role-short`/`-bg`, `--role-over`/`-bg`, `--role-unrated`/`-bg`; neuer Code nutzt die Rollen statt der Statusfarben.

| Rolle | Farbe | wofür |
|---|---|---|
| Primed | `--accent` | Protein, Hauptaktion, Auswahl, Fokus, **Primed-Tag**. Nie für Fehler oder Hinweise |
| passt | Oliv (`--status-ok-*`) | im Rahmen; bei kcal auch darunter (Ziel abnehmen, halten, ohne Ziel) |
| zu wenig | Ocker (`--status-low-*`) | wo mehr gut ist: Protein, KH, vor dem Training; bei Ziel „aufbauen“ auch kcal unter Soll |
| zu viel | Altrosa (`--status-high-*`) | wo weniger gut ist: kcal, Zucker, Fett. Nie Protein |
| nicht bewertet | `--text-muted` | Gönnertag, nicht gezählt, läuft, Zukunft |

- **Primed-Tag:** kcal höchstens Soll + Toleranz und Protein mindestens Soll − Toleranz (Toleranz aus den Einstellungen, Vorgabe 5 %). Gilt auch bei Ziel „aufbauen“ für Tage unter Soll (D-233). Gönnertage und nicht gezählte Tage sind nie Primed-Tage.
- **kcal-Status eines Tages** (Strich der Tageszeile, Kalender, Kacheln, D-225): Primed-Tag orange, sonst passt (Oliv), zu viel (Altrosa), bei „aufbauen“ unter Soll ohne erreichtes Protein zu wenig (Ocker).
- Symbole bleiben neben der Farbe (✓ ↓ ↑), Farbe allein trägt keine Information.
- **Heute** (D-227): Balken grau wie bisher, keine Statusfarbe an Balken oder Zahlen. Kleine Symbole (✓ ↓ ↑, nur das Symbol farbig) neben **allen** Balken, sobald es 20:00 Uhr ist oder Kalorien, Protein oder KH das Soll erreichen; vorher volle Balkenlänge ohne Symbole. Protein nie ↑, Zucker und Fett nie ↓, KH über Soll an Trainingstagen ✓. Vergangene Tage immer mit Symbolen, Gönnertage und nicht gezählte nie. Banner „Du bearbeitest …“ grau.
- **Tage ohne Einträge** (D-228): nach Tagesende automatisch „nicht gezählt“ (`CircleSlash2`) statt „/“, abgeleitet, nicht gespeichert.

## 4. Typografie

| Rolle | Schrift | Größe / Gewicht |
|---|---|---|
| Screen-Titel („Hey, [Name].“ auf Heute, „Essen“, „Verlauf“) | Bricolage Grotesque | 34–38 px / 800, Laufweite −0,035 em |
| Abschnitt („Heute“, Sheet-Titel) | Bricolage Grotesque | 24–26 px / 800 |
| Große Zahlen (Menge, Bilanz) | Bricolage Grotesque | 36–104 px / 800, `tabular-nums` |
| Fließtext, Listentitel | Inter | 15–16 px / 600 für Titel, 400–500 für Text |
| Sekundärtext, Makrozeile | Inter | 13 px / 400–600 |
| Gruppenlabel | Inter | 12 px / 600, Versalien, +0,06 em |

- Alle Zahlen mit `font-variant-numeric: tabular-nums`.
- Deutsche Zahlenformate: `1.092`, `0,5 g`, `−210 kcal` (echtes Minus).
- Ansprache in Du-Form, kurze aktive Formulierungen.

## 5. Form & Abstand

- Radien: Sheet 30 px (oben), Karte 22–26 px, Listeneintrag 18 px, Button 16–18 px, Input 16 px, Chips/Pills rund.
- Abstände im 4er-Raster (4/8/12/16/20/24). Seitenrand 20–22 px.
- Touch-Ziele mindestens 44 × 44 px.
- Telefon-Layout zuerst (390 px Breite), Inhalte zentriert mit max. Breite auf Desktop.

## 6. Komponenten

**Makro-Balken** (Kern des Heute-Screens)
- Hauptbalken 12 px (kcal, Protein, KH), Nebenbalken 6 px (Fett, Zucker; Fett-Richtwert = Restkalorien, Zucker-Richtwert 50 g).
- Drei Stufen: leer (Track ~10–20 %), gegessen (Füllung ~72–88 %), überschritten (volle Breite, ~85 %, plus Label „+180“).
- **Trainings-Marker:** 3 px breiter Strich an der Position des Bis-Training-Ziels (z. B. 70 %). Auf neutralen Balken in Akzent, auf dem Protein-Balken in Textfarbe. Nur an Trainingstagen.
- Tap auf einen Balken öffnet ein Mini-Pop-up: „Bis 17:00: 1.092 von 1.820 kcal · noch 728. Gesamt heute: 2.600“.
- **Ergebniszeile (D-205):** an Trainingstagen unter den Balken, über einer Trennlinie, der 3-px-Strich als Legende davor. Zweizeilig: „Bis 18:00 Uhr noch“ (13 px, `--text-muted`), darunter „548 kcal · 15 g Protein · 72 g KH“ (15 px/600, Zahlen `--text`, Protein `--accent-text`). Erreichte Werte als „Protein erreicht“; alles erreicht „Alles erreicht“; vor dem ersten Eintrag „brauchst du“, nach dem Checkpoint „fehlten“.
- **Nach dem Eintragen (D-206):** 1,5 s lang Delta „+28 g“ als Pill (`--accent-track`/`--accent-text`) vor dem Protein-Wert, neuer Eintrag in der Akzent-Tönung hinterlegt. Kein Undo (D-052).

**Navigation**
- Oben drei Text-Tabs: Heute · Essen · Verlauf. Aktiver Tab fett mit Akzent-Unterstrich. Rechts Menü-Icon.
- Keine Bottom-Navigation.

**Kopf „Heute“ (H1, D-178):** „Hey, [Name].“ als Screen-Titel (Bricolage 34 px), darunter der situative Satz (Inter 16 px, `--text-muted`, Regeln in `docs/BRIEFING.md` §4a). Darunter **eine Zeile mit zwei Chips**: Datum-Chip („Di, 20.10.“ + ˅, Rahmen `--input-border` auf `--surface`, öffnet die Tagesauswahl) und Tagesart-Chip (tonal, lange Namen mit „…“). Mockups: `design/proposals/vergangene-tage/` (H1 = `h1-kopf-begruessung`).

**Aktionsleiste „Heute“ (D-183):** „Vorschläge“ (tonal, Zauberstab) und „Hinzufügen“ (Primär, „+“, füllt die Breite) stehen in einer festen Leiste am unteren Rand (wie im Essen-Tab, `--bg` mit Trennlinie, ohne Blur/Verlauf), nicht mehr im Kopf von „Einträge“. Vergangener Tag im Bearbeitungsfenster: nur „Für Mo, 19.10. hinzufügen“; ältere Tage: keine Leiste. Mockup: `design/proposals/apple-redesign/01-heute.html` (umgesetzt ist nur die Leiste).

**Vergangener Tag (b2/e, D-178):** gleiche Chip-Zeile wie heute, ohne Begrüßung; darüber ein **Banner**: im Bearbeitungsfenster „Du bearbeitest Mo, 19.10.“ (Verlaufs-Icon, `--accent-track`/`--accent-text`), älter „Nur ansehen · Nachtragen geht bis 7 Tage zurück.“ (Schloss, tonal); rechts „Zu heute“. In der Balken-Karte oben „Tagesbilanz“ mit Status-Pill („✓ im Rahmen −2 %“, Statusfarben §3, ohne Interpunkt). Keine Checkpoints, Trainings-Marker, Vorschläge; ältere Tage ohne „+“, Einträge nur Anzeige, Tagesart-Chip deaktiviert (Rahmen statt Fläche, ohne ˅).

**Tagesauswahl (a2b, D-178):** Sheet (`tone="bg"`) mit Hinweis und heute + 7 Tagen als Karten (`--surface`, 18 px Radius, 8 px Abstand): Aufbau seit D-223 siehe Verlauf › Gönnertage unten (eine Karte, Statusspalte, zwei Schalter, angezeigter Tag als getönte Zeile).

**Tagesart-Picker (Screen 08):** Ist eine Trainings-Tagesart gewählt, zeigt die Liste nur die Auswahl plus „Auswahl ändern“ (Trainingszeit rückt ins Blickfeld). Dauer-Pills 30 · 60 · 90 · 120 min als 2×2-Raster, gleich hoch wie das Uhrzeit-Rad (96 px).

**Tagesart-Chip** neben dem Datum-Chip, tonal, öffnet den Tagesart-Picker (Bottom-Sheet).

**Listeneintrag:** Titel + Menge, darunter Makrozeile (Protein in `--accent-text`), Uhrzeit rechts. Wischen löscht, Tap bearbeitet. Keine Mahlzeiten-Slots.

**Bottom-Sheets** für Hinzufügen, Suche, Menge, Tagesart, Vorschläge: Griff oben, Titel links (22 px, darf umbrechen), Schließen rechts oben bündig mit der ersten Titelzeile, Primärbutton unten. Folgt unter dem sichtbaren Bereich noch Inhalt, schwebt unten mittig ein runder Pfeil (↓), der ans Ende scrollt und dort verschwindet (D-163). Nur der Inhalt scrollt, Griff und Titel bleiben stehen. **Nach unten wischen** an Griff oder Titelzeile schließt das Sheet (ab 30 % der Höhe oder schnellem Wisch, sonst federt es zurück; Schließen ohne Animation, D-155); Editoren mit ungespeicherten Änderungen (Produkt, Gericht, Tagesart) fragen vorher „Änderungen verwerfen?“ (D-185). In Such-Sheets (Hinzufügen, Zutat suchen, Proteinpulver) bleiben auch Suchzeile und Schnellzugriffe (Scannen, Produkt anlegen) fest; in allen anderen Sheets steht der Hauptbutton am Ende des Inhalts (D-142).

**Eingaben**
- Mengen (kompakt, D-163: Zahl 52 px, −/+ 44 px): Einheiten-Segment **g · ml · EL · TL · Packung** über der Zahl (13 px, ohne Innenabstand, damit „Packung“ passt); nur zur Produkt-Basis passende Einheiten sind aktiv (100 g: g/EL/TL/Packung · 100 ml: ml/EL/TL/Packung · Stück: Stück/Packung). Große Zahl mit −/+, darunter die Umrechnung („2 EL = 30 g · 1 EL = 15 g“), Schnellwahl-Chips passend zur Einheit (z. B. 1 / 2 / 3 EL), letzte Menge vorausgefüllt. Gleiches Muster für Meal-Prep-Zutaten (Screen 17).
- Haushaltsmaße fest: 1 EL = 15 g/ml, 1 TL = 5 g/ml.
- Uhrzeit: Scroll-Rad wie iOS-Wecker, **15-Minuten-Schritte**, „Jetzt“-Button.
- Produkt anlegen: Segment „Nährwerte angeben pro 100 g · 100 ml · Stück“ mit Hinweis „So, wie es auf der Packung steht.“, darunter Stepper-Liste, Schrittweite pro Wert (kcal ±20, Protein/KH/Zucker ±1, Fett ±0,5, Packung ±50), Packungsgröße in der Einheit der Basis, Zahl antippen = Tastatur. Keine Haushaltsmaße pro Produkt.

**Segment-Schalter** auf tonalem Track, aktives Segment auf `--surface`.

**Filter in Listen:** eine Taxonomie als Pill-Reihe (Kategorie), die zweite hinter einem Filter-Button (Typ: Markenprodukt / Richtwert / Zutat).

**Verlauf (D-209, Reihenfolge D-239):** von oben „Das Wichtigste“, Bilanzkarte, Karte „Aktivität“, dann je Zeitraum Tagesliste (Woche), Kalender (Monat) oder Monatsliste (Jahr, Monatsbalken entfernt D-245), Legende nur unter Woche und Kalender (17.5). „Verarbeitung“ ist die letzte Akkordeon-Zeile der Bilanzkarte (17.2): zugeklappt Urteil (wenig ✓ Oliv, mittel – Ocker, viel ↑ Altrosa) und Skala 0–60 % mit Bereich unter 20 %; aufgeklappt Hinweis, Anteile als Balken mit drei Werten, „Woher die X % kommen“ mit drei Zeilen Name und Anteil, dann die gedämpfte Erklärung (D-244). Jede Zahl steht an einer Stelle.
- **Das Wichtigste (D-215, D-234):** Woche erst ab 4 erfassten Tagen, vorher ein gedämpfter Platzhalter (D-230). Oben eine einfache Zeile Aktivitätstage (`PersonRunning`) · Ruhetage (`Moon`) · Gönnertage (`Hamburger`), darunter höchstens drei kurze Sätze, ein Satz je Thema; Woche konkret mit einzelnen Tagen, Monat und Jahr nur Schnitte und Anzahl Tage.
- **Bilanzkarte:** kcal-Bilanz groß links („im Soll“, „leicht unter Soll“, „über Soll“ …, D-238), Ø Protein groß rechts (Akzent). In Monat und Jahr darunter die Kacheln Primed-Tage, im Rahmen (o. darunter), zu wenig (nur wenn vorhanden), über Soll; dann die bewerteten Werte (Akkordeons). Keine Zusatzzeilen für Gönnertage oder nicht mitgezählte Tage (D-239).
- **Akkordeons:** alle Zeilen starten geschlossen (D-222). Aufgeklappt zuerst die Aussage (15 px), dann der Tipp, ganz unten gesammelt Erklärung und Rechenweg, klein (12,5 px), gedämpft, durch eine Linie abgesetzt (12.35). Zeile „Energiebilanz“ (D-218) nur mit vollständigen Körperdaten: rechnerisch ± kg, Skala in % Körpergewicht pro Woche.
- **Aktivität (D-225, D-233, D-240):** Woche mit Tagesstreifen und einer Zeile „x nicht gezählt“. Monat und Jahr mit zwei Zeilen aus Symbol, Label und Zahl im selben Raster: oben Kalendertage (`Calendar`), Erfasst (`CalendarCheck`), Nicht erfasst (`CircleSlash2`); unten Aktivitätstage (`PersonRunning`), Ruhetage, Gönnertage. Die Zahl groß, der Anteil an den Kalendertagen bis gestern klein und gedämpft rechts daneben. Darunter Satz und Balken: Monat mit Vergleich zum Vormonat, Jahr mit aktivster und ruhigster Phase.
- **Woche:** Liste mit einer Zeile je Tag (D-229): oben Wochentag, kcal und Strich auf einer Linie, darunter Datum · Tagesart und Abweichung. Tipp klappt die Details auf (kcal mit Abweichung, Protein, KH, Fett, Zucker, Einträge) mit „Tag öffnen ›“ bzw. „Tag ansehen“ (Schloss). Heute als Gönnertag oder nicht gezählt mit grauem Rahmen statt Füllstand (12.31).
- **Monat:** Kalender auf einer Karte (D-213), kompakte Zellen (Zahl 12 px, Marke 5 px).
- **Jahr:** nur die Monatsliste; die Karte mit den Monatsbalken ist entfallen (D-245).
- **Legende** der Zeichen in allen drei Ansichten ganz unten vor dem Footer (D-213).
- **Gönnertage (D-216):** Symbol `Hamburger` statt der Status-Marke in Woche und Monat, Legende bei Bedarf; Anzahl in „Das Wichtigste“ und in der Karte „Aktivität“ (D-239). Auf Heute statt der Tagesbewertung eine Pill „Gönnertag“. Gönnertag-Marke neutral (`--text-muted` auf `--tonal`), nie in Akzentfarbe (D-223). „Tag wählen“ (D-223): alle Tage in einer Karte mit Trennlinien, je Zeile „Heute“/„Gestern“/Wochentag (15 px/600) und Datum in einer Zeile, eine Statusspalte (30 px, nie leer: ✓/↓/↑, Gönnertag, nicht mitgezählt bzw. nicht gezählt (D-228), heute `CircleDashed` für „läuft“, bis heute markiert wird; dann sofort das Symbol der Markierung), Trennlinie, dann zwei Schalter ohne Rahmen (`Hamburger`, `CircleSlash2`, 44 px, gedrückt `--tonal` mit Symbol in `--text`); gewählter Tag als ganze Zeile in `--tonal` (gedrückte Schalter darin auf `--surface`); über der Liste ein Satz und eine Legende in einer Zeile. Keine kcal und keine Tagesart.
- **Körperdaten (16.1, D-242):** ein Satz oben, dann drei Gruppen mit Überschrift: „Gewicht“ (Aktuell, Start mit Datum als unterstrichenem Text in der Zeile, Ziel), „Alltag ohne Training“ (Segment Sitzend · Auf den Beinen · Schwer, ohne Karte), „Für den Grundumsatz“ (Größe, Geburtsjahr, Geschlecht als Segment-Zeile in der Karte). Keine Schalter: ein leeres Feld heißt „keine Angabe“. Alle Zahlenfelder 72 px breit mit fester Einheitenspalte, damit alle Werte an einer Kante enden. Erklärungen gesammelt am Ende (13 px, gedämpft, Stichwort fett).

**Shakes (16.2, D-243):** ein Satz oben, Schalter „Shakes verwenden“ ohne Zustandstext. Proteinpulver (Auswahl, Menge), „Flüssigkeit“ als Karte mit einer Zeile je Flüssigkeit (Name, kcal je 400 ml, Häkchen rechts in der 40-px-Spalte der Stepper; die letzte gewählte bleibt gesperrt), dann die Schwellen in drei Gruppen mit Überschrift: „Vorschlag ab Protein offen“, „Vorschlag ab kcal offen“, „Abends“. Erklärungen gesammelt am Ende wie bei Körperdaten.

**Zustände (D-207):** Leerer Tag: gestrichelter Hinweis „Noch nichts eingetragen.“, darunter Pfeil auf die Aktionsleiste. Ladefehler: Karte (`--surface`) mit Symbol in der Statusfarbe „über Soll“, Titel (Bricolage 20 px), Meldung, tonaler Button „Nochmal versuchen“. Suche ohne Treffer: Karte mit „Mit KI schätzen“ (nur bei freigeschalteter KI) und „Produkt anlegen“. Entwürfe: `proposals/impeccable-critique/02`.

**Profil:** Username als feste Karte oben: eine Zeile mit Label „Username“ links und `@username` gedämpft mit Schloss-Icon rechts, darunter in voller Breite der Hinweis „Damit meldest du dich an. Lässt sich nicht ändern.“; kein Eingabefeld (D-152). Darunter Display-Name, Passwort ändern, Konto löschen.

**Footer** am Ende aller Seiten (Heute, Essen, Verlauf, Menü und Einstellungsseiten), nie in Sheets: kleines Logo, Version, gedämpft (D-145).

## 7. Icons

- Icon-Set: **Lucide** (`lucide-react`), Strichstärke 2–2,4, Größe 18–22 px.
- Keine Emojis in der UI.
- Icon-only-Buttons immer mit `aria-label`.

## 8. Bewegung

- **Login:** Ring im Logo-Lockup füllt sich auf ¾ (ca. 1,4 s), danach blenden Überschrift und Formular ein (ab ~0,9 s, 0,5 s). Kein separater Loading-Screen (D-096); während der Session-Prüfung nur Hintergrund.
- **Sheets:** von unten einfahren, 250–300 ms, ease-out. Scrim blendet mit. Schließen ohne Animation (D-155). Such-Sheets (mit fester Suchzeile) haben von Anfang an volle Höhe (Screens 04/05), damit nichts beim Einfahren wächst.
- **Bildschirmwechsel (D-187):** überall derselbe Übergang: einblenden und 8 px nach oben gleiten, 240 ms, `--ease-out`. Gilt für Tabs, Menü öffnen/schließen, Einstellungsseiten hin und zurück, Tageswechsel auf „Heute“ und den Wechsel Login ↔ App (dort nur Einblenden).
- **Tipp-Feedback (D-187):** alle Buttons und Links geben beim Drücken nach (`scale` 0,97, Zeilen und Karten in voller Breite 0,985, 100 ms), da iOS kein Tipp-Highlight zeigt. Werte als Tokens (`--dur-press`, `--dur-screen`, `--press-scale`, `--press-scale-wide`, `--screen-rise`, `--ease-out`) in `tokens.css`.
- **Laden (D-157):** Screens und Sheets zeigen sofort ihr fertiges Layout. Überschriften und feste Texte stehen gleich da, jeder Wert ist ein flacher Platzhalter-Balken (`--tonal`) in seiner echten Größe, der sanft pulsiert (nur Deckkraft, 1,4 s; bei `prefers-reduced-motion` statisch). Kein Schimmer-Verlauf, kein Springen, wenn die Daten kommen. Sheets mit nachladendem Inhalt (Hinzufügen, Zutat suchen, Proteinpulver, Vorschläge, Archiv) öffnen in voller Höhe; kurze Sheets ohne Laden (Tagesart, Menge, Bestätigungen) behalten ihre Höhe. Das Hinzufügen-Sheet füllt sich auf einmal, wenn alle Abschnitte geladen sind.
- **Balken:** füllen sich animiert, wenn ein Eintrag hinzukommt.
- `prefers-reduced-motion` respektieren: dann keine Animationen außer sofortigen Zustandswechseln.

## 9. Theme-Umschaltung

- Standard: folgt dem Gerät (`prefers-color-scheme`).
- Im Menü unter „Darstellung“: **System · Hell · Dunkel**. Hell/Dunkel überschreiben das Gerät und werden pro Nutzer gespeichert.
- Umsetzung über `data-theme` auf `<html>` (siehe `tokens.css`).

## 10. Barrierefreiheit

- Text-Kontrast mindestens 4,5 : 1 (große Zahlen 3 : 1).
- Status nie nur über Farbe: immer Symbol (✓ ↓ ↑) dazu.
- Echte `<button>`, `<a>`, `<label>`/`<input>`; sichtbarer Fokus.

## 11. Screens

Die Referenz sind **Aufnahmen der App** (D-210): PNG, 390 × 844 bei 2×, je Light und Dark, unter [`screens/`](screens/index.html). Erzeugt mit einem lokalen Demo-Konto mit Beispieldaten (keine echten Werte):

```
cd frontend && PRIMED_DEMO_USER=… PRIMED_DEMO_PASSWORD=… npm run screens
```

Das Skript (`frontend/tools/screens.js`) läuft nur gegen DDEV oder localhost und nutzt das installierte Google Chrome (`CHROME_PATH` zum Überschreiben). Nach jeder sichtbaren Änderung neu erzeugen und mit committen. Demo-Konto anlegen: `ddev exec php api/bin/user-create.php`, Produkte und Einträge über die App oder die API; das Passwort gehört nicht ins Repo.

| Nr. | Screen | Inhalt |
|---|---|---|
| 02 | Login | Lockup + Claim „Primed for performance.“, Username, Passwort |
| 03 | Heute | Begrüßung, Datum-/Tagesart-Chips, Balken, Ergebniszeile, Einträge, Aktionsleiste |
| 04 | Hinzufügen | Suche, Scan, Foto + KI, Shakes, Häufig; unten „Gericht zubereiten“ · „Produkt anlegen“ |
| 05 | Suche | Treffer-Tabs Bibliothek · Online · Richtwerte |
| 06 | Menge | Einheit, Menge, Uhrzeit, „Danach offen“ |
| 07 | Produkt anlegen | Basis-Wahl, Stepper-Liste |
| 08 | Tagesart | Tagesart, Trainingszeit, Dauer |
| 09 | Vorschläge | regelbasiert |
| 10 | Essen · Gerichte | Portionen oder Rest in g mit Balken (D-246), Archiv mit „Nochmal kochen“ |
| 11 | Essen · Bibliothek | Produkte, Filter |
| 12 | Meal Prep | Gericht anlegen; Block „Aufteilen“: Segment Portionen · Nach Gewicht, darunter die eine Eingabe groß mit Akzentrahmen (Portionen-Stepper bzw. „Fertig gewogen“/„Rest wiegt“ in g), dann zwei Wertezeilen „Gesamt“/„Rest“ und „pro Portion“/„pro 100 g“; Erklärungen am Ende (Entwurf `design/proposals/gerichte-gewicht/`, D-246) |
| 13–15 | Verlauf | Woche, Monat, Jahr |
| 16 | Menü | Profil, Darstellung, Einstellungen |
| 19 | Tagesarten & Sollwerte | Protein-Standard, Tagesarten-Liste, „Neue Tagesart“, Hilfe |
| 20 | Richtwerte ermitteln | Sheet: Schritte, Fragebogen kopieren, KI-Anbieter |
| 18 | PWA-Installation | Doku-Grafik als HTML (1080 × 1880), gerendert als `docs/assets/pwa-installation-{light,dark}.png` |

Entfallen: 01 Loading (D-096), 17 Meal Prep · Zutat (gleiches Muster wie 06). Zustände ohne direkte Aufnahme (leer, Fehler, keine Treffer) stehen in `proposals/impeccable-critique/02`.
