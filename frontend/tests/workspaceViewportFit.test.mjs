import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/styles/workspace-viewport-fit.css", import.meta.url), "utf8");

function readLinearClamp(selector, property) {
  const blockStart = css.indexOf(selector);
  assert.notEqual(blockStart, -1, "expected selector " + selector);
  const block = css.slice(blockStart, css.indexOf("}", blockStart));
  const declaration = block.split("\n").find((line) => line.includes(property + ":"));
  const match = declaration?.match(/clamp\((\d+)px,\s*calc\(([\d.]+)vw\s*([+-])\s*([\d.]+)px\),\s*(\d+)px\)/);
  assert.ok(match, "expected a clamp-based dock width for " + selector);
  return { min: Number(match[1]), vw: Number(match[2]), operator: match[3], offset: Number(match[4]), max: Number(match[5]) };
}

function widthAt(rule, viewportWidth) {
  const offset = rule.operator === "-" ? -rule.offset : rule.offset;
  return Math.max(rule.min, Math.min(rule.max, rule.vw * viewportWidth / 100 + offset));
}

function centerWidthAt(viewportWidth) {
  const sidebar = readLinearClamp(".cad-app .cad-sidebar", "flex");
  const inspector = readLinearClamp(".cad-app .cad-inspector", "flex");
  const gap = Math.max(6, Math.min(viewportWidth * 0.0045, 9));
  const padding = Math.max(6, Math.min(viewportWidth * 0.0049, 10));
  return viewportWidth - widthAt(sidebar, viewportWidth) - widthAt(inspector, viewportWidth) - gap - padding * 2;
}

function previousCenterWidthAt(viewportWidth) {
  const sidebar = Math.max(216, Math.min(viewportWidth * 0.17 - 1.4, 300));
  const inspector = Math.max(264, Math.min(viewportWidth * 0.07 + 186.9, 360));
  const gap = Math.max(7, Math.min(viewportWidth * 0.0052, 10));
  const padding = Math.max(8, Math.min(viewportWidth * 0.0063, 12));
  return viewportWidth - sidebar - inspector - gap - padding * 2;
}

test("desktop dock sizing is scoped, monotonic and preserves the inspector container minimum", () => {
  assert.match(css, /@media\s*\(min-width:\s*1101px\)\s*and\s*\(max-width:\s*2559px\)/);
  assert.match(css, /@media\s*\(min-width:\s*2560px\)/);
  assert.match(css, /\.cad-app\s+\.cad-sidebar[\s\S]*?flex-basis:/);
  assert.match(css, /\.cad-app\s+\.cad-inspector[\s\S]*?flex-basis:/);
  assert.doesNotMatch(css, /1361|1600|1919/);

  const sidebar = readLinearClamp(".cad-app .cad-sidebar", "flex");
  const inspector = readLinearClamp(".cad-app .cad-inspector", "flex");
  assert.equal(widthAt(sidebar, 1101), 210);
  assert.equal(widthAt(inspector, 1101), 272);
  assert.equal(widthAt(sidebar, 2559), 300);
  assert.equal(Math.round(widthAt(inspector, 2559) * 10) / 10, 359.6);
  assert.ok(widthAt(inspector, 1280) >= 272);
  assert.ok(widthAt(inspector, 1440) >= 272);

  for (let viewportWidth = 1102; viewportWidth <= 2559; viewportWidth += 1) {
    assert.ok(widthAt(sidebar, viewportWidth) >= widthAt(sidebar, viewportWidth - 1));
    assert.ok(widthAt(inspector, viewportWidth) >= widthAt(inspector, viewportWidth - 1));
  }
});

test("the center viewport gains usable width at 1280px and 1440px desktop sizes", () => {
  const sidebar = readLinearClamp(".cad-app .cad-sidebar", "flex");
  const inspector = readLinearClamp(".cad-app .cad-inspector", "flex");
  assert.ok(Math.abs(widthAt(sidebar, 1280) - 211.2) < 0.1);
  assert.equal(widthAt(inspector, 1280), 272);
  assert.ok(Math.abs(widthAt(sidebar, 1440) - 237.6) < 0.1);
  assert.ok(Math.abs(widthAt(inspector, 1440) - 272.32) < 0.1);

  assert.ok(Math.abs(centerWidthAt(1280) - 778.3) < 0.1);
  assert.ok(Math.abs(centerWidthAt(1440) - 909.5) < 0.1);
  assert.ok(centerWidthAt(1280) > previousCenterWidthAt(1280) + 13);
  assert.ok(centerWidthAt(1440) > previousCenterWidthAt(1440) + 25);
  assert.match(css, /\.cad-app\s+\.cad-workspace-content[\s\S]*?gap:\s*clamp\(6px,\s*0\.45vw,\s*9px\)/);
  assert.match(css, /\.cad-app\s+\.cad-workspace-content[\s\S]*?padding:\s*clamp\(6px,\s*calc\(0\.49vw \+ 0px\),\s*10px\)/);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*?transition:\s*none/s);
});
