import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const styles = readFileSync(
  new URL("../src/components/catalog/FurnitureCatalogCardConstruction.css", import.meta.url),
  "utf8",
);
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const card = readFileSync(
  new URL("../src/components/catalog/FurnitureCatalogCard.tsx", import.meta.url),
  "utf8",
);
const marker = "UI-CATALOG-DOCK-SINGLE-COLUMN-001";
const rule = styles.slice(styles.indexOf(marker));

test("the library grid responds to the actual CAD left-dock width", () => {
  assert.notEqual(styles.indexOf(marker), -1);
  assert.match(rule, /\.cad-sidebar\s*\{[^}]*container-name:\s*cad-library-dock;[^}]*container-type:\s*inline-size;/s);
  assert.match(rule, /@container\s+cad-library-dock\s+\(max-width:\s*300px\)/);
  assert.match(rule, /\.cad-catalog-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s*!important/s);
});

test("standard desktop docks show each real furniture specimen as a full-width row", () => {
  assert.match(rule, /\.cad-catalog-grid \.cad-catalog-card\.mc-catalog-card\s*\{[^}]*width:\s*100%\s*!important;[^}]*min-width:\s*0\s*!important/s);
  assert.match(app, /<SidebarContent className="cad-sidebar-content">/);
  assert.match(app, /<div className="cad-catalog-grid">\s*\{filteredFurnitureCatalog\.map/);
  assert.match(card, /onClick=\{onAdd\}/);
  assert.match(card, /application\/x-mobilyacad-catalog-id/);
});

test("the full-width library layout preserves actual dimensions, construction facts and compact-card fitting", () => {
  assert.match(card, /\[item\.width, item\.height, item\.depth\]/);
  assert.match(card, /construction\.map\(\(entry\)/);
  assert.match(styles, /@container mc-catalog-rail \(max-width:\s*280px\)/);
  assert.match(styles, /@media \(prefers-reduced-motion:\s*reduce\)/);
  assert.match(styles, /@media \(forced-colors:\s*active\)/);
});
