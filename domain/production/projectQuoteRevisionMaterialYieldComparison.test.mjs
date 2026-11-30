import assert from "node:assert/strict";
import test from "node:test";

import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { calculateCabinetProjectProductionWithDiagnostics } from "./projectProduction.ts";
import { createProjectQuotePricingSnapshot } from "./projectQuotePricingSnapshot.ts";
import {
  appendProjectQuoteRevision,
  compareProjectQuoteRevisions
} from "./projectQuoteRevision.ts";
import {
  parseProjectQuoteRevisionComparisonFile,
  serializeProjectQuoteRevisionComparisonFile
} from "./projectQuoteRevisionComparisonFile.ts";

const noBanding = { top: false, bottom: false, left: false, right: false };
const edgeBandingByGroup = Object.fromEntries(
  BODY_PANEL_GROUPS.map(group => [group, { ...noBanding }])
);

function createProductionReport(groups) {
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: groups.map(group => ({
      schemaVersion: 1,
      furniture: {
        id: group.furnitureId,
        widthMm: 800,
        heightMm: 720,
        depthMm: 560,
        material: group.material,
        materialId: group.materialId,
        family: "cabinet"
      },
      profile: {
        panelThicknessMm: group.thicknessMm,
        carcassStyle: "between-sides",
        backPanel: { enabled: false },
        shelfCount: 0,
        doors: { enabled: false, count: 0 },
        edgeBandingByGroup
      },
      materials: [{
        id: group.materialId,
        name: group.material,
        category: "panel",
        thicknessesMm: [group.thicknessMm],
        unit: "mm"
      }]
    }))
  });
  assert.equal(report.status, "ready", report.projectErrors.join("; "));
  return report;
}

function createYieldQuoteSnapshot(groups, yieldInputs) {
  const materialPrices = groups
    .map(group => ({ materialId: group.materialId, thicknessMm: group.thicknessMm }))
    .filter((price, index, all) => all.findIndex(candidate =>
      candidate.materialId === price.materialId && candidate.thicknessMm === price.thicknessMm
    ) === index)
    .sort((left, right) => {
      if (left.materialId !== right.materialId) return left.materialId < right.materialId ? -1 : 1;
      return left.thicknessMm - right.thicknessMm;
    });
  const result = createProjectQuotePricingSnapshot({
    quotedOn: "2026-11-30",
    productionReport: createProductionReport(groups),
    consumptionPriceTable: materialPrices.map((material, index) => ({
      resourceType: "material",
      resourceId: material.materialId,
      thicknessMm: material.thicknessMm,
      unit: "m2",
      unitPriceMinor: 1200 + index * 100,
      currencyCode: "TRY",
      sourceReference: "operator:dom-282:" + material.materialId + ":" + material.thicknessMm
    })),
    workItems: [],
    tariffTable: [],
    consumptionPriceList: {
      catalogId: "dom-282-materials",
      version: "2026-11",
      effectiveFrom: "2026-11-01"
    },
    laborOperationTariffList: null,
    materialCostBasis: {
      basis: "net-consumption",
      materialYieldInputs: yieldInputs
    }
  });
  assert.equal(result.status, "ready", result.diagnostics.join("; "));
  assert.ok(result.snapshot);
  assert.equal(result.snapshot.materialCostBasis?.schemaVersion, 3);
  return result.snapshot;
}

function groupKeys(snapshot) {
  return snapshot.inputs.map(input => input.materialId + "@" + input.thicknessMm);
}

test("DOM-282: yield quote comparisons use stable material/thickness order and preserve added/removed endpoint groups", () => {
  const fromGroups = [
    { furnitureId: "dom-282-from-z18", materialId: "z-mdf", material: "A MDF", thicknessMm: 18 },
    { furnitureId: "dom-282-from-a8", materialId: "a-mdf", material: "Z MDF", thicknessMm: 8 },
    { furnitureId: "dom-282-from-z8", materialId: "z-mdf", material: "A MDF", thicknessMm: 8 }
  ];
  const toGroups = [
    { furnitureId: "dom-282-to-z18", materialId: "z-mdf", material: "A MDF", thicknessMm: 18 },
    { furnitureId: "dom-282-to-a8", materialId: "a-mdf", material: "Z MDF", thicknessMm: 8 },
    { furnitureId: "dom-282-to-birch15", materialId: "birch", material: "Birch Panel", thicknessMm: 15 }
  ];
  const fromSnapshot = createYieldQuoteSnapshot(fromGroups, [
    { materialId: "z-mdf", thicknessMm: 18, yieldPercent: 75 },
    { materialId: "z-mdf", thicknessMm: 8, yieldPercent: 70 },
    { materialId: "a-mdf", thicknessMm: 8, yieldPercent: 80 }
  ]);
  const toSnapshot = createYieldQuoteSnapshot(toGroups, [
    { materialId: "birch", thicknessMm: 15, yieldPercent: 65 },
    { materialId: "z-mdf", thicknessMm: 18, yieldPercent: 72 },
    { materialId: "a-mdf", thicknessMm: 8, yieldPercent: 82 }
  ]);

  const fromYield = fromSnapshot.materialCostBasis?.materialYield;
  const toYield = toSnapshot.materialCostBasis?.materialYield;
  assert.ok(fromYield);
  assert.ok(toYield);
  assert.deepEqual(groupKeys(fromYield), ["a-mdf@8", "z-mdf@8", "z-mdf@18"]);
  assert.deepEqual(groupKeys(toYield), ["a-mdf@8", "birch@15", "z-mdf@18"]);
  assert.deepEqual(
    fromYield.summary.lines.map(line => line.materialId + "@" + line.thicknessMm),
    groupKeys(fromYield)
  );
  assert.deepEqual(
    toYield.summary.lines.map(line => line.materialId + "@" + line.thicknessMm),
    groupKeys(toYield)
  );
  assert.deepEqual(fromYield.inputs.map(input => input.yieldPercent), [80, 70, 75]);
  assert.deepEqual(toYield.inputs.map(input => input.yieldPercent), [82, 65, 72]);

  const first = appendProjectQuoteRevision({
    schemaVersion: 1,
    projectId: "dom-282-project",
    revisions: []
  }, {
    revisionId: "dom-282-r1",
    createdAt: "2026-11-30T20:00:00Z",
    pricingSnapshot: fromSnapshot
  });
  assert.equal(first.status, "ready", first.diagnostics.join("; "));
  assert.ok(first.history);
  const second = appendProjectQuoteRevision(first.history, {
    revisionId: "dom-282-r2",
    createdAt: "2026-11-30T21:00:00Z",
    pricingSnapshot: toSnapshot
  });
  assert.equal(second.status, "ready", second.diagnostics.join("; "));
  assert.ok(second.history);

  const comparisonResult = compareProjectQuoteRevisions(second.history, "dom-282-r1", "dom-282-r2");
  assert.equal(comparisonResult.status, "ready", comparisonResult.diagnostics.join("; "));
  assert.ok(comparisonResult.comparison?.materialYieldComparison);
  const comparison = comparisonResult.comparison;
  const from = comparison.materialYieldComparison.from?.materialYield;
  const to = comparison.materialYieldComparison.to?.materialYield;
  assert.ok(from);
  assert.ok(to);
  assert.deepEqual(groupKeys(from), ["a-mdf@8", "z-mdf@8", "z-mdf@18"]);
  assert.deepEqual(groupKeys(to), ["a-mdf@8", "birch@15", "z-mdf@18"]);

  const fromSet = new Set(groupKeys(from));
  const toSet = new Set(groupKeys(to));
  assert.deepEqual([...fromSet].filter(key => !toSet.has(key)), ["z-mdf@8"]);
  assert.deepEqual([...toSet].filter(key => !fromSet.has(key)), ["birch@15"]);
  assert.deepEqual(from.inputs.map(input => input.yieldPercent), [80, 70, 75]);
  assert.deepEqual(to.inputs.map(input => input.yieldPercent), [82, 65, 72]);

  const serialized = serializeProjectQuoteRevisionComparisonFile(comparisonResult);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.json);
  const parsed = parseProjectQuoteRevisionComparisonFile(serialized.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.deepEqual(parsed.comparison, comparison);

  const tamperedHistory = structuredClone(second.history);
  tamperedHistory.revisions[1].pricingSnapshot.materialCostBasis.materialYield.inputs.reverse();
  const blockedHistory = compareProjectQuoteRevisions(tamperedHistory, "dom-282-r1", "dom-282-r2");
  assert.equal(blockedHistory.status, "blocked");
  assert.equal(blockedHistory.comparison, null);

  const tamperedFile = JSON.parse(serialized.json);
  tamperedFile.comparison.materialYieldComparison.from.materialYield.inputs.reverse();
  const blockedFile = parseProjectQuoteRevisionComparisonFile(JSON.stringify(tamperedFile));
  assert.equal(blockedFile.status, "blocked");
  assert.equal(blockedFile.comparison, null);
});
