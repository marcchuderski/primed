# KI-Foto (Roadmap 10.8) – Screen-Vorschläge

Stand 2026-11-28. Nur Vorschläge, nichts umgesetzt. Grundlage: Plan 10.8 in `docs/ROADMAP.md`.

## Rahmen (vom Nutzer entschieden)

- Nur für User 1 (Betreiber), für Freunde unsichtbar.
- Anbieter Google Gemini im bezahlten Tarif (Empfehlung Gemini 3.1 Flash-Lite, ca. 0,1 Cent pro Foto); der API-Key steht nur in der `.env` auf dem Server.
- Zwei Modi: Foto vom Essen und Foto der Nährwerttabelle (D-014 wird dafür neu bewertet).
- Hinweistext optional, Gewicht wahlweise von der KI geschätzt oder selbst angegeben, Bestätigung vor dem Speichern, Nutzungshinweise.

## Screens

| Datei | Inhalt |
|---|---|
| `01-einstieg.html` | Einstieg im Hinzufügen-Sheet, Varianten A/B |
| `02-aufnahme.html` | Aufnahme-Sheet: Essen (ohne Foto, mit eigenem Gewicht), Nährwerttabelle |
| `03-ergebnis-essen.html` | Auswertung läuft, Ergebnis mit geschätztem und mit eigenem Gewicht |
| `04-ergebnis-tabelle.html` | Abgelesene Nährwerttabelle |
| `05-sonderfaelle.html` | Einwilligung, unsicheres Ergebnis, Tageslimit, Dienst nicht erreichbar |

## Offene Entscheidungen

1. **Einstieg (01):** A Kamera-Knopf neben dem Scan-Knopf (Empfehlung, Fußzeile bleibt) oder B dritter Knopf unten (kürzere Beschriftungen, weicht von D-142 ab).
2. **Speichern (03):** A als „Richtwert“ mit Markierung „KI-Schätzung“ in die Bibliothek (Empfehlung), B nur der Eintrag, C jedes Mal fragen.
3. **Tageslimit:** 20 Fotos (Vorschlag) oder ein anderer Wert.
4. **Kostengrenze:** Budget-Warnung in Google Cloud, Vorschlag 2 € im Monat (stellst du im Google-Konto ein).

## Gestaltung

Nur bestehende Bausteine und Tokens: Sheets wie Hinzufügen/Menge, Segmente, Pills in den Statusfarben für die Sicherheit (nie Orange), Protein in Akzentschrift, Icons aus `lucide-react` (`Camera`, `Sparkles`, `Table`, `RotateCcw`, `Pencil`, `ShieldCheck`, `Clock`, `TriangleAlert`). Das gestreifte Feld steht nur im Mockup für das Foto.
