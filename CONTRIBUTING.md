# Contributing parts

The parts library is stored as JSON in `data/` (one file per part type). Every entry needs:

- `id`: unique, only `a-z 0-9 . _ -` (e.g. `t-motor-mn3510-700`)
- `brand`, `model`
- `source`: link to the manufacturer or retailer page where the values are listed. **No estimated values**: whatever isn't published is left out. The app estimates missing values itself and marks them as "estimated".
- the required fields for the type:

| File | Required | Optional |
|---|---|---|
| motors.json | `kv`, `weight_g` | `io_A`, `io_V`, `rm_ohm`, `maxCurrent_A`, `maxPower_W`, `poles`, `stator` |
| props.json | `diameter_in`, `pitch_in`, `blades` | `weight_g`, `material`, `family` (`fpv`/`multirotor`), `pConst`, `tConst` |
| batteries.json | `cells_s`, `capacity_mAh` (whole pack), `weight_g` | `cells_p`, `chemistry`, `c_cont`, `c_burst`, `cellVoltage_nom`, `ri_cell_ohm`, `connector`, `droneCAN` (true = pack reports to the flight controller via DroneCAN, false = no, omitted = unknown) |
| escs.json | `contCurrent_A`, `weight_g` | `motorsPerUnit`, `burstCurrent_A`, `cells`, `ri_ohm`, `integrated` (true = ESC built into the power unit, its weight is included in the motor entry, then `weight_g: 0`) |
| frames.json | `wheelbase_mm`, `weight_g` | `arms`, `maxProp_in`, `type` |
| electronics.json | `weight_g` | `category`, `power_W`, `current_A`, `voltage` |

## Ways to contribute

1. **Without Git:** in the app under "Parts library", add your own part. It is stored locally in the browser and can be submitted via "Suggest as GitHub issue".
2. **Just links:** many parts at once? Open a "Parts list (links only)" issue and paste the product pages, one link per line. The entries are created from them.
3. **Pull request:** add the entry to the matching JSON file and run `npm test`. The test checks schema, duplicate IDs, sources and plausibility (e.g. the energy density of batteries).

## Calculation model

Changes to `js/physics.js` must pass `npm test`. `node tests/thrust-validate.mjs` shows how far the model deviates from the manufacturers' test-stand measurements.

## Adding a language

All interface text lives in one catalog per language in `locales/`: `locales/en.js` is the source and the fallback, `locales/de.js` the German translation. Each catalog is a plain ES module exporting an object of dotted keys (`'res.takeoffWeight': 'Takeoff weight'`). Placeholders are written `{name}`; a value `{ one: '…', other: '…' }` is a plural form chosen by `{count}`. Long values (help texts, the Model tab in `about.html`) may contain HTML.

1. Copy `locales/en.js` to `locales/<code>.js` (e.g. `fr.js`) and translate the values. Keep every key and every `{placeholder}`.
2. Add the language to `LOCALES` in `js/i18n.js` (`fr: 'Français'`) and its number format to `INTL` (`fr: 'fr-FR'`).
3. Add `"./locales/<code>.js": "./locales/<code>.js?v=dev"` to the import map in `index.html`.
4. Run `npm test`: it checks that the new catalog has exactly the English keys and the same placeholders. A key missing at run time falls back to English and logs a console warning.

New interface text goes into `locales/en.js` (and every other catalog) and is shown with `t('key')` in JavaScript or a `data-i18n`, `data-i18n-html`, `data-i18n-title` or `data-i18n-placeholder` attribute in `index.html`. Don't put user-facing strings directly into the code.
