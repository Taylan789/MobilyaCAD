import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const boardUrl = new URL("../../AI_COORDINATION.md", import.meta.url);
const siblingTestUrl = new URL("./projectSheetCutPlanFile.test.mjs", import.meta.url);

test("coordination board is restored, not a copy of a domain test file", () => {
  const board = readFileSync(boardUrl, "utf8");
  const siblingTest = readFileSync(siblingTestUrl, "utf8");

  assert.notEqual(board, siblingTest);
  assert.equal(board.startsWith('import assert from "node:assert/strict";'), false);
  assert.match(board, /\| DOM-334 \|/);
  assert.match(board, /\| DOM-335 \|/);
  assert.match(board, /\| DOM-336 \|/);
  assert.match(board, /DOM-336 doğrulama düzeltmesi/);
  assert.match(board, /AI_COORDINATION\.md geri yükleme/);
});
