import type { ProjectMaterialConsumptionSummary } from "./projectMaterialSummary.ts";
import { preflightJsonDuplicateObjectKeys } from "./jsonDuplicateKeyPreflight.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import { hasUtf8ByteLengthAtMost } from "./jsonUtf8ByteLimit.ts";

export const PROJECT_MATERIAL_CONSUMPTION_SUMMARY_FILE_TYPE = "mobilyacad-material-consumption-summary" as const;
export const PROJECT_MATERIAL_CONSUMPTION_SUMMARY_FILE_UNITS = Object.freeze({
  thicknessMm: "mm",
  panelAreaM2: "m2",
  volumeM3: "m3",
  edgeBandingLengthMm: "mm"
} as const);

export interface ProjectMaterialConsumptionSummaryFile {
  fileType: typeof PROJECT_MATERIAL_CONSUMPTION_SUMMARY_FILE_TYPE;
  schemaVersion: 1;
  units: typeof PROJECT_MATERIAL_CONSUMPTION_SUMMARY_FILE_UNITS;
  materials: ProjectMaterialConsumptionSummary[];
}

export interface ProjectMaterialConsumptionSummaryFileSerializationResult {
  status: "ready" | "blocked";
  json: string | null;
  diagnostics: readonly string[];
}

export interface ProjectMaterialConsumptionSummaryFileParseResult {
  status: "ready" | "blocked";
  file: ProjectMaterialConsumptionSummaryFile | null;
  materials: readonly ProjectMaterialConsumptionSummary[] | null;
  diagnostics: readonly string[];
}

const envelopeKeys = new Set(["fileType", "schemaVersion", "units", "materials"]);
const unitKeys = new Set(["thicknessMm", "panelAreaM2", "volumeM3", "edgeBandingLengthMm"]);
const summaryKeys = new Set([
  "material", "materialId", "thicknessMm", "partLineCount", "totalQuantity",
  "partIds", "panelAreaM2", "volumeM3", "edgeBanding"
]);
const edgeBandingKeys = new Set(["widthEdgesLengthMm", "lengthEdgesLengthMm", "totalLengthMm", "edgeCount"]);
const materialIdPattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const maxJsonLength = 5_000_000;
const MATERIAL_CONSUMPTION_JSON_SCAN_MAX_DEPTH = 64;
const maxMaterialGroups = 1_000;
const maxPartIds = 10_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeRecord(value: unknown, label: string): Record<string, unknown> {
  try {
    if (!isRecord(value)) throw createSafeValidationError(label + " nesne olmalıdır.");
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " yalnızca düz nesne olmalıdır.");
    }
    const target = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string") {
        throw createSafeValidationError(label + " sembol anahtarı içeremez.");
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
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

function denseDataArray(value: unknown, label: string, maximum: number): unknown[] {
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
    if (length > maximum) {
      throw createSafeValidationError(label + " liste olmalı ve " + maximum + " satırı aşmamalıdır.");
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

function requireExactKeys(value: Record<string, unknown>, allowed: Set<string>, label: string): void {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) throw createSafeValidationError(label + " desteklenmeyen alan içeriyor: " + key + ".");
  }
}

function requireText(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== "string" || value.trim() === "" || value.trim() !== value || value.length > maxLength) {
    throw createSafeValidationError(label + " boş olmayan, kenar boşluğu içermeyen ve en fazla " + maxLength + " karakterlik metin olmalıdır.");
  }
  return value;
}

function requireFinite(value: unknown, label: string, minimum: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < minimum) {
    throw createSafeValidationError(label + " sonlu ve en az " + minimum + " olmalıdır.");
  }
  return value;
}

function requireSafeInteger(value: unknown, label: string, minimum: number): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum) {
    throw createSafeValidationError(label + " en az " + minimum + " olan güvenli bir tam sayı olmalıdır.");
  }
  return value;
}

function compareText(first: string, second: string): number {
  return first < second ? -1 : first > second ? 1 : 0;
}

function compareMaterialGroups(
  first: ProjectMaterialConsumptionSummary,
  second: ProjectMaterialConsumptionSummary
): number {
  return first.material.localeCompare(second.material, "tr") ||
    (first.materialId ?? "").localeCompare(second.materialId ?? "") ||
    first.thicknessMm - second.thicknessMm;
}

function roundToTenth(value: number): number {
  return Math.round((value + Number.EPSILON * 10) * 10) / 10;
}

function validateMaterialSummary(
  value: unknown,
  index: number,
  seenPartIds: Set<string>
): ProjectMaterialConsumptionSummary {
  const label = "Malzeme özetinin " + (index + 1) + ". grubu";
  const record = safeRecord(value, label);
  requireExactKeys(record, summaryKeys, label);

  const material = requireText(record.material, label + " malzeme adı", 256);
  const materialId = record.materialId;
  if (materialId !== undefined && (typeof materialId !== "string" || !materialId.trim() || materialId.trim() !== materialId || !materialIdPattern.test(materialId))) {
    throw createSafeValidationError(label + " malzeme katalog kimliği geçersiz.");
  }
  const thicknessMm = requireFinite(record.thicknessMm, label + " kalınlığı (mm)", 0);
  if (thicknessMm === 0) throw createSafeValidationError(label + " kalınlığı sıfırdan büyük olmalıdır.");

  const densePartIds = denseDataArray(record.partIds, label + " Part kimlikleri", maxPartIds);
  if (densePartIds.length === 0) {
    throw createSafeValidationError(label + " Part kimlikleri boş olmayan ve sınır içinde bir liste olmalıdır.");
  }
  const partIds: string[] = [];
  const localPartIds = new Set<string>();
  for (const [partIndex, rawId] of densePartIds.entries()) {
    const partId = requireText(rawId, label + " Part kimliği " + (partIndex + 1), 128);
    if (localPartIds.has(partId)) throw createSafeValidationError(label + " yinelenen Part kimliği içeriyor: " + partId + ".");
    if (seenPartIds.has(partId)) throw createSafeValidationError("Birden fazla malzeme grubunda aynı Part kimliği bulunuyor: " + partId + ".");
    if (partIds.length > 0 && compareText(partIds[partIds.length - 1], partId) > 0) {
      throw createSafeValidationError(label + " Part kimlikleri sıralı olmalıdır.");
    }
    localPartIds.add(partId);
    seenPartIds.add(partId);
    if (seenPartIds.size > maxPartIds) throw createSafeValidationError("Malzeme özetindeki toplam Part kimliği " + maxPartIds + " sınırını aşıyor.");
    partIds.push(partId);
  }

  const partLineCount = requireSafeInteger(record.partLineCount, label + " Part satır sayısı", 1);
  if (partLineCount !== partIds.length) throw createSafeValidationError(label + " Part satır sayısı kimlik listesiyle uyuşmalıdır.");
  const totalQuantity = requireSafeInteger(record.totalQuantity, label + " toplam adet", partLineCount);
  const panelAreaM2 = requireFinite(record.panelAreaM2, label + " net alan (m2)", 0);
  if (panelAreaM2 === 0) throw createSafeValidationError(label + " net alanı sıfırdan büyük olmalıdır.");
  const volumeM3 = requireFinite(record.volumeM3, label + " net hacim (m3)", 0);

  const expectedVolumeM3 = panelAreaM2 * thicknessMm / 1000;
  const volumeToleranceM3 = (thicknessMm / 1000) * 0.0000005 + 0.0000000005 + 1e-12;
  if (!Number.isFinite(expectedVolumeM3) || Math.abs(volumeM3 - expectedVolumeM3) > volumeToleranceM3) {
    throw createSafeValidationError(label + " net hacmi alan ve kalınlıkla uyuşmuyor.");
  }

  const edgeBanding = safeRecord(record.edgeBanding, label + " kenar bantlama özeti");
  requireExactKeys(edgeBanding, edgeBandingKeys, label + " kenar bantlama özeti");
  const widthEdgesLengthMm = requireFinite(edgeBanding.widthEdgesLengthMm, label + " genişlik yönü bant uzunluğu (mm)", 0);
  const lengthEdgesLengthMm = requireFinite(edgeBanding.lengthEdgesLengthMm, label + " uzunluk yönü bant uzunluğu (mm)", 0);
  const totalLengthMm = requireFinite(edgeBanding.totalLengthMm, label + " toplam bant uzunluğu (mm)", 0);
  const edgeCount = requireSafeInteger(edgeBanding.edgeCount, label + " bantlı kenar adedi", 0);
  const expectedBandLengthMm = roundToTenth(widthEdgesLengthMm + lengthEdgesLengthMm);
  if (!Number.isFinite(expectedBandLengthMm) || Math.abs(totalLengthMm - expectedBandLengthMm) > 0.1 + 1e-9) {
    throw createSafeValidationError(label + " toplam bant uzunluğu yönsel alt toplamlarla uyuşmuyor.");
  }
  if ((edgeCount === 0) !== (totalLengthMm === 0)) {
    throw createSafeValidationError(label + " bantlı kenar adedi ve toplam uzunluğu uyuşmuyor.");
  }

  return {
    material,
    ...(materialId === undefined ? {} : { materialId }),
    thicknessMm,
    partLineCount,
    totalQuantity,
    partIds,
    panelAreaM2,
    volumeM3,
    edgeBanding: { widthEdgesLengthMm, lengthEdgesLengthMm, totalLengthMm, edgeCount }
  };
}

function validateMaterialSummaries(value: unknown): ProjectMaterialConsumptionSummary[] {
  const seenPartIds = new Set<string>();
  const groupIdentities = new Set<string>();
  const summaries = denseDataArray(value, "Malzeme özeti", maxMaterialGroups)
    .map((entry, index) => validateMaterialSummary(entry, index, seenPartIds));
  if (seenPartIds.size > maxPartIds) throw createSafeValidationError("Malzeme özetindeki toplam Part kimliği " + maxPartIds + " sınırını aşıyor.");
  for (let index = 0; index < summaries.length; index += 1) {
    const current = summaries[index];
    const identity = JSON.stringify([current.materialId ?? null, current.material, current.thicknessMm]);
    if (groupIdentities.has(identity)) throw createSafeValidationError("Yinelenen malzeme/kalınlık grubu bulunuyor.");
    groupIdentities.add(identity);
    if (index > 0 && compareMaterialGroups(summaries[index - 1], current) > 0) {
      throw createSafeValidationError("Malzeme özet grupları sabit sıralı olmalıdır.");
    }
  }
  return summaries;
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
  }
  return value;
}

function blockedSerialization(message: string): ProjectMaterialConsumptionSummaryFileSerializationResult {
  return Object.freeze({ status: "blocked" as const, json: null, diagnostics: Object.freeze([message]) });
}

function blockedParse(message: string): ProjectMaterialConsumptionSummaryFileParseResult {
  return Object.freeze({ status: "blocked" as const, file: null, materials: null, diagnostics: Object.freeze([message]) });
}

function stripFurnitureIds(value: unknown): unknown {
  let isList = false;
  try {
    isList = Array.isArray(value);
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Malzeme özeti güvenli biçimde incelenemedi.");
  }
  if (!isList) return value;
  // Oversized or non-dense lists are rejected by denseDataArray before any element is read.
  return denseDataArray(value, "Malzeme özeti", maxMaterialGroups).map((entry) => {
    let entryIsRecord = false;
    try {
      entryIsRecord = isRecord(entry);
    } catch (error) {
      const message = safeThrownMessage(error, "");
      if (message !== "") throw createSafeValidationError(message);
      throw createSafeValidationError("Malzeme özeti güvenli biçimde incelenemedi.");
    }
    if (!entryIsRecord) return entry;
    const summary = safeRecord(entry, "Malzeme özeti");
    delete summary.furnitureIds;
    return summary;
  });
}

/** Serializes an exact material-consumption summary; no waste, yield or prices are inferred. */
export function serializeProjectMaterialConsumptionSummaryFile(
  value: unknown
): ProjectMaterialConsumptionSummaryFileSerializationResult {
  try {
    const materials = validateMaterialSummaries(stripFurnitureIds(value));
    const file: ProjectMaterialConsumptionSummaryFile = {
      fileType: PROJECT_MATERIAL_CONSUMPTION_SUMMARY_FILE_TYPE,
      schemaVersion: 1,
      units: PROJECT_MATERIAL_CONSUMPTION_SUMMARY_FILE_UNITS,
      materials
    };
    const json = JSON.stringify(file);
    if (json.length > maxJsonLength || !hasUtf8ByteLengthAtMost(json, maxJsonLength)) throw createSafeValidationError("Malzeme tüketim JSON dosyası 5 MB sınırını aşıyor.");
    return Object.freeze({ status: "ready" as const, json, diagnostics: Object.freeze([]) });
  } catch (error) {
    return blockedSerialization(safeThrownMessage(error, "Malzeme tüketimi doğrulanamadı."));
  }
}

/** Parses the strict material-consumption JSON v1 envelope and checks summary arithmetic and provenance. */
export function parseProjectMaterialConsumptionSummaryFile(
  jsonValue: unknown
): ProjectMaterialConsumptionSummaryFileParseResult {
  if (typeof jsonValue !== "string") return blockedParse("Malzeme tüketim dosyası JSON metni olmalıdır.");
  if (jsonValue.length > maxJsonLength || !hasUtf8ByteLengthAtMost(jsonValue, maxJsonLength)) return blockedParse("Malzeme tüketim JSON dosyası 5 MB sınırını aşıyor.");
  // A bounded preflight catches duplicate decoded keys; inconclusive scans still use JSON.parse and the existing schema checks.
  if (preflightJsonDuplicateObjectKeys(jsonValue, MATERIAL_CONSUMPTION_JSON_SCAN_MAX_DEPTH) === "duplicate") {
    return blockedParse("Malzeme tüketim dosyası yinelenen JSON nesne anahtarı içeriyor.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonValue) as unknown;
  } catch {
    return blockedParse("Malzeme tüketim dosyası geçerli JSON içermiyor.");
  }
  if (!isRecord(parsed)) return blockedParse("Malzeme tüketim dosya zarfı geçerli bir nesne olmalıdır.");
  try {
    const envelope = safeRecord(parsed, "Malzeme tüketim dosyası");
    requireExactKeys(envelope, envelopeKeys, "Malzeme tüketim dosyası");
    if (envelope.fileType !== PROJECT_MATERIAL_CONSUMPTION_SUMMARY_FILE_TYPE) {
      throw createSafeValidationError("Dosya türü MobilyaCAD malzeme tüketim özeti değildir.");
    }
    if (envelope.schemaVersion !== 1) throw createSafeValidationError("Desteklenmeyen malzeme tüketim JSON sürümü.");
    const units = safeRecord(envelope.units, "Malzeme tüketim JSON birim zarfı");
    requireExactKeys(units, unitKeys, "Malzeme tüketim JSON birimleri");
    if (
      units.thicknessMm !== "mm" ||
      units.panelAreaM2 !== "m2" ||
      units.volumeM3 !== "m3" ||
      units.edgeBandingLengthMm !== "mm"
    ) {
      throw createSafeValidationError("Malzeme tüketim JSON birimleri desteklenen v1 sözleşmesiyle uyuşmuyor.");
    }
    const materials = validateMaterialSummaries(envelope.materials);
    const file = deepFreeze({
      fileType: PROJECT_MATERIAL_CONSUMPTION_SUMMARY_FILE_TYPE,
      schemaVersion: 1 as const,
      units: PROJECT_MATERIAL_CONSUMPTION_SUMMARY_FILE_UNITS,
      materials
    });
    return Object.freeze({ status: "ready" as const, file, materials, diagnostics: Object.freeze([]) });
  } catch (error) {
    return blockedParse(safeThrownMessage(error, "Malzeme tüketim dosyası doğrulanamadı."));
  }
}
