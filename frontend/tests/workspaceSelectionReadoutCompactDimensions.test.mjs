import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(
  new URL("../src/App.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/styles/ui-workspace-selection-readout-001.css", import.meta.url),
  "utf8",
);
const compact = styles.slice(
  styles.indexOf("/* UI-STATUS-SELECTION-COMPACT-DIMENSIONS-001"),
);

test("medium desktop selection rail keeps the live millimetre readout visible", () => {
  const medium = compact.match(
    /@media \(min-width: 761px\) and \(max-width: 1100px\)\s*\{([\s\S]*?)\n\}/,
  )?.[1] ?? "";

  assert.ok(medium, "the medium desktop status-rail rule exists");
  assert.match(medium, /\.cad-status-selection__dimensions\s*\{[^}]*display:\s*block/s);
  assert.match(medium, /max-width:\s*clamp\(92px, 14vw, 136px\)/);
  assert.match(medium, /text-overflow:\s*ellipsis/);
  assert.doesNotMatch(medium, /display:\s*none/);
});

test("narrow desktop keeps dimensions while compressing the selected name first", () => {
  const narrow = compact.match(
    /@media \(min-width: 761px\) and \(max-width: 900px\)\s*\{([\s\S]*?)\n\}/,
  )?.[1] ?? "";

  assert.ok(narrow, "the narrow desktop status-rail rule exists");
  assert.match(narrow, /\.cad-status-selection__name\s*\{[^}]*font-size:\s*7px/s);
  assert.match(narrow, /\.cad-status-selection__dimensions\s*\{[^}]*max-width:\s*88px/s);
  assert.match(narrow, /\.cad-status-selection__dimensions\s*\{[^}]*display:\s*block/s);
});

test("the readout remains connected to the current selection and precise dimension formatter", () => {
  assert.match(app, /aria-live="polite" aria-atomic="true"/);
  assert.match(app, /formatWorkspaceSelectionDimensions\(selectedDimensions\)/);
  assert.match(app, /selectedPart \? "PARÇA" : "MOBİLYA"/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /forced-colors:\s*active/);
});
