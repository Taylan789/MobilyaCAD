import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(
  new URL("../src/components/production/MaterialCatalogManager.css", import.meta.url),
  "utf8"
);

test("material catalog empty state uses a compact technical register", () => {
  assert.match(css, /\.mc-material-library__empty\s*\{[^}]*min-height:\s*132px/s);
  assert.match(css, /border-left:\s*2px solid/);
  assert.match(css, /background-size:\s*18px 18px/);
});

test("material catalog empty state remains readable in narrow docks", () => {
  assert.match(css, /@media \(max-width:\s*520px\)[\s\S]*?\.mc-material-library__empty\s*\{[^}]*min-height:\s*120px/s);
});

test("material catalog empty state supports Windows forced colors", () => {
  assert.match(css, /@media \(forced-colors:\s*active\)[\s\S]*?\.mc-material-library__empty\s*\{[^}]*Canvas/s);
});
