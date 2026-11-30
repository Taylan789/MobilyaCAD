import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/production/ProductionOverview.tsx", import.meta.url),
  "utf8"
);
const styles = readFileSync(
  new URL("../src/components/production/ProductionOverviewMaterialRegister.css", import.meta.url),
  "utf8"
);

test("material register is wired to the existing production summary values", () => {
  assert.match(component, /ProductionOverviewMaterialRegister\.css/);
  assert.match(component, /materialConsumption\.map\(\(summary\) =>/);
  for (const field of [
    "summary.material",
    "summary.thickness",
    "summary.totalQuantity",
    "summary.panelAreaM2",
    "summary.volumeM3",
    "summary.edgeBanding.totalLength",
    "summary.partLineCount",
    "summary.edgeBanding.edgeCount",
  ]) {
    assert.ok(component.includes(field), `missing live production field: ${field}`);
  }
});

test("material rows use a compact technical register on desktop", () => {
  assert.match(styles, /container-name: production-materials/);
  assert.match(styles, /grid-template-areas: "identity stats" "code foot"/);
  assert.match(styles, /grid-template-columns: minmax\(0, 1\.15fr\) minmax\(0, 1\.85fr\)/);
  assert.match(styles, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(styles, /font-variant-numeric: tabular-nums/);
});

test("material register adapts to narrow containers and accessible display modes", () => {
  assert.match(styles, /@container production-materials \(max-width: 640px\)/);
  assert.match(styles, /@container production-materials \(max-width: 360px\)/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /@media \(forced-colors: active\)/);
  assert.match(styles, /color: CanvasText/);
});
