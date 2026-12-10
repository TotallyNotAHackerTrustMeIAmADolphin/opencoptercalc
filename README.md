# OpenCopterCalc

Multicopter-Konfigurator und -Simulator im Browser: Teile aus einer offenen Bibliothek wählen und Schwebeflug, Vollgas, Flugzeit, Temperaturen, Schubkurve und Flugleistungen berechnen. Dazu eine **nachvollziehbare Gewichtsaufschlüsselung**: Jedes Gramm ist einem Teil zugeordnet, Schätzungen sind als solche markiert.

**Live:** https://totallynotahackertrustmeiamadolphin.github.io/opencoptercalc/

## Funktionen

- Konfigurator für Rahmen, Motor, Propeller, Akku, Regler und Elektronik, mit Suche in der Bibliothek. Jeder Wert ist überschreibbar.
- Ergebnisse: Schwebe- und Vollgas-Arbeitspunkt, Wirkungsgrad-Optimum, Motortemperatur, Flugzeit (Vollgas, gemischt, Schweben, Entladesimulation), Schub/Gewicht, max. Neigung, Geschwindigkeit, Steigrate, Zuladung, Reiseflug-Leistungskurve mit bester Ausdauer- und Reichweiten-Geschwindigkeit.
- Warnungen, z. B. bei überlasteten Motoren, Reglern oder Akkus, zu wenig Reserve oder zu großen Props für den Rahmen.
- Gewicht als gestapelter Balken plus Tabelle mit Anteilen. Kabel und Kleinteile stehen als eigene Zeile drin, statt versteckt.
- Eigene Teile (lokal im Browser, bearbeitbar), Vorschlag ans Repo per Issue (ein Link zum Datenblatt reicht).
- Eigene Bibliothek als JSON hochladen (`{ "frames": [...], "motors": [...], … }`). Sie ergänzt die eingebauten Teile, ein Teil mit gleicher `id` wird ersetzt. Wahlweise blendet ein Schalter die eingebauten Teile aus. Export der eigenen Teile oder der ganzen Bibliothek als Vorlage.
- Konfiguration als JSON exportieren und wieder importieren.
- Konfigurationen speichern und per Link teilen. Der Link enthält alle Werte, liefert also auch nach Änderungen an der Datenbank dieselben Zahlen.
- Druckansicht (auch als PDF) mit Link und Datum, Export aller Eingaben und Ergebnisse als JSON.
- Jede Auswahl hat auch „eigener Wert“, z. B. Rotorzahl, Bauform-Faktor, Kühlung oder Ladezustand.
- Tab „Rechenmodell“: alle Formeln und Konstanten offen erklärt.

Läuft komplett statisch, ohne Build-Schritt und ohne Server. Lokal starten mit z. B. `npx serve .` oder `python -m http.server`. Ein Server ist nötig, weil die Teile per `fetch` geladen werden.

## MCP-Server (für Claude & andere KI-Assistenten)

Dieselbe Teile-Bibliothek und dasselbe Rechenmodell gibt es als [MCP](https://modelcontextprotocol.io)-Server. Damit kann ein Assistent Teile suchen und Antriebe durchrechnen („Finde mir einen 7"-Long-Range-Antrieb mit > 20 min Flugzeit“).

| Tool | Zweck |
|---|---|
| `search_parts` | Bibliothek durchsuchen: Text plus numerische Min-/Max-Filter (z. B. `kv`, `cells_s`, `weight_g`) |
| `get_part` | Datenblattwerte und Quelle eines Teils, dazu die Werte, die das Modell schätzt |
| `simulate_build` | ganze Konfiguration rechnen: Gewicht je Posten, Flugzeiten, Schub/Gewicht, Ströme, Temperaturen, Warnungen |

Einrichtung, z. B. in Claude Code:

```
git clone https://github.com/TotallyNotAHackerTrustMeIAmADolphin/opencoptercalc
cd opencoptercalc && npm install
claude mcp add opencoptercalc -- node /pfad/zu/opencoptercalc/mcp/stdio.mjs
```

Für Claude Desktop und andere Clients in der MCP-Konfiguration eintragen: `"opencoptercalc": { "command": "node", "args": ["/pfad/zu/opencoptercalc/mcp/stdio.mjs"] }`. Eigene Teile (Export aus der Web-App) lädt der Server über die Umgebungsvariable `OCC_CUSTOM_PARTS=/pfad/teile.json`.

## Genauigkeit gegenüber Referenzrechner

Das Rechenmodell wurde an Ergebnissen von Referenzrechner kalibriert: gleiche Konfiguration, beide Rechner, Ergebnisse vergleichen. Es enthält keinen Code und keine Daten von Referenzrechner, nur beobachtete Ausgaben als Testfälle (`tests/reference-cases.json`).

Abweichung in % (Temperatur in K), Stand der Testfälle:

| Fall | Schwebe-U/min | Schwebestrom | Vollgas-Strom | Vollgas-U/min | Flugzeit | Schub/Gewicht | Motortemp. (K) |
|---|---:|---:|---:|---:|---:|---:|---:|
| A 450quad Air2216 10x4.5 | +0.0 | -0.2 | -0.1 | +0.0 | +0.1 | -1.2 | +0.4 |
| B 5inch F40ProII2600 5x4.3x3 | +0.0 | +4.1 | -0.2 | +0.1 | +2.7 | -5.8 | -3.8 |
| C 550quad MN3510-700 12x4 | -0.0 | +0.0 | -0.3 | +0.0 | -1.0 | +1.7 | -4.0 |
| D hexa MN4010-580 13x4.4 6S | -0.0 | -0.0 | -1.9 | +0.4 | +0.7 | +2.3 | -20.1 |
| E hexa Air2216 9x4.5 4S | +0.0 | -0.1 | -0.4 | +0.1 | +0.2 | +1.7 | -0.4 |
| F heavy U5-400 15x5 6S | -0.0 | -0.1 | -0.1 | +0.0 | +0.1 | +4.8 | -8.7 |

Bewusste Unterschiede:
- **Gewicht:** Referenzrechner rechnet pro Rotor ein verstecktes Zusatzgewicht ein (in unseren Fällen 11–92 g). Hier steht stattdessen jedes Teil einzeln da, plus eine sichtbare Zeile „Kabel, Stecker, Schrauben“ (Standard 5 %, einstellbar).
- **Verluste:** Motor- und Reglerverluste sind an 210 Prüfstandsläufe einer Prüfstandsdatenbank angepasst und liegen rund 1,6-mal über Referenzrechner (Widerstand ×1,9, Leerlaufstrom ×2, kleiner Vollgas-Abschlag). Drehzahl und Schub bei Vollgas liegen deshalb unter Referenzrechner, der Strom im Schwebeflug darüber. Der Referenzrechner-Abgleich rechnet mit Referenzrechners Verlustmodell (`REF_K` in `tests/compare.mjs`).
- **„Gemischte“ Flugzeit:** eigene, offen dokumentierte Definition, siehe Tab „Rechenmodell“.
- **Über Referenzrechner hinaus, aus der Literatur:**
  - Reiseflug-Leistungskurve nach Glauert-Strahltheorie mit Profilleistung. Sie liefert die beste Ausdauer- und Reichweiten-Geschwindigkeit.
  - Akku-Entladesimulation mit Leerlaufspannung und Innenwiderstand über dem Ladezustand.
  - Koax-Verlust von 22 %.
  - Eigener Innenwiderstand für Li-Ion.

  Herleitung, Formeln und Quellen stehen in [docs/rechenmodell-research.md](docs/rechenmodell-research.md).

Tests: `npm test`. Er prüft die Referenzfälle mit Toleranzen sowie Schema und Plausibilität der Teile-Daten.

Abgleich mit Prüfstandsdaten der Hersteller: `node tests/thrust-validate.mjs` vergleicht das Modell mit den Messreihen in `tests/thrust-tests.json` (150 Zeilen, vor allem T-Motor, Hobbywing und KDE). Stand: mittlere Abweichung Schub 14 %, Drehzahl 7 %, Strom 15 %. Die gemessenen Drehzahlen liegen bei Vollgas nur bei 75–90 % dessen, was Gas × Spannung × Kv erwarten lässt. Den größten Teil davon erklären Kupfer- und Leerlaufverluste, die real deutlich größer sind als die Datenblattwerte (Fit an der Prüfstandsdatenbank, siehe `docs/rechenmodell-research.md`).

## Teile beitragen

Siehe [CONTRIBUTING.md](CONTRIBUTING.md). Kurz: Jeder Wert braucht eine Quelle, nichts wird geraten.

## Lizenz

MIT. Teile-Daten stammen aus den verlinkten Hersteller- und Händlerangaben.
