import { preflightJsonDuplicateObjectKeys } from "./jsonDuplicateKeyPreflight.ts";
import { calculateProjectSheetCutPlanAreaSummary } from "./projectSheetCutPlanAreaSummary.ts";
import { MAX_SHEET_NESTING_LAYOUT_PIECES } from "./sheetNestingLayout.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import { validateProjectPartSnapshot, type ProjectPartSnapshot } from "./projectPartSnapshot.ts";
import {
  parseSheetCutPlanJson,
  type SheetCutPlanResult,
  type SheetCutPlanReport
} from "./sheetCutPlan.ts";

export interface ProjectSheetCutPlanStockSheetSource {
  /** User/atölye tarafından sağlanan levha kaynağı kimliği. */
  sourceId: string;
  /** Kaynak kaydının kullanıcı/atölye tarafından sağlanan revizyonu. */
  revision: string;
}

export interface ProjectSheetCutPlanFileGroup {
  /** Stable key: JSON.stringify([materialId, normalizedThicknessTenthsMm]). */
  groupId: string;
  materialId: string;
  thicknessMm: number;
  sourcePartIds: string[];
  /** A fully validated machine-independent plan; sheet indexes are local to this group. */
  cutPlan: SheetCutPlanResult;
  /** Optional user-supplied provenance; it does not imply a catalog or supplier lookup. */
  stockSheetSource?: ProjectSheetCutPlanStockSheetSource;
}

export interface ProjectSheetCutPlanFileResult {
  schemaVersion: 1;
  /** Selected project Part IDs in their original project order. */
  sourcePartIds: string[];
  groups: ProjectSheetCutPlanFileGroup[];
  /** Present in JSON formatVersion 2 and 3; absent in legacy v1 files. */
  projectPartSnapshot?: ProjectPartSnapshot;
}

export type ProjectSheetCutPlanFileReport =
  | { schemaVersion: 1; status: "ready" | "empty"; result: ProjectSheetCutPlanFileResult; diagnostics: [] }
  | { schemaVersion: 1; status: "blocked"; result: null; diagnostics: string[] };

export type ProjectSheetCutPlanJsonReport =
  | { schemaVersion: 1; status: "ready" | "empty"; json: string; diagnostics: [] }
  | { schemaVersion: 1; status: "blocked"; json: null; diagnostics: string[] };

type RecordValue = Record<string, unknown>;

function identifier(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "" || value.trim() !== value) {
    throw createSafeValidationError(label + " boş olmayan ve kenar boşluğu içermeyen bir metin olmalıdır.");
  }
  return value;
}

/**
 * Copies a plain record through own enumerable data descriptors only.
 * Accessors, inherited/custom prototypes, symbol keys and Proxy reflection
 * failures are rejected before any field value is read; opaque thrown values
 * are never inspected beyond the registered safe-message WeakMap lookup.
 */
function copyPlainDataRecord(
  value: unknown,
  label: string,
  allowedKeys: ReadonlySet<string>
): RecordValue {
  try {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
    }
    const copy = Object.create(null) as RecordValue;
    for (const key of Reflect.ownKeys(value)) {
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
    if (
      (typeof error === "object" && error !== null) &&
      safeThrownMessage(error, "") !== ""
    ) {
      throw error;
    }
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

const PROJECT_SHEET_CUT_PLAN_RESULT_KEYS = new Set(["schemaVersion", "sourcePartIds", "groups", "projectPartSnapshot"]);
const PROJECT_SHEET_CUT_PLAN_GROUP_KEYS = new Set(["groupId", "materialId", "thicknessMm", "sourcePartIds", "cutPlan", "stockSheetSource"]);
const PROJECT_SHEET_CUT_PLAN_STOCK_SOURCE_KEYS = new Set(["sourceId", "revision"]);
const PROJECT_SHEET_CUT_PLAN_ENVELOPE_KEYS = new Set(["format", "formatVersion", "result"]);
const PROJECT_SHEET_CUT_PLAN_REPORT_KEYS = new Set(["schemaVersion", "status", "result", "diagnostics"]);
const PROJECT_SHEET_CUT_PLAN_MAX_DIAGNOSTICS = 100_000;

function denseDataArray(
  value: unknown,
  label: string,
  maximum: number,
  exceededMessage?: string
): unknown[] {
  try {
    if (!Array.isArray(value)) throw createSafeValidationError(label + " bir liste olmalıdır.");
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw createSafeValidationError(label + " standart yoğun dizi olmalıdır.");
    }
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
    if (typeof length !== "number" || !Number.isSafeInteger(length) || length < 0) {
      throw createSafeValidationError(label + " boş veya erişimci içeren öğe taşıyamaz.");
    }
    if (length > maximum) {
      throw createSafeValidationError(exceededMessage ?? (label + " en fazla " + maximum + " öğe taşıyabilir."));
    }
    const arrayKeys = Reflect.ownKeys(value);
    if (arrayKeys.length !== length + 1) {
      throw createSafeValidationError(label + " boş veya erişimci içeren öğe taşıyamaz.");
    }
    for (const key of arrayKeys) {
      if (key === "length") continue;
      if (
        typeof key !== "string" ||
        !/^(0|[1-9]\d*)$/.test(key) ||
        Number(key) >= length
      ) {
        throw createSafeValidationError(label + " boş veya erişimci içeren öğe taşıyamaz.");
      }
    }
    const items: unknown[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw createSafeValidationError(label + " boş veya erişimci içeren öğe taşıyamaz.");
      }
      items.push(descriptor.value);
    }
    return items;
  } catch (error) {
    if (
      (typeof error === "object" && error !== null) &&
      safeThrownMessage(error, "") !== ""
    ) {
      throw error;
    }
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

/**
 * Copies plain JSON-shaped data through own enumerable data descriptors only,
 * mirroring JSON.stringify omission semantics for undefined/function/symbol
 * object fields, so accessor-backed or cyclic plans are rejected before any
 * getter executes downstream. Objects/arrays use the standard prototypes;
 * depth is bounded by the existing JSON scan ceiling.
 */
function copyPlainJsonData(value: unknown, label: string, depth: number): unknown {
  try {
    if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      return value;
    }
    if (typeof value !== "object") {
      throw createSafeValidationError(label + " düz JSON verisi taşımalıdır.");
    }
    if (depth > PROJECT_SHEET_CUT_PLAN_JSON_SCAN_MAX_DEPTH) {
      throw createSafeValidationError(label + " düz JSON verisi taşımalıdır.");
    }
    if (Array.isArray(value)) {
      const items = denseDataArray(value, label, PROJECT_SHEET_CUT_PLAN_MAX_SOURCE_PARTS);
      return items.map((item) =>
        item === undefined || typeof item === "function" || typeof item === "symbol"
          ? null
          : copyPlainJsonData(item, label, depth + 1)
      );
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " düz JSON verisi taşımalıdır.");
    }
    const copy = Object.create(null) as RecordValue;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string") {
        throw createSafeValidationError(label + " düz JSON verisi taşımalıdır.");
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError(label + " düz JSON verisi taşımalıdır.");
      }
      const fieldValue = descriptor.value;
      if (fieldValue === undefined || typeof fieldValue === "function" || typeof fieldValue === "symbol") {
        continue;
      }
      Object.defineProperty(copy, key, {
        value: copyPlainJsonData(fieldValue, label, depth + 1),
        enumerable: true,
        configurable: true,
        writable: true
      });
    }
    return copy;
  } catch (error) {
    if (
      (typeof error === "object" && error !== null) &&
      safeThrownMessage(error, "") !== ""
    ) {
      throw error;
    }
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function blocked(message: string): ProjectSheetCutPlanFileReport {
  return { schemaVersion: 1, status: "blocked", result: null, diagnostics: [message] };
}

const PROJECT_SHEET_CUT_PLAN_JSON_SCAN_MAX_DEPTH = 64;
// Reuse the existing per-input nesting ceiling for the complete project source-Part list.
const PROJECT_SHEET_CUT_PLAN_MAX_SOURCE_PARTS = MAX_SHEET_NESTING_LAYOUT_PIECES;
const validationFallback = "Proje kesim planı JSON içeriği güvenli biçimde doğrulanamadı.";
const serializationFallback = "Proje kesim planı JSON serileştirmesi güvenli biçimde tamamlanamadı.";

/**
 * Validates every nested single-group plan with the existing v1 serializer/parser,
 * then validates complete project Part coverage and group identity with the
 * project area-summary domain contract. No partial group list is returned.
 */
function validateProjectSheetCutPlanFileResult(value: unknown): ProjectSheetCutPlanFileReport {
  try {
    const result = copyPlainDataRecord(value, "Proje kesim planı JSON sonucu", PROJECT_SHEET_CUT_PLAN_RESULT_KEYS);
    if (result.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen proje kesim planı sonuç şema sürümü.");
    }
    const rawSourcePartIds = denseDataArray(
      result.sourcePartIds,
      "Proje kesim planı kaynak Part ID listesi",
      PROJECT_SHEET_CUT_PLAN_MAX_SOURCE_PARTS,
      "Proje kesim planı seçili kaynak Part sayısı 100.000 sınırını aşamaz."
    );
    const rawGroups = denseDataArray(result.groups, "Proje kesim planı grupları", PROJECT_SHEET_CUT_PLAN_MAX_SOURCE_PARTS);
    // Every valid group owns at least one unique selected Part; reject impossible arrays early.
    if (rawGroups.length > rawSourcePartIds.length) {
      throw createSafeValidationError("Kesim planı grup sayısı seçili kaynak Part sayısını aşamaz.");
    }

    const sourcePartIds = rawSourcePartIds.map((rawId, index) =>
      identifier(rawId, "Seçili " + (index + 1) + ". proje Part ID")
    );
    const groups: ProjectSheetCutPlanFileGroup[] = [];
    const summaryGroups: Array<Record<string, unknown>> = [];
    let totalPhysicalPlacements = 0;

    for (let index = 0; index < rawGroups.length; index += 1) {
      const rawGroup = copyPlainDataRecord(
        rawGroups[index],
        "Kesim planı grubunun " + (index + 1) + ". kaydı",
        PROJECT_SHEET_CUT_PLAN_GROUP_KEYS
      );

      const groupId = identifier(rawGroup.groupId, "Kesim planı grup kimliği");
      const materialId = identifier(rawGroup.materialId, "Kesim planı grup malzeme kimliği");
      const rawGroupPartIds = denseDataArray(rawGroup.sourcePartIds, groupId + " kaynak Part ID listesi", PROJECT_SHEET_CUT_PLAN_MAX_SOURCE_PARTS);
      if (rawGroupPartIds.length === 0) {
        throw createSafeValidationError(groupId + " grubu boş olmayan kaynak Part ID listesi taşımalıdır.");
      }
      const groupPartIds = rawGroupPartIds.map((rawId, partIndex) =>
        identifier(rawId, groupId + " grubunun " + (partIndex + 1) + ". kaynak Part ID'si")
      );
      const stockSheetSource = rawGroup.stockSheetSource === undefined
        ? undefined
        : (() => {
            const source = copyPlainDataRecord(rawGroup.stockSheetSource, groupId + " levha kaynağı bilgisi", PROJECT_SHEET_CUT_PLAN_STOCK_SOURCE_KEYS);
            return {
              sourceId: identifier(source.sourceId, groupId + " levha kaynağı kimliği"),
              revision: identifier(source.revision, groupId + " levha kaynağı revizyonu")
            };
          })();
      const rawPlan = copyPlainJsonData(rawGroup.cutPlan, groupId + " kesim planı", 0);

      const parsedPlan: SheetCutPlanReport = parseSheetCutPlanJson(JSON.stringify({
        format: "MobilyaCADSheetCutPlan",
        formatVersion: 1,
        plan: rawPlan
      }));
      if (parsedPlan.status !== "ready" || parsedPlan.result === null) {
        throw createSafeValidationError(groupId + " grubu ready bir kesim planı taşımıyor: " + parsedPlan.diagnostics.join(" "));
      }
      for (const sheet of parsedPlan.result.sheets) {
        totalPhysicalPlacements += sheet.placements.length;
        if (totalPhysicalPlacements > MAX_SHEET_NESTING_LAYOUT_PIECES) {
          throw createSafeValidationError("Proje kesim planı toplam fiziksel yerleşim sayısı 100.000 sınırını aşamaz.");
        }
      }

      groups.push({
        groupId,
        materialId,
        thicknessMm: rawGroup.thicknessMm as number,
        sourcePartIds: groupPartIds,
        cutPlan: parsedPlan.result,
        ...(stockSheetSource === undefined ? {} : { stockSheetSource })
      });
      summaryGroups.push({
        materialId,
        thicknessMm: rawGroup.thicknessMm,
        sourcePartIds: groupPartIds,
        cutPlanReport: parsedPlan
      });
    }

    const projectPartSnapshot = result.projectPartSnapshot === undefined
      ? undefined
      : validateProjectPartSnapshot(result.projectPartSnapshot);
    if (projectPartSnapshot) {
      const snapshotIds = new Set(projectPartSnapshot.parts.map((part) => part.id));
      const missingPartIds = sourcePartIds.filter((id) => !snapshotIds.has(id));
      if (missingPartIds.length > 0) {
        throw createSafeValidationError("Proje Part snapshot seçili kaynak Part ID'lerini içermiyor: " + missingPartIds.join(", ") + ".");
      }
    }

    const summary = calculateProjectSheetCutPlanAreaSummary({
      schemaVersion: 1,
      sourcePartIds,
      groups: summaryGroups
    });
    if (summary.status === "blocked" || summary.result === null) {
      throw createSafeValidationError(summary.diagnostics.join(" "));
    }

    if (summary.status === "empty") {
      if (projectPartSnapshot && projectPartSnapshot.parts.length > 0) {
        throw createSafeValidationError("Empty proje kesim planı boş olmayan proje Part snapshot'ı taşıyamaz.");
      }
      return {
        schemaVersion: 1,
        status: "empty",
        result: {
          schemaVersion: 1,
          sourcePartIds: [],
          groups: [],
          ...(projectPartSnapshot === undefined ? {} : { projectPartSnapshot })
        },
        diagnostics: []
      };
    }

    if (summary.result.groups.length !== groups.length) {
      throw createSafeValidationError("Proje kesim planı grup sayısı doğrulanmış özetle eşleşmiyor.");
    }

    const normalizedGroups = groups.map((group, index) => {
      const verified = summary.result.groups[index];
      if (!verified || group.groupId !== verified.groupId) {
        throw createSafeValidationError(group.groupId + " grup kimliği malzeme/kalınlık anahtarıyla eşleşmiyor.");
      }
      return {
        groupId: verified.groupId,
        materialId: verified.materialId,
        thicknessMm: verified.thicknessMm,
        sourcePartIds: verified.sourcePartIds,
        cutPlan: group.cutPlan,
        ...(group.stockSheetSource === undefined ? {} : { stockSheetSource: group.stockSheetSource })
      };
    });

    return {
      schemaVersion: 1,
      status: "ready",
      result: {
        schemaVersion: 1,
        sourcePartIds: summary.result.sourcePartIds,
        groups: normalizedGroups,
        ...(projectPartSnapshot === undefined ? {} : { projectPartSnapshot })
      },
      diagnostics: []
    };
  } catch (error) {
    return blocked(safeThrownMessage(error, validationFallback));
  }
}

/** Parses the strict, versioned, machine-independent multi-group cut-plan envelope. */
export function parseProjectSheetCutPlanJson(value: unknown): ProjectSheetCutPlanFileReport {
  try {
    if (typeof value !== "string") {
      throw createSafeValidationError("Proje kesim planı JSON içeriği metin olmalıdır.");
    }
    // This bounded preflight detects duplicate decoded keys; inconclusive scans still use JSON.parse and the existing validators.
    if (preflightJsonDuplicateObjectKeys(value, PROJECT_SHEET_CUT_PLAN_JSON_SCAN_MAX_DEPTH) === "duplicate") {
      throw createSafeValidationError("Proje kesim planı JSON yinelenen nesne anahtarı içeriyor.");
    }
    const envelope = copyPlainDataRecord(JSON.parse(value) as unknown, "Proje kesim planı JSON zarfı", PROJECT_SHEET_CUT_PLAN_ENVELOPE_KEYS);
    if (
      envelope.format !== "MobilyaCADProjectSheetCutPlan" ||
      (envelope.formatVersion !== 1 && envelope.formatVersion !== 2 && envelope.formatVersion !== 3)
    ) {
      throw createSafeValidationError("Desteklenmeyen proje kesim planı JSON formatı veya sürümü.");
    }
    const validated = validateProjectSheetCutPlanFileResult(envelope.result);
    if (validated.status === "blocked" || validated.result === null) return validated;
    const hasStockSheetSource = validated.result.groups.some((group) => group.stockSheetSource !== undefined);
    if (
      (envelope.formatVersion === 2 || envelope.formatVersion === 3) &&
      validated.result.projectPartSnapshot === undefined
    ) {
      throw createSafeValidationError("Proje kesim planı JSON v2/v3 tam proje Part snapshot'ı taşımalıdır.");
    }
    if (
      envelope.formatVersion === 1 &&
      (validated.result.projectPartSnapshot !== undefined || hasStockSheetSource)
    ) {
      throw createSafeValidationError("Proje kesim planı JSON v1 snapshot veya levha kaynağı provenance alanı taşıyamaz.");
    }
    if (envelope.formatVersion === 2 && hasStockSheetSource) {
      throw createSafeValidationError("Proje kesim planı JSON v2 levha kaynağı provenance alanı taşıyamaz.");
    }
    if (envelope.formatVersion === 3 && !hasStockSheetSource) {
      throw createSafeValidationError("Proje kesim planı JSON v3 en az bir levha kaynağı provenance kaydı taşımalıdır.");
    }
    return validated;
  } catch (error) {
    return blocked(safeThrownMessage(error, validationFallback));
  }
}

/** Serializes only a complete ready/empty project after nested geometry and round-trip validation. */
export function serializeProjectSheetCutPlanJson(value: unknown): ProjectSheetCutPlanJsonReport {
  try {
    const report = copyPlainDataRecord(value, "Proje kesim planı raporu", PROJECT_SHEET_CUT_PLAN_REPORT_KEYS);
    if (report.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen proje kesim planı rapor şema sürümü.");
    }
    const rawDiagnostics = denseDataArray(report.diagnostics, "Proje kesim planı raporu tanıları", PROJECT_SHEET_CUT_PLAN_MAX_DIAGNOSTICS);
    if (report.status === "blocked") {
      if (report.result !== null) {
        throw createSafeValidationError("Blocked proje kesim planı raporu null sonuç ve tanı listesi taşımalıdır.");
      }
      const diagnostics = rawDiagnostics.filter(
        (item): item is string => typeof item === "string" && item.trim() !== ""
      );
      if (diagnostics.length !== rawDiagnostics.length || diagnostics.length === 0) {
        throw createSafeValidationError("Blocked proje kesim planı raporu boş olmayan metin tanıları taşımalıdır.");
      }
      return { schemaVersion: 1, status: "blocked", json: null, diagnostics };
    }
    if (report.status !== "ready" && report.status !== "empty") {
      throw createSafeValidationError("Proje kesim planı raporu ready, empty veya blocked durumunda olmalıdır.");
    }
    if (rawDiagnostics.length !== 0) {
      throw createSafeValidationError("Ready/empty proje kesim planı raporu tanı içermemelidir.");
    }

    const validated = validateProjectSheetCutPlanFileResult(report.result);
    if (validated.status === "blocked" || validated.result === null) {
      throw createSafeValidationError(validated.diagnostics.join(" "));
    }
    if (validated.status !== report.status) {
      throw createSafeValidationError("Proje kesim planı rapor durumu içerikle eşleşmiyor.");
    }

    const hasStockSheetSource = validated.result.groups.some((group) => group.stockSheetSource !== undefined);
    if (hasStockSheetSource && validated.result.projectPartSnapshot === undefined) {
      throw createSafeValidationError("Levha kaynağı provenance metadata'sı tam proje Part snapshot'ı gerektirir.");
    }
    const formatVersion = hasStockSheetSource
      ? 3
      : validated.result.projectPartSnapshot === undefined ? 1 : 2;
    const json = JSON.stringify({
      format: "MobilyaCADProjectSheetCutPlan",
      formatVersion,
      result: validated.result
    });
    const roundTrip = parseProjectSheetCutPlanJson(json);
    if (
      roundTrip.status === "blocked" ||
      roundTrip.result === null ||
      JSON.stringify(roundTrip.result) !== JSON.stringify(validated.result)
    ) {
      throw createSafeValidationError("Proje kesim planı JSON round-trip doğrulaması başarısız.");
    }

    return { schemaVersion: 1, status: validated.status, json, diagnostics: [] };
  } catch (error) {
    return {
      schemaVersion: 1,
      status: "blocked",
      json: null,
      diagnostics: [safeThrownMessage(error, serializationFallback)]
    };
  }
}
