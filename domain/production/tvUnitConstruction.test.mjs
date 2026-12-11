import assert from "node:assert/strict";
import test from "node:test";
import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { calculateTvUnitConstruction } from "./tvUnitConstruction.ts";

const noBanding = { top: false, bottom: false, left: false, right: false };

function createRequest(overrides = {}) {
  const edgeBandingByGroup = Object.fromEntries(
    BODY_PANEL_GROUPS.map((group) => [group, { ...noBanding }])
  );
  return {
    schemaVersion: 1,
    family: "tv-unit",
    mounting: "floor-standing",
    furniture: {
      id: "tv-1",
      widthMm: 1800,
      heightMm: 420,
      depthMm: 450,
      material: "Legacy MDF"
    },
    profile: {
      panelThicknessMm: 18,
      carcassStyle: "between-sides",
      backPanel: { enabled: false },
      shelfCount: 2,
      doors: { enabled: false, count: 0 },
      edgeBandingByGroup
    },
    materials: [],
    ...overrides
  };
}

test("floor-standing TV ünitesi açık gövde parametrelerinden ortak Part satırlarını üretir", () => {
  const result = calculateTvUnitConstruction(createRequest());

  assert.equal(result.family, "tv-unit");
  assert.equal(result.mounting, "floor-standing");
  assert.deepEqual(result.innerDimensionsMm, {
    width: 1764,
    height: 384,
    depth: 432
  });
  assert.deepEqual(result.parts.map((part) => part.id), [
    "tv-1-left-side",
    "tv-1-right-side",
    "tv-1-top",
    "tv-1-bottom",
    "tv-1-shelf"
  ]);
  assert.deepEqual(result.parts.map((part) => part.quantity), [1, 1, 1, 1, 2]);
});

test("duvara monte TV ünitesi doğrulanmış montaj standardı olmadan reddedilir", () => {
  assert.throws(
    () => calculateTvUnitConstruction(createRequest({ mounting: "wall-mounted" })),
    /duvar montajı için doğrulanmış bağlantı standardı/
  );
});

test("TV ünitesi isteği bilinmeyen kök alanlarını reddeder", () => {
  assert.throws(
    () => calculateTvUnitConstruction(createRequest({ mountingRule: "guess" })),
    /desteklenmeyen alan/
  );
});

test("TV ünitesi aile etiketi ve montaj biçimi açıkça belirtilmelidir", () => {
  assert.throws(
    () => calculateTvUnitConstruction(createRequest({ family: "cabinet" })),
    /family alanı tv-unit/
  );
});


function createShelf(overrides = {}) {
  return {
    id: "middle",
    leftOffsetMm: 10,
    rightOffsetMm: 1754,
    heightFromInnerBottomMm: 100,
    frontOffsetMm: 5,
    depthMm: 420,
    thicknessMm: 8,
    materialId: "mdf-8",
    edgeBanding: { top: true, bottom: false, left: true, right: false },
    grainDirection: "width",
    ...overrides
  };
}

const shelfMaterials = [
  { id: "mdf-8", name: "MDF Lam 8", category: "panel", thicknessesMm: [8], unit: "mm" },
  { id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" }
];

function createDivider(overrides = {}) {
  return {
    id: "center",
    leftOffsetMm: 500,
    bottomOffsetMm: 0,
    heightMm: 384,
    frontOffsetMm: 0,
    depthMm: 432,
    thicknessMm: 18,
    materialId: "mdf-18",
    edgeBanding: { ...noBanding, left: true, right: true },
    grainDirection: "length",
    ...overrides
  };
}

test("TV ünitesi açık ölçülü rafı katalog malzemesi ve yerleşim bilgisiyle ortak Part listesine ekler", () => {
  const request = createRequest();
  request.profile.shelfCount = 0;
  request.materials = shelfMaterials;
  request.shelves = [createShelf()];

  const result = calculateTvUnitConstruction(request);
  const shelf = result.parts.find((part) => part.id === "tv-1-shelf-middle");

  assert.ok(shelf);
  assert.deepEqual(
    [shelf.width, shelf.length, shelf.thickness, shelf.quantity],
    [420, 1744, 8, 1]
  );
  assert.deepEqual(
    [shelf.materialId, shelf.material, shelf.grainDirection],
    ["mdf-8", "MDF Lam 8", "width"]
  );
  assert.deepEqual(
    [shelf.leftOffsetMm, shelf.rightOffsetMm, shelf.heightFromInnerBottomMm, shelf.frontOffsetMm],
    [10, 1754, 100, 5]
  );
  assert.deepEqual(shelf.edgeBanding, {
    top: true, bottom: false, left: true, right: false
  });
  assert.equal(result.innerDimensionsMm.height, 384);
});

test("TV ünitesi rafları net iç yükseklik, genişlik ve derinlik sınırlarını aşamaz", () => {
  const request = createRequest();
  request.profile.shelfCount = 0;
  request.materials = shelfMaterials;

  assert.throws(
    () => calculateTvUnitConstruction({ ...request, shelves: [createShelf({ rightOffsetMm: 1765 })] }),
    /iç genişlik sınırını/
  );
  assert.throws(
    () => calculateTvUnitConstruction({ ...request, shelves: [createShelf({ heightFromInnerBottomMm: 377 })] }),
    /net iç yüksekliğini/
  );
  assert.throws(
    () => calculateTvUnitConstruction({ ...request, shelves: [createShelf({ frontOffsetMm: 13 })] }),
    /iç derinlik sınırını/
  );
});

test("TV ünitesi rafları hacimsel çakışamaz ve tam genişlik raf adediyle birleştirilemez", () => {
  const request = createRequest();
  request.profile.shelfCount = 0;
  request.materials = shelfMaterials;

  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      shelves: [
        createShelf({ id: "lower" }),
        createShelf({ id: "overlap", heightFromInnerBottomMm: 105 })
      ]
    }),
    /rafıyla çakışamaz/
  );
  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      profile: { ...request.profile, shelfCount: 1 },
      shelves: [createShelf()]
    }),
    /tam genişlik raf adedi sıfır olmalıdır/
  );
  const touching = calculateTvUnitConstruction({
    ...request,
    shelves: [
      createShelf({ id: "lower" }),
      createShelf({ id: "upper", heightFromInnerBottomMm: 108 })
    ]
  });
  assert.equal(touching.parts.filter((part) => part.id.includes("-shelf-")).length, 2);
});

test("TV ünitesi raf kimliği, katalog kalınlığı ve alan sözleşmesi doğrulanır", () => {
  const request = createRequest();
  request.profile.shelfCount = 0;
  request.materials = shelfMaterials;

  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      shelves: [createShelf(), createShelf({ id: "middle", heightFromInnerBottomMm: 700 })]
    }),
    /yinelenen raf kimliği/
  );
  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      shelves: [createShelf({ thicknessMm: 18 })]
    }),
    /18 mm kalınlık katalogda tanımlı değil/
  );
  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      shelves: [createShelf({ grainDirection: "vertical" })]
    }),
    /damar yönü/
  );
  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      shelves: [createShelf({ unknown: true })]
    }),
    /desteklenmeyen alan/
  );
});


test("TV ünitesi açık ölçülü dikey bölücüyü katalog doğrulamalı ortak Part satırına ekler", () => {
  const request = createRequest();
  request.profile.shelfCount = 0;
  request.materials = shelfMaterials;
  request.verticalDividers = [createDivider({ leftOffsetMm: 500.04 })];

  const result = calculateTvUnitConstruction(request);
  const divider = result.parts.find((part) => part.id === "tv-1-vertical-divider-center");

  assert.ok(divider);
  assert.deepEqual(
    [divider.width, divider.length, divider.thickness, divider.quantity],
    [432, 384, 18, 1]
  );
  assert.deepEqual(
    [
      divider.leftOffsetMm,
      divider.bottomOffsetMm,
      divider.heightMm,
      divider.frontOffsetMm,
      divider.depthMm,
      divider.grainDirection
    ],
    [500, 0, 384, 0, 432, "length"]
  );
  assert.deepEqual(divider.edgeBanding, {
    top: false, bottom: false, left: true, right: true
  });
});

test("TV ünitesi rafları dikey bölücünün iki yanında yüzeye temas edebilir ancak panel hacmine giremez", () => {
  const request = createRequest();
  request.profile.shelfCount = 0;
  request.materials = shelfMaterials;
  request.verticalDividers = [createDivider()];
  request.shelves = [
    createShelf({
      id: "left",
      leftOffsetMm: 0,
      rightOffsetMm: 500,
      frontOffsetMm: 0,
      depthMm: 432
    }),
    createShelf({
      id: "right",
      leftOffsetMm: 518,
      rightOffsetMm: 1764,
      frontOffsetMm: 0,
      depthMm: 432
    })
  ];

  const result = calculateTvUnitConstruction(request);
  assert.equal(result.parts.filter((part) => part.id.includes("-shelf-")).length, 2);

  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      shelves: [createShelf({
        id: "crossing",
        leftOffsetMm: 490,
        rightOffsetMm: 700,
        frontOffsetMm: 0,
        depthMm: 432
      })]
    }),
    /dikey bölücüsüyle çakışamaz/
  );
});

test("TV ünitesi dikey bölücüleri iç ölçü sınırlarını ve birbirleriyle hacimsel ayrımı korur", () => {
  const request = createRequest();
  request.profile.shelfCount = 0;
  request.materials = shelfMaterials;

  assert.throws(
    () => calculateTvUnitConstruction({ ...request, verticalDividers: [createDivider({ leftOffsetMm: 1750 })] }),
    /iç genişlik sınırını/
  );
  assert.throws(
    () => calculateTvUnitConstruction({ ...request, verticalDividers: [createDivider({ heightMm: 421 })] }),
    /net iç yüksekliğini/
  );
  assert.throws(
    () => calculateTvUnitConstruction({ ...request, verticalDividers: [createDivider({ depthMm: 433 })] }),
    /iç derinlik sınırını/
  );
  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      verticalDividers: [
        createDivider({ id: "left" }),
        createDivider({ id: "right", leftOffsetMm: 510 })
      ]
    }),
    /hacimsel olarak çakışamaz/
  );
});

test("TV ünitesi dikey bölücü kimliği, katalog kalınlığı, kenar ve alan sözleşmesi doğrulanır", () => {
  const request = createRequest();
  request.profile.shelfCount = 0;
  request.materials = shelfMaterials;

  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      verticalDividers: [createDivider(), createDivider({ id: "center", bottomOffsetMm: 200 })]
    }),
    /yinelenen dikey bölücü kimliği/
  );
  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      verticalDividers: [createDivider({ materialId: "mdf-8" })]
    }),
    /18 mm kalınlık katalogda tanımlı değil/
  );
  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      verticalDividers: [createDivider({ materialId: "missing-panel" })]
    }),
    /malzemesi katalogda bulunamadı/
  );
  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      verticalDividers: [createDivider({ grainDirection: "vertical" })]
    }),
    /damar yönü/
  );
  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      verticalDividers: [createDivider({ edgeBanding: { ...noBanding, top: "yes" } })]
    }),
    /boolean olmalıdır/
  );
  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      verticalDividers: [createDivider({ unsupported: true })]
    }),
    /desteklenmeyen alan/
  );
  assert.throws(
    () => calculateTvUnitConstruction({ ...request, verticalDividers: {} }),
    /bir liste olmalıdır/
  );
  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      profile: { ...request.profile, shelfCount: 1 },
      verticalDividers: [createDivider()]
    }),
    /tam genişlik raf adedi sıfır olmalıdır/
  );
});

test("açık dikey bölücü listesi boş olan eski TV ünitesi isteği aynı raf adetini korur", () => {
  const request = createRequest({ verticalDividers: [] });
  const result = calculateTvUnitConstruction(request);
  assert.deepEqual(result.parts.map((part) => part.quantity), [1, 1, 1, 1, 2]);
});

test("DOM-368 TV ünitesi zarf, dikey bölücü/raf listesi ve kayıt alanlarındaki sparse/accessor girdileri getter çalıştırmadan reddeder", () => {
  const request = createRequest();
  request.profile.shelfCount = 0;
  request.materials = shelfMaterials;

  const sparseDividers = [];
  sparseDividers.length = 2;
  sparseDividers[1] = createDivider();
  assert.throws(
    () => calculateTvUnitConstruction({ ...request, verticalDividers: sparseDividers }),
    /TV ünitesi dikey bölücüleri dizileri yoğun ve ek özelliksiz olmalıdır/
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
    () => calculateTvUnitConstruction({ ...request, verticalDividers: accessorDividers }),
    /TV ünitesi dikey bölücüleri dizileri own enumerable data property içermelidir/
  );
  assert.equal(dividerGetterRuns, 0);

  const sparseShelves = [];
  sparseShelves.length = 2;
  sparseShelves[1] = createShelf();
  assert.throws(
    () => calculateTvUnitConstruction({ ...request, shelves: sparseShelves }),
    /TV ünitesi rafları dizileri yoğun ve ek özelliksiz olmalıdır/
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
    () => calculateTvUnitConstruction({ ...request, shelves: accessorShelves }),
    /TV ünitesi rafları dizileri own enumerable data property içermelidir/
  );
  assert.equal(shelfGetterRuns, 0);

  const extendedShelves = [createShelf()];
  extendedShelves.extra = 1;
  assert.throws(
    () => calculateTvUnitConstruction({ ...request, shelves: extendedShelves }),
    /TV ünitesi rafları dizileri yoğun ve ek özelliksiz olmalıdır/
  );

  class ShelfArray extends Array {}
  assert.throws(
    () => calculateTvUnitConstruction({ ...request, shelves: new ShelfArray(createShelf()) }),
    /TV ünitesi rafları standart dizi olmalıdır/
  );

  class ShelfRecord {
    constructor() {
      Object.assign(this, createShelf());
    }
  }
  assert.throws(
    () => calculateTvUnitConstruction({ ...request, shelves: [new ShelfRecord()] }),
    /TV ünitesi rafları satırları düz JSON nesnesi olmalıdır/
  );

  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      shelves: Array.from({ length: 501 }, () => createShelf())
    }),
    /TV ünitesi rafları liste olmalı ve 500 satırı aşmamalıdır/
  );
  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      verticalDividers: Array.from({ length: 101 }, () => createDivider())
    }),
    /TV ünitesi dikey bölücüleri liste olmalı ve 100 satırı aşmamalıdır/
  );

  let shelfFieldGetterRuns = 0;
  const accessorShelf = createShelf();
  Object.defineProperty(accessorShelf, "id", {
    enumerable: true,
    get() {
      shelfFieldGetterRuns += 1;
      return "middle";
    }
  });
  assert.throws(
    () => calculateTvUnitConstruction({ ...request, shelves: [accessorShelf] }),
    /TV ünitesi rafları satırları own enumerable data property içermelidir/
  );
  assert.equal(shelfFieldGetterRuns, 0);

  let dividerFieldGetterRuns = 0;
  const accessorDivider = createDivider();
  Object.defineProperty(accessorDivider, "materialId", {
    enumerable: true,
    get() {
      dividerFieldGetterRuns += 1;
      return "mdf-18";
    }
  });
  assert.throws(
    () => calculateTvUnitConstruction({ ...request, verticalDividers: [accessorDivider] }),
    /TV ünitesi dikey bölücüleri satırları own enumerable data property içermelidir/
  );
  assert.equal(dividerFieldGetterRuns, 0);

  let bandingGetterRuns = 0;
  const accessorBanding = { bottom: false, left: true, right: false };
  Object.defineProperty(accessorBanding, "top", {
    enumerable: true,
    get() {
      bandingGetterRuns += 1;
      return true;
    }
  });
  assert.throws(
    () => calculateTvUnitConstruction({
      ...request,
      shelves: [createShelf({ edgeBanding: accessorBanding })]
    }),
    /kenar bantlama ayarları alanları own enumerable data property olmalıdır/
  );
  assert.equal(bandingGetterRuns, 0);

  let rootGetterRuns = 0;
  const accessorRequest = { ...request };
  Object.defineProperty(accessorRequest, "shelves", {
    enumerable: true,
    get() {
      rootGetterRuns += 1;
      return [createShelf()];
    }
  });
  assert.throws(
    () => calculateTvUnitConstruction(accessorRequest),
    /TV ünitesi isteği alanları own enumerable data property olmalıdır/
  );
  assert.equal(rootGetterRuns, 0);

  const throwingProxy = new Proxy({ ...request }, {
    ownKeys() {
      throw new Error("secret-proxy-token");
    }
  });
  assert.throws(
    () => calculateTvUnitConstruction(throwingProxy),
    (error) => {
      assert.match(error.message, /TV ünitesi isteği güvenli biçimde incelenemedi/);
      assert.equal(error.message.includes("secret-proxy-token"), false);
      return true;
    }
  );

  // Dense valid TV unit still resolves mm geometry, quantities and Part identity unchanged.
  const divider = createDivider({ leftOffsetMm: 500.04 });
  const leftShelf = createShelf({
    id: "left",
    leftOffsetMm: 0,
    rightOffsetMm: 500,
    frontOffsetMm: 0,
    depthMm: 432
  });
  const rightShelf = createShelf({
    id: "right",
    leftOffsetMm: 518,
    rightOffsetMm: 1764,
    frontOffsetMm: 0,
    depthMm: 432
  });
  const denseRequest = { ...request, verticalDividers: [divider], shelves: [leftShelf, rightShelf] };
  const denseSnapshot = JSON.stringify(denseRequest);
  const result = calculateTvUnitConstruction(denseRequest);
  assert.equal(JSON.stringify(denseRequest), denseSnapshot);
  assert.deepEqual(result.innerDimensionsMm, { width: 1764, height: 384, depth: 432 });
  assert.deepEqual(result.parts.map((part) => part.id), [
    "tv-1-left-side", "tv-1-right-side", "tv-1-top", "tv-1-bottom",
    "tv-1-vertical-divider-center", "tv-1-shelf-left", "tv-1-shelf-right"
  ]);
  const resolvedDivider = result.parts.find((part) => part.id === "tv-1-vertical-divider-center");
  assert.deepEqual(
    [resolvedDivider.width, resolvedDivider.length, resolvedDivider.thickness, resolvedDivider.quantity, resolvedDivider.leftOffsetMm],
    [432, 384, 18, 1, 500]
  );
  const resolvedLeftShelf = result.parts.find((part) => part.id === "tv-1-shelf-left");
  assert.deepEqual(
    [resolvedLeftShelf.width, resolvedLeftShelf.length, resolvedLeftShelf.thickness, resolvedLeftShelf.quantity],
    [432, 500, 8, 1]
  );
});

test("DOM-408: opaque Proxy reflections in TV unit sub-inputs map to safe diagnostics without leaking raw messages", () => {
  const secret = "SECRET_TRAP_MESSAGE_408";
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const generic = "TV ünitesi konstrüksiyonu güvenli biçimde incelenemedi.";
  const assertSafeThrow = (run) => {
    assert.throws(run, (error) => {
      assert.equal(error.message.includes(secret), false);
      assert.equal(error.message.includes("IsArray"), false);
      assert.equal(error.message.includes("revoked"), false);
      return true;
    });
  };

  // Envelope revoked maps to its already-registered root diagnostic.
  assert.throws(
    () => calculateTvUnitConstruction(revoked({})),
    (error) => {
      assert.equal(error.message, "TV ünitesi isteği güvenli biçimde incelenemedi.");
      assert.equal(error.message.includes("IsArray"), false);
      return true;
    }
  );

  // Nested sub-inputs descriptor-copied at the TV-unit boundary (DOM-420)
  // map to their registered label diagnostics; sub-inputs still delegated
  // raw to the cabinet leaf fall back to the TV-unit generic at the entry.
  const genericCases = [
    () => { const r = createRequest(); r.furniture = revoked({}); return calculateTvUnitConstruction(r); },
    () => { const r = createRequest(); r.profile = revoked({}); return calculateTvUnitConstruction(r); },
    () => calculateTvUnitConstruction(createRequest({ materials: revoked([]) })),
    () => calculateTvUnitConstruction(createRequest({ verticalDividers: revoked([]) })),
    () => calculateTvUnitConstruction(createRequest({ shelves: revoked([]) })),
    () => { const r = createRequest(); r.profile.edgeBandingByGroup = revoked({}); return calculateTvUnitConstruction(r); },
    () => { const r = createRequest(); r.profile.backPanel = revoked({}); return calculateTvUnitConstruction(r); },
    () => { const r = createRequest(); r.profile.doors = revoked({}); return calculateTvUnitConstruction(r); },
    () => calculateTvUnitConstruction(createRequest({
      materials: [{ id: "mdf", name: "MDF", category: "panel", thicknessesMm: revoked([]), unit: "mm" }]
    })),
    () => {
      const r = createRequest();
      r.profile.shelfCount = 0;
      r.materials = shelfMaterials;
      r.verticalDividers = [revoked({})];
      return calculateTvUnitConstruction(r);
    },
    () => {
      const r = createRequest();
      r.profile.shelfCount = 0;
      r.materials = shelfMaterials;
      r.shelves = [revoked({})];
      return calculateTvUnitConstruction(r);
    }
  ];
  const delegatedDiagnostics = [
    "Mobilya ölçüleri güvenli biçimde incelenemedi.",
    "TV ünitesi konstrüksiyon profili güvenli biçimde incelenemedi.",
    generic,
    generic,
    generic,
    "Parça grubu kenar bantlama ayarları güvenli biçimde incelenemedi.",
    "Arkalık konstrüksiyonu güvenli biçimde incelenemedi.",
    "Kapak konstrüksiyonu güvenli biçimde incelenemedi.",
    generic
  ];
  const listGeneric = "TV ünitesi dikey bölücüleri güvenli biçimde incelenemedi.";
  for (const [index, run] of genericCases.slice(0, 9).entries()) {
    assert.throws(run, (error) => {
      assert.equal(error.message, delegatedDiagnostics[index]);
      assert.equal(error.message.includes(secret), false);
      assert.equal(error.message.includes("IsArray"), false);
      assert.equal(error.message.includes("revoked"), false);
      return true;
    });
  }
  // Revoked list entries are already mapped by the list-copy helper.
  for (const [run, expected] of [
    [genericCases[9], listGeneric],
    [genericCases[10], "TV ünitesi rafları güvenli biçimde incelenemedi."]
  ]) {
    assert.throws(run, (error) => {
      assert.equal(error.message, expected);
      assert.equal(error.message.includes(secret), false);
      assert.equal(error.message.includes("IsArray"), false);
      assert.equal(error.message.includes("revoked"), false);
      return true;
    });
  }
  assertSafeThrow(() => calculateTvUnitConstruction(revoked({})));

  // Specific registered diagnostics are preserved.
  assert.throws(
    () => calculateTvUnitConstruction(createRequest({ schemaVersion: 2 })),
    /Desteklenmeyen TV ünitesi konstrüksiyon şema sürümü\./
  );
  assert.throws(
    () => calculateTvUnitConstruction(createRequest({ verticalDividers: "invalid" })),
    /TV ünitesi dikey bölücüleri bir liste olmalıdır\./
  );
  assert.throws(
    () => calculateTvUnitConstruction(createRequest({
      furniture: { id: "tv-1", widthMm: 0, heightMm: 420, depthMm: 450, material: "Legacy MDF" }
    })),
    /Dolap genişliği sıfırdan büyük ve sonlu bir mm değeri olmalıdır\./
  );

  // Dense valid request still resolves with source unmutated.
  const request = createRequest();
  const before = JSON.stringify(request);
  const result = calculateTvUnitConstruction(request);
  assert.equal(JSON.stringify(request), before);
  assert.deepEqual(result.innerDimensionsMm, { width: 1764, height: 384, depth: 432 });
  assert.deepEqual(result.parts.map((part) => part.quantity), [1, 1, 1, 1, 2]);
});

test("DOM-420 TV ünitesinde dolaba devredilen mobilya/profil/arkalık/kapak/kayıt alanları tanımlayıcıyla kopyalanır; accessor/sınıf örnekleri getter çalıştırmadan reddedilir", () => {
  const accessorCase = (mutate, tag, expected) => {
    let getterRuns = 0;
    const request = createRequest();
    const target = mutate(request);
    Object.defineProperty(target.record, target.key, {
      enumerable: true,
      get() {
        getterRuns += 1;
        return target.value;
      }
    });
    assert.throws(() => calculateTvUnitConstruction(request), expected);
    assert.equal(getterRuns, 0, tag);
  };

  accessorCase(
    (request) => ({ record: request.furniture, key: "widthMm", value: 1800 }),
    "furniture.widthMm",
    /Mobilya ölçüleri alanları own enumerable data property olmalıdır/
  );
  accessorCase(
    (request) => ({ record: request.profile, key: "shelfCount", value: 2 }),
    "profile.shelfCount",
    /TV ünitesi konstrüksiyon profili alanları own enumerable data property olmalıdır/
  );
  accessorCase(
    (request) => ({ record: request.profile.backPanel, key: "enabled", value: false }),
    "backPanel.enabled",
    /Arkalık konstrüksiyonu alanları own enumerable data property olmalıdır/
  );
  accessorCase(
    (request) => ({ record: request.profile.doors, key: "count", value: 0 }),
    "doors.count",
    /Kapak konstrüksiyonu alanları own enumerable data property olmalıdır/
  );
  accessorCase(
    (request) => ({ record: request.profile.edgeBandingByGroup.shelf, key: "top", value: false }),
    "groupEdge.top",
    /shelf kenar bantlama alanları own enumerable data property olmalıdır/
  );
  accessorCase(
    (request) => {
      request.profile.panelThicknessMmByGroup = {};
      return { record: request.profile.panelThicknessMmByGroup, key: "shelf", value: 18 };
    },
    "panelThicknessMmByGroup.shelf",
    /Panel grubu kalınlık ayarları alanları own enumerable data property olmalıdır/
  );

  class FurnitureRecord {
    constructor() {
      Object.assign(this, createRequest().furniture);
    }
  }
  const classRequest = createRequest();
  classRequest.furniture = new FurnitureRecord();
  assert.throws(
    () => calculateTvUnitConstruction(classRequest),
    /Mobilya ölçüleri düz JSON nesnesi olmalıdır/
  );

  const symbolProfile = createRequest();
  symbolProfile.profile[Symbol("extra")] = 1;
  assert.throws(
    () => calculateTvUnitConstruction(symbolProfile),
    /TV ünitesi konstrüksiyon profili alanları yalnızca metin anahtarı içermelidir/
  );

  const unknownProfileKey = createRequest();
  unknownProfileKey.profile.unexpected = 1;
  assert.throws(
    () => calculateTvUnitConstruction(unknownProfileKey),
    /TV ünitesi profilinde desteklenmeyen alan: unexpected\./
  );

  const unknownGroup = createRequest();
  unknownGroup.profile.edgeBandingByGroup = {
    ...unknownGroup.profile.edgeBandingByGroup,
    drawer: { ...noBanding }
  };
  assert.throws(
    () => calculateTvUnitConstruction(unknownGroup),
    /Desteklenmeyen kenar bantlama grubu: drawer\./
  );

  const throwingProxy = new Proxy(createRequest().furniture, {
    ownKeys() {
      throw new Error("secret-proxy-token-420");
    }
  });
  const proxyRequest = createRequest();
  proxyRequest.furniture = throwingProxy;
  assert.throws(
    () => calculateTvUnitConstruction(proxyRequest),
    (error) => {
      assert.equal(error.message, "Mobilya ölçüleri güvenli biçimde incelenemedi.");
      assert.equal(error.message.includes("secret-proxy-token-420"), false);
      return true;
    }
  );

  // Dense valid TV unit still resolves mm geometry, quantities and Part identity unchanged.
  const denseRequest = createRequest();
  const denseSnapshot = JSON.stringify(denseRequest);
  const result = calculateTvUnitConstruction(denseRequest);
  assert.equal(JSON.stringify(denseRequest), denseSnapshot);
  assert.deepEqual(result.innerDimensionsMm, { width: 1764, height: 384, depth: 432 });
  assert.deepEqual(result.parts.map((part) => part.id), [
    "tv-1-left-side", "tv-1-right-side", "tv-1-top", "tv-1-bottom", "tv-1-shelf"
  ]);
  assert.deepEqual(result.parts.map((part) => part.quantity), [1, 1, 1, 1, 2]);
});
