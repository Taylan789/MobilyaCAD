import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/workspace/FurnitureTransformFields.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/components/workspace/FurnitureTransformFields.css", import.meta.url),
  "utf8",
);

test("position inspector groups X/Z as plan axes and Y as elevation", () => {
  assert.match(component, /key: "x", label: "X", index: 0[\s\S]*key: "z", label: "Z", index: 2[\s\S]*key: "y", label: "Y", index: 1/);
  assert.match(component, /title: "Plan konumu"/);
  assert.match(component, /title: "Yükseklik"/);
  assert.match(component, /role="group" aria-label="Mobilya konumu, milimetre"/);
  assert.match(styles, /UI-TRANSFORM-AXIS-CONTEXT-001[\s\S]*?\.cad-transform-axis-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(styles, /cad-transform-axis-field--y\s*\{[\s\S]*grid-column:\s*1\s*\/\s*-1/);
});

test("rotation remains clearly separated while preserving its degree range and unit", () => {
  assert.match(component, /cad-transform-rotation__range[^>]*>0–359°<\/span>/);
  assert.match(component, /cad-transform-rotation__value/);
  assert.match(component, /<span>°<\/span>/);
  assert.match(styles, /cad-transform-rotation\s*\{[\s\S]*?grid-template-columns:/);
});

test("transform inspector remains responsive, reduced-motion aware, and high-contrast compatible", () => {
  assert.match(styles, /@media\s*\(max-width:\s*350px\)/);
  assert.match(styles, /@container\s*\(max-width:\s*250px\)/);
  assert.match(styles, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(styles, /transition:\s*none/);
  assert.match(styles, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(component, /aria-describedby="furniture-position-help"/);
  assert.match(component, /aria-describedby="furniture-rotation-help"/);
});
