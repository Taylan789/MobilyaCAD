import type { ProjectMaterialYieldLine, ProjectMaterialYieldSummary } from "./projectMaterialYield.ts";
import { preflightJsonDuplicateObjectKeys } from "./jsonDuplicateKeyPreflight.ts";
import { hasUtf8ByteLengthAtMost } from "./jsonUtf8ByteLimit.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import { normalizeMaterialCatalogLabel } from "./materialIdentity.ts";

export const PROJECT_MATERIAL_YIELD_FILE_TYPE = "mobilyacad-material-yield-summary" as const;
export const PROJECT_MATERIAL_YIELD_FILE_UNITS = Object.freeze({
  thicknessMm: "mm",
  netAreaM2: "m2",
  grossAreaM2: "m2",
  wasteAreaM2: "m2",
  yieldPercent: "percent"
} as const);

/** JSON v2 records the aggregate source-Part quantity for every material group. */
export const PROJECT_MATERIAL_YIELD_FILE_V2_UNITS = Object.freeze({
  ...PROJECT_MATERIAL_YIELD_FILE_UNITS,
  totalQuantity: "pieces"
} as const);

type ExportableProjectMaterialYieldSummary =
  Omit<ProjectMaterialYieldSummary, "status"> & {
    status: "empty" | "incomplete" | "ready";
  };

type ExportableProjectMaterialYieldSummaryV2 =
  Omit<ExportableProjectMaterialYieldSummary, "lines"> & {
    lines: Array<ProjectMaterialYieldLine & { totalQuantity: number }>;
  };

export interface ProjectMaterialYieldFileV1 {
  fileType: typeof PROJECT_MATERIAL_YIELD_FILE_TYPE;
  schemaVersion: 1;
  units: typeof PROJECT_MATERIAL_YIELD_FILE_UNITS;
  summary: ExportableProjectMaterialYieldSummary;
}

export interface ProjectMaterialYieldFileV2 {
  fileType: typeof PROJECT_MATERIAL_YIELD_FILE_TYPE;
  schemaVersion: 2;
  units: typeof PROJECT_MATERIAL_YIELD_FILE_V2_UNITS;
  summary: ExportableProjectMaterialYieldSummaryV2;
}

export type ProjectMaterialYieldFile = ProjectMaterialYieldFileV1 | ProjectMaterialYieldFileV2;

export interface ProjectMaterialYieldFileSerializationResult {
  status: "empty" | "incomplete" | "ready" | "blocked";
  json: string | null;
  diagnostics: readonly string[];
}

export interface ProjectMaterialYieldFileParseResult {
  status: "empty" | "incomplete" | "ready" | "blocked";
  file: ProjectMaterialYieldFile | null;
  summary: ExportableProjectMaterialYieldSummary | null;
  diagnostics: readonly string[];
}

export interface ProjectMaterialYieldReconciliationResult {
  status: "matched" | "blocked";
  summary: ExportableProjectMaterialYieldSummary | null;
  matchedGroupCount: number;
  diagnostics: readonly string[];
}

const envelopeKeys = new Set(["fileType", "schemaVersion", "units", "summary"]);
const unitKeysV1 = new Set([
  "thicknessMm", "netAreaM2", "grossAreaM2", "wasteAreaM2", "yieldPercent"
]);
const unitKeysV2 = new Set([...unitKeysV1, "totalQuantity"]);
const summaryKeys = new Set([
  "status", "lineCount", "configuredLineCount", "unconfiguredLineCount",
  "lines", "totalNetAreaM2", "totalGrossAreaM2", "totalWasteAreaM2", "diagnostics"
]);
const lineKeysV1 = new Set([
  "material", "materialId", "thicknessMm", "partIds", "netAreaM2", "status",
  "yieldPercent", "grossAreaM2", "wasteAreaM2", "unconfiguredReason"
]);
const lineKeysV2 = new Set([...lineKeysV1, "totalQuantity"]);
const summaryRequiredKeys = new Set(summaryKeys);
const lineRequiredKeysV1 = new Set([
  "material", "materialId", "thicknessMm", "partIds", "netAreaM2",
  "status", "yieldPercent", "grossAreaM2", "wasteAreaM2"
]);
const lineRequiredKeysV2 = new Set([...lineRequiredKeysV1, "totalQuantity"]);
const materialIdPattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const maxJsonLength = 5_000_000;
const maxMaterialGroups = 1_000;
const maxPartIds = 10_000;
const MATERIAL_YIELD_JSON_SCAN_MAX_DEPTH = 64;

function inspect<T>(read: () => T, label: string): T {
  try {
    return read();
  } catch {
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function copyRecord(
  value: unknown,
  allowedKeys: ReadonlySet<string>,
  requiredKeys: ReadonlySet<string>,
  label: string
): Record<string, unknown> {
  if (typeof value !== "object" || value === null ||
      inspect(() => Array.isArray(value), label)) {
    throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
  }
  const prototype = inspect(() => Object.getPrototypeOf(value), label);
  if (prototype !== Object.prototype && prototype !== null) {
    throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
  }
  const keys = inspect(() => Reflect.ownKeys(value), label);
  if (keys.length > allowedKeys.size) {
    throw createSafeValidationError(label + " desteklenmeyen alan içeriyor.");
  }
  const copied = Object.create(null) as Record<string, unknown>;
  for (const key of keys) {
    if (typeof key !== "string") {
      throw createSafeValidationError(label + " sembol anahtarı içeremez.");
    }
    if (!allowedKeys.has(key)) {
      throw createSafeValidationError(label + " desteklenmeyen alan içeriyor: " + key + ".");
    }
    const descriptor = inspect(() => Object.getOwnPropertyDescriptor(value, key), label);
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(label + "." + key + " own enumerable data property olmalıdır.");
    }
    Object.defineProperty(copied, key, {
      value: descriptor.value,
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  for (const key of requiredKeys) {
    if (!Object.prototype.hasOwnProperty.call(copied, key)) {
      throw createSafeValidationError(label + "." + key + " alanı zorunludur.");
    }
  }
  return copied;
}

function copyDenseArray(value: unknown, label: string, maximum: number): unknown[] {
  if (!inspect(() => Array.isArray(value), label)) {
    throw createSafeValidationError(label + " bir liste olmalıdır.");
  }
  const input = value as unknown[];
  if (inspect(() => Object.getPrototypeOf(input), label) !== Array.prototype) {
    throw createSafeValidationError(label + " standart bir dizi olmalıdır.");
  }
  const lengthDescriptor = inspect(() => Object.getOwnPropertyDescriptor(input, "length"), label);
  const length = lengthDescriptor && "value" in lengthDescriptor
    ? lengthDescriptor.value
    : undefined;
  if (typeof length !== "number" || !Number.isSafeInteger(length) ||
      length < 0 || length > maximum) {
    throw createSafeValidationError(label + " en fazla " + maximum + " elemanlı güvenli bir dizi olmalıdır.");
  }
  const keys = inspect(() => Reflect.ownKeys(input), label);
  if (keys.length !== length + 1) {
    throw createSafeValidationError(label + " yoğun ve ek özelliksiz olmalıdır.");
  }
  for (const key of keys) {
    if (key !== "length" &&
        (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length)) {
      throw createSafeValidationError(label + " yalnızca sıralı dizi indeksleri içerebilir.");
    }
  }
  const copied: unknown[] = [];
  for (let index = 0; index < length; index += 1) {
    const descriptor = inspect(
      () => Object.getOwnPropertyDescriptor(input, String(index)),
      label
    );
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(label + " own enumerable data indeksleri içermelidir.");
    }
    copied.push(descriptor.value);
  }
  return copied;
}

function copyTextArray(value: unknown, label: string, maximum: number, minimum = 0): string[] {
  const rows = copyDenseArray(value, label, maximum);
  if (rows.length < minimum) {
    throw createSafeValidationError(label + " en az " + minimum + " eleman içermelidir.");
  }
  return rows.map((entry, index) => {
    if (typeof entry !== "string" || entry.trim() === "" ||
        entry.trim() !== entry || entry.length > 128) {
      throw createSafeValidationError(label + " " + (index + 1) + ". metin girdisi geçersiz.");
    }
    return entry;
  });
}

function requireText(value: unknown, label: string, maximum: number): string {
  if (typeof value !== "string" || value.trim() === "" ||
      value.trim() !== value || value.length > maximum) {
    throw createSafeValidationError(label + " geçerli bir metin olmalıdır.");
  }
  return value;
}

function requireSafeInteger(value: unknown, label: string, minimum: number): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum) {
    throw createSafeValidationError(label + " en az " + minimum + " olan güvenli bir tam sayı olmalıdır.");
  }
  return value;
}

function requireThicknessMm(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw createSafeValidationError(label + " pozitif ve sonlu bir mm değeri olmalıdır.");
  }
  const tenths = Math.round(value * 10);
  if (!Number.isSafeInteger(tenths) || Math.abs(value - tenths / 10) > 1e-9) {
    throw createSafeValidationError(label + " en fazla 0.1 mm hassasiyetinde olmalıdır.");
  }
  return tenths / 10;
}

function requireYieldPercent(value: unknown, label: string): { value: number; basisPoints: number } {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 100) {
    throw createSafeValidationError(label + " 0'dan büyük ve 100'e eşit veya küçük olmalıdır.");
  }
  const basisPoints = Math.round(value * 100);
  if (!Number.isSafeInteger(basisPoints) || basisPoints < 1 || basisPoints > 10_000 ||
      Math.abs(value - basisPoints / 100) > 1e-8) {
    throw createSafeValidationError(label + " en fazla 0.01 yüzde puanı hassasiyetinde olmalıdır.");
  }
  return { value: basisPoints / 100, basisPoints };
}

function areaToMicros(value: unknown, label: string, allowZero: boolean): bigint {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 ||
      (!allowZero && value === 0)) {
    throw createSafeValidationError(label + " geçerli bir m² alanı olmalıdır.");
  }
  const scaled = value * 1_000_000;
  const rounded = Math.round(scaled);
  if (!Number.isSafeInteger(rounded) || rounded < 0 ||
      (!allowZero && rounded === 0) || Math.abs(scaled - rounded) > 1e-4) {
    throw createSafeValidationError(label + " güvenli 0.000001 m² hassasiyetinde olmalıdır.");
  }
  return BigInt(rounded);
}

function areaFromMicros(value: bigint, label: string): number {
  if (value < 0n || value > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw createSafeValidationError(label + " güvenli sayısal aralığı aşıyor.");
  }
  return Number(value) / 1_000_000;
}

function compareText(first: string, second: string): number {
  return first < second ? -1 : first > second ? 1 : 0;
}

function compareLines(first: ProjectMaterialYieldLine, second: ProjectMaterialYieldLine): number {
  return first.material.localeCompare(second.material, "tr") ||
    (first.materialId ?? "").localeCompare(second.materialId ?? "") ||
    first.thicknessMm - second.thicknessMm;
}

function hasOwn(value: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

/** Legacy in-memory summaries have no quantity field; mixed v1/v2 lines are invalid. */
function detectSummaryVersion(value: unknown): 1 | 2 {
  const summary = copyRecord(value, summaryKeys, summaryRequiredKeys, "Malzeme verim özeti");
  const lineRows = copyDenseArray(summary.lines, "Malzeme verim satırları", maxMaterialGroups);
  let detectedVersion: 1 | 2 | undefined;
  for (let index = 0; index < lineRows.length; index += 1) {
    const line = copyRecord(
      lineRows[index],
      lineKeysV2,
      new Set<string>(),
      "Malzeme verim satırının " + (index + 1) + ". kaydı"
    );
    const version: 1 | 2 = hasOwn(line, "totalQuantity") ? 2 : 1;
    if (detectedVersion !== undefined && detectedVersion !== version) {
      throw createSafeValidationError("Malzeme verim özeti v1 ve v2 satırlarını karışık içeremez.");
    }
    detectedVersion = version;
  }
  return detectedVersion ?? 1;
}

function validateLine(
  value: unknown,
  index: number,
  seenPartIds: Set<string>,
  schemaVersion: 1 | 2
): ProjectMaterialYieldLine {
  const label = "Malzeme verim satırının " + (index + 1) + ". kaydı";
  const line = copyRecord(
    value,
    schemaVersion === 1 ? lineKeysV1 : lineKeysV2,
    schemaVersion === 1 ? lineRequiredKeysV1 : lineRequiredKeysV2,
    label
  );
  const material = requireText(line.material, label + " malzeme adı", 256);
  const materialIdValue = line.materialId;
  let materialId: string | null;
  if (materialIdValue === null) {
    materialId = null;
  } else if (typeof materialIdValue === "string" &&
      materialIdValue.trim() === materialIdValue && materialIdPattern.test(materialIdValue)) {
    materialId = materialIdValue;
  } else {
    throw createSafeValidationError(label + " katalog malzeme kimliği geçersiz.");
  }

  const thicknessMm = requireThicknessMm(line.thicknessMm, label + " kalınlığı");
  const partIds = copyTextArray(line.partIds, label + " Part kimlikleri", maxPartIds, 1);
  const totalQuantity = schemaVersion === 2
    ? requireSafeInteger(line.totalQuantity, label + " toplam Part adedi", partIds.length)
    : undefined;
  for (let partIndex = 0; partIndex < partIds.length; partIndex += 1) {
    const partId = partIds[partIndex];
    if (partIndex > 0 && compareText(partIds[partIndex - 1], partId) >= 0) {
      throw createSafeValidationError(label + " Part kimlikleri sıralı ve benzersiz olmalıdır.");
    }
    if (seenPartIds.has(partId)) {
      throw createSafeValidationError("Birden fazla malzeme verim grubunda aynı Part kimliği bulunuyor: " + partId + ".");
    }
    seenPartIds.add(partId);
    if (seenPartIds.size > maxPartIds) {
      throw createSafeValidationError("Malzeme verim raporundaki toplam Part kimliği 10.000 sınırını aşıyor.");
    }
  }

  const netMicros = areaToMicros(line.netAreaM2, label + " net alanı", false);
  if (line.status === "ready") {
    if (hasOwn(line, "unconfiguredReason")) {
      throw createSafeValidationError(label + " hazır satırında eksik verim nedeni bulunamaz.");
    }
    const yieldInput = requireYieldPercent(line.yieldPercent, label + " verimi");
    const grossMicros = areaToMicros(line.grossAreaM2, label + " brüt alanı", false);
    const wasteMicros = areaToMicros(line.wasteAreaM2, label + " fire alanı", true);
    const expectedGrossMicros = (
      netMicros * 10_000n + BigInt(yieldInput.basisPoints) / 2n
    ) / BigInt(yieldInput.basisPoints);
    if (grossMicros !== expectedGrossMicros || wasteMicros !== grossMicros - netMicros) {
      throw createSafeValidationError(label + " brüt/fire alanı net alan ve açık verim yüzdesiyle uyuşmuyor.");
    }
    return {
      material,
      materialId,
      thicknessMm,
      partIds,
      ...(totalQuantity === undefined ? {} : { totalQuantity }),
      netAreaM2: areaFromMicros(netMicros, label + " net alanı"),
      status: "ready",
      yieldPercent: yieldInput.value,
      grossAreaM2: areaFromMicros(grossMicros, label + " brüt alanı"),
      wasteAreaM2: areaFromMicros(wasteMicros, label + " fire alanı")
    };
  }

  if (line.status !== "not-configured") {
    throw createSafeValidationError(label + " durumu ready veya not-configured olmalıdır.");
  }
  if (line.yieldPercent !== null || line.grossAreaM2 !== null || line.wasteAreaM2 !== null) {
    throw createSafeValidationError(label + " yapılandırılmamış satır kısmi verim toplamı taşıyamaz.");
  }
  const reason = line.unconfiguredReason;
  if (reason !== "missing-material-id" && reason !== "missing-yield-input") {
    throw createSafeValidationError(label + " yapılandırılmamış verim nedeni geçersiz.");
  }
  if ((reason === "missing-material-id") !== (materialId === null)) {
    throw createSafeValidationError(label + " katalog kimliği ile yapılandırılmamış verim nedeni uyuşmuyor.");
  }
  return {
    material,
    materialId,
    thicknessMm,
    partIds,
    ...(totalQuantity === undefined ? {} : { totalQuantity }),
    netAreaM2: areaFromMicros(netMicros, label + " net alanı"),
    status: "not-configured",
    yieldPercent: null,
    grossAreaM2: null,
    wasteAreaM2: null,
    unconfiguredReason: reason
  };
}

function validateSummary(
  value: unknown,
  schemaVersion: 1 | 2
): ExportableProjectMaterialYieldSummary {
  const summary = copyRecord(value, summaryKeys, summaryRequiredKeys, "Malzeme verim özeti");
  const statusValue = summary.status;
  if (statusValue !== "empty" && statusValue !== "incomplete" && statusValue !== "ready") {
    throw createSafeValidationError("Malzeme verim özeti empty, incomplete veya ready olmalıdır; blocked rapor dışa aktarılamaz.");
  }

  const lineRows = copyDenseArray(summary.lines, "Malzeme verim satırları", maxMaterialGroups);
  const diagnostics = copyTextArray(summary.diagnostics, "Malzeme verim tanıları", maxMaterialGroups);
  const seenPartIds = new Set<string>();
  const seenGroups = new Set<string>();
  const lines: ProjectMaterialYieldLine[] = [];
  let configuredLineCount = 0;
  let unconfiguredLineCount = 0;
  let totalNetMicros = 0n;
  let totalGrossMicros = 0n;
  let totalWasteMicros = 0n;

  for (let index = 0; index < lineRows.length; index += 1) {
    const line = validateLine(lineRows[index], index, seenPartIds, schemaVersion);
    if (index > 0 && compareLines(lines[index - 1], line) > 0) {
      throw createSafeValidationError("Malzeme verim grupları kanonik malzeme/kimlik/kalınlık sırasında olmalıdır.");
    }
    const groupKey = JSON.stringify([line.materialId, line.material, line.thicknessMm]);
    if (seenGroups.has(groupKey)) {
      throw createSafeValidationError("Yinelenen malzeme verim grubu.");
    }
    seenGroups.add(groupKey);
    lines.push(line);

    const netMicros = areaToMicros(line.netAreaM2, "Malzeme verim net alanı", false);
    totalNetMicros += netMicros;
    if (line.status === "ready") {
      configuredLineCount += 1;
      totalGrossMicros += areaToMicros(line.grossAreaM2, "Malzeme verim brüt alanı", false);
      totalWasteMicros += areaToMicros(line.wasteAreaM2, "Malzeme verim fire alanı", true);
    } else {
      unconfiguredLineCount += 1;
    }
  }

  const lineCount = requireSafeInteger(summary.lineCount, "Malzeme verim satır sayısı", 0);
  const configuredCount = requireSafeInteger(summary.configuredLineCount, "Yapılandırılmış verim satır sayısı", 0);
  const unconfiguredCount = requireSafeInteger(summary.unconfiguredLineCount, "Yapılandırılmamış verim satır sayısı", 0);
  if (lineCount !== lines.length || configuredCount !== configuredLineCount ||
      unconfiguredCount !== unconfiguredLineCount || configuredCount + unconfiguredCount !== lineCount) {
    throw createSafeValidationError("Malzeme verim satır sayıları rapor içeriğiyle uyuşmuyor.");
  }

  const expectedDiagnostics = lines
    .filter((line) => line.status === "not-configured")
    .map((line) => {
      const label = line.material + " (" + line.thicknessMm + " mm)";
      return line.unconfiguredReason === "missing-material-id"
        ? label + " için katalog malzeme kimliği bulunmadığından verim girdisi eşleştirilemedi."
        : label + " için kullanıcı verim yüzdesi girilmedi.";
    });
  if (diagnostics.length !== expectedDiagnostics.length ||
      diagnostics.some((message, index) => message !== expectedDiagnostics[index])) {
    throw createSafeValidationError("Malzeme verim tanıları yapılandırılmamış satırlarla uyuşmuyor.");
  }

  const totalNetAreaMicros = areaToMicros(
    summary.totalNetAreaM2, "Proje net malzeme alanı", true
  );
  if (totalNetAreaMicros !== totalNetMicros) {
    throw createSafeValidationError("Proje net malzeme alanı satır toplamlarıyla uyuşmuyor.");
  }

  if (statusValue === "empty") {
    if (lineCount !== 0 || configuredLineCount !== 0 || unconfiguredLineCount !== 0 ||
        diagnostics.length !== 0 || totalNetMicros !== 0n ||
        summary.totalGrossAreaM2 !== null || summary.totalWasteAreaM2 !== null) {
      throw createSafeValidationError("Boş malzeme verim raporu satır veya toplam içeremez.");
    }
    return {
      status: "empty",
      lineCount: 0,
      configuredLineCount: 0,
      unconfiguredLineCount: 0,
      lines: [],
      totalNetAreaM2: 0,
      totalGrossAreaM2: null,
      totalWasteAreaM2: null,
      diagnostics: []
    };
  }

  if (lineCount === 0) {
    throw createSafeValidationError("Satır içeren malzeme verim raporu boş durumunda olmalıdır.");
  }
  if (statusValue === "ready") {
    if (unconfiguredLineCount !== 0 || configuredLineCount !== lineCount || diagnostics.length !== 0) {
      throw createSafeValidationError("Hazır malzeme verim raporunda eksik satır veya tanı bulunamaz.");
    }
    const grossTotal = areaToMicros(summary.totalGrossAreaM2, "Proje brüt malzeme alanı", false);
    const wasteTotal = areaToMicros(summary.totalWasteAreaM2, "Proje fire alanı", true);
    if (grossTotal !== totalGrossMicros || wasteTotal !== totalWasteMicros) {
      throw createSafeValidationError("Proje brüt/fire alanı satır toplamlarıyla uyuşmuyor.");
    }
    return {
      status: "ready",
      lineCount,
      configuredLineCount,
      unconfiguredLineCount,
      lines,
      totalNetAreaM2: areaFromMicros(totalNetMicros, "Proje net malzeme alanı"),
      totalGrossAreaM2: areaFromMicros(grossTotal, "Proje brüt malzeme alanı"),
      totalWasteAreaM2: areaFromMicros(wasteTotal, "Proje fire alanı"),
      diagnostics: []
    };
  }

  if (unconfiguredLineCount === 0 || summary.totalGrossAreaM2 !== null ||
      summary.totalWasteAreaM2 !== null) {
    throw createSafeValidationError("Eksik malzeme verim raporu brüt/fire toplamı taşıyamaz.");
  }
  return {
    status: "incomplete",
    lineCount,
    configuredLineCount,
    unconfiguredLineCount,
    lines,
    totalNetAreaM2: areaFromMicros(totalNetMicros, "Proje net malzeme alanı"),
    totalGrossAreaM2: null,
    totalWasteAreaM2: null,
    diagnostics
  };
}


const materialConsumptionEvidenceFields = [
  "material", "materialId", "thicknessMm", "partIds", "partLineCount", "totalQuantity", "panelAreaM2",
  // Fields emitted by calculateProjectMaterialConsumptionSummary that reconciliation does not consume.
  "furnitureIds", "volumeM3", "edgeBanding"
] as const;

function copySelectedRecordFields(
  value: unknown,
  fields: readonly string[],
  label: string
): Record<string, unknown> {
  if (typeof value !== "object" || value === null ||
      inspect(() => Array.isArray(value), label)) {
    throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
  }
  const prototype = inspect(() => Object.getPrototypeOf(value), label);
  if (prototype !== Object.prototype && prototype !== null) {
    throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
  }
  const allowedKeys = new Set(fields);
  const ownKeys = inspect(() => Reflect.ownKeys(value), label);
  for (const key of ownKeys) {
    if (typeof key !== "string") {
      throw createSafeValidationError(label + " sembol anahtarı içeremez.");
    }
    if (!allowedKeys.has(key)) {
      throw createSafeValidationError(label + " desteklenmeyen alan içeriyor: " + key + ".");
    }
    const descriptor = inspect(
      () => Object.getOwnPropertyDescriptor(value, key), label + "." + key
    );
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(
        label + "." + key + " own enumerable data property olmalıdır."
      );
    }
  }
  const copied = Object.create(null) as Record<string, unknown>;
  for (const key of fields) {
    const descriptor = inspect(
      () => Object.getOwnPropertyDescriptor(value, key),
      label + "." + key
    );
    if (!descriptor) continue;
    if (!descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(
        label + "." + key + " own enumerable data property olmalıdır."
      );
    }
    Object.defineProperty(copied, key, {
      value: descriptor.value,
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  return copied;
}

function copyMaterialConsumptionEvidence(
  value: unknown
): Map<string, { partIds: string[]; totalQuantity: number | null; netAreaMicros: bigint }> {
  const rows = copyDenseArray(value, "Malzeme tüketim kanıtı", maxMaterialGroups);
  const groups = new Map<string, { partIds: string[]; totalQuantity: number | null; netAreaMicros: bigint }>();
  const seenPartIds = new Set<string>();

  for (let index = 0; index < rows.length; index += 1) {
    const label = "Malzeme tüketim kanıtının " + (index + 1) + ". grubu";
    const row = copySelectedRecordFields(
      rows[index], materialConsumptionEvidenceFields, label
    );
    const material = requireText(row.material, label + " malzeme adı", 256);
    const materialIdValue = row.materialId;
    let materialId: string | null = null;
    if (materialIdValue !== undefined) {
      if (typeof materialIdValue !== "string" ||
          materialIdValue.trim() !== materialIdValue ||
          !materialIdPattern.test(materialIdValue)) {
        throw createSafeValidationError(label + " katalog malzeme kimliği geçersiz.");
      }
      materialId = materialIdValue;
    }

    const thicknessMm = requireThicknessMm(row.thicknessMm, label + " kalınlığı");
    const partIds = copyTextArray(row.partIds, label + " Part kimlikleri", maxPartIds, 1);
    for (let partIndex = 0; partIndex < partIds.length; partIndex += 1) {
      const partId = partIds[partIndex];
      if (partIndex > 0 && compareText(partIds[partIndex - 1], partId) >= 0) {
        throw createSafeValidationError(label + " Part kimlikleri sıralı ve benzersiz olmalıdır.");
      }
      if (seenPartIds.has(partId)) {
        throw createSafeValidationError(
          "Birden fazla malzeme tüketim grubunda aynı Part kimliği bulunuyor: " + partId + "."
        );
      }
      seenPartIds.add(partId);
      if (seenPartIds.size > maxPartIds) {
        throw createSafeValidationError("Malzeme tüketim kanıtındaki toplam Part kimliği 10.000 sınırını aşıyor.");
      }
    }

    const partLineCount = requireSafeInteger(row.partLineCount, label + " parça satır sayısı", 1);
    if (partLineCount !== partIds.length) {
      throw createSafeValidationError(label + " parça satır sayısı Part kimlikleriyle uyuşmuyor.");
    }
    const totalQuantity = row.totalQuantity === undefined
      ? null
      : requireSafeInteger(row.totalQuantity, label + " toplam Part adedi", partIds.length);
    const netAreaMicros = areaToMicros(row.panelAreaM2, label + " net alanı", false);
    const key = JSON.stringify([
      materialId,
      normalizeMaterialCatalogLabel(material),
      thicknessMm
    ]);
    if (groups.has(key)) {
      throw createSafeValidationError("Malzeme tüketim kanıtında yinelenen malzeme/kalınlık grubu.");
    }
    groups.set(key, { partIds, totalQuantity, netAreaMicros });
  }
  return groups;
}

function blockedReconciliation(message: string): ProjectMaterialYieldReconciliationResult {
  return Object.freeze({
    status: "blocked" as const,
    summary: null,
    matchedGroupCount: 0,
    diagnostics: Object.freeze([message])
  });
}

/**
 * Reconciles a saved yield report against a fresh material-consumption summary.
 * Both group identity and net consumption must match before a report is accepted.
 */
export function reconcileProjectMaterialYieldSummaryWithConsumption(
  summaryValue: unknown,
  consumptionValue: unknown
): ProjectMaterialYieldReconciliationResult {
  try {
    const schemaVersion = detectSummaryVersion(summaryValue);
    const summary = validateSummary(summaryValue, schemaVersion);
    const consumption = copyMaterialConsumptionEvidence(consumptionValue);
    if (summary.lines.length !== consumption.size) {
      throw createSafeValidationError(
        "Malzeme verim raporu grup sayısı güncel malzeme tüketimiyle uyuşmuyor."
      );
    }

    for (const line of summary.lines) {
      const key = JSON.stringify([
        line.materialId,
        normalizeMaterialCatalogLabel(line.material),
        line.thicknessMm
      ]);
      const evidence = consumption.get(key);
      if (!evidence) {
        throw createSafeValidationError(
          line.material + " (" + line.thicknessMm + " mm) verim grubu güncel malzeme tüketiminde bulunamadı."
        );
      }
      if (line.partIds.length !== evidence.partIds.length ||
          line.partIds.some((partId, index) => partId !== evidence.partIds[index])) {
        throw createSafeValidationError(
          line.material + " (" + line.thicknessMm + " mm) Part kimlikleri güncel tüketimle uyuşmuyor."
        );
      }
      if (line.totalQuantity !== undefined &&
          line.totalQuantity !== evidence.totalQuantity) {
        throw createSafeValidationError(
          line.material + " (" + line.thicknessMm + " mm) toplam Part adedi güncel tüketimle uyuşmuyor."
        );
      }
      if (areaToMicros(line.netAreaM2, "Malzeme verim net alanı", false) !==
          evidence.netAreaMicros) {
        throw createSafeValidationError(
          line.material + " (" + line.thicknessMm + " mm) net alanı güncel tüketimle uyuşmuyor."
        );
      }
    }

    return Object.freeze({
      status: "matched" as const,
      summary: deepFreeze(summary),
      matchedGroupCount: summary.lines.length,
      diagnostics: Object.freeze([])
    });
  } catch (error) {
    return blockedReconciliation(safeThrownMessage(
      error,
      "Malzeme verim raporu güncel tüketim kanıtıyla güvenli biçimde uzlaştırılamadı."
    ));
  }
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) {
      deepFreeze(child);
    }
  }
  return value;
}

function blockedSerialization(message: string): ProjectMaterialYieldFileSerializationResult {
  return Object.freeze({
    status: "blocked" as const,
    json: null,
    diagnostics: Object.freeze([message])
  });
}

function blockedParse(message: string): ProjectMaterialYieldFileParseResult {
  return Object.freeze({
    status: "blocked" as const,
    file: null,
    summary: null,
    diagnostics: Object.freeze([message])
  });
}

/** Serializes the unchanged legacy JSON v1 summary; callers opt into v2 with fresh consumption evidence. */
export function serializeProjectMaterialYieldFile(
  value: unknown
): ProjectMaterialYieldFileSerializationResult {
  try {
    const summary = validateSummary(value, 1);
    const file: ProjectMaterialYieldFileV1 = {
      fileType: PROJECT_MATERIAL_YIELD_FILE_TYPE,
      schemaVersion: 1,
      units: PROJECT_MATERIAL_YIELD_FILE_UNITS,
      summary
    };
    const json = JSON.stringify(file);
    if (json.length > maxJsonLength || !hasUtf8ByteLengthAtMost(json, maxJsonLength)) {
      throw createSafeValidationError("Malzeme verim JSON dosyası 5 MB sınırını aşıyor.");
    }
    return Object.freeze({
      status: summary.status,
      json,
      diagnostics: Object.freeze([])
    });
  } catch (error) {
    return blockedSerialization(safeThrownMessage(
      error,
      "Malzeme verim raporu güvenli biçimde dışa aktarılamadı."
    ));
  }
}

/**
 * Emits JSON v2 only when a fresh material-consumption summary is supplied.
 * The report records group quantity without changing the internal yield summary
 * used by quote revisions and project-history snapshots.
 */
export function serializeProjectMaterialYieldFileV2(
  value: unknown,
  consumptionValue: unknown
): ProjectMaterialYieldFileSerializationResult {
  try {
    const schemaVersion = detectSummaryVersion(value);
    const summary = validateSummary(value, schemaVersion);
    const reconciliation = reconcileProjectMaterialYieldSummaryWithConsumption(
      summary,
      consumptionValue
    );
    if (reconciliation.status !== "matched" || reconciliation.summary === null) {
      throw createSafeValidationError(
        reconciliation.diagnostics[0] ?? "Malzeme verim raporu güncel tüketimle uzlaştırılamadı."
      );
    }
    const consumption = copyMaterialConsumptionEvidence(consumptionValue);
    const lines = reconciliation.summary.lines.map((line) => {
      const key = JSON.stringify([
        line.materialId,
        normalizeMaterialCatalogLabel(line.material),
        line.thicknessMm
      ]);
      const evidence = consumption.get(key);
      if (!evidence || evidence.totalQuantity === null) {
        throw createSafeValidationError(
          line.material + " (" + line.thicknessMm + " mm) için güncel toplam Part adedi bulunamadı."
        );
      }
      return { ...line, totalQuantity: evidence.totalQuantity };
    });
    const summaryV2 = validateSummary(
      { ...reconciliation.summary, lines },
      2
    ) as ExportableProjectMaterialYieldSummaryV2;
    const file: ProjectMaterialYieldFileV2 = {
      fileType: PROJECT_MATERIAL_YIELD_FILE_TYPE,
      schemaVersion: 2,
      units: PROJECT_MATERIAL_YIELD_FILE_V2_UNITS,
      summary: summaryV2
    };
    const json = JSON.stringify(file);
    if (json.length > maxJsonLength || !hasUtf8ByteLengthAtMost(json, maxJsonLength)) {
      throw createSafeValidationError("Malzeme verim JSON dosyası 5 MB sınırını aşıyor.");
    }
    return Object.freeze({
      status: summaryV2.status,
      json,
      diagnostics: Object.freeze([])
    });
  } catch (error) {
    return blockedSerialization(safeThrownMessage(
      error,
      "Malzeme verim raporu güvenli biçimde dışa aktarılamadı."
    ));
  }
}

/** Parses strict material-yield JSON v1/v2 envelopes and rechecks area, identity and quantity invariants. */
export function parseProjectMaterialYieldFile(
  jsonValue: unknown
): ProjectMaterialYieldFileParseResult {
  if (typeof jsonValue !== "string") {
    return blockedParse("Malzeme verim dosyası JSON metni olmalıdır.");
  }
  if (jsonValue.length > maxJsonLength || !hasUtf8ByteLengthAtMost(jsonValue, maxJsonLength)) {
    return blockedParse("Malzeme verim JSON dosyası 5 MB sınırını aşıyor.");
  }
  if (preflightJsonDuplicateObjectKeys(jsonValue, MATERIAL_YIELD_JSON_SCAN_MAX_DEPTH) === "duplicate") {
    return blockedParse("Malzeme verim dosyası yinelenen JSON nesne anahtarı içeriyor.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonValue) as unknown;
  } catch {
    return blockedParse("Malzeme verim dosyası geçerli JSON içermiyor.");
  }

  try {
    const envelope = copyRecord(parsed, envelopeKeys, envelopeKeys, "Malzeme verim dosyası");
    if (envelope.fileType !== PROJECT_MATERIAL_YIELD_FILE_TYPE) {
      throw createSafeValidationError("Dosya türü MobilyaCAD malzeme verim raporu değildir.");
    }
    const schemaVersion = envelope.schemaVersion;
    if (schemaVersion !== 1 && schemaVersion !== 2) {
      throw createSafeValidationError("Desteklenmeyen malzeme verim JSON sürümü.");
    }
    const units = copyRecord(
      envelope.units,
      schemaVersion === 1 ? unitKeysV1 : unitKeysV2,
      schemaVersion === 1 ? unitKeysV1 : unitKeysV2,
      "Malzeme verim JSON birimleri"
    );
    if (
      units.thicknessMm !== "mm" ||
      units.netAreaM2 !== "m2" ||
      units.grossAreaM2 !== "m2" ||
      units.wasteAreaM2 !== "m2" ||
      units.yieldPercent !== "percent" ||
      (schemaVersion === 2 && units.totalQuantity !== "pieces")
    ) {
      throw createSafeValidationError("Malzeme verim JSON birimleri desteklenen sürüm sözleşmesiyle uyuşmuyor.");
    }

    const summary = validateSummary(envelope.summary, schemaVersion);
    const file: ProjectMaterialYieldFile = schemaVersion === 1
      ? deepFreeze({
          fileType: PROJECT_MATERIAL_YIELD_FILE_TYPE,
          schemaVersion: 1 as const,
          units: PROJECT_MATERIAL_YIELD_FILE_UNITS,
          summary
        })
      : deepFreeze({
          fileType: PROJECT_MATERIAL_YIELD_FILE_TYPE,
          schemaVersion: 2 as const,
          units: PROJECT_MATERIAL_YIELD_FILE_V2_UNITS,
          summary: summary as ExportableProjectMaterialYieldSummaryV2
        });
    return Object.freeze({
      status: summary.status,
      file,
      summary,
      diagnostics: Object.freeze([])
    });
  } catch (error) {
    return blockedParse(safeThrownMessage(
      error,
      "Malzeme verim dosyası güvenli biçimde doğrulanamadı."
    ));
  }
}
