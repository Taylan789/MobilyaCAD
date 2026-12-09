import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../src/styles/ui-production-register-density-001.css", import.meta.url), "utf8");
const entry = readFileSync(new URL("../src/index.css", import.meta.url), "utf8");

test("production register stylesheet is loaded by the application entry", () => {
  assert.match(entry, /ui-production-register-density-001\.css/);
});

test("production register keeps its header visible while scrolling", () => {
  assert.match(css, /\.cad-dock-table thead\s*\{[^}]*position:\s*sticky/s);
  assert.match(css, /\.cad-dock-table-wrap\s*\{[^}]*overflow:\s*auto/s);
});

test("production dimensions use tabular numerals and aligned numeric columns", () => {
  assert.match(css, /font-variant-numeric:\s*tabular-nums/);
  assert.match(css, /td:nth-child\(3\)[\s\S]*text-align:\s*right/);
});

test("compact desktop, reduced motion and forced-colors remain supported", () => {
  assert.match(css, /max-width:\s*1280px/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /forced-colors:\s*active/);
});
