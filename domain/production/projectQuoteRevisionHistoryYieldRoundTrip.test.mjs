import assert from "node:assert/strict";
import test from "node:test";

import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { calculateCabinetProjectProductionWithDiagnostics } from "./projectProduction.ts";
import { createProjectQuotePricingSnapshot } from "./projectQuotePricingSnapshot.ts";
import {
  appendProjectQuoteRevision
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

test("DOM-278: standalone quote-history v1 preserves nested material-cost-basis v1/v2/v3 and project reopen", () => {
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
