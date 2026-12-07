import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../src/styles/ui-catalog-card-spec-hierarchy-001.css", import.meta.url), "utf8");

test("catalog card hierarchy stylesheet is wired into the real workspace", () => {
  assert.match(app, /ui-catalog-card-spec-hierarchy-001\.css/);
  assert.match(css, /\.cad-catalog-card:hover/);
  assert.match(css, /\.cad-catalog-card:focus-visible/);
});

test("catalog refinement preserves accessible motion and contrast modes", () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /forced-colors:\s*active/);
  assert.match(css, /CanvasText/);
});
