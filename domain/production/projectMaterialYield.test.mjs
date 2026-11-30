import assert from "node:assert/strict";
import test from "node:test";

import { calculateProjectMaterialYieldSummary } from "./projectMaterialYield.ts";

const noBanding = { top: false, bottom: false, left: false, right: false };

function createPart(id, overrides = {}) {
  return {
    id,
    furnitureId: "cab-yield",
    name: "Panel " + id,
    width: 1000,
    length: 1000,
    thickness: 18,
    quantity: 1,
    material: "MDF Lam",
    materialId: "mdf-18",
    edgeBanding: { ...noBanding },
    ...overrides
  };
}

function createProductionResult(parts) {
  return {
    schemaVersion: 1,
    furniture: [{ furnitureId: "cab-yield" }],
    parts
  };
}

test("explicit yield converts quantity-weighted net area to gross and waste area", () => {
  const production = createProductionResult([
    createPart("panel-a"),
    createPart("panel-b", { width: 500, quantity: 2 })
  ]);
  const summary = calculateProjectMaterialYieldSummary(production, [
    { materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }
  ]);

  assert.equal(summary.status, "ready");
  assert.equal(summary.lineCount, 1);
  assert.equal(summary.configuredLineCount, 1);
  assert.equal(summary.unconfiguredLineCount, 0);
  assert.equal(summary.totalNetAreaM2, 2);
  assert.equal(summary.totalGrossAreaM2, 2.5);
  assert.equal(summary.totalWasteAreaM2, 0.5);
  assert.deepEqual(summary.lines[0], {
    material: "MDF Lam",
    materialId: "mdf-18",
    thicknessMm: 18,
    partIds: ["panel-a", "panel-b"],
    netAreaM2: 2,
    status: "ready",
    yieldPercent: 80,
    grossAreaM2: 2.5,
    wasteAreaM2: 0.5
  });
  assert.deepEqual(summary.diagnostics, []);
});

test("same material ID at different thicknesses requires separate explicit yield inputs", () => {
  const production = createProductionResult([
    createPart("panel-18", { thickness: 18 }),
    createPart("panel-8", { id: "panel-8", thickness: 8, width: 500 })
  ]);
  const summary = calculateProjectMaterialYieldSummary(production, [
    { materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }
  ]);

  assert.equal(summary.status, "incomplete");
  assert.equal(summary.lineCount, 2);
  assert.equal(summary.configuredLineCount, 1);
  assert.equal(summary.unconfiguredLineCount, 1);
  assert.equal(summary.totalGrossAreaM2, null);
  assert.equal(summary.totalWasteAreaM2, null);
  assert.deepEqual(
    summary.lines.map((line) => [line.thicknessMm, line.status, line.grossAreaM2, line.unconfiguredReason]),
    [
      [8, "not-configured", null, "missing-yield-input"],
      [18, "ready", 1.25, undefined]
    ]
  );
});

test("missing yield stays unconfigured and never supplies a default percentage", () => {
  const summary = calculateProjectMaterialYieldSummary(
    createProductionResult([createPart("panel-a")])
  );

  assert.equal(summary.status, "incomplete");
  assert.equal(summary.lines[0].yieldPercent, null);
  assert.equal(summary.lines[0].grossAreaM2, null);
  assert.equal(summary.lines[0].wasteAreaM2, null);
  assert.equal(summary.lines[0].unconfiguredReason, "missing-yield-input");
  assert.equal(summary.totalGrossAreaM2, null);
  assert.equal(summary.totalWasteAreaM2, null);
});

test("free-text material without a catalogue ID cannot receive an ambiguous yield input", () => {
  const summary = calculateProjectMaterialYieldSummary(
    createProductionResult([createPart("free-text", { materialId: undefined })]),
    []
  );

  assert.equal(summary.status, "incomplete");
  assert.equal(summary.lines[0].materialId, null);
  assert.equal(summary.lines[0].unconfiguredReason, "missing-material-id");
  assert.equal(summary.lines[0].grossAreaM2, null);
});

test("yield rounding is deterministic to six decimal places in square metres", () => {
  const summary = calculateProjectMaterialYieldSummary(
    createProductionResult([createPart("panel-rounding", { width: 1234.5 })]),
    [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80.01 }]
  );

  assert.equal(summary.status, "ready");
  assert.equal(summary.totalNetAreaM2, 1.2345);
  assert.equal(summary.totalGrossAreaM2, 1.542932);
  assert.equal(summary.totalWasteAreaM2, 0.308432);
});

test("100 percent yield has zero waste and preserves the net area", () => {
  const summary = calculateProjectMaterialYieldSummary(
    createProductionResult([createPart("panel-full")]),
    [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 100 }]
  );

  assert.equal(summary.status, "ready");
  assert.equal(summary.totalNetAreaM2, 1);
  assert.equal(summary.totalGrossAreaM2, 1);
  assert.equal(summary.totalWasteAreaM2, 0);
});

test("invalid yield percentages, precision and thickness are blocked", () => {
  const production = createProductionResult([createPart("panel-a")]);
  for (const yieldPercent of [0, -1, 100.01, 80.001, Number.NaN, Number.POSITIVE_INFINITY, "80"]) {
    const summary = calculateProjectMaterialYieldSummary(production, [
      { materialId: "mdf-18", thicknessMm: 18, yieldPercent }
    ]);
    assert.equal(summary.status, "blocked");
    assert.equal(summary.totalGrossAreaM2, null);
  }

  const invalidThickness = calculateProjectMaterialYieldSummary(production, [
    { materialId: "mdf-18", thicknessMm: 18.05, yieldPercent: 80 }
  ]);
  assert.equal(invalidThickness.status, "blocked");
});

test("duplicate and unknown material-thickness yield inputs fail closed", () => {
  const production = createProductionResult([createPart("panel-a")]);
  const duplicate = calculateProjectMaterialYieldSummary(production, [
    { materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 },
    { materialId: "mdf-18", thicknessMm: 18, yieldPercent: 90 }
  ]);
  const unknown = calculateProjectMaterialYieldSummary(production, [
    { materialId: "mdf-other", thicknessMm: 18, yieldPercent: 80 }
  ]);

  assert.equal(duplicate.status, "blocked");
  assert.equal(unknown.status, "blocked");
  assert.equal(duplicate.lines.length, 0);
  assert.equal(unknown.lines.length, 0);
});

test("yield input accessors are rejected without invoking getters", () => {
  const input = { materialId: "mdf-18", thicknessMm: 18 };
  let getterCalls = 0;
  Object.defineProperty(input, "yieldPercent", {
    enumerable: true,
    get() {
      getterCalls += 1;
      return 80;
    }
  });

  const summary = calculateProjectMaterialYieldSummary(
    createProductionResult([createPart("panel-a")]),
    [input]
  );
  assert.equal(summary.status, "blocked");
  assert.equal(getterCalls, 0);
});

test("empty production returns an empty summary and malformed production is blocked", () => {
  const empty = calculateProjectMaterialYieldSummary(createProductionResult([]), []);
  const malformed = calculateProjectMaterialYieldSummary({ schemaVersion: 2, parts: [], furniture: [] }, []);

  assert.equal(empty.status, "empty");
  assert.equal(empty.totalNetAreaM2, 0);
  assert.equal(empty.totalGrossAreaM2, null);
  assert.equal(malformed.status, "blocked");
  assert.equal(malformed.totalNetAreaM2, null);
});
