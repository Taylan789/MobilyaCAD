import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/styles/ui-workspace-inspector-rail-001.css", import.meta.url), "utf8");

test("inspector rail stylesheet is connected to the real CAD workspace", () => {
  assert.match(app, /ui-workspace-inspector-rail-001\.css/);
  for (const selector of [".cad-inspector-tab-list", ".cad-property-section", ".cad-selected-object", ".cad-viewport-toolbar"]) {
    assert.ok(styles.includes(selector), `missing existing workspace selector: ${selector}`);
  }
});

test("inspector rail preserves accessible focus and system motion/contrast preferences", () => {
  assert.match(styles, /:focus-visible/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /forced-colors:\s*active/);
  assert.match(styles, /CanvasText/);
});
