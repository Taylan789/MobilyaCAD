import assert from "node:assert/strict";
import test from "node:test";
import {
  BOOKSHELF_PANEL_GROUPS,
  calculateBookshelfConstruction,
  validateBookshelfConstructionRequest
} from "./bookshelfConstruction.ts";

const noBanding = { top: false, bottom: false, left: false, right: false };
const materials = [
  { id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" },
  { id: "mdf-8", name: "MDF Lam 8", category: "panel", thicknessesMm: [8], unit: "mm" },
  { id: "ply-18", name: "Kontrplak 18", category: "panel", thicknessesMm: [18], unit: "mm" },
  { id: "mdf-25", name: "MDF Lam 25", category: "panel", thicknessesMm: [25], unit: "mm" },
  { id: "ply-16", name: "Kontrplak 16", category: "panel", thicknessesMm: [16], unit: "mm" },
  { id: "mdf-6", name: "MDF Lam 6", category: "panel", thicknessesMm: [6], unit: "mm" }
];

function createRequest(overrides = {}) {
  const edgeBandingByGroup = Object.fromEntries(
    BOOKSHELF_PANEL_GROUPS.map((group) => [group, { ...noBanding }])
  );
  edgeBandingByGroup.shelf = { ...noBanding, top: true };

  return {
    schemaVersion: 1,
    family: "bookshelf",
    furniture: {
      id: "book-1",
      widthMm: 800,
      heightMm: 2000,
      depthMm: 300,
      material: "MDF Lam 18",
      materialId: "mdf-18",
      ...overrides.furniture
    },
    profile: {
      panelThicknessMm: 18,
      carcassStyle: "between-sides",
      backPanel: { enabled: false },
      shelfCount: 3,
      edgeBandingByGroup,
      ...overrides.profile
    },
    materials: overrides.materials ?? materials,
    ...(overrides.panelMaterialOverrides === undefined
      ? {}
      : { panelMaterialOverrides: overrides.panelMaterialOverrides }),
    ...(overrides.verticalDividers === undefined
      ? {}
      : { verticalDividers: overrides.verticalDividers }),
    ...(overrides.shelves === undefined
      ? {}
      : { shelves: overrides.shelves })
  };
}

function createDivider(overrides = {}) {
  return {
    id: "left",
    offsetFromInnerLeftMm: 300,
    thicknessMm: 18,
    materialId: "mdf-18",
    edgeBanding: { ...noBanding, left: true },
    grainDirection: "length",
    ...overrides
  };
}

function createShelf(overrides = {}) {
  return {
    id: "lower",
    leftOffsetMm: 0,
    rightOffsetMm: 764,
    heightFromInnerBottomMm: 500,
    frontOffsetMm: 0,
    depthMm: 282,
    thicknessMm: 18,
    materialId: "mdf-18",
    edgeBanding: { ...noBanding, top: true },
    grainDirection: "length",
    ...overrides
  };
}

test("açık kitaplık ortak gövde ölçülerini kullanır ve raf adedini korur", () => {
  const result = calculateBookshelfConstruction(createRequest());

  assert.equal(result.family, "bookshelf");
  assert.deepEqual(result.innerDimensionsMm, {
    width: 764,
    height: 2000,
    depth: 282
  });
  assert.deepEqual(result.parts.map((part) => part.id), [
    "book-1-left-side",
    "book-1-right-side",
    "book-1-top",
    "book-1-bottom",
    "book-1-shelf"
  ]);
  assert.equal(result.parts.find((part) => part.id === "book-1-shelf")?.quantity, 3);
  assert.equal(result.parts.some((part) => part.id.includes("-door")), false);
  assert.equal(result.parts.every((part) => part.furnitureId === "book-1"), true);
  assert.equal(result.parts.every((part) => part.thickness === 18), true);
});

test("eski ortak kalınlık, yalnız override verilen panel gruplarında değişir", () => {
  const result = calculateBookshelfConstruction(createRequest({
    profile: { panelThicknessMmByGroup: { top: 25, shelf: 16 } },
    panelMaterialOverrides: { top: "mdf-25", shelf: "ply-16" }
  }));
  const part = (id) => result.parts.find((item) => item.id === id);

  assert.equal(part("book-1-left-side")?.thickness, 18);
  assert.equal(part("book-1-right-side")?.thickness, 18);
  assert.equal(part("book-1-top")?.thickness, 25);
  assert.equal(part("book-1-bottom")?.thickness, 18);
  assert.equal(part("book-1-shelf")?.thickness, 16);
  assert.equal(part("book-1-top")?.materialId, "mdf-25");
  assert.equal(part("book-1-shelf")?.materialId, "ply-16");
  assert.equal(part("book-1-shelf")?.quantity, 3);
});

test("arkalık montajı ve panel grubu malzeme override'ı gerçek parça kalınlığıyla çözülür", () => {
  const result = calculateBookshelfConstruction(createRequest({
    profile: {
      backPanel: { enabled: true, thicknessMm: 8, installation: "overlay" }
    },
    panelMaterialOverrides: {
      shelf: "ply-18",
      back: "mdf-8"
    }
  }));

  const shelf = result.parts.find((part) => part.id === "book-1-shelf");
  const back = result.parts.find((part) => part.id === "book-1-back");

  assert.equal(shelf?.materialId, "ply-18");
  assert.equal(shelf?.material, "Kontrplak 18");
  assert.equal(back?.width, 800);
  assert.equal(back?.length, 2000);
  assert.equal(back?.thickness, 8);
  assert.equal(back?.materialId, "mdf-8");
  assert.equal(back?.material, "MDF Lam 8");
});

test("panel grubu kalınlıkları ölçüleri, gerçek parça kalınlıklarını ve katalog atamalarını korur", () => {
  const result = calculateBookshelfConstruction(createRequest({
    profile: {
      carcassStyle: "over-sides",
      panelThicknessMmByGroup: {
        leftSide: 18,
        rightSide: 25,
        top: 25,
        bottom: 18,
        shelf: 16,
        back: 6
      },
      backPanel: { enabled: true, thicknessMm: 8, installation: "inset", insetMm: 5 }
    },
    panelMaterialOverrides: {
      rightSide: "mdf-25",
      top: "mdf-25",
      shelf: "ply-16",
      back: "mdf-6"
    }
  }));
  const part = (id) => result.parts.find((item) => item.id === id);

  assert.deepEqual(result.innerDimensionsMm, { width: 757, height: 1957, depth: 271 });
  assert.equal(part("book-1-left-side")?.thickness, 18);
  assert.equal(part("book-1-right-side")?.thickness, 25);
  assert.equal(part("book-1-right-side")?.materialId, "mdf-25");
  assert.equal(part("book-1-top")?.thickness, 25);
  assert.equal(part("book-1-bottom")?.thickness, 18);
  assert.equal(part("book-1-shelf")?.thickness, 16);
  assert.equal(part("book-1-shelf")?.materialId, "ply-16");
  assert.equal(part("book-1-back")?.thickness, 6);
  assert.equal(part("book-1-back")?.materialId, "mdf-6");
  assert.equal(part("book-1-back")?.width, 757);
  assert.equal(part("book-1-back")?.length, 1957);
});

test("panel grubu kalınlığı katalogda bulunmayan veya malzeme kimliği olmayan ayarda reddedilir", () => {
  assert.throws(
    () => calculateBookshelfConstruction(createRequest({
      profile: { panelThicknessMmByGroup: { top: 25 } }
    })),
    /25 mm kalınlık katalogda tanımlı değil/
  );
  assert.throws(
    () => calculateBookshelfConstruction(createRequest({
      furniture: { materialId: undefined },
      profile: { panelThicknessMmByGroup: { top: 25 } }
    })),
    /katalog malzeme kimliği gereklidir/
  );
  assert.throws(
    () => calculateBookshelfConstruction(createRequest({
      profile: { panelThicknessMmByGroup: { door: 18 } }
    })),
    /desteklenmeyen panel kalınlık grubu/
  );
  assert.throws(
    () => calculateBookshelfConstruction(createRequest({
      profile: { panelThicknessMmByGroup: { shelf: 16 }, shelfCount: 0 }
    })),
    /Raf adedi sıfırken shelf panel kalınlığı/
  );
});

test("kitaplıkta olmayan kapak grubu veya kapak profili reddedilir", () => {
  const withDoorGroup = createRequest();
  withDoorGroup.profile.edgeBandingByGroup.door = { ...noBanding };
  assert.throws(
    () => calculateBookshelfConstruction(withDoorGroup),
    /desteklenmeyen panel grubu/
  );

  assert.throws(
    () => calculateBookshelfConstruction(createRequest({
      profile: { doors: { enabled: false, count: 0 } }
    })),
    /desteklenmeyen alan/
  );

  assert.throws(
    () => calculateBookshelfConstruction(createRequest({
      panelMaterialOverrides: { door: "mdf-18" }
    })),
    /kapak malzeme override/
  );
});

test("eksik panel grubu, bilinmeyen aile ve geçersiz raf adedi reddedilir", () => {
  const missingGroup = createRequest();
  delete missingGroup.profile.edgeBandingByGroup.back;
  assert.throws(
    () => calculateBookshelfConstruction(missingGroup),
    /kenar bantlama ayarı eksik/
  );

  assert.throws(
    () => calculateBookshelfConstruction({ ...createRequest(), family: "cabinet" }),
    /açıkça bookshelf/
  );

  assert.throws(
    () => calculateBookshelfConstruction(createRequest({
      profile: { shelfCount: 1.5 }
    })),
    /Raf adedi/
  );
});

test("sıfır raf açıkça tanımlanır ve raf satırı üretmez", () => {
  const result = calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }
  }));

  assert.equal(result.parts.some((part) => part.id === "book-1-shelf"), false);
  assert.equal(result.parts.length, 4);
});


test("kitaplık dikey bölücüleri açık iç ölçü, katalog malzemesi ve konumla parça listesine eklenir", () => {
  const result = calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: [
      createDivider({ id: "left", offsetFromInnerLeftMm: 300 }),
      createDivider({ id: "right", offsetFromInnerLeftMm: 500, materialId: "ply-18", grainDirection: "width" })
    ]
  }));

  assert.deepEqual(result.parts.slice(-2).map((part) => part.id), [
    "book-1-vertical-divider-left",
    "book-1-vertical-divider-right"
  ]);
  assert.deepEqual(result.parts.slice(-2).map((part) => [
    part.width, part.length, part.thickness, part.quantity, part.materialId
  ]), [
    [282, 2000, 18, 1, "mdf-18"],
    [282, 2000, 18, 1, "ply-18"]
  ]);
  assert.deepEqual(result.parts.slice(-2).map((part) => part.offsetFromInnerLeftMm), [300, 500]);
  assert.equal(result.parts.at(-2).grainDirection, "length");
  assert.equal(result.parts.at(-2).edgeBanding.left, true);
  assert.equal(result.parts.at(-1).grainDirection, "width");
  assert.equal(result.parts.at(-1).material, "Kontrplak 18");
  assert.equal(result.parts.filter((part) => part.id === "book-1-shelf").length, 0);
});

test("kitaplık dikey bölücüleri yinelenen kimlik, çakışma ve iç genişlik taşmasını reddeder", () => {
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: [createDivider(), createDivider({ offsetFromInnerLeftMm: 500 })]
  })), /yinelenen dikey bölücü kimliği/);

  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: [
      createDivider({ id: "left", offsetFromInnerLeftMm: 300 }),
      createDivider({ id: "right", offsetFromInnerLeftMm: 310 })
    ]
  })), /birbiriyle çakışamaz/);

  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: [createDivider({ offsetFromInnerLeftMm: 750 })]
  })), /iç genişlik sınırını aşıyor/);
});

test("kitaplık dikey bölücüleri gerçek katalog kalınlığı, yön ve kenar bayrakları ister", () => {
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: [createDivider({ thicknessMm: 16 })]
  })), /16 mm kalınlık katalogda tanımlı değil/);

  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: [createDivider({ materialId: "missing-panel" })]
  })), /malzemesi katalogda bulunamadı/);

  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: [createDivider({ grainDirection: "vertical" })]
  })), /damar yönü/);

  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: [createDivider({ edgeBanding: { ...noBanding, top: "yes" } })]
  })), /boolean olmalıdır/);
});

test("kitaplık dikey bölücülerinde tam genişlik rafı reddeder; eski istekler değişmeden kalır", () => {
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    verticalDividers: [createDivider()]
  })), /tam genişlik raf adedi sıfır olmalıdır/);

  const withoutField = calculateBookshelfConstruction(createRequest({ profile: { shelfCount: 0 } }));
  const explicitEmpty = calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: []
  }));
  assert.deepEqual(explicitEmpty, withoutField);
});


test("kitaplık bölme rafları doğrulanmış dikey bölücü aralıklarına göre ölçülü Part üretir", () => {
  const result = calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: [createDivider({ id: "center", offsetFromInnerLeftMm: 300 })],
    shelves: [
      createShelf({ id: "left", leftOffsetMm: 0.04, rightOffsetMm: 300.04 }),
      createShelf({
        id: "right", leftOffsetMm: 318, rightOffsetMm: 764, thicknessMm: 16,
        materialId: "ply-16", grainDirection: "width",
        edgeBanding: { ...noBanding, left: true }
      })
    ]
  }));
  const shelves = result.parts.filter((part) => part.id.includes("-shelf-"));
  assert.deepEqual(shelves.map((part) => [
    part.id, part.width, part.length, part.thickness, part.quantity, part.materialId,
    part.leftOffsetMm, part.rightOffsetMm, part.heightFromInnerBottomMm,
    part.frontOffsetMm, part.grainDirection
  ]), [
    ["book-1-shelf-left", 282, 300, 18, 1, "mdf-18", 0, 300, 500, 0, "length"],
    ["book-1-shelf-right", 282, 446, 16, 1, "ply-16", 318, 764, 500, 0, "width"]
  ]);
  assert.deepEqual(shelves.map((part) => part.edgeBanding), [
    { top: true, bottom: false, left: false, right: false },
    { top: false, bottom: false, left: true, right: false }
  ]);
  assert.equal(shelves[1].material, "Kontrplak 16");
});

test("kitaplık bölme rafları dikey bölücüye giremez ve açık ölçü sınırlarını aşamaz", () => {
  const divider = createDivider({ id: "center", offsetFromInnerLeftMm: 300 });
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, verticalDividers: [divider],
    shelves: [createShelf({ rightOffsetMm: 301 })]
  })), /dikey bölücü alanına giremez/);
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, verticalDividers: [], shelves: [createShelf({ rightOffsetMm: 765 })]
  })), /iç genişlik sınırını/);
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, verticalDividers: [], shelves: [createShelf({ heightFromInnerBottomMm: 1983 })]
  })), /net iç yüksekliğini/);
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, verticalDividers: [], shelves: [createShelf({ frontOffsetMm: 1 })]
  })), /iç derinlik sınırını/);
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, verticalDividers: [], shelves: [createShelf({ depthMm: 0.01 })]
  })), /0.1 mm hassasiyetinde pozitif kalmalıdır/);
});

test("kitaplık bölme rafları çakışma, kimlik, katalog ve profil kurallarını uygular", () => {
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, verticalDividers: [],
    shelves: [createShelf({ id: "same" }), createShelf({ id: "same", heightFromInnerBottomMm: 800 })]
  })), /yinelenen raf kimliği/);
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, verticalDividers: [],
    shelves: [createShelf({ id: "lower" }), createShelf({ id: "overlap", heightFromInnerBottomMm: 510 })]
  })), /rafıyla çakışamaz/);
  const touching = calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, verticalDividers: [],
    shelves: [createShelf({ id: "lower" }), createShelf({ id: "upper", heightFromInnerBottomMm: 518 })]
  }));
  assert.equal(touching.parts.filter((part) => part.id.includes("-shelf-")).length, 2);
  assert.throws(() => calculateBookshelfConstruction(createRequest({ shelves: [createShelf()] })),
    /tam genişlik raf adedi sıfır olmalıdır/);
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, verticalDividers: [], shelves: [createShelf({ materialId: "missing-panel" })]
  })), /malzemesi katalogda bulunamadı/);
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, verticalDividers: [], shelves: [createShelf({ materialId: "mdf-8", thicknessMm: 18 })]
  })), /18 mm kalınlık katalogda tanımlı değil/);
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, verticalDividers: [], shelves: [createShelf({ grainDirection: "vertical" })]
  })), /damar yönü/);
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, verticalDividers: [], shelves: [createShelf({ edgeBanding: { ...noBanding, top: "yes" } })]
  })), /boolean olmalıdır/);
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, verticalDividers: [], shelves: [createShelf({ unsupported: true })]
  })), /desteklenmeyen alan/);
});

test("kitaplıkta shelves alanı boş bırakıldığında mevcut raf ve proje davranışı değişmez", () => {
  const legacy = calculateBookshelfConstruction(createRequest({ profile: { shelfCount: 0 } }));
  const explicitEmpty = calculateBookshelfConstruction(createRequest({ profile: { shelfCount: 0 }, shelves: [] }));
  assert.deepEqual(explicitEmpty, legacy);
});


test("kitaplık raf destek BOM satırları katalog kimliğini, referansı ve açık miktarı korur", () => {
  const result = calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 },
    shelves: [createShelf({
      supportHardware: [{
        id: "support-a",
        hardwareId: "fixture-maker-shelf-support-01",
        name: "Fixture shelf support",
        quantity: 4,
        unit: "adet",
        sourceReference: "fixture manufacturer catalogue / page 12"
      }]
    })]
  }));

  assert.deepEqual(result.hardwareItems, [{
    id: "book-1-shelf-lower-hardware-support-a",
    furnitureId: "book-1",
    hardwareId: "fixture-maker-shelf-support-01",
    name: "Fixture shelf support",
    quantity: 4,
    unit: "adet",
    sourceReference: "fixture manufacturer catalogue / page 12",
    sourcePartIds: ["book-1-shelf-lower"]
  }]);

  const withoutHardware = calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, shelves: [createShelf()]
  }));
  const withEmptyHardware = calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 }, shelves: [createShelf({ supportHardware: [] })]
  }));
  assert.deepEqual(withEmptyHardware, withoutHardware);
});

test("kitaplık raf destek BOM satırlarında eksik katalog kaynağı, geçersiz adet ve yinelenen kimlik reddedilir", () => {
  const valid = {
    id: "support-a",
    hardwareId: "fixture-maker-shelf-support-01",
    name: "Fixture shelf support",
    quantity: 4,
    unit: "adet",
    sourceReference: "fixture manufacturer catalogue / page 12"
  };
  const invalid = [
    { ...valid, sourceReference: " " },
    { ...valid, hardwareId: "" },
    { ...valid, quantity: 0 },
    { ...valid, quantity: Number.POSITIVE_INFINITY },
    { ...valid, quantity: Number.MAX_SAFE_INTEGER + 1 },
    { ...valid, unsupported: true }
  ];
  for (const item of invalid) {
    assert.throws(() => calculateBookshelfConstruction(createRequest({
      profile: { shelfCount: 0 },
      shelves: [createShelf({ supportHardware: [item] })]
    })));
  }
  assert.throws(() => calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 },
    shelves: [createShelf({ supportHardware: [valid, { ...valid, hardwareId: "other" }] })]
  })), /yinelenen destek donanımı satır kimliği/);
});

test("DOM-353 kitaplık dikey bölücü, raf ve raf destek donanımı sparse/accessor listelerini getter çalıştırmadan reddeder", () => {
  const sparseDividers = [];
  sparseDividers.length = 2;
  sparseDividers[1] = createDivider();
  assert.throws(
    () => validateBookshelfConstructionRequest(createRequest({
      profile: { shelfCount: 0 }, verticalDividers: sparseDividers
    })),
    /Kitaplık dikey bölücüleri boş veya erişimci içeren öğe taşıyamaz/
  );

  let dividerGetterRuns = 0;
  const accessorDividers = [];
  Object.defineProperty(accessorDividers, "0", {
    enumerable: true,
    get() {
      dividerGetterRuns += 1;
      return createDivider();
    }
  });
  accessorDividers.length = 1;
  assert.throws(
    () => validateBookshelfConstructionRequest(createRequest({
      profile: { shelfCount: 0 }, verticalDividers: accessorDividers
    })),
    /Kitaplık dikey bölücüleri boş veya erişimci içeren öğe taşıyamaz/
  );
  assert.equal(dividerGetterRuns, 0);

  const sparseShelves = [];
  sparseShelves.length = 2;
  sparseShelves[1] = createShelf();
  assert.throws(
    () => calculateBookshelfConstruction(createRequest({
      profile: { shelfCount: 0 }, verticalDividers: [], shelves: sparseShelves
    })),
    /Kitaplık rafları boş veya erişimci içeren öğe taşıyamaz/
  );

  let shelfGetterRuns = 0;
  const accessorShelves = [];
  Object.defineProperty(accessorShelves, "0", {
    enumerable: true,
    get() {
      shelfGetterRuns += 1;
      return createShelf();
    }
  });
  accessorShelves.length = 1;
  assert.throws(
    () => calculateBookshelfConstruction(createRequest({
      profile: { shelfCount: 0 }, verticalDividers: [], shelves: accessorShelves
    })),
    /Kitaplık rafları boş veya erişimci içeren öğe taşıyamaz/
  );
  assert.equal(shelfGetterRuns, 0);

  const supportItem = {
    id: "support-a",
    hardwareId: "fixture-maker-shelf-support-01",
    name: "Fixture shelf support",
    quantity: 4,
    unit: "adet",
    sourceReference: "fixture manufacturer catalogue / page 12"
  };
  const sparseHardware = [];
  sparseHardware.length = 2;
  sparseHardware[1] = supportItem;
  assert.throws(
    () => calculateBookshelfConstruction(createRequest({
      profile: { shelfCount: 0 }, verticalDividers: [],
      shelves: [createShelf({ supportHardware: sparseHardware })]
    })),
    /raf destek donanımı boş veya erişimci içeren öğe taşıyamaz/
  );

  let hardwareGetterRuns = 0;
  const accessorHardware = [];
  Object.defineProperty(accessorHardware, "0", {
    enumerable: true,
    get() {
      hardwareGetterRuns += 1;
      return supportItem;
    }
  });
  accessorHardware.length = 1;
  assert.throws(
    () => calculateBookshelfConstruction(createRequest({
      profile: { shelfCount: 0 }, verticalDividers: [],
      shelves: [createShelf({ supportHardware: accessorHardware })]
    })),
    /raf destek donanımı boş veya erişimci içeren öğe taşıyamaz/
  );
  assert.equal(hardwareGetterRuns, 0);

  // Dense valid bookshelf still resolves mm geometry, quantities and hardware totals unchanged.
  const result = calculateBookshelfConstruction(createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: [createDivider({ id: "center", offsetFromInnerLeftMm: 300 })],
    shelves: [createShelf({
      id: "left", leftOffsetMm: 0.04, rightOffsetMm: 300.04,
      supportHardware: [supportItem]
    })]
  }));
  assert.deepEqual(result.innerDimensionsMm, { width: 764, height: 2000, depth: 282 });
  assert.deepEqual(result.parts.map((part) => part.id), [
    "book-1-left-side", "book-1-right-side", "book-1-top", "book-1-bottom",
    "book-1-vertical-divider-center", "book-1-shelf-left"
  ]);
  const divider = result.parts.find((part) => part.id === "book-1-vertical-divider-center");
  assert.deepEqual([divider.width, divider.length, divider.thickness, divider.quantity], [282, 2000, 18, 1]);
  const shelf = result.parts.find((part) => part.id === "book-1-shelf-left");
  assert.deepEqual([shelf.width, shelf.length, shelf.thickness, shelf.quantity], [282, 300, 18, 1]);
  assert.deepEqual(result.hardwareItems, [{
    id: "book-1-shelf-left-hardware-support-a",
    furnitureId: "book-1",
    hardwareId: "fixture-maker-shelf-support-01",
    name: "Fixture shelf support",
    quantity: 4,
    unit: "adet",
    sourceReference: "fixture manufacturer catalogue / page 12",
    sourcePartIds: ["book-1-shelf-left"]
  }]);
});

test("DOM-403: opak Proxy yansımaları ham hata iletisini sızdırmadan güvenli tanıya eşlenir", () => {
  const secret = "SECRET_TRAP_MESSAGE_403";
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwingPrototype = new Proxy({}, {
    getPrototypeOf() { throw new Error(secret); },
    get() { throw new Error(secret); }
  });
  const assertSafeThrow = (run, genericMessage) => {
    assert.throws(run, (error) => {
      assert.equal(error.message, genericMessage);
      assert.equal(error.message.includes(secret), false);
      assert.equal(error.message.includes("IsArray"), false);
      assert.equal(error.message.includes("revoked"), false);
      return true;
    });
  };

  assertSafeThrow(
    () => validateBookshelfConstructionRequest(revoked({})),
    "Kitaplık konstrüksiyon isteği güvenli biçimde incelenemedi."
  );
  assertSafeThrow(
    () => calculateBookshelfConstruction(revoked({})),
    "Kitaplık konstrüksiyon isteği güvenli biçimde incelenemedi."
  );
  assertSafeThrow(
    () => validateBookshelfConstructionRequest(throwingPrototype),
    "Kitaplık konstrüksiyon isteği güvenli biçimde incelenemedi."
  );
  assertSafeThrow(
    () => calculateBookshelfConstruction(throwingPrototype),
    "Kitaplık konstrüksiyon isteği güvenli biçimde incelenemedi."
  );
  assertSafeThrow(
    () => validateBookshelfConstructionRequest(createRequest({ materials: revoked([]) })),
    "Kitaplık konstrüksiyon isteği güvenli biçimde incelenemedi."
  );
  const revokedFurniture = createRequest();
  revokedFurniture.furniture = revoked({});
  assertSafeThrow(
    () => validateBookshelfConstructionRequest(revokedFurniture),
    "Mobilya ölçüleri güvenli biçimde incelenemedi."
  );
  assertSafeThrow(
    () => validateBookshelfConstructionRequest(createRequest({ shelves: revoked([]) })),
    "Kitaplık rafları güvenli biçimde incelenemedi."
  );
  assertSafeThrow(
    () => calculateBookshelfConstruction(createRequest({
      profile: { shelfCount: 0 },
      verticalDividers: [revoked({})]
    })),
    "Kitaplık dikey bölücüsünün 1. kaydı güvenli biçimde incelenemedi."
  );

  assert.throws(
    () => validateBookshelfConstructionRequest({ ...createRequest(), schemaVersion: 2 }),
    /Desteklenmeyen kitaplık konstrüksiyon şema sürümü\./
  );

  const request = createRequest();
  const before = JSON.stringify(request);
  const result = calculateBookshelfConstruction(request);
  assert.equal(JSON.stringify(request), before);
  assert.deepEqual(result.innerDimensionsMm, { width: 764, height: 2000, depth: 282 });
  assert.equal(result.parts.find((part) => part.id === "book-1-left-side")?.quantity, 1);
  assert.equal(result.parts.find((part) => part.id === "book-1-shelf")?.quantity, 3);
});

test("DOM-417: kitaplık kayıtları tanımlayıcıyla kopyalanır; accessor/sınıf örnekleri/alt sınıf listeleri getter çalıştırmadan reddedilir", () => {
  let getterRuns = 0;
  const accessor = (target, key, value) => {
    Object.defineProperty(target, key, {
      enumerable: true,
      get() {
        getterRuns += 1;
        return value;
      }
    });
    return target;
  };
  const validDividerRequest = () => createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: [createDivider()],
    shelves: []
  });

  const envelope = createRequest();
  accessor(envelope, "schemaVersion", 1);
  assert.throws(
    () => validateBookshelfConstructionRequest(envelope),
    /Kitaplık konstrüksiyon isteği alanları own enumerable data property olmalıdır\./
  );

  const furnitureRequest = createRequest();
  accessor(furnitureRequest.furniture, "widthMm", 800);
  assert.throws(
    () => validateBookshelfConstructionRequest(furnitureRequest),
    /Mobilya ölçüleri alanları own enumerable data property olmalıdır\./
  );

  const profileRequest = createRequest();
  accessor(profileRequest.profile, "shelfCount", 3);
  assert.throws(
    () => validateBookshelfConstructionRequest(profileRequest),
    /Kitaplık konstrüksiyon profili alanları own enumerable data property olmalıdır\./
  );

  const dividerRequest = validDividerRequest();
  accessor(dividerRequest.verticalDividers[0], "offsetFromInnerLeftMm", 300);
  assert.throws(
    () => calculateBookshelfConstruction(dividerRequest),
    /Kitaplık dikey bölücüsünün 1\. kaydı alanları own enumerable data property olmalıdır\./
  );

  const dividerEdgesRequest = validDividerRequest();
  accessor(dividerEdgesRequest.verticalDividers[0].edgeBanding, "top", false);
  assert.throws(
    () => calculateBookshelfConstruction(dividerEdgesRequest),
    /Kitaplık dikey bölücü kenar bantlama ayarları alanları own enumerable data property olmalıdır\./
  );

  const shelfRequest = createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: [],
    shelves: [createShelf()]
  });
  accessor(shelfRequest.shelves[0], "depthMm", 282);
  assert.throws(
    () => calculateBookshelfConstruction(shelfRequest),
    /Kitaplık rafının 1\. kaydı alanları own enumerable data property olmalıdır\./
  );

  const hardwareItem = {
    id: "support-a",
    hardwareId: "fixture-maker-shelf-support-01",
    name: "Fixture shelf support",
    quantity: 4,
    unit: "adet",
    sourceReference: "fixture manufacturer catalogue / page 12"
  };
  const hardwareRequest = createRequest({
    profile: { shelfCount: 0 },
    verticalDividers: [],
    shelves: [createShelf({ supportHardware: [hardwareItem] })]
  });
  accessor(hardwareRequest.shelves[0].supportHardware[0], "quantity", 4);
  assert.throws(
    () => calculateBookshelfConstruction(hardwareRequest),
    /Kitaplık raf destek donanımının 1\. kaydı alanları own enumerable data property olmalıdır\./
  );
  assert.equal(getterRuns, 0);

  class FurnitureRecord {
    constructor() {
      Object.assign(this, {
        id: "book-1", widthMm: 800, heightMm: 2000, depthMm: 300,
        material: "MDF Lam 18", materialId: "mdf-18"
      });
    }
  }
  const classRequest = createRequest();
  classRequest.furniture = new FurnitureRecord();
  assert.throws(
    () => validateBookshelfConstructionRequest(classRequest),
    /Mobilya ölçüleri düz JSON nesnesi olmalıdır\./
  );

  class DividerList extends Array {}
  const extendedDividers = new DividerList();
  extendedDividers.push(createDivider());
  extendedDividers.extra = 1;
  assert.throws(
    () => calculateBookshelfConstruction(createRequest({
      profile: { shelfCount: 0 },
      verticalDividers: extendedDividers,
      shelves: []
    })),
    /Kitaplık dikey bölücüleri standart dizi olmalıdır\./
  );

  const symbolRequest = validDividerRequest();
  symbolRequest.verticalDividers[0][Symbol("hidden")] = 1;
  assert.throws(
    () => calculateBookshelfConstruction(symbolRequest),
    /Kitaplık dikey bölücüsünün 1\. kaydı alanları yalnızca metin anahtarı içermelidir\./
  );

  const manyDividers = Array.from({ length: 101 }, (_, index) => createDivider({ id: "d" + index }));
  assert.throws(
    () => calculateBookshelfConstruction(createRequest({
      profile: { shelfCount: 0 },
      verticalDividers: manyDividers,
      shelves: []
    })),
    /Kitaplık dikey bölücüleri en fazla 100 kayıt içerebilir\./
  );
  assert.equal(getterRuns, 0);

  const result = calculateBookshelfConstruction(validDividerRequest());
  assert.deepEqual(result.innerDimensionsMm, { width: 764, height: 2000, depth: 282 });
  assert.equal(result.parts.some((part) => part.id === "book-1-vertical-divider-left"), true);
});
