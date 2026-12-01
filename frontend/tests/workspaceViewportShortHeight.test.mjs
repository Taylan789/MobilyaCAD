import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/workspace-viewport-fit.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");

const marker = "/* UI-WORKSPACE-VIEWPORT-HEIGHT-FIT-001";
const start = css.indexOf(marker);
const density = start >= 0 ? css.slice(start) : "";

test("standard-height desktop rule gives the central 3D stage more vertical room", () => {
  assert.ok(start >= 0, "expected the named desktop viewport-height rule");
  assert.match(density, /@media\\s*\\(min-width:\\s*1101px\\)\\s*and\\s*\\(max-height:\\s*820px\\)/);
  assert.match(density, /\\.cad-app\\s*\\{[^}]*grid-template-rows:\\s*50px minmax\\(0,\\s*1fr\\) 24px/s);
  assert.match(density, /\\.cad-viewport-toolbar\\s*\\{[^}]*min-height:\\s*42px[^}]*height:\\s*42px/s);
  assert.match(density, /\\.cad-workspace-content\\s*\\{[^}]*padding-block:\\s*6px/s);
});

test("the compact rule preserves existing minimum control heights and live dock selectors", () => {
  assert.match(density, /\\.cad-inspector-header\\s*\\{[^}]*min-height:\\s*42px/);
  assert.match(density, /\\.cad-inspector-tab-list\\s*\\{[^}]*min-height:\\s*39px/);
  assert.match(density, /\\.cad-search input,\\s*\\n\\s*\\.studio-tree-search\\s*\\{[^}]*min-height:\\s*34px/);
  for (const selector of ["cad-topbar", "studio-workspace-heading", "cad-viewport-toolbar", "cad-workspace-content", "cad-inspector-header", "cad-sidebar-header"]) {
    assert.ok(app.includes(selector), `expected the existing ${selector} workbench element`);
  }
});

test("1440px-wide taller desktops keep the default viewport fit and reduced-motion support", () => {
  assert.match(density, /@media\\s*\\(min-width:\\s*1101px\\)\\s*and\\s*\\(max-height:\\s*820px\\)/);
  assert.match(css, /@media\\s*\\(prefers-reduced-motion:\\s*reduce\\)/);
  assert.doesNotMatch(density, /animation(?:-duration)?\\s*:/);
});
