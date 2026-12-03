import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(
  new URL("../src/components/catalog/FurnitureCatalogCardAction.css", import.meta.url),
  "utf8"
);

test("furniture catalog card exposes a high-contrast keyboard focus ring", () => {
  assert.match(css, /\.cad-catalog-card\.mc-catalog-card:focus-visible\s*\{[^}]*outline:\s*2px solid/s);
  assert.match(css, /outline-offset:\s*3px/);
});

test("furniture catalog keyboard focus remains visible in forced-colors mode", () => {
  assert.match(css, /@media \(forced-colors:\s*active\)[\s\S]*?\.cad-catalog-card\.mc-catalog-card:focus-visible\s*\{[^}]*Highlight/s);
});
