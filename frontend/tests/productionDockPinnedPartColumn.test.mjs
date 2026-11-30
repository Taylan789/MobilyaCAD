import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/cad-production-dock-collapse-001.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");

test("production part register keeps its wide columns inside a contained scroll surface", () => {
  assert.match(css, /\.cad-app \.cad-dock-table-wrap\s*\{[^}]*overscroll-behavior:\s*contain;/s);
  assert.match(css, /\.cad-app \.cad-dock-table\s*\{[^}]*min-width:\s*760px;/s);
});

test("the part identity column remains pinned while the production table scrolls horizontally", () => {
  assert.match(css, /\.cad-app \.cad-dock-table th:first-child,\s*\.cad-app \.cad-dock-table td:first-child\s*\{[^}]*position:\s*sticky;[^}]*left:\s*0;[^}]*min-width:\s*176px;[^}]*z-index:\s*2;/s);
  assert.match(css, /\.cad-app \.cad-dock-table th:first-child\s*\{[^}]*z-index:\s*3;/s);
});

test("the pinned identity cell keeps the row stripe and hover hierarchy", () => {
  assert.match(css, /tbody tr:nth-child\(even\) td:first-child\s*\{[^}]*background:/s);
  assert.match(css, /tbody tr:hover td:first-child\s*\{[^}]*background:/s);
});

test("forced-colors mode keeps the pinned column legible", () => {
  assert.match(css, /@media\s*\(forced-colors:\s*active\)[\s\S]*?\.cad-app \.cad-dock-table th:first-child,[\s\S]*?\.cad-app \.cad-dock-table td:first-child\s*\{[^}]*color:\s*CanvasText;[^}]*background:\s*Canvas;[^}]*border-right:\s*1px solid CanvasText;/s);
});

test("the table still displays the real Part identity and dimensions", () => {
  assert.match(app, /productionParts\.slice\(0,\s*80\)\.map\(\(part\)\s*=>/);
  assert.match(app, /<td><strong>\{part\.name\}<\/strong><\/td>/);
  assert.match(app, /<td>\{part\.width\} mm<\/td><td>\{part\.length\} mm<\/td>/);
});
