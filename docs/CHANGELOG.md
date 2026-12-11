# Changelog

## 2026-12-11 – Version 2.7.0: Nacharbeit Verlauf und Gerichte (Phase 17)
- Paket `release-2.7.0-15a247f` gebaut (`scripts/build-release.sh`), noch nicht live. Keine Migration, keine neuen Endpunkte oder Abhängigkeiten.
- 17.1: Suche im Gerichte-Archiv („Nochmal kochen“), Filter im Speicher ohne Regex, `maxLength` 60.
- 17.2: Verarbeitung als letzte Akkordeon-Zeile der Bilanz (`processingRow`, Details in `ProcessingDetails.tsx`); eigene Karte entfernt.
- 17.3: Aktivität zählt Kalendertage ab dem ersten erfassten Tag statt ab 1. Januar bzw. Monatsanfang.
- 17.4: „Das Wichtigste“ nach Relevanz (Gewicht × Ausmaß), fünf Stufen im Urteil, je Befund ein Absatz, höchstens drei, dann ein positiver Satz; keine Dopplungen mit den Zeilen (D-248, D-249).
- 17.5: Legende im Jahr entfernt.
- 17.7: KI-Foto: Gewichtsfeld wieder antipp- und eintippbar (CSS-Selektor `.field > input`).
- 17.8: Feinere Urteile und Tipps je Stufe (Pre-Workout, Kohlenhydrate, Zucker, Fett, Protein); Protein-Band 1,6–2,4 g/kg beim Abnehmen, Erklärungen nach Ziel aus Zielgewicht (D-250).
- 17.9: Aktivität mit Belastungsstufe (sehr aktiv … eher ruhig), längster Trainingsserie und Ruhetag-Hinweis ab vier Tagen am Stück.
- 17.10: Ein Vergleichssatz mit dem Vorzeitraum nur bei deutlicher Änderung (`domain/insightCompare.ts`); Woche und Jahr laden den Vorzeitraum mit.
- Security Audit 17.1–17.5, 17.7 und 17.8–17.10: keine Funde. Tests: Vitest 441, Typecheck, ESLint, Prettier, Build grün; `npm audit` 0.

## 2026-12-11 – Version 2.6.0: Gerichte nach Gewicht (Phase 15)
- Live seit 2026-12-11 (Paket `release-2.6.0-b8becad`), mit den Migrationen 026, 027 und 028; damit sind auch 2.3.0 bis 2.5.0 live.
- 15.1: Gericht wahlweise „Portionen“ oder „Nach Gewicht“ (D-246, D-247). Nach Gewicht: Feld „Fertig gewogen“ (Pflicht, Zutatensumme zum Vergleich), Eintragen in g mit Schnellwahl 100 · 200 · 300 g · „Rest“, nie mehr als übrig, „Danach übrig“ mit Balken; beim ersten Mal 100 g, danach die zuletzt entnommene Menge. Liste: „1.240 von 1.850 g“ mit Balken, Werte pro 100 g; Hinzufügen-Sheet und Vorschläge kennen Gewichts-Gerichte.
- Editor: Block „Aufteilen“ mit Segment, einer großen Eingabe und zwei Wertezeilen „Gesamt“/„Rest“ und „pro Portion“/„pro 100 g“ (Variante B, Entwurf `design/proposals/gerichte-gewicht/`); Erklärungen am Ende. Nach dem ersten Eintrag stellt der Editor den Rest ein: weniger zählt als weg (Werte pro Portion bleiben), mehr oder ein Wechsel der Art verteilt neu.
- API: Migration `028_dish_weight.sql` (`dishes.split`, `weight_g`, `removed_share`, `portions_total` als DECIMAL(9,4) NULL, `entries.dish_share` mit Übernahme der bisherigen Einträge); `POST /dishes` mit `split` + `portions`/`weightG`, `PUT /dishes/{id}` mit `portionsLeft`/`weightLeftG`, `POST /entries/dish` mit `portions` oder `grams`. Verarbeitung von Gericht-Einträgen rechnet über den Anteil.
- Behoben: Mengenfeld las Zahlen ab 1.000 nach −/+ oder Schnellwahl falsch („1.240“ als 1,24), jetzt `formatInput` ohne Tausenderpunkt.
- Security Audit: Rescaling eines winzigen Rests begrenzt (422 statt 500). Werkzeug `npm run shots -- gerichte` (mit `OPEN=<Name>` der Editor).
- Tests: PHPUnit 284, Vitest 422, Typecheck, ESLint, Prettier, PHPStan, PHPCS, Build grün; `npm audit`, `composer audit` 0.

## 2026-12-11 – Version 2.5.0: Verarbeitung (Phase 14)
- Ergebnis 14.4: 49 eigene Produkte nachgetragen, Abdeckung 66 → 96,1 %, NOVA-4-Anteil 54,6 → 60,9 % (wie erwartet: die fehlenden Produkte waren überwiegend hochverarbeitet).
- Keine Migration. Paket per `scripts/build-release.sh`.
- 14.3: Verarbeitungs-Karte zeigt „Woher die X % kommen“: die drei größten hochverarbeiteten Quellen des Zeitraums mit ihrem Anteil an den bewerteten kcal (die Anteile ergeben zusammen höchstens die X %). `GET /v1/history` liefert dafür je Tag `upfSources` (Name, NOVA-4-kcal); gezählt werden dieselben Tage wie beim Anteil. Hinweistexte nennen die eigene Angabe im Produkt (D-244). Tests: PHPUnit 280, Vitest 406.
- 14.2: Produktformular mit Feld „Verarbeitung“ (unbekannt, gering, mittel, hoch; NOVA 1, 2–3, 4) und einer Zeile Erklärung zur Auswahl, auch zum Korrigieren von Open-Food-Facts- und KI-Werten. Eine geänderte Gruppe (oder der Wechsel zu/von Supplements) rechnet die Verarbeitung aller früheren Einträge, der Gerichte mit dem Produkt und deren Einträge neu; die Nährwerte bleiben Schnappschuss (D-244). Neu: `api/src/Food/ProcessingRefresh.php`; Werkzeug `npm run shots -- produkt`. Tests: PHPUnit 277, Vitest 405.
- 14.4: CLI `bin/nova-set.php <datei.json> [--apply]` setzt NOVA-Gruppen eigener Produkte aus einer geprüften Liste und rechnet die Vergangenheit neu; ohne `--apply` nur Probelauf, Name muss zur ID passen, fremde IDs werden übersprungen. Liegt im Release-Paket.
- 14.1: Diagnose-Abfrage `scripts/sql/nova-diagnose.sql` (nur lesend), Export eigener Produkte `scripts/sql/nova-own-foods.sql`.
- Verlauf Jahr: Karte mit den Monatsbilanzen als Balken entfernt (D-245); `YearBars` und die zugehörigen Styles gelöscht.

## 2026-12-11 – Version 2.4.0: Aufräumen (Phase 16)
- 16.2: Shakes aufgeräumt: ein Satz oben, Schalter ohne „an/aus“, Flüssigkeiten als Liste mit kcal je 400 ml und Häkchen, Schwellen in drei Gruppen (ab Protein offen, ab kcal offen, abends) mit kürzeren Labels, Erklärungen gesammelt am Ende (D-243).
- 16.1: Körperdaten aufgeräumt nach Entwurf `einstellungen-aufraeumen`: keine Schalter mehr (leeres Feld = keine Angabe), drei Gruppen (Gewicht, Alltag ohne Training, Für den Grundumsatz), Größe und Geburtsjahr eintippbar wie das Gewicht, Startdatum als unterstrichener Text in der Zeile „Start“, kurze Segment-Labels, Erklärungen gesammelt am Ende (D-242).
- 16.5: Monatsnamen, ISO-Woche und ISO-Wochentag nur noch in `domain/history.ts`, Zahl mit genau einer Nachkommastelle als `formatFixed1` in `domain/format.ts`; Verhalten unverändert, Test für eine ISO-Woche über den Jahreswechsel.
- 16.3: `domain/insights.ts` (1.050 Zeilen) in vier Module aufgeteilt (Basis, Zeilen, „Das Wichtigste“, Satzregeln); Code unverändert verschoben, Einstieg und Importe der UI gleich, 402 Tests grün.
- 16.4: `TodayScreen.tsx` von 837 auf 529 Zeilen: Karte mit Balken, Symbolen und Tagesbilanz in `MacroCard.tsx` (Kopf als `DayBalance`, eine Hülle statt drei), Ladezustand in `TodaySkeleton.tsx`; Darstellung unverändert (Aufnahmen Heute und Gestern).
- 16.6: Hinzufügen: die drei Trefferlisten (Bibliothek, Online, Richtwerte) nutzen eine Zeile `ResultItem` in `features/add/FoodLists.tsx`, Schnellauswahl und „Nichts gefunden“ als eigene Komponenten. KI-Foto: Ergebnis (`AiResultView.tsx`) und Fotobereich (`PhotoArea.tsx`) in eigenen Dateien (605 → 293 Zeilen), Fehlermeldung einmal definiert. Darstellung unverändert; `npm run shots -- hinzufuegen suche`.
- Entwurf `design/proposals/einstellungen-aufraeumen/`; Werkzeug `npm run shots -- koerperdaten shakes hinzufuegen suche`.
- Keine Migration, keine neuen Endpunkte oder Abhängigkeiten. Tests: Vitest 402, Typecheck, ESLint, Prettier, Build grün.

## 2026-12-11 – Version 2.3.0 fertig: Nacharbeit Verlauf, Tests, Audit, Paket
- „Das Wichtigste“: Woche erst ab 4 erfassten Tagen, vorher Platzhalter; Gönnertag-Hinweis ab 7 Tagen (12.25, D-230). Passend zum Zeitraum: Woche konkret, Monat und Jahr nur Schnitte und Anzahl, höchstens drei kurze Sätze, ein Satz je Thema (12.28, D-234). Einfache Zeile Aktivität · Ruhetage · Gönnertage (12.17, 12.34).
- Aktivitätskarte: Monat mit Vergleich zum Vormonat (zusätzlicher Abruf des Vormonats) und aktivster/ruhigster Woche ab 2 Tagen Unterschied, Jahr mit Phasen (12.16, D-232); Zeile Kalendertage · Erfasst · Nicht erfasst, Anteile klein neben den Zahlen, Basis Kalendertage bis gestern (12.26, D-233, D-240).
- Bilanz: Kalorien gegen das Soll („im Soll“, „leicht unter Soll“, „über Soll“ …), Defizit/Überschuss nur noch in der Energiebilanz (12.32, D-238). Kacheln in Monat und Jahr in der Bilanzkarte vor den Werten, Zusatzzeilen entfallen, jede Zahl an einer Stelle (12.33, 12.34, D-239). Akkordeons: Aussage, Tipp, Erklärungen und Rechenweg gesammelt darunter (12.35).
- Kalender im Monat kompakt wie im Entwurf (12.19); Woche: heute als Gönnertag oder nicht gezählt grau umrandet (12.31).
- Primed-Tag bei „aufbauen“: Tag unter Soll mit erreichtem Protein zählt (12.29); Tagesart-Chip auf Heute mit `PersonRunning` (12.30); KI-Schätzung: Gewicht eintippbar (`Stepper` mit `editable`, 12.27, D-231).
- Werkzeug `npm run shots` (`frontend/tools/check-shots.js`) für Bildschirmfotos der App und der Entwürfe zur optischen Prüfung (D-235); lokales Demo-Konto in `DEPLOYMENT.md` (D-236); Reihenfolge nach 2.3.0: 16, 14, 15, 13 (D-237).
- Tests: Frontend 400 grün, Typecheck, ESLint, Prettier, Build; API PHPUnit 275 Tests in DDEV inkl. Integrationstests (Gönnertag, Gewicht, Historie), PHPStan und PHPCS ohne Funde. Security Audit ohne Funde; `npm audit`, `composer audit` 0.

## 2026-12-05 – Prüfung 2.3.0: Abweichungen dokumentiert
- Neu geplant: 12.25 „Das Wichtigste“ der Woche erst ab 4 erfassten Tagen, vorher Platzhalter (D-230).
- Prüfung von 12.6–12.13 gegen D-223–D-228 und die freigegebenen Entwürfe: Status korrigiert (12.6–12.10, 12.12, 12.13 wieder in Arbeit), Nacharbeit als 12.14–12.24.
- Primed-Kacheln und Aktivitätszeile in „Das Wichtigste“ waren im Entwurf `gesamt.html` bereits freigegeben und nicht offen; offene Punkte in BRIEFING §16 berichtigt.
- Woche: Tageszeile nach K2 mit Strich links (Commit `17c4037`); D-229 (zwei Zeilen, ruhiges Gönnertag-Feld).
- Fehler behoben: Balken auf Heute ohne Breite (Wrapper ohne Layout, wenn noch keine Symbole sichtbar sind), seit 12.8.

## 2026-12-05 – Version 2.3.0 neu gebaut: Farbregeln, Heute-Symbole, Verlauf, Aktivität
- Farbregeln R1 (D-224): passt für Defizite (außer Ziel „aufbauen“, dort zu wenig), Primed-Tag bei kcal im Rahmen und Protein im Ziel, Gönnertage und nicht gezählte nie Primed; Begrüßung folgt derselben Regel; Banner „Du bearbeitest …“ grau.
- Heute: Symbole ✓ ↓ ↑ neben den Balken ab 20:00 Uhr oder sobald ein Ziel erreicht ist (D-227).
- Verlauf Woche: ein Wort je Tag (Aktivität, Ruhetag, Gönnertag, nicht gezählt), Zukunft aus der Wochenvorlage ausgegraut, kcal oben bündig (D-225); Tage ohne Einträge nach Tagesende automatisch „nicht gezählt“ (D-228).
- Karte „Aktivität“ nach der Bilanzkarte: Tage, Anteile, Schnitt pro Woche und Monat, Sätze und Monatsbalken (D-225).
- lucide-react 1.85.0 für `PersonRunning` (D-226); Tag wählen Variante C mit M1 (D-223).
- Tests: Frontend 385 grün, Typecheck, ESLint, Prettier; API PHPUnit 275 Tests, 135 Integrationstests übersprungen (keine Datenbank in dieser Umgebung), PHPStan und PHPCS ohne Funde.
- Test-Fixture in `AppTest` auf einen neutralen Namen umgestellt (vorher ein echter Nutzername im Test).
- Offen: Platzierung der Primed-Kachel (12.7) und Zeile „Das Wichtigste“ mit Monatsvergleich (12.10).

## 2026-12-05 – Planung Farbregeln und Aktivität (nur Doku)
- Entscheidungen D-224 (Farbregeln R1, Primed-Tag), D-225 (Verlauf: Aktivität, Tageszeile mit einem Strich für den kcal-Status), D-226 (lucide-react 1.85.0 für `PersonRunning`).
- D-227 (Heute: Symbole neben den Balken ab 20 Uhr oder erstem erreichten Soll), D-228 (Tage ohne Einträge automatisch „nicht gezählt“); D-225 präzisiert (ein Wort je Tageszeile, ohne Symbole, Werte oben bündig).
- Roadmap 12.6–12.13 (alles noch in 2.3.0, Paket wird neu gebaut).
- Entwürfe `design/proposals/farbregeln/` (Kitchen Sink, Heute) und `design/proposals/verlauf-tageszeile/gesamt.html`; DESIGN §3 Farbrollen als geplant.

## 2026-12-05 – Version 2.3.0: Gönnertage, Gewicht, Energiebilanz, Einordnung komplett
- Gönnertage: `days.flex_day` (Migration `026_flex_day`), `PUT /v1/days/{date}/flex`, schließt „nicht mitzählen“ aus; Tagesauswahl mit zwei Symbol-Buttons und Legende, Pill auf Heute, Zeile in der Bilanzkarte, Hinweis ab 15 % Gönnertagen; Bewertung über `rates()`, Summen und Energiebilanz über `counts()` (D-216).
- Gewicht: Tabelle `body_weights`, Start mit Datum, Ziel, Alltag, Gewicht auf 0,1 kg (Migration `027_body_weights`); `weights` in `GET /v1/history`; Körperdaten-Seite neu (D-217).
- Energiebilanz gegen geschätzten Verbrauch (`domain/energy.ts`): Zeile mit Urteil, Skala, Rechnung, Tipp und Waage-Abgleich, in „Das Wichtigste“ nur bei Auffälligem; Jahressatz in kg (D-218).
- Einordnung: Vortag intensiver Tage, Wendepunkt, Jahreszeit Zucker/Fett Sommer/Winter, Trainings- und Ruhetage übers Jahr, Bedingung für den Überschuss-Satz korrigiert (11.13, D-220).
- Texte nach Katalog Abschnitt 5: Begrüßung (Regeln 2, 4, 7, 8b), Verarbeitungshinweise, Vorschlag nach dem Training (11.14, D-221).
- Verlauf: alle Zeilen in „Werte im Überblick“ starten eingeklappt, Tagesart in der Wochenliste oben bündig (D-222).
- Tag wählen nach Entwurf Variante C: eine Karte, je Tag Label und Datum, Status-Spalte (auch Gönnertag, nicht mitgezählt, „läuft“ bei Heute), leise Schalter, Legende in einer Zeile, angezeigter Tag als getönte Zeile; eine Markierung von heute ersetzt „läuft“ sofort; Gönnertag-Marke neutral statt Akzent (D-223). Entwurf für ruhigere Tageszeilen im Verlauf (`design/proposals/verlauf-tageszeile`).
- Tests: Verlauf mit Gönnertagen, Mahlzeiten und Energiebilanz, Parser für `GET /history`, Kontolöschung inkl. `body_weights`. Security Audit; cross-spawn und minimatch (nur Lint-Werkzeug) aktualisiert.

## 2026-12-05 – Planung Gönnertage, Gewicht, Energiebilanz (nur Doku)
- Entscheidungen D-216 (Gönnertage), D-217 (Gewicht Start/Aktuell/Ziel mit Verlauf im Hintergrund), D-218 (Energiebilanz gegen geschätzten Verbrauch), D-219 (Reihenfolge, ein Release-Paket 2.3.0 am 05.12.).
- Roadmap: Phase 12 (2.3.0), Phase 13 Ideen für Vorschläge (2.4.0), Phase 14 NOVA prüfen (2.5.0); 11.13 ohne Kalorien-Hinweis.
- Entwurf `design/proposals/verlauf-zusammenfassung/bilanzkarte.html` (Variante A freigegeben); `mock.js` mit Symbolen `hamburger`, `circle-slash-2` und `data-themes`.
- BRIEFING §1, §11, §12, §16 ergänzt.

## 2026-11-29 – Version 2.2.0 ausgeliefert
- Live inkl. Migration `025_body_data` (Versionen 2.1.0–2.2.0).

## 2026-11-29 – Version 2.2.0: Einordnung im Verlauf
- Verlauf: Karte „Das Wichtigste“ und bewertete Werte in der Bilanzkarte (Urteil, Skala, Bedeutung, Tipp), `domain/insights.ts`, Komponenten `FocusCard`/`InsightRows` (D-215).
- Körperdaten: Größe, Geburtsjahr, Geschlecht (optional). Migration `025_body_data`; `heightCm`, `birthYear`, `sex` in `/v1/settings`.
- `GET /history`: `trainingStart`, `durationMin`, `meals` (Trainingstage) je Tag.

## 2026-11-29 – Version 2.1.4: Körperdaten als eigene Einstellung
- Neuer Eintrag „Körperdaten“ (`BodyPage`) mit dem Körpergewicht; „Checkpoints“ ohne Gewicht, nur Verweis (D-214).
- Entwurf `design/proposals/verlauf-zusammenfassung/aufbau.html`: Werte mit Urteil, Skala, Bedeutung und Tipp (Entscheidung offen).

## 2026-11-29 – Version 2.1.3: Kalender auf Karte, Legende unten
- Monatskalender auf einer Karte, Legende der Zeichen in allen Verlaufsansichten ganz unten (`Legend` in `HistoryScreen`, D-213).
- Entwurf `design/proposals/verlauf-zusammenfassung/`: Textzusammenfassung für Woche, Monat, Jahr (nur Simulation, Entscheidung offen).

## 2026-11-29 – Version 2.1.2: Bilanzkarte klarer gegliedert
- Trennlinie zwischen Durchschnittswerten und Status-Kacheln, beide Linien in `--input-border`, Durchschnittswerte 14 px (D-212).

## 2026-11-29 – Version 2.1.1: Durchschnitt auch in Monat und Jahr
- Ø KH, Ø Zucker und Ø Fett jetzt auch in Monats- und Jahresbilanz (`BalanceCard` ohne Prop `averages`, D-211).

## 2026-11-29 – Version 2.1.0: Impeccable-Kritik umgesetzt
- Kritik aller 20 Referenz-Screens mit Entwürfen in `design/proposals/impeccable-critique/`; umgesetzt 01–04 und Option A der Referenz, 05 (Kontrast) und 06 (Gruppenlabels) offen.
- Heute: zweizeilige Ergebniszeile unter den Balken statt Bedienhinweis (`checkpointSummary`, D-205); nach dem Eintragen Delta „+… g“ am Protein-Wert und hinterlegter neuer Eintrag für 1,5 s (`MacroBar` Prop `delta`, `EntryItem` Prop `fresh`, D-206).
- Zustände (D-207): leerer Tag mit Hinweis auf die Aktionsleiste; Komponente `LoadError` mit „Nochmal versuchen“ auf Heute, Essen, Gerichte, Verlauf und Menü; Suche ohne Treffer mit „Mit KI schätzen“ (Suchtext als Beschreibung, `AiPhotoSheet` Prop `initialHint`) und „Produkt anlegen“.
- Mengen-Sheet: unpassende Einheiten durchgestrichen (D-208).
- Verlauf (D-209): Woche als aufklappbare Tageszeilen mit Σ-Zeile, Wochenbilanz mit Ø KH/Zucker/Fett ohne Kacheln, Verarbeitung direkt darunter; Jahr mit absoluten Kacheln, Balken in eigener Karte, Monatskürzel „Jan … Dez“; Wochentabelle entfernt (`periodAverages` in `domain/history.ts`).
- Referenz-Screens (D-210): `npm run screens` (`frontend/tools/screens.js`, devDependency `playwright-core` 1.65.1) erzeugt PNGs der App unter `design/screens/`; HTML-Mockups außer 18 entfernt.

## 2026-11-29 – Screen-Review mit Astryx-Vorschau verworfen (nur Doku)
- Vorschlag `design/proposals/astryx/` angelegt und auf Wunsch wieder entfernt; Befunde als Notiz in D-204 (D-203 ersetzt). Keine Änderung an der App.

## 2026-11-28 – Version 2.0.1: Foto-Sheet kompakter
- Foto-Box ohne Mindesthöhe, weniger Innenabstand, Vorschau höchstens 180 px: das Foto-Sheet passt auf einen iPhone-13-Bildschirm (D-202).

## 2026-11-28 – Entwicklungswerkzeuge
- typescript-eslint 8.71.2 → 8.73.0, eslint 10.13.0 → 10.15.0 (minimatch-Fund GHSA-g3hv-75wg-m249 behoben, `npm audit`: 0, D-201). Keine Änderung an der App.

## 2026-11-28 – Version 2.0.0: Essen per Foto + KI
- Ohne Foto (D-200): Essen lässt sich auch nur aus einer Beschreibung schätzen (`image` optional bei `mode: food` mit `hint`), Sicherheit dann höchstens „mittel“; Abzeichen „KI“ am Kamera-Knopf.
- Online-Suche repariert (D-199): OFF-Suchindex mit neuem Länderfeld `countries`, Treffer ohne Nährwerte werden über die Produkt-API vervollständigt (höchstens 6 je Suche, Cache). KI: zweiter Suchversuch ohne Marke, Treffer der Marke zuerst, ein Wiederholversuch bei Netzwerkfehlern zu Gemini.
- Foto + KI (D-197): Kamera-Knopf im Hinzufügen-Sheet (nur wenn eingeschaltet), Sheet mit Essen/Nährwerttabelle, Hinweis, Gewicht (KI schätzt oder eigenes), Ergebnis mit Makros, Sicherheit, Begründung, Namensvorschlag, Treffer bei Open Food Facts, „Hinzufügen“, „Bearbeiten“, „Neues Foto“. Gespeichert als Produkt mit Quelle `ai`, Tag „KI“ in Bibliothek und Suche.
- API: `POST /v1/ai/food-photo` (Gemini `generateContent`, `CurlPoster` mit Host-Allowlist), strenge Prüfung von Bild und Antwort (`FoodPhotoResult`), 5 Fotos/Tag (`ai_usage`), 10 Versuche/Stunde, Body bis 2,2 MB nur für diese Route. Einstellung `aiEnabled` (nur mit Key, nur für `AI_ALLOWED_USERS`), Status `ai` in `/v1/settings`. Migration `024_ai` (`user_settings.ai_enabled`, `ai_usage`, `foods.source` + `ai`). Neue `.env`-Werte `GEMINI_API_KEY`, `GEMINI_MODEL`, `AI_ALLOWED_USERS`.
- Einstellungen: „KI-Funktionen“ (nur freigegebene Konten); „Verarbeitung“ heißt jetzt „Verarbeitungsgrad von Lebensmitteln (NOVA)“.

## 2026-11-28 – Version 1.8.0: Verarbeitung abschaltbar, mehr NOVA-Werte
- Einstellung „Verarbeitungsgrad von Lebensmitteln (NOVA)“ (D-195, bis 2.0.0 „Verarbeitung“): Schalter für die Analyse im Verlauf, Migration `022_processing_setting`, `processingEnabled` in `/v1/settings`.
- Mehr NOVA-Werte (D-196): `NovaEstimator` (Schätzung aus der Zutatenliste, auch für neue Produkte; OFF-Felder `ingredients_text_de`, `ingredients_text`, `additives_tags`), `OffClient::novaGroup` liest NOVA auch ohne Nährwerte, Nachtrags-Skript mit 3 s Abstand und Warten bei Drosselung, Migration `023_nova_curated` (17 Produkte von Hand).

## 2026-11-28 – Version 1.7.0: Phase 10 (Trainingsziel nach Bedarf, Verarbeitungsgrad, Aktualisieren, Entwürfe)
- „Eingabe widerrufen“ (D-194): beim Verlassen der App verliert ein fokussiertes Eingabefeld den Fokus (`pwa/blurOnHide.ts`), damit iOS nach dem Entsperren nicht „Schütteln zum Widerrufen“ anbietet.
- Zutaten (D-193): Lebensmittel aus dem Gericht-Editor (Scan, Online, Neu anlegen) werden als Markenprodukt angelegt und erscheinen beim Hinzufügen; Migration `021_ingredients_visible` stellt bestehende Zutaten um.
- Entwürfe (D-192): Produkt- und Gericht-Editor behalten Eingaben im Gerät (`features/drafts`, `localStorage` `primed.draft.*`, 24 h, an die User-ID gebunden, gelöscht bei Speichern/Schließen/Verwerfen/Abmelden/Kontolöschung/Userwechsel); Hinweis „Entwurf wiederhergestellt. Verwerfen“.
- Aktualisieren (D-191): API-Anfragen brechen nach 20 s ab (`REQUEST_TIMEOUT_MS`, Fehler `timeout`); Runterziehen oben lädt den aktuellen Screen neu (`usePullToRefresh`, Anzeige in `AppShell`); nach ≥ 60 s im Hintergrund automatisches Neuladen (`useRefreshOnResume`), beides nur ohne offenes Sheet.
- Verarbeitungsgrad (D-190): Migration `020_processing` (`foods.nova_group`, `reference_foods.nova_group` mit Einordnung der Richtwerte, `entries`/`dishes` `proc_min/proc_proc/proc_upf/proc_sport`, OFF-Cache geleert). OFF liefert `nova_group` (`novaGroup` in Barcode/Suche); `POST/PATCH /foods` nimmt `novaGroup` 1–4/null an, ohne Feld bleibt der Wert. Einträge, Gerichte und Shakes speichern kcal je Stufe; `GET /history` liefert `processing` je Tag. Verlauf: Karte „Verarbeitung“ mit Anteilen, Einordnung (< 20 / 20–40 / ≥ 40 %) und Hinweistexten. CLI `bin/processing-backfill.php` für Bestandsdaten.
- Tagesarten: Ruhetag zuerst, dann nach kcal aufsteigend (`GET /day-types`, D-189).
- Ziel bis zum Training (D-188): Checkpoint 2 h vor Trainingsbeginn; Ziel je Wert = Höheres aus Anteil nach Uhrzeit (07–21 Uhr) und Trainingsbedarf (optional nach Körpergewicht 1–2 g KH/kg je nach Intensität, sonst aus den Mehr-KH gegenüber dem Ruhetag), höchstens 70 %. Marker je Wert an eigener Position, auch in „Danach offen“ im Mengen-Sheet. Einstellung „Körpergewicht“ unter Checkpoints, „Anteil“ heißt „Höchstens“. Migration `019_body_weight_checkpoint`, `bodyWeightKg` und `restDayCarbs` in `/v1/settings`.

## 2026-10-29 – Version 1.6.0: Tipp-Feedback, spürbarer Bildschirmwechsel
- Tipp-Feedback: Buttons und Links geben beim Drücken nach (`scale`, 100 ms; breite Zeilen und Karten schwächer); leerer `touchstart`-Listener, damit iOS `:active` anwendet (D-187).
- Bildschirmwechsel: überall derselbe Übergang (einblenden + 8 px nach oben, 240 ms) – Tabs, Menü, Einstellungsseiten hin und zurück, Tageswechsel; Login ↔ App 240 ms Einblenden. Global `.screen-enter` in `base.css`, `AppShell` keyt das Panel zusätzlich nach Tag.
- Motion-Tokens in `design/tokens.css`: `--ease-out`, `--dur-press`, `--dur-screen`, `--press-scale`, `--press-scale-wide`, `--screen-rise`.

## 2026-10-29 – Version 1.5.0: Apple-HIG-Review, Aktionsleiste, Sheets wegwischen
- Review des Frontends gegen die Apple Human Interface Guidelines mit Screen-Vorschlägen in `design/proposals/apple-redesign/`; umgesetzt sind 3 Punkte, der Rest ist verworfen (D-186).
- Heute: „Vorschläge“ und „Hinzufügen“ in einer festen Leiste unten statt im Kopf von „Einträge“; vergangene Tage „Für … hinzufügen“, ältere Tage ohne Leiste; Skeleton angepasst (D-183).
- Sheets: nach unten wischen an Griff oder Titel schließt (30 % oder schneller Wisch, sonst zurückfedern); Produkt-, Gericht- und Tagesart-Editor fragen bei ungespeicherten Änderungen „Änderungen verwerfen?“ (`Sheet` Prop `dirty`, D-185).
- Token `--text-muted` Light `#63574B` (4,67 : 1 auf `--tonal`, D-184).

## 2026-10-29 – Version 1.4.0: Tage nicht mitzählen, halbe Stück, ruhiger Hintergrund
- Verlauf/Statistik: einzelne Tage per ⊘ in der Tagesauswahl ausschließen (nur heute + 7 Tage, D-180). Migration `018_stats_excluded` (Spalte `days.stats_excluded`), Endpunkt `PUT /v1/days/{date}/stats`, `statsExcluded` in Tag und Verlauf. Woche/Monat zeigen ⊘ „nicht mitgezählt“, Bilanz, Σ, Durchschnitte und Jahresbalken lassen den Tag weg; auf Heute Pill „nicht mitgezählt“ statt Tagesbilanz. Hinweistext der Tagesauswahl kürzer.
- Mengen-Sheet: „Stück“ bis 5 in 0,5er-Schritten, darüber ganze; Schnellwahl 0,5 / 1 / 2 Stück (D-181).
- Sheets: die Seite dahinter scrollt nicht mehr mit (D-182).

## 2026-10-20 – Version 1.3.0: Vergangene Tage ansehen und nachtragen
- API: Bearbeitungsfenster heute + 7 Tage für Anlegen, Ändern, Löschen von Einträgen und für die Tagesart (sonst 422; vorher keine Untergrenze, Ändern/Löschen ohne Datumsprüfung). `editable` im Tag. Alte Tage werden beim Lesen nicht mehr aus der aktuellen Vorlage angelegt.
- Heute: neuer Kopf (Begrüßung als Titel, Datum- und Tagesart-Chip), Tagesauswahl (heute + 7 Tage mit kcal und Bewertung), vergangene Tage mit Banner „Du bearbeitest …“, Tagesbilanz statt Checkpoints/Vorschlägen, ältere Tage nur lesbar. Rücksprung auf heute bei Fokus und beim Tab „Heute“.
- Nachtragen über alle Wege (Suche, Scan, Shakes, Gerichte) in den angezeigten Tag, Uhrzeit wie der letzte Eintrag des Tages bzw. 12:00; Mengen-Sheet ohne Tagesauswahl, mit „Für Montag, 19.10.“.
- Suche (Bibliothek und Richtwerte, auch bei Zutaten): exakte Treffer zuerst, dann Name beginnt mit dem Begriff, dann Wortanfang, dann der Rest (D-179).
- Zwei-Button-Zeilen einzeilig: Fuß von „Hinzufügen“ und „Zutat suchen“ (Abstand/Polster kleiner, kein Umbruch), Bestätigungsdialoge 358 px breit mit 15 px Buttons (auch „Endgültig löschen“).
- Verlauf: Tage in Woche und Monat antippbar. Wochentabelle zeigt kcal wie die übrigen Zeilen als Ist / Soll (ohne Prozentangaben, auch in der Σ-Spalte) und bei Fett und Zucker die Richtwerte („/ ~67“ = Restkalorien, „/ ~50“), auch in der Σ-Spalte; Bilanz-Kacheln ohne Umbruch („✓ im Rahmen“ auf dem iPhone).

## 2026-10-20 – Fertige Protein-Shakes zu Milchprodukte
- Supplements sind nur noch Pulver, Gels, Kapseln. Fertige Protein-Shakes und -Drinks (bis 15 g Protein pro 100 g/ml, Tag `protein-shakes` oder „Shake“/„Drink“ im Namen) → Milchprodukte, klare Whey-Drinks („Clear“) → Getränke.

## 2026-10-20 – Proteinpulver trotz lückenhafter OFF-Daten erkennen
- Supplements auch bei nicht normalisierten Tags („Nahrungsergänzungsmittel“, „Proteinpulver“ …), ab 60 g Protein pro 100 g (statt Getränke/Milchprodukte/Snacks/Sonstiges) und – nur ohne OFF-Kategorie – über Wörter im Produktnamen.

## 2026-10-20 – Bestehende Bibliothek neu sortiert (Migration 017)
- Einmalige Neusortierung der Live-Bibliothek in die neuen Kategorien: Eier, Salami, Rostbratwurst, Backfisch, Chicken Nuggets → Eiweiß & Fleisch; Brötchen, Mischbrot, Pommes → Getreide & Beilagen; Sojasauce → Öle & Saucen; Milch → Milchprodukte; gebratener Reis → Fertigessen. Nur Zeilen mit unveränderter Kategorie.

## 2026-10-20 – Neue Kategorienstruktur und OFF-Zuordnung (Migration 016)
- Zehn Kategorien in neuer Reihenfolge: Eiweiß & Fleisch · Milchprodukte · Getreide & Beilagen · Obst & Gemüse · Öle & Saucen · Snacks · Getränke · Fertigessen · Supplements · Sonstiges. „Brot“ geht in „Getreide & Beilagen“ auf, „Grundnahrung“ entfällt.
- Migration `016_categories_v2`: bread → grains; alte Startwerte aus „Grundnahrung“ nach Name umsortiert, eigene Einträge dort → Sonstiges; Start-Milch → Milchprodukte; Richtwerte: Brot/Brötchen → Getreide, süßes Gebäck → Snacks, Ei → Eiweiß & Fleisch, Milch → Milchprodukte. OFF-Cache wird geleert.
- Open-Food-Facts-Zuordnung neu (`OffCategoryMap`): Overrides, alle 91 OFF-Lebensmittelgruppen, Rettungsregeln über Kategorien, sonst Sonstiges (statt Snacks). Neue Produkte starten in „Sonstiges“.

## 2026-10-20 – Gemeinsame Richtwerte mit Stückgewicht (Migration 015)
- Migration `015_reference_foods`: Tabelle `reference_foods` mit 110 unverpackten Lebensmitteln (BLS 4.0), neue Spalten `foods.piece_weight` und `foods.reference_food_id`. Die Start-Milch wird mit ihrem Richtwert verknüpft, sonst ändert sich an bestehenden Daten nichts.
- Suche bei „Hinzufügen“ und bei Zutaten zeigt die gemeinsamen Richtwerte; der erste Tipp legt eine eigene Kopie an (gelöschte Kopie wird wiederhergestellt).
- Neue Einheit „Stück“ für Lebensmittel mit Stückgewicht (g/ml-Basis), vorbelegt 1 Stück, Umrechnung „1 Stück = 60 g“; in Einträgen und Gerichten, API und Frontend gleich gerechnet (gemeinsame Testfälle).

## 2026-10-20 – Version 1.1.0: Changelog im Menü, Portionen bei neuen Produkten
- App-Version 1.1.0 (vorher 1.0.0, intern 0.1.0); Menü › App › Changelog zeigt die Neuerungen je Version.
- Neue Produkte aus Barcode-Scan und Online-Suche starten mit der Portionsgröße von Open Food Facts; ohne Portion mit „1 Packung“ bei Packungen bis 250 g/ml, sonst 100 g/ml. Ab dem zweiten Mal gilt wie bisher die zuletzt genutzte Menge.

## 2026-10-20 – Supplements, Fertigessen, Treffer-Tabs, Zahlen markieren
- Migration `014_supplements_meals`: neue Kategorien „Supplements“ und „Fertigessen“. Das Start-Proteinpulver liegt jetzt in Supplements (nur wenn es noch in „Getränke“ stand). Online-Treffer für Nahrungsergänzung/Proteinpulver bzw. Fertiggerichte/Pizza landen automatisch dort. Sonst bleiben alle Daten und Einstellungen unverändert.
- Suche bei „Hinzufügen“: Tabs „Bibliothek · Online · Richtwerte“ mit Trefferzahl. Richtwerte wie Milch waren vorher ganz unten unter den Online-Treffern versteckt, und oben stand „Noch nichts gespeichert“.
- Antippen der Menge (Mengen-Sheet) oder eines Nährwerts (Produkt-Formular) markiert die Zahl, Tippen ersetzt sie.

## 2026-10-19 – Installationsanleitung als Bild
- Screen 18 als PNG in Hell und Dunkel (`docs/assets/pwa-installation-*.png`, 1080 × 1880) zum Weitergeben an Freunde; in `ANLEITUNG.md` eingebunden.

## 2026-10-19 – Produkt-Formular: Typ-Schalter
- „Markenprodukt“ hat im Typ-Schalter mehr Platz: Spalten richten sich nach der Textlänge.

## 2026-10-19 – Mengen-Sheet kompakter
- Fix: „Packung“ lief im Einheiten-Schalter über den Rand.
- Mengenzahl und −/+ kleiner, damit „Hinzufügen“ näher rückt; Sheet-Titel kleiner, Schließen-Button oben am Titel.
- Neuer runder Pfeil unten in Sheets, solange darunter noch Inhalt kommt; Tipp scrollt ans Ende.

## 2026-10-19 – Kategorie „Öle & Saucen“
- Migration `013_sauces_category`; neue Kategorie in Bibliothek, Filter und Produkt-Formular. Online-Treffer für Öle, Fette, Saucen und Dressings landen automatisch dort.

## 2026-10-19 – Fix: Sheets springen auf dem iPhone
- Beim Öffnen stand das Sheet kurz zu hoch (Titel abgeschnitten, unten schien die Seite durch) und sprang dann an seinen Platz; Ursache war der automatische Fokus auf den Schließen-Button. Behoben, auf dem iPhone bestätigt.

## 2026-10-19 – App-Icon dunkel
- Homescreen-Icon jetzt auf dunklem Grund (Night Court), Startbildschirm unter Android ebenfalls dunkel. Auf dem iPhone ggf. das Icon einmal vom Homescreen löschen und neu hinzufügen, iOS speichert es zwischen.

## 2026-10-19 – Migration 012: schlanke Startbibliothek
- Standard-Lebensmittel (BLS-Richtwerte wie Zwiebel, Banane, Reis …) und die sechs Start-Produkte sind für alle User aus der Bibliothek entfernt; eigene Einträge bleiben, der Verlauf bleibt vollständig.
- Milch 1,5 % / 3,5 % bleibt, ist aber nur sichtbar, solange Shakes an sind.
- Neue User starten nur mit Milch und Whey.

## 2026-10-19 – Ladezustände mit Platzhaltern
- Heute, Verlauf, Menü, Bibliothek, Gerichte, Archiv, Hinzufügen, Zutat suchen, Proteinpulver, Vorschläge, Tagesart, Tagesarten und Wochenvorlage zeigen beim Laden ihr Layout mit pulsierenden Platzhaltern statt „Lädt …“ oder leerer Fläche; nichts springt mehr, wenn die Daten kommen.
- Ladende Sheets öffnen in voller Höhe; das Hinzufügen-Sheet füllt sich auf einmal.
- Fix: „Typ: …“ in der Bibliothek lief auf schmalen Geräten über den Rand.

## 2026-10-19 – Fix: Sheets auf iOS
- Sheets wurden auf dem iPhone nur teilweise gezeichnet (Seite schien durch, Scrim fehlte); Ursache `will-change: transform`, entfernt.

## 2026-10-19 – Gerätetest: Fixes
- Fix: Online-Treffer (z. B. „Banane“) ließen sich nicht eintragen („Der Barcode ist ungültig“), wenn Open Food Facts einen Code mit falscher Prüfziffer lieferte; sie werden jetzt ohne Barcode gespeichert.
- Sheets öffnen ruhiger: Uhrzeit-Rad springt sofort auf die Uhrzeit statt sichtbar zu drehen, Such-Sheets haben von Anfang an volle Höhe.
- Schließen-Animation der Sheets wieder entfernt.

## 2026-10-19 – Erster Deploy-Check (Teil 1)
- Fund: auf Plesk fehlten alle Sicherheits-Header, weil nginx statische Dateien selbst auslieferte („Intelligente Bearbeitung statischer Dateien“); nach Abschalten alle Header-Prüfungen ok.
- `check-headers.sh` bricht bei Verbindungsfehlern nicht mehr ab und weist auf eine mögliche Sperre durch Fail2Ban (Jail `plesk-apache`) hin. Header-Check auf dem Server danach komplett ok.

## 2026-10-19 – 8.1 Deploy-Vorbereitung
- `scripts/build-release.sh`: baut ein hochladefertiges Paket (`httpdocs/`, `primed-app/`, `migrations/`) mit Selbstprüfung und Prüfsummen; `DEPLOYMENT.md` beschreibt Upload und Ablauf damit.

## 2026-10-19 – Sheets: Schließen-Animation
- Bottom-Sheets fahren beim Schließen nach unten aus (220 ms), der Hintergrund blendet aus; bei „Bewegung reduzieren“ schließen sie sofort.
- Profil: Username und Schloss in einer Zeile mit dem Label, Hinweis darunter in voller Breite.

## 2026-10-19 – Username fest
- Der Username lässt sich nach dem Anlegen nicht mehr ändern; das Profil zeigt ihn mit Schloss-Symbol statt eines Eingabefelds. `PATCH /v1/profile` nimmt nur noch den Display-Namen an.

## 2026-10-19 – 7.5 Abschließendes Security Audit
- Barrierefreiheit-Check gestrichen (Nutzer).
- API: Datenbankfehler im Log nur noch als SQLSTATE; Login-Ereignisse mit kurzem IP-HMAC; Open-Food-Facts-Cache räumt sich selbst auf (> 30 Tage); Suchbegriffe mit ungültigem UTF-8 → 422.
- `.htaccess`: Sicherheits-Header fail closed (ohne `<IfModule>`), `/api/` leitet HTTP selbst auf HTTPS um.
- `check-headers.sh`: prüft auch Header auf Assets und die HTTPS-Weiterleitung der API.
- `DEPLOYMENT.md`: Abschnitt „Erster Deploy-Check“ (echte Client-IP, nginx-Direktauslieferung aus, Smoke-Test auf Geräten, Trusted Types).

## 2026-10-19 – 7.6 Doku
- Neu: `docs/BETRIEB.md` (Admin: User-CLI, Migrationen, Backups, Logs, Schlüsselwechsel, Störungen) und `docs/ANLEITUNG.md` (Nutzer: Login, App-Installation iPhone/Android, Bedienung, Einstellungen, Gesundheits-Hinweis, Daten).
- `DEPLOYMENT.md` und `README.md` verlinken beide.

## 2026-10-19 – 7.2 Theme flackerfrei
- Hell/Dunkel aus dem Menü gilt jetzt ab dem ersten Bild, auch auf dem Login-Screen und beim Start der installierten App; Browser-/Statusleisten-Farbe passt sich an.
- Die Auswahl wird zusätzlich auf dem Gerät gemerkt (nur das Theme); nach dem Löschen des Kontos wird sie vergessen.

## 2026-10-19 – 7.4 Animationen
- Bestand geprüft: Sheets fahren von unten ein (280 ms, Scrim blendet mit), Tabs/Screens mit 150-ms-Crossfade, Balken füllen sich animiert, Login-Animation.
- `prefers-reduced-motion`: jetzt auch kein weiches Scrollen mehr (Uhrzeit-Rad springt sofort).
- Roadmap: alle restlichen Punkte (7.2, 7.4, 7.5, 7.6) vor den ersten Deploy-Check gezogen.

## 2026-10-18 – Footer auf allen Seiten
- Logo und Version jetzt auch am Ende von Essen, Verlauf, Menü und den Einstellungsseiten (nicht in Sheets).

## 2026-10-18 – Bibliothek anlegen/scannen, Fix Gericht-Editor
- Fix: Zutatenliste im Gericht-Editor war auf kleinen Bildschirmen unsichtbar; neue Zeile „+ Zutat hinzufügen“ und Hinweis bei leerer Liste.
- Essen › Bibliothek wie „Zutat suchen“: Scannen, Online-Treffer, „Produkt anlegen“ (unten fest).

## 2026-10-18 – Shake-Varianten
- Migration `011_shake_liquids`: Größen fest (400/200 ml), Flüssigkeiten Milch 1,5 % / 3,5 % / Wasser wählbar, Milch-Produkte und Mengen-Einstellungen entfallen.
- Bis zu sechs Shakes im „+“ (Groß/Klein je Flüssigkeit); der Zauberstab wählt die passende Flüssigkeit nach offenen Kalorien.
- Einstellungen: Vorschlags-Schwellen als Abschnitt in „Shakes“ (eigener Menüpunkt entfällt); Flüssigkeiten als Pills mit Häkchen.
- Proteinpulver-Auswahl: direkt scannen oder neues Produkt anlegen; es landet in der Bibliothek und wird gewählt.
- Bottom-Sheets: nur der Inhalt scrollt; Titel, Suchzeile und Aktions-Buttons bleiben stehen (Hinzufügen, Zutat suchen, Proteinpulver). Behebt den versetzten, durchscheinenden Footer.

## 2026-10-18 – Shakes optional, Einstellungs-Reihenfolge
- Migration `010_shakes_enabled`; Schalter „Shakes verwenden“ mit Erklärung in Einstellungen › Shakes.
- Shakes aus: keine Shakes im „+“, keine Shake-Regeln; der Zauberstab schlägt nach dem Training proteinreiches Essen vor.
- Einstellungen neu sortiert: Tagesarten → Wochenvorlage → Checkpoints → Bewertung → Vorschläge → Shakes.

## 2026-10-18 – Phase 6 Verlauf
- `GET /v1/history`: Soll und Summen je Tag (Kontostart bis heute, max. 366 Tage).
- Fachlogik: Tagesstatus (im Rahmen/unter/über, „/“, „läuft“), Bilanzen mit Einordnung, ISO-Wochen, Monatsgruppen (getestet).
- Verlauf-Tab: Woche (Bilanzkarte, Tabelle mit Σ-Spalte), Monat (Kalender mit Status, Training, heute), Jahr (Monatsbalken, Monatsliste).

## 2026-10-17 – 7.3 PWA
- Web-App-Manifest, App-Icons (aus `design/brand`), Theme-Farbe für Hell/Dunkel, Favicon.
- Service Worker nur für die App-Shell: offline erscheint „Keine Verbindung“ statt einer Browser-Fehlerseite; API-Daten werden nie gecacht.
- Header-Check um PWA-Dateien erweitert.

## 2026-10-17 – 7.1 Menü und Einstellungen
- Menü (Screen 16): Profilkarte, Darstellung System/Hell/Dunkel, Einstellungsliste mit Zusammenfassungen, Abmelden, „Überall abmelden“.
- Seiten: Profil (Name, Username, Passwort ändern, Konto löschen), Tagesarten & Sollwerte (Screen 19, Protein-Standard, Tagesart anlegen/bearbeiten/löschen, Ruhetag fest), Modal „Richtwerte ermitteln“ (Screen 20), Wochenvorlage, Shakes, Checkpoints, Vorschläge, Bewertung.
- Vorschläge nutzen die Schwellen aus den Einstellungen; die Begrüßung („Alles im Rahmen“, „Kalorien sind durch“) nutzt die Toleranz aus „Bewertung“.

## 2026-10-17 – 7.1 Einstellungen (API)
- Migration `009_settings` (Toleranz, Vorschlags-Schwellen).
- `PATCH /v1/settings` für Checkpoint, frühestes Training, Toleranz, Schwellen und Shakes (Teil-Updates, Allowlist).
- `PATCH /v1/profile` (Display-Name, Username) und `POST /v1/account/delete` (Passwort, Rate-Limit, löscht alle Daten).
- Fix: Löschen eines Users scheiterte an der Wochenvorlage (FK RESTRICT) – betraf auch das User-CLI.
- „vergangene Gerichte“ statt „aufgegessene Gerichte“.

## 2026-10-17 – Phase 5 Vorschläge
- Zauberstab aktiv: regelbasierte Vorschläge (Shake-Regeln, Pre-Workout, KH-Snack-Fenster, Essen nach Protein) mit Begründung, Effekt und „Eintragen“.
- Nur realistische Vorschläge: bereits gegessene Lebensmittel in ihrer Menge, Gerichte; nie Proteinpulver/Milch einzeln.

## 2026-10-17 – Phase 4 Gerichte
- Migration `008_dishes`; API für Gerichte (Zutaten-Schnappschüsse, Portionen in ½-Schritten, abgeleiteter Zähler, Archiv, Rest entsorgen, „Nochmal kochen“) und Portionen-Einträge.
- Essen-Tab „Gerichte“ (statt „Vorrat“) mit Karten, Editor, Archiv; „+“-Sheet mit Gerichten und „Gericht zubereiten“ · „Produkt anlegen“.
- Shake „Groß 1,5 %“ benannt.

## 2026-10-17 – 3.7 Essen-Tab
- Bibliothek mit Suche, Kategorie-Pills, Typ-Filter, Bearbeiten und Löschen; Lizenzhinweise.

## 2026-10-17 – 3.2/3.3/3.5/3.6 Hinzufügen
- „+“ aktiv: Schnell-Eintrag mit Shakes und „Häufig um diese Zeit“, Suche über Bibliothek, Open Food Facts und BLS-Richtwerte (mit Quellenangaben).
- Mengen-Sheet im Hinzufügen-Modus mit Nachtragen (Tagesauswahl).
- Barcode-Scanner (ZXing, lazy geladen) mit manueller Eingabe; „Neues Produkt“ (Stepper-Liste, Basis 100 g/100 ml/Stück).

## 2026-10-17 – 3.1/3.4 Bibliothek & Open Food Facts (API)
- Migrationen `005_off_cache`, `006_basics_category`.
- Bibliotheks-API (Suche, häufig um diese Zeit ±1,5 h, anlegen/ändern/löschen, Barcode-Lookup).
- Seed: 14 BLS-Richtwerte (CC BY 4.0), ESN Designer Whey, Milch – für alle User; idempotent.
- OFF-Proxy mit Cache, Rate-Limit, SSRF-Schutz; Suche über search.openfoodfacts.org.

## 2026-10-17 – Picker, fester Ruhetag, Richtwerte-Konzept
- Migration `004_rest_day`: Ruhetag fest im System (D-106); Trainingsdauer 30 min.
- Tagesart-Picker: eingeklappte Liste mit „Auswahl ändern“, Dauer-Pills 2×2 (D-107).
- Konzept KI-Fragebogen „Richtwerte ermitteln“ (Screens 19/20, `docs/RICHTWERTE-PROMPT.md`, D-108) in BRIEFING, DESIGN, Roadmap 7.1/7.6.
- Doku: DEFAULTS (Wochenvorlage nur für Betreiber), ARCHITECTURE (`user_settings` bereinigt).

## 2026-10-17 – 2.5 Einträge
- Migration `003_foods_entries`; Startbibliothek (Milch für alle, Startprodukte für den Betreiber).
- API für Einträge mit serverseitigem Nährwert-Schnappschuss und Einheiten-Umrechnung (geteilte Testfälle Frontend/API).
- Heute: Einträge-Liste, Bearbeiten im Mengen-Sheet (Einheiten-Umschalter, Stepper, Schnellwahl, Uhrzeit-Rad, „Danach offen“), Löschen per Wischen/Sheet mit Bestätigungsdialog.

## 2026-10-17 – 2.4 Tagesart-Picker
- Bottom-Sheet-Komponente und Scroll-Rad (15-Minuten-Raster); Tagesart-Picker mit Tagesart-Liste, Trainingszeit (ab 09:00) und Dauer 60/90/120; Änderung gilt nur für diesen Tag.

## 2026-10-17 – 2.3 Heute-Screen
- Tabs Heute · Essen · Verlauf mit Menü; Heute mit situativer Begrüßung, Datum, Tagesart-Chip, Makro-Balken (Marker, Überschreitung, Fett-/Zucker-Richtwert) und Checkpoint-Pop-up.
- Menü-Platzhalter mit Abmelden / Überall abmelden.

## 2026-10-17 – 2.2 Fachlogik
- `frontend/src/domain/`: Fett-Richtwert, Offen-Werte, Checkpoints, kcal-Bewertung, Formatierung, logische Tageszeit, situative Begrüßung – mit 48 neuen Unit-Tests.

## 2026-10-17 – Konzept: situative Begrüßung
- BRIEFING §4a, DESIGN (Heute), Roadmap 2.3 um die regelbasierte Begrüßung ergänzt (D-101).

## 2026-10-17 – 2.1 Tagesarten, Wochenvorlage, Tage
- Migration `002_days`: Einstellungen (Protein-Standard, Checkpoint-Vorlage, Tagesgrenze), `day_types`, `week_template`, `days`.
- API: Einstellungen, Tagesarten (CRUD), Wochenvorlage, Tage (heute/Datum, manuell setzen); feste Vergangenheit (D-098); Tagesgrenze 02:00.
- Startdaten für neue User; CLI `--owner-defaults`, `bin/user-seed.php`.

## 2026-10-17 – Claim im Login
- „Primed for performance.“ unter dem Logo auf dem Login-Screen (D-097).

## 2026-10-17 – Login statt Loading-Screen
- Loading-Screen entfernt; Logo-Animation auf dem Login-Screen, Felder blenden danach ein; eingeloggte User ohne Wartezeit (D-096).

## 2026-10-17 – Logo-Lockup
- Neues `LogoLockup` (Zeichen als „p“ + „rimed“, Screen 18) in Loading, Login und Footer; `Wordmark` entfernt.

## 2026-10-17 – 1.4 Loading & Login
- API-Client mit CSRF-Header und typisierten Fehlern; Auth-Provider (Session wiederherstellen, Login, Logout, Überall abmelden).
- Loading-Screen (Ring-Animation ~1,4 s), Login-Screen nach Mockup (ohne „Passwort vergessen“), Fehler-/Retry-Screen, Platzhalter-Startseite mit Abmelden + „Überall abmelden“.
- Fix: `api/.htaccess` sperrte alle API-Pfade; `check-headers.sh` live in DDEV grün.
- Roadmap 1.5 verworfen (lokal testen).

## 2026-10-17 – 1.3 Härtung
- `frontend/public/.htaccess`: HTTPS-Weiterleitung, Dotfile-Sperre, SPA-Fallback, CSP, HSTS, Permissions-Policy, COOP/CORP, Caching.
- Build ohne Inline-Assets; Regressionstest für Header; Live-Prüfskript `scripts/check-headers.sh`.

## 2026-10-17 – 1.2 Login & Sessions
- Auth-API: Login, me, Logout, Überall abmelden, Passwort ändern; Rate-Limit nach D-061; gleitende Session 30/90 Tage; `__Host-`-Cookie; zustandslose CSRF-Tokens; Origin-/Content-Type-Prüfung.
- Passwort-Regeln mit Liste häufiger Passwörter; Argon2id mit Rehash.
- Admin-CLI `bin/user-create.php`, `bin/user-password.php`.
- `.env`: `APP_KEY` statt `IP_HASH_KEY`, neu `ALLOWED_ORIGINS`.

## 2026-10-17 – 1.1 Migrationen
- Migration `001_init`: users, sessions, login_attempts, user_settings, schema_migrations.
- Migrator + `bin/migrate.php`; Integrationstests gegen MariaDB 10.11 (Constraints, Kaskaden-Löschung, Idempotenz).
- DEPLOYMENT: zwei DB-User (Least Privilege), Migrationen per phpMyAdmin.

## 2026-10-17 – 0.4 Tokens, Schriften, Basis-Komponenten
- Tokens aus `design/tokens.css` direkt eingebunden, um `--input-border` und `--ring-track` ergänzt.
- Bricolage Grotesque und Inter selbst gehostet.
- Basis-Styles (Fokus sichtbar, `prefers-reduced-motion`), Komponenten Button, TextField, LogoMark (mit Lade-Animation ~1,4 s), Wordmark, Footer mit Version.

## 2026-10-17 – 0.3 API-Gerüst
- `api/` mit Composer (PHP 8.3 gepinnt), Front-Controller, `.htaccess`, Bootstrap, Router, Request/Response, `.env`-Parser, Logger, PDO-Factory, `GET /api/v1/health`.
- PHPUnit (Unit + Integration), PHPStan max, PHPCS PSR-12.
- DDEV-Konfiguration mit Test-Datenbank.

## 2026-10-17 – Design: Einheiten und Haushaltsmaße
- Screens 06 (Menge) und 07 (Produkt anlegen) ersetzt, 17 (Meal-Prep-Zutat) und 18 (PWA-Installation) neu; Screen-Index ergänzt.
- Haushaltsmaße global fest (1 EL = 15 g/ml, 1 TL = 5 g/ml), Einheiten-Umschalter bei der Mengeneingabe (D-073); BRIEFING, DEFAULTS, ARCHITECTURE, DESIGN angepasst.

## 2026-10-17 – 0.2 Frontend-Gerüst
- `frontend/` mit Vite, React, TypeScript (strict), ESLint, Prettier, Vitest, Testing Library angelegt; Node 22 über `.nvmrc`.
- Erste Fachfunktion `roundUpToQuarterHour` (D-047) mit Tests.
- Dev-Proxy `/api` → DDEV.

## 2026-10-17 – 0.1 Offene Punkte geklärt
- Alle offenen Punkte aus dem Briefing mit dem Nutzer geklärt und in BRIEFING, DEFAULTS, ARCHITECTURE, SECURITY, DEPLOYMENT eingearbeitet.
- Entscheidungen D-040 bis D-071 dokumentiert.
- `.env.example` um Session-, HMAC- und OFF-Einträge ergänzt.
- Roadmap: 0.1 fertig, neues Item 7.6 (Admin- und Nutzer-Doku).
- README: Verweis auf fehlende `START_PROMPT.md` entfernt.

## 2026-10-16 – Konzept & Start-Repo
- Konzept, Design (Light/Dark), Architektur und Arbeitsregeln festgelegt.
- Dokumentation angelegt: Briefing, Defaults, Architektur, Entscheidungen, Roadmap, Security, Deployment.
- Design-Ordner mit Richtlinien, Tokens, Kitchen Sink, 16 Screens (Light + Dark) und App-Icons.
