import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(
  new URL("../src/components/production/DrawerBoxConfigurator.tsx", import.meta.url),
  "utf8"
);

test("drawer configured-count summary announces live updates accessibly", () => {
  assert.match(
    source,
    /className="cad-production-summary"\s+role="status"\s+aria-live="polite"\s+aria-atomic="true"/
  );
  assert.match(source, /\{configuredCount\} \/ \{expectedDrawerCount\}/);
  assert.match(source, /className="cad-drawer-config-progress"/);
  assert.match(source, /aria-valuetext=\{configuredCount \+ " \/ " \+ expectedDrawerCount \+ " adet"\}/);
});
