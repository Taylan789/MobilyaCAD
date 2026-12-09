import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../src/styles/cad-keyboard-focus-rail-001.css', import.meta.url), 'utf8');

test('CAD entry point loads the keyboard focus rail', () => {
  assert.match(main, /cad-keyboard-focus-rail-001\.css/);
});

test('CAD controls expose a visible keyboard focus indicator', () => {
  assert.match(styles, /:focus-visible/);
  assert.match(styles, /outline:\s*2px solid var\(--ring/);
  assert.match(styles, /outline-offset:\s*2px/);
});

test('forced-colors users receive a system focus color', () => {
  assert.match(styles, /@media\s*\(forced-colors:\s*active\)/);
  assert.match(styles, /outline:\s*2px solid Highlight/);
});
