import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(
  new URL("../src/styles/cad-graphite-workspace-001.css", import.meta.url),
  "utf8",
);
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const marker = "/* UI-SCENE-TREE-CONTAINER-DENSITY-001";
const feature = css.slice(css.indexOf(marker));

test("scene hierarchy responds to the actual scene dock width", () => {
  assert.ok(feature.startsWith(marker));
  assert.match(
    feature,
    /\.studio-scene-tree\s*\{[^}]*container-name:\s*cad-scene-tree;[^}]*container-type:\s*inline-size;/s,
  );
  assert.match(feature, /@container\s+cad-scene-tree\s+\(max-width:\s*204px\)/);
  assert.match(
    feature,
    /@container\s+cad-scene-tree\s+\(min-width:\s*205px\)\s+and\s+\(max-width:\s*228px\)/,
  );
});

test("narrow object rows keep names and material provenance readable", () => {
  assert.match(
    feature,
    /\.studio-tree-object-row\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+25px\s+25px/s,
  );
  assert.match(
    feature,
    /\.studio-tree-object-select\s*>\s*span\s*>\s*strong\s*\{[^}]*white-space:\s*normal/s,
  );
  assert.match(
    feature,
    /\.studio-tree-material-line\s*\{[^}]*flex-wrap:\s*wrap/s,
  );
  assert.match(
    feature,
    /\.studio-tree-material-name\s*\{[^}]*white-space:\s*normal/s,
  );
});

test("nested Part metadata wraps without removing visibility or disclosure controls", () => {
  assert.match(
    feature,
    /\.studio-tree-part-name\s*\{[^}]*white-space:\s*normal/s,
  );
  assert.match(
    feature,
    /\.studio-tree-part-material\s*\{[^}]*flex-wrap:\s*wrap/s,
  );
  assert.match(
    app,
    /className=\{isHidden \? "studio-tree-visibility-toggle is-hidden" : "studio-tree-visibility-toggle"\}/,
  );
  assert.match(app, /aria-pressed=\{!isHidden\}/);
  assert.match(app, /aria-expanded=\{isExpanded\}/);
  assert.doesNotMatch(
    feature,
    /studio-tree-(?:visibility-toggle|disclosure)[^{]*\{[^}]*display:\s*none/s,
  );
});

test("adaptive tree layout keeps reduced-motion and forced-colors support", () => {
  assert.match(
    feature,
    /prefers-reduced-motion:\s*reduce[\s\S]*?studio-tree-object-select[\s\S]*?transition:\s*none/s,
  );
  assert.match(
    feature,
    /forced-colors:\s*active[\s\S]*?studio-tree-visibility-toggle[\s\S]*?border-color:\s*CanvasText/s,
  );
});
