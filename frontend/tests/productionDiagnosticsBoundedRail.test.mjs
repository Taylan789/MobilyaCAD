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

test("the bounded rail keeps the existing native disclosure and real domain diagnostics", () => {
  assert.match(component, /<details className="mc-production__diagnostic-details">/);
  assert.match(component, /production\.productionDiagnostics\.map/);
  assert.match(component, /diagnostic\.message/);
  assert.match(css, /\.mc-production__diagnostic-details > summary/);
});

test("long diagnostic lists scroll inside the disclosure while its summary stays outside the scroll area", () => {
  assert.match(
    css,
    /\.mc-production__diagnostic-details > ul\s*\{[^}]*max-height:\s*min\(40vh,\s*320px\);[^}]*overflow-y:\s*auto;/s,
  );
  assert.match(css, /overscroll-behavior:\s*contain/);
  assert.match(css, /scroll-padding-block:\s*8px/);
  assert.match(css, /scrollbar-gutter:\s*stable/);
  assert.match(css, /\.mc-production__diagnostic-details > ul > li\s*\{[^}]*scroll-margin-block:\s*8px;/s);
});

test("short desktop workspaces receive a tighter bounded diagnostic rail", () => {
  assert.match(css, /@media \(max-height:\s*700px\) and \(min-width:\s*761px\)/);
  assert.match(css, /max-height:\s*min\(32vh,\s*224px\)/);
});

test("the diagnostic rail preserves reduced-motion and forced-colors accessibility", () => {
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /@media \(forced-colors:\s*active\)/);
  assert.match(css, /scrollbar-color:\s*auto/);
  assert.match(css, /outline-color:\s*Highlight/);
});
