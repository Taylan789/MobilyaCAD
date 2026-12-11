import {
  calculateProjectQuoteSummary,
  type ProjectQuoteEdgeBandingRollOptions,
  type ProjectQuoteSummary
} from "./projectQuoteSummary.ts";
import {
  calculateProjectQuoteWithMaterialCostBasis,
  type ProjectMaterialCostBasis,
  type ProjectQuoteMaterialCostBasisSummary
} from "./projectMaterialCostBasis.ts";
import type { ProjectCostCategoryTotals } from "./projectCostSummary.ts";
import {
  calculateProjectMaterialYieldSummary,
  type ProjectMaterialYieldInput,
  type ProjectMaterialYieldSummary
} from "./projectMaterialYield.ts";
import { readProjectEdgeBandingRollPricingFromProjectFile } from "./projectEdgeBandingRollPricingProjectFile.ts";
import {
  calculateProjectMaterialConsumptionSummary,
  type ProjectMaterialConsumptionSummary
} from "./projectMaterialSummary.ts";
import { reconcileProjectMaterialYieldSummaryWithConsumption } from "./projectMaterialYieldFile.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

export interface ProjectQuoteCatalogVersionInput {
  catalogId: string;
  version: string;
  effectiveFrom: string;
  effectiveTo?: string;
}

type DeepReadonly<T> =
  T extends readonly (infer U)[]
    ? readonly DeepReadonly<U>[]
    : T extends object
      ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
      : T;

export interface ProjectQuoteStockSheetGroupSnapshot {
  groupId: string;
  materialId: string;
  thicknessMm: number;
  sourcePartIds: readonly string[];
  sheetCount: number;
  pricePerSheetMinor: number;
  stockSheetCostMinor: number;
  currencyCode: string;
  sourceReference?: string;
}

export interface ProjectQuoteMaterialYieldSnapshot {
  /** v1 is the legacy summary; v2 also persists aggregate Part quantity provenance. */
  schemaVersion: 1 | 2;
  inputs: readonly DeepReadonly<ProjectMaterialYieldInput>[];
  summary: DeepReadonly<ProjectMaterialYieldSummary>;
}

export interface ProjectQuoteMaterialCostBasisSnapshot {
  /** v1 is legacy net consumption; v2 adds stock-sheet Part coverage; v3 stores explicit yield assumptions. */
  schemaVersion: 1 | 2 | 3;
  basis: ProjectMaterialCostBasis;
  currencyCode: string;
  panelMaterialCostMinor: number;
  edgeBandingCostMinor: number;
  materialCategoryTotalMinor: number;
  categoryTotalsMinor: DeepReadonly<ProjectCostCategoryTotals>;
  grandTotalMinor: number;
  materialSourceCount: number;
  stockSheetGroups: readonly DeepReadonly<ProjectQuoteStockSheetGroupSnapshot>[];
  /** Sorted unique union of all stock-sheet group Part IDs; present only in basis schema v2. */
  sourcePartIds?: readonly string[];
  /** Explicit yield inputs and the exact net/gross/waste summary used by schema v3. */
  materialYield?: DeepReadonly<ProjectQuoteMaterialYieldSnapshot>;
}

export interface ProjectQuotePricingSnapshot {
  /** v1 is the legacy line-only shape; v2 adds a validated material-cost basis. */
  schemaVersion: 1 | 2;
  quotedOn: string;
  consumptionPriceList: DeepReadonly<ProjectQuoteCatalogVersionInput> | null;
  laborOperationTariffList: DeepReadonly<ProjectQuoteCatalogVersionInput> | null;
  quoteSummary: DeepReadonly<ProjectQuoteSummary>;
  materialCostBasis?: DeepReadonly<ProjectQuoteMaterialCostBasisSnapshot>;
}

export interface ProjectQuoteMaterialCostBasisInput {
  basis: ProjectMaterialCostBasis;
  stockSheetPurchaseReport?: unknown;
  /** Opt-in only for net-consumption; absent preserves legacy net-area quote pricing. */
  materialYieldInputs?: unknown;
}

export interface ProjectQuotePricingSnapshotInput {
  quotedOn: string;
  productionReport: unknown;
  consumptionPriceTable: unknown;
  workItems: unknown;
  tariffTable: unknown;
  consumptionPriceList?: ProjectQuoteCatalogVersionInput | null;
  laborOperationTariffList?: ProjectQuoteCatalogVersionInput | null;
  quoteAdjustments?: unknown;
  edgeBandingPricingMode?: "length" | "roll";
  edgeBandingRollSpecs?: unknown;
  edgeBandingRollPriceTable?: unknown;
  /** Uses the v2 envelope's saved roll inputs only when roll mode is explicitly selected. */
  projectFile?: unknown;
  materialCostBasis?: ProjectQuoteMaterialCostBasisInput;
}

export interface ProjectQuotePricingSnapshotResult {
  status: ProjectQuoteSummary["status"];
  quoteSummary: DeepReadonly<ProjectQuoteSummary> | null;
  snapshot: DeepReadonly<ProjectQuotePricingSnapshot> | null;
  diagnostics: readonly string[];
}

const inputKeys = new Set([
  "quotedOn",
  "productionReport",
  "consumptionPriceTable",
  "workItems",
  "tariffTable",
  "consumptionPriceList",
  "laborOperationTariffList",
  "quoteAdjustments",
  "edgeBandingPricingMode",
  "edgeBandingRollSpecs",
  "edgeBandingRollPriceTable",
  "projectFile",
  "materialCostBasis"
]);
const materialCostBasisInputKeys = new Set(["basis", "stockSheetPurchaseReport", "materialYieldInputs"]);
const catalogVersionKeys = new Set([
  "catalogId",
  "version",
  "effectiveFrom",
  "effectiveTo"
]);
const catalogIdPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  try {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  } catch {
    return false;
  }
}

function copyOwnEnumerableDataRecord(
  value: unknown,
  label: string,
  allowedKeys: ReadonlySet<string>,
  invalidMessage = label + " geçerli bir nesne olmalıdır."
): Record<string, unknown> {
  // DOM-448: classify under an explicit guard so opaque reflection failures
  // (revoked Proxies, whose raw Array.isArray throws) surface the registered
  // label diagnostic instead of the dense non-record diagnostic, while dense
  // non-record inputs keep invalidMessage (DOM-442..447 pattern).
  let valueIsRecord: boolean;
  try {
    valueIsRecord = typeof value === "object" && value !== null && !Array.isArray(value);
  } catch {
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
  if (!valueIsRecord) throw createSafeValidationError(invalidMessage);
  const record = value as Record<string, unknown>;

  try {
    const prototype = Object.getPrototypeOf(record);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
    }

    const copy = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(record)) {
      if (typeof key !== "string") {
        throw createSafeValidationError(label + " sembol anahtarı içeremez.");
      }
      if (!allowedKeys.has(key)) {
        throw createSafeValidationError(label + " desteklenmeyen alan içeriyor: " + key + ".");
      }

      const descriptor = Object.getOwnPropertyDescriptor(record, key);
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError(label + " own enumerable data property içermelidir.");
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
    if (safeThrownMessage(error, "") !== "") throw error;
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function requireText(value: unknown, label: string, maxLength: number): string {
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

function requireDateOnly(value: unknown, label: string): string {
  if (typeof value !== "string" || !datePattern.test(value) || value.startsWith("0000-")) {
    throw createSafeValidationError(label + " YYYY-MM-DD biçiminde geçerli bir takvim tarihi olmalıdır.");
  }
  const parsed = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw createSafeValidationError(label + " geçerli bir takvim tarihi olmalıdır.");
  }
  return value;
}

function validateCatalogVersion(
  value: unknown,
  label: string,
  quotedOn: string
): ProjectQuoteCatalogVersionInput {
  const catalog = copyOwnEnumerableDataRecord(
    value,
    label,
    catalogVersionKeys,
    label + " katalog sürümü nesnesi olmalıdır."
  );

  const catalogId = requireText(catalog.catalogId, label + " katalog kimliği", 128);
  if (!catalogIdPattern.test(catalogId)) {
    throw createSafeValidationError(label + " katalog kimliği geçersiz.");
  }
  const version = requireText(catalog.version, label + " sürümü", 64);
  const effectiveFrom = requireDateOnly(catalog.effectiveFrom, label + " başlangıç tarihi");
  const effectiveTo = catalog.effectiveTo === undefined
    ? undefined
    : requireDateOnly(catalog.effectiveTo, label + " bitiş tarihi");

  if (effectiveTo !== undefined && effectiveTo < effectiveFrom) {
    throw createSafeValidationError(label + " bitiş tarihi başlangıç tarihinden önce olamaz.");
  }
  if (quotedOn < effectiveFrom || (effectiveTo !== undefined && quotedOn > effectiveTo)) {
    throw createSafeValidationError(label + " sürümü teklif tarihinde geçerli değildir.");
  }

  return {
    catalogId,
    version,
    effectiveFrom,
    ...(effectiveTo === undefined ? {} : { effectiveTo })
  };
}

function deepFreeze<T>(value: T): DeepReadonly<T> {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    for (const child of Object.values(value as unknown as Record<string, unknown>)) {
      deepFreeze(child);
    }
    Object.freeze(value);
  }
  return value as DeepReadonly<T>;
}


const boundedQuoteInputMaxDepth = 64;
const boundedQuoteInputMaxNodes = 250000;
const boundedQuoteInputMaxBytes = 16 * 1024 * 1024;

type BoundedQuoteInputBudget = {
  visitedNodes: number;
  stringCodeUnits: number;
};

/**
 * Copies untrusted quote source data before downstream calculators inspect it.
 * Only JSON-like values, plain/null-prototype records and dense standard arrays
 * are accepted. Accessors, custom prototypes, cycles and reflection failures fail closed.
 */
function copyBoundedJsonValue(
  value: unknown,
  label: string,
  budget: BoundedQuoteInputBudget = { visitedNodes: 0, stringCodeUnits: 0 }
): unknown {
  const ancestors = new WeakSet<object>();

  function copy(current: unknown, depth: number): unknown {
    budget.visitedNodes += 1;
    if (budget.visitedNodes > boundedQuoteInputMaxNodes) {
      throw createSafeValidationError(label + " düğüm sayısı sınırını aşıyor.");
    }

    if (current === null || current === undefined || typeof current === "boolean") return current;
    if (typeof current === "string") {
      budget.stringCodeUnits += current.length;
      if (budget.stringCodeUnits > boundedQuoteInputMaxBytes) {
        throw createSafeValidationError(label + " metin boyutu sınırını aşıyor.");
      }
      return current;
    }
    if (typeof current === "number") {
      if (!Number.isFinite(current)) throw createSafeValidationError(label + " sonlu olmayan sayı içeremez.");
      return current;
    }
    if (typeof current !== "object") {
      throw createSafeValidationError(label + " yalnızca JSON uyumlu veri içerebilir.");
    }
    if (depth > boundedQuoteInputMaxDepth) {
      throw createSafeValidationError(label + " iç içe nesne/dizi derinliği sınırını aşıyor.");
    }
    if (ancestors.has(current)) {
      throw createSafeValidationError(label + " döngüsel referans içeremez.");
    }

    ancestors.add(current);
    try {
      if (Array.isArray(current)) {
        if (Object.getPrototypeOf(current) !== Array.prototype) {
          throw createSafeValidationError(label + " dizileri özel prototype içeremez.");
        }
        const lengthDescriptor = Object.getOwnPropertyDescriptor(current, "length");
        const arrayLength = lengthDescriptor && "value" in lengthDescriptor
          ? lengthDescriptor.value
          : undefined;
        if (
          typeof arrayLength !== "number" ||
          !Number.isSafeInteger(arrayLength) ||
          arrayLength < 0 ||
          arrayLength > boundedQuoteInputMaxNodes
        ) {
          throw createSafeValidationError(label + " dizi uzunluğu geçersiz veya sınır dışı.");
        }

        const keys = Reflect.ownKeys(current);
        if (keys.length !== arrayLength + 1) {
          throw createSafeValidationError(label + " dizileri yoğun ve ek özelliksiz olmalıdır.");
        }
        for (const key of keys) {
          if (key === "length") continue;
          if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= arrayLength) {
            throw createSafeValidationError(label + " dizileri yalnızca sıralı indeks içerebilir.");
          }
        }

        const copied = new Array<unknown>(arrayLength);
        for (let index = 0; index < arrayLength; index += 1) {
          const descriptor = Object.getOwnPropertyDescriptor(current, String(index));
          if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
            throw createSafeValidationError(label + " dizileri own enumerable data property içermelidir.");
          }
          copied[index] = copy(descriptor.value, depth + 1);
        }
        return copied;
      }

      const prototype = Object.getPrototypeOf(current);
      if (prototype !== Object.prototype && prototype !== null) {
        throw createSafeValidationError(label + " düz JSON nesnelerinden oluşmalıdır.");
      }

      const copied = Object.create(null) as Record<string, unknown>;
      for (const key of Reflect.ownKeys(current)) {
        if (typeof key !== "string") {
          throw createSafeValidationError(label + " sembol anahtarı içeremez.");
        }
        budget.stringCodeUnits += key.length;
        if (budget.stringCodeUnits > boundedQuoteInputMaxBytes) {
          throw createSafeValidationError(label + " metin boyutu sınırını aşıyor.");
        }
        const descriptor = Object.getOwnPropertyDescriptor(current, key);
        if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
          throw createSafeValidationError(label + " own enumerable data property içermelidir.");
        }
        Object.defineProperty(copied, key, {
          value: copy(descriptor.value, depth + 1),
          enumerable: true,
          configurable: true,
          writable: true
        });
      }
      return copied;
    } finally {
      ancestors.delete(current);
    }
  }

  // DOM-448: opaque reflection failures (revoked/throwing-trap Proxies at any
  // depth) surface this field's registered label diagnostic instead of
  // collapsing to the whole-entry generic; registered copy diagnostics
  // (accessor/sparse/class/cyclic inputs) pass through unchanged.
  try {
    return copy(value, 1);
  } catch (error) {
    if (safeThrownMessage(error, "") !== "") throw error;
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function assertBoundedQuoteInputBytes(value: unknown, label: string): void {
  const serialized = JSON.stringify(value);
  if (
    typeof serialized !== "string" ||
    new TextEncoder().encode(serialized).byteLength > boundedQuoteInputMaxBytes
  ) {
    throw createSafeValidationError(label + " UTF-8 boyut sınırını aşıyor.");
  }
}

function copyBoundedStockSheetReport(value: unknown): unknown {
  const label = "Levha satın alma raporu";
  const copied = copyBoundedJsonValue(value, label);
  if (!isRecord(copied)) {
    throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
  }
  assertBoundedQuoteInputBytes(copied, label);
  return copied;
}

const quoteSourceFields = [
  { key: "productionReport", label: "Teklif üretim raporu" },
  { key: "consumptionPriceTable", label: "Teklif tüketim fiyat tablosu" },
  { key: "workItems", label: "Teklif işçilik/operasyon satırları" },
  { key: "tariffTable", label: "Teklif tarife tablosu" }
] as const;

/** Shares one resource budget across all four public quote source inputs. */
function copyBoundedQuoteSources(input: Record<string, unknown>): void {
  const budget: BoundedQuoteInputBudget = { visitedNodes: 0, stringCodeUnits: 0 };
  const copied = Object.create(null) as Record<string, unknown>;
  for (const source of quoteSourceFields) {
    copied[source.key] = copyBoundedJsonValue(input[source.key], source.label, budget);
  }
  assertBoundedQuoteInputBytes(copied, "Teklif kaynak girdileri");
  for (const source of quoteSourceFields) {
    input[source.key] = copied[source.key];
  }
}

function createStockSheetGroupSnapshots(value: unknown): ProjectQuoteStockSheetGroupSnapshot[] {
  if (!isRecord(value) || !isRecord(value.result) || !Array.isArray(value.result.groups)) {
    throw createSafeValidationError("Levha satın alma snapshot'ı doğrulanmış grup listesi içermelidir.");
  }
  const rawGroups = value.result.groups;
  if (rawGroups.length > 10000) throw createSafeValidationError("Levha satın alma snapshot grup sayısı sınırı aşıyor.");
  const seenGroupIds = new Set<string>();
  const seenPartIds = new Set<string>();
  const groups = rawGroups.map((rawGroup, index) => {
    if (!isRecord(rawGroup)) throw createSafeValidationError("Levha satın alma snapshot " + (index + 1) + ". grubu geçersiz.");
    const groupId = requireText(rawGroup.groupId, "Levha satın alma grup kimliği", 512);
    const materialId = requireText(rawGroup.materialId, groupId + " malzeme kimliği", 240);
    const thicknessMm = rawGroup.thicknessMm;
    if (typeof thicknessMm !== "number" || !Number.isFinite(thicknessMm) || thicknessMm <= 0) {
      throw createSafeValidationError(groupId + " kalınlığı pozitif ve sonlu mm olmalıdır.");
    }
    const thicknessTicks = Math.round(thicknessMm * 10);
    if (!Number.isSafeInteger(thicknessTicks) || Math.abs(thicknessTicks / 10 - thicknessMm) > 1e-8) {
      throw createSafeValidationError(groupId + " kalınlığı en fazla 0.1 mm hassasiyetinde olmalıdır.");
    }
    if (groupId !== JSON.stringify([materialId, thicknessTicks])) {
      throw createSafeValidationError(groupId + " kimliği malzeme ve normalize mm kalınlığıyla eşleşmiyor.");
    }
    if (seenGroupIds.has(groupId)) throw createSafeValidationError("Levha satın alma grup kimliği yineleniyor: " + groupId + ".");
    seenGroupIds.add(groupId);
    if (!Array.isArray(rawGroup.sourcePartIds) || rawGroup.sourcePartIds.length === 0 || rawGroup.sourcePartIds.length > 10000) {
      throw createSafeValidationError(groupId + " kaynak Part kimlikleri 1-10.000 arası olmalıdır.");
    }
    const sourcePartIds = rawGroup.sourcePartIds
      .map((partId, partIndex) => requireText(partId, groupId + " " + (partIndex + 1) + ". Part kimliği", 128))
      .sort();
    if (new Set(sourcePartIds).size !== sourcePartIds.length) {
      throw createSafeValidationError(groupId + " kaynak Part kimlikleri yineleniyor.");
    }
    for (const partId of sourcePartIds) {
      if (seenPartIds.has(partId)) throw createSafeValidationError("Levha satın alma Part kimliği gruplar arasında yineleniyor: " + partId + ".");
      seenPartIds.add(partId);
    }
    const sheetCount = rawGroup.sheetCount;
    const pricePerSheetMinor = rawGroup.pricePerSheetMinor;
    const stockSheetCostMinor = rawGroup.stockSheetCostMinor;
    if (typeof sheetCount !== "number" || !Number.isSafeInteger(sheetCount) || sheetCount <= 0) {
      throw createSafeValidationError(groupId + " levha adedi pozitif güvenli tam sayı olmalıdır.");
    }
    if (typeof pricePerSheetMinor !== "number" || !Number.isSafeInteger(pricePerSheetMinor) || pricePerSheetMinor < 0) {
      throw createSafeValidationError(groupId + " levha birim fiyatı geçersiz.");
    }
    if (typeof stockSheetCostMinor !== "number" || !Number.isSafeInteger(stockSheetCostMinor) || stockSheetCostMinor < 0 ||
        BigInt(sheetCount) * BigInt(pricePerSheetMinor) !== BigInt(stockSheetCostMinor)) {
      throw createSafeValidationError(groupId + " satın alma maliyeti levha adedi × birim fiyatla eşleşmiyor.");
    }
    const currencyCode = requireText(rawGroup.currencyCode, groupId + " para birimi", 3);
    if (!/^[A-Z]{3}$/.test(currencyCode)) throw createSafeValidationError(groupId + " para birimi kodu geçersiz.");
    const sourceReference = rawGroup.sourceReference === undefined
      ? undefined
      : requireText(rawGroup.sourceReference, groupId + " fiyat kaynak referansı", 240);
    return {
      groupId,
      materialId,
      thicknessMm: thicknessTicks / 10,
      sourcePartIds,
      sheetCount,
      pricePerSheetMinor,
      stockSheetCostMinor,
      currencyCode,
      ...(sourceReference === undefined ? {} : { sourceReference })
    };
  });
  return groups.sort((left, right) => left.groupId < right.groupId ? -1 : left.groupId > right.groupId ? 1 : 0);
}

function createMaterialCostBasisSnapshot(
  result: ProjectQuoteMaterialCostBasisSummary,
  input: Record<string, unknown>,
  materialYieldSummary?: ProjectMaterialYieldSummary,
  materialYieldConsumption?: readonly ProjectMaterialConsumptionSummary[]
): ProjectQuoteMaterialCostBasisSnapshot {
  if (
    result.status !== "ready" ||
    result.basis === null ||
    result.currencyCode === null ||
    result.panelMaterialCostMinor === null ||
    result.edgeBandingCostMinor === null ||
    result.materialCategoryTotalMinor === null ||
    result.categoryTotalsMinor === null ||
    result.grandTotalMinor === null
  ) {
    throw createSafeValidationError("Hazır teklif için doğrulanmış panel maliyet temeli snapshot'ı üretilemedi.");
  }
  const stockSheetGroups = result.basis === "stock-sheet-purchase"
    ? createStockSheetGroupSnapshots(input.stockSheetPurchaseReport)
    : [];
  if (result.basis === "stock-sheet-purchase" && stockSheetGroups.length !== result.materialSourceCount) {
    throw createSafeValidationError("Levha satın alma grup sayısı seçilen maliyet kaynağı sayısıyla eşleşmiyor.");
  }
  let stockSheetCost = 0n;
  for (const group of stockSheetGroups) {
    if (group.currencyCode !== result.currencyCode) throw createSafeValidationError(group.groupId + " para birimi panel maliyet temeliyle eşleşmiyor.");
    stockSheetCost += BigInt(group.stockSheetCostMinor);
  }
  if (result.basis === "stock-sheet-purchase" && stockSheetCost !== BigInt(result.panelMaterialCostMinor)) {
    throw createSafeValidationError("Levha satın alma grup maliyetleri panel malzeme toplamıyla eşleşmiyor.");
  }
  if (
    result.materialCategoryTotalMinor !== result.panelMaterialCostMinor + result.edgeBandingCostMinor ||
    !Number.isSafeInteger(result.materialCategoryTotalMinor) ||
    !Number.isSafeInteger(result.grandTotalMinor) ||
    !Number.isSafeInteger(result.materialSourceCount) ||
    result.materialSourceCount < 0
  ) {
    throw createSafeValidationError("Teklif panel ve kenar bandı maliyet toplamları güvenli ve tutarlı olmalıdır.");
  }
  const sourcePartIds = result.basis === "stock-sheet-purchase"
    ? [...new Set(stockSheetGroups.flatMap(group => [...group.sourcePartIds]))].sort()
    : undefined;
  let materialYield: ProjectQuoteMaterialYieldSnapshot | undefined;
  if (materialYieldSummary?.status === "ready") {
    if (result.basis !== "net-consumption" || materialYieldSummary.lineCount !== result.materialSourceCount ||
        materialYieldSummary.totalGrossAreaM2 === null || materialYieldSummary.totalWasteAreaM2 === null) {
      throw createSafeValidationError("Teklif verim snapshot'ı net tüketim panel kaynaklarıyla bire bir eşleşmelidir.");
    }
    // Quantity is copied only from the exact fresh consumption evidence reconciled before pricing.
    if (materialYieldConsumption === undefined) {
      throw createSafeValidationError("Teklif verim snapshot'ı güncel Part adet kanıtı gerektirir.");
    }
    const consumptionByKey = new Map<string, ProjectMaterialConsumptionSummary>();
    for (const group of materialYieldConsumption) {
      if (group.materialId === undefined) continue;
      const key = JSON.stringify([group.materialId, Math.round(group.thicknessMm * 10)]);
      if (consumptionByKey.has(key)) {
        throw createSafeValidationError("Güncel tüketim kanıtı yinelenen malzeme/kalınlık grubu içeriyor.");
      }
      consumptionByKey.set(key, group);
    }
    if (consumptionByKey.size !== materialYieldSummary.lineCount) {
      throw createSafeValidationError("Güncel tüketim grupları teklif verim satırlarıyla eşleşmelidir.");
    }
    // Persist groups in stable catalogue identity order and retain only aggregate Part quantity.
    const summary: ProjectMaterialYieldSummary = {
      ...materialYieldSummary,
      lines: materialYieldSummary.lines
        .map(line => {
          if (line.materialId === null) {
            throw createSafeValidationError("Hazır teklif verim snapshot'ı katalog malzeme kimliği gerektirir.");
          }
          const partIds = [...line.partIds].sort();
          const key = JSON.stringify([line.materialId, Math.round(line.thicknessMm * 10)]);
          const evidence = consumptionByKey.get(key);
          if (
            evidence === undefined ||
            !Number.isSafeInteger(evidence.totalQuantity) ||
            evidence.totalQuantity < partIds.length ||
            evidence.partIds.length !== partIds.length ||
            evidence.partIds.some((partId, index) => partId !== partIds[index]) ||
            evidence.panelAreaM2 !== line.netAreaM2
          ) {
            throw createSafeValidationError("Teklif verim satırının Part adedi güncel tüketim kanıtıyla eşleşmelidir.");
          }
          return { ...line, partIds, totalQuantity: evidence.totalQuantity };
        })
        .sort((left, right) => {
          const leftMaterialId = left.materialId ?? "";
          const rightMaterialId = right.materialId ?? "";
          if (leftMaterialId !== rightMaterialId) return leftMaterialId < rightMaterialId ? -1 : 1;
          return left.thicknessMm - right.thicknessMm;
        }),
      diagnostics: [...materialYieldSummary.diagnostics]
    };
    const inputs: ProjectMaterialYieldInput[] = summary.lines.map(line => {
      if (line.status !== "ready" || line.materialId === null || line.yieldPercent === null ||
          line.grossAreaM2 === null || line.wasteAreaM2 === null) {
        throw createSafeValidationError("Hazır teklif verim snapshot'ı eksik malzeme verim satırı içeremez.");
      }
      return { materialId: line.materialId, thicknessMm: line.thicknessMm, yieldPercent: line.yieldPercent };
    });
    if (inputs.length !== result.materialSourceCount) {
      throw createSafeValidationError("Teklif verim girdisi sayısı panel malzeme kaynak sayısıyla eşleşmelidir.");
    }
    materialYield = { schemaVersion: 2, inputs, summary };
  } else if (materialYieldSummary !== undefined && materialYieldSummary.status !== "empty") {
    throw createSafeValidationError("Hazır teklif için tam ve doğrulanmış malzeme verim özeti gereklidir.");
  }
  return {
    schemaVersion: materialYield === undefined ? (result.basis === "stock-sheet-purchase" ? 2 : 1) : 3,
    basis: result.basis,
    currencyCode: result.currencyCode,
    panelMaterialCostMinor: result.panelMaterialCostMinor,
    edgeBandingCostMinor: result.edgeBandingCostMinor,
    materialCategoryTotalMinor: result.materialCategoryTotalMinor,
    categoryTotalsMinor: result.categoryTotalsMinor,
    grandTotalMinor: result.grandTotalMinor,
    materialSourceCount: result.materialSourceCount,
    stockSheetGroups,
    ...(sourcePartIds === undefined ? {} : { sourcePartIds }),
    ...(materialYield === undefined ? {} : { materialYield })
  };
}

function resolveEdgeBandingRollOptions(value: Record<string, unknown>): ProjectQuoteEdgeBandingRollOptions {
  const mode = value.edgeBandingPricingMode;
  if (mode !== undefined && mode !== "length" && mode !== "roll") {
    throw createSafeValidationError("Teklif kenar bandı fiyatlama modu length veya roll olmalıdır.");
  }

  const options = Object.create(null) as ProjectQuoteEdgeBandingRollOptions;
  if (mode !== undefined) options.edgeBandingPricingMode = mode;

  const projectFileDescriptor = Object.getOwnPropertyDescriptor(value, "projectFile");
  if (projectFileDescriptor && (!projectFileDescriptor.enumerable || !("value" in projectFileDescriptor))) {
    throw createSafeValidationError("Teklif projectFile alanı own enumerable data property olmalıdır.");
  }
  const projectFile = projectFileDescriptor?.value;
  if (projectFile === undefined) {
    if (value.edgeBandingRollSpecs !== undefined) options.edgeBandingRollSpecs = value.edgeBandingRollSpecs;
    if (value.edgeBandingRollPriceTable !== undefined) options.edgeBandingRollPriceTable = value.edgeBandingRollPriceTable;
    return options;
  }

  if (mode !== "roll") {
    throw createSafeValidationError("Proje dosyasındaki kayıtlı rulo fiyatlamasını kullanmak için edgeBandingPricingMode açıkça roll olmalıdır.");
  }
  if (value.edgeBandingRollSpecs !== undefined || value.edgeBandingRollPriceTable !== undefined) {
    throw createSafeValidationError("projectFile ile ayrı rulo ölçü/fiyat listeleri birlikte verilemez; tek kaynak seçilmelidir.");
  }

  const saved = readProjectEdgeBandingRollPricingFromProjectFile(projectFile);
  if (saved.status === "blocked") {
    throw createSafeValidationError("Proje dosyasındaki kenar bandı rulo girdileri doğrulanamadı: " + (saved.diagnostics[0] ?? "geçersiz uzantı."));
  }
  if (saved.status === "legacy" || saved.pricing === null) {
    throw createSafeValidationError("Kayıtlı kenar bandı rulo fiyatlaması için JSON v2 projectId içeren proje dosyası gerekir.");
  }

  options.edgeBandingRollSpecs = saved.pricing.rollSpecs;
  options.edgeBandingRollPriceTable = saved.pricing.rollPriceTable;
  return options;
}

function blocked(message: string): ProjectQuotePricingSnapshotResult {
  return {
    status: "blocked",
    quoteSummary: null,
    snapshot: null,
    diagnostics: [message]
  };
}

/**
 * Creates an immutable, dated record of the exact price/tariff versions used
 * by a ready quote. Dates are user-supplied calendar dates; no current date,
 * catalog version, currency conversion or price is inferred.
 */
export function createProjectQuotePricingSnapshot(
  value: unknown
): ProjectQuotePricingSnapshotResult {
  let input: Record<string, unknown>;
  let materialCostBasisInput: Record<string, unknown> | undefined;
  try {
    input = copyOwnEnumerableDataRecord(
      value,
      "Teklif fiyat snapshot girdisi",
      inputKeys
    );
    materialCostBasisInput = input.materialCostBasis === undefined
      ? undefined
      : copyOwnEnumerableDataRecord(
          input.materialCostBasis,
          "Teklif malzeme maliyet temeli",
          materialCostBasisInputKeys
        );
    copyBoundedQuoteSources(input);
    if (materialCostBasisInput && Object.prototype.hasOwnProperty.call(materialCostBasisInput, "materialYieldInputs")) {
      materialCostBasisInput.materialYieldInputs = copyBoundedJsonValue(
        materialCostBasisInput.materialYieldInputs,
        "Teklif malzeme verim girdileri"
      );
      assertBoundedQuoteInputBytes(materialCostBasisInput.materialYieldInputs, "Teklif malzeme verim girdileri");
    }
    if (materialCostBasisInput?.basis === "stock-sheet-purchase" &&
        Object.prototype.hasOwnProperty.call(materialCostBasisInput, "stockSheetPurchaseReport")) {
      materialCostBasisInput.stockSheetPurchaseReport = copyBoundedStockSheetReport(
        materialCostBasisInput.stockSheetPurchaseReport
      );
    }
  } catch (error) {
    return blocked(
      safeThrownMessage(error, "Teklif fiyat snapshot girdisi güvenli biçimde incelenemedi.")
    );
  }

  let quotedOn: string;
  try {
    quotedOn = requireDateOnly(input.quotedOn, "Teklif tarihi");
  } catch (error) {
    return blocked(safeThrownMessage(error, "Teklif tarihi güvenli biçimde incelenemedi."));
  }

  let quoteSummary: ProjectQuoteSummary;
  let materialCostBasisSnapshot: ProjectQuoteMaterialCostBasisSnapshot | undefined;
  let materialYieldSummary: ProjectMaterialYieldSummary | undefined;
  let materialYieldConsumption: ProjectMaterialConsumptionSummary[] | undefined;
  if (materialCostBasisInput && Object.prototype.hasOwnProperty.call(materialCostBasisInput, "materialYieldInputs")) {
    if (materialCostBasisInput.basis !== "net-consumption") {
      return blocked("Malzeme verim girdileri yalnızca net-consumption maliyet temelinde kullanılabilir.");
    }
    if (!isRecord(input.productionReport) || !isRecord(input.productionReport.result)) {
      return blocked("Malzeme verim fiyatlaması doğrulanmış proje üretim sonucu gerektirir.");
    }
    materialYieldSummary = calculateProjectMaterialYieldSummary(input.productionReport.result, materialCostBasisInput.materialYieldInputs);
    if (materialYieldSummary.status === "blocked") {
      return blocked("Teklif malzeme verim girdileri doğrulanamadı: " + (materialYieldSummary.diagnostics[0] ?? "geçersiz verim girdisi."));
    }
    if (materialYieldSummary.status === "ready") {
      try {
        const currentConsumption = calculateProjectMaterialConsumptionSummary(
          input.productionReport.result as unknown as Parameters<typeof calculateProjectMaterialConsumptionSummary>[0]
        );
        const reconciliation = reconcileProjectMaterialYieldSummaryWithConsumption(
          materialYieldSummary,
          currentConsumption
        );
        if (reconciliation.status !== "matched" || reconciliation.summary === null) {
          return blocked(
            "Teklif malzeme verim snapshot’ı güncel tüketimle uzlaştırılamadı: " +
            (reconciliation.diagnostics[0] ?? "eşleşme doğrulanamadı.")
          );
        }
        materialYieldConsumption = currentConsumption;
      } catch (error) {
        return blocked(
          "Teklif malzeme verim snapshot’ı güncel tüketimle uzlaştırılamadı: " +
            (safeThrownMessage(error, "güvenli doğrulama başarısız."))
        );
      }
    }
  }
  try {
    const quoteOptions = resolveEdgeBandingRollOptions(input);
    if (materialCostBasisInput === undefined) {
      quoteSummary = calculateProjectQuoteSummary(
        input.productionReport,
        input.consumptionPriceTable,
        input.workItems,
        input.tariffTable,
        input.quoteAdjustments,
        quoteOptions
      );
    } else {
      const basisRequest = Object.create(null) as Record<string, unknown>;
      basisRequest.schemaVersion = 1;
      basisRequest.basis = materialCostBasisInput.basis;
      basisRequest.productionReport = input.productionReport;
      basisRequest.consumptionPriceTable = input.consumptionPriceTable;
      basisRequest.workItems = input.workItems;
      basisRequest.tariffTable = input.tariffTable;
      if (input.quoteAdjustments !== undefined) basisRequest.quoteAdjustments = input.quoteAdjustments;
      if (quoteOptions.edgeBandingPricingMode !== undefined) basisRequest.edgeBandingPricingMode = quoteOptions.edgeBandingPricingMode;
      if (quoteOptions.edgeBandingRollSpecs !== undefined) basisRequest.edgeBandingRollSpecs = quoteOptions.edgeBandingRollSpecs;
      if (quoteOptions.edgeBandingRollPriceTable !== undefined) basisRequest.edgeBandingRollPriceTable = quoteOptions.edgeBandingRollPriceTable;
      if (Object.prototype.hasOwnProperty.call(materialCostBasisInput, "stockSheetPurchaseReport")) {
        basisRequest.stockSheetPurchaseReport = materialCostBasisInput.stockSheetPurchaseReport;
      }
      if (Object.prototype.hasOwnProperty.call(materialCostBasisInput, "materialYieldInputs")) {
        basisRequest.materialYieldInputs = materialCostBasisInput.materialYieldInputs;
      }
      const basisResult = calculateProjectQuoteWithMaterialCostBasis(basisRequest);
      if (basisResult.status !== "ready") {
        return {
          status: basisResult.status,
          quoteSummary: basisResult.quoteSummary === null ? null : deepFreeze(basisResult.quoteSummary),
          snapshot: null,
          diagnostics: deepFreeze([...basisResult.diagnostics])
        };
      }
      if (basisResult.quoteSummary === null) {
        throw createSafeValidationError("Hazır malzeme temelli teklif doğrulanmış teklif özeti içermelidir.");
      }
      quoteSummary = basisResult.quoteSummary;
      materialCostBasisSnapshot = createMaterialCostBasisSnapshot(
        basisResult,
        materialCostBasisInput,
        materialYieldSummary,
        materialYieldConsumption
      );
    }
  } catch (error) {
    return blocked(safeThrownMessage(error, "Teklif fiyat snapshot girdisi güvenli biçimde incelenemedi."));
  }

  const immutableQuoteSummary = deepFreeze(quoteSummary);
  if (quoteSummary.status !== "ready" && !(materialCostBasisSnapshot !== undefined && quoteSummary.status === "empty")) {
    return {
      status: quoteSummary.status,
      quoteSummary: immutableQuoteSummary,
      snapshot: null,
      diagnostics: deepFreeze([...quoteSummary.diagnostics])
    };
  }

  try {
    const hasConsumptionLines = quoteSummary.lineSources.some(
      (line) => line.sourceType === "production-consumption"
    );
    const hasLaborOperationLines = quoteSummary.lineSources.some(
      (line) => line.sourceType === "labor-operation"
    );

    if (
      hasConsumptionLines &&
      (input.consumptionPriceList === undefined || input.consumptionPriceList === null)
    ) {
      throw createSafeValidationError("Üretim tüketimi fiyatlı bir teklif için fiyat listesi kimliği, sürümü ve geçerlilik tarihi zorunludur.");
    }
    if (
      hasLaborOperationLines &&
      (input.laborOperationTariffList === undefined || input.laborOperationTariffList === null)
    ) {
      throw createSafeValidationError("İşçilik/operasyon içeren teklif için tarife listesi kimliği, sürümü ve geçerlilik tarihi zorunludur.");
    }

    const consumptionPriceList = input.consumptionPriceList === undefined || input.consumptionPriceList === null
      ? null
      : validateCatalogVersion(input.consumptionPriceList, "Fiyat listesi", quotedOn);
    const laborOperationTariffList = input.laborOperationTariffList === undefined || input.laborOperationTariffList === null
      ? null
      : validateCatalogVersion(input.laborOperationTariffList, "Tarife listesi", quotedOn);

    const snapshot = deepFreeze({
      schemaVersion: materialCostBasisSnapshot === undefined ? 1 as const : 2 as const,
      quotedOn,
      consumptionPriceList,
      laborOperationTariffList,
      quoteSummary: immutableQuoteSummary,
      ...(materialCostBasisSnapshot === undefined ? {} : { materialCostBasis: materialCostBasisSnapshot })
    });

    return {
      status: "ready",
      quoteSummary: immutableQuoteSummary,
      snapshot,
      diagnostics: []
    };
  } catch (error) {
    return blocked(safeThrownMessage(error, "Teklif fiyat snapshot girdisi güvenli biçimde incelenemedi."));
  }
}
