import assert from "node:assert/strict";
import test from "node:test";
import { calculateProjectSheetCutPlanAreaSummary } from "./projectSheetCutPlanAreaSummary.ts";
import { createSheetCutPlan } from "./sheetCutPlan.ts";
import { calculateSheetNestingLayout } from "./sheetNestingLayout.ts";
import { validateSheetNestingInput } from "./sheetNestingInput.ts";

function makeCutPlan(options = {}) {
  const materialId = options.materialId ?? "mdf-18";
  const thicknessMm = options.thicknessMm ?? 18;
  const id = options.id ?? "part-1";
  const batchReport = validateSheetNestingInput({
    schemaVersion: 1,
    sheet: {
      materialId,
      widthMm: options.sheetWidthMm ?? 1000,
      lengthMm: options.sheetLengthMm ?? 1000,
      thicknessMm,
      grainDirection: "none"
    },
    kerfMm: options.kerfMm ?? 3,
    parts: [{
      id,
      materialId,
      widthMm: options.partWidthMm ?? 200,
      lengthMm: options.partLengthMm ?? 300,
      thicknessMm,
      quantity: options.quantity ?? 2,
      grainDirection: "none",
      geometry: "rectangular"
    }]
  });
  assert.equal(batchReport.status, "ready");
  assert.ok(batchReport.result);
  const layout = calculateSheetNestingLayout({
    ...batchReport.result,
    ...(options.edgeTrimMm === undefined ? {} : { edgeTrimMm: options.edgeTrimMm })
  });
  return createSheetCutPlan({ schemaVersion: 1, batch: batchReport.result, layout });
}

function group(cutPlanReport, overrides = {}) {
  const plan = cutPlanReport.result;
  assert.ok(plan);
  return {
    materialId: plan.stockSheet.materialId,
    thicknessMm: plan.stockSheet.thicknessMm,
    sourcePartIds: plan.sourceParts.map((part) => part.id),
    cutPlanReport,
    ...overrides
  };
}

function assertBlocked(value, pattern) {
  const report = calculateProjectSheetCutPlanAreaSummary(value);
  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.ok(report.diagnostics.length > 0);
  if (pattern) assert.match(report.diagnostics.join(" "), pattern);
  return report;
}

test("proje alan özeti malzeme/kalınlık gruplarını, kaynak kimliklerini ve levha toplamlarını korur", () => {
  const mdf = makeCutPlan({
    id: "part-mdf",
    materialId: "mdf-18",
    thicknessMm: 18,
    sheetWidthMm: 1000,
    sheetLengthMm: 1000,
    quantity: 2,
    edgeTrimMm: { left: 10, right: 10, top: 5, bottom: 5 }
  });
  const plywood = makeCutPlan({
    id: "part-plywood",
    materialId: "plywood-8",
    thicknessMm: 8,
    sheetWidthMm: 800,
    sheetLengthMm: 600,
    partWidthMm: 100,
    partLengthMm: 200,
    quantity: 1
  });

  const report = calculateProjectSheetCutPlanAreaSummary({
    schemaVersion: 1,
    sourcePartIds: ["part-mdf", "part-plywood"],
    groups: [group(mdf), group(plywood)]
  });

  assert.equal(report.status, "ready");
  assert.ok(report.result);
  assert.equal(report.result.groupCount, 2);
  assert.deepEqual(report.result.sourcePartIds, ["part-mdf", "part-plywood"]);
  assert.deepEqual(report.result.groups.map((item) => item.groupId), [
    JSON.stringify(["mdf-18", 180]),
    JSON.stringify(["plywood-8", 80])
  ]);
  assert.deepEqual(report.result.groups.map((item) => item.sourcePartIds), [
    ["part-mdf"],
    ["part-plywood"]
  ]);
  assert.deepEqual(report.result.groups.map((item) => item.areaSummary.sheets.map((sheet) => sheet.sheetIndex)), [
    [1],
    [1]
  ]);
  assert.deepEqual(report.result.groups.map((item) => item.areaSummary.sheetCount), [1, 1]);
  assert.equal(report.result.totals.sheetCount, 2);
  assert.equal(report.result.totals.grossSheetAreaMm2, 1480000);
  assert.equal(report.result.totals.trimExcludedAreaMm2, 29800);
  assert.equal(report.result.totals.usableSheetAreaMm2, 1450200);
  assert.equal(report.result.totals.placedPartAreaMm2, 140000);
  assert.equal(report.result.totals.unoccupiedUsableAreaMm2, 1310200);
  assert.equal(report.result.totals.geometricOccupancyPercent, 9.65);
});

test("herhangi bir blocked grup tüm proje özetini blocked yapar ve kısmi toplam döndürmez", () => {
  const valid = makeCutPlan({ id: "part-a", materialId: "mdf-18", thicknessMm: 18, quantity: 1 });
  const blockedPlan = {
    schemaVersion: 1,
    status: "blocked",
    result: null,
    diagnostics: ["Levha yerleşimi operatör girdisi bekliyor."]
  };

  assertBlocked({
    schemaVersion: 1,
    sourcePartIds: ["part-a", "part-b"],
    groups: [
      group(valid),
      { materialId: "mdf-8", thicknessMm: 8, sourcePartIds: ["part-b"], cutPlanReport: blockedPlan }
    ]
  }, /operatör girdisi bekliyor/);
});

test("grup malzemesi, kalınlığı ve kaynak Part sırası doğrulanmış kesim planıyla eşleşmelidir", () => {
  const plan = makeCutPlan({ id: "part-a", materialId: "mdf-18", thicknessMm: 18, quantity: 1 });
  assertBlocked({
    schemaVersion: 1,
    sourcePartIds: ["part-a"],
    groups: [group(plan, { materialId: "plywood-18" })]
  }, /levha malzeme kimliği/);

  assertBlocked({
    schemaVersion: 1,
    sourcePartIds: ["part-a"],
    groups: [group(plan, { thicknessMm: 16 })]
  }, /levha kalınlığı/);

  assertBlocked({
    schemaVersion: 1,
    sourcePartIds: ["different-part"],
    groups: [group(plan, { sourcePartIds: ["different-part"] })]
  }, /kaynak Part ID listesi/);
});

test("seçili proje Part listesi her grupta tam bir kez temsil edilmelidir", () => {
  const first = makeCutPlan({ id: "part-a", materialId: "mdf-18", thicknessMm: 18, quantity: 1 });
  const second = makeCutPlan({ id: "part-b", materialId: "mdf-8", thicknessMm: 8, quantity: 1 });

  assertBlocked({
    schemaVersion: 1,
    sourcePartIds: ["part-a", "part-b", "part-c"],
    groups: [group(first), group(second)]
  }, /karşılığı bulunmayan seçili Part ID/);

  assertBlocked({
    schemaVersion: 1,
    sourcePartIds: ["part-a"],
    groups: [
      group(first),
      { ...group(second), sourcePartIds: ["part-a"] }
    ]
  }, /birden fazla malzeme\/kalınlık grubunda/);
});

test("boş proje seçimi boş ve sıfır alan toplamları üretir", () => {
  const report = calculateProjectSheetCutPlanAreaSummary({
    schemaVersion: 1,
    sourcePartIds: [],
    groups: []
  });

  assert.equal(report.status, "empty");
  assert.deepEqual(report.result?.totals, {
    sheetCount: 0,
    grossSheetAreaMm2: 0,
    trimExcludedAreaMm2: 0,
    usableSheetAreaMm2: 0,
    placedPartAreaMm2: 0,
    unoccupiedUsableAreaMm2: 0,
    geometricOccupancyPercent: null
  });
  assert.deepEqual(report.result?.groups, []);
});


// DOM-120: independent cross-consumer area reconciliation from cut-plan geometry.
function independentlyReconcileArea(cutPlanReport) {
  const plan = cutPlanReport.result;
  assert.ok(plan);
  const trim = plan.edgeTrimMm ?? { left: 0, right: 0, top: 0, bottom: 0 };
  const grossPerSheet = plan.stockSheet.widthMm * plan.stockSheet.lengthMm;
  const usablePerSheet =
    (plan.stockSheet.widthMm - trim.left - trim.right) *
    (plan.stockSheet.lengthMm - trim.top - trim.bottom);
  const trimPerSheet = grossPerSheet - usablePerSheet;
  const roundedArea = (value) => Math.round(value * 100) / 100;
  const roundedPercent = (placed, usable) =>
    usable === 0 ? null : Math.round((placed / usable) * 10_000) / 100;
  const sheets = plan.sheets.map((sheet) => {
    const placedArea = sheet.placements.reduce(
      (sum, placement) => sum + placement.widthMm * placement.lengthMm,
      0
    );
    return {
      sheetIndex: sheet.index,
      grossSheetAreaMm2: roundedArea(grossPerSheet),
      trimExcludedAreaMm2: roundedArea(trimPerSheet),
      usableSheetAreaMm2: roundedArea(usablePerSheet),
      placedPartAreaMm2: roundedArea(placedArea),
      unoccupiedUsableAreaMm2: roundedArea(usablePerSheet - placedArea),
      geometricOccupancyPercent: roundedPercent(placedArea, usablePerSheet)
    };
  });
  const placedArea = sheets.reduce((sum, sheet) => sum + sheet.placedPartAreaMm2, 0);
  const usableArea = usablePerSheet * sheets.length;
  return {
    schemaVersion: 1,
    sheetCount: sheets.length,
    grossSheetAreaMm2: roundedArea(grossPerSheet * sheets.length),
    trimExcludedAreaMm2: roundedArea(trimPerSheet * sheets.length),
    usableSheetAreaMm2: roundedArea(usableArea),
    placedPartAreaMm2: roundedArea(placedArea),
    unoccupiedUsableAreaMm2: roundedArea(usableArea - placedArea),
    geometricOccupancyPercent: roundedPercent(placedArea, usableArea),
    sheets
  };
}

test("DOM-120 mixed-stock project area summary reconciles against per-sheet cut-plan geometry and weighted totals", () => {
  const mdf = makeCutPlan({
    id: "part-mdf",
    materialId: "mdf-18",
    thicknessMm: 18,
    sheetWidthMm: 1000,
    sheetLengthMm: 1000,
    quantity: 2,
    edgeTrimMm: { left: 10, right: 10, top: 5, bottom: 5 }
  });
  const plywood = makeCutPlan({
    id: "part-plywood",
    materialId: "plywood-8",
    thicknessMm: 8,
    sheetWidthMm: 800,
    sheetLengthMm: 600,
    partWidthMm: 700,
    partLengthMm: 500,
    quantity: 3
  });
  assert.equal(mdf.status, "ready");
  assert.equal(plywood.status, "ready");
  assert.ok(plywood.result);
  assert.ok(plywood.result.sheets.length > 1, "fixture must exercise a multi-sheet stock group");

  const inputGroups = [group(mdf), group(plywood)];
  const report = calculateProjectSheetCutPlanAreaSummary({
    schemaVersion: 1,
    sourcePartIds: ["part-mdf", "part-plywood"],
    groups: inputGroups
  });
  assert.equal(report.status, "ready");
  assert.ok(report.result);
  assert.equal(report.result.groupCount, inputGroups.length);

  for (let index = 0; index < inputGroups.length; index += 1) {
    assert.deepEqual(
      report.result.groups[index].areaSummary,
      independentlyReconcileArea(inputGroups[index].cutPlanReport),
      "each material group must reconcile gross, trim, usable, placement, offcut and sheet-level occupancy"
    );
  }

  const expectedTotals = report.result.groups.reduce((totals, groupSummary) => {
    const area = groupSummary.areaSummary;
    totals.sheetCount += area.sheetCount;
    totals.grossSheetAreaMm2 += area.grossSheetAreaMm2;
    totals.trimExcludedAreaMm2 += area.trimExcludedAreaMm2;
    totals.usableSheetAreaMm2 += area.usableSheetAreaMm2;
    totals.placedPartAreaMm2 += area.placedPartAreaMm2;
    totals.unoccupiedUsableAreaMm2 += area.unoccupiedUsableAreaMm2;
    return totals;
  }, {
    sheetCount: 0,
    grossSheetAreaMm2: 0,
    trimExcludedAreaMm2: 0,
    usableSheetAreaMm2: 0,
    placedPartAreaMm2: 0,
    unoccupiedUsableAreaMm2: 0
  });
  expectedTotals.geometricOccupancyPercent = expectedTotals.usableSheetAreaMm2 === 0
    ? null
    : Math.round(
        (expectedTotals.placedPartAreaMm2 / expectedTotals.usableSheetAreaMm2) * 10_000
      ) / 100;
  assert.deepEqual(report.result.totals, expectedTotals);
});


test("DOM-337 proje alan özeti sparse ve accessor kaynak listelerini getter çalıştırmadan atomik reddeder", () => {
  const plan = makeCutPlan({ id: "part-a", materialId: "mdf-18", thicknessMm: 18, quantity: 1 });
  const valid = { schemaVersion: 1, sourcePartIds: ["part-a"], groups: [group(plan)] };

  const sparseProjectIds = [];
  sparseProjectIds.length = 2;
  sparseProjectIds[1] = "part-a";
  assertBlocked({ ...valid, sourcePartIds: sparseProjectIds }, /boş veya erişimci/);

  const sparseGroups = [];
  sparseGroups.length = 2;
  sparseGroups[1] = group(plan);
  assertBlocked({ ...valid, groups: sparseGroups }, /boş veya erişimci/);

  const sparseGroupIds = [];
  sparseGroupIds.length = 2;
  sparseGroupIds[1] = "part-a";
  assertBlocked({ ...valid, groups: [group(plan, { sourcePartIds: sparseGroupIds })] }, /boş veya erişimci/);

  let getterRuns = 0;
  const accessorIds = [];
  Object.defineProperty(accessorIds, "0", {
    enumerable: true,
    get() { getterRuns += 1; return "part-a"; }
  });
  accessorIds.length = 1;
  assertBlocked({ ...valid, sourcePartIds: accessorIds }, /boş veya erişimci/);
  assert.equal(getterRuns, 0);

  const accessorGroupIds = [];
  Object.defineProperty(accessorGroupIds, "0", {
    enumerable: true,
    get() { getterRuns += 1; return "part-a"; }
  });
  accessorGroupIds.length = 1;
  assertBlocked(
    { ...valid, groups: [group(plan, { sourcePartIds: accessorGroupIds })] },
    /boş veya erişimci/
  );
  assert.equal(getterRuns, 0);
});


test("DOM-236 project area-summary boundary hides opaque thrown Proxy values", () => {
  const trapCalls = { getPrototypeOf: 0, get: 0, ownKeys: 0, getOwnPropertyDescriptor: 0 };
  const opaqueThrown = new Proxy({}, {
    getPrototypeOf() { trapCalls.getPrototypeOf += 1; return Object.prototype; },
    get() { trapCalls.get += 1; return undefined; },
    ownKeys() { trapCalls.ownKeys += 1; return []; },
    getOwnPropertyDescriptor() { trapCalls.getOwnPropertyDescriptor += 1; return undefined; }
  });
  const hostileInput = new Proxy({}, {
    ownKeys() { throw opaqueThrown; }
  });

  const report = calculateProjectSheetCutPlanAreaSummary(hostileInput);
  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  // DOM-435: copyDataRecord now guards the classification, so the request
  // envelope surfaces its label diagnostic instead of the whole-summary generic.
  assert.deepEqual(report.diagnostics, [
    "Proje kesim planı alan özeti isteği güvenli biçimde incelenemedi."
  ]);
  assert.deepEqual(trapCalls, {
    getPrototypeOf: 0,
    get: 0,
    ownKeys: 0,
    getOwnPropertyDescriptor: 0
  });
});

test("DOM-367: accessor/sparse proje alan özeti zarfı, grup kayıtları ve nested kesim planı girdileri getter çalıştırmadan reddedilir", () => {
  const freshValid = () => {
    const plan = makeCutPlan({ id: "part-a", materialId: "mdf-18", thicknessMm: 18, quantity: 2 });
    return {
      plan,
      value: { schemaVersion: 1, sourcePartIds: ["part-a"], groups: [group(plan)] }
    };
  };
  const cases = [];
  const defineAccessor = (target, key, counters) => {
    const counter = { runs: 0 };
    counters.push(counter);
    const original = target[key];
    Object.defineProperty(target, key, {
      enumerable: true,
      get() { counter.runs += 1; return original; }
    });
  };
  const addCase = (mutate) => {
    const { value, plan } = freshValid();
    const counters = [];
    mutate(value, plan, counters);
    cases.push({ value, counters });
  };

  for (const field of ["schemaVersion", "sourcePartIds", "groups"]) {
    addCase((value, _plan, counters) => defineAccessor(value, field, counters));
  }
  for (const field of ["materialId", "thicknessMm", "sourcePartIds", "cutPlanReport"]) {
    addCase((value, _plan, counters) => defineAccessor(value.groups[0], field, counters));
  }
  addCase((value, _plan, counters) => defineAccessor(value.groups, "0", counters));
  addCase((value, _plan, counters) => defineAccessor(value.sourcePartIds, "0", counters));
  addCase((value, _plan, counters) => defineAccessor(value.groups[0].sourcePartIds, "0", counters));
  addCase((value, plan, counters) => defineAccessor(plan, "status", counters));
  addCase((value, plan, counters) => defineAccessor(plan, "result", counters));
  addCase((value, plan, counters) => defineAccessor(plan.result, "stockSheet", counters));
  addCase((value, plan, counters) => defineAccessor(plan.result.stockSheet, "materialId", counters));
  addCase((value, plan, counters) => defineAccessor(plan.result, "sourceParts", counters));
  addCase((value, plan, counters) => defineAccessor(plan.result.sourceParts, "0", counters));
  addCase((value, plan, counters) => defineAccessor(plan.result.sourceParts[0], "widthMm", counters));
  addCase((value, plan, counters) => defineAccessor(plan.result, "sheets", counters));
  addCase((value, plan, counters) => defineAccessor(plan.result.sheets, "0", counters));
  addCase((value, plan, counters) => defineAccessor(plan.result.sheets[0], "placements", counters));
  addCase((value, plan, counters) => defineAccessor(plan.result.sheets[0].placements, "0", counters));
  addCase((value, plan, counters) => defineAccessor(plan.result.sheets[0].placements[0], "xMm", counters));

  addCase((value) => { value.groups.extra = 1; });
  addCase((value) => { value.sourcePartIds.extra = 1; });
  addCase((value) => { value.groups[0].sourcePartIds.extra = 1; });
  addCase((value) => {
    Object.defineProperty(value.sourcePartIds, "0", { enumerable: false, value: "part-a" });
  });
  addCase((value) => { value[Symbol("extra")] = 1; });
  addCase((value) => {
    Object.defineProperty(value, "extra", { enumerable: false, value: 1 });
  });
  class EnvelopeRecord {
    constructor(source) { Object.assign(this, source); }
  }
  class GroupRecord {
    constructor(source) { Object.assign(this, source); }
  }
  addCase((value) => { value.groups = [new GroupRecord(value.groups[0])]; });
  addCase((value) => {
    const envelope = new EnvelopeRecord(value);
    Object.assign(value, envelope);
    Object.setPrototypeOf(value, EnvelopeRecord.prototype);
  });
  class ListArray extends Array {}
  addCase((value) => { value.groups = ListArray.from(value.groups); });

  assert.ok(cases.length >= 25);
  for (const { value, counters } of cases) {
    const report = assertBlocked(value);
    assert.equal(report.result, null);
    for (const counter of counters) assert.equal(counter.runs, 0);
  }

  const { value: sparseGroupsValue } = freshValid();
  const sparseGroups = [];
  sparseGroups.length = 2;
  sparseGroups[1] = sparseGroupsValue.groups[0];
  sparseGroupsValue.groups = sparseGroups;
  assertBlocked(sparseGroupsValue, /boş veya erişimci/);

  const { value: extendedValue } = freshValid();
  extendedValue.groups.extra = 1;
  assertBlocked(extendedValue, /boş veya erişimci/);

  const { value: proxyValue } = freshValid();
  const proxyEnvelope = new Proxy(proxyValue, {
    ownKeys() { throw new Error("SECRET-PROXY-MESSAGE"); },
    get(target, key) { return target[key]; },
    getOwnPropertyDescriptor(target, key) { return Object.getOwnPropertyDescriptor(target, key); }
  });
  const proxyReport = assertBlocked(proxyEnvelope, /güvenli biçimde/);
  assert.doesNotMatch(proxyReport.diagnostics.join(" "), /SECRET-PROXY-MESSAGE/);

  const { value: denseValue } = freshValid();
  const before = JSON.stringify(denseValue);
  const dense = calculateProjectSheetCutPlanAreaSummary(denseValue);
  assert.equal(dense.status, "ready");
  assert.ok(dense.result);
  assert.equal(dense.result.groupCount, 1);
  assert.deepEqual(dense.result.sourcePartIds, ["part-a"]);
  assert.deepEqual(dense.result.groups.map((item) => [
    item.groupId, item.materialId, item.thicknessMm, item.sourcePartIds, item.areaSummary.sheetCount
  ]), [[JSON.stringify(["mdf-18", 180]), "mdf-18", 18, ["part-a"], 1]]);
  assert.deepEqual(dense.result.totals, {
    sheetCount: 1,
    grossSheetAreaMm2: 1000000,
    trimExcludedAreaMm2: 0,
    usableSheetAreaMm2: 1000000,
    placedPartAreaMm2: 120000,
    unoccupiedUsableAreaMm2: 880000,
    geometricOccupancyPercent: 12
  });
  assert.equal(JSON.stringify(denseValue), before);
});

test("DOM-435 project area-summary record/list classifications never leak opaque reflection failures", () => {
  const secret = "dom435-opaque-secret";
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
  const plan = makeCutPlan({ id: "part-1", materialId: "mdf-18", thicknessMm: 18, quantity: 2 });
  const validGroup = group(plan);
  const cloneGroup = () => JSON.parse(JSON.stringify(validGroup));
  const requestWith = (mutateGroup) => {
    const candidate = cloneGroup();
    mutateGroup(candidate);
    return { schemaVersion: 1, sourcePartIds: ["part-1"], groups: [candidate] };
  };
  const assertExactBlocked = (value, diagnostics) => {
    const report = calculateProjectSheetCutPlanAreaSummary(value);
    assert.equal(report.status, "blocked");
    assert.equal(report.result, null);
    assert.deepEqual(report.diagnostics, diagnostics);
    const serialized = JSON.stringify(report.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };

  // Opaque root/record classifications surface their label diagnostic (DOM-426..434 pattern).
  for (const input of [revoked({}), throwing({})]) {
    assertExactBlocked(input, ["Proje kesim planı alan özeti isteği güvenli biçimde incelenemedi."]);
  }
  for (const sourcePartIds of [revoked(["part-1"]), throwing(["part-1"])]) {
    assertExactBlocked(
      { schemaVersion: 1, sourcePartIds, groups: [validGroup] },
      ["Proje seçili Part ID listesi güvenli biçimde incelenemedi."]
    );
  }
  for (const groups of [revoked([validGroup]), throwing([validGroup])]) {
    assertExactBlocked(
      { schemaVersion: 1, sourcePartIds: ["part-1"], groups },
      ["Proje kesim planı grupları güvenli biçimde incelenemedi."]
    );
  }
  assertExactBlocked(
    { schemaVersion: 1, sourcePartIds: ["part-1"], groups: [revoked(validGroup)] },
    ["Kesim planı grubunun 1. kaydı güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    { schemaVersion: 1, sourcePartIds: ["part-1"], groups: [throwing(validGroup)] },
    ["Kesim planı grubu güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    requestWith((candidate) => { candidate.sourcePartIds = revoked(["part-1"]); }),
    ['["mdf-18",180] kaynak Part ID listesi güvenli biçimde incelenemedi.']
  );

  // Opaque nested cut-plan classifications surface their label diagnostics.
  for (const cutPlanReport of [revoked(plan), throwing(plan)]) {
    assertExactBlocked(
      requestWith((candidate) => { candidate.cutPlanReport = cutPlanReport; }),
      ["Kesim planı raporu güvenli biçimde incelenemedi."]
    );
  }
  assertExactBlocked(
    requestWith((candidate) => { candidate.cutPlanReport.diagnostics = revoked([]); }),
    ["Kesim planı raporu tanıları güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    requestWith((candidate) => { candidate.cutPlanReport.result = revoked(candidate.cutPlanReport.result); }),
    ["Kesim planı sonucu güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    requestWith((candidate) => { candidate.cutPlanReport.result = throwing(candidate.cutPlanReport.result); }),
    ["Kesim planı sonucu güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    requestWith((candidate) => { candidate.cutPlanReport.result.sourceParts = revoked(candidate.cutPlanReport.result.sourceParts); }),
    ["Kesim planı kaynak parçaları güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    requestWith((candidate) => { candidate.cutPlanReport.result.sourceParts = [revoked(candidate.cutPlanReport.result.sourceParts[0])]; }),
    ["Kesim planı kaynak parçasının 1. kaydı güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    requestWith((candidate) => { candidate.cutPlanReport.result.sourceParts = [throwing(candidate.cutPlanReport.result.sourceParts[0])]; }),
    ["Kesim planı kaynak parçası güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    requestWith((candidate) => { candidate.cutPlanReport.result.sheets = revoked(candidate.cutPlanReport.result.sheets); }),
    ["Kesim planı levha kayıtları güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    requestWith((candidate) => { candidate.cutPlanReport.result.sheets = [revoked(candidate.cutPlanReport.result.sheets[0])]; }),
    ["Kesim planı levhasının 1. kaydı güvenli biçimde incelenemedi."]
  );
  assertExactBlocked(
    requestWith((candidate) => { candidate.cutPlanReport.result.sheets[0].placements = revoked(candidate.cutPlanReport.result.sheets[0].placements); }),
    ["Kesim planı placement kayıtları güvenli biçimde incelenemedi."]
  );

  // Dense non-list inputs keep their specific diagnostics.
  assertExactBlocked(
    { schemaVersion: 1, sourcePartIds: "x", groups: [] },
    ["Proje seçili Part ID listesi bir liste olmalıdır."]
  );
  assertExactBlocked(
    { schemaVersion: 1, sourcePartIds: ["part-1"], groups: "x" },
    ["Proje kesim planı grupları bir liste olmalıdır."]
  );

  // Dense valid input still summarizes mm areas with provenance, source unmutated.
  const denseValue = { schemaVersion: 1, sourcePartIds: ["part-1"], groups: [validGroup] };
  const before = JSON.stringify(denseValue);
  const ready = calculateProjectSheetCutPlanAreaSummary(denseValue);
  assert.equal(ready.status, "ready");
  assert.ok(ready.result);
  assert.equal(ready.result.totals.sheetCount, 1);
  assert.equal(ready.result.totals.grossSheetAreaMm2, 1000000);
  assert.equal(ready.result.totals.placedPartAreaMm2, 120000);
  assert.deepEqual(ready.result.groups[0].sourcePartIds, ["part-1"]);
  assert.equal(JSON.stringify(denseValue), before);
});
