import assert from "node:assert/strict";
import test from "node:test";
import { createProjectSheetNestingBatches } from "./projectSheetNestingBatches.ts";
import { createProjectSheetCutPlan } from "./projectSheetCutPlan.ts";
import { parseProjectSheetCutPlanJson } from "./projectSheetCutPlanFile.ts";
import { calculateSheetNestingLayout } from "./sheetNestingLayout.ts";
import { validateProjectPartSnapshot } from "./projectPartSnapshot.ts";

function part(id, materialId, thickness, quantity, grainDirection, overrides = {}) {
  return {
    id,
    furnitureId: "furniture-1",
    name: id,
    width: materialId === "mdf-18" ? 500 : 300,
    length: materialId === "mdf-18" ? 700 : 400,
    thickness,
    quantity,
    material: materialId,
    materialId,
    grainDirection,
    edgeBanding: { top: false, bottom: false, left: false, right: false },
    ...overrides
  };
}

function productionReport(parts) {
  return {
    schemaVersion: 1,
    status: "ready",
    firstError: null,
    result: { schemaVersion: 1, parts }
  };
}

function makeBatchReport(options = {}) {
  const report = productionReport([
    part("mdf-part", "mdf-18", 18, 2, "length"),
    part("plywood-part", "plywood-8", 8, 1, "width"),
    part("excluded-part", "other-12", 12, 1, "length")
  ]);
  const stockSheets = [
    {
      sheet: {
        materialId: "mdf-18",
        widthMm: 1200,
        lengthMm: 1000,
        thicknessMm: 18,
        grainDirection: "length"
      },
      kerfMm: 3
    },
    {
      sheet: {
        materialId: "plywood-8",
        widthMm: 1200,
        lengthMm: 1000,
        thicknessMm: 8,
        grainDirection: "width"
      },
      kerfMm: 2.4
    }
  ];
  return createProjectSheetNestingBatches({
    schemaVersion: 1,
    productionReport: report,
    partIds: ["mdf-part", "plywood-part"],
    stockSheets: options.missingPlywood
      ? stockSheets.slice(0, 1)
      : stockSheets
  });
}

function groupId(group) {
  return JSON.stringify([group.materialId, Math.round(group.thicknessMm * 10)]);
}

function makeLayouts(batchReport, options = {}) {
  const batches = batchReport.result?.batches ?? [];
  return batches.map((group, index) => ({
    groupId: groupId(group),
    layoutReport: calculateSheetNestingLayout({
      ...group.batch,
      ...(options.trimFirst && index === 0
        ? { edgeTrimMm: { left: 10, right: 10, top: 5, bottom: 5 } }
        : {})
    })
  }));
}

function assertBlocked(value, pattern) {
  const result = createProjectSheetCutPlan(value);
  assert.equal(result.status, "blocked");
  assert.equal(result.result, null);
  assert.equal(result.json, null);
  assert.ok(result.diagnostics.length > 0);
  if (pattern) assert.match(result.diagnostics.join(" "), pattern);
  return result;
}

test("çoklu batch ve layout raporu tek proje planında grup sırasını, kaynakları, trim ve JSON round-trip'i korur", () => {
  const batchReport = makeBatchReport();
  assert.equal(batchReport.status, "ready");
  const layouts = makeLayouts(batchReport, { trimFirst: true });
  const result = createProjectSheetCutPlan({
    schemaVersion: 1,
    batchReport,
    layoutReports: layouts.slice().reverse()
  });

  assert.equal(result.status, "ready");
  assert.deepEqual(result.sourcePartIds, ["mdf-part", "plywood-part"]);
  assert.deepEqual(result.excludedPartIds, ["excluded-part"]);
  assert.deepEqual(result.result.projectPartSnapshot?.parts.map((entry) => entry.id), [
    "mdf-part", "plywood-part", "excluded-part"
  ]);
  assert.deepEqual(result.result.groups.map((group) => group.groupId), [
    JSON.stringify(["mdf-18", 180]),
    JSON.stringify(["plywood-8", 80])
  ]);
  assert.deepEqual(result.result.groups.map((group) => group.sourcePartIds), [
    ["mdf-part"],
    ["plywood-part"]
  ]);
  assert.equal(result.result.groups[0].cutPlan.totalPieceCount, 2);
  assert.deepEqual(result.result.groups[0].cutPlan.edgeTrimMm, {
    left: 10, right: 10, top: 5, bottom: 5
  });
  assert.deepEqual(result.result.groups[0].cutPlan.sheets.map((sheet) => sheet.index), [1]);
  assert.deepEqual(result.result.groups[1].cutPlan.sheets.map((sheet) => sheet.index), [1]);

  const parsed = parseProjectSheetCutPlanJson(result.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.result, result.result);
});

test("layout raporu giriş sırası değişse de çıktı grupları batch kaynak sırasını izler", () => {
  const batchReport = makeBatchReport();
  const layouts = makeLayouts(batchReport);
  const forward = createProjectSheetCutPlan({
    schemaVersion: 1,
    batchReport,
    layoutReports: layouts
  });
  const reverse = createProjectSheetCutPlan({
    schemaVersion: 1,
    batchReport,
    layoutReports: layouts.slice().reverse()
  });

  assert.equal(forward.status, "ready");
  assert.equal(reverse.status, "ready");
  assert.deepEqual(
    reverse.result.groups.map((group) => group.groupId),
    forward.result.groups.map((group) => group.groupId)
  );
});

test("bir upstream batch grubu blocked ise layout beklemeden proje sonucu atomik olarak blocked olur", () => {
  const batchReport = makeBatchReport({ missingPlywood: true });
  assert.equal(batchReport.status, "blocked");
  const result = createProjectSheetCutPlan({
    schemaVersion: 1,
    batchReport,
    layoutReports: []
  });

  assert.equal(result.status, "blocked");
  assert.equal(result.result, null);
  assert.equal(result.json, null);
  assert.match(result.diagnostics.join(" "), /plywood-8/);
});

test("eksik, yinelenen veya bilinmeyen grup layout raporu kısmi plan üretmez", () => {
  const batchReport = makeBatchReport();
  const layouts = makeLayouts(batchReport);

  assertBlocked({
    schemaVersion: 1,
    batchReport,
    layoutReports: layouts.slice(0, 1)
  }, /tam bir layout raporu/);

  assertBlocked({
    schemaVersion: 1,
    batchReport,
    layoutReports: [layouts[0], layouts[0]]
  }, /yinelenen layout raporu/);

  assertBlocked({
    schemaVersion: 1,
    batchReport,
    layoutReports: [
      ...layouts.slice(0, 1),
      { ...layouts[1], groupId: "unknown-group" }
    ]
  }, /karşılığı olmayan nesting batch/);
});

test("tek bir blocked layout tüm proje kesim planını blocked ve sonuçsuz yapar", () => {
  const batchReport = makeBatchReport();
  const layouts = makeLayouts(batchReport);
  const blockedLayouts = layouts.map((item, index) => index === 1
    ? {
        groupId: item.groupId,
        layoutReport: {
          schemaVersion: 1,
          status: "blocked",
          result: null,
          diagnostics: ["Kullanıcı levha ölçüsü geçersiz."]
        }
      }
    : item
  );

  assertBlocked({
    schemaVersion: 1,
    batchReport,
    layoutReports: blockedLayouts
  }, /Kullanıcı levha ölçüsü geçersiz/);
});

test("başka malzeme grubuna ait layout raporu groupId doğru görünse bile reddedilir", () => {
  const batchReport = makeBatchReport();
  const layouts = makeLayouts(batchReport);
  const swapped = [
    { groupId: layouts[0].groupId, layoutReport: layouts[1].layoutReport },
    { groupId: layouts[1].groupId, layoutReport: layouts[0].layoutReport }
  ];

  assertBlocked({
    schemaVersion: 1,
    batchReport,
    layoutReports: swapped
  }, /levhası materialId|batch ile eşleşmiyor/);
});

test("batch grup kimliği, kaynak Part kapsamı, sıra ve adet listesi uyuşmazlıkları reddedilir", () => {
  const batchReport = makeBatchReport();
  const duplicatePart = structuredClone(batchReport);
  duplicatePart.result.batches[1].sourcePartIds = ["mdf-part"];
  assertBlocked({
    schemaVersion: 1,
    batchReport: duplicatePart,
    layoutReports: makeLayouts(batchReport)
  }, /nesting batch parça sırasıyla eşleşmiyor|birden fazla nesting batch/);

  const duplicateGroup = structuredClone(batchReport);
  duplicateGroup.result.batches[1].materialId = "mdf-18";
  duplicateGroup.result.batches[1].thicknessMm = 18;
  assertBlocked({
    schemaVersion: 1,
    batchReport: duplicateGroup,
    layoutReports: makeLayouts(batchReport)
  }, /grubu birden fazla/);

  const duplicateSource = structuredClone(batchReport);
  duplicateSource.sourcePartIds = ["mdf-part", "mdf-part"];
  assertBlocked({
    schemaVersion: 1,
    batchReport: duplicateSource,
    layoutReports: makeLayouts(batchReport)
  }, /yinelenen kimlik/);
});

test("ready batch raporunda boş olmayan tanı, unknown field veya seçili/hariç ID çakışması reddedilir", () => {
  const batchReport = makeBatchReport();
  assertBlocked({
    schemaVersion: 1,
    batchReport: { ...batchReport, diagnostics: ["Beklenmeyen tanı."] },
    layoutReports: makeLayouts(batchReport)
  }, /tanı içermemelidir/);

  assertBlocked({
    schemaVersion: 1,
    batchReport: { ...batchReport, extra: true },
    layoutReports: makeLayouts(batchReport)
  }, /desteklenmeyen alan/);

  assertBlocked({
    schemaVersion: 1,
    batchReport: {
      ...batchReport,
      excludedPartIds: ["mdf-part"]
    },
    layoutReports: makeLayouts(batchReport)
  }, /listeleri çakışıyor/);
});

test("DOM-119 ready project cut plan reconciles source quantities and physical placements with canonical snapshot", () => {
  const productionParts = [
    part("mdf-18-a", "mdf-18", 18, 2, "length"),
    part("mdf-18-b", "mdf-18", 18, 3, "length"),
    part("plywood-8", "plywood-8", 8, 4, "width"),
    part("excluded-12", "other-12", 12, 5, "length")
  ];
  const selectedPartIds = ["mdf-18-a", "mdf-18-b", "plywood-8"];
  const batchReport = createProjectSheetNestingBatches({
    schemaVersion: 1,
    productionReport: productionReport(productionParts),
    partIds: selectedPartIds,
    stockSheets: [
      {
        sheet: {
          materialId: "mdf-18",
          widthMm: 1200,
          lengthMm: 1000,
          thicknessMm: 18,
          grainDirection: "length"
        },
        kerfMm: 3
      },
      {
        sheet: {
          materialId: "plywood-8",
          widthMm: 1200,
          lengthMm: 1000,
          thicknessMm: 8,
          grainDirection: "width"
        },
        kerfMm: 2.4
      }
    ]
  });
  assert.equal(batchReport.status, "ready");
  assert.deepEqual(batchReport.sourcePartIds, selectedPartIds);
  assert.deepEqual(batchReport.excludedPartIds, ["excluded-12"]);

  const cutPlan = createProjectSheetCutPlan({
    schemaVersion: 1,
    batchReport,
    layoutReports: makeLayouts(batchReport)
  });
  assert.equal(cutPlan.status, "ready");
  assert.ok(cutPlan.result);

  const snapshot = validateProjectPartSnapshot(cutPlan.result.projectPartSnapshot);
  const snapshotParts = new Map(snapshot.parts.map((entry) => [entry.id, JSON.parse(entry.snapshot)]));
  assert.deepEqual(snapshot.parts.map((entry) => entry.id), productionParts.map((entry) => entry.id));

  const coveredPartIds = [];
  let totalPlacedPieces = 0;
  for (const group of cutPlan.result.groups) {
    const sourceParts = group.cutPlan.sourceParts;
    assert.deepEqual(sourceParts.map((entry) => entry.id), group.sourcePartIds);

    const batchGroup = batchReport.result.batches.find((entry) =>
      entry.materialId === group.materialId && entry.thicknessMm === group.thicknessMm
    );
    assert.ok(batchGroup, "cut-plan group must map to exactly one nesting batch");
    let expectedGroupPieceCount = 0;
    for (const sourcePart of sourceParts) {
      const snapshotPart = snapshotParts.get(sourcePart.id);
      assert.ok(snapshotPart, "source Part must resolve in the full canonical snapshot");
      assert.equal(sourcePart.materialId, snapshotPart.materialId);
      assert.equal(sourcePart.widthMm, snapshotPart.width);
      assert.equal(sourcePart.lengthMm, snapshotPart.length);
      assert.equal(sourcePart.thicknessMm, snapshotPart.thickness);
      assert.equal(sourcePart.quantity, snapshotPart.quantity);
      assert.equal(sourcePart.grainDirection, snapshotPart.grainDirection);

      const placements = group.cutPlan.sheets.flatMap((sheet) => sheet.placements)
        .filter((placement) => placement.sourcePartId === sourcePart.id);
      assert.equal(placements.length, snapshotPart.quantity);
      assert.deepEqual(
        placements.map((placement) => placement.pieceNumber).sort((a, b) => a - b),
        Array.from({ length: snapshotPart.quantity }, (_, index) => index + 1)
      );
      expectedGroupPieceCount += snapshotPart.quantity;
      coveredPartIds.push(sourcePart.id);
    }

    const layoutPieceCount = group.cutPlan.sheets.reduce((sum, sheet) => sum + sheet.pieceCount, 0);
    assert.equal(group.cutPlan.totalPieceCount, expectedGroupPieceCount);
    assert.equal(group.cutPlan.totalPieceCount, batchGroup.batch.totalPieceCount);
    assert.equal(layoutPieceCount, group.cutPlan.totalPieceCount);
    totalPlacedPieces += layoutPieceCount;
  }

  assert.deepEqual([...coveredPartIds].sort(), [...selectedPartIds].sort());
  assert.ok(!coveredPartIds.includes("excluded-12"), "excluded Part must remain snapshot-only");
  assert.equal(snapshotParts.has("excluded-12"), true);
  assert.equal(totalPlacedPieces, 9);
});

test("DOM-338 proje kesim planı sparse ve accessor kaynak listelerini getter çalıştırmadan atomik reddeder", () => {
  const batchReport = makeBatchReport();
  const layouts = makeLayouts(batchReport);

  const sparseSource = [];
  sparseSource.length = 3;
  sparseSource[1] = "plywood-part";
  sparseSource[2] = "mdf-part";
  assertBlocked({
    schemaVersion: 1,
    batchReport: { ...batchReport, sourcePartIds: sparseSource },
    layoutReports: layouts
  }, /boş veya erişimci/);

  const sparseExcluded = [];
  sparseExcluded.length = 2;
  sparseExcluded[1] = "excluded-part";
  assertBlocked({
    schemaVersion: 1,
    batchReport: { ...batchReport, excludedPartIds: sparseExcluded },
    layoutReports: layouts
  }, /boş veya erişimci/);

  let getterRuns = 0;
  const accessorSource = [];
  Object.defineProperty(accessorSource, "0", {
    enumerable: true,
    get() { getterRuns += 1; return "mdf-part"; }
  });
  Object.defineProperty(accessorSource, "1", {
    enumerable: true,
    get() { getterRuns += 1; return "plywood-part"; }
  });
  accessorSource.length = 2;
  assertBlocked({
    schemaVersion: 1,
    batchReport: { ...batchReport, sourcePartIds: accessorSource },
    layoutReports: layouts
  }, /boş veya erişimci/);
  assert.equal(getterRuns, 0);

  const accessorExcluded = [];
  Object.defineProperty(accessorExcluded, "0", {
    enumerable: true,
    get() { getterRuns += 1; return "excluded-part"; }
  });
  accessorExcluded.length = 1;
  assertBlocked({
    schemaVersion: 1,
    batchReport: { ...batchReport, excludedPartIds: accessorExcluded },
    layoutReports: layouts
  }, /boş veya erişimci/);
  assert.equal(getterRuns, 0);

  const accessorGroupIds = [];
  Object.defineProperty(accessorGroupIds, "0", {
    enumerable: true,
    get() { getterRuns += 1; return "mdf-part"; }
  });
  accessorGroupIds.length = 1;
  const accessorGroupReport = structuredClone(batchReport);
  accessorGroupReport.result.batches[0].sourcePartIds = accessorGroupIds;
  assertBlocked({
    schemaVersion: 1,
    batchReport: accessorGroupReport,
    layoutReports: layouts
  }, /boş veya erişimci/);
  assert.equal(getterRuns, 0);

  const sparseLayoutReports = [];
  sparseLayoutReports.length = 3;
  sparseLayoutReports[0] = layouts[0];
  sparseLayoutReports[2] = layouts[1];
  assertBlocked({
    schemaVersion: 1,
    batchReport,
    layoutReports: sparseLayoutReports
  }, /boş veya erişimci/);

  const accessorLayoutReports = [];
  Object.defineProperty(accessorLayoutReports, "0", {
    enumerable: true,
    get() { getterRuns += 1; return layouts[0]; }
  });
  Object.defineProperty(accessorLayoutReports, "1", {
    enumerable: true,
    get() { getterRuns += 1; return layouts[1]; }
  });
  accessorLayoutReports.length = 2;
  assertBlocked({
    schemaVersion: 1,
    batchReport,
    layoutReports: accessorLayoutReports
  }, /boş veya erişimci/);
  assert.equal(getterRuns, 0);
});

test("DOM-381 proje kesim planı zarf/grup/batch/parça/levha/layout/snapshot kayıtlarını getter çalıştırmadan atomik reddeder", () => {
  const batchReport = makeBatchReport();
  const layouts = makeLayouts(batchReport);
  const batchReportBefore = structuredClone(batchReport);
  const layoutsBefore = structuredClone(layouts);

  const valid = createProjectSheetCutPlan({
    schemaVersion: 1,
    batchReport,
    layoutReports: layouts
  });
  assert.equal(valid.status, "ready");
  assert.deepEqual(valid.sourcePartIds, ["mdf-part", "plywood-part"]);
  assert.deepEqual(batchReport, batchReportBefore, "kaynak batch raporu değiştirilmemelidir");
  assert.deepEqual(layouts, layoutsBefore, "kaynak layout raporları değiştirilmemelidir");

  function accessorOn(mutate) {
    let getterRuns = 0;
    const request = {
      schemaVersion: 1,
      batchReport: structuredClone(batchReport),
      layoutReports: structuredClone(layouts)
    };
    mutate(request, () => { getterRuns += 1; });
    return { request, getterRuns: () => getterRuns };
  }
  function assertAccessorBlocked(mutate, pattern) {
    const { request, getterRuns } = accessorOn(mutate);
    assertBlocked(request, pattern);
    assert.equal(getterRuns(), 0);
  }

  assertAccessorBlocked((request, bump) => {
    Object.defineProperty(request, "schemaVersion", { enumerable: true, get() { bump(); return 1; } });
  }, /enumerable own data property/);
  assertAccessorBlocked((request, bump) => {
    Object.defineProperty(request.batchReport, "status", { enumerable: true, get() { bump(); return "ready"; } });
  }, /enumerable own data property/);
  assertAccessorBlocked((request, bump) => {
    const group = request.batchReport.result.batches[0];
    Object.defineProperty(group, "materialId", { enumerable: true, get() { bump(); return "mdf-18"; } });
  }, /enumerable own data property/);
  assertAccessorBlocked((request, bump) => {
    const partEntry = request.batchReport.result.batches[0].batch.parts[0];
    Object.defineProperty(partEntry, "id", { enumerable: true, get() { bump(); return "mdf-part"; } });
  }, /enumerable own data property/);
  assertAccessorBlocked((request, bump) => {
    const sheet = request.batchReport.result.batches[0].batch.sheet;
    Object.defineProperty(sheet, "materialId", { enumerable: true, get() { bump(); return "mdf-18"; } });
  }, /enumerable own data property/);
  assertAccessorBlocked((request, bump) => {
    Object.defineProperty(request.layoutReports[0], "groupId", {
      enumerable: true,
      get() { bump(); return JSON.stringify(["mdf-18", 180]); }
    });
  }, /enumerable own data property/);
  assertAccessorBlocked((request, bump) => {
    Object.defineProperty(request.batchReport.projectPartSnapshot, "schemaVersion", {
      enumerable: true,
      get() { bump(); return 1; }
    });
  }, /enumerable own data property/);
  assertAccessorBlocked((request, bump) => {
    const entry = request.batchReport.projectPartSnapshot.parts[0];
    Object.defineProperty(entry, "id", { enumerable: true, get() { bump(); return "mdf-part"; } });
  }, /enumerable own data property/);

  const extendedBatches = structuredClone(batchReport);
  extendedBatches.result.batches.extra = "x";
  assertBlocked({
    schemaVersion: 1,
    batchReport: extendedBatches,
    layoutReports: layouts
  }, /boş veya erişimci/);

  const extendedParts = structuredClone(batchReport);
  extendedParts.result.batches[0].batch.parts.extra = "x";
  assertBlocked({
    schemaVersion: 1,
    batchReport: extendedParts,
    layoutReports: layouts
  }, /boş veya erişimci/);

  class BatchArray extends Array {}
  const subclassBatches = structuredClone(batchReport);
  subclassBatches.result.batches = BatchArray.from(subclassBatches.result.batches);
  assertBlocked({
    schemaVersion: 1,
    batchReport: subclassBatches,
    layoutReports: layouts
  }, /standart yoğun dizi/);

  class BatchGroup {}
  const classGroupReport = structuredClone(batchReport);
  classGroupReport.result.batches[0] = Object.assign(new BatchGroup(), classGroupReport.result.batches[0]);
  assertBlocked({
    schemaVersion: 1,
    batchReport: classGroupReport,
    layoutReports: layouts
  }, /yalnızca düz nesne/);

  const nonEnumerableReport = structuredClone(batchReport);
  Object.defineProperty(nonEnumerableReport.result.batches[0], "materialId", {
    enumerable: false,
    value: "mdf-18"
  });
  assertBlocked({
    schemaVersion: 1,
    batchReport: nonEnumerableReport,
    layoutReports: layouts
  }, /enumerable own data property/);

  const symbolKeyedRequest = {
    schemaVersion: 1,
    batchReport,
    layoutReports: layouts,
    [Symbol("extra")]: true
  };
  assertBlocked(symbolKeyedRequest, /sembol anahtarı/);

  const secret = "DOM-381 gizli proxy mesajı";
  const throwingProxy = new Proxy(
    { schemaVersion: 1, batchReport, layoutReports: layouts },
    {
      getOwnPropertyDescriptor() { throw new Error(secret); },
      ownKeys() { throw new Error(secret); },
      get() { throw new Error(secret); }
    }
  );
  const proxyResult = createProjectSheetCutPlan(throwingProxy);
  assert.equal(proxyResult.status, "blocked");
  assert.equal(proxyResult.result, null);
  assert.equal(proxyResult.json, null);
  assert.match(proxyResult.diagnostics.join(" "), /güvenli biçimde incelenemedi/);
  assert.ok(!proxyResult.diagnostics.join(" ").includes(secret), "opaque Proxy mesajı sızdırmamalıdır");
});

test("DOM-442 proje kesim planı layout raporları listesi sınıflandırması opak yansıma hatalarını etiket tanısına eşler", () => {
  const batchReport = makeBatchReport();
  assert.equal(batchReport.status, "ready");
  const layouts = makeLayouts(batchReport);

  const valid = createProjectSheetCutPlan({
    schemaVersion: 1,
    batchReport: structuredClone(batchReport),
    layoutReports: structuredClone(layouts)
  });
  assert.equal(valid.status, "ready");
  assert.deepEqual(valid.sourcePartIds, ["mdf-part", "plywood-part"]);

  // DOM-442: the layoutReports list classification ran raw Array.isArray
  // outside any inspect guard, so a revoked proxy collapsed to the
  // whole-plan generic instead of its label diagnostic (DOM-434 precedent).
  const revocable = Proxy.revocable([], {});
  revocable.revoke();
  const revokedResult = createProjectSheetCutPlan({
    schemaVersion: 1,
    batchReport: structuredClone(batchReport),
    layoutReports: revocable.proxy
  });
  assert.equal(revokedResult.status, "blocked");
  assert.equal(revokedResult.result, null);
  assert.equal(revokedResult.json, null);
  assert.deepEqual(revokedResult.diagnostics, [
    "Proje kesim planı layout raporları güvenli biçimde incelenemedi."
  ]);
  const revokedText = revokedResult.diagnostics.join(" ");
  assert.ok(!revokedText.includes("IsArray") && !revokedText.includes("revoked"),
    "opak yansıma hatası sızdırmamalıdır");

  // Dense non-list inputs keep their specific diagnostic.
  const stringResult = createProjectSheetCutPlan({
    schemaVersion: 1,
    batchReport: structuredClone(batchReport),
    layoutReports: "nope"
  });
  assert.equal(stringResult.status, "blocked");
  assert.deepEqual(stringResult.diagnostics, [
    "Proje kesim planı layout raporları bir liste olmalıdır."
  ]);
});
