import assert from "node:assert/strict";
import test from "node:test";
import {
  parseProjectSheetCutPlanJson,
  serializeProjectSheetCutPlanJson
} from "./projectSheetCutPlanFile.ts";
import { createSheetCutPlan } from "./sheetCutPlan.ts";
import { calculateSheetNestingLayout } from "./sheetNestingLayout.ts";
import { validateSheetNestingInput } from "./sheetNestingInput.ts";

function makeCutPlan(options = {}) {
  const materialId = options.materialId ?? "mdf-18";
  const thicknessMm = options.thicknessMm ?? 18;
  const id = options.id ?? "part-1";
  const batchReport = validateSheetNestingInput({
    schemaVersion: 1,
    sheet: {
      materialId,
      widthMm: options.sheetWidthMm ?? 1000,
      lengthMm: options.sheetLengthMm ?? 1000,
      thicknessMm,
      grainDirection: "none"
    },
    kerfMm: options.kerfMm ?? 3,
    parts: [{
      id,
      materialId,
      widthMm: options.partWidthMm ?? 200,
      lengthMm: options.partLengthMm ?? 300,
      thicknessMm,
      quantity: options.quantity ?? 1,
      grainDirection: "none",
      geometry: "rectangular"
    }]
  });
  assert.equal(batchReport.status, "ready");
  assert.ok(batchReport.result);
  const layout = calculateSheetNestingLayout({
    ...batchReport.result,
    ...(options.edgeTrimMm === undefined ? {} : { edgeTrimMm: options.edgeTrimMm })
  });
  const report = createSheetCutPlan({ schemaVersion: 1, batch: batchReport.result, layout });
  assert.equal(report.status, "ready");
  assert.ok(report.result);
  return report.result;
}

function group(cutPlan, overrides = {}) {
  const materialId = cutPlan.stockSheet.materialId;
  const thicknessMm = cutPlan.stockSheet.thicknessMm;
  return {
    groupId: JSON.stringify([materialId, Math.round(thicknessMm * 10)]),
    materialId,
    thicknessMm,
    sourcePartIds: cutPlan.sourceParts.map((part) => part.id),
    cutPlan,
    ...overrides
  };
}

function report(result, overrides = {}) {
  return { schemaVersion: 1, status: "ready", result, diagnostics: [], ...overrides };
}

function assertBlocked(value, pattern) {
  const result = serializeProjectSheetCutPlanJson(value);
  assert.equal(result.status, "blocked");
  assert.equal(result.json, null);
  assert.ok(result.diagnostics.length > 0);
  if (pattern) assert.match(result.diagnostics.join(" "), pattern);
  return result;
}

test("çoklu grup JSON round-trip grup kimliğini, kaynak sırasını, yerel levha indekslerini, trim ve kerf'i korur", () => {
  const mdf = makeCutPlan({
    id: "part-mdf",
    materialId: "mdf-18",
    thicknessMm: 18,
    quantity: 2,
    partWidthMm: 600,
    partLengthMm: 600,
    kerfMm: 3.2,
    edgeTrimMm: { left: 10, right: 10, top: 5, bottom: 5 }
  });
  const plywood = makeCutPlan({
    id: "part-plywood",
    materialId: "plywood-8",
    thicknessMm: 8,
    quantity: 1,
    partWidthMm: 100,
    partLengthMm: 200,
    kerfMm: 2.4
  });
  const result = {
    schemaVersion: 1,
    sourcePartIds: ["part-mdf", "part-plywood"],
    groups: [group(mdf), group(plywood)]
  };

  const serialized = serializeProjectSheetCutPlanJson(report(result));
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);
  const parsed = parseProjectSheetCutPlanJson(serialized.json);

  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.result, result);
  assert.deepEqual(parsed.result?.groups.map((item) => item.groupId), [
    JSON.stringify(["mdf-18", 180]),
    JSON.stringify(["plywood-8", 80])
  ]);
  assert.deepEqual(parsed.result?.groups.map((item) => item.sourcePartIds), [
    ["part-mdf"],
    ["part-plywood"]
  ]);
  assert.deepEqual(parsed.result?.groups[0]?.cutPlan.sheets.map((sheet) => sheet.index), [1, 2]);
  assert.deepEqual(parsed.result?.groups[1]?.cutPlan.sheets.map((sheet) => sheet.index), [1]);
  assert.deepEqual(parsed.result?.groups[0]?.cutPlan.edgeTrimMm, {
    left: 10, right: 10, top: 5, bottom: 5
  });
  assert.equal(parsed.result?.groups[0]?.cutPlan.kerfMm, 3.2);
  assert.equal(parsed.result?.groups[1]?.cutPlan.kerfMm, 2.4);
});

test("boş proje yalnızca boş Part ve grup listeleriyle empty olarak round-trip olur", () => {
  const serialized = serializeProjectSheetCutPlanJson(report({
    schemaVersion: 1,
    sourcePartIds: [],
    groups: []
  }, { status: "empty" }));

  assert.equal(serialized.status, "empty");
  assert.ok(serialized.json);
  const parsed = parseProjectSheetCutPlanJson(serialized.json);
  assert.equal(parsed.status, "empty");
  assert.deepEqual(parsed.result, { schemaVersion: 1, sourcePartIds: [], groups: [] });
});

test("JSON parser bozuk metin, farklı format/sürüm ve bilinmeyen zarf alanlarını reddeder", () => {
  assert.equal(parseProjectSheetCutPlanJson("{").status, "blocked");
  assert.equal(parseProjectSheetCutPlanJson(JSON.stringify({
    format: "MobilyaCADSheetCutPlan",
    formatVersion: 1,
    result: { schemaVersion: 1, sourcePartIds: [], groups: [] }
  })).status, "blocked");
  assert.equal(parseProjectSheetCutPlanJson(JSON.stringify({
    format: "MobilyaCADProjectSheetCutPlan",
    formatVersion: 2,
    result: { schemaVersion: 1, sourcePartIds: [], groups: [] }
  })).status, "blocked");
  assert.equal(parseProjectSheetCutPlanJson(JSON.stringify({
    format: "MobilyaCADProjectSheetCutPlan",
    formatVersion: 1,
    result: { schemaVersion: 1, sourcePartIds: [], groups: [] },
    extra: true
  })).status, "blocked");
});

test("DOM-301 proje kesim planı JSON parser'ı literal ve escaped duplicate anahtarları reddeder", () => {
  const serialized = serializeProjectSheetCutPlanJson(report({
    schemaVersion: 1,
    sourcePartIds: [],
    groups: []
  }, { status: "empty" }));
  assert.equal(serialized.status, "empty");
  assert.ok(serialized.json);

  const validJson = serialized.json;
  const duplicateRoot = validJson.replace(
    '"formatVersion":1',
    '"formatVersion":1,"formatVersion":1'
  );
  const escapedDuplicateRoot = validJson.replace(
    '"formatVersion":1',
    '"formatVersion":1,"format\\u0056ersion":1'
  );
  const duplicateNested = validJson.replace(
    '"schemaVersion":1,"sourcePartIds"',
    '"schemaVersion":1,"schemaVersion":1,"sourcePartIds"'
  );

  for (const candidate of [duplicateRoot, escapedDuplicateRoot, duplicateNested]) {
    assert.notEqual(candidate, validJson);
    const parsed = parseProjectSheetCutPlanJson(candidate);
    assert.equal(parsed.status, "blocked");
    assert.equal(parsed.result, null);
    assert.match(parsed.diagnostics.join(" "), /yinelenen nesne anahtarı/i);
  }
});

test("eksik/çift grup, yinelenen Part ID ve kaynak kapsamı dışı kimlik kısmi JSON üretmeden blocked olur", () => {
  const first = makeCutPlan({ id: "part-a", materialId: "mdf-18" });
  const second = makeCutPlan({ id: "part-b", materialId: "plywood-18" });
  const valid = {
    schemaVersion: 1,
    sourcePartIds: ["part-a", "part-b"],
    groups: [group(first), group(second)]
  };

  assertBlocked(report({ ...valid, groups: [group(first)] }), /karşılığı bulunmayan seçili Part ID/);
  assertBlocked(report({ ...valid, sourcePartIds: ["part-a", "part-a"] }), /yinelenen kimlik/);
  assertBlocked(report({
    ...valid,
    groups: [group(first), group(second, { sourcePartIds: ["part-a"] })]
  }), /birden fazla malzeme\/kalınlık grubunda/);
  assertBlocked(report({
    schemaVersion: 1,
    sourcePartIds: ["part-a"],
    groups: [group(first, { sourcePartIds: ["missing-part"] })]
  }), /seçili proje listesinde bulunmayan Part ID/);
});

test("DOM-336 proje kesim planı kaynak listelerindeki sparse ve accessor öğeleri atomik reddeder", () => {
  const plan = makeCutPlan({ id: "part-a" });
  const valid = { schemaVersion: 1, sourcePartIds: ["part-a"], groups: [group(plan)] };

  const sparseProjectIds = [];
  sparseProjectIds.length = 1;
  assertBlocked(report({ ...valid, sourcePartIds: sparseProjectIds }), /boş veya erişimci/);

  const sparseGroupIds = [];
  sparseGroupIds.length = 1;
  assertBlocked(report({
    ...valid,
    groups: [group(plan, { sourcePartIds: sparseGroupIds })]
  }), /boş veya erişimci/);

  const accessorIds = [];
  Object.defineProperty(accessorIds, "0", {
    enumerable: true,
    get() { throw new Error("ID getter must not execute"); }
  });
  accessorIds.length = 1;
  assertBlocked(report({ ...valid, sourcePartIds: accessorIds }), /boş veya erişimci/);
});

test("normalize malzeme/kalınlık grup kimliği zorunludur ve aynı grup iki kez verilemez", () => {
  const first = makeCutPlan({ id: "part-a", materialId: "mdf-18", thicknessMm: 18 });
  const second = makeCutPlan({ id: "part-b", materialId: "mdf-18", thicknessMm: 18 });

  assertBlocked(report({
    schemaVersion: 1,
    sourcePartIds: ["part-a", "part-b"],
    groups: [group(first), group(second)]
  }), /grubu birden fazla kez/);
  assertBlocked(report({
    schemaVersion: 1,
    sourcePartIds: ["part-a"],
    groups: [group(first, { groupId: "wrong-group-key" })]
  }), /grup kimliği malzeme\/kalınlık anahtarıyla eşleşmiyor/);
});

test("nested plan geometri/şema bozulması veya kaynak Part eşleşmezliği reddedilir", () => {
  const plan = makeCutPlan({ id: "part-a", materialId: "mdf-18" });
  const invalidGeometry = structuredClone(plan);
  invalidGeometry.sheets[0].placements[0].xMm = -1;
  assertBlocked(report({
    schemaVersion: 1,
    sourcePartIds: ["part-a"],
    groups: [group(invalidGeometry)]
  }), /Placement|sınır|pozitif/);

  const unknownField = structuredClone(plan);
  unknownField.untrusted = true;
  assertBlocked(report({
    schemaVersion: 1,
    sourcePartIds: ["part-a"],
    groups: [group(unknownField)]
  }), /desteklenmeyen alan/);

  assertBlocked(report({
    schemaVersion: 1,
    sourcePartIds: ["part-a", "different-part"],
    groups: [group(plan, { sourcePartIds: ["different-part"] })]
  }), /kaynak Part ID listesi/);
});

test("parser nested plan içindeki değiştirilmiş placement ve grup kimliğini yeniden doğrular", () => {
  const plan = makeCutPlan({ id: "part-a", materialId: "mdf-18" });
  const serialized = serializeProjectSheetCutPlanJson(report({
    schemaVersion: 1,
    sourcePartIds: ["part-a"],
    groups: [group(plan)]
  }));
  assert.ok(serialized.json);

  const tampered = JSON.parse(serialized.json);
  tampered.result.groups[0].cutPlan.sheets[0].placements[0].xMm = -1;
  assert.equal(parseProjectSheetCutPlanJson(JSON.stringify(tampered)).status, "blocked");

  const wrongGroup = JSON.parse(serialized.json);
  wrongGroup.result.groups[0].groupId = "not-the-material-thickness-key";
  assert.equal(parseProjectSheetCutPlanJson(JSON.stringify(wrongGroup)).status, "blocked");
});

test("JSON v2 tam proje Part snapshot'ını round-trip korur ve eksik snapshot'ı reddeder", () => {
  const first = makeCutPlan({ id: "part-mdf", materialId: "mdf-18" });
  const second = makeCutPlan({ id: "part-plywood", materialId: "plywood-8" });
  const projectPartSnapshot = {
    schemaVersion: 1,
    parts: [
      { id: "part-mdf", snapshot: '{"id":"part-mdf","width":200}' },
      { id: "part-plywood", snapshot: '{"id":"part-plywood","width":200}' },
      { id: "excluded-part", snapshot: '{"id":"excluded-part","width":400}' }
    ]
  };
  const serialized = serializeProjectSheetCutPlanJson(report({
    schemaVersion: 1,
    sourcePartIds: ["part-mdf", "part-plywood"],
    groups: [group(first), group(second)],
    projectPartSnapshot
  }));
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);
  const envelope = JSON.parse(serialized.json);
  assert.equal(envelope.formatVersion, 2);
  const parsed = parseProjectSheetCutPlanJson(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.result?.projectPartSnapshot, projectPartSnapshot);
  const missingSnapshot = structuredClone(envelope);
  delete missingSnapshot.result.projectPartSnapshot;
  assert.equal(parseProjectSheetCutPlanJson(JSON.stringify(missingSnapshot)).status, "blocked");
  const legacyWithV2Field = structuredClone(envelope);
  legacyWithV2Field.formatVersion = 1;
  assert.equal(parseProjectSheetCutPlanJson(JSON.stringify(legacyWithV2Field)).status, "blocked");
});

test("JSON v3 kullanıcı girdili levha kaynağı kimliği ve revizyonunu round-trip korur; v1/v2 biçimlerini ayırır", () => {
  const plan = makeCutPlan({ id: "part-mdf", materialId: "mdf-18" });
  const stockSheetSource = {
    sourceId: "stock-catalog:mdf-18:1200x1000",
    revision: "atelier-2026-11-18-r2"
  };
  const value = {
    schemaVersion: 1,
    sourcePartIds: ["part-mdf"],
    groups: [group(plan, { stockSheetSource })],
    projectPartSnapshot: {
      schemaVersion: 1,
      parts: [{ id: "part-mdf", snapshot: '{"id":"part-mdf","materialId":"mdf-18"}' }]
    }
  };
  const serialized = serializeProjectSheetCutPlanJson(report(value));
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);
  const envelope = JSON.parse(serialized.json);
  assert.equal(envelope.formatVersion, 3);
  const parsed = parseProjectSheetCutPlanJson(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.result, value);
  assert.deepEqual(parsed.result?.groups[0]?.stockSheetSource, stockSheetSource);

  const versionTwoWithProvenance = structuredClone(envelope);
  versionTwoWithProvenance.formatVersion = 2;
  assert.equal(parseProjectSheetCutPlanJson(JSON.stringify(versionTwoWithProvenance)).status, "blocked");
  const versionThreeWithoutProvenance = structuredClone(envelope);
  delete versionThreeWithoutProvenance.result.groups[0].stockSheetSource;
  assert.equal(parseProjectSheetCutPlanJson(JSON.stringify(versionThreeWithoutProvenance)).status, "blocked");

  const missingSnapshot = structuredClone(value);
  delete missingSnapshot.projectPartSnapshot;
  assertBlocked(report(missingSnapshot), /tam proje Part snapshot/);
  const invalidSource = structuredClone(value);
  invalidSource.groups[0].stockSheetSource.sourceId = " ";
  assertBlocked(report(invalidSource), /levha kaynağı kimliği/);
  const unknownSourceField = structuredClone(value);
  unknownSourceField.groups[0].stockSheetSource.supplierName = "tahmin edilmemeli";
  assertBlocked(report(unknownSourceField), /desteklenmeyen alan/);
});

test("blocked rapor JSON üretmez ve serializer bilinmeyen rapor alanlarını reddeder", () => {
  const blockedReport = {
    schemaVersion: 1,
    status: "blocked",
    result: null,
    diagnostics: ["Operatör girdisi eksik."]
  };
  const serialized = serializeProjectSheetCutPlanJson(blockedReport);
  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.json, null);
  assert.match(serialized.diagnostics.join(" "), /Operatör girdisi eksik/);

  assertBlocked(report({
    schemaVersion: 1,
    sourcePartIds: [],
    groups: []
  }, { extra: true }), /desteklenmeyen alan/);
});


test("DOM-209 oversized panelGeometry snapshot blocks cut-plan JSON atomically", () => {
  const cutPlan = makeCutPlan({ id: "part-oversized" });
  const oversizedPartSnapshot = JSON.stringify({
    id: "part-oversized",
    panelGeometry: { schemaVersion: 1, metadata: "x".repeat(8 * 1024 * 1024) }
  });
  const serialized = serializeProjectSheetCutPlanJson(report({
    schemaVersion: 1,
    sourcePartIds: ["part-oversized"],
    groups: [group(cutPlan)],
    projectPartSnapshot: {
      schemaVersion: 1,
      parts: [{ id: "part-oversized", snapshot: oversizedPartSnapshot }]
    }
  }));
  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.json, null);
  assert.match(serialized.diagnostics.join(" "), /8 MiB UTF-8/);
});


test("DOM-235 parser uses stable fallback for native JSON errors and preserves registered validation diagnostics", () => {
  const malformed = parseProjectSheetCutPlanJson("{");
  assert.equal(malformed.status, "blocked");
  assert.equal(malformed.result, null);
  assert.deepEqual(malformed.diagnostics, [
    "Proje kesim planı JSON içeriği güvenli biçimde doğrulanamadı."
  ]);

  const invalidFormat = parseProjectSheetCutPlanJson(JSON.stringify({
    format: "UnknownProjectCutPlan",
    formatVersion: 1,
    result: { schemaVersion: 1, sourcePartIds: [], groups: [] }
  }));
  assert.equal(invalidFormat.status, "blocked");
  assert.deepEqual(invalidFormat.diagnostics, [
    "Desteklenmeyen proje kesim planı JSON formatı veya sürümü."
  ]);
});

test("DOM-235 serializer never inspects opaque thrown Proxy values", () => {
  const trapCalls = { getPrototypeOf: 0, get: 0, ownKeys: 0, getOwnPropertyDescriptor: 0 };
  const opaqueThrown = new Proxy({}, {
    getPrototypeOf() { trapCalls.getPrototypeOf += 1; return Object.prototype; },
    get() { trapCalls.get += 1; return undefined; },
    ownKeys() { trapCalls.ownKeys += 1; return []; },
    getOwnPropertyDescriptor() { trapCalls.getOwnPropertyDescriptor += 1; return undefined; }
  });
  const reportProxy = new Proxy({
    schemaVersion: 1,
    status: "ready",
    result: { schemaVersion: 1, sourcePartIds: [], groups: [] },
    diagnostics: []
  }, {
    ownKeys() { throw opaqueThrown; }
  });

  const serialized = serializeProjectSheetCutPlanJson(reportProxy);

  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.json, null);
  assert.deepEqual(serialized.diagnostics, [
    "Proje kesim planı raporu güvenli biçimde incelenemedi."
  ]);
  assert.deepEqual(trapCalls, {
    getPrototypeOf: 0,
    get: 0,
    ownKeys: 0,
    getOwnPropertyDescriptor: 0
  });
});

test("DOM-333 seçili kaynak Part sayısından fazla grup import ve export sırasında erken reddedilir", () => {
  const cutPlan = makeCutPlan({ id: "part-only" });
  const validGroup = group(cutPlan);
  const invalidResult = {
    schemaVersion: 1,
    sourcePartIds: ["part-only"],
    groups: [validGroup, { ...validGroup, groupId: JSON.stringify(["second-material", 180]) }]
  };
  const serialized = serializeProjectSheetCutPlanJson(report(invalidResult));
  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.json, null);
  assert.match(serialized.diagnostics.join(" "), /grup sayısı seçili kaynak Part sayısını aşamaz/);
  const parsed = parseProjectSheetCutPlanJson(JSON.stringify({
    format: "MobilyaCADProjectSheetCutPlan", formatVersion: 1, result: invalidResult
  }));
  assert.equal(parsed.status, "blocked");
  assert.equal(parsed.result, null);
  assert.match(parsed.diagnostics.join(" "), /grup sayısı seçili kaynak Part sayısını aşamaz/);
});


test("DOM-333 proje kesim planı 100.000 seçili kaynak Part sınırını import ve export için uygular", () => {
  const sourcePartIds = Array.from({ length: 100_001 }, (_, index) => "part-" + index);
  const invalidResult = { schemaVersion: 1, sourcePartIds, groups: [] };
  const serialized = serializeProjectSheetCutPlanJson(report(invalidResult));
  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.json, null);
  assert.match(serialized.diagnostics.join(" "), /kaynak Part sayısı 100\.000 sınırını aşamaz/);

  const parsed = parseProjectSheetCutPlanJson(JSON.stringify({
    format: "MobilyaCADProjectSheetCutPlan",
    formatVersion: 1,
    result: invalidResult
  }));
  assert.equal(parsed.status, "blocked");
  assert.equal(parsed.result, null);
  assert.match(parsed.diagnostics.join(" "), /kaynak Part sayısı 100\.000 sınırını aşamaz/);
});


test("DOM-334 çoklu grup toplam fiziksel placement sayısı 100.000 sınırını import ve export için uygular", () => {
  const first = makeCutPlan({
    id: "part-first",
    materialId: "mdf-18",
    quantity: 25_001,
    partWidthMm: 1,
    partLengthMm: 1,
    sheetWidthMm: 1_000_000,
    sheetLengthMm: 1_000_000
  });
  const second = makeCutPlan({
    id: "part-second",
    materialId: "plywood-8",
    thicknessMm: 8,
    quantity: 25_000,
    partWidthMm: 1,
    partLengthMm: 1,
    sheetWidthMm: 1_000_000,
    sheetLengthMm: 1_000_000
  });
  const invalidResult = {
    schemaVersion: 1,
    sourcePartIds: ["part-first", "part-second"],
    groups: [group(first), group(second)]
  };
  const serialized = serializeProjectSheetCutPlanJson(report(invalidResult));
  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.json, null);
  assert.match(serialized.diagnostics.join(" "), /toplam fiziksel yerleşim sayısı 100\.000 sınırını aşamaz/);

  const parsed = parseProjectSheetCutPlanJson(JSON.stringify({
    format: "MobilyaCADProjectSheetCutPlan",
    formatVersion: 1,
    result: invalidResult
  }));
  assert.equal(parsed.status, "blocked");
  assert.equal(parsed.result, null);
  assert.match(parsed.diagnostics.join(" "), /toplam fiziksel yerleşim sayısı 100\.000 sınırını aşamaz/);
});

test("DOM-379 sparse/accessor proje kesim planı zarfı, grup ve iç plan alanları getter çalıştırmadan atomik bloklanır", () => {
  const validReport = () => {
    const cutPlan = makeCutPlan({ id: "part-dom379" });
    return report({
      schemaVersion: 1,
      sourcePartIds: ["part-dom379"],
      groups: [group(cutPlan)],
      projectPartSnapshot: {
        schemaVersion: 1,
        parts: [{ id: "part-dom379", snapshot: '{"id":"part-dom379","materialId":"mdf-18"}' }]
      }
    });
  };
  const defineGetter = (target, key, bump) => {
    const value = target[key];
    Object.defineProperty(target, key, {
      enumerable: true,
      get() { bump(); return value; }
    });
  };

  const accessorCases = [
    ["report status", (value, bump) => defineGetter(value, "status", bump)],
    ["result sourcePartIds", (value, bump) => defineGetter(value.result, "sourcePartIds", bump)],
    ["group groupId", (value, bump) => defineGetter(value.result.groups[0], "groupId", bump)],
    ["group cutPlan", (value, bump) => defineGetter(value.result.groups[0], "cutPlan", bump)],
    ["nested cutPlan stockSheet widthMm", (value, bump) => defineGetter(value.result.groups[0].cutPlan.stockSheet, "widthMm", bump)],
    ["diagnostics element", (value, bump) => {
      const diagnostics = ["x"];
      Object.defineProperty(diagnostics, "0", { enumerable: true, get() { bump(); return "x"; } });
      value.diagnostics = diagnostics;
    }]
  ];
  for (const [name, mutate] of accessorCases) {
    let getterRuns = 0;
    const value = validReport();
    mutate(value, () => { getterRuns += 1; });
    const serialized = serializeProjectSheetCutPlanJson(value);
    assert.equal(serialized.status, "blocked", name);
    assert.equal(serialized.json, null, name);
    assert.equal(getterRuns, 0, name);
  }

  const blockedCases = [
    ["extended groups array", (value) => { value.result.groups.extra = "hacked"; }],
    ["subclass groups array", (value) => {
      class Sub extends Array {}
      value.result.groups = Sub.from(value.result.groups);
    }],
    ["class-instance group", (value) => {
      class GroupRecord {}
      const instance = new GroupRecord();
      Object.assign(instance, value.result.groups[0]);
      value.result.groups = [instance];
    }],
    ["sparse group sourcePartIds", (value) => {
      const ids = [];
      ids.length = 2;
      ids[1] = "part-dom379";
      value.result.groups[0].sourcePartIds = ids;
    }],
    ["non-enumerable groupId", (value) => {
      const record = value.result.groups[0];
      const groupId = record.groupId;
      delete record.groupId;
      Object.defineProperty(record, "groupId", { enumerable: false, value: groupId });
    }],
    ["cyclic cutPlan", (value) => {
      value.result.groups[0].cutPlan.self = value.result.groups[0].cutPlan;
    }]
  ];
  for (const [name, mutate] of blockedCases) {
    const value = validReport();
    mutate(value);
    const serialized = serializeProjectSheetCutPlanJson(value);
    assert.equal(serialized.status, "blocked", name);
    assert.equal(serialized.json, null, name);
  }

  const proxyReport = validReport();
  proxyReport.result.groups = [new Proxy(proxyReport.result.groups[0], {
    getOwnPropertyDescriptor() { throw new Error("SECRET-PROXY-MSG"); },
    ownKeys() { throw new Error("SECRET-PROXY-MSG"); },
    get() { throw new Error("SECRET-PROXY-MSG"); }
  })];
  const proxySerialized = serializeProjectSheetCutPlanJson(proxyReport);
  assert.equal(proxySerialized.status, "blocked");
  assert.equal(proxySerialized.json, null);
  assert.ok(!proxySerialized.diagnostics.join(" ").includes("SECRET-PROXY-MSG"));

  const ready = serializeProjectSheetCutPlanJson(validReport());
  assert.equal(ready.status, "ready");
  assert.ok(ready.json);
  const parsed = parseProjectSheetCutPlanJson(ready.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.result.sourcePartIds, ["part-dom379"]);
  assert.equal(parsed.result.groups[0].cutPlan.stockSheet.widthMm, 1000);
  assert.equal(parsed.result.groups[0].cutPlan.stockSheet.thicknessMm, 18);
});
