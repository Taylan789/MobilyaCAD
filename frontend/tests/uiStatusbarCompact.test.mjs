import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const css = await readFile(new URL("../src/styles/ui-statusbar-compact-001.css", import.meta.url), "utf8");

test("compact CAD status rail is scoped to short medium-width desktop workspaces", () => {
  assert.match(css, /@media\s*\(min-width:\s*761px\)\s*and\s*\(max-width:\s*1100px\)\s*and\s*\(max-height:\s*680px\)/);
  assert.match(css, /\.cad-statusbar\s*\{[^}]*gap:\s*6px/s);
  assert.match(css, /\.cad-status-selection\s*\{[^}]*flex:\s*1\s+1\s+150px/s);
  assert.match(css, /\.cad-status-selection__name\s*\{[^}]*font-size:\s*8px/s);
});

test("compact status rail respects reduced motion and forced-colors modes", () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /forced-colors:\s*active/);
  assert.match(css, /border-top:\s*1px solid CanvasText/);
});
