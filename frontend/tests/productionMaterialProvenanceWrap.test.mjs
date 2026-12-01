import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const stylesheet = readFileSync(
  new URL("../src/components/production/ProductionOverviewMaterialRegister.css", import.meta.url),
  "utf8",
);
const component = readFileSync(
  new URL("../src/components/production/ProductionOverview.tsx", import.meta.url),
  "utf8",
);

const deliveryStart = stylesheet.indexOf("UI-PRODUCTION-MATERIAL-PROVENANCE-STACK-001");
assert.notEqual(deliveryStart, -1, "the compact provenance layout must be present");
const delivery = stylesheet.slice(deliveryStart);

test("compact material docks wrap complete material IDs and usage summaries instead of ellipsizing them", () => {
  assert.match(delivery, /@container production-materials \(max-width:\s*760px\)/);
  assert.match(
    delivery,
    /\.mc-production__material code\s*\{[^}]*overflow-wrap:\s*anywhere;[^}]*text-overflow:\s*clip;[^}]*white-space:\s*normal;/s,
  );
  assert.match(
    delivery,
    /\.mc-production__material-foot\s*\{[^}]*overflow-wrap:\s*anywhere;[^}]*text-overflow:\s*clip;[^}]*white-space:\s*normal;/s,
  );
});

test("641–760px material rows keep identity and metrics together while giving provenance and counts full-width rows", () => {
  assert.match(
    delivery,
    /@container production-materials \(min-width:\s*641px\) and \(max-width:\s*760px\)/,
  );
  assert.match(
    delivery,
    /grid-template-areas:\s*"identity stats"\s*"code code"\s*"foot foot"/,
  );
  assert.match(delivery, /margin-inline-start:\s*31px/);
});

test("the displayed identity and usage counts still come from the real production summary", () => {
  assert.match(component, /summary\.materialId\s*&&\s*<code>\{summary\.materialId\}<\/code>/);
  assert.match(component, /summary\.partLineCount/);
  assert.match(component, /summary\.edgeBanding\.edgeCount/);
});

test("the new compact rules preserve reduced-motion and forced-colors handling", () => {
  assert.match(delivery, /prefers-reduced-motion:\s*reduce/);
  assert.match(delivery, /forced-colors:\s*active/);
  assert.match(delivery, /color:\s*CanvasText/);
});
