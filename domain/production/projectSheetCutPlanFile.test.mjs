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

  // DOM-370: hostile envelopes now stop at the descriptor-safe copy boundary and
  // surface its registered label diagnostic; the opaque thrown value is still
  // never reflected (trapCalls assertion below remains zero).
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

test("DOM-370 sparse ve accessor proje kesim planı zarfı/kayıt alanlarını getter çalıştırmadan atomik reddeder", () => {
  const counter = { runs: 0 };
  const accessorField = (base, field) => {
    const value = base[field];
    Object.defineProperty(base, field, {
      enumerable: true,
      configurable: true,
      get() {
        counter.runs += 1;
        return value;
      }
    });
    return base;
  };
  const fresh = () => {
    const plan = makeCutPlan({ id: "part-a" });
    return { schemaVersion: 1, sourcePartIds: ["part-a"], groups: [group(plan)] };
  };

  // Dense valid input still exports and round-trips unchanged.
  assert.equal(serializeProjectSheetCutPlanJson(report(fresh())).status, "ready");

  const accessorCases = [
    (value) => accessorField(value, "status"),
    (value) => accessorField(value.result, "schemaVersion"),
    (value) => accessorField(value.result.groups[0], "materialId"),
    (value) => accessorField(value.result.groups[0], "cutPlan"),
    (value) => accessorField(value.result.groups[0].cutPlan.stockSheet, "widthMm"),
    (value) => accessorField(value.result.groups[0].cutPlan.sourceParts[0], "quantity"),
    (value) => accessorField(value.result.groups[0].cutPlan.sheets[0].placements[0], "xMm"),
    (value) => accessorField(value.result.groups[0].cutPlan.sheets[0], "pieceCount")
  ];
  for (const tamper of accessorCases) {
    counter.runs = 0;
    const value = report(fresh());
    tamper(value);
    const serialized = serializeProjectSheetCutPlanJson(value);
    assert.equal(serialized.status, "blocked");
    assert.equal(serialized.json, null);
    assert.equal(counter.runs, 0);
  }

  // Snapshot entry fields.
  {
    counter.runs = 0;
    const value = report(fresh());
    value.result.projectPartSnapshot = {
      schemaVersion: 1,
      parts: [{ id: "part-a", snapshot: JSON.stringify({ id: "part-a", widthMm: 200 }) }]
    };
    assert.equal(serializeProjectSheetCutPlanJson(structuredClone(value)).status, "ready");
    accessorField(value.result.projectPartSnapshot.parts[0], "snapshot");
    const serialized = serializeProjectSheetCutPlanJson(value);
    assert.equal(serialized.status, "blocked");
    assert.equal(serialized.json, null);
    assert.equal(counter.runs, 0);
  }

  // Stock-sheet source fields (v3 provenance).
  {
    counter.runs = 0;
    const value = report(fresh());
    value.result.projectPartSnapshot = {
      schemaVersion: 1,
      parts: [{ id: "part-a", snapshot: JSON.stringify({ id: "part-a" }) }]
    };
    value.result.groups[0].stockSheetSource = { sourceId: "stock-1", revision: "r1" };
    assert.equal(serializeProjectSheetCutPlanJson(structuredClone(value)).status, "ready");
    accessorField(value.result.groups[0].stockSheetSource, "sourceId");
    const serialized = serializeProjectSheetCutPlanJson(value);
    assert.equal(serialized.status, "blocked");
    assert.equal(serialized.json, null);
    assert.equal(counter.runs, 0);
  }

  // Extended source ID list and subclass array.
  {
    const value = report(fresh());
    value.result.sourcePartIds.extra = "not-allowed";
    assertBlocked(value, /boş veya erişimci/);
  }
  {
    class IdList extends Array {}
    const value = report(fresh());
    const ids = new IdList();
    ids.push("part-a");
    value.result.sourcePartIds = ids;
    assertBlocked(value, /standart yoğun dizi/);
  }

  // Class-instance result/group records and a symbol-keyed group.
  {
    class ResultRecord {}
    const tampered = new ResultRecord();
    Object.assign(tampered, fresh());
    assertBlocked(report(tampered), /düz JSON nesnesi/);
  }
  {
    const value = report(fresh());
    class GroupRecord {}
    const tamperedGroup = new GroupRecord();
    Object.assign(tamperedGroup, value.result.groups[0]);
    value.result.groups[0] = tamperedGroup;
    assertBlocked(value, /düz JSON nesnesi/);
  }
  {
    const value = report(fresh());
    value.result.groups[0][Symbol("hidden")] = "x";
    assertBlocked(value, /yalnızca metin anahtarı/);
  }
  {
    const value = report(fresh());
    const groupRecord = value.result.groups[0];
    const groupId = groupRecord.groupId;
    Object.defineProperty(groupRecord, "groupId", { value: groupId, enumerable: false, configurable: true });
    assertBlocked(value, /own enumerable data property/);
  }

  // Sparse/accessor diagnostics on a blocked report never execute getters.
  {
    const diagnostics = new Array(2);
    diagnostics[1] = "Operatör girdisi eksik.";
    const serialized = serializeProjectSheetCutPlanJson({
      schemaVersion: 1, status: "blocked", result: null, diagnostics
    });
    assert.equal(serialized.status, "blocked");
    assert.equal(serialized.json, null);
    assert.match(serialized.diagnostics.join(" "), /boş veya erişimci/);
  }
  {
    counter.runs = 0;
    const diagnostics = [];
    diagnostics.length = 1;
    Object.defineProperty(diagnostics, "0", {
      enumerable: true,
      get() {
        counter.runs += 1;
        return "Operatör girdisi eksik.";
      }
    });
    const serialized = serializeProjectSheetCutPlanJson({
      schemaVersion: 1, status: "blocked", result: null, diagnostics
    });
    assert.equal(serialized.status, "blocked");
    assert.equal(serialized.json, null);
    assert.equal(counter.runs, 0);
  }

  // Throwing Proxy envelope: opaque message never leaks into diagnostics.
  {
    const secret = "DOM-370 opaque secret must not leak";
    const proxy = new Proxy({}, {
      ownKeys() { throw new Error(secret); },
      getOwnPropertyDescriptor() { throw new Error(secret); }
    });
    const serialized = serializeProjectSheetCutPlanJson(proxy);
    assert.equal(serialized.status, "blocked");
    assert.equal(serialized.json, null);
    assert.ok(!serialized.diagnostics.join(" ").includes(secret));
  }

  // Source input is not mutated by a blocked accessor attempt.
  {
    counter.runs = 0;
    const value = report(fresh());
    const groupsReference = value.result.groups;
    accessorField(value.result.groups[0], "thicknessMm");
    assert.equal(serializeProjectSheetCutPlanJson(value).status, "blocked");
    assert.equal(value.result.groups, groupsReference);
    assert.equal(counter.runs, 0);
  }
});
