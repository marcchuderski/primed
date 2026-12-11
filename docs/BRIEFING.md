# Primed – Briefing: Funktionsumfang und Fachlogik

Stand: 17.10.2026 · Status: offene Punkte geklärt, Umsetzung läuft

## 1. Ziel

Primed ersetzt einen bisherigen Ablauf, bei dem Mahlzeiten-Makros in einem KI-Chat berechnet und in einen zweiten Chat übertragen wurden. Die App soll:

- Protein und Kalorien **trainingsadaptiv** tracken (Sollwerte hängen von der Tagesart ab),
- vorgekochte Gerichte (Meal Prep) einmal erfassen und portionsweise eintragen lassen,
- Supermarkt-Produkte schnell per Favorit, Suche oder Barcode eintragen lassen,
- jederzeit zeigen, was heute **bis zum Training** und **insgesamt** noch offen ist,
- regelbasierte Vorschläge geben (inkl. Shake-Entscheidung), **ohne KI** (KI nur beim Erfassen per Foto, D-197),
- Woche, Monat und Jahr als Bilanz auswerten.

Gewicht ist kein Steuerungsparameter für die Sollwerte (optional für den Trainingsbedarf vor dem Training, D-188, und für die Auswertung im Verlauf: Start, Aktuell, Ziel, D-217). Ziel ist Leistungs- und Muskelerhalt mit langsamer, optionaler Fettreduktion (Defizit vor allem an Ruhetagen).

Nutzer: der Betreiber und einzelne Freunde. Jeder User hat eigene, getrennte Daten und eine eigene Bibliothek (D-081). Keine öffentliche Registrierung: Accounts legt der Betreiber per CLI an und vergibt ein Startpasswort (D-079). Neue User starten mit einer neutralen Vorlage (D-080). Jeder User kann sein Konto in den Einstellungen selbst löschen (Bestätigungsdialog + Passwort, D-082).

## 2. Begriffe

| Begriff | Bedeutung |
|---|---|
| Tagesart | Stufe mit eigenen Sollwerten (Ruhetag, Leicht, Normal Fitness, Normal Basketball, Intensiv/Spiel) |
| Trainingszeit | Startzeit + Dauer der Einheit an einem Trainingstag |
| Checkpoint | Zwischenziel „bis X Uhr Y % gegessen“, abgeleitet aus der Trainingszeit |
| Eintrag | Ein gegessenes Lebensmittel bzw. eine Portion mit Menge und Uhrzeit |
| Bibliothek | Wiederverwendbare Lebensmittel (Markenprodukte, Richtwerte, Zutaten) |
| Gerichte | Meal-Prep-Gerichte mit verbleibenden Portionen oder verbleibendem Gewicht (früher „Vorrat“, D-118, D-246); aufgegessene im Archiv |
| Richtwert | Standard-Nährwert für Unverpacktes (z. B. Bäckerbrötchen), sichtbar markiert |
| Im Rahmen | kcal-Ist innerhalb ±5 % des kcal-Solls |

## 3. Tagesarten und Sollwerte

Werte siehe `docs/DEFAULTS.md`. Alle Werte sind in den Einstellungen änderbar.

- Reihenfolge überall: Ruhetag, dann nach kcal aufsteigend (D-189).
- Die fünf Tagesarten aus `DEFAULTS.md` sind nur der Start: Tagesarten können **angelegt, bearbeitet und gelöscht** werden. Ausnahme: **„Ruhetag“ ist fest im System** (nicht löschbar, Name und Art fix, Sollwerte änderbar), damit er eindeutig erkennbar ist (D-106). Vergangene Tage behalten Name und Sollwerte ihrer Tagesart (Schnappschuss), auch wenn die Tagesart später gelöscht wird.
- **Protein:** ein **Protein-Standard** (150 g) in den Einstellungen. Jede Tagesart kann optional einen abweichenden Wert haben; ohne Abweichung gilt immer der Standard.
- Jeder Tag hat genau **eine** Tagesart. Ruhetag hat keine Trainingszeit.
- Trainingstage haben **Startzeit** (Raster 15 min, **frühestens 09:00**) und **Dauer** (Standard 90 min, Auswahl 30/60/90/120).
- **Tagesgrenze:** ein Tag endet um **02:00** des Folgetags. Einträge zwischen 00:00 und 01:59 gehören zum Vortag (z. B. Shake nach einem späten Spiel). Zeitzone Europe/Berlin.
- Zwei Einheiten an einem Tag: der Nutzer wählt einfach „Intensiv“ und gibt die für die Ernährung relevante Uhrzeit an. Keine Sonderlogik.
- Ein Spiel ist eine Einheit der Tagesart „Intensiv / Spiel“. Es gibt **keine** separaten Trainingsarten.
- **Wochenvorlage:** pro Wochentag eine Standard-Tagesart (+ Uhrzeit/Dauer). Sie setzt die Tagesart eines Tages automatisch.
- Die Tagesart eines Tages kann **jederzeit** geändert werden, auch rückwirkend. „Training ausgefallen“ = Ruhetag wählen. Änderung gilt nur für diesen Tag, die Vorlage bleibt.
- Sollwerte werden beim Ändern der Tagesart sofort neu berechnet (auch rückwirkend für diesen Tag).
- Änderungen an den **Einstellungen** (Sollwerte einer Tagesart, Protein-Standard, Wochenvorlage) gelten **ab heute**. Vergangene Tage bleiben immer fest (Soll-Schnappschuss), auch Tage, für die noch nie etwas gespeichert wurde.

**Fett und Zucker** haben kein echtes Soll, werden aber mit Richtwert als dezenter Balken gezeigt:
- Fett-Richtwert = (kcal-Soll − Protein-Soll × 4 − KH-Soll × 4) / 9
- Zucker-Richtwert = 50 g

## 4. Checkpoints (bis zum Training)

Nur an Trainingstagen. Regel (Vorlage, änderbar):

- **Checkpoint: Trainingsbeginn − 2 h** (nach der Pre-Workout-Mahlzeit, D-188; vorher − 3 h).
- **Ziel bis dahin (D-188):** je Wert (kcal, Protein, KH) das Höhere aus
  1. **Anteil nach Uhrzeit:** Tagessoll × vergangener Anteil des Essfensters 07:00–21:00 (z. B. 10:00 → 3/14),
  2. **Trainingsbedarf:** mit Körpergewicht (optional, Einstellungen › Körperdaten, D-214) KH 1 / 1,5 / 2 g pro kg für leichte / mittlere / intensive Tagesarten, Protein 0,3 g/kg, kcal = KH × 4 + Protein × 4 + Fett 0,2 g/kg × 9. Intensität aus den Mehr-KH der Tagesart gegenüber dem Ruhetag (≤ 30 % leicht, ≤ 60 % mittel, darüber intensiv). Ohne Gewicht: Anteil nach Uhrzeit **plus** 50 % der Mehr-KH (kcal entsprechend × 4),

  **höchstens 70 %** des Tagessolls (Einstellung „Höchstens“). Abendtraining bleibt damit bei 70 %, Training am Vormittag/Mittag verlangt nur, was das Training braucht. Beispiel Basketball (2.600 kcal, 350 g KH, 77 kg), Training 12:00: bis 10:00 ca. 847 kcal, 154 g KH, 32 g Protein statt 1.820 kcal/245 g. Quellen: ACSM/AND/DC Joint Position 2016 (Thomas et al., Med Sci Sports Exerc 48(3)), ISSN Position Stand Nutrient Timing 2017 (Kerksick et al., JISSN 14:33).
- **Frühester Checkpoint 06:00.** Läge der Checkpoint davor, entfällt er für diesen Tag (kein Marker). Mit frühestem Trainingsbeginn 09:00 tritt das nur auf, wenn die Grenzen in den Einstellungen geändert werden.
- **Pre-Workout-Mahlzeit:** Fenster Trainingsbeginn − 3 h bis − 2 h, kohlenhydratreich, wenig Fett/Ballaststoffe.
- **Optionaler KH-Snack:** − 60 bis − 30 min, 20–40 g KH.
- **Nach dem Training:** Shake hat Vorrang vor einer großen Mahlzeit (siehe Shake-Regeln).

Darstellung: Auf den Balken für kcal, Protein und KH sitzt ein Marker an der Position des Checkpoint-Ziels (je Wert eigene Position). Dieselben Marker zeigt die Karte „Danach offen“ im Mengen-Sheet (D-188). Tap auf einen Balken zeigt ein Pop-up: „Bis 17:00: 1.092 von 1.820 kcal · noch 728. Gesamt heute: 2.600“.

## 4a. Begrüßung (Heute)

Oben auf „Heute“: „Hey, [Display-Name].“ als Überschrift, darunter ein kurzer situativer Satz (gedämpft); darunter Datum und Tagesart als Chips (D-178). Regelbasiert, ohne KI, als reine Funktion in `frontend/src/domain/`. Der Satz aktualisiert sich beim Öffnen und nach jedem neuen Eintrag. Die erste passende Regel gewinnt:

| # | Bedingung | Satz |
|---|---|---|
| 1 | Noch nichts eingetragen, zwischen 02:00 und 11:00 | „Guten Morgen. Heute ist [Tagesart].“ |
| 2 | Trainingstag, vor dem Checkpoint | mit Körpergewicht und offenen KH bis zum Checkpoint: „Noch [Zeit] bis zum Pre-Workout. Plane etwa [k] g Kohlenhydrate ein.“ ([k] auf 5 g gerundet); sonst „Noch [Zeit] bis zu deinem Pre-Workout.“ |
| 3 | Trainingstag, zwischen Checkpoint und Trainingsbeginn | „Noch [Zeit] bis zur nächsten Einheit.“ |
| 4 | Trainingstag, nach Trainingsende | mit Körpergewicht: „Starke Einheit. Jetzt [p] g Protein für die Regeneration.“ ([p] = 0,3 g/kg, auf 5 g gerundet, mindestens 20 g); sonst „Starke Einheit. Jetzt zählt die Regeneration.“ |
| 5 | Protein offen > 0 und ≤ 15 g | „Nur noch [x] g Protein. Fast geschafft.“ |
| 6 | kcal im Rahmen (±5 %) und Protein-Soll erreicht | „Alles im Rahmen. Stark gemacht.“ |
| 7 | kcal über Soll (> +5 %) | „Kalorien über dem Soll. Kein Drama, die Woche zählt.“; am Gönnertag „Gönnertag. Genieß es, morgen geht's normal weiter.“ (D-216) |
| 8a | Standard, Einträge vorhanden, Protein offen | „Noch [x] g Protein für heute.“ |
| 8b | Standard, Einträge vorhanden, Protein-Soll erreicht | „Protein-Soll erreicht.“ |
| 8c | Standard, noch nichts eingetragen | täglich wechselnd (stabil pro Datum): „Schön, dass du da bist.“ / „Ein guter Tag zum Dranbleiben.“ / „Schritt für Schritt.“ / „Bleib dran.“ |

- Einen eigenen Spieltag-Satz gibt es nicht (Nutzerentscheidung); Spieltage nutzen Regel 2/3.
- Während des Trainings (Beginn bis Ende) greifen die Regeln ab 5.
- [Zeit] auf halbe Stunden gerundet: „30 Minuten“, „1 Stunde“, „1½ Stunden“, „2 Stunden“ … Unter 30 Minuten eigene Sätze: Regel 2 „Gleich ist Zeit für dein Pre-Workout.“, Regel 3 „Gleich geht's los mit der nächsten Einheit.“
- [Tagesart] als Kurzform für die Start-Tagesarten: „Ruhetag“, „leichtes Training“, „Fitness“, „Basketball“, „Spieltag“; eigene oder umbenannte Tagesarten mit ihrem Namen.
- Zahlen deutsch formatiert, Protein ganzzahlig. Ton neutral-motivierend, nie tadelnd, keine Emojis; höchstens zwei Zeilen auf 390 px.

## 5. Einträge

- Ein Eintrag besteht aus: Lebensmittel **oder** Gerichtsportion, Menge + Einheit, Datum, Uhrzeit.
- **Keine Mahlzeiten-Slots** (kein Frühstück/Mittag/Abend). Die Tagesliste ist chronologisch.
- Uhrzeit: Standard „jetzt“, **aufgerundet auf die nächste Viertelstunde** (14:08 → 14:15), Auswahl per Scroll-Rad im **15-Minuten-Raster**.
- **Einheiten-Umschalter** bei jeder Mengeneingabe (Menge-Sheet und Meal-Prep-Zutat): g · ml · EL · TL · Packung. Aktiv sind nur die Einheiten, die zur Basis des Produkts passen:

  | Basis | aktive Einheiten |
  |---|---|
  | 100 g | g · EL · TL · Packung |
  | 100 ml | ml · EL · TL · Packung |
  | Stück | Stück · Packung (kein EL/TL) |

- **Haushaltsmaße sind global und fest:** 1 EL = 15 g bzw. 15 ml, 1 TL = 5 g bzw. 5 ml. Fest im Code, weder in den Einstellungen noch pro Produkt änderbar (bewusste Vereinfachung, z. B. Öl real ca. 13–14 g/EL).
- Unter der Zahl steht die Umrechnung, z. B. „2 EL“ → „= 30 g · 1 EL = 15 g“. Schnellwahl-Chips passen sich der Einheit an (z. B. 1 / 2 / 3 EL).
- Zwischen g und ml wird nicht umgerechnet.
- Der Nährwert-Schnappschuss wird immer aus der **umgerechneten Menge in g bzw. ml** (bei Basis Stück: Stückzahl) berechnet; Menge und Einheit wie eingegeben werden mitgespeichert.
- **Letzte verwendete Menge** eines Lebensmittels ist vorausgefüllt. Beim ersten Mal: 1 Stück (Stück-Basis), sonst die Portion laut Open Food Facts, sonst „1 Packung“ bis 250 g/ml, sonst 100 g/ml (D-168).
- Jeder Eintrag speichert einen **Nährwert-Schnappschuss**. Spätere Änderungen am Produkt verändern vergangene Einträge nicht.
- **Vergangene Tage (D-176–D-178):** Auf „Heute“ öffnet der Datum-Chip die Tagesauswahl (heute + 7 Tage zurück), im Verlauf lässt sich jeder Tag mit Daten antippen. Der ganze Screen zeigt dann diesen Tag; „+“ und alle Hinzufügen-Wege (Suche, Scan, Shakes, Gerichte) tragen dort ein, Bearbeiten und Löschen wie an heute, die Tagesart lässt sich ändern (nur dieser Tag, Sollwerte neu, Vorlage bleibt). Ein Banner zeigt „Du bearbeitest …“ mit „Zu heute“; beim erneuten Öffnen/Fokussieren und beim Tippen auf den Tab „Heute“ springt die App auf heute. Statt Checkpoints und Vorschlägen gibt es die Tagesbilanz wie im Verlauf. Uhrzeit vorbelegt mit dem letzten Eintrag des Tages, sonst 12:00. Ältere Tage sind nur lesbar. Der Server erzwingt das Fenster (sonst 422); zukünftige Tage gehen nie. Die frühere Tagesauswahl im Mengen-Sheet entfällt.
- Wischen löscht **nach Bestätigungsdialog**, Tap bearbeitet.

## 6. Bibliothek

**Typen:** Markenprodukt (meist mit Barcode), Richtwert (unverpackt, Standard-Nährwerte ohne Etikett), Zutat (nur im Meal-Prep-Editor sichtbar, nie im Schnell-Eintrag). Im Gericht-Editor neu angelegte oder gescannte Lebensmittel sind normale Markenprodukte und auch beim Hinzufügen auffindbar (D-193); „Zutat“ wählt man nur bewusst. Der Typ ist in der Bibliothek änderbar.

**Kategorien:** Eiweiß & Fleisch (Fleisch, Fisch, Eier & pflanzliches Eiweiß) · Milchprodukte & Quark · Getreide & Beilagen (Getreide, Brot & Beilagen) · Obst & Gemüse · Öle & Saucen (Öle, Fette & Saucen) · Snacks & Riegel · Getränke & Shakes · Fertigessen · Supplements · Sonstiges (D-172; Pill-Kurzform jeweils vorne)

**Regeln**
- Nährwerte **pro 100 g, pro 100 ml oder pro Stück** (genau eine Basis je Produkt), plus optional Packungsgröße in der Einheit der Basis (g, ml oder Stück). Haushaltsmaße werden **nicht** pro Produkt gepflegt (siehe Einträge).
- Ein Barcode existiert nur einmal (keine Duplikate).
- Sortierung nach Häufigkeit. „Häufig um diese Zeit“: Einträge der letzten 60 Tage im Fenster **±1,5 h** um die aktuelle Uhrzeit, die 5 häufigsten absteigend nach Häufigkeit, ohne Shakes.
- Gelöschte Produkte verschwinden aus Bibliothek und Suche; vergangene Einträge bleiben dank Schnappschuss unverändert.
- Online-Suche (Open Food Facts): gefiltert auf Deutschland/Deutsch, höchstens 10 Treffer, Hinweis „Daten: Open Food Facts“ (Lizenz ODbL).
- Richtwerte stammen aus dem Bundeslebensmittelschlüssel (BLS 4.0, CC BY 4.0); die Quellenangabe wird in der App angezeigt (Bibliothek/Suche).
- **Gemeinsame Richtwerte (D-170, D-171):** rund 110 unverpackte Lebensmittel (Brötchen & Gebäck, Brot, Süßes vom Bäcker, Obst, Gemüse, Milchprodukte, Ei, Milch) für alle User, nur lesbar. Sie erscheinen in der Suche (Tab „Richtwerte“, auch bei Zutaten für Gerichte); beim ersten Antippen entsteht eine eigene Kopie in der Bibliothek. Zählbares hat ein **Stückgewicht**: Einheit „Stück“ neben g, vorbelegt 1 Stück (z. B. 1 Brötchen ≈ 60 g, Brot: 1 Stück = 1 Scheibe).
- Filter: Kategorie als Pill-Reihe, Typ hinter einem Filter-Button.
- Alles, was einmal eingetragen wird, landet automatisch in der Bibliothek (Kategorie wird vorgeschlagen und bestätigt).

## 7. Hinzufügen-Ablauf

1. **„+“** öffnet den Schnell-Eintrag (Bottom-Sheet): Suche mit Scan-Button, Gerichte (mit übrigen Portionen), Shakes, „Häufig um diese Zeit“. Fest unten: „Gericht zubereiten“ und „Produkt anlegen“.
2. **Suche** zeigt drei Tabs mit Trefferzahl: Bibliothek · Online (Open Food Facts) · Richtwerte (D-166). Fest unten: „Barcode scannen“ und „Neu anlegen“.
3. **Menge:** Einheiten-Umschalter (g · ml · EL · TL · Packung, siehe Einträge), große Zahl mit −/+, Umrechnungszeile, Schnellwahl passend zur Einheit (z. B. 100 g / 150 g / Packung oder 1 / 2 / 3 EL), Nährwerte dieser Portion, Uhrzeit-Rad, getrennte Karte „Danach offen“ mit Mini-Balken.
4. **Scan:** Produkt gefunden → Menge. Nicht gefunden → Produkt anlegen.
5. **Produkt anlegen:** Name, Kategorie, Segment „Nährwerte angeben pro 100 g · 100 ml · Stück“ („So, wie es auf der Packung steht“), Werte als **Stepper-Liste** mit eigener Schrittweite pro Wert (kcal ±20, Protein/KH/Zucker ±1, Fett ±0,5, Packung ±50; Packungseinheit folgt der Basis). Zahl antippen öffnet die Tastatur. Gescannter Barcode wird verknüpft. Danach direkt zur Menge.

## 8. Meal Prep und Gerichte

- **Neues Gericht:** Name, Zutaten (Scan, Suche, Richtwert; Standard „ganze Packung“), Live-Summe.
- **Zutat-Menge** (Screen 17): gleicher Einheiten-Umschalter wie beim Essen (g · ml · EL · TL · Packung), z. B. Öl „2 EL = 30 g“; Button „Zur Zutatenliste hinzufügen“. Zutaten speichern Menge + Einheit wie eingegeben und die umgerechnete Menge.
- **Portionen:** gleichmäßige Aufteilung durch N, Werte pro Portion werden sofort angezeigt.
- **Nach Gewicht (D-246):** statt Portionen „Nach Gewicht“ wählen und das fertige Gericht ohne Topf wiegen (Pflichtfeld, die Zutatensumme steht nur zum Vergleich daneben). Eingetragen wird die entnommene Menge in g (beim ersten Mal 100 g, danach die zuletzt entnommene Menge; Schnellwahl 100 · 200 · 300 g · „Rest“, nie mehr als übrig). In der Liste zeigt ein Balken den Rest, die Werte gelten pro 100 g. Der Editor zeigt in zwei Zeilen „Gesamt“ (bzw. „Rest“) und „pro 100 g“ bzw. „pro Portion“.
- **Rest einstellen (D-246, D-247):** Sobald etwas eingetragen ist, stellt der Editor den Rest ein (übrige Portionen bzw. „Rest wiegt“). Weniger als berechnet heißt: der Unterschied ist weg (z. B. verschenkt), die Werte pro Portion/100 g bleiben. Mehr übrig oder ein Wechsel der Art verteilt den Rest neu („Rest portionieren“, „Rest wiegen“). Einträge behalten ihre Werte.
- **Speichern** legt das Gericht unter **Gerichte** an, mit Zähler („3 von 4“). Der Zähler ergibt sich immer aus den eingetragenen Portionen.
- Tap auf ein Gericht im Schnell-Eintrag öffnet die Menge (Standard 1 Portion, Schritte 0,5) mit Uhrzeit; Zähler sinkt entsprechend. **Halbe Portionen** sind möglich (Schritte von 0,5, z. B. „2,5 von 4“). Der Zähler fällt nie unter 0.
- Wird ein Gericht-Eintrag gelöscht oder geändert, wird der Zähler korrigiert; ein archiviertes Gericht kehrt dabei bei Bedarf zu den Gerichten zurück.
- Bei 0 Portionen wandert das Gericht ins **Archiv**: zählt weiter für den Verlauf, taucht in keiner Suche auf.
- **„Rest entsorgen“** schiebt ein Gericht ohne Einträge ins Archiv.
- Gerichte bleiben **immer editierbar** (Name, Zutaten, Portionsanzahl), auch nach dem ersten Eintrag, z. B. wenn Portionen abgegeben werden. Bereits erfasste Einträge behalten ihren Schnappschuss.
- Gerichte sind **keine** Bibliotheks-Einträge und tauchen in keiner Lebensmittel-Suche auf.
- **„Nochmal kochen“** (D-118): Im Archiv öffnet jedes Gericht auf Wunsch den Editor mit Name, Zutaten und Mengen vorausgefüllt; anpassen (Zutat weg, weniger Gramm, Portionen) und als **neues** Gericht speichern. Das alte bleibt unverändert.
- Kein Vorab-Planen auf Wochentage.

## 9. Shakes

**Varianten (D-139):** feste Größen Groß 400 ml und Klein 200 ml; Flüssigkeit nach Auswahl Milch 1,5 % · Milch 3,5 % · Wasser (Mehrfachauswahl, mindestens eine, Standard alle); Werte der Flüssigkeit fest aus den Richtwerten (Wasser 0 kcal), Proteinpulver aus der Bibliothek mit einstellbarer Menge (Standard 30 g). Shakes erscheinen nur im „+“ und in den Vorschlägen, nicht in der Bibliothek. Der Zauberstab nimmt bei knappen Kalorien die leichteste, bei viel Offenem die reichhaltigste gewählte Flüssigkeit, beim großen Shake bevorzugt Milch 1,5 %.

**Optional (D-137):** In Einstellungen › Shakes per Schalter ein- und ausschaltbar (Standard: an). Aus = keine Shakes im „+“ und keine Shake-Regeln in den Vorschlägen; Proteinpulver und Milch werden dann wie normales Essen behandelt.

Drei vordefinierte Shakes als Schnellbuttons (Zusammensetzung in `docs/DEFAULTS.md`, änderbar): Groß 1,5 % (400 ml Milch 1,5 % + 30 g Proteinpulver), Klein 1,5 % (200 ml + 30 g), Klein 3,5 % (200 ml + 30 g).

- Milch 1,5 % und 3,5 % sind normale Bibliothekseinträge (Basis pro 100 ml).
- Das Proteinpulver ist das in den Einstellungen gewählte **„Aktuelle Proteinpulver“** (ein Bibliotheksprodukt, Standard: ESN Designer Whey, Milk Chocolate).
- Die Makros der Shakes werden **automatisch** aus Milch + aktuellem Proteinpulver berechnet. Ein Wechsel des Pulvers wirkt ab dann; vergangene Einträge bleiben (Schnappschuss).

## 10. Vorschläge (Zauberstab) – regelbasiert, ohne KI

**Ohne Shakes (D-137):** keine Shake-Regeln; nach dem Training (bzw. vor dem Training als Vorschau „Nach dem Training · in …“) wird eine proteinreiche Mahlzeit aus den bekannten Kandidaten vorgeschlagen.

Öffnet per Zauberstab-Button neben „+“ ein Sheet mit 2–3 Vorschlägen: Zeitpunkt, kurze Begründung, Makro-Effekt, Button „Eintragen“.

### Shake-Regeln (Schwellen änderbar)

| Situation | Vorschlag |
|---|---|
| Protein offen < 25 g | kein Shake, stattdessen passendes Lebensmittel aus Bibliothek/Gerichten |
| Trainingstag, **vor** dem Training | kein Shake, Fokus auf Kohlenhydrate (Checkpoint) |
| Trainingstag, **nach** dem Training | Shake hat Vorrang: **Groß** bei ≥ 35 g Protein **und** ≥ 500 kcal offen, sonst **Klein** |
| Nach dem Training, ≥ 700 kcal **und** viele KH offen (≥ 400 kcal aus KH, also ≥ 100 g KH) | „leichte Mahlzeit + kleiner Shake“ |
| Ruhetag ab 19:00, ≥ 25 g Protein offen | **Klein**: 3,5 % bei ≥ 400 kcal offen, sonst 1,5 % |
| kcal bereits überschritten | nur bei ≥ 30 g Protein offen: **Klein 1,5 %**, sonst nichts |

- „Nach dem Training“ beginnt bei Trainingsbeginn + Dauer.
- Passen mehrere Regeln, hat **Protein Vorrang**. Reihenfolge (D-121): 1) Protein offen < 25 g → kein Shake · 2) kcal überschritten → Klein 1,5 % nur ab 30 g Protein offen · 3) Trainingstag vor Trainingsbeginn → kein Shake (KH-Fokus) · 4) während des Trainings → nichts · 5) nach dem Training → ≥ 700 kcal und ≥ 100 g KH offen: leichte Mahlzeit + kleiner Shake; sonst Groß bei ≥ 35 g P und ≥ 500 kcal, sonst Klein (3,5 % ab 400 kcal offen, sonst 1,5 %) · 6) Ruhetag ab 19:00 → Klein 3,5 % ab 400 kcal offen, sonst 1,5 %.
- **Realistische Vorschläge (D-122):** nur Gerichte mit mindestens einer Portion und Lebensmittel, die schon einmal eingetragen wurden, in der zuletzt verwendeten Menge; nie Zutaten, nie Proteinpulver oder Shake-Milch einzeln; höchstens 900 kcal pro Vorschlag und höchstens 10 % über dem offenen kcal-Rest.
- Vorschläge mit Zeitfenster (KH-Snack, Shake nach dem Training) werden zu dieser Uhrzeit eingetragen, sonst „jetzt“.
- Keine Merkliste („Für später merken“ aus dem Mockup entfällt).

Grundsätze aus dem Ernährungsplan:
- Die Tages-Proteinbilanz ist wichtiger als exaktes Post-Workout-Timing.
- Nach späten Abend-Workouts keine großen oder schwer verdaulichen Mahlzeiten.
- Keine Vorschläge, die unrealistisch große Einzelmahlzeiten erfordern.
- Vorschläge beziehen sich auf den Rest des Tages, nicht auf die Vergangenheit.

### Essens-Vorschläge
Aus Gerichten und Bibliothek die Optionen wählen, die die offenen Werte (bis Checkpoint bzw. Tagesende) am besten treffen, ohne das Soll deutlich zu überschreiten.

## 11. Verlauf

**Bewertung:** ausschließlich kcal-Ist gegen kcal-Soll, Toleranz **±5 %**. Drei Zustände: ✓ im Rahmen · ↓ unter Soll · ↑ über Soll. Unter Soll ist kein Fehler (Defizit ist gewollt). Protein wird angezeigt, fließt aber nicht in die Bewertung ein.

**Bilanz-Einordnung** (Abweichung der kcal-Summe vom Soll-Summe des Zeitraums, in %; Wörter gegen das Soll, D-238):

| Abweichung | Text |
|---|---|
| innerhalb ±5 % | im Soll |
| −5 bis −15 % | leicht unter Soll |
| unter −15 % | unter Soll |
| +5 bis +10 % | leicht über Soll |
| über +10 % | über Soll |

**Tage ohne Einträge** zeigen „/“, sind ausgegraut und fließen weder in Bewertung noch in Durchschnitte oder Summen ein. **Der laufende Tag** erscheint als „läuft“ und wird erst ab dem Folgetag bewertet und eingerechnet.

**Woche** (Start Montag, Kalenderwoche nach ISO 8601)
- Bilanzkarte: kcal-Bilanz vs. Soll groß links mit Einordnung (z. B. „leicht unter Soll“; „Defizit“ und „Überschuss“ nur in der Energiebilanz gegen den Verbrauch, D-238), Ø Protein groß rechts, darunter Ø KH, Ø Zucker, Ø Fett je gezähltem Tag (D-209).
- Danach eine Zeile je Tag (Tagesart, kcal, Protein, Status), aufklappbar mit Details und „Tag öffnen“; letzte Zeile Σ (D-209). Legende ganz unten (D-213).

**Monat:** Bilanzkarte mit Durchschnittswerten und drei Kacheln (im Rahmen / unter / über), Kalender auf einer Karte mit Statusfarbe pro Tag, Markierung für Trainingstage und heute.

**Verarbeitung (D-190):** In Woche, Monat und Jahr zeigt die letzte Akkordeon-Zeile der Bilanzkarte (bis 2.6.0 eine eigene Karte, 17.2), wie sich die Kalorien der gezählten Tage auf unverarbeitet (NOVA 1), verarbeitet (NOVA 2–3) und hochverarbeitet (NOVA 4) verteilen. Bewertet wird nur der Anteil Hochverarbeitetes an den kcal mit bekannter NOVA-Gruppe: **unter 20 %** wenig (Oliv ✓), **20–40 %** mittel (Ocker), **ab 40 %** viel (Altrosa ↑). Dazu ein kurzer Hinweis, drei Texte je Stufe, stabil pro Zeitraum (`domain/processing.ts`). Proteinpulver und Supplements (Kategorie Supplements, Pulver im Shake) zählen nicht mit und werden genannt; die Zeile lässt sich unter Einstellungen › Verarbeitungsgrad von Lebensmitteln (NOVA) ausschalten (D-195); unter 50 % Abdeckung heißt die Einordnung „unsicher“. Quellen: Monteiro et al. 2019 (NOVA), Hall et al. 2019 (Cell Metab, ~500 kcal/Tag mehr ad libitum), Lane et al. 2024 (BMJ, 32 Endpunkte), Dosis-Wirkungs-Metaanalyse 2025 (Syst Rev, ~+10 % Gesamtmortalität je +10 % Anteil), Mertens et al. 2022 (Eur J Nutr, Europa 14–44 % der Energie). Bis auf Hall beobachtend, die Texte sprechen deshalb von Zusammenhängen. Die NOVA-Gruppe kommt von Open Food Facts (Barcode, Online-Suche; fehlt sie dort, wird sie aus der Zutatenliste geschätzt, D-196) und für die gemeinsamen Richtwerte aus einer eigenen Einordnung (Migration 020); Einträge speichern einen kcal-Schnappschuss je Stufe, Gerichte rechnen ihn aus den Zutaten, Shakes zählen Milch als NOVA 1.

**Gönnertage (D-216, geplant für 2.3.0):** Ein Tag kann in der Tagesauswahl als Gönnertag (Symbol `Hamburger`) markiert werden, im selben Fenster wie „nicht mitzählen“ und nie zugleich. Die Tagesart bleibt. Gönnertage zählen in kcal-Summe, Bilanz gegen Soll, Energiebilanz und Verarbeitung, aber nicht in Bewertung ✓/↓/↑, Kacheln, Durchschnittswerte, bewertete Zeilen und „Das Wichtigste“. Woche und Monat zeigen das Symbol statt des Status. Die Bilanzkarte nennt „x Gönnertage · Ø +… kcal über Soll · y nicht mitgezählt“; sind mehr als 15 % der Tage Gönnertage, sagt „Das Wichtigste“ das. Auf Heute bleiben Soll, Balken und Checkpoint, die Pill „Gönnertag“ ersetzt die Tagesbewertung, die Begrüßung erwähnt keinen Überschuss.

**Energiebilanz (D-218, geplant für 2.3.0):** Neue bewertete Zeile in der Bilanzkarte (Entwurf `design/proposals/verlauf-zusammenfassung/bilanzkarte.html`, Variante A). Gegessen gegen geschätzten Verbrauch je Tag: Grundumsatz (Mifflin-St Jeor, Gewicht des Tages) × Alltag (überwiegend sitzend 1,4 · viel stehend/gehend 1,6 · körperlich schwer 1,8) + Training (Dauer × (MET − 1) × kg, MET 4/6/8 nach Intensität). Mit Gönnertagen, ohne nicht mitgezählte Tage. Ergebnis rechnerisch in kg (7.700 kcal/kg) und in % Körpergewicht pro Woche; Band nach Ziel-Richtung (abnehmen 0,5–1 %, aufbauen 0,25–0,5 %, halten ±0,25 %). Liegen zwei Gewichte ≥ 21 Tage auseinander und sind ≥ 70 % der Tage dazwischen erfasst, steht der Wert der Waage daneben. Ohne vollständige Körperdaten keine Zeile.

**Jahr:** Bilanzkarte mit Durchschnittswerten und Kacheln in absoluten Tageszahlen, Liste der Monate mit Ø Protein und Tagen im Rahmen (D-209, D-211; Balkenkarte entfernt D-245).

## 12. Menü und Einstellungen

- Profil (Display-Name ändern, Username nur anzeigen – fest ab Anlage, D-152; Passwort ändern)
- Aktuelles Proteinpulver, Protein-Standard
- Darstellung: System · Hell · Dunkel (überschreibt Geräteeinstellung)
- **Körperdaten** (D-214, D-215, D-217): Gewicht als Start, Aktuell, Ziel (optional; Änderungen von „Aktuell“ werden mit Datum im Hintergrund gespeichert, ausschalten behält die Werte), Alltag wie Frage 6 des Fragebogens (überwiegend sitzend / viel stehend/gehend / körperlich schwer, vorbelegt sitzend, ab 2.3.0); Gewicht als Zahlenfeld mit 0,1 kg, Startdatum wählbar, Größe, Geburtsjahr, Geschlecht.
- Reihenfolge: Tagesarten & Sollwerte · Wochenvorlage · Körperdaten · Checkpoints · Bewertung (Toleranz) · Shakes (Erklärung, An/Aus; bei an: Proteinpulver + Menge, Flüssigkeiten als Liste, Vorschlags-Schwellen in drei Gruppen (D-243)) · Verarbeitungsgrad von Lebensmitteln (NOVA) (Erklärung, An/Aus, D-195)
- **Tagesarten & Sollwerte** (Screen 19): Protein-Standard als Stepper, Liste der Tagesarten (Icon Training/Ruhe, Name, kcal · Protein · KH; Tap = bearbeiten), Button „Neue Tagesart“, darunter immer sichtbar die Zeile „Hilfe beim Ermitteln deiner Richtwerte“ (Icon CircleHelp).
- **Modal „Richtwerte ermitteln“** (Screen 20, Bottom-Sheet in voller Höhe, D-108): Titel, ein Satz Erklärung, Schließen. Vier Schritte: Fragebogen kopieren · KI deiner Wahl öffnen und einfügen · Fragen beantworten · Ergebnis hier eintragen. Vorschau des Fragebogens (nach unten ausgeblendet) mit Link „Ganzen Fragebogen anzeigen“; Primärbutton „Fragebogen kopieren“ (Zwischenablage nur auf Klick, danach kurz „Kopiert“; Fallback: markierbarer Text). „Dann einfügen in“: ChatGPT, Claude, Copilot, Gemini (nur Startseiten, Text vorher kopieren; Anzeige: Name + Lucide ExternalLink, keine Logos; neuer Tab, `rel="noopener noreferrer"`, D-109). Ganz unten, durch eine Linie abgesetzt, wörtlich:
  - „Hinweis: Kein Ersatz für ärztliche oder ernährungsfachliche Beratung. Die Werte sind unverbindliche Richtwerte, die eine KI aus deinen Angaben berechnet; Primed übernimmt dafür keine Gewähr. Bei Erkrankungen, Schwangerschaft, Stillzeit oder Essstörungen sprich bitte mit einer Ärztin, einem Arzt oder einer Ernährungsfachkraft.“
  - „Deine Antworten gehen an den Anbieter, den du wählst. Primed sendet dabei nichts.“
- Der Fragebogen-Text stammt ausschließlich aus `docs/RICHTWERTE-PROMPT.md` und liegt als Konstante im Frontend (keine API, keine Nutzerdaten).
- Abmelden (Button), darunter „Überall abmelden“ als Textlink
- Konto löschen (Bestätigungsdialog + Passwort, löscht alle eigenen Daten)

## 13. Login

- Username + Passwort. Session serverseitig, widerrufbar: **gleitend 30 Tage** (jede Nutzung verlängert), **höchstens 90 Tage ab Login**.
- Nach Passwortänderung werden alle anderen Sessions beendet.
- Passwort: mindestens 12 Zeichen, keine Zeichenregeln, Abgleich mit einer lokal mitgelieferten Liste häufiger Passwörter.
- Login-Schutz: pro IP + Username 5 Fehlversuche in 15 min → 15 min Sperre; pro Username ab 10 Fehlversuchen (alle IPs) steigende Verzögerung statt harter Sperre; pro IP höchstens 30 Versuche pro Stunde.
- Kein „Passwort vergessen?“ (Link aus dem Mockup entfällt). Reset und Anlage von Usern nur per CLI-Skript auf dem Server (`bin/user-create`).
- Kein eigener Loading-Screen (D-096): Die Logo-Animation (Ring füllt sich, ca. 1,4 s) läuft auf dem Login-Screen, danach blenden Text und Felder ein. Eingeloggte User landen ohne Wartezeit direkt in der App. Sanfte Übergänge.

## 13c. Essen per Foto + KI (D-197, Version 2.0)

Nur für freigegebene Konten (Betreiber) und nur, wenn unter Einstellungen › KI-Funktionen eingeschaltet (geht nur mit Gemini-Key auf dem Server; Einschalten ist die Einwilligung). Im Hinzufügen-Sheet steht dann neben „Barcode scannen“ ein Kamera-Knopf.
- **Essen:** Foto, optional Hinweis („Zupfkuchen von Bäckerei X“), Gewicht von der KI geschätzt oder selbst angegeben. Ergebnis: „…“, Makros der Portion, Werte pro 100 g, Sicherheit (hoch/mittel/niedrig; geschätztes Gewicht höchstens mittel), Begründung, „Danach offen“, Namensvorschlag (änderbar). Aktionen: „Hinzufügen · Uhrzeit“, „Bearbeiten“ (Produktformular), „Neues Foto“.
- **Ohne Foto (D-200):** Im Modus „Essen“ reicht eine Beschreibung („Ohne Foto schätzen“); die KI nimmt typische Werte und ein übliches Stück, Sicherheit höchstens mittel.
- **Nährwerttabelle:** KI liest die Werte ab (unsichere markiert), „Speichern und Menge wählen“ oder „Werte ändern“.
- **Open Food Facts:** Erkennt die KI ein Marken- oder Kettenprodukt, zeigt Primed bis zu 3 Treffer aus der Online-Suche zum Übernehmen (echte Werte statt Schätzung).
- Gespeichert wird ein normales Produkt mit Tag „KI“. Höchstens 5 Fotos am Tag. Das Foto wird auf dem Gerät verkleinert, nur zur Auswertung an Google Gemini geschickt (bezahlter Tarif, kein Training) und nicht gespeichert.

## 13b. Entwürfe (D-192)

Wird die App beim Anlegen eines Produkts oder Gerichts beendet (z. B. weil iOS sie im Hintergrund schließt), kommt die Eingabe beim nächsten Öffnen desselben Editors zurück („Entwurf wiederhergestellt. Verwerfen“). Entwürfe liegen höchstens 24 Stunden im Gerät und verschwinden beim Speichern, Schließen, Abmelden und Löschen des Kontos.

## 13a. Aktualisieren (D-191)

Runterziehen ganz oben lädt den aktuellen Screen neu (nur ohne offenes Sheet). Nach mindestens einer Minute im Hintergrund lädt die App beim Zurückkehren selbst neu. Anfragen ohne Antwort brechen nach 20 s mit einem Hinweis ab, statt im Ladezustand zu hängen.

## 14. Bewusst nicht enthalten

Mahlzeiten-Slots · gespeicherte Kombis · Foto der Nährwerttabelle (wird mit 10.8 KI-Foto neu bewertet, Plan in ROADMAP) · Foto mehrerer Packungen · Export · KI im MVP (seit Version 2.0 Foto + KI für das Betreiber-Konto, D-197) · Offline-Modus · Bottom-Navigation · separate Trainingsarten · Ampel-Farben. Details und Gründe in `docs/DECISIONS.md`.

## 15. Geklärte Punkte

Alle ursprünglich offenen Punkte wurden am 17.10.2026 mit dem Nutzer geklärt und oben eingearbeitet; Begründungen in `docs/DECISIONS.md` (D-040 ff.).

## 16. Offene Punkte

1. ~~„Häufig um diese Zeit“~~ – ±1,5 h (D-083).
2. ~~ESN Designer Whey~~ – Werte recherchiert, ohne Einzelbestätigung freigegeben (D-110).
3. ~~BLS-Lizenz und Richtwerte~~ – ohne Einzelbestätigung freigegeben (D-110).
4. ~~Neue Mockups für „Produkt anlegen“~~ – geliefert (06, 07, 17, 18), siehe D-073.
5. ~~Screenshot zur PWA-Installation~~ – Screen 18 (nur Nutzer-Doku).
6. **Shake-Regeln:** konkrete Reihenfolge bei „Protein hat Vorrang“ in Phase 5 bestätigen.
7. ~~Richtwerte-Modal: Link-Ziele und Logos~~ – nur Startseiten, Name + ExternalLink-Icon (D-109).
8. ~~Fragebogen-Dauer~~ – 30 min ergänzt.
9. **Vorschläge (Phase 13):** E7 Ideen-Sammlung aus Richtwerten statt Live-KI bestätigen; E8 gemeinsame Grundsammlung oder je Konto (D-219).
10. **Verarbeitung (Phase 14):** nach der Diagnose E1 NOVA-Gruppe von Hand korrigierbar (hebt Teil von D-190 auf), E2 „Woher kommt der Anteil?“ in der Karte (D-219).
11. ~~Texte für Gönnertage und Urteile der Energiebilanz~~ – freigegeben (D-216, D-218).
12. ~~Primed-Tag bei „aufbauen“~~ – ja, unter Soll mit erreichtem Protein zählt (D-233). Bisher: zählt ein Tag unter Soll − Toleranz mit erreichtem Protein als Primed-Tag? D-224 sagt „kcal höchstens Soll + Toleranz“, bei „aufbauen“ ist das Defizit aber „zu wenig“. Umgesetzt: kein Primed-Tag.
13. ~~Tagesart-Chip auf Heute~~ – `PersonRunning` (D-233). Frage war: `Dumbbell` wie bisher oder `PersonRunning` wie im Entwurf `heute2.html`?
14. ~~Heute als Gönnertag oder nicht gezählt in der Woche~~ – grauer Rahmen (D-233). Frage war: Strich als Füllstand (läuft) oder grauer Rahmen?
15. ~~Aktivitätskarte (12.26)~~ – Kalendertage bis gestern, zwei Zeilen in Monat und Jahr, Woche unverändert (D-233). Frage war: Was zählt als „Kalendertag“ (bis gestern oder der ganze Zeitraum, heute dabei)? Gilt die neue Darstellung auch für die Woche? Bleibt im Jahr die Zeile „Ø … pro Woche“? Symbole für Kalendertage, erfasst, nicht erfasst.
16. ~~Reihenfolge der Versionen~~ – Phase 15 und 16 nach Phase 13 und 14 (D-233). Frage war: Phase 15 (Teilmenge bei Gerichten) und 16 (Aufräumen) vor oder nach Phase 13 und 14?
17. ~~Gerichte nach Gewicht (Phase 15)~~ – F1–F5 entschieden (D-246), Werte in zwei Zeilen (Variante B).
