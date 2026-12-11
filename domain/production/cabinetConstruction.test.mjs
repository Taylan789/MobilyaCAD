import assert from "node:assert/strict";
import test from "node:test";
import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { calculateCabinetConstruction, validateCabinetConstructionRequest } from "./cabinetConstruction.ts";

const materials = [
  { id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" },
  { id: "mdf-8", name: "MDF Lam 8", category: "panel", thicknessesMm: [8], unit: "mm" },
  { id: "ply-18", name: "Kontrplak 18", category: "panel", thicknessesMm: [18], unit: "mm" }
];

const noBanding = { top: false, bottom: false, left: false, right: false };
const edgeBandingByGroup = Object.fromEntries(
  BODY_PANEL_GROUPS.map((group) => [group, { ...noBanding }])
);
edgeBandingByGroup.shelf = { ...noBanding, top: true };
edgeBandingByGroup.door = { top: true, bottom: true, left: true, right: true };

function createRequest(overrides = {}) {
  const profileOverrides = overrides.profile ?? {};
  return {
    schemaVersion: 1,
    furniture: {
      id: "cab-1",
      widthMm: 800,
      heightMm: 720,
      depthMm: 560,
      material: "Eski malzeme adı",
      ...overrides.furniture
    },
    profile: {
      panelThicknessMm: 18,
      carcassStyle: "between-sides",
      backPanel: { enabled: true, thicknessMm: 8, installation: "overlay" },
      shelfCount: 2,
      doors: { enabled: true, count: 2, style: "full-overlay", gapMm: 2 },
      edgeBandingByGroup: {
        ...edgeBandingByGroup,
        ...(profileOverrides.edgeBandingByGroup ?? {})
      },
      ...profileOverrides
    },
    materials: overrides.materials ?? materials,
    ...(overrides.panelMaterialOverrides === undefined
      ? {}
      : { panelMaterialOverrides: overrides.panelMaterialOverrides })
  };
}

test("between-sides profili mm ölçülerini ve temel gövde parça ağacını üretir", () => {
  const result = calculateCabinetConstruction(createRequest());

  assert.deepEqual(result.innerDimensionsMm, { width: 764, height: 720, depth: 542 });
  assert.deepEqual(result.parts.map((part) => part.id), [
    "cab-1-left-side",
    "cab-1-right-side",
    "cab-1-top",
    "cab-1-bottom",
    "cab-1-shelf",
    "cab-1-door",
    "cab-1-back"
  ]);
  assert.equal(result.parts.find((part) => part.id === "cab-1-shelf")?.quantity, 2);
  assert.equal(result.parts.find((part) => part.id === "cab-1-door")?.width, 397);
  assert.equal(result.parts.find((part) => part.id === "cab-1-door")?.length, 716);
  assert.equal(result.parts.find((part) => part.id === "cab-1-back")?.thickness, 8);
});

test("over-sides profili yan panel ve iç yüksekliği iki panel kalınlığı kadar azaltır", () => {
  const result = calculateCabinetConstruction(createRequest({
    profile: { carcassStyle: "over-sides" }
  }));

  assert.equal(result.innerDimensionsMm.height, 684);
  assert.equal(result.parts.find((part) => part.id === "cab-1-left-side")?.length, 684);
});

test("panel grubu kalınlıkları asimetrik gövde açıklıklarını ve parça ölçülerini günceller", () => {
  const result = calculateCabinetConstruction(createRequest({
    profile: {
      carcassStyle: "over-sides",
      panelThicknessMmByGroup: {
        leftSide: 16,
        rightSide: 18,
        top: 25,
        bottom: 18,
        shelf: 12,
        door: 18,
        back: 6
      },
      backPanel: { enabled: true, thicknessMm: 8, installation: "inset", insetMm: 5 },
      doors: { enabled: true, count: 2, style: "inset", gapMm: 2 }
    }
  }));
  const part = (id) => result.parts.find((item) => item.id === id);

  assert.deepEqual(result.innerDimensionsMm, { width: 766, height: 677, depth: 531 });
  assert.equal(part("cab-1-left-side")?.thickness, 16);
  assert.equal(part("cab-1-right-side")?.thickness, 18);
  assert.equal(part("cab-1-left-side")?.length, 677);
  assert.equal(part("cab-1-top")?.width, 766);
  assert.equal(part("cab-1-top")?.thickness, 25);
  assert.equal(part("cab-1-bottom")?.thickness, 18);
  assert.equal(part("cab-1-shelf")?.thickness, 12);
  assert.equal(part("cab-1-door")?.width, 380);
  assert.equal(part("cab-1-door")?.length, 673);
  assert.equal(part("cab-1-back")?.thickness, 6);
});

test("kanallı arkalık profili kanal derinliğini iç derinlikten düşer", () => {
  const result = calculateCabinetConstruction(createRequest({
    profile: {
      backPanel: {
        enabled: true,
        thicknessMm: 8,
        installation: "grooved",
        grooveDepthMm: 6
      }
    }
  }));

  assert.equal(result.innerDimensionsMm.depth, 536);
  assert.equal(result.parts.find((part) => part.id === "cab-1-back")?.width, 776);
  assert.equal(result.parts.find((part) => part.id === "cab-1-back")?.length, 732);
});

test("içten arkalık montajı arkalık kalınlığı ve açık inset payını düşer", () => {
  const result = calculateCabinetConstruction(createRequest({
    profile: {
      backPanel: {
        enabled: true,
        thicknessMm: 6,
        installation: "inset",
        insetMm: 5
      }
    }
  }));

  assert.equal(result.innerDimensionsMm.depth, 531);
  assert.equal(result.parts.find((part) => part.id === "cab-1-back")?.width, 764);
  assert.equal(result.parts.find((part) => part.id === "cab-1-back")?.thickness, 6);
});

test("arkalık kapalı profilde arkalık parçası ve arkalık derinlik payı üretilmez", () => {
  const result = calculateCabinetConstruction(createRequest({
    profile: { backPanel: { enabled: false } }
  }));

  assert.equal(result.innerDimensionsMm.depth, 542);
  assert.equal(result.parts.some((part) => part.id === "cab-1-back"), false);
});

test("gövde panel grupları ayrı katalog malzemesi alır ve kendi kalınlıklarını korur", () => {
  const result = calculateCabinetConstruction(createRequest({
    panelMaterialOverrides: {
      leftSide: "ply-18",
      shelf: "mdf-18",
      back: "mdf-8"
    }
  }));

  assert.equal(result.parts.find((part) => part.id === "cab-1-left-side")?.materialId, "ply-18");
  assert.equal(result.parts.find((part) => part.id === "cab-1-left-side")?.material, "Kontrplak 18");
  assert.equal(result.parts.find((part) => part.id === "cab-1-shelf")?.materialId, "mdf-18");
  assert.equal(result.parts.find((part) => part.id === "cab-1-back")?.materialId, "mdf-8");
  assert.equal(result.parts.find((part) => part.id === "cab-1-back")?.thickness, 8);
});

test("parça kalınlığı seçilen malzeme kataloğunda yoksa hesaplama reddedilir", () => {
  assert.throws(
    () => calculateCabinetConstruction(createRequest({
      panelMaterialOverrides: { leftSide: "mdf-8" }
    })),
    /18 mm kalınlık katalogda tanımlı değil/
  );
});

test("parçası olmayan bir grup için bile bilinmeyen override kimliği reddedilir", () => {
  assert.throws(
    () => calculateCabinetConstruction(createRequest({
      profile: {
        backPanel: { enabled: false },
        shelfCount: 0,
        doors: { enabled: false, count: 0 }
      },
      panelMaterialOverrides: { back: "missing-panel" }
    })),
    /back panel grubu için missing-panel malzeme kimliği katalogda bulunamadı/
  );
});

test("sıfır raf ve kapak açıkça tanımlandığında ilgili parça satırları üretilmez", () => {
  const result = calculateCabinetConstruction(createRequest({
    profile: {
      shelfCount: 0,
      doors: { enabled: false, count: 0 }
    }
  }));

  assert.equal(result.parts.some((part) => part.id === "cab-1-shelf"), false);
  assert.equal(result.parts.some((part) => part.id === "cab-1-door"), false);
  assert.equal(result.parts.length, 5);
});

test("geçersiz dış ölçüler, adetler ve şema sürümü reddedilir", () => {
  assert.throws(
    () => calculateCabinetConstruction(createRequest({ furniture: { widthMm: 0 } })),
    /Dolap genişliği/
  );
  assert.throws(
    () => calculateCabinetConstruction(createRequest({ profile: { shelfCount: 1.5 } })),
    /Raf adedi/
  );
  assert.throws(
    () => calculateCabinetConstruction(createRequest({
      profile: { doors: { enabled: true, count: -1, style: "inset", gapMm: 2 } }
    })),
    /Kapak adedi/
  );
  assert.throws(
    () => calculateCabinetConstruction({ ...createRequest(), schemaVersion: 2 }),
    /şema sürümü/
  );
});

test("kenar bantlama bayrakları eksiksiz boolean olmalıdır", () => {
  assert.throws(
    () => calculateCabinetConstruction(createRequest({
      profile: {
        edgeBandingByGroup: {
          ...edgeBandingByGroup,
          shelf: { ...noBanding, top: "evet" }
        }
      }
    })),
    /boolean olmalıdır/
  );
  const missingGroup = { ...edgeBandingByGroup };
  delete missingGroup.back;
  assert.throws(
    () => calculateCabinetConstruction(createRequest({
      profile: { edgeBandingByGroup: missingGroup }
    })),
    /back kenar bantlama/
  );
});

test("kapak açıklığı kullanılabilir ölçüyü aşarsa geçersiz kapak ölçüsü reddedilir", () => {
  assert.throws(
    () => calculateCabinetConstruction(createRequest({
      profile: {
        doors: { enabled: true, count: 2, style: "inset", gapMm: 400 }
      }
    })),
    /Kapak ölçüleri geçersiz/
  );
});

test("varsayılan materialId bütün gövde parçalarında katalog kalınlığına göre doğrulanır", () => {
  assert.throws(
    () => calculateCabinetConstruction(createRequest({
      furniture: { materialId: "mdf-18" }
    })),
    /8 mm kalınlık katalogda tanımlı değil/
  );
});

test("kanal veya inset parametresi ilgili montaj türünde açıkça verilmelidir", () => {
  assert.throws(
    () => calculateCabinetConstruction(createRequest({
      profile: {
        backPanel: { enabled: true, thicknessMm: 8, installation: "grooved" }
      }
    })),
    /Arkalık kanal derinliği/
  );
});

test("DOM-363 dolap malzeme kataloğu, kalınlık listeleri ve override girdilerindeki sparse/accessor öğeleri getter çalıştırmadan reddeder", () => {
  const sparseMaterials = [];
  sparseMaterials.length = 2;
  sparseMaterials[1] = materials[0];
  assert.throws(
    () => validateCabinetConstructionRequest(createRequest({ materials: sparseMaterials })),
    /Panel malzeme kataloğu dizileri yoğun ve ek özelliksiz olmalıdır/
  );
  assert.throws(
    () => calculateCabinetConstruction(createRequest({ materials: sparseMaterials })),
    /Panel malzeme kataloğu dizileri yoğun ve ek özelliksiz olmalıdır/
  );

  let getterRuns = 0;
  const accessorMaterials = [];
  Object.defineProperty(accessorMaterials, "0", {
    enumerable: true,
    get() {
      getterRuns += 1;
      return materials[0];
    }
  });
  accessorMaterials.length = 1;
  assert.throws(
    () => validateCabinetConstructionRequest(createRequest({ materials: accessorMaterials })),
    /Panel malzeme kataloğu dizileri own enumerable data property içermelidir/
  );
  assert.throws(
    () => calculateCabinetConstruction(createRequest({ materials: accessorMaterials })),
    /Panel malzeme kataloğu dizileri own enumerable data property içermelidir/
  );
  assert.equal(getterRuns, 0);

  let fieldGetterRuns = 0;
  const accessorFieldEntry = { ...materials[0] };
  Object.defineProperty(accessorFieldEntry, "id", {
    enumerable: true,
    get() {
      fieldGetterRuns += 1;
      return materials[0].id;
    }
  });
  assert.throws(
    () => validateCabinetConstructionRequest(createRequest({ materials: [accessorFieldEntry] })),
    /Panel malzeme kataloğu satırları own enumerable data property içermelidir/
  );
  assert.equal(fieldGetterRuns, 0);

  const extendedMaterials = [...materials];
  extendedMaterials.extra = 1;
  assert.throws(
    () => validateCabinetConstructionRequest(createRequest({ materials: extendedMaterials })),
    /Panel malzeme kataloğu/
  );

  const sparseThicknesses = [];
  sparseThicknesses.length = 2;
  sparseThicknesses[1] = 18;
  assert.throws(
    () => validateCabinetConstructionRequest(createRequest({
      materials: [{ ...materials[0], thicknessesMm: sparseThicknesses }]
    })),
    /Panel malzeme kalınlıkları yoğun ve ek özelliksiz olmalıdır/
  );

  let thicknessGetterRuns = 0;
  const accessorThicknesses = [];
  Object.defineProperty(accessorThicknesses, "0", {
    enumerable: true,
    get() {
      thicknessGetterRuns += 1;
      return 18;
    }
  });
  accessorThicknesses.length = 1;
  assert.throws(
    () => validateCabinetConstructionRequest(createRequest({
      materials: [{ ...materials[0], thicknessesMm: accessorThicknesses }]
    })),
    /Panel malzeme kalınlıkları own enumerable data property içermelidir/
  );
  assert.equal(thicknessGetterRuns, 0);

  let overrideGetterRuns = 0;
  const accessorOverrides = {};
  Object.defineProperty(accessorOverrides, "shelf", {
    enumerable: true,
    get() {
      overrideGetterRuns += 1;
      return "mdf-18";
    }
  });
  assert.throws(
    () => validateCabinetConstructionRequest(createRequest({ panelMaterialOverrides: accessorOverrides })),
    /own enumerable data property/
  );
  assert.equal(overrideGetterRuns, 0);

  // Dense valid catalogue still resolves mm geometry, quantities and material identity unchanged.
  const request = createRequest();
  const validated = validateCabinetConstructionRequest(request);
  assert.notEqual(validated.materials, request.materials);
  assert.deepEqual(validated.materials, materials);
  const result = calculateCabinetConstruction(request);
  assert.deepEqual(result.innerDimensionsMm, { width: 764, height: 720, depth: 542 });
  assert.equal(result.parts.find((part) => part.id === "cab-1-shelf")?.quantity, 2);
  assert.equal(result.parts.find((part) => part.id === "cab-1-door")?.width, 397);
  assert.equal(result.parts.find((part) => part.id === "cab-1-back")?.thickness, 8);
});

test("DOM-402: opak Proxy yansımaları ham hata iletisini sızdırmadan güvenli tanıya eşlenir", () => {
  const secret = "SECRET_TRAP_MESSAGE_402";
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwingPrototype = new Proxy({}, {
    getPrototypeOf() { throw new Error(secret); },
    get() { throw new Error(secret); }
  });
  const throwingOwnKeys = new Proxy({}, {
    ownKeys() { throw new Error(secret); }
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
    () => validateCabinetConstructionRequest(revoked({})),
    "Dolap konstrüksiyon isteği güvenli biçimde incelenemedi."
  );
  assertSafeThrow(
    () => calculateCabinetConstruction(revoked({})),
    "Dolap konstrüksiyon isteği güvenli biçimde incelenemedi."
  );
  assertSafeThrow(
    () => validateCabinetConstructionRequest(throwingPrototype),
    "Dolap konstrüksiyon isteği güvenli biçimde incelenemedi."
  );
  assertSafeThrow(
    () => calculateCabinetConstruction(throwingPrototype),
    "Dolap konstrüksiyon isteği güvenli biçimde incelenemedi."
  );
  assertSafeThrow(
    () => validateCabinetConstructionRequest(createRequest({ materials: throwingOwnKeys })),
    "Panel malzeme kataloğu bir liste olmalıdır."
  );
  assertSafeThrow(
    () => calculateCabinetConstruction(createRequest({ materials: revoked([]) })),
    "Dolap konstrüksiyon isteği güvenli biçimde incelenemedi."
  );
  assertSafeThrow(
    () => validateCabinetConstructionRequest(createRequest({ materials: revoked([]) })),
    "Dolap konstrüksiyon isteği güvenli biçimde incelenemedi."
  );
  const revokedFurniture = createRequest();
  revokedFurniture.furniture = revoked({});
  assertSafeThrow(
    () => validateCabinetConstructionRequest(revokedFurniture),
    "Dolap konstrüksiyon isteği güvenli biçimde incelenemedi."
  );

  assert.throws(
    () => validateCabinetConstructionRequest({ ...createRequest(), schemaVersion: 2 }),
    /Desteklenmeyen dolap konstrüksiyon şema sürümü\./
  );

  const request = createRequest();
  const before = JSON.stringify(request);
  const result = calculateCabinetConstruction(request);
  assert.equal(JSON.stringify(request), before);
  assert.deepEqual(result.innerDimensionsMm, { width: 764, height: 720, depth: 542 });
  assert.equal(result.parts.find((part) => part.id === "cab-1-shelf")?.quantity, 2);
  assert.equal(result.parts.find((part) => part.id === "cab-1-door")?.width, 397);
  assert.equal(result.parts.find((part) => part.id === "cab-1-back")?.thickness, 8);
});
