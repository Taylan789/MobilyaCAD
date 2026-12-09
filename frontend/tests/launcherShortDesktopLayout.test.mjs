import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/atelier-home-workbench-layout-001.css", import.meta.url), "utf8");

test("short desktop launcher keeps welcome, real start actions and recent projects in a compact grid", () => {
  assert.match(css, /UI-LAUNCHER-SHORT-DESKTOP-001/);
  assert.match(css, /min-height:\s*560px/);
  assert.match(css, /max-height:\s*719px/);
  assert.match(css, /\.atelier-welcome[\s\S]*?grid-column:\s*1/);
  assert.match(css, /\.atelier-start-section[\s\S]*?grid-column:\s*2/);
  assert.match(css, /\.atelier-bottom-row[\s\S]*?grid-row:\s*2/);
  assert.match(css, /\.atelier-empty-project[\s\S]*?min-height:\s*52px/);
});

test("compact launcher honors reduced-motion preferences", () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /\.atelier-home \.atelier-start-card[\s\S]*?transition:\s*none/);
});
