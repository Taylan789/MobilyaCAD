import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/App.css", import.meta.url), "utf8");

test("scene empty state gets a restrained technical desktop surface", () => {
  assert.match(css, /\.studio-tree-empty\s*\{[\s\S]*?background-image:[\s\S]*?background-size:\s*18px 18px/);
  assert.match(css, /\.studio-tree-empty > button\s*\{[\s\S]*?min-height:\s*34px/);
});

test("scene empty state remains motion-safe and forced-colors legible", () => {
  assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*?\.studio-tree-empty[\s\S]*?transition:\s*none !important/);
  assert.match(css, /forced-colors:\s*active[\s\S]*?\.studio-tree-empty[\s\S]*?background-image:\s*none !important[\s\S]*?border:\s*1px dashed CanvasText/);
});
