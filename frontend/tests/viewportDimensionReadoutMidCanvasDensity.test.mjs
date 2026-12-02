import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const styles = readFileSync(
  new URL("../src/components/viewport/ViewportCameraWorkbench.css", import.meta.url),
  "utf8"
);
const scene = readFileSync(
  new URL("../src/components/viewport/Scene3D.tsx", import.meta.url),
  "utf8"
);

test("561–640px viewport canvases use a two-column live dimension register", () => {
  const marker = "UI-VIEWPORT-READOUT-CONTAINER-561-640-001";
  const markerIndex = styles.indexOf(marker);
  assert.notEqual(markerIndex, -1, "the focused medium-canvas rule must exist");
  const rule = styles.slice(markerIndex);
  assert.match(
    rule,
    /@container cad-viewport \(min-width: 561px\) and \(max-width: 640px\)/
  );
  assert.match(rule, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(
    rule,
    /\.cad-viewport-dimension-readout__dimensions > div:nth-child\(3\)\s*\{[^}]*grid-column: 1 \/ -1/s
  );
});

test("the third axis keeps its label, real value and unit on one full-width row", () => {
  const markerIndex = styles.indexOf("UI-VIEWPORT-READOUT-CONTAINER-561-640-001");
  const rule = styles.slice(markerIndex, styles.indexOf("UI-VIEWPORT-CAMERA-DOCK-CONTAINER-FIT-001", markerIndex));
  assert.match(rule, /nth-child\(3\) > span\s*\{[^}]*grid-column: 1;[^}]*grid-row: 1/s);
  assert.match(rule, /nth-child\(3\) > strong\s*\{[^}]*grid-column: 2;[^}]*grid-row: 1/s);
  assert.match(rule, /nth-child\(3\) > small\s*\{[^}]*grid-column: 3;[^}]*grid-row: 1/s);
  assert.match(scene, /<strong>\{height\.toLocaleString\("tr-TR"\)\}<\/strong>/);
});

test("the layout keeps all three live measurements and the existing accessibility fallbacks", () => {
  assert.match(scene, /<strong>\{width\.toLocaleString\("tr-TR"\)\}<\/strong>/);
  assert.match(scene, /<strong>\{length\.toLocaleString\("tr-TR"\)\}<\/strong>/);
  assert.match(scene, /<strong>\{height\.toLocaleString\("tr-TR"\)\}<\/strong>/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /@media \(forced-colors: active\)/);
  assert.ok(
    styles.indexOf("UI-VIEWPORT-READOUT-CONTAINER-521-560-001") <
      styles.indexOf("UI-VIEWPORT-READOUT-CONTAINER-561-640-001"),
    "the existing 521–560px contract remains intact"
  );
});


test("641–680px viewport canvases retain the existing three-column dimension layout", () => {
  const defaultGrid = styles.match(
    /\.cad-viewport-dimension-readout__dimensions\\s*\\{[^}]*grid-template-columns:\\s*repeat\\(3, minmax\\(0, 1fr\\)\\)[^}]*\\}/s
  );
  assert.ok(defaultGrid, "the base three-axis grid remains available");
  const genericRangeStart = styles.indexOf(
    "@container cad-viewport (min-width: 521px) and (max-width: 680px)"
  );
  const specificRangeStart = styles.indexOf(
    "UI-VIEWPORT-READOUT-CONTAINER-521-560-001",
    genericRangeStart
  );
  assert.notEqual(genericRangeStart, -1);
  assert.notEqual(specificRangeStart, -1);
  assert.doesNotMatch(
    styles.slice(genericRangeStart, specificRangeStart),
    /grid-template-columns:/,
    "the shared 521–680px rule must not override the three-column base grid"
  );
  assert.doesNotMatch(
    styles,
    /@container cad-viewport \\(min-width: 641px\\) and \\(max-width: 680px\\)/
  );
});
