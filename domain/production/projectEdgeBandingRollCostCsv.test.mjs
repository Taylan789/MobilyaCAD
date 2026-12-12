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

testFn("DOM-390 opaque Proxy reflection failures never leak trap messages in roll-cost CSV serialize, dense mm totals stay ready", () => {
  const secret = "secret-proxy-token-dom390";

  const statusTrap = new Proxy(readySummary(), {
    get(target, key) {
      if (key === "status") throw new Error(secret);
      return Reflect.get(target, key);
    }
  });
  const statusResult = serialize(statusTrap);
  // DOM-441: the descriptor copy never executes the get trap, so a get-only
  // trap on a data property no longer blocks serialization (DOM-426 precedent).
  assert.equal(statusResult.status, "ready");
  assert.deepEqual(statusResult.diagnostics, []);
  assert.deepEqual(parse(statusResult.csv).summary, readySummary());
  assert.equal(JSON.stringify(statusResult).includes(secret), false);

  const ownKeysTrap = new Proxy(readySummary(), {
    ownKeys() { throw new Error(secret); }
  });
  const ownKeysResult = serialize(ownKeysTrap);
  assert.equal(ownKeysResult.status, "blocked");
  assert.equal(ownKeysResult.csv, null);
  // DOM-440: requireExactKeys is now guarded per call, so the root ownKeys trap
  // surfaces its label diagnostic instead of the whole-serialize generic (DOM-426 precedent).
  assert.deepEqual(ownKeysResult.diagnostics, ["Rulo maliyet özeti güvenli biçimde incelenemedi."]);
  assert.equal(JSON.stringify(ownKeysResult).includes(secret), false);

  const nestedSource = readySummary();
  nestedSource.lineSources = [new Proxy(nestedSource.lineSources[0], {
    get(target, key) {
      if (key === "edgeBandingId") throw new Error(secret);
      return Reflect.get(target, key);
    }
  }), nestedSource.lineSources[1]];
  const nestedResult = serialize(nestedSource);
  // DOM-441: descriptor copy bypasses the line-source get trap entirely.
  assert.equal(nestedResult.status, "ready");
  assert.deepEqual(nestedResult.diagnostics, []);
  assert.equal(JSON.stringify(nestedResult).includes(secret), false);

  const nestedCost = readySummary();
  nestedCost.costSummary = new Proxy(nestedCost.costSummary, {
    get(target, key) {
      if (key === "status") throw new Error(secret);
      return Reflect.get(target, key);
    }
  });
  const nestedCostResult = serialize(nestedCost);
  // DOM-441: descriptor copy bypasses the cost-summary get trap entirely.
  assert.equal(nestedCostResult.status, "ready");
  assert.deepEqual(nestedCostResult.diagnostics, []);
  assert.equal(JSON.stringify(nestedCostResult).includes(secret), false);

  const source = readySummary();
  const exported = serialize(source);
  assert.equal(exported.status, "ready", exported.diagnostics.join("; "));
  const parsed = parse(exported.csv);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.summary, source);
  assert.deepEqual(parsed.summary.lineSources.map((line) => [line.edgeBandingId, line.rollCount, line.rollLengthMm, line.purchasedLengthMm, line.partIds, line.furnitureIds]),
    [["pvc-a", 2, 500, 1000, ["part-a", "part-z"], ["cab-a"]], ["pvc-b", 1, 1000, 1000, ["part-b"], ["cab-b"]]]);
  assert.equal(parsed.summary.currencyCode, "TRY");
  assert.equal(parsed.summary.costSummary.grandTotalMinor, 62000);
  assert.deepEqual(source, readySummary());

  const invalidParse = parse("not-a-csv");
  assert.equal(invalidParse.status, "blocked");
  assert.equal(invalidParse.summary, null);
  assert.deepEqual(invalidParse.diagnostics, ["CSV başlık ve özet satırı içermelidir."]);
});

testFn("DOM-440 roll-cost CSV record/list classifications never collapse revoked inputs to the whole-serialize generic", () => {
  const secret = "dom440-opaque-secret";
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
    assert.equal(result.csv, null);
    assert.deepEqual(result.diagnostics, diagnostics);
    const serialized = JSON.stringify(result.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };

  // Opaque root record classifications surface the root label diagnostic (DOM-426..439 pattern).
  assertBlocked(serialize(revoked(readySummary())), ["Rulo maliyet özeti güvenli biçimde incelenemedi."]);
  assertBlocked(serialize(throwing(readySummary())), ["Rulo maliyet özeti güvenli biçimde incelenemedi."]);
  // Dense non-record roots keep the specific diagnostic.
  assertBlocked(serialize("x"), ["Rulo maliyet özeti geçerli bir nesne olmalıdır."]);
  assertBlocked(serialize([]), ["Rulo maliyet özeti geçerli bir nesne olmalıdır."]);

  // Revoked nested lists/records surface their own label diagnostics.
  const revokedLineSources = readySummary();
  revokedLineSources.lineSources = revoked(revokedLineSources.lineSources);
  assertBlocked(serialize(revokedLineSources), ["Rulo maliyet kaynakları güvenli biçimde incelenemedi."]);

  const revokedLineSource = readySummary();
  revokedLineSource.lineSources[0] = revoked(revokedLineSource.lineSources[0]);
  assertBlocked(serialize(revokedLineSource), ["Rulo maliyetinin 1. kaynak satırı güvenli biçimde incelenemedi."]);

  const revokedPartIds = readySummary();
  revokedPartIds.lineSources[0].partIds = revoked(["part-a", "part-z"]);
  assertBlocked(serialize(revokedPartIds), ["Rulo maliyetinin 1. kaynak satırı Part ID'leri güvenli biçimde incelenemedi."]);

  const stringPartIds = readySummary();
  stringPartIds.lineSources[0].partIds = "part-a";
  assertBlocked(serialize(stringPartIds), ["Rulo maliyetinin 1. kaynak satırı Part ID'leri en fazla 10000 kimlik içeren liste olmalıdır."]);

  const revokedMissingSpecs = readySummary();
  revokedMissingSpecs.missingRollSpecs = revoked([]);
  assertBlocked(serialize(revokedMissingSpecs), ["Eksik rulo tanımları güvenli biçimde incelenemedi."]);

  const revokedCostSummary = readySummary();
  revokedCostSummary.costSummary = revoked(revokedCostSummary.costSummary);
  assertBlocked(serialize(revokedCostSummary), ["Rulo maliyet özeti maliyet satırları güvenli biçimde incelenemedi."]);

  const revokedCostLines = readySummary();
  revokedCostLines.costSummary = { ...revokedCostLines.costSummary, lines: revoked(revokedCostLines.costSummary.lines) };
  assertBlocked(serialize(revokedCostLines), ["Rulo maliyet satırları güvenli biçimde incelenemedi."]);

  const revokedCostLine = readySummary();
  revokedCostLine.costSummary = {
    ...revokedCostLine.costSummary,
    lines: [revoked(revokedCostLine.costSummary.lines[0]), revokedCostLine.costSummary.lines[1]]
  };
  assertBlocked(serialize(revokedCostLine), ["Rulo maliyetinin 1. satırı güvenli biçimde incelenemedi."]);

  const revokedCategoryTotals = readySummary();
  revokedCategoryTotals.costSummary = {
    ...revokedCategoryTotals.costSummary,
    categoryTotalsMinor: revoked(revokedCategoryTotals.costSummary.categoryTotalsMinor)
  };
  assertBlocked(serialize(revokedCategoryTotals), ["Rulo maliyet kategori toplamları güvenli biçimde incelenemedi."]);

  const revokedEmptyPrices = {
    status: "empty", currencyCode: null, requiredLineCount: 0, pricedLineCount: 0,
    missingRollSpecs: [], missingPrices: revoked([]), diagnostics: [], lineSources: [], costSummary: null
  };
  assertBlocked(serialize(revokedEmptyPrices), ["Eksik rulo fiyatları güvenli biçimde incelenemedi."]);

  const revokedBlockedDiagnostics = readySummary({ status: "blocked", diagnostics: revoked(["Eksik fiyat"]) });
  assertBlocked(serialize(revokedBlockedDiagnostics), ["Rulo maliyet tanıları güvenli biçimde incelenemedi."]);

  // Strengthened dense-list guard: subclass/extended lists block with their specific diagnostics.
  class SubArray extends Array {}
  const subclassSources = readySummary();
  const subclassList = new SubArray();
  subclassList.push(...subclassSources.lineSources);
  subclassSources.lineSources = subclassList;
  assertBlocked(serialize(subclassSources), ["Rulo maliyet kaynakları yalnızca standart dizi olmalıdır."]);

  const extendedSources = readySummary();
  extendedSources.lineSources.extra = 1;
  assertBlocked(serialize(extendedSources), ["Rulo maliyet kaynakları yoğun ve ek özelliksiz olmalıdır."]);

  const subclassPartIds = readySummary();
  const subclassIds = new SubArray();
  subclassIds.push("part-a", "part-z");
  subclassPartIds.lineSources[0].partIds = subclassIds;
  assertBlocked(serialize(subclassPartIds), ["Rulo maliyetinin 1. kaynak satırı Part ID'leri yalnızca standart dizi olmalıdır."]);

  const extendedCostLines = readySummary();
  const extendedLines = [...extendedCostLines.costSummary.lines];
  extendedLines.extra = 1;
  extendedCostLines.costSummary = { ...extendedCostLines.costSummary, lines: extendedLines };
  assertBlocked(serialize(extendedCostLines), ["Rulo maliyet satırları yoğun ve ek özelliksiz olmalıdır."]);

  // Dense valid input stays ready and the source is not mutated.
  const dense = readySummary();
  const exported = serialize(dense);
  assert.equal(exported.status, "ready");
  assert.deepEqual(parse(exported.csv).summary, dense);
  assert.equal(parse(exported.csv).summary.costSummary.grandTotalMinor, 62000);
  assert.deepEqual(dense, readySummary());
});

testFn("DOM-441 roll-cost CSV record fields never execute getters and reject class instances, symbols and hidden fields", () => {
  const secret = "dom441-opaque-secret";
  const assertBlocked = (result, diagnostics) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.csv, null);
    assert.deepEqual(result.diagnostics, diagnostics);
    const serialized = JSON.stringify(result.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };
  class SummaryBox { constructor(value) { Object.assign(this, value); } }

  // Accessor root fields block with zero getter executions.
  let runs = 0;
  const accessorRoot = readySummary();
  Object.defineProperty(accessorRoot, "currencyCode", {
    enumerable: true,
    get() { runs += 1; return "TRY"; }
  });
  assertBlocked(serialize(accessorRoot), ["Rulo maliyet özeti satırları own enumerable data property içermelidir."]);
  assert.equal(runs, 0);

  let statusRuns = 0;
  const accessorStatus = readySummary();
  Object.defineProperty(accessorStatus, "status", {
    enumerable: true,
    get() { statusRuns += 1; return "ready"; }
  });
  assertBlocked(serialize(accessorStatus), ["Rulo maliyet özeti satırları own enumerable data property içermelidir."]);
  assert.equal(statusRuns, 0);

  // Class-instance root, symbol keys and hidden fields block before any field read.
  assertBlocked(serialize(new SummaryBox(readySummary())), ["Rulo maliyet özeti düz JSON nesnesi olmalıdır."]);

  const symbolRoot = readySummary();
  symbolRoot[Symbol("dom441")] = 1;
  assertBlocked(serialize(symbolRoot), ["Rulo maliyet özeti satırları sembol anahtarı içeremez."]);

  const hiddenRoot = readySummary();
  Object.defineProperty(hiddenRoot, "extra", { enumerable: false, value: 1 });
  assertBlocked(serialize(hiddenRoot), ["Rulo maliyet özeti satırları own enumerable data property içermelidir."]);

  // Accessor/class-instance line-source records block with their label diagnostics.
  let lineRuns = 0;
  const accessorLine = readySummary();
  Object.defineProperty(accessorLine.lineSources[0], "edgeBandingId", {
    enumerable: true,
    get() { lineRuns += 1; return "pvc-a"; }
  });
  assertBlocked(serialize(accessorLine), ["Rulo maliyetinin 1. kaynak satırı satırları own enumerable data property içermelidir."]);
  assert.equal(lineRuns, 0);

  const classLine = readySummary();
  classLine.lineSources[0] = new SummaryBox(classLine.lineSources[0]);
  assertBlocked(serialize(classLine), ["Rulo maliyetinin 1. kaynak satırı düz JSON nesnesi olmalıdır."]);

  // Accessor/class-instance cost-summary, category-total and cost-line records block likewise.
  const classCost = readySummary();
  classCost.costSummary = new SummaryBox(classCost.costSummary);
  assertBlocked(serialize(classCost), ["Rulo maliyet özeti maliyet satırları düz JSON nesnesi olmalıdır."]);

  const classTotals = readySummary();
  classTotals.costSummary = {
    ...classTotals.costSummary,
    categoryTotalsMinor: new SummaryBox(classTotals.costSummary.categoryTotalsMinor)
  };
  assertBlocked(serialize(classTotals), ["Rulo maliyet kategori toplamları düz JSON nesnesi olmalıdır."]);

  let costRuns = 0;
  const accessorCostLine = readySummary();
  Object.defineProperty(accessorCostLine.costSummary.lines[0], "unitPriceMinor", {
    enumerable: true,
    get() { costRuns += 1; return 25000; }
  });
  assertBlocked(serialize(accessorCostLine), ["Rulo maliyetinin 1. satırı satırları own enumerable data property içermelidir."]);
  assert.equal(costRuns, 0);

  const classCostLine = readySummary();
  classCostLine.costSummary = {
    ...classCostLine.costSummary,
    lines: [new SummaryBox(classCostLine.costSummary.lines[0]), classCostLine.costSummary.lines[1]]
  };
  assertBlocked(serialize(classCostLine), ["Rulo maliyetinin 1. satırı düz JSON nesnesi olmalıdır."]);

  // Accessor diagnostics elements in blocked summaries never execute getters.
  let diagRuns = 0;
  const accessorDiagnostics = readySummary({ status: "blocked" });
  const diagnostics = ["Eksik fiyat"];
  Object.defineProperty(diagnostics, "0", {
    enumerable: true,
    get() { diagRuns += 1; return "Eksik fiyat"; }
  });
  accessorDiagnostics.diagnostics = diagnostics;
  assertBlocked(serialize(accessorDiagnostics), ["Rulo maliyet tanıları boş veya erişimci içeren öğe taşıyamaz."]);
  assert.equal(diagRuns, 0);

  // Null-prototype plain records remain accepted at every level.
  const nullProto = (value) => Object.assign(Object.create(null), value);
  const plainNullProto = readySummary();
  plainNullProto.lineSources[0] = nullProto(plainNullProto.lineSources[0]);
  plainNullProto.costSummary = nullProto({
    ...plainNullProto.costSummary,
    lines: plainNullProto.costSummary.lines.map((line, index) => index === 0 ? nullProto(line) : line),
    categoryTotalsMinor: nullProto(plainNullProto.costSummary.categoryTotalsMinor)
  });
  const nullProtoRoot = nullProto(plainNullProto);
  const nullProtoExported = serialize(nullProtoRoot);
  assert.equal(nullProtoExported.status, "ready", nullProtoExported.diagnostics.join("; "));
  assert.equal(parse(nullProtoExported.csv).summary.costSummary.grandTotalMinor, 62000);

  // Dense valid input stays ready and the source is not mutated.
  const dense = readySummary();
  const exported = serialize(dense);
  assert.equal(exported.status, "ready");
  assert.deepEqual(parse(exported.csv).summary, dense);
  assert.equal(parse(exported.csv).summary.costSummary.grandTotalMinor, 62000);
  assert.deepEqual(dense, readySummary());
});

testFn("DOM-452 roll-cost CSV list lengths are descriptor reads and never execute Proxy get traps", () => {
  const secret = "dom452-opaque-secret";
  const assertBlocked = (result, diagnostics) => {
    assert.equal(result.status, "blocked");
    assert.equal(result.csv, null);
    assert.deepEqual(result.diagnostics, diagnostics);
    const serialized = JSON.stringify(result.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };
  const revoked = (target) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };

  // Deep get-trap-only proxies around every nested list/record of a valid
  // ready or empty summary serialize with zero trap executions (DOM-445
  // pattern): before DOM-452 the serialize pre-checks read `.length`
  // directly on missingRollSpecs/missingPrices/diagnostics/lineSources,
  // each line source's partIds/furnitureIds and costSummary.lines.
  let traps = 0;
  const deepWrap = (value) => {
    if (value === null || typeof value !== "object") return value;
    const target = Array.isArray(value)
      ? value.map(deepWrap)
      : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, deepWrap(item)]));
    return new Proxy(target, {
      get(t, key, receiver) { traps += 1; return Reflect.get(t, key, receiver); }
    });
  };
  const wrappedReady = serialize(deepWrap(readySummary()));
  assert.equal(wrappedReady.status, "ready", wrappedReady.diagnostics.join("; "));
  assert.equal(traps, 0);
  assert.deepEqual(parse(wrappedReady.csv).summary, readySummary());
  assert.equal(parse(wrappedReady.csv).summary.costSummary.grandTotalMinor, 62000);

  const wrappedEmpty = serialize(deepWrap(emptySummary()));
  assert.equal(wrappedEmpty.status, "empty", wrappedEmpty.diagnostics.join("; "));
  assert.equal(traps, 0);

  // A `get` trap that throws only on `length` is never consulted: the
  // descriptor length is read instead, at every former direct-read site.
  let lengthTraps = 0;
  const throwingLengthGet = (target) => new Proxy(target, {
    get(t, key, receiver) {
      if (key === "length") { lengthTraps += 1; throw new Error(secret); }
      return Reflect.get(t, key, receiver);
    }
  });
  const lengthTrapReady = readySummary();
  lengthTrapReady.missingRollSpecs = throwingLengthGet([]);
  lengthTrapReady.missingPrices = throwingLengthGet([]);
  lengthTrapReady.diagnostics = throwingLengthGet([]);
  lengthTrapReady.lineSources = throwingLengthGet(lengthTrapReady.lineSources);
  lengthTrapReady.lineSources[0].partIds = throwingLengthGet(lengthTrapReady.lineSources[0].partIds);
  lengthTrapReady.lineSources[0].furnitureIds = throwingLengthGet(lengthTrapReady.lineSources[0].furnitureIds);
  lengthTrapReady.costSummary = {
    ...lengthTrapReady.costSummary,
    lines: throwingLengthGet(lengthTrapReady.costSummary.lines)
  };
  const lengthTrapResult = serialize(lengthTrapReady);
  assert.equal(lengthTrapResult.status, "ready", lengthTrapResult.diagnostics.join("; "));
  assert.equal(lengthTraps, 0);
  assert.equal(parse(lengthTrapResult.csv).summary.costSummary.grandTotalMinor, 62000);

  const lengthTrapEmpty = emptySummary();
  lengthTrapEmpty.missingRollSpecs = throwingLengthGet([]);
  lengthTrapEmpty.missingPrices = throwingLengthGet([]);
  lengthTrapEmpty.diagnostics = throwingLengthGet([]);
  lengthTrapEmpty.lineSources = throwingLengthGet([]);
  const lengthTrapEmptyResult = serialize(lengthTrapEmpty);
  assert.equal(lengthTrapEmptyResult.status, "empty", lengthTrapEmptyResult.diagnostics.join("; "));
  assert.equal(lengthTraps, 0);

  // Revoked lists keep their registered per-list label diagnostics.
  const revokedMissingPrices = readySummary();
  revokedMissingPrices.missingPrices = revoked([]);
  assertBlocked(serialize(revokedMissingPrices), ["Eksik rulo fiyatları güvenli biçimde incelenemedi."]);

  const revokedFurnitureIds = readySummary();
  revokedFurnitureIds.lineSources[0].furnitureIds = revoked(["cab-a"]);
  assertBlocked(serialize(revokedFurnitureIds), ["Rulo maliyetinin 1. kaynak satırı mobilya ID'leri güvenli biçimde incelenemedi."]);

  const revokedEmptySources = emptySummary();
  revokedEmptySources.lineSources = revoked([]);
  assertBlocked(serialize(revokedEmptySources), ["Rulo maliyet kaynakları güvenli biçimde incelenemedi."]);

  // An accessor-backed `length` descriptor blocks with the registered
  // label diagnostic and zero getter executions. (The engine itself
  // rejects an accessor `length` descriptor for a real array as a Proxy
  // invariant violation, so the opaque failure maps to the label generic.)
  let lengthGetterRuns = 0;
  const accessorLength = readySummary();
  accessorLength.lineSources[0].partIds = new Proxy(["part-a", "part-z"], {
    getOwnPropertyDescriptor(t, key) {
      if (key === "length") {
        return { enumerable: false, configurable: true, get() { lengthGetterRuns += 1; return 2; } };
      }
      return Reflect.getOwnPropertyDescriptor(t, key);
    }
  });
  assertBlocked(serialize(accessorLength), ["Rulo maliyetinin 1. kaynak satırı Part ID'leri güvenli biçimde incelenemedi."]);
  assert.equal(lengthGetterRuns, 0);

  // A descriptor trap throwing an opaque secret on `length` surfaces only
  // the registered label diagnostic.
  const throwingDescriptor = readySummary();
  throwingDescriptor.lineSources[0].partIds = new Proxy(["part-a", "part-z"], {
    getOwnPropertyDescriptor(t, key) {
      if (key === "length") throw new Error(secret);
      return Reflect.getOwnPropertyDescriptor(t, key);
    }
  });
  assertBlocked(serialize(throwingDescriptor), ["Rulo maliyetinin 1. kaynak satırı Part ID'leri güvenli biçimde incelenemedi."]);

  // Dense specifics are preserved: non-empty required-empty lists, line
  // source count mismatches and the source remains unmutated.
  const nonEmptyMissing = readySummary();
  nonEmptyMissing.missingRollSpecs = ["pvc-x"];
  assertBlocked(serialize(nonEmptyMissing), ["Eksik rulo tanımları boş liste olmalıdır."]);

  const mismatch = readySummary();
  mismatch.lineSources = mismatch.lineSources.slice(0, 1);
  assertBlocked(serialize(mismatch), ["Rulo maliyet kaynakları satır sayısıyla uyuşmalıdır."]);

  const dense = readySummary();
  const exported = serialize(dense);
  assert.equal(exported.status, "ready");
  assert.deepEqual(parse(exported.csv).summary, dense);
  assert.equal(parse(exported.csv).summary.costSummary.grandTotalMinor, 62000);
  assert.deepEqual(dense, readySummary());
});
