import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/catalog/FurnitureCatalogCard.tsx", import.meta.url),
  "utf8"
);
const styles = readFileSync(
  new URL("../src/components/catalog/FurnitureCatalogCardAction.css", import.meta.url),
  "utf8"
);

test("catalog add cue uses the card's actual inline size as its responsive source", () => {
  const containerRuleStart = styles.lastIndexOf(".cad-catalog-card.mc-catalog-card {");
  assert.ok(containerRuleStart >= 0);
  const containerRuleEnd = styles.indexOf("}", containerRuleStart);
  const containerRule = styles.slice(containerRuleStart, containerRuleEnd);
  assert.match(containerRule, /container-name:\s*mc-catalog-card;/);
  assert.match(containerRule, /container-type:\s*inline-size;/);
  assert.match(styles, /@container mc-catalog-card \(max-width: 247px\)/);
  assert.match(styles, /@container mc-catalog-card \(min-width: 248px\)/);
});

test("narrow catalog cards keep a compact icon target without an overflowing label", () => {
  const start = styles.indexOf("@container mc-catalog-card (max-width: 247px)");
  const end = styles.indexOf("@container mc-catalog-card (min-width: 248px)");
  assert.ok(start >= 0 && end > start);
  const narrow = styles.slice(start, end);
  assert.match(narrow, /min-width:\s*36px/);
  assert.match(narrow, /min-height:\s*36px/);
  assert.match(narrow, /mc-catalog-card__add-label\s*\{\s*display:\s*none;/);
});

test("wide cards expose the existing EKLE label while preserving the real add action", () => {
  const start = styles.indexOf("@container mc-catalog-card (min-width: 248px)");
  assert.ok(start >= 0);
  const wide = styles.slice(start);
  assert.match(wide, /min-width:\s*48px/);
  assert.match(wide, /mc-catalog-card__add-label\s*\{\s*display:\s*inline;/);
  assert.match(component, /className="mc-catalog-card__add-label">EKLE/);
  assert.match(component, /onClick=\{onAdd\}/);
  assert.match(component, /draggable/);
});

test("container-driven sizing retains reduced-motion and forced-colors support", () => {
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /@media \(forced-colors: active\)/);
  assert.match(styles, /outline:\s*2px solid Highlight/);
});
