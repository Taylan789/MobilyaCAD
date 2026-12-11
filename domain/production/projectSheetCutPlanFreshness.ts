import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import type { CabinetProjectProductionReport } from "./projectProduction.ts";
import { createProjectSheetNestingInput } from "./projectSheetNestingInput.ts";
import {
  parseProjectSheetCutPlanJson,
  type ProjectSheetCutPlanFileResult
} from "./projectSheetCutPlanFile.ts";
import type { SheetGrainDirection } from "./sheetNestingInput.ts";
import { compareProjectPartSnapshots, createProjectPartSnapshot } from "./projectPartSnapshot.ts";

export interface ProjectSheetCutPlanFreshnessRequest {
  schemaVersion: 1;
  /** Strict, versioned JSON produced by serializeProjectSheetCutPlanJson. */
  savedPlanJson: string;
  /** Newly calculated domain production report for the current project state. */
  productionReport: CabinetProjectProductionReport;
  /**
   * Repeat the explicit grain overrides used when the saved plan was created.
   * Required for legacy Parts that do not store grainDirection and for any
   * Part whose saved effective direction differs from its current stored value.
   */
  grainDirectionsByPartId?: Readonly<Record<string, SheetGrainDirection>>;
  /** Required for v2/v3 plans: the current user selection in project Part order. */
  currentSelectedPartIds?: readonly string[];
}

export type ProjectSheetCutPlanFreshnessReport =
  | {
      schemaVersion: 1;
      status: "fresh";
      result: ProjectSheetCutPlanFileResult;
      json: string;
      sourcePartIds: string[];
      diagnostics: [];
    }
  | {
      schemaVersion: 1;
      status: "stale" | "blocked";
      result: null;
      json: null;
      sourcePartIds: string[];
      diagnostics: string[];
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

function closed(value: RecordValue, allowed: readonly string[], label: string): void {
  const unknownKey = Object.keys(value).find((key) => !allowed.includes(key));
  if (unknownKey !== undefined) {
    throw createSafeValidationError(label + " için desteklenmeyen alan: " + unknownKey + ".");
  }
}

function denseDataArray(value: unknown, label: string): unknown[] {
  try {
    if (!Array.isArray(value)) throw createSafeValidationError(label + " bir liste olmalıdır.");
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    if (
      !lengthDescriptor ||
      !("value" in lengthDescriptor) ||
      !Number.isSafeInteger(lengthDescriptor.value) ||
      lengthDescriptor.value < 0
    ) {
      throw createSafeValidationError(label + " geçerli bir own data length alanı taşımalıdır.");
    }
    const length = lengthDescriptor.value as number;
    if (length > 100000) {
      throw createSafeValidationError(label + " liste olmalı ve 100000 satırı aşmamalıdır.");
    }
    const items: unknown[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, "value") || !descriptor.enumerable) {
        throw createSafeValidationError(label + " boş veya erişimci içeren öğe taşıyamaz.");
      }
      items.push(descriptor.value);
    }
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw createSafeValidationError(label + " yalnızca standart dizi olmalıdır.");
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1) {
      throw createSafeValidationError(label + " yoğun ve ek özelliksiz olmalıdır.");
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (
        typeof key !== "string" ||
        !/^(0|[1-9]\d*)$/.test(key) ||
        Number(key) >= length
      ) {
        throw createSafeValidationError(label + " yalnızca sıralı dizi indeksleri içerebilir.");
      }
    }
    return items;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function identifier(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "" || value.trim() !== value) {
    throw createSafeValidationError(label + " boş olmayan ve kenar boşluğu içermeyen bir metin olmalıdır.");
  }
  return value;
}

function isGrainDirection(value: unknown): value is SheetGrainDirection {
  return value === "length" || value === "width" || value === "none";
}

function notFresh(
  status: "stale" | "blocked",
  diagnostics: string[],
  sourcePartIds: string[]
): ProjectSheetCutPlanFreshnessReport {
  const safeDiagnostics = diagnostics.filter((item) => item.trim() !== "");
  return {
    schemaVersion: 1,
    status,
    result: null,
    json: null,
    sourcePartIds,
    diagnostics: safeDiagnostics.length > 0
      ? safeDiagnostics
      : ["Proje kesim planı güncel üretim verisiyle doğrulanamadı."]
  };
}

function changedFields(
  expected: ProjectSheetCutPlanFileResult["groups"][number]["cutPlan"]["sourceParts"][number],
  actual: {
    id: string;
    materialId: string;
    widthMm: number;
    lengthMm: number;
    thicknessMm: number;
    quantity: number;
    grainDirection: SheetGrainDirection;
    geometry: "rectangular";
  }
): string[] {
  const changes: string[] = [];
  if (expected.id !== actual.id) changes.push("kaynak kimliği/sırası");
  if (expected.widthMm !== actual.widthMm) changes.push("genişlik");
  if (expected.lengthMm !== actual.lengthMm) changes.push("uzunluk");
  if (expected.quantity !== actual.quantity) changes.push("adet");
  if (expected.materialId !== actual.materialId) changes.push("malzeme");
  if (expected.thicknessMm !== actual.thicknessMm) changes.push("kalınlık");
  if (expected.grainDirection !== actual.grainDirection) changes.push("damar yönü");
  if (expected.geometry !== actual.geometry) changes.push("geometri");
  return changes;
}

/**
 * Checks a saved machine-independent plan against the current production Part
 * snapshot. Legacy v1 files compare selected source Parts; v2/v3 files also
 * compare the full project snapshot. No placement is regenerated or partial JSON returned.
 */
export function validateProjectSheetCutPlanFreshness(
  value: unknown
): ProjectSheetCutPlanFreshnessReport {
  let sourcePartIds: string[] = [];

  try {
    const request = safeRecord(value, "Proje kesim planı güncellik isteği");
    closed(
      request,
      ["schemaVersion", "savedPlanJson", "productionReport", "grainDirectionsByPartId", "currentSelectedPartIds"],
      "Proje kesim planı güncellik isteği"
    );
    if (request.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen proje kesim planı güncellik şema sürümü.");
    }

    const parsedPlan = parseProjectSheetCutPlanJson(request.savedPlanJson);
    if (parsedPlan.status === "blocked" || parsedPlan.result === null) {
      return notFresh("blocked", parsedPlan.diagnostics, []);
    }
    sourcePartIds = [...parsedPlan.result.sourcePartIds];

    const selectedIds = new Set(sourcePartIds);
    const grainOverrides: RecordValue = request.grainDirectionsByPartId === undefined
      ? {}
      : safeRecord(request.grainDirectionsByPartId, "Parça damar yönü eşlemesi");
    if (Object.keys(grainOverrides).length > 100000) {
      throw createSafeValidationError("Parça damar yönü eşlemesi 100000 girdiyi aşmamalıdır.");
    }
    for (const [partId, direction] of Object.entries(grainOverrides)) {
      if (!selectedIds.has(partId)) {
        throw createSafeValidationError("Damar yönü eşlemesi kayıtlı kesim planında bulunmayan Part ID içeriyor: " + partId + ".");
      }
      if (!isGrainDirection(direction)) {
        throw createSafeValidationError(partId + " için damar yönü length, width veya none olmalıdır.");
      }
    }

    const productionReport = safeRecord(request.productionReport, "Güncel proje üretim raporu");
    if (productionReport.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen güncel proje üretim raporu şema sürümü.");
    }
    if (productionReport.status === "blocked") {
      if (productionReport.canExport !== false || productionReport.result !== null) {
        return notFresh(
          "blocked",
          ["Blocked proje üretim raporu canExport=false ve result=null taşımalıdır."],
          sourcePartIds
        );
      }
      const detail = typeof productionReport.firstError === "string" &&
        productionReport.firstError.trim() !== ""
        ? productionReport.firstError
        : "Güncel proje üretim raporu blocked durumunda.";
      return notFresh("blocked", [detail], sourcePartIds);
    }
    if (productionReport.status !== "ready" && productionReport.status !== "empty") {
      throw createSafeValidationError("Güncel proje üretim raporu ready, empty veya blocked durumunda olmalıdır.");
    }

    const productionResult = safeRecord(productionReport.result, "Güncel proje üretim sonucu");
    if (productionResult.schemaVersion !== 1) {
      throw createSafeValidationError("Güncel proje üretim sonucu geçerli bir v1 Part listesi taşımalıdır.");
    }
    let partsIsList = false;
    try {
      partsIsList = Array.isArray(productionResult.parts);
    } catch {
      throw createSafeValidationError("Güncel proje üretim Part listesi güvenli biçimde incelenemedi.");
    }
    if (!partsIsList) {
      throw createSafeValidationError("Güncel proje üretim sonucu geçerli bir v1 Part listesi taşımalıdır.");
    }
    const currentParts = denseDataArray(productionResult.parts, "Güncel proje üretim Part listesi").map(
      (rawPart, index) => safeRecord(rawPart, "Güncel üretim Part kaydının " + (index + 1) + ". öğesi")
    );

    if (parsedPlan.result.projectPartSnapshot !== undefined) {
      let selectedIsList = false;
      try {
        selectedIsList = Array.isArray(request.currentSelectedPartIds);
      } catch {
        throw createSafeValidationError("Güncel seçili Part ID listesi güvenli biçimde incelenemedi.");
      }
      if (!selectedIsList) {
        return notFresh(
          "blocked",
          ["Proje kesim planı JSON v2 freshness doğrulaması için güncel currentSelectedPartIds listesi gereklidir."],
          sourcePartIds
        );
      }
      const rawCurrentSelectedPartIds = denseDataArray(
        request.currentSelectedPartIds,
        "Güncel seçili Part ID listesi"
      );
      const currentSelectedPartIds = rawCurrentSelectedPartIds.map((rawId, index) =>
        identifier(rawId, "Güncel seçili Part ID " + (index + 1))
      );
      if (new Set(currentSelectedPartIds).size !== currentSelectedPartIds.length) {
        throw createSafeValidationError("Güncel seçili Part ID listesinde yinelenen kimlik var.");
      }
      if (
        currentSelectedPartIds.length !== sourcePartIds.length ||
        currentSelectedPartIds.some((id, index) => id !== sourcePartIds[index])
      ) {
        return notFresh(
          "stale",
          ["Güncel kullanıcı Part seçim kapsamı kaydedilmiş kesim planıyla eşleşmiyor."],
          sourcePartIds
        );
      }
      const currentProjectSnapshot = createProjectPartSnapshot(currentParts);
      const comparison = compareProjectPartSnapshots(parsedPlan.result.projectPartSnapshot, currentProjectSnapshot);
      if (comparison.changed) return notFresh("stale", comparison.diagnostics, sourcePartIds);
    }

    if (productionReport.status === "empty") {
      if (currentParts.length !== 0) {
        throw createSafeValidationError("Empty proje üretim raporu boş olmayan Part listesi taşıyamaz.");
      }
      if (parsedPlan.status === "empty") {
        return {
          schemaVersion: 1,
          status: "fresh",
          result: parsedPlan.result,
          json: request.savedPlanJson as string,
          sourcePartIds,
          diagnostics: []
        };
      }
      return notFresh(
        "stale",
        ["Kaydedilmiş kesim planının kaynak Part'ları artık güncel üretim snapshot'ında bulunmuyor."],
        sourcePartIds
      );
    }

    if (currentParts.length === 0) {
      throw createSafeValidationError("Ready proje üretim raporu boş Part listesi taşıyamaz.");
    }
    if (parsedPlan.status === "empty") {
      return notFresh(
        "stale",
        ["Kaydedilmiş boş kesim planından sonra projeye üretim Part'ları eklenmiş."],
        sourcePartIds
      );
    }

    const currentPartsById = new Map<string, RecordValue>();
    const currentPartOrder: string[] = [];
    for (let index = 0; index < currentParts.length; index += 1) {
      const part = currentParts[index];
      const id = identifier(part.id, "Güncel üretim Part kimliği");
      if (currentPartsById.has(id)) {
        throw createSafeValidationError("Güncel üretim snapshot'ında yinelenen Part ID var: " + id + ".");
      }
      currentPartsById.set(id, part);
      currentPartOrder.push(id);
    }

    const missingPartIds = sourcePartIds.filter((id) => !currentPartsById.has(id));
    if (missingPartIds.length > 0) {
      return notFresh(
        "stale",
        ["Güncel üretim snapshot'ında bulunmayan kayıtlı Part ID'leri: " + missingPartIds.join(", ") + "."],
        sourcePartIds
      );
    }

    for (const id of sourcePartIds) {
      const part = currentPartsById.get(id);
      if (!part) continue;
      const overrideExists = Object.prototype.hasOwnProperty.call(grainOverrides, id);
      if (part.grainDirection === undefined && !overrideExists) {
        return notFresh(
          "blocked",
          [id + " için güncel Part snapshot'ında damar yönü yok; kaydedilmiş planı karşılaştırmak için aynı açık grain override girdisi gereklidir."],
          sourcePartIds
        );
      }
      if (!overrideExists && part.grainDirection !== undefined && !isGrainDirection(part.grainDirection)) {
        return notFresh(
          "blocked",
          [id + " için güncel Part snapshot'ındaki damar yönü geçersiz."],
          sourcePartIds
        );
      }
    }

    const staleDiagnostics: string[] = [];
    const copiedProductionReport = {
      ...productionReport,
      result: { ...productionResult, parts: currentParts }
    };
    for (const group of parsedPlan.result.groups) {
      const groupOverrides: Record<string, SheetGrainDirection> = Object.create(null) as Record<string, SheetGrainDirection>;
      for (const id of group.sourcePartIds) {
        if (Object.prototype.hasOwnProperty.call(grainOverrides, id)) {
          groupOverrides[id] = grainOverrides[id] as SheetGrainDirection;
        }
      }

      const currentBatch = createProjectSheetNestingInput({
        schemaVersion: 1,
        productionReport: copiedProductionReport as unknown as CabinetProjectProductionReport,
        sheet: group.cutPlan.stockSheet,
        kerfMm: group.cutPlan.kerfMm,
        partIds: group.sourcePartIds,
        ...(Object.keys(groupOverrides).length === 0
          ? {}
          : { grainDirectionsByPartId: groupOverrides })
      });

      if (currentBatch.status !== "ready" || currentBatch.result === null) {
        staleDiagnostics.push(
          group.groupId + " grubu güncel üretim snapshot'ından yeniden doğrulanamadı: " +
          currentBatch.diagnostics.join(" ")
        );
        continue;
      }

      const expectedParts = group.cutPlan.sourceParts;
      const actualParts = currentBatch.result.parts;
      if (expectedParts.length !== actualParts.length) {
        staleDiagnostics.push(group.groupId + " grubunun kaynak Part adedi değişmiş.");
        continue;
      }

      for (let index = 0; index < expectedParts.length; index += 1) {
        const expected = expectedParts[index];
        const actual = actualParts[index];
        if (!expected || !actual) {
          staleDiagnostics.push(group.groupId + " grubunun kaynak Part listesi eksik.");
          continue;
        }
        const changes = changedFields(expected, actual);
        if (changes.length > 0) {
          staleDiagnostics.push(
            actual.id + " güncel üretim snapshot'ıyla eşleşmiyor: " +
            changes.join(", ") + " değişmiş; kesim planı stale."
          );
        }
      }
    }

    const selectedSet = new Set(sourcePartIds);
    const currentSelectedOrder = currentPartOrder.filter((id) => selectedSet.has(id));
    if (
      currentSelectedOrder.length !== sourcePartIds.length ||
      currentSelectedOrder.some((id, index) => id !== sourcePartIds[index])
    ) {
      staleDiagnostics.push("Seçili kaynak Part sırası güncel üretim snapshot'ında değişmiş.");
    }

    if (staleDiagnostics.length > 0) {
      return notFresh("stale", staleDiagnostics, sourcePartIds);
    }

    return {
      schemaVersion: 1,
      status: "fresh",
      result: parsedPlan.result,
      json: request.savedPlanJson as string,
      sourcePartIds,
      diagnostics: []
    };
  } catch (error) {
    return notFresh(
      "blocked",
      [safeThrownMessage(error, "Kesim planı güncellik doğrulaması güvenli biçimde tamamlanamadı.")],
      sourcePartIds
    );
  }
}
