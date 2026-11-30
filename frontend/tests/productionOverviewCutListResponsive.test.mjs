import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/components/production/ProductionOverviewCutListResponsive.css", import.meta.url), "utf8");
const component = readFileSync(new URL("../src/components/production/ProductionOverview.tsx", import.meta.url), "utf8");

test("production cut list responds to its own available width", () => {
  assert.match(css, /\.mc-production-studio \.mc-production__cut-list\s*\{[^}]*container-name:\s*production-cut-list;[^}]*container-type:\s*inline-size;/s);
  assert.match(css, /@container\s+production-cut-list\s*\(max-width:\s*720px\)[\s\S]*?\.mc-production-studio \.mc-production__cut-row\s*\{[^}]*display:\s*grid;[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto;/s);
  assert.match(css, /@container\s+production-cut-list\s*\(max-width:\s*480px\)[\s\S]*?\.mc-production-studio \.mc-production__cut-main\s*\{[^}]*grid-column:\s*1\s*\/\s*-1;/s);
});

test("the focus action label remains visible when a compact production dock has room", () => {
  assert.match(css, /@container\s+production-cut-list\s*\(max-width:\s*720px\)[\s\S]*?\.mc-production-studio \.mc-production__cut-focus\s*\{[^}]*min-height:\s*36px;[^}]*padding-inline:\s*10px;/s);
  assert.match(css, /\.mc-production-studio \.mc-production__cut-focus\s*>\s*span\s*\{[^}]*position:\s*static;[^}]*clip-path:\s*none;/s);
});

test("the responsive layout keeps real part dimensions and the existing furniture-focus action", () => {
  assert.match(component, /import\s+"\.\/ProductionOverviewCutListResponsive\.css";/);
  assert.match(component, /production\.parts\.map\(\(part\)\s*=>/);
  assert.match(component, /onClick=\{\(\)\s*=>\s*onFocusFurniture\(part\.furnitureId\)\}/);
  assert.match(component, /formatNumber\(part\.quantity,\s*0\)/);
  assert.match(component, /formatNumber\(part\.width,\s*1\).*formatNumber\(part\.length,\s*1\)/s);
});

test("reduced-motion and forced-colors preferences remain explicit", () => {
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(css, /:focus-visible\s*\{[^}]*outline-color:\s*Highlight;/s);
});
