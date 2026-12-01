import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const scene = readFileSync(
  new URL("../src/components/viewport/Scene3D.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/components/viewport/ViewportSelectionReadout.css", import.meta.url),
  "utf8",
);
const marker = "UI-VIEWPORT-SELECTION-HIERARCHY-001";
const feature = styles.slice(styles.indexOf(marker));

test("the selected Part owner receives a distinct warm hierarchy rail in the viewport HUD", () => {
  assert.notEqual(styles.indexOf(marker), -1);
  assert.match(feature, /@container viewport-hud \(max-width: 360px\)/);
  assert.match(feature, /data-selection-kind="part"\]\s+\.cad-viewport-selection-readout__parent/);
  assert.match(feature, /border-left: 2px solid rgba\(195, 148, 112, \.62\)/);
  assert.match(feature, /background: linear-gradient\(90deg, rgba\(195, 148, 112, \.075\), transparent 78%\)/);
  assert.match(scene, /className="cad-viewport-selection-readout__parent"/);
  assert.match(scene, /\{selectedFurniture\.name\}/);
});

test("the narrowest viewport HUD keeps the owner label inside its compact rail", () => {
  assert.match(feature, /@container viewport-hud \(max-width: 224px\)/);
  assert.match(feature, /margin-left: 1px/);
  assert.match(feature, /padding: 3px 5px 0 7px/);
  assert.match(styles, /@container viewport-hud \\(max-width: 270px\\)[\\s\\S]*?\\.cad-viewport-selection-readout__parent\\s*\\{[^}]*max-width:\\s*100%/s);
});

test("forced-colors mode replaces decorative owner accents with system colors", () => {
  assert.match(feature, /@media \(forced-colors: active\)/);
  assert.match(feature, /color: CanvasText/);
  assert.match(feature, /border-left-color: Highlight/);
  assert.match(feature, /background: Canvas/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.doesNotMatch(feature, /(?:transition|animation)\s*:/);
});
