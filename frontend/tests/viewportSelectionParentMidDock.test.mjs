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
const marker = "UI-VIEWPORT-SELECTION-PARENT-MID-DOCK-001";
const markerIndex = styles.indexOf(marker);
const rules = styles.slice(markerIndex);

test("medium-width viewport HUD gives a selected part's real parent its own readable row", () => {
  assert.notEqual(markerIndex, -1);
  assert.match(rules, /@container viewport-hud \(min-width: 271px\) and \(max-width: 360px\)/);
  assert.match(rules, /\.cad-viewport-selection-readout\s*\{[^}]*display:\s*grid/s);
  assert.match(rules, /grid-template-columns:\s*auto minmax\(0, 1fr\)/);
  assert.match(rules, /\.cad-viewport-selection-readout__name\s*\{[^}]*grid-row:\s*1/s);
  assert.match(rules, /\.cad-viewport-selection-readout__parent\s*\{[^}]*grid-row:\s*2/s);
  assert.match(rules, /content:\s*"ÜST ÖĞE"/);
});

test("the parent row remains the selected furniture context and the HUD stays passive", () => {
  assert.match(scene, /\{selectedPart && \([\s\S]*?className="cad-viewport-selection-readout__parent"[\s\S]*?\{selectedFurniture\.name\}/);
  assert.match(styles, /\.cad-viewport-selection-readout\s*\{[^}]*pointer-events:\s*none/s);
  assert.match(styles, /@media \(forced-colors: active\)[\s\S]*?\.cad-viewport-selection-readout__parent\s*\{[^}]*border-top-color:\s*CanvasText/s);
});

test("the medium dock rule adds no motion and retains the existing accessibility fallbacks", () => {
  assert.doesNotMatch(rules, /\b(?:animation|transition)\s*:/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /@media \(forced-colors: active\)/);
});
