import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const componentUrl = new URL("../src/components/production/MaterialCatalogManager.tsx", import.meta.url);
const styleUrl = new URL("../src/components/production/MaterialCatalogManagerRegisterMetrics.css", import.meta.url);

test("material inventory summary uses the compact technical register stylesheet", async () => {
  const [component, stylesheet] = await Promise.all([
    readFile(componentUrl, "utf8"),
    readFile(styleUrl, "utf8")
  ]);

  assert.match(component, /MaterialCatalogManagerRegisterMetrics\.css/);
  assert.match(stylesheet, /\.mc-material-library__metrics\s*\{/);
  assert.match(stylesheet, /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(stylesheet, /border-left:\s*1px solid/);
});

test("material inventory register preserves narrow layouts and accessibility modes", async () => {
  const stylesheet = await readFile(styleUrl, "utf8");

  assert.match(stylesheet, /@container material-catalog \(max-width: 520px\)/);
  assert.match(stylesheet, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(stylesheet, /@media \(forced-colors: active\)/);
  assert.match(stylesheet, /CanvasText/);
});
