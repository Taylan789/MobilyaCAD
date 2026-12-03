import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const frontendRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const app = readFileSync(resolve(frontendRoot, "src/App.tsx"), "utf8");
const css = readFileSync(
  resolve(frontendRoot, "src/styles/cad-graphite-workspace-001.css"),
  "utf8"
);

test("active scene path is derived from the existing selected Part", () => {
  assert.match(
    app,
    /className=\{selectedFurnitureId === item\.id && selectedPartId === part\.id \? "studio-tree-part selected" : "studio-tree-part"\}/
  );
  assert.match(
    css,
    /UI-SCENE-TREE-ACTIVE-PATH-001[\s\S]*?@supports selector\(\.studio-tree-object:has\(> \.studio-tree-object-parts > \.studio-tree-part\.selected\)\)/
  );
});

test("the owning furniture branch is visibly connected to its selected child Part", () => {
  assert.match(
    css,
    /\.cad-app \.studio-tree-object:has\(> \.studio-tree-object-parts > \.studio-tree-part\.selected\)[\s\S]*?> \.studio-tree-object-parts\s*\{[^}]*border-left-color:\s*#91b4ca/s
  );
  assert.match(
    css,
    /\.cad-app \.studio-tree-object:has\(> \.studio-tree-object-parts > \.studio-tree-part\.selected\)[\s\S]*?> \.studio-tree-part\.selected\s*\{[^}]*box-shadow:\s*inset 2px 0 0 #b2d1e2/s
  );
});

test("part connector markers remain present and follow the active steel accent", () => {
  assert.match(css, /\.studio-tree-part-line::after\s*\{[^}]*border-radius:\s*50%/s);
  assert.match(
    css,
    /\.studio-tree-part\.selected\s*\.studio-tree-part-line\s*\{[^}]*background:\s*#b2d1e2/s
  );
});

test("active hierarchy styling supports reduced motion and Windows forced colors", () => {
  assert.match(
    css,
    /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.studio-tree-part-line[\s\S]*?transition:\s*none\s*!important/
  );
  assert.match(
    css,
    /@media\s*\(forced-colors:\s*active\)[\s\S]*?\.studio-tree-part-line::after[\s\S]*?background:\s*Canvas/
  );
  assert.match(
    css,
    /@media\s*\(forced-colors:\s*active\)[\s\S]*?border-left-color:\s*Highlight/
  );
});
