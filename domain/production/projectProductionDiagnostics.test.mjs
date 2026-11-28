import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const productionSource = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), "projectProduction.ts"),
  "utf8"
);

test("DOM-242 project family diagnostic fallbacks are exhaustive and opaque-safe", () => {
  const fallbackMap = productionSource.match(
    /const constructionDiagnosticFallbacks:\s*Record<SupportedProjectFurnitureFamily,\s*string>\s*=\s*\{([\s\S]*?)\n\};/
  );
  assert.ok(fallbackMap, "all supported families must have a typed fallback map");

  for (const key of [
    "cabinet:",
    "bookshelf:",
    "table:",
    "wardrobe:",
    '"tv-unit":',
    '"bathroom-vanity":',
    "panel:"
  ]) {
    assert.ok(fallbackMap[1].includes(key), \`missing fallback entry: \${key}\`);
  }

  assert.match(
    productionSource,
    /return safeThrownMessage\(error, constructionDiagnosticFallbacks\[family\]\);/
  );
  assert.doesNotMatch(productionSource, /function diagnosticMessage\(error: unknown\): string/);
  assert.doesNotMatch(productionSource, /String\(error\)/);
});
