import assert from "node:assert/strict";
import test from "node:test";
import { createProjectSheetNestingBatches } from "./projectSheetNestingBatches.ts";
import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { BOOKSHELF_PANEL_GROUPS } from "./bookshelfConstruction.ts";
import { calculateCabinetProjectProductionWithDiagnostics } from "./projectProduction.ts";
import { calculateProjectMaterialConsumptionSummary } from "./projectMaterialSummary.ts";
import { createProjectPartSnapshot, validateProjectPartSnapshot } from "./projectPartSnapshot.ts";

function part(overrides = {}) {
  return {
    id: "part-1",
    furnitureId: "furniture-1",
    name: "Sol yan",
    width: 500,
    length: 700,
    thickness: 18,
    quantity: 2,
    material: "MDF",
    materialId: "mdf-18",
    grainDirection: "length",
    edgeBanding: { top: false, bottom: false, left: false, right: false },
    ...overrides
  };
}

function report(parts, overrides = {}) {
  return {
    schemaVersion: 1,
    status: "ready",
    canExport: true,
    isEmpty: false,
    supportedFurniture: [{ furnitureId: "furniture-1", family: "cabinet" }],
    unsupportedFurniture: [],
    blockedFurniture: [],
    projectErrors: [],
    exportBlockers: [],
    firstError: null,
    result: {
      schemaVersion: 1,
      furniture: [{ furnitureId: "furniture-1", innerDimensionsMm: { width: 1000, height: 700, depth: 500 } }],
      parts
    },
    ...overrides
  };
}

function sheet(materialId = "mdf-18", thicknessMm = 18, grainDirection = "length", overrides = {}) {
  return {
    materialId,
    widthMm: 2800,
    lengthMm: 2070,
    thicknessMm,
    grainDirection,
    ...overrides
  };
}

function stock(sheetValue, kerfMm = 3.2, overrides = {}) {
  return { sheet: sheetValue, kerfMm, ...overrides };
}

function request(productionReport, stockSheets, overrides = {}) {
  return {
    schemaVersion: 1,
    productionReport,
    stockSheets,
    ...overrides
  };
}


function cabinetMaterialConflictRequest(id, materialLabel) {
  const noBanding = { top: false, bottom: false, left: false, right: false };
  return {
    schemaVersion: 1,
    furniture: {
      id,
      widthMm: 800,
      heightMm: 720,
      depthMm: 560,
      material: materialLabel,
      materialId: "mdf-18"
    },
    profile: {
      panelThicknessMm: 18,
      carcassStyle: "between-sides",
      backPanel: { enabled: false },
      shelfCount: 0,
      doors: { enabled: false, count: 0 },
      edgeBandingByGroup: Object.fromEntries(
        BODY_PANEL_GROUPS.map((group) => [group, { ...noBanding }])
      )
    },
    materials: [{
      id: "mdf-18",
      name: materialLabel,
      category: "panel",
      thicknessesMm: [18],
      unit: "mm"
    }]
  };
}

function bookshelfMaterialConflictRequest(id, materialLabel) {
  const noBanding = { top: false, bottom: false, left: false, right: false };
  return {
    schemaVersion: 1,
    family: "bookshelf",
    furniture: {
      id,
      widthMm: 800,
      heightMm: 2000,
      depthMm: 300,
      material: materialLabel,
      materialId: "mdf-18"
    },
    profile: {
      panelThicknessMm: 18,
      carcassStyle: "between-sides",
      backPanel: { enabled: false },
      shelfCount: 3,
      edgeBandingByGroup: Object.fromEntries(
        BOOKSHELF_PANEL_GROUPS.map((group) => [group, { ...noBanding }])
      )
    },
    materials: [{
      id: "mdf-18",
      name: materialLabel,
      category: "panel",
      thicknessesMm: [18],
      unit: "mm"
    }]
  };
}

function assertBlocked(value, expectedMessage) {
  const result = createProjectSheetNestingBatches(value);
  assert.equal(result.status, "blocked");
  assert.equal(result.result, null);
  assert.ok(result.diagnostics.length > 0);
  if (expectedMessage) {
    assert.match(result.diagnostics.join(" "), expectedMessage);
  }
  return result;
}

test("malzeme ve kalınlık grupları ayrı kullanıcı levha/kerf tanımlarıyla proje sırasını ve adetleri korur", () => {
  const productionReport = report([
    part({ id: "mdf-18-side" }),
    part({
      id: "plywood-18-shelf",
      material: "Kontrplak",
      materialId: "plywood-18",
      grainDirection: "width",
      quantity: 3
    }),
    part({ id: "mdf-8-back", thickness: 8, quantity: 1 })
  ]);

  const result = createProjectSheetNestingBatches(request(productionReport, [
    stock(sheet("mdf-18", 18, "length"), 3.2),
    stock(sheet("plywood-18", 18, "width"), 4),
    stock(sheet("mdf-18", 8, "length"), 2.4)
  ]));

  assert.equal(result.status, "ready");
  assert.deepEqual(result.sourcePartIds, [
    "mdf-18-side",
    "plywood-18-shelf",
    "mdf-8-back"
  ]);
  assert.deepEqual(result.excludedPartIds, []);
  assert.deepEqual(result.projectPartSnapshot?.parts.map((entry) => entry.id), [
    "mdf-18-side", "plywood-18-shelf", "mdf-8-back"
  ]);
  assert.deepEqual(
    result.result?.batches.map((batch) => [batch.materialId, batch.thicknessMm]),
    [["mdf-18", 18], ["plywood-18", 18], ["mdf-18", 8]]
  );
  assert.deepEqual(
    result.result?.batches.map((batch) => batch.sourcePartIds),
    [["mdf-18-side"], ["plywood-18-shelf"], ["mdf-8-back"]]
  );
  assert.deepEqual(
    result.result?.batches.map((batch) => batch.batch.kerfMm),
    [3.2, 4, 2.4]
  );
  assert.deepEqual(
    result.result?.batches.map((batch) => batch.batch.totalPieceCount),
    [2, 3, 1]
  );
});

test("0.1 mm kalınlık normalizasyonu aynı malzeme grubunu kararlı biçimde birleştirir", () => {
  const productionReport = report([
    part({ id: "part-a", thickness: 18 }),
    part({ id: "part-b", thickness: 18.04, quantity: 1 })
  ]);

  const result = createProjectSheetNestingBatches(request(productionReport, [
    stock(sheet("mdf-18", 18))
  ]));

  assert.equal(result.status, "ready");
  assert.equal(result.result?.batches.length, 1);
  assert.deepEqual(result.result?.batches[0].sourcePartIds, ["part-a", "part-b"]);
  assert.equal(result.result?.batches[0].batch.parts[1].thicknessMm, 18);
  assert.equal(result.result?.batches[0].batch.totalPieceCount, 3);
});

test("açık Part seçimi dışarıdaki kesitli ve farklı malzemeli parçaları excludedPartIds içinde korur", () => {
  const productionReport = report([
    part({ id: "selected-part" }),
    part({
      id: "excluded-cutout",
      materialId: "plywood-18",
      material: "Kontrplak",
      panelGeometry: { schemaVersion: 1, cutouts: [] }
    }),
    part({ id: "excluded-other", thickness: 8 })
  ]);

  const result = createProjectSheetNestingBatches(request(
    productionReport,
    [stock(sheet("mdf-18", 18))],
    { partIds: ["selected-part"] }
  ));

  assert.equal(result.status, "ready");
  assert.deepEqual(result.sourcePartIds, ["selected-part"]);
  assert.deepEqual(result.excludedPartIds, ["excluded-cutout", "excluded-other"]);
  assert.deepEqual(result.projectPartSnapshot?.parts.map((entry) => entry.id), [
    "selected-part", "excluded-cutout", "excluded-other"
  ]);
  assert.match(result.projectPartSnapshot?.parts[1]?.snapshot ?? "", /panelGeometry/);
  assert.equal(result.result?.batches.length, 1);
});

test("seçili malzeme/kalınlık gruplarından biri için levha tanımı eksikse tüm sonuç blocked olur", () => {
  const productionReport = report([
    part({ id: "mdf-part" }),
    part({ id: "plywood-part", materialId: "plywood-18", material: "Kontrplak" })
  ]);

  assertBlocked(
    request(productionReport, [stock(sheet("mdf-18", 18))]),
    /plywood-18 \/ 18 mm grubu için kullanıcı tarafından tanımlanmış levha/
  );
});

test("aynı malzeme ve normalize kalınlık için yinelenen levha tanımı reddedilir", () => {
  const productionReport = report([part()]);

  assertBlocked(
    request(productionReport, [
      stock(sheet("mdf-18", 18)),
      stock(sheet("mdf-18", 18.04), 4)
    ]),
    /yinelenen levha tanımı/
  );
});

test("seçili Part grubuna karşılık gelmeyen fazladan levha tanımı sessizce yok sayılmaz", () => {
  const productionReport = report([part()]);

  assertBlocked(
    request(productionReport, [
      stock(sheet("mdf-18", 18)),
      stock(sheet("plywood-18", 18))
    ]),
    /seçili Part gruplarından hiçbirine karşılık gelmiyor/
  );
});

test("DOM-118 stock-sheet definition order does not change batches or source group order", () => {
  const productionReport = report([
    part({ id: "mdf-18-side" }),
    part({
      id: "plywood-18-shelf",
      material: "Kontrplak",
      materialId: "plywood-18",
      grainDirection: "width",
      quantity: 3
    }),
    part({ id: "mdf-8-back", thickness: 8, quantity: 1 })
  ]);
  const definitions = [
    stock(sheet("mdf-18", 18, "length"), 3.2),
    stock(sheet("plywood-18", 18, "width"), 4),
    stock(sheet("mdf-18", 8, "length"), 2.4)
  ];

  const forward = createProjectSheetNestingBatches(request(productionReport, definitions));
  const reverse = createProjectSheetNestingBatches(request(productionReport, [...definitions].reverse()));

  assert.equal(forward.status, "ready");
  assert.deepEqual(reverse, forward);
  assert.deepEqual(forward.result?.batches.map((batch) => batch.materialId), [
    "mdf-18", "plywood-18", "mdf-18"
  ]);
});

test("DOM-118 missing and unused stock diagnostics use canonical material and numeric thickness order", () => {
  const parts = [
    part({ id: "mdf-18" }),
    part({ id: "plywood-18", materialId: "plywood-18", material: "Kontrplak" }),
    part({ id: "mdf-8", thickness: 8 })
  ];
  const definitions = [
    stock(sheet("mdf-18", 18)),
    stock(sheet("oak-18", 18)),
    stock(sheet("plywood-18", 8))
  ];
  const forward = assertBlocked(
    request(report(parts), definitions),
    /kullanıcı tarafından tanımlanmış levha|karşılık gelmiyor/
  );
  const reverse = assertBlocked(
    request(report([...parts].reverse()), [...definitions].reverse()),
    /kullanıcı tarafından tanımlanmış levha|karşılık gelmiyor/
  );

  assert.deepEqual(reverse.diagnostics, forward.diagnostics);
  assert.deepEqual(
    forward.diagnostics.map((message) => message.split(" / ")[0]),
    ["mdf-18", "oak-18", "plywood-18", "plywood-18"]
  );
  assert.ok(forward.diagnostics[0].includes("mdf-18 / 8 mm"));
  assert.ok(forward.diagnostics[2].includes("plywood-18 / 8 mm"));
  assert.ok(forward.diagnostics[3].includes("plywood-18 / 18 mm"));
});

test("DOM-118 duplicate stock definition blocking diagnostics are order invariant", () => {
  const productionReport = report([part()]);
  const definitions = [
    stock(sheet("mdf-18", 18)),
    stock(sheet("mdf-18", 18.04), 4)
  ];
  const forward = assertBlocked(request(productionReport, definitions), /yinelenen levha tanımı/);
  const reverse = assertBlocked(request(productionReport, [...definitions].reverse()), /yinelenen levha tanımı/);
  assert.deepEqual(reverse.diagnostics, forward.diagnostics);
});

test("legacy Part damar yönü yalnızca kendi grubundaki açık kullanıcı eşlemesiyle tamamlanır", () => {
  const productionReport = report([
    part({ grainDirection: undefined })
  ]);

  const result = createProjectSheetNestingBatches(request(productionReport, [
    stock(sheet("mdf-18", 18, "length"), 3.2, {
      grainDirectionsByPartId: { "part-1": "width" }
    })
  ]));

  assert.equal(result.status, "ready");
  assert.deepEqual(
    result.result?.batches[0].batch.parts[0].allowedRotationsDeg,
    [90]
  );
});

test("bir grubun damar override eşlemesi başka gruba ait Part ID kullanamaz", () => {
  const productionReport = report([
    part({ id: "mdf-part" }),
    part({
      id: "plywood-part",
      materialId: "plywood-18",
      material: "Kontrplak",
      grainDirection: "width"
    })
  ]);

  assertBlocked(
    request(productionReport, [
      stock(sheet("mdf-18", 18), 3.2, {
        grainDirectionsByPartId: { "plywood-part": "length" }
      }),
      stock(sheet("plywood-18", 18, "width"))
    ]),
    /seçili batch içinde olmayan parça kimliğini içeriyor/
  );
});

test("tek bir seçili kesitli Part bütün grouped result'ı bloklar ve kısmi batch döndürmez", () => {
  const productionReport = report([
    part({ id: "rectangular-part" }),
    part({
      id: "cutout-part",
      materialId: "plywood-18",
      material: "Kontrplak",
      panelGeometry: { schemaVersion: 1, cutouts: [] }
    })
  ]);

  assertBlocked(request(productionReport, [
    stock(sheet("mdf-18", 18)),
    stock(sheet("plywood-18", 18))
  ]), /panel kesit geometrisi/);
});

test("yanlış levha malzeme/kalınlık anahtarı eksik ve kullanılmayan tanım olarak reddedilir", () => {
  const productionReport = report([part()]);

  assertBlocked(
    request(productionReport, [stock(sheet("mdf-18", 19))]),
    /kullanıcı tarafından tanımlanmış levha|karşılık gelmiyor/
  );
});

test("yinelenen, bilinmeyen ve boş Part seçimleri reddedilir", () => {
  const productionReport = report([part()]);

  assertBlocked(
    request(productionReport, [stock(sheet("mdf-18", 18))], {
      partIds: ["part-1", "part-1"]
    }),
    /yinelenen parça kimliği/
  );
  assertBlocked(
    request(productionReport, [stock(sheet("mdf-18", 18))], {
      partIds: ["missing"]
    }),
    /bulunmayan parça kimliğini/
  );
  assertBlocked(
    request(productionReport, [stock(sheet("mdf-18", 18))], {
      partIds: []
    }),
    /boş olmayan/
  );
});

test("boş levha tanımı, boş proje Part listesi ve yinelenen kaynak Part ID engellenir", () => {
  assertBlocked(
    request(report([part()]), []),
    /Her malzeme\/kalınlık grubu/
  );
  assertBlocked(
    request(report([]), [stock(sheet("mdf-18", 18))]),
    /projede üretim parçası bulunmuyor/
  );
  assertBlocked(
    request(report([part({ id: "same" }), part({ id: "same" })]), [
      stock(sheet("mdf-18", 18))
    ]),
    /yinelenen parça kimliği/
  );
});

test("DOM-114 blocked nesting batches retain validated material-conflict source coverage and order", () => {
  const cabinet = cabinetMaterialConflictRequest("cabinet-conflict", "MDF Lam Premium");
  const bookshelf = bookshelfMaterialConflictRequest("bookshelf-conflict", "MDF Lam 18");
  const furniture = [cabinet, bookshelf];
  const before = JSON.stringify(furniture);
  const productionReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture
  });
  assert.equal(productionReport.status, "blocked");
  assert.equal(productionReport.result, null);

  const isolatedParts = furniture.flatMap((requestValue) => {
    const isolated = calculateCabinetProjectProductionWithDiagnostics({
      schemaVersion: 1,
      furniture: [requestValue]
    });
    assert.equal(isolated.status, "ready", isolated.firstError ?? "");
    assert.ok(isolated.result);
    return isolated.result.parts;
  });
  const expectedSources = isolatedParts
    .filter((item) => item.materialId === "mdf-18")
    .map((item) => ({
      furnitureId: item.furnitureId,
      partId: item.id,
      materialLabel: item.material
    }))
    .sort((left, right) =>
      left.furnitureId < right.furnitureId ? -1 :
        left.furnitureId > right.furnitureId ? 1 :
          left.partId < right.partId ? -1 : left.partId > right.partId ? 1 : 0
    );

  const conflict = productionReport.blockedFurniture[0]?.materialIdentityConflict;
  assert.ok(conflict);
  assert.deepEqual(conflict.sources, expectedSources);
  assert.equal(
    new Set(conflict.sources.map((source) => JSON.stringify([source.furnitureId, source.partId]))).size,
    expectedSources.length
  );
  const affectedFurnitureIds = [...new Set(expectedSources.map((source) => source.furnitureId))].sort();
  assert.deepEqual(
    productionReport.blockedFurniture.map((entry) => entry.furnitureId).sort(),
    affectedFurnitureIds
  );
  for (const diagnostic of productionReport.blockedFurniture) {
    assert.deepEqual(diagnostic.materialIdentityConflict, conflict);
  }

  const batches = assertBlocked(
    request(productionReport, []),
    /katalog kimliği farklı adlarla kullanılıyor/
  );
  assert.deepEqual(
    batches.productionDiagnostics,
    productionReport.blockedFurniture.map((entry) => ({
      source: "blockedFurniture",
      furnitureId: entry.furnitureId,
      family: entry.family,
      code: entry.code,
      message: entry.message,
      materialIdentityConflict: entry.materialIdentityConflict
    }))
  );

  const reversedReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [...furniture].reverse()
  });
  assert.deepEqual(reversedReport.blockedFurniture, productionReport.blockedFurniture);
  const reversedBatches = createProjectSheetNestingBatches(request(reversedReport, []));
  assert.deepEqual(reversedBatches.productionDiagnostics, batches.productionDiagnostics);

  const incompleteReport = {
    ...productionReport,
    blockedFurniture: [productionReport.blockedFurniture[0]]
  };
  const incompleteBatches = assertBlocked(
    request(incompleteReport, []),
    /tüm kaynak furniture tanılarını kapsamalıdır/
  );
  assert.equal(incompleteBatches.productionDiagnostics, undefined);
  assert.equal(JSON.stringify(furniture), before);
});
test("DOM-115 blocked mixed-family material-conflict provenance reconciles with isolated material summaries and valid Part snapshots", () => {
  const furniture = [
    cabinetMaterialConflictRequest("cabinet-conflict", "MDF Lam Premium"),
    bookshelfMaterialConflictRequest("bookshelf-conflict", "MDF Lam 18")
  ];
  const before = JSON.stringify(furniture);
  const blockedProduction = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture
  });
  assert.equal(blockedProduction.status, "blocked");
  assert.equal(blockedProduction.result, null);

  const isolatedReports = furniture.map((requestValue) =>
    calculateCabinetProjectProductionWithDiagnostics({
      schemaVersion: 1,
      furniture: [requestValue]
    })
  );
  const isolatedParts = isolatedReports.flatMap((isolated) => {
    assert.equal(isolated.status, "ready", isolated.firstError ?? "");
    assert.ok(isolated.result);
    return isolated.result.parts;
  });
  const snapshot = validateProjectPartSnapshot(createProjectPartSnapshot(isolatedParts));
  assert.deepEqual(snapshot.parts.map((entry) => entry.id), isolatedParts.map((entry) => entry.id));

  const materialSummaries = isolatedReports.flatMap((isolated) => {
    assert.ok(isolated.result);
    return calculateProjectMaterialConsumptionSummary(isolated.result);
  });
  const conflict = blockedProduction.blockedFurniture[0]?.materialIdentityConflict;
  assert.ok(conflict);
  const matchingSummaries = materialSummaries.filter((summary) => summary.materialId === conflict.materialId);
  assert.ok(matchingSummaries.length > 0);
  const summaryPartIds = [...new Set(matchingSummaries.flatMap((summary) => summary.partIds))].sort();
  const summaryFurnitureIds = [...new Set(matchingSummaries.flatMap((summary) => summary.furnitureIds ?? []))].sort();
  const conflictPartIds = conflict.sources.map((source) => source.partId).sort();
  const conflictFurnitureIds = [...new Set(conflict.sources.map((source) => source.furnitureId))].sort();

  assert.deepEqual(conflictPartIds, summaryPartIds);
  assert.deepEqual(conflictFurnitureIds, summaryFurnitureIds);
  assert.ok(new Set(conflict.sources.map((source) => source.materialLabel)).size > 1);

  const snapshotConflictParts = snapshot.parts
    .map((entry) => JSON.parse(entry.snapshot))
    .filter((part) => part.materialId === conflict.materialId);
  assert.deepEqual(snapshotConflictParts.map((part) => part.id).sort(), summaryPartIds);
  assert.deepEqual(
    [...new Set(snapshotConflictParts.map((part) => part.furnitureId))].sort(),
    summaryFurnitureIds
  );

  const nestingReport = assertBlocked(
    request(blockedProduction, []),
    /katalog kimliği farklı adlarla kullanılıyor/
  );
  assert.equal(nestingReport.projectPartSnapshot, undefined);
  const nestingConflictDiagnostics = (nestingReport.productionDiagnostics ?? [])
    .filter((diagnostic) => diagnostic.materialIdentityConflict);
  const nestingConflictPartIds = nestingConflictDiagnostics.flatMap((diagnostic) =>
    diagnostic.materialIdentityConflict?.sources.map((source) => source.partId) ?? []
  );
  assert.deepEqual([...new Set(nestingConflictPartIds)].sort(), conflictPartIds);
  for (const diagnostic of nestingConflictDiagnostics) {
    assert.deepEqual(
      diagnostic.materialIdentityConflict?.sources.map((source) => source.partId).sort(),
      conflictPartIds
    );
  }
  assert.deepEqual(JSON.stringify(furniture), before);
});


test("DOM-116 ready nesting batches reconcile selected/excluded snapshots with material-thickness source groups", () => {
  const productionParts = [
    part({ id: "selected-mdf-18-a", quantity: 2 }),
    part({
      id: "excluded-plywood-cutout",
      material: "Kontrplak",
      materialId: "plywood-18",
      thickness: 18,
      quantity: 7,
      grainDirection: "width",
      panelGeometry: { schemaVersion: 1, cutouts: [] }
    }),
    part({ id: "selected-mdf-18-b", thickness: 18.04, quantity: 3 }),
    part({ id: "excluded-mdf-18", quantity: 5 }),
    part({ id: "selected-mdf-8", material: "MDF 8", materialId: "mdf-8", thickness: 8, quantity: 4 })
  ];
  const allSourceIds = productionParts.map((entry) => entry.id);
  const result = createProjectSheetNestingBatches(request(
    report(productionParts),
    [stock(sheet("mdf-18", 18)), stock(sheet("mdf-8", 8))],
    { partIds: ["selected-mdf-8", "selected-mdf-18-b", "selected-mdf-18-a"] }
  ));

  assert.equal(result.status, "ready");
  assert.ok(result.result);
  const selectedPartIds = ["selected-mdf-18-a", "selected-mdf-18-b", "selected-mdf-8"];
  const excludedPartIds = ["excluded-plywood-cutout", "excluded-mdf-18"];
  assert.deepEqual(result.sourcePartIds, selectedPartIds);
  assert.deepEqual(result.excludedPartIds, excludedPartIds);

  const snapshot = validateProjectPartSnapshot(result.projectPartSnapshot);
  assert.deepEqual(snapshot.parts.map((entry) => entry.id), allSourceIds);
  const snapshotParts = new Map(snapshot.parts.map((entry) => [entry.id, JSON.parse(entry.snapshot)]));
  const excludedCutout = snapshotParts.get("excluded-plywood-cutout");
  assert.equal(excludedCutout.materialId, "plywood-18");
  assert.equal(excludedCutout.thickness, 18);
  assert.equal(excludedCutout.quantity, 7);
  assert.deepEqual(excludedCutout.panelGeometry, { schemaVersion: 1, cutouts: [] });

  const batches = result.result.batches;
  assert.deepEqual(
    batches.map((group) => [group.materialId, group.thicknessMm, group.sourcePartIds]),
    [
      ["mdf-18", 18, ["selected-mdf-18-a", "selected-mdf-18-b"]],
      ["mdf-8", 8, ["selected-mdf-8"]]
    ]
  );
  for (const group of batches) {
    for (const nestingPart of group.batch.parts) {
      const source = snapshotParts.get(nestingPart.id);
      assert.ok(source, nestingPart.id + " must be present in the full project snapshot");
      assert.ok(selectedPartIds.includes(nestingPart.id));
      assert.equal(source.materialId, group.materialId);
      assert.equal(Math.round(source.thickness * 10) / 10, group.thicknessMm);
      assert.equal(nestingPart.materialId, group.materialId);
      assert.equal(nestingPart.thicknessMm, group.thicknessMm);
      assert.equal(nestingPart.quantity, source.quantity);
    }
    assert.deepEqual(group.batch.parts.map((entry) => entry.id), group.sourcePartIds);
  }
  assert.deepEqual(batches.map((group) => group.batch.totalPieceCount), [5, 4]);
  assert.ok(batches.every((group) => group.sourcePartIds.every((id) => !excludedPartIds.includes(id))));
});

test("DOM-117 grouped Part quantities reconcile to the canonical snapshot and safe totals", () => {
  const productionParts = [
    part({ id: "selected-mdf-18-a", quantity: 2 }),
    part({ id: "selected-mdf-18-b", quantity: 3 }),
    part({
      id: "selected-mdf-8",
      material: "MDF 8",
      materialId: "mdf-8",
      thickness: 8,
      quantity: 4
    }),
    part({
      id: "excluded-plywood",
      material: "Kontrplak",
      materialId: "plywood-18",
      quantity: 6
    })
  ];
  const before = JSON.stringify(productionParts);
  const result = createProjectSheetNestingBatches(request(
    report(productionParts),
    [stock(sheet("mdf-18", 18)), stock(sheet("mdf-8", 8))],
    { partIds: ["selected-mdf-8", "selected-mdf-18-b", "selected-mdf-18-a"] }
  ));

  assert.equal(result.status, "ready");
  assert.ok(result.result);
  assert.deepEqual(result.sourcePartIds, [
    "selected-mdf-18-a", "selected-mdf-18-b", "selected-mdf-8"
  ]);
  assert.deepEqual(result.excludedPartIds, ["excluded-plywood"]);

  const snapshot = validateProjectPartSnapshot(result.projectPartSnapshot);
  const snapshotParts = new Map(snapshot.parts.map((entry) => [entry.id, JSON.parse(entry.snapshot)]));
  const batches = result.result.batches;
  assert.deepEqual(
    batches.map((group) => [group.materialId, group.thicknessMm, group.sourcePartIds, group.batch.totalPieceCount]),
    [
      ["mdf-18", 18, ["selected-mdf-18-a", "selected-mdf-18-b"], 5],
      ["mdf-8", 8, ["selected-mdf-8"], 4]
    ]
  );

  for (const group of batches) {
    let totalPieceCount = 0;
    for (const nestingPart of group.batch.parts) {
      const source = snapshotParts.get(nestingPart.id);
      assert.ok(source, nestingPart.id + " must resolve in the canonical snapshot");
      assert.equal(source.materialId, group.materialId);
      assert.equal(Math.round(source.thickness * 10) / 10, group.thicknessMm);
      assert.equal(nestingPart.quantity, source.quantity);
      totalPieceCount += source.quantity;
      assert.ok(Number.isSafeInteger(totalPieceCount), "source quantities must sum safely");
    }
    assert.deepEqual(group.batch.parts.map((entry) => entry.id), group.sourcePartIds);
    assert.equal(group.batch.totalPieceCount, totalPieceCount);
  }
  assert.equal(JSON.stringify(productionParts), before);
});

test("DOM-117 accepts an exact safe-integer group total but blocks overflow atomically", () => {
  const safeParts = [
    part({ id: "safe-max-minus-one", quantity: Number.MAX_SAFE_INTEGER - 1 }),
    part({ id: "safe-one", quantity: 1 })
  ];
  const safeReport = createProjectSheetNestingBatches(request(
    report(safeParts),
    [stock(sheet("mdf-18", 18))]
  ));
  assert.equal(safeReport.status, "ready");
  assert.ok(safeReport.result);
  assert.equal(safeReport.result.batches[0].batch.totalPieceCount, Number.MAX_SAFE_INTEGER);
  assert.ok(Number.isSafeInteger(safeReport.result.batches[0].batch.totalPieceCount));

  const overflowParts = [
    part({ id: "overflow-max", quantity: Number.MAX_SAFE_INTEGER }),
    part({ id: "overflow-one", quantity: 1 })
  ];
  const before = JSON.stringify(overflowParts);
  const overflowReport = createProjectSheetNestingBatches(request(
    report(overflowParts),
    [stock(sheet("mdf-18", 18))]
  ));
  assert.equal(overflowReport.status, "blocked");
  assert.equal(overflowReport.result, null);
  assert.match(overflowReport.diagnostics.join(" "), /güvenli tam sayı aralığını/);
  assert.deepEqual(overflowReport.sourcePartIds, ["overflow-max", "overflow-one"]);
  assert.equal(overflowReport.projectPartSnapshot, undefined);
  assert.equal(JSON.stringify(overflowParts), before);
});

test("DOM-339 proje levha batch sparse ve accessor listelerini getter çalıştırmadan atomik reddeder", () => {
  const validReport = () => report([part({ id: "mdf-part" })]);
  const validStock = () => [stock(sheet("mdf-18", 18))];

  const sparseParts = [];
  sparseParts.length = 3;
  sparseParts[1] = part({ id: "part-b" });
  sparseParts[2] = part({ id: "part-c", quantity: 1 });
  assertBlocked(
    request(report(sparseParts), validStock()),
    /boş veya erişimci/
  );

  let getterRuns = 0;
  const accessorParts = [];
  Object.defineProperty(accessorParts, "0", {
    enumerable: true,
    get() { getterRuns += 1; return part({ id: "mdf-part" }); }
  });
  accessorParts.length = 1;
  assertBlocked(
    request(report(accessorParts), validStock()),
    /boş veya erişimci/
  );
  assert.equal(getterRuns, 0);

  const sparsePartIds = [];
  sparsePartIds.length = 2;
  sparsePartIds[1] = "mdf-part";
  assertBlocked(
    request(validReport(), validStock(), { partIds: sparsePartIds }),
    /boş veya erişimci/
  );

  const accessorPartIds = [];
  Object.defineProperty(accessorPartIds, "0", {
    enumerable: true,
    get() { getterRuns += 1; return "mdf-part"; }
  });
  accessorPartIds.length = 1;
  assertBlocked(
    request(validReport(), validStock(), { partIds: accessorPartIds }),
    /boş veya erişimci/
  );
  assert.equal(getterRuns, 0);

  const sparseStockSheets = [];
  sparseStockSheets.length = 2;
  sparseStockSheets[1] = stock(sheet("mdf-18", 18));
  assertBlocked(
    request(validReport(), sparseStockSheets),
    /boş veya erişimci/
  );

  const accessorStockSheets = [];
  Object.defineProperty(accessorStockSheets, "0", {
    enumerable: true,
    get() { getterRuns += 1; return stock(sheet("mdf-18", 18)); }
  });
  accessorStockSheets.length = 1;
  assertBlocked(
    request(validReport(), accessorStockSheets),
    /boş veya erişimci/
  );
  assert.equal(getterRuns, 0);
});

test("DOM-365: accessor/sparse production report, Part fields, stock definitions and sheets are rejected without executing getters", () => {
  const cases = [];
  const withAccessor = (value, counter) => {
    cases.push({ value, counter });
  };
  const defineAccessor = (target, key) => {
    const counter = { runs: 0 };
    const original = target[key];
    Object.defineProperty(target, key, {
      enumerable: true,
      get() { counter.runs += 1; return original; }
    });
    return counter;
  };

  const envelope = request(report([part()]), [stock(sheet())]);
  withAccessor(envelope, defineAccessor(envelope, "schemaVersion"));

  const reportFieldHolder = request(report([part()]), [stock(sheet())]);
  withAccessor(reportFieldHolder, defineAccessor(reportFieldHolder, "productionReport"));

  const accessorStatusReport = report([part()]);
  const statusCounter = defineAccessor(accessorStatusReport, "status");
  withAccessor(request(accessorStatusReport, [stock(sheet())]), statusCounter);

  const accessorResultReport = report([part()]);
  const resultCounter = defineAccessor(accessorResultReport, "result");
  withAccessor(request(accessorResultReport, [stock(sheet())]), resultCounter);

  for (const field of ["id", "materialId", "thickness"]) {
    const accessorPart = part();
    const counter = defineAccessor(accessorPart, field);
    withAccessor(request(report([accessorPart]), [stock(sheet())]), counter);
  }

  for (const field of ["sheet", "kerfMm", "grainDirectionsByPartId"]) {
    const definition = stock(sheet(), 3.2, { grainDirectionsByPartId: { "part-1": "width" } });
    const counter = defineAccessor(definition, field);
    withAccessor(request(report([part()]), [definition]), counter);
  }

  for (const field of ["materialId", "thicknessMm", "widthMm"]) {
    const accessorSheet = sheet();
    const counter = defineAccessor(accessorSheet, field);
    withAccessor(request(report([part()]), [stock(accessorSheet)]), counter);
  }

  const accessorGrain = { "part-1": "width" };
  const grainCounter = defineAccessor(accessorGrain, "part-1");
  withAccessor(
    request(report([part()]), [stock(sheet(), 3.2, { grainDirectionsByPartId: accessorGrain })]),
    grainCounter
  );

  const extendedParts = [part()];
  extendedParts.extra = "x";
  withAccessor(request(report(extendedParts), [stock(sheet())]), { runs: 0 });

  const extendedStockSheets = [stock(sheet())];
  extendedStockSheets.extra = 1;
  withAccessor(request(report([part()]), extendedStockSheets), { runs: 0 });

  const extendedPartIds = ["part-1"];
  extendedPartIds.extra = 1;
  withAccessor(
    request(report([part()]), [stock(sheet())], { partIds: extendedPartIds }),
    { runs: 0 }
  );

  assert.ok(cases.length >= 16);
  for (const { value, counter } of cases) {
    const result = createProjectSheetNestingBatches(value);
    assert.equal(result.status, "blocked");
    assert.equal(result.result, null);
    assert.equal(counter.runs, 0);
  }

  const denseReport = report([
    part({ id: "mdf-part", quantity: 2 }),
    part({ id: "plywood-part", materialId: "plywood-18", material: "Kontrplak", quantity: 3 })
  ]);
  const denseRequest = request(denseReport, [
    stock(sheet("mdf-18", 18), 3.2),
    stock(sheet("plywood-18", 18, "width"), 4)
  ]);
  const before = JSON.stringify(denseRequest);
  const dense = createProjectSheetNestingBatches(denseRequest);
  assert.equal(dense.status, "ready");
  assert.deepEqual(dense.sourcePartIds, ["mdf-part", "plywood-part"]);
  assert.deepEqual(dense.excludedPartIds, []);
  assert.deepEqual(
    dense.result?.batches.map((batch) => [batch.materialId, batch.thicknessMm, batch.batch.kerfMm, batch.batch.totalPieceCount]),
    [["mdf-18", 18, 3.2, 2], ["plywood-18", 18, 4, 3]]
  );
  assert.deepEqual(
    dense.result?.batches.map((batch) => batch.sourcePartIds),
    [["mdf-part"], ["plywood-part"]]
  );
  assert.equal(JSON.stringify(denseRequest), before);
});

test("DOM-438 batch record/list classifications never leak opaque reflection failures", () => {
  const secret = "dom438-opaque-secret";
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
  const validReport = () => report([part({ id: "mdf-part" })]);
  const validStocks = () => [stock(sheet("mdf-18", 18))];
  const validRequest = () => request(validReport(), validStocks());
  const assertExactBlocked = (value, diagnostics) => {
    const result = createProjectSheetNestingBatches(value);
    assert.equal(result.status, "blocked");
    assert.equal(result.result, null);
    assert.deepEqual(result.diagnostics, diagnostics);
    const serialized = JSON.stringify(result.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };

  // Opaque root/report/result classifications surface their label diagnostic (DOM-426..437 pattern).
  for (const input of [revoked(validRequest()), throwing(validRequest())]) {
    assertExactBlocked(input, ["Proje levha batch gruplama isteği güvenli biçimde incelenemedi."]);
  }
  for (const productionReport of [revoked(validReport()), throwing(validReport())]) {
    assertExactBlocked(
      request(productionReport, validStocks()),
      ["Proje üretim raporu güvenli biçimde incelenemedi."]
    );
  }
  const revokedResultReport = validReport();
  revokedResultReport.result = revoked(revokedResultReport.result);
  assertExactBlocked(
    request(revokedResultReport, validStocks()),
    ["Proje üretim sonucu güvenli biçimde incelenemedi."]
  );
  const revokedPartsReport = validReport();
  revokedPartsReport.result.parts = revoked(revokedPartsReport.result.parts);
  assertExactBlocked(
    request(revokedPartsReport, validStocks()),
    ["Proje üretim parçaları güvenli biçimde incelenemedi."]
  );
  for (const entry of [revoked(part({ id: "mdf-part" })), throwing(part({ id: "mdf-part" }))]) {
    assertExactBlocked(
      request(report([entry]), validStocks()),
      ["Proje üretim listesinin 1. parçası güvenli biçimde incelenemedi."]
    );
  }
  for (const partIds of [revoked(["mdf-part"]), throwing(["mdf-part"])]) {
    assertExactBlocked(
      request(validReport(), validStocks(), { partIds }),
      ["Levha batch parça seçimi güvenli biçimde incelenemedi."]
    );
  }
  for (const stockSheets of [revoked(validStocks()), throwing(validStocks())]) {
    assertExactBlocked(
      request(validReport(), stockSheets),
      ["Levha tanımı listesi güvenli biçimde incelenemedi."]
    );
  }
  assertExactBlocked(
    request(validReport(), [revoked(stock(sheet("mdf-18", 18)))]),
    ["Levha tanımının 1. kaydı güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    request(validReport(), [throwing(stock(sheet("mdf-18", 18)))]),
    ["Levha tanımı güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    request(validReport(), [stock(revoked(sheet("mdf-18", 18)))]),
    ["Levha tanımının 1. levhası güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    request(validReport(), [stock(throwing(sheet("mdf-18", 18)))]),
    ["Levha güvenli biçimde incelenemedi."]
  );

  // Dense non-list/non-record inputs keep their specific diagnostics.
  assertExactBlocked(
    request(validReport(), validStocks(), { partIds: "x" }),
    ["Levha batch parça seçimi bir liste olmalıdır."]
  );
  assertExactBlocked(
    request(validReport(), "x"),
    ["Levha tanımı listesi bir liste olmalıdır."]
  );
  assertExactBlocked(
    request(report(["x"]), validStocks()),
    ["Proje üretim listesinin 1. parçası geçerli bir nesne olmalıdır."]
  );

  // Dense valid input still reconciles mm sheets, kerf and quantities; sources unmutated.
  const denseReport = report([
    part({ id: "mdf-part", quantity: 2 }),
    part({ id: "plywood-part", materialId: "plywood-18", material: "Kontrplak", quantity: 3 })
  ]);
  const denseRequest = request(denseReport, [
    stock(sheet("mdf-18", 18), 3.2),
    stock(sheet("plywood-18", 18, "width"), 4)
  ]);
  const before = JSON.stringify(denseRequest);
  const ready = createProjectSheetNestingBatches(denseRequest);
  assert.equal(ready.status, "ready");
  assert.deepEqual(ready.sourcePartIds, ["mdf-part", "plywood-part"]);
  assert.deepEqual(ready.excludedPartIds, []);
  assert.deepEqual(
    ready.result?.batches.map((batch) => [batch.materialId, batch.thicknessMm, batch.batch.kerfMm, batch.batch.totalPieceCount]),
    [["mdf-18", 18, 3.2, 2], ["plywood-18", 18, 4, 3]]
  );
  assert.deepEqual(
    ready.result?.batches.map((batch) => batch.sourcePartIds),
    [["mdf-part"], ["plywood-part"]]
  );
  assert.equal(JSON.stringify(denseRequest), before);
});
