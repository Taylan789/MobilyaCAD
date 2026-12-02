import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const styles = readFileSync(
  new URL("../src/components/catalog/FurnitureCatalogCardConstruction.css", import.meta.url),
  "utf8",
);
const component = readFileSync(
  new URL("../src/components/catalog/FurnitureCatalogCard.tsx", import.meta.url),
  "utf8",
);
const dockFit = styles.slice(styles.indexOf("/* UI-CATALOG-DOCK-CARD-FIT-001"));

test("catalog cards respond to the actual library rail width", () => {
  assert.match(dockFit, /\.cad-catalog-grid\s*\{[^}]*container-name:\s*mc-catalog-rail;[^}]*container-type:\s*inline-size;/s);
  assert.match(dockFit, /@container\s+mc-catalog-rail\s+\(max-width:\s*420px\)/);
  assert.match(dockFit, /@container\s+mc-catalog-rail\s+\(max-width:\s*340px\)/);
  assert.match(dockFit, /@container\s+mc-catalog-rail\s+\(max-width:\s*280px\)/);
  assert.doesNotMatch(dockFit, /@media\s*\(max-width:/);
});

test("compact rails release card width from the oversized preview column", () => {
  assert.match(dockFit, /grid-template-columns:\s*88px minmax\(0, 1fr\) !important/);
  assert.match(dockFit, /grid-template-columns:\s*76px minmax\(0, 1fr\) !important/);
  assert.match(dockFit, /grid-template-columns:\s*68px minmax\(0, 1fr\) !important/);
  assert.match(dockFit, /\.mc-catalog-card__content\s*\{[^}]*padding:\s*7px 8px/s);
  assert.match(dockFit, /\.mc-catalog-card__content\s*\{[^}]*padding:\s*6px 7px/s);
});

test("catalog previews remain visible at every compact rail size", () => {
  assert.match(dockFit, /max-width:\s*100px;\s*height:\s*82px/);
  assert.match(dockFit, /max-width:\s*88px;\s*height:\s*76px/);
  assert.match(dockFit, /max-width:\s*76px;\s*height:\s*68px/);
});

test("real furniture dimensions, construction facts, add and drag actions remain the source", () => {
  assert.match(component, /\[item\.width, item\.height, item\.depth\]/);
  assert.match(component, /construction\.map\(\(entry\)/);
  assert.match(component, /onClick=\{onAdd\}/);
  assert.match(component, /application\/x-mobilyacad-catalog-id/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /forced-colors:\s*active/);
});

test("the new dock-fit layer adds no animation or motion dependency", () => {
  assert.doesNotMatch(dockFit, /\b(?:animation|transition)\s*:/);
});
