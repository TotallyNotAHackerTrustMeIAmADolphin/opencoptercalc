<div align="center">

# 🚁 OpenCopterCalc

**Know how your multicopter flies before you buy a single part.**

Configure a build from an open parts library and get hover and full-throttle points, flight time, temperatures, thrust/weight, top speed and a gram-by-gram weight breakdown. It runs in your browser, or your AI assistant can call it over MCP.

[**▶ Open the app**](https://totallynotahackertrustmeiamadolphin.github.io/opencoptercalc/) · [MCP server](#-ask-your-ai-assistant-mcp) · [How accurate is it?](#-accuracy-no-marketing) · [Contribute parts](CONTRIBUTING.md)

![License: MIT](https://img.shields.io/badge/license-MIT-blue) ![No build step](https://img.shields.io/badge/build-none-brightgreen) ![Parts](https://img.shields.io/badge/parts-1%2C180%2B-orange) ![MCP](https://img.shields.io/badge/MCP-ready-purple)

</div>

> **Missing your motor, prop or battery?** The library only grows through contributions. Add the part in the app under "Parts library" and click "Suggest as GitHub issue". A datasheet link is enough, we take care of the rest. [How to contribute ↓](#-contributing)

---

## Why OpenCopterCalc?

- **🔍 Nothing hidden.** Every gram belongs to a named part. Estimates are marked as estimates. Every formula and constant is explained in the app's *Model* tab.
- **📏 Measured against reality.** The model is checked against manufacturer test-stand data, and the error is published (about 15 % median).
- **📚 Open library.** 290+ motors, 490+ props, 240+ batteries, plus ESCs, frames and electronics. Every value has a source.
- **🔗 Links that stay correct.** A shared link contains all values, so it shows the same numbers even after the database changes.
- **🤖 Built for AI assistants.** The same model runs as an MCP server, so Claude and other assistants can search parts and run the numbers for you.
- **⚡ Zero setup.** Static site. No account, no backend, no build step.

## ✨ Features

**Configure**
- Frame, motor, prop, battery, ESC and electronics, with library search. Override any value; changed values are highlighted.
- Flat or coaxial, any number of rotors, gearing, frame style, field elevation and temperature.
- Batteries by energy density (Wh/kg): enter a value and the pack weight follows. Handy for cells that don't exist yet.
- Weighed takeoff weight: whatever the scale shows beyond the known parts becomes a "Measured rest" line.
- Every dropdown also offers "custom value…".

**Results**
- Hover, full-throttle and best-efficiency operating points, motor temperature.
- Flight time: full throttle, mixed, hover, and a discharge simulation.
- Thrust/weight, max tilt, speed, climb rate, payload, and a cruise power curve with best-endurance and best-range speeds.
- Warnings for overloaded motors, ESCs and batteries, too little reserve, or props too big for the frame.
- Weight as a stacked bar and a table. Wires and small parts get their own line.

**Share & save**
- Save configurations, share by link, export/import as JSON, print or save as PDF.
- Your own parts are stored in the browser. Suggest them to the repo with one issue (a datasheet link is enough).
- Upload your own library JSON (`{ "frames": [...], "motors": [...], … }`) to extend or replace the built-in parts.
- In Chrome and Edge, link your parts to a JSON file that the MCP server also writes to.

English and German UI; [adding a language](CONTRIBUTING.md#adding-a-language) is easy.

## 🚀 Run it locally

No build step. Any static server works (one is needed because parts load via `fetch`):

```bash
npx serve .
```

```bash
python -m http.server
```

## 🤖 Ask your AI assistant (MCP)

The same parts library and model are available as an [MCP](https://modelcontextprotocol.io) server. Your assistant searches parts, runs the numbers and gives you a link that opens the build in the web app. Same inputs, same numbers, in the server and in the app.

> *"Find me a 7" long-range power system with more than 20 min flight time and give me the link."*
>
> *"Run the numbers on my quad with a T-Motor F60 Pro V, 5x4.3x3 and 6S 1300 mAh. It weighs 680 g on the scale."*
>
> *"Coax hexa for 200 kg payload, battery at 400 Wh/kg. How long does it fly?"*
>
> *"Which motors with 900–1100 KV and under 60 g are there?"*
>
> *"Create the motor from this datasheet as my own part: …"*

### Setup

Requires [Node.js](https://nodejs.org) 20+ and git.

```bash
git clone https://github.com/TotallyNotAHackerTrustMeIAmADolphin/opencoptercalc
cd opencoptercalc
npm install
```

**Claude Code:**

```bash
claude mcp add opencoptercalc -- node /path/to/opencoptercalc/mcp/stdio.mjs
```

**Claude Desktop and other clients:** add this to the MCP config (Claude Desktop: Settings → Developer → Edit Config), then restart:

```json
{
  "mcpServers": {
    "opencoptercalc": { "command": "node", "args": ["/path/to/opencoptercalc/mcp/stdio.mjs"] }
  }
}
```

On Windows, use `/` or doubled `\\` in the path, e.g. `C:/Users/you/opencoptercalc/mcp/stdio.mjs`.

**Your own library:** the server keeps your parts in `~/.opencoptercalc/eigene-teile.json` (same format as the web app's export). To use another file, set `OCC_CUSTOM_PARTS=/path/parts.json` (in Claude Desktop: `"env": { "OCC_CUSTOM_PARTS": "…" }` next to `args`). After `git pull`, new parts load on the next server start.

<details>
<summary><b>Tools, fields and file sync: reference</b></summary>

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

</details>

## 🎯 Accuracy, no marketing

Checked against 157 manufacturer test-stand points (`node tests/thrust-validate.mjs`, December 2026):

| | Typical error (median) |
|---|---|
| Thrust | 14 % (about 12 % at full throttle, 14 % at part throttle) |
| Current | 15 % (about 11 % at full throttle, 19 % at part throttle) |
| RPM | 5 % |
| Within ±15 % on thrust and current | about 40 % of points |

Motors with 24–42" props are typically 12 % off. 22 shop-listing points for 2–3" props are left out because they claim more thrust per watt than any of 15,000 test-stand samples of that size. The big outliers left (25–100 %) are mostly other shop listings for small motors. There are no real flight logs in the repo yet; for 14 of 18 ready-made drones the published flight time lies between the model's mixed and hover time, and the literature expects about ±10 % for flight time and ±20–30 % for range. **Got flight logs? They would help a lot.**

**What's in the model**
- **Weight:** each part listed on its own, no hidden per-rotor surcharges, plus a visible "Wires, connectors, screws" line (default 5 %).
- **Losses:** motor and ESC losses fitted to 210 test-stand runs (resistance ×1.9, no-load current ×2 vs. datasheet, small full-throttle derating). At full throttle, measured RPM reaches only 75–90 % of throttle × voltage × Kv, and these losses explain most of that.
- **From the literature:** Glauert momentum theory with profile power for the cruise curve, a battery discharge simulation (open-circuit voltage and internal resistance over state of charge), 22 % coaxial loss, separate internal resistance for Li-ion.
- **"Mixed" flight time:** our own definition, documented in the *Model* tab.

Full derivation and sources: [docs/model-research.md](docs/model-research.md).

## 🧪 Tests

```bash
npm test
```

Checks the sub-models for plausibility and the parts data for schema and plausibility. `node tests/thrust-validate.mjs` compares the model with the test-stand series in `tests/thrust-tests.json` (150 rows, mostly T-Motor, Hobbywing and KDE).

## 🤝 Contributing

New parts are very welcome: every part you submit makes the numbers better for everyone building something similar. We especially need large motors, props over 20 inches and Li-ion packs, plus test-stand measurements for `tests/thrust-tests.json`.

1. **Without Git:** add your own part in the app under "Parts library" and click "Suggest as GitHub issue" (needs a free GitHub account).
2. **Pull request:** add the entry to `data/*.json` and run `npm test`.

The rule is simple: **every value needs a source, nothing is guessed.** Details in [CONTRIBUTING.md](CONTRIBUTING.md).

## 📄 License

MIT. Parts data comes from the linked manufacturer and retailer pages.
