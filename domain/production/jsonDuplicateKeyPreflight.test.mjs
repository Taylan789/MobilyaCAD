import assert from "node:assert/strict";
import test from "node:test";

import { preflightJsonDuplicateObjectKeys } from "./jsonDuplicateKeyPreflight.ts";

test("duplicate decoded keys are detected within the same object scope", () => {
  assert.equal(
    preflightJsonDuplicateObjectKeys('{"projectId":"first","projectId":"second"}', 64),
    "duplicate"
  );
  assert.equal(
    preflightJsonDuplicateObjectKeys('{"projectId":"first","\\u0070rojectId":"second"}', 64),
    "duplicate"
  );
});

test("nested object and array scopes are scanned independently", () => {
  assert.equal(
    preflightJsonDuplicateObjectKeys('{"items":[{"id":1,"id":2}]}', 3),
    "duplicate"
  );
  assert.equal(
    preflightJsonDuplicateObjectKeys('{"left":{"id":1},"right":{"id":2}}', 2),
    "clear"
  );
});

test("key-like text inside JSON strings is not treated as an object member", () => {
  assert.equal(
    preflightJsonDuplicateObjectKeys('{"message":"\\"id\\":1,\\"id\\":2","id":1}', 2),
    "clear"
  );
});

test("the caller's nesting budget is explicit and bounded", () => {
  const json = '{"outer":{"inner":1}}';
  assert.equal(preflightJsonDuplicateObjectKeys(json, 2), "clear");
  assert.equal(preflightJsonDuplicateObjectKeys(json, 1), "inconclusive");
  assert.equal(preflightJsonDuplicateObjectKeys(json, 0), "inconclusive");
});

test("malformed JSON is inconclusive so JSON.parse remains the grammar authority", () => {
  assert.equal(preflightJsonDuplicateObjectKeys('{"id":1,}', 4), "inconclusive");
  assert.equal(preflightJsonDuplicateObjectKeys("null", 4), "clear");
});
