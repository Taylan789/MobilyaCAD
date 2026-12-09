import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const component = await readFile(new URL("../src/components/production/ProductionWorkspace.tsx", import.meta.url), "utf8");
const styles = await readFile(new URL("../src/components/production/production-scope-register-004.css", import.meta.url), "utf8");

test("production scope register stylesheet is attached to the real workspace", () => {
  assert.match(component, /production-scope-register-004\.css/);
  assert.match(component, /Bu sürüm kesim listesi/);
});

test("scope boundary remains readable and accessible on compact displays", () => {
  assert.match(styles, /\.mc-production-studio__scope/);
  assert.match(styles, /:focus-visible/);
  assert.match(styles, /max-width: 1100px/);
  assert.match(styles, /prefers-reduced-motion/);
  assert.match(styles, /forced-colors/);
  assert.doesNotMatch(styles, /display:\s*none/);
});
