import assert from "node:assert/strict";
import test from "node:test";

import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { calculateCabinetProjectProductionWithDiagnostics } from "./projectProduction.ts";
import { createProjectQuotePricingSnapshot } from "./projectQuotePricingSnapshot.ts";
import { calculateProjectMaterialConsumptionSummary } from "./projectMaterialSummary.ts";
import { reconcileProjectMaterialYieldSummaryWithConsumption } from "./projectMaterialYieldFile.ts";
import { setProjectEdgeBandingRollPricingInProjectFile } from "./projectEdgeBandingRollPricingProjectFile.ts";
import { calculateProjectSheetCutPlanAreaSummary } from "./projectSheetCutPlanAreaSummary.ts";
import { calculateProjectSheetNestingStockCostSummary } from "./projectSheetNestingStockCostSummary.ts";
import { createSheetCutPlan } from "./sheetCutPlan.ts";
import { calculateSheetNestingLayout } from "./sheetNestingLayout.ts";
import { validateSheetNestingInput } from "./sheetNestingInput.ts";

const noBanding = { top: false, bottom: false, left: false, right: false };

function createReport(options = {}) {
  const edgeBandingByGroup = Object.fromEntries(
    BODY_PANEL_GROUPS.map((group) => [group, { ...noBanding }])
  );
  const request = {
    schemaVersion: 1,
    furniture: {
      id: "snapshot-cabinet-1",
      widthMm: 800,
      heightMm: 720,
      depthMm: 560,
      material: "MDF Lam 18",
      materialId: "mdf-18"
    },
    profile: {
      panelThicknessMm: 18,
      carcassStyle: "between-sides",
      backPanel: { enabled: false },
      shelfCount: 0,
      doors: { enabled: false, count: 0 },
      edgeBandingByGroup
    },
    materials: [
      { id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" }
    ]
  };

  return calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: options.empty === true ? [] : [request]
  });
}

const consumptionPrices = [
  {
    resourceType: "material",
    resourceId: "mdf-18",
    unit: "m2",
    unitPriceMinor: 1250,
    currencyCode: "TRY",
    sourceReference: "atolye-malzeme-fiyat-listesi"
  }
];
const workItems = [{
  id: "assembly-labor",
  category: "labor",
  description: "Dolap montaj işçiliği",
  duration: 1.5,
  unit: "h",
  tariffId: "labor-hourly"
}];
const tariffs = [{
  tariffId: "labor-hourly",
  category: "labor",
  unit: "h",
  unitPriceMinor: 2400,
  currencyCode: "TRY",
  sourceReference: "atolye-iscilik-tarifesi"
}];
const consumptionPriceList = {
  catalogId: "workshop-materials",
  version: "2026-11",
  effectiveFrom: "2026-11-01",
  effectiveTo: "2026-11-30"
};
const laborOperationTariffList = {
  catalogId: "workshop-labor",
  version: "tariff-2026-11",
  effectiveFrom: "2026-11-01"
};


function createEdgeBandingReport() {
  const edgeBandingByGroup = Object.fromEntries(
    BODY_PANEL_GROUPS.map((group) => [group, { ...noBanding }])
  );
  edgeBandingByGroup.leftSide = { ...noBanding, top: true };
  return calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [{
      schemaVersion: 1,
      furniture: {
        id: "snapshot-cabinet-1",
        widthMm: 800,
        heightMm: 720,
        depthMm: 560,
        material: "MDF Lam 18",
        materialId: "mdf-18",
        family: "cabinet"
      },
      profile: {
        panelThicknessMm: 18,
        carcassStyle: "between-sides",
        backPanel: { enabled: false },
        shelfCount: 0,
        doors: { enabled: false, count: 0 },
        edgeBandingByGroup
      },
      materials: [
        { id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" }
      ]
    }],
    edgeBandingAssignments: [{
      partId: "snapshot-cabinet-1-left-side",
      edgeBandingId: "pvc-a",
      unit: "mm"
    }]
  });
}

function createInput(overrides = {}) {
  return {
    quotedOn: "2026-11-30",
    productionReport: createReport(),
    consumptionPriceTable: consumptionPrices,
    workItems,
    tariffTable: tariffs,
    consumptionPriceList,
    laborOperationTariffList,
    ...overrides
  };
}

function createProjectFileWithRollPricing() {
  const saved = setProjectEdgeBandingRollPricingInProjectFile({
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId: "quote-project-42",
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: []
  }, {
    schemaVersion: 1,
    rollSpecs: [{
      edgeBandingId: "pvc-a",
      rollLengthMm: 100000,
      sourceReference: "roll-spec:v1"
    }],
    rollPriceTable: [{
      edgeBandingId: "pvc-a",
      unit: "rulo",
      unitPriceMinor: 15000,
      currencyCode: "TRY",
      sourceReference: "roll-prices:v1"
    }]
  });
  assert.equal(saved.status, "ready", saved.diagnostics.join("; "));
  return saved.project;
}

function createStockSheetPurchaseReport(productionReport) {
  const parts = productionReport.result.parts.map(part => ({
    id: part.id,
    materialId: part.materialId,
    widthMm: part.width,
    lengthMm: part.length,
    thicknessMm: part.thickness,
    quantity: part.quantity,
    grainDirection: "none",
    geometry: "rectangular"
  }));
  const areaRequest = {
    schemaVersion: 1,
    sourcePartIds: parts.map(part => part.id),
    groups: [{
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: parts.map(part => part.id),
      cutPlanReport: (() => {
        const batchReport = validateSheetNestingInput({
          schemaVersion: 1,
          sheet: { materialId: "mdf-18", widthMm: 3000, lengthMm: 2000, thicknessMm: 18, grainDirection: "none" },
          kerfMm: 3,
          parts
        });
        assert.equal(batchReport.status, "ready", batchReport.diagnostics.join("; "));
        const layout = calculateSheetNestingLayout(batchReport.result);
        return createSheetCutPlan({ schemaVersion: 1, batch: batchReport.result, layout });
      })()
    }]
  };
  const areaReport = calculateProjectSheetCutPlanAreaSummary(areaRequest);
  assert.equal(areaReport.status, "ready", areaReport.diagnostics.join("; "));
  const sheetPrices = areaReport.result.groups.map(group => ({
    groupId: group.groupId,
    materialId: group.materialId,
    thicknessMm: group.thicknessMm,
    pricePerSheetMinor: 12500,
    currencyCode: "TRY",
    sourceReference: "stock-sheet-price:v1"
  }));
  return calculateProjectSheetNestingStockCostSummary({
    schemaVersion: 1,
    areaSummaryRequest: areaRequest,
    sheetPrices
  });
}

test("ready teklifin kullandığı fiyat ve tarife sürümlerini tarihli snapshot olarak saklar", () => {
  const result = createProjectQuotePricingSnapshot(createInput());

  assert.equal(result.status, "ready");
  assert.equal(result.snapshot?.schemaVersion, 1);
  assert.equal(result.snapshot?.quotedOn, "2026-11-30");
  assert.deepEqual(result.snapshot?.consumptionPriceList, consumptionPriceList);
  assert.deepEqual(result.snapshot?.laborOperationTariffList, laborOperationTariffList);
  assert.equal(
    result.snapshot?.quoteSummary.costSummary?.grandTotalMinor,
    result.quoteSummary?.costSummary?.grandTotalMinor
  );
  assert.equal(result.snapshot?.quoteSummary.lineSources.length, 2);
  assert.deepEqual(result.diagnostics, []);
});

test("üretim tüketimi varsa fiyat listesi sürüm bilgisi olmadan snapshot oluşturmaz", () => {
  const result = createProjectQuotePricingSnapshot(createInput({
    consumptionPriceList: null
  }));

  assert.equal(result.status, "blocked");
  assert.equal(result.snapshot, null);
  assert.equal(result.quoteSummary, null);
  assert.match(result.diagnostics[0], /fiyat listesi kimliği/);
});

test("işçilik veya operasyon varsa tarife sürüm bilgisi zorunludur", () => {
  const result = createProjectQuotePricingSnapshot(createInput({
    laborOperationTariffList: undefined
  }));

  assert.equal(result.status, "blocked");
  assert.equal(result.snapshot, null);
  assert.match(result.diagnostics[0], /tarife listesi kimliği/);
});

test("teklif tarihi fiyat listesinin geçerlilik aralığının dışında kalırsa snapshot bloklanır", () => {
  const result = createProjectQuotePricingSnapshot(createInput({
    quotedOn: "2026-12-01"
  }));

  assert.equal(result.status, "blocked");
  assert.equal(result.snapshot, null);
  assert.match(result.diagnostics[0], /teklif tarihinde geçerli değildir/);
});

test("geçerli başlangıç ve bitiş tarihleri dahil kabul edilir", () => {
  const result = createProjectQuotePricingSnapshot(createInput({
    quotedOn: "2026-11-01"
  }));

  assert.equal(result.status, "ready");
  assert.equal(result.snapshot?.consumptionPriceList?.effectiveFrom, "2026-11-01");
});

test("imkânsız takvim tarihi ve desteklenmeyen katalog alanı reddedilir", () => {
  const invalidDate = createProjectQuotePricingSnapshot(createInput({
    quotedOn: "2026-02-30"
  }));
  const unknownField = createProjectQuotePricingSnapshot(createInput({
    consumptionPriceList: { ...consumptionPriceList, currency: "TRY" }
  }));

  assert.equal(invalidDate.status, "blocked");
  assert.equal(invalidDate.snapshot, null);
  assert.equal(unknownField.status, "blocked");
  assert.match(unknownField.diagnostics[0], /desteklenmeyen alan/);
});

test("yalnızca işçilik içeren teklif fiyat listesi olmadan tarife snapshot'ı oluşturabilir", () => {
  const result = createProjectQuotePricingSnapshot(createInput({
    productionReport: createReport({ empty: true }),
    consumptionPriceTable: [],
    consumptionPriceList: null
  }));

  assert.equal(result.status, "ready");
  assert.equal(result.snapshot?.consumptionPriceList, null);
  assert.deepEqual(result.snapshot?.laborOperationTariffList, laborOperationTariffList);
  assert.equal(result.snapshot?.quoteSummary.costSummary?.grandTotalMinor, 3600);
});

test("boş teklif katalog sürümü uydurmaz ve snapshot üretmez", () => {
  const result = createProjectQuotePricingSnapshot(createInput({
    productionReport: createReport({ empty: true }),
    consumptionPriceTable: [],
    workItems: [],
    tariffTable: [],
    consumptionPriceList: null,
    laborOperationTariffList: null
  }));

  assert.equal(result.status, "empty");
  assert.equal(result.snapshot, null);
  assert.equal(result.quoteSummary?.costSummary, null);
});

test("snapshot kaynak metadata'sını girdiden ayırır ve maliyet ağacını değiştirilemez yapar", () => {
  const source = { ...consumptionPriceList };
  const result = createProjectQuotePricingSnapshot(createInput({
    consumptionPriceList: source
  }));
  source.version = "changed-after-quote";

  assert.equal(result.status, "ready");
  assert.equal(result.snapshot?.consumptionPriceList?.version, "2026-11");
  assert.ok(Object.isFrozen(result.snapshot));
  assert.ok(Object.isFrozen(result.snapshot?.consumptionPriceList));
  assert.ok(Object.isFrozen(result.snapshot?.quoteSummary.costSummary?.lines));
});


test("açık fire/kâr satırları teklif fiyat snapshot'ında maliyet ve kaynak iziyle korunur", () => {
  const result = createProjectQuotePricingSnapshot(createInput({
    workItems: [],
    tariffTable: [],
    laborOperationTariffList: null,
    quoteAdjustments: [{
      id: "waste-board-cut", category: "waste", description: "Kullanıcı tarafından girilen fire",
      quantity: 0.5, unit: "m2", unitPriceMinor: 1000, currencyCode: "TRY",
      sourceReference: "atolye-fire-hesabi:v1"
    }]
  }));

  assert.equal(result.status, "ready");
  assert.equal(result.snapshot?.quoteSummary.costSummary?.categoryTotalsMinor.waste, 500);
  assert.equal(result.snapshot?.quoteSummary.lineSources.at(-1).sourceType, "quote-adjustment");
  assert.equal(result.snapshot?.quoteSummary.lineSources.at(-1).sourceId, "waste-board-cut");
  assert.equal(result.snapshot?.quoteSummary.costSummary?.lines.at(-1).sourceReference, "atolye-fire-hesabi:v1");
  assert.ok(Object.isFrozen(result.snapshot?.quoteSummary.costSummary?.lines.at(-1)));
});
test("roll pricing options are included in the immutable quote snapshot with provenance", () => {
  const result = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport: createEdgeBandingReport(),
    consumptionPriceTable: [{
      resourceType: "material",
      resourceId: "mdf-18",
      unit: "m2",
      unitPriceMinor: 1250,
      currencyCode: "TRY",
      sourceReference: "material-list:v1"
    }],
    workItems: [],
    tariffTable: [],
    consumptionPriceList,
    laborOperationTariffList: null,
    edgeBandingPricingMode: "roll",
    edgeBandingRollSpecs: [{
      edgeBandingId: "pvc-a",
      rollLengthMm: 100000,
      sourceReference: "roll-spec:v1"
    }],
    edgeBandingRollPriceTable: [{
      edgeBandingId: "pvc-a",
      unit: "rulo",
      unitPriceMinor: 15000,
      currencyCode: "TRY",
      sourceReference: "roll-prices:v1"
    }]
  });

  assert.equal(result.status, "ready");
  assert.ok(result.snapshot);
  const rollLine = result.snapshot.quoteSummary.costSummary.lines.find(line => line.unit === "rulo");
  const rollSource = result.snapshot.quoteSummary.lineSources.find(source => source.unit === "rulo");
  assert.ok(rollLine);
  assert.ok(rollSource);
  assert.equal(rollLine.quantity, rollSource.rollCount);
  assert.equal(rollSource.resourceId, "pvc-a");
  assert.equal(rollSource.rollLengthMm, 100000);
  assert.equal(rollSource.purchasedLengthMm, rollSource.rollCount * 100000);
  assert.deepEqual(rollSource.sourcePartIds, ["snapshot-cabinet-1-left-side"]);
  assert.deepEqual(rollSource.furnitureIds, ["snapshot-cabinet-1"]);
  assert.equal(rollSource.planSourceReference, "roll-spec:v1");
  assert.equal(rollSource.priceSourceReference, "roll-prices:v1");
  assert.equal(result.snapshot.quoteSummary.costSummary.lines.some(line => line.unit === "mm" || line.unit === "m"), false);
});


test("JSON v2 project-file roll inputs feed quote snapshots with Part and price provenance", () => {
  const result = createProjectQuotePricingSnapshot(createInput({
    productionReport: createEdgeBandingReport(),
    workItems: [],
    tariffTable: [],
    laborOperationTariffList: null,
    edgeBandingPricingMode: "roll",
    projectFile: createProjectFileWithRollPricing()
  }));

  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  const rollLine = result.snapshot?.quoteSummary.costSummary?.lines.find(line => line.unit === "rulo");
  const rollSource = result.snapshot?.quoteSummary.lineSources.find(source => source.unit === "rulo");
  assert.ok(rollLine);
  assert.ok(rollSource);
  assert.equal(rollLine.quantity, 1);
  assert.equal(rollLine.unitPriceMinor, 15000);
  assert.equal(rollLine.lineTotalMinor, 15000);
  assert.deepEqual(rollSource.sourcePartIds, ["snapshot-cabinet-1-left-side"]);
  assert.equal(rollSource.planSourceReference, "roll-spec:v1");
  assert.equal(rollSource.priceSourceReference, "roll-prices:v1");
  assert.equal(result.snapshot?.quoteSummary.costSummary?.lines.some(line => line.unit === "mm" || line.unit === "m"), false);
});


test("saved JSON v2 and direct roll inputs produce identical quote totals and Part/price provenance", () => {
  const productionReport = createEdgeBandingReport();
  const common = {
    productionReport,
    workItems: [],
    tariffTable: [],
    laborOperationTariffList: null,
    edgeBandingPricingMode: "roll"
  };
  const directRollPricing = {
    edgeBandingRollSpecs: [{
      edgeBandingId: "pvc-a",
      rollLengthMm: 100000,
      sourceReference: "roll-spec:v1"
    }],
    edgeBandingRollPriceTable: [{
      edgeBandingId: "pvc-a",
      unit: "rulo",
      unitPriceMinor: 15000,
      currencyCode: "TRY",
      sourceReference: "roll-prices:v1"
    }]
  };
  const savedProject = createProjectFileWithRollPricing();

  for (const basisOverrides of [{}, { materialCostBasis: { basis: "net-consumption" } }]) {
    const direct = createProjectQuotePricingSnapshot(createInput({
      ...common,
      ...basisOverrides,
      ...directRollPricing
    }));
    const saved = createProjectQuotePricingSnapshot(createInput({
      ...common,
      ...basisOverrides,
      projectFile: savedProject
    }));

    assert.equal(direct.status, "ready", direct.diagnostics.join("; "));
    assert.equal(saved.status, "ready", saved.diagnostics.join("; "));
    assert.deepEqual(saved.quoteSummary, direct.quoteSummary);
    assert.deepEqual(saved.snapshot, direct.snapshot);
    assert.equal(
      saved.snapshot?.quoteSummary.costSummary?.grandTotalMinor,
      direct.snapshot?.quoteSummary.costSummary?.grandTotalMinor
    );

    const rollSource = saved.snapshot?.quoteSummary.lineSources.find(source => source.unit === "rulo");
    assert.ok(rollSource);
    assert.deepEqual(rollSource.sourcePartIds, ["snapshot-cabinet-1-left-side"]);
    assert.deepEqual(rollSource.furnitureIds, ["snapshot-cabinet-1"]);
    assert.equal(rollSource.rollCount, 1);
    assert.equal(rollSource.purchasedLengthMm, 100000);
    assert.equal(rollSource.planSourceReference, "roll-spec:v1");
    assert.equal(rollSource.priceSourceReference, "roll-prices:v1");
  }
});

test("saved JSON v2 and direct roll inputs preserve stock-sheet purchase basis and separate edge-band provenance", () => {
  const productionReport = createEdgeBandingReport();
  const stockSheetPurchaseReport = createStockSheetPurchaseReport(productionReport);
  const common = {
    productionReport,
    consumptionPriceTable: [],
    workItems: [],
    tariffTable: [],
    consumptionPriceList,
    laborOperationTariffList: null,
    edgeBandingPricingMode: "roll",
    materialCostBasis: { basis: "stock-sheet-purchase", stockSheetPurchaseReport }
  };
  const directRollPricing = {
    edgeBandingRollSpecs: [{
      edgeBandingId: "pvc-a",
      rollLengthMm: 100000,
      sourceReference: "roll-spec:v1"
    }],
    edgeBandingRollPriceTable: [{
      edgeBandingId: "pvc-a",
      unit: "rulo",
      unitPriceMinor: 15000,
      currencyCode: "TRY",
      sourceReference: "roll-prices:v1"
    }]
  };
  const savedProject = createProjectFileWithRollPricing();
  const direct = createProjectQuotePricingSnapshot(createInput({
    ...common,
    ...directRollPricing
  }));
  const saved = createProjectQuotePricingSnapshot(createInput({
    ...common,
    projectFile: savedProject
  }));

  assert.equal(direct.status, "ready", direct.diagnostics.join("; "));
  assert.equal(saved.status, "ready", saved.diagnostics.join("; "));
  assert.deepEqual(saved.quoteSummary, direct.quoteSummary);
  assert.deepEqual(saved.snapshot, direct.snapshot);

  const snapshot = saved.snapshot;
  const basis = snapshot?.materialCostBasis;
  assert.ok(snapshot);
  assert.ok(basis);
  assert.equal(snapshot.schemaVersion, 2);
  assert.equal(basis.basis, "stock-sheet-purchase");
  assert.equal(basis.schemaVersion, 2);
  assert.deepEqual(
    basis.sourcePartIds,
    [...new Set(basis.stockSheetGroups.flatMap(group => group.sourcePartIds))].sort()
  );
  assert.equal(basis.currencyCode, "TRY");
  assert.equal(
    basis.panelMaterialCostMinor,
    stockSheetPurchaseReport.result.totals.stockSheetPurchaseCostMinor
  );
  assert.equal(basis.materialSourceCount, stockSheetPurchaseReport.result.groupCount);
  assert.deepEqual(
    basis.stockSheetGroups[0].sourcePartIds,
    productionReport.result.parts.map(part => part.id).sort()
  );
  assert.equal(basis.stockSheetGroups[0].sourceReference, "stock-sheet-price:v1");
  assert.equal(
    basis.stockSheetGroups.reduce((sum, group) => sum + group.stockSheetCostMinor, 0),
    basis.panelMaterialCostMinor
  );
  assert.equal(
    basis.stockSheetGroups.reduce((sum, group) => sum + group.sheetCount, 0),
    stockSheetPurchaseReport.result.totals.sheetCount
  );
  assert.ok(basis.stockSheetGroups.every(group => group.currencyCode === "TRY"));

  const rollLine = snapshot.quoteSummary.costSummary?.lines.find(line => line.unit === "rulo");
  const rollSource = snapshot.quoteSummary.lineSources.find(source => source.unit === "rulo");
  assert.ok(rollLine);
  assert.ok(rollSource);
  assert.equal(rollLine.quantity, 1);
  assert.equal(rollLine.lineTotalMinor, 15000);
  assert.equal(snapshot.quoteSummary.costSummary?.lines.length, 1);
  assert.deepEqual(rollSource.sourcePartIds, ["snapshot-cabinet-1-left-side"]);
  assert.deepEqual(rollSource.furnitureIds, ["snapshot-cabinet-1"]);
  assert.equal(rollSource.rollCount, 1);
  assert.equal(rollSource.purchasedLengthMm, 100000);
  assert.equal(rollSource.planSourceReference, "roll-spec:v1");
  assert.equal(rollSource.priceSourceReference, "roll-prices:v1");

  assert.equal(basis.edgeBandingCostMinor, rollLine.lineTotalMinor);
  assert.equal(
    basis.materialCategoryTotalMinor,
    basis.panelMaterialCostMinor + basis.edgeBandingCostMinor
  );
  assert.equal(basis.categoryTotalsMinor.material, basis.materialCategoryTotalMinor);
  assert.equal(basis.grandTotalMinor, basis.materialCategoryTotalMinor);
  assert.equal(
    basis.grandTotalMinor - snapshot.quoteSummary.costSummary.grandTotalMinor,
    basis.panelMaterialCostMinor
  );
});

test("DOM-169 reconciles stock-sheet purchase, roll, labor, operation and explicit quote adjustments", () => {
  const productionReport = createEdgeBandingReport();
  const stockSheetPurchaseReport = createStockSheetPurchaseReport(productionReport);
  const quoteWorkItems = [
    {
      id: "assembly-labor",
      category: "labor",
      description: "Dolap montaj işçiliği",
      duration: 1.5,
      unit: "h",
      tariffId: "labor-hourly"
    },
    {
      id: "edge-trimming",
      category: "operation",
      description: "Kenar işleme operasyonu",
      duration: 0.5,
      unit: "h",
      tariffId: "edge-operation-hourly"
    }
  ];
  const quoteTariffs = [
    {
      tariffId: "labor-hourly",
      category: "labor",
      unit: "h",
      unitPriceMinor: 2400,
      currencyCode: "TRY",
      sourceReference: "atolye-iscilik:v1"
    },
    {
      tariffId: "edge-operation-hourly",
      category: "operation",
      unit: "h",
      unitPriceMinor: 101,
      currencyCode: "TRY",
      sourceReference: "atolye-operasyon:v1"
    }
  ];
  const quoteAdjustments = [
    {
      id: "waste-allowance",
      category: "waste",
      description: "Açık fire bedeli",
      quantity: 1,
      unit: "kalem",
      unitPriceMinor: 1250,
      currencyCode: "TRY",
      sourceReference: "atolye-fire-girdisi:v1"
    },
    {
      id: "profit-margin",
      category: "profit",
      description: "Açık kâr kalemi",
      quantity: 1,
      unit: "kalem",
      unitPriceMinor: 2500,
      currencyCode: "TRY",
      sourceReference: "atolye-kar-girdisi:v1"
    }
  ];
  const common = {
    productionReport,
    consumptionPriceTable: [],
    workItems: quoteWorkItems,
    tariffTable: quoteTariffs,
    consumptionPriceList,
    laborOperationTariffList,
    quoteAdjustments,
    edgeBandingPricingMode: "roll",
    materialCostBasis: { basis: "stock-sheet-purchase", stockSheetPurchaseReport }
  };
  const directRollPricing = {
    edgeBandingRollSpecs: [{
      edgeBandingId: "pvc-a",
      rollLengthMm: 100000,
      sourceReference: "roll-spec:v1"
    }],
    edgeBandingRollPriceTable: [{
      edgeBandingId: "pvc-a",
      unit: "rulo",
      unitPriceMinor: 15000,
      currencyCode: "TRY",
      sourceReference: "roll-prices:v1"
    }]
  };
  const savedProject = createProjectFileWithRollPricing();
  const direct = createProjectQuotePricingSnapshot(createInput({
    ...common,
    ...directRollPricing
  }));
  const saved = createProjectQuotePricingSnapshot(createInput({
    ...common,
    projectFile: savedProject
  }));

  assert.equal(direct.status, "ready", direct.diagnostics.join("; "));
  assert.equal(saved.status, "ready", saved.diagnostics.join("; "));
  assert.deepEqual(saved.quoteSummary, direct.quoteSummary);
  assert.deepEqual(saved.snapshot, direct.snapshot);

  const snapshot = saved.snapshot;
  assert.ok(snapshot);
  const quote = snapshot.quoteSummary;
  const quoteCosts = quote.costSummary;
  const basis = snapshot.materialCostBasis;
  assert.ok(quoteCosts);
  assert.ok(basis);
  assert.equal(snapshot.schemaVersion, 2);
  assert.equal(basis.basis, "stock-sheet-purchase");
  assert.equal(basis.currencyCode, "TRY");
  assert.equal(quoteCosts.currencyCode, "TRY");
  assert.equal(quote.requiredLineCount, 5);
  assert.equal(quote.pricedLineCount, 5);
  assert.equal(quoteCosts.lineCount, 5);
  assert.equal(quote.lineSources.length, quoteCosts.lines.length);
  assert.equal(
    new Set(quote.lineSources.map(source => source.costLineId)).size,
    quoteCosts.lines.length
  );
  assert.deepEqual(
    quote.lineSources.map(source => source.costLineId).sort(),
    quoteCosts.lines.map(line => line.id).sort()
  );

  const panelPurchaseCost = stockSheetPurchaseReport.result.totals.stockSheetPurchaseCostMinor;
  const expectedQuoteLineTotal = 15000 + 3600 + 51 + 1250 + 2500;
  assert.equal(quoteCosts.grandTotalMinor, expectedQuoteLineTotal);
  assert.equal(quoteCosts.categoryTotalsMinor.material, 15000);
  assert.equal(quoteCosts.categoryTotalsMinor.hardware, 0);
  assert.equal(quoteCosts.categoryTotalsMinor.labor, 3600);
  assert.equal(quoteCosts.categoryTotalsMinor.operation, 51);
  assert.equal(quoteCosts.categoryTotalsMinor.waste, 1250);
  assert.equal(quoteCosts.categoryTotalsMinor.profit, 2500);

  assert.equal(basis.panelMaterialCostMinor, panelPurchaseCost);
  assert.equal(basis.edgeBandingCostMinor, 15000);
  assert.equal(basis.materialCategoryTotalMinor, panelPurchaseCost + 15000);
  assert.equal(basis.categoryTotalsMinor.material, panelPurchaseCost + 15000);
  assert.equal(basis.categoryTotalsMinor.hardware, 0);
  assert.equal(basis.categoryTotalsMinor.labor, 3600);
  assert.equal(basis.categoryTotalsMinor.operation, 51);
  assert.equal(basis.categoryTotalsMinor.waste, 1250);
  assert.equal(basis.categoryTotalsMinor.profit, 2500);
  assert.equal(
    basis.grandTotalMinor,
    panelPurchaseCost + expectedQuoteLineTotal
  );
  assert.equal(
    basis.grandTotalMinor,
    Object.values(basis.categoryTotalsMinor).reduce((sum, amount) => sum + amount, 0)
  );
  assert.equal(
    basis.grandTotalMinor - quoteCosts.grandTotalMinor,
    panelPurchaseCost
  );

  const sourceLine = (sourceType, sourceId) => {
    const source = quote.lineSources.find(item =>
      item.sourceType === sourceType && item.sourceId === sourceId
    );
    assert.ok(source, sourceType + ":" + sourceId);
    const line = quoteCosts.lines.find(item => item.id === source.costLineId);
    assert.ok(line, source.costLineId);
    return { source, line };
  };

  const labor = sourceLine("labor-operation", "assembly-labor");
  assert.equal(labor.source.tariffId, "labor-hourly");
  assert.equal(labor.line.category, "labor");
  assert.equal(labor.line.quantity, 1.5);
  assert.equal(labor.line.unitPriceMinor, 2400);
  assert.equal(labor.line.lineTotalMinor, 3600);

  const operation = sourceLine("labor-operation", "edge-trimming");
  assert.equal(operation.source.tariffId, "edge-operation-hourly");
  assert.equal(operation.line.category, "operation");
  assert.equal(operation.line.quantity, 0.5);
  assert.equal(operation.line.unitPriceMinor, 101);
  assert.equal(operation.line.lineTotalMinor, 51);

  const waste = sourceLine("quote-adjustment", "waste-allowance");
  assert.equal(waste.line.category, "waste");
  assert.equal(waste.line.lineTotalMinor, 1250);
  const profit = sourceLine("quote-adjustment", "profit-margin");
  assert.equal(profit.line.category, "profit");
  assert.equal(profit.line.lineTotalMinor, 2500);

  const rollSource = quote.lineSources.find(source => source.unit === "rulo");
  assert.ok(rollSource);
  const rollLine = quoteCosts.lines.find(line => line.id === rollSource.costLineId);
  assert.ok(rollLine);
  assert.equal(rollLine.category, "material");
  assert.equal(rollLine.quantity, 1);
  assert.equal(rollLine.unitPriceMinor, 15000);
  assert.equal(rollLine.lineTotalMinor, 15000);
  assert.equal(rollSource.resourceType, "edge-banding");
  assert.equal(rollSource.resourceId, "pvc-a");
  assert.deepEqual(rollSource.sourcePartIds, ["snapshot-cabinet-1-left-side"]);
  assert.deepEqual(rollSource.furnitureIds, ["snapshot-cabinet-1"]);
  assert.equal(rollSource.rollCount, 1);
  assert.equal(rollSource.purchasedLengthMm, 100000);
  assert.equal(rollSource.planSourceReference, "roll-spec:v1");
  assert.equal(rollSource.priceSourceReference, "roll-prices:v1");

  assert.equal(quoteCosts.lines.filter(line => line.category === "material").length, 1);
  assert.equal(quoteCosts.lines.some(line => line.category === "material" && line.unit === "m2"), false);
  assert.equal(
    basis.stockSheetGroups.reduce((sum, group) => sum + group.stockSheetCostMinor, 0),
    panelPurchaseCost
  );
  assert.equal(
    basis.stockSheetGroups.reduce((sum, group) => sum + group.sheetCount, 0),
    stockSheetPurchaseReport.result.totals.sheetCount
  );
  assert.equal(basis.stockSheetGroups[0].sourceReference, "stock-sheet-price:v1");
});

test("saved project roll pricing requires explicit roll mode and rejects legacy, malformed or duplicate sources", () => {
  const projectFile = createProjectFileWithRollPricing();
  const missingMode = createProjectQuotePricingSnapshot(createInput({ projectFile }));
  assert.equal(missingMode.status, "blocked");
  assert.equal(missingMode.snapshot, null);
  assert.match(missingMode.diagnostics[0], /açıkça roll/);

  const lengthMode = createProjectQuotePricingSnapshot(createInput({
    projectFile,
    edgeBandingPricingMode: "length"
  }));
  assert.equal(lengthMode.status, "blocked");
  assert.match(lengthMode.diagnostics[0], /açıkça roll/);

  const duplicateSources = createProjectQuotePricingSnapshot(createInput({
    projectFile,
    edgeBandingPricingMode: "roll",
    edgeBandingRollSpecs: [],
    edgeBandingRollPriceTable: []
  }));
  assert.equal(duplicateSources.status, "blocked");
  assert.match(duplicateSources.diagnostics[0], /tek kaynak/);

  const legacyProject = {
    format: "MobilyaCAD",
    formatVersion: 1,
    furniture: []
  };
  const legacy = createProjectQuotePricingSnapshot(createInput({
    projectFile: legacyProject,
    edgeBandingPricingMode: "roll"
  }));
  assert.equal(legacy.status, "blocked");
  assert.match(legacy.diagnostics[0], /JSON v2/);

  const malformedProject = {
    ...projectFile,
    edgeBandingRollPricing: {
      ...projectFile.edgeBandingRollPricing,
      unexpected: true
    }
  };
  const malformed = createProjectQuotePricingSnapshot(createInput({
    projectFile: malformedProject,
    edgeBandingPricingMode: "roll"
  }));
  assert.equal(malformed.status, "blocked");
  assert.equal(malformed.snapshot, null);
  assert.match(malformed.diagnostics[0], /desteklenmeyen alan/);
});

test("stock-sheet panel basis creates immutable quote snapshot v2 with group and Part provenance even without other quote lines", () => {
  const productionReport = createReport();
  const stockSheetPurchaseReport = createStockSheetPurchaseReport(productionReport);
  const result = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport,
    consumptionPriceTable: [],
    workItems: [],
    tariffTable: [],
    consumptionPriceList: null,
    laborOperationTariffList: null,
    materialCostBasis: { basis: "stock-sheet-purchase", stockSheetPurchaseReport }
  });

  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.equal(result.quoteSummary?.status, "empty");
  assert.equal(result.snapshot?.schemaVersion, 2);
  assert.equal(result.snapshot?.materialCostBasis?.basis, "stock-sheet-purchase");
  assert.equal(result.snapshot?.materialCostBasis?.schemaVersion, 2);
  assert.deepEqual(
    result.snapshot?.materialCostBasis?.sourcePartIds,
    productionReport.result.parts.map(part => part.id).sort()
  );
  assert.equal(
    result.snapshot?.materialCostBasis?.panelMaterialCostMinor,
    stockSheetPurchaseReport.result.totals.stockSheetPurchaseCostMinor
  );
  assert.equal(result.snapshot?.materialCostBasis?.stockSheetGroups.length, stockSheetPurchaseReport.result.groupCount);
  assert.deepEqual(
    result.snapshot?.materialCostBasis?.stockSheetGroups[0].sourcePartIds,
    productionReport.result.parts.map(part => part.id).sort()
  );
  assert.equal(result.snapshot?.materialCostBasis?.stockSheetGroups[0].sourceReference, "stock-sheet-price:v1");
  assert.ok(Object.isFrozen(result.snapshot?.materialCostBasis?.stockSheetGroups[0].sourcePartIds));
});

test("net-consumption quote snapshot v2 stores the selected basis without stock groups", () => {
  const result = createProjectQuotePricingSnapshot(createInput({
    materialCostBasis: { basis: "net-consumption" }
  }));

  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.equal(result.snapshot?.schemaVersion, 2);
  assert.equal(result.snapshot?.materialCostBasis?.basis, "net-consumption");
  assert.equal(result.snapshot?.materialCostBasis?.schemaVersion, 1);
  assert.equal(result.snapshot?.materialCostBasis?.sourcePartIds, undefined);
  assert.deepEqual(result.snapshot?.materialCostBasis?.stockSheetGroups, []);
  assert.equal(
    result.snapshot?.materialCostBasis?.grandTotalMinor,
    result.snapshot?.quoteSummary.costSummary?.grandTotalMinor
  );
});

test("stock-sheet quote snapshot rejects nested report accessors without invoking getters", () => {
  const productionReport = createReport();
  const reports = [
    structuredClone(createStockSheetPurchaseReport(productionReport)),
    structuredClone(createStockSheetPurchaseReport(productionReport))
  ];
  let getterCalls = 0;
  Object.defineProperty(reports[0].result.groups[0], "sheetCount", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return 1;
    }
  });
  Object.defineProperty(reports[1].result.groups[0].sourcePartIds, "0", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return "snapshot-cabinet-1-left-side";
    }
  });

  for (const stockSheetPurchaseReport of reports) {
    const result = createProjectQuotePricingSnapshot({
      quotedOn: "2026-11-30",
      productionReport,
      consumptionPriceTable: [],
      workItems: [],
      tariffTable: [],
      consumptionPriceList: null,
      laborOperationTariffList: null,
      materialCostBasis: { basis: "stock-sheet-purchase", stockSheetPurchaseReport }
    });
    assert.equal(result.status, "blocked");
    assert.equal(result.quoteSummary, null);
    assert.equal(result.snapshot, null);
  }
  assert.equal(getterCalls, 0);
});

test("stock-sheet quote snapshot does not inherit report fields and catches Proxy reflection failures", () => {
  const productionReport = createReport();
  const reportWithMissingField = structuredClone(createStockSheetPurchaseReport(productionReport));
  delete reportWithMissingField.result.groups[0].sheetCount;
  const original = Object.getOwnPropertyDescriptor(Object.prototype, "sheetCount");
  assert.equal(original, undefined);
  let getterCalls = 0;
  try {
    Object.defineProperty(Object.prototype, "sheetCount", {
      configurable: true,
      get() {
        getterCalls += 1;
        return 1;
      }
    });
    const inherited = createProjectQuotePricingSnapshot({
      quotedOn: "2026-11-30",
      productionReport,
      consumptionPriceTable: [],
      workItems: [],
      tariffTable: [],
      consumptionPriceList: null,
      materialCostBasis: { basis: "stock-sheet-purchase", stockSheetPurchaseReport: reportWithMissingField }
    });
    assert.equal(getterCalls, 0);
    assert.equal(inherited.status, "blocked");
    assert.equal(inherited.snapshot, null);

    const proxyReport = new Proxy(
      structuredClone(createStockSheetPurchaseReport(productionReport)),
      {
        getPrototypeOf() {
          throw new Error("stock report prototype reflection failed");
        }
      }
    );
    let proxyResult;
    assert.doesNotThrow(() => {
      proxyResult = createProjectQuotePricingSnapshot({
        quotedOn: "2026-11-30",
        productionReport,
        consumptionPriceTable: [],
        workItems: [],
        tariffTable: [],
        consumptionPriceList: null,
        materialCostBasis: { basis: "stock-sheet-purchase", stockSheetPurchaseReport: proxyReport }
      });
    });
    assert.equal(proxyResult.status, "blocked");
    assert.equal(proxyResult.quoteSummary, null);
    assert.equal(proxyResult.snapshot, null);
    assert.equal(getterCalls, 0);
  } finally {
    Reflect.deleteProperty(Object.prototype, "sheetCount");
  }
});

test("stock-sheet quote snapshot bounds nested report depth and UTF-8 size", () => {
  const productionReport = createReport();
  const createNestedValue = (levels) => {
    let value = "bounded";
    for (let index = 0; index < levels; index += 1) value = { child: value };
    return value;
  };
  const makeSnapshot = (extra) => {
    const stockSheetPurchaseReport = structuredClone(createStockSheetPurchaseReport(productionReport));
    stockSheetPurchaseReport.extra = extra;
    return createProjectQuotePricingSnapshot({
      quotedOn: "2026-11-30",
      productionReport,
      consumptionPriceTable: [],
      workItems: [],
      tariffTable: [],
      consumptionPriceList: null,
      materialCostBasis: { basis: "stock-sheet-purchase", stockSheetPurchaseReport }
    });
  };

  assert.equal(makeSnapshot(createNestedValue(63)).status, "ready");
  const tooDeep = makeSnapshot(createNestedValue(64));
  assert.equal(tooDeep.status, "blocked");
  assert.equal(tooDeep.snapshot, null);

  const tooLarge = makeSnapshot("x".repeat(16 * 1024 * 1024 + 1));
  assert.equal(tooLarge.status, "blocked");
  assert.equal(tooLarge.snapshot, null);
});

test("stock-sheet snapshot rejects Part coverage drift instead of persisting foreign provenance", () => {
  const productionReport = createReport();
  const stockSheetPurchaseReport = structuredClone(createStockSheetPurchaseReport(productionReport));
  stockSheetPurchaseReport.result.groups[0].sourcePartIds[0] = "foreign-part";
  const result = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport,
    consumptionPriceTable: [],
    workItems: [],
    tariffTable: [],
    consumptionPriceList: null,
    laborOperationTariffList: null,
    materialCostBasis: { basis: "stock-sheet-purchase", stockSheetPurchaseReport }
  });

  assert.equal(result.status, "blocked");
  assert.equal(result.snapshot, null);
  assert.match(result.diagnostics[0], /proje dışı Part|Part kaynakları/);
});

test("quote snapshot request rejects own accessors without invoking their getters", () => {
  const input = createInput();
  let getterCalls = 0;
  Object.defineProperty(input, "quotedOn", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return "2026-11-30";
    }
  });

  const result = createProjectQuotePricingSnapshot(input);
  assert.equal(getterCalls, 0);
  assert.equal(result.status, "blocked");
  assert.equal(result.quoteSummary, null);
  assert.equal(result.snapshot, null);
});

test("an Object.prototype optional pricing getter cannot supply a missing quote mode", () => {
  const original = Object.getOwnPropertyDescriptor(Object.prototype, "edgeBandingPricingMode");
  assert.equal(original, undefined);
  let getterCalls = 0;
  try {
    Object.defineProperty(Object.prototype, "edgeBandingPricingMode", {
      configurable: true,
      get() {
        getterCalls += 1;
        return "roll";
      }
    });
    const result = createProjectQuotePricingSnapshot(createInput());
    const materialBasisResult = createProjectQuotePricingSnapshot(createInput({
      materialCostBasis: { basis: "net-consumption" }
    }));
    assert.equal(getterCalls, 0);
    assert.equal(result.status, "ready", result.diagnostics.join("; "));
    assert.equal(materialBasisResult.status, "ready", materialBasisResult.diagnostics.join("; "));
    assert.equal(materialBasisResult.snapshot?.materialCostBasis?.basis, "net-consumption");
    assert.equal(result.snapshot?.quoteSummary.costSummary?.lines.some(line => line.unit === "rulo"), false);
  } finally {
    Reflect.deleteProperty(Object.prototype, "edgeBandingPricingMode");
  }
});

test("catalog-version own accessors are blocked without invoking getters", () => {
  const catalog = { ...consumptionPriceList };
  let getterCalls = 0;
  Object.defineProperty(catalog, "version", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return "2026-11";
    }
  });

  const result = createProjectQuotePricingSnapshot(createInput({ consumptionPriceList: catalog }));
  assert.equal(getterCalls, 0);
  assert.equal(result.status, "blocked");
  assert.equal(result.snapshot, null);
  assert.match(result.diagnostics[0], /own enumerable data property/);
});

test("material-cost-basis own accessors are blocked before quote calculation", () => {
  const materialCostBasis = {};
  let getterCalls = 0;
  Object.defineProperty(materialCostBasis, "basis", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return "net-consumption";
    }
  });

  const result = createProjectQuotePricingSnapshot(createInput({ materialCostBasis }));
  assert.equal(getterCalls, 0);
  assert.equal(result.status, "blocked");
  assert.equal(result.quoteSummary, null);
  assert.equal(result.snapshot, null);
});

test("request-envelope Proxy reflection failures return blocked instead of escaping", () => {
  const proxies = [
    new Proxy(createInput(), {
      getPrototypeOf() {
        throw new Error("prototype reflection failed");
      }
    }),
    new Proxy(createInput(), {
      ownKeys() {
        throw new Error("ownKeys reflection failed");
      }
    }),
    new Proxy(createInput(), {
      getOwnPropertyDescriptor(target, key) {
        if (key === "quotedOn") throw new Error("descriptor reflection failed");
        return Reflect.getOwnPropertyDescriptor(target, key);
      }
    })
  ];

  for (const proxy of proxies) {
    let result;
    assert.doesNotThrow(() => {
      result = createProjectQuotePricingSnapshot(proxy);
    });
    assert.equal(result.status, "blocked");
    assert.equal(result.quoteSummary, null);
    assert.equal(result.snapshot, null);
  }
});

test("null-prototype quote snapshot request and catalog records remain supported", () => {
  const input = Object.assign(Object.create(null), createInput());
  input.consumptionPriceList = Object.assign(Object.create(null), consumptionPriceList);

  const result = createProjectQuotePricingSnapshot(input);
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.equal(result.snapshot?.consumptionPriceList?.catalogId, "workshop-materials");
});

test("quote snapshot blocks nested adjustment accessors on both quote paths without partial snapshots", () => {
  const adjustment = {
    id: "snapshot-safe-waste",
    category: "waste",
    description: "Kullanıcı girdili fire",
    quantity: 1,
    currencyCode: "TRY",
    sourceReference: "snapshot-waste:v1"
  };
  let getterCalls = 0;
  Object.defineProperty(adjustment, "unitPriceMinor", {
    enumerable: true, configurable: true,
    get() { getterCalls += 1; return 100; }
  });

  for (const materialCostBasis of [undefined, { basis: "net-consumption" }]) {
    const result = createProjectQuotePricingSnapshot(createInput({
      quoteAdjustments: [adjustment],
      ...(materialCostBasis === undefined ? {} : { materialCostBasis })
    }));
    assert.equal(result.status, "blocked");
    assert.equal(result.quoteSummary?.status, "blocked");
    assert.equal(result.quoteSummary?.costSummary, null);
    assert.equal(result.snapshot, null);
  }
  assert.equal(getterCalls, 0);
});


test("quote snapshot copies every public pricing source before nested getters can run", () => {
  const productionReport = structuredClone(createReport());
  const consumptionPriceTable = structuredClone(consumptionPrices);
  const workItemsInput = structuredClone(workItems);
  const tariffTable = structuredClone(tariffs);
  let getterCalls = 0;

  const cases = [
    {
      key: "productionReport",
      value: productionReport,
      target: productionReport.result.parts[0],
      property: "quantity"
    },
    {
      key: "consumptionPriceTable",
      value: consumptionPriceTable,
      target: consumptionPriceTable[0],
      property: "unitPriceMinor"
    },
    {
      key: "workItems",
      value: workItemsInput,
      target: workItemsInput[0],
      property: "duration"
    },
    {
      key: "tariffTable",
      value: tariffTable,
      target: tariffTable[0],
      property: "unitPriceMinor"
    }
  ];

  for (const source of cases) {
    assert.ok(source.target, source.key + " fixture target must exist");
    Object.defineProperty(source.target, source.property, {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        return 1;
      }
    });

    const result = createProjectQuotePricingSnapshot(createInput({
      [source.key]: source.value
    }));
    assert.equal(result.status, "blocked", source.key);
    assert.equal(result.quoteSummary, null, source.key);
    assert.equal(result.snapshot, null, source.key);
  }

  assert.equal(getterCalls, 0);
});

test("quote snapshot blocks proxy reflection failures in each public source", () => {
  const sources = [
    ["productionReport", createReport()],
    ["consumptionPriceTable", structuredClone(consumptionPrices)],
    ["workItems", structuredClone(workItems)],
    ["tariffTable", structuredClone(tariffs)]
  ];

  for (const [key, value] of sources) {
    const proxy = new Proxy(value, {
      getPrototypeOf() {
        throw new Error("quote source prototype reflection failed");
      }
    });
    let result;
    assert.doesNotThrow(() => {
      result = createProjectQuotePricingSnapshot(createInput({ [key]: proxy }));
    }, key);
    assert.equal(result.status, "blocked", key);
    assert.equal(result.quoteSummary, null, key);
    assert.equal(result.snapshot, null, key);
  }
});

test("quote snapshot does not read inherited price fields from public source rows", () => {
  const price = { ...consumptionPrices[0] };
  delete price.unitPriceMinor;
  let getterCalls = 0;
  const original = Object.getOwnPropertyDescriptor(Object.prototype, "unitPriceMinor");
  assert.equal(original, undefined);

  try {
    Object.defineProperty(Object.prototype, "unitPriceMinor", {
      configurable: true,
      get() {
        getterCalls += 1;
        return 1250;
      }
    });
    const result = createProjectQuotePricingSnapshot(createInput({
      consumptionPriceTable: [price]
    }));
    assert.equal(getterCalls, 0);
    assert.equal(result.status, "blocked");
    assert.equal(result.quoteSummary?.status, "blocked");
    assert.equal(result.snapshot, null);
  } finally {
    if (original) Object.defineProperty(Object.prototype, "unitPriceMinor", original);
    else Reflect.deleteProperty(Object.prototype, "unitPriceMinor");
  }
});

test("quote source boundary enforces the shared nested-depth budget before pricing", () => {
  const productionReport = createReport();
  let nested = "bounded";
  for (let index = 0; index < 64; index += 1) nested = { child: nested };
  productionReport.metadata = nested;

  const result = createProjectQuotePricingSnapshot(createInput({ productionReport }));
  assert.equal(result.status, "blocked");
  assert.equal(result.quoteSummary, null);
  assert.equal(result.snapshot, null);
  assert.match(result.diagnostics[0], /derinliği sınırını/);
});


test("explicit material yield prices net-consumption quotes by gross area and is frozen in the pricing snapshot", () => {
  const yieldInputs = [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }];
  const productionReport = createReport();
  const legacy = createProjectQuotePricingSnapshot(createInput({
    productionReport,
    materialCostBasis: { basis: "net-consumption" }
  }));
  const yielded = createProjectQuotePricingSnapshot(createInput({
    productionReport,
    materialCostBasis: { basis: "net-consumption", materialYieldInputs: yieldInputs }
  }));
  assert.equal(legacy.status, "ready", legacy.diagnostics.join("; "));
  assert.equal(yielded.status, "ready", yielded.diagnostics.join("; "));
  assert.equal(legacy.snapshot?.materialCostBasis?.schemaVersion, 1);
  assert.equal(legacy.snapshot?.materialCostBasis?.materialYield, undefined);
  assert.equal(yielded.snapshot?.schemaVersion, 2);
  assert.equal(yielded.snapshot?.materialCostBasis?.schemaVersion, 3);
  const legacyPanelLine = legacy.snapshot.quoteSummary.costSummary.lines.find(line => line.category === "material" && line.unit === "m2");
  const yieldedPanelLine = yielded.snapshot.quoteSummary.costSummary.lines.find(line => line.category === "material" && line.unit === "m2");
  const yieldSnapshot = yielded.snapshot.materialCostBasis.materialYield;
  assert.ok(legacyPanelLine);
  assert.ok(yieldedPanelLine);
  assert.ok(yieldSnapshot);
  assert.equal(yieldSnapshot.schemaVersion, 2);
  assert.deepEqual(yieldSnapshot.inputs, yieldInputs);
  const currentConsumption = calculateProjectMaterialConsumptionSummary(productionReport.result);
  const reconciliation = reconcileProjectMaterialYieldSummaryWithConsumption(
    yieldSnapshot.summary,
    currentConsumption
  );
  assert.equal(reconciliation.status, "matched", reconciliation.diagnostics.join("; "));
  assert.equal(reconciliation.matchedGroupCount, currentConsumption.length);
  assert.equal(yieldSnapshot.summary.lines.length, currentConsumption.length);
  for (const line of yieldSnapshot.summary.lines) {
    const current = currentConsumption.find(group =>
      group.materialId === line.materialId && group.thicknessMm === line.thicknessMm
    );
    assert.ok(current, "yield snapshot group must exist in current material consumption");
    assert.deepEqual(line.partIds, current.partIds);
    assert.equal(line.netAreaM2, current.panelAreaM2);
    assert.equal(line.totalQuantity, current.totalQuantity);
  }
  assert.equal(yieldSnapshot.summary.totalNetAreaM2, legacyPanelLine.quantity);
  assert.equal(yieldSnapshot.summary.totalGrossAreaM2, yieldedPanelLine.quantity);
  assert.equal(Math.round(yieldSnapshot.summary.totalWasteAreaM2 * 1_000_000),
    Math.round((yieldedPanelLine.quantity - legacyPanelLine.quantity) * 1_000_000));
  assert.equal(yielded.snapshot.materialCostBasis.panelMaterialCostMinor, yieldedPanelLine.lineTotalMinor);
  assert.ok(yieldedPanelLine.quantity > legacyPanelLine.quantity);
  assert.ok(Object.isFrozen(yieldSnapshot));
  assert.ok(Object.isFrozen(yieldSnapshot.inputs));
  assert.ok(Object.isFrozen(yieldSnapshot.summary.lines));
});

test("missing explicit yield keeps an opt-in quote incomplete and stock-sheet purchase cannot double-count it", () => {
  const incomplete = createProjectQuotePricingSnapshot(createInput({
    materialCostBasis: { basis: "net-consumption", materialYieldInputs: [] }
  }));
  assert.equal(incomplete.status, "incomplete");
  assert.equal(incomplete.snapshot, null);
  assert.match(incomplete.diagnostics.join(" "), /verim yüzdesi/);
  const stockSheetPurchaseReport = createStockSheetPurchaseReport(createReport());
  const blocked = createProjectQuotePricingSnapshot(createInput({
    materialCostBasis: {
      basis: "stock-sheet-purchase",
      stockSheetPurchaseReport,
      materialYieldInputs: [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }]
    }
  }));
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.snapshot, null);
  assert.match(blocked.diagnostics.join(" "), /yalnızca net-consumption/);
});

test("DOM-393: iptal edilmiş ve fırlatan Proxy snapshot girdileri ham mesaj sızdırmadan atomik bloklanır", () => {
  const secret = "DOM393_GIZLI_PROXY_MESAJI";
  const throwingProxy = (target, trap) => new Proxy(target, {
    [trap]() {
      throw new Error(secret);
    }
  });
  const assertBlockedWithoutLeak = (result) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.snapshot, null);
    assert.equal(result.quoteSummary, null);
    assert.equal(result.diagnostics.length, 1);
    assert.equal(result.diagnostics.join("\n").includes(secret), false);
    assert.equal(result.diagnostics.join("\n").includes("IsArray"), false);
    assert.equal(result.diagnostics.join("\n").includes("revoked"), false);
  };

  const throwingEnvelope = throwingProxy(createInput(), "getPrototypeOf");
  const envelopeResult = createProjectQuotePricingSnapshot(throwingEnvelope);
  assertBlockedWithoutLeak(envelopeResult);
  assert.equal(envelopeResult.diagnostics[0], "Teklif fiyat snapshot girdisi güvenli biçimde incelenemedi.");

  assertBlockedWithoutLeak(createProjectQuotePricingSnapshot(createInput({
    materialCostBasis: throwingProxy({ basis: "net-consumption" }, "ownKeys")
  })));

  assertBlockedWithoutLeak(createProjectQuotePricingSnapshot(createInput({
    consumptionPriceTable: throwingProxy([], "getPrototypeOf")
  })));

  const revokedPrices = Proxy.revocable([], {});
  revokedPrices.revoke();
  assertBlockedWithoutLeak(createProjectQuotePricingSnapshot(createInput({
    consumptionPriceTable: revokedPrices.proxy
  })));

  const revokedEnvelope = Proxy.revocable(createInput(), {});
  revokedEnvelope.revoke();
  const revokedResult = createProjectQuotePricingSnapshot(revokedEnvelope.proxy);
  assertBlockedWithoutLeak(revokedResult);
  // DOM-448: opaque classification failures now surface the copy-boundary label
  // diagnostic instead of the dense non-record diagnostic (DOM-442..447 precedent).
  assert.equal(revokedResult.diagnostics[0], "Teklif fiyat snapshot girdisi güvenli biçimde incelenemedi.");

  const denseInput = createInput();
  const denseSnapshot = JSON.parse(JSON.stringify({
    consumptionPriceTable: denseInput.consumptionPriceTable,
    workItems: denseInput.workItems,
    tariffTable: denseInput.tariffTable,
    consumptionPriceList: denseInput.consumptionPriceList,
    laborOperationTariffList: denseInput.laborOperationTariffList
  }));
  const ready = createProjectQuotePricingSnapshot(denseInput);
  assert.equal(ready.status, "ready", ready.diagnostics.join("; "));
  assert.equal(ready.snapshot?.schemaVersion, 1);
  assert.equal(ready.snapshot?.quotedOn, "2026-11-30");
  assert.deepEqual(ready.snapshot?.consumptionPriceList, consumptionPriceList);
  assert.deepEqual(ready.snapshot?.laborOperationTariffList, laborOperationTariffList);
  assert.equal(ready.snapshot?.quoteSummary.lineSources.length, 2);
  assert.equal(
    ready.snapshot?.quoteSummary.costSummary?.grandTotalMinor,
    ready.quoteSummary?.costSummary?.grandTotalMinor
  );
  assert.deepEqual(ready.diagnostics, []);
  assert.deepEqual({
    consumptionPriceTable: denseInput.consumptionPriceTable,
    workItems: denseInput.workItems,
    tariffTable: denseInput.tariffTable,
    consumptionPriceList: denseInput.consumptionPriceList,
    laborOperationTariffList: denseInput.laborOperationTariffList
  }, denseSnapshot);
});

test("DOM-448 opaque snapshot classification/copy failures surface per-label diagnostics without leaking or running traps", () => {
  const secret = "DOM448-SECRET-TRAP-MESSAGE";
  const revokedOf = (target) => {
    const revoked = Proxy.revocable(target, {});
    revoked.revoke();
    return revoked.proxy;
  };
  const throwingProxy = (value) => new Proxy(value, {
    getPrototypeOf() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); },
    get() { throw new Error(secret); }
  });
  const assertBlockedWith = (result, diagnostic) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.snapshot, null);
    assert.equal(result.quoteSummary, null);
    assert.deepEqual(result.diagnostics, [diagnostic]);
    const joined = result.diagnostics.join("\n");
    assert.equal(joined.includes(secret), false);
    assert.equal(joined.includes("IsArray"), false);
    assert.equal(joined.includes("revoked"), false);
  };

  // copyOwnEnumerableDataRecord classification (root, nested basis, catalog
  // versions): revoked inputs previously collapsed to the dense non-record
  // diagnostic because the local isRecord swallowed the Array.isArray throw
  // (local repro on base 9a9ec7e).
  const rootLabel = "Teklif fiyat snapshot girdisi güvenli biçimde incelenemedi.";
  for (const target of [{}, []]) {
    assertBlockedWith(createProjectQuotePricingSnapshot(revokedOf(target)), rootLabel);
  }
  assertBlockedWith(createProjectQuotePricingSnapshot(throwingProxy(createInput())), rootLabel);

  const basisLabel = "Teklif malzeme maliyet temeli güvenli biçimde incelenemedi.";
  for (const target of [{}, []]) {
    assertBlockedWith(
      createProjectQuotePricingSnapshot(createInput({ materialCostBasis: revokedOf(target) })),
      basisLabel
    );
  }
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({
      materialCostBasis: throwingProxy({ basis: "net-consumption" })
    })),
    basisLabel
  );

  // Bounded quote-source copies: revoked/throwing inputs previously collapsed
  // to the whole-entry generic instead of their registered source label.
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({ productionReport: revokedOf({}) })),
    "Teklif üretim raporu güvenli biçimde incelenemedi."
  );
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({ consumptionPriceTable: revokedOf([]) })),
    "Teklif tüketim fiyat tablosu güvenli biçimde incelenemedi."
  );
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({ consumptionPriceTable: throwingProxy([]) })),
    "Teklif tüketim fiyat tablosu güvenli biçimde incelenemedi."
  );
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({ workItems: revokedOf([]) })),
    "Teklif işçilik/operasyon satırları güvenli biçimde incelenemedi."
  );
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({ tariffTable: revokedOf([]) })),
    "Teklif tarife tablosu güvenli biçimde incelenemedi."
  );
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({
      materialCostBasis: { basis: "net-consumption", materialYieldInputs: revokedOf([]) }
    })),
    "Teklif malzeme verim girdileri güvenli biçimde incelenemedi."
  );
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({
      materialCostBasis: { basis: "stock-sheet-purchase", stockSheetPurchaseReport: revokedOf({}) }
    })),
    "Levha satın alma raporu güvenli biçimde incelenemedi."
  );

  // Catalog-version copies run at snapshot acceptance, after a ready quote.
  for (const target of [{}, []]) {
    assertBlockedWith(
      createProjectQuotePricingSnapshot(createInput({ consumptionPriceList: revokedOf(target) })),
      "Fiyat listesi güvenli biçimde incelenemedi."
    );
  }
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({ laborOperationTariffList: revokedOf({}) })),
    "Tarife listesi güvenli biçimde incelenemedi."
  );

  // Dense malformed inputs keep their specific diagnostics.
  for (const dense of ["x", [], null]) {
    assertBlockedWith(
      createProjectQuotePricingSnapshot(dense),
      "Teklif fiyat snapshot girdisi geçerli bir nesne olmalıdır."
    );
  }
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({ materialCostBasis: [] })),
    "Teklif malzeme maliyet temeli geçerli bir nesne olmalıdır."
  );
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({ consumptionPriceList: [] })),
    "Fiyat listesi katalog sürümü nesnesi olmalıdır."
  );
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({ laborOperationTariffList: "x" })),
    "Tarife listesi katalog sürümü nesnesi olmalıdır."
  );
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({ consumptionPriceTable: new Array(1) })),
    "Teklif tüketim fiyat tablosu dizileri yoğun ve ek özelliksiz olmalıdır."
  );

  let getterRuns = 0;
  const accessorInput = createInput();
  Object.defineProperty(accessorInput, "quotedOn", {
    enumerable: true,
    get() { getterRuns += 1; return "2026-11-30"; }
  });
  assertBlockedWith(
    createProjectQuotePricingSnapshot(accessorInput),
    "Teklif fiyat snapshot girdisi own enumerable data property içermelidir."
  );
  assert.equal(getterRuns, 0);

  let catalogGetterRuns = 0;
  const accessorCatalog = { ...consumptionPriceList };
  Object.defineProperty(accessorCatalog, "catalogId", {
    enumerable: true,
    get() { catalogGetterRuns += 1; return consumptionPriceList.catalogId; }
  });
  assertBlockedWith(
    createProjectQuotePricingSnapshot(createInput({ consumptionPriceList: accessorCatalog })),
    "Fiyat listesi own enumerable data property içermelidir."
  );
  assert.equal(catalogGetterRuns, 0);

  // Get-trap-only Proxies serialize through the descriptor copies with zero
  // get-trap executions, at both the root and catalog-version boundaries.
  let getRuns = 0;
  const getTrapInput = new Proxy(createInput(), {
    get(target, key, receiver) {
      getRuns += 1;
      return Reflect.get(target, key, receiver);
    }
  });
  const ready = createProjectQuotePricingSnapshot(getTrapInput);
  assert.equal(ready.status, "ready", ready.diagnostics.join("; "));
  assert.equal(getRuns, 0);

  let catalogGetRuns = 0;
  const getTrapCatalog = new Proxy({ ...consumptionPriceList }, {
    get(target, key, receiver) {
      catalogGetRuns += 1;
      return Reflect.get(target, key, receiver);
    }
  });
  const catalogReady = createProjectQuotePricingSnapshot(createInput({ consumptionPriceList: getTrapCatalog }));
  assert.equal(catalogReady.status, "ready", catalogReady.diagnostics.join("; "));
  assert.equal(catalogGetRuns, 0);

  // Dense valid input remains ready and the source input is unmutated.
  const denseInput = createInput();
  const denseBefore = JSON.stringify(denseInput);
  const denseResult = createProjectQuotePricingSnapshot(denseInput);
  assert.equal(denseResult.status, "ready", denseResult.diagnostics.join("; "));
  assert.equal(JSON.stringify(denseInput), denseBefore);
});
