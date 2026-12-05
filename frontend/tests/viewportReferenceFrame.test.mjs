import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../src/styles/ui-viewport-reference-frame-001.css", import.meta.url), "utf8");

test("viewport registration frame is a passive, non-layout overlay", () => {
  assert.match(css, /\.cad-viewport::before/);
  assert.match(css, /position:\s*absolute/);
  assert.match(css, /pointer-events:\s*none/);
  assert.match(css, /content:\s*""/);
  assert.match(css, /inset:\s*11px/);
});

test("viewport frame adapts to compact and accessibility modes", () => {
  assert.match(css, /@media\s*\(max-width:\s*900px\)/);
  assert.match(css, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(css, /CanvasText/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
});
