// German is the source language. In English mode a MutationObserver swaps every German text node and
// title/placeholder attribute for its English text: exact strings from EN, strings with numbers through RULES.
// Switching reloads the page (the config lives in the URL hash), so nothing ever has to be translated back.
const LS_LANG = 'occ.lang';
const store = typeof localStorage !== 'undefined' ? localStorage : null;
// Node (tests, MCP server) stays German; browsers without a saved choice follow their language setting.
export const lang = !store ? 'de' : store.getItem(LS_LANG) || (/^de/i.test(navigator.language || 'de') ? 'de' : 'en');
export const locale = lang === 'en' ? 'en-US' : 'de-DE';

const EN = {
  // header, tabs, footer
  'Multikopter-Konfigurator und Antriebssimulator. Open Source, Teile-Datenbank im Repo. Typisch ca. 12 % Abweichung zu Herstellermessungen, Details im Tab Rechenmodell.':
    'Multicopter configurator and drive simulator. Open source, parts database in the repo. Typically about 12 % off manufacturer measurements, details in the Model tab.',
  'Konfigurator': 'Configurator', 'Teile-Bibliothek': 'Parts library', 'Rechenmodell': 'Model',
  'Drohne': 'Drone', 'Die Teile kommen aus dem Konfigurator: Drohne dort zusammenstellen, dann hier Name, Gewicht und Herstellerlink eintragen und vorschlagen.':
    'The parts come from the configurator: set the drone up there, then enter name, weight and manufacturer link here and propose it.',
  'Alle Angaben ohne Gewähr. Teiledaten aus Herstellerangaben, Quelle je Teil verlinkt. Fehler gefunden?':
    'No warranty. Part data from manufacturer specs, source linked per part. Found a mistake?',
  'Issue aufmachen': 'Open an issue',
  // general and environment
  'Allgemein': 'General', 'Titel der Konfiguration': 'Configuration title', 'z. B. Hexa 600 mit 8-Zoll-Props': 'e.g. Hexa 600 with 8-inch props', 'Konfiguration laden…': 'Load configuration…', 'Fertige Drohnen': 'Ready-made drones', 'Lokal gespeichert': 'Saved locally', 'Gespeicherte löschen': 'Delete saved', 'Gespeicherte Konfiguration löschen?': 'Delete saved configuration?', 'Herstellerangabe': 'Manufacturer data', 'ohne Akku': 'without battery', 'Empfohlene Akkus': 'Recommended batteries', 'mit': 'with', 'Flugzeit': 'Flight time',
  'Rotoren': 'Rotors', 'eigener Wert…': 'custom value…', 'Anordnung': 'Layout', 'flach': 'flat', 'koaxial': 'coaxial',
  'Getriebe': 'Gear ratio', 'Bauform (Luftwiderstand)': 'Body shape (drag)', 'windschnittig': 'low drag', 'mit Haube': 'with fairing',
  'mit kleinem Gimbal': 'with small gimbal', 'mit großem Gimbal': 'with large gimbal', 'mit Ducts (Whoop)': 'with ducts (whoop)',
  'Umgebung': 'Environment', 'Flugplatzhöhe [m]': 'Field elevation [m]', 'Lufttemperatur [°C]': 'Air temperature [°C]', 'Luftdruck QNH [hPa]': 'Air pressure QNH [hPa]',
  'Anzahl Rotoren': 'Number of rotors', 'Widerstandsfaktor (Standard = 1)': 'Drag factor (standard = 1)',
  'Faktor Wärmewiderstand (gut = 1)': 'Thermal resistance factor (good = 1)', 'Ruhespannung/Zelle [V]': 'Rest voltage/cell [V]',
  // part cards
  'Rahmen': 'Frame', 'Gewicht [g]': 'Weight [g]', 'Achsabstand [mm]': 'Wheelbase [mm]', 'max. Prop ["]': 'max. prop ["]',
  'Herstellerangabe': 'manufacturer spec', 'Io/Rm geschätzt': 'Io/Rm estimated', 'aus Kv und Gewicht': 'from Kv and weight',
  'eigene Werte, ohne Herstellerquelle': 'own values, no manufacturer source', '✎ Eigene Werte (frei eingeben)': '✎ Own values (enter freely)',
  'Kv [U/min/V]': 'Kv [rpm/V]', 'Leerlaufstrom Io [A]': 'No-load current Io [A]', '@ Spannung [V]': '@ voltage [V]', 'Widerstand Rm [Ω]': 'Resistance Rm [Ω]',
  'max. Strom [A]': 'max. current [A]', 'max. Leistung [W]': 'max. power [W]', 'Kühlung': 'Cooling',
  'sehr gut': 'very good', 'gut': 'good', 'mittel': 'medium', 'gering': 'poor', 'schlecht': 'bad',
  'Durchmesser ["]': 'Diameter ["]', 'Steigung ["]': 'Pitch ["]', 'Blätter': 'Blades', 'Gewicht/Stück [g]': 'Weight/piece [g]',
  'Akku': 'Battery', 'Zellen S': 'Cells S', 'parallel P': 'parallel P', 'Kapazität Pack [mAh]': 'Pack capacity [mAh]', 'C Dauer': 'C continuous',
  'Gewicht Pack [g]': 'Pack weight [g]', 'Energiedichte [Wh/kg]': 'Energy density [Wh/kg]', 'Zellchemie': 'Cell chemistry', 'Nennspannung/Zelle [V]': 'Nominal voltage/cell [V]', 'Ri/Zelle [Ω]': 'Ri/cell [Ω]',
  'Ladezustand': 'Charge state', 'voll': 'full', 'tief': 'low', 'max. Entladung [%]': 'max. discharge [%]',
  'Regler (ESC)': 'ESC', 'Dauerstrom [A]': 'Continuous current [A]', 'Motoren je Einheit': 'Motors per unit', 'Gewicht/Einheit [g]': 'Weight/unit [g]', 'Widerstand [Ω]': 'Resistance [Ω]',
  'nur passende zu den anderen Teilen, nach Flugzeit sortiert': 'only parts matching the others, sorted by flight time', 'kein Treffer': 'no match',
  // extras, misc, measured weight
  'Elektronik, Nutzlast & Kleinteile': 'Electronics, payload & small parts', 'Teil': 'Part', 'Anz.': 'Qty', 'g/Stück': 'g/piece', 'Strom [A]': 'Current [A]', 'Leistung [W]': 'Power [W]',
  '+ freie Zeile (z. B. Nutzlast)': '+ free row (e.g. payload)', 'Nutzlast': 'Payload', 'Kabel, Stecker, Schrauben': 'Wires, connectors, screws',
  'Pauschale [% der Teile]': 'Lump sum [% of parts]', 'oder fix [g]': 'or fixed [g]', 'leer = Pauschale': 'empty = lump sum',
  'Gewogenes Gewicht (optional)': 'Measured weight (optional)',
  'Schon etwas gewogen? Gewicht eintragen und anhaken, was auf der Waage lag. Alles nicht Angehakte wird aus den Teilen dazugerechnet.':
    'Already weighed something? Enter the weight and tick what was on the scale. Everything not ticked is added from the parts.',
  'Gewogen [g]': 'Measured [g]', 'leer = aus Teilen': 'empty = from parts', 'Elektronik (Regler, FC, Nutzlast)': 'Electronics (ESCs, FC, payload)',
  'Kabel & Kleinteile': 'Wires & small parts', 'Motoren': 'Motors',
  // results
  'Ergebnis': 'Result', 'Abfluggewicht': 'Takeoff weight', 'Flugzeit Schweben': 'Flight time hover', 'Flugzeit gemischt': 'Flight time mixed',
  'Flugzeit Vollgas': 'Flight time full throttle', 'Schub/Gewicht': 'Thrust/weight', 'Schwebegas': 'Hover throttle', 'Strom Schweben (gesamt)': 'Hover current (total)',
  'Strom Vollgas (gesamt)': 'Full-throttle current (total)', 'Effizienz Schweben': 'Hover efficiency', 'Motortemp. Vollgas': 'Motor temp. full throttle',
  'max. Geschwindigkeit': 'max. speed', 'Steigrate': 'Climb rate',
  'Gewicht: woher kommt es?': 'Weight: where does it come from?', 'Posten': 'Item', 'Summe [g]': 'Total [g]', 'Anteil': 'Share',
  'Gewicht fehlt': 'weight missing', 'geschätzt': 'estimated', 'fester Wert': 'fixed value',
  'Kabel, Stecker, Schrauben, Kleinteile': 'Wires, connectors, screws, small parts', 'Gewicht unbekannt, steckt im Rest der Messung': 'weight unknown, included in the measured rest',
  'Kabel, Kleinteile & Rest (aus Messung)': 'Wires, small parts & rest (from measurement)', 'Rest der Messung': 'Measured rest',
  'Details': 'Details', 'Last': 'Load', 'Spannung unter Last': 'Voltage under load', 'Nennspannung': 'Nominal voltage', 'Energie': 'Energy',
  'nutzbare Kapazität': 'usable capacity', 'Schweben, Entladesimulation': 'Hover, discharge simulation', 'Zellspannung am Ende (Schweben)': 'Cell voltage at end (hover)',
  'Motor @ Schweben': 'Motor @ hover', 'Strom': 'Current', 'Spannung': 'Voltage', 'Drehzahl': 'Speed', 'U/min': 'rpm', 'el. Leistung': 'el. power',
  'mech. Leistung': 'mech. power', 'Wirkungsgrad': 'Efficiency', 'Gas (linear)': 'Throttle (linear)', 'Schub/Motor': 'Thrust/motor', 'Temperatur': 'Temperature',
  'spez. Schub': 'spec. thrust', 'Motor @ Vollgas': 'Motor @ full throttle', 'Schub/Motor (statisch)': 'Thrust/motor (static)',
  'Motor @ bester Wirkungsgrad': 'Motor @ best efficiency', 'Gesamt': 'Total', 'Schwebe-Leistung': 'Hover power', 'Vollgas-Leistung': 'Full-throttle power',
  'max. Schub': 'max. thrust', 'max. Zuladung': 'max. payload', 'Rotorfläche': 'Rotor disc area', 'Luftdichte': 'Air density', 'Flug': 'Flight',
  'max. Neigung': 'max. tilt', 'beste Ausdauer bei': 'best endurance at', 'Flugzeit dabei': 'flight time there', 'beste Reichweite bei': 'best range at', 'Reichweite': 'Range',
  // charts
  'Prüfstand: Schub & Strom über Gas': 'Test stand: thrust & current over throttle', 'Gas [%]': 'Throttle [%]', 'Schub gesamt [g]': 'Total thrust [g]', 'Strom gesamt [A]': 'Total current [A]',
  'Flugzeit über Zuladung': 'Flight time over payload', 'zusätzliche Zuladung [g] (bis 80 % Schwebegas)': 'additional payload [g] (up to 80 % hover throttle)', 'Schon ohne Zuladung über 80 % Schwebegas': 'Above 80 % hover throttle even without payload',
  'Schwebeflugzeit [min]': 'Hover flight time [min]',
  'Geschwindigkeit [km/h]': 'Speed [km/h]', 'Flugzeit [min]': 'Flight time [min]',
  'Reichweite: Flugzeit & Strecke über Geschwindigkeit': 'Range: flight time & distance over speed', 'Reichweite [km]': 'Range [km]', 'Kein Vorwärtsflug möglich': 'No forward flight possible',
  'beste Reichweite': 'best range', 'längste Flugzeit': 'longest flight time',
  'Geradeausflug in gleicher Höhe bei Windstille; grün hinterlegt: Geschwindigkeiten mit mindestens 95 % der besten Reichweite.': 'Level straight flight in still air; green band: speeds with at least 95 % of the best range.',
  'Motor bei Volllast über Strom': 'Motor at full load over current', 'el. Leistung [W]': 'el. power [W]', 'Wellenleistung [W]': 'shaft power [W]', 'Verlustleistung [W]': 'power loss [W]',
  'Wirkungsgrad [%]': 'efficiency [%]', 'Gehäusetemp. [°C]': 'case temp. [°C]', 'kritische Temp. 80 °C': 'critical temp. 80 °C', 'Motorstrom [A]': 'Motor current [A]',
  'Schweben': 'hover', 'Schwebegas [%]': 'Hover throttle [%]', 'Dauerlimit Motor': 'continuous limit motor', 'Dauerlimit Regler': 'continuous limit ESC', 'Dauerlimit Akku': 'continuous limit battery',
  'Leistung [W]': 'Power [W]', 'Wirkungsgrad [%] · Temp. [°C]': 'Efficiency [%] · temp. [°C]',
  'Volllast': 'full load', 'bester Wirkungsgrad': 'best efficiency', 'max. Strom': 'max. current',
  'Spannung am Motor wie bei Vollgas, Strom durchgestimmt (wie mit größerem oder kleinerem Prop). Temperatur im Dauerbetrieb.': 'Motor voltage as at full throttle, current swept (as with a larger or smaller prop). Temperature in continuous operation.',
  // actions
  'Link zu dieser Konfiguration kopieren': 'Copy link to this configuration', 'Link kopiert ✓': 'Link copied ✓', 'PDF exportieren': 'Export PDF',
  'Öffnet den Druckdialog, dort „Als PDF speichern“ wählen': 'Opens the print dialog; choose "Save as PDF" there',
  'Konfiguration lokal speichern': 'Save configuration locally', 'Datei ist kein gültiger OpenCopterCalc-Export.': 'File is not a valid OpenCopterCalc export.', 'Bitte mindestens einen Link (Quelle) oder Marke und Modell angeben.': 'Please give at least a link (source) or brand and model.', 'gespeicherte Konfigurationen…': 'saved configurations…',
  'Name der Konfiguration?': 'Name of the configuration?', 'Konfiguration im Rechner öffnen': 'Open configuration in the calculator',
  'OpenCopterCalc – Multikopter-Konfigurator & Simulator': 'OpenCopterCalc – Multicopter configurator & simulator',
  // library
  'Alle Teile stammen aus': 'All parts come from',
  'im Repository, jedes mit Quell-Link zum Herstellerdatenblatt. Eigene Teile werden in deinem Browser gespeichert. Über „Als GitHub-Issue vorschlagen“ landen sie in der gemeinsamen Datenbank.':
    'in the repository, each with a source link to the manufacturer datasheet. Your own parts are stored in your browser. Use "Suggest as GitHub issue" to add them to the shared database.',
  'Kategorie': 'Category', 'Suche': 'Search', 'Marke, Modell, Kv…': 'brand, model, Kv…', 'Quelle': 'Source', 'eigen': 'own',
  'Eigenes Teil hinzufügen': 'Add your own part', 'Marke': 'Brand', 'Modell': 'Model', 'Quelle (URL)': 'Source (URL)', 'Im Browser speichern': 'Save in browser',
  'Als GitHub-Issue vorschlagen': 'Suggest as GitHub issue', 'Meine eigenen Teile': 'My own parts', 'noch keine': 'none yet',
  'Als JSON exportieren': 'Export as JSON', 'JSON importieren': 'Import JSON', 'löschen': 'delete', 'bearbeiten': 'edit',
  'Bibliothek importieren und exportieren': 'Import and export library', 'Eigene Teile exportieren': 'Export own parts', 'Ganze Bibliothek exportieren': 'Export whole library',
  'Bibliothek importieren…': 'Import library…', 'Eingebaute Teile ausblenden, nur die eigene Bibliothek nutzen': 'Hide built-in parts, use only the own library',
  'Bibliotheksdatei': 'Library file', 'Datei verbinden…': 'Connect file…', 'Zugriff erlauben': 'Allow access', 'Trennen': 'Disconnect',
  'Verbindet die eigenen Teile mit einer JSON-Datei, z. B. der des MCP-Servers (': 'Connects the own parts to a JSON file, e.g. the one of the MCP server (',
  '). Die App liest sie bei jedem Start und schreibt jede Änderung hinein. Geht nur in Chrome und Edge.': '). The app reads it on every start and writes every change into it. Chrome and Edge only.',
  'Verbunden mit': 'Connected to', 'Nicht verbunden.': 'Not connected.', 'Zugriff erneut erlauben, bis dahin gilt die Kopie im Browser.': 'allow access again; until then the copy in the browser is used.',
  'Datei nicht lesbar, wird nicht überschrieben.': 'file not readable, it will not be overwritten.',
  'Weitere Felder': 'More fields', 'Du bearbeitest': 'Editing', 'Datei ist keine Teile-Bibliothek.': 'File is not a parts library.',
  'Eine Bibliothek ist eine JSON-Datei der Form': 'A library is a JSON file of the form', ', jedes Teil mindestens mit': ', each part with at least', 'und': 'and',
  '. Ein Teil mit gleicher': '. A part with the same', 'ersetzt das vorhandene. Die exportierte Gesamtbibliothek ist eine Vorlage mit allen Feldern.': 'replaces the existing one. The exported whole library is a template with all fields.',
  'neu': 'new', 'ersetzt': 'replaced', 'übersprungen (ohne Marke oder Modell)': 'skipped (no brand or model)', 'Übernehmen?': 'Apply?',
};

const KIND = { Rahmen: 'Frames', Motoren: 'Motors', Propeller: 'Props', Akkus: 'Batteries', Regler: 'ESCs', Elektronik: 'Electronics' };
const WHO = { Motor: 'motor', Regler: 'ESC', Akku: 'battery', Motoren: 'motors', Motors: 'motor', Reglers: 'ESC' };
const NEED = { 'Motor Kv': 'motor Kv', 'Motor Io': 'motor Io', 'Motor Rm': 'motor Rm', 'Prop-Durchmesser': 'prop diameter', 'Prop-Steigung': 'prop pitch',
  'Akku-Zellen': 'battery cells', 'Akku-Kapazität': 'battery capacity', 'Akku Ri': 'battery Ri', 'Regler-Widerstand': 'ESC resistance' };
const list = l => l.split(', ').map(x => NEED[x] || x).join(', ');
const N = '([\\d.,–]+)';
const RULES = [
  [/^Quelle: keine/, 'Source: none'], [/^Quelle:/, 'Source:'], [/· eigenes Teil/, '· own part'], [/ \(eigen\)/g, ' (own)'],
  [/\(geschätzt\)$/, '(estimated)'],
  [/^suchen oder auswählen…/, 'search or pick…'], [/\(Bereich z\. B\. ([^)]*?) Zoll/, '(range e.g. $1 in'], [/\(Bereich z\. B\./, '(range e.g.'],
  [new RegExp(`^Strom Vollgas \\(gesamt\\) · max\\. ${N} A \\((\\w+)\\)$`), (_, a, w) => `Full-throttle current (total) · max. ${a} A (${WHO[w] || w})`],
  [new RegExp(`^(\\D+): ${N} g$`), (m, k, g) => (EN[k] || ({ Kleinteile: 'Small parts', Propeller: 'Props', Regler: 'ESCs', 'Elektronik & Nutzlast': 'Electronics & payload' })[k] || k) + `: ${g} g`],
  [new RegExp(`^(Rahmen|Motoren|Propeller|Akkus|Regler|Elektronik)( \\(\\d+\\)$|: )`), (_, k, r) => KIND[k] + r],
  [new RegExp(`^${'(\\d+)'} Motoren je Einheit$`), '$1 motors per unit'],
  [new RegExp(`^Schätzung: ${N} % von ${N} g$`), 'estimate: $1 % of $2 g'],
  [new RegExp(`^gewogen ${N} g − bekannte Teile ${N} g`), 'measured $1 g − known parts $2 g'], [/: Teile sind schwerer als gewogen, Angaben prüfen/, ': parts are heavier than measured, check the values'],
  [new RegExp(`^Antrieb \\(Motoren \\+ Props \\+ Regler\\): ${N} g · Akku: ${N} g \\(${N} %\\) · Jedes Gramm mehr kostet im Schwebeflug ca\\. ${N} W\\.$`),
    'Drive (motors + props + ESCs): $1 g · Battery: $2 g ($3 %) · Every extra gram costs about $4 W in hover.'],
  [/^Stand (.*) · $/, 'As of $1 · '],
  // warnings (the emoji stays in front)
  [/Geschätzt, weil nicht eingetragen: (.*)\.$/, (_, l) => `Estimated because not entered: ${list(l)}.`],
  [/Für die Simulation fehlen noch: (.*)\.$/, (_, l) => `Still missing for the simulation: ${list(l)}.`],
  [/Gewicht fehlt für „(.*)“: bitte eintragen, sonst ist das Abfluggewicht zu niedrig\./, 'Weight missing for "$1": please enter it, otherwise the takeoff weight is too low.'],
  [/Kann nicht schweben: der Antrieb schafft das Abfluggewicht nicht\./, 'Cannot hover: the drive cannot lift the takeoff weight.'],
  [new RegExp(`Schwebegas ${N} %: keine Reserve zum Steuern \\(Ziel < 60 %\\)\\.`), 'Hover throttle $1 %: no reserve for control (target < 60 %).'],
  [new RegExp(`Schwebegas ${N} %: wenig Reserve\\.`), 'Hover throttle $1 %: little reserve.'],
  [new RegExp(`Schub/Gewicht ${N}: für sicheres Fliegen mind\\. 2 empfohlen\\.`), 'Thrust/weight $1: at least 2 recommended for safe flying.'],
  [new RegExp(`Motorstrom bei Vollgas ${N} A > Motor-Maximum ${N} A\\.`), 'Motor current at full throttle $1 A > motor maximum $2 A.'],
  [new RegExp(`Motorleistung bei Vollgas ${N} W > Motor-Maximum ${N} W\\.`), 'Motor power at full throttle $1 W > motor maximum $2 W.'],
  [new RegExp(`Reglerstrom bei Vollgas ${N} A > Dauerstrom des Reglers ${N} A\\.`), 'ESC current at full throttle $1 A > ESC continuous current $2 A.'],
  [new RegExp(`Akkulast ${N} C > Dauer-C-Rate ${N} C\\.`), 'Battery load $1 C > continuous C rate $2 C.'],
  [/Akku (\d+)S liegt über der Freigabe des (\w+) \((.*)\)\./, (_, s, w, c) => `Battery ${s}S is above the ${WHO[w] || w} rating (${c}).`],
  [/Gasbegrenzung empfohlen: max\. (\d+) % \(Grenze: (\w+)\)\./, (_, p, w) => `Throttle limit recommended: max. ${p} % (limit: ${WHO[w] || w}).`],
  [new RegExp(`Motortemperatur bei Dauer-Vollgas ca\\. ${N} °C: nur kurz möglich\\.`), 'Motor temperature at sustained full throttle about $1 °C: only possible briefly.'],
  [/Propeller (.*)" ist größer als der Rahmen erlaubt \((.*)"\)\./, 'Prop $1" is larger than the frame allows ($2").'],
  [new RegExp(`Props berühren sich: Ø ${N} mm > Motorabstand ${N} mm\\.`), 'Props touch: Ø $1 mm > motor spacing $2 mm.'],
];

// German text in, English text out (unchanged in German mode or when nothing matches); surrounding whitespace is kept.
export function tr(s) {
  if (lang !== 'en' || !s) return s;
  const core = s.trim(), k = core.replace(/\s+/g, ' ');
  let o = EN[k];
  if (o == null) { o = k; for (const [re, to] of RULES) o = o.replace(re, to); if (o === k) return s; }
  return s.replace(core, () => o);
}

const SKIP = '#about, #lib-table tbody, script, style';
function fix(n) {
  if (n.nodeType === 3) { if (!n.parentElement?.closest(SKIP)) { const t = tr(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; } return; }
  if (n.nodeType !== 1 || n.closest(SKIP)) return;
  for (const a of ['title', 'placeholder']) { const v = n.getAttribute(a); if (v) { const t = tr(v); if (t !== v) n.setAttribute(a, t); } }
  for (const c of n.childNodes) fix(c);
}

// Adds the DE/EN switch to the header; in English mode translates the page now and everything rendered later.
export function initI18n() {
  document.documentElement.lang = lang;
  const b = Object.assign(document.createElement('button'), { className: 'lang', textContent: lang === 'en' ? 'Deutsch' : 'English', title: lang === 'en' ? 'Auf Deutsch umschalten' : 'Switch to English' });
  b.onclick = () => { store?.setItem(LS_LANG, lang === 'en' ? 'de' : 'en'); location.reload(); };
  document.querySelector('nav').append(b);
  if (lang !== 'en') return;
  fix(document.body);
  new MutationObserver(rs => { for (const r of rs) r.type === 'childList' ? r.addedNodes.forEach(fix) : fix(r.target); })
    .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder'] });
}
