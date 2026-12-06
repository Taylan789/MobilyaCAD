import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../src/components/workspace/FurniturePartInspectorSelectionRail.css", import.meta.url), "utf8");
const component = await readFile(new URL("../src/components/workspace/FurniturePartInspector.tsx", import.meta.url), "utf8");

test("selected-part material rail styles only existing material controls", () => {
  assert.match(component, /cad-part-material-group/);
  assert.match(component, /cad-part-material-select/);
  assert.match(component, /cad-part-material-usage/);
  assert.match(css, /UI-PART-MATERIAL-RAIL-001/);
  assert.match(css, /\.cad-part-inspector \.cad-part-material-select/);
  assert.match(css, /\.cad-part-inspector \.cad-part-material-usage__list button/);
});

test("material rail retains keyboard, reduced-motion and forced-colors support", () => {
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /forced-colors: active/);
  assert.match(css, /CanvasText/);
});
