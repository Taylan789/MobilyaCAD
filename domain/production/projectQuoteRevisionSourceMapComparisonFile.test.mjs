import assert from "node:assert/strict";
import test from "node:test";

import {
  PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_MAX_BYTES,
  PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_TYPE,
  parseProjectQuoteRevisionSourceMapComparisonFile,
  serializeProjectQuoteRevisionSourceMapComparisonFile
} from "./projectQuoteRevisionSourceMapComparisonFile.ts";

function createProvenance(sourceReference) {
  return {
    sourceType: "production-consumption",
    sourceId: "material-1",
    sourceReference,
    resourceType: "material",
    resourceId: "oak-18",
    resourceUnit: "m2",
    sourcePartIds: ["part-1"]
  };
}

function createComparison() {
  const unavailableCoverage = {
    basis: null,
    materialCostBasisSchemaVersion: null,
    manifestVersion: null,
    partCount: null
  };
  return {
    schemaVersion: 1,
    projectId: "project-1",
    fromRevisionId: "quote-1",
    fromRevisionNumber: 1,
    toRevisionId: "quote-2",
    toRevisionNumber: 2,
    fromSourceIntegrityVersion: 1,
    toSourceIntegrityVersion: 1,
    stockSheetManifestComparison: {
      schemaVersion: 1,
      from: { ...unavailableCoverage },
      to: { ...unavailableCoverage },
      status: "both-unavailable",
      counts: null,
      changes: null
    },
    fromLineCount: 1,
    toLineCount: 1,
    counts: {
      addedLineCount: 0,
      removedLineCount: 0,
      changedLineCount: 1,
      unchangedLineCount: 0
    },
    changes: [{
      type: "changed",
      costLineId: "material-line-1",
      from: createProvenance("materials-price-list:r1"),
      to: createProvenance("materials-price-list:r2"),
      changedFields: ["sourceReference"]
    }]
  };
}

function createSerializedComparison() {
  const result = serializeProjectQuoteRevisionSourceMapComparisonFile({
    status: "ready",
    comparison: createComparison(),
    diagnostics: []
  });
  assert.equal(result.status, "ready", result.diagnostics.join(" | "));
  assert.ok(result.json);
  return result.json;
}

test("DOM-299 source-map comparison JSON v1 round-trips provenance without monetary fields", () => {
  const json = createSerializedComparison();
  const parsed = parseProjectQuoteRevisionSourceMapComparisonFile(json);

  assert.equal(parsed.status, "ready", parsed.diagnostics.join(" | "));
  assert.ok(parsed.file);
  assert.ok(parsed.comparison);
  assert.deepEqual(parsed.comparison, createComparison());
  assert.ok(Object.isFrozen(parsed.file));
  assert.ok(Object.isFrozen(parsed.comparison.changes[0].from.sourcePartIds));
});

test("DOM-299 rejects duplicate decoded keys in the file envelope and nested provenance", () => {
  const json = createSerializedComparison();
  const type = PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_TYPE;
  const duplicateEnvelope = json.replace(
    `"fileType":"${type}"`,
    `"fileType":"${type}","fileType":"${type}"`
  );
  const duplicateEscapedEnvelope = json.replace(
    `"fileType":"${type}"`,
    `"fileType":"${type}","fileT\\u0079pe":"${type}"`
  );
  const duplicateNested = json.replace(
    '"sourceId":"material-1"',
    '"sourceId":"material-1","sourceId":"shadow-material"'
  );

  for (const [label, value] of [
    ["literal envelope key", duplicateEnvelope],
    ["escaped envelope key", duplicateEscapedEnvelope],
    ["nested provenance key", duplicateNested]
  ]) {
    const result = parseProjectQuoteRevisionSourceMapComparisonFile(value);
    assert.equal(result.status, "blocked", label);
    assert.equal(result.file, null, label);
    assert.equal(result.comparison, null, label);
    assert.match(result.diagnostics.join(" | "), /yinelenen JSON nesne anahtarı/, label);
  }
});

test("DOM-299 duplicate keys at the deepest accepted scanner frame are rejected before schema parsing", () => {
  const json = createSerializedComparison();
  let nested = '{"sourceId":"first","sourceId":"second"}';
  for (let index = 0; index < 63; index += 1) {
    nested = `{"child":${nested}}`;
  }
  const deepDuplicate = json.slice(0, -1) + `,"depthProbe":${nested}}`;

  const result = parseProjectQuoteRevisionSourceMapComparisonFile(deepDuplicate);
  assert.equal(result.status, "blocked");
  assert.equal(result.file, null);
  assert.match(result.diagnostics.join(" | "), /yinelenen JSON nesne anahtarı/);
});

test("DOM-299 equal member names in separate sibling snapshots remain valid", () => {
  const result = parseProjectQuoteRevisionSourceMapComparisonFile(createSerializedComparison());

  assert.equal(result.status, "ready", result.diagnostics.join(" | "));
  assert.equal(result.comparison?.changes.length, 1);
  assert.deepEqual(result.comparison?.changes[0].from, createProvenance("materials-price-list:r1"));
  assert.deepEqual(result.comparison?.changes[0].to, createProvenance("materials-price-list:r2"));
});

test("DOM-299 malformed and oversized JSON remain blocked by grammar and UTF-8 guards", () => {
  const json = createSerializedComparison();
  const malformed = json.slice(0, -1) + ",}";
  const malformedResult = parseProjectQuoteRevisionSourceMapComparisonFile(malformed);
  assert.equal(malformedResult.status, "blocked");
  assert.match(malformedResult.diagnostics.join(" | "), /geçerli JSON/);

  const oversized = "🪵".repeat(Math.floor(PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_MAX_BYTES / 4) + 1);
  assert.ok(oversized.length < PROJECT_QUOTE_REVISION_SOURCE_MAP_COMPARISON_FILE_MAX_BYTES);
  const oversizedResult = parseProjectQuoteRevisionSourceMapComparisonFile(oversized);
  assert.equal(oversizedResult.status, "blocked");
  assert.match(oversizedResult.diagnostics.join(" | "), /1 MiB UTF-8/);
});
