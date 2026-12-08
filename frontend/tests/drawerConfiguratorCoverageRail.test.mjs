import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import test from "node:test";

const here = dirname(fileURLToPath(import.meta.url));
const css = await readFile(resolve(here, "../src/components/production/DrawerBoxConfigurator.css"), "utf8");
const component = await readFile(resolve(here, "../src/components/production/DrawerBoxConfigurator.tsx"), "utf8");

test("drawer coverage rail is driven by the real configured and expected counts", () => {
  const summary = component.match(/<div className="cad-production-summary"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "";
  assert.match(component, /const configuredCount = configs\.reduce\([\s\S]*?config\.spec\.quantity/);
  assert.match(
    summary,
    /\{expectedDrawerCount\s*>\s*0\s*&&\s*\([\s\S]*?<progress[\s\S]*?value=\{configuredCount\}[\s\S]*?max=\{expectedDrawerCount\}/,
  );
  assert.match(summary, /aria-label="Tanımlı çekmece adedi"/);
  assert.match(summary, /aria-valuetext=\{configuredCount \+ " \/ " \+ expectedDrawerCount \+ " adet"\}/);
  assert.match(summary, /\{configuredCount\} \/ \{expectedDrawerCount\}/);
});

test("drawer coverage rail stays inside the existing summary and remains accessible in forced-colors mode", () => {
  const marker = "/* UI-DRAWER-CONFIG-COVERAGE-RAIL-001";
  const rail = css.slice(css.indexOf(marker));
  assert.ok(css.includes(marker), "named coverage rail rule exists");
  assert.match(rail, /\.cad-drawer-configurator > \.cad-production-summary\s*\{[^}]*display:\s*grid/s);
  assert.match(rail, /\.cad-drawer-config-progress\s*\{[^}]*width:\s*100%[^}]*height:\s*5px/s);
  assert.match(rail, /::-webkit-progress-value/);
  assert.match(rail, /::-moz-progress-bar/);
  assert.match(rail, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(rail, /background:\s*Highlight/);
});
