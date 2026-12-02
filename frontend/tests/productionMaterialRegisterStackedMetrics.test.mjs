import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(
  new URL("../src/components/production/ProductionOverviewMaterialRegister.css", import.meta.url),
  "utf8",
);
const marker = "/* UI-PRODUCTION-MATERIAL-REGISTER-STACKED-METRICS-001";
const feature = css.slice(css.lastIndexOf(marker));

test("medium stacked material cards use a two-column metric register", () => {
  assert.ok(feature.startsWith(marker));
  assert.match(
    feature,
    /@container\s+production-materials\s+\(min-width:\s*481px\)\s+and\s+\(max-width:\s*640px\)/,
  );
  assert.match(
    feature,
    /\.mc-production__material-stats\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s,
  );
});

test("the third live metric keeps its own full-width register row", () => {
  assert.match(
    feature,
    /\.mc-production__material-stats\s*>\s*div:nth-child\(3\)\s*\{[^}]*grid-column:\s*1\s*\/\s*-1;[^}]*border-top:/s,
  );
});

test("existing narrow-dock metric breakpoints and accessibility fallbacks remain", () => {
  assert.match(css, /@container\s+production-materials\s+\(max-width:\s*360px\)/);
  assert.match(
    css,
    /@container\s+production-materials\s+\(min-width:\s*361px\)\s+and\s+\(max-width:\s*480px\)/,
  );
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /forced-colors:\s*active/);
});
