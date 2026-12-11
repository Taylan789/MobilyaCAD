import assert from "node:assert/strict";
import test from "node:test";
import {
  TABLE_PART_GROUPS,
  calculateTableConstruction,
  validateTableConstructionRequest
} from "./tableConstruction.ts";

const noBanding = { top: false, bottom: false, left: false, right: false };
const materials = [
  { id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" },
  { id: "wood-60", name: "Masif 60", category: "panel", thicknessesMm: [60], unit: "mm" },
  { id: "ply-18", name: "Kontrplak 18", category: "panel", thicknessesMm: [18], unit: "mm" },
  { id: "mdf-16", name: "MDF Lam 16", category: "panel", thicknessesMm: [16], unit: "mm" }
];

function createRequest(overrides = {}) {
  const edgeBandingByGroup = Object.fromEntries(
    TABLE_PART_GROUPS.map((group) => [group, { ...noBanding }])
  );
  edgeBandingByGroup.top = { ...noBanding, top: true, bottom: true };

  const grainDirectionByGroup = {
    top: "length",
    legs: "none",
    longApron: "length",
    shortApron: "length"
  };

  return {
    schemaVersion: 1,
    family: "table",
    furniture: {
      id: "table-1",
      widthMm: 1200,
      lengthMm: 700,
      heightMm: 750,
      material: "Legacy MDF",
      materialId: "mdf-18",
      ...overrides.furniture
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
      grainDirectionByGroup,
      ...overrides.profile
    },
    materials: overrides.materials ?? materials
  };
}

test("masa motoru açık ölçülerden tabla, ayak ve kayıt parça satırlarını üretir", () => {
  const request = createRequest({
    profile: {
      materialIdByGroup: {
        legs: "wood-60",
        longApron: "ply-18"
      }
    }
  });
  const before = JSON.stringify(request);
  const result = calculateTableConstruction(request);

  assert.equal(result.schemaVersion, 1);
  assert.equal(result.family, "table");
  assert.deepEqual(result.overallDimensionsMm, {
    width: 1200,
    length: 700,
    height: 750
  });
  assert.deepEqual(result.parts.map((part) => part.id), [
    "table-1-top",
    "table-1-legs",
    "table-1-long-apron",
    "table-1-short-apron"
  ]);
  assert.deepEqual(result.parts.map((part) => part.quantity), [1, 4, 2, 2]);
  assert.deepEqual(
    result.parts.map((part) => [part.width, part.length, part.thickness]),
    [
      [1200, 700, 18],
      [60, 732, 60],
      [1000, 100, 18],
      [500, 100, 18]
    ]
  );
  assert.equal(result.parts[0].materialId, "mdf-18");
  assert.equal(result.parts[0].edgeBanding.top, true);
  assert.equal(result.parts[0].grainDirection, "length");
  assert.equal(result.parts[1].materialId, "wood-60");
  assert.equal(result.parts[1].material, "Masif 60");
  assert.equal(result.parts[2].materialId, "ply-18");
  assert.equal(result.parts[3].materialId, "mdf-18");
  assert.equal(result.parts.every((part) => part.furnitureId === "table-1"), true);
  assert.equal(JSON.stringify(request), before);
});

test("kayıtlar kapalıysa yalnızca tabla ve ayak satırları üretilir", () => {
  const result = calculateTableConstruction(createRequest({
    profile: { aprons: { enabled: false } }
  }));

  assert.deepEqual(result.parts.map((part) => part.id), [
    "table-1-top",
    "table-1-legs"
  ]);
});

test("yalnızca açıkça adet verilen uzun kayıt veya kısa kayıt üretilir", () => {
  const result = calculateTableConstruction(createRequest({
    profile: {
      aprons: {
        enabled: true,
        heightMm: 90,
        thicknessMm: 18,
        longApronLengthMm: 900,
        longApronCount: 2,
        shortApronLengthMm: 0,
        shortApronCount: 0
      }
    }
  }));

  assert.deepEqual(result.parts.map((part) => part.id), [
    "table-1-top",
    "table-1-legs",
    "table-1-long-apron"
  ]);
  assert.equal(result.parts[2].quantity, 2);
});

test("parça grubu malzeme override'ı katalog adını ve gerçek kalınlığı kullanır", () => {
  const result = calculateTableConstruction(createRequest({
    profile: {
      materialIdByGroup: {
        top: "ply-18",
        legs: "wood-60"
      }
    }
  }));

  assert.equal(result.parts[0].material, "Kontrplak 18");
  assert.equal(result.parts[0].materialId, "ply-18");
  assert.equal(result.parts[1].material, "Masif 60");
  assert.equal(result.parts[1].materialId, "wood-60");
});

test("katalogda bulunmayan malzeme veya parça kalınlığı reddedilir", () => {
  assert.throws(
    () => calculateTableConstruction(createRequest({
      profile: { materialIdByGroup: { top: "mdf-16", legs: "wood-60" } }
    })),
    /18 mm kalınlık katalogda tanımlı değil/
  );
  assert.throws(
    () => calculateTableConstruction(createRequest({
      profile: { materialIdByGroup: { legs: "unknown-60" } }
    })),
    /katalogda bulunamadı/
  );
});

test("masa toplam yüksekliği tabla kalınlığından büyük olmalıdır", () => {
  assert.throws(
    () => calculateTableConstruction(createRequest({
      furniture: { heightMm: 18 }
    })),
    /Masa ayağı yüksekliği/
  );
});

test("kayıt yüksekliği hesaplanan ayak yüksekliğini aşamaz", () => {
  assert.throws(
    () => calculateTableConstruction(createRequest({
      profile: {
        aprons: {
          enabled: true,
          heightMm: 733,
          thicknessMm: 18,
          longApronLengthMm: 900,
          longApronCount: 2,
          shortApronLengthMm: 0,
          shortApronCount: 0
        }
      }
    })),
    /Kayıt yüksekliği masa ayağı yüksekliğini aşamaz/
  );
});

test("etkin kayıtta en az bir pozitif adet ve kullanılmayan yönde sıfır uzunluk gerekir", () => {
  assert.throws(
    () => calculateTableConstruction(createRequest({
      profile: {
        aprons: {
          enabled: true,
          heightMm: 100,
          thicknessMm: 18,
          longApronLengthMm: 0,
          longApronCount: 0,
          shortApronLengthMm: 0,
          shortApronCount: 0
        }
      }
    })),
    /en az bir güvenli parça adedi/
  );
  assert.throws(
    () => calculateTableConstruction(createRequest({
      profile: {
        aprons: {
          enabled: true,
          heightMm: 100,
          thicknessMm: 18,
          longApronLengthMm: 900,
          longApronCount: 0,
          shortApronLengthMm: 500,
          shortApronCount: 1
        }
      }
    })),
    /adedi sıfırken/
  );
});

test("ölçüler, adetler, aile ve bilinmeyen alanlar doğrulanır", () => {
  assert.throws(
    () => calculateTableConstruction(createRequest({
      furniture: { widthMm: 0 }
    })),
    /Masa tablası genişliği/
  );
  assert.throws(
    () => calculateTableConstruction(createRequest({
      profile: { legCount: 1.5 }
    })),
    /Masa ayağı adedi/
  );
  assert.throws(
    () => calculateTableConstruction({ ...createRequest(), family: "cabinet" }),
    /açıkça table/
  );
  assert.throws(
    () => calculateTableConstruction({
      ...createRequest(),
      profile: { ...createRequest().profile, guessedJoinery: true }
    }),
    /desteklenmeyen alan/
  );
});

test("kenar bantlama ve damar yönü her gerçek masa parça grubu için açıkça verilmelidir", () => {
  const missingBanding = createRequest();
  delete missingBanding.profile.edgeBandingByGroup.legs;
  assert.throws(
    () => calculateTableConstruction(missingBanding),
    /legs kenar bantlama ayarları/
  );

  const invalidGrain = createRequest();
  invalidGrain.profile.grainDirectionByGroup.legs = "diagonal";
  assert.throws(
    () => calculateTableConstruction(invalidGrain),
    /damar yönü geçersiz/
  );
});

test("üretilmeyen kayıt grubu için malzeme override'ı sessizce saklanmaz", () => {
  assert.throws(
    () => calculateTableConstruction(createRequest({
      profile: {
        aprons: { enabled: false },
        materialIdByGroup: { longApron: "ply-18" }
      }
    })),
    /parçası üretilmediğinden malzeme ataması yapılamaz/
  );
});

test("malzeme kataloğunda yinelenen kimlik veya kalınlık reddedilir", () => {
  assert.throws(
    () => calculateTableConstruction(createRequest({
      materials: [...materials, materials[0]]
    })),
    /Yinelenen panel malzeme kimliği/
  );
  assert.throws(
    () => calculateTableConstruction(createRequest({
      materials: [
        { id: "bad", name: "Bad", category: "panel", thicknessesMm: [18, 18], unit: "mm" }
      ],
      furniture: { materialId: "bad" }
    })),
    /yinelenen panel kalınlığı/
  );
});

test("toplam parça adedi güvenli tam sayı sınırını aşamaz", () => {
  assert.throws(
    () => calculateTableConstruction(createRequest({
      profile: {
        legCount: Number.MAX_SAFE_INTEGER,
        aprons: {
          enabled: true,
          heightMm: 100,
          thicknessMm: 18,
          longApronLengthMm: 900,
          longApronCount: 1,
          shortApronLengthMm: 0,
          shortApronCount: 0
        }
      }
    })),
    /toplam parça adedi güvenli sayı sınırını aşıyor/
  );
});

test("DOM-351 masa panel kataloğu ve kalınlık listelerindeki sparse/accessor öğeleri getter çalıştırmadan reddeder", () => {
  const sparseMaterials = [];
  sparseMaterials.length = 2;
  sparseMaterials[1] = materials[0];
  assert.throws(
    () => validateTableConstructionRequest(createRequest({ materials: sparseMaterials })),
    /Masa panel malzeme kataloğu boş veya erişimci içeren öğe taşıyamaz/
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
    () => validateTableConstructionRequest(createRequest({ materials: accessorMaterials })),
    /Masa panel malzeme kataloğu boş veya erişimci içeren öğe taşıyamaz/
  );
  assert.equal(getterRuns, 0);

  const sparseThicknesses = [];
  sparseThicknesses.length = 2;
  sparseThicknesses[1] = 18;
  assert.throws(
    () => validateTableConstructionRequest(createRequest({
      materials: [{ ...materials[0], thicknessesMm: sparseThicknesses }]
    })),
    /panel kalınlıkları boş veya erişimci içeren öğe taşıyamaz/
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
    () => validateTableConstructionRequest(createRequest({
      materials: [{ ...materials[0], thicknessesMm: accessorThicknesses }]
    })),
    /panel kalınlıkları boş veya erişimci içeren öğe taşıyamaz/
  );
  assert.equal(thicknessGetterRuns, 0);

  // Dense valid catalogue still resolves mm geometry and quantities unchanged.
  const result = calculateTableConstruction(createRequest());
  assert.deepEqual(result.overallDimensionsMm, { width: 1200, length: 700, height: 750 });
  assert.deepEqual(result.parts.map((part) => part.quantity), [1, 4, 2, 2]);
  assert.deepEqual(
    result.parts.map((part) => [part.width, part.length, part.thickness]),
    [
      [1200, 700, 18],
      [60, 732, 60],
      [1000, 100, 18],
      [500, 100, 18]
    ]
  );
});

test("DOM-407: opak Proxy yansımaları ham hata iletisini sızdırmadan güvenli tanıya eşlenir", () => {
  const secret = "SECRET_TRAP_MESSAGE_407";
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwingOwnKeys = new Proxy({}, {
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); },
    get() { throw new Error(secret); }
  });
  const generic = "Masa konstrüksiyon isteği güvenli biçimde incelenemedi.";
  const assertSafeThrow = (run, expected = generic) => {
    assert.throws(run, (error) => {
      assert.equal(error.message, expected);
      assert.equal(error.message.includes(secret), false);
      assert.equal(error.message.includes("IsArray"), false);
      assert.equal(error.message.includes("revoked"), false);
      return true;
    });
  };

  assertSafeThrow(() => validateTableConstructionRequest(revoked({})));
  assertSafeThrow(() => calculateTableConstruction(revoked({})));
  assertSafeThrow(() => validateTableConstructionRequest(throwingOwnKeys));
  assertSafeThrow(() => calculateTableConstruction(throwingOwnKeys));
  assertSafeThrow(() => validateTableConstructionRequest(createRequest({ materials: revoked([]) })), "Masa panel malzeme kataloğu güvenli biçimde incelenemedi.");
  assertSafeThrow(() => calculateTableConstruction(createRequest({ materials: revoked([]) })), "Masa panel malzeme kataloğu güvenli biçimde incelenemedi.");
  assertSafeThrow(() => validateTableConstructionRequest(createRequest({ materials: [revoked({})] })), "Panel malzeme kataloğunun 1. kaydı güvenli biçimde incelenemedi.");
  assertSafeThrow(() => validateTableConstructionRequest(createRequest({
    materials: [{ ...materials[0], thicknessesMm: revoked([]) }]
  })), "mdf-18 panel kalınlıkları güvenli biçimde incelenemedi.");
  const revokedFurniture = createRequest();
  revokedFurniture.furniture = revoked({});
  assertSafeThrow(() => validateTableConstructionRequest(revokedFurniture), "Masa ölçüleri güvenli biçimde incelenemedi.");
  assertSafeThrow(() => calculateTableConstruction(revokedFurniture), "Masa ölçüleri güvenli biçimde incelenemedi.");
  const revokedProfile = createRequest();
  revokedProfile.profile = revoked({});
  assertSafeThrow(() => validateTableConstructionRequest(revokedProfile), "Masa konstrüksiyon profili güvenli biçimde incelenemedi.");
  assertSafeThrow(() => calculateTableConstruction(revokedProfile), "Masa konstrüksiyon profili güvenli biçimde incelenemedi.");
  const revokedAprons = createRequest();
  revokedAprons.profile.aprons = revoked({});
  assertSafeThrow(() => validateTableConstructionRequest(revokedAprons), "Masa kayıt konstrüksiyonu güvenli biçimde incelenemedi.");
  const revokedEdgeBanding = createRequest();
  revokedEdgeBanding.profile.edgeBandingByGroup = revoked({});
  assertSafeThrow(() => validateTableConstructionRequest(revokedEdgeBanding), "Masa parça grubu kenar bantlama ayarları güvenli biçimde incelenemedi.");
  assertSafeThrow(() => calculateTableConstruction(revokedEdgeBanding), "Masa parça grubu kenar bantlama ayarları güvenli biçimde incelenemedi.");
  const revokedGrain = createRequest();
  revokedGrain.profile.grainDirectionByGroup = revoked({});
  assertSafeThrow(() => validateTableConstructionRequest(revokedGrain), "Masa parça grubu damar yönleri güvenli biçimde incelenemedi.");
  const revokedMaterialIds = createRequest();
  revokedMaterialIds.profile.materialIdByGroup = revoked({});
  assertSafeThrow(() => validateTableConstructionRequest(revokedMaterialIds), "Masa parça grubu malzeme atamaları güvenli biçimde incelenemedi.");
  assertSafeThrow(() => calculateTableConstruction(revokedMaterialIds), "Masa parça grubu malzeme atamaları güvenli biçimde incelenemedi.");

  assert.throws(
    () => validateTableConstructionRequest({ ...createRequest(), schemaVersion: 2 }),
    /Desteklenmeyen masa konstrüksiyon şema sürümü\./
  );
  assert.throws(
    () => calculateTableConstruction(createRequest({ furniture: { widthMm: 0 } })),
    /Masa tablası genişliği sıfırdan büyük ve sonlu bir mm değeri olmalıdır\./
  );

  const request = createRequest();
  const before = JSON.stringify(request);
  const result = calculateTableConstruction(request);
  assert.equal(JSON.stringify(request), before);
  assert.deepEqual(result.overallDimensionsMm, { width: 1200, length: 700, height: 750 });
  assert.deepEqual(result.parts.map((part) => part.quantity), [1, 4, 2, 2]);
  assert.deepEqual(result.parts.map((part) => part.thickness), [18, 60, 18, 18]);
  assert.equal(result.parts[0].materialId, "mdf-18");
  assert.equal(result.parts[1].materialId, "wood-60");
});

test("DOM-419: masa kayıtları tanımlayıcıyla kopyalanır; accessor/sınıf örnekleri/alt sınıf listeleri getter çalıştırmadan reddedilir", () => {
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

  const envelope = createRequest();
  accessor(envelope, "schemaVersion", 1);
  assert.throws(
    () => validateTableConstructionRequest(envelope),
    /Masa konstrüksiyon isteği alanları own enumerable data property olmalıdır\./
  );

  const furnitureRequest = createRequest();
  accessor(furnitureRequest.furniture, "widthMm", 1200);
  assert.throws(
    () => validateTableConstructionRequest(furnitureRequest),
    /Masa ölçüleri alanları own enumerable data property olmalıdır\./
  );

  const profileRequest = createRequest();
  accessor(profileRequest.profile, "legCount", 4);
  assert.throws(
    () => validateTableConstructionRequest(profileRequest),
    /Masa konstrüksiyon profili alanları own enumerable data property olmalıdır\./
  );

  const apronsRequest = createRequest();
  accessor(apronsRequest.profile.aprons, "heightMm", 100);
  assert.throws(
    () => validateTableConstructionRequest(apronsRequest),
    /Masa kayıt konstrüksiyonu alanları own enumerable data property olmalıdır\./
  );

  const edgeRequest = createRequest();
  accessor(edgeRequest.profile.edgeBandingByGroup.top, "top", true);
  assert.throws(
    () => validateTableConstructionRequest(edgeRequest),
    /top kenar bantlama ayarları alanları own enumerable data property olmalıdır\./
  );

  const grainRequest = createRequest();
  accessor(grainRequest.profile.grainDirectionByGroup, "legs", "none");
  assert.throws(
    () => validateTableConstructionRequest(grainRequest),
    /Masa parça grubu damar yönleri alanları own enumerable data property olmalıdır\./
  );

  const materialIdsRequest = createRequest();
  accessor(materialIdsRequest.profile.materialIdByGroup, "legs", "wood-60");
  assert.throws(
    () => calculateTableConstruction(materialIdsRequest),
    /Masa parça grubu malzeme atamaları alanları own enumerable data property olmalıdır\./
  );

  const materialRequest = createRequest({
    materials: materials.map((material) => ({ ...material, thicknessesMm: [...material.thicknessesMm] }))
  });
  accessor(materialRequest.materials[0], "id", "mdf-18");
  assert.throws(
    () => validateTableConstructionRequest(materialRequest),
    /Panel malzeme kataloğunun 1\. kaydı alanları own enumerable data property olmalıdır\./
  );

  class FurnitureRecord {
    constructor() {
      Object.assign(this, {
        id: "table-1", widthMm: 1200, lengthMm: 700, heightMm: 750,
        material: "Legacy MDF", materialId: "mdf-18"
      });
    }
  }
  const classRequest = createRequest();
  classRequest.furniture = new FurnitureRecord();
  assert.throws(
    () => validateTableConstructionRequest(classRequest),
    /Masa ölçüleri düz JSON nesnesi olmalıdır\./
  );

  class MaterialList extends Array {}
  const extendedMaterials = new MaterialList();
  extendedMaterials.push(...materials);
  extendedMaterials.extra = 1;
  assert.throws(
    () => validateTableConstructionRequest(createRequest({ materials: extendedMaterials })),
    /Masa panel malzeme kataloğu standart dizi olmalıdır\./
  );

  const symbolRequest = createRequest();
  symbolRequest.profile.aprons[Symbol("hidden")] = 1;
  assert.throws(
    () => validateTableConstructionRequest(symbolRequest),
    /Masa kayıt konstrüksiyonu alanları yalnızca metin anahtarı içermelidir\./
  );

  const manyMaterials = Array.from({ length: 10001 }, (_, index) => ({
    ...materials[0],
    id: "mdf-" + index
  }));
  assert.throws(
    () => validateTableConstructionRequest(createRequest({ materials: manyMaterials })),
    /Masa panel malzeme kataloğu en fazla 10000 kayıt içerebilir\./
  );
  assert.equal(getterRuns, 0);

  const request = createRequest();
  const before = JSON.stringify(request);
  const result = calculateTableConstruction(request);
  assert.equal(JSON.stringify(request), before);
  assert.deepEqual(result.overallDimensionsMm, { width: 1200, length: 700, height: 750 });
  assert.deepEqual(result.parts.map((part) => part.quantity), [1, 4, 2, 2]);
  assert.deepEqual(
    result.parts.map((part) => [part.width, part.length, part.thickness]),
    [
      [1200, 700, 18],
      [60, 732, 60],
      [1000, 100, 18],
      [500, 100, 18]
    ]
  );
});
