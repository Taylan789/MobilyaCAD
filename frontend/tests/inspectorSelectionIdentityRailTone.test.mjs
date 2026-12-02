import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const styles = readFileSync(
  new URL("../src/components/workspace/FurniturePartInspectorSelectionRail.css", import.meta.url),
  "utf8",
);

test("selected-part identity rail uses the same graphite and steel-blue language as the inspector", () => {
  assert.match(styles, /background: linear-gradient\(145deg, rgba\(35, 52, 63, \.92\), rgba\(17, 28, 36, \.96\)\) !important/);
  assert.match(styles, /border-left: 2px solid #82a9c0 !important/);
  assert.match(styles, /color: #e4edf2 !important/);
  assert.match(styles, /color: #91a7b4 !important/);
  assert.doesNotMatch(styles, /#f3f7fa|#d7e3ea|#293f50|#6e8291/);
});

test("the selected object name stays bounded and the rail keeps its compact dock layout", () => {
  assert.match(styles, /grid-template-columns: 36px minmax\(0, 1fr\) 8px/);
  assert.match(styles, /-webkit-line-clamp: 2/);
  assert.match(styles, /overflow-wrap: anywhere/);
  assert.match(styles, /@media \(max-width: 560px\)/);
});

test("selection identity preserves reduced-motion and operating-system high-contrast fallbacks", () => {
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /transition: none/);
  assert.match(styles, /@media \(forced-colors: active\)/);
  assert.match(styles, /background: Canvas !important/);
  assert.match(styles, /border-left-color: Highlight !important/);
});


test("the icon well and live geometry marker retain separate identity slots", () => {
  assert.match(styles, /\.cad-selected-object-icon[\s\S]*?background: rgba\(126, 166, 191, \.12\) !important/);
  assert.match(styles, /\.cad-part-live-indicator \{[\s\S]*?grid-column: 3/);
});
