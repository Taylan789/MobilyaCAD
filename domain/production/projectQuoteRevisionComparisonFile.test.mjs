import assert from "node:assert/strict";
import test from "node:test";

import {
  appendProjectQuoteRevision,
  compareProjectQuoteRevisions,
  createProjectQuoteRevision
} from "./projectQuoteRevision.ts";
import { calculateCabinetProjectProductionWithDiagnostics } from "./projectProduction.ts";
import { createProjectQuotePricingSnapshot } from "./projectQuotePricingSnapshot.ts";
import {
  parseProjectQuoteRevisionHistoryFile,
  serializeProjectQuoteRevisionHistoryFile
} from "./projectQuoteRevisionFile.ts";
import {
  parseProjectQuoteRevisionComparisonFile,
  PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE,
  serializeProjectQuoteRevisionComparisonFile
} from "./projectQuoteRevisionComparisonFile.ts";
import { serializeProjectQuoteRevisionComparisonCsv } from "./projectQuoteRevisionComparisonCsv.ts";


function quoteAdjustmentLine(category, description, sourceId, sourceReference, amount) {
  return { category, description, quantity: 1, unit: "kalem", unitPriceMinor: amount, lineTotalMinor: amount,
    currencyCode: "TRY", sourceReference, sourceType: "quote-adjustment", sourceId };
}
function quoteAdjustmentChanges() {
  return [
    { type: "changed", from: quoteAdjustmentLine("waste", "Manuel fire", "waste-adjustment-changed", "fire:v1", 100),
      to: quoteAdjustmentLine("waste", "Manuel fire", "waste-adjustment-changed", "fire:v2", 150) },
    { type: "added", from: null, to: quoteAdjustmentLine("waste", "Eklenen fire", "waste-adjustment-added", "fire:add:v1", 100) },
    { type: "removed", from: quoteAdjustmentLine("waste", "Eski fire", "waste-adjustment-removed", "fire:remove:v1", 25), to: null },
    { type: "changed", from: quoteAdjustmentLine("profit", "Manuel kâr", "profit-adjustment-changed", "profit:v1", 300),
      to: quoteAdjustmentLine("profit", "Manuel kâr", "profit-adjustment-changed", "profit:v2", 350) },
    { type: "added", from: null, to: quoteAdjustmentLine("profit", "Eklenen kâr", "profit-adjustment-added", "profit:add:v1", 200) },
    { type: "removed", from: quoteAdjustmentLine("profit", "Eski kâr", "profit-adjustment-removed", "profit:remove:v1", 50), to: null }
  ];
}
function assertQuoteAdjustmentProvenance(comparison) {
  const changes = comparison.lineChanges.filter(change => (change.from ?? change.to)?.sourceType === "quote-adjustment");
  assert.equal(changes.length, 6);
  assert.deepEqual(changes.reduce((counts, change) => { counts[change.type] += 1; return counts; }, { added: 0, removed: 0, changed: 0 }),
    { added: 2, removed: 2, changed: 2 });
  const summarize = line => line === null ? null : {
    sourceReference: line.sourceReference, lineTotalMinor: line.lineTotalMinor, category: line.category,
    sourceType: line.sourceType, unit: line.unit, currencyCode: line.currencyCode, quantity: line.quantity
  };
  const actual = changes.map(change => ({
    sourceId: (change.from ?? change.to).sourceId, type: change.type,
    from: summarize(change.from), to: summarize(change.to)
  })).sort((a, b) => a.sourceId < b.sourceId ? -1 : a.sourceId > b.sourceId ? 1 : 0);
  assert.deepEqual(actual, [
    { sourceId: "profit-adjustment-added", type: "added", from: null, to: {
      sourceReference: "profit:add:v1", lineTotalMinor: 200, category: "profit", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    } },
    { sourceId: "profit-adjustment-changed", type: "changed", from: {
      sourceReference: "profit:v1", lineTotalMinor: 300, category: "profit", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    }, to: {
      sourceReference: "profit:v2", lineTotalMinor: 350, category: "profit", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    } },
    { sourceId: "profit-adjustment-removed", type: "removed", from: {
      sourceReference: "profit:remove:v1", lineTotalMinor: 50, category: "profit", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    }, to: null },
    { sourceId: "waste-adjustment-added", type: "added", from: null, to: {
      sourceReference: "fire:add:v1", lineTotalMinor: 100, category: "waste", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    } },
    { sourceId: "waste-adjustment-changed", type: "changed", from: {
      sourceReference: "fire:v1", lineTotalMinor: 100, category: "waste", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    }, to: {
      sourceReference: "fire:v2", lineTotalMinor: 150, category: "waste", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    } },
    { sourceId: "waste-adjustment-removed", type: "removed", from: {
      sourceReference: "fire:remove:v1", lineTotalMinor: 25, category: "waste", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    }, to: null }
  ]);
  assert.equal(comparison.categoryDeltasMinor.waste, 125);
  assert.equal(comparison.categoryDeltasMinor.profit, 200);
  assert.equal(comparison.grandTotalDeltaMinor, 1075);
  assert.equal(comparison.toGrandTotalMinor, 11075);
}

function readyComparisonResult() {
  return {
    status: "ready",
    diagnostics: [],
    comparison: {
      schemaVersion: 1,
      projectId: "project-42",
      fromRevisionId: "quote-r1",
      fromRevisionNumber: 1,
      toRevisionId: "quote-r2",
      toRevisionNumber: 2,
      currencyCode: "TRY",
      fromGrandTotalMinor: 10000,
      toGrandTotalMinor: 11075,
      grandTotalDeltaMinor: 1075,
      categoryDeltasMinor: {
        material: 1250,
        hardware: 0,
        labor: -500,
        operation: 0,
        waste: 125,
        profit: 200
      },
      lineChanges: [
        {
          type: "changed",
          from: {
            category: "material",
            description: "MDF Lam 18",
            quantity: 2,
            unit: "m2",
            unitPriceMinor: 2000,
            lineTotalMinor: 4000,
            currencyCode: "TRY",
            sourceReference: "material-list-v1",
            sourceType: "production-consumption",
            sourceId: "mdf-18",
            sourcePartIds: ["part-a", "part-b"],
            edgeDirection: "top"
          },
          to: {
            category: "material",
            description: "MDF Lam 18",
            quantity: 2,
            unit: "m2",
            unitPriceMinor: 2500,
            lineTotalMinor: 5000,
            currencyCode: "TRY",
            sourceReference: "material-list-v2",
            sourceType: "production-consumption",
            sourceId: "mdf-18",
            sourcePartIds: ["part-a", "part-b"],
            edgeDirection: "top"
          }
        },
        {
          type: "added",
          from: null,
          to: {
            category: "material",
            description: "Kenar bandı PVC (sağ)",
            quantity: 250,
            unit: "mm",
            unitPriceMinor: 1,
            lineTotalMinor: 250,
            currencyCode: "TRY",
            sourceReference: "edge-catalog-mm-v1",
            sourceType: "production-consumption",
            sourceId: "pvc-1",
            sourcePartIds: ["part-edge"],
            edgeDirection: "right"
          }
        },
        {
          type: "removed",
          from: {
            category: "labor",
            description: "Dolap montajı",
            quantity: 1,
            unit: "h",
            unitPriceMinor: 500,
            lineTotalMinor: 500,
            currencyCode: "TRY",
            sourceReference: "labor-tariff-v1",
            sourceType: "labor-operation",
            sourceId: "assembly",
            tariffId: "labor-hourly"
          },
          to: null
        },
        ...quoteAdjustmentChanges()
      ]
    }
  };
}

test("comparison JSON export round-trip exact currency, source, Part IDs and edge direction metadata", () => {
  const original = readyComparisonResult();
  const serialized = serializeProjectQuoteRevisionComparisonFile(original);

  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);
  const envelope = JSON.parse(serialized.json);
  assert.equal(envelope.fileType, PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE);
  assert.equal(envelope.schemaVersion, 2);
  assert.deepEqual(envelope.comparison, original.comparison);

  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.comparison, original.comparison);
  assert.equal(parsed.comparison?.currencyCode, "TRY");
  assert.equal(parsed.comparison?.lineChanges[0].from.unit, "m2");
  assert.equal(parsed.comparison?.lineChanges[0].to.sourceReference, "material-list-v2");
  assert.deepEqual(parsed.comparison?.lineChanges[0].to.sourcePartIds, ["part-a", "part-b"]);
  assert.equal(parsed.comparison?.lineChanges[1].to.edgeDirection, "right");
  assert.equal(parsed.comparison?.lineChanges[2].from.tariffId, "labor-hourly");
  assertQuoteAdjustmentProvenance(parsed.comparison);
});

test("legacy JSON v1 comparisons remain readable without catalog resource metadata", () => {
  const original = readyComparisonResult();
  const legacyEnvelope = {
    fileType: PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE,
    schemaVersion: 1,
    comparison: original.comparison
  };
  const parsed = parseProjectQuoteRevisionComparisonFile(JSON.stringify(legacyEnvelope));
  assert.equal(parsed.status, "ready");
  assert.equal(parsed.file.schemaVersion, 1);
  assert.deepEqual(parsed.comparison, original.comparison);
});

test("JSON v2 preserves complete catalog resource identity and rejects partial or mismatched metadata", () => {
  const original = readyComparisonResult();
  const materialChange = original.comparison.lineChanges[0];
  for (const line of [materialChange.from, materialChange.to]) {
    line.resourceType = "material";
    line.resourceId = "mdf-18";
    line.resourceUnit = "m2";
  }
  const edgeBandLine = original.comparison.lineChanges[1].to;
  edgeBandLine.resourceType = "edge-banding";
  edgeBandLine.resourceId = "pvc-1";
  edgeBandLine.resourceUnit = "mm";
  const serialized = serializeProjectQuoteRevisionComparisonFile(original);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.equal(JSON.parse(serialized.json).schemaVersion, 2);
  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.comparison, original.comparison);
  assert.equal(parsed.comparison.lineChanges[1].to.resourceId, "pvc-1");

  const partial = structuredClone(original);
  delete partial.comparison.lineChanges[0].to.resourceId;
  assert.equal(serializeProjectQuoteRevisionComparisonFile(partial).status, "blocked");
  const mismatched = structuredClone(original);
  mismatched.comparison.lineChanges[0].to.resourceUnit = "kg";
  assert.equal(serializeProjectQuoteRevisionComparisonFile(mismatched).status, "blocked");

  const legacyWithMetadata = structuredClone(original);
  legacyWithMetadata.comparison.lineChanges[0].to.resourceType = "material";
  legacyWithMetadata.comparison.lineChanges[0].to.resourceId = "mdf-18";
  legacyWithMetadata.comparison.lineChanges[0].to.resourceUnit = "m2";
  const legacyParse = parseProjectQuoteRevisionComparisonFile(JSON.stringify({
    fileType: PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE,
    schemaVersion: 1,
    comparison: legacyWithMetadata.comparison
  }));
  assert.equal(legacyParse.status, "blocked");
});

test("comparison JSON preserves mm and m as distinct added/removed lines without conversion", () => {
  const result = {
    status: "ready",
    diagnostics: [],
    comparison: {
      schemaVersion: 1,
      projectId: "project-42",
      fromRevisionId: "quote-r1",
      fromRevisionNumber: 1,
      toRevisionId: "quote-r2",
      toRevisionNumber: 2,
      currencyCode: "TRY",
      fromGrandTotalMinor: 1000,
      toGrandTotalMinor: 1000,
      grandTotalDeltaMinor: 0,
      categoryDeltasMinor: { material: 0, hardware: 0, labor: 0, operation: 0, waste: 0, profit: 0 },
      lineChanges: [
        {
          type: "removed",
          from: {
            category: "material", description: "PVC", quantity: 300, unit: "mm",
            unitPriceMinor: 1, lineTotalMinor: 300, currencyCode: "TRY",
            sourceType: "production-consumption", sourceId: "pvc", sourcePartIds: ["part-1"]
          },
          to: null
        },
        {
          type: "added",
          from: null,
          to: {
            category: "material", description: "PVC", quantity: 0.3, unit: "m",
            unitPriceMinor: 1000, lineTotalMinor: 300, currencyCode: "TRY",
            sourceType: "production-consumption", sourceId: "pvc", sourcePartIds: ["part-1"]
          }
        }
      ]
    }
  };
  const serialized = serializeProjectQuoteRevisionComparisonFile(result);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.comparison?.lineChanges.map((change) => change.type), ["removed", "added"]);
  assert.equal(parsed.comparison?.lineChanges[0].from.unit, "mm");
  assert.equal(parsed.comparison?.lineChanges[1].to.unit, "m");
  assert.equal(parsed.comparison?.grandTotalDeltaMinor, 0);
});

test("tampered line/category totals block serialization without a partial JSON result", () => {
  const tampered = readyComparisonResult();
  tampered.comparison.categoryDeltasMinor.material = 1000;
  tampered.comparison.categoryDeltasMinor.labor = -250;
  const serialized = serializeProjectQuoteRevisionComparisonFile(tampered);

  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.json, null);
  assert.match(serialized.diagnostics[0], /satır farkları kategori toplam farkıyla uyuşmuyor/);

  const valid = serializeProjectQuoteRevisionComparisonFile(readyComparisonResult());
  assert.equal(valid.status, "ready");
  const malformedTotals = JSON.parse(valid.json);
  malformedTotals.comparison.categoryDeltasMinor.material += 1;
  const parsedMalformed = parseProjectQuoteRevisionComparisonFile(JSON.stringify(malformedTotals));
  assert.equal(parsedMalformed.status, "blocked");
  assert.equal(parsedMalformed.file, null);
  assert.equal(parsedMalformed.comparison, null);
});

test("DOM-096 JSON import/export blocks duplicate line identities without partial payload", () => {
  const duplicateResult = readyComparisonResult();
  const duplicate = structuredClone(duplicateResult.comparison.lineChanges[0]);
  duplicateResult.comparison.lineChanges.push(duplicate);
  duplicateResult.comparison.categoryDeltasMinor.material += 1000;
  duplicateResult.comparison.grandTotalDeltaMinor += 1000;
  duplicateResult.comparison.toGrandTotalMinor += 1000;
  const serializedDuplicate = serializeProjectQuoteRevisionComparisonFile(duplicateResult);
  assert.equal(serializedDuplicate.status, "blocked");
  assert.equal(serializedDuplicate.json, null);
  assert.match(serializedDuplicate.diagnostics[0], /yineleniyor/);

  const valid = serializeProjectQuoteRevisionComparisonFile(readyComparisonResult());
  assert.equal(valid.status, "ready");
  const duplicateImport = JSON.parse(valid.json);
  const repeated = structuredClone(duplicateImport.comparison.lineChanges[0]);
  duplicateImport.comparison.lineChanges.push(repeated);
  duplicateImport.comparison.categoryDeltasMinor.material += 1000;
  duplicateImport.comparison.grandTotalDeltaMinor += 1000;
  duplicateImport.comparison.toGrandTotalMinor += 1000;
  const parsedDuplicate = parseProjectQuoteRevisionComparisonFile(JSON.stringify(duplicateImport));
  assert.equal(parsedDuplicate.status, "blocked");
  assert.equal(parsedDuplicate.file, null);
  assert.equal(parsedDuplicate.comparison, null);
  assert.match(parsedDuplicate.diagnostics[0], /yineleniyor/);
});

test("unknown fields and unsupported comparison versions are rejected during parse", () => {
  const valid = serializeProjectQuoteRevisionComparisonFile(readyComparisonResult());
  assert.equal(valid.status, "ready");
  const unknown = JSON.parse(valid.json);
  unknown.comparison.extra = true;
  const unknownResult = parseProjectQuoteRevisionComparisonFile(JSON.stringify(unknown));
  assert.equal(unknownResult.status, "blocked");
  assert.equal(unknownResult.file, null);
  assert.equal(unknownResult.comparison, null);

  const unsupported = JSON.parse(valid.json);
  unsupported.schemaVersion = 5;
  const unsupportedResult = parseProjectQuoteRevisionComparisonFile(JSON.stringify(unsupported));
  assert.equal(unsupportedResult.status, "blocked");
  assert.equal(unsupportedResult.comparison, null);
});

test("blocked comparison and malformed JSON do not produce export data", () => {
  const blocked = serializeProjectQuoteRevisionComparisonFile({
    status: "blocked",
    comparison: null,
    diagnostics: ["currency mismatch"]
  });
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.json, null);

  const malformed = parseProjectQuoteRevisionComparisonFile("{");
  assert.equal(malformed.status, "blocked");
  assert.equal(malformed.file, null);
  assert.equal(malformed.comparison, null);

  const nonString = parseProjectQuoteRevisionComparisonFile({ fileType: "wrong" });
  assert.equal(nonString.status, "blocked");
  assert.equal(nonString.file, null);
});


function createRollPricingSnapshot({ rollCount, rollLengthMm, unitPriceMinor, planSourceReference, priceSourceReference }) {
  const lineTotalMinor = rollCount * unitPriceMinor;
  return {
    schemaVersion: 1,
    quotedOn: "2026-11-20",
    consumptionPriceList: { catalogId: "edge-roll-price-list", version: "2026-11", effectiveFrom: "2026-11-01" },
    laborOperationTariffList: null,
    quoteSummary: {
      status: "ready", currencyCode: "TRY", requiredLineCount: 1, pricedLineCount: 1,
      missingPrices: [], missingTariffs: [], diagnostics: [],
      lineSources: [{
        costLineId: "roll-cost-1", sourceType: "production-consumption", sourceId: "pvc-roll",
        sourcePartIds: ["part-a", "part-b"], resourceType: "edge-banding", resourceId: "pvc-a",
        unit: "rulo", rollCount, rollLengthMm, purchasedLengthMm: rollCount * rollLengthMm,
        furnitureIds: ["cabinet-a"], planSourceReference, priceSourceReference
      }],
      costSummary: {
        status: "ready", currencyCode: "TRY", lineCount: 1,
        lines: [{
          id: "roll-cost-1", category: "material", description: "PVC rulo satın alımı",
          quantity: rollCount, unit: "rulo", unitPriceMinor, lineTotalMinor, currencyCode: "TRY",
          sourceReference: priceSourceReference
        }],
        categoryTotalsMinor: { material: lineTotalMinor, hardware: 0, labor: 0, operation: 0, waste: 0, profit: 0 },
        grandTotalMinor: lineTotalMinor
      }
    }
  };
}

function createRealRollComparison() {
  const first = createProjectQuoteRevision({
    projectId: "project-42", revisionId: "quote-r1", revisionNumber: 1,
    createdAt: "2026-11-20T10:00:00Z", previousRevision: null, sourceIntegrityVersion: 1,
    pricingSnapshot: createRollPricingSnapshot({
      rollCount: 2, rollLengthMm: 100000, unitPriceMinor: 15000,
      planSourceReference: "roll-spec:v1", priceSourceReference: "roll-prices:v1"
    })
  });
  assert.equal(first.status, "ready");
  const history = { schemaVersion: 1, projectId: "project-42", revisions: [first.revision] };
  const appended = appendProjectQuoteRevision(history, {
    revisionId: "quote-r2", createdAt: "2026-11-20T11:00:00Z",
    pricingSnapshot: createRollPricingSnapshot({
      rollCount: 3, rollLengthMm: 80000, unitPriceMinor: 16000,
      planSourceReference: "roll-spec:v2", priceSourceReference: "roll-prices:v2"
    })
  });
  assert.equal(appended.status, "ready");
  const comparison = compareProjectQuoteRevisions(appended.history, "quote-r1", "quote-r2");
  assert.equal(comparison.status, "ready");
  assert.ok(comparison.comparison);
  return comparison;
}

test("DOM-072 immutable revision comparison carries roll purchase provenance and JSON round-trips", () => {
  const result = createRealRollComparison();
  const rollChange = result.comparison.lineChanges.find(change => (change.from ?? change.to)?.unit === "rulo");
  assert.ok(rollChange);
  assert.equal(rollChange.type, "changed");
  assert.equal(rollChange.from.rollCount, 2);
  assert.equal(rollChange.from.rollLengthMm, 100000);
  assert.equal(rollChange.from.purchasedLengthMm, 200000);
  assert.deepEqual(rollChange.from.furnitureIds, ["cabinet-a"]);
  assert.equal(rollChange.from.resourceType, "edge-banding");
  assert.equal(rollChange.from.resourceId, "pvc-a");
  assert.equal(rollChange.from.resourceUnit, "rulo");
  assert.equal(rollChange.to.resourceType, "edge-banding");
  assert.equal(rollChange.to.resourceId, "pvc-a");
  assert.equal(rollChange.to.resourceUnit, "rulo");
  assert.equal(rollChange.from.planSourceReference, "roll-spec:v1");
  assert.equal(rollChange.from.priceSourceReference, "roll-prices:v1");
  assert.equal(rollChange.to.rollCount, 3);
  assert.equal(rollChange.to.rollLengthMm, 80000);
  assert.equal(rollChange.to.purchasedLengthMm, 240000);
  assert.equal(rollChange.to.planSourceReference, "roll-spec:v2");
  assert.equal(rollChange.to.priceSourceReference, "roll-prices:v2");

  const serialized = serializeProjectQuoteRevisionComparisonFile(result);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.comparison, result.comparison);
  assert.ok(Object.isFrozen(parsed.comparison.lineChanges.find(change => (change.from ?? change.to)?.unit === "rulo").from));
});

test("DOM-072 JSON comparison blocks partial or inconsistent roll metadata", () => {
  const result = createRealRollComparison();
  const rollChange = result.comparison.lineChanges.find(change => (change.from ?? change.to)?.unit === "rulo");
  assert.ok(rollChange);
  for (const invalid of [
    { ...rollChange.to, rollCount: 2 },
    { ...rollChange.to, purchasedLengthMm: 100000 },
    { ...rollChange.to, furnitureIds: ["cabinet-a", "cabinet-a"] },
    { ...rollChange.to, rollLengthMm: 80000.05 },
    { ...rollChange.to, planSourceReference: " " }
  ]) {
    const candidate = structuredClone(result);
    const target = candidate.comparison.lineChanges.find(change => (change.from ?? change.to)?.unit === "rulo");
    target.to = invalid;
    assert.equal(serializeProjectQuoteRevisionComparisonFile(candidate).status, "blocked");
  }
});


test("DOM-098 comparison JSON import rejects oversized UTF-8 payloads without partial data", () => {
  const valid = serializeProjectQuoteRevisionComparisonFile(readyComparisonResult());
  assert.equal(valid.status, "ready");
  const oversized = valid.json + "🙂".repeat(300_000);
  assert.ok(oversized.length < 1_048_576);
  const parsed = parseProjectQuoteRevisionComparisonFile(oversized);
  assert.equal(parsed.status, "blocked");
  assert.equal(parsed.file, null);
  assert.equal(parsed.comparison, null);
  assert.match(parsed.diagnostics[0], /1 MiB/);
});

test("DOM-098 comparison JSON import and export cap line changes at 2,000", () => {
  const valid = serializeProjectQuoteRevisionComparisonFile(readyComparisonResult());
  assert.equal(valid.status, "ready");
  const candidate = JSON.parse(valid.json);
  candidate.comparison.lineChanges = Array.from({ length: 2_001 }, (_, index) => ({
    type: "added",
    from: null,
    to: {
      category: "waste", description: "Fire", quantity: 1, unit: "kalem",
      unitPriceMinor: 0, lineTotalMinor: 0, currencyCode: "TRY",
      sourceType: "quote-adjustment", sourceId: "waste-" + index
    }
  }));
  const serialized = serializeProjectQuoteRevisionComparisonFile({
    status: "ready", comparison: candidate.comparison, diagnostics: []
  });
  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.json, null);
  assert.match(serialized.diagnostics[0], /2.000 kayıt/);

  const oversizedLineJson = JSON.stringify(candidate);
  assert.ok(oversizedLineJson.length < 1_048_576);
  const parsed = parseProjectQuoteRevisionComparisonFile(oversizedLineJson);
  assert.equal(parsed.status, "blocked");
  assert.equal(parsed.file, null);
  assert.equal(parsed.comparison, null);
  assert.match(parsed.diagnostics[0], /2.000 kayıt/);
});

test("DOM-098 JSON serializer refuses payloads above 1 MiB", () => {
  const comparison = readyComparisonResult().comparison;
  comparison.fromGrandTotalMinor = 0;
  comparison.toGrandTotalMinor = 0;
  comparison.grandTotalDeltaMinor = 0;
  comparison.categoryDeltasMinor = { material: 0, hardware: 0, labor: 0, operation: 0, waste: 0, profit: 0 };
  comparison.lineChanges = Array.from({ length: 2_000 }, (_, index) => ({
    type: "added",
    from: null,
    to: {
      category: "waste", description: "x".repeat(512), quantity: 1, unit: "kalem",
      unitPriceMinor: 0, lineTotalMinor: 0, currencyCode: "TRY",
      sourceType: "quote-adjustment", sourceId: "waste-" + index
    }
  }));
  const estimatedJson = JSON.stringify({
    fileType: PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE,
    schemaVersion: 2,
    comparison
  });
  assert.ok(new TextEncoder().encode(estimatedJson).byteLength > 1_048_576);
  const serialized = serializeProjectQuoteRevisionComparisonFile({
    status: "ready", comparison, diagnostics: []
  });
  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.json, null);
  assert.match(serialized.diagnostics[0], /1 MiB/);
});

test("DOM-126c comparison JSON v3 round-trips hardware BOM identity, unit and sorted provenance without monetary delta", () => {
  const original = readyComparisonResult();
  const materialChange = original.comparison.lineChanges[0];
  for (const line of [materialChange.from, materialChange.to]) {
    line.resourceType = "material";
    line.resourceId = "mdf-18";
    line.resourceUnit = "m2";
  }
  const hardwareFrom = {
    category: "hardware", description: "Menteşe", quantity: 3, unit: "adet",
    unitPriceMinor: 700, lineTotalMinor: 2100, currencyCode: "TRY",
    sourceReference: "hardware-price:v1", sourceType: "production-consumption", sourceId: "hinge-110",
    hardwareId: "hinge-110", hardwareUnit: "adet", hardwareFurnitureIds: ["cabinet-a"],
    hardwareSourceReferences: ["bom:catalog-a", "bom:catalog-z"]
  };
  const hardwareTo = {
    ...hardwareFrom,
    hardwareSourceReferences: ["bom:catalog-a", "bom:catalog-m", "bom:catalog-z"]
  };
  original.comparison.lineChanges.push({ type: "changed", from: hardwareFrom, to: hardwareTo });

  const serialized = serializeProjectQuoteRevisionComparisonFile(original);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.json);
  const envelope = JSON.parse(serialized.json);
  assert.equal(envelope.schemaVersion, 3);
  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.equal(parsed.file.schemaVersion, 3);
  assert.deepEqual(parsed.comparison, original.comparison);
  const hardwareChange = parsed.comparison.lineChanges.find(change => (change.from ?? change.to)?.hardwareId === "hinge-110");
  assert.ok(hardwareChange);
  assert.equal(hardwareChange.type, "changed");
  assert.deepEqual(hardwareChange.from.hardwareFurnitureIds, ["cabinet-a"]);
  assert.deepEqual(hardwareChange.from.hardwareSourceReferences, ["bom:catalog-a", "bom:catalog-z"]);
  assert.deepEqual(hardwareChange.to.hardwareSourceReferences, ["bom:catalog-a", "bom:catalog-m", "bom:catalog-z"]);
  assert.equal(hardwareChange.from.sourcePartIds, undefined);
  assert.equal(parsed.comparison.grandTotalDeltaMinor, 1075);
  assert.equal(parsed.comparison.categoryDeltasMinor.hardware, 0);
  assert.ok(Object.isFrozen(hardwareChange.to.hardwareFurnitureIds));
});

test("DOM-126c JSON v3 hardware BOM metadata rejects partial, misplaced, mismatched and unsorted data atomically", () => {
  const original = readyComparisonResult();
  const hardwareLine = {
    category: "hardware", description: "Menteşe", quantity: 1, unit: "adet",
    unitPriceMinor: 0, lineTotalMinor: 0, currencyCode: "TRY",
    sourceType: "production-consumption", sourceId: "hinge-110",
    hardwareId: "hinge-110", hardwareUnit: "adet", hardwareFurnitureIds: ["cabinet-a"],
    hardwareSourceReferences: ["bom:catalog-a", "bom:catalog-z"]
  };
  original.comparison.lineChanges.push({ type: "added", from: null, to: hardwareLine });
  const valid = serializeProjectQuoteRevisionComparisonFile(original);
  assert.equal(valid.status, "ready", valid.diagnostics.join("; "));
  assert.equal(JSON.parse(valid.json).schemaVersion, 3);

  const mutations = [
    ["partial", line => { delete line.hardwareUnit; }],
    ["mismatched unit", line => { line.hardwareUnit = "paket"; }],
    ["unsorted furniture IDs", line => { line.hardwareFurnitureIds = ["cabinet-z", "cabinet-a"]; }],
    ["unsorted BOM references", line => { line.hardwareSourceReferences = ["bom:catalog-z", "bom:catalog-a"]; }],
    ["empty BOM references", line => { line.hardwareSourceReferences = []; }]
  ];
  for (const [label, mutate] of mutations) {
    const candidate = JSON.parse(valid.json);
    const target = candidate.comparison.lineChanges.at(-1).to;
    mutate(target);
    const parsed = parseProjectQuoteRevisionComparisonFile(JSON.stringify(candidate));
    assert.equal(parsed.status, "blocked", label);
    assert.equal(parsed.file, null, label);
    assert.equal(parsed.comparison, null, label);
    const serialized = serializeProjectQuoteRevisionComparisonFile({
      status: "ready", comparison: candidate.comparison, diagnostics: []
    });
    assert.equal(serialized.status, "blocked", label);
    assert.equal(serialized.json, null, label);
  }

  const misplaced = JSON.parse(valid.json);
  const materialLine = misplaced.comparison.lineChanges[0].to;
  Object.assign(materialLine, {
    hardwareId: "hinge-110", hardwareUnit: "m2", hardwareFurnitureIds: ["cabinet-a"]
  });
  const misplacedParsed = parseProjectQuoteRevisionComparisonFile(JSON.stringify(misplaced));
  assert.equal(misplacedParsed.status, "blocked");
  assert.equal(misplacedParsed.file, null);
  assert.equal(misplacedParsed.comparison, null);

  const nonHardwareSource = JSON.parse(valid.json);
  nonHardwareSource.comparison.lineChanges.at(-1).to.sourceType = "quote-adjustment";
  assert.equal(parseProjectQuoteRevisionComparisonFile(JSON.stringify(nonHardwareSource)).status, "blocked");
});

test("DOM-126c JSON v1 and v2 readers remain compatible and reject hardware BOM metadata", () => {
  const original = readyComparisonResult();
  const legacyV1 = structuredClone(original.comparison);
  const legacyV2 = structuredClone(original.comparison);
  const materialChange = legacyV2.lineChanges[0];
  for (const line of [materialChange.from, materialChange.to]) {
    line.resourceType = "material";
    line.resourceId = "mdf-18";
    line.resourceUnit = "m2";
  }
  const edgeLine = legacyV2.lineChanges[1].to;
  edgeLine.resourceType = "edge-banding";
  edgeLine.resourceId = "pvc-1";
  edgeLine.resourceUnit = "mm";

  for (const legacy of [
    { version: 1, comparison: legacyV1 },
    { version: 2, comparison: legacyV2 }
  ]) {
    const parsed = parseProjectQuoteRevisionComparisonFile(JSON.stringify({
      fileType: PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE,
      schemaVersion: legacy.version,
      comparison: legacy.comparison
    }));
    assert.equal(parsed.status, "ready", "legacy v" + legacy.version + ": " + parsed.diagnostics.join("; "));
    assert.equal(parsed.file.schemaVersion, legacy.version);
    assert.deepEqual(parsed.comparison, legacy.comparison);
  }

  const hardwareV2 = structuredClone(legacyV2);
  hardwareV2.lineChanges.push({
    type: "added", from: null, to: {
      category: "hardware", description: "Menteşe", quantity: 1, unit: "adet",
      unitPriceMinor: 0, lineTotalMinor: 0, currencyCode: "TRY",
      sourceType: "production-consumption", sourceId: "hinge-110",
      hardwareId: "hinge-110", hardwareUnit: "adet", hardwareFurnitureIds: ["cabinet-a"]
    }
  });
  const parsedV2Hardware = parseProjectQuoteRevisionComparisonFile(JSON.stringify({
    fileType: PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE,
    schemaVersion: 2,
    comparison: hardwareV2
  }));
  assert.equal(parsedV2Hardware.status, "blocked");
  assert.equal(parsedV2Hardware.file, null);
  assert.equal(parsedV2Hardware.comparison, null);

  const hardwareV1 = structuredClone(legacyV1);
  hardwareV1.lineChanges.push({
    type: "added", from: null, to: {
      category: "hardware", description: "Menteşe", quantity: 1, unit: "adet",
      unitPriceMinor: 0, lineTotalMinor: 0, currencyCode: "TRY",
      sourceType: "production-consumption", sourceId: "hinge-110",
      hardwareId: "hinge-110", hardwareUnit: "adet", hardwareFurnitureIds: ["cabinet-a"]
    }
  });
  const parsedV1Hardware = parseProjectQuoteRevisionComparisonFile(JSON.stringify({
    fileType: PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE,
    schemaVersion: 1,
    comparison: hardwareV1
  }));
  assert.equal(parsedV1Hardware.status, "blocked");
  assert.equal(parsedV1Hardware.file, null);
  assert.equal(parsedV1Hardware.comparison, null);
});


function createPartOwnershipPricingSnapshot(quotedOn, groups) {
  const productionReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: []
  });
  const snapshotResult = createProjectQuotePricingSnapshot({
    quotedOn,
    productionReport,
    consumptionPriceTable: [],
    workItems: [],
    tariffTable: [],
    consumptionPriceList: null,
    laborOperationTariffList: null,
    quoteAdjustments: [{
      id: "dom-270-adjustment",
      category: "waste",
      description: "DOM-270 test fixture",
      quantity: 1,
      unit: "adet",
      unitPriceMinor: 1000,
      currencyCode: "TRY",
      sourceReference: "dom-270:test"
    }]
  });
  assert.equal(snapshotResult.status, "ready", snapshotResult.diagnostics.join(" | "));
  const snapshot = structuredClone(snapshotResult.snapshot);
  const baseCost = snapshot.quoteSummary.costSummary;
  assert.ok(baseCost);

  const stockSheetGroups = groups.map(group => ({
    groupId: JSON.stringify([group.materialId, Math.round(group.thicknessMm * 10)]),
    materialId: group.materialId,
    thicknessMm: group.thicknessMm,
    sourcePartIds: [...group.sourcePartIds].sort(),
    sheetCount: 1,
    pricePerSheetMinor: 1000,
    stockSheetCostMinor: 1000,
    currencyCode: "TRY",
    sourceReference: "operator:dom-270"
  })).sort((left, right) => left.groupId < right.groupId ? -1 : left.groupId > right.groupId ? 1 : 0);
  const flattenedPartIds = stockSheetGroups.flatMap(group => group.sourcePartIds);
  const sourcePartIds = [...new Set(flattenedPartIds)].sort();
  assert.equal(sourcePartIds.length, flattenedPartIds.length, "a Part may belong to only one stock-sheet group per revision");

  const panelMaterialCostMinor = stockSheetGroups.reduce((total, group) => total + group.stockSheetCostMinor, 0);
  const edgeBandingCostMinor = baseCost.categoryTotalsMinor.material;
  const materialCategoryTotalMinor = panelMaterialCostMinor + edgeBandingCostMinor;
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
}

test("DOM-270: standalone comparison JSON v4 round-trips non-empty Part ownership and rejects tampered group/manifest provenance", () => {
  const projectId = "dom-270-project";
  const first = createProjectQuoteRevision({
    projectId,
    revisionId: "dom-270-r1",
    revisionNumber: 1,
    createdAt: "2026-11-30T09:00:00Z",
    previousRevision: null,
    sourceIntegrityVersion: 1,
    pricingSnapshot: createPartOwnershipPricingSnapshot("2026-11-28", [
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a", "part-b"] },
      { materialId: "oak-16", thicknessMm: 16, sourcePartIds: ["part-c", "part-e"] },
      { materialId: "plywood-12", thicknessMm: 12, sourcePartIds: ["part-f"] },
      { materialId: "empty-18", thicknessMm: 18, sourcePartIds: [] }
    ])
  });
  assert.equal(first.status, "ready", first.diagnostics.join(" | "));
  const appended = appendProjectQuoteRevision({
    schemaVersion: 1,
    projectId,
    revisions: [first.revision]
  }, {
    revisionId: "dom-270-r2",
    createdAt: "2026-11-30T09:10:00Z",
    pricingSnapshot: createPartOwnershipPricingSnapshot("2026-11-29", [
      { materialId: "birch-15", thicknessMm: 15, sourcePartIds: ["part-b", "part-d"] },
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a"] },
      { materialId: "oak-16", thicknessMm: 16, sourcePartIds: ["part-c"] },
      { materialId: "plywood-12", thicknessMm: 12, sourcePartIds: ["part-f"] },
      { materialId: "empty-18", thicknessMm: 18, sourcePartIds: [] }
    ])
  });
  assert.equal(appended.status, "ready", appended.diagnostics.join(" | "));

  const comparisonResult = compareProjectQuoteRevisions(appended.history, "dom-270-r1", "dom-270-r2");
  assert.equal(comparisonResult.status, "ready", comparisonResult.diagnostics.join(" | "));
  assert.ok(comparisonResult.comparison?.stockSheetGroupComparison);
  const originalGroupComparison = comparisonResult.comparison.stockSheetGroupComparison;
  assert.equal(originalGroupComparison.schemaVersion, 2);
  const groupIds = {
    birch: JSON.stringify(["birch-15", 150]),
    mdf: JSON.stringify(["mdf-18", 180]),
    oak: JSON.stringify(["oak-16", 160]),
    plywood: JSON.stringify(["plywood-12", 120]),
    empty: JSON.stringify(["empty-18", 180])
  };
  assert.deepEqual(originalGroupComparison.stockSheetPartChanges, [
    { type: "moved", partId: "part-b", fromGroupId: groupIds.mdf, toGroupId: groupIds.birch },
    { type: "added", partId: "part-d", fromGroupId: null, toGroupId: groupIds.birch },
    { type: "removed", partId: "part-e", fromGroupId: groupIds.oak, toGroupId: null }
  ]);
  assert.deepEqual(originalGroupComparison.partOwnershipManifest, {
    schemaVersion: 1,
    from: [
      { groupId: groupIds.empty, sourcePartIds: [] },
      { groupId: groupIds.mdf, sourcePartIds: ["part-a", "part-b"] },
      { groupId: groupIds.oak, sourcePartIds: ["part-c", "part-e"] },
      { groupId: groupIds.plywood, sourcePartIds: ["part-f"] }
    ],
    to: [
      { groupId: groupIds.birch, sourcePartIds: ["part-b", "part-d"] },
      { groupId: groupIds.empty, sourcePartIds: [] },
      { groupId: groupIds.mdf, sourcePartIds: ["part-a"] },
      { groupId: groupIds.oak, sourcePartIds: ["part-c"] },
      { groupId: groupIds.plywood, sourcePartIds: ["part-f"] }
    ]
  });
  assert.ok(Object.isFrozen(originalGroupComparison.partOwnershipManifest));
  assert.ok(Object.isFrozen(originalGroupComparison.partOwnershipManifest.from));
  assert.ok(Object.isFrozen(originalGroupComparison.partOwnershipManifest.from[0].sourcePartIds));

  const serialized = serializeProjectQuoteRevisionComparisonFile(comparisonResult);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join(" | "));
  assert.ok(serialized.json);
  const envelope = JSON.parse(serialized.json);
  assert.equal(envelope.schemaVersion, 4);
  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join(" | "));
  assert.equal(parsed.file.schemaVersion, 4);
  assert.deepEqual(parsed.comparison, comparisonResult.comparison);
  assert.deepEqual(parsed.comparison.stockSheetGroupComparison.stockSheetPartChanges, originalGroupComparison.stockSheetPartChanges);
  assert.deepEqual(parsed.comparison.stockSheetGroupComparison.partOwnershipManifest, originalGroupComparison.partOwnershipManifest);
  assert.deepEqual(parsed.comparison.stockSheetGroupComparison.stockSheetManifestComparison.changes, [
    { type: "added", partId: "part-d" },
    { type: "removed", partId: "part-e" }
  ]);

  const legacyV4 = JSON.parse(serialized.json);
  legacyV4.comparison.stockSheetGroupComparison.schemaVersion = 1;
  delete legacyV4.comparison.stockSheetGroupComparison.partOwnershipManifest;
  const legacyParsed = parseProjectQuoteRevisionComparisonFile(JSON.stringify(legacyV4));
  assert.equal(legacyParsed.status, "ready", legacyParsed.diagnostics.join(" | "));
  assert.equal(legacyParsed.file.schemaVersion, 4);
  assert.equal(legacyParsed.comparison.stockSheetGroupComparison.schemaVersion, 1);
  const legacyReserialized = serializeProjectQuoteRevisionComparisonFile({
    status: "ready",
    comparison: legacyParsed.comparison,
    diagnostics: []
  });
  assert.equal(legacyReserialized.status, "ready", legacyReserialized.diagnostics.join(" | "));
  assert.equal(JSON.parse(legacyReserialized.json).schemaVersion, 4);
  assert.equal(JSON.parse(legacyReserialized.json).comparison.stockSheetGroupComparison.schemaVersion, 1);

  const tamperCases = [
    ["omitted unchanged group from full manifest", candidate => {
      candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.from =
        candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.from.filter(group => group.groupId !== groupIds.empty);
    }],
    ["forged unchanged-group Part membership", candidate => {
      const group = candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.to.find(group => group.groupId === groupIds.empty);
      assert.ok(group);
      group.sourcePartIds = ["part-z"];
    }],
    ["duplicate Part owner across full manifest groups", candidate => {
      const group = candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.from.find(group => group.groupId === groupIds.empty);
      assert.ok(group);
      group.sourcePartIds = ["part-a"];
    }],
    ["changed-group manifest membership mismatch", candidate => {
      const group = candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.to.find(group => group.groupId === groupIds.mdf);
      assert.ok(group);
      group.sourcePartIds = ["part-z"];
    }],
    ["Part owner group ID", candidate => {
      candidate.comparison.stockSheetGroupComparison.stockSheetPartChanges[0].toGroupId = groupIds.oak;
    }],
    ["group snapshot Part membership", candidate => {
      const mdfChange = candidate.comparison.stockSheetGroupComparison.groupChanges.find(change => change.groupId === groupIds.mdf);
      assert.ok(mdfChange?.to);
      mdfChange.to.sourcePartIds = ["part-z"];
    }],
    ["aggregate manifest change", candidate => {
      candidate.comparison.stockSheetGroupComparison.stockSheetManifestComparison.changes[0].partId = "part-c";
    }]
  ];
  for (const [label, mutate] of tamperCases) {
    const candidate = JSON.parse(serialized.json);
    mutate(candidate);
    const parsedTampered = parseProjectQuoteRevisionComparisonFile(JSON.stringify(candidate));
    assert.equal(parsedTampered.status, "blocked", label);
    assert.equal(parsedTampered.file, null, label);
    assert.equal(parsedTampered.comparison, null, label);
    const serializedTampered = serializeProjectQuoteRevisionComparisonFile({
      status: "ready",
      comparison: candidate.comparison,
      diagnostics: []
    });
    assert.equal(serializedTampered.status, "blocked", label);
    assert.equal(serializedTampered.json, null, label);
  }
});

 
test("DOM-272: nested v2 Part ownership manifest enforces item and UTF-8 file limits with legacy-v1 compatibility", () => {
  const projectId = "dom-272-project";
  const partIds = Array.from({ length: 10_000 }, (_, index) => "part-" + String(index).padStart(5, "0"));
  const groups = [
    { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: partIds },
    { materialId: "oak-16", thicknessMm: 16, sourcePartIds: [] }
  ];

  const first = createProjectQuoteRevision({
    projectId,
    revisionId: "dom-272-r1",
    revisionNumber: 1,
    createdAt: "2026-11-30T10:00:00Z",
    previousRevision: null,
    sourceIntegrityVersion: 1,
    pricingSnapshot: createPartOwnershipPricingSnapshot("2026-11-29", groups)
  });
  assert.equal(first.status, "ready", first.diagnostics.join(" | "));

  const appended = appendProjectQuoteRevision({
    schemaVersion: 1,
    projectId,
    revisions: [first.revision]
  }, {
    revisionId: "dom-272-r2",
    createdAt: "2026-11-30T10:10:00Z",
    pricingSnapshot: createPartOwnershipPricingSnapshot("2026-11-30", groups)
  });
  assert.equal(appended.status, "ready", appended.diagnostics.join(" | "));

  const comparisonResult = compareProjectQuoteRevisions(appended.history, "dom-272-r1", "dom-272-r2");
  assert.equal(comparisonResult.status, "ready", comparisonResult.diagnostics.join(" | "));
  const groupComparison = comparisonResult.comparison.stockSheetGroupComparison;
  assert.ok(groupComparison);
  assert.equal(groupComparison.schemaVersion, 2);
  assert.equal(groupComparison.groupCounts.unchangedGroupCount, 2);
  assert.equal(groupComparison.stockSheetPartCounts.fromPartCount, 10_000);
  assert.equal(groupComparison.stockSheetPartCounts.toPartCount, 10_000);
  assert.equal(groupComparison.stockSheetPartCounts.unchangedPartCount, 10_000);
  assert.deepEqual(groupComparison.stockSheetPartChanges, []);
  assert.equal(groupComparison.partOwnershipManifest.from[0].sourcePartIds.length, 10_000);

  const serialized = serializeProjectQuoteRevisionComparisonFile(comparisonResult);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join(" | "));
  assert.ok(serialized.json);
  assert.ok(new TextEncoder().encode(serialized.json).byteLength < 1_048_576);
  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join(" | "));
  assert.deepEqual(parsed.comparison, comparisonResult.comparison);

  const mutations = [
    ["duplicate group identity", candidate => {
      const manifest = candidate.comparison.stockSheetGroupComparison.partOwnershipManifest;
      manifest.from[1].groupId = manifest.from[0].groupId;
    }],
    ["unsorted group identities", candidate => {
      candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.from.reverse();
    }],
    ["non-canonical group identity", candidate => {
      candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.from[0].groupId = "mdf-18";
    }],
    ["duplicate Part identity", candidate => {
      const ids = candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.from[0].sourcePartIds;
      ids[1] = ids[0];
    }],
    ["unsorted Part identities", candidate => {
      const ids = candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.from[0].sourcePartIds;
      [ids[0], ids[1]] = [ids[1], ids[0]];
    }],
    ["invalid Part identifier", candidate => {
      candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.from[0].sourcePartIds[0] = "invalid part id";
    }],
    ["duplicate Part owner across groups", candidate => {
      candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.from[1].sourcePartIds = ["part-00000"];
    }],
    ["more than 10,000 Part identifiers", candidate => {
      candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.from[0].sourcePartIds.push("part-10000");
    }],
    ["more than 10,000 groups", candidate => {
      candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.from = Array.from({ length: 10_001 }, () => null);
    }],
    ["unsupported manifest version", candidate => {
      candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.schemaVersion = 2;
    }],
    ["unexpected manifest property", candidate => {
      candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.extra = true;
    }],
    ["missing target-side manifest", candidate => {
      delete candidate.comparison.stockSheetGroupComparison.partOwnershipManifest.to;
    }]
  ];

  for (const [label, mutate] of mutations) {
    const candidate = JSON.parse(serialized.json);
    mutate(candidate);
    const candidateJson = JSON.stringify(candidate);
    const parsedCandidate = parseProjectQuoteRevisionComparisonFile(candidateJson);
    assert.equal(parsedCandidate.status, "blocked", label);
    assert.equal(parsedCandidate.file, null, label);
    assert.equal(parsedCandidate.comparison, null, label);
    const serializedCandidate = serializeProjectQuoteRevisionComparisonFile({
      status: "ready",
      comparison: candidate.comparison,
      diagnostics: []
    });
    assert.equal(serializedCandidate.status, "blocked", label);
    assert.equal(serializedCandidate.json, null, label);
  }

  const oversizedManifest = JSON.parse(serialized.json);
  const longPartIds = Array.from({ length: 10_000 }, (_, index) =>
    "p" + String(index).padStart(5, "0") + "-" + "x".repeat(112)
  );
  oversizedManifest.comparison.stockSheetGroupComparison.partOwnershipManifest.from[0].sourcePartIds = longPartIds;
  oversizedManifest.comparison.stockSheetGroupComparison.partOwnershipManifest.to[0].sourcePartIds = longPartIds;
  const oversizedJson = JSON.stringify(oversizedManifest);
  assert.ok(new TextEncoder().encode(oversizedJson).byteLength > 1_048_576);
  const oversizedParsed = parseProjectQuoteRevisionComparisonFile(oversizedJson);
  assert.equal(oversizedParsed.status, "blocked");
  assert.equal(oversizedParsed.file, null);
  assert.equal(oversizedParsed.comparison, null);
  const oversizedSerialized = serializeProjectQuoteRevisionComparisonFile({
    status: "ready",
    comparison: oversizedManifest.comparison,
    diagnostics: []
  });
  assert.equal(oversizedSerialized.status, "blocked");
  assert.equal(oversizedSerialized.json, null);

  const legacyV1Envelope = JSON.parse(serialized.json);
  const legacyV1GroupComparison = legacyV1Envelope.comparison.stockSheetGroupComparison;
  legacyV1GroupComparison.schemaVersion = 1;
  delete legacyV1GroupComparison.partOwnershipManifest;
  const legacyV1Json = JSON.stringify(legacyV1Envelope);
  const legacyV1Parsed = parseProjectQuoteRevisionComparisonFile(legacyV1Json);
  assert.equal(legacyV1Parsed.status, "ready", legacyV1Parsed.diagnostics.join(" | "));
  assert.equal(legacyV1Parsed.file.schemaVersion, 4);
  assert.equal(legacyV1Parsed.comparison.stockSheetGroupComparison.schemaVersion, 1);
  assert.equal(Object.hasOwn(legacyV1Parsed.comparison.stockSheetGroupComparison, "partOwnershipManifest"), false);
  assert.deepEqual(legacyV1Parsed.comparison.stockSheetGroupComparison.stockSheetPartChanges, []);
  const legacyV1Serialized = serializeProjectQuoteRevisionComparisonFile({
    status: "ready",
    comparison: legacyV1Parsed.comparison,
    diagnostics: []
  });
  assert.equal(legacyV1Serialized.status, "ready", legacyV1Serialized.diagnostics.join(" | "));
  const legacyV1Reserialized = JSON.parse(legacyV1Serialized.json);
  assert.equal(legacyV1Reserialized.schemaVersion, 4);
  assert.equal(legacyV1Reserialized.comparison.stockSheetGroupComparison.schemaVersion, 1);
  assert.equal(Object.hasOwn(legacyV1Reserialized.comparison.stockSheetGroupComparison, "partOwnershipManifest"), false);

  const legacyWithUnexpectedManifest = JSON.parse(legacyV1Json);
  legacyWithUnexpectedManifest.comparison.stockSheetGroupComparison.partOwnershipManifest =
    JSON.parse(serialized.json).comparison.stockSheetGroupComparison.partOwnershipManifest;
  assert.equal(parseProjectQuoteRevisionComparisonFile(JSON.stringify(legacyWithUnexpectedManifest)).status, "blocked");
  assert.equal(serializeProjectQuoteRevisionComparisonFile({
    status: "ready",
    comparison: legacyWithUnexpectedManifest.comparison,
    diagnostics: []
  }).status, "blocked");

  const v2WithoutManifest = JSON.parse(serialized.json);
  delete v2WithoutManifest.comparison.stockSheetGroupComparison.partOwnershipManifest;
  const missingV2Parsed = parseProjectQuoteRevisionComparisonFile(JSON.stringify(v2WithoutManifest));
  assert.equal(missingV2Parsed.status, "blocked");
  assert.equal(missingV2Parsed.file, null);
  assert.equal(missingV2Parsed.comparison, null);
});


test("DOM-273: standalone quote-history save/reopen feeds a lossless comparison JSON v4 Part-ownership manifest", () => {
  const projectId = "dom-273-project";
  const first = createProjectQuoteRevision({
    projectId,
    revisionId: "dom-273-r1",
    revisionNumber: 1,
    createdAt: "2026-11-30T11:45:00Z",
    previousRevision: null,
    sourceIntegrityVersion: 1,
    pricingSnapshot: createPartOwnershipPricingSnapshot("2026-11-28", [
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a", "part-b"] },
      { materialId: "oak-16", thicknessMm: 16, sourcePartIds: ["part-c", "part-e"] },
      { materialId: "plywood-12", thicknessMm: 12, sourcePartIds: ["part-f"] },
      { materialId: "empty-18", thicknessMm: 18, sourcePartIds: [] }
    ])
  });
  assert.equal(first.status, "ready", first.diagnostics.join(" | "));

  const appended = appendProjectQuoteRevision({
    schemaVersion: 1,
    projectId,
    revisions: [first.revision]
  }, {
    revisionId: "dom-273-r2",
    createdAt: "2026-11-30T11:55:00Z",
    pricingSnapshot: createPartOwnershipPricingSnapshot("2026-11-29", [
      { materialId: "birch-15", thicknessMm: 15, sourcePartIds: ["part-b", "part-d"] },
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a"] },
      { materialId: "oak-16", thicknessMm: 16, sourcePartIds: ["part-c"] },
      { materialId: "plywood-12", thicknessMm: 12, sourcePartIds: ["part-f"] },
      { materialId: "empty-18", thicknessMm: 18, sourcePartIds: [] }
    ])
  });
  assert.equal(appended.status, "ready", appended.diagnostics.join(" | "));

  const historyFile = serializeProjectQuoteRevisionHistoryFile(appended.history);
  assert.equal(historyFile.status, "ready", historyFile.diagnostics.join(" | "));
  assert.ok(historyFile.json);
  const historyEnvelope = JSON.parse(historyFile.json);
  assert.equal(historyEnvelope.fileType, "mobilyacad-quote-revision-history");
  assert.equal(historyEnvelope.schemaVersion, 1);

  const reopenedHistory = parseProjectQuoteRevisionHistoryFile(historyFile.json);
  assert.equal(reopenedHistory.status, "ready", reopenedHistory.diagnostics.join(" | "));
  assert.ok(reopenedHistory.history);
  assert.deepEqual(reopenedHistory.history, appended.history);
  assert.deepEqual(reopenedHistory.history.revisions.map(revision => ({
    revisionId: revision.revisionId,
    revisionNumber: revision.revisionNumber,
    previousRevisionId: revision.previousRevisionId,
    sourceIntegrityVersion: revision.sourceIntegrityVersion
  })), [
    { revisionId: "dom-273-r1", revisionNumber: 1, previousRevisionId: null, sourceIntegrityVersion: 1 },
    { revisionId: "dom-273-r2", revisionNumber: 2, previousRevisionId: "dom-273-r1", sourceIntegrityVersion: 1 }
  ]);

  const comparisonResult = compareProjectQuoteRevisions(reopenedHistory.history, "dom-273-r1", "dom-273-r2");
  assert.equal(comparisonResult.status, "ready", comparisonResult.diagnostics.join(" | "));
  assert.ok(comparisonResult.comparison?.stockSheetGroupComparison);
  const groupComparison = comparisonResult.comparison.stockSheetGroupComparison;
  assert.equal(groupComparison.schemaVersion, 2);

  const groupIds = {
    birch: JSON.stringify(["birch-15", 150]),
    mdf: JSON.stringify(["mdf-18", 180]),
    oak: JSON.stringify(["oak-16", 160]),
    plywood: JSON.stringify(["plywood-12", 120]),
    empty: JSON.stringify(["empty-18", 180])
  };
  assert.deepEqual(groupComparison.stockSheetPartChanges, [
    { type: "moved", partId: "part-b", fromGroupId: groupIds.mdf, toGroupId: groupIds.birch },
    { type: "added", partId: "part-d", fromGroupId: null, toGroupId: groupIds.birch },
    { type: "removed", partId: "part-e", fromGroupId: groupIds.oak, toGroupId: null }
  ]);
  assert.deepEqual(groupComparison.partOwnershipManifest, {
    schemaVersion: 1,
    from: [
      { groupId: groupIds.empty, sourcePartIds: [] },
      { groupId: groupIds.mdf, sourcePartIds: ["part-a", "part-b"] },
      { groupId: groupIds.oak, sourcePartIds: ["part-c", "part-e"] },
      { groupId: groupIds.plywood, sourcePartIds: ["part-f"] }
    ],
    to: [
      { groupId: groupIds.birch, sourcePartIds: ["part-b", "part-d"] },
      { groupId: groupIds.empty, sourcePartIds: [] },
      { groupId: groupIds.mdf, sourcePartIds: ["part-a"] },
      { groupId: groupIds.oak, sourcePartIds: ["part-c"] },
      { groupId: groupIds.plywood, sourcePartIds: ["part-f"] }
    ]
  });

  const comparisonFile = serializeProjectQuoteRevisionComparisonFile(comparisonResult);
  assert.equal(comparisonFile.status, "ready", comparisonFile.diagnostics.join(" | "));
  assert.ok(comparisonFile.json);
  const comparisonEnvelope = JSON.parse(comparisonFile.json);
  assert.equal(comparisonEnvelope.schemaVersion, 4);
  assert.equal(comparisonEnvelope.comparison.stockSheetGroupComparison.schemaVersion, 2);

  const reopenedComparison = parseProjectQuoteRevisionComparisonFile(comparisonFile.json);
  assert.equal(reopenedComparison.status, "ready", reopenedComparison.diagnostics.join(" | "));
  assert.ok(reopenedComparison.comparison);
  assert.deepEqual(reopenedComparison.comparison, comparisonResult.comparison);
  assert.deepEqual(
    reopenedComparison.comparison.stockSheetGroupComparison.partOwnershipManifest,
    groupComparison.partOwnershipManifest
  );

  const comparisonResaved = serializeProjectQuoteRevisionComparisonFile({
    status: "ready",
    comparison: reopenedComparison.comparison,
    diagnostics: []
  });
  assert.equal(comparisonResaved.status, "ready", comparisonResaved.diagnostics.join(" | "));
  assert.equal(comparisonResaved.json, comparisonFile.json);
});


function createLegacyPartOwnershipPricingSnapshot(quotedOn, groups) {
  const snapshot = structuredClone(createPartOwnershipPricingSnapshot(quotedOn, groups));
  snapshot.materialCostBasis.schemaVersion = 1;
  delete snapshot.materialCostBasis.sourcePartIds;
  return snapshot;
}

test("DOM-274: reopened non-adjacent revisions preserve mixed legacy/v2 manifest availability", () => {
  const projectId = "dom-274-project";
  const first = createProjectQuoteRevision({
    projectId,
    revisionId: "dom-274-r1",
    revisionNumber: 1,
    createdAt: "2026-11-30T12:30:00Z",
    previousRevision: null,
    sourceIntegrityVersion: 1,
    pricingSnapshot: createPartOwnershipPricingSnapshot("2026-11-28", [
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a", "part-b"] },
      { materialId: "oak-16", thicknessMm: 16, sourcePartIds: ["part-c"] }
    ])
  });
  assert.equal(first.status, "ready", first.diagnostics.join(" | "));

  const second = appendProjectQuoteRevision({
    schemaVersion: 1,
    projectId,
    revisions: [first.revision]
  }, {
    revisionId: "dom-274-r2",
    createdAt: "2026-11-30T12:40:00Z",
    pricingSnapshot: createLegacyPartOwnershipPricingSnapshot("2026-11-29", [
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a"] },
      { materialId: "oak-16", thicknessMm: 16, sourcePartIds: ["part-c", "part-d"] }
    ])
  });
  assert.equal(second.status, "ready", second.diagnostics.join(" | "));
  assert.equal(second.history.revisions[1].pricingSnapshot.materialCostBasis.schemaVersion, 1);
  assert.equal(second.history.revisions[1].pricingSnapshot.materialCostBasis.sourcePartIds, undefined);

  const third = appendProjectQuoteRevision(second.history, {
    revisionId: "dom-274-r3",
    createdAt: "2026-11-30T12:50:00Z",
    pricingSnapshot: createPartOwnershipPricingSnapshot("2026-11-30", [
      { materialId: "birch-15", thicknessMm: 15, sourcePartIds: ["part-b"] },
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a"] },
      { materialId: "oak-16", thicknessMm: 16, sourcePartIds: ["part-c"] },
      { materialId: "plywood-12", thicknessMm: 12, sourcePartIds: ["part-d"] }
    ])
  });
  assert.equal(third.status, "ready", third.diagnostics.join(" | "));

  const historyFile = serializeProjectQuoteRevisionHistoryFile(third.history);
  assert.equal(historyFile.status, "ready", historyFile.diagnostics.join(" | "));
  assert.ok(historyFile.json);
  const reopenedHistory = parseProjectQuoteRevisionHistoryFile(historyFile.json);
  assert.equal(reopenedHistory.status, "ready", reopenedHistory.diagnostics.join(" | "));
  assert.deepEqual(reopenedHistory.history, third.history);
  assert.deepEqual(reopenedHistory.history.revisions.map(revision => revision.revisionId), [
    "dom-274-r1", "dom-274-r2", "dom-274-r3"
  ]);

  const compareAndRoundTrip = (fromRevisionId, toRevisionId) => {
    const result = compareProjectQuoteRevisions(reopenedHistory.history, fromRevisionId, toRevisionId);
    assert.equal(result.status, "ready", result.diagnostics.join(" | "));
    assert.ok(result.comparison?.stockSheetGroupComparison);
    const serialized = serializeProjectQuoteRevisionComparisonFile(result);
    assert.equal(serialized.status, "ready", serialized.diagnostics.join(" | "));
    assert.ok(serialized.json);
    const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
    assert.equal(parsed.status, "ready", parsed.diagnostics.join(" | "));
    assert.deepEqual(parsed.comparison, result.comparison);
    const resaved = serializeProjectQuoteRevisionComparisonFile({
      status: "ready",
      comparison: parsed.comparison,
      diagnostics: []
    });
    assert.equal(resaved.status, "ready", resaved.diagnostics.join(" | "));
    assert.equal(resaved.json, serialized.json);
    assert.equal(JSON.parse(serialized.json).schemaVersion, 4);
    assert.equal(JSON.parse(serialized.json).comparison.stockSheetGroupComparison.schemaVersion, 2);
    return parsed.comparison.stockSheetGroupComparison;
  };

  const nonAdjacent = compareAndRoundTrip("dom-274-r1", "dom-274-r3");
  assert.equal(nonAdjacent.fromRevisionNumber, 1);
  assert.equal(nonAdjacent.toRevisionNumber, 3);
  assert.equal(nonAdjacent.stockSheetManifestComparison.status, "comparable");
  assert.deepEqual(nonAdjacent.stockSheetManifestComparison.counts, {
    fromPartCount: 3,
    toPartCount: 4,
    addedPartCount: 1,
    removedPartCount: 0,
    unchangedPartCount: 3
  });
  assert.deepEqual(nonAdjacent.stockSheetPartChanges, [
    { type: "moved", partId: "part-b", fromGroupId: JSON.stringify(["mdf-18", 180]), toGroupId: JSON.stringify(["birch-15", 150]) },
    { type: "added", partId: "part-d", fromGroupId: null, toGroupId: JSON.stringify(["plywood-12", 120]) }
  ]);

  const v2ToLegacy = compareAndRoundTrip("dom-274-r1", "dom-274-r2");
  assert.equal(v2ToLegacy.stockSheetManifestComparison.status, "to-unavailable");
  assert.equal(v2ToLegacy.stockSheetManifestComparison.counts, null);
  assert.equal(v2ToLegacy.stockSheetManifestComparison.changes, null);
  assert.deepEqual(v2ToLegacy.stockSheetPartChanges, [
    { type: "removed", partId: "part-b", fromGroupId: JSON.stringify(["mdf-18", 180]), toGroupId: null },
    { type: "added", partId: "part-d", fromGroupId: null, toGroupId: JSON.stringify(["oak-16", 160]) }
  ]);

  const legacyToV2 = compareAndRoundTrip("dom-274-r2", "dom-274-r3");
  assert.equal(legacyToV2.stockSheetManifestComparison.status, "from-unavailable");
  assert.equal(legacyToV2.stockSheetManifestComparison.counts, null);
  assert.equal(legacyToV2.stockSheetManifestComparison.changes, null);
  assert.deepEqual(legacyToV2.stockSheetPartChanges, [
    { type: "added", partId: "part-b", fromGroupId: null, toGroupId: JSON.stringify(["birch-15", 150]) },
    { type: "moved", partId: "part-d", fromGroupId: JSON.stringify(["oak-16", 160]), toGroupId: JSON.stringify(["plywood-12", 120]) }
  ]);
});

test("DOM-275: longer reopened history keeps endpoint-only manifests and deterministic unchanged groups", () => {
  const projectId = "dom-275-project";
  const baselineGroups = [
    { materialId: "oak-16", thicknessMm: 16, sourcePartIds: ["part-c"] },
    { materialId: "empty-18", thicknessMm: 18, sourcePartIds: [] },
    { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-b", "part-a"] }
  ];
  const expandedGroups = [
    { materialId: "plywood-12", thicknessMm: 12, sourcePartIds: ["part-e"] },
    { materialId: "oak-16", thicknessMm: 16, sourcePartIds: ["part-c"] },
    { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-b", "part-a"] },
    { materialId: "empty-18", thicknessMm: 18, sourcePartIds: [] },
    { materialId: "birch-15", thicknessMm: 15, sourcePartIds: ["part-d"] }
  ];
  const expandedGroupsReversed = [...expandedGroups].reverse().map(group => ({
    ...group,
    sourcePartIds: [...group.sourcePartIds].reverse()
  }));

  const first = createProjectQuoteRevision({
    projectId,
    revisionId: "dom-275-r1",
    revisionNumber: 1,
    createdAt: "2026-11-30T13:00:00Z",
    previousRevision: null,
    sourceIntegrityVersion: 1,
    pricingSnapshot: createPartOwnershipPricingSnapshot("2026-11-27", baselineGroups)
  });
  assert.equal(first.status, "ready", first.diagnostics.join(" | "));

  const second = appendProjectQuoteRevision({
    schemaVersion: 1,
    projectId,
    revisions: [first.revision]
  }, {
    revisionId: "dom-275-r2",
    createdAt: "2026-11-30T13:10:00Z",
    pricingSnapshot: createLegacyPartOwnershipPricingSnapshot("2026-11-28", [
      { materialId: "mdf-18", thicknessMm: 18, sourcePartIds: ["part-a", "part-b"] },
      { materialId: "oak-16", thicknessMm: 16, sourcePartIds: ["part-c"] },
      { materialId: "empty-18", thicknessMm: 18, sourcePartIds: [] }
    ])
  });
  assert.equal(second.status, "ready", second.diagnostics.join(" | "));
  assert.equal(second.history.revisions[1].pricingSnapshot.materialCostBasis.schemaVersion, 1);
  assert.equal(second.history.revisions[1].pricingSnapshot.materialCostBasis.sourcePartIds, undefined);

  const third = appendProjectQuoteRevision(second.history, {
    revisionId: "dom-275-r3",
    createdAt: "2026-11-30T13:20:00Z",
    pricingSnapshot: createPartOwnershipPricingSnapshot("2026-11-29", expandedGroups)
  });
  assert.equal(third.status, "ready", third.diagnostics.join(" | "));

  const fourth = appendProjectQuoteRevision(third.history, {
    revisionId: "dom-275-r4",
    createdAt: "2026-11-30T13:30:00Z",
    pricingSnapshot: createPartOwnershipPricingSnapshot("2026-11-30", expandedGroupsReversed)
  });
  assert.equal(fourth.status, "ready", fourth.diagnostics.join(" | "));

  const historyFile = serializeProjectQuoteRevisionHistoryFile(fourth.history);
  assert.equal(historyFile.status, "ready", historyFile.diagnostics.join(" | "));
  assert.ok(historyFile.json);
  const reopenedHistory = parseProjectQuoteRevisionHistoryFile(historyFile.json);
  assert.equal(reopenedHistory.status, "ready", reopenedHistory.diagnostics.join(" | "));
  assert.deepEqual(reopenedHistory.history, fourth.history);
  assert.deepEqual(reopenedHistory.history.revisions.map(revision => revision.revisionId), [
    "dom-275-r1", "dom-275-r2", "dom-275-r3", "dom-275-r4"
  ]);

  const compareAndRoundTrip = (fromRevisionId, toRevisionId) => {
    const result = compareProjectQuoteRevisions(reopenedHistory.history, fromRevisionId, toRevisionId);
    assert.equal(result.status, "ready", result.diagnostics.join(" | "));
    assert.ok(result.comparison?.stockSheetGroupComparison);
    const serialized = serializeProjectQuoteRevisionComparisonFile(result);
    assert.equal(serialized.status, "ready", serialized.diagnostics.join(" | "));
    assert.ok(serialized.json);
    const envelope = JSON.parse(serialized.json);
    assert.equal(envelope.schemaVersion, 4);
    assert.equal(envelope.comparison.stockSheetGroupComparison.schemaVersion, 2);
    const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
    assert.equal(parsed.status, "ready", parsed.diagnostics.join(" | "));
    assert.deepEqual(parsed.comparison, result.comparison);
    const resaved = serializeProjectQuoteRevisionComparisonFile({
      status: "ready",
      comparison: parsed.comparison,
      diagnostics: []
    });
    assert.equal(resaved.status, "ready", resaved.diagnostics.join(" | "));
    assert.equal(resaved.json, serialized.json);
    return parsed.comparison.stockSheetGroupComparison;
  };

  const nonAdjacent = compareAndRoundTrip("dom-275-r1", "dom-275-r4");
  assert.equal(nonAdjacent.fromRevisionNumber, 1);
  assert.equal(nonAdjacent.toRevisionNumber, 4);
  assert.equal(nonAdjacent.stockSheetManifestComparison.status, "comparable");
  assert.deepEqual(nonAdjacent.stockSheetManifestComparison.counts, {
    fromPartCount: 3,
    toPartCount: 5,
    addedPartCount: 2,
    removedPartCount: 0,
    unchangedPartCount: 3
  });
  assert.deepEqual(nonAdjacent.stockSheetManifestComparison.changes, [
    { type: "added", partId: "part-d" },
    { type: "added", partId: "part-e" }
  ]);
  assert.deepEqual(nonAdjacent.stockSheetPartCounts, {
    fromPartCount: 3,
    toPartCount: 5,
    addedPartCount: 2,
    removedPartCount: 0,
    movedPartCount: 0,
    unchangedPartCount: 3
  });
  assert.deepEqual(nonAdjacent.groupCounts, {
    addedGroupCount: 2,
    removedGroupCount: 0,
    changedGroupCount: 0,
    unchangedGroupCount: 3
  });
  assert.deepEqual(nonAdjacent.stockSheetPartChanges, [
    {
      type: "added",
      partId: "part-d",
      fromGroupId: null,
      toGroupId: JSON.stringify(["birch-15", 150])
    },
    {
      type: "added",
      partId: "part-e",
      fromGroupId: null,
      toGroupId: JSON.stringify(["plywood-12", 120])
    }
  ]);
  assert.deepEqual(nonAdjacent.partOwnershipManifest, {
    schemaVersion: 1,
    from: [
      { groupId: JSON.stringify(["empty-18", 180]), sourcePartIds: [] },
      { groupId: JSON.stringify(["mdf-18", 180]), sourcePartIds: ["part-a", "part-b"] },
      { groupId: JSON.stringify(["oak-16", 160]), sourcePartIds: ["part-c"] }
    ],
    to: [
      { groupId: JSON.stringify(["birch-15", 150]), sourcePartIds: ["part-d"] },
      { groupId: JSON.stringify(["empty-18", 180]), sourcePartIds: [] },
      { groupId: JSON.stringify(["mdf-18", 180]), sourcePartIds: ["part-a", "part-b"] },
      { groupId: JSON.stringify(["oak-16", 160]), sourcePartIds: ["part-c"] },
      { groupId: JSON.stringify(["plywood-12", 120]), sourcePartIds: ["part-e"] }
    ]
  });

  const legacyEndpoint = compareAndRoundTrip("dom-275-r2", "dom-275-r4");
  assert.equal(legacyEndpoint.stockSheetManifestComparison.status, "from-unavailable");
  assert.equal(legacyEndpoint.stockSheetManifestComparison.counts, null);
  assert.equal(legacyEndpoint.stockSheetManifestComparison.changes, null);
  assert.deepEqual(legacyEndpoint.stockSheetPartChanges, nonAdjacent.stockSheetPartChanges);
  assert.deepEqual(legacyEndpoint.stockSheetPartCounts, nonAdjacent.stockSheetPartCounts);
  assert.deepEqual(legacyEndpoint.partOwnershipManifest, nonAdjacent.partOwnershipManifest);

  const unchangedEndpoint = compareAndRoundTrip("dom-275-r3", "dom-275-r4");
  assert.equal(unchangedEndpoint.stockSheetManifestComparison.status, "comparable");
  assert.deepEqual(unchangedEndpoint.stockSheetManifestComparison.counts, {
    fromPartCount: 5,
    toPartCount: 5,
    addedPartCount: 0,
    removedPartCount: 0,
    unchangedPartCount: 5
  });
  assert.deepEqual(unchangedEndpoint.stockSheetPartCounts, {
    fromPartCount: 5,
    toPartCount: 5,
    addedPartCount: 0,
    removedPartCount: 0,
    movedPartCount: 0,
    unchangedPartCount: 5
  });
  assert.deepEqual(unchangedEndpoint.groupCounts, {
    addedGroupCount: 0,
    removedGroupCount: 0,
    changedGroupCount: 0,
    unchangedGroupCount: 5
  });
  assert.deepEqual(unchangedEndpoint.stockSheetPartChanges, []);
  assert.deepEqual(unchangedEndpoint.groupChanges, []);
  assert.deepEqual(unchangedEndpoint.partOwnershipManifest.from, unchangedEndpoint.partOwnershipManifest.to);
});


test("standalone quote comparison JSON rejects duplicate decoded object keys before parsing", () => {
  const serialized = serializeProjectQuoteRevisionComparisonFile(readyComparisonResult());
  assert.equal(serialized.status, "ready", serialized.diagnostics.join(" | "));
  assert.ok(serialized.json);

  // The fixture intentionally repeats property names in separate from/to object scopes.
  const valid = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(valid.status, "ready", valid.diagnostics.join(" | "));
  assert.deepEqual(valid.comparison, readyComparisonResult().comparison);

  const duplicateCases = [
    ["literal envelope key", serialized.json.replace(
      '"fileType":',
      '"fileType":"unexpected","fileType":'
    )],
    ["escaped envelope key", serialized.json.replace(
      '"fileType":',
      '"fileType":"unexpected","fi\\u006ceType":'
    )],
    ["nested comparison key", serialized.json.replace(
      '"comparison":{',
      '"comparison":{"schemaVersion":1,'
    )]
  ];

  for (const [label, duplicateJson] of duplicateCases) {
    assert.notEqual(duplicateJson, serialized.json, label);
    const parsed = parseProjectQuoteRevisionComparisonFile(duplicateJson);
    assert.equal(parsed.status, "blocked", label);
    assert.equal(parsed.file, null, label);
    assert.equal(parsed.comparison, null, label);
    assert.match(parsed.diagnostics[0], /yinelenen JSON nesne anahtarı/, label);
  }

  const malformed = parseProjectQuoteRevisionComparisonFile(serialized.json.slice(0, -1));
  assert.equal(malformed.status, "blocked");
  assert.equal(malformed.file, null);
  assert.equal(malformed.comparison, null);
  assert.match(malformed.diagnostics[0], /geçerli JSON/);
});

test("DOM-395: fırlatan ve iptal edilmiş Proxy karşılaştırma girdileri ham mesaj sızdırmadan atomik bloklanır", () => {
  const secret = "DOM395_GIZLI_PROXY_MESAJI";
  const fallback = "Teklif karşılaştırması güvenli biçimde incelenemedi.";
  const assertBlockedWithoutLeak = (result) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
    assert.equal(result.diagnostics.length, 1);
    assert.equal(result.diagnostics[0], fallback);
    const joined = result.diagnostics.join("\n");
    assert.equal(joined.includes(secret), false);
    assert.equal(joined.includes("IsArray"), false);
    assert.equal(joined.includes("revoked"), false);
  };

  const ownKeysProxy = new Proxy(readyComparisonResult(), {
    ownKeys() { throw new Error(secret); }
  });
  assertBlockedWithoutLeak(serializeProjectQuoteRevisionComparisonFile(ownKeysProxy));

  const descriptorProxy = new Proxy(readyComparisonResult(), {
    getOwnPropertyDescriptor() { throw new Error(secret); }
  });
  assertBlockedWithoutLeak(serializeProjectQuoteRevisionComparisonFile(descriptorProxy));

  const nested = readyComparisonResult();
  nested.comparison = new Proxy(nested.comparison, {
    ownKeys() { throw new Error(secret); }
  });
  assertBlockedWithoutLeak(serializeProjectQuoteRevisionComparisonFile(nested));

  const revoked = Proxy.revocable(readyComparisonResult(), {});
  revoked.revoke();
  assertBlockedWithoutLeak(serializeProjectQuoteRevisionComparisonFile(revoked.proxy));

  const csvBlocked = serializeProjectQuoteRevisionComparisonCsv(
    new Proxy(readyComparisonResult(), { ownKeys() { throw new Error(secret); } })
  );
  assert.equal(csvBlocked.status, "blocked");
  assert.equal(csvBlocked.csv, null);
  assert.equal(csvBlocked.diagnostics[0], fallback);
  assert.equal(csvBlocked.diagnostics.join("\n").includes(secret), false);

  const denseInput = readyComparisonResult();
  const denseBefore = JSON.stringify(denseInput);
  const ready = serializeProjectQuoteRevisionComparisonFile(denseInput);
  assert.equal(ready.status, "ready", ready.diagnostics.join("; "));
  assert.ok(ready.json);
  assert.equal(ready.json.includes('"projectId":"project-42"'), true);
  assert.equal(JSON.stringify(denseInput), denseBefore);
});

test("DOM-423: comparison serialize rejects accessor/sparse/class/symbol inputs without executing getters", () => {
  const assertBlockedNoGetter = (candidate, runs, label) => {
    const result = serializeProjectQuoteRevisionComparisonFile(candidate);
    assert.equal(result.status, "blocked", label);
    assert.equal(result.json, null, label);
    assert.equal(runs(), 0, label);
  };

  {
    // envelope status accessor
    const base = readyComparisonResult();
    let r = 0;
    const env = { ...base };
    Object.defineProperty(env, "status", { enumerable: true, configurable: true, get() { r += 1; return "ready"; } });
    const res = serializeProjectQuoteRevisionComparisonFile(env);
    assert.equal(res.status, "blocked");
    assert.equal(res.json, null);
    assert.equal(r, 0);
  }
  {
    // comparison currencyCode accessor
    const base = readyComparisonResult();
    let runs = 0;
    const cmp = { ...base.comparison };
    Object.defineProperty(cmp, "currencyCode", { enumerable: true, configurable: true, get() { runs += 1; return "TRY"; } });
    base.comparison = cmp;
    assertBlockedNoGetter(base, () => runs, "currencyCode accessor");
  }
  {
    // line quantity accessor
    const base = readyComparisonResult();
    let runs = 0;
    const from = { ...base.comparison.lineChanges[0].from };
    Object.defineProperty(from, "quantity", { enumerable: true, configurable: true, get() { runs += 1; return 2; } });
    base.comparison.lineChanges = [{ ...base.comparison.lineChanges[0], from }];
    assertBlockedNoGetter(base, () => runs, "line quantity accessor");
  }
  {
    // categoryDeltasMinor accessor
    const base = readyComparisonResult();
    let runs = 0;
    const deltas = { ...base.comparison.categoryDeltasMinor };
    Object.defineProperty(deltas, "material", { enumerable: true, configurable: true, get() { runs += 1; return 1250; } });
    base.comparison.categoryDeltasMinor = deltas;
    assertBlockedNoGetter(base, () => runs, "category delta accessor");
  }
  {
    // extended lineChanges list
    const base = readyComparisonResult();
    base.comparison.lineChanges.extra = 1;
    assertBlockedNoGetter(base, () => 0, "extended lineChanges");
  }
  {
    // sparse lineChanges list
    const base = readyComparisonResult();
    const sparse = [];
    sparse.length = base.comparison.lineChanges.length;
    base.comparison.lineChanges = sparse;
    assertBlockedNoGetter(base, () => 0, "sparse lineChanges");
  }
  {
    // symbol-keyed line record
    const base = readyComparisonResult();
    base.comparison.lineChanges[0].from[Symbol("dom423")] = 1;
    assertBlockedNoGetter(base, () => 0, "symbol-keyed line");
  }
  {
    // class-instance line record
    class LineRecord {}
    const base = readyComparisonResult();
    const inst = new LineRecord();
    for (const key of Object.keys(base.comparison.lineChanges[0].from)) inst[key] = base.comparison.lineChanges[0].from[key];
    base.comparison.lineChanges = [{ ...base.comparison.lineChanges[0], from: inst }];
    assertBlockedNoGetter(base, () => 0, "class-instance line");
  }
  {
    // accessor element in sourcePartIds
    const base = readyComparisonResult();
    let runs = 0;
    const ids = [...base.comparison.lineChanges[0].from.sourcePartIds];
    Object.defineProperty(ids, "0", { enumerable: true, configurable: true, get() { runs += 1; return "part-a"; } });
    base.comparison.lineChanges[0].from.sourcePartIds = ids;
    assertBlockedNoGetter(base, () => runs, "accessor sourcePartIds element");
  }
  {
    // non-enumerable accessor field
    const base = readyComparisonResult();
    let runs = 0;
    const from = { ...base.comparison.lineChanges[0].from };
    Object.defineProperty(from, "description", { enumerable: false, configurable: true, get() { runs += 1; return from.description; } });
    base.comparison.lineChanges = [{ ...base.comparison.lineChanges[0], from }];
    const result = serializeProjectQuoteRevisionComparisonFile(base);
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
    assert.equal(runs, 0);
  }
  {
    // cyclic comparison graph
    const base = readyComparisonResult();
    base.comparison.self = base.comparison;
    const result = serializeProjectQuoteRevisionComparisonFile(base);
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
  }
  {
    // CSV serialize delegates to the same copied validation
    const base = readyComparisonResult();
    let runs = 0;
    const env = { ...base };
    Object.defineProperty(env, "status", { enumerable: true, configurable: true, get() { runs += 1; return "ready"; } });
    const result = serializeProjectQuoteRevisionComparisonCsv(env);
    assert.equal(result.status, "blocked");
    assert.equal(result.csv, null);
    assert.equal(runs, 0);
  }
  {
    // Dense valid input still serializes and round-trips; source unmutated.
    const base = readyComparisonResult();
    const before = JSON.stringify(base);
    const serialized = serializeProjectQuoteRevisionComparisonFile(base);
    assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
    const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
    assert.equal(parsed.status, "ready");
    assert.deepEqual(parsed.comparison, base.comparison);
    assert.equal(JSON.stringify(base), before);
    // Non-enumerable data metadata (CSV parse formatVersion style) is dropped
    // unread, preserving the designed parse -> serialize round-trip.
    const withMetadata = { ...readyComparisonResult() };
    Object.defineProperty(withMetadata, "formatVersion", { value: 5, enumerable: false });
    const metaSerialized = serializeProjectQuoteRevisionComparisonFile(withMetadata);
    assert.equal(metaSerialized.status, "ready", metaSerialized.diagnostics.join("; "));
  }
});
