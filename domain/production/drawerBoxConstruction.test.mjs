import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateDrawerBoxConstruction,
  validateDrawerBoxConstructionRequest
} from "./drawerBoxConstruction.ts";

const materials = [
  { id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" },
  { id: "mdf-16", name: "MDF Lam 16", category: "panel", thicknessesMm: [16], unit: "mm" },
  { id: "mdf-8", name: "MDF Lam 8", category: "panel", thicknessesMm: [8], unit: "mm" },
  { id: "ply-18", name: "Kontrplak 18", category: "panel", thicknessesMm: [18], unit: "mm" }
];

const groups = ["sidePanels", "frontBackPanels", "bottomPanel", "visibleFrontPanel"];
const noBanding = { top: false, bottom: false, left: false, right: false };
const edgeBanding = Object.fromEntries(groups.map((group) => [group, { ...noBanding }]));
edgeBanding.sidePanels = { ...noBanding, top: true };
const grainDirection = Object.fromEntries(groups.map((group) => [group, "length"]));

function createRequest(overrides = {}) {
  return {
    schemaVersion: 1,
    furniture: { id: "cab-1", ...overrides.furniture },
    drawerGroup: { id: "drawer-1", ...overrides.drawerGroup },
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
      bottomFit: "between-sides-and-front-back",
      edgeBanding,
      grainDirection,
      ...overrides.spec
    },
    materials: overrides.materials ?? materials,
    ...overrides.root
  };
}

test("dört çekmece panel grubunu açık mm geometrisi ve adetlerle üretir", () => {
  const request = createRequest();
  const result = calculateDrawerBoxConstruction(request);

  assert.equal(result.schemaVersion, 1);
  assert.equal(result.innerWidthMm, 468);
  assert.equal(result.bottomLengthMm, 418);
  assert.deepEqual(result.parts.map((part) => part.id), [
    "cab-1-drawer-1-side-panels",
    "cab-1-drawer-1-front-back-panels",
    "cab-1-drawer-1-bottom-panel",
    "cab-1-drawer-1-visible-front-panel"
  ]);
  assert.deepEqual(result.parts.map((part) => [part.width, part.length, part.thickness, part.quantity]), [
    [140, 450, 16, 4],
    [468, 140, 16, 4],
    [468, 418, 8, 2],
    [520, 180, 18, 2]
  ]);
  assert.equal(result.parts[0].grainDirection, "length");
  assert.equal(result.parts[0].edgeBanding.top, true);
  assert.equal(result.parts[1].edgeBanding.top, false);
  assert.equal(result.parts[0].furnitureId, "cab-1");
  assert.equal(result.parts[0].drawerGroupId, "drawer-1");
});

test("panel grubu malzeme override'ı kendi katalog kalınlığını kullanır", () => {
  const result = calculateDrawerBoxConstruction(createRequest({
    spec: {
      materialId: "mdf-18",
      frontBackThickness: 18,
      panelMaterialIds: { bottomPanel: "mdf-8", sidePanels: "mdf-16" }
    }
  }));

  assert.deepEqual(result.parts.map((part) => [part.materialId, part.material]), [
    ["mdf-16", "MDF Lam 16"],
    ["mdf-18", "MDF Lam 18"],
    ["mdf-8", "MDF Lam 8"],
    ["mdf-18", "MDF Lam 18"]
  ]);
});

test("katalog kimliği olmayan eski serbest metin malzeme korunur", () => {
  const result = calculateDrawerBoxConstruction(createRequest());
  assert.equal(result.parts.every((part) => part.material === "Legacy MDF"), true);
  assert.equal(result.parts.every((part) => !("materialId" in part)), true);
});

test("geçerli katalog kimliği ve kalınlık eşleşmesi her panel grubu için doğrulanır", () => {
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({
      spec: { materialId: "missing-panel" }
    })),
    /katalogda bulunamadı/
  );
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({
      spec: { materialId: "mdf-8" }
    })),
    /16 mm kalınlık katalogda tanımlı değil/
  );
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({
      spec: { panelMaterialIds: { bottomPanel: "mdf-18" } }
    })),
    /8 mm kalınlık katalogda tanımlı değil/
  );
});

test("bilinmeyen panel grubu ve geçersiz override kimliği reddedilir", () => {
  assert.throws(
    () => validateDrawerBoxConstructionRequest(createRequest({
      spec: { panelMaterialIds: { carcass: "mdf-18" } }
    })),
    /Desteklenmeyen çekmece panel malzeme grubu/
  );
  assert.throws(
    () => validateDrawerBoxConstructionRequest(createRequest({
      spec: { panelMaterialIds: { bottomPanel: " Mdf-8" } }
    })),
    /geçerli bir katalog malzeme kimliği/
  );
});

test("ölçü hesapları 0.1 mm hassasiyetinde yuvarlanır", () => {
  const result = calculateDrawerBoxConstruction(createRequest({
    spec: { outerWidth: 500.26, sideThickness: 16.03, outerDepth: 450.25, frontBackThickness: 16.025 }
  }));
  assert.equal(result.innerWidthMm, 468.2);
  assert.equal(result.bottomLengthMm, 418.2);
  assert.equal(result.parts[1].width, 468.2);
  assert.equal(result.parts[2].length, 418.2);
});

test("iç genişlik veya taban uzunluğu pozitif kalmıyorsa hesaplama reddedilir", () => {
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({
      spec: { outerWidth: 32, sideThickness: 16 }
    })),
    /Çekmece iç genişliği/
  );
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({
      spec: { outerDepth: 32, frontBackThickness: 16 }
    })),
    /Çekmece taban uzunluğu/
  );
});

test("sıfır, negatif, kesirli veya güvenli sınırı aşan adet reddedilir", () => {
  for (const quantity of [0, -1, 1.5, Number.MAX_SAFE_INTEGER]) {
    assert.throws(
      () => calculateDrawerBoxConstruction(createRequest({ spec: { quantity } })),
      /Çekmece adedi|parça adedi güvenli/
    );
  }
});

test("geçersiz veya eksik ölçüler ve boş kimlikler reddedilir", () => {
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({ spec: { outerDepth: 0 } })),
    /Çekmece kutusu dış derinliği/
  );
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({ furniture: { id: " " } })),
    /Mobilya kimliği/
  );
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({ drawerGroup: { id: " " } })),
    /Çekmece grubu kimliği/
  );
});

test("kenar bantlama bayrakları dört kenar için boolean olmalıdır", () => {
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({
      spec: {
        edgeBanding: {
          ...edgeBanding,
          bottomPanel: { ...noBanding, left: "yes" }
        }
      }
    })),
    /left kenar bantlama değeri boolean/
  );
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({
      spec: {
        edgeBanding: {
          ...edgeBanding,
          unknownPanel: { ...noBanding }
        }
      }
    })),
    /Desteklenmeyen çekmece panel grubu/
  );
});

test("damar yönleri açıkça length, width veya none olmalıdır", () => {
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({
      spec: {
        grainDirection: { ...grainDirection, bottomPanel: "automatic" }
      }
    })),
    /bottomPanel panel grubu damar yönü geçersiz/
  );
});

test("desteklenmeyen şema ve taban konstrüksiyonu reddedilir", () => {
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({ root: { schemaVersion: 2 } })),
    /şema sürümü/
  );
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({
      spec: { bottomFit: "on-top" }
    })),
    /Desteklenmeyen çekmece taban konstrüksiyonu/
  );
});

test("malzeme kataloğunda yinelenen kimlik veya kalınlık reddedilir", () => {
  assert.throws(
    () => validateDrawerBoxConstructionRequest(createRequest({
      materials: [...materials, materials[0]]
    })),
    /Yinelenen panel malzeme kimliği/
  );
  assert.throws(
    () => validateDrawerBoxConstructionRequest(createRequest({
      materials: [{ ...materials[0], thicknessesMm: [18, 18] }]
    })),
    /yinelenen panel kalınlığı/
  );
});

test("DOM-350 çekmece panel kataloğu ve kalınlık listelerindeki sparse/accessor öğeleri getter çalıştırmadan reddeder", () => {
  const sparseMaterials = [];
  sparseMaterials.length = 2;
  sparseMaterials[1] = materials[0];
  assert.throws(
    () => validateDrawerBoxConstructionRequest(createRequest({ materials: sparseMaterials })),
    /Çekmece panel malzeme kataloğu boş veya erişimci içeren öğe taşıyamaz/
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
    () => validateDrawerBoxConstructionRequest(createRequest({ materials: accessorMaterials })),
    /Çekmece panel malzeme kataloğu boş veya erişimci içeren öğe taşıyamaz/
  );
  assert.equal(getterRuns, 0);

  const sparseThicknesses = [];
  sparseThicknesses.length = 2;
  sparseThicknesses[1] = 18;
  assert.throws(
    () => validateDrawerBoxConstructionRequest(createRequest({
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
    () => validateDrawerBoxConstructionRequest(createRequest({
      materials: [{ ...materials[0], thicknessesMm: accessorThicknesses }]
    })),
    /panel kalınlıkları boş veya erişimci içeren öğe taşıyamaz/
  );
  assert.equal(thicknessGetterRuns, 0);

  // Dense valid catalogue still resolves mm geometry and quantities unchanged.
  const result = calculateDrawerBoxConstruction(createRequest());
  assert.equal(result.innerWidthMm, 468);
  assert.equal(result.bottomLengthMm, 418);
  assert.deepEqual(result.parts.map((part) => part.quantity), [4, 4, 2, 2]);
  assert.deepEqual(result.parts.map((part) => part.thickness), [16, 16, 8, 18]);
});

test("istek ve nested kenar ayarları hesaplama sırasında değiştirilmez", () => {
  const request = createRequest();
  const before = JSON.stringify(request);
  calculateDrawerBoxConstruction(request);
  assert.equal(JSON.stringify(request), before);
  assert.notEqual(
    calculateDrawerBoxConstruction(request).parts[0].edgeBanding,
    request.spec.edgeBanding.sidePanels
  );
});

test("bilinmeyen alanlar sessizce kabul edilmez", () => {
  assert.throws(
    () => validateDrawerBoxConstructionRequest(createRequest({
      spec: { guessedRunnerClearanceMm: 12 }
    })),
    /desteklenmeyen alan/
  );
});

test("DOM-405: opak Proxy yansımaları ham hata iletisini sızdırmadan güvenli tanıya eşlenir", () => {
  const secret = "SECRET_TRAP_MESSAGE_405";
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwingPrototype = new Proxy({}, {
    getPrototypeOf() { throw new Error(secret); },
    get() { throw new Error(secret); }
  });
  const generic = "Çekmece kutusu konstrüksiyon isteği güvenli biçimde incelenemedi.";
  const assertSafeThrow = (run, expected = generic) => {
    assert.throws(run, (error) => {
      assert.equal(error.message, expected);
      assert.equal(error.message.includes(secret), false);
      assert.equal(error.message.includes("IsArray"), false);
      assert.equal(error.message.includes("revoked"), false);
      return true;
    });
  };

  assertSafeThrow(() => validateDrawerBoxConstructionRequest(revoked({})));
  // DOM-416: the root copy boundary registers the validate generic diagnostic,
  // which the calculate wrapper now preserves (DOM-368/DOM-369/DOM-414 precedent).
  assertSafeThrow(() => calculateDrawerBoxConstruction(revoked({})));
  assertSafeThrow(() => validateDrawerBoxConstructionRequest(throwingPrototype));
  assertSafeThrow(() => calculateDrawerBoxConstruction(throwingPrototype));
  const materialsGeneric = "Çekmece panel malzeme kataloğu güvenli biçimde incelenemedi.";
  assertSafeThrow(() => validateDrawerBoxConstructionRequest(createRequest({ materials: revoked([]) })), materialsGeneric);
  assertSafeThrow(() => calculateDrawerBoxConstruction(createRequest({ materials: revoked([]) })), materialsGeneric);
  assertSafeThrow(() => validateDrawerBoxConstructionRequest(createRequest({ materials: [revoked({})] })),
    "Panel malzeme kataloğunun 1. kaydı güvenli biçimde incelenemedi.");
  assertSafeThrow(() => validateDrawerBoxConstructionRequest(createRequest({
    materials: [{ ...materials[0], thicknessesMm: revoked([]) }]
  })), "mdf-18 panel kalınlıkları güvenli biçimde incelenemedi.");
  const revokedFurniture = createRequest();
  revokedFurniture.furniture = revoked({});
  const furnitureGeneric = "Mobilya kimliği güvenli biçimde incelenemedi.";
  assertSafeThrow(() => validateDrawerBoxConstructionRequest(revokedFurniture), furnitureGeneric);
  assertSafeThrow(() => calculateDrawerBoxConstruction(revokedFurniture), furnitureGeneric);
  const revokedDrawerGroup = createRequest();
  revokedDrawerGroup.drawerGroup = revoked({});
  assertSafeThrow(() => validateDrawerBoxConstructionRequest(revokedDrawerGroup),
    "Çekmece grubu kimliği güvenli biçimde incelenemedi.");
  const revokedSpec = createRequest();
  revokedSpec.spec = revoked({});
  const specGeneric = "Çekmece kutusu ölçüleri güvenli biçimde incelenemedi.";
  assertSafeThrow(() => validateDrawerBoxConstructionRequest(revokedSpec), specGeneric);
  assertSafeThrow(() => calculateDrawerBoxConstruction(revokedSpec), specGeneric);
  const edgeBandingGeneric = "Çekmece panel grubu kenar bantlama ayarları güvenli biçimde incelenemedi.";
  assertSafeThrow(() => validateDrawerBoxConstructionRequest(createRequest({
    spec: { edgeBanding: revoked({}) }
  })), edgeBandingGeneric);
  assertSafeThrow(() => validateDrawerBoxConstructionRequest(createRequest({
    spec: { grainDirection: revoked({}) }
  })), "Çekmece panel grubu damar yönleri güvenli biçimde incelenemedi.");
  assertSafeThrow(() => validateDrawerBoxConstructionRequest(createRequest({
    spec: { panelMaterialIds: revoked({}) }
  })), "Çekmece panel malzeme atamaları güvenli biçimde incelenemedi.");
  assertSafeThrow(() => calculateDrawerBoxConstruction(createRequest({
    spec: { edgeBanding: revoked({}) }
  })), edgeBandingGeneric);

  assert.throws(
    () => validateDrawerBoxConstructionRequest({ ...createRequest(), schemaVersion: 2 }),
    /Desteklenmeyen çekmece kutusu konstrüksiyon şema sürümü\./
  );
  assert.throws(
    () => calculateDrawerBoxConstruction(createRequest({ spec: { outerWidth: 0 } })),
    /Çekmece kutusu dış genişliği sıfırdan büyük ve sonlu bir mm değeri olmalıdır\./
  );

  const request = createRequest();
  const before = JSON.stringify(request);
  const result = calculateDrawerBoxConstruction(request);
  assert.equal(JSON.stringify(request), before);
  assert.deepEqual([result.innerWidthMm, result.bottomLengthMm], [468, 418]);
  assert.deepEqual(result.parts.map((part) => part.quantity), [4, 4, 2, 2]);
  assert.deepEqual(result.parts.map((part) => part.thickness), [16, 16, 8, 18]);
});

test("DOM-416: çekmece envelope/kayıt alanlarındaki accessor, sınıf örneği, sembol ve uzatılmış liste girdileri getter çalıştırmadan reddedilir; dense mm/adet korunur", () => {
  const secret = "DOM416_GIZLI_PROXY_MESAJI";
  let getterRuns = 0;
  const accessor = (value) => ({
    enumerable: true,
    get() { getterRuns += 1; return value; }
  });
  const freshRequest = () => JSON.parse(JSON.stringify(createRequest()));
  const throwsWith = (run, pattern) => {
    assert.throws(run, (error) => {
      assert.match(error.message, pattern);
      assert.equal(error.message.includes(secret), false);
      assert.equal(error.message.includes("revoked"), false);
      return true;
    });
  };

  // Envelope accessor field.
  const accessorEnvelope = freshRequest();
  Object.defineProperty(accessorEnvelope, "schemaVersion", accessor(1));
  throwsWith(() => calculateDrawerBoxConstruction(accessorEnvelope), /own enumerable data property/);

  // Furniture / drawer-group accessor identity fields.
  for (const field of ["furniture", "drawerGroup"]) {
    const request = freshRequest();
    Object.defineProperty(request[field], "id", accessor(request[field].id));
    throwsWith(() => calculateDrawerBoxConstruction(request), /own enumerable data property/);
  }

  // Spec accessor mm / quantity / panel-material fields.
  for (const field of ["outerWidth", "quantity", "panelMaterialIds"]) {
    const request = freshRequest();
    Object.defineProperty(request.spec, field, accessor(request.spec[field]));
    throwsWith(() => calculateDrawerBoxConstruction(request), /own enumerable data property/);
  }

  // Edge-banding outer group and inner edge accessor fields.
  const accessorEdgeGroup = freshRequest();
  Object.defineProperty(accessorEdgeGroup.spec.edgeBanding, "sidePanels", accessor({ ...noBanding, top: true }));
  throwsWith(() => calculateDrawerBoxConstruction(accessorEdgeGroup), /own enumerable data property/);
  const accessorEdge = freshRequest();
  Object.defineProperty(accessorEdge.spec.edgeBanding.sidePanels, "top", accessor(true));
  throwsWith(() => calculateDrawerBoxConstruction(accessorEdge), /own enumerable data property/);

  // Grain-direction accessor field.
  const accessorGrain = freshRequest();
  Object.defineProperty(accessorGrain.spec.grainDirection, "bottomPanel", accessor("length"));
  throwsWith(() => calculateDrawerBoxConstruction(accessorGrain), /own enumerable data property/);

  // Panel-material assignment accessor field.
  const accessorAssignment = freshRequest();
  accessorAssignment.spec.panelMaterialIds = {};
  Object.defineProperty(accessorAssignment.spec.panelMaterialIds, "bottomPanel", accessor("mdf-8"));
  throwsWith(() => calculateDrawerBoxConstruction(accessorAssignment), /own enumerable data property/);

  // Catalogue entry accessor fields.
  for (const field of ["name", "thicknessesMm"]) {
    const entry = { ...materials[1] };
    Object.defineProperty(entry, field, accessor(entry[field]));
    throwsWith(() => calculateDrawerBoxConstruction(createRequest({ materials: [entry] })),
      /own enumerable data property/);
  }

  // Non-enumerable field.
  const hidden = freshRequest();
  Object.defineProperty(hidden.spec, "quantity", { enumerable: false, value: 2 });
  throwsWith(() => calculateDrawerBoxConstruction(hidden), /own enumerable data property/);

  // Class-instance records.
  for (const field of ["furniture", "drawerGroup", "spec"]) {
    const request = freshRequest();
    request[field] = Object.assign(Object.create({}), request[field]);
    throwsWith(() => calculateDrawerBoxConstruction(request), /düz JSON nesnesi/);
  }
  throwsWith(() => calculateDrawerBoxConstruction(createRequest({
    materials: [Object.assign(Object.create({}), materials[0])]
  })), /düz JSON nesnesi/);

  // Symbol-keyed records.
  const symbolSpec = freshRequest();
  symbolSpec.spec[Symbol("extra")] = true;
  throwsWith(() => calculateDrawerBoxConstruction(symbolSpec), /yalnızca metin anahtarı/);

  // Extended / subclass materials and thicknesses lists.
  class MaterialArray extends Array {}
  const subclassMaterials = new MaterialArray(...materials);
  throwsWith(() => calculateDrawerBoxConstruction(createRequest({ materials: subclassMaterials })),
    /standart dizi/);
  const extendedMaterials = [...materials];
  extendedMaterials.extra = true;
  throwsWith(() => calculateDrawerBoxConstruction(createRequest({ materials: extendedMaterials })),
    /yoğun ve ek özelliksiz/);
  const extendedThicknesses = [16];
  extendedThicknesses.extra = true;
  throwsWith(() => calculateDrawerBoxConstruction(createRequest({
    materials: [{ ...materials[1], thicknessesMm: extendedThicknesses }]
  })), /yoğun ve ek özelliksiz/);

  // Oversize catalogue / thickness lists hit the shared 10,000 bound.
  const oversizeMaterials = Array.from({ length: 10_001 }, (_, i) => ({
    ...materials[0], id: "mdf-" + i
  }));
  throwsWith(() => calculateDrawerBoxConstruction(createRequest({ materials: oversizeMaterials })),
    /en fazla 10000 kayıt/);
  const oversizeThicknesses = Array.from({ length: 10_001 }, (_, i) => i + 1);
  throwsWith(() => calculateDrawerBoxConstruction(createRequest({
    materials: [{ ...materials[0], thicknessesMm: oversizeThicknesses }]
  })), /en fazla 10000 kayıt/);

  // Throwing Proxy nested in a valid envelope leaks only the generic diagnostic.
  const throwing = new Proxy({}, {
    get() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); }
  });
  const throwingSpec = freshRequest();
  throwingSpec.spec = throwing;
  throwsWith(() => calculateDrawerBoxConstruction(throwingSpec), /güvenli biçimde incelenemedi/);

  assert.equal(getterRuns, 0);

  // Dense valid request: mm geometry, 0.1 mm rounding, quantities and
  // catalogue/thickness identity unchanged; source request not mutated.
  const request = createRequest({ spec: { outerWidth: 500.26, sideThickness: 16.03, outerDepth: 450.25, frontBackThickness: 16.025 } });
  const before = JSON.stringify(request);
  const result = calculateDrawerBoxConstruction(request);
  assert.equal(JSON.stringify(request), before);
  assert.equal(result.innerWidthMm, 468.2);
  assert.equal(result.bottomLengthMm, 418.2);
  assert.deepEqual(result.parts.map((part) => part.quantity), [4, 4, 2, 2]);
  assert.deepEqual(result.parts.map((part) => part.thickness), [16, 16, 8, 18]);
});
