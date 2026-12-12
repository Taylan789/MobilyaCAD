import assert from "node:assert/strict";
import test from "node:test";

import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { calculateCabinetProjectProductionWithDiagnostics } from "./projectProduction.ts";
import { createProjectQuotePricingSnapshot } from "./projectQuotePricingSnapshot.ts";
import { calculateProjectCostLineTotalMinor } from "./projectCostSummary.ts";
import {
  appendProjectQuoteRevision,
  compareProjectQuoteRevisions,
  compareProjectQuoteRevisionStockSheetGroups,
  compareProjectQuoteRevisionMaterialYieldGroups,
  calculateProjectQuoteRevisionSourceMapAudit,
  calculateProjectQuoteRevisionSourceIntegrityAudit,
  compareProjectQuoteRevisionSourceMaps,
  createProjectQuoteRevision,
  getProjectQuoteRevisionAppendCapacityBlocker,
  PROJECT_QUOTE_REVISION_HISTORY_MAX_REVISIONS,
  validateProjectQuoteRevisionHistory
} from "./projectQuoteRevision.ts";
import {
  appendProjectQuoteRevisionToProjectFile,
  importProjectQuoteRevisionHistoryFileIntoProject,
  PROJECT_QUOTE_REVISION_HISTORY_FIELD,
  readProjectQuoteRevisionHistoryFromProjectFile
} from "./projectQuoteRevisionProjectFile.ts";
import {
  parseProjectQuoteRevisionHistoryFile,
  PROJECT_QUOTE_REVISION_FILE_TYPE,
  PROJECT_QUOTE_REVISION_HISTORY_FILE_MAX_BYTES,
  serializeProjectQuoteRevisionHistoryFile
} from "./projectQuoteRevisionFile.ts";
import {
  parseProjectQuoteRevisionComparisonFile,
  serializeProjectQuoteRevisionComparisonFile
} from "./projectQuoteRevisionComparisonFile.ts";
import {
  parseProjectQuoteRevisionComparisonCsv,
  PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION,
  serializeProjectQuoteRevisionComparisonCsv
} from "./projectQuoteRevisionComparisonCsv.ts";
import {
  parseProjectQuoteRevisionSourceMapComparisonFile,
  PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_MAX_BYTES,
  PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_TYPE,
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
      id: "revision-cabinet-1",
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

const snapshotResult = createProjectQuotePricingSnapshot({
  quotedOn: "2026-11-30",
  productionReport,
  consumptionPriceTable: [{
    resourceType: "material",
    resourceId: "mdf-18",
    unit: "m2",
    unitPriceMinor: 1250,
    currencyCode: "TRY",
    sourceReference: "atolye-malzeme-fiyat-listesi"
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
    sourceReference: "atolye-iscilik-tarifesi"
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
  }
});

assert.equal(snapshotResult.status, "ready");
assert.ok(snapshotResult.snapshot);

function createSnapshot() {
  return structuredClone(snapshotResult.snapshot);
}


function appendQuoteLinesToSnapshot(snapshot, entries) {
  const quoteSummary = snapshot.quoteSummary;
  const costSummary = quoteSummary.costSummary;
  assert.ok(costSummary);
  let additionalTotalMinor = 0;
  for (const entry of entries) {
    const lineTotalMinor = calculateProjectCostLineTotalMinor(
      entry.line.quantity,
      entry.line.unitPriceMinor
    );
    costSummary.lines.push({ ...entry.line, lineTotalMinor });
    quoteSummary.lineSources.push({ ...entry.source, sourcePartIds: [...entry.source.sourcePartIds] });
    additionalTotalMinor += lineTotalMinor;
  }
  costSummary.lineCount = costSummary.lines.length;
  costSummary.categoryTotalsMinor.material += additionalTotalMinor;
  costSummary.grandTotalMinor += additionalTotalMinor;
  quoteSummary.requiredLineCount += entries.length;
  quoteSummary.pricedLineCount += entries.length;

  const materialCostBasis = snapshot.materialCostBasis;
  if (
    materialCostBasis?.basis === "stock-sheet-purchase" &&
    entries.every(entry => entry.line.category === "material" && entry.source.resourceType === "edge-banding")
  ) {
    materialCostBasis.edgeBandingCostMinor += additionalTotalMinor;
    materialCostBasis.materialCategoryTotalMinor += additionalTotalMinor;
    materialCostBasis.categoryTotalsMinor.material += additionalTotalMinor;
    materialCostBasis.grandTotalMinor += additionalTotalMinor;
  }
  return snapshot;
}

function createSnapshotWithQuoteLines(entries) {
  return appendQuoteLinesToSnapshot(createSnapshot(), entries);
}

function createDirectionalEdgeBandSnapshot(sourcePartIds) {
  const baseSnapshot = createSnapshot();
  const validPartIds = [...new Set(baseSnapshot.quoteSummary.lineSources
    .filter(source => source.sourceType === "production-consumption" && source.resourceType === "material")
    .flatMap(source => source.sourcePartIds ?? []))].sort();
  assert.ok(validPartIds.length > 0);
  const snapshot = createSnapshotWithQuoteLines([createEdgeQuoteLine({
    id: "dom-249-directional-edge",
    edge: "üst",
    quantity: 0.42,
    unit: "m",
    unitPriceMinor: 25,
    sourceReference: "edge-band-price:dom-249",
    sourceId: "dom-249-directional-edge-source",
    sourcePartIds: sourcePartIds ?? [validPartIds[0]],
    edgeDirection: "top"
  })]);
  const source = snapshot.quoteSummary.lineSources.find(item => item.sourceId === "dom-249-directional-edge-source");
  assert.ok(source);
  return { snapshot, source, validPartIds };
}


function createSnapshotWithQuoteAdjustmentLines(entries) {
  const snapshot = createSnapshot();
  const quoteSummary = snapshot.quoteSummary;
  const costSummary = quoteSummary.costSummary;
  assert.ok(costSummary);
  for (const entry of entries) {
    const lineTotalMinor = calculateProjectCostLineTotalMinor(1, entry.unitPriceMinor);
    costSummary.lines.push({
      id: entry.id, category: entry.category, description: entry.description, quantity: 1,
      unit: "kalem", unitPriceMinor: entry.unitPriceMinor, lineTotalMinor, currencyCode: "TRY",
      sourceReference: entry.sourceReference
    });
    quoteSummary.lineSources.push({ costLineId: entry.id, sourceType: "quote-adjustment", sourceId: entry.sourceId });
    costSummary.categoryTotalsMinor[entry.category] += lineTotalMinor;
    costSummary.grandTotalMinor += lineTotalMinor;
  }
  costSummary.lineCount = costSummary.lines.length;
  quoteSummary.requiredLineCount += entries.length;
  quoteSummary.pricedLineCount += entries.length;
  return snapshot;
}

function createEdgeQuoteLine({
  id,
  edge,
  quantity,
  unit,
  unitPriceMinor,
  sourceReference,
  sourceId,
  sourcePartIds,
  edgeDirection,
  description
}) {
  return {
    line: {
      id,
      category: "material",
      description: description ?? "Kenar bandı pvc-directional (" + edge + " kenar)",
      ...(edgeDirection === undefined ? {} : { edgeDirection }),
      quantity,
      unit,
      unitPriceMinor,
      currencyCode: "TRY",
      sourceReference
    },
    source: {
      costLineId: id,
      sourceType: "production-consumption",
      sourceId,
      sourcePartIds,
      ...(edgeDirection === undefined ? {} : {
        resourceType: "edge-banding",
        resourceId: "pvc-directional",
        unit,
        edgeDirection
      })
    }
  };
}

function createHistoryWithSnapshots(fromSnapshot, toSnapshot) {
  return {
    projectId: "project-42",
    revisions: [
      createHistoryRevision({ pricingSnapshot: fromSnapshot }),
      createHistoryRevision({
        revisionId: "quote-r2",
        revisionNumber: 2,
        createdAt: "2026-11-17T11:00:00Z",
        previousRevisionId: "quote-r1",
        pricingSnapshot: toSnapshot
      })
    ]
  };
}



function createRollSnapshot() {
  const snapshot = createSnapshotWithQuoteLines([
    createEdgeQuoteLine({
      id: "edge-roll-pvc-a",
      edge: "rulo",
      quantity: 2,
      unit: "rulo",
      unitPriceMinor: 15000,
      sourceReference: "roll-prices:v1",
      sourceId: "edge-roll-pvc-a",
      sourcePartIds: ["part-a", "part-b"],
      description: "PVC rulo satın alımı"
    })
  ]);
  const source = snapshot.quoteSummary.lineSources.at(-1);
  Object.assign(source, {
    resourceType: "edge-banding",
    resourceId: "pvc-a",
    unit: "rulo",
    rollCount: 2,
    rollLengthMm: 100000,
    purchasedLengthMm: 200000,
    furnitureIds: ["cabinet-a"],
    planSourceReference: "roll-spec:v1",
    priceSourceReference: "roll-prices:v1"
  });
  return snapshot;
}

function createFirstRevision(overrides = {}) {
  return {
    projectId: "project-42",
    revisionId: "quote-r1",
    revisionNumber: 1,
    createdAt: "2026-11-17T10:00:00Z",
    previousRevision: null,
    sourceIntegrityVersion: 1,
    pricingSnapshot: createSnapshot(),
    ...overrides
  };
}

test("ilk teklif revizyonu hazır snapshot ile oluşturulur ve zincir başlangıcını açıkça işaretler", () => {
  const result = createProjectQuoteRevision(createFirstRevision());

  assert.equal(result.status, "ready");
  assert.equal(result.revision?.schemaVersion, 1);
  assert.equal(result.revision?.sourceIntegrityVersion, 1);
  assert.equal(result.revision?.projectId, "project-42");
  assert.equal(result.revision?.revisionId, "quote-r1");
  assert.equal(result.revision?.revisionNumber, 1);
  assert.equal(result.revision?.previousRevisionId, null);
  const materialSource = result.revision?.pricingSnapshot.quoteSummary.lineSources.find((source) => source.resourceType === "material");
  assert.equal(materialSource?.resourceId, "mdf-18");
  assert.equal(materialSource?.unit, "m2");
  assert.ok(materialSource?.sourcePartIds?.length > 0);
  assert.equal(
    result.revision?.pricingSnapshot.quoteSummary.costSummary?.grandTotalMinor,
    snapshotResult.snapshot?.quoteSummary.costSummary?.grandTotalMinor
  );
  assert.ok(Object.isFrozen(result.revision));
  assert.ok(Object.isFrozen(result.revision?.pricingSnapshot));
  assert.ok(Object.isFrozen(result.revision?.pricingSnapshot.quoteSummary.costSummary?.lines));
});

test("revizyon panel malzeme katalog metadata’sı m2/Part sözleşmesini zorunlu kılar", () => {
  const snapshot = createSnapshot();
  const materialSource = snapshot.quoteSummary.lineSources.find((source) => source.resourceType === "material");
  assert.ok(materialSource);
  materialSource.unit = "mm";
  const materialLine = snapshot.quoteSummary.costSummary.lines.find((line) => line.id === materialSource.costLineId);
  assert.ok(materialLine);
  materialLine.unit = "mm";
  const result = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: snapshot }));
  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics[0], /m2 birimiyle/);
});

test("revizyon maliyet snapshot'ını girdiden ayırır ve sonradan değiştirilemez yapar", () => {
  const pricingSnapshot = createSnapshot();
  const originalTotal = pricingSnapshot.quoteSummary.costSummary.grandTotalMinor;
  const result = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot }));

  assert.equal(result.status, "ready");
  pricingSnapshot.quoteSummary.costSummary.grandTotalMinor += 500;

  assert.equal(
    result.revision?.pricingSnapshot.quoteSummary.costSummary?.grandTotalMinor,
    originalTotal
  );
  assert.ok(Object.isFrozen(result.revision?.pricingSnapshot.quoteSummary.costSummary));
});

test("sonraki revizyon önceki kimliğe bağlanır ve sıra numarasını bir artırır", () => {
  const result = createProjectQuoteRevision(createFirstRevision({
    revisionId: "quote-r2",
    revisionNumber: 2,
    createdAt: "2026-11-17T11:00:00Z",
    previousRevision: {
      projectId: "project-42",
      revisionId: "quote-r1",
      revisionNumber: 1,
      createdAt: "2026-11-17T10:00:00Z"
    }
  }));

  assert.equal(result.status, "ready");
  assert.equal(result.revision?.revisionNumber, 2);
  assert.equal(result.revision?.previousRevisionId, "quote-r1");
});

test("ilk revizyon numarası 1 dışında olamaz", () => {
  const result = createProjectQuoteRevision(createFirstRevision({ revisionNumber: 2 }));

  assert.equal(result.status, "blocked");
  assert.equal(result.revision, null);
  assert.match(result.diagnostics[0], /numarası 1/);
});

test("sonraki revizyon numarası önceki revizyondan tam olarak bir fazla olmalıdır", () => {
  const result = createProjectQuoteRevision(createFirstRevision({
    revisionId: "quote-r3",
    revisionNumber: 3,
    createdAt: "2026-11-17T11:00:00Z",
    previousRevision: {
      projectId: "project-42",
      revisionId: "quote-r1",
      revisionNumber: 1,
      createdAt: "2026-11-17T10:00:00Z"
    }
  }));

  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics[0], /tam olarak bir fazla/);
});

test("önceki revizyon başka projeye aitse yeni revizyon bloklanır", () => {
  const result = createProjectQuoteRevision(createFirstRevision({
    revisionId: "quote-r2",
    revisionNumber: 2,
    createdAt: "2026-11-17T11:00:00Z",
    previousRevision: {
      projectId: "another-project",
      revisionId: "quote-r1",
      revisionNumber: 1,
      createdAt: "2026-11-17T10:00:00Z"
    }
  }));

  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics[0], /aynı proje kimliğine/);
});

test("revizyon kimliği önceki revizyon kimliğiyle aynı olamaz", () => {
  const result = createProjectQuoteRevision(createFirstRevision({
    revisionNumber: 2,
    createdAt: "2026-11-17T11:00:00Z",
    previousRevision: {
      projectId: "project-42",
      revisionId: "quote-r1",
      revisionNumber: 1,
      createdAt: "2026-11-17T10:00:00Z"
    }
  }));

  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics[0], /kimliğinden farklı/);
});

test("revizyon tarihi geçerli ve önceki revizyondan daha yeni olmalıdır", () => {
  const earlier = createProjectQuoteRevision(createFirstRevision({
    revisionId: "quote-r2",
    revisionNumber: 2,
    createdAt: "2026-11-17T09:59:59Z",
    previousRevision: {
      projectId: "project-42",
      revisionId: "quote-r1",
      revisionNumber: 1,
      createdAt: "2026-11-17T10:00:00Z"
    }
  }));
  const invalidDate = createProjectQuoteRevision(createFirstRevision({
    createdAt: "2026-02-30T10:00:00Z"
  }));

  assert.equal(earlier.status, "blocked");
  assert.match(earlier.diagnostics[0], /önceki revizyon tarihinden sonra/);
  assert.equal(invalidDate.status, "blocked");
  assert.match(invalidDate.diagnostics[0], /geçerli bir takvim tarihi/);
});

test("hazır olmayan veya maliyet toplamı tutarsız snapshot revizyona alınamaz", () => {
  const incompleteSnapshot = createSnapshot();
  incompleteSnapshot.quoteSummary.status = "incomplete";
  const inconsistentSnapshot = createSnapshot();
  inconsistentSnapshot.quoteSummary.costSummary.grandTotalMinor += 1;

  const incomplete = createProjectQuoteRevision(createFirstRevision({
    pricingSnapshot: incompleteSnapshot
  }));
  const inconsistent = createProjectQuoteRevision(createFirstRevision({
    pricingSnapshot: inconsistentSnapshot
  }));

  assert.equal(incomplete.status, "blocked");
  assert.match(incomplete.diagnostics[0], /Yalnızca hazır teklif/);
  assert.equal(inconsistent.status, "blocked");
  assert.match(inconsistent.diagnostics[0], /satır toplamları genel toplamla uyuşmuyor/);
});

test("boş teklif snapshot'ı ve saat dilimsiz revizyon tarihi kabul edilmez", () => {
  const emptyReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: []
  });
  const emptyQuote = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport: emptyReport,
    consumptionPriceTable: [],
    workItems: [],
    tariffTable: [],
    consumptionPriceList: null,
    laborOperationTariffList: null
  });
  const empty = createProjectQuoteRevision(createFirstRevision({
    pricingSnapshot: emptyQuote.snapshot
  }));
  const noTimezone = createProjectQuoteRevision(createFirstRevision({
    createdAt: "2026-11-17T10:00:00"
  }));

  assert.equal(emptyQuote.status, "empty");
  assert.equal(empty.status, "blocked");
  assert.equal(noTimezone.status, "blocked");
  assert.match(noTimezone.diagnostics[0], /saat dilimi içeren ISO 8601/);
});

test("bilinmeyen revizyon alanları ve eksik önceki revizyon referansı reddedilir", () => {
  const unknownField = createProjectQuoteRevision(createFirstRevision({ unexpected: true }));
  const missingPrevious = createFirstRevision();
  delete missingPrevious.previousRevision;
  const missing = createProjectQuoteRevision(missingPrevious);

  assert.equal(unknownField.status, "blocked");
  assert.match(unknownField.diagnostics[0], /desteklenmeyen alan/);
  assert.equal(missing.status, "blocked");
  assert.match(missing.diagnostics[0], /açıkça sağlanmalıdır/);
});


test("açık fire/kâr satırları revizyon snapshot'ında kaynak referansıyla korunur", () => {
  const adjustedSnapshot = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport,
    consumptionPriceTable: [{
      resourceType: "material",
      resourceId: "mdf-18",
      unit: "m2",
      unitPriceMinor: 1250,
      currencyCode: "TRY",
      sourceReference: "atolye-malzeme-fiyat-listesi"
    }],
    workItems: [],
    tariffTable: [],
    consumptionPriceList: {
      catalogId: "workshop-materials",
      version: "2026-11",
      effectiveFrom: "2026-11-01",
      effectiveTo: "2026-11-30"
    },
    laborOperationTariffList: null,
    quoteAdjustments: [{
      id: "waste-board-cut",
      category: "waste",
      description: "Kullanıcı tarafından girilen fire",
      quantity: 0.5,
      unit: "m2",
      unitPriceMinor: 1000,
      currencyCode: "TRY",
      sourceReference: "atolye-fire-hesabi:v1"
    }, {
      id: "profit-service",
      category: "profit",
      description: "Kullanıcı tarafından girilen kâr",
      quantity: 1,
      unit: "adet",
      unitPriceMinor: 2500,
      currencyCode: "TRY",
      sourceReference: "teklif-kalemleri:rev1"
    }]
  });
  assert.equal(adjustedSnapshot.status, "ready");
  const result = createProjectQuoteRevision(createFirstRevision({
    pricingSnapshot: adjustedSnapshot.snapshot
  }));

  assert.equal(result.status, "ready");
  assert.equal(result.revision?.pricingSnapshot.quoteSummary.costSummary?.categoryTotalsMinor.waste, 500);
  assert.equal(result.revision?.pricingSnapshot.quoteSummary.costSummary?.categoryTotalsMinor.profit, 2500);
  assert.equal(result.revision?.pricingSnapshot.quoteSummary.lineSources.at(-2).sourceType, "quote-adjustment");
  assert.equal(
    result.revision?.pricingSnapshot.quoteSummary.costSummary?.lines.at(-2).sourceReference,
    "atolye-fire-hesabi:v1"
  );
});
function createHistoryRevision(overrides = {}) {
  return {
    schemaVersion: 1, projectId: "project-42", revisionId: "quote-r1", revisionNumber: 1,
    createdAt: "2026-11-17T10:00:00Z", previousRevisionId: null,
    pricingSnapshot: createSnapshot(), ...overrides
  };
}

function createTwoRevisionHistory(secondOverrides = {}) {
  return {
    projectId: "project-42",
    revisions: [
      createHistoryRevision(),
      createHistoryRevision({
        revisionId: "quote-r2", revisionNumber: 2, createdAt: "2026-11-17T11:00:00Z",
        previousRevisionId: "quote-r1", ...secondOverrides
      })
    ]
  };
}

test("teklif revizyon geçmişi proje başına kronolojik ve değiştirilemez zincir olarak doğrulanır", () => {
  const result = validateProjectQuoteRevisionHistory(createTwoRevisionHistory());
  assert.equal(result.status, "ready");
  assert.equal(result.history?.projectId, "project-42");
  assert.deepEqual(result.history?.revisions.map((revision) => ({
    revisionId: revision.revisionId, revisionNumber: revision.revisionNumber,
    previousRevisionId: revision.previousRevisionId
  })), [
    { revisionId: "quote-r1", revisionNumber: 1, previousRevisionId: null },
    { revisionId: "quote-r2", revisionNumber: 2, previousRevisionId: "quote-r1" }
  ]);
  assert.equal(Object.isFrozen(result.history), true);
  assert.equal(Object.isFrozen(result.history?.revisions), true);
  assert.equal(Object.isFrozen(result.history?.revisions[1].pricingSnapshot), true);
});

test("boş revizyon geçmişi empty durumunu korur ve kayıt üretmez", () => {
  const result = validateProjectQuoteRevisionHistory({ projectId: "project-42", revisions: [] });
  assert.equal(result.status, "empty");
  assert.deepEqual(result.history?.revisions, []);
});

test("DOM-155 revision limit preflight rejects before traversing nested payloads and preserves the exact boundary", () => {
  const exactLimit = validateProjectQuoteRevisionHistory({
    projectId: "project-42",
    revisions: Array.from({ length: PROJECT_QUOTE_REVISION_HISTORY_MAX_REVISIONS }, () => ({}))
  });
  assert.equal(exactLimit.status, "blocked");
  assert.match(exactLimit.diagnostics[0], /Revizyon 1 desteklenen revizyon şemasını kullanmalıdır/);
  assert.doesNotMatch(exactLimit.diagnostics[0], new RegExp(String(PROJECT_QUOTE_REVISION_HISTORY_MAX_REVISIONS)));

  const revisions = Array.from({ length: PROJECT_QUOTE_REVISION_HISTORY_MAX_REVISIONS + 1 }, () => ({}));
  let nestedGetterCalls = 0;
  Object.defineProperty(revisions[0], "pricingSnapshot", {
    enumerable: true,
    configurable: true,
    get() {
      nestedGetterCalls += 1;
      return createSnapshot();
    }
  });
  const result = validateProjectQuoteRevisionHistory({ projectId: "project-42", revisions });
  assert.equal(nestedGetterCalls, 0);
  assert.equal(result.status, "blocked");
  assert.equal(result.history, null);
  assert.match(result.diagnostics[0], new RegExp(String(PROJECT_QUOTE_REVISION_HISTORY_MAX_REVISIONS)));

  let revisionsGetterCalls = 0;
  const accessorHistory = { projectId: "project-42" };
  Object.defineProperty(accessorHistory, "revisions", {
    enumerable: true,
    configurable: true,
    get() {
      revisionsGetterCalls += 1;
      return [];
    }
  });
  const accessorResult = validateProjectQuoteRevisionHistory(accessorHistory);
  assert.equal(revisionsGetterCalls, 0);
  assert.equal(accessorResult.status, "blocked");
  assert.equal(accessorResult.history, null);
});

test("revizyon geçmişinde yinelenen kimlikler reddedilir", () => {
  const history = createTwoRevisionHistory();
  history.revisions.push(createHistoryRevision({ revisionNumber: 3, createdAt: "2026-11-17T12:00:00Z", previousRevisionId: "quote-r2" }));
  const result = validateProjectQuoteRevisionHistory(history);
  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics[0], /revisionId değerleri benzersiz/);
});

test("revizyon geçmişindeki sıra boşluğu ve sırasız kayıtlar reddedilir", () => {
  const gap = validateProjectQuoteRevisionHistory(createTwoRevisionHistory({ revisionNumber: 3 }));
  const reversed = validateProjectQuoteRevisionHistory({
    projectId: "project-42",
    revisions: [
      createHistoryRevision({ revisionId: "quote-r2", revisionNumber: 2, createdAt: "2026-11-17T11:00:00Z", previousRevisionId: "quote-r1" }),
      createHistoryRevision({ revisionId: "quote-r1" })
    ]
  });
  assert.equal(gap.status, "blocked");
  assert.match(gap.diagnostics[0], /kesintisiz/);
  assert.equal(reversed.status, "blocked");
  assert.match(reversed.diagnostics[0], /numarası kesintisiz/);
});

test("revizyon geçmişindeki fork veya kopuk previousRevisionId zinciri reddedilir", () => {
  const result = validateProjectQuoteRevisionHistory(createTwoRevisionHistory({ previousRevisionId: "unrelated-revision" }));
  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics[0], /kesintisiz bir zincir/);
});

test("farklı projelere ait revizyonlar aynı geçmişte birleştirilemez", () => {
  const result = validateProjectQuoteRevisionHistory(createTwoRevisionHistory({ projectId: "another-project" }));
  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics[0], /aynı proje kimliğine/);
});

test("revizyon geçmişinde tarih sırası geriye gidemez", () => {
  const result = validateProjectQuoteRevisionHistory(createTwoRevisionHistory({ createdAt: "2026-11-17T09:59:59Z" }));
  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics[0], /önceki revizyon tarihinden sonra/);
});

test("bilinmeyen alan, şema sürümü ve bozuk geçmiş girdisi reddedilir", () => {
  const unknownField = createTwoRevisionHistory();
  unknownField.revisions[1].unexpected = true;
  const unsupportedVersion = createTwoRevisionHistory();
  unsupportedVersion.revisions[1].schemaVersion = 2;
  const invalidInput = validateProjectQuoteRevisionHistory({ projectId: "project-42", revisions: "not-an-array" });
  const unknown = validateProjectQuoteRevisionHistory(unknownField);
  const version = validateProjectQuoteRevisionHistory(unsupportedVersion);
  assert.equal(unknown.status, "blocked");
  assert.match(unknown.diagnostics[0], /desteklenmeyen alan/);
  assert.equal(version.status, "blocked");
  assert.match(version.diagnostics[0], /şemasını kullanmalıdır/);
  assert.equal(invalidInput.status, "blocked");
  assert.match(invalidInput.diagnostics[0], /revisions dizisi/);
});


test("boş teklif geçmişine ilk revizyon açık kimlik ve tarih ile eklenir", () => {
  const emptyHistory = { projectId: "project-42", revisions: [] };
  const result = appendProjectQuoteRevision(emptyHistory, {
    revisionId: "quote-r1",
    createdAt: "2026-11-17T10:00:00Z",
    pricingSnapshot: createSnapshot()
  });

  assert.equal(result.status, "ready");
  assert.equal(result.history?.revisions.length, 1);
  assert.equal(result.history?.revisions[0].revisionNumber, 1);
  assert.equal(result.history?.revisions[0].previousRevisionId, null);
  assert.equal(result.history?.revisions[0].revisionId, "quote-r1");
  assert.deepEqual(emptyHistory.revisions, []);
  assert.equal(Object.isFrozen(result.history?.revisions[0].pricingSnapshot), true);
});

test("geçerli geçmişe ekleme sıra numarasını ve önceki kimliği doğrulanmış zincirden türetir", () => {
  const history = createTwoRevisionHistory();
  const original = structuredClone(history);
  const result = appendProjectQuoteRevision(history, {
    revisionId: "quote-r3",
    createdAt: "2026-11-17T12:00:00Z",
    pricingSnapshot: createSnapshot()
  });

  assert.equal(result.status, "ready");
  assert.equal(result.history?.revisions.length, 3);
  assert.equal(result.history?.revisions[2].revisionNumber, 3);
  assert.equal(result.history?.revisions[2].previousRevisionId, "quote-r2");
  assert.equal(result.history?.revisions[2].revisionId, "quote-r3");
  assert.deepEqual(history, original);
  assert.equal(Object.isFrozen(result.history?.revisions), true);
  assert.equal(Object.isFrozen(result.history?.revisions[2]), true);
});

test("append geçmişte daha önce kullanılmış herhangi bir revisionId değerini reddeder", () => {
  const result = appendProjectQuoteRevision(createTwoRevisionHistory(), {
    revisionId: "quote-r1",
    createdAt: "2026-11-17T12:00:00Z",
    pricingSnapshot: createSnapshot()
  });

  assert.equal(result.status, "blocked");
  assert.equal(result.history, null);
  assert.match(result.diagnostics[0], /revisionId benzersiz/);
});

test("append bozuk mevcut geçmişi onarmaz ve kısmi sonuç üretmez", () => {
  const history = createTwoRevisionHistory({ previousRevisionId: "broken-link" });
  const original = structuredClone(history);
  const result = appendProjectQuoteRevision(history, {
    revisionId: "quote-r3",
    createdAt: "2026-11-17T12:00:00Z",
    pricingSnapshot: createSnapshot()
  });

  assert.equal(result.status, "blocked");
  assert.equal(result.history, null);
  assert.match(result.diagnostics[0], /previousRevisionId/);
  assert.deepEqual(history, original);
});

test("append kronolojiyi, hazır snapshot'ı ve kapalı girdi şemasını zorunlu tutar", () => {
  const history = createTwoRevisionHistory();
  const earlierDate = appendProjectQuoteRevision(history, {
    revisionId: "quote-r3",
    createdAt: "2026-11-17T10:59:59Z",
    pricingSnapshot: createSnapshot()
  });
  const invalidSnapshot = appendProjectQuoteRevision(history, {
    revisionId: "quote-r3",
    createdAt: "2026-11-17T12:00:00Z",
    pricingSnapshot: null
  });
  const overriddenSequence = appendProjectQuoteRevision(history, {
    revisionId: "quote-r3",
    revisionNumber: 3,
    createdAt: "2026-11-17T12:00:00Z",
    pricingSnapshot: createSnapshot()
  });

  assert.equal(earlierDate.status, "blocked");
  assert.match(earlierDate.diagnostics[0], /önceki revizyon tarihinden sonra/);
  assert.equal(invalidSnapshot.status, "blocked");
  assert.match(invalidSnapshot.diagnostics[0], /snapshot/);
  assert.equal(overriddenSequence.status, "blocked");
  assert.match(overriddenSequence.diagnostics[0], /desteklenmeyen alan/);
});


test("append çıktısı schemaVersion alanıyla yeniden doğrulanır ve sonraki revizyona bağlanır", () => {
  const first = appendProjectQuoteRevision(
    { projectId: "project-42", revisions: [] },
    {
      revisionId: "quote-r1",
      createdAt: "2026-11-17T10:00:00Z",
      pricingSnapshot: createSnapshot()
    }
  );
  assert.equal(first.status, "ready");

  const revalidated = validateProjectQuoteRevisionHistory(first.history);
  assert.equal(revalidated.status, "ready");

  const second = appendProjectQuoteRevision(first.history, {
    revisionId: "quote-r2",
    createdAt: "2026-11-17T11:00:00Z",
    pricingSnapshot: createSnapshot()
  });
  assert.equal(second.status, "ready");
  assert.equal(second.history?.schemaVersion, 1);
  assert.equal(second.history?.revisions.length, 2);
  assert.equal(second.history?.revisions[1].revisionNumber, 2);
  assert.equal(second.history?.revisions[1].previousRevisionId, "quote-r1");

  const unsupportedVersion = validateProjectQuoteRevisionHistory({
    ...first.history,
    schemaVersion: 2
  });
  assert.equal(unsupportedVersion.status, "blocked");
  assert.match(unsupportedVersion.diagnostics[0], /desteklenen şema sürümünü/);
});


test("maliyet satırı tutarı altı basamaklı miktarı ve yarım-yukarı yuvarlamayı tek kaynaktan hesaplar", () => {
  assert.equal(calculateProjectCostLineTotalMinor(0.000001, 500000), 1);
  assert.equal(calculateProjectCostLineTotalMinor(0.000001, 499999), 0);
  assert.throws(
    () => calculateProjectCostLineTotalMinor(1.0000001, 100),
    /en fazla 6 anlamlı ondalık basamak/
  );
});

test("revizyon snapshot satır toplamı miktar ve birim fiyatla uyuşmuyorsa aggregate toplamlar eşleşse bile reddedilir", () => {
  const pricingSnapshot = createSnapshot();
  const costSummary = pricingSnapshot.quoteSummary.costSummary;
  const line = costSummary.lines[0];
  line.lineTotalMinor += 1;
  costSummary.categoryTotalsMinor[line.category] += 1;
  costSummary.grandTotalMinor += 1;

  const result = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot }));

  assert.equal(result.status, "blocked");
  assert.equal(result.revision, null);
  assert.match(result.diagnostics[0], /miktar ve birim fiyat/);
});

test("revizyon snapshot altı basamaktan fazla anlamlı miktar hassasiyetini kabul etmez", () => {
  const pricingSnapshot = createSnapshot();
  pricingSnapshot.quoteSummary.costSummary.lines[0].quantity = 1.0000001;

  const result = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot }));

  assert.equal(result.status, "blocked");
  assert.equal(result.revision, null);
  assert.match(result.diagnostics[0], /en fazla 6 anlamlı ondalık basamak/);
});


function createSnapshotWithMaterialPriceDelta(deltaMinor, currencyCode = "TRY") {
  const snapshot = createSnapshot();
  const quoteSummary = snapshot.quoteSummary;
  const costSummary = quoteSummary.costSummary;
  const materialLine = costSummary.lines.find((line) => line.category === "material");
  assert.ok(materialLine);

  const previousLineTotal = materialLine.lineTotalMinor;
  materialLine.unitPriceMinor += deltaMinor;
  materialLine.lineTotalMinor = calculateProjectCostLineTotalMinor(
    materialLine.quantity,
    materialLine.unitPriceMinor
  );
  const lineDelta = materialLine.lineTotalMinor - previousLineTotal;
  costSummary.categoryTotalsMinor.material += lineDelta;
  costSummary.grandTotalMinor += lineDelta;

  if (currencyCode !== quoteSummary.currencyCode) {
    quoteSummary.currencyCode = currencyCode;
    costSummary.currencyCode = currencyCode;
    for (const line of costSummary.lines) line.currencyCode = currencyCode;
  }
  return snapshot;
}

test("revizyon karşılaştırması yön, birim, miktar, fiyat ve kaynak değişimlerini tam satır olarak ayırır", () => {
  const fromSnapshot = createSnapshotWithQuoteLines([
    createEdgeQuoteLine({
      id: "edge-top-r1",
      edge: "üst",
      quantity: 0.42,
      unit: "m",
      unitPriceMinor: 25,
      sourceReference: "edge-band-catalog:meter:v1",
      sourceId: "edge-top",
      sourcePartIds: ["part-top"]
    }),
    createEdgeQuoteLine({
      id: "edge-side-r1",
      edge: "sağ",
      quantity: 420,
      unit: "mm",
      unitPriceMinor: 2,
      sourceReference: "edge-band-catalog:mm:v1",
      sourceId: "edge-side",
      sourcePartIds: ["part-side"]
    }),
    createEdgeQuoteLine({
      id: "edge-bottom-r1",
      edge: "alt",
      quantity: 0.35,
      unit: "m",
      unitPriceMinor: 22,
      sourceReference: "edge-band-catalog:meter:v1",
      sourceId: "edge-bottom",
      sourcePartIds: ["part-bottom"]
    }),
    createEdgeQuoteLine({
      id: "edge-front-r1",
      edge: "ön",
      quantity: 300,
      unit: "mm",
      unitPriceMinor: 1,
      sourceReference: "edge-band-catalog:front",
      sourceId: "edge-front",
      sourcePartIds: ["part-front"]
    })
  ]);
  const toSnapshot = createSnapshotWithQuoteLines([
    createEdgeQuoteLine({
      id: "edge-top-r2",
      edge: "üst",
      quantity: 0.5,
      unit: "m",
      unitPriceMinor: 30,
      sourceReference: "edge-band-catalog:meter:v2",
      sourceId: "edge-top",
      sourcePartIds: ["part-top"]
    }),
    createEdgeQuoteLine({
      id: "edge-side-r2",
      edge: "sol",
      quantity: 420,
      unit: "mm",
      unitPriceMinor: 2,
      sourceReference: "edge-band-catalog:mm:v1",
      sourceId: "edge-side",
      sourcePartIds: ["part-side"]
    }),
    createEdgeQuoteLine({
      id: "edge-bottom-r2",
      edge: "alt",
      quantity: 0.35,
      unit: "m",
      unitPriceMinor: 22,
      sourceReference: "edge-band-catalog:meter:v1",
      sourceId: "edge-bottom",
      sourcePartIds: ["part-bottom-2"]
    }),
    createEdgeQuoteLine({
      id: "edge-front-r2",
      edge: "ön",
      quantity: 300,
      unit: "m",
      unitPriceMinor: 1,
      sourceReference: "edge-band-catalog:front",
      sourceId: "edge-front",
      sourcePartIds: ["part-front"]
    })
  ]);
  const history = createHistoryWithSnapshots(fromSnapshot, toSnapshot);

  const result = compareProjectQuoteRevisions(history, "quote-r1", "quote-r2");

  assert.equal(result.status, "ready");
  const changes = result.comparison.lineChanges;
  assert.equal(changes.length, 7);
  assert.deepEqual(
    changes.reduce((counts, change) => {
      counts[change.type] += 1;
      return counts;
    }, { added: 0, removed: 0, changed: 0 }),
    { added: 3, removed: 3, changed: 1 }
  );

  const topChange = changes.find(
    (change) => change.type === "changed" && change.from.description === "Kenar bandı pvc-directional (üst kenar)"
  );
  assert.ok(topChange);
  assert.equal(topChange.from.quantity, 0.42);
  assert.equal(topChange.to.quantity, 0.5);
  assert.equal(topChange.from.unitPriceMinor, 25);
  assert.equal(topChange.to.unitPriceMinor, 30);
  assert.equal(topChange.from.sourceReference, "edge-band-catalog:meter:v1");
  assert.equal(topChange.to.sourceReference, "edge-band-catalog:meter:v2");
  assert.equal(
    topChange.from.lineTotalMinor,
    calculateProjectCostLineTotalMinor(0.42, 25)
  );
  assert.equal(
    topChange.to.lineTotalMinor,
    calculateProjectCostLineTotalMinor(0.5, 30)
  );

  const directionRemoved = changes.find(
    (change) => change.type === "removed" && change.from.description === "Kenar bandı pvc-directional (sağ kenar)"
  );
  const directionAdded = changes.find(
    (change) => change.type === "added" && change.to.description === "Kenar bandı pvc-directional (sol kenar)"
  );
  assert.ok(directionRemoved);
  assert.ok(directionAdded);
  assert.equal(directionRemoved.from.unit, "mm");
  assert.equal(directionAdded.to.unit, "mm");

  const unitRemoved = changes.find(
    (change) => change.type === "removed" &&
      change.from.description === "Kenar bandı pvc-directional (ön kenar)" &&
      change.from.unit === "mm"
  );
  const unitAdded = changes.find(
    (change) => change.type === "added" &&
      change.to.description === "Kenar bandı pvc-directional (ön kenar)" &&
      change.to.unit === "m"
  );
  assert.ok(unitRemoved);
  assert.ok(unitAdded);
  assert.equal(unitRemoved.from.quantity, 300);
  assert.equal(unitAdded.to.quantity, 300);

  const sourceRemoved = changes.find(
    (change) => change.type === "removed" && change.from.description === "Kenar bandı pvc-directional (alt kenar)"
  );
  const sourceAdded = changes.find(
    (change) => change.type === "added" && change.to.description === "Kenar bandı pvc-directional (alt kenar)"
  );
  assert.ok(sourceRemoved);
  assert.ok(sourceAdded);
  assert.deepEqual(sourceRemoved.from.sourcePartIds, ["part-bottom"]);
  assert.deepEqual(sourceAdded.to.sourcePartIds, ["part-bottom-2"]);
  assert.equal(Object.isFrozen(changes), true);
  assert.equal(Object.isFrozen(topChange.from), true);
  assert.equal(Object.isFrozen(topChange.to), true);
});

test("teklif revizyonları aynı para biriminde kategori ve genel toplam farkını verir", () => {
  const history = createTwoRevisionHistory({
    pricingSnapshot: createSnapshotWithMaterialPriceDelta(250)
  });
  const before = history.revisions[0].pricingSnapshot.quoteSummary.costSummary;
  const after = history.revisions[1].pricingSnapshot.quoteSummary.costSummary;
  const expectedMaterialDelta =
    after.categoryTotalsMinor.material - before.categoryTotalsMinor.material;

  const result = compareProjectQuoteRevisions(history, "quote-r1", "quote-r2");

  assert.equal(result.status, "ready");
  assert.equal(result.comparison?.projectId, "project-42");
  assert.equal(result.comparison?.currencyCode, "TRY");
  assert.equal(result.comparison?.fromRevisionNumber, 1);
  assert.equal(result.comparison?.toRevisionNumber, 2);
  assert.equal(result.comparison?.grandTotalDeltaMinor, expectedMaterialDelta);
  assert.equal(result.comparison?.categoryDeltasMinor.material, expectedMaterialDelta);
  assert.deepEqual(result.comparison?.categoryDeltasMinor, {
    material: expectedMaterialDelta,
    hardware: 0,
    labor: 0,
    operation: 0,
    waste: 0,
    profit: 0
  });
  assert.equal(Object.isFrozen(result.comparison), true);
  assert.equal(Object.isFrozen(result.comparison?.categoryDeltasMinor), true);
});

test("daha eski, aynı veya geçmişte bulunmayan revizyon hedefi karşılaştırılamaz", () => {
  const history = createTwoRevisionHistory();
  const reversed = compareProjectQuoteRevisions(history, "quote-r2", "quote-r1");
  const same = compareProjectQuoteRevisions(history, "quote-r1", "quote-r1");
  const missing = compareProjectQuoteRevisions(history, "quote-r0", "quote-r2");

  assert.equal(reversed.status, "blocked");
  assert.match(reversed.diagnostics[0], /daha yeni olmalıdır/);
  assert.equal(same.status, "blocked");
  assert.match(same.diagnostics[0], /daha yeni olmalıdır/);
  assert.equal(missing.status, "blocked");
  assert.match(missing.diagnostics[0], /geçmişte bulunmalıdır/);
  assert.equal(missing.comparison, null);
});

test("farklı para birimli revizyonlar kur varsaymadan karşılaştırılmaz", () => {
  const history = createTwoRevisionHistory({
    pricingSnapshot: createSnapshotWithMaterialPriceDelta(0, "USD")
  });
  const result = compareProjectQuoteRevisions(history, "quote-r1", "quote-r2");

  assert.equal(result.status, "blocked");
  assert.equal(result.comparison, null);
  assert.match(result.diagnostics[0], /Farklı para birimlerindeki/);
});

test("bozuk veya boş revizyon geçmişi karşılaştırma üretmez", () => {
  const brokenHistory = createTwoRevisionHistory({ previousRevisionId: "missing-link" });
  const broken = compareProjectQuoteRevisions(brokenHistory, "quote-r1", "quote-r2");
  const empty = compareProjectQuoteRevisions(
    { projectId: "project-42", revisions: [] },
    "quote-r1",
    "quote-r2"
  );

  assert.equal(broken.status, "blocked");
  assert.equal(broken.comparison, null);
  assert.match(broken.diagnostics[0], /previousRevisionId/);
  assert.equal(empty.status, "blocked");
  assert.equal(empty.comparison, null);
  assert.match(empty.diagnostics[0], /Boş teklif geçmişinde/);
});


test("teklif revizyon geçmişi v1 JSON dosyası legacy geçmişi kayıpsız biçimde round-trip eder", () => {
  const history = createTwoRevisionHistory();
  const original = JSON.stringify(history);
  const serialized = serializeProjectQuoteRevisionHistoryFile(history);
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);
  assert.equal(JSON.stringify(history), original);
  const envelope = JSON.parse(serialized.json);
  assert.equal(envelope.fileType, PROJECT_QUOTE_REVISION_FILE_TYPE);
  assert.equal(envelope.schemaVersion, 1);
  assert.equal(envelope.history.schemaVersion, 1);
  const parsed = parseProjectQuoteRevisionHistoryFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.history?.revisions.map((revision) => ({
    revisionId: revision.revisionId,
    revisionNumber: revision.revisionNumber,
    previousRevisionId: revision.previousRevisionId,
    grandTotalMinor: revision.pricingSnapshot.quoteSummary.costSummary?.grandTotalMinor
  })), [
    { revisionId: "quote-r1", revisionNumber: 1, previousRevisionId: null, grandTotalMinor: history.revisions[0].pricingSnapshot.quoteSummary.costSummary.grandTotalMinor },
    { revisionId: "quote-r2", revisionNumber: 2, previousRevisionId: "quote-r1", grandTotalMinor: history.revisions[1].pricingSnapshot.quoteSummary.costSummary.grandTotalMinor }
  ]);
  assert.equal(Object.isFrozen(parsed.history), true);
  assert.equal(Object.isFrozen(parsed.history?.revisions[0].pricingSnapshot), true);
});

test("boş teklif revizyon geçmişi JSON dosyasında empty durumunu korur", () => {
  const serialized = serializeProjectQuoteRevisionHistoryFile({ projectId: "project-42", revisions: [] });
  assert.equal(serialized.status, "empty");
  assert.ok(serialized.json);
  const parsed = parseProjectQuoteRevisionHistoryFile(serialized.json);
  assert.equal(parsed.status, "empty");
  assert.deepEqual(parsed.history?.revisions, []);
});

test("geçersiz revizyon geçmişi serializer ve parser tarafından kısmi dosya üretmeden reddedilir", () => {
  const brokenHistory = createTwoRevisionHistory({ previousRevisionId: "missing-link" });
  const serialized = serializeProjectQuoteRevisionHistoryFile(brokenHistory);
  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.json, null);
  const parsed = parseProjectQuoteRevisionHistoryFile(JSON.stringify({
    fileType: PROJECT_QUOTE_REVISION_FILE_TYPE, schemaVersion: 1, history: brokenHistory
  }));
  assert.equal(parsed.status, "blocked");
  assert.equal(parsed.history, null);
});

test("bozuk JSON, yanlış dosya türü, bilinmeyen alan ve desteklenmeyen sürüm reddedilir", () => {
  const validEnvelope = {
    fileType: PROJECT_QUOTE_REVISION_FILE_TYPE,
    schemaVersion: 1,
    history: { projectId: "project-42", revisions: [] }
  };
  const malformed = parseProjectQuoteRevisionHistoryFile("{");
  const wrongType = parseProjectQuoteRevisionHistoryFile(JSON.stringify({ ...validEnvelope, fileType: "other-file" }));
  const unknownField = parseProjectQuoteRevisionHistoryFile(JSON.stringify({ ...validEnvelope, extra: true }));
  const unsupportedVersion = parseProjectQuoteRevisionHistoryFile(JSON.stringify({ ...validEnvelope, schemaVersion: 2 }));
  const nonText = parseProjectQuoteRevisionHistoryFile({});
  assert.equal(malformed.status, "blocked");
  assert.match(malformed.diagnostics[0], /geçerli JSON/);
  assert.equal(wrongType.status, "blocked");
  assert.equal(unknownField.status, "blocked");
  assert.match(unknownField.diagnostics[0], /desteklenmeyen alan/);
  assert.equal(unsupportedVersion.status, "blocked");
  assert.match(unsupportedVersion.diagnostics[0], /sürümü/);
  assert.equal(nonText.status, "blocked");
});


test("teklif revizyon geçmişi JSON import/export 1 MiB UTF-8 sınırını aşınca fail-closed kalır", () => {
  const history = createTwoRevisionHistory();
  const firstLine = history.revisions[0].pricingSnapshot.quoteSummary.costSummary.lines[0];
  firstLine.description = "é".repeat(Math.floor(PROJECT_QUOTE_REVISION_HISTORY_FILE_MAX_BYTES / 2) + 1);
  const serialized = serializeProjectQuoteRevisionHistoryFile(history);
  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.json, null);
  assert.match(serialized.diagnostics[0], /1 MiB UTF-8/);
  const oversizedJson = JSON.stringify({ fileType: PROJECT_QUOTE_REVISION_FILE_TYPE, schemaVersion: 1, history });
  assert.ok(oversizedJson.length < PROJECT_QUOTE_REVISION_HISTORY_FILE_MAX_BYTES);
  assert.ok(new TextEncoder().encode(oversizedJson).byteLength > PROJECT_QUOTE_REVISION_HISTORY_FILE_MAX_BYTES);
  const parsed = parseProjectQuoteRevisionHistoryFile(oversizedJson);
  assert.equal(parsed.status, "blocked");
  assert.equal(parsed.history, null);
  assert.match(parsed.diagnostics[0], /1 MiB UTF-8/);
});

test("DOM-397: iptal edilmiş Proxy geçmiş girdisi ham hata fırlatmadan ve gizli mesaj sızdırmadan atomik bloklanır", () => {
  const secret = "DOM397_GIZLI_MESAJ";
  const assertNoLeak = (diagnostics) => {
    const joined = diagnostics.join("\n");
    assert.equal(joined.includes(secret), false);
    assert.equal(joined.includes("IsArray"), false);
    assert.equal(joined.includes("revoked"), false);
  };

  const denseHistory = createTwoRevisionHistory();
  const denseBefore = JSON.stringify(denseHistory);
  const ready = serializeProjectQuoteRevisionHistoryFile(denseHistory);
  assert.equal(ready.status, "ready", ready.diagnostics.join("; "));
  assert.equal(JSON.stringify(denseHistory), denseBefore);
  const parsed = parseProjectQuoteRevisionHistoryFile(ready.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.equal(parsed.history?.revisions.length, 2);
  assert.equal(
    parsed.history?.revisions[1].pricingSnapshot.quoteSummary.costSummary.grandTotalMinor,
    denseHistory.revisions[1].pricingSnapshot.quoteSummary.costSummary.grandTotalMinor
  );

  const revoked = Proxy.revocable({ schemaVersion: 1, projectId: "project-42", revisions: [] }, {});
  revoked.revoke();
  const blockedRevoked = serializeProjectQuoteRevisionHistoryFile(revoked.proxy);
  assert.equal(blockedRevoked.status, "blocked");
  assert.equal(blockedRevoked.json, null);
  // DOM-451: the pre-clone history classification now surfaces its registered
  // label diagnostic instead of collapsing to the whole-history generic.
  assert.equal(blockedRevoked.diagnostics[0], "Teklif revizyon geçmişi girdisi güvenli biçimde incelenemedi.");
  assertNoLeak(blockedRevoked.diagnostics);

  const throwingOwnKeys = new Proxy(
    { schemaVersion: 1, projectId: "project-42", revisions: [] },
    { ownKeys() { throw new Error(secret); } }
  );
  const blockedOwnKeys = serializeProjectQuoteRevisionHistoryFile(throwingOwnKeys);
  assert.equal(blockedOwnKeys.status, "blocked");
  assert.equal(blockedOwnKeys.json, null);
  assertNoLeak(blockedOwnKeys.diagnostics);

  const blockedParseRevoked = parseProjectQuoteRevisionHistoryFile(revoked.proxy);
  assert.equal(blockedParseRevoked.status, "blocked");
  assert.equal(blockedParseRevoked.history, null);
  assert.equal(blockedParseRevoked.diagnostics[0], "Teklif revizyon geçmişi dosyası JSON metni olmalıdır.");
  assertNoLeak(blockedParseRevoked.diagnostics);
});

test("DOM-060 yeni revizyonlarda kaynak satır eşlemesi eksik veya yinelenen olamaz", () => {
  const missingLineMapping = createSnapshot();
  missingLineMapping.quoteSummary.lineSources.pop();
  const missingMappingResult = createProjectQuoteRevision(createFirstRevision({
    pricingSnapshot: missingLineMapping
  }));
  assert.equal(missingMappingResult.status, "blocked");
  assert.match(missingMappingResult.diagnostics[0], /kaynak eşlemesi satır sayısı/);

  const duplicateSourceSnapshot = createSnapshot();
  const duplicateSummary = duplicateSourceSnapshot.quoteSummary;
  const duplicateCost = duplicateSummary.costSummary;
  assert.ok(duplicateCost);
  const materialIndex = duplicateCost.lines.findIndex((line) => line.category === "material");
  assert.ok(materialIndex >= 0);
  const materialLine = duplicateCost.lines[materialIndex];
  const materialSource = duplicateSummary.lineSources[materialIndex];
  const duplicateLine = { ...materialLine, id: "duplicate-material-source-line" };
  duplicateCost.lines.push(duplicateLine);
  duplicateSummary.lineSources.push({
    ...materialSource,
    costLineId: duplicateLine.id,
    ...(materialSource.sourcePartIds === undefined ? {} : { sourcePartIds: [...materialSource.sourcePartIds] })
  });
  duplicateCost.lineCount += 1;
  duplicateCost.categoryTotalsMinor[duplicateLine.category] += duplicateLine.lineTotalMinor;
  duplicateCost.grandTotalMinor += duplicateLine.lineTotalMinor;
  duplicateSummary.requiredLineCount += 1;
  duplicateSummary.pricedLineCount += 1;
  const duplicateSourceResult = createProjectQuoteRevision(createFirstRevision({
    pricingSnapshot: duplicateSourceSnapshot
  }));
  assert.equal(duplicateSourceResult.status, "blocked");
  assert.match(duplicateSourceResult.diagnostics[0], /kaynak satırı eşlemesi yinelenemez/);

  const duplicateCostLineMapping = structuredClone(duplicateSourceSnapshot);
  duplicateCostLineMapping.quoteSummary.lineSources[1].costLineId =
    duplicateCostLineMapping.quoteSummary.lineSources[0].costLineId;
  const duplicateCostLineResult = createProjectQuoteRevision(createFirstRevision({
    pricingSnapshot: duplicateCostLineMapping
  }));
  assert.equal(duplicateCostLineResult.status, "blocked");
  assert.match(duplicateCostLineResult.diagnostics[0], /kaynak eşlemesi maliyet satırı kimliğiyle uyuşmuyor/);
});

test("DOM-060 yeni material tüketim satırları Part provenance olmadan revizyona alınmaz", () => {
  const snapshot = createSnapshot();
  const materialIndex = snapshot.quoteSummary.costSummary.lines.findIndex((line) => line.category === "material");
  assert.ok(materialIndex >= 0);
  delete snapshot.quoteSummary.lineSources[materialIndex].sourcePartIds;
  const result = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: snapshot }));
  assert.equal(result.status, "blocked");
  assert.equal(result.revision, null);
  assert.match(result.diagnostics[0], /kaynak Part kimlikleriyle eşleşmelidir/);
});

test("DOM-060 yeni revizyonlarda kaynak türü ve maliyet kategorisi uyumsuzluğu fail-closed", () => {
  const snapshot = createSnapshot();
  const materialIndex = snapshot.quoteSummary.costSummary.lines.findIndex((line) => line.category === "material");
  assert.ok(materialIndex >= 0);
  const cost = snapshot.quoteSummary.costSummary;
  const line = cost.lines[materialIndex];
  const materialSource = snapshot.quoteSummary.lineSources[materialIndex];
  delete materialSource.resourceType;
  delete materialSource.resourceId;
  delete materialSource.unit;
  cost.categoryTotalsMinor.material -= line.lineTotalMinor;
  cost.categoryTotalsMinor.labor += line.lineTotalMinor;
  line.category = "labor";
  const result = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: snapshot }));
  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics[0], /kaynak türü maliyet kategorisiyle uyuşmuyor/);
});

test("DOM-060 legacy revision v1 provenance marker olmadan uyumlu kalır; strict marker eksik Part ID'leri engeller", () => {
  const history = createTwoRevisionHistory();
  for (const revision of history.revisions) {
    const quote = revision.pricingSnapshot.quoteSummary;
    const cost = quote.costSummary;
    for (let index = 0; index < cost.lines.length; index += 1) {
      if (cost.lines[index].category === "material") {
        delete quote.lineSources[index].sourcePartIds;
      }
    }
  }
  const legacyResult = validateProjectQuoteRevisionHistory(history);
  assert.equal(legacyResult.status, "ready");

  const strictHistory = structuredClone(history);
  strictHistory.revisions[1].sourceIntegrityVersion = 1;
  const strictResult = validateProjectQuoteRevisionHistory(strictHistory);
  assert.equal(strictResult.status, "blocked");
  assert.equal(strictResult.history, null);
  assert.match(strictResult.diagnostics[0], /kaynak Part kimlikleriyle eşleşmelidir/);
});


test("DOM-061 structured edge directions compare independently of display descriptions", () => {
  const topSnapshot = createSnapshotWithQuoteLines([createEdgeQuoteLine({
    id: "edge-direction-top-r1", edge: "üst", edgeDirection: "top", description: "Kenar bandı",
    quantity: 0.42, unit: "m", unitPriceMinor: 25, sourceReference: "edge-band-catalog:v1",
    sourceId: "edge-direction-source", sourcePartIds: ["part-direction"]
  })]);
  const rightSnapshot = createSnapshotWithQuoteLines([createEdgeQuoteLine({
    id: "edge-direction-right-r2", edge: "sağ", edgeDirection: "right", description: "Kenar bandı",
    quantity: 0.42, unit: "m", unitPriceMinor: 25, sourceReference: "edge-band-catalog:v1",
    sourceId: "edge-direction-source", sourcePartIds: ["part-direction"]
  })]);
  const comparison = compareProjectQuoteRevisions(
    createHistoryWithSnapshots(topSnapshot, rightSnapshot), "quote-r1", "quote-r2"
  );
  assert.equal(comparison.status, "ready");
  assert.equal(comparison.comparison.lineChanges.length, 2);
  const removed = comparison.comparison.lineChanges.find((change) => change.type === "removed");
  const added = comparison.comparison.lineChanges.find((change) => change.type === "added");
  assert.equal(removed?.from.edgeDirection, "top");
  assert.equal(added?.to.edgeDirection, "right");
  assert.equal(removed?.from.description, "Kenar bandı");
  assert.equal(added?.to.description, "Kenar bandı");
});

test("DOM-061 structured edge direction rejects unknown values and non-material quote lines", () => {
  const invalidDirectionSnapshot = createSnapshotWithQuoteLines([createEdgeQuoteLine({
    id: "edge-invalid-direction", edge: "ön", edgeDirection: "front", description: "Kenar bandı",
    quantity: 1, unit: "m", unitPriceMinor: 25, sourceReference: "edge-band-catalog:v1",
    sourceId: "edge-invalid-source", sourcePartIds: ["part-invalid"]
  })]);
  const invalidDirection = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: invalidDirectionSnapshot }));
  assert.equal(invalidDirection.status, "blocked");
  assert.match(invalidDirection.diagnostics[0], /top, bottom, left veya right/);

  const nonMaterialSnapshot = createSnapshot();
  const laborLine = nonMaterialSnapshot.quoteSummary.costSummary.lines.find((line) => line.category === "labor");
  assert.ok(laborLine);
  laborLine.edgeDirection = "top";
  const nonMaterial = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: nonMaterialSnapshot }));
  assert.equal(nonMaterial.status, "blocked");
  assert.match(nonMaterial.diagnostics[0], /yalnızca material maliyet satırlarında/);
});


test("DOM-065 revision comparison preserves waste/profit added, removed and changed source provenance and reconciles deltas", () => {
  const fromSnapshot = createSnapshotWithQuoteAdjustmentLines([
    { id: "waste-change", category: "waste", description: "Fire", sourceId: "waste-change", sourceReference: "fire:v1", unitPriceMinor: 100 },
    { id: "waste-remove", category: "waste", description: "Eski fire", sourceId: "waste-remove", sourceReference: "fire:remove:v1", unitPriceMinor: 25 },
    { id: "profit-change", category: "profit", description: "Kâr", sourceId: "profit-change", sourceReference: "profit:v1", unitPriceMinor: 300 },
    { id: "profit-remove", category: "profit", description: "Eski kâr", sourceId: "profit-remove", sourceReference: "profit:remove:v1", unitPriceMinor: 50 }
  ]);
  const toSnapshot = createSnapshotWithQuoteAdjustmentLines([
    { id: "waste-change", category: "waste", description: "Fire", sourceId: "waste-change", sourceReference: "fire:v2", unitPriceMinor: 150 },
    { id: "waste-add", category: "waste", description: "Yeni fire", sourceId: "waste-add", sourceReference: "fire:add:v1", unitPriceMinor: 100 },
    { id: "profit-change", category: "profit", description: "Kâr", sourceId: "profit-change", sourceReference: "profit:v2", unitPriceMinor: 350 },
    { id: "profit-add", category: "profit", description: "Yeni kâr", sourceId: "profit-add", sourceReference: "profit:add:v1", unitPriceMinor: 200 }
  ]);
  const comparison = compareProjectQuoteRevisions(createHistoryWithSnapshots(fromSnapshot, toSnapshot), "quote-r1", "quote-r2");
  assert.equal(comparison.status, "ready");
  assert.equal(comparison.comparison.lineChanges.length, 6);
  assert.deepEqual(
    comparison.comparison.lineChanges.reduce((counts, change) => { counts[change.type] += 1; return counts; }, { added: 0, removed: 0, changed: 0 }),
    { added: 2, removed: 2, changed: 2 }
  );
  assert.deepEqual(comparison.comparison.categoryDeltasMinor, {
    material: 0, hardware: 0, labor: 0, operation: 0, waste: 125, profit: 200
  });
  assert.equal(comparison.comparison.grandTotalDeltaMinor, 325);
  const find = sourceId => comparison.comparison.lineChanges.find(change => (change.from ?? change.to)?.sourceId === sourceId);
  const wasteChanged = find("waste-change");
  assert.equal(wasteChanged.type, "changed");
  assert.equal(wasteChanged.from.sourceReference, "fire:v1");
  assert.equal(wasteChanged.to.sourceReference, "fire:v2");
  assert.equal(wasteChanged.from.lineTotalMinor, 100);
  assert.equal(wasteChanged.to.lineTotalMinor, 150);
  const wasteAdded = find("waste-add");
  assert.equal(wasteAdded.type, "added");
  assert.equal(wasteAdded.to.sourceReference, "fire:add:v1");
  const wasteRemoved = find("waste-remove");
  assert.equal(wasteRemoved.type, "removed");
  assert.equal(wasteRemoved.from.sourceReference, "fire:remove:v1");
  const profitChanged = find("profit-change");
  assert.equal(profitChanged.type, "changed");
  assert.equal(profitChanged.from.sourceReference, "profit:v1");
  assert.equal(profitChanged.to.sourceReference, "profit:v2");
  const profitAdded = find("profit-add");
  assert.equal(profitAdded.type, "added");
  assert.equal(profitAdded.to.sourceReference, "profit:add:v1");
  const profitRemoved = find("profit-remove");
  assert.equal(profitRemoved.type, "removed");
  assert.equal(profitRemoved.from.sourceReference, "profit:remove:v1");
});
test("DOM-078B material catalog identity changes are separate comparison lines", () => {
  const fromSnapshot = createSnapshot();
  const toSnapshot = createSnapshot();
  const fromMaterialLine = fromSnapshot.quoteSummary.costSummary.lines.find(line => line.category === "material");
  const toMaterialLine = toSnapshot.quoteSummary.costSummary.lines.find(line => line.category === "material");
  assert.ok(fromMaterialLine);
  assert.ok(toMaterialLine);
  const fromSource = fromSnapshot.quoteSummary.lineSources.find(source => source.costLineId === fromMaterialLine.id);
  const toSource = toSnapshot.quoteSummary.lineSources.find(source => source.costLineId === toMaterialLine.id);
  assert.ok(fromSource);
  assert.ok(toSource);
  assert.equal(fromSource.resourceType, "material");
  assert.equal(fromSource.resourceId, "mdf-18");
  assert.equal(fromSource.unit, "m2");
  toSource.resourceId = "mdf-18-alternate";

  const result = compareProjectQuoteRevisions(createHistoryWithSnapshots(fromSnapshot, toSnapshot), "quote-r1", "quote-r2");
  assert.equal(result.status, "ready");
  const materialChanges = result.comparison.lineChanges.filter(change => (change.from ?? change.to)?.category === "material");
  assert.equal(materialChanges.length, 2);
  assert.deepEqual(materialChanges.reduce((counts, change) => { counts[change.type] += 1; return counts; }, { added: 0, removed: 0, changed: 0 }),
    { added: 1, removed: 1, changed: 0 });
  assert.equal(materialChanges.find(change => change.type === "removed").from.sourceId, fromSource.sourceId);
  assert.equal(materialChanges.find(change => change.type === "added").to.sourceId, toSource.sourceId);
});

test("DOM-084 catalog resource identity changes stay added/removed and survive comparison JSON v2 and CSV v5", () => {
  const fromSnapshot = createSnapshot();
  const toSnapshot = createSnapshot();
  const fromLine = fromSnapshot.quoteSummary.costSummary.lines.find(line => line.category === "material");
  const toLine = toSnapshot.quoteSummary.costSummary.lines.find(line => line.category === "material");
  assert.ok(fromLine);
  assert.ok(toLine);
  const fromSource = fromSnapshot.quoteSummary.lineSources.find(source => source.costLineId === fromLine.id);
  const toSource = toSnapshot.quoteSummary.lineSources.find(source => source.costLineId === toLine.id);
  assert.ok(fromSource);
  assert.ok(toSource);
  assert.equal(fromSource.resourceType, "material");
  assert.equal(fromSource.resourceId, "mdf-18");
  assert.equal(fromSource.unit, "m2");

  // Keep source/Part identity stable while the actual catalog resource and unit change.
  toSource.sourceId = fromSource.sourceId;
  toSource.resourceType = "edge-banding";
  toSource.resourceId = "pvc-1";
  toSource.unit = "m";
  toLine.quantity = 0.3;
  toLine.unit = "m";
  toLine.unitPriceMinor = 1000;
  toLine.lineTotalMinor = calculateProjectCostLineTotalMinor(toLine.quantity, toLine.unitPriceMinor);
  const materialDeltaMinor = toLine.lineTotalMinor - fromLine.lineTotalMinor;
  toSnapshot.quoteSummary.costSummary.categoryTotalsMinor.material += materialDeltaMinor;
  toSnapshot.quoteSummary.costSummary.grandTotalMinor += materialDeltaMinor;

  const result = compareProjectQuoteRevisions(
    createHistoryWithSnapshots(fromSnapshot, toSnapshot),
    "quote-r1",
    "quote-r2"
  );
  assert.equal(result.status, "ready");
  assert.ok(result.comparison);
  const changes = result.comparison.lineChanges.filter(change => (change.from ?? change.to)?.sourceId === fromSource.sourceId);
  assert.equal(changes.length, 2);
  assert.deepEqual(changes.map(change => change.type).sort(), ["added", "removed"]);
  const removed = changes.find(change => change.type === "removed");
  const added = changes.find(change => change.type === "added");
  assert.ok(removed);
  assert.ok(added);
  assert.equal(removed.from.resourceType, "material");
  assert.equal(removed.from.resourceId, "mdf-18");
  assert.equal(removed.from.resourceUnit, "m2");
  assert.deepEqual(removed.from.sourcePartIds, fromSource.sourcePartIds);
  assert.equal(added.to.resourceType, "edge-banding");
  assert.equal(added.to.resourceId, "pvc-1");
  assert.equal(added.to.resourceUnit, "m");
  assert.equal(added.to.unit, "m");
  assert.deepEqual(added.to.sourcePartIds, fromSource.sourcePartIds);
  assert.equal(result.comparison.categoryDeltasMinor.material, materialDeltaMinor);
  assert.equal(result.comparison.grandTotalDeltaMinor, materialDeltaMinor);

  const json = serializeProjectQuoteRevisionComparisonFile(result);
  assert.equal(json.status, "ready", json.diagnostics.join("; "));
  assert.equal(JSON.parse(json.json).schemaVersion, 2);
  const parsedJson = parseProjectQuoteRevisionComparisonFile(json.json);
  assert.equal(parsedJson.status, "ready", parsedJson.diagnostics.join("; "));
  assert.deepEqual(parsedJson.comparison, result.comparison);

  const csv = serializeProjectQuoteRevisionComparisonCsv(result);
  assert.equal(csv.status, "ready", csv.diagnostics.join("; "));
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  const parsedCsv = parseProjectQuoteRevisionComparisonCsv(csv.csv);
  assert.equal(parsedCsv.status, "ready", parsedCsv.diagnostics.join("; "));
  assert.deepEqual(parsedCsv.comparison, result.comparison);
});


test("DOM-085 price source reference changes remain value changes with unchanged catalog and Part provenance", () => {
  const fromSnapshot = createSnapshot();
  const toSnapshot = createSnapshot();
  const fromLine = fromSnapshot.quoteSummary.costSummary.lines.find(line => line.category === "material");
  const toLine = toSnapshot.quoteSummary.costSummary.lines.find(line => line.category === "material");
  assert.ok(fromLine);
  assert.ok(toLine);
  const fromSource = fromSnapshot.quoteSummary.lineSources.find(source => source.costLineId === fromLine.id);
  const toSource = toSnapshot.quoteSummary.lineSources.find(source => source.costLineId === toLine.id);
  assert.ok(fromSource);
  assert.ok(toSource);

  // Only the price-list/source reference changes; catalog resource and Part identity stay fixed.
  toSource.sourceType = fromSource.sourceType;
  toSource.sourceId = fromSource.sourceId;
  toSource.resourceType = fromSource.resourceType;
  toSource.resourceId = fromSource.resourceId;
  toSource.unit = fromSource.unit;
  toSource.sourcePartIds = [...fromSource.sourcePartIds];
  toLine.sourceReference = fromLine.sourceReference + ":price-source-v2";
  assert.deepEqual(
    { type: fromSource.resourceType, id: fromSource.resourceId, unit: fromSource.unit, partIds: fromSource.sourcePartIds },
    { type: toSource.resourceType, id: toSource.resourceId, unit: toSource.unit, partIds: toSource.sourcePartIds }
  );

  const result = compareProjectQuoteRevisions(createHistoryWithSnapshots(fromSnapshot, toSnapshot), "quote-r1", "quote-r2");
  assert.equal(result.status, "ready");
  assert.ok(result.comparison);
  const changes = result.comparison.lineChanges.filter(change => (change.from ?? change.to)?.sourceId === fromSource.sourceId);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].type, "changed");
  assert.equal(changes[0].from.sourceReference, fromLine.sourceReference);
  assert.equal(changes[0].to.sourceReference, toLine.sourceReference);
  assert.deepEqual(changes[0].from.sourcePartIds, fromSource.sourcePartIds);
  assert.deepEqual(changes[0].to.sourcePartIds, toSource.sourcePartIds);
  assert.equal(result.comparison.categoryDeltasMinor.material, 0);
  assert.equal(result.comparison.grandTotalDeltaMinor, 0);

  const json = serializeProjectQuoteRevisionComparisonFile(result);
  assert.equal(json.status, "ready", json.diagnostics.join("; "));
  assert.equal(JSON.parse(json.json).schemaVersion, 2);
  const parsedJson = parseProjectQuoteRevisionComparisonFile(json.json);
  assert.equal(parsedJson.status, "ready", parsedJson.diagnostics.join("; "));
  assert.deepEqual(parsedJson.comparison, result.comparison);

  const csv = serializeProjectQuoteRevisionComparisonCsv(result);
  assert.equal(csv.status, "ready", csv.diagnostics.join("; "));
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  const parsedCsv = parseProjectQuoteRevisionComparisonCsv(csv.csv);
  assert.equal(parsedCsv.status, "ready", parsedCsv.diagnostics.join("; "));
  assert.deepEqual(parsedCsv.comparison, result.comparison);
});

test("DOM-086 Part provenance-only changes split into removed and added quote lines", () => {
  const fromSnapshot = createSnapshot();
  const toSnapshot = createSnapshot();
  const fromLine = fromSnapshot.quoteSummary.costSummary.lines.find(line => line.category === "material");
  const toLine = toSnapshot.quoteSummary.costSummary.lines.find(line => line.category === "material");
  assert.ok(fromLine);
  assert.ok(toLine);
  const fromSource = fromSnapshot.quoteSummary.lineSources.find(source => source.costLineId === fromLine.id);
  const toSource = toSnapshot.quoteSummary.lineSources.find(source => source.costLineId === toLine.id);
  assert.ok(fromSource);
  assert.ok(toSource);
  assert.ok(fromSource.sourcePartIds.length > 0);

  // Keep catalog/source identity and pricing stable; only the responsible Part IDs change.
  toSource.sourceType = fromSource.sourceType;
  toSource.sourceId = fromSource.sourceId;
  toSource.resourceType = fromSource.resourceType;
  toSource.resourceId = fromSource.resourceId;
  toSource.unit = fromSource.unit;
  toSource.sourcePartIds = fromSource.sourcePartIds.map(partId => partId + "-v2");
  assert.notDeepEqual(toSource.sourcePartIds, fromSource.sourcePartIds);
  assert.deepEqual(
    { type: fromSource.resourceType, id: fromSource.resourceId, unit: fromSource.unit, sourceId: fromSource.sourceId },
    { type: toSource.resourceType, id: toSource.resourceId, unit: toSource.unit, sourceId: toSource.sourceId }
  );

  const result = compareProjectQuoteRevisions(createHistoryWithSnapshots(fromSnapshot, toSnapshot), "quote-r1", "quote-r2");
  assert.equal(result.status, "ready");
  assert.ok(result.comparison);
  const changes = result.comparison.lineChanges.filter(change => (change.from ?? change.to)?.sourceId === fromSource.sourceId);
  assert.equal(changes.length, 2);
  const removed = changes.find(change => change.type === "removed");
  const added = changes.find(change => change.type === "added");
  assert.ok(removed);
  assert.ok(added);
  assert.equal(removed.to, null);
  assert.equal(added.from, null);
  assert.deepEqual(removed.from.sourcePartIds, fromSource.sourcePartIds);
  assert.deepEqual(added.to.sourcePartIds, toSource.sourcePartIds);
  assert.deepEqual(
    { type: removed.from.resourceType, id: removed.from.resourceId, unit: removed.from.resourceUnit },
    { type: added.to.resourceType, id: added.to.resourceId, unit: added.to.resourceUnit }
  );
  assert.equal(removed.from.quantity, added.to.quantity);
  assert.equal(removed.from.unit, added.to.unit);
  assert.equal(removed.from.unitPriceMinor, added.to.unitPriceMinor);
  assert.equal(removed.from.lineTotalMinor, added.to.lineTotalMinor);
  assert.equal(result.comparison.categoryDeltasMinor.material, 0);
  assert.equal(result.comparison.grandTotalDeltaMinor, 0);

  const json = serializeProjectQuoteRevisionComparisonFile(result);
  assert.equal(json.status, "ready", json.diagnostics.join("; "));
  assert.equal(JSON.parse(json.json).schemaVersion, 2);
  const parsedJson = parseProjectQuoteRevisionComparisonFile(json.json);
  assert.equal(parsedJson.status, "ready", parsedJson.diagnostics.join("; "));
  assert.deepEqual(parsedJson.comparison, result.comparison);

  const csv = serializeProjectQuoteRevisionComparisonCsv(result);
  assert.equal(csv.status, "ready", csv.diagnostics.join("; "));
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  const parsedCsv = parseProjectQuoteRevisionComparisonCsv(csv.csv);
  assert.equal(parsedCsv.status, "ready", parsedCsv.diagnostics.join("; "));
  assert.deepEqual(parsedCsv.comparison, result.comparison);
});

test("roll purchase lines retain source metadata in immutable quote revisions", () => {
  const result = createProjectQuoteRevision(createFirstRevision({
    pricingSnapshot: createRollSnapshot()
  }));

  assert.equal(result.status, "ready");
  assert.ok(result.revision);
  const summary = result.revision.pricingSnapshot.quoteSummary;
  const rollLine = summary.costSummary.lines.find(line => line.unit === "rulo");
  const rollSource = summary.lineSources.find(source => source.unit === "rulo");
  assert.ok(rollLine);
  assert.ok(rollSource);
  assert.equal(rollLine.quantity, 2);
  assert.equal(rollSource.rollCount, 2);
  assert.equal(rollSource.rollLengthMm, 100000);
  assert.equal(rollSource.purchasedLengthMm, 200000);
  assert.deepEqual(rollSource.sourcePartIds, ["part-a", "part-b"]);
  assert.deepEqual(rollSource.furnitureIds, ["cabinet-a"]);
  assert.equal(rollSource.planSourceReference, "roll-spec:v1");
  assert.equal(rollSource.priceSourceReference, "roll-prices:v1");
});

test("roll count and purchased length must reconcile with the roll cost line", () => {
  const countSnapshot = createRollSnapshot();
  const countSource = countSnapshot.quoteSummary.lineSources.find(item => item.unit === "rulo");
  assert.ok(countSource);
  countSource.rollCount = 1;
  const countResult = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: countSnapshot }));
  assert.equal(countResult.status, "blocked");
  assert.match(countResult.diagnostics.join(" "), /rulo adedi.*quantity/);

  const lengthSnapshot = createRollSnapshot();
  const lengthSource = lengthSnapshot.quoteSummary.lineSources.find(item => item.unit === "rulo");
  assert.ok(lengthSource);
  lengthSource.purchasedLengthMm = 100000;
  const lengthResult = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: lengthSnapshot }));
  assert.equal(lengthResult.status, "blocked");
  assert.match(lengthResult.diagnostics.join(" "), /satın alınan uzunluğu rulo adedi ve rulo uzunluğuyla uyuşmuyor/);
});

test("rulo unit without edge-band source metadata is rejected", () => {
  const snapshot = createSnapshotWithQuoteLines([
    createEdgeQuoteLine({
      id: "edge-roll-untracked",
      edge: "rulo",
      quantity: 1,
      unit: "rulo",
      unitPriceMinor: 1,
      sourceReference: "roll-price:v1",
      sourceId: "edge-roll-untracked",
      sourcePartIds: ["part-a"],
      description: "Untracked roll line"
    })
  ]);
  const result = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: snapshot }));
  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics.join(" "), /Rulo birimi yalnızca edge-banding/);
});
test("DOM-087 multi-line Part provenance isolates changes to the affected material line", () => {
  const materialLines = (partA) => [
    {
      line: {
        id: "quote-material-part-a",
        category: "material",
        description: "MDF panel A",
        quantity: 1.25,
        unit: "m2",
        unitPriceMinor: 1250,
        currencyCode: "TRY",
        sourceReference: "material-price-list:2026-11"
      },
      source: {
        costLineId: "quote-material-part-a",
        sourceType: "production-consumption",
        sourceId: "material-source-part-a",
        resourceType: "material",
        resourceId: "mdf-18",
        unit: "m2",
        sourcePartIds: partA
      }
    },
    {
      line: {
        id: "quote-material-part-b",
        category: "material",
        description: "MDF panel B",
        quantity: 2,
        unit: "m2",
        unitPriceMinor: 1250,
        currencyCode: "TRY",
        sourceReference: "material-price-list:2026-11"
      },
      source: {
        costLineId: "quote-material-part-b",
        sourceType: "production-consumption",
        sourceId: "material-source-part-b",
        resourceType: "material",
        resourceId: "mdf-18",
        unit: "m2",
        sourcePartIds: ["part-b"]
      }
    }
  ];
  const fromSnapshot = createSnapshotWithQuoteLines(materialLines(["part-a"]));
  const toSnapshot = createSnapshotWithQuoteLines(materialLines(["part-a-v2"]));
  const result = compareProjectQuoteRevisions(
    createHistoryWithSnapshots(fromSnapshot, toSnapshot),
    "quote-r1",
    "quote-r2"
  );
  assert.equal(result.status, "ready");
  assert.ok(result.comparison);
  assert.equal(result.comparison.lineChanges.length, 2);

  const changedSourceId = "material-source-part-a";
  const changedLines = result.comparison.lineChanges.filter(
    change => (change.from ?? change.to)?.sourceId === changedSourceId
  );
  assert.equal(changedLines.length, 2);
  const removed = changedLines.find(change => change.type === "removed");
  const added = changedLines.find(change => change.type === "added");
  assert.ok(removed);
  assert.ok(added);
  assert.equal(removed.to, null);
  assert.equal(added.from, null);
  assert.deepEqual(removed.from.sourcePartIds, ["part-a"]);
  assert.deepEqual(added.to.sourcePartIds, ["part-a-v2"]);
  assert.equal(removed.from.lineTotalMinor, added.to.lineTotalMinor);

  const unchangedSourceId = "material-source-part-b";
  const unchangedLines = result.comparison.lineChanges.filter(
    change => (change.from ?? change.to)?.sourceId === unchangedSourceId
  );
  assert.equal(unchangedLines.length, 0);
  assert.equal(result.comparison.categoryDeltasMinor.material, 0);
  assert.equal(result.comparison.grandTotalDeltaMinor, 0);

  const json = serializeProjectQuoteRevisionComparisonFile(result);
  assert.equal(json.status, "ready", json.diagnostics.join("; "));
  assert.equal(JSON.parse(json.json).schemaVersion, 2);
  const parsedJson = parseProjectQuoteRevisionComparisonFile(json.json);
  assert.equal(parsedJson.status, "ready", parsedJson.diagnostics.join("; "));
  assert.deepEqual(parsedJson.comparison, result.comparison);

  const csv = serializeProjectQuoteRevisionComparisonCsv(result);
  assert.equal(csv.status, "ready", csv.diagnostics.join("; "));
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  const parsedCsv = parseProjectQuoteRevisionComparisonCsv(csv.csv);
  assert.equal(parsedCsv.status, "ready", parsedCsv.diagnostics.join("; "));
  assert.deepEqual(parsedCsv.comparison, result.comparison);
});



test("DOM-088 revision comparison and JSON/CSV exports are deterministic when quote lines and source mappings are reordered", () => {
  const materialLine = (id, description, sourceId, partId, quantity, unitPriceMinor) => ({
    line: {
      id, category: "material", description, quantity, unit: "m2",
      unitPriceMinor, currencyCode: "TRY", sourceReference: "materials:2026-11"
    },
    source: {
      costLineId: id, sourceType: "production-consumption", sourceId,
      resourceType: "material", resourceId: "mdf-18", unit: "m2",
      sourcePartIds: [partId]
    }
  });
  const fromEntries = [
    materialLine("quote-material-a", "MDF panel A", "material-source-a", "part-a", 1, 1000),
    materialLine("quote-material-b", "MDF panel B", "material-source-b", "part-b", 2, 1200)
  ];
  const toEntries = [
    materialLine("quote-material-b", "MDF panel B", "material-source-b", "part-b", 2.5, 1200),
    materialLine("quote-material-a", "MDF panel A", "material-source-a", "part-a", 1, 1000),
    materialLine("quote-material-c", "MDF panel C", "material-source-c", "part-c", 0.5, 1200)
  ];

  const reorderSnapshot = (snapshot, reorder) => {
    const lines = snapshot.quoteSummary.costSummary.lines;
    const sources = snapshot.quoteSummary.lineSources;
    const paired = lines.map((line, index) => ({ line, source: sources[index] }));
    const reordered = reorder(paired);
    lines.splice(0, lines.length, ...reordered.map(item => item.line));
    sources.splice(0, sources.length, ...reordered.map(item => item.source));
  };
  const compare = (reorderInputs) => {
    const fromSnapshot = createSnapshotWithQuoteLines(fromEntries);
    const toSnapshot = createSnapshotWithQuoteLines(toEntries);
    if (reorderInputs) {
      reorderSnapshot(fromSnapshot, pairs => pairs.reverse());
      reorderSnapshot(toSnapshot, pairs => pairs.slice(1).concat(pairs.slice(0, 1)));
    }
    const result = compareProjectQuoteRevisions(
      createHistoryWithSnapshots(fromSnapshot, toSnapshot), "quote-r1", "quote-r2"
    );
    assert.equal(result.status, "ready", result.diagnostics.join("; "));
    assert.ok(result.comparison);
    assert.deepEqual(result.comparison.lineChanges.map(change => ({
      type: change.type, sourceId: (change.from ?? change.to).sourceId
    })), [
      { type: "changed", sourceId: "material-source-b" },
      { type: "added", sourceId: "material-source-c" }
    ]);
    return result;
  };

  const ordered = compare(false);
  const reordered = compare(true);
  assert.deepEqual(reordered.comparison, ordered.comparison);

  const orderedJson = serializeProjectQuoteRevisionComparisonFile(ordered);
  const reorderedJson = serializeProjectQuoteRevisionComparisonFile(reordered);
  assert.equal(orderedJson.status, "ready", orderedJson.diagnostics.join("; "));
  assert.equal(reorderedJson.status, "ready", reorderedJson.diagnostics.join("; "));
  assert.equal(reorderedJson.json, orderedJson.json);
  const parsedJson = parseProjectQuoteRevisionComparisonFile(reorderedJson.json);
  assert.equal(parsedJson.status, "ready", parsedJson.diagnostics.join("; "));
  assert.deepEqual(parsedJson.comparison, ordered.comparison);

  const orderedCsv = serializeProjectQuoteRevisionComparisonCsv(ordered);
  const reorderedCsv = serializeProjectQuoteRevisionComparisonCsv(reordered);
  assert.equal(orderedCsv.status, "ready", orderedCsv.diagnostics.join("; "));
  assert.equal(reorderedCsv.status, "ready", reorderedCsv.diagnostics.join("; "));
  assert.equal(reorderedCsv.csv, orderedCsv.csv);
  const parsedCsv = parseProjectQuoteRevisionComparisonCsv(reorderedCsv.csv);
  assert.equal(parsedCsv.status, "ready", parsedCsv.diagnostics.join("; "));
  assert.deepEqual(parsedCsv.comparison, ordered.comparison);
});

test("DOM-089 quote revision rejects source mappings reordered independently from cost lines", () => {
  const entries = [
    {
      line: {
        id: "dom-089-cost-line-a",
        category: "material",
        description: "DOM-089 MDF panel A",
        quantity: 1.25,
        unit: "m2",
        unitPriceMinor: 1250,
        currencyCode: "TRY",
        sourceReference: "materials:dom-089"
      },
      source: {
        costLineId: "dom-089-cost-line-a",
        sourceType: "production-consumption",
        sourceId: "dom-089-source-a",
        resourceType: "material",
        resourceId: "mdf-18",
        unit: "m2",
        sourcePartIds: ["dom-089-part-a"]
      }
    },
    {
      line: {
        id: "dom-089-cost-line-b",
        category: "material",
        description: "DOM-089 MDF panel B",
        quantity: 2.5,
        unit: "m2",
        unitPriceMinor: 1500,
        currencyCode: "TRY",
        sourceReference: "materials:dom-089"
      },
      source: {
        costLineId: "dom-089-cost-line-b",
        sourceType: "production-consumption",
        sourceId: "dom-089-source-b",
        resourceType: "material",
        resourceId: "mdf-18",
        unit: "m2",
        sourcePartIds: ["dom-089-part-b"]
      }
    }
  ];
  const snapshot = createSnapshotWithQuoteLines(entries);
  const costSummary = snapshot.quoteSummary.costSummary;
  assert.ok(costSummary);

  const lineAIndex = costSummary.lines.findIndex(line => line.id === "dom-089-cost-line-a");
  const lineBIndex = costSummary.lines.findIndex(line => line.id === "dom-089-cost-line-b");
  const sourceAIndex = snapshot.quoteSummary.lineSources.findIndex(source => source.costLineId === "dom-089-cost-line-a");
  const sourceBIndex = snapshot.quoteSummary.lineSources.findIndex(source => source.costLineId === "dom-089-cost-line-b");
  assert.ok(lineAIndex >= 0 && lineBIndex >= 0 && sourceAIndex >= 0 && sourceBIndex >= 0);
  assert.notEqual(lineAIndex, lineBIndex);
  assert.notEqual(sourceAIndex, sourceBIndex);

  const sourceA = snapshot.quoteSummary.lineSources[sourceAIndex];
  snapshot.quoteSummary.lineSources[sourceAIndex] = snapshot.quoteSummary.lineSources[sourceBIndex];
  snapshot.quoteSummary.lineSources[sourceBIndex] = sourceA;

  const result = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: snapshot }));
  assert.equal(result.status, "blocked");
  assert.equal(result.revision, null);
  assert.match(
    result.diagnostics[0],
    /Teklif kaynak eşlemesi maliyet satırı kimliğiyle uyuşmuyor/
  );
});



test("DOM-090 three-revision r1-to-r3 comparison preserves Part provenance, totals and fail-closed selection", () => {
  const materialLine = (id, description, sourceId, partId, quantity, unitPriceMinor) => ({
    line: {
      id,
      category: "material",
      description,
      quantity,
      unit: "m2",
      unitPriceMinor,
      currencyCode: "TRY",
      sourceReference: "materials:dom-090"
    },
    source: {
      costLineId: id,
      sourceType: "production-consumption",
      sourceId,
      resourceType: "material",
      resourceId: "mdf-18",
      unit: "m2",
      sourcePartIds: [partId]
    }
  });
  const revisionOneSnapshot = createSnapshotWithQuoteLines([
    materialLine("dom-090-line-a", "DOM-090 panel A", "dom-090-source-a", "dom-090-part-a", 1, 1000),
    materialLine("dom-090-line-b", "DOM-090 panel B", "dom-090-source-b", "dom-090-part-b", 1, 500)
  ]);
  const revisionTwoSnapshot = createSnapshotWithQuoteLines([
    materialLine("dom-090-line-a", "DOM-090 panel A", "dom-090-source-a", "dom-090-part-a", 1.5, 1000),
    materialLine("dom-090-line-b", "DOM-090 panel B", "dom-090-source-b", "dom-090-part-b", 1, 500)
  ]);
  const revisionThreeSnapshot = createSnapshotWithQuoteLines([
    materialLine("dom-090-line-a", "DOM-090 panel A", "dom-090-source-a", "dom-090-part-a", 2, 1000),
    materialLine("dom-090-line-c", "DOM-090 panel C", "dom-090-source-c", "dom-090-part-c", 1, 300)
  ]);
  const history = {
    projectId: "project-42",
    revisions: [
      createHistoryRevision({ pricingSnapshot: revisionOneSnapshot }),
      createHistoryRevision({
        revisionId: "quote-r2",
        revisionNumber: 2,
        createdAt: "2026-11-17T11:00:00Z",
        previousRevisionId: "quote-r1",
        pricingSnapshot: revisionTwoSnapshot
      }),
      createHistoryRevision({
        revisionId: "quote-r3",
        revisionNumber: 3,
        createdAt: "2026-11-17T12:00:00Z",
        previousRevisionId: "quote-r2",
        pricingSnapshot: revisionThreeSnapshot
      })
    ]
  };

  const result = compareProjectQuoteRevisions(history, "quote-r1", "quote-r3");
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.comparison);
  assert.equal(result.comparison.fromRevisionNumber, 1);
  assert.equal(result.comparison.toRevisionNumber, 3);
  assert.equal(result.comparison.currencyCode, "TRY");
  assert.equal(result.comparison.categoryDeltasMinor.material, 800);
  assert.equal(result.comparison.grandTotalDeltaMinor, 800);

  const changes = result.comparison.lineChanges.filter(change =>
    ["dom-090-source-a", "dom-090-source-b", "dom-090-source-c"].includes((change.from ?? change.to)?.sourceId)
  );
  assert.equal(changes.length, 3);
  const changedA = changes.find(change => (change.from ?? change.to)?.sourceId === "dom-090-source-a");
  assert.equal(changedA?.type, "changed");
  assert.equal(changedA.from.quantity, 1);
  assert.equal(changedA.to.quantity, 2);
  assert.equal(changedA.from.lineTotalMinor, 1000);
  assert.equal(changedA.to.lineTotalMinor, 2000);
  assert.deepEqual(changedA.from.sourcePartIds, ["dom-090-part-a"]);
  assert.deepEqual(changedA.to.sourcePartIds, ["dom-090-part-a"]);

  const removedB = changes.find(change => (change.from ?? change.to)?.sourceId === "dom-090-source-b");
  assert.equal(removedB?.type, "removed");
  assert.equal(removedB.to, null);
  assert.deepEqual(removedB.from.sourcePartIds, ["dom-090-part-b"]);
  assert.equal(removedB.from.lineTotalMinor, 500);

  const addedC = changes.find(change => (change.from ?? change.to)?.sourceId === "dom-090-source-c");
  assert.equal(addedC?.type, "added");
  assert.equal(addedC.from, null);
  assert.deepEqual(addedC.to.sourcePartIds, ["dom-090-part-c"]);
  assert.equal(addedC.to.lineTotalMinor, 300);

  const json = serializeProjectQuoteRevisionComparisonFile(result);
  assert.equal(json.status, "ready", json.diagnostics.join("; "));
  assert.equal(JSON.parse(json.json).schemaVersion, 2);
  const parsedJson = parseProjectQuoteRevisionComparisonFile(json.json);
  assert.equal(parsedJson.status, "ready", parsedJson.diagnostics.join("; "));
  assert.deepEqual(parsedJson.comparison, result.comparison);

  const csv = serializeProjectQuoteRevisionComparisonCsv(result);
  assert.equal(csv.status, "ready", csv.diagnostics.join("; "));
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  const parsedCsv = parseProjectQuoteRevisionComparisonCsv(csv.csv);
  assert.equal(parsedCsv.status, "ready", parsedCsv.diagnostics.join("; "));
  assert.deepEqual(parsedCsv.comparison, result.comparison);

  const reversed = compareProjectQuoteRevisions(history, "quote-r3", "quote-r1");
  assert.equal(reversed.status, "blocked");
  assert.equal(reversed.comparison, null);
  assert.match(reversed.diagnostics[0], /Hedef revizyon başlangıç revizyonundan daha yeni olmalıdır/);

  const unknown = compareProjectQuoteRevisions(history, "quote-r1", "quote-r9");
  assert.equal(unknown.status, "blocked");
  assert.equal(unknown.comparison, null);
  assert.match(unknown.diagnostics[0], /doğrulanmış geçmişte bulunmalıdır/);
});

test("DOM-091 repeated source-line comparison across three revisions deterministically preserves Part provenance and exports", () => {
  const materialLine = (id, quantity, sourceId, partId) => ({
    line: {
      id,
      category: "material",
      description: "DOM-091 repeated MDF panel",
      quantity,
      unit: "m2",
      unitPriceMinor: 1000,
      currencyCode: "TRY",
      sourceReference: "materials:dom-091"
    },
    source: {
      costLineId: id,
      sourceType: "production-consumption",
      sourceId,
      resourceType: "material",
      resourceId: "mdf-18",
      unit: "m2",
      sourcePartIds: [partId]
    }
  });
  const revisionEntries = (revision, quantities) => [
    ...quantities.map((quantity, index) => materialLine(
      "dom-091-" + revision + "-repeat-" + (index + 1),
      quantity,
      "dom-091-repeated-source",
      "dom-091-part-a"
    )),
    materialLine(
      "dom-091-" + revision + "-stable",
      2,
      "dom-091-stable-source",
      "dom-091-part-b"
    )
  ];
  const reorderSnapshot = (snapshot, reorder) => {
    const lines = snapshot.quoteSummary.costSummary.lines;
    const sources = snapshot.quoteSummary.lineSources;
    const paired = lines.map((line, index) => ({ line, source: sources[index] }));
    const reordered = reorder(paired);
    lines.splice(0, lines.length, ...reordered.map(item => item.line));
    sources.splice(0, sources.length, ...reordered.map(item => item.source));
  };
  const compare = (reorderInputs) => {
    const revisionOneSnapshot = createSnapshotWithQuoteLines(revisionEntries("r1", [1, 1]));
    const revisionTwoSnapshot = createSnapshotWithQuoteLines(revisionEntries("r2", [1, 2]));
    const revisionThreeSnapshot = createSnapshotWithQuoteLines(revisionEntries("r3", [1, 2.5, 3]));
    if (reorderInputs) {
      reorderSnapshot(revisionOneSnapshot, pairs => pairs.reverse());
      reorderSnapshot(revisionTwoSnapshot, pairs => pairs.slice(1).concat(pairs.slice(0, 1)));
      reorderSnapshot(revisionThreeSnapshot, pairs => pairs.reverse());
    }
    const history = {
      projectId: "project-42",
      revisions: [
        createHistoryRevision({ pricingSnapshot: revisionOneSnapshot }),
        createHistoryRevision({
          revisionId: "quote-r2",
          revisionNumber: 2,
          createdAt: "2026-11-17T11:00:00Z",
          previousRevisionId: "quote-r1",
          pricingSnapshot: revisionTwoSnapshot
        }),
        createHistoryRevision({
          revisionId: "quote-r3",
          revisionNumber: 3,
          createdAt: "2026-11-17T12:00:00Z",
          previousRevisionId: "quote-r2",
          pricingSnapshot: revisionThreeSnapshot
        })
      ]
    };
    const result = compareProjectQuoteRevisions(history, "quote-r1", "quote-r3");
    assert.equal(result.status, "ready", result.diagnostics.join("; "));
    assert.ok(result.comparison);
    assert.equal(result.comparison.categoryDeltasMinor.material, 4500);
    assert.equal(result.comparison.grandTotalDeltaMinor, 4500);
    assert.deepEqual(result.comparison.lineChanges.map(change => ({
      type: change.type,
      fromQuantity: change.from?.quantity ?? null,
      toQuantity: change.to?.quantity ?? null,
      fromParts: change.from?.sourcePartIds ?? null,
      toParts: change.to?.sourcePartIds ?? null
    })), [
      {
        type: "changed",
        fromQuantity: 1,
        toQuantity: 2.5,
        fromParts: ["dom-091-part-a"],
        toParts: ["dom-091-part-a"]
      },
      {
        type: "added",
        fromQuantity: null,
        toQuantity: 3,
        fromParts: null,
        toParts: ["dom-091-part-a"]
      }
    ]);
    return result;
  };

  const ordered = compare(false);
  const reordered = compare(true);
  assert.deepEqual(reordered.comparison, ordered.comparison);

  const orderedJson = serializeProjectQuoteRevisionComparisonFile(ordered);
  const reorderedJson = serializeProjectQuoteRevisionComparisonFile(reordered);
  assert.equal(orderedJson.status, "ready", orderedJson.diagnostics.join("; "));
  assert.equal(reorderedJson.status, "ready", reorderedJson.diagnostics.join("; "));
  assert.equal(JSON.parse(orderedJson.json).schemaVersion, 2);
  assert.equal(reorderedJson.json, orderedJson.json);
  const parsedJson = parseProjectQuoteRevisionComparisonFile(reorderedJson.json);
  assert.equal(parsedJson.status, "ready", parsedJson.diagnostics.join("; "));
  assert.deepEqual(parsedJson.comparison, ordered.comparison);

  const orderedCsv = serializeProjectQuoteRevisionComparisonCsv(ordered);
  const reorderedCsv = serializeProjectQuoteRevisionComparisonCsv(reordered);
  assert.equal(orderedCsv.status, "ready", orderedCsv.diagnostics.join("; "));
  assert.equal(reorderedCsv.status, "ready", reorderedCsv.diagnostics.join("; "));
  assert.equal(reorderedCsv.csv, orderedCsv.csv);
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  const parsedCsv = parseProjectQuoteRevisionComparisonCsv(reorderedCsv.csv);
  assert.equal(parsedCsv.status, "ready", parsedCsv.diagnostics.join("; "));
  assert.deepEqual(parsedCsv.comparison, ordered.comparison);
});

test("DOM-092 strict revisions reject duplicate source identities while legacy histories remain comparable", () => {
  const repeatedMaterialLines = (revision, quantities) => quantities.map((quantity, index) => {
    const id = "dom-092-" + revision + "-material-" + (index + 1);
    return {
      line: {
        id,
        category: "material",
        description: "DOM-092 repeated material source",
        quantity,
        unit: "m2",
        unitPriceMinor: 1000,
        currencyCode: "TRY",
        sourceReference: "materials:dom-092"
      },
      source: {
        costLineId: id,
        sourceType: "production-consumption",
        sourceId: "dom-092-duplicate-source",
        resourceType: "material",
        resourceId: "mdf-18",
        unit: "m2",
        sourcePartIds: ["dom-092-part-a"]
      }
    };
  });

  const strictSnapshot = createSnapshotWithQuoteLines(repeatedMaterialLines("strict", [1, 2]));
  const strictResult = createProjectQuoteRevision(createFirstRevision({
    pricingSnapshot: strictSnapshot
  }));
  assert.equal(strictResult.status, "blocked");
  assert.equal(strictResult.revision, null);
  assert.match(strictResult.diagnostics[0], /kaynak satırı eşlemesi yinelenemez/);

  const legacyHistory = {
    projectId: "project-42",
    revisions: [
      createHistoryRevision({
        pricingSnapshot: createSnapshotWithQuoteLines(repeatedMaterialLines("r1", [1, 2]))
      }),
      createHistoryRevision({
        revisionId: "quote-r2",
        revisionNumber: 2,
        createdAt: "2026-11-17T11:00:00Z",
        previousRevisionId: "quote-r1",
        pricingSnapshot: createSnapshotWithQuoteLines(repeatedMaterialLines("r2", [2, 1]))
      })
    ]
  };
  const legacyValidation = validateProjectQuoteRevisionHistory(legacyHistory);
  assert.equal(legacyValidation.status, "ready", legacyValidation.diagnostics.join("; "));
  assert.equal(legacyValidation.history?.revisions.length, 2);

  const comparison = compareProjectQuoteRevisions(legacyValidation.history, "quote-r1", "quote-r2");
  assert.equal(comparison.status, "ready", comparison.diagnostics.join("; "));
  assert.ok(comparison.comparison);
  assert.deepEqual(comparison.comparison.lineChanges, []);
});



test("DOM-093 three-revision comparison isolates a single Part-provenance change and preserves zero-total exports", () => {
  const materialLine = (id, sourceId, sourcePartIds, quantity, unitPriceMinor) => ({
    line: {
      id,
      category: "material",
      description: "DOM-093 MDF panel",
      quantity,
      unit: "m2",
      unitPriceMinor,
      currencyCode: "TRY",
      sourceReference: "materials:dom-093"
    },
    source: {
      costLineId: id,
      sourceType: "production-consumption",
      sourceId,
      resourceType: "material",
      resourceId: "mdf-18",
      unit: "m2",
      sourcePartIds
    }
  });
  const revisionSnapshot = (revision, partA, quantityA) => createSnapshotWithQuoteLines([
    materialLine("dom-093-" + revision + "-part-a", "dom-093-source-a", [partA], quantityA, 1000),
    materialLine("dom-093-" + revision + "-part-b", "dom-093-source-b", ["dom-093-part-b"], 2, 500)
  ]);
  const revisionOneSnapshot = revisionSnapshot("r1", "dom-093-part-a", 1);
  const revisionTwoSnapshot = revisionSnapshot("r2", "dom-093-part-a", 1.5);
  const revisionThreeSnapshot = revisionSnapshot("r3", "dom-093-part-a-replaced", 1);
  const history = {
    projectId: "project-42",
    revisions: [
      createHistoryRevision({ pricingSnapshot: revisionOneSnapshot }),
      createHistoryRevision({
        revisionId: "quote-r2",
        revisionNumber: 2,
        createdAt: "2026-11-17T11:00:00Z",
        previousRevisionId: "quote-r1",
        pricingSnapshot: revisionTwoSnapshot
      }),
      createHistoryRevision({
        revisionId: "quote-r3",
        revisionNumber: 3,
        createdAt: "2026-11-17T12:00:00Z",
        previousRevisionId: "quote-r2",
        pricingSnapshot: revisionThreeSnapshot
      })
    ]
  };

  const result = compareProjectQuoteRevisions(history, "quote-r1", "quote-r3");
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.comparison);
  assert.equal(result.comparison.fromRevisionNumber, 1);
  assert.equal(result.comparison.toRevisionNumber, 3);
  assert.equal(result.comparison.categoryDeltasMinor.material, 0);
  assert.equal(result.comparison.grandTotalDeltaMinor, 0);
  assert.equal(result.comparison.lineChanges.length, 2);

  const changedPartLines = result.comparison.lineChanges.filter(
    change => (change.from ?? change.to)?.sourceId === "dom-093-source-a"
  );
  assert.equal(changedPartLines.length, 2);
  const removed = changedPartLines.find(change => change.type === "removed");
  const added = changedPartLines.find(change => change.type === "added");
  assert.ok(removed);
  assert.ok(added);
  assert.equal(removed.to, null);
  assert.equal(added.from, null);
  assert.deepEqual(removed.from.sourcePartIds, ["dom-093-part-a"]);
  assert.deepEqual(added.to.sourcePartIds, ["dom-093-part-a-replaced"]);
  assert.equal(removed.from.lineTotalMinor, added.to.lineTotalMinor);

  const unchangedPartLines = result.comparison.lineChanges.filter(
    change => (change.from ?? change.to)?.sourceId === "dom-093-source-b"
  );
  assert.equal(unchangedPartLines.length, 0);

  const json = serializeProjectQuoteRevisionComparisonFile(result);
  assert.equal(json.status, "ready", json.diagnostics.join("; "));
  assert.equal(JSON.parse(json.json).schemaVersion, 2);
  const parsedJson = parseProjectQuoteRevisionComparisonFile(json.json);
  assert.equal(parsedJson.status, "ready", parsedJson.diagnostics.join("; "));
  assert.deepEqual(parsedJson.comparison, result.comparison);

  const csv = serializeProjectQuoteRevisionComparisonCsv(result);
  assert.equal(csv.status, "ready", csv.diagnostics.join("; "));
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  const parsedCsv = parseProjectQuoteRevisionComparisonCsv(csv.csv);
  assert.equal(parsedCsv.status, "ready", parsedCsv.diagnostics.join("; "));
  assert.deepEqual(parsedCsv.comparison, result.comparison);
});

test("DOM-094 three-revision comparison reconciles fractional quantity rounding after a material price reduction", () => {
  const materialLine = (revision, sourceId, partId, quantity, unitPriceMinor, description) => {
    const id = "dom-094-" + revision + "-" + sourceId;
    return {
      line: {
        id,
        category: "material",
        description,
        quantity,
        unit: "m2",
        unitPriceMinor,
        currencyCode: "TRY",
        sourceReference: "materials:dom-094"
      },
      source: {
        costLineId: id,
        sourceType: "production-consumption",
        sourceId,
        resourceType: "material",
        resourceId: "mdf-18",
        unit: "m2",
        sourcePartIds: [partId]
      }
    };
  };
  const revisionSnapshot = (revision, panelQuantity, panelPriceMinor, roundingQuantity) =>
    createSnapshotWithQuoteLines([
      materialLine(revision, "panel", "dom-094-part-panel", panelQuantity, panelPriceMinor, "DOM-094 MDF panel"),
      materialLine(revision, "rounding", "dom-094-part-rounding", roundingQuantity, 1, "DOM-094 half-minor-unit rounding")
    ]);
  const revisions = [
    createHistoryRevision({
      pricingSnapshot: revisionSnapshot("r1", 0.375, 101, 0.5)
    }),
    createHistoryRevision({
      revisionId: "quote-r2",
      revisionNumber: 2,
      createdAt: "2026-11-17T11:00:00Z",
      previousRevisionId: "quote-r1",
      pricingSnapshot: revisionSnapshot("r2", 0.625, 90, 0.4)
    }),
    createHistoryRevision({
      revisionId: "quote-r3",
      revisionNumber: 3,
      createdAt: "2026-11-17T12:00:00Z",
      previousRevisionId: "quote-r2",
      pricingSnapshot: revisionSnapshot("r3", 0.375, 80, 0.5)
    })
  ];
  const history = { projectId: "project-42", revisions };
  const firstCost = revisions[0].pricingSnapshot.quoteSummary.costSummary;
  const middleCost = revisions[1].pricingSnapshot.quoteSummary.costSummary;
  const lastCost = revisions[2].pricingSnapshot.quoteSummary.costSummary;
  assert.ok(firstCost);
  assert.ok(middleCost);
  assert.ok(lastCost);
  const panelLine = cost => cost.lines.find(line => line.description === "DOM-094 MDF panel");
  const roundingLine = cost => cost.lines.find(line => line.description === "DOM-094 half-minor-unit rounding");
  assert.equal(panelLine(firstCost).lineTotalMinor, 38); // 0.375 * 101 = 37.875, half-up to 38
  assert.equal(panelLine(middleCost).lineTotalMinor, 56); // 0.625 * 90 = 56.25, half-up to 56
  assert.equal(panelLine(lastCost).lineTotalMinor, 30); // 0.375 * 80 = 30
  assert.equal(roundingLine(firstCost).lineTotalMinor, 1); // 0.5 * 1 rounds up
  assert.equal(roundingLine(middleCost).lineTotalMinor, 0); // 0.4 * 1 rounds down
  assert.equal(roundingLine(lastCost).lineTotalMinor, 1);

  const result = compareProjectQuoteRevisions(history, "quote-r1", "quote-r3");
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.comparison);
  assert.equal(result.comparison.fromRevisionNumber, 1);
  assert.equal(result.comparison.toRevisionNumber, 3);
  assert.deepEqual(result.comparison.categoryDeltasMinor, {
    material: -8, hardware: 0, labor: 0, operation: 0, waste: 0, profit: 0
  });
  assert.equal(result.comparison.grandTotalDeltaMinor, -8);
  assert.equal(result.comparison.lineChanges.length, 1);
  const changed = result.comparison.lineChanges[0];
  assert.equal(changed.type, "changed");
  assert.equal(changed.from.sourceId, "panel");
  assert.equal(changed.to.sourceId, "panel");
  assert.equal(changed.from.quantity, 0.375);
  assert.equal(changed.to.quantity, 0.375);
  assert.equal(changed.from.unitPriceMinor, 101);
  assert.equal(changed.to.unitPriceMinor, 80);
  assert.equal(changed.from.lineTotalMinor, 38);
  assert.equal(changed.to.lineTotalMinor, 30);

  const json = serializeProjectQuoteRevisionComparisonFile(result);
  assert.equal(json.status, "ready", json.diagnostics.join("; "));
  assert.equal(JSON.parse(json.json).schemaVersion, 2);
  const parsedJson = parseProjectQuoteRevisionComparisonFile(json.json);
  assert.equal(parsedJson.status, "ready", parsedJson.diagnostics.join("; "));
  assert.deepEqual(parsedJson.comparison, result.comparison);

  const csv = serializeProjectQuoteRevisionComparisonCsv(result);
  assert.equal(csv.status, "ready", csv.diagnostics.join("; "));
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  const parsedCsv = parseProjectQuoteRevisionComparisonCsv(csv.csv);
  assert.equal(parsedCsv.status, "ready", parsedCsv.diagnostics.join("; "));
  assert.deepEqual(parsedCsv.comparison, result.comparison);
});



test("DOM-095 three-revision mixed-category comparison reconciles changes, removals and additions", () => {
  const lineEntry = (id, category, description, quantity, unit, unitPriceMinor, source, sourceReference) => ({
    line: {
      id, category, description, quantity, unit, unitPriceMinor, currencyCode: "TRY",
      ...(sourceReference === undefined ? {} : { sourceReference })
    },
    source: { costLineId: id, ...source }
  });
  const revisionSnapshot = (entries) => {
    const snapshot = createSnapshot();
    const quoteSummary = snapshot.quoteSummary;
    const costSummary = quoteSummary.costSummary;
    assert.ok(costSummary);
    for (const entry of entries) {
      const lineTotalMinor = calculateProjectCostLineTotalMinor(entry.line.quantity, entry.line.unitPriceMinor);
      costSummary.lines.push({ ...entry.line, lineTotalMinor });
      quoteSummary.lineSources.push({
        ...entry.source,
        ...(entry.source.sourcePartIds === undefined ? {} : { sourcePartIds: [...entry.source.sourcePartIds] })
      });
      costSummary.categoryTotalsMinor[entry.line.category] += lineTotalMinor;
      costSummary.grandTotalMinor += lineTotalMinor;
    }
    costSummary.lineCount = costSummary.lines.length;
    quoteSummary.requiredLineCount += entries.length;
    quoteSummary.pricedLineCount += entries.length;
    return snapshot;
  };
  const material = (id, sourceId, partId, quantity, price) => lineEntry(
    id, "material", "DOM-095 material", quantity, "m2", price,
    { sourceType: "production-consumption", sourceId, resourceType: "material", resourceId: "mdf-18", unit: "m2", sourcePartIds: [partId] },
    "materials:dom-095"
  );
  const hardware = (price) => lineEntry(
    "dom-095-hardware", "hardware", "DOM-095 hardware", 2, "adet", price,
    { sourceType: "production-consumption", sourceId: "dom-095-hardware", sourcePartIds: ["dom-095-hardware-part"] },
    "hardware:dom-095"
  );
  const labor = (price) => lineEntry(
    "dom-095-labor", "labor", "DOM-095 labor", 1, "h", price,
    { sourceType: "labor-operation", sourceId: "dom-095-labor", tariffId: "dom-095-labor-tariff" },
    "labor:dom-095"
  );
  const operation = (price) => lineEntry(
    "dom-095-operation", "operation", "DOM-095 operation", 1, "op", price,
    { sourceType: "labor-operation", sourceId: "dom-095-operation", tariffId: "dom-095-operation-tariff" },
    "operation:dom-095"
  );
  const waste = (price) => lineEntry(
    "dom-095-waste", "waste", "DOM-095 waste", 1, "kalem", price,
    { sourceType: "quote-adjustment", sourceId: "dom-095-waste" },
    "waste:dom-095"
  );
  const profit = (price) => lineEntry(
    "dom-095-profit", "profit", "DOM-095 profit", 1, "kalem", price,
    { sourceType: "quote-adjustment", sourceId: "dom-095-profit" },
    "profit:dom-095"
  );

  const fromSnapshot = revisionSnapshot([
    material("dom-095-panel", "dom-095-panel-source", "dom-095-panel-part", 1.25, 1000),
    hardware(250),
    labor(200),
    operation(400),
    waste(300),
    profit(150)
  ]);
  const toSnapshot = revisionSnapshot([
    material("dom-095-panel", "dom-095-panel-source", "dom-095-panel-part", 1.25, 800),
    material("dom-095-extra-material", "dom-095-extra-source", "dom-095-extra-part", 0.5, 600),
    hardware(300),
    labor(250),
    waste(100),
    profit(150)
  ]);
  const middleSnapshot = revisionSnapshot([
    operation(9999)
  ]);
  const history = {
    projectId: "project-42",
    revisions: [
      createHistoryRevision({ pricingSnapshot: fromSnapshot }),
      createHistoryRevision({
        revisionId: "quote-r2",
        revisionNumber: 2,
        createdAt: "2026-11-17T11:00:00Z",
        previousRevisionId: "quote-r1",
        pricingSnapshot: middleSnapshot
      }),
      createHistoryRevision({
        revisionId: "quote-r3",
        revisionNumber: 3,
        createdAt: "2026-11-17T12:00:00Z",
        previousRevisionId: "quote-r2",
        pricingSnapshot: toSnapshot
      })
    ]
  };

  const result = compareProjectQuoteRevisions(history, "quote-r1", "quote-r3");
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.comparison);
  assert.deepEqual(result.comparison.categoryDeltasMinor, {
    material: 50, hardware: 100, labor: 50, operation: -400, waste: -200, profit: 0
  });
  assert.equal(result.comparison.grandTotalDeltaMinor, -400);
  assert.equal(
    Object.values(result.comparison.categoryDeltasMinor).reduce((sum, delta) => sum + delta, 0),
    result.comparison.grandTotalDeltaMinor
  );
  assert.deepEqual(
    result.comparison.lineChanges.reduce((counts, change) => {
      counts[change.type] += 1;
      return counts;
    }, { added: 0, removed: 0, changed: 0 }),
    { added: 1, removed: 1, changed: 4 }
  );
  const findChanges = sourceId => result.comparison.lineChanges.filter(
    change => (change.from ?? change.to)?.sourceId === sourceId
  );
  const panelChange = findChanges("dom-095-panel-source");
  assert.equal(panelChange.length, 1);
  assert.equal(panelChange[0].type, "changed");
  assert.equal(panelChange[0].from.lineTotalMinor, 1250);
  assert.equal(panelChange[0].to.lineTotalMinor, 1000);
  assert.equal(panelChange[0].from.unitPriceMinor, 1000);
  assert.equal(panelChange[0].to.unitPriceMinor, 800);
  assert.deepEqual(panelChange[0].from.sourcePartIds, ["dom-095-panel-part"]);
  assert.deepEqual(panelChange[0].to.sourcePartIds, ["dom-095-panel-part"]);
  const addedMaterial = findChanges("dom-095-extra-source");
  assert.equal(addedMaterial.length, 1);
  assert.equal(addedMaterial[0].type, "added");
  assert.equal(addedMaterial[0].from, null);
  assert.equal(addedMaterial[0].to.lineTotalMinor, 300);
  assert.deepEqual(addedMaterial[0].to.sourcePartIds, ["dom-095-extra-part"]);
  assert.equal(findChanges("dom-095-hardware")[0].to.lineTotalMinor, 600);
  assert.equal(findChanges("dom-095-labor")[0].to.lineTotalMinor, 250);
  assert.equal(findChanges("dom-095-operation")[0].type, "removed");
  assert.equal(findChanges("dom-095-operation")[0].from.lineTotalMinor, 400);
  assert.equal(findChanges("dom-095-waste")[0].to.lineTotalMinor, 100);
  assert.equal(findChanges("dom-095-profit").length, 0);
  assert.equal(findChanges("dom-095-middle-only").length, 0);

  const json = serializeProjectQuoteRevisionComparisonFile(result);
  assert.equal(json.status, "ready", json.diagnostics.join("; "));
  assert.equal(JSON.parse(json.json).schemaVersion, 2);
  const parsedJson = parseProjectQuoteRevisionComparisonFile(json.json);
  assert.equal(parsedJson.status, "ready", parsedJson.diagnostics.join("; "));
  assert.deepEqual(parsedJson.comparison, result.comparison);
  const csv = serializeProjectQuoteRevisionComparisonCsv(result);
  assert.equal(csv.status, "ready", csv.diagnostics.join("; "));
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  const parsedCsv = parseProjectQuoteRevisionComparisonCsv(csv.csv);
  assert.equal(parsedCsv.status, "ready", parsedCsv.diagnostics.join("; "));
  assert.deepEqual(parsedCsv.comparison, result.comparison);
});

function createDom097Snapshot({ hardwareQuantity, hardwarePrice, laborQuantity, laborPrice, operationQuantity, operationPrice }) {
  const snapshot = createSnapshot();
  const quoteSummary = snapshot.quoteSummary;
  const costSummary = quoteSummary.costSummary;
  assert.ok(costSummary);
  const laborLine = costSummary.lines.find(line => line.category === "labor");
  assert.ok(laborLine);
  const previousLaborTotal = laborLine.lineTotalMinor;
  laborLine.quantity = laborQuantity;
  laborLine.unitPriceMinor = laborPrice;
  laborLine.lineTotalMinor = calculateProjectCostLineTotalMinor(laborQuantity, laborPrice);
  const laborDelta = laborLine.lineTotalMinor - previousLaborTotal;
  costSummary.categoryTotalsMinor.labor += laborDelta;
  costSummary.grandTotalMinor += laborDelta;

  const addLine = (line, source) => {
    const lineTotalMinor = calculateProjectCostLineTotalMinor(line.quantity, line.unitPriceMinor);
    costSummary.lines.push({ ...line, lineTotalMinor });
    quoteSummary.lineSources.push({ ...source });
    costSummary.categoryTotalsMinor[line.category] += lineTotalMinor;
    costSummary.grandTotalMinor += lineTotalMinor;
    costSummary.lineCount += 1;
    quoteSummary.requiredLineCount += 1;
    quoteSummary.pricedLineCount += 1;
  };
  addLine({
    id: "dom-097-hardware",
    category: "hardware",
    description: "DOM-097 fractional hardware BOM",
    quantity: hardwareQuantity,
    unit: "adet",
    unitPriceMinor: hardwarePrice,
    currencyCode: "TRY",
    sourceReference: "hardware-prices:dom-097"
  }, {
    costLineId: "dom-097-hardware",
    sourceType: "production-consumption",
    sourceId: "dom-097-hardware"
  });
  addLine({
    id: "dom-097-operation",
    category: "operation",
    description: "DOM-097 workshop operation",
    quantity: operationQuantity,
    unit: "h",
    unitPriceMinor: operationPrice,
    currencyCode: "TRY",
    sourceReference: "operation-tariffs:dom-097"
  }, {
    costLineId: "dom-097-operation",
    sourceType: "labor-operation",
    sourceId: "dom-097-operation",
    tariffId: "dom-097-operation-hourly"
  });
  return snapshot;
}

test("DOM-097 three-revision fractional hardware and labor/operation changes reconcile rounded line and category totals", () => {
  const revisionOneSnapshot = createDom097Snapshot({
    hardwareQuantity: 1.25, hardwarePrice: 400,
    laborQuantity: 1.5, laborPrice: 2400,
    operationQuantity: 0.125, operationPrice: 1010
  });
  const revisionTwoSnapshot = createDom097Snapshot({
    hardwareQuantity: 1.75, hardwarePrice: 500,
    laborQuantity: 1.25, laborPrice: 2500,
    operationQuantity: 0.375, operationPrice: 1010
  });
  const revisionThreeSnapshot = createDom097Snapshot({
    hardwareQuantity: 2.5, hardwarePrice: 600,
    laborQuantity: 1.75, laborPrice: 2800,
    operationQuantity: 0.5, operationPrice: 1020
  });
  const history = {
    projectId: "project-42",
    revisions: [
      createHistoryRevision({ pricingSnapshot: revisionOneSnapshot }),
      createHistoryRevision({
        revisionId: "quote-r2",
        revisionNumber: 2,
        createdAt: "2026-11-17T11:00:00Z",
        previousRevisionId: "quote-r1",
        pricingSnapshot: revisionTwoSnapshot
      }),
      createHistoryRevision({
        revisionId: "quote-r3",
        revisionNumber: 3,
        createdAt: "2026-11-17T12:00:00Z",
        previousRevisionId: "quote-r2",
        pricingSnapshot: revisionThreeSnapshot
      })
    ]
  };

  const result = compareProjectQuoteRevisions(history, "quote-r1", "quote-r3");
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.comparison);
  assert.equal(result.comparison.lineChanges.length, 3);
  assert.deepEqual(result.comparison.categoryDeltasMinor, {
    material: 0,
    hardware: 1000,
    labor: 1300,
    operation: 384,
    waste: 0,
    profit: 0
  });
  assert.equal(result.comparison.grandTotalDeltaMinor, 2684);
  assert.equal(
    Object.values(result.comparison.categoryDeltasMinor).reduce((sum, delta) => sum + delta, 0),
    result.comparison.grandTotalDeltaMinor
  );

  const hardware = result.comparison.lineChanges.find(change => (change.from ?? change.to)?.sourceId === "dom-097-hardware");
  assert.equal(hardware?.type, "changed");
  assert.equal(hardware.from.quantity, 1.25);
  assert.equal(hardware.to.quantity, 2.5);
  assert.equal(hardware.from.lineTotalMinor, 500);
  assert.equal(hardware.to.lineTotalMinor, 1500);

  const labor = result.comparison.lineChanges.find(change => (change.from ?? change.to)?.sourceId === "assembly-labor");
  assert.equal(labor?.type, "changed");
  assert.equal(labor.from.quantity, 1.5);
  assert.equal(labor.to.quantity, 1.75);
  assert.equal(labor.from.lineTotalMinor, 3600);
  assert.equal(labor.to.lineTotalMinor, 4900);

  const operation = result.comparison.lineChanges.find(change => (change.from ?? change.to)?.sourceId === "dom-097-operation");
  assert.equal(operation?.type, "changed");
  assert.equal(operation.from.lineTotalMinor, 126);
  assert.equal(operation.to.lineTotalMinor, 510);
  assert.equal(operation.to.quantity, 0.5);

  const json = serializeProjectQuoteRevisionComparisonFile(result);
  assert.equal(json.status, "ready", json.diagnostics.join("; "));
  assert.equal(JSON.parse(json.json).schemaVersion, 2);
  const parsedJson = parseProjectQuoteRevisionComparisonFile(json.json);
  assert.equal(parsedJson.status, "ready", parsedJson.diagnostics.join("; "));
  assert.deepEqual(parsedJson.comparison, result.comparison);

  const csv = serializeProjectQuoteRevisionComparisonCsv(result);
  assert.equal(csv.status, "ready", csv.diagnostics.join("; "));
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  const parsedCsv = parseProjectQuoteRevisionComparisonCsv(csv.csv);
  assert.equal(parsedCsv.status, "ready", parsedCsv.diagnostics.join("; "));
  assert.deepEqual(parsedCsv.comparison, result.comparison);
});


function createDom131AuditSnapshot() {
  const snapshot = createSnapshot();
  const quoteSummary = snapshot.quoteSummary;
  const costSummary = quoteSummary.costSummary;
  assert.ok(costSummary);
  const materialSource = quoteSummary.lineSources.find(
    source => source.sourceType === "production-consumption" && source.sourcePartIds !== undefined
  );
  assert.ok(materialSource?.sourcePartIds);
  const sourcePartIds = [...materialSource.sourcePartIds];

  const hardwareLineTotalMinor = calculateProjectCostLineTotalMinor(2, 500);
  costSummary.lines.push({
    id: "dom-131-hardware",
    category: "hardware",
    description: "Menteşe BOM satırı",
    quantity: 2,
    unit: "adet",
    unitPriceMinor: 500,
    lineTotalMinor: hardwareLineTotalMinor,
    currencyCode: costSummary.currencyCode,
    sourceReference: "price-list:hinge-110"
  });
  quoteSummary.lineSources.push({
    costLineId: "dom-131-hardware",
    sourceType: "production-consumption",
    sourceId: "bom-hinge-1",
    sourcePartIds,
    hardwareId: "hinge-110",
    hardwareUnit: "adet",
    hardwareFurnitureIds: ["revision-cabinet-1"],
    hardwareSourceReferences: ["bom-source-a", "bom-source-b"]
  });
  costSummary.categoryTotalsMinor.hardware += hardwareLineTotalMinor;
  costSummary.grandTotalMinor += hardwareLineTotalMinor;

  const profitLineTotalMinor = calculateProjectCostLineTotalMinor(1, 250);
  costSummary.lines.push({
    id: "dom-131-profit",
    category: "profit",
    description: "Kullanıcı girdili kâr",
    quantity: 1,
    unit: "kalem",
    unitPriceMinor: 250,
    lineTotalMinor: profitLineTotalMinor,
    currencyCode: costSummary.currencyCode,
    sourceReference: "quote-adjustment:profit-1"
  });
  quoteSummary.lineSources.push({
    costLineId: "dom-131-profit",
    sourceType: "quote-adjustment",
    sourceId: "profit-1"
  });
  costSummary.categoryTotalsMinor.profit += profitLineTotalMinor;
  costSummary.grandTotalMinor += profitLineTotalMinor;
  costSummary.lineCount = costSummary.lines.length;
  quoteSummary.requiredLineCount += 2;
  quoteSummary.pricedLineCount += 2;
  return snapshot;
}


function createDom143StockSheetAuditSnapshot({ emptyBase = false } = {}) {
  const snapshot = createSnapshot();
  const quoteSummary = snapshot.quoteSummary;
  const costSummary = quoteSummary.costSummary;
  assert.ok(costSummary);

  const panelSources = quoteSummary.lineSources.filter(source => source.resourceType === "material");
  assert.ok(panelSources.length > 0);
  const panelLineIds = new Set(panelSources.map(source => source.costLineId));
  const panelCostMinor = costSummary.lines
    .filter(line => panelLineIds.has(line.id))
    .reduce((total, line) => total + line.lineTotalMinor, 0);
  const sourcePartIds = [...new Set(panelSources.flatMap(source => source.sourcePartIds ?? []))].sort();
  assert.ok(panelCostMinor > 0);
  assert.ok(sourcePartIds.length > 0);

  const currencyCode = quoteSummary.currencyCode;
  assert.equal(currencyCode, "TRY");
  quoteSummary.lineSources = quoteSummary.lineSources.filter(source => !panelLineIds.has(source.costLineId));
  costSummary.lines = costSummary.lines.filter(line => !panelLineIds.has(line.id));
  costSummary.categoryTotalsMinor.material -= panelCostMinor;
  costSummary.grandTotalMinor -= panelCostMinor;
  costSummary.lineCount = costSummary.lines.length;
  quoteSummary.requiredLineCount = costSummary.lines.length;
  quoteSummary.pricedLineCount = costSummary.lines.length;

  const baseCategoryTotals = { ...costSummary.categoryTotalsMinor };
  const group = {
    groupId: JSON.stringify(["mdf-18", 180]),
    materialId: "mdf-18",
    thicknessMm: 18,
    sourcePartIds,
    sheetCount: 1,
    pricePerSheetMinor: panelCostMinor,
    stockSheetCostMinor: panelCostMinor,
    currencyCode,
    sourceReference: "stock-sheet-price:v1"
  };

  snapshot.schemaVersion = 2;
  snapshot.materialCostBasis = {
    schemaVersion: 1,
    basis: "stock-sheet-purchase",
    currencyCode,
    panelMaterialCostMinor: panelCostMinor,
    edgeBandingCostMinor: baseCategoryTotals.material,
    materialCategoryTotalMinor: baseCategoryTotals.material + panelCostMinor,
    grandTotalMinor: costSummary.grandTotalMinor + panelCostMinor,
    categoryTotalsMinor: {
      ...baseCategoryTotals,
      material: baseCategoryTotals.material + panelCostMinor
    },
    materialSourceCount: 1,
    stockSheetGroups: [group]
  };

  if (emptyBase) {
    quoteSummary.status = "empty";
    quoteSummary.currencyCode = null;
    quoteSummary.requiredLineCount = 0;
    quoteSummary.pricedLineCount = 0;
    quoteSummary.lineSources = [];
    quoteSummary.costSummary = null;
    snapshot.materialCostBasis = {
      ...snapshot.materialCostBasis,
      edgeBandingCostMinor: 0,
      materialCategoryTotalMinor: panelCostMinor,
      grandTotalMinor: panelCostMinor,
      categoryTotalsMinor: {
        material: panelCostMinor,
        hardware: 0,
        labor: 0,
        operation: 0,
        waste: 0,
        profit: 0
      }
    };
  }

  return snapshot;
}


function setDom143StockSheetGroups(snapshot, groupSpecs) {
  const basis = snapshot.materialCostBasis;
  assert.ok(basis);
  const groups = groupSpecs.map(spec => ({
    groupId: JSON.stringify([spec.materialId, Math.round(spec.thicknessMm * 10)]),
    materialId: spec.materialId,
    thicknessMm: spec.thicknessMm,
    sourcePartIds: [...spec.sourcePartIds].sort(),
    sheetCount: spec.sheetCount,
    pricePerSheetMinor: spec.pricePerSheetMinor,
    stockSheetCostMinor: spec.sheetCount * spec.pricePerSheetMinor,
    currencyCode: basis.currencyCode,
    ...(spec.sourceReference === undefined ? {} : { sourceReference: spec.sourceReference })
  })).sort((left, right) => left.groupId < right.groupId ? -1 : left.groupId > right.groupId ? 1 : 0);

  const panelMaterialCostMinor = groups.reduce((total, group) => total + group.stockSheetCostMinor, 0);
  const baseGrandTotalMinor = snapshot.quoteSummary.costSummary?.grandTotalMinor ?? 0;
  basis.stockSheetGroups = groups;
  basis.materialSourceCount = groups.length;
  basis.panelMaterialCostMinor = panelMaterialCostMinor;
  basis.materialCategoryTotalMinor = basis.edgeBandingCostMinor + panelMaterialCostMinor;
  basis.categoryTotalsMinor = {
    ...basis.categoryTotalsMinor,
    material: basis.materialCategoryTotalMinor
  };
  basis.grandTotalMinor = baseGrandTotalMinor + panelMaterialCostMinor;
  return snapshot;
}

function setDom143StockSheetManifestV2(snapshot) {
  const basis = snapshot.materialCostBasis;
  assert.ok(basis);
  assert.equal(basis.basis, "stock-sheet-purchase");
  basis.schemaVersion = 2;
  basis.sourcePartIds = [...new Set(basis.stockSheetGroups.flatMap(group => group.sourcePartIds))].sort();
  return snapshot;
}

test("DOM-131 immutable quote source-map audit preserves per-revision trace counts and exact provenance", () => {
  const secondSnapshot = createDom131AuditSnapshot();
  const history = createTwoRevisionHistory({ pricingSnapshot: secondSnapshot });
  const originalHistoryJson = JSON.stringify(history);
  const result = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(result.status, "ready");
  assert.ok(result.audit);
  assert.equal(result.audit.projectId, "project-42");
  assert.equal(result.audit.revisionCount, 2);
  assert.equal(result.audit.revisions.length, 2);
  assert.equal(result.audit.revisions[0].sourceIntegrityVersion, null);
  assert.equal(result.audit.revisions[1].sourceIntegrityVersion, null);
  assert.equal(result.audit.revisions[0].counts.lineCount, snapshotResult.snapshot.quoteSummary.costSummary.lines.length);
  assert.equal(result.audit.revisions[1].counts.lineCount, secondSnapshot.quoteSummary.costSummary.lines.length);
  assert.deepEqual(result.audit.revisions[1].counts.sourceTypeCounts, {
    "production-consumption": 2,
    "labor-operation": 1,
    "quote-adjustment": 1
  });
  assert.deepEqual(result.audit.revisions[1].counts.categoryCounts, {
    material: 1, hardware: 1, labor: 1, operation: 0, waste: 0, profit: 1
  });
  assert.equal(result.audit.revisions[1].counts.hardwareLineCount, 1);
  assert.equal(result.audit.revisions[1].counts.hardwareFurnitureReferenceCount, 1);
  assert.equal(result.audit.revisions[1].counts.uniqueHardwareFurnitureIdCount, 1);
  assert.equal(result.audit.revisions[1].counts.hardwareBomReferenceCount, 2);
  assert.equal(result.audit.revisions[1].counts.uniqueHardwareBomReferenceCount, 2);
  assert.equal(result.audit.revisions[1].counts.partReferenceCount, secondSnapshot.quoteSummary.lineSources.reduce(
    (count, source) => count + (source.sourcePartIds?.length ?? 0), 0
  ));
  const hardwareSource = result.audit.revisions[1].lines.find(line => line.costLineId === "dom-131-hardware");
  assert.ok(hardwareSource);
  assert.equal(hardwareSource.sourceReference, "price-list:hinge-110");
  assert.deepEqual(hardwareSource.hardwareSourceReferences, ["bom-source-a", "bom-source-b"]);
  assert.deepEqual(hardwareSource.hardwareFurnitureIds, ["revision-cabinet-1"]);
  assert.deepEqual(hardwareSource.sourcePartIds, secondSnapshot.quoteSummary.lineSources.find(
    source => source.sourceId === "bom-hinge-1"
  )?.sourcePartIds);
  assert.equal(result.audit.totals.lineCount, result.audit.revisions.reduce((sum, revision) => sum + revision.counts.lineCount, 0));
  assert.equal(result.audit.totals.uniquePartIdCount, new Set(result.audit.revisions.flatMap(
    revision => revision.lines.flatMap(line => line.sourcePartIds ?? [])
  )).size);
  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.audit));
  assert.ok(Object.isFrozen(result.audit.revisions));
  assert.ok(Object.isFrozen(result.audit.revisions[1].lines));
  assert.ok(Object.isFrozen(hardwareSource.hardwareSourceReferences));
  assert.deepEqual(result.audit, calculateProjectQuoteRevisionSourceMapAudit(history).audit);
});

test("DOM-132 legacy quote audit surfaces duplicate source identities with stable line references", () => {
  const secondSnapshot = createSnapshot();
  const quoteSummary = secondSnapshot.quoteSummary;
  const costSummary = quoteSummary.costSummary;
  assert.ok(costSummary);
  const materialSource = quoteSummary.lineSources.find(
    source => source.sourceType === "production-consumption" && source.resourceType === "material"
  );
  assert.ok(materialSource);
  const sourceIdentityCount = quoteSummary.lineSources.filter(
    source => source.sourceType === materialSource.sourceType && source.sourceId === materialSource.sourceId
  ).length;
  assert.equal(sourceIdentityCount, 1);
  const originalCostLine = costSummary.lines.find(line => line.id === materialSource.costLineId);
  assert.ok(originalCostLine);

  const duplicateLineIds = ["dom-132-duplicate-a", "dom-132-duplicate-b"];
  for (const duplicateLineId of duplicateLineIds) {
    const duplicateCostLine = { ...originalCostLine, id: duplicateLineId };
    const duplicateSource = structuredClone(materialSource);
    duplicateSource.costLineId = duplicateLineId;
    costSummary.lines.push(duplicateCostLine);
    quoteSummary.lineSources.push(duplicateSource);
    costSummary.categoryTotalsMinor[duplicateCostLine.category] += duplicateCostLine.lineTotalMinor;
    costSummary.grandTotalMinor += duplicateCostLine.lineTotalMinor;
    costSummary.lineCount += 1;
    quoteSummary.requiredLineCount += 1;
    quoteSummary.pricedLineCount += 1;
  }

  const history = createTwoRevisionHistory({ pricingSnapshot: secondSnapshot });
  assert.equal(validateProjectQuoteRevisionHistory(history).status, "ready");
  assert.equal(history.revisions[1].sourceIntegrityVersion, undefined);
  const originalHistoryJson = JSON.stringify(history);
  const result = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(result.status, "ready");
  assert.ok(result.audit);

  const expectedIdentity = {
    sourceType: materialSource.sourceType,
    sourceId: materialSource.sourceId,
    costLineIds: [materialSource.costLineId, ...duplicateLineIds].sort()
  };
  assert.deepEqual(result.audit.revisions[0].duplicateSourceIdentities, []);
  assert.equal(result.audit.revisions[0].counts.duplicateSourceIdentityCount, 0);
  assert.equal(result.audit.revisions[0].counts.duplicateSourceIdentityLineReferenceCount, 0);
  assert.deepEqual(result.audit.revisions[1].duplicateSourceIdentities, [expectedIdentity]);
  assert.equal(result.audit.revisions[1].counts.duplicateSourceIdentityCount, 1);
  assert.equal(result.audit.revisions[1].counts.duplicateSourceIdentityLineReferenceCount, 3);
  assert.equal(result.audit.totals.duplicateSourceIdentityCount, 1);
  assert.equal(result.audit.totals.duplicateSourceIdentityLineReferenceCount, 3);
  assert.equal(JSON.stringify(history), originalHistoryJson);

  const reorderedHistory = structuredClone(history);
  const reorderedQuote = reorderedHistory.revisions[1].pricingSnapshot.quoteSummary;
  reorderedQuote.lineSources.reverse();
  reorderedQuote.costSummary.lines.reverse();
  const reorderedAudit = calculateProjectQuoteRevisionSourceMapAudit(reorderedHistory);
  assert.equal(reorderedAudit.status, "ready");
  assert.deepEqual(reorderedAudit.audit?.revisions[1].duplicateSourceIdentities, [expectedIdentity]);

  const strictHistory = structuredClone(history);
  strictHistory.revisions[1].sourceIntegrityVersion = 1;
  const strictResult = validateProjectQuoteRevisionHistory(strictHistory);
  assert.equal(strictResult.status, "blocked");
  assert.match(strictResult.diagnostics[0], /yinelenemez/);
});

test("DOM-131 source-map audit returns empty for valid empty histories and blocked without partial audit for invalid histories", () => {
  const empty = calculateProjectQuoteRevisionSourceMapAudit({ projectId: "project-42", revisions: [] });
  assert.equal(empty.status, "empty");
  assert.ok(empty.audit);
  assert.equal(empty.audit.revisionCount, 0);
  assert.deepEqual(empty.audit.revisions, []);
  assert.equal(empty.audit.totals.lineCount, 0);
  assert.deepEqual(empty.audit.totals.sourceTypeCounts, {
    "production-consumption": 0, "labor-operation": 0, "quote-adjustment": 0
  });

  const invalidHistory = createTwoRevisionHistory();
  invalidHistory.revisions[0].pricingSnapshot.quoteSummary.lineSources[0].sourceId = "";
  const blocked = calculateProjectQuoteRevisionSourceMapAudit(invalidHistory);
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.audit, null);
  assert.ok(blocked.diagnostics.length > 0);
});



test("DOM-143 stock-sheet purchase groups are audited separately from quote cost lines", () => {
  const stockSnapshot = createDom143StockSheetAuditSnapshot();
  const history = createHistoryWithSnapshots(createSnapshot(), stockSnapshot);
  const originalHistoryJson = JSON.stringify(history);
  const result = calculateProjectQuoteRevisionSourceMapAudit(history);

  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.audit);
  const stockRevision = result.audit.revisions[1];
  const group = stockSnapshot.materialCostBasis.stockSheetGroups[0];
  assert.equal(stockRevision.counts.lineCount, stockSnapshot.quoteSummary.costSummary.lines.length);
  assert.equal(stockRevision.counts.stockSheetGroupCount, 1);
  assert.equal(stockRevision.counts.stockSheetPartReferenceCount, group.sourcePartIds.length);
  assert.equal(stockRevision.counts.stockSheetUniquePartIdCount, group.sourcePartIds.length);
  assert.equal(stockRevision.counts.stockSheetPriceSourceReferenceCount, 1);
  assert.deepEqual(stockRevision.stockSheetGroups, [group]);
  assert.equal(stockRevision.lines.some(line => line.resourceType === "material"), false);
  assert.deepEqual(result.audit.revisions[0].stockSheetGroups, []);
  assert.equal(result.audit.totals.stockSheetGroupCount, 1);
  assert.equal(result.audit.totals.stockSheetPartReferenceCount, group.sourcePartIds.length);
  assert.equal(result.audit.totals.stockSheetUniquePartIdCount, group.sourcePartIds.length);
  assert.equal(result.audit.totals.stockSheetPriceSourceReferenceCount, 1);
  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(result.audit.revisions[1].stockSheetGroups));
  assert.ok(Object.isFrozen(result.audit.revisions[1].stockSheetGroups[0].sourcePartIds));
});

test("DOM-172 source-map audit distinguishes schema-v2 manifest coverage from legacy stock-sheet revisions", () => {
  const legacyStockSheet = createDom143StockSheetAuditSnapshot();
  const manifestStockSheet = setDom143StockSheetManifestV2(createDom143StockSheetAuditSnapshot());
  const noBasis = createSnapshot();
  const history = {
    projectId: "project-42",
    revisions: [
      createHistoryRevision({ pricingSnapshot: legacyStockSheet }),
      createHistoryRevision({
        revisionId: "quote-r2",
        revisionNumber: 2,
        createdAt: "2026-11-17T11:00:00Z",
        previousRevisionId: "quote-r1",
        pricingSnapshot: manifestStockSheet
      }),
      createHistoryRevision({
        revisionId: "quote-r3",
        revisionNumber: 3,
        createdAt: "2026-11-17T12:00:00Z",
        previousRevisionId: "quote-r2",
        pricingSnapshot: noBasis
      })
    ]
  };
  const originalHistoryJson = JSON.stringify(history);
  const result = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.audit);
  const [legacyAudit, manifestAudit, noBasisAudit] = result.audit.revisions;
  const manifestPartCount = manifestStockSheet.materialCostBasis.sourcePartIds.length;

  assert.deepEqual(
    result.audit.revisions.map(revision => ({
      materialCostBasis: revision.materialCostBasis,
      materialCostBasisSchemaVersion: revision.materialCostBasisSchemaVersion,
      stockSheetManifestVersion: revision.stockSheetManifestVersion,
      stockSheetManifestPartCount: revision.stockSheetManifestPartCount
    })),
    [
      { materialCostBasis: "stock-sheet-purchase", materialCostBasisSchemaVersion: 1, stockSheetManifestVersion: null, stockSheetManifestPartCount: null },
      { materialCostBasis: "stock-sheet-purchase", materialCostBasisSchemaVersion: 2, stockSheetManifestVersion: 2, stockSheetManifestPartCount: manifestPartCount },
      { materialCostBasis: null, materialCostBasisSchemaVersion: null, stockSheetManifestVersion: null, stockSheetManifestPartCount: null }
    ]
  );
  assert.deepEqual(
    result.audit.revisions.map(revision => ({
      purchase: revision.counts.stockSheetPurchaseRevisionCount,
      manifestV2: revision.counts.stockSheetManifestV2RevisionCount,
      legacy: revision.counts.stockSheetLegacyManifestRevisionCount,
      references: revision.counts.stockSheetManifestPartReferenceCount,
      unique: revision.counts.stockSheetManifestUniquePartIdCount
    })),
    [
      { purchase: 1, manifestV2: 0, legacy: 1, references: 0, unique: 0 },
      { purchase: 1, manifestV2: 1, legacy: 0, references: manifestPartCount, unique: manifestPartCount },
      { purchase: 0, manifestV2: 0, legacy: 0, references: 0, unique: 0 }
    ]
  );
  assert.equal(result.audit.totals.stockSheetPurchaseRevisionCount, 2);
  assert.equal(result.audit.totals.stockSheetManifestV2RevisionCount, 1);
  assert.equal(result.audit.totals.stockSheetLegacyManifestRevisionCount, 1);
  assert.equal(result.audit.totals.stockSheetManifestPartReferenceCount, manifestPartCount);
  assert.equal(result.audit.totals.stockSheetManifestUniquePartIdCount, manifestPartCount);

  const integrity = calculateProjectQuoteRevisionSourceIntegrityAudit(history);
  assert.equal(integrity.status, "ready", integrity.diagnostics.join("; "));
  assert.equal(integrity.audit?.stockSheetPurchaseRevisionCount, 2);
  assert.equal(integrity.audit?.stockSheetManifestV2RevisionCount, 1);
  assert.equal(integrity.audit?.stockSheetLegacyManifestRevisionCount, 1);
  assert.equal(integrity.audit?.stockSheetManifestPartReferenceCount, manifestPartCount);
  assert.equal(integrity.audit?.stockSheetManifestUniquePartIdCount, manifestPartCount);
  assert.equal(integrity.audit?.revisions[1].stockSheetManifestVersion, 2);
  assert.equal(integrity.audit?.revisions[0].stockSheetManifestPartCount, null);
  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(legacyAudit));
  assert.ok(Object.isFrozen(manifestAudit));
  assert.ok(Object.isFrozen(noBasisAudit));
});

test("DOM-172 compares aggregate Part manifests only when both revisions carry schema v2", () => {
  const fromSnapshot = setDom143StockSheetManifestV2(setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot(),
    [{ materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a", "part-stay"], sheetCount: 1, pricePerSheetMinor: 500, sourceReference: "manifest-from" }]
  ));
  const toSnapshot = setDom143StockSheetManifestV2(setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot(),
    [{ materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a", "part-added"], sheetCount: 1, pricePerSheetMinor: 500, sourceReference: "manifest-to" }]
  ));
  const history = createHistoryWithSnapshots(fromSnapshot, toSnapshot);
  const originalHistoryJson = JSON.stringify(history);
  const groupResult = compareProjectQuoteRevisionStockSheetGroups(history, "quote-r1", "quote-r2");
  assert.equal(groupResult.status, "ready", groupResult.diagnostics.join("; "));
  const expected = {
    schemaVersion: 1,
    from: {
      basis: "stock-sheet-purchase",
      materialCostBasisSchemaVersion: 2,
      manifestVersion: 2,
      partCount: 2
    },
    to: {
      basis: "stock-sheet-purchase",
      materialCostBasisSchemaVersion: 2,
      manifestVersion: 2,
      partCount: 2
    },
    status: "comparable",
    counts: {
      fromPartCount: 2,
      toPartCount: 2,
      addedPartCount: 1,
      removedPartCount: 1,
      unchangedPartCount: 1
    },
    changes: [
      { type: "added", partId: "part-added" },
      { type: "removed", partId: "part-stay" }
    ]
  };
  assert.deepEqual(groupResult.comparison?.stockSheetManifestComparison, expected);

  const fullComparison = compareProjectQuoteRevisions(history, "quote-r1", "quote-r2");
  assert.equal(fullComparison.status, "ready", fullComparison.diagnostics.join("; "));
  assert.deepEqual(fullComparison.comparison?.stockSheetGroupComparison?.stockSheetManifestComparison, expected);

  const sourceMapComparison = compareProjectQuoteRevisionSourceMaps(history, "quote-r1", "quote-r2");
  assert.equal(sourceMapComparison.status, "ready", sourceMapComparison.diagnostics.join("; "));
  assert.deepEqual(sourceMapComparison.comparison?.stockSheetManifestComparison, expected);
  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(groupResult.comparison?.stockSheetManifestComparison));
  assert.ok(Object.isFrozen(sourceMapComparison.comparison?.stockSheetManifestComparison));
});

test("DOM-172 legacy manifest transitions are disclosed without inventing added or removed Parts", () => {
  const legacySnapshot = createDom143StockSheetAuditSnapshot();
  const manifestSnapshot = setDom143StockSheetManifestV2(createDom143StockSheetAuditSnapshot());
  const legacyToV2 = compareProjectQuoteRevisionStockSheetGroups(
    createHistoryWithSnapshots(legacySnapshot, manifestSnapshot), "quote-r1", "quote-r2"
  );
  assert.equal(legacyToV2.status, "ready", legacyToV2.diagnostics.join("; "));
  assert.equal(legacyToV2.comparison?.stockSheetManifestComparison.status, "from-unavailable");
  assert.equal(legacyToV2.comparison?.stockSheetManifestComparison.counts, null);
  assert.equal(legacyToV2.comparison?.stockSheetManifestComparison.changes, null);
  assert.equal(legacyToV2.comparison?.stockSheetManifestComparison.from.materialCostBasisSchemaVersion, 1);
  assert.equal(legacyToV2.comparison?.stockSheetManifestComparison.to.manifestVersion, 2);

  const v2ToLegacy = compareProjectQuoteRevisionSourceMaps(
    createHistoryWithSnapshots(manifestSnapshot, legacySnapshot), "quote-r1", "quote-r2"
  );
  assert.equal(v2ToLegacy.status, "ready", v2ToLegacy.diagnostics.join("; "));
  assert.equal(v2ToLegacy.comparison?.stockSheetManifestComparison.status, "to-unavailable");
  assert.equal(v2ToLegacy.comparison?.stockSheetManifestComparison.counts, null);
  assert.equal(v2ToLegacy.comparison?.stockSheetManifestComparison.changes, null);
});

test("DOM-143 stock-only empty quote summaries still audit groups and deduplicate Part IDs across revisions", () => {
  const stockOnlySnapshot = createDom143StockSheetAuditSnapshot({ emptyBase: true });
  const history = createHistoryWithSnapshots(stockOnlySnapshot, stockOnlySnapshot);
  const validation = validateProjectQuoteRevisionHistory(history);
  assert.equal(validation.status, "ready", validation.diagnostics.join("; "));

  const result = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.audit);
  const partIds = stockOnlySnapshot.materialCostBasis.stockSheetGroups[0].sourcePartIds;
  assert.equal(result.audit.revisions[0].counts.lineCount, 0);
  assert.equal(result.audit.revisions[1].counts.lineCount, 0);
  assert.equal(result.audit.revisions[0].stockSheetGroups.length, 1);
  assert.equal(result.audit.revisions[1].stockSheetGroups.length, 1);
  assert.equal(result.audit.totals.lineCount, 0);
  assert.equal(result.audit.totals.stockSheetGroupCount, 2);
  assert.equal(result.audit.totals.stockSheetPartReferenceCount, partIds.length * 2);
  assert.equal(result.audit.totals.stockSheetUniquePartIdCount, partIds.length);
});


test("DOM-143B compares stock-sheet groups by stable identity and reconciles group, material and grand-total deltas", () => {
  const fromSnapshot = setDom143StockSheetGroups(createDom143StockSheetAuditSnapshot(), [
    { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["dom-143b-part-a"], sheetCount: 1, pricePerSheetMinor: 100, sourceReference: "price-a" },
    { materialId: "plywood", thicknessMm: 12, sourcePartIds: ["dom-143b-part-b"], sheetCount: 1, pricePerSheetMinor: 80, sourceReference: "price-b" }
  ]);
  const toSnapshot = setDom143StockSheetGroups(createDom143StockSheetAuditSnapshot(), [
    { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["dom-143b-part-a-revised"], sheetCount: 2, pricePerSheetMinor: 125, sourceReference: "price-a-revised" },
    { materialId: "plywood", thicknessMm: 15, sourcePartIds: ["dom-143b-part-c"], sheetCount: 1, pricePerSheetMinor: 60, sourceReference: "price-c" }
  ]);
  const result = compareProjectQuoteRevisionStockSheetGroups(
    createHistoryWithSnapshots(fromSnapshot, toSnapshot), "quote-r1", "quote-r2"
  );

  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.comparison);
  assert.equal(result.comparison.fromStockSheetCostMinor, 180);
  assert.equal(result.comparison.toStockSheetCostMinor, 310);
  assert.equal(result.comparison.stockSheetCostDeltaMinor, 130);
  assert.equal(result.comparison.fromSheetCount, 2);
  assert.equal(result.comparison.toSheetCount, 3);
  assert.equal(result.comparison.sheetCountDelta, 1);
  assert.equal(result.comparison.materialCategoryDeltaMinor, 130);
  assert.deepEqual(result.comparison.groupCounts, {
    addedGroupCount: 1,
    removedGroupCount: 1,
    changedGroupCount: 1,
    unchangedGroupCount: 0
  });
  assert.equal(result.comparison.categoryDeltasMinor.material, 130);
  assert.equal(result.comparison.grandTotalDeltaMinor, 130);
  assert.equal(
    Object.values(result.comparison.categoryDeltasMinor).reduce((sum, delta) => sum + delta, 0),
    result.comparison.grandTotalDeltaMinor
  );
  assert.deepEqual(
    result.comparison.groupChanges.map(change => [change.type, change.groupId, change.changedFields]),
    [
      [
        "changed",
        JSON.stringify(["mdf-18", 180]),
        ["sourcePartIds", "sheetCount", "pricePerSheetMinor", "stockSheetCostMinor", "sourceReference"]
      ],
      ["removed", JSON.stringify(["plywood", 120]), []],
      ["added", JSON.stringify(["plywood", 150]), []]
    ]
  );
  const changed = result.comparison.groupChanges[0];
  assert.deepEqual(changed.from.sourcePartIds, ["dom-143b-part-a"]);
  assert.deepEqual(changed.to.sourcePartIds, ["dom-143b-part-a-revised"]);
  assert.equal(changed.to.sourceReference, "price-a-revised");
  assert.ok(Object.isFrozen(changed.changedFields));
  assert.ok(Object.isFrozen(result.comparison.groupChanges[1].changedFields));
  assert.ok(Object.isFrozen(result.comparison.groupChanges[2].changedFields));
  assert.ok(Object.isFrozen(result.comparison));
  assert.ok(Object.isFrozen(result.comparison.groupChanges));
  assert.ok(Object.isFrozen(changed.to.sourcePartIds));
});

test("DOM-143B group counts include unchanged groups without emitting redundant change records", () => {
  const groups = [
    { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["dom-143b-part-a"], sheetCount: 1, pricePerSheetMinor: 100, sourceReference: "price-a" },
    { materialId: "plywood", thicknessMm: 12, sourcePartIds: ["dom-143b-part-b"], sheetCount: 1, pricePerSheetMinor: 80, sourceReference: "price-b" }
  ];
  const fromSnapshot = setDom143StockSheetGroups(createDom143StockSheetAuditSnapshot(), groups);
  const toSnapshot = setDom143StockSheetGroups(createDom143StockSheetAuditSnapshot(), groups);
  const result = compareProjectQuoteRevisionStockSheetGroups(
    createHistoryWithSnapshots(fromSnapshot, toSnapshot), "quote-r1", "quote-r2"
  );

  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.deepEqual(result.comparison?.groupCounts, {
    addedGroupCount: 0,
    removedGroupCount: 0,
    changedGroupCount: 0,
    unchangedGroupCount: 2
  });
  assert.deepEqual(result.comparison?.groupChanges, []);
  assert.ok(Object.isFrozen(result.comparison?.groupCounts));
});

test("DOM-143B compares stock-only revisions with empty quote summaries without synthetic cost lines", () => {
  const fromSnapshot = setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot({ emptyBase: true }),
    [{ materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["dom-143b-stock-only-part"], sheetCount: 1, pricePerSheetMinor: 200, sourceReference: "stock-price-v1" }]
  );
  const toSnapshot = setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot({ emptyBase: true }),
    [{ materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["dom-143b-stock-only-part"], sheetCount: 1, pricePerSheetMinor: 245, sourceReference: "stock-price-v2" }]
  );
  assert.equal(fromSnapshot.quoteSummary.costSummary, null);
  assert.equal(toSnapshot.quoteSummary.costSummary, null);
  const result = compareProjectQuoteRevisionStockSheetGroups(
    createHistoryWithSnapshots(fromSnapshot, toSnapshot), "quote-r1", "quote-r2"
  );
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.equal(result.comparison?.stockSheetCostDeltaMinor, 45);
  assert.equal(result.comparison?.materialCategoryDeltaMinor, 45);
  assert.equal(result.comparison?.grandTotalDeltaMinor, 45);
  assert.equal(result.comparison?.groupChanges.length, 1);
  assert.equal(result.comparison?.groupChanges[0].type, "changed");
});

test("DOM-143B supports a legacy v1 revision transitioning into an explicit stock-sheet basis", () => {
  const legacySnapshot = createSnapshot();
  const stockSnapshot = setDom143StockSheetGroups(createDom143StockSheetAuditSnapshot(), [
    { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["dom-143b-legacy-transition-part"], sheetCount: 1, pricePerSheetMinor: 500, sourceReference: "stock-price-v1" }
  ]);
  const result = compareProjectQuoteRevisionStockSheetGroups(
    createHistoryWithSnapshots(legacySnapshot, stockSnapshot), "quote-r1", "quote-r2"
  );
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.equal(result.comparison?.fromStockSheetCostMinor, 0);
  assert.equal(result.comparison?.toStockSheetCostMinor, 500);
  assert.deepEqual(result.comparison?.groupChanges.map(change => change.type), ["added"]);
  assert.equal(
    Object.values(result.comparison?.categoryDeltasMinor ?? {}).reduce((sum, delta) => sum + delta, 0),
    result.comparison?.grandTotalDeltaMinor
  );
});

test("DOM-143B blocks group comparison when neither revision has an explicit stock-sheet basis", () => {
  const result = compareProjectQuoteRevisionStockSheetGroups(
    createHistoryWithSnapshots(createSnapshot(), createSnapshot()), "quote-r1", "quote-r2"
  );
  assert.equal(result.status, "blocked");
  assert.equal(result.comparison, null);
  assert.match(result.diagnostics[0], /en az bir revizyon açık levha satın alma maliyet temeli/);
});

test("DOM-144 three-revision stock-sheet Part ownership reports added, removed and moved Parts deterministically", () => {
  const mdfGroupId = JSON.stringify(["mdf-18", 180]);
  const plywoodGroupId = JSON.stringify(["plywood-12", 120]);
  const groupSpecs = [
    [
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a", "part-c", "part-move", "part-removed"], sheetCount: 2, pricePerSheetMinor: 100, sourceReference: "price:mdf-v1" },
      { materialId: "plywood-12", thicknessMm: 12, sourcePartIds: ["part-stay"], sheetCount: 1, pricePerSheetMinor: 50, sourceReference: "price:plywood-v1" }
    ],
    [
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a", "part-added", "part-c"], sheetCount: 2, pricePerSheetMinor: 100, sourceReference: "price:mdf-v1" },
      { materialId: "plywood-12", thicknessMm: 12, sourcePartIds: ["part-move", "part-stay"], sheetCount: 1, pricePerSheetMinor: 50, sourceReference: "price:plywood-v1" }
    ],
    [
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a", "part-added"], sheetCount: 2, pricePerSheetMinor: 100, sourceReference: "price:mdf-v1" },
      { materialId: "plywood-12", thicknessMm: 12, sourcePartIds: ["part-move", "part-stay"], sheetCount: 1, pricePerSheetMinor: 50, sourceReference: "price:plywood-v1" }
    ]
  ];
  const snapshots = groupSpecs.map(groups =>
    setDom143StockSheetGroups(createDom143StockSheetAuditSnapshot(), groups)
  );
  const history = {
    projectId: "project-42",
    revisions: snapshots.map((pricingSnapshot, index) => createHistoryRevision({
      revisionId: "quote-r" + (index + 1),
      revisionNumber: index + 1,
      createdAt: "2026-11-17T" + (10 + index) + ":00:00Z",
      previousRevisionId: index === 0 ? null : "quote-r" + index,
      pricingSnapshot
    }))
  };
  const originalHistoryJson = JSON.stringify(history);
  const audit = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(audit.status, "ready", audit.diagnostics.join("; "));
  assert.equal(audit.audit?.revisionCount, 3);
  assert.deepEqual(audit.audit?.revisions.map(revision => revision.counts.stockSheetUniquePartIdCount), [5, 5, 4]);
  assert.equal(audit.audit?.totals.stockSheetUniquePartIdCount, 6);

  const firstTransition = compareProjectQuoteRevisionStockSheetGroups(history, "quote-r1", "quote-r2");
  assert.equal(firstTransition.status, "ready", firstTransition.diagnostics.join("; "));
  assert.deepEqual(firstTransition.comparison?.stockSheetPartCounts, {
    fromPartCount: 5,
    toPartCount: 5,
    addedPartCount: 1,
    removedPartCount: 1,
    movedPartCount: 1,
    unchangedPartCount: 3
  });
  assert.deepEqual(firstTransition.comparison?.stockSheetPartChanges, [
    { type: "added", partId: "part-added", fromGroupId: null, toGroupId: mdfGroupId },
    { type: "moved", partId: "part-move", fromGroupId: mdfGroupId, toGroupId: plywoodGroupId },
    { type: "removed", partId: "part-removed", fromGroupId: mdfGroupId, toGroupId: null }
  ]);

  const secondTransition = compareProjectQuoteRevisionStockSheetGroups(history, "quote-r2", "quote-r3");
  assert.equal(secondTransition.status, "ready", secondTransition.diagnostics.join("; "));
  assert.deepEqual(secondTransition.comparison?.stockSheetPartCounts, {
    fromPartCount: 5,
    toPartCount: 4,
    addedPartCount: 0,
    removedPartCount: 1,
    movedPartCount: 0,
    unchangedPartCount: 4
  });
  assert.deepEqual(secondTransition.comparison?.stockSheetPartChanges, [
    { type: "removed", partId: "part-c", fromGroupId: mdfGroupId, toGroupId: null }
  ]);
  assert.ok(Object.isFrozen(firstTransition.comparison?.stockSheetPartCounts));
  assert.ok(Object.isFrozen(firstTransition.comparison?.stockSheetPartChanges));
  assert.ok(Object.isFrozen(firstTransition.comparison?.stockSheetPartChanges[0]));
  assert.equal(JSON.stringify(history), originalHistoryJson);
});

test("DOM-143C-domain integrates stock-sheet groups into the full comparison without losing line changes", () => {
  const fromSnapshot = setDom143StockSheetGroups(createDom143StockSheetAuditSnapshot(), [
    { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["dom-143c-part-a"], sheetCount: 1, pricePerSheetMinor: 100, sourceReference: "stock-price-v1" }
  ]);
  const toSnapshot = createDom143StockSheetAuditSnapshot();
  const laborLine = toSnapshot.quoteSummary.costSummary.lines.find(line => line.category === "labor");
  assert.ok(laborLine);
  const previousLineTotalMinor = laborLine.lineTotalMinor;
  laborLine.unitPriceMinor += 5;
  laborLine.lineTotalMinor = calculateProjectCostLineTotalMinor(laborLine.quantity, laborLine.unitPriceMinor);
  const laborDeltaMinor = laborLine.lineTotalMinor - previousLineTotalMinor;
  toSnapshot.quoteSummary.costSummary.categoryTotalsMinor.labor += laborDeltaMinor;
  toSnapshot.quoteSummary.costSummary.grandTotalMinor += laborDeltaMinor;
  toSnapshot.materialCostBasis.categoryTotalsMinor.labor += laborDeltaMinor;
  const revisedSnapshot = setDom143StockSheetGroups(toSnapshot, [
    { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["dom-143c-part-a", "dom-143c-part-b"], sheetCount: 2, pricePerSheetMinor: 125, sourceReference: "stock-price-v2" }
  ]);
  const history = createHistoryWithSnapshots(fromSnapshot, revisedSnapshot);
  const originalHistoryJson = JSON.stringify(history);

  const result = compareProjectQuoteRevisions(history, "quote-r1", "quote-r2");
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.comparison);
  const comparison = result.comparison;
  const stockSheet = comparison.stockSheetGroupComparison;
  assert.ok(stockSheet);
  assert.equal(comparison.currencyCode, stockSheet.currencyCode);
  assert.equal(comparison.fromGrandTotalMinor, stockSheet.fromGrandTotalMinor);
  assert.equal(comparison.toGrandTotalMinor, stockSheet.toGrandTotalMinor);
  assert.equal(comparison.grandTotalDeltaMinor, stockSheet.grandTotalDeltaMinor);
  assert.deepEqual(comparison.categoryDeltasMinor, stockSheet.categoryDeltasMinor);
  assert.equal(stockSheet.groupCounts.changedGroupCount, 1);
  assert.deepEqual(stockSheet.groupChanges[0].changedFields, [
    "sourcePartIds", "sheetCount", "pricePerSheetMinor", "stockSheetCostMinor", "sourceReference"
  ]);
  assert.ok(comparison.lineChanges.some(change =>
    change.type === "changed" &&
    (change.from?.category === "labor" || change.to?.category === "labor")
  ));
  assert.ok(Object.isFrozen(stockSheet));
  assert.ok(Object.isFrozen(stockSheet.groupChanges[0].changedFields));
  assert.equal(JSON.stringify(history), originalHistoryJson);
});

test("DOM-143C-domain compares stock-only empty quote summaries without synthetic line changes", () => {
  const fromSnapshot = setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot({ emptyBase: true }),
    [{ materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["dom-143c-stock-only-part"], sheetCount: 1, pricePerSheetMinor: 200, sourceReference: "stock-price-v1" }]
  );
  const toSnapshot = setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot({ emptyBase: true }),
    [{ materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["dom-143c-stock-only-part"], sheetCount: 1, pricePerSheetMinor: 245, sourceReference: "stock-price-v2" }]
  );
  const result = compareProjectQuoteRevisions(
    createHistoryWithSnapshots(fromSnapshot, toSnapshot),
    "quote-r1",
    "quote-r2"
  );

  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.comparison?.stockSheetGroupComparison);
  assert.equal(result.comparison?.grandTotalDeltaMinor, 45);
  assert.equal(result.comparison?.categoryDeltasMinor.material, 45);
  assert.deepEqual(result.comparison?.lineChanges, []);
  assert.equal(result.comparison?.stockSheetGroupComparison.groupCounts.changedGroupCount, 1);
});

test("DOM-133 source-map provenance comparison isolates metadata changes from monetary deltas", () => {
  const fromSnapshot = createSnapshot();
  const toSnapshot = createSnapshot();
  const materialSource = fromSnapshot.quoteSummary.lineSources.find(source => source.resourceType === "material");
  assert.ok(materialSource);
  const toMaterialSource = toSnapshot.quoteSummary.lineSources.find(source => source.costLineId === materialSource.costLineId);
  const toMaterialLine = toSnapshot.quoteSummary.costSummary.lines.find(line => line.id === materialSource.costLineId);
  assert.ok(toMaterialSource);
  assert.ok(toMaterialLine);
  toMaterialSource.sourceId = "dom-133-reassigned-source";
  toMaterialSource.sourcePartIds = ["dom-133-reassigned-part"];
  toMaterialLine.sourceReference = "material-catalog:dom-133-revised";

  const history = {
    projectId: "project-42",
    revisions: [
      createHistoryRevision({ pricingSnapshot: fromSnapshot }),
      createHistoryRevision({
        revisionId: "quote-r2",
        revisionNumber: 2,
        createdAt: "2026-11-17T11:00:00Z",
        previousRevisionId: "quote-r1",
        pricingSnapshot: toSnapshot
      })
    ]
  };
  const originalHistoryJson = JSON.stringify(history);
  const result = compareProjectQuoteRevisionSourceMaps(history, "quote-r1", "quote-r2");
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.comparison);
  assert.deepEqual(result.comparison.counts, {
    addedLineCount: 0,
    removedLineCount: 0,
    changedLineCount: 1,
    unchangedLineCount: result.comparison.fromLineCount - 1
  });
  assert.equal(result.comparison.fromLineCount, result.comparison.toLineCount);
  assert.equal(result.comparison.changes.length, 1);
  const changed = result.comparison.changes[0];
  assert.equal(changed.type, "changed");
  assert.equal(changed.costLineId, materialSource.costLineId);
  assert.equal(changed.from.sourceId, materialSource.sourceId);
  assert.equal(changed.to.sourceId, "dom-133-reassigned-source");
  assert.deepEqual(changed.from.sourcePartIds, materialSource.sourcePartIds);
  assert.deepEqual(changed.to.sourcePartIds, ["dom-133-reassigned-part"]);
  assert.equal(changed.to.sourceReference, "material-catalog:dom-133-revised");
  assert.equal(changed.to.unitPriceMinor, undefined);
  assert.equal(changed.to.lineTotalMinor, undefined);

  const monetary = compareProjectQuoteRevisions(history, "quote-r1", "quote-r2");
  assert.equal(monetary.status, "ready", monetary.diagnostics.join("; "));
  assert.equal(monetary.comparison?.grandTotalDeltaMinor, 0);
  assert.deepEqual(monetary.comparison?.categoryDeltasMinor, {
    material: 0, hardware: 0, labor: 0, operation: 0, waste: 0, profit: 0
  });

  const reorderedHistory = structuredClone(history);
  for (const revision of reorderedHistory.revisions) {
    revision.pricingSnapshot.quoteSummary.lineSources.reverse();
    revision.pricingSnapshot.quoteSummary.costSummary.lines.reverse();
  }
  const reordered = compareProjectQuoteRevisionSourceMaps(reorderedHistory, "quote-r1", "quote-r2");
  assert.equal(reordered.status, "ready", reordered.diagnostics.join("; "));
  assert.deepEqual(reordered.comparison, result.comparison);
  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.comparison));
  assert.ok(Object.isFrozen(result.comparison?.changes));
});

test("DOM-133 source-map provenance comparison reconciles added, removed and unchanged line IDs", () => {
  const fromSnapshot = createSnapshot();
  const toSnapshot = createSnapshotWithQuoteLines([{
    line: {
      id: "dom-133-added-material",
      category: "material",
      description: "DOM-133 added source",
      quantity: 1,
      unit: "m2",
      unitPriceMinor: 500,
      currencyCode: "TRY",
      sourceReference: "material-catalog:dom-133-added"
    },
    source: {
      costLineId: "dom-133-added-material",
      sourceType: "production-consumption",
      sourceId: "dom-133-added-source",
      resourceType: "material",
      resourceId: "mdf-18",
      unit: "m2",
      sourcePartIds: ["dom-133-added-part"]
    }
  }]);
  const laborIndex = toSnapshot.quoteSummary.lineSources.findIndex(source => source.sourceType === "labor-operation");
  assert.notEqual(laborIndex, -1);
  const removedLabor = toSnapshot.quoteSummary.costSummary.lines[laborIndex];
  toSnapshot.quoteSummary.costSummary.lines.splice(laborIndex, 1);
  toSnapshot.quoteSummary.lineSources.splice(laborIndex, 1);
  toSnapshot.quoteSummary.costSummary.categoryTotalsMinor[removedLabor.category] -= removedLabor.lineTotalMinor;
  toSnapshot.quoteSummary.costSummary.grandTotalMinor -= removedLabor.lineTotalMinor;
  toSnapshot.quoteSummary.costSummary.lineCount -= 1;
  toSnapshot.quoteSummary.requiredLineCount -= 1;
  toSnapshot.quoteSummary.pricedLineCount -= 1;

  const history = {
    projectId: "project-42",
    revisions: [
      createHistoryRevision({ pricingSnapshot: fromSnapshot }),
      createHistoryRevision({
        revisionId: "quote-r2",
        revisionNumber: 2,
        createdAt: "2026-11-17T11:00:00Z",
        previousRevisionId: "quote-r1",
        pricingSnapshot: toSnapshot
      })
    ]
  };
  const result = compareProjectQuoteRevisionSourceMaps(history, "quote-r1", "quote-r2");
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.comparison);
  assert.deepEqual(result.comparison.counts, {
    addedLineCount: 1,
    removedLineCount: 1,
    changedLineCount: 0,
    unchangedLineCount: 1
  });
  assert.equal(result.comparison.fromLineCount, 2);
  assert.equal(result.comparison.toLineCount, 2);
  assert.deepEqual(result.comparison.changes.map(change => ({ type: change.type, id: change.costLineId })), [
    { type: "added", id: "dom-133-added-material" },
    { type: "removed", id: removedLabor.id }
  ]);
  const blockedMissingRevision = compareProjectQuoteRevisionSourceMaps(history, "quote-r1", "missing-revision");
  assert.equal(blockedMissingRevision.status, "blocked");
  assert.equal(blockedMissingRevision.comparison, null);
  assert.ok(blockedMissingRevision.diagnostics.length > 0);
  const invalidHistory = structuredClone(history);
  invalidHistory.revisions[1].pricingSnapshot.quoteSummary.lineSources[0].sourceId = "";
  const blockedInvalid = compareProjectQuoteRevisionSourceMaps(invalidHistory, "quote-r1", "quote-r2");
  assert.equal(blockedInvalid.status, "blocked");
  assert.equal(blockedInvalid.comparison, null);
});


test("DOM-135 source-map comparison explicitly discloses strict and legacy integrity markers", () => {
  const history = {
    projectId: "project-42",
    revisions: [
      createHistoryRevision(),
      createHistoryRevision({
        revisionId: "quote-r2",
        revisionNumber: 2,
        createdAt: "2026-11-17T11:00:00Z",
        previousRevisionId: "quote-r1",
        sourceIntegrityVersion: 1
      }),
      createHistoryRevision({
        revisionId: "quote-r3",
        revisionNumber: 3,
        createdAt: "2026-11-17T12:00:00Z",
        previousRevisionId: "quote-r2"
      })
    ]
  };
  const originalHistoryJson = JSON.stringify(history);
  assert.equal(history.revisions[0].sourceIntegrityVersion, undefined);
  assert.equal(history.revisions[2].sourceIntegrityVersion, undefined);

  const validated = validateProjectQuoteRevisionHistory(history);
  assert.equal(validated.status, "ready", validated.diagnostics.join("; "));
  const audit = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(audit.status, "ready", audit.diagnostics.join("; "));
  assert.deepEqual(audit.audit?.revisions.map(revision => revision.sourceIntegrityVersion), [null, 1, null]);

  const legacyToStrict = compareProjectQuoteRevisionSourceMaps(history, "quote-r1", "quote-r2");
  assert.equal(legacyToStrict.status, "ready", legacyToStrict.diagnostics.join("; "));
  assert.ok(legacyToStrict.comparison);
  assert.equal(legacyToStrict.comparison.fromSourceIntegrityVersion, null);
  assert.equal(legacyToStrict.comparison.toSourceIntegrityVersion, 1);
  assert.deepEqual(legacyToStrict.comparison.counts, {
    addedLineCount: 0,
    removedLineCount: 0,
    changedLineCount: 0,
    unchangedLineCount: legacyToStrict.comparison.fromLineCount
  });
  assert.deepEqual(legacyToStrict.comparison.changes, []);

  const strictToLegacy = compareProjectQuoteRevisionSourceMaps(history, "quote-r2", "quote-r3");
  assert.equal(strictToLegacy.status, "ready", strictToLegacy.diagnostics.join("; "));
  assert.ok(strictToLegacy.comparison);
  assert.equal(strictToLegacy.comparison.fromSourceIntegrityVersion, 1);
  assert.equal(strictToLegacy.comparison.toSourceIntegrityVersion, null);
  assert.deepEqual(strictToLegacy.comparison.changes, []);
  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(legacyToStrict.comparison));
  assert.ok(Object.isFrozen(strictToLegacy.comparison));
});

test("DOM-134 three-revision source-map audit reconciles duplicate groups and project-wide unique identities", () => {
  const fixtures = [1, 2, 3].map(revisionNumber => {
    const snapshot = createDom131AuditSnapshot();
    const quoteSummary = snapshot.quoteSummary;
    const costSummary = quoteSummary.costSummary;
    assert.ok(costSummary);

    const materialSource = quoteSummary.lineSources.find(
      source => source.sourceType === "production-consumption" && source.resourceType === "material"
    );
    assert.ok(materialSource);
    const materialLine = costSummary.lines.find(line => line.id === materialSource.costLineId);
    assert.ok(materialLine);
    materialSource.sourceId = "dom-134-shared-material-source";
    materialSource.sourcePartIds = [
      "dom-134-part-shared",
      "dom-134-part-r" + revisionNumber
    ].sort();

    const profitSource = quoteSummary.lineSources.find(source => source.sourceType === "quote-adjustment");
    assert.ok(profitSource);
    const profitLine = costSummary.lines.find(line => line.id === profitSource.costLineId);
    assert.ok(profitLine);

    const addDuplicate = (originalLine, originalSource, duplicateLineId) => {
      const duplicateLine = { ...originalLine, id: duplicateLineId };
      const duplicateSource = structuredClone(originalSource);
      duplicateSource.costLineId = duplicateLineId;
      costSummary.lines.push(duplicateLine);
      quoteSummary.lineSources.push(duplicateSource);
      costSummary.categoryTotalsMinor[duplicateLine.category] += duplicateLine.lineTotalMinor;
      costSummary.grandTotalMinor += duplicateLine.lineTotalMinor;
      costSummary.lineCount += 1;
      quoteSummary.requiredLineCount += 1;
      quoteSummary.pricedLineCount += 1;
    };

    const materialDuplicateIds = [
      "dom-134-material-b-r" + revisionNumber,
      "dom-134-material-a-r" + revisionNumber
    ];
    for (const duplicateId of materialDuplicateIds) {
      addDuplicate(materialLine, materialSource, duplicateId);
    }
    const profitDuplicateId = "dom-134-profit-copy-r" + revisionNumber;
    addDuplicate(profitLine, profitSource, profitDuplicateId);

    return {
      snapshot,
      materialGroup: {
        sourceType: materialSource.sourceType,
        sourceId: materialSource.sourceId,
        costLineIds: [materialSource.costLineId, ...materialDuplicateIds].sort()
      },
      profitGroup: {
        sourceType: profitSource.sourceType,
        sourceId: profitSource.sourceId,
        costLineIds: [profitSource.costLineId, profitDuplicateId].sort()
      }
    };
  });

  const history = {
    projectId: "project-42",
    revisions: fixtures.map((fixture, index) => createHistoryRevision({
      revisionId: "quote-r" + (index + 1),
      revisionNumber: index + 1,
      createdAt: "2026-11-17T" + (10 + index) + ":00:00Z",
      previousRevisionId: index === 0 ? null : "quote-r" + index,
      pricingSnapshot: fixture.snapshot
    }))
  };
  assert.equal(validateProjectQuoteRevisionHistory(history).status, "ready");
  const originalHistoryJson = JSON.stringify(history);
  const result = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.audit);
  const audit = result.audit;
  assert.equal(audit.revisionCount, 3);
  assert.deepEqual(audit.revisions.map(revision => revision.revisionId), ["quote-r1", "quote-r2", "quote-r3"]);

  const expectedGroupsByRevision = fixtures.map(fixture => [
    fixture.materialGroup,
    fixture.profitGroup
  ].sort((left, right) => {
    if (left.sourceType !== right.sourceType) return left.sourceType < right.sourceType ? -1 : 1;
    if (left.sourceId === right.sourceId) return 0;
    return left.sourceId < right.sourceId ? -1 : 1;
  }));
  for (let index = 0; index < audit.revisions.length; index += 1) {
    const revisionAudit = audit.revisions[index];
    const fixtureSources = fixtures[index].snapshot.quoteSummary.lineSources;
    const expectedRevisionPartIds = new Set(fixtureSources.flatMap(source => source.sourcePartIds ?? []));
    const expectedRevisionFurnitureIds = new Set(fixtureSources.flatMap(source => source.hardwareFurnitureIds ?? []));
    const expectedRevisionBomReferences = new Set(fixtureSources.flatMap(source => source.hardwareSourceReferences ?? []));
    assert.equal(revisionAudit.counts.lineCount, fixtures[index].snapshot.quoteSummary.costSummary.lines.length);
    assert.deepEqual(revisionAudit.duplicateSourceIdentities, expectedGroupsByRevision[index]);
    assert.equal(revisionAudit.counts.duplicateSourceIdentityCount, 2);
    assert.equal(revisionAudit.counts.duplicateSourceIdentityLineReferenceCount, 5);
    assert.equal(revisionAudit.counts.uniquePartIdCount, expectedRevisionPartIds.size);
    assert.equal(revisionAudit.counts.uniqueHardwareFurnitureIdCount, expectedRevisionFurnitureIds.size);
    assert.equal(revisionAudit.counts.uniqueHardwareBomReferenceCount, expectedRevisionBomReferences.size);
  }

  const additiveCountKeys = [
    "lineCount", "sourceReferenceLineCount", "partLinkedLineCount", "partReferenceCount",
    "resourceLineCount", "hardwareLineCount", "hardwareFurnitureReferenceCount",
    "hardwareBomReferenceCount", "laborOperationLineCount", "quoteAdjustmentLineCount",
    "duplicateSourceIdentityCount", "duplicateSourceIdentityLineReferenceCount"
  ];
  for (const key of additiveCountKeys) {
    assert.equal(audit.totals[key], audit.revisions.reduce((sum, revision) => sum + revision.counts[key], 0), key);
  }
  for (const sourceType of ["production-consumption", "labor-operation", "quote-adjustment"]) {
    assert.equal(audit.totals.sourceTypeCounts[sourceType], audit.revisions.reduce(
      (sum, revision) => sum + revision.counts.sourceTypeCounts[sourceType], 0
    ), sourceType);
  }
  for (const category of ["material", "hardware", "labor", "operation", "waste", "profit"]) {
    assert.equal(audit.totals.categoryCounts[category], audit.revisions.reduce(
      (sum, revision) => sum + revision.counts.categoryCounts[category], 0
    ), category);
  }
  assert.equal(audit.totals.lineCount, fixtures.reduce(
    (sum, fixture) => sum + fixture.snapshot.quoteSummary.costSummary.lines.length, 0
  ));
  assert.equal(audit.totals.duplicateSourceIdentityCount, 6);
  assert.equal(audit.totals.duplicateSourceIdentityLineReferenceCount, 15);
  assert.equal(audit.totals.hardwareFurnitureReferenceCount, 3);
  assert.equal(audit.totals.hardwareBomReferenceCount, 6);

  const expectedProjectPartIds = new Set(fixtures.flatMap(
    fixture => fixture.snapshot.quoteSummary.lineSources.flatMap(source => source.sourcePartIds ?? [])
  ));
  const expectedProjectFurnitureIds = new Set(fixtures.flatMap(
    fixture => fixture.snapshot.quoteSummary.lineSources.flatMap(source => source.hardwareFurnitureIds ?? [])
  ));
  const expectedProjectBomReferences = new Set(fixtures.flatMap(
    fixture => fixture.snapshot.quoteSummary.lineSources.flatMap(source => source.hardwareSourceReferences ?? [])
  ));
  const actualProjectPartIds = new Set(audit.revisions.flatMap(
    revision => revision.lines.flatMap(line => line.sourcePartIds ?? [])
  ));
  assert.deepEqual(actualProjectPartIds, expectedProjectPartIds);
  assert.equal(audit.totals.uniquePartIdCount, expectedProjectPartIds.size);
  assert.equal(audit.totals.uniqueHardwareFurnitureIdCount, expectedProjectFurnitureIds.size);
  assert.equal(audit.totals.uniqueHardwareBomReferenceCount, expectedProjectBomReferences.size);
  assert.equal(expectedProjectPartIds.has("dom-134-part-shared"), true);
  for (const revisionNumber of [1, 2, 3]) {
    assert.equal(expectedProjectPartIds.has("dom-134-part-r" + revisionNumber), true);
  }

  const reorderedHistory = structuredClone(history);
  for (const revision of reorderedHistory.revisions) {
    revision.pricingSnapshot.quoteSummary.lineSources.reverse();
    revision.pricingSnapshot.quoteSummary.costSummary.lines.reverse();
  }
  const reorderedResult = calculateProjectQuoteRevisionSourceMapAudit(reorderedHistory);
  assert.equal(reorderedResult.status, "ready", reorderedResult.diagnostics.join("; "));
  const summarize = value => ({
    revisionCount: value.revisionCount,
    totals: value.totals,
    revisions: value.revisions.map(revision => ({
      revisionId: revision.revisionId,
      revisionNumber: revision.revisionNumber,
      counts: revision.counts,
      duplicateSourceIdentities: revision.duplicateSourceIdentities
    }))
  });
  assert.deepEqual(summarize(reorderedResult.audit), summarize(audit));
  assert.deepEqual(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(audit));
  assert.ok(Object.isFrozen(audit.revisions[0].duplicateSourceIdentities));
  assert.ok(Object.isFrozen(audit.revisions[0].duplicateSourceIdentities[0].costLineIds));
});

test("DOM-136 project integrity audit reconciles strict and legacy revision coverage", () => {
  const history = {
    projectId: "project-42",
    revisions: [
      createHistoryRevision(),
      createHistoryRevision({
        revisionId: "quote-r2",
        revisionNumber: 2,
        createdAt: "2026-11-17T11:00:00Z",
        previousRevisionId: "quote-r1",
        sourceIntegrityVersion: 1
      }),
      createHistoryRevision({
        revisionId: "quote-r3",
        revisionNumber: 3,
        createdAt: "2026-11-17T12:00:00Z",
        previousRevisionId: "quote-r2"
      })
    ]
  };
  const originalHistoryJson = JSON.stringify(history);
  const sourceMapAudit = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(sourceMapAudit.status, "ready");
  assert.ok(sourceMapAudit.audit);

  const result = calculateProjectQuoteRevisionSourceIntegrityAudit(history);
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.audit);
  assert.equal(result.audit.revisionCount, sourceMapAudit.audit.revisionCount);
  assert.equal(result.audit.revisionCount, 3);
  assert.equal(result.audit.strictRevisionCount, 1);
  assert.equal(result.audit.legacyRevisionCount, 2);
  assert.equal(result.audit.strictRevisionCount + result.audit.legacyRevisionCount, result.audit.revisionCount);
  assert.deepEqual(result.audit.revisions.map(revision => revision.sourceIntegrityVersion), [null, 1, null]);
  assert.deepEqual(result.audit.revisions.map(revision => revision.revisionId), ["quote-r1", "quote-r2", "quote-r3"]);
  assert.deepEqual(calculateProjectQuoteRevisionSourceIntegrityAudit(history), result);
  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.audit));
  assert.ok(Object.isFrozen(result.audit.revisions));
  assert.ok(Object.isFrozen(result.audit.revisions[0]));
});

test("DOM-136 integrity audit preserves empty histories and blocks malformed markers without partial counts", () => {
  const empty = calculateProjectQuoteRevisionSourceIntegrityAudit({ projectId: "project-42", revisions: [] });
  assert.equal(empty.status, "empty");
  assert.ok(empty.audit);
  assert.equal(empty.audit.revisionCount, 0);
  assert.equal(empty.audit.strictRevisionCount, 0);
  assert.equal(empty.audit.legacyRevisionCount, 0);
  assert.deepEqual(empty.audit.revisions, []);

  const invalidHistory = createTwoRevisionHistory();
  invalidHistory.revisions[0].sourceIntegrityVersion = 2;
  const blocked = calculateProjectQuoteRevisionSourceIntegrityAudit(invalidHistory);
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.audit, null);
  assert.ok(blocked.diagnostics.length > 0);
});


test("DOM-154 history and revision validators reject accessor inputs without invoking getters", () => {
  let ownHistoryGetterCalls = 0;
  const ownHistory = createTwoRevisionHistory();
  Object.defineProperty(ownHistory, "projectId", {
    enumerable: true, configurable: true,
    get() { ownHistoryGetterCalls += 1; return "project-42"; }
  });
  const ownHistoryResult = validateProjectQuoteRevisionHistory(ownHistory);
  assert.equal(ownHistoryGetterCalls, 0);
  assert.equal(ownHistoryResult.status, "blocked");
  assert.equal(ownHistoryResult.history, null);

  let inheritedGetterCalls = 0;
  const inheritedHistory = Object.create({
    get projectId() { inheritedGetterCalls += 1; return "project-42"; }
  });
  inheritedHistory.revisions = [];
  const inheritedHistoryResult = validateProjectQuoteRevisionHistory(inheritedHistory);
  assert.equal(inheritedGetterCalls, 0);
  assert.equal(inheritedHistoryResult.status, "blocked");
  assert.equal(inheritedHistoryResult.history, null);

  let nestedGetterCalls = 0;
  const nestedHistory = createTwoRevisionHistory();
  Object.defineProperty(nestedHistory.revisions[0].pricingSnapshot, "quotedOn", {
    enumerable: true, configurable: true,
    get() { nestedGetterCalls += 1; return "2026-11-30"; }
  });
  const nestedResult = validateProjectQuoteRevisionHistory(nestedHistory);
  assert.equal(nestedGetterCalls, 0);
  assert.equal(nestedResult.status, "blocked");
  assert.equal(nestedResult.history, null);

  let createGetterCalls = 0;
  const createInput = createFirstRevision();
  Object.defineProperty(createInput, "projectId", {
    enumerable: true, configurable: true,
    get() { createGetterCalls += 1; return "project-42"; }
  });
  const createResult = createProjectQuoteRevision(createInput);
  assert.equal(createGetterCalls, 0);
  assert.equal(createResult.status, "blocked");
  assert.equal(createResult.revision, null);

  let appendGetterCalls = 0;
  const appendInput = {
    revisionId: "quote-r1",
    createdAt: "2026-11-17T10:00:00Z",
    pricingSnapshot: createSnapshot()
  };
  Object.defineProperty(appendInput, "revisionId", {
    enumerable: true, configurable: true,
    get() { appendGetterCalls += 1; return "quote-r1"; }
  });
  const appendResult = appendProjectQuoteRevision(
    { projectId: "project-42", revisions: [] },
    appendInput
  );
  assert.equal(appendGetterCalls, 0);
  assert.equal(appendResult.status, "blocked");
  assert.equal(appendResult.history, null);
});


test("DOM-154 enforces 64 total object/array levels including the root", () => {
  function nestedValue(levels) {
    let value = "leaf";
    for (let index = 0; index < levels; index += 1) value = { child: value };
    return value;
  }

  const exactBoundary = validateProjectQuoteRevisionHistory({
    projectId: "project-42",
    revisions: [],
    extraMetadata: nestedValue(63)
  });
  assert.equal(exactBoundary.status, "blocked");
  assert.match(exactBoundary.diagnostics.join(" | "), /desteklenmeyen alan/);

  const overBoundary = validateProjectQuoteRevisionHistory({
    projectId: "project-42",
    revisions: [],
    extraMetadata: nestedValue(64)
  });
  assert.equal(overBoundary.status, "blocked");
  assert.match(overBoundary.diagnostics.join(" | "), /64 iç içe nesne\/dizi seviyesi/);
});

test("DOM-154 missing optional source-integrity marker never reads an Object.prototype getter", () => {
  const previousDescriptor = Object.getOwnPropertyDescriptor(Object.prototype, "sourceIntegrityVersion");
  let getterCalls = 0;
  Object.defineProperty(Object.prototype, "sourceIntegrityVersion", {
    configurable: true,
    get() {
      getterCalls += 1;
      return 1;
    }
  });

  try {
    const result = validateProjectQuoteRevisionHistory({
      projectId: "project-42",
      revisions: [createHistoryRevision()]
    });
    assert.equal(result.status, "ready", result.diagnostics.join(" | "));
    assert.equal(result.history?.revisions.length, 1);
    assert.equal(getterCalls, 0);
  } finally {
    if (previousDescriptor) {
      Object.defineProperty(Object.prototype, "sourceIntegrityVersion", previousDescriptor);
    } else {
      delete Object.prototype.sourceIntegrityVersion;
    }
  }
});


test("DOM-156 rejects a full revision history before traversing existing entries or the new snapshot", () => {
  const revisions = new Array(PROJECT_QUOTE_REVISION_HISTORY_MAX_REVISIONS);
  let historyEntryGetterCalls = 0;
  Object.defineProperty(revisions, 0, {
    enumerable: true,
    configurable: true,
    get() {
      historyEntryGetterCalls += 1;
      return null;
    }
  });
  const history = { projectId: "project-42", revisions };

  let snapshotGetterCalls = 0;
  const revisionInput = {
    revisionId: "quote-r2001",
    createdAt: "2026-11-17T12:00:00Z"
  };
  Object.defineProperty(revisionInput, "pricingSnapshot", {
    enumerable: true,
    configurable: true,
    get() {
      snapshotGetterCalls += 1;
      return createSnapshot();
    }
  });

  const result = appendProjectQuoteRevision(history, revisionInput);

  assert.equal(result.status, "blocked");
  assert.equal(result.history, null);
  assert.match(result.diagnostics.join(" | "), /en fazla 2000 revizyon/);
  assert.equal(historyEntryGetterCalls, 0);
  assert.equal(snapshotGetterCalls, 0);
  assert.equal(revisions.length, PROJECT_QUOTE_REVISION_HISTORY_MAX_REVISIONS);
  assert.equal(Object.getOwnPropertyDescriptor(revisionInput, "pricingSnapshot").get instanceof Function, true);
});


test("DOM-173 multi-revision stock-sheet manifest audit reconciles references and project-wide unique Parts", () => {
  const firstSnapshot = setDom143StockSheetManifestV2(setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot(),
    [{
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: ["part-a", "part-shared"],
      sheetCount: 1,
      pricePerSheetMinor: 500,
      sourceReference: "manifest-price:r1"
    }]
  ));
  const secondSnapshot = setDom143StockSheetManifestV2(setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot(),
    [{
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: ["part-b", "part-shared"],
      sheetCount: 1,
      pricePerSheetMinor: 500,
      sourceReference: "manifest-price:r2"
    }]
  ));
  const legacySnapshot = setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot(),
    [{
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: ["legacy-part"],
      sheetCount: 1,
      pricePerSheetMinor: 500,
      sourceReference: "legacy-price:r3"
    }]
  );
  const history = {
    projectId: "project-42",
    revisions: [
      createHistoryRevision({ pricingSnapshot: firstSnapshot }),
      createHistoryRevision({
        revisionId: "quote-r2",
        revisionNumber: 2,
        createdAt: "2026-11-17T11:00:00Z",
        previousRevisionId: "quote-r1",
        pricingSnapshot: secondSnapshot
      }),
      createHistoryRevision({
        revisionId: "quote-r3",
        revisionNumber: 3,
        createdAt: "2026-11-17T12:00:00Z",
        previousRevisionId: "quote-r2",
        pricingSnapshot: legacySnapshot
      }),
      createHistoryRevision({
        revisionId: "quote-r4",
        revisionNumber: 4,
        createdAt: "2026-11-17T13:00:00Z",
        previousRevisionId: "quote-r3",
        pricingSnapshot: createSnapshot()
      })
    ]
  };
  const originalHistoryJson = JSON.stringify(history);
  const result = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.audit);
  assert.deepEqual(
    result.audit.revisions.map(revision => ({
      revisionId: revision.revisionId,
      purchase: revision.counts.stockSheetPurchaseRevisionCount,
      manifestV2: revision.counts.stockSheetManifestV2RevisionCount,
      legacy: revision.counts.stockSheetLegacyManifestRevisionCount,
      references: revision.counts.stockSheetManifestPartReferenceCount,
      unique: revision.counts.stockSheetManifestUniquePartIdCount,
      manifestPartCount: revision.stockSheetManifestPartCount
    })),
    [
      { revisionId: "quote-r1", purchase: 1, manifestV2: 1, legacy: 0, references: 2, unique: 2, manifestPartCount: 2 },
      { revisionId: "quote-r2", purchase: 1, manifestV2: 1, legacy: 0, references: 2, unique: 2, manifestPartCount: 2 },
      { revisionId: "quote-r3", purchase: 1, manifestV2: 0, legacy: 1, references: 0, unique: 0, manifestPartCount: null },
      { revisionId: "quote-r4", purchase: 0, manifestV2: 0, legacy: 0, references: 0, unique: 0, manifestPartCount: null }
    ]
  );
  assert.deepEqual(
    {
      purchase: result.audit.totals.stockSheetPurchaseRevisionCount,
      manifestV2: result.audit.totals.stockSheetManifestV2RevisionCount,
      legacy: result.audit.totals.stockSheetLegacyManifestRevisionCount,
      manifestReferences: result.audit.totals.stockSheetManifestPartReferenceCount,
      manifestUniqueParts: result.audit.totals.stockSheetManifestUniquePartIdCount,
      allStockSheetPartReferences: result.audit.totals.stockSheetPartReferenceCount,
      allStockSheetUniqueParts: result.audit.totals.stockSheetUniquePartIdCount
    },
    {
      purchase: 3,
      manifestV2: 2,
      legacy: 1,
      manifestReferences: 4,
      manifestUniqueParts: 3,
      allStockSheetPartReferences: 5,
      allStockSheetUniqueParts: 4
    }
  );

  const integrity = calculateProjectQuoteRevisionSourceIntegrityAudit(history);
  assert.equal(integrity.status, "ready", integrity.diagnostics.join("; "));
  assert.equal(integrity.audit?.stockSheetPurchaseRevisionCount, 3);
  assert.equal(integrity.audit?.stockSheetManifestV2RevisionCount, 2);
  assert.equal(integrity.audit?.stockSheetLegacyManifestRevisionCount, 1);
  assert.equal(integrity.audit?.stockSheetManifestPartReferenceCount, 4);
  assert.equal(integrity.audit?.stockSheetManifestUniquePartIdCount, 3);
  assert.deepEqual(integrity.audit?.revisions.map(revision => revision.stockSheetManifestPartCount), [2, 2, null, null]);

  const reorderedHistory = structuredClone(history);
  for (const revision of reorderedHistory.revisions) {
    const quoteSummary = revision.pricingSnapshot.quoteSummary;
    quoteSummary.costSummary?.lines.reverse();
    quoteSummary.lineSources.reverse();
  }
  const reordered = calculateProjectQuoteRevisionSourceMapAudit(reorderedHistory);
  assert.equal(reordered.status, "ready", reordered.diagnostics.join("; "));
  assert.deepEqual(reordered.audit?.totals, result.audit.totals);
  assert.deepEqual(
    reordered.audit?.revisions.map(revision => ({
      revisionId: revision.revisionId,
      references: revision.counts.stockSheetManifestPartReferenceCount,
      unique: revision.counts.stockSheetManifestUniquePartIdCount,
      manifestPartCount: revision.stockSheetManifestPartCount
    })),
    result.audit.revisions.map(revision => ({
      revisionId: revision.revisionId,
      references: revision.counts.stockSheetManifestPartReferenceCount,
      unique: revision.counts.stockSheetManifestUniquePartIdCount,
      manifestPartCount: revision.stockSheetManifestPartCount
    }))
  );

  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(result.audit));
  assert.ok(Object.isFrozen(result.audit.revisions[0]));
});

test("DOM-174 non-adjacent manifest comparisons reconcile with source-map audit in mixed v2/v1 history", () => {
  const createManifestSnapshot = (partIds, sourceReference) => setDom143StockSheetManifestV2(
    setDom143StockSheetGroups(createDom143StockSheetAuditSnapshot(), [{
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: partIds,
      sheetCount: 1,
      pricePerSheetMinor: 500,
      sourceReference
    }])
  );
  const createLegacySnapshot = (partId, sourceReference) => setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot(),
    [{
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: [partId],
      sheetCount: 1,
      pricePerSheetMinor: 500,
      sourceReference
    }]
  );

  const manifestPartsByRevision = new Map([
    ["quote-r1", ["part-a", "part-shared"]],
    ["quote-r3", ["part-b", "part-shared"]],
    ["quote-r5", ["part-c", "part-shared"]]
  ]);
  const snapshots = [
    createManifestSnapshot(manifestPartsByRevision.get("quote-r1"), "manifest:r1"),
    createLegacySnapshot("legacy-r2", "legacy:r2"),
    createManifestSnapshot(manifestPartsByRevision.get("quote-r3"), "manifest:r3"),
    createLegacySnapshot("legacy-r4", "legacy:r4"),
    createManifestSnapshot(manifestPartsByRevision.get("quote-r5"), "manifest:r5"),
    createSnapshot()
  ];
  const history = {
    projectId: "project-42",
    revisions: snapshots.map((pricingSnapshot, index) => createHistoryRevision({
      revisionId: "quote-r" + (index + 1),
      revisionNumber: index + 1,
      createdAt: "2026-11-17T" + String(10 + index).padStart(2, "0") + ":00:00Z",
      previousRevisionId: index === 0 ? null : "quote-r" + index,
      pricingSnapshot
    }))
  };
  const originalHistoryJson = JSON.stringify(history);
  const auditResult = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(auditResult.status, "ready", auditResult.diagnostics.join("; "));
  assert.ok(auditResult.audit);
  const auditByRevisionId = new Map(
    auditResult.audit.revisions.map(revision => [revision.revisionId, revision])
  );

  assert.deepEqual(
    {
      purchaseRevisions: auditResult.audit.totals.stockSheetPurchaseRevisionCount,
      v2Revisions: auditResult.audit.totals.stockSheetManifestV2RevisionCount,
      legacyRevisions: auditResult.audit.totals.stockSheetLegacyManifestRevisionCount,
      manifestReferences: auditResult.audit.totals.stockSheetManifestPartReferenceCount,
      manifestUniqueParts: auditResult.audit.totals.stockSheetManifestUniquePartIdCount
    },
    {
      purchaseRevisions: 5,
      v2Revisions: 3,
      legacyRevisions: 2,
      manifestReferences: 6,
      manifestUniqueParts: 4
    }
  );

  const nonAdjacentPairs = [
    ["quote-r1", "quote-r3", "comparable"],
    ["quote-r1", "quote-r4", "to-unavailable"],
    ["quote-r1", "quote-r5", "comparable"],
    ["quote-r1", "quote-r6", "to-unavailable"],
    ["quote-r2", "quote-r4", "both-unavailable"],
    ["quote-r2", "quote-r5", "from-unavailable"],
    ["quote-r2", "quote-r6", "both-unavailable"],
    ["quote-r3", "quote-r5", "comparable"],
    ["quote-r3", "quote-r6", "to-unavailable"],
    ["quote-r4", "quote-r6", "both-unavailable"]
  ];

  const auditCoverage = revision => ({
    basis: revision.materialCostBasis,
    materialCostBasisSchemaVersion: revision.materialCostBasisSchemaVersion,
    manifestVersion: revision.stockSheetManifestVersion,
    partCount: revision.stockSheetManifestPartCount
  });

  for (const [fromRevisionId, toRevisionId, expectedStatus] of nonAdjacentPairs) {
    const groupResult = compareProjectQuoteRevisionStockSheetGroups(
      history, fromRevisionId, toRevisionId
    );
    const fullResult = compareProjectQuoteRevisions(history, fromRevisionId, toRevisionId);
    const sourceMapResult = compareProjectQuoteRevisionSourceMaps(
      history, fromRevisionId, toRevisionId
    );

    assert.equal(groupResult.status, "ready", groupResult.diagnostics.join("; "));
    assert.equal(fullResult.status, "ready", fullResult.diagnostics.join("; "));
    assert.equal(sourceMapResult.status, "ready", sourceMapResult.diagnostics.join("; "));
    assert.ok(groupResult.comparison);
    assert.ok(fullResult.comparison?.stockSheetGroupComparison);
    assert.ok(sourceMapResult.comparison);

    const groupManifest = groupResult.comparison.stockSheetManifestComparison;
    const fullManifest = fullResult.comparison.stockSheetGroupComparison.stockSheetManifestComparison;
    const sourceMapManifest = sourceMapResult.comparison.stockSheetManifestComparison;
    assert.deepEqual(fullManifest, groupManifest);
    assert.deepEqual(sourceMapManifest, groupManifest);
    assert.equal(groupManifest.status, expectedStatus);

    const fromAudit = auditByRevisionId.get(fromRevisionId);
    const toAudit = auditByRevisionId.get(toRevisionId);
    assert.ok(fromAudit);
    assert.ok(toAudit);
    assert.deepEqual(groupManifest.from, auditCoverage(fromAudit));
    assert.deepEqual(groupManifest.to, auditCoverage(toAudit));

    for (const revisionAudit of [fromAudit, toAudit]) {
      const expectedManifestCount = revisionAudit.stockSheetManifestPartCount ?? 0;
      assert.equal(
        revisionAudit.counts.stockSheetManifestPartReferenceCount,
        expectedManifestCount
      );
      assert.equal(
        revisionAudit.counts.stockSheetManifestUniquePartIdCount,
        expectedManifestCount
      );
    }

    if (expectedStatus === "comparable") {
      const fromParts = new Set(manifestPartsByRevision.get(fromRevisionId));
      const toParts = new Set(manifestPartsByRevision.get(toRevisionId));
      const union = [...new Set([...fromParts, ...toParts])].sort();
      const expectedChanges = [];
      let addedPartCount = 0;
      let removedPartCount = 0;
      let unchangedPartCount = 0;
      for (const partId of union) {
        const inFrom = fromParts.has(partId);
        const inTo = toParts.has(partId);
        if (!inFrom && inTo) {
          addedPartCount += 1;
          expectedChanges.push({ type: "added", partId });
        } else if (inFrom && !inTo) {
          removedPartCount += 1;
          expectedChanges.push({ type: "removed", partId });
        } else {
          unchangedPartCount += 1;
        }
      }
      assert.deepEqual(groupManifest.counts, {
        fromPartCount: fromParts.size,
        toPartCount: toParts.size,
        addedPartCount,
        removedPartCount,
        unchangedPartCount
      });
      assert.deepEqual(groupManifest.changes, expectedChanges);
      assert.equal(
        groupManifest.counts.fromPartCount,
        fromAudit.counts.stockSheetManifestUniquePartIdCount
      );
      assert.equal(
        groupManifest.counts.toPartCount,
        toAudit.counts.stockSheetManifestUniquePartIdCount
      );
    } else {
      assert.equal(groupManifest.counts, null);
      assert.equal(groupManifest.changes, null);
    }

    assert.ok(Object.isFrozen(groupManifest));
    assert.ok(Object.isFrozen(groupManifest.from));
    assert.ok(Object.isFrozen(groupManifest.to));
  }

  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(auditResult.audit));
});


test("DOM-175 immutable append preserves mixed manifest coverage, comparisons and project-wide audit totals", () => {
  const createManifestSnapshot = (partIds, sourceReference) => setDom143StockSheetManifestV2(
    setDom143StockSheetGroups(createDom143StockSheetAuditSnapshot(), [{
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: partIds,
      sheetCount: 1,
      pricePerSheetMinor: 500,
      sourceReference
    }])
  );
  const createLegacySnapshot = (partId, sourceReference) => setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot(),
    [{
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: [partId],
      sheetCount: 1,
      pricePerSheetMinor: 500,
      sourceReference
    }]
  );

  const snapshots = [
    createManifestSnapshot(["part-a", "part-shared"], "manifest:r1"),
    createLegacySnapshot("legacy-r2", "legacy:r2"),
    createManifestSnapshot(["part-b", "part-shared"], "manifest:r3"),
    createLegacySnapshot("legacy-r4", "legacy:r4"),
    createManifestSnapshot(["part-c", "part-shared"], "manifest:r5")
  ];
  const history = {
    projectId: "project-42",
    revisions: snapshots.map((pricingSnapshot, index) => createHistoryRevision({
      revisionId: "quote-r" + (index + 1),
      revisionNumber: index + 1,
      createdAt: "2026-11-17T" + String(10 + index).padStart(2, "0") + ":00:00Z",
      previousRevisionId: index === 0 ? null : "quote-r" + index,
      pricingSnapshot
    }))
  };
  const originalHistoryJson = JSON.stringify(history);

  const firstAppend = appendProjectQuoteRevision(history, {
    revisionId: "quote-r6",
    createdAt: "2026-11-17T15:00:00Z",
    pricingSnapshot: createManifestSnapshot(["part-d", "part-shared"], "manifest:r6")
  });
  assert.equal(firstAppend.status, "ready", firstAppend.diagnostics.join("; "));
  assert.equal(firstAppend.history?.revisions.length, 6);
  assert.equal(firstAppend.history?.revisions[5].revisionNumber, 6);
  assert.equal(firstAppend.history?.revisions[5].previousRevisionId, "quote-r5");
  assert.equal(firstAppend.history?.revisions[5].sourceIntegrityVersion, 1);
  assert.equal(firstAppend.history?.revisions[5].pricingSnapshot.materialCostBasis?.schemaVersion, 2);
  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(firstAppend.history));
  assert.ok(Object.isFrozen(firstAppend.history?.revisions));
  assert.ok(Object.isFrozen(firstAppend.history?.revisions[5].pricingSnapshot));

  const firstAppendJson = JSON.stringify(firstAppend.history);
  const secondAppend = appendProjectQuoteRevision(firstAppend.history, {
    revisionId: "quote-r7",
    createdAt: "2026-11-17T16:00:00Z",
    pricingSnapshot: createSnapshot()
  });
  assert.equal(secondAppend.status, "ready", secondAppend.diagnostics.join("; "));
  assert.equal(secondAppend.history?.revisions.length, 7);
  assert.equal(secondAppend.history?.revisions[6].revisionNumber, 7);
  assert.equal(secondAppend.history?.revisions[6].previousRevisionId, "quote-r6");
  assert.equal(secondAppend.history?.revisions[6].sourceIntegrityVersion, 1);
  assert.equal(secondAppend.history?.revisions[6].pricingSnapshot.materialCostBasis, undefined);
  assert.equal(JSON.stringify(firstAppend.history), firstAppendJson);
  assert.equal(JSON.stringify(history), originalHistoryJson);

  const finalHistory = secondAppend.history;
  assert.ok(finalHistory);
  const auditResult = calculateProjectQuoteRevisionSourceMapAudit(finalHistory);
  assert.equal(auditResult.status, "ready", auditResult.diagnostics.join("; "));
  assert.ok(auditResult.audit);
  assert.deepEqual({
    purchase: auditResult.audit.totals.stockSheetPurchaseRevisionCount,
    manifestV2: auditResult.audit.totals.stockSheetManifestV2RevisionCount,
    legacy: auditResult.audit.totals.stockSheetLegacyManifestRevisionCount,
    manifestReferences: auditResult.audit.totals.stockSheetManifestPartReferenceCount,
    manifestUniqueParts: auditResult.audit.totals.stockSheetManifestUniquePartIdCount,
    allPartReferences: auditResult.audit.totals.stockSheetPartReferenceCount,
    allUniqueParts: auditResult.audit.totals.stockSheetUniquePartIdCount
  }, {
    purchase: 6,
    manifestV2: 4,
    legacy: 2,
    manifestReferences: 8,
    manifestUniqueParts: 5,
    allPartReferences: 10,
    allUniqueParts: 7
  });

  const integrity = calculateProjectQuoteRevisionSourceIntegrityAudit(finalHistory);
  assert.equal(integrity.status, "ready", integrity.diagnostics.join("; "));
  assert.equal(integrity.audit?.revisionCount, 7);
  assert.equal(integrity.audit?.strictRevisionCount, 2);
  assert.equal(integrity.audit?.legacyRevisionCount, 5);

  const auditByRevisionId = new Map(
    auditResult.audit.revisions.map(revision => [revision.revisionId, revision])
  );
  const pairs = [
    ["quote-r1", "quote-r6", "comparable"],
    ["quote-r2", "quote-r6", "from-unavailable"],
    ["quote-r1", "quote-r7", "to-unavailable"],
    ["quote-r2", "quote-r7", "both-unavailable"],
    ["quote-r6", "quote-r7", "to-unavailable"]
  ];
  const auditCoverage = revision => ({
    basis: revision.materialCostBasis,
    materialCostBasisSchemaVersion: revision.materialCostBasisSchemaVersion,
    manifestVersion: revision.stockSheetManifestVersion,
    partCount: revision.stockSheetManifestPartCount
  });

  for (const [fromRevisionId, toRevisionId, expectedStatus] of pairs) {
    const groupResult = compareProjectQuoteRevisionStockSheetGroups(
      finalHistory, fromRevisionId, toRevisionId
    );
    const fullResult = compareProjectQuoteRevisions(finalHistory, fromRevisionId, toRevisionId);
    const sourceMapResult = compareProjectQuoteRevisionSourceMaps(
      finalHistory, fromRevisionId, toRevisionId
    );
    assert.equal(groupResult.status, "ready", groupResult.diagnostics.join("; "));
    assert.equal(fullResult.status, "ready", fullResult.diagnostics.join("; "));
    assert.equal(sourceMapResult.status, "ready", sourceMapResult.diagnostics.join("; "));
    assert.ok(groupResult.comparison);
    assert.ok(fullResult.comparison?.stockSheetGroupComparison);
    assert.ok(sourceMapResult.comparison);

    const manifest = groupResult.comparison.stockSheetManifestComparison;
    assert.equal(manifest.status, expectedStatus);
    assert.deepEqual(
      fullResult.comparison.stockSheetGroupComparison.stockSheetManifestComparison,
      manifest
    );
    assert.deepEqual(sourceMapResult.comparison.stockSheetManifestComparison, manifest);

    const fromAudit = auditByRevisionId.get(fromRevisionId);
    const toAudit = auditByRevisionId.get(toRevisionId);
    assert.ok(fromAudit);
    assert.ok(toAudit);
    assert.deepEqual(manifest.from, auditCoverage(fromAudit));
    assert.deepEqual(manifest.to, auditCoverage(toAudit));
    for (const revisionAudit of [fromAudit, toAudit]) {
      const expectedManifestCount = revisionAudit.stockSheetManifestPartCount ?? 0;
      assert.equal(revisionAudit.counts.stockSheetManifestPartReferenceCount, expectedManifestCount);
      assert.equal(revisionAudit.counts.stockSheetManifestUniquePartIdCount, expectedManifestCount);
    }
    assert.ok(Object.isFrozen(manifest));
  }

  const invalidAppend = appendProjectQuoteRevision(finalHistory, {
    revisionId: "quote-r6",
    createdAt: "2026-11-17T17:00:00Z",
    pricingSnapshot: createSnapshot()
  });
  assert.equal(invalidAppend.status, "blocked");
  assert.equal(invalidAppend.history, null);
  assert.match(invalidAppend.diagnostics[0], /revisionId benzersiz/);
  assert.equal(JSON.stringify(finalHistory), JSON.stringify(secondAppend.history));
  assert.equal(JSON.stringify(history), originalHistoryJson);
});

test("DOM-176 standalone JSON round-trip keeps mixed manifest history appendable and reconciles audits and comparisons", () => {
  const createManifestSnapshot = (partIds, sourceReference) => setDom143StockSheetManifestV2(
    setDom143StockSheetGroups(createDom143StockSheetAuditSnapshot(), [{
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: partIds,
      sheetCount: 1,
      pricePerSheetMinor: 500,
      sourceReference
    }])
  );
  const createLegacySnapshot = (partId, sourceReference) => setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot(),
    [{
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: [partId],
      sheetCount: 1,
      pricePerSheetMinor: 500,
      sourceReference
    }]
  );

  const snapshots = [
    createManifestSnapshot(["part-a", "part-shared"], "manifest:r1"),
    createLegacySnapshot("legacy-r2", "legacy:r2"),
    createManifestSnapshot(["part-b", "part-shared"], "manifest:r3"),
    createLegacySnapshot("legacy-r4", "legacy:r4"),
    createManifestSnapshot(["part-c", "part-shared"], "manifest:r5")
  ];
  const sourceHistory = {
    projectId: "project-42",
    revisions: snapshots.map((pricingSnapshot, index) => createHistoryRevision({
      revisionId: "quote-r" + (index + 1),
      revisionNumber: index + 1,
      createdAt: "2026-11-17T" + String(10 + index).padStart(2, "0") + ":00:00Z",
      previousRevisionId: index === 0 ? null : "quote-r" + index,
      pricingSnapshot
    }))
  };
  const originalHistoryJson = JSON.stringify(sourceHistory);

  const validated = validateProjectQuoteRevisionHistory(sourceHistory);
  assert.equal(validated.status, "ready", validated.diagnostics.join("; "));
  assert.ok(validated.history);
  const initialExport = serializeProjectQuoteRevisionHistoryFile(validated.history);
  assert.equal(initialExport.status, "ready", initialExport.diagnostics.join("; "));
  assert.ok(initialExport.json);
  const parsedInitial = parseProjectQuoteRevisionHistoryFile(initialExport.json);
  assert.equal(parsedInitial.status, "ready", parsedInitial.diagnostics.join("; "));
  assert.ok(parsedInitial.history);
  assert.deepEqual(parsedInitial.history, validated.history);
  assert.equal(
    serializeProjectQuoteRevisionHistoryFile(parsedInitial.history).json,
    initialExport.json
  );
  const parsedInitialJson = JSON.stringify(parsedInitial.history);

  const firstAppend = appendProjectQuoteRevision(parsedInitial.history, {
    revisionId: "quote-r6",
    createdAt: "2026-11-17T15:00:00Z",
    pricingSnapshot: createManifestSnapshot(["part-d", "part-shared"], "manifest:r6")
  });
  assert.equal(firstAppend.status, "ready", firstAppend.diagnostics.join("; "));
  assert.ok(firstAppend.history);
  assert.equal(firstAppend.history.revisions.length, 6);
  assert.equal(firstAppend.history.revisions[5].revisionNumber, 6);
  assert.equal(firstAppend.history.revisions[5].previousRevisionId, "quote-r5");
  assert.equal(firstAppend.history.revisions[5].sourceIntegrityVersion, 1);
  assert.equal(firstAppend.history.revisions[5].pricingSnapshot.materialCostBasis?.schemaVersion, 2);

  const firstAppendJson = JSON.stringify(firstAppend.history);
  const secondAppend = appendProjectQuoteRevision(firstAppend.history, {
    revisionId: "quote-r7",
    createdAt: "2026-11-17T16:00:00Z",
    pricingSnapshot: createSnapshot()
  });
  assert.equal(secondAppend.status, "ready", secondAppend.diagnostics.join("; "));
  assert.ok(secondAppend.history);
  assert.equal(secondAppend.history.revisions.length, 7);
  assert.equal(secondAppend.history.revisions[6].revisionNumber, 7);
  assert.equal(secondAppend.history.revisions[6].previousRevisionId, "quote-r6");
  assert.equal(secondAppend.history.revisions[6].sourceIntegrityVersion, 1);
  assert.equal(secondAppend.history.revisions[6].pricingSnapshot.materialCostBasis, undefined);
  assert.equal(JSON.stringify(firstAppend.history), firstAppendJson);
  assert.equal(JSON.stringify(parsedInitial.history), parsedInitialJson);
  assert.equal(JSON.stringify(sourceHistory), originalHistoryJson);

  const finalHistory = secondAppend.history;
  const finalExport = serializeProjectQuoteRevisionHistoryFile(finalHistory);
  assert.equal(finalExport.status, "ready", finalExport.diagnostics.join("; "));
  assert.ok(finalExport.json);
  const parsedFinal = parseProjectQuoteRevisionHistoryFile(finalExport.json);
  assert.equal(parsedFinal.status, "ready", parsedFinal.diagnostics.join("; "));
  assert.ok(parsedFinal.history);
  assert.deepEqual(parsedFinal.history, finalHistory);
  assert.equal(serializeProjectQuoteRevisionHistoryFile(parsedFinal.history).json, finalExport.json);
  assert.deepEqual(
    parsedFinal.history.revisions.map(revision => ({
      revisionId: revision.revisionId,
      revisionNumber: revision.revisionNumber,
      previousRevisionId: revision.previousRevisionId,
      sourceIntegrityVersion: revision.sourceIntegrityVersion ?? null,
      materialCostBasisSchemaVersion: revision.pricingSnapshot.materialCostBasis?.schemaVersion ?? null
    })),
    [
      { revisionId: "quote-r1", revisionNumber: 1, previousRevisionId: null, sourceIntegrityVersion: null, materialCostBasisSchemaVersion: 2 },
      { revisionId: "quote-r2", revisionNumber: 2, previousRevisionId: "quote-r1", sourceIntegrityVersion: null, materialCostBasisSchemaVersion: 1 },
      { revisionId: "quote-r3", revisionNumber: 3, previousRevisionId: "quote-r2", sourceIntegrityVersion: null, materialCostBasisSchemaVersion: 2 },
      { revisionId: "quote-r4", revisionNumber: 4, previousRevisionId: "quote-r3", sourceIntegrityVersion: null, materialCostBasisSchemaVersion: 1 },
      { revisionId: "quote-r5", revisionNumber: 5, previousRevisionId: "quote-r4", sourceIntegrityVersion: null, materialCostBasisSchemaVersion: 2 },
      { revisionId: "quote-r6", revisionNumber: 6, previousRevisionId: "quote-r5", sourceIntegrityVersion: 1, materialCostBasisSchemaVersion: 2 },
      { revisionId: "quote-r7", revisionNumber: 7, previousRevisionId: "quote-r6", sourceIntegrityVersion: 1, materialCostBasisSchemaVersion: null }
    ]
  );

  const auditResult = calculateProjectQuoteRevisionSourceMapAudit(finalHistory);
  const parsedAuditResult = calculateProjectQuoteRevisionSourceMapAudit(parsedFinal.history);
  assert.equal(auditResult.status, "ready", auditResult.diagnostics.join("; "));
  assert.equal(parsedAuditResult.status, "ready", parsedAuditResult.diagnostics.join("; "));
  assert.ok(auditResult.audit);
  assert.ok(parsedAuditResult.audit);
  assert.deepEqual(parsedAuditResult.audit, auditResult.audit);
  assert.deepEqual({
    purchase: parsedAuditResult.audit.totals.stockSheetPurchaseRevisionCount,
    manifestV2: parsedAuditResult.audit.totals.stockSheetManifestV2RevisionCount,
    legacy: parsedAuditResult.audit.totals.stockSheetLegacyManifestRevisionCount,
    manifestReferences: parsedAuditResult.audit.totals.stockSheetManifestPartReferenceCount,
    manifestUniqueParts: parsedAuditResult.audit.totals.stockSheetManifestUniquePartIdCount,
    allPartReferences: parsedAuditResult.audit.totals.stockSheetPartReferenceCount,
    allUniqueParts: parsedAuditResult.audit.totals.stockSheetUniquePartIdCount
  }, {
    purchase: 6,
    manifestV2: 4,
    legacy: 2,
    manifestReferences: 8,
    manifestUniqueParts: 5,
    allPartReferences: 10,
    allUniqueParts: 7
  });

  const integrity = calculateProjectQuoteRevisionSourceIntegrityAudit(finalHistory);
  const parsedIntegrity = calculateProjectQuoteRevisionSourceIntegrityAudit(parsedFinal.history);
  assert.equal(integrity.status, "ready", integrity.diagnostics.join("; "));
  assert.equal(parsedIntegrity.status, "ready", parsedIntegrity.diagnostics.join("; "));
  assert.ok(integrity.audit);
  assert.ok(parsedIntegrity.audit);
  assert.deepEqual(parsedIntegrity.audit, integrity.audit);
  assert.equal(parsedIntegrity.audit.revisionCount, 7);
  assert.equal(parsedIntegrity.audit.strictRevisionCount, 2);
  assert.equal(parsedIntegrity.audit.legacyRevisionCount, 5);

  const auditByRevisionId = new Map(
    parsedAuditResult.audit.revisions.map(revision => [revision.revisionId, revision])
  );
  const pairs = [
    ["quote-r1", "quote-r6", "comparable"],
    ["quote-r2", "quote-r6", "from-unavailable"],
    ["quote-r1", "quote-r7", "to-unavailable"],
    ["quote-r2", "quote-r7", "both-unavailable"],
    ["quote-r6", "quote-r7", "to-unavailable"]
  ];
  const auditCoverage = revision => ({
    basis: revision.materialCostBasis,
    materialCostBasisSchemaVersion: revision.materialCostBasisSchemaVersion,
    manifestVersion: revision.stockSheetManifestVersion,
    partCount: revision.stockSheetManifestPartCount
  });

  for (const [fromRevisionId, toRevisionId, expectedStatus] of pairs) {
    const groupResult = compareProjectQuoteRevisionStockSheetGroups(
      parsedFinal.history, fromRevisionId, toRevisionId
    );
    const originalGroupResult = compareProjectQuoteRevisionStockSheetGroups(
      finalHistory, fromRevisionId, toRevisionId
    );
    const fullResult = compareProjectQuoteRevisions(
      parsedFinal.history, fromRevisionId, toRevisionId
    );
    const originalFullResult = compareProjectQuoteRevisions(
      finalHistory, fromRevisionId, toRevisionId
    );
    const sourceMapResult = compareProjectQuoteRevisionSourceMaps(
      parsedFinal.history, fromRevisionId, toRevisionId
    );
    const originalSourceMapResult = compareProjectQuoteRevisionSourceMaps(
      finalHistory, fromRevisionId, toRevisionId
    );
    assert.equal(groupResult.status, "ready", groupResult.diagnostics.join("; "));
    assert.equal(fullResult.status, "ready", fullResult.diagnostics.join("; "));
    assert.equal(sourceMapResult.status, "ready", sourceMapResult.diagnostics.join("; "));
    assert.deepEqual(groupResult, originalGroupResult);
    assert.deepEqual(fullResult, originalFullResult);
    assert.deepEqual(sourceMapResult, originalSourceMapResult);
    assert.ok(groupResult.comparison);
    assert.ok(fullResult.comparison?.stockSheetGroupComparison);
    assert.ok(sourceMapResult.comparison);

    const manifest = groupResult.comparison.stockSheetManifestComparison;
    assert.equal(manifest.status, expectedStatus);
    assert.deepEqual(
      fullResult.comparison.stockSheetGroupComparison.stockSheetManifestComparison,
      manifest
    );
    assert.deepEqual(sourceMapResult.comparison.stockSheetManifestComparison, manifest);

    const fromAudit = auditByRevisionId.get(fromRevisionId);
    const toAudit = auditByRevisionId.get(toRevisionId);
    assert.ok(fromAudit);
    assert.ok(toAudit);
    assert.deepEqual(manifest.from, auditCoverage(fromAudit));
    assert.deepEqual(manifest.to, auditCoverage(toAudit));
    for (const revisionAudit of [fromAudit, toAudit]) {
      const expectedManifestCount = revisionAudit.stockSheetManifestPartCount ?? 0;
      assert.equal(revisionAudit.counts.stockSheetManifestPartReferenceCount, expectedManifestCount);
      assert.equal(revisionAudit.counts.stockSheetManifestUniquePartIdCount, expectedManifestCount);
    }
  }

  const duplicateAppend = appendProjectQuoteRevision(parsedFinal.history, {
    revisionId: "quote-r6",
    createdAt: "2026-11-17T17:00:00Z",
    pricingSnapshot: createSnapshot()
  });
  assert.equal(duplicateAppend.status, "blocked");
  assert.equal(duplicateAppend.history, null);
  assert.match(duplicateAppend.diagnostics[0], /revisionId benzersiz/);
  assert.equal(serializeProjectQuoteRevisionHistoryFile(parsedFinal.history).json, finalExport.json);
});


test("DOM-186 hardware price-source-only changes remain visible in quote revision and source-map audits", () => {
  const fromSnapshot = createDom131AuditSnapshot();
  const toSnapshot = createDom131AuditSnapshot();
  const fromHardwareLine = fromSnapshot.quoteSummary.costSummary?.lines.find(line => line.id === "dom-131-hardware");
  const toHardwareLine = toSnapshot.quoteSummary.costSummary?.lines.find(line => line.id === "dom-131-hardware");
  const fromHardwareSource = fromSnapshot.quoteSummary.lineSources.find(source => source.costLineId === "dom-131-hardware");
  const toHardwareSource = toSnapshot.quoteSummary.lineSources.find(source => source.costLineId === "dom-131-hardware");
  assert.ok(fromHardwareLine);
  assert.ok(toHardwareLine);
  assert.ok(fromHardwareSource);
  assert.ok(toHardwareSource);

  // Only the user-supplied hardware price-list reference changes; BOM and Part provenance stay fixed.
  toHardwareLine.sourceReference = "price-list:hinge-110:revision-2";
  const history = createHistoryWithSnapshots(fromSnapshot, toSnapshot);
  const originalHistoryJson = JSON.stringify(history);
  const validation = validateProjectQuoteRevisionHistory(history);
  assert.equal(validation.status, "ready", validation.diagnostics.join("; "));

  const audit = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(audit.status, "ready", audit.diagnostics.join("; "));
  assert.ok(audit.audit);
  const fromAuditLine = audit.audit.revisions[0].lines.find(line => line.costLineId === "dom-131-hardware");
  const toAuditLine = audit.audit.revisions[1].lines.find(line => line.costLineId === "dom-131-hardware");
  assert.ok(fromAuditLine);
  assert.ok(toAuditLine);
  assert.equal(fromAuditLine.sourceReference, "price-list:hinge-110");
  assert.equal(toAuditLine.sourceReference, "price-list:hinge-110:revision-2");
  assert.deepEqual(fromAuditLine.hardwareSourceReferences, toAuditLine.hardwareSourceReferences);
  assert.deepEqual(fromAuditLine.sourcePartIds, toAuditLine.sourcePartIds);

  const sourceMapComparison = compareProjectQuoteRevisionSourceMaps(history, "quote-r1", "quote-r2");
  assert.equal(sourceMapComparison.status, "ready", sourceMapComparison.diagnostics.join("; "));
  assert.ok(sourceMapComparison.comparison);
  assert.deepEqual(sourceMapComparison.comparison.counts, {
    addedLineCount: 0,
    removedLineCount: 0,
    changedLineCount: 1,
    unchangedLineCount: sourceMapComparison.comparison.fromLineCount - 1
  });
  assert.equal(sourceMapComparison.comparison.changes.length, 1);
  const provenanceChange = sourceMapComparison.comparison.changes[0];
  assert.equal(provenanceChange.costLineId, "dom-131-hardware");
  assert.equal(provenanceChange.type, "changed");
  assert.equal(provenanceChange.from?.sourceReference, fromHardwareLine.sourceReference);
  assert.equal(provenanceChange.to?.sourceReference, toHardwareLine.sourceReference);
  assert.deepEqual(provenanceChange.from?.hardwareSourceReferences, fromHardwareSource.hardwareSourceReferences);
  assert.deepEqual(provenanceChange.to?.hardwareSourceReferences, toHardwareSource.hardwareSourceReferences);
  assert.deepEqual(provenanceChange.from?.sourcePartIds, fromHardwareSource.sourcePartIds);
  assert.deepEqual(provenanceChange.to?.sourcePartIds, toHardwareSource.sourcePartIds);

  const quoteComparison = compareProjectQuoteRevisions(history, "quote-r1", "quote-r2");
  assert.equal(quoteComparison.status, "ready", quoteComparison.diagnostics.join("; "));
  assert.ok(quoteComparison.comparison);
  const hardwareChange = quoteComparison.comparison.lineChanges.find(change =>
    change.from?.sourceId === "bom-hinge-1" && change.to?.sourceId === "bom-hinge-1"
  );
  assert.ok(hardwareChange);
  assert.equal(hardwareChange.type, "changed");
  assert.equal(hardwareChange.from?.sourceReference, fromHardwareLine.sourceReference);
  assert.equal(hardwareChange.to?.sourceReference, toHardwareLine.sourceReference);
  assert.equal(quoteComparison.comparison.categoryDeltasMinor.hardware, 0);
  assert.equal(quoteComparison.comparison.grandTotalDeltaMinor, 0);

  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(audit.audit));
  assert.ok(Object.isFrozen(sourceMapComparison.comparison));
});


test("DOM-187 material and edge-banding price-source-only changes preserve units, currency and quote totals", () => {
  const fromSnapshot = createRollSnapshot();
  const toSnapshot = createRollSnapshot();
  const fromCostSummary = fromSnapshot.quoteSummary.costSummary;
  const toCostSummary = toSnapshot.quoteSummary.costSummary;
  assert.ok(fromCostSummary);
  assert.ok(toCostSummary);

  const fromMaterialSource = fromSnapshot.quoteSummary.lineSources.find(source => source.resourceType === "material");
  const toMaterialSource = toSnapshot.quoteSummary.lineSources.find(source => source.resourceType === "material");
  const fromEdgeBandSource = fromSnapshot.quoteSummary.lineSources.find(source => source.resourceType === "edge-banding");
  const toEdgeBandSource = toSnapshot.quoteSummary.lineSources.find(source => source.resourceType === "edge-banding");
  assert.ok(fromMaterialSource);
  assert.ok(toMaterialSource);
  assert.ok(fromEdgeBandSource);
  assert.ok(toEdgeBandSource);

  const fromMaterialLine = fromCostSummary.lines.find(line => line.id === fromMaterialSource.costLineId);
  const toMaterialLine = toCostSummary.lines.find(line => line.id === toMaterialSource.costLineId);
  const fromEdgeBandLine = fromCostSummary.lines.find(line => line.id === fromEdgeBandSource.costLineId);
  const toEdgeBandLine = toCostSummary.lines.find(line => line.id === toEdgeBandSource.costLineId);
  assert.ok(fromMaterialLine);
  assert.ok(toMaterialLine);
  assert.ok(fromEdgeBandLine);
  assert.ok(toEdgeBandLine);

  // Only user-supplied price references change; no quantity, unit, price or currency is recalculated.
  toMaterialLine.sourceReference = "material-prices:mdf-18:revision-2";
  toEdgeBandLine.sourceReference = "roll-prices:v2";
  toEdgeBandSource.priceSourceReference = "roll-prices:v2";

  const history = createHistoryWithSnapshots(fromSnapshot, toSnapshot);
  const originalHistoryJson = JSON.stringify(history);
  const audit = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(audit.status, "ready", audit.diagnostics.join("; "));
  assert.ok(audit.audit);

  const fromAudit = audit.audit.revisions[0];
  const toAudit = audit.audit.revisions[1];
  const fromMaterialAuditLine = fromAudit.lines.find(line => line.costLineId === fromMaterialSource.costLineId);
  const toMaterialAuditLine = toAudit.lines.find(line => line.costLineId === toMaterialSource.costLineId);
  const fromEdgeBandAuditLine = fromAudit.lines.find(line => line.costLineId === fromEdgeBandSource.costLineId);
  const toEdgeBandAuditLine = toAudit.lines.find(line => line.costLineId === toEdgeBandSource.costLineId);
  assert.ok(fromMaterialAuditLine);
  assert.ok(toMaterialAuditLine);
  assert.ok(fromEdgeBandAuditLine);
  assert.ok(toEdgeBandAuditLine);
  assert.equal(fromMaterialAuditLine.sourceReference, fromMaterialLine.sourceReference);
  assert.equal(toMaterialAuditLine.sourceReference, "material-prices:mdf-18:revision-2");
  assert.equal(fromEdgeBandAuditLine.sourceReference, "roll-prices:v1");
  assert.equal(toEdgeBandAuditLine.sourceReference, "roll-prices:v2");
  assert.equal(fromEdgeBandAuditLine.priceSourceReference, "roll-prices:v1");
  assert.equal(toEdgeBandAuditLine.priceSourceReference, "roll-prices:v2");
  assert.equal(fromEdgeBandAuditLine.planSourceReference, "roll-spec:v1");
  assert.equal(toEdgeBandAuditLine.planSourceReference, "roll-spec:v1");
  assert.deepEqual(fromMaterialAuditLine.sourcePartIds, toMaterialAuditLine.sourcePartIds);
  assert.deepEqual(fromEdgeBandAuditLine.sourcePartIds, toEdgeBandAuditLine.sourcePartIds);
  assert.deepEqual(fromEdgeBandAuditLine.furnitureIds, toEdgeBandAuditLine.furnitureIds);
  assert.equal(fromEdgeBandAuditLine.rollCount, toEdgeBandAuditLine.rollCount);
  assert.equal(fromEdgeBandAuditLine.rollLengthMm, toEdgeBandAuditLine.rollLengthMm);
  assert.equal(fromEdgeBandAuditLine.purchasedLengthMm, toEdgeBandAuditLine.purchasedLengthMm);
  assert.equal(fromEdgeBandAuditLine.resourceUnit, toEdgeBandAuditLine.resourceUnit);

  const sourceMapComparison = compareProjectQuoteRevisionSourceMaps(history, "quote-r1", "quote-r2");
  assert.equal(sourceMapComparison.status, "ready", sourceMapComparison.diagnostics.join("; "));
  assert.ok(sourceMapComparison.comparison);
  assert.deepEqual(sourceMapComparison.comparison.counts, {
    addedLineCount: 0,
    removedLineCount: 0,
    changedLineCount: 2,
    unchangedLineCount: sourceMapComparison.comparison.fromLineCount - 2
  });
  assert.equal(sourceMapComparison.comparison.fromLineCount, sourceMapComparison.comparison.toLineCount);
  assert.deepEqual(
    sourceMapComparison.comparison.changes.map(change => change.costLineId).sort(),
    [fromMaterialSource.costLineId, fromEdgeBandSource.costLineId].sort()
  );
  const materialChange = sourceMapComparison.comparison.changes.find(change => change.costLineId === fromMaterialSource.costLineId);
  const edgeBandChange = sourceMapComparison.comparison.changes.find(change => change.costLineId === fromEdgeBandSource.costLineId);
  assert.equal(materialChange?.type, "changed");
  assert.equal(materialChange?.from?.sourceReference, fromMaterialLine.sourceReference);
  assert.equal(materialChange?.to?.sourceReference, "material-prices:mdf-18:revision-2");
  assert.deepEqual(materialChange?.from?.sourcePartIds, materialChange?.to?.sourcePartIds);
  assert.equal(edgeBandChange?.type, "changed");
  assert.equal(edgeBandChange?.from?.sourceReference, "roll-prices:v1");
  assert.equal(edgeBandChange?.to?.sourceReference, "roll-prices:v2");
  assert.equal(edgeBandChange?.from?.priceSourceReference, "roll-prices:v1");
  assert.equal(edgeBandChange?.to?.priceSourceReference, "roll-prices:v2");
  assert.equal(edgeBandChange?.from?.planSourceReference, edgeBandChange?.to?.planSourceReference);
  assert.deepEqual(edgeBandChange?.from?.sourcePartIds, edgeBandChange?.to?.sourcePartIds);

  const commercialLines = snapshot => snapshot.quoteSummary.costSummary.lines.map(line => ({
    id: line.id,
    category: line.category,
    quantity: line.quantity,
    unit: line.unit,
    unitPriceMinor: line.unitPriceMinor,
    lineTotalMinor: line.lineTotalMinor,
    currencyCode: line.currencyCode
  }));
  assert.deepEqual(commercialLines(fromSnapshot), commercialLines(toSnapshot));
  assert.equal(fromSnapshot.quoteSummary.currencyCode, "TRY");
  assert.equal(toSnapshot.quoteSummary.currencyCode, "TRY");

  const monetaryComparison = compareProjectQuoteRevisions(history, "quote-r1", "quote-r2");
  assert.equal(monetaryComparison.status, "ready", monetaryComparison.diagnostics.join("; "));
  assert.ok(monetaryComparison.comparison);
  assert.equal(monetaryComparison.comparison.grandTotalDeltaMinor, 0);
  assert.deepEqual(monetaryComparison.comparison.categoryDeltasMinor, {
    material: 0,
    hardware: 0,
    labor: 0,
    operation: 0,
    waste: 0,
    profit: 0
  });

  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(audit.audit));
  assert.ok(Object.isFrozen(sourceMapComparison.comparison));
});


test("DOM-188 stock-sheet price-source provenance is audited and compared without changing manifest Parts or quote totals", () => {
  const fromSnapshot = setDom143StockSheetManifestV2(createDom143StockSheetAuditSnapshot());
  const toSnapshot = structuredClone(fromSnapshot);
  const fromBasis = fromSnapshot.materialCostBasis;
  const toBasis = toSnapshot.materialCostBasis;
  assert.ok(fromBasis);
  assert.ok(toBasis);
  assert.equal(fromBasis.stockSheetGroups.length, 1);
  assert.equal(toBasis.stockSheetGroups.length, 1);
  toBasis.stockSheetGroups[0].sourceReference = "stock-sheet-price:revision-2";

  const history = createHistoryWithSnapshots(fromSnapshot, toSnapshot);
  const originalHistoryJson = JSON.stringify(history);
  const validation = validateProjectQuoteRevisionHistory(history);
  assert.equal(validation.status, "ready", validation.diagnostics.join("; "));

  const audit = calculateProjectQuoteRevisionSourceMapAudit(history);
  assert.equal(audit.status, "ready", audit.diagnostics.join("; "));
  assert.ok(audit.audit);
  const fromAudit = audit.audit.revisions[0];
  const toAudit = audit.audit.revisions[1];
  assert.equal(fromAudit.stockSheetGroups.length, 1);
  assert.equal(toAudit.stockSheetGroups.length, 1);
  assert.equal(fromAudit.stockSheetGroups[0].sourceReference, "stock-sheet-price:v1");
  assert.equal(toAudit.stockSheetGroups[0].sourceReference, "stock-sheet-price:revision-2");
  assert.deepEqual(fromAudit.stockSheetGroups[0].sourcePartIds, toAudit.stockSheetGroups[0].sourcePartIds);
  assert.equal(fromAudit.counts.stockSheetPriceSourceReferenceCount, 1);
  assert.equal(toAudit.counts.stockSheetPriceSourceReferenceCount, 1);
  assert.equal(audit.audit.totals.stockSheetPriceSourceReferenceCount, 2);

  const sourceMap = compareProjectQuoteRevisionSourceMaps(history, "quote-r1", "quote-r2");
  assert.equal(sourceMap.status, "ready", sourceMap.diagnostics.join("; "));
  assert.ok(sourceMap.comparison);
  const provenance = sourceMap.comparison.stockSheetGroupProvenanceComparison;
  assert.ok(provenance);
  assert.deepEqual(provenance.counts, {
    fromGroupCount: 1,
    toGroupCount: 1,
    addedGroupCount: 0,
    removedGroupCount: 0,
    changedGroupCount: 1,
    unchangedGroupCount: 0
  });
  assert.equal(provenance.changes.length, 1);
  const change = provenance.changes[0];
  assert.equal(change.type, "changed");
  assert.equal(change.groupId, fromAudit.stockSheetGroups[0].groupId);
  assert.deepEqual(change.changedFields, ["sourceReference"]);
  assert.equal(change.from?.sourceReference, "stock-sheet-price:v1");
  assert.equal(change.to?.sourceReference, "stock-sheet-price:revision-2");
  assert.deepEqual(change.from?.sourcePartIds, change.to?.sourcePartIds);
  assert.deepEqual(change.from?.sourcePartIds, fromBasis.stockSheetGroups[0].sourcePartIds);

  const manifest = sourceMap.comparison.stockSheetManifestComparison;
  assert.equal(manifest.status, "comparable");
  assert.deepEqual(manifest.counts, {
    fromPartCount: fromBasis.sourcePartIds.length,
    toPartCount: toBasis.sourcePartIds.length,
    addedPartCount: 0,
    removedPartCount: 0,
    unchangedPartCount: fromBasis.sourcePartIds.length
  });
  assert.deepEqual(manifest.changes, []);

  const groupComparison = compareProjectQuoteRevisionStockSheetGroups(history, "quote-r1", "quote-r2");
  assert.equal(groupComparison.status, "ready", groupComparison.diagnostics.join("; "));
  assert.ok(groupComparison.comparison);
  assert.equal(groupComparison.comparison.stockSheetCostDeltaMinor, 0);
  assert.equal(groupComparison.comparison.grandTotalDeltaMinor, 0);
  assert.equal(groupComparison.comparison.groupCounts.changedGroupCount, 1);
  assert.deepEqual(groupComparison.comparison.groupChanges[0].changedFields, ["sourceReference"]);
  assert.equal(groupComparison.comparison.groupChanges[0].from.sourceReference, "stock-sheet-price:v1");
  assert.equal(groupComparison.comparison.groupChanges[0].to.sourceReference, "stock-sheet-price:revision-2");

  assert.equal(fromBasis.currencyCode, "TRY");
  assert.equal(toBasis.currencyCode, "TRY");
  assert.equal(fromBasis.panelMaterialCostMinor, toBasis.panelMaterialCostMinor);
  assert.equal(fromBasis.grandTotalMinor, toBasis.grandTotalMinor);
  assert.deepEqual(fromBasis.categoryTotalsMinor, toBasis.categoryTotalsMinor);
  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(audit.audit));
  assert.ok(Object.isFrozen(sourceMap.comparison));
  assert.ok(Object.isFrozen(provenance));
});

test("DOM-189 stock-sheet price-source provenance survives standalone revision-history JSON restore", () => {
  const fromSnapshot = setDom143StockSheetManifestV2(createDom143StockSheetAuditSnapshot());
  const toSnapshot = structuredClone(fromSnapshot);
  const fromBasis = fromSnapshot.materialCostBasis;
  const toBasis = toSnapshot.materialCostBasis;
  assert.ok(fromBasis);
  assert.ok(toBasis);
  assert.equal(fromBasis.stockSheetGroups.length, 1);
  assert.equal(toBasis.stockSheetGroups.length, 1);
  toBasis.stockSheetGroups[0].sourceReference = "stock-sheet-price:revision-2";

  const history = createHistoryWithSnapshots(fromSnapshot, toSnapshot);
  const originalHistoryJson = JSON.stringify(history);
  const validation = validateProjectQuoteRevisionHistory(history);
  assert.equal(validation.status, "ready", validation.diagnostics.join("; "));
  assert.ok(validation.history);

  const originalAudit = calculateProjectQuoteRevisionSourceMapAudit(validation.history);
  const originalIntegrity = calculateProjectQuoteRevisionSourceIntegrityAudit(validation.history);
  const originalComparison = compareProjectQuoteRevisionSourceMaps(validation.history, "quote-r1", "quote-r2");
  const originalGroupComparison = compareProjectQuoteRevisionStockSheetGroups(validation.history, "quote-r1", "quote-r2");
  assert.equal(originalAudit.status, "ready", originalAudit.diagnostics.join("; "));
  assert.equal(originalIntegrity.status, "ready", originalIntegrity.diagnostics.join("; "));
  assert.equal(originalComparison.status, "ready", originalComparison.diagnostics.join("; "));
  assert.equal(originalGroupComparison.status, "ready", originalGroupComparison.diagnostics.join("; "));
  assert.ok(originalAudit.audit);
  assert.ok(originalIntegrity.audit);
  assert.ok(originalComparison.comparison);
  assert.ok(originalGroupComparison.comparison);

  const exported = serializeProjectQuoteRevisionHistoryFile(validation.history);
  assert.equal(exported.status, "ready", exported.diagnostics.join("; "));
  assert.ok(exported.json);
  const restored = parseProjectQuoteRevisionHistoryFile(exported.json);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.ok(restored.history);
  assert.deepEqual(restored.history, validation.history);
  assert.equal(serializeProjectQuoteRevisionHistoryFile(restored.history).json, exported.json);

  const restoredFromBasis = restored.history.revisions[0].pricingSnapshot.materialCostBasis;
  const restoredToBasis = restored.history.revisions[1].pricingSnapshot.materialCostBasis;
  assert.ok(restoredFromBasis);
  assert.ok(restoredToBasis);
  assert.equal(restoredFromBasis.stockSheetGroups[0].sourceReference, "stock-sheet-price:v1");
  assert.equal(restoredToBasis.stockSheetGroups[0].sourceReference, "stock-sheet-price:revision-2");

  const restoredAudit = calculateProjectQuoteRevisionSourceMapAudit(restored.history);
  const restoredIntegrity = calculateProjectQuoteRevisionSourceIntegrityAudit(restored.history);
  const restoredComparison = compareProjectQuoteRevisionSourceMaps(restored.history, "quote-r1", "quote-r2");
  const restoredGroupComparison = compareProjectQuoteRevisionStockSheetGroups(restored.history, "quote-r1", "quote-r2");
  assert.equal(restoredAudit.status, "ready", restoredAudit.diagnostics.join("; "));
  assert.equal(restoredIntegrity.status, "ready", restoredIntegrity.diagnostics.join("; "));
  assert.equal(restoredComparison.status, "ready", restoredComparison.diagnostics.join("; "));
  assert.equal(restoredGroupComparison.status, "ready", restoredGroupComparison.diagnostics.join("; "));
  assert.deepEqual(restoredAudit.audit, originalAudit.audit);
  assert.deepEqual(restoredIntegrity.audit, originalIntegrity.audit);
  assert.deepEqual(restoredComparison.comparison, originalComparison.comparison);
  assert.deepEqual(restoredGroupComparison.comparison, originalGroupComparison.comparison);

  const provenance = restoredComparison.comparison.stockSheetGroupProvenanceComparison;
  assert.ok(provenance);
  assert.deepEqual(provenance.counts, {
    fromGroupCount: 1,
    toGroupCount: 1,
    addedGroupCount: 0,
    removedGroupCount: 0,
    changedGroupCount: 1,
    unchangedGroupCount: 0
  });
  assert.equal(provenance.changes.length, 1);
  assert.deepEqual(provenance.changes[0].changedFields, ["sourceReference"]);
  assert.equal(provenance.changes[0].from?.sourceReference, "stock-sheet-price:v1");
  assert.equal(provenance.changes[0].to?.sourceReference, "stock-sheet-price:revision-2");
  assert.deepEqual(
    restoredComparison.comparison.stockSheetManifestComparison,
    originalComparison.comparison.stockSheetManifestComparison
  );
  assert.deepEqual(restoredComparison.comparison.stockSheetManifestComparison.changes, []);
  assert.equal(restoredGroupComparison.comparison.stockSheetCostDeltaMinor, 0);
  assert.equal(restoredGroupComparison.comparison.grandTotalDeltaMinor, 0);
  assert.equal(restoredFromBasis.currencyCode, "TRY");
  assert.equal(restoredToBasis.currencyCode, "TRY");
  assert.equal(restoredFromBasis.panelMaterialCostMinor, restoredToBasis.panelMaterialCostMinor);
  assert.equal(restoredFromBasis.grandTotalMinor, restoredToBasis.grandTotalMinor);
  assert.deepEqual(restoredFromBasis.categoryTotalsMinor, restoredToBasis.categoryTotalsMinor);

  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(restoredAudit.audit));
  assert.ok(Object.isFrozen(restoredComparison.comparison));
  assert.ok(Object.isFrozen(provenance));
});

test("DOM-190 legacy stock-sheet v1 history round-trip preserves absent price provenance without synthesizing a default", () => {
  const fromSnapshot = createDom143StockSheetAuditSnapshot();
  const toSnapshot = structuredClone(fromSnapshot);

  for (const snapshot of [fromSnapshot, toSnapshot]) {
    const basis = snapshot.materialCostBasis;
    assert.ok(basis);
    assert.equal(basis.schemaVersion, 1);
    assert.equal(basis.basis, "stock-sheet-purchase");
    assert.equal(basis.stockSheetGroups.length, 1);
    delete basis.stockSheetGroups[0].sourceReference;
    assert.equal(Object.hasOwn(basis.stockSheetGroups[0], "sourceReference"), false);
  }

  // createHistoryWithSnapshots uses the legacy revision shape without sourceIntegrityVersion.
  const history = createHistoryWithSnapshots(fromSnapshot, toSnapshot);
  const originalHistoryJson = JSON.stringify(history);
  const validated = validateProjectQuoteRevisionHistory(history);
  assert.equal(validated.status, "ready", validated.diagnostics.join("; "));
  assert.ok(validated.history);
  assert.equal(validated.history.revisions.every(revision => !Object.hasOwn(revision, "sourceIntegrityVersion")), true);

  const originalAudit = calculateProjectQuoteRevisionSourceMapAudit(validated.history);
  const originalIntegrity = calculateProjectQuoteRevisionSourceIntegrityAudit(validated.history);
  const originalComparison = compareProjectQuoteRevisionSourceMaps(validated.history, "quote-r1", "quote-r2");
  const originalGroupComparison = compareProjectQuoteRevisionStockSheetGroups(validated.history, "quote-r1", "quote-r2");
  assert.equal(originalAudit.status, "ready", originalAudit.diagnostics.join("; "));
  assert.equal(originalIntegrity.status, "ready", originalIntegrity.diagnostics.join("; "));
  assert.equal(originalComparison.status, "ready", originalComparison.diagnostics.join("; "));
  assert.equal(originalGroupComparison.status, "ready", originalGroupComparison.diagnostics.join("; "));
  assert.ok(originalAudit.audit);
  assert.ok(originalIntegrity.audit);
  assert.ok(originalComparison.comparison);
  assert.ok(originalGroupComparison.comparison);

  for (const revision of originalAudit.audit.revisions) {
    assert.equal(revision.counts.stockSheetPriceSourceReferenceCount, 0);
  }
  assert.equal(originalAudit.audit.totals.stockSheetPriceSourceReferenceCount, 0);

  const exported = serializeProjectQuoteRevisionHistoryFile(validated.history);
  assert.equal(exported.status, "ready", exported.diagnostics.join("; "));
  assert.ok(exported.json);
  const exportedEnvelope = JSON.parse(exported.json);
  for (const revision of exportedEnvelope.history.revisions) {
    const group = revision.pricingSnapshot.materialCostBasis.stockSheetGroups[0];
    assert.equal(Object.hasOwn(group, "sourceReference"), false);
  }

  const restored = parseProjectQuoteRevisionHistoryFile(exported.json);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.ok(restored.history);
  assert.deepEqual(restored.history, validated.history);
  assert.equal(serializeProjectQuoteRevisionHistoryFile(restored.history).json, exported.json);

  for (const revision of restored.history.revisions) {
    const basis = revision.pricingSnapshot.materialCostBasis;
    assert.equal(basis.schemaVersion, 1);
    assert.equal(Object.hasOwn(basis.stockSheetGroups[0], "sourceReference"), false);
    assert.equal(Object.hasOwn(revision, "sourceIntegrityVersion"), false);
  }

  const restoredAudit = calculateProjectQuoteRevisionSourceMapAudit(restored.history);
  const restoredIntegrity = calculateProjectQuoteRevisionSourceIntegrityAudit(restored.history);
  const restoredComparison = compareProjectQuoteRevisionSourceMaps(restored.history, "quote-r1", "quote-r2");
  const restoredGroupComparison = compareProjectQuoteRevisionStockSheetGroups(restored.history, "quote-r1", "quote-r2");
  assert.equal(restoredAudit.status, "ready", restoredAudit.diagnostics.join("; "));
  assert.equal(restoredIntegrity.status, "ready", restoredIntegrity.diagnostics.join("; "));
  assert.equal(restoredComparison.status, "ready", restoredComparison.diagnostics.join("; "));
  assert.equal(restoredGroupComparison.status, "ready", restoredGroupComparison.diagnostics.join("; "));
  assert.deepEqual(restoredAudit.audit, originalAudit.audit);
  assert.deepEqual(restoredIntegrity.audit, originalIntegrity.audit);
  assert.deepEqual(restoredComparison.comparison, originalComparison.comparison);
  assert.deepEqual(restoredGroupComparison.comparison, originalGroupComparison.comparison);

  const provenance = restoredComparison.comparison.stockSheetGroupProvenanceComparison;
  assert.ok(provenance);
  assert.deepEqual(provenance.counts, {
    fromGroupCount: 1,
    toGroupCount: 1,
    addedGroupCount: 0,
    removedGroupCount: 0,
    changedGroupCount: 0,
    unchangedGroupCount: 1
  });
  assert.deepEqual(provenance.changes, []);
  assert.equal(restoredGroupComparison.comparison.stockSheetCostDeltaMinor, 0);
  assert.equal(restoredGroupComparison.comparison.grandTotalDeltaMinor, 0);
  assert.equal(restored.history.revisions[0].pricingSnapshot.materialCostBasis.currencyCode, "TRY");
  assert.equal(restored.history.revisions[1].pricingSnapshot.materialCostBasis.currencyCode, "TRY");
  assert.equal(JSON.stringify(history), originalHistoryJson);
});

test("DOM-191 legacy v1 stock-sheet provenance addition is visible without fabricating an aggregate Part manifest", () => {
  const fromSnapshot = createDom143StockSheetAuditSnapshot();
  const toSnapshot = structuredClone(fromSnapshot);
  const fromBasis = fromSnapshot.materialCostBasis;
  const toBasis = toSnapshot.materialCostBasis;
  assert.ok(fromBasis);
  assert.ok(toBasis);
  assert.equal(fromBasis.schemaVersion, 1);
  assert.equal(toBasis.schemaVersion, 1);
  delete fromBasis.stockSheetGroups[0].sourceReference;
  toBasis.stockSheetGroups[0].sourceReference = "stock-sheet-price:user-supplied:revision-2";

  const history = createHistoryWithSnapshots(fromSnapshot, toSnapshot);
  const originalHistoryJson = JSON.stringify(history);
  const validated = validateProjectQuoteRevisionHistory(history);
  assert.equal(validated.status, "ready", validated.diagnostics.join("; "));
  assert.ok(validated.history);
  assert.equal(validated.history.revisions.every(revision => !Object.hasOwn(revision, "sourceIntegrityVersion")), true);

  const audit = calculateProjectQuoteRevisionSourceMapAudit(validated.history);
  const integrity = calculateProjectQuoteRevisionSourceIntegrityAudit(validated.history);
  assert.equal(audit.status, "ready", audit.diagnostics.join("; "));
  assert.equal(integrity.status, "ready", integrity.diagnostics.join("; "));
  assert.equal(audit.audit.revisions[0].counts.stockSheetPriceSourceReferenceCount, 0);
  assert.equal(audit.audit.revisions[1].counts.stockSheetPriceSourceReferenceCount, 1);
  assert.equal(audit.audit.totals.stockSheetPriceSourceReferenceCount, 1);
  assert.equal(Object.hasOwn(audit.audit.revisions[0].stockSheetGroups[0], "sourceReference"), false);

  const sourceMap = compareProjectQuoteRevisionSourceMaps(validated.history, "quote-r1", "quote-r2");
  assert.equal(sourceMap.status, "ready", sourceMap.diagnostics.join("; "));
  assert.equal(sourceMap.comparison.fromSourceIntegrityVersion, null);
  assert.equal(sourceMap.comparison.toSourceIntegrityVersion, null);
  const manifest = sourceMap.comparison.stockSheetManifestComparison;
  assert.equal(manifest.status, "both-unavailable");
  assert.equal(manifest.from.materialCostBasisSchemaVersion, 1);
  assert.equal(manifest.to.materialCostBasisSchemaVersion, 1);
  assert.equal(manifest.counts, null);
  assert.equal(manifest.changes, null);

  const provenance = sourceMap.comparison.stockSheetGroupProvenanceComparison;
  assert.deepEqual(provenance.counts, {
    fromGroupCount: 1, toGroupCount: 1, addedGroupCount: 0, removedGroupCount: 0, changedGroupCount: 1, unchangedGroupCount: 0
  });
  assert.equal(provenance.changes.length, 1);
  assert.deepEqual(provenance.changes[0].changedFields, ["sourceReference"]);
  assert.equal(Object.hasOwn(provenance.changes[0].from, "sourceReference"), false);
  assert.equal(provenance.changes[0].to.sourceReference, "stock-sheet-price:user-supplied:revision-2");
  assert.deepEqual(provenance.changes[0].from.sourcePartIds, provenance.changes[0].to.sourcePartIds);

  const groupComparison = compareProjectQuoteRevisionStockSheetGroups(validated.history, "quote-r1", "quote-r2");
  assert.equal(groupComparison.status, "ready", groupComparison.diagnostics.join("; "));
  assert.equal(groupComparison.comparison.groupCounts.changedGroupCount, 1);
  assert.deepEqual(groupComparison.comparison.groupChanges[0].changedFields, ["sourceReference"]);
  assert.equal(Object.hasOwn(groupComparison.comparison.groupChanges[0].from, "sourceReference"), false);
  assert.deepEqual(groupComparison.comparison.stockSheetManifestComparison, manifest);
  const expectedStockSheetPartCount = fromBasis.stockSheetGroups[0].sourcePartIds.length;
  assert.equal(groupComparison.comparison.stockSheetPartCounts.fromPartCount, expectedStockSheetPartCount);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.toPartCount, expectedStockSheetPartCount);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.unchangedPartCount, expectedStockSheetPartCount);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.addedPartCount, 0);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.removedPartCount, 0);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.movedPartCount, 0);
  assert.equal(groupComparison.comparison.stockSheetCostDeltaMinor, 0);
  assert.equal(groupComparison.comparison.sheetCountDelta, 0);
  assert.equal(groupComparison.comparison.grandTotalDeltaMinor, 0);

  const monetaryComparison = compareProjectQuoteRevisions(validated.history, "quote-r1", "quote-r2");
  assert.equal(monetaryComparison.status, "ready", monetaryComparison.diagnostics.join("; "));
  assert.equal(monetaryComparison.comparison.grandTotalDeltaMinor, 0);

  const exported = serializeProjectQuoteRevisionHistoryFile(validated.history);
  assert.equal(exported.status, "ready", exported.diagnostics.join("; "));
  const restored = parseProjectQuoteRevisionHistoryFile(exported.json);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.equal(Object.hasOwn(
    restored.history.revisions[0].pricingSnapshot.materialCostBasis.stockSheetGroups[0], "sourceReference"
  ), false);
  assert.equal(
    restored.history.revisions[1].pricingSnapshot.materialCostBasis.stockSheetGroups[0].sourceReference,
    "stock-sheet-price:user-supplied:revision-2"
  );

  assert.deepEqual(
    calculateProjectQuoteRevisionSourceMapAudit(restored.history).audit,
    audit.audit
  );
  assert.deepEqual(
    calculateProjectQuoteRevisionSourceIntegrityAudit(restored.history).audit,
    integrity.audit
  );
  assert.deepEqual(
    compareProjectQuoteRevisionSourceMaps(restored.history, "quote-r1", "quote-r2").comparison,
    sourceMap.comparison
  );
  assert.deepEqual(
    compareProjectQuoteRevisionStockSheetGroups(restored.history, "quote-r1", "quote-r2").comparison,
    groupComparison.comparison
  );
  assert.deepEqual(
    compareProjectQuoteRevisions(restored.history, "quote-r1", "quote-r2").comparison,
    monetaryComparison.comparison
  );
  assert.equal(JSON.stringify(history), originalHistoryJson);
});


test("DOM-192 immutable append preserves legacy stock-sheet source absence and later explicit provenance", () => {
  const fromSnapshot = createDom143StockSheetAuditSnapshot();
  const toSnapshot = structuredClone(fromSnapshot);
  const fromBasis = fromSnapshot.materialCostBasis;
  const toBasis = toSnapshot.materialCostBasis;
  assert.ok(fromBasis);
  assert.ok(toBasis);
  assert.equal(fromSnapshot.schemaVersion, 2);
  assert.equal(fromBasis.schemaVersion, 1);
  assert.equal(toBasis.schemaVersion, 1);
  assert.equal(fromBasis.stockSheetGroups.length, 1);
  assert.equal(toBasis.stockSheetGroups.length, 1);

  delete fromBasis.stockSheetGroups[0].sourceReference;
  const appendedSourceReference = "stock-sheet-price:user-supplied:append-r2";
  toBasis.stockSheetGroups[0].sourceReference = appendedSourceReference;

  const history = {
    projectId: "project-42",
    revisions: [createHistoryRevision({ pricingSnapshot: fromSnapshot })]
  };
  const originalHistoryJson = JSON.stringify(history);
  const validated = validateProjectQuoteRevisionHistory(history);
  assert.equal(validated.status, "ready", validated.diagnostics.join("; "));
  assert.ok(validated.history);
  assert.equal(validated.history.revisions.length, 1);
  assert.equal(Object.hasOwn(validated.history.revisions[0], "sourceIntegrityVersion"), false);

  const validatedHistoryJson = JSON.stringify(validated.history);
  const appended = appendProjectQuoteRevision(validated.history, {
    revisionId: "quote-r2",
    createdAt: "2026-11-17T11:00:00Z",
    pricingSnapshot: toSnapshot
  });
  assert.equal(appended.status, "ready", appended.diagnostics.join("; "));
  assert.ok(appended.history);
  assert.equal(appended.history.revisions.length, 2);

  const [legacyRevision, appendedRevision] = appended.history.revisions;
  assert.equal(legacyRevision.revisionId, "quote-r1");
  assert.equal(Object.hasOwn(legacyRevision, "sourceIntegrityVersion"), false);
  assert.equal(legacyRevision.sourceIntegrityVersion, undefined);
  assert.equal(appendedRevision.revisionId, "quote-r2");
  assert.equal(appendedRevision.previousRevisionId, "quote-r1");
  assert.equal(appendedRevision.revisionNumber, 2);
  assert.equal(appendedRevision.sourceIntegrityVersion, 1);
  assert.equal(legacyRevision.pricingSnapshot.materialCostBasis.schemaVersion, 1);
  assert.equal(appendedRevision.pricingSnapshot.materialCostBasis.schemaVersion, 1);
  assert.equal(
    Object.hasOwn(legacyRevision.pricingSnapshot.materialCostBasis.stockSheetGroups[0], "sourceReference"),
    false
  );
  assert.equal(
    appendedRevision.pricingSnapshot.materialCostBasis.stockSheetGroups[0].sourceReference,
    appendedSourceReference
  );
  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.equal(JSON.stringify(validated.history), validatedHistoryJson);
  assert.ok(Object.isFrozen(appended.history));
  assert.ok(Object.isFrozen(appended.history.revisions));
  assert.ok(Object.isFrozen(appendedRevision.pricingSnapshot));

  const audit = calculateProjectQuoteRevisionSourceMapAudit(appended.history);
  const integrity = calculateProjectQuoteRevisionSourceIntegrityAudit(appended.history);
  assert.equal(audit.status, "ready", audit.diagnostics.join("; "));
  assert.equal(integrity.status, "ready", integrity.diagnostics.join("; "));
  assert.equal(audit.audit.revisions[0].counts.stockSheetPriceSourceReferenceCount, 0);
  assert.equal(audit.audit.revisions[1].counts.stockSheetPriceSourceReferenceCount, 1);
  assert.equal(audit.audit.totals.stockSheetPriceSourceReferenceCount, 1);
  assert.equal(integrity.audit.revisionCount, 2);
  assert.equal(integrity.audit.strictRevisionCount, 1);
  assert.equal(integrity.audit.legacyRevisionCount, 1);

  const sourceMap = compareProjectQuoteRevisionSourceMaps(appended.history, "quote-r1", "quote-r2");
  assert.equal(sourceMap.status, "ready", sourceMap.diagnostics.join("; "));
  assert.equal(sourceMap.comparison.fromSourceIntegrityVersion, null);
  assert.equal(sourceMap.comparison.toSourceIntegrityVersion, 1);
  const manifest = sourceMap.comparison.stockSheetManifestComparison;
  assert.equal(manifest.status, "both-unavailable");
  assert.equal(manifest.from.materialCostBasisSchemaVersion, 1);
  assert.equal(manifest.to.materialCostBasisSchemaVersion, 1);
  assert.equal(manifest.counts, null);
  assert.equal(manifest.changes, null);

  const provenance = sourceMap.comparison.stockSheetGroupProvenanceComparison;
  assert.deepEqual(provenance.counts, {
    fromGroupCount: 1,
    toGroupCount: 1,
    addedGroupCount: 0,
    removedGroupCount: 0,
    changedGroupCount: 1,
    unchangedGroupCount: 0
  });
  assert.equal(provenance.changes.length, 1);
  assert.deepEqual(provenance.changes[0].changedFields, ["sourceReference"]);
  assert.equal(Object.hasOwn(provenance.changes[0].from, "sourceReference"), false);
  assert.equal(provenance.changes[0].to.sourceReference, appendedSourceReference);

  const groupComparison = compareProjectQuoteRevisionStockSheetGroups(appended.history, "quote-r1", "quote-r2");
  assert.equal(groupComparison.status, "ready", groupComparison.diagnostics.join("; "));
  assert.equal(groupComparison.comparison.groupCounts.changedGroupCount, 1);
  assert.deepEqual(groupComparison.comparison.groupChanges[0].changedFields, ["sourceReference"]);
  assert.equal(Object.hasOwn(groupComparison.comparison.groupChanges[0].from, "sourceReference"), false);
  assert.deepEqual(groupComparison.comparison.stockSheetManifestComparison, manifest);
  const expectedPartCount = fromBasis.stockSheetGroups[0].sourcePartIds.length;
  assert.equal(groupComparison.comparison.stockSheetPartCounts.fromPartCount, expectedPartCount);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.toPartCount, expectedPartCount);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.unchangedPartCount, expectedPartCount);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.addedPartCount, 0);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.removedPartCount, 0);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.movedPartCount, 0);
  assert.equal(groupComparison.comparison.stockSheetCostDeltaMinor, 0);
  assert.equal(groupComparison.comparison.sheetCountDelta, 0);
  assert.equal(groupComparison.comparison.grandTotalDeltaMinor, 0);

  const monetaryComparison = compareProjectQuoteRevisions(appended.history, "quote-r1", "quote-r2");
  assert.equal(monetaryComparison.status, "ready", monetaryComparison.diagnostics.join("; "));
  assert.equal(monetaryComparison.comparison.grandTotalDeltaMinor, 0);

  const exported = serializeProjectQuoteRevisionHistoryFile(appended.history);
  assert.equal(exported.status, "ready", exported.diagnostics.join("; "));
  assert.ok(exported.json);
  const restored = parseProjectQuoteRevisionHistoryFile(exported.json);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.ok(restored.history);
  assert.deepEqual(restored.history, appended.history);
  assert.equal(
    Object.hasOwn(
      restored.history.revisions[0].pricingSnapshot.materialCostBasis.stockSheetGroups[0],
      "sourceReference"
    ),
    false
  );
  assert.equal(
    restored.history.revisions[1].pricingSnapshot.materialCostBasis.stockSheetGroups[0].sourceReference,
    appendedSourceReference
  );
  assert.equal(Object.hasOwn(restored.history.revisions[0], "sourceIntegrityVersion"), false);
  assert.equal(restored.history.revisions[1].sourceIntegrityVersion, 1);

  assert.deepEqual(calculateProjectQuoteRevisionSourceMapAudit(restored.history).audit, audit.audit);
  assert.deepEqual(calculateProjectQuoteRevisionSourceIntegrityAudit(restored.history).audit, integrity.audit);
  assert.deepEqual(
    compareProjectQuoteRevisionSourceMaps(restored.history, "quote-r1", "quote-r2").comparison,
    sourceMap.comparison
  );
  assert.deepEqual(
    compareProjectQuoteRevisionStockSheetGroups(restored.history, "quote-r1", "quote-r2").comparison,
    groupComparison.comparison
  );
  assert.deepEqual(
    compareProjectQuoteRevisions(restored.history, "quote-r1", "quote-r2").comparison,
    monetaryComparison.comparison
  );
});


test("DOM-193 preserves legacy and first explicit stock-sheet provenance across a second immutable append", () => {
  const legacySnapshot = createDom143StockSheetAuditSnapshot();
  const firstSnapshot = structuredClone(legacySnapshot);
  const secondSnapshot = structuredClone(legacySnapshot);
  const legacyBasis = legacySnapshot.materialCostBasis;
  const firstBasis = firstSnapshot.materialCostBasis;
  const secondBasis = secondSnapshot.materialCostBasis;
  assert.ok(legacyBasis);
  assert.ok(firstBasis);
  assert.ok(secondBasis);
  assert.equal(legacyBasis.schemaVersion, 1);
  assert.equal(firstBasis.schemaVersion, 1);
  assert.equal(secondBasis.schemaVersion, 1);
  assert.equal(legacyBasis.stockSheetGroups.length, 1);
  assert.equal(firstBasis.stockSheetGroups.length, 1);
  assert.equal(secondBasis.stockSheetGroups.length, 1);

  delete legacyBasis.stockSheetGroups[0].sourceReference;
  const firstSourceReference = "stock-sheet-price:user-supplied:append-r2";
  const secondSourceReference = "stock-sheet-price:user-supplied:append-r3";
  firstBasis.stockSheetGroups[0].sourceReference = firstSourceReference;
  secondBasis.stockSheetGroups[0].sourceReference = secondSourceReference;

  const history = {
    projectId: "project-42",
    revisions: [createHistoryRevision({ pricingSnapshot: legacySnapshot })]
  };
  const originalHistoryJson = JSON.stringify(history);
  const validated = validateProjectQuoteRevisionHistory(history);
  assert.equal(validated.status, "ready", validated.diagnostics.join("; "));
  assert.ok(validated.history);
  assert.equal(validated.history.revisions.length, 1);
  const validatedHistoryJson = JSON.stringify(validated.history);

  const firstAppend = appendProjectQuoteRevision(validated.history, {
    revisionId: "quote-r2",
    createdAt: "2026-11-17T11:00:00Z",
    pricingSnapshot: firstSnapshot
  });
  assert.equal(firstAppend.status, "ready", firstAppend.diagnostics.join("; "));
  assert.ok(firstAppend.history);
  assert.equal(firstAppend.history.revisions.length, 2);
  const firstAppendJson = JSON.stringify(firstAppend.history);

  const secondAppend = appendProjectQuoteRevision(firstAppend.history, {
    revisionId: "quote-r3",
    createdAt: "2026-11-17T12:00:00Z",
    pricingSnapshot: secondSnapshot
  });
  assert.equal(secondAppend.status, "ready", secondAppend.diagnostics.join("; "));
  assert.ok(secondAppend.history);
  assert.equal(secondAppend.history.revisions.length, 3);

  const [legacyRevision, firstExplicitRevision, secondExplicitRevision] = secondAppend.history.revisions;
  assert.equal(legacyRevision.revisionId, "quote-r1");
  assert.equal(Object.hasOwn(legacyRevision, "sourceIntegrityVersion"), false);
  assert.equal(firstExplicitRevision.revisionId, "quote-r2");
  assert.equal(firstExplicitRevision.previousRevisionId, "quote-r1");
  assert.equal(firstExplicitRevision.revisionNumber, 2);
  assert.equal(firstExplicitRevision.sourceIntegrityVersion, 1);
  assert.equal(secondExplicitRevision.revisionId, "quote-r3");
  assert.equal(secondExplicitRevision.previousRevisionId, "quote-r2");
  assert.equal(secondExplicitRevision.revisionNumber, 3);
  assert.equal(secondExplicitRevision.sourceIntegrityVersion, 1);

  const legacyGroup = legacyRevision.pricingSnapshot.materialCostBasis.stockSheetGroups[0];
  const firstGroup = firstExplicitRevision.pricingSnapshot.materialCostBasis.stockSheetGroups[0];
  const secondGroup = secondExplicitRevision.pricingSnapshot.materialCostBasis.stockSheetGroups[0];
  assert.equal(legacyRevision.pricingSnapshot.materialCostBasis.schemaVersion, 1);
  assert.equal(firstExplicitRevision.pricingSnapshot.materialCostBasis.schemaVersion, 1);
  assert.equal(secondExplicitRevision.pricingSnapshot.materialCostBasis.schemaVersion, 1);
  assert.equal(Object.hasOwn(legacyGroup, "sourceReference"), false);
  assert.equal(firstGroup.sourceReference, firstSourceReference);
  assert.equal(secondGroup.sourceReference, secondSourceReference);
  const withoutSourceReference = group => {
    const copy = structuredClone(group);
    delete copy.sourceReference;
    return copy;
  };
  assert.deepEqual(withoutSourceReference(legacyGroup), withoutSourceReference(firstGroup));
  assert.deepEqual(withoutSourceReference(firstGroup), withoutSourceReference(secondGroup));

  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.equal(JSON.stringify(validated.history), validatedHistoryJson);
  assert.equal(JSON.stringify(firstAppend.history), firstAppendJson);
  assert.ok(Object.isFrozen(secondAppend.history));
  assert.ok(Object.isFrozen(secondAppend.history.revisions));
  assert.ok(Object.isFrozen(secondExplicitRevision.pricingSnapshot));

  const audit = calculateProjectQuoteRevisionSourceMapAudit(secondAppend.history);
  const integrity = calculateProjectQuoteRevisionSourceIntegrityAudit(secondAppend.history);
  assert.equal(audit.status, "ready", audit.diagnostics.join("; "));
  assert.equal(integrity.status, "ready", integrity.diagnostics.join("; "));
  assert.deepEqual(
    audit.audit.revisions.map(revision => revision.counts.stockSheetPriceSourceReferenceCount),
    [0, 1, 1]
  );
  assert.equal(audit.audit.totals.stockSheetPriceSourceReferenceCount, 2);
  assert.equal(integrity.audit.revisionCount, 3);
  assert.equal(integrity.audit.strictRevisionCount, 2);
  assert.equal(integrity.audit.legacyRevisionCount, 1);

  const assertSourceOnlyTransition = (fromRevisionId, toRevisionId, fromReference, toReference) => {
    const result = compareProjectQuoteRevisionSourceMaps(secondAppend.history, fromRevisionId, toRevisionId);
    assert.equal(result.status, "ready", result.diagnostics.join("; "));
    assert.equal(result.comparison.stockSheetManifestComparison.status, "both-unavailable");
    const provenance = result.comparison.stockSheetGroupProvenanceComparison;
    assert.deepEqual(provenance.counts, {
      fromGroupCount: 1,
      toGroupCount: 1,
      addedGroupCount: 0,
      removedGroupCount: 0,
      changedGroupCount: 1,
      unchangedGroupCount: 0
    });
    assert.equal(provenance.changes.length, 1);
    const change = provenance.changes[0];
    assert.deepEqual(change.changedFields, ["sourceReference"]);
    assert.equal(Object.hasOwn(change.from, "sourceReference"), fromReference !== undefined);
    assert.equal(Object.hasOwn(change.to, "sourceReference"), true);
    if (fromReference !== undefined) assert.equal(change.from.sourceReference, fromReference);
    assert.equal(change.to.sourceReference, toReference);
    return result;
  };

  const legacyToFirst = assertSourceOnlyTransition("quote-r1", "quote-r2", undefined, firstSourceReference);
  const firstToSecond = assertSourceOnlyTransition("quote-r2", "quote-r3", firstSourceReference, secondSourceReference);
  const legacyToSecond = assertSourceOnlyTransition("quote-r1", "quote-r3", undefined, secondSourceReference);

  const groupComparison = compareProjectQuoteRevisionStockSheetGroups(secondAppend.history, "quote-r2", "quote-r3");
  assert.equal(groupComparison.status, "ready", groupComparison.diagnostics.join("; "));
  assert.equal(groupComparison.comparison.groupCounts.changedGroupCount, 1);
  assert.deepEqual(groupComparison.comparison.groupChanges[0].changedFields, ["sourceReference"]);
  assert.equal(groupComparison.comparison.stockSheetManifestComparison.status, "both-unavailable");
  const expectedPartCount = legacyBasis.stockSheetGroups[0].sourcePartIds.length;
  assert.equal(groupComparison.comparison.stockSheetPartCounts.fromPartCount, expectedPartCount);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.toPartCount, expectedPartCount);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.unchangedPartCount, expectedPartCount);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.addedPartCount, 0);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.removedPartCount, 0);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.movedPartCount, 0);
  assert.equal(groupComparison.comparison.stockSheetCostDeltaMinor, 0);
  assert.equal(groupComparison.comparison.sheetCountDelta, 0);
  assert.equal(groupComparison.comparison.grandTotalDeltaMinor, 0);

  const monetaryComparison = compareProjectQuoteRevisions(secondAppend.history, "quote-r2", "quote-r3");
  assert.equal(monetaryComparison.status, "ready", monetaryComparison.diagnostics.join("; "));
  assert.equal(monetaryComparison.comparison.grandTotalDeltaMinor, 0);

  const exported = serializeProjectQuoteRevisionHistoryFile(secondAppend.history);
  assert.equal(exported.status, "ready", exported.diagnostics.join("; "));
  assert.ok(exported.json);
  const restored = parseProjectQuoteRevisionHistoryFile(exported.json);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.ok(restored.history);
  assert.deepEqual(restored.history, secondAppend.history);
  assert.equal(serializeProjectQuoteRevisionHistoryFile(restored.history).json, exported.json);
  assert.deepEqual(calculateProjectQuoteRevisionSourceMapAudit(restored.history).audit, audit.audit);
  assert.deepEqual(calculateProjectQuoteRevisionSourceIntegrityAudit(restored.history).audit, integrity.audit);
  assert.deepEqual(
    compareProjectQuoteRevisionSourceMaps(restored.history, "quote-r1", "quote-r2").comparison,
    legacyToFirst.comparison
  );
  assert.deepEqual(
    compareProjectQuoteRevisionSourceMaps(restored.history, "quote-r2", "quote-r3").comparison,
    firstToSecond.comparison
  );
  assert.deepEqual(
    compareProjectQuoteRevisionSourceMaps(restored.history, "quote-r1", "quote-r3").comparison,
    legacyToSecond.comparison
  );
  assert.deepEqual(
    compareProjectQuoteRevisionStockSheetGroups(restored.history, "quote-r2", "quote-r3").comparison,
    groupComparison.comparison
  );
  assert.deepEqual(
    compareProjectQuoteRevisions(restored.history, "quote-r2", "quote-r3").comparison,
    monetaryComparison.comparison
  );
});


test("DOM-194 project JSON v2 envelope appends preserve legacy → explicit → explicit stock-sheet provenance and unknown metadata", () => {
  const legacySnapshot = createDom143StockSheetAuditSnapshot();
  const firstSnapshot = structuredClone(legacySnapshot);
  const secondSnapshot = structuredClone(legacySnapshot);
  const legacyBasis = legacySnapshot.materialCostBasis;
  const firstBasis = firstSnapshot.materialCostBasis;
  const secondBasis = secondSnapshot.materialCostBasis;
  assert.ok(legacyBasis);
  assert.ok(firstBasis);
  assert.ok(secondBasis);
  assert.equal(legacyBasis.schemaVersion, 1);
  assert.equal(firstBasis.schemaVersion, 1);
  assert.equal(secondBasis.schemaVersion, 1);

  delete legacyBasis.stockSheetGroups[0].sourceReference;
  const firstSourceReference = "stock-sheet-price:user-supplied:project-file-r2";
  const secondSourceReference = "stock-sheet-price:user-supplied:project-file-r3";
  firstBasis.stockSheetGroups[0].sourceReference = firstSourceReference;
  secondBasis.stockSheetGroups[0].sourceReference = secondSourceReference;

  const legacyHistory = validateProjectQuoteRevisionHistory({
    projectId: "project-42",
    revisions: [createHistoryRevision({ pricingSnapshot: legacySnapshot })]
  });
  assert.equal(legacyHistory.status, "ready", legacyHistory.diagnostics.join("; "));
  assert.ok(legacyHistory.history);
  assert.equal(Object.hasOwn(legacyHistory.history.revisions[0], "sourceIntegrityVersion"), false);

  const futureEnvelope = JSON.parse(
    '{"schema":"future-module:v1","nested":{"labels":["özel","panel"],"revision":4},"__proto__":{"polluted":true}}'
  );
  const futureTopLevelField = JSON.parse('{"__proto__":{"future":"safe"}}');
  const sourceProject = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId: "project-42",
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [{
      id: "revision-cabinet-1",
      dimensionsMm: [800, 720, 560],
      futurePartMetadata: { source: "future-module:v1" }
    }],
    materials: [{
      id: "mdf-18",
      name: "MDF Lam 18",
      category: "panel",
      thicknessesMm: [18],
      unit: "mm"
    }],
    futureEnvelope,
    ...futureTopLevelField,
    [PROJECT_QUOTE_REVISION_HISTORY_FIELD]: legacyHistory.history
  };
  const originalProjectJson = JSON.stringify(sourceProject);

  const firstAppend = appendProjectQuoteRevisionToProjectFile(sourceProject, {
    revisionId: "quote-r2",
    createdAt: "2026-11-17T11:00:00Z",
    pricingSnapshot: firstSnapshot
  });
  assert.equal(firstAppend.status, "ready", firstAppend.diagnostics.join("; "));
  assert.ok(firstAppend.project);
  assert.equal(firstAppend.history?.revisions.length, 2);
  assert.equal(JSON.stringify(sourceProject), originalProjectJson);

  const firstExportJson = JSON.stringify(firstAppend.project);
  const firstRestoredProject = JSON.parse(firstExportJson);
  const firstRead = readProjectQuoteRevisionHistoryFromProjectFile(firstRestoredProject);
  assert.equal(firstRead.status, "ready", firstRead.diagnostics.join("; "));
  assert.deepEqual(firstRead.history, firstAppend.history);

  const firstRestoredProjectJson = JSON.stringify(firstRestoredProject);
  const secondAppend = appendProjectQuoteRevisionToProjectFile(firstRestoredProject, {
    revisionId: "quote-r3",
    createdAt: "2026-11-17T12:00:00Z",
    pricingSnapshot: secondSnapshot
  });
  assert.equal(secondAppend.status, "ready", secondAppend.diagnostics.join("; "));
  assert.ok(secondAppend.project);
  assert.equal(secondAppend.history?.revisions.length, 3);
  assert.equal(JSON.stringify(firstRestoredProject), firstRestoredProjectJson);

  const exportedProjectJson = JSON.stringify(secondAppend.project);
  const restoredProject = JSON.parse(exportedProjectJson);
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(restoredProject);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.deepEqual(restored.history, secondAppend.history);
  assert.equal(JSON.stringify(restoredProject), exportedProjectJson);

  const [legacyRevision, firstExplicitRevision, secondExplicitRevision] = restored.history.revisions;
  assert.deepEqual(
    restored.history.revisions.map(revision => revision.revisionId),
    ["quote-r1", "quote-r2", "quote-r3"]
  );
  assert.equal(firstExplicitRevision.previousRevisionId, "quote-r1");
  assert.equal(firstExplicitRevision.revisionNumber, 2);
  assert.equal(secondExplicitRevision.previousRevisionId, "quote-r2");
  assert.equal(secondExplicitRevision.revisionNumber, 3);
  assert.equal(Object.hasOwn(legacyRevision, "sourceIntegrityVersion"), false);
  assert.equal(firstExplicitRevision.sourceIntegrityVersion, 1);
  assert.equal(secondExplicitRevision.sourceIntegrityVersion, 1);

  const legacyGroup = legacyRevision.pricingSnapshot.materialCostBasis.stockSheetGroups[0];
  const firstGroup = firstExplicitRevision.pricingSnapshot.materialCostBasis.stockSheetGroups[0];
  const secondGroup = secondExplicitRevision.pricingSnapshot.materialCostBasis.stockSheetGroups[0];
  assert.equal(Object.hasOwn(legacyGroup, "sourceReference"), false);
  assert.equal(firstGroup.sourceReference, firstSourceReference);
  assert.equal(secondGroup.sourceReference, secondSourceReference);
  assert.deepEqual(legacyGroup.sourcePartIds, secondGroup.sourcePartIds);

  const audit = calculateProjectQuoteRevisionSourceMapAudit(restored.history);
  const integrity = calculateProjectQuoteRevisionSourceIntegrityAudit(restored.history);
  assert.equal(audit.status, "ready", audit.diagnostics.join("; "));
  assert.equal(integrity.status, "ready", integrity.diagnostics.join("; "));
  assert.deepEqual(
    audit.audit.revisions.map(revision => revision.counts.stockSheetPriceSourceReferenceCount),
    [0, 1, 1]
  );
  assert.equal(audit.audit.totals.stockSheetPriceSourceReferenceCount, 2);
  assert.equal(integrity.audit.revisionCount, 3);
  assert.equal(integrity.audit.strictRevisionCount, 2);
  assert.equal(integrity.audit.legacyRevisionCount, 1);

  const assertSourceOnlyTransition = (fromRevisionId, toRevisionId, fromReference, toReference) => {
    const result = compareProjectQuoteRevisionSourceMaps(restored.history, fromRevisionId, toRevisionId);
    assert.equal(result.status, "ready", result.diagnostics.join("; "));
    assert.equal(result.comparison.stockSheetManifestComparison.status, "both-unavailable");
    const provenance = result.comparison.stockSheetGroupProvenanceComparison;
    assert.deepEqual(provenance.counts, {
      fromGroupCount: 1,
      toGroupCount: 1,
      addedGroupCount: 0,
      removedGroupCount: 0,
      changedGroupCount: 1,
      unchangedGroupCount: 0
    });
    assert.equal(provenance.changes.length, 1);
    const change = provenance.changes[0];
    assert.deepEqual(change.changedFields, ["sourceReference"]);
    assert.equal(Object.hasOwn(change.from, "sourceReference"), fromReference !== undefined);
    if (fromReference !== undefined) assert.equal(change.from.sourceReference, fromReference);
    assert.equal(change.to.sourceReference, toReference);
    return result;
  };

  const legacyToFirst = assertSourceOnlyTransition("quote-r1", "quote-r2", undefined, firstSourceReference);
  const firstToSecond = assertSourceOnlyTransition("quote-r2", "quote-r3", firstSourceReference, secondSourceReference);
  const legacyToSecond = assertSourceOnlyTransition("quote-r1", "quote-r3", undefined, secondSourceReference);

  const groupComparison = compareProjectQuoteRevisionStockSheetGroups(restored.history, "quote-r2", "quote-r3");
  assert.equal(groupComparison.status, "ready", groupComparison.diagnostics.join("; "));
  assert.equal(groupComparison.comparison.groupCounts.changedGroupCount, 1);
  assert.deepEqual(groupComparison.comparison.groupChanges[0].changedFields, ["sourceReference"]);
  assert.equal(groupComparison.comparison.stockSheetManifestComparison.status, "both-unavailable");
  const expectedPartCount = legacyBasis.stockSheetGroups[0].sourcePartIds.length;
  assert.equal(groupComparison.comparison.stockSheetPartCounts.fromPartCount, expectedPartCount);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.toPartCount, expectedPartCount);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.unchangedPartCount, expectedPartCount);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.addedPartCount, 0);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.removedPartCount, 0);
  assert.equal(groupComparison.comparison.stockSheetPartCounts.movedPartCount, 0);
  assert.equal(groupComparison.comparison.stockSheetCostDeltaMinor, 0);
  assert.equal(groupComparison.comparison.sheetCountDelta, 0);
  assert.equal(groupComparison.comparison.grandTotalDeltaMinor, 0);

  const monetaryComparison = compareProjectQuoteRevisions(restored.history, "quote-r2", "quote-r3");
  assert.equal(monetaryComparison.status, "ready", monetaryComparison.diagnostics.join("; "));
  assert.equal(monetaryComparison.comparison.grandTotalDeltaMinor, 0);
  assert.deepEqual(calculateProjectQuoteRevisionSourceMapAudit(secondAppend.history).audit, audit.audit);
  assert.deepEqual(calculateProjectQuoteRevisionSourceIntegrityAudit(secondAppend.history).audit, integrity.audit);
  assert.deepEqual(
    compareProjectQuoteRevisionSourceMaps(secondAppend.history, "quote-r1", "quote-r2").comparison,
    legacyToFirst.comparison
  );
  assert.deepEqual(
    compareProjectQuoteRevisionSourceMaps(secondAppend.history, "quote-r2", "quote-r3").comparison,
    firstToSecond.comparison
  );
  assert.deepEqual(
    compareProjectQuoteRevisionSourceMaps(secondAppend.history, "quote-r1", "quote-r3").comparison,
    legacyToSecond.comparison
  );

  assert.deepEqual(restoredProject.futureEnvelope, futureEnvelope);
  assert.equal(Object.hasOwn(restoredProject, "__proto__"), true);
  assert.deepEqual(restoredProject.__proto__, { future: "safe" });
  assert.strictEqual(Object.getPrototypeOf(restoredProject), Object.prototype);
  assert.equal(Object.hasOwn(restoredProject.futureEnvelope, "__proto__"), true);
  assert.deepEqual(restoredProject.futureEnvelope.__proto__, { polluted: true });
  assert.strictEqual(Object.getPrototypeOf(restoredProject.futureEnvelope), Object.prototype);
  assert.deepEqual(restoredProject.furniture, sourceProject.furniture);
  assert.deepEqual(restoredProject.materials, sourceProject.materials);
  assert.equal(({}).polluted, undefined);
});


test("strict quote revisions require catalog identity and unit provenance for directional edge-band lines while legacy records remain readable", () => {
  const snapshot = createSnapshotWithQuoteLines([createEdgeQuoteLine({
    id: "edge-direction-missing-catalog",
    edge: "üst",
    edgeDirection: "top",
    description: "Kenar bandı",
    quantity: 0.42,
    unit: "m",
    unitPriceMinor: 25,
    sourceReference: "edge-band-catalog:v1",
    sourceId: "edge-direction-missing-catalog-source",
    sourcePartIds: ["part-direction"]
  })]);
  const source = snapshot.quoteSummary.lineSources.find(
    (item) => item.sourceId === "edge-direction-missing-catalog-source"
  );
  assert.ok(source);
  delete source.resourceType;
  delete source.resourceId;
  delete source.unit;
  delete source.edgeDirection;

  const strict = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: snapshot }));
  assert.equal(strict.status, "blocked");
  assert.equal(strict.revision, null);
  assert.match(strict.diagnostics.join(" "), /Yönlü kenar bandı satırı katalog kimliği ve birim metadata'sı içermelidir/);

  const legacyInput = createFirstRevision({ pricingSnapshot: snapshot });
  delete legacyInput.sourceIntegrityVersion;
  const legacy = createProjectQuoteRevision(legacyInput);
  assert.equal(legacy.status, "ready");
});


test("DOM-249 strict directional edge-band Part IDs must belong to the same quote snapshot; legacy records remain readable", () => {
  const validFixture = createDirectionalEdgeBandSnapshot();
  const valid = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: validFixture.snapshot }));
  assert.equal(valid.status, "ready", valid.diagnostics.join("; "));
  assert.ok(valid.revision);

  const foreignFixture = createDirectionalEdgeBandSnapshot(["foreign-project-part"]);
  const blocked = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: foreignFixture.snapshot }));
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.revision, null);
  assert.match(blocked.diagnostics.join(" "), /aynı teklif snapshot'ındaki panel Part kapsamına ait olmalıdır/);

  const legacyInput = createFirstRevision({ pricingSnapshot: foreignFixture.snapshot });
  delete legacyInput.sourceIntegrityVersion;
  const legacy = createProjectQuoteRevision(legacyInput);
  assert.equal(legacy.status, "ready", legacy.diagnostics.join("; "));
});

test("DOM-249 strict directional edge-band Part ownership uses stock-sheet group Parts when panel lines are priced by sheet", () => {
  const stockSnapshot = createDom143StockSheetAuditSnapshot();
  const stockPartIds = stockSnapshot.materialCostBasis.stockSheetGroups.flatMap(group => group.sourcePartIds);
  assert.ok(stockPartIds.length > 0);
  const validSnapshot = appendQuoteLinesToSnapshot(stockSnapshot, [createEdgeQuoteLine({
    id: "dom-249-stock-edge",
    edge: "üst",
    quantity: 0.42,
    unit: "m",
    unitPriceMinor: 25,
    sourceReference: "edge-band-price:stock",
    sourceId: "dom-249-stock-edge-source",
    sourcePartIds: [stockPartIds[0]],
    edgeDirection: "top"
  })]);
  const valid = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: validSnapshot }));
  assert.equal(valid.status, "ready", valid.diagnostics.join("; "));

  const foreignSnapshot = structuredClone(validSnapshot);
  const foreignSource = foreignSnapshot.quoteSummary.lineSources.find(
    item => item.sourceId === "dom-249-stock-edge-source"
  );
  assert.ok(foreignSource);
  foreignSource.sourcePartIds = ["foreign-stock-part"];
  const blocked = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: foreignSnapshot }));
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.revision, null);
  assert.match(blocked.diagnostics.join(" "), /aynı teklif snapshot'ındaki panel Part kapsamına ait olmalıdır/);
});

test("DOM-249 strict directional edge-band source rejects wrong resource type, missing catalog ID, unit and direction mismatches", () => {
  const cases = [
    {
      name: "wrong resource type",
      mutate: source => { source.resourceType = "material"; },
      diagnostic: /Yönlü kenar bandı satırı katalog kimliği ve birim metadata'sı içermelidir/
    },
    {
      name: "missing catalog ID",
      mutate: source => { delete source.resourceId; },
      diagnostic: /Teklif kaynak malzeme kimliği/
    },
    {
      name: "unit mismatch",
      mutate: source => { source.unit = "mm"; },
      diagnostic: /maliyet satırı birimiyle uyuşmuyor/
    },
    {
      name: "direction mismatch",
      mutate: source => { source.edgeDirection = "left"; },
      diagnostic: /kaynak kimliği, birim veya yön alanları tutarsız/
    }
  ];

  for (const scenario of cases) {
    const fixture = createDirectionalEdgeBandSnapshot();
    scenario.mutate(fixture.source);
    const result = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: fixture.snapshot }));
    assert.equal(result.status, "blocked", scenario.name);
    assert.equal(result.revision, null, scenario.name);
    assert.match(result.diagnostics.join(" "), scenario.diagnostic, scenario.name);
  }
});


function createDom250MaterialQuoteLine({ id, sourceId, resourceId, sourcePartIds }) {
  return {
    line: { id, category: "material", description: "DOM-250 ikinci panel malzeme grubu",
      quantity: 0.25, unit: "m2", unitPriceMinor: 1250, currencyCode: "TRY",
      sourceReference: "dom-250:user-supplied-price" },
    source: { costLineId: id, sourceType: "production-consumption", sourceId,
      sourcePartIds, resourceType: "material", resourceId, unit: "m2" }
  };
}

function createDom250SplitMaterialSnapshot({ overlapPart = false, duplicateSourceId = false } = {}) {
  const snapshot = createSnapshot();
  const panelSource = snapshot.quoteSummary.lineSources.find(
    source => source.sourceType === "production-consumption" && source.resourceType === "material"
  );
  assert.ok(panelSource);
  const partIds = [...panelSource.sourcePartIds];
  assert.ok(partIds.length >= 2);
  panelSource.sourcePartIds = overlapPart ? partIds : [partIds[0]];
  const secondaryPartIds = overlapPart ? [partIds[0]] : partIds.slice(1);
  const secondary = createDom250MaterialQuoteLine({
    id: "dom-250-secondary-material-line",
    sourceId: duplicateSourceId ? panelSource.sourceId : "dom-250-secondary-material-source",
    resourceId: "mdf-birch-18",
    sourcePartIds: secondaryPartIds
  });
  appendQuoteLinesToSnapshot(snapshot, [secondary]);
  return { snapshot, panelSource, secondary };
}

test("DOM-250 strict net-consumption quote revisions reject one panel Part assigned to multiple material catalog groups", () => {
  const validFixture = createDom250SplitMaterialSnapshot();
  const validInput = createFirstRevision({ pricingSnapshot: validFixture.snapshot });
  const validInputJson = JSON.stringify(validInput);
  const valid = createProjectQuoteRevision(validInput);
  assert.equal(valid.status, "ready", valid.diagnostics.join("; "));
  assert.ok(valid.revision);
  assert.equal(JSON.stringify(validInput), validInputJson);
  const pricedLine = valid.revision.pricingSnapshot.quoteSummary.costSummary.lines.find(
    line => line.id === "dom-250-secondary-material-line"
  );
  assert.ok(pricedLine);
  assert.equal(pricedLine.quantity, 0.25);
  assert.equal(pricedLine.unit, "m2");
  assert.equal(pricedLine.unitPriceMinor, 1250);
  assert.equal(pricedLine.lineTotalMinor, calculateProjectCostLineTotalMinor(0.25, 1250));
  assert.equal(pricedLine.currencyCode, "TRY");

  const overlapFixture = createDom250SplitMaterialSnapshot({ overlapPart: true });
  const overlapJson = JSON.stringify(overlapFixture.snapshot);
  const blocked = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: overlapFixture.snapshot }));
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.revision, null);
  assert.match(blocked.diagnostics.join(" "), /farklı malzeme katalog grupları arasında/);
  assert.equal(JSON.stringify(overlapFixture.snapshot), overlapJson);
  const legacyInput = createFirstRevision({ pricingSnapshot: overlapFixture.snapshot });
  delete legacyInput.sourceIntegrityVersion;
  const legacy = createProjectQuoteRevision(legacyInput);
  assert.equal(legacy.status, "ready", legacy.diagnostics.join("; "));
});

test("DOM-250 strict quote sourceId collisions remain blocked when catalog resource IDs differ", () => {
  const fixture = createDom250SplitMaterialSnapshot({ duplicateSourceId: true });
  const original = JSON.stringify(fixture.snapshot);
  const strict = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: fixture.snapshot }));
  assert.equal(strict.status, "blocked");
  assert.equal(strict.revision, null);
  assert.match(strict.diagnostics.join(" "), /kaynak satırı eşlemesi yinelenemez/);
  assert.equal(JSON.stringify(fixture.snapshot), original);
  const legacyInput = createFirstRevision({ pricingSnapshot: fixture.snapshot });
  delete legacyInput.sourceIntegrityVersion;
  const legacy = createProjectQuoteRevision(legacyInput);
  assert.equal(legacy.status, "ready", legacy.diagnostics.join("; "));
});


test("DOM-251 source-map comparison exposes exact source/catalog/Part changes without altering commercial values", () => {
  const fromSnapshot = createSnapshot();
  const toSnapshot = createSnapshot();
  const fromSource = fromSnapshot.quoteSummary.lineSources.find(
    source => source.sourceType === "production-consumption" && source.resourceType === "material"
  );
  const toSource = toSnapshot.quoteSummary.lineSources.find(
    source => source.sourceType === "production-consumption" && source.resourceType === "material"
  );
  assert.ok(fromSource);
  assert.ok(toSource);
  assert.ok(fromSource.sourcePartIds?.length);

  const fromLine = fromSnapshot.quoteSummary.costSummary?.lines.find(line => line.id === fromSource.costLineId);
  const toLine = toSnapshot.quoteSummary.costSummary?.lines.find(line => line.id === toSource.costLineId);
  assert.ok(fromLine);
  assert.ok(toLine);

  toSource.sourceId = "dom-251-panel-material-source-v2";
  toSource.resourceId = "mdf-18-revision-2";
  toSource.sourcePartIds = ["dom-251-panel-part-a", "dom-251-panel-part-b"];

  const history = createHistoryWithSnapshots(fromSnapshot, toSnapshot);
  const originalHistoryJson = JSON.stringify(history);
  const validation = validateProjectQuoteRevisionHistory(history);
  assert.equal(validation.status, "ready", validation.diagnostics.join("; "));

  const sourceMap = compareProjectQuoteRevisionSourceMaps(history, "quote-r1", "quote-r2");
  assert.equal(sourceMap.status, "ready", sourceMap.diagnostics.join("; "));
  assert.ok(sourceMap.comparison);
  assert.deepEqual(sourceMap.comparison.counts, {
    addedLineCount: 0,
    removedLineCount: 0,
    changedLineCount: 1,
    unchangedLineCount: sourceMap.comparison.fromLineCount - 1
  });
  assert.equal(sourceMap.comparison.changes.length, 1);
  const provenanceChange = sourceMap.comparison.changes[0];
  assert.equal(provenanceChange.type, "changed");
  assert.equal(provenanceChange.costLineId, fromSource.costLineId);
  assert.deepEqual(provenanceChange.changedFields, ["sourceId", "sourcePartIds", "resourceId"]);
  assert.equal(provenanceChange.from?.sourceId, fromSource.sourceId);
  assert.equal(provenanceChange.to?.sourceId, toSource.sourceId);
  assert.equal(provenanceChange.from?.resourceId, fromSource.resourceId);
  assert.equal(provenanceChange.to?.resourceId, toSource.resourceId);
  assert.deepEqual(provenanceChange.from?.sourcePartIds, fromSource.sourcePartIds);
  assert.deepEqual(provenanceChange.to?.sourcePartIds, toSource.sourcePartIds);
  assert.ok(Object.isFrozen(provenanceChange.changedFields));

  const commercialValues = (snapshot, costLineId) => {
    const line = snapshot.quoteSummary.costSummary?.lines.find(item => item.id === costLineId);
    assert.ok(line);
    return {
      quantity: line.quantity,
      unit: line.unit,
      unitPriceMinor: line.unitPriceMinor,
      lineTotalMinor: line.lineTotalMinor,
      currencyCode: line.currencyCode
    };
  };
  assert.deepEqual(commercialValues(fromSnapshot, fromSource.costLineId), commercialValues(toSnapshot, toSource.costLineId));
  assert.equal(fromSnapshot.quoteSummary.currencyCode, "TRY");
  assert.equal(toSnapshot.quoteSummary.currencyCode, "TRY");

  const monetary = compareProjectQuoteRevisions(history, "quote-r1", "quote-r2");
  assert.equal(monetary.status, "ready", monetary.diagnostics.join("; "));
  assert.ok(monetary.comparison);
  assert.equal(monetary.comparison.grandTotalDeltaMinor, 0);
  assert.deepEqual(monetary.comparison.categoryDeltasMinor, {
    material: 0,
    hardware: 0,
    labor: 0,
    operation: 0,
    waste: 0,
    profit: 0
  });
  const materialLineChanges = monetary.comparison.lineChanges.filter(change =>
    (change.from?.sourceType === "production-consumption" && change.from?.resourceType === "material") ||
    (change.to?.sourceType === "production-consumption" && change.to?.resourceType === "material")
  );
  assert.equal(materialLineChanges.length, 2);
  assert.equal(materialLineChanges.filter(change => change.type === "removed").length, 1);
  assert.equal(materialLineChanges.filter(change => change.type === "added").length, 1);

  assert.equal(JSON.stringify(history), originalHistoryJson);
  assert.ok(Object.isFrozen(sourceMap.comparison));
});

test("DOM-252: field-level provenance diffs survive standalone history JSON and project v2 import, restore and append", () => {
  const fromSnapshot = createSnapshot();
  const toSnapshot = createSnapshot();
  const fromSource = fromSnapshot.quoteSummary.lineSources.find(
    source => source.sourceType === "production-consumption" && source.resourceType === "material"
  );
  const toSource = toSnapshot.quoteSummary.lineSources.find(
    source => source.sourceType === "production-consumption" && source.resourceType === "material"
  );
  assert.ok(fromSource);
  assert.ok(toSource);
  assert.ok(fromSource.sourcePartIds?.length);

  toSource.sourceId = "dom-252-panel-material-source-v2";
  toSource.resourceId = "mdf-18-revision-2";
  toSource.sourcePartIds = ["dom-252-panel-part-a", "dom-252-panel-part-b"];

  const history = createHistoryWithSnapshots(fromSnapshot, toSnapshot);
  const expectedChangedFields = ["sourceId", "sourcePartIds", "resourceId"];
  const readChangedFields = (historyValue, fromRevisionId, toRevisionId) => {
    const result = compareProjectQuoteRevisionSourceMaps(historyValue, fromRevisionId, toRevisionId);
    assert.equal(result.status, "ready", result.diagnostics.join("; "));
    assert.ok(result.comparison);
    assert.equal(result.comparison.changes.length, 1);
    assert.deepEqual(result.comparison.changes[0].changedFields, expectedChangedFields);
    return result.comparison;
  };

  const originalComparison = readChangedFields(history, "quote-r1", "quote-r2");
  const standalone = serializeProjectQuoteRevisionHistoryFile(history);
  assert.equal(standalone.status, "ready", standalone.diagnostics.join("; "));
  assert.ok(standalone.json);
  const standaloneEnvelope = JSON.parse(standalone.json);
  assert.equal(standaloneEnvelope.schemaVersion, 1);
  assert.equal(standaloneEnvelope.history.schemaVersion, 1);

  const parsedStandalone = parseProjectQuoteRevisionHistoryFile(standalone.json);
  assert.equal(parsedStandalone.status, "ready", parsedStandalone.diagnostics.join("; "));
  assert.ok(parsedStandalone.history);
  assert.deepEqual(
    readChangedFields(parsedStandalone.history, "quote-r1", "quote-r2"),
    originalComparison
  );

  const emptyProjectV2 = {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId: "project-42",
    room: { widthMm: 4000, heightMm: 2600, depthMm: 3000, unit: "mm" },
    furniture: [],
    materials: []
  };
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(emptyProjectV2, standalone.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);
  assert.equal(emptyProjectV2.quoteRevisionHistory, undefined);

  const restoredProject = JSON.parse(JSON.stringify(imported.project));
  const restoredRead = readProjectQuoteRevisionHistoryFromProjectFile(restoredProject);
  assert.equal(restoredRead.status, "ready", restoredRead.diagnostics.join("; "));
  assert.ok(restoredRead.history);
  assert.equal(restoredProject.formatVersion, 2);
  assert.deepEqual(
    readChangedFields(restoredRead.history, "quote-r1", "quote-r2"),
    originalComparison
  );

  const thirdSnapshot = structuredClone(toSnapshot);
  const thirdSource = thirdSnapshot.quoteSummary.lineSources.find(
    source => source.sourceType === "production-consumption" && source.resourceType === "material"
  );
  assert.ok(thirdSource);
  thirdSource.sourceId = "dom-252-panel-material-source-v3";
  thirdSource.resourceId = "mdf-18-revision-3";
  thirdSource.sourcePartIds = ["dom-252-panel-part-c", "dom-252-panel-part-d"];

  const restoredProjectBeforeAppend = JSON.stringify(restoredProject);
  const appended = appendProjectQuoteRevisionToProjectFile(restoredProject, {
    revisionId: "quote-r3",
    createdAt: "2026-11-17T12:00:00Z",
    pricingSnapshot: thirdSnapshot
  });
  assert.equal(appended.status, "ready", appended.diagnostics.join("; "));
  assert.ok(appended.project);
  assert.equal(JSON.stringify(restoredProject), restoredProjectBeforeAppend);

  const reopenedProject = JSON.parse(JSON.stringify(appended.project));
  const reopenedRead = readProjectQuoteRevisionHistoryFromProjectFile(reopenedProject);
  assert.equal(reopenedRead.status, "ready", reopenedRead.diagnostics.join("; "));
  assert.ok(reopenedRead.history);
  assert.equal(reopenedProject.formatVersion, 2);
  assert.deepEqual(
    reopenedRead.history.revisions.map(revision => revision.revisionId),
    ["quote-r1", "quote-r2", "quote-r3"]
  );
  assert.deepEqual(
    readChangedFields(reopenedRead.history, "quote-r2", "quote-r3").changes[0].changedFields,
    expectedChangedFields
  );

  const monetary = compareProjectQuoteRevisions(reopenedRead.history, "quote-r2", "quote-r3");
  assert.equal(monetary.status, "ready", monetary.diagnostics.join("; "));
  assert.equal(monetary.comparison?.grandTotalDeltaMinor, 0);
});



test("DOM-253: all quote provenance fields use stable ordering across strict and mixed legacy revisions", () => {
  const createFixture = () => {
    const snapshot = createDom131AuditSnapshot();
    const rollSnapshot = createRollSnapshot();
    const rollSource = rollSnapshot.quoteSummary.lineSources.find(source => source.unit === "rulo");
    const rollLine = rollSnapshot.quoteSummary.costSummary?.lines.find(line => line.id === rollSource?.costLineId);
    assert.ok(rollSource?.sourcePartIds);
    assert.ok(rollSource.furnitureIds);
    assert.ok(rollLine);

    const costSummary = snapshot.quoteSummary.costSummary;
    assert.ok(costSummary);
    snapshot.quoteSummary.lineSources.push({
      ...rollSource,
      sourcePartIds: [...rollSource.sourcePartIds],
      furnitureIds: [...rollSource.furnitureIds]
    });
    costSummary.lines.push({ ...rollLine });
    costSummary.categoryTotalsMinor.material += rollLine.lineTotalMinor;
    costSummary.grandTotalMinor += rollLine.lineTotalMinor;
    costSummary.lineCount = costSummary.lines.length;
    snapshot.quoteSummary.requiredLineCount += 1;
    snapshot.quoteSummary.pricedLineCount += 1;

    const panelSource = snapshot.quoteSummary.lineSources.find(source => source.resourceType === "material");
    assert.ok(panelSource?.sourcePartIds?.length);
    appendQuoteLinesToSnapshot(snapshot, [createEdgeQuoteLine({
      id: "dom-253-edge",
      edge: "üst",
      quantity: 1,
      unit: "m",
      unitPriceMinor: 1000,
      sourceReference: "edge-price:v1",
      sourceId: "dom-253-edge-source-v1",
      sourcePartIds: [panelSource.sourcePartIds[0]],
      edgeDirection: "top"
    })]);
    return snapshot;
  };

  const fromSnapshot = createFixture();
  const toSnapshot = createFixture();

  const fromMaterialSource = fromSnapshot.quoteSummary.lineSources.find(source => source.resourceType === "material");
  const toMaterialSource = toSnapshot.quoteSummary.lineSources.find(source => source.resourceType === "material");
  assert.ok(fromMaterialSource?.sourcePartIds?.length);
  assert.ok(toMaterialSource?.sourcePartIds?.length);
  const toMaterialLine = toSnapshot.quoteSummary.costSummary?.lines.find(line => line.id === toMaterialSource.costLineId);
  assert.ok(toMaterialLine);
  toMaterialSource.sourceId = "dom-253-material-source-v2";
  toMaterialSource.resourceId = "mdf-18-revision-2";
  toMaterialSource.sourcePartIds = ["dom-253-panel-part-a", "dom-253-panel-part-b"];
  toMaterialLine.sourceReference = "material-price:v2";

  const toLaborSource = toSnapshot.quoteSummary.lineSources.find(source => source.sourceType === "labor-operation");
  assert.ok(toLaborSource);
  toLaborSource.sourceId = "dom-253-labor-source-v2";
  toLaborSource.tariffId = "labor-hourly-v2";

  const toEdgeSource = toSnapshot.quoteSummary.lineSources.find(source => source.costLineId === "dom-253-edge");
  const toEdgeLine = toSnapshot.quoteSummary.costSummary?.lines.find(line => line.id === "dom-253-edge");
  assert.ok(toEdgeSource);
  assert.ok(toEdgeLine);
  toEdgeSource.sourceId = "dom-253-edge-source-v2";
  toEdgeSource.sourcePartIds = [toMaterialSource.sourcePartIds[0]];
  toEdgeSource.resourceId = "pvc-directional-v2";
  toEdgeSource.unit = "mm";
  toEdgeSource.edgeDirection = "bottom";
  toEdgeLine.sourceReference = "edge-price:v2";
  toEdgeLine.edgeDirection = "bottom";
  toEdgeLine.unit = "mm";
  toEdgeLine.quantity = 1000;
  toEdgeLine.unitPriceMinor = 1;
  toEdgeLine.lineTotalMinor = calculateProjectCostLineTotalMinor(1000, 1);
  assert.equal(toEdgeLine.lineTotalMinor, 1000);

  const toRollSource = toSnapshot.quoteSummary.lineSources.find(source => source.unit === "rulo");
  assert.ok(toRollSource?.sourcePartIds);
  const toRollLine = toSnapshot.quoteSummary.costSummary?.lines.find(line => line.id === toRollSource.costLineId);
  assert.ok(toRollLine);
  toRollSource.sourceId = "dom-253-roll-source-v2";
  toRollSource.resourceId = "pvc-roll-v2";
  toRollSource.sourcePartIds = ["dom-253-roll-part-a", "dom-253-roll-part-b"];
  toRollSource.rollCount = 3;
  toRollSource.rollLengthMm = 90000;
  toRollSource.purchasedLengthMm = 270000;
  toRollSource.furnitureIds = ["cabinet-b"];
  toRollSource.planSourceReference = "roll-spec:v2";
  toRollSource.priceSourceReference = "roll-prices:v2";
  toRollLine.sourceReference = "roll-prices:v2";
  toRollLine.quantity = 3;
  toRollLine.unitPriceMinor = 10000;
  toRollLine.lineTotalMinor = calculateProjectCostLineTotalMinor(3, 10000);
  assert.equal(toRollLine.lineTotalMinor, 30000);

  const toHardwareSource = toSnapshot.quoteSummary.lineSources.find(source => source.hardwareId !== undefined);
  assert.ok(toHardwareSource);
  const toHardwareLine = toSnapshot.quoteSummary.costSummary?.lines.find(line => line.id === toHardwareSource.costLineId);
  assert.ok(toHardwareLine);
  toHardwareSource.sourceId = "dom-253-hardware-source-v2";
  toHardwareSource.sourcePartIds = ["dom-253-hardware-part-a", "dom-253-hardware-part-b"];
  toHardwareSource.hardwareId = "hinge-110-revision-2";
  toHardwareSource.hardwareUnit = "set";
  toHardwareSource.hardwareFurnitureIds = ["revision-cabinet-2"];
  toHardwareSource.hardwareSourceReferences = ["bom-source-c", "bom-source-d"];
  toHardwareLine.sourceReference = "price-list:hinge-110:v2";
  toHardwareLine.unit = "set";
  toHardwareLine.lineTotalMinor = calculateProjectCostLineTotalMinor(toHardwareLine.quantity, toHardwareLine.unitPriceMinor);
  assert.equal(toHardwareLine.lineTotalMinor, 1000);

  const toProfitSource = toSnapshot.quoteSummary.lineSources.find(source => source.sourceType === "quote-adjustment");
  assert.ok(toProfitSource);
  const toProfitLine = toSnapshot.quoteSummary.costSummary?.lines.find(line => line.id === toProfitSource.costLineId);
  assert.ok(toProfitLine);
  toProfitLine.sourceReference = "quote-adjustment:profit-v2";

  const firstStrict = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: fromSnapshot }));
  assert.equal(firstStrict.status, "ready", firstStrict.diagnostics.join("; "));
  assert.ok(firstStrict.revision);
  const secondStrict = createProjectQuoteRevision(createFirstRevision({
    revisionId: "quote-r2",
    revisionNumber: 2,
    createdAt: "2026-11-17T11:00:00Z",
    previousRevision: {
      projectId: "project-42",
      revisionId: "quote-r1",
      revisionNumber: 1,
      createdAt: "2026-11-17T10:00:00Z"
    },
    pricingSnapshot: toSnapshot
  }));
  assert.equal(secondStrict.status, "ready", secondStrict.diagnostics.join("; "));
  assert.ok(secondStrict.revision);

  const strictHistory = {
    projectId: "project-42",
    revisions: [firstStrict.revision, secondStrict.revision]
  };
  const originalStrictHistory = JSON.stringify(strictHistory);
  const strictComparison = compareProjectQuoteRevisionSourceMaps(strictHistory, "quote-r1", "quote-r2");
  assert.equal(strictComparison.status, "ready", strictComparison.diagnostics.join("; "));
  assert.ok(strictComparison.comparison);

  const expectedFields = new Map([
    [toMaterialSource.costLineId, ["sourceId", "sourceReference", "sourcePartIds", "resourceId"]],
    [toLaborSource.costLineId, ["sourceId", "tariffId"]],
    ["dom-253-edge", ["sourceId", "sourceReference", "sourcePartIds", "resourceId", "resourceUnit", "edgeDirection"]],
    [toRollSource.costLineId, ["sourceId", "sourceReference", "sourcePartIds", "resourceId", "rollCount", "rollLengthMm", "purchasedLengthMm", "furnitureIds", "planSourceReference", "priceSourceReference"]],
    [toHardwareSource.costLineId, ["sourceId", "sourceReference", "sourcePartIds", "hardwareId", "hardwareUnit", "hardwareFurnitureIds", "hardwareSourceReferences"]],
    [toProfitSource.costLineId, ["sourceReference"]]
  ]);
  assert.deepEqual(
    strictComparison.comparison.changes.map(change => change.costLineId),
    [...expectedFields.keys()].sort()
  );
  assert.equal(strictComparison.comparison.counts.addedLineCount, 0);
  assert.equal(strictComparison.comparison.counts.removedLineCount, 0);
  assert.equal(strictComparison.comparison.counts.changedLineCount, expectedFields.size);
  assert.equal(
    strictComparison.comparison.counts.unchangedLineCount,
    strictComparison.comparison.fromLineCount - expectedFields.size
  );
  for (const change of strictComparison.comparison.changes) {
    assert.deepEqual(change.changedFields, expectedFields.get(change.costLineId));
    assert.ok(Object.isFrozen(change.changedFields));
  }

  const monetary = compareProjectQuoteRevisions(strictHistory, "quote-r1", "quote-r2");
  assert.equal(monetary.status, "ready", monetary.diagnostics.join("; "));
  assert.ok(monetary.comparison);
  assert.equal(monetary.comparison.grandTotalDeltaMinor, 0);
  assert.deepEqual(monetary.comparison.categoryDeltasMinor, {
    material: 0, hardware: 0, labor: 0, operation: 0, waste: 0, profit: 0
  });
  assert.equal(JSON.stringify(strictHistory), originalStrictHistory);

  const legacyTargetSnapshot = structuredClone(fromSnapshot);
  legacyTargetSnapshot.schemaVersion = 1;
  delete legacyTargetSnapshot.materialCostBasis;
  const legacyTargetMaterial = legacyTargetSnapshot.quoteSummary.lineSources.find(source => source.resourceType === "material");
  const legacyTargetMaterialLine = legacyTargetSnapshot.quoteSummary.costSummary?.lines.find(line => line.id === legacyTargetMaterial?.costLineId);
  const legacyTargetLabor = legacyTargetSnapshot.quoteSummary.lineSources.find(source => source.sourceType === "labor-operation");
  assert.ok(legacyTargetMaterial);
  assert.ok(legacyTargetMaterialLine);
  assert.ok(legacyTargetLabor);
  legacyTargetMaterial.sourceId = "dom-253-legacy-material-source";
  legacyTargetMaterial.resourceType = "edge-banding";
  legacyTargetMaterial.resourceId = "pvc-legacy-v2";
  legacyTargetMaterial.unit = "m";
  legacyTargetMaterialLine.unit = "m";
  legacyTargetLabor.sourceType = "production-consumption";
  legacyTargetLabor.sourceId = "dom-253-legacy-labor-source";
  delete legacyTargetLabor.tariffId;
  const legacySecond = createHistoryRevision({
    revisionId: "quote-r2",
    revisionNumber: 2,
    createdAt: "2026-11-17T11:00:00Z",
    previousRevisionId: "quote-r1",
    pricingSnapshot: legacyTargetSnapshot
  });
  const strictToLegacyHistory = {
    projectId: "project-42",
    revisions: [firstStrict.revision, legacySecond]
  };
  const strictToLegacy = compareProjectQuoteRevisionSourceMaps(strictToLegacyHistory, "quote-r1", "quote-r2");
  assert.equal(strictToLegacy.status, "ready", strictToLegacy.diagnostics.join("; "));
  assert.ok(strictToLegacy.comparison);
  assert.equal(strictToLegacy.comparison.fromSourceIntegrityVersion, 1);
  assert.equal(strictToLegacy.comparison.toSourceIntegrityVersion, null);
  const legacyResourceChange = strictToLegacy.comparison.changes.find(change =>
    change.costLineId === legacyTargetMaterial.costLineId
  );
  assert.ok(legacyResourceChange);
  assert.deepEqual(legacyResourceChange.changedFields, [
    "sourceId", "resourceType", "resourceId", "resourceUnit"
  ]);
  const legacyTypeChange = strictToLegacy.comparison.changes.find(change =>
    change.costLineId === legacyTargetLabor.costLineId
  );
  assert.ok(legacyTypeChange);
  assert.deepEqual(legacyTypeChange.changedFields, ["sourceType", "sourceId", "tariffId"]);

  const supportedFields = [
    "sourceType", "sourceId", "sourceReference", "tariffId", "sourcePartIds", "resourceType",
    "resourceId", "resourceUnit", "edgeDirection", "rollCount", "rollLengthMm", "purchasedLengthMm",
    "furnitureIds", "planSourceReference", "priceSourceReference", "hardwareId", "hardwareUnit",
    "hardwareFurnitureIds", "hardwareSourceReferences"
  ];
  const coveredFieldNames = new Set([
    ...[...expectedFields.values()].flat(),
    ...legacyResourceChange.changedFields,
    ...legacyTypeChange.changedFields
  ]);
  assert.deepEqual(
    supportedFields.filter(field => coveredFieldNames.has(field)),
    supportedFields
  );

  const legacyFirst = createHistoryRevision({ pricingSnapshot: fromSnapshot });
  const legacyToStrictHistory = {
    projectId: "project-42",
    revisions: [legacyFirst, secondStrict.revision]
  };
  const legacyToStrict = compareProjectQuoteRevisionSourceMaps(legacyToStrictHistory, "quote-r1", "quote-r2");
  assert.equal(legacyToStrict.status, "ready", legacyToStrict.diagnostics.join("; "));
  assert.ok(legacyToStrict.comparison);
  assert.equal(legacyToStrict.comparison.fromSourceIntegrityVersion, null);
  assert.equal(legacyToStrict.comparison.toSourceIntegrityVersion, 1);
  const mixedMaterialChange = legacyToStrict.comparison.changes.find(change =>
    change.costLineId === toMaterialSource.costLineId
  );
  assert.ok(mixedMaterialChange);
  assert.deepEqual(mixedMaterialChange.changedFields, expectedFields.get(toMaterialSource.costLineId));
});


test("DOM-254: provenance-only comparison has an isolated versioned JSON round-trip", () => {
  const fromSnapshot = createSnapshot();
  const toSnapshot = createSnapshot();
  const fromSource = fromSnapshot.quoteSummary.lineSources.find(source => source.sourceType === "production-consumption" && source.resourceType === "material");
  const toSource = toSnapshot.quoteSummary.lineSources.find(source => source.sourceType === "production-consumption" && source.resourceType === "material");
  assert.ok(fromSource);
  assert.ok(toSource);
  toSource.sourceId = "dom-254-source-v2";
  toSource.resourceId = "mdf-18-dom-254";
  toSource.sourcePartIds = ["dom-254-part-a", "dom-254-part-b"];
  const history = createHistoryWithSnapshots(fromSnapshot, toSnapshot);
  const comparison = compareProjectQuoteRevisionSourceMaps(history, "quote-r1", "quote-r2");
  assert.equal(comparison.status, "ready", comparison.diagnostics.join("; "));
  assert.ok(comparison.comparison);
  const before = JSON.stringify(comparison);
  const serialized = serializeProjectQuoteRevisionSourceMapComparisonFile(comparison);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.json);
  const envelope = JSON.parse(serialized.json);
  assert.equal(envelope.fileType, PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_TYPE);
  assert.equal(envelope.schemaVersion, 1);
  assert.deepEqual(envelope.comparison.changes[0].changedFields, ["sourceId", "sourcePartIds", "resourceId"]);
  assert.equal(Object.hasOwn(envelope.comparison, "currencyCode"), false);
  assert.equal(Object.hasOwn(envelope.comparison, "grandTotalDeltaMinor"), false);
  assert.equal(Object.hasOwn(envelope.comparison, "lineChanges"), false);
  assert.equal(serializeProjectQuoteRevisionSourceMapComparisonFile(comparison).json, serialized.json);
  const parsed = parseProjectQuoteRevisionSourceMapComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.ok(parsed.file);
  assert.ok(parsed.comparison);
  assert.deepEqual(parsed.comparison, comparison.comparison);
  assert.equal(Object.isFrozen(parsed.comparison), true);
  assert.equal(Object.isFrozen(parsed.comparison.changes), true);
  assert.equal(JSON.stringify(comparison), before);
  const monetary = compareProjectQuoteRevisions(history, "quote-r1", "quote-r2");
  assert.equal(monetary.status, "ready", monetary.diagnostics.join("; "));
  assert.equal(monetary.comparison?.grandTotalDeltaMinor, 0);
});

test("DOM-254: provenance JSON rejects tampering, unsupported versions, accessors and oversized input", () => {
  const fromSnapshot = createSnapshot();
  const toSnapshot = createSnapshot();
  const toSource = toSnapshot.quoteSummary.lineSources.find(source => source.sourceType === "production-consumption" && source.resourceType === "material");
  assert.ok(toSource);
  toSource.sourceId = "dom-254-invalid-source-v2";
  toSource.resourceId = "mdf-18-invalid-dom-254";
  toSource.sourcePartIds = ["dom-254-invalid-part-a", "dom-254-invalid-part-b"];
  const comparison = compareProjectQuoteRevisionSourceMaps(createHistoryWithSnapshots(fromSnapshot, toSnapshot), "quote-r1", "quote-r2");
  assert.equal(comparison.status, "ready", comparison.diagnostics.join("; "));
  const serialized = serializeProjectQuoteRevisionSourceMapComparisonFile(comparison);
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);
  const reordered = JSON.parse(serialized.json);
  reordered.comparison.changes[0].changedFields.reverse();
  assert.equal(parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(reordered)).status, "blocked");
  const inconsistent = JSON.parse(serialized.json);
  inconsistent.comparison.counts.changedLineCount += 1;
  assert.equal(parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(inconsistent)).status, "blocked");
  const unknown = JSON.parse(serialized.json);
  unknown.unexpected = true;
  assert.equal(parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(unknown)).status, "blocked");
  const unsupported = JSON.parse(serialized.json);
  unsupported.schemaVersion = 2;
  assert.equal(parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(unsupported)).status, "blocked");
  assert.equal(parseProjectQuoteRevisionSourceMapComparisonFile("{").status, "blocked");
  assert.equal(parseProjectQuoteRevisionSourceMapComparisonFile("x".repeat(PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_MAX_BYTES + 1)).status, "blocked");
  let getterCalls = 0;
  const accessorResult = { status: "ready", diagnostics: [] };
  Object.defineProperty(accessorResult, "comparison", { enumerable: true, get() { getterCalls += 1; return comparison.comparison; } });
  const accessorExport = serializeProjectQuoteRevisionSourceMapComparisonFile(accessorResult);
  assert.equal(accessorExport.status, "blocked");
  assert.equal(accessorExport.json, null);
  assert.equal(getterCalls, 0);
});

test("DOM-255: mixed legacy/strict markers and manifest availability survive provenance JSON v1 round-trip", () => {
  const legacySnapshot = createDom143StockSheetAuditSnapshot();
  const manifestSnapshot = setDom143StockSheetManifestV2(createDom143StockSheetAuditSnapshot());
  const legacyGroup = legacySnapshot.materialCostBasis.stockSheetGroups[0];
  const manifestGroup = manifestSnapshot.materialCostBasis.stockSheetGroups[0];
  assert.ok(legacyGroup);
  assert.ok(manifestGroup);
  manifestGroup.sourceReference = "stock-sheet-price:strict-revision";
  const manifestPartCount = manifestSnapshot.materialCostBasis.sourcePartIds.length;

  const roundTrip = (history, expectedFromIntegrity, expectedToIntegrity, expectedStatus) => {
    const comparison = compareProjectQuoteRevisionSourceMaps(history, "quote-r1", "quote-r2");
    assert.equal(comparison.status, "ready", comparison.diagnostics.join("; "));
    assert.ok(comparison.comparison);
    assert.equal(comparison.comparison.fromSourceIntegrityVersion, expectedFromIntegrity);
    assert.equal(comparison.comparison.toSourceIntegrityVersion, expectedToIntegrity);
    assert.equal(comparison.comparison.stockSheetManifestComparison.status, expectedStatus);
    assert.equal(comparison.comparison.stockSheetManifestComparison.counts, null);
    assert.equal(comparison.comparison.stockSheetManifestComparison.changes, null);

    const serialized = serializeProjectQuoteRevisionSourceMapComparisonFile(comparison);
    assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
    assert.ok(serialized.json);
    const envelope = JSON.parse(serialized.json);
    assert.equal(envelope.comparison.fromSourceIntegrityVersion, expectedFromIntegrity);
    assert.equal(envelope.comparison.toSourceIntegrityVersion, expectedToIntegrity);
    assert.equal(envelope.comparison.stockSheetManifestComparison.status, expectedStatus);
    assert.equal(envelope.comparison.stockSheetManifestComparison.counts, null);
    assert.equal(envelope.comparison.stockSheetManifestComparison.changes, null);

    const parsed = parseProjectQuoteRevisionSourceMapComparisonFile(serialized.json);
    assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
    assert.ok(parsed.file);
    assert.ok(parsed.comparison);
    assert.deepEqual(parsed.comparison, comparison.comparison);
    assert.deepEqual(parsed.file.comparison, comparison.comparison);
    assert.equal(Object.isFrozen(parsed.comparison), true);

    const groupComparison = parsed.comparison.stockSheetGroupProvenanceComparison;
    assert.ok(groupComparison);
    assert.equal(groupComparison.counts.changedGroupCount, 1);
    assert.deepEqual(groupComparison.changes[0].changedFields, ["sourceReference"]);
    const tamperedGroupId = JSON.parse(serialized.json);
    tamperedGroupId.comparison.stockSheetGroupProvenanceComparison.changes[0].from.groupId = "not-the-canonical-group-id";
    assert.equal(parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(tamperedGroupId)).status, "blocked");
    return parsed.comparison;
  };

  const legacyFirst = createHistoryRevision({ pricingSnapshot: legacySnapshot });
  const strictSecondResult = createProjectQuoteRevision(createFirstRevision({
    revisionId: "quote-r2",
    revisionNumber: 2,
    createdAt: "2026-11-17T11:00:00Z",
    previousRevision: {
      projectId: "project-42",
      revisionId: "quote-r1",
      revisionNumber: 1,
      createdAt: "2026-11-17T10:00:00Z"
    },
    pricingSnapshot: manifestSnapshot
  }));
  assert.equal(strictSecondResult.status, "ready", strictSecondResult.diagnostics.join("; "));
  assert.ok(strictSecondResult.revision);
  const legacyToStrict = roundTrip({
    projectId: "project-42",
    revisions: [legacyFirst, strictSecondResult.revision]
  }, null, 1, "from-unavailable");

  assert.deepEqual(legacyToStrict.stockSheetManifestComparison.from, {
    basis: "stock-sheet-purchase",
    materialCostBasisSchemaVersion: 1,
    manifestVersion: null,
    partCount: null
  });
  assert.deepEqual(legacyToStrict.stockSheetManifestComparison.to, {
    basis: "stock-sheet-purchase",
    materialCostBasisSchemaVersion: 2,
    manifestVersion: 2,
    partCount: manifestPartCount
  });

  const strictFirstResult = createProjectQuoteRevision(createFirstRevision({
    pricingSnapshot: manifestSnapshot
  }));
  assert.equal(strictFirstResult.status, "ready", strictFirstResult.diagnostics.join("; "));
  assert.ok(strictFirstResult.revision);
  const legacySecond = createHistoryRevision({
    revisionId: "quote-r2",
    revisionNumber: 2,
    createdAt: "2026-11-17T11:00:00Z",
    previousRevisionId: "quote-r1",
    pricingSnapshot: legacySnapshot
  });
  const strictToLegacy = roundTrip({
    projectId: "project-42",
    revisions: [strictFirstResult.revision, legacySecond]
  }, 1, null, "to-unavailable");

  assert.deepEqual(strictToLegacy.stockSheetManifestComparison.from, {
    basis: "stock-sheet-purchase",
    materialCostBasisSchemaVersion: 2,
    manifestVersion: 2,
    partCount: manifestPartCount
  });
  assert.deepEqual(strictToLegacy.stockSheetManifestComparison.to, {
    basis: "stock-sheet-purchase",
    materialCostBasisSchemaVersion: 1,
    manifestVersion: null,
    partCount: null
  });
});


test("DOM-256: comparable schema-v2 manifest Part deltas round-trip deterministically", () => {
  const fromSnapshot = setDom143StockSheetManifestV2(createDom143StockSheetAuditSnapshot());
  const toSnapshot = setDom143StockSheetManifestV2(createDom143StockSheetAuditSnapshot());
  const fromBasis = fromSnapshot.materialCostBasis;
  const toBasis = toSnapshot.materialCostBasis;
  assert.ok(fromBasis);
  assert.ok(toBasis);
  const fromGroup = fromBasis.stockSheetGroups[0];
  const toGroup = toBasis.stockSheetGroups[0];
  assert.ok(fromGroup);
  assert.ok(toGroup);

  const sharedPartId = fromBasis.sourcePartIds[0];
  assert.ok(sharedPartId);
  const removedPartId = "aa-dom-256-removed-part";
  const addedPartId = "zz-dom-256-added-part";
  const fromPartIds = [sharedPartId, removedPartId].sort();
  const toPartIds = [sharedPartId, addedPartId].sort();
  fromGroup.sourcePartIds = fromPartIds;
  fromBasis.sourcePartIds = fromPartIds;
  toGroup.sourcePartIds = toPartIds;
  toBasis.sourcePartIds = toPartIds;
  fromGroup.sourceReference = "stock-sheet-price:dom-256-from";
  toGroup.sourceReference = "stock-sheet-price:dom-256-to";

  const firstResult = createProjectQuoteRevision(createFirstRevision({
    pricingSnapshot: fromSnapshot
  }));
  assert.equal(firstResult.status, "ready", firstResult.diagnostics.join("; "));
  assert.ok(firstResult.revision);
  const secondResult = createProjectQuoteRevision(createFirstRevision({
    revisionId: "quote-r2",
    revisionNumber: 2,
    createdAt: "2026-11-17T11:00:00Z",
    previousRevision: {
      projectId: "project-42",
      revisionId: "quote-r1",
      revisionNumber: 1,
      createdAt: "2026-11-17T10:00:00Z"
    },
    pricingSnapshot: toSnapshot
  }));
  assert.equal(secondResult.status, "ready", secondResult.diagnostics.join("; "));
  assert.ok(secondResult.revision);

  const history = {
    projectId: "project-42",
    revisions: [firstResult.revision, secondResult.revision]
  };
  const comparison = compareProjectQuoteRevisionSourceMaps(history, "quote-r1", "quote-r2");
  assert.equal(comparison.status, "ready", comparison.diagnostics.join("; "));
  assert.ok(comparison.comparison);
  const manifest = comparison.comparison.stockSheetManifestComparison;
  assert.equal(manifest.status, "comparable");
  assert.deepEqual(manifest.counts, {
    fromPartCount: 2,
    toPartCount: 2,
    addedPartCount: 1,
    removedPartCount: 1,
    unchangedPartCount: 1
  });
  assert.deepEqual(manifest.changes, [
    { type: "removed", partId: removedPartId },
    { type: "added", partId: addedPartId }
  ]);

  const groupComparison = comparison.comparison.stockSheetGroupProvenanceComparison;
  assert.ok(groupComparison);
  assert.deepEqual(groupComparison.counts, {
    fromGroupCount: 1,
    toGroupCount: 1,
    fromGroupCount: 1,
    toGroupCount: 1,
    addedGroupCount: 0,
    removedGroupCount: 0,
    changedGroupCount: 1,
    unchangedGroupCount: 0
  });
  assert.deepEqual(groupComparison.changes[0].changedFields, [
    "sourcePartIds",
    "sourceReference"
  ]);

  const serialized = serializeProjectQuoteRevisionSourceMapComparisonFile(comparison);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.json);
  assert.equal(
    serializeProjectQuoteRevisionSourceMapComparisonFile(comparison).json,
    serialized.json
  );
  const parsed = parseProjectQuoteRevisionSourceMapComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.ok(parsed.comparison);
  assert.deepEqual(parsed.comparison, comparison.comparison);
  assert.deepEqual(parsed.comparison.stockSheetManifestComparison.changes, manifest.changes);

  const tamperedCount = JSON.parse(serialized.json);
  tamperedCount.comparison.stockSheetManifestComparison.counts.addedPartCount += 1;
  assert.equal(
    parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(tamperedCount)).status,
    "blocked"
  );
  const unsortedChanges = JSON.parse(serialized.json);
  unsortedChanges.comparison.stockSheetManifestComparison.changes.reverse();
  assert.equal(
    parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(unsortedChanges)).status,
    "blocked"
  );
});


test("DOM-257: multi-group Part movement remains unchanged in the aggregate manifest and round-trips", () => {
  const fromSnapshot = setDom143StockSheetManifestV2(setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot(),
    [
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-move", "part-stay-a"], sheetCount: 1, pricePerSheetMinor: 100, sourceReference: "price:mdf" },
      { materialId: "plywood", thicknessMm: 12, sourcePartIds: ["part-stay-b"], sheetCount: 1, pricePerSheetMinor: 80, sourceReference: "price:plywood" }
    ]
  ));
  const toSnapshot = setDom143StockSheetManifestV2(setDom143StockSheetGroups(
    createDom143StockSheetAuditSnapshot(),
    [
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-stay-a"], sheetCount: 1, pricePerSheetMinor: 100, sourceReference: "price:mdf" },
      { materialId: "plywood", thicknessMm: 12, sourcePartIds: ["part-move", "part-stay-b"], sheetCount: 1, pricePerSheetMinor: 80, sourceReference: "price:plywood" }
    ]
  ));

  const firstResult = createProjectQuoteRevision(createFirstRevision({
    pricingSnapshot: fromSnapshot
  }));
  assert.equal(firstResult.status, "ready", firstResult.diagnostics.join("; "));
  assert.ok(firstResult.revision);
  const secondResult = createProjectQuoteRevision(createFirstRevision({
    revisionId: "quote-r2",
    revisionNumber: 2,
    createdAt: "2026-11-17T11:00:00Z",
    previousRevision: {
      projectId: "project-42",
      revisionId: "quote-r1",
      revisionNumber: 1,
      createdAt: "2026-11-17T10:00:00Z"
    },
    pricingSnapshot: toSnapshot
  }));
  assert.equal(secondResult.status, "ready", secondResult.diagnostics.join("; "));
  assert.ok(secondResult.revision);

  const comparison = compareProjectQuoteRevisionSourceMaps({
    projectId: "project-42",
    revisions: [firstResult.revision, secondResult.revision]
  }, "quote-r1", "quote-r2");
  assert.equal(comparison.status, "ready", comparison.diagnostics.join("; "));
  assert.ok(comparison.comparison);
  assert.deepEqual(comparison.comparison.stockSheetManifestComparison.counts, {
    fromPartCount: 3,
    toPartCount: 3,
    addedPartCount: 0,
    removedPartCount: 0,
    unchangedPartCount: 3
  });
  assert.deepEqual(comparison.comparison.stockSheetManifestComparison.changes, []);

  const groupComparison = comparison.comparison.stockSheetGroupProvenanceComparison;
  assert.ok(groupComparison);
  assert.deepEqual(groupComparison.counts, {
    fromGroupCount: 2,
    toGroupCount: 2,
    addedGroupCount: 0,
    removedGroupCount: 0,
    changedGroupCount: 2,
    unchangedGroupCount: 0
  });
  assert.deepEqual(groupComparison.changes.map(change => change.groupId), [
    JSON.stringify(["mdf-18", 180]),
    JSON.stringify(["plywood", 120])
  ]);
  assert.deepEqual(groupComparison.changes.map(change => ({
    from: change.from?.sourcePartIds,
    to: change.to?.sourcePartIds,
    changedFields: change.changedFields
  })), [
    {
      from: ["part-move", "part-stay-a"],
      to: ["part-stay-a"],
      changedFields: ["sourcePartIds"]
    },
    {
      from: ["part-stay-b"],
      to: ["part-move", "part-stay-b"],
      changedFields: ["sourcePartIds"]
    }
  ]);

  const serialized = serializeProjectQuoteRevisionSourceMapComparisonFile(comparison);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.json);
  const parsed = parseProjectQuoteRevisionSourceMapComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.deepEqual(parsed.comparison, comparison.comparison);

  const duplicateMembership = JSON.parse(serialized.json);
  duplicateMembership.comparison.stockSheetGroupProvenanceComparison.changes[1].to.sourcePartIds = [
    "part-move", "part-stay-a", "part-stay-b"
  ];
  assert.equal(
    parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(duplicateMembership)).status,
    "blocked"
  );

  const missingDestinationGroup = JSON.parse(serialized.json);
  const missingGroupComparison = missingDestinationGroup.comparison.stockSheetGroupProvenanceComparison;
  const omittedDestinationSnapshot = missingGroupComparison.changes[1].to;
  missingGroupComparison.changes.splice(1, 1);
  missingGroupComparison.unchangedGroups.push(omittedDestinationSnapshot);
  missingGroupComparison.counts.changedGroupCount = 1;
  missingGroupComparison.counts.unchangedGroupCount = 1;
  assert.equal(
    parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(missingDestinationGroup)).status,
    "blocked"
  );

  const falseAggregateDelta = JSON.parse(serialized.json);
  const manifest = falseAggregateDelta.comparison.stockSheetManifestComparison;
  manifest.counts.addedPartCount = 1;
  manifest.counts.removedPartCount = 1;
  manifest.counts.unchangedPartCount = 2;
  manifest.changes = [
    { type: "removed", partId: "part-move" },
    { type: "added", partId: "part-stay-a" }
  ];
  assert.equal(
    parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(falseAggregateDelta)).status,
    "blocked"
  );
});


test("DOM-258: added/removed stock-sheet groups round-trip across every manifest availability state", () => {
  const fromGroupSpecs = [
    {
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: ["part-stay", "part-remove"],
      sheetCount: 1,
      pricePerSheetMinor: 100,
      sourceReference: "price:mdf"
    },
    {
      materialId: "plywood",
      thicknessMm: 12,
      sourcePartIds: ["part-move"],
      sheetCount: 1,
      pricePerSheetMinor: 80,
      sourceReference: "price:plywood"
    },
    {
      materialId: "walnut",
      thicknessMm: 16,
      sourcePartIds: ["part-unchanged"],
      sheetCount: 1,
      pricePerSheetMinor: 90,
      sourceReference: "price:walnut"
    },
    {
      materialId: "birch",
      thicknessMm: 12,
      sourcePartIds: ["part-unchanged-2"],
      sheetCount: 1,
      pricePerSheetMinor: 70,
      sourceReference: "price:birch"
    }
  ];
  const toGroupSpecs = [
    {
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: ["part-stay"],
      sheetCount: 1,
      pricePerSheetMinor: 100,
      sourceReference: "price:mdf"
    },
    {
      materialId: "oak",
      thicknessMm: 18,
      sourcePartIds: ["part-add", "part-move"],
      sheetCount: 1,
      pricePerSheetMinor: 120,
      sourceReference: "price:oak"
    },
    {
      materialId: "walnut",
      thicknessMm: 16,
      sourcePartIds: ["part-unchanged"],
      sheetCount: 1,
      pricePerSheetMinor: 90,
      sourceReference: "price:walnut"
    },
    {
      materialId: "birch",
      thicknessMm: 12,
      sourcePartIds: ["part-unchanged-2"],
      sheetCount: 1,
      pricePerSheetMinor: 70,
      sourceReference: "price:birch"
    }
  ];

  const matrix = [
    { fromManifestV2: false, toManifestV2: false, expectedStatus: "both-unavailable" },
    { fromManifestV2: false, toManifestV2: true, expectedStatus: "from-unavailable" },
    { fromManifestV2: true, toManifestV2: false, expectedStatus: "to-unavailable" },
    { fromManifestV2: true, toManifestV2: true, expectedStatus: "comparable" }
  ];

  for (const entry of matrix) {
    const fromSnapshot = setDom143StockSheetGroups(
      createDom143StockSheetAuditSnapshot(),
      fromGroupSpecs
    );
    const toSnapshot = setDom143StockSheetGroups(
      createDom143StockSheetAuditSnapshot(),
      toGroupSpecs
    );
    if (entry.fromManifestV2) setDom143StockSheetManifestV2(fromSnapshot);
    if (entry.toManifestV2) setDom143StockSheetManifestV2(toSnapshot);

    const firstResult = createProjectQuoteRevision(createFirstRevision({
      pricingSnapshot: fromSnapshot
    }));
    assert.equal(firstResult.status, "ready", firstResult.diagnostics.join("; "));
    assert.ok(firstResult.revision);
    const secondResult = createProjectQuoteRevision(createFirstRevision({
      revisionId: "quote-r2",
      revisionNumber: 2,
      createdAt: "2026-11-17T11:00:00Z",
      previousRevision: {
        projectId: "project-42",
        revisionId: "quote-r1",
        revisionNumber: 1,
        createdAt: "2026-11-17T10:00:00Z"
      },
      pricingSnapshot: toSnapshot
    }));
    assert.equal(secondResult.status, "ready", secondResult.diagnostics.join("; "));
    assert.ok(secondResult.revision);

    const comparison = compareProjectQuoteRevisionSourceMaps({
      projectId: "project-42",
      revisions: [firstResult.revision, secondResult.revision]
    }, "quote-r1", "quote-r2");
    assert.equal(comparison.status, "ready", comparison.diagnostics.join("; "));
    assert.ok(comparison.comparison);

    const manifest = comparison.comparison.stockSheetManifestComparison;
    assert.equal(manifest.status, entry.expectedStatus);
    assert.equal(manifest.from.manifestVersion, entry.fromManifestV2 ? 2 : null);
    assert.equal(manifest.to.manifestVersion, entry.toManifestV2 ? 2 : null);
    if (entry.expectedStatus === "comparable") {
      assert.deepEqual(manifest.counts, {
        fromPartCount: 5,
        toPartCount: 5,
        addedPartCount: 1,
        removedPartCount: 1,
        unchangedPartCount: 4
      });
      assert.deepEqual(manifest.changes, [
        { type: "added", partId: "part-add" },
        { type: "removed", partId: "part-remove" }
      ]);
    } else {
      assert.equal(manifest.counts, null);
      assert.equal(manifest.changes, null);
    }

    const groups = comparison.comparison.stockSheetGroupProvenanceComparison;
    assert.ok(groups);
    assert.equal(groups.schemaVersion, 3);
    assert.deepEqual(groups.counts, {
      fromGroupCount: 4,
      toGroupCount: 4,
      addedGroupCount: 1,
      removedGroupCount: 1,
      changedGroupCount: 1,
      unchangedGroupCount: 2
    });
    assert.deepEqual(groups.unchangedGroups.map(group => ({
      groupId: group.groupId,
      sourcePartIds: group.sourcePartIds,
      sourceReference: group.sourceReference
    })), [
      {
        groupId: JSON.stringify(["birch", 120]),
        sourcePartIds: ["part-unchanged-2"],
        sourceReference: "price:birch"
      },
      {
        groupId: JSON.stringify(["walnut", 160]),
        sourcePartIds: ["part-unchanged"],
        sourceReference: "price:walnut"
      }
    ]);
    assert.deepEqual(groups.changes.map(change => ({
      type: change.type,
      groupId: change.groupId,
      fromPartIds: change.from?.sourcePartIds ?? null,
      toPartIds: change.to?.sourcePartIds ?? null,
      changedFields: change.changedFields
    })), [
      {
        type: "changed",
        groupId: JSON.stringify(["mdf-18", 180]),
        fromPartIds: ["part-remove", "part-stay"],
        toPartIds: ["part-stay"],
        changedFields: ["sourcePartIds"]
      },
      {
        type: "added",
        groupId: JSON.stringify(["oak", 180]),
        fromPartIds: null,
        toPartIds: ["part-add", "part-move"],
        changedFields: []
      },
      {
        type: "removed",
        groupId: JSON.stringify(["plywood", 120]),
        fromPartIds: ["part-move"],
        toPartIds: null,
        changedFields: []
      }
    ]);

    const serialized = serializeProjectQuoteRevisionSourceMapComparisonFile(comparison);
    assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
    assert.ok(serialized.json);
    const parsed = parseProjectQuoteRevisionSourceMapComparisonFile(serialized.json);
    assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
    assert.ok(parsed.comparison);
    assert.deepEqual(parsed.comparison, comparison.comparison);

    const version2GroupFile = JSON.parse(serialized.json);
    const version2Group = version2GroupFile.comparison.stockSheetGroupProvenanceComparison;
    version2Group.schemaVersion = 2;
    delete version2Group.unchangedGroups;
    const version2GroupParsed = parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(version2GroupFile));
    assert.equal(version2GroupParsed.status, "ready", version2GroupParsed.diagnostics.join("; "));
    assert.equal(version2GroupParsed.comparison.stockSheetGroupProvenanceComparison.schemaVersion, 2);

    const legacyGroupFile = JSON.parse(serialized.json);
    const legacyGroup = legacyGroupFile.comparison.stockSheetGroupProvenanceComparison;
    delete legacyGroup.unchangedGroups;
    delete legacyGroup.schemaVersion;
    delete legacyGroup.counts.fromGroupCount;
    delete legacyGroup.counts.toGroupCount;
    const legacyGroupParsed = parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(legacyGroupFile));
    assert.equal(legacyGroupParsed.status, "ready", legacyGroupParsed.diagnostics.join("; "));
    assert.equal(legacyGroupParsed.comparison.stockSheetGroupProvenanceComparison.schemaVersion, undefined);
    assert.deepEqual(legacyGroupParsed.comparison.stockSheetGroupProvenanceComparison.counts, {
      addedGroupCount: 1,
      removedGroupCount: 1,
      changedGroupCount: 1,
      unchangedGroupCount: 2
    });

    const missingUnchangedGroups = JSON.parse(serialized.json);
    delete missingUnchangedGroups.comparison.stockSheetGroupProvenanceComparison.unchangedGroups;
    assert.equal(parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(missingUnchangedGroups)).status, "blocked");
    const unsortedUnchangedGroups = JSON.parse(serialized.json);
    unsortedUnchangedGroups.comparison.stockSheetGroupProvenanceComparison.unchangedGroups.reverse();
    assert.equal(parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(unsortedUnchangedGroups)).status, "blocked");
    const duplicateUnchangedMembership = JSON.parse(serialized.json);
    duplicateUnchangedMembership.comparison.stockSheetGroupProvenanceComparison.unchangedGroups[0].sourcePartIds = ["part-stay"];
    assert.equal(parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(duplicateUnchangedMembership)).status, "blocked");

    const forgedFromGroupCount = JSON.parse(serialized.json);
    forgedFromGroupCount.comparison.stockSheetGroupProvenanceComparison.counts.fromGroupCount += 1;
    assert.equal(
      parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(forgedFromGroupCount)).status,
      "blocked"
    );
    const forgedToGroupCount = JSON.parse(serialized.json);
    forgedToGroupCount.comparison.stockSheetGroupProvenanceComparison.counts.toGroupCount += 1;
    assert.equal(
      parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(forgedToGroupCount)).status,
      "blocked"
    );
    const forgedUnchangedGroupCount = JSON.parse(serialized.json);
    forgedUnchangedGroupCount.comparison.stockSheetGroupProvenanceComparison.counts.unchangedGroupCount += 1;
    assert.equal(
      parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(forgedUnchangedGroupCount)).status,
      "blocked"
    );
    const unsupportedGroupVersion = JSON.parse(serialized.json);
    unsupportedGroupVersion.comparison.stockSheetGroupProvenanceComparison.schemaVersion = 4;
    assert.equal(
      parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(unsupportedGroupVersion)).status,
      "blocked"
    );

    const malformedAddedGroup = JSON.parse(serialized.json);
    const addedGroup = malformedAddedGroup.comparison.stockSheetGroupProvenanceComparison.changes
      .find(change => change.type === "added");
    assert.ok(addedGroup);
    addedGroup.from = addedGroup.to;
    assert.equal(
      parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(malformedAddedGroup)).status,
      "blocked"
    );

    const malformedRemovedGroup = JSON.parse(serialized.json);
    const removedGroup = malformedRemovedGroup.comparison.stockSheetGroupProvenanceComparison.changes
      .find(change => change.type === "removed");
    assert.ok(removedGroup);
    removedGroup.changedFields = ["sourcePartIds"];
    assert.equal(
      parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(malformedRemovedGroup)).status,
      "blocked"
    );

    if (entry.expectedStatus === "comparable") {
      const missingUnchangedPart = JSON.parse(serialized.json);
      missingUnchangedPart.comparison.stockSheetGroupProvenanceComparison.unchangedGroups[0].sourcePartIds = [];
      assert.equal(
        parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(missingUnchangedPart)).status,
        "blocked"
      );

      const forgedManifestDelta = JSON.parse(serialized.json);
      forgedManifestDelta.comparison.stockSheetManifestComparison.changes[0].partId = "part-bogus";
      assert.equal(
        parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(forgedManifestDelta)).status,
        "blocked"
      );
    }
  }
});

test("DOM-261: empty stock-sheet groups and zero-Part manifests round-trip under nested v3", () => {
  const createComparison = (fromGroupSpecs, toGroupSpecs) => {
    const fromSnapshot = setDom143StockSheetManifestV2(setDom143StockSheetGroups(
      createDom143StockSheetAuditSnapshot(),
      fromGroupSpecs
    ));
    const toSnapshot = setDom143StockSheetManifestV2(setDom143StockSheetGroups(
      createDom143StockSheetAuditSnapshot(),
      toGroupSpecs
    ));

    const firstInput = createFirstRevision({ pricingSnapshot: fromSnapshot });
    delete firstInput.sourceIntegrityVersion;
    const firstResult = createProjectQuoteRevision(firstInput);
    assert.equal(firstResult.status, "ready", firstResult.diagnostics.join("; "));
    assert.ok(firstResult.revision);

    const secondInput = createFirstRevision({
      revisionId: "quote-r2",
      revisionNumber: 2,
      createdAt: "2026-11-17T11:00:00Z",
      previousRevision: {
        projectId: "project-42",
        revisionId: "quote-r1",
        revisionNumber: 1,
        createdAt: "2026-11-17T10:00:00Z"
      },
      pricingSnapshot: toSnapshot
    });
    delete secondInput.sourceIntegrityVersion;
    const secondResult = createProjectQuoteRevision(secondInput);
    assert.equal(secondResult.status, "ready", secondResult.diagnostics.join("; "));
    assert.ok(secondResult.revision);

    const result = compareProjectQuoteRevisionSourceMaps({
      projectId: "project-42",
      revisions: [firstResult.revision, secondResult.revision]
    }, "quote-r1", "quote-r2");
    assert.equal(result.status, "ready", result.diagnostics.join("; "));
    assert.ok(result.comparison);

    const serialized = serializeProjectQuoteRevisionSourceMapComparisonFile(result);
    assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
    assert.ok(serialized.json);
    const parsed = parseProjectQuoteRevisionSourceMapComparisonFile(serialized.json);
    assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
    assert.deepEqual(parsed.comparison, result.comparison);
    return { comparison: result.comparison, json: serialized.json };
  };

  const zeroPartTransition = createComparison(
    [
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: [], sheetCount: 1, pricePerSheetMinor: 0, sourceReference: "empty:mdf" },
      { materialId: "plywood", thicknessMm: 12, sourcePartIds: [], sheetCount: 1, pricePerSheetMinor: 0, sourceReference: "empty:plywood:v1" }
    ],
    [
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: [], sheetCount: 1, pricePerSheetMinor: 0, sourceReference: "empty:mdf" },
      { materialId: "oak", thicknessMm: 18, sourcePartIds: [], sheetCount: 1, pricePerSheetMinor: 0, sourceReference: "empty:oak" },
      { materialId: "plywood", thicknessMm: 12, sourcePartIds: [], sheetCount: 1, pricePerSheetMinor: 0, sourceReference: "empty:plywood:v2" }
    ]
  );

  const manifest = zeroPartTransition.comparison.stockSheetManifestComparison;
  assert.equal(manifest.status, "comparable");
  assert.deepEqual(manifest.counts, {
    fromPartCount: 0,
    toPartCount: 0,
    addedPartCount: 0,
    removedPartCount: 0,
    unchangedPartCount: 0
  });
  assert.deepEqual(manifest.changes, []);

  const groups = zeroPartTransition.comparison.stockSheetGroupProvenanceComparison;
  assert.ok(groups);
  assert.equal(groups.schemaVersion, 3);
  assert.deepEqual(groups.counts, {
    fromGroupCount: 2,
    toGroupCount: 3,
    addedGroupCount: 1,
    removedGroupCount: 0,
    changedGroupCount: 1,
    unchangedGroupCount: 1
  });
  assert.deepEqual(groups.unchangedGroups.map(group => ({
    groupId: group.groupId,
    sourcePartIds: group.sourcePartIds
  })), [{
    groupId: JSON.stringify(["mdf-18", 180]),
    sourcePartIds: []
  }]);
  assert.deepEqual(groups.changes.map(change => ({
    type: change.type,
    groupId: change.groupId,
    fromPartIds: change.from?.sourcePartIds ?? null,
    toPartIds: change.to?.sourcePartIds ?? null,
    changedFields: change.changedFields
  })), [
    {
      type: "added",
      groupId: JSON.stringify(["oak", 180]),
      fromPartIds: null,
      toPartIds: [],
      changedFields: []
    },
    {
      type: "changed",
      groupId: JSON.stringify(["plywood", 120]),
      fromPartIds: [],
      toPartIds: [],
      changedFields: ["sourceReference"]
    }
  ]);

  const forgedCoverage = JSON.parse(zeroPartTransition.json);
  const forgedManifest = forgedCoverage.comparison.stockSheetManifestComparison;
  forgedManifest.from.partCount = 1;
  forgedManifest.to.partCount = 1;
  forgedManifest.counts.fromPartCount = 1;
  forgedManifest.counts.toPartCount = 1;
  forgedManifest.counts.unchangedPartCount = 1;
  assert.equal(
    parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(forgedCoverage)).status,
    "blocked"
  );

  const noGroups = createComparison([], []);
  assert.deepEqual(noGroups.comparison.stockSheetManifestComparison.counts, {
    fromPartCount: 0,
    toPartCount: 0,
    addedPartCount: 0,
    removedPartCount: 0,
    unchangedPartCount: 0
  });
  assert.deepEqual(noGroups.comparison.stockSheetManifestComparison.changes, []);
  assert.deepEqual(noGroups.comparison.stockSheetGroupProvenanceComparison.counts, {
    fromGroupCount: 0,
    toGroupCount: 0,
    addedGroupCount: 0,
    removedGroupCount: 0,
    changedGroupCount: 0,
    unchangedGroupCount: 0
  });
  assert.deepEqual(noGroups.comparison.stockSheetGroupProvenanceComparison.changes, []);
  assert.deepEqual(noGroups.comparison.stockSheetGroupProvenanceComparison.unchangedGroups, []);
});

test("DOM-262: zero-Part group provenance stays separate from legacy and unavailable manifests", () => {
  const emptyMdfGroup = {
    materialId: "mdf-18",
    thicknessMm: 18,
    sourcePartIds: [],
    sheetCount: 1,
    pricePerSheetMinor: 0,
    sourceReference: "empty:mdf:v1"
  };
  const emptyOakGroup = {
    materialId: "oak",
    thicknessMm: 18,
    sourcePartIds: [],
    sheetCount: 1,
    pricePerSheetMinor: 0,
    sourceReference: "empty:oak:v1"
  };

  const legacyStockSheetSnapshot = (groups) =>
    setDom143StockSheetGroups(createDom143StockSheetAuditSnapshot(), groups);
  const schemaV2StockSheetSnapshot = (groups) =>
    setDom143StockSheetManifestV2(legacyStockSheetSnapshot(groups));

  const matrix = [
    {
      name: "legacy snapshot without a material-cost basis",
      fromSnapshot: createSnapshot(),
      toSnapshot: createSnapshot(),
      expectedManifestStatus: "both-unavailable",
      expectedFromCoverage: {
        basis: null,
        materialCostBasisSchemaVersion: null,
        manifestVersion: null,
        partCount: null
      },
      expectedToCoverage: {
        basis: null,
        materialCostBasisSchemaVersion: null,
        manifestVersion: null,
        partCount: null
      },
      expectedGroupCounts: {
        fromGroupCount: 0,
        toGroupCount: 0,
        addedGroupCount: 0,
        removedGroupCount: 0,
        changedGroupCount: 0,
        unchangedGroupCount: 0
      },
      expectedGroupChanges: []
    },
    {
      name: "legacy stock-sheet basis without an aggregate manifest",
      fromSnapshot: legacyStockSheetSnapshot([emptyMdfGroup]),
      toSnapshot: legacyStockSheetSnapshot([emptyOakGroup]),
      expectedManifestStatus: "both-unavailable",
      expectedFromCoverage: {
        basis: "stock-sheet-purchase",
        materialCostBasisSchemaVersion: 1,
        manifestVersion: null,
        partCount: null
      },
      expectedToCoverage: {
        basis: "stock-sheet-purchase",
        materialCostBasisSchemaVersion: 1,
        manifestVersion: null,
        partCount: null
      },
      expectedGroupCounts: {
        fromGroupCount: 1,
        toGroupCount: 1,
        addedGroupCount: 1,
        removedGroupCount: 1,
        changedGroupCount: 0,
        unchangedGroupCount: 0
      },
      expectedGroupChanges: [
        {
          type: "removed",
          groupId: JSON.stringify(["mdf-18", 180]),
          fromPartIds: [],
          toPartIds: null,
          changedFields: []
        },
        {
          type: "added",
          groupId: JSON.stringify(["oak", 180]),
          fromPartIds: null,
          toPartIds: [],
          changedFields: []
        }
      ]
    },
    {
      name: "from-side schema-v2 manifest unavailable",
      fromSnapshot: legacyStockSheetSnapshot([emptyMdfGroup]),
      toSnapshot: schemaV2StockSheetSnapshot([emptyOakGroup]),
      expectedManifestStatus: "from-unavailable",
      expectedFromCoverage: {
        basis: "stock-sheet-purchase",
        materialCostBasisSchemaVersion: 1,
        manifestVersion: null,
        partCount: null
      },
      expectedToCoverage: {
        basis: "stock-sheet-purchase",
        materialCostBasisSchemaVersion: 2,
        manifestVersion: 2,
        partCount: 0
      },
      expectedGroupCounts: {
        fromGroupCount: 1,
        toGroupCount: 1,
        addedGroupCount: 1,
        removedGroupCount: 1,
        changedGroupCount: 0,
        unchangedGroupCount: 0
      },
      expectedGroupChanges: [
        {
          type: "removed",
          groupId: JSON.stringify(["mdf-18", 180]),
          fromPartIds: [],
          toPartIds: null,
          changedFields: []
        },
        {
          type: "added",
          groupId: JSON.stringify(["oak", 180]),
          fromPartIds: null,
          toPartIds: [],
          changedFields: []
        }
      ]
    },
    {
      name: "to-side schema-v2 manifest unavailable",
      fromSnapshot: schemaV2StockSheetSnapshot([emptyMdfGroup]),
      toSnapshot: legacyStockSheetSnapshot([emptyOakGroup]),
      expectedManifestStatus: "to-unavailable",
      expectedFromCoverage: {
        basis: "stock-sheet-purchase",
        materialCostBasisSchemaVersion: 2,
        manifestVersion: 2,
        partCount: 0
      },
      expectedToCoverage: {
        basis: "stock-sheet-purchase",
        materialCostBasisSchemaVersion: 1,
        manifestVersion: null,
        partCount: null
      },
      expectedGroupCounts: {
        fromGroupCount: 1,
        toGroupCount: 1,
        addedGroupCount: 1,
        removedGroupCount: 1,
        changedGroupCount: 0,
        unchangedGroupCount: 0
      },
      expectedGroupChanges: [
        {
          type: "removed",
          groupId: JSON.stringify(["mdf-18", 180]),
          fromPartIds: [],
          toPartIds: null,
          changedFields: []
        },
        {
          type: "added",
          groupId: JSON.stringify(["oak", 180]),
          fromPartIds: null,
          toPartIds: [],
          changedFields: []
        }
      ]
    }
  ];

  for (const entry of matrix) {
    const firstInput = createFirstRevision({ pricingSnapshot: entry.fromSnapshot });
    delete firstInput.sourceIntegrityVersion;
    const firstResult = createProjectQuoteRevision(firstInput);
    assert.equal(firstResult.status, "ready", entry.name + ": " + firstResult.diagnostics.join("; "));
    assert.ok(firstResult.revision);

    const secondInput = createFirstRevision({
      revisionId: "quote-r2",
      revisionNumber: 2,
      createdAt: "2026-11-17T11:00:00Z",
      previousRevision: {
        projectId: "project-42",
        revisionId: "quote-r1",
        revisionNumber: 1,
        createdAt: "2026-11-17T10:00:00Z"
      },
      pricingSnapshot: entry.toSnapshot
    });
    delete secondInput.sourceIntegrityVersion;
    const secondResult = createProjectQuoteRevision(secondInput);
    assert.equal(secondResult.status, "ready", entry.name + ": " + secondResult.diagnostics.join("; "));
    assert.ok(secondResult.revision);

    const comparison = compareProjectQuoteRevisionSourceMaps({
      projectId: "project-42",
      revisions: [firstResult.revision, secondResult.revision]
    }, "quote-r1", "quote-r2");
    assert.equal(comparison.status, "ready", entry.name + ": " + comparison.diagnostics.join("; "));
    assert.ok(comparison.comparison);
    assert.equal(comparison.comparison.fromSourceIntegrityVersion, null);
    assert.equal(comparison.comparison.toSourceIntegrityVersion, null);

    const manifest = comparison.comparison.stockSheetManifestComparison;
    assert.equal(manifest.status, entry.expectedManifestStatus, entry.name);
    assert.deepEqual(manifest.from, entry.expectedFromCoverage, entry.name);
    assert.deepEqual(manifest.to, entry.expectedToCoverage, entry.name);
    assert.equal(manifest.counts, null, entry.name + ": unavailable Part counts must remain null");
    assert.equal(manifest.changes, null, entry.name + ": unavailable Part deltas must remain null");

    const groups = comparison.comparison.stockSheetGroupProvenanceComparison;
    assert.ok(groups);
    assert.equal(groups.schemaVersion, 3);
    assert.deepEqual(groups.counts, entry.expectedGroupCounts, entry.name);
    assert.deepEqual(groups.changes.map(change => ({
      type: change.type,
      groupId: change.groupId,
      fromPartIds: change.from?.sourcePartIds ?? null,
      toPartIds: change.to?.sourcePartIds ?? null,
      changedFields: change.changedFields
    })), entry.expectedGroupChanges, entry.name);
    assert.deepEqual(groups.unchangedGroups, [], entry.name);

    const serialized = serializeProjectQuoteRevisionSourceMapComparisonFile(comparison);
    assert.equal(serialized.status, "ready", entry.name + ": " + serialized.diagnostics.join("; "));
    assert.ok(serialized.json);
    const parsed = parseProjectQuoteRevisionSourceMapComparisonFile(serialized.json);
    assert.equal(parsed.status, "ready", entry.name + ": " + parsed.diagnostics.join("; "));
    assert.deepEqual(parsed.comparison, comparison.comparison, entry.name);

    const forgedCounts = JSON.parse(serialized.json);
    forgedCounts.comparison.stockSheetManifestComparison.counts = {
      fromPartCount: 0,
      toPartCount: 0,
      addedPartCount: 0,
      removedPartCount: 0,
      unchangedPartCount: 0
    };
    assert.equal(
      parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(forgedCounts)).status,
      "blocked",
      entry.name + ": unavailable manifests must reject forged Part counts"
    );

    const forgedChanges = JSON.parse(serialized.json);
    forgedChanges.comparison.stockSheetManifestComparison.changes = [
      { type: "added", partId: "part-invented" }
    ];
    assert.equal(
      parseProjectQuoteRevisionSourceMapComparisonFile(JSON.stringify(forgedChanges)).status,
      "blocked",
      entry.name + ": unavailable manifests must reject invented Part deltas"
    );
  }
});


test("DOM-263: zero-Part stock-sheet group cost and sheet-count revisions remain comparable without aggregate manifests", () => {
  const createZeroPartStockSheetSnapshot = ({ sheetCount, pricePerSheetMinor, manifestV2 }) => {
    const snapshot = setDom143StockSheetGroups(
      createDom143StockSheetAuditSnapshot({ emptyBase: true }),
      [{
        materialId: "mdf-18",
        thicknessMm: 18,
        sourcePartIds: [],
        sheetCount,
        pricePerSheetMinor,
        sourceReference: "operator:zero-part-stock-sheet"
      }]
    );
    return manifestV2 ? setDom143StockSheetManifestV2(snapshot) : snapshot;
  };

  const scenarios = [
    {
      name: "both legacy manifests unavailable",
      from: { sheetCount: 1, pricePerSheetMinor: 500, manifestV2: false },
      to: { sheetCount: 3, pricePerSheetMinor: 750, manifestV2: false },
      expectedManifestStatus: "both-unavailable",
      expectedFromManifestPartCount: null,
      expectedToManifestPartCount: null
    },
    {
      name: "from-side legacy manifest unavailable",
      from: { sheetCount: 1, pricePerSheetMinor: 500, manifestV2: false },
      to: { sheetCount: 3, pricePerSheetMinor: 750, manifestV2: true },
      expectedManifestStatus: "from-unavailable",
      expectedFromManifestPartCount: null,
      expectedToManifestPartCount: 0
    },
    {
      name: "to-side legacy manifest unavailable",
      from: { sheetCount: 3, pricePerSheetMinor: 750, manifestV2: true },
      to: { sheetCount: 1, pricePerSheetMinor: 500, manifestV2: false },
      expectedManifestStatus: "to-unavailable",
      expectedFromManifestPartCount: 0,
      expectedToManifestPartCount: null
    }
  ];

  for (const scenario of scenarios) {
    const fromSnapshot = createZeroPartStockSheetSnapshot(scenario.from);
    const toSnapshot = createZeroPartStockSheetSnapshot(scenario.to);
    const history = createHistoryWithSnapshots(fromSnapshot, toSnapshot);
    const originalHistoryJson = JSON.stringify(history);
    const result = compareProjectQuoteRevisionStockSheetGroups(history, "quote-r1", "quote-r2");

    assert.equal(result.status, "ready", scenario.name + ": " + result.diagnostics.join("; "));
    assert.ok(result.comparison);
    const comparison = result.comparison;
    const fromCostMinor = scenario.from.sheetCount * scenario.from.pricePerSheetMinor;
    const toCostMinor = scenario.to.sheetCount * scenario.to.pricePerSheetMinor;
    const expectedCostDeltaMinor = toCostMinor - fromCostMinor;
    const expectedSheetCountDelta = scenario.to.sheetCount - scenario.from.sheetCount;

    assert.equal(comparison.stockSheetManifestComparison.status, scenario.expectedManifestStatus, scenario.name);
    assert.equal(
      comparison.stockSheetManifestComparison.from.partCount,
      scenario.expectedFromManifestPartCount,
      scenario.name
    );
    assert.equal(
      comparison.stockSheetManifestComparison.to.partCount,
      scenario.expectedToManifestPartCount,
      scenario.name
    );
    assert.equal(comparison.stockSheetManifestComparison.counts, null, scenario.name);
    assert.equal(comparison.stockSheetManifestComparison.changes, null, scenario.name);

    assert.deepEqual(comparison.stockSheetPartCounts, {
      fromPartCount: 0,
      toPartCount: 0,
      addedPartCount: 0,
      removedPartCount: 0,
      movedPartCount: 0,
      unchangedPartCount: 0
    }, scenario.name);
    assert.deepEqual(comparison.stockSheetPartChanges, [], scenario.name);

    assert.equal(comparison.fromStockSheetCostMinor, fromCostMinor, scenario.name);
    assert.equal(comparison.toStockSheetCostMinor, toCostMinor, scenario.name);
    assert.equal(comparison.stockSheetCostDeltaMinor, expectedCostDeltaMinor, scenario.name);
    assert.equal(comparison.fromSheetCount, scenario.from.sheetCount, scenario.name);
    assert.equal(comparison.toSheetCount, scenario.to.sheetCount, scenario.name);
    assert.equal(comparison.sheetCountDelta, expectedSheetCountDelta, scenario.name);
    assert.equal(comparison.categoryDeltasMinor.material, expectedCostDeltaMinor, scenario.name);
    assert.equal(comparison.grandTotalDeltaMinor, expectedCostDeltaMinor, scenario.name);

    assert.deepEqual(comparison.groupCounts, {
      addedGroupCount: 0,
      removedGroupCount: 0,
      changedGroupCount: 1,
      unchangedGroupCount: 0
    }, scenario.name);
    assert.equal(comparison.groupChanges.length, 1, scenario.name);
    const groupChange = comparison.groupChanges[0];
    assert.equal(groupChange.type, "changed", scenario.name);
    assert.equal(groupChange.groupId, JSON.stringify(["mdf-18", 180]), scenario.name);
    assert.deepEqual(groupChange.changedFields, [
      "sheetCount",
      "pricePerSheetMinor",
      "stockSheetCostMinor"
    ], scenario.name);
    assert.deepEqual(groupChange.from.sourcePartIds, [], scenario.name);
    assert.deepEqual(groupChange.to.sourcePartIds, [], scenario.name);
    assert.equal(groupChange.from.sheetCount, scenario.from.sheetCount, scenario.name);
    assert.equal(groupChange.to.sheetCount, scenario.to.sheetCount, scenario.name);
    assert.equal(groupChange.from.pricePerSheetMinor, scenario.from.pricePerSheetMinor, scenario.name);
    assert.equal(groupChange.to.pricePerSheetMinor, scenario.to.pricePerSheetMinor, scenario.name);
    assert.equal(groupChange.from.stockSheetCostMinor, fromCostMinor, scenario.name);
    assert.equal(groupChange.to.stockSheetCostMinor, toCostMinor, scenario.name);
    assert.equal(JSON.stringify(history), originalHistoryJson, scenario.name + ": input history must remain unchanged");
    assert.ok(Object.isFrozen(comparison), scenario.name + ": result must remain immutable");
  }
});


test("DOM-264: zero-Part stock-sheet cost and sheet-count revisions survive append and standalone comparison JSON v4", () => {
  const createZeroPartStockSheetSnapshot = ({ sheetCount, pricePerSheetMinor, manifestV2 }) => {
    const snapshot = setDom143StockSheetGroups(
      createDom143StockSheetAuditSnapshot({ emptyBase: false }),
      [{
        materialId: "mdf-18", thicknessMm: 18, sourcePartIds: [], sheetCount,
        pricePerSheetMinor, sourceReference: "operator:zero-part-stock-sheet"
      }]
    );
    return manifestV2 ? setDom143StockSheetManifestV2(snapshot) : snapshot;
  };
  const scenarios = [
    { name: "both legacy manifests unavailable", from: { sheetCount: 1, pricePerSheetMinor: 500, manifestV2: false },
      to: { sheetCount: 3, pricePerSheetMinor: 750, manifestV2: false }, expectedManifestStatus: "both-unavailable" },
    { name: "from-side legacy manifest unavailable", from: { sheetCount: 1, pricePerSheetMinor: 500, manifestV2: false },
      to: { sheetCount: 3, pricePerSheetMinor: 750, manifestV2: true }, expectedManifestStatus: "from-unavailable" },
    { name: "to-side legacy manifest unavailable", from: { sheetCount: 3, pricePerSheetMinor: 750, manifestV2: true },
      to: { sheetCount: 1, pricePerSheetMinor: 500, manifestV2: false }, expectedManifestStatus: "to-unavailable" }
  ];
  for (const scenario of scenarios) {
    const fromSnapshot = createZeroPartStockSheetSnapshot(scenario.from);
    const toSnapshot = createZeroPartStockSheetSnapshot(scenario.to);
    assert.ok(fromSnapshot.quoteSummary.costSummary?.lines.length > 0, scenario.name + ": retain valid non-panel quote lines");
    assert.ok(toSnapshot.quoteSummary.costSummary?.lines.length > 0, scenario.name + ": retain valid non-panel quote lines");
    assert.deepEqual(fromSnapshot.materialCostBasis.stockSheetGroups[0].sourcePartIds, [], scenario.name);
    assert.deepEqual(toSnapshot.materialCostBasis.stockSheetGroups[0].sourcePartIds, [], scenario.name);
    const history = { projectId: "project-42", revisions: [createHistoryRevision({ pricingSnapshot: fromSnapshot })] };
    const originalHistoryJson = JSON.stringify(history);
    const appended = appendProjectQuoteRevision(history, {
      revisionId: "quote-r2", createdAt: "2026-11-30T00:00:00Z", pricingSnapshot: toSnapshot
    });
    assert.equal(appended.status, "ready", scenario.name + ": " + appended.diagnostics.join("; "));
    assert.ok(appended.history);
    assert.equal(appended.history.revisions.length, 2, scenario.name);
    assert.equal(appended.history.revisions[1].revisionNumber, 2, scenario.name);
    assert.equal(appended.history.revisions[1].previousRevisionId, "quote-r1", scenario.name);
    assert.equal(JSON.stringify(history), originalHistoryJson, scenario.name + ": append must not mutate input history");

    const result = compareProjectQuoteRevisions(appended.history, "quote-r1", "quote-r2");
    assert.equal(result.status, "ready", scenario.name + ": " + result.diagnostics.join("; "));
    assert.ok(result.comparison);
    const comparison = result.comparison;
    const groupComparison = comparison.stockSheetGroupComparison;
    assert.ok(groupComparison, scenario.name + ": stock-sheet group comparison must be retained");
    const fromCostMinor = scenario.from.sheetCount * scenario.from.pricePerSheetMinor;
    const toCostMinor = scenario.to.sheetCount * scenario.to.pricePerSheetMinor;
    const expectedCostDeltaMinor = toCostMinor - fromCostMinor;
    const expectedSheetCountDelta = scenario.to.sheetCount - scenario.from.sheetCount;
    assert.equal(groupComparison.stockSheetManifestComparison.status, scenario.expectedManifestStatus, scenario.name);
    assert.equal(groupComparison.stockSheetManifestComparison.counts, null, scenario.name);
    assert.equal(groupComparison.stockSheetManifestComparison.changes, null, scenario.name);
    assert.deepEqual(groupComparison.stockSheetPartCounts, {
      fromPartCount: 0, toPartCount: 0, addedPartCount: 0, removedPartCount: 0, movedPartCount: 0, unchangedPartCount: 0
    }, scenario.name);
    assert.deepEqual(groupComparison.stockSheetPartChanges, [], scenario.name);
    assert.equal(groupComparison.fromStockSheetCostMinor, fromCostMinor, scenario.name);
    assert.equal(groupComparison.toStockSheetCostMinor, toCostMinor, scenario.name);
    assert.equal(groupComparison.stockSheetCostDeltaMinor, expectedCostDeltaMinor, scenario.name);
    assert.equal(groupComparison.fromSheetCount, scenario.from.sheetCount, scenario.name);
    assert.equal(groupComparison.toSheetCount, scenario.to.sheetCount, scenario.name);
    assert.equal(groupComparison.sheetCountDelta, expectedSheetCountDelta, scenario.name);
    assert.equal(groupComparison.categoryDeltasMinor.material, expectedCostDeltaMinor, scenario.name);
    assert.equal(groupComparison.grandTotalDeltaMinor, expectedCostDeltaMinor, scenario.name);
    assert.deepEqual(groupComparison.groupCounts, {
      addedGroupCount: 0, removedGroupCount: 0, changedGroupCount: 1, unchangedGroupCount: 0
    }, scenario.name);
    assert.equal(groupComparison.groupChanges.length, 1, scenario.name);
    const groupChange = groupComparison.groupChanges[0];
    assert.equal(groupChange.type, "changed", scenario.name);
    assert.deepEqual(groupChange.changedFields, ["sheetCount", "pricePerSheetMinor", "stockSheetCostMinor"], scenario.name);
    assert.deepEqual(groupChange.from.sourcePartIds, [], scenario.name);
    assert.deepEqual(groupChange.to.sourcePartIds, [], scenario.name);
    assert.equal(groupChange.from.sheetCount, scenario.from.sheetCount, scenario.name);
    assert.equal(groupChange.to.sheetCount, scenario.to.sheetCount, scenario.name);
    assert.equal(groupChange.from.pricePerSheetMinor, scenario.from.pricePerSheetMinor, scenario.name);
    assert.equal(groupChange.to.pricePerSheetMinor, scenario.to.pricePerSheetMinor, scenario.name);
    assert.equal(groupChange.from.stockSheetCostMinor, fromCostMinor, scenario.name);
    assert.equal(groupChange.to.stockSheetCostMinor, toCostMinor, scenario.name);

    const serialized = serializeProjectQuoteRevisionComparisonFile(result);
    assert.equal(serialized.status, "ready", scenario.name + ": " + serialized.diagnostics.join("; "));
    assert.ok(serialized.json);
    assert.equal(JSON.parse(serialized.json).schemaVersion, 4, scenario.name);
    const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
    assert.equal(parsed.status, "ready", scenario.name + ": " + parsed.diagnostics.join("; "));
    assert.deepEqual(parsed.comparison, comparison, scenario.name);
    assert.equal(parsed.comparison.stockSheetGroupComparison.stockSheetManifestComparison.status, scenario.expectedManifestStatus, scenario.name);
    assert.deepEqual(parsed.comparison.stockSheetGroupComparison.groupChanges[0].to.sourcePartIds, [], scenario.name);
    assert.ok(Object.isFrozen(parsed.comparison.stockSheetGroupComparison.groupChanges[0].to), scenario.name);
    const tamperedCost = JSON.parse(serialized.json);
    tamperedCost.comparison.stockSheetGroupComparison.groupChanges[0].to.stockSheetCostMinor += 1;
    const blockedCost = parseProjectQuoteRevisionComparisonFile(JSON.stringify(tamperedCost));
    assert.equal(blockedCost.status, "blocked", scenario.name);
    assert.equal(blockedCost.file, null, scenario.name);
    assert.equal(blockedCost.comparison, null, scenario.name);
  }
});


test("yield-priced quote assumptions survive immutable revision validation and reject gross-area and quantity tampering", () => {
  const yieldSnapshotResult = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport,
    consumptionPriceTable: [{
      resourceType: "material", resourceId: "mdf-18", unit: "m2",
      unitPriceMinor: 1250, currencyCode: "TRY", sourceReference: "atolye-malzeme-fiyat-listesi"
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
      sourceReference: "atolye-iscilik-tarifesi"
    }],
    consumptionPriceList: snapshotResult.snapshot.consumptionPriceList,
    laborOperationTariffList: snapshotResult.snapshot.laborOperationTariffList,
    materialCostBasis: {
      basis: "net-consumption",
      materialYieldInputs: [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }]
    }
  });
  assert.equal(yieldSnapshotResult.status, "ready", yieldSnapshotResult.diagnostics.join("; "));
  assert.equal(yieldSnapshotResult.snapshot?.materialCostBasis?.schemaVersion, 3);
  const revision = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: yieldSnapshotResult.snapshot }));
  assert.equal(revision.status, "ready", revision.diagnostics.join("; "));
  const savedYield = revision.revision?.pricingSnapshot.materialCostBasis?.materialYield;
  assert.ok(savedYield);
  assert.equal(savedYield.inputs[0].yieldPercent, 80);
  assert.ok(Object.isFrozen(savedYield));
  assert.ok(Object.isFrozen(savedYield.summary.lines));

  const secondRevision = createProjectQuoteRevision(createFirstRevision({
    revisionId: "quote-r2",
    revisionNumber: 2,
    createdAt: "2026-11-17T11:00:00Z",
    previousRevision: {
      projectId: "project-42",
      revisionId: "quote-r1",
      revisionNumber: 1,
      createdAt: "2026-11-17T10:00:00Z"
    },
    pricingSnapshot: yieldSnapshotResult.snapshot
  }));
  assert.equal(secondRevision.status, "ready", secondRevision.diagnostics.join("; "));
  const sourceMapComparison = compareProjectQuoteRevisionSourceMaps({
    projectId: "project-42",
    revisions: [revision.revision, secondRevision.revision]
  }, "quote-r1", "quote-r2");
  assert.equal(sourceMapComparison.status, "ready", sourceMapComparison.diagnostics.join("; "));
  const sourceMapFile = serializeProjectQuoteRevisionSourceMapComparisonFile(sourceMapComparison);
  assert.equal(sourceMapFile.status, "ready", sourceMapFile.diagnostics.join("; "));
  assert.ok(sourceMapFile.json);
  const parsedSourceMap = parseProjectQuoteRevisionSourceMapComparisonFile(sourceMapFile.json);
  assert.equal(parsedSourceMap.status, "ready", parsedSourceMap.diagnostics.join("; "));
  assert.equal(parsedSourceMap.comparison.stockSheetManifestComparison.from.materialCostBasisSchemaVersion, 3);
  assert.equal(parsedSourceMap.comparison.stockSheetManifestComparison.to.materialCostBasisSchemaVersion, 3);

  const tampered = structuredClone(yieldSnapshotResult.snapshot);
  tampered.materialCostBasis.materialYield.summary.lines[0].grossAreaM2 += 0.1;
  const rejected = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: tampered }));
  assert.equal(rejected.status, "blocked");
  assert.match(rejected.diagnostics.join(" "), /brüt alan|verim|snapshot/i);

  const tamperedQuantity = structuredClone(yieldSnapshotResult.snapshot);
  const quantityLine = tamperedQuantity.materialCostBasis.materialYield.summary.lines[0];
  quantityLine.totalQuantity = quantityLine.partIds.length - 1;
  const rejectedQuantity = createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: tamperedQuantity }));
  assert.equal(rejectedQuantity.status, "blocked");
  assert.match(rejectedQuantity.diagnostics.join(" "), /adedi|adet|quantity|miktar/i);
});

test("DOM-394: fırlatan ve iptal edilmiş Proxy revizyon girdileri ham mesaj sızdırmadan atomik bloklanır", () => {
  const secret = "DOM394_GIZLI_PROXY_MESAJI";
  const ownKeysProxy = (target) => new Proxy(target, {
    ownKeys() {
      throw new Error(secret);
    }
  });
  const descriptorProxy = (target) => new Proxy(target, {
    getOwnPropertyDescriptor() {
      throw new Error(secret);
    }
  });
  const assertBlockedWithoutLeak = (result, expectedDiagnostic) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.diagnostics.length, 1);
    assert.equal(result.diagnostics[0], expectedDiagnostic);
    const joined = result.diagnostics.join("\n");
    assert.equal(joined.includes(secret), false);
    assert.equal(joined.includes("IsArray"), false);
    assert.equal(joined.includes("revoked"), false);
  };

  const createResult = createProjectQuoteRevision(ownKeysProxy(createFirstRevision()));
  // DOM-450: the outermost revision-input clone now surfaces its registered
  // label diagnostic instead of collapsing to the whole-revision generic.
  assertBlockedWithoutLeak(createResult, "Teklif revizyon girdisi güvenli biçimde incelenemedi.");
  assert.equal(createResult.revision, null);

  const revokedRevision = Proxy.revocable(createFirstRevision(), {});
  revokedRevision.revoke();
  const revokedResult = createProjectQuoteRevision(revokedRevision.proxy);
  assertBlockedWithoutLeak(revokedResult, "Teklif revizyon girdisi güvenli biçimde incelenemedi.");
  assert.equal(revokedResult.revision, null);

  const historyInput = { projectId: "project-42", revisions: [] };
  const validateResult = validateProjectQuoteRevisionHistory(ownKeysProxy(historyInput));
  // DOM-450: the outermost history-input clone surfaces its registered label.
  assertBlockedWithoutLeak(validateResult, "Teklif revizyon geçmişi girdisi güvenli biçimde incelenemedi.");
  assert.equal(validateResult.history, null);

  const capacityBlocker = getProjectQuoteRevisionAppendCapacityBlocker(descriptorProxy(historyInput));
  assert.equal(capacityBlocker, "Teklif revizyon geçmişi kapasitesi güvenli biçimde incelenemedi.");
  assert.equal(capacityBlocker.includes(secret), false);

  const appendResult = appendProjectQuoteRevision(descriptorProxy(historyInput), createFirstRevision());
  assertBlockedWithoutLeak(appendResult, "Teklif revizyon geçmişi kapasitesi güvenli biçimde incelenemedi.");
  assert.equal(appendResult.history, null);

  const compareResult = compareProjectQuoteRevisions(ownKeysProxy(historyInput), "quote-r1", "quote-r2");
  // DOM-450: the comparison propagates the history-input label diagnostic
  // from validateProjectQuoteRevisionHistory instead of its whole generic.
  assertBlockedWithoutLeak(compareResult, "Teklif revizyon geçmişi girdisi güvenli biçimde incelenemedi.");
  assert.equal(compareResult.comparison, null);

  const denseRevisionInput = createFirstRevision();
  const denseBefore = JSON.stringify(denseRevisionInput);
  const ready = createProjectQuoteRevision(denseRevisionInput);
  assert.equal(ready.status, "ready", ready.diagnostics.join("; "));
  assert.equal(ready.revision?.projectId, "project-42");
  assert.equal(ready.revision?.revisionNumber, 1);
  assert.equal(
    ready.revision?.pricingSnapshot.quoteSummary.costSummary?.grandTotalMinor,
    snapshotResult.snapshot?.quoteSummary.costSummary?.grandTotalMinor
  );
  assert.equal(JSON.stringify(denseRevisionInput), denseBefore);
});

test("DOM-410: iptal edilmiş revizyon geçmişi doğrulama ve kalan karşılaştırma/denetim girişlerinden ham mesaj sızdırmadan atomik bloklanır; verim grubu karşılaştırması opak Proxy hatalarını kayıtlı tanıya çevirir", () => {
  const secret = "DOM410_GIZLI_PROXY_MESAJI";
  // DOM-451: the pre-clone history classification now surfaces its registered
  // label diagnostic; every comparison/audit entry propagates it unchanged
  // instead of collapsing a revoked history root to the whole generic.
  const historyGeneric = "Teklif revizyon geçmişi girdisi güvenli biçimde incelenemedi.";
  const assertNoLeak = (text) => {
    assert.equal(text.includes(secret), false);
    assert.equal(text.includes("IsArray"), false);
    assert.equal(text.includes("revoked"), false);
  };
  const assertBlocked = (result, payloadKey) => {
    assert.equal(result.status, "blocked");
    assert.equal(result[payloadKey], null);
    assert.equal(result.diagnostics.length, 1);
    assert.equal(result.diagnostics[0], historyGeneric);
    assertNoLeak(result.diagnostics.join("\n"));
  };

  const revokedHistory = Proxy.revocable({ projectId: "project-42", revisions: [] }, {});
  revokedHistory.revoke();
  assertBlocked(validateProjectQuoteRevisionHistory(revokedHistory.proxy), "history");
  assertBlocked(compareProjectQuoteRevisions(revokedHistory.proxy, "quote-r1", "quote-r2"), "comparison");
  assertBlocked(
    compareProjectQuoteRevisionStockSheetGroups(revokedHistory.proxy, "quote-r1", "quote-r2"),
    "comparison"
  );
  assertBlocked(calculateProjectQuoteRevisionSourceMapAudit(revokedHistory.proxy), "audit");
  assertBlocked(calculateProjectQuoteRevisionSourceIntegrityAudit(revokedHistory.proxy), "audit");
  assertBlocked(compareProjectQuoteRevisionSourceMaps(revokedHistory.proxy, "quote-r1", "quote-r2"), "comparison");

  const notObject = validateProjectQuoteRevisionHistory(null);
  assert.equal(notObject.status, "blocked");
  assert.equal(notObject.diagnostics[0], "Teklif revizyon geçmişi geçerli bir nesne olmalıdır.");
  const emptyHistory = validateProjectQuoteRevisionHistory({ projectId: "project-42", revisions: [] });
  assert.equal(emptyHistory.status, "empty", emptyHistory.diagnostics.join("; "));

  const yieldGeneric = "Teklif revizyon verim grubu karşılaştırması güvenli biçimde incelenemedi.";
  const throwingGet = () => new Proxy({}, {
    get() {
      throw new Error(secret);
    }
  });
  const revokedOf = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const yieldSnapshot = (lines) => ({ materialYield: { summary: { lines } } });
  const assertYieldGenericThrow = (fn) => {
    assert.throws(fn, (error) => {
      assert.equal(error.message, yieldGeneric);
      assertNoLeak(error.message);
      return true;
    });
  };
  assertYieldGenericThrow(() => compareProjectQuoteRevisionMaterialYieldGroups(revokedOf({}), null));
  // DOM-425: a get-trap-only Proxy now surfaces only its descriptor view (an
  // empty plain record, exactly like `{}` below) instead of executing the
  // get trap; revoked/ownKeys/descriptor traps still map to the generic.
  assert.deepEqual(compareProjectQuoteRevisionMaterialYieldGroups(throwingGet(), null), []);
  assertYieldGenericThrow(() => compareProjectQuoteRevisionMaterialYieldGroups(yieldSnapshot(revokedOf([])), null));
  assertYieldGenericThrow(() => compareProjectQuoteRevisionMaterialYieldGroups(yieldSnapshot([revokedOf({})]), null));
  assert.throws(
    () => compareProjectQuoteRevisionMaterialYieldGroups(yieldSnapshot([throwingGet()]), null),
    (error) => {
      assert.match(error.message, /Verim karşılaştırma grubu açık malzeme kimliği gerektirir/);
      assertNoLeak(error.message);
      return true;
    }
  );
  assert.throws(
    () => compareProjectQuoteRevisionMaterialYieldGroups(yieldSnapshot([{}]), null),
    /Verim karşılaştırma grubu açık malzeme kimliği gerektirir/
  );

  const fromLine = {
    materialId: "m-mdf",
    material: "MDF 18",
    thicknessMm: 18,
    partIds: ["part-a"],
    netAreaM2: 0.5,
    yieldPercent: 80,
    grossAreaM2: 0.625,
    wasteAreaM2: 0.125,
    totalQuantity: 2
  };
  const toLine = {
    ...fromLine,
    partIds: ["part-a", "part-b"],
    netAreaM2: 0.75,
    grossAreaM2: 0.9375,
    wasteAreaM2: 0.1875,
    totalQuantity: 3
  };
  const fromSnapshot = yieldSnapshot([fromLine]);
  const toSnapshot = yieldSnapshot([toLine]);
  const snapshotsBefore = JSON.stringify({ fromSnapshot, toSnapshot });
  const changes = compareProjectQuoteRevisionMaterialYieldGroups(fromSnapshot, toSnapshot);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].type, "changed");
  assert.equal(changes[0].groupId, "m-mdf@18");
  assert.deepEqual(changes[0].changedFields, ["partIds", "netAreaM2", "grossAreaM2", "wasteAreaM2", "totalQuantity"]);
  assert.equal(changes[0].totalQuantityDelta, 1);
  assert.deepEqual(compareProjectQuoteRevisionMaterialYieldGroups(null, null), []);
  assert.equal(JSON.stringify({ fromSnapshot, toSnapshot }), snapshotsBefore);
});

test("DOM-425: verim grubu karşılaştırması accessor/sparse/genişletilmiş/sınıf/sembol girdileri getter çalıştırmadan reddeder; yoğun geçerli snapshot'lar ve mm/m²/adet kimliği korunur", () => {
  const secret = "DOM425_GIZLI_PROXY_MESAJI";
  let getterRuns = 0;
  const accessor = (value) => ({
    enumerable: true,
    configurable: true,
    get() { getterRuns += 1; return value; }
  });
  const assertZeroGetterThrow = (run, pattern) => {
    getterRuns = 0;
    assert.throws(run, (error) => {
      assert.match(error.message, pattern);
      assert.equal(error.message.includes(secret), false);
      return true;
    });
    assert.equal(getterRuns, 0);
  };
  const baseLine = {
    materialId: "m-mdf",
    material: "MDF 18",
    thicknessMm: 18,
    partIds: ["part-a"],
    netAreaM2: 0.5,
    yieldPercent: 80,
    grossAreaM2: 0.625,
    wasteAreaM2: 0.125,
    totalQuantity: 2
  };
  const snapshot = (lines) => ({
    basis: "net-consumption",
    materialCostBasisSchemaVersion: 2,
    materialYield: { summary: { lines } }
  });

  // Snapshot-level accessor (materialYield) never executes.
  {
    const from = { basis: "net-consumption", materialCostBasisSchemaVersion: 2 };
    Object.defineProperty(from, "materialYield", accessor({ summary: { lines: [baseLine] } }));
    assertZeroGetterThrow(
      () => compareProjectQuoteRevisionMaterialYieldGroups(from, null),
      /own enumerable data property/
    );
  }
  // Line-level accessor identity/mm/quantity fields never execute.
  for (const field of ["materialId", "thicknessMm", "material", "netAreaM2", "totalQuantity"]) {
    const line = { ...baseLine };
    Object.defineProperty(line, field, accessor(baseLine[field]));
    assertZeroGetterThrow(
      () => compareProjectQuoteRevisionMaterialYieldGroups(snapshot([line]), null),
      /own enumerable data property/
    );
  }
  // partIds element accessor never executes.
  {
    const line = { ...baseLine, partIds: ["part-a"] };
    Object.defineProperty(line.partIds, "0", accessor("part-a"));
    assertZeroGetterThrow(
      () => compareProjectQuoteRevisionMaterialYieldGroups(snapshot([line]), snapshot([{ ...baseLine }])),
      /own enumerable data property/
    );
  }
  // Non-enumerable accessor and non-enumerable data fields are rejected unread.
  {
    const line = { ...baseLine };
    Object.defineProperty(line, "material", { enumerable: false, configurable: true, get() { getterRuns += 1; return "MDF 18"; } });
    assertZeroGetterThrow(
      () => compareProjectQuoteRevisionMaterialYieldGroups(snapshot([line]), null),
      /own enumerable data property/
    );
    const hidden = { ...baseLine };
    Object.defineProperty(hidden, "material", { enumerable: false, configurable: true, writable: true, value: "MDF 18" });
    assertZeroGetterThrow(
      () => compareProjectQuoteRevisionMaterialYieldGroups(snapshot([hidden]), null),
      /own enumerable data property/
    );
  }
  // Sparse partIds can no longer masquerade as an unchanged group.
  {
    const fromIds = ["part-a", "part-b"];
    delete fromIds[1];
    assert.throws(
      () => compareProjectQuoteRevisionMaterialYieldGroups(
        snapshot([{ ...baseLine, partIds: fromIds }]),
        snapshot([{ ...baseLine, partIds: ["part-a", "part-b"] }])
      ),
      /yoğun ve ek özelliksiz/
    );
  }
  // Sparse/extended lines and extended partIds lists are rejected.
  {
    const sparseLines = [baseLine, baseLine];
    delete sparseLines[1];
    assert.throws(
      () => compareProjectQuoteRevisionMaterialYieldGroups(snapshot(sparseLines), null),
      /yoğun ve ek özelliksiz/
    );
    const extendedLines = [baseLine];
    extendedLines.extra = true;
    assert.throws(
      () => compareProjectQuoteRevisionMaterialYieldGroups(snapshot(extendedLines), null),
      /yoğun ve ek özelliksiz/
    );
    const extendedIds = ["part-a"];
    extendedIds.extra = true;
    assert.throws(
      () => compareProjectQuoteRevisionMaterialYieldGroups(
        snapshot([{ ...baseLine, partIds: extendedIds }]), null
      ),
      /yoğun ve ek özelliksiz/
    );
  }
  // Class-instance line/snapshot records and symbol-keyed lines are rejected.
  {
    class LineRecord {}
    const line = Object.assign(new LineRecord(), baseLine);
    assert.throws(
      () => compareProjectQuoteRevisionMaterialYieldGroups(snapshot([line]), null),
      /düz JSON nesnesi/
    );
    const symbolLine = { ...baseLine, [Symbol("extra")]: true };
    assert.throws(
      () => compareProjectQuoteRevisionMaterialYieldGroups(snapshot([symbolLine]), null),
      /sembol anahtarı/
    );
  }
  // Cyclic snapshot graph is rejected without unbounded recursion.
  {
    const from = snapshot([baseLine]);
    from.materialYield.summary.self = from;
    assert.throws(
      () => compareProjectQuoteRevisionMaterialYieldGroups(from, null),
      /döngüsel/
    );
  }
  // Throwing ownKeys/descriptor Proxy traps still surface only the generic.
  {
    const throwing = new Proxy(snapshot([baseLine]), {
      ownKeys() { throw new Error(secret); }
    });
    assert.throws(
      () => compareProjectQuoteRevisionMaterialYieldGroups(throwing, null),
      (error) => {
        assert.equal(error.message, "Teklif revizyon verim grubu karşılaştırması güvenli biçimde incelenemedi.");
        assert.equal(error.message.includes(secret), false);
        return true;
      }
    );
  }

  // Dense valid endpoints: materialId + 0.1 mm thickness identity, changed
  // fields, quantity delta and legacy v1 unknown quantity are preserved;
  // sources are not mutated and returned lines are copies.
  const from = snapshot([{ ...baseLine }]);
  const to = snapshot([{ ...baseLine, partIds: ["part-a", "part-b"], netAreaM2: 0.75, totalQuantity: 3 }]);
  const before = JSON.stringify([from, to]);
  const changes = compareProjectQuoteRevisionMaterialYieldGroups(from, to);
  assert.equal(JSON.stringify([from, to]), before);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].type, "changed");
  assert.equal(changes[0].groupId, "m-mdf@18");
  assert.deepEqual(changes[0].changedFields, ["partIds", "netAreaM2", "totalQuantity"]);
  assert.equal(changes[0].totalQuantityDelta, 1);
  assert.notEqual(changes[0].from, from.materialYield.summary.lines[0]);
  assert.deepEqual(changes[0].from, from.materialYield.summary.lines[0]);

  const legacyFrom = snapshot([{ ...baseLine }]);
  delete legacyFrom.materialYield.summary.lines[0].totalQuantity;
  const legacyChanges = compareProjectQuoteRevisionMaterialYieldGroups(
    legacyFrom, snapshot([{ ...baseLine, totalQuantity: 5 }])
  );
  assert.equal(legacyChanges.length, 1);
  assert.deepEqual(legacyChanges[0].changedFields, ["totalQuantityAvailability"]);
  assert.equal(legacyChanges[0].totalQuantityDelta, null);
  assert.deepEqual(compareProjectQuoteRevisionMaterialYieldGroups(null, null), []);
});

test("DOM-446 append revizyon girdisi sınıflandırması revoked Proxy'de ham IsArray hatası sızdırmaz", () => {
  const emptyHistory = { projectId: "project-42", revisions: [] };
  const secret = "DOM446-SECRET-TRAP-MESSAGE";
  const revokedOf = (target) => {
    const revoked = Proxy.revocable(target, {});
    revoked.revoke();
    return revoked.proxy;
  };
  const validRevisionInput = () => ({
    revisionId: "quote-r1",
    createdAt: "2026-11-17T10:00:00Z",
    pricingSnapshot: createSnapshot()
  });
  const assertNoLeak = (result) => {
    const joined = result.diagnostics.join("\n");
    assert.equal(joined.includes(secret), false);
    assert.equal(joined.includes("IsArray"), false);
    assert.equal(joined.includes("revoked"), false);
  };

  // Revoked revision inputs previously escaped appendProjectQuoteRevision as a
  // raw `Cannot perform 'IsArray' ...` TypeError because isRecord ran outside
  // the entry try (local repro on base e9cca23). They now surface the
  // registered revision-input label diagnostic with an atomic blocked result.
  for (const target of [{}, []]) {
    const result = appendProjectQuoteRevision(emptyHistory, revokedOf(target));
    assert.equal(result.status, "blocked");
    assert.equal(result.history, null);
    assert.deepEqual(result.diagnostics, ["Yeni teklif revizyon girdisi güvenli biçimde incelenemedi."]);
    assertNoLeak(result);
  }

  // Dense non-record inputs keep their specific diagnostic.
  for (const dense of ["quote-r1", null, [], 42]) {
    const result = appendProjectQuoteRevision(emptyHistory, dense);
    assert.equal(result.status, "blocked");
    assert.equal(result.history, null);
    assert.deepEqual(result.diagnostics, ["Yeni teklif revizyon girdisi geçerli bir nesne olmalıdır."]);
  }

  // A get-trap-only Proxy around a dense valid revision input appends ready
  // through the descriptor copy with zero get-trap executions.
  let getRuns = 0;
  const getTrapRevision = new Proxy(validRevisionInput(), {
    get(target, key, receiver) {
      getRuns += 1;
      return Reflect.get(target, key, receiver);
    }
  });
  const ready = appendProjectQuoteRevision(emptyHistory, getTrapRevision);
  assert.equal(ready.status, "ready", ready.diagnostics.join("; "));
  assert.equal(ready.history?.revisions.length, 1);
  assert.equal(ready.history?.revisions[0].revisionId, "quote-r1");
  assert.equal(getRuns, 0);

  // Accessor-backed revision input fields block without executing getters.
  let getterRuns = 0;
  const accessorRevision = {};
  Object.defineProperty(accessorRevision, "revisionId", {
    enumerable: true,
    get() { getterRuns += 1; return "quote-r1"; }
  });
  Object.defineProperty(accessorRevision, "createdAt", {
    enumerable: true,
    value: "2026-11-17T10:00:00Z"
  });
  Object.defineProperty(accessorRevision, "pricingSnapshot", {
    enumerable: true,
    value: createSnapshot()
  });
  const accessorResult = appendProjectQuoteRevision(emptyHistory, accessorRevision);
  assert.equal(accessorResult.status, "blocked");
  assert.equal(accessorResult.history, null);
  assert.equal(getterRuns, 0);
  assertNoLeak(accessorResult);

  // Dense valid append remains ready and the source history is unmutated.
  const denseBefore = JSON.stringify(emptyHistory);
  const denseResult = appendProjectQuoteRevision(emptyHistory, validRevisionInput());
  assert.equal(denseResult.status, "ready", denseResult.diagnostics.join("; "));
  assert.equal(denseResult.history?.revisions.length, 1);
  assert.equal(JSON.stringify(emptyHistory), denseBefore);
});

test("DOM-450 cloneRevisionInput en dış kopyaları revoked/opaque girdilerde kayıtlı etiket tanısı üretir", () => {
  const secret = "DOM450-SECRET-TRAP-MESSAGE";
  const createLabel = "Teklif revizyon girdisi güvenli biçimde incelenemedi.";
  const historyLabel = "Teklif revizyon geçmişi girdisi güvenli biçimde incelenemedi.";
  const appendLabel = "Yeni teklif revizyon girdisi güvenli biçimde incelenemedi.";
  const revokedOf = (target) => {
    const revoked = Proxy.revocable(target, {});
    revoked.revoke();
    return revoked.proxy;
  };
  const ownKeysOf = (target) => new Proxy(target, {
    ownKeys() { throw new Error(secret); }
  });
  const assertNoLeak = (result) => {
    const joined = result.diagnostics.join("\n");
    assert.equal(joined.includes(secret), false);
    assert.equal(joined.includes("IsArray"), false);
    assert.equal(joined.includes("revoked"), false);
  };
  const assertBlocked = (result, payloadKey, diagnostic) => {
    assert.equal(result.status, "blocked", result.diagnostics.join("; "));
    assert.equal(result[payloadKey], null);
    assert.deepEqual(result.diagnostics, [diagnostic]);
    assertNoLeak(result);
  };

  // createProjectQuoteRevision: revoked root, throwing-ownKeys root and a
  // revoked nested pricingSnapshot all collapsed to the whole-revision
  // generic on base 68f7e6b (local repro); they now surface the label.
  assertBlocked(createProjectQuoteRevision(revokedOf(createFirstRevision())), "revision", createLabel);
  assertBlocked(createProjectQuoteRevision(ownKeysOf(createFirstRevision())), "revision", createLabel);
  assertBlocked(
    createProjectQuoteRevision(createFirstRevision({ pricingSnapshot: revokedOf(createSnapshot()) })),
    "revision", createLabel
  );

  // validateProjectQuoteRevisionHistory: throwing-ownKeys root, a revoked
  // history entry and a revoked nested snapshot inside an entry.
  const emptyHistory = { projectId: "project-42", revisions: [] };
  assertBlocked(validateProjectQuoteRevisionHistory(ownKeysOf(emptyHistory)), "history", historyLabel);
  assertBlocked(validateProjectQuoteRevisionHistory({ projectId: "project-42", revisions: [revokedOf({})] }), "history", historyLabel);
  assertBlocked(
    validateProjectQuoteRevisionHistory({
      projectId: "project-42",
      revisions: [{ ...createFirstRevision(), pricingSnapshot: revokedOf(createSnapshot()) }]
    }),
    "history", historyLabel
  );

  // appendProjectQuoteRevision: the outermost revision clone previously
  // collapsed nested revoked/throwing snapshots to the history generic.
  const appendInput = (pricingSnapshot) => ({
    revisionId: "quote-r1",
    createdAt: "2026-11-17T10:00:00Z",
    pricingSnapshot
  });
  assertBlocked(appendProjectQuoteRevision(emptyHistory, appendInput(revokedOf(createSnapshot()))), "history", appendLabel);
  assertBlocked(appendProjectQuoteRevision(emptyHistory, appendInput(ownKeysOf(createSnapshot()))), "history", appendLabel);

  // Registered copy diagnostics pass through unchanged with zero getter runs.
  let getterRuns = 0;
  const accessorRevision = createFirstRevision();
  Object.defineProperty(accessorRevision, "revisionId", {
    enumerable: true,
    get() { getterRuns += 1; return "quote-r1"; }
  });
  const accessorResult = createProjectQuoteRevision(accessorRevision);
  assert.equal(accessorResult.status, "blocked");
  assert.equal(accessorResult.revision, null);
  assert.deepEqual(accessorResult.diagnostics, ["Teklif revizyon girdisi JSON dışı nesne alanı içeriyor."]);
  assert.equal(getterRuns, 0);

  const cyclicRevision = createFirstRevision();
  cyclicRevision.self = cyclicRevision;
  assertBlocked(createProjectQuoteRevision(cyclicRevision), "revision", "Teklif revizyon girdisi döngüsel veri içeriyor.");

  // Dense non-record inputs keep their specific diagnostics.
  assertBlocked(createProjectQuoteRevision(null), "revision", "Teklif revizyon girdisi geçerli bir nesne olmalıdır.");
  assertBlocked(validateProjectQuoteRevisionHistory(null), "history", "Teklif revizyon geçmişi geçerli bir nesne olmalıdır.");

  // Get-trap-only Proxies wrap valid descriptor data: every entry serializes
  // ready with zero trap executions and reconciled totals (DOM-447..449).
  let getTraps = 0;
  const getTrapOnly = (target) => new Proxy(target, {
    get(t, key, receiver) { getTraps += 1; return Reflect.get(t, key, receiver); }
  });
  const getTrapCreate = createProjectQuoteRevision(getTrapOnly(createFirstRevision()));
  assert.equal(getTrapCreate.status, "ready", getTrapCreate.diagnostics.join("; "));
  assert.equal(getTraps, 0);
  assert.equal(
    getTrapCreate.revision?.pricingSnapshot.quoteSummary.costSummary?.grandTotalMinor,
    snapshotResult.snapshot?.quoteSummary.costSummary?.grandTotalMinor
  );

  const validEnvelope = createProjectQuoteRevision(createFirstRevision()).revision;
  const getTrapValidate = validateProjectQuoteRevisionHistory(
    getTrapOnly({ projectId: "project-42", revisions: [validEnvelope] })
  );
  assert.equal(getTrapValidate.status, "ready", getTrapValidate.diagnostics.join("; "));
  assert.equal(getTraps, 0);
  assert.equal(getTrapValidate.history?.revisions.length, 1);
  assert.equal(
    getTrapValidate.history?.revisions[0].pricingSnapshot.quoteSummary.costSummary?.grandTotalMinor,
    snapshotResult.snapshot?.quoteSummary.costSummary?.grandTotalMinor
  );

  const getTrapAppend = appendProjectQuoteRevision(emptyHistory, appendInput(getTrapOnly(createSnapshot())));
  assert.equal(getTrapAppend.status, "ready", getTrapAppend.diagnostics.join("; "));
  assert.equal(getTraps, 0);
  assert.equal(getTrapAppend.history?.revisions.length, 1);

  // Dense valid inputs remain ready and sources are unmutated.
  const denseRevision = createFirstRevision();
  const denseRevisionBefore = JSON.stringify(denseRevision);
  const denseCreate = createProjectQuoteRevision(denseRevision);
  assert.equal(denseCreate.status, "ready", denseCreate.diagnostics.join("; "));
  assert.equal(JSON.stringify(denseRevision), denseRevisionBefore);
  const denseHistoryBefore = JSON.stringify(emptyHistory);
  const denseAppend = appendProjectQuoteRevision(emptyHistory, appendInput(createSnapshot()));
  assert.equal(denseAppend.status, "ready", denseAppend.diagnostics.join("; "));
  assert.equal(JSON.stringify(emptyHistory), denseHistoryBefore);
});

test("DOM-451 validateProjectQuoteRevisionHistory ön-klon sınıflandırması revoked/opaque geçmiş girdisinde kayıtlı etiket tanısı üretir", () => {
  const secret = "DOM451-SECRET-TRAP-MESSAGE";
  const historyLabel = "Teklif revizyon geçmişi girdisi güvenli biçimde incelenemedi.";
  const revokedOf = (target) => {
    const revoked = Proxy.revocable(target, {});
    revoked.revoke();
    return revoked.proxy;
  };
  const descriptorThrowingOf = (target) => new Proxy(target, {
    getOwnPropertyDescriptor() { throw new Error(secret); }
  });
  const assertNoLeak = (result) => {
    const joined = result.diagnostics.join("\n");
    assert.equal(joined.includes(secret), false);
    assert.equal(joined.includes("IsArray"), false);
    assert.equal(joined.includes("revoked"), false);
  };
  const assertBlocked = (result, diagnostic) => {
    assert.equal(result.status, "blocked", result.diagnostics.join("; "));
    assert.equal(result.history, null);
    assert.deepEqual(result.diagnostics, [diagnostic]);
    assertNoLeak(result);
  };

  // Pre-clone classifications previously collapsed to the whole-history
  // generic on base e663a79 (local repro): a revoked history root (raw
  // isRecord), a revoked revisions array (raw Array.isArray inside the
  // capacity check) and a descriptor-throwing history root (raw
  // getOwnPropertyDescriptor inside the capacity check).
  const emptyHistory = { projectId: "project-42", revisions: [] };
  assertBlocked(validateProjectQuoteRevisionHistory(revokedOf({ ...emptyHistory })), historyLabel);
  assertBlocked(validateProjectQuoteRevisionHistory(revokedOf([])), historyLabel);
  assertBlocked(
    validateProjectQuoteRevisionHistory({ projectId: "project-42", revisions: revokedOf([]) }),
    historyLabel
  );
  assertBlocked(validateProjectQuoteRevisionHistory(descriptorThrowingOf({ ...emptyHistory })), historyLabel);
  assertBlocked(
    validateProjectQuoteRevisionHistory({ projectId: "project-42", revisions: descriptorThrowingOf([]) }),
    historyLabel
  );

  // Dense non-record inputs keep their specific diagnostic.
  assertBlocked(validateProjectQuoteRevisionHistory(null), "Teklif revizyon geçmişi geçerli bir nesne olmalıdır.");
  assertBlocked(validateProjectQuoteRevisionHistory("project-42"), "Teklif revizyon geçmişi geçerli bir nesne olmalıdır.");
  assertBlocked(validateProjectQuoteRevisionHistory([]), "Teklif revizyon geçmişi geçerli bir nesne olmalıdır.");

  // The registered excessive-history diagnostic passes through unchanged.
  assertBlocked(
    validateProjectQuoteRevisionHistory({
      projectId: "project-42",
      revisions: new Array(PROJECT_QUOTE_REVISION_HISTORY_MAX_REVISIONS + 1).fill({})
    }),
    "Teklif revizyon geçmişi en fazla " + PROJECT_QUOTE_REVISION_HISTORY_MAX_REVISIONS + " revizyon içerebilir."
  );

  // Accessor-backed inputs keep their registered copy diagnostic with zero
  // getter executions at both the capacity check and the clone.
  let revisionsGetterRuns = 0;
  const accessorHistory = { projectId: "project-42" };
  Object.defineProperty(accessorHistory, "revisions", {
    enumerable: true,
    get() { revisionsGetterRuns += 1; return []; }
  });
  assertBlocked(
    validateProjectQuoteRevisionHistory(accessorHistory),
    "Teklif revizyon girdisi JSON dışı nesne alanı içeriyor."
  );
  assert.equal(revisionsGetterRuns, 0);

  let projectIdGetterRuns = 0;
  const accessorProjectHistory = { revisions: [] };
  Object.defineProperty(accessorProjectHistory, "projectId", {
    enumerable: true,
    get() { projectIdGetterRuns += 1; return "project-42"; }
  });
  assertBlocked(
    validateProjectQuoteRevisionHistory(accessorProjectHistory),
    "Teklif revizyon girdisi JSON dışı nesne alanı içeriyor."
  );
  assert.equal(projectIdGetterRuns, 0);

  // Comparison entries propagate the history-input label diagnostic.
  const comparison = compareProjectQuoteRevisions(revokedOf({ ...emptyHistory }), "quote-r1", "quote-r2");
  assert.equal(comparison.status, "blocked");
  assert.equal(comparison.comparison, null);
  assert.deepEqual(comparison.diagnostics, [historyLabel]);
  assertNoLeak(comparison);

  // Get-trap-only Proxies wrap valid descriptor data: validation completes
  // with zero trap executions and reconciled totals (DOM-442..450 pattern).
  let getTraps = 0;
  const getTrapOnly = (target) => new Proxy(target, {
    get(t, key, receiver) { getTraps += 1; return Reflect.get(t, key, receiver); }
  });
  const getTrapEmpty = validateProjectQuoteRevisionHistory(getTrapOnly({ ...emptyHistory }));
  assert.equal(getTrapEmpty.status, "empty", getTrapEmpty.diagnostics.join("; "));
  assert.equal(getTraps, 0);

  const validEnvelope = createProjectQuoteRevision(createFirstRevision()).revision;
  const getTrapValidate = validateProjectQuoteRevisionHistory(
    getTrapOnly({ projectId: "project-42", revisions: [validEnvelope] })
  );
  assert.equal(getTrapValidate.status, "ready", getTrapValidate.diagnostics.join("; "));
  assert.equal(getTraps, 0);
  assert.equal(getTrapValidate.history?.revisions.length, 1);
  assert.equal(
    getTrapValidate.history?.revisions[0].pricingSnapshot.quoteSummary.costSummary?.grandTotalMinor,
    snapshotResult.snapshot?.quoteSummary.costSummary?.grandTotalMinor
  );

  // Dense valid inputs remain ready and sources are unmutated.
  const denseHistory = { projectId: "project-42", revisions: [createProjectQuoteRevision(createFirstRevision()).revision] };
  const denseHistoryBefore = JSON.stringify(denseHistory);
  const denseValidate = validateProjectQuoteRevisionHistory(denseHistory);
  assert.equal(denseValidate.status, "ready", denseValidate.diagnostics.join("; "));
  assert.equal(denseValidate.history?.revisions.length, 1);
  assert.equal(
    denseValidate.history?.revisions[0].pricingSnapshot.quoteSummary.costSummary?.grandTotalMinor,
    snapshotResult.snapshot?.quoteSummary.costSummary?.grandTotalMinor
  );
  assert.equal(JSON.stringify(denseHistory), denseHistoryBefore);
});
