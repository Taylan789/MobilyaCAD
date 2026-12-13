import assert from "node:assert/strict";
import test from "node:test";

import { calculateProjectMaterialConsumptionSummary } from "./projectMaterialSummary.ts";
import {
  PROJECT_MATERIAL_CONSUMPTION_SUMMARY_FILE_TYPE,
  parseProjectMaterialConsumptionSummaryFile,
  serializeProjectMaterialConsumptionSummaryFile
} from "./projectMaterialSummaryFile.ts";

function createSummary() {
  return calculateProjectMaterialConsumptionSummary({
    schemaVersion: 1,
    furniture: [{ furnitureId: "cab-1" }],
    parts: [
      {
        id: "part-b", furnitureId: "cab-1", name: "Shelf B", width: 500, length: 400,
        thickness: 18, quantity: 2, material: "MDF Lam", materialId: "mdf-18",
        edgeBanding: { top: true, bottom: false, left: true, right: false }
      },
      {
        id: "part-a", furnitureId: "cab-1", name: "Shelf A", width: 300, length: 200,
        thickness: 18, quantity: 1, material: "MDF Lam", materialId: "mdf-18",
        edgeBanding: { top: true, bottom: false, left: false, right: false }
      }
    ]
  });
}

test("material summary JSON v1 round-trips calculated groups, exact units, quantity and Part provenance", () => {
  const materials = createSummary();
  assert.deepEqual(materials, [{
    material: "MDF Lam",
    materialId: "mdf-18",
    thicknessMm: 18,
    partLineCount: 2,
    totalQuantity: 3,
    partIds: ["part-a", "part-b"],
    furnitureIds: ["cab-1"],
    panelAreaM2: 0.46,
    volumeM3: 0.00828,
    edgeBanding: {
      widthEdgesLengthMm: 1300,
      lengthEdgesLengthMm: 800,
      totalLengthMm: 2100,
      edgeCount: 5
    }
  }]);
  const fileMaterials = materials.map((group) => {
    const copy = { ...group };
    delete copy.furnitureIds;
    return copy;
  });
  const before = JSON.stringify(materials);
  const serialized = serializeProjectMaterialConsumptionSummaryFile(materials);
  assert.equal(serialized.status, "ready");
  assert.equal(serialized.diagnostics.length, 0);
  assert.equal(typeof serialized.json, "string");
  const envelope = JSON.parse(serialized.json);
  assert.equal(envelope.fileType, PROJECT_MATERIAL_CONSUMPTION_SUMMARY_FILE_TYPE);
  assert.equal(envelope.schemaVersion, 1);
  assert.deepEqual(envelope.units, { thicknessMm: "mm", panelAreaM2: "m2", volumeM3: "m3", edgeBandingLengthMm: "mm" });
  assert.deepEqual(envelope.materials, fileMaterials);
  const parsed = parseProjectMaterialConsumptionSummaryFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.materials, fileMaterials);
  assert.deepEqual(parsed.file, envelope);
  assert.equal(JSON.stringify(materials), before);
});

test("empty summaries and legacy material groups without catalog IDs remain exportable", () => {
  const empty = serializeProjectMaterialConsumptionSummaryFile([]);
  assert.equal(empty.status, "ready");
  assert.deepEqual(parseProjectMaterialConsumptionSummaryFile(empty.json).materials, []);

  const legacy = [{
    material: "Legacy MDF",
    thicknessMm: 18,
    partLineCount: 1,
    totalQuantity: 1,
    partIds: ["legacy-part"],
    panelAreaM2: 0.5,
    volumeM3: 0.009,
    edgeBanding: { widthEdgesLengthMm: 0, lengthEdgesLengthMm: 0, totalLengthMm: 0, edgeCount: 0 }
  }];
  const serialized = serializeProjectMaterialConsumptionSummaryFile(legacy);
  assert.equal(serialized.status, "ready");
  const parsed = parseProjectMaterialConsumptionSummaryFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.equal(parsed.materials[0].materialId, undefined);
  assert.deepEqual(parsed.materials, legacy);
});

test("serializer blocks invalid counts, duplicate Part IDs, inconsistent area/volume or edge totals, and unknown fields", () => {
  const valid = createSummary()[0];
  const invalid = [
    { ...valid, partLineCount: 1 },
    { ...valid, partIds: ["part-b", "part-a"] },
    { ...valid, partIds: ["part-a", "part-a"] },
    { ...valid, volumeM3: 0.01 },
    { ...valid, edgeBanding: { ...valid.edgeBanding, totalLengthMm: 999 } },
    { ...valid, materialId: "MDF 18" },
    { ...valid, extra: "unsupported" }
  ];
  for (const entry of invalid) {
    const result = serializeProjectMaterialConsumptionSummaryFile([entry]);
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
    assert.equal(result.diagnostics.length, 1);
  }

  const duplicateAcrossGroups = [
    valid,
    {
      ...valid,
      material: "Wood",
      materialId: "wood-18",
      thicknessMm: 18,
      partIds: ["part-a"],
      partLineCount: 1,
      totalQuantity: 1,
      panelAreaM2: 0.2,
      volumeM3: 0.0036,
      edgeBanding: { widthEdgesLengthMm: 0, lengthEdgesLengthMm: 0, totalLengthMm: 0, edgeCount: 0 }
    }
  ];
  const duplicateResult = serializeProjectMaterialConsumptionSummaryFile(duplicateAcrossGroups);
  assert.equal(duplicateResult.status, "blocked");
  assert.equal(duplicateResult.json, null);
});

test("parser fails closed on malformed, unsupported, non-canonical and oversized JSON", () => {
  const serialized = serializeProjectMaterialConsumptionSummaryFile(createSummary());
  const unsupported = JSON.parse(serialized.json);
  unsupported.schemaVersion = 2;
  const unknownField = JSON.parse(serialized.json);
  unknownField.extra = true;
  const badUnits = JSON.parse(serialized.json);
  badUnits.units.edgeBandingLengthMm = "m";

  assert.equal(parseProjectMaterialConsumptionSummaryFile("{not-json").status, "blocked");
  assert.equal(parseProjectMaterialConsumptionSummaryFile(JSON.stringify(unsupported)).status, "blocked");
  assert.equal(parseProjectMaterialConsumptionSummaryFile(JSON.stringify(unknownField)).status, "blocked");
  assert.equal(parseProjectMaterialConsumptionSummaryFile(JSON.stringify(badUnits)).status, "blocked");
  assert.equal(parseProjectMaterialConsumptionSummaryFile("x".repeat(5_000_001)).status, "blocked");
});


test("DOM-302 rejects duplicate decoded JSON keys before parsing and returns no partial summary", () => {
  const serialized = serializeProjectMaterialConsumptionSummaryFile(createSummary());
  assert.equal(serialized.status, "ready");

  const duplicateEnvelope = serialized.json.replace(
    '"schemaVersion":1',
    '"schemaVersion":1,"schemaVersion":1'
  );
  const duplicateEscapedEnvelope = serialized.json.replace(
    '"schemaVersion":1',
    '"schemaVersion":1,"\\u0073chemaVersion":1'
  );
  const duplicateNestedSummary = serialized.json.replace(
    '"material":"MDF Lam"',
    '"material":"MDF Lam","material":"Other"'
  );

  for (const value of [duplicateEnvelope, duplicateEscapedEnvelope, duplicateNestedSummary]) {
    const parsed = parseProjectMaterialConsumptionSummaryFile(value);
    assert.equal(parsed.status, "blocked");
    assert.equal(parsed.file, null);
    assert.equal(parsed.materials, null);
    assert.deepEqual(parsed.diagnostics, [
      "Malzeme tüketim dosyası yinelenen JSON nesne anahtarı içeriyor."
    ]);
  }
});

test("DOM-302 allows repeated field names in separate material-group objects", () => {
  const first = createSummary()[0];
  const second = {
    material: "Oak",
    materialId: "oak-18",
    thicknessMm: 18,
    partLineCount: 1,
    totalQuantity: 1,
    partIds: ["part-c"],
    panelAreaM2: 0.2,
    volumeM3: 0.0036,
    edgeBanding: {
      widthEdgesLengthMm: 0,
      lengthEdgesLengthMm: 0,
      totalLengthMm: 0,
      edgeCount: 0
    }
  };

  const serialized = serializeProjectMaterialConsumptionSummaryFile([first, second]);
  assert.equal(serialized.status, "ready");
  const parsed = parseProjectMaterialConsumptionSummaryFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.materials.map((group) => group.material), ["MDF Lam", "Oak"]);
  assert.deepEqual(parsed.materials.map((group) => group.materialId), ["mdf-18", "oak-18"]);
});

test("DOM-356 material summary JSON serializer rejects sparse/accessor summary and part-id arrays without executing getters", () => {
  const valid = createSummary()[0];

  const sparseSummaries = [];
  sparseSummaries.length = 2;
  sparseSummaries[1] = valid;
  const sparseResult = serializeProjectMaterialConsumptionSummaryFile(sparseSummaries);
  assert.equal(sparseResult.status, "blocked");
  assert.equal(sparseResult.json, null);
  assert.match(sparseResult.diagnostics.join("; "), /Malzeme özeti boş veya erişimci içeren öğe taşıyamaz/);
  assert.doesNotMatch(sparseResult.diagnostics.join("; "), /Cannot read properties/);

  let summaryGetterRuns = 0;
  const accessorSummaries = [];
  Object.defineProperty(accessorSummaries, "0", {
    enumerable: true,
    get() {
      summaryGetterRuns += 1;
      return valid;
    }
  });
  accessorSummaries.length = 1;
  const accessorResult = serializeProjectMaterialConsumptionSummaryFile(accessorSummaries);
  assert.equal(accessorResult.status, "blocked");
  assert.equal(accessorResult.json, null);
  assert.equal(summaryGetterRuns, 0);

  const sparsePartIds = [];
  sparsePartIds.length = 3;
  sparsePartIds[1] = "part-a";
  sparsePartIds[2] = "part-b";
  const sparsePartIdsResult = serializeProjectMaterialConsumptionSummaryFile([{ ...valid, partIds: sparsePartIds }]);
  assert.equal(sparsePartIdsResult.status, "blocked");
  assert.equal(sparsePartIdsResult.json, null);
  assert.match(sparsePartIdsResult.diagnostics.join("; "), /Part kimlikleri boş veya erişimci içeren öğe taşıyamaz/);

  let partIdGetterRuns = 0;
  const accessorPartIds = ["part-b"];
  Object.defineProperty(accessorPartIds, "0", {
    enumerable: true,
    get() {
      partIdGetterRuns += 1;
      return "part-a";
    }
  });
  const accessorPartIdsResult = serializeProjectMaterialConsumptionSummaryFile([{ ...valid, partIds: accessorPartIds }]);
  assert.equal(accessorPartIdsResult.status, "blocked");
  assert.equal(accessorPartIdsResult.json, null);
  assert.equal(partIdGetterRuns, 0);

  // Dense valid input still round-trips with mm/m2/m3 units, quantities and Part provenance unchanged.
  const serialized = serializeProjectMaterialConsumptionSummaryFile([valid]);
  assert.equal(serialized.status, "ready");
  const parsed = parseProjectMaterialConsumptionSummaryFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.materials[0].partIds, ["part-a", "part-b"]);
  assert.equal(parsed.materials[0].totalQuantity, 3);
  assert.equal(parsed.materials[0].panelAreaM2, 0.46);
  assert.equal(parsed.materials[0].volumeM3, 0.00828);
});

test("DOM-373 material summary JSON serializer rejects accessor record fields, class-instance and non-dense lists without executing getters or leaking opaque messages", () => {
  const valid = createSummary()[0];
  let getterRuns = 0;
  const accessorField = (target, key, value) => {
    const copy = { ...target };
    Object.defineProperty(copy, key, {
      enumerable: true,
      get() {
        getterRuns += 1;
        return value;
      }
    });
    return [copy];
  };

  for (const input of [
    accessorField(valid, "material", "MDF Lam"),
    accessorField(valid, "furnitureIds", ["cab-1"]),
    accessorField(valid, "partIds", ["part-a", "part-b"]),
    accessorField(valid, "thicknessMm", 18)
  ]) {
    const result = serializeProjectMaterialConsumptionSummaryFile(input);
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
  }

  const nestedAccessor = { ...valid, edgeBanding: { ...valid.edgeBanding } };
  Object.defineProperty(nestedAccessor.edgeBanding, "totalLengthMm", {
    enumerable: true,
    get() {
      getterRuns += 1;
      return 2100;
    }
  });
  assert.equal(serializeProjectMaterialConsumptionSummaryFile([nestedAccessor]).status, "blocked");
  assert.equal(getterRuns, 0);

  const extendedSummaries = [valid];
  extendedSummaries.extra = "junk";
  const subclassSummaries = new (class extends Array {})();
  subclassSummaries.push(valid);
  const extendedPartIds = { ...valid, partIds: [...valid.partIds] };
  extendedPartIds.partIds.extra = "junk";
  const nonEnumerablePartIds = [...valid.partIds];
  Object.defineProperty(nonEnumerablePartIds, "1", { enumerable: false, value: "part-b" });
  class SummaryRecord {
    constructor() {
      Object.assign(this, valid);
    }
  }
  const symbolKeyed = { ...valid };
  symbolKeyed[Symbol("dom373")] = 1;

  for (const input of [
    extendedSummaries,
    subclassSummaries,
    [extendedPartIds],
    [{ ...valid, partIds: nonEnumerablePartIds }],
    [new SummaryRecord()],
    [symbolKeyed]
  ]) {
    const result = serializeProjectMaterialConsumptionSummaryFile(input);
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
  }
  assert.equal(getterRuns, 0);

  const proxyEntry = new Proxy(valid, {
    getOwnPropertyDescriptor() {
      throw new Error("SECRET-PROXY-LEAK");
    },
    ownKeys() {
      throw new Error("SECRET-PROXY-LEAK");
    }
  });
  const proxyArray = new Proxy([valid], {
    getOwnPropertyDescriptor() {
      throw new Error("SECRET-ARRAY-LEAK");
    }
  });
  for (const input of [[proxyEntry], proxyArray]) {
    const result = serializeProjectMaterialConsumptionSummaryFile(input);
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
    assert.doesNotMatch(result.diagnostics.join("; "), /SECRET/);
  }

  // Dense valid input still round-trips with mm/m2/m3 units, quantities and Part provenance unchanged.
  const before = JSON.stringify(valid);
  const serialized = serializeProjectMaterialConsumptionSummaryFile([valid]);
  assert.equal(serialized.status, "ready");
  assert.equal(JSON.stringify(valid), before);
  const parsed = parseProjectMaterialConsumptionSummaryFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.materials[0].partIds, ["part-a", "part-b"]);
  assert.equal(parsed.materials[0].totalQuantity, 3);
  assert.equal(parsed.materials[0].thicknessMm, 18);
  assert.equal(parsed.materials[0].panelAreaM2, 0.46);
  assert.equal(parsed.materials[0].volumeM3, 0.00828);
  assert.equal(parsed.materials[0].edgeBanding.totalLengthMm, 2100);
  assert.equal(parsed.materials[0].edgeBanding.edgeCount, 5);
  assert.equal("furnitureIds" in parsed.materials[0], false);

  // The strip-to-serialize convenience does not leak into the strict JSON parser.
  const tampered = JSON.parse(serialized.json);
  tampered.materials[0].furnitureIds = ["cab-1"];
  assert.equal(parseProjectMaterialConsumptionSummaryFile(JSON.stringify(tampered)).status, "blocked");
});

test("DOM-431 material summary file record/list classifications never leak opaque reflection failures", () => {
  const secret = "dom431-opaque-secret";
  const valid = createSummary()[0];
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwing = (target) => new Proxy(target, {
    getPrototypeOf() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); }
  });
  const assertBlocked = (result, diagnostics) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
    assert.deepEqual(result.diagnostics, diagnostics);
    const serialized = JSON.stringify(result.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };

  // Opaque top-level and group-record classifications surface their label diagnostic (DOM-426..430 pattern).
  for (const input of [
    revoked([valid]),
    throwing([valid]),
    [revoked(valid)],
    [throwing(valid)]
  ]) {
    assert.doesNotThrow(() => {
      assertBlocked(serializeProjectMaterialConsumptionSummaryFile(input),
        ["Malzeme özeti güvenli biçimde incelenemedi."]);
    });
  }

  // Opaque partIds and edge-banding classifications surface their group label diagnostics.
  assertBlocked(serializeProjectMaterialConsumptionSummaryFile([{ ...valid, partIds: revoked(["part-a", "part-b"]) }]),
    ["Malzeme özetinin 1. grubu Part kimlikleri güvenli biçimde incelenemedi."]);
  assertBlocked(serializeProjectMaterialConsumptionSummaryFile([{ ...valid, partIds: throwing(["part-a", "part-b"]) }]),
    ["Malzeme özetinin 1. grubu Part kimlikleri güvenli biçimde incelenemedi."]);
  assertBlocked(serializeProjectMaterialConsumptionSummaryFile([{ ...valid, edgeBanding: revoked(valid.edgeBanding) }]),
    ["Malzeme özetinin 1. grubu kenar bantlama özeti güvenli biçimde incelenemedi."]);
  assertBlocked(serializeProjectMaterialConsumptionSummaryFile([{ ...valid, edgeBanding: throwing(valid.edgeBanding) }]),
    ["Malzeme özetinin 1. grubu kenar bantlama özeti güvenli biçimde incelenemedi."]);

  // Dense non-list input keeps its specific diagnostic.
  assertBlocked(serializeProjectMaterialConsumptionSummaryFile("x"),
    ["Malzeme özeti bir liste olmalıdır."]);

  // Dense valid input still round-trips with sources unmutated (mm/m2/m3 units, quantities and Part provenance).
  const denseMaterials = createSummary();
  const before = JSON.stringify(denseMaterials);
  const serialized = serializeProjectMaterialConsumptionSummaryFile(denseMaterials);
  assert.equal(serialized.status, "ready");
  assert.equal(JSON.stringify(denseMaterials), before);
  const parsed = parseProjectMaterialConsumptionSummaryFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.materials[0].partIds, ["part-a", "part-b"]);
  assert.equal(parsed.materials[0].totalQuantity, 3);
  assert.equal(parsed.materials[0].thicknessMm, 18);
  assert.equal(parsed.materials[0].panelAreaM2, 0.46);
  assert.equal(parsed.materials[0].volumeM3, 0.00828);
  assert.equal(parsed.materials[0].edgeBanding.totalLengthMm, 2100);
  assert.equal(parsed.materials[0].edgeBanding.edgeCount, 5);
});

test("DOM-454 material summary JSON parser enforces the UTF-8 byte ceiling before parsing", () => {
  const exactLimit = `{"x":"${"€".repeat(1_666_664)}"}`;
  assert.equal(Buffer.byteLength(exactLimit, "utf8"), 5_000_000);
  const exactResult = parseProjectMaterialConsumptionSummaryFile(exactLimit);
  assert.equal(exactResult.status, "blocked");
  assert.doesNotMatch(exactResult.diagnostics[0], /5 MB/);

  const overLimit = `{"x":"${"€".repeat(1_666_664)}a"}`;
  assert.equal(overLimit.length < 5_000_000, true);
  assert.equal(Buffer.byteLength(overLimit, "utf8"), 5_000_001);
  const overResult = parseProjectMaterialConsumptionSummaryFile(overLimit);
  assert.equal(overResult.status, "blocked");
  assert.equal(overResult.file, null);
  assert.equal(overResult.materials, null);
  assert.match(overResult.diagnostics[0], /5 MB/);
});
