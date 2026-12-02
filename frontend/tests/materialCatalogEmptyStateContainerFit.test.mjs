import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const emptyStyles = readFileSync(
  new URL("../src/components/production/MaterialCatalogManagerEmptyState.css", import.meta.url),
  "utf8",
);
const containerStyles = readFileSync(
  new URL("../src/components/production/MaterialCatalogManagerContainerLayout.css", import.meta.url),
  "utf8",
);
const compact = emptyStyles.slice(
  emptyStyles.indexOf("/* UI-MATERIAL-EMPTY-STATE-CONTAINER-FIT-002"),
);

test("material empty states respond to the real catalog panel width", () => {
  assert.match(containerStyles, /\.mc-material-library\s*\{[^}]*container-name:\s*material-catalog;[^}]*container-type:\s*inline-size;/s);
  assert.match(compact, /@container\s+material-catalog\s+\(max-width:\s*420px\)/);
});

test("first-use material state keeps its real editor action visible in a narrow rail", () => {
  assert.match(compact, /\.mc-material-library__empty:not\(\.mc-material-library__empty--search\)\s*\{[^}]*min-height:\s*0;[^}]*grid-template-columns:\s*28px minmax\(0, 1fr\);/s);
  assert.match(compact, /\.mc-material-library__empty-action\s*\{[^}]*min-height:\s*36px;[^}]*white-space:\s*normal;/s);
  assert.match(compact, /\.mc-material-library__empty:not\(\.mc-material-library__empty--search\) > p\s*\{[^}]*overflow-wrap:\s*anywhere;/s);
});

test("filtered-empty query context and its existing reset action fit the same narrow rail", () => {
  assert.match(compact, /\.mc-material-library__empty\.mc-material-library__empty--search\s*\{[^}]*grid-template-columns:\s*26px minmax\(0, 1fr\);[^}]*grid-template-rows:\s*auto auto auto auto;/s);
  assert.match(compact, /\.mc-material-library__empty\.mc-material-library__empty--search \.mc-material-library__empty-context > span\s*\{[^}]*max-width:\s*100%;/s);
  assert.match(compact, /\.mc-material-library__empty\.mc-material-library__empty--search > button\s*\{[^}]*min-height:\s*36px;[^}]*white-space:\s*normal;/s);
});

test("the compact empty states retain reduced-motion and forced-colors support", () => {
  assert.match(emptyStyles, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(emptyStyles, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(emptyStyles, /border-left:\s*3px solid Highlight/);
});
