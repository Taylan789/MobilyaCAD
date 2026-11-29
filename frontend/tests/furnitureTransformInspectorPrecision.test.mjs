import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/workspace/FurnitureTransformFields.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/components/workspace/FurnitureTransformFields.css", import.meta.url),
  "utf8",
);

const axisCommit = component.match(/function commitAxis[\s\S]*?\n  }\n\n  function commitRotation/)?.[0] ?? "";
const rotationCommit = component.match(/function commitRotation\(\)[\s\S]*?\n  }\n\n  return/)?.[0] ?? "";
const syncEffect = component.match(/useEffect\(\(\) => \{[\s\S]*?previousFurnitureIdRef\.current !== furniture\.id[\s\S]*?\n  }, \[[\s\S]*?\]\);/)?.[0] ?? "";

test("X/Z are grouped as plan coordinates and Y is a dedicated elevation row", () => {
  assert.match(component, /key: "x", label: "X", index: 0[\s\S]*key: "z", label: "Z", index: 2[\s\S]*key: "y", label: "Y", index: 1/);
  assert.match(component, /title: "Plan konumu"/);
  assert.match(component, /title: "Yükseklik"/);
  assert.match(component, /role="group" aria-label="Mobilya konumu, milimetre"/);
  assert.match(styles, /grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(styles, /cad-transform-axis-field--y\s*\{[\s\S]*?grid-column:\s*1\s*\/\s*-1/);
});

test("position commits keep the existing millimetre conversion and geometry callback", () => {
  assert.match(component, /meters \* 1000\)\.toFixed\(1\)/);
  assert.match(axisCommit, /nextPosition\[index\] = parsedValue \/ 1000/);
  assert.match(axisCommit, /onPositionCommit\(nextPosition\)/);
});

test("invalid axis drafts remain editable and validation errors are independent", () => {
  assert.match(axisCommit, /setPositionErrors\(\(previous\) => \(\{/);
  assert.match(axisCommit, /geçerli değer girilene kadar önceki konum uygulanır/);
  assert.doesNotMatch(axisCommit, /setPositionDraft/);
  assert.match(component, /type PositionErrors = Partial<Record<Axis, string>>/);
  assert.match(component, /aria-invalid=\{Boolean\(positionErrors\[axis\.key\]\)\}/);
  assert.match(component, /aria-errormessage=\{positionErrors\[axis\.key\]\s*\?/);
  assert.match(component, /id=\{\x60furniture-position-/);
  assert.match(component, /delete next\[axis\.key\]/);
});

test("dirty position drafts survive unrelated geometry updates while clean axes follow the scene", () => {
  assert.ok(syncEffect.length > 0);
  assert.match(syncEffect, /if \(!positionDirtyAxes\[axis\.key\]\)/);
  assert.match(syncEffect, /formatMillimeters\(furniture\.position\[axis\.index\]\)/);
  assert.match(syncEffect, /if \(!rotationDirty\)/);
  assert.match(syncEffect, /previousFurnitureIdRef\.current !== furniture\.id/);
  assert.match(component, /data-dirty=\{positionDirtyAxes\[axis\.key\]\s*\?/);
  assert.match(component, /data-dirty=\{rotationDirty\s*\?/);
});

test("rotation stays within 0–359 degrees and invalid drafts remain editable", () => {
  assert.match(rotationCommit, /parsedValue < 0 \|\|\s*parsedValue > 359/);
  assert.match(rotationCommit, /geçerli değer girilene kadar önceki açı uygulanır/);
  assert.doesNotMatch(rotationCommit, /setRotationDraft/);
  assert.match(rotationCommit, /onRotationCommit\(parsedValue\)/);
  assert.match(component, /aria-invalid=\{Boolean\(rotationError\)\}/);
  assert.match(component, /aria-errormessage=\{rotationError\s*\?/);
});

test("changing selected furniture resets drafts and stale validation messages", () => {
  assert.match(syncEffect, /setPositionDraft\(createPositionDraft\(furniture\.position\)\)/);
  assert.match(syncEffect, /setPositionDirtyAxes\(\{ x: false, y: false, z: false \}\)/);
  assert.match(syncEffect, /setRotationDirty\(false\)/);
  assert.match(syncEffect, /setPositionErrors\(\{\}\)/);
});

test("uncommitted values have a visible state with responsive and high-contrast fallbacks", () => {
  assert.match(styles, /input\[data-dirty="true"\]:not\(\[aria-invalid="true"\]\)/);
  assert.match(styles, /@media \(max-width: 350px\)/);
  assert.match(styles, /@container \(max-width: 250px\)/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /@media \(forced-colors: active\)/);
});
