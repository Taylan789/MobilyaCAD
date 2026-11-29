import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(
  new URL("../src/App.tsx", import.meta.url),
  "utf8",
);
const main = readFileSync(
  new URL("../src/main.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/styles/workspace-layout.css", import.meta.url),
  "utf8",
);
const marker = "UI-SCENE-TREE-SEARCH-EMPTY-STATE-001";
const delivery = styles.slice(styles.indexOf(marker));

test("the scene tree keeps a genuine empty scene separate from a filtered no-match state", () => {
  assert.match(app, /furniture\.length === 0 \? \([\s\S]*?className="studio-tree-empty"/);
  assert.match(app, /filteredSceneFurniture\.length === 0 \? \([\s\S]*?className="studio-tree-empty studio-tree-empty-search" role="status"/);
  assert.match(app, /onClick=\{\(\) => setSceneSearch\("+"\)\}>Aramayı temizle<\/button>/);
});

test("the compact search-empty register is loaded with the existing workspace layout", () => {
  assert.match(main, /import ["']\.\/styles\/workspace-layout\.css["']/);
  assert.ok(delivery.startsWith(marker));
  assert.match(delivery, /\.cad-app \.studio-tree-empty-search\s*\{[^}]*display: grid !important/s);
  assert.match(delivery, /grid-template-columns: 24px minmax\(0, 1fr\)/);
  assert.match(delivery, /\.studio-tree-empty-search > svg\s*\{[^}]*grid-row: 1 \/ span 2/s);
  assert.match(delivery, /\.studio-tree-empty-search > button\s*\{[^}]*grid-column: 2/s);
});

test("the 761–900px desktop tier keeps the icon, copy and real clear-search action compact", () => {
  const compact = delivery.split("@media (min-width: 761px) and (max-width: 900px)")[1]?.split("@media")[0] ?? "";
  assert.match(compact, /grid-template-columns: 20px minmax\(0, 1fr\)/);
  assert.match(compact, /font-size: 7\.5px !important/);
  assert.match(compact, /min-height: 28px !important/);
});

test("the no-match state respects reduced motion and Windows forced colors", () => {
  assert.match(delivery, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?transition: none !important/);
  assert.match(delivery, /@media \(forced-colors: active\)[\s\S]*?background: Canvas !important/);
  assert.match(delivery, /border-left: 2px solid Highlight !important/);
  assert.match(delivery, /color: ButtonText !important/);
});
