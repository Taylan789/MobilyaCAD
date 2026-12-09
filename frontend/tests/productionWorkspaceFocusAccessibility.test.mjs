import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const stylesheet = readFileSync(
  new URL("../src/components/production/ProductionWorkspace.css", import.meta.url),
  "utf8",
);

test("production workspace exposes a visible keyboard focus rail", () => {
  for (const selector of [
    ".mc-production-studio__navigation button:focus-visible",
    ".mc-production-studio__back:focus-visible",
    ".mc-production-studio .mc-production__export:focus-visible",
    ".mc-production-studio .cad-property-section input:focus-visible",
    ".mc-production-studio .cad-property-section select:focus-visible",
  ]) {
    assert.ok(stylesheet.includes(selector), `Missing focus selector: ${selector}`);
  }

  assert.match(stylesheet, /outline:\s*2px solid #b8d9ea/);
  assert.match(stylesheet, /outline-offset:\s*2px/);
});

test("production workspace focus remains visible in forced-colors mode", () => {
  assert.match(stylesheet, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(stylesheet, /outline-color:\s*Highlight/);
});
