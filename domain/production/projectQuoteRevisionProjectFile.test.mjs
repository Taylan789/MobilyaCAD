import assert from "node:assert/strict";
import test from "node:test";

import { calculateCabinetProjectProductionWithDiagnostics } from "./projectProduction.ts";
import { createProjectQuotePricingSnapshot } from "./projectQuotePricingSnapshot.ts";
import {
  appendProjectQuoteRevisionToProjectFile,
  importProjectQuoteRevisionHistoryFileIntoProject,
  PROJECT_QUOTE_REVISION_HISTORY_FIELD,
  PROJECT_QUOTE_REVISION_PROJECT_ENVELOPE_MAX_BYTES,
  PROJECT_QUOTE_REVISION_PROJECT_ENVELOPE_MAX_DEPTH,
  readProjectQuoteRevisionHistoryFromProjectFile
} from "./projectQuoteRevisionProjectFile.ts";
import {
  parseProjectQuoteRevisionHistoryFile,
  serializeProjectQuoteRevisionHistoryFile
} from "./projectQuoteRevisionFile.ts";
import {
  calculateProjectQuoteRevisionSourceIntegrityAudit,
  calculateProjectQuoteRevisionSourceMapAudit,
  compareProjectQuoteRevisionSourceMaps,
  compareProjectQuoteRevisionStockSheetGroups,
  compareProjectQuoteRevisions,
  createProjectQuoteRevision
} from "./projectQuoteRevision.ts";

const emptyProduction = calculateCabinetProjectProductionWithDiagnostics({
  schemaVersion: 1,
  furniture: []
});

const snapshotResult = createProjectQuotePricingSnapshot({
  quotedOn: "2026-11-18",
  productionReport: emptyProduction,
  consumptionPriceTable: [],
  workItems: [],
  tariffTable: [],
  consumptionPriceList: null,
  laborOperationTariffList: null,
  quoteAdjustments: [{
    id: "waste-project-file",
    category: "waste",
    description: "Kullanıcı tarafından girilen fire payı",
    quantity: 0.5,
    unit: "m2",
    unitPriceMinor: 1000,
    currencyCode: "TRY",
    sourceReference: "atolye-fire-hesabi:v1"
  }, {
    id: "profit-project-file",
    category: "profit",
    description: "Kullanıcı tarafından girilen teklif kârı",
    quantity: 1,
    unit: "adet",
    unitPriceMinor: 2500,
    currencyCode: "TRY",
    sourceReference: "teklif-kalemleri:rev1"
  }]
});

assert.equal(snapshotResult.status, "ready");
assert.ok(snapshotResult.snapshot);

function createV2Project(overrides = {}) {
  return {
    format: "MobilyaCAD",
    formatVersion: 2,
    projectId: "project-42",
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: [],
    materials: [],
    ...overrides
  };
}

function createRevision(overrides = {}) {
  return {
    revisionId: "quote-r1",
    createdAt: "2026-11-18T01:00:00+03:00",
    pricingSnapshot: structuredClone(snapshotResult.snapshot),
    ...overrides
  };
}

function createStockBasisSnapshot() {
  const snapshot = structuredClone(snapshotResult.snapshot);
  const baseCost = snapshot.quoteSummary.costSummary;
  assert.ok(baseCost);
  const panelCost = 12500;
  snapshot.schemaVersion = 2;
  snapshot.materialCostBasis = {
    schemaVersion: 2,
    basis: "stock-sheet-purchase",
    currencyCode: "TRY",
    panelMaterialCostMinor: panelCost,
    edgeBandingCostMinor: 0,
    materialCategoryTotalMinor: panelCost,
    categoryTotalsMinor: {
      ...baseCost.categoryTotalsMinor,
      material: panelCost
    },
    grandTotalMinor: baseCost.grandTotalMinor + panelCost,
    materialSourceCount: 1,
    sourcePartIds: ["part-a"],
    stockSheetGroups: [{
      groupId: JSON.stringify(["mdf-18", 180]),
      materialId: "mdf-18",
      thicknessMm: 18,
      sourcePartIds: ["part-a"],
      sheetCount: 1,
      pricePerSheetMinor: panelCost,
      stockSheetCostMinor: panelCost,
      currencyCode: "TRY",
      sourceReference: "stock-sheet-price:v1"
    }]
  };
  return snapshot;
}


function createRollSnapshot() {
  const snapshot = structuredClone(snapshotResult.snapshot);
  snapshot.consumptionPriceList = {
    catalogId: "workshop-materials",
    version: "2026-11",
    effectiveFrom: "2026-11-01",
    effectiveTo: "2026-11-30"
  };
  const quoteSummary = snapshot.quoteSummary;
  const costSummary = quoteSummary.costSummary;
  assert.ok(costSummary);
  const lineTotalMinor = 30000;
  const line = {
    id: "edge-roll-pvc-a",
    category: "material",
    description: "PVC rulo satın alımı",
    quantity: 2,
    unit: "rulo",
    unitPriceMinor: 15000,
    lineTotalMinor,
    currencyCode: "TRY",
    sourceReference: "roll-prices:v1"
  };
  costSummary.lines.push(line);
  costSummary.lineCount = costSummary.lines.length;
  costSummary.categoryTotalsMinor.material += lineTotalMinor;
  costSummary.grandTotalMinor += lineTotalMinor;
  quoteSummary.requiredLineCount += 1;
  quoteSummary.pricedLineCount += 1;
  quoteSummary.lineSources.push({
    costLineId: line.id,
    sourceType: "production-consumption",
    sourceId: line.id,
    sourcePartIds: ["part-a", "part-b"],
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

test("JSON v1 geçmiş alanı olmadan legacy kalır ve v1'e append engellenir", () => {
  const legacy = {
    format: "MobilyaCAD",
    formatVersion: 1,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: []
  };

  const read = readProjectQuoteRevisionHistoryFromProjectFile(legacy);
  const append = appendProjectQuoteRevisionToProjectFile(legacy, createRevision());

  assert.equal(read.status, "legacy");
  assert.equal(read.history, null);
  assert.equal(append.status, "blocked");
  assert.equal(append.project, null);
  assert.equal(PROJECT_QUOTE_REVISION_HISTORY_FIELD in legacy, false);
});

test("JSON v1 içine quoteRevisionHistory yazılmışsa sessiz veri kaybını önlemek için bloklanır", () => {
  const legacyWithExtension = {
    format: "MobilyaCAD",
    formatVersion: 1,
    quoteRevisionHistory: { schemaVersion: 1, projectId: "project-42", revisions: [] }
  };

  const result = readProjectQuoteRevisionHistoryFromProjectFile(legacyWithExtension);

  assert.equal(result.status, "blocked");
  assert.match(result.diagnostics[0], /JSON v1 quoteRevisionHistory alanını desteklemez/);
});

test("JSON v2 uzantısı bulunmadığında proje kimliğiyle boş geçmiş verir", () => {
  const project = createV2Project();
  const result = readProjectQuoteRevisionHistoryFromProjectFile(project);

  assert.equal(result.status, "empty");
  assert.equal(result.projectId, "project-42");
  assert.deepEqual(result.history, {
    schemaVersion: 1,
    projectId: "project-42",
    revisions: []
  });
  assert.equal(PROJECT_QUOTE_REVISION_HISTORY_FIELD in project, false);
});

test("ilk revizyon v2 proje dosyasına eklenir, input değiştirilmez ve tekrar okunabilir", () => {
  const project = createV2Project();
  const result = appendProjectQuoteRevisionToProjectFile(project, createRevision());

  assert.equal(result.status, "ready");
  assert.ok(result.project);
  assert.equal(result.history?.revisions.length, 1);
  assert.equal(result.history?.revisions[0].revisionId, "quote-r1");
  assert.equal(PROJECT_QUOTE_REVISION_HISTORY_FIELD in project, false);
  assert.notEqual(result.project, project);

  const read = readProjectQuoteRevisionHistoryFromProjectFile(result.project);
  assert.equal(read.status, "ready");
  assert.equal(read.history?.revisions[0].previousRevisionId, null);
  assert.equal(read.history?.revisions[0].revisionNumber, 1);
  assert.ok(Object.isFrozen(read.history));
});

test("fire ve kâr satırlarının kaynak izi JSON v2 proje geçmişi round-trip'inde korunur", () => {
  const result = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(result.status, "ready");
  assert.ok(result.project);

  const read = readProjectQuoteRevisionHistoryFromProjectFile(result.project);
  assert.equal(read.status, "ready");
  const revision = read.history?.revisions[0];
  assert.ok(revision);
  assert.equal(revision.sourceIntegrityVersion, 1);

  const quoteSummary = revision.pricingSnapshot.quoteSummary;
  const costSummary = quoteSummary.costSummary;
  assert.ok(costSummary);
  assert.equal(costSummary.categoryTotalsMinor.waste, 500);
  assert.equal(costSummary.categoryTotalsMinor.profit, 2500);
  assert.equal(costSummary.grandTotalMinor, 3000);

  assert.deepEqual(costSummary.lines.map((line) => ({
    id: line.id,
    category: line.category,
    quantity: line.quantity,
    unit: line.unit,
    unitPriceMinor: line.unitPriceMinor,
    lineTotalMinor: line.lineTotalMinor,
    currencyCode: line.currencyCode,
    sourceReference: line.sourceReference
  })), [
    {
      id: "adjustment-0001",
      category: "waste",
      quantity: 0.5,
      unit: "m2",
      unitPriceMinor: 1000,
      lineTotalMinor: 500,
      currencyCode: "TRY",
      sourceReference: "atolye-fire-hesabi:v1"
    },
    {
      id: "adjustment-0002",
      category: "profit",
      quantity: 1,
      unit: "adet",
      unitPriceMinor: 2500,
      lineTotalMinor: 2500,
      currencyCode: "TRY",
      sourceReference: "teklif-kalemleri:rev1"
    }
  ]);
  assert.deepEqual(quoteSummary.lineSources, [
    {
      costLineId: "adjustment-0001",
      sourceType: "quote-adjustment",
      sourceId: "waste-project-file"
    },
    {
      costLineId: "adjustment-0002",
      sourceType: "quote-adjustment",
      sourceId: "profit-project-file"
    }
  ]);
});

test("ikinci revizyon önceki kayda bağlanır ve eski proje snapshot'ı değişmez", () => {
  const first = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(first.status, "ready");
  assert.ok(first.project);

  const second = appendProjectQuoteRevisionToProjectFile(first.project, createRevision({
    revisionId: "quote-r2",
    createdAt: "2026-11-18T02:00:00+03:00"
  }));

  assert.equal(second.status, "ready");
  assert.equal(second.history?.revisions.length, 2);
  assert.equal(second.history?.revisions[1].revisionNumber, 2);
  assert.equal(second.history?.revisions[1].previousRevisionId, "quote-r1");
  assert.equal(first.history?.revisions.length, 1);
});

test("proje ve geçmiş kimlikleri farklıysa geçmiş okunmaz ve append yapılmaz", () => {
  const project = createV2Project({
    quoteRevisionHistory: {
      schemaVersion: 1,
      projectId: "another-project",
      revisions: []
    }
  });

  const read = readProjectQuoteRevisionHistoryFromProjectFile(project);
  const append = appendProjectQuoteRevisionToProjectFile(project, createRevision());

  assert.equal(read.status, "blocked");
  assert.match(read.diagnostics[0], /projectId değeri.*eşleşmelidir/);
  assert.equal(append.status, "blocked");
  assert.equal(append.project, null);
});

test("bozuk veya desteklenmeyen geçmişte kısmi proje sonucu döndürülmez", () => {
  const project = createV2Project({
    quoteRevisionHistory: { schemaVersion: 1, projectId: "project-42", revisions: [{}] }
  });

  const read = readProjectQuoteRevisionHistoryFromProjectFile(project);
  const append = appendProjectQuoteRevisionToProjectFile(project, createRevision());

  assert.equal(read.status, "blocked");
  assert.equal(read.history, null);
  assert.equal(append.status, "blocked");
  assert.equal(append.project, null);
});

test("DOM-288 project JSON v2 restore rejects duplicate IDs and broken revision chains before append while preserving unknown envelope metadata", () => {
  const originalProject = createV2Project({
    metadata: {
      owner: "workshop",
      nested: { label: "keep", flags: ["alpha", "beta"] }
    },
    vendorExtension: { name: "custom", version: 3 }
  });
  Object.defineProperty(originalProject, "__proto__", {
    value: { envelopeMarker: "preserved" },
    enumerable: true,
    configurable: true,
    writable: true
  });
  const originalProjectJson = JSON.stringify(originalProject);

  const first = appendProjectQuoteRevisionToProjectFile(originalProject, createRevision({
    revisionId: "dom-288-r1",
    createdAt: "2026-12-01T00:30:00+03:00"
  }));
  assert.equal(first.status, "ready", first.diagnostics.join(" | "));
  assert.ok(first.project);
  const firstProjectJson = JSON.stringify(first.project);

  const second = appendProjectQuoteRevisionToProjectFile(first.project, createRevision({
    revisionId: "dom-288-r2",
    createdAt: "2026-12-01T01:30:00+03:00"
  }));
  assert.equal(second.status, "ready", second.diagnostics.join(" | "));
  assert.ok(second.project);
  assert.equal(JSON.stringify(originalProject), originalProjectJson);
  assert.equal(JSON.stringify(first.project), firstProjectJson);

  const savedProjectJson = JSON.stringify(second.project);
  const malformedCases = [
    {
      name: "duplicate revision ID",
      diagnostic: /revisionId değerleri benzersiz/,
      mutate(history) {
        history.revisions[1].revisionId = history.revisions[0].revisionId;
      }
    },
    {
      name: "broken previous revision link",
      diagnostic: /previousRevisionId alanı önceki kayıtla kesintisiz/,
      mutate(history) {
        history.revisions[1].previousRevisionId = "missing-revision";
      }
    }
  ];

  for (const malformedCase of malformedCases) {
    const restored = JSON.parse(savedProjectJson);
    malformedCase.mutate(restored[PROJECT_QUOTE_REVISION_HISTORY_FIELD]);
    const restoredBefore = JSON.stringify(restored);

    const read = readProjectQuoteRevisionHistoryFromProjectFile(restored);
    assert.equal(read.status, "blocked", malformedCase.name);
    assert.equal(read.history, null, malformedCase.name);
    assert.match(read.diagnostics.join(" | "), malformedCase.diagnostic, malformedCase.name);

    const append = appendProjectQuoteRevisionToProjectFile(restored, createRevision({
      revisionId: "dom-288-r3",
      createdAt: "2026-12-01T02:30:00+03:00"
    }));
    assert.equal(append.status, "blocked", malformedCase.name);
    assert.equal(append.project, null, malformedCase.name);
    assert.equal(append.history, null, malformedCase.name);
    assert.match(append.diagnostics.join(" | "), malformedCase.diagnostic, malformedCase.name);

    assert.equal(JSON.stringify(restored), restoredBefore, malformedCase.name);
    assert.deepEqual(restored.metadata, {
      owner: "workshop",
      nested: { label: "keep", flags: ["alpha", "beta"] }
    });
    assert.deepEqual(restored.vendorExtension, { name: "custom", version: 3 });
    const prototypeData = Object.getOwnPropertyDescriptor(restored, "__proto__");
    assert.ok(prototypeData);
    assert.equal("value" in prototypeData, true);
    assert.deepEqual(prototypeData.value, { envelopeMarker: "preserved" });
    assert.equal(Object.getPrototypeOf(restored), Object.prototype);
  }

  assert.equal(({}).envelopeMarker, undefined);
});

test("DOM-289 project JSON v2 restore rejects unsupported history/revision schemas and unknown revision fields while preserving envelope metadata", () => {
  const sourceProject = createV2Project({
    metadata: { owner: "workshop", custom: { label: "preserve" } },
    vendorExtension: { name: "custom", version: 4 }
  });
  Object.defineProperty(sourceProject, "__proto__", {
    value: { envelopeMarker: "preserved" },
    enumerable: true,
    configurable: true,
    writable: true
  });

  const first = appendProjectQuoteRevisionToProjectFile(sourceProject, createRevision({
    revisionId: "dom-289-r1",
    createdAt: "2026-12-01T02:30:00+03:00"
  }));
  assert.equal(first.status, "ready", first.diagnostics.join(" | "));
  assert.ok(first.project);

  const second = appendProjectQuoteRevisionToProjectFile(first.project, createRevision({
    revisionId: "dom-289-r2",
    createdAt: "2026-12-01T03:30:00+03:00"
  }));
  assert.equal(second.status, "ready", second.diagnostics.join(" | "));
  assert.ok(second.project);

  const savedProjectJson = JSON.stringify(second.project);
  const malformedCases = [
    { name: "unsupported history schema version", diagnostic: /desteklenen şema sürümünü kullanmalıdır/, mutate(history) { history.schemaVersion = 2; } },
    { name: "unsupported revision schema version", diagnostic: /desteklenen revizyon şemasını kullanmalıdır/, mutate(history) { history.revisions[0].schemaVersion = 2; } },
    { name: "unknown revision field", diagnostic: /desteklenmeyen alan içeriyor: futureRevisionField/, mutate(history) { history.revisions[0].futureRevisionField = { source: "future-module:v1" }; } }
  ];

  for (const malformedCase of malformedCases) {
    const restored = JSON.parse(savedProjectJson);
    malformedCase.mutate(restored[PROJECT_QUOTE_REVISION_HISTORY_FIELD]);
    const restoredBefore = JSON.stringify(restored);
    const read = readProjectQuoteRevisionHistoryFromProjectFile(restored);
    assert.equal(read.status, "blocked", malformedCase.name);
    assert.equal(read.history, null, malformedCase.name);
    assert.match(read.diagnostics.join(" | "), malformedCase.diagnostic, malformedCase.name);
    const append = appendProjectQuoteRevisionToProjectFile(restored, createRevision({
      revisionId: "dom-289-r3",
      createdAt: "2026-12-01T04:30:00+03:00"
    }));
    assert.equal(append.status, "blocked", malformedCase.name);
    assert.equal(append.project, null, malformedCase.name);
    assert.equal(append.history, null, malformedCase.name);
    assert.match(append.diagnostics.join(" | "), malformedCase.diagnostic, malformedCase.name);
    assert.equal(JSON.stringify(restored), restoredBefore, malformedCase.name);
    assert.deepEqual(restored.metadata, { owner: "workshop", custom: { label: "preserve" } });
    assert.deepEqual(restored.vendorExtension, { name: "custom", version: 4 });
    const prototypeData = Object.getOwnPropertyDescriptor(restored, "__proto__");
    assert.ok(prototypeData);
    assert.equal("value" in prototypeData, true);
    assert.deepEqual(prototypeData.value, { envelopeMarker: "preserved" });
    assert.equal(Object.getPrototypeOf(restored), Object.prototype);
  }

  const versionlessLegacy = JSON.parse(savedProjectJson);
  delete versionlessLegacy[PROJECT_QUOTE_REVISION_HISTORY_FIELD].schemaVersion;
  const legacyRead = readProjectQuoteRevisionHistoryFromProjectFile(versionlessLegacy);
  assert.equal(legacyRead.status, "ready", legacyRead.diagnostics.join(" | "));
  assert.equal(legacyRead.history?.revisions.length, 2);
});


test("DOM-290 standalone history import rejects unsupported versions and unknown keys atomically", () => {
  const sourceProject = createV2Project();
  const sourceAppend = appendProjectQuoteRevisionToProjectFile(sourceProject, createRevision({
    revisionId: "dom-290-r1",
    createdAt: "2026-12-01T06:00:00+03:00"
  }));
  assert.equal(sourceAppend.status, "ready", sourceAppend.diagnostics.join(" | "));
  assert.ok(sourceAppend.history);

  const standalone = serializeProjectQuoteRevisionHistoryFile(sourceAppend.history);
  assert.equal(standalone.status, "ready", standalone.diagnostics.join(" | "));
  assert.ok(standalone.json);
  const validFile = JSON.parse(standalone.json);
  const malformedCases = [
    {
      name: "unsupported standalone file schema version",
      diagnostic: /Desteklenmeyen teklif revizyon geçmişi dosya sürümü/,
      mutate(file) { file.schemaVersion = 2; }
    },
    {
      name: "unknown standalone envelope field",
      diagnostic: /desteklenmeyen alan: futureEnvelopeField/,
      mutate(file) { file.futureEnvelopeField = { producer: "future-module:v1" }; }
    },
    {
      name: "unsupported embedded history schema version",
      diagnostic: /desteklenen şema sürümünü kullanmalıdır/,
      mutate(file) { file.history.schemaVersion = 2; }
    },
    {
      name: "unsupported embedded revision schema version",
      diagnostic: /desteklenen revizyon şemasını kullanmalıdır/,
      mutate(file) { file.history.revisions[0].schemaVersion = 2; }
    },
    {
      name: "unknown embedded revision field",
      diagnostic: /desteklenmeyen alan içeriyor: futureRevisionField/,
      mutate(file) { file.history.revisions[0].futureRevisionField = { producer: "future-module:v1" }; }
    }
  ];

  for (const malformedCase of malformedCases) {
    const malformedFile = structuredClone(validFile);
    malformedCase.mutate(malformedFile);
    const malformedJson = JSON.stringify(malformedFile);

    const parsed = parseProjectQuoteRevisionHistoryFile(malformedJson);
    assert.equal(parsed.status, "blocked", malformedCase.name);
    assert.equal(parsed.history, null, malformedCase.name);
    assert.match(parsed.diagnostics.join(" | "), malformedCase.diagnostic, malformedCase.name);

    const target = createV2Project({
      metadata: { owner: "workshop", custom: { label: "preserve" } },
      vendorExtension: { name: "custom", version: 5 }
    });
    Object.defineProperty(target, "__proto__", {
      value: { envelopeMarker: "dom-290-preserved" },
      enumerable: true,
      configurable: true,
      writable: true
    });
    const targetBefore = JSON.stringify(target);

    const imported = importProjectQuoteRevisionHistoryFileIntoProject(target, malformedJson);
    assert.equal(imported.status, "blocked", malformedCase.name);
    assert.equal(imported.project, null, malformedCase.name);
    assert.equal(imported.history, null, malformedCase.name);
    assert.match(imported.diagnostics.join(" | "), malformedCase.diagnostic, malformedCase.name);
    assert.equal(JSON.stringify(target), targetBefore, malformedCase.name);
    assert.equal(Object.hasOwn(target, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false, malformedCase.name);
    assert.deepEqual(target.metadata, { owner: "workshop", custom: { label: "preserve" } });
    assert.deepEqual(target.vendorExtension, { name: "custom", version: 5 });

    const prototypeData = Object.getOwnPropertyDescriptor(target, "__proto__");
    assert.ok(prototypeData);
    assert.equal("value" in prototypeData, true);
    assert.deepEqual(prototypeData.value, { envelopeMarker: "dom-290-preserved" });
    assert.equal(Object.getPrototypeOf(target), Object.prototype);
    assert.equal(({}).envelopeMarker, undefined);
  }
});


test("v2 kararlı projectId olmadan ve desteklenmeyen proje sürümleriyle kullanılamaz", () => {
  const missingId = readProjectQuoteRevisionHistoryFromProjectFile(createV2Project({
    projectId: undefined
  }));
  const unsupported = readProjectQuoteRevisionHistoryFromProjectFile(createV2Project({
    formatVersion: 3
  }));

  assert.equal(missingId.status, "blocked");
  assert.match(missingId.diagnostics[0], /kararlı ve geçerli projectId/);
  assert.equal(unsupported.status, "blocked");
  assert.match(unsupported.diagnostics[0], /yalnızca MobilyaCAD proje JSON v1 veya v2/);
});

test("yinelenen revizyon kimliği veya geçersiz snapshot append'i bloklar ve kaynak projeyi korur", () => {
  const first = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(first.status, "ready");
  assert.ok(first.project);

  const duplicate = appendProjectQuoteRevisionToProjectFile(
    first.project,
    createRevision({ revisionId: "quote-r1", createdAt: "2026-11-18T02:00:00+03:00" })
  );
  const invalidSnapshot = appendProjectQuoteRevisionToProjectFile(
    first.project,
    createRevision({ revisionId: "quote-r2", pricingSnapshot: {} })
  );

  assert.equal(duplicate.status, "blocked");
  assert.equal(duplicate.project, null);
  assert.equal(invalidSnapshot.status, "blocked");
  assert.equal(invalidSnapshot.project, null);
  assert.equal(first.history?.revisions.length, 1);
});
test("roll purchase metadata survives JSON v2 quote-history append/read round-trip", () => {
  const result = appendProjectQuoteRevisionToProjectFile(
    createV2Project(),
    createRevision({ pricingSnapshot: createRollSnapshot() })
  );
  assert.equal(result.status, "ready", result.diagnostics.join(" | "));
  assert.ok(result.project);

  const read = readProjectQuoteRevisionHistoryFromProjectFile(result.project);
  assert.equal(read.status, "ready");
  const revision = read.history?.revisions[0];
  assert.ok(revision);
  const summary = revision.pricingSnapshot.quoteSummary;
  const rollLine = summary.costSummary.lines.find(line => line.unit === "rulo");
  const rollSource = summary.lineSources.find(source => source.unit === "rulo");
  assert.ok(rollLine);
  assert.ok(rollSource);
  assert.equal(rollLine.quantity, 2);
  assert.equal(rollLine.unitPriceMinor, 15000);
  assert.equal(rollLine.lineTotalMinor, 30000);
  assert.equal(rollSource.rollCount, 2);
  assert.equal(rollSource.rollLengthMm, 100000);
  assert.equal(rollSource.purchasedLengthMm, 200000);
  assert.deepEqual(rollSource.sourcePartIds, ["part-a", "part-b"]);
  assert.deepEqual(rollSource.furnitureIds, ["cabinet-a"]);
  assert.equal(rollSource.planSourceReference, "roll-spec:v1");
  assert.equal(rollSource.priceSourceReference, "roll-prices:v1");
});

test("standalone revision history imports into an empty matching v2 project without mutating either input", () => {
  const source = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(source.status, "ready");
  assert.ok(source.history);
  const serialized = serializeProjectQuoteRevisionHistoryFile(source.history);
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);

  const target = createV2Project();
  const targetBefore = structuredClone(target);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(target, serialized.json);

  assert.equal(imported.status, "ready", imported.diagnostics.join(" | "));
  assert.ok(imported.project);
  assert.ok(imported.history);
  assert.deepEqual(imported.history, source.history);
  assert.deepEqual(imported.project.quoteRevisionHistory, source.history);
  assert.deepEqual(target, targetBefore);
  assert.equal(PROJECT_QUOTE_REVISION_HISTORY_FIELD in target, false);
  assert.equal(imported.history.revisions[0].previousRevisionId, null);
  const read = readProjectQuoteRevisionHistoryFromProjectFile(imported.project);
  assert.equal(read.status, "ready");
  assert.deepEqual(read.history, source.history);
});

test("standalone history import rejects a foreign projectId and leaves the target unchanged", () => {
  const source = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.ok(source.history);
  const serialized = serializeProjectQuoteRevisionHistoryFile(source.history);
  assert.ok(serialized.json);
  const target = createV2Project({ projectId: "different-project" });
  const before = structuredClone(target);

  const result = importProjectQuoteRevisionHistoryFileIntoProject(target, serialized.json);

  assert.equal(result.status, "blocked");
  assert.equal(result.project, null);
  assert.match(result.diagnostics.join(" | "), /projectId değeri.*eşleşmelidir/);
  assert.deepEqual(target, before);
});

test("standalone history import never overwrites an existing non-empty project history", () => {
  const targetHistory = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.ok(targetHistory.project);
  const incoming = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision({
    revisionId: "incoming-r1"
  }));
  assert.ok(incoming.history);
  const serialized = serializeProjectQuoteRevisionHistoryFile(incoming.history);
  assert.ok(serialized.json);
  const targetBefore = structuredClone(targetHistory.project);

  const result = importProjectQuoteRevisionHistoryFileIntoProject(targetHistory.project, serialized.json);

  assert.equal(result.status, "blocked");
  assert.equal(result.project, null);
  assert.match(result.diagnostics.join(" | "), /sessizce değiştiremez/);
  assert.deepEqual(targetHistory.project, targetBefore);
  assert.equal(targetHistory.history?.revisions.length, 1);
});

test("standalone history import rejects malformed, empty and legacy v1 project inputs", () => {
  const emptyHistory = serializeProjectQuoteRevisionHistoryFile({
    schemaVersion: 1,
    projectId: "project-42",
    revisions: []
  });
  assert.ok(emptyHistory.json);
  const malformed = importProjectQuoteRevisionHistoryFileIntoProject(createV2Project(), "{bad json");
  const empty = importProjectQuoteRevisionHistoryFileIntoProject(createV2Project(), emptyHistory.json);
  const legacy = importProjectQuoteRevisionHistoryFileIntoProject({
    format: "MobilyaCAD",
    formatVersion: 1,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: []
  }, emptyHistory.json);

  assert.equal(malformed.status, "blocked");
  assert.equal(malformed.project, null);
  assert.match(malformed.diagnostics.join(" | "), /JSON metni|geçerli JSON/);
  assert.equal(empty.status, "blocked");
  assert.equal(empty.project, null);
  assert.match(empty.diagnostics.join(" | "), /Boş teklif revizyon geçmişi/);
  assert.equal(legacy.status, "blocked");
  assert.equal(legacy.project, null);
  assert.match(legacy.diagnostics.join(" | "), /JSON v1 dosyasına aktarılamaz/);
});

// DOM-080 import hardening fixtures: serialized files are mutated only after
// a valid history has been generated, so the importer—not the fixture setup—
// is exercised against adversarial payloads.
function serializeImportFixture(history) {
  const serialized = serializeProjectQuoteRevisionHistoryFile(history);
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);
  return serialized.json;
}

test("standalone import blocks duplicate revision IDs and preserves the target", () => {
  const first = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(first.status, "ready");
  assert.ok(first.project);
  const second = appendProjectQuoteRevisionToProjectFile(first.project, createRevision({
    revisionId: "quote-r2",
    createdAt: "2026-11-18T02:00:00+03:00"
  }));
  assert.equal(second.status, "ready");
  assert.ok(second.history);

  const payload = JSON.parse(serializeImportFixture(second.history));
  payload.history.revisions[1].revisionId = payload.history.revisions[0].revisionId;
  const target = createV2Project();
  const before = structuredClone(target);
  const result = importProjectQuoteRevisionHistoryFileIntoProject(target, JSON.stringify(payload));

  assert.equal(result.status, "blocked");
  assert.equal(result.project, null);
  assert.match(result.diagnostics.join(" | "), /revisionId değerleri benzersiz/);
  assert.deepEqual(target, before);
});

test("standalone import blocks a foreign revision inside a matching history envelope", () => {
  const source = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.ok(source.history);
  const payload = JSON.parse(serializeImportFixture(source.history));
  payload.history.revisions[0].projectId = "foreign-project";
  const target = createV2Project();
  const before = structuredClone(target);
  const result = importProjectQuoteRevisionHistoryFileIntoProject(target, JSON.stringify(payload));

  assert.equal(result.status, "blocked");
  assert.equal(result.project, null);
  assert.match(result.diagnostics.join(" | "), /aynı proje kimliğine ait/);
  assert.deepEqual(target, before);
});

test("standalone import blocks unsupported revision integrity metadata", () => {
  const source = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.ok(source.history);
  const payload = JSON.parse(serializeImportFixture(source.history));
  payload.history.revisions[0].sourceIntegrityVersion = 2;
  const target = createV2Project();
  const before = structuredClone(target);
  const result = importProjectQuoteRevisionHistoryFileIntoProject(target, JSON.stringify(payload));

  assert.equal(result.status, "blocked");
  assert.equal(result.project, null);
  assert.match(result.diagnostics.join(" | "), /sourceIntegrityVersion/);
  assert.deepEqual(target, before);
});

test("standalone import and project restore reject a broken previousRevisionId chain without partial history", () => {
  const first = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(first.status, "ready");
  assert.ok(first.project);
  const second = appendProjectQuoteRevisionToProjectFile(first.project, createRevision({
    revisionId: "quote-r2",
    createdAt: "2026-11-18T02:00:00+03:00"
  }));
  assert.equal(second.status, "ready");
  assert.ok(second.history);

  const payload = JSON.parse(serializeImportFixture(second.history));
  payload.history.revisions[1].previousRevisionId = "unrelated-revision";

  const target = createV2Project();
  const targetBefore = structuredClone(target);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(target, JSON.stringify(payload));
  assert.equal(imported.status, "blocked");
  assert.equal(imported.project, null);
  assert.equal(imported.history, null);
  assert.match(imported.diagnostics.join(" | "), /previousRevisionId alanı.*kesintisiz bir zincir/);
  assert.deepEqual(target, targetBefore);

  const restoreTarget = createV2Project({ quoteRevisionHistory: payload.history });
  const restoreBefore = structuredClone(restoreTarget);
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(restoreTarget);
  assert.equal(restored.status, "blocked");
  assert.equal(restored.history, null);
  assert.match(restored.diagnostics.join(" | "), /previousRevisionId alanı.*kesintisiz bir zincir/);
  assert.deepEqual(restoreTarget, restoreBefore);
});

test("standalone import and project restore reject tampered quote source-line links", () => {
  const first = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(first.status, "ready");
  assert.ok(first.project);
  const second = appendProjectQuoteRevisionToProjectFile(first.project, createRevision({
    revisionId: "quote-r2",
    createdAt: "2026-11-18T02:00:00+03:00"
  }));
  assert.equal(second.status, "ready");
  assert.ok(second.history);

  const payload = JSON.parse(serializeImportFixture(second.history));
  payload.history.revisions[1].pricingSnapshot.quoteSummary.lineSources[0].costLineId = "foreign-cost-line";

  const target = createV2Project();
  const targetBefore = structuredClone(target);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(target, JSON.stringify(payload));
  assert.equal(imported.status, "blocked");
  assert.equal(imported.project, null);
  assert.equal(imported.history, null);
  assert.match(imported.diagnostics.join(" | "), /kaynak eşlemesi maliyet satırı kimliğiyle uyuşmuyor/);
  assert.deepEqual(target, targetBefore);

  const restoreTarget = createV2Project({ quoteRevisionHistory: payload.history });
  const restoreBefore = structuredClone(restoreTarget);
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(restoreTarget);
  assert.equal(restored.status, "blocked");
  assert.equal(restored.history, null);
  assert.match(restored.diagnostics.join(" | "), /kaynak eşlemesi maliyet satırı kimliğiyle uyuşmuyor/);
  assert.deepEqual(restoreTarget, restoreBefore);
});

test("standalone and project-history import block version downgrade payloads", () => {
  const source = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.ok(source.history);
  const payload = JSON.parse(serializeImportFixture(source.history));
  payload.schemaVersion = 0;
  const target = createV2Project();
  const before = structuredClone(target);
  const standaloneDowngrade = importProjectQuoteRevisionHistoryFileIntoProject(target, JSON.stringify(payload));

  const projectV1WithHistory = {
    format: "MobilyaCAD",
    formatVersion: 1,
    quoteRevisionHistory: source.history,
    room: { width: 4000, length: 5000, height: 2800, unit: "mm" },
    furniture: []
  };
  const projectDowngrade = importProjectQuoteRevisionHistoryFileIntoProject(
    projectV1WithHistory,
    serializeImportFixture(source.history)
  );

  assert.equal(standaloneDowngrade.status, "blocked");
  assert.equal(standaloneDowngrade.project, null);
  assert.match(standaloneDowngrade.diagnostics.join(" | "), /Desteklenmeyen teklif revizyon geçmişi dosya sürümü/);
  assert.equal(projectDowngrade.status, "blocked");
  assert.equal(projectDowngrade.project, null);
  assert.match(projectDowngrade.diagnostics.join(" | "), /JSON v1 quoteRevisionHistory alanını desteklemez/);
  assert.deepEqual(target, before);
  assert.deepEqual(projectV1WithHistory.quoteRevisionHistory, source.history);
});



test("DOM-137 project-file append/read integrity coverage reconciles strict and legacy markers without upgrading history", () => {
  const legacyCreated = createProjectQuoteRevision({
    projectId: "project-42",
    revisionId: "quote-r1",
    revisionNumber: 1,
    createdAt: "2026-11-17T20:00:00Z",
    previousRevision: null,
    pricingSnapshot: structuredClone(snapshotResult.snapshot)
  });
  assert.equal(legacyCreated.status, "ready");
  assert.ok(legacyCreated.revision);
  assert.equal(Object.prototype.hasOwnProperty.call(legacyCreated.revision, "sourceIntegrityVersion"), false);

  const initialProject = createV2Project({
    quoteRevisionHistory: {
      schemaVersion: 1,
      projectId: "project-42",
      revisions: [legacyCreated.revision]
    }
  });
  const initialProjectBefore = JSON.stringify(initialProject);
  const firstAppend = appendProjectQuoteRevisionToProjectFile(initialProject, createRevision({
    revisionId: "quote-r2",
    createdAt: "2026-11-18T01:00:00Z"
  }));

  assert.equal(firstAppend.status, "ready");
  assert.ok(firstAppend.project);
  assert.equal(JSON.stringify(initialProject), initialProjectBefore);
  const firstProjectBefore = JSON.stringify(firstAppend.project);

  const firstRead = readProjectQuoteRevisionHistoryFromProjectFile(firstAppend.project);
  assert.equal(firstRead.status, "ready");
  assert.ok(firstRead.history);
  assert.equal(Object.prototype.hasOwnProperty.call(firstRead.history.revisions[0], "sourceIntegrityVersion"), false);
  assert.equal(firstRead.history.revisions[1].sourceIntegrityVersion, 1);

  const firstAuditResult = calculateProjectQuoteRevisionSourceIntegrityAudit(firstRead.history);
  assert.equal(firstAuditResult.status, "ready");
  assert.ok(firstAuditResult.audit);
  assert.equal(firstAuditResult.audit.revisionCount, 2);
  assert.equal(firstAuditResult.audit.strictRevisionCount, 1);
  assert.equal(firstAuditResult.audit.legacyRevisionCount, 1);
  assert.deepEqual(firstAuditResult.audit.revisions.map((revision) => revision.sourceIntegrityVersion), [null, 1]);

  const secondAppend = appendProjectQuoteRevisionToProjectFile(firstAppend.project, createRevision({
    revisionId: "quote-r3",
    createdAt: "2026-11-19T01:00:00Z"
  }));
  assert.equal(secondAppend.status, "ready");
  assert.ok(secondAppend.project);
  assert.equal(JSON.stringify(firstAppend.project), firstProjectBefore);
  assert.equal(JSON.stringify(initialProject), initialProjectBefore);

  const secondRead = readProjectQuoteRevisionHistoryFromProjectFile(secondAppend.project);
  assert.equal(secondRead.status, "ready");
  assert.ok(secondRead.history);
  assert.deepEqual(secondRead.history.revisions.map((revision) => revision.revisionNumber), [1, 2, 3]);
  assert.deepEqual(secondRead.history.revisions.map((revision) => revision.previousRevisionId), [null, "quote-r1", "quote-r2"]);

  const secondAuditResult = calculateProjectQuoteRevisionSourceIntegrityAudit(secondRead.history);
  assert.equal(secondAuditResult.status, "ready");
  assert.ok(secondAuditResult.audit);
  assert.equal(secondAuditResult.audit.revisionCount, 3);
  assert.equal(secondAuditResult.audit.strictRevisionCount, 2);
  assert.equal(secondAuditResult.audit.legacyRevisionCount, 1);
  assert.deepEqual(secondAuditResult.audit.revisions.map((revision) => revision.sourceIntegrityVersion), [null, 1, 1]);
  assert.ok(Object.isFrozen(secondAuditResult.audit));
  assert.ok(Object.isFrozen(secondAuditResult.audit.revisions));
});


test("quote pricing snapshot v2 preserves selected stock basis and Part-group provenance through revision JSON", () => {
  const first = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(first.status, "ready");
  assert.ok(first.project);
  const second = appendProjectQuoteRevisionToProjectFile(first.project, {
    revisionId: "quote-r2",
    createdAt: "2026-11-18T02:00:00+03:00",
    pricingSnapshot: createStockBasisSnapshot()
  });
  assert.equal(second.status, "ready", second.diagnostics.join("; "));
  assert.ok(second.project);

  const read = readProjectQuoteRevisionHistoryFromProjectFile(second.project);
  assert.equal(read.status, "ready");
  const stockSnapshot = read.history?.revisions[1].pricingSnapshot;
  assert.equal(stockSnapshot?.schemaVersion, 2);
  assert.equal(stockSnapshot?.materialCostBasis?.basis, "stock-sheet-purchase");
  assert.deepEqual(stockSnapshot?.materialCostBasis?.stockSheetGroups[0].sourcePartIds, ["part-a"]);
  assert.equal(stockSnapshot?.materialCostBasis?.stockSheetGroups[0].sourceReference, "stock-sheet-price:v1");
  assert.ok(Object.isFrozen(stockSnapshot?.materialCostBasis?.stockSheetGroups[0]));

  const comparison = compareProjectQuoteRevisions(read.history, "quote-r1", "quote-r2");
  assert.equal(comparison.status, "ready", comparison.diagnostics.join("; "));
  assert.ok(comparison.comparison?.stockSheetGroupComparison);
  assert.equal(comparison.comparison?.stockSheetGroupComparison.toRevisionId, "quote-r2");

  const sourceAudit = calculateProjectQuoteRevisionSourceMapAudit(read.history);
  assert.equal(sourceAudit.status, "ready", sourceAudit.diagnostics.join("; "));
  assert.ok(sourceAudit.audit);
  const stockAuditRevision = sourceAudit.audit.revisions[1];
  assert.equal(stockAuditRevision.counts.stockSheetGroupCount, 1);
  assert.equal(stockAuditRevision.counts.stockSheetPartReferenceCount, 1);
  assert.equal(stockAuditRevision.counts.stockSheetUniquePartIdCount, 1);
  assert.deepEqual(stockAuditRevision.stockSheetGroups, stockSnapshot?.materialCostBasis?.stockSheetGroups);
  assert.deepEqual(stockAuditRevision.stockSheetGroups[0].sourcePartIds, ["part-a"]);
  assert.equal(sourceAudit.audit.totals.stockSheetUniquePartIdCount, 1);
  assert.equal(stockAuditRevision.lines.some(line => line.resourceType === "material"), false);
});

test("quote pricing snapshot v2 rejects tampered stock group arithmetic", () => {
  const snapshot = createStockBasisSnapshot();
  snapshot.materialCostBasis.stockSheetGroups[0].stockSheetCostMinor += 1;
  const result = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision({
    pricingSnapshot: snapshot
  }));

  assert.equal(result.status, "blocked");
  assert.equal(result.project, null);
  assert.match(result.diagnostics[0], /levha adedi × birim fiyatla eşleşmiyor/);
});


test("DOM-170 stock-sheet v2 basis, category totals and line provenance survive standalone import, restore and append", () => {
  const snapshot = createStockBasisSnapshot();
  const first = appendProjectQuoteRevisionToProjectFile(
    createV2Project(),
    createRevision({ pricingSnapshot: snapshot })
  );
  assert.equal(first.status, "ready", first.diagnostics.join(" | "));
  assert.ok(first.project);
  assert.ok(first.history);

  const assertStockBasisSnapshot = (pricingSnapshot) => {
    assert.equal(pricingSnapshot.schemaVersion, 2);
    const basis = pricingSnapshot.materialCostBasis;
    assert.ok(basis);
    assert.equal(basis.basis, "stock-sheet-purchase");
    assert.equal(basis.schemaVersion, 2);
    assert.deepEqual(basis.sourcePartIds, ["part-a"]);
    const costSummary = pricingSnapshot.quoteSummary.costSummary;
    assert.ok(costSummary);
    assert.equal(basis.materialCategoryTotalMinor, basis.panelMaterialCostMinor + basis.edgeBandingCostMinor);
    assert.deepEqual(basis.categoryTotalsMinor, {
      ...costSummary.categoryTotalsMinor,
      material: basis.materialCategoryTotalMinor
    });
    assert.equal(
      basis.grandTotalMinor,
      Object.values(basis.categoryTotalsMinor).reduce((sum, value) => sum + value, 0)
    );
    assert.deepEqual(
      pricingSnapshot.quoteSummary.lineSources.map((source) => source.costLineId),
      costSummary.lines.map((line) => line.id)
    );
    assert.deepEqual(
      costSummary.lines
        .filter((line) => line.category === "waste" || line.category === "profit")
        .map((line) => ({ id: line.id, category: line.category, sourceReference: line.sourceReference })),
      [
        { id: "adjustment-0001", category: "waste", sourceReference: "atolye-fire-hesabi:v1" },
        { id: "adjustment-0002", category: "profit", sourceReference: "teklif-kalemleri:rev1" }
      ]
    );
    const group = basis.stockSheetGroups[0];
    assert.ok(group);
    assert.deepEqual(group.sourcePartIds, ["part-a"]);
    assert.equal(group.sourceReference, "stock-sheet-price:v1");
  };

  assertStockBasisSnapshot(first.history.revisions[0].pricingSnapshot);
  const serialized = serializeProjectQuoteRevisionHistoryFile(first.history);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join(" | "));
  assert.ok(serialized.json);

  const target = createV2Project();
  const targetBefore = structuredClone(target);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(target, serialized.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join(" | "));
  assert.ok(imported.project);
  assert.ok(imported.history);
  assert.deepEqual(imported.history, first.history);
  assert.deepEqual(imported.project.quoteRevisionHistory, first.history);
  assert.deepEqual(target, targetBefore);

  const restoredProject = JSON.parse(JSON.stringify(imported.project));
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(restoredProject);
  assert.equal(restored.status, "ready", restored.diagnostics.join(" | "));
  assert.deepEqual(restored.history, first.history);
  assertStockBasisSnapshot(restored.history.revisions[0].pricingSnapshot);

  const second = appendProjectQuoteRevisionToProjectFile(
    restoredProject,
    createRevision({
      revisionId: "quote-r2",
      createdAt: "2026-11-18T02:00:00+03:00",
      pricingSnapshot: createStockBasisSnapshot()
    })
  );
  assert.equal(second.status, "ready", second.diagnostics.join(" | "));
  assert.ok(second.project);

  const reloadedProject = JSON.parse(JSON.stringify(second.project));
  const reloaded = readProjectQuoteRevisionHistoryFromProjectFile(reloadedProject);
  assert.equal(reloaded.status, "ready", reloaded.diagnostics.join(" | "));
  assert.deepEqual(reloaded.history?.revisions.map((revision) => revision.revisionId), ["quote-r1", "quote-r2"]);
  assert.deepEqual(reloaded.history?.revisions.map((revision) => revision.previousRevisionId), [null, "quote-r1"]);
  for (const revision of reloaded.history?.revisions ?? []) {
    assertStockBasisSnapshot(revision.pricingSnapshot);
  }

  const comparison = compareProjectQuoteRevisions(reloaded.history, "quote-r1", "quote-r2");
  assert.equal(comparison.status, "ready", comparison.diagnostics.join(" | "));
  assert.ok(comparison.comparison?.stockSheetGroupComparison);
  assert.equal(comparison.comparison?.stockSheetGroupComparison.toRevisionId, "quote-r2");

  const sourceAudit = calculateProjectQuoteRevisionSourceMapAudit(reloaded.history);
  assert.equal(sourceAudit.status, "ready", sourceAudit.diagnostics.join(" | "));
  assert.equal(sourceAudit.audit?.revisions.length, 2);
  for (const revisionAudit of sourceAudit.audit?.revisions ?? []) {
    assert.equal(revisionAudit.counts.stockSheetGroupCount, 1);
    assert.deepEqual(revisionAudit.stockSheetGroups[0].sourcePartIds, ["part-a"]);
  }
});

test("DOM-171 standalone import and project restore reject tampered stock-sheet totals and Part coverage atomically", () => {
  const source = appendProjectQuoteRevisionToProjectFile(
    createV2Project(),
    createRevision({ pricingSnapshot: createStockBasisSnapshot() })
  );
  assert.equal(source.status, "ready", source.diagnostics.join(" | "));
  assert.ok(source.history);
  const serialized = serializeProjectQuoteRevisionHistoryFile(source.history);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join(" | "));
  assert.ok(serialized.json);

  const tamperCases = [
    {
      name: "category totals",
      mutate(basis) {
        basis.categoryTotalsMinor.labor += 1;
      }
    },
    {
      name: "Part-group source coverage",
      mutate(basis) {
        basis.stockSheetGroups[0].sourcePartIds = ["foreign-part"];
      }
    }
  ];

  for (const tamper of tamperCases) {
    const standaloneFile = JSON.parse(serialized.json);
    tamper.mutate(standaloneFile.history.revisions[0].pricingSnapshot.materialCostBasis);
    const tamperedJson = JSON.stringify(standaloneFile);

    const target = createV2Project();
    const targetBefore = structuredClone(target);
    const imported = importProjectQuoteRevisionHistoryFileIntoProject(target, tamperedJson);
    assert.equal(imported.status, "blocked", tamper.name);
    assert.equal(imported.project, null, tamper.name);
    assert.deepEqual(target, targetBefore, tamper.name);

    const restoredProject = createV2Project({
      quoteRevisionHistory: standaloneFile.history
    });
    const restored = readProjectQuoteRevisionHistoryFromProjectFile(restoredProject);
    assert.equal(restored.status, "blocked", tamper.name);
    assert.equal(restored.history, null, tamper.name);
  }
});

test("DOM-171 legacy material-cost-basis v1 snapshots remain readable without a Part manifest", () => {
  const legacySnapshot = createStockBasisSnapshot();
  legacySnapshot.materialCostBasis.schemaVersion = 1;
  delete legacySnapshot.materialCostBasis.sourcePartIds;
  const appended = appendProjectQuoteRevisionToProjectFile(
    createV2Project(),
    createRevision({ pricingSnapshot: legacySnapshot })
  );
  assert.equal(appended.status, "ready", appended.diagnostics.join(" | "));
  assert.ok(appended.project);

  const restored = readProjectQuoteRevisionHistoryFromProjectFile(
    JSON.parse(JSON.stringify(appended.project))
  );
  assert.equal(restored.status, "ready", restored.diagnostics.join(" | "));
  assert.equal(restored.history?.revisions[0].pricingSnapshot.materialCostBasis.schemaVersion, 1);
});


test("DOM-177 imports seven-revision mixed history into an empty v2 project, restores, appends and re-exports without losing audit coverage", () => {
  const createManifestSnapshot = (partIds, sourceReference) => {
    const snapshot = createStockBasisSnapshot();
    const sortedPartIds = [...partIds].sort();
    snapshot.materialCostBasis.sourcePartIds = sortedPartIds;
    snapshot.materialCostBasis.stockSheetGroups[0].sourcePartIds = sortedPartIds;
    snapshot.materialCostBasis.stockSheetGroups[0].sourceReference = sourceReference;
    return snapshot;
  };
  const createLegacySnapshot = (partId, sourceReference) => {
    const snapshot = createManifestSnapshot([partId], sourceReference);
    snapshot.materialCostBasis.schemaVersion = 1;
    delete snapshot.materialCostBasis.sourcePartIds;
    return snapshot;
  };

  const legacySnapshots = [
    createManifestSnapshot(["part-a", "part-shared"], "manifest:r1"),
    createLegacySnapshot("legacy-r2", "legacy:r2"),
    createManifestSnapshot(["part-b", "part-shared"], "manifest:r3"),
    createLegacySnapshot("legacy-r4", "legacy:r4"),
    createManifestSnapshot(["part-c", "part-shared"], "manifest:r5")
  ];
  let previousRevision = null;
  const legacyRevisions = legacySnapshots.map((pricingSnapshot, index) => {
    const created = createProjectQuoteRevision({
      projectId: "project-42",
      revisionId: "quote-r" + (index + 1),
      revisionNumber: index + 1,
      createdAt: "2026-11-17T" + String(10 + index).padStart(2, "0") + ":00:00Z",
      previousRevision: previousRevision === null ? null : {
        projectId: previousRevision.projectId,
        revisionId: previousRevision.revisionId,
        revisionNumber: previousRevision.revisionNumber,
        createdAt: previousRevision.createdAt
      },
      pricingSnapshot
    });
    assert.equal(created.status, "ready", created.diagnostics.join("; "));
    assert.ok(created.revision);
    assert.equal(Object.hasOwn(created.revision, "sourceIntegrityVersion"), false);
    previousRevision = created.revision;
    return created.revision;
  });

  const sourceProject = createV2Project({
    quoteRevisionHistory: {
      schemaVersion: 1,
      projectId: "project-42",
      revisions: legacyRevisions
    }
  });
  const sourceProjectBefore = JSON.stringify(sourceProject);
  const sourceRead = readProjectQuoteRevisionHistoryFromProjectFile(sourceProject);
  assert.equal(sourceRead.status, "ready", sourceRead.diagnostics.join("; "));
  assert.equal(sourceRead.history?.revisions.length, 5);

  const sixth = appendProjectQuoteRevisionToProjectFile(sourceProject, createRevision({
    revisionId: "quote-r6",
    createdAt: "2026-11-17T15:00:00Z",
    pricingSnapshot: createManifestSnapshot(["part-d", "part-shared"], "manifest:r6")
  }));
  assert.equal(sixth.status, "ready", sixth.diagnostics.join("; "));
  assert.ok(sixth.project);
  const sixthProjectBefore = JSON.stringify(sixth.project);

  const seventh = appendProjectQuoteRevisionToProjectFile(sixth.project, createRevision({
    revisionId: "quote-r7",
    createdAt: "2026-11-17T16:00:00Z"
  }));
  assert.equal(seventh.status, "ready", seventh.diagnostics.join("; "));
  assert.ok(seventh.history);
  assert.equal(seventh.history.revisions.length, 7);
  assert.equal(JSON.stringify(sourceProject), sourceProjectBefore);
  assert.equal(JSON.stringify(sixth.project), sixthProjectBefore);

  const sourceHistory = seventh.history;
  const sourceHistoryJson = JSON.stringify(sourceHistory);
  const standaloneExport = serializeProjectQuoteRevisionHistoryFile(sourceHistory);
  assert.equal(standaloneExport.status, "ready", standaloneExport.diagnostics.join("; "));
  assert.ok(standaloneExport.json);

  const target = createV2Project();
  const targetBefore = JSON.stringify(target);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(target, standaloneExport.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);
  assert.ok(imported.history);
  assert.equal(imported.project.formatVersion, 2);
  assert.equal(imported.project.projectId, "project-42");
  assert.equal(imported.history.revisions.length, 7);
  assert.deepEqual(imported.history, sourceHistory);
  assert.deepEqual(imported.project.quoteRevisionHistory, sourceHistory);
  assert.equal(PROJECT_QUOTE_REVISION_HISTORY_FIELD in target, false);
  assert.equal(JSON.stringify(target), targetBefore);
  assert.ok(Object.isFrozen(imported.project));
  assert.ok(Object.isFrozen(imported.history));

  const restoredProject = JSON.parse(JSON.stringify(imported.project));
  const restoredProjectBeforeAppend = JSON.stringify(restoredProject);
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(restoredProject);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.ok(restored.history);
  assert.equal(restoredProject.projectId, "project-42");
  assert.equal(restoredProject.formatVersion, 2);
  assert.equal(restored.history.revisions.length, 7);
  assert.deepEqual(restored.history, sourceHistory);
  assert.deepEqual(
    restored.history.revisions.map((revision) => ({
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

  const getAudits = (history) => {
    const sourceMap = calculateProjectQuoteRevisionSourceMapAudit(history);
    const integrity = calculateProjectQuoteRevisionSourceIntegrityAudit(history);
    assert.equal(sourceMap.status, "ready", sourceMap.diagnostics.join("; "));
    assert.equal(integrity.status, "ready", integrity.diagnostics.join("; "));
    assert.ok(sourceMap.audit);
    assert.ok(integrity.audit);
    return { sourceMap: sourceMap.audit, integrity: integrity.audit };
  };
  const sourceAudits = getAudits(sourceHistory);
  const importedAudits = getAudits(imported.history);
  const restoredAudits = getAudits(restored.history);
  assert.deepEqual(importedAudits, sourceAudits);
  assert.deepEqual(restoredAudits, sourceAudits);
  assert.deepEqual({
    purchase: restoredAudits.sourceMap.totals.stockSheetPurchaseRevisionCount,
    manifestV2: restoredAudits.sourceMap.totals.stockSheetManifestV2RevisionCount,
    legacy: restoredAudits.sourceMap.totals.stockSheetLegacyManifestRevisionCount,
    manifestReferences: restoredAudits.sourceMap.totals.stockSheetManifestPartReferenceCount,
    manifestUniqueParts: restoredAudits.sourceMap.totals.stockSheetManifestUniquePartIdCount,
    allPartReferences: restoredAudits.sourceMap.totals.stockSheetPartReferenceCount,
    allUniqueParts: restoredAudits.sourceMap.totals.stockSheetUniquePartIdCount
  }, {
    purchase: 6,
    manifestV2: 4,
    legacy: 2,
    manifestReferences: 8,
    manifestUniqueParts: 5,
    allPartReferences: 10,
    allUniqueParts: 7
  });
  assert.equal(restoredAudits.integrity.revisionCount, 7);
  assert.equal(restoredAudits.integrity.strictRevisionCount, 2);
  assert.equal(restoredAudits.integrity.legacyRevisionCount, 5);

  const auditByRevisionId = new Map(
    restoredAudits.sourceMap.revisions.map((revision) => [revision.revisionId, revision])
  );
  const auditCoverage = (revision) => ({
    basis: revision.materialCostBasis,
    materialCostBasisSchemaVersion: revision.materialCostBasisSchemaVersion,
    manifestVersion: revision.stockSheetManifestVersion,
    partCount: revision.stockSheetManifestPartCount
  });
  const pairs = [
    ["quote-r1", "quote-r6", "comparable"],
    ["quote-r2", "quote-r6", "from-unavailable"],
    ["quote-r1", "quote-r7", "to-unavailable"],
    ["quote-r2", "quote-r7", "both-unavailable"],
    ["quote-r6", "quote-r7", "to-unavailable"]
  ];
  const comparePairs = (history) => pairs.map(([fromRevisionId, toRevisionId, expectedStatus]) => {
    const groupResult = compareProjectQuoteRevisionStockSheetGroups(history, fromRevisionId, toRevisionId);
    const fullResult = compareProjectQuoteRevisions(history, fromRevisionId, toRevisionId);
    const sourceMapResult = compareProjectQuoteRevisionSourceMaps(history, fromRevisionId, toRevisionId);
    assert.equal(groupResult.status, "ready", groupResult.diagnostics.join("; "));
    assert.equal(fullResult.status, "ready", fullResult.diagnostics.join("; "));
    assert.equal(sourceMapResult.status, "ready", sourceMapResult.diagnostics.join("; "));
    const manifest = groupResult.comparison?.stockSheetManifestComparison;
    assert.ok(manifest);
    assert.equal(manifest.status, expectedStatus);
    assert.deepEqual(
      fullResult.comparison?.stockSheetGroupComparison?.stockSheetManifestComparison,
      manifest
    );
    assert.deepEqual(sourceMapResult.comparison?.stockSheetManifestComparison, manifest);
    const fromAudit = auditByRevisionId.get(fromRevisionId);
    const toAudit = auditByRevisionId.get(toRevisionId);
    assert.ok(fromAudit);
    assert.ok(toAudit);
    assert.deepEqual(manifest.from, auditCoverage(fromAudit));
    assert.deepEqual(manifest.to, auditCoverage(toAudit));
    return { groupResult, fullResult, sourceMapResult };
  });
  const sourceComparisons = comparePairs(sourceHistory);
  const restoredComparisons = comparePairs(restored.history);
  assert.deepEqual(restoredComparisons, sourceComparisons);

  const restoredStandaloneExport = serializeProjectQuoteRevisionHistoryFile(restored.history);
  assert.equal(restoredStandaloneExport.status, "ready", restoredStandaloneExport.diagnostics.join("; "));
  assert.equal(restoredStandaloneExport.json, standaloneExport.json);
  const parsedRestoredExport = parseProjectQuoteRevisionHistoryFile(restoredStandaloneExport.json);
  assert.equal(parsedRestoredExport.status, "ready", parsedRestoredExport.diagnostics.join("; "));
  assert.deepEqual(parsedRestoredExport.history, sourceHistory);

  const eighth = appendProjectQuoteRevisionToProjectFile(restoredProject, createRevision({
    revisionId: "quote-r8",
    createdAt: "2026-11-17T17:00:00Z"
  }));
  assert.equal(eighth.status, "ready", eighth.diagnostics.join("; "));
  assert.ok(eighth.project);
  assert.equal(eighth.history?.revisions.length, 8);
  assert.equal(eighth.history?.revisions[7].revisionNumber, 8);
  assert.equal(eighth.history?.revisions[7].previousRevisionId, "quote-r7");
  assert.equal(eighth.history?.revisions[7].sourceIntegrityVersion, 1);
  assert.equal(eighth.history?.revisions[7].pricingSnapshot.materialCostBasis, undefined);
  assert.equal(JSON.stringify(restoredProject), restoredProjectBeforeAppend);

  const reloadedProject = JSON.parse(JSON.stringify(eighth.project));
  const reloaded = readProjectQuoteRevisionHistoryFromProjectFile(reloadedProject);
  assert.equal(reloaded.status, "ready", reloaded.diagnostics.join("; "));
  assert.ok(reloaded.history);
  const finalExport = serializeProjectQuoteRevisionHistoryFile(reloaded.history);
  assert.equal(finalExport.status, "ready", finalExport.diagnostics.join("; "));
  assert.ok(finalExport.json);
  const finalParsed = parseProjectQuoteRevisionHistoryFile(finalExport.json);
  assert.equal(finalParsed.status, "ready", finalParsed.diagnostics.join("; "));
  assert.deepEqual(finalParsed.history, reloaded.history);
  assert.equal(
    serializeProjectQuoteRevisionHistoryFile(finalParsed.history).json,
    finalExport.json
  );

  const finalAudits = getAudits(finalParsed.history);
  assert.equal(finalAudits.sourceMap.totals.stockSheetPurchaseRevisionCount, 6);
  assert.equal(finalAudits.sourceMap.totals.stockSheetManifestV2RevisionCount, 4);
  assert.equal(finalAudits.sourceMap.totals.stockSheetLegacyManifestRevisionCount, 2);
  assert.equal(finalAudits.sourceMap.totals.stockSheetManifestPartReferenceCount, 8);
  assert.equal(finalAudits.sourceMap.totals.stockSheetManifestUniquePartIdCount, 5);
  assert.equal(finalAudits.sourceMap.totals.stockSheetPartReferenceCount, 10);
  assert.equal(finalAudits.sourceMap.totals.stockSheetUniquePartIdCount, 7);
  assert.equal(finalAudits.integrity.revisionCount, 8);
  assert.equal(finalAudits.integrity.strictRevisionCount, 3);
  assert.equal(finalAudits.integrity.legacyRevisionCount, 5);
  assert.deepEqual(comparePairs(finalParsed.history), sourceComparisons);
  assert.equal(JSON.stringify(sourceHistory), sourceHistoryJson);
  assert.equal(JSON.stringify(target), targetBefore);
});

test("DOM-178 preserves unknown project metadata and own __proto__ JSON keys through standalone import and restore", () => {
  const source = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(source.status, "ready", source.diagnostics.join("; "));
  assert.ok(source.history);
  const standaloneJson = serializeImportFixture(source.history);
  const target = JSON.parse('{"format":"MobilyaCAD","formatVersion":2,"projectId":"project-42","room":{"width":4000,"length":5000,"height":2800,"unit":"mm"},"furniture":[],"materials":[],"metadata":{"owner":"workshop","custom":{"label":"keep","__proto__":{"nestedMarker":"preserved"}}},"__proto__":{"envelopeMarker":"preserved"}}');
  const targetBefore = JSON.stringify(target);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(target, standaloneJson);
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);
  assert.ok(imported.history);
  assert.ok(Object.isFrozen(imported.project));
  assert.equal(Object.getPrototypeOf(imported.project), Object.prototype);
  assert.equal(Object.hasOwn(imported.project, "__proto__"), true);
  const rootPrototypeData = Object.getOwnPropertyDescriptor(imported.project, "__proto__");
  assert.ok(rootPrototypeData);
  assert.equal("value" in rootPrototypeData, true);
  assert.deepEqual(rootPrototypeData.value, { envelopeMarker: "preserved" });
  assert.equal(imported.project.metadata.owner, "workshop");
  assert.equal(Object.isFrozen(imported.project.metadata), true);
  assert.equal(Object.getPrototypeOf(imported.project.metadata.custom), Object.prototype);
  assert.equal(Object.hasOwn(imported.project.metadata.custom, "__proto__"), true);
  const nestedPrototypeData = Object.getOwnPropertyDescriptor(imported.project.metadata.custom, "__proto__");
  assert.ok(nestedPrototypeData);
  assert.equal("value" in nestedPrototypeData, true);
  assert.deepEqual(nestedPrototypeData.value, { nestedMarker: "preserved" });
  const restored = JSON.parse(JSON.stringify(imported.project));
  assert.equal(Object.getPrototypeOf(restored), Object.prototype);
  assert.equal(Object.hasOwn(restored, "__proto__"), true);
  assert.deepEqual(restored["__proto__"], { envelopeMarker: "preserved" });
  assert.equal(Object.hasOwn(restored.metadata.custom, "__proto__"), true);
  assert.deepEqual(restored.metadata.custom["__proto__"], { nestedMarker: "preserved" });
  assert.equal(({}).envelopeMarker, undefined);
  assert.equal(({}).nestedMarker, undefined);
  const restoredHistory = readProjectQuoteRevisionHistoryFromProjectFile(restored);
  assert.equal(restoredHistory.status, "ready", restoredHistory.diagnostics.join("; "));
  assert.deepEqual(restoredHistory.history, source.history);
  assert.equal(JSON.stringify(target), targetBefore);
  assert.equal(Object.hasOwn(target, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false);
});

test("DOM-178 standalone import rejects nested accessors and Proxy reflection failures without partial output", () => {
  const source = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(source.status, "ready");
  assert.ok(source.history);
  const standaloneJson = serializeImportFixture(source.history);
  const target = createV2Project({ metadata: { label: "preserved" } });
  let getterCalls = 0;
  const unsafeGetter = () => {
    getterCalls += 1;
    return "must not execute";
  };
  Object.defineProperty(target.metadata, "unsafe", {
    enumerable: true,
    configurable: true,
    get: unsafeGetter
  });
  const result = importProjectQuoteRevisionHistoryFileIntoProject(target, standaloneJson);
  assert.equal(result.status, "blocked");
  assert.equal(result.project, null);
  assert.equal(result.history, null);
  assert.equal(getterCalls, 0);
  assert.equal(Object.getOwnPropertyDescriptor(target.metadata, "unsafe").get, unsafeGetter);
  assert.equal(Object.hasOwn(target, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false);
  assert.equal(target.metadata.label, "preserved");
  const proxyMetadata = new Proxy({ label: "proxy" }, {
    ownKeys() {
      throw new Error("reflection denied");
    }
  });
  const proxyTarget = createV2Project({ metadata: proxyMetadata });
  const proxyResult = importProjectQuoteRevisionHistoryFileIntoProject(proxyTarget, standaloneJson);
  assert.equal(proxyResult.status, "blocked");
  assert.equal(proxyResult.project, null);
  assert.equal(proxyResult.history, null);
  assert.deepEqual(proxyResult.diagnostics, ["Proje zarfı güvenli biçimde kopyalanamadı."]);
  assert.equal(JSON.stringify(proxyResult).includes("reflection denied"), false);
  assert.equal(Object.hasOwn(proxyTarget, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false);
});

test("DOM-178 standalone import blocks project-envelope depth and UTF-8 size limit violations atomically", () => {
  const source = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(source.status, "ready");
  assert.ok(source.history);
  const standaloneJson = serializeImportFixture(source.history);
  const deepTarget = createV2Project();
  let nested = { leaf: "preserved" };
  for (let index = 0; index <= PROJECT_QUOTE_REVISION_PROJECT_ENVELOPE_MAX_DEPTH; index += 1) {
    nested = { next: nested };
  }
  deepTarget.metadata = nested;
  const deepResult = importProjectQuoteRevisionHistoryFileIntoProject(deepTarget, standaloneJson);
  assert.equal(deepResult.status, "blocked");
  assert.equal(deepResult.project, null);
  assert.equal(deepResult.history, null);
  assert.match(deepResult.diagnostics.join(" | "), /64/);
  assert.equal(Object.hasOwn(deepTarget, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false);
  const oversizedTarget = createV2Project({
    metadata: { payload: "x".repeat(PROJECT_QUOTE_REVISION_PROJECT_ENVELOPE_MAX_BYTES + 1) }
  });
  const oversizedResult = importProjectQuoteRevisionHistoryFileIntoProject(oversizedTarget, standaloneJson);
  assert.equal(oversizedResult.status, "blocked");
  assert.equal(oversizedResult.project, null);
  assert.equal(oversizedResult.history, null);
  assert.match(oversizedResult.diagnostics.join(" | "), /16 MiB/);
  assert.equal(Object.hasOwn(oversizedTarget, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false);
});


test("DOM-179 imported prototype-sensitive metadata survives restore and immutable revision append", () => {
  const source = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(source.status, "ready", source.diagnostics.join("; "));
  assert.ok(source.history);
  const standalone = serializeProjectQuoteRevisionHistoryFile(source.history);
  assert.equal(standalone.status, "ready", standalone.diagnostics.join("; "));
  assert.ok(standalone.json);

  const target = JSON.parse('{"format":"MobilyaCAD","formatVersion":2,"projectId":"project-42","room":{"width":4000,"length":5000,"height":2800,"unit":"mm"},"furniture":[],"materials":[],"metadata":{"owner":"workshop","custom":{"label":"keep","__proto__":{"nestedMarker":"preserved"}}},"__proto__":{"envelopeMarker":"preserved"}}');
  const targetBefore = JSON.stringify(target);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(target, standalone.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);

  const restored = JSON.parse(JSON.stringify(imported.project));
  const restoredBeforeAppend = JSON.stringify(restored);
  const appended = appendProjectQuoteRevisionToProjectFile(restored, createRevision({
    revisionId: "quote-r2",
    createdAt: "2026-11-18T02:00:00+03:00"
  }));
  assert.equal(appended.status, "ready", appended.diagnostics.join("; "));
  assert.ok(appended.project);
  assert.ok(appended.history);
  assert.equal(appended.history.revisions.length, 2);
  assert.equal(appended.history.revisions[1].revisionId, "quote-r2");
  assert.equal(appended.history.revisions[1].previousRevisionId, "quote-r1");
  assert.equal(JSON.stringify(restored), restoredBeforeAppend);
  assert.equal(JSON.stringify(target), targetBefore);

  const rootPrototypeData = Object.getOwnPropertyDescriptor(appended.project, "__proto__");
  assert.ok(rootPrototypeData);
  assert.equal("value" in rootPrototypeData, true);
  assert.deepEqual(rootPrototypeData.value, { envelopeMarker: "preserved" });
  assert.equal(Object.getPrototypeOf(appended.project), Object.prototype);
  assert.equal(appended.project.metadata.owner, "workshop");
  const nestedPrototypeData = Object.getOwnPropertyDescriptor(appended.project.metadata.custom, "__proto__");
  assert.ok(nestedPrototypeData);
  assert.equal("value" in nestedPrototypeData, true);
  assert.deepEqual(nestedPrototypeData.value, { nestedMarker: "preserved" });

  const reloaded = JSON.parse(JSON.stringify(appended.project));
  assert.equal(Object.getPrototypeOf(reloaded), Object.prototype);
  assert.equal(Object.hasOwn(reloaded, "__proto__"), true);
  assert.deepEqual(reloaded["__proto__"], { envelopeMarker: "preserved" });
  assert.equal(Object.hasOwn(reloaded.metadata.custom, "__proto__"), true);
  assert.deepEqual(reloaded.metadata.custom["__proto__"], { nestedMarker: "preserved" });
  assert.equal(({}).envelopeMarker, undefined);
  assert.equal(({}).nestedMarker, undefined);

  const reloadedHistory = readProjectQuoteRevisionHistoryFromProjectFile(reloaded);
  assert.equal(reloadedHistory.status, "ready", reloadedHistory.diagnostics.join("; "));
  assert.deepEqual(reloadedHistory.history, appended.history);
  const finalExport = serializeProjectQuoteRevisionHistoryFile(reloadedHistory.history);
  assert.equal(finalExport.status, "ready", finalExport.diagnostics.join("; "));
  assert.ok(finalExport.json);
  const finalParsed = parseProjectQuoteRevisionHistoryFile(finalExport.json);
  assert.equal(finalParsed.status, "ready", finalParsed.diagnostics.join("; "));
  assert.deepEqual(finalParsed.history, reloadedHistory.history);
});


test("DOM-180 accepts 64 total object/array levels and blocks level 65 across read, append and import", () => {
  const source = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(source.status, "ready", source.diagnostics.join("; "));
  assert.ok(source.history);
  const standalone = serializeProjectQuoteRevisionHistoryFile(source.history);
  assert.equal(standalone.status, "ready", standalone.diagnostics.join("; "));
  assert.ok(standalone.json);

  function createProjectWithDepth(totalDepth) {
    // Root project envelope is level 1; metadata starts at level 2.
    let nested = { leaf: "preserved" };
    for (let level = 0; level < totalDepth - 2; level += 1) {
      nested = level % 2 === 0 ? { next: nested } : [nested];
    }
    return createV2Project({ metadata: nested });
  }

  const exactDepthProject = createProjectWithDepth(PROJECT_QUOTE_REVISION_PROJECT_ENVELOPE_MAX_DEPTH);
  const exactRead = readProjectQuoteRevisionHistoryFromProjectFile(exactDepthProject);
  assert.equal(exactRead.status, "empty", exactRead.diagnostics.join("; "));
  assert.equal(exactRead.projectId, "project-42");
  assert.equal(exactRead.history?.revisions.length, 0);

  const exactAppend = appendProjectQuoteRevisionToProjectFile(
    createProjectWithDepth(PROJECT_QUOTE_REVISION_PROJECT_ENVELOPE_MAX_DEPTH),
    createRevision()
  );
  assert.equal(exactAppend.status, "ready", exactAppend.diagnostics.join("; "));
  assert.equal(exactAppend.history?.revisions.length, 1);
  assert.equal(readProjectQuoteRevisionHistoryFromProjectFile(exactAppend.project).status, "ready");

  const exactImport = importProjectQuoteRevisionHistoryFileIntoProject(
    createProjectWithDepth(PROJECT_QUOTE_REVISION_PROJECT_ENVELOPE_MAX_DEPTH),
    standalone.json
  );
  assert.equal(exactImport.status, "ready", exactImport.diagnostics.join("; "));
  assert.equal(exactImport.history?.revisions.length, 1);
  assert.equal(readProjectQuoteRevisionHistoryFromProjectFile(exactImport.project).status, "ready");

  const tooDeepProject = createProjectWithDepth(PROJECT_QUOTE_REVISION_PROJECT_ENVELOPE_MAX_DEPTH + 1);
  const before = JSON.stringify(tooDeepProject);
  const blockedRead = readProjectQuoteRevisionHistoryFromProjectFile(tooDeepProject);
  assert.equal(blockedRead.status, "blocked");
  assert.equal(blockedRead.projectId, null);
  assert.equal(blockedRead.history, null);

  const blockedAppend = appendProjectQuoteRevisionToProjectFile(tooDeepProject, createRevision());
  assert.equal(blockedAppend.status, "blocked");
  assert.equal(blockedAppend.project, null);
  assert.equal(blockedAppend.history, null);

  const blockedImport = importProjectQuoteRevisionHistoryFileIntoProject(tooDeepProject, standalone.json);
  assert.equal(blockedImport.status, "blocked");
  assert.equal(blockedImport.project, null);
  assert.equal(blockedImport.history, null);
  assert.equal(JSON.stringify(tooDeepProject), before);
  assert.equal(Object.hasOwn(tooDeepProject, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false);
});

test("DOM-180 accepts exactly 16 MiB UTF-8 and blocks the next byte across read, append and import", () => {
  const maxBytes = PROJECT_QUOTE_REVISION_PROJECT_ENVELOPE_MAX_BYTES;

  function utf8Payload(byteLength) {
    return "é".repeat(Math.floor(byteLength / 2)) + "x".repeat(byteLength % 2);
  }

  function createProjectWithExactUtf8Bytes(totalBytes) {
    const project = createV2Project({ metadata: { payload: "" } });
    const baseBytes = Buffer.byteLength(JSON.stringify(project), "utf8");
    const payloadBytes = totalBytes - baseBytes;
    assert.ok(payloadBytes >= 0);
    project.metadata.payload = utf8Payload(payloadBytes);
    assert.equal(Buffer.byteLength(JSON.stringify(project), "utf8"), totalBytes);
    return project;
  }

  const readTarget = createProjectWithExactUtf8Bytes(maxBytes);
  const exactRead = readProjectQuoteRevisionHistoryFromProjectFile(readTarget);
  assert.equal(exactRead.status, "empty", exactRead.diagnostics.join("; "));
  readTarget.metadata.payload += "x";
  assert.equal(Buffer.byteLength(JSON.stringify(readTarget), "utf8"), maxBytes + 1);
  const blockedRead = readProjectQuoteRevisionHistoryFromProjectFile(readTarget);
  assert.equal(blockedRead.status, "blocked");
  assert.equal(blockedRead.projectId, null);
  assert.equal(blockedRead.history, null);

  const baseAppend = appendProjectQuoteRevisionToProjectFile(
    createV2Project({ metadata: { payload: "" } }),
    createRevision()
  );
  assert.equal(baseAppend.status, "ready", baseAppend.diagnostics.join("; "));
  assert.ok(baseAppend.project);
  const appendPayloadBytes = maxBytes - Buffer.byteLength(JSON.stringify(baseAppend.project), "utf8");
  assert.ok(appendPayloadBytes > 0);
  const appendTarget = createV2Project({ metadata: { payload: utf8Payload(appendPayloadBytes) } });
  assert.ok(Buffer.byteLength(JSON.stringify(appendTarget), "utf8") < maxBytes);
  const exactAppend = appendProjectQuoteRevisionToProjectFile(appendTarget, createRevision());
  assert.equal(exactAppend.status, "ready", exactAppend.diagnostics.join("; "));
  assert.ok(exactAppend.project);
  assert.equal(Buffer.byteLength(JSON.stringify(exactAppend.project), "utf8"), maxBytes);
  const exactAppendPayload = appendTarget.metadata.payload;
  assert.equal(exactAppend.project.metadata.payload, exactAppendPayload);
  appendTarget.metadata.payload += "x";
  assert.equal(Buffer.byteLength(JSON.stringify(appendTarget), "utf8") < maxBytes, true);
  const blockedAppend = appendProjectQuoteRevisionToProjectFile(appendTarget, createRevision());
  assert.equal(blockedAppend.status, "blocked");
  assert.equal(blockedAppend.project, null);
  assert.equal(blockedAppend.history, null);
  assert.equal(appendTarget.metadata.payload.length, exactAppendPayload.length + 1);
  assert.equal(Object.hasOwn(appendTarget, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false);

  const source = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(source.status, "ready");
  assert.ok(source.history);
  const standalone = serializeProjectQuoteRevisionHistoryFile(source.history);
  assert.equal(standalone.status, "ready");
  assert.ok(standalone.json);
  const baseImport = importProjectQuoteRevisionHistoryFileIntoProject(
    createV2Project({ metadata: { payload: "" } }),
    standalone.json
  );
  assert.equal(baseImport.status, "ready", baseImport.diagnostics.join("; "));
  assert.ok(baseImport.project);
  const importPayloadBytes = maxBytes - Buffer.byteLength(JSON.stringify(baseImport.project), "utf8");
  assert.ok(importPayloadBytes > 0);
  const importTarget = createV2Project({ metadata: { payload: utf8Payload(importPayloadBytes) } });
  assert.ok(Buffer.byteLength(JSON.stringify(importTarget), "utf8") < maxBytes);
  const exactImport = importProjectQuoteRevisionHistoryFileIntoProject(importTarget, standalone.json);
  assert.equal(exactImport.status, "ready", exactImport.diagnostics.join("; "));
  assert.ok(exactImport.project);
  assert.equal(Buffer.byteLength(JSON.stringify(exactImport.project), "utf8"), maxBytes);
  const exactImportPayload = importTarget.metadata.payload;
  assert.equal(exactImport.project.metadata.payload, exactImportPayload);
  importTarget.metadata.payload += "x";
  assert.equal(Buffer.byteLength(JSON.stringify(importTarget), "utf8") < maxBytes, true);
  const blockedImport = importProjectQuoteRevisionHistoryFileIntoProject(importTarget, standalone.json);
  assert.equal(blockedImport.status, "blocked");
  assert.equal(blockedImport.project, null);
  assert.equal(blockedImport.history, null);
  assert.equal(importTarget.metadata.payload.length, exactImportPayload.length + 1);
  assert.equal(Object.hasOwn(importTarget, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false);
});

test("DOM-181 counts escaped control characters and lone surrogates at the project-envelope byte boundary", () => {
  const maxBytes = PROJECT_QUOTE_REVISION_PROJECT_ENVELOPE_MAX_BYTES;
  const escapedPayloadPrefix = "\u0000\u001f\n\t\uD800x\uDC00🚀";

  function serializedUtf8Bytes(project) {
    const serialized = JSON.stringify(project);
    assert.ok(serialized.includes("\\u0000"));
    assert.ok(serialized.includes("\\u001f"));
    assert.ok(serialized.includes("\\n"));
    assert.ok(serialized.includes("\\t"));
    assert.ok(serialized.includes("\\ud800"));
    assert.ok(serialized.includes("\\udc00"));
    assert.ok(serialized.includes("🚀"));
    return Buffer.byteLength(serialized, "utf8");
  }

  function createProjectWithExactUtf8Bytes(totalBytes) {
    const project = createV2Project({ metadata: { payload: escapedPayloadPrefix } });
    const baseBytes = serializedUtf8Bytes(project);
    const paddingBytes = totalBytes - baseBytes;
    assert.ok(paddingBytes >= 0);
    project.metadata.payload += "x".repeat(paddingBytes);
    assert.equal(serializedUtf8Bytes(project), totalBytes);
    return project;
  }

  const readTarget = createProjectWithExactUtf8Bytes(maxBytes);
  const exactRead = readProjectQuoteRevisionHistoryFromProjectFile(readTarget);
  assert.equal(exactRead.status, "empty", exactRead.diagnostics.join("; "));
  assert.equal(exactRead.history?.revisions.length, 0);
  readTarget.metadata.payload += "x";
  assert.equal(serializedUtf8Bytes(readTarget), maxBytes + 1);
  const blockedRead = readProjectQuoteRevisionHistoryFromProjectFile(readTarget);
  assert.equal(blockedRead.status, "blocked");
  assert.equal(blockedRead.projectId, null);
  assert.equal(blockedRead.history, null);

  const baseAppend = appendProjectQuoteRevisionToProjectFile(
    createV2Project({ metadata: { payload: escapedPayloadPrefix } }),
    createRevision()
  );
  assert.equal(baseAppend.status, "ready", baseAppend.diagnostics.join("; "));
  assert.ok(baseAppend.project);
  const appendPaddingBytes = maxBytes - serializedUtf8Bytes(baseAppend.project);
  assert.ok(appendPaddingBytes > 0);
  const appendTarget = createV2Project({
    metadata: { payload: escapedPayloadPrefix + "x".repeat(appendPaddingBytes) }
  });
  assert.ok(serializedUtf8Bytes(appendTarget) < maxBytes);
  const exactAppend = appendProjectQuoteRevisionToProjectFile(appendTarget, createRevision());
  assert.equal(exactAppend.status, "ready", exactAppend.diagnostics.join("; "));
  assert.ok(exactAppend.project);
  assert.equal(serializedUtf8Bytes(exactAppend.project), maxBytes);
  assert.equal(exactAppend.history?.revisions.length, 1);
  const appendPayloadBeforeOverflow = appendTarget.metadata.payload;
  appendTarget.metadata.payload += "x";
  const blockedAppendInput = JSON.stringify(appendTarget);
  assert.ok(Buffer.byteLength(blockedAppendInput, "utf8") < maxBytes);
  const blockedAppend = appendProjectQuoteRevisionToProjectFile(appendTarget, createRevision());
  assert.equal(blockedAppend.status, "blocked");
  assert.equal(blockedAppend.project, null);
  assert.equal(blockedAppend.history, null);
  assert.equal(JSON.stringify(appendTarget), blockedAppendInput);
  assert.equal(appendTarget.metadata.payload, appendPayloadBeforeOverflow + "x");
  assert.equal(Object.hasOwn(appendTarget, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false);

  const source = appendProjectQuoteRevisionToProjectFile(createV2Project(), createRevision());
  assert.equal(source.status, "ready", source.diagnostics.join("; "));
  assert.ok(source.history);
  const standalone = serializeProjectQuoteRevisionHistoryFile(source.history);
  assert.equal(standalone.status, "ready", standalone.diagnostics.join("; "));
  assert.ok(standalone.json);
  const baseImport = importProjectQuoteRevisionHistoryFileIntoProject(
    createV2Project({ metadata: { payload: escapedPayloadPrefix } }),
    standalone.json
  );
  assert.equal(baseImport.status, "ready", baseImport.diagnostics.join("; "));
  assert.ok(baseImport.project);
  const importPaddingBytes = maxBytes - serializedUtf8Bytes(baseImport.project);
  assert.ok(importPaddingBytes > 0);
  const importTarget = createV2Project({
    metadata: { payload: escapedPayloadPrefix + "x".repeat(importPaddingBytes) }
  });
  assert.ok(serializedUtf8Bytes(importTarget) < maxBytes);
  const exactImport = importProjectQuoteRevisionHistoryFileIntoProject(importTarget, standalone.json);
  assert.equal(exactImport.status, "ready", exactImport.diagnostics.join("; "));
  assert.ok(exactImport.project);
  assert.equal(serializedUtf8Bytes(exactImport.project), maxBytes);
  assert.equal(exactImport.history?.revisions.length, 1);
  const importPayloadBeforeOverflow = importTarget.metadata.payload;
  importTarget.metadata.payload += "x";
  const blockedImportInput = JSON.stringify(importTarget);
  assert.ok(Buffer.byteLength(blockedImportInput, "utf8") < maxBytes);
  const blockedImport = importProjectQuoteRevisionHistoryFileIntoProject(importTarget, standalone.json);
  assert.equal(blockedImport.status, "blocked");
  assert.equal(blockedImport.project, null);
  assert.equal(blockedImport.history, null);
  assert.equal(JSON.stringify(importTarget), blockedImportInput);
  assert.equal(importTarget.metadata.payload, importPayloadBeforeOverflow + "x");
  assert.equal(Object.hasOwn(importTarget, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false);
});


test("DOM-195 imports a legacy-to-strict standalone history into an empty v2 project, then appends after restore without overwriting it", () => {
  const legacyCreated = createProjectQuoteRevision({
    projectId: "project-42",
    revisionId: "quote-r1",
    revisionNumber: 1,
    createdAt: "2026-11-17T20:00:00Z",
    previousRevision: null,
    pricingSnapshot: structuredClone(snapshotResult.snapshot)
  });
  assert.equal(legacyCreated.status, "ready");
  assert.ok(legacyCreated.revision);
  assert.equal(Object.hasOwn(legacyCreated.revision, "sourceIntegrityVersion"), false);

  const sourceProject = createV2Project({
    quoteRevisionHistory: {
      schemaVersion: 1,
      projectId: "project-42",
      revisions: [legacyCreated.revision]
    }
  });
  const sourceBefore = JSON.stringify(sourceProject);
  const sourceAppend = appendProjectQuoteRevisionToProjectFile(sourceProject, createRevision({
    revisionId: "quote-r2",
    createdAt: "2026-11-18T01:00:00Z"
  }));
  assert.equal(sourceAppend.status, "ready", sourceAppend.diagnostics.join("; "));
  assert.ok(sourceAppend.history);
  assert.deepEqual(sourceAppend.history.revisions.map((revision) => revision.revisionNumber), [1, 2]);
  assert.deepEqual(sourceAppend.history.revisions.map((revision) => revision.previousRevisionId), [null, "quote-r1"]);
  assert.equal(Object.hasOwn(sourceAppend.history.revisions[0], "sourceIntegrityVersion"), false);
  assert.equal(sourceAppend.history.revisions[1].sourceIntegrityVersion, 1);
  assert.equal(JSON.stringify(sourceProject), sourceBefore);

  const standalone = serializeProjectQuoteRevisionHistoryFile(sourceAppend.history);
  assert.equal(standalone.status, "ready", standalone.diagnostics.join("; "));
  assert.ok(standalone.json);
  const sourceHistoryBeforeImport = JSON.stringify(sourceAppend.history);

  const target = JSON.parse('{"format":"MobilyaCAD","formatVersion":2,"projectId":"project-42","room":{"width":4000,"length":5000,"height":2800,"unit":"mm"},"furniture":[],"materials":[],"metadata":{"owner":"workshop","custom":{"label":"keep","__proto__":{"nestedMarker":"preserved"}}},"__proto__":{"envelopeMarker":"preserved"}}');
  const targetBefore = JSON.stringify(target);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(target, standalone.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);
  assert.ok(imported.history);
  assert.equal(imported.history.revisions.length, 2);
  assert.deepEqual(imported.history, sourceAppend.history);
  assert.equal(Object.hasOwn(imported.history.revisions[0], "sourceIntegrityVersion"), false);
  assert.equal(imported.history.revisions[1].sourceIntegrityVersion, 1);
  assert.equal(JSON.stringify(target), targetBefore);
  assert.equal(Object.hasOwn(target, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false);

  const importedRootPrototypeData = Object.getOwnPropertyDescriptor(imported.project, "__proto__");
  assert.ok(importedRootPrototypeData);
  assert.equal("value" in importedRootPrototypeData, true);
  assert.deepEqual(importedRootPrototypeData.value, { envelopeMarker: "preserved" });
  assert.equal(Object.getPrototypeOf(imported.project), Object.prototype);
  assert.equal(imported.project.metadata.owner, "workshop");
  assert.equal(Object.hasOwn(imported.project.metadata.custom, "__proto__"), true);
  assert.deepEqual(imported.project.metadata.custom["__proto__"], { nestedMarker: "preserved" });

  const restored = JSON.parse(JSON.stringify(imported.project));
  const restoredBeforeAppend = JSON.stringify(restored);
  const appended = appendProjectQuoteRevisionToProjectFile(restored, createRevision({
    revisionId: "quote-r3",
    createdAt: "2026-11-19T01:00:00Z"
  }));
  assert.equal(appended.status, "ready", appended.diagnostics.join("; "));
  assert.ok(appended.project);
  assert.ok(appended.history);
  assert.deepEqual(appended.history.revisions.map((revision) => revision.revisionId), [
    "quote-r1",
    "quote-r2",
    "quote-r3"
  ]);
  assert.deepEqual(appended.history.revisions.map((revision) => revision.revisionNumber), [1, 2, 3]);
  assert.deepEqual(appended.history.revisions.map((revision) => revision.previousRevisionId), [
    null,
    "quote-r1",
    "quote-r2"
  ]);
  assert.deepEqual(
    appended.history.revisions.map((revision) => Object.hasOwn(revision, "sourceIntegrityVersion") ? revision.sourceIntegrityVersion : null),
    [null, 1, 1]
  );
  assert.equal(JSON.stringify(restored), restoredBeforeAppend);
  assert.equal(JSON.stringify(target), targetBefore);
  assert.equal(JSON.stringify(sourceAppend.history), sourceHistoryBeforeImport);

  const reloaded = JSON.parse(JSON.stringify(appended.project));
  assert.equal(Object.getPrototypeOf(reloaded), Object.prototype);
  assert.equal(Object.hasOwn(reloaded, "__proto__"), true);
  assert.deepEqual(reloaded["__proto__"], { envelopeMarker: "preserved" });
  assert.equal(Object.hasOwn(reloaded.metadata.custom, "__proto__"), true);
  assert.deepEqual(reloaded.metadata.custom["__proto__"], { nestedMarker: "preserved" });
  assert.equal(({}).envelopeMarker, undefined);
  assert.equal(({}).nestedMarker, undefined);

  const reloadedHistory = readProjectQuoteRevisionHistoryFromProjectFile(reloaded);
  assert.equal(reloadedHistory.status, "ready", reloadedHistory.diagnostics.join("; "));
  assert.deepEqual(reloadedHistory.history, appended.history);

  const finalExport = serializeProjectQuoteRevisionHistoryFile(reloadedHistory.history);
  assert.equal(finalExport.status, "ready", finalExport.diagnostics.join("; "));
  assert.ok(finalExport.json);
  const finalParsed = parseProjectQuoteRevisionHistoryFile(finalExport.json);
  assert.equal(finalParsed.status, "ready", finalParsed.diagnostics.join("; "));
  assert.deepEqual(finalParsed.history, reloadedHistory.history);

  const reloadedBeforeOverwrite = JSON.stringify(reloaded);
  const overwrite = importProjectQuoteRevisionHistoryFileIntoProject(reloaded, finalExport.json);
  assert.equal(overwrite.status, "blocked");
  assert.equal(overwrite.project, null);
  assert.equal(overwrite.history, null);
  assert.match(overwrite.diagnostics.join(" | "), /sessizce değiştiremez/);
  assert.equal(JSON.stringify(reloaded), reloadedBeforeOverwrite);
});


test("DOM-196 reconciles mixed legacy/strict manifest audits through standalone import, project restore and append", () => {
  const createManifestSnapshot = (partId, manifestVersion, sourceReference) => {
    const snapshot = createStockBasisSnapshot();
    snapshot.materialCostBasis.stockSheetGroups[0].sourcePartIds = [partId];
    snapshot.materialCostBasis.stockSheetGroups[0].sourceReference = sourceReference;
    if (manifestVersion === 1) {
      snapshot.materialCostBasis.schemaVersion = 1;
      delete snapshot.materialCostBasis.sourcePartIds;
    } else {
      snapshot.materialCostBasis.schemaVersion = 2;
      snapshot.materialCostBasis.sourcePartIds = [partId];
    }
    return snapshot;
  };
  const legacyCreated = createProjectQuoteRevision({
    projectId: "project-42",
    revisionId: "quote-r1",
    revisionNumber: 1,
    createdAt: "2026-11-17T20:00:00Z",
    previousRevision: null,
    pricingSnapshot: createManifestSnapshot("legacy-part", 1, "legacy-sheet-source:v1")
  });
  assert.equal(legacyCreated.status, "ready", legacyCreated.diagnostics.join("; "));
  assert.ok(legacyCreated.revision);
  assert.equal(Object.hasOwn(legacyCreated.revision, "sourceIntegrityVersion"), false);

  const sourceProject = createV2Project({
    quoteRevisionHistory: {
      schemaVersion: 1,
      projectId: "project-42",
      revisions: [legacyCreated.revision]
    }
  });
  const sourceBefore = JSON.stringify(sourceProject);
  const sourceAppend = appendProjectQuoteRevisionToProjectFile(sourceProject, createRevision({
    revisionId: "quote-r2",
    createdAt: "2026-11-18T01:00:00Z",
    pricingSnapshot: createManifestSnapshot("strict-part", 2, "strict-sheet-source:v2")
  }));
  assert.equal(sourceAppend.status, "ready", sourceAppend.diagnostics.join("; "));
  assert.ok(sourceAppend.history);
  assert.deepEqual(
    sourceAppend.history.revisions.map((revision) => Object.hasOwn(revision, "sourceIntegrityVersion") ? revision.sourceIntegrityVersion : null),
    [null, 1]
  );
  assert.deepEqual(
    sourceAppend.history.revisions.map((revision) => revision.pricingSnapshot.materialCostBasis?.schemaVersion ?? null),
    [1, 2]
  );
  assert.equal(JSON.stringify(sourceProject), sourceBefore);
  const sourceHistoryBeforeImport = JSON.stringify(sourceAppend.history);

  const getAudits = (history) => {
    const sourceMap = calculateProjectQuoteRevisionSourceMapAudit(history);
    const integrity = calculateProjectQuoteRevisionSourceIntegrityAudit(history);
    assert.equal(sourceMap.status, "ready", sourceMap.diagnostics.join("; "));
    assert.equal(integrity.status, "ready", integrity.diagnostics.join("; "));
    assert.ok(sourceMap.audit);
    assert.ok(integrity.audit);
    return { sourceMap: sourceMap.audit, integrity: integrity.audit };
  };
  const sourceAudits = getAudits(sourceAppend.history);
  const sourceTotals = sourceAudits.sourceMap.totals;
  assert.deepEqual({
    purchase: sourceTotals.stockSheetPurchaseRevisionCount,
    manifestV2: sourceTotals.stockSheetManifestV2RevisionCount,
    legacyManifest: sourceTotals.stockSheetLegacyManifestRevisionCount,
    manifestPartReferences: sourceTotals.stockSheetManifestPartReferenceCount,
    manifestUniqueParts: sourceTotals.stockSheetManifestUniquePartIdCount,
    groupPartReferences: sourceTotals.stockSheetPartReferenceCount,
    groupUniqueParts: sourceTotals.stockSheetUniquePartIdCount
  }, {
    purchase: 2,
    manifestV2: 1,
    legacyManifest: 1,
    manifestPartReferences: 1,
    manifestUniqueParts: 1,
    groupPartReferences: 2,
    groupUniqueParts: 2
  });
  assert.deepEqual([
    sourceAudits.integrity.strictRevisionCount,
    sourceAudits.integrity.legacyRevisionCount,
    sourceAudits.integrity.stockSheetPurchaseRevisionCount,
    sourceAudits.integrity.stockSheetManifestV2RevisionCount,
    sourceAudits.integrity.stockSheetLegacyManifestRevisionCount,
    sourceAudits.integrity.stockSheetManifestPartReferenceCount,
    sourceAudits.integrity.stockSheetManifestUniquePartIdCount
  ], [1, 1, 2, 1, 1, 1, 1]);

  const standalone = serializeProjectQuoteRevisionHistoryFile(sourceAppend.history);
  assert.equal(standalone.status, "ready", standalone.diagnostics.join("; "));
  assert.ok(standalone.json);
  const target = JSON.parse('{"format":"MobilyaCAD","formatVersion":2,"projectId":"project-42","room":{"width":4000,"length":5000,"height":2800,"unit":"mm"},"furniture":[],"materials":[],"metadata":{"custom":{"__proto__":{"marker":"preserved"}}},"__proto__":{"envelopeMarker":"preserved"}}');
  const targetBefore = JSON.stringify(target);
  const imported = importProjectQuoteRevisionHistoryFileIntoProject(target, standalone.json);
  assert.equal(imported.status, "ready", imported.diagnostics.join("; "));
  assert.ok(imported.project);
  assert.ok(imported.history);
  assert.deepEqual(getAudits(imported.history), sourceAudits);
  assert.equal(JSON.stringify(target), targetBefore);
  assert.equal(Object.hasOwn(target, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false);
  assert.equal(Object.getPrototypeOf(imported.project), Object.prototype);
  assert.deepEqual(imported.project["__proto__"], { envelopeMarker: "preserved" });
  assert.deepEqual(imported.project.metadata.custom["__proto__"], { marker: "preserved" });

  const restoredProject = JSON.parse(JSON.stringify(imported.project));
  const restored = readProjectQuoteRevisionHistoryFromProjectFile(restoredProject);
  assert.equal(restored.status, "ready", restored.diagnostics.join("; "));
  assert.ok(restored.history);
  const restoredAudits = getAudits(restored.history);
  assert.deepEqual(restoredAudits, sourceAudits);
  assert.equal(restoredAudits.sourceMap.revisions[0].stockSheetManifestVersion, null);
  assert.equal(restoredAudits.sourceMap.revisions[0].stockSheetManifestPartCount, null);
  assert.equal(restoredAudits.sourceMap.revisions[1].stockSheetManifestVersion, 2);
  assert.equal(restoredAudits.sourceMap.revisions[1].stockSheetManifestPartCount, 1);

  const legacyToStrict = compareProjectQuoteRevisionStockSheetGroups(restored.history, "quote-r1", "quote-r2");
  const legacyToStrictSourceMap = compareProjectQuoteRevisionSourceMaps(restored.history, "quote-r1", "quote-r2");
  assert.equal(legacyToStrict.status, "ready", legacyToStrict.diagnostics.join("; "));
  assert.equal(legacyToStrictSourceMap.status, "ready", legacyToStrictSourceMap.diagnostics.join("; "));
  assert.equal(legacyToStrict.comparison?.stockSheetManifestComparison.status, "from-unavailable");
  assert.deepEqual(
    legacyToStrictSourceMap.comparison?.stockSheetManifestComparison,
    legacyToStrict.comparison?.stockSheetManifestComparison
  );

  const restoredBeforeAppend = JSON.stringify(restoredProject);
  const appended = appendProjectQuoteRevisionToProjectFile(restoredProject, createRevision({
    revisionId: "quote-r3",
    createdAt: "2026-11-19T01:00:00Z"
  }));
  assert.equal(appended.status, "ready", appended.diagnostics.join("; "));
  assert.ok(appended.project);
  assert.ok(appended.history);
  assert.equal(JSON.stringify(restoredProject), restoredBeforeAppend);
  assert.deepEqual(
    appended.history.revisions.map((revision) => Object.hasOwn(revision, "sourceIntegrityVersion") ? revision.sourceIntegrityVersion : null),
    [null, 1, 1]
  );
  assert.equal(appended.history.revisions[2].pricingSnapshot.materialCostBasis, undefined);

  const appendedAudits = getAudits(appended.history);
  assert.equal(appendedAudits.sourceMap.revisionCount, 3);
  assert.equal(appendedAudits.integrity.revisionCount, 3);
  assert.equal(appendedAudits.integrity.strictRevisionCount, 2);
  assert.equal(appendedAudits.integrity.legacyRevisionCount, 1);
  assert.deepEqual({
    purchase: appendedAudits.sourceMap.totals.stockSheetPurchaseRevisionCount,
    manifestV2: appendedAudits.sourceMap.totals.stockSheetManifestV2RevisionCount,
    legacyManifest: appendedAudits.sourceMap.totals.stockSheetLegacyManifestRevisionCount,
    manifestPartReferences: appendedAudits.sourceMap.totals.stockSheetManifestPartReferenceCount,
    manifestUniqueParts: appendedAudits.sourceMap.totals.stockSheetManifestUniquePartIdCount,
    groupPartReferences: appendedAudits.sourceMap.totals.stockSheetPartReferenceCount,
    groupUniqueParts: appendedAudits.sourceMap.totals.stockSheetUniquePartIdCount
  }, {
    purchase: 2,
    manifestV2: 1,
    legacyManifest: 1,
    manifestPartReferences: 1,
    manifestUniqueParts: 1,
    groupPartReferences: 2,
    groupUniqueParts: 2
  });

  const deduplicatedTotals = new Set([
    "uniquePartIdCount",
    "uniqueHardwareFurnitureIdCount",
    "uniqueHardwareBomReferenceCount",
    "stockSheetUniquePartIdCount",
    "stockSheetManifestUniquePartIdCount"
  ]);
  for (const [key, value] of Object.entries(appendedAudits.sourceMap.totals)) {
    if (deduplicatedTotals.has(key)) continue;
    const before = sourceAudits.sourceMap.totals[key];
    const added = appendedAudits.sourceMap.revisions[2].counts[key];
    if (typeof value === "number") {
      assert.equal(value, before + added, key);
    } else {
      for (const nestedKey of Object.keys(value)) {
        assert.equal(value[nestedKey], before[nestedKey] + added[nestedKey], key + "." + nestedKey);
      }
    }
  }

  const strictToMissing = compareProjectQuoteRevisionStockSheetGroups(appended.history, "quote-r2", "quote-r3");
  assert.equal(strictToMissing.status, "ready", strictToMissing.diagnostics.join("; "));
  assert.equal(strictToMissing.comparison?.stockSheetManifestComparison.status, "to-unavailable");

  const reloadedProject = JSON.parse(JSON.stringify(appended.project));
  const reloaded = readProjectQuoteRevisionHistoryFromProjectFile(reloadedProject);
  assert.equal(reloaded.status, "ready", reloaded.diagnostics.join("; "));
  assert.ok(reloaded.history);
  const finalExport = serializeProjectQuoteRevisionHistoryFile(reloaded.history);
  assert.equal(finalExport.status, "ready", finalExport.diagnostics.join("; "));
  assert.ok(finalExport.json);
  const finalParsed = parseProjectQuoteRevisionHistoryFile(finalExport.json);
  assert.equal(finalParsed.status, "ready", finalParsed.diagnostics.join("; "));
  assert.deepEqual(finalParsed.history, appended.history);
  assert.deepEqual(getAudits(finalParsed.history), appendedAudits);
  assert.equal(JSON.stringify(sourceAppend.history), sourceHistoryBeforeImport);
  assert.equal(JSON.stringify(target), targetBefore);
  assert.equal(({}).envelopeMarker, undefined);
  assert.equal(({}).marker, undefined);
});

test("DOM-388 opaque Proxy reflection failures never leak trap messages in quote-revision project file read/append/import", () => {
  const secret = "secret-proxy-token-dom388";
  const descriptorTrapProject = (key) => new Proxy(createV2Project(), {
    getOwnPropertyDescriptor(target, property) {
      if (property === key) throw new Error(secret);
      return Reflect.getOwnPropertyDescriptor(target, property);
    }
  });

  const rootTrap = descriptorTrapProject("format");
  const rootRead = readProjectQuoteRevisionHistoryFromProjectFile(rootTrap);
  assert.equal(rootRead.status, "blocked");
  assert.equal(rootRead.history, null);
  assert.deepEqual(rootRead.diagnostics, ["Proje zarfı JSON dışı nesne alanı içeriyor."]);
  assert.equal(JSON.stringify(rootRead).includes(secret), false);
  const rootAppend = appendProjectQuoteRevisionToProjectFile(rootTrap, createRevision());
  assert.equal(rootAppend.status, "blocked");
  assert.equal(rootAppend.project, null);
  assert.equal(rootAppend.history, null);
  assert.deepEqual(rootAppend.diagnostics, ["Proje zarfı JSON dışı nesne alanı içeriyor."]);
  assert.equal(JSON.stringify(rootAppend).includes(secret), false);
  const rootImport = importProjectQuoteRevisionHistoryFileIntoProject(rootTrap, "{}");
  assert.equal(rootImport.status, "blocked");
  assert.equal(rootImport.project, null);
  assert.equal(rootImport.history, null);
  assert.deepEqual(rootImport.diagnostics, ["Proje zarfı JSON dışı nesne alanı içeriyor."]);
  assert.equal(JSON.stringify(rootImport).includes(secret), false);

  const historyTrap = descriptorTrapProject(PROJECT_QUOTE_REVISION_HISTORY_FIELD);
  const historyAppend = appendProjectQuoteRevisionToProjectFile(historyTrap, createRevision());
  assert.equal(historyAppend.status, "blocked");
  assert.equal(historyAppend.project, null);
  assert.equal(historyAppend.history, null);
  assert.deepEqual(historyAppend.diagnostics, ["Proje teklif revizyon kapasitesi güvenli biçimde doğrulanamadı."]);
  assert.equal(JSON.stringify(historyAppend).includes(secret), false);
  const historyImport = importProjectQuoteRevisionHistoryFileIntoProject(historyTrap, "{}");
  assert.equal(historyImport.status, "blocked");
  assert.equal(historyImport.project, null);
  assert.equal(historyImport.history, null);
  assert.deepEqual(historyImport.diagnostics, ["Mevcut proje teklif revizyon geçmişi güvenli biçimde doğrulanamadı."]);
  assert.equal(JSON.stringify(historyImport).includes(secret), false);

  const nestedTrapProject = createV2Project({
    metadata: new Proxy({ label: "proxy" }, {
      ownKeys() { throw new Error(secret); }
    })
  });
  const nestedRead = readProjectQuoteRevisionHistoryFromProjectFile(nestedTrapProject);
  assert.equal(nestedRead.status, "blocked");
  assert.equal(nestedRead.history, null);
  assert.deepEqual(nestedRead.diagnostics, ["Proje JSON v2 zarfı kaynak sınırları doğrulanamadı."]);
  assert.equal(JSON.stringify(nestedRead).includes(secret), false);
  const nestedAppend = appendProjectQuoteRevisionToProjectFile(nestedTrapProject, createRevision());
  assert.equal(nestedAppend.status, "blocked");
  assert.equal(nestedAppend.project, null);
  assert.equal(nestedAppend.history, null);
  assert.deepEqual(nestedAppend.diagnostics, ["Proje zarfı güvenli biçimde kopyalanamadı."]);
  assert.equal(JSON.stringify(nestedAppend).includes(secret), false);

  const denseProject = createV2Project();
  const denseAppend = appendProjectQuoteRevisionToProjectFile(denseProject, createRevision());
  assert.equal(denseAppend.status, "ready", denseAppend.diagnostics.join("; "));
  assert.ok(denseAppend.project);
  assert.equal(denseAppend.history?.projectId, "project-42");
  assert.equal(denseAppend.history?.revisions.length, 1);
  assert.equal(Object.hasOwn(denseProject, PROJECT_QUOTE_REVISION_HISTORY_FIELD), false);
  const denseRead = readProjectQuoteRevisionHistoryFromProjectFile(denseAppend.project);
  assert.equal(denseRead.status, "ready", denseRead.diagnostics.join("; "));
  assert.deepEqual(denseRead.history, denseAppend.history);
});
