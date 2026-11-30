import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const styles = readFileSync(
  new URL("../src/components/production/MaterialCatalogManagerContainerLayout.css", import.meta.url),
  "utf8",
);

test("material catalog keeps inventory and editor side by side in medium desktop docks", () => {
  const ruleStart = styles.indexOf(
    "@container material-catalog (min-width: 821px) and (max-width: 960px)",
  );
  assert.notEqual(ruleStart, -1, "the 821–960px material-catalog container band must exist");

  const compactDesktopRules = styles.slice(ruleStart);
  assert.match(
    compactDesktopRules,
    /\.mc-material-library__workspace\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1\.15fr\)\s+minmax\(280px,\s*\.85fr\)/s,
  );
  assert.match(
    compactDesktopRules,
    /\.mc-material-library__editor form\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/s,
  );
  assert.match(
    compactDesktopRules,
    /\.mc-material-library__form-actions,[\s\S]*?\.mc-material-library__error\s*\{[^}]*grid-column:\s*auto/s,
  );
});

test("narrow material docks continue to stack the catalog and keep forms single-column", () => {
  assert.match(
    styles,
    /@container material-catalog \(max-width: 720px\)[\s\S]*?\.mc-material-library__grid,[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/,
  );
  assert.match(
    styles,
    /@container material-catalog \(max-width: 520px\)[\s\S]*?\.mc-material-library__catalog,[\s\S]*?padding:\s*12px/,
  );
});
