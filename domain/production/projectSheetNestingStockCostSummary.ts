import {
  calculateProjectSheetCutPlanAreaSummary
} from "./projectSheetCutPlanAreaSummary.ts";
import { calculateProjectCostLineTotalMinor } from "./projectCostSummary.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

export interface ProjectSheetNestingStockCostPrice {
  groupId: string;
  materialId: string;
  thicknessMm: number;
  pricePerSheetMinor: number;
  currencyCode: string;
  sourceReference?: string;
}

export interface ProjectSheetNestingStockCostGroup {
  groupId: string;
  materialId: string;
  thicknessMm: number;
  sourcePartIds: string[];
  sheetCount: number;
  pricePerSheetMinor: number;
  stockSheetCostMinor: number;
  currencyCode: string;
  sourceReference?: string;
}

export interface ProjectSheetNestingStockCostSummary {
  schemaVersion: 1;
  groupCount: number;
  currencyCode: string | null;
  totals: {
    sheetCount: number;
    stockSheetPurchaseCostMinor: number;
  };
  groups: ProjectSheetNestingStockCostGroup[];
}

export type ProjectSheetNestingStockCostSummaryReport =
  | {
      schemaVersion: 1;
      status: "ready" | "empty";
      result: ProjectSheetNestingStockCostSummary;
      diagnostics: [];
    }
  | {
      schemaVersion: 1;
      status: "blocked";
      result: null;
      diagnostics: string[];
    };

type RecordValue = Record<string, unknown>;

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

const REQUEST_KEYS = new Set(["schemaVersion", "areaSummaryRequest", "sheetPrices"]);
const PRICE_KEYS = new Set([
  "groupId",
  "materialId",
  "thicknessMm",
  "pricePerSheetMinor",
  "currencyCode",
  "sourceReference"
]);
const MAX_STOCK_COST_LIST_ITEMS = 100_000;
const MAX_STOCK_COST_RECORD_KEYS = 100_000;

function copyDataRecord(
  value: RecordValue,
  label: string,
  allowedKeys?: ReadonlySet<string>
): RecordValue {
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length > MAX_STOCK_COST_RECORD_KEYS) {
      throw createSafeValidationError(label + " alanları güvenli biçimde incelenemedi.");
    }
    const copy = Object.create(null) as RecordValue;
    for (const key of keys) {
      if (typeof key !== "string") {
        throw createSafeValidationError(label + " alanları yalnızca metin anahtarı içermelidir.");
      }
      if (allowedKeys !== undefined && !allowedKeys.has(key)) {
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

function copyDenseValueList(value: unknown, label: string, maximum: number): unknown[] {
  try {
    if (!Array.isArray(value)) {
      throw createSafeValidationError(label + " bir liste olmalıdır.");
    }
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw createSafeValidationError(label + " standart bir liste olmalıdır.");
    }
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
    if (
      typeof length !== "number" ||
      !Number.isSafeInteger(length) ||
      length < 0 ||
      length > maximum
    ) {
      throw createSafeValidationError(label + " bir liste olmalıdır ve " + maximum + " kaydı aşmamalıdır.");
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
    const copied: unknown[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError(label + " boş veya erişimci öğe taşıyamaz; own enumerable data property olmalıdır.");
      }
      copied.push(descriptor.value);
    }
    return copied;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function text(value: unknown, label: string, maxLength = 240): string {
  if (
    typeof value !== "string" ||
    value.trim() === "" ||
    value.trim() !== value ||
    value.length > maxLength
  ) {
    throw createSafeValidationError(label + " boş olmayan, kenar boşluğu içermeyen ve en fazla " + maxLength + " karakterlik metin olmalıdır.");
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

function deepFreeze<T>(value: T): T {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value as Record<string, unknown>)) {
      deepFreeze(child);
    }
  }
  return value;
}

function blocked(diagnostics: string[]): ProjectSheetNestingStockCostSummaryReport {
  return deepFreeze({ schemaVersion: 1 as const, status: "blocked" as const, result: null, diagnostics });
}

function empty(): ProjectSheetNestingStockCostSummaryReport {
  return deepFreeze({
    schemaVersion: 1 as const,
    status: "empty" as const,
    result: {
      schemaVersion: 1 as const,
      groupCount: 0,
      currencyCode: null,
      totals: { sheetCount: 0, stockSheetPurchaseCostMinor: 0 },
      groups: []
    },
    diagnostics: [] as []
  });
}

/**
 * Calculates stock-sheet purchase cost from a freshly validated project cut-plan
 * area summary. Every material/thickness group must have one explicit sheet
 * price. Prices are supplied in integer minor currency units; no waste, yield,
 * supplier price or net-consumption quote cost is inferred.
 */
export function calculateProjectSheetNestingStockCostSummary(
  value: unknown
): ProjectSheetNestingStockCostSummaryReport {
  try {
    const rawRequest = copyDataRecord(
      record(value, "Proje levha satın alma maliyeti isteği"),
      "Proje levha satın alma maliyeti isteği",
      REQUEST_KEYS
    );
    if (rawRequest.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen proje levha satın alma maliyeti şema sürümü.");
    }
    const rawSheetPrices = copyDenseValueList(
      rawRequest.sheetPrices,
      "Levha fiyat tanımları",
      MAX_STOCK_COST_LIST_ITEMS
    );
    const sheetPrices = rawSheetPrices.map((rawPrice, index) => {
      const priceLabel = "Levha fiyat tanımının " + (index + 1) + ". kaydı";
      return copyDataRecord(record(rawPrice, priceLabel), "Levha fiyat tanımı", PRICE_KEYS);
    });

    const areaReport = calculateProjectSheetCutPlanAreaSummary(rawRequest.areaSummaryRequest);
    if (areaReport.status === "blocked" || areaReport.result === null) {
      return blocked(areaReport.diagnostics.length > 0
        ? areaReport.diagnostics
        : ["Proje kesim planı alan özeti doğrulanamadı."]);
    }
    if (areaReport.status === "empty") {
      if (sheetPrices.length !== 0) {
        throw createSafeValidationError("Boş kesim planı için kullanılmayan levha fiyat tanımı sağlanamaz.");
      }
      return empty();
    }

    const areaSummary = areaReport.result;
    if (areaSummary.groupCount !== areaSummary.groups.length || areaSummary.groups.length === 0) {
      throw createSafeValidationError("Ready kesim planı alan özeti geçerli malzeme/kalınlık grupları içermelidir.");
    }

    const groups = areaSummary.groups.map((group, index) => {
      const materialId = text(group.materialId, (index + 1) + ". alan grubu malzeme kimliği");
      const thickness = normalizeThickness(group.thicknessMm, materialId + " alan grubu kalınlığı");
      const expectedGroupId = JSON.stringify([materialId, thickness.ticks]);
      if (group.groupId !== expectedGroupId) {
        throw createSafeValidationError(materialId + " alan grubu kimliği malzeme/kalınlıkla tutarlı değil.");
      }
      const sheetCount = group.areaSummary.sheetCount;
      if (!Number.isSafeInteger(sheetCount) || sheetCount <= 0) {
        throw createSafeValidationError(expectedGroupId + " doğrulanmış levha adedi pozitif güvenli bir tam sayı olmalıdır.");
      }
      if (!Array.isArray(group.sourcePartIds) || group.sourcePartIds.length === 0) {
        throw createSafeValidationError(expectedGroupId + " kaynak Part kimlikleri boş olamaz.");
      }
      const sourcePartIds = group.sourcePartIds.map((id, partIndex) =>
        text(id, expectedGroupId + " " + (partIndex + 1) + ". kaynak Part ID")
      );
      return { groupId: expectedGroupId, materialId, thicknessMm: thickness.mm, sourcePartIds, sheetCount };
    });

    const groupsById = new Map(groups.map((group) => [group.groupId, group]));
    const pricesById = new Map<string, ProjectSheetNestingStockCostPrice>();
    let currencyCode: string | null = null;

    for (let index = 0; index < sheetPrices.length; index += 1) {
      const price = sheetPrices[index];
      const groupId = text(price.groupId, "Levha fiyat grup kimliği");
      const group = groupsById.get(groupId);
      if (group === undefined) {
        throw createSafeValidationError("Kesim planında bulunmayan veya kullanılmayan levha fiyat grup kimliği: " + groupId + ".");
      }
      if (pricesById.has(groupId)) {
        throw createSafeValidationError("Yinelenen levha fiyat grup kimliği: " + groupId + ".");
      }

      const materialId = text(price.materialId, groupId + " fiyat malzeme kimliği");
      if (materialId !== group.materialId) {
        throw createSafeValidationError(groupId + " fiyat malzeme kimliği kesim planı grubuyla eşleşmiyor.");
      }
      const thickness = normalizeThickness(price.thicknessMm, groupId + " fiyat kalınlığı");
      if (thickness.ticks !== Math.round(group.thicknessMm * 10)) {
        throw createSafeValidationError(groupId + " fiyat kalınlığı kesim planı grubuyla eşleşmiyor.");
      }
      if (
        typeof price.pricePerSheetMinor !== "number" ||
        !Number.isSafeInteger(price.pricePerSheetMinor) ||
        price.pricePerSheetMinor < 0
      ) {
        throw createSafeValidationError(groupId + " levha birim fiyatı negatif olmayan güvenli bir tam sayı minor-unit olmalıdır.");
      }
      const lineCurrency = text(price.currencyCode, groupId + " fiyat para birimi", 3);
      if (!/^[A-Z]{3}$/.test(lineCurrency)) {
        throw createSafeValidationError(groupId + " para birimi kodu üç büyük harf olmalıdır.");
      }
      if (currencyCode !== null && currencyCode !== lineCurrency) {
        throw createSafeValidationError("Levha satın alma maliyetinde farklı para birimleri birlikte kullanılamaz.");
      }
      currencyCode = lineCurrency;
      const sourceReference = price.sourceReference === undefined
        ? undefined
        : text(price.sourceReference, groupId + " fiyat kaynak referansı");
      pricesById.set(groupId, {
        groupId,
        materialId,
        thicknessMm: thickness.mm,
        pricePerSheetMinor: price.pricePerSheetMinor,
        currencyCode: lineCurrency,
        ...(sourceReference === undefined ? {} : { sourceReference })
      });
    }

    for (const group of groups) {
      if (!pricesById.has(group.groupId)) {
        throw createSafeValidationError(group.groupId + " grubu için açık levha fiyat tanımı eksik.");
      }
    }

    let totalSheetCount = 0;
    let totalCostMinor = 0n;
    const resultGroups: ProjectSheetNestingStockCostGroup[] = [];
    for (const group of groups) {
      const price = pricesById.get(group.groupId);
      if (price === undefined) {
        throw createSafeValidationError(group.groupId + " grubu için levha fiyatı bulunamadı.");
      }
      totalSheetCount += group.sheetCount;
      if (!Number.isSafeInteger(totalSheetCount)) {
        throw createSafeValidationError("Proje toplam levha adedi güvenli tam sayı aralığını aşıyor.");
      }
      const stockSheetCostMinor = calculateProjectCostLineTotalMinor(
        group.sheetCount,
        price.pricePerSheetMinor,
        group.groupId + " levha satın alma maliyeti"
      );
      totalCostMinor += BigInt(stockSheetCostMinor);
      if (totalCostMinor > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw createSafeValidationError("Proje toplam levha satın alma maliyeti güvenli tam sayı aralığını aşıyor.");
      }
      resultGroups.push({
        groupId: group.groupId,
        materialId: group.materialId,
        thicknessMm: group.thicknessMm,
        sourcePartIds: [...group.sourcePartIds],
        sheetCount: group.sheetCount,
        pricePerSheetMinor: price.pricePerSheetMinor,
        stockSheetCostMinor,
        currencyCode: price.currencyCode,
        ...(price.sourceReference === undefined ? {} : { sourceReference: price.sourceReference })
      });
    }

    return deepFreeze({
      schemaVersion: 1 as const,
      status: "ready" as const,
      result: {
        schemaVersion: 1 as const,
        groupCount: resultGroups.length,
        currencyCode,
        totals: {
          sheetCount: totalSheetCount,
          stockSheetPurchaseCostMinor: Number(totalCostMinor)
        },
        groups: resultGroups
      },
      diagnostics: [] as []
    });
  } catch (error) {
    return blocked([safeThrownMessage(error, "Proje levha satın alma maliyeti güvenli biçimde doğrulanamadı.")]);
  }
}
