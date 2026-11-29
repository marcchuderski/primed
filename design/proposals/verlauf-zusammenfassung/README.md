# Einordnung im Verlauf – Stand und Abschluss

Stand: 29.11.2026 · Version 2.2.0 gebaut (`build/release-2.2.0-deef374`), noch nicht ausgeliefert · Entscheidung D-215 · Roadmap 11.10

## Entwürfe in diesem Ordner

| Datei | Inhalt | Status |
|---|---|---|
| [`aufbau.html`](aufbau.html) | Aufbau: „Das Wichtigste“, Bilanzkarte mit bewerteten Werten (Urteil, Skala, Bedeutung, Tipp) | **freigegeben, umgesetzt** (Variante A, Wert und Pfeil oben bündig) |
| [`texte.html`](texte.html) | Textkatalog: Bedingungen, Texte, Quellen, Körperdaten, Vorschläge für bestehende Texte | Abschnitte 1–4 weitgehend umgesetzt, Abschnitt 5 offen (siehe unten) |
| [`alternativen.html`](alternativen.html) | Darstellungen B–E zur Auswahl | verworfen, A gewählt |
| [`index.html`](index.html) | früher Entwurf (Zeilen plus Fließtext in eigener Karte) | überholt |

## Umgesetzt (2.2.0)

- **Fachlogik** `frontend/src/domain/insights.ts` (+ Tests): Zeilen für Vor dem Training, Kohlenhydrate, Zucker, Fett, Protein, Kalorien; „Das Wichtigste“ mit Rangfolge Grundumsatz → Vor dem Training → Trainings-/Ruhetage (inkl. Einzeltage in der Woche, Defizit an Ruhetagen) → Defizit-Tempo → KH → Zucker → Fett → Protein → Überschuss; Jahr: Konstanz, bester/knappster Monat, Zucker im Sommer, Jahresbilanz in kg; Monat: beste/knappste Woche. Ab 3 gezählten Tagen.
- **Oberfläche** `features/history/Insights.tsx` (`FocusCard`, `InsightRows`), eingebunden in `HistoryScreen` und `BalanceCard` (Fallback: Durchschnittswerte unter 3 Tagen).
- **Körperdaten** `features/menu/BodyPage.tsx`: Gewicht, Größe, Geburtsjahr, Geschlecht (alle optional).
- **API**: Migration `025_body_data` (`height_cm`, `birth_year`, `sex`), Validierung in `SettingsController`, `GET /history` mit `trainingStart`, `durationMin`, `meals` je Trainingstag (`EntryRepository::mealsByDate`), Tests in `SettingsFlowTest`, `HistoryFlowTest`.
- **Doku**: D-214, D-215, CHANGELOG 2.2.0, ROADMAP 11.10/11.11, DEPLOYMENT (025 „offen“), In-App-Changelog.

## Offen zum Abschluss

Reihenfolge nach CLAUDE.md: erst Funktionen, dann Tests, Security Audit, Doku, Screens, Release.

### 1. Ausliefern
- [ ] Datenbank-Backup, `025_body_data.sql` in phpMyAdmin ausführen, Paket hochladen (`httpdocs/` mit geleertem `assets/`, `primed-app/` wegen API-Änderung).
- [ ] In `docs/DEPLOYMENT.md` bei 025 das Datum eintragen, in `docs/CHANGELOG.md` „ausgeliefert“ vermerken.

### 2. Noch nicht umgesetzte Bausteine (Textkatalog)
- [ ] 4.10 **Wendepunkt** im Jahr (KH an Trainingstagen ab einem Monat dauerhaft im/außerhalb des Bereichs).
- [ ] 4.10 **Jahreszeit beim Fett** (bisher nur Zucker) und **Winter** (bisher nur Sommer).
- [ ] 4.10 **Trainings- und Ruhetage übers Jahr** als eigener Satz (bisher greifen die allgemeinen Regeln aus 4.3).
- [ ] 4.0 **Vortag eines Spiel-/Intensivtags** (KH am Vortag unter Bereich).
- [ ] 4.7 Überschuss: Bedingung „Training nicht unter Soll“ prüfen (heute: nur, wenn kein Trainingstag-Satz greift).
- [ ] **Kalorien: Hinweis zu Gewichtsab- und -zunahme** (Wunsch des Nutzers) in der Zeile „Kalorien“ (Bedeutung) und, wenn auffällig, in „Das Wichtigste“, für Defizit **und** Überschuss:
  - Ohne Gewicht: „Rechnerisch entspricht das etwa {g} g {weniger|mehr} Körpergewicht pro Woche.“ (Ø kcal pro Tag × 7 / 7.700 kcal je kg; Jahr: in kg über den Zeitraum).
  - Mit Gewicht zusätzlich in % pro Woche mit Einordnung: Abnahme 0,5–1 % pro Woche schont Muskeln (Helms et al. 2014), darüber Hinweis auf Muskel- und Leistungsverlust; Zunahme: Bereich für mageren Aufbau (z. B. 0,25–0,5 % pro Woche, Quelle vor Umsetzung prüfen, etwa Iraki et al. 2019), darüber Hinweis, dass ein größerer Teil als Fett ansetzt.
  - Innerhalb der Toleranz: „Rechnerisch hältst du dein Gewicht.“
  - Immer als „rechnerisch“ formulieren (7.700-kcal-Regel ist eine Näherung). Bestehender Satz zum Defizit-Tempo (4.2) wird darin aufgenommen.

### 3. Bestehende Texte (Katalog Abschnitt 5) – vom Nutzer freigegeben, ohne weitere Rückfrage umsetzen
- [ ] Begrüßung Regel 4 mit Gewicht: „Starke Einheit. Jetzt {p} g Protein für die Regeneration.“ (0,3 g/kg, gerundet auf 5 g, mindestens 20 g).
- [ ] Begrüßung Regel 7: „Kalorien über dem Soll. Kein Drama, die Woche zählt.“
- [ ] Begrüßung Regel 8: „Protein-Soll erreicht.“ (ohne „Stark gemacht.“).
- [ ] Neue Begrüßungsregel vor 2 (mit Gewicht): „Noch {zeit} bis zum Pre-Workout. Plane etwa {k} g Kohlenhydrate ein.“
- [ ] Verarbeitung: „viel“ Hinweis 1 konkreter; „mittel“ Hinweis 1 ohne Sterberisiko (in „viel“ verschieben).
- [ ] Vorschläge nach dem Training mit Gewicht: „… etwa {p} g Protein sind jetzt ideal.“
- Dateien: `domain/greeting.ts` (+ `BRIEFING.md` §4a), `domain/processing.ts` (`PROCESSING_HINTS`), `domain/suggestions.ts`; Tests anpassen.

### 4. Tests ergänzen
- [ ] `HistoryScreen.test.tsx`: Woche mit Trainingstagen und `meals` (Zeile „Vor dem Training“, „Das Wichtigste“ zuerst aufgeklappt).
- [ ] Komponententest für `InsightRows` (Aufklappen, `aria-expanded`, Tipp nur bei Abweichung, Randbeschriftung der Skala).
- [ ] `api/history.ts`: Parser für `meals`/`trainingStart` (ältere Server ohne Felder → leere Liste).

### 5. Security Audit (Pflicht, `agent-skills:security-and-hardening`)
- [ ] Umfang: neue personenbezogene, gesundheitsnahe Daten (Größe, Geburtsjahr, Geschlecht), Validierung und Grenzen, Löschung mit dem Konto (Cascade auf `user_settings`), keine Weitergabe an Dritte (keine KI), `meals` im Verlauf nur eigene Einträge (`user_id`), Datenmenge bei Jahr (bis ~2.000 Zeilen), keine neuen Abhängigkeiten.
- [ ] Ergebnis in `docs/SECURITY.md` eintragen. Prüfen, ob `docs/ANLEITUNG.md` oder ein Datenschutzhinweis die Körperdaten nennen soll (Trade-off → Nutzer).

### 6. Doku
- [ ] `design/DESIGN.md` §6 Verlauf: „Das Wichtigste“, Wertzeilen (Urteil, Skala mit Band und Strich, Wert und Pfeil oben bündig, Aufklappen), Fallback unter 3 Tagen; Einstellungen › Körperdaten.
- [ ] `docs/BRIEFING.md` §11: Einordnung mit Bezugswerten und Quellen; §4: Körperdaten.
- [ ] `docs/ARCHITECTURE.md`: `domain/insights.ts`, `features/history/Insights.tsx`, `GET /history` (`meals`), Settings-Felder, Migration 025.
- [ ] `texte.html` an den Code angleichen (Urteilswörter, 90-%-Regel für das Pre-Workout-Ziel, Reihenfolge der Zeilen inkl. Protein und Kalorien) und Status je Baustein markieren.
- [ ] ROADMAP 11.10 auf „fertig“, sobald 2–6 erledigt sind.

### 7. Referenz-Screens
- [ ] `cd frontend && PRIMED_DEMO_USER=… PRIMED_DEMO_PASSWORD=… npm run screens` (lokales Demo-Konto mit Körperdaten und Trainingstagen; Passwort nicht im Repo) und mit committen.

### 8. Release
- [ ] Version 2.2.1 (Texte, Bausteine), In-App-Changelog, `scripts/build-release.sh`.

## Weiter offen, unabhängig davon
- Entwurf `../impeccable-critique/05-kontrast.html` (Roadmap 11.6) und `06-gruppenlabels.html` (11.7): Entscheidung des Nutzers.
