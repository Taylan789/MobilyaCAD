import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const appCss = readFileSync(new URL("../src/App.css", import.meta.url), "utf8");
const dockCss = readFileSync(
  new URL("../src/styles/cad-production-dock-collapse-001.css", import.meta.url),
  "utf8",
);
const register = dockCss.slice(dockCss.indexOf("/* UI-PRODUCTION-PART-REGISTER-ALIGNMENT-001"));

test("production part register keeps its real column order and aligns only numeric fields", () => {
  assert.match(
    app,
    /<th>PARÇA<\\/th><th>MOBİLYA<\\/th><th>EN<\\/th><th>BOY<\\/th><th>KALINLIK<\\/th><th>ADET<\\/th><th>MALZEME<\\/th>/,
  );
  assert.match(register, /th:nth-child\\(3\\)[\\s\\S]*?th:nth-child\\(6\\)[\\s\\S]*?text-align:\\s*right/);
  assert.match(register, /td:nth-child\\(3\\)[\\s\\S]*?td:nth-child\\(6\\)[\\s\\S]*?text-align:\\s*right/);
  assert.match(register, /font-variant-numeric:\\s*tabular-nums/);
  assert.match(register, /td:nth-child\\(6\\)\\s*\\{[^}]*font-weight:\\s*720/s);
});

test("dense production table retains its existing sticky header and horizontal scroll container", () => {
  assert.match(appCss, /\\.cad-dock-table-wrap\\s*\\{[^}]*overflow:\\s*auto/s);
  assert.match(appCss, /\\.cad-dock-table th\\s*\\{[^}]*position:\\s*sticky/s);
  assert.match(register, /tbody tr:nth-child\\(even\\)/);
  assert.match(register, /tbody tr:hover/);
});

test("numeric register styling adds no data, controls, geometry, or motion behavior", () => {
  assert.doesNotMatch(register, /\\b(?:animation|transition|content)\\s*:/);
  assert.doesNotMatch(register, /position:\\s*sticky/);
});
