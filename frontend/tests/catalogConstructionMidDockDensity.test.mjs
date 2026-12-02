import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(
  new URL("../src/components/catalog/FurnitureCatalogCardConstruction.css", import.meta.url),
  "utf8"
);

test("medium dock construction facts use a compact two-column register", () => {
  assert.match(
    css,
    /@container mc-catalog-construction \(min-width: 191px\) and \(max-width: 229px\)/
  );
  assert.match(
    css,
    /\.mc-catalog-card__construction-entries\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/
  );
  assert.match(
    css,
    /\.mc-catalog-card__construction-entry--material\s*\{\s*grid-column:\s*1\s*\/\s*-1\s*;/
  );
});

test("adjacent narrow and desktop container ranges remain explicitly covered", () => {
  assert.match(css, /@container mc-catalog-construction \(max-width: 190px\)/);
  assert.match(css, /@container mc-catalog-construction \(min-width: 230px\)/);
});

test("the medium register retains forced-colors readability", () => {
  assert.match(css, /@media \(forced-colors: active\)\s*\{[^}]*\.cad-catalog-card\.mc-catalog-card \.mc-catalog-card__construction-entry\s*\{[^}]*border-color:\s*CanvasText/);
  assert.match(css, /\.mc-catalog-card\.mc-catalog-card \.mc-catalog-card__construction-entry-value\s*\{[^}]*overflow-wrap:\s*anywhere/);
});
