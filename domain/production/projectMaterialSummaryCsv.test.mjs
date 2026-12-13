import assert from "node:assert/strict";
import test from "node:test";

import { calculateProjectMaterialConsumptionSummary } from "./projectMaterialSummary.ts";
import {
  PROJECT_MATERIAL_CONSUMPTION_CSV_COLUMNS,
  PROJECT_MATERIAL_CONSUMPTION_CSV_FORMAT,
  PROJECT_MATERIAL_CONSUMPTION_CSV_METADATA_COLUMNS,
  parseProjectMaterialConsumptionCsv,
  serializeProjectMaterialConsumptionCsv
} from "./projectMaterialSummaryCsv.ts";

function createSummary() {
  return calculateProjectMaterialConsumptionSummary({
    schemaVersion: 1,
    furniture: [{ furnitureId: "cab-1" }],
    parts: [
      {
        id: "part-b", furnitureId: "cab-1", name: "Shelf B", width: 500, length: 400,
        thickness: 18, quantity: 2, material: "MDF Lam", materialId: "mdf-18",
        edgeBanding: { top: true, bottom: false, left: true, right: false }
      },
      {
        id: "part-a", furnitureId: "cab-1", name: "Shelf A", width: 300, length: 200,
        thickness: 18, quantity: 1, material: "MDF Lam", materialId: "mdf-18",
        edgeBanding: { top: true, bottom: false, left: false, right: false }
      }
    ]
  });
}

function roundTrip(input) {
  const serialized = serializeProjectMaterialConsumptionCsv(input);
  assert.equal(serialized.status, "ready", serialized.diagnostics.join("; "));
  assert.ok(serialized.csv);
  const parsed = parseProjectMaterialConsumptionCsv(serialized.csv);
  assert.equal(parsed.status, "ready", parsed.diagnostics.join("; "));
  assert.ok(parsed.file);
  assert.deepEqual(parsed.materials, parsed.file.materials);
  assert.deepEqual(parsed.materials, input);
  return { serialized, parsed };
}

test("material consumption CSV v1 round-trips calculated units, quantity and catalog/Part/furniture provenance", () => {
  const input = createSummary();
  const { serialized, parsed } = roundTrip(input);
  assert.equal(parsed.file?.format, PROJECT_MATERIAL_CONSUMPTION_CSV_FORMAT);
  assert.equal(parsed.file?.formatVersion, 1);
  assert.deepEqual(parsed.file?.units, { thicknessMm: "mm", panelAreaM2: "m2", volumeM3: "m3", edgeBandingLengthMm: "mm" });
  assert.equal(serialized.csv.charCodeAt(0), 0xfeff);
  assert.ok(serialized.csv.endsWith("\r\n"));
  assert.ok(serialized.csv.includes("\r\n"));
  assert.equal(serialized.csv.replace(/\r\n/g, "").includes("\n"), false);
  assert.deepEqual(PROJECT_MATERIAL_CONSUMPTION_CSV_METADATA_COLUMNS, [
    "fileType", "schemaVersion", "thicknessMmUnit", "panelAreaM2Unit", "volumeM3Unit", "edgeBandingLengthMmUnit"
  ]);
  assert.deepEqual(PROJECT_MATERIAL_CONSUMPTION_CSV_COLUMNS, [
    "material", "materialId", "thicknessMm", "partLineCount", "totalQuantity", "partIds",
    "panelAreaM2", "volumeM3", "widthEdgesLengthMm", "lengthEdgesLengthMm", "totalLengthMm",
    "edgeCount", "furnitureIds"
  ]);
  assert.deepEqual(parsed.materials?.[0].partIds, ["part-a", "part-b"]);
  assert.deepEqual(parsed.materials?.[0].furnitureIds, ["cab-1"]);
});

test("empty consumption emits metadata and headers without invented group rows", () => {
  const { serialized, parsed } = roundTrip([]);
  assert.deepEqual(parsed.materials, []);
  assert.equal(serialized.csv.split("\r\n").length, 4);
});

test("legacy groups without catalog or furniture IDs remain compatible", () => {
  const legacy = [{
    material: "Legacy MDF",
    thicknessMm: 18,
    partLineCount: 1,
    totalQuantity: 1,
    partIds: ["legacy-part"],
    panelAreaM2: 0.5,
    volumeM3: 0.009,
    edgeBanding: { widthEdgesLengthMm: 0, lengthEdgesLengthMm: 0, totalLengthMm: 0, edgeCount: 0 }
  }];
  const { parsed, serialized } = roundTrip(legacy);
  assert.ok(serialized.csv.includes('""'));
  assert.equal(parsed.materials?.[0].materialId, undefined);
  assert.equal(parsed.materials?.[0].furnitureIds, undefined);
  assert.deepEqual(parsed.materials, legacy);
});

test("CSV quoting preserves commas, quotes and CRLF in material and provenance IDs", () => {
  const original = createSummary()[0];
  const changed = [{
    ...original,
    material: 'MDF, "A"\r\nsecond line',
    partIds: ['part, "A"', "part-b"],
    furnitureIds: ['cab, "B"']
  }];
  const { parsed, serialized } = roundTrip(changed);
  assert.ok(serialized.csv.includes('"MDF, ""A""\r\nsecond line"'));
  assert.deepEqual(parsed.materials, changed);
});

test("serializer fails closed on invalid totals, IDs, order and unknown fields", () => {
  const valid = createSummary()[0];
  const invalid = [
    { ...valid, totalQuantity: 1 },
    { ...valid, volumeM3: 0.01 },
    { ...valid, edgeBanding: { ...valid.edgeBanding, totalLengthMm: 1 } },
    { ...valid, partIds: ["part-b", "part-a"] },
    { ...valid, partIds: ["part-a", "part-a"] },
    { ...valid, furnitureIds: ["cab-b", "cab-a"] },
    { ...valid, furnitureIds: [] },
    { ...valid, furnitureIds: ["cab-a", "cab-a"] },
    { ...valid, extra: true }
  ];
  for (const entry of invalid) {
    const result = serializeProjectMaterialConsumptionCsv([entry]);
    assert.equal(result.status, "blocked");
    assert.equal(result.csv, null);
    assert.equal(result.diagnostics.length, 1);
  }
});

test("parser rejects malformed CSV, wrong version, units, headers and non-numeric fields", () => {
  const valid = serializeProjectMaterialConsumptionCsv(createSummary());
  assert.equal(valid.status, "ready");
  assert.ok(valid.csv);
  assert.equal(parseProjectMaterialConsumptionCsv("{not-csv").status, "blocked");
  assert.equal(parseProjectMaterialConsumptionCsv(valid.csv.replace('"MobilyaCADMaterialConsumptionCsv","1"', '"MobilyaCADMaterialConsumptionCsv","2"')).status, "blocked");
  assert.equal(parseProjectMaterialConsumptionCsv(valid.csv.replace('"mm","m2","m3","mm"', '"cm","m2","m3","mm"')).status, "blocked");
  assert.equal(parseProjectMaterialConsumptionCsv(valid.csv.replace('"material","materialId"', '"unknown","materialId"')).status, "blocked");
  assert.equal(parseProjectMaterialConsumptionCsv(valid.csv.replace('"18","2","3"', '"NaN","2","3"')).status, "blocked");
});

test("parser rejects partial and extra rows without returning any materials", () => {
  const valid = serializeProjectMaterialConsumptionCsv(createSummary());
  assert.equal(valid.status, "ready");
  assert.ok(valid.csv);
  const extra = valid.csv + '"unexpected"\r\n';
  const parsed = parseProjectMaterialConsumptionCsv(extra);
  assert.equal(parsed.status, "blocked");
  assert.equal(parsed.materials, null);
  assert.equal(parsed.file, null);
  const truncatedRow = valid.csv.replace('"MDF Lam","mdf-18","18","2","3","[""part-a"",""part-b""]","0.46","0.00828","1300","800","2100","5","[""cab-1""]"',
    '"MDF Lam","mdf-18","18","2","3","[""part-a"",""part-b""]","0.46","0.00828","1300","800","2100","5"');
  assert.equal(parseProjectMaterialConsumptionCsv(truncatedRow).status, "blocked");
});

test("serializer and parser do not mutate source material summaries", () => {
  const input = createSummary();
  const before = JSON.stringify(input);
  const serialized = serializeProjectMaterialConsumptionCsv(input);
  assert.equal(serialized.status, "ready");
  const parsed = parseProjectMaterialConsumptionCsv(serialized.csv);
  assert.equal(parsed.status, "ready");
  assert.equal(JSON.stringify(input), before);
});

test("DOM-355 material consumption CSV serializer rejects sparse/accessor summary and furniture-id arrays without executing getters", () => {
  const valid = createSummary()[0];

  const sparseSummaries = [];
  sparseSummaries.length = 2;
  sparseSummaries[1] = valid;
  const sparseResult = serializeProjectMaterialConsumptionCsv(sparseSummaries);
  assert.equal(sparseResult.status, "blocked");
  assert.equal(sparseResult.csv, null);
  assert.match(sparseResult.diagnostics.join("; "), /Malzeme özeti boş veya erişimci içeren öğe taşıyamaz/);
  assert.doesNotMatch(sparseResult.diagnostics.join("; "), /Cannot read properties/);

  let summaryGetterRuns = 0;
  const accessorSummaries = [];
  Object.defineProperty(accessorSummaries, "0", {
    enumerable: true,
    get() {
      summaryGetterRuns += 1;
      return valid;
    }
  });
  accessorSummaries.length = 1;
  const accessorResult = serializeProjectMaterialConsumptionCsv(accessorSummaries);
  assert.equal(accessorResult.status, "blocked");
  assert.equal(accessorResult.csv, null);
  assert.equal(summaryGetterRuns, 0);

  const sparseFurnitureIds = [];
  sparseFurnitureIds.length = 2;
  sparseFurnitureIds[1] = "cab-1";
  const sparseFurnitureResult = serializeProjectMaterialConsumptionCsv([{ ...valid, furnitureIds: sparseFurnitureIds }]);
  assert.equal(sparseFurnitureResult.status, "blocked");
  assert.equal(sparseFurnitureResult.csv, null);
  assert.match(sparseFurnitureResult.diagnostics.join("; "), /mobilya kimlikleri boş veya erişimci içeren öğe taşıyamaz/);

  let furnitureIdGetterRuns = 0;
  const accessorFurnitureIds = [];
  Object.defineProperty(accessorFurnitureIds, "0", {
    enumerable: true,
    get() {
      furnitureIdGetterRuns += 1;
      return "cab-1";
    }
  });
  accessorFurnitureIds.length = 1;
  const accessorFurnitureResult = serializeProjectMaterialConsumptionCsv([{ ...valid, furnitureIds: accessorFurnitureIds }]);
  assert.equal(accessorFurnitureResult.status, "blocked");
  assert.equal(accessorFurnitureResult.csv, null);
  assert.equal(furnitureIdGetterRuns, 0);

  // Dense valid input still round-trips with mm units, quantities and provenance unchanged.
  const { parsed } = roundTrip([valid]);
  assert.deepEqual(parsed.materials, [valid]);
});

test("DOM-374 material consumption CSV serializer rejects accessor record fields, class-instance and non-dense lists without executing getters or leaking opaque messages", () => {
  const valid = createSummary()[0];
  let getterRuns = 0;
  const accessorField = (key, value) => {
    const copy = { ...valid };
    Object.defineProperty(copy, key, {
      enumerable: true,
      get() {
        getterRuns += 1;
        return value;
      }
    });
    return [copy];
  };

  for (const input of [
    accessorField("furnitureIds", ["cab-1"]),
    accessorField("material", "MDF Lam"),
    accessorField("thicknessMm", 18)
  ]) {
    const result = serializeProjectMaterialConsumptionCsv(input);
    assert.equal(result.status, "blocked");
    assert.equal(result.csv, null);
  }
  assert.equal(getterRuns, 0);

  const extendedSummaries = [valid];
  extendedSummaries.extra = "junk";
  const subclassSummaries = new (class extends Array {})();
  subclassSummaries.push(valid);
  const extendedFurnitureIds = { ...valid, furnitureIds: ["cab-1"] };
  extendedFurnitureIds.furnitureIds.extra = "junk";
  const subclassFurnitureIds = { ...valid, furnitureIds: ["cab-1"] };
  subclassFurnitureIds.furnitureIds = new (class extends Array {})("cab-1");
  class SummaryRecord {
    constructor() {
      Object.assign(this, valid);
    }
  }
  const symbolKeyed = { ...valid };
  symbolKeyed[Symbol("dom374")] = 1;

  for (const input of [
    extendedSummaries,
    subclassSummaries,
    [extendedFurnitureIds],
    [subclassFurnitureIds],
    [new SummaryRecord()],
    [symbolKeyed]
  ]) {
    const result = serializeProjectMaterialConsumptionCsv(input);
    assert.equal(result.status, "blocked");
    assert.equal(result.csv, null);
  }
  assert.equal(getterRuns, 0);

  const proxyEntry = new Proxy(valid, {
    getOwnPropertyDescriptor() {
      throw new Error("SECRET-PROXY-LEAK");
    },
    ownKeys() {
      throw new Error("SECRET-PROXY-LEAK");
    }
  });
  const proxyArray = new Proxy([valid], {
    getOwnPropertyDescriptor() {
      throw new Error("SECRET-ARRAY-LEAK");
    }
  });
  for (const input of [[proxyEntry], proxyArray]) {
    const result = serializeProjectMaterialConsumptionCsv(input);
    assert.equal(result.status, "blocked");
    assert.equal(result.csv, null);
    assert.doesNotMatch(result.diagnostics.join("; "), /SECRET/);
  }

  // Dense valid input still round-trips with mm thickness, quantities and Part/furniture provenance unchanged.
  const { parsed } = roundTrip([valid]);
  assert.deepEqual(parsed.materials, [valid]);
});

test("parser rejects non-text and oversized inputs", () => {
  assert.equal(parseProjectMaterialConsumptionCsv(null).status, "blocked");
  assert.equal(parseProjectMaterialConsumptionCsv("x".repeat(5_000_001)).status, "blocked");
});

test("DOM-433 material consumption CSV record/list classifications never leak opaque reflection failures", () => {
  const secret = "dom433-opaque-secret";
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
  const valid = createSummary();

  // Opaque top-level list classifications surface their label diagnostic (DOM-426..432 pattern).
  for (const input of [revoked(valid), throwing(valid)]) {
    assert.doesNotThrow(() => assertBlocked(serializeProjectMaterialConsumptionCsv(input), ["Malzeme özeti güvenli biçimde incelenemedi."]));
  }

  // Opaque group-record classifications surface their label diagnostic.
  for (const input of [revoked(valid[0]), throwing(valid[0])]) {
    assertBlocked(serializeProjectMaterialConsumptionCsv([input]), ["Malzeme özeti güvenli biçimde incelenemedi."]);
  }

  // Opaque furniture-id list classifications surface their field label diagnostic.
  for (const input of [revoked(["cab-1"]), throwing(["cab-1"])]) {
    assertBlocked(serializeProjectMaterialConsumptionCsv([{ ...valid[0], furnitureIds: input }]),
      ["Malzeme grubu 1 mobilya kimlikleri güvenli biçimde incelenemedi."]);
  }

  // Dense non-list input keeps its specific diagnostic.
  assertBlocked(serializeProjectMaterialConsumptionCsv("x"), ["Malzeme özeti bir liste olmalıdır."]);

  // Dense valid input still round-trips with mm/m²/m³ totals and provenance, source unmutated.
  const denseSource = createSummary();
  const before = JSON.stringify(denseSource);
  const { parsed } = roundTrip(denseSource);
  assert.equal(JSON.stringify(denseSource), before);
  assert.deepEqual(parsed.materials, denseSource);
  assert.equal(parsed.materials[0].thicknessMm, 18);
});

test("DOM-455 material consumption CSV parser enforces the UTF-8 byte ceiling before parsing", () => {
  const exactLimit = `${"€".repeat(1_666_666)}ab`;
  assert.equal(Buffer.byteLength(exactLimit, "utf8"), 5_000_000);
  const exactResult = parseProjectMaterialConsumptionCsv(exactLimit);
  assert.equal(exactResult.status, "blocked");
  assert.doesNotMatch(exactResult.diagnostics[0], /5 MB/);

  const overLimit = `${"€".repeat(1_666_666)}abc`;
  assert.equal(overLimit.length < 5_000_000, true);
  assert.equal(Buffer.byteLength(overLimit, "utf8"), 5_000_001);
  const overResult = parseProjectMaterialConsumptionCsv(overLimit);
  assert.equal(overResult.status, "blocked");
  assert.equal(overResult.file, null);
  assert.equal(overResult.materials, null);
  assert.match(overResult.diagnostics[0], /5 MB/);
});
