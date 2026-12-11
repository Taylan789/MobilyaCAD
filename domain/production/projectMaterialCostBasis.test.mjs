import assert from "node:assert/strict";
import test from "node:test";
import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { calculateCabinetProjectProductionWithDiagnostics } from "./projectProduction.ts";
import { calculateProjectMaterialCostBasisSummary, calculateProjectQuoteWithMaterialCostBasis } from "./projectMaterialCostBasis.ts";
import { calculateProjectSheetCutPlanAreaSummary } from "./projectSheetCutPlanAreaSummary.ts";
import { calculateProjectSheetNestingStockCostSummary } from "./projectSheetNestingStockCostSummary.ts";
import { createSheetCutPlan } from "./sheetCutPlan.ts";
import { calculateSheetNestingLayout } from "./sheetNestingLayout.ts";
import { validateSheetNestingInput } from "./sheetNestingInput.ts";

function netConsumptionReport() {
  const lines = [
    { id: "material-a", category: "material", lineTotalMinor: 1200 },
    { id: "material-b", category: "material", lineTotalMinor: 800 },
    { id: "edge-band-a", category: "material", lineTotalMinor: 100 },
    { id: "hardware-a", category: "hardware", lineTotalMinor: 350 },
    { id: "labor-a", category: "labor", lineTotalMinor: 500 }
  ];
  const categoryTotalsMinor = { material: 2100, hardware: 350, labor: 500, operation: 0, waste: 0, profit: 0 };
  return {
    status: "ready", currencyCode: "TRY", requiredLineCount: 5, pricedLineCount: 5,
    missingPrices: [], diagnostics: [],
    linePartSources: [
      { costLineId: "material-a", sourcePartIds: ["panel-a"], resourceType: "material", resourceId: "mdf-18", unit: "m2" },
      { costLineId: "material-b", sourcePartIds: ["panel-b"], resourceType: "material", resourceId: "mdf-18", unit: "m2" },
      { costLineId: "edge-band-a", sourcePartIds: ["panel-a"], resourceType: "edge-banding", resourceId: "pvc-a", unit: "m" }
    ],
    costSummary: { status: "ready", currencyCode: "TRY", lineCount: 5, lines, categoryTotalsMinor, grandTotalMinor: 2950 }
  };
}

function stockSheetReport() {
  const batchReport = validateSheetNestingInput({
    schemaVersion: 1,
    sheet: { materialId: "mdf-18", widthMm: 1000, lengthMm: 1000, thicknessMm: 18, grainDirection: "none" },
    kerfMm: 3,
    parts: [{ id: "panel-a", materialId: "mdf-18", widthMm: 200, lengthMm: 300, thicknessMm: 18, quantity: 2, grainDirection: "none", geometry: "rectangular" }]
  });
  assert.equal(batchReport.status, "ready", batchReport.diagnostics.join("; "));
  assert.ok(batchReport.result);
  const layout = calculateSheetNestingLayout(batchReport.result);
  const cutPlanReport = createSheetCutPlan({ schemaVersion: 1, batch: batchReport.result, layout });
  const areaRequest = {
    schemaVersion: 1,
    sourcePartIds: ["panel-a"],
    groups: [{ materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["panel-a"], cutPlanReport }]
  };
  const areaReport = calculateProjectSheetCutPlanAreaSummary(areaRequest);
  assert.equal(areaReport.status, "ready", areaReport.diagnostics.join("; "));
  assert.ok(areaReport.result);
  const sheetPrices = areaReport.result.groups.map(group => ({
    groupId: group.groupId, materialId: group.materialId, thicknessMm: group.thicknessMm,
    pricePerSheetMinor: 12500, currencyCode: "TRY", sourceReference: "test-sheet-price"
  }));
  return calculateProjectSheetNestingStockCostSummary({ schemaVersion: 1, areaSummaryRequest: areaRequest, sheetPrices });
}

function request(basis, sourceReport, overrides = {}) {
  return { schemaVersion: 1, basis, sourceReport, ...overrides };
}

test("net consumption basis selects only material category lines, never hardware or labor", () => {
  const report = netConsumptionReport();
  const result = calculateProjectMaterialCostBasisSummary(request("net-consumption", report));
  assert.equal(result.status, "ready");
  assert.equal(result.basis, "net-consumption");
  assert.equal(result.currencyCode, "TRY");
  assert.equal(result.materialCostMinor, 2000);
  assert.equal(result.sourceCount, 2);
  assert.deepEqual(result.diagnostics, []);
});

test("stock-sheet basis selects purchase total and validated group count from real nesting summary", () => {
  const report = stockSheetReport();
  assert.equal(report.status, "ready", report.diagnostics.join("; "));
  assert.ok(report.result);
  const result = calculateProjectMaterialCostBasisSummary(request("stock-sheet-purchase", report));
  assert.equal(result.status, "ready");
  assert.equal(result.basis, "stock-sheet-purchase");
  assert.equal(result.currencyCode, "TRY");
  assert.equal(result.materialCostMinor, report.result.totals.stockSheetPurchaseCostMinor);
  assert.equal(result.sourceCount, report.result.groupCount);
});

test("net-consumption basis fails closed on incomplete prices without exposing partial cost", () => {
  const report = {
    status: "incomplete", currencyCode: null, requiredLineCount: 4, pricedLineCount: 2,
    missingPrices: [{ code: "missing-price" }], diagnostics: ["Fiyat eksik"]
  };
  const result = calculateProjectMaterialCostBasisSummary(request("net-consumption", report));
  assert.equal(result.status, "incomplete");
  assert.equal(result.materialCostMinor, null);
  assert.equal(result.currencyCode, null);
  assert.equal(result.sourceCount, 4);
  assert.deepEqual(result.diagnostics, ["Fiyat eksik"]);
});

test("empty selected net-consumption source returns zero and does not require stock-sheet data", () => {
  const report = { status: "empty", currencyCode: null, requiredLineCount: 0, pricedLineCount: 0, missingPrices: [], diagnostics: [] };
  const result = calculateProjectMaterialCostBasisSummary(request("net-consumption", report));
  assert.equal(result.status, "empty");
  assert.equal(result.materialCostMinor, 0);
  assert.equal(result.currencyCode, null);
  assert.equal(result.sourceCount, 0);
});

test("inconsistent material categories or grand totals are blocked", () => {
  const report = netConsumptionReport();
  report.costSummary.categoryTotalsMinor.material = 1999;
  const result = calculateProjectMaterialCostBasisSummary(request("net-consumption", report));
  assert.equal(result.status, "blocked");
  assert.equal(result.materialCostMinor, null);
  assert.match(result.diagnostics[0], /kategori toplamı satırlarla eşleşmiyor/);
});

test("stock-sheet summary blocks inconsistent group unit cost instead of trusting totals", () => {
  const report = structuredClone(stockSheetReport());
  report.result.groups[0].stockSheetCostMinor += 1;
  const result = calculateProjectMaterialCostBasisSummary(request("stock-sheet-purchase", report));
  assert.equal(result.status, "blocked");
  assert.equal(result.materialCostMinor, null);
  assert.match(result.diagnostics[0], /levha adedi × birim fiyatla eşleşmiyor/);
});

test("unsupported basis and extra request fields fail closed", () => {
  assert.equal(calculateProjectMaterialCostBasisSummary(request("area", netConsumptionReport())).status, "blocked");
  assert.equal(calculateProjectMaterialCostBasisSummary(request("net-consumption", netConsumptionReport(), { override: true })).status, "blocked");
});

test("basis selection is deterministic and leaves the input report unchanged", () => {
  const report = netConsumptionReport();
  const before = structuredClone(report);
  const first = calculateProjectMaterialCostBasisSummary(request("net-consumption", report));
  const second = calculateProjectMaterialCostBasisSummary(request("net-consumption", report));
  assert.deepEqual(first, second);
  assert.deepEqual(report, before);
  assert.ok(Object.isFrozen(first));
  assert.ok(Object.isFrozen(first.diagnostics));
});


test("net panel material basis excludes edge-band material and requires Part provenance", () => {
  const report = netConsumptionReport();
  const result = calculateProjectMaterialCostBasisSummary(request("net-consumption", report));
  assert.equal(result.status, "ready");
  assert.equal(result.materialCostMinor, 2000);
  assert.equal(result.sourceCount, 2);

  const missingProvenance = structuredClone(report);
  delete missingProvenance.linePartSources;
  const blocked = calculateProjectMaterialCostBasisSummary(request("net-consumption", missingProvenance));
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.materialCostMinor, null);
  assert.match(blocked.diagnostics[0], /Part kaynak eşlemesi/);
});

const quoteNoBanding = { top: false, bottom: false, left: false, right: false };
const quoteWorkItems = [{
  id: "assembly-labor", category: "labor", description: "Dolap montaj işçiliği",
  duration: 1.5, unit: "h", tariffId: "labor-hourly"
}];
const quoteTariffs = [{
  tariffId: "labor-hourly", category: "labor", unit: "h",
  unitPriceMinor: 2400, currencyCode: "TRY", sourceReference: "workshop-labor:v1"
}];
const quoteMaterialAndEdgePrices = [
  { resourceType: "material", resourceId: "mdf-18", unit: "m2", unitPriceMinor: 1250, currencyCode: "TRY", sourceReference: "net-material:v1" },
  { resourceType: "edge-banding", resourceId: "pvc-a", unit: "m", unitPriceMinor: 200, currencyCode: "TRY", sourceReference: "edge-banding:v1" }
];
const quoteEdgePriceOnly = [
  { resourceType: "edge-banding", resourceId: "pvc-a", unit: "m", unitPriceMinor: 200, currencyCode: "TRY", sourceReference: "edge-banding:v1" }
];

function createQuoteProductionReport({ empty = false, edgeBanding = true } = {}) {
  const edgeBandingByGroup = Object.fromEntries(BODY_PANEL_GROUPS.map(group => [group, { ...quoteNoBanding }]));
  if (edgeBanding) edgeBandingByGroup.leftSide = { ...quoteNoBanding, top: true };
  return calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: empty ? [] : [{
      schemaVersion: 1,
      furniture: {
        id: "quote-basis-cabinet", widthMm: 800, heightMm: 720, depthMm: 560,
        material: "MDF Lam 18", materialId: "mdf-18", family: "cabinet"
      },
      profile: {
        panelThicknessMm: 18, carcassStyle: "between-sides",
        backPanel: { enabled: false }, shelfCount: 0,
        doors: { enabled: false, count: 0 }, edgeBandingByGroup
      },
      materials: [{ id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" }]
    }],
    ...(empty || !edgeBanding ? {} : {
      edgeBandingAssignments: [{
        partId: "quote-basis-cabinet-left-side", edge: "top", edgeBandingId: "pvc-a", unit: "m"
      }]
    })
  });
}

function createQuoteStockSheetReport(productionReport) {
  const parts = productionReport.result.parts.map(part => ({
    id: part.id, materialId: part.materialId, widthMm: part.width, lengthMm: part.length,
    thicknessMm: part.thickness, quantity: part.quantity, grainDirection: "none", geometry: "rectangular"
  }));
  if (parts.length === 0) {
    return {
      status: "empty", schemaVersion: 1, diagnostics: [],
      result: { schemaVersion: 1, groupCount: 0, groups: [], currencyCode: null, totals: { sheetCount: 0, stockSheetPurchaseCostMinor: 0 } }
    };
  }
  const batchReport = validateSheetNestingInput({
    schemaVersion: 1,
    sheet: { materialId: "mdf-18", widthMm: 3000, lengthMm: 2000, thicknessMm: 18, grainDirection: "none" },
    kerfMm: 3, parts
  });
  assert.equal(batchReport.status, "ready", batchReport.diagnostics.join("; "));
  const layout = calculateSheetNestingLayout(batchReport.result);
  const cutPlanReport = createSheetCutPlan({ schemaVersion: 1, batch: batchReport.result, layout });
  const areaRequest = {
    schemaVersion: 1,
    sourcePartIds: parts.map(part => part.id),
    groups: [{ materialId: "mdf-18", thicknessMm: 18, sourcePartIds: parts.map(part => part.id), cutPlanReport }]
  };
  const areaReport = calculateProjectSheetCutPlanAreaSummary(areaRequest);
  assert.equal(areaReport.status, "ready", areaReport.diagnostics.join("; "));
  const sheetPrices = areaReport.result.groups.map(group => ({
    groupId: group.groupId, materialId: group.materialId, thicknessMm: group.thicknessMm,
    pricePerSheetMinor: 12500, currencyCode: "TRY", sourceReference: "stock-sheet-price:v1"
  }));
  return calculateProjectSheetNestingStockCostSummary({ schemaVersion: 1, areaSummaryRequest: areaRequest, sheetPrices });
}

function quoteBasisInput(productionReport, overrides = {}) {
  return {
    schemaVersion: 1, productionReport, consumptionPriceTable: quoteMaterialAndEdgePrices,
    workItems: quoteWorkItems, tariffTable: quoteTariffs, ...overrides
  };
}

test("net-consumption quote preserves panel and edge-band totals without double counting", () => {
  const productionReport = createQuoteProductionReport();
  const result = calculateProjectQuoteWithMaterialCostBasis(quoteBasisInput(productionReport, { basis: "net-consumption" }));
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.equal(result.basis, "net-consumption");
  assert.ok(result.panelMaterialCostMinor > 0);
  assert.ok(result.edgeBandingCostMinor > 0);
  assert.equal(result.materialCategoryTotalMinor, result.panelMaterialCostMinor + result.edgeBandingCostMinor);
  assert.equal(result.grandTotalMinor, result.quoteSummary.costSummary.grandTotalMinor);
  assert.equal(result.categoryTotalsMinor.material, result.quoteSummary.costSummary.categoryTotalsMinor.material);
});

test("stock-sheet quote replaces panel net-area cost but keeps edge-band and labor costs", () => {
  const productionReport = createQuoteProductionReport();
  const stockSheetPurchaseReport = createQuoteStockSheetReport(productionReport);
  const result = calculateProjectQuoteWithMaterialCostBasis(quoteBasisInput(productionReport, {
    basis: "stock-sheet-purchase", stockSheetPurchaseReport, consumptionPriceTable: quoteEdgePriceOnly
  }));
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.equal(result.panelMaterialCostMinor, stockSheetPurchaseReport.result.totals.stockSheetPurchaseCostMinor);
  assert.ok(result.edgeBandingCostMinor > 0);
  assert.equal(result.quoteSummary.costSummary.categoryTotalsMinor.material, result.edgeBandingCostMinor);
  assert.equal(result.materialCategoryTotalMinor, result.panelMaterialCostMinor + result.edgeBandingCostMinor);
  assert.equal(result.grandTotalMinor, result.quoteSummary.costSummary.grandTotalMinor + result.panelMaterialCostMinor);
  assert.equal(result.categoryTotalsMinor.labor, 3600);
  assert.equal(result.quoteSummary.costSummary.lines.some(line =>
    line.category === "material" && result.quoteSummary.lineSources.some(source =>
      source.costLineId === line.id && source.resourceType === "material"
    )
  ), false);
});

test("stock-sheet quote blocks foreign or incomplete Part/material/thickness coverage", () => {
  const productionReport = createQuoteProductionReport({ edgeBanding: false });
  const stockSheetPurchaseReport = structuredClone(createQuoteStockSheetReport(productionReport));
  stockSheetPurchaseReport.result.groups[0].sourcePartIds = ["foreign-part"];
  const result = calculateProjectQuoteWithMaterialCostBasis(quoteBasisInput(productionReport, {
    basis: "stock-sheet-purchase", stockSheetPurchaseReport, consumptionPriceTable: []
  }));
  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics[0], /proje dışı Part|tamamını bire bir/);
  assert.equal(result.grandTotalMinor, null);
});

test("stock-sheet quote blocks currency mismatch with work tariffs", () => {
  const productionReport = createQuoteProductionReport({ edgeBanding: false });
  const stockSheetPurchaseReport = createQuoteStockSheetReport(productionReport);
  const result = calculateProjectQuoteWithMaterialCostBasis(quoteBasisInput(productionReport, {
    basis: "stock-sheet-purchase", stockSheetPurchaseReport, consumptionPriceTable: [],
    tariffTable: [{ ...quoteTariffs[0], currencyCode: "USD" }]
  }));
  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics[0], /para birimleri eşleşmiyor/);
  assert.equal(result.grandTotalMinor, null);
});

test("stock-sheet basis supports a panel-only quote with no other priced lines", () => {
  const productionReport = createQuoteProductionReport({ edgeBanding: false });
  const stockSheetPurchaseReport = createQuoteStockSheetReport(productionReport);
  const result = calculateProjectQuoteWithMaterialCostBasis(quoteBasisInput(productionReport, {
    basis: "stock-sheet-purchase", stockSheetPurchaseReport, consumptionPriceTable: [],
    workItems: [], tariffTable: []
  }));
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.equal(result.quoteSummary.status, "empty");
  assert.equal(result.grandTotalMinor, result.panelMaterialCostMinor);
  assert.ok(result.grandTotalMinor > 0);
});

test("empty project and empty stock basis remain empty without inventing a currency", () => {
  const productionReport = createQuoteProductionReport({ empty: true });
  const result = calculateProjectQuoteWithMaterialCostBasis(quoteBasisInput(productionReport, {
    basis: "stock-sheet-purchase", stockSheetPurchaseReport: createQuoteStockSheetReport(productionReport),
    consumptionPriceTable: [], workItems: [], tariffTable: []
  }));
  assert.equal(result.status, "empty");
  assert.equal(result.currencyCode, null);
  assert.equal(result.panelMaterialCostMinor, 0);
  assert.equal(result.grandTotalMinor, 0);
});

test("net and stock basis requests cannot mix their source reports", () => {
  const productionReport = createQuoteProductionReport({ edgeBanding: false });
  const netWithStock = calculateProjectQuoteWithMaterialCostBasis(quoteBasisInput(productionReport, {
    basis: "net-consumption", stockSheetPurchaseReport: createQuoteStockSheetReport(productionReport)
  }));
  const stockWithoutReport = calculateProjectQuoteWithMaterialCostBasis(quoteBasisInput(productionReport, {
    basis: "stock-sheet-purchase", consumptionPriceTable: []
  }));
  assert.equal(netWithStock.status, "blocked");
  assert.equal(stockWithoutReport.status, "blocked");
});
test("material-basis request accessors and Proxy reflection failures fail closed", () => {
  const productionReport = createQuoteProductionReport({ edgeBanding: false });
  const request = quoteBasisInput(productionReport, { basis: "net-consumption" });
  let getterCalls = 0;
  Object.defineProperty(request, "basis", {
    enumerable: true, configurable: true,
    get() { getterCalls += 1; return "net-consumption"; }
  });
  const accessorResult = calculateProjectQuoteWithMaterialCostBasis(request);
  assert.equal(accessorResult.status, "blocked");
  assert.equal(accessorResult.grandTotalMinor, null);
  assert.equal(getterCalls, 0);

  const proxyRequest = new Proxy(
    quoteBasisInput(productionReport, { basis: "net-consumption" }),
    { ownKeys() { throw new Error("material basis ownKeys failed"); } }
  );
  let proxyResult;
  assert.doesNotThrow(() => { proxyResult = calculateProjectQuoteWithMaterialCostBasis(proxyRequest); });
  assert.equal(proxyResult.status, "blocked");
  assert.equal(proxyResult.grandTotalMinor, null);
});

test("material-basis request cannot inherit a missing basis from Object.prototype", () => {
  const productionReport = createQuoteProductionReport({ edgeBanding: false });
  const request = quoteBasisInput(productionReport);
  let getterCalls = 0;
  assert.equal(Object.getOwnPropertyDescriptor(Object.prototype, "basis"), undefined);
  try {
    Object.defineProperty(Object.prototype, "basis", {
      configurable: true,
      get() { getterCalls += 1; return "net-consumption"; }
    });
    const result = calculateProjectQuoteWithMaterialCostBasis(request);
    assert.equal(result.status, "blocked");
    assert.equal(result.grandTotalMinor, null);
    assert.equal(getterCalls, 0);
  } finally {
    Reflect.deleteProperty(Object.prototype, "basis");
  }
});

test("DOM-399 material cost basis maps opaque Proxy failures to registered diagnostics without leaking trap messages", () => {
  const secret = "DOM399SECRET";
  const assertNoLeak = (result) => {
    const serialized = JSON.stringify(result);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };

  const revoked = Proxy.revocable(
    request("net-consumption", { status: "empty", currencyCode: null, requiredLineCount: 0, pricedLineCount: 0, missingPrices: [], diagnostics: [] }),
    {}
  );
  revoked.revoke();
  const revokedResult = calculateProjectMaterialCostBasisSummary(revoked.proxy);
  assert.equal(revokedResult.status, "blocked");
  assert.equal(revokedResult.materialCostMinor, null);
  assert.equal(revokedResult.sourceCount, 0);
  // DOM-444: opaque request classification now maps to the registered request-label generic.
  assert.deepEqual(revokedResult.diagnostics, ["Malzeme maliyet temeli isteği güvenli biçimde incelenemedi."]);
  assertNoLeak(revokedResult);

  const ownKeysProxy = new Proxy(
    { schemaVersion: 1, basis: "net-consumption", sourceReport: {} },
    { ownKeys() { throw new Error(secret); } }
  );
  const ownKeysResult = calculateProjectMaterialCostBasisSummary(ownKeysProxy);
  assert.equal(ownKeysResult.status, "blocked");
  assert.equal(ownKeysResult.materialCostMinor, null);
  // DOM-444: opaque request reflection now maps to the registered request-label generic.
  assert.deepEqual(ownKeysResult.diagnostics, ["Malzeme maliyet temeli isteği güvenli biçimde incelenemedi."]);
  assertNoLeak(ownKeysResult);

  const nestedGetProxy = new Proxy({}, { get() { throw new Error(secret); } });
  const nestedResult = calculateProjectMaterialCostBasisSummary(request("net-consumption", nestedGetProxy));
  assert.equal(nestedResult.status, "blocked");
  assert.equal(nestedResult.basis, "net-consumption");
  assert.equal(nestedResult.materialCostMinor, null);
  // DOM-444: the get-trap sourceReport descriptor-copies to an empty plain record, so the dense unsupported-status diagnostic applies.
  assert.deepEqual(nestedResult.diagnostics, ["Net tüketim raporu durumu desteklenmiyor."]);
  assertNoLeak(nestedResult);

  const revokedNested = Proxy.revocable({}, {});
  revokedNested.revoke();
  const revokedNestedResult = calculateProjectMaterialCostBasisSummary(request("net-consumption", revokedNested.proxy));
  assert.equal(revokedNestedResult.status, "blocked");
  assert.equal(revokedNestedResult.materialCostMinor, null);
  // DOM-444: opaque sourceReport classification now maps to its registered label generic.
  assert.deepEqual(revokedNestedResult.diagnostics, ["Seçilen malzeme maliyet raporu güvenli biçimde incelenemedi."]);
  assertNoLeak(revokedNestedResult);

  const revokedQuote = Proxy.revocable({ schemaVersion: 1, basis: "net-consumption" }, {});
  revokedQuote.revoke();
  const revokedQuoteResult = calculateProjectQuoteWithMaterialCostBasis(revokedQuote.proxy);
  assert.equal(revokedQuoteResult.status, "blocked");
  assert.equal(revokedQuoteResult.quoteSummary, null);
  assert.equal(revokedQuoteResult.grandTotalMinor, null);
  assert.deepEqual(revokedQuoteResult.diagnostics, ["Teklif malzeme maliyet temeli isteği güvenli biçimde incelenemedi."]);
  assertNoLeak(revokedQuoteResult);

  const ownKeysQuote = new Proxy(
    { schemaVersion: 1, basis: "net-consumption" },
    { ownKeys() { throw new Error(secret); } }
  );
  const ownKeysQuoteResult = calculateProjectQuoteWithMaterialCostBasis(ownKeysQuote);
  assert.equal(ownKeysQuoteResult.status, "blocked");
  assert.equal(ownKeysQuoteResult.grandTotalMinor, null);
  assert.deepEqual(ownKeysQuoteResult.diagnostics, ["Teklif malzeme maliyet temeli isteği güvenli biçimde incelenemedi."]);
  assertNoLeak(ownKeysQuoteResult);

  const tampered = netConsumptionReport();
  tampered.costSummary.categoryTotalsMinor.material = 1999;
  const tamperedResult = calculateProjectMaterialCostBasisSummary(request("net-consumption", tampered));
  assert.equal(tamperedResult.status, "blocked");
  assert.match(tamperedResult.diagnostics[0], /kategori toplamı satırlarla eşleşmiyor/);

  const dense = netConsumptionReport();
  const denseSnapshot = structuredClone(dense);
  const denseResult = calculateProjectMaterialCostBasisSummary(request("net-consumption", dense));
  assert.equal(denseResult.status, "ready");
  assert.equal(denseResult.materialCostMinor, 2000);
  assert.equal(denseResult.sourceCount, 2);
  assert.equal(denseResult.currencyCode, "TRY");
  assert.deepEqual(dense, denseSnapshot);
});

test("DOM-444 material cost basis descriptor-copies request/report records and dense lists without executing getters", () => {
  const secret = "DOM444SECRET";
  const assertAtomicBlocked = (result, diagnostic) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.materialCostMinor, null);
    assert.equal(result.sourceCount, 0);
    assert.deepEqual(result.diagnostics, [diagnostic]);
    const serialized = JSON.stringify(result);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };
  const defineGetter = (target, key, value) => {
    let calls = 0;
    Object.defineProperty(target, key, {
      enumerable: true, configurable: true,
      get() { calls += 1; return value; }
    });
    return () => calls;
  };

  // Accessor basis on the request never executes and keeps its specific diagnostic.
  {
    const q = request("net-consumption", netConsumptionReport());
    const getCalls = defineGetter(q, "basis", "net-consumption");
    const result = calculateProjectMaterialCostBasisSummary(q);
    assertAtomicBlocked(result, "Malzeme maliyet temeli isteği own enumerable data property içermelidir.");
    assert.equal(getCalls(), 0);
  }

  // Accessor status on the selected source report never executes.
  {
    const report = netConsumptionReport();
    const getCalls = defineGetter(report, "status", "ready");
    const result = calculateProjectMaterialCostBasisSummary(request("net-consumption", report));
    assertAtomicBlocked(result, "Seçilen malzeme maliyet raporu own enumerable data property içermelidir.");
    assert.equal(getCalls(), 0);
  }

  // Accessor line total on a cost line never executes.
  {
    const report = netConsumptionReport();
    const line = { id: "material-a", category: "material" };
    const getCalls = defineGetter(line, "lineTotalMinor", 1200);
    report.costSummary.lines[0] = line;
    const result = calculateProjectMaterialCostBasisSummary(request("net-consumption", report));
    assertAtomicBlocked(result, "Net tüketim maliyetinin 1. satırı own enumerable data property içermelidir.");
    assert.equal(getCalls(), 0);
  }

  // Class-instance and symbol-keyed source reports are not silently ready.
  {
    class Report {}
    const report = new Report();
    Object.assign(report, netConsumptionReport());
    assertAtomicBlocked(
      calculateProjectMaterialCostBasisSummary(request("net-consumption", report)),
      "Seçilen malzeme maliyet raporu düz JSON nesnesi olmalıdır."
    );
    const symbolReport = netConsumptionReport();
    symbolReport[Symbol("dom444")] = 1;
    assertAtomicBlocked(
      calculateProjectMaterialCostBasisSummary(request("net-consumption", symbolReport)),
      "Seçilen malzeme maliyet raporu sembol anahtarı içeremez."
    );
  }

  // Sparse and subclass cost lines keep dense-list diagnostics.
  {
    const sparseReport = netConsumptionReport();
    delete sparseReport.costSummary.lines[4];
    assertAtomicBlocked(
      calculateProjectMaterialCostBasisSummary(request("net-consumption", sparseReport)),
      "Net tüketim maliyet satırları boş veya erişimci içeren öğe taşıyamaz."
    );
    class Lines extends Array {}
    const subclassReport = netConsumptionReport();
    subclassReport.costSummary.lines = Lines.from(subclassReport.costSummary.lines);
    assertAtomicBlocked(
      calculateProjectMaterialCostBasisSummary(request("net-consumption", subclassReport)),
      "Net tüketim maliyet satırları standart yoğun dizi olmalıdır."
    );
  }

  // Accessor diagnostics elements never execute.
  {
    const report = netConsumptionReport();
    const diagnosticsList = [];
    const getCalls = defineGetter(diagnosticsList, "0", "x");
    diagnosticsList.length = 1;
    report.diagnostics = diagnosticsList;
    const result = calculateProjectMaterialCostBasisSummary(request("net-consumption", report));
    assertAtomicBlocked(result, "Teklif tanı listesi boş veya erişimci içeren öğe taşıyamaz.");
    assert.equal(getCalls(), 0);
  }

  // Revoked cost lines map to the registered label generic without leakage.
  {
    const report = netConsumptionReport();
    const revoked = Proxy.revocable(report.costSummary.lines, {
      ownKeys() { throw new Error(secret); }
    });
    revoked.revoke();
    report.costSummary.lines = revoked.proxy;
    assertAtomicBlocked(
      calculateProjectMaterialCostBasisSummary(request("net-consumption", report)),
      "Net tüketim maliyet satırları güvenli biçimde incelenemedi."
    );
  }

  // Accessor Part ID elements in source provenance never execute.
  {
    const report = netConsumptionReport();
    const ids = [];
    const getCalls = defineGetter(ids, "0", "panel-a");
    ids.length = 1;
    report.linePartSources[0].sourcePartIds = ids;
    const result = calculateProjectMaterialCostBasisSummary(request("net-consumption", report));
    assertAtomicBlocked(result, "Net tüketim Part kaynak eşlemesinin 1. satırı Part ID listesi boş veya erişimci içeren öğe taşıyamaz.");
    assert.equal(getCalls(), 0);
  }

  // Dense valid input remains ready with net panel totals and unmutated sources.
  {
    const report = netConsumptionReport();
    const snapshot = structuredClone(report);
    const result = calculateProjectMaterialCostBasisSummary(request("net-consumption", report));
    assert.equal(result.status, "ready");
    assert.equal(result.materialCostMinor, 2000);
    assert.equal(result.sourceCount, 2);
    assert.deepEqual(report, snapshot);
  }
});

test("DOM-445 quote-with-basis stock coverage descriptor-copies production/stock records without executing get traps", () => {
  const secret = "DOM445SECRET";
  const getTrap = (target, counter) => new Proxy(target, {
    get() { counter.calls += 1; throw new Error(secret); }
  });
  const assertNoLeak = (result) => {
    const serialized = JSON.stringify(result.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };
  const stockQuote = (productionReport, stockSheetPurchaseReport) => calculateProjectQuoteWithMaterialCostBasis(
    quoteBasisInput(productionReport, {
      basis: "stock-sheet-purchase",
      stockSheetPurchaseReport,
      consumptionPriceTable: [],
      workItems: [],
      tariffTable: []
    })
  );

  // Get-trap-only proxies expose a valid descriptor view that every hardened
  // downstream consumer already accepts; validateStockSheetPartCoverage used
  // to read them raw, executing the trap once and collapsing the whole quote
  // to the generic diagnostic (local repro on base cdb0c79: getTraps=1,
  // blocked/generic at all seven levels). It now descriptor-copies first.
  const wrapCases = [
    ["part record", (prod, stock, proxy) => { prod.result.parts[0] = proxy(prod.result.parts[0]); }],
    ["parts list", (prod, stock, proxy) => { prod.result.parts = proxy(prod.result.parts); }],
    ["production result", (prod, stock, proxy) => { prod.result = proxy(prod.result); }],
    ["stock result", (prod, stock, proxy) => { stock.result = proxy(stock.result); }],
    ["groups list", (prod, stock, proxy) => { stock.result.groups = proxy(stock.result.groups); }],
    ["group record", (prod, stock, proxy) => { stock.result.groups[0] = proxy(stock.result.groups[0]); }],
    ["sourcePartIds list", (prod, stock, proxy) => { stock.result.groups[0].sourcePartIds = proxy(stock.result.groups[0].sourcePartIds); }]
  ];
  for (const [name, wrap] of wrapCases) {
    const prod = structuredClone(createQuoteProductionReport({ edgeBanding: false }));
    const stock = structuredClone(createQuoteStockSheetReport(prod));
    const counter = { calls: 0 };
    const expectedCost = stock.result.totals.stockSheetPurchaseCostMinor;
    const expectedGroups = stock.result.groupCount;
    wrap(prod, stock, (target) => getTrap(target, counter));
    const result = stockQuote(prod, stock);
    assert.equal(result.status, "ready", name + ": " + result.diagnostics.join("; "));
    assert.equal(counter.calls, 0, name);
    assert.equal(result.panelMaterialCostMinor, expectedCost, name);
    assert.equal(result.materialSourceCount, expectedGroups, name);
    assertNoLeak(result);
  }

  // Accessor Part fields still block atomically with zero getter executions.
  {
    const prod = structuredClone(createQuoteProductionReport({ edgeBanding: false }));
    const stock = structuredClone(createQuoteStockSheetReport(prod));
    let getterCalls = 0;
    Object.defineProperty(prod.result.parts[0], "thickness", {
      enumerable: true, configurable: true,
      get() { getterCalls += 1; return 18; }
    });
    const result = stockQuote(prod, stock);
    assert.equal(result.status, "blocked");
    assert.equal(result.grandTotalMinor, null);
    assert.equal(getterCalls, 0);
    assertNoLeak(result);
  }

  // Dense valid stock quote remains ready with sheet-purchase totals unchanged.
  {
    const prod = createQuoteProductionReport({ edgeBanding: false });
    const stock = createQuoteStockSheetReport(prod);
    const result = stockQuote(prod, stock);
    assert.equal(result.status, "ready", result.diagnostics.join("; "));
    assert.equal(result.panelMaterialCostMinor, stock.result.totals.stockSheetPurchaseCostMinor);
    assert.ok(result.panelMaterialCostMinor > 0);
    assert.equal(result.grandTotalMinor, result.panelMaterialCostMinor);
  }
});
