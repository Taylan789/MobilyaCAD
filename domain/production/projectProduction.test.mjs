import assert from "node:assert/strict";
import test from "node:test";
import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import {
  calculateCabinetProjectProduction,
  calculateCabinetProjectProductionWithDiagnostics
} from "./projectProduction.ts";
import { BOOKSHELF_PANEL_GROUPS } from "./bookshelfConstruction.ts";
import {
  calculateProjectHardwareBomTrace,
  calculateProjectMaterialConsumptionSummary
} from "./projectMaterialSummary.ts";
import { compareProjectPartSnapshots, createProjectPartSnapshot, validateProjectPartSnapshot } from "./projectPartSnapshot.ts";
import { createSafeValidationError } from "./safeThrownMessage.ts";

const materials = [
  { id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" },
  { id: "mdf-8", name: "MDF Lam 8", category: "panel", thicknessesMm: [8], unit: "mm" }
];
const noBanding = { top: false, bottom: false, left: false, right: false };

function createTvUnitRequest(id, overrides = {}) {
  return {
    ...createRequest(id, overrides),
    family: "tv-unit",
    mounting: "floor-standing"
  };
}

function createBathroomVanityRequest(id, overrides = {}) {
  return {
    ...createRequest(id, overrides),
    family: "bathroom-vanity"
  };
}

function createRequest(id, overrides = {}) {
  const edgeBandingByGroup = Object.fromEntries(
    BODY_PANEL_GROUPS.map((group) => [group, { ...noBanding }])
  );
  return {
    schemaVersion: 1,
    furniture: {
      id,
      widthMm: 800,
      heightMm: 720,
      depthMm: 560,
      material: "Legacy MDF",
      ...overrides.furniture
    },
    profile: {
      panelThicknessMm: 18,
      carcassStyle: "between-sides",
      backPanel: { enabled: false },
      shelfCount: 0,
      doors: { enabled: false, count: 0 },
      edgeBandingByGroup,
      ...overrides.profile
    },
    materials
  };
}

test("birden fazla mobilyanın parçalarını kimlik ve quantity kaybetmeden birleştirir", () => {
  const first = createRequest("cab-1", { profile: { shelfCount: 2 } });
  const second = createRequest("cab-2", { profile: { shelfCount: 1 } });
  const before = JSON.stringify([first, second]);

  const result = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [first, second]
  });

  assert.equal(result.schemaVersion, 1);
  assert.deepEqual(result.furniture.map((item) => item.furnitureId), ["cab-1", "cab-2"]);
  assert.deepEqual(result.furniture[0].innerDimensionsMm, {
    width: 764,
    height: 720,
    depth: 542
  });
  assert.deepEqual(result.parts.map((part) => part.id), [
    "cab-1-left-side",
    "cab-1-right-side",
    "cab-1-top",
    "cab-1-bottom",
    "cab-1-shelf",
    "cab-2-left-side",
    "cab-2-right-side",
    "cab-2-top",
    "cab-2-bottom",
    "cab-2-shelf"
  ]);
  assert.deepEqual(result.parts.map((part) => part.furnitureId), [
    "cab-1", "cab-1", "cab-1", "cab-1", "cab-1",
    "cab-2", "cab-2", "cab-2", "cab-2", "cab-2"
  ]);
  assert.equal(result.parts.find((part) => part.id === "cab-1-shelf")?.quantity, 2);
  assert.equal(result.parts.find((part) => part.id === "cab-2-shelf")?.quantity, 1);
  assert.equal(result.parts[0].material, "Legacy MDF");
  assert.equal(JSON.stringify([first, second]), before);
});

test("boş proje geçerli boş üretim sonucu döndürür", () => {
  assert.deepEqual(
    calculateCabinetProjectProduction({ schemaVersion: 1, furniture: [] }),
    { schemaVersion: 1, furniture: [], parts: [] }
  );
});

test("yinelenen mobilya kimliği parça kimlikleri çakışmadan önce reddedilir", () => {
  assert.throws(
    () => calculateCabinetProjectProduction({
      schemaVersion: 1,
      furniture: [createRequest("cab-1"), createRequest("cab-1")]
    }),
    /yinelenen mobilya kimliği/
  );
});

test("desteklenmeyen şema ve mobilya listesi olmayan istek reddedilir", () => {
  assert.throws(
    () => calculateCabinetProjectProduction({ schemaVersion: 2, furniture: [] }),
    /şema sürümü/
  );
  assert.throws(
    () => calculateCabinetProjectProduction({ schemaVersion: 1, furniture: {} }),
    /bir liste olmalıdır/
  );
});

test("bozuk mobilya kimliği ve geçersiz konstrüksiyon girdisi reddedilir", () => {
  assert.throws(
    () => calculateCabinetProjectProduction({
      schemaVersion: 1,
      furniture: [{ schemaVersion: 1, furniture: { id: " " } }]
    }),
    /mobilya kimliği geçersiz/
  );
  assert.throws(
    () => calculateCabinetProjectProduction({
      schemaVersion: 1,
      furniture: [createRequest("cab-invalid", { furniture: { widthMm: 0 } })]
    }),
    /Dolap genişliği/
  );
});


const drawerPanelGroups = ["sidePanels", "frontBackPanels", "bottomPanel", "visibleFrontPanel"];
const drawerMaterials = [
  { id: "mdf-16", name: "MDF Lam 16", category: "panel", thicknessesMm: [16], unit: "mm" },
  { id: "mdf-8", name: "MDF Lam 8", category: "panel", thicknessesMm: [8], unit: "mm" },
  { id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" }
];

function createDrawerRequest(furnitureId, drawerGroupId, overrides = {}) {
  const edgeBanding = Object.fromEntries(
    drawerPanelGroups.map((group) => [group, { ...noBanding }])
  );
  edgeBanding.sidePanels = { ...noBanding, top: true };

  const grainDirection = {
    sidePanels: "length",
    frontBackPanels: "width",
    bottomPanel: "none",
    visibleFrontPanel: "length"
  };

  return {
    schemaVersion: 1,
    furniture: { id: furnitureId },
    drawerGroup: { id: drawerGroupId },
    spec: {
      outerWidth: 500,
      sideHeight: 140,
      outerDepth: 450,
      sideThickness: 16,
      frontBackThickness: 16,
      bottomThickness: 8,
      visibleFrontWidth: 520,
      visibleFrontHeight: 180,
      visibleFrontThickness: 18,
      quantity: 2,
      material: "Legacy MDF",
      panelMaterialIds: {
        sidePanels: "mdf-16",
        frontBackPanels: "mdf-16",
        bottomPanel: "mdf-8",
        visibleFrontPanel: "mdf-18"
      },
      bottomFit: "between-sides-and-front-back",
      edgeBanding,
      grainDirection,
      ...overrides.spec
    },
    materials: overrides.materials ?? drawerMaterials,
    ...overrides.root
  };
}

test("gövde ve çekmece kutusu parçalarını tek proje listesinde izlenebilir biçimde birleştirir", () => {
  const cabinet = createRequest("cab-1");
  const drawer = createDrawerRequest("cab-1", "drawer-1");
  const before = JSON.stringify({ cabinet, drawer });

  const result = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [cabinet],
    drawerBoxes: [drawer]
  });

  assert.equal(result.furniture.length, 1);
  assert.deepEqual(result.drawerGroups, [{
    furnitureId: "cab-1",
    drawerGroupId: "drawer-1",
    innerWidthMm: 468,
    bottomLengthMm: 418
  }]);
  assert.equal(result.parts.length, 8);
  assert.deepEqual(result.parts.slice(-4).map((part) => part.id), [
    "cab-1-drawer-1-side-panels",
    "cab-1-drawer-1-front-back-panels",
    "cab-1-drawer-1-bottom-panel",
    "cab-1-drawer-1-visible-front-panel"
  ]);
  assert.deepEqual(result.parts.slice(-4).map((part) => part.quantity), [4, 4, 2, 2]);
  assert.deepEqual(result.parts.slice(-4).map((part) => part.materialId), [
    "mdf-16", "mdf-16", "mdf-8", "mdf-18"
  ]);
  assert.equal(result.parts[4].drawerGroupId, "drawer-1");
  assert.equal(result.parts[4].grainDirection, "length");
  assert.equal(result.parts[5].grainDirection, "width");
  assert.equal(result.parts[6].grainDirection, "none");
  assert.equal(result.parts[4].edgeBanding.top, true);
  assert.equal(JSON.stringify({ cabinet, drawer }), before);

  const summary = calculateProjectMaterialConsumptionSummary(result);
  const mdf16 = summary.find((entry) => entry.materialId === "mdf-16");
  assert.ok(mdf16);
  assert.equal(mdf16.totalQuantity, 8);
  assert.equal(mdf16.panelAreaM2, 0.51408);
  assert.equal(mdf16.edgeBanding.totalLengthMm, 560);
});

test("çekmece grubu yalnızca proje içindeki bir mobilyaya bağlanabilir", () => {
  assert.throws(
    () => calculateCabinetProjectProduction({
      schemaVersion: 1,
      furniture: [createRequest("cab-1")],
      drawerBoxes: [createDrawerRequest("cab-missing", "drawer-1")]
    }),
    /proje mobilya listesinde bulunamadı/
  );
});

test("aynı mobilyada yinelenen çekmece grubu kimliği reddedilir", () => {
  assert.throws(
    () => calculateCabinetProjectProduction({
      schemaVersion: 1,
      furniture: [createRequest("cab-1")],
      drawerBoxes: [
        createDrawerRequest("cab-1", "drawer-1"),
        createDrawerRequest("cab-1", "drawer-1")
      ]
    }),
    /yinelenen çekmece grubu kimliği/
  );
});

test("boş drawerBoxes alanı eski proje sonucu şeklini değiştirmez", () => {
  const furniture = [createRequest("cab-1")];
  const legacy = calculateCabinetProjectProduction({ schemaVersion: 1, furniture });
  const withEmptyDrawerBoxes = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture,
    drawerBoxes: []
  });

  assert.deepEqual(withEmptyDrawerBoxes, legacy);
  assert.equal("drawerGroups" in withEmptyDrawerBoxes, false);
});

test("drawerBoxes listesi olmayan veya geçersiz bir değerle verilirse reddedilir", () => {
  assert.throws(
    () => calculateCabinetProjectProduction({
      schemaVersion: 1,
      furniture: [],
      drawerBoxes: {}
    }),
    /çekmece kutusu konstrüksiyon istekleri bir liste olmalıdır/
  );
});


function createBookshelfRequest(id) {
  const edgeBandingByGroup = Object.fromEntries(
    BOOKSHELF_PANEL_GROUPS.map((group) => [group, { ...noBanding }])
  );

  return {
    schemaVersion: 1,
    family: "bookshelf",
    furniture: {
      id,
      widthMm: 800,
      heightMm: 2000,
      depthMm: 300,
      material: "MDF Lam 18",
      materialId: "mdf-18"
    },
    profile: {
      panelThicknessMm: 18,
      carcassStyle: "between-sides",
      backPanel: { enabled: false },
      shelfCount: 3,
      edgeBandingByGroup
    },
    materials
  };
}

test("aile ayrımlı proje agregatörü kitaplık parçalarını ortak tüketim listesine ekler", () => {
  const result = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [createRequest("cab-1"), createBookshelfRequest("book-1")]
  });

  assert.deepEqual(result.furniture[1], {
    furnitureId: "book-1",
    family: "bookshelf",
    innerDimensionsMm: { width: 764, height: 2000, depth: 282 }
  });

  const bookshelfParts = result.parts.filter((part) => part.furnitureId === "book-1");
  assert.deepEqual(bookshelfParts.map((part) => part.id), [
    "book-1-left-side",
    "book-1-right-side",
    "book-1-top",
    "book-1-bottom",
    "book-1-shelf"
  ]);
  assert.equal(bookshelfParts.find((part) => part.id === "book-1-shelf")?.quantity, 3);
  assert.equal(result.parts.some((part) => part.id === "book-1-door"), false);

  const materialSummary = calculateProjectMaterialConsumptionSummary(result);
  const mdf = materialSummary.find((entry) => entry.materialId === "mdf-18");
  assert.ok(mdf);
  assert.equal(mdf.totalQuantity, 7);
  assert.equal(mdf.partLineCount, 5);
  assert.equal(
    materialSummary.reduce((total, entry) => total + entry.totalQuantity, 0),
    11
  );
});

test("kitaplık raf destek BOM'u üretici katalog referansını ve tam raf Part bağını proje çıktısına taşır", () => {
  const bookshelf = createBookshelfRequest("book-support");
  bookshelf.profile.shelfCount = 0;
  bookshelf.shelves = [{
    id: "lower",
    leftOffsetMm: 0,
    rightOffsetMm: 764,
    heightFromInnerBottomMm: 500,
    frontOffsetMm: 0,
    depthMm: 282,
    thicknessMm: 18,
    materialId: "mdf-18",
    edgeBanding: { ...noBanding },
    grainDirection: "length",
    supportHardware: [{
      id: "support-a",
      hardwareId: "fixture-maker-shelf-support-01",
      name: "Fixture shelf support",
      quantity: 4,
      unit: "adet",
      sourceReference: "fixture manufacturer catalogue / page 12"
    }]
  }];

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [bookshelf]
  });

  assert.equal(report.status, "ready");
  assert.equal(report.canExport, false);
  assert.ok(report.exportBlockers.some((blocker) => /hardwareItems/.test(blocker)));
  assert.deepEqual(report.result.hardwareItems, [{
    id: "book-support-shelf-lower-hardware-support-a",
    furnitureId: "book-support",
    hardwareId: "fixture-maker-shelf-support-01",
    name: "Fixture shelf support",
    quantity: 4,
    unit: "adet",
    sourceReference: "fixture manufacturer catalogue / page 12",
    sourcePartIds: ["book-support-shelf-lower"]
  }]);
  assert.deepEqual(calculateProjectHardwareBomTrace(report.result), [{
    bomRowId: "book-support-shelf-lower-hardware-support-a",
    furnitureId: "book-support",
    hardwareId: "fixture-maker-shelf-support-01",
    name: "Fixture shelf support",
    bomQuantity: 4,
    unit: "adet",
    sourceReference: "fixture manufacturer catalogue / page 12",
    sourceParts: [{
      partId: "book-support-shelf-lower",
      name: "Raf lower",
      quantity: 1,
      material: "MDF Lam 18",
      materialId: "mdf-18",
      widthMm: 282,
      lengthMm: 764,
      thicknessMm: 18
    }]
  }]);

  const legacy = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [createBookshelfRequest("book-support-legacy")]
  });
  assert.equal(legacy.hardwareItems, undefined);
});

test("proje agregatörü bilinmeyen mobilya ailesini cabinet olarak varsaymaz", () => {
  const invalid = createBookshelfRequest("book-invalid");
  invalid.family = "sofa";

  assert.throws(
    () => calculateCabinetProjectProduction({
      schemaVersion: 1,
      furniture: [invalid]
    }),
    /mobilya ailesi desteklenmiyor/
  );
});

const tableMaterials = [
  { id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" },
  { id: "mdf-8", name: "MDF Lam 8", category: "panel", thicknessesMm: [8], unit: "mm" },
  { id: "wood-60", name: "Masif 60", category: "panel", thicknessesMm: [60], unit: "mm" }
];

function createTableRequest(id) {
  const groups = ["top", "legs", "longApron", "shortApron"];
  const edgeBandingByGroup = Object.fromEntries(groups.map((group) => [group, { ...noBanding }]));
  edgeBandingByGroup.top = { ...noBanding, top: true, bottom: true };

  return {
    schemaVersion: 1,
    family: "table",
    furniture: {
      id,
      widthMm: 1200,
      lengthMm: 700,
      heightMm: 750,
      material: "MDF Lam 18",
      materialId: "mdf-18"
    },
    profile: {
      topThicknessMm: 18,
      legWidthMm: 60,
      legDepthMm: 60,
      legCount: 4,
      materialIdByGroup: { legs: "wood-60" },
      aprons: {
        enabled: true,
        heightMm: 100,
        thicknessMm: 18,
        longApronLengthMm: 1000,
        longApronCount: 2,
        shortApronLengthMm: 500,
        shortApronCount: 2
      },
      edgeBandingByGroup,
      grainDirectionByGroup: {
        top: "length",
        legs: "none",
        longApron: "length",
        shortApron: "length"
      }
    },
    materials: tableMaterials
  };
}

test("karışık cabinet, bookshelf, table ve wardrobe projesi malzeme tüketimini aileler arasında tutarlı toplar", () => {
  const cabinet = createRequest("cab-mixed-all", {
    furniture: { material: "MDF Lam 18", materialId: "mdf-18" }
  });
  const wardrobe = {
    ...createRequest("wardrobe-mixed-all", {
      furniture: {
        widthMm: 1800,
        heightMm: 2200,
        depthMm: 600,
        material: "MDF Lam 18",
        materialId: "mdf-18"
      }
    }),
    family: "wardrobe",
    verticalDividers: [{
      id: "center",
      offsetFromInnerLeftMm: 882,
      thicknessMm: 18,
      materialId: "mdf-18",
      edgeBanding: { ...noBanding, left: true, right: true },
      grainDirection: "length"
    }],
    shelves: [{
      id: "left",
      leftOffsetMm: 0,
      rightOffsetMm: 882,
      heightFromInnerBottomMm: 500,
      frontOffsetMm: 0,
      depthMm: 582,
      thicknessMm: 8,
      materialId: "mdf-8",
      edgeBanding: { ...noBanding, top: true, left: true },
      grainDirection: "length"
    }]
  };

  const result = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [
      cabinet,
      createBookshelfRequest("book-mixed-all"),
      createTableRequest("table-mixed-all"),
      wardrobe
    ]
  });

  assert.deepEqual(result.furniture.map((entry) => entry.furnitureId), [
    "cab-mixed-all",
    "book-mixed-all",
    "table-mixed-all",
    "wardrobe-mixed-all"
  ]);
  assert.equal(result.furniture[3].family, "wardrobe");
  assert.deepEqual(
    result.parts
      .filter((part) => part.furnitureId === "wardrobe-mixed-all")
      .map((part) => [part.id, part.materialId, part.quantity]),
    [
      ["wardrobe-mixed-all-left-side", "mdf-18", 1],
      ["wardrobe-mixed-all-right-side", "mdf-18", 1],
      ["wardrobe-mixed-all-top", "mdf-18", 1],
      ["wardrobe-mixed-all-bottom", "mdf-18", 1],
      ["wardrobe-mixed-all-vertical-divider-center", "mdf-18", 1],
      ["wardrobe-mixed-all-shelf-left", "mdf-8", 1]
    ]
  );

  const summary = calculateProjectMaterialConsumptionSummary(result);
  const mdf18 = summary.find((entry) => entry.materialId === "mdf-18");
  const mdf8 = summary.find((entry) => entry.materialId === "mdf-8");
  const wood60 = summary.find((entry) => entry.materialId === "wood-60");

  assert.deepEqual(mdf18, {
    material: "MDF Lam 18",
    materialId: "mdf-18",
    thicknessMm: 18,
    partIds: result.parts.filter((part) => part.materialId === "mdf-18" && part.thickness === 18).map((part) => part.id).sort(),
    furnitureIds: ["book-mixed-all", "cab-mixed-all", "table-mixed-all", "wardrobe-mixed-all"],
    partLineCount: 17,
    totalQuantity: 21,
    panelAreaM2: 11.00456,
    volumeM3: 0.19808208,
    edgeBanding: {
      widthEdgesLengthMm: 2400,
      lengthEdgesLengthMm: 4328,
      totalLengthMm: 6728,
      edgeCount: 4
    }
  });
  assert.deepEqual(mdf8, {
    material: "MDF Lam 8",
    materialId: "mdf-8",
    thicknessMm: 8,
    partIds: result.parts.filter((part) => part.materialId === "mdf-8" && part.thickness === 8).map((part) => part.id).sort(),
    furnitureIds: ["wardrobe-mixed-all"],
    partLineCount: 1,
    totalQuantity: 1,
    panelAreaM2: 0.513324,
    volumeM3: 0.004106592,
    edgeBanding: {
      widthEdgesLengthMm: 582,
      lengthEdgesLengthMm: 882,
      totalLengthMm: 1464,
      edgeCount: 2
    }
  });
  assert.deepEqual(wood60, {
    material: "Masif 60",
    materialId: "wood-60",
    thicknessMm: 60,
    partIds: result.parts.filter((part) => part.materialId === "wood-60" && part.thickness === 60).map((part) => part.id).sort(),
    furnitureIds: ["table-mixed-all"],
    partLineCount: 1,
    totalQuantity: 4,
    panelAreaM2: 0.17568,
    volumeM3: 0.0105408,
    edgeBanding: {
      widthEdgesLengthMm: 0,
      lengthEdgesLengthMm: 0,
      totalLengthMm: 0,
      edgeCount: 0
    }
  });
  assert.equal(
    summary.reduce((total, entry) => total + entry.totalQuantity, 0),
    result.parts.reduce((total, part) => total + part.quantity, 0)
  );
});

test("masa ailesi proje agregatöründe dış ölçü ve parça kimlikleriyle korunur", () => {
  const result = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [
      createRequest("cab-mixed"),
      createBookshelfRequest("book-mixed"),
      createTableRequest("table-mixed")
    ]
  });

  assert.deepEqual(result.furniture[0], {
    furnitureId: "cab-mixed",
    innerDimensionsMm: { width: 764, height: 720, depth: 542 }
  });
  assert.deepEqual(result.furniture[1], {
    furnitureId: "book-mixed",
    family: "bookshelf",
    innerDimensionsMm: { width: 764, height: 2000, depth: 282 }
  });
  assert.deepEqual(result.furniture[2], {
    furnitureId: "table-mixed",
    family: "table",
    overallDimensionsMm: { width: 1200, length: 700, height: 750 }
  });
  assert.equal("innerDimensionsMm" in result.furniture[2], false);

  const tableParts = result.parts.filter((part) => part.furnitureId === "table-mixed");
  assert.deepEqual(tableParts.map((part) => part.id), [
    "table-mixed-top",
    "table-mixed-legs",
    "table-mixed-long-apron",
    "table-mixed-short-apron"
  ]);
  assert.deepEqual(tableParts.map((part) => part.quantity), [1, 4, 2, 2]);
  assert.deepEqual(tableParts.map((part) => part.materialId), [
    "mdf-18", "wood-60", "mdf-18", "mdf-18"
  ]);

  const summary = calculateProjectMaterialConsumptionSummary(result);
  assert.equal(summary.find((entry) => entry.materialId === "mdf-18")?.totalQuantity, 12);
  assert.equal(summary.find((entry) => entry.materialId === "wood-60")?.totalQuantity, 4);
});

test("masa parçalarının malzeme özeti aynı proje Part listesinden alan, hacim ve bantlama hesaplar", () => {
  const result = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [createTableRequest("table-summary")]
  });
  const summary = calculateProjectMaterialConsumptionSummary(result);
  const topAndAprons = summary.find((entry) => entry.materialId === "mdf-18");
  const legs = summary.find((entry) => entry.materialId === "wood-60");

  assert.deepEqual(topAndAprons, {
    material: "MDF Lam 18",
    materialId: "mdf-18",
    thicknessMm: 18,
    partIds: result.parts.filter((part) => part.materialId === "mdf-18" && part.thickness === 18).map((part) => part.id).sort(),
    furnitureIds: ["table-summary"],
    partLineCount: 3,
    totalQuantity: 5,
    panelAreaM2: 1.14,
    volumeM3: 0.02052,
    edgeBanding: {
      widthEdgesLengthMm: 2400,
      lengthEdgesLengthMm: 0,
      totalLengthMm: 2400,
      edgeCount: 2
    }
  });
  assert.deepEqual(legs, {
    material: "Masif 60",
    materialId: "wood-60",
    thicknessMm: 60,
    partIds: result.parts.filter((part) => part.materialId === "wood-60" && part.thickness === 60).map((part) => part.id).sort(),
    furnitureIds: ["table-summary"],
    partLineCount: 1,
    totalQuantity: 4,
    panelAreaM2: 0.17568,
    volumeM3: 0.0105408,
    edgeBanding: {
      widthEdgesLengthMm: 0,
      lengthEdgesLengthMm: 0,
      totalLengthMm: 0,
      edgeCount: 0
    }
  });
});

test("masa panel grubu malzeme override'ları proje Part, snapshot ve tüketim özetinde korunur", () => {
  const request = createTableRequest("table-panel-override");
  request.profile.topThicknessMm = 8;
  request.profile.materialIdByGroup = { top: "mdf-8", legs: "wood-60" };
  const before = JSON.stringify(request);

  const result = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [request]
  });
  const top = result.parts.find((part) => part.id === "table-panel-override-top");
  const legs = result.parts.find((part) => part.id === "table-panel-override-legs");
  const apron = result.parts.find((part) => part.id === "table-panel-override-long-apron");

  assert.deepEqual([top.materialId, top.material, top.thickness, top.quantity], ["mdf-8", "MDF Lam 8", 8, 1]);
  assert.deepEqual([legs.materialId, legs.material, legs.thickness, legs.quantity], ["wood-60", "Masif 60", 60, 4]);
  assert.deepEqual([apron.materialId, apron.material, apron.thickness, apron.quantity], ["mdf-18", "MDF Lam 18", 18, 2]);

  const snapshot = createProjectPartSnapshot(result.parts);
  const restored = validateProjectPartSnapshot(JSON.parse(JSON.stringify(snapshot)));
  assert.deepEqual(compareProjectPartSnapshots(snapshot, restored), { changed: false, diagnostics: [] });
  const snapshotById = new Map(restored.parts.map((entry) => [entry.id, JSON.parse(entry.snapshot)]));
  assert.deepEqual(
    [snapshotById.get(top.id).materialId, snapshotById.get(top.id).thickness, snapshotById.get(top.id).quantity],
    ["mdf-8", 8, 1]
  );
  assert.deepEqual(
    [snapshotById.get(legs.id).materialId, snapshotById.get(legs.id).thickness, snapshotById.get(legs.id).quantity],
    ["wood-60", 60, 4]
  );

  const summary = calculateProjectMaterialConsumptionSummary(result);
  const mdf8 = summary.find((entry) => entry.materialId === "mdf-8");
  const mdf18 = summary.find((entry) => entry.materialId === "mdf-18");
  const wood60 = summary.find((entry) => entry.materialId === "wood-60");
  assert.deepEqual([mdf8.totalQuantity, mdf8.partLineCount, mdf8.panelAreaM2, mdf8.volumeM3], [1, 1, 0.84, 0.00672]);
  assert.deepEqual([mdf18.totalQuantity, mdf18.partLineCount], [4, 2]);
  assert.deepEqual([wood60.totalQuantity, wood60.partLineCount], [4, 1]);
  assert.equal(JSON.stringify(request), before);
});

test("DOM-108 mixed-family invalid material/catalog references fail atomically", () => {
  const invalidCabinetId = "cab-invalid-material-mixed";
  const validTableId = "table-valid-material-mixed";
  const invalidCabinet = createRequest(invalidCabinetId);
  invalidCabinet.panelMaterialOverrides = { top: "missing-panel" };
  const validTable = createTableRequest(validTableId);
  const cabinetScenario = {
    schemaVersion: 1,
    furniture: [invalidCabinet, validTable]
  };
  const cabinetBefore = JSON.stringify(cabinetScenario);
  const cabinetReport = calculateCabinetProjectProductionWithDiagnostics(cabinetScenario);

  assert.equal(cabinetReport.status, "blocked");
  assert.equal(cabinetReport.canExport, false);
  assert.equal(cabinetReport.result, null);
  assert.deepEqual(cabinetReport.supportedFurniture, [{ furnitureId: validTableId, family: "table" }]);
  assert.deepEqual(cabinetReport.blockedFurniture.map(({ furnitureId, family, code }) => ({
    furnitureId, family, code
  })), [{
    furnitureId: invalidCabinetId,
    family: "cabinet",
    code: "invalid-construction"
  }]);
  assert.match(cabinetReport.blockedFurniture[0].message, /missing-panel.*katalogda bulunamadı/);
  assert.deepEqual(cabinetReport.projectErrors, []);
  assert.deepEqual(cabinetReport.exportBlockers, []);
  assert.match(cabinetReport.firstError, /missing-panel/);
  assert.equal(JSON.stringify(cabinetScenario), cabinetBefore);
  assert.throws(() => calculateCabinetProjectProduction(cabinetScenario), /missing-panel/);

  const validCabinetId = "cab-valid-material-mixed";
  const invalidTableId = "table-invalid-thickness-mixed";
  const validCabinet = createRequest(validCabinetId);
  const invalidTable = createTableRequest(invalidTableId);
  invalidTable.profile.topThicknessMm = 8;
  invalidTable.profile.materialIdByGroup = { top: "mdf-18" };
  const tableScenario = {
    schemaVersion: 1,
    furniture: [validCabinet, invalidTable]
  };
  const tableBefore = JSON.stringify(tableScenario);
  const tableReport = calculateCabinetProjectProductionWithDiagnostics(tableScenario);

  assert.equal(tableReport.status, "blocked");
  assert.equal(tableReport.canExport, false);
  assert.equal(tableReport.result, null);
  assert.deepEqual(tableReport.supportedFurniture, [{ furnitureId: validCabinetId, family: "cabinet" }]);
  assert.deepEqual(tableReport.blockedFurniture.map(({ furnitureId, family, code }) => ({
    furnitureId, family, code
  })), [{
    furnitureId: invalidTableId,
    family: "table",
    code: "invalid-construction"
  }]);
  assert.match(tableReport.blockedFurniture[0].message, /MDF Lam 18 için 8 mm kalınlık katalogda tanımlı değil/);
  assert.deepEqual(tableReport.projectErrors, []);
  assert.deepEqual(tableReport.exportBlockers, []);
  assert.match(tableReport.firstError, /8 mm kalınlık/);
  assert.equal(JSON.stringify(tableScenario), tableBefore);
  assert.throws(() => calculateCabinetProjectProduction(tableScenario), /8 mm kalınlık katalogda tanımlı değil/);
});

test("geçersiz masa konstrüksiyonu proje agregatöründe reddedilir", () => {
  const invalid = createTableRequest("table-invalid");
  invalid.profile.legCount = 0;

  assert.throws(
    () => calculateCabinetProjectProduction({
      schemaVersion: 1,
      furniture: [invalid]
    }),
    /Masa ayağı adedi/
  );
});


test("floor-standing TV ünitesi proje agregatöründe ortak Part ve malzeme özetine katılır", () => {
  const request = createTvUnitRequest("tv-floor-1", {
    profile: { shelfCount: 2 }
  });
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [request]
  });

  assert.equal(report.status, "ready");
  assert.equal(report.canExport, true);
  assert.deepEqual(report.supportedFurniture, [
    { furnitureId: "tv-floor-1", family: "tv-unit" }
  ]);
  assert.deepEqual(report.result.furniture, [{
    furnitureId: "tv-floor-1",
    family: "tv-unit",
    innerDimensionsMm: { width: 764, height: 684, depth: 542 }
  }]);
  assert.deepEqual(report.result.parts.map((part) => part.id), [
    "tv-floor-1-left-side",
    "tv-floor-1-right-side",
    "tv-floor-1-top",
    "tv-floor-1-bottom",
    "tv-floor-1-shelf"
  ]);
  const summary = calculateProjectMaterialConsumptionSummary(report.result);
  assert.equal(summary[0].totalQuantity, 6);
  assert.equal(summary[0].partLineCount, 5);
});

test("duvara monte TV ünitesi doğrulanmış bağlantı standardı olmadığı için projeyi engeller", () => {
  const request = createTvUnitRequest("tv-wall-1");
  request.mounting = "wall-mounted";
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [request]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.canExport, false);
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture[0].furnitureId, "tv-wall-1");
  assert.equal(report.blockedFurniture[0].family, "tv-unit");
  assert.match(report.blockedFurniture[0].message, /duvar montajı/);
});

test("proje raporu desteklenen aileleri ve desteklenmeyen mobilyaları ayrı tanılar", () => {
  const unsupported = createBookshelfRequest("sofa-unsupported");
  unsupported.family = "sofa";

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-supported"), unsupported]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.canExport, false);
  assert.equal(report.result, null);
  assert.deepEqual(report.supportedFurniture, [
    { furnitureId: "cab-supported", family: "cabinet" }
  ]);
  assert.deepEqual(report.unsupportedFurniture.map((item) => ({
    furnitureId: item.furnitureId,
    family: item.family,
    code: item.code
  })), [{
    furnitureId: "sofa-unsupported",
    family: "sofa",
    code: "unsupported-family"
  }]);
  assert.equal(report.firstError?.includes("sofa"), true);
});

test("desteklenen kesitli Part ile bilinmeyen aile karışınca proje raporu kısmi üretim sonucu döndürmez", () => {
  const cabinetId = "cab-mixed-unsupported-cutout";
  const cabinet = createRequest(cabinetId, { profile: { shelfCount: 1 } });
  const baseline = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [cabinet]
  });
  const shelf = baseline.parts.find((part) => part.id === cabinetId + "-shelf");
  assert.ok(shelf);
  const geometry = {
    schemaVersion: 1,
    widthMm: shelf.width,
    lengthMm: shelf.length,
    thicknessMm: shelf.thickness,
    outerEdgeBanding: shelf.edgeBanding,
    cutouts: [{
      id: "unsupported-project-cable-pass",
      xMm: 100,
      yMm: 100,
      widthMm: 100,
      lengthMm: 100,
      edgeBanding: { ...noBanding }
    }]
  };
  const unsupported = createBookshelfRequest("sofa-mixed-unsupported-cutout");
  unsupported.family = "sofa";

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [cabinet, unsupported],
    panelCutouts: [{ partId: shelf.id, geometry }]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.canExport, false);
  assert.equal(report.result, null);
  assert.deepEqual(report.supportedFurniture, [{
    furnitureId: cabinetId,
    family: "cabinet"
  }]);
  assert.deepEqual(report.unsupportedFurniture, [{
    furnitureId: "sofa-mixed-unsupported-cutout",
    family: "sofa",
    code: "unsupported-family",
    message: "Proje mobilya ailesi desteklenmiyor: sofa."
  }]);
  assert.deepEqual(report.blockedFurniture, []);
  assert.deepEqual(report.projectErrors, []);
  assert.deepEqual(report.exportBlockers, []);
});

test("proje raporu geçersiz desteklenen konstrüksiyonu mobilya kimliğiyle engeller", () => {
  const invalid = createRequest("cab-invalid-report", {
    furniture: { widthMm: 0 }
  });
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [invalid]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.canExport, false);
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture[0].furnitureId, "cab-invalid-report");
  assert.equal(report.blockedFurniture[0].code, "invalid-construction");
  assert.match(report.blockedFurniture[0].message, /Dolap genişliği/);
});

test("proje raporu bozuk çekmece grubunu kısmi kesim listesi oluşturmadan engeller", () => {
  const drawer = createDrawerRequest("cab-drawer-report", "drawer-invalid");
  drawer.spec.outerWidth = 0;
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-drawer-report")],
    drawerBoxes: [drawer]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.canExport, false);
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture[0].furnitureId, "cab-drawer-report");
  assert.equal(report.blockedFurniture[0].code, "invalid-drawer");
  assert.match(report.blockedFurniture[0].message, /Çekmece kutusu dış genişliği/);
});

test("hazır proje raporu strict agregatörle aynı tam sonucu verir", () => {
  const request = {
    schemaVersion: 1,
    furniture: [
      createRequest("cab-ready-report"),
      createBookshelfRequest("book-ready-report"),
      createTableRequest("table-ready-report")
    ]
  };
  const report = calculateCabinetProjectProductionWithDiagnostics(request);

  assert.equal(report.status, "ready");
  assert.equal(report.canExport, true);
  assert.equal(report.isEmpty, false);
  assert.deepEqual(report.unsupportedFurniture, []);
  assert.deepEqual(report.blockedFurniture, []);
  assert.deepEqual(report.projectErrors, []);
  assert.deepEqual(report.result, calculateCabinetProjectProduction(request));
});

test("boş proje raporu boş durum verir ve boş CSV dışa aktarımına izin vermez", () => {
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: []
  });

  assert.equal(report.status, "empty");
  assert.equal(report.isEmpty, true);
  assert.equal(report.canExport, false);
  assert.deepEqual(report.result, {
    schemaVersion: 1,
    furniture: [],
    parts: []
  });
});

test("geçersiz proje zarfı proje düzeyi hatayla raporlanır", () => {
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 2,
    furniture: []
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.match(report.projectErrors[0], /şema sürümü/);
});


test("TV ünitesi özel rafı proje Part listesi ve malzeme tüketim özetine taşınır", () => {
  const request = createTvUnitRequest("tv-shelf-1", {
    profile: { shelfCount: 0 }
  });
  request.shelves = [{
    id: "lower",
    leftOffsetMm: 10,
    rightOffsetMm: 750,
    heightFromInnerBottomMm: 200,
    frontOffsetMm: 10,
    depthMm: 500,
    thicknessMm: 8,
    materialId: "mdf-8",
    edgeBanding: { top: true, bottom: false, left: true, right: false },
    grainDirection: "width"
  }];

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [request]
  });

  assert.equal(report.status, "ready");
  assert.equal(report.canExport, true);
  const shelf = report.result.parts.find((part) => part.id === "tv-shelf-1-shelf-lower");
  assert.ok(shelf);
  assert.deepEqual([shelf.width, shelf.length, shelf.thickness, shelf.quantity], [500, 740, 8, 1]);

  const summary = calculateProjectMaterialConsumptionSummary(report.result);
  assert.deepEqual(summary.find((entry) => entry.materialId === "mdf-8"), {
    material: "MDF Lam 8",
    materialId: "mdf-8",
    thicknessMm: 8,
    partIds: report.result.parts.filter((part) => part.materialId === "mdf-8" && part.thickness === 8).map((part) => part.id).sort(),
    furnitureIds: ["tv-shelf-1"],
    partLineCount: 1,
    totalQuantity: 1,
    panelAreaM2: 0.37,
    volumeM3: 0.00296,
    edgeBanding: {
      widthEdgesLengthMm: 500,
      lengthEdgesLengthMm: 740,
      totalLengthMm: 1240,
      edgeCount: 2
    }
  });
});


test("TV ünitesi dikey bölücü ve bölme rafları ortak Part listesiyle malzeme tüketimine katılır", () => {
  const request = createTvUnitRequest("tv-compartment-1", {
    profile: { shelfCount: 0 }
  });
  request.verticalDividers = [{
    id: "center",
    leftOffsetMm: 380,
    bottomOffsetMm: 0,
    heightMm: 684,
    frontOffsetMm: 0,
    depthMm: 542,
    thicknessMm: 18,
    materialId: "mdf-18",
    edgeBanding: { ...noBanding },
    grainDirection: "length"
  }];
  request.shelves = [
    {
      id: "left",
      leftOffsetMm: 0,
      rightOffsetMm: 380,
      heightFromInnerBottomMm: 200,
      frontOffsetMm: 0,
      depthMm: 542,
      thicknessMm: 8,
      materialId: "mdf-8",
      edgeBanding: { ...noBanding, left: true, right: true },
      grainDirection: "width"
    },
    {
      id: "right",
      leftOffsetMm: 398,
      rightOffsetMm: 764,
      heightFromInnerBottomMm: 200,
      frontOffsetMm: 0,
      depthMm: 542,
      thicknessMm: 8,
      materialId: "mdf-8",
      edgeBanding: { ...noBanding, left: true, right: true },
      grainDirection: "width"
    }
  ];

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [request]
  });

  assert.equal(report.status, "ready");
  assert.equal(report.canExport, true);
  const divider = report.result.parts.find((part) => part.id === "tv-compartment-1-vertical-divider-center");
  assert.ok(divider);
  assert.deepEqual(
    [divider.width, divider.length, divider.thickness, divider.quantity],
    [542, 684, 18, 1]
  );
  assert.equal(report.result.parts.length, 7);

  const summary = calculateProjectMaterialConsumptionSummary(report.result);
  const mdf18 = summary.find((entry) => entry.materialId === "mdf-18");
  const mdf8 = summary.find((entry) => entry.materialId === "mdf-8");
  assert.deepEqual([mdf18.totalQuantity, mdf18.partLineCount], [1, 1]);
  const legacy = summary.find((entry) => entry.material === "Legacy MDF" && entry.materialId === undefined);
  assert.deepEqual([legacy.totalQuantity, legacy.partLineCount], [4, 4]);
  assert.deepEqual(
    [
      mdf8.totalQuantity,
      mdf8.partLineCount,
      mdf8.panelAreaM2,
      mdf8.volumeM3,
      mdf8.edgeBanding.totalLengthMm,
      mdf8.edgeBanding.edgeCount
    ],
    [2, 2, 0.404332, 0.003234656, 1492, 4]
  );
});

test("TV ünitesi rafı dikey bölücü panelini keserse proje export için engellenir", () => {
  const request = createTvUnitRequest("tv-compartment-blocked", {
    profile: { shelfCount: 0 }
  });
  request.verticalDividers = [{
    id: "center",
    leftOffsetMm: 380,
    bottomOffsetMm: 0,
    heightMm: 684,
    frontOffsetMm: 0,
    depthMm: 542,
    thicknessMm: 18,
    materialId: "mdf-18",
    edgeBanding: { ...noBanding },
    grainDirection: "length"
  }];
  request.shelves = [{
    id: "crossing",
    leftOffsetMm: 370,
    rightOffsetMm: 410,
    heightFromInnerBottomMm: 200,
    frontOffsetMm: 0,
    depthMm: 542,
    thicknessMm: 8,
    materialId: "mdf-8",
    edgeBanding: { ...noBanding },
    grainDirection: "width"
  }];

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [request]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.canExport, false);
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture[0].furnitureId, "tv-compartment-blocked");
  assert.match(report.blockedFurniture[0].message, /dikey bölücüsüyle çakışamaz/);
});


test("birden fazla çekmece grubunun bağımsız panel malzemeleri proje tüketiminde adetle toplanır", () => {
  const furnitureId = "cab-drawer-material-summary";
  const project = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [createRequest(furnitureId)],
    drawerBoxes: [
      createDrawerRequest(furnitureId, "lower"),
      createDrawerRequest(furnitureId, "upper", {
        spec: {
          quantity: 3,
          sideThickness: 18,
          panelMaterialIds: {
            sidePanels: "mdf-18",
            frontBackPanels: "mdf-16",
            bottomPanel: "mdf-8",
            visibleFrontPanel: "mdf-18"
          }
        }
      })
    ]
  });

  assert.deepEqual(project.drawerGroups, [
    { furnitureId, drawerGroupId: "lower", innerWidthMm: 468, bottomLengthMm: 418 },
    { furnitureId, drawerGroupId: "upper", innerWidthMm: 464, bottomLengthMm: 418 }
  ]);
  assert.equal(project.parts.length, 12);

  const summary = calculateProjectMaterialConsumptionSummary(project);
  const mdf16 = summary.find((entry) => entry.materialId === "mdf-16");
  const mdf18 = summary.find((entry) => entry.materialId === "mdf-18");
  const mdf8 = summary.find((entry) => entry.materialId === "mdf-8");

  assert.ok(mdf16);
  assert.ok(mdf18);
  assert.ok(mdf8);
  assert.deepEqual(
    [
      mdf16.partLineCount,
      mdf16.totalQuantity,
      mdf16.panelAreaM2,
      mdf16.volumeM3,
      mdf16.edgeBanding.totalLengthMm,
      mdf16.edgeBanding.edgeCount
    ],
    [3, 14, 0.90384, 0.01446144, 560, 4]
  );
  assert.deepEqual(
    [
      mdf18.partLineCount,
      mdf18.totalQuantity,
      mdf18.panelAreaM2,
      mdf18.volumeM3,
      mdf18.edgeBanding.totalLengthMm,
      mdf18.edgeBanding.edgeCount
    ],
    [3, 11, 0.846, 0.015228, 840, 6]
  );
  assert.deepEqual(
    [
      mdf8.partLineCount,
      mdf8.totalQuantity,
      mdf8.panelAreaM2,
      mdf8.volumeM3,
      mdf8.edgeBanding.totalLengthMm,
      mdf8.edgeBanding.edgeCount
    ],
    [2, 5, 0.973104, 0.007784832, 0, 0]
  );
});


test("panel açıklığı geometrisi yalnız eşleşen Part ölçüsü ve dış bant bayraklarıyla projeye bağlanır", () => {
  const request = createRequest("cab-panel-cutout", { profile: { shelfCount: 2 } });
  request.profile.edgeBandingByGroup.shelf = { ...noBanding, left: true };
  const base = calculateCabinetProjectProduction({ schemaVersion: 1, furniture: [request] });
  const shelf = base.parts.find((part) => part.id === "cab-panel-cutout-shelf");
  assert.ok(shelf);
  const geometry = {
    schemaVersion: 1, widthMm: shelf.width, lengthMm: shelf.length, thicknessMm: shelf.thickness,
    outerEdgeBanding: shelf.edgeBanding,
    cutouts: [{ id: "sink-opening", xMm: 100, yMm: 100, widthMm: 200, lengthMm: 150,
      edgeBanding: { top: true, bottom: false, left: true, right: false } }]
  };
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1, furniture: [request], panelCutouts: [{ partId: shelf.id, geometry }]
  });
  assert.equal(report.status, "ready");
  assert.equal(report.canExport, false);
  assert.match(report.exportBlockers[0], /JSON v1\/CSV/);
  assert.ok(report.result);
  const profiledShelf = report.result.parts.find((part) => part.id === shelf.id);
  assert.deepEqual(profiledShelf.panelGeometry.cutouts[0], geometry.cutouts[0]);
  assert.equal(profiledShelf.panelGeometry.netFaceAreaMm2, shelf.width * shelf.length - 30000);
  assert.equal(profiledShelf.quantity, 2);
});

test("bilinmeyen, yinelenen veya ölçüsü/dış bantlaması uyuşmayan kesit parçası export'u engeller", () => {
  const request = createRequest("cab-invalid-cutout");
  const base = calculateCabinetProjectProduction({ schemaVersion: 1, furniture: [request] });
  const part = base.parts.find((entry) => entry.id === "cab-invalid-cutout-top");
  assert.ok(part);
  const geometry = { schemaVersion: 1, widthMm: part.width, lengthMm: part.length, thicknessMm: part.thickness,
    outerEdgeBanding: part.edgeBanding, cutouts: [] };
  const invalidRequests = [
    [{ partId: "missing-part", geometry }],
    [{ partId: part.id, geometry }, { partId: part.id, geometry }],
    [{ partId: part.id, geometry: { ...geometry, widthMm: geometry.widthMm - 1 } }],
    [{ partId: part.id, geometry: { ...geometry, outerEdgeBanding: { ...noBanding, top: true } } }]
  ];
  for (const panelCutouts of invalidRequests) {
    const report = calculateCabinetProjectProductionWithDiagnostics({ schemaVersion: 1, furniture: [request], panelCutouts });
    assert.equal(report.status, "blocked");
    assert.equal(report.canExport, false);
    assert.equal(report.result, null);
    assert.equal(report.blockedFurniture[0].code, "invalid-panel-geometry");
  }
});


test("banyo dolabı üst panelindeki çoklu dikdörtgen açıklıklar Part ve net malzeme tüketimine bağlanır", () => {
  const furnitureId = "bathroom-vanity-cutouts";
  const baseline = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [createRequest(furnitureId)]
  });
  const top = baseline.parts.find((part) => part.id === furnitureId + "-top");
  assert.ok(top);

  const request = createBathroomVanityRequest(furnitureId);
  request.panelMaterialOverrides = { top: "mdf-18" };
  const geometry = {
    schemaVersion: 1,
    widthMm: top.width,
    lengthMm: top.length,
    thicknessMm: top.thickness,
    outerEdgeBanding: top.edgeBanding,
    cutouts: [
      {
        id: "basin-left",
        xMm: 100,
        yMm: 100,
        widthMm: 300,
        lengthMm: 200,
        edgeBanding: { top: false, bottom: false, left: true, right: true }
      },
      {
        id: "basin-right",
        xMm: 500,
        yMm: 100,
        widthMm: 100,
        lengthMm: 200,
        edgeBanding: { top: true, bottom: true, left: false, right: false }
      }
    ]
  };

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [request],
    panelCutouts: [{ partId: top.id, geometry }]
  });

  assert.equal(report.status, "ready");
  assert.equal(report.supportedFurniture[0].family, "bathroom-vanity");
  assert.equal(report.result.furniture[0].family, "bathroom-vanity");
  assert.equal(report.canExport, false);
  assert.match(report.exportBlockers[0], /JSON v1\/CSV/);

  const topPart = report.result.parts.find((part) => part.id === top.id);
  assert.equal(topPart.panelGeometry.cutouts.length, 2);
  const expectedNetAreaMm2 = top.width * top.length - 80000;
  assert.equal(topPart.panelGeometry.netFaceAreaMm2, expectedNetAreaMm2);

  const summary = calculateProjectMaterialConsumptionSummary(report.result);
  const topMaterial = summary.find((entry) => entry.materialId === "mdf-18");
  assert.ok(topMaterial);
  assert.deepEqual(
    [
      topMaterial.partLineCount,
      topMaterial.totalQuantity,
      topMaterial.panelAreaM2,
      topMaterial.volumeM3,
      topMaterial.edgeBanding.widthEdgesLengthMm,
      topMaterial.edgeBanding.lengthEdgesLengthMm,
      topMaterial.edgeBanding.totalLengthMm,
      topMaterial.edgeBanding.edgeCount
    ],
    [
      1,
      1,
      Number((expectedNetAreaMm2 / 1_000_000).toFixed(6)),
      Number((expectedNetAreaMm2 * top.thickness / 1_000_000_000).toFixed(9)),
      200,
      400,
      600,
      4
    ]
  );
});

test("banyo dolabı üst panelinde açıklık tanımlanmamışsa proje kısmi parça listesi vermeden bloklanır", () => {
  const furnitureId = "bathroom-vanity-no-opening";
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createBathroomVanityRequest(furnitureId)]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.canExport, false);
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture[0].furnitureId, furnitureId);
  assert.equal(report.blockedFurniture[0].code, "invalid-panel-geometry");
  assert.match(report.blockedFurniture[0].message, /üst paneli için en az bir açık dikdörtgen/);
});

test("banyo dolabında yan panel açıklığı üst panel gereksinimini karşılamaz", () => {
  const furnitureId = "bathroom-vanity-side-opening";
  const baseline = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [createRequest(furnitureId)]
  });
  const side = baseline.parts.find((part) => part.id === furnitureId + "-left-side");
  assert.ok(side);

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createBathroomVanityRequest(furnitureId)],
    panelCutouts: [{
      partId: side.id,
      geometry: {
        schemaVersion: 1,
        widthMm: side.width,
        lengthMm: side.length,
        thicknessMm: side.thickness,
        outerEdgeBanding: side.edgeBanding,
        cutouts: [{
          id: "service-opening",
          xMm: 100,
          yMm: 100,
          widthMm: 100,
          lengthMm: 100,
          edgeBanding: { ...noBanding }
        }]
      }
    }]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.canExport, false);
  assert.equal(report.result, null);
  assert.match(report.blockedFurniture[0].message, /üst paneli için en az bir açık dikdörtgen/);
});


test("karışık banyo dolabı ve kitaplık projesinde kesitler malzeme, kalınlık ve adet uzlaşmasını korur", () => {
  const vanityId = "vanity-mixed-cutouts";
  const bookshelfId = "book-mixed-cutouts";
  const bookshelf = createBookshelfRequest(bookshelfId);
  bookshelf.profile.panelThicknessMmByGroup = { shelf: 8 };
  bookshelf.profile.edgeBandingByGroup.shelf = { ...noBanding, left: true };
  bookshelf.panelMaterialOverrides = { shelf: "mdf-8" };

  const baselineVanity = createRequest(vanityId);
  baselineVanity.panelMaterialOverrides = { top: "mdf-18" };
  const baseline = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [baselineVanity, bookshelf]
  });
  const vanityTop = baseline.parts.find((part) => part.id === vanityId + "-top");
  const bookshelfShelf = baseline.parts.find((part) => part.id === bookshelfId + "-shelf");
  assert.ok(vanityTop);
  assert.ok(bookshelfShelf);
  assert.equal(bookshelfShelf.quantity, 3);
  assert.equal(bookshelfShelf.thickness, 8);
  assert.equal(bookshelfShelf.materialId, "mdf-8");

  const vanityRequest = createBathroomVanityRequest(vanityId);
  vanityRequest.panelMaterialOverrides = { top: "mdf-18" };
  const vanityGeometry = {
    schemaVersion: 1,
    widthMm: vanityTop.width,
    lengthMm: vanityTop.length,
    thicknessMm: vanityTop.thickness,
    outerEdgeBanding: vanityTop.edgeBanding,
    cutouts: [
      {
        id: "basin-left",
        xMm: 100,
        yMm: 100,
        widthMm: 300,
        lengthMm: 200,
        edgeBanding: { top: false, bottom: false, left: true, right: true }
      },
      {
        id: "basin-right",
        xMm: 500,
        yMm: 100,
        widthMm: 100,
        lengthMm: 200,
        edgeBanding: { top: true, bottom: true, left: false, right: false }
      }
    ]
  };
  const bookshelfGeometry = {
    schemaVersion: 1,
    widthMm: bookshelfShelf.width,
    lengthMm: bookshelfShelf.length,
    thicknessMm: bookshelfShelf.thickness,
    outerEdgeBanding: bookshelfShelf.edgeBanding,
    cutouts: [{
      id: "cable-pass",
      xMm: 100,
      yMm: 50,
      widthMm: 200,
      lengthMm: 100,
      edgeBanding: { top: true, bottom: false, left: false, right: true }
    }]
  };

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [vanityRequest, bookshelf],
    panelCutouts: [
      { partId: vanityTop.id, geometry: vanityGeometry },
      { partId: bookshelfShelf.id, geometry: bookshelfGeometry }
    ]
  });

  assert.equal(report.status, "ready");
  assert.equal(report.canExport, false);
  assert.deepEqual(report.supportedFurniture, [
    { furnitureId: vanityId, family: "bathroom-vanity" },
    { furnitureId: bookshelfId, family: "bookshelf" }
  ]);
  assert.deepEqual(report.exportBlockers, [
    "Kesitli panel geometrisi mevcut; JSON v1/CSV dışa aktarıcısı panelGeometry alanını kayıpsız destekleyene kadar dışa aktarım kapalıdır."
  ]);
  assert.deepEqual(report.result.parts.map((part) => part.id), [
    "vanity-mixed-cutouts-left-side",
    "vanity-mixed-cutouts-right-side",
    "vanity-mixed-cutouts-top",
    "vanity-mixed-cutouts-bottom",
    "book-mixed-cutouts-left-side",
    "book-mixed-cutouts-right-side",
    "book-mixed-cutouts-top",
    "book-mixed-cutouts-bottom",
    "book-mixed-cutouts-shelf"
  ]);
  assert.deepEqual(
    report.result.parts.find((part) => part.id === vanityTop.id).panelGeometry.cutouts,
    vanityGeometry.cutouts
  );
  const profiledShelf = report.result.parts.find((part) => part.id === bookshelfShelf.id);
  assert.deepEqual(profiledShelf.panelGeometry.cutouts, bookshelfGeometry.cutouts);
  assert.deepEqual(
    [profiledShelf.materialId, profiledShelf.thickness, profiledShelf.quantity],
    ["mdf-8", 8, 3]
  );

  const before = calculateProjectMaterialConsumptionSummary(baseline);
  const after = calculateProjectMaterialConsumptionSummary(report.result);
  const summaryFor = (entries, materialId) => entries.find((entry) => entry.materialId === materialId);
  const beforeMdf18 = summaryFor(before, "mdf-18");
  const afterMdf18 = summaryFor(after, "mdf-18");
  const beforeMdf8 = summaryFor(before, "mdf-8");
  const afterMdf8 = summaryFor(after, "mdf-8");
  assert.ok(beforeMdf18 && afterMdf18 && beforeMdf8 && afterMdf8);

  assert.deepEqual(
    [afterMdf18.partLineCount, afterMdf18.totalQuantity],
    [beforeMdf18.partLineCount, beforeMdf18.totalQuantity]
  );
  assert.deepEqual(
    [afterMdf8.partLineCount, afterMdf8.totalQuantity],
    [beforeMdf8.partLineCount, beforeMdf8.totalQuantity]
  );
  assert.equal(Number((beforeMdf18.panelAreaM2 - afterMdf18.panelAreaM2).toFixed(6)), 0.08);
  assert.equal(Number((beforeMdf18.volumeM3 - afterMdf18.volumeM3).toFixed(9)), 0.00144);
  assert.deepEqual(
    [
      afterMdf18.edgeBanding.widthEdgesLengthMm - beforeMdf18.edgeBanding.widthEdgesLengthMm,
      afterMdf18.edgeBanding.lengthEdgesLengthMm - beforeMdf18.edgeBanding.lengthEdgesLengthMm,
      afterMdf18.edgeBanding.totalLengthMm - beforeMdf18.edgeBanding.totalLengthMm,
      afterMdf18.edgeBanding.edgeCount - beforeMdf18.edgeBanding.edgeCount
    ],
    [200, 400, 600, 4]
  );
  assert.equal(Number((beforeMdf8.panelAreaM2 - afterMdf8.panelAreaM2).toFixed(6)), 0.06);
  assert.equal(Number((beforeMdf8.volumeM3 - afterMdf8.volumeM3).toFixed(9)), 0.00048);
  assert.deepEqual(
    [
      afterMdf8.edgeBanding.widthEdgesLengthMm - beforeMdf8.edgeBanding.widthEdgesLengthMm,
      afterMdf8.edgeBanding.lengthEdgesLengthMm - beforeMdf8.edgeBanding.lengthEdgesLengthMm,
      afterMdf8.edgeBanding.totalLengthMm - beforeMdf8.edgeBanding.totalLengthMm,
      afterMdf8.edgeBanding.edgeCount - beforeMdf8.edgeBanding.edgeCount
    ],
    [600, 300, 900, 6]
  );
});


test("açık donanım BOM satırları kimlik, mobilya, miktar, birim ve kaynak referansını korur", () => {
  const request = createRequest("cab-hardware-bom");
  const sourcePartIds = calculateCabinetProjectProduction({ schemaVersion: 1, furniture: [request] }).parts
    .slice(0, 2).map((part) => part.id).sort();
  const hardwareItems = [
    { id: "bom-row-hinge", furnitureId: "cab-hardware-bom", hardwareId: "test-hinge-a", name: "Örnek menteşe", quantity: 2, unit: "adet", sourceReference: "test-catalog:hinge-a", sourcePartIds },
    { id: "bom-row-rail", furnitureId: "cab-hardware-bom", hardwareId: "test-rail-b", name: "Örnek ray", quantity: 1, unit: "takım" },
    { id: "bom-row-seal", furnitureId: "cab-hardware-bom", hardwareId: "test-seal-c", name: "Örnek fitil", quantity: 1.25, unit: "m" }
  ];
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1, furniture: [request], hardwareItems
  });
  assert.equal(report.status, "ready");
  assert.equal(report.canExport, false);
  assert.deepEqual(report.exportBlockers, [
    "Açık donanım BOM satırları mevcut; JSON v1/CSV dışa aktarıcısı hardwareItems alanını kayıpsız destekleyene kadar dışa aktarım kapalıdır."
  ]);
  assert.deepEqual(report.result.hardwareItems, hardwareItems);
  assert.deepEqual(report.result.hardwareItems[0].sourcePartIds, sourcePartIds);
  assert.equal(report.result.parts.length, calculateCabinetProjectProduction({
    schemaVersion: 1, furniture: [request]
  }).parts.length);
  assert.equal(report.result.parts.some((part) => "hardwareId" in part), false);
  const panelSummary = calculateProjectMaterialConsumptionSummary(report.result);
  assert.equal(panelSummary.reduce((total, row) => total + row.totalQuantity, 0),
    report.result.parts.reduce((total, part) => total + part.quantity, 0));
  const legacy = calculateCabinetProjectProduction({
    schemaVersion: 1, furniture: [createRequest("cab-hardware-legacy")]
  });
  assert.equal("hardwareItems" in legacy, false);
});

test("geçersiz donanım BOM satırları projeyi bloklar ve kısmi sonuç döndürmez", () => {
  const base = {
    id: "bom-row-invalid", furnitureId: "cab-hardware-invalid",
    hardwareId: "test-hardware", name: "Örnek donanım", quantity: 1, unit: "adet"
  };
  const furnitureRequests = [createRequest("cab-hardware-invalid"), createRequest("cab-hardware-other")];
  const generatedParts = calculateCabinetProjectProduction({ schemaVersion: 1, furniture: furnitureRequests }).parts;
  const sameFurniturePartIds = generatedParts.filter((part) => part.furnitureId === "cab-hardware-invalid")
    .map((part) => part.id).sort();
  const otherFurniturePartId = generatedParts.find((part) => part.furnitureId === "cab-hardware-other").id;
  const invalidItems = [
    { ...base, furnitureId: "cab-missing" }, { ...base, quantity: 0 },
    { ...base, quantity: Number.POSITIVE_INFINITY },
    { ...base, quantity: Number.MAX_SAFE_INTEGER + 1 }, { ...base, unit: " " },
    { ...base, id: " " }, { ...base, sourceReference: " " }, { ...base, unexpected: true },
    { ...base, sourcePartIds: [] },
    { ...base, sourcePartIds: [sameFurniturePartIds[1], sameFurniturePartIds[0]] },
    { ...base, sourcePartIds: ["missing-part"] },
    { ...base, sourcePartIds: [otherFurniturePartId] }
  ];
  for (const item of invalidItems) {
    const report = calculateCabinetProjectProductionWithDiagnostics({
      schemaVersion: 1, furniture: furnitureRequests, hardwareItems: [item]
    });
    assert.equal(report.status, "blocked");
    assert.equal(report.canExport, false);
    assert.equal(report.result, null);
    assert.equal(report.blockedFurniture[0].code, "invalid-hardware");
  }
});

test("yinelenen donanım satırı kimlikleri ve hesaplanmamış mobilyaya bağlanan satırlar reddedilir", () => {
  const duplicate = {
    id: "bom-row-duplicate", furnitureId: "cab-hardware-duplicate",
    hardwareId: "test-hardware", name: "Örnek donanım", quantity: 1, unit: "adet"
  };
  const duplicateReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1, furniture: [createRequest("cab-hardware-duplicate")],
    hardwareItems: [duplicate, { ...duplicate, hardwareId: "test-other" }]
  });
  assert.equal(duplicateReport.status, "blocked");
  assert.equal(duplicateReport.result, null);
  assert.match(duplicateReport.blockedFurniture[0].message, /Yinelenen donanım kalemi kimliği/);
  const invalidFurniture = createRequest("cab-hardware-blocked", { furniture: { widthMm: 0 } });
  const blockedReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1, furniture: [invalidFurniture],
    hardwareItems: [{ ...duplicate, furnitureId: "cab-hardware-blocked" }]
  });
  assert.equal(blockedReport.status, "blocked");
  assert.equal(blockedReport.result, null);
  assert.ok(blockedReport.blockedFurniture.some((item) =>
    item.code === "invalid-hardware" && /konstrüksiyonu doğrulanmadığı/.test(item.message)
  ));
});

test("hardwareItems alanı liste değilse proje zarfı geçersiz sayılır", () => {
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1, furniture: [], hardwareItems: {}
  });
  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.match(report.projectErrors[0], /donanım kalemleri bir liste olmalıdır/);
});


test("karışık mobilya ailelerinde aynı malzeme kimliğinin çelişkili katalog adları projeyi atomik bloklar", () => {
  const cabinet = createRequest("cab-material-conflict", {
    furniture: { material: "MDF Lam Premium", materialId: "mdf-18" }
  });
  cabinet.materials = materials.map((entry) =>
    entry.id === "mdf-18" ? { ...entry, name: "MDF Lam Premium" } : entry
  );
  const bookshelf = createBookshelfRequest("book-material-conflict");
  const table = createTableRequest("table-material-conflict");

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [cabinet, bookshelf, table]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.canExport, false);
  assert.equal(report.result, null);
  assert.deepEqual(
    report.blockedFurniture.map((item) => [item.furnitureId, item.code]),
    [
      ["book-material-conflict", "invalid-material"],
      ["cab-material-conflict", "invalid-material"],
      ["table-material-conflict", "invalid-material"]
    ]
  );
  assert.match(report.firstError, /mdf-18.*book-material-conflict.*MDF Lam 18.*cab-material-conflict.*MDF Lam Premium/);
  assert.match(report.blockedFurniture[1].message, /cab-material-conflict/);
  assert.match(report.blockedFurniture[2].message, /table-material-conflict/);

  const expectedSources = [cabinet, bookshelf, table]
    .flatMap((request) => calculateCabinetProjectProduction({
      schemaVersion: 1,
      furniture: [request]
    }).parts)
    .filter((part) => part.materialId === "mdf-18")
    .map((part) => ({
      furnitureId: part.furnitureId,
      partId: part.id,
      materialLabel: part.material
    }))
    .sort((left, right) =>
      left.furnitureId < right.furnitureId ? -1 :
        left.furnitureId > right.furnitureId ? 1 :
          left.partId < right.partId ? -1 : left.partId > right.partId ? 1 : 0
    );
  const expectedConflict = { materialId: "mdf-18", sources: expectedSources };
  assert.deepEqual(report.blockedFurniture[0].materialIdentityConflict, expectedConflict);
  for (const item of report.blockedFurniture) {
    assert.deepEqual(item.materialIdentityConflict, expectedConflict);
  }
});

test("DOM-111 mixed-family diagnostics and first error remain stable when furniture order changes", () => {
  const cabinet = createRequest("cab-material-conflict", {
    furniture: { material: "MDF Lam Premium", materialId: "mdf-18" }
  });
  cabinet.materials = materials.map((entry) =>
    entry.id === "mdf-18" ? { ...entry, name: "MDF Lam Premium" } : entry
  );
  const bookshelf = createBookshelfRequest("book-material-conflict");
  const table = createTableRequest("table-material-conflict");
  const unsupported = createBookshelfRequest("sofa-unsupported-diagnostics");
  unsupported.family = "sofa";
  const requests = [cabinet, bookshelf, table, unsupported];
  const before = JSON.stringify(requests);

  const forward = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: requests
  });
  const reverse = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [...requests].reverse()
  });

  assert.equal(forward.status, "blocked");
  assert.equal(forward.canExport, false);
  assert.equal(forward.result, null);
  assert.deepEqual(forward.blockedFurniture, reverse.blockedFurniture);
  assert.deepEqual(forward.unsupportedFurniture, reverse.unsupportedFurniture);
  assert.deepEqual(forward.projectErrors, reverse.projectErrors);
  assert.equal(forward.firstError, reverse.firstError);
  assert.deepEqual(
    forward.blockedFurniture.map(({ furnitureId, code }) => [furnitureId, code]),
    [
      ["book-material-conflict", "invalid-material"],
      ["cab-material-conflict", "invalid-material"],
      ["table-material-conflict", "invalid-material"]
    ]
  );
  assert.deepEqual(
    forward.unsupportedFurniture.map(({ furnitureId, family, code, message }) => ({
      furnitureId, family, code, message
    })),
    [{
      furnitureId: "sofa-unsupported-diagnostics",
      family: "sofa",
      code: "unsupported-family",
      message: "Proje mobilya ailesi desteklenmiyor: sofa."
    }]
  );
  assert.match(forward.firstError, /mdf-18.*book-material-conflict.*cab-material-conflict/);
  const materialConflict = forward.blockedFurniture[0].materialIdentityConflict;
  assert.equal(materialConflict?.materialId, "mdf-18");
  assert.ok(materialConflict?.sources.some((source) =>
    source.furnitureId === "table-material-conflict" &&
    source.partId.startsWith("table-material-conflict-")
  ));
  assert.equal(JSON.stringify(requests), before);
});

test("normalleştirilmiş katalog adları mixed family üretimde birleşir, farklı kalınlıklar ayrı özetlenir", () => {
  const sharedMaterial = {
    id: "mdf-multi",
    name: "MDF Lam 18",
    category: "panel",
    thicknessesMm: [8, 18],
    unit: "mm"
  };
  const cabinet = createRequest("cab-material-normalized", {
    furniture: { material: "MDF Lam 18", materialId: "mdf-multi" },
    profile: { panelThicknessMmByGroup: { top: 8 } }
  });
  cabinet.materials = [
    ...materials,
    { ...sharedMaterial, name: "MDF   Lam 18" }
  ];
  cabinet.panelMaterialOverrides = { top: "mdf-8" };

  const bookshelf = createBookshelfRequest("book-material-normalized");
  bookshelf.furniture.materialId = "mdf-multi";
  bookshelf.furniture.material = "mdf lam 18";
  bookshelf.materials = [
    ...materials,
    { ...sharedMaterial, name: "mdf lam 18" }
  ];

  const table = createTableRequest("table-material-normalized");
  table.furniture.materialId = "mdf-multi";
  table.furniture.material = "MDF Lam 18";
  table.materials = [...tableMaterials, sharedMaterial];

  const before = JSON.stringify([cabinet, bookshelf, table]);
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [cabinet, bookshelf, table]
  });
  assert.equal(report.status, "ready", JSON.stringify(report.blockedFurniture));
  assert.ok(report.result);
  assert.equal(JSON.stringify([cabinet, bookshelf, table]), before);

  const summary = calculateProjectMaterialConsumptionSummary(report.result);
  const shared18 = summary.find((entry) => entry.materialId === "mdf-multi" && entry.thicknessMm === 18);
  const cabinetTop8 = summary.find((entry) => entry.materialId === "mdf-8" && entry.thicknessMm === 8);
  assert.ok(shared18);
  assert.deepEqual(shared18.furnitureIds, [
    "book-material-normalized",
    "cab-material-normalized",
    "table-material-normalized"
  ]);
  assert.ok(cabinetTop8);
  assert.deepEqual([cabinetTop8.furnitureIds, cabinetTop8.partLineCount, cabinetTop8.totalQuantity], [
    ["cab-material-normalized"], 1, 1
  ]);
});


test("kitaplık dikey bölücüleri proje Part listesi ve net malzeme özetinde korunur", () => {
  const bookshelf = createBookshelfRequest("book-divider-project");
  bookshelf.profile.shelfCount = 0;
  bookshelf.verticalDividers = [{
    id: "center",
    offsetFromInnerLeftMm: 373,
    thicknessMm: 18,
    materialId: "mdf-18",
    edgeBanding: { ...noBanding, left: true },
    grainDirection: "length"
  }];

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [bookshelf]
  });

  assert.equal(report.status, "ready");
  assert.equal(report.canExport, true);
  assert.equal(report.result.parts.length, 5);
  const divider = report.result.parts.find((part) => part.id === "book-divider-project-vertical-divider-center");
  assert.ok(divider);
  assert.deepEqual([
    divider.width, divider.length, divider.thickness, divider.quantity,
    divider.materialId, divider.offsetFromInnerLeftMm, divider.grainDirection
  ], [282, 2000, 18, 1, "mdf-18", 373, "length"]);

  const summary = calculateProjectMaterialConsumptionSummary(report.result);
  assert.equal(summary.length, 1);
  assert.equal(summary[0].materialId, "mdf-18");
  assert.equal(summary[0].totalQuantity, 5);
  assert.equal(summary[0].partIds.includes(divider.id), true);
  assert.equal(summary[0].edgeBanding.edgeCount, 1);
  assert.equal(summary[0].edgeBanding.totalLengthMm, 2000);
});


test("kitaplık bölme rafları proje parça listesi ve malzeme tüketimine eksiksiz aktarılır", () => {
  const bookshelf = createBookshelfRequest("book-shelves");
  bookshelf.profile.shelfCount = 0;
  bookshelf.verticalDividers = [{
    id: "center", offsetFromInnerLeftMm: 500, thicknessMm: 18, materialId: "mdf-18",
    edgeBanding: { ...noBanding }, grainDirection: "length"
  }];
  bookshelf.shelves = [
    {
      id: "left", leftOffsetMm: 0, rightOffsetMm: 500, heightFromInnerBottomMm: 400,
      frontOffsetMm: 0, depthMm: 282, thicknessMm: 8, materialId: "mdf-8",
      edgeBanding: { ...noBanding, top: true }, grainDirection: "length"
    },
    {
      id: "right", leftOffsetMm: 518, rightOffsetMm: 764, heightFromInnerBottomMm: 400,
      frontOffsetMm: 0, depthMm: 282, thicknessMm: 8, materialId: "mdf-8",
      edgeBanding: { ...noBanding, top: true }, grainDirection: "length"
    }
  ];
  const result = calculateCabinetProjectProduction({ schemaVersion: 1, furniture: [bookshelf] });
  const shelves = result.parts.filter((part) => part.id.startsWith("book-shelves-shelf-"));
  assert.deepEqual(shelves.map((part) => [
    part.id, part.width, part.length, part.thickness, part.quantity, part.materialId
  ]), [
    ["book-shelves-shelf-left", 282, 500, 8, 1, "mdf-8"],
    ["book-shelves-shelf-right", 282, 246, 8, 1, "mdf-8"]
  ]);
  const mdf8 = calculateProjectMaterialConsumptionSummary(result).find((entry) => entry.materialId === "mdf-8");
  assert.ok(mdf8);
  assert.equal(mdf8.totalQuantity, 2);
  assert.equal(mdf8.partLineCount, 2);
  assert.deepEqual(mdf8.partIds, ["book-shelves-shelf-left", "book-shelves-shelf-right"]);
  assert.equal(mdf8.panelAreaM2, 0.210372);
  assert.equal(mdf8.volumeM3, 0.001682976);
  assert.equal(mdf8.edgeBanding.edgeCount, 2);
});


test("özel panel ailesi proje Part, net tüketim ve açık kesit geometrisi akışına bağlanır", () => {
  const request = {
    schemaVersion: 1,
    family: "panel",
    furniture: {
      id: "custom-worktop",
      name: "Özel tezgâh",
      widthMm: 2000.04,
      lengthMm: 600.04,
      thicknessMm: 38.04,
      quantity: 2,
      material: "Legacy",
      materialId: "worktop-38"
    },
    profile: {
      edgeBanding: { top: true, bottom: false, left: true, right: true },
      grainDirection: "length"
    },
    materials: [{
      id: "worktop-38",
      name: "Kompakt Tezgâh",
      category: "panel",
      thicknessesMm: [38],
      unit: "mm"
    }]
  };

  const baseline = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [request]
  });
  assert.equal(baseline.status, "ready", baseline.firstError ?? "Özel panel üretimi hazır olmalı.");
  assert.equal(baseline.canExport, true);
  assert.ok(baseline.result);
  assert.deepEqual(baseline.result.furniture, [{
    furnitureId: "custom-worktop",
    family: "panel",
    overallDimensionsMm: { width: 2000, length: 600, thickness: 38 }
  }]);

  const part = baseline.result.parts[0];
  assert.deepEqual(
    [part.id, part.group, part.width, part.length, part.thickness, part.quantity, part.materialId, part.grainDirection],
    ["custom-worktop-panel", "panel", 2000, 600, 38, 2, "worktop-38", "length"]
  );

  const withCutout = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [request],
    panelCutouts: [{
      partId: part.id,
      geometry: {
        schemaVersion: 1,
        widthMm: part.width,
        lengthMm: part.length,
        thicknessMm: part.thickness,
        outerEdgeBanding: part.edgeBanding,
        cutouts: [{
          id: "explicit-service-opening",
          xMm: 100,
          yMm: 100,
          widthMm: 300,
          lengthMm: 200,
          edgeBanding: { top: true, bottom: false, left: false, right: false }
        }]
      }
    }]
  });

  assert.equal(withCutout.status, "ready", withCutout.firstError ?? "Açık kesit geometrisi doğrulanmalı.");
  assert.equal(withCutout.canExport, false);
  assert.ok(withCutout.exportBlockers.some((message) => message.includes("panelGeometry")));
  assert.ok(withCutout.result);
  const profiledPart = withCutout.result.parts[0];
  assert.equal(profiledPart.panelGeometry?.netFaceAreaMm2, 1_140_000);
  assert.equal(profiledPart.quantity, 2);

  const summary = calculateProjectMaterialConsumptionSummary(withCutout.result);
  assert.equal(summary.length, 1);
  assert.equal(summary[0].materialId, "worktop-38");
  assert.equal(summary[0].thicknessMm, 38);
  assert.equal(summary[0].totalQuantity, 2);
  assert.equal(summary[0].panelAreaM2, 2.28);
  assert.equal(summary[0].volumeM3, 0.08664);
  assert.equal(summary[0].edgeBanding.totalLengthMm, 7000);
});


test("proje üretimi farklı mobilya aileleri arasında yinelenen stable Part ID oluşmasını engeller", () => {
  const bookshelf = createBookshelfRequest("collision-unit");
  bookshelf.profile.shelfCount = 0;
  bookshelf.shelves = [{
    id: "top",
    leftOffsetMm: 0,
    rightOffsetMm: 764,
    heightFromInnerBottomMm: 500,
    frontOffsetMm: 0,
    depthMm: 282,
    thicknessMm: 18,
    materialId: "mdf-18",
    edgeBanding: { ...noBanding },
    grainDirection: "length"
  }];
  const table = createTableRequest("collision-unit-shelf");

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [bookshelf, table]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.canExport, false);
  assert.equal(report.result, null);
  const collision = report.blockedFurniture.find((item) => item.furnitureId === table.furniture.id);
  assert.ok(collision, "Çakışan masa mobilyası blocked tanısı taşımalı.");
  assert.equal(collision.code, "invalid-construction");
  assert.match(
    collision.message,
    /yinelenen üretim parçası kimliği: collision-unit-shelf-top/
  );
});

function createOpaqueThrownValueForProjectProductionTests() {
  const traps = { getPrototypeOf: 0, get: 0, ownKeys: 0, getOwnPropertyDescriptor: 0 };
  const thrown = new Proxy({}, {
    getPrototypeOf() { traps.getPrototypeOf += 1; throw new Error("opaque thrown value inspected"); },
    get() { traps.get += 1; throw new Error("opaque thrown value inspected"); },
    ownKeys() { traps.ownKeys += 1; throw new Error("opaque thrown value inspected"); },
    getOwnPropertyDescriptor() { traps.getOwnPropertyDescriptor += 1; throw new Error("opaque thrown value inspected"); }
  });
  return { thrown, traps };
}

test("DOM-238 furniture identity catch never rereads a hostile family getter or reflects on the thrown value", () => {
  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  let familyReads = 0;
  const request = {};
  Object.defineProperties(request, {
    furniture: { enumerable: true, get() { throw thrown; } },
    family: { enumerable: true, get() { familyReads += 1; throw thrown; } }
  });

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [request]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.deepEqual(report.blockedFurniture.map(({ furnitureId, family, code, message }) => ({
    furnitureId, family, code, message
  })), [{
    furnitureId: null,
    family: null,
    code: "invalid-request",
    message: "Projenin 1. mobilya konstrüksiyon isteği.furniture own enumerable data property olmalıdır."
  }]);
  assert.equal(familyReads, 0);
  assert.deepEqual(traps, { getPrototypeOf: 0, get: 0, ownKeys: 0, getOwnPropertyDescriptor: 0 });
});

test("DOM-238 unsupported family catch preserves registered errors without rereading the family accessor", () => {
  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  let familyReads = 0;
  const request = {
    furniture: { id: "cab-opaque-family" },
    get family() { familyReads += 1; throw thrown; }
  };

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [request]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.deepEqual(report.unsupportedFurniture.map(({ furnitureId, family, code, message }) => ({
    furnitureId, family, code, message
  })), [{
    furnitureId: "cab-opaque-family",
    family: null,
    code: "unsupported-family",
    message: "Projenin 1. mobilya ailesi.family own enumerable data property olmalıdır."
  }]);
  assert.equal(familyReads, 0);
  assert.deepEqual(traps, { getPrototypeOf: 0, get: 0, ownKeys: 0, getOwnPropertyDescriptor: 0 });
});

test("DOM-238 drawer-group identity catch does not inspect opaque thrown values", () => {
  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  const drawer = {
    furniture: { id: "cab-drawer-opaque" },
    get drawerGroup() { throw thrown; }
  };

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-drawer-opaque")],
    drawerBoxes: [drawer]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture.some((item) =>
    item.furnitureId === "cab-drawer-opaque" &&
    item.code === "invalid-drawer" &&
    item.message === "Projenin 1. çekmece grubu isteği.drawerGroup own enumerable data property olmalıdır."
  ), true);
  assert.deepEqual(traps, { getPrototypeOf: 0, get: 0, ownKeys: 0, getOwnPropertyDescriptor: 0 });
});

test("DOM-238 hardware and edge-band parser catches do not reflect on opaque thrown values", () => {
  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  const hostileRow = new Proxy({}, { ownKeys() { throw thrown; } });
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-parser-opaque")],
    hardwareItems: [hostileRow],
    edgeBandingAssignments: [hostileRow]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture.some((item) =>
    item.code === "invalid-hardware" &&
    item.message === "Projenin 1. donanım kalemi güvenli biçimde incelenemedi."
  ), true);
  assert.equal(report.blockedFurniture.some((item) =>
    item.code === "invalid-edge-banding" &&
    item.message === "Projenin 1. kenar bandı ataması güvenli biçimde incelenemedi."
  ), true);
  assert.deepEqual(traps, { getPrototypeOf: 0, get: 0, ownKeys: 0, getOwnPropertyDescriptor: 0 });
});

test("DOM-238 registered hardware and edge-band validation diagnostics remain specific", () => {
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-parser-validation")],
    hardwareItems: [{
      id: "hardware-invalid-quantity",
      furnitureId: "cab-parser-validation",
      hardwareId: "hinge",
      name: "Menteşe",
      quantity: 0,
      unit: "adet"
    }],
    edgeBandingAssignments: [{
      partId: "cab-parser-validation-top",
      edgeBandingId: "edge-01",
      unit: "m2"
    }]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture.some((item) =>
    item.code === "invalid-hardware" && /donanım adedi pozitif/.test(item.message)
  ), true);
  assert.equal(report.blockedFurniture.some((item) =>
    item.code === "invalid-edge-banding" && /birimi yalnızca mm veya m/.test(item.message)
  ), true);
});


test("DOM-238 unsupported string family remains attached to the diagnostic without unsafe coercion", () => {
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [{
      schemaVersion: 1,
      furniture: { id: "cab-custom-family" },
      family: "custom-family"
    }]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.deepEqual(report.unsupportedFurniture, [{
    furnitureId: "cab-custom-family",
    family: "custom-family",
    code: "unsupported-family",
    message: "Proje mobilya ailesi desteklenmiyor: custom-family."
  }]);
});

test("DOM-239 cabinet construction preserves registered diagnostics and rejects opaque throws without reflection", () => {
  const invalid = createRequest("cab-dom239-invalid");
  invalid.profile.panelThicknessMm = 0;
  const invalidReport = calculateCabinetProjectProductionWithDiagnostics({ schemaVersion: 1, furniture: [invalid] });
  assert.equal(invalidReport.status, "blocked");
  assert.equal(invalidReport.canExport, false);
  assert.equal(invalidReport.result, null);
  assert.equal(invalidReport.blockedFurniture[0].message, "Gövde panel kalınlığı sıfırdan büyük ve sonlu bir mm değeri olmalıdır.");

  const materialConflict = createRequest("cab-dom239-material");
  materialConflict.panelMaterialOverrides = { top: "missing-panel" };
  const materialReport = calculateCabinetProjectProductionWithDiagnostics({ schemaVersion: 1, furniture: [materialConflict] });
  assert.equal(materialReport.status, "blocked");
  assert.equal(materialReport.result, null);
  assert.match(materialReport.blockedFurniture[0].message, /missing-panel.*katalogda bulunamadı/);

  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  const hostile = createRequest("cab-dom239-opaque");
  Object.defineProperty(hostile, "profile", { enumerable: true, get() { throw thrown; } });
  const hostileReport = calculateCabinetProjectProductionWithDiagnostics({ schemaVersion: 1, furniture: [hostile] });
  assert.equal(hostileReport.status, "blocked");
  assert.equal(hostileReport.canExport, false);
  assert.equal(hostileReport.result, null);
  assert.equal(hostileReport.blockedFurniture[0].message, "Dolap konstrüksiyonu güvenli biçimde doğrulanamadı.");
  assert.deepEqual(traps, { getPrototypeOf: 0, get: 0, ownKeys: 0, getOwnPropertyDescriptor: 0 });
});

test("DOM-239 wardrobe construction preserves registered diagnostics and rejects opaque throws without reflection", () => {
  const invalid = { ...createRequest("wardrobe-dom239-invalid"), family: "wardrobe", verticalDividers: "invalid" };
  const invalidReport = calculateCabinetProjectProductionWithDiagnostics({ schemaVersion: 1, furniture: [invalid] });
  assert.equal(invalidReport.status, "blocked");
  assert.equal(invalidReport.canExport, false);
  assert.equal(invalidReport.result, null);
  assert.equal(invalidReport.blockedFurniture[0].message, "Gardırop dikey bölücüleri açıkça bir liste olmalıdır.");

  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  const hostile = { ...createRequest("wardrobe-dom239-opaque"), family: "wardrobe" };
  Object.defineProperty(hostile, "verticalDividers", { enumerable: true, get() { throw thrown; } });
  const hostileReport = calculateCabinetProjectProductionWithDiagnostics({ schemaVersion: 1, furniture: [hostile] });
  assert.equal(hostileReport.status, "blocked");
  assert.equal(hostileReport.canExport, false);
  assert.equal(hostileReport.result, null);
  assert.equal(hostileReport.blockedFurniture[0].message, "Gardırop konstrüksiyon isteği alanları own enumerable data property olmalıdır.");
  assert.deepEqual(traps, { getPrototypeOf: 0, get: 0, ownKeys: 0, getOwnPropertyDescriptor: 0 });
});

test("DOM-240A bookshelf construction preserves registered diagnostics and rejects opaque throws without reflection", () => {
  const invalid = createBookshelfRequest("book-dom240-invalid");
  invalid.verticalDividers = "invalid";
  const invalidReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [invalid]
  });

  assert.equal(invalidReport.status, "blocked");
  assert.equal(invalidReport.canExport, false);
  assert.equal(invalidReport.result, null);
  assert.match(
    invalidReport.blockedFurniture[0].message,
    /^Kitaplık dikey bölücüleri en fazla \d+ kayıt içeren bir liste olmalıdır\.$/
  );

  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  const hostile = createBookshelfRequest("book-dom240-opaque");
  Object.defineProperty(hostile, "verticalDividers", {
    enumerable: true,
    get() { throw thrown; }
  });

  const hostileReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [hostile]
  });

  assert.equal(hostileReport.status, "blocked");
  assert.equal(hostileReport.canExport, false);
  assert.equal(hostileReport.result, null);
  assert.equal(
    hostileReport.blockedFurniture[0].message,
    "Kitaplık konstrüksiyon isteği alanları own enumerable data property olmalıdır."
  );
  assert.deepEqual(traps, {
    getPrototypeOf: 0,
    get: 0,
    ownKeys: 0,
    getOwnPropertyDescriptor: 0
  });
});



test("DOM-240B table construction preserves registered diagnostics and rejects opaque throws without reflection", () => {
  const invalid = {
    schemaVersion: 1,
    family: "table",
    furniture: {
      id: "table-dom240b-invalid",
      widthMm: 0,
      lengthMm: 700,
      heightMm: 750,
      material: "Legacy MDF"
    },
    profile: {},
    materials: []
  };
  const invalidReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [invalid]
  });

  assert.equal(invalidReport.status, "blocked");
  assert.equal(invalidReport.canExport, false);
  assert.equal(invalidReport.result, null);
  assert.equal(
    invalidReport.blockedFurniture[0].message,
    "Masa tablası genişliği sıfırdan büyük ve sonlu bir mm değeri olmalıdır."
  );

  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  const hostile = {
    schemaVersion: 1,
    family: "table",
    furniture: {
      id: "table-dom240b-opaque",
      widthMm: 1200,
      lengthMm: 700,
      heightMm: 750,
      material: "Legacy MDF"
    },
    materials: []
  };
  Object.defineProperty(hostile, "profile", {
    enumerable: true,
    get() { throw thrown; }
  });

  const hostileReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [hostile]
  });

  assert.equal(hostileReport.status, "blocked");
  assert.equal(hostileReport.canExport, false);
  assert.equal(hostileReport.result, null);
  assert.equal(
    hostileReport.blockedFurniture[0].message,
    "Masa konstrüksiyon isteği alanları own enumerable data property olmalıdır."
  );
  assert.deepEqual(traps, {
    getPrototypeOf: 0,
    get: 0,
    ownKeys: 0,
    getOwnPropertyDescriptor: 0
  });
});

test("DOM-240C TV-unit construction preserves registered diagnostics and rejects opaque throws without reflection", () => {
  const invalid = createTvUnitRequest("tv-dom240c-invalid");
  invalid.verticalDividers = "invalid";
  const invalidReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [invalid]
  });

  assert.equal(invalidReport.status, "blocked");
  assert.equal(invalidReport.canExport, false);
  assert.equal(invalidReport.result, null);
  assert.equal(
    invalidReport.blockedFurniture[0].message,
    "TV ünitesi dikey bölücüleri bir liste olmalıdır."
  );

  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  const hostile = createTvUnitRequest("tv-dom240c-opaque");
  let hostileGetterRuns = 0;
  Object.defineProperty(hostile, "verticalDividers", {
    enumerable: true,
    get() { hostileGetterRuns += 1; throw thrown; }
  });

  const hostileReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [hostile]
  });

  assert.equal(hostileReport.status, "blocked");
  assert.equal(hostileReport.canExport, false);
  assert.equal(hostileReport.result, null);
  assert.equal(hostileGetterRuns, 0);
  assert.equal(
    hostileReport.blockedFurniture[0].message,
    "TV ünitesi isteği alanları own enumerable data property olmalıdır."
  );
  assert.deepEqual(traps, {
    getPrototypeOf: 0,
    get: 0,
    ownKeys: 0,
    getOwnPropertyDescriptor: 0
  });
});

test("DOM-240D custom-panel construction preserves registered diagnostics and rejects opaque throws without reflection", () => {
  const invalid = {
    schemaVersion: 1,
    family: "panel",
    furniture: {
      id: "panel-dom240d-invalid",
      name: "Özel panel",
      widthMm: 0,
      lengthMm: 250,
      thicknessMm: 18,
      quantity: 1,
      material: "Legacy MDF"
    },
    profile: {
      edgeBanding: { top: false, bottom: false, left: false, right: false },
      grainDirection: "length"
    },
    materials: []
  };
  const invalidReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [invalid]
  });

  assert.equal(invalidReport.status, "blocked");
  assert.equal(invalidReport.canExport, false);
  assert.equal(invalidReport.result, null);
  assert.equal(
    invalidReport.blockedFurniture[0].message,
    "Özel panel genişliği sıfırdan büyük ve sonlu bir mm değeri olmalıdır."
  );

  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  const hostile = {
    schemaVersion: 1,
    family: "panel",
    furniture: {
      id: "panel-dom240d-opaque",
      name: "Özel panel",
      widthMm: 900,
      lengthMm: 250,
      thicknessMm: 18,
      quantity: 1,
      material: "Legacy MDF"
    },
    materials: []
  };
  Object.defineProperty(hostile, "profile", {
    enumerable: true,
    get() { throw thrown; }
  });

  const hostileReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [hostile]
  });

  assert.equal(hostileReport.status, "blocked");
  assert.equal(hostileReport.canExport, false);
  assert.equal(hostileReport.result, null);
  assert.equal(
    hostileReport.blockedFurniture[0].message,
    // DOM-414: the accessor profile field is rejected at the descriptor copy
    // boundary with its registered diagnostic; the getter never runs.
    "Özel panel konstrüksiyon isteği alanları own enumerable data property olmalıdır."
  );
  assert.deepEqual(traps, {
    getPrototypeOf: 0,
    get: 0,
    ownKeys: 0,
    getOwnPropertyDescriptor: 0
  });
});



test("DOM-241 drawer-box construction preserves registered diagnostics and blocks opaque throws without reflection", () => {
  const furnitureId = "drawer-dom241-invalid";
  const invalidDrawer = createDrawerRequest(furnitureId, "drawer-invalid", {
    spec: { outerWidth: 0 }
  });
  const invalidReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest(furnitureId)],
    drawerBoxes: [invalidDrawer]
  });
  const invalidDiagnostic = invalidReport.blockedFurniture.find((item) => item.code === "invalid-drawer");

  assert.equal(invalidReport.status, "blocked");
  assert.equal(invalidReport.canExport, false);
  assert.equal(invalidReport.result, null);
  assert.equal(
    invalidDiagnostic?.message,
    "Çekmece kutusu dış genişliği sıfırdan büyük ve sonlu bir mm değeri olmalıdır."
  );

  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  const hostileDrawer = createDrawerRequest("drawer-dom241-opaque", "drawer-opaque");
  Object.defineProperty(hostileDrawer, "spec", {
    enumerable: true,
    get() { throw thrown; }
  });
  const hostileReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("drawer-dom241-opaque")],
    drawerBoxes: [hostileDrawer]
  });
  const hostileDiagnostic = hostileReport.blockedFurniture.find((item) => item.code === "invalid-drawer");

  assert.equal(hostileReport.status, "blocked");
  assert.equal(hostileReport.canExport, false);
  assert.equal(hostileReport.result, null);
  // DOM-416: the drawer-box leaf now registers the root copy-boundary
  // accessor diagnostic, which the consumer preserves (DOM-414 precedent).
  assert.equal(
    hostileDiagnostic?.message,
    "Çekmece kutusu konstrüksiyon isteği alanları own enumerable data property olmalıdır."
  );
  assert.deepEqual(traps, {
    getPrototypeOf: 0,
    get: 0,
    ownKeys: 0,
    getOwnPropertyDescriptor: 0
  });
});

test("DOM-241B panel-cutout geometry preserves registered diagnostics and blocks opaque throws without reflection", () => {
  const furnitureId = "cab-dom241b-diagnostics";
  const furniture = createRequest(furnitureId);
  const base = calculateCabinetProjectProduction({
    schemaVersion: 1,
    furniture: [furniture]
  });
  const part = base.parts.find((entry) => entry.id === furnitureId + "-top");
  assert.ok(part);

  const invalidReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [furniture],
    panelCutouts: [{
      partId: part.id,
      geometry: {
        schemaVersion: 1,
        widthMm: 0,
        lengthMm: part.length,
        thicknessMm: part.thickness,
        outerEdgeBanding: part.edgeBanding,
        cutouts: []
      }
    }]
  });
  const invalidDiagnostic = invalidReport.blockedFurniture.find(
    (item) => item.code === "invalid-panel-geometry"
  );

  assert.equal(invalidReport.status, "blocked");
  assert.equal(invalidReport.canExport, false);
  assert.equal(invalidReport.result, null);
  assert.equal(
    invalidDiagnostic?.message,
    "Panel genişliği pozitif ve sonlu bir mm değeri olmalıdır."
  );

  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  const hostileGeometry = {
    widthMm: part.width,
    lengthMm: part.length,
    thicknessMm: part.thickness,
    outerEdgeBanding: part.edgeBanding,
    cutouts: []
  };
  Object.defineProperty(hostileGeometry, "schemaVersion", {
    enumerable: true,
    get() { throw thrown; }
  });

  const hostileReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [furniture],
    panelCutouts: [{ partId: part.id, geometry: hostileGeometry }]
  });
  const hostileDiagnostic = hostileReport.blockedFurniture.find(
    (item) => item.code === "invalid-panel-geometry"
  );

  assert.equal(hostileReport.status, "blocked");
  assert.equal(hostileReport.canExport, false);
  assert.equal(hostileReport.result, null);
  // DOM-401: the leaf now rejects accessor fields with its own registered
  // diagnostic (getter never runs), which the consumer preserves verbatim.
  assert.equal(
    hostileDiagnostic?.message,
    "Panel kesit geometrisi boş veya erişimci içeren alan taşıyamaz."
  );
  assert.deepEqual(traps, {
    getPrototypeOf: 0,
    get: 0,
    ownKeys: 0,
    getOwnPropertyDescriptor: 0
  });
});


test("DOM-243 root project request failures return one opaque-safe blocked report", () => {
  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  let schemaVersionReads = 0;
  const request = new Proxy({}, {
    get(_target, property) {
      if (property === "schemaVersion") {
        schemaVersionReads += 1;
        throw thrown;
      }
      return undefined;
    }
  });

  const report = calculateCabinetProjectProductionWithDiagnostics(request);
  const fallback = "Desteklenmeyen proje üretim şema sürümü.";

  assert.equal(schemaVersionReads, 0);
  assert.equal(report.status, "blocked");
  assert.equal(report.canExport, false);
  assert.equal(report.isEmpty, false);
  assert.deepEqual(report.supportedFurniture, []);
  assert.deepEqual(report.unsupportedFurniture, []);
  assert.deepEqual(report.blockedFurniture, []);
  assert.deepEqual(report.projectErrors, [fallback]);
  assert.equal(report.firstError, fallback);
  assert.deepEqual(report.exportBlockers, []);
  assert.equal(report.result, null);
  assert.deepEqual(traps, {
    getPrototypeOf: 0,
    get: 0,
    ownKeys: 0,
    getOwnPropertyDescriptor: 0
  });
});

test("DOM-243 late project iteration failures discard accumulated parts and preserve registered diagnostics", () => {
  const { thrown, traps } = createOpaqueThrownValueForProjectProductionTests();
  const rejectingDrawer = new Proxy({}, {
    getOwnPropertyDescriptor() { throw thrown; }
  });
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-dom243-partial")],
    drawerBoxes: [rejectingDrawer]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.canExport, false);
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture.some((item) =>
    item.code === "invalid-drawer" &&
    item.message === "Projenin 1. mobilya konstrüksiyon isteği.furniture güvenli biçimde incelenemedi."
  ), true);
  assert.deepEqual(traps, {
    getPrototypeOf: 0,
    get: 0,
    ownKeys: 0,
    getOwnPropertyDescriptor: 0
  });

  const registeredMessage = "Kayıtlı proje zarfı doğrulama tanısı korunmalı.";
  const registeredFurniture = new Proxy({}, {
    getOwnPropertyDescriptor() { throw createSafeValidationError(registeredMessage); }
  });
  const registeredReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [registeredFurniture]
  });

  assert.equal(registeredReport.status, "blocked");
  assert.equal(registeredReport.blockedFurniture[0]?.code, "invalid-request");
  assert.equal(registeredReport.blockedFurniture[0]?.message, registeredMessage);
  assert.equal(registeredReport.firstError, registeredMessage);
  assert.equal(registeredReport.result, null);
});


test("DOM-306 explicit edge-band catalogue resolves stable IDs without changing the assignment unit", () => {
  const request = createRequest("cab-dom306-catalog");
  request.profile.edgeBandingByGroup.top.top = true;

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [request],
    edgeBandingCatalog: [{ id: "pvc-white", name: "PVC Beyaz" }],
    edgeBandingAssignments: [{
      partId: "cab-dom306-catalog-top",
      edge: "top",
      edgeBandingId: "pvc-white",
      unit: "m"
    }]
  });

  assert.equal(report.status, "ready");
  assert.equal(report.result?.parts.find((part) => part.id === "cab-dom306-catalog-top")
    ?.edgeBandingByEdge?.top?.edgeBandingId, "pvc-white");
  assert.equal(report.result?.parts.find((part) => part.id === "cab-dom306-catalog-top")
    ?.edgeBandingByEdge?.top?.unit, "m");
  assert.equal(report.canExport, false);
});

test("DOM-306 unknown Part and unknown edge-band catalogue references block the complete project", () => {
  const request = createRequest("cab-dom306-reference");
  request.profile.edgeBandingByGroup.top.top = true;

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [request],
    edgeBandingCatalog: [{ id: "pvc-known", name: "PVC Bilinen" }],
    edgeBandingAssignments: [
      { partId: "missing-part", edge: "top", edgeBandingId: "pvc-known", unit: "mm" },
      { partId: "cab-dom306-reference-top", edge: "top", edgeBandingId: "pvc-missing", unit: "m" }
    ]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture.some((item) =>
    item.code === "invalid-edge-banding" && /missing-part.*proje üretim parçasında bulunamadı/.test(item.message)
  ), true);
  assert.equal(report.blockedFurniture.some((item) =>
    item.code === "invalid-edge-banding" && /pvc-missing.*proje kataloğunda bulunamadı/.test(item.message)
  ), true);
});

test("DOM-306 duplicate edge-band catalogue IDs are rejected even when labels differ", () => {
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-dom306-duplicate-catalog")],
    edgeBandingCatalog: [
      { id: "pvc-duplicate", name: "PVC Beyaz" },
      { id: "pvc-duplicate", name: "PVC Siyah" }
    ]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture.some((item) =>
    item.code === "invalid-edge-banding" && /katalog kimliği yineleniyor: pvc-duplicate/.test(item.message)
  ), true);
});

test("DOM-306 legacy edge-band assignments without a catalogue remain calculable but explicitly non-exportable", () => {
  const request = createRequest("cab-dom306-legacy");
  request.profile.edgeBandingByGroup.top.top = true;

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [request],
    edgeBandingAssignments: [{
      partId: "cab-dom306-legacy-top",
      edge: "top",
      edgeBandingId: "pvc-legacy",
      unit: "mm"
    }]
  });

  assert.equal(report.status, "ready");
  assert.ok(report.result);
  assert.equal(report.canExport, false);
  assert.ok(report.exportBlockers.some((message) => /katalog listesi verilmedi.*referansları doğrulanmadı/.test(message)));
});


test("DOM-308 edge-band catalogue accessors are rejected without executing getters or exposing partial Parts", () => {
  let idGetterCalls = 0;
  let nameGetterCalls = 0;
  const entry = Object.defineProperties({}, {
    id: {
      enumerable: true,
      get() {
        idGetterCalls += 1;
        return "pvc-safe";
      }
    },
    name: {
      enumerable: true,
      get() {
        nameGetterCalls += 1;
        return "PVC Güvenli";
      }
    }
  });

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-dom308-accessor")],
    edgeBandingCatalog: [entry]
  });

  assert.equal(idGetterCalls, 0);
  assert.equal(nameGetterCalls, 0);
  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture.some((item) => item.code === "invalid-edge-banding"), true);
});

test("DOM-308 edge-band catalogue rejects inherited, symbol and non-enumerable record fields", () => {
  const inherited = Object.assign(Object.create({ vendor: "legacy" }), {
    id: "pvc-inherited",
    name: "PVC Inherited"
  });
  const symbolEntry = { id: "pvc-symbol", name: "PVC Symbol" };
  Object.defineProperty(symbolEntry, Symbol("metadata"), { value: "hidden" });
  const hiddenEntry = { id: "pvc-hidden", name: "PVC Hidden" };
  Object.defineProperty(hiddenEntry, "metadata", { value: "hidden" });

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-dom308-record-shapes")],
    edgeBandingCatalog: [inherited, symbolEntry, hiddenEntry]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture.filter((item) => item.code === "invalid-edge-banding").length, 3);
});

test("DOM-308 edge-band catalogue arrays reject sparse and accessor slots without executing them", () => {
  let getterCalls = 0;
  const accessorCatalog = new Array(1);
  Object.defineProperty(accessorCatalog, "0", {
    enumerable: true,
    get() {
      getterCalls += 1;
      return { id: "pvc-accessor-slot", name: "PVC Accessor Slot" };
    }
  });
  const sparseCatalog = new Array(1);

  for (const [id, catalog] of [
    ["accessor-slot", accessorCatalog],
    ["sparse-slot", sparseCatalog]
  ]) {
    const report = calculateCabinetProjectProductionWithDiagnostics({
      schemaVersion: 1,
      furniture: [createRequest("cab-dom308-array-" + id)],
      edgeBandingCatalog: catalog
    });
    assert.equal(report.status, "blocked");
    assert.equal(report.result, null);
    assert.equal(report.blockedFurniture.some((item) => item.code === "invalid-edge-banding"), true);
  }

  assert.equal(getterCalls, 0);
});

test("DOM-308 edge-band catalogue proxy reflection failures are contained without partial Parts", () => {
  const traps = { getPrototypeOf: 0, get: 0, ownKeys: 0, getOwnPropertyDescriptor: 0 };
  const entry = new Proxy({ id: "pvc-proxy", name: "PVC Proxy" }, {
    getPrototypeOf() {
      traps.getPrototypeOf += 1;
      throw new Error("opaque catalogue reflection failure");
    },
    get() {
      traps.get += 1;
      throw new Error("catalogue property access must not run");
    },
    ownKeys() {
      traps.ownKeys += 1;
      throw new Error("catalogue keys must not run after prototype failure");
    },
    getOwnPropertyDescriptor() {
      traps.getOwnPropertyDescriptor += 1;
      throw new Error("catalogue descriptors must not run after prototype failure");
    }
  });

  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-dom308-proxy")],
    edgeBandingCatalog: [entry]
  });

  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.deepEqual(traps, {
    getPrototypeOf: 1,
    get: 0,
    ownKeys: 0,
    getOwnPropertyDescriptor: 0
  });
});

test("DOM-377 production envelope, identity, hardware, assignment and cutout readers reject accessor and sparse inputs without executing getters", () => {
  const defineAccessor = (target, key, value) => {
    let runs = 0;
    Object.defineProperty(target, key, {
      enumerable: true,
      get() { runs += 1; return value; }
    });
    return () => runs;
  };

  const envelope = { furniture: [createRequest("cab-dom377-env")] };
  const envelopeRuns = defineAccessor(envelope, "schemaVersion", 1);
  const envelopeReport = calculateCabinetProjectProductionWithDiagnostics(envelope);
  assert.equal(envelopeReport.status, "blocked");
  assert.equal(envelopeReport.result, null);
  assert.deepEqual(envelopeReport.projectErrors, [
    "Proje üretim isteği.schemaVersion own enumerable data property olmalıdır."
  ]);
  assert.equal(envelopeRuns(), 0);

  const byFurniture = createRequest("cab-dom377-id");
  const idRuns = defineAccessor(byFurniture.furniture, "id", "cab-dom377-id");
  const idReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [byFurniture]
  });
  assert.equal(idReport.status, "blocked");
  assert.equal(idReport.result, null);
  assert.equal(idReport.blockedFurniture[0]?.code, "invalid-request");
  assert.equal(idRuns(), 0);

  const byFamily = createRequest("cab-dom377-family");
  const familyRuns = defineAccessor(byFamily, "family", undefined);
  const familyReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [byFamily]
  });
  assert.equal(familyReport.status, "blocked");
  assert.equal(familyReport.result, null);
  assert.equal(familyReport.unsupportedFurniture[0]?.code, "unsupported-family");
  assert.equal(familyRuns(), 0);

  const hardware = {
    id: "hw-dom377",
    furnitureId: "cab-dom377-hw",
    hardwareId: "hinge",
    name: "Hinge",
    unit: "piece",
    sourceReference: "dom377"
  };
  const quantityRuns = defineAccessor(hardware, "quantity", 2);
  const hardwareReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-dom377-hw")],
    hardwareItems: [hardware]
  });
  assert.equal(hardwareReport.status, "blocked");
  assert.equal(hardwareReport.result, null);
  assert.equal(hardwareReport.blockedFurniture.some((item) => item.code === "invalid-hardware"), true);
  assert.equal(quantityRuns(), 0);

  const assignment = { edgeBandingId: "band-dom377", unit: "mm" };
  const partIdRuns = defineAccessor(assignment, "partId", "cab-dom377-assign-top");
  const assignmentReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-dom377-assign")],
    edgeBandingAssignments: [assignment]
  });
  assert.equal(assignmentReport.status, "blocked");
  assert.equal(assignmentReport.result, null);
  assert.equal(assignmentReport.blockedFurniture.some((item) => item.code === "invalid-edge-banding"), true);
  assert.equal(partIdRuns(), 0);

  const cutout = {
    geometry: {
      schemaVersion: 1,
      widthMm: 800,
      lengthMm: 560,
      thicknessMm: 18,
      outerEdgeBanding: { top: false, bottom: false, left: false, right: false },
      cutouts: []
    }
  };
  const cutoutRuns = defineAccessor(cutout, "partId", "cab-dom377-cut-top");
  const cutoutReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-dom377-cut")],
    panelCutouts: [cutout]
  });
  assert.equal(cutoutReport.status, "blocked");
  assert.equal(cutoutReport.result, null);
  assert.equal(cutoutReport.blockedFurniture.some((item) => item.code === "invalid-panel-geometry"), true);
  assert.equal(cutoutRuns(), 0);

  const drawer = { furniture: { id: "cab-dom377-drawer" }, drawerGroup: {} };
  const drawerGroupRuns = defineAccessor(drawer.drawerGroup, "id", "drawer-dom377");
  const drawerReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-dom377-drawer")],
    drawerBoxes: [drawer]
  });
  assert.equal(drawerReport.status, "blocked");
  assert.equal(drawerReport.result, null);
  assert.equal(drawerReport.blockedFurniture.some((item) => item.code === "invalid-drawer"), true);
  assert.equal(drawerGroupRuns(), 0);

  const sparseFurniture = new Array(2);
  sparseFurniture[1] = createRequest("cab-dom377-sparse");
  const extendedFurniture = [createRequest("cab-dom377-extended")];
  extendedFurniture.extra = createRequest("cab-dom377-extra");
  class FurnitureList extends Array {}
  const subclassFurniture = FurnitureList.from([createRequest("cab-dom377-subclass")]);
  const accessorFurniture = new Array(1);
  let elementRuns = 0;
  Object.defineProperty(accessorFurniture, "0", {
    enumerable: true,
    get() { elementRuns += 1; return createRequest("cab-dom377-element"); }
  });
  for (const furniture of [sparseFurniture, extendedFurniture, subclassFurniture, accessorFurniture]) {
    const report = calculateCabinetProjectProductionWithDiagnostics({
      schemaVersion: 1,
      furniture
    });
    assert.equal(report.status, "blocked");
    assert.equal(report.result, null);
    assert.deepEqual(report.projectErrors, [
      "Proje mobilya konstrüksiyon istekleri bir liste olmalıdır."
    ]);
  }
  assert.equal(elementRuns, 0);

  const secret = "dom377-opaque-secret";
  const proxyEnvelope = new Proxy({}, {
    getPrototypeOf() { throw new Error(secret); }
  });
  const proxyReport = calculateCabinetProjectProductionWithDiagnostics(proxyEnvelope);
  assert.equal(proxyReport.status, "blocked");
  assert.equal(proxyReport.result, null);
  assert.equal(JSON.stringify(proxyReport).includes(secret), false);

  class ProductionEnvelope {}
  const classEnvelope = Object.assign(new ProductionEnvelope(), {
    schemaVersion: 1,
    furniture: []
  });
  const classReport = calculateCabinetProjectProductionWithDiagnostics(classEnvelope);
  assert.equal(classReport.status, "blocked");
  assert.equal(classReport.result, null);
  assert.deepEqual(classReport.projectErrors, [
    "Proje üretim isteği yalnızca düz nesne olmalıdır."
  ]);

  const validRequest = createRequest("cab-dom377-valid");
  validRequest.profile.edgeBandingByGroup.top.top = true;
  const before = JSON.stringify(validRequest);
  const validReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [validRequest],
    edgeBandingCatalog: [{ id: "band-dom377", name: "Bant Dom377" }],
    edgeBandingAssignments: [{
      partId: "cab-dom377-valid-top",
      edge: "top",
      edgeBandingId: "band-dom377",
      unit: "mm"
    }],
    hardwareItems: [{
      id: "hw-dom377-valid",
      furnitureId: "cab-dom377-valid",
      hardwareId: "hinge",
      name: "Hinge",
      quantity: 2,
      unit: "piece",
      sourceReference: "dom377",
      sourcePartIds: ["cab-dom377-valid-top"]
    }]
  });
  assert.equal(validReport.status, "ready");
  assert.deepEqual(validReport.result?.furniture[0]?.innerDimensionsMm, {
    width: 764,
    height: 720,
    depth: 542
  });
  assert.equal(validReport.result?.hardwareItems?.[0]?.quantity, 2);
  assert.deepEqual(validReport.result?.hardwareItems?.[0]?.sourcePartIds, ["cab-dom377-valid-top"]);
  const assignedTop = validReport.result?.parts.find((part) => part.id === "cab-dom377-valid-top");
  assert.equal(assignedTop?.edgeBandingByEdge?.top?.edgeBandingId, "band-dom377");
  assert.equal(assignedTop?.edgeBandingByEdge?.top?.unit, "mm");
  assert.equal(JSON.stringify(validRequest), before);
});

test("DOM-426 project aggregator record/list classifications never leak opaque reflection failures", () => {
  const secret = "dom426-opaque-secret";
  const revoked = (target = {}) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwing = (target = {}) => new Proxy(target, {
    getPrototypeOf() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); }
  });
  const assertNoLeak = (report) => {
    const serialized = JSON.stringify(report);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };

  // Root envelope: opaque classification maps to the registered label
  // diagnostic instead of the whole-report generic; dense non-records keep
  // the specific diagnostic.
  const revokedRoot = calculateCabinetProjectProductionWithDiagnostics(revoked());
  assert.equal(revokedRoot.status, "blocked");
  assert.equal(revokedRoot.result, null);
  assert.deepEqual(revokedRoot.projectErrors, ["Proje üretim isteği güvenli biçimde incelenemedi."]);
  assertNoLeak(revokedRoot);

  const throwingRoot = calculateCabinetProjectProductionWithDiagnostics(throwing());
  assert.equal(throwingRoot.status, "blocked");
  assert.equal(throwingRoot.result, null);
  assert.deepEqual(throwingRoot.projectErrors, ["Proje üretim isteği güvenli biçimde incelenemedi."]);
  assertNoLeak(throwingRoot);

  for (const nonRecord of [null, [], "x", 1]) {
    const report = calculateCabinetProjectProductionWithDiagnostics(nonRecord);
    assert.equal(report.status, "blocked");
    assert.deepEqual(report.projectErrors, ["Proje üretim isteği geçerli bir nesne olmalıdır."]);
  }

  // Edge-banding catalogue classification at the envelope boundary.
  const revokedCatalog = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [],
    edgeBandingCatalog: revoked([])
  });
  assert.equal(revokedCatalog.status, "blocked");
  assert.equal(revokedCatalog.result, null);
  assert.deepEqual(revokedCatalog.projectErrors, ["Proje kenar bandı kataloğu güvenli biçimde incelenemedi."]);
  assertNoLeak(revokedCatalog);

  const throwingCatalog = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [],
    edgeBandingCatalog: throwing([])
  });
  assert.equal(throwingCatalog.status, "blocked");
  assert.equal(throwingCatalog.result, null);
  assert.equal(throwingCatalog.blockedFurniture.some((item) =>
    item.code === "invalid-edge-banding" &&
    item.message === "Proje kenar bandı kataloğu güvenli biçimde incelenemedi."
  ), true);
  assertNoLeak(throwingCatalog);

  const objectCatalog = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [],
    edgeBandingCatalog: {}
  });
  assert.deepEqual(objectCatalog.projectErrors, ["Proje kenar bandı kataloğu bir liste olmalıdır."]);

  // Catalogue entry classification (requireRecord).
  const revokedEntry = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [],
    edgeBandingCatalog: [revoked()]
  });
  assert.equal(revokedEntry.status, "blocked");
  assert.equal(revokedEntry.result, null);
  assert.equal(revokedEntry.blockedFurniture.some((item) =>
    item.code === "invalid-edge-banding" &&
    item.message === "Proje kenar bandı kataloğunun 1. kaydı güvenli biçimde incelenemedi."
  ), true);
  assertNoLeak(revokedEntry);

  const stringEntry = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [],
    edgeBandingCatalog: ["x"]
  });
  assert.equal(stringEntry.blockedFurniture.some((item) =>
    item.code === "invalid-edge-banding" &&
    item.message === "Proje kenar bandı kataloğunun 1. kaydı geçerli bir nesne olmalıdır."
  ), true);

  // Furniture identity classification.
  const revokedFurniture = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [{ furniture: revoked() }]
  });
  assert.equal(revokedFurniture.status, "blocked");
  assert.equal(revokedFurniture.result, null);
  assert.equal(revokedFurniture.blockedFurniture.some((item) =>
    item.code === "invalid-request" &&
    item.message === "Projenin 1. mobilya konstrüksiyon isteği güvenli biçimde incelenemedi."
  ), true);
  assertNoLeak(revokedFurniture);

  const stringFurniture = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [{ furniture: "x" }]
  });
  assert.equal(stringFurniture.blockedFurniture.some((item) =>
    item.code === "invalid-request" &&
    item.message === "Projenin 1. mobilya konstrüksiyon isteği geçersiz."
  ), true);

  // Drawer-group identity classification against a calculated furniture.
  const revokedDrawerGroup = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-dom426-drawer")],
    drawerBoxes: [{ furniture: { id: "cab-dom426-drawer" }, drawerGroup: revoked() }]
  });
  assert.equal(revokedDrawerGroup.status, "blocked");
  assert.equal(revokedDrawerGroup.result, null);
  assert.equal(revokedDrawerGroup.blockedFurniture.some((item) =>
    item.code === "invalid-drawer" &&
    item.message === "Projenin 1. çekmece grubu isteği güvenli biçimde incelenemedi."
  ), true);
  assertNoLeak(revokedDrawerGroup);

  const stringDrawerGroup = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [createRequest("cab-dom426-drawer")],
    drawerBoxes: [{ furniture: { id: "cab-dom426-drawer" }, drawerGroup: "x" }]
  });
  assert.equal(stringDrawerGroup.blockedFurniture.some((item) =>
    item.code === "invalid-drawer" &&
    item.message === "Projenin 1. çekmece grubu isteği geçersiz."
  ), true);

  // Dense valid input stays ready with mm geometry unchanged.
  const validRequest = createRequest("cab-dom426-valid");
  const before = JSON.stringify(validRequest);
  const validReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [validRequest]
  });
  assert.equal(validReport.status, "ready");
  assert.deepEqual(validReport.result?.furniture[0]?.innerDimensionsMm, {
    width: 764,
    height: 720,
    depth: 542
  });
  assert.equal(JSON.stringify(validRequest), before);
});
