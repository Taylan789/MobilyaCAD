import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { formatWorkspaceSelectionDimensions } from "../src/lib/workspaceSelectionReadout.ts";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const styles = readFileSync(new URL("../src/styles/ui-workspace-selection-readout-001.css", import.meta.url), "utf8");

test("selection dimensions retain 0.1 mm precision without unnecessary trailing zeroes", () => {
  assert.equal(
    formatWorkspaceSelectionDimensions({ width: 18, height: 600.04, depth: 123.45 }),
    "18 × 600 × 123.5 mm",
  );
});

test("negative zero and non-finite dimensions are presented safely", () => {
  assert.equal(
    formatWorkspaceSelectionDimensions({ width: -0.04, height: Number.NaN, depth: 18.5 }),
    "0 × — × 18.5 mm",
  );
});

test("the status rail reads the current selected part or furniture rather than placeholder data", () => {
  assert.ok(app.includes("const selectedDimensions = selectedPart ?? selectedFurniture;"));
  assert.ok(app.includes("formatWorkspaceSelectionDimensions(selectedDimensions)"));
  assert.ok(app.includes('aria-live="polite" aria-atomic="true"'));
  assert.ok(app.includes('selectedPart ? "PARÇA" : "MOBİLYA"'));
});

test("the selected name can truncate while millimetre dimensions remain tabular", () => {
  assert.ok(styles.includes("min-width: 0;"));
  assert.ok(styles.includes("text-overflow: ellipsis;"));
  assert.ok(styles.includes("font-variant-numeric: tabular-nums;"));
  assert.ok(styles.includes("white-space: nowrap;"));
});

test("compact desktop rails hide only dimension detail and preserve accessibility modes", () => {
  assert.ok(styles.includes("@media (max-width: 1100px) and (min-width: 761px)"));
  assert.ok(styles.includes(".cad-status-selection__dimensions {\n    display: none;"));
  assert.ok(styles.includes("prefers-reduced-motion: reduce"));
  assert.ok(styles.includes("forced-colors: active"));
});
