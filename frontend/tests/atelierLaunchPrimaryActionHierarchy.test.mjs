import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const stylesheet = readFileSync(
  new URL("../src/styles/atelier-home-workbench-layout-001.css", import.meta.url),
  "utf8",
);
const entry = readFileSync(
  new URL("../src/main.tsx", import.meta.url),
  "utf8",
);

test("the launch-screen hierarchy stylesheet is part of the real app entry", () => {
  assert.match(entry, /atelier-home-workbench-layout-001\.css/);
});

test("wide desktop gives the furniture workflow a dedicated two-row primary lane", () => {
  assert.match(stylesheet, /UI-LAUNCH-PRIMARY-ACTION-HIERARCHY-001/);
  assert.match(stylesheet, /grid-template-columns:\s*minmax\(0,\s*1\.12fr\)\s+minmax\(220px,\s*\.88fr\)/);
  assert.match(stylesheet, /grid-template-rows:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(stylesheet, /\.atelier-start-card-wide\s*\{[\s\S]*?grid-row:\s*1\s*\/\s*span\s*2/);
});

test("secondary launch workflows remain visible as compact horizontal cards", () => {
  assert.match(stylesheet, /\.atelier-start-card:not\(\.atelier-start-card-wide\)\s*\{[\s\S]*?grid-template-columns:\s*68px\s+minmax\(0,\s*1fr\)/);
  assert.match(stylesheet, /\.atelier-start-card:not\(\.atelier-start-card-wide\) \.atelier-card-visual\s*\{[\s\S]*?grid-column:\s*1/);
  assert.match(stylesheet, /\.atelier-start-card:not\(\.atelier-start-card-wide\) \.atelier-card-copy\s*\{[\s\S]*?grid-column:\s*2/);
});

test("short desktop layouts retain both secondary actions and accessibility fallbacks", () => {
  assert.match(stylesheet, /@media\s*\(min-width:\s*1101px\)\s*and\s*\(min-height:\s*720px\)\s*and\s*\(max-height:\s*820px\)/);
  assert.match(stylesheet, /min-height:\s*276px/);
  assert.match(stylesheet, /prefers-reduced-motion:\s*reduce/);
  assert.match(stylesheet, /forced-colors:\s*active/);
});
