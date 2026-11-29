import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const stylesheet = readFileSync(
  new URL("../src/styles/cad-viewport-toolbar.css", import.meta.url),
  "utf8",
);
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");

test("the visible dock labels belong to the existing working collapse controls", () => {
  assert.match(app, /studio-panel-toggle__label" aria-hidden="true">SOL PANEL/);
  assert.match(app, /studio-panel-toggle__label" aria-hidden="true">ÖZELLİKLER/);
  assert.match(app, /setLeftDockCollapsed\(\(current\) => !current\)/);
  assert.match(app, /setInspectorCollapsed\(\(current\) => !current\)/);
});

test("wide viewport toolbars show concise dock-purpose labels", () => {
  assert.match(stylesheet, /\.studio-panel-tools \.studio-panel-toggle__label\s*\{\s*display:\s*none !important;/);
  assert.match(stylesheet, /@container cad-viewport-toolbar \(min-width:\s*821px\)[\s\S]*?\.studio-panel-tools \.studio-panel-toggle__label\s*\{[\s\S]*?display:\s*inline !important/);
  assert.match(stylesheet, /\.studio-panel-tools button\.studio-panel-toggle\s*\{[\s\S]*?width:\s*auto !important/);
});

test("compact viewport toolbars retain icon-only dock targets", () => {
  assert.match(stylesheet, /@container cad-viewport-toolbar \(max-width:\s*820px\)[\s\S]*?width:\s*32px !important/);
  assert.match(stylesheet, /@container cad-viewport-toolbar \(max-width:\s*820px\)[\s\S]*?\.studio-panel-tools \.studio-panel-toggle__label\s*\{\s*display:\s*none !important;/);
});
