import {
  calculateProjectCostSummary,
  PROJECT_COST_CATEGORIES,
  type ProjectCostLineInput,
  type ProjectCostSummary
} from "./projectCostSummary.ts";
import type { ProjectQuoteLineSource, ProjectQuoteSummary } from "./projectQuoteSummary.ts";
import { hasUtf8ByteLengthAtMost } from "./jsonUtf8ByteLimit.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

export const PROJECT_QUOTE_SUMMARY_FILE_TYPE = "mobilyacad-project-quote-summary" as const;
export const PROJECT_QUOTE_SUMMARY_FILE_UNITS = Object.freeze({
  currencyAmount: "minor",
  rollLengthMm: "mm",
  purchasedLengthMm: "mm"
} as const);

type ExportableProjectQuoteSummary = ProjectQuoteSummary & { status: "ready" | "empty" };

export interface ProjectQuoteSummaryFile {
  fileType: typeof PROJECT_QUOTE_SUMMARY_FILE_TYPE;
  schemaVersion: 1;
  units: typeof PROJECT_QUOTE_SUMMARY_FILE_UNITS;
  summary: ExportableProjectQuoteSummary;
}

export interface ProjectQuoteSummaryFileSerializationResult {
  status: "ready" | "empty" | "blocked";
  json: string | null;
  diagnostics: readonly string[];
}

export interface ProjectQuoteSummaryFileParseResult {
  status: "ready" | "empty" | "blocked";
  file: ProjectQuoteSummaryFile | null;
  summary: ExportableProjectQuoteSummary | null;
  diagnostics: readonly string[];
}

const envelopeKeys = new Set(["fileType", "schemaVersion", "units", "summary"]);
const unitKeys = new Set(["currencyAmount", "rollLengthMm", "purchasedLengthMm"]);
const summaryKeys = new Set([
  "status", "currencyCode", "requiredLineCount", "pricedLineCount",
  "missingPrices", "missingTariffs", "diagnostics", "lineSources", "costSummary"
]);
const costSummaryKeys = new Set([
  "status", "currencyCode", "lineCount", "lines", "categoryTotalsMinor", "grandTotalMinor"
]);
const costLineKeys = new Set([
  "id", "category", "description", "quantity", "unit", "unitPriceMinor",
  "currencyCode", "sourceReference", "edgeDirection", "lineTotalMinor"
]);
const lineSourceKeys = new Set([
  "costLineId", "sourceType", "sourceId", "tariffId", "sourcePartIds",
  "resourceType", "resourceId", "unit", "edgeDirection", "rollCount",
  "rollLengthMm", "purchasedLengthMm", "furnitureIds", "planSourceReference",
  "priceSourceReference", "hardwareId", "hardwareUnit", "hardwareFurnitureIds",
  "hardwareSourceReferences"
]);
const edgeDirections = ["top", "bottom", "left", "right"] as const;
const identifierPattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const currencyPattern = /^[A-Z]{3}$/;
const maxJsonLength = 5_000_000;
const maxLines = 10_000;
const maxPartIds = 10_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOwn(value: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function safeRecord(value: unknown, label: string): Record<string, unknown> {
  try {
    if (!isRecord(value)) throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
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

function requireIdentifier(value: unknown, label: string): string {
  const text = requireText(value, label, 64);
  if (!identifierPattern.test(text)) throw createSafeValidationError(label + " kimliği geçersiz.");
  return text;
}

function requireCurrency(value: unknown, label: string): string {
  const currency = requireText(value, label, 3);
  if (!currencyPattern.test(currency)) throw createSafeValidationError(label + " üç büyük harfli ISO benzeri kod olmalıdır.");
  return currency;
}

function requireSafeInteger(value: unknown, label: string, minimum = 0): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum) {
    throw createSafeValidationError(label + " en az " + minimum + " olan güvenli bir tam sayı olmalıdır.");
  }
  return value;
}

function requireFinite(value: unknown, label: string, minimum = 0): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < minimum) {
    throw createSafeValidationError(label + " sonlu ve en az " + minimum + " olmalıdır.");
  }
  return value;
}

function compareText(first: string, second: string): number {
  return first < second ? -1 : first > second ? 1 : 0;
}

function validateSortedTextArray(value: unknown, label: string, required: boolean): string[] {
  const dense = denseDataArray(value, label, maxPartIds);
  if (required && dense.length === 0) {
    throw createSafeValidationError(label + " boş olmayan ve " + maxPartIds + " sınırını aşmayan sıralı bir liste olmalıdır.");
  }
  const items: string[] = [];
  for (const [index, raw] of dense.entries()) {
    const item = requireText(raw, label + " " + (index + 1), 128);
    if (index > 0 && compareText(items[index - 1], item) >= 0) {
      throw createSafeValidationError(label + " sıralı ve benzersiz olmalıdır.");
    }
    items.push(item);
  }
  return items;
}

function roundToTenth(value: number): number {
  return Math.round((value + Number.EPSILON * 10) * 10) / 10;
}

function validateCostSummary(value: unknown, quoteCurrencyCode: string | null): ProjectCostSummary {
  const record = safeRecord(value, "Teklif maliyet özeti");
  requireExactKeys(record, costSummaryKeys, "Teklif maliyet özeti");
  if (record.status !== "ready" && record.status !== "empty") throw createSafeValidationError("Teklif maliyet özeti durumu desteklenmiyor.");
  const lineCount = requireSafeInteger(record.lineCount, "Teklif satır sayısı");
  if (lineCount > maxLines) throw createSafeValidationError("Teklif satır sayısı " + maxLines + " sınırını aşıyor.");
  const denseLines = denseDataArray(record.lines, "Teklif satır listesi", maxLines);
  if (denseLines.length !== lineCount) {
    throw createSafeValidationError("Teklif satır listesi satır sayısıyla uyuşmalıdır.");
  }
  const currencyCode = record.currencyCode === null ? null : requireCurrency(record.currencyCode, "Teklif para birimi");
  const categoryTotals = safeRecord(record.categoryTotalsMinor, "Teklif kategori toplamları");
  requireExactKeys(categoryTotals, new Set<string>(PROJECT_COST_CATEGORIES), "Teklif kategori toplamları");
  const categoryTotalsMinor: Record<string, number> = {};
  for (const category of PROJECT_COST_CATEGORIES) {
    categoryTotalsMinor[category] = requireSafeInteger(categoryTotals[category], category + " kategori toplamı");
  }
  const grandTotalMinor = requireSafeInteger(record.grandTotalMinor, "Teklif genel toplamı");
  const inputs: ProjectCostLineInput[] = [];
  const declaredLineTotals: number[] = [];
  for (const [index, rawLine] of denseLines.entries()) {
    const label = "Teklif satırının " + (index + 1) + ". satırı";
    const lineRecord = safeRecord(rawLine, label);
    requireExactKeys(lineRecord, costLineKeys, label);
    const input: ProjectCostLineInput = {
      id: requireIdentifier(lineRecord.id, label + " kimliği"),
      category: lineRecord.category as ProjectCostLineInput["category"],
      description: requireText(lineRecord.description, label + " açıklaması", 240),
      quantity: lineRecord.quantity as number,
      unit: requireText(lineRecord.unit, label + " birimi", 32),
      unitPriceMinor: lineRecord.unitPriceMinor as number,
      currencyCode: requireCurrency(lineRecord.currencyCode, label + " para birimi"),
      ...(hasOwn(lineRecord, "sourceReference") ? { sourceReference: requireText(lineRecord.sourceReference, label + " kaynak referansı", 256) } : {}),
      ...(hasOwn(lineRecord, "edgeDirection") ? { edgeDirection: lineRecord.edgeDirection as ProjectCostLineInput["edgeDirection"] } : {})
    };
    inputs.push(input);
    declaredLineTotals.push(requireSafeInteger(lineRecord.lineTotalMinor, label + " tutarı"));
  }

  const calculated = calculateProjectCostSummary(inputs);
  if (calculated.status !== record.status || calculated.lineCount !== lineCount || calculated.currencyCode !== currencyCode) {
    throw createSafeValidationError("Teklif maliyet özeti durumu, satır sayısı veya para birimi hesaplanan değerlerle uyuşmuyor.");
  }
  if (calculated.currencyCode !== quoteCurrencyCode) throw createSafeValidationError("Teklif ve maliyet özeti para birimleri uyuşmuyor.");
  if (calculated.grandTotalMinor !== grandTotalMinor) throw createSafeValidationError("Teklif genel toplamı satırlardan yeniden hesaplanan değerle uyuşmuyor.");
  for (const category of PROJECT_COST_CATEGORIES) {
    if (calculated.categoryTotalsMinor[category] !== categoryTotalsMinor[category]) {
      throw createSafeValidationError(category + " kategori toplamı satırlardan yeniden hesaplanan değerle uyuşmuyor.");
    }
  }
  for (let index = 0; index < calculated.lines.length; index += 1) {
    if (calculated.lines[index].lineTotalMinor !== declaredLineTotals[index]) {
      throw createSafeValidationError("Teklif " + (index + 1) + ". satır tutarı yeniden hesaplanan değerle uyuşmuyor.");
    }
  }
  if (record.status === "ready" && (lineCount === 0 || currencyCode === null)) {
    throw createSafeValidationError("Hazır teklif en az bir fiyatlı satır ve para birimi içermelidir.");
  }
  if (record.status === "empty" && (lineCount !== 0 || currencyCode !== null || grandTotalMinor !== 0)) {
    throw createSafeValidationError("Boş teklif sıfır satır, para birimi olmayan ve sıfır toplamlı olmalıdır.");
  }
  return calculated;
}

function validateLineSource(
  value: unknown,
  index: number,
  costLine: ProjectCostSummary["lines"][number]
): ProjectQuoteLineSource {
  const label = "Teklif kaynak eşlemesinin " + (index + 1) + ". satırı";
  const record = safeRecord(value, label);
  requireExactKeys(record, lineSourceKeys, label);
  const costLineId = requireIdentifier(record.costLineId, label + " maliyet satırı kimliği");
  if (costLineId !== costLine.id) throw createSafeValidationError(label + " maliyet satırı sıralaması/kimliği eşleşmiyor.");
  const sourceType = record.sourceType;
  if (sourceType !== "production-consumption" && sourceType !== "labor-operation" && sourceType !== "quote-adjustment") {
    throw createSafeValidationError(label + " kaynak türü desteklenmiyor.");
  }
  const sourceId = requireIdentifier(record.sourceId, label + " kaynak kimliği");
  const result: ProjectQuoteLineSource = { costLineId, sourceType, sourceId };
  const sourcePartIds = hasOwn(record, "sourcePartIds")
    ? validateSortedTextArray(record.sourcePartIds, label + " Part kimlikleri", false)
    : undefined;
  if (sourcePartIds !== undefined) result.sourcePartIds = sourcePartIds;

  if (sourceType === "labor-operation") {
    if (costLine.category !== "labor" && costLine.category !== "operation") throw createSafeValidationError(label + " işçilik/operasyon kategorisiyle uyuşmuyor.");
    result.tariffId = requireIdentifier(record.tariffId, label + " tarife kimliği");
  } else if (hasOwn(record, "tariffId")) {
    throw createSafeValidationError(label + " tarife kimliği yalnızca işçilik/operasyon kaynaklarında kullanılabilir.");
  }

  const hardwareFieldsPresent = ["hardwareId", "hardwareUnit", "hardwareFurnitureIds", "hardwareSourceReferences"]
    .some(key => hasOwn(record, key));
  if (hardwareFieldsPresent) {
    if (sourceType !== "production-consumption" || costLine.category !== "hardware") {
      throw createSafeValidationError(label + " donanım BOM kaynak metadata'sı yalnızca üretim tüketimi donanım satırında kullanılabilir.");
    }
    if (!hasOwn(record, "hardwareId") || !hasOwn(record, "hardwareUnit") || !hasOwn(record, "hardwareFurnitureIds")) {
      throw createSafeValidationError(label + " donanım BOM kaynak metadata'sı kimlik, birim ve mobilya kimliklerini birlikte gerektirir.");
    }
    result.hardwareId = requireIdentifier(record.hardwareId, label + " donanım kimliği");
    result.hardwareUnit = requireText(record.hardwareUnit, label + " donanım birimi", 32);
    result.hardwareFurnitureIds = validateSortedTextArray(record.hardwareFurnitureIds, label + " donanım mobilya kimlikleri", true);
    if (hasOwn(record, "hardwareSourceReferences")) {
      result.hardwareSourceReferences = validateSortedTextArray(record.hardwareSourceReferences, label + " donanım BOM kaynak referansları", false);
    }
  }

  const resourceFieldsPresent = ["resourceType", "resourceId", "unit", "edgeDirection"].some(key => hasOwn(record, key));
  const rollFieldsPresent = ["rollCount", "rollLengthMm", "purchasedLengthMm", "furnitureIds", "planSourceReference", "priceSourceReference"].some(key => hasOwn(record, key));
  if (hasOwn(record, "resourceType")) {
    if (sourceType !== "production-consumption" || costLine.category !== "material") {
      throw createSafeValidationError(label + " kaynak malzeme türü desteklenmiyor.");
    }
    if (record.resourceType !== "material" && record.resourceType !== "edge-banding") {
      throw createSafeValidationError(label + " kaynak malzeme türü desteklenmiyor.");
    }
    result.resourceType = record.resourceType;
    result.resourceId = requireIdentifier(record.resourceId, label + " malzeme kimliği");
    const unit = requireText(record.unit, label + " kaynak birimi", 32);
    result.unit = unit;
    if (record.resourceType === "material") {
      if (unit !== "m2" || costLine.unit !== "m2" || hasOwn(record, "edgeDirection") || rollFieldsPresent) {
        throw createSafeValidationError(label + " panel malzeme kaynağı m2 birimiyle, yön ve rulo metadata olmadan eşleşmelidir.");
      }
      if (sourcePartIds === undefined || sourcePartIds.length === 0) {
        throw createSafeValidationError(label + " panel malzeme kaynak Part kimlikleriyle eşleşmelidir.");
      }
    } else {
      if (hasOwn(record, "edgeDirection")) {
        if (!(edgeDirections as readonly unknown[]).includes(record.edgeDirection)) throw createSafeValidationError(label + " kenar yönü geçersiz.");
        if (unit === "rulo") throw createSafeValidationError(label + " rulo satın alımında kenar yönü kullanılmaz.");
        result.edgeDirection = record.edgeDirection as ProjectQuoteLineSource["edgeDirection"];
      }
      if (unit === "rulo") {
        const rollCount = requireSafeInteger(record.rollCount, label + " rulo adedi", 1);
        const rollLengthMm = requireFinite(record.rollLengthMm, label + " rulo uzunluğu (mm)", 0);
        const purchasedLengthMm = requireFinite(record.purchasedLengthMm, label + " satın alınan uzunluk (mm)", 0);
        if (rollLengthMm === 0 || purchasedLengthMm === 0) throw createSafeValidationError(label + " rulo uzunlukları sıfırdan büyük olmalıdır.");
        if (Math.abs(rollLengthMm * 10 - Math.round(rollLengthMm * 10)) > 1e-8 || Math.abs(purchasedLengthMm * 10 - Math.round(purchasedLengthMm * 10)) > 1e-8) {
          throw createSafeValidationError(label + " rulo uzunlukları 0,1 mm hassasiyetinde olmalıdır.");
        }
        if (!Number.isSafeInteger(costLine.quantity) || costLine.quantity !== rollCount) throw createSafeValidationError(label + " rulo adedi teklif satır miktarıyla uyuşmalıdır.");
        const expectedPurchasedLengthMm = roundToTenth(rollCount * rollLengthMm);
        if (!Number.isFinite(expectedPurchasedLengthMm) || expectedPurchasedLengthMm > Number.MAX_SAFE_INTEGER || Math.abs(purchasedLengthMm - expectedPurchasedLengthMm) > 1e-8) {
          throw createSafeValidationError(label + " satın alınan uzunluk rulo adedi ve uzunluğuyla uyuşmuyor.");
        }
        if (sourcePartIds === undefined || sourcePartIds.length === 0) throw createSafeValidationError(label + " rulo kaynağı Part kimlikleri içermelidir.");
        result.rollCount = rollCount;
        result.rollLengthMm = rollLengthMm;
        result.purchasedLengthMm = purchasedLengthMm;
        result.furnitureIds = validateSortedTextArray(record.furnitureIds, label + " mobilya kimlikleri", true);
        if (hasOwn(record, "planSourceReference")) result.planSourceReference = requireText(record.planSourceReference, label + " plan kaynak referansı", 256);
        if (hasOwn(record, "priceSourceReference")) result.priceSourceReference = requireText(record.priceSourceReference, label + " fiyat kaynak referansı", 256);
      } else {
        if (unit !== "mm" && unit !== "m") throw createSafeValidationError(label + " kenar bandı tüketim birimi mm veya m olmalıdır.");
        if (rollFieldsPresent) throw createSafeValidationError(label + " rulo metadata'sı yalnızca rulo biriminde kullanılmalıdır.");
      }
    }
  } else if (resourceFieldsPresent || rollFieldsPresent) {
    throw createSafeValidationError(label + " kaynak birim/metadata alanları kaynak türüyle birlikte kullanılmalıdır.");
  }

  if (sourceType === "production-consumption") {
    if (costLine.category !== "material" && costLine.category !== "hardware") throw createSafeValidationError(label + " üretim tüketim kategorisiyle uyuşmuyor.");
  } else if (sourceType === "quote-adjustment") {
    if (costLine.category !== "waste" && costLine.category !== "profit") throw createSafeValidationError(label + " fire/kâr kategorisiyle uyuşmuyor.");
    if (costLine.sourceReference === undefined) throw createSafeValidationError(label + " fire/kâr satırının kaynak referansı eksik.");
    if (sourcePartIds !== undefined || resourceFieldsPresent || rollFieldsPresent) throw createSafeValidationError(label + " fire/kâr kaynağı üretim metadata'sı içeremez.");
  }
  return result;
}

function validateQuoteSummary(value: unknown): ExportableProjectQuoteSummary {
  const record = safeRecord(value, "Teklif özeti");
  requireExactKeys(record, summaryKeys, "Teklif özeti");
  if (record.status !== "ready" && record.status !== "empty") throw createSafeValidationError("Yalnızca tamamlanmış veya boş teklif özeti dışa aktarılabilir.");
  const requiredLineCount = requireSafeInteger(record.requiredLineCount, "Gerekli teklif satır sayısı");
  const pricedLineCount = requireSafeInteger(record.pricedLineCount, "Fiyatlı teklif satır sayısı");
  if (requiredLineCount > maxLines || pricedLineCount > maxLines) throw createSafeValidationError("Teklif satır sayısı " + maxLines + " sınırını aşıyor.");
  if (denseDataArray(record.missingPrices, "Eksik malzeme fiyatı listesi", maxLines).length !== 0) throw createSafeValidationError("Tam teklif dışa aktarımı eksik malzeme fiyatı içeremez.");
  if (denseDataArray(record.missingTariffs, "Eksik tarife listesi", maxLines).length !== 0) throw createSafeValidationError("Tam teklif dışa aktarımı eksik tarife içeremez.");
  if (denseDataArray(record.diagnostics, "Teklif tanı listesi", maxLines).length !== 0) throw createSafeValidationError("Tam teklif dışa aktarımı tanı/uyarı içermemelidir.");
  const denseLineSources = denseDataArray(record.lineSources, "Teklif kaynak eşlemesi", maxLines);
  const currencyCode = record.currencyCode === null ? null : requireCurrency(record.currencyCode, "Teklif para birimi");
  if (record.status === "empty") {
    if (requiredLineCount !== 0 || pricedLineCount !== 0 || currencyCode !== null || record.costSummary !== null || denseLineSources.length !== 0) {
      throw createSafeValidationError("Boş teklif özeti sıfır satır, para birimi olmayan ve kaynak eşlemesi olmayan bir kayıt olmalıdır.");
    }
    return {
      status: "empty",
      currencyCode: null,
      requiredLineCount: 0,
      pricedLineCount: 0,
      missingPrices: [],
      missingTariffs: [],
      diagnostics: [],
      lineSources: [],
      costSummary: null
    };
  }
  if (currencyCode === null || requiredLineCount !== pricedLineCount || requiredLineCount === 0) {
    throw createSafeValidationError("Hazır teklif tüm satırları fiyatlandırılmış, sıfırdan büyük ve tek para birimli olmalıdır.");
  }
  const costSummary = validateCostSummary(record.costSummary, currencyCode);
  if (costSummary.status !== "ready" || costSummary.lineCount !== requiredLineCount || denseLineSources.length !== costSummary.lines.length) {
    throw createSafeValidationError("Hazır teklif kaynak eşlemesi ve maliyet satırları tam olmalıdır.");
  }
  const lineSources = denseLineSources.map((source, index) => validateLineSource(source, index, costSummary.lines[index]));
  return {
    status: "ready",
    currencyCode,
    requiredLineCount,
    pricedLineCount,
    missingPrices: [],
    missingTariffs: [],
    diagnostics: [],
    lineSources,
    costSummary
  };
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
  }
  return value;
}

function blockedSerialization(message: string): ProjectQuoteSummaryFileSerializationResult {
  return Object.freeze({ status: "blocked" as const, json: null, diagnostics: Object.freeze([message]) });
}

function blockedParse(message: string): ProjectQuoteSummaryFileParseResult {
  return Object.freeze({ status: "blocked" as const, file: null, summary: null, diagnostics: Object.freeze([message]) });
}

/** Exports only a complete, recomputable quote; incomplete/blocked totals never produce JSON. */
export function serializeProjectQuoteSummaryFile(value: unknown): ProjectQuoteSummaryFileSerializationResult {
  try {
    const summary = validateQuoteSummary(value);
    const file: ProjectQuoteSummaryFile = {
      fileType: PROJECT_QUOTE_SUMMARY_FILE_TYPE,
      schemaVersion: 1,
      units: PROJECT_QUOTE_SUMMARY_FILE_UNITS,
      summary
    };
    const json = JSON.stringify(file);
    if (json.length > maxJsonLength || !hasUtf8ByteLengthAtMost(json, maxJsonLength)) throw createSafeValidationError("Teklif JSON dosyası 5 MB sınırını aşıyor.");
    return Object.freeze({ status: summary.status, json, diagnostics: Object.freeze([]) });
  } catch (error) {
    return blockedSerialization(safeThrownMessage(error, "Teklif JSON dışa aktarımı güvenli biçimde tamamlanamadı."));
  }
}

/** Parses strict quote-summary JSON v1 and recomputes every monetary total before returning data. */
export function parseProjectQuoteSummaryFile(jsonValue: unknown): ProjectQuoteSummaryFileParseResult {
  if (typeof jsonValue !== "string") return blockedParse("Teklif dosyası JSON metni olmalıdır.");
  if (jsonValue.length > maxJsonLength || !hasUtf8ByteLengthAtMost(jsonValue, maxJsonLength)) return blockedParse("Teklif JSON dosyası 5 MB sınırını aşıyor.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonValue) as unknown;
  } catch {
    return blockedParse("Teklif dosyası geçerli JSON içermiyor.");
  }
  if (!isRecord(parsed)) return blockedParse("Teklif dosya zarfı geçerli bir nesne olmalıdır.");
  try {
    const envelope = safeRecord(parsed, "Teklif dosyası");
    requireExactKeys(envelope, envelopeKeys, "Teklif dosyası");
    if (envelope.fileType !== PROJECT_QUOTE_SUMMARY_FILE_TYPE) throw createSafeValidationError("Dosya türü MobilyaCAD proje teklif özeti değildir.");
    if (envelope.schemaVersion !== 1) throw createSafeValidationError("Desteklenmeyen proje teklif JSON sürümü.");
    if (!isRecord(envelope.units)) throw createSafeValidationError("Teklif JSON birim zarfı geçerli değildir.");
    const units = safeRecord(envelope.units, "Teklif JSON birimleri");
    requireExactKeys(units, unitKeys, "Teklif JSON birimleri");
    if (
      units.currencyAmount !== PROJECT_QUOTE_SUMMARY_FILE_UNITS.currencyAmount ||
      units.rollLengthMm !== PROJECT_QUOTE_SUMMARY_FILE_UNITS.rollLengthMm ||
      units.purchasedLengthMm !== PROJECT_QUOTE_SUMMARY_FILE_UNITS.purchasedLengthMm
    ) throw createSafeValidationError("Teklif JSON birimleri desteklenen v1 sözleşmesiyle uyuşmuyor.");
    const summary = validateQuoteSummary(envelope.summary);
    const file = deepFreeze({
      fileType: PROJECT_QUOTE_SUMMARY_FILE_TYPE,
      schemaVersion: 1 as const,
      units: PROJECT_QUOTE_SUMMARY_FILE_UNITS,
      summary
    });
    return Object.freeze({ status: summary.status, file, summary, diagnostics: Object.freeze([]) });
  } catch (error) {
    return blockedParse(safeThrownMessage(error, "Teklif JSON dosyası güvenli biçimde doğrulanamadı."));
  }
}
