import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/production/ProductionOverview.tsx", import.meta.url),
  "utf8"
);
const styles = readFileSync(
  new URL("../src/components/production/ProductionOverviewRegister.css", import.meta.url),
  "utf8"
);

test("production overview renders live values as a semantic register, not KPI cards", () => {
  assert.match(component, /className="mc-production__register" aria-label="Üretim özeti"/);
  assert.match(component, /<dl className="mc-production__register-grid">/);
  assert.match(component, /<dt>Parça satırı<\/dt>[\s\S]*?production\.parts\.length/);
  assert.match(component, /<dt>Toplam adet<\/dt>[\s\S]*?totalPieceCount/);
  assert.match(component, /<dt>Kenar bantlama<\/dt>[\s\S]*?edgeBanding\.totalLength/);
  assert.match(component, /<dt>Malzeme grubu<\/dt>[\s\S]*?materialConsumption\.length/);
  assert.doesNotMatch(component, /mc-production__metrics|mc-production__metric/);
  assert.match(component, /production\.canExport/);
  assert.match(component, /production\.exportBlockReason/);
});

test("register uses a dense four-column desktop layout and adapts to its real container width", () => {
  assert.match(styles, /grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/);
  assert.match(styles, /container-name: production-register/);
  assert.match(styles, /@container production-register \(max-width: 640px\)[\s\S]*?repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(styles, /@container production-register \(max-width: 320px\)[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/);
});

test("register keeps numeric alignment, reduced motion and forced-colors support", () => {
  assert.match(styles, /font-variant-numeric: tabular-nums/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /@media \(forced-colors: active\)/);
  assert.match(styles, /color: CanvasText/);
});
