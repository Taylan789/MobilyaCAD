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
const instrumentStyles = readFileSync(
  new URL("../src/components/viewport/ViewportCameraAxisInstrument.css", import.meta.url),
  "utf8",
);

function cameraButton(axis) {
  const marker = `data-view-axis="${axis}"`;
  const markerIndex = scene.indexOf(marker);
  assert.notEqual(markerIndex, -1, `missing camera axis ${axis}`);
  const start = scene.lastIndexOf("<button", markerIndex);
  const end = scene.indexOf("</button>", markerIndex);
  assert.ok(start >= 0 && end > start, `could not isolate camera button ${axis}`);
  return scene.slice(start, end + "</button>".length);
}

test("orthographic presets disclose the signed world axis used by the camera rig", () => {
  const presets = [
    ["Y+", "Üst", "top", "PanelTop"],
    ["Z+", "Ön", "front", "PanelBottom"],
    ["Z-", "Arka", "back", "Square"],
    ["X-", "Sol", "left", "PanelLeft"],
    ["X+", "Sağ", "right", "PanelRight"],
  ];

  for (const [axis, label, orientation, icon] of presets) {
    const button = cameraButton(axis);
    assert.ok(button.includes(`aria-label="${label} görünüş"`));
    assert.ok(button.includes(`title="${label} görünüş · ${axis}"`));
    assert.ok(button.includes(`onClick={() => selectCameraView("${orientation}")}`));
    assert.ok(button.includes(`<${icon} aria-hidden="true" />`));
    assert.ok(button.includes(`className="cad-viewport-camera-tools__axis" aria-hidden="true">${axis}</small>`));
    assert.ok(button.includes(`aria-pressed={activeView === "${orientation}"}`));
  }

  assert.match(scene, /direction\.set\(0, 1, 0\)/);
  assert.match(scene, /direction\.set\(0, 0, 1\)/);
  assert.match(scene, /direction\.set\(0, 0, -1\)/);
  assert.match(scene, /direction\.set\(-1, 0, 0\)/);
  assert.match(scene, /direction\.set\(1, 0, 0\)/);
});

test("side presets use distinct panel icons while the perspective command remains unchanged", () => {
  assert.match(cameraButton("X-"), /<PanelLeft aria-hidden="true" \/>/);
  assert.match(cameraButton("X+"), /<PanelRight aria-hidden="true" \/>/);
  assert.match(scene, /onClick=\{\(\) => selectCameraView\("perspective"\)\}/);
  assert.match(scene, /aria-pressed=\{activeView === "perspective"\}/);
});

test("axis chips compact without disappearing from the source contract and respect accessibility modes", () => {
  assert.match(styles, /UI-CAMERA-AXIS-CLARITY-001/);
  assert.match(styles, /@container cad-viewport \(max-width: 900px\)[\s\S]*?\.cad-viewport-camera-tools__axis\s*\{[^}]*visibility:\s*hidden/s);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.cad-viewport-camera-tools__axis[\s\S]*?transition:\s*none/s);
  assert.match(styles, /@media \(forced-colors: active\)[\s\S]*?\.cad-viewport-camera-tools__axis[\s\S]*?CanvasText/s);
});

test("medium desktop canvases restore compact signed-axis chips after the base toolbar collapse", () => {
  assert.ok(
    scene.indexOf('import "./ViewportCameraWorkbench.css";') <
      scene.indexOf('import "./ViewportCameraAxisInstrument.css";'),
  );
  assert.match(
    instrumentStyles,
    /@container cad-viewport \(min-width: 641px\) and \(max-width: 900px\)/,
  );
  assert.match(instrumentStyles, /\.cad-viewport-camera-tools__axis\s*\{[^}]*visibility:\s*visible/s);
  assert.match(instrumentStyles, /min-width:\s*13px/);
  assert.match(instrumentStyles, /button\[data-view-axis\^="X"\].*?\.cad-viewport-camera-tools__axis/s);
  assert.match(instrumentStyles, /button\[data-view-axis\^="Y"\].*?\.cad-viewport-camera-tools__axis/s);
  assert.match(instrumentStyles, /button\[data-view-axis\^="Z"\].*?\.cad-viewport-camera-tools__axis/s);
  assert.match(instrumentStyles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(instrumentStyles, /@media \(forced-colors: active\)/);
});
