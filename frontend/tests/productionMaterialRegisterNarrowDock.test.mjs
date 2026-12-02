import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/components/production/ProductionOverviewMaterialRegister.css", import.meta.url), "utf8");
const overview = readFileSync(new URL("../src/components/production/ProductionOverview.tsx", import.meta.url), "utf8");
const marker = "/* UI-PRODUCTION-MATERIAL-REGISTER-NARROW-DOCK-001";
const start = css.indexOf(marker);
const narrowDock = start >= 0 ? css.slice(start) : "";

test("361–480px material docks use two readable metric columns and a full-width edge-band row", () => {
  assert.ok(start >= 0, "expected the named narrow-dock material register rule");
  assert.match(narrowDock, /@container\s+production-materials\s*\(min-width:\s*361px\)\s+and\s+\(max-width:\s*480px\)/);
  assert.match(narrowDock, /\.mc-production__materials\s+\.mc-production__material-stats\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s);
  assert.match(narrowDock, /\.mc-production__materials\s+\.mc-production__material-stats\s*>\s*div:nth-child\(3\)\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/s);
  assert.match(narrowDock, /border-top:\s*1px solid/);
});

test("the existing live material values and narrower/wider layout bands remain intact", () => {
  assert.match(css, /@container\s+production-materials\s*\(max-width:\s*640px\)/);
  assert.match(css, /@container\s+production-materials\s*\(max-width:\s*360px\)/);
  assert.match(css, /@container\s+production-materials\s*\(min-width:\s*641px\)\s+and\s+\(max-width:\s*760px\)/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(overview, /summary\.panelAreaM2/);
  assert.match(overview, /summary\.volumeM3/);
  assert.match(overview, /summary\.edgeBanding\.totalLength/);
  assert.match(overview, /summary\.partLineCount/);
});
