# Brief for parts researchers (OpenCopterCalc)

Goal: add REAL, commonly sold multicopter parts to the parts DB. Never invent or estimate values: every number must come from the page in `source` (manufacturer page preferred, else a major retailer). If a value is not published, omit the field.

Existing DB: C:/Users/smeyerc/Documents/OpenCopterCalc/data/*.json — read the relevant file first and skip parts already present (same brand+model+kv/size). Copy the style of existing entries.

Schema (fields; units in the key name):
- motors: id, brand, model, kv, weight_g (required); io_A, io_V (voltage at which io was measured; T-Motor usually 10 V or as stated), rm_ohm, maxCurrent_A, maxPower_W, poles (e.g. "24N28P"), stator (e.g. "100x15"), cells (e.g. "12-14S"), shaft_mm, source
- props: id, brand, model, diameter_in, pitch_in, blades (required); weight_g (per single prop/blade-pair as sold for ONE rotor — say in a "note" field if the page lists per blade), material, family ("fpv" for <=7" FPV props, "multirotor" otherwise), foldable (true/false), source
- batteries: id, brand, model, cells_s, capacity_mAh (whole pack), weight_g (required); cells_p, chemistry ("LiPo" | "LiHV" | "Li-Ion"), c_cont, c_burst, connector, source. Plausibility: cells_s*3.7*capacity_mAh/weight_g must be 60–260 Wh/kg (Li-Ion up to 380).
- escs: id, brand, model, contCurrent_A, weight_g (required); type ("single" | "4in1"), motorsPerUnit, burstCurrent_A, cells, source
- frames: id, brand, model, wheelbase_mm, weight_g (required); arms (number), maxProp_in, type ("quad"|"hexa"|"octo"|"coax-octo"|...), source
- id: lowercase, only [a-z0-9._-], unique, e.g. "t-motor-u13-ii-130kv", "gemfan-51466-3".
- All numeric fields must be numbers (not strings). Every entry needs brand, model, source (https URL).

Thrust test data (only for motor researchers): manufacturers (T-Motor, Hobbywing, KDE, MAD) publish test tables (throttle, voltage, prop, thrust, current, rpm, power, temperature). Capture for each motor 1 prop combo, rows at ~50 % and 100 % throttle (and the hover-relevant row if marked), as objects:
{ "motor_id", "motor_kv", "prop": "e.g. T-Motor G30x10.5", "prop_diameter_in", "prop_pitch_in", "prop_blades", "voltage_V", "throttle_pct", "thrust_g", "current_A", "rpm", "power_W", "temp_C" (if given), "source" }
Use the exact numbers from the table.

Output: write a JSON object to your assigned file: { "motors": [...], "props": [...], "batteries": [...], "escs": [...], "frames": [...], "thrust_tests": [...] } (only the keys you have). Validate it parses (node -e "JSON.parse(require('fs').readFileSync(FILE))"). Keep tool calls efficient; prefer pages with spec tables listing many variants at once. Report back: counts per kind, notable gaps, any values you were unsure about.
