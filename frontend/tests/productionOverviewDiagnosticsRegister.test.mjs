import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/production/ProductionOverview.tsx", import.meta.url),
  "utf8",
);
const css = readFileSync(
  new URL("../src/components/production/ProductionOverviewDiagnostics.css", import.meta.url),
  "utf8",
);

test("production diagnostics use the existing native disclosure and live domain records", () => {
  assert.ok(
    component.indexOf('import "./ProductionOverview.css";') <
      component.indexOf('import "./ProductionOverviewDiagnostics.css";'),
  );
  assert.match(component, /<details className="mc-production__diagnostic-details">/);
  assert.match(component, /production\.productionDiagnostics\.map/);
  assert.match(component, /diagnostic\.message/);
});

test("diagnostic provenance is displayed as wrap-safe technical metadata", () => {
  assert.match(css, /\.mc-production__diagnostic-meta\s*\{[^}]*display:\s*flex;[^}]*flex-wrap:\s*wrap/);
  assert.match(css, /\.mc-production__diagnostic-meta code,\s*\.mc-production__diagnostic-meta span/);
  assert.match(css, /overflow-wrap:\s*anywhere/);
  assert.match(component, /diagnostic\.source/);
  assert.match(component, /diagnostic\.furnitureId/);
  assert.match(component, /diagnostic\.code/);
});

test("material identity conflicts remain nested under their actual diagnostic", () => {
  assert.match(component, /diagnostic\.materialIdentityConflict\.materialId/);
  assert.match(component, /diagnostic\.materialIdentityConflict\.sources\.map/);
  assert.match(css, /\.mc-production__diagnostic-conflict\s*\{/);
  assert.match(css, /\.mc-production__diagnostic-conflict > ul > li/);
});

test("the native disclosure keeps visible keyboard focus and responsive dock layout", () => {
  assert.match(css, /\.mc-production__diagnostic-details > summary:focus-visible/);
  assert.match(css, /\.mc-production__diagnostic-details\[open\] > summary/);
  assert.match(css, /@container production-diagnostics \(max-width:\s*380px\)/);
});

test("diagnostic styling respects reduced motion and forced-colors", () => {
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /@media \(forced-colors:\s*active\)/);
  assert.match(css, /outline-color:\s*Highlight/);
});
