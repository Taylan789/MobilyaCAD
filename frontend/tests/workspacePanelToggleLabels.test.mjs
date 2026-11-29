import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const main = readFileSync(new URL("../src/main.tsx", import.meta.url), "utf8");
const styles = readFileSync(
  new URL("../src/styles/cad-viewport-toolbar.css", import.meta.url),
  "utf8",
);

test("desktop viewport panel toggles show the dock purpose beside each icon", () => {
  assert.match(
    app,
    /aria-controls="cad-left-dock"[\\s\\S]*?<PanelLeft \\/><span className="studio-panel-toggle__label" aria-hidden="true">SOL PANEL<\\/span>/,
  );
  assert.match(
    app,
    /aria-controls="cad-inspector"[\\s\\S]*?<PanelRight \\/><span className="studio-panel-toggle__label" aria-hidden="true">ÖZELLİKLER<\\/span>/,
  );
});

test("panel labels retain the existing accessible collapse state and real handlers", () => {
  assert.match(app, /aria-pressed={!leftDockCollapsed} aria-expanded={!leftDockCollapsed} aria-controls="cad-left-dock"/);
  assert.match(app, /aria-pressed={!inspectorCollapsed} aria-expanded={!inspectorCollapsed} aria-controls="cad-inspector"/);
  assert.match(app, /setLeftDockCollapsed\\(\\(current\\) => !current\\)/);
  assert.match(app, /setInspectorCollapsed\\(\\(current\\) => !current\\)/);
});

test("the responsive dock-label rules are loaded by the real CAD entry point", () => {
  assert.match(main, /import ['"]\\.\\/styles\\/cad-viewport-toolbar\\.css['"]/);
  assert.match(styles, /container-name:\\s*cad-viewport-toolbar/);
});

test("wide viewport toolbars show dock-purpose labels when there is room", () => {
  assert.match(styles, /\\.studio-panel-tools \\.studio-panel-toggle__label\\s*\\{\\s*display:\\s*none !important;/);
  assert.match(styles, /@container cad-viewport-toolbar \\(min-width:\\s*821px\\)[\\s\\S]*?\\.studio-panel-tools \\.studio-panel-toggle__label\\s*\\{[\\s\\S]*?display:\\s*inline !important/);
  assert.match(styles, /@container cad-viewport-toolbar \\(min-width:\\s*821px\\)[\\s\\S]*?width:\\s*auto !important/);
});

test("compact viewport toolbars retain icon-only dock targets and visible focus", () => {
  assert.match(styles, /@container cad-viewport-toolbar \\(max-width:\\s*820px\\)[\\s\\S]*?width:\\s*32px !important/);
  assert.match(styles, /@container cad-viewport-toolbar \\(max-width:\\s*820px\\)[\\s\\S]*?\\.studio-panel-tools \\.studio-panel-toggle__label\\s*\\{\\s*display:\\s*none !important;/);
  assert.match(styles, /\\.studio-panel-tools button:focus-visible/);
  assert.match(styles, /@media \\(forced-colors: active\\)[\\s\\S]*?color:\\s*ButtonText/);
});
