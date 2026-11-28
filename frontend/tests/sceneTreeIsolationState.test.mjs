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
const workbenchCss = readFileSync(
  resolve(frontendRoot, "src/styles/workbench.css"),
  "utf8"
);

test("scene isolation exclusions use a distinct steel state", () => {
  assert.match(app, /is-isolated-out/);
  assert.match(
    graphiteCss,
    /\.cad-app \.studio-tree-object\.is-isolated-out \.studio-tree-object-select\s*\{[^}]*border-style:\s*dotted/s
  );
  assert.match(
    graphiteCss,
    /\.cad-app \.studio-tree-object\.is-isolated-out \.studio-tree-visibility-toggle,[\s\S]*?background:\s*rgba\(111,\s*155,\s*181,\s*\.1\)/
  );
  assert.match(
    workbenchCss,
    /\.studio-tree-visibility-toggle\.is-hidden\s*\{[^}]*color:\s*#c39470/s
  );
});

test("isolation-excluded rows remain legible in forced-colors mode", () => {
  assert.match(
    graphiteCss,
    /@media\s*\(forced-colors:\s*active\)[\s\S]*?\.studio-tree-object\.is-isolated-out[\s\S]*?color:\s*CanvasText/
  );
  assert.match(
    graphiteCss,
    /\.studio-tree-object\.is-isolated-out \.studio-tree-object-select\s*\{[^}]*opacity:\s*1\s*!important/s
  );
});
