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
  assert.match(proxyResult.diagnostics.join(" "), /descriptor trap failed/);
});

test("DOM-358 roll plan, missing-spec, diagnostic and source-id arrays reject sparse/accessor entries without executing getters", () => {
  const singlePlan = () => ({
    status: "ready",
    plans: [{
      edgeBandingId: "pvc-a",
      consumedLengthMm: 1000,
      wasteAllowanceMm: 0,
      requiredLengthMm: 1000,
      rollLengthMm: 500,
      rollCount: 2,
      purchasedLengthMm: 1000,
      leftoverLengthMm: 0,
      partIds: ["part-a"],
      furnitureIds: ["cab-a"]
    }],
    missingRollSpecs: [],
    diagnostics: []
  });
  const prices = [price()];

  const sparsePlans = [];
  sparsePlans.length = 2;
  sparsePlans[1] = singlePlan().plans[0];
  const sparsePlansResult = calculateProjectEdgeBandingRollCostSummary(
    { ...singlePlan(), plans: sparsePlans }, prices);
  assert.equal(sparsePlansResult.status, "blocked");
  assert.equal(sparsePlansResult.costSummary, null);
  assert.deepEqual(sparsePlansResult.lineSources, []);
  assert.match(sparsePlansResult.diagnostics.join("; "), /Rulo planları boş veya erişimci içeren öğe taşıyamaz/);
  assert.doesNotMatch(sparsePlansResult.diagnostics.join("; "), /Cannot read properties|Maximum call stack/);

  let planGetterRuns = 0;
  const accessorPlans = [singlePlan().plans[0]];
  Object.defineProperty(accessorPlans, "0", {
    enumerable: true,
    get() { planGetterRuns += 1; return singlePlan().plans[0]; }
  });
  const accessorPlansResult = calculateProjectEdgeBandingRollCostSummary(
    { ...singlePlan(), plans: accessorPlans }, prices);
  assert.equal(accessorPlansResult.status, "blocked");
  assert.equal(accessorPlansResult.costSummary, null);
  assert.equal(planGetterRuns, 0);

  let missingGetterRuns = 0;
  const accessorMissing = ["pvc-z"];
  Object.defineProperty(accessorMissing, "0", {
    enumerable: true,
    get() { missingGetterRuns += 1; return "pvc-z"; }
  });
  const accessorMissingResult = calculateProjectEdgeBandingRollCostSummary(
    { ...singlePlan(), missingRollSpecs: accessorMissing }, prices);
  assert.equal(accessorMissingResult.status, "blocked");
  assert.equal(missingGetterRuns, 0);
  assert.match(accessorMissingResult.diagnostics.join("; "), /Eksik rulo tanımları boş veya erişimci içeren öğe taşıyamaz/);

  const sparseDiagnostics = [];
  sparseDiagnostics.length = 1;
  const sparseDiagnosticsResult = calculateProjectEdgeBandingRollCostSummary(
    { ...singlePlan(), diagnostics: sparseDiagnostics }, prices);
  assert.equal(sparseDiagnosticsResult.status, "blocked");
  assert.match(sparseDiagnosticsResult.diagnostics.join("; "), /Rulo planı tanıları boş veya erişimci içeren öğe taşıyamaz/);

  let partIdGetterRuns = 0;
  const accessorPartIds = ["part-a"];
  Object.defineProperty(accessorPartIds, "0", {
    enumerable: true,
    get() { partIdGetterRuns += 1; return "part-a"; }
  });
  const accessorPartIdsPlan = singlePlan();
  accessorPartIdsPlan.plans[0].partIds = accessorPartIds;
  const accessorPartIdsResult = calculateProjectEdgeBandingRollCostSummary(accessorPartIdsPlan, prices);
  assert.equal(accessorPartIdsResult.status, "blocked");
  assert.equal(accessorPartIdsResult.costSummary, null);
  assert.equal(partIdGetterRuns, 0);
  assert.match(accessorPartIdsResult.diagnostics.join("; "), /Part ID'leri boş veya erişimci içeren öğe taşıyamaz/);

  const sparseFurnitureIds = [];
  sparseFurnitureIds.length = 2;
  sparseFurnitureIds[1] = "cab-a";
  const sparseFurniturePlan = singlePlan();
  sparseFurniturePlan.plans[0].furnitureIds = sparseFurnitureIds;
  const sparseFurnitureResult = calculateProjectEdgeBandingRollCostSummary(sparseFurniturePlan, prices);
  assert.equal(sparseFurnitureResult.status, "blocked");
  assert.match(sparseFurnitureResult.diagnostics.join("; "), /mobilya ID'leri boş veya erişimci içeren öğe taşıyamaz/);

  // Dense valid input still prices mm roll lengths and roll counts with Part/furniture provenance unchanged.
  const ready = calculateProjectEdgeBandingRollCostSummary(singlePlan(), prices);
  assert.equal(ready.status, "ready");
  assert.equal(ready.requiredLineCount, 1);
  assert.equal(ready.pricedLineCount, 1);
  assert.equal(ready.lineSources[0].rollCount, 2);
  assert.equal(ready.lineSources[0].rollLengthMm, 500);
  assert.equal(ready.lineSources[0].purchasedLengthMm, 1000);
  assert.deepEqual(ready.lineSources[0].partIds, ["part-a"]);
  assert.deepEqual(ready.lineSources[0].furnitureIds, ["cab-a"]);
  assert.equal(ready.costSummary.lines[0].quantity, 2);
  assert.equal(ready.costSummary.lines[0].unitPriceMinor, 25000);
  assert.equal(ready.costSummary.lines[0].lineTotalMinor, 50000);
});
