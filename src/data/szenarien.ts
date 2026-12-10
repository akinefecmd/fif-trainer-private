/**
 * Szenario-Karten für die mündliche/praktische Prüfung (Fachgespräch, Rollenspiel).
 * Eigene Inhalte – keine IHK-Fragen. Die Lösungspunkte sind Stichworte, keine Musterlösung zum Auswendiglernen.
 */
export interface Szenario {
  id: string;
  /** Themen-Schlüssel wie bei den Fragen (S, U, R, …) */
  t: string;
  title: string;
  situation: string;
  task: string;
  points: string[];
  tip?: string;
}

export const SZENARIEN: Szenario[] = [
  {
    id: 'SZ01', t: 'S', title: 'Verärgerter Fahrgast wegen Verspätung',
    situation: 'Ein Fahrgast steigt ein und beschwert sich laut: Der Bus sei schon wieder 10 Minuten zu spät, er verpasse seinen Zug.',
    task: 'Wie reagierst du? Sprich deine Antwort laut, als ob der Fahrgast vor dir steht.',
    points: ['Ruhig bleiben, nicht persönlich nehmen', 'Zuhören und Verständnis zeigen („Ich verstehe, dass das ärgerlich ist")', 'Grund kurz und sachlich erklären, nicht rechtfertigen', 'Lösung anbieten: Anschluss über Leitstelle anfragen, Alternative nennen', 'Auf Fahrgastrechte/Kundencenter hinweisen', 'Freundlich abschließen, Fahrt fortsetzen'],
    tip: 'Ich-Botschaften statt Vorwürfe. Keine Diskussion über Schuld.',
  },
  {
    id: 'SZ02', t: 'S', title: 'Fahrgast ohne Deutschkenntnisse',
    situation: 'Eine Touristin spricht nur Englisch und möchte zum Hauptbahnhof. Sie hält dir ihr Handy mit einer Adresse hin.',
    task: 'Wie hilfst du ihr weiter?',
    points: ['Freundlich und langsam sprechen, einfache Worte, ggf. Englisch', 'Gesten, Liniennetzplan oder Handy-App nutzen', 'Passendes Ticket zeigen bzw. erklären', 'Ausstiegshaltestelle nennen und ggf. Bescheid geben', 'Geduld zeigen – andere Fahrgäste nicht unnötig aufhalten'],
  },
  {
    id: 'SZ03', t: 'S', title: 'Rollstuhlfahrer möchte einsteigen',
    situation: 'An der Haltestelle wartet ein Fahrgast im Rollstuhl. Die Rampe ist manuell.',
    task: 'Beschreibe dein Vorgehen Schritt für Schritt.',
    points: ['Fahrzeug nah und parallel an den Bordstein, ggf. absenken (Kneeling)', 'Warnblinker/Fahrzeug sichern, Rampe ausklappen', 'Fragen, ob und wie Hilfe gewünscht ist', 'Rollstuhl auf den Sonderplatz, rückwärts an die Anlehnfläche, Bremsen feststellen', 'Rampe einklappen, Ausstiegshaltestelle erfragen', 'Sanft anfahren und bremsen'],
  },
  {
    id: 'SZ04', t: 'S', title: 'Beschwerde am Telefon im Kundencenter',
    situation: 'Ein Kunde ruft an: Der Fahrer habe ihn an der Haltestelle stehen lassen, obwohl er gewinkt hat.',
    task: 'Führe das Gespräch. Welche Schritte gehören dazu?',
    points: ['Mit Namen und Unternehmen melden', 'Aktiv zuhören, nicht unterbrechen', 'Daten aufnehmen: Datum, Uhrzeit, Linie, Haltestelle, Richtung', 'Entschuldigen für die Unannehmlichkeit, keine Schuldzuweisung', 'Weiteres Vorgehen erklären (Prüfung, Rückmeldung)', 'Zusammenfassen und freundlich verabschieden'],
  },
  {
    id: 'SZ05', t: 'U', title: 'Fahrgast bricht im Bus zusammen',
    situation: 'Während der Fahrt ruft jemand: Ein älterer Mann ist im hinteren Teil zusammengebrochen und reagiert nicht.',
    task: 'Was tust du in welcher Reihenfolge?',
    points: ['Sicher anhalten, Warnblinker, Fahrzeug sichern', 'Leitstelle informieren bzw. Notruf 112 veranlassen', 'Ansprechen, Bewusstsein und Atmung prüfen', 'Keine normale Atmung: Herzdruckmassage, AED holen lassen, falls vorhanden', 'Atmet er: stabile Seitenlage, betreuen, beobachten', 'Fahrgäste einbinden (Helfer, Platz schaffen), Rettungsdienst einweisen'],
    tip: 'Erst Eigensicherung und Notruf, dann Erste Hilfe.',
  },
  {
    id: 'SZ06', t: 'U', title: 'Verkehrsunfall mit Sachschaden',
    situation: 'Beim Ausfahren aus der Haltestelle streift dich ein Pkw. Niemand ist verletzt.',
    task: 'Wie gehst du vor?',
    points: ['Anhalten, Warnblinker, Warnweste, Unfallstelle absichern', 'Prüfen, ob wirklich niemand (auch Fahrgäste!) verletzt ist', 'Leitstelle informieren, Weisungen abwarten', 'Daten austauschen, Fotos/Skizze, Zeugen notieren', 'Kein Schuldanerkenntnis abgeben', 'Unfallbericht nach Dienstanweisung ausfüllen'],
  },
  {
    id: 'SZ07', t: 'U', title: 'Aggressiver Fahrgast',
    situation: 'Ein betrunkener Fahrgast pöbelt andere an und wird immer lauter.',
    task: 'Wie deeskalierst du – und wann holst du Hilfe?',
    points: ['Eigene Sicherheit geht vor', 'Ruhig, bestimmt, mit Abstand ansprechen; nicht provozieren', 'Andere Fahrgäste schützen, ggf. umsetzen lassen', 'Leitstelle informieren, ggf. stillen Alarm/Polizei', 'Nicht körperlich eingreifen', 'Vorfall dokumentieren (Zeit, Ort, Zeugen)'],
  },
  {
    id: 'SZ08', t: 'U', title: 'Rauch aus dem Motorraum',
    situation: 'Fahrgäste melden Brandgeruch, im Spiegel siehst du Rauch hinten am Bus.',
    task: 'Beschreibe die Maßnahmen.',
    points: ['Sofort sicher anhalten, Motor aus, Warnblinker', 'Türen öffnen, Fahrgäste zügig evakuieren und in sicheren Abstand bringen', 'Feuerwehr 112 und Leitstelle informieren', 'Nur wenn gefahrlos: Entstehungsbrand mit Feuerlöscher bekämpfen', 'Kontrollieren, dass niemand mehr im Fahrzeug ist', 'Einsatzkräfte einweisen'],
  },
  {
    id: 'SZ09', t: 'Z', title: 'Lenkzeit im Gelegenheitsverkehr',
    situation: 'Du fährst eine Reisegruppe (Gelegenheitsverkehr) und bist schon 4 Stunden gefahren. Die Gruppe möchte ohne Halt durchfahren.',
    task: 'Was sagst du der Reiseleitung – und warum?',
    points: ['Nach 4,5 Std. Lenkzeit ist eine Fahrtunterbrechung von 45 Min. Pflicht', 'Aufteilung möglich: erst 15, dann 30 Minuten', 'Gesetzliche Pflicht (EU-Sozialvorschriften), keine Verhandlungssache', 'Sicherheit der Fahrgäste als Begründung', 'Pause mit der Reiseleitung sinnvoll planen (Rastanlage)'],
  },
  {
    id: 'SZ10', t: 'Z', title: 'Fahrerkarte vergessen',
    situation: 'Du bemerkst vor Fahrtbeginn eines Reisebusses, dass deine Fahrerkarte zu Hause liegt.',
    task: 'Darfst du fahren? Was musst du tun?',
    points: ['Ohne Karte nur in Ausnahmen – Vorgesetzten/Disposition sofort informieren', 'Wenn erlaubt: zu Beginn und Ende Ausdruck erstellen', 'Name, Kartennummer bzw. Führerscheinnummer und Unterschrift auf den Ausdruck', 'Andere Tätigkeiten und Pausen handschriftlich nachtragen', 'Ausdrucke mitführen und abgeben'],
  },
  {
    id: 'SZ11', t: 'T', title: 'Ticketberatung für Pendler',
    situation: 'Eine Kundin fährt ab nächsten Monat an 5 Tagen pro Woche zur Arbeit und fragt nach dem günstigsten Ticket.',
    task: 'Wie berätst du sie?',
    points: ['Bedarf erfragen: Strecke, Tage, Uhrzeiten, Mitnahme, Wochenende', 'Angebote vergleichen: Einzel-, Mehrfahrten-, Monats- und Abo-Ticket', 'Vorteile Abo: günstiger, bequem, Kündigungsregeln', 'Ggf. Jobticket über Arbeitgeber erwähnen', 'Konkrete Empfehlung geben und Kaufweg erklären'],
  },
  {
    id: 'SZ12', t: 'T', title: 'Fahrgast ohne gültigen Fahrschein',
    situation: 'Bei einer Kontrolle hat ein Fahrgast kein Ticket und sagt, der Automat sei kaputt gewesen.',
    task: 'Wie verhältst du dich korrekt?',
    points: ['Freundlich, sachlich, diskret bleiben', 'Ausweis verlangen, Personalien aufnehmen', 'Erhöhtes Beförderungsentgelt nach Beförderungsbedingungen erheben', 'Hinweis auf Reklamationsweg (Automatendefekt prüfbar machen)', 'Bei Weigerung: nicht eskalieren, ggf. Polizei hinzuziehen'],
  },
  {
    id: 'SZ13', t: 'T', title: 'Vergessene Zeitkarte',
    situation: 'Eine Schülerin zeigt bei der Kontrolle keine Monatskarte – sie habe sie zu Hause vergessen.',
    task: 'Was passiert jetzt?',
    points: ['Personalien aufnehmen', 'Erklären: Karte innerhalb der Frist im Kundencenter vorlegen', 'Dann wird nur eine geringe Bearbeitungsgebühr fällig', 'Sonst gilt das erhöhte Beförderungsentgelt', 'Ruhig und verständlich erklären'],
  },
  {
    id: 'SZ14', t: 'L', title: 'Störung: Straße gesperrt',
    situation: 'Die Polizei sperrt kurzfristig deine Linienstrecke. Du stehst vor der Absperrung.',
    task: 'Was tust du?',
    points: ['Sicher anhalten, Leitstelle informieren', 'Umleitung nur nach Anweisung der Leitstelle fahren', 'Fahrgäste per Durchsage informieren (was, warum, wie lange)', 'Ausfallende Haltestellen und Ersatzhalte ansagen', 'Verspätung und Abweichung dokumentieren'],
  },
  {
    id: 'SZ15', t: 'L', title: 'Anschluss sichern',
    situation: 'Du bist an einer Umsteigehaltestelle 2 Minuten zu früh. Ein Fahrgast bittet dich, auf eine verspätete Straßenbahn zu warten.',
    task: 'Wie entscheidest du?',
    points: ['Abfahrt nie vor Fahrplanzeit', 'Anschlusssicherung über Leitstelle anfragen', 'Nach Weisung handeln (Wartezeit, Folgeanschlüsse beachten)', 'Fahrgäste über Entscheidung informieren'],
  },
  {
    id: 'SZ16', t: 'B', title: 'Abfahrtskontrolle Bus',
    situation: 'Du übernimmst morgens einen Bus im Betriebshof.',
    task: 'Welche Punkte prüfst du vor der Ausfahrt?',
    points: ['Rundgang: Reifen, Beleuchtung, Spiegel, Scheiben, Beschädigungen, Flüssigkeitsverlust', 'Füllstände bzw. Ladestand, Kontrollleuchten', 'Bremsen und Druckaufbau, Türen mit Reversierschutz', 'Notausstiege, Nothammer, Feuerlöscher, Verbandkasten, Warndreieck', 'Ticket-/Bordrechner und Funk', 'Mängel melden; bei Sicherheitsmängeln nicht ausfahren'],
  },
  {
    id: 'SZ17', t: 'B', title: 'Warnleuchte während der Fahrt',
    situation: 'Während der Linienfahrt leuchtet die rote Warnleuchte für den Bremsdruck auf.',
    task: 'Wie reagierst du?',
    points: ['Rote Warnleuchte = sofort handeln', 'An sicherer Stelle anhalten, Fahrzeug sichern', 'Leitstelle/Werkstatt informieren', 'Mit Fahrgästen nicht weiterfahren, wenn die Bremse beeinträchtigt ist', 'Fahrgäste informieren, Ersatzfahrzeug abwarten'],
  },
  {
    id: 'SZ18', t: 'N', title: 'Hindernis im Gleis',
    situation: 'Als Straßenbahnfahrer siehst du, dass ein Lieferwagen ins Lichtraumprofil ragt.',
    task: 'Was tust du?',
    points: ['Rechtzeitig anhalten, nicht „vorbeiquetschen"', 'Leitstelle informieren', 'Fahrer des Lieferwagens ansprechen bzw. Klingel/Signal', 'Fahrgäste informieren', 'Erst weiterfahren, wenn das Profil frei ist'],
  },
  {
    id: 'SZ19', t: 'R', title: 'Was steht im Nahverkehrsplan?',
    situation: 'Im Fachgespräch fragt der Prüfer: „Erklären Sie mir den Nahverkehrsplan – wer macht ihn, wofür?"',
    task: 'Erkläre es in eigenen Worten (ca. 1 Minute).',
    points: ['Erstellt vom Aufgabenträger (Kreis/Stadt), Verkehrsunternehmen werden beteiligt', 'Rahmen für das ÖPNV-Angebot: Netz, Takte, Bedienzeiten, Qualität', 'Barrierefreiheit als Ziel', 'Grundlage für Vergabe und Fahrpläne', 'Wird regelmäßig fortgeschrieben'],
  },
  {
    id: 'SZ20', t: 'R', title: 'Beförderungspflicht und Ausschluss',
    situation: 'Ein Fahrgast fragt dich, ob du ihn mit einer großen Leiter mitnehmen musst.',
    task: 'Was antwortest du und wie begründest du es?',
    points: ['Grundsätzlich Beförderungspflicht im Linienverkehr', 'Aber: Sachen dürfen Sicherheit und andere Fahrgäste nicht gefährden', 'Entscheidung trifft das Fahrpersonal nach Beförderungsbedingungen', 'Freundlich erklären, Alternative nennen'],
  },
  {
    id: 'SZ21', t: 'F', title: 'Dienstplan erklären',
    situation: 'Ein neuer Kollege fragt: „Was ist der Unterschied zwischen Dienstplan, Umlaufplan und Turnus?"',
    task: 'Erkläre die drei Begriffe verständlich.',
    points: ['Umlaufplan: Was macht ein Fahrzeug über den Tag (Fahrten nacheinander)', 'Dienstplan: Was macht ein Fahrer in einem Dienst (Beginn, Ende, Pausen, Ablösungen)', 'Turnus: Reihenfolge der Dienste und freien Tage über Wochen', 'Zusammenhang: Fahrplan → Umlauf → Dienst → Turnus'],
  },
  {
    id: 'SZ22', t: 'F', title: 'Krankmeldung am Morgen',
    situation: 'Du sitzt in der Disposition. Um 5:00 Uhr meldet sich ein Fahrer für die Frühschicht krank.',
    task: 'Wie stellst du sicher, dass alle Fahrten gefahren werden?',
    points: ['Krankmeldung dokumentieren', 'Reserve/Bereitschaft einsetzen', 'Ruhezeiten und Arbeitszeitgrenzen des Ersatzes prüfen', 'Notfalls Dienste umbauen, Prioritäten (z. B. Schülerverkehr)', 'Leitstelle informieren, falls Fahrten ausfallen'],
  },
  {
    id: 'SZ23', t: 'A', title: 'Rechte und Pflichten in der Ausbildung',
    situation: 'Der Prüfer fragt: „Nennen Sie Pflichten des Auszubildenden und des Ausbildenden."',
    task: 'Nenne je mindestens drei Punkte.',
    points: ['Azubi: Lernpflicht, Weisungen befolgen, Berufsschule besuchen, Berichtsheft führen, Schweigepflicht', 'Betrieb: ausbilden nach Plan, Vergütung zahlen, für Berufsschule freistellen, Arbeitsmittel kostenlos stellen, Zeugnis ausstellen'],
  },
  {
    id: 'SZ24', t: 'S', title: 'Durchsage bei Fahrtausfall',
    situation: 'Wegen einer Störung endet deine Fahrt außerplanmäßig zwei Haltestellen früher.',
    task: 'Formuliere die Durchsage laut.',
    points: ['Ansprache („Sehr geehrte Fahrgäste")', 'Was passiert: Fahrt endet hier', 'Warum: kurzer Grund', 'Wie geht es weiter: Ersatz, nächste Fahrt, Fußweg', 'Entschuldigung und Dank für Verständnis', 'Langsam, deutlich, ggf. wiederholen'],
  },
];
