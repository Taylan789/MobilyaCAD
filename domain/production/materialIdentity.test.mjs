import assert from "node:assert/strict";
import test from "node:test";

import { normalizeMaterialCatalogLabel } from "./materialIdentity.ts";
import { hasUtf8ByteLengthAtMost } from "./jsonUtf8ByteLimit.ts";
import { copyDenseDataRecordList } from "./descriptorSafeInput.ts";

const secret = "DOM411_GIZLI_PROXY_MESAJI";

function revoked(target) {
  const revocable = Proxy.revocable(target, {});
  revocable.revoke();
  return revocable.proxy;
}

function throwingGet(target = {}) {
  return new Proxy(target, {
    get() {
      throw new Error(secret);
    }
  });
}

function assertNoLeak(text) {
  assert.equal(String(text).includes(secret), false);
  assert.equal(String(text).includes("IsArray"), false);
  assert.equal(String(text).includes("revoked"), false);
  assert.equal(String(text).includes("normalize"), false);
  assert.equal(String(text).includes("charCodeAt"), false);
}

test("DOM-411: malzeme katalog adı normalizasyonu opak Proxy/accessor girdilerinde ham mesaj sızdırmadan kayıtlı tanıya eşlenir; dense etiketler korunur", () => {
  const generic = "Malzeme katalog adı güvenli biçimde incelenemedi.";
  const assertGeneric = (fn) => {
    assert.throws(fn, (error) => {
      assert.equal(error.message, generic);
      assertNoLeak(error.message);
      return true;
    });
  };

  assertGeneric(() => normalizeMaterialCatalogLabel(revoked({})));
  assertGeneric(() => normalizeMaterialCatalogLabel(revoked([])));
  // A throwing-`get` Proxy that still answers descriptor reflection is a
  // non-string label; its trap message must never leak either way.
  for (const candidate of [throwingGet(), throwingGet([])]) {
    assert.throws(() => normalizeMaterialCatalogLabel(candidate), (error) => {
      assert.equal(error.message, "Malzeme katalog adı metin olmalıdır.");
      assertNoLeak(error.message);
      return true;
    });
  }
  // Null/undefined/primitive non-strings keep their specific registered diagnostic.
  for (const primitive of [null, undefined, 42, true]) {
    assert.throws(() => normalizeMaterialCatalogLabel(primitive), (error) => {
      assert.equal(error.message, "Malzeme katalog adı metin olmalıdır.");
      assertNoLeak(error.message);
      return true;
    });
  }

  // Accessor-backed string object: typeof is object, never coerced via toString/get trap.
  let getterRuns = 0;
  const accessor = {};
  Object.defineProperty(accessor, "normalize", {
    enumerable: true,
    get() {
      getterRuns += 1;
      throw new Error(secret);
    }
  });
  assertGeneric(() => normalizeMaterialCatalogLabel(accessor));
  assert.equal(getterRuns, 0);

  let toStringRuns = 0;
  const sneaky = {
    toString() {
      toStringRuns += 1;
      return "MDF 18";
    }
  };
  assert.throws(() => normalizeMaterialCatalogLabel(sneaky), (error) => {
    assert.equal(error.message, "Malzeme katalog adı metin olmalıdır.");
    assertNoLeak(error.message);
    return true;
  });
  assert.equal(toStringRuns, 0);

  // Dense valid labels keep the existing NFKC/whitespace/case contract.
  assert.equal(normalizeMaterialCatalogLabel("  MDF   18\t"), "mdf 18");
  assert.equal(normalizeMaterialCatalogLabel("ＷＯＯＤ 60"), "wood 60");
  assert.equal(normalizeMaterialCatalogLabel(""), "");
  assert.equal(normalizeMaterialCatalogLabel("  Çam   Ahşap "), "çam ahşap");
});

test("DOM-411: UTF-8 byte sınırı opak Proxy/accessor girdilerinde ham mesaj sızdırmadan kayıtlı tanıya eşlenir; dense bayt sayımı korunur", () => {
  const generic = "UTF-8 byte sınırı güvenli biçimde incelenemedi.";
  const assertGeneric = (fn) => {
    assert.throws(fn, (error) => {
      assert.equal(error.message, generic);
      assertNoLeak(error.message);
      return true;
    });
  };

  assertGeneric(() => hasUtf8ByteLengthAtMost(revoked({}), 10));
  assertGeneric(() => hasUtf8ByteLengthAtMost(revoked([]), 10));
  assertGeneric(() => hasUtf8ByteLengthAtMost(throwingGet(), 10));
  assertGeneric(() => hasUtf8ByteLengthAtMost(throwingGet([]), 10));
  assertGeneric(() => hasUtf8ByteLengthAtMost(null, 10));
  assertGeneric(() => hasUtf8ByteLengthAtMost(42, 10));
  assertGeneric(() => hasUtf8ByteLengthAtMost("abc", revoked({})));
  assertGeneric(() => hasUtf8ByteLengthAtMost("abc", Number.NaN));
  assertGeneric(() => hasUtf8ByteLengthAtMost("abc", Number.POSITIVE_INFINITY));

  // Length accessor must not execute.
  let lengthRuns = 0;
  const accessorString = {};
  Object.defineProperty(accessorString, "length", {
    enumerable: true,
    get() {
      lengthRuns += 1;
      throw new Error(secret);
    }
  });
  assertGeneric(() => hasUtf8ByteLengthAtMost(accessorString, 10));
  assert.equal(lengthRuns, 0);

  // Dense valid inputs preserve the exact TextEncoder-compatible contract.
  assert.equal(hasUtf8ByteLengthAtMost("plain ASCII", 11), true);
  assert.equal(hasUtf8ByteLengthAtMost("plain ASCII", 10), false);
  assert.equal(hasUtf8ByteLengthAtMost("🪵", 4), true);
  assert.equal(hasUtf8ByteLengthAtMost("🪵", 3), false);
  assert.equal(hasUtf8ByteLengthAtMost("", 0), true);
  assert.equal(hasUtf8ByteLengthAtMost("é", new TextEncoder().encode("é").byteLength), true);
});

test("DOM-411: descriptor-safe liste kopyası opak etiket/maksimum girdilerinde ham mesaj sızdırmadan kayıtlı tanıya eşlenir; dense satırlar korunur", () => {
  const allowed = new Set(["id", "thicknessMm"]);
  const rows = [{ id: "mdf-18", thicknessMm: 18 }];
  const before = JSON.stringify(rows);

  const genericMessage = (prefix) => prefix + " güvenli biçimde incelenemedi.";
  const assertGeneric = (fn, expected) => {
    assert.throws(fn, (error) => {
      assert.equal(error.message, expected);
      assertNoLeak(error.message);
      return true;
    });
  };

  const throwingLabel = {
    toString() {
      throw new Error(secret);
    }
  };
  const labelProxy = throwingGet();
  assertGeneric(
    () => copyDenseDataRecordList(rows, throwingLabel, allowed, 10),
    "Liste etiketi güvenli biçimde incelenemedi."
  );
  assertGeneric(
    () => copyDenseDataRecordList(rows, labelProxy, allowed, 10),
    "Liste etiketi güvenli biçimde incelenemedi."
  );
  assertGeneric(
    () => copyDenseDataRecordList(rows, null, allowed, 10),
    "Liste etiketi güvenli biçimde incelenemedi."
  );
  assertGeneric(
    () => copyDenseDataRecordList(rows, "Etiket", allowed, revoked({})),
    genericMessage("Etiket")
  );
  assertGeneric(
    () => copyDenseDataRecordList(rows, "Etiket", allowed, Number.NaN),
    genericMessage("Etiket")
  );
  assertGeneric(
    () => copyDenseDataRecordList(revoked([]), "Etiket", allowed, 10),
    genericMessage("Etiket")
  );
  assertGeneric(
    () => copyDenseDataRecordList(revoked({}), "Etiket", allowed, 10),
    genericMessage("Etiket")
  );

  // Specific registered diagnostics are preserved for dense invalid inputs.
  assert.throws(
    () => copyDenseDataRecordList("not-a-list", "Etiket", allowed, 10),
    (error) => {
      assert.equal(error.message, "Etiket liste olmalı ve 10 satırı aşmamalıdır.");
      assertNoLeak(error.message);
      return true;
    }
  );
  assert.throws(
    () => copyDenseDataRecordList([{ bad: 1 }], "Etiket", allowed, 10),
    /desteklenmeyen alan/
  );

  const copied = copyDenseDataRecordList(rows, "Etiket", allowed, 10);
  assert.equal(copied.length, 1);
  assert.equal(copied[0].id, "mdf-18");
  assert.equal(copied[0].thicknessMm, 18);
  assert.equal(JSON.stringify(rows), before);
  // Copy is detached: mutating the copy does not mutate the source row.
  copied[0].thicknessMm = 99;
  assert.equal(rows[0].thicknessMm, 18);
});
