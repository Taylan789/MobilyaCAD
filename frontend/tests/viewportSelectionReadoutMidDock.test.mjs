import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const stylesheet = readFileSync(
  new URL("../src/components/viewport/ViewportSelectionReadout.css", import.meta.url),
  "utf8"
);
const scene = readFileSync(
  new URL("../src/components/viewport/Scene3D.tsx", import.meta.url),
  "utf8"
);

test("361–420px viewport HUD gives selected Part and parent furniture separate rows", () => {
  assert.match(
    stylesheet,
    /@container viewport-hud \(min-width: 361px\) and \(max-width: 420px\) \{[\s\S]*?\.cad-viewport-selection-readout \{[\s\S]*?display: grid;[\s\S]*?grid-template-columns: auto minmax\(0, 1fr\);[\s\S]*?grid-template-rows: auto auto;/
  );
  assert.match(
    stylesheet,
    /@container viewport-hud \(min-width: 361px\) and \(max-width: 420px\)[\s\S]*?\.cad-viewport-selection-readout__parent \{[\s\S]*?grid-column: 2;[\s\S]*?grid-row: 2;/
  );
});

test("the parent furniture label remains tied to the real selected Part and uses the existing amber context cue", () => {
  assert.match(
    scene,
    /data-selection-kind=\{selectedPart \? "part" : "furniture"\}/
  );
  assert.match(
    scene,
    /selectedPart\?\.name \?\? selectedFurniture\.name/
  );
  assert.match(
    scene,
    /<small className="cad-viewport-selection-readout__parent">\s*\{selectedFurniture\.name\}/
  );
  assert.match(
    stylesheet,
    /\.cad-viewport-selection-readout\[data-selection-kind="part"\] \.cad-viewport-selection-readout__parent[\s\S]*?border-left: 2px solid rgba\(195, 148, 112, \.62\)/
  );
});

test("medium-dock selection context retains Windows forced-colors fallback and existing reduced-motion treatment", () => {
  assert.match(
    stylesheet,
    /@media \(forced-colors: active\)[\s\S]*?\.cad-viewport-selection-readout\[data-selection-kind="part"\] \.cad-viewport-selection-readout__parent[\s\S]*?border-left-color: Highlight;[\s\S]*?background: Canvas;/
  );
  assert.match(
    stylesheet,
    /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.cad-viewport-selection-readout__parent[\s\S]*?transition: none;[\s\S]*?animation: none;/
  );
});
