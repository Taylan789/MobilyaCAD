import assert from "node:assert/strict";
import test from "node:test";
import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import { calculateCabinetProjectProductionWithDiagnostics } from "./projectProduction.ts";
import { createProjectSheetNestingBatches } from "./projectSheetNestingBatches.ts";
import { createProjectSheetCutPlan } from "./projectSheetCutPlan.ts";
import { createFreshProjectSheetCutPlanExport, readProductionDiagnostics } from "./projectSheetCutPlanExport.ts";
import { validateProjectSheetCutPlanFreshness } from "./projectSheetCutPlanFreshness.ts";
import { calculateSheetNestingLayout } from "./sheetNestingLayout.ts";
import { createProjectPartSnapshot } from "./projectPartSnapshot.ts";

function part(id, overrides = {}) {
  return {
    id,
    furnitureId: "furniture-1",
    name: id,
    width: 500,
    length: 700,
    thickness: 18,
    quantity: 2,
    material: "MDF",
    materialId: "mdf-18",
    grainDirection: "length",
    edgeBanding: { top: false, bottom: false, left: false, right: false },
    ...overrides
  };
}

function productionReport(parts, overrides = {}) {
  return {
    schemaVersion: 1,
    status: "ready",
    canExport: true,
    isEmpty: false,
    supportedFurniture: [{ furnitureId: "furniture-1", family: "cabinet" }],
    unsupportedFurniture: [],
    blockedFurniture: [],
    projectErrors: [],
    exportBlockers: [],
    firstError: null,
    result: { schemaVersion: 1, furniture: [], parts },
    ...overrides
  };
}

function savedPlan(parts, selectedPartIds) {
  const currentReport = productionReport(parts);
  const batches = createProjectSheetNestingBatches({
    schemaVersion: 1,
    productionReport: currentReport,
    partIds: selectedPartIds,
    stockSheets: [{
      sheet: {
        materialId: "mdf-18",
        widthMm: 1200,
        lengthMm: 1000,
        thicknessMm: 18,
        grainDirection: "length"
      },
      kerfMm: 3
    }]
  });
  assert.equal(batches.status, "ready", batches.diagnostics.join(" "));
  assert.ok(batches.result);
  const layouts = batches.result.batches.map((group) => ({
    groupId: JSON.stringify([group.materialId, Math.round(group.thicknessMm * 10)]),
    layoutReport: calculateSheetNestingLayout(group.batch)
  }));
  const plan = createProjectSheetCutPlan({
    schemaVersion: 1,
    batchReport: batches,
    layoutReports: layouts
  });
  assert.equal(plan.status, "ready", plan.diagnostics.join(" "));
  assert.ok(plan.json);
  return plan.json;
}

function request(json, parts, selectedPartIds, reportOverrides = {}) {
  return {
    schemaVersion: 1,
    freshness: {
      schemaVersion: 1,
      savedPlanJson: json,
      productionReport: productionReport(parts, reportOverrides),
      currentSelectedPartIds: selectedPartIds
    }
  };
}

function assertBlocked(result, freshnessStatus, pattern) {
  assert.equal(result.status, "blocked");
  assert.equal(result.freshnessStatus, freshnessStatus);
  assert.equal(result.result, null);
  assert.equal(result.json, null);
  assert.ok(result.diagnostics.length > 0);
  if (pattern) assert.match(result.diagnostics.join(" "), pattern);
}

test("fresh JSON v2 ve canExport raporu tam eşleştiğinde tek export kapısı JSON'u korur", () => {
  const parts = [part("part-1")];
  const json = savedPlan(parts, ["part-1"]);
  const result = createFreshProjectSheetCutPlanExport(request(json, parts, ["part-1"]));

  assert.equal(result.status, "ready");
  assert.equal(result.freshnessStatus, "fresh");
  assert.equal(result.json, json);
  assert.deepEqual(result.sourcePartIds, ["part-1"]);
  assert.equal(result.result.projectPartSnapshot?.parts.length, 1);
  assert.deepEqual(result.diagnostics, []);
});

test("fresh JSON v3 kullanıcı girdili levha kaynağı provenance bilgisini export boyunca korur", () => {
  const parts = [part("part-1")];
  const envelope = JSON.parse(savedPlan(parts, ["part-1"]));
  const stockSheetSource = {
    sourceId: "atelier-stock-sheet-18",
    revision: "revision-2026-11-18-b"
  };
  envelope.formatVersion = 3;
  envelope.result.groups[0].stockSheetSource = stockSheetSource;
  const json = JSON.stringify(envelope);
  const result = createFreshProjectSheetCutPlanExport(request(json, parts, ["part-1"]));
  assert.equal(result.status, "ready");
  assert.equal(result.freshnessStatus, "fresh");
  assert.equal(result.json, json);
  assert.deepEqual(result.result.groups[0]?.stockSheetSource, stockSheetSource);
});

test("seçilmemiş Part alanı değiştiğinde export stale olur ve JSON üretmez", () => {
  const original = [
    part("part-1"),
    part("excluded-part", { materialId: "plywood-8", material: "Kontrplak", thickness: 8, grainDirection: "width" })
  ];
  const json = savedPlan(original, ["part-1"]);
  const changed = [
    original[0],
    { ...original[1], name: "Güncellenmiş hariç parça" }
  ];
  const result = createFreshProjectSheetCutPlanExport(request(json, changed, ["part-1"]));

  assertBlocked(result, "stale", /snapshot.*değişmiş/);
});

test("güncel seçim kapsamı değiştiğinde export stale olur", () => {
  const parts = [part("part-1")];
  const json = savedPlan(parts, ["part-1"]);
  const result = createFreshProjectSheetCutPlanExport(
    request(json, parts, ["part-1", "new-selection"])
  );

  assertBlocked(result, "stale", /seçim kapsamı/);
});

test("canExport false veya export blocker varsa fresh plan JSON'u dışa aktarılmaz", () => {
  const parts = [part("part-1")];
  const json = savedPlan(parts, ["part-1"]);
  const blockedByAdapter = createFreshProjectSheetCutPlanExport(request(
    json,
    parts,
    ["part-1"],
    {
      canExport: false,
      exportBlockers: ["Kesitli panel geometrisi dışa aktarım adapter'ında desteklenmiyor."]
    }
  ));
  assertBlocked(blockedByAdapter, "blocked", /Kesitli panel geometrisi/);

  const blockedByFlag = createFreshProjectSheetCutPlanExport(request(
    json,
    parts,
    ["part-1"],
    { canExport: false }
  ));
  assertBlocked(blockedByFlag, "blocked", /canExport=true/);
});

test("v1 dosyası okunabilir kalsa da v2 freshness export kapısından geçemez", () => {
  const parts = [part("part-1")];
  const v2 = JSON.parse(savedPlan(parts, ["part-1"]));
  delete v2.result.projectPartSnapshot;
  v2.formatVersion = 1;
  const v1Json = JSON.stringify(v2);
  const result = createFreshProjectSheetCutPlanExport(request(v1Json, parts, ["part-1"]));

  assertBlocked(result, "blocked", /formatVersion 2/);
});

test("freshness girdisi veya v2 için güncel seçim listesi eksikse export blocked olur", () => {
  const parts = [part("part-1")];
  const json = savedPlan(parts, ["part-1"]);
  const missingFreshness = createFreshProjectSheetCutPlanExport({ schemaVersion: 1 });
  assertBlocked(missingFreshness, "blocked", /güncellik doğrulaması girdisi zorunludur/);

  const freshness = request(json, parts, ["part-1"]).freshness;
  delete freshness.currentSelectedPartIds;
  const missingSelection = createFreshProjectSheetCutPlanExport({
    schemaVersion: 1,
    freshness
  });
  assertBlocked(missingSelection, "blocked", /currentSelectedPartIds/);
});


function cabinetRequest(id) {
  const noBanding = { top: false, bottom: false, left: false, right: false };
  return {
    schemaVersion: 1,
    furniture: {
      id,
      widthMm: 800,
      heightMm: 720,
      depthMm: 560,
      material: "MDF"
    },
    profile: {
      panelThicknessMm: 18,
      carcassStyle: "between-sides",
      backPanel: { enabled: false },
      shelfCount: 0,
      doors: { enabled: false, count: 0 },
      edgeBandingByGroup: Object.fromEntries(
        BODY_PANEL_GROUPS.map((group) => [group, { ...noBanding }])
      )
    },
    materials: [{
      id: "mdf-18",
      name: "MDF",
      category: "panel",
      thicknessesMm: [18],
      unit: "mm"
    }]
  };
}

function savedPlanFromProductionReport(report) {
  const partIds = report.result.parts.map((entry) => entry.id);
  const grainDirectionsByPartId = Object.fromEntries(
    partIds.map((partId) => [partId, "length"])
  );
  const batches = createProjectSheetNestingBatches({
    schemaVersion: 1, productionReport: report, partIds,
    stockSheets: [{
      sheet: {
        materialId: "mdf-18", widthMm: 2800, lengthMm: 2070,
        thicknessMm: 18, grainDirection: "length"
      },
      kerfMm: 3,
      grainDirectionsByPartId
    }]
  });
  assert.equal(batches.status, "ready", batches.diagnostics.join(" "));
  assert.ok(batches.result);
  const layouts = batches.result.batches.map((group) => ({
    groupId: JSON.stringify([group.materialId, Math.round(group.thicknessMm * 10)]),
    layoutReport: calculateSheetNestingLayout(group.batch)
  }));
  const plan = createProjectSheetCutPlan({
    schemaVersion: 1, batchReport: batches, layoutReports: layouts
  });
  assert.equal(plan.status, "ready", plan.diagnostics.join(" "));
  assert.ok(plan.json);
  return { json: plan.json, partIds, grainDirectionsByPartId };
}

function projectReportWithCutout({ invalid = false } = {}) {
  const furniture = cabinetRequest("cutout-cabinet");
  const base = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [furniture]
  });
  assert.equal(base.status, "ready", base.firstError ?? "");
  assert.ok(base.result);
  const top = base.result.parts.find((item) => item.id === "cutout-cabinet-top");
  assert.ok(top);

  return calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [furniture],
    panelCutouts: [{
      partId: top.id,
      geometry: {
        schemaVersion: 1,
        widthMm: top.width,
        lengthMm: top.length,
        thicknessMm: top.thickness,
        outerEdgeBanding: top.edgeBanding,
        cutouts: [{
          id: "opening-1",
          xMm: invalid ? 0 : 10,
          yMm: 10,
          widthMm: 50,
          lengthMm: 50,
          edgeBanding: { top: false, bottom: false, left: false, right: false }
        }]
      }
    }]
  });
}

test("DOM-244 real project report preserves complete Part identity through JSON v2/v3 freshness and export", () => {
  const furniture = cabinetRequest("dom244-ready-cabinet");
  furniture.furniture.materialId = "mdf-18";
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1, furniture: [furniture]
  });
  assert.equal(report.status, "ready", report.firstError ?? "");
  assert.equal(report.canExport, true);
  assert.ok(report.result);

  const { json: jsonV2, partIds, grainDirectionsByPartId } = savedPlanFromProductionReport(report);
  const expectedSnapshot = createProjectPartSnapshot(report.result.parts);
  const v2Freshness = validateProjectSheetCutPlanFreshness({
    schemaVersion: 1, savedPlanJson: jsonV2,
    productionReport: report, currentSelectedPartIds: partIds, grainDirectionsByPartId
  });
  assert.equal(v2Freshness.status, "fresh");
  assert.deepEqual(v2Freshness.result?.projectPartSnapshot, expectedSnapshot);

  const v2Export = createFreshProjectSheetCutPlanExport({
    schemaVersion: 1,
    freshness: {
      schemaVersion: 1, savedPlanJson: jsonV2,
      productionReport: report, currentSelectedPartIds: partIds, grainDirectionsByPartId
    }
  });
  assert.equal(v2Export.status, "ready");
  assert.equal(v2Export.json, jsonV2);
  assert.deepEqual(v2Export.result.projectPartSnapshot, expectedSnapshot);
  assert.deepEqual(v2Export.sourcePartIds, partIds);

  const envelopeV3 = JSON.parse(jsonV2);
  const stockSheetSource = { sourceId: "atelier-sheet-18", revision: "rev-dom244-01" };
  envelopeV3.formatVersion = 3;
  envelopeV3.result.groups[0].stockSheetSource = stockSheetSource;
  const jsonV3 = JSON.stringify(envelopeV3);
  const v3Freshness = validateProjectSheetCutPlanFreshness({
    schemaVersion: 1, savedPlanJson: jsonV3,
    productionReport: report, currentSelectedPartIds: partIds, grainDirectionsByPartId
  });
  assert.equal(v3Freshness.status, "fresh");
  assert.equal(v3Freshness.json, jsonV3);
  assert.deepEqual(v3Freshness.result?.projectPartSnapshot, expectedSnapshot);
  assert.deepEqual(v3Freshness.result?.groups[0]?.stockSheetSource, stockSheetSource);

  const v3Export = createFreshProjectSheetCutPlanExport({
    schemaVersion: 1,
    freshness: {
      schemaVersion: 1, savedPlanJson: jsonV3,
      productionReport: report, currentSelectedPartIds: partIds, grainDirectionsByPartId
    }
  });
  assert.equal(v3Export.status, "ready");
  assert.equal(v3Export.json, jsonV3);
  assert.deepEqual(v3Export.result.projectPartSnapshot, expectedSnapshot);
  assert.deepEqual(v3Export.result.groups[0]?.stockSheetSource, stockSheetSource);
});

test("DOM-244 real material-identity conflict provenance remains blocked at JSON v2/v3 export", () => {
  const premium = cabinetRequest("dom244-material-premium");
  premium.furniture.material = "MDF Lam Premium";
  premium.furniture.materialId = "mdf-18";
  premium.materials = premium.materials.map((entry) =>
    entry.id === "mdf-18" ? { ...entry, name: "MDF Lam Premium" } : entry
  );
  const standard = cabinetRequest("dom244-material-standard");
  standard.furniture.material = "MDF Lam 18";
  standard.furniture.materialId = "mdf-18";
  standard.materials = standard.materials.map((entry) =>
    entry.id === "mdf-18" ? { ...entry, name: "MDF Lam 18" } : entry
  );

  const blockedReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1, furniture: [premium, standard]
  });
  assert.equal(blockedReport.status, "blocked");
  assert.equal(blockedReport.canExport, false);
  assert.equal(blockedReport.result, null);
  const conflictDiagnostic = blockedReport.blockedFurniture.find(
    (entry) => entry.materialIdentityConflict !== undefined
  );
  assert.ok(conflictDiagnostic?.materialIdentityConflict);

  const readyFurniture = cabinetRequest("dom244-source-cabinet");
  readyFurniture.furniture.materialId = "mdf-18";
  const readyReport = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1, furniture: [readyFurniture]
  });
  assert.equal(readyReport.status, "ready", readyReport.firstError ?? "");
  assert.ok(readyReport.result);
  const { json: jsonV2, partIds, grainDirectionsByPartId } = savedPlanFromProductionReport(readyReport);
  const blockedV2 = createFreshProjectSheetCutPlanExport({
    schemaVersion: 1,
    freshness: {
      schemaVersion: 1, savedPlanJson: jsonV2,
      productionReport: blockedReport, currentSelectedPartIds: partIds, grainDirectionsByPartId
    }
  });
  assertBlocked(blockedV2, "blocked", /mdf-18/);
  assert.equal(blockedV2.result, null);
  assert.equal(blockedV2.json, null);
  assert.deepEqual(
    blockedV2.productionDiagnostics.find((entry) => entry.materialIdentityConflict !== undefined)
      ?.materialIdentityConflict,
    conflictDiagnostic.materialIdentityConflict
  );

  const malformedBlocked = { ...blockedReport, result: readyReport.result };
  const blockedV3 = createFreshProjectSheetCutPlanExport({
    schemaVersion: 1,
    freshness: {
      schemaVersion: 1, savedPlanJson: jsonV2,
      productionReport: malformedBlocked, currentSelectedPartIds: partIds, grainDirectionsByPartId
    }
  });
  assertBlocked(blockedV3, "blocked", /kısmi Part sonucu taşıyamaz/);
  assert.equal(blockedV3.result, null);
  assert.equal(blockedV3.json, null);
  assert.deepEqual(blockedV3.productionDiagnostics, blockedV2.productionDiagnostics);
});

test("unsupported family diagnostics reach the export gate with source context and no partial JSON", () => {
  const report = calculateCabinetProjectProductionWithDiagnostics({
    schemaVersion: 1,
    furniture: [{
      schemaVersion: 1,
      furniture: { id: "custom-furniture" },
      family: "custom-family"
    }]
  });
  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);

  const parts = [part("part-1")];
  const json = savedPlan(parts, ["part-1"]);
  const result = createFreshProjectSheetCutPlanExport(
    request(json, parts, ["part-1"], report)
  );

  assertBlocked(result, "blocked", /custom-furniture.*custom-family.*unsupported-family/);
  assert.deepEqual(result.productionDiagnostics, [{
    source: "unsupportedFurniture",
    furnitureId: "custom-furniture",
    family: "custom-family",
    code: "unsupported-family",
    message: report.unsupportedFurniture[0].message
  }]);
});

test("invalid panel cutout diagnostics reach the export gate without a partial JSON", () => {
  const report = projectReportWithCutout({ invalid: true });
  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.equal(report.blockedFurniture[0]?.code, "invalid-panel-geometry");

  const parts = [part("part-1")];
  const json = savedPlan(parts, ["part-1"]);
  const result = createFreshProjectSheetCutPlanExport(
    request(json, parts, ["part-1"], report)
  );

  assertBlocked(result, "blocked", /cutout-cabinet.*cabinet.*invalid-panel-geometry/);
  assert.deepEqual(result.productionDiagnostics, [{
    source: "blockedFurniture",
    furnitureId: "cutout-cabinet",
    family: "cabinet",
    code: "invalid-panel-geometry",
    message: report.blockedFurniture[0].message
  }]);
});

test("valid cutout geometry remains an explicit export blocker with its original message", () => {
  const report = projectReportWithCutout();
  assert.equal(report.status, "ready");
  assert.equal(report.canExport, false);
  assert.equal(report.exportBlockers.length, 1);

  const parts = [part("part-1")];
  const json = savedPlan(parts, ["part-1"]);
  const result = createFreshProjectSheetCutPlanExport(
    request(json, parts, ["part-1"], report)
  );

  assertBlocked(result, "blocked", /Kesitli panel geometrisi/);
  assert.deepEqual(result.productionDiagnostics, [{
    source: "exportBlockers",
    furnitureId: null,
    family: null,
    code: null,
    message: report.exportBlockers[0]
  }]);
});


test("DOM-113 structured material conflict provenance reaches cut-plan export diagnostics without a partial JSON", () => {
  const parts = [part("part-1")];
  const json = savedPlan(parts, ["part-1"]);
  const materialIdentityConflict = {
  "materialId": "mdf-18",
  "sources": [
    {
      "furnitureId": "cabinet-1",
      "partId": "cabinet-side",
      "materialLabel": "MDF Lam Premium"
    },
    {
      "furnitureId": "cabinet-1",
      "partId": "cabinet-top",
      "materialLabel": "MDF Lam Premium"
    },
    {
      "furnitureId": "table-1",
      "partId": "table-top",
      "materialLabel": "MDF Lam 18"
    }
  ]
};
  const cabinetMessage = "mdf-18 catalog identity conflicts on cabinet-1.";
  const tableMessage = "mdf-18 catalog identity conflicts on table-1.";
  const report = productionReport(parts, {
    status: "blocked",
    canExport: false,
    blockedFurniture: [
      {
        furnitureId: "cabinet-1",
        family: "cabinet",
        code: "invalid-material",
        message: cabinetMessage,
        materialIdentityConflict
      },
      {
        furnitureId: "table-1",
        family: "table",
        code: "invalid-material",
        message: tableMessage,
        materialIdentityConflict
      }
    ],
    firstError: cabinetMessage,
    result: null
  });
  const result = createFreshProjectSheetCutPlanExport(request(json, parts, ["part-1"], report));

  assertBlocked(result, "blocked", /mdf-18 catalog identity conflicts/);
  assert.deepEqual(result.productionDiagnostics, [
    {
      source: "blockedFurniture",
      furnitureId: "cabinet-1",
      family: "cabinet",
      code: "invalid-material",
      message: cabinetMessage,
      materialIdentityConflict
    },
    {
      source: "blockedFurniture",
      furnitureId: "table-1",
      family: "table",
      code: "invalid-material",
      message: tableMessage,
      materialIdentityConflict
    }
  ]);
});

test("DOM-113 malformed or incomplete material conflict provenance fails closed", () => {
  const parts = [part("part-1")];
  const json = savedPlan(parts, ["part-1"]);
  const validSources = [{"furnitureId":"cabinet-1","partId":"cabinet-side","materialLabel":"MDF Lam Premium"},{"furnitureId":"cabinet-1","partId":"cabinet-top","materialLabel":"MDF Lam Premium"},{"furnitureId":"table-1","partId":"table-top","materialLabel":"MDF Lam 18"}];
  const validConflict = { materialId: "mdf-18", sources: validSources };
  const malformedCases = [
    {
      name: "out-of-order sources",
      conflict: { ...validConflict, sources: [...validSources].reverse() },
      furnitureId: "cabinet-1",
      code: "invalid-material"
    },
    {
      name: "duplicate source",
      conflict: { ...validConflict, sources: [validSources[0], validSources[0], validSources[2]] },
      furnitureId: "cabinet-1",
      code: "invalid-material"
    },
    {
      name: "labels normalize to one identity",
      conflict: { materialId: "mdf-18", sources: [
        { furnitureId: "cabinet-1", partId: "cabinet-top", materialLabel: " MDF Lam Premium " },
        { furnitureId: "table-1", partId: "table-top", materialLabel: "mdf lam premium" }
      ] },
      furnitureId: "cabinet-1",
      code: "invalid-material"
    },
    {
      name: "diagnostic furniture is absent from sources",
      conflict: validConflict,
      furnitureId: "missing-furniture",
      code: "invalid-material"
    },
    {
      name: "null diagnostic furniture identity",
      conflict: validConflict,
      furnitureId: null,
      code: "invalid-material"
    },
    {
      name: "non-material diagnostic code",
      conflict: validConflict,
      furnitureId: "cabinet-1",
      code: "invalid-construction"
    },
    {
      name: "unknown conflict field",
      conflict: { ...validConflict, catalogName: "MDF" },
      furnitureId: "cabinet-1",
      code: "invalid-material"
    },
    {
      name: "conflict sources are not all diagnosed",
      conflict: validConflict,
      furnitureId: "cabinet-1",
      code: "invalid-material",
      omitOtherContributor: true
    }
  ];

  for (const malformed of malformedCases) {
    const message = "material identity conflict provenance invalid: " + malformed.name;
    const diagnostic = {
      furnitureId: malformed.furnitureId,
      family: "cabinet",
      code: malformed.code,
      message,
      materialIdentityConflict: malformed.conflict
    };
    const report = productionReport(parts, {
      status: "blocked",
      canExport: false,
      blockedFurniture: malformed.omitOtherContributor ? [diagnostic] : [
        diagnostic,
        {
          furnitureId: "table-1",
          family: "table",
          code: "invalid-material",
          message: "table-1 conflict",
          materialIdentityConflict: validConflict
        }
      ],
      firstError: message,
      result: null
    });
    const result = createFreshProjectSheetCutPlanExport(request(json, parts, ["part-1"], report));
    assertBlocked(result, "blocked", /provenance/i);
    assert.deepEqual(result.productionDiagnostics, [], malformed.name);
  }
});


function accessorArray(value, onRead) {
  const array = [value];
  Object.defineProperty(array, "0", {
    enumerable: true,
    configurable: true,
    get() {
      onRead();
      return value;
    }
  });
  return array;
}

function accessorField(value, field, onRead) {
  const result = { ...value };
  Object.defineProperty(result, field, {
    enumerable: true,
    configurable: true,
    get() {
      onRead();
      return value[field];
    }
  });
  return result;
}

test("DOM-232 production diagnostic arrays reject accessor indexes and sparse holes without invoking getters", () => {
  const parts = [part("part-1")];
  const json = savedPlan(parts, ["part-1"]);
  const fields = ["unsupportedFurniture", "blockedFurniture", "projectErrors", "exportBlockers"];

  for (const field of fields) {
    for (const kind of ["accessor", "sparse"]) {
      let getterCalls = 0;
      const entry = field.endsWith("Furniture")
        ? { furnitureId: "furniture-1", family: "cabinet", code: "invalid-construction", message: "Invalid diagnostic" }
        : "Invalid project diagnostic";
      const value = kind === "accessor"
        ? accessorArray(entry, () => { getterCalls += 1; })
        : new Array(1);
      const result = createFreshProjectSheetCutPlanExport(request(json, parts, ["part-1"], { [field]: value }));

      assertBlocked(result, "blocked", /dizi|property|alan/i);
      assert.equal(getterCalls, 0, field + " " + kind);
      assert.deepEqual(result.productionDiagnostics, [], field + " " + kind);
    }
  }
});

test("DOM-232 diagnostic entry accessors fail closed before any field getter executes", () => {
  const parts = [part("part-1")];
  const json = savedPlan(parts, ["part-1"]);
  const fields = ["message", "code", "furnitureId", "family", "materialIdentityConflict"];

  for (const collection of ["unsupportedFurniture", "blockedFurniture"]) {
    for (const field of fields) {
      let getterCalls = 0;
      const entry = accessorField({
        furnitureId: "furniture-1",
        family: "cabinet",
        code: "invalid-construction",
        message: "Invalid diagnostic"
      }, field, () => { getterCalls += 1; });
      const result = createFreshProjectSheetCutPlanExport(request(json, parts, ["part-1"], {
        status: "blocked",
        canExport: false,
        result: null,
        [collection]: [entry]
      }));

      assertBlocked(result, "blocked", /enumerable own data property/i);
      assert.equal(getterCalls, 0, collection + "." + field);
      assert.deepEqual(result.productionDiagnostics, [], collection + "." + field);
    }
  }
});

test("DOM-232 nested material conflict and source arrays reject accessors and sparse entries", () => {
  const parts = [part("part-1")];
  const json = savedPlan(parts, ["part-1"]);
  const baseSources = [
    { furnitureId: "cabinet-1", partId: "cabinet-side", materialLabel: "MDF Lam Premium" },
    { furnitureId: "table-1", partId: "table-top", materialLabel: "MDF Lam 18" }
  ];
  const cases = [
    {
      name: "conflict field accessor",
      build(onRead) {
        return accessorField({ materialId: "mdf-18", sources: baseSources }, "materialId", onRead);
      }
    },
    {
      name: "sources index accessor",
      build(onRead) {
        return { materialId: "mdf-18", sources: accessorArray(baseSources[0], onRead) };
      }
    },
    {
      name: "sources sparse index",
      build() {
        const sparse = new Array(2);
        sparse[1] = baseSources[1];
        return { materialId: "mdf-18", sources: sparse };
      }
    },
    {
      name: "source entry accessor",
      build(onRead) {
        return {
          materialId: "mdf-18",
          sources: [accessorField(baseSources[0], "partId", onRead), baseSources[1]]
        };
      }
    }
  ];

  for (const scenario of cases) {
    let getterCalls = 0;
    const conflict = scenario.build(() => { getterCalls += 1; });
    const blockedFurniture = [
      {
        furnitureId: "cabinet-1",
        family: "cabinet",
        code: "invalid-material",
        message: "cabinet material conflict",
        materialIdentityConflict: conflict
      },
      {
        furnitureId: "table-1",
        family: "table",
        code: "invalid-material",
        message: "table material conflict",
        materialIdentityConflict: conflict
      }
    ];
    const result = createFreshProjectSheetCutPlanExport(request(json, parts, ["part-1"], {
      status: "blocked",
      canExport: false,
      result: null,
      blockedFurniture,
      firstError: "cabinet material conflict"
    }));

    assertBlocked(result, "blocked", /enumerable own data property|dizi|property|seyrek/i);
    assert.equal(getterCalls, 0, scenario.name);
    assert.deepEqual(result.productionDiagnostics, [], scenario.name);
  }
});


function opaqueThrownValue(onInspection) {
  const target = {};
  Object.defineProperty(target, "message", {
    enumerable: true,
    configurable: true,
    get() {
      onInspection();
      throw new Error("Thrown error message getter must not execute.");
    }
  });
  return new Proxy(target, {
    getPrototypeOf() {
      onInspection();
      throw new Error("Thrown error prototype must not be inspected.");
    },
    get() {
      onInspection();
      throw new Error("Thrown error must not be coerced.");
    },
    ownKeys() {
      onInspection();
      throw new Error("Thrown error keys must not be inspected.");
    },
    getOwnPropertyDescriptor() {
      onInspection();
      throw new Error("Thrown error descriptors must not be inspected.");
    }
  });
}

test("DOM-233 thrown Proxy values are normalized without reflection, getters or coercion", () => {
  let exportInspections = 0;
  const exportThrownValue = opaqueThrownValue(() => { exportInspections += 1; });
  const exportInput = new Proxy({}, {
    getPrototypeOf() {
      throw exportThrownValue;
    }
  });
  const exportResult = createFreshProjectSheetCutPlanExport(exportInput);
  assertBlocked(exportResult, "blocked", /Proje kesim planı dışa aktarma isteği güvenli biçimde incelenemedi/);
  assert.deepEqual(exportResult.productionDiagnostics, []);
  assert.equal(exportInspections, 0);

  let freshnessInspections = 0;
  const freshnessThrownValue = opaqueThrownValue(() => { freshnessInspections += 1; });
  const freshnessInput = new Proxy({}, {
    getPrototypeOf() {
      throw freshnessThrownValue;
    }
  });
  const freshnessResult = validateProjectSheetCutPlanFreshness(freshnessInput);
  assert.equal(freshnessResult.status, "blocked");
  assert.equal(freshnessResult.result, null);
  assert.equal(freshnessResult.json, null);
  // DOM-434: safeRecord now guards the classification, so the request
  // envelope surfaces its label diagnostic instead of the whole-validation generic.
  assert.match(freshnessResult.diagnostics.join(" "), /Proje kesim planı güncellik isteği güvenli biçimde incelenemedi/);
  assert.equal(freshnessInspections, 0);
});

test("DOM-233 internally-created validation errors retain their safe diagnostics", () => {
  const exportResult = createFreshProjectSheetCutPlanExport({ schemaVersion: 2 });
  assertBlocked(exportResult, "blocked", /Desteklenmeyen proje kesim planı dışa aktarma şema sürümü/);

  const freshnessResult = validateProjectSheetCutPlanFreshness({ schemaVersion: 2 });
  assert.equal(freshnessResult.status, "blocked");
  assert.match(freshnessResult.diagnostics.join(" "), /Desteklenmeyen proje kesim planı güncellik şema sürümü/);
});

test("DOM-380 production diagnostic copies map opaque Proxy reflection failures to safe diagnostics and cap diagnostic lists at 100000", () => {
  const secret = "DOM-380 trap secret must not leak";
  const throwingProxy = (onTrap) => new Proxy({}, {
    getPrototypeOf() { onTrap(); throw new Error(secret); },
    ownKeys() { onTrap(); throw new Error(secret); },
    getOwnPropertyDescriptor() { onTrap(); throw new Error(secret); },
    get() { onTrap(); throw new Error(secret); }
  });

  // Direct diagnostic reader: opaque reflection failure becomes a registered
  // safe error instead of leaking the trap's foreign message.
  let directTraps = 0;
  assert.throws(
    () => readProductionDiagnostics(throwingProxy(() => { directTraps += 1; })),
    (error) => {
      assert.ok(directTraps > 0);
      assert.match(error.message, /Güncel proje üretim raporu güvenli biçimde incelenemedi/);
      assert.equal(error.message.includes(secret), false);
      return true;
    }
  );

  // A throwing Proxy diagnostic entry fails closed the same way.
  let entryTraps = 0;
  assert.throws(
    () => readProductionDiagnostics({
      unsupportedFurniture: [],
      blockedFurniture: [throwingProxy(() => { entryTraps += 1; })],
      projectErrors: [],
      exportBlockers: [],
      firstError: null
    }),
    (error) => {
      assert.ok(entryTraps > 0);
      assert.match(error.message, /güvenli biçimde incelenemedi/);
      assert.equal(error.message.includes(secret), false);
      return true;
    }
  );

  // Export gate: a throwing Proxy production report blocks atomically with
  // no partial JSON/result and no leaked trap message.
  const exportResult = createFreshProjectSheetCutPlanExport({
    schemaVersion: 1,
    freshness: {
      schemaVersion: 1,
      savedPlanJson: "{}",
      productionReport: throwingProxy(() => {}),
      currentSelectedPartIds: []
    }
  });
  assertBlocked(exportResult, "blocked", /Güncel proje üretim raporu güvenli biçimde incelenemedi/);
  assert.equal(exportResult.diagnostics.join(" ").includes(secret), false);
  assert.deepEqual(exportResult.productionDiagnostics, []);

  // Diagnostic lists are bounded before ownKeys/reflection of a huge list.
  const oversized = {
    unsupportedFurniture: [],
    blockedFurniture: [],
    projectErrors: Array.from({ length: 100_001 }, (_, index) => "hata " + index),
    exportBlockers: [],
    firstError: null
  };
  assert.throws(
    () => readProductionDiagnostics(oversized),
    /Güncel proje üretim raporu projectErrors liste olmalı ve 100000 satırı aşmamalıdır/
  );
  const oversizedExport = createFreshProjectSheetCutPlanExport({
    schemaVersion: 1,
    freshness: {
      schemaVersion: 1,
      savedPlanJson: "{}",
      productionReport: { ...oversized, status: "blocked", canExport: false, result: null },
      currentSelectedPartIds: []
    }
  });
  assertBlocked(oversizedExport, "blocked", /100000 satırı aşmamalıdır/);
  assert.equal(oversizedExport.result, null);
  assert.equal(oversizedExport.json, null);

  // Exact boundary stays readable: 100000 dense diagnostic messages are
  // preserved with their source, and the source report is not mutated.
  const boundaryReport = {
    unsupportedFurniture: [],
    blockedFurniture: [{
      furnitureId: "furniture-1",
      family: "cabinet",
      code: "invalid-material",
      message: "Malzeme kimliği doğrulanamadı."
    }],
    projectErrors: Array.from({ length: 100_000 }, (_, index) => "hata " + index),
    exportBlockers: [],
    firstError: "hata 0"
  };
  const boundaryClone = structuredClone(boundaryReport);
  const diagnostics = readProductionDiagnostics(boundaryReport);
  assert.equal(diagnostics.length, 100_001);
  assert.deepEqual(diagnostics[0], {
    source: "blockedFurniture",
    furnitureId: "furniture-1",
    family: "cabinet",
    code: "invalid-material",
    message: "Malzeme kimliği doğrulanamadı."
  });
  assert.deepEqual(diagnostics[1], {
    source: "projectErrors",
    furnitureId: null,
    family: null,
    code: null,
    message: "hata 0"
  });
  assert.deepEqual(boundaryReport, boundaryClone);
});

test("DOM-247 restored JSON v2/v3 freshness invalidates directional edge-band catalog identity or unit changes and blocks export atomically", () => {
  const originalPart = part("part-edge-band", {
    edgeBanding: { top: true, bottom: false, left: false, right: false },
    edgeBandingByEdge: {
      top: { edgeBandingId: "pvc-top", unit: "m" }
    }
  });
  const parts = [originalPart];
  const selectedPartIds = ["part-edge-band"];
  const jsonV2 = savedPlan(parts, selectedPartIds);
  assert.equal(JSON.parse(jsonV2).formatVersion, 2);

  const stockSheetSource = {
    sourceId: "atelier-stock-sheet-edge-band",
    revision: "revision-dom247-01"
  };
  const envelopeV3 = JSON.parse(jsonV2);
  envelopeV3.formatVersion = 3;
  envelopeV3.result.groups[0].stockSheetSource = stockSheetSource;
  const jsonV3 = JSON.stringify(envelopeV3);
  const plans = [["JSON v2", jsonV2], ["JSON v3", jsonV3]];
  const edits = [
    ["catalog identity", (assignment) => ({ ...assignment, edgeBandingId: "pvc-top-revised" })],
    ["explicit unit", (assignment) => ({ ...assignment, unit: "mm" })]
  ];

  for (const [format, savedPlanJson] of plans) {
    const unchanged = createFreshProjectSheetCutPlanExport(
      request(savedPlanJson, parts, selectedPartIds)
    );
    assert.equal(unchanged.status, "ready", format + " unchanged plan must remain exportable");
    assert.equal(unchanged.freshnessStatus, "fresh", format + " unchanged plan must remain fresh");
    assert.equal(unchanged.json, savedPlanJson);

    for (const [label, updateAssignment] of edits) {
      const changedPart = {
        ...originalPart,
        edgeBandingByEdge: {
          ...originalPart.edgeBandingByEdge,
          top: updateAssignment(originalPart.edgeBandingByEdge.top)
        }
      };
      const changedParts = [changedPart];
      const freshness = validateProjectSheetCutPlanFreshness({
        schemaVersion: 1,
        savedPlanJson,
        productionReport: productionReport(changedParts),
        currentSelectedPartIds: selectedPartIds
      });

      assert.equal(freshness.status, "stale", format + " " + label);
      assert.equal(freshness.result, null, format + " " + label + " must not return a partial plan");
      assert.equal(freshness.json, null, format + " " + label + " must not return export JSON");
      assert.match(
        freshness.diagnostics.join(" "),
        /part-edge-band üretim Part snapshot'ı değişmiş/,
        format + " " + label + " must identify the changed canonical Part snapshot"
      );

      const exported = createFreshProjectSheetCutPlanExport(
        request(savedPlanJson, changedParts, selectedPartIds)
      );
      assertBlocked(
        exported,
        "stale",
        /part-edge-band üretim Part snapshot'ı değişmiş/
      );
      assert.deepEqual(exported.sourcePartIds, selectedPartIds);
    }
  }

  assert.deepEqual(
    JSON.parse(jsonV3).result.groups[0].stockSheetSource,
    stockSheetSource,
    "stale checks must not mutate saved JSON v3 stock-sheet provenance"
  );
});
