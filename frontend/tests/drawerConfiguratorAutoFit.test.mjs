import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import test from "node:test";

const here = dirname(fileURLToPath(import.meta.url));
const css = await readFile(resolve(here, "../src/components/production/DrawerBoxConfigurator.css"), "utf8");
const component = await readFile(resolve(here, "../src/components/production/DrawerBoxConfigurator.tsx"), "utf8");

test("drawer construction fields fit the available grid width and retain the mobile fallback", () => {
  const rule = css.match(/^\.cad-drawer-configurator \.cad-drawer-config-field-grid\s*\{([^}]*)\}/m);
  assert.ok(rule, "drawer field grid rule exists");
  assert.match(
    rule[1],
    /grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(min\(100%,\s*220px\),\s*1fr\)\)/,
  );
  assert.match(component, /className="cad-drawer-config-field-grid"/);
  assert.match(
    css,
    /@media\s*\(max-width:\s*560px\)[\s\S]*?\.cad-drawer-configurator\s+\.cad-drawer-config-field-grid\s*\{\s*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    "small browser viewports retain the existing single-column fallback",
  );
});

test("dimension and material groups keep the same adaptive field-grid structure", () => {
  assert.match(
    component,
    /fieldset className="cad-drawer-config-fieldset cad-drawer-config-fieldset--dimensions"[\s\S]*?className="cad-drawer-config-field-grid"/,
  );
  assert.match(
    component,
    /fieldset className="cad-drawer-config-fieldset cad-drawer-config-fieldset--material"[\s\S]*?className="cad-drawer-config-field-grid"/,
  );
});

test("drawer configuration retains reduced-motion and forced-colors support", () => {
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /@media\s*\(forced-colors:\s*active\)/);
});
