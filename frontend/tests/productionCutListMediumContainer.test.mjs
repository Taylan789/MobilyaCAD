import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/components/production/ProductionOverviewCutListResponsive.css", import.meta.url), "utf8");
const overview = readFileSync(new URL("../src/components/production/ProductionOverview.tsx", import.meta.url), "utf8");
const marker = "/* UI-PRODUCTION-CUTLIST-MEDIUM-DOCK-001";
const start = css.indexOf(marker);
const mediumDock = start >= 0 ? css.slice(start) : "";

test("medium-width production docks compact the parent-focus action by container width", () => {
  assert.ok(start >= 0, "expected the named medium-dock cut-list rule");
  assert.match(mediumDock, /@container\s+production-cut-list\s*\(min-width:\s*721px\)\s+and\s+\(max-width:\s*900px\)/);
  assert.match(mediumDock, /\.mc-production-studio\s+\.mc-production__cut-row\s*\{[^}]*gap:\s*8px/s);
  assert.match(mediumDock, /\.mc-production-studio\s+\.mc-production__cut-focus\s*\{[^}]*width:\s*32px[^}]*min-width:\s*32px[^}]*padding-inline:\s*0/s);
});

test("the compact icon keeps the real parent-focus name available to assistive technology", () => {
  assert.match(mediumDock, /\.mc-production-studio\s+\.mc-production__cut-focus\s*>\s*span\s*\{[^}]*clip-path:\s*inset\(50%\)/s);
  assert.doesNotMatch(mediumDock, /\.mc-production-studio\s+\.mc-production__cut-focus\s*>\s*span\s*\{[^}]*(?:display:\s*none|visibility:\s*hidden)/s);
  assert.match(overview, /aria-label=\{furnitureName\s*\+\s*" mobilyasını 3D sahnede göster"\}/);
  assert.match(overview, /<Crosshair aria-hidden="true"\s*\/>\s*<span>\{isSelected \? "Sahnede seçili" : "Mobilyayı göster"\}<\/span>/);
});

test("the existing wider-label and narrow-container layouts remain intact", () => {
  assert.match(css, /@container\s+production-cut-list\s*\(max-width:\s*720px\)/);
  assert.match(css, /@container\s+production-cut-list\s*\(max-width:\s*480px\)/);
  assert.match(css, /@media\s*\(max-width:\s*760px\)/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /@media\s*\(forced-colors:\s*active\)/);
});
