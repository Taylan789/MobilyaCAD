import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/ui-inspector-layout-001.css", import.meta.url), "utf8");
const component = readFileSync(new URL("../src/components/workspace/FurniturePartInspector.tsx", import.meta.url), "utf8");
const marker = "/* UI-PART-MATERIAL-READOUT-RESPONSIVE-001";
const start = css.indexOf(marker);
assert.notEqual(start, -1, "expected the responsive material readout rules");
const responsiveCss = css.slice(start);

test("selected-part material readout stacks provenance and thickness in a narrow inspector", () => {
  assert.match(css, /\.cad-part-inspector\s*\{[^}]*container-type:\s*inline-size/s);
  assert.match(responsiveCss, /grid-template-columns:\s*34px minmax\(0, 1fr\)/);
  assert.match(responsiveCss, /grid-template-areas:[\s\S]*?"icon copy"[\s\S]*?"\. thickness"/);
  assert.match(responsiveCss, /@container\s*\(min-width:\s*331px\)/);
  assert.match(responsiveCss, /grid-template-areas:\s*"icon copy thickness"/);
  assert.match(responsiveCss, /@container\s*\(max-width:\s*260px\)/);
});

test("the thickness label is tied to the selected part's real catalog values", () => {
  assert.match(component, /className="cad-part-material-summary"/);
  assert.match(component, /className="cad-part-material-thickness"/);
  assert.match(component, /assignedMaterial\.thicknessesMm\.join\(" \/ ")/);
  assert.match(component, /className=\{\x60cad-part-material-source is-\$\{materialSource\}\x60\}/);
  assert.match(responsiveCss, /\.cad-part-material-thickness::before[\s\S]*?content:\s*"KALINLIK"/);
});

test("material readout keeps reduced-motion and forced-colors behavior", () => {
  assert.match(responsiveCss, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?transition:\s*none/s);
  assert.match(responsiveCss, /@media\s*\(forced-colors:\s*active\)[\s\S]*?background:\s*Canvas/s);
});
