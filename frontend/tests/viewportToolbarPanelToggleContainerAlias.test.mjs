import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const provider = readFileSync(
  new URL("../src/styles/cad-viewport-toolbar.css", import.meta.url),
  "utf8",
);
const consumers = readFileSync(
  new URL("../src/styles/ui-workspace-panel-toggle-labels-001.css", import.meta.url),
  "utf8",
);

test("panel toggle queries resolve against the actual CAD toolbar container", () => {
  const rules = [...provider.matchAll(/\.cad-viewport-toolbar\s*\{([^}]*)\}/g)];
  const containerRule = rules.map((match) => match[1]).find((rule) =>
    /container-name:\s*cad-toolbar/.test(rule),
  );

  assert.ok(containerRule, "the CAD toolbar must own an inline-size container");
  assert.match(containerRule, /container-name:\s*cad-toolbar\s+cad-viewport-toolbar;/);
  assert.match(containerRule, /container-type:\s*inline-size;/);
});

test("wide and compact dock labels respond to the actual toolbar width", () => {
  assert.match(consumers, /@container\s+cad-viewport-toolbar\s+\(min-width:\s*821px\)/);
  assert.match(consumers, /@container\s+cad-viewport-toolbar\s+\(max-width:\s*820px\)/);
  assert.match(consumers, /\.studio-panel-toggle__label\s*\{\s*display:\s*inline !important;/);
  assert.match(consumers, /\.studio-panel-toggle__label\s*\{\s*display:\s*none !important;/);
});

test("the alias does not remove reduced-motion or forced-colors fallbacks", () => {
  assert.match(consumers, /prefers-reduced-motion:\s*reduce/);
  assert.match(consumers, /forced-colors:\s*active/);
  assert.match(consumers, /\.studio-panel-toggle:focus-visible/);
});
