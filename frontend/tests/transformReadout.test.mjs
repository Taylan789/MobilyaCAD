import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../src/components/workspace/FurnitureTransformFieldsReadout.css", import.meta.url), "utf8");
const component = readFileSync(new URL("../src/components/workspace/FurnitureTransformFields.tsx", import.meta.url), "utf8");

test("transform inspector uses a compact two-column coordinate register", () => {
  assert.match(component, /FurnitureTransformFieldsReadout\.css/);
  assert.match(css, /\.cad-transform-axis-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s);
  assert.match(css, /\.cad-transform-axis-field:focus-within/);
  assert.match(css, /\.cad-transform-reference summary/);
});

test("transform readout retains accessible system contrast and reduced motion", () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /forced-colors:\s*active/);
  assert.match(css, /outline:\s*2px solid Highlight/);
  assert.match(css, /data-dirty="true"/);
});
