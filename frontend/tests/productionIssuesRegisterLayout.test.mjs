import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/ui-production-dock-empty-state-001.css", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");

test("the production issue register keeps the existing live issue data contract", () => {
  assert.match(app, /import "\.\/styles\/ui-production-dock-empty-state-001\.css";/);
  assert.match(app, /\.\.\.projectProduction\.errors[\s\S]*?\.\.\.projectProduction\.blockedFurniture[\s\S]*?\.\.\.projectProduction\.unsupportedFurniture/);
  assert.match(app, /<b>\{issue\.furnitureName\}<\/b>\s*<span>\{issue\.reason\}<\/span>/);
});

test("desktop production issues read as a two-column technical register", () => {
  assert.match(css, /\.cad-app \.cad-dock-issues\s*\{[^}]*display:\s*grid/);
  assert.match(css, /\.cad-app \.cad-dock-issue\s*\{[^}]*grid-template-columns:\s*minmax\(132px,\s*\.38fr\)\s+minmax\(0,\s*1fr\)/);
  assert.match(css, /\.cad-app \.cad-dock-issue b\s*\{[^}]*text-overflow:\s*ellipsis/);
  assert.match(css, /\.cad-app \.cad-dock-issue span\s*\{[^}]*overflow-wrap:\s*anywhere/);
});

test("a narrow production dock stacks issue names and reasons without hiding either", () => {
  assert.match(css, /@container cad-production-dock \(max-width:\s*560px\)[\s\S]*?\.cad-app \.cad-dock-issue\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(css, /@container cad-production-dock \(max-width:\s*560px\)[\s\S]*?\.cad-app \.cad-dock-issue b\s*\{[^}]*white-space:\s*normal/);
});

test("production issue rows preserve reduced-motion and forced-colors accessibility", () => {
  assert.match(css, /@media \(prefers-reduced-motion:\s*reduce\)[\s\S]*?\.cad-app \.cad-dock-issue[\s\S]*?transition:\s*none/);
  assert.match(css, /@media \(forced-colors:\s*active\)[\s\S]*?\.cad-app \.cad-dock-issue[\s\S]*?background:\s*Canvas/);
});
