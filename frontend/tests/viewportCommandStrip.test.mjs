import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const scene = await readFile(new URL("../src/components/viewport/Scene3D.tsx", import.meta.url), "utf8");
const styles = await readFile(new URL("../src/components/viewport/ViewportCommandStrip.css", import.meta.url), "utf8");

test("viewport command strip is attached to the live camera controls", () => {
  assert.match(scene, /import "\.\/ViewportCommandStrip\.css"/);
  assert.match(scene, /data-camera-command-group="orientation"/);
  assert.match(scene, /onClick=\{\(\) => selectCameraView\(/);
});

test("viewport command strip preserves compact, keyboard and accessibility modes", () => {
  assert.match(styles, /@container cad-viewport \(max-width: 560px\)/);
  assert.match(styles, /overflow-x: auto/);
  assert.match(styles, /:focus-visible/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
  assert.match(styles, /forced-colors: active/);
});
