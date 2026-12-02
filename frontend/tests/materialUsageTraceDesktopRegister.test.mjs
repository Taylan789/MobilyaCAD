import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/production/MaterialCatalogManager.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/components/production/MaterialCatalogUsageTrace.css", import.meta.url),
  "utf8",
);

test("wide material usage rows align the real furniture, part and source fields", () => {
  const desktop = styles.slice(styles.lastIndexOf("@container material-catalog (min-width: 721px)"));
  assert.match(desktop, /grid-template-columns:\s*minmax\(0, 1\.15fr\) minmax\(0, 1fr\) minmax\(0, \.8fr\)/);
  assert.match(desktop, /min-height:\s*38px/);
  assert.match(desktop, /\.mc-material-card__locations li button > span\s*\{[^}]*grid-column:\s*1/s);
  assert.match(desktop, /\.mc-material-card__locations li button > strong\s*\{[^}]*grid-column:\s*2/s);
  assert.match(desktop, /\.mc-material-card__locations li button > small\s*\{[^}]*grid-column:\s*3/s);
  assert.match(component, /<span>\{usage\.furnitureName\}<\/span>\s*<strong>\{usage\.partName\}<\/strong>\s*<small>\{usage\.sourceLabel\}<\/small>/);
});

test("long source labels truncate on desktop while narrow catalog rows remain stacked", () => {
  const desktop = styles.slice(styles.lastIndexOf("@container material-catalog (min-width: 721px)"));
  assert.match(desktop, /\.mc-material-card__locations li button > small\s*\{[^}]*overflow:\s*hidden;[^}]*text-overflow:\s*ellipsis;[^}]*white-space:\s*nowrap;/s);
  const narrowStart = styles.indexOf("@container material-catalog (max-width: 560px)");
  const desktopStart = styles.lastIndexOf("@container material-catalog (min-width: 721px)");
  const narrow = styles.slice(narrowStart, desktopStart);
  assert.ok(narrowStart >= 0 && desktopStart > narrowStart);
  assert.match(narrow, /grid-template-columns:\s*minmax\(0, 1fr\)/);
  assert.match(narrow, /min-height:\s*48px/);
});

test("material usage navigation and accessibility contracts remain unchanged", () => {
  assert.match(component, /onClick=\{\(\) => onSelectUsage\(usage\.furnitureId, usage\.partId \?\? null\)\}/);
  assert.match(styles, /\.mc-material-card__locations li button:focus-visible/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /forced-colors:\s*active/);
  assert.match(styles, /color:\s*CanvasText/);
});
