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
| `05-sonderfaelle.html` | Unsicheres Ergebnis, Tageslimit, Dienst nicht erreichbar |
| `06-einstellung.html` | Einstellung „KI-Funktionen“ mit Einwilligung, gesperrt ohne Key |

## Entscheidungen (Nutzer, 2026-11-28)

1. Einstieg: Variante A (Kamera-Knopf neben dem Scan-Knopf).
2. Speichern: als normales Produkt mit Tag „KI“; die KI schlägt den Namen vor (Hinweis fließt ein), vor dem Speichern änderbar.
3. Keine Live-Suche über Google (Auflagen zu Anzeige und Speicherung von Suchergebnissen); stattdessen sucht Primed mit dem erkannten Produktnamen bei Open Food Facts.
4. Tageslimit 5 Fotos.
5. Budget-Warnung stellt der Nutzer selbst in Google Cloud ein.
6. Eigene Einstellung „KI-Funktionen“ (Screen 06); Einschalten nur mit Key auf dem Server, nur für das Konto des Betreibers.

## Gestaltung

Nur bestehende Bausteine und Tokens: Sheets wie Hinzufügen/Menge, Segmente, Pills in den Statusfarben für die Sicherheit (nie Orange), Protein in Akzentschrift, Icons aus `lucide-react` (`Camera`, `Sparkles`, `Table`, `RotateCcw`, `Pencil`, `ShieldCheck`, `Clock`, `TriangleAlert`). Das gestreifte Feld steht nur im Mockup für das Foto.
