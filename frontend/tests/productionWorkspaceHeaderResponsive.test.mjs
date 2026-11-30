import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../src/components/production/ProductionWorkspace.css", import.meta.url), "utf8");
const responsiveHeader = css.slice(css.indexOf("UI-PRODUCTION-HEADER-FIT-001"));

test("production header keeps live status readable in the compact tablet width band", () => {
  assert.match(responsiveHeader, /@media \(min-width: 561px\) and \(max-width: 700px\)/);
  assert.match(responsiveHeader, /\.mc-production-studio__document[\s\S]*?max-width:\s*clamp\(/);
  assert.match(responsiveHeader, /\.mc-production-studio__status[\s\S]*?white-space:\s*nowrap/);
  assert.match(responsiveHeader, /text-overflow:\s*ellipsis/);
  assert.match(responsiveHeader, /white-space:\s*nowrap/);
  assert.doesNotMatch(responsiveHeader, /\.mc-production-studio__document\s*\{\s*display:\s*none/);
});

test("the return label yields only below 621px while the document status remains present", () => {
  assert.match(responsiveHeader, /@media \(min-width: 561px\) and \(max-width: 620px\)[\s\S]*?\.mc-production-studio__back span\s*\{[\s\S]*?flex:\s*0 0 0;[\s\S]*?max-width:\s*0;[\s\S]*?font-size:\s*0/);
  assert.match(responsiveHeader, /\.mc-production-studio__document\s*\{\s*max-width:\s*68px/);
  assert.match(responsiveHeader, /@media \(min-width: 561px\) and \(max-width: 700px\)/);
});
