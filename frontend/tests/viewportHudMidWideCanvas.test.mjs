import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const scene = readFileSync(
  new URL("../src/components/viewport/Scene3D.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/components/viewport/ViewportCameraWorkbench.css", import.meta.url),
  "utf8",
);
const marker = "UI-VIEWPORT-HUD-MID-WIDE-CANVAS-001";
const start = styles.indexOf(marker);
const band = start < 0 ? "" : styles.slice(start);

test("the live viewport instrument compacts only for the 821–980px canvas band", () => {
  assert.ok(start >= 0, "the medium-wide canvas rule is present");
  assert.match(styles, /\.cad-viewport\s*\{[^}]*container:\s*cad-viewport\s*\/\s*inline-size/s);
  assert.match(band, /@container cad-viewport \(min-width: 821px\) and \(max-width: 980px\)/);
  assert.match(band, /width: min\(286px, calc\(100% - 20px\)\)/);
  assert.match(band, /gap: 6px/);
  assert.match(band, /padding: 7px 8px 8px/);
});

test("room axes and the live selection context remain present and readable", () => {
  assert.match(scene, /aria-label="Oda ölçüleri ve görünür mobilya sayısı"/);
  assert.match(scene, /width\.toLocaleString\("tr-TR"\)/);
  assert.match(scene, /length\.toLocaleString\("tr-TR"\)/);
  assert.match(scene, /height\.toLocaleString\("tr-TR"\)/);
  assert.match(scene, /selectedPart\?\.name \?\? selectedFurniture\.name/);
  assert.match(band, /cad-viewport-dimension-readout__dimensions/);
  assert.doesNotMatch(band, /display:\s*none/);
});

test("long visibility context is clipped within its own header instead of widening the HUD", () => {
  assert.match(band, /max-width: 124px/);
  assert.match(band, /overflow: hidden/);
  assert.match(band, /text-overflow: ellipsis/);
  assert.match(band, /min-height: 32px/);
  assert.match(band, /font-size: 11px/);
});

test("existing reduced-motion and high-contrast treatments remain in the viewport stylesheet", () => {
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /@media \(forced-colors: active\)/);
  assert.match(styles, /background: Canvas/);
  assert.match(styles, /color: CanvasText/);
});
