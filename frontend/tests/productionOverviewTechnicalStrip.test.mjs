import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../src/components/production/ProductionOverview.css", import.meta.url), "utf8");
const slice = css.slice(css.indexOf("UI-PRODUCTION-OVERVIEW-TECHNICAL-STRIP-001"));

test("production overview uses a compact four-column technical register instead of raised KPI cards", () => {
  assert.match(slice, /UI-PRODUCTION-OVERVIEW-TECHNICAL-STRIP-001/);
  const grid = slice.match(/\.mc-production-studio \.mc-production__metrics\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(grid, /grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(grid, /gap:\s*0;/);
  assert.match(grid, /border:\s*1px solid/);

  const metric = slice.match(/\.mc-production-studio \.mc-production__metric\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(metric, /background:\s*transparent;/);
  assert.match(metric, /box-shadow:\s*none;/);
  assert.match(metric, /border-right:\s*1px solid/);
  assert.match(slice, /\.mc-production-studio \.mc-production__metric-icon\s*\{\s*display:\s*none;/);
  assert.match(slice, /\.mc-production-studio \.mc-production__metric:hover[\s\S]*?transform:\s*none;/);
});

test("production readout collapses to two and one columns without losing numeric hierarchy", () => {
  assert.match(slice, /@media \(max-width:\s*820px\)[\s\S]*?\.mc-production-studio \.mc-production__metrics\s*\{\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/);
  assert.match(slice, /@media \(max-width:\s*420px\)[\s\S]*?\.mc-production-studio \.mc-production__metrics\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\);/);
  assert.match(slice, /\.mc-production-studio \.mc-production__metric > strong\s*\{[\s\S]*?font-variant-numeric:\s*tabular-nums;/);
});

test("production readiness keeps explicit status, reduced-motion and forced-colors treatment", () => {
  assert.match(slice, /\.mc-production-studio \.mc-production__readiness--ready/);
  assert.match(slice, /\.mc-production-studio \.mc-production__readiness--blocked/);
  assert.match(slice, /\.mc-production-studio \.mc-production__readiness--empty/);
  assert.match(slice, /@media \(prefers-reduced-motion:\s*reduce\)/);
  assert.match(slice, /@media \(forced-colors:\s*active\)/);
});
