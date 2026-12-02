import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/catalog/FurnitureCatalogCard.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/components/catalog/FurnitureCatalogCardConstruction.css", import.meta.url),
  "utf8",
);
const desktopRegister = styles.slice(
  styles.indexOf("UI-CATALOG-CONSTRUCTION-DESKTOP-REGISTER-001"),
);

test("wide furniture cards render the existing construction facts in a two-column register", () => {
  assert.match(component, /import "\.\/FurnitureCatalogCardConstruction\.css";/);
  assert.match(component, /mc-catalog-card__construction-entries/);
  assert.match(desktopRegister, /@container mc-catalog-construction \(min-width:\s*230px\)/);
  assert.match(desktopRegister, /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
});

test("the material fact spans the register width and remains readable when long", () => {
  assert.match(desktopRegister, /construction-entry--material\s*\{[^}]*grid-column:\s*1\s*\/\s*-1;/s);
  assert.match(desktopRegister, /overflow-wrap:\s*anywhere/);
  assert.match(desktopRegister, /-webkit-line-clamp:\s*2/);
});

test("narrow catalog rails keep the existing stacked construction register", () => {
  assert.match(styles, /@container mc-catalog-construction \(max-width: 190px\)/);
  assert.match(styles, /@container mc-catalog-rail \(max-width: 340px\)/);
  assert.match(styles, /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});

test("the new register preserves the existing motion and high-contrast accommodations", () => {
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(desktopRegister, /forced-colors:\s*active/);
  assert.match(desktopRegister, /border-color:\s*CanvasText/);
  assert.match(desktopRegister, /background:\s*Canvas/);
});
