import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const frontendRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const workspaceCss = readFileSync(
  resolve(frontendRoot, "src/styles/cad-graphite-workspace-001.css"),
  "utf8"
);
const appSource = readFileSync(resolve(frontendRoot, "src/App.tsx"), "utf8");

test("desktop viewport footer separates live scene, snap and module readouts", () => {
  const feature = workspaceCss.slice(
    workspaceCss.indexOf("UI-VIEWPORT-FOOTER-STATUS-REGISTER-001")
  );

  assert.match(feature, /\.cad-app \.studio-canvas-footer\s*\{[^}]*display:\s*grid/s);
  assert.match(
    feature,
    /grid-template-columns:\s*minmax\(0,\s*1fr\)\s+auto\s+minmax\(0,\s*1fr\)/
  );
  assert.match(feature, /span:nth-child\(2\)[^}]*border-left:\s*1px solid/);
  assert.match(feature, /span:last-child[^}]*border-left:\s*1px solid/);
  assert.match(feature, /span:not\(:first-child\)[\s\S]*?border-left-color:\s*CanvasText/);
  assert.match(feature, /font-variant-numeric:\s*tabular-nums/);
});

test("short desktop footer remains compact and forced-colors readable", () => {
  const feature = workspaceCss.slice(
    workspaceCss.indexOf("UI-VIEWPORT-FOOTER-STATUS-REGISTER-001")
  );

  assert.match(feature, /@media \(min-width: 821px\) and \(max-width: 900px\)/);
  assert.match(feature, /@media \(forced-colors: active\)[\s\S]*?\.studio-canvas-footer/);
  assert.match(feature, /backdrop-filter:\s*none/);
});

test("viewport footer continues to display real scene, snap and catalog counts", () => {
  assert.match(appSource, /SAHNE GÖRÜNÜMÜ/);
  assert.match(appSource, /GRID · SNAP 10 MM/);
  assert.match(
    appSource,
    /\{furniture\.length\}\s*\/\s*\{furnitureCatalog\.length\}\s*MODÜL/
  );
});
