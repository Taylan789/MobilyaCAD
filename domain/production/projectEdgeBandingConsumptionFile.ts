import type { ProjectEdgeBandingConsumptionSummary } from "./projectMaterialSummary.ts";
import { preflightJsonDuplicateObjectKeys } from "./jsonDuplicateKeyPreflight.ts";
import { hasUtf8ByteLengthAtMost } from "./jsonUtf8ByteLimit.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

export const PROJECT_EDGE_BANDING_CONSUMPTION_FILE_TYPE = "mobilyacad-edge-banding-consumption-summary" as const;
export const PROJECT_EDGE_BANDING_CONSUMPTION_FILE_MAX_BYTES = 5_000_000;
export const PROJECT_EDGE_BANDING_CONSUMPTION_FILE_UNITS = Object.freeze({ totalLengthMm: "mm", totalQuantity: "group.unit" } as const);

export interface ProjectEdgeBandingConsumptionFile {
  fileType: typeof PROJECT_EDGE_BANDING_CONSUMPTION_FILE_TYPE;
  schemaVersion: 1;
  units: typeof PROJECT_EDGE_BANDING_CONSUMPTION_FILE_UNITS;
  groups: ProjectEdgeBandingConsumptionSummary[];
}
export interface ProjectEdgeBandingConsumptionFileSerializationResult { status: "ready" | "blocked"; json: string | null; diagnostics: readonly string[] }
export interface ProjectEdgeBandingConsumptionFileParseResult {
  status: "ready" | "blocked"; file: ProjectEdgeBandingConsumptionFile | null;
  groups: readonly ProjectEdgeBandingConsumptionSummary[] | null; diagnostics: readonly string[];
}

const envelopeKeys = new Set(["fileType", "schemaVersion", "units", "groups"]);
const unitKeys = new Set(["totalLengthMm", "totalQuantity"]);
const groupKeys = new Set(["edgeBandingId", "unit", "edge", "partLineCount", "totalQuantity", "totalLengthMm", "edgeCount", "partIds", "furnitureIds"]);
const edges = ["top", "bottom", "left", "right"] as const;
const bandIdPattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const maxJsonLength = 5_000_000, maxGroups = 1_000, maxIds = 10_000;
const EDGE_BANDING_CONSUMPTION_JSON_SCAN_MAX_DEPTH = 64;
type Edge = typeof edges[number];

function isRecord(value: unknown): value is Record<string, unknown> { return typeof value === "object" && value !== null && !Array.isArray(value); }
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
function exactKeys(value: Record<string, unknown>, allowed: Set<string>, label: string): void {
  for (const key of Object.keys(value)) if (!allowed.has(key)) throw createSafeValidationError(label + " desteklenmeyen alan içeriyor: " + key + ".");
}
function textValue(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "" || value.trim() !== value || value.length > 128) throw createSafeValidationError(label + " geçersiz.");
  return value;
}
function finite(value: unknown, label: string, minimum: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < minimum) throw createSafeValidationError(label + " geçersiz.");
  return value;
}
function integer(value: unknown, label: string, minimum: number): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum) throw createSafeValidationError(label + " geçersiz.");
  return value;
}
function compareText(a: string, b: string): number { return a < b ? -1 : a > b ? 1 : 0; }
function roundTenth(n: number): number { return Math.round((n + Number.EPSILON * 10) * 10) / 10; }
function roundFour(n: number): number { return Math.round((n + Number.EPSILON * 10) * 10_000) / 10_000; }
function compareGroups(a: ProjectEdgeBandingConsumptionSummary, b: ProjectEdgeBandingConsumptionSummary): number {
  return (a.edgeBandingId ?? "").localeCompare(b.edgeBandingId ?? "") || a.unit.localeCompare(b.unit) ||
    (a.edge === undefined ? -1 : edges.indexOf(a.edge)) - (b.edge === undefined ? -1 : edges.indexOf(b.edge));
}

function validateGroup(value: unknown, index: number, partSet: Set<string>, furnitureSet: Set<string>): ProjectEdgeBandingConsumptionSummary {
  const label = "Kenar bandı grubu " + (index + 1);
  const record = safeRecord(value, label);
  exactKeys(record, groupKeys, label);
  const id = record.edgeBandingId;
  if (id !== null && (typeof id !== "string" || id.trim() !== id || !bandIdPattern.test(id))) throw createSafeValidationError(label + " katalog kimliği geçersiz.");
  if (record.unit !== "mm" && record.unit !== "m") throw createSafeValidationError(label + " birimi yalnızca mm veya m olabilir.");
  const edge = record.edge;
  if (edge !== undefined && (typeof edge !== "string" || !edges.includes(edge as Edge))) throw createSafeValidationError(label + " yönü geçersiz.");

  const densePartIds = denseDataArray(record.partIds, label + " Part kimlikleri", maxIds);
  if (densePartIds.length < 1) throw createSafeValidationError(label + " Part listesi geçersiz.");
  const partIds: string[] = [], localParts = new Set<string>();
  for (const raw of densePartIds) {
    const partId = textValue(raw, label + " Part kimliği");
    if (localParts.has(partId)) throw createSafeValidationError(label + " yinelenen Part kimliği içeriyor.");
    if (partIds.length && compareText(partIds[partIds.length - 1], partId) > 0) throw createSafeValidationError(label + " Part kimlikleri sıralı olmalıdır.");
    localParts.add(partId); partIds.push(partId); partSet.add(partId);
    if (partSet.size > maxIds) throw createSafeValidationError("Toplam Part kimliği 10.000 sınırını aşıyor.");
  }
  const denseFurnitureIds = denseDataArray(record.furnitureIds, label + " mobilya kimlikleri", maxIds);
  if (denseFurnitureIds.length < 1) throw createSafeValidationError(label + " mobilya listesi geçersiz.");
  const furnitureIds: string[] = [], localFurniture = new Set<string>();
  for (const raw of denseFurnitureIds) {
    const furnitureId = textValue(raw, label + " mobilya kimliği");
    if (localFurniture.has(furnitureId)) throw createSafeValidationError(label + " yinelenen mobilya kimliği içeriyor.");
    if (furnitureIds.length && compareText(furnitureIds[furnitureIds.length - 1], furnitureId) > 0) throw createSafeValidationError(label + " mobilya kimlikleri sıralı olmalıdır.");
    localFurniture.add(furnitureId); furnitureIds.push(furnitureId); furnitureSet.add(furnitureId);
    if (furnitureSet.size > maxIds) throw createSafeValidationError("Toplam mobilya kimliği 10.000 sınırını aşıyor.");
  }
  const partLineCount = integer(record.partLineCount, label + " Part satır sayısı", 1);
  if (partLineCount !== partIds.length) throw createSafeValidationError(label + " Part satır sayısı kimlik listesiyle uyuşmuyor.");
  const edgeCount = integer(record.edgeCount, label + " kenar adedi", partLineCount);
  const totalLengthMm = finite(record.totalLengthMm, label + " mm uzunluğu", 0.1);
  if (roundTenth(totalLengthMm) !== totalLengthMm) throw createSafeValidationError(label + " mm uzunluğu 0,1 hassasiyetinde olmalıdır.");
  const totalQuantity = finite(record.totalQuantity, label + " miktarı", 0);
  const expected = record.unit === "mm" ? roundTenth(totalLengthMm) : roundFour(totalLengthMm / 1000);
  if (expected <= 0 || Math.abs(totalQuantity - expected) > 1e-9) throw createSafeValidationError(label + " miktarı mm/m hesabıyla uyuşmuyor.");
  return { edgeBandingId: id as string | null, unit: record.unit, ...(edge === undefined ? {} : { edge: edge as Edge }), partLineCount, totalQuantity, totalLengthMm, edgeCount, partIds, furnitureIds };
}
function validateGroups(value: unknown): ProjectEdgeBandingConsumptionSummary[] {
  const denseGroups = denseDataArray(value, "Kenar bandı grupları", maxGroups);
  const keys = new Set<string>(), partSet = new Set<string>(), furnitureSet = new Set<string>(), groups: ProjectEdgeBandingConsumptionSummary[] = [];
  for (const [index, raw] of denseGroups.entries()) {
    const group = validateGroup(raw, index, partSet, furnitureSet);
    const key = JSON.stringify([group.edgeBandingId, group.unit, group.edge ?? null]);
    if (keys.has(key)) throw createSafeValidationError("Yinelenen kenar bandı grup kimliği.");
    keys.add(key);
    if (groups.length && compareGroups(groups[groups.length - 1], group) > 0) throw createSafeValidationError("Kenar bandı grupları kanonik sırada olmalıdır.");
    groups.push(group);
  }
  return groups;
}
function failSerialize(message: string): ProjectEdgeBandingConsumptionFileSerializationResult { return { status: "blocked", json: null, diagnostics: [message] }; }
function failParse(message: string): ProjectEdgeBandingConsumptionFileParseResult { return { status: "blocked", file: null, groups: null, diagnostics: [message] }; }

/** Measured directional consumption only; no roll, waste or price is inferred. */
export function serializeProjectEdgeBandingConsumptionFile(groups: readonly ProjectEdgeBandingConsumptionSummary[]): ProjectEdgeBandingConsumptionFileSerializationResult {
  try {
    const file: ProjectEdgeBandingConsumptionFile = { fileType: PROJECT_EDGE_BANDING_CONSUMPTION_FILE_TYPE, schemaVersion: 1, units: PROJECT_EDGE_BANDING_CONSUMPTION_FILE_UNITS, groups: validateGroups(groups) };
    const json = JSON.stringify(file);
    if (json.length > maxJsonLength) return failSerialize("Kenar bandı JSON dosyası 5 MB sınırını aşıyor.");
    if (!hasUtf8ByteLengthAtMost(json, PROJECT_EDGE_BANDING_CONSUMPTION_FILE_MAX_BYTES)) {
      return failSerialize("Kenar bandı JSON dosyası 5 MB UTF-8 sınırını aşıyor.");
    }
    return { status: "ready", json, diagnostics: [] };
  } catch (error) { return failSerialize(safeThrownMessage(error, "Kenar bandı tüketimi doğrulanamadı.")); }
}

/** Strict JSON v1 parser; unsupported or malformed input returns no partial groups. */
export function parseProjectEdgeBandingConsumptionFile(input: unknown): ProjectEdgeBandingConsumptionFileParseResult {
  if (typeof input !== "string") return failParse("JSON girdi metin olmalıdır.");
  if (input.length > maxJsonLength) return failParse("Kenar bandı JSON girdisi 5 MB sınırını aşıyor.");
  if (!hasUtf8ByteLengthAtMost(input, PROJECT_EDGE_BANDING_CONSUMPTION_FILE_MAX_BYTES)) {
    return failParse("Kenar bandı JSON girdisi 5 MB UTF-8 sınırını aşıyor.");
  }
  if (preflightJsonDuplicateObjectKeys(input, EDGE_BANDING_CONSUMPTION_JSON_SCAN_MAX_DEPTH) === "duplicate") {
    return failParse("Kenar bandı dosyası yinelenen JSON nesne anahtarı içeriyor.");
  }
  let value: unknown;
  try { value = JSON.parse(input); } catch { return failParse("Kenar bandı girdisi geçerli JSON değil."); }
  try {
    const envelope = safeRecord(value, "Kenar bandı dosyası");
    exactKeys(envelope, envelopeKeys, "Kenar bandı dosyası");
    if (envelope.fileType !== PROJECT_EDGE_BANDING_CONSUMPTION_FILE_TYPE) throw createSafeValidationError("Dosya türü desteklenmiyor.");
    if (envelope.schemaVersion !== 1) throw createSafeValidationError("JSON şema sürümü desteklenmiyor.");
    const units = safeRecord(envelope.units, "Birimler");
    exactKeys(units, unitKeys, "Birimler");
    if (units.totalLengthMm !== "mm" || units.totalQuantity !== "group.unit") throw createSafeValidationError("Birim sözleşmesi desteklenmiyor.");
    const groups = validateGroups(envelope.groups);
    const file: ProjectEdgeBandingConsumptionFile = { fileType: PROJECT_EDGE_BANDING_CONSUMPTION_FILE_TYPE, schemaVersion: 1, units: PROJECT_EDGE_BANDING_CONSUMPTION_FILE_UNITS, groups };
    return { status: "ready", file, groups: file.groups, diagnostics: [] };
  } catch (error) { return failParse(safeThrownMessage(error, "JSON doğrulanamadı.")); }
}
