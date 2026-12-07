import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/production/ProductionOverview.tsx", import.meta.url),
  "utf8"
);
const stylesheet = readFileSync(
  new URL("../src/components/production/ProductionOverviewWorkbench.css", import.meta.url),
  "utf8"
);

test("production report uses the scoped industrial workbench register", () => {
  assert.match(component, /import "\.\/ProductionOverviewWorkbench\.css";/);
  assert.match(stylesheet, /\.mc-production-studio \.mc-production__header/);
  assert.match(stylesheet, /\.mc-production-studio \.mc-production__register-grid/);
  assert.match(stylesheet, /font-variant-numeric:\s*tabular-nums/);
});

test("production status remains tied to existing readiness states", () => {
  for (const state of ["ready", "partial", "blocked", "empty"]) {
    assert.match(stylesheet, new RegExp("mc-production__status--" + state));
    assert.match(component, new RegExp('"' + state + '":'));
  }
  assert.match(component, /production\.exportBlockReason/);
  assert.match(component, /production\.unsupportedFurniture/);
});

test("production report stays adaptive and accessible", () => {
  assert.match(stylesheet, /@container \(max-width:\s*520px\)/);
  assert.match(stylesheet, /prefers-reduced-motion:\s*reduce/);
  assert.match(stylesheet, /forced-colors:\s*active/);
});
