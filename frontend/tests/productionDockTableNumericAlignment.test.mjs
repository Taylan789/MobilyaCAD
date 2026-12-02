import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");
const appCss = readFileSync(new URL("../src/App.css", import.meta.url), "utf8");
const dockCss = readFileSync(
  new URL("../src/styles/cad-production-dock-collapse-001.css", import.meta.url),
  "utf8",
);
const registerStart = dockCss.indexOf("/* UI-PRODUCTION-PART-REGISTER-ALIGNMENT-001");
const registerEnd = dockCss.indexOf("/* UI-PRODUCTION-MATERIAL-GRID-001", registerStart);
const register = dockCss.slice(registerStart, registerEnd === -1 ? undefined : registerEnd);

test("production part register keeps its real column order and aligns only numeric fields", () => {
  assert.ok(
    app.includes("<th>PARÇA</th><th>MOBİLYA</th><th>EN</th><th>BOY</th><th>KALINLIK</th><th>ADET</th><th>MALZEME</th>"),
    "the existing production table column order remains the styling contract",
  );
  assert.ok(register.includes(".cad-app .cad-dock-table th:nth-child(3),"));
  assert.ok(register.includes(".cad-app .cad-dock-table th:nth-child(6)"));
  assert.ok(register.includes(".cad-app .cad-dock-table td:nth-child(3),"));
  assert.ok(register.includes(".cad-app .cad-dock-table td:nth-child(6)"));
  assert.ok(register.includes("text-align: right;"));
  assert.ok(register.includes("font-variant-numeric: tabular-nums;"));
  assert.ok(register.includes(".cad-app .cad-dock-table td:nth-child(6)"));
  assert.ok(register.includes("font-weight: 720;"));
});

test("dense production table retains its existing sticky header and horizontal scroll container", () => {
  assert.ok(appCss.includes(".cad-dock-table-wrap{width:100%;height:100%;overflow:auto}"));
  assert.ok(appCss.includes(".cad-dock-table th{position:sticky;top:0;"));
  assert.ok(register.includes("tbody tr:nth-child(even)"));
  assert.ok(register.includes("tbody tr:hover"));
});

test("numeric register styling adds no data, controls, geometry, or motion behavior", () => {
  assert.ok(!register.includes("animation:"));
  assert.ok(!register.includes("transition:"));
  assert.ok(!register.includes("content:"));
  assert.ok(!register.includes("position: sticky"));
});
