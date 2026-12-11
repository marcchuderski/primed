# Roadmap

Status: `geplant` · `in Arbeit` · `fertig` · `verworfen` · `blockiert`
Nach jedem Item: Tests, Security Audit (`agent-skills:security-and-hardening`), Doku-Update.

## Phase 0 – Setup

| ID | Item | Status |
|---|---|---|
| 0.1 | Offene Punkte aus `BRIEFING.md` klären | fertig |
| 0.2 | Frontend-Gerüst (Vite, React, TS strict, ESLint, Prettier, Vitest) | fertig |
| 0.3 | API-Gerüst (Composer, PSR-12, Front-Controller, Router, PHPUnit) | fertig |
| 0.4 | Design-Tokens, selbst gehostete Schriften, Basis-Komponenten | fertig |

## Phase 1 – Fundament & Sicherheit

| ID | Item | Status |
|---|---|---|
| 1.1 | Migrationen: Users, Sessions, Login-Versuche, Settings | fertig |
| 1.2 | Login, Logout, Überall abmelden, Passwort ändern, Rate-Limit | fertig (API + CLI; Oberfläche in 1.4/7.1) |
| 1.3 | Security-Header, CSP, HSTS, CSRF, `.htaccess`, Fehlerbehandlung ohne Datenlecks | fertig (live in DDEV mit `scripts/check-headers.sh` geprüft) |
| 1.4 | Loading-Screen, Login-Screen | fertig (Loading-Screen per D-096 durch Animation im Login ersetzt) |
| 1.5 | Erstes Test-Deployment auf Plesk nach `DEPLOYMENT.md` | verworfen (Nutzer: lokal mit DDEV testen, D-092) |

## Phase 2 – Kern: Heute

| ID | Item | Status |
|---|---|---|
| 2.1 | Tagesarten (anlegen/ändern/löschen), Protein-Standard, Wochenvorlage, Tage mit Tagesgrenze 02:00 (mit Seed aus `DEFAULTS.md`) | fertig (API; Oberflächen in 2.3/2.4/7.1) |
| 2.2 | Fachlogik: Sollwerte, Fett-Richtwert, Checkpoints, Offen-Werte (+ Tests) | fertig (zusätzlich kcal-Bewertung, Formatierung, Begrüßung) |
| 2.3 | Heute-Screen: Tabs, situative Begrüßung (BRIEFING §4a, Fachlogik + Tests), Tagesart-Chip, Balken mit Marker, Pop-up | fertig (Zauberstab/„+“ noch deaktiviert bis Phase 3/5; Einträge folgen mit 2.5) |
| 2.4 | Tagesart-Picker (Tagesart, Uhrzeit-Rad, Dauer) | fertig |
| 2.5 | Einträge: anlegen, bearbeiten, löschen, Schnappschuss, nachtragen | fertig (API inkl. Anlegen; Oberfläche: Liste, Bearbeiten im Mengen-Sheet, Löschen mit Bestätigung; Anlegen-Oberfläche mit 3.2/3.3, Nachtragen-Oberfläche mit Datumswechsel in 3.2) |

## Phase 3 – Hinzufügen & Bibliothek

| ID | Item | Status |
|---|---|---|
| 3.1 | Bibliothek mit Startprodukten und Richtwerten | fertig (API, Seed: BLS-Richtwerte, Milch, Whey, Startprodukte) |
| 3.2 | Schnell-Eintrag-Sheet (Suche, Gerichte, Shakes, Häufig um diese Zeit) | fertig (Gerichte mit Phase 4) |
| 3.3 | Mengen-Sheet (Stepper, Schnellwahl, Uhrzeit, „Danach offen“) | fertig (inkl. Tagesauswahl zum Nachtragen) |
| 3.4 | Open-Food-Facts-Proxy mit Cache (Barcode + Namenssuche) | fertig |
| 3.5 | Barcode-Scan im Browser | fertig (ZXing, manuelle Eingabe als Alternative; auf dem iPhone noch real zu testen) |
| 3.6 | Produkt anlegen (Stepper-Liste) | fertig |
| 3.7 | Essen-Tab: Bibliothek mit Suche, Kategorie-Pills, Typ-Filter | fertig (Gerichte-Segment mit Phase 4) |

## Phase 4 – Meal Prep

| ID | Item | Status |
|---|---|---|
| 4.1 | Meal-Prep-Editor (Zutaten, Live-Summe, Portionen) | fertig |
| 4.2 | Gerichte mit Portionszähler, Eintragen, Archiv, „Nochmal kochen“ | fertig |

## Phase 5 – Vorschläge

| ID | Item | Status |
|---|---|---|
| 5.1 | Fachlogik Shake-Regeln + Essens-Vorschläge (+ Tests) | fertig (Regel-Reihenfolge D-121 bestätigt) |
| 5.2 | Zauberstab-Sheet | fertig |

## Phase 6 – Verlauf

| ID | Item | Status |
|---|---|---|
| 6.1 | Fachlogik Bewertung (±5 %) und Bilanzen (+ Tests) | fertig |
| 6.2 | Woche: Bilanzkarte, Tabelle mit Σ-Spalte | fertig |
| 6.3 | Monat: Kalender | fertig |
| 6.4 | Jahr: Monatsbalken | fertig |

## Phase 7 – Feinschliff

Reihenfolge (Nutzer, 2026-10-17): 7.1 und 7.3 vor Phase 6. Geändert (Nutzer, 2026-10-19): alle restlichen Punkte außer „Später / vielleicht“ **vor** den ersten Deploy-Check ziehen, Reihenfolge 7.4, 7.2, 7.5, 7.6 (umgesetzt: 7.6 vor dem Abschluss von 7.5); danach Deploy-Vorbereitung und erster Deploy-Check.

| ID | Item | Status |
|---|---|---|
| 7.1 | Menü und alle Einstellungen (inkl. Konto löschen mit Passwort, D-082; Tagesarten & Sollwerte mit Modal „Richtwerte ermitteln“, Screens 19/20, D-108) | fertig |
| 7.2 | Theme-Schalter System/Hell/Dunkel (flackerfrei) | fertig |
| 7.3 | PWA: Manifest, Icons, Service Worker (nur App-Shell) | fertig |
| 7.4 | Animationen (Sheets, Balken), `prefers-reduced-motion` | fertig (Sheets fahren ein, Schließen ohne Animation, D-155; Crossfade, Balken, Login; kein weiches Scrollen bei Reduced Motion) |
| 7.5 | ~~Barrierefreiheit-Check~~ (gestrichen, D-149), abschließendes Security Audit | fertig (A11y gestrichen, D-149; Audit siehe `SECURITY.md`; Fund 7 durch festen Username gelöst, D-152) |
| 7.6 | Admin-Doku (Betrieb, Deployment, User-CLI) und Nutzer-Doku (inkl. PWA-Installation und Gesundheits-Hinweis aus dem Richtwerte-Modal) | fertig (`docs/BETRIEB.md`, `docs/ANLEITUNG.md`) |

## Phase 8 – Deploy

| ID | Item | Status |
|---|---|---|
| 8.1 | Deploy-Vorbereitung: Release-Paket per Skript (`scripts/build-release.sh`), Ablauf in `DEPLOYMENT.md` | fertig |
| 8.2 | Erster Deploy-Check auf Plesk (`DEPLOYMENT.md` › „Erster Deploy-Check“) | in Arbeit (Header-Check und Client-IP bestanden, Gerätetest läuft; offen: Trusted Types, weitere Funde vom Nutzer) |

## Phase 9 – Nach dem Start

| ID | Item | Status |
|---|---|---|
| 9.1 | Vergangene Tage ansehen und nachtragen (Tageswechsel, Banner, Tagesbilanz, Verlauf antippbar, Fenster 7 Tage auf dem Server), neuer Kopf auf Heute (D-176–D-178) | fertig |
| 9.2 | Seite hinter offenen Sheets scrollt nicht mit (D-182) | fertig (auf dem iPhone noch zu prüfen) |
| 9.3 | Halbe Stückzahlen bis 5 (D-181) | fertig |
| 9.4 | Tage aus der Statistik nehmen, Schalter in der Tagesauswahl (D-180, Migration 018) | fertig |
| 9.5 | Apple-HIG-Review (`design/proposals/apple-redesign/`): Aktionsleiste auf Heute, `--text-muted` Light, Sheets per Wischen schließen (D-183–D-185); übrige Vorschläge verworfen (D-186) | fertig (Wischen auf dem iPhone noch zu prüfen) |
| 9.6 | Micro-Animationen: Tipp-Feedback auf allen Buttons/Links, einheitlicher, spürbarerer Bildschirmwechsel inkl. Menü und Einstellungsseiten, Motion-Tokens (D-187) | fertig (auf dem iPhone noch zu prüfen) |

## Phase 10 – Rückmeldungen aus dem Alltag

| ID | Item | Status |
|---|---|---|
| 10.1 | Trainings-Zielwerte nach Uhrzeit: bei Training vormittags/mittags/früher Nachmittag statt Tagessoll (z. B. 1.700 kcal um 10 Uhr) ein Mindestmaß an KH/kcal bis kurz vor dem Training. Bedarf aus der Differenz Trainingstag ↔ Ruhetag ableiten (Intensität). Darstellung im Balken noch offen. → Bedarf nach Uhrzeit und Körpergewicht, Checkpoint − 2 h, Marker auch in „Danach offen“ (D-188) | fertig |
| 10.2 | Trainings nach kcal-Abweichung sortieren (klein → groß): Ruhetag zuerst, dann kcal aufsteigend, überall gleich (D-189) | fertig |
| 10.3 | Verarbeitungsgrad (NOVA o. ä. aus Open Food Facts) im Verlauf auswerten: Anteile, Grenzwerte, passende Texte. Welche Felder die Schnittstelle liefert, vorab prüfen. → NOVA-Gruppe, Karte „Verarbeitung“ in Woche/Monat/Jahr mit Schwellen und Hinweistexten, Nachtrags-Skript (D-190) | fertig |
| 10.4 | Pull-to-Refresh; Fix: manchmal bleibt nur das Skeleton stehen, bis die App neu geöffnet wird → Timeout 20 s, Runterziehen lädt neu, Neuladen nach ≥ 1 min im Hintergrund (D-191) | fertig (auf dem iPhone noch zu prüfen) |
| 10.5 | Entwürfe beim Hinzufügen von Gerichten/Produkten behalten, wenn man auf dem Handy die App wechselt → Entwurf im Gerät, 24 h, an den Nutzer gebunden (D-192) | fertig (auf dem iPhone noch zu prüfen) |
| 10.6 | Zutaten von Gerichten in der Bibliothek speichern; bestehende Gerichte von Nutzer 1 nachträglich migrieren → neue Zutaten als Markenprodukt, Migration 021 stellt bestehende „Zutaten“ um (D-193) | fertig |
| 10.7 | Fix: Meldung „Eingabe widerrufen“ erscheint oft nach Entsperren des Bildschirms → Eingabefeld verliert beim Verlassen der App den Fokus (D-194) | fertig (auf dem iPhone noch zu prüfen) |
| 10.8 | Essen per Foto + KI hinzufügen (Foto vom Essen und Foto der Nährwerttabelle), Version 2.0 (D-197, Screens `design/proposals/ki-foto/`) | fertig (live seit 2026-11-28, Version 2.0.0) |
| 10.9 | Verarbeitung: Schalter in den Einstellungen (D-195), mehr NOVA-Werte durch Schätzung aus der Zutatenliste, langsameres Nachtrags-Skript und Handeinordnung (D-196) | fertig |

### Plan 10.8 – Essen per Foto + KI (Version 2.0)

Umgesetzt 2026-11-28, Entscheidungen in D-197. Der Plan unten ist der Stand vor der Umsetzung (Recherche, Anbieter).

**Funktion**
- Neuer Weg im Hinzufügen-Sheet neben Suche und Barcode: Symbol Kamera + KI (`lucide-react`, z. B. `Camera` mit `Sparkles`).
- Zwei Modi: **Foto vom Essen** (KI erkennt Gericht/Lebensmittel und schätzt Nährwerte) und **Foto der Nährwerttabelle** (KI liest die Werte pro 100 g/ml bzw. pro Portion ab; ersetzt die frühere Ablehnung „Foto der Nährwerttabelle“ aus D-014, die mit 10.8 auf Nutzerwunsch neu bewertet wird).
- Optionaler Hinweistext, z. B. „Zupfkuchen von Bäckerei X“, der mitgeschickt wird.
- Abfrage vorab: **Gewicht schätzen lassen** oder **eigenes Gewicht angeben**. Mit Gewicht liefert die KI Werte pro 100 g und Primed rechnet die Portion; ohne Gewicht schätzt die KI die ganze Portion samt Gewicht.
- Antwort im Primed-Format: Name, Kategorie (eine der zehn), Basis (100 g/100 ml/Stück), kcal, Protein, KH, Zucker, Fett, Packungs-/Portionsgröße, Konfidenz und kurze Begründung.
- Bestätigung vor dem Speichern: „Sieht nach … aus: X kcal, Y g Protein … Jetzt hinzufügen?“ mit Bearbeiten (Produktformular vorbefüllt) und Abbrechen. Gespeichert wird wie ein manuelles Produkt (Quelle `ai`), danach Mengen-Sheet wie gewohnt.
- Nutzungshinweise im Sheet: Schätzung, kann deutlich danebenliegen; keine Personen fotografieren; Foto wird nur zur Auswertung an den Anbieter geschickt und von Primed nicht gespeichert.

**Technik und Sicherheit**
- Aufruf nur über die API (neuer Endpunkt, z. B. `POST /v1/ai/food-photo`), API-Key nur in `.env` auf dem Server, nie im Frontend.
- Bild clientseitig verkleinern (z. B. max. 1024 px, JPEG), Größenlimit serverseitig (z. B. 1,5 MB), nur JPEG/PNG/HEIC→JPEG, Magic-Bytes prüfen; Body-Limit der API dafür gezielt anheben.
- Ausgehende Anfrage über `CurlFetcher` mit Host-Allowlist für den gewählten Anbieter.
- Antwort der KI ist nicht vertrauenswürdig (OWASP LLM05): strukturierte Ausgabe (JSON-Schema), serverseitig validieren wie `FoodInput`, Plausibilitätsgrenzen wie bei OFF; nur Text über React.
- Rate-Limit je User (z. B. 20 Fotos/Tag) und Kostenobergrenze beim Anbieter.
- Kein Speichern der Fotos auf dem Server, nur das bestätigte Produkt.
- Datenschutz: Fotos sind personenbezogen möglich (Personen, Umgebung) und gesundheitsnah → Hinweis, Einwilligung beim ersten Benutzen, Auftragsverarbeitung/Bedingungen des Anbieters prüfen.
- Version 2.0, Security Audit, neue Abhängigkeiten vermeiden (HTTP über vorhandenen Fetcher).

**Anbieter (Recherche 2026-11-28)**
| Option | Kosten | Daten | Zulässig für Primed |
|---|---|---|---|
| Gemini API, Gratis-Tarif | 0 € | Für Nutzer im EWR gelten laut Bedingungen (Stand 23.03.2026) die Datenregeln des bezahlten Tarifs (kein Training) | Bedingungen: Apps für Nutzer im EWR nur mit bezahltem Tarif; Nutzung „für berufliche/geschäftliche Zwecke, nicht für Verbraucher“, ab 18. Für reine Eigennutzung Grauzone (keine Rechtsberatung) |
| Gemini API, bezahlt (z. B. Flash-Lite) | Cent-Bereich pro Monat bei wenigen Nutzern | kein Training, Logs nur befristet zur Missbrauchserkennung | ja |
| NVIDIA API Catalog, „Free Endpoint“ | Gratis-Credits | Eingaben dürfen zur Verbesserung von NVIDIA-Produkten genutzt werden (§ 3.3); keine Gesundheits-/personenbezogenen Daten (§ 4.3) | **nein**: nur „internal testing and evaluation, not in production“ (§ 1.2, § 1.4); Produktion nur mit Abo |
| Claude API | Cent-Bereich | kein Training mit API-Daten | ja |

Empfehlung: Gemini bezahlt (Flash-Lite mit Bild-Eingabe) oder Claude API; beide mit Tageslimit. Offen für den Nutzer: Anbieter, Tarif, Kostenobergrenze, ob Freunde das Feature bekommen.

## Phase 11 – Impeccable-Kritik der Referenz-Screens

| ID | Item | Status |
|---|---|---|
| 11.1 | Heute: Ergebniszeile bis zum Checkpoint (zweizeilig) und Rückmeldung nach dem Eintragen (D-205, D-206) | fertig |
| 11.2 | Zustände: leerer Tag, Ladefehler mit „Nochmal versuchen“, Suche ohne Treffer (D-207) | fertig |
| 11.3 | Mengen-Sheet: unpassende Einheiten durchgestrichen (D-208) | fertig |
| 11.4 | Verlauf: Woche als Tageszeilen mit Durchschnittswerten und Verarbeitung, Jahr ohne Satz mit absoluten Kacheln (D-209) | fertig |
| 11.5 | Referenz-Screens als Aufnahmen der App, `npm run screens` (D-210) | fertig |
| 11.8 | Durchschnittswerte (Ø KH, Zucker, Fett) auch in Monats- und Jahresbilanz (D-211) | fertig |
| 11.9 | Bilanzkarte mit Trennlinien (D-212), Kalender als Karte, Legende ganz unten (D-213) | fertig |
| 11.11 | Körpergewicht als eigene Einstellung „Körperdaten“ (D-214) | fertig |
| 11.10 | Einordnung im Verlauf: „Das Wichtigste“, bewertete Werte, Körperdaten (D-215) | in Arbeit (Kern in 2.2.0; Abschluss-Liste in `design/proposals/verlauf-zusammenfassung/README.md`) |
| 11.12 | Ausliefern 2.2.0 mit Migration 025 | fertig (2026-11-29) |
| 11.13 | Fehlende Bausteine der Einordnung: Wendepunkt, Jahreszeit Fett/Winter, Jahres-Trainingstage, Spiel-Vortag (der Hinweis zu Gewichtsab- und -zunahme geht in 12.4 auf, D-218; D-220) | fertig |
| 11.14 | Bestehende Texte nach Katalog Abschnitt 5 (Begrüßung, Verarbeitung, Vorschläge; D-221) | fertig |
| 11.15 | Tests, Security Audit, Doku (DESIGN, BRIEFING, ARCHITECTURE, Textkatalog), Referenz-Screens; ausgeliefert mit 2.3.0 (ein Paket, D-219) | fertig (Referenz-Screens noch neu aufnehmen: `npm run screens` braucht den Demo-Zugang) |
| 11.6 | Kontrast Akzent-Schrift und Statusfarben in Light (Entwurf 05, Optionen A/B/C) | blockiert (Entscheidung des Nutzers offen) |
| 11.7 | Gruppenlabels in normaler Schreibung statt Versalien (Entwurf 06) | blockiert (Entscheidung des Nutzers offen) |

## Phase 12 – Gönnertage, Gewicht, Energiebilanz, Farbregeln und Aktivität (Version 2.3.0)

Ziel: die tatsächliche Energiebilanz realistisch abbilden, ohne dass einzelne Ausreißer die Zielerfüllung verfälschen; Gewichtswirkung gegen den geschätzten Verbrauch statt gegen das Soll. Ein Release-Paket 2.3.0 zusammen mit 11.13–11.15, Auslieferung 05.12.2026 (D-219).

| ID | Item | Status |
|---|---|---|
| 12.1 | Gönnertag: Schalter je Tag (Symbol `Hamburger`), schließt „nicht mitzählen“ aus, Fenster 7 Tage; zählt in kcal-Summe, Bilanz gegen Soll, Energiebilanz und Verarbeitung, nicht in Bewertung ✓/↓/↑, Kacheln, Durchschnittswerte, bewertete Zeilen und „Das Wichtigste“ (D-216) | fertig (Migration 026) |
| 12.2 | Heute an Gönnertagen: Soll, Balken, Checkpoint wie immer, Pill „Gönnertag“ statt Tagesbewertung, Begrüßung ohne Hinweis auf Überschuss (D-216) | fertig |
| 12.3 | Körperdaten: Gewicht als Start, Aktuell, Ziel (alle optional); Änderungen von „Aktuell“ mit Datum im Hintergrund gespeichert, Zeiträume rechnen mit dem damals gültigen Gewicht; Alltag wie im Fragebogen (vorbelegt sitzend); Zahlenfeld 0,1 kg, Startdatum wählbar, Bestand als Start und Aktuell. Migration (D-217, D-218) | fertig (Migration 027) |
| 12.4 | Verlauf: Zeile „Energiebilanz“ (geschätzter Verbrauch, rechnerisch ± kg, % pro Woche gegen Ziel-Richtung, Waage-Abgleich, Tipp), Zusatzzeile „x Gönnertage · y nicht mitgezählt“, Satz in „Das Wichtigste“ ab Häufung; Bilanzkarte Variante A aus `design/proposals/verlauf-zusammenfassung/bilanzkarte.html` (D-216, D-218) | fertig |
| 12.5 | Tests, Security Audit, Doku, Referenz-Screens, Version 2.3.0 | fertig (Referenz-Screens wie 11.15) |
| 12.6 | Tag wählen nach Entwurf Variante C, angezeigter Tag getönt (M1), Markierung von heute ersetzt „läuft“ sofort; Gönnertag-Marke neutral (D-223) | fertig (mit Nacharbeit 12.21, 12.24) |
| 12.7 | Farbregeln R1 für die ganze App: Rollen-Tokens, Primed-Tag (`domain/`, nach Toleranz), kcal-Status je Tag nach Ziel-Richtung, Verlauf (bewertete Zeilen, Kacheln, Kalender, Monate im Jahr), Banner grau; DESIGN §3 umstellen (D-224) | fertig (Nacharbeit 12.18–12.20, 12.29, 12.32) |
| 12.8 | Heute: Symbole ✓ ↓ ↑ neben allen Balken ab 20:00 Uhr oder ab dem ersten erreichten Soll (kcal, Protein, KH), vorher volle Balken ohne Symbole; Regeln je Wert, vergangene Tage immer, Gönnertage und nicht gezählte nie; Banner grau (D-224, D-227) | fertig (mit Nacharbeit 12.21) |
| 12.9 | Verlauf Woche: Tageszeile mit genau einem Wort (Aktivität, Ruhetag, Gönnertag oder nicht gezählt; Zukunft aus der Wochenvorlage, ausgegraut), ohne Symbole, ein Strich für den kcal-Status, Gönnertag und nicht gezählt grauer Rahmen, heute Füllstand, kcal und Abweichung oben auf der Linie des Wochentags (D-225) | fertig (mit Nacharbeit 12.14) |
| 12.13 | Tage ohne Einträge nach Tagesende automatisch „nicht gezählt“, abgeleitet statt gespeichert, überall mit `CircleSlash2` (Woche, Kalender, Tag wählen, Tagesbilanz); ersetzt „/“ (D-228) | fertig (mit Nacharbeit 12.21, 12.22) |
| 12.10 | Verlauf: Karte „Aktivität“ in Woche, Monat und Jahr nach der Bilanzkarte, Zeile in „Das Wichtigste“, Zählung, Anteile, Schnitt, Phasen und Sätze als reine Funktionen mit Tests (D-225) | fertig (Nacharbeit 12.15–12.17, 12.26, 12.28, 12.33, 12.34, D-240) |
| 12.11 | lucide-react auf 1.85.0 für `PersonRunning` (D-226) | fertig |
| 12.12 | Tests, Security Audit, Doku, Changelog, Release-Paket 2.3.0 neu (überschreibt das ausgelieferte Paket) | fertig (2026-12-11: Frontend 400 Tests, PHPUnit 275 inkl. Integrationstests in DDEV, Audit ohne Funde, Paket gebaut) |
| 12.14 | Nacharbeit Woche: Tageszeile in zwei Zeilen (oben Wochentag, kcal, Pfeil auf einer Linie; darunter links Datum · Tagesart, rechts die Abweichung), Abweichung nur an bewerteten Tagen; Zeile „Woche“: Ø kcal und Anzahl über die bewerteten Tage statt Summe mit „Ø“ (Fehler) (D-229) | fertig |
| 12.15 | Nacharbeit Aktivitätskarte: Gönnertag-Feld mit normalem Rahmen wie Ruhetag, Tagesart plus kleines Gönnertag-Zeichen; nicht gezählte Tage mit `CircleSlash2`; künftige Tage mit geplanter Art, ausgegraut; Säulen beschriftet (KW, Monate), Jahr mit 12 Monaten; Einzahl/Mehrzahl in Sätzen; Hinweis „Keine Ruhetage“ erst ab 5 erfassten Tagen (D-225, D-229) | fertig |
| 12.16 | Nacharbeit Sätze: Monat mit Vergleich zum Vormonat ab 2 Tagen Unterschied und aktivster/ruhigster Woche, Jahr mit Phasenregel aus D-225 statt nur höchstem und niedrigstem Monat (D-232) | fertig |
| 12.17 | Nacharbeit „Das Wichtigste“: Zeile Aktivität in normaler Schrift mit kleinen Symbolen, Monat und Jahr mit kurzem Vergleich (Entwurf `gesamt.html`, D-225) | fertig |
| 12.18 | Nacharbeit Kacheln Monat und Jahr: „Primed-Tage“, „im Rahmen o. darunter“, „über Soll“, getrennt gezählt (Entwurf `gesamt.html`, D-225) | fertig |
| 12.19 | Nacharbeit Monat und Jahr: Legende als Strich-Legende wie die Woche (Entwurf), Kalender nach derselben Farbregel; Texte „passt, bis ±“ und „zu wenig“ nur nach Ziel | fertig (Zellen kompakt wie im Entwurf, Zukunft zentriert) |
| 12.20 | Nacharbeit R1: kcal-Zeile der Einordnung und Monatsbalken im Jahr werten ein Defizit als „passt“ außer bei „aufbauen“; Rollen-Tokens in `tokens.css`; DESIGN §3 umstellen (D-224) | fertig |
| 12.21 | Nacharbeit Heute: Gönnertag-Pill neutral (D-223); vergangener Tag ohne Einträge mit Pill „nicht gezählt“ und `CircleSlash2`, ohne Symbole (D-228); Symbole auch, wenn kcal über dem Soll liegt; Schutz bei Soll 0 (D-227) | fertig (dazu: Balken auf Heute hatten seit 12.8 keine Breite, behoben) |
| 12.22 | Nacharbeit „nicht gezählt“: automatisch nicht gezählte Tage in Legende und Zeile „nicht mitgezählt“ der Bilanzkarte; Reste von „/“ (`empty`) entfernen; DESIGN.md Tagesauswahl ohne „/“ (D-228) | fertig |
| 12.23 | Fehler: Bilanzkarte zeigt „Ø Protein / 0“, weil `summarize` das Protein-Soll seit D-216 nicht mehr summiert | fertig |
| 12.24 | Nacharbeit Tag wählen: Statusspalte nie leer, auch wenn ein Tag nicht geladen ist (D-223) | fertig |
| 12.25 | „Das Wichtigste“ der Woche erst ab 4 erfassten Tagen, vorher ein Platzhalter („Trag weiter ein …“); Hinweis auf Gönnertag-Häufung erst ab 7 erfassten Tagen; Statistiken und Bilanz bleiben unverändert (D-230) | fertig (Platzhalter ohne Aufnahme freigegeben, D-237) |
| 12.26 | Nacharbeit Aktivitätskarte Monat und Jahr: Fließtext „Anteil an …“ durch eine zweite Zeile aus Symbol, Label und Zahl ersetzen; oben Kalendertage, erfasst, nicht erfasst; darunter wie bisher Aktivität, Ruhe, Gönner; groß die absolute Zahl, rechts daneben deutlich kleiner der Anteil, unten bündig zur Zahl; `PersonRunning` optisch so groß wie die anderen Symbole; Kalendertage = Tage bis gestern; Anteil „erfasst“ und „nicht erfasst“ an den Kalendertagen, Aktivität, Ruhe, Gönner an den erfassten Tagen; Woche bleibt unverändert (D-233); Symbole optisch gleich groß (`PersonRunning` 18/19 px, Kalender 16 px), Spalten über beide Zeilen ausgerichtet | fertig |
| 12.28 | „Das Wichtigste“ passend zum Zeitraum: Woche konkret (einzelne Tage erlaubt), Monat und Jahr nur Schnitte und Anzahl Tage, nie einzelne Tage; höchstens kurze Zusammenfassung, Details bleiben in den Akkordeons (D-234) | fertig |
| 12.29 | Primed-Tag bei Ziel „aufbauen“: Tag unter Soll mit erreichtem Protein zählt als Primed-Tag (BRIEFING §16 Punkt 12, D-233) | fertig (Regel und Text in Einstellungen › Bewertung; Demo-Konto ohne Ziel „aufbauen“, geprüft per Test) |
| 12.30 | Tagesart-Chip auf Heute mit `PersonRunning` statt `Dumbbell` wie im Entwurf `heute2.html` (BRIEFING §16 Punkt 13, D-233) | fertig |
| 12.31 | Woche: heute als Gönnertag oder nicht gezählt mit grauem Rahmen statt Füllstand (BRIEFING §16 Punkt 14, D-233) | fertig (gleicher grauer Rahmen wie Gönnertage, per Test geprüft) |
| 12.32 | Bilanzkarte und Zeile „Kalorien“: Einordnung gegen das Soll („im Soll“, „leicht unter Soll“, „über Soll“ …) statt „Defizit“/„Überschuss“; diese Wörter nur noch in der Energiebilanz gegen den Verbrauch (D-238) | fertig |
| 12.33 | Jahr: Kacheln (Primed-Tage, im Rahmen o. darunter, über Soll) und Monatsbalken gehören zusammen, nicht in getrennten Karten (Wunsch vom 11.12.) | fertig (Kacheln in Monat und Jahr in der Bilanzkarte vor den Werte-Zeilen, Balken und Kalender eigene Karten; D-239) |
| 12.34 | „Das Wichtigste“ und Jahresbilanz: Durchschnitte und Zusatzzeilen (Ø Aktivitätstage, Ø Protein, Gönnertage mit Ø, nicht mitgezählt) sinnvoll gruppieren, Doppelungen mit der Aktivitätskarte prüfen (Wunsch vom 11.12.) | fertig (D-239) |
| 12.35 | Akkordeons im Verlauf mit klarer Hierarchie: Aussage, dann Tipp, Erklärungen und Rechenwege gesammelt darunter, klein und abgesetzt (Wunsch vom 11.12., gilt als Regel für alle Screens, DESIGN.md) | fertig |
| 12.27 | KI-Schätzung: Gewicht bei „Ich gebe an“ antippen und eintippen wie im Mengen-Sheet, nicht nur mit Plus und Minus (D-231) | fertig (per Test geprüft; Aufnahme braucht die KI-Freigabe für `demo` in der lokalen `.env`) |

Reihenfolge nach Phase 12 (D-237): 16 → 14 → 15 → 17 → 13 (17 eingeschoben, D-248). Die Nummern bleiben, damit Verweise stimmen.

## Phase 16 – Aufräumen (Version 2.4.0)

Ziel: weniger ist mehr. Bestehende Screens als Ganzes prüfen statt neue Teile anzuhängen; Code nur in freigegebenen Bereichen vereinfachen.

| ID | Item | Status |
|---|---|---|
| 16.1 | Einstellungen „Körperdaten“ aufräumen: Screen als Ganzes analysieren, Entwurf vorlegen, nach Freigabe umsetzen | fertig (D-242) |
| 16.2 | Einstellungen „Shakes“ aufräumen: Screen als Ganzes analysieren, Entwurf vorlegen, nach Freigabe umsetzen | fertig (D-243) |
| 16.3 | `domain/insights.ts` aufteilen (Einordnung, „Das Wichtigste“, Satzregeln) | fertig (`insightsBase.ts`, `insightRows.ts`, `insightFocus.ts`, `insightPatterns.ts`; `insights.ts` bleibt Einstieg) |
| 16.4 | `TodayScreen.tsx` verkleinern: Balken, Symbole, Tagesbilanz als eigene Komponenten | fertig (`MacroCard.tsx` mit `DayBalance`, `TodaySkeleton.tsx`; 837 → 529 Zeilen) |
| 16.5 | Doppelungen zusammenführen: Monatsnamen, KW-Berechnung, Zahlenformat mit Komma (`activity.ts`, `history.ts`, `insights.ts`) | fertig (Monatsnamen und ISO-Woche aus `history.ts`, `formatFixed1` in `format.ts`, ISO-Wochentag in `WeekView`/`ActivityCard` aus `history.ts`) |
| 16.6 | `AiPhotoSheet.tsx` und `AddSheet.tsx` prüfen und vereinfachen | fertig (Trefferlisten als ein `ResultItem` in `FoodLists.tsx`, `QuickAdd`/`NoHits`; KI: `AiResultView.tsx`, `PhotoArea.tsx`, Fehlermeldung einmal definiert; Kandidat für später: `IngredientSearchSheet.tsx` baut die Trefferzeile noch selbst) |

## Phase 14 – Verarbeitung (NOVA) prüfen und verbessern (Version 2.5.0, fertig)

| ID | Item | Status |
|---|---|---|
| 14.1 | Diagnose: Leseabfrage auf dem Server (größte NOVA-4-Quellen, kcal ohne NOVA-Gruppe, Abdeckung); Nutzer empfindet den Anteil als zu hoch | fertig (Abfrage `scripts/sql/nova-diagnose.sql`; Ergebnis 11.12.2026, 49 Tage: NOVA-4-Anteil 54,6 %, Abdeckung 66 %. Ursache 1: OFF-Produkte zu 77,6 % NOVA 4 (Pommes, Tiefkühlpizza, Toast/Abpackbrot, Proteindrinks/-joghurts, Riegel) – nach NOVA-Definition meist korrekt, einzelne fraglich (Hähnchenbrustfilet). Ursache 2: eigene Produkte haben nie eine NOVA-Gruppe (0 kcal bekannt) – Döner, Pizza, KFC, Kuchen fehlen deshalb ganz; Gerichte nur teilweise erfasst. KI-Eintrag Dürüm als NOVA 4. Kein Rechenfehler gefunden) |
| 14.2 | E1: NOVA-Gruppe im Produktformular von Hand setzen und korrigieren (alle Quellen); eine Änderung rechnet frühere Einträge, Gerichte und Gericht-Einträge des Produkts neu (D-244) | fertig (Feld „Verarbeitung“: unbekannt · gering · mittel · hoch mit Erklärung, bei Supplements ausgeblendet; `ProcessingRefresh` in einer Transaktion mit dem Speichern) |
| 14.3 | E2: „Woher kommt der Anteil?“ – die größten NOVA-4-Quellen des Zeitraums in der Verarbeitungs-Karte (D-244) | fertig (Block „Woher die X % kommen“ mit den drei größten Quellen als Anteil der bewerteten kcal, nach Tipp und vor der Erklärung; `upfSources` je Tag in `GET /v1/history`, gleiche gezählte Tage wie der Anteil) |
| 14.4 | Eigene Produkte nachtragen: Export `scripts/sql/nova-own-foods.sql`, Zuordnung als JSON, `bin/nova-set.php` setzt die Gruppen und rechnet neu (D-244) | fertig (49 eigene Produkte am 11.12.2026 per SQL in phpMyAdmin gesetzt, Vorschläge von Claude, vom Nutzer freigegeben; danach 49 Tage: Abdeckung 66 → 96,1 %, NOVA-4-Anteil 54,6 → 60,9 %; offen bleiben 4.275 kcal aus 7 Gerichten mit Zutaten ohne Gruppe) |
| 14.5 | Verlauf Jahr: Karte mit Monatsbilanz-Balken entfernen (Nutzerwunsch, D-245) | fertig |

## Phase 15 – Gerichte: Portionen oder Teilmenge (Version 2.6.0, fertig)

| ID | Item | Status |
|---|---|---|
| 15.1 | Gericht wahlweise „portionieren“ (wie bisher) oder „Gesamtmasse“ (z. B. Nudelsalat: beim Eintragen die entnommene Menge in g angeben); statt der Portions-Kacheln ein Balken für den Rest; Wechsel auch nachträglich (Rest portionieren oder Rest als Teilmasse entnehmen). Entwurf, Datenmodell und Migration vorher abstimmen | fertig (D-246, D-247; Migration 028; „Portionen | Nach Gewicht“ im Editor mit zwei Wertezeilen, Eintragen in g mit „Rest“, nach dem ersten Eintrag stellt der Editor den Rest ein) |

## Phase 17 – Nacharbeit vor der Roadmap (Version 2.7.0)

Wünsche vom 11.12.2026, vor Phase 13 (D-248).

| ID | Item | Status |
|---|---|---|
| 17.1 | Gerichte: Suche im Archiv („Nochmal kochen“), filtert die Liste nach Namen | fertig |
| 17.2 | Verlauf: Verarbeitung als letztes Akkordeon in der Bilanzkarte statt eigener Karte (Aussage, Tipp, Quellen, Erklärung klein am Ende) | fertig (`processingRow` in `insightRows.ts`, Stufe `mid` für „mittel“ in Ocker wie D-190; Zeile erscheint auch unter 3 bewerteten Tagen; Farbpunkte der Anteile vor der Zahl, damit „hochverarbeitet“ ins Akkordeon passt) |
| 17.3 | Aktivitätskarte Monat und Jahr: Kalendertage erst ab dem Kontostart statt ab dem 1. des Zeitraums | fertig |
| 17.4 | „Das Wichtigste“ nach Relevanz statt fester Reihenfolge: Bedeutung × Ausmaß, Monat und Jahr als Gesamturteil, Verarbeitung als Thema, „Vor dem Training“ in Monat und Jahr erst ab der Hälfte der Trainings; Texte vorher per Aufnahme freigeben (D-249) | fertig (Aufbau mit dem Nutzer abgestimmt: fünf Stufen, „Start in den Monat“, ein Absatz je Thema ohne Doppelungen und Verweise, ein positiver Satz; Texte im Demo-Konto geprüft) |
| 17.5 | Verlauf Jahr: Strich-Legende entfernen (nur noch unter dem Monatskalender) | fertig |
| 17.7 | Fehler KI-Foto: Gewicht bei „Ich gebe an“ ließ sich nicht sichtbar eintippen; die Eingabefeld-Optik des Formulars (Rahmen, Innenabstand) lag auch auf der Zahl des Steppers, getippte Ziffern waren abgeschnitten (seit 12.27) | fertig (Regel nur noch für die eigenen Felder, im Browser mit Touch-Emulation geprüft) |
| 17.8 | Bewertungszeilen feiner: Vor dem Training 4 Stufen, Protein 4 Stufen mit Untergrenze 1,6 g/kg beim Ziel „abnehmen“, Kohlenhydrate 4, Zucker 4, Fett 5 Stufen, Tipp je Stufe, Erklärungen nach Ziel (D-250) | fertig (Stufen in `insightRows.ts`, Grenzen in `insightsBase.ts`; Protein-Band 1,6–2,4 g/kg beim Abnehmen, Kalorien-Zeile mit Satz nach Ziel; Farben unverändert ok/low/high) |
| 17.9 | Aktivitätskarte: Woche in Stufen (ruhig 1–2, ausgewogen 3–4, hoch 5, sehr viel ab 6), Hinweis ab 4 Trainingstagen am Stück, feinere Stufen in Monat und Jahr (D-250) | fertig (`longestStreak`, Stufen erst ab 5 erfassten Tagen, davor „Bisher …“; Monat und Jahr: Schnitt mit Stufe sehr aktiv ab 5, aktiv ab 3,5, ausgewogen ab 2, sonst eher ruhig, dazu „Längste Serie“ ab 4 Tagen am Stück) |
| 17.10 | „Das Wichtigste“: ein Satz zum Vergleich mit dem Vorzeitraum, nur bei deutlicher Änderung; Woche und Jahr laden den Vorzeitraum dafür nach (D-250) | fertig (`insightCompare.ts`: Primed-Anteil ab 20 Prozentpunkten, Ø Protein ab 10 % und 10 g, Hochverarbeitetes ab 10, Zucker ab 5 Prozentpunkten, Abstand zum Kalorien-Soll ab doppelter Toleranz; beide Zeiträume mit mindestens 4 bewerteten Tagen; der deutlichste Wert als Satz vor „Gut lief“, das Lob überspringt dieses Thema) |
| 17.6 | Tests, Security Audit, Doku, Changelog, Release 2.7.0 | geplant |

## Phase 13 – Ideen für Vorschläge (Version 2.8.0)

| ID | Item | Status |
|---|---|---|
| 13.1 | Ideen-Sammlung statt Live-KI: Kombinationen aus Richtwerten (z. B. „2 Brötchen mit 150 g Magerquark und 1 TL Honig ≈ … kcal · … g P · … g KH“), nach Situation gewählt und skaliert, Tipp öffnet das Mengen-Sheet; Ideen gemeinsam mit dem Nutzer (mag / mag nicht). Offen: E7 (Sammlung statt Live-KI bestätigen), E8 (gemeinsame Grundsammlung oder je Konto) | geplant (Entscheidungen offen) |

## Später / vielleicht

| ID | Item | Status |
|---|---|---|
| L.1 | KI-Empfehlungen in Textform (z. B. Gemini); Grundlage seit 10.8 vorhanden (D-197) | geplant |
| L.2 | Passkey / 2FA | geplant |
| L.3 | Schlafenszeit in Vorschlägen | geplant |
| L.4 | Offline-Modus | geplant |

## Verworfen

Foto der Nährwerttabelle · Foto mehrerer Packungen · Export · Mahlzeiten-Slots · gespeicherte Kombis · separate Trainingsarten · Bottom-Navigation · Ampel-Bewertung · übrige Vorschläge aus dem Apple-HIG-Review: Dynamic Type, 44-pt-Trefferflächen, Icon-/Marker-Kontrast, Wisch-Knopf „Löschen“, Kontrast-erhöhen-Modus, Zurück-Geste im Menü, Mindestschrift 12 px im Verlauf, Tab-Bar unten, Löschen mit Rückgängig, Darstellung ohne eigene Einstellung (D-186) · Verbrauch automatisch aus dem Gewichtstrend kalibrieren (D-217) (siehe `DECISIONS.md`)
