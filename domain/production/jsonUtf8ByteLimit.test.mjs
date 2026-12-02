import assert from "node:assert/strict";
import test from "node:test";

import { hasUtf8ByteLengthAtMost } from "./jsonUtf8ByteLimit.ts";

test("DOM-329 UTF-8 byte counting matches TextEncoder for Unicode and unpaired surrogates", () => {
  const values = ["plain ASCII", "é", "€", "🪵", "\ud800", "\udc00", "a\ud800b", "a\udc00b", "x\ud83d\ude80y"];

  for (const value of values) {
    const byteLength = new TextEncoder().encode(value).byteLength;
    assert.equal(hasUtf8ByteLengthAtMost(value, byteLength), true, JSON.stringify(value));
    if (byteLength > 0) {
      assert.equal(hasUtf8ByteLengthAtMost(value, byteLength - 1), false, JSON.stringify(value));
    }
  }
});

test("DOM-329 UTF-8 byte counting accepts the exact ceiling and rejects one byte over", () => {
  const value = "a".repeat(32) + "🪵";
  assert.equal(hasUtf8ByteLengthAtMost(value, 36), true);
  assert.equal(hasUtf8ByteLengthAtMost(value, 35), false);
});
