import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(
  new URL("../src/App.tsx", import.meta.url),
  "utf8",
);
const component = readFileSync(
  new URL("../src/components/production/ProductionOverview.tsx", import.meta.url),
  "utf8",
);
const css = readFileSync(
  new URL("../src/components/production/ProductionOverviewCutListResponsive.css", import.meta.url),
  "utf8",
);

test("the CAD production dock renders the existing live production overview", () => {
  assert.match(app, /className="mc-production-tab"[\s\S]*?<ProductionOverview/);
});

test("cut-list rows derive their selected state from the real selected furniture identity", () => {
  assert.match(component, /const isSelected = selectedFurnitureId === part\.furnitureId/);
  assert.match(
    component,
    /className=\{"mc-production__cut-row" \+ \(isSelected \? " is-selected" : ""\)\}/,
  );
});

test("selected cut-list rows receive a steel-blue context rail in the CAD dock", () => {
  assert.match(
    css,
    /\.mc-production-tab \.mc-production__cut-row\.is-selected\s*\{[^}]*box-shadow:\s*inset 3px 0 0 #648ba3/s,
  );
  assert.match(
    css,
    /\.mc-production-tab \.mc-production__cut-row\.is-selected \.mc-production__cut-main > strong\s*\{[^}]*color:\s*#243e4d/s,
  );
  assert.match(
    css,
    /\.mc-production-tab \.mc-production__cut-row\.is-selected \.mc-production__cut-focus\s*\{[^}]*background:\s*#dce8ee/s,
  );
});

test("the existing parent-focus action and accessible name remain intact", () => {
  assert.match(component, /onClick=\{\(\) => onFocusFurniture\(part\.furnitureId\)\}/);
  assert.match(component, /aria-label=\{furnitureName \+ " mobilyasını 3D sahnede göster"\}/);
});

test("selection feedback respects reduced motion and forced-colors preferences", () => {
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /\.mc-production-tab \.mc-production__cut-row,\s*\.mc-production-tab \.mc-production__cut-focus\s*\{[^}]*transition:\s*none/s);
  assert.match(css, /@media \(forced-colors:\s*active\)/);
  assert.match(css, /box-shadow:\s*inset 3px 0 0 Highlight/);
});
