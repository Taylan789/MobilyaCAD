import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync(new URL("../src/components/catalog/FurnitureCatalogCard.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/components/catalog/FurnitureCatalogCardCompactRail.css", import.meta.url), "utf8");

test("catalog card compact rail stylesheet is attached to the real catalog card", () => {
  assert.match(component, /FurnitureCatalogCardCompactRail\.css/);
  assert.match(component, /className=.*cad-catalog-card mc-catalog-card/);
});

test("narrow desktop cards retain readable dimensions and construction details", () => {
  assert.match(styles, /min-width: 821px\) and \(max-width: 1120px/);
  assert.match(styles, /\.mc-catalog-card__dimensions/);
  assert.match(styles, /\.mc-catalog-card__details/);
  assert.match(styles, /grid-template-columns: 88px minmax\(0, 1fr\)/);
});

test("compact catalog hover motion respects reduced-motion preference", () => {
  assert.match(styles, /prefers-reduced-motion: reduce/);
  assert.match(styles, /transform: none !important/);
});
