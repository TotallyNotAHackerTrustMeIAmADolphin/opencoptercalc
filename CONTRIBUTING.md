# Teile beitragen

Die Teile-Bibliothek liegt als JSON in `data/` (eine Datei pro Teile-Art). Jeder Eintrag braucht:

- `id`: eindeutig, nur `a-z 0-9 . _ -` (z. B. `t-motor-mn3510-700`)
- `brand`, `model`
- `source`: Link auf die Hersteller- oder Händlerseite, auf der die Werte stehen. **Keine geschätzten Werte**: Was nicht veröffentlicht ist, wird weggelassen. Die App schätzt fehlende Werte selbst und markiert sie als „geschätzt“.
- die Pflichtfelder der Art:

| Datei | Pflicht | Optional |
|---|---|---|
| motors.json | `kv`, `weight_g` | `io_A`, `io_V`, `rm_ohm`, `maxCurrent_A`, `maxPower_W`, `poles`, `stator` |
| props.json | `diameter_in`, `pitch_in`, `blades` | `weight_g`, `material`, `family` (`fpv`/`multirotor`), `pConst`, `tConst` |
| batteries.json | `cells_s`, `capacity_mAh` (ganzes Pack), `weight_g` | `cells_p`, `chemistry`, `c_cont`, `c_burst`, `cellVoltage_nom`, `ri_cell_ohm`, `connector`, `droneCAN` (true = Pack meldet sich per DroneCAN beim Flugcontroller, false = nein, weglassen = unbekannt) |
| escs.json | `contCurrent_A`, `weight_g` | `motorsPerUnit`, `burstCurrent_A`, `cells`, `ri_ohm`, `integrated` (true = Regler im Antrieb verbaut, Gewicht steckt im Motor-Eintrag, dann `weight_g: 0`) |
| frames.json | `wheelbase_mm`, `weight_g` | `arms`, `maxProp_in`, `type` |
| electronics.json | `weight_g` | `category`, `power_W`, `current_A`, `voltage` |

## Wege

1. **Ohne Git:** In der App unter „Teile-Bibliothek“ ein eigenes Teil anlegen. Es wird lokal im Browser gespeichert und kann per „Als Issue vorschlagen“ eingereicht werden.
2. **Nur Links:** Viele Teile auf einmal? Ein Issue „Teile-Liste (nur Links)“ öffnen und die Produktseiten einfügen, ein Link pro Zeile. Die Einträge werden daraus erstellt.
3. **Pull Request:** Eintrag in die passende JSON-Datei einfügen und `npm test` laufen lassen. Der Test prüft Schema, doppelte IDs, Quellen und Plausibilität (z. B. die Energiedichte von Akkus).

## Rechenmodell

Änderungen an `js/physics.js` müssen `npm test` bestehen. `node tests/thrust-validate.mjs` zeigt, wie weit das Modell von den Prüfstandsmessungen der Hersteller abweicht.
