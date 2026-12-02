import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const frontendRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const app = readFileSync(resolve(frontendRoot, "src/App.tsx"), "utf8");
const graphiteCss = readFileSync(
  resolve(frontendRoot, "src/styles/cad-graphite-workspace-001.css"),
  "utf8"
);

test("production cut list keeps the Part identity column pinned during horizontal inspection", () => {
  assert.match(app, /<table className="cad-dock-table">/);
  assert.match(
    graphiteCss,
    /\.cad-app \.cad-bottom-dock \.cad-dock-table thead th:first-child,[\s\S]*?\.cad-app \.cad-bottom-dock \.cad-dock-table tbody td:first-child\s*\{[^}]*position:\s*sticky\s*!important;[^}]*left:\s*0\s*!important/s
  );
  assert.match(
    graphiteCss,
    /\.cad-app \.cad-bottom-dock \.cad-dock-table thead th:first-child\s*\{[^}]*z-index:\s*4\s*!important/s
  );
});

test("cut-list headers stay visible while scrolling the production register", () => {
  assert.match(
    graphiteCss,
    /\.cad-app \.cad-bottom-dock \.cad-dock-table thead th\s*\{[^}]*position:\s*sticky\s*!important;[^}]*top:\s*0\s*!important/s
  );
  assert.match(
    graphiteCss,
    /\.cad-app \.cad-bottom-dock \.cad-dock-table-wrap\s*\{[^}]*overscroll-behavior:\s*contain\s*!important/
  );
});

test("millimetre and quantity columns remain numeric, aligned, and source-backed", () => {
  assert.match(
    app,
    /<th>EN<\/th><th>BOY<\/th><th>KALINLIK<\/th><th>ADET<\/th>/
  );
  assert.match(
    app,
    /<td>\{part\.width\} mm<\/td><td>\{part\.length\} mm<\/td><td>\{part\.thickness\} mm<\/td><td>\{part\.quantity\}<\/td>/
  );
  assert.match(
    graphiteCss,
    /\.cad-app \.cad-bottom-dock \.cad-dock-table thead th:nth-child\(3\)[\s\S]*?text-align:\s*right\s*!important;[\s\S]*?font-variant-numeric:\s*tabular-nums/s
  );
});

test("production register retains reduced-motion and forced-colors support", () => {
  assert.match(
    graphiteCss,
    /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.cad-app \.cad-bottom-dock \.cad-dock-table tbody tr\s*\{[^}]*transition:\s*none\s*!important/s
  );
  assert.match(
    graphiteCss,
    /@media\s*\(forced-colors:\s*active\)[\s\S]*?\.cad-app \.cad-bottom-dock \.cad-dock-table tbody td:first-child[\s\S]*?background:\s*Canvas\s*!important/s
  );
});


test("production register rules stay before the scene-parent contract block", () => {
  const registerIndex = graphiteCss.indexOf("/* UI-PRODUCTION-CUTLIST-REGISTER-001");
  const sceneContextIndex = graphiteCss.indexOf("/* UI-SCENE-TREE-PARENT-CONTEXT-001");
  assert.ok(registerIndex >= 0, "production register block is present");
  assert.ok(sceneContextIndex >= 0, "scene context block is present");
  assert.ok(registerIndex < sceneContextIndex, "register rules must not leak into the scene-context CSS contract");
});
