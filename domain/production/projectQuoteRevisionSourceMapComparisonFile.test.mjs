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

test("DOM-385 serialize rejects opaque Proxy and accessor inputs without leaking messages or running getters", () => {
  const secret = "SECRET-SOURCE-MAP-PROXY-MESSAGE";
  const hostileProxy = (value) => new Proxy(value, {
    getPrototypeOf() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); },
    get() { throw new Error(secret); }
  });

  const rootResult = serializeProjectQuoteRevisionSourceMapComparisonFile(
    hostileProxy({ status: "ready", comparison: createComparison(), diagnostics: [] })
  );
  assert.equal(rootResult.status, "blocked");
  assert.equal(rootResult.json, null);
  // DOM-447: opaque copy failures now surface the copy-boundary label diagnostic
  // instead of the whole-export generic (DOM-432..446 precedent).
  assert.deepEqual(rootResult.diagnostics, ["Kaynak eşleme sonucu güvenli biçimde incelenemedi."]);
  assert.equal(JSON.stringify(rootResult).includes(secret), false);

  const nestedResult = serializeProjectQuoteRevisionSourceMapComparisonFile({
    status: "ready",
    comparison: hostileProxy(createComparison()),
    diagnostics: []
  });
  assert.equal(nestedResult.status, "blocked");
  assert.equal(nestedResult.json, null);
  // DOM-447: nested opaque copy failures surface the same label diagnostic.
  assert.deepEqual(nestedResult.diagnostics, ["Kaynak eşleme sonucu güvenli biçimde incelenemedi."]);
  assert.equal(JSON.stringify(nestedResult).includes(secret), false);

  let getterRuns = 0;
  const accessorInput = { comparison: createComparison(), diagnostics: [] };
  Object.defineProperty(accessorInput, "status", {
    enumerable: true,
    get() { getterRuns += 1; return "ready"; }
  });
  const accessorResult = serializeProjectQuoteRevisionSourceMapComparisonFile(accessorInput);
  assert.equal(accessorResult.status, "blocked");
  assert.equal(getterRuns, 0);

  class Envelope { }
  const classResult = serializeProjectQuoteRevisionSourceMapComparisonFile(
    Object.assign(new Envelope(), { status: "ready", comparison: createComparison(), diagnostics: [] })
  );
  assert.equal(classResult.status, "blocked");
  assert.match(classResult.diagnostics.join(" | "), /düz JSON nesnesi/);

  const validAgain = serializeProjectQuoteRevisionSourceMapComparisonFile({
    status: "ready",
    comparison: createComparison(),
    diagnostics: []
  });
  assert.equal(validAgain.status, "ready", validAgain.diagnostics.join(" | "));
});

test("DOM-447 serialize copy failures at any depth surface the label diagnostic without leaking or running traps", () => {
  const secret = "DOM447-SECRET-TRAP-MESSAGE";
  const revokedOf = (target) => {
    const revoked = Proxy.revocable(target, {});
    revoked.revoke();
    return revoked.proxy;
  };
  const throwingProxy = (value) => new Proxy(value, {
    getPrototypeOf() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); },
    get() { throw new Error(secret); }
  });
  const validInput = () => ({
    status: "ready",
    comparison: createComparison(),
    diagnostics: []
  });
  const labelDiagnostic = "Kaynak eşleme sonucu güvenli biçimde incelenemedi.";
  const assertBlockedWithLabel = (result) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
    assert.deepEqual(result.diagnostics, [labelDiagnostic]);
    const joined = result.diagnostics.join("\n");
    assert.equal(joined.includes(secret), false);
    assert.equal(joined.includes("IsArray"), false);
    assert.equal(joined.includes("revoked"), false);
  };

  // Revoked and throwing-trap inputs previously collapsed to the whole-export
  // generic because copyJson ran its raw reflection outside any label guard
  // (local repro on base b3bbbfa). They now surface the registered label
  // diagnostic at every depth, atomically blocked with null json.
  for (const target of [{}, []]) {
    assertBlockedWithLabel(serializeProjectQuoteRevisionSourceMapComparisonFile(revokedOf(target)));
  }
  assertBlockedWithLabel(serializeProjectQuoteRevisionSourceMapComparisonFile(throwingProxy(validInput())));
  assertBlockedWithLabel(serializeProjectQuoteRevisionSourceMapComparisonFile({
    status: "ready",
    comparison: revokedOf(createComparison()),
    diagnostics: []
  }));
  assertBlockedWithLabel(serializeProjectQuoteRevisionSourceMapComparisonFile({
    status: "ready",
    comparison: throwingProxy(createComparison()),
    diagnostics: []
  }));
  assertBlockedWithLabel(serializeProjectQuoteRevisionSourceMapComparisonFile({
    status: "ready",
    comparison: createComparison(),
    diagnostics: revokedOf([])
  }));
  assertBlockedWithLabel(serializeProjectQuoteRevisionSourceMapComparisonFile({
    status: "ready",
    comparison: createComparison(),
    diagnostics: throwingProxy([])
  }));

  // Dense malformed inputs keep their specific copy diagnostics.
  let getterRuns = 0;
  const accessorInput = { comparison: createComparison(), diagnostics: [] };
  Object.defineProperty(accessorInput, "status", {
    enumerable: true,
    get() { getterRuns += 1; return "ready"; }
  });
  const accessorResult = serializeProjectQuoteRevisionSourceMapComparisonFile(accessorInput);
  assert.equal(accessorResult.status, "blocked");
  assert.equal(accessorResult.json, null);
  assert.deepEqual(accessorResult.diagnostics, ["Nesne alanları own data property olmalıdır."]);
  assert.equal(getterRuns, 0);

  const sparseResult = serializeProjectQuoteRevisionSourceMapComparisonFile({
    status: "ready",
    comparison: createComparison(),
    diagnostics: new Array(2)
  });
  assert.equal(sparseResult.status, "blocked");
  assert.deepEqual(sparseResult.diagnostics, ["Listeler yoğun ve ek özelliksiz olmalıdır."]);

  class Envelope { }
  const classResult = serializeProjectQuoteRevisionSourceMapComparisonFile(
    Object.assign(new Envelope(), validInput())
  );
  assert.equal(classResult.status, "blocked");
  assert.deepEqual(classResult.diagnostics, ["Nesneler düz JSON nesnesi olmalıdır."]);

  // A get-trap-only Proxy around a dense valid input serializes ready through
  // the descriptor copy with zero get-trap executions.
  let getRuns = 0;
  const getTrapInput = new Proxy(validInput(), {
    get(target, key, receiver) {
      getRuns += 1;
      return Reflect.get(target, key, receiver);
    }
  });
  const ready = serializeProjectQuoteRevisionSourceMapComparisonFile(getTrapInput);
  assert.equal(ready.status, "ready", ready.diagnostics.join("; "));
  assert.ok(ready.json);
  assert.equal(getRuns, 0);

  // Dense valid input remains ready and the source input is unmutated.
  const denseInput = validInput();
  const denseBefore = JSON.stringify(denseInput);
  const denseResult = serializeProjectQuoteRevisionSourceMapComparisonFile(denseInput);
  assert.equal(denseResult.status, "ready", denseResult.diagnostics.join("; "));
  assert.equal(JSON.stringify(denseInput), denseBefore);
});
