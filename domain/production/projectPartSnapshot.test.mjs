import assert from "node:assert/strict";
import test from "node:test";
import {
  PROJECT_PART_SNAPSHOT_MAX_BYTES,
  PROJECT_PART_SNAPSHOT_MAX_DEPTH,
  compareProjectPartSnapshots,
  createProjectPartSnapshot,
  validateProjectPartSnapshot
} from "./projectPartSnapshot.ts";

test("Part snapshot nesne anahtarı sırasından bağımsız kanonik JSON üretir", () => {
  const first = createProjectPartSnapshot([{
    id: "part-1", width: 500, edgeBanding: { top: true, left: false }
  }]);
  const reordered = createProjectPartSnapshot([{
    edgeBanding: { left: false, top: true }, width: 500, id: "part-1"
  }]);
  assert.deepEqual(compareProjectPartSnapshots(first, reordered), { changed: false, diagnostics: [] });
  assert.equal(first.parts[0].snapshot, '{"edgeBanding":{"left":false,"top":true},"id":"part-1","width":500}');
});

test("tam proje snapshot karşılaştırması ekleme, silme, sıra ve seçilmemiş Part değişimini yakalar", () => {
  const original = createProjectPartSnapshot([
    { id: "selected", width: 500 }, { id: "excluded", width: 300 }
  ]);
  const added = compareProjectPartSnapshots(original, createProjectPartSnapshot([
    { id: "selected", width: 500 }, { id: "excluded", width: 300 }, { id: "new-part", width: 200 }
  ]));
  assert.equal(added.changed, true);
  assert.match(added.diagnostics.join(" "), /yeni Part eklendi/);
  const removed = compareProjectPartSnapshots(original, createProjectPartSnapshot([
    { id: "selected", width: 500 }
  ]));
  assert.match(removed.diagnostics.join(" "), /Part silindi/);
  const reordered = compareProjectPartSnapshots(original, createProjectPartSnapshot([
    { id: "excluded", width: 300 }, { id: "selected", width: 500 }
  ]));
  assert.match(reordered.diagnostics.join(" "), /sırası değişmiş/);
  const changedExcluded = compareProjectPartSnapshots(original, createProjectPartSnapshot([
    { id: "selected", width: 500 }, { id: "excluded", width: 301 }
  ]));
  assert.match(changedExcluded.diagnostics.join(" "), /excluded üretim Part snapshot'ı değişmiş/);
});



test("Part snapshot content diagnostics follow current production order after saved order changes", () => {
  const saved = createProjectPartSnapshot([
    { id: "selected", width: 500 },
    { id: "first-excluded", width: 300 },
    { id: "second-excluded", width: 200 }
  ]);
  const current = createProjectPartSnapshot([
    { id: "selected", width: 500 },
    { id: "first-excluded", width: 301 },
    { id: "second-excluded", width: 201 }
  ]);
  const reorderedSaved = {
    ...saved,
    parts: [...saved.parts].reverse()
  };

  const comparison = compareProjectPartSnapshots(reorderedSaved, current);
  assert.deepEqual(comparison.diagnostics, [
    "Proje Part sırası değişmiş.",
    "first-excluded üretim Part snapshot'ı değişmiş.",
    "second-excluded üretim Part snapshot'ı değişmiş."
  ]);
});

test("bozuk, yinelenen veya kanonik olmayan Part snapshot kayıtları reddedilir", () => {
  assert.throws(() => createProjectPartSnapshot([{ id: "same" }, { id: "same" }]), /yinelenen kimlik/);
  assert.throws(() => validateProjectPartSnapshot({
    schemaVersion: 1, parts: [{ id: "part-1", snapshot: '{"width":500,"id":"part-1"}' }]
  }), /kanonik JSON/);
  assert.throws(() => validateProjectPartSnapshot({
    schemaVersion: 1, parts: [{ id: "part-1", snapshot: '{"id":"other"}' }]
  }), /kimlikle eşleşmiyor/);
});


test("DOM-209 Part snapshot UTF-8 envelope limit accepts the exact boundary and rejects one byte over", () => {
  const baseline = createProjectPartSnapshot([{ id: "part-size", payload: "" }]);
  const baselineBytes = new TextEncoder().encode(JSON.stringify(baseline)).byteLength;
  const exactPayloadLength = PROJECT_PART_SNAPSHOT_MAX_BYTES - baselineBytes;
  const exact = createProjectPartSnapshot([{ id: "part-size", payload: "x".repeat(exactPayloadLength) }]);

  assert.equal(new TextEncoder().encode(JSON.stringify(exact)).byteLength, PROJECT_PART_SNAPSHOT_MAX_BYTES);
  assert.deepEqual(validateProjectPartSnapshot(exact), exact);
  assert.throws(() => createProjectPartSnapshot([{ id: "part-size", payload: "x".repeat(exactPayloadLength + 1) }]), /8 MiB UTF-8/);

  const oversizedPartJson = JSON.stringify({ id: "part-size", payload: "x".repeat(exactPayloadLength + 1) });
  assert.throws(() => validateProjectPartSnapshot({
    schemaVersion: 1,
    parts: [{ id: "part-size", snapshot: oversizedPartJson }]
  }), /8 MiB UTF-8/);
});

test("DOM-209 Part snapshot accepts 64 nested containers and rejects the 65th", () => {
  function nestedObject(levels) {
    let value = "leaf";
    for (let index = 0; index < levels; index += 1) value = { next: value };
    return value;
  }
  const exact = createProjectPartSnapshot([{
    id: "part-depth",
    nested: nestedObject(PROJECT_PART_SNAPSHOT_MAX_DEPTH - 1)
  }]);
  assert.deepEqual(validateProjectPartSnapshot(exact), exact);
  assert.throws(() => createProjectPartSnapshot([{
    id: "part-depth",
    nested: nestedObject(PROJECT_PART_SNAPSHOT_MAX_DEPTH)
  }]), /64 iç içe/);

  const tooDeepJson = JSON.stringify({
    id: "part-depth",
    nested: nestedObject(PROJECT_PART_SNAPSHOT_MAX_DEPTH)
  });
  assert.throws(() => validateProjectPartSnapshot({
    schemaVersion: 1,
    parts: [{ id: "part-depth", snapshot: tooDeepJson }]
  }), /64 iç içe/);
});


test("DOM-229 Part snapshot accessors and sparse arrays fail closed without executing getters", () => {
  let getterCalls = 0;

  const idAccessorPart = {};
  Object.defineProperty(idAccessorPart, "id", {
    enumerable: true,
    get() {
      getterCalls += 1;
      return "part-id-accessor";
    }
  });
  assert.throws(() => createProjectPartSnapshot([idAccessorPart]), /own data property/);
  assert.equal(getterCalls, 0);

  const nested = {};
  Object.defineProperty(nested, "width", {
    enumerable: true,
    get() {
      getterCalls += 1;
      return 500;
    }
  });
  assert.throws(() => createProjectPartSnapshot([{ id: "part-nested-accessor", geometry: nested }]), /own data property/);
  assert.equal(getterCalls, 0);

  const inheritedPrototype = Object.create({
    get id() {
      getterCalls += 1;
      return "inherited-id";
    }
  });
  Object.defineProperty(inheritedPrototype, "width", { value: 500, enumerable: true });
  assert.throws(() => createProjectPartSnapshot([inheritedPrototype]), /own data property/);
  assert.equal(getterCalls, 0);

  const accessorRows = [];
  Object.defineProperty(accessorRows, "0", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return { id: "part-array-accessor" };
    }
  });
  assert.throws(() => createProjectPartSnapshot(accessorRows), /own data property/);
  assert.equal(getterCalls, 0);

  assert.throws(() => createProjectPartSnapshot(new Array(1)), /own data property/);
  assert.equal(getterCalls, 0);
});


test("DOM-230 Proxy reflection traps reject Part snapshot creation without executing getters", () => {
  let getterCalls = 0;
  const makePart = () => {
    const value = { id: "part-proxy", width: 500 };
    Object.defineProperty(value, "depth", {
      enumerable: true,
      get() {
        getterCalls += 1;
        return 18;
      }
    });
    return value;
  };
  const cases = [
    {
      name: "ownKeys",
      value: new Proxy(makePart(), { ownKeys() { throw new Error("DOM-230 ownKeys trap"); } }),
      message: /DOM-230 ownKeys trap/
    },
    {
      name: "getOwnPropertyDescriptor",
      value: new Proxy(makePart(), {
        getOwnPropertyDescriptor(target, key) {
          if (key === "id") throw new Error("DOM-230 getOwnPropertyDescriptor trap");
          return Reflect.getOwnPropertyDescriptor(target, key);
        }
      }),
      message: /DOM-230 getOwnPropertyDescriptor trap/
    },
    {
      name: "getPrototypeOf",
      value: new Proxy(makePart(), { getPrototypeOf() { throw new Error("DOM-230 getPrototypeOf trap"); } }),
      message: /DOM-230 getPrototypeOf trap/
    }
  ];
  for (const scenario of cases) {
    assert.throws(() => createProjectPartSnapshot([scenario.value]), scenario.message, scenario.name);
    assert.equal(getterCalls, 0, scenario.name + " trap must not evaluate unrelated getters");
  }
});

test("DOM-245 canonical Part snapshot preserves full production geometry and material fields", () => {
  const part = {
    id: "vanity-top",
    furnitureId: "vanity-1",
    family: "bathroom-vanity",
    name: "Üst panel",
    width: 1200,
    length: 600,
    thickness: 18,
    quantity: 2,
    material: "MDF Lam 18",
    materialId: "mdf-18",
    grainDirection: "length",
    edgeBanding: { top: true, bottom: false, left: true, right: false },
    edgeBandingByEdge: {
      top: { edgeBandingId: "abs-top", unit: "mm" },
      left: { edgeBandingId: "abs-left", unit: "m" }
    },
    panelGeometry: {
      schemaVersion: 1,
      widthMm: 1200,
      lengthMm: 600,
      thicknessMm: 18,
      outerEdgeBanding: { top: true, bottom: false, left: true, right: false },
      cutouts: [{
        id: "sink-opening",
        xMm: 350,
        yMm: 125,
        widthMm: 500,
        lengthMm: 350,
        edgeBanding: { top: true, bottom: false, left: true, right: false }
      }],
      outerFaceAreaMm2: 720000,
      cutoutAreaMm2: 175000,
      netFaceAreaMm2: 545000,
      netVolumeMm3: 9810000,
      outerPerimeterMm: 3600,
      cutoutPerimeterMm: 1700,
      edgeBanding: {
        outerLengthMm: 1800,
        cutoutLengthMm: 850,
        totalLengthMm: 2650,
        outerEdgeCount: 2,
        cutoutEdgeCount: 2,
        totalEdgeCount: 4
      }
    }
  };

  const created = createProjectPartSnapshot([part]);
  const persisted = JSON.parse(JSON.stringify(created));
  const restored = validateProjectPartSnapshot(persisted);

  assert.deepEqual(restored, created);
  assert.deepEqual(JSON.parse(restored.parts[0].snapshot), part);

  const changedParts = [
    { ...part, panelGeometry: { ...part.panelGeometry, cutouts: [{ ...part.panelGeometry.cutouts[0], xMm: 350.1 }] } },
    { ...part, edgeBandingByEdge: { ...part.edgeBandingByEdge, top: { edgeBandingId: "abs-new", unit: "mm" } } },
    { ...part, grainDirection: "width" },
    { ...part, materialId: "mdf-8" },
    { ...part, width: 1200.1 },
    { ...part, length: 600.1 },
    { ...part, thickness: 18.1 },
    { ...part, quantity: 3 }
  ];

  for (const changedPart of changedParts) {
    assert.equal(
      compareProjectPartSnapshots(created, createProjectPartSnapshot([changedPart])).changed,
      true
    );
  }
});

test("DOM-345 validateProjectPartSnapshot rejects sparse/accessor envelope, parts and entry fields without executing getters", () => {
  let getterCalls = 0;
  const counting = (value) => () => {
    getterCalls += 1;
    return value;
  };

  const entry = { id: "part-1", snapshot: '{"id":"part-1"}' };
  const accessorEntry = {};
  Object.defineProperty(accessorEntry, "id", { enumerable: true, get: counting("part-1") });
  Object.defineProperty(accessorEntry, "snapshot", { enumerable: true, get: counting('{"id":"part-1"}') });
  assert.throws(
    () => validateProjectPartSnapshot({ schemaVersion: 1, parts: [accessorEntry] }),
    /own data property/
  );
  assert.equal(getterCalls, 0);

  const accessorParts = [];
  Object.defineProperty(accessorParts, "0", {
    enumerable: true,
    configurable: true,
    get: counting(entry)
  });
  assert.throws(
    () => validateProjectPartSnapshot({ schemaVersion: 1, parts: accessorParts }),
    /own data property/
  );
  assert.equal(getterCalls, 0);

  assert.throws(
    () => validateProjectPartSnapshot({ schemaVersion: 1, parts: new Array(1) }),
    /own data property/
  );

  const accessorEnvelope = {};
  Object.defineProperty(accessorEnvelope, "schemaVersion", { enumerable: true, get: counting(1) });
  Object.defineProperty(accessorEnvelope, "parts", { enumerable: true, get: counting([entry]) });
  assert.throws(() => validateProjectPartSnapshot(accessorEnvelope), /own data property/);
  assert.equal(getterCalls, 0);

  assert.throws(
    () => compareProjectPartSnapshots({ schemaVersion: 1, parts: [accessorEntry] }, { schemaVersion: 1, parts: [entry] }),
    /own data property/
  );
  assert.equal(getterCalls, 0);

  assert.deepEqual(validateProjectPartSnapshot({ schemaVersion: 1, parts: [entry] }), {
    schemaVersion: 1,
    parts: [entry]
  });
});
