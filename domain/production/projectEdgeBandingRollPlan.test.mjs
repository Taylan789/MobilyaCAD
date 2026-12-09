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

test("DOM-389 opaque Proxy reflection failures never leak trap messages in edge-banding roll plan", () => {
  const secret = "secret-proxy-token-dom389";
  const specs = [{ edgeBandingId: "pvc-18", rollLengthMm: 1000 }];

  const throwingPartIds = new Proxy(["part-a"], {
    getPrototypeOf() { throw new Error(secret); }
  });
  const partIdsResult = calculateProjectEdgeBandingRollPlan([{
    ...groups()[0], partIds: throwingPartIds
  }], specs);
  assert.equal(partIdsResult.status, "blocked");
  assert.equal(partIdsResult.plans, null);
  assert.deepEqual(partIdsResult.diagnostics, ["Kenar bandı rulo planı güvenli biçimde hesaplanamadı."]);
  assert.equal(JSON.stringify(partIdsResult).includes(secret), false);

  const throwingFurnitureIds = new Proxy(["cab-a"], {
    ownKeys() { throw new Error(secret); }
  });
  const furnitureIdsResult = calculateProjectEdgeBandingRollPlan([{
    ...groups()[0], furnitureIds: throwingFurnitureIds
  }], specs);
  assert.equal(furnitureIdsResult.status, "blocked");
  assert.equal(furnitureIdsResult.plans, null);
  assert.deepEqual(furnitureIdsResult.diagnostics, ["Kenar bandı rulo planı güvenli biçimde hesaplanamadı."]);
  assert.equal(JSON.stringify(furnitureIdsResult).includes(secret), false);

  const throwingSpecs = new Proxy(specs, {
    getPrototypeOf() { throw new Error(secret); }
  });
  const specsResult = calculateProjectEdgeBandingRollPlan(groups(), throwingSpecs);
  assert.equal(specsResult.status, "blocked");
  assert.equal(specsResult.plans, null);
  assert.deepEqual(specsResult.diagnostics, ["Kenar bandı rulo tanımları güvenli biçimde incelenemedi."]);
  assert.equal(JSON.stringify(specsResult).includes(secret), false);

  const denseInput = groups();
  const denseResult = calculateProjectEdgeBandingRollPlan(denseInput, [
    { edgeBandingId: "pvc-18", rollLengthMm: 1000, wasteAllowanceMm: 100, sourceReference: "Atölye rulo ölçüsü" }
  ]);
  assert.equal(denseResult.status, "ready", denseResult.diagnostics.join("; "));
  assert.deepEqual(denseResult.plans.map((plan) => [plan.edgeBandingId, plan.consumedLengthMm, plan.wasteAllowanceMm, plan.requiredLengthMm, plan.rollLengthMm, plan.rollCount, plan.purchasedLengthMm, plan.leftoverLengthMm]), [["pvc-18", 2100, 100, 2200, 1000, 3, 3000, 800]]);
  assert.deepEqual(denseResult.plans[0].partIds, ["part-a", "part-b", "part-c"]);
  assert.deepEqual(denseResult.plans[0].furnitureIds, ["cab-a", "cab-b"]);
  assert.deepEqual(denseInput, groups());
});
