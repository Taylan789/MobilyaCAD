import assert from "node:assert/strict";
import test from "node:test";
import { calculateProjectSheetCutPlanAreaSummary } from "./projectSheetCutPlanAreaSummary.ts";
import { calculateProjectSheetNestingStockCostSummary } from "./projectSheetNestingStockCostSummary.ts";
import { createSheetCutPlan } from "./sheetCutPlan.ts";
import { calculateSheetNestingLayout } from "./sheetNestingLayout.ts";
import { validateSheetNestingInput } from "./sheetNestingInput.ts";

function makeCutPlan(options = {}) {
  const materialId = options.materialId ?? "mdf-18";
  const thicknessMm = options.thicknessMm ?? 18;
  const id = options.id ?? "part-1";
  const batchReport = validateSheetNestingInput({
    schemaVersion: 1,
    sheet: {
      materialId,
      widthMm: options.sheetWidthMm ?? 1000,
      lengthMm: options.sheetLengthMm ?? 1000,
      thicknessMm,
      grainDirection: "none"
    },
    kerfMm: options.kerfMm ?? 3,
    parts: [{
      id,
      materialId,
      widthMm: options.partWidthMm ?? 200,
      lengthMm: options.partLengthMm ?? 300,
      thicknessMm,
      quantity: options.quantity ?? 1,
      grainDirection: "none",
      geometry: "rectangular"
    }]
  });
  assert.equal(batchReport.status, "ready", batchReport.diagnostics.join("; "));
  assert.ok(batchReport.result);
  const layout = calculateSheetNestingLayout(batchReport.result);
  return createSheetCutPlan({ schemaVersion: 1, batch: batchReport.result, layout });
}

function areaGroup(cutPlanReport) {
  const plan = cutPlanReport.result;
  assert.ok(plan);
  return {
    materialId: plan.stockSheet.materialId,
    thicknessMm: plan.stockSheet.thicknessMm,
    sourcePartIds: plan.sourceParts.map((part) => part.id),
    cutPlanReport
  };
}

function areaRequest(cutPlans) {
  const groups = cutPlans.map(areaGroup);
  return {
    schemaVersion: 1,
    sourcePartIds: groups.flatMap(group => group.sourcePartIds),
    groups
  };
}

function price(group, pricePerSheetMinor, overrides = {}) {
  return {
    groupId: group.groupId,
    materialId: group.materialId,
    thicknessMm: group.thicknessMm,
    pricePerSheetMinor,
    currencyCode: "TRY",
    sourceReference: "atolye-fiyat-listesi:v1",
    ...overrides
  };
}

function pricesFor(areaReport, perSheetPrices = []) {
  const result = areaReport.result;
  assert.ok(result);
  return result.groups.map((group, index) =>
    price(group, perSheetPrices[index] ?? 0)
  );
}

function assertBlocked(value, pattern) {
  const report = calculateProjectSheetNestingStockCostSummary(value);
  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.ok(report.diagnostics.length > 0);
  if (pattern) assert.match(report.diagnostics.join(" "), pattern);
  return report;
}

function twoGroupRequest() {
  const first = makeCutPlan({
    id: "part-mdf",
    materialId: "mdf-18",
    thicknessMm: 18,
    sheetWidthMm: 1000,
    sheetLengthMm: 1000,
    partWidthMm: 600,
    partLengthMm: 600,
    quantity: 2
  });
  const second = makeCutPlan({
    id: "part-plywood",
    materialId: "plywood-8",
    thicknessMm: 8,
    sheetWidthMm: 800,
    sheetLengthMm: 600,
    partWidthMm: 200,
    partLengthMm: 300,
    quantity: 1
  });
  return areaRequest([first, second]);
}

test("DOM-139 calculates exact stock purchase cost for validated multi-sheet material groups", () => {
  const areaSummaryRequest = twoGroupRequest();
  const areaReport = calculateProjectSheetCutPlanAreaSummary(areaSummaryRequest);
  assert.equal(areaReport.status, "ready", areaReport.diagnostics.join("; "));
  assert.ok(areaReport.result);
  assert.deepEqual(areaReport.result.groups.map(group => group.areaSummary.sheetCount), [2, 1]);

  const before = JSON.stringify(areaSummaryRequest);
  const sheetPrices = [
    price(areaReport.result.groups[1], 1000, { sourceReference: "kontrplak-fiyat:v2" }),
    price(areaReport.result.groups[0], 2500, { sourceReference: "mdf-fiyat:v4" })
  ];
  const report = calculateProjectSheetNestingStockCostSummary({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices
  });

  assert.equal(report.status, "ready");
  assert.ok(report.result);
  assert.equal(report.result.groupCount, 2);
  assert.equal(report.result.currencyCode, "TRY");
  assert.deepEqual(report.result.groups.map(group => [
    group.materialId,
    group.thicknessMm,
    group.sourcePartIds,
    group.sheetCount,
    group.pricePerSheetMinor,
    group.stockSheetCostMinor,
    group.sourceReference
  ]), [
    ["mdf-18", 18, ["part-mdf"], 2, 2500, 5000, "mdf-fiyat:v4"],
    ["plywood-8", 8, ["part-plywood"], 1, 1000, 1000, "kontrplak-fiyat:v2"]
  ]);
  assert.deepEqual(report.result.totals, {
    sheetCount: 3,
    stockSheetPurchaseCostMinor: 6000
  });
  assert.equal(JSON.stringify(areaSummaryRequest), before);
  assert.ok(Object.isFrozen(report));
  assert.ok(Object.isFrozen(report.result));
  assert.ok(Object.isFrozen(report.result.groups));
  assert.ok(Object.isFrozen(report.result.groups[0].sourcePartIds));
});

test("DOM-139 empty cut plans return zero totals and reject unused prices", () => {
  const areaSummaryRequest = { schemaVersion: 1, sourcePartIds: [], groups: [] };
  const report = calculateProjectSheetNestingStockCostSummary({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices: []
  });
  assert.equal(report.status, "empty");
  assert.deepEqual(report.result?.totals, { sheetCount: 0, stockSheetPurchaseCostMinor: 0 });
  assert.equal(report.result?.currencyCode, null);
  assert.deepEqual(report.result?.groups, []);
  assert.ok(Object.isFrozen(report.result));
  assertBlocked({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices: [{ groupId: "unused", materialId: "mdf-18", thicknessMm: 18, pricePerSheetMinor: 1, currencyCode: "TRY" }]
  }, /kullanılmayan/);
});

test("DOM-139 requires exact one-to-one price coverage and matching material/thickness", () => {
  const areaSummaryRequest = twoGroupRequest();
  const areaReport = calculateProjectSheetCutPlanAreaSummary(areaSummaryRequest);
  assert.ok(areaReport.result);
  const validPrices = pricesFor(areaReport, [2500, 1000]);

  assertBlocked({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices: [validPrices[0]]
  }, /eksik/);

  assertBlocked({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices: [...validPrices, { ...validPrices[0] }]
  }, /Yinelenen/);

  assertBlocked({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices: [{ ...validPrices[0], groupId: "unknown-group" }, validPrices[1]]
  }, /bulunmayan veya kullanılmayan/);

  assertBlocked({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices: [
      { ...validPrices[0], materialId: "other-material" },
      validPrices[1]
    ]
  }, /malzeme kimliği/);

  assertBlocked({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices: [
      { ...validPrices[0], thicknessMm: 16 },
      validPrices[1]
    ]
  }, /kalınlığı/);
});

test("DOM-139 requires explicit homogeneous currency, safe integer prices and source references", () => {
  const areaSummaryRequest = twoGroupRequest();
  const areaReport = calculateProjectSheetCutPlanAreaSummary(areaSummaryRequest);
  assert.ok(areaReport.result);
  const validPrices = pricesFor(areaReport, [2500, 1000]);

  assertBlocked({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices: [
      { ...validPrices[0], currencyCode: "try" },
      validPrices[1]
    ]
  }, /üç büyük harf/);

  assertBlocked({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices: [validPrices[0], { ...validPrices[1], currencyCode: "USD" }]
  }, /farklı para birimleri/);

  for (const invalidPrice of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assertBlocked({
      schemaVersion: 1,
      areaSummaryRequest,
      sheetPrices: [
        { ...validPrices[0], pricePerSheetMinor: invalidPrice },
        validPrices[1]
      ]
    }, /güvenli bir tam sayı minor-unit/);
  }

  assertBlocked({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices: [
      { ...validPrices[0], sourceReference: " " },
      validPrices[1]
    ]
  }, /kaynak referansı/);
});

test("DOM-139 blocks overflow without exposing partial group totals", () => {
  const areaSummaryRequest = areaRequest([
    makeCutPlan({ id: "part-a", materialId: "mdf-18", thicknessMm: 18, quantity: 1 }),
    makeCutPlan({ id: "part-b", materialId: "plywood-8", thicknessMm: 8, quantity: 1 })
  ]);
  const areaReport = calculateProjectSheetCutPlanAreaSummary(areaSummaryRequest);
  assert.equal(areaReport.status, "ready");
  assert.ok(areaReport.result);
  assert.deepEqual(areaReport.result.groups.map(group => group.areaSummary.sheetCount), [1, 1]);
  const maximum = Number.MAX_SAFE_INTEGER;
  assertBlocked({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices: pricesFor(areaReport, [maximum, maximum])
  }, /toplam levha satın alma maliyeti güvenli tam sayı aralığını/);
});

test("DOM-139 propagates blocked cut-plan validation and rejects unknown request fields", () => {
  assertBlocked({
    schemaVersion: 1,
    areaSummaryRequest: { schemaVersion: 1, sourcePartIds: ["part-a"], groups: [] },
    sheetPrices: []
  }, /eksiksiz sağlanmalıdır/);

  assertBlocked({
    schemaVersion: 1,
    areaSummaryRequest: { schemaVersion: 1, sourcePartIds: [], groups: [] },
    sheetPrices: [],
    ignoredPriceSource: true
  }, /desteklenmeyen alan/);

  const areaSummaryRequest = twoGroupRequest();
  const areaReport = calculateProjectSheetCutPlanAreaSummary(areaSummaryRequest);
  assert.ok(areaReport.result);
  assertBlocked({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices: [...pricesFor(areaReport, [2500, 1000]), { unknown: true }]
  }, /desteklenmeyen alan/);
});

test("DOM-366: accessor/sparse stock-cost envelope, sheetPrices list and price fields are rejected without executing getters", () => {
  const areaSummaryRequest = twoGroupRequest();
  const areaReport = calculateProjectSheetCutPlanAreaSummary(areaSummaryRequest);
  assert.equal(areaReport.status, "ready", areaReport.diagnostics.join("; "));
  assert.ok(areaReport.result);
  const validPrices = () => pricesFor(areaReport, [2500, 1000]);
  const requestWithPrices = (sheetPrices) => ({ schemaVersion: 1, areaSummaryRequest, sheetPrices });

  const cases = [];
  const defineAccessor = (target, key) => {
    const counter = { runs: 0 };
    const original = target[key];
    Object.defineProperty(target, key, {
      enumerable: true,
      get() { counter.runs += 1; return original; }
    });
    return counter;
  };
  const addCase = (value, counter) => cases.push({ value, counter });

  for (const field of ["schemaVersion", "areaSummaryRequest", "sheetPrices"]) {
    const envelope = requestWithPrices(validPrices());
    addCase(envelope, defineAccessor(envelope, field));
  }

  const accessorPrices = [];
  const pricesCounter = { runs: 0 };
  Object.defineProperty(accessorPrices, "0", {
    enumerable: true,
    get() { pricesCounter.runs += 1; return validPrices()[0]; }
  });
  Object.defineProperty(accessorPrices, "1", {
    enumerable: true,
    get() { pricesCounter.runs += 1; return validPrices()[1]; }
  });
  accessorPrices.length = 2;
  addCase(requestWithPrices(accessorPrices), pricesCounter);

  const sparsePrices = validPrices();
  sparsePrices.length = 3;
  addCase(requestWithPrices(sparsePrices), { runs: 0 });

  const extendedPrices = validPrices();
  extendedPrices.extra = 1;
  addCase(requestWithPrices(extendedPrices), { runs: 0 });

  for (const field of ["groupId", "materialId", "thicknessMm", "pricePerSheetMinor", "currencyCode", "sourceReference"]) {
    const accessorPrice = validPrices()[0];
    const counter = defineAccessor(accessorPrice, field);
    addCase(requestWithPrices([accessorPrice, validPrices()[1]]), counter);
  }

  class PriceRecord {
    constructor(value) { Object.assign(this, value); }
  }
  addCase(requestWithPrices([new PriceRecord(validPrices()[0]), validPrices()[1]]), { runs: 0 });

  assert.ok(cases.length >= 12);
  for (const { value, counter } of cases) {
    const report = calculateProjectSheetNestingStockCostSummary(value);
    assert.equal(report.status, "blocked");
    assert.equal(report.result, null);
    assert.ok(report.diagnostics.length > 0);
    assert.equal(counter.runs, 0);
  }

  const sparseReport = assertBlocked(requestWithPrices(sparsePrices), /boş veya erişimci/);
  assert.equal(sparseReport.result, null);
  assertBlocked(requestWithPrices(extendedPrices), /boş veya erişimci/);

  const proxyEnvelope = new Proxy(requestWithPrices(validPrices()), {
    ownKeys() { throw new Error("SECRET-PROXY-MESSAGE"); },
    get(target, key) { return target[key]; },
    getOwnPropertyDescriptor(target, key) { return Object.getOwnPropertyDescriptor(target, key); }
  });
  // DOM-436: copyDataRecord now guards the classification, so the request
  // envelope surfaces its label diagnostic instead of the whole-summary generic.
  const proxyReport = assertBlocked(proxyEnvelope, /Proje levha satın alma maliyeti isteği güvenli biçimde incelenemedi/);
  assert.doesNotMatch(proxyReport.diagnostics.join(" "), /SECRET-PROXY-MESSAGE/);

  const sheetPrices = [
    price(areaReport.result.groups[1], 1000, { sourceReference: "kontrplak-fiyat:v2" }),
    price(areaReport.result.groups[0], 2500, { sourceReference: "mdf-fiyat:v4" })
  ];
  const denseRequest = requestWithPrices(sheetPrices);
  const before = JSON.stringify(denseRequest);
  const dense = calculateProjectSheetNestingStockCostSummary(denseRequest);
  assert.equal(dense.status, "ready");
  assert.ok(dense.result);
  assert.deepEqual(dense.result.totals, { sheetCount: 3, stockSheetPurchaseCostMinor: 6000 });
  assert.deepEqual(dense.result.groups.map(group => [
    group.materialId,
    group.thicknessMm,
    group.sourcePartIds,
    group.sheetCount,
    group.pricePerSheetMinor,
    group.stockSheetCostMinor,
    group.currencyCode,
    group.sourceReference
  ]), [
    ["mdf-18", 18, ["part-mdf"], 2, 2500, 5000, "TRY", "mdf-fiyat:v4"],
    ["plywood-8", 8, ["part-plywood"], 1, 1000, 1000, "TRY", "kontrplak-fiyat:v2"]
  ]);
  assert.equal(JSON.stringify(denseRequest), before);
});

test("DOM-436 stock-cost record/list classifications never leak opaque reflection failures", () => {
  const secret = "dom436-opaque-secret";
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
  const areaSummaryRequest = twoGroupRequest();
  const areaReport = calculateProjectSheetCutPlanAreaSummary(areaSummaryRequest);
  assert.equal(areaReport.status, "ready", areaReport.diagnostics.join("; "));
  assert.ok(areaReport.result);
  const validRequest = () => ({
    schemaVersion: 1,
    areaSummaryRequest,
    sheetPrices: pricesFor(areaReport, [2500, 1000])
  });
  const requestWithPrices = (sheetPrices) => ({ schemaVersion: 1, areaSummaryRequest, sheetPrices });
  const assertExactBlocked = (value, diagnostics) => {
    const report = calculateProjectSheetNestingStockCostSummary(value);
    assert.equal(report.status, "blocked");
    assert.equal(report.result, null);
    assert.deepEqual(report.diagnostics, diagnostics);
    const serialized = JSON.stringify(report.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };

  // Opaque root/list/entry classifications surface their label diagnostic (DOM-426..435 pattern).
  for (const input of [revoked(validRequest()), throwing(validRequest())]) {
    assertExactBlocked(input, ["Proje levha satın alma maliyeti isteği güvenli biçimde incelenemedi."]);
  }
  for (const sheetPrices of [revoked(pricesFor(areaReport, [2500, 1000])), throwing(pricesFor(areaReport, [2500, 1000]))]) {
    assertExactBlocked(
      requestWithPrices(sheetPrices),
      ["Levha fiyat tanımları güvenli biçimde incelenemedi."]
    );
  }
  assertExactBlocked(
    requestWithPrices([revoked(pricesFor(areaReport, [2500, 1000])[0]), pricesFor(areaReport, [2500, 1000])[1]]),
    ["Levha fiyat tanımının 1. kaydı güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    requestWithPrices([throwing(pricesFor(areaReport, [2500, 1000])[0]), pricesFor(areaReport, [2500, 1000])[1]]),
    ["Levha fiyat tanımı güvenli biçimde incelenemedi."]
  );

  // Dense non-list input keeps its specific diagnostic.
  assertExactBlocked(
    requestWithPrices("x"),
    ["Levha fiyat tanımları bir liste olmalıdır."]
  );
  assertExactBlocked(
    requestWithPrices(["x", pricesFor(areaReport, [2500, 1000])[1]]),
    ["Levha fiyat tanımının 1. kaydı geçerli bir nesne olmalıdır."]
  );

  // Dense valid input still reconciles sheet counts and minor-unit costs; sources unmutated.
  const denseValue = validRequest();
  const before = JSON.stringify(denseValue);
  const ready = calculateProjectSheetNestingStockCostSummary(denseValue);
  assert.equal(ready.status, "ready");
  assert.ok(ready.result);
  assert.deepEqual(ready.result.totals, { sheetCount: 3, stockSheetPurchaseCostMinor: 6000 });
  assert.deepEqual(ready.result.groups.map(group => [
    group.materialId,
    group.thicknessMm,
    group.sourcePartIds,
    group.sheetCount,
    group.stockSheetCostMinor,
    group.currencyCode
  ]), [
    ["mdf-18", 18, ["part-mdf"], 2, 5000, "TRY"],
    ["plywood-8", 8, ["part-plywood"], 1, 1000, "TRY"]
  ]);
  assert.equal(JSON.stringify(denseValue), before);
});
