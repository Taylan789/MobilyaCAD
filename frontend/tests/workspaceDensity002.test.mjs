import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const appCss = readFileSync(new URL("../src/App.css", import.meta.url), "utf8");
const densityCss = readFileSync(new URL("../src/styles/ui-workspace-density-002.css", import.meta.url), "utf8");

test("workspace density stylesheet is loaded after the base production rail", () => {
  assert.match(appCss, /ui-workspace-density-002\.css/);
  assert.ok(appCss.indexOf("ui-workspace-density-002.css") > appCss.indexOf("ui-production-rail-register-001.css"));
});

test("desktop layout reserves more width for the live CAD viewport", () => {
  assert.match(densityCss, /\.cad-sidebar\s*\{[^}]*252px/s);
  assert.match(densityCss, /\.cad-inspector\s*\{[^}]*286px/s);
  assert.match(densityCss, /\.cad-viewport-toolbar\s*\{[^}]*48px/s);
  assert.match(densityCss, /\.cad-bottom-dock-header\s*\{[^}]*44px/s);
});

test("compact desktop breakpoint and accessibility preferences remain supported", () => {
  assert.match(densityCss, /max-width:\s*1360px/);
  assert.match(densityCss, /prefers-reduced-motion:\s*reduce/);
  assert.match(densityCss, /forced-colors:\s*active/);
});
