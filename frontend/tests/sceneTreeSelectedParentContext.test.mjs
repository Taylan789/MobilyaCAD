import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const frontendRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [app, css] = await Promise.all([
  readFile(resolve(frontendRoot, "src/App.tsx"), "utf8"),
  readFile(resolve(frontendRoot, "src/styles/workbench.css"), "utf8"),
]);

const parentContextSelector =
  ".studio-tree-object:has(> .studio-tree-object-parts > .studio-tree-part.selected)";

test("scene tree keeps a real parent/Part hierarchy for selection context", () => {
  assert.match(app, /className="studio-tree-object-row"/);
  assert.match(app, /className="studio-tree-object-parts"/);
  assert.match(app, /selectedPartId === part\.id \? "studio-tree-part selected"/);
});

test("selected child Part gives only its containing furniture row a softer context state", () => {
  assert.ok(css.includes(parentContextSelector));
  assert.match(
    css,
    /\.studio-tree-object:has\(> \.studio-tree-object-parts > \.studio-tree-part\.selected\)\s*> \.studio-tree-object-row\s*> \.studio-tree-object-select\s*\{/
  );
  assert.match(css, /rgba\(66, 102, 125, \.16\)/);
  assert.match(css, /inset 2px 0 0 rgba\(142, 181, 206, \.58\)/);
});

test("selected Part keeps its stronger existing selection treatment", () => {
  assert.match(css, /\.studio-tree-part\.selected\s*\{/);
  assert.match(css, /background: rgba\(64, 94, 113, \.34\) !important/);
  assert.match(css, /box-shadow: inset 2px 0 0 #8eb5ce !important/);
});

test("parent context remains perceivable in Windows forced-colors mode", () => {
  assert.match(css, /@media \(forced-colors: active\)\s*\{[\s\S]*?CanvasText/);
  assert.match(css, /border-left-color: Highlight !important/);
});
