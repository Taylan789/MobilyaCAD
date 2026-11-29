import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const component = readFileSync(
  new URL("../src/components/brand/MobilyaCadLogo.tsx", import.meta.url),
  "utf8",
);
const styles = readFileSync(
  new URL("../src/components/brand/MobilyaCadLogo.css", import.meta.url),
  "utf8",
);
const favicon = readFileSync(new URL("../public/favicon.svg", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("the app wordmark and favicon share the original MobilyaCAD panel monogram", () => {
  const appMark = component.match(
    /<path\s+className="mc-brand-mark__carcass"\s+d="([^"]+)"/,
  )?.[1];
  const faviconMark = favicon.match(
    /<path d="([^"]+)" stroke="#E8F0F5"/,
  )?.[1];

  assert.ok(appMark, "the app brand mark should expose its main M-panel path");
  assert.equal(faviconMark, appMark);
  assert.match(component, /MOBİLYA<span>CAD<\/span>/);
  assert.match(component, /aria-label="MobilyaCAD — mobilya tasarım stüdyosu"/);
  assert.match(html, /rel="icon"[^>]*href="\/favicon\.svg"/);
});

test("the technical mark retains steel accents and accessibility fallbacks", () => {
  assert.match(styles, /stroke: #91b8d0;/);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(styles, /@media \(forced-colors: active\)/);
  assert.match(styles, /stroke: CanvasText;/);
});
