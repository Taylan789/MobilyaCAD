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
const marker = "UI-VIEWPORT-HUD-SHORT-DESKTOP-001";
const start = styles.indexOf(marker);
const band = start < 0 ? "" : styles.slice(start);

test("short desktop canvases compact the live viewport HUD without hiding it", () => {
  assert.ok(start >= 0, "the short-desktop HUD rule is present");
  assert.match(band, /@media \(min-width: 761px\) and \(max-height: 660px\)/);
  assert.match(band, /width: min\(266px, calc\(100% - 16px\)\)/);
  assert.match(band, /gap: 4px/);
  assert.match(band, /padding: 5px 6px/);
  assert.match(band, /min-height: 28px/);
  assert.doesNotMatch(band, /display:\s*none/);
});

test("the X, Z and Y room measurements remain live and visible", () => {
  assert.match(scene, /width\.toLocaleString\("tr-TR"\)/);
  assert.match(scene, /length\.toLocaleString\("tr-TR"\)/);
  assert.match(scene, /height\.toLocaleString\("tr-TR"\)/);
  assert.match(styles, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
});

test("the viewport HUD keeps reduced-motion and forced-colors support", () => {
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /@media \(forced-colors: active\)/);
  assert.match(styles, /background: Canvas/);
  assert.match(styles, /color: CanvasText/);
});
