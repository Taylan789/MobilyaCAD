import assert from "node:assert/strict";
import testFn from "node:test";

import {
  parseProjectEdgeBandingRollCostCsv,
  PROJECT_EDGE_BANDING_ROLL_COST_CSV_COLUMNS,
  PROJECT_EDGE_BANDING_ROLL_COST_CSV_FORMAT,
  serializeProjectEdgeBandingRollCostCsv
} from "./projectEdgeBandingRollCostCsv.ts";
import { calculateProjectCostSummary } from "./projectCostSummary.ts";

function readySummary(options = {}) {
  const lineSources = [
    {
      costLineId: "edge-roll-0001",
      edgeBandingId: "pvc-a",
      rollCount: 2,
      rollLengthMm: 500,
      purchasedLengthMm: 1000,
      partIds: ["part-a", "part-z"],
      furnitureIds: ["cab-a"],
      planSourceReference: "roll-plan:v1",
      priceSourceReference: "price-list:v1"
    },
    {
      costLineId: "edge-roll-0002",
      edgeBandingId: "pvc-b",
      rollCount: 1,
      rollLengthMm: 1000,
      purchasedLengthMm: 1000,
      partIds: ["part-b"],
      furnitureIds: ["cab-b"],
      planSourceReference: "roll-plan:b",
      priceSourceReference: "price-list:b"
    }
  ];
  const lines = [
    {
      id: "edge-roll-0001",
      category: "material",
      description: "Kenar bandı rulo satın alımı — pvc-a",
      quantity: 2,
      unit: "rulo",
      unitPriceMinor: 25000,
      currencyCode: "TRY",
      sourceReference: "price-list:v1"
    },
    {
      id: "edge-roll-0002",
      category: "material",
      description: "Kenar bandı rulo satın alımı — pvc-b",
      quantity: 1,
      unit: "rulo",
      unitPriceMinor: 12000,
      currencyCode: "TRY",
      sourceReference: "price-list:b"
    }
  ];
  const calculated = calculateProjectCostSummary(lines);
  return {
    status: "ready",
    currencyCode: "TRY",
    requiredLineCount: 2,
    pricedLineCount: 2,
    missingRollSpecs: [],
    missingPrices: [],
    diagnostics: [],
    lineSources,
    costSummary: calculated,
    ...options
  };
}

function emptySummary() {
  return {
    status: "empty",
    currencyCode: null,
    requiredLineCount: 0,
    pricedLineCount: 0,
    missingRollSpecs: [],
    missingPrices: [],
    diagnostics: [],
    lineSources: [],
    costSummary: null
  };
}

function serialize(summary) {
  return serializeProjectEdgeBandingRollCostCsv(summary);
}

function parse(csv) {
  return parseProjectEdgeBandingRollCostCsv(csv);
}

function csvRecords(csv) {
  return csv.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean).map(line => {
    const cells = [];
    let value = "";
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      if (quoted) {
        if (line[i] === '"' && line[i + 1] === '"') {
          value += '"';
          i += 1;
        } else if (line[i] === '"') {
          quoted = false;
        } else value += line[i];
      } else if (line[i] === '"') quoted = true;
      else if (line[i] === ",") {
        cells.push(value);
        value = "";
      } else value += line[i];
    }
    cells.push(value);
    return cells;
  });
}

testFn("ready per-roll CSV v1 round-trips exact roll, currency, price and provenance", () => {
  const source = readySummary();
  const exported = serialize(source);
  assert.equal(exported.status, "ready");
  assert.deepEqual(exported.diagnostics, []);
  assert.ok(exported.csv.startsWith("\uFEFF"));
  assert.ok(exported.csv.includes("\r\n"));
  const parsed = parse(exported.csv);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.summary, source);
  assert.equal(parsed.summary.lineSources[0].rollCount, 2);
  assert.equal(parsed.summary.lineSources[0].purchasedLengthMm, 1000);
  assert.equal(parsed.summary.costSummary.lines[0].unit, "rulo");
  assert.equal(parsed.summary.costSummary.lines[0].lineTotalMinor, 50000);
  assert.equal(parsed.summary.costSummary.grandTotalMinor, 62000);
  assert.equal(parse(serialize(parsed.summary).csv).status, "ready");
});

testFn("empty CSV round-trips without invented currency or line", () => {
  const exported = serialize(emptySummary());
  assert.equal(exported.status, "empty");
  assert.equal(parse(exported.csv).status, "empty");
  assert.deepEqual(parse(exported.csv).summary, emptySummary());
  assert.equal(parse(exported.csv).summary.costSummary, null);
});

testFn("incomplete and blocked cost summaries never export partial CSV", () => {
  for (const status of ["incomplete", "blocked"]) {
    const source = readySummary({ status, diagnostics: ["Eksik fiyat girdisi"] });
    const exported = serialize(source);
    assert.equal(exported.status, "blocked");
    assert.equal(exported.csv, null);
    assert.ok(exported.diagnostics.length > 0);
  }
});

testFn("CSV format name, version, header and row types are explicit", () => {
  const exported = serialize(readySummary());
  const records = csvRecords(exported.csv);
  assert.deepEqual(records[0], PROJECT_EDGE_BANDING_ROLL_COST_CSV_COLUMNS);
  assert.equal(records[1][0], PROJECT_EDGE_BANDING_ROLL_COST_CSV_FORMAT);
  assert.equal(records[1][1], "1");
  assert.equal(records[1][2], "summary");
  assert.equal(records[2][2], "line");
  assert.equal(records[1].length, records[2].length);
});

testFn("parser rejects malformed text, unsupported version, format, header and row type", () => {
  assert.equal(parse("{").status, "blocked");
  assert.equal(parse({}).status, "blocked");
  const csv = serialize(readySummary()).csv;
  assert.equal(parse(csv.replace(',"1","summary"', ',"2","summary"')).status, "blocked");
  assert.equal(parse(csv.replace(PROJECT_EDGE_BANDING_ROLL_COST_CSV_FORMAT, "OtherFormat")).status, "blocked");
  assert.equal(parse(csv.replace("edgeBandingId", "catalogId")).status, "blocked");
  assert.equal(parse(csv.replace('"summary"', '"unknown"')).status, "blocked");
});

testFn("parser blocks incorrect summary counts, missing lines and invalid empty totals", () => {
  const csv = serialize(readySummary()).csv;
  assert.equal(parse(csv.replace('"2","2","62000"', '"3","3","62000"')).status, "blocked");
  const lines = csv.split("\r\n");
  const missingLine = lines.filter(line => !line.includes('"edge-roll-0002"')).join("\r\n");
  assert.equal(parse(missingLine).status, "blocked");
  const empty = serialize(emptySummary()).csv.replace('"0","0","0"', '"1","0","0"');
  assert.equal(parse(empty).status, "blocked");
});

testFn("parser recomputes cost arithmetic and rejects edited totals or prices", () => {
  const csv = serialize(readySummary()).csv;
  assert.equal(parse(csv.replace('"50000"', '"50001"')).status, "blocked");
  assert.equal(parse(csv.replace('"62000"', '"62001"')).status, "blocked");
  assert.equal(parse(csv.replace('"25000"', '"25001"')).status, "blocked");
});

testFn("parser validates roll count, unit and purchased-length arithmetic", () => {
  const csv = serialize(readySummary()).csv;
  assert.equal(parse(csv.replace('"500","1000"', '"500","999"')).status, "blocked");
  assert.equal(parse(csv.replace('"2","rulo"', '"3","rulo"')).status, "blocked");
  assert.equal(parse(csv.replace('"rulo","500"', '"metre","500"')).status, "blocked");
});

testFn("parser blocks duplicate or unsorted catalog IDs and cost-line IDs", () => {
  const csv = serialize(readySummary()).csv;
  const lines = csv.split("\r\n");
  const swapped = lines[2] + "\r\n" + lines[3];
  const reversed = lines[3] + "\r\n" + lines[2];
  assert.equal(parse(csv.replace(swapped, reversed)).status, "blocked");
  assert.equal(parse(csv.replace('"edge-roll-0002"', '"edge-roll-0001"')).status, "blocked");
});

testFn("parser requires sorted unique source IDs and valid JSON arrays", () => {
  const csv = serialize(readySummary()).csv;
  const encoded = '"[""part-a"",""part-z""]"';
  assert.equal(parse(csv.replace(encoded, '"[""part-z"",""part-a""]"')).status, "blocked");
  assert.equal(parse(csv.replace(encoded, '"[""part-a"",""part-a""]"')).status, "blocked");
  assert.equal(parse(csv.replace(encoded, '"not-json"')).status, "blocked");
});

testFn("CSV quoting preserves commas, quotes and line breaks in source references", () => {
  const source = readySummary();
  source.lineSources[0].planSourceReference = "plan, with \"quotes\"\nsecond line";
  source.lineSources[0].priceSourceReference = "prices, \"quoted\"";
  source.costSummary.lines[0].sourceReference = source.lineSources[0].priceSourceReference;
  const exported = serialize(source);
  assert.equal(exported.status, "ready");
  const parsed = parse(exported.csv);
  assert.equal(parsed.status, "ready");
  assert.equal(parsed.summary.lineSources[0].planSourceReference, "plan, with \"quotes\"\nsecond line");
  assert.equal(parsed.summary.lineSources[0].priceSourceReference, "prices, \"quoted\"");
});

testFn("serializer rejects unknown fields and inconsistent line source metadata", () => {
  const unknown = readySummary();
  unknown.extra = true;
  assert.equal(serialize(unknown).status, "blocked");
  const mismatch = readySummary();
  mismatch.lineSources[0].priceSourceReference = "different:v1";
  assert.equal(serialize(mismatch).status, "blocked");
  const quantity = readySummary();
  quantity.costSummary.lines[0].quantity = 3;
  assert.equal(serialize(quantity).status, "blocked");
});

testFn("empty provenance arrays are supported; no source identifiers are fabricated", () => {
  const source = readySummary();
  source.lineSources[0].partIds = [];
  source.lineSources[0].furnitureIds = [];
  const exported = serialize(source);
  assert.equal(exported.status, "ready");
  const parsed = parse(exported.csv);
  assert.deepEqual(parsed.summary.lineSources[0].partIds, []);
  assert.deepEqual(parsed.summary.lineSources[0].furnitureIds, []);
});

testFn("serialization and parsing do not mutate inputs and parsed summary is frozen", () => {
  const source = readySummary();
  const before = JSON.parse(JSON.stringify(source));
  const exported = serialize(source);
  assert.deepEqual(source, before);
  const parsed = parse(exported.csv);
  assert.equal(Object.isFrozen(parsed.summary), true);
  assert.equal(Object.isFrozen(parsed.summary.lineSources), true);
  assert.equal(Object.isFrozen(parsed.summary.costSummary.lines[0]), true);
});

testFn("CSV size limit blocks oversized inputs", () => {
  assert.match(parse(" ".repeat(5_000_001)).diagnostics[0], /5 MB/);
});

testFn("DOM-359 roll-cost CSV rejects sparse/accessor line-source, cost-line and source-id arrays without executing getters", () => {
  const sparseSources = readySummary();
  const sparseLineSources = [];
  sparseLineSources.length = 2;
  sparseLineSources[1] = sparseSources.lineSources[1];
  sparseSources.lineSources = sparseLineSources;
  const sparseSourcesResult = serialize(sparseSources);
  assert.equal(sparseSourcesResult.status, "blocked");
  assert.equal(sparseSourcesResult.csv, null);
  assert.match(sparseSourcesResult.diagnostics.join("; "), /Rulo maliyet kaynakları boş veya erişimci içeren öğe taşıyamaz/);
  assert.doesNotMatch(sparseSourcesResult.diagnostics.join("; "), /Cannot read properties/);

  const accessorSources = readySummary();
  let sourceGetterRuns = 0;
  const accessorLineSources = [];
  const capturedSource = accessorSources.lineSources[0];
  Object.defineProperty(accessorLineSources, "0", {
    enumerable: true,
    get() {
      sourceGetterRuns += 1;
      return capturedSource;
    }
  });
  accessorLineSources[1] = accessorSources.lineSources[1];
  accessorSources.lineSources = accessorLineSources;
  const accessorSourcesResult = serialize(accessorSources);
  assert.equal(accessorSourcesResult.status, "blocked");
  assert.equal(accessorSourcesResult.csv, null);
  assert.equal(sourceGetterRuns, 0);

  const sparseCostLines = readySummary();
  const sparseLines = [];
  sparseLines.length = 2;
  sparseLines[1] = sparseCostLines.costSummary.lines[1];
  sparseCostLines.costSummary = { ...sparseCostLines.costSummary, lines: sparseLines };
  const sparseCostLinesResult = serialize(sparseCostLines);
  assert.equal(sparseCostLinesResult.status, "blocked");
  assert.equal(sparseCostLinesResult.csv, null);
  assert.match(sparseCostLinesResult.diagnostics.join("; "), /Rulo maliyet satırları boş veya erişimci içeren öğe taşıyamaz/);
  assert.doesNotMatch(sparseCostLinesResult.diagnostics.join("; "), /Cannot read properties/);

  const accessorCostLines = readySummary();
  let costLineGetterRuns = 0;
  const accessorLines = [];
  const capturedLine = accessorCostLines.costSummary.lines[0];
  Object.defineProperty(accessorLines, "0", {
    enumerable: true,
    get() {
      costLineGetterRuns += 1;
      return capturedLine;
    }
  });
  accessorLines[1] = accessorCostLines.costSummary.lines[1];
  accessorCostLines.costSummary = { ...accessorCostLines.costSummary, lines: accessorLines };
  const accessorCostLinesResult = serialize(accessorCostLines);
  assert.equal(accessorCostLinesResult.status, "blocked");
  assert.equal(accessorCostLinesResult.csv, null);
  assert.equal(costLineGetterRuns, 0);

  const sparsePartIds = readySummary();
  const sparseIds = [];
  sparseIds.length = 2;
  sparseIds[1] = "part-z";
  sparsePartIds.lineSources[0].partIds = sparseIds;
  const sparsePartIdsResult = serialize(sparsePartIds);
  assert.equal(sparsePartIdsResult.status, "blocked");
  assert.equal(sparsePartIdsResult.csv, null);
  assert.match(sparsePartIdsResult.diagnostics.join("; "), /Part ID'leri boş veya erişimci içeren öğe taşıyamaz/);

  const accessorPartIds = readySummary();
  let partIdGetterRuns = 0;
  const accessorIds = ["part-z"];
  Object.defineProperty(accessorIds, "0", {
    enumerable: true,
    get() {
      partIdGetterRuns += 1;
      return "part-a";
    }
  });
  accessorPartIds.lineSources[0].partIds = accessorIds;
  const accessorPartIdsResult = serialize(accessorPartIds);
  assert.equal(accessorPartIdsResult.status, "blocked");
  assert.equal(accessorPartIdsResult.csv, null);
  assert.equal(partIdGetterRuns, 0);

  // Dense valid input still round-trips with mm lengths, roll quantities and provenance unchanged.
  const source = readySummary();
  const exported = serialize(source);
  assert.equal(exported.status, "ready");
  assert.deepEqual(parse(exported.csv).summary, source);
});

testFn("DOM-378 roll-cost CSV rejects accessor record fields, Proxy/class/symbol records and extended lists without executing getters or leaking trap messages", () => {
  const accessorStatus = readySummary();
  let statusGetterRuns = 0;
  Object.defineProperty(accessorStatus, "status", {
    enumerable: true,
    get() {
      statusGetterRuns += 1;
      return "ready";
    }
  });
  const accessorStatusResult = serialize(accessorStatus);
  assert.equal(accessorStatusResult.status, "blocked");
  assert.equal(accessorStatusResult.csv, null);
  assert.equal(statusGetterRuns, 0);

  const accessorRollCount = readySummary();
  let rollCountGetterRuns = 0;
  Object.defineProperty(accessorRollCount.lineSources[0], "rollCount", {
    enumerable: true,
    get() {
      rollCountGetterRuns += 1;
      return 2;
    }
  });
  assert.equal(serialize(accessorRollCount).status, "blocked");
  assert.equal(rollCountGetterRuns, 0);

  const accessorQuantity = readySummary();
  let quantityGetterRuns = 0;
  Object.defineProperty(accessorQuantity.costSummary.lines[0], "quantity", {
    enumerable: true,
    get() {
      quantityGetterRuns += 1;
      return 2;
    }
  });
  assert.equal(serialize(accessorQuantity).status, "blocked");
  assert.equal(quantityGetterRuns, 0);

  const accessorCategoryTotal = readySummary();
  let categoryGetterRuns = 0;
  const grandTotal = accessorCategoryTotal.costSummary.grandTotalMinor;
  Object.defineProperty(accessorCategoryTotal.costSummary.categoryTotalsMinor, "material", {
    enumerable: true,
    get() {
      categoryGetterRuns += 1;
      return grandTotal;
    }
  });
  assert.equal(serialize(accessorCategoryTotal).status, "blocked");
  assert.equal(categoryGetterRuns, 0);

  const accessorDiagnostics = readySummary({ status: "blocked" });
  let diagnosticsGetterRuns = 0;
  Object.defineProperty(accessorDiagnostics, "diagnostics", {
    enumerable: true,
    get() {
      diagnosticsGetterRuns += 1;
      return ["blocked-diag"];
    }
  });
  const accessorDiagnosticsResult = serialize(accessorDiagnostics);
  assert.equal(accessorDiagnosticsResult.status, "blocked");
  assert.equal(diagnosticsGetterRuns, 0);
  assert.doesNotMatch(accessorDiagnosticsResult.diagnostics.join("; "), /blocked-diag/);

  const secret = "SECRET-TRAP-MSG-378";
  const throwingProxy = new Proxy(readySummary(), {
    get() {
      throw new Error(secret);
    },
    ownKeys() {
      throw new Error(secret);
    },
    getOwnPropertyDescriptor() {
      throw new Error(secret);
    }
  });
  const proxyResult = serialize(throwingProxy);
  assert.equal(proxyResult.status, "blocked");
  assert.equal(proxyResult.csv, null);
  assert.doesNotMatch(proxyResult.diagnostics.join("; "), /SECRET-TRAP-MSG-378/);
  assert.doesNotMatch(proxyResult.diagnostics.join("; "), /Cannot read properties/);

  const extendedSources = readySummary();
  const extendedLineSources = [...extendedSources.lineSources];
  extendedLineSources.extra = 1;
  extendedSources.lineSources = extendedLineSources;
  assert.equal(serialize(extendedSources).status, "blocked");

  class SubclassArray extends Array {}
  const subclassSources = readySummary();
  subclassSources.lineSources = SubclassArray.from(subclassSources.lineSources);
  assert.equal(serialize(subclassSources).status, "blocked");

  class SummaryRecord {}
  const classInstance = new SummaryRecord();
  Object.assign(classInstance, readySummary());
  assert.equal(serialize(classInstance).status, "blocked");

  const symbolKeyed = readySummary();
  symbolKeyed[Symbol("extra")] = 1;
  assert.equal(serialize(symbolKeyed).status, "blocked");

  const nonEnumerable = readySummary();
  Object.defineProperty(nonEnumerable, "currencyCode", {
    enumerable: false,
    value: "TRY"
  });
  assert.equal(serialize(nonEnumerable).status, "blocked");

  // Dense valid input still round-trips with mm lengths, roll quantities, totals and provenance unchanged.
  const source = readySummary();
  const before = JSON.parse(JSON.stringify(source));
  const exported = serialize(source);
  assert.equal(exported.status, "ready");
  assert.deepEqual(source, before);
  const parsed = parse(exported.csv);
  assert.deepEqual(parsed.summary, source);
  assert.equal(parsed.summary.lineSources[0].rollCount, 2);
  assert.equal(parsed.summary.lineSources[0].rollLengthMm, 500);
  assert.equal(parsed.summary.lineSources[0].purchasedLengthMm, 1000);
  assert.equal(parsed.summary.costSummary.grandTotalMinor, 62000);
  assert.deepEqual(parsed.summary.lineSources[0].partIds, ["part-a", "part-z"]);
});
