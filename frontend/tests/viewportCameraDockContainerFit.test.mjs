import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../src/components/viewport/ViewportCameraControls.css", import.meta.url), "utf8");

test("camera rail width follows the viewport container left by side docks", () => {
  assert.match(css, /UI-VIEWPORT-DOCK-CONTAINER-FIT-001/);
  assert.match(css, /\.cad-viewport-camera-tools\s*\{[^}]*max-width:\s*min\(620px,\s*calc\(100%\s*-\s*20px\)\)/s);
});

test("narrow camera rails keep their controls reachable by horizontal scrolling", () => {
  assert.match(css, /\.cad-viewport-camera-tools\s*\{[^}]*overflow-x:\s*auto/s);
  assert.match(css, /\.cad-viewport-camera-tools button\s*,\s*\.cad-viewport-camera-tools__label\s*,\s*\.cad-viewport-camera-tools__divider\s*\{[^}]*flex:\s*0 0 auto/s);
});
