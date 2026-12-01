import assert from "node:assert/strict";
import test from "node:test";

import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { calculateCabinetProjectProductionWithDiagnostics } from "./projectProduction.ts";
import { createProjectQuotePricingSnapshot } from "./projectQuotePricingSnapshot.ts";
import {
  calculateProjectQuoteRevisionSourceIntegrityAudit,
  calculateProjectQuoteRevisionSourceMapAudit,
  compareProjectQuoteRevisions,
  validateProjectQuoteRevisionHistory
} from "./projectQuoteRevision.ts";
import {
  PROJECT_QUOTE_REVISION_HISTORY_FILE_MAX_BYTES,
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
  BODY_PANEL_GROUPS.map((group) => [group, { ...noBanding }])
);

const productionReport = calculateCabinetProjectProductionWithDiagnostics({
  schemaVersion: 1,
  furniture: [{
    schemaVersion: 1,
    furniture: {
      id: "dom-082-cabinet",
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
  }]
});

function createSnapshot({ quotedOn, materialPriceMinor, materialPriceSource, catalogVersion, laborPriceMinor, laborPriceSource, tariffVersion }) {
  const result = createProjectQuotePricingSnapshot({
    quotedOn,
    productionReport,
    consumptionPriceTable: [{
      resourceType: "material",
      resourceId: "mdf-18",
      unit: "m2",
      unitPriceMinor: materialPriceMinor,
      currencyCode: "TRY",
      sourceReference: materialPriceSource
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
      unitPriceMinor: laborPriceMinor,
      currencyCode: "TRY",
      sourceReference: laborPriceSource
    }],
    consumptionPriceList: {
      catalogId: "workshop-materials",
      version: catalogVersion,
      effectiveFrom: "2026-11-01"
    },
    laborOperationTariffList: {
      catalogId: "workshop-labor",
      version: tariffVersion,
      effectiveFrom: "2026-11-01"
    }
  });
  assert.equal(result.status, "ready", result.diagnostics.join(" | "));
  assert.ok(result.snapshot);
  return result.snapshot;
}

const firstSnapshot = createSnapshot({
  quotedOn: "2026-11-20",
  materialPriceMinor: 1250,
  materialPriceSource: "materials-price-list:r1",
  catalogVersion: "2026-11-r1",
  laborPriceMinor: 2400,
  laborPriceSource: "labor-tariff:r1",
  tariffVersion: "labor-2026-11-r1"
});
const secondSnapshot = createSnapshot({
  quotedOn: "2026-11-21",
  materialPriceMinor: 1800,
  materialPriceSource: "materials-price-list:r2",
  catalogVersion: "2026-11-r2",
  laborPriceMinor: 3000,
  laborPriceSource: "labor-tariff:r2",
  tariffVersion: "labor-2026-11-r2"
});

const projectId = "dom-082-project";
const sourceHistory = {
  projectId,
  revisions: [{
    schemaVersion: 1,
    sourceIntegrityVersion: 1,
    projectId,
    revisionId: "quote-r1",
    revisionNumber: 1,
    createdAt: "2026-11-20T08:00:00Z",
    previousRevisionId: null,
    pricingSnapshot: firstSnapshot
  }, {
    schemaVersion: 1,
    sourceIntegrityVersion: 1,
    projectId,
    revisionId: "quote-r2",
    revisionNumber: 2,
    createdAt: "2026-11-21T08:00:00Z",
    previousRevisionId: "quote-r1",
    pricingSnapshot: secondSnapshot
  }]
};

test("DOM-082 two-revision standalone history round-trip preserves chain and pricing/source snapshots exactly", () => {
  const validated = validateProjectQuoteRevisionHistory(sourceHistory);
  assert.equal(validated.status, "ready", validated.diagnostics.join(" | "));
  assert.ok(validated.history);

  const exported = serializeProjectQuoteRevisionHistoryFile(validated.history);
  assert.equal(exported.status, "ready", exported.diagnostics.join(" | "));
  assert.ok(exported.json);

  const imported = parseProjectQuoteRevisionHistoryFile(exported.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join(" | "));
  assert.ok(imported.history);
  assert.deepEqual(imported.history, validated.history);

  assert.deepEqual(imported.history.revisions.map((revision) => ({
    revisionId: revision.revisionId,
    revisionNumber: revision.revisionNumber,
    createdAt: revision.createdAt,
    previousRevisionId: revision.previousRevisionId,
    sourceIntegrityVersion: revision.sourceIntegrityVersion
  })), [{
    revisionId: "quote-r1",
    revisionNumber: 1,
    createdAt: "2026-11-20T08:00:00Z",
    previousRevisionId: null,
    sourceIntegrityVersion: 1
  }, {
    revisionId: "quote-r2",
    revisionNumber: 2,
    createdAt: "2026-11-21T08:00:00Z",
    previousRevisionId: "quote-r1",
    sourceIntegrityVersion: 1
  }]);

  for (const [index, expectedSnapshot] of [firstSnapshot, secondSnapshot].entries()) {
    const revision = imported.history.revisions[index];
    assert.deepEqual(revision.pricingSnapshot, expectedSnapshot);
    assert.equal(
      revision.pricingSnapshot.consumptionPriceList?.version,
      expectedSnapshot.consumptionPriceList?.version
    );
    const materialSource = revision.pricingSnapshot.quoteSummary.lineSources.find((source) => source.resourceType === "material");
    assert.ok(materialSource);
    assert.equal(materialSource.resourceId, "mdf-18");
    assert.equal(materialSource.unit, "m2");
    assert.ok(materialSource.sourcePartIds.length > 0);
    const materialLine = revision.pricingSnapshot.quoteSummary.costSummary?.lines.find((line) => line.id === materialSource.costLineId);
    assert.ok(materialLine);
    assert.equal(materialLine.sourceReference, index === 0 ? "materials-price-list:r1" : "materials-price-list:r2");
  }

  const firstTotal = imported.history.revisions[0].pricingSnapshot.quoteSummary.costSummary?.grandTotalMinor;
  const secondTotal = imported.history.revisions[1].pricingSnapshot.quoteSummary.costSummary?.grandTotalMinor;
  assert.equal(firstTotal, firstSnapshot.quoteSummary.costSummary?.grandTotalMinor);
  assert.equal(secondTotal, secondSnapshot.quoteSummary.costSummary?.grandTotalMinor);
  assert.notEqual(firstTotal, secondTotal);

  const reexported = serializeProjectQuoteRevisionHistoryFile(imported.history);
  assert.equal(reexported.status, "ready");
  assert.equal(reexported.json, exported.json);
});
test("DOM-083 project-v2 embedded history and standalone export preserve the same two-revision chain", () => {
  const projectFile = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: []
  };
  const originalProjectFile = structuredClone(projectFile);

  const firstAppend = appendProjectQuoteRevisionToProjectFile(projectFile, {
    revisionId: "quote-r1",
    createdAt: "2026-11-20T08:00:00Z",
    pricingSnapshot: firstSnapshot
  });
  assert.equal(firstAppend.status, "ready", firstAppend.diagnostics.join(" | "));
  assert.ok(firstAppend.project);

  const secondAppend = appendProjectQuoteRevisionToProjectFile(firstAppend.project, {
    revisionId: "quote-r2",
    createdAt: "2026-11-21T08:00:00Z",
    pricingSnapshot: secondSnapshot
  });
  assert.equal(secondAppend.status, "ready", secondAppend.diagnostics.join(" | "));
  assert.ok(secondAppend.project);

  const embedded = readProjectQuoteRevisionHistoryFromProjectFile(secondAppend.project);
  assert.equal(embedded.status, "ready", embedded.diagnostics.join(" | "));
  assert.ok(embedded.history);
  const expected = validateProjectQuoteRevisionHistory(sourceHistory);
  assert.equal(expected.status, "ready", expected.diagnostics.join(" | "));
  assert.ok(expected.history);
  assert.deepEqual(embedded.history, expected.history);
  assert.deepEqual(projectFile, originalProjectFile);
  assert.equal(secondAppend.project.formatVersion, 2);
  assert.equal(secondAppend.project.projectId, projectId);

  const embeddedExport = serializeProjectQuoteRevisionHistoryFile(embedded.history);
  const standaloneExport = serializeProjectQuoteRevisionHistoryFile(expected.history);
  assert.equal(embeddedExport.status, "ready");
  assert.equal(standaloneExport.status, "ready");
  assert.ok(embeddedExport.json);
  assert.ok(standaloneExport.json);
  assert.equal(embeddedExport.json, standaloneExport.json);

  const embeddedImport = parseProjectQuoteRevisionHistoryFile(embeddedExport.json);
  const standaloneImport = parseProjectQuoteRevisionHistoryFile(standaloneExport.json);
  assert.equal(embeddedImport.status, "ready", embeddedImport.diagnostics.join(" | "));
  assert.equal(standaloneImport.status, "ready", standaloneImport.diagnostics.join(" | "));
  assert.ok(embeddedImport.history);
  assert.ok(standaloneImport.history);
  assert.deepEqual(embeddedImport.history, standaloneImport.history);
});



test("DOM-266: zero-Part quote history survives standalone JSON import into an empty project v2 and a later append", () => {
  const emptyProductionReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: []
  });
  const emptySnapshotResult = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport: emptyProductionReport,
    consumptionPriceTable: [],
    workItems: [],
    tariffTable: [],
    consumptionPriceList: null,
    laborOperationTariffList: null,
    quoteAdjustments: [{
      id: "dom-266-adjustment",
      category: "waste",
      description: "DOM-266 test fixture",
      quantity: 1,
      unit: "adet",
      unitPriceMinor: 1000,
      currencyCode: "TRY",
      sourceReference: "dom-266:test"
    }]
  });
  assert.equal(emptySnapshotResult.status, "ready", emptySnapshotResult.diagnostics.join(" | "));
  assert.ok(emptySnapshotResult.snapshot);

  const createZeroPartSnapshot = ({ quotedOn, sheetCount, pricePerSheetMinor }) => {
    const snapshot = structuredClone(emptySnapshotResult.snapshot);
    const baseCost = snapshot.quoteSummary.costSummary;
    assert.ok(baseCost);
    const stockSheetCostMinor = sheetCount * pricePerSheetMinor;
    const edgeBandingCostMinor = baseCost.categoryTotalsMinor.material;
    const materialCategoryTotalMinor = edgeBandingCostMinor + stockSheetCostMinor;

    snapshot.quotedOn = quotedOn;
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
        sourceReference: "operator:dom-266-zero-part"
      }]
    };
    return snapshot;
  };

  const projectId = "dom-266-project";
  const emptyProject = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: []
  };
  const originalProjectJson = JSON.stringify(emptyProject);

  const first = appendProjectQuoteRevisionToProjectFile(emptyProject, {
    revisionId: "quote-r1",
    createdAt: "2026-11-30T05:00:00+03:00",
    pricingSnapshot: createZeroPartSnapshot({
      quotedOn: "2026-11-28",
      sheetCount: 2,
      pricePerSheetMinor: 6200
    })
  });
  assert.equal(first.status, "ready", first.diagnostics.join(" | "));
  assert.ok(first.project);

  const second = appendProjectQuoteRevisionToProjectFile(first.project, {
    revisionId: "quote-r2",
    createdAt: "2026-11-30T05:10:00+03:00",
    pricingSnapshot: createZeroPartSnapshot({
      quotedOn: "2026-11-29",
      sheetCount: 3,
      pricePerSheetMinor: 6400
    })
  });
  assert.equal(second.status, "ready", second.diagnostics.join(" | "));
  assert.ok(second.project);

  const embedded = readProjectQuoteRevisionHistoryFromProjectFile(second.project);
  assert.equal(embedded.status, "ready", embedded.diagnostics.join(" | "));
  assert.ok(embedded.history);
  assert.deepEqual(emptyProject, JSON.parse(originalProjectJson));

  const exported = serializeProjectQuoteRevisionHistoryFile(embedded.history);
  assert.equal(exported.status, "ready", exported.diagnostics.join(" | "));
  assert.ok(exported.json);
  assert.equal(JSON.parse(exported.json).schemaVersion, 1);

  const parsed = parseProjectQuoteRevisionHistoryFile(exported.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join(" | "));
  assert.ok(parsed.history);
  assert.deepEqual(parsed.history, embedded.history);

  const restoredProject = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: []
  };
  const restoredProjectBeforeImport = JSON.stringify(restoredProject);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(restoredProject, exported.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join(" | "));
  assert.ok(imported.project);
  assert.ok(imported.history);
  assert.deepEqual(imported.history, parsed.history);
  assert.equal(JSON.stringify(restoredProject), restoredProjectBeforeImport, "standalone import must not mutate the target project");

  const savedRestoredProject = JSON.parse(JSON.stringify(imported.project));
  const reopened = readProjectQuoteRevisionHistoryFromProjectFile(savedRestoredProject);
  assert.equal(reopened.status, "ready", reopened.diagnostics.join(" | "));
  assert.deepEqual(reopened.history, imported.history);

  const comparison = compareProjectQuoteRevisions(reopened.history, "quote-r1", "quote-r2");
  assert.equal(comparison.status, "ready", comparison.diagnostics.join(" | "));
  assert.ok(comparison.comparison);
  const groupComparison = comparison.comparison.stockSheetGroupComparison;
  assert.ok(groupComparison);
  assert.deepEqual(groupComparison.stockSheetPartCounts, {
    fromPartCount: 0,
    toPartCount: 0,
    addedPartCount: 0,
    removedPartCount: 0,
    movedPartCount: 0,
    unchangedPartCount: 0
  });
  assert.deepEqual(groupComparison.stockSheetPartChanges, []);
  assert.equal(groupComparison.stockSheetCostDeltaMinor, 6400 * 3 - 6200 * 2);
  assert.equal(groupComparison.groupChanges.length, 1);
  assert.deepEqual(groupComparison.groupChanges[0].from.sourcePartIds, []);
  assert.deepEqual(groupComparison.groupChanges[0].to.sourcePartIds, []);

  const third = appendProjectQuoteRevisionToProjectFile(savedRestoredProject, {
    revisionId: "quote-r3",
    createdAt: "2026-11-30T05:20:00+03:00",
    pricingSnapshot: createZeroPartSnapshot({
      quotedOn: "2026-11-30",
      sheetCount: 1,
      pricePerSheetMinor: 7000
    })
  });
  assert.equal(third.status, "ready", third.diagnostics.join(" | "));
  assert.ok(third.project);
  const reloadedProject = JSON.parse(JSON.stringify(third.project));
  const reloaded = readProjectQuoteRevisionHistoryFromProjectFile(reloadedProject);
  assert.equal(reloaded.status, "ready", reloaded.diagnostics.join(" | "));
  assert.deepEqual(reloaded.history, third.history);
  assert.equal(reloaded.history?.revisions.length, 3);
  assert.deepEqual(
    reloaded.history?.revisions.map(revision => revision.previousRevisionId),
    [null, "quote-r1", "quote-r2"]
  );
  assert.equal(
    reloaded.history?.revisions[2].pricingSnapshot.materialCostBasis.stockSheetGroups[0].stockSheetCostMinor,
    7000
  );

  const tamperedEnvelope = JSON.parse(exported.json);
  tamperedEnvelope.history.revisions[1].pricingSnapshot.materialCostBasis.stockSheetGroups[0].stockSheetCostMinor += 1;
  const tamperedJson = JSON.stringify(tamperedEnvelope);
  const tamperedParse = parseProjectQuoteRevisionHistoryFile(tamperedJson);
  assert.equal(tamperedParse.status, "blocked");
  assert.equal(tamperedParse.history, null);
  const tamperedImport = importProjectQuoteRevisionHistoryFileIntoProject(restoredProject, tamperedJson);
  assert.equal(tamperedImport.status, "blocked");
  assert.equal(tamperedImport.project, null);
  assert.equal(JSON.stringify(restoredProject), restoredProjectBeforeImport);
});


test("DOM-267: multiple zero-Part stock-sheet groups keep deterministic order and reconciled costs across standalone import and project-v2 restore", () => {
  const emptyProductionReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: []
  });
  const emptySnapshotResult = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport: emptyProductionReport,
    consumptionPriceTable: [],
    workItems: [],
    tariffTable: [],
    consumptionPriceList: null,
    laborOperationTariffList: null,
    quoteAdjustments: [{
      id: "dom-267-adjustment",
      category: "waste",
      description: "DOM-267 test fixture",
      quantity: 1,
      unit: "adet",
      unitPriceMinor: 1000,
      currencyCode: "TRY",
      sourceReference: "dom-267:test"
    }]
  });
  assert.equal(emptySnapshotResult.status, "ready", emptySnapshotResult.diagnostics.join(" | "));
  assert.ok(emptySnapshotResult.snapshot);

  const createZeroPartSnapshot = ({ quotedOn, groupValues }) => {
    const snapshot = structuredClone(emptySnapshotResult.snapshot);
    const baseCost = snapshot.quoteSummary.costSummary;
    assert.ok(baseCost);

    const stockSheetGroups = groupValues.map((group) => {
      const thicknessTicks = Math.round(group.thicknessMm * 10);
      const stockSheetCostMinor = group.sheetCount * group.pricePerSheetMinor;
      return {
        groupId: JSON.stringify([group.materialId, thicknessTicks]),
        materialId: group.materialId,
        thicknessMm: group.thicknessMm,
        sourcePartIds: [],
        sheetCount: group.sheetCount,
        pricePerSheetMinor: group.pricePerSheetMinor,
        stockSheetCostMinor,
        currencyCode: "TRY",
        sourceReference: group.sourceReference
      };
    }).sort((left, right) => left.groupId < right.groupId ? -1 : left.groupId > right.groupId ? 1 : 0);

    const panelMaterialCostMinor = stockSheetGroups.reduce(
      (total, group) => total + group.stockSheetCostMinor,
      0
    );
    const edgeBandingCostMinor = baseCost.categoryTotalsMinor.material;
    const materialCategoryTotalMinor = panelMaterialCostMinor + edgeBandingCostMinor;

    snapshot.quotedOn = quotedOn;
    snapshot.schemaVersion = 2;
    snapshot.materialCostBasis = {
      schemaVersion: 2,
      basis: "stock-sheet-purchase",
      currencyCode: "TRY",
      panelMaterialCostMinor,
      edgeBandingCostMinor,
      materialCategoryTotalMinor,
      categoryTotalsMinor: {
        ...baseCost.categoryTotalsMinor,
        material: materialCategoryTotalMinor
      },
      grandTotalMinor: baseCost.grandTotalMinor + panelMaterialCostMinor,
      materialSourceCount: stockSheetGroups.length,
      sourcePartIds: [],
      stockSheetGroups
    };
    return snapshot;
  };

  const projectId = "dom-267-project";
  const emptyProject = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: []
  };
  const originalProjectJson = JSON.stringify(emptyProject);

  const first = appendProjectQuoteRevisionToProjectFile(emptyProject, {
    revisionId: "quote-r1",
    createdAt: "2026-11-30T06:00:00+03:00",
    pricingSnapshot: createZeroPartSnapshot({
      quotedOn: "2026-11-28",
      groupValues: [
        {
          materialId: "plywood-12",
          thicknessMm: 12,
          sheetCount: 1,
          pricePerSheetMinor: 8500,
          sourceReference: "operator:dom-267-plywood"
        },
        {
          materialId: "mdf-18",
          thicknessMm: 18,
          sheetCount: 2,
          pricePerSheetMinor: 6200,
          sourceReference: "operator:dom-267-mdf"
        }
      ]
    })
  });
  assert.equal(first.status, "ready", first.diagnostics.join(" | "));
  assert.ok(first.project);

  const second = appendProjectQuoteRevisionToProjectFile(first.project, {
    revisionId: "quote-r2",
    createdAt: "2026-11-30T06:10:00+03:00",
    pricingSnapshot: createZeroPartSnapshot({
      quotedOn: "2026-11-29",
      groupValues: [
        {
          materialId: "mdf-18",
          thicknessMm: 18,
          sheetCount: 3,
          pricePerSheetMinor: 6400,
          sourceReference: "operator:dom-267-mdf"
        },
        {
          materialId: "plywood-12",
          thicknessMm: 12,
          sheetCount: 2,
          pricePerSheetMinor: 8300,
          sourceReference: "operator:dom-267-plywood"
        }
      ]
    })
  });
  assert.equal(second.status, "ready", second.diagnostics.join(" | "));
  assert.ok(second.project);

  const embedded = readProjectQuoteRevisionHistoryFromProjectFile(second.project);
  assert.equal(embedded.status, "ready", embedded.diagnostics.join(" | "));
  assert.ok(embedded.history);
  assert.equal(JSON.stringify(emptyProject), originalProjectJson);

  const exported = serializeProjectQuoteRevisionHistoryFile(embedded.history);
  assert.equal(exported.status, "ready", exported.diagnostics.join(" | "));
  assert.ok(exported.json);
  assert.equal(JSON.parse(exported.json).schemaVersion, 1);

  const parsed = parseProjectQuoteRevisionHistoryFile(exported.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join(" | "));
  assert.ok(parsed.history);
  assert.deepEqual(parsed.history, embedded.history);

  const restoredProject = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: []
  };
  const restoredProjectBeforeImport = JSON.stringify(restoredProject);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(restoredProject, exported.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join(" | "));
  assert.ok(imported.project);
  assert.ok(imported.history);
  assert.deepEqual(imported.history, parsed.history);
  assert.equal(JSON.stringify(restoredProject), restoredProjectBeforeImport);

  const savedRestoredProject = JSON.parse(JSON.stringify(imported.project));
  const reopened = readProjectQuoteRevisionHistoryFromProjectFile(savedRestoredProject);
  assert.equal(reopened.status, "ready", reopened.diagnostics.join(" | "));
  assert.deepEqual(reopened.history, imported.history);

  const reexported = serializeProjectQuoteRevisionHistoryFile(reopened.history);
  assert.equal(reexported.status, "ready", reexported.diagnostics.join(" | "));
  assert.equal(reexported.json, exported.json);

  const expectedGroupIds = [
    JSON.stringify(["mdf-18", 180]),
    JSON.stringify(["plywood-12", 120])
  ];
  const expectedRevisionTotals = [
    { panelCost: 20900, sheetCount: 3, groupCosts: [12400, 8500] },
    { panelCost: 35800, sheetCount: 5, groupCosts: [19200, 16600] }
  ];

  for (const [index, revision] of reopened.history.revisions.entries()) {
    const basis = revision.pricingSnapshot.materialCostBasis;
    assert.equal(basis.schemaVersion, 2);
    assert.equal(basis.basis, "stock-sheet-purchase");
    assert.equal(basis.materialSourceCount, 2);
    assert.deepEqual(basis.sourcePartIds, []);
    assert.deepEqual(
      basis.stockSheetGroups.map((group) => group.groupId),
      expectedGroupIds
    );
    assert.deepEqual(
      basis.stockSheetGroups.map((group) => group.sourcePartIds),
      [[], []]
    );
    assert.deepEqual(
      basis.stockSheetGroups.map((group) => group.stockSheetCostMinor),
      expectedRevisionTotals[index].groupCosts
    );
    assert.equal(
      basis.stockSheetGroups.reduce((total, group) => total + group.stockSheetCostMinor, 0),
      basis.panelMaterialCostMinor
    );
    assert.equal(basis.panelMaterialCostMinor, expectedRevisionTotals[index].panelCost);
    assert.equal(
      basis.stockSheetGroups.reduce((total, group) => total + group.sheetCount, 0),
      expectedRevisionTotals[index].sheetCount
    );
    for (const group of basis.stockSheetGroups) {
      assert.equal(group.sheetCount * group.pricePerSheetMinor, group.stockSheetCostMinor);
    }
    assert.equal(
      basis.panelMaterialCostMinor + basis.edgeBandingCostMinor,
      basis.materialCategoryTotalMinor
    );
    assert.equal(basis.categoryTotalsMinor.material, basis.materialCategoryTotalMinor);
    assert.equal(
      Object.values(basis.categoryTotalsMinor).reduce((total, amount) => total + amount, 0),
      basis.grandTotalMinor
    );
  }

  const comparisonResult = compareProjectQuoteRevisions(reopened.history, "quote-r1", "quote-r2");
  assert.equal(comparisonResult.status, "ready", comparisonResult.diagnostics.join(" | "));
  assert.ok(comparisonResult.comparison);
  const groupComparison = comparisonResult.comparison.stockSheetGroupComparison;
  assert.ok(groupComparison);

  assert.deepEqual(groupComparison.groupCounts, {
    addedGroupCount: 0,
    removedGroupCount: 0,
    changedGroupCount: 2,
    unchangedGroupCount: 0
  });
  assert.deepEqual(
    groupComparison.groupChanges.map((change) => change.groupId),
    expectedGroupIds
  );
  assert.deepEqual(
    groupComparison.groupChanges.map((change) => change.changedFields),
    [
      ["sheetCount", "pricePerSheetMinor", "stockSheetCostMinor"],
      ["sheetCount", "pricePerSheetMinor", "stockSheetCostMinor"]
    ]
  );
  assert.deepEqual(groupComparison.stockSheetPartCounts, {
    fromPartCount: 0,
    toPartCount: 0,
    addedPartCount: 0,
    removedPartCount: 0,
    movedPartCount: 0,
    unchangedPartCount: 0
  });
  assert.deepEqual(groupComparison.stockSheetPartChanges, []);
  assert.equal(groupComparison.stockSheetManifestComparison.status, "comparable");
  assert.deepEqual(groupComparison.stockSheetManifestComparison.counts, {
    fromPartCount: 0,
    toPartCount: 0,
    addedPartCount: 0,
    removedPartCount: 0,
    unchangedPartCount: 0
  });
  assert.deepEqual(groupComparison.stockSheetManifestComparison.changes, []);
  assert.equal(groupComparison.fromStockSheetCostMinor, 20900);
  assert.equal(groupComparison.toStockSheetCostMinor, 35800);
  assert.equal(groupComparison.stockSheetCostDeltaMinor, 14900);
  assert.equal(groupComparison.fromSheetCount, 3);
  assert.equal(groupComparison.toSheetCount, 5);
  assert.equal(groupComparison.sheetCountDelta, 2);
  assert.equal(groupComparison.materialCategoryDeltaMinor, 14900);
  assert.equal(groupComparison.grandTotalDeltaMinor, 14900);
  assert.equal(groupComparison.categoryDeltasMinor.material, 14900);
});


test("DOM-268: multi-group stock-sheet comparisons classify unchanged, changed, added and removed groups without inventing Part ownership", () => {
  const emptyProductionReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: []
  });
  const emptySnapshotResult = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport: emptyProductionReport,
    consumptionPriceTable: [],
    workItems: [],
    tariffTable: [],
    consumptionPriceList: null,
    laborOperationTariffList: null,
    quoteAdjustments: [{
      id: "dom-268-adjustment",
      category: "waste",
      description: "DOM-268 test fixture",
      quantity: 1,
      unit: "adet",
      unitPriceMinor: 1000,
      currencyCode: "TRY",
      sourceReference: "dom-268:test"
    }]
  });
  assert.equal(emptySnapshotResult.status, "ready", emptySnapshotResult.diagnostics.join(" | "));
  assert.ok(emptySnapshotResult.snapshot);

  const createZeroPartSnapshot = ({ quotedOn, groups }) => {
    const snapshot = structuredClone(emptySnapshotResult.snapshot);
    const baseCost = snapshot.quoteSummary.costSummary;
    assert.ok(baseCost);

    const stockSheetGroups = groups.map((group) => {
      const stockSheetCostMinor = group.sheetCount * group.pricePerSheetMinor;
      return {
        groupId: JSON.stringify([group.materialId, Math.round(group.thicknessMm * 10)]),
        materialId: group.materialId,
        thicknessMm: group.thicknessMm,
        sourcePartIds: [],
        sheetCount: group.sheetCount,
        pricePerSheetMinor: group.pricePerSheetMinor,
        stockSheetCostMinor,
        currencyCode: "TRY",
        sourceReference: group.sourceReference
      };
    }).sort((left, right) => left.groupId < right.groupId ? -1 : left.groupId > right.groupId ? 1 : 0);

    const panelMaterialCostMinor = stockSheetGroups.reduce(
      (total, group) => total + group.stockSheetCostMinor,
      0
    );
    const edgeBandingCostMinor = baseCost.categoryTotalsMinor.material;
    const materialCategoryTotalMinor = panelMaterialCostMinor + edgeBandingCostMinor;

    snapshot.quotedOn = quotedOn;
    snapshot.schemaVersion = 2;
    snapshot.materialCostBasis = {
      schemaVersion: 2,
      basis: "stock-sheet-purchase",
      currencyCode: "TRY",
      panelMaterialCostMinor,
      edgeBandingCostMinor,
      materialCategoryTotalMinor,
      categoryTotalsMinor: {
        ...baseCost.categoryTotalsMinor,
        material: materialCategoryTotalMinor
      },
      grandTotalMinor: baseCost.grandTotalMinor + panelMaterialCostMinor,
      materialSourceCount: stockSheetGroups.length,
      sourcePartIds: [],
      stockSheetGroups
    };
    return snapshot;
  };

  const projectId = "dom-268-project";
  const emptyProject = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: []
  };

  const firstAppend = appendProjectQuoteRevisionToProjectFile(emptyProject, {
    revisionId: "quote-r1",
    createdAt: "2026-11-30T07:00:00+03:00",
    pricingSnapshot: createZeroPartSnapshot({
      quotedOn: "2026-11-28",
      groups: [
        {
          materialId: "mdf-18",
          thicknessMm: 18,
          sheetCount: 2,
          pricePerSheetMinor: 6200,
          sourceReference: "operator:dom-268-mdf"
        },
        {
          materialId: "oak-16",
          thicknessMm: 16,
          sheetCount: 1,
          pricePerSheetMinor: 5000,
          sourceReference: "operator:dom-268-oak"
        },
        {
          materialId: "plywood-12",
          thicknessMm: 12,
          sheetCount: 1,
          pricePerSheetMinor: 8500,
          sourceReference: "operator:dom-268-plywood"
        }
      ]
    })
  });
  assert.equal(firstAppend.status, "ready", firstAppend.diagnostics.join(" | "));
  assert.ok(firstAppend.project);

  const secondAppend = appendProjectQuoteRevisionToProjectFile(firstAppend.project, {
    revisionId: "quote-r2",
    createdAt: "2026-11-30T07:10:00+03:00",
    pricingSnapshot: createZeroPartSnapshot({
      quotedOn: "2026-11-29",
      groups: [
        {
          materialId: "birch-15",
          thicknessMm: 15,
          sheetCount: 2,
          pricePerSheetMinor: 7000,
          sourceReference: "operator:dom-268-birch"
        },
        {
          materialId: "mdf-18",
          thicknessMm: 18,
          sheetCount: 3,
          pricePerSheetMinor: 6400,
          sourceReference: "operator:dom-268-mdf"
        },
        {
          materialId: "plywood-12",
          thicknessMm: 12,
          sheetCount: 1,
          pricePerSheetMinor: 8500,
          sourceReference: "operator:dom-268-plywood"
        }
      ]
    })
  });
  assert.equal(secondAppend.status, "ready", secondAppend.diagnostics.join(" | "));
  assert.ok(secondAppend.project);

  const reopenedProject = JSON.parse(JSON.stringify(secondAppend.project));
  const reopened = readProjectQuoteRevisionHistoryFromProjectFile(reopenedProject);
  assert.equal(reopened.status, "ready", reopened.diagnostics.join(" | "));
  assert.ok(reopened.history);
  assert.equal(reopened.history.revisions.length, 2);

  const fromRevision = reopened.history.revisions[0];
  const toRevision = reopened.history.revisions[1];
  const fromGroups = fromRevision.pricingSnapshot.materialCostBasis.stockSheetGroups;
  const toGroups = toRevision.pricingSnapshot.materialCostBasis.stockSheetGroups;
  const expectedFromIds = [
    JSON.stringify(["mdf-18", 180]),
    JSON.stringify(["oak-16", 160]),
    JSON.stringify(["plywood-12", 120])
  ];
  const expectedToIds = [
    JSON.stringify(["birch-15", 150]),
    JSON.stringify(["mdf-18", 180]),
    JSON.stringify(["plywood-12", 120])
  ];
  assert.deepEqual(fromGroups.map((group) => group.groupId), expectedFromIds);
  assert.deepEqual(toGroups.map((group) => group.groupId), expectedToIds);

  const unchangedFrom = fromGroups.find((group) => group.groupId === JSON.stringify(["plywood-12", 120]));
  const unchangedTo = toGroups.find((group) => group.groupId === JSON.stringify(["plywood-12", 120]));
  assert.ok(unchangedFrom);
  assert.ok(unchangedTo);
  assert.deepEqual(unchangedFrom, unchangedTo);

  const comparisonResult = compareProjectQuoteRevisions(reopened.history, "quote-r1", "quote-r2");
  assert.equal(comparisonResult.status, "ready", comparisonResult.diagnostics.join(" | "));
  assert.ok(comparisonResult.comparison);
  const groupComparison = comparisonResult.comparison.stockSheetGroupComparison;
  assert.ok(groupComparison);

  assert.deepEqual(groupComparison.groupCounts, {
    addedGroupCount: 1,
    removedGroupCount: 1,
    changedGroupCount: 1,
    unchangedGroupCount: 1
  });
  assert.deepEqual(
    groupComparison.groupChanges.map(({ type, groupId }) => ({ type, groupId })),
    [
      { type: "added", groupId: JSON.stringify(["birch-15", 150]) },
      { type: "changed", groupId: JSON.stringify(["mdf-18", 180]) },
      { type: "removed", groupId: JSON.stringify(["oak-16", 160]) }
    ]
  );
  assert.deepEqual(groupComparison.groupChanges[0].changedFields, []);
  assert.equal(groupComparison.groupChanges[0].from, null);
  assert.deepEqual(groupComparison.groupChanges[0].to.sourcePartIds, []);
  assert.deepEqual(
    groupComparison.groupChanges[1].changedFields,
    ["sheetCount", "pricePerSheetMinor", "stockSheetCostMinor"]
  );
  assert.deepEqual(groupComparison.groupChanges[1].from.sourcePartIds, []);
  assert.deepEqual(groupComparison.groupChanges[1].to.sourcePartIds, []);
  assert.deepEqual(groupComparison.groupChanges[2].changedFields, []);
  assert.deepEqual(groupComparison.groupChanges[2].from.sourcePartIds, []);
  assert.equal(groupComparison.groupChanges[2].to, null);
  assert.ok(
    groupComparison.groupChanges.every(change => change.groupId !== JSON.stringify(["plywood-12", 120])),
    "unchanged groups are counted but omitted from the change list"
  );

  assert.deepEqual(groupComparison.stockSheetPartCounts, {
    fromPartCount: 0,
    toPartCount: 0,
    addedPartCount: 0,
    removedPartCount: 0,
    movedPartCount: 0,
    unchangedPartCount: 0
  });
  assert.deepEqual(groupComparison.stockSheetPartChanges, []);
  assert.equal(groupComparison.stockSheetManifestComparison.status, "comparable");
  assert.equal(groupComparison.stockSheetManifestComparison.from.manifestVersion, 2);
  assert.equal(groupComparison.stockSheetManifestComparison.to.manifestVersion, 2);
  assert.deepEqual(groupComparison.stockSheetManifestComparison.counts, {
    fromPartCount: 0,
    toPartCount: 0,
    addedPartCount: 0,
    removedPartCount: 0,
    unchangedPartCount: 0
  });
  assert.deepEqual(groupComparison.stockSheetManifestComparison.changes, []);

  assert.equal(groupComparison.fromStockSheetCostMinor, 25900);
  assert.equal(groupComparison.toStockSheetCostMinor, 41700);
  assert.equal(groupComparison.stockSheetCostDeltaMinor, 15800);
  assert.equal(groupComparison.fromSheetCount, 4);
  assert.equal(groupComparison.toSheetCount, 6);
  assert.equal(groupComparison.sheetCountDelta, 2);
  assert.equal(groupComparison.fromMaterialCategoryTotalMinor, 25900);
  assert.equal(groupComparison.toMaterialCategoryTotalMinor, 41700);
  assert.equal(groupComparison.materialCategoryDeltaMinor, 15800);
  assert.equal(groupComparison.grandTotalDeltaMinor, 15800);
  assert.equal(groupComparison.categoryDeltasMinor.material, 15800);
  assert.equal(
    groupComparison.groupChanges.reduce(
      (total, change) => total + (change.to?.stockSheetCostMinor ?? 0) - (change.from?.stockSheetCostMinor ?? 0),
      0
    ),
    groupComparison.stockSheetCostDeltaMinor
  );
  for (const revision of reopened.history.revisions) {
    const basis = revision.pricingSnapshot.materialCostBasis;
    assert.equal(basis.sourcePartIds.length, 0);
    assert.ok(basis.stockSheetGroups.every(group => group.sourcePartIds.length === 0));
    assert.equal(
      basis.stockSheetGroups.reduce((total, group) => total + group.stockSheetCostMinor, 0),
      basis.panelMaterialCostMinor
    );
    for (const group of basis.stockSheetGroups) {
      assert.equal(group.sheetCount * group.pricePerSheetMinor, group.stockSheetCostMinor);
    }
    assert.equal(basis.panelMaterialCostMinor + basis.edgeBandingCostMinor, basis.materialCategoryTotalMinor);
    assert.equal(basis.categoryTotalsMinor.material, basis.materialCategoryTotalMinor);
    assert.equal(
      Object.values(basis.categoryTotalsMinor).reduce((total, amount) => total + amount, 0),
      basis.grandTotalMinor
    );
  }
});


test("DOM-269: non-empty stock-sheet Part ownership compares added, removed, moved and unchanged Parts across groups", () => {
  const emptyProductionReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: []
  });
  const emptySnapshotResult = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport: emptyProductionReport,
    consumptionPriceTable: [],
    workItems: [],
    tariffTable: [],
    consumptionPriceList: null,
    laborOperationTariffList: null,
    quoteAdjustments: [{
      id: "dom-269-adjustment",
      category: "waste",
      description: "DOM-269 test fixture",
      quantity: 1,
      unit: "adet",
      unitPriceMinor: 1000,
      currencyCode: "TRY",
      sourceReference: "dom-269:test"
    }]
  });
  assert.equal(emptySnapshotResult.status, "ready", emptySnapshotResult.diagnostics.join(" | "));
  assert.ok(emptySnapshotResult.snapshot);

  const createPartSnapshot = ({ quotedOn, groups }) => {
    const snapshot = structuredClone(emptySnapshotResult.snapshot);
    const baseCost = snapshot.quoteSummary.costSummary;
    assert.ok(baseCost);

    const stockSheetGroups = groups.map((group) => {
      const sourcePartIds = [...group.sourcePartIds].sort();
      assert.equal(new Set(sourcePartIds).size, sourcePartIds.length);
      return {
        groupId: JSON.stringify([group.materialId, Math.round(group.thicknessMm * 10)]),
        materialId: group.materialId,
        thicknessMm: group.thicknessMm,
        sourcePartIds,
        sheetCount: 1,
        pricePerSheetMinor: 1000,
        stockSheetCostMinor: 1000,
        currencyCode: "TRY",
        sourceReference: "operator:dom-269"
      };
    }).sort((left, right) => left.groupId < right.groupId ? -1 : left.groupId > right.groupId ? 1 : 0);

    const flattenedPartIds = stockSheetGroups.flatMap(group => group.sourcePartIds);
    const sourcePartIds = [...new Set(flattenedPartIds)].sort();
    assert.equal(sourcePartIds.length, flattenedPartIds.length, "a Part may belong to only one stock-sheet group per revision");

    const panelMaterialCostMinor = stockSheetGroups.reduce(
      (total, group) => total + group.stockSheetCostMinor,
      0
    );
    const edgeBandingCostMinor = baseCost.categoryTotalsMinor.material;
    const materialCategoryTotalMinor = panelMaterialCostMinor + edgeBandingCostMinor;

    snapshot.quotedOn = quotedOn;
    snapshot.schemaVersion = 2;
    snapshot.materialCostBasis = {
      schemaVersion: 2,
      basis: "stock-sheet-purchase",
      currencyCode: "TRY",
      panelMaterialCostMinor,
      edgeBandingCostMinor,
      materialCategoryTotalMinor,
      categoryTotalsMinor: {
        ...baseCost.categoryTotalsMinor,
        material: materialCategoryTotalMinor
      },
      grandTotalMinor: baseCost.grandTotalMinor + panelMaterialCostMinor,
      materialSourceCount: stockSheetGroups.length,
      sourcePartIds,
      stockSheetGroups
    };
    return snapshot;
  };

  const projectId = "dom-269-project";
  const emptyProject = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: []
  };
  const groupIds = {
    birch: JSON.stringify(["birch-15", 150]),
    mdf: JSON.stringify(["mdf-18", 180]),
    oak: JSON.stringify(["oak-16", 160]),
    plywood: JSON.stringify(["plywood-12", 120])
  };

  const firstAppend = appendProjectQuoteRevisionToProjectFile(emptyProject, {
    revisionId: "quote-r1",
    createdAt: "2026-11-30T08:00:00+03:00",
    pricingSnapshot: createPartSnapshot({
      quotedOn: "2026-11-28",
      groups: [
        { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a", "part-b"] },
        { materialId: "oak-16", thicknessMm: 16, sourcePartIds: ["part-c", "part-e"] },
        { materialId: "plywood-12", thicknessMm: 12, sourcePartIds: ["part-f"] }
      ]
    })
  });
  assert.equal(firstAppend.status, "ready", firstAppend.diagnostics.join(" | "));
  assert.ok(firstAppend.project);

  const secondAppend = appendProjectQuoteRevisionToProjectFile(firstAppend.project, {
    revisionId: "quote-r2",
    createdAt: "2026-11-30T08:10:00+03:00",
    pricingSnapshot: createPartSnapshot({
      quotedOn: "2026-11-29",
      groups: [
        { materialId: "birch-15", thicknessMm: 15, sourcePartIds: ["part-b", "part-d"] },
        { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a"] },
        { materialId: "oak-16", thicknessMm: 16, sourcePartIds: ["part-c"] },
        { materialId: "plywood-12", thicknessMm: 12, sourcePartIds: ["part-f"] }
      ]
    })
  });
  assert.equal(secondAppend.status, "ready", secondAppend.diagnostics.join(" | "));
  assert.ok(secondAppend.project);

  const reopenedProject = JSON.parse(JSON.stringify(secondAppend.project));
  const reopened = readProjectQuoteRevisionHistoryFromProjectFile(reopenedProject);
  assert.equal(reopened.status, "ready", reopened.diagnostics.join(" | "));
  assert.ok(reopened.history);
  assert.equal(reopened.history.revisions.length, 2);

  const fromBasis = reopened.history.revisions[0].pricingSnapshot.materialCostBasis;
  const toBasis = reopened.history.revisions[1].pricingSnapshot.materialCostBasis;
  assert.deepEqual(fromBasis.sourcePartIds, ["part-a", "part-b", "part-c", "part-e", "part-f"]);
  assert.deepEqual(toBasis.sourcePartIds, ["part-a", "part-b", "part-c", "part-d", "part-f"]);
  assert.deepEqual(fromBasis.stockSheetGroups.map(group => group.groupId), [groupIds.mdf, groupIds.oak, groupIds.plywood]);
  assert.deepEqual(toBasis.stockSheetGroups.map(group => group.groupId), [groupIds.birch, groupIds.mdf, groupIds.oak, groupIds.plywood]);

  const comparisonResult = compareProjectQuoteRevisions(reopened.history, "quote-r1", "quote-r2");
  assert.equal(comparisonResult.status, "ready", comparisonResult.diagnostics.join(" | "));
  assert.ok(comparisonResult.comparison);
  const groupComparison = comparisonResult.comparison.stockSheetGroupComparison;
  assert.ok(groupComparison);

  assert.deepEqual(groupComparison.groupCounts, {
    addedGroupCount: 1,
    removedGroupCount: 0,
    changedGroupCount: 2,
    unchangedGroupCount: 1
  });
  assert.deepEqual(
    groupComparison.groupChanges.map(({ type, groupId }) => ({ type, groupId })),
    [
      { type: "added", groupId: groupIds.birch },
      { type: "changed", groupId: groupIds.mdf },
      { type: "changed", groupId: groupIds.oak }
    ]
  );
  assert.deepEqual(groupComparison.groupChanges[0].to.sourcePartIds, ["part-b", "part-d"]);
  assert.deepEqual(groupComparison.groupChanges[1].changedFields, ["sourcePartIds"]);
  assert.deepEqual(groupComparison.groupChanges[1].from.sourcePartIds, ["part-a", "part-b"]);
  assert.deepEqual(groupComparison.groupChanges[1].to.sourcePartIds, ["part-a"]);
  assert.deepEqual(groupComparison.groupChanges[2].changedFields, ["sourcePartIds"]);
  assert.deepEqual(groupComparison.groupChanges[2].from.sourcePartIds, ["part-c", "part-e"]);
  assert.deepEqual(groupComparison.groupChanges[2].to.sourcePartIds, ["part-c"]);

  assert.deepEqual(groupComparison.stockSheetPartCounts, {
    fromPartCount: 5,
    toPartCount: 5,
    addedPartCount: 1,
    removedPartCount: 1,
    movedPartCount: 1,
    unchangedPartCount: 3
  });
  assert.deepEqual(groupComparison.stockSheetPartChanges, [
    { type: "moved", partId: "part-b", fromGroupId: groupIds.mdf, toGroupId: groupIds.birch },
    { type: "added", partId: "part-d", fromGroupId: null, toGroupId: groupIds.birch },
    { type: "removed", partId: "part-e", fromGroupId: groupIds.oak, toGroupId: null }
  ]);

  assert.equal(groupComparison.stockSheetManifestComparison.status, "comparable");
  assert.deepEqual(groupComparison.stockSheetManifestComparison.counts, {
    fromPartCount: 5,
    toPartCount: 5,
    addedPartCount: 1,
    removedPartCount: 1,
    unchangedPartCount: 4
  });
  assert.deepEqual(groupComparison.stockSheetManifestComparison.changes, [
    { type: "added", partId: "part-d" },
    { type: "removed", partId: "part-e" }
  ]);
  assert.equal(
    groupComparison.stockSheetManifestComparison.changes.some(change => change.partId === "part-b"),
    false,
    "a moved Part remains in the aggregate manifest and is not reported as added or removed"
  );

  assert.equal(groupComparison.fromStockSheetCostMinor, 3000);
  assert.equal(groupComparison.toStockSheetCostMinor, 4000);
  assert.equal(groupComparison.stockSheetCostDeltaMinor, 1000);
  assert.equal(groupComparison.fromSheetCount, 3);
  assert.equal(groupComparison.toSheetCount, 4);
  assert.equal(groupComparison.sheetCountDelta, 1);
  assert.equal(groupComparison.materialCategoryDeltaMinor, 1000);
  assert.equal(groupComparison.grandTotalDeltaMinor, 1000);
  assert.equal(
    groupComparison.groupChanges.reduce(
      (total, change) => total + (change.to?.stockSheetCostMinor ?? 0) - (change.from?.stockSheetCostMinor ?? 0),
      0
    ),
    groupComparison.stockSheetCostDeltaMinor
  );

  for (const revision of reopened.history.revisions) {
    const basis = revision.pricingSnapshot.materialCostBasis;
    const groupPartIds = basis.stockSheetGroups.flatMap(group => group.sourcePartIds).sort();
    assert.deepEqual(basis.sourcePartIds, groupPartIds);
    assert.equal(new Set(groupPartIds).size, groupPartIds.length);
    assert.equal(basis.stockSheetGroups.reduce((total, group) => total + group.stockSheetCostMinor, 0), basis.panelMaterialCostMinor);
    for (const group of basis.stockSheetGroups) {
      assert.ok(group.sourcePartIds.length > 0);
      assert.equal(group.sheetCount * group.pricePerSheetMinor, group.stockSheetCostMinor);
    }
  }

  const duplicateHistory = structuredClone(reopened.history);
  const duplicateBasis = duplicateHistory.revisions[0].pricingSnapshot.materialCostBasis;
  const duplicateGroup = duplicateBasis.stockSheetGroups.find(group => group.groupId === groupIds.oak);
  assert.ok(duplicateGroup);
  duplicateGroup.sourcePartIds = [...duplicateGroup.sourcePartIds, "part-a"].sort();
  const duplicateValidation = validateProjectQuoteRevisionHistory(duplicateHistory);
  assert.equal(duplicateValidation.status, "blocked");
  assert.match(duplicateValidation.diagnostics.join(" "), /gruplar arasında yineleniyor/);
  const duplicateComparison = compareProjectQuoteRevisions(duplicateHistory, "quote-r1", "quote-r2");
  assert.equal(duplicateComparison.status, "blocked");
  assert.equal(duplicateComparison.comparison, null);
});


test("DOM-291 standalone history JSON rejects duplicate object keys before parsing and preserves the target project", () => {
  const exported = serializeProjectQuoteRevisionHistoryFile(sourceHistory);
  assert.equal(exported.status, "ready", exported.diagnostics.join(" | "));
  assert.ok(exported.json);

  // The same member names in separate envelope/history/revision objects are valid.
  const validSiblingObjects = parseProjectQuoteRevisionHistoryFile(exported.json);
  assert.equal(validSiblingObjects.status, "ready", validSiblingObjects.diagnostics.join(" | "));
  assert.ok(validSiblingObjects.history);

  const duplicateCases = [
    {
      name: "top-level envelope key",
      json: exported.json.replace(
        '"schemaVersion":1',
        '"schemaVersion":1,"schemaVersion":1'
      )
    },
    {
      name: "nested history key",
      json: exported.json.replace(
        '"history":{"schemaVersion":1',
        '"history":{"schemaVersion":1,"schemaVersion":1'
      )
    },
    {
      name: "revision key inside an array entry",
      json: exported.json.replace(
        '"revisionId":"quote-r1"',
        '"revisionId":"quote-r1","revisionId":"quote-r1"'
      )
    },
    {
      name: "escaped spelling of an existing decoded key",
      json: exported.json.replace(
        '"projectId":"dom-082-project"',
        '"projectId":"dom-082-project","\\u0070rojectId":"dom-082-project"'
      )
    }
  ];

  const targetProject = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    metadata: { owner: "workshop", nested: { keep: true } },
    vendorExtension: { name: "custom", version: 1 }
  };
  Object.defineProperty(targetProject, "__proto__", {
    value: { marker: "preserved" },
    enumerable: true,
    configurable: true,
    writable: true
  });
  const originalProjectJson = JSON.stringify(targetProject);
  const originalPrototype = Object.getPrototypeOf(targetProject);

  for (const duplicateCase of duplicateCases) {
    assert.notEqual(duplicateCase.json, exported.json, duplicateCase.name);
    const parsed = parseProjectQuoteRevisionHistoryFile(duplicateCase.json);
    assert.equal(parsed.status, "blocked", duplicateCase.name);
    assert.equal(parsed.history, null, duplicateCase.name);
    assert.match(parsed.diagnostics.join(" "), /yinelenen JSON nesne anahtarı/, duplicateCase.name);

    const imported = importProjectQuoteRevisionHistoryFileIntoProject(targetProject, duplicateCase.json);
    assert.equal(imported.status, "blocked", duplicateCase.name);
    assert.equal(imported.project, null, duplicateCase.name);
    assert.equal(imported.history, null, duplicateCase.name);
    assert.match(imported.diagnostics.join(" "), /yinelenen JSON nesne anahtarı/, duplicateCase.name);
    assert.equal(JSON.stringify(targetProject), originalProjectJson, duplicateCase.name);
    assert.equal(Object.getPrototypeOf(targetProject), originalPrototype, duplicateCase.name);
    assert.equal(
      Object.prototype.hasOwnProperty.call(targetProject, "quoteRevisionHistory"),
      false,
      duplicateCase.name
    );
  }

  const keyLikeText = exported.json.replace(
    "Dolap montaj işçiliği",
    'Dolap montaj işçiliği, \\"projectId\\":\\"text-only\\"'
  );
  assert.notEqual(keyLikeText, exported.json);
  const textOnly = parseProjectQuoteRevisionHistoryFile(keyLikeText);
  assert.equal(textOnly.status, "ready", textOnly.diagnostics.join(" | "));
});


test("DOM-292 duplicate-key preflight respects the 1 MiB file and 64-level history boundaries", () => {
  const exported = serializeProjectQuoteRevisionHistoryFile(sourceHistory);
  assert.equal(exported.status, "ready", exported.diagnostics.join(" | "));
  assert.ok(exported.json);

  const maxBytes = PROJECT_QUOTE_REVISION_HISTORY_FILE_MAX_BYTES;
  const utf8Bytes = (value) => new TextEncoder().encode(value).byteLength;
  const padToBytes = (value, targetBytes) => {
    const currentBytes = utf8Bytes(value);
    assert.ok(currentBytes <= targetBytes);
    return value + " ".repeat(targetBytes - currentBytes);
  };

  const validAtLimit = padToBytes(exported.json, maxBytes);
  assert.equal(utf8Bytes(validAtLimit), maxBytes);
  const exactLimitResult = parseProjectQuoteRevisionHistoryFile(validAtLimit);
  assert.equal(exactLimitResult.status, "ready", exactLimitResult.diagnostics.join(" | "));
  assert.ok(exactLimitResult.history);

  // Put the duplicate at the end so the preflight must scan the large payload.
  assert.ok(exported.json.endsWith("}}"));
  const historyProjectId = JSON.parse(exported.json).history.projectId;
  const duplicateAtEnd = exported.json.slice(0, -2) +
    ',"projectId":' + JSON.stringify(historyProjectId) + "}}";
  const duplicateAtLimit = padToBytes(duplicateAtEnd, maxBytes);
  assert.equal(utf8Bytes(duplicateAtLimit), maxBytes);
  const duplicateLimitResult = parseProjectQuoteRevisionHistoryFile(duplicateAtLimit);
  assert.equal(duplicateLimitResult.status, "blocked");
  assert.equal(duplicateLimitResult.history, null);
  assert.match(duplicateLimitResult.diagnostics.join(" | "), /yinelenen JSON nesne anahtarı/);

  // The byte limit is checked before scanning; one byte over is rejected by size.
  const duplicateOverLimit = padToBytes(duplicateAtEnd, maxBytes + 1);
  assert.equal(utf8Bytes(duplicateOverLimit), maxBytes + 1);
  const overLimitResult = parseProjectQuoteRevisionHistoryFile(duplicateOverLimit);
  assert.equal(overLimitResult.status, "blocked");
  assert.equal(overLimitResult.history, null);
  assert.match(overLimitResult.diagnostics.join(" | "), /1 MiB UTF-8/);
  assert.doesNotMatch(overLimitResult.diagnostics.join(" | "), /yinelenen JSON nesne anahtarı/);

  const nestedObjects = (levels, leaf) => {
    let value = leaf;
    for (let level = 1; level < levels; level += 1) {
      value = '{"child":' + value + "}";
    }
    return value;
  };
  const withDepthProbe = (nestedValue) => {
    assert.ok(exported.json.endsWith("}}"));
    return exported.json.slice(0, -2) + ',"depthProbe":' + nestedValue + "}}";
  };

  // History root + 63 nested objects = the existing 64-level maximum.
  const deepestDuplicate = withDepthProbe(
    nestedObjects(63, '{"duplicate":1,"duplicate":2}')
  );
  const deepestDuplicateResult = parseProjectQuoteRevisionHistoryFile(deepestDuplicate);
  assert.equal(deepestDuplicateResult.status, "blocked");
  assert.equal(deepestDuplicateResult.history, null);
  assert.match(deepestDuplicateResult.diagnostics.join(" | "), /yinelenen JSON nesne anahtarı/);

  // The same maximum depth reaches schema validation instead of the depth guard.
  const deepestWithoutDuplicate = withDepthProbe(
    nestedObjects(63, '{"leaf":true}')
  );
  const deepestResult = parseProjectQuoteRevisionHistoryFile(deepestWithoutDuplicate);
  assert.equal(deepestResult.status, "blocked");
  assert.match(deepestResult.diagnostics.join(" | "), /desteklenmeyen alan içeriyor: depthProbe/);
  assert.doesNotMatch(deepestResult.diagnostics.join(" | "), /64 iç içe nesne\/dizi seviyesi/);

  // History root + 64 nested objects = 65 levels and remains rejected.
  const beyondDepthLimit = withDepthProbe(
    nestedObjects(64, '{"leaf":true}')
  );
  const beyondDepthResult = parseProjectQuoteRevisionHistoryFile(beyondDepthLimit);
  assert.equal(beyondDepthResult.status, "blocked");
  assert.equal(beyondDepthResult.history, null);
  assert.match(beyondDepthResult.diagnostics.join(" | "), /64 iç içe nesne\/dizi seviyesi/);
});


test("DOM-294 standalone import and project-v2 reopen preserve source-map and source-integrity audits", () => {
  const mixedHistory = structuredClone(sourceHistory);
  delete mixedHistory.revisions[0].sourceIntegrityVersion;
  const validatedMixedHistory = validateProjectQuoteRevisionHistory(mixedHistory);
  assert.equal(validatedMixedHistory.status, "ready", validatedMixedHistory.diagnostics.join(" | "));
  assert.ok(validatedMixedHistory.history);

  const sourceMapBefore = calculateProjectQuoteRevisionSourceMapAudit(validatedMixedHistory.history);
  assert.equal(sourceMapBefore.status, "ready", sourceMapBefore.diagnostics.join(" | "));
  assert.ok(sourceMapBefore.audit);
  assert.equal(sourceMapBefore.audit.revisionCount, 2);
  assert.deepEqual(
    sourceMapBefore.audit.revisions.map(revision => revision.sourceIntegrityVersion),
    [null, 1]
  );
  assert.ok(sourceMapBefore.audit.totals.lineCount > 0);
  assert.ok(sourceMapBefore.audit.totals.sourceReferenceLineCount > 0);

  const integrityBefore = calculateProjectQuoteRevisionSourceIntegrityAudit(validatedMixedHistory.history);
  assert.equal(integrityBefore.status, "ready", integrityBefore.diagnostics.join(" | "));
  assert.ok(integrityBefore.audit);
  assert.equal(integrityBefore.audit.strictRevisionCount, 1);
  assert.equal(integrityBefore.audit.legacyRevisionCount, 1);
  assert.deepEqual(
    integrityBefore.audit.revisions.map(revision => revision.sourceIntegrityVersion),
    [null, 1]
  );

  const exported = serializeProjectQuoteRevisionHistoryFile(validatedMixedHistory.history);
  assert.equal(exported.status, "ready", exported.diagnostics.join(" | "));
  assert.ok(exported.json);
  const parsed = parseProjectQuoteRevisionHistoryFile(exported.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join(" | "));
  assert.ok(parsed.history);
  assert.deepEqual(parsed.history, validatedMixedHistory.history);

  const emptyProject = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: [],
    metadata: { retainedByImport: "DOM-294" },
    vendorExtension: { schemaVersion: "vendor-v1", retained: true }
  };
  const emptyProjectBeforeImport = JSON.stringify(emptyProject);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(emptyProject, exported.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join(" | "));
  assert.ok(imported.project);
  assert.ok(imported.history);
  assert.deepEqual(imported.history, parsed.history);
  assert.equal(
    JSON.stringify(emptyProject),
    emptyProjectBeforeImport,
    "standalone import must not mutate the target project"
  );
  assert.deepEqual(imported.project.metadata, emptyProject.metadata);
  assert.deepEqual(imported.project.vendorExtension, emptyProject.vendorExtension);

  const savedAndReopenedProject = JSON.parse(JSON.stringify(imported.project));
  const reopened = readProjectQuoteRevisionHistoryFromProjectFile(savedAndReopenedProject);
  assert.equal(reopened.status, "ready", reopened.diagnostics.join(" | "));
  assert.ok(reopened.history);
  assert.deepEqual(reopened.history, parsed.history);
  assert.deepEqual(
    reopened.history.revisions.map(revision => revision.sourceIntegrityVersion ?? null),
    [null, 1]
  );

  const sourceMapAfter = calculateProjectQuoteRevisionSourceMapAudit(reopened.history);
  assert.equal(sourceMapAfter.status, "ready", sourceMapAfter.diagnostics.join(" | "));
  assert.ok(sourceMapAfter.audit);
  assert.deepEqual(sourceMapAfter.audit, sourceMapBefore.audit);

  const integrityAfter = calculateProjectQuoteRevisionSourceIntegrityAudit(reopened.history);
  assert.equal(integrityAfter.status, "ready", integrityAfter.diagnostics.join(" | "));
  assert.ok(integrityAfter.audit);
  assert.deepEqual(integrityAfter.audit, integrityBefore.audit);
});
test("DOM-295 blocked duplicate-key import preserves an existing empty history and its source audits", () => {
  const exported = serializeProjectQuoteRevisionHistoryFile(sourceHistory);
  assert.equal(exported.status, "ready", exported.diagnostics.join(" | "));
  assert.ok(exported.json);

  const duplicateJson = exported.json.replace(
    '"schemaVersion":1',
    '"schemaVersion":1,"schemaVersion":1'
  );
  assert.notEqual(duplicateJson, exported.json);

  const targetProject = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: [],
    quoteRevisionHistory: {
      schemaVersion: 1,
      projectId,
      revisions: []
    },
    metadata: { retainedByImport: "DOM-295" },
    vendorExtension: { name: "workshop-extension", version: 1 }
  };
  Object.defineProperty(targetProject, "__proto__", {
    value: { envelopeMarker: "preserved" },
    enumerable: true,
    configurable: true,
    writable: true
  });

  const targetBeforeImport = JSON.stringify(targetProject);
  const targetPrototype = Object.getPrototypeOf(targetProject);
  const historyBefore = readProjectQuoteRevisionHistoryFromProjectFile(targetProject);
  assert.equal(historyBefore.status, "empty", historyBefore.diagnostics.join(" | "));
  assert.ok(historyBefore.history);
  assert.equal(historyBefore.history.revisions.length, 0);

  const sourceMapBefore = calculateProjectQuoteRevisionSourceMapAudit(historyBefore.history);
  assert.equal(sourceMapBefore.status, "empty", sourceMapBefore.diagnostics.join(" | "));
  assert.ok(sourceMapBefore.audit);
  assert.equal(sourceMapBefore.audit.revisionCount, 0);
  assert.deepEqual(sourceMapBefore.audit.revisions, []);

  const integrityBefore = calculateProjectQuoteRevisionSourceIntegrityAudit(historyBefore.history);
  assert.equal(integrityBefore.status, "empty", integrityBefore.diagnostics.join(" | "));
  assert.ok(integrityBefore.audit);
  assert.equal(integrityBefore.audit.revisionCount, 0);
  assert.equal(integrityBefore.audit.strictRevisionCount, 0);
  assert.equal(integrityBefore.audit.legacyRevisionCount, 0);

  const imported = importProjectQuoteRevisionHistoryFileIntoProject(targetProject, duplicateJson);
  assert.equal(imported.status, "blocked");
  assert.equal(imported.project, null);
  assert.equal(imported.history, null);
  assert.match(imported.diagnostics.join(" | "), /yinelenen JSON nesne anahtarı/);

  assert.equal(JSON.stringify(targetProject), targetBeforeImport);
  assert.equal(Object.getPrototypeOf(targetProject), targetPrototype);
  assert.equal(Object.hasOwn(targetProject, "quoteRevisionHistory"), true);
  assert.deepEqual(targetProject.quoteRevisionHistory, {
    schemaVersion: 1,
    projectId,
    revisions: []
  });
  assert.deepEqual(
    Object.getOwnPropertyDescriptor(targetProject, "__proto__")?.value,
    { envelopeMarker: "preserved" }
  );

  const historyAfter = readProjectQuoteRevisionHistoryFromProjectFile(targetProject);
  assert.equal(historyAfter.status, "empty", historyAfter.diagnostics.join(" | "));
  assert.ok(historyAfter.history);
  assert.deepEqual(historyAfter.history, historyBefore.history);

  const sourceMapAfter = calculateProjectQuoteRevisionSourceMapAudit(historyAfter.history);
  assert.equal(sourceMapAfter.status, "empty", sourceMapAfter.diagnostics.join(" | "));
  assert.deepEqual(sourceMapAfter.audit, sourceMapBefore.audit);

  const integrityAfter = calculateProjectQuoteRevisionSourceIntegrityAudit(historyAfter.history);
  assert.equal(integrityAfter.status, "empty", integrityAfter.diagnostics.join(" | "));
  assert.deepEqual(integrityAfter.audit, integrityBefore.audit);
});
