import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import {
  calculateSheetCutPlanAreaSummary,
  type SheetCutPlanAreaSummary,
  type SheetCutPlanReport
} from "./sheetCutPlan.ts";

export interface ProjectSheetCutPlanAreaGroupSummary {
  /** Stable opaque key derived from catalog material ID and normalized 0.1 mm thickness. */
  groupId: string;
  materialId: string;
  thicknessMm: number;
  sourcePartIds: string[];
  areaSummary: SheetCutPlanAreaSummary;
}

export interface ProjectSheetCutPlanAreaTotals {
  sheetCount: number;
  grossSheetAreaMm2: number;
  trimExcludedAreaMm2: number;
  usableSheetAreaMm2: number;
  placedPartAreaMm2: number;
  unoccupiedUsableAreaMm2: number;
  /** Weighted geometric occupancy across groups; not material yield or waste. */
  geometricOccupancyPercent: number | null;
}

export interface ProjectSheetCutPlanAreaSummary {
  schemaVersion: 1;
  groupCount: number;
  /** Selected project Part IDs in original project order. */
  sourcePartIds: string[];
  totals: ProjectSheetCutPlanAreaTotals;
  /** Group order follows the supplied batch order; sheet indexes remain local to each group. */
  groups: ProjectSheetCutPlanAreaGroupSummary[];
}

export type ProjectSheetCutPlanAreaSummaryReport =
  | { schemaVersion: 1; status: "ready" | "empty"; result: ProjectSheetCutPlanAreaSummary; diagnostics: [] }
  | { schemaVersion: 1; status: "blocked"; result: null; diagnostics: string[] };

type RecordValue = Record<string, unknown>;

const areaSummaryFallback = "Proje kesim planı alan özeti güvenli biçimde hesaplanamadı.";

function record(value: unknown, label: string): RecordValue {
  try {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
    }
    return value as RecordValue;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

const REQUEST_KEYS = new Set(["schemaVersion", "sourcePartIds", "groups"]);
const GROUP_KEYS = new Set(["materialId", "thicknessMm", "sourcePartIds", "cutPlanReport"]);
const CUT_PLAN_REPORT_KEYS = new Set(["schemaVersion", "status", "result", "diagnostics"]);
const CUT_PLAN_KEYS = new Set([
  "schemaVersion", "strategy", "stockSheet", "kerfMm", "edgeTrimMm", "sourceParts", "sheets", "totalPieceCount"
]);
const STOCK_SHEET_KEYS = new Set(["materialId", "widthMm", "lengthMm", "thicknessMm", "grainDirection"]);
const EDGE_TRIM_KEYS = new Set(["left", "right", "top", "bottom"]);
const SOURCE_PART_KEYS = new Set([
  "id", "materialId", "widthMm", "lengthMm", "thicknessMm", "quantity", "grainDirection", "geometry"
]);
const SHEET_KEYS = new Set(["index", "pieceCount", "placements"]);
const PLACEMENT_KEYS = new Set([
  "sourcePartId", "pieceNumber", "sheetIndex", "xMm", "yMm", "widthMm", "lengthMm", "rotationDeg"
]);
const MAX_AREA_SUMMARY_LIST_ITEMS = 100_000;
const MAX_AREA_SUMMARY_RECORD_KEYS = 100_000;

function copyDataRecord(
  value: RecordValue,
  label: string,
  allowedKeys: ReadonlySet<string>
): RecordValue {
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length > MAX_AREA_SUMMARY_RECORD_KEYS) {
      throw createSafeValidationError(label + " alanları güvenli biçimde incelenemedi.");
    }
    const copy = Object.create(null) as RecordValue;
    for (const key of keys) {
      if (typeof key !== "string") {
        throw createSafeValidationError(label + " alanları yalnızca metin anahtarı içermelidir.");
      }
      if (!allowedKeys.has(key)) {
        throw createSafeValidationError(label + " için desteklenmeyen alan: " + key + ".");
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError(label + " alanları own enumerable data property olmalıdır.");
      }
      Object.defineProperty(copy, key, {
        value: descriptor.value,
        enumerable: true,
        configurable: true,
        writable: true
      });
    }
    return copy;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function copyDenseValueList(value: unknown, label: string): unknown[] {
  try {
    if (!Array.isArray(value)) throw createSafeValidationError(label + " bir liste olmalıdır.");
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw createSafeValidationError(label + " standart bir liste olmalıdır.");
    }
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
    if (
      typeof length !== "number" ||
      !Number.isSafeInteger(length) ||
      length < 0 ||
      length > MAX_AREA_SUMMARY_LIST_ITEMS
    ) {
      throw createSafeValidationError(label + " bir liste olmalıdır ve " + MAX_AREA_SUMMARY_LIST_ITEMS + " kaydı aşmamalıdır.");
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1) {
      throw createSafeValidationError(label + " boş veya erişimci öğe ya da ek alan taşıyamaz.");
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length) {
        throw createSafeValidationError(label + " yalnızca sıralı indeks içermelidir.");
      }
    }
    const items: unknown[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError(label + " boş veya erişimci içeren öğe taşıyamaz; own enumerable data property olmalıdır.");
      }
      items.push(descriptor.value);
    }
    return items;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function copyCutPlanReport(value: unknown): RecordValue {
  const report = copyDataRecord(
    record(value, "Kesim planı raporu"),
    "Kesim planı raporu",
    CUT_PLAN_REPORT_KEYS
  );
  report.diagnostics = copyDenseValueList(report.diagnostics, "Kesim planı raporu tanıları");
  if (report.result === null) return report;

  const plan = copyDataRecord(
    record(report.result, "Kesim planı sonucu"),
    "Kesim planı sonucu",
    CUT_PLAN_KEYS
  );
  plan.stockSheet = copyDataRecord(
    record(plan.stockSheet, "Kesim planı levha tanımı"),
    "Kesim planı levha tanımı",
    STOCK_SHEET_KEYS
  );
  if (plan.edgeTrimMm !== undefined) {
    plan.edgeTrimMm = copyDataRecord(
      record(plan.edgeTrimMm, "Kesim planı kenar trim payı"),
      "Kesim planı kenar trim payı",
      EDGE_TRIM_KEYS
    );
  }
  plan.sourceParts = copyDenseValueList(plan.sourceParts, "Kesim planı kaynak parçaları").map(
    (rawPart, offset) => copyDataRecord(
      record(rawPart, "Kesim planı kaynak parçasının " + (offset + 1) + ". kaydı"),
      "Kesim planı kaynak parçası",
      SOURCE_PART_KEYS
    )
  );
  plan.sheets = copyDenseValueList(plan.sheets, "Kesim planı levha kayıtları").map((rawSheet, offset) => {
    const sheet = copyDataRecord(
      record(rawSheet, "Kesim planı levhasının " + (offset + 1) + ". kaydı"),
      "Kesim planı levhası",
      SHEET_KEYS
    );
    sheet.placements = copyDenseValueList(sheet.placements, "Kesim planı placement kayıtları").map(
      (rawPlacement, placementOffset) => copyDataRecord(
        record(rawPlacement, "Kesim planı placement kaydının " + (placementOffset + 1) + ". öğesi"),
        "Kesim planı placement kaydı",
        PLACEMENT_KEYS
      )
    );
    return sheet;
  });
  report.result = plan;
  return report;
}

function identifier(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "" || value.trim() !== value) {
    throw createSafeValidationError(label + " boş olmayan ve kenar boşluğu içermeyen bir metin olmalıdır.");
  }
  return value;
}

function normalizeThickness(value: unknown, label: string): { mm: number; ticks: number } {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw createSafeValidationError(label + " sıfırdan büyük ve sonlu bir mm değeri olmalıdır.");
  }
  const scaled = value * 10;
  if (!Number.isFinite(scaled) || Math.abs(scaled) > Number.MAX_SAFE_INTEGER) {
    throw createSafeValidationError(label + " güvenli 0.1 mm aralığını aşıyor.");
  }
  const ticks = Math.round(scaled + Number.EPSILON * 10);
  if (!Number.isSafeInteger(ticks) || ticks <= 0) {
    throw createSafeValidationError(label + " güvenli 0.1 mm kalınlığına normalize edilemiyor.");
  }
  return { mm: ticks / 10, ticks };
}

function areaHundredths(value: number, label: string): bigint {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw createSafeValidationError(label + " sonlu ve sıfır veya pozitif mm² değeri olmalıdır.");
  }
  const scaled = value * 100;
  const rounded = Math.round(scaled);
  if (!Number.isFinite(scaled) || !Number.isSafeInteger(rounded)) {
    throw createSafeValidationError(label + " güvenli 0.01 mm² aralığını aşıyor.");
  }
  return BigInt(rounded);
}

function areaFromHundredths(value: bigint, label: string): number {
  if (value < 0n || value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw createSafeValidationError(label + " güvenli toplam mm² aralığını aşıyor.");
  }
  return Number(value) / 100;
}

function geometricOccupancyPercent(placedArea: bigint, usableArea: bigint): number | null {
  if (usableArea === 0n) return null;
  const roundedHundredths = (placedArea * 10_000n + usableArea / 2n) / usableArea;
  if (roundedHundredths > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw createSafeValidationError("Proje geometrik doluluk yüzdesi güvenli sayı aralığını aşıyor.");
  }
  return Number(roundedHundredths) / 100;
}

function emptyTotals(): ProjectSheetCutPlanAreaTotals {
  return {
    sheetCount: 0,
    grossSheetAreaMm2: 0,
    trimExcludedAreaMm2: 0,
    usableSheetAreaMm2: 0,
    placedPartAreaMm2: 0,
    unoccupiedUsableAreaMm2: 0,
    geometricOccupancyPercent: null
  };
}

function blocked(diagnostics: string[]): ProjectSheetCutPlanAreaSummaryReport {
  return { schemaVersion: 1, status: "blocked", result: null, diagnostics };
}

/**
 * Combines independently verified cut-plan area summaries by material and
 * normalized thickness. Every selected Part must occur in exactly one group.
 * One blocked or inconsistent group blocks the entire project summary.
 */
export function calculateProjectSheetCutPlanAreaSummary(value: unknown): ProjectSheetCutPlanAreaSummaryReport {
  try {
    const request = copyDataRecord(
      record(value, "Proje kesim planı alan özeti isteği"),
      "Proje kesim planı alan özeti isteği",
      REQUEST_KEYS
    );
    if (request.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen proje kesim planı alan özeti şema sürümü.");
    }
    const rawSourcePartIds = copyDenseValueList(request.sourcePartIds, "Proje seçili Part ID listesi");
    const rawGroups = copyDenseValueList(request.groups, "Proje kesim planı grupları");

    const sourcePartIds = rawSourcePartIds.map((rawId, index) =>
      identifier(rawId, "Seçili " + (index + 1) + ". proje Part ID")
    );
    const selectedIds = new Set<string>();
    for (const id of sourcePartIds) {
      if (selectedIds.has(id)) {
        throw createSafeValidationError("Proje seçili Part ID listesinde yinelenen kimlik var: " + id + ".");
      }
      selectedIds.add(id);
    }

    if (sourcePartIds.length === 0 && rawGroups.length === 0) {
      return {
        schemaVersion: 1,
        status: "empty",
        result: {
          schemaVersion: 1,
          groupCount: 0,
          sourcePartIds: [],
          totals: emptyTotals(),
          groups: []
        },
        diagnostics: []
      };
    }
    if (sourcePartIds.length === 0 || rawGroups.length === 0) {
      throw createSafeValidationError("Seçili proje Part ID'leri ile kesim planı grupları birlikte ve eksiksiz sağlanmalıdır.");
    }

    const seenPartIds = new Set<string>();
    const seenGroupIds = new Set<string>();
    const diagnostics: string[] = [];
    const groups: ProjectSheetCutPlanAreaGroupSummary[] = [];

    for (let index = 0; index < rawGroups.length; index += 1) {
      const rawGroup = copyDataRecord(
        record(rawGroups[index], "Kesim planı grubunun " + (index + 1) + ". kaydı"),
        "Kesim planı grubu",
        GROUP_KEYS
      );

      const materialId = identifier(rawGroup.materialId, "Kesim planı grup malzeme kimliği");
      const thickness = normalizeThickness(rawGroup.thicknessMm, materialId + " grup kalınlığı");
      const groupId = JSON.stringify([materialId, thickness.ticks]);
      if (seenGroupIds.has(groupId)) {
        throw createSafeValidationError(materialId + " / " + thickness.mm + " mm grubu birden fazla kez verilmiş.");
      }
      seenGroupIds.add(groupId);

      const rawGroupPartIds = copyDenseValueList(rawGroup.sourcePartIds, groupId + " kaynak Part ID listesi");
      if (rawGroupPartIds.length === 0) {
        throw createSafeValidationError(groupId + " grubu boş olmayan kaynak Part ID listesi taşımalıdır.");
      }
      const groupPartIds = rawGroupPartIds.map((rawId, partIndex) =>
        identifier(rawId, groupId + " grubunun " + (partIndex + 1) + ". kaynak Part ID'si")
      );
      const groupPartSet = new Set<string>();
      for (const id of groupPartIds) {
        if (groupPartSet.has(id)) {
          throw createSafeValidationError(groupId + " grubunda yinelenen kaynak Part ID var: " + id + ".");
        }
        groupPartSet.add(id);
        if (!selectedIds.has(id)) {
          throw createSafeValidationError(groupId + " grubu seçili proje listesinde bulunmayan Part ID içeriyor: " + id + ".");
        }
        if (seenPartIds.has(id)) {
          throw createSafeValidationError("Proje Part ID'si birden fazla malzeme/kalınlık grubunda bulunuyor: " + id + ".");
        }
        seenPartIds.add(id);
      }

      const cutPlanReport = copyCutPlanReport(rawGroup.cutPlanReport) as unknown as SheetCutPlanReport;
      const areaReport = calculateSheetCutPlanAreaSummary(cutPlanReport);
      if (areaReport.status === "blocked") {
        diagnostics.push(groupId + " grubu: " + areaReport.diagnostics.join(" "));
        continue;
      }
      if (areaReport.status !== "ready" || cutPlanReport.status !== "ready" || cutPlanReport.result === null) {
        throw createSafeValidationError(groupId + " grubu seçili kaynak parçalarına rağmen ready kesim planı taşımıyor.");
      }

      const plan = cutPlanReport.result;
      if (plan.stockSheet.materialId !== materialId) {
        throw createSafeValidationError(groupId + " grubu levha malzeme kimliğiyle eşleşmiyor.");
      }
      if (normalizeThickness(plan.stockSheet.thicknessMm, groupId + " levha kalınlığı").ticks !== thickness.ticks) {
        throw createSafeValidationError(groupId + " grubu levha kalınlığıyla eşleşmiyor.");
      }
      const planPartIds = plan.sourceParts.map((part) => part.id);
      if (
        planPartIds.length !== groupPartIds.length ||
        planPartIds.some((id, partIndex) => id !== groupPartIds[partIndex])
      ) {
        throw createSafeValidationError(groupId + " grubu kaynak Part ID listesi kesim planıyla aynı sırada ve eksiksiz eşleşmelidir.");
      }
      for (const part of plan.sourceParts) {
        if (
          part.materialId !== materialId ||
          normalizeThickness(part.thicknessMm, part.id + " kaynak parça kalınlığı").ticks !== thickness.ticks
        ) {
          throw createSafeValidationError(groupId + " grubu kesim planı farklı malzeme veya kalınlıkta kaynak parça içeriyor.");
        }
      }
      if (areaReport.result.sheetCount <= 0) {
        throw createSafeValidationError(groupId + " grubu kaynak parçaları için en az bir doğrulanmış levha içermelidir.");
      }

      groups.push({
        groupId,
        materialId,
        thicknessMm: thickness.mm,
        sourcePartIds: groupPartIds,
        areaSummary: areaReport.result
      });
    }

    const missingPartIds = sourcePartIds.filter((id) => !seenPartIds.has(id));
    if (missingPartIds.length > 0) {
      diagnostics.push("Kesim planı gruplarında karşılığı bulunmayan seçili Part ID'leri: " + missingPartIds.join(", ") + ".");
    }
    if (diagnostics.length > 0) return blocked(diagnostics);

    let sheetCount = 0;
    let gross = 0n;
    let trim = 0n;
    let usable = 0n;
    let placed = 0n;
    let unoccupied = 0n;

    for (const group of groups) {
      const summary = group.areaSummary;
      sheetCount += summary.sheetCount;
      if (!Number.isSafeInteger(sheetCount)) {
        throw createSafeValidationError("Proje toplam levha adedi güvenli sayı aralığını aşıyor.");
      }
      gross += areaHundredths(summary.grossSheetAreaMm2, "Brüt levha alanı");
      trim += areaHundredths(summary.trimExcludedAreaMm2, "Trim ile ayrılan alan");
      usable += areaHundredths(summary.usableSheetAreaMm2, "Net kullanılabilir levha alanı");
      placed += areaHundredths(summary.placedPartAreaMm2, "Yerleşen net parça alanı");
      unoccupied += areaHundredths(summary.unoccupiedUsableAreaMm2, "Kullanılmayan kullanılabilir alan");
    }

    const totals: ProjectSheetCutPlanAreaTotals = {
      sheetCount,
      grossSheetAreaMm2: areaFromHundredths(gross, "Toplam brüt levha alanı"),
      trimExcludedAreaMm2: areaFromHundredths(trim, "Toplam trim alanı"),
      usableSheetAreaMm2: areaFromHundredths(usable, "Toplam net kullanılabilir levha alanı"),
      placedPartAreaMm2: areaFromHundredths(placed, "Toplam yerleşen net parça alanı"),
      unoccupiedUsableAreaMm2: areaFromHundredths(unoccupied, "Toplam kullanılmayan kullanılabilir alan"),
      geometricOccupancyPercent: geometricOccupancyPercent(placed, usable)
    };

    return {
      schemaVersion: 1,
      status: "ready",
      result: {
        schemaVersion: 1,
        groupCount: groups.length,
        sourcePartIds,
        totals,
        groups
      },
      diagnostics: []
    };
  } catch (error) {
    return blocked([safeThrownMessage(error, areaSummaryFallback)]);
  }
}
