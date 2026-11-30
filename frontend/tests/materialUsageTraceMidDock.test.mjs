import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const stylesheet = readFileSync(
  new URL("../src/components/production/MaterialCatalogUsageTrace.css", import.meta.url),
  "utf8",
);
const containerLayout = readFileSync(
  new URL("../src/components/production/MaterialCatalogManagerContainerLayout.css", import.meta.url),
  "utf8",
);

test("medium material docks get a dedicated 561–720px usage-row layout", () => {
  assert.match(containerLayout, /\.mc-material-library\s*\{[^}]*container-name:\s*material-catalog;[^}]*container-type:\s*inline-size;/s);
  assert.match(stylesheet, /@container material-catalog \(min-width: 561px\) and \(max-width: 720px\)/);
});

test("medium usage rows preserve furniture and Part identity while allowing source provenance to wrap", () => {
  const start = stylesheet.indexOf("UI-MATERIAL-USAGE-TRACE-MID-DOCK-001");
  assert.notEqual(start, -1, "the medium-width rule must be present");
  const rule = stylesheet.slice(start);

  assert.match(rule, /min-height:\s*44px/);
  assert.match(rule, /grid-template-columns:\s*minmax\(0, 1\.15fr\) minmax\(0, 1fr\)/);
  assert.match(rule, /li button > span\s*\{[^}]*grid-column:\s*1;[^}]*text-overflow:\s*ellipsis/s);
  assert.match(rule, /li button > strong\s*\{[^}]*grid-column:\s*2;[^}]*text-overflow:\s*ellipsis/s);
  assert.match(rule, /li button > small\s*\{[^}]*grid-column:\s*1 \/ -1;[^}]*overflow-wrap:\s*anywhere;[^}]*white-space:\s*normal/s);
});

test("existing narrow and wide usage-row breakpoints remain intact", () => {
  assert.match(stylesheet, /@container material-catalog \(max-width: 560px\)/);
  assert.match(stylesheet, /@container material-catalog \(min-width: 721px\)/);
});

test("usage trace keeps keyboard focus and accessibility fallbacks", () => {
  assert.match(stylesheet, /\.mc-material-card__locations li button:focus-visible/);
  assert.match(stylesheet, /prefers-reduced-motion:\s*reduce/);
  assert.match(stylesheet, /forced-colors:\s*active/);
});
