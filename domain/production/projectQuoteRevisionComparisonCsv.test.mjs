import assert from "node:assert/strict";
import test from "node:test";

import {
  parseProjectQuoteRevisionComparisonFile,
  serializeProjectQuoteRevisionComparisonFile,
  PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES,
  PROJECT_QUOTE_REVISION_COMPARISON_MAX_LINE_CHANGES
} from "./projectQuoteRevisionComparisonFile.ts";
import { compareProjectQuoteRevisionMaterialYieldGroups } from "./projectQuoteRevision.ts";
import {
  parseProjectQuoteRevisionComparisonCsv,
  PROJECT_QUOTE_REVISION_COMPARISON_CSV_COLUMNS,
  PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION,
  serializeProjectQuoteRevisionComparisonCsv
} from "./projectQuoteRevisionComparisonCsv.ts";


function parseCsvRecordsForTest(csv) {
  const input = csv.charCodeAt(0) === 0xfeff ? csv.slice(1) : csv;
  const records = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === '"') {
        if (input[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        cell += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ",") {
      row.push(cell);
      cell = "";
    } else if (character === "\r" || character === "\n") {
      if (character === "\r" && input[index + 1] === "\n") index += 1;
      row.push(cell);
      records.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    records.push(row);
  }
  return records;
}

function encodeCsvCellForTest(value) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

function quoteAdjustmentLine(category, description, sourceId, sourceReference, amount) {
  return { category, description, quantity: 1, unit: "kalem", unitPriceMinor: amount, lineTotalMinor: amount,
    currencyCode: "TRY", sourceReference, sourceType: "quote-adjustment", sourceId };
}
function quoteAdjustmentChanges() {
  return [
    { type: "changed", from: quoteAdjustmentLine("waste", "Manuel fire", "waste-adjustment-changed", "fire:v1", 100),
      to: quoteAdjustmentLine("waste", "Manuel fire", "waste-adjustment-changed", "fire:v2", 150) },
    { type: "added", from: null, to: quoteAdjustmentLine("waste", "Eklenen fire", "waste-adjustment-added", "fire:add:v1", 100) },
    { type: "removed", from: quoteAdjustmentLine("waste", "Eski fire", "waste-adjustment-removed", "fire:remove:v1", 25), to: null },
    { type: "changed", from: quoteAdjustmentLine("profit", "Manuel kâr", "profit-adjustment-changed", "profit:v1", 300),
      to: quoteAdjustmentLine("profit", "Manuel kâr", "profit-adjustment-changed", "profit:v2", 350) },
    { type: "added", from: null, to: quoteAdjustmentLine("profit", "Eklenen kâr", "profit-adjustment-added", "profit:add:v1", 200) },
    { type: "removed", from: quoteAdjustmentLine("profit", "Eski kâr", "profit-adjustment-removed", "profit:remove:v1", 50), to: null }
  ];
}
function assertQuoteAdjustmentProvenance(comparison, expectedGrandTotalDeltaMinor = 1075, expectedToGrandTotalMinor = 11075) {
  const changes = comparison.lineChanges.filter(change => (change.from ?? change.to)?.sourceType === "quote-adjustment");
  assert.equal(changes.length, 6);
  assert.deepEqual(changes.reduce((counts, change) => { counts[change.type] += 1; return counts; }, { added: 0, removed: 0, changed: 0 }),
    { added: 2, removed: 2, changed: 2 });
  const summarize = line => line === null ? null : {
    sourceReference: line.sourceReference, lineTotalMinor: line.lineTotalMinor, category: line.category,
    sourceType: line.sourceType, unit: line.unit, currencyCode: line.currencyCode, quantity: line.quantity
  };
  const actual = changes.map(change => ({
    sourceId: (change.from ?? change.to).sourceId, type: change.type,
    from: summarize(change.from), to: summarize(change.to)
  })).sort((a, b) => a.sourceId < b.sourceId ? -1 : a.sourceId > b.sourceId ? 1 : 0);
  assert.deepEqual(actual, [
    { sourceId: "profit-adjustment-added", type: "added", from: null, to: {
      sourceReference: "profit:add:v1", lineTotalMinor: 200, category: "profit", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    } },
    { sourceId: "profit-adjustment-changed", type: "changed", from: {
      sourceReference: "profit:v1", lineTotalMinor: 300, category: "profit", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    }, to: {
      sourceReference: "profit:v2", lineTotalMinor: 350, category: "profit", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    } },
    { sourceId: "profit-adjustment-removed", type: "removed", from: {
      sourceReference: "profit:remove:v1", lineTotalMinor: 50, category: "profit", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    }, to: null },
    { sourceId: "waste-adjustment-added", type: "added", from: null, to: {
      sourceReference: "fire:add:v1", lineTotalMinor: 100, category: "waste", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    } },
    { sourceId: "waste-adjustment-changed", type: "changed", from: {
      sourceReference: "fire:v1", lineTotalMinor: 100, category: "waste", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    }, to: {
      sourceReference: "fire:v2", lineTotalMinor: 150, category: "waste", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    } },
    { sourceId: "waste-adjustment-removed", type: "removed", from: {
      sourceReference: "fire:remove:v1", lineTotalMinor: 25, category: "waste", sourceType: "quote-adjustment", unit: "kalem", currencyCode: "TRY", quantity: 1
    }, to: null }
  ]);
  assert.equal(comparison.categoryDeltasMinor.waste, 125);
  assert.equal(comparison.categoryDeltasMinor.profit, 200);
  assert.equal(comparison.grandTotalDeltaMinor, expectedGrandTotalDeltaMinor);
  assert.equal(comparison.toGrandTotalMinor, expectedToGrandTotalMinor);
}

function readyComparisonResult() {
  return {
    status: "ready",
    diagnostics: [],
    comparison: {
      schemaVersion: 1,
      projectId: "project-42",
      fromRevisionId: "quote-r1",
      fromRevisionNumber: 1,
      toRevisionId: "quote-r2",
      toRevisionNumber: 2,
      currencyCode: "TRY",
      fromGrandTotalMinor: 10000,
      toGrandTotalMinor: 11075,
      grandTotalDeltaMinor: 1075,
      categoryDeltasMinor: {
        material: 1250, hardware: 0, labor: -500, operation: 0, waste: 125, profit: 200
      },
      lineChanges: [
        {
          type: "changed",
          from: {
            category: "material", description: "MDF Lam 18", quantity: 2, unit: "m2",
            unitPriceMinor: 2000, lineTotalMinor: 4000, currencyCode: "TRY",
            sourceReference: "material-list-v1", sourceType: "production-consumption",
            sourceId: "mdf-18", sourcePartIds: ["part-a", "part-b"], edgeDirection: "top"
          },
          to: {
            category: "material", description: "MDF Lam 18", quantity: 2, unit: "m2",
            unitPriceMinor: 2500, lineTotalMinor: 5000, currencyCode: "TRY",
            sourceReference: "material-list-v2", sourceType: "production-consumption",
            sourceId: "mdf-18", sourcePartIds: ["part-a", "part-b"], edgeDirection: "top"
          }
        },
        {
          type: "added", from: null,
          to: {
            category: "material", description: "Kenar bandı PVC (sağ)", quantity: 250, unit: "mm",
            unitPriceMinor: 1, lineTotalMinor: 250, currencyCode: "TRY",
            sourceReference: "edge-catalog-mm-v1", sourceType: "production-consumption",
            sourceId: "pvc-1", sourcePartIds: ["part-edge"], edgeDirection: "right"
          }
        },
        {
          type: "removed",
          from: {
            category: "labor", description: "Dolap montajı", quantity: 1, unit: "h",
            unitPriceMinor: 500, lineTotalMinor: 500, currencyCode: "TRY",
            sourceReference: "labor-tariff-v1", sourceType: "labor-operation",
            sourceId: "assembly", tariffId: "labor-hourly"
          },
          to: null
        },
        ...quoteAdjustmentChanges()
      ]
    }
  };
}

function materialYieldBasisSnapshot(schemaVersion, partIds, totalQuantity, netAreaM2) {
  const yieldPercent = 80;
  const grossAreaM2 = netAreaM2 * 1.25;
  const line = {
    material: "MDF Lam 18",
    materialId: "mdf-18",
    thicknessMm: 18,
    partIds,
    ...(schemaVersion === 2 ? { totalQuantity } : {}),
    netAreaM2,
    status: "ready",
    yieldPercent,
    grossAreaM2,
    wasteAreaM2: grossAreaM2 - netAreaM2
  };
  return {
    basis: "net-consumption",
    materialCostBasisSchemaVersion: 3,
    materialYield: {
      schemaVersion,
      inputs: [{ materialId: "mdf-18", thicknessMm: 18, yieldPercent }],
      summary: {
        status: "ready",
        lineCount: 1,
        configuredLineCount: 1,
        unconfiguredLineCount: 0,
        lines: [line],
        totalNetAreaM2: netAreaM2,
        totalGrossAreaM2: grossAreaM2,
        totalWasteAreaM2: grossAreaM2 - netAreaM2,
        diagnostics: []
      }
    }
  };
}

function materialYieldBasisSnapshotWithGroups(groups) {
  const first = groups[0];
  const snapshot = materialYieldBasisSnapshot(2, first.partIds, first.totalQuantity, first.netAreaM2);
  const yieldSnapshot = snapshot.materialYield;
  const lines = groups.map(group => {
    const grossAreaM2 = group.netAreaM2 * 100 / group.yieldPercent;
    return {
      material: group.material,
      materialId: group.materialId,
      thicknessMm: group.thicknessMm,
      partIds: [...group.partIds],
      totalQuantity: group.totalQuantity,
      netAreaM2: group.netAreaM2,
      status: "ready",
      yieldPercent: group.yieldPercent,
      grossAreaM2,
      wasteAreaM2: grossAreaM2 - group.netAreaM2
    };
  });
  yieldSnapshot.inputs = groups.map(group => ({
    materialId: group.materialId,
    thicknessMm: group.thicknessMm,
    yieldPercent: group.yieldPercent
  }));
  yieldSnapshot.summary = {
    ...yieldSnapshot.summary,
    status: "ready",
    lineCount: lines.length,
    configuredLineCount: lines.length,
    unconfiguredLineCount: 0,
    lines,
    totalNetAreaM2: lines.reduce((sum, line) => sum + line.netAreaM2, 0),
    totalGrossAreaM2: lines.reduce((sum, line) => sum + line.grossAreaM2, 0),
    totalWasteAreaM2: lines.reduce((sum, line) => sum + line.wasteAreaM2, 0),
    diagnostics: []
  };
  return snapshot;
}


test("CSV v5 carries strict yield-group rows and preserves legacy unknown quantity", () => {
  const original = readyComparisonResult();
  const from = materialYieldBasisSnapshot(1, ["part-a"], undefined, 1);
  const to = materialYieldBasisSnapshot(2, ["part-a", "part-b"], 2, 1.5);
  original.comparison.materialYieldComparison = {
    from,
    to,
    groupChanges: compareProjectQuoteRevisionMaterialYieldGroups(from, to)
  };

  const serialized = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.csv);
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  const records = parseCsvRecordsForTest(serialized.csv);
  const header = records[0];
  const basisIndex = header.indexOf("yieldBasisJson");
  const groupIndex = header.indexOf("yieldGroupJson");
  const groupRows = records.filter(row => row[2] === "yield-group");
  assert.ok(basisIndex >= 0);
  assert.ok(groupIndex >= 0);
  assert.equal(groupRows.length, 1);
  assert.notEqual(records[1][basisIndex], "");
  assert.notEqual(groupRows[0][groupIndex], "");

  const parsed = parseProjectQuoteRevisionComparisonCsv(serialized.csv);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.equal(parsed.formatVersion, 5);
  assert.deepEqual(parsed.comparison, original.comparison);
  const parsedYield = parsed.comparison.materialYieldComparison;
  assert.equal(parsedYield.from.materialYield.schemaVersion, 1);
  assert.equal(Object.hasOwn(parsedYield.from.materialYield.summary.lines[0], "totalQuantity"), false);
  assert.equal(parsedYield.groupChanges[0].totalQuantityDelta, null);
  assert.ok(parsedYield.groupChanges[0].changedFields.includes("totalQuantityAvailability"));

  const duplicateRows = records.map(row => [...row]);
  const duplicateIndex = duplicateRows.findIndex(row => row[2] === "yield-group");
  duplicateRows[duplicateIndex][groupIndex] = '{"type":"changed","type":"removed"}';
  const duplicateCsv = "\uFEFF" + duplicateRows.map(row => row.map(encodeCsvCellForTest).join(",")).join("\r\n") + "\r\n";
  const duplicateParsed = parseProjectQuoteRevisionComparisonCsv(duplicateCsv);
  assert.equal(duplicateParsed.status, "blocked");
  assert.equal(duplicateParsed.comparison, null);
  assert.match(duplicateParsed.diagnostics[0], /yinelenen JSON anahtarı/i);

  const alteredRows = records.map(row => [...row]);
  const alteredIndex = alteredRows.findIndex(row => row[2] === "yield-group");
  const alteredGroup = JSON.parse(alteredRows[alteredIndex][groupIndex]);
  alteredGroup.totalQuantityDelta = 7;
  alteredRows[alteredIndex][groupIndex] = JSON.stringify(alteredGroup);
  const alteredCsv = "\uFEFF" + alteredRows.map(row => row.map(encodeCsvCellForTest).join(",")).join("\r\n") + "\r\n";
  const alteredParsed = parseProjectQuoteRevisionComparisonCsv(alteredCsv);
  assert.equal(alteredParsed.status, "blocked");
  assert.equal(alteredParsed.comparison, null);
  assert.match(alteredParsed.diagnostics[0], /Verim grubu farkları doğrulanmış/i);
});


test("DOM-323 CSV v5 keeps multi-material and multi-thickness yield rows in canonical order", () => {
  const fromBasis = materialYieldBasisSnapshotWithGroups([
    { material: "Birch", materialId: "a-birch", thicknessMm: 12, partIds: ["part-a"], totalQuantity: 2, netAreaM2: 0.5, yieldPercent: 80 },
    { material: "MDF 8", materialId: "m-mdf", thicknessMm: 8, partIds: ["part-m8"], totalQuantity: 1, netAreaM2: 0.25, yieldPercent: 80 },
    { material: "MDF 16", materialId: "m-mdf", thicknessMm: 16, partIds: ["part-m16"], totalQuantity: 4, netAreaM2: 1, yieldPercent: 80 },
    { material: "Plywood", materialId: "z-ply", thicknessMm: 18, partIds: ["part-z"], totalQuantity: 3, netAreaM2: 0.75, yieldPercent: 80 }
  ]);
  const toBasis = materialYieldBasisSnapshotWithGroups([
    { material: "Oak", materialId: "b-oak", thicknessMm: 15, partIds: ["part-b"], totalQuantity: 1, netAreaM2: 0.375, yieldPercent: 80 },
    { material: "MDF 8", materialId: "m-mdf", thicknessMm: 8, partIds: ["part-m8"], totalQuantity: 2, netAreaM2: 0.375, yieldPercent: 80 },
    { material: "MDF 16", materialId: "m-mdf", thicknessMm: 16, partIds: ["part-m16"], totalQuantity: 5, netAreaM2: 1.25, yieldPercent: 80 },
    { material: "Plywood", materialId: "z-ply", thicknessMm: 18, partIds: ["part-z"], totalQuantity: 3, netAreaM2: 0.75, yieldPercent: 80 }
  ]);
  const comparison = readyComparisonResult().comparison;
  comparison.materialYieldComparison = {
    from: fromBasis,
    to: toBasis,
    groupChanges: compareProjectQuoteRevisionMaterialYieldGroups(fromBasis, toBasis)
  };

  const serialized = serializeProjectQuoteRevisionComparisonCsv({ status: "ready", comparison, diagnostics: [] });
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.csv);
  const records = parseCsvRecordsForTest(serialized.csv);
  const header = records[0];
  const rowTypeIndex = header.indexOf("rowType");
  const groupJsonIndex = header.indexOf("yieldGroupJson");
  const groupRows = records.filter(row => row[rowTypeIndex] === "yield-group");
  assert.deepEqual(
    groupRows.map(row => JSON.parse(row[groupJsonIndex]).groupId),
    ["a-birch@12", "b-oak@15", "m-mdf@8", "m-mdf@16"]
  );

  const rowTypesAfterFixedRows = records.slice(8).map(row => row[rowTypeIndex]);
  const firstGroupIndex = rowTypesAfterFixedRows.indexOf("yield-group");
  assert.ok(firstGroupIndex > 0);
  assert.ok(rowTypesAfterFixedRows.slice(0, firstGroupIndex).every(rowType => rowType === "line"));
  assert.ok(rowTypesAfterFixedRows.slice(firstGroupIndex).every(rowType => rowType === "yield-group"));

  const parsed = parseProjectQuoteRevisionComparisonCsv(serialized.csv);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.deepEqual(
    parsed.comparison.materialYieldComparison.groupChanges.map(change => change.groupId),
    ["a-birch@12", "b-oak@15", "m-mdf@8", "m-mdf@16"]
  );
  assert.deepEqual(parsed.comparison.materialYieldComparison.groupChanges, comparison.materialYieldComparison.groupChanges);
  const repeated = serializeProjectQuoteRevisionComparisonCsv(parsed);
  assert.equal(repeated.status, "ready", repeated.diagnostics.join("; "));
  assert.equal(repeated.csv, serialized.csv);
});

test("CSV v5 preserves catalog identity and blocks partial or mismatched metadata", () => {
  const original = readyComparisonResult();
  const materialChange = original.comparison.lineChanges[0];
  for (const line of [materialChange.from, materialChange.to]) {
    line.resourceType = "material";
    line.resourceId = "mdf-18";
    line.resourceUnit = "m2";
  }
  const edgeBandLine = original.comparison.lineChanges[1].to;
  edgeBandLine.resourceType = "edge-banding";
  edgeBandLine.resourceId = "pvc-1";
  edgeBandLine.resourceUnit = "mm";

  const serialized = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.csv);
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  assert.match(serialized.csv, /"fromResourceType","toResourceType","fromResourceId","toResourceId","fromResourceUnit","toResourceUnit"/);
  assert.match(serialized.csv, /"fromHardwareId","toHardwareId","fromHardwareUnit","toHardwareUnit","fromHardwareFurnitureIds","toHardwareFurnitureIds","fromHardwareSourceReferences","toHardwareSourceReferences"/);
  assert.match(serialized.csv, /"MobilyaCADQuoteRevisionComparisonCsv","5","line"/);
  const parsed = parseProjectQuoteRevisionComparisonCsv(serialized.csv);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.deepEqual(parsed.comparison, original.comparison);

  const partial = readyComparisonResult();
  partial.comparison.lineChanges[0].to.resourceType = "material";
  const partialResult = serializeProjectQuoteRevisionComparisonCsv(partial);
  assert.equal(partialResult.status, "blocked");
  assert.equal(partialResult.csv, null);
  assert.match(partialResult.diagnostics[0], /katalog kaynak metadata/i);

  const mismatched = readyComparisonResult();
  const line = mismatched.comparison.lineChanges[0].to;
  line.resourceType = "material";
  line.resourceId = "mdf-18";
  line.resourceUnit = "mm";
  const mismatchResult = serializeProjectQuoteRevisionComparisonCsv(mismatched);
  assert.equal(mismatchResult.status, "blocked");
  assert.equal(mismatchResult.csv, null);
  assert.match(mismatchResult.diagnostics[0], /katalog kaynak/i);
});

test("CSV v5 has stable columns and round-trips exact comparison metadata", () => {
  const original = readyComparisonResult();
  const serialized = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.csv);
  assert.ok(serialized.csv.startsWith("\uFEFF"));
  const header = PROJECT_QUOTE_REVISION_COMPARISON_CSV_COLUMNS.map((column => '"' + column + '"')).join(",");
  assert.ok(serialized.csv.slice(1).startsWith(header + "\r\n"));
  assert.equal(serialized.csv.split('"MobilyaCADQuoteRevisionComparisonCsv","5","line"').length - 1, 9);

  const parsed = parseProjectQuoteRevisionComparisonCsv(serialized.csv);
  assert.equal(parsed.status, "ready");
  assert.equal(parsed.formatVersion, 5);
  assert.equal(Object.keys(parsed).includes("formatVersion"), false);
  assert.deepEqual(parsed.comparison, original.comparison);
  assert.equal(parsed.comparison?.currencyCode, "TRY");
  assert.equal(parsed.comparison?.lineChanges[0].to.unit, "m2");
  assert.equal(parsed.comparison?.lineChanges[1].to.sourceReference, "edge-catalog-mm-v1");
  assert.deepEqual(parsed.comparison?.lineChanges[0].to.sourcePartIds, ["part-a", "part-b"]);
  assert.equal(parsed.comparison?.lineChanges[1].to.edgeDirection, "right");
  assert.equal(parsed.comparison?.lineChanges[2].from.tariffId, "labor-hourly");
  assertQuoteAdjustmentProvenance(parsed.comparison);
});

test("DOM-104 repeated CSV exports are byte-stable and round-trip without mutating input", () => {
  const original = readyComparisonResult();
  const comparisonSnapshot = structuredClone(original.comparison);
  const equivalentInputs = [
    original,
    { status: original.status, comparison: structuredClone(original.comparison), diagnostics: original.diagnostics },
    { status: original.status, comparison: structuredClone(original.comparison), diagnostics: original.diagnostics }
  ];
  const exports = equivalentInputs.map(input => serializeProjectQuoteRevisionComparisonCsv(input));
  assert.ok(exports.every(result => result.status === "ready" && result.csv !== null), exports.map(result => result.diagnostics.join("; ")).join("; "));
  const csvs = exports.map(result => result.csv);
  assert.equal(csvs[1], csvs[0]);
  assert.equal(csvs[2], csvs[0]);
  assert.ok(csvs[0].startsWith("\uFEFF"));
  assert.ok(csvs[0].endsWith("\r\n"));

  for (const csv of csvs) {
    const parsed = parseProjectQuoteRevisionComparisonCsv(csv);
    assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
    assert.equal(parsed.formatVersion, 5);
    assert.deepEqual(parsed.comparison, comparisonSnapshot);
  }
  assert.deepEqual(original.comparison, comparisonSnapshot);
});

test("CSV quoting round-trip preserves Turkish text, commas, quotes and embedded line breaks", () => {
  const original = readyComparisonResult();
  const escapedText = 'MDF, "özel"\r\nlam';
  original.comparison.lineChanges[0].from.description = escapedText;
  original.comparison.lineChanges[0].to.description = escapedText;
  original.comparison.lineChanges[0].to.sourceReference = 'katalog, "rev 2"';
  const serialized = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(serialized.status, "ready");
  const parsed = parseProjectQuoteRevisionComparisonCsv(serialized.csv);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.comparison, original.comparison);
  assert.match(serialized.csv, /""özel""/);
});

test("CSV preserves mm and m as separate line changes without conversion", () => {
  const original = readyComparisonResult();
  original.comparison.fromGrandTotalMinor = 10000;
  original.comparison.toGrandTotalMinor = 10000;
  original.comparison.grandTotalDeltaMinor = 0;
  original.comparison.categoryDeltasMinor = { material: 0, hardware: 0, labor: 0, operation: 0, waste: 0, profit: 0 };
  original.comparison.lineChanges = [
    {
      type: "removed",
      from: {
        category: "material", description: "PVC", quantity: 300, unit: "mm",
        unitPriceMinor: 1, lineTotalMinor: 300, currencyCode: "TRY",
        sourceType: "production-consumption", sourceId: "pvc", sourcePartIds: ["part-1"]
      },
      to: null
    },
    {
      type: "added",
      from: null,
      to: {
        category: "material", description: "PVC", quantity: 0.3, unit: "m",
        unitPriceMinor: 1000, lineTotalMinor: 300, currencyCode: "TRY",
        sourceType: "production-consumption", sourceId: "pvc", sourcePartIds: ["part-1"]
      }
    }
  ];
  const serialized = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(serialized.status, "ready");
  const parsed = parseProjectQuoteRevisionComparisonCsv(serialized.csv);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.comparison.lineChanges.map((line) => line.type), ["removed", "added"]);
  assert.equal(parsed.comparison.lineChanges[0].from.unit, "mm");
  assert.equal(parsed.comparison.lineChanges[1].to.unit, "m");
  assert.equal(parsed.comparison.grandTotalDeltaMinor, 0);
});

test("DOM-096 CSV import/export blocks duplicate line identities without partial payload", () => {
  const duplicateResult = readyComparisonResult();
  const duplicate = structuredClone(duplicateResult.comparison.lineChanges[0]);
  duplicateResult.comparison.lineChanges.push(duplicate);
  duplicateResult.comparison.categoryDeltasMinor.material += 1000;
  duplicateResult.comparison.grandTotalDeltaMinor += 1000;
  duplicateResult.comparison.toGrandTotalMinor += 1000;
  const serializedDuplicate = serializeProjectQuoteRevisionComparisonCsv(duplicateResult);
  assert.equal(serializedDuplicate.status, "blocked");
  assert.equal(serializedDuplicate.csv, null);
  assert.match(serializedDuplicate.diagnostics[0], /yineleniyor/);

  const valid = serializeProjectQuoteRevisionComparisonCsv(readyComparisonResult());
  assert.equal(valid.status, "ready");
  const records = parseCsvRecordsForTest(valid.csv);
  const header = records[0];
  const lineRow = records.find(row =>
    row[header.indexOf("rowType")] === "line" &&
    row[header.indexOf("fromDescription")] === "MDF Lam 18"
  );
  assert.ok(lineRow);
  const repeated = lineRow.slice();
  records.push(repeated);
  const totalRow = records[1];
  totalRow[header.indexOf("toGrandTotalMinor")] = "12075";
  totalRow[header.indexOf("grandTotalDeltaMinor")] = "2075";
  for (const row of records.slice(2)) {
    row[header.indexOf("toGrandTotalMinor")] = "12075";
    row[header.indexOf("grandTotalDeltaMinor")] = "2075";
  }
  const materialRow = records.find(row =>
    row[header.indexOf("rowType")] === "category" &&
    row[header.indexOf("category")] === "material"
  );
  assert.ok(materialRow);
  materialRow[header.indexOf("categoryDeltaMinor")] = "2250";
  const duplicateCsv = "\uFEFF" + records.map(row => row.map(encodeCsvCellForTest).join(",")).join("\r\n") + "\r\n";
  const parsedDuplicate = parseProjectQuoteRevisionComparisonCsv(duplicateCsv);
  assert.equal(parsedDuplicate.status, "blocked");
  assert.equal(parsedDuplicate.comparison, null);
  assert.match(parsedDuplicate.diagnostics[0], /yineleniyor/);
});

test("DOM-101 CSV records accept BOM and CRLF/LF/CR separators without changing data", () => {
  const original = readyComparisonResult();
  const serialized = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(serialized.status, "ready");
  assert.ok(serialized.csv.startsWith("\uFEFF"));
  const body = serialized.csv.slice(1);
  const variants = [
    ["CRLF with BOM", serialized.csv],
    ["CRLF without BOM", body],
    ["LF with BOM", "\uFEFF" + body.replaceAll("\r\n", "\n")],
    ["CR with BOM", "\uFEFF" + body.replaceAll("\r\n", "\r")]
  ];
  for (const [label, csv] of variants) {
    const parsed = parseProjectQuoteRevisionComparisonCsv(csv);
    assert.equal(parsed.status, "ready", label);
    assert.deepEqual(parsed.comparison, original.comparison, label);
  }
});

test("DOM-101 malformed quote and record boundaries fail closed without partial comparison", () => {
  const valid = serializeProjectQuoteRevisionComparisonCsv(readyComparisonResult());
  assert.equal(valid.status, "ready");
  const malformedInputs = [
    ["characters after a closing quote", valid.csv.replace('"projectId"', '"projectId"tail')],
    ["missing closing quote", valid.csv.replace('"projectId"', '"projectId')],
    ["quote inside an unquoted field", valid.csv.replace('"projectId"', 'projectId"')],
    ["unescaped quote in line text", valid.csv.replace('"MDF Lam 18"', 'MDF Lam "18"')],
    ["extra blank record", valid.csv + "\r\n"],
    ["unterminated final quoted field", valid.csv + '"unfinished']
  ];
  for (const [label, csv] of malformedInputs) {
    const parsed = parseProjectQuoteRevisionComparisonCsv(csv);
    assert.equal(parsed.status, "blocked", label);
    assert.equal(parsed.comparison, null, label);
    assert.ok(parsed.diagnostics.length > 0, label);
  }
});

test("DOM-099 CSV comparison import enforces UTF-8 size and line-change limits without partial data", () => {
  const maxBytes = PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES;
  const oversizedUtf8 = "\uFEFF" + "é".repeat(Math.ceil((maxBytes - 3) / 2) + 1);
  assert.ok(oversizedUtf8.length < maxBytes);
  assert.ok(new TextEncoder().encode(oversizedUtf8).byteLength > maxBytes);
  const oversized = parseProjectQuoteRevisionComparisonCsv(oversizedUtf8);
  assert.equal(oversized.status, "blocked");
  assert.equal(oversized.comparison, null);
  assert.match(oversized.diagnostics[0], /1 MiB/);

  const validEmpty = serializeProjectQuoteRevisionComparisonCsv(emptyComparisonResult());
  assert.equal(validEmpty.status, "ready", validEmpty.diagnostics.join("; "));
  assert.ok(new TextEncoder().encode(validEmpty.csv).byteLength <= maxBytes);
  const records = parseCsvRecordsForTest(validEmpty.csv);
  const header = records[0];
  const total = records[1];
  const index = name => header.indexOf(name);
  const lineRow = sourceId => {
    const row = Array(header.length).fill("");
    for (const name of header.slice(0, 12)) {
      row[index(name)] = total[index(name)];
    }
    row[index("rowType")] = "line";
    row[index("category")] = "material";
    row[index("changeType")] = "added";
    row[index("toDescription")] = "Bounded CSV test";
    row[index("toQuantity")] = "1";
    row[index("toUnit")] = "adet";
    row[index("toUnitPriceMinor")] = "0";
    row[index("toLineTotalMinor")] = "0";
    row[index("toLineCurrencyCode")] = "TRY";
    row[index("toSourceType")] = "quote-adjustment";
    row[index("toSourceId")] = sourceId;
    return row;
  };
  for (let i = 0; i <= PROJECT_QUOTE_REVISION_COMPARISON_MAX_LINE_CHANGES; i += 1) {
    records.push(lineRow("dom-099-line-" + i));
  }
  const oversizedRows = "\uFEFF" + records.map(row => row.map(encodeCsvCellForTest).join(",")).join("\r\n") + "\r\n";
  assert.ok(new TextEncoder().encode(oversizedRows).byteLength <= maxBytes);
  const parsedRows = parseProjectQuoteRevisionComparisonCsv(oversizedRows);
  assert.equal(parsedRows.status, "blocked");
  assert.equal(parsedRows.comparison, null);
  assert.match(parsedRows.diagnostics[0], /2\.000/);
});


test("DOM-323 CSV parser enforces exact UTF-8 byte and aggregate record-count boundaries", () => {
  const maxBytes = PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES;
  const exactBytes = parseProjectQuoteRevisionComparisonCsv("x".repeat(maxBytes));
  assert.equal(exactBytes.status, "blocked");
  assert.match(exactBytes.diagnostics[0], /genel toplam ve altı kategori/i);
  assert.doesNotMatch(exactBytes.diagnostics[0], /1 MiB/i);

  const overBytes = parseProjectQuoteRevisionComparisonCsv("x".repeat(maxBytes + 1));
  assert.equal(overBytes.status, "blocked");
  assert.match(overBytes.diagnostics[0], /1 MiB/i);

  const maximumRecords = 8 + PROJECT_QUOTE_REVISION_COMPARISON_MAX_LINE_CHANGES + 10_000;
  const exactRecords = parseProjectQuoteRevisionComparisonCsv(Array(maximumRecords).fill("x").join("\n"));
  assert.equal(exactRecords.status, "blocked");
  assert.match(exactRecords.diagnostics[0], /sütun başlığı/i);
  assert.doesNotMatch(exactRecords.diagnostics[0], /kayıt sınırını/i);

  const overRecords = parseProjectQuoteRevisionComparisonCsv(Array(maximumRecords + 1).fill("x").join("\n"));
  assert.equal(overRecords.status, "blocked");
  assert.match(overRecords.diagnostics[0], /kayıt sınırını/i);
});

test("CSV rejects inconsistent category deltas, malformed quoting and unknown headers", () => {
  const valid = serializeProjectQuoteRevisionComparisonCsv(readyComparisonResult());
  assert.equal(valid.status, "ready");
  const categoryTampered = valid.csv.replace('"material","1250",""', '"material","9999",""');
  const parsedCategoryTampered = parseProjectQuoteRevisionComparisonCsv(categoryTampered);
  assert.equal(parsedCategoryTampered.status, "blocked");
  assert.equal(parsedCategoryTampered.comparison, null);
  assert.equal(parseProjectQuoteRevisionComparisonCsv(valid.csv.replace('"MDF Lam 18"', '"MDF Lam 18')).comparison, null);
  const unknownHeader = valid.csv.replace('"projectId"', '"extraField"');
  assert.equal(parseProjectQuoteRevisionComparisonCsv(unknownHeader).status, "blocked");
});

test("CSV fails closed for blocked input and round-trips absent optional metadata", () => {
  const blocked = serializeProjectQuoteRevisionComparisonCsv({
    status: "blocked", comparison: null, diagnostics: ["currency mismatch"]
  });
  assert.equal(blocked.status, "blocked");
  assert.equal(blocked.csv, null);

  const original = readyComparisonResult();
  delete original.comparison.lineChanges[1].to.sourceReference;
  delete original.comparison.lineChanges[1].to.sourcePartIds;
  delete original.comparison.lineChanges[1].to.edgeDirection;
  const serialized = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(serialized.status, "ready");
  const parsed = parseProjectQuoteRevisionComparisonCsv(serialized.csv);
  assert.equal(parsed.status, "ready");
  assert.equal(parsed.comparison.lineChanges[1].to.sourceReference, undefined);
  assert.equal(parsed.comparison.lineChanges[1].to.sourcePartIds, undefined);
  assert.equal(parsed.comparison.lineChanges[1].to.edgeDirection, undefined);
});

test("CSV represents an empty comparison with total and category rows only", () => {
  const original = readyComparisonResult();
  original.comparison.fromGrandTotalMinor = 10000;
  original.comparison.toGrandTotalMinor = 10000;
  original.comparison.grandTotalDeltaMinor = 0;
  original.comparison.categoryDeltasMinor = { material: 0, hardware: 0, labor: 0, operation: 0, waste: 0, profit: 0 };
  original.comparison.lineChanges = [];
  const serialized = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(serialized.status, "ready");
  const parsed = parseProjectQuoteRevisionComparisonCsv(serialized.csv);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.comparison.lineChanges, []);
});


function emptyComparisonResult() {
  const result = readyComparisonResult();
  result.comparison.fromGrandTotalMinor = 10000;
  result.comparison.toGrandTotalMinor = 10000;
  result.comparison.grandTotalDeltaMinor = 0;
  result.comparison.categoryDeltasMinor = { material: 0, hardware: 0, labor: 0, operation: 0, waste: 0, profit: 0 };
  result.comparison.lineChanges = [];
  return result;
}


function hardwareBOMComparisonResult() {
  const result = emptyComparisonResult();
  const from = {
    category: "hardware", description: "Menteşe seti", quantity: 2, unit: "adet",
    unitPriceMinor: 50, lineTotalMinor: 100, currencyCode: "TRY",
    sourceReference: "hardware-price:v1", sourceType: "production-consumption", sourceId: "hinge-line",
    hardwareId: "hinge-bom-01", hardwareUnit: "adet", hardwareFurnitureIds: ["cabinet-a", "cabinet-b"],
    hardwareSourceReferences: ["bom-source-1", "bom-source-2"]
  };
  const to = { ...from, unitPriceMinor: 75, lineTotalMinor: 150, sourceReference: "hardware-price:v2",
    hardwareSourceReferences: ["bom-source-2", "bom-source-3"] };
  result.comparison.lineChanges = [{ type: "changed", from, to }];
  result.comparison.fromGrandTotalMinor = 10000;
  result.comparison.toGrandTotalMinor = 10050;
  result.comparison.grandTotalDeltaMinor = 50;
  result.comparison.categoryDeltasMinor.hardware = 50;
  return result;
}
test("DOM-126d CSV v5 round-trips hardware BOM provenance and rejects partial or unsorted metadata", () => {
  const original = hardwareBOMComparisonResult();
  const serialized = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.csv);
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  assert.match(serialized.csv, /"fromHardwareId","toHardwareId","fromHardwareUnit","toHardwareUnit","fromHardwareFurnitureIds","toHardwareFurnitureIds","fromHardwareSourceReferences","toHardwareSourceReferences"/);
  const parsed = parseProjectQuoteRevisionComparisonCsv(serialized.csv);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.equal(parsed.formatVersion, 5);
  assert.deepEqual(parsed.comparison, original.comparison);
  assert.equal(Object.keys(parsed).includes("formatVersion"), false);

  const jsonExport = serializeProjectQuoteRevisionComparisonFile(original);
  assert.equal(jsonExport.status, "ready", jsonExport.diagnostics.join("; "));
  assert.equal(JSON.parse(jsonExport.json).schemaVersion, 3);
  const jsonParsed = parseProjectQuoteRevisionComparisonFile(jsonExport.json);
  assert.equal(jsonParsed.status, "ready", jsonParsed.diagnostics.join("; "));
  assert.deepEqual(jsonParsed.comparison, original.comparison);

  const records = parseCsvRecordsForTest(serialized.csv);
  const header = records[0];
  const index = name => header.indexOf(name);
  const lineIndex = records.findIndex(row => row[index("rowType")] === "line");
  assert.ok(lineIndex > 0);

  const partialRecords = records.map(row => [...row]);
  partialRecords[lineIndex][index("toHardwareUnit")] = "";
  const partialCsv = "\uFEFF" + partialRecords.map(row => row.map(encodeCsvCellForTest).join(",")).join("\r\n") + "\r\n";
  const partial = parseProjectQuoteRevisionComparisonCsv(partialCsv);
  assert.equal(partial.status, "blocked");
  assert.equal(partial.comparison, null);
  assert.equal(partial.formatVersion, undefined);

  const unsortedRecords = records.map(row => [...row]);
  unsortedRecords[lineIndex][index("toHardwareSourceReferences")] = JSON.stringify(["bom-source-3", "bom-source-2"]);
  const unsortedCsv = "\uFEFF" + unsortedRecords.map(row => row.map(encodeCsvCellForTest).join(",")).join("\r\n") + "\r\n";
  const unsorted = parseProjectQuoteRevisionComparisonCsv(unsortedCsv);
  assert.equal(unsorted.status, "blocked");
  assert.equal(unsorted.comparison, null);
  assert.equal(unsorted.formatVersion, undefined);
});

test("legacy CSV v3 still round-trips resource identity without hardware BOM columns", () => {
  const original = readyComparisonResult();
  for (const line of [original.comparison.lineChanges[0].from, original.comparison.lineChanges[0].to]) {
    line.resourceType = "material";
    line.resourceId = "mdf-18";
    line.resourceUnit = "m2";
  }
  const edgeBandLine = original.comparison.lineChanges[1].to;
  edgeBandLine.resourceType = "edge-banding";
  edgeBandLine.resourceId = "pvc-1";
  edgeBandLine.resourceUnit = "mm";

  const v4 = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(v4.status, "ready", v4.diagnostics.join("; "));
  const v3 = toLegacyV3Csv(v4.csv);
  const parsed = parseProjectQuoteRevisionComparisonCsv(v3);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.equal(parsed.formatVersion, 3);
  assert.deepEqual(parsed.comparison, original.comparison);
  assert.equal(parsed.comparison.lineChanges[0].from.resourceId, "mdf-18");
  assert.equal(parsed.comparison.lineChanges[1].to.resourceUnit, "mm");
  assert.doesNotMatch(v3.split("\r\n", 1)[0], /HardwareId|HardwareUnit|HardwareFurnitureIds|HardwareSourceReferences/);
});

function toLegacyV1Csv(csv) {
  const records = parseCsvRecordsForTest(csv);
  const legacyColumnCount = PROJECT_QUOTE_REVISION_COMPARISON_CSV_COLUMNS.length - 28;
  return records.map((row, index) => {
    if (index > 0) row[1] = "1";
    return row.slice(0, legacyColumnCount).map(encodeCsvCellForTest).join(",");
  }).join("\r\n") + "\r\n";
}

function toLegacyV2Csv(csv) {
  const records = parseCsvRecordsForTest(csv);
  const legacyColumnCount = PROJECT_QUOTE_REVISION_COMPARISON_CSV_COLUMNS.length - 16;
  return records.map((row, index) => {
    if (index > 0) row[1] = "2";
    return row.slice(0, legacyColumnCount).map(encodeCsvCellForTest).join(",");
  }).join("\r\n") + "\r\n";
}


function toLegacyV3Csv(csv) {
  const records = parseCsvRecordsForTest(csv);
  const legacyColumnCount = PROJECT_QUOTE_REVISION_COMPARISON_CSV_COLUMNS.length - 10;
  return records.map((row, index) => {
    if (index > 0) row[1] = "3";
    return row.slice(0, legacyColumnCount).map(encodeCsvCellForTest).join(",");
  }).join("\r\n") + "\r\n";
}

function toLegacyV4Csv(csv) {
  const records = parseCsvRecordsForTest(csv).filter((row, index) => index === 0 || row[2] !== "yield-group");
  const legacyColumnCount = PROJECT_QUOTE_REVISION_COMPARISON_CSV_COLUMNS.length - 2;
  return records.map((row, index) => {
    if (index > 0) row[1] = "4";
    return row.slice(0, legacyColumnCount).map(encodeCsvCellForTest).join(",");
  }).join("\r\n") + "\r\n";
}

test("legacy CSV v4 remains readable after the v5 yield-group extension", () => {
  const original = readyComparisonResult();
  const current = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(current.status, "ready", current.diagnostics.join("; "));
  const legacy = toLegacyV4Csv(current.csv);
  const parsed = parseProjectQuoteRevisionComparisonCsv(legacy);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.equal(parsed.formatVersion, 4);
  assert.deepEqual(parsed.comparison, original.comparison);
  assert.doesNotMatch(legacy.split("\r\n", 1)[0], /yieldBasisJson|yieldGroupJson/);
});

test("DOM-072 CSV v5 round-trip preserves roll count, lengths and source references", () => {
  const original = readyComparisonResult();
  const from = {
    category: "material", description: "PVC rulo satın alımı", quantity: 1, unit: "rulo",
    unitPriceMinor: 15000, lineTotalMinor: 15000, currencyCode: "TRY",
    sourceReference: "roll-prices:v1", sourceType: "production-consumption", sourceId: "pvc-roll",
    sourcePartIds: ["part-a", "part-b"], rollCount: 1, rollLengthMm: 100000,
    purchasedLengthMm: 100000, furnitureIds: ["cabinet-a"],
    planSourceReference: "roll-spec:v1", priceSourceReference: "roll-prices:v1"
  };
  const to = { ...from, quantity: 2, unitPriceMinor: 18000, lineTotalMinor: 36000,
    sourceReference: "roll-prices:v2", rollCount: 2, purchasedLengthMm: 200000,
    planSourceReference: "roll-spec:v2", priceSourceReference: "roll-prices:v2" };
  original.comparison.lineChanges.push({ type: "changed", from, to });
  original.comparison.fromGrandTotalMinor += from.lineTotalMinor;
  original.comparison.toGrandTotalMinor += to.lineTotalMinor;
  original.comparison.grandTotalDeltaMinor = original.comparison.toGrandTotalMinor - original.comparison.fromGrandTotalMinor;
  original.comparison.categoryDeltasMinor.material += to.lineTotalMinor - from.lineTotalMinor;

  const serialized = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.csv);
  assert.match(serialized.csv, /"fromRollCount","toRollCount"/);
  assert.match(serialized.csv, /"fromPlanSourceReference","toPlanSourceReference"/);
  const parsed = parseProjectQuoteRevisionComparisonCsv(serialized.csv);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  const rollChange = parsed.comparison.lineChanges.find(change => (change.from ?? change.to)?.unit === "rulo");
  assert.ok(rollChange);
  assert.deepEqual(rollChange.from, from);
  assert.deepEqual(rollChange.to, to);
});

test("DOM-072 CSV v2 blocks inconsistent roll metadata instead of partial export", () => {
  const candidate = emptyComparisonResult();
  candidate.comparison.lineChanges = [{
    type: "added", from: null, to: {
      category: "material", description: "PVC rulo", quantity: 2, unit: "rulo",
      unitPriceMinor: 10000, lineTotalMinor: 20000, currencyCode: "TRY",
      sourceType: "production-consumption", sourceId: "pvc-roll", sourcePartIds: ["part-a"],
      rollCount: 2, rollLengthMm: 100000, purchasedLengthMm: 100000, furnitureIds: ["cabinet-a"]
    }
  }];
  candidate.comparison.fromGrandTotalMinor = 0;
  candidate.comparison.toGrandTotalMinor = 20000;
  candidate.comparison.grandTotalDeltaMinor = 20000;
  candidate.comparison.categoryDeltasMinor.material = 20000;
  const serialized = serializeProjectQuoteRevisionComparisonCsv(candidate);
  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.csv, null);
});

test("legacy CSV v2 remains readable with its roll columns", () => {
  const original = emptyComparisonResult();
  const rollLine = {
    category: "material", description: "PVC rulo", quantity: 1, unit: "rulo",
    unitPriceMinor: 1000, lineTotalMinor: 1000, currencyCode: "TRY",
    sourceType: "production-consumption", sourceId: "pvc-roll", sourcePartIds: ["part-a"],
    rollCount: 1, rollLengthMm: 100000, purchasedLengthMm: 100000, furnitureIds: ["cabinet-a"],
    planSourceReference: "roll-spec:v1", priceSourceReference: "roll-prices:v1"
  };
  original.comparison.lineChanges.push({ type: "added", from: null, to: rollLine });
  original.comparison.toGrandTotalMinor = 11000;
  original.comparison.grandTotalDeltaMinor = 1000;
  original.comparison.categoryDeltasMinor.material = 1000;
  const current = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(current.status, "ready");
  const legacy = toLegacyV2Csv(current.csv);
  const parsed = parseProjectQuoteRevisionComparisonCsv(legacy);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.deepEqual(parsed.comparison, original.comparison);
});

test("DOM-072 legacy CSV v1 without roll metadata remains readable", () => {
  const original = emptyComparisonResult();
  const current = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(current.status, "ready");
  const legacy = toLegacyV1Csv(current.csv);
  const parsed = parseProjectQuoteRevisionComparisonCsv(legacy);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.comparison, original.comparison);
  assert.equal(parsed.comparison.lineChanges.length, 0);
});


test("DOM-100 JSON v2 and CSV v5 preserve comparison data across cross-format round-trips and fail closed", () => {
  const original = readyComparisonResult();
  for (const line of [original.comparison.lineChanges[0].from, original.comparison.lineChanges[0].to]) {
    line.resourceType = "material";
    line.resourceId = "mdf-18";
    line.resourceUnit = "m2";
  }
  const edgeBandLine = original.comparison.lineChanges[1].to;
  edgeBandLine.resourceType = "edge-banding";
  edgeBandLine.resourceId = "pvc-1";
  edgeBandLine.resourceUnit = "mm";

  const jsonExport = serializeProjectQuoteRevisionComparisonFile(original);
  assert.equal(jsonExport.status, "ready", jsonExport.diagnostics.join("; "));
  assert.equal(JSON.parse(jsonExport.json).schemaVersion, 2);
  const jsonImport = parseProjectQuoteRevisionComparisonFile(jsonExport.json);
  assert.equal(jsonImport.status, "ready", jsonImport.diagnostics.join("; "));
  assert.deepEqual(jsonImport.comparison, original.comparison);

  const csvExport = serializeProjectQuoteRevisionComparisonCsv({
    status: jsonImport.status,
    diagnostics: jsonImport.diagnostics,
    comparison: jsonImport.comparison
  });
  assert.equal(csvExport.status, "ready", csvExport.diagnostics.join("; "));
  assert.ok(csvExport.csv);
  assert.equal(PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION, 5);
  const csvImport = parseProjectQuoteRevisionComparisonCsv(csvExport.csv);
  assert.equal(csvImport.status, "ready", csvImport.diagnostics.join("; "));
  assert.deepEqual(csvImport.comparison, original.comparison);

  const jsonFromCsv = serializeProjectQuoteRevisionComparisonFile(csvImport);
  assert.equal(jsonFromCsv.status, "ready", jsonFromCsv.diagnostics.join("; "));
  const finalJsonImport = parseProjectQuoteRevisionComparisonFile(jsonFromCsv.json);
  assert.equal(finalJsonImport.status, "ready", finalJsonImport.diagnostics.join("; "));
  assert.deepEqual(finalJsonImport.comparison, original.comparison);

  const corruptedCsv = csvExport.csv.replaceAll(
    '"MobilyaCADQuoteRevisionComparisonCsv","5","line"',
    '"MobilyaCADQuoteRevisionComparisonCsv","6","line"'
  );
  assert.notEqual(corruptedCsv, csvExport.csv);
  const rejectedCsv = parseProjectQuoteRevisionComparisonCsv(corruptedCsv);
  assert.equal(rejectedCsv.status, "blocked");
  assert.equal(rejectedCsv.comparison, null);
  assert.ok(rejectedCsv.diagnostics.length > 0);
});

test("DOM-102 CSV v1 round-trip preserves basic metadata without roll or resource columns", () => {
  const original = emptyComparisonResult();
  original.comparison.lineChanges = [
    {
      type: "changed",
      from: {
        category: "material", description: "MDF Lam 18", quantity: 2, unit: "m2",
        unitPriceMinor: 2000, lineTotalMinor: 4000, currencyCode: "TRY",
        sourceReference: "material-list-v1", sourceType: "production-consumption",
        sourceId: "mdf-18", sourcePartIds: [], edgeDirection: "top"
      },
      to: {
        category: "material", description: "MDF Lam 18", quantity: 2, unit: "m2",
        unitPriceMinor: 2500, lineTotalMinor: 5000, currencyCode: "TRY",
        sourceReference: "material-list-v2", sourceType: "production-consumption",
        sourceId: "mdf-18", sourcePartIds: [], edgeDirection: "top"
      }
    },
    {
      type: "added", from: null,
      to: {
        category: "material", description: "Edge PVC", quantity: 250, unit: "mm",
        unitPriceMinor: 1, lineTotalMinor: 250, currencyCode: "TRY",
        sourceReference: "edge-catalog-mm-v1", sourceType: "production-consumption",
        sourceId: "pvc-1", sourcePartIds: [], edgeDirection: "right"
      }
    }
  ];
  original.comparison.fromGrandTotalMinor = 4000;
  original.comparison.toGrandTotalMinor = 5250;
  original.comparison.grandTotalDeltaMinor = 1250;
  original.comparison.categoryDeltasMinor = { material: 1250, hardware: 0, labor: 0, operation: 0, waste: 0, profit: 0 };

  const current = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(current.status, "ready", current.diagnostics.join("; "));
  const legacy = toLegacyV1Csv(current.csv);
  const parsed = parseProjectQuoteRevisionComparisonCsv(legacy);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.deepEqual(parsed.comparison, original.comparison);
  assert.equal(parsed.comparison.lineChanges[0].from.unit, "m2");
  assert.equal(parsed.comparison.lineChanges[0].to.sourceReference, "material-list-v2");
  assert.equal(parsed.comparison.lineChanges[1].to.unit, "mm");
  assert.deepEqual(parsed.comparison.categoryDeltasMinor, { material: 1250, hardware: 0, labor: 0, operation: 0, waste: 0, profit: 0 });
});

test("DOM-102 CSV v2 round-trip preserves roll metadata without resource columns", () => {
  const original = emptyComparisonResult();
  const from = {
    category: "material", description: "PVC rulo", quantity: 1, unit: "rulo",
    unitPriceMinor: 15000, lineTotalMinor: 15000, currencyCode: "TRY",
    sourceReference: "roll-prices:v1", sourceType: "production-consumption", sourceId: "pvc-roll",
    sourcePartIds: ["part-a"], rollCount: 1, rollLengthMm: 100000,
    purchasedLengthMm: 100000, furnitureIds: ["cabinet-a"],
    planSourceReference: "roll-spec:v1", priceSourceReference: "roll-prices:v1"
  };
  const to = { ...from, quantity: 2, unitPriceMinor: 18000, lineTotalMinor: 36000,
    sourceReference: "roll-prices:v2", rollCount: 2, purchasedLengthMm: 200000,
    planSourceReference: "roll-spec:v2", priceSourceReference: "roll-prices:v2" };
  original.comparison.lineChanges = [{ type: "changed", from, to }];
  original.comparison.fromGrandTotalMinor = 15000;
  original.comparison.toGrandTotalMinor = 36000;
  original.comparison.grandTotalDeltaMinor = 21000;
  original.comparison.categoryDeltasMinor.material = 21000;

  const current = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(current.status, "ready", current.diagnostics.join("; "));
  const legacy = toLegacyV2Csv(current.csv);
  const parsed = parseProjectQuoteRevisionComparisonCsv(legacy);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.deepEqual(parsed.comparison, original.comparison);
  const rollChange = parsed.comparison.lineChanges.find(change => (change.from ?? change.to)?.unit === "rulo");
  assert.ok(rollChange);
  assert.equal(rollChange.from.rollCount, 1);
  assert.equal(rollChange.from.rollLengthMm, 100000);
  assert.equal(rollChange.to.rollCount, 2);
  assert.equal(rollChange.to.purchasedLengthMm, 200000);
  assert.equal(rollChange.from.resourceType, undefined);
  assert.equal(rollChange.to.resourceType, undefined);
});

test("DOM-102 CSV v5 blocks partial resource identity metadata without partial comparison", () => {
  const original = readyComparisonResult();
  const materialChange = original.comparison.lineChanges[0];
  for (const line of [materialChange.from, materialChange.to]) {
    line.resourceType = "material";
    line.resourceId = "mdf-18";
    line.resourceUnit = "m2";
  }
  const edgeBandLine = original.comparison.lineChanges[1].to;
  edgeBandLine.resourceType = "edge-banding";
  edgeBandLine.resourceId = "pvc-1";
  edgeBandLine.resourceUnit = "mm";

  const serialized = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  const records = parseCsvRecordsForTest(serialized.csv);
  const header = records[0];
  const index = name => header.indexOf(name);
  const materialRow = records.find(row =>
    row[index("rowType")] === "line" &&
    row[index("changeType")] === "changed" &&
    row[index("fromDescription")] === "MDF Lam 18");
  assert.ok(materialRow);
  materialRow[index("toResourceId")] = "";
  const tampered = "\uFEFF" + records.map(row => row.map(encodeCsvCellForTest).join(",")).join("\r\n") + "\r\n";
  const parsed = parseProjectQuoteRevisionComparisonCsv(tampered);
  assert.equal(parsed.status, "blocked");
  assert.equal(parsed.formatVersion, undefined);
  assert.equal(parsed.comparison, null);
  assert.ok(parsed.diagnostics.length > 0);

  const unsupportedHeader = records[0].map(encodeCsvCellForTest).join(",") +
    ',"extraField"' + "\r\n" +
    records.slice(1).map(row => row.map(encodeCsvCellForTest).join(",")).join("\r\n") + "\r\n";
  const unsupported = parseProjectQuoteRevisionComparisonCsv(unsupportedHeader);
  assert.equal(unsupported.status, "blocked");
  assert.equal(unsupported.formatVersion, undefined);
  assert.equal(unsupported.comparison, null);
}); 

test("DOM-102 legacy CSV v1/v2 intentionally omit catalog identity but retain line provenance", () => {
  const original = readyComparisonResult();
  const materialChange = original.comparison.lineChanges[0];
  for (const line of [materialChange.from, materialChange.to]) {
    line.resourceType = "material";
    line.resourceId = "mdf-18";
    line.resourceUnit = "m2";
  }
  const edgeBandLine = original.comparison.lineChanges[1].to;
  edgeBandLine.resourceType = "edge-banding";
  edgeBandLine.resourceId = "pvc-1";
  edgeBandLine.resourceUnit = "mm";

  const current = serializeProjectQuoteRevisionComparisonCsv(original);
  assert.equal(current.status, "ready", current.diagnostics.join("; "));
  const expected = structuredClone(original.comparison);
  for (const change of expected.lineChanges) {
    for (const line of [change.from, change.to]) {
      if (line === null) continue;
      delete line.resourceType;
      delete line.resourceId;
      delete line.resourceUnit;
    }
  }

  for (const legacy of [
    { version: 1, csv: toLegacyV1Csv(current.csv) },
    { version: 2, csv: toLegacyV2Csv(current.csv) }
  ]) {
    const parsed = parseProjectQuoteRevisionComparisonCsv(legacy.csv);
    assert.equal(parsed.status, "ready", "CSV v" + legacy.version + ": " + parsed.diagnostics.join("; "));
    assert.equal(parsed.formatVersion, legacy.version);
    assert.deepEqual(parsed.comparison, expected);
    assert.equal(parsed.comparison.lineChanges[0].from.sourceReference, "material-list-v1");
    assert.deepEqual(parsed.comparison.lineChanges[0].from.sourcePartIds, ["part-a", "part-b"]);
    assert.equal(parsed.comparison.lineChanges[1].to.sourceReference, "edge-catalog-mm-v1");
    assert.equal(parsed.comparison.lineChanges[0].from.resourceType, undefined);
    assert.equal(parsed.comparison.lineChanges[1].to.resourceId, undefined);
  }
});


test("DOM-105/106 legacy CSV v1/v2 imports preserve supported metadata across canonical CSV v5 and JSON round-trips", () => {
  const version1Source = readyComparisonResult();
  const version2Source = readyComparisonResult();

  function attachCatalogIdentity(result) {
    for (const change of result.comparison.lineChanges) {
      for (const line of [change.from, change.to]) {
        if (line === null) continue;
        if (line.category === "material" && line.unit === "m2") {
          line.resourceType = "material";
          line.resourceId = line.sourceId;
          line.resourceUnit = "m2";
        } else if (line.category === "material" && line.unit === "mm") {
          line.resourceType = "edge-banding";
          line.resourceId = line.sourceId;
          line.resourceUnit = "mm";
        } else if (line.category === "material" && line.unit === "rulo") {
          line.resourceType = "material";
          line.resourceId = line.sourceId;
          line.resourceUnit = "rulo";
        }
      }
    }
  }

  attachCatalogIdentity(version1Source);
  attachCatalogIdentity(version2Source);

  const rollFrom = {
    category: "material", description: "PVC rulo", quantity: 1, unit: "rulo",
    unitPriceMinor: 1000, lineTotalMinor: 1000, currencyCode: "TRY",
    sourceReference: "roll-prices:v1", sourceType: "production-consumption", sourceId: "pvc-roll",
    sourcePartIds: ["part-roll-a"], rollCount: 1, rollLengthMm: 100000,
    purchasedLengthMm: 100000, furnitureIds: ["cabinet-a"],
    planSourceReference: "roll-spec:v1", priceSourceReference: "roll-prices:v1",
    resourceType: "material", resourceId: "pvc-roll", resourceUnit: "rulo"
  };
  const rollTo = {
    ...rollFrom, quantity: 2, unitPriceMinor: 650, lineTotalMinor: 1300,
    sourceReference: "roll-prices:v2", rollCount: 2, purchasedLengthMm: 200000,
    planSourceReference: "roll-spec:v2", priceSourceReference: "roll-prices:v2"
  };
  version2Source.comparison.lineChanges.push({ type: "changed", from: rollFrom, to: rollTo });
  version2Source.comparison.fromGrandTotalMinor += rollFrom.lineTotalMinor;
  version2Source.comparison.toGrandTotalMinor += rollTo.lineTotalMinor;
  version2Source.comparison.grandTotalDeltaMinor =
    version2Source.comparison.toGrandTotalMinor - version2Source.comparison.fromGrandTotalMinor;
  version2Source.comparison.categoryDeltasMinor.material += rollTo.lineTotalMinor - rollFrom.lineTotalMinor;

  const sourceV1 = serializeProjectQuoteRevisionComparisonCsv(version1Source);
  const sourceV2 = serializeProjectQuoteRevisionComparisonCsv(version2Source);
  assert.equal(sourceV1.status, "ready", sourceV1.diagnostics.join("; "));
  assert.equal(sourceV2.status, "ready", sourceV2.diagnostics.join("; "));
  assert.ok(sourceV1.csv);
  assert.ok(sourceV2.csv);

  const cases = [
    { version: 1, csv: toLegacyV1Csv(sourceV1.csv) },
    { version: 2, csv: toLegacyV2Csv(sourceV2.csv) }
  ];

  for (const legacy of cases) {
    const imported = parseProjectQuoteRevisionComparisonCsv(legacy.csv);
    assert.equal(imported.status, "ready", "CSV v" + legacy.version + ": " + imported.diagnostics.join("; "));
    assert.equal(imported.formatVersion, legacy.version);
    assert.ok(imported.comparison);
    const importedSnapshot = structuredClone(imported.comparison);

    const materialChange = importedSnapshot.lineChanges.find(change =>
      (change.from ?? change.to)?.description === "MDF Lam 18");
    assert.ok(materialChange);
    assert.equal(materialChange.from.sourceReference, "material-list-v1");
    assert.deepEqual(materialChange.from.sourcePartIds, ["part-a", "part-b"]);

    const edgeBandChange = importedSnapshot.lineChanges.find(change =>
      (change.from ?? change.to)?.description === "Kenar bandı PVC (sağ)");
    assert.ok(edgeBandChange);
    assert.equal(edgeBandChange.to.sourceReference, "edge-catalog-mm-v1");
    assert.equal(edgeBandChange.to.edgeDirection, "right");

    const laborChange = importedSnapshot.lineChanges.find(change =>
      (change.from ?? change.to)?.description === "Dolap montajı");
    assert.ok(laborChange);
    assert.equal(laborChange.from.tariffId, "labor-hourly");
    assertQuoteAdjustmentProvenance(importedSnapshot, legacy.version === 2 ? 1375 : 1075, legacy.version === 2 ? 12375 : 11075);

    if (legacy.version === 1) {
      assert.equal(importedSnapshot.lineChanges.some(change => (change.from ?? change.to)?.unit === "rulo"), false);
    } else {
      const rollChange = importedSnapshot.lineChanges.find(change => (change.from ?? change.to)?.unit === "rulo");
      assert.ok(rollChange);
      assert.equal(rollChange.from.rollCount, 1);
      assert.equal(rollChange.to.rollCount, 2);
      assert.equal(rollChange.from.rollLengthMm, 100000);
      assert.equal(rollChange.to.purchasedLengthMm, 200000);
      assert.deepEqual(rollChange.from.furnitureIds, ["cabinet-a"]);
      assert.equal(rollChange.from.planSourceReference, "roll-spec:v1");
      assert.equal(rollChange.to.priceSourceReference, "roll-prices:v2");
    }

    for (const change of importedSnapshot.lineChanges) {
      for (const line of [change.from, change.to]) {
        if (line === null) continue;
        assert.equal(line.resourceType, undefined, "legacy v" + legacy.version + " must not invent catalog identity");
        assert.equal(line.resourceId, undefined, "legacy v" + legacy.version + " must not invent catalog identity");
        assert.equal(line.resourceUnit, undefined, "legacy v" + legacy.version + " must not invent catalog identity");
      }
    }

    const canonical = serializeProjectQuoteRevisionComparisonCsv(imported);
    assert.equal(canonical.status, "ready", "canonical v5 from legacy v" + legacy.version + ": " + canonical.diagnostics.join("; "));
    assert.ok(canonical.csv);
    assert.ok(canonical.csv.startsWith("\uFEFF"));
    assert.ok(canonical.csv.endsWith("\r\n"));
    const canonicalHeader = PROJECT_QUOTE_REVISION_COMPARISON_CSV_COLUMNS.map(column => '"' + column + '"').join(",");
    assert.ok(canonical.csv.slice(1).startsWith(canonicalHeader + "\r\n"));
    const canonicalRows = parseCsvRecordsForTest(canonical.csv);
    assert.ok(canonicalRows.slice(1).every(row => row[1] === "5"));

    const importedBeforeExport = structuredClone(imported.comparison);
    const repeatedCanonical = serializeProjectQuoteRevisionComparisonCsv(imported);
    assert.equal(repeatedCanonical.status, "ready");
    assert.equal(repeatedCanonical.csv, canonical.csv);
    assert.deepEqual(imported.comparison, importedBeforeExport);

    const canonicalParsed = parseProjectQuoteRevisionComparisonCsv(canonical.csv);
    assert.equal(canonicalParsed.status, "ready", canonicalParsed.diagnostics.join("; "));
    assert.equal(canonicalParsed.formatVersion, 5);
    assert.deepEqual(canonicalParsed.comparison, importedSnapshot);

    const jsonV2 = serializeProjectQuoteRevisionComparisonFile({
      status: "ready",
      comparison: canonicalParsed.comparison,
      diagnostics: []
    });
    assert.equal(jsonV2.status, "ready", "JSON v2 from legacy v" + legacy.version + ": " + jsonV2.diagnostics.join("; "));
    assert.ok(jsonV2.json);
    const jsonEnvelope = JSON.parse(jsonV2.json);
    assert.equal(jsonEnvelope.schemaVersion, 2);
    assert.deepEqual(jsonEnvelope.comparison, importedSnapshot);

    const jsonParsed = parseProjectQuoteRevisionComparisonFile(jsonV2.json);
    assert.equal(jsonParsed.status, "ready", jsonParsed.diagnostics.join("; "));
    assert.ok(jsonParsed.file);
    assert.equal(jsonParsed.file.schemaVersion, 2);
    assert.deepEqual(jsonParsed.comparison, importedSnapshot);

    const csvAfterJson = serializeProjectQuoteRevisionComparisonCsv({
      status: "ready",
      comparison: jsonParsed.comparison,
      diagnostics: []
    });
    assert.equal(csvAfterJson.status, "ready", "CSV v5 after JSON v2 from legacy v" + legacy.version + ": " + csvAfterJson.diagnostics.join("; "));
    assert.ok(csvAfterJson.csv);
    const finalCsvParsed = parseProjectQuoteRevisionComparisonCsv(csvAfterJson.csv);
    assert.equal(finalCsvParsed.status, "ready", finalCsvParsed.diagnostics.join("; "));
    assert.equal(finalCsvParsed.formatVersion, 5);
    assert.deepEqual(finalCsvParsed.comparison, importedSnapshot);
  }
});

test("DOM-324 CSV export blocks oversized nested yield metadata without returning partial output", () => {
  const quotedMaterialName = '"'.repeat(240);
  const groups = Array.from({ length: 600 }, (_, index) => {
    const suffix = String(index).padStart(4, "0");
    return {
      material: quotedMaterialName,
      materialId: "mat-" + suffix,
      thicknessMm: 18,
      partIds: ["part-" + suffix],
      totalQuantity: 1,
      netAreaM2: 0.125,
      yieldPercent: 80
    };
  });
  const to = materialYieldBasisSnapshotWithGroups(groups);
  const comparison = readyComparisonResult().comparison;
  comparison.materialYieldComparison = {
    from: null,
    to,
    groupChanges: compareProjectQuoteRevisionMaterialYieldGroups(null, to)
  };
  const input = { status: "ready", comparison, diagnostics: [] };
  const originalYieldComparison = structuredClone(comparison.materialYieldComparison);
  const json = serializeProjectQuoteRevisionComparisonFile(input);
  assert.equal(json.status, "ready", json.diagnostics.join("; "));
  assert.ok(new TextEncoder().encode(json.json).byteLength <= PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES);

  const exported = serializeProjectQuoteRevisionComparisonCsv(input);
  assert.equal(exported.status, "blocked");
  assert.equal(exported.csv, null);
  assert.match(exported.diagnostics[0], /1 MiB/);
  assert.deepEqual(comparison.materialYieldComparison, originalYieldComparison);
});


test("DOM-325 CSV v5 exporter accepts the exact UTF-8 byte ceiling and blocks the next byte", () => {
  const maxBytes = PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES;
  const maximumGroupCount = 600;
  const materialLength = 240;
  const buildInput = (groupCount, totalQuoteCount, sourceReferenceSuffix = "") => {
    const groups = Array.from({ length: groupCount }, (_, index) => {
      const quoteCount = Math.min(
        materialLength,
        Math.max(0, totalQuoteCount - index * materialLength)
      );
      const suffix = String(index).padStart(4, "0");
      return {
        material: '"'.repeat(quoteCount) + "é".repeat(materialLength - quoteCount),
        materialId: "mat-" + suffix,
        thicknessMm: 18,
        partIds: ["part-" + suffix],
        totalQuantity: 1,
        netAreaM2: 0.125,
        yieldPercent: 80
      };
    });
    const to = materialYieldBasisSnapshotWithGroups(groups);
    const comparison = readyComparisonResult().comparison;
    const firstChange = comparison.lineChanges[0];
    assert.ok(firstChange.to);
    comparison.lineChanges[0] = {
      ...firstChange,
      to: {
        ...firstChange.to,
        sourceReference: firstChange.to.sourceReference + sourceReferenceSuffix
      }
    };
    comparison.materialYieldComparison = {
      from: null,
      to,
      groupChanges: compareProjectQuoteRevisionMaterialYieldGroups(null, to)
    };
    return { status: "ready", comparison, diagnostics: [] };
  };

  let lowerGroupCount = 1;
  let upperGroupCount = maximumGroupCount;
  let groupCount = 0;
  while (lowerGroupCount <= upperGroupCount) {
    const candidateGroupCount = Math.floor((lowerGroupCount + upperGroupCount) / 2);
    const multibyteOnly = serializeProjectQuoteRevisionComparisonCsv(
      buildInput(candidateGroupCount, 0)
    );
    if (multibyteOnly.status !== "ready") {
      upperGroupCount = candidateGroupCount - 1;
      continue;
    }
    const quoteHeavy = serializeProjectQuoteRevisionComparisonCsv(
      buildInput(candidateGroupCount, candidateGroupCount * materialLength)
    );
    if (quoteHeavy.status === "blocked") {
      groupCount = candidateGroupCount;
    }
    lowerGroupCount = candidateGroupCount + 1;
  }
  assert.ok(groupCount > 0, "Find a group count where multibyte CSV fits but quote-heavy CSV exceeds the limit.");

  let low = 0;
  let high = groupCount * materialLength;
  let bestQuoteCount = -1;
  let bestCsv = null;
  while (low <= high) {
    const candidateQuoteCount = Math.floor((low + high) / 2);
    const candidate = serializeProjectQuoteRevisionComparisonCsv(
      buildInput(groupCount, candidateQuoteCount)
    );
    if (candidate.status === "ready" && candidate.csv !== null) {
      bestQuoteCount = candidateQuoteCount;
      bestCsv = candidate.csv;
      low = candidateQuoteCount + 1;
    } else {
      high = candidateQuoteCount - 1;
    }
  }

  assert.ok(bestQuoteCount >= 0, "A valid multi-group UTF-8 CSV must fit below the byte ceiling.");
  assert.ok(bestCsv);
  const encoder = new TextEncoder();
  const bestBytes = encoder.encode(bestCsv).byteLength;
  assert.ok(bestBytes <= maxBytes);
  const remainingBytes = maxBytes - bestBytes;
  assert.ok(remainingBytes <= 480, "One material-label substitution must leave a small exact-boundary adjustment.");

  const exactInput = buildInput(groupCount, bestQuoteCount, "x".repeat(remainingBytes));
  const exactFile = serializeProjectQuoteRevisionComparisonFile(exactInput);
  assert.equal(exactFile.status, "ready", exactFile.diagnostics.join("; "));
  assert.ok(exactFile.json);
  assert.ok(encoder.encode(exactFile.json).byteLength <= maxBytes);

  const beforeExport = JSON.stringify(exactInput.comparison);
  const exact = serializeProjectQuoteRevisionComparisonCsv(exactInput);
  assert.equal(exact.status, "ready", exact.diagnostics.join("; "));
  assert.ok(exact.csv);
  assert.equal(encoder.encode(exact.csv).byteLength, maxBytes);
  assert.ok(exact.csv.startsWith("\uFEFF"));
  assert.ok(exact.csv.endsWith("\r\n"));
  assert.ok(exact.csv.includes("é"), "The exported nested JSON must retain multibyte material labels.");

  const repeated = serializeProjectQuoteRevisionComparisonCsv(exactInput);
  assert.equal(repeated.status, "ready", repeated.diagnostics.join("; "));
  assert.equal(repeated.csv, exact.csv);
  const parsed = parseProjectQuoteRevisionComparisonCsv(exact.csv);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.equal(parsed.formatVersion, 5);
  assert.deepEqual(parsed.comparison, exactInput.comparison);
  assert.equal(JSON.stringify(exactInput.comparison), beforeExport);

  const overInput = buildInput(groupCount, bestQuoteCount, "x".repeat(remainingBytes + 1));
  const overFile = serializeProjectQuoteRevisionComparisonFile(overInput);
  assert.equal(overFile.status, "ready", overFile.diagnostics.join("; "));
  assert.ok(encoder.encode(overFile.json).byteLength <= maxBytes);
  const over = serializeProjectQuoteRevisionComparisonCsv(overInput);
  assert.equal(over.status, "blocked");
  assert.equal(over.csv, null);
  assert.match(over.diagnostics[0], /1 MiB/i);
});

test("DOM-326 checks a single large yield-group record before allocating its CSV-escaped copy", () => {
  const partIds = Array.from({ length: 8200 }, (_, index) =>
    "part-" + String(index).padStart(5, "0") + "-" + "x".repeat(49)
  );
  const to = materialYieldBasisSnapshotWithGroups([{
    material: "MDF Lam 18",
    materialId: "mdf-18",
    thicknessMm: 18,
    partIds,
    totalQuantity: partIds.length,
    netAreaM2: 0.125,
    yieldPercent: 80
  }]);
  const comparison = readyComparisonResult().comparison;
  comparison.materialYieldComparison = {
    from: null,
    to,
    groupChanges: compareProjectQuoteRevisionMaterialYieldGroups(null, to)
  };
  assert.equal(comparison.materialYieldComparison.groupChanges.length, 1);

  const input = { status: "ready", comparison, diagnostics: [] };
  const json = serializeProjectQuoteRevisionComparisonFile(input);
  assert.equal(json.status, "ready", json.diagnostics.join("; "));
  assert.ok(json.json);
  assert.ok(new TextEncoder().encode(json.json).byteLength <= PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES);

  const beforeExport = JSON.stringify(comparison);
  const exported = serializeProjectQuoteRevisionComparisonCsv(input);
  assert.equal(exported.status, "blocked");
  assert.equal(exported.csv, null);
  assert.match(exported.diagnostics[0], /1 MiB/);
  assert.equal(JSON.stringify(comparison), beforeExport);
});

test("DOM-396: bozuk JSON hücreleri ve opak Proxy girdileri ham mesaj sızdırmadan atomik bloklanır", () => {
  const secret = "DOM396_GIZLI_MESAJ";
  const assertNoLeak = (diagnostics) => {
    const joined = diagnostics.join("\n");
    assert.equal(joined.includes(secret), false);
    assert.equal(joined.includes("Unterminated"), false);
    assert.equal(joined.includes("position"), false);
    assert.equal(joined.includes("IsArray"), false);
    assert.equal(joined.includes("revoked"), false);
  };

  const denseInput = readyComparisonResult();
  const denseBefore = JSON.stringify(denseInput);
  const ready = serializeProjectQuoteRevisionComparisonCsv(denseInput);
  assert.equal(ready.status, "ready", ready.diagnostics.join("; "));
  assert.ok(ready.csv.includes('"project-42"'));
  assert.equal(JSON.stringify(denseInput), denseBefore);
  const roundTripped = parseProjectQuoteRevisionComparisonCsv(ready.csv);
  assert.equal(roundTripped.status, "ready", roundTripped.diagnostics.join("; "));
  assert.equal(roundTripped.comparison.projectId, "project-42");

  const malformedSourcePartIds = ready.csv.replace(
    '[""part-a"",""part-b""]',
    '[""' + secret
  );
  const blockedSourcePartIds = parseProjectQuoteRevisionComparisonCsv(malformedSourcePartIds);
  assert.equal(blockedSourcePartIds.status, "blocked");
  assert.equal(blockedSourcePartIds.comparison, null);
  assert.equal(blockedSourcePartIds.diagnostics[0], "CSV kaynak Part ID alanı JSON string listesi olmalıdır.");
  assertNoLeak(blockedSourcePartIds.diagnostics);

  const hardware = serializeProjectQuoteRevisionComparisonCsv(hardwareBOMComparisonResult());
  assert.equal(hardware.status, "ready", hardware.diagnostics.join("; "));
  const malformedHardware = hardware.csv.replace(
    '[""cabinet-a"",""cabinet-b""]',
    '[""' + secret
  );
  const blockedHardware = parseProjectQuoteRevisionComparisonCsv(malformedHardware);
  assert.equal(blockedHardware.status, "blocked");
  assert.equal(blockedHardware.comparison, null);
  assert.equal(blockedHardware.diagnostics[0], "CSV donanım mobilya ID alanı JSON string listesi olmalıdır.");
  assertNoLeak(blockedHardware.diagnostics);

  const unterminatedQuote = parseProjectQuoteRevisionComparisonCsv('"abc');
  assert.equal(unterminatedQuote.status, "blocked");
  assert.equal(unterminatedQuote.comparison, null);
  assert.equal(unterminatedQuote.diagnostics[0], "CSV tırnaklı alan kapanmamış.");

  const revoked = Proxy.revocable(readyComparisonResult(), {});
  revoked.revoke();
  const blockedSerialized = serializeProjectQuoteRevisionComparisonCsv(revoked.proxy);
  assert.equal(blockedSerialized.status, "blocked");
  assert.equal(blockedSerialized.csv, null);
  assert.equal(blockedSerialized.diagnostics[0], "Teklif karşılaştırması güvenli biçimde incelenemedi.");
  assertNoLeak(blockedSerialized.diagnostics);

  const revokedParse = Proxy.revocable({}, {});
  revokedParse.revoke();
  const blockedParse = parseProjectQuoteRevisionComparisonCsv(revokedParse.proxy);
  assert.equal(blockedParse.status, "blocked");
  assert.equal(blockedParse.comparison, null);
  assert.equal(blockedParse.diagnostics[0], "Teklif karşılaştırma CSV dosyası metin olmalıdır.");
  assertNoLeak(blockedParse.diagnostics);
});

