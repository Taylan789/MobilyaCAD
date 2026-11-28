import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/production/MaterialCatalogManager.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/components/production/MaterialCatalogUsageTrace.css", import.meta.url),
  "utf8",
);

test("expanded material usage is a distinct state of the existing show-more control", () => {
  assert.match(component, /aria-expanded={usageExpanded}/);
  assert.match(styles, /\.mc-material-card__locations-more\[aria-expanded="true"\]/);
  assert.match(styles, /box-shadow:\s*inset 2px 0 #91b8d1/);
  assert.match(styles, /background:\s*linear-gradient\(105deg, rgba\(72, 108, 130, \.28\), rgba\(33, 53, 65, \.72\)\)/);
});

test("expanded usage remains keyboard-visible and respects reduced motion and forced colors", () => {
  assert.match(styles, /\.mc-material-card__locations-more:focus-visible/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /@media \(forced-colors: active\)/);
  assert.match(styles, /color: HighlightText/);
  assert.match(styles, /background: Highlight/);
});
