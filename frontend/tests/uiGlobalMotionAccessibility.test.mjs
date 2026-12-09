import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("global reduced-motion safety net is loaded by the application entry", async () => {
  const entry = await readFile(new URL("src/main.tsx", root), "utf8");
  assert.match(entry, /import\s+["']\.\/styles\/ui-global-motion-accessibility-001\.css["']/);
});

test("reduced-motion preference suppresses animation and transition timing globally", async () => {
  const css = await readFile(new URL("src/styles/ui-global-motion-accessibility-001.css", root), "utf8");
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(css, /animation-duration:\s*0\.01ms\s*!important/);
  assert.match(css, /animation-iteration-count:\s*1\s*!important/);
  assert.match(css, /transition-duration:\s*0\.01ms\s*!important/);
  assert.match(css, /scroll-behavior:\s*auto\s*!important/);
});
