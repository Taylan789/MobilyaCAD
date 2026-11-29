import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const frontendRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const layoutCss = readFileSync(
  resolve(frontendRoot, "src/components/production/MaterialCatalogManagerContainerLayout.css"),
  "utf8"
);

test("material editor form density follows the editor's own width on wide desktop", () => {
  assert.match(
    layoutCss,
    /\.mc-material-library__editor\s*\{[^}]*container-name:\s*material-editor;[^}]*container-type:\s*inline-size;/s
  );
  assert.match(
    layoutCss,
    /@container material-catalog \(min-width:\s*961px\)\s*\{\s*@container material-editor \(min-width:\s*420px\)/s
  );
  assert.match(
    layoutCss,
    /\.mc-material-library__editor form\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/s
  );
});

test("material preview and form actions retain the full editor width", () => {
  assert.match(layoutCss, /\.mc-material-library__editor-heading\s*,[\s\S]*?\.mc-material-library__form-actions\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/s);
  assert.match(layoutCss, /\.mc-material-library__draft-preview\s*,[\s\S]*?\.mc-material-library__error\s*,[\s\S]*?\.mc-material-library__form-actions\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/s);
});
