import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(
  new URL("../src/components/workspace/FurnitureTransformFields.css", import.meta.url),
  "utf8",
);
const marker = "/* UI-TRANSFORM-INSPECTOR-COMPACT-RAIL-001";
const feature = css.slice(css.indexOf(marker));

test("compact inspector docks give rotation its own readable row", () => {
  assert.ok(feature.startsWith(marker));
  assert.match(feature, /@container\\s*\\(max-width:\\s*320px\\)/);
  assert.match(
    feature,
    /\\.cad-transform-rotation\\s*\\{[^}]*grid-template-columns:\\s*minmax\\(0,\\s*1fr\\)/s,
  );
  assert.match(feature, /\\.cad-transform-rotation__label\\s*\\{[^}]*flex-wrap:\\s*wrap/s);
  assert.match(feature, /\\.cad-transform-rotation__value input\\s*\\{[^}]*min-width:\\s*0/s);
});

test("coordinate guidance wraps inside the dock and keeps accessibility modes", () => {
  assert.match(feature, /\\.cad-transform-reference-row\\s*\\{[^}]*flex-wrap:\\s*wrap/s);
  assert.match(feature, /\\.cad-transform-help\\s*\\{[^}]*overflow-wrap:\\s*anywhere/s);
  assert.match(feature, /@media\\s*\\(prefers-reduced-motion:\\s*reduce\\)/);
  assert.match(feature, /@media\\s*\\(forced-colors:\\s*active\\)/);
});
