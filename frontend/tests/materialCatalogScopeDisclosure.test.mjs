import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/production/MaterialCatalogManager.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/components/production/MaterialCatalogManager.css", import.meta.url),
  "utf8",
);
const disclosure = component.match(/<details className="mc-material-library__notice">([\s\S]*?)<\/details>/);

test("material catalogue scope is a native, initially collapsed disclosure", () => {
  assert.ok(disclosure, "catalogue limitations must remain available in a native details element");
  assert.match(disclosure[1], /<summary[^>]*aria-controls="material-catalog-scope-details"/);
  assert.match(disclosure[1], /Katalog veri sınırları/);
  assert.match(disclosure[1], /Desteklenen alanlar ve kapsam dışı bilgiler/);
  assert.doesNotMatch(disclosure[0], /<details[^>]*\bopen\b/);
  assert.match(disclosure[1], /Renk, gerçek yüzey dokusu, fiyat, tedarikçi ve fire bilgisi tanımlı değildir\./);
  assert.match(disclosure[1], /<p id="material-catalog-scope-details">/);
});

test("scope disclosure keeps keyboard and expanded-state affordances", () => {
  assert.match(styles, /\.mc-material-library__notice > summary:focus-visible/);
  assert.match(styles, /\.mc-material-library__notice\[open\] > summary/);
  assert.match(styles, /cursor: pointer/);
  assert.match(styles, /\.mc-material-library__notice > summary > svg:last-child/);
  assert.match(component, /<ChevronDown aria-hidden="true" \/>/);
});

test("scope disclosure fits the actual material dock and preserves accessibility modes", () => {
  assert.match(styles, /@container material-catalog \(max-width: 420px\)/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /transition: none/);
  assert.match(styles, /@media \(forced-colors: active\)/);
  assert.match(styles, /CanvasText/);
  assert.match(styles, /outline-color: Highlight/);
});
