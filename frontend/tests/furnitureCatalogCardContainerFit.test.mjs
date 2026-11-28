import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const styles = readFileSync(
  new URL("../src/components/catalog/FurnitureCatalogCardConstruction.css", import.meta.url),
  "utf8",
);

test("construction metadata measures the card content rail, not the browser viewport", () => {
  const rule = styles.slice(styles.indexOf("UI-CATALOG-CARD-CONTAINER-FIT-001"));
  assert.match(rule, /\.mc-catalog-card__content\.has-construction\s*\{[^}]*container-name:\s*mc-catalog-construction/s);
  assert.match(rule, /container-type:\s*inline-size/);
  assert.match(rule, /@container mc-catalog-construction \(max-width:\s*190px\)/);
});

test("narrow construction registers stack labels and values without horizontal clipping", () => {
  const rule = styles.slice(styles.indexOf("@container mc-catalog-construction"));
  assert.match(rule, /grid-template-columns:\s*minmax\(0, 1fr\)/);
  assert.match(rule, /align-items:\s*start/);
  assert.match(rule, /text-align:\s*left/);
  assert.match(rule, /white-space:\s*normal/);
  assert.match(rule, /overflow-wrap:\s*anywhere/);
  assert.match(rule, /line-height:\s*1\.35/);
});

test("wide cards retain the existing compact construction register and material clamp", () => {
  const base = styles.slice(0, styles.indexOf("UI-CATALOG-CARD-CONTAINER-FIT-001"));
  assert.match(base, /grid-template-columns:\s*48px minmax\(0, 1fr\)/);
  assert.match(base, /-webkit-line-clamp:\s*2/);
  assert.match(base, /font-variant-numeric:\s*tabular-nums/);
});

test("container-fit styling preserves reduced-motion and forced-colors accommodations", () => {
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /forced-colors:\s*active/);
  const rule = styles.slice(styles.indexOf("UI-CATALOG-CARD-CONTAINER-FIT-001"));
  assert.match(rule, /border-bottom-color:\s*CanvasText/);
});
