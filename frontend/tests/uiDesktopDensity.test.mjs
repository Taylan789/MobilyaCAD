import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const css = await readFile(new URL("../src/styles/ui-desktop-density-001.css", import.meta.url), "utf8");

test("compact desktop keeps both docks bounded while preserving the central viewport", () => {
  assert.match(css, /max-width:\s*1360px/);
  assert.match(css, /\.cad-sidebar\s*\{[^}]*flex-basis:\s*248px/s);
  assert.match(css, /\.cad-inspector\s*\{[^}]*width:\s*286px/s);
  assert.match(css, /\.cad-viewport-toolbar\s*\{[^}]*padding-inline:\s*12px/s);
});

test("short desktop heights tighten existing panel rhythm without hiding controls", () => {
  assert.match(css, /max-height:\s*800px/);
  assert.match(css, /\.cad-property-section\s*\{[^}]*gap:\s*10px/s);
  assert.doesNotMatch(css, /display:\s*none/);
});

test("accessibility preferences remain respected", () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /forced-colors:\s*active/);
  assert.match(css, /outline:\s*2px solid Highlight/);
});
