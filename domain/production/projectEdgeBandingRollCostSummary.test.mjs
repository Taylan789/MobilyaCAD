import assert from "node:assert/strict";
import test from "node:test";
import { calculateProjectEdgeBandingRollCostSummary } from "./projectEdgeBandingRollCostSummary.ts";

const readyRollPlan = () => ({
  status: "ready",
  plans: [
    {
      edgeBandingId: "pvc-b",
      consumedLengthMm: 1000,
      wasteAllowanceMm: 0,
      requiredLengthMm: 1000,
      rollLengthMm: 1000,
      rollCount: 1,
      purchasedLengthMm: 1000,
      leftoverLengthMm: 0,
      partIds: ["part-b"],
      furnitureIds: ["cab-b"],
      sourceReference: "rulo-b:v1"
    },
    {
      edgeBandingId: "pvc-a",
      consumedLengthMm: 1000,
      wasteAllowanceMm: 0,
      requiredLengthMm: 1000,
      rollLengthMm: 500,
      rollCount: 2,
      purchasedLengthMm: 1000,
      leftoverLengthMm: 0,
      partIds: ["part-a"],
      furnitureIds: ["cab-a"],
      sourceReference: "rulo-a:v1"
    }
  ],
  missingRollSpecs: [],
  diagnostics: []
});

const price = (overrides = {}) => ({
  edgeBandingId: "pvc-a",
  unit: "rulo",
  unitPriceMinor: 25000,
  currencyCode: "TRY",
  sourceReference: "atolye-fiyat-listesi:v2",
  ...overrides
});

test("rulo adedi üzerinden açık fiyatları quote-ready material satırlarına dönüştürür ve kaynakları korur", () => {
  const result = calculateProjectEdgeBandingRollCostSummary(readyRollPlan(), [
    price({ edgeBandingId: "pvc-b", unitPriceMinor: 12000, sourceReference: "fiyat-b:v1" }),
    price()
  ]);
  assert.equal(result.status, "ready");
  assert.equal(result.currencyCode, "TRY");
  assert.equal(result.requiredLineCount, 2);
  assert.equal(result.pricedLineCount, 2);
  assert.deepEqual(result.missingPrices, []);
  assert.deepEqual(result.costSummary?.lines.map((line) => [line.id, line.quantity, line.unitPriceMinor, line.lineTotalMinor]), [
    ["edge-roll-0001", 2, 25000, 50000],
    ["edge-roll-0002", 1, 12000, 12000]
  ]);
  assert.equal(result.costSummary?.categoryTotalsMinor.material, 62000);
  assert.equal(result.costSummary?.grandTotalMinor, 62000);
  assert.deepEqual(result.lineSources.map((source) => source.edgeBandingId), ["pvc-a", "pvc-b"]);
  assert.deepEqual(result.lineSources[0].partIds, ["part-a"]);
  assert.equal(result.lineSources[0].planSourceReference, "rulo-a:v1");
  assert.equal(result.lineSources[0].priceSourceReference, "atolye-fiyat-listesi:v2");
});

test("explicit zero price is accepted without inferring a price", () => {
  const result = calculateProjectEdgeBandingRollCostSummary(readyRollPlan(), [
    price({ unitPriceMinor: 0, sourceReference: "free-sample" }),
    price({ edgeBandingId: "pvc-b", unitPriceMinor: 0 })
  ]);
  assert.equal(result.status, "ready");
  assert.equal(result.costSummary?.grandTotalMinor, 0);
  assert.equal(result.costSummary?.lines[0].unitPriceMinor, 0);
});

test("missing roll prices produce an incomplete result without partial cost lines", () => {
  const result = calculateProjectEdgeBandingRollCostSummary(readyRollPlan(), [price()]);
  assert.equal(result.status, "incomplete");
  assert.equal(result.requiredLineCount, 2);
  assert.equal(result.pricedLineCount, 1);
  assert.deepEqual(result.missingPrices, ["pvc-b"]);
  assert.equal(result.costSummary, null);
  assert.deepEqual(result.lineSources, []);
});

test("mixed currencies and unused catalog prices block the complete cost summary", () => {
  const mixed = calculateProjectEdgeBandingRollCostSummary(readyRollPlan(), [
    price({ currencyCode: "TRY" }),
    price({ edgeBandingId: "pvc-b", currencyCode: "USD" })
  ]);
  assert.equal(mixed.status, "blocked");
  assert.equal(mixed.costSummary, null);
  const unused = calculateProjectEdgeBandingRollCostSummary(readyRollPlan(), [
    price(),
    price({ edgeBandingId: "pvc-b" }),
    price({ edgeBandingId: "pvc-unused" })
  ]);
  assert.equal(unused.status, "blocked");
  assert.match(unused.diagnostics[0], /bulunmayan rulo fiyatları/);
  assert.equal(unused.costSummary, null);
});

test("duplicate, unknown, wrong-unit, invalid-currency and invalid-price inputs fail closed", () => {
  const valid = price();
  const invalidTables = [
    [valid, valid],
    [{ ...valid, extra: true }],
    [{ ...valid, unit: "metre" }],
    [{ ...valid, currencyCode: "try" }],
    [{ ...valid, unitPriceMinor: -1 }],
    [{ ...valid, unitPriceMinor: 1.5 }],
    [{ ...valid, sourceReference: " " }]
  ];
  for (const table of invalidTables) {
    const result = calculateProjectEdgeBandingRollCostSummary(readyRollPlan(), table);
    assert.equal(result.status, "blocked", JSON.stringify(table));
    assert.equal(result.costSummary, null);
  }
});

test("roll plan arithmetic and source IDs are revalidated before pricing", () => {
  const plan = readyRollPlan();
  plan.plans[0].rollCount = 2;
  const result = calculateProjectEdgeBandingRollCostSummary(plan, [
    price(),
    price({ edgeBandingId: "pvc-b", unitPriceMinor: 12000 })
  ]);
  assert.equal(result.status, "blocked");
  assert.equal(result.costSummary, null);
  const invalidSource = readyRollPlan();
  invalidSource.plans[0].partIds = ["part-b", "part-b"];
  assert.equal(calculateProjectEdgeBandingRollCostSummary(invalidSource, []).status, "blocked");
});

test("minimum roll count is enforced even when purchased length and leftover are consistent", () => {
  const plan = readyRollPlan();
  plan.plans[0].rollCount = 2;
  plan.plans[0].purchasedLengthMm = 2000;
  plan.plans[0].leftoverLengthMm = 1000;
  const result = calculateProjectEdgeBandingRollCostSummary(plan, [
    price(),
    price({ edgeBandingId: "pvc-b", unitPriceMinor: 12000 })
  ]);
  assert.equal(result.status, "blocked");
  assert.equal(result.costSummary, null);
  assert.match(result.diagnostics[0], /rulo adedi gerekli uzunluk için en düşük tam rulo adedi olmalıdır/);
});

test("incomplete roll quantity plan propagates missing roll specifications", () => {
  const result = calculateProjectEdgeBandingRollCostSummary({
    status: "incomplete",
    plans: null,
    missingRollSpecs: ["pvc-a"],
    diagnostics: ["Rulo uzunluğu tanımlanmalı."]
  }, []);
  assert.equal(result.status, "incomplete");
  assert.deepEqual(result.missingRollSpecs, ["pvc-a"]);
  assert.equal(result.costSummary, null);
});

test("invalid roll price inputs are blocked even when the quantity plan is incomplete", () => {
  const result = calculateProjectEdgeBandingRollCostSummary({
    status: "incomplete",
    plans: null,
    missingRollSpecs: ["pvc-a"],
    diagnostics: ["Rulo uzunluğu tanımlanmalı."]
  }, [price({ currencyCode: "try" })]);
  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics[0], /üç büyük harfli kod/);
  assert.equal(result.costSummary, null);
});

test("empty plan stays empty; unused prices are rejected", () => {
  const empty = calculateProjectEdgeBandingRollCostSummary({
    status: "empty", plans: [], missingRollSpecs: [], diagnostics: []
  }, []);
  assert.equal(empty.status, "empty");
  assert.equal(empty.costSummary, null);
  const unused = calculateProjectEdgeBandingRollCostSummary({
    status: "empty", plans: [], missingRollSpecs: [], diagnostics: []
  }, [price()]);
  assert.equal(unused.status, "blocked");
  assert.equal(unused.costSummary, null);
});

test("blocked roll plan remains blocked and exposes no cost output", () => {
  const result = calculateProjectEdgeBandingRollCostSummary({
    status: "blocked", plans: null, missingRollSpecs: [], diagnostics: ["Legacy katalog kimliği eksik."]
  }, [price()]);
  assert.equal(result.status, "blocked");
  assert.equal(result.costSummary, null);
  assert.equal(result.lineSources.length, 0);
});


test("roll price arrays and rows reject accessors, inherited fields, sparse arrays and reflection traps", () => {
  const plan = readyRollPlan();
  const valid = price();
  let getterCalls = 0;

  const accessorRow = { edgeBandingId: "pvc-a", unit: "rulo", currencyCode: "TRY" };
  Object.defineProperty(accessorRow, "unitPriceMinor", {
    enumerable: true,
    configurable: true,
    get() { getterCalls += 1; return 25000; }
  });
  const accessorResult = calculateProjectEdgeBandingRollCostSummary(plan, [accessorRow]);
  assert.equal(accessorResult.status, "blocked");
  assert.equal(accessorResult.costSummary, null);
  assert.equal(getterCalls, 0);

  const inheritedPrototype = Object.create(Object.prototype);
  Object.defineProperty(inheritedPrototype, "unitPriceMinor", {
    get() { getterCalls += 1; return 25000; }
  });
  const inheritedRow = Object.assign(Object.create(inheritedPrototype), {
    edgeBandingId: "pvc-a", unit: "rulo", currencyCode: "TRY"
  });
  assert.equal(calculateProjectEdgeBandingRollCostSummary(plan, [inheritedRow]).status, "blocked");
  assert.equal(getterCalls, 0);

  const indexAccessor = [valid];
  Object.defineProperty(indexAccessor, "0", {
    enumerable: true,
    configurable: true,
    get() { getterCalls += 1; return valid; }
  });
  assert.equal(calculateProjectEdgeBandingRollCostSummary(plan, indexAccessor).status, "blocked");
  assert.equal(getterCalls, 0);

  const sparse = new Array(1);
  assert.equal(calculateProjectEdgeBandingRollCostSummary(plan, sparse).status, "blocked");
  const extended = [valid];
  extended.extra = true;
  assert.equal(calculateProjectEdgeBandingRollCostSummary(plan, extended).status, "blocked");

  const proxy = new Proxy([valid], {
    getOwnPropertyDescriptor(target, key) {
      if (key === "0") throw new Error("roll price descriptor trap failed");
      return Reflect.getOwnPropertyDescriptor(target, key);
    }
  });
  const proxyResult = calculateProjectEdgeBandingRollCostSummary(plan, proxy);
  assert.equal(proxyResult.status, "blocked");
  assert.match(proxyResult.diagnostics.join(" "), /güvenli biçimde incelenemedi/);
  assert.equal(proxyResult.diagnostics.join(" ").includes("descriptor trap failed"), false);
});

test("DOM-361: rulo planı zarfı, satır alanları ve kaynak kimlikleri accessor/sparse girdileri getter çalıştırmadan reddeder", () => {
  const prices = [price(), price({ edgeBandingId: "pvc-b", unitPriceMinor: 12000 })];
  let getterCalls = 0;
  const defineGetter = (target, key, value) => Object.defineProperty(target, key, {
    enumerable: true,
    configurable: true,
    get() { getterCalls += 1; return value; }
  });

  const accessorStatus = readyRollPlan();
  defineGetter(accessorStatus, "status", "ready");
  const statusResult = calculateProjectEdgeBandingRollCostSummary(accessorStatus, prices);
  assert.equal(statusResult.status, "blocked");
  assert.equal(statusResult.costSummary, null);
  assert.equal(getterCalls, 0);

  const accessorPlans = readyRollPlan();
  defineGetter(accessorPlans.plans, "0", accessorPlans.plans[0]);
  assert.equal(calculateProjectEdgeBandingRollCostSummary(accessorPlans, prices).status, "blocked");
  assert.equal(getterCalls, 0);

  const accessorField = readyRollPlan();
  defineGetter(accessorField.plans[1], "rollCount", 2);
  assert.equal(calculateProjectEdgeBandingRollCostSummary(accessorField, prices).status, "blocked");
  assert.equal(getterCalls, 0);

  const accessorPartIds = readyRollPlan();
  defineGetter(accessorPartIds.plans[0].partIds, "0", "part-b");
  assert.equal(calculateProjectEdgeBandingRollCostSummary(accessorPartIds, prices).status, "blocked");
  assert.equal(getterCalls, 0);

  const accessorMissing = { status: "incomplete", plans: null, missingRollSpecs: ["pvc-a"], diagnostics: ["Rulo uzunluğu tanımlanmalı."] };
  defineGetter(accessorMissing.missingRollSpecs, "0", "pvc-a");
  assert.equal(calculateProjectEdgeBandingRollCostSummary(accessorMissing, []).status, "blocked");
  assert.equal(getterCalls, 0);

  const sparsePlans = readyRollPlan();
  delete sparsePlans.plans[0];
  assert.equal(calculateProjectEdgeBandingRollCostSummary(sparsePlans, prices).status, "blocked");

  const sparsePartIds = readyRollPlan();
  delete sparsePartIds.plans[0].partIds[0];
  assert.equal(calculateProjectEdgeBandingRollCostSummary(sparsePartIds, prices).status, "blocked");

  const extendedPlans = readyRollPlan();
  extendedPlans.plans.extra = true;
  assert.equal(calculateProjectEdgeBandingRollCostSummary(extendedPlans, prices).status, "blocked");
  assert.equal(getterCalls, 0);

  const dense = calculateProjectEdgeBandingRollCostSummary(readyRollPlan(), prices);
  assert.equal(dense.status, "ready");
  assert.equal(dense.costSummary?.grandTotalMinor, 62000);
  assert.deepEqual(dense.lineSources.map((source) => [source.edgeBandingId, source.rollCount, source.rollLengthMm, source.purchasedLengthMm]), [
    ["pvc-a", 2, 500, 1000],
    ["pvc-b", 1, 1000, 1000]
  ]);
  assert.deepEqual(dense.lineSources[0].partIds, ["part-a"]);
  assert.deepEqual(dense.lineSources[0].furnitureIds, ["cab-a"]);
});

test("DOM-392: iptal edilmiş ve fırlatan Proxy rulo planı girdileri ham mesaj sızdırmadan atomik bloklanır", () => {
  const secret = "DOM392_GIZLI_PROXY_MESAJI";
  const prices = [price(), price({ edgeBandingId: "pvc-b", unitPriceMinor: 12000 })];
  const assertBlockedWithoutLeak = (result) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.costSummary, null);
    assert.deepEqual(result.lineSources, []);
    assert.equal(result.diagnostics.length, 1);
    assert.equal(result.diagnostics.join("\n").includes(secret), false);
    assert.equal(result.diagnostics.join("\n").includes("IsArray"), false);
    assert.equal(result.diagnostics.join("\n").includes("revoked"), false);
  };

  const revokedPlan = Proxy.revocable(readyRollPlan(), {});
  revokedPlan.revoke();
  const revokedResult = calculateProjectEdgeBandingRollCostSummary(revokedPlan.proxy, prices);
  assertBlockedWithoutLeak(revokedResult);
  // DOM-439: the envelope record classification is now guarded, so a revoked
  // roll-plan envelope surfaces its label diagnostic instead of the whole-summary generic.
  assert.equal(revokedResult.diagnostics[0], "Rulo planı güvenli biçimde incelenemedi.");

  const throwingEnvelope = new Proxy(readyRollPlan(), {
    getPrototypeOf() {
      throw new Error(secret);
    }
  });
  assertBlockedWithoutLeak(calculateProjectEdgeBandingRollCostSummary(throwingEnvelope, prices));

  const planWithThrowingPartIds = readyRollPlan();
  planWithThrowingPartIds.plans[1].partIds = new Proxy(["part-a"], {
    ownKeys() {
      throw new Error(secret);
    }
  });
  assertBlockedWithoutLeak(calculateProjectEdgeBandingRollCostSummary(planWithThrowingPartIds, prices));

  const revokedPrices = Proxy.revocable(prices, {});
  revokedPrices.revoke();
  assertBlockedWithoutLeak(calculateProjectEdgeBandingRollCostSummary(readyRollPlan(), revokedPrices.proxy));

  const densePlan = readyRollPlan();
  const densePrices = [price(), price({ edgeBandingId: "pvc-b", unitPriceMinor: 12000 })];
  const denseSnapshot = JSON.parse(JSON.stringify({ densePlan, densePrices }));
  const ready = calculateProjectEdgeBandingRollCostSummary(densePlan, densePrices);
  assert.equal(ready.status, "ready");
  assert.equal(ready.currencyCode, "TRY");
  assert.equal(ready.requiredLineCount, 2);
  assert.equal(ready.pricedLineCount, 2);
  assert.equal(ready.costSummary?.grandTotalMinor, 62000);
  assert.deepEqual(ready.lineSources.map((source) => [source.edgeBandingId, source.rollCount, source.rollLengthMm, source.purchasedLengthMm]), [
    ["pvc-a", 2, 500, 1000],
    ["pvc-b", 1, 1000, 1000]
  ]);
  assert.deepEqual(ready.lineSources[0].partIds, ["part-a"]);
  assert.deepEqual(ready.lineSources[0].furnitureIds, ["cab-a"]);
  assert.equal(ready.lineSources[0].planSourceReference, "rulo-a:v1");
  assert.equal(ready.lineSources[0].priceSourceReference, "atolye-fiyat-listesi:v2");
  assert.deepEqual({ densePlan, densePrices }, denseSnapshot);
});

test("DOM-430 roll-cost string-list classifications never leak opaque reflection failures", () => {
  const secret = "dom430-opaque-secret";
  const prices = [price(), price({ edgeBandingId: "pvc-b", unitPriceMinor: 12000 })];
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwing = (target) => new Proxy(target, {
    getPrototypeOf() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); }
  });
  const assertBlocked = (result, diagnostics) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.costSummary, null);
    assert.deepEqual(result.lineSources, []);
    assert.deepEqual(result.diagnostics, diagnostics);
    const serialized = JSON.stringify(result.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };

  // Opaque inner ID lists surface their label diagnostic (DOM-426..429 pattern).
  const revokedPartIds = readyRollPlan();
  revokedPartIds.plans[0].partIds = revoked(["part-b"]);
  assert.doesNotThrow(() => {
    assertBlocked(calculateProjectEdgeBandingRollCostSummary(revokedPartIds, prices),
      ["Rulo planının 1. satırı Part ID'leri güvenli biçimde incelenemedi."]);
  });
  const throwingFurnitureIds = readyRollPlan();
  throwingFurnitureIds.plans[1].furnitureIds = throwing(["cab-a"]);
  assertBlocked(calculateProjectEdgeBandingRollCostSummary(throwingFurnitureIds, prices),
    ["Rulo planının 2. satırı mobilya ID'leri güvenli biçimde incelenemedi."]);
  const denseStringPartIds = readyRollPlan();
  denseStringPartIds.plans[0].partIds = "x";
  assertBlocked(calculateProjectEdgeBandingRollCostSummary(denseStringPartIds, prices),
    ["Rulo planının 1. satırı Part ID'leri en fazla 10000 kaynak kimliğinden oluşan bir liste olmalıdır."]);

  // Opaque envelope text lists surface their own label diagnostics.
  assertBlocked(calculateProjectEdgeBandingRollCostSummary({
    status: "incomplete", plans: null, missingRollSpecs: revoked(["pvc-a"]), diagnostics: ["Rulo uzunluğu tanımlanmalı."]
  }, []), ["Eksik rulo tanımları güvenli biçimde incelenemedi."]);
  const throwingDiagnostics = readyRollPlan();
  throwingDiagnostics.diagnostics = throwing([]);
  assertBlocked(calculateProjectEdgeBandingRollCostSummary(throwingDiagnostics, prices),
    ["Rulo planı tanıları güvenli biçimde incelenemedi."]);

  // Dense valid input stays ready and the sources are not mutated.
  const densePlan = readyRollPlan();
  const densePrices = [price(), price({ edgeBandingId: "pvc-b", unitPriceMinor: 12000 })];
  const before = JSON.stringify({ densePlan, densePrices });
  const ready = calculateProjectEdgeBandingRollCostSummary(densePlan, densePrices);
  assert.equal(ready.status, "ready");
  assert.equal(ready.costSummary?.grandTotalMinor, 62000);
  assert.deepEqual(ready.lineSources.map((source) => source.edgeBandingId), ["pvc-a", "pvc-b"]);
  assert.deepEqual(ready.lineSources[0].partIds, ["part-a"]);
  assert.deepEqual(ready.lineSources[0].furnitureIds, ["cab-a"]);
  assert.equal(JSON.stringify({ densePlan, densePrices }), before);
});

test("DOM-439 roll-cost envelope record classification never leaks opaque reflection failures", () => {
  const secret = "dom439-opaque-secret";
  const prices = [price(), price({ edgeBandingId: "pvc-b", unitPriceMinor: 12000 })];
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwing = (target) => new Proxy(target, {
    getPrototypeOf() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); }
  });
  const assertBlocked = (result, diagnostics) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.costSummary, null);
    assert.deepEqual(result.lineSources, []);
    assert.deepEqual(result.diagnostics, diagnostics);
    const serialized = JSON.stringify(result.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };

  // Opaque envelope record/copy classifications surface their label diagnostic (DOM-426..438 pattern).
  assertBlocked(calculateProjectEdgeBandingRollCostSummary(revoked(readyRollPlan()), prices),
    ["Rulo planı güvenli biçimde incelenemedi."]);
  assertBlocked(calculateProjectEdgeBandingRollCostSummary(throwing(readyRollPlan()), prices),
    ["Rulo planı güvenli biçimde incelenemedi."]);

  // Dense non-record/non-plain inputs keep their specific diagnostics.
  assertBlocked(calculateProjectEdgeBandingRollCostSummary("x", prices),
    ["Rulo planı geçerli bir nesne olmalıdır."]);
  assertBlocked(calculateProjectEdgeBandingRollCostSummary([], prices),
    ["Rulo planı geçerli bir nesne olmalıdır."]);
  assertBlocked(calculateProjectEdgeBandingRollCostSummary(Object.assign(Object.create({}), readyRollPlan()), prices),
    ["Rulo planı düz JSON nesnesi olmalıdır."]);

  // Dense valid input stays ready and the sources are not mutated.
  const densePlan = readyRollPlan();
  const densePrices = [price(), price({ edgeBandingId: "pvc-b", unitPriceMinor: 12000 })];
  const before = JSON.stringify({ densePlan, densePrices });
  const ready = calculateProjectEdgeBandingRollCostSummary(densePlan, densePrices);
  assert.equal(ready.status, "ready");
  assert.equal(ready.costSummary?.grandTotalMinor, 62000);
  assert.deepEqual(ready.lineSources.map((source) => [
    source.edgeBandingId,
    source.rollCount,
    source.rollLengthMm,
    source.purchasedLengthMm,
    source.partIds,
    source.furnitureIds
  ]), [
    ["pvc-a", 2, 500, 1000, ["part-a"], ["cab-a"]],
    ["pvc-b", 1, 1000, 1000, ["part-b"], ["cab-b"]]
  ]);
  assert.equal(JSON.stringify({ densePlan, densePrices }), before);
});
