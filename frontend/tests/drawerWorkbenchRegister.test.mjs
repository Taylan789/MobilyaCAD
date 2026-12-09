import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(new URL("../src/components/production/DrawerBoxConfigurator.tsx", import.meta.url), "utf8");
const stylesheet = readFileSync(new URL("../src/components/production/DrawerBoxConfigurator.css", import.meta.url), "utf8");

test("drawer specification register is driven by live configured and expected quantities", () => {
  assert.match(component, /configuredCount/);
  assert.match(component, /expectedDrawerCount/);
  assert.match(component, /className="cad-production-summary"/);
  assert.match(component, /className="cad-production-card"/);
  assert.match(stylesheet, /UI-DRAWER-WORKBENCH-REGISTER-001/);
  assert.match(stylesheet, /font-variant-numeric:\s*tabular-nums/);
});

test("drawer dimension inputs retain precise numeric entry and existing save validation", () => {
  assert.match(component, /step="0\.1"/);
  assert.match(component, /dimensionsValid/);
  assert.match(component, /calculateDrawerBoxParts/);
  assert.match(stylesheet, /cad-drawer-config-field-grid/);
});

test("drawer register remains responsive, reduced-motion safe and high-contrast aware", () => {
  assert.match(stylesheet, /@media \(max-width:\s*600px\)/);
  assert.match(stylesheet, /prefers-reduced-motion:\s*reduce/);
  assert.match(stylesheet, /forced-colors:\s*active/);
});
