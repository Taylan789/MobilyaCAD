import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/production/MaterialCatalogManager.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/components/production/MaterialCatalogManagerInventoryDensity.css", import.meta.url),
  "utf8",
);

test("material cards respond to the actual inventory column width", () => {
  assert.match(component, /import "\.\/MaterialCatalogManagerInventoryDensity\.css";/);
  assert.match(styles, /\.mc-material-library__catalog\s*\{[^}]*container-name:\s*material-inventory;[^}]*container-type:\s*inline-size;/s);
  assert.match(styles, /@container material-inventory \(min-width: 641px\)/);
  assert.match(styles, /@container material-inventory \(max-width: 640px\)/);
  assert.match(styles, /\.mc-material-library__grid\s*\{\s*grid-template-columns:\s*minmax\(0, 1fr\)/);
});

test("narrow inventory cards preserve the preview and allow metadata to wrap", () => {
  assert.match(styles, /@container material-inventory \(max-width: 420px\)/);
  assert.match(styles, /grid-template-columns:\s*76px minmax\(0, 1fr\)/);
  assert.match(styles, /\.mc-material-card__footer\s*\{[^}]*flex-wrap:\s*wrap/s);
  assert.match(styles, /\.mc-material-card__thicknesses\s*\{[^}]*gap:\s*3px/s);
});

test("inventory density remains motion-safe and usable in forced-colors mode", () => {
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /transition:\s*none/);
  assert.match(styles, /@media \(forced-colors: active\)/);
  assert.match(styles, /border-color:\s*CanvasText/);
});
