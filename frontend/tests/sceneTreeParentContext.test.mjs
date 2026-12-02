import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(
  new URL("../src/styles/cad-graphite-workspace-001.css", import.meta.url),
  "utf8",
);
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const marker = "/* UI-SCENE-TREE-PARENT-CONTEXT-001";
const start = css.indexOf(marker);
const nextFeature = css.indexOf("/* UI-SCENE-TREE-ACTIVE-PATH-001", start + marker.length);
const feature = css.slice(start, nextFeature === -1 ? undefined : nextFeature);

test("a selected child Part reveals only its owning furniture context row", () => {
  assert.ok(feature.startsWith(marker));
  assert.match(
    feature,
    /\.studio-tree-object:has\(>\s*\.studio-tree-object-parts\s*>\s*\.studio-tree-part\.selected\)/,
  );
  assert.match(feature, /\.studio-tree-object-select:not\(\.selected\)/);
  assert.match(feature, /box-shadow:\s*inset 2px 0 0 #91b4ca/);
  assert.match(
    app,
    /className=\{selectedFurnitureId === item\.id && selectedPartId === part\.id \? "studio-tree-part selected" : "studio-tree-part"\}/,
  );
});

test("whole-furniture selection remains the distinct selected state", () => {
  assert.match(
    app,
    /className=\{"studio-tree-object-select" \+ \(selectedFurnitureId === item\.id && !selectedPartId \? " selected" : ""\)\}/,
  );
  assert.match(feature, /studio-tree-object-select:not\(\.selected\)/);
  assert.doesNotMatch(feature, /studio-tree-object-select\.selected\s*\{/);
});

test("the owner context remains legible in forced-colors mode without adding motion", () => {
  assert.match(feature, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(feature, /border-inline-start:\s*2px solid Highlight/);
  assert.match(feature, /color:\s*CanvasText/);
  assert.doesNotMatch(feature, /(?:transition|animation)\s*:/);
});
