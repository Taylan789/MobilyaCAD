import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const styles = readFileSync(
  new URL("../src/components/viewport/ViewportSelectionReadout.css", import.meta.url),
  "utf8",
);
const scene = readFileSync(
  new URL("../src/components/viewport/Scene3D.tsx", import.meta.url),
  "utf8",
);
const marker = "/* UI-VIEWPORT-SELECTION-PARENT-CONTEXT-002 — preserve the selected part's owning furniture in mid-wide viewport HUDs. */";
const feature = styles.slice(styles.indexOf(marker));

test("mid-wide viewport HUD keeps the selected Part parent visible", () => {
  assert.ok(feature.startsWith(marker));
  assert.match(feature, /@container\s+viewport-hud\s+\(min-width:\s*421px\)\s+and\s+\(max-width:\s*520px\)/);
  assert.match(feature, /\.cad-viewport-selection-readout__parent\s*\{[^}]*display:\s*block/s);
});

test("mid-wide hierarchy uses a two-row identity layout without hiding the parent", () => {
  assert.match(feature, /grid-template-columns:\s*auto\s+minmax\(0,\s*1fr\)/);
  assert.match(feature, /grid-template-rows:\s*auto\s+auto/);
  assert.match(feature, /\.cad-viewport-selection-readout__parent\s*\{[^}]*grid-row:\s*2/s);
  assert.match(feature, /white-space:\s*normal/);
  assert.match(feature, /overflow-wrap:\s*anywhere/);
  assert.ok(feature.includes('content: "ÜST ÖĞE"'));
});

test("the parent line remains bound to the live selected furniture name", () => {
  assert.match(scene, /\{selectedPart && \([\s\S]*?className="cad-viewport-selection-readout__parent"[\s\S]*?\{selectedFurniture\.name\}/);
  assert.match(scene, /data-selection-kind=\{selectedPart \? "part" : "furniture"\}/);
});

test("the HUD remains passive and supports reduced motion and forced colors", () => {
  assert.match(styles, /\.cad-viewport-selection-readout\s*\{[^}]*pointer-events:\s*none/s);
  assert.match(styles, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?cad-viewport-selection-readout__parent[\s\S]*?transition:\s*none/s);
  assert.match(feature, /@media\s*\(forced-colors:\s*active\)[\s\S]*?border-top-color:\s*CanvasText/);
});
