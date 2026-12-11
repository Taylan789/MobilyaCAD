import assert from "node:assert/strict";
import test from "node:test";
import { calculateProjectCostLineTotalMinor, calculateProjectCostSummary, PROJECT_COST_CATEGORIES } from "./projectCostSummary.ts";
import { safeThrownMessage } from "./safeThrownMessage.ts";

const line = (overrides = {}) => ({
  id: "material-board",
  category: "material",
  description: "MDF panel",
  quantity: 2.5,
  unit: "m2",
  unitPriceMinor: 1250,
  currencyCode: "TRY",
  ...overrides
});

test("boş proje maliyet listesi fiyat uydurmadan boş özet döndürür", () => {
  const summary = calculateProjectCostSummary([]);
  assert.equal(summary.status, "empty");
  assert.equal(summary.currencyCode, null);
  assert.equal(summary.lineCount, 0);
  assert.equal(summary.grandTotalMinor, 0);
  assert.deepEqual(summary.categoryTotalsMinor, {
    material: 0, hardware: 0, labor: 0, operation: 0, waste: 0, profit: 0
  });
});

test("malzeme, donanım, işçilik, operasyon, fire ve kâr açık girdilerden ayrı toplanır", () => {
  const summary = calculateProjectCostSummary([
    line(),
    line({ id: "hinges", category: "hardware", description: "Menteşe", quantity: 0.1, unit: "adet", unitPriceMinor: 50 }),
    line({ id: "labor", category: "labor", description: "Montaj", quantity: 1.5, unit: "saat", unitPriceMinor: 2000 }),
    line({ id: "operation", category: "operation", description: "Kesim operasyonu", quantity: 1, unit: "iş", unitPriceMinor: 500 }),
    line({ id: "waste", category: "waste", description: "Açık fire bedeli", quantity: 0.25, unit: "m2", unitPriceMinor: 400 }),
    line({ id: "profit", category: "profit", description: "Açık kâr kalemi", quantity: 1, unit: "kalem", unitPriceMinor: 750 })
  ]);

  assert.equal(summary.status, "ready");
  assert.equal(summary.currencyCode, "TRY");
  assert.equal(summary.lineCount, 6);
  assert.deepEqual(summary.lines.map((entry) => entry.lineTotalMinor), [3125, 5, 3000, 500, 100, 750]);
  assert.deepEqual(summary.categoryTotalsMinor, {
    material: 3125, hardware: 5, labor: 3000, operation: 500, waste: 100, profit: 750
  });
  assert.equal(summary.grandTotalMinor, 7480);
});

test("0.1 ve 0.2 miktarlar ayrı satırlarda ondalık kayma üretmeden hesaplanır", () => {
  const summary = calculateProjectCostSummary([
    line({ id: "fraction-a", quantity: 0.1, unitPriceMinor: 100 }),
    line({ id: "fraction-b", quantity: 0.2, unitPriceMinor: 100 })
  ]);
  assert.deepEqual(summary.lines.map((entry) => entry.lineTotalMinor), [10, 20]);
  assert.equal(summary.grandTotalMinor, 30);
});

test("her satır en yakın küçük para birimine yarım-yukarı yuvarlanır", () => {
  const summary = calculateProjectCostSummary([
    line({ id: "half-a", quantity: 0.5, unitPriceMinor: 1 }),
    line({ id: "half-b", quantity: 0.5, unitPriceMinor: 1 })
  ]);
  assert.deepEqual(summary.lines.map((entry) => entry.lineTotalMinor), [1, 1]);
  assert.equal(summary.grandTotalMinor, 2);
});

test("açık kaynak referansı ve sıfır birim fiyat korunur", () => {
  const summary = calculateProjectCostSummary([
    line({ unitPriceMinor: 0, sourceReference: "atolye-fiyat-listesi:v3" })
  ]);
  assert.equal(summary.lines[0].unitPriceMinor, 0);
  assert.equal(summary.lines[0].lineTotalMinor, 0);
  assert.equal(summary.lines[0].sourceReference, "atolye-fiyat-listesi:v3");
});

test("kategori sözleşmesi altı açık maliyet türüyle sınırlıdır", () => {
  assert.deepEqual(PROJECT_COST_CATEGORIES, [
    "material", "hardware", "labor", "operation", "waste", "profit"
  ]);
});

test("farklı para birimleri ve geçersiz para birimi kodları reddedilir", () => {
  assert.throws(
    () => calculateProjectCostSummary([
      line(),
      line({ id: "other-currency", currencyCode: "USD" })
    ]),
    /farklı para birimleri/
  );
  assert.throws(
    () => calculateProjectCostSummary([line({ currencyCode: "try" })]),
    /üç büyük harf/
  );
});

test("geçersiz miktar, hassasiyet ve birim fiyat reddedilir", () => {
  for (const quantity of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, 0.0000001]) {
    assert.throws(() => calculateProjectCostSummary([line({ quantity })]));
  }
  for (const unitPriceMinor of [-1, 1.5, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => calculateProjectCostSummary([line({ unitPriceMinor })]));
  }
});

test("kimlikler benzersiz olmalı ve bilinmeyen alanlar sessizce yutulmamalıdır", () => {
  assert.throws(
    () => calculateProjectCostSummary([line(), line({ id: "material-board" })]),
    /Yinelenen proje maliyet kalemi kimliği/
  );
  assert.throws(
    () => calculateProjectCostSummary([line({ untrackedPrice: 100 })]),
    /desteklenmeyen alan/
  );
});

test("açıklama, birim, kategori ve kaynak referansı doğrulanır", () => {
  for (const invalid of [
    { description: " " },
    { unit: " " },
    { category: "discount" },
    { sourceReference: " " }
  ]) {
    assert.throws(() => calculateProjectCostSummary([line(invalid)]));
  }
});

test("satır veya proje toplamı güvenli tam sayı aralığını aşarsa reddedilir", () => {
  assert.throws(
    () => calculateProjectCostSummary([
      line({ quantity: Number.MAX_SAFE_INTEGER, unitPriceMinor: 2 })
    ]),
    /güvenli tam sayı aralığını/
  );
  assert.throws(
    () => calculateProjectCostSummary([
      line({ id: "large-a", quantity: 1, unitPriceMinor: Number.MAX_SAFE_INTEGER }),
      line({ id: "large-b", quantity: 1, unitPriceMinor: 1 })
    ]),
    /güvenli tam sayı aralığını/
  );
});


test("structured edge direction is preserved and limited to material lines", () => {
  const summary = calculateProjectCostSummary([line({ edgeDirection: "top" })]);
  assert.equal(summary.lines[0].edgeDirection, "top");
  for (const invalid of ["front", "TOP", null]) {
    assert.throws(() => calculateProjectCostSummary([line({ edgeDirection: invalid })]), /kenar yönü/);
  }
  assert.throws(() => calculateProjectCostSummary([line({ category: "labor", edgeDirection: "left" })]), /kenar yönü/);
});
test("cost-line accessors are rejected without invoking getters", () => {
  const raw = line();
  let getterCalls = 0;
  Object.defineProperty(raw, "quantity", {
    enumerable: true, configurable: true,
    get() { getterCalls += 1; return 2.5; }
  });
  assert.throws(() => calculateProjectCostSummary([raw]), /own enumerable data property/);
  assert.equal(getterCalls, 0);
});

test("inherited cost-line getters cannot supply missing fields", () => {
  const raw = line();
  delete raw.quantity;
  let getterCalls = 0;
  assert.equal(Object.getOwnPropertyDescriptor(Object.prototype, "quantity"), undefined);
  try {
    Object.defineProperty(Object.prototype, "quantity", {
      configurable: true,
      get() { getterCalls += 1; return 2.5; }
    });
    assert.throws(() => calculateProjectCostSummary([raw]), /miktarı/);
    assert.equal(getterCalls, 0);
  } finally {
    Reflect.deleteProperty(Object.prototype, "quantity");
  }
});

test("cost-line arrays reject sparse, extended and oversized inputs", () => {
  const sparse = new Array(1);
  assert.throws(() => calculateProjectCostSummary(sparse), /yoğun/);
  const extended = [line()];
  extended.extra = true;
  assert.throws(() => calculateProjectCostSummary(extended), /sıralı indeks/);
  assert.throws(() => calculateProjectCostSummary(new Array(10_001)), /10.000 satırlık/);
});

test("cost-line reflection failures become safe validation errors", () => {
  const arrayProxy = new Proxy([line()], {
    ownKeys() { throw new Error("cost array ownKeys failed"); }
  });
  assert.throws(() => calculateProjectCostSummary(arrayProxy), /güvenli biçimde incelenemedi/);
  const lineProxy = new Proxy(line(), {
    getOwnPropertyDescriptor(target, key) {
      if (key === "quantity") throw new Error("cost line descriptor failed");
      return Reflect.getOwnPropertyDescriptor(target, key);
    }
  });
  assert.throws(() => calculateProjectCostSummary([lineProxy]), /güvenli biçimde incelenemedi/);
});

test("null-prototype cost-line records remain supported", () => {
  const safeLine = Object.assign(Object.create(null), line());
  const summary = calculateProjectCostSummary([safeLine]);
  assert.equal(summary.status, "ready");
  assert.equal(summary.grandTotalMinor, 3125);
});


test("opaque thrown values from cost-input reflection are never inspected", () => {
  let opaqueTrapCalls = 0;
  const opaque = new Proxy({}, {
    getPrototypeOf() { opaqueTrapCalls += 1; throw new Error("opaque getPrototypeOf"); },
    get() { opaqueTrapCalls += 1; throw new Error("opaque get"); },
    ownKeys() { opaqueTrapCalls += 1; throw new Error("opaque ownKeys"); },
    getOwnPropertyDescriptor() { opaqueTrapCalls += 1; throw new Error("opaque descriptor"); }
  });
  const input = new Proxy([line()], {
    ownKeys() { throw opaque; }
  });

  assert.throws(() => calculateProjectCostSummary(input), (error) => {
    assert.equal(
      safeThrownMessage(error, "fallback"),
      "Proje maliyet kalemleri güvenli biçimde incelenemedi."
    );
    return true;
  });
  assert.equal(opaqueTrapCalls, 0);
});

test("DOM-412: maliyet satırı etiketi opak Proxy/accessor girdilerinde ham mesaj sızdırmadan kayıtlı tanıya eşlenir; dense tutarlar korunur", () => {
  const secret = "DOM412_GIZLI_PROXY_MESAJI";
  const generic = "Maliyet satırı etiketi güvenli biçimde incelenemedi.";
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwingGet = (target = {}) => new Proxy(target, {
    get() { throw new Error(secret); }
  });
  const assertNoLeak = (text) => {
    assert.equal(String(text).includes(secret), false);
    assert.equal(String(text).includes("IsArray"), false);
    assert.equal(String(text).includes("revoked"), false);
    assert.equal(String(text).includes("Symbol"), false);
  };
  const assertGeneric = (fn) => {
    assert.throws(fn, (error) => {
      assert.equal(error.message, generic);
      assert.equal(safeThrownMessage(error, "fallback"), generic);
      assertNoLeak(error.message);
      return true;
    });
  };

  // Opaque labels were previously coerced into diagnostics, executing traps
  // and leaking their messages (or a raw TypeError for symbols).
  assertGeneric(() => calculateProjectCostLineTotalMinor(1, 100, revoked({})));
  assertGeneric(() => calculateProjectCostLineTotalMinor(1, 100, revoked([])));
  assertGeneric(() => calculateProjectCostLineTotalMinor(1, 100, throwingGet()));
  assertGeneric(() => calculateProjectCostLineTotalMinor(1, 100, throwingGet([])));
  assertGeneric(() => calculateProjectCostLineTotalMinor(revoked({}), revoked([]), revoked({})));
  for (const primitive of [null, 42, true, Symbol("etiket")]) {
    assertGeneric(() => calculateProjectCostLineTotalMinor(1, 100, primitive));
  }
  assertGeneric(() => calculateProjectCostLineTotalMinor(1, 100, new String("MDF panel")));

  // Accessor-backed / sneaky labels are never coerced: zero getter/toString runs.
  let getterRuns = 0;
  const accessorLabel = {};
  Object.defineProperty(accessorLabel, "toString", {
    enumerable: true,
    get() { getterRuns += 1; throw new Error(secret); }
  });
  assertGeneric(() => calculateProjectCostLineTotalMinor(1, 100, accessorLabel));
  assert.equal(getterRuns, 0);

  let toStringRuns = 0;
  const sneakyLabel = {
    toString() { toStringRuns += 1; return "MDF panel"; }
  };
  assertGeneric(() => calculateProjectCostLineTotalMinor(1, 100, sneakyLabel));
  assert.equal(toStringRuns, 0);

  // Opaque quantity/unit-price values keep their specific registered diagnostics.
  assert.throws(() => calculateProjectCostLineTotalMinor(throwingGet(), 100, "MDF panel"), (error) => {
    assert.equal(error.message, "MDF panel miktarı pozitif, sonlu ve güvenli aralıkta bir sayı olmalıdır.");
    assertNoLeak(error.message);
    return true;
  });
  assert.throws(() => calculateProjectCostLineTotalMinor(1, revoked([]), "MDF panel"), (error) => {
    assert.equal(error.message, "MDF panel birim fiyatı negatif olmayan güvenli bir tam sayı olmalıdır.");
    assertNoLeak(error.message);
    return true;
  });

  // Default and blank labels keep the standard diagnostic prefix.
  assert.throws(() => calculateProjectCostLineTotalMinor(1.0000001, 100), (error) => {
    assert.equal(error.message, "Maliyet satırı miktarı en fazla 6 anlamlı ondalık basamak içerebilir.");
    return true;
  });
  assert.throws(() => calculateProjectCostLineTotalMinor(1, -1, "   "), (error) => {
    assert.equal(error.message, "Maliyet satırı birim fiyatı negatif olmayan güvenli bir tam sayı olmalıdır.");
    return true;
  });

  // Dense valid quantities/prices keep six-decimal half-up minor totals.
  assert.equal(calculateProjectCostLineTotalMinor(0.000001, 500000), 1);
  assert.equal(calculateProjectCostLineTotalMinor(0.000001, 499999), 0);
  assert.equal(calculateProjectCostLineTotalMinor(2.5, 1250, "MDF panel"), 3125);
  assert.equal(calculateProjectCostLineTotalMinor(0.42, 25), 11);
  const summary = calculateProjectCostSummary([line()]);
  assert.equal(summary.status, "ready");
  assert.equal(summary.grandTotalMinor, 3125);
});
