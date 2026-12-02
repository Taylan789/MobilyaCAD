import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/production/ProductionOverview.tsx", import.meta.url),
  "utf8"
);
const stylesheet = readFileSync(
  new URL("../src/components/production/ProductionOverviewEmptyStates.css", import.meta.url),
  "utf8"
);

test("production report loads the scoped compact empty-state treatment", () => {
  assert.match(component, /import "\.\/ProductionOverviewEmptyStates\.css";/);
  assert.match(stylesheet, /\.mc-production \.mc-production__empty\s*\{/);
  assert.match(stylesheet, /display:\s*grid/);
  assert.match(stylesheet, /min-height:\s*0/);
});

test("real material and cut-list empty states keep their existing copy and no fake actions", () => {
  assert.match(component, /Malzeme tüketimi henüz oluşmadı/);
  assert.match(component, /Kesim listesi boş/);

  const emptyBlocks = component.match(
    /<div className="mc-production__empty">[\s\S]*?<\/div>/g
  ) ?? [];

  assert.equal(emptyBlocks.length, 2);
  assert.ok(emptyBlocks.every((block) => !/<button\b/.test(block)));
});

test("empty-state layout follows the production section's actual width", () => {
  assert.match(stylesheet, /container-name:\s*production-overview-section/);
  assert.match(stylesheet, /container-type:\s*inline-size/);
  assert.match(stylesheet, /@container production-overview-section \(max-width:\s*360px\)/);
});

test("empty states retain reduced-motion and forced-colors accommodations", () => {
  assert.match(stylesheet, /@media \(prefers-reduced-motion:\s*reduce\)/);
  assert.match(stylesheet, /@media \(forced-colors:\s*active\)/);
  assert.match(stylesheet, /CanvasText/);
});
