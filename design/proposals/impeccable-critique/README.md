# Impeccable-Kritik – alle 20 Referenz-Screens

Stand: 29.11.2026 · App-Version 2.0.1 · Status: **teilweise umgesetzt** in Version 2.1.0: 01 (zweizeilig, D-205/D-206), 02 (D-207), 03 (D-208), 04 abgewandelt (Woche als Tageszeilen nach promax B, Jahr ohne Satz, D-209), Referenz als Aufnahmen der App (Option A, D-210). Offen: 05 Kontrast, 06 Gruppenlabels.
Grundlage: Skill `impeccable` (critique), zwei unabhängige Prüfungen: Design-Review (Heuristiken, Personas, Vergleich mit `frontend/src`) und automatischer Scan (`impeccable detect` über alle 40 Dateien, URL-Scan bei 390 × 844, Kontrastberechnung aus `tokens.css`).

Die Mockups öffnest du über [`index.html`](index.html). Jeder Entwurf zeigt Light und Dark nebeneinander. Die nummerierten Markierungen lassen sich ausblenden.

Bereits entschiedene Punkte werden **nicht** erneut vorgeschlagen, insbesondere aus D-186: 44-pt-Trefferflächen, Akzent-Icons auf tonal, 12-px-Mindestschrift im Verlauf, Trainings-Marker-Kontrast, Dynamic Type. Ebenso nicht: Tab-Bar unten (D-024), Undo-Toast (D-052), Glas, Ampelfarben, Tagesleiste (D-178).

---

## 1. Bewertung

**26 / 40 (akzeptabel).** Die visuelle Sprache ist eigenständig. Der orange Protein-Balken mit Trainings-Marker, „Danach offen“ im Mengen-Sheet, Bricolage-Zahlen und die Statusfarben mit Symbol gibt es so nur bei Primed. Schwach sind Zustände außerhalb des Normalfalls, Fehlerbehandlung und vor allem die Aktualität der Referenzen.

| # | Heuristik | Wert | Kernfund |
|---|---|---|---|
| 1 | Systemstatus | 2 | Kein Lade-, Fehler- oder Erfolgszustand in den Referenzen; nach dem Eintragen keine Bestätigung |
| 2 | Sprache der Nutzer | 3 | Gute Du-Form; Fachbegriffe „KH“, „kcal-Rahmen“, „Checkpoints“, „Basket.“ |
| 3 | Kontrolle und Freiheit | 3 | Sheets schließen per ×, Wisch, Escape; Menge/Zutat nur mit Zurück-Pfeil |
| 4 | Konsistenz | 2 | Referenzen widersprechen App und sich selbst („Vorrat“/„Gerichte“, drei Logo-Varianten, abweichende Beispieldaten) |
| 5 | Fehlervermeidung | 3 | Stepper, Vorbelegung, Entwürfe; aber Referenz 06/17 zeigt „ml“ bei Basis 100 g aktiv |
| 6 | Erkennen statt Erinnern | 3 | Das Ziel bis zum Training steht nur im Pop-up |
| 7 | Flexibilität | 3 | Shakes mit einem Tipp, Scanner, KI, „Häufig um diese Zeit“ |
| 8 | Ästhetik, Reduktion | 3 | Ruhig und flach; Verlauf-Woche mit ~50 Werten auf einmal |
| 9 | Fehler beheben | 1 | Nirgends gestaltet; 19 Stellen im Code zeigen `e.message` roh, nur `ErrorScreen` bietet „Erneut versuchen“ |
| 10 | Hilfe | 3 | Gute Inline-Hilfe; die Legende auf Heute ist Bedienhinweis statt Information |

## 2. Prioritäten

| Stufe | Fund | Entwurf | Entscheidung nötig |
|---|---|---|---|
| P1 | **Referenzen veraltet, aber verbindlich.** 16 von 20 Screens zeigen einen Stand vor 2.0.1 (z. B. „Passwort vergessen?“ trotz D-063, kein D-178-Kopf, keine Aktionsleiste D-183). Keine Datei nutzt `tokens.css`, die Light-Dateien enthalten 313-mal das alte `#6A5E52` (vor D-184). | [07](07-referenz-stand.html) | **Ja**, Optionen A/B/C (Arbeitsablauf, ggf. CLAUDE.md) |
| P1 | **Checkpoint-Antwort versteckt.** Unter den Balken steht „Ziel bis Training · Balken antippen für Details“. Vorschlag: „Bis 18:00 noch 548 kcal · 15 g Protein · 72 g KH“. | [01](01-heute.html) | **Ja**, ändert DESIGN §6 |
| P1 | **Keine Rückmeldung nach dem Eintragen.** Vorschlag: Delta „+28 g“ am Protein-Wert und kurz hinterlegte neue Zeile, ca. 1,5 s, kein Undo. | [01](01-heute.html) | nein (konfliktfrei) |
| P1 | **Leer, Fehler, keine Treffer nicht gestaltet.** Drei neue Referenzen 21–23. | [02](02-zustaende.html) | nein |
| P2 | **Kontrast Light knapp unter 4,5 : 1** bei Akzent-Schrift auf Akzent-Fläche (4,33) und tonal (4,08) sowie den Status-Pills (3,92–4,48). | [05](05-kontrast.html) | **Ja**, Palette D-021/D-023 |
| P2 | **Verlauf-Referenzen lehren falsche Einordnung** („leichtes Defizit“ bei −1,3 %, Jahr nach Vorzeichen). Dazu: feste erste Spalte, Hinweis auf Σ, Jahr mit Satz. | [04](04-verlauf.html) | nein |
| P2 | **Mengen-Referenz widerspricht Einheitenregel und D-188/D-163.** | [03](03-menge.html) | nein |
| P3 | **Gruppenlabels in Versalien** wirken generisch und laut. | [06](06-gruppenlabels.html) | **Ja**, ändert DESIGN §4 |
| P3 | KI-Abzeichen: Ring in `--surface`, Sheet ist `--bg` (leichter Halo in Light). Fix: Ring in `--bg`. | – | nein |

## 3. Personas

- **Marc (Trainingstag, will eine Zahl):** muss für das Ziel bis 18:00 einen Balken antippen. Nach dem Shake keine Bestätigung.
- **Lena (Erststart, leere Bibliothek, D-159):** Heute zeigt nur „Noch nichts eingetragen.“; Begriffe wie Checkpoint, KH, Richtwert werden nirgends erklärt.
- **Sam (Sehschwäche, VoiceOver):** Akzent- und Status-Pills in Light unter 4,5 : 1; Jahr-Balken ohne Textfassung; erste Tabellenspalte rollt weg.
- **Casey (einhändig, abgelenkt):** Aktionsleiste (D-183) löst die Reichweite; die Referenz zeigt das aber nicht.

## 4. Automatischer Scan

`impeccable detect` über `design/screens`: 89 Funde.

- `overused-font` (40): Inter, bewusst gewählt. Fehlalarm.
- `low-contrast` (39): Größtenteils durch das alte `#6A5E52` in den Mockups, sonst die Paare aus Abschnitt 2.
- `cramped-padding` (8): strukturell, kein Handlungsbedarf.
- `undersized-ui-text` (2): 10 px „heute“ in 14. Entschieden, bleibt (D-186).

Echte Funde nur im Scan:
- dark/20: Schritt-Nummern `#F27A4B` auf `#E8E3DB` (2,1 : 1). Die Plakette ist im Dark-Mockup invertiert.
- Avatar-Initiale in Light 16: `#ECE3D6` auf Akzent (2,5 : 1). Der Code nutzt `--on-accent`, also nur ein Referenzfehler.
- Platzhalter ohne eigene Farbe: Browser-Standard `#757575`, 3,5 : 1 auf Dark.

## 5. Was gut ist (bitte so lassen)

- Orange bedeutet nur Protein, Hauptaktion und Training. Status steht nie allein über Farbe, Dark erfüllt alle Kontraste.
- „Danach offen“ im Mengen-Sheet zeigt die Folge vor dem Speichern. Das stärkste eigene Muster der App.
- Texte: kurz, aktiv, mit echten Zahlen („Bringt dich bis 17:00 auf 208 von 245 g KH.“), deutsche Zahlenformate durchgehend korrekt.

## 6. Offene Fragen

1. Wer hält die Referenz aktuell, wenn sie verbindlich ist? (→ 07)
2. Soll die Zeile unter den Balken das Ergebnis zeigen statt einen Bedienhinweis? (→ 01)
3. Welche Kontrast-Option, A, B oder C? (→ 05)
4. Gruppenlabels in Versalien behalten oder umstellen? (→ 06)
