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

test("the diagnostic register continues to render real source identity and messages", () => {
  assert.match(component, /<details className="mc-production__diagnostic-details">/);
  assert.match(component, /production\.productionDiagnostics\.map/);
  assert.match(component, /diagnostic\.source/);
  assert.match(component, /diagnostic\.message/);
  assert.match(component, /diagnostic\.materialIdentityConflict/);
});

test("wide production docks place diagnostic identity beside its real explanation", () => {
  assert.match(css, /@container production-diagnostics \(min-width: 560px\)/);
  assert.match(css, /grid-template-columns:\s*minmax\(138px,\s*\.72fr\)\s*minmax\(0,\s*1\.6fr\)/);
  assert.match(css, /grid-template-areas:\s*"meta message"\s*"conflict conflict"/);
  assert.match(css, /\.mc-production__diagnostic-meta\s*\{[^}]*grid-area:\s*meta/s);
  assert.match(css, /\.mc-production__diagnostic-details > ul > li > p\s*\{[^}]*grid-area:\s*message/s);
});

test("material identity conflicts keep their own full-width diagnostic row", () => {
  assert.match(css, /\.mc-production__diagnostic-conflict\s*\{[^}]*grid-area:\s*conflict/s);
  assert.match(css, /@container production-diagnostics \(min-width: 760px\)/);
  assert.match(css, /grid-template-columns:\s*minmax\(156px,\s*\.68fr\)\s*minmax\(0,\s*1\.72fr\)/);
});

test("the diagnostic register preserves narrow layout and accessibility modes", () => {
  assert.match(css, /@container production-diagnostics \(max-width: 380px\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /@media \(forced-colors: active\)/);
  assert.match(css, /border-inline-start-color:\s*CanvasText/);
});
