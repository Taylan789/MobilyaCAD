import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/components/workspace/FurniturePartInspectorSelectionRail.css", import.meta.url), "utf8");

test("selected-part identity rail stays legible in compact desktop inspector widths", () => {
  assert.match(css, /UI-INSPECTOR-SELECTION-RESPONSIVE-001/);
  assert.match(css, /min-width:\s*761px\) and \(max-width:\s*1180px\)/);
  assert.match(css, /grid-template-columns:\s*30px minmax\(0, 1fr\) 7px/);
  assert.match(css, /\.cad-selected-object-icon\s*\{\s*width:\s*30px/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /forced-colors: active/);
});
