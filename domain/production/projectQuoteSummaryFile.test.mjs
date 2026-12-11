import assert from "node:assert/strict";
import test from "node:test";

import {
  parseProjectQuoteSummaryFile,
  PROJECT_QUOTE_SUMMARY_FILE_TYPE,
  PROJECT_QUOTE_SUMMARY_FILE_UNITS,
  serializeProjectQuoteSummaryFile
} from "./projectQuoteSummaryFile.ts";

function readySummary() {
  return {
    status: "ready",
    currencyCode: "TRY",
    requiredLineCount: 3,
    pricedLineCount: 3,
    missingPrices: [],
    missingTariffs: [],
    diagnostics: [],
    lineSources: [
      { costLineId: "consumption-0001", sourceType: "production-consumption", sourceId: "mdf-18", sourcePartIds: ["part-a", "part-b"], resourceType: "material", resourceId: "mdf-18", unit: "m2" },
      { costLineId: "roll-pvc-a", sourceType: "production-consumption", sourceId: "roll-pvc-a", sourcePartIds: ["part-a"], resourceType: "edge-banding", resourceId: "pvc-a", unit: "rulo", rollCount: 2, rollLengthMm: 100000, purchasedLengthMm: 200000, furnitureIds: ["cabinet-a"], planSourceReference: "roll-plan:v1", priceSourceReference: "roll-price:v1" },
      { costLineId: "work-0001", sourceType: "labor-operation", sourceId: "installation", tariffId: "labor-hourly" }
    ],
    costSummary: {
      status: "ready",
      currencyCode: "TRY",
      lineCount: 3,
      lines: [
        { id: "consumption-0001", category: "material", description: "MDF Lam", quantity: 2.5, unit: "m2", unitPriceMinor: 1500, currencyCode: "TRY", sourceReference: "material-price:v1", lineTotalMinor: 3750 },
        { id: "roll-pvc-a", category: "material", description: "PVC edge band", quantity: 2, unit: "rulo", unitPriceMinor: 12500, currencyCode: "TRY", sourceReference: "roll-price:v1", lineTotalMinor: 25000 },
        { id: "work-0001", category: "labor", description: "Montaj", quantity: 1.5, unit: "h", unitPriceMinor: 2400, currencyCode: "TRY", sourceReference: "labor-rate:v1", lineTotalMinor: 3600 }
      ],
      categoryTotalsMinor: { material: 28750, hardware: 0, labor: 3600, operation: 0, waste: 0, profit: 0 },
      grandTotalMinor: 32350
    }
  };
}

function emptySummary() {
  return {
    status: "empty",
    currencyCode: null,
    requiredLineCount: 0,
    pricedLineCount: 0,
    missingPrices: [],
    missingTariffs: [],
    diagnostics: [],
    lineSources: [],
    costSummary: null
  };
}

function serialize(summary) {
  return serializeProjectQuoteSummaryFile(summary);
}

function parse(json) {
  return parseProjectQuoteSummaryFile(json);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function withHardwareLine(summary) {
  const result = clone(summary);
  const line = {
    id: "hardware-hinge", category: "hardware", description: "Menteşe", quantity: 4,
    unit: "adet", unitPriceMinor: 125, currencyCode: "TRY",
    sourceReference: "hardware-price:v1", lineTotalMinor: 500
  };
  result.costSummary.lines.push(line);
  result.costSummary.lineCount += 1;
  result.costSummary.categoryTotalsMinor.hardware += line.lineTotalMinor;
  result.costSummary.grandTotalMinor += line.lineTotalMinor;
  result.requiredLineCount += 1;
  result.pricedLineCount += 1;
  result.lineSources.push({
    costLineId: line.id, sourceType: "production-consumption", sourceId: "hinge-bom",
    hardwareId: "hinge-01", hardwareUnit: "adet",
    hardwareFurnitureIds: ["cabinet-a", "cabinet-b"],
    hardwareSourceReferences: ["bom:door-a", "bom:drawer-b"]
  });
  return result;
}

function fileFor(summary) {
  const result = serialize(summary);
  assert.equal(result.status, "ready");
  assert.ok(result.json);
  return JSON.parse(result.json);
}

test("ready quote JSON v1 round-trips exact line units, currency and source provenance", () => {
  const source = readySummary();
  const exported = serialize(source);
  assert.equal(exported.status, "ready");
  assert.deepEqual(exported.diagnostics, []);
  const parsed = parse(exported.json);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.summary, source);
  assert.deepEqual(parsed.file.units, PROJECT_QUOTE_SUMMARY_FILE_UNITS);
  assert.equal(parsed.summary.costSummary.lines[0].unit, "m2");
  assert.equal(parsed.summary.costSummary.lines[1].unit, "rulo");
  assert.equal(parsed.summary.costSummary.lines[2].unit, "h");
  assert.equal(parsed.summary.currencyCode, "TRY");
  assert.equal(parsed.summary.lineSources[0].resourceType, "material");
  assert.equal(parsed.summary.lineSources[0].resourceId, "mdf-18");
  assert.equal(parsed.summary.lineSources[0].unit, "m2");
  assert.equal(parsed.summary.lineSources[1].planSourceReference, "roll-plan:v1");
  assert.equal(parsed.summary.lineSources[1].priceSourceReference, "roll-price:v1");
  assert.deepEqual(parse(serialize(parsed.summary).json), parsed);
});

test("hardware BOM source metadata round-trips and preserves separate quote references", () => {
  const source = withHardwareLine(readySummary());
  const exported = serialize(source);
  assert.equal(exported.status, "ready", exported.diagnostics[0]);
  const parsed = parse(exported.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics[0]);
  assert.deepEqual(parsed.summary, source);
  const hardware = parsed.summary.lineSources.find(item => item.costLineId === "hardware-hinge");
  assert.deepEqual(hardware, source.lineSources.at(-1));
  assert.equal(hardware.hardwareId, "hinge-01");
  assert.equal(hardware.hardwareUnit, "adet");
  assert.deepEqual(hardware.hardwareFurnitureIds, ["cabinet-a", "cabinet-b"]);
  assert.deepEqual(hardware.hardwareSourceReferences, ["bom:door-a", "bom:drawer-b"]);
});

test("hardware BOM source metadata is complete, sorted and restricted to hardware consumption", () => {
  const missingUnit = fileFor(withHardwareLine(readySummary()));
  delete missingUnit.summary.lineSources.at(-1).hardwareUnit;
  assert.match(parse(JSON.stringify(missingUnit)).diagnostics[0], /kimlik, birim ve mobilya kimliklerini birlikte/);

  const unsorted = fileFor(withHardwareLine(readySummary()));
  unsorted.summary.lineSources.at(-1).hardwareSourceReferences = ["bom:z", "bom:a"];
  assert.match(parse(JSON.stringify(unsorted)).diagnostics[0], /sıralı ve benzersiz/);

  const nonHardware = JSON.parse(serialize(readySummary()).json);
  Object.assign(nonHardware.summary.lineSources[0], { hardwareId: "hinge-01", hardwareUnit: "adet", hardwareFurnitureIds: ["cabinet-a"] });
  assert.match(parse(JSON.stringify(nonHardware)).diagnostics[0], /yalnızca üretim tüketimi donanım satırında/);
});

test("panel malzeme kaynak metadata katalog kimliği ve m2/Part eşleşmesini zorunlu kılar", () => {
  const missingParts = fileFor(readySummary());
  delete missingParts.summary.lineSources[0].sourcePartIds;
  assert.match(parse(JSON.stringify(missingParts)).diagnostics[0], /panel malzeme kaynak Part kimlikleri/);

  const wrongUnit = fileFor(readySummary());
  wrongUnit.summary.lineSources[0].unit = "mm";
  assert.match(parse(JSON.stringify(wrongUnit)).diagnostics[0], /m2 birimiyle/);

  const wrongResourceType = fileFor(readySummary());
  wrongResourceType.summary.lineSources[0].resourceType = "edge-banding";
  assert.match(parse(JSON.stringify(wrongResourceType)).diagnostics[0], /kenar bandı tüketim birimi/);
});

test("empty quote JSON v1 round-trips without inventing currency or totals", () => {
  const exported = serialize(emptySummary());
  assert.equal(exported.status, "empty");
  const parsed = parse(exported.json);
  assert.equal(parsed.status, "empty");
  assert.deepEqual(parsed.summary, emptySummary());
  assert.equal(parsed.summary.costSummary, null);
});

test("incomplete and blocked quotes never serialize partial totals", () => {
  for (const status of ["incomplete", "blocked"]) {
    const summary = clone(readySummary());
    summary.status = status;
    summary.currencyCode = null;
    summary.pricedLineCount = 1;
    summary.missingPrices = [{ resourceType: "material", resourceId: "mdf-18", unit: "m2" }];
    summary.diagnostics = ["Eksik fiyat"];
    const result = serialize(summary);
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
    assert.ok(result.diagnostics.length > 0);
  }
});

test("parse rejects malformed JSON, non-text input and unsupported envelope fields", () => {
  assert.equal(parse("{").status, "blocked");
  assert.equal(parse({}).status, "blocked");
  const file = fileFor(readySummary());
  file.extra = true;
  assert.equal(parse(JSON.stringify(file)).status, "blocked");
});

test("parse rejects unsupported type, version and unit contract", () => {
  const wrongType = fileFor(readySummary());
  wrongType.fileType = "other";
  assert.equal(parse(JSON.stringify(wrongType)).status, "blocked");
  const wrongVersion = fileFor(readySummary());
  wrongVersion.schemaVersion = 2;
  assert.equal(parse(JSON.stringify(wrongVersion)).status, "blocked");
  const wrongUnits = fileFor(readySummary());
  wrongUnits.units.rollLengthMm = "cm";
  assert.equal(parse(JSON.stringify(wrongUnits)).status, "blocked");
});

test("parse recomputes line and grand totals instead of trusting the JSON", () => {
  const wrongLine = fileFor(readySummary());
  wrongLine.summary.costSummary.lines[0].lineTotalMinor = 3751;
  assert.match(parse(JSON.stringify(wrongLine)).diagnostics[0], /yeniden hesaplanan/);
  const wrongGrand = fileFor(readySummary());
  wrongGrand.summary.costSummary.grandTotalMinor = 32351;
  assert.match(parse(JSON.stringify(wrongGrand)).diagnostics[0], /genel toplamı/);
});

test("parse rejects category totals that do not reconcile with cost lines", () => {
  const file = fileFor(readySummary());
  file.summary.costSummary.categoryTotalsMinor.material = 28749;
  assert.match(parse(JSON.stringify(file)).diagnostics[0], /kategori toplamı/);
});

test("parse requires one source mapping for every cost line in exact order", () => {
  const missing = fileFor(readySummary());
  missing.summary.lineSources.pop();
  assert.equal(parse(JSON.stringify(missing)).status, "blocked");
  const duplicate = fileFor(readySummary());
  duplicate.summary.lineSources[1].costLineId = duplicate.summary.lineSources[0].costLineId;
  assert.match(parse(JSON.stringify(duplicate)).diagnostics[0], /sıralaması\/kimliği/);
});

test("parse rejects unknown source fields and unsorted Part provenance", () => {
  const unknown = fileFor(readySummary());
  unknown.summary.lineSources[0].debug = true;
  assert.match(parse(JSON.stringify(unknown)).diagnostics[0], /desteklenmeyen alan/);
  const unsorted = fileFor(readySummary());
  unsorted.summary.lineSources[0].sourcePartIds = ["part-b", "part-a"];
  assert.match(parse(JSON.stringify(unsorted)).diagnostics[0], /sıralı ve benzersiz/);
});

test("roll source metadata reconciles roll count and purchased length", () => {
  const countMismatch = fileFor(readySummary());
  countMismatch.summary.lineSources[1].rollCount = 3;
  assert.match(parse(JSON.stringify(countMismatch)).diagnostics[0], /rulo adedi teklif satır miktarı/);
  const lengthMismatch = fileFor(readySummary());
  lengthMismatch.summary.lineSources[1].purchasedLengthMm = 199999.9;
  assert.match(parse(JSON.stringify(lengthMismatch)).diagnostics[0], /satın alınan uzunluk/);
});

test("complete summaries reject leftover diagnostics or missing price/tariff data", () => {
  const withDiagnostics = clone(readySummary());
  withDiagnostics.diagnostics = ["warning"];
  assert.equal(serialize(withDiagnostics).status, "blocked");
  const withMissing = clone(readySummary());
  withMissing.missingTariffs = [{ tariffId: "labor-hourly" }];
  assert.equal(serialize(withMissing).status, "blocked");
});

test("parse blocks JSON payloads above the size cap", () => {
  assert.match(parse(" ".repeat(5_000_001)).diagnostics[0], /5 MB/);
});

test("quote JSON parser enforces the UTF-8 byte ceiling before parsing", () => {
  const exactLimit = `{"x":"${"€".repeat(1_666_664)}"}`;
  assert.equal(Buffer.byteLength(exactLimit, "utf8"), 5_000_000);
  const exactResult = parse(exactLimit);
  assert.equal(exactResult.status, "blocked");
  assert.doesNotMatch(exactResult.diagnostics[0], /5 MB/);

  const overLimit = `{"x":"${"€".repeat(1_666_664)}a"}`;
  assert.equal(overLimit.length < 5_000_000, true);
  assert.equal(Buffer.byteLength(overLimit, "utf8"), 5_000_001);
  const overResult = parse(overLimit);
  assert.equal(overResult.status, "blocked");
  assert.equal(overResult.file, null);
  assert.match(overResult.diagnostics[0], /5 MB/);
});

test("serialization and parsing do not mutate source; parsed values are deeply frozen", () => {
  const source = readySummary();
  const before = clone(source);
  const exported = serialize(source);
  const parsed = parse(exported.json);
  assert.deepEqual(source, before);
  assert.equal(Object.isFrozen(parsed.file), true);
  assert.equal(Object.isFrozen(parsed.summary.lineSources), true);
  assert.equal(Object.isFrozen(parsed.summary.costSummary.lines[0]), true);
});


test("quote JSON boundaries preserve registered internal cost-validation diagnostics", () => {
  const invalidForExport = readySummary();
  invalidForExport.costSummary.lines[0].category = "unsupported";
  const serialized = serialize(invalidForExport);
  assert.equal(serialized.status, "blocked");
  assert.equal(serialized.json, null);
  assert.match(serialized.diagnostics[0], /maliyet kategorisi desteklenmiyor/);

  const invalidFile = fileFor(readySummary());
  invalidFile.summary.costSummary.lines[0].category = "unsupported";
  const parsed = parse(JSON.stringify(invalidFile));
  assert.equal(parsed.status, "blocked");
  assert.equal(parsed.file, null);
  assert.match(parsed.diagnostics[0], /maliyet kategorisi desteklenmiyor/);
});

test("quote JSON serialization never inspects an opaque thrown Proxy value", () => {
  let opaqueTrapCalls = 0;
  const opaque = new Proxy({}, {
    getPrototypeOf() { opaqueTrapCalls += 1; throw new Error("opaque getPrototypeOf"); },
    get() { opaqueTrapCalls += 1; throw new Error("opaque get"); },
    ownKeys() { opaqueTrapCalls += 1; throw new Error("opaque ownKeys"); },
    getOwnPropertyDescriptor() { opaqueTrapCalls += 1; throw new Error("opaque descriptor"); }
  });
  const input = new Proxy(readySummary(), {
    ownKeys() { throw opaque; }
  });

  const result = serialize(input);
  assert.equal(result.status, "blocked");
  assert.equal(result.json, null);
  // DOM-432: safeRecord now guards the classification, so the top-level record
  // surfaces its label diagnostic instead of the whole-file generic.
  assert.deepEqual(result.diagnostics, [
    "Teklif özeti güvenli biçimde incelenemedi."
  ]);
  assert.equal(opaqueTrapCalls, 0);
});

test("DOM-375 quote JSON serializer rejects accessor fields, class-instance and non-dense lists without executing getters or leaking opaque messages", () => {
  let getterRuns = 0;
  const accessorOn = (target, key, value) => {
    Object.defineProperty(target, key, {
      enumerable: true,
      get() {
        getterRuns += 1;
        return value;
      }
    });
  };

  const accessorInputs = [];
  {
    const summary = readySummary();
    accessorOn(summary, "status", "ready");
    accessorInputs.push(summary);
  }
  {
    const summary = readySummary();
    accessorOn(summary.costSummary, "status", "ready");
    accessorInputs.push(summary);
  }
  {
    const summary = readySummary();
    accessorOn(summary.costSummary.lines[0], "quantity", 2.5);
    accessorInputs.push(summary);
  }
  {
    const summary = readySummary();
    accessorOn(summary.costSummary.categoryTotalsMinor, "material", 28750);
    accessorInputs.push(summary);
  }
  {
    const summary = readySummary();
    accessorOn(summary.lineSources[0], "sourceId", "mdf-18");
    accessorInputs.push(summary);
  }
  {
    const summary = readySummary();
    const ids = ["part-a", "part-b"];
    accessorOn(ids, "0", "part-a");
    summary.lineSources[0].sourcePartIds = ids;
    accessorInputs.push(summary);
  }
  {
    const summary = readySummary();
    const secondLine = summary.costSummary.lines[1];
    accessorOn(summary.costSummary.lines, "1", secondLine);
    accessorInputs.push(summary);
  }

  for (const input of accessorInputs) {
    const result = serialize(input);
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
  }
  assert.equal(getterRuns, 0);

  const extendedLineSources = readySummary();
  extendedLineSources.lineSources.extra = "junk";
  const subclassLineSources = readySummary();
  subclassLineSources.lineSources = new (class extends Array {})(
    ...subclassLineSources.lineSources
  );
  const extendedPartIds = readySummary();
  const extendedIds = ["part-a", "part-b"];
  extendedIds.extra = "junk";
  extendedPartIds.lineSources[0].sourcePartIds = extendedIds;
  const subclassPartIds = readySummary();
  subclassPartIds.lineSources[0].sourcePartIds = new (class extends Array {})("part-a", "part-b");
  const sparseLines = readySummary();
  sparseLines.costSummary.lines = [sparseLines.costSummary.lines[0], , sparseLines.costSummary.lines[2]];
  class SummaryRecord {
    constructor() {
      Object.assign(this, readySummary());
    }
  }
  class LineRecord {
    constructor() {
      Object.assign(this, readySummary().costSummary.lines[0]);
    }
  }
  const classLine = readySummary();
  classLine.costSummary.lines[0] = new LineRecord();
  const symbolKeyed = readySummary();
  symbolKeyed[Symbol("dom375")] = 1;
  const nonEnumerableStatus = readySummary();
  Object.defineProperty(nonEnumerableStatus, "status", {
    enumerable: false,
    value: "ready"
  });

  for (const input of [
    extendedLineSources,
    subclassLineSources,
    extendedPartIds,
    subclassPartIds,
    sparseLines,
    new SummaryRecord(),
    classLine,
    symbolKeyed,
    nonEnumerableStatus
  ]) {
    const result = serialize(input);
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
  }
  assert.equal(getterRuns, 0);

  const proxyTotals = readySummary();
  proxyTotals.costSummary.categoryTotalsMinor = new Proxy({}, {
    getOwnPropertyDescriptor() {
      throw new Error("SECRET-PROXY-LEAK");
    },
    ownKeys() {
      throw new Error("SECRET-PROXY-LEAK");
    }
  });
  const proxyLine = readySummary();
  proxyLine.costSummary.lines[0] = new Proxy(proxyLine.costSummary.lines[0], {
    getOwnPropertyDescriptor() {
      throw new Error("SECRET-LINE-LEAK");
    },
    ownKeys() {
      throw new Error("SECRET-LINE-LEAK");
    }
  });
  for (const input of [proxyTotals, proxyLine]) {
    const result = serialize(input);
    assert.equal(result.status, "blocked");
    assert.equal(result.json, null);
    assert.doesNotMatch(result.diagnostics.join("; "), /SECRET/);
  }

  // Dense valid input still round-trips with mm roll lengths, quantities and Part provenance unchanged.
  const source = readySummary();
  const before = clone(source);
  const exported = serialize(source);
  assert.equal(exported.status, "ready", exported.diagnostics[0]);
  const parsed = parse(exported.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics[0]);
  assert.deepEqual(parsed.summary, source);
  assert.equal(parsed.summary.lineSources[1].rollLengthMm, 100000);
  assert.equal(parsed.summary.lineSources[1].purchasedLengthMm, 200000);
  assert.equal(parsed.summary.costSummary.lines[0].quantity, 2.5);
  assert.deepEqual(source, before);
});

test("DOM-432 quote summary file record/list classifications never leak opaque reflection failures", () => {
  const secret = "dom432-opaque-secret";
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
    assert.equal(result.json, null);
    assert.deepEqual(result.diagnostics, diagnostics);
    const serialized = JSON.stringify(result.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };

  // Opaque top-level record classifications surface their label diagnostic (DOM-426..431 pattern).
  for (const input of [revoked(readySummary()), throwing(readySummary())]) {
    assert.doesNotThrow(() => {
      assertBlocked(serialize(input), ["Teklif özeti güvenli biçimde incelenemedi."]);
    });
  }

  // Opaque list classifications surface their field label diagnostics.
  for (const input of [revoked([]), throwing([])]) {
    assertBlocked(serialize({ ...readySummary(), missingPrices: input }),
      ["Eksik malzeme fiyatı listesi güvenli biçimde incelenemedi."]);
    assertBlocked(serialize({ ...readySummary(), lineSources: input }),
      ["Teklif kaynak eşlemesi güvenli biçimde incelenemedi."]);
  }

  // Opaque nested record classifications surface their label diagnostics.
  const ready = readySummary();
  assertBlocked(serialize({ ...ready, costSummary: revoked(ready.costSummary) }),
    ["Teklif maliyet özeti güvenli biçimde incelenemedi."]);
  assertBlocked(serialize({ ...ready, costSummary: throwing(ready.costSummary) }),
    ["Teklif maliyet özeti güvenli biçimde incelenemedi."]);
  assertBlocked(serialize({
    ...ready,
    costSummary: { ...ready.costSummary, lines: revoked(ready.costSummary.lines) }
  }), ["Teklif satır listesi güvenli biçimde incelenemedi."]);
  assertBlocked(serialize({
    ...ready,
    lineSources: [{ ...ready.lineSources[0], sourcePartIds: revoked(["part-a", "part-b"]) }, ...ready.lineSources.slice(1)]
  }), ["Teklif kaynak eşlemesinin 1. satırı Part kimlikleri güvenli biçimde incelenemedi."]);

  // Dense non-list input keeps its specific diagnostic.
  assertBlocked(serialize({ ...readySummary(), missingPrices: "x" }),
    ["Eksik malzeme fiyatı listesi bir liste olmalıdır."]);

  // Dense valid input still round-trips with sources unmutated (mm/minor units, quantities and Part/hardware provenance).
  const denseSource = withHardwareLine(readySummary());
  const before = clone(denseSource);
  const exported = serialize(denseSource);
  assert.equal(exported.status, "ready", exported.diagnostics[0]);
  assert.deepEqual(denseSource, before);
  const parsed = parse(exported.json);
  assert.equal(parsed.status, "ready", parsed.diagnostics[0]);
  assert.deepEqual(parsed.summary, denseSource);
  assert.equal(parsed.summary.lineSources[1].rollLengthMm, 100000);
  assert.equal(parsed.summary.lineSources[1].purchasedLengthMm, 200000);
  assert.equal(parsed.summary.costSummary.lines[0].quantity, 2.5);
  assert.equal(parsed.summary.costSummary.grandTotalMinor, 32850);
  assert.deepEqual(parsed.summary.lineSources[3].hardwareFurnitureIds, ["cabinet-a", "cabinet-b"]);
});
