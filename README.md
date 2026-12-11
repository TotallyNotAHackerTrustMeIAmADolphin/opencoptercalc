# OpenCopterCalc

Multicopter-Konfigurator und -Simulator im Browser: Teile aus einer offenen Bibliothek wählen und Schwebeflug, Vollgas, Flugzeit, Temperaturen, Schubkurve und Flugleistungen berechnen. Dazu eine **nachvollziehbare Gewichtsaufschlüsselung**: Jedes Gramm ist einem Teil zugeordnet, Schätzungen sind als solche markiert.

**Live:** https://totallynotahackertrustmeiamadolphin.github.io/opencoptercalc/

> **Fehlt dein Motor, Prop oder Akku?** Die Bibliothek wächst nur durch Beiträge. Teil in der App unter „Teile-Bibliothek“ anlegen und auf „Als GitHub-Issue vorschlagen“ klicken. Ein Link zum Datenblatt reicht, den Rest übernehmen wir. Jedes Teil hilft allen, die ähnlich bauen. Details: [Teile beitragen](#teile-beitragen).

## Funktionen

- Konfigurator für Rahmen, Motor, Propeller, Akku, Regler und Elektronik, mit Suche in der Bibliothek. Jeder Wert ist überschreibbar, geänderte Werte sind gelb markiert.
- Flach oder koaxial (zwei Motoren je Arm), beliebige Rotorzahl, Getriebe, Bauform, Flugplatzhöhe und Temperatur.
- Akku über die Energiedichte: Das Feld „Energiedichte [Wh/kg]“ zeigt Kapazität × Spannung / Gewicht. Ein eingetragener Wert setzt das Packgewicht, praktisch für Akkus, die es so noch nicht gibt.
- Gewogenes Abfluggewicht: Was die Waage mehr zeigt als die bekannten Teile, wird eine eigene Zeile „Rest der Messung“. Ankreuzen, was beim Wiegen dran war.
- Ergebnisse: Schwebe- und Vollgas-Arbeitspunkt, Wirkungsgrad-Optimum, Motortemperatur, Flugzeit (Vollgas, gemischt, Schweben, Entladesimulation), Schub/Gewicht, max. Neigung, Geschwindigkeit, Steigrate, Zuladung, Reiseflug-Leistungskurve mit bester Ausdauer- und Reichweiten-Geschwindigkeit.
- Warnungen, z. B. bei überlasteten Motoren, Reglern oder Akkus, zu wenig Reserve oder zu großen Props für den Rahmen.
- Gewicht als gestapelter Balken plus Tabelle mit Anteilen. Kabel und Kleinteile stehen als eigene Zeile drin, statt versteckt.
- Eigene Teile (lokal im Browser, bearbeitbar), Vorschlag ans Repo per Issue (ein Link zum Datenblatt reicht). In Chrome und Edge lassen sie sich mit einer JSON-Datei verbinden, die auch der MCP-Server pflegt.
- Eigene Bibliothek als JSON hochladen (`{ "frames": [...], "motors": [...], … }`). Sie ergänzt die eingebauten Teile, ein Teil mit gleicher `id` wird ersetzt. Wahlweise blendet ein Schalter die eingebauten Teile aus. Export der eigenen Teile oder der ganzen Bibliothek als Vorlage.
- Konfiguration als JSON exportieren und wieder importieren.
- Konfigurationen speichern und per Link teilen. Der Link enthält alle Werte, liefert also auch nach Änderungen an der Datenbank dieselben Zahlen.
- Druckansicht (auch als PDF) mit Link und Datum, Export aller Eingaben und Ergebnisse als JSON.
- Jede Auswahl hat auch „eigener Wert“, z. B. Rotorzahl, Bauform-Faktor, Kühlung oder Ladezustand.
- Tab „Rechenmodell“: alle Formeln und Konstanten offen erklärt.

Läuft komplett statisch, ohne Build-Schritt und ohne Server. Lokal starten mit z. B. `npx serve .` oder `python -m http.server`. Ein Server ist nötig, weil die Teile per `fetch` geladen werden.

## MCP-Server (für Claude & andere KI-Assistenten)

Dieselbe Teile-Bibliothek und dasselbe Rechenmodell gibt es als [MCP](https://modelcontextprotocol.io)-Server. Damit sucht ein Assistent Teile, rechnet Antriebe durch und gibt dir einen Link, der die Konfiguration in der Web-App öffnet. Gleiche Eingaben liefern in Server und App dieselben Zahlen.

### Einrichten

Voraussetzung: [Node.js](https://nodejs.org) ab Version 20 und git.

```
git clone https://github.com/TotallyNotAHackerTrustMeIAmADolphin/opencoptercalc
cd opencoptercalc
npm install
```

**Claude Code:**

```
claude mcp add opencoptercalc -- node /pfad/zu/opencoptercalc/mcp/stdio.mjs
```

**Claude Desktop und andere Clients:** in die MCP-Konfiguration eintragen (bei Claude Desktop: Einstellungen → Entwickler → Konfiguration bearbeiten), danach den Client neu starten:

```json
{
  "mcpServers": {
    "opencoptercalc": { "command": "node", "args": ["/pfad/zu/opencoptercalc/mcp/stdio.mjs"] }
  }
}
```

Unter Windows den Pfad mit `/` oder doppeltem `\\` schreiben, z. B. `C:/Users/du/opencoptercalc/mcp/stdio.mjs`.

**Eigene Bibliothek:** Der Server pflegt eigene Teile in einer JSON-Datei, Standard ist `~/.opencoptercalc/eigene-teile.json`. Das Format ist dasselbe wie beim Export der Web-App. Eine andere Datei, z. B. einen Export aus der App, stellst du mit der Umgebungsvariable `OCC_CUSTOM_PARTS=/pfad/teile.json` ein (bei Claude Desktop als `"env": { "OCC_CUSTOM_PARTS": "…" }` neben `args`).

Nach `git pull` hat der Server die neuen Teile beim nächsten Start.

### Benutzen

Einfach in normaler Sprache fragen. Der Assistent wählt die Tools selbst, zum Beispiel:

- „Finde mir einen 7"-Long-Range-Antrieb mit über 20 min Flugzeit und gib mir den Link.“
- „Rechne meinen Quad mit T-Motor F60 Pro V, 5x4.3x3 und 6S 1300 mAh durch. Gewogen wiegt er 680 g.“
- „Koax-Hexa für 200 kg Nutzlast, Akku mit 400 Wh/kg. Wie lange fliegt er?“
- „Welche Motoren mit 900–1100 KV und unter 60 g gibt es?“
- „Leg mir den Motor aus diesem Datenblatt als eigenes Teil an: …“

| Tool | Zweck |
|---|---|
| `search_parts` | Bibliothek durchsuchen: Suchwörter (alle müssen vorkommen) plus Min-/Max-Filter je Feld, z. B. `{"kind":"motors","query":"t-motor","min":{"kv":1700},"max":{"weight_g":35}}` |
| `get_part` | alle Datenblattwerte und die Quelle eines Teils, dazu die Werte, die das Modell schätzt |
| `simulate_build` | ganze Konfiguration rechnen: Gewicht je Posten, Flugzeiten, Schub/Gewicht, Ströme, Temperaturen, Warnungen und `app_link` |
| `save_part` | eigenes Teil anlegen oder ersetzen (gleiche `id`). Pflicht sind `brand` und `model`, die übrigen Felder heißen wie bei `get_part`. Ohne `id` entsteht sie aus Marke und Modell. |
| `delete_part` | eigenes Teil löschen. Eingebaute Teile bleiben. |
| `list_own_parts` | alle eigenen Teile und der Pfad der Datei |

Eigene Teile stehen sofort in `search_parts` (markiert mit `own: true`) und in `simulate_build` zur Verfügung. Ein eigenes Teil mit der `id` eines eingebauten Teils ersetzt dieses. **App und Server auf einer Datei (Chrome/Edge):** Im Tab „Teile-Bibliothek“ unter „Bibliotheksdatei“ auf „Datei verbinden…“ klicken und `eigene-teile.json` wählen. Die gibt es nach dem ersten `save_part`, oder du legst sie mit „Eigene Teile exportieren“ an. Beim Verbinden werden die Teile aus Browser und Datei zusammengeführt, bei gleicher `id` gewinnt die Datei. Danach liest die App die Datei bei jedem Start und schreibt jede Änderung hinein. Wenn der Server die Datei ändert, lädt der Tab beim Zurückwechseln neu, die Konfiguration bleibt in der URL erhalten. Nach einem Neustart des Browsers fragt Chrome eventuell einmal nach dem Zugriff. Der Ordner `.opencoptercalc` ist unter macOS und Linux versteckt: im Dateidialog mit Cmd+Shift+. bzw. Strg+H einblenden. In Firefox und Safari geht das nicht, dort lädst du die Datei mit „Bibliothek importieren…“. Ein `app_link` funktioniert auch ohne Import: Er enthält bei eigenen Teilen alle Werte statt der `id`. Wenn ein Teil in die gemeinsame Bibliothek gehört, siehe [CONTRIBUTING.md](CONTRIBUTING.md).

Wichtige Felder von `simulate_build`:

| Feld | Bedeutung |
|---|---|
| `frame`, `motor`, `prop`, `battery`, `esc` | je `{ "id": "…", "overrides": { … } }`. Die `id` kommt aus `search_parts`. `overrides` ersetzen Datenblattwerte oder ersetzen das Teil ganz, z. B. `{"cells_s":18,"capacity_mAh":200000}` |
| `battery.overrides.wh_per_kg` | Packgewicht aus Kapazität × Spannung / Energiedichte berechnen |
| `rotors` | Anzahl **Motoren** insgesamt. Ein Koax-Hexa hat 12. |
| `coax` | zwei Motoren je Arm übereinander |
| `extras` | Elektronik (`id` aus `search_parts` mit `kind: "electronics"`) oder freie Nutzlast `{ "name": "Nutzlast", "weight_g": 500 }` |
| `measured_weight_g`, `measured_groups` | gewogenes Abfluggewicht und was beim Wiegen dran war (Standard: alles) |
| `misc_pct` / `misc_fixed_g` | Kabel, Stecker, Schrauben: % der Teile (Standard 5) oder fester Wert |
| `env` | Höhe, Temperatur, Luftdruck. Standard wie in der App: 500 m, 25 °C, 1013 hPa |
| `title` | Titel für den Link |

In der Antwort stehen `summary` (Flugzeiten, Schub/Gewicht, Schwebegas, Ströme …), `weight` (jedes Gramm mit Posten), `motor` (Schweben, Vollgas, bester Wirkungsgrad), `battery` (Energie, Wh/kg, Spannung unter Last), `warnings` und `estimated_fields`. `estimated_fields` sind die Werte, die nicht im Datenblatt stehen und geschätzt wurden. Vor allem Vollgaswerte sind dann unsicher. `app_link` öffnet dieselbe Konfiguration in der Web-App. Teile, die erst lokal eingetragen und noch nicht auf `main` veröffentlicht sind, kennt die Web-App noch nicht.

Direkt aus JavaScript geht es auch ohne MCP-Client:

```js
import { searchParts, simulateBuild } from './mcp/server.mjs';
const r = simulateBuild({ rotors: 4, motor: { id: '…' }, prop: { id: '…' }, battery: { id: '…' }, esc: { id: '…' } });
console.log(r.summary, r.app_link);
```

## Genauigkeit

Verglichen mit 128 Prüfstandspunkten aus Herstellermessungen (`node tests/thrust-validate.mjs`, Stand Dezember 2026):

- Schub und Strom liegen typisch 12 % daneben (Median), Drehzahl 7 %. Bei Vollgas etwas besser (ca. 10 %), bei Teillast etwas schlechter (ca. 13 %).
- Nur rund 60 % der Punkte liegen innerhalb ±15 %. Die großen Ausreißer (20 bis 80 %) sind fast alle Großmotoren mit 29- bis 36-Zoll-Props.
- Für die Flugzeit gibt es noch keine echten Flugmessungen im Repo. Die Literatur erwartet etwa ±10 %, für die Reichweite ±20 bis 30 %.

Was das Modell ausmacht:
- **Gewicht:** Jedes Teil steht einzeln da, ohne versteckte Zuschläge pro Rotor, plus eine sichtbare Zeile „Kabel, Stecker, Schrauben“ (Standard 5 %, einstellbar).
- **Verluste:** Motor- und Reglerverluste sind an 210 Prüfstandsläufe angepasst (Widerstand ×1,9 und Leerlaufstrom ×2 gegenüber dem Datenblatt, kleiner Vollgas-Abschlag).
- **„Gemischte“ Flugzeit:** eigene, offen dokumentierte Definition, siehe Tab „Rechenmodell“.
- **Aus der Literatur:**
  - Reiseflug-Leistungskurve nach Glauert-Strahltheorie mit Profilleistung. Sie liefert die beste Ausdauer- und Reichweiten-Geschwindigkeit.
  - Akku-Entladesimulation mit Leerlaufspannung und Innenwiderstand über dem Ladezustand.
  - Koax-Verlust von 22 %.
  - Eigener Innenwiderstand für Li-Ion.

  Herleitung, Formeln und Quellen stehen in [docs/rechenmodell-research.md](docs/rechenmodell-research.md).

Tests: `npm test`. Er prüft Teilmodelle des Rechenmodells auf Plausibilität sowie Schema und Plausibilität der Teile-Daten.

Abgleich mit Prüfstandsdaten der Hersteller: `node tests/thrust-validate.mjs` vergleicht das Modell mit den Messreihen in `tests/thrust-tests.json` (150 Zeilen, vor allem T-Motor, Hobbywing und KDE). Stand: mittlere Abweichung Schub 14 %, Drehzahl 7 %, Strom 15 %. Die gemessenen Drehzahlen liegen bei Vollgas nur bei 75–90 % dessen, was Gas × Spannung × Kv erwarten lässt. Den größten Teil davon erklären Kupfer- und Leerlaufverluste, die real deutlich größer sind als die Datenblattwerte (Fit an Prüfstandsläufen, siehe `docs/rechenmodell-research.md`).

## Teile beitragen

Jedes Teil, das du einreichst, macht die Rechnung für alle besser. Besonders gesucht sind Großmotoren, Props über 20 Zoll und Li-Ion-Packs, dazu Prüfstandsmessungen für `tests/thrust-tests.json`.

So geht's:

1. **Ohne Git:** In der App ein eigenes Teil anlegen und „Als GitHub-Issue vorschlagen“ klicken. Dafür brauchst du ein (kostenloses) GitHub-Konto.
2. **Per Pull Request:** Eintrag in `data/*.json` ergänzen und `npm test` laufen lassen.

Wichtig: Jeder Wert braucht eine Quelle, nichts wird geraten. Alles Weitere steht in [CONTRIBUTING.md](CONTRIBUTING.md).

## Lizenz

MIT. Teile-Daten stammen aus den verlinkten Hersteller- und Händlerangaben.
