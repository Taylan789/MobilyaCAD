import assert from "node:assert/strict";
import test from "node:test";
import { calculateProjectEdgeBandingConsumptionSummary } from "./projectMaterialSummary.ts";
import { PROJECT_EDGE_BANDING_CONSUMPTION_FILE_MAX_BYTES, PROJECT_EDGE_BANDING_CONSUMPTION_FILE_TYPE, PROJECT_EDGE_BANDING_CONSUMPTION_FILE_UNITS, parseProjectEdgeBandingConsumptionFile, serializeProjectEdgeBandingConsumptionFile } from "./projectEdgeBandingConsumptionFile.ts";

const fixture = {
  schemaVersion: 1,
  furniture: [{ furnitureId: "cab-a" }, { furnitureId: "cab-b" }],
  parts: [
    { id: "part-b", furnitureId: "cab-a", name: "Shelf B", width: 500, length: 400, thickness: 18, quantity: 1, material: "MDF",
      edgeBanding: { top: true, bottom: false, left: true, right: false },
      edgeBandingByEdge: { top: { edgeBandingId: "pvc-top", unit: "mm" }, left: { edgeBandingId: "pvc-side", unit: "m" } },
    },
    { id: "part-a", furnitureId: "cab-b", name: "Shelf A", width: 300, length: 200, thickness: 18, quantity: 2, material: "MDF",
      edgeBanding: { top: true, bottom: false, left: false, right: false }, edgeBandingByEdge: { top: { edgeBandingId: "pvc-top", unit: "mm" } } },
    { id: "legacy-part", furnitureId: "cab-a", name: "Legacy shelf", width: 100, length: 50, thickness: 18, quantity: 1, material: "MDF",
      edgeBanding: { top: true, bottom: false, left: false, right: false } }
  ]
};
const groups = () => calculateProjectEdgeBandingConsumptionSummary(fixture);
function roundTrip(input) {
  const out = serializeProjectEdgeBandingConsumptionFile(input);
  assert.equal(out.status, "ready", out.diagnostics.join("; "));
  assert.ok(out.json);
  const parsed = parseProjectEdgeBandingConsumptionFile(out.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.ok(parsed.file);
  assert.deepEqual(parsed.groups, parsed.file.groups);
  assert.deepEqual(parsed.groups, input);
  return { out, parsed };
}

test("directional edge-band JSON v1 preserves mm/m, edge and Part/furniture provenance", () => {
  const summary = groups();
  const legacy = summary.find((g) => g.edgeBandingId === null), left = summary.find((g) => g.edgeBandingId === "pvc-side"), top = summary.find((g) => g.edgeBandingId === "pvc-top");
  assert.deepEqual(legacy, { edgeBandingId: null, unit: "mm", partLineCount: 1, totalQuantity: 100, totalLengthMm: 100, edgeCount: 1, partIds: ["legacy-part"], furnitureIds: ["cab-a"] });
  assert.deepEqual(left, { edgeBandingId: "pvc-side", unit: "m", edge: "left", partLineCount: 1, totalQuantity: 0.4, totalLengthMm: 400, edgeCount: 1, partIds: ["part-b"], furnitureIds: ["cab-a"] });
  assert.deepEqual(top, { edgeBandingId: "pvc-top", unit: "mm", edge: "top", partLineCount: 2, totalQuantity: 1100, totalLengthMm: 1100, edgeCount: 3, partIds: ["part-a", "part-b"], furnitureIds: ["cab-a", "cab-b"] });
  assert.ok(left?.partIds.some((id) => top?.partIds.includes(id)), "same Part can appear in distinct directional groups");
  const { parsed } = roundTrip(summary);
  assert.equal(parsed.file?.fileType, PROJECT_EDGE_BANDING_CONSUMPTION_FILE_TYPE);
  assert.deepEqual(parsed.file?.units, PROJECT_EDGE_BANDING_CONSUMPTION_FILE_UNITS);
});

test("empty summary round-trips without fabricating material groups", () => { assert.deepEqual(roundTrip([]).parsed.groups, []); });

test("serializer rejects duplicate groups, unknown fields and invalid arithmetic/provenance", () => {
  const top = groups().find((g) => g.edgeBandingId === "pvc-top");
  assert.ok(top);
  const invalid = [
    { ...top, extra: true }, { ...top, totalQuantity: top.totalQuantity + 1 }, { ...top, totalLengthMm: 1100.01 },
    { ...top, edge: "front" }, { ...top, edgeBandingId: "PVC TOP" }, { ...top, partIds: [...top.partIds].reverse() },
    { ...top, partIds: [top.partIds[0], top.partIds[0]] }, { ...top, furnitureIds: [top.furnitureIds[0], top.furnitureIds[0]] },
    { ...top, edgeCount: 1 }, { ...top, partLineCount: 1 }
  ];
  for (const group of invalid) assert.equal(serializeProjectEdgeBandingConsumptionFile([group]).status, "blocked");
  assert.equal(serializeProjectEdgeBandingConsumptionFile([...groups(), groups()[0]]).status, "blocked");
});

test("parser blocks unsupported versions/units, unknown fields, duplicate groups and malformed input", () => {
  const json = roundTrip(groups()).out.json;
  assert.ok(json);
  const valid = JSON.parse(json);
  const invalid = [
    { ...valid, extra: true }, { ...valid, schemaVersion: 2 }, { ...valid, units: { totalLengthMm: "cm", totalQuantity: "group.unit" } },
    { ...valid, groups: [{ ...valid.groups[0], extra: true }] }, { ...valid, groups: [...valid.groups, valid.groups[0]] }
  ];
  for (const file of invalid) assert.equal(parseProjectEdgeBandingConsumptionFile(JSON.stringify(file)).status, "blocked");
  assert.equal(parseProjectEdgeBandingConsumptionFile("{broken").status, "blocked");
  assert.equal(parseProjectEdgeBandingConsumptionFile({}).status, "blocked");
});

test("serializer blocks provenance beyond 10,000 IDs and parser blocks 5 MB input", () => {
  const ids = Array.from({ length: 10_001 }, (_, i) => "part-" + String(i).padStart(5, "0"));
  const tooMany = { edgeBandingId: null, unit: "mm", partLineCount: ids.length, totalQuantity: ids.length, totalLengthMm: ids.length, edgeCount: ids.length, partIds: ids, furnitureIds: ["cab"] };
  assert.equal(serializeProjectEdgeBandingConsumptionFile([tooMany]).status, "blocked");
  assert.equal(parseProjectEdgeBandingConsumptionFile(" ".repeat(5_000_001)).status, "blocked");
});


test("DOM-303 rejects duplicate decoded JSON keys before parsing and returns no partial groups", () => {
  const serialized = serializeProjectEdgeBandingConsumptionFile(groups());
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);

  const duplicateEnvelope = serialized.json.replace(
    '"schemaVersion":1',
    '"schemaVersion":1,"schemaVersion":1'
  );
  const duplicateEscapedEnvelope = serialized.json.replace(
    '"schemaVersion":1',
    '"schemaVersion":1,"\\u0073chemaVersion":1'
  );
  const duplicateNestedUnits = serialized.json.replace(
    '"totalLengthMm":"mm"',
    '"totalLengthMm":"mm","totalLengthMm":"cm"'
  );
  const duplicateNestedGroup = serialized.json.replace(
    '"totalLengthMm":400',
    '"totalLengthMm":400,"totalLengthMm":400'
  );

  for (const value of [
    duplicateEnvelope,
    duplicateEscapedEnvelope,
    duplicateNestedUnits,
    duplicateNestedGroup
  ]) {
    const parsed = parseProjectEdgeBandingConsumptionFile(value);
    assert.equal(parsed.status, "blocked");
    assert.equal(parsed.file, null);
    assert.equal(parsed.groups, null);
    assert.deepEqual(parsed.diagnostics, [
      "Kenar bandı dosyası yinelenen JSON nesne anahtarı içeriyor."
    ]);
  }
});

test("DOM-303 allows repeated field names in separate directional group objects", () => {
  const serialized = serializeProjectEdgeBandingConsumptionFile(groups());
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);

  const parsed = parseProjectEdgeBandingConsumptionFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.groups, groups());
  assert.ok((parsed.groups?.length ?? 0) > 1);
});

test("DOM-303 keeps the 5 MB character guard ahead of duplicate-key scanning", () => {
  const oversizedDuplicate = '{"schemaVersion":1,"schemaVersion":1}' + " ".repeat(5_000_001);
  const parsed = parseProjectEdgeBandingConsumptionFile(oversizedDuplicate);
  assert.equal(parsed.status, "blocked");
  assert.equal(parsed.file, null);
  assert.equal(parsed.groups, null);
  assert.deepEqual(parsed.diagnostics, ["Kenar bandı JSON girdisi 5 MB sınırını aşıyor."]);
});

test("DOM-330 accepts the exact 5 MB UTF-8 boundary and blocks one byte over atomically", () => {
  const group = {
    edgeBandingId: null, unit: "mm", partLineCount: 1, totalQuantity: 100,
    totalLengthMm: 100, edgeCount: 1,
    partIds: ["p" + "漢".repeat(127)], furnitureIds: ["f" + "漢".repeat(127)]
  };
  const serialized = serializeProjectEdgeBandingConsumptionFile([group]);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.json);
  const baseBytes = new TextEncoder().encode(serialized.json).byteLength;
  const exact = serialized.json + " ".repeat(PROJECT_EDGE_BANDING_CONSUMPTION_FILE_MAX_BYTES - baseBytes);
  assert.equal(new TextEncoder().encode(exact).byteLength, PROJECT_EDGE_BANDING_CONSUMPTION_FILE_MAX_BYTES);
  assert.ok(exact.length < PROJECT_EDGE_BANDING_CONSUMPTION_FILE_MAX_BYTES);
  const accepted = parseProjectEdgeBandingConsumptionFile(exact);
  assert.equal(accepted.status, "ready", accepted.diagnostics.join("; "));
  assert.deepEqual(accepted.groups, [group]);
  const over = exact + " ";
  assert.ok(over.length < PROJECT_EDGE_BANDING_CONSUMPTION_FILE_MAX_BYTES);
  const rejected = parseProjectEdgeBandingConsumptionFile(over);
  assert.equal(rejected.status, "blocked");
  assert.equal(rejected.file, null);
  assert.equal(rejected.groups, null);
  assert.deepEqual(rejected.diagnostics, ["Kenar bandı JSON girdisi 5 MB UTF-8 sınırını aşıyor."]);
});

test("DOM-330 blocks oversized multibyte v1 export/import before duplicate-key scanning", () => {
  const partIds = Array.from({ length: 10_000 }, (_, index) => "p" + String(index).padStart(5, "0") + "漢".repeat(122));
  const furnitureIds = Array.from({ length: 10_000 }, (_, index) => "f" + String(index).padStart(5, "0") + "漢".repeat(122));
  const group = {
    edgeBandingId: null, unit: "mm", partLineCount: 10_000, totalQuantity: 10_000,
    totalLengthMm: 10_000, edgeCount: 10_000, partIds, furnitureIds
  };
  const oversized = JSON.stringify({
    fileType: PROJECT_EDGE_BANDING_CONSUMPTION_FILE_TYPE, schemaVersion: 1,
    units: PROJECT_EDGE_BANDING_CONSUMPTION_FILE_UNITS, groups: [group]
  });
  assert.ok(oversized.length < PROJECT_EDGE_BANDING_CONSUMPTION_FILE_MAX_BYTES);
  assert.ok(new TextEncoder().encode(oversized).byteLength > PROJECT_EDGE_BANDING_CONSUMPTION_FILE_MAX_BYTES);
  const serialized = serializeProjectEdgeBandingConsumptionFile([group]);
  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.json, null);
  assert.deepEqual(serialized.diagnostics, ["Kenar bandı JSON dosyası 5 MB UTF-8 sınırını aşıyor."]);
  const oversizedDuplicate = oversized.replace('"schemaVersion":1', '"schemaVersion":1,"schemaVersion":1');
  const parsed = parseProjectEdgeBandingConsumptionFile(oversizedDuplicate);
  assert.equal(parsed.status, "blocked");
  assert.equal(parsed.file, null);
  assert.equal(parsed.groups, null);
  assert.deepEqual(parsed.diagnostics, ["Kenar bandı JSON girdisi 5 MB UTF-8 sınırını aşıyor."]);
});


test("DOM-304 blocks malformed imported directional provenance atomically", () => {
  const serialized = serializeProjectEdgeBandingConsumptionFile(groups());
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);
  const valid = JSON.parse(serialized.json);
  const groupIndex = valid.groups.findIndex((group) => group.edgeBandingId === "pvc-top");
  assert.ok(groupIndex >= 0);
  const sourceGroup = valid.groups[groupIndex];

  const malformedGroups = [
    { ...sourceGroup, totalQuantity: sourceGroup.totalQuantity + 1 },
    { ...sourceGroup, totalLengthMm: sourceGroup.totalLengthMm + 0.01 },
    { ...sourceGroup, unit: "m" },
    { ...sourceGroup, partLineCount: sourceGroup.partLineCount + 1 },
    { ...sourceGroup, edgeCount: sourceGroup.partLineCount - 1 },
    { ...sourceGroup, partIds: [...sourceGroup.partIds].reverse() },
    { ...sourceGroup, partIds: [sourceGroup.partIds[0], sourceGroup.partIds[0]] },
    { ...sourceGroup, furnitureIds: [...sourceGroup.furnitureIds].reverse() },
    { ...sourceGroup, furnitureIds: [sourceGroup.furnitureIds[0], sourceGroup.furnitureIds[0]] },
    { ...sourceGroup, edge: "front" },
    { ...sourceGroup, edgeBandingId: "PVC TOP" }
  ];

  for (const malformedGroup of malformedGroups) {
    const candidate = JSON.parse(serialized.json);
    candidate.groups[groupIndex] = malformedGroup;
    const parsed = parseProjectEdgeBandingConsumptionFile(JSON.stringify(candidate));
    assert.equal(parsed.status, "blocked");
    assert.equal(parsed.file, null);
    assert.equal(parsed.groups, null);
    assert.ok(parsed.diagnostics.length > 0);
  }
});

test("DOM-304 rejects non-canonical group order without returning partial data", () => {
  const serialized = serializeProjectEdgeBandingConsumptionFile(groups());
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);
  const candidate = JSON.parse(serialized.json);
  candidate.groups.reverse();

  const parsed = parseProjectEdgeBandingConsumptionFile(JSON.stringify(candidate));
  assert.equal(parsed.status, "blocked");
  assert.equal(parsed.file, null);
  assert.equal(parsed.groups, null);
  assert.deepEqual(parsed.diagnostics, [
    "Kenar bandı grupları kanonik sırada olmalıdır."
  ]);
});

test("DOM-357 edge-banding consumption JSON rejects sparse/accessor group, Part-id and furniture-id arrays without executing getters", () => {
  const valid = {
    edgeBandingId: "pvc-top", unit: "mm", partLineCount: 2, totalQuantity: 1100,
    totalLengthMm: 1100, edgeCount: 3, partIds: ["part-a", "part-b"], furnitureIds: ["cab-a", "cab-b"]
  };

  const sparseGroups = [];
  sparseGroups.length = 2;
  sparseGroups[1] = valid;
  const sparseResult = serializeProjectEdgeBandingConsumptionFile(sparseGroups);
  assert.equal(sparseResult.status, "blocked");
  assert.equal(sparseResult.json, null);
  assert.match(sparseResult.diagnostics.join("; "), /Kenar bandı grupları boş veya erişimci içeren öğe taşıyamaz/);
  assert.doesNotMatch(sparseResult.diagnostics.join("; "), /Cannot read properties/);

  let groupGetterRuns = 0;
  const accessorGroups = [];
  Object.defineProperty(accessorGroups, "0", {
    enumerable: true,
    get() {
      groupGetterRuns += 1;
      return valid;
    }
  });
  accessorGroups.length = 1;
  const accessorResult = serializeProjectEdgeBandingConsumptionFile(accessorGroups);
  assert.equal(accessorResult.status, "blocked");
  assert.equal(accessorResult.json, null);
  assert.equal(groupGetterRuns, 0);

  const sparsePartIds = [];
  sparsePartIds.length = 3;
  sparsePartIds[1] = "part-a";
  sparsePartIds[2] = "part-b";
  const sparsePartIdsResult = serializeProjectEdgeBandingConsumptionFile([{ ...valid, partIds: sparsePartIds }]);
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
  const accessorPartIdsResult = serializeProjectEdgeBandingConsumptionFile([{ ...valid, partIds: accessorPartIds }]);
  assert.equal(accessorPartIdsResult.status, "blocked");
  assert.equal(accessorPartIdsResult.json, null);
  assert.equal(partIdGetterRuns, 0);

  const sparseFurnitureIds = [];
  sparseFurnitureIds.length = 3;
  sparseFurnitureIds[1] = "cab-a";
  sparseFurnitureIds[2] = "cab-b";
  const sparseFurnitureIdsResult = serializeProjectEdgeBandingConsumptionFile([{ ...valid, furnitureIds: sparseFurnitureIds }]);
  assert.equal(sparseFurnitureIdsResult.status, "blocked");
  assert.equal(sparseFurnitureIdsResult.json, null);
  assert.match(sparseFurnitureIdsResult.diagnostics.join("; "), /mobilya kimlikleri boş veya erişimci içeren öğe taşıyamaz/);

  let furnitureIdGetterRuns = 0;
  const accessorFurnitureIds = ["cab-b"];
  Object.defineProperty(accessorFurnitureIds, "0", {
    enumerable: true,
    get() {
      furnitureIdGetterRuns += 1;
      return "cab-a";
    }
  });
  const accessorFurnitureIdsResult = serializeProjectEdgeBandingConsumptionFile([{ ...valid, furnitureIds: accessorFurnitureIds }]);
  assert.equal(accessorFurnitureIdsResult.status, "blocked");
  assert.equal(accessorFurnitureIdsResult.json, null);
  assert.equal(furnitureIdGetterRuns, 0);

  // Dense valid input still round-trips with mm units, quantities and Part/furniture provenance unchanged.
  const serialized = serializeProjectEdgeBandingConsumptionFile([valid]);
  assert.equal(serialized.status, "ready");
  const parsed = parseProjectEdgeBandingConsumptionFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.groups, [valid]);
  assert.equal(parsed.groups[0].totalLengthMm, 1100);
  assert.equal(parsed.groups[0].totalQuantity, 1100);
  assert.equal(parsed.groups[0].edgeCount, 3);
});

test("DOM-372 edge-banding consumption JSON rejects accessor/Proxy/class group records and non-dense lists without executing getters or leaking thrown messages", () => {
  const valid = {
    edgeBandingId: "pvc-top", unit: "mm", partLineCount: 2, totalQuantity: 1100,
    totalLengthMm: 1100, edgeCount: 3, partIds: ["part-a", "part-b"], furnitureIds: ["cab-a", "cab-b"]
  };
  const secret = "DOM-372 consumption proxy secret";
  const before = JSON.stringify(valid);

  let fieldGetterCalls = 0;
  const accessorGroup = { ...valid };
  delete accessorGroup.totalLengthMm;
  Object.defineProperty(accessorGroup, "totalLengthMm", {
    enumerable: true,
    get() { fieldGetterCalls += 1; return 1100; }
  });
  const accessorResult = serializeProjectEdgeBandingConsumptionFile([accessorGroup]);
  assert.equal(accessorResult.status, "blocked");
  assert.equal(accessorResult.json, null);
  assert.match(accessorResult.diagnostics.join("; "), /Kenar bandı grubu 1\.totalLengthMm enumerable own data property/);
  assert.equal(fieldGetterCalls, 0);

  let idGetterCalls = 0;
  const accessorIdGroup = { ...valid };
  delete accessorIdGroup.edgeBandingId;
  Object.defineProperty(accessorIdGroup, "edgeBandingId", {
    enumerable: true,
    get() { idGetterCalls += 1; return "pvc-top"; }
  });
  const accessorIdResult = serializeProjectEdgeBandingConsumptionFile([accessorIdGroup]);
  assert.equal(accessorIdResult.status, "blocked");
  assert.match(accessorIdResult.diagnostics.join("; "), /Kenar bandı grubu 1\.edgeBandingId enumerable own data property/);
  assert.equal(idGetterCalls, 0);

  const proxyGroup = new Proxy({ ...valid }, {
    getOwnPropertyDescriptor() { throw new Error(secret); }
  });
  const proxyGroupResult = serializeProjectEdgeBandingConsumptionFile([proxyGroup]);
  assert.equal(proxyGroupResult.status, "blocked");
  assert.equal(proxyGroupResult.json, null);
  // DOM-433: safeRecord now guards the classification, so the group record
  // surfaces its label diagnostic instead of the whole-file generic.
  assert.deepEqual(proxyGroupResult.diagnostics, ["Kenar bandı grubu 1 güvenli biçimde incelenemedi."]);
  assert.equal(proxyGroupResult.diagnostics.join(" ").includes(secret), false);

  const proxyGroups = new Proxy([valid], {
    ownKeys() { throw new Error(secret); }
  });
  const proxyGroupsResult = serializeProjectEdgeBandingConsumptionFile(proxyGroups);
  assert.equal(proxyGroupsResult.status, "blocked");
  // DOM-433: denseDataArray now guards the classification, so the top-level
  // list surfaces its label diagnostic instead of the whole-file generic.
  assert.deepEqual(proxyGroupsResult.diagnostics, ["Kenar bandı grupları güvenli biçimde incelenemedi."]);
  assert.equal(proxyGroupsResult.diagnostics.join(" ").includes(secret), false);

  class GroupRecord { constructor() { Object.assign(this, valid); } }
  const classGroupResult = serializeProjectEdgeBandingConsumptionFile([new GroupRecord()]);
  assert.equal(classGroupResult.status, "blocked");
  assert.match(classGroupResult.diagnostics.join("; "), /Kenar bandı grubu 1 yalnızca düz nesne olmalıdır/);

  const symbolGroup = { ...valid };
  symbolGroup[Symbol("dom372")] = "mm";
  const symbolGroupResult = serializeProjectEdgeBandingConsumptionFile([symbolGroup]);
  assert.equal(symbolGroupResult.status, "blocked");
  assert.match(symbolGroupResult.diagnostics.join("; "), /Kenar bandı grubu 1 sembol anahtarı içeremez/);

  const extendedGroups = [valid];
  extendedGroups.extra = "x";
  const extendedGroupsResult = serializeProjectEdgeBandingConsumptionFile(extendedGroups);
  assert.equal(extendedGroupsResult.status, "blocked");
  assert.match(extendedGroupsResult.diagnostics.join("; "), /Kenar bandı grupları yoğun ve ek özelliksiz olmalıdır/);

  class GroupList extends Array {}
  const subclassGroupsResult = serializeProjectEdgeBandingConsumptionFile(new GroupList(valid));
  assert.equal(subclassGroupsResult.status, "blocked");
  assert.match(subclassGroupsResult.diagnostics.join("; "), /Kenar bandı grupları yalnızca standart dizi olmalıdır/);

  const extendedPartIds = [...valid.partIds];
  extendedPartIds.extra = "x";
  const extendedPartIdsResult = serializeProjectEdgeBandingConsumptionFile([{ ...valid, partIds: extendedPartIds }]);
  assert.equal(extendedPartIdsResult.status, "blocked");
  assert.match(extendedPartIdsResult.diagnostics.join("; "), /Part kimlikleri yoğun ve ek özelliksiz olmalıdır/);

  const extendedFurnitureIds = [...valid.furnitureIds];
  extendedFurnitureIds.extra = "x";
  const extendedFurnitureIdsResult = serializeProjectEdgeBandingConsumptionFile([{ ...valid, furnitureIds: extendedFurnitureIds }]);
  assert.equal(extendedFurnitureIdsResult.status, "blocked");
  assert.match(extendedFurnitureIdsResult.diagnostics.join("; "), /mobilya kimlikleri yoğun ve ek özelliksiz olmalıdır/);

  // Dense valid input is unchanged and still round-trips with mm quantities/provenance.
  assert.equal(JSON.stringify(valid), before);
  const serialized = serializeProjectEdgeBandingConsumptionFile([valid]);
  assert.equal(serialized.status, "ready");
  const parsed = parseProjectEdgeBandingConsumptionFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.groups, [valid]);
  assert.equal(parsed.groups[0].totalLengthMm, 1100);
  assert.equal(parsed.groups[0].totalQuantity, 1100);
});

test("DOM-433 edge-banding consumption file record/list classifications never leak opaque reflection failures", () => {
  const secret = "dom433-opaque-secret";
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
  const valid = {
    edgeBandingId: "pvc-top", unit: "mm", edge: "top", partLineCount: 2, totalQuantity: 1100,
    totalLengthMm: 1100, edgeCount: 3, partIds: ["part-a", "part-b"], furnitureIds: ["cab-a", "cab-b"]
  };
  const assertBlocked = (result, diagnostics) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
    assert.deepEqual(result.diagnostics, diagnostics);
    const serialized = JSON.stringify(result.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };

  // Opaque top-level list classifications surface their label diagnostic (DOM-426..432 pattern).
  for (const input of [revoked([valid]), throwing([valid])]) {
    assert.doesNotThrow(() => assertBlocked(serializeProjectEdgeBandingConsumptionFile(input), ["Kenar bandı grupları güvenli biçimde incelenemedi."]));
  }

  // Opaque group-record classifications surface their label diagnostic.
  for (const input of [revoked(valid), throwing(valid)]) {
    assertBlocked(serializeProjectEdgeBandingConsumptionFile([input]), ["Kenar bandı grubu 1 güvenli biçimde incelenemedi."]);
  }

  // Opaque inner ID-list classifications surface their field label diagnostics.
  for (const input of [revoked(valid.partIds), throwing(valid.partIds)]) {
    assertBlocked(serializeProjectEdgeBandingConsumptionFile([{ ...valid, partIds: input }]),
      ["Kenar bandı grubu 1 Part kimlikleri güvenli biçimde incelenemedi."]);
  }
  for (const input of [revoked(valid.furnitureIds), throwing(valid.furnitureIds)]) {
    assertBlocked(serializeProjectEdgeBandingConsumptionFile([{ ...valid, furnitureIds: input }]),
      ["Kenar bandı grubu 1 mobilya kimlikleri güvenli biçimde incelenemedi."]);
  }

  // Dense non-list inputs keep their specific diagnostics.
  assertBlocked(serializeProjectEdgeBandingConsumptionFile("x"), ["Kenar bandı grupları bir liste olmalıdır."]);
  assertBlocked(serializeProjectEdgeBandingConsumptionFile([{ ...valid, partIds: "x" }]),
    ["Kenar bandı grubu 1 Part kimlikleri bir liste olmalıdır."]);

  // Dense valid input still round-trips with mm totals and Part/furniture provenance, source unmutated.
  const before = JSON.stringify(valid);
  const serialized = serializeProjectEdgeBandingConsumptionFile([valid]);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.equal(JSON.stringify(valid), before);
  const parsed = parseProjectEdgeBandingConsumptionFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.deepEqual(parsed.groups, [valid]);
  assert.equal(parsed.groups[0].totalLengthMm, 1100);
  assert.equal(parsed.groups[0].totalQuantity, 1100);
});
