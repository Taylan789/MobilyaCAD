import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/production/ProductionOverview.tsx", import.meta.url),
  "utf8"
);
const styles = readFileSync(
  new URL("../src/components/production/ProductionOverview.css", import.meta.url),
  "utf8"
);

test("production readiness rail is driven by the existing live export states", () => {
  assert.match(component, /const status = isEmpty \? "empty" : isBlocked \? "blocked" : isPartial \? "partial" : "ready"/);
  assert.match(component, /mc-production__readiness--\$\{status\}/);
  assert.match(component, /production\.canExport/);
  assert.match(component, /production\.unsupportedFurniture\.length/);
});

test("graphite readiness rail styles every existing state without changing content", () => {
  assert.match(styles, /\.mc-production-studio \.mc-production__readiness \{/);
  for (const state of ["ready", "partial", "blocked", "empty"]) {
    assert.match(styles, new RegExp("mc-production__readiness--" + state));
  }
  assert.match(styles, /mc-production__readiness::before/);
  assert.match(styles, /color: #e0eaf0/);
});

test("readiness rail preserves high-contrast and reduced-motion accessibility", () => {
  assert.match(styles, /@media \(forced-colors: active\)/);
  assert.match(styles, /background: Canvas/);
  assert.match(styles, /color: CanvasText/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
});

test("the readiness treatment adds no controls, fake values or manufacturing claims", () => {
  assert.doesNotMatch(styles, /\.mc-production__readiness[^{}]*\b(?:cursor|pointer-events):/);
  assert.doesNotMatch(styles, /CNC|G-code|nesting/i);
  assert.match(component, /statusDescription/);
  assert.match(component, /production\.exportBlockReason/);
});
