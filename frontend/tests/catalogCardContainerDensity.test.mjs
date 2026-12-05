import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const stylesheet = readFileSync(
  new URL("../src/components/catalog/FurnitureCatalogCard.css", import.meta.url),
  "utf8"
);

test("furniture library cards adapt to the actual catalog dock width", () => {
  assert.match(stylesheet, /container:\s*catalog-list\s*\/\s*inline-size/);
  assert.match(stylesheet, /@container\s+catalog-list\s+\(max-width:\s*286px\)/);
  assert.match(stylesheet, /@container\s+catalog-list\s+\(max-width:\s*242px\)/);
  assert.match(stylesheet, /grid-template-columns:\s*88px\s+minmax\(0,\s*1fr\)/);
  assert.match(stylesheet, /grid-template-columns:\s*76px\s+minmax\(0,\s*1fr\)/);
});

test("catalog construction metadata remains visible and wraps without inventing values", () => {
  assert.match(stylesheet, /\.mc-catalog-card__construction-entries\s*\{/);
  assert.match(stylesheet, /\.mc-catalog-card__construction-entry-value\s*\{/);
  assert.match(stylesheet, /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.doesNotMatch(
    stylesheet,
    /\.mc-catalog-card__construction\s*\{[^}]*display:\s*none/s
  );
});

test("library card motion and forced-colors accessibility remain covered", () => {
  assert.match(stylesheet, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(stylesheet, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(stylesheet, /color:\s*CanvasText/);
});
