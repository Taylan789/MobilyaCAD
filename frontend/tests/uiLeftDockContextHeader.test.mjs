import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const headerStart = app.indexOf('<SidebarHeader className="cad-sidebar-header">');
const headerEnd = app.indexOf("</SidebarHeader>", headerStart);
const header = headerStart >= 0 && headerEnd >= 0
  ? app.slice(headerStart, headerEnd + "</SidebarHeader>".length)
  : "";

test("the left dock header follows the active library or scene destination", () => {
  assert.notEqual(header, "");
  assert.match(header, /leftPanelMode === "catalog" \? <Package \/> : <Layers3 \/>/);
  assert.match(header, /leftPanelMode === "catalog" \? "Mobilya Kütüphanesi" : "Sahne Ağacı"/);
  assert.match(header, /leftPanelMode === "catalog" \? "ÖLÇÜ VARYANTLI MODELLER" : "NESNE VE PARÇA AĞACI"/);
  assert.match(header, /leftPanelMode === "catalog" \? furnitureCatalog\.length : furniture\.length/);
});

test("catalog search is only rendered in library mode and scene search remains independent", () => {
  assert.match(header, /leftPanelMode === "catalog" && \([\s\S]*?id="cad-catalog-search"/);
  assert.doesNotMatch(header, /id="cad-scene-search"/);
  assert.match(app, /id="cad-scene-search"[\s\S]*?value=\{sceneSearch\}[\s\S]*?setSceneSearch\(event\.target\.value\)/);
});
