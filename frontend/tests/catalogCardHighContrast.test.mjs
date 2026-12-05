import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('catalog specimen cards expose readable high-contrast and forced-colors states', async () => {
  const css = await readFile(new URL('../src/components/catalog/FurnitureCatalogCard.css', import.meta.url), 'utf8');
  assert.match(css, /@media\s*\(prefers-contrast:\s*more\)/);
  assert.match(css, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(css, /background:\s*Canvas\s*!important/);
  assert.match(css, /outline:\s*2px\s+solid\s+Highlight\s*!important/);
  assert.match(css, /opacity:\s*1/);
});
