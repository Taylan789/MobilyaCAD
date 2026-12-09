import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../src/components/brand/MobilyaCadLogo.tsx", import.meta.url), "utf8");

test("MobilyaCAD brand lockup identifies the product's design and fabrication purpose", () => {
  assert.match(source, /descriptor = "TASARIM · İMALAT"/);
  assert.match(source, /aria-label="MobilyaCAD · Tasarım ve İmalat"/);
  assert.match(source, /\{descriptor && <small>\{descriptor\}<\/small>\}/);
});
