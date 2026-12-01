import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync(new URL("../src/components/production/MaterialCatalogManager.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/components/production/MaterialCatalogEditingContext.css", import.meta.url), "utf8");

test("editing a material marks its matching catalog card and the live editor panel", () => {
  assert.match(component, /import ["']\.\/MaterialCatalogEditingContext\.css["'];/);
  assert.match(component, /editingId === material\.id \? " mc-material-card--editing" : ""/);
  assert.match(component, /isEditing \? " mc-material-library__editor--editing" : ""/);
  assert.match(component, /isReferenced \? " mc-material-card--used" : ""/);
});

test("the active edit context uses a clear steel outline and a matching editor rail", () => {
  assert.match(styles, /\.mc-material-card\.mc-material-card--editing\s*\{[^}]*outline:\s*2px solid[^}]*outline-offset:\s*-2px/s);
  assert.match(styles, /\.mc-material-library__editor\.mc-material-library__editor--editing\s*\{[^}]*box-shadow:\s*inset 2px 0 #91b8d1/s);
  assert.match(styles, /\.mc-material-library__editor\.mc-material-library__editor--editing \.mc-material-library__editor-heading\s*\{/);
});

test("the edit context retains Windows forced-colors visibility", () => {
  assert.match(styles, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(styles, /\.mc-material-card\.mc-material-card--editing\s*\{[^}]*outline:\s*2px solid Highlight/s);
  assert.match(styles, /\.mc-material-library__editor\.mc-material-library__editor--editing\s*\{[^}]*box-shadow:\s*inset 2px 0 Highlight/s);
});
