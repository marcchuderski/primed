/**
 * User-facing release notes (menu › Changelog, D-169). One style for every entry: "Stichwort: kurze Erklärung",
 * plain words, no final period. Newest first; the first entry is the app version.
 */
export interface Release {
  version: string;
  /** ISO date (YYYY-MM-DD). */
  date: string;
  changes: readonly string[];
}

export const RELEASES: readonly Release[] = [
  {
    version: '2.7.0',
    date: '2026-12-11',
    changes: [
      'Das Wichtigste: bis zu drei Befunde nach Gewicht für deine Gesundheit, je ein Absatz, dazu was gut lief',
      'Vergleich: ein Satz, wenn sich etwas deutlich zur Vorwoche, zum Vormonat oder Vorjahr verändert hat',
      'Feinere Urteile: mehr Stufen und passende Tipps je Zeile, Protein nach deinem Gewichtsziel',
      'Aktivität: Belastung als Stufe, längste Trainingsserie und gezählt ab deinem ersten Tag',
      'Verarbeitung im Verlauf: jetzt als letzte Zeile in der Bilanz',
      'Gerichte-Archiv: mit Suche',
      'KI-Foto: Gewicht lässt sich wieder antippen und eintippen',
      'Verlauf Jahr: die Legende ist entfallen',
    ],
  },
  {
    version: '2.6.0',
    date: '2026-12-11',
    changes: [
      'Gerichte nach Gewicht: fertiges Gericht einmal wiegen, beim Essen die Gramm eintragen, „Rest“ nimmt alles Übrige',
      'Gericht bearbeiten: einstellen, was noch übrig ist, auch wenn du etwas verschenkt hast',
      'Gerichte im Überblick: Gesamtwerte und Werte pro Portion oder 100 g auf einen Blick',
    ],
  },
  {
    version: '2.5.0',
    date: '2026-12-11',
    changes: [
      'Verarbeitung im Produkt: gering, mittel oder hoch selbst wählen oder korrigieren, frühere Einträge rechnen sich mit',
      'Verarbeitung im Verlauf: woher der Anteil an Hochverarbeitetem kommt, mit den drei größten Quellen',
      'Verlauf Jahr: die Balken der Monatsbilanzen sind entfallen',
    ],
  },
  {
    version: '2.4.0',
    date: '2026-12-11',
    changes: [
      'Körperdaten aufgeräumt: drei Gruppen, keine Schalter mehr, ein leeres Feld heißt keine Angabe',
      'Größe und Geburtsjahr lassen sich eintippen wie das Gewicht',
      'Shakes aufgeräumt: Flüssigkeiten als Liste mit ihren Kalorien, Vorschläge nach Protein, Kalorien und Uhrzeit sortiert',
      'Erklärungen stehen gesammelt am Ende der Seite',
    ],
  },
  {
    version: '2.3.0',
    date: '2026-12-11',
    changes: [
      'Gönnertage: Ausnahmen wie Feiern oder Essen gehen markieren, sie zählen in die Energiebilanz, nicht in die Bewertung',
      'Energiebilanz: was du isst gegen deinen geschätzten Verbrauch, mit der rechnerischen Wirkung aufs Gewicht',
      'Körperdaten: Gewicht auf 0,1 kg mit Start, Aktuell und Ziel, dazu dein Alltag',
      'Einordnung erweitert: Vortag vor intensiven Tagen, Wendepunkte, Jahreszeiten und Trainings- und Ruhetage übers Jahr',
      'Das Wichtigste: höchstens drei kurze Sätze, in der Woche ab 4 erfassten Tagen',
      'Begrüßung und Vorschläge mit konkreten Mengen vor und nach dem Training',
      'Tag wählen aufgeräumt: Status und Markieren je Tag auf einen Blick',
      'Farben: grün passt, gelb zu wenig, rosa zu viel, orange für Protein und den Primed-Tag',
      'Primed-Tag: kcal im Rahmen und genug Protein, beim Aufbauen zählt auch ein Tag knapp darunter',
      'Heute: Häkchen und Pfeile neben den Balken, ab 20 Uhr oder sobald ein Ziel erreicht ist',
      'Verlauf Woche: ein Wort je Tag, Gönnertage und nicht gezählte Tage grau umrandet',
      'Bilanz: Kalorien im, unter oder über Soll, die Kacheln direkt darüber, Erklärungen gesammelt am Ende',
      'Aktivität: Aktivitäts-, Ruhe- und Gönnertage mit Anteil an den Kalendertagen, Vergleich zum Vormonat und aktivster Phase im Jahr',
      'Nicht gezählt: Tage ohne Einträge zählen automatisch nicht mit',
      'KI-Schätzung: Gewicht lässt sich jetzt auch eintippen',
    ],
  },
  {
    version: '2.2.0',
    date: '2026-11-29',
    changes: [
      'Das Wichtigste im Verlauf: oben steht, was in dieser Woche, diesem Monat oder Jahr den größten Unterschied macht',
      'Jeder Wert eingeordnet: Kohlenhydrate, Zucker, Fett, Protein und Kalorien mit Urteil und empfohlenem Bereich, antippen erklärt warum',
      'Vor dem Training: zeigt, an wie vielen Trainingstagen du rechtzeitig genug Kohlenhydrate hattest',
      'Körperdaten erweitert: Größe, Geburtsjahr und Geschlecht, alles freiwillig',
    ],
  },
  {
    version: '2.1.4',
    date: '2026-11-29',
    changes: ['Körperdaten: dein Körpergewicht hat jetzt einen eigenen Platz in den Einstellungen'],
  },
  {
    version: '2.1.3',
    date: '2026-11-29',
    changes: ['Monatskalender auf einer Karte, Legende der Zeichen jetzt ganz unten'],
  },
  {
    version: '2.1.2',
    date: '2026-11-29',
    changes: ['Bilanz übersichtlicher: Durchschnitt und Kacheln klar voneinander getrennt'],
  },
  {
    version: '2.1.1',
    date: '2026-11-29',
    changes: ['Durchschnitt auch im Monat und Jahr: Kohlenhydrate, Zucker und Fett pro Tag in der Bilanz'],
  },
  {
    version: '2.1.0',
    date: '2026-11-29',
    changes: [
      'Bis zum Training auf einen Blick: unter den Balken steht, was bis zum Pre-Workout noch fehlt',
      'Rückmeldung beim Eintragen: das Protein-Plus und der neue Eintrag leuchten kurz auf',
      'Wochenverlauf neu: ein Tag pro Zeile, antippen zeigt Details und öffnet den Tag',
      'Wochenbilanz mit Durchschnitt: Kohlenhydrate, Zucker und Fett pro Tag, Verarbeitung gleich darunter',
      'Jahresverlauf aufgeräumt: Tage als Zahlen, Monate ausgeschrieben',
      'Nichts gefunden: direkt mit der KI schätzen oder als Produkt anlegen',
      'Ladefehler: klarer Hinweis mit „Nochmal versuchen“',
      'Unpassende Einheiten: im Mengen-Sheet durchgestrichen',
    ],
  },
  {
    version: '2.0.1',
    date: '2026-11-28',
    changes: ['Foto erfassen kompakter: alles passt auf einen Bildschirm, ohne zu scrollen'],
  },
  {
    version: '2.0.0',
    date: '2026-11-28',
    changes: [
      'Essen per Foto: Teller oder Nährwerttabelle fotografieren, die KI schätzt die Werte, du bestätigst',
      'Auch ohne Foto: einfach beschreiben, z. B. „Zupfkuchen vom Bäcker“, die KI schätzt ein übliches Stück',
      'Treffer bei Open Food Facts: erkennt die KI ein Markenprodukt, kannst du die echten Werte übernehmen',
      'Tag „KI“: per Foto angelegte Produkte sind in Bibliothek und Suche markiert',
      'Online-Suche geht wieder: Open Food Facts hatte seine Suche umgebaut',
      'KI-Funktionen: in den Einstellungen ein- und ausschaltbar',
      'Neuer Name: „Verarbeitungsgrad von Lebensmitteln (NOVA)“ in den Einstellungen',
    ],
  },
  {
    version: '1.8.0',
    date: '2026-11-28',
    changes: [
      'Verarbeitungsgrad abschaltbar: unter Einstellungen › Verarbeitungsgrad von Lebensmitteln (NOVA) die Analyse im Verlauf ein- oder ausblenden',
      'Mehr Produkte eingeordnet: fehlt die Angabe bei Open Food Facts, schätzt Primed sie aus der Zutatenliste',
    ],
  },
  {
    version: '1.7.0',
    date: '2026-11-28',
    changes: [
      'Ziel bis zum Training: richtet sich nach Uhrzeit und Bedarf, Training am Mittag verlangt weniger als am Abend',
      'Körpergewicht: optional unter Checkpoints, für einen genaueren Bedarf vor dem Training',
      'Trainingsziel beim Hinzufügen: Striche in „Danach offen“ zeigen, was bis zum Training erreicht sein soll',
      'Verarbeitungsgrad im Verlauf: wie viel deiner Kalorien unverarbeitet, verarbeitet oder hochverarbeitet war, mit kurzen Tipps',
      'Tagesarten sortiert: Ruhetag zuerst, dann nach Kalorien',
      'Aktualisieren: Seite oben nach unten ziehen, hängende Ladeanzeigen gibt es nicht mehr',
      'Entwürfe bleiben: halb angelegte Produkte und Gerichte sind nach einem App-Wechsel noch da',
      'Zutaten überall: im Gericht angelegte Lebensmittel findest du auch beim normalen Hinzufügen',
      'Weniger „Eingabe widerrufen“: nach dem Entsperren fragt das iPhone seltener nach',
    ],
  },
  {
    version: '1.6.0',
    date: '2026-10-29',
    changes: [
      'Spürbares Antippen: Buttons und Karten geben beim Drücken kurz nach',
      'Weichere Wechsel: Tabs, Menü und Einstellungen blenden einheitlich ein',
    ],
  },
  {
    version: '1.5.0',
    date: '2026-10-29',
    changes: [
      'Hinzufügen und Vorschläge: jetzt unten am Bildschirmrand, gut mit dem Daumen erreichbar',
      'Sheets wegwischen: am Griff oder Titel nach unten ziehen, um zu schließen',
      'Besser lesbar: grauer Text im hellen Design etwas kräftiger',
    ],
  },
  {
    version: '1.4.0',
    date: '2026-10-29',
    changes: [
      'Tage nicht mitzählen: in der Tagesauswahl auf ⊘ tippen, z. B. bei Krankheit oder Urlaub',
      'Halbe Stück: bis 5 Stück in halben Schritten, z. B. ein halbes Brötchen',
      'Ruhigere Sheets: die Seite dahinter bewegt sich nicht mehr mit',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-10-20',
    changes: [
      'Leichter nachtragen: Datum oben antippen und einen der letzten 7 Tage wählen',
      'Verlauf: Tage antippen, um sie zu öffnen',
      'Wochenansicht: Richtwerte für Fett und Zucker wie auf Heute',
      'Suche: passende Treffer zuerst, z. B. Ei vor Weizenbrötchen',
      'Neuer Startscreen: übersichtlicher, Datum und Tagesart direkt nebeneinander',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-10-20',
    changes: [
      'Bessere Kategorien: Produkte aus Scan und Online-Suche landen treffsicherer',
      'Proteinpulver und Shakes: Pulver unter Supplements, fertige Shakes unter Milchprodukte',
      'Deine Bibliothek: in die neuen Kategorien einsortiert',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-10-20',
    changes: [
      'Neue Kategorien: klarer aufgeteilt, z. B. Supplements und Fertigessen',
      'Suche mit Tabs: Bibliothek, Online und Richtwerte mit Trefferzahl',
      'Über 100 Richtwerte: Bäckerei, Obst, Gemüse und Milchprodukte ohne Etikett',
      'Eintragen in Stück: z. B. 1 Brötchen, Gramm gehen weiterhin',
      'Passendere Startmenge: neue Produkte starten mit einer Portion statt 100 g',
      'Zahlen überschreiben: antippen markiert die Zahl, einfach lostippen',
      'Changelog: alle Neuerungen hier im Menü',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-10-19',
    changes: ['Erste Version: Tagesziele, Einträge, Bibliothek, Gerichte und Verlauf'],
  },
];
