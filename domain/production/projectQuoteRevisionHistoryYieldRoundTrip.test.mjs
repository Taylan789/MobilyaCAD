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
  importProjectQuoteRevisionHistoryFileIntoProject,
  readProjectQuoteRevisionHistoryFromProjectFile
} from "./projectQuoteRevisionProjectFile.ts";
import {
  parseProjectQuoteRevisionHistoryFile,
  PROJECT_QUOTE_REVISION_FILE_TYPE,
  serializeProjectQuoteRevisionHistoryFile
} from "./projectQuoteRevisionFile.ts";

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
  assert.equal(savedYield.inputs[0].yieldPercent, 80);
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
