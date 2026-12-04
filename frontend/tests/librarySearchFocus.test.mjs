import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/App.css", import.meta.url), "utf8");

test("catalog search has a visible focus-within affordance", () => {
  assert.match(css, /\.cad-search:focus-within\s*\{/);
  assert.match(css, /outline-offset:\s*2px/);
  assert.match(css, /box-shadow:\s*0 0 0 3px var\(--cad-accent-soft\)/);
});

test("catalog search preserves reduced-motion and forced-colors access", () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /forced-colors:\s*active/);
  assert.match(css, /outline:\s*2px solid Highlight/);
});
