import assert from "node:assert/strict";
import test from "node:test";
import { calculateProjectCostLineTotalMinor } from "./projectCostSummary.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

test("DOM-413: opak Proxy/accessor mesaj ve fallback girdileri ham trap mesajı sızdırmadan kayıtlı tanılara eşlenir; dense tanılar korunur", () => {
  const secret = "DOM413_GIZLI_PROXY_MESAJI";
  const generic = "Doğrulama mesajı güvenli biçimde incelenemedi.";
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwingGet = (target = {}, onTrap = null) => new Proxy(target, {
    get() {
      if (onTrap) onTrap();
      throw new Error(secret);
    }
  });
  const assertNoLeak = (text) => {
    assert.equal(typeof text, "string");
    assert.equal(text.includes(secret), false);
    assert.equal(text.includes("IsArray"), false);
    assert.equal(text.includes("revoked"), false);
    assert.equal(text.includes("Symbol"), false);
  };
  const assertGenericError = (message) => {
    const error = createSafeValidationError(message);
    assert.equal(error instanceof Error, true);
    assert.equal(error.message, generic);
    assert.equal(safeThrownMessage(error, "fallback"), generic);
    assertNoLeak(error.message);
    return error;
  };

  // Opaque messages were previously coerced by new Error(message), executing
  // traps/getters and leaking their messages (or a raw TypeError for symbols).
  assertGenericError(revoked({}));
  assertGenericError(revoked([]));
  assertGenericError(throwingGet());
  assertGenericError(throwingGet([]));
  assertGenericError(throwingGet(function () {}));
  for (const primitive of [null, undefined, 42, true, 10n, Symbol("mesaj")]) {
    assertGenericError(primitive);
  }
  assertGenericError(new String("MDF panel"));

  // Accessor-backed / sneaky messages are never coerced: zero getter/toString runs.
  let getterRuns = 0;
  const accessorMessage = {};
  Object.defineProperty(accessorMessage, "toString", {
    enumerable: true,
    get() { getterRuns += 1; throw new Error(secret); }
  });
  assertGenericError(accessorMessage);
  assert.equal(getterRuns, 0);

  let toStringRuns = 0;
  assertGenericError({
    toString() { toStringRuns += 1; return "MDF panel"; }
  });
  assert.equal(toStringRuns, 0);

  // Opaque fallbacks were previously returned verbatim, so callers concatenating
  // the result executed traps/getters; they now surface only the empty sentinel.
  for (const fallback of [revoked({}), revoked([]), throwingGet(), null, undefined, 42, Symbol("fallback"), new String("fallback")]) {
    const fromUnregistered = safeThrownMessage(new Error(secret), fallback);
    assert.equal(fromUnregistered, "");
    assertNoLeak(fromUnregistered);
    const fromBlank = safeThrownMessage("   ", fallback);
    assert.equal(fromBlank, "");
    assertNoLeak(fromBlank);
  }

  let fallbackTrapRuns = 0;
  const throwingFallback = throwingGet({}, () => { fallbackTrapRuns += 1; });
  assert.equal(safeThrownMessage(new Error(secret), throwingFallback), "");
  assert.equal(fallbackTrapRuns, 0);

  let fallbackGetterRuns = 0;
  const accessorFallback = {};
  Object.defineProperty(accessorFallback, "toString", {
    enumerable: true,
    get() { fallbackGetterRuns += 1; throw new Error(secret); }
  });
  assert.equal(safeThrownMessage(null, accessorFallback), "");
  assert.equal(fallbackGetterRuns, 0);

  // Opaque thrown values keep the dense fallback without reflection.
  let valueTrapRuns = 0;
  assert.equal(safeThrownMessage(throwingGet({}, () => { valueTrapRuns += 1; }), "fallback"), "fallback");
  assert.equal(valueTrapRuns, 0);
  assert.equal(safeThrownMessage(revoked({}), "fallback"), "fallback");
  assert.equal(safeThrownMessage(revoked([]), "fallback"), "fallback");

  // Dense valid messages, thrown strings and fallbacks are preserved exactly.
  const specific = createSafeValidationError("MDF panel miktarı pozitif olmalıdır.");
  assert.equal(specific.message, "MDF panel miktarı pozitif olmalıdır.");
  assert.equal(safeThrownMessage(specific, "fallback"), "MDF panel miktarı pozitif olmalıdır.");
  assert.equal(safeThrownMessage(specific, revoked({})), "MDF panel miktarı pozitif olmalıdır.");
  assert.equal(safeThrownMessage("fırlatılan metin", "fallback"), "fırlatılan metin");
  assert.equal(safeThrownMessage("", "fallback"), "fallback");
  assert.equal(safeThrownMessage("   ", "fallback"), "fallback");
  assert.equal(safeThrownMessage(new Error(secret), "fallback"), "fallback");
  assert.equal(safeThrownMessage(null, "fallback"), "fallback");
  assert.equal(safeThrownMessage("fırlatılan metin", ""), "fırlatılan metin");
  const emptySpecific = createSafeValidationError("");
  assert.equal(emptySpecific.message, "");
  assert.equal(safeThrownMessage(emptySpecific, "fallback"), "");

  // Dense production consumers keep their registered diagnostics and totals.
  assert.equal(calculateProjectCostLineTotalMinor(2.5, 1250, "MDF panel"), 3125);
  assert.throws(() => calculateProjectCostLineTotalMinor(1, -1, "MDF panel"), (error) => {
    assert.equal(error.message, "MDF panel birim fiyatı negatif olmayan güvenli bir tam sayı olmalıdır.");
    assertNoLeak(error.message);
    return true;
  });
});
