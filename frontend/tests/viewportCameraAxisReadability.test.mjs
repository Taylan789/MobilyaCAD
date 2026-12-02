import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const styles = readFileSync(
  new URL("../src/components/viewport/ViewportCameraAxisInstrument.css", import.meta.url),
  "utf8",
);

test("medium desktop camera axis chips have a readable signed-axis footprint", () => {
  const block = styles.match(/UI-VIEWPORT-AXIS-READABILITY-002[\s\S]*?(?=\n\/\*|$)/)?.[0] ?? "";
  assert.ok(block, "missing medium desktop axis readability block");
  assert.match(block, /@container cad-viewport \(min-width: 641px\) and \(max-width: 900px\)/);
  assert.match(block, /width:\s*17px/);
  assert.match(block, /height:\s*16px/);
  assert.match(block, /font-size:\s*7px/);
  assert.match(block, /font-variant-numeric:\s*tabular-nums/);
});

test("active and keyboard-focused axis cues remain visible in accessibility modes", () => {
  assert.match(styles, /button\[aria-pressed="true"\] \.cad-viewport-camera-tools__axis[\s\S]*?box-shadow/);
  assert.match(styles, /button:focus-visible \.cad-viewport-camera-tools__axis[\s\S]*?outline/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.cad-viewport-camera-tools__axis[\s\S]*?transition:\s*none/);
  assert.match(styles, /@media \(forced-colors: active\)[\s\S]*?Highlight/);
});
