# OpenCopterCalc

Multicopter configurator and simulator in the browser: pick parts from an open library and calculate hover, full throttle, flight time, temperatures, thrust curve and flight performance. On top of that, a **traceable weight breakdown**: every gram is assigned to a part, and estimates are marked as such.

**Live:** https://totallynotahackertrustmeiamadolphin.github.io/opencoptercalc/

> **Missing your motor, prop or battery?** The library only grows through contributions. Add the part in the app under "Parts library" and click "Suggest as GitHub issue". A link to the datasheet is enough, we take care of the rest. Every part helps everyone building something similar. Details: [Contributing parts](#contributing-parts).

The interface is in English; German is available via the language picker. More languages can be added, see [CONTRIBUTING.md](CONTRIBUTING.md#adding-a-language).

## Features

- Configurator for frame, motor, propeller, battery, ESC and electronics, with library search. Every value can be overridden; changed values are highlighted in yellow.
- Flat or coaxial (two motors per arm), any number of rotors, gearing, frame style, field elevation and temperature.
- Battery via energy density: the field "Energy density [Wh/kg]" shows capacity × voltage / weight. Entering a value sets the pack weight, handy for batteries that don't exist yet.
- Weighed takeoff weight: whatever the scale shows beyond the known parts becomes its own "Measured rest" line. Tick what was attached when weighing.
- Results: hover and full-throttle operating points, efficiency optimum, motor temperature, flight time (full throttle, mixed, hover, discharge simulation), thrust/weight, max tilt, speed, climb rate, payload, cruise power curve with best-endurance and best-range speeds.
- Warnings, e.g. for overloaded motors, ESCs or batteries, too little reserve, or props too large for the frame.
- Weight as a stacked bar plus a table with shares. Wires and small parts get their own line instead of being hidden.
- Your own parts (stored locally in the browser, editable), suggested to the repo via an issue (a link to the datasheet is enough). In Chrome and Edge they can be linked to a JSON file that the MCP server also maintains.
- Upload your own library as JSON (`{ "frames": [...], "motors": [...], … }`). It extends the built-in parts; a part with the same `id` is replaced. Optionally, a switch hides the built-in parts. Export your own parts or the whole library as a template.
- Export a configuration as JSON and import it again.
- Save configurations and share them via link. The link contains all values, so it gives the same numbers even after the database changes.
- Print view (also as PDF) with link and date; export of all inputs and results as JSON.
- Every selection also offers "custom value…", e.g. rotor count, frame-style factor, cooling or state of charge.
- "Model" tab: all formulas and constants explained openly.

Runs fully static, with no build step and no server. Start locally with e.g. `npx serve .` or `python -m http.server`. A server is needed because the parts are loaded via `fetch`.

## MCP server (for Claude & other AI assistants)

The same parts library and calculation model are available as an [MCP](https://modelcontextprotocol.io) server. With it, an assistant searches parts, runs the numbers on power systems and gives you a link that opens the configuration in the web app. The same inputs give the same numbers in server and app.

### Setup

Requirements: [Node.js](https://nodejs.org) version 20 or later, and git.

```
git clone https://github.com/TotallyNotAHackerTrustMeIAmADolphin/opencoptercalc
cd opencoptercalc
npm install
```

**Claude Code:**

```
claude mcp add opencoptercalc -- node /path/to/opencoptercalc/mcp/stdio.mjs
```

**Claude Desktop and other clients:** add it to the MCP configuration (in Claude Desktop: Settings → Developer → Edit Config), then restart the client:

```json
{
  "mcpServers": {
    "opencoptercalc": { "command": "node", "args": ["/path/to/opencoptercalc/mcp/stdio.mjs"] }
  }
}
```

On Windows, write the path with `/` or doubled `\\`, e.g. `C:/Users/you/opencoptercalc/mcp/stdio.mjs`.

**Your own library:** the server keeps your own parts in a JSON file, by default `~/.opencoptercalc/eigene-teile.json`. The format is the same as the web app's export. To use a different file, e.g. an export from the app, set the environment variable `OCC_CUSTOM_PARTS=/path/parts.json` (in Claude Desktop as `"env": { "OCC_CUSTOM_PARTS": "…" }` next to `args`).

After `git pull`, the server picks up the new parts on its next start.

### Usage

Just ask in plain language. The assistant picks the tools itself, for example:

- "Find me a 7" long-range power system with more than 20 min flight time and give me the link."
- "Run the numbers on my quad with a T-Motor F60 Pro V, 5x4.3x3 and 6S 1300 mAh. It weighs 680 g on the scale."
- "Coax hexa for 200 kg payload, battery at 400 Wh/kg. How long does it fly?"
- "Which motors with 900–1100 KV and under 60 g are there?"
- "Create the motor from this datasheet as my own part: …"

| Tool | Purpose |
|---|---|
| `search_parts` | Search the library: search terms (all must match) plus min/max filters per field, e.g. `{"kind":"motors","query":"t-motor","min":{"kv":1700},"max":{"weight_g":35}}` |
| `get_part` | all datasheet values and the source of a part, plus the values the model estimates |
| `simulate_build` | calculate a whole configuration: weight per item, flight times, thrust/weight, currents, temperatures, warnings and `app_link` |
| `save_part` | create or replace your own part (same `id`). `brand` and `model` are required; the other fields are named as in `get_part`. Without an `id`, one is derived from brand and model. |
| `delete_part` | delete your own part. Built-in parts stay. |
| `list_own_parts` | all your own parts and the path of the file |

Your own parts are immediately available in `search_parts` (marked with `own: true`) and in `simulate_build`. Your own part with the `id` of a built-in part replaces it. **App and server on one file (Chrome/Edge):** in the "Parts library" tab under "Library file", click "Connect file…" and choose `eigene-teile.json`. It exists after the first `save_part`, or you can create it with "Export own parts". When connecting, the parts from browser and file are merged; on equal `id` the file wins. From then on, the app reads the file on every start and writes every change into it. When the server changes the file, the tab reloads when you switch back to it; the configuration is kept in the URL. After a browser restart, Chrome may ask once for access. The `.opencoptercalc` folder is hidden on macOS and Linux: show it in the file dialog with Cmd+Shift+. or Ctrl+H respectively. This doesn't work in Firefox and Safari; there you load the file with "Import library…". An `app_link` also works without importing: for your own parts it contains all values instead of the `id`. If a part belongs in the shared library, see [CONTRIBUTING.md](CONTRIBUTING.md).

Important fields of `simulate_build`:

| Field | Meaning |
|---|---|
| `frame`, `motor`, `prop`, `battery`, `esc` | each `{ "id": "…", "overrides": { … } }`. The `id` comes from `search_parts`. `overrides` replace datasheet values or replace the part entirely, e.g. `{"cells_s":18,"capacity_mAh":200000}` |
| `battery.overrides.wh_per_kg` | calculate pack weight from capacity × voltage / energy density |
| `rotors` | total number of **motors**. A coax hexa has 12. |
| `coax` | two motors per arm, stacked |
| `extras` | electronics (`id` from `search_parts` with `kind: "electronics"`) or free payload `{ "name": "Payload", "weight_g": 500 }` |
| `measured_weight_g`, `measured_groups` | weighed takeoff weight and what was attached when weighing (default: everything) |
| `misc_pct` / `misc_fixed_g` | wires, connectors, screws: % of parts (default 5) or a fixed value |
| `env` | elevation, temperature, air pressure. Defaults as in the app: 500 m, 25 °C, 1013 hPa |
| `title` | title for the link |

The response contains `summary` (flight times, thrust/weight, hover throttle, currents …), `weight` (every gram with its item), `motor` (hover, full throttle, best efficiency), `battery` (energy, Wh/kg, voltage under load), `warnings` and `estimated_fields`. `estimated_fields` are the values that are not in the datasheet and were estimated. Full-throttle values in particular are then uncertain. `app_link` opens the same configuration in the web app. Parts that were only entered locally and are not yet published on `main` are not known to the web app yet.

It also works directly from JavaScript without an MCP client:

```js
import { searchParts, simulateBuild } from './mcp/server.mjs';
const r = simulateBuild({ rotors: 4, motor: { id: '…' }, prop: { id: '…' }, battery: { id: '…' }, esc: { id: '…' } });
console.log(r.summary, r.app_link);
```

## Accuracy

Compared against 128 test-stand points from manufacturer measurements (`node tests/thrust-validate.mjs`, as of December 2026):

- Thrust and current are typically off by 12 % (median), RPM by 7 %. Slightly better at full throttle (about 10 %), slightly worse at part throttle (about 13 %).
- Only about 60 % of the points are within ±15 %. The large outliers (20 to 80 %) are almost all large motors with 29- to 36-inch props.
- For flight time there are no real flight measurements in the repo yet. The literature expects about ±10 %, and ±20 to 30 % for range.

What characterizes the model:
- **Weight:** every part is listed individually, without hidden per-rotor surcharges, plus a visible "Wires, connectors, screws" line (default 5 %, adjustable).
- **Losses:** motor and ESC losses are fitted to 210 test-stand runs (resistance ×1.9 and no-load current ×2 relative to the datasheet, small full-throttle derating).
- **"Mixed" flight time:** our own, openly documented definition, see the "Model" tab.
- **From the literature:**
  - Cruise power curve from Glauert momentum theory with profile power. It gives the best-endurance and best-range speeds.
  - Battery discharge simulation with open-circuit voltage and internal resistance over state of charge.
  - Coaxial loss of 22 %.
  - Separate internal resistance for Li-ion.

  Derivation, formulas and sources are in [docs/model-research.md](docs/model-research.md).

Tests: `npm test`. It checks sub-models of the calculation model for plausibility, as well as schema and plausibility of the parts data.

Comparison with manufacturer test-stand data: `node tests/thrust-validate.mjs` compares the model with the measurement series in `tests/thrust-tests.json` (150 rows, mostly T-Motor, Hobbywing and KDE). Current state: mean deviation thrust 14 %, RPM 7 %, current 15 %. At full throttle, the measured RPMs reach only 75–90 % of what throttle × voltage × Kv would suggest. Most of that is explained by copper and no-load losses, which are considerably larger in reality than the datasheet values (fit to test-stand runs, see `docs/model-research.md`).

## Contributing parts

Every part you submit makes the calculation better for everyone. We especially need large motors, props over 20 inches and Li-ion packs, plus test-stand measurements for `tests/thrust-tests.json`.

How to submit:

1. **Without Git:** add your own part in the app and click "Suggest as GitHub issue". This needs a (free) GitHub account.
2. **Pull request:** add the entry to `data/*.json` and run `npm test`.

Important: every value needs a source, nothing is guessed. Everything else is in [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT. Parts data comes from the linked manufacturer and retailer information.
