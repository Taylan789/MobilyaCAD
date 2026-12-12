import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import {
  calculateProjectCostSummary,
  PROJECT_COST_CATEGORIES,
  type ProjectCostLineInput,
  type ProjectCostSummary
} from "./projectCostSummary.ts";
import type {
  ProjectEdgeBandingRollCostSummary,
  ProjectEdgeBandingRollCostLineSource
} from "./projectEdgeBandingRollCostSummary.ts";

export const PROJECT_EDGE_BANDING_ROLL_COST_CSV_FORMAT = "MobilyaCADEdgeBandingRollCostCsv" as const;
export const PROJECT_EDGE_BANDING_ROLL_COST_CSV_VERSION = 1 as const;

export const PROJECT_EDGE_BANDING_ROLL_COST_CSV_COLUMNS = [
  "format", "formatVersion", "rowType", "status", "currencyCode",
  "requiredLineCount", "pricedLineCount", "grandTotalMinor",
  "costLineId", "edgeBandingId", "description", "rollCount", "unit",
  "rollLengthMm", "purchasedLengthMm", "unitPriceMinor", "lineTotalMinor",
  "planSourceReference", "priceSourceReference", "partIds", "furnitureIds"
] as const;

export interface ProjectEdgeBandingRollCostCsvSerializationResult {
  status: "ready" | "empty" | "blocked";
  csv: string | null;
  diagnostics: readonly string[];
}

export interface ProjectEdgeBandingRollCostCsvParseResult {
  status: "ready" | "empty" | "blocked";
  summary: ProjectEdgeBandingRollCostSummary | null;
  diagnostics: readonly string[];
}

const columns = PROJECT_EDGE_BANDING_ROLL_COST_CSV_COLUMNS;
const columnIndex = new Map<string, number>(columns.map((column, index) => [column, index] as const));
const summaryKeys = new Set([
  "status", "currencyCode", "requiredLineCount", "pricedLineCount",
  "missingRollSpecs", "missingPrices", "diagnostics", "lineSources", "costSummary"
]);
const lineSourceKeys = new Set([
  "costLineId", "edgeBandingId", "rollCount", "rollLengthMm", "purchasedLengthMm",
  "partIds", "furnitureIds", "planSourceReference", "priceSourceReference"
]);
const costSummaryKeys = new Set(["status", "currencyCode", "lineCount", "lines", "categoryTotalsMinor", "grandTotalMinor"]);
const costLineKeys = new Set([
  "id", "category", "description", "quantity", "unit", "unitPriceMinor",
  "currencyCode", "sourceReference", "lineTotalMinor"
]);
const identifierPattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const currencyPattern = /^[A-Z]{3}$/;
const maxRows = 1_000;
const maxSourceIds = 10_000;
const maxRollLengthMm = 10_000_000;
const maxCsvLength = 5_000_000;

type CsvRowType = "summary" | "line";

interface NormalizedLineSource {
  costLineId: string;
  edgeBandingId: string;
  rollCount: number;
  rollLengthMm: number;
  purchasedLengthMm: number;
  partIds: string[];
  furnitureIds: string[];
  planSourceReference?: string;
  priceSourceReference?: string;
}

interface NormalizedReadySummary {
  currencyCode: string;
  lines: ProjectCostLineInput[];
  lineSources: NormalizedLineSource[];
  costSummary: ProjectCostSummary;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireRecord(value: unknown, invalidMessage: string, label: string): Record<string, unknown> {
  try {
    if (!isRecord(value)) throw createSafeValidationError(invalidMessage);
    return value;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

/**
 * Copies a plain record through own enumerable data descriptors only, before
 * any field is read (DOM-441). Accessors, class instances, symbol keys and
 * opaque Proxy reflection failures are rejected with registered safe
 * messages; getters never execute.
 */
function copyDataRecord(value: unknown, invalidMessage: string, label: string): Record<string, unknown> {
  try {
    const record = requireRecord(value, invalidMessage, label);
    const prototype = Object.getPrototypeOf(record);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
    }
    const copy = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(record)) {
      if (typeof key !== "string") {
        throw createSafeValidationError(label + " satırları sembol anahtarı içeremez.");
      }
      const descriptor = Object.getOwnPropertyDescriptor(record, key);
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError(label + " satırları own enumerable data property içermelidir.");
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

/** Copies blocked/incomplete diagnostics through element descriptors without executing getters (DOM-441). */
function copyBlockedDiagnostics(value: unknown): unknown[] {
  try {
    if (!Array.isArray(value)) throw createSafeValidationError("Rulo maliyet tanıları liste olmalıdır.");
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    if (
      !lengthDescriptor ||
      !("value" in lengthDescriptor) ||
      typeof lengthDescriptor.value !== "number" ||
      !Number.isSafeInteger(lengthDescriptor.value) ||
      lengthDescriptor.value < 0
    ) {
      throw createSafeValidationError("Rulo maliyet tanıları geçerli bir own data length alanı taşımalıdır.");
    }
    const items: unknown[] = [];
    for (let index = 0; index < lengthDescriptor.value; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError("Rulo maliyet tanıları boş veya erişimci içeren öğe taşıyamaz.");
      }
      items.push(descriptor.value);
    }
    return items;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Rulo maliyet tanıları güvenli biçimde incelenemedi.");
  }
}

/**
 * Reads a list length through its own data descriptor only (DOM-452), so
 * classification/pre-check reads on untrusted lists never execute `get`
 * traps or getters. Non-arrays yield `undefined` (callers keep their
 * registered mismatch diagnostics); opaque reflection failures and
 * accessor-backed lengths surface the registered label diagnostics.
 */
function dataArrayLength(value: unknown, label: string): number | undefined {
  try {
    if (!Array.isArray(value)) return undefined;
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
    if (typeof length !== "number" || !Number.isSafeInteger(length) || length < 0) {
      throw createSafeValidationError(label + " geçerli bir own data length alanı taşımalıdır.");
    }
    return length;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function denseDataArray(value: unknown, label: string, maximum: number): unknown[] {
  try {
    if (!Array.isArray(value)) throw createSafeValidationError(label + " liste olmalıdır.");
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    if (
      !lengthDescriptor ||
      !("value" in lengthDescriptor) ||
      typeof lengthDescriptor.value !== "number" ||
      !Number.isSafeInteger(lengthDescriptor.value) ||
      lengthDescriptor.value < 0
    ) {
      throw createSafeValidationError(label + " geçerli bir own data length alanı taşımalıdır.");
    }
    const length = lengthDescriptor.value;
    if (length > maximum) {
      throw createSafeValidationError(label + " bir liste olmalıdır ve " + maximum + " satırı aşmamalıdır.");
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
      if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length) {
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
  try {
    for (const key of Object.keys(value)) {
      if (!allowed.has(key)) throw createSafeValidationError(label + " desteklenmeyen alan içeriyor: " + key + ".");
    }
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function requireText(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== "string" || value.trim() === "" || value.trim() !== value || value.length > maxLength) {
    throw createSafeValidationError(label + " boş olmayan, kenar boşluğu içermeyen ve en fazla " + maxLength + " karakterlik metin olmalıdır.");
  }
  return value;
}

function requireIdentifier(value: unknown, label: string): string {
  const id = requireText(value, label, 64);
  if (!identifierPattern.test(id)) throw createSafeValidationError(label + " kimliği geçersiz.");
  return id;
}

function requireCurrency(value: unknown, label: string): string {
  const currency = requireText(value, label, 3);
  if (!currencyPattern.test(currency)) throw createSafeValidationError(label + " üç büyük harfli kod olmalıdır.");
  return currency;
}

function requireSafeInteger(value: unknown, label: string, minimum = 0): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum) {
    throw createSafeValidationError(label + " en az " + minimum + " olan güvenli bir tam sayı olmalıdır.");
  }
  return value;
}

function compareText(first: string, second: string): number {
  return first < second ? -1 : first > second ? 1 : 0;
}

function validateMm(value: unknown, label: string, allowZero: boolean, maximum = Number.MAX_SAFE_INTEGER / 10): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < (allowZero ? 0 : Number.MIN_VALUE) || value > maximum) {
    throw createSafeValidationError(label + " geçerli mm değeri olmalıdır.");
  }
  const tenths = Math.round(value * 10);
  if (!Number.isSafeInteger(tenths) || Math.abs(tenths / 10 - value) > 1e-8) {
    throw createSafeValidationError(label + " en fazla 0.1 mm hassasiyetinde olmalıdır.");
  }
  return tenths / 10;
}

function validateSortedIds(value: unknown, label: string): string[] {
  // DOM-452: the pre-check length comes from the own data descriptor, never
  // a direct `.length` read that would execute a Proxy `get` trap.
  const length = dataArrayLength(value, label);
  if (length === undefined || length > maxSourceIds) {
    throw createSafeValidationError(label + " en fazla " + maxSourceIds + " kimlik içeren liste olmalıdır.");
  }
  const items: string[] = [];
  for (const [index, raw] of denseDataArray(value, label, maxSourceIds).entries()) {
    const item = requireText(raw, label + " " + (index + 1), 128);
    if (index > 0 && compareText(items[index - 1], item) >= 0) {
      throw createSafeValidationError(label + " sıralı ve benzersiz olmalıdır.");
    }
    items.push(item);
  }
  return items;
}

function optionalText(value: unknown, label: string, maxLength: number): string | undefined {
  return value === undefined ? undefined : requireText(value, label, maxLength);
}

function requireEmptyArray(value: unknown, label: string): void {
  // DOM-452: descriptor length read; opaque failures keep the label
  // diagnostic and `get` traps never execute.
  if (dataArrayLength(value, label) !== 0) throw createSafeValidationError(label + " boş liste olmalıdır.");
}

function validateLineSource(value: unknown, index: number): NormalizedLineSource {
  const label = "Rulo maliyetinin " + (index + 1) + ". kaynak satırı";
  const record = copyDataRecord(value, label + " geçerli bir nesne olmalıdır.", label);
  requireExactKeys(record, lineSourceKeys, label);
  const edgeBandingId = requireIdentifier(record.edgeBandingId, label + " katalog kimliği");
  const rollCount = requireSafeInteger(record.rollCount, label + " rulo adedi", 1);
  const rollLengthMm = validateMm(record.rollLengthMm, label + " rulo uzunluğu", false, maxRollLengthMm);
  const purchasedLengthMm = validateMm(record.purchasedLengthMm, label + " satın alınan uzunluk", false);
  if (rollLengthMm <= 0) throw createSafeValidationError(label + " rulo uzunluğu sıfırdan büyük olmalıdır.");
  const expectedPurchased = BigInt(Math.round(rollLengthMm * 10)) * BigInt(rollCount);
  if (expectedPurchased > BigInt(Number.MAX_SAFE_INTEGER) || Number(expectedPurchased) / 10 !== purchasedLengthMm) {
    throw createSafeValidationError(label + " rulo adedi ve satın alınan uzunluk tutarlı olmalıdır.");
  }
  const costLineId = requireIdentifier(record.costLineId, label + " maliyet satırı kimliği");
  const expectedLineId = "edge-roll-" + String(index + 1).padStart(4, "0");
  if (costLineId !== expectedLineId) throw createSafeValidationError(label + " maliyet satırı kimliği sıralama ile uyuşmuyor.");
  return {
    costLineId,
    edgeBandingId,
    rollCount,
    rollLengthMm,
    purchasedLengthMm,
    partIds: validateSortedIds(record.partIds, label + " Part ID'leri"),
    furnitureIds: validateSortedIds(record.furnitureIds, label + " mobilya ID'leri"),
    ...(optionalText(record.planSourceReference, label + " plan kaynak referansı", 256) === undefined
      ? {}
      : { planSourceReference: record.planSourceReference as string }),
    ...(optionalText(record.priceSourceReference, label + " fiyat kaynak referansı", 256) === undefined
      ? {}
      : { priceSourceReference: record.priceSourceReference as string })
  };
}

function validateReadySummary(value: Record<string, unknown>): NormalizedReadySummary {
  requireExactKeys(value, summaryKeys, "Rulo maliyet özeti");
  requireEmptyArray(value.missingRollSpecs, "Eksik rulo tanımları");
  requireEmptyArray(value.missingPrices, "Eksik rulo fiyatları");
  requireEmptyArray(value.diagnostics, "Rulo maliyet tanıları");
  if (value.status !== "ready") {
    throw createSafeValidationError("Hazır rulo maliyet özeti eksik tanım, fiyat veya tanı içermemelidir.");
  }
  const currencyCode = requireCurrency(value.currencyCode, "Rulo maliyet para birimi");
  const requiredLineCount = requireSafeInteger(value.requiredLineCount, "Rulo maliyet satır sayısı", 1);
  const pricedLineCount = requireSafeInteger(value.pricedLineCount, "Fiyatlanan rulo satır sayısı", 1);
  if (requiredLineCount > maxRows || requiredLineCount !== pricedLineCount) {
    throw createSafeValidationError("Rulo maliyet satır sayısı 1.000 sınırında ve tüm satırlar fiyatlanmış olmalıdır.");
  }
  // DOM-452: pre-check lengths are descriptor reads, so revoked/opaque
  // lists keep their registered label diagnostics with zero `get` traps.
  let lineSourcesLength: unknown;
  try {
    lineSourcesLength = dataArrayLength(value.lineSources, "Rulo maliyet kaynakları");
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Rulo maliyet kaynakları güvenli biçimde incelenemedi.");
  }
  if (lineSourcesLength !== requiredLineCount) {
    throw createSafeValidationError("Rulo maliyet kaynakları satır sayısıyla uyuşmalıdır.");
  }
  const lineSources = denseDataArray(value.lineSources, "Rulo maliyet kaynakları", maxRows).map(validateLineSource);
  for (let index = 0; index < lineSources.length; index += 1) {
    if (index > 0 && compareText(lineSources[index - 1].edgeBandingId, lineSources[index].edgeBandingId) >= 0) {
      throw createSafeValidationError("Rulo maliyet kaynakları katalog kimliğine göre sıralı ve benzersiz olmalıdır.");
    }
  }
  const rawCost = copyDataRecord(value.costSummary, "Hazır rulo maliyet özeti maliyet satırları içermelidir.", "Rulo maliyet özeti maliyet satırları");
  requireExactKeys(rawCost, costSummaryKeys, "Rulo maliyet özeti");
  let costLinesLength: unknown;
  try {
    costLinesLength = dataArrayLength(rawCost.lines, "Rulo maliyet satırları");
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Rulo maliyet satırları güvenli biçimde incelenemedi.");
  }
  if (rawCost.status !== "ready" || rawCost.currencyCode !== currencyCode || rawCost.lineCount !== requiredLineCount ||
      costLinesLength !== requiredLineCount) {
    throw createSafeValidationError("Rulo maliyet satırları, adet veya para birimiyle uyuşmuyor.");
  }
  const denseCostLines = denseDataArray(rawCost.lines, "Rulo maliyet satırları", maxRows);
  const categoryTotals = copyDataRecord(rawCost.categoryTotalsMinor, "Rulo maliyet kategori toplamları geçerli olmalıdır.", "Rulo maliyet kategori toplamları");
  requireExactKeys(categoryTotals, new Set<string>(PROJECT_COST_CATEGORIES), "Rulo maliyet kategori toplamları");
  const declaredTotals: Record<string, number> = {};
  for (const category of PROJECT_COST_CATEGORIES) {
    declaredTotals[category] = requireSafeInteger(categoryTotals[category], category + " kategori toplamı");
  }
  const declaredGrandTotal = requireSafeInteger(rawCost.grandTotalMinor, "Rulo maliyet genel toplamı");
  const inputs: ProjectCostLineInput[] = [];
  const declaredLineTotals: number[] = [];
  for (let index = 0; index < requiredLineCount; index += 1) {
    const lineSource = lineSources[index];
    const rawLine = denseCostLines[index];
    const label = "Rulo maliyetinin " + (index + 1) + ". satırı";
    const rawLineRecord = copyDataRecord(rawLine, label + " geçerli bir nesne olmalıdır.", label);
    requireExactKeys(rawLineRecord, costLineKeys, label);
    const id = requireIdentifier(rawLineRecord.id, label + " kimliği");
    const description = requireText(rawLineRecord.description, label + " açıklaması", 240);
    const quantity = requireSafeInteger(rawLineRecord.quantity, label + " miktarı", 1);
    const unitPriceMinor = requireSafeInteger(rawLineRecord.unitPriceMinor, label + " birim fiyatı");
    const lineCurrency = requireCurrency(rawLineRecord.currencyCode, label + " para birimi");
    const sourceReference = optionalText(rawLineRecord.sourceReference, label + " fiyat kaynak referansı", 256);
    const lineTotalMinor = requireSafeInteger(rawLineRecord.lineTotalMinor, label + " satır tutarı");
    if (
      id !== lineSource.costLineId ||
      rawLineRecord.category !== "material" ||
      description !== "Kenar bandı rulo satın alımı — " + lineSource.edgeBandingId ||
      quantity !== lineSource.rollCount ||
      rawLineRecord.unit !== "rulo" ||
      lineCurrency !== currencyCode ||
      (sourceReference ?? null) !== (lineSource.priceSourceReference ?? null)
    ) {
      throw createSafeValidationError(label + " rulo kaynağı, birim, miktar veya fiyat metadata'sıyla uyuşmuyor.");
    }
    inputs.push({
      id,
      category: "material",
      description,
      quantity,
      unit: "rulo",
      unitPriceMinor,
      currencyCode: lineCurrency,
      ...(sourceReference === undefined ? {} : { sourceReference })
    });
    declaredLineTotals.push(lineTotalMinor);
  }
  const calculated = calculateProjectCostSummary(inputs);
  if (calculated.status !== "ready" || calculated.lineCount !== requiredLineCount || calculated.currencyCode !== currencyCode ||
      calculated.grandTotalMinor !== declaredGrandTotal) {
    throw createSafeValidationError("Rulo maliyet toplamları satırlardan yeniden hesaplanan değerlerle uyuşmuyor.");
  }
  for (const category of PROJECT_COST_CATEGORIES) {
    if (calculated.categoryTotalsMinor[category] !== declaredTotals[category]) {
      throw createSafeValidationError(category + " rulo maliyet kategori toplamı yeniden hesaplanan değerle uyuşmuyor.");
    }
  }
  for (let index = 0; index < calculated.lines.length; index += 1) {
    if (calculated.lines[index].lineTotalMinor !== declaredLineTotals[index]) {
      throw createSafeValidationError("Rulo maliyetinin " + (index + 1) + ". satır tutarı yeniden hesaplanan değerle uyuşmuyor.");
    }
  }
  return { currencyCode, lines: inputs, lineSources, costSummary: calculated };
}

function validateEmptySummary(value: Record<string, unknown>): void {
  requireExactKeys(value, summaryKeys, "Boş rulo maliyet özeti");
  requireEmptyArray(value.missingRollSpecs, "Eksik rulo tanımları");
  requireEmptyArray(value.missingPrices, "Eksik rulo fiyatları");
  requireEmptyArray(value.diagnostics, "Rulo maliyet tanıları");
  requireEmptyArray(value.lineSources, "Rulo maliyet kaynakları");
  // DOM-452: emptiness of the four lists is already enforced above by
  // `requireEmptyArray` descriptor reads; repeating direct `.length`
  // reads here would execute Proxy `get` traps for no extra validation.
  if (
    value.status !== "empty" || value.currencyCode !== null ||
    value.requiredLineCount !== 0 || value.pricedLineCount !== 0 || value.costSummary !== null
  ) {
    throw createSafeValidationError("Boş rulo maliyet özeti fiyat, kaynak, tanı veya satır içermemelidir.");
  }
}

function blockedSerialization(diagnostics: readonly string[]): ProjectEdgeBandingRollCostCsvSerializationResult {
  return Object.freeze({ status: "blocked" as const, csv: null, diagnostics: Object.freeze([...diagnostics]) });
}

function blockedParse(message: string): ProjectEdgeBandingRollCostCsvParseResult {
  return Object.freeze({ status: "blocked" as const, summary: null, diagnostics: Object.freeze([message]) });
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return '"' + text.replace(/"/g, '""') + '"';
}

function csvRow(values: readonly unknown[]): string {
  return values.map(csvCell).join(",");
}

function summaryRow(status: "ready" | "empty", currencyCode: string | null, requiredLineCount: number, pricedLineCount: number, grandTotalMinor: number): unknown[] {
  return [
    PROJECT_EDGE_BANDING_ROLL_COST_CSV_FORMAT, PROJECT_EDGE_BANDING_ROLL_COST_CSV_VERSION, "summary",
    status, currencyCode ?? "", requiredLineCount, pricedLineCount, grandTotalMinor,
    ...Array(13).fill("")
  ];
}

function lineRow(source: NormalizedLineSource, line: ProjectCostLineInput, lineTotalMinor: number): unknown[] {
  return [
    PROJECT_EDGE_BANDING_ROLL_COST_CSV_FORMAT, PROJECT_EDGE_BANDING_ROLL_COST_CSV_VERSION, "line",
    "", "", "", "", "",
    source.costLineId, source.edgeBandingId, line.description, source.rollCount, "rulo",
    source.rollLengthMm, source.purchasedLengthMm, line.unitPriceMinor, lineTotalMinor,
    source.planSourceReference ?? "", source.priceSourceReference ?? "",
    JSON.stringify(source.partIds), JSON.stringify(source.furnitureIds)
  ];
}

function csvForRows(rows: readonly (readonly unknown[])[]): string {
  return "\uFEFF" + rows.map(csvRow).join("\r\n") + "\r\n";
}

export function serializeProjectEdgeBandingRollCostCsv(
  summaryInput: unknown
): ProjectEdgeBandingRollCostCsvSerializationResult {
  try {
    const summary = copyDataRecord(summaryInput, "Rulo maliyet özeti geçerli bir nesne olmalıdır.", "Rulo maliyet özeti");
    if (summary.status === "blocked" || summary.status === "incomplete") {
      const copiedDiagnostics = copyBlockedDiagnostics(summary.diagnostics);
      const blockedDiagnostics = (copiedDiagnostics.length
        ? copiedDiagnostics
        : ["Eksik veya engellenmiş rulo maliyeti CSV olarak dışa aktarılamaz."]) as readonly string[];
      return blockedSerialization(blockedDiagnostics);
    }
    if (summary.status === "empty") {
      validateEmptySummary(summary);
      const csv = csvForRows([columns, summaryRow("empty", null, 0, 0, 0)]);
      if (csv.length > maxCsvLength) throw createSafeValidationError("CSV dosyası 5 MB sınırını aşıyor.");
      return Object.freeze({ status: "empty" as const, csv, diagnostics: Object.freeze([]) });
    }
    if (summary.status !== "ready") throw createSafeValidationError("Rulo maliyet özeti durumu desteklenmiyor.");
    const normalized = validateReadySummary(summary);
    const rows: (readonly unknown[])[] = [columns, summaryRow(
      "ready", normalized.currencyCode, normalized.lineSources.length, normalized.lineSources.length, normalized.costSummary.grandTotalMinor
    )];
    for (let index = 0; index < normalized.lineSources.length; index += 1) {
      rows.push(lineRow(normalized.lineSources[index], normalized.lines[index], normalized.costSummary.lines[index].lineTotalMinor));
    }
    const csv = csvForRows(rows);
    if (csv.length > maxCsvLength) throw createSafeValidationError("CSV dosyası 5 MB sınırını aşıyor.");
    return Object.freeze({ status: "ready" as const, csv, diagnostics: Object.freeze([]) });
  } catch (error) {
    return blockedSerialization([safeThrownMessage(error, "Kenar bandı rulo maliyet özeti CSV olarak güvenli biçimde dışa aktarılamadı.")]);
  }
}

function parseCsvRecords(csv: string): string[][] {
  if (csv.length > maxCsvLength) throw createSafeValidationError("CSV dosyası 5 MB sınırını aşıyor.");
  const text = csv.charCodeAt(0) === 0xfeff ? csv.slice(1) : csv;
  const records: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let afterQuote = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
          afterQuote = true;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (afterQuote && char !== "," && char !== "\n" && char !== "\r") {
      throw createSafeValidationError("CSV tırnaklı alan sonrasında beklenmeyen karakter içeriyor.");
    }
    if (char === '"' && field === "" && !afterQuote) {
      inQuotes = true;
      continue;
    }
    if (char === '"') throw createSafeValidationError("CSV tırnak kullanımı geçersiz.");
    if (char === ",") {
      row.push(field);
      field = "";
      afterQuote = false;
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      records.push(row);
      row = [];
      field = "";
      afterQuote = false;
      if (records.length > maxRows + 2) throw createSafeValidationError("CSV satır sınırı aşılıyor.");
      continue;
    }
    field += char;
  }
  if (inQuotes) throw createSafeValidationError("CSV tırnaklı alan kapanmamış.");
  if (field.length > 0 || row.length > 0 || afterQuote) {
    row.push(field);
    records.push(row);
  }
  if (records.length > maxRows + 2) throw createSafeValidationError("CSV satır sınırı aşılıyor.");
  return records;
}

function cell(row: readonly string[], name: string): string {
  const index = columnIndex.get(name);
  if (index === undefined) throw createSafeValidationError("CSV sözleşme sütunu bulunamadı: " + name + ".");
  return row[index] ?? "";
}

function requireBlank(row: readonly string[], names: readonly string[], label: string): void {
  for (const name of names) if (cell(row, name) !== "") throw createSafeValidationError(label + " desteklenmeyen satır verisi içeriyor.");
}

function parseIntegerCell(value: string, label: string, minimum = 0): number {
  if (!/^(?:0|[1-9]\d*)$/.test(value)) throw createSafeValidationError(label + " tam sayı olmalıdır.");
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < minimum) throw createSafeValidationError(label + " güvenli tam sayı aralığında olmalıdır.");
  return number;
}

function parseMmCell(value: string, label: string, allowZero: boolean, maximum = Number.MAX_SAFE_INTEGER / 10): number {
  if (!/^(?:0|[1-9]\d*)(?:\.\d)?$/.test(value)) throw createSafeValidationError(label + " en fazla 0.1 mm hassasiyetinde sayı olmalıdır.");
  const number = Number(value);
  return validateMm(number, label, allowZero, maximum);
}

function parseJsonIds(value: string, label: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw createSafeValidationError(label + " JSON listesi geçerli değil.");
  }
  return validateSortedIds(parsed, label);
}

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
  }
  return value;
}

export function parseProjectEdgeBandingRollCostCsv(
  csvInput: unknown
): ProjectEdgeBandingRollCostCsvParseResult {
  try {
    if (typeof csvInput !== "string") throw createSafeValidationError("CSV içeriği metin olmalıdır.");
    const records = parseCsvRecords(csvInput);
    if (records.length < 2) throw createSafeValidationError("CSV başlık ve özet satırı içermelidir.");
    if (records[0].length !== columns.length || records[0].some((value, index) => value !== columns[index])) {
      throw createSafeValidationError("CSV başlık veya sütun sıralaması desteklenen v1 sözleşmasıyla uyuşmuyor.");
    }
    for (const [index, record] of records.entries()) {
      if (record.length !== columns.length) throw createSafeValidationError("CSV " + (index + 1) + ". satırı sütun sayısıyla uyuşmuyor.");
    }
    const first = records[1];
    if (cell(first, "format") !== PROJECT_EDGE_BANDING_ROLL_COST_CSV_FORMAT ||
        cell(first, "formatVersion") !== String(PROJECT_EDGE_BANDING_ROLL_COST_CSV_VERSION) ||
        cell(first, "rowType") !== "summary") {
      throw createSafeValidationError("CSV formatı, sürümü veya özet satırı desteklenmiyor.");
    }
    requireBlank(first, [
      "costLineId", "edgeBandingId", "description", "rollCount", "unit", "rollLengthMm",
      "purchasedLengthMm", "unitPriceMinor", "lineTotalMinor", "planSourceReference",
      "priceSourceReference", "partIds", "furnitureIds"
    ], "CSV özet satırı");
    const status = cell(first, "status");
    const requiredLineCount = parseIntegerCell(cell(first, "requiredLineCount"), "Gerekli satır sayısı");
    const pricedLineCount = parseIntegerCell(cell(first, "pricedLineCount"), "Fiyatlanan satır sayısı");
    const grandTotalMinor = parseIntegerCell(cell(first, "grandTotalMinor"), "Genel toplam");
    const lineRecords = records.slice(2);
    if (lineRecords.length > maxRows) throw createSafeValidationError("CSV rulo satırı 1.000 sınırını aşıyor.");
    if (status === "empty") {
      if (cell(first, "currencyCode") !== "" || requiredLineCount !== 0 || pricedLineCount !== 0 || grandTotalMinor !== 0 || lineRecords.length !== 0) {
        throw createSafeValidationError("Boş CSV özeti para birimi, satır, fiyat veya toplam içermemelidir.");
      }
      const emptySummary: ProjectEdgeBandingRollCostSummary = {
        status: "empty", currencyCode: null, requiredLineCount: 0, pricedLineCount: 0,
        missingRollSpecs: [], missingPrices: [], diagnostics: [], lineSources: [], costSummary: null
      };
      return Object.freeze({ status: "empty" as const, summary: deepFreeze(emptySummary), diagnostics: Object.freeze([]) });
    }
    if (status !== "ready") throw createSafeValidationError("CSV özet durumu yalnızca ready veya empty olabilir.");
    const currencyCode = requireCurrency(cell(first, "currencyCode"), "CSV para birimi");
    if (requiredLineCount < 1 || requiredLineCount > maxRows || pricedLineCount !== requiredLineCount || lineRecords.length !== requiredLineCount) {
      throw createSafeValidationError("CSV rulo satırları, gerekli ve fiyatlanan satır adetleriyle uyuşmalıdır.");
    }
    const lineSources: NormalizedLineSource[] = [];
    const inputs: ProjectCostLineInput[] = [];
    const declaredLineTotals: number[] = [];
    for (let index = 0; index < lineRecords.length; index += 1) {
      const row = lineRecords[index];
      if (cell(row, "format") !== PROJECT_EDGE_BANDING_ROLL_COST_CSV_FORMAT ||
          cell(row, "formatVersion") !== String(PROJECT_EDGE_BANDING_ROLL_COST_CSV_VERSION) ||
          cell(row, "rowType") !== "line") {
        throw createSafeValidationError("CSV rulo satırı formatı veya türü desteklenmiyor.");
      }
      requireBlank(row, ["status", "currencyCode", "requiredLineCount", "pricedLineCount", "grandTotalMinor"], "CSV rulo satırı");
      const label = "CSV rulo satırının " + (index + 1) + ". satırı";
      const edgeBandingId = requireIdentifier(cell(row, "edgeBandingId"), label + " katalog kimliği");
      if (index > 0 && compareText(lineSources[index - 1].edgeBandingId, edgeBandingId) >= 0) {
        throw createSafeValidationError("CSV rulo satırları katalog kimliğine göre sıralı ve benzersiz olmalıdır.");
      }
      const costLineId = requireIdentifier(cell(row, "costLineId"), label + " maliyet satırı kimliği");
      const expectedLineId = "edge-roll-" + String(index + 1).padStart(4, "0");
      if (costLineId !== expectedLineId) throw createSafeValidationError(label + " maliyet satırı kimliği sıralamayla uyuşmuyor.");
      const description = requireText(cell(row, "description"), label + " açıklaması", 240);
      if (description !== "Kenar bandı rulo satın alımı — " + edgeBandingId) throw createSafeValidationError(label + " açıklaması katalog kimliğiyle uyuşmuyor.");
      const rollCount = parseIntegerCell(cell(row, "rollCount"), label + " rulo adedi", 1);
      if (cell(row, "unit") !== "rulo") throw createSafeValidationError(label + " birimi rulo olmalıdır.");
      const rollLengthMm = parseMmCell(cell(row, "rollLengthMm"), label + " rulo uzunluğu", false, maxRollLengthMm);
      const purchasedLengthMm = parseMmCell(cell(row, "purchasedLengthMm"), label + " satın alınan uzunluk", false);
      const expectedPurchased = BigInt(Math.round(rollLengthMm * 10)) * BigInt(rollCount);
      if (expectedPurchased > BigInt(Number.MAX_SAFE_INTEGER) || Number(expectedPurchased) / 10 !== purchasedLengthMm) {
        throw createSafeValidationError(label + " rulo adedi ve satın alınan uzunluk tutarlı olmalıdır.");
      }
      const unitPriceMinor = parseIntegerCell(cell(row, "unitPriceMinor"), label + " birim fiyatı");
      const lineTotalMinor = parseIntegerCell(cell(row, "lineTotalMinor"), label + " satır tutarı");
      const planSourceReference = cell(row, "planSourceReference") === ""
        ? undefined : requireText(cell(row, "planSourceReference"), label + " plan kaynak referansı", 256);
      const priceSourceReference = cell(row, "priceSourceReference") === ""
        ? undefined : requireText(cell(row, "priceSourceReference"), label + " fiyat kaynak referansı", 256);
      const source: NormalizedLineSource = {
        costLineId, edgeBandingId, rollCount, rollLengthMm, purchasedLengthMm,
        partIds: parseJsonIds(cell(row, "partIds"), label + " Part ID'leri"),
        furnitureIds: parseJsonIds(cell(row, "furnitureIds"), label + " mobilya ID'leri"),
        ...(planSourceReference === undefined ? {} : { planSourceReference }),
        ...(priceSourceReference === undefined ? {} : { priceSourceReference })
      };
      lineSources.push(source);
      inputs.push({
        id: costLineId, category: "material", description, quantity: rollCount, unit: "rulo",
        unitPriceMinor, currencyCode,
        ...(priceSourceReference === undefined ? {} : { sourceReference: priceSourceReference })
      });
      declaredLineTotals.push(lineTotalMinor);
    }
    const costSummary = calculateProjectCostSummary(inputs);
    if (costSummary.status !== "ready" || costSummary.currencyCode !== currencyCode ||
        costSummary.lineCount !== requiredLineCount || costSummary.grandTotalMinor !== grandTotalMinor) {
      throw createSafeValidationError("CSV maliyet toplamı satırlardan yeniden hesaplanan değerle uyuşmuyor.");
    }
    for (let index = 0; index < costSummary.lines.length; index += 1) {
      if (costSummary.lines[index].lineTotalMinor !== declaredLineTotals[index]) {
        throw createSafeValidationError("CSV " + (index + 1) + ". satır tutarı yeniden hesaplanan değerle uyuşmuyor.");
      }
    }
    const summary: ProjectEdgeBandingRollCostSummary = {
      status: "ready", currencyCode, requiredLineCount, pricedLineCount,
      missingRollSpecs: [], missingPrices: [], diagnostics: [],
      lineSources, costSummary
    };
    return Object.freeze({ status: "ready" as const, summary: deepFreeze(summary), diagnostics: Object.freeze([]) });
  } catch (error) {
    return blockedParse(safeThrownMessage(error, "Kenar bandı rulo maliyet CSV içeriği güvenli biçimde okunamadı."));
  }
}
