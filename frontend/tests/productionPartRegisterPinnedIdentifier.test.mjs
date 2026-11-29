import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const styles = readFileSync(
  new URL("../src/styles/cad-graphite-workspace-001.css", import.meta.url),
  "utf8",
);

test("the production register renders the real Part identity and dimensions", () => {
  assert.match(app, /import ["']\.\/styles\/cad-graphite-workspace-001\.css["']/);
  assert.match(
    app,
    /className="cad-dock-table-wrap"><table className="cad-dock-table"><thead><tr><th>PARÇA<\/th><th>MOBİLYA<\/th><th>EN<\/th><th>BOY<\/th><th>KALINLIK<\/th><th>ADET<\/th><th>MALZEME<\/th>/,
  );
  assert.match(
    app,
    /productionParts\.slice\(0, 80\)\.map\(\(part\) => <tr key=\{part\.id\}><td><strong>\{part\.name\}<\/strong><\/td>/,
  );
});

test("desktop horizontal scanning pins the Part identifier, not production data", () => {
  assert.match(styles, /UI-PRODUCTION-PART-IDENTIFIER-PIN-001/);
  assert.match(
    styles,
    /@media \(min-width: 761px\)[\s\S]*?\.cad-app \.cad-dock-table th:first-child,[\s\S]*?position: sticky !important;[\s\S]*?left: 0 !important;/,
  );
  assert.match(
    styles,
    /\.cad-app \.cad-dock-table th:first-child\s*\{[\s\S]*?z-index: 5 !important;/,
  );
  assert.match(
    styles,
    /\.cad-app \.cad-dock-table td:first-child\s*\{[\s\S]*?z-index: 2 !important;/,
  );
});

test("compact desktop and forced-colors keep the pinned identifier legible", () => {
  assert.match(styles, /@media \(min-width: 761px\) and \(max-width: 1100px\)/);
  assert.match(
    styles,
    /@media \(forced-colors: active\)[\s\S]*?border-right: 1px solid CanvasText !important;[\s\S]*?background: Canvas !important;/,
  );
});
