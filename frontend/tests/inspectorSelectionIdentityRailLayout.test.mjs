import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/workspace/FurniturePartInspector.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/components/workspace/FurniturePartInspectorSelectionRail.css", import.meta.url),
  "utf8",
);

test("selected part identity is a labelled, selection-derived inspector header", () => {
  assert.match(component, /import "\.\/FurniturePartInspectorSelectionRail\.css"/);
  assert.match(component, /className="cad-selected-object"/);
  assert.match(component, /<strong>\{part\.name\}<\/strong>/);
  assert.match(component, /\{partTypeLabels\[part\.type\]\} · 3D sahne bileşeni/);
  assert.match(component, /aria-label="3D geometri bağlantısı etkin"/);
  assert.match(styles, /\.cad-part-inspector \.cad-selected-object::before/);
  assert.match(styles, /content: "SEÇİLİ PARÇA"/);
});

test("the identity rail gives long part names a bounded grid without changing source values", () => {
  assert.match(styles, /grid-template-columns: 36px minmax\(0, 1fr\) 8px/);
  assert.match(styles, /grid-template-rows: auto auto/);
  assert.match(styles, /-webkit-line-clamp: 2/);
  assert.match(styles, /overflow-wrap: anywhere/);
  assert.match(component, /<strong>\{part\.name\}<\/strong>/);
  assert.match(component, /const partTypeLabels:/);
});

test("existing geometry, position and material handlers remain wired to the selected part", () => {
  assert.match(component, /onFieldChange\(field, value\)/);
  assert.match(component, /onPositionChange\(nextPosition\)/);
  assert.match(component, /onFieldChange\("material", nextMaterial\.name\)/);
  assert.match(component, /onClearSelection\}/);
  assert.match(component, /function commitDimension\(field: DimensionField\)/);
});

test("the identity rail adapts to compact panels and accessibility display modes", () => {
  assert.match(styles, /@media \(max-width: 560px\)/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /transition: none/);
  assert.match(styles, /@media \(forced-colors: active\)/);
  assert.match(styles, /border-left-color: Highlight/);
});
