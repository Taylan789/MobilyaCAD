import assert from "node:assert/strict";
import test from "node:test";

import { calculateProjectMaterialYieldSummary } from "./projectMaterialYield.ts";
import { calculateProjectMaterialConsumptionSummary } from "./projectMaterialSummary.ts";
import {
  PROJECT_MATERIAL_YIELD_FILE_TYPE,
  PROJECT_MATERIAL_YIELD_FILE_UNITS,
  PROJECT_MATERIAL_YIELD_FILE_V2_UNITS,
  parseProjectMaterialYieldFile,
  reconcileProjectMaterialYieldSummaryWithConsumption,
  serializeProjectMaterialYieldFile,
  serializeProjectMaterialYieldFileV2
} from "./projectMaterialYieldFile.ts";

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

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function withQuantity(summary, consumption) {
  return {
    ...summary,
    lines: summary.lines.map((line) => {
      const group = consumption.find((row) =>
        (row.materialId ?? null) === line.materialId &&
        row.material === line.material &&
        row.thicknessMm === line.thicknessMm
      );
      assert.ok(group, "every yield group must have fresh material-consumption evidence");
      return { ...line, totalQuantity: group.totalQuantity };
    })
  };
}

function roundTrip(summary, consumption) {
  const expected = withQuantity(summary, consumption);
  const serialized = serializeProjectMaterialYieldFileV2(summary, consumption);
  assert.equal(serialized.status, summary.status);
  assert.ok(serialized.json);
  assert.deepEqual(serialized.diagnostics, []);

  const parsed = parseProjectMaterialYieldFile(serialized.json);
  assert.equal(parsed.status, summary.status);
  assert.deepEqual(parsed.diagnostics, []);
  assert.deepEqual(parsed.summary, expected);
  assert.deepEqual(parsed.file?.summary, expected);
  assert.deepEqual(parsed.file?.units, PROJECT_MATERIAL_YIELD_FILE_V2_UNITS);
  assert.equal(parsed.file?.fileType, PROJECT_MATERIAL_YIELD_FILE_TYPE);
  assert.equal(parsed.file?.schemaVersion, 2);
  return { serialized, parsed };
}

test("DOM-317 yield report JSON v2 round-trips aggregate Part quantity and material provenance", () => {
  const production = createProductionResult([
    createPart("panel-b", { width: 500, quantity: 2 }),
    createPart("panel-a")
  ]);
  const summary = calculateProjectMaterialYieldSummary(
    production,
    [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }]
  );
  const consumption = calculateProjectMaterialConsumptionSummary(production);

  assert.equal(summary.status, "ready");
  assert.equal(summary.totalNetAreaM2, 2);
  assert.equal(summary.totalGrossAreaM2, 2.5);
  assert.equal(summary.totalWasteAreaM2, 0.5);
  assert.deepEqual(summary.lines[0].partIds, ["panel-a", "panel-b"]);

  const { parsed } = roundTrip(summary, consumption);
  assert.equal(parsed.summary.lines[0].totalQuantity, 3);
  assert.ok(Object.isFrozen(parsed.file));
  assert.ok(Object.isFrozen(parsed.file.summary.lines));
  assert.ok(Object.isFrozen(parsed.file.summary.lines[0].partIds));
});

test("DOM-317 legacy JSON v1 reports round-trip without quantity provenance and remain reconcilable", () => {
  const production = createProductionResult([
    createPart("panel-a"),
    createPart("panel-b", { width: 500, quantity: 2 })
  ]);
  const summary = calculateProjectMaterialYieldSummary(
    production,
    [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }]
  );

  const serialized = serializeProjectMaterialYieldFile(summary);
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);
  const parsed = parseProjectMaterialYieldFile(serialized.json);
  assert.equal(parsed.status, "ready");
  assert.equal(parsed.file?.schemaVersion, 1);
  assert.deepEqual(parsed.file?.units, PROJECT_MATERIAL_YIELD_FILE_UNITS);
  assert.deepEqual(parsed.summary, summary);
  assert.equal(parsed.summary?.lines[0].totalQuantity, undefined);

  const serializedAgain = serializeProjectMaterialYieldFile(parsed.summary);
  const reparsed = parseProjectMaterialYieldFile(serializedAgain.json);
  assert.equal(reparsed.file?.schemaVersion, 1);
  assert.deepEqual(reparsed.summary, summary);

  const consumption = calculateProjectMaterialConsumptionSummary(production);
  const reconciliation = reconcileProjectMaterialYieldSummaryWithConsumption(
    reparsed.summary,
    consumption
  );
  assert.equal(reconciliation.status, "matched");
  assert.equal(reconciliation.summary?.lines[0].totalQuantity, undefined);
});


test("DOM-317 v2 serializer requires fresh quantity evidence without changing the internal summary shape", () => {
  const production = createProductionResult([
    createPart("panel-a"),
    createPart("panel-b", { width: 500, quantity: 2 })
  ]);
  const summary = calculateProjectMaterialYieldSummary(
    production,
    [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }]
  );
  const consumption = calculateProjectMaterialConsumptionSummary(production);

  const serialized = serializeProjectMaterialYieldFileV2(summary, consumption);
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.json);
  assert.equal(summary.lines[0].totalQuantity, undefined);
  assert.equal(parseProjectMaterialYieldFile(serialized.json).summary?.lines[0].totalQuantity, 3);

  const missingQuantityEvidence = clone(consumption);
  delete missingQuantityEvidence[0].totalQuantity;
  const blocked = serializeProjectMaterialYieldFileV2(summary, missingQuantityEvidence);
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.json, null);
});

test("DOM-314 empty and incomplete reports round-trip without inventing yield or gross totals", () => {
  const emptyProduction = createProductionResult([]);
  const empty = calculateProjectMaterialYieldSummary(emptyProduction);
  assert.equal(empty.status, "empty");
  assert.equal(roundTrip(empty, calculateProjectMaterialConsumptionSummary(emptyProduction)).parsed.summary.totalNetAreaM2, 0);

  const incompleteProduction = createProductionResult([
    createPart("panel-18", { thickness: 18 }),
    createPart("panel-8", { thickness: 8, width: 500 })
  ]);
  const incomplete = calculateProjectMaterialYieldSummary(
    incompleteProduction,
    [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }]
  );
  assert.equal(incomplete.status, "incomplete");
  assert.equal(incomplete.totalGrossAreaM2, null);
  assert.equal(incomplete.totalWasteAreaM2, null);
  const incompleteParsed = roundTrip(
    incomplete,
    calculateProjectMaterialConsumptionSummary(incompleteProduction)
  ).parsed;
  assert.equal(incompleteParsed.summary.lines.find((line) => line.thicknessMm === 8).unconfiguredReason, "missing-yield-input");

  const legacyPart = createPart("legacy-panel");
  delete legacyPart.materialId;
  const legacyProduction = createProductionResult([legacyPart]);
  const legacy = calculateProjectMaterialYieldSummary(legacyProduction);
  assert.equal(legacy.status, "incomplete");
  const legacyParsed = roundTrip(
    legacy,
    calculateProjectMaterialConsumptionSummary(legacyProduction)
  ).parsed;
  assert.equal(legacyParsed.summary.lines[0].materialId, null);
  assert.equal(legacyParsed.summary.lines[0].unconfiguredReason, "missing-material-id");
});

test("DOM-314 serializer rejects inconsistent yield arithmetic, counts, identity and unknown fields atomically", () => {
  const valid = calculateProjectMaterialYieldSummary(
    createProductionResult([createPart("panel-a"), createPart("panel-b", { width: 500 })]),
    [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }]
  );
  assert.equal(valid.status, "ready");

  const invalid = [];
  const wrongCount = clone(valid);
  wrongCount.lineCount += 1;
  invalid.push(wrongCount);

  const wrongNetTotal = clone(valid);
  wrongNetTotal.totalNetAreaM2 += 1;
  invalid.push(wrongNetTotal);

  const wrongGross = clone(valid);
  wrongGross.lines[0].grossAreaM2 = 2.4;
  invalid.push(wrongGross);

  const wrongWaste = clone(valid);
  wrongWaste.lines[0].wasteAreaM2 = 0.4;
  invalid.push(wrongWaste);

  const unsortedPartIds = clone(valid);
  unsortedPartIds.lines[0].partIds.reverse();
  invalid.push(unsortedPartIds);

  const duplicatePartIds = clone(valid);
  duplicatePartIds.lines[0].partIds[1] = duplicatePartIds.lines[0].partIds[0];
  invalid.push(duplicatePartIds);

  const invalidMaterialId = clone(valid);
  invalidMaterialId.lines[0].materialId = "MDF 18";
  invalid.push(invalidMaterialId);

  const unknownField = clone(valid);
  unknownField.lines[0].extra = true;
  invalid.push(unknownField);

  const blockedStatus = clone(valid);
  blockedStatus.status = "blocked";
  invalid.push(blockedStatus);

  for (const summary of invalid) {
    const result = serializeProjectMaterialYieldFile(summary);
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
    assert.equal(result.diagnostics.length, 1);
  }
});

test("DOM-314 serializer rejects accessors, sparse lists and Proxy reflection failures without invoking getters", () => {
  const valid = calculateProjectMaterialYieldSummary(
    createProductionResult([createPart("panel-a")]),
    [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }]
  );
  let getterCalls = 0;
  const accessor = { ...valid };
  Object.defineProperty(accessor, "lineCount", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return valid.lineCount;
    }
  });

  const proxy = new Proxy(valid, {
    ownKeys() {
      throw new Error("summary ownKeys trap");
    }
  });
  const sparse = clone(valid);
  sparse.lines = new Array(1);

  for (const summary of [accessor, proxy, sparse]) {
    const result = serializeProjectMaterialYieldFile(summary);
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
  }
  assert.equal(getterCalls, 0);
});

test("DOM-317 JSON v2 parser rejects malformed, unsupported, oversized and duplicate-key files", () => {
  const production = createProductionResult([createPart("panel-a")]);
  const summary = calculateProjectMaterialYieldSummary(
    production,
    [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }]
  );
  const consumption = calculateProjectMaterialConsumptionSummary(production);
  const json = serializeProjectMaterialYieldFileV2(summary, consumption).json;
  assert.ok(json);

  const unsupportedVersion = JSON.parse(json);
  unsupportedVersion.schemaVersion = 3;
  const unsupportedUnits = JSON.parse(json);
  unsupportedUnits.units.netAreaM2 = "mm2";
  const unknownField = JSON.parse(json);
  unknownField.summary.extra = true;

  const duplicateEnvelope = json.replace(
    '"schemaVersion":2',
    '"schemaVersion":2,"schemaVersion":2'
  );
  const duplicateEscapedEnvelope = json.replace(
    '"schemaVersion":2',
    '"schemaVersion":2,"\\u0073chemaVersion":2'
  );
  const duplicateLine = json.replace(
    '"material":"MDF Lam"',
    '"material":"MDF Lam","material":"Other"'
  );
  const missingQuantity = JSON.parse(json);
  delete missingQuantity.summary.lines[0].totalQuantity;
  const invalidQuantity = JSON.parse(json);
  invalidQuantity.summary.lines[0].totalQuantity = Number.MAX_SAFE_INTEGER + 1;
  const fractionalQuantity = JSON.parse(json);
  fractionalQuantity.summary.lines[0].totalQuantity = 1.5;
  const invalidQuantityUnit = JSON.parse(json);
  invalidQuantityUnit.units.totalQuantity = "kg";

  for (const value of [
    "{broken",
    JSON.stringify(unsupportedVersion),
    JSON.stringify(unsupportedUnits),
    JSON.stringify(unknownField),
    JSON.stringify(missingQuantity),
    JSON.stringify(invalidQuantity),
    JSON.stringify(fractionalQuantity),
    JSON.stringify(invalidQuantityUnit),
    duplicateEnvelope,
    duplicateEscapedEnvelope,
    duplicateLine,
    " ".repeat(5_000_001),
    {}
  ]) {
    const parsed = parseProjectMaterialYieldFile(value);
    assert.equal(parsed.status, "blocked");
    assert.equal(parsed.file, null);
    assert.equal(parsed.summary, null);
    assert.equal(parsed.diagnostics.length, 1);
  }
});


test("DOM-315 yield report reconciliation matches current material groups, Part IDs and net area", () => {
  const production = createProductionResult([
    createPart("panel-b", { width: 500, quantity: 2 }),
    createPart("panel-a"),
    createPart("panel-8", {
      width: 500,
      thickness: 8,
      material: "MDF Lam 8",
      materialId: "mdf-8"
    })
  ]);
  const summary = calculateProjectMaterialYieldSummary(
    production,
    [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }]
  );
  const consumption = calculateProjectMaterialConsumptionSummary(production);
  const result = reconcileProjectMaterialYieldSummaryWithConsumption(
    summary,
    [...consumption].reverse()
  );

  assert.equal(summary.status, "incomplete");
  assert.equal(result.status, "matched");
  assert.equal(result.matchedGroupCount, 2);
  assert.deepEqual(result.summary, summary);
  assert.deepEqual(result.diagnostics, []);
  assert.ok(Object.isFrozen(result.summary));
  assert.ok(Object.isFrozen(result.summary?.lines));
});

test("DOM-317 reconciliation blocks stale Part identity, material, thickness, net area, quantity and missing groups", () => {
  const production = createProductionResult([
    createPart("panel-a"),
    createPart("panel-b", { width: 500, quantity: 2 }),
    createPart("panel-8", {
      width: 500,
      thickness: 8,
      material: "MDF Lam 8",
      materialId: "mdf-8"
    })
  ]);
  const summary = calculateProjectMaterialYieldSummary(
    production,
    [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }]
  );
  const consumption = calculateProjectMaterialConsumptionSummary(production);
  const v2Serialized = serializeProjectMaterialYieldFileV2(summary, consumption);
  const v2Parsed = parseProjectMaterialYieldFile(v2Serialized.json);
  assert.equal(v2Parsed.file?.schemaVersion, 2);
  const reportSummary = v2Parsed.summary;
  const mismatches = [];

  const changedPart = JSON.parse(JSON.stringify(consumption));
  changedPart.find((group) => group.materialId === "mdf-18").partIds[0] = "panel-0";
  mismatches.push(changedPart);

  const changedMaterial = JSON.parse(JSON.stringify(consumption));
  changedMaterial.find((group) => group.materialId === "mdf-18").materialId = "mdf-renamed";
  mismatches.push(changedMaterial);

  const changedThickness = JSON.parse(JSON.stringify(consumption));
  changedThickness.find((group) => group.materialId === "mdf-18").thicknessMm = 18.1;
  mismatches.push(changedThickness);

  const changedArea = JSON.parse(JSON.stringify(consumption));
  changedArea.find((group) => group.materialId === "mdf-18").panelAreaM2 += 0.000001;
  mismatches.push(changedArea);

  const changedQuantity = JSON.parse(JSON.stringify(consumption));
  changedQuantity.find((group) => group.materialId === "mdf-18").totalQuantity += 1;
  mismatches.push(changedQuantity);

  mismatches.push(consumption.slice(1));

  for (const evidence of mismatches) {
    const result = reconcileProjectMaterialYieldSummaryWithConsumption(reportSummary, evidence);
    assert.equal(result.status, "blocked");
    assert.equal(result.summary, null);
    assert.equal(result.matchedGroupCount, 0);
    assert.equal(result.diagnostics.length, 1);
  }
});

test("DOM-315 reconciliation rejects accessors and sparse evidence without invoking getters", () => {
  const production = createProductionResult([createPart("panel-a")]);
  const summary = calculateProjectMaterialYieldSummary(
    production,
    [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent: 80 }]
  );
  const consumption = calculateProjectMaterialConsumptionSummary(production);
  let getterCalls = 0;
  const accessorGroup = { ...consumption[0] };
  Object.defineProperty(accessorGroup, "panelAreaM2", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return consumption[0].panelAreaM2;
    }
  });
  const accessorSummary = { ...summary };
  Object.defineProperty(accessorSummary, "status", {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      return summary.status;
    }
  });

  const accessorResult = reconcileProjectMaterialYieldSummaryWithConsumption(
    summary, [accessorGroup]
  );
  const summaryResult = reconcileProjectMaterialYieldSummaryWithConsumption(
    accessorSummary, consumption
  );
  const sparseResult = reconcileProjectMaterialYieldSummaryWithConsumption(
    summary, new Array(1)
  );

  let proxyGetCalls = 0;
  const proxyGroup = new Proxy(consumption[0], {
    get(target, key, receiver) {
      proxyGetCalls += 1;
      return Reflect.get(target, key, receiver);
    }
  });
  const proxyResult = reconcileProjectMaterialYieldSummaryWithConsumption(
    summary, [proxyGroup]
  );

  assert.equal(accessorResult.status, "blocked");
  assert.equal(summaryResult.status, "blocked");
  assert.equal(sparseResult.status, "blocked");
  assert.equal(proxyResult.status, "matched");
  assert.equal(getterCalls, 0);
  assert.equal(proxyGetCalls, 0);
});
