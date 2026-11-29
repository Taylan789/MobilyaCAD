import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/styles/cad-viewport-toolbar.css", import.meta.url), "utf8");

test("viewport command rail measures the actual workspace toolbar container", () => {
  const toolbar = styles.match(/\.cad-viewport-toolbar\s*\{([^}]*)\}/)?.[1] ?? "";

  assert.match(toolbar, /container-name:\s*cad-toolbar/);
  assert.match(toolbar, /container-type:\s*inline-size/);
  assert.match(styles, /@container\s+cad-toolbar\s+\(min-width:\s*821px\)\s+and\s+\(max-width:\s*920px\)/);
  assert.match(styles, /@container\s+cad-toolbar\s+\(max-width:\s*820px\)/);
  assert.match(styles, /@container\s+cad-toolbar\s+\(max-width:\s*560px\)/);
});

test("compact command rail keeps real controls while removing only secondary visual labels", () => {
  const compact = styles.match(/@container\s+cad-toolbar\s+\(max-width:\s*820px\)\s*\{([\s\S]*?)\n\}/)?.[1] ?? "";

  assert.match(compact, /\.studio-viewport-actions \.studio-view-label[\s\S]*?display:\s*none/);
  assert.match(compact, /\.studio-panel-tools \.studio-panel-toggle__label[\s\S]*?display:\s*none/);
  assert.match(compact, /\.studio-transform-tools button[\s\S]*?font-size:\s*0/);
  assert.doesNotMatch(compact, /\.studio-transform-tools button\s*\{[^}]*display:\s*none/);
  assert.match(app, /studio-transform-tools" role="group" aria-label="Nesne dönüştürme"/);
  assert.match(app, /aria-label=\{leftDockCollapsed \? "Sol paneli göster" : "Sol paneli gizle"\}/);
  assert.match(app, /aria-label=\{inspectorCollapsed \? "Özellik panelini göster" : "Özellik panelini gizle"\}/);
});

test("the container-fit rail preserves reduced-motion and existing forced-colors fallbacks", () => {
  assert.match(styles, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(styles, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(styles, /\.studio-transform-tools button\[aria-pressed="true"\]/);
  assert.match(styles, /\.studio-panel-tools button\.studio-panel-toggle\[aria-expanded="true"\]/);
});
