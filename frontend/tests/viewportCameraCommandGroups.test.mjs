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

test("camera presets and viewport utilities expose separate semantic command groups", () => {
  assert.equal((scene.match(/data-camera-command-group="orientation"/g) ?? []).length, 6);
  assert.equal((scene.match(/data-camera-command-group="utility"/g) ?? []).length, 2);
  assert.match(
    scene,
    /className="cad-viewport-camera-tools__divider" role="separator" aria-orientation="vertical"/,
  );
});

test("the six orientation presets retain their existing camera commands and pressed state", () => {
  const views = [
    ["perspective", "Perspektif"],
    ["top", "Üst"],
    ["front", "Ön"],
    ["back", "Arka"],
    ["left", "Sol"],
    ["right", "Sağ"],
  ];

  for (const [view, label] of views) {
    const marker = `aria-label="${label} görünüş"`;
    const index = scene.indexOf(marker);
    assert.notEqual(index, -1);
    const start = scene.lastIndexOf("<button", index);
    const end = scene.indexOf("</button>", index);
    const button = scene.slice(start, end);
    assert.match(button, /data-camera-command-group="orientation"/);
    assert.ok(button.includes(`aria-pressed={activeView === "${view}"}`));
    assert.ok(button.includes(`selectCameraView("${view}")`));
  }
});

test("fit and focus actions remain real utilities, including the no-selection disabled state", () => {
  assert.match(
    scene,
    /aria-label="Odayı görünüme sığdır"[\s\S]*?data-camera-command-group="utility"[\s\S]*?onClick=\{fitRoomToView\}/,
  );
  assert.match(
    scene,
    /data-camera-command-group="utility"[\s\S]*?disabled=\{!selectedFurnitureId\}[\s\S]*?onClick=\{focusSelectedObject\}/,
  );
});

test("utility commands have a quieter technical surface and responsive sizing", () => {
  assert.match(styles, /UI-VIEWPORT-CAMERA-COMMAND-GROUPS-001/);
  assert.match(
    styles,
    /button\[data-camera-command-group="utility"\]\s*\{[^}]*min-width:\s*36px[^}]*background:\s*rgba\(8, 16, 22, \.34\)/s,
  );
  assert.match(styles, /@container cad-viewport \(max-width: 900px\)/);
  assert.match(styles, /min-width:\s*32px/);
});

test("utility commands retain reduced-motion and forced-colors accessibility", () => {
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?data-camera-command-group="utility"[\s\S]*?transition:\s*none/);
  assert.match(styles, /@media \(forced-colors: active\)[\s\S]*?ButtonFace/);
  assert.match(styles, /button\[data-camera-command-group="utility"\]:disabled[\s\S]*?GrayText/);
  assert.match(styles, /divider\[role="separator"\][\s\S]*?CanvasText/);
});
