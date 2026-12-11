import assert from "node:assert/strict";
import test from "node:test";

import {
  calculatePanelConstruction,
  validatePanelConstructionRequest
} from "./panelConstruction.ts";

const materials = [
  { id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" },
  { id: "ply-12", name: "Kontrplak 12", category: "panel", thicknessesMm: [12], unit: "mm" }
];
const edgeBanding = { top: true, bottom: false, left: true, right: false };

function createRequest(overrides = {}) {
  return {
    schemaVersion: 1,
    family: "panel",
    furniture: {
      id: "custom-panel-1",
      name: "Özel raf",
      widthMm: 900,
      lengthMm: 250,
      thicknessMm: 18,
      quantity: 2,
      material: "Legacy MDF",
      materialId: "mdf-18",
      ...overrides.furniture
    },
    profile: {
      edgeBanding: { ...edgeBanding },
      grainDirection: "length",
      ...overrides.profile
    },
    materials: overrides.materials ?? materials
  };
}

test("özel panel açık ölçü, adet, katalog kimliği, kenar ve damar bilgisini tek Part satırında korur", () => {
  const result = calculatePanelConstruction(createRequest());
  assert.equal(result.schemaVersion, 1);
  assert.equal(result.family, "panel");
  assert.deepEqual(result.overallDimensionsMm, { width: 900, length: 250, thickness: 18 });
  assert.deepEqual(result.parts, [{
    id: "custom-panel-1-panel",
    furnitureId: "custom-panel-1",
    group: "panel",
    name: "Özel raf",
    width: 900,
    length: 250,
    thickness: 18,
    quantity: 2,
    material: "MDF Lam 18",
    materialId: "mdf-18",
    edgeBanding,
    grainDirection: "length"
  }]);
});

test("özel panel ölçülerini 0.1 mm'ye normalize eder ve katalog kalınlığını gerçek Part ile eşleştirir", () => {
  const request = createRequest({
    furniture: { widthMm: 900.26, lengthMm: 250.24, thicknessMm: 18.04 },
    profile: { grainDirection: "width" }
  });
  const normalized = validatePanelConstructionRequest(request);
  assert.deepEqual(
    [normalized.furniture.widthMm, normalized.furniture.lengthMm, normalized.furniture.thicknessMm],
    [900.3, 250.2, 18]
  );
  assert.equal(calculatePanelConstruction(request).parts[0].grainDirection, "width");
});

test("katalog kimliği olmayan legacy malzeme etiketi açıkça korunur", () => {
  const request = createRequest({ materials: [] });
  delete request.furniture.materialId;
  const result = calculatePanelConstruction(request);
  assert.equal(result.parts[0].material, "Legacy MDF");
  assert.equal("materialId" in result.parts[0], false);
});

test("seçilen katalog kimliği bulunamazsa veya gerçek kalınlık katalogda yoksa reddedilir", () => {
  assert.throws(
    () => calculatePanelConstruction(createRequest({ furniture: { materialId: "missing" } })),
    /katalogda bulunamadı/
  );
  assert.throws(
    () => calculatePanelConstruction(createRequest({ furniture: { thicknessMm: 12 } })),
    /12 mm kalınlık katalogda tanımlı değil/
  );
});

test("ölçüler ve adet pozitif, sonlu ve güvenli sınırlar içinde olmalıdır", () => {
  for (const widthMm of [0, -1, 0.04, Number.NaN, Number.POSITIVE_INFINITY, 1e308]) {
    assert.throws(
      () => calculatePanelConstruction(createRequest({ furniture: { widthMm } })),
      /Özel panel genişliği/
    );
  }
  for (const quantity of [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(
      () => calculatePanelConstruction(createRequest({ furniture: { quantity } })),
      /adedi/
    );
  }
});

test("malzeme kataloğu yinelenen kimlik ve normalize sonrası yinelenen kalınlığı reddeder", () => {
  assert.throws(
    () => calculatePanelConstruction(createRequest({ materials: [...materials, materials[0]] })),
    /Yinelenen özel panel malzeme kimliği/
  );
  assert.throws(
    () => calculatePanelConstruction(createRequest({
      materials: [{
        id: "near-duplicate",
        name: "Near duplicate",
        category: "panel",
        thicknessesMm: [18.01, 18.04],
        unit: "mm"
      }]
    })),
    /yinelenen panel kalınlığı/
  );
});

test("aile, damar, kenar bayrakları ve bilinmeyen alanlar açıkça doğrulanır", () => {
  assert.throws(
    () => calculatePanelConstruction(createRequest({ profile: { grainDirection: "diagonal" } })),
    /damar yönü/
  );
  assert.throws(
    () => calculatePanelConstruction(createRequest({ profile: { edgeBanding: { ...edgeBanding, front: true } } })),
    /desteklenmeyen alan/
  );
  assert.throws(
    () => calculatePanelConstruction({ ...createRequest(), family: "cabinet" }),
    /açıkça panel/
  );
  assert.throws(
    () => calculatePanelConstruction({ ...createRequest(), guessedJoinery: "dowel" }),
    /desteklenmeyen alan/
  );
});

test("DOM-349 özel panel malzeme kataloğu ve kalınlık listelerindeki sparse/accessor öğeleri getter çalıştırmadan reddeder", () => {
  const sparseMaterials = [];
  sparseMaterials.length = 2;
  sparseMaterials[1] = materials[0];
  assert.throws(
    () => validatePanelConstructionRequest(createRequest({ materials: sparseMaterials })),
    /Özel panel malzeme kataloğu boş veya erişimci içeren öğe taşıyamaz/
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
    () => validatePanelConstructionRequest(createRequest({ materials: accessorMaterials })),
    /Özel panel malzeme kataloğu boş veya erişimci içeren öğe taşıyamaz/
  );
  assert.equal(getterRuns, 0);

  const sparseThicknesses = [];
  sparseThicknesses.length = 2;
  sparseThicknesses[1] = 18;
  assert.throws(
    () => validatePanelConstructionRequest(createRequest({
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
    () => validatePanelConstructionRequest(createRequest({
      materials: [{ ...materials[0], thicknessesMm: accessorThicknesses }]
    })),
    /panel kalınlıkları boş veya erişimci içeren öğe taşıyamaz/
  );
  assert.equal(thicknessGetterRuns, 0);

  // Dense valid catalogue still resolves mm thickness and quantity unchanged.
  const result = calculatePanelConstruction(createRequest());
  assert.equal(result.parts[0].materialId, "mdf-18");
  assert.equal(result.parts[0].thickness, 18);
  assert.equal(result.parts[0].quantity, 2);
});

test("doğrulama ve hesaplama kaynak isteği değiştirmez", () => {
  const request = createRequest();
  const before = JSON.stringify(request);
  validatePanelConstructionRequest(request);
  calculatePanelConstruction(request);
  assert.equal(JSON.stringify(request), before);
});

test("DOM-406: opak Proxy yansımaları ham hata iletisini sızdırmadan güvenli tanıya eşlenir", () => {
  const secret = "SECRET_TRAP_MESSAGE_406";
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwingPrototype = new Proxy({}, {
    getPrototypeOf() { throw new Error(secret); },
    get() { throw new Error(secret); }
  });
  const generic = "Özel panel konstrüksiyon isteği güvenli biçimde incelenemedi.";
  const assertSafeThrow = (run, expected = generic) => {
    assert.throws(run, (error) => {
      assert.equal(error.message, expected);
      assert.equal(error.message.includes(secret), false);
      assert.equal(error.message.includes("IsArray"), false);
      assert.equal(error.message.includes("revoked"), false);
      return true;
    });
  };

  assertSafeThrow(() => validatePanelConstructionRequest(revoked({})));
  // DOM-414: the root copy boundary registers the validate generic diagnostic,
  // which the calculate wrapper now preserves (DOM-368/DOM-369 precedent).
  assertSafeThrow(() => calculatePanelConstruction(revoked({})));
  assertSafeThrow(() => validatePanelConstructionRequest(throwingPrototype));
  assertSafeThrow(() => calculatePanelConstruction(throwingPrototype));
  const materialsGeneric = "Özel panel malzeme kataloğu güvenli biçimde incelenemedi.";
  assertSafeThrow(() => validatePanelConstructionRequest(createRequest({ materials: revoked([]) })), materialsGeneric);
  assertSafeThrow(() => calculatePanelConstruction(createRequest({ materials: revoked([]) })), materialsGeneric);
  assertSafeThrow(() => validatePanelConstructionRequest(createRequest({ materials: [revoked({})] })),
    "Özel panel malzeme kataloğunun 1. kaydı güvenli biçimde incelenemedi.");
  assertSafeThrow(() => validatePanelConstructionRequest(createRequest({
    materials: [{ ...materials[0], thicknessesMm: revoked([]) }]
  })), "mdf-18 panel kalınlıkları güvenli biçimde incelenemedi.");
  const revokedFurniture = createRequest();
  revokedFurniture.furniture = revoked({});
  const furnitureGeneric = "Özel panel ölçüleri güvenli biçimde incelenemedi.";
  assertSafeThrow(() => validatePanelConstructionRequest(revokedFurniture), furnitureGeneric);
  assertSafeThrow(() => calculatePanelConstruction(revokedFurniture), furnitureGeneric);
  const revokedProfile = createRequest();
  revokedProfile.profile = revoked({});
  const profileGeneric = "Özel panel profili güvenli biçimde incelenemedi.";
  assertSafeThrow(() => validatePanelConstructionRequest(revokedProfile), profileGeneric);
  assertSafeThrow(() => calculatePanelConstruction(revokedProfile), profileGeneric);
  const edgeBandingGeneric = "Özel panel kenar bantlama ayarları güvenli biçimde incelenemedi.";
  assertSafeThrow(() => validatePanelConstructionRequest(createRequest({
    profile: { edgeBanding: revoked({}) }
  })), edgeBandingGeneric);
  assertSafeThrow(() => calculatePanelConstruction(createRequest({
    profile: { edgeBanding: revoked({}) }
  })), edgeBandingGeneric);

  assert.throws(
    () => validatePanelConstructionRequest({ ...createRequest(), schemaVersion: 2 }),
    /Desteklenmeyen özel panel konstrüksiyon şema sürümü\./
  );
  assert.throws(
    () => calculatePanelConstruction(createRequest({ furniture: { widthMm: 0 } })),
    /Özel panel genişliği sıfırdan büyük ve sonlu bir mm değeri olmalıdır\./
  );

  const request = createRequest();
  const before = JSON.stringify(request);
  const result = calculatePanelConstruction(request);
  assert.equal(JSON.stringify(request), before);
  assert.deepEqual(result.overallDimensionsMm, { width: 900, length: 250, thickness: 18 });
  assert.deepEqual(result.parts.map((part) => part.quantity), [2]);
  assert.deepEqual(result.parts.map((part) => part.thickness), [18]);
  assert.equal(result.parts[0].materialId, "mdf-18");
});

test("DOM-414: özel panel envelope/kayıt alanlarındaki accessor, sınıf örneği, sembol ve uzatılmış liste girdileri getter çalıştırmadan reddedilir; dense mm/adet korunur", () => {
  const secret = "DOM414_GIZLI_PROXY_MESAJI";
  let getterRuns = 0;
  const accessor = (value) => ({
    enumerable: true,
    get() { getterRuns += 1; return value; }
  });
  const throwsWith = (run, pattern) => {
    assert.throws(run, (error) => {
      assert.match(error.message, pattern);
      assert.equal(error.message.includes(secret), false);
      assert.equal(error.message.includes("revoked"), false);
      return true;
    });
  };

  // Envelope accessor field.
  const accessorEnvelope = createRequest();
  Object.defineProperty(accessorEnvelope, "schemaVersion", accessor(1));
  throwsWith(() => calculatePanelConstruction(accessorEnvelope), /own enumerable data property/);

  // Furniture accessor fields (mm geometry + quantity).
  for (const field of ["widthMm", "quantity", "materialId"]) {
    const request = createRequest();
    Object.defineProperty(request.furniture, field, accessor(request.furniture[field]));
    throwsWith(() => calculatePanelConstruction(request), /own enumerable data property/);
  }

  // Profile / edge-banding accessor fields.
  const accessorProfile = createRequest();
  Object.defineProperty(accessorProfile.profile, "grainDirection", accessor("length"));
  throwsWith(() => calculatePanelConstruction(accessorProfile), /own enumerable data property/);
  const accessorEdges = createRequest();
  Object.defineProperty(accessorEdges.profile.edgeBanding, "top", accessor(true));
  throwsWith(() => calculatePanelConstruction(accessorEdges), /own enumerable data property/);

  // Catalogue entry accessor field.
  const accessorEntry = { ...materials[0] };
  Object.defineProperty(accessorEntry, "thicknessesMm", accessor([18]));
  throwsWith(() => calculatePanelConstruction(createRequest({ materials: [accessorEntry] })),
    /own enumerable data property/);

  // Non-enumerable field.
  const hidden = createRequest();
  Object.defineProperty(hidden.furniture, "quantity", { enumerable: false, value: 2 });
  throwsWith(() => calculatePanelConstruction(hidden), /own enumerable data property/);

  // Class-instance / null-prototype-mismatch records.
  const classFurniture = createRequest();
  classFurniture.furniture = Object.assign(Object.create({}), classFurniture.furniture);
  throwsWith(() => calculatePanelConstruction(classFurniture), /düz JSON nesnesi/);
  const classProfile = createRequest();
  classProfile.profile = Object.assign(Object.create({}), classProfile.profile);
  throwsWith(() => calculatePanelConstruction(classProfile), /düz JSON nesnesi/);
  throwsWith(() => calculatePanelConstruction(createRequest({
    materials: [Object.assign(Object.create({}), materials[0])]
  })), /düz JSON nesnesi/);

  // Symbol-keyed record.
  const symbolKeyed = createRequest();
  symbolKeyed.furniture[Symbol("extra")] = true;
  throwsWith(() => calculatePanelConstruction(symbolKeyed), /yalnızca metin anahtarı/);

  // Extended / subclass materials and thicknesses lists.
  class MaterialArray extends Array {}
  const subclassMaterials = new MaterialArray(...materials);
  throwsWith(() => calculatePanelConstruction(createRequest({ materials: subclassMaterials })),
    /standart dizi/);
  const extendedMaterials = [...materials];
  extendedMaterials.extra = true;
  throwsWith(() => calculatePanelConstruction(createRequest({ materials: extendedMaterials })),
    /yoğun ve ek özelliksiz/);
  const extendedThicknesses = [18];
  extendedThicknesses.extra = true;
  throwsWith(() => calculatePanelConstruction(createRequest({
    materials: [{ ...materials[0], thicknessesMm: extendedThicknesses }]
  })), /yoğun ve ek özelliksiz/);

  // Oversize catalogue / thickness lists hit the shared 10,000 bound.
  const oversizeMaterials = Array.from({ length: 10_001 }, (_, i) => ({
    ...materials[0], id: "mdf-" + i
  }));
  throwsWith(() => calculatePanelConstruction(createRequest({ materials: oversizeMaterials })),
    /en fazla 10000 kayıt/);
  const oversizeThicknesses = Array.from({ length: 10_001 }, (_, i) => i + 1);
  throwsWith(() => calculatePanelConstruction(createRequest({
    materials: [{ ...materials[0], thicknessesMm: oversizeThicknesses }]
  })), /en fazla 10000 kayıt/);

  // Throwing Proxy nested in a valid envelope leaks only the generic diagnostic.
  const throwing = new Proxy({}, {
    get() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); }
  });
  const throwingFurniture = createRequest();
  throwingFurniture.furniture = throwing;
  throwsWith(() => calculatePanelConstruction(throwingFurniture), /güvenli biçimde incelenemedi/);

  assert.equal(getterRuns, 0);

  // Dense valid request: mm geometry, 0.1 mm normalization, quantity and
  // catalogue identity unchanged; source request not mutated.
  const request = createRequest({ furniture: { widthMm: 900.26, thicknessMm: 18.04 } });
  const before = JSON.stringify(request);
  const result = calculatePanelConstruction(request);
  assert.equal(JSON.stringify(request), before);
  assert.deepEqual(result.overallDimensionsMm, { width: 900.3, length: 250, thickness: 18 });
  assert.equal(result.parts[0].quantity, 2);
  assert.equal(result.parts[0].materialId, "mdf-18");
  assert.equal(result.parts[0].material, "MDF Lam 18");
  assert.deepEqual(result.parts[0].edgeBanding, edgeBanding);
});
