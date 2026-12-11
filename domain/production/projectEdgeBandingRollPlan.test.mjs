import assert from "node:assert/strict";
import test from "node:test";
import { calculateProjectEdgeBandingRollPlan } from "./projectEdgeBandingRollPlan.ts";

const groups = () => [
  { edgeBandingId: "pvc-18", unit: "m", edge: "left", partLineCount: 2, totalQuantity: 0.9, totalLengthMm: 900, edgeCount: 2, partIds: ["part-a", "part-b"], furnitureIds: ["cab-a"] },
  { edgeBandingId: "pvc-18", unit: "mm", edge: "top", partLineCount: 1, totalQuantity: 1200, totalLengthMm: 1200, edgeCount: 2, partIds: ["part-c"], furnitureIds: ["cab-b"] }
];

test("aggregates mm/m directional consumption by catalog ID and applies explicit roll/waste inputs", () => {
  const result = calculateProjectEdgeBandingRollPlan(groups(), [
    { edgeBandingId: "pvc-18", rollLengthMm: 1000, wasteAllowanceMm: 100, sourceReference: "Atölye rulo ölçüsü" }
  ]);
  assert.deepEqual(result, {
    status: "ready",
    plans: [{
      edgeBandingId: "pvc-18", consumedLengthMm: 2100, wasteAllowanceMm: 100,
      requiredLengthMm: 2200, rollLengthMm: 1000, rollCount: 3,
      purchasedLengthMm: 3000, leftoverLengthMm: 800,
      partIds: ["part-a", "part-b", "part-c"], furnitureIds: ["cab-a", "cab-b"],
      sourceReference: "Atölye rulo ölçüsü"
    }],
    missingRollSpecs: [], diagnostics: []
  });
});

test("exact roll fit without allowance produces no leftover", () => {
  const input = [{ edgeBandingId: "pvc-18", unit: "mm", edge: "top", partLineCount: 1, totalQuantity: 2000, totalLengthMm: 2000, edgeCount: 2, partIds: ["part-a"], furnitureIds: ["cab-a"] }];
  const result = calculateProjectEdgeBandingRollPlan(input, [{ edgeBandingId: "pvc-18", rollLengthMm: 1000 }]);
  assert.equal(result.status, "ready");
  assert.deepEqual(result.plans?.[0], {
    edgeBandingId: "pvc-18", consumedLengthMm: 2000, wasteAllowanceMm: 0, requiredLengthMm: 2000,
    rollLengthMm: 1000, rollCount: 2, purchasedLengthMm: 2000, leftoverLengthMm: 0,
    partIds: ["part-a"], furnitureIds: ["cab-a"]
  });
});

test("one missing roll definition blocks all plans rather than returning a partial list", () => {
  const input = [
    { edgeBandingId: "pvc-a", unit: "mm", edge: "top", partLineCount: 1, totalQuantity: 500, totalLengthMm: 500, edgeCount: 1, partIds: ["part-a"], furnitureIds: ["cab-a"] },
    { edgeBandingId: "pvc-b", unit: "mm", edge: "left", partLineCount: 1, totalQuantity: 400, totalLengthMm: 400, edgeCount: 1, partIds: ["part-b"], furnitureIds: ["cab-b"] }
  ];
  const result = calculateProjectEdgeBandingRollPlan(input, [{ edgeBandingId: "pvc-a", rollLengthMm: 1000 }]);
  assert.equal(result.status, "incomplete");
  assert.equal(result.plans, null);
  assert.deepEqual(result.missingRollSpecs, ["pvc-b"]);
});

test("legacy unassigned edge banding cannot be planned using an invented catalog ID", () => {
  const legacy = [{ edgeBandingId: null, unit: "mm", partLineCount: 1, totalQuantity: 300, totalLengthMm: 300, edgeCount: 1, partIds: ["legacy-part"], furnitureIds: ["cab-a"] }];
  const result = calculateProjectEdgeBandingRollPlan(legacy, []);
  assert.equal(result.status, "blocked");
  assert.equal(result.plans, null);
  assert.match(result.diagnostics[0], /Katalog kimliği/);
});

test("empty consumption returns an empty plan without invented rolls", () => {
  assert.deepEqual(calculateProjectEdgeBandingRollPlan([], []), {
    status: "empty", plans: [], missingRollSpecs: [], diagnostics: []
  });
});

test("invalid, duplicate and unused roll definitions fail closed", () => {
  const input = [{ edgeBandingId: "pvc-18", unit: "mm", edge: "top", partLineCount: 1, totalQuantity: 100, totalLengthMm: 100, edgeCount: 1, partIds: ["part-a"], furnitureIds: ["cab-a"] }];
  const valid = { edgeBandingId: "pvc-18", rollLengthMm: 1000 };
  const invalidSpecs = [
    [{ ...valid, rollLengthMm: 0 }],
    [{ ...valid, rollLengthMm: 1000.05 }],
    [{ ...valid, wasteAllowanceMm: -1 }],
    [{ ...valid, unknown: true }],
    [valid, valid],
    [{ ...valid, sourceReference: " " }],
    [{ edgeBandingId: "pvc-other", rollLengthMm: 1000 }]
  ];
  for (const spec of invalidSpecs) assert.equal(calculateProjectEdgeBandingRollPlan(input, spec).status, "blocked", JSON.stringify(spec));
});

test("roll and allowance measurements preserve tenth-millimeter arithmetic", () => {
  const input = [{ edgeBandingId: "pvc-18", unit: "mm", edge: "top", partLineCount: 1, totalQuantity: 1200.1, totalLengthMm: 1200.1, edgeCount: 1, partIds: ["part-a"], furnitureIds: ["cab-a"] }];
  const result = calculateProjectEdgeBandingRollPlan(input, [{ edgeBandingId: "pvc-18", rollLengthMm: 1000, wasteAllowanceMm: 0.1 }]);
  assert.equal(result.status, "ready");
  assert.equal(result.plans?.[0].requiredLengthMm, 1200.2);
  assert.equal(result.plans?.[0].rollCount, 2);
  assert.equal(result.plans?.[0].leftoverLengthMm, 799.8);
});


test("roll specification arrays and rows reject accessors, inherited fields, sparse arrays and reflection traps", () => {
  const input = [{ edgeBandingId: "pvc-18", unit: "mm", edge: "top", partLineCount: 1, totalQuantity: 100, totalLengthMm: 100, edgeCount: 1, partIds: ["part-a"], furnitureIds: ["cab-a"] }];
  const valid = { edgeBandingId: "pvc-18", rollLengthMm: 1000 };
  let getterCalls = 0;

  const accessorRow = { edgeBandingId: "pvc-18" };
  Object.defineProperty(accessorRow, "rollLengthMm", {
    enumerable: true,
    configurable: true,
    get() { getterCalls += 1; return 1000; }
  });
  const accessorResult = calculateProjectEdgeBandingRollPlan(input, [accessorRow]);
  assert.equal(accessorResult.status, "blocked");
  assert.equal(getterCalls, 0);

  const inheritedPrototype = Object.create(Object.prototype);
  Object.defineProperty(inheritedPrototype, "rollLengthMm", {
    get() { getterCalls += 1; return 1000; }
  });
  const inheritedRow = Object.assign(Object.create(inheritedPrototype), { edgeBandingId: "pvc-18" });
  assert.equal(calculateProjectEdgeBandingRollPlan(input, [inheritedRow]).status, "blocked");
  assert.equal(getterCalls, 0);

  const indexAccessor = [valid];
  Object.defineProperty(indexAccessor, "0", {
    enumerable: true,
    configurable: true,
    get() { getterCalls += 1; return valid; }
  });
  assert.equal(calculateProjectEdgeBandingRollPlan(input, indexAccessor).status, "blocked");
  assert.equal(getterCalls, 0);

  const sparse = new Array(1);
  assert.equal(calculateProjectEdgeBandingRollPlan(input, sparse).status, "blocked");
  const extended = [valid];
  extended.extra = true;
  assert.equal(calculateProjectEdgeBandingRollPlan(input, extended).status, "blocked");

  const proxy = new Proxy([valid], {
    ownKeys() { throw new Error("roll spec ownKeys trap failed"); }
  });
  const proxyResult = calculateProjectEdgeBandingRollPlan(input, proxy);
  assert.equal(proxyResult.status, "blocked");
  assert.match(proxyResult.diagnostics.join(" "), /Kenar bandı rulo tanımları güvenli biçimde incelenemedi/);
  assert.equal(proxyResult.diagnostics.join(" ").includes("ownKeys trap failed"), false);
});


test("empty consumption checks normalized roll specs without reading a Proxy array length", () => {
  let lengthReads = 0;
  const specs = new Proxy([
    { edgeBandingId: "pvc-18", rollLengthMm: 1000 }
  ], {
    get(target, key, receiver) {
      if (key === "length") {
        lengthReads += 1;
        throw new Error("raw roll spec length read");
      }
      return Reflect.get(target, key, receiver);
    }
  });

  const result = calculateProjectEdgeBandingRollPlan([], specs);
  assert.equal(result.status, "blocked");
  assert.equal(lengthReads, 0);
});


test("consumption group and nested ID arrays reject accessors and sparse entries without running getters", () => {
  let getterCalls = 0;
  const accessorGroup = groups()[0];
  Object.defineProperty(accessorGroup, "totalLengthMm", {
    enumerable: true, configurable: true,
    get() { getterCalls += 1; return 900; }
  });
  const groupResult = calculateProjectEdgeBandingRollPlan([accessorGroup], [
    { edgeBandingId: "pvc-18", rollLengthMm: 1000 }
  ]);
  assert.equal(groupResult.status, "blocked");
  assert.equal(groupResult.plans, null);
  assert.equal(getterCalls, 0);

  const nestedAccessorIds = ["part-a"];
  Object.defineProperty(nestedAccessorIds, "0", {
    enumerable: true, configurable: true,
    get() { getterCalls += 1; return "part-a"; }
  });
  const nestedResult = calculateProjectEdgeBandingRollPlan([{
    ...groups()[0], partIds: nestedAccessorIds
  }], [{ edgeBandingId: "pvc-18", rollLengthMm: 1000 }]);
  assert.equal(nestedResult.status, "blocked");
  assert.equal(nestedResult.plans, null);
  assert.equal(getterCalls, 0);

  const sparseIds = new Array(1);
  const sparseResult = calculateProjectEdgeBandingRollPlan([{
    ...groups()[0], partIds: sparseIds
  }], [{ edgeBandingId: "pvc-18", rollLengthMm: 1000 }]);
  assert.equal(sparseResult.status, "blocked");
  assert.equal(sparseResult.plans, null);
  assert.equal(getterCalls, 0);
});

test("DOM-398: iptal edilmiş ve fırlatan Proxy iç kimlik listeleri ham mesaj sızdırmadan atomik bloklanır", () => {
  const secret = "DOM398_GIZLI_PROXY_MESAJI";
  const spec = [{ edgeBandingId: "pvc-18", rollLengthMm: 1000 }];
  const assertBlockedWithoutLeak = (result, expectedDiagnostic) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.plans, null);
    assert.deepEqual(result.missingRollSpecs, []);
    assert.equal(result.diagnostics.length, 1);
    // DOM-429: opaque inner ID-list classifications now surface their
    // registered label diagnostic instead of the whole-plan generic.
    assert.equal(result.diagnostics[0], expectedDiagnostic);
    assert.equal(result.diagnostics.join("\n").includes(secret), false);
    assert.equal(result.diagnostics.join("\n").includes("IsArray"), false);
    assert.equal(result.diagnostics.join("\n").includes("revoked"), false);
  };

  const revokedPartIds = Proxy.revocable(["part-a"], {});
  revokedPartIds.revoke();
  assertBlockedWithoutLeak(calculateProjectEdgeBandingRollPlan([{ ...groups()[0], partIds: revokedPartIds.proxy }], spec),
    "Kenar bandı grubu 1 Part kimlikleri güvenli biçimde incelenemedi.");

  const revokedFurnitureIds = Proxy.revocable(["cab-a"], {});
  revokedFurnitureIds.revoke();
  assertBlockedWithoutLeak(calculateProjectEdgeBandingRollPlan([{ ...groups()[0], furnitureIds: revokedFurnitureIds.proxy }], spec),
    "Kenar bandı grubu 1 mobilya kimlikleri güvenli biçimde incelenemedi.");

  const throwingPartIds = new Proxy(["part-a"], {
    getPrototypeOf() { throw new Error(secret); }
  });
  assertBlockedWithoutLeak(calculateProjectEdgeBandingRollPlan([{ ...groups()[0], partIds: throwingPartIds }], spec),
    "Kenar bandı grubu 1 Part kimlikleri güvenli biçimde incelenemedi.");

  const throwingFurnitureIds = new Proxy(["cab-a"], {
    ownKeys() { throw new Error(secret); }
  });
  assertBlockedWithoutLeak(calculateProjectEdgeBandingRollPlan([{ ...groups()[0], furnitureIds: throwingFurnitureIds }], spec),
    "Kenar bandı grubu 1 mobilya kimlikleri güvenli biçimde incelenemedi.");

  const denseGroups = groups();
  const denseSpecs = [{ edgeBandingId: "pvc-18", rollLengthMm: 1000, wasteAllowanceMm: 100, sourceReference: "Atölye rulo ölçüsü" }];
  const denseSnapshot = JSON.parse(JSON.stringify({ denseGroups, denseSpecs }));
  const ready = calculateProjectEdgeBandingRollPlan(denseGroups, denseSpecs);
  assert.equal(ready.status, "ready");
  assert.equal(ready.plans.length, 1);
  assert.equal(ready.plans[0].consumedLengthMm, 2100);
  assert.equal(ready.plans[0].wasteAllowanceMm, 100);
  assert.equal(ready.plans[0].requiredLengthMm, 2200);
  assert.equal(ready.plans[0].rollCount, 3);
  assert.equal(ready.plans[0].purchasedLengthMm, 3000);
  assert.equal(ready.plans[0].leftoverLengthMm, 800);
  assert.deepEqual(ready.plans[0].partIds, ["part-a", "part-b", "part-c"]);
  assert.deepEqual(ready.plans[0].furnitureIds, ["cab-a", "cab-b"]);
  assert.equal(ready.plans[0].sourceReference, "Atölye rulo ölçüsü");
  assert.deepEqual({ denseGroups, denseSpecs }, denseSnapshot);
});

test("DOM-429 roll-plan ID-list classifications never leak opaque reflection failures", () => {
  const secret = "dom429-opaque-secret";
  const spec = [{ edgeBandingId: "pvc-18", rollLengthMm: 1000 }];
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwing = (target) => new Proxy(target, {
    getPrototypeOf() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); }
  });
  const assertBlocked = (result, diagnostics) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.plans, null);
    assert.deepEqual(result.missingRollSpecs, []);
    assert.deepEqual(result.diagnostics, diagnostics);
    const serialized = JSON.stringify(result.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };

  // Opaque Part ID lists surface their label diagnostic (DOM-426/427/428 pattern).
  assert.doesNotThrow(() => {
    assertBlocked(
      calculateProjectEdgeBandingRollPlan([{ ...groups()[0], partIds: revoked(["part-a"]) }], spec),
      ["Kenar bandı grubu 1 Part kimlikleri güvenli biçimde incelenemedi."]);
  });
  assertBlocked(calculateProjectEdgeBandingRollPlan([{ ...groups()[0], partIds: throwing(["part-a"]) }], spec),
    ["Kenar bandı grubu 1 Part kimlikleri güvenli biçimde incelenemedi."]);
  assertBlocked(calculateProjectEdgeBandingRollPlan([{ ...groups()[0], partIds: "x" }], spec),
    ["Kenar bandı grubu 1 Part kimlikleri standart liste olmalıdır."]);

  // Opaque furniture ID lists surface their own label diagnostic.
  assert.doesNotThrow(() => {
    assertBlocked(
      calculateProjectEdgeBandingRollPlan([{ ...groups()[0], furnitureIds: revoked(["cab-a"]) }], spec),
      ["Kenar bandı grubu 1 mobilya kimlikleri güvenli biçimde incelenemedi."]);
  });
  assertBlocked(calculateProjectEdgeBandingRollPlan([{ ...groups()[0], furnitureIds: throwing(["cab-a"]) }], spec),
    ["Kenar bandı grubu 1 mobilya kimlikleri güvenli biçimde incelenemedi."]);
  assertBlocked(calculateProjectEdgeBandingRollPlan([{ ...groups()[0], furnitureIds: "x" }], spec),
    ["Kenar bandı grubu 1 mobilya kimlikleri standart liste olmalıdır."]);

  // Dense valid input stays ready and the sources are not mutated.
  const denseGroups = groups();
  const denseSpecs = [{ edgeBandingId: "pvc-18", rollLengthMm: 1000, wasteAllowanceMm: 100 }];
  const before = JSON.stringify({ denseGroups, denseSpecs });
  const ready = calculateProjectEdgeBandingRollPlan(denseGroups, denseSpecs);
  assert.equal(ready.status, "ready");
  assert.equal(ready.plans[0].consumedLengthMm, 2100);
  assert.equal(ready.plans[0].requiredLengthMm, 2200);
  assert.equal(ready.plans[0].rollCount, 3);
  assert.deepEqual(ready.plans[0].partIds, ["part-a", "part-b", "part-c"]);
  assert.deepEqual(ready.plans[0].furnitureIds, ["cab-a", "cab-b"]);
  assert.equal(JSON.stringify({ denseGroups, denseSpecs }), before);
});
