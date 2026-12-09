import {
  validateProjectSheetCutPlanFreshness,
  type ProjectSheetCutPlanFreshnessRequest
} from "./projectSheetCutPlanFreshness.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import type { ProjectSheetCutPlanFileResult } from "./projectSheetCutPlanFile.ts";
import { normalizeMaterialCatalogLabel } from "./materialIdentity.ts";

export interface ProjectSheetCutPlanExportRequest {
  schemaVersion: 1;
  freshness: ProjectSheetCutPlanFreshnessRequest;
}

/** Structured catalogue conflict provenance preserved for downstream diagnostic consumers. */
export interface ProjectSheetCutPlanExportMaterialIdentityConflict {
  materialId: string;
  sources: Array<{
    furnitureId: string;
    partId: string;
    materialLabel: string;
  }>;
}

/** Structured source diagnostics retained from the current production report. */
export interface ProjectSheetCutPlanExportDiagnostic {
  source: "unsupportedFurniture" | "blockedFurniture" | "projectErrors" | "exportBlockers" | "firstError";
  furnitureId: string | null;
  family: string | null;
  code: string | null;
  message: string;
  materialIdentityConflict?: ProjectSheetCutPlanExportMaterialIdentityConflict;
}

export type ProjectSheetCutPlanExportReport =
  | {
      schemaVersion: 1;
      status: "ready";
      freshnessStatus: "fresh";
      result: ProjectSheetCutPlanFileResult;
      json: string;
      sourcePartIds: string[];
      diagnostics: [];
      productionDiagnostics?: [];
    }
  | {
      schemaVersion: 1;
      status: "blocked";
      freshnessStatus: "stale" | "blocked";
      result: null;
      json: null;
      sourcePartIds: string[];
      diagnostics: string[];
      productionDiagnostics?: ProjectSheetCutPlanExportDiagnostic[];
    };

type RecordValue = Record<string, unknown>;

function record(value: unknown, label: string): RecordValue {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
  }
  return value as RecordValue;
}

/** Copies a plain JSON-like envelope using own data descriptors without invoking accessors. */
function safeRecord(value: unknown, label: string): RecordValue {
  try {
    const source = record(value, label);
    const prototype = Object.getPrototypeOf(source);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " yalnızca düz nesne olmalıdır.");
    }
    const target = Object.create(null) as RecordValue;
    for (const key of Reflect.ownKeys(source)) {
      if (typeof key !== "string") {
        throw createSafeValidationError(label + " sembol anahtarı içeremez.");
      }
      const descriptor = Object.getOwnPropertyDescriptor(source, key);
      if (descriptor === undefined || !("value" in descriptor) || !descriptor.enumerable) {
        throw createSafeValidationError(label + "." + key + " enumerable own data property olmalıdır; getter/setter kabul edilmez.");
      }
      Object.defineProperty(target, key, {
        value: descriptor.value,
        enumerable: true,
        configurable: true,
        writable: true
      });
    }
    return target;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

/** Copies a dense plain array through own data descriptors without invoking accessors. */
function safeArray(value: unknown, label: string, maximum = 100_000): unknown[] {
  try {
    if (!Array.isArray(value)) {
      throw createSafeValidationError(label + " geçerli bir dizi olmalıdır.");
    }
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw createSafeValidationError(label + " yalnızca standart dizi olmalıdır.");
    }

    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    if (
      lengthDescriptor === undefined ||
      !("value" in lengthDescriptor) ||
      !Number.isSafeInteger(lengthDescriptor.value) ||
      lengthDescriptor.value < 0
    ) {
      throw createSafeValidationError(label + " geçerli bir own data length alanı taşımalıdır.");
    }
    const length = lengthDescriptor.value as number;
    if (length > maximum) {
      throw createSafeValidationError(label + " liste olmalı ve " + maximum + " satırı aşmamalıdır.");
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1) {
      throw createSafeValidationError(label + " seyrek veya ek alan içeren dizi olamaz.");
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string") {
        throw createSafeValidationError(label + " sembol anahtarı içeremez.");
      }
      const index = Number(key);
      if (!Number.isInteger(index) || index < 0 || index >= length || String(index) !== key) {
        throw createSafeValidationError(label + " yalnızca sıralı dizi indeksleri içerebilir.");
      }
    }

    const result: unknown[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (descriptor === undefined || !("value" in descriptor) || !descriptor.enumerable) {
        throw createSafeValidationError(label + "[" + index + "] enumerable own data property olmalıdır; getter/setter kabul edilmez.");
      }
      result.push(descriptor.value);
    }
    return result;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function closed(value: RecordValue, allowed: readonly string[], label: string): void {
  const extra = Object.keys(value).find((key) => !allowed.includes(key));
  if (extra !== undefined) {
    throw createSafeValidationError(label + " için desteklenmeyen alan: " + extra + ".");
  }
}

function blocked(
  freshnessStatus: "stale" | "blocked",
  diagnostics: readonly string[],
  sourcePartIds: readonly string[] = [],
  productionDiagnostics: readonly ProjectSheetCutPlanExportDiagnostic[] = []
): ProjectSheetCutPlanExportReport {
  const safeDiagnostics = diagnostics.filter((item) => item.trim() !== "");
  return {
    schemaVersion: 1,
    status: "blocked",
    freshnessStatus,
    result: null,
    json: null,
    sourcePartIds: [...sourcePartIds],
    diagnostics: safeDiagnostics.length > 0
      ? safeDiagnostics
      : ["Proje kesim planı dışa aktarıma hazır değil."],
    productionDiagnostics: [...productionDiagnostics]
  };
}

function nullableDiagnosticText(value: unknown, label: string): string | null {
  if (value === null) return null;
  if (typeof value !== "string" || value.trim() === "") {
    throw createSafeValidationError(label + " boş olmayan metin veya null olmalıdır.");
  }
  return value;
}

function requiredDiagnosticText(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw createSafeValidationError(label + " boş olmayan metin olmalıdır.");
  }
  return value;
}

function compareDiagnosticText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function readMaterialIdentityConflict(
  value: unknown,
  field: "unsupportedFurniture" | "blockedFurniture",
  code: string,
  furnitureId: string | null
): ProjectSheetCutPlanExportMaterialIdentityConflict | undefined {
  if (value === undefined) return undefined;
  const label = field + " material identity conflict provenance";
  if (field !== "blockedFurniture" || code !== "invalid-material" || furnitureId === null) {
    throw createSafeValidationError(label + " yalnızca furniture kimliği olan invalid-material blok tanısında bulunabilir.");
  }
  const conflict = safeRecord(value, label);
  closed(conflict, ["materialId", "sources"], label);
  const materialId = requiredDiagnosticText(conflict.materialId, label + " materialId");
  const sourceEntries = safeArray(conflict.sources, label + " sources");
  if (sourceEntries.length < 2) {
    throw createSafeValidationError(label + " en az iki kaynak Part taşımalıdır.");
  }
  const sources = sourceEntries.map((source, index) => {
    const item = safeRecord(source, label + " sources[" + index + "]");
    closed(item, ["furnitureId", "partId", "materialLabel"], label + " sources[" + index + "]");
    return {
      furnitureId: requiredDiagnosticText(item.furnitureId, label + " furnitureId"),
      partId: requiredDiagnosticText(item.partId, label + " partId"),
      materialLabel: requiredDiagnosticText(item.materialLabel, label + " materialLabel")
    };
  });
  for (let index = 1; index < sources.length; index += 1) {
    const previous = sources[index - 1];
    const current = sources[index];
    const order = compareDiagnosticText(previous.furnitureId, current.furnitureId) ||
      compareDiagnosticText(previous.partId, current.partId);
    if (order >= 0) {
      throw createSafeValidationError(label + " kaynakları sıralı ve benzersiz olmalıdır.");
    }
  }
  const distinctLabels = new Set(sources.map((source) => normalizeMaterialCatalogLabel(source.materialLabel)));
  if (distinctLabels.size < 2) {
    throw createSafeValidationError(label + " en az iki farklı normalize katalog adı içermelidir.");
  }
  if (!sources.some((source) => source.furnitureId === furnitureId)) {
    throw createSafeValidationError(label + " bloklanan furniture kimliği kaynak listesinde bulunmalıdır.");
  }
  return { materialId, sources };
}

/**
 * Retains each domain blocker with its source and furniture context. The
 * human-readable diagnostics remain available for existing consumers.
 */
export function readProductionDiagnostics(
  report: RecordValue
): ProjectSheetCutPlanExportDiagnostic[] {
  const safeReport = safeRecord(report, "Güncel proje üretim raporu");
  const diagnostics: ProjectSheetCutPlanExportDiagnostic[] = [];
  const representedMessages = new Set<string>();
  const conflictCoverage = new Map<string, { canonical: string; sourceFurnitureIds: Set<string>; diagnosticFurnitureIds: Set<string> }>();

  const readEntries = (
    field: "unsupportedFurniture" | "blockedFurniture",
    source: "unsupportedFurniture" | "blockedFurniture"
  ): void => {
    const entries = safeArray(safeReport[field], "Güncel proje üretim raporu " + field);
    for (let index = 0; index < entries.length; index += 1) {
      const entry = safeRecord(entries[index], field + " tanısının " + (index + 1) + ". kaydı");
      if (typeof entry.message !== "string" || entry.message.trim() === "") {
        throw createSafeValidationError(field + " tanısı geçerli bir mesaj taşımalıdır.");
      }
      if (typeof entry.code !== "string" || entry.code.trim() === "") {
        throw createSafeValidationError(field + " tanısı geçerli bir kod taşımalıdır.");
      }
      const furnitureId = nullableDiagnosticText(entry.furnitureId, field + " furnitureId");
      const family = nullableDiagnosticText(entry.family, field + " family");
      const message = entry.message;
      const materialIdentityConflict = readMaterialIdentityConflict(
        entry.materialIdentityConflict,
        field,
        entry.code,
        furnitureId
      );
      diagnostics.push({
        source,
        furnitureId,
        family,
        code: entry.code,
        message,
        ...(materialIdentityConflict === undefined ? {} : { materialIdentityConflict })
      });
      if (materialIdentityConflict !== undefined) {
        if (furnitureId === null) {
          throw createSafeValidationError("material identity conflict provenance furniture kimliği zorunludur.");
        }
        const canonical = JSON.stringify(materialIdentityConflict);
        const sourceFurnitureIds = new Set(materialIdentityConflict.sources.map((item) => item.furnitureId));
        const existing = conflictCoverage.get(materialIdentityConflict.materialId);
        if (existing !== undefined && existing.canonical !== canonical) {
          throw createSafeValidationError("material identity conflict provenance aynı katalog kimliği için tutarlı olmalıdır.");
        }
        const coverage = existing ?? {
          canonical,
          sourceFurnitureIds,
          diagnosticFurnitureIds: new Set<string>()
        };
        coverage.diagnosticFurnitureIds.add(furnitureId);
        conflictCoverage.set(materialIdentityConflict.materialId, coverage);
      }
      representedMessages.add(message);
    }
  };

  const readMessages = (
    field: "projectErrors" | "exportBlockers",
    source: "projectErrors" | "exportBlockers"
  ): void => {
    const entries = safeArray(safeReport[field], "Güncel proje üretim raporu " + field);
    for (const message of entries) {
      if (typeof message !== "string" || message.trim() === "") {
        throw createSafeValidationError(field + " yalnızca boş olmayan metin kayıtları taşımalıdır.");
      }
      diagnostics.push({
        source,
        furnitureId: null,
        family: null,
        code: null,
        message
      });
      representedMessages.add(message);
    }
  };

  readEntries("unsupportedFurniture", "unsupportedFurniture");
  readEntries("blockedFurniture", "blockedFurniture");
  readMessages("projectErrors", "projectErrors");
  readMessages("exportBlockers", "exportBlockers");

  if (safeReport.firstError !== null) {
    if (typeof safeReport.firstError !== "string" || safeReport.firstError.trim() === "") {
      throw createSafeValidationError("Güncel proje üretim raporu firstError alanı metin veya null olmalıdır.");
    }
    if (!representedMessages.has(safeReport.firstError)) {
      diagnostics.push({
        source: "firstError",
        furnitureId: null,
        family: null,
        code: null,
        message: safeReport.firstError
      });
    }
  }

  for (const [materialId, coverage] of conflictCoverage) {
    if (
      coverage.sourceFurnitureIds.size !== coverage.diagnosticFurnitureIds.size ||
      [...coverage.sourceFurnitureIds].some((id) => !coverage.diagnosticFurnitureIds.has(id))
    ) {
      throw createSafeValidationError("material identity conflict provenance tüm kaynak furniture tanılarını kapsamalıdır (" + materialId + ").");
    }
  }

  return diagnostics;
}

function formatProductionDiagnostics(
  diagnostics: readonly ProjectSheetCutPlanExportDiagnostic[]
): string[] {
  const messages: string[] = [];
  for (const diagnostic of diagnostics) {
    const context = [
      diagnostic.furnitureId,
      diagnostic.family,
      diagnostic.code
    ].filter((value) => value !== null).join(" / ");
    const message = context === ""
      ? diagnostic.message
      : context + ": " + diagnostic.message;
    if (!messages.includes(message)) messages.push(message);
  }
  return messages;
}

/**
 * The only ready-export gate for project cut-plan JSON v2/v3.
 * It requires an explicitly exportable current production report, a fresh
 * full-project Part snapshot, the current selected Part IDs, and a v2 or v3 envelope.
 * Legacy v1 files remain readable through the parser but cannot pass this gate.
 */
export function createFreshProjectSheetCutPlanExport(value: unknown): ProjectSheetCutPlanExportReport {
  let sourcePartIds: string[] = [];

  try {
    const request = safeRecord(value, "Proje kesim planı dışa aktarma isteği");
    closed(request, ["schemaVersion", "freshness"], "Proje kesim planı dışa aktarma isteği");
    if (request.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen proje kesim planı dışa aktarma şema sürümü.");
    }
    if (!Object.prototype.hasOwnProperty.call(request, "freshness")) {
      throw createSafeValidationError("Dışa aktarma için güncellik doğrulaması girdisi zorunludur.");
    }

    const freshnessRequest = safeRecord(request.freshness, "Kesim planı güncellik girdisi");
    const productionReport = safeRecord(freshnessRequest.productionReport, "Güncel proje üretim raporu");
    const productionDiagnostics = readProductionDiagnostics(productionReport);
    const productionMessages = formatProductionDiagnostics(productionDiagnostics);
    if (productionReport.status !== "ready" || productionDiagnostics.length > 0) {
      if (productionReport.status === "blocked" && productionReport.result !== null) {
        const partialResultMessage = "Blocked proje üretim raporu kısmi Part sonucu taşıyamaz.";
        return blocked(
          "blocked",
          productionMessages.includes(partialResultMessage)
            ? productionMessages
            : [...productionMessages, partialResultMessage],
          [],
          productionDiagnostics
        );
      }
      const fallback = productionReport.status === "empty"
        ? "Boş proje üretim raporu kesim planı dışa aktarımı sağlayamaz."
        : "Kesim planı dışa aktarımı için güncel proje üretim raporu ready olmalıdır.";
      return blocked(
        "blocked",
        productionMessages.length > 0 ? productionMessages : [fallback],
        [],
        productionDiagnostics
      );
    }
    if (productionReport.canExport !== true) {
      throw createSafeValidationError("Güncel proje üretim raporu canExport=true olmalıdır.");
    }
    if (productionReport.result === null || productionReport.result === undefined) {
      throw createSafeValidationError("Dışa aktarılabilir proje üretim raporu tam bir Part sonucu taşımalıdır.");
    }

    const freshness = validateProjectSheetCutPlanFreshness(freshnessRequest);
    sourcePartIds = [...freshness.sourcePartIds];
    if (freshness.status !== "fresh" || freshness.result === null || freshness.json === null) {
      return blocked(freshness.status, freshness.diagnostics, sourcePartIds);
    }

    const envelope = record(JSON.parse(freshness.json) as unknown, "Doğrulanmış proje kesim planı JSON zarfı");
    if (
      envelope.format !== "MobilyaCADProjectSheetCutPlan" ||
      (envelope.formatVersion !== 2 && envelope.formatVersion !== 3)
    ) {
      throw createSafeValidationError("Dışa aktarım yalnızca tam proje Part snapshot'ı içeren JSON formatVersion 2 veya 3 planlarını kabul eder.");
    }
    if (freshness.result.projectPartSnapshot === undefined) {
      throw createSafeValidationError("Güncel kesim planı tam proje Part snapshot'ı taşımıyor.");
    }

    return {
      schemaVersion: 1,
      status: "ready",
      freshnessStatus: "fresh",
      result: freshness.result,
      json: freshness.json,
      sourcePartIds,
      diagnostics: [],
      productionDiagnostics: []
    };
  } catch (error) {
    return blocked(
      "blocked",
      [safeThrownMessage(error, "Proje kesim planı dışa aktarımı güvenli biçimde tamamlanamadı.")],
      sourcePartIds
    );
  }
}
