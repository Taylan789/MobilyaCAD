import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const styles = readFileSync(
  new URL("../src/components/viewport/ViewportCameraAxisInstrument.css", import.meta.url),
  "utf8",
);

test("medium desktop viewport keeps signed camera axes legible at docked widths", () => {
  assert.match(styles, /@container cad-viewport \(min-width: 641px\) and \(max-width: 900px\)/);
  assert.match(styles, /width: 18px;\s*min-width: 18px;\s*height: 18px;/);
  assert.match(styles, /font-size: 8px;\s*font-weight: 800;/);
  assert.match(styles, /button:focus-visible[\s\S]*outline: 2px solid currentColor/);
});

test("camera axis instrument preserves reduced-motion and forced-colors accessibility", () => {
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /forced-colors:\s*active/);
  assert.match(styles, /background: Highlight;/);
  assert.match(styles, /border-color: ButtonText;/);
});
