import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/cad-production-dock-collapse-001.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");

test("production material rows become a multi-column register when the dock has room", () => {
  assert.match(css, /\.cad-bottom-dock\s*\{[^}]*container-type:\s*inline-size;[^}]*container-name:\s*cad-production-dock;/s);
  assert.match(
    css,
    /@container\s+cad-production-dock\s*\(min-width:\s*561px\)[\s\S]*?\.cad-app\s+\.cad-dock-materials\s*\{[^}]*display:\s*grid\s*!important;[^}]*grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(min\(100%,\s*220px\),\s*1fr\)\)\s*!important;[^}]*overflow:\s*visible\s*!important;/s
  );
  assert.match(
    css,
    /@container\s+cad-production-dock\s*\(min-width:\s*561px\)[\s\S]*?\.cad-app\s+\.cad-dock-materials\s*>\s*div\s*\{[^}]*min-width:\s*0\s*!important;/s
  );
});

test("narrow production docks keep material rows readable in one column", () => {
  assert.match(
    css,
    /@container\s+cad-production-dock\s*\(max-width:\s*560px\)[\s\S]*?\.cad-app\s+\.cad-dock-materials\s*\{[^}]*display:\s*grid\s*!important;[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s*!important;/s
  );
  assert.match(
    css,
    /@container\s+cad-production-dock\s*\(max-width:\s*560px\)[\s\S]*?overflow-wrap:\s*anywhere;/s
  );
});

test("the grid continues to render the existing live material collection and its real labels", () => {
  const start = app.indexOf('bottomPanelTab === "materials" && (materials.length > 0 ?');
  assert.notEqual(start, -1, "expected the existing populated materials view");
  const materialTab = app.slice(start, start + 600);
  assert.match(materialTab, /materials\.slice\(0,\s*12\)\.map\(\(material\)\s*=>/);
  assert.match(materialTab, /material\.name/);
  assert.match(materialTab, /material\.decor/);
});
