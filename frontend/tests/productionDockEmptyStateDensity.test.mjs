import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const styles = readFileSync(
  new URL("../src/styles/ui-production-dock-empty-state-001.css", import.meta.url),
  "utf8",
);

test("the production issues tab keeps its real waiting and clear states", () => {
  assert.match(app, /ui-production-dock-empty-state-001\.css/);
  assert.match(app, /cad-dock-empty cad-dock-empty--waiting" role="status"/);
  assert.match(app, /cad-dock-empty cad-dock-empty--clear" role="status"/);
  assert.match(app, /Üretim kontrolleri, sahneye mobilya eklendiğinde burada görünür\./);
  assert.match(app, /Mevcut üretim hesabında engel veya kapsam uyarısı yok\./);
});

test("desktop waiting and clear states use a compact two-column register", () => {
  const density = styles.slice(styles.indexOf("UI-PRODUCTION-DOCK-EMPTY-DENSITY-002"));
  assert.ok(density.length > 0, "the desktop density rules must be present");
  assert.match(density, /@media \(min-width: 761px\)/);
  assert.match(density, /min-height:\s*72px/);
  assert.match(density, /grid-template-columns:\s*minmax\(112px, 140px\)\s+minmax\(0, 1fr\)/);
  assert.match(density, /grid-column:\s*1;\s*grid-row:\s*1 \/ span 2/);
  assert.match(density, /grid-column:\s*2;\s*grid-row:\s*1/);
  assert.match(density, /grid-column:\s*2;\s*grid-row:\s*2/);
});

test("compact-height, narrow-screen, reduced-motion and high-contrast behavior remain supported", () => {
  assert.match(styles, /@media \(min-width: 761px\) and \(max-height: 820px\)/);
  assert.match(styles, /min-height:\s*62px/);
  assert.match(styles, /@media \(max-width: 700px\)/);
  assert.match(styles, /min-height:\s*88px/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /forced-colors:\s*active/);
});
