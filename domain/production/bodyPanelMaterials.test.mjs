import assert from "node:assert/strict";
import test from "node:test";
import {
  getBodyPanelGroupFromPartId,
  resolveBodyPanelMaterialAssignments,
  resolveCabinetBodyPanelParts,
  validateBodyPanelMaterialOverrides
} from "./bodyPanelMaterials.ts";

const materials = [
  { id: "mdf-18", name: "MDF Lam 18", category: "panel", thicknessesMm: [18], unit: "mm" },
  { id: "mdf-8", name: "MDF Lam 8", category: "panel", thicknessesMm: [8], unit: "mm" },
  { id: "ply-25", name: "Kontrplak 25", category: "panel", thicknessesMm: [25], unit: "mm" },
  { id: "ply-18", name: "Kontrplak 18", category: "panel", thicknessesMm: [18], unit: "mm" }
];

const part = (id, group, thicknessMm, materialId = "mdf-18") => ({
  id,
  group,
  thicknessMm,
  material: "Eski malzeme adı",
  ...(materialId === null ? {} : { materialId }),
  quantity: 2
});

test("legacy override alanı olmaması geçerlidir; açık grup kimlikleri korunur", () => {
  assert.deepEqual(validateBodyPanelMaterialOverrides(undefined), {});
  assert.deepEqual(
    validateBodyPanelMaterialOverrides({ leftSide: "ply-25", shelf: "mdf-8" }),
    { leftSide: "ply-25", shelf: "mdf-8" }
  );
});

test("bilinmeyen grup ve hatalı katalog kimliği reddedilir", () => {
  assert.throws(
    () => validateBodyPanelMaterialOverrides({ carcass: "mdf-18" }),
    /Desteklenmeyen gövde panel grubu/
  );
  assert.throws(
    () => validateBodyPanelMaterialOverrides({ top: " Mdf-18" }),
    /malzeme kimliği geçersiz/
  );
});

test("her gövde panel grubu kendi override malzemesini alır ve diğerleri varsayılanı korur", () => {
  const parts = [
    part("cab-1-left-side", "leftSide", 25),
    part("cab-1-right-side", "rightSide", 18),
    part("cab-1-top", "top", 8),
    part("cab-1-bottom", "bottom", 18),
    part("cab-1-shelf", "shelf", 8),
    part("cab-1-back", "back", 8),
    part("cab-1-door", "door", 18)
  ];

  const resolved = resolveBodyPanelMaterialAssignments(
    parts,
    { leftSide: "ply-25", top: "mdf-8", shelf: "mdf-8", back: "mdf-8" },
    materials
  );

  assert.deepEqual(
    resolved.map(({ materialId, material }) => [materialId, material]),
    [
      ["ply-25", "Kontrplak 25"],
      ["mdf-18", "MDF Lam 18"],
      ["mdf-8", "MDF Lam 8"],
      ["mdf-18", "MDF Lam 18"],
      ["mdf-8", "MDF Lam 8"],
      ["mdf-8", "MDF Lam 8"],
      ["mdf-18", "MDF Lam 18"]
    ]
  );
  assert.equal(resolved[0].quantity, 2);
});

test("legacy serbest metin malzeme, katalog kimliği olmadan değiştirilmez", () => {
  const legacyPart = part("cab-legacy-top", "top", 18, null);
  const [resolved] = resolveBodyPanelMaterialAssignments([legacyPart], {}, materials);

  assert.deepEqual(resolved, legacyPart);
  assert.equal("materialId" in resolved, false);
});

test("bulunmayan override katalog kimliği üretim hesabına alınmaz", () => {
  assert.throws(
    () => resolveBodyPanelMaterialAssignments(
      [part("cab-top", "top", 18)],
      { top: "missing-panel" },
      materials
    ),
    /malzeme kimliği katalogda bulunamadı/
  );
});

test("override malzemesinde tanımlı olmayan parça kalınlığı reddedilir", () => {
  assert.throws(
    () => resolveBodyPanelMaterialAssignments(
      [part("cab-shelf", "shelf", 18)],
      { shelf: "mdf-8" },
      materials
    ),
    /18 mm kalınlık katalogda tanımlı değil/
  );
});

test("yinelenen malzeme kimliği ve geçersiz kalınlık kataloğu reddedilir", () => {
  assert.throws(
    () => resolveBodyPanelMaterialAssignments(
      [part("cab-top", "top", 18)],
      {},
      [...materials, materials[0]]
    ),
    /Yinelenen panel malzeme kimliği/
  );
  assert.throws(
    () => resolveBodyPanelMaterialAssignments(
      [part("cab-top", "top", 18)],
      {},
      [{ ...materials[0], thicknessesMm: [18, 18] }]
    ),
    /yinelenen panel kalınlığı/
  );
});

test("parça kimlikleri benzersiz olmalı ve hatalı grup reddedilmelidir", () => {
  assert.throws(
    () => resolveBodyPanelMaterialAssignments(
      [part("cab-top", "top", 18), part("cab-top", "top", 18)],
      {},
      materials
    ),
    /Yinelenen gövde panel parça kimliği/
  );
  assert.throws(
    () => resolveBodyPanelMaterialAssignments(
      [{ ...part("cab-unknown", "top", 18), group: "carcass" }],
      {},
      materials
    ),
    /gövde panel grubu geçersiz/
  );
});

test("mevcut parça anahtarları yalnızca bilinen gövde gruplarına eşlenir", () => {
  assert.equal(getBodyPanelGroupFromPartId("cab-1", "cab-1-left-side"), "leftSide");
  assert.equal(getBodyPanelGroupFromPartId("cab-1", "cab-1-right-side"), "rightSide");
  assert.equal(getBodyPanelGroupFromPartId("cab-1", "cab-1-shelf"), "shelf");
  assert.equal(getBodyPanelGroupFromPartId("cab-1", "cab-1-drawer-front"), null);
  assert.equal(getBodyPanelGroupFromPartId("cab-1", "other-top"), null);
});


test("parça listesinde ilgili grup olmasa da her override katalog referansı doğrulanır", () => {
  assert.throws(
    () => resolveBodyPanelMaterialAssignments([], { back: "missing-panel" }, materials),
    /back panel grubu için missing-panel malzeme kimliği katalogda bulunamadı/
  );
  assert.deepEqual(
    resolveBodyPanelMaterialAssignments([], { back: "mdf-8" }, materials),
    []
  );
});

test("gerçek Part satırları yalnızca hedef mobilyanın bilinen gövde panellerine uygulanır", () => {
  const productionParts = [
    {
      id: "cab-1-left-side",
      furnitureId: "cab-1",
      name: "Sol Yan Panel",
      width: 560,
      length: 720,
      thickness: 18,
      quantity: 1,
      material: "MDF Lam 18",
      materialId: "mdf-18"
    },
    {
      id: "cab-1-drawer-front",
      furnitureId: "cab-1",
      name: "Çekmece Önü",
      width: 500,
      length: 180,
      thickness: 18,
      quantity: 1,
      material: "MDF Lam 18",
      materialId: "mdf-18"
    },
    {
      id: "cab-2-left-side",
      furnitureId: "cab-2",
      name: "Diğer Dolap Sol Yan",
      width: 560,
      length: 720,
      thickness: 18,
      quantity: 1,
      material: "MDF Lam 18",
      materialId: "mdf-18"
    }
  ];

  const resolved = resolveCabinetBodyPanelParts(
    "cab-1",
    productionParts,
    { leftSide: "ply-18" },
    materials
  );

  assert.equal(resolved[0].materialId, "ply-18");
  assert.equal(resolved[0].material, "Kontrplak 18");
  assert.equal(resolved[0].thickness, 18);
  assert.equal("group" in resolved[0], false);
  assert.equal("thicknessMm" in resolved[0], false);
  assert.deepEqual(resolved[1], productionParts[1]);
  assert.deepEqual(resolved[2], productionParts[2]);
});

test("Part adapter boş veya boşluklu mobilya kimliğini reddeder", () => {
  assert.throws(
    () => resolveCabinetBodyPanelParts(" ", [], {}, materials),
    /geçerli mobilya kimliği/
  );
  assert.throws(
    () => resolveCabinetBodyPanelParts("cab-1", [{ id: "cab-1-top" }], {}, materials),
    /mobilya\/parça kimliği eksik/
  );
});


test("panel malzeme kataloğu accessor alanlarını getter çalıştırmadan reddeder", () => {
  const entry = { ...materials[0] };
  let getterCalls = 0;
  Object.defineProperty(entry, "id", {
    enumerable: true,
    get() {
      getterCalls += 1;
      return "mdf-18";
    }
  });

  assert.throws(
    () => resolveBodyPanelMaterialAssignments([part("cab-top", "top", 18)], {}, [entry]),
    /own enumerable data property/
  );
  assert.equal(getterCalls, 0);
});

test("panel malzeme kataloğu sparse ve accessor kayıt dizilerini reddeder", () => {
  const sparse = new Array(1);
  assert.throws(
    () => resolveBodyPanelMaterialAssignments([part("cab-top", "top", 18)], {}, sparse)
  );

  let getterCalls = 0;
  const accessorRows = [materials[0]];
  Object.defineProperty(accessorRows, "0", {
    enumerable: true,
    get() {
      getterCalls += 1;
      return materials[0];
    }
  });
  assert.throws(
    () => resolveBodyPanelMaterialAssignments([part("cab-top", "top", 18)], {}, accessorRows)
  );
  assert.equal(getterCalls, 0);
});

test("panel malzeme kalınlık dizileri sparse ve accessor slotları reddeder", () => {
  const sparseThicknesses = new Array(1);
  assert.throws(
    () => resolveBodyPanelMaterialAssignments(
      [part("cab-top", "top", 18)],
      {},
      [{ ...materials[0], thicknessesMm: sparseThicknesses }]
    )
  );

  let getterCalls = 0;
  const accessorThicknesses = [18];
  Object.defineProperty(accessorThicknesses, "0", {
    enumerable: true,
    get() {
      getterCalls += 1;
      return 18;
    }
  });
  assert.throws(
    () => resolveBodyPanelMaterialAssignments(
      [part("cab-top", "top", 18)],
      {},
      [{ ...materials[0], thicknessesMm: accessorThicknesses }]
    ),
    /own enumerable data property/
  );
  assert.equal(getterCalls, 0);
});

test("panel malzeme kataloğu proxy reflection trap hatalarını güvenli biçimde bloklar", () => {
  const proxy = new Proxy([...materials], {
    ownKeys() {
      throw new Error("catalogue reflection trap");
    }
  });

  assert.throws(
    () => resolveBodyPanelMaterialAssignments([part("cab-top", "top", 18)], {}, proxy),
    /güvenli biçimde incelenemedi/
  );
});

test("gövde panel override accessor ve proxy alanlarını çalıştırmadan reddeder", () => {
  let getterCalls = 0;
  const accessorOverrides = {};
  Object.defineProperty(accessorOverrides, "top", {
    enumerable: true,
    get() {
      getterCalls += 1;
      return "mdf-8";
    }
  });

  assert.throws(
    () => validateBodyPanelMaterialOverrides(accessorOverrides),
    /own enumerable data property/
  );
  assert.equal(getterCalls, 0);

  const proxyOverrides = new Proxy({ top: "mdf-8" }, {
    ownKeys() {
      throw new Error("override reflection trap");
    }
  });
  assert.throws(
    () => validateBodyPanelMaterialOverrides(proxyOverrides),
    /güvenli biçimde incelenemedi/
  );
});

test("null-prototype panel malzeme katalog ve override kayıtları desteklenir", () => {
  const entry = Object.assign(Object.create(null), materials[0]);
  const overrides = Object.assign(Object.create(null), { top: "mdf-8" });
  const resolved = resolveBodyPanelMaterialAssignments(
    [part("cab-top", "top", 8)],
    overrides,
    [entry, materials[1]]
  );

  assert.equal(resolved[0].materialId, "mdf-8");
  assert.equal(resolved[0].material, "MDF Lam 8");
});


test("panel malzeme kataloğu isteğe bağlı dekor metnini kabul eder ve yanlış türü reddeder", () => {
  assert.doesNotThrow(() => resolveBodyPanelMaterialAssignments(
    [part("cab-top", "top", 18)],
    {},
    [{ ...materials[0], decor: "Mat Beyaz" }]
  ));

  assert.throws(() => resolveBodyPanelMaterialAssignments(
    [part("cab-top", "top", 18)],
    {},
    [{ ...materials[0], decor: { label: "Mat Beyaz" } }]
  ), /dekor etiketi metin olmalıdır/);
});

test("DOM-409: opaque Proxy reflections in body-panel resolve entries map to safe diagnostics without leaking raw messages", () => {
  const secret = "SECRET_TRAP_MESSAGE_409";
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwingGetPart = () => new Proxy({}, {
    get() { throw new Error(secret); },
    getPrototypeOf() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); }
  });
  const assertSafeThrow = (run, expected) => {
    assert.throws(run, (error) => {
      assert.equal(error.message, expected);
      assert.equal(error.message.includes(secret), false);
      assert.equal(error.message.includes("IsArray"), false);
      assert.equal(error.message.includes("revoked"), false);
      return true;
    });
  };

  const resolveGeneric = "Gövde panel malzeme çözümlemesi güvenli biçimde incelenemedi.";
  const cabinetGeneric = "Gövde panel parça çözümlemesi güvenli biçimde incelenemedi.";

  assertSafeThrow(() => resolveBodyPanelMaterialAssignments(revoked([]), {}, materials), resolveGeneric);
  assertSafeThrow(() => resolveBodyPanelMaterialAssignments([revoked({})], {}, materials), resolveGeneric);
  assertSafeThrow(() => resolveBodyPanelMaterialAssignments([throwingGetPart()], {}, materials), resolveGeneric);

  assertSafeThrow(() => resolveCabinetBodyPanelParts("cab-1", revoked([]), {}, materials), cabinetGeneric);
  assertSafeThrow(() => resolveCabinetBodyPanelParts("cab-1", [revoked({})], {}, materials), cabinetGeneric);
  assertSafeThrow(() => resolveCabinetBodyPanelParts("cab-1", [throwingGetPart()], {}, materials), cabinetGeneric);

  // Specific registered diagnostics are preserved.
  assert.throws(
    () => resolveBodyPanelMaterialAssignments("invalid", {}, materials),
    /Gövde panel parçaları bir liste olmalıdır\./
  );
  assert.throws(
    () => resolveBodyPanelMaterialAssignments([part("cab-top", "top", 18)], { top: "missing-panel" }, materials),
    /malzeme kimliği katalogda bulunamadı/
  );
  assert.throws(
    () => resolveCabinetBodyPanelParts(revoked({}), [], {}, materials),
    /geçerli mobilya kimliği gereklidir/
  );

  // Dense valid inputs still resolve mm thicknesses and quantities, source unmutated.
  const parts = [part("cab-1-top", "top", 18), part("cab-1-shelf", "shelf", 8)];
  const beforeParts = JSON.stringify(parts);
  const resolved = resolveBodyPanelMaterialAssignments(parts, { shelf: "mdf-8" }, materials);
  assert.equal(JSON.stringify(parts), beforeParts);
  assert.deepEqual(
    resolved.map(({ materialId, material, thicknessMm, quantity }) => [materialId, material, thicknessMm, quantity]),
    [
      ["mdf-18", "MDF Lam 18", 18, 2],
      ["mdf-8", "MDF Lam 8", 8, 2]
    ]
  );

  const cabinetParts = [
    { id: "cab-1-top", furnitureId: "cab-1", thickness: 18, material: "Eski malzeme adı", materialId: "mdf-18", quantity: 2 },
    { id: "other-1-top", furnitureId: "other-1", thickness: 18, material: "Eski malzeme adı", materialId: "mdf-18", quantity: 1 }
  ];
  const beforeCabinetParts = JSON.stringify(cabinetParts);
  const resolvedCabinetParts = resolveCabinetBodyPanelParts("cab-1", cabinetParts, { top: "ply-18" }, materials);
  assert.equal(JSON.stringify(cabinetParts), beforeCabinetParts);
  assert.deepEqual(
    resolvedCabinetParts.map(({ material, materialId, thickness, quantity }) => [material, materialId, thickness, quantity]),
    [
      ["Kontrplak 18", "ply-18", 18, 2],
      ["Eski malzeme adı", "mdf-18", 18, 1]
    ]
  );
});

test("DOM-421: accessor/sparse/extended/class/symbol body-panel part entries are rejected without executing getters", () => {
  let getterCalls = 0;
  const accessor = (value) => ({
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return value;
    }
  });

  const assignmentPart = {};
  Object.defineProperties(assignmentPart, {
    id: accessor("cab-1-top"),
    group: accessor("top"),
    thicknessMm: accessor(18),
    material: accessor("MDF Lam 18"),
    materialId: accessor("mdf-18")
  });
  assert.throws(
    () => resolveBodyPanelMaterialAssignments([assignmentPart], { top: "mdf-18" }, materials),
    /Gövde panel parçaları satırları own enumerable data property içermelidir\./
  );
  assert.equal(getterCalls, 0);

  const cabinetPart = {};
  Object.defineProperties(cabinetPart, {
    id: accessor("cab-1-top"),
    furnitureId: accessor("cab-1"),
    thickness: accessor(18),
    material: accessor("MDF Lam 18")
  });
  assert.throws(
    () => resolveCabinetBodyPanelParts("cab-1", [cabinetPart], { top: "mdf-18" }, materials),
    /Gövde panel parçaları satırları own enumerable data property içermelidir\./
  );
  assert.equal(getterCalls, 0);

  // Non-enumerable identity field is rejected the same way.
  const hiddenId = part("cab-1-top", "top", 18);
  Object.defineProperty(hiddenId, "id", { enumerable: false, configurable: true, value: "cab-1-top" });
  assert.throws(
    () => resolveBodyPanelMaterialAssignments([hiddenId], {}, materials),
    /own enumerable data property/
  );

  // Sparse and extended lists never reach per-part resolution.
  const sparse = [];
  sparse[1] = part("cab-1-top", "top", 18);
  assert.throws(
    () => resolveBodyPanelMaterialAssignments(sparse, { top: "mdf-18" }, materials),
    /dizileri yoğun ve ek özelliksiz olmalıdır\./
  );
  assert.throws(
    () => resolveCabinetBodyPanelParts("cab-1", sparse, {}, materials),
    /dizileri yoğun ve ek özelliksiz olmalıdır\./
  );
  const extended = [part("cab-1-top", "top", 18)];
  extended.extra = true;
  assert.throws(
    () => resolveBodyPanelMaterialAssignments(extended, {}, materials),
    /dizileri yoğun ve ek özelliksiz olmalıdır\./
  );

  // Oversize lists are rejected from the length descriptor before element reads.
  assert.throws(
    () => resolveBodyPanelMaterialAssignments(new Array(10_001), {}, materials),
    /liste olmalı ve 10000 satırı aşmamalıdır\./
  );

  // Class-instance entries and symbol keys are not plain JSON records.
  class AssignmentPart {
    constructor() {
      Object.assign(this, part("cab-1-top", "top", 18));
    }
  }
  assert.throws(
    () => resolveBodyPanelMaterialAssignments([new AssignmentPart()], {}, materials),
    /satırları düz JSON nesnesi olmalıdır\./
  );
  const symbolKeyed = { ...part("cab-1-top", "top", 18), [Symbol("extra")]: 1 };
  assert.throws(
    () => resolveBodyPanelMaterialAssignments([symbolKeyed], {}, materials),
    /satırları sembol anahtarı içeremez\./
  );

  // Null-prototype part entries and dense valid rows keep mm/quantity/extra fields.
  const nullProtoPart = Object.assign(Object.create(null), part("cab-1-top", "top", 18));
  const resolved = resolveBodyPanelMaterialAssignments([nullProtoPart], { top: "ply-18" }, materials);
  assert.equal(resolved[0].materialId, "ply-18");
  assert.equal(resolved[0].material, "Kontrplak 18");
  assert.equal(resolved[0].thicknessMm, 18);
  assert.equal(resolved[0].quantity, 2);

  const cabinetParts = [
    { id: "cab-1-top", furnitureId: "cab-1", thickness: 18, material: "Eski malzeme adı", materialId: "mdf-18", quantity: 2, width: 560 },
    { id: "cab-2-top", furnitureId: "cab-2", thickness: 18, material: "MDF Lam 18", materialId: "mdf-18", quantity: 1 }
  ];
  const beforeCabinetParts = JSON.stringify(cabinetParts);
  const resolvedCabinetParts = resolveCabinetBodyPanelParts("cab-1", cabinetParts, { top: "ply-18" }, materials);
  assert.equal(JSON.stringify(cabinetParts), beforeCabinetParts);
  assert.deepEqual(
    resolvedCabinetParts.map(({ material, materialId, thickness, quantity }) => [material, materialId, thickness, quantity]),
    [
      ["Kontrplak 18", "ply-18", 18, 2],
      ["MDF Lam 18", "mdf-18", 18, 1]
    ]
  );
  assert.equal(resolvedCabinetParts[0].width, 560);
});

test("DOM-424: inherited Object.prototype suffixes are unknown parts, not body-panel groups", () => {
  // The suffix lookup must be own-key/Map based: a plain-record index let
  // "__proto__"/"constructor"/"toString" leak inherited Object.prototype
  // members as a forged non-null group, so an unknown trailing part threw
  // "invalid body panel group" instead of passing through unchanged.
  for (const suffix of [
    "__proto__",
    "constructor",
    "prototype",
    "toString",
    "toLocaleString",
    "hasOwnProperty",
    "isPrototypeOf",
    "propertyIsEnumerable",
    "valueOf"
  ]) {
    assert.equal(getBodyPanelGroupFromPartId("cab-1", `cab-1-${suffix}`), null, suffix);
  }
  assert.equal(getBodyPanelGroupFromPartId("cab-1", "cab-1-left-side"), "leftSide");
  assert.equal(getBodyPanelGroupFromPartId("cab-1", "cab-1-door"), "door");

  const cabinetParts = [
    { id: "cab-1-top", furnitureId: "cab-1", thickness: 18, material: "Eski malzeme adı", materialId: "mdf-18", quantity: 2, width: 560 },
    { id: "cab-1-toString", furnitureId: "cab-1", thickness: 18, material: "Serbest metin", quantity: 1 },
    { id: "cab-1-constructor", furnitureId: "cab-1", thickness: 18, material: "Serbest metin", quantity: 3 },
    { id: "cab-1-__proto__", furnitureId: "cab-1", thickness: 18, material: "Serbest metin", quantity: 1 }
  ];
  const before = JSON.stringify(cabinetParts);
  const resolved = resolveCabinetBodyPanelParts("cab-1", cabinetParts, { top: "ply-18" }, materials);
  assert.equal(JSON.stringify(cabinetParts), before);
  assert.deepEqual(
    resolved.map(({ material, materialId, thickness, quantity }) => [material, materialId, thickness, quantity]),
    [
      ["Kontrplak 18", "ply-18", 18, 2],
      ["Serbest metin", undefined, 18, 1],
      ["Serbest metin", undefined, 18, 3],
      ["Serbest metin", undefined, 18, 1]
    ]
  );
});
