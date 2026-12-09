import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const entry = await readFile(new URL("src/main.tsx", root), "utf8");
const styles = await readFile(new URL("src/styles/ui-launcher-technical-plate-005.css", root), "utf8");

test("launcher technical plate stylesheet is loaded by the real application entry", () => {
  assert.match(entry, /ui-launcher-technical-plate-005\.css/);
});

test("existing launcher previews receive a measured drawing-grid treatment", () => {
  assert.match(styles, /\.atelier-home \.atelier-card-visual/);
  assert.match(styles, /linear-gradient\(90deg/);
  assert.match(styles, /\.atelier-start-card-wide \.atelier-card-visual/);
});

test("launcher preview treatment preserves reduced-motion and forced-colors preferences", () => {
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /forced-colors:\s*active/);
});
