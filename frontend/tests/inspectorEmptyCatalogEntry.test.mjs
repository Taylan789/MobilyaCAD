import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const frontendRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const app = readFileSync(resolve(frontendRoot, "src/App.tsx"), "utf8");
const actionCss = readFileSync(
  resolve(frontendRoot, "src/styles/ui-inspector-empty-library-entry-001.css"),
  "utf8"
);

test("empty furniture inspector opens the existing live catalog panel", () => {
  assert.match(app, /className="cad-inspector-empty__action"/);
  assert.match(app, /setLeftPanelMode\("catalog"\)/);
  assert.match(app, /setLeftDockCollapsed\(false\)/);
  assert.match(app, /setMobilePanel\(isCompactViewport \? "catalog" : null\)/);
  assert.match(app, /<Package aria-hidden="true" \/>/);
  assert.match(app, /<span>Kütüphaneyi aç<\/span>/);
});

test("catalog action is keyboard-visible and respects system accessibility modes", () => {
  assert.match(actionCss, /\.cad-inspector-empty__action:focus-visible[\s\S]*?outline:/);
  assert.match(actionCss, /prefers-reduced-motion:\s*reduce[\s\S]*?transition:\s*none/);
  assert.match(actionCss, /forced-colors:\s*active[\s\S]*?ButtonText/);
});
