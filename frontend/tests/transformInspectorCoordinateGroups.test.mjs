import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/workspace/FurnitureTransformFields.tsx", import.meta.url),
  "utf8",
);
const css = readFileSync(
  new URL("../src/components/workspace/FurnitureTransformFieldsCoordinateGroups.css", import.meta.url),
  "utf8",
);

test("transform inspector separates plan coordinates from vertical elevation", () => {
  assert.match(component, /FurnitureTransformFieldsCoordinateGroups\.css/);
  assert.match(component, /data-axis-group="plan"/);
  assert.match(component, /axes\.filter\(\(axis\) => axis\.key !== "y"\)\.map\(\(axis\) => \(/);
  assert.match(component, /<TransformAxisField[\s\S]*?onDraftChange=\{updatePositionDraft\}/);
  assert.match(component, /data-axis-group="elevation"/);
  assert.match(component, /axes\.filter\(\(axis\) => axis\.key === "y"\)\.map\(\(axis\) => \(/);
});

test("coordinate group labels span the inspector grid and retain narrow-dock layout", () => {
  assert.match(css, /\.cad-transform-axis-group-label\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/s);
  assert.match(css, /\.cad-transform-axis-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s);
  assert.match(css, /@container\s*\(max-width:\s*250px\)/);
  assert.match(css, /@media\s*\(forced-colors:\s*active\)/);
});

test("coordinate grouping preserves millimetre commits and the existing rotation range", () => {
  assert.match(component, /nextPosition\[index\]\s*=\s*parsedValue\s*\/\s*1000/);
  assert.match(component, /parsedValue\s*<\s*0[\s\S]*?parsedValue\s*>\s*359/);
  assert.match(component, /step="0\.1"/);
});
