import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(
  new URL("../src/styles/ui-workspace-selection-readout-001.css", import.meta.url),
  "utf8",
);
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const marker = "/* UI-SELECTION-STATUS-MOBILE-PRIORITY-001";
const feature = css.slice(css.indexOf(marker));

test("compact status rail prioritizes the live selection over static scene totals", () => {
  assert.ok(feature.startsWith(marker));
  assert.match(feature, /@media\s*\(max-width:\s*760px\)/);
  assert.match(
    feature,
    /\.cad-statusbar\s*>\s*\.cad-status-item:not\(\.cad-status-selection\)/,
  );
  assert.match(feature, /\.cad-statusbar\s*>\s*\[data-orientation="vertical"\]/);
  assert.match(
    feature,
    /\.cad-statusbar\s+\.cad-status-selection\s*\{[^}]*display:\s*flex\s*!important/s,
  );
});

test("the compact readout continues to use the selected Part or furniture and its real dimensions", () => {
  assert.match(app, /className="cad-status-item cad-status-selection" aria-live="polite" aria-atomic="true"/);
  assert.match(
    app,
    /selectedPart \? selectedPart\.name : selectedFurniture \? selectedFurniture\.name : "Seçim yok"/,
  );
  assert.match(app, /formatWorkspaceSelectionDimensions\(selectedDimensions\)/);
  assert.match(feature, /\.cad-status-selection__dimensions\s*\{[^}]*display:\s*block\s*!important/s);
});

test("very narrow layouts preserve the unit readout and forced-colors separators", () => {
  assert.match(app, /className="cad-status-right">BİRİM: mm/);
  assert.match(feature, /@media\s*\(max-width:\s*420px\)/);
  assert.match(feature, /\.cad-status-selection__kind\s*\{\s*display:\s*none\s*!important/s);
  assert.match(feature, /@media\s*\(forced-colors:\s*active\)\s*and\s*\(max-width:\s*760px\)/);
});
