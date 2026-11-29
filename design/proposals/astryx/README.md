# Astryx-Vorschläge – Screen-Review und Vorschau mit Astryx

Stand: 29.11.2026 · Status: **Vorschlag, nichts entschieden, nichts in der App geändert** · Grundlage: alle 20 Referenz-Screens unter `design/screens/` (Hell und Dunkel), `design/DESIGN.md`, `docs/DECISIONS.md` bis D-202 und der Frontend-Code auf `main` (Version 2.0.1)

Die Korrekturen sind als React-Screens mit der Komponenten-Bibliothek **Astryx** von Meta nachgebaut (`@astryxdesign/core` 0.7.17, MIT, [github.com/meta/astryx](https://github.com/meta/astryx)). Jeder Screen zeigt Hell und Dunkel nebeneinander, rechts die nummerierten Änderungen. Eine Gesamtansicht ohne Installation liegt in [`png/board.jpg`](png/board.jpg).

## Öffnen

```bash
cd design/proposals/astryx
nvm use 22
npm ci          # Install-Skripte sind per .npmrc gesperrt
npm run dev     # http://localhost:5180
```

Das Projekt ist eigenständig. Es hängt nicht am Frontend und landet nicht im App-Build.

## 1. Zusammenfassung

Die Referenz-Screens hinken der App hinterher. Seit sie entstanden sind, haben etwa zehn Entscheidungen Inhalt oder Maße geändert, ohne dass die Screens nachgezogen wurden (D-118, D-145, D-163, D-178, D-183, D-184, D-188, D-190/D-195, D-197/D-200). DESIGN.md sagt „Screens sind die Referenz“, die Referenz ist aber an vielen Stellen falsch. Das ist der wichtigste Befund. Er braucht keine neue Gestaltung, nur einen Abgleich.

Neue Gestaltungsvorschläge gibt es nur zwei (N1, N2). Alles andere ist schon entschieden oder liegt offen im Taste-Review.

Astryx lässt sich vollständig auf `tokens.css` umstellen. Das Theme enthält keinen einzigen eigenen Farbwert. Für Primed-Kernbausteine (Makro-Balken mit Trainings-Marker, Uhrzeit-Rad) bringt Astryx aber nichts mit. Bei Sheets kollidiert es mit D-155. Eine Übernahme in die App empfehle ich nicht (siehe §5).

## 2. Doku-Abgleich (schon entschieden, Referenz veraltet)

| # | Screen | Befund | Beschlossen in | Vorschau |
|---|---|---|---|---|
| S1 | 03 Heute | Datum als h1 statt „Hey, [Name].“ + Satz + Datum-/Tagesart-Chip | D-178, DESIGN §6 | V1 |
| S2 | 03 Heute | „+“ und Zauberstab im Kopf von „Einträge“ statt fester Aktionsleiste unten | D-183 | V1 |
| S3 | alle | `--text-muted` Hell noch `#6A5E52` (in 20 von 20 Screens) statt `#63574B` | D-184 | alle |
| S4 | 03 | Footer „v0.1“; in 10, 11, 13–16, 19 fehlt der Footer ganz | D-145 | V1, V5–V7 |
| S5 | 04, 10, 11, 12 | „Vorrat“ (Abschnitt, Segment, „In den Vorrat“, Dateiname `10-essen-vorrat`) statt „Gerichte“ | D-118 | V2, V5 |
| S6 | 04 | Kamera-Knopf „Foto + KI“ neben „Barcode scannen“ fehlt, auch in DESIGN §11 | D-197, D-200 | V2 |
| S7 | 06, 17 | Mengen-Sheet in alten Maßen: Zahl 68 px, −/+ 52 px | D-163 | V3 |
| S8 | 06, 17 | Alle fünf Einheiten aktiv, obwohl das Produkt pro 100 g ist (ml müsste aus sein) | DESIGN §6 | V3 |
| S9 | 08 | Alle Tagesarten sichtbar, obwohl eine Trainings-Tagesart gewählt ist; Dauer nur 60/90/120 statt 30–120 als 2×2-Raster | DESIGN §6 | V4 |
| S10 | 16 | Einstellungen veraltet: „Vorschläge · Shake-Schwellen“ statt Bewertung, Shakes, NOVA, KI-Funktionen, Changelog | D-190, D-195, D-197 | V7 |
| S11 | 16 | „Bis 3 h vor Training: 70 %“ statt „Bis 2 h vor Training, höchstens 70 %“ | D-188 | V7 |
| S12 | 02 | Claim „Primed for performance.“ fehlt | DESIGN §11 | V8 |
| S13 | 01 | Loading-Screen steht noch in der Übersicht, obwohl er entfallen ist | D-096 | – |

**Vorschlag:** Die Screens unter `design/screens/` auf den Stand der App bringen (S1–S12), Screen 01 als „entfallen“ markieren oder entfernen, und den Dateinamen `10-essen-vorrat` in `10-essen-gerichte` ändern. Das ändert nichts an der Gestaltung, nur an der Referenz. Weil CLAUDE.md sagt „Abweichungen von den Screens nur nach Rückfrage“, frage ich trotzdem vorher.

## 3. Neue Vorschläge (deine Entscheidung)

| # | Was | Warum | Konflikt | Vorschau |
|---|---|---|---|---|
| N1 | **Status in der Bilanzkarte als Pills** (✓ 5 im Rahmen · ↓ 1 unter Soll · ↑ 1 über Soll) statt drei getönter Kacheln | Weniger Flächen, die Bilanzzahlen bleiben vorn. Farbe und Symbol bleiben (DESIGN §10). Deckt sich mit Taste-Befund U4. | ändert DESIGN §6 „drei getrennte Status-Kacheln“ | V6 |
| N2 | **Erste Spalte der Wochentabelle bleibt stehen** | Beim horizontalen Scrollen verschwinden die Zeilennamen. Die App hat kein `sticky` (`History.module.css`). | keiner, Detail | V6 |

N2 lässt sich auch ohne Astryx mit `position: sticky` bauen.

## 4. Bewusst nicht vorgeschlagen

- **Schon verworfen (D-186):** 44-pt-Trefferflächen für Chips, Segmente, „Jetzt“ (V1), Mindestschrift 12 px im Verlauf (C2), Dynamic Type, „Kontrast erhöhen“, Wisch-Knopf „Löschen“, Zurück-Geste. Die Vorschau behält deshalb 32-px-Chips. Die 10/11-px-Schrift der Wochentabelle stellt Astryx nicht nach, das ist in V6 vermerkt.
- **Offen im Taste-Review** (`../taste-redesign/`): doppelter Titel (U3), Einträge als eine Liste (U7), Versalien-Labels (U1). Die Vorschau nimmt nichts davon vorweg. Nur die Einträge stehen als Astryx-`List` in einer Gruppe, weil `ListItem` so gebaut ist.
- **Bestehende Konflikte bleiben:** Text-Tabs oben (D-024), Löschen mit Dialog (D-052), eigene Darstellungs-Einstellung (D-022).

## 5. Astryx-Eignung

Methode: Primed-Theme mit `defineTheme` (`src/theme.ts`), jede Farbe als `var(--…)` aus `design/tokens.css`. Hell und Dunkel kommen aus `data-theme` am Rahmen, Astryx bekommt dazu `mode`. Schriften selbst gehostet wie in der App.

| Primed | Astryx | Passung | Anmerkung |
|---|---|---|---|
| Text-Tabs oben | `TabList`/`Tab` | gut | – |
| Buttons primär/tonal | `Button` | gut | Höhen 32/36/44 px. Kürzt Beschriftungen ab („Di, 2…“, „Vor…“), dafür ist eine Klasse nötig. |
| Segment-Schalter | `SegmentedControl` | gut | `isDisabled` pro Segment passt für die Einheiten-Regel. |
| Listeneintrag | `List`/`ListItem` | gut | Kürzt lange Titel ab (NOVA-Eintrag). Wischen mit Dialog bleibt eigene Logik. |
| Bottom-Sheet | `BottomSheet` | mit Anpassung | Ziehen zum Schließen, Snap-Punkte, Fokus-Rückgabe sind vorhanden. **Schließen ist animiert** (im Code geprüft) und widerspricht D-155. |
| Makro-Balken + Trainings-Marker | `ProgressBar` (`marks`) | schwach | Teilstrich statt 3-px-Marker in Kontrastfarbe, kein Überschritten-Zustand „+180“, Track nicht akzent-getönt. Der eigene Balken bleibt. |
| Skeleton (D-157) | `Skeleton` | mit Anpassung | Die Doku sagt „shimmer“, der Code pulst aber nur über die Deckkraft (in 10 Stufen), statisch bei Reduced Motion. Abweichungen: 1 s Startverzögerung, anderer Takt. |
| Uhrzeit-Rad | `TimeInput` | fehlt | Kein Scroll-Rad. |
| Stepper-Liste | `NumberInput` | mit Anpassung | Schrittweite ok, die Optik müsste nachgebaut werden. |
| Status-Pill | `Badge` | gut | **Ohne Anpassung kräftiges Grün/Gelb/Rot**, eine Ampel, die DESIGN §3 verbietet. Erst mit `--color-success/warning/error` auf die Terrakotta-Statusfarben stimmt es. |
| Wochentabelle | `Table` + `useTableStickyColumns` | gut | Der Schatten des Plugins wäre gegen „keine harten Schatten“ zu prüfen. |

**Empfehlung:** Astryx nicht in die App übernehmen. Die gut passenden Bausteine (Tabs, Buttons, Segmente, Listen) hat Primed schon schlank selbst gebaut. Bei den Primed-eigenen Bausteinen hilft Astryx nicht oder steht im Konflikt mit Entscheidungen. Dazu kämen rund 190 KB JS (gzip) und eine Bibliothek im Beta-Stadium, also mehr Angriffsfläche ohne Gegenwert. Als Werkzeug für schnelle Vorschau-Screens wie hier taugt es gut.

## 6. Sicherheit (Lieferkette)

- **Paketname:** Das unscoped npm-Paket `astryx` gehört **nicht** zu Meta (Platzhalter 0.0.0 einer Privatperson). Richtig ist nur `@astryxdesign/core`. Die Maintainer-Liste enthält `fb` und `astryxdesign@meta.com`, das Repository-Feld zeigt auf `meta/astryx`.
- **Install-Skripte:** `@astryxdesign/core` hat ein `postinstall`. Vor der Installation gelesen: Es gibt nur einen Hinweis auf `astryx init` aus, ohne Netzwerk und ohne Dateizugriffe außer Lesen. Trotzdem per `.npmrc` (`ignore-scripts=true`) gesperrt. `fsevents` (macOS, über Vite) läuft ohne sein Skript.
- **Bewusst nicht installiert:** `@astryxdesign/cli` (Babel, esbuild, jscodeshift und mehr), `@astryxdesign/theme-neutral` (nicht nötig, eigenes Theme).
- **Prüfung:** Versionen exakt fixiert, `npm ci` aus dem Lockfile, 34 Pakete, `npm audit`: 0, `npm audit signatures`: 34 verifiziert, 21 mit Attestierung. Keine externen Ressourcen zur Laufzeit (Schriften lokal).

## Dateien

| Pfad | Inhalt |
|---|---|
| `src/theme.ts` | Primed-Theme für Astryx (nur `var(--…)` aus `tokens.css`) |
| `src/kit.tsx` | Rahmen, Markierungen, Notizen, Footer, Sheet-Rahmen, Makro-Balken |
| `src/screens/` | V1–V8 mit Notizen |
| `src/App.tsx` | Übersicht, Eignungstabelle, Live-Demo BottomSheet, Balken-Vergleich |
| `png/board.jpg` | Gesamtansicht als Bild |
