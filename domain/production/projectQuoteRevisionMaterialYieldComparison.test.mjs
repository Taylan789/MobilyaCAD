import assert from "node:assert/strict";
import test from "node:test";

import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { calculateCabinetProjectProductionWithDiagnostics } from "./projectProduction.ts";
import { createProjectQuotePricingSnapshot } from "./projectQuotePricingSnapshot.ts";
import {
  appendProjectQuoteRevision,
  compareProjectQuoteRevisions
} from "./projectQuoteRevision.ts";
import {
  parseProjectQuoteRevisionComparisonFile,
  serializeProjectQuoteRevisionComparisonFile
} from "./projectQuoteRevisionComparisonFile.ts";

const noBanding = { top: false, bottom: false, left: false, right: false };
const edgeBandingByGroup = Object.fromEntries(
  BODY_PANEL_GROUPS.map(group => [group, { ...noBanding }])
);

function createProductionReport(groups) {
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: groups.map(group => ({
      schemaVersion: 1,
      furniture: {
        id: group.furnitureId,
        widthMm: 800,
        heightMm: 720,
        depthMm: 560,
        material: group.material,
        materialId: group.materialId,
        family: "cabinet"
      },
      profile: {
        panelThicknessMm: group.thicknessMm,
        carcassStyle: "between-sides",
        backPanel: { enabled: false },
        shelfCount: 0,
        doors: { enabled: false, count: 0 },
        edgeBandingByGroup
      },
      materials: [{
        id: group.materialId,
        name: group.material,
        category: "panel",
        thicknessesMm: [group.thicknessMm],
        unit: "mm"
      }]
    }))
  });
  assert.equal(report.status, "ready", report.projectErrors.join("; "));
  return report;
}

function createQuoteSnapshot(groups, materialCostBasis) {
  const materialPrices = groups
    .map(group => ({ materialId: group.materialId, thicknessMm: group.thicknessMm }))
    .filter((price, index, all) => all.findIndex(candidate =>
      candidate.materialId === price.materialId && candidate.thicknessMm === price.thicknessMm
    ) === index)
    .sort((left, right) => {
      if (left.materialId !== right.materialId) return left.materialId < right.materialId ? -1 : 1;
      return left.thicknessMm - right.thicknessMm;
    });
  const result = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport: createProductionReport(groups),
    consumptionPriceTable: materialPrices.map((material, index) => ({
      resourceType: "material",
      resourceId: material.materialId,
      thicknessMm: material.thicknessMm,
      unit: "m2",
      unitPriceMinor: 1200 + index * 100,
      currencyCode: "TRY",
      sourceReference: "operator:dom-282:" + material.materialId + ":" + material.thicknessMm
    })),
    workItems: [],
    tariffTable: [],
    consumptionPriceList: {
      catalogId: "dom-282-materials",
      version: "2026-11",
      effectiveFrom: "2026-11-01"
    },
    laborOperationTariffList: null,
    ...(materialCostBasis === undefined ? {} : { materialCostBasis })
  });
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.snapshot);
  return result.snapshot;
}

function createYieldQuoteSnapshot(groups, yieldInputs) {
  const snapshot = createQuoteSnapshot(groups, {
    basis: "net-consumption",
    materialYieldInputs: yieldInputs
  });
  assert.equal(snapshot.materialCostBasis?.schemaVersion, 3);
  return snapshot;
}

function createLegacyNetConsumptionQuoteSnapshot(groups) {
  const snapshot = createQuoteSnapshot(groups, { basis: "net-consumption" });
  assert.equal(snapshot.materialCostBasis?.schemaVersion, 1);
  return snapshot;
}

function createLegacyLineOnlyQuoteSnapshot(groups) {
  const snapshot = createQuoteSnapshot(groups);
  assert.equal(snapshot.schemaVersion, 1);
  assert.equal(snapshot.materialCostBasis, undefined);
  return snapshot;
}

function createStockSheetV2Snapshot() {
  const emptyProductionReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: []
  });
  const base = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport: emptyProductionReport,
    consumptionPriceTable: [],
    workItems: [],
    tariffTable: [],
    consumptionPriceList: null,
    laborOperationTariffList: null,
    quoteAdjustments: [{
      id: "dom-283-stock-sheet-adjustment",
      category: "waste",
      description: "DOM-283 stock-sheet comparison fixture",
      quantity: 1,
      unit: "adet",
      unitPriceMinor: 1000,
      currencyCode: "TRY",
      sourceReference: "operator:dom-283-stock-sheet"
    }]
  });
  assert.equal(base.status, "ready", base.diagnostics.join("; "));
  assert.ok(base.snapshot);

  const snapshot = structuredClone(base.snapshot);
  const baseCost = snapshot.quoteSummary.costSummary;
  assert.ok(baseCost);
  const sheetCount = 2;
  const pricePerSheetMinor = 6200;
  const stockSheetCostMinor = sheetCount * pricePerSheetMinor;
  const edgeBandingCostMinor = baseCost.categoryTotalsMinor.material;
  const materialCategoryTotalMinor = edgeBandingCostMinor + stockSheetCostMinor;

  snapshot.schemaVersion = 2;
  snapshot.materialCostBasis = {
    schemaVersion: 2,
    basis: "stock-sheet-purchase",
    currencyCode: "TRY",
    panelMaterialCostMinor: stockSheetCostMinor,
    edgeBandingCostMinor,
    materialCategoryTotalMinor,
    categoryTotalsMinor: {
      ...baseCost.categoryTotalsMinor,
      material: materialCategoryTotalMinor
    },
    grandTotalMinor: baseCost.grandTotalMinor + stockSheetCostMinor,
    materialSourceCount: 1,
    sourcePartIds: [],
    stockSheetGroups: [{
      groupId: JSON.stringify(["mdf-18", 180]),
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: [],
      sheetCount,
      pricePerSheetMinor,
      stockSheetCostMinor,
      currencyCode: "TRY",
      sourceReference: "operator:dom-283-stock-sheet"
    }]
  };
  return snapshot;
}

function groupKeys(snapshot) {
  return snapshot.inputs.map(input => input.materialId + "@" + input.thicknessMm);
}

test("DOM-282: yield quote comparisons use stable material/thickness order and preserve added/removed endpoint groups", () => {
  const fromGroups = [
    { furnitureId: "dom-282-from-z18", materialId: "z-mdf", material: "A MDF", thicknessMm: 18 },
    { furnitureId: "dom-282-from-a8", materialId: "a-mdf", material: "Z MDF", thicknessMm: 8 },
    { furnitureId: "dom-282-from-z8", materialId: "z-mdf", material: "A MDF", thicknessMm: 8 }
  ];
  const toGroups = [
    { furnitureId: "dom-282-to-z18", materialId: "z-mdf", material: "A MDF", thicknessMm: 18 },
    { furnitureId: "dom-282-to-a8", materialId: "a-mdf", material: "Z MDF", thicknessMm: 8 },
    { furnitureId: "dom-282-to-birch15", materialId: "birch", material: "Birch Panel", thicknessMm: 15 }
  ];
  const fromSnapshot = createYieldQuoteSnapshot(fromGroups, [
    { materialId: "z-mdf", thicknessMm: 18, yieldPercent: 75 },
    { materialId: "z-mdf", thicknessMm: 8, yieldPercent: 70 },
    { materialId: "a-mdf", thicknessMm: 8, yieldPercent: 80 }
  ]);
  const toSnapshot = createYieldQuoteSnapshot(toGroups, [
    { materialId: "birch", thicknessMm: 15, yieldPercent: 65 },
    { materialId: "z-mdf", thicknessMm: 18, yieldPercent: 72 },
    { materialId: "a-mdf", thicknessMm: 8, yieldPercent: 82 }
  ]);

  const fromYield = fromSnapshot.materialCostBasis?.materialYield;
  const toYield = toSnapshot.materialCostBasis?.materialYield;
  assert.ok(fromYield);
  assert.ok(toYield);
  assert.deepEqual(groupKeys(fromYield), ["a-mdf@8", "z-mdf@8", "z-mdf@18"]);
  assert.deepEqual(groupKeys(toYield), ["a-mdf@8", "birch@15", "z-mdf@18"]);
  assert.deepEqual(
    fromYield.summary.lines.map(line => line.materialId + "@" + line.thicknessMm),
    groupKeys(fromYield)
  );
  assert.deepEqual(
    toYield.summary.lines.map(line => line.materialId + "@" + line.thicknessMm),
    groupKeys(toYield)
  );
  assert.deepEqual(fromYield.inputs.map(input => input.yieldPercent), [80, 70, 75]);
  assert.deepEqual(toYield.inputs.map(input => input.yieldPercent), [82, 65, 72]);

  const first = appendProjectQuoteRevision({
    schemaVersion: 1,
    projectId: "dom-282-project",
    revisions: []
  }, {
    revisionId: "dom-282-r1",
    createdAt: "2026-11-30T20:00:00Z",
    pricingSnapshot: fromSnapshot
  });
  assert.equal(first.status, "ready", first.diagnostics.join("; "));
  assert.ok(first.history);
  const second = appendProjectQuoteRevision(first.history, {
    revisionId: "dom-282-r2",
    createdAt: "2026-11-30T21:00:00Z",
    pricingSnapshot: toSnapshot
  });
  assert.equal(second.status, "ready", second.diagnostics.join("; "));
  assert.ok(second.history);

  const comparisonResult = compareProjectQuoteRevisions(second.history, "dom-282-r1", "dom-282-r2");
  assert.equal(comparisonResult.status, "ready", comparisonResult.diagnostics.join("; "));
  assert.ok(comparisonResult.comparison?.materialYieldComparison);
  const comparison = comparisonResult.comparison;
  const from = comparison.materialYieldComparison.from?.materialYield;
  const to = comparison.materialYieldComparison.to?.materialYield;
  assert.ok(from);
  assert.ok(to);
  assert.deepEqual(groupKeys(from), ["a-mdf@8", "z-mdf@8", "z-mdf@18"]);
  assert.deepEqual(groupKeys(to), ["a-mdf@8", "birch@15", "z-mdf@18"]);

  const fromSet = new Set(groupKeys(from));
  const toSet = new Set(groupKeys(to));
  assert.deepEqual([...fromSet].filter(key => !toSet.has(key)), ["z-mdf@8"]);
  assert.deepEqual([...toSet].filter(key => !fromSet.has(key)), ["birch@15"]);
  assert.deepEqual(from.inputs.map(input => input.yieldPercent), [80, 70, 75]);
  assert.deepEqual(to.inputs.map(input => input.yieldPercent), [82, 65, 72]);

  const serialized = serializeProjectQuoteRevisionComparisonFile(comparisonResult);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.json);
  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.deepEqual(parsed.comparison, comparison);

  const tamperedHistory = structuredClone(second.history);
  tamperedHistory.revisions[1].pricingSnapshot.materialCostBasis.materialYield.inputs.reverse();
  const blockedHistory = compareProjectQuoteRevisions(tamperedHistory, "dom-282-r1", "dom-282-r2");
  assert.equal(blockedHistory.status, "blocked");
  assert.equal(blockedHistory.comparison, null);

  const tamperedFile = JSON.parse(serialized.json);
  tamperedFile.comparison.materialYieldComparison.from.materialYield.inputs.reverse();
  const blockedFile = parseProjectQuoteRevisionComparisonFile(JSON.stringify(tamperedFile));
  assert.equal(blockedFile.status, "blocked");
  assert.equal(blockedFile.comparison, null);
});

test("DOM-283: quote comparisons preserve Part provenance across material-group reassignment and legacy v1/v2 endpoints", () => {
  const sharedFurnitureId = "dom-283-reassigned-cabinet";
  const beforeGroup = {
    furnitureId: sharedFurnitureId,
    materialId: "mdf-18",
    material: "MDF Lam 18",
    thicknessMm: 18
  };
  const afterGroup = {
    furnitureId: sharedFurnitureId,
    materialId: "birch-15",
    material: "Birch Panel",
    thicknessMm: 15
  };
  const beforeSnapshot = createYieldQuoteSnapshot([beforeGroup], [
    { materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }
  ]);
  const afterSnapshot = createYieldQuoteSnapshot([afterGroup], [
    { materialId: "birch-15", thicknessMm: 15, yieldPercent: 72 }
  ]);
  const beforeYield = beforeSnapshot.materialCostBasis?.materialYield;
  const afterYield = afterSnapshot.materialCostBasis?.materialYield;
  assert.ok(beforeYield);
  assert.ok(afterYield);

  const beforeLine = beforeYield.summary.lines[0];
  const afterLine = afterYield.summary.lines[0];
  assert.deepEqual(groupKeys(beforeYield), ["mdf-18@18"]);
  assert.deepEqual(groupKeys(afterYield), ["birch-15@15"]);
  assert.equal(beforeLine.materialId, "mdf-18");
  assert.equal(beforeLine.thicknessMm, 18);
  assert.equal(afterLine.materialId, "birch-15");
  assert.equal(afterLine.thicknessMm, 15);
  assert.ok(beforeLine.partIds.length > 0);
  // The stable Part IDs remain on both endpoints; only their material/thickness group changes.
  assert.deepEqual(afterLine.partIds, beforeLine.partIds);

  const reassignmentProjectId = "dom-283-reassignment-project";
  const first = appendProjectQuoteRevision({
    schemaVersion: 1,
    projectId: reassignmentProjectId,
    revisions: []
  }, {
    revisionId: "dom-283-reassignment-r1",
    createdAt: "2026-11-30T10:00:00Z",
    pricingSnapshot: beforeSnapshot
  });
  assert.equal(first.status, "ready", first.diagnostics.join("; "));
  assert.ok(first.history);
  const second = appendProjectQuoteRevision(first.history, {
    revisionId: "dom-283-reassignment-r2",
    createdAt: "2026-11-30T11:00:00Z",
    pricingSnapshot: afterSnapshot
  });
  assert.equal(second.status, "ready", second.diagnostics.join("; "));
  assert.ok(second.history);

  const reassignmentResult = compareProjectQuoteRevisions(
    second.history,
    "dom-283-reassignment-r1",
    "dom-283-reassignment-r2"
  );
  assert.equal(reassignmentResult.status, "ready", reassignmentResult.diagnostics.join("; "));
  assert.ok(reassignmentResult.comparison?.materialYieldComparison);
  const reassignment = reassignmentResult.comparison.materialYieldComparison;
  assert.equal(reassignment.from?.materialCostBasisSchemaVersion, 3);
  assert.equal(reassignment.to?.materialCostBasisSchemaVersion, 3);
  assert.deepEqual(reassignment.from?.materialYield, beforeYield);
  assert.deepEqual(reassignment.to?.materialYield, afterYield);
  assert.deepEqual(
    reassignment.from?.materialYield?.summary.lines[0].partIds,
    reassignment.to?.materialYield?.summary.lines[0].partIds
  );

  const append = (history, revisionId, createdAt, pricingSnapshot) => {
    const result = appendProjectQuoteRevision(history, { revisionId, createdAt, pricingSnapshot });
    assert.equal(result.status, "ready", result.diagnostics.join("; "));
    assert.ok(result.history);
    return result.history;
  };
  const legacyProjectId = "dom-283-legacy-endpoints";
  const legacyGroup = {
    furnitureId: "dom-283-legacy-cabinet",
    materialId: "mdf-18",
    material: "MDF Lam 18",
    thicknessMm: 18
  };
  const lineOnlyV1 = createLegacyLineOnlyQuoteSnapshot([legacyGroup]);
  const netConsumptionV1 = createLegacyNetConsumptionQuoteSnapshot([legacyGroup]);
  const stockSheetV2 = createStockSheetV2Snapshot();
  const yieldV3 = createYieldQuoteSnapshot([legacyGroup], [
    { materialId: "mdf-18", thicknessMm: 18, yieldPercent: 75 }
  ]);

  let legacyHistory = append({
    schemaVersion: 1,
    projectId: legacyProjectId,
    revisions: []
  }, "dom-283-legacy-r1", "2026-11-30T12:00:00Z", lineOnlyV1);
  const markerFreeLegacyRevision = { ...legacyHistory.revisions[0] };
  delete markerFreeLegacyRevision.sourceIntegrityVersion;
  legacyHistory = {
    schemaVersion: 1,
    projectId: legacyProjectId,
    revisions: [markerFreeLegacyRevision]
  };
  legacyHistory = append(legacyHistory, "dom-283-legacy-r2", "2026-11-30T13:00:00Z", netConsumptionV1);
  legacyHistory = append(legacyHistory, "dom-283-legacy-r3", "2026-11-30T14:00:00Z", stockSheetV2);
  legacyHistory = append(legacyHistory, "dom-283-legacy-r4", "2026-11-30T15:00:00Z", yieldV3);

  assert.deepEqual(
    legacyHistory.revisions.map(revision => revision.pricingSnapshot.materialCostBasis?.schemaVersion),
    [undefined, 1, 2, 3]
  );
  assert.equal(legacyHistory.revisions[0].sourceIntegrityVersion, undefined);
  assert.deepEqual(
    legacyHistory.revisions.slice(1).map(revision => revision.sourceIntegrityVersion),
    [1, 1, 1]
  );

  const noBasisComparison = compareProjectQuoteRevisions(
    legacyHistory,
    "dom-283-legacy-r1",
    "dom-283-legacy-r4"
  );
  assert.equal(noBasisComparison.status, "ready", noBasisComparison.diagnostics.join("; "));
  assert.ok(noBasisComparison.comparison?.materialYieldComparison);
  assert.equal(noBasisComparison.comparison.materialYieldComparison.from, null);
  assert.equal(noBasisComparison.comparison.materialYieldComparison.to?.materialCostBasisSchemaVersion, 3);

  const netV1Comparison = compareProjectQuoteRevisions(
    legacyHistory,
    "dom-283-legacy-r2",
    "dom-283-legacy-r4"
  );
  assert.equal(netV1Comparison.status, "ready", netV1Comparison.diagnostics.join("; "));
  assert.deepEqual(netV1Comparison.comparison?.materialYieldComparison?.from, {
    basis: "net-consumption",
    materialCostBasisSchemaVersion: 1,
    materialYield: null
  });

  const stockSheetV2Comparison = compareProjectQuoteRevisions(
    legacyHistory,
    "dom-283-legacy-r3",
    "dom-283-legacy-r4"
  );
  assert.equal(stockSheetV2Comparison.status, "ready", stockSheetV2Comparison.diagnostics.join("; "));
  assert.deepEqual(stockSheetV2Comparison.comparison?.materialYieldComparison?.from, {
    basis: "stock-sheet-purchase",
    materialCostBasisSchemaVersion: 2,
    materialYield: null
  });
  assert.ok(stockSheetV2Comparison.comparison?.stockSheetGroupComparison);
  assert.equal(stockSheetV2Comparison.comparison.stockSheetGroupComparison.groupCounts.removedGroupCount, 1);
  assert.deepEqual(
    stockSheetV2Comparison.comparison.stockSheetGroupComparison.stockSheetManifestComparison.to,
    {
      basis: "net-consumption",
      materialCostBasisSchemaVersion: 3,
      manifestVersion: null,
      partCount: null
    }
  );

  const roundTripComparison = result => {
    const serialized = serializeProjectQuoteRevisionComparisonFile(result);
    assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
    assert.ok(serialized.json);
    const envelope = JSON.parse(serialized.json);
    assert.equal(envelope.schemaVersion, 5);
    const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
    assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
    assert.deepEqual(parsed.comparison, result.comparison);
    return parsed.comparison;
  };
  assert.deepEqual(roundTripComparison(reassignmentResult).materialYieldComparison, reassignment);
  assert.equal(roundTripComparison(noBasisComparison).materialYieldComparison.from, null);
  assert.deepEqual(
    roundTripComparison(netV1Comparison).materialYieldComparison.from,
    netV1Comparison.comparison.materialYieldComparison.from
  );
  assert.deepEqual(
    roundTripComparison(stockSheetV2Comparison).materialYieldComparison.from,
    stockSheetV2Comparison.comparison.materialYieldComparison.from
  );
});
