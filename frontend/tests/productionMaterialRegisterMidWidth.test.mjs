import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const styles = readFileSync(
  new URL("../src/components/production/ProductionOverviewMaterialRegister.css", import.meta.url),
  "utf8",
);
const marker = "UI-PRODUCTION-MATERIAL-REGISTER-MIDWIDTH-001";
const midWidthRules = styles.slice(styles.indexOf(marker));

test("medium-width material docks keep the real material identity beside a readable two-tier metric register", () => {
  assert.match(styles, /container-name:\s*production-materials/);
  assert.match(midWidthRules, /@container production-materials \(min-width: 641px\) and \(max-width: 760px\)/);
  assert.match(midWidthRules, /grid-template-columns:\s*minmax\(0, 1fr\) minmax\(0, 1\.7fr\)/);
  assert.match(midWidthRules, /\.mc-production__material-stats\s*\{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/s);
});

test("the edge-banding metric spans the full second tier without changing its live value or unit", () => {
  assert.match(midWidthRules, /\.mc-production__material-stats > div:nth-child\(3\)\s*\{[^}]*grid-column:\s*1 \/ -1;[^}]*border-top:\s*1px solid/s);
  const component = readFileSync(
    new URL("../src/components/production/ProductionOverview.tsx", import.meta.url),
    "utf8",
  );
  assert.match(component, /summary\.edgeBanding\.totalLength/);
  assert.match(component, /summary\.panelAreaM2/);
  assert.match(component, /summary\.volumeM3/);
});

test("the mid-width tier leaves the narrow stacked layout and accessibility fallbacks intact", () => {
  assert.match(styles, /@container production-materials \(max-width: 640px\)/);
  assert.match(styles, /@container production-materials \(max-width: 360px\)/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /@media \(forced-colors: active\)/);
});
