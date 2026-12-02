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

test("only the explicit material construction row receives the wrapping modifier", () => {
  assert.match(component, /entry\.label === "MALZEME" \? " mc-catalog-card__construction-entry--material" : ""/);
  assert.match(component, /key=\{entry\.label\}/);
  assert.match(component, /const material = item\.material\?\.trim\(\)/);
  assert.match(component, /aria-label=\{\x60\$\{item\.name\}[\s\S]*?constructionLabel/);
});

test("long material names wrap to two readable lines inside the real card width", () => {
  const rule = styles.slice(styles.indexOf("UI-CATALOG-CONSTRUCTION-MATERIAL-WRAP-001"));
  assert.match(rule, /\.mc-catalog-card__construction-entry--material \.mc-catalog-card__construction-entry-value\s*\{/);
  assert.match(rule, /white-space:\s*normal;/);
  assert.match(rule, /overflow-wrap:\s*anywhere;/);
  assert.match(rule, /-webkit-line-clamp:\s*2;/);
  assert.match(rule, /line-height:\s*1\.35;/);
});

test("numeric construction facts keep their existing one-line technical register", () => {
  const baseRule = styles.slice(0, styles.indexOf("UI-CATALOG-CONSTRUCTION-MATERIAL-WRAP-001"));
  assert.match(baseRule, /\.mc-catalog-card__construction-entry-value\s*\{[\s\S]*?white-space:\s*nowrap;/);
  assert.match(baseRule, /font-variant-numeric:\s*tabular-nums;/);
  assert.match(component, /label: "ARKALIK"/);
  assert.match(component, /label: "KENAR"/);
});

test("the existing reduced-motion and forced-colors contracts remain in the catalog styles", () => {
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /forced-colors:\s*active/);
});
