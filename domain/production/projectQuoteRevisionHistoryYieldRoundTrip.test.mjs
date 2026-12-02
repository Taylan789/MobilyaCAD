import assert from "node:assert/strict";
import test from "node:test";

import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { calculateCabinetProjectProductionWithDiagnostics } from "./projectProduction.ts";
import { calculateProjectMaterialConsumptionSummary } from "./projectMaterialSummary.ts";
import { createProjectQuotePricingSnapshot } from "./projectQuotePricingSnapshot.ts";
import {
  appendProjectQuoteRevision,
  calculateProjectQuoteRevisionSourceIntegrityAudit,
  calculateProjectQuoteRevisionSourceMapAudit,
  compareProjectQuoteRevisions,
  compareProjectQuoteRevisionSourceMaps
} from "./projectQuoteRevision.ts";
import {
  appendProjectQuoteRevisionToProjectFile,
  importProjectQuoteRevisionHistoryFileIntoProject,
  readProjectQuoteRevisionHistoryFromProjectFile
} from "./projectQuoteRevisionProjectFile.ts";
import {
  parseProjectQuoteRevisionHistoryFile,
  PROJECT_QUOTE_REVISION_FILE_TYPE,
  serializeProjectQuoteRevisionHistoryFile
} from "./projectQuoteRevisionFile.ts";
import {
  parseProjectQuoteRevisionComparisonFile,
  serializeProjectQuoteRevisionComparisonFile
} from "./projectQuoteRevisionComparisonFile.ts";
import {
  parseProjectQuoteRevisionSourceMapComparisonFile,
  serializeProjectQuoteRevisionSourceMapComparisonFile
} from "./projectQuoteRevisionSourceMapComparisonFile.ts";

const noBanding = { top: false, bottom: false, left: false, right: false };
const edgeBandingByGroup = Object.fromEntries(
  BODY_PANEL_GROUPS.map((group) => [group, { ...noBanding }])
);

const productionReport = calculateCabinetProjectProductionWithDiagnostics({
  schemaVersion: 1,
  furniture: [{
    schemaVersion: 1,
    furniture: {
      id: "dom-278-cabinet",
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
    materials: [{
      id: "mdf-18",
      name: "MDF Lam 18",
      category: "panel",
      thicknessesMm: [18],
      unit: "mm"
    }]
  }]
});
const emptyProductionReport = calculateCabinetProjectProductionWithDiagnostics({
  schemaVersion: 1,
  furniture: []
});

function createNetConsumptionSnapshot(yieldPercent) {
  const result = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport,
    consumptionPriceTable: [{
      resourceType: "material",
      resourceId: "mdf-18",
      unit: "m2",
      unitPriceMinor: 1250,
      currencyCode: "TRY",
      sourceReference: "operator:dom-278-material-price"
    }],
    workItems: [{
      id: "assembly-labor",
      category: "labor",
      description: "Dolap montaj işçiliği",
      duration: 1.5,
      unit: "h",
      tariffId: "labor-hourly"
    }],
    tariffTable: [{
      tariffId: "labor-hourly",
      category: "labor",
      unit: "h",
      unitPriceMinor: 2400,
      currencyCode: "TRY",
      sourceReference: "operator:dom-278-labor-tariff"
    }],
    consumptionPriceList: {
      catalogId: "workshop-materials",
      version: "2026-11",
      effectiveFrom: "2026-11-01",
      effectiveTo: "2026-11-30"
    },
    laborOperationTariffList: {
      catalogId: "workshop-labor",
      version: "tariff-2026-11",
      effectiveFrom: "2026-11-01"
    },
    materialCostBasis: {
      basis: "net-consumption",
      ...(yieldPercent === undefined ? {} : {
        materialYieldInputs: [{
          materialId: "mdf-18",
          thicknessMm: 18,
          yieldPercent
        }]
      })
    }
  });
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.snapshot);
  return result.snapshot;
}

function createLegacyV1YieldSnapshot(snapshot) {
  const legacy = structuredClone(snapshot);
  const materialYield = legacy.materialCostBasis?.materialYield;
  assert.ok(materialYield);
  materialYield.schemaVersion = 1;
  for (const line of materialYield.summary.lines) delete line.totalQuantity;
  return legacy;
}

function createStockSheetSnapshot() {
  const base = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport: emptyProductionReport,
    consumptionPriceTable: [],
    workItems: [],
    tariffTable: [],
    consumptionPriceList: null,
    laborOperationTariffList: null,
    quoteAdjustments: [{
      id: "dom-278-stock-sheet-adjustment",
      category: "waste",
      description: "DOM-278 stock-sheet history fixture",
      quantity: 1,
      unit: "adet",
      unitPriceMinor: 1000,
      currencyCode: "TRY",
      sourceReference: "operator:dom-278-stock-sheet"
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
      sourceReference: "operator:dom-278-stock-sheet"
    }]
  };
  return snapshot;
}

function appendRevision(history, revisionId, createdAt, pricingSnapshot) {
  const result = appendProjectQuoteRevision(history, {
    revisionId,
    createdAt,
    pricingSnapshot
  });
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.history);
  return result.history;
}

function createEmptyProjectV2(projectId) {
  return {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: [{
      id: "mdf-18",
      name: "MDF Lam 18",
      category: "panel",
      thicknessesMm: [18],
      unit: "mm"
    }]
  };
}

test("DOM-279: reopened yield history supports non-adjacent quote comparison and source audits", () => {
  const projectId = "dom-278-project";
  const legacySnapshot = createNetConsumptionSnapshot();
  const stockSheetSnapshot = createStockSheetSnapshot();
  const yieldSnapshot = createNetConsumptionSnapshot(80);

  assert.equal(legacySnapshot.materialCostBasis?.schemaVersion, 1);
  assert.equal(stockSheetSnapshot.materialCostBasis?.schemaVersion, 2);
  assert.equal(yieldSnapshot.materialCostBasis?.schemaVersion, 3);

  const first = appendRevision({
    schemaVersion: 1,
    projectId,
    revisions: []
  }, "dom-278-r1", "2026-11-30T10:00:00Z", legacySnapshot);

  // Legacy revision v1 did not carry the later source-integrity marker.
  const legacyRevision = { ...first.revisions[0] };
  delete legacyRevision.sourceIntegrityVersion;
  const legacyCompatibleHistory = {
    schemaVersion: 1,
    projectId,
    revisions: [legacyRevision]
  };

  const second = appendRevision(
    legacyCompatibleHistory,
    "dom-278-r2",
    "2026-11-30T11:00:00Z",
    stockSheetSnapshot
  );
  const history = appendRevision(
    second,
    "dom-278-r3",
    "2026-11-30T12:00:00Z",
    yieldSnapshot
  );

  const serialized = serializeProjectQuoteRevisionHistoryFile(history);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.json);

  const envelope = JSON.parse(serialized.json);
  assert.equal(envelope.fileType, PROJECT_QUOTE_REVISION_FILE_TYPE);
  assert.equal(envelope.schemaVersion, 1);

  const parsed = parseProjectQuoteRevisionHistoryFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.ok(parsed.history);
  assert.deepEqual(parsed.history, history);
  assert.deepEqual(
    parsed.history.revisions.map(revision => revision.pricingSnapshot.materialCostBasis?.schemaVersion),
    [1, 2, 3]
  );
  assert.equal(parsed.history.revisions[0].sourceIntegrityVersion, undefined);
  assert.equal(parsed.history.revisions[1].sourceIntegrityVersion, 1);
  assert.equal(parsed.history.revisions[2].sourceIntegrityVersion, 1);

  const savedYield = parsed.history.revisions[2].pricingSnapshot.materialCostBasis.materialYield;
  const savedPanelLine = parsed.history.revisions[2].pricingSnapshot.quoteSummary.costSummary.lines.find(
    line => line.category === "material" && line.unit === "m2"
  );
  assert.ok(savedYield);
  assert.ok(savedPanelLine);
  assert.equal(savedYield.schemaVersion, 2);
  assert.equal(savedYield.inputs[0].yieldPercent, 80);
  const savedYieldLine = savedYield.summary.lines[0];
  const currentYieldGroup = calculateProjectMaterialConsumptionSummary(productionReport.result).find(
    group => group.materialId === savedYieldLine.materialId && group.thicknessMm === savedYieldLine.thicknessMm
  );
  assert.ok(currentYieldGroup);
  assert.equal(savedYieldLine.totalQuantity, currentYieldGroup.totalQuantity);
  assert.equal(savedPanelLine.quantity, savedYield.summary.totalGrossAreaM2);
  assert.ok(savedYield.summary.totalWasteAreaM2 > 0);
  assert.ok(Object.isFrozen(savedYield));
  assert.ok(Object.isFrozen(savedYield.summary.lines));

  const emptyProject = createEmptyProjectV2(projectId);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(emptyProject, serialized.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);
  const reopenedProject = JSON.parse(JSON.stringify(imported.project));
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(reopenedProject);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.deepEqual(restored.history, parsed.history);

  // Compare only the selected endpoints: the intermediate stock-sheet revision must not
  // be folded into the legacy-net to yield-priced monetary delta.
  const quoteComparison = compareProjectQuoteRevisions(restored.history, "dom-278-r1", "dom-278-r3");
  assert.equal(quoteComparison.status, "ready", quoteComparison.diagnostics.join("; "));
  assert.ok(quoteComparison.comparison);
  assert.equal(quoteComparison.comparison.fromRevisionId, "dom-278-r1");
  assert.equal(quoteComparison.comparison.fromRevisionNumber, 1);
  assert.equal(quoteComparison.comparison.toRevisionId, "dom-278-r3");
  assert.equal(quoteComparison.comparison.toRevisionNumber, 3);
  assert.equal(quoteComparison.comparison.stockSheetGroupComparison, undefined);
  assert.ok(quoteComparison.comparison.categoryDeltasMinor.material > 0);
  assert.ok(quoteComparison.comparison.grandTotalDeltaMinor > 0);
  assert.equal(
    quoteComparison.comparison.grandTotalDeltaMinor,
    quoteComparison.comparison.toGrandTotalMinor - quoteComparison.comparison.fromGrandTotalMinor
  );
  const legacyCostSummary = restored.history.revisions[0].pricingSnapshot.quoteSummary.costSummary;
  const yieldCostSummary = restored.history.revisions[2].pricingSnapshot.quoteSummary.costSummary;
  assert.ok(legacyCostSummary);
  assert.ok(yieldCostSummary);
  const legacyMaterialLine = legacyCostSummary.lines.find(line => line.category === "material" && line.unit === "m2");
  const yieldMaterialLine = yieldCostSummary.lines.find(line => line.category === "material" && line.unit === "m2");
  assert.ok(legacyMaterialLine);
  assert.ok(yieldMaterialLine);
  assert.ok(legacyMaterialLine.quantity > 0);
  assert.ok(yieldMaterialLine.quantity > legacyMaterialLine.quantity);
  assert.equal(yieldMaterialLine.quantity, savedYield.summary.totalGrossAreaM2);
  // Exact source identity may legitimately produce a changed row or an add/remove pair.
  const materialComparisonChanges = quoteComparison.comparison.lineChanges.filter(change =>
    [change.from, change.to].some(line => line?.category === "material" && line.unit === "m2")
  );
  assert.ok(materialComparisonChanges.length > 0);
  assert.ok(materialComparisonChanges.some(change => change.from?.quantity === legacyMaterialLine.quantity));
  assert.ok(materialComparisonChanges.some(change => change.to?.quantity === yieldMaterialLine.quantity));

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
      ["dom-278-r1", 1, null],
      ["dom-278-r2", 2, 1],
      ["dom-278-r3", 3, 1]
    ]
  );
  assert.ok(sourceMapAudit.audit.revisions[2].counts.lineCount > 0);
  assert.equal(sourceMapAudit.audit.revisions[2].counts.duplicateSourceIdentityCount, 0);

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
      ["dom-278-r1", null, 1],
      ["dom-278-r2", 1, 2],
      ["dom-278-r3", 1, 3]
    ]
  );

  const sourceMapComparison = compareProjectQuoteRevisionSourceMaps(
    restored.history,
    "dom-278-r1",
    "dom-278-r3"
  );
  assert.equal(sourceMapComparison.status, "ready", sourceMapComparison.diagnostics.join("; "));
  assert.ok(sourceMapComparison.comparison);
  assert.equal(sourceMapComparison.comparison.fromRevisionNumber, 1);
  assert.equal(sourceMapComparison.comparison.toRevisionNumber, 3);
  assert.equal(sourceMapComparison.comparison.fromSourceIntegrityVersion, null);
  assert.equal(sourceMapComparison.comparison.toSourceIntegrityVersion, 1);
  assert.equal(sourceMapComparison.comparison.fromLineCount, sourceMapAudit.audit.revisions[0].lines.length);
  assert.equal(sourceMapComparison.comparison.toLineCount, sourceMapAudit.audit.revisions[2].lines.length);
  assert.equal(
    sourceMapComparison.comparison.counts.addedLineCount +
      sourceMapComparison.comparison.counts.removedLineCount +
      sourceMapComparison.comparison.counts.changedLineCount,
    sourceMapComparison.comparison.changes.length
  );

  const reexported = serializeProjectQuoteRevisionHistoryFile(restored.history);
  assert.equal(reexported.status, "ready", reexported.diagnostics.join("; "));
  assert.equal(reexported.json, serialized.json);

  const tamperedEnvelope = JSON.parse(serialized.json);
  tamperedEnvelope.history.revisions[2].pricingSnapshot.materialCostBasis.materialYield.summary.lines[0].grossAreaM2 += 0.1;
  const tamperedJson = JSON.stringify(tamperedEnvelope);
  const rejected = parseProjectQuoteRevisionHistoryFile(tamperedJson);
  assert.equal(rejected.status, "blocked");
  assert.equal(rejected.history, null);

  const untouchedTarget = createEmptyProjectV2(projectId);
  const targetBefore = JSON.stringify(untouchedTarget);
  const rejectedImport = importProjectQuoteRevisionHistoryFileIntoProject(untouchedTarget, tamperedJson);
  assert.equal(rejectedImport.status, "blocked");
  assert.equal(JSON.stringify(untouchedTarget), targetBefore);
});


test("DOM-280: project-level append, save/restore and a subsequent append preserve yield-priced schema-v3 snapshots", () => {
  const projectId = "dom-280-project";
  const legacySnapshot = createNetConsumptionSnapshot();
  const stockSheetSnapshot = createStockSheetSnapshot();
  const yieldSnapshot80 = createNetConsumptionSnapshot(80);
  const yieldSnapshot70 = createNetConsumptionSnapshot(70);
  const yieldSnapshot60 = createNetConsumptionSnapshot(60);

  const first = appendRevision({
    schemaVersion: 1,
    projectId,
    revisions: []
  }, "dom-280-r1", "2026-11-30T10:00:00Z", legacySnapshot);

  // Keep the first legacy revision genuinely marker-free while appending later strict revisions.
  const legacyRevision = { ...first.revisions[0] };
  delete legacyRevision.sourceIntegrityVersion;
  const legacyHistory = {
    schemaVersion: 1,
    projectId,
    revisions: [legacyRevision]
  };
  const second = appendRevision(
    legacyHistory,
    "dom-280-r2",
    "2026-11-30T11:00:00Z",
    stockSheetSnapshot
  );
  const history = appendRevision(
    second,
    "dom-280-r3",
    "2026-11-30T12:00:00Z",
    yieldSnapshot80
  );

  const historyFile = serializeProjectQuoteRevisionHistoryFile(history);
  assert.equal(historyFile.status, "ready", historyFile.diagnostics.join("; "));
  assert.ok(historyFile.json);

  const imported = importProjectQuoteRevisionHistoryFileIntoProject(
    createEmptyProjectV2(projectId),
    historyFile.json
  );
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);

  // A project JSON save/reopen is the restore boundary before the first project-level append.
  const importedProjectJson = JSON.stringify(imported.project);
  const restoredProject = JSON.parse(importedProjectJson);
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(restoredProject);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.deepEqual(restored.history, history);
  assert.deepEqual(
    restored.history.revisions.map(revision => revision.pricingSnapshot.materialCostBasis?.schemaVersion),
    [1, 2, 3]
  );

  const restoredProjectBeforeAppend = JSON.stringify(restoredProject);
  const fourthAppend = appendProjectQuoteRevisionToProjectFile(restoredProject, {
    revisionId: "dom-280-r4",
    createdAt: "2026-11-30T13:00:00Z",
    pricingSnapshot: yieldSnapshot70
  });
  assert.equal(fourthAppend.status, "ready", fourthAppend.diagnostics.join("; "));
  assert.ok(fourthAppend.project);
  assert.ok(fourthAppend.history);
  assert.equal(JSON.stringify(restoredProject), restoredProjectBeforeAppend);
  assert.deepEqual(
    fourthAppend.history.revisions.map(revision => revision.revisionId),
    ["dom-280-r1", "dom-280-r2", "dom-280-r3", "dom-280-r4"]
  );
  assert.equal(fourthAppend.history.revisions[3].revisionNumber, 4);
  assert.equal(fourthAppend.history.revisions[3].previousRevisionId, "dom-280-r3");

  // Save/reopen the appended project, restore its history, then append once more.
  const fourthProjectJson = JSON.stringify(fourthAppend.project);
  const fourthReopenedProject = JSON.parse(fourthProjectJson);
  const fourthRestored = readProjectQuoteRevisionHistoryFromProjectFile(fourthReopenedProject);
  assert.equal(fourthRestored.status, "ready", fourthRestored.diagnostics.join("; "));
  assert.deepEqual(fourthRestored.history, fourthAppend.history);

  const fourthReopenedProjectBeforeAppend = JSON.stringify(fourthReopenedProject);
  const fifthAppend = appendProjectQuoteRevisionToProjectFile(fourthReopenedProject, {
    revisionId: "dom-280-r5",
    createdAt: "2026-11-30T14:00:00Z",
    pricingSnapshot: yieldSnapshot60
  });
  assert.equal(fifthAppend.status, "ready", fifthAppend.diagnostics.join("; "));
  assert.ok(fifthAppend.project);
  assert.ok(fifthAppend.history);
  assert.equal(JSON.stringify(fourthReopenedProject), fourthReopenedProjectBeforeAppend);
  assert.equal(fifthAppend.history.revisions[4].revisionNumber, 5);
  assert.equal(fifthAppend.history.revisions[4].previousRevisionId, "dom-280-r4");

  const finalProject = JSON.parse(JSON.stringify(fifthAppend.project));
  assert.equal(finalProject.formatVersion, 2);
  const finalRestored = readProjectQuoteRevisionHistoryFromProjectFile(finalProject);
  assert.equal(finalRestored.status, "ready", finalRestored.diagnostics.join("; "));
  assert.deepEqual(finalRestored.history, fifthAppend.history);

  const finalHistory = finalRestored.history;
  assert.ok(finalHistory);
  assert.equal(finalHistory.schemaVersion, 1);
  assert.equal(finalHistory.projectId, projectId);
  assert.deepEqual(
    finalHistory.revisions.map(revision => revision.revisionId),
    ["dom-280-r1", "dom-280-r2", "dom-280-r3", "dom-280-r4", "dom-280-r5"]
  );
  assert.deepEqual(
    finalHistory.revisions.map(revision => revision.revisionNumber),
    [1, 2, 3, 4, 5]
  );
  assert.deepEqual(
    finalHistory.revisions.map(revision => revision.previousRevisionId),
    [null, "dom-280-r1", "dom-280-r2", "dom-280-r3", "dom-280-r4"]
  );
  assert.deepEqual(
    finalHistory.revisions.map(revision => revision.pricingSnapshot.materialCostBasis?.schemaVersion),
    [1, 2, 3, 3, 3]
  );
  assert.equal(finalHistory.revisions[0].sourceIntegrityVersion, undefined);
  assert.deepEqual(
    finalHistory.revisions.map(revision => revision.sourceIntegrityVersion),
    [undefined, 1, 1, 1, 1]
  );
  assert.deepEqual(finalHistory.revisions.slice(0, 3), history.revisions);

  for (const entry of [
    { index: 2, yieldPercent: 80 },
    { index: 3, yieldPercent: 70 },
    { index: 4, yieldPercent: 60 }
  ]) {
    const revision = finalHistory.revisions[entry.index];
    const basis = revision.pricingSnapshot.materialCostBasis;
    assert.equal(basis.schemaVersion, 3);
    assert.ok(basis.materialYield);
    assert.equal(basis.materialYield.inputs[0].yieldPercent, entry.yieldPercent);
    const panelLine = revision.pricingSnapshot.quoteSummary.costSummary.lines.find(
      line => line.category === "material" && line.unit === "m2"
    );
    assert.ok(panelLine);
    assert.equal(panelLine.quantity, basis.materialYield.summary.totalGrossAreaM2);
    assert.ok(basis.materialYield.summary.totalWasteAreaM2 > 0);
    assert.ok(Object.isFrozen(revision));
    assert.ok(Object.isFrozen(revision.pricingSnapshot));
    assert.ok(Object.isFrozen(basis.materialYield));
    assert.ok(Object.isFrozen(basis.materialYield.inputs));
    assert.ok(Object.isFrozen(basis.materialYield.summary.lines));
  }
  assert.ok(Object.isFrozen(finalHistory));
  assert.ok(Object.isFrozen(finalHistory.revisions));
});


test("DOM-281: project-restored quote comparisons preserve explicit yield assumptions and legacy unavailable states", () => {
  const projectId = "dom-281-project";
  const legacySnapshot = createNetConsumptionSnapshot();
  const yieldSnapshot80 = createNetConsumptionSnapshot(80);
  const yieldSnapshot60 = createNetConsumptionSnapshot(60);

  const first = appendRevision({
    schemaVersion: 1,
    projectId,
    revisions: []
  }, "dom-281-r1", "2026-11-30T10:00:00Z", legacySnapshot);
  const history = appendRevision(
    first,
    "dom-281-r2",
    "2026-11-30T11:00:00Z",
    yieldSnapshot80
  );

  const historyFile = serializeProjectQuoteRevisionHistoryFile(history);
  assert.equal(historyFile.status, "ready", historyFile.diagnostics.join("; "));
  assert.ok(historyFile.json);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(
    createEmptyProjectV2(projectId),
    historyFile.json
  );
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);

  const reopenedProject = JSON.parse(JSON.stringify(imported.project));
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(reopenedProject);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.deepEqual(restored.history, history);

  const appended = appendProjectQuoteRevisionToProjectFile(reopenedProject, {
    revisionId: "dom-281-r3",
    createdAt: "2026-11-30T12:00:00Z",
    pricingSnapshot: yieldSnapshot60
  });
  assert.equal(appended.status, "ready", appended.diagnostics.join("; "));
  assert.ok(appended.project);
  assert.ok(appended.history);

  const finalProject = JSON.parse(JSON.stringify(appended.project));
  const finalRestored = readProjectQuoteRevisionHistoryFromProjectFile(finalProject);
  assert.equal(finalRestored.status, "ready", finalRestored.diagnostics.join("; "));
  assert.deepEqual(finalRestored.history, appended.history);
  assert.deepEqual(
    finalRestored.history.revisions.map(revision => revision.pricingSnapshot.materialCostBasis?.schemaVersion),
    [1, 3, 3]
  );

  const legacyToYield = compareProjectQuoteRevisions(finalRestored.history, "dom-281-r1", "dom-281-r2");
  assert.equal(legacyToYield.status, "ready", legacyToYield.diagnostics.join("; "));
  assert.ok(legacyToYield.comparison?.materialYieldComparison);
  assert.deepEqual(legacyToYield.comparison.materialYieldComparison.from, {
    basis: "net-consumption",
    materialCostBasisSchemaVersion: 1,
    materialYield: null
  });
  assert.equal(legacyToYield.comparison.materialYieldComparison.to?.materialCostBasisSchemaVersion, 3);
  assert.equal(legacyToYield.comparison.materialYieldComparison.to?.materialYield?.inputs[0].yieldPercent, 80);
  assert.deepEqual(
    legacyToYield.comparison.materialYieldComparison.to?.materialYield,
    finalRestored.history.revisions[1].pricingSnapshot.materialCostBasis?.materialYield
  );

  const yieldToYield = compareProjectQuoteRevisions(finalRestored.history, "dom-281-r2", "dom-281-r3");
  assert.equal(yieldToYield.status, "ready", yieldToYield.diagnostics.join("; "));
  assert.ok(yieldToYield.comparison?.materialYieldComparison);
  assert.equal(yieldToYield.comparison.materialYieldComparison.from?.materialYield?.inputs[0].yieldPercent, 80);
  assert.equal(yieldToYield.comparison.materialYieldComparison.to?.materialYield?.inputs[0].yieldPercent, 60);
  assert.equal(yieldToYield.comparison.materialYieldComparison.to?.materialYield?.schemaVersion, 2);
  assert.equal(
    yieldToYield.comparison.materialYieldComparison.to?.materialYield?.summary.totalGrossAreaM2,
    finalRestored.history.revisions[2].pricingSnapshot.materialCostBasis?.materialYield?.summary.totalGrossAreaM2
  );
  assert.ok(Object.isFrozen(yieldToYield.comparison.materialYieldComparison));
  assert.ok(Object.isFrozen(yieldToYield.comparison.materialYieldComparison.to?.materialYield?.summary.lines));

  const serialized = serializeProjectQuoteRevisionComparisonFile(yieldToYield);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.json);
  const envelope = JSON.parse(serialized.json);
  assert.equal(envelope.schemaVersion, 6);
  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.deepEqual(parsed.comparison, yieldToYield.comparison);
  assert.equal(parsed.comparison.materialYieldComparison.to.materialYield.schemaVersion, 2);
  assert.equal(
    parsed.comparison.materialYieldComparison.to.materialYield.summary.lines[0].totalQuantity,
    yieldToYield.comparison.materialYieldComparison.to.materialYield.summary.lines[0].totalQuantity
  );

  const tamperedEnvelope = JSON.parse(serialized.json);
  tamperedEnvelope.comparison.materialYieldComparison.to.materialYield.summary.lines[0].grossAreaM2 += 0.1;
  const rejected = parseProjectQuoteRevisionComparisonFile(JSON.stringify(tamperedEnvelope));
  assert.equal(rejected.status, "blocked");
  assert.equal(rejected.comparison, null);

  const tamperedQuantityEnvelope = JSON.parse(serialized.json);
  const quantityLine = tamperedQuantityEnvelope.comparison.materialYieldComparison.to.materialYield.summary.lines[0];
  quantityLine.totalQuantity = quantityLine.partIds.length - 1;
  const rejectedQuantity = parseProjectQuoteRevisionComparisonFile(JSON.stringify(tamperedQuantityEnvelope));
  assert.equal(rejectedQuantity.status, "blocked");
  assert.equal(rejectedQuantity.comparison, null);
});


test("DOM-319 source-map audit exposes nested yield v2 quantity and keeps legacy v1 quantity unknown", () => {
  const projectId = "dom-319-yield-source-map";
  const legacySnapshot = createLegacyV1YieldSnapshot(createNetConsumptionSnapshot(80));
  const currentSnapshot = createNetConsumptionSnapshot(60);
  const append = (history, revisionId, createdAt, pricingSnapshot) => {
    const result = appendProjectQuoteRevision(history, { revisionId, createdAt, pricingSnapshot });
    assert.equal(result.status, "ready", result.diagnostics.join("; "));
    assert.ok(result.history);
    return result.history;
  };

  const first = append({
    schemaVersion: 1,
    projectId,
    revisions: []
  }, "dom-319-r1", "2026-12-02T07:00:00Z", legacySnapshot);
  const history = append(
    first,
    "dom-319-r2",
    "2026-12-02T07:10:00Z",
    currentSnapshot
  );
  const originalHistoryJson = JSON.stringify(history);

  const auditResult = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(auditResult.status, "ready", auditResult.diagnostics.join("; "));
  assert.ok(auditResult.audit);
  const [legacyAudit, currentAudit] = auditResult.audit.revisions;
  assert.ok(legacyAudit.materialYield);
  assert.ok(currentAudit.materialYield);
  assert.equal(legacyAudit.materialYield.schemaVersion, 1);
  assert.equal(currentAudit.materialYield.schemaVersion, 2);
  assert.deepEqual(legacyAudit.materialYield, legacySnapshot.materialCostBasis.materialYield);
  assert.deepEqual(currentAudit.materialYield, currentSnapshot.materialCostBasis.materialYield);

  const legacyLine = legacyAudit.materialYield.summary.lines[0];
  const currentLine = currentAudit.materialYield.summary.lines[0];
  assert.equal(Object.hasOwn(legacyLine, "totalQuantity"), false);
  assert.deepEqual(legacyLine.partIds, currentLine.partIds);
  const currentConsumption = calculateProjectMaterialConsumptionSummary(productionReport.result);
  const currentGroup = currentConsumption.find(group =>
    group.materialId === currentLine.materialId && group.thicknessMm === currentLine.thicknessMm
  );
  assert.ok(currentGroup);
  assert.equal(currentLine.totalQuantity, currentGroup.totalQuantity);
  assert.ok(Object.isFrozen(currentAudit.materialYield));
  assert.ok(Object.isFrozen(currentLine.partIds));

  const quoteComparison = compareProjectQuoteRevisions(history, "dom-319-r1", "dom-319-r2");
  assert.equal(quoteComparison.status, "ready", quoteComparison.diagnostics.join("; "));
  assert.ok(quoteComparison.comparison?.materialYieldComparison);
  const fromYield = quoteComparison.comparison.materialYieldComparison.from?.materialYield;
  const toYield = quoteComparison.comparison.materialYieldComparison.to?.materialYield;
  assert.ok(fromYield);
  assert.ok(toYield);
  assert.equal(fromYield.schemaVersion, 1);
  assert.equal(Object.hasOwn(fromYield.summary.lines[0], "totalQuantity"), false);
  assert.equal(toYield.schemaVersion, 2);
  assert.equal(toYield.summary.lines[0].totalQuantity, currentGroup.totalQuantity);

  const quoteFile = serializeProjectQuoteRevisionComparisonFile(quoteComparison);
  assert.equal(quoteFile.status, "ready", quoteFile.diagnostics.join("; "));
  assert.ok(quoteFile.json);
  const parsedQuoteFile = parseProjectQuoteRevisionComparisonFile(quoteFile.json);
  assert.equal(parsedQuoteFile.status, "ready", parsedQuoteFile.diagnostics.join("; "));
  assert.deepEqual(parsedQuoteFile.comparison, quoteComparison.comparison);
  assert.equal(
    parsedQuoteFile.comparison.materialYieldComparison.to.materialYield.summary.lines[0].totalQuantity,
    currentGroup.totalQuantity
  );

  const sourceMapComparison = compareProjectQuoteRevisionSourceMaps(history, "dom-319-r1", "dom-319-r2");
  assert.equal(sourceMapComparison.status, "ready", sourceMapComparison.diagnostics.join("; "));
  assert.ok(sourceMapComparison.comparison);
  assert.equal(Object.hasOwn(sourceMapComparison.comparison, "materialYieldComparison"), false);
  const sourceMapFile = serializeProjectQuoteRevisionSourceMapComparisonFile(sourceMapComparison);
  assert.equal(sourceMapFile.status, "ready", sourceMapFile.diagnostics.join("; "));
  assert.ok(sourceMapFile.json);
  const parsedSourceMapFile = parseProjectQuoteRevisionSourceMapComparisonFile(sourceMapFile.json);
  assert.equal(parsedSourceMapFile.status, "ready", parsedSourceMapFile.diagnostics.join("; "));
  assert.deepEqual(parsedSourceMapFile.comparison, sourceMapComparison.comparison);
  assert.equal(Object.hasOwn(parsedSourceMapFile.comparison, "materialYieldComparison"), false);
  assert.equal(JSON.stringify(history), originalHistoryJson);
});


test("DOM-321: v6 yield-group deltas survive standalone history import and project-v2 restore", () => {
  const projectId = "dom-321-project";
  const legacySnapshot = createLegacyV1YieldSnapshot(createNetConsumptionSnapshot(80));
  const currentSnapshot = createNetConsumptionSnapshot(60);
  const first = appendRevision({
    schemaVersion: 1,
    projectId,
    revisions: []
  }, "dom-321-r1", "2026-12-02T11:00:00Z", legacySnapshot);
  const history = appendRevision(
    first,
    "dom-321-r2",
    "2026-12-02T11:10:00Z",
    currentSnapshot
  );
  const originalHistoryJson = JSON.stringify(history);

  const sourceComparison = compareProjectQuoteRevisions(history, "dom-321-r1", "dom-321-r2");
  assert.equal(sourceComparison.status, "ready", sourceComparison.diagnostics.join("; "));
  assert.ok(sourceComparison.comparison?.materialYieldComparison);
  const sourceGroupChanges = sourceComparison.comparison.materialYieldComparison.groupChanges;
  assert.equal(sourceGroupChanges.length, 1);
  const sourceChange = sourceGroupChanges[0];
  assert.equal(sourceChange.groupId, "mdf-18@18");
  assert.equal(sourceChange.type, "changed");
  assert.ok(sourceChange.changedFields.includes("totalQuantityAvailability"));
  assert.equal(sourceChange.totalQuantityDelta, null);
  assert.equal(Object.hasOwn(sourceChange.from, "totalQuantity"), false);
  assert.equal(Object.hasOwn(sourceChange.to, "totalQuantity"), true);

  const historyFile = serializeProjectQuoteRevisionHistoryFile(history);
  assert.equal(historyFile.status, "ready", historyFile.diagnostics.join("; "));
  assert.ok(historyFile.json);
  const parsedHistory = parseProjectQuoteRevisionHistoryFile(historyFile.json);
  assert.equal(parsedHistory.status, "ready", parsedHistory.diagnostics.join("; "));
  assert.deepEqual(parsedHistory.history, history);

  const imported = importProjectQuoteRevisionHistoryFileIntoProject(
    createEmptyProjectV2(projectId),
    historyFile.json
  );
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);
  const reopenedProject = JSON.parse(JSON.stringify(imported.project));
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(reopenedProject);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.deepEqual(restored.history, parsedHistory.history);

  const restoredComparison = compareProjectQuoteRevisions(
    restored.history,
    "dom-321-r1",
    "dom-321-r2"
  );
  assert.equal(restoredComparison.status, "ready", restoredComparison.diagnostics.join("; "));
  assert.deepEqual(
    restoredComparison.comparison.materialYieldComparison.groupChanges,
    sourceGroupChanges
  );

  const comparisonFile = serializeProjectQuoteRevisionComparisonFile(restoredComparison);
  assert.equal(comparisonFile.status, "ready", comparisonFile.diagnostics.join("; "));
  assert.ok(comparisonFile.json);
  const comparisonEnvelope = JSON.parse(comparisonFile.json);
  assert.equal(comparisonEnvelope.schemaVersion, 6);
  const parsedComparison = parseProjectQuoteRevisionComparisonFile(comparisonFile.json);
  assert.equal(parsedComparison.status, "ready", parsedComparison.diagnostics.join("; "));
  assert.deepEqual(
    parsedComparison.comparison.materialYieldComparison.groupChanges,
    sourceGroupChanges
  );
  assert.equal(
    parsedComparison.comparison.materialYieldComparison.groupChanges[0].totalQuantityDelta,
    null
  );
  assert.equal(
    Object.hasOwn(parsedComparison.comparison.materialYieldComparison.groupChanges[0].from, "totalQuantity"),
    false
  );
  assert.equal(JSON.stringify(history), originalHistoryJson);
});
