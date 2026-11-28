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
const medium = compact
  .split("@media (min-width: 761px) and (max-width: 1100px)")[1]
  ?.split("@media (min-width: 761px) and (max-width: 900px)")[0] ?? "";
const narrow = compact.split(
  "@media (min-width: 761px) and (max-width: 900px)",
)[1] ?? "";

function ruleBody(source: string, selector: string): string {
  const start = source.indexOf(selector);
  const open = source.indexOf("{", start);
  const close = source.indexOf("}", open);
  return start < 0 || open < 0 || close < 0
    ? ""
    : source.slice(open + 1, close);
}

test("medium desktop selection rail keeps the live millimetre readout visible", () => {
  const dimensions = ruleBody(medium, ".cad-app .cad-status-selection__dimensions");
  assert.ok(dimensions, "the medium desktop dimensions rule exists");
  assert.match(dimensions, /display:\s*block/);
  assert.match(dimensions, /max-width:\s*clamp\(92px, 14vw, 136px\)/);
  assert.match(dimensions, /text-overflow:\s*ellipsis/);
  assert.doesNotMatch(dimensions, /display:\s*none/);
});

test("narrow desktop keeps dimensions while compressing the selected name first", () => {
  const name = ruleBody(narrow, ".cad-app .cad-status-selection__name");
  const dimensions = ruleBody(narrow, ".cad-app .cad-status-selection__dimensions");
  assert.ok(name, "the narrow desktop name rule exists");
  assert.ok(dimensions, "the narrow desktop dimensions rule exists");
  assert.match(name, /font-size:\s*7px/);
  assert.match(dimensions, /max-width:\s*88px/);
  assert.doesNotMatch(dimensions, /display:\s*none/);
});

test("the readout remains connected to the current selection and precise dimension formatter", () => {
  assert.match(app, /aria-live="polite" aria-atomic="true"/);
  assert.match(app, /formatWorkspaceSelectionDimensions\(selectedDimensions\)/);
  assert.match(app, /selectedPart \? "PARÇA" : "MOBİLYA"/);
  assert.match(styles, /prefers-reduced-motion:\s*reduce/);
  assert.match(styles, /forced-colors:\s*active/);
});
