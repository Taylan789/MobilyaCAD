import assert from "node:assert/strict";
import test from "node:test";

import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { calculateCabinetProjectProductionWithDiagnostics } from "./projectProduction.ts";
import { createProjectQuotePricingSnapshot } from "./projectQuotePricingSnapshot.ts";
import {
  appendProjectQuoteRevision,
  calculateProjectQuoteRevisionSourceIntegrityAudit,
  calculateProjectQuoteRevisionSourceMapAudit,
  compareProjectQuoteRevisions,
  compareProjectQuoteRevisionSourceMaps
} from "./projectQuoteRevision.ts";
import {
  parseProjectQuoteRevisionComparisonFile,
  PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES,
  PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE,
  serializeProjectQuoteRevisionComparisonFile
} from "./projectQuoteRevisionComparisonFile.ts";
import {
  parseProjectQuoteRevisionHistoryFile,
  serializeProjectQuoteRevisionHistoryFile
} from "./projectQuoteRevisionFile.ts";
import {
  appendProjectQuoteRevisionToProjectFile,
  importProjectQuoteRevisionHistoryFileIntoProject,
  readProjectQuoteRevisionHistoryFromProjectFile
} from "./projectQuoteRevisionProjectFile.ts";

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

function createQuoteSnapshot(groups, materialCostBasis, sourceTask = "dom-282") {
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
      sourceReference: "operator:" + sourceTask + ":" + material.materialId + ":" + material.thicknessMm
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

function createYieldQuoteSnapshot(groups, yieldInputs, sourceTask = "dom-282") {
  const snapshot = createQuoteSnapshot(groups, {
    basis: "net-consumption",
    materialYieldInputs: yieldInputs
  }, sourceTask);
  assert.equal(snapshot.materialCostBasis?.schemaVersion, 3);
  return snapshot;
}

function createLegacyYieldQuoteSnapshot(groups, yieldInputs, sourceTask = "dom-320") {
  const snapshot = structuredClone(createYieldQuoteSnapshot(groups, yieldInputs, sourceTask));
  const materialYield = snapshot.materialCostBasis.materialYield;
  materialYield.schemaVersion = 1;
  for (const line of materialYield.summary.lines) delete line.totalQuantity;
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
  assert.deepEqual(
    comparison.materialYieldComparison.groupChanges.map(change => [change.type, change.groupId]),
    [
      ["changed", "a-mdf@8"],
      ["added", "birch@15"],
      ["removed", "z-mdf@8"],
      ["changed", "z-mdf@18"]
    ]
  );
  assert.ok(comparison.materialYieldComparison.groupChanges[0].changedFields.includes("yieldPercent"));
  assert.equal(typeof comparison.materialYieldComparison.groupChanges[0].totalQuantityDelta, "number");
  assert.deepEqual(comparison.materialYieldComparison.groupChanges[1].changedFields, []);
  assert.equal(comparison.materialYieldComparison.groupChanges[1].totalQuantityDelta, null);
  assert.deepEqual(comparison.materialYieldComparison.groupChanges[2].changedFields, []);
  assert.equal(comparison.materialYieldComparison.groupChanges[2].totalQuantityDelta, null);

  const serialized = serializeProjectQuoteRevisionComparisonFile(comparisonResult);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.json);
  assert.equal(JSON.parse(serialized.json).schemaVersion, 6);
  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.deepEqual(parsed.comparison, comparison);

  const tamperedHistory = structuredClone(second.history);
  tamperedHistory.revisions[1].pricingSnapshot.materialCostBasis.materialYield.inputs.reverse();
  const blockedHistory = compareProjectQuoteRevisions(tamperedHistory, "dom-282-r1", "dom-282-r2");
  assert.equal(blockedHistory.status, "blocked");
  assert.equal(blockedHistory.comparison, null);

  const tamperedGroupChanges = JSON.parse(serialized.json);
  tamperedGroupChanges.comparison.materialYieldComparison.groupChanges[0].totalQuantityDelta += 1;
  const blockedGroupChanges = parseProjectQuoteRevisionComparisonFile(JSON.stringify(tamperedGroupChanges));
  assert.equal(blockedGroupChanges.status, "blocked");
  assert.equal(blockedGroupChanges.comparison, null);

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
    assert.equal(envelope.schemaVersion, 6);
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


test("DOM-284: project JSON v2 restore preserves reassigned Part provenance across non-adjacent quote comparisons and JSON v6", () => {
  const sharedFurnitureId = "dom-284-reassigned-cabinet";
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
  const legacyMiddleSnapshot = createLegacyLineOnlyQuoteSnapshot([beforeGroup]);
  const afterSnapshot = createYieldQuoteSnapshot([afterGroup], [
    { materialId: "birch-15", thicknessMm: 15, yieldPercent: 72 }
  ]);
  const beforeYield = beforeSnapshot.materialCostBasis?.materialYield;
  const afterYield = afterSnapshot.materialCostBasis?.materialYield;
  assert.ok(beforeYield);
  assert.ok(afterYield);
  assert.deepEqual(afterYield.summary.lines[0].partIds, beforeYield.summary.lines[0].partIds);

  const projectId = "dom-284-project-v2";
  const first = appendProjectQuoteRevision({
    schemaVersion: 1,
    projectId,
    revisions: []
  }, {
    revisionId: "dom-284-r1",
    createdAt: "2026-11-30T10:00:00Z",
    pricingSnapshot: beforeSnapshot
  });
  assert.equal(first.status, "ready", first.diagnostics.join("; "));
  assert.ok(first.history);

  const second = appendProjectQuoteRevision(first.history, {
    revisionId: "dom-284-r2",
    createdAt: "2026-11-30T11:00:00Z",
    pricingSnapshot: legacyMiddleSnapshot
  });
  assert.equal(second.status, "ready", second.diagnostics.join("; "));
  assert.ok(second.history);

  // Preserve a genuinely marker-free legacy middle revision before appending a later strict revision.
  const markerFreeMiddle = { ...second.history.revisions[1] };
  delete markerFreeMiddle.sourceIntegrityVersion;
  const historyWithLegacyMiddle = {
    ...second.history,
    revisions: [second.history.revisions[0], markerFreeMiddle]
  };
  const third = appendProjectQuoteRevision(historyWithLegacyMiddle, {
    revisionId: "dom-284-r3",
    createdAt: "2026-11-30T12:00:00Z",
    pricingSnapshot: afterSnapshot
  });
  assert.equal(third.status, "ready", third.diagnostics.join("; "));
  assert.ok(third.history);
  assert.deepEqual(
    third.history.revisions.map(revision => revision.pricingSnapshot.materialCostBasis?.schemaVersion),
    [3, undefined, 3]
  );
  assert.deepEqual(
    third.history.revisions.map(revision => revision.sourceIntegrityVersion),
    [1, undefined, 1]
  );

  const historyFile = serializeProjectQuoteRevisionHistoryFile(third.history);
  assert.equal(historyFile.status, "ready", historyFile.diagnostics.join("; "));
  assert.ok(historyFile.json);
  const emptyProjectV2 = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: [
      { id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" },
      { id: "birch-15", name: "Birch Panel", category: "panel", thicknessesMm: [15], unit: "mm" }
    ]
  };
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(emptyProjectV2, historyFile.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);

  const savedProjectJson = JSON.stringify(imported.project);
  const reopenedProject = JSON.parse(savedProjectJson);
  assert.equal(reopenedProject.formatVersion, 2);
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(reopenedProject);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.deepEqual(restored.history, third.history);
  assert.deepEqual(
    restored.history.revisions.map(revision => revision.sourceIntegrityVersion),
    [1, undefined, 1]
  );
  assert.equal(restored.history.revisions[1].sourceIntegrityVersion, undefined);

  const reexportedHistory = serializeProjectQuoteRevisionHistoryFile(restored.history);
  assert.equal(reexportedHistory.status, "ready", reexportedHistory.diagnostics.join("; "));
  assert.equal(reexportedHistory.json, historyFile.json);

  const sourceMapAudit = calculateProjectQuoteRevisionSourceMapAudit(restored.history);
  assert.equal(sourceMapAudit.status, "ready", sourceMapAudit.diagnostics.join("; "));
  assert.ok(sourceMapAudit.audit);
  assert.equal(sourceMapAudit.audit.revisionCount, 3);
  assert.deepEqual(
    sourceMapAudit.audit.revisions.map(revision => [
      revision.revisionId,
      revision.materialCostBasisSchemaVersion,
      revision.sourceIntegrityVersion
    ]),
    [
      ["dom-284-r1", 3, 1],
      ["dom-284-r2", null, null],
      ["dom-284-r3", 3, 1]
    ]
  );

  const sourceIntegrityAudit = calculateProjectQuoteRevisionSourceIntegrityAudit(restored.history);
  assert.equal(sourceIntegrityAudit.status, "ready", sourceIntegrityAudit.diagnostics.join("; "));
  assert.ok(sourceIntegrityAudit.audit);
  assert.equal(sourceIntegrityAudit.audit.revisionCount, 3);
  assert.equal(sourceIntegrityAudit.audit.legacyRevisionCount, 1);
  assert.equal(sourceIntegrityAudit.audit.strictRevisionCount, 2);
  assert.deepEqual(
    sourceIntegrityAudit.audit.revisions.map(revision => [
      revision.revisionId,
      revision.sourceIntegrityVersion,
      revision.materialCostBasisSchemaVersion
    ]),
    [
      ["dom-284-r1", 1, 3],
      ["dom-284-r2", null, null],
      ["dom-284-r3", 1, 3]
    ]
  );

  // The middle legacy revision is deliberately skipped: only selected endpoints determine the comparison.
  const comparisonResult = compareProjectQuoteRevisions(
    restored.history,
    "dom-284-r1",
    "dom-284-r3"
  );
  assert.equal(comparisonResult.status, "ready", comparisonResult.diagnostics.join("; "));
  assert.ok(comparisonResult.comparison?.materialYieldComparison);
  const comparison = comparisonResult.comparison;
  assert.equal(comparison.fromRevisionId, "dom-284-r1");
  assert.equal(comparison.fromRevisionNumber, 1);
  assert.equal(comparison.toRevisionId, "dom-284-r3");
  assert.equal(comparison.toRevisionNumber, 3);
  assert.equal(comparison.stockSheetGroupComparison, undefined);
  assert.deepEqual(comparison.materialYieldComparison.from?.materialYield, beforeYield);
  assert.deepEqual(comparison.materialYieldComparison.to?.materialYield, afterYield);
  assert.deepEqual(
    comparison.materialYieldComparison.from?.materialYield?.summary.lines[0].partIds,
    comparison.materialYieldComparison.to?.materialYield?.summary.lines[0].partIds
  );
  assert.deepEqual(groupKeys(comparison.materialYieldComparison.from.materialYield), ["mdf-18@18"]);
  assert.deepEqual(groupKeys(comparison.materialYieldComparison.to.materialYield), ["birch-15@15"]);
  assert.equal(
    comparison.grandTotalDeltaMinor,
    comparison.toGrandTotalMinor - comparison.fromGrandTotalMinor
  );

  const sourceMapComparison = compareProjectQuoteRevisionSourceMaps(
    restored.history,
    "dom-284-r1",
    "dom-284-r3"
  );
  assert.equal(sourceMapComparison.status, "ready", sourceMapComparison.diagnostics.join("; "));
  assert.ok(sourceMapComparison.comparison);
  assert.equal(sourceMapComparison.comparison.fromRevisionNumber, 1);
  assert.equal(sourceMapComparison.comparison.toRevisionNumber, 3);
  assert.equal(sourceMapComparison.comparison.fromSourceIntegrityVersion, 1);
  assert.equal(sourceMapComparison.comparison.toSourceIntegrityVersion, 1);
  assert.equal(
    sourceMapComparison.comparison.fromLineCount,
    sourceMapAudit.audit.revisions[0].lines.length
  );
  assert.equal(
    sourceMapComparison.comparison.toLineCount,
    sourceMapAudit.audit.revisions[2].lines.length
  );

  const serialized = serializeProjectQuoteRevisionComparisonFile(comparisonResult);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.json);
  const envelope = JSON.parse(serialized.json);
  assert.equal(envelope.schemaVersion, 6);
  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.equal(parsed.file?.schemaVersion, 6);
  assert.deepEqual(parsed.comparison, comparison);
  assert.deepEqual(parsed.comparison?.materialYieldComparison?.from?.materialYield, beforeYield);
  assert.deepEqual(parsed.comparison?.materialYieldComparison?.to?.materialYield, afterYield);
});


test("DOM-285: project JSON v2 restore preserves multi-material yield group transitions across non-adjacent revisions", () => {
  const movedBefore = {
    furnitureId: "dom-285-moved-cabinet",
    materialId: "mdf",
    material: "MDF Lam",
    thicknessMm: 18
  };
  const stableMdf8 = {
    furnitureId: "dom-285-stable-mdf8",
    materialId: "mdf",
    material: "MDF Lam",
    thicknessMm: 8
  };
  const stableBirch = {
    furnitureId: "dom-285-stable-birch",
    materialId: "birch",
    material: "Birch Panel",
    thicknessMm: 15
  };
  const removedWalnut = {
    furnitureId: "dom-285-removed-walnut",
    materialId: "walnut",
    material: "Walnut Panel",
    thicknessMm: 12
  };
  const movedAfter = {
    ...movedBefore,
    materialId: "birch",
    material: "Birch Panel",
    thicknessMm: 15
  };
  const addedOak = {
    furnitureId: "dom-285-added-oak",
    materialId: "oak",
    material: "Oak Panel",
    thicknessMm: 10
  };
  const fromGroups = [movedBefore, stableMdf8, stableBirch, removedWalnut];
  const toGroups = [movedAfter, stableMdf8, stableBirch, addedOak];
  const fromSnapshot = createYieldQuoteSnapshot(fromGroups, [
    { materialId: "walnut", thicknessMm: 12, yieldPercent: 65 },
    { materialId: "mdf", thicknessMm: 18, yieldPercent: 80 },
    { materialId: "birch", thicknessMm: 15, yieldPercent: 75 },
    { materialId: "mdf", thicknessMm: 8, yieldPercent: 70 }
  ], "dom-285");
  const toSnapshot = createYieldQuoteSnapshot(toGroups, [
    { materialId: "oak", thicknessMm: 10, yieldPercent: 68 },
    { materialId: "mdf", thicknessMm: 8, yieldPercent: 70 },
    { materialId: "birch", thicknessMm: 15, yieldPercent: 72 }
  ], "dom-285");
  const fromYield = fromSnapshot.materialCostBasis?.materialYield;
  const toYield = toSnapshot.materialCostBasis?.materialYield;
  assert.ok(fromYield);
  assert.ok(toYield);

  const lineFor = (yieldSnapshot, materialId, thicknessMm) => {
    const line = yieldSnapshot.summary.lines.find(candidate =>
      candidate.materialId === materialId && candidate.thicknessMm === thicknessMm
    );
    assert.ok(line, "expected yield group " + materialId + "@" + thicknessMm);
    return line;
  };
  const allPartIds = yieldSnapshot => yieldSnapshot.summary.lines.flatMap(line => line.partIds);
  assert.deepEqual(groupKeys(fromYield), ["birch@15", "mdf@8", "mdf@18", "walnut@12"]);
  assert.deepEqual(groupKeys(toYield), ["birch@15", "mdf@8", "oak@10"]);
  assert.deepEqual(fromYield.inputs.map(input => input.yieldPercent), [75, 70, 80, 65]);
  assert.deepEqual(toYield.inputs.map(input => input.yieldPercent), [72, 70, 68]);
  assert.deepEqual(
    fromYield.summary.lines.map(line => line.materialId + "@" + line.thicknessMm),
    groupKeys(fromYield)
  );
  assert.deepEqual(
    toYield.summary.lines.map(line => line.materialId + "@" + line.thicknessMm),
    groupKeys(toYield)
  );

  const removedGroups = groupKeys(fromYield).filter(key => !groupKeys(toYield).includes(key));
  const addedGroups = groupKeys(toYield).filter(key => !groupKeys(fromYield).includes(key));
  assert.deepEqual(removedGroups, ["mdf@18", "walnut@12"]);
  assert.deepEqual(addedGroups, ["oak@10"]);

  const movedPartIds = lineFor(fromYield, "mdf", 18).partIds;
  const stableBirchPartIds = lineFor(fromYield, "birch", 15).partIds;
  const stableMdf8PartIds = lineFor(fromYield, "mdf", 8).partIds;
  const movedIntoBirchPartIds = lineFor(toYield, "birch", 15).partIds;
  assert.ok(movedPartIds.length > 0);
  assert.ok(movedPartIds.every(partId => movedIntoBirchPartIds.includes(partId)));
  assert.ok(stableBirchPartIds.every(partId => movedIntoBirchPartIds.includes(partId)));
  assert.deepEqual(
    [...lineFor(toYield, "mdf", 8).partIds].sort(),
    [...stableMdf8PartIds].sort()
  );
  const removedPartIds = lineFor(fromYield, "walnut", 12).partIds;
  const addedPartIds = lineFor(toYield, "oak", 10).partIds;
  const fromPartIds = new Set(allPartIds(fromYield));
  const toPartIds = new Set(allPartIds(toYield));
  assert.ok(removedPartIds.every(partId => !toPartIds.has(partId)));
  assert.ok(addedPartIds.every(partId => !fromPartIds.has(partId)));
  assert.equal(fromPartIds.size, allPartIds(fromYield).length);
  assert.equal(toPartIds.size, allPartIds(toYield).length);

  const append = (history, revisionId, createdAt, pricingSnapshot) => {
    const result = appendProjectQuoteRevision(history, { revisionId, createdAt, pricingSnapshot });
    assert.equal(result.status, "ready", result.diagnostics.join("; "));
    assert.ok(result.history);
    return result.history;
  };
  const projectId = "dom-285-project-v2";
  let history = append({
    schemaVersion: 1,
    projectId,
    revisions: []
  }, "dom-285-r1", "2026-12-01T00:00:00Z", fromSnapshot);
  history = append(
    history,
    "dom-285-r2",
    "2026-12-01T01:00:00Z",
    createStockSheetV2Snapshot()
  );
  history = append(history, "dom-285-r3", "2026-12-01T02:00:00Z", toSnapshot);
  assert.deepEqual(
    history.revisions.map(revision => revision.pricingSnapshot.materialCostBasis?.schemaVersion),
    [3, 2, 3]
  );
  assert.equal(history.revisions[1].pricingSnapshot.materialCostBasis.basis, "stock-sheet-purchase");
  assert.equal(history.revisions[1].pricingSnapshot.materialCostBasis.materialYield, undefined);

  const historyFile = serializeProjectQuoteRevisionHistoryFile(history);
  assert.equal(historyFile.status, "ready", historyFile.diagnostics.join("; "));
  assert.ok(historyFile.json);
  const emptyProjectV2 = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: [
      { id: "mdf", name: "MDF Lam", category: "panel", thicknessesMm: [8, 18], unit: "mm" },
      { id: "birch", name: "Birch Panel", category: "panel", thicknessesMm: [15], unit: "mm" },
      { id: "walnut", name: "Walnut Panel", category: "panel", thicknessesMm: [12], unit: "mm" },
      { id: "oak", name: "Oak Panel", category: "panel", thicknessesMm: [10], unit: "mm" }
    ]
  };
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(emptyProjectV2, historyFile.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);
  const reopenedProject = JSON.parse(JSON.stringify(imported.project));
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(reopenedProject);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.ok(restored.history);
  assert.deepEqual(restored.history, history);
  const reexported = serializeProjectQuoteRevisionHistoryFile(restored.history);
  assert.equal(reexported.status, "ready", reexported.diagnostics.join("; "));
  assert.equal(reexported.json, historyFile.json);

  const comparisonResult = compareProjectQuoteRevisions(
    restored.history,
    "dom-285-r1",
    "dom-285-r3"
  );
  assert.equal(comparisonResult.status, "ready", comparisonResult.diagnostics.join("; "));
  assert.ok(comparisonResult.comparison?.materialYieldComparison);
  const comparison = comparisonResult.comparison;
  assert.equal(comparison.fromRevisionNumber, 1);
  assert.equal(comparison.toRevisionNumber, 3);
  assert.equal(comparison.stockSheetGroupComparison, undefined);
  assert.equal(comparison.materialYieldComparison.from?.materialCostBasisSchemaVersion, 3);
  assert.equal(comparison.materialYieldComparison.to?.materialCostBasisSchemaVersion, 3);
  assert.deepEqual(comparison.materialYieldComparison.from?.materialYield, fromYield);
  assert.deepEqual(comparison.materialYieldComparison.to?.materialYield, toYield);
  assert.deepEqual(
    groupKeys(comparison.materialYieldComparison.from.materialYield),
    ["birch@15", "mdf@8", "mdf@18", "walnut@12"]
  );
  assert.deepEqual(
    groupKeys(comparison.materialYieldComparison.to.materialYield),
    ["birch@15", "mdf@8", "oak@10"]
  );

  const serialized = serializeProjectQuoteRevisionComparisonFile(comparisonResult);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.json);
  const envelope = JSON.parse(serialized.json);
  assert.equal(envelope.schemaVersion, 6);
  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.deepEqual(parsed.comparison, comparison);

  const tamperedHistory = structuredClone(restored.history);
  tamperedHistory.revisions[2].pricingSnapshot.materialCostBasis.materialYield.inputs.reverse();
  const blockedHistory = compareProjectQuoteRevisions(tamperedHistory, "dom-285-r1", "dom-285-r3");
  assert.equal(blockedHistory.status, "blocked");
  assert.equal(blockedHistory.comparison, null);

  const tamperedFile = JSON.parse(serialized.json);
  tamperedFile.comparison.materialYieldComparison.to.materialYield.inputs.reverse();
  const blockedFile = parseProjectQuoteRevisionComparisonFile(JSON.stringify(tamperedFile));
  assert.equal(blockedFile.status, "blocked");
  assert.equal(blockedFile.comparison, null);
});


test("DOM-286: project JSON v2 restored history accepts a new multi-material yield revision without mutating prior snapshots", () => {
  const movedBefore = {
    furnitureId: "dom-286-moved-cabinet",
    materialId: "mdf",
    material: "MDF Lam",
    thicknessMm: 18
  };
  const stableBirch = {
    furnitureId: "dom-286-stable-birch",
    materialId: "birch",
    material: "Birch Panel",
    thicknessMm: 15
  };
  const removedWalnut = {
    furnitureId: "dom-286-removed-walnut",
    materialId: "walnut",
    material: "Walnut Panel",
    thicknessMm: 12
  };
  const movedAfter = {
    ...movedBefore,
    materialId: "birch",
    material: "Birch Panel",
    thicknessMm: 15
  };
  const addedOak = {
    furnitureId: "dom-286-added-oak",
    materialId: "oak",
    material: "Oak Panel",
    thicknessMm: 10
  };
  const beforeGroups = [movedBefore, stableBirch, removedWalnut];
  const afterGroups = [movedAfter, stableBirch, addedOak];
  const beforeSnapshot = createYieldQuoteSnapshot(beforeGroups, [
    { materialId: "mdf", thicknessMm: 18, yieldPercent: 80 },
    { materialId: "birch", thicknessMm: 15, yieldPercent: 75 },
    { materialId: "walnut", thicknessMm: 12, yieldPercent: 65 }
  ], "dom-286");
  const middleSnapshot = createStockSheetV2Snapshot();
  const afterSnapshot = createYieldQuoteSnapshot(afterGroups, [
    { materialId: "oak", thicknessMm: 10, yieldPercent: 68 },
    { materialId: "birch", thicknessMm: 15, yieldPercent: 72 }
  ], "dom-286");
  const beforeYield = beforeSnapshot.materialCostBasis?.materialYield;
  const afterYield = afterSnapshot.materialCostBasis?.materialYield;
  assert.ok(beforeYield);
  assert.ok(afterYield);
  assert.deepEqual(groupKeys(beforeYield), ["birch@15", "mdf@18", "walnut@12"]);
  assert.deepEqual(groupKeys(afterYield), ["birch@15", "oak@10"]);

  const projectId = "dom-286-project-v2";
  const first = appendProjectQuoteRevision({
    schemaVersion: 1,
    projectId,
    revisions: []
  }, {
    revisionId: "dom-286-r1",
    createdAt: "2026-12-01T00:00:00Z",
    pricingSnapshot: beforeSnapshot
  });
  assert.equal(first.status, "ready", first.diagnostics.join("; "));
  assert.ok(first.history);
  const second = appendProjectQuoteRevision(first.history, {
    revisionId: "dom-286-r2",
    createdAt: "2026-12-01T01:00:00Z",
    pricingSnapshot: middleSnapshot
  });
  assert.equal(second.status, "ready", second.diagnostics.join("; "));
  assert.ok(second.history);
  assert.deepEqual(
    second.history.revisions.map(revision => revision.pricingSnapshot.materialCostBasis?.schemaVersion),
    [3, 2]
  );

  const historyFile = serializeProjectQuoteRevisionHistoryFile(second.history);
  assert.equal(historyFile.status, "ready", historyFile.diagnostics.join("; "));
  assert.ok(historyFile.json);
  const emptyProjectV2 = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: [
      { id: "mdf", name: "MDF Lam", category: "panel", thicknessesMm: [18], unit: "mm" },
      { id: "birch", name: "Birch Panel", category: "panel", thicknessesMm: [15], unit: "mm" },
      { id: "walnut", name: "Walnut Panel", category: "panel", thicknessesMm: [12], unit: "mm" },
      { id: "oak", name: "Oak Panel", category: "panel", thicknessesMm: [10], unit: "mm" }
    ]
  };
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(emptyProjectV2, historyFile.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);
  const restoredProject = JSON.parse(JSON.stringify(imported.project));
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(restoredProject);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.ok(restored.history);
  assert.deepEqual(restored.history, second.history);
  assert.ok(Object.isFrozen(restored.history.revisions[0].pricingSnapshot.materialCostBasis?.materialYield?.inputs));

  const sourceMapBefore = calculateProjectQuoteRevisionSourceMapAudit(restored.history);
  const sourceIntegrityBefore = calculateProjectQuoteRevisionSourceIntegrityAudit(restored.history);
  assert.equal(sourceMapBefore.status, "ready", sourceMapBefore.diagnostics.join("; "));
  assert.equal(sourceIntegrityBefore.status, "ready", sourceIntegrityBefore.diagnostics.join("; "));
  assert.ok(sourceMapBefore.audit);
  assert.ok(sourceIntegrityBefore.audit);
  assert.equal(sourceMapBefore.audit.revisionCount, 2);
  assert.equal(sourceIntegrityBefore.audit.strictRevisionCount, 2);
  const priorProjectJson = JSON.stringify(restoredProject);
  const priorHistoryJson = JSON.stringify(restored.history);
  const priorSnapshotJson = JSON.stringify(restored.history.revisions.map(revision => revision.pricingSnapshot));
  const priorSourceMapJson = JSON.stringify(sourceMapBefore.audit);
  const priorSourceIntegrityJson = JSON.stringify(sourceIntegrityBefore.audit);
  const appendedSnapshotJson = JSON.stringify(afterSnapshot);

  const appended = appendProjectQuoteRevisionToProjectFile(restoredProject, {
    revisionId: "dom-286-r3",
    createdAt: "2026-12-01T02:00:00Z",
    pricingSnapshot: afterSnapshot
  });
  assert.equal(appended.status, "ready", appended.diagnostics.join("; "));
  assert.ok(appended.project);
  assert.ok(appended.history);
  assert.equal(appended.project.formatVersion, 2);
  assert.equal(appended.project.projectId, projectId);
  assert.equal(appended.project.quoteRevisionHistory, appended.history);
  assert.deepEqual(
    appended.history.revisions.map(revision => [
      revision.revisionId,
      revision.revisionNumber,
      revision.previousRevisionId,
      revision.pricingSnapshot.materialCostBasis?.schemaVersion
    ]),
    [
      ["dom-286-r1", 1, null, 3],
      ["dom-286-r2", 2, "dom-286-r1", 2],
      ["dom-286-r3", 3, "dom-286-r2", 3]
    ]
  );
  assert.deepEqual(
    appended.history.revisions.map(revision => revision.sourceIntegrityVersion),
    [1, 1, 1]
  );
  assert.deepEqual(appended.history.revisions.slice(0, 2), restored.history.revisions);
  assert.equal(JSON.stringify(restoredProject), priorProjectJson);
  assert.equal(JSON.stringify(restored.history), priorHistoryJson);
  assert.equal(
    JSON.stringify(appended.history.revisions.slice(0, 2).map(revision => revision.pricingSnapshot)),
    priorSnapshotJson
  );
  assert.equal(JSON.stringify(afterSnapshot), appendedSnapshotJson);
  assert.equal(JSON.stringify(sourceMapBefore.audit), priorSourceMapJson);
  assert.equal(JSON.stringify(sourceIntegrityBefore.audit), priorSourceIntegrityJson);
  assert.ok(Object.isFrozen(appended.project));
  assert.ok(Object.isFrozen(appended.history.revisions[0].pricingSnapshot.materialCostBasis?.materialYield?.inputs));

  const reopenedProject = JSON.parse(JSON.stringify(appended.project));
  const reopened = readProjectQuoteRevisionHistoryFromProjectFile(reopenedProject);
  assert.equal(reopened.status, "ready", reopened.diagnostics.join("; "));
  assert.ok(reopened.history);
  assert.deepEqual(reopened.history, appended.history);
  const reexported = serializeProjectQuoteRevisionHistoryFile(reopened.history);
  assert.equal(reexported.status, "ready", reexported.diagnostics.join("; "));
  assert.ok(reexported.json);
  const reexportedParsed = parseProjectQuoteRevisionHistoryFile(reexported.json);
  assert.equal(reexportedParsed.status, "ready", reexportedParsed.diagnostics.join("; "));
  assert.deepEqual(reexportedParsed.history, appended.history);

  const sourceMapAfter = calculateProjectQuoteRevisionSourceMapAudit(reopened.history);
  const sourceIntegrityAfter = calculateProjectQuoteRevisionSourceIntegrityAudit(reopened.history);
  assert.equal(sourceMapAfter.status, "ready", sourceMapAfter.diagnostics.join("; "));
  assert.equal(sourceIntegrityAfter.status, "ready", sourceIntegrityAfter.diagnostics.join("; "));
  assert.ok(sourceMapAfter.audit);
  assert.ok(sourceIntegrityAfter.audit);
  assert.equal(sourceMapAfter.audit.revisionCount, 3);
  assert.equal(sourceIntegrityAfter.audit.revisionCount, 3);
  assert.equal(sourceIntegrityAfter.audit.strictRevisionCount, 3);
  assert.equal(sourceIntegrityAfter.audit.legacyRevisionCount, 0);
  assert.deepEqual(sourceMapAfter.audit.revisions.slice(0, 2), sourceMapBefore.audit.revisions);
  assert.deepEqual(sourceIntegrityAfter.audit.revisions.slice(0, 2), sourceIntegrityBefore.audit.revisions);
  assert.deepEqual(
    sourceMapAfter.audit.revisions.map(revision => revision.materialCostBasisSchemaVersion),
    [3, 2, 3]
  );
  const allPartIds = new Set([
    ...beforeYield.summary.lines.flatMap(line => line.partIds),
    ...afterYield.summary.lines.flatMap(line => line.partIds)
  ]);
  assert.equal(sourceMapAfter.audit.totals.uniquePartIdCount, allPartIds.size);
  assert.equal(sourceMapAfter.audit.totals.stockSheetPurchaseRevisionCount, 1);

  const lineFor = (yieldSnapshot, materialId, thicknessMm) => {
    const line = yieldSnapshot.summary.lines.find(candidate =>
      candidate.materialId === materialId && candidate.thicknessMm === thicknessMm
    );
    assert.ok(line, "expected yield group " + materialId + "@" + thicknessMm);
    return line;
  };
  const movedPartIds = lineFor(beforeYield, "mdf", 18).partIds;
  const stableBirchPartIds = lineFor(beforeYield, "birch", 15).partIds;
  const movedAfterPartIds = lineFor(afterYield, "birch", 15).partIds;
  const removedPartIds = lineFor(beforeYield, "walnut", 12).partIds;
  const addedPartIds = lineFor(afterYield, "oak", 10).partIds;
  assert.ok(movedPartIds.every(partId => movedAfterPartIds.includes(partId)));
  assert.ok(stableBirchPartIds.every(partId => movedAfterPartIds.includes(partId)));
  const beforePartIds = new Set(beforeYield.summary.lines.flatMap(line => line.partIds));
  const afterPartIds = new Set(afterYield.summary.lines.flatMap(line => line.partIds));
  assert.ok(removedPartIds.every(partId => !afterPartIds.has(partId)));
  assert.ok(addedPartIds.every(partId => !beforePartIds.has(partId)));

  const comparisonResult = compareProjectQuoteRevisions(reopened.history, "dom-286-r1", "dom-286-r3");
  assert.equal(comparisonResult.status, "ready", comparisonResult.diagnostics.join("; "));
  assert.ok(comparisonResult.comparison?.materialYieldComparison);
  const comparison = comparisonResult.comparison;
  assert.equal(comparison.fromRevisionNumber, 1);
  assert.equal(comparison.toRevisionNumber, 3);
  assert.equal(comparison.stockSheetGroupComparison, undefined);
  assert.deepEqual(comparison.materialYieldComparison.from?.materialYield, beforeYield);
  assert.deepEqual(comparison.materialYieldComparison.to?.materialYield, afterYield);
  assert.deepEqual(
    groupKeys(comparison.materialYieldComparison.from.materialYield),
    ["birch@15", "mdf@18", "walnut@12"]
  );
  assert.deepEqual(
    groupKeys(comparison.materialYieldComparison.to.materialYield),
    ["birch@15", "oak@10"]
  );

  const sourceMapComparison = compareProjectQuoteRevisionSourceMaps(reopened.history, "dom-286-r1", "dom-286-r3");
  assert.equal(sourceMapComparison.status, "ready", sourceMapComparison.diagnostics.join("; "));
  assert.ok(sourceMapComparison.comparison);
  assert.equal(sourceMapComparison.comparison.fromRevisionNumber, 1);
  assert.equal(sourceMapComparison.comparison.toRevisionNumber, 3);
  assert.equal(sourceMapComparison.comparison.fromLineCount, sourceMapAfter.audit.revisions[0].lines.length);
  assert.equal(sourceMapComparison.comparison.toLineCount, sourceMapAfter.audit.revisions[2].lines.length);

  const serializedComparison = serializeProjectQuoteRevisionComparisonFile(comparisonResult);
  assert.equal(serializedComparison.status, "ready", serializedComparison.diagnostics.join("; "));
  assert.ok(serializedComparison.json);
  const parsedComparison = parseProjectQuoteRevisionComparisonFile(serializedComparison.json);
  assert.equal(parsedComparison.status, "ready", parsedComparison.diagnostics.join("; "));
  assert.deepEqual(parsedComparison.comparison, comparison);
});


test("DOM-287: restored project-v2 history rejects duplicate and malformed yield appends atomically", () => {
  const projectId = "dom-287-project-v2";
  const groups = [
    {
      furnitureId: "dom-287-mdf-cabinet",
      materialId: "mdf",
      material: "MDF Lam",
      thicknessMm: 18
    },
    {
      furnitureId: "dom-287-birch-cabinet",
      materialId: "birch",
      material: "Birch Panel",
      thicknessMm: 15
    }
  ];
  const validSnapshot = createYieldQuoteSnapshot(groups, [
    { materialId: "mdf", thicknessMm: 18, yieldPercent: 80 },
    { materialId: "birch", thicknessMm: 15, yieldPercent: 75 }
  ], "dom-287");

  const first = appendProjectQuoteRevision({
    schemaVersion: 1,
    projectId,
    revisions: []
  }, {
    revisionId: "dom-287-r1",
    createdAt: "2026-12-01T02:00:00Z",
    pricingSnapshot: validSnapshot
  });
  assert.equal(first.status, "ready", first.diagnostics.join("; "));
  assert.ok(first.history);

  const historyFile = serializeProjectQuoteRevisionHistoryFile(first.history);
  assert.equal(historyFile.status, "ready", historyFile.diagnostics.join("; "));
  assert.ok(historyFile.json);

  const emptyProjectV2 = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: [
      { id: "mdf", name: "MDF Lam", category: "panel", thicknessesMm: [18], unit: "mm" },
      { id: "birch", name: "Birch Panel", category: "panel", thicknessesMm: [15], unit: "mm" }
    ]
  };
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(emptyProjectV2, historyFile.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);

  const restoredProject = JSON.parse(JSON.stringify(imported.project));
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(restoredProject);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.ok(restored.history);
  assert.deepEqual(restored.history, first.history);

  const sourceMapBefore = calculateProjectQuoteRevisionSourceMapAudit(restored.history);
  const sourceIntegrityBefore = calculateProjectQuoteRevisionSourceIntegrityAudit(restored.history);
  assert.equal(sourceMapBefore.status, "ready", sourceMapBefore.diagnostics.join("; "));
  assert.equal(sourceIntegrityBefore.status, "ready", sourceIntegrityBefore.diagnostics.join("; "));
  assert.ok(sourceMapBefore.audit);
  assert.ok(sourceIntegrityBefore.audit);

  const importedProjectJson = JSON.stringify(imported.project);
  const restoredProjectJson = JSON.stringify(restoredProject);
  const restoredHistoryJson = JSON.stringify(restored.history);
  const priorSnapshotsJson = JSON.stringify(
    restored.history.revisions.map(revision => revision.pricingSnapshot)
  );
  const validSnapshotJson = JSON.stringify(validSnapshot);

  const duplicateRevision = appendProjectQuoteRevisionToProjectFile(restoredProject, {
    revisionId: "dom-287-r1",
    createdAt: "2026-12-01T03:00:00Z",
    pricingSnapshot: validSnapshot
  });
  assert.equal(duplicateRevision.status, "blocked");
  assert.equal(duplicateRevision.project, null);
  assert.equal(duplicateRevision.history, null);
  assert.match(duplicateRevision.diagnostics.join("; "), /revisionId|benzersiz/i);

  const malformedSnapshot = structuredClone(validSnapshot);
  const malformedYield = malformedSnapshot.materialCostBasis?.materialYield;
  assert.ok(malformedYield);
  assert.ok(malformedYield.inputs.length > 1);
  malformedYield.inputs[0].yieldPercent = 101;
  const malformedSnapshotJson = JSON.stringify(malformedSnapshot);

  const invalidYieldRevision = appendProjectQuoteRevisionToProjectFile(restoredProject, {
    revisionId: "dom-287-r2",
    createdAt: "2026-12-01T04:00:00Z",
    pricingSnapshot: malformedSnapshot
  });
  assert.equal(invalidYieldRevision.status, "blocked");
  assert.equal(invalidYieldRevision.project, null);
  assert.equal(invalidYieldRevision.history, null);
  assert.ok(invalidYieldRevision.diagnostics.length > 0);
  assert.match(invalidYieldRevision.diagnostics.join("; "), /yield|verim|malzeme|snapshot|özet/i);

  assert.equal(JSON.stringify(imported.project), importedProjectJson);
  assert.equal(JSON.stringify(restoredProject), restoredProjectJson);
  assert.equal(JSON.stringify(restored.history), restoredHistoryJson);
  assert.equal(
    JSON.stringify(restored.history.revisions.map(revision => revision.pricingSnapshot)),
    priorSnapshotsJson
  );
  assert.equal(JSON.stringify(validSnapshot), validSnapshotJson);
  assert.equal(JSON.stringify(malformedSnapshot), malformedSnapshotJson);

  const sourceMapAfter = calculateProjectQuoteRevisionSourceMapAudit(restored.history);
  const sourceIntegrityAfter = calculateProjectQuoteRevisionSourceIntegrityAudit(restored.history);
  assert.equal(sourceMapAfter.status, "ready", sourceMapAfter.diagnostics.join("; "));
  assert.equal(sourceIntegrityAfter.status, "ready", sourceIntegrityAfter.diagnostics.join("; "));
  assert.deepEqual(sourceMapAfter.audit, sourceMapBefore.audit);
  assert.deepEqual(sourceIntegrityAfter.audit, sourceIntegrityBefore.audit);
  assert.ok(Object.isFrozen(restored.history));
  assert.ok(Object.isFrozen(restored.history.revisions[0].pricingSnapshot));
});


test("DOM-320: quote comparison reports stable yield-group deltas and never invents legacy v1 quantity", () => {
  const groups = [{
    furnitureId: "dom-320-shared-cabinet",
    materialId: "mdf-18",
    material: "MDF Lam 18",
    thicknessMm: 18
  }];
  const legacySnapshot = createLegacyYieldQuoteSnapshot(groups, [
    { materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }
  ]);
  const currentSnapshot = createYieldQuoteSnapshot(groups, [
    { materialId: "mdf-18", thicknessMm: 18, yieldPercent: 75 }
  ]);

  const first = appendProjectQuoteRevision({
    schemaVersion: 1,
    projectId: "dom-320-project",
    revisions: []
  }, {
    revisionId: "dom-320-r1",
    createdAt: "2026-12-02T08:00:00Z",
    pricingSnapshot: legacySnapshot
  });
  assert.equal(first.status, "ready", first.diagnostics.join("; "));
  const second = appendProjectQuoteRevision(first.history, {
    revisionId: "dom-320-r2",
    createdAt: "2026-12-02T09:00:00Z",
    pricingSnapshot: currentSnapshot
  });
  assert.equal(second.status, "ready", second.diagnostics.join("; "));

  const compared = compareProjectQuoteRevisions(second.history, "dom-320-r1", "dom-320-r2");
  assert.equal(compared.status, "ready", compared.diagnostics.join("; "));
  const groupChange = compared.comparison.materialYieldComparison.groupChanges.find(
    change => change.groupId === "mdf-18@18"
  );
  assert.ok(groupChange);
  assert.equal(groupChange.type, "changed");
  assert.ok(groupChange.changedFields.includes("yieldPercent"));
  assert.ok(groupChange.changedFields.includes("totalQuantityAvailability"));
  assert.ok(!groupChange.changedFields.includes("totalQuantity"));
  assert.equal(groupChange.totalQuantityDelta, null);
  assert.equal(Object.hasOwn(groupChange.from, "totalQuantity"), false);
  assert.equal(Object.hasOwn(groupChange.to, "totalQuantity"), true);

  const serialized = serializeProjectQuoteRevisionComparisonFile(compared);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  const envelope = JSON.parse(serialized.json);
  assert.equal(envelope.schemaVersion, 6);
  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.deepEqual(parsed.comparison, compared.comparison);

  const tampered = JSON.parse(serialized.json);
  tampered.comparison.materialYieldComparison.groupChanges[0].totalQuantityDelta = 0;
  const blocked = parseProjectQuoteRevisionComparisonFile(JSON.stringify(tampered));
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.file, null);
  assert.equal(blocked.comparison, null);

  const legacyComparison = structuredClone(compared.comparison);
  delete legacyComparison.materialYieldComparison.groupChanges;
  const legacyFile = JSON.stringify({
    fileType: PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE,
    schemaVersion: 5,
    comparison: legacyComparison
  });
  const legacyParsed = parseProjectQuoteRevisionComparisonFile(legacyFile);
  assert.equal(legacyParsed.status, "ready", legacyParsed.diagnostics.join("; "));
  assert.equal(legacyParsed.file.schemaVersion, 5);
  assert.equal(legacyParsed.comparison.materialYieldComparison.groupChanges, undefined);
});


test("DOM-327: JSON v6 yield-group deltas compare canonically without allocating full serialized trees", () => {
  const groups = [
    {
      furnitureId: "dom-327-mdf-cabinet",
      materialId: "mdf-18",
      material: "MDF Lam 18",
      thicknessMm: 18
    },
    {
      furnitureId: "dom-327-oak-cabinet",
      materialId: "oak-16",
      material: "Meşe 16",
      thicknessMm: 16
    }
  ];
  const legacySnapshot = createLegacyYieldQuoteSnapshot(groups, [
    { materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 },
    { materialId: "oak-16", thicknessMm: 16, yieldPercent: 70 }
  ]);
  const currentSnapshot = createYieldQuoteSnapshot(groups, [
    { materialId: "mdf-18", thicknessMm: 18, yieldPercent: 75 },
    { materialId: "oak-16", thicknessMm: 16, yieldPercent: 65 }
  ]);

  const first = appendProjectQuoteRevision({
    schemaVersion: 1,
    projectId: "dom-327-project",
    revisions: []
  }, {
    revisionId: "dom-327-r1",
    createdAt: "2026-12-02T10:00:00Z",
    pricingSnapshot: legacySnapshot
  });
  assert.equal(first.status, "ready", first.diagnostics.join("; "));
  const second = appendProjectQuoteRevision(first.history, {
    revisionId: "dom-327-r2",
    createdAt: "2026-12-02T11:00:00Z",
    pricingSnapshot: currentSnapshot
  });
  assert.equal(second.status, "ready", second.diagnostics.join("; "));

  const compared = compareProjectQuoteRevisions(second.history, "dom-327-r1", "dom-327-r2");
  assert.equal(compared.status, "ready", compared.diagnostics.join("; "));
  assert.equal(compared.comparison.materialYieldComparison.groupChanges.length, 2);

  const serialized = serializeProjectQuoteRevisionComparisonFile(compared);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.json);
  assert.equal(JSON.parse(serialized.json).schemaVersion, 6);

  const reverseObjectKeys = value => {
    if (Array.isArray(value)) return value.map(reverseObjectKeys);
    if (value !== null && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).reverse().map(([key, child]) => [key, reverseObjectKeys(child)])
      );
    }
    return value;
  };
  const reordered = structuredClone(compared.comparison);
  reordered.materialYieldComparison.groupChanges = reverseObjectKeys(
    reordered.materialYieldComparison.groupChanges
  );
  const reorderedResult = serializeProjectQuoteRevisionComparisonFile({
    status: "ready",
    comparison: reordered,
    diagnostics: []
  });
  assert.equal(reorderedResult.status, "ready", reorderedResult.diagnostics.join("; "));
  assert.equal(reorderedResult.json, serialized.json);

  const arrayOrderChanged = structuredClone(compared.comparison);
  arrayOrderChanged.materialYieldComparison.groupChanges.reverse();
  const blockedOrder = serializeProjectQuoteRevisionComparisonFile({
    status: "ready",
    comparison: arrayOrderChanged,
    diagnostics: []
  });
  assert.equal(blockedOrder.status, "blocked");
  assert.equal(blockedOrder.json, null);

  const accessor = structuredClone(compared.comparison);
  let getterCalls = 0;
  Object.defineProperty(accessor.materialYieldComparison.groupChanges[0], "type", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return "changed";
    }
  });
  const blockedAccessor = serializeProjectQuoteRevisionComparisonFile({
    status: "ready",
    comparison: accessor,
    diagnostics: []
  });
  assert.equal(blockedAccessor.status, "blocked");
  assert.equal(getterCalls, 0);

  const sparse = structuredClone(compared.comparison);
  delete sparse.materialYieldComparison.groupChanges[0];
  const blockedSparse = serializeProjectQuoteRevisionComparisonFile({
    status: "ready",
    comparison: sparse,
    diagnostics: []
  });
  assert.equal(blockedSparse.status, "blocked");

  const cyclic = structuredClone(compared.comparison);
  cyclic.materialYieldComparison.groupChanges[0].self =
    cyclic.materialYieldComparison.groupChanges[0];
  const blockedCycle = serializeProjectQuoteRevisionComparisonFile({
    status: "ready",
    comparison: cyclic,
    diagnostics: []
  });
  assert.equal(blockedCycle.status, "blocked");

  const duplicateStart = serialized.json.indexOf('"groupChanges":[');
  assert.notEqual(duplicateStart, -1);
  const duplicateTypeOffset = serialized.json.indexOf('"type":', duplicateStart);
  assert.notEqual(duplicateTypeOffset, -1);
  const duplicateV6Json = serialized.json.slice(0, duplicateTypeOffset) +
    '"type":"unexpected",' + serialized.json.slice(duplicateTypeOffset);
  const blockedDuplicate = parseProjectQuoteRevisionComparisonFile(duplicateV6Json);
  assert.equal(blockedDuplicate.status, "blocked");
  assert.match(blockedDuplicate.diagnostics[0], /yinelenen JSON nesne anahtarı/);
});

test("DOM-328: quote comparison JSON byte limits count UTF-8 without a full encoded buffer", () => {
  const createComparison = lineChanges => ({
    schemaVersion: 1,
    projectId: "dom-328-project",
    fromRevisionId: "dom-328-r1",
    fromRevisionNumber: 1,
    toRevisionId: "dom-328-r2",
    toRevisionNumber: 2,
    currencyCode: "TRY",
    fromGrandTotalMinor: 0,
    toGrandTotalMinor: 0,
    grandTotalDeltaMinor: 0,
    categoryDeltasMinor: {
      material: 0,
      hardware: 0,
      labor: 0,
      operation: 0,
      waste: 0,
      profit: 0
    },
    lineChanges
  });
  const createAddedLineChanges = (count, description) => Array.from({ length: count }, (_, index) => ({
    type: "added",
    from: null,
    to: {
      category: "labor",
      description,
      quantity: 1,
      unit: "adet",
      unitPriceMinor: 0,
      lineTotalMinor: 0,
      currencyCode: "TRY",
      sourceType: "quote-adjustment",
      sourceId: "dom-328-" + String(index).padStart(4, "0")
    }
  }));

  const unicodeComparison = createComparison(createAddedLineChanges(1_000, "😀".repeat(120)));
  const unicodeJson = JSON.stringify({
    fileType: PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE,
    schemaVersion: 2,
    comparison: unicodeComparison
  });
  const unicodeByteLength = new TextEncoder().encode(unicodeJson).byteLength;
  assert.ok(unicodeByteLength < PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES);
  assert.ok(unicodeJson.length < unicodeByteLength);

  const exactJson = unicodeJson + " ".repeat(PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES - unicodeByteLength);
  assert.equal(
    new TextEncoder().encode(exactJson).byteLength,
    PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES
  );
  assert.ok(exactJson.length < PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES);
  const exactParsed = parseProjectQuoteRevisionComparisonFile(exactJson);
  assert.equal(exactParsed.status, "ready", exactParsed.diagnostics.join("; "));

  const oneByteOverJson = exactJson + " ";
  assert.equal(
    new TextEncoder().encode(oneByteOverJson).byteLength,
    PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES + 1
  );
  assert.ok(oneByteOverJson.length < PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES);
  const blockedParse = parseProjectQuoteRevisionComparisonFile(oneByteOverJson);
  assert.equal(blockedParse.status, "blocked");
  assert.equal(blockedParse.file, null);
  assert.equal(blockedParse.comparison, null);
  assert.match(blockedParse.diagnostics[0], /1 MiB/);

  const oversizedComparison = createComparison(createAddedLineChanges(1_500, "€".repeat(240)));
  const oversizedJson = JSON.stringify({
    fileType: PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE,
    schemaVersion: 2,
    comparison: oversizedComparison
  });
  assert.ok(oversizedJson.length < PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES);
  assert.ok(new TextEncoder().encode(oversizedJson).byteLength > PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES);
  const blockedSerialization = serializeProjectQuoteRevisionComparisonFile({
    status: "ready",
    comparison: oversizedComparison,
    diagnostics: []
  });
  assert.equal(blockedSerialization.status, "blocked");
  assert.equal(blockedSerialization.json, null);
  assert.match(blockedSerialization.diagnostics[0], /1 MiB/);
});

