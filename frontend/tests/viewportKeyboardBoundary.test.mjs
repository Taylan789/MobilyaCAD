import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(
  new URL("../src/styles/ui-viewport-keyboard-boundary-001.css", import.meta.url),
  "utf8"
);

test("CAD viewport exposes a keyboard-visible boundary only for visible focus", () => {
  assert.match(css, /\.cad-viewport:has\(:focus-visible\)/);
  assert.match(css, /outline:\s*1px solid var\(--cad-accent/);
  assert.doesNotMatch(css, /pointer-events|transform:|width:|height:/);
});

test("keyboard boundary remains perceivable in forced-colors and respects reduced motion", () => {
  assert.match(css, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(css, /outline:\s*2px solid Highlight/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});
