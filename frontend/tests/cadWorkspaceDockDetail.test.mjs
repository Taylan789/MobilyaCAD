import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/cad-graphite-workspace-001.css", import.meta.url), "utf8");

test("CAD dock detail keeps refinements desktop-scoped", () => {
  assert.match(css, /UI-CAD-WORKSPACE-DETAIL-002/);
  assert.match(css, /@media \(min-width: 761px\)/);
  assert.match(css, /\.cad-sidebar::after/);
  assert.match(css, /\.cad-inspector::before/);
  assert.match(css, /\.cad-bottom-dock-tabs button\[aria-selected="true"\]/);
});

test("CAD dock detail preserves accessibility modes", () => {
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.match(css, /forced-colors: active/);
  assert.match(css, /background: CanvasText/);
});
