import assert from "node:assert/strict";
import test from "node:test";

import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { BOOKSHELF_PANEL_GROUPS } from "./bookshelfConstruction.ts";
import { calculateCabinetProjectProduction } from "./projectProduction.ts";
import { calculateProjectEdgeBandingConsumptionSummary, calculateProjectHardwareBomTrace, calculateProjectHardwareConsumptionSummary, calculateProjectMaterialConsumptionSummary } from "./projectMaterialSummary.ts";

const noBanding = { top: false, bottom: false, left: false, right: false };
const materials = [
  { id: "mdf-18", name: "MDF Lam", category: "panel", thicknessesMm: [18], unit: "mm" },
  { id: "mdf-multi", name: "MDF Lam", category: "panel", thicknessesMm: [8, 18], unit: "mm" },
  { id: "mdf-alt", name: "MDF Lam", category: "panel", thicknessesMm: [18], unit: "mm" }
];

function createEdgeBanding(overrides = {}) {
  return Object.fromEntries(BODY_PANEL_GROUPS.map((group) => [
    group,
    { ...noBanding, ...(overrides[group] ?? {}) }
  ]));
}

function createRequest(id, options = {}) {
  const {
    panelThicknessMm = 18,
    materialId = "mdf-18",
    material = "MDF Lam",
    shelfCount = 0,
    edgeBanding = {}
  } = options;

  return {
    schemaVersion: 1,
    furniture: {
      id,
      widthMm: 800,
      heightMm: 720,
      depthMm: 560,
      material,
      materialId
    },
    profile: {
      panelThicknessMm,
      carcassStyle: "between-sides",
      backPanel: { enabled: false },
      shelfCount,
      doors: { enabled: false, count: 0 },
      edgeBandingByGroup: createEdgeBanding(edgeBanding)
    },
    materials
  };
}

function createProject(requests) {
  return calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: requests
  });
}

test("proje agregatörünün Part listesinde quantity ağırlıklı alan, hacim ve bantlama hesaplanır", () => {
  const production = createProject([
    createRequest("cab-1", {
      edgeBanding: { leftSide: { top: true } }
    }),
    createRequest("cab-2", {
      shelfCount: 2,
      edgeBanding: {
        leftSide: { top: true },
        shelf: { left: true }
      }
    })
  ]);

  const summaries = calculateProjectMaterialConsumptionSummary(production);

  assert.deepEqual(summaries, [{
    material: "MDF Lam",
    materialId: "mdf-18",
    thicknessMm: 18,
    partLineCount: 9,
    totalQuantity: 10,
    partIds: production.parts.map((part) => part.id).sort(),
    furnitureIds: ["cab-1", "cab-2"],
    panelAreaM2: 4.097328,
    volumeM3: 0.073751904,
    edgeBanding: {
      widthEdgesLengthMm: 1120,
      lengthEdgesLengthMm: 1084,
      totalLengthMm: 2204,
      edgeCount: 4
    }
  }]);
});

test("aynı malzeme adı farklı katalog kimliği veya kalınlıkta ayrı gruplanır", () => {
  const production = createProject([
    createRequest("cab-18", { materialId: "mdf-multi", panelThicknessMm: 18 }),
    createRequest("cab-8", { materialId: "mdf-multi", panelThicknessMm: 8 }),
    createRequest("cab-alt", { materialId: "mdf-alt", panelThicknessMm: 18 })
  ]);

  const summaries = calculateProjectMaterialConsumptionSummary(production);

  assert.deepEqual(
    summaries.map((summary) => [summary.materialId, summary.thicknessMm]),
    [["mdf-alt", 18], ["mdf-multi", 8], ["mdf-multi", 18]]
  );
  assert.equal(summaries.length, 3);
});

test("boş proje üretim sonucu boş malzeme özeti döndürür", () => {
  const production = createProject([]);
  assert.deepEqual(calculateProjectMaterialConsumptionSummary(production), []);
});

test("şema, proje ilişkisi, parça kimliği, adet ve kenar bayrakları doğrulanır", () => {
  const production = createProject([createRequest("cab-1")]);
  const firstPart = production.parts[0];

  assert.throws(
    () => calculateProjectMaterialConsumptionSummary({ ...production, schemaVersion: 2 }),
    /şema sürümü/
  );
  assert.throws(
    () => calculateProjectMaterialConsumptionSummary({
      ...production,
      parts: [{ ...firstPart, furnitureId: "missing-furniture" }]
    }),
    /proje sonuçlarında bulunamadı/
  );
  assert.throws(
    () => calculateProjectMaterialConsumptionSummary({
      ...production,
      parts: [firstPart, { ...production.parts[1], id: firstPart.id }]
    }),
    /yinelenen parça kimliği/
  );
  assert.throws(
    () => calculateProjectMaterialConsumptionSummary({
      ...production,
      parts: [{ ...firstPart, quantity: 0 }]
    }),
    /pozitif güvenli tam sayı/
  );
  assert.throws(
    () => calculateProjectMaterialConsumptionSummary({
      ...production,
      parts: [{
        ...firstPart,
        edgeBanding: { ...noBanding, top: "yes" }
      }]
    }),
    /boolean olmalıdır/
  );
});

test("taşan alan ve adet toplamları reddedilir", () => {
  const production = createProject([createRequest("cab-1")]);
  const firstPart = production.parts[0];

  assert.throws(
    () => calculateProjectMaterialConsumptionSummary({
      ...production,
      parts: [{ ...firstPart, width: 1e308, length: 1e308 }]
    }),
    /güvenli aralık/
  );
  assert.throws(
    () => calculateProjectMaterialConsumptionSummary({
      ...production,
      parts: [
        { ...firstPart, quantity: Number.MAX_SAFE_INTEGER },
        { ...production.parts[1], quantity: Number.MAX_SAFE_INTEGER }
      ]
    }),
    /güvenli aralık/
  );
});


test("kesitli Part net alan, hacim ve iç kenar bantlamasını quantity ile toplar", () => {
  const request = createRequest("cab-cutout-summary", { shelfCount: 2 });
  request.profile.edgeBandingByGroup.shelf = { ...noBanding, left: true };
  const baseline = createProject([request]);
  const shelf = baseline.parts.find((part) => part.id === "cab-cutout-summary-shelf");
  assert.ok(shelf);
  const panelGeometry = {
    schemaVersion: 1, widthMm: shelf.width, lengthMm: shelf.length, thicknessMm: shelf.thickness,
    outerEdgeBanding: shelf.edgeBanding,
    cutouts: [{ id: "sink-opening", xMm: 100, yMm: 100, widthMm: 200, lengthMm: 150,
      edgeBanding: { top: true, bottom: false, left: true, right: false } }]
  };
  const profiled = calculateCabinetProjectProduction({
    schemaVersion: 1, furniture: [request], panelCutouts: [{ partId: shelf.id, geometry: panelGeometry }]
  });
  const before = calculateProjectMaterialConsumptionSummary(baseline)[0];
  const after = calculateProjectMaterialConsumptionSummary(profiled)[0];
  assert.equal(after.partLineCount, before.partLineCount);
  assert.equal(after.totalQuantity, before.totalQuantity);
  assert.equal(Number((before.panelAreaM2 - after.panelAreaM2).toFixed(6)), 0.06);
  assert.equal(Number((before.volumeM3 - after.volumeM3).toFixed(9)), 0.00108);
  assert.equal(after.edgeBanding.widthEdgesLengthMm - before.edgeBanding.widthEdgesLengthMm, 400);
  assert.equal(after.edgeBanding.lengthEdgesLengthMm - before.edgeBanding.lengthEdgesLengthMm, 300);
  assert.equal(after.edgeBanding.totalLengthMm - before.edgeBanding.totalLengthMm, 700);
  assert.equal(after.edgeBanding.edgeCount - before.edgeBanding.edgeCount, 4);
});

test("malformed kesit ölçüsü veya dış kenar bandı Part tüketiminde reddedilir", () => {
  const request = createRequest("cab-cutout-invalid-summary");
  const baseline = createProject([request]);
  const part = baseline.parts.find((entry) => entry.id === "cab-cutout-invalid-summary-top");
  assert.ok(part);
  const panelGeometry = { schemaVersion: 1, widthMm: part.width, lengthMm: part.length,
    thicknessMm: part.thickness, outerEdgeBanding: part.edgeBanding, cutouts: [] };
  const profiled = calculateCabinetProjectProduction({
    schemaVersion: 1, furniture: [request], panelCutouts: [{ partId: part.id, geometry: panelGeometry }]
  });
  assert.throws(() => calculateProjectMaterialConsumptionSummary({
    ...profiled,
    parts: profiled.parts.map((entry) => entry.id === part.id
      ? { ...entry, panelGeometry: { ...entry.panelGeometry, widthMm: entry.panelGeometry.widthMm - 1 } }
      : entry)
  }), /ölçüleri üretim parçasıyla eşleşmelidir/);
  assert.throws(() => calculateProjectMaterialConsumptionSummary({
    ...profiled,
    parts: profiled.parts.map((entry) => entry.id === part.id
      ? { ...entry, panelGeometry: { ...entry.panelGeometry, outerEdgeBanding: { ...noBanding, top: true } } }
      : entry)
  }), /dış kenar bantlaması üretim parçasıyla eşleşmelidir/);
});


test("donanım BOM özeti hardwareId ve özgün birime göre gruplanır; kesirli miktarı ve kaynak izini korur", () => {
  const production = {
    ...createProject([createRequest("cab-hardware-a"), createRequest("cab-hardware-b")]),
    hardwareItems: []
  };
  const partA = production.parts.find((part) => part.furnitureId === "cab-hardware-a").id;
  const partB = production.parts.find((part) => part.furnitureId === "cab-hardware-b").id;
  production.hardwareItems = [
    { id: "bom-1", furnitureId: "cab-hardware-a", hardwareId: "hinge-110", name: "Menteşe", quantity: 0.1, unit: "adet", sourceReference: "catalog-A", sourcePartIds: [partA] },
    { id: "bom-2", furnitureId: "cab-hardware-a", hardwareId: "hinge-110", name: "Menteşe", quantity: 0.2, unit: "adet", sourceReference: "catalog-B", sourcePartIds: [partA] },
    { id: "bom-3", furnitureId: "cab-hardware-b", hardwareId: "hinge-110", name: "Menteşe", quantity: 2.5, unit: "adet", sourceReference: "catalog-A", sourcePartIds: [partB] },
    { id: "bom-4", furnitureId: "cab-hardware-b", hardwareId: "hinge-110", name: "Menteşe", quantity: 1.5, unit: "takım" }
  ];

  const summaries = calculateProjectHardwareConsumptionSummary(production);

  assert.deepEqual(summaries, [
    {
      hardwareId: "hinge-110",
      name: "Menteşe",
      unit: "adet",
      lineCount: 3,
      totalQuantity: 2.8,
      furnitureCount: 2,
      furnitureIds: ["cab-hardware-a", "cab-hardware-b"],
      sourcePartIds: [partA, partB].sort(),
      sourceReferences: ["catalog-A", "catalog-B"]
    },
    {
      hardwareId: "hinge-110",
      name: "Menteşe",
      unit: "takım",
      lineCount: 1,
      totalQuantity: 1.5,
      furnitureCount: 1,
      furnitureIds: ["cab-hardware-b"]
    }
  ]);
  assert.equal("price" in summaries[0], false);
  assert.deepEqual(summaries[0].sourcePartIds, [partA, partB].sort());
  assert.equal("sourcePartIds" in summaries[1], false);
});

test("donanım olmayan eski projeler boş özet döndürür", () => {
  assert.deepEqual(
    calculateProjectHardwareConsumptionSummary(createProject([createRequest("cab-legacy-hardware")])),
    []
  );
  assert.deepEqual(calculateProjectHardwareConsumptionSummary(createProject([])), []);
});

test("geçersiz donanım ilişkisi, miktarı, birimi, kimliği veya satır alanı reddedilir", () => {
  const production = createProject([createRequest("cab-hardware-invalid-summary"), createRequest("cab-hardware-other-summary")]);
  const sameFurniturePartIds = production.parts.filter((part) => part.furnitureId === "cab-hardware-invalid-summary")
    .map((part) => part.id).sort();
  const otherFurniturePartId = production.parts.find((part) => part.furnitureId === "cab-hardware-other-summary").id;
  const base = {
    id: "bom-invalid",
    furnitureId: "cab-hardware-invalid-summary",
    hardwareId: "hinge-110",
    name: "Menteşe",
    quantity: 1,
    unit: "adet"
  };
  const invalidItems = [
    { ...base, furnitureId: "missing-furniture" },
    { ...base, quantity: 0 },
    { ...base, quantity: Number.POSITIVE_INFINITY },
    { ...base, unit: " " },
    { ...base, id: " " },
    { ...base, sourceReference: " " },
    { ...base, unexpected: true },
    { ...base, sourcePartIds: [] },
    { ...base, sourcePartIds: ["missing-part"] },
    { ...base, sourcePartIds: [otherFurniturePartId] },
    { ...base, sourcePartIds: [sameFurniturePartIds[1], sameFurniturePartIds[0]] }
  ];

  for (const item of invalidItems) {
    assert.throws(
      () => calculateProjectHardwareConsumptionSummary({ ...production, hardwareItems: [item] })
    );
  }
  assert.throws(
    () => calculateProjectHardwareConsumptionSummary({ ...production, hardwareItems: {} }),
    /donanım kalemleri bir liste olmalıdır/
  );
});

test("yinelenen BOM kimliği, çakışan donanım adı ve güvenli aralığı aşan toplam reddedilir", () => {
  const production = createProject([createRequest("cab-hardware-duplicate-summary")]);
  const base = {
    id: "bom-duplicate",
    furnitureId: "cab-hardware-duplicate-summary",
    hardwareId: "hinge-110",
    name: "Menteşe",
    quantity: 1,
    unit: "adet"
  };

  assert.throws(
    () => calculateProjectHardwareConsumptionSummary({
      ...production,
      hardwareItems: [base, { ...base, hardwareId: "screw-4x30" }]
    }),
    /yinelenen donanım kalemi kimliği/
  );
  assert.throws(
    () => calculateProjectHardwareConsumptionSummary({
      ...production,
      hardwareItems: [base, { ...base, id: "bom-other", name: "Farklı ad" }]
    }),
    /ad tutarlı olmalıdır/
  );
  assert.throws(
    () => calculateProjectHardwareConsumptionSummary({
      ...production,
      hardwareItems: [
        { ...base, quantity: Number.MAX_SAFE_INTEGER },
        { ...base, id: "bom-overflow", quantity: 1 }
      ]
    }),
    /güvenli sayısal aralık/
  );
});


test("aynı katalog kimliği farklı normalleştirilmiş adla doğrudan özete verilirse reddedilir", () => {
  const production = createProject([
    createRequest("cab-material-summary-name-a"),
    createRequest("cab-material-summary-name-b")
  ]);
  const inconsistent = {
    ...production,
    parts: production.parts.map((part) =>
      part.furnitureId === "cab-material-summary-name-b" && part.materialId === "mdf-18"
        ? { ...part, material: "Different MDF" }
        : part
    )
  };

  assert.throws(
    () => calculateProjectMaterialConsumptionSummary(inconsistent),
    /mdf-18 katalog kimliği farklı malzeme adlarıyla/
  );
});


test("mixed-family material summary groups repeated catalogue IDs by thickness and preserves quantity-weighted geometry", () => {
  const sharedMaterials = [
    { id: "shared-mdf", name: "MDF Lam", category: "panel", thicknessesMm: [8, 18], unit: "mm" }
  ];
  const cabinet = createRequest("cabinet-dom110", {
    panelThicknessMm: 18,
    materialId: "shared-mdf",
    material: "MDF Lam",
    shelfCount: 2,
    edgeBanding: {
      top: { top: true, bottom: true },
      shelf: { left: true }
    }
  });
  cabinet.materials = sharedMaterials;

  const bookshelfEdgeBandingByGroup = Object.fromEntries(
    BOOKSHELF_PANEL_GROUPS.map((group) => [
      group,
      { ...noBanding, ...(group === "shelf" ? { left: true } : {}) }
    ])
  );
  const bookshelf = {
    schemaVersion: 1,
    family: "bookshelf",
    furniture: {
      id: "bookshelf-dom110",
      widthMm: 800,
      heightMm: 2000,
      depthMm: 300,
      material: "MDF Lam",
      materialId: "shared-mdf"
    },
    profile: {
      panelThicknessMm: 8,
      carcassStyle: "between-sides",
      backPanel: { enabled: false },
      shelfCount: 3,
      edgeBandingByGroup: bookshelfEdgeBandingByGroup
    },
    materials: sharedMaterials
  };

  const production = createProject([cabinet, bookshelf]);
  const summaries = calculateProjectMaterialConsumptionSummary(production);

  assert.deepEqual(
    summaries.map(({ materialId, thicknessMm }) => [materialId, thicknessMm]),
    [["shared-mdf", 8], ["shared-mdf", 18]]
  );
  assert.deepEqual(
    summaries.map(({ partLineCount, totalQuantity, furnitureIds }) => ({
      partLineCount,
      totalQuantity,
      furnitureIds
    })),
    [
      { partLineCount: 5, totalQuantity: 7, furnitureIds: ["bookshelf-dom110"] },
      { partLineCount: 5, totalQuantity: 6, furnitureIds: ["cabinet-dom110"] }
    ]
  );

  const expectedByMaterialAndThickness = new Map();
  for (const part of production.parts) {
    const key = JSON.stringify([part.materialId ?? null, part.material, part.thickness]);
    let group = expectedByMaterialAndThickness.get(key);
    if (group === undefined) {
      group = {
        material: part.material,
        materialId: part.materialId,
        thicknessMm: part.thickness,
        partLineCount: 0,
        totalQuantity: 0,
        areaMm2: 0,
        volumeMm3: 0,
        widthEdgesLengthMm: 0,
        lengthEdgesLengthMm: 0,
        edgeCount: 0,
        partIds: new Set(),
        furnitureIds: new Set()
      };
      expectedByMaterialAndThickness.set(key, group);
    }
    const widthEdgeCount = Number(part.edgeBanding.top) + Number(part.edgeBanding.bottom);
    const lengthEdgeCount = Number(part.edgeBanding.left) + Number(part.edgeBanding.right);
    group.partLineCount += 1;
    group.totalQuantity += part.quantity;
    group.areaMm2 += part.width * part.length * part.quantity;
    group.volumeMm3 += part.width * part.length * part.thickness * part.quantity;
    group.widthEdgesLengthMm += part.width * widthEdgeCount * part.quantity;
    group.lengthEdgesLengthMm += part.length * lengthEdgeCount * part.quantity;
    group.edgeCount += (widthEdgeCount + lengthEdgeCount) * part.quantity;
    group.partIds.add(part.id);
    group.furnitureIds.add(part.furnitureId);
  }

  const roundTo = (value, places) => {
    const factor = 10 ** places;
    return Math.round(value * factor + Number.EPSILON * factor) / factor;
  };
  const expectedSummaries = [...expectedByMaterialAndThickness.values()]
    .sort((a, b) =>
      a.material.localeCompare(b.material, "tr") ||
      (a.materialId ?? "").localeCompare(b.materialId ?? "") ||
      a.thicknessMm - b.thicknessMm
    )
    .map((group) => ({
      material: group.material,
      materialId: group.materialId,
      thicknessMm: group.thicknessMm,
      partLineCount: group.partLineCount,
      totalQuantity: group.totalQuantity,
      partIds: [...group.partIds].sort(),
      furnitureIds: [...group.furnitureIds].sort(),
      panelAreaM2: roundTo(group.areaMm2 / 1_000_000, 6),
      volumeM3: roundTo(group.volumeMm3 / 1_000_000_000, 9),
      edgeBanding: {
        widthEdgesLengthMm: roundTo(group.widthEdgesLengthMm, 1),
        lengthEdgesLengthMm: roundTo(group.lengthEdgesLengthMm, 1),
        totalLengthMm: roundTo(group.widthEdgesLengthMm + group.lengthEdgesLengthMm, 1),
        edgeCount: group.edgeCount
      }
    }));

  assert.deepEqual(summaries, expectedSummaries);
  assert.equal(
    summaries.reduce((total, group) => total + group.totalQuantity, 0),
    production.parts.reduce((total, part) => total + part.quantity, 0)
  );
});


test("DOM-127b donanım BOM satır izi her satırın miktarını ve açık Part snapshot bağlantılarını korur; gruplu maliyet toplamını değiştirmez", () => {
  const production = createProject([
    createRequest("cab-hardware-trace-a", { shelfCount: 1 }),
    createRequest("cab-hardware-trace-b")
  ]);
  const partA1 = production.parts.find((part) => part.furnitureId === "cab-hardware-trace-a" && part.id.endsWith("left-side")).id;
  const partA2 = production.parts.find((part) => part.furnitureId === "cab-hardware-trace-a" && part.id.endsWith("right-side")).id;
  const partB1 = production.parts.find((part) => part.furnitureId === "cab-hardware-trace-b" && part.id.endsWith("top")).id;
  const partSnapshot = (partId) => {
    const part = production.parts.find((entry) => entry.id === partId);
    return {
      partId: part.id,
      name: part.name,
      quantity: part.quantity,
      material: part.material,
      ...(part.materialId === undefined ? {} : { materialId: part.materialId }),
      widthMm: part.width,
      lengthMm: part.length,
      thicknessMm: part.thickness
    };
  };
  production.hardwareItems = [
    { id: "bom-trace-a1", furnitureId: "cab-hardware-trace-a", hardwareId: "hinge-110", name: "Menteşe", quantity: 2.5, unit: "adet", sourceReference: "catalog:hinge-a", sourcePartIds: [partA1, partA2].sort() },
    { id: "bom-trace-a2", furnitureId: "cab-hardware-trace-a", hardwareId: "hinge-110", name: "Menteşe", quantity: 0.25, unit: "adet", sourcePartIds: [partA2] },
    { id: "bom-trace-b1", furnitureId: "cab-hardware-trace-b", hardwareId: "hinge-110", name: "Menteşe", quantity: 3, unit: "adet", sourceReference: "catalog:hinge-b", sourcePartIds: [partB1] },
    { id: "bom-trace-b2", furnitureId: "cab-hardware-trace-b", hardwareId: "rail-set", name: "Ray takımı", quantity: 1.5, unit: "takım", sourceReference: "catalog:rail" }
  ];
  const before = JSON.stringify(production);
  const groupedBefore = calculateProjectHardwareConsumptionSummary(production);
  const trace = calculateProjectHardwareBomTrace(production);

  assert.deepEqual(trace, [
    {
      bomRowId: "bom-trace-a1",
      furnitureId: "cab-hardware-trace-a",
      hardwareId: "hinge-110",
      name: "Menteşe",
      bomQuantity: 2.5,
      unit: "adet",
      sourceReference: "catalog:hinge-a",
      sourceParts: [partSnapshot(partA1), partSnapshot(partA2)]
    },
    {
      bomRowId: "bom-trace-a2",
      furnitureId: "cab-hardware-trace-a",
      hardwareId: "hinge-110",
      name: "Menteşe",
      bomQuantity: 0.25,
      unit: "adet",
      sourceParts: [partSnapshot(partA2)]
    },
    {
      bomRowId: "bom-trace-b1",
      furnitureId: "cab-hardware-trace-b",
      hardwareId: "hinge-110",
      name: "Menteşe",
      bomQuantity: 3,
      unit: "adet",
      sourceReference: "catalog:hinge-b",
      sourceParts: [partSnapshot(partB1)]
    },
    {
      bomRowId: "bom-trace-b2",
      furnitureId: "cab-hardware-trace-b",
      hardwareId: "rail-set",
      name: "Ray takımı",
      bomQuantity: 1.5,
      unit: "takım",
      sourceReference: "catalog:rail"
    }
  ]);
  assert.equal("sourceParts" in trace[3], false);
  assert.deepEqual(calculateProjectHardwareConsumptionSummary(production), groupedBefore);
  assert.equal(groupedBefore[0].totalQuantity, 5.75);
  assert.equal(groupedBefore[0].lineCount, 3);
  assert.deepEqual(groupedBefore[0].sourcePartIds, [partA1, partA2, partB1].sort());
  assert.deepEqual(groupedBefore[0].sourceReferences, ["catalog:hinge-a", "catalog:hinge-b"]);
  assert.equal(JSON.stringify(production), before);
});

test("DOM-127b donanım BOM izi legacy projelerde boş ve geçersiz Part eşleşmelerinde fail-closed olur", () => {
  assert.deepEqual(calculateProjectHardwareBomTrace(createProject([createRequest("cab-hardware-trace-legacy")])), []);
  const production = createProject([
    createRequest("cab-hardware-trace-invalid-a"),
    createRequest("cab-hardware-trace-invalid-b")
  ]);
  const foreignPartId = production.parts.find((part) => part.furnitureId === "cab-hardware-trace-invalid-b").id;
  production.hardwareItems = [
    { id: "bom-trace-invalid", furnitureId: "cab-hardware-trace-invalid-a", hardwareId: "hinge", name: "Menteşe", quantity: 1, unit: "adet", sourcePartIds: [foreignPartId] }
  ];
  assert.throws(() => calculateProjectHardwareBomTrace(production), /farklı mobilyaya bağlı/);
  production.hardwareItems[0].sourcePartIds = ["missing-part-id"];
  assert.throws(() => calculateProjectHardwareBomTrace(production), /bulunamadı/);
});


test("DOM-310 hardwareItems accessor is rejected without invoking its getter", () => {
  const production = createProject([createRequest("cab-dom310-root-accessor")]);
  let getterCalls = 0;
  Object.defineProperty(production, "hardwareItems", {
    configurable: true,
    enumerable: true,
    get() {
      getterCalls += 1;
      return [];
    }
  });

  assert.throws(
    () => calculateProjectHardwareConsumptionSummary(production),
    /own enumerable data property/
  );
  assert.equal(getterCalls, 0);
});

test("DOM-310 hardware BOM row accessors are rejected by both summary and trace", () => {
  const production = createProject([createRequest("cab-dom310-row-accessor")]);
  let getterCalls = 0;
  const item = {
    id: "bom-dom310-accessor",
    furnitureId: "cab-dom310-row-accessor",
    hardwareId: "hinge-110",
    name: "Menteşe",
    unit: "adet"
  };
  Object.defineProperty(item, "quantity", {
    configurable: true,
    enumerable: true,
    get() {
      getterCalls += 1;
      return 1;
    }
  });
  production.hardwareItems = [item];

  assert.throws(
    () => calculateProjectHardwareConsumptionSummary(production),
    /own enumerable data property/
  );
  assert.throws(
    () => calculateProjectHardwareBomTrace(production),
    /own enumerable data property/
  );
  assert.equal(getterCalls, 0);
});

test("DOM-310 sparse hardware BOM arrays fail closed", () => {
  const production = createProject([createRequest("cab-dom310-sparse")]);
  const items = new Array(1);
  production.hardwareItems = items;

  assert.throws(
    () => calculateProjectHardwareConsumptionSummary(production),
    /yoğun ve ek özelliksiz/
  );
});

test("DOM-310 nested sourcePartIds accessors are rejected without invocation", () => {
  const production = createProject([createRequest("cab-dom310-nested-accessor")]);
  const partId = production.parts[0].id;
  let getterCalls = 0;
  const sourcePartIds = [partId];
  Object.defineProperty(sourcePartIds, "0", {
    configurable: true,
    enumerable: true,
    get() {
      getterCalls += 1;
      return partId;
    }
  });
  production.hardwareItems = [{
    id: "bom-dom310-nested-accessor",
    furnitureId: "cab-dom310-nested-accessor",
    hardwareId: "hinge-110",
    name: "Menteşe",
    quantity: 1,
    unit: "adet",
    sourcePartIds
  }];

  assert.throws(
    () => calculateProjectHardwareConsumptionSummary(production),
    /own enumerable data property/
  );
  assert.equal(getterCalls, 0);
});

test("DOM-310 hardware BOM proxy reflection failures are contained", () => {
  const production = createProject([createRequest("cab-dom310-proxy")]);
  const item = {
    id: "bom-dom310-proxy",
    furnitureId: "cab-dom310-proxy",
    hardwareId: "hinge-110",
    name: "Menteşe",
    quantity: 1,
    unit: "adet"
  };
  production.hardwareItems = new Proxy([item], {
    ownKeys() {
      throw new Error("BOM reflection trap");
    }
  });

  let thrown;
  try {
    calculateProjectHardwareConsumptionSummary(production);
  } catch (error) {
    thrown = error;
  }
  assert.ok(thrown instanceof Error);
  assert.match(thrown.message, /Proje donanım kalemleri güvenli biçimde incelenemedi/);
  assert.equal(thrown.message.includes("BOM reflection trap"), false);
});

test("DOM-384 sparse/accessor-backed envelope, furniture, Part and nested inputs are rejected by material summaries without executing getters", () => {
  const baseline = createProject([createRequest("cab-dom384", { edgeBanding: { leftSide: { top: true } } })]);
  const summariesBefore = calculateProjectMaterialConsumptionSummary(baseline);
  assert.deepEqual(calculateProjectMaterialConsumptionSummary(structuredClone(baseline)), summariesBefore);
  assert.ok(summariesBefore[0].thicknessMm === 18 && summariesBefore[0].totalQuantity >= 1);

  let getterRuns = 0;
  const accessor = (target, key, value) => {
    Object.defineProperty(target, key, {
      configurable: true,
      enumerable: true,
      get() {
        getterRuns += 1;
        return value;
      }
    });
    return target;
  };
  const secret = "DOM-384 reflection secret";
  const hostileProxy = (value) => new Proxy(value, {
    getOwnPropertyDescriptor() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); },
    get() { throw new Error(secret); }
  });

  const cases = [
    (production) => accessor(production, "schemaVersion", 1),
    (production) => accessor(production.furniture[0], "furnitureId", production.furniture[0].furnitureId),
    (production) => {
      const parts = [production.parts[0]];
      accessor(parts, "0", production.parts[0]);
      production.parts = parts;
      return production;
    },
    (production) => {
      const parts = [production.parts[0]];
      parts.length = 2;
      production.parts = parts;
      return production;
    },
    (production) => { production.parts.extra = 1; return production; },
    (production) => accessor(production.parts[0], "width", production.parts[0].width),
    (production) => accessor(production.parts[0], "materialId", "mdf-18"),
    (production) => accessor(production.parts[0], "quantity", production.parts[0].quantity),
    (production) => accessor(production.parts[0].edgeBanding, "top", true),
    (production) => {
      const entry = { edgeBandingId: "band-1", unit: "mm" };
      accessor(entry, "unit", "mm");
      production.parts[0].edgeBandingByEdge = { top: entry };
      return production;
    },
    (production) => {
      class PartRecord {}
      const record = new PartRecord();
      Object.assign(record, production.parts[0]);
      production.parts[0] = record;
      return production;
    },
    (production) => { production.parts[0][Symbol("dom384")] = 1; return production; },
    (production) => {
      const part = { ...production.parts[0] };
      Object.defineProperty(part, "quantity", { configurable: true, enumerable: false, value: part.quantity });
      production.parts[0] = part;
      return production;
    },
    (production) => { production.parts[0] = hostileProxy(production.parts[0]); return production; },
    () => hostileProxy(structuredClone(baseline))
  ];

  for (const mutate of cases) {
    getterRuns = 0;
    const hostile = mutate(structuredClone(baseline));
    let thrown;
    try {
      calculateProjectMaterialConsumptionSummary(hostile);
    } catch (error) {
      thrown = error;
    }
    assert.ok(thrown instanceof Error, "hostile input must throw");
    assert.equal(thrown.message.includes(secret), false);
    assert.equal(getterRuns, 0);
    assert.throws(() => calculateProjectEdgeBandingConsumptionSummary(hostile));
    assert.equal(getterRuns, 0);
  }
});

test("DOM-384 panel-geometry and hardware-trace Part snapshots reject accessor inputs without executing getters", () => {
  const request = createRequest("cab-dom384-cutout", { shelfCount: 1 });
  request.profile.edgeBandingByGroup.shelf = { ...noBanding, left: true };
  const baseline = createProject([request]);
  const shelf = baseline.parts.find((part) => part.id === "cab-dom384-cutout-shelf");
  assert.ok(shelf);
  const panelGeometry = {
    schemaVersion: 1, widthMm: shelf.width, lengthMm: shelf.length, thicknessMm: shelf.thickness,
    outerEdgeBanding: shelf.edgeBanding,
    cutouts: [{ id: "dom384-opening", xMm: 10, yMm: 10, widthMm: 100, lengthMm: 80,
      edgeBanding: { top: true, bottom: false, left: true, right: false } }]
  };
  const profiled = calculateCabinetProjectProduction({
    schemaVersion: 1, furniture: [request], panelCutouts: [{ partId: shelf.id, geometry: panelGeometry }]
  });
  const denseBefore = calculateProjectMaterialConsumptionSummary(profiled);
  assert.deepEqual(calculateProjectMaterialConsumptionSummary(structuredClone(profiled)), denseBefore);

  let getterRuns = 0;
  const accessor = (target, key, value) => Object.defineProperty(target, key, {
    configurable: true,
    enumerable: true,
    get() {
      getterRuns += 1;
      return value;
    }
  });

  const geometryHostile = structuredClone(profiled);
  const geometryPart = geometryHostile.parts.find((part) => part.id === shelf.id);
  accessor(geometryPart.panelGeometry, "widthMm", geometryPart.panelGeometry.widthMm);
  assert.throws(() => calculateProjectMaterialConsumptionSummary(geometryHostile));
  assert.equal(getterRuns, 0);

  const cutoutHostile = structuredClone(profiled);
  const cutoutPart = cutoutHostile.parts.find((part) => part.id === shelf.id);
  accessor(cutoutPart.panelGeometry.cutouts[0], "xMm", cutoutPart.panelGeometry.cutouts[0].xMm);
  assert.throws(() => calculateProjectMaterialConsumptionSummary(cutoutHostile));
  assert.equal(getterRuns, 0);

  const traced = structuredClone(baseline);
  const linkedId = traced.parts[0].id;
  traced.hardwareItems = [{
    id: "bom-dom384", furnitureId: "cab-dom384-cutout", hardwareId: "hinge-110",
    name: "Menteşe", quantity: 2, unit: "adet", sourcePartIds: [linkedId]
  }];
  const traceBefore = calculateProjectHardwareBomTrace(traced);
  assert.equal(traceBefore[0].sourceParts[0].partId, linkedId);
  assert.equal(traceBefore[0].bomQuantity, 2);
  const partName = traced.parts[0].name;
  accessor(traced.parts[0], "name", partName);
  assert.throws(() => calculateProjectHardwareBomTrace(traced));
  assert.equal(getterRuns, 0);
});

test("DOM-400 revoked production envelope is mapped to a registered diagnostic in hardware consumption and trace without leaking reflection failures", () => {
  const production = createProject([createRequest("cab-dom400")]);
  const partId = production.parts[0].id;
  production.hardwareItems = [{
    id: "bom-dom400",
    furnitureId: "cab-dom400",
    hardwareId: "hinge-110",
    name: "Menteşe",
    quantity: 2,
    unit: "adet",
    sourcePartIds: [partId]
  }];
  const productionBefore = JSON.stringify(production);

  assert.deepEqual(calculateProjectHardwareConsumptionSummary(production), [{
    hardwareId: "hinge-110",
    name: "Menteşe",
    unit: "adet",
    lineCount: 1,
    totalQuantity: 2,
    furnitureCount: 1,
    furnitureIds: ["cab-dom400"],
    sourcePartIds: [partId]
  }]);
  const trace = calculateProjectHardwareBomTrace(production);
  assert.equal(trace[0].bomRowId, "bom-dom400");
  assert.equal(trace[0].bomQuantity, 2);
  assert.equal(trace[0].unit, "adet");
  assert.equal(trace[0].sourceParts[0].partId, partId);
  assert.equal(trace[0].sourceParts[0].thicknessMm, 18);
  assert.equal(JSON.stringify(production), productionBefore);

  const secret = "DOM-400 reflection secret";
  const revoked = (value) => {
    const { proxy, revoke } = Proxy.revocable(value, {});
    revoke();
    return proxy;
  };
  const hostileEnvelopes = [
    revoked(structuredClone(production)),
    new Proxy(structuredClone(production), {
      getPrototypeOf() { throw new Error(secret); }
    })
  ];
  for (const hostile of hostileEnvelopes) {
    for (const calculate of [calculateProjectHardwareConsumptionSummary, calculateProjectHardwareBomTrace]) {
      let thrown;
      try {
        calculate(hostile);
      } catch (error) {
        thrown = error;
      }
      assert.ok(thrown instanceof Error, "hostile envelope must throw a registered validation error");
      assert.equal(thrown.message, "Proje üretim sonucu güvenli biçimde incelenemedi.");
      assert.equal(thrown.message.includes(secret), false);
      assert.equal(thrown.message.includes("IsArray"), false);
      assert.equal(thrown.message.includes("revoked"), false);
    }
  }

  const nestedHardwareItems = structuredClone(production);
  nestedHardwareItems.hardwareItems = revoked(nestedHardwareItems.hardwareItems);
  assert.throws(
    () => calculateProjectHardwareConsumptionSummary(nestedHardwareItems),
    /Proje donanım kalemleri güvenli biçimde incelenemedi\./
  );
  const nestedSourcePartIds = structuredClone(production);
  nestedSourcePartIds.hardwareItems[0].sourcePartIds = revoked(nestedSourcePartIds.hardwareItems[0].sourcePartIds);
  assert.throws(
    () => calculateProjectHardwareConsumptionSummary(nestedSourcePartIds),
    /kaynak Part ID listesi güvenli biçimde incelenemedi\./
  );
  assert.equal(JSON.stringify(production), productionBefore);
});
