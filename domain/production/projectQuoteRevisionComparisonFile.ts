import { preflightJsonDuplicateObjectKeys } from "./jsonDuplicateKeyPreflight.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import { hasUtf8ByteLengthAtMost } from "./jsonUtf8ByteLimit.ts";
import { compareProjectQuoteRevisionMaterialYieldGroups } from "./projectQuoteRevision.ts";
import { calculateProjectCostLineTotalMinor } from "./projectCostSummary.ts";
import type {
  ProjectQuoteCostCategory,
  ProjectQuoteRevisionComparison,
  ProjectQuoteRevisionCostLineSnapshot,
  ProjectQuoteRevisionLineChange,
  ProjectQuoteRevisionMaterialYieldBasisSnapshot,
  ProjectQuoteRevisionMaterialYieldComparison,
  ProjectQuoteRevisionStockSheetGroupChange,
  ProjectQuoteRevisionStockSheetGroupChangedField,
  ProjectQuoteRevisionStockSheetGroupComparison,
  ProjectQuoteRevisionStockSheetManifestComparison,
  ProjectQuoteRevisionStockSheetPartChange,
  ProjectQuoteRevisionStockSheetPartChangeCounts,
  ProjectQuoteRevisionStockSheetPartOwnershipGroup,
  ProjectQuoteRevisionStockSheetPartOwnershipManifest
} from "./projectQuoteRevision.ts";
import type { ProjectQuoteStockSheetGroupSnapshot } from "./projectQuotePricingSnapshot.ts";

export const PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE = "mobilyacad-quote-revision-comparison" as const;

export const PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES = 1_048_576;
export const PROJECT_QUOTE_REVISION_COMPARISON_MAX_LINE_CHANGES = 2_000;

const PROJECT_QUOTE_REVISION_COMPARISON_JSON_SCAN_MAX_DEPTH = 64;

export interface ProjectQuoteRevisionComparisonFile {
  fileType: typeof PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE;
  schemaVersion: 1 | 2 | 3 | 4 | 5 | 6;
  comparison: ProjectQuoteRevisionComparison;
}

export interface ProjectQuoteRevisionComparisonFileSerializationResult {
  status: "ready" | "blocked";
  json: string | null;
  diagnostics: readonly string[];
}

export interface ProjectQuoteRevisionComparisonFileParseResult {
  status: "ready" | "blocked";
  file: ProjectQuoteRevisionComparisonFile | null;
  comparison: ProjectQuoteRevisionComparison | null;
  diagnostics: readonly string[];
}

const envelopeKeys = new Set(["fileType", "schemaVersion", "comparison"]);
const comparisonKeys = new Set([
  "schemaVersion", "projectId", "fromRevisionId", "fromRevisionNumber",
  "toRevisionId", "toRevisionNumber", "currencyCode", "fromGrandTotalMinor",
  "toGrandTotalMinor", "grandTotalDeltaMinor", "categoryDeltasMinor", "lineChanges"
]);
const lineChangeKeys = new Set(["type", "from", "to"]);
const baseLineKeys = new Set([
  "category", "description", "quantity", "unit", "unitPriceMinor",
  "lineTotalMinor", "currencyCode", "sourceReference", "sourceType",
  "sourceId", "tariffId", "sourcePartIds", "edgeDirection",
  "rollCount", "rollLengthMm", "purchasedLengthMm", "furnitureIds",
  "planSourceReference", "priceSourceReference"
]);
const resourceLineKeys = new Set(["resourceType", "resourceId", "resourceUnit"]);
const lineKeysV2 = new Set([...baseLineKeys, ...resourceLineKeys]);
const hardwareMetadataKeys = new Set(["hardwareId", "hardwareUnit", "hardwareFurnitureIds", "hardwareSourceReferences"]);
const requiredHardwareMetadataKeys = new Set(["hardwareId", "hardwareUnit", "hardwareFurnitureIds"]);
const lineKeysV3 = new Set([...lineKeysV2, ...hardwareMetadataKeys]);
const categories: readonly ProjectQuoteCostCategory[] = [
  "material", "hardware", "labor", "operation", "waste", "profit"
];
const categoryKeys = new Set(categories);
const identifierPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const currencyPattern = /^[A-Z]{3}$/;
const sourceTypes = new Set(["production-consumption", "labor-operation", "quote-adjustment"]);
const edgeDirections = new Set(["top", "bottom", "left", "right"]);
const rollMetadataKeys = new Set([
  "rollCount", "rollLengthMm", "purchasedLengthMm", "furnitureIds",
  "planSourceReference", "priceSourceReference"
]);

type DeepReadonly<T> =
  T extends readonly (infer U)[]
    ? readonly DeepReadonly<U>[]
    : T extends object
      ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
      : T;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireExactKeys(value: Record<string, unknown>, keys: Set<string>, label: string): void {
  for (const key of Object.keys(value)) {
    if (!keys.has(key)) throw createSafeValidationError(label + " desteklenmeyen alan içeriyor: " + key + ".");
  }
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      throw createSafeValidationError(label + " zorunlu alanı eksik: " + key + ".");
    }
  }
}

function requireAllowedKeys(value: Record<string, unknown>, keys: Set<string>, label: string): void {
  for (const key of Object.keys(value)) {
    if (!keys.has(key)) throw createSafeValidationError(label + " desteklenmeyen alan içeriyor: " + key + ".");
  }
}

function requireRequiredKeys(value: Record<string, unknown>, keys: Set<string>, label: string): void {
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      throw createSafeValidationError(label + " zorunlu alanı eksik: " + key + ".");
    }
  }
}

const comparisonJsonCopyMaxNodes = 250_000;

/**
 * Copies the untrusted serialize input through own-data descriptors before any
 * field read (DOM-423). Accessors, symbol keys, sparse or extended arrays,
 * custom prototypes and cycles fail closed without executing getters; opaque
 * reflection throws propagate to the entry catch, which maps them to the
 * registered generic diagnostic (DOM-395). Non-enumerable data properties are
 * dropped unread, matching prior key/JSON semantics. Primitive values are
 * preserved exactly so downstream validation diagnostics are unchanged.
 */
function copyComparisonJsonValue(value: unknown, label: string): unknown {
  let visitedNodes = 0;
  const ancestors = new WeakSet<object>();

  function copy(current: unknown, depth: number): unknown {
    visitedNodes += 1;
    if (visitedNodes > comparisonJsonCopyMaxNodes) {
      throw createSafeValidationError(label + " düğüm sayısı sınırını aşıyor.");
    }
    if (
      current === null || current === undefined ||
      typeof current === "string" || typeof current === "boolean" || typeof current === "number"
    ) {
      return current;
    }
    if (typeof current !== "object") {
      throw createSafeValidationError(label + " yalnızca JSON uyumlu veri içerebilir.");
    }
    if (depth > PROJECT_QUOTE_REVISION_COMPARISON_JSON_SCAN_MAX_DEPTH) {
      throw createSafeValidationError(label + " iç içe nesne/dizi derinliği sınırını aşıyor.");
    }
    if (ancestors.has(current)) {
      throw createSafeValidationError(label + " döngüsel referans içeremez.");
    }
    ancestors.add(current);
    try {
      if (Array.isArray(current)) {
        if (Object.getPrototypeOf(current) !== Array.prototype) {
          throw createSafeValidationError(label + " dizileri yalnızca standart dizi olmalıdır.");
        }
        const lengthDescriptor = Object.getOwnPropertyDescriptor(current, "length");
        const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
        if (
          typeof length !== "number" || !Number.isSafeInteger(length) ||
          length < 0 || length > comparisonJsonCopyMaxNodes
        ) {
          throw createSafeValidationError(label + " dizi uzunluğu geçersiz veya sınır dışı.");
        }
        const keys = Reflect.ownKeys(current);
        if (keys.length !== length + 1) {
          throw createSafeValidationError(label + " dizileri yoğun ve ek özelliksiz olmalıdır.");
        }
        for (const key of keys) {
          if (key === "length") continue;
          if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length) {
            throw createSafeValidationError(label + " dizileri yalnızca sıralı indeks içerebilir.");
          }
        }
        const copiedArray: unknown[] = [];
        for (let index = 0; index < length; index += 1) {
          const descriptor = Object.getOwnPropertyDescriptor(current, String(index));
          if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
            throw createSafeValidationError(label + " dizi öğeleri own enumerable data property olmalıdır.");
          }
          copiedArray.push(copy(descriptor.value, depth + 1));
        }
        return copiedArray;
      }
      const prototype = Object.getPrototypeOf(current);
      if (prototype !== Object.prototype && prototype !== null) {
        throw createSafeValidationError(label + " nesneleri düz JSON nesnesi olmalıdır.");
      }
      const copiedRecord = Object.create(null) as Record<string, unknown>;
      for (const key of Reflect.ownKeys(current)) {
        if (typeof key !== "string") {
          throw createSafeValidationError(label + " nesneleri sembol anahtarı içeremez.");
        }
        const descriptor = Object.getOwnPropertyDescriptor(current, key);
        if (!descriptor || !("value" in descriptor)) {
          throw createSafeValidationError(label + " nesne alanları own enumerable data property olmalıdır.");
        }
        // Non-enumerable data properties are dropped without being copied:
        // downstream key checks and JSON serialization never read them (the
        // CSV parser result carries non-enumerable formatVersion metadata
        // that must survive a parse -> serialize round-trip). Accessor
        // descriptors of any enumerability are rejected above with zero
        // getter runs.
        if (!descriptor.enumerable) continue;
        Object.defineProperty(copiedRecord, key, {
          value: copy(descriptor.value, depth + 1),
          enumerable: true,
          configurable: true,
          writable: true
        });
      }
      return copiedRecord;
    } finally {
      ancestors.delete(current);
    }
  }

  return copy(value, 0);
}

function requireText(value: unknown, label: string, maximum: number): string {
  if (
    typeof value !== "string" ||
    value.trim() === "" ||
    value.trim() !== value ||
    value.length > maximum
  ) {
    throw createSafeValidationError(label + " geçerli, boş olmayan metin olmalıdır.");
  }
  return value;
}

function requireIdentifier(value: unknown, label: string): string {
  const text = requireText(value, label, 128);
  if (!identifierPattern.test(text)) throw createSafeValidationError(label + " geçersiz.");
  return text;
}

function requireSafeInteger(value: unknown, label: string, minimum = 0): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < minimum) {
    throw createSafeValidationError(label + " güvenli tam sayı aralığında olmalıdır.");
  }
  return value;
}

function deepFreeze<T>(value: T): DeepReadonly<T> {
  if (typeof value === "object" && value !== null && !Object.isFrozen(value)) {
    for (const child of Object.values(value as unknown as Record<string, unknown>)) deepFreeze(child);
    Object.freeze(value);
  }
  return value as DeepReadonly<T>;
}

function requireSortedIdentifiers(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 10_000) {
    throw createSafeValidationError(label + " 1-10.000 arası kimlik içeren bir liste olmalıdır.");
  }
  const identifiers = value.map((item, index) => requireIdentifier(item, label + " " + (index + 1)));
  if (identifiers.some((id, index) => index > 0 && identifiers[index - 1] >= id)) {
    throw createSafeValidationError(label + " sıralı ve benzersiz olmalıdır.");
  }
  return identifiers;
}

function requireRollLengthTenths(value: unknown, label: string, maximumMm?: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || (maximumMm !== undefined && value > maximumMm)) {
    throw createSafeValidationError(label + " pozitif, sonlu ve izin verilen mm sınırında olmalıdır.");
  }
  const tenths = Math.round(value * 10);
  if (!Number.isSafeInteger(tenths) || Math.abs(tenths / 10 - value) > 1e-8) {
    throw createSafeValidationError(label + " en fazla 0.1 mm hassasiyetinde olmalıdır.");
  }
  return tenths;
}

function validateLine(value: unknown, currencyCode: string, allowResourceIdentity: boolean, allowHardwareBom: boolean): ProjectQuoteRevisionCostLineSnapshot {
  if (!isRecord(value)) throw createSafeValidationError("Teklif fark satırı geçerli bir nesne olmalıdır.");
  requireAllowedKeys(value, allowHardwareBom ? lineKeysV3 : allowResourceIdentity ? lineKeysV2 : baseLineKeys, "Teklif fark satırı");
  requireRequiredKeys(value, new Set([
    "category", "description", "quantity", "unit", "unitPriceMinor",
    "lineTotalMinor", "currencyCode", "sourceType", "sourceId"
  ]), "Teklif fark satırı");

  if (typeof value.category !== "string" || !categoryKeys.has(value.category as ProjectQuoteCostCategory)) {
    throw createSafeValidationError("Teklif fark satırı kategorisi desteklenmiyor.");
  }
  const category = value.category as ProjectQuoteCostCategory;
  const description = requireText(value.description, "Satır açıklaması", 512);
  if (typeof value.quantity !== "number" || !Number.isFinite(value.quantity) || value.quantity <= 0) {
    throw createSafeValidationError("Satır miktarı pozitif ve sonlu olmalıdır.");
  }
  const unit = requireText(value.unit, "Satır birimi", 32);
  const unitPriceMinor = requireSafeInteger(value.unitPriceMinor, "Satır birim fiyatı");
  const lineTotalMinor = requireSafeInteger(value.lineTotalMinor, "Satır toplamı");
  if (value.currencyCode !== currencyCode) throw createSafeValidationError("Teklif satır para birimi karşılaştırma para birimiyle uyuşmuyor.");
  if (typeof value.sourceType !== "string" || !sourceTypes.has(value.sourceType)) {
    throw createSafeValidationError("Teklif satırı kaynak türü desteklenmiyor.");
  }
  const sourceType = value.sourceType as ProjectQuoteRevisionCostLineSnapshot["sourceType"];
  const sourceId = requireIdentifier(value.sourceId, "Satır kaynak kimliği");
  const sourceReference = value.sourceReference === undefined
    ? undefined
    : requireText(value.sourceReference, "Satır fiyat/kaynak referansı", 512);
  const tariffId = value.tariffId === undefined
    ? undefined
    : requireIdentifier(value.tariffId, "Satır tarife kimliği");
  let sourcePartIds: string[] | undefined;
  if (value.sourcePartIds !== undefined) {
    if (!Array.isArray(value.sourcePartIds)) throw createSafeValidationError("Satır kaynak Part ID listesi olmalıdır.");
    sourcePartIds = value.sourcePartIds.map((id, index) => requireIdentifier(id, "Kaynak Part ID " + (index + 1)));
    if (sourcePartIds.some((id, index) => index > 0 && sourcePartIds![index - 1] >= id)) {
      throw createSafeValidationError("Kaynak Part ID listesi sıralı ve benzersiz olmalıdır.");
    }
  }
  const edgeDirection = value.edgeDirection === undefined
    ? undefined
    : requireText(value.edgeDirection, "Kenar yönü", 16);
  if (edgeDirection !== undefined && (!edgeDirections.has(edgeDirection) || category !== "material")) {
    throw createSafeValidationError("Kenar yönü yalnızca desteklenen material satırlarında kullanılabilir.");
  }
  const hasResourceMetadata = [...resourceLineKeys].some(key => Object.prototype.hasOwnProperty.call(value, key));
  let resourceType: ProjectQuoteRevisionCostLineSnapshot["resourceType"] | undefined;
  let resourceId: string | undefined;
  let resourceUnit: string | undefined;
  if (hasResourceMetadata) {
    if (!allowResourceIdentity) throw createSafeValidationError("Katalog kaynak metadata'sı yalnızca JSON v2 satırlarında kullanılabilir.");
    requireRequiredKeys(value, resourceLineKeys, "Katalog kaynak metadata'sı");
    if (value.resourceType !== "material" && value.resourceType !== "edge-banding") {
      throw createSafeValidationError("Katalog kaynak türü material veya edge-banding olmalıdır.");
    }
    resourceType = value.resourceType;
    resourceId = requireIdentifier(value.resourceId, "Katalog kaynak kimliği");
    resourceUnit = requireText(value.resourceUnit, "Katalog kaynak birimi", 32);
    if (category !== "material" || resourceUnit !== unit) {
      throw createSafeValidationError("Katalog kaynak türü/birimi teklif satırı kategori ve birimiyle uyuşmalıdır.");
    }
  }

  const hasHardwareMetadata = [...hardwareMetadataKeys].some(key => Object.prototype.hasOwnProperty.call(value, key));
  let hardwareId: string | undefined;
  let hardwareUnit: string | undefined;
  let hardwareFurnitureIds: string[] | undefined;
  let hardwareSourceReferences: string[] | undefined;
  if (hasHardwareMetadata) {
    if (!allowHardwareBom) throw createSafeValidationError("Donanım BOM metadata yalnızca JSON v3 satırlarında kullanılabilir.");
    if (category !== "hardware" || sourceType !== "production-consumption") {
      throw createSafeValidationError("Donanım BOM metadata yalnızca production-consumption hardware satırlarında kullanılabilir.");
    }
    requireRequiredKeys(value, requiredHardwareMetadataKeys, "Donanım BOM metadata");
    hardwareId = requireIdentifier(value.hardwareId, "Donanım BOM kimliği");
    hardwareUnit = requireText(value.hardwareUnit, "Donanım BOM birimi", 32);
    if (hardwareUnit !== unit) throw createSafeValidationError("Donanım BOM birimi maliyet satırı birimiyle uyuşmalıdır.");
    hardwareFurnitureIds = requireSortedIdentifiers(value.hardwareFurnitureIds, "Donanım BOM mobilya kimlikleri");
    if (value.hardwareSourceReferences !== undefined) {
      hardwareSourceReferences = requireSortedIdentifiers(value.hardwareSourceReferences, "Donanım BOM kaynak referansları");
    }
  }

  const hasRollMetadata = [...rollMetadataKeys].some(key => Object.prototype.hasOwnProperty.call(value, key));
  let rollCount: number | undefined;
  let rollLengthMm: number | undefined;
  let purchasedLengthMm: number | undefined;
  let furnitureIds: string[] | undefined;
  let planSourceReference: string | undefined;
  let priceSourceReference: string | undefined;
  if (unit === "rulo") {
    if (category !== "material" || sourceType !== "production-consumption" || edgeDirection !== undefined) {
      throw createSafeValidationError("Rulo maliyet satırı yön taşımayan production-consumption material satırı olmalıdır.");
    }
    if (sourcePartIds === undefined || sourcePartIds.length === 0) {
      throw createSafeValidationError("Rulo maliyet satırı kaynak Part kimlikleriyle eşleşmelidir.");
    }
    rollCount = requireSafeInteger(value.rollCount, "Kenar bandı rulo adedi", 1);
    if (value.quantity !== rollCount) throw createSafeValidationError("Kenar bandı rulo adedi quantity ile uyuşmalıdır.");
    const rollLengthTenths = requireRollLengthTenths(value.rollLengthMm, "Kenar bandı rulo uzunluğu", 10_000_000);
    const purchasedLengthTenths = requireRollLengthTenths(value.purchasedLengthMm, "Kenar bandı satın alınan uzunluğu");
    const expectedPurchasedLengthTenths = rollLengthTenths * rollCount;
    if (!Number.isSafeInteger(expectedPurchasedLengthTenths) || purchasedLengthTenths !== expectedPurchasedLengthTenths) {
      throw createSafeValidationError("Kenar bandı satın alınan uzunluğu rulo adedi ve rulo uzunluğuyla uyuşmuyor.");
    }
    rollLengthMm = rollLengthTenths / 10;
    purchasedLengthMm = purchasedLengthTenths / 10;
    furnitureIds = requireSortedIdentifiers(value.furnitureIds, "Rulo mobilya kimlikleri");
    planSourceReference = value.planSourceReference === undefined
      ? undefined
      : requireText(value.planSourceReference, "Rulo plan kaynak referansı", 256);
    priceSourceReference = value.priceSourceReference === undefined
      ? undefined
      : requireText(value.priceSourceReference, "Rulo fiyat kaynak referansı", 256);
  } else if (hasRollMetadata) {
    throw createSafeValidationError("Rulo metadata yalnızca rulo birimli maliyet satırlarında kullanılabilir.");
  }

  const calculated = calculateProjectCostLineTotalMinor(value.quantity, unitPriceMinor, "Teklif fark satırı");
  if (calculated !== lineTotalMinor) throw createSafeValidationError("Satır toplamı miktar ve birim fiyatla uyuşmuyor.");

  return {
    category,
    description,
    quantity: value.quantity,
    unit,
    unitPriceMinor,
    lineTotalMinor,
    currencyCode,
    ...(sourceReference === undefined ? {} : { sourceReference }),
    sourceType,
    sourceId,
    ...(resourceType === undefined ? {} : { resourceType }),
    ...(resourceId === undefined ? {} : { resourceId }),
    ...(resourceUnit === undefined ? {} : { resourceUnit }),
    ...(hardwareId === undefined ? {} : { hardwareId }),
    ...(hardwareUnit === undefined ? {} : { hardwareUnit }),
    ...(hardwareFurnitureIds === undefined ? {} : { hardwareFurnitureIds }),
    ...(hardwareSourceReferences === undefined ? {} : { hardwareSourceReferences }),
    ...(tariffId === undefined ? {} : { tariffId }),
    ...(sourcePartIds === undefined ? {} : { sourcePartIds }),
    ...(edgeDirection === undefined ? {} : { edgeDirection: edgeDirection as ProjectQuoteRevisionCostLineSnapshot["edgeDirection"] }),
    ...(rollCount === undefined ? {} : { rollCount }),
    ...(rollLengthMm === undefined ? {} : { rollLengthMm }),
    ...(purchasedLengthMm === undefined ? {} : { purchasedLengthMm }),
    ...(furnitureIds === undefined ? {} : { furnitureIds }),
    ...(planSourceReference === undefined ? {} : { planSourceReference }),
    ...(priceSourceReference === undefined ? {} : { priceSourceReference })
  };
}

function comparisonLineIdentity(line: ProjectQuoteRevisionCostLineSnapshot): string {
  return JSON.stringify([
    line.category,
    line.edgeDirection === undefined ? line.description : null,
    line.edgeDirection ?? null,
    line.unit,
    line.sourceType,
    line.sourceId,
    line.tariffId ?? null,
    line.sourcePartIds ?? [],
    line.resourceType ?? null,
    line.resourceId ?? null,
    line.resourceUnit ?? null,
    line.hardwareId ?? null,
    line.hardwareUnit ?? null,
    line.hardwareFurnitureIds ?? [],
    line.furnitureIds ?? []
  ]);
}

function requireUniqueComparisonLineIdentity(
  line: ProjectQuoteRevisionCostLineSnapshot,
  identities: Set<string>,
  label: string
): void {
  const identity = comparisonLineIdentity(line) + JSON.stringify(line);
  if (identities.has(identity)) throw createSafeValidationError(label + " aynı teklif satır snapshot'ı yineleniyor.");
  identities.add(identity);
}

function sameOptionalArray(left: readonly string[] | undefined, right: readonly string[] | undefined): boolean {
  return JSON.stringify(left ?? []) === JSON.stringify(right ?? []);
}

function sameChangedLineIdentity(
  from: ProjectQuoteRevisionCostLineSnapshot,
  to: ProjectQuoteRevisionCostLineSnapshot
): boolean {
  return (
    from.category === to.category &&
    from.unit === to.unit &&
    from.sourceType === to.sourceType &&
    from.sourceId === to.sourceId &&
    from.tariffId === to.tariffId &&
    sameOptionalArray(from.sourcePartIds, to.sourcePartIds) &&
    from.edgeDirection === to.edgeDirection &&
    sameOptionalArray(from.furnitureIds, to.furnitureIds) &&
    from.resourceType === to.resourceType &&
    from.resourceId === to.resourceId &&
    from.resourceUnit === to.resourceUnit &&
    from.hardwareId === to.hardwareId &&
    from.hardwareUnit === to.hardwareUnit &&
    sameOptionalArray(from.hardwareFurnitureIds, to.hardwareFurnitureIds) &&
    (from.edgeDirection !== undefined || from.description === to.description)
  );
}


function requireSortedIdentifiersAllowEmpty(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || value.length > 10_000) throw createSafeValidationError(label + " en fazla 10.000 kimlik içeren bir liste olmalıdır.");
  const identifiers = value.map((item, index) => requireIdentifier(item, label + " " + (index + 1)));
  if (identifiers.some((id, index) => index > 0 && identifiers[index - 1] >= id)) throw createSafeValidationError(label + " sıralı ve benzersiz olmalıdır.");
  return identifiers;
}

function validateStockSheetGroupId(value: unknown, label: string): string {
  const groupId = requireText(value, label, 512);
  let parsed: unknown;
  try { parsed = JSON.parse(groupId) as unknown; } catch { throw createSafeValidationError(label + " kanonik JSON kimliği olmalıdır."); }
  if (!Array.isArray(parsed) || parsed.length !== 2 || typeof parsed[0] !== "string" ||
      parsed[0].trim() !== parsed[0] || parsed[0].length === 0 || typeof parsed[1] !== "number" ||
      !Number.isSafeInteger(parsed[1]) || parsed[1] <= 0 || JSON.stringify(parsed) !== groupId) {
    throw createSafeValidationError(label + " malzeme/kalınlık kimliğiyle uyuşmuyor.");
  }
  return groupId;
}

function validateStockSheetGroupSnapshot(value: unknown, currencyCode: string): ProjectQuoteStockSheetGroupSnapshot {
  if (!isRecord(value)) throw createSafeValidationError("Levha grubu snapshot nesne olmalıdır.");
  requireAllowedKeys(value, new Set([
    "groupId", "materialId", "thicknessMm", "sourcePartIds", "sheetCount",
    "pricePerSheetMinor", "stockSheetCostMinor", "currencyCode", "sourceReference"
  ]), "Levha grubu snapshot");
  requireRequiredKeys(value, new Set([
    "groupId", "materialId", "thicknessMm", "sourcePartIds", "sheetCount",
    "pricePerSheetMinor", "stockSheetCostMinor", "currencyCode"
  ]), "Levha grubu snapshot");
  const materialId = requireText(value.materialId, "Levha grubu malzeme kimliği", 240);
  if (typeof value.thicknessMm !== "number" || !Number.isFinite(value.thicknessMm) || value.thicknessMm <= 0) {
    throw createSafeValidationError("Levha grubu kalınlığı pozitif ve sonlu mm değeri olmalıdır.");
  }
  const thicknessTicks = Math.round(value.thicknessMm * 10);
  if (!Number.isSafeInteger(thicknessTicks) || thicknessTicks <= 0) throw createSafeValidationError("Levha grubu kalınlığı güvenli 0.1 mm grup anahtarına yuvarlanmalıdır.");
  const groupId = validateStockSheetGroupId(value.groupId, "Levha grubu kimliği");
  if (groupId !== JSON.stringify([materialId, thicknessTicks])) throw createSafeValidationError("Levha grubu kimliği malzeme ve normalize mm kalınlığıyla uyuşmuyor.");
  const sourcePartIds = requireSortedIdentifiersAllowEmpty(value.sourcePartIds, "Levha grubu Part kimlikleri");
  const sheetCount = requireSafeInteger(value.sheetCount, "Levha grubu levha adedi", 1);
  const pricePerSheetMinor = requireSafeInteger(value.pricePerSheetMinor, "Levha grubu birim fiyatı");
  const stockSheetCostMinor = requireSafeInteger(value.stockSheetCostMinor, "Levha grubu maliyeti");
  const expectedCost = BigInt(sheetCount) * BigInt(pricePerSheetMinor);
  if (expectedCost > BigInt(Number.MAX_SAFE_INTEGER) || expectedCost !== BigInt(stockSheetCostMinor)) {
    throw createSafeValidationError("Levha grubu maliyeti levha adedi ve birim fiyatıyla uyuşmuyor.");
  }
  const groupCurrencyCode = requireText(value.currencyCode, "Levha grubu para birimi", 3);
  if (!currencyPattern.test(groupCurrencyCode) || groupCurrencyCode !== currencyCode) throw createSafeValidationError("Levha grubu para birimi karşılaştırma para birimiyle uyuşmalıdır.");
  const sourceReference = value.sourceReference === undefined ? undefined : requireText(value.sourceReference, "Levha grubu fiyat referansı", 512);
  return {
    groupId, materialId, thicknessMm: value.thicknessMm, sourcePartIds, sheetCount,
    pricePerSheetMinor, stockSheetCostMinor, currencyCode: groupCurrencyCode,
    ...(sourceReference === undefined ? {} : { sourceReference })
  };
}

function validateStockSheetManifestCoverage(
  value: unknown, label: string
): ProjectQuoteRevisionStockSheetManifestComparison["from"] {
  if (!isRecord(value)) throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
  requireExactKeys(value, new Set(["basis", "materialCostBasisSchemaVersion", "manifestVersion", "partCount"]), label);
  const basis = value.basis;
  if (basis !== null && basis !== "net-consumption" && basis !== "stock-sheet-purchase") throw createSafeValidationError(label + " maliyet temeli desteklenmiyor.");
  const materialCostBasisSchemaVersion = value.materialCostBasisSchemaVersion;
  if (materialCostBasisSchemaVersion !== null && materialCostBasisSchemaVersion !== 1 && materialCostBasisSchemaVersion !== 2 && materialCostBasisSchemaVersion !== 3) throw createSafeValidationError(label + " maliyet temeli sürümü desteklenmiyor.");
  const manifestVersion = value.manifestVersion;
  if (manifestVersion !== null && manifestVersion !== 2) throw createSafeValidationError(label + " manifest sürümü desteklenmiyor.");
  const partCount = value.partCount === null ? null : requireSafeInteger(value.partCount, label + " Part adedi");
  if ((manifestVersion === 2) !== (partCount !== null)) throw createSafeValidationError(label + " manifest Part adedi v2 kapsamıyla uyuşmuyor.");
  if (basis === null && (materialCostBasisSchemaVersion !== null || manifestVersion !== null)) throw createSafeValidationError(label + " maliyet temeli olmayan snapshot manifest taşıyamaz.");
  // Net-consumption schema v3 stores yield assumptions, not a stock-sheet Part manifest.
  if (basis === "net-consumption" && ((materialCostBasisSchemaVersion !== 1 && materialCostBasisSchemaVersion !== 2 && materialCostBasisSchemaVersion !== 3) || manifestVersion !== null)) throw createSafeValidationError(label + " net tüketim kapsamı geçersiz.");
  if (basis === "stock-sheet-purchase") {
    if (materialCostBasisSchemaVersion !== 1 && materialCostBasisSchemaVersion !== 2) throw createSafeValidationError(label + " levha satın alma sürümü geçersiz.");
    if ((manifestVersion === 2 && materialCostBasisSchemaVersion !== 2) ||
        (manifestVersion === null && (materialCostBasisSchemaVersion !== 1 || partCount !== null))) throw createSafeValidationError(label + " levha satın alma manifest kapsamı geçersiz.");
  }
  return {
    basis: basis as ProjectQuoteRevisionStockSheetManifestComparison["from"]["basis"],
    materialCostBasisSchemaVersion: materialCostBasisSchemaVersion as ProjectQuoteRevisionStockSheetManifestComparison["from"]["materialCostBasisSchemaVersion"],
    manifestVersion: manifestVersion as ProjectQuoteRevisionStockSheetManifestComparison["from"]["manifestVersion"],
    partCount
  };
}

function validateStockSheetManifestComparison(value: unknown): ProjectQuoteRevisionStockSheetManifestComparison {
  if (!isRecord(value)) throw createSafeValidationError("Levha manifest karşılaştırması nesne olmalıdır.");
  requireExactKeys(value, new Set(["schemaVersion", "from", "to", "status", "counts", "changes"]), "Levha manifest karşılaştırması");
  if (value.schemaVersion !== 1) throw createSafeValidationError("Levha manifest karşılaştırma sürümü desteklenmiyor.");
  const from = validateStockSheetManifestCoverage(value.from, "Başlangıç manifest kapsamı");
  const to = validateStockSheetManifestCoverage(value.to, "Hedef manifest kapsamı");
  const expectedStatus = from.manifestVersion === 2 ? (to.manifestVersion === 2 ? "comparable" : "to-unavailable")
    : (to.manifestVersion === 2 ? "from-unavailable" : "both-unavailable");
  if (value.status !== expectedStatus) throw createSafeValidationError("Levha manifest karşılaştırma durumu kapsamla uyuşmuyor.");
  if (expectedStatus !== "comparable") {
    if (value.counts !== null || value.changes !== null) throw createSafeValidationError("Eksik manifest kapsamından Part sayaç veya farkı üretilemez.");
    return { schemaVersion: 1, from, to, status: expectedStatus as ProjectQuoteRevisionStockSheetManifestComparison["status"], counts: null, changes: null };
  }
  if (from.basis !== "stock-sheet-purchase" || to.basis !== "stock-sheet-purchase" ||
      from.materialCostBasisSchemaVersion !== 2 || to.materialCostBasisSchemaVersion !== 2 ||
      from.partCount === null || to.partCount === null) throw createSafeValidationError("Karşılaştırılabilir manifest iki doğrulanmış schema-v2 levha satın alma kapsamı gerektirir.");
  if (!isRecord(value.counts)) throw createSafeValidationError("Levha manifest sayaçları nesne olmalıdır.");
  requireExactKeys(value.counts, new Set(["fromPartCount", "toPartCount", "addedPartCount", "removedPartCount", "unchangedPartCount"]), "Levha manifest sayaçları");
  const counts = {
    fromPartCount: requireSafeInteger(value.counts.fromPartCount, "Başlangıç manifest Part adedi"),
    toPartCount: requireSafeInteger(value.counts.toPartCount, "Hedef manifest Part adedi"),
    addedPartCount: requireSafeInteger(value.counts.addedPartCount, "Eklenen manifest Part adedi"),
    removedPartCount: requireSafeInteger(value.counts.removedPartCount, "Kaldırılan manifest Part adedi"),
    unchangedPartCount: requireSafeInteger(value.counts.unchangedPartCount, "Değişmeyen manifest Part adedi")
  };
  if (counts.fromPartCount !== from.partCount || counts.toPartCount !== to.partCount ||
      counts.fromPartCount !== counts.removedPartCount + counts.unchangedPartCount ||
      counts.toPartCount !== counts.addedPartCount + counts.unchangedPartCount) throw createSafeValidationError("Levha manifest Part sayaçları kapsamla uzlaşmıyor.");
  if (!Array.isArray(value.changes) || value.changes.length > 10_000) throw createSafeValidationError("Levha manifest Part fark listesi geçersiz.");
  const changes: NonNullable<ProjectQuoteRevisionStockSheetManifestComparison["changes"]> = value.changes.map((entry, index) => {
    if (!isRecord(entry)) throw createSafeValidationError("Levha manifest farkı " + (index + 1) + " nesne olmalıdır.");
    requireExactKeys(entry, new Set(["type", "partId"]), "Levha manifest farkı");
    const type = entry.type;
    if (type !== "added" && type !== "removed") throw createSafeValidationError("Levha manifest fark türü geçersiz.");
    return { type, partId: requireIdentifier(entry.partId, "Levha manifest Part kimliği") };
  });
  if (changes.some((change, index) => index > 0 && changes[index - 1].partId >= change.partId) ||
      changes.filter(change => change.type === "added").length !== counts.addedPartCount ||
      changes.filter(change => change.type === "removed").length !== counts.removedPartCount ||
      changes.length !== counts.addedPartCount + counts.removedPartCount) throw createSafeValidationError("Levha manifest Part farkları sıralı ve sayaçlarla tutarlı olmalıdır.");
  return { schemaVersion: 1, from, to, status: "comparable", counts, changes };
}

function validateStockSheetPartOwnershipManifest(value: unknown): ProjectQuoteRevisionStockSheetPartOwnershipManifest {
  if (!isRecord(value)) throw createSafeValidationError("Levha Part sahipliği manifesti nesne olmalıdır.");
  requireExactKeys(value, new Set(["schemaVersion", "from", "to"]), "Levha Part sahipliği manifesti");
  if (value.schemaVersion !== 1) throw createSafeValidationError("Levha Part sahipliği manifest sürümü desteklenmiyor.");

  const validateGroups = (
    rawGroups: unknown,
    label: string
  ): ProjectQuoteRevisionStockSheetPartOwnershipGroup[] => {
    if (!Array.isArray(rawGroups) || rawGroups.length > 10_000) {
      throw createSafeValidationError(label + " en fazla 10.000 levha grubu içermelidir.");
    }
    const groups = rawGroups.map((entry, index) => {
      if (!isRecord(entry)) throw createSafeValidationError(label + " grubu " + (index + 1) + " nesne olmalıdır.");
      requireExactKeys(entry, new Set(["groupId", "sourcePartIds"]), label + " grubu");
      return {
        groupId: validateStockSheetGroupId(entry.groupId, label + " grup kimliği"),
        sourcePartIds: requireSortedIdentifiersAllowEmpty(entry.sourcePartIds, label + " Part kimlikleri")
      };
    });
    if (groups.some((group, index) => index > 0 && groups[index - 1].groupId >= group.groupId)) {
      throw createSafeValidationError(label + " grup kimlikleri benzersiz ve sıralı olmalıdır.");
    }
    const ownedPartIds = new Set<string>();
    for (const group of groups) {
      for (const partId of group.sourcePartIds) {
        if (ownedPartIds.has(partId)) throw createSafeValidationError(label + " içinde bir Part birden fazla levha grubuna atanamaz.");
        ownedPartIds.add(partId);
      }
    }
    return groups;
  };

  return {
    schemaVersion: 1,
    from: validateGroups(value.from, "Başlangıç Part sahipliği"),
    to: validateGroups(value.to, "Hedef Part sahipliği")
  };
}

function validateStockSheetGroupChange(value: unknown, currencyCode: string): ProjectQuoteRevisionStockSheetGroupChange {
  if (!isRecord(value)) throw createSafeValidationError("Levha grubu farkı nesne olmalıdır.");
  requireExactKeys(value, new Set(["type", "groupId", "from", "to", "changedFields"]), "Levha grubu farkı");
  if (value.type !== "added" && value.type !== "removed" && value.type !== "changed") throw createSafeValidationError("Levha grubu fark türü desteklenmiyor.");
  const groupId = validateStockSheetGroupId(value.groupId, "Levha grubu fark kimliği");
  const from = value.from === null ? null : validateStockSheetGroupSnapshot(value.from, currencyCode);
  const to = value.to === null ? null : validateStockSheetGroupSnapshot(value.to, currencyCode);
  if ((from !== null && from.groupId !== groupId) || (to !== null && to.groupId !== groupId)) throw createSafeValidationError("Levha grubu fark kimliği snapshot kimliğiyle uyuşmuyor.");
  if (!Array.isArray(value.changedFields)) throw createSafeValidationError("Levha grubu changedFields listesi olmalıdır.");
  const allowedFields = new Set(["sourcePartIds", "sheetCount", "pricePerSheetMinor", "stockSheetCostMinor", "sourceReference"]);
  const changedFields = value.changedFields.map(field => {
    if (typeof field !== "string" || !allowedFields.has(field)) throw createSafeValidationError("Levha grubu changedFields anahtarı desteklenmiyor.");
    return field as ProjectQuoteRevisionStockSheetGroupChangedField;
  });
  if (value.type === "added") {
    if (from !== null || to === null || changedFields.length !== 0) throw createSafeValidationError("Eklenen levha grubu yalnızca hedef snapshot içermelidir.");
  } else if (value.type === "removed") {
    if (from === null || to !== null || changedFields.length !== 0) throw createSafeValidationError("Kaldırılan levha grubu yalnızca başlangıç snapshot içermelidir.");
  } else {
    if (from === null || to === null) throw createSafeValidationError("Değişen levha grubu iki snapshot içermelidir.");
    const expectedFields: ProjectQuoteRevisionStockSheetGroupChangedField[] = [];
    if (JSON.stringify(from.sourcePartIds) !== JSON.stringify(to.sourcePartIds)) expectedFields.push("sourcePartIds");
    if (from.sheetCount !== to.sheetCount) expectedFields.push("sheetCount");
    if (from.pricePerSheetMinor !== to.pricePerSheetMinor) expectedFields.push("pricePerSheetMinor");
    if (from.stockSheetCostMinor !== to.stockSheetCostMinor) expectedFields.push("stockSheetCostMinor");
    if ((from.sourceReference ?? null) !== (to.sourceReference ?? null)) expectedFields.push("sourceReference");
    if (expectedFields.length === 0 || JSON.stringify(changedFields) !== JSON.stringify(expectedFields)) throw createSafeValidationError("Levha grubu changedFields snapshot farkları ve sabit sıralamayla uyuşmuyor.");
  }
  return { type: value.type, groupId, from, to, changedFields };
}

type ExpectedQuoteComparison = Pick<
  ProjectQuoteRevisionComparison,
  "projectId" | "fromRevisionId" | "fromRevisionNumber" | "toRevisionId" | "toRevisionNumber" |
  "currencyCode" | "fromGrandTotalMinor" | "toGrandTotalMinor" | "grandTotalDeltaMinor" | "categoryDeltasMinor"
>;

function validateStockSheetGroupComparison(value: unknown, expected: ExpectedQuoteComparison): ProjectQuoteRevisionStockSheetGroupComparison {
  if (!isRecord(value)) throw createSafeValidationError("Levha grubu teklif karşılaştırması nesne olmalıdır.");
  if (value.schemaVersion !== 1 && value.schemaVersion !== 2) throw createSafeValidationError("Levha grubu teklif karşılaştırma sürümü desteklenmiyor.");
  const nestedSchemaVersion = value.schemaVersion as 1 | 2;
  const groupComparisonKeys = new Set([
    "schemaVersion", "projectId", "fromRevisionId", "fromRevisionNumber", "toRevisionId", "toRevisionNumber",
    "currencyCode", "fromStockSheetCostMinor", "toStockSheetCostMinor", "stockSheetCostDeltaMinor",
    "fromSheetCount", "toSheetCount", "sheetCountDelta", "fromMaterialCategoryTotalMinor",
    "toMaterialCategoryTotalMinor", "materialCategoryDeltaMinor", "fromGrandTotalMinor",
    "toGrandTotalMinor", "grandTotalDeltaMinor", "categoryDeltasMinor", "groupCounts",
    "stockSheetPartCounts", "stockSheetPartChanges", "stockSheetManifestComparison", "groupChanges",
    ...(nestedSchemaVersion === 2 ? ["partOwnershipManifest"] : [])
  ]);
  requireExactKeys(value, groupComparisonKeys, "Levha grubu teklif karşılaştırması");
  const projectId = requireIdentifier(value.projectId, "Levha grubu proje kimliği");
  const fromRevisionId = requireIdentifier(value.fromRevisionId, "Levha grubu başlangıç revizyonu");
  const toRevisionId = requireIdentifier(value.toRevisionId, "Levha grubu hedef revizyonu");
  const fromRevisionNumber = requireSafeInteger(value.fromRevisionNumber, "Levha grubu başlangıç revizyon numarası", 1);
  const toRevisionNumber = requireSafeInteger(value.toRevisionNumber, "Levha grubu hedef revizyon numarası", 1);
  if (toRevisionNumber <= fromRevisionNumber || fromRevisionId === toRevisionId) throw createSafeValidationError("Levha grubu hedef revizyonu başlangıç revizyonundan yeni olmalıdır.");
  if (projectId !== expected.projectId || fromRevisionId !== expected.fromRevisionId ||
      fromRevisionNumber !== expected.fromRevisionNumber || toRevisionId !== expected.toRevisionId ||
      toRevisionNumber !== expected.toRevisionNumber) throw createSafeValidationError("Levha grubu revizyon kimlikleri ana karşılaştırmayla uyuşmuyor.");

  const currencyCode = requireText(value.currencyCode, "Levha grubu para birimi", 3);
  if (!currencyPattern.test(currencyCode) || currencyCode !== expected.currencyCode) throw createSafeValidationError("Levha grubu para birimi ana karşılaştırmayla uyuşmuyor.");
  const fromStockSheetCostMinor = requireSafeInteger(value.fromStockSheetCostMinor, "Başlangıç levha maliyeti");
  const toStockSheetCostMinor = requireSafeInteger(value.toStockSheetCostMinor, "Hedef levha maliyeti");
  const stockSheetCostDeltaMinor = requireSafeInteger(value.stockSheetCostDeltaMinor, "Levha maliyet farkı", Number.MIN_SAFE_INTEGER);
  if (BigInt(toStockSheetCostMinor) - BigInt(fromStockSheetCostMinor) !== BigInt(stockSheetCostDeltaMinor)) throw createSafeValidationError("Levha maliyet farkı başlangıç/hedef toplamlarıyla uyuşmuyor.");
  const fromSheetCount = requireSafeInteger(value.fromSheetCount, "Başlangıç levha adedi");
  const toSheetCount = requireSafeInteger(value.toSheetCount, "Hedef levha adedi");
  const sheetCountDelta = requireSafeInteger(value.sheetCountDelta, "Levha adedi farkı", Number.MIN_SAFE_INTEGER);
  if (BigInt(toSheetCount) - BigInt(fromSheetCount) !== BigInt(sheetCountDelta)) throw createSafeValidationError("Levha adedi farkı başlangıç/hedef adetleriyle uyuşmuyor.");
  const fromMaterialCategoryTotalMinor = requireSafeInteger(value.fromMaterialCategoryTotalMinor, "Başlangıç malzeme kategori toplamı");
  const toMaterialCategoryTotalMinor = requireSafeInteger(value.toMaterialCategoryTotalMinor, "Hedef malzeme kategori toplamı");
  const materialCategoryDeltaMinor = requireSafeInteger(value.materialCategoryDeltaMinor, "Malzeme kategori farkı", Number.MIN_SAFE_INTEGER);
  if (BigInt(toMaterialCategoryTotalMinor) - BigInt(fromMaterialCategoryTotalMinor) !== BigInt(materialCategoryDeltaMinor)) throw createSafeValidationError("Malzeme kategori farkı başlangıç/hedef toplamlarıyla uyuşmuyor.");
  const fromGrandTotalMinor = requireSafeInteger(value.fromGrandTotalMinor, "Levha grubu başlangıç genel toplamı");
  const toGrandTotalMinor = requireSafeInteger(value.toGrandTotalMinor, "Levha grubu hedef genel toplamı");
  const grandTotalDeltaMinor = requireSafeInteger(value.grandTotalDeltaMinor, "Levha grubu genel toplam farkı", Number.MIN_SAFE_INTEGER);
  if (fromGrandTotalMinor !== expected.fromGrandTotalMinor || toGrandTotalMinor !== expected.toGrandTotalMinor ||
      grandTotalDeltaMinor !== expected.grandTotalDeltaMinor ||
      BigInt(toGrandTotalMinor) - BigInt(fromGrandTotalMinor) !== BigInt(grandTotalDeltaMinor)) throw createSafeValidationError("Levha grubu genel toplamları ana karşılaştırmayla uyuşmuyor.");

  if (!isRecord(value.categoryDeltasMinor)) throw createSafeValidationError("Levha grubu kategori farkları nesne olmalıdır.");
  requireExactKeys(value.categoryDeltasMinor, categoryKeys, "Levha grubu kategori farkları");
  const categoryDeltasMinor = {} as Record<ProjectQuoteCostCategory, number>;
  let categoryDeltaTotal = 0n;
  for (const category of categories) {
    const delta = requireSafeInteger(value.categoryDeltasMinor[category], "Levha grubu " + category + " kategori farkı", Number.MIN_SAFE_INTEGER);
    if (delta !== expected.categoryDeltasMinor[category]) throw createSafeValidationError("Levha grubu kategori farkları ana karşılaştırmayla uyuşmuyor.");
    categoryDeltasMinor[category] = delta;
    categoryDeltaTotal += BigInt(delta);
  }
  if (categoryDeltaTotal !== BigInt(grandTotalDeltaMinor) || categoryDeltasMinor.material !== materialCategoryDeltaMinor) throw createSafeValidationError("Levha grubu kategori farkları malzeme/genel toplamla uzlaşmıyor.");

  if (!isRecord(value.groupCounts)) throw createSafeValidationError("Levha grubu sayaçları nesne olmalıdır.");
  requireExactKeys(value.groupCounts, new Set(["addedGroupCount", "removedGroupCount", "changedGroupCount", "unchangedGroupCount"]), "Levha grubu sayaçları");
  const groupCounts = {
    addedGroupCount: requireSafeInteger(value.groupCounts.addedGroupCount, "Eklenen levha grubu adedi"),
    removedGroupCount: requireSafeInteger(value.groupCounts.removedGroupCount, "Kaldırılan levha grubu adedi"),
    changedGroupCount: requireSafeInteger(value.groupCounts.changedGroupCount, "Değişen levha grubu adedi"),
    unchangedGroupCount: requireSafeInteger(value.groupCounts.unchangedGroupCount, "Değişmeyen levha grubu adedi")
  };

  if (!isRecord(value.stockSheetPartCounts)) throw createSafeValidationError("Levha Part sayaçları nesne olmalıdır.");
  requireExactKeys(value.stockSheetPartCounts, new Set([
    "fromPartCount", "toPartCount", "addedPartCount", "removedPartCount", "movedPartCount", "unchangedPartCount"
  ]), "Levha Part sayaçları");
  const stockSheetPartCounts: ProjectQuoteRevisionStockSheetPartChangeCounts = {
    fromPartCount: requireSafeInteger(value.stockSheetPartCounts.fromPartCount, "Başlangıç levha Part adedi"),
    toPartCount: requireSafeInteger(value.stockSheetPartCounts.toPartCount, "Hedef levha Part adedi"),
    addedPartCount: requireSafeInteger(value.stockSheetPartCounts.addedPartCount, "Eklenen levha Part adedi"),
    removedPartCount: requireSafeInteger(value.stockSheetPartCounts.removedPartCount, "Kaldırılan levha Part adedi"),
    movedPartCount: requireSafeInteger(value.stockSheetPartCounts.movedPartCount, "Taşınan levha Part adedi"),
    unchangedPartCount: requireSafeInteger(value.stockSheetPartCounts.unchangedPartCount, "Değişmeyen levha Part adedi")
  };
  if (stockSheetPartCounts.fromPartCount !== stockSheetPartCounts.removedPartCount + stockSheetPartCounts.movedPartCount + stockSheetPartCounts.unchangedPartCount ||
      stockSheetPartCounts.toPartCount !== stockSheetPartCounts.addedPartCount + stockSheetPartCounts.movedPartCount + stockSheetPartCounts.unchangedPartCount) throw createSafeValidationError("Levha Part sayaçları başlangıç/hedef üyelikleriyle uzlaşmıyor.");

  if (!Array.isArray(value.stockSheetPartChanges) || value.stockSheetPartChanges.length > 10_000) throw createSafeValidationError("Levha Part fark listesi geçersiz.");
  const stockSheetPartChanges: ProjectQuoteRevisionStockSheetPartChange[] = value.stockSheetPartChanges.map((entry, index) => {
    if (!isRecord(entry)) throw createSafeValidationError("Levha Part farkı " + (index + 1) + " nesne olmalıdır.");
    requireExactKeys(entry, new Set(["type", "partId", "fromGroupId", "toGroupId"]), "Levha Part farkı");
    if (entry.type !== "added" && entry.type !== "removed" && entry.type !== "moved") throw createSafeValidationError("Levha Part fark türü desteklenmiyor.");
    const partId = requireIdentifier(entry.partId, "Levha Part kimliği");
    const fromGroupId = entry.fromGroupId === null ? null : validateStockSheetGroupId(entry.fromGroupId, "Başlangıç levha grup kimliği");
    const toGroupId = entry.toGroupId === null ? null : validateStockSheetGroupId(entry.toGroupId, "Hedef levha grup kimliği");
    if ((entry.type === "added" && (fromGroupId !== null || toGroupId === null)) ||
        (entry.type === "removed" && (fromGroupId === null || toGroupId !== null)) ||
        (entry.type === "moved" && (fromGroupId === null || toGroupId === null || fromGroupId === toGroupId))) throw createSafeValidationError("Levha Part fark türü grup kimlikleriyle uyuşmuyor.");
    return { type: entry.type, partId, fromGroupId, toGroupId };
  });
  if (stockSheetPartChanges.some((change, index) => index > 0 && stockSheetPartChanges[index - 1].partId >= change.partId) ||
      stockSheetPartChanges.filter(change => change.type === "added").length !== stockSheetPartCounts.addedPartCount ||
      stockSheetPartChanges.filter(change => change.type === "removed").length !== stockSheetPartCounts.removedPartCount ||
      stockSheetPartChanges.filter(change => change.type === "moved").length !== stockSheetPartCounts.movedPartCount ||
      stockSheetPartChanges.length !== stockSheetPartCounts.addedPartCount + stockSheetPartCounts.removedPartCount + stockSheetPartCounts.movedPartCount) throw createSafeValidationError("Levha Part farkları sıralı ve sayaçlarla tutarlı olmalıdır.");

  const stockSheetManifestComparison = validateStockSheetManifestComparison(value.stockSheetManifestComparison);
  if (stockSheetManifestComparison.status === "comparable") {
    if (stockSheetManifestComparison.counts === null || stockSheetManifestComparison.changes === null) throw createSafeValidationError("Karşılaştırılabilir manifest sayaç/fark verisi eksik.");
    if (stockSheetPartCounts.fromPartCount !== stockSheetManifestComparison.counts.fromPartCount ||
        stockSheetPartCounts.toPartCount !== stockSheetManifestComparison.counts.toPartCount) throw createSafeValidationError("Levha grubu Part sayaçları aggregate manifest kapsamıyla uyuşmuyor.");
    const expectedManifestChanges = stockSheetPartChanges.filter(change => change.type !== "moved").map(change => ({ type: change.type, partId: change.partId }));
    if (JSON.stringify(stockSheetManifestComparison.changes) !== JSON.stringify(expectedManifestChanges)) throw createSafeValidationError("Levha grubu Part ekleme/kaldırma farkları aggregate manifestle uyuşmuyor.");
  }

  if (!Array.isArray(value.groupChanges) || value.groupChanges.length > 10_000) throw createSafeValidationError("Levha grubu fark listesi geçersiz.");
  const groupChanges = value.groupChanges.map(entry => validateStockSheetGroupChange(entry, currencyCode));
  if (groupChanges.some((change, index) => index > 0 && groupChanges[index - 1].groupId >= change.groupId) ||
      groupChanges.filter(change => change.type === "added").length !== groupCounts.addedGroupCount ||
      groupChanges.filter(change => change.type === "removed").length !== groupCounts.removedGroupCount ||
      groupChanges.filter(change => change.type === "changed").length !== groupCounts.changedGroupCount ||
      groupChanges.length !== groupCounts.addedGroupCount + groupCounts.removedGroupCount + groupCounts.changedGroupCount) throw createSafeValidationError("Levha grubu farkları sıralı ve sayaçlarla tutarlı olmalıdır.");
  const groupCostDelta = groupChanges.reduce((total, change) =>
    total + BigInt(change.to?.stockSheetCostMinor ?? 0) - BigInt(change.from?.stockSheetCostMinor ?? 0), 0n);
  const groupSheetCountDelta = groupChanges.reduce((total, change) =>
    total + BigInt(change.to?.sheetCount ?? 0) - BigInt(change.from?.sheetCount ?? 0), 0n);
  if (groupCostDelta !== BigInt(stockSheetCostDeltaMinor) || groupSheetCountDelta !== BigInt(sheetCountDelta)) throw createSafeValidationError("Levha grubu farkları toplam maliyet ve levha adedi farkıyla uzlaşmıyor.");
  const partOwnershipManifest = nestedSchemaVersion === 2
    ? validateStockSheetPartOwnershipManifest(value.partOwnershipManifest)
    : undefined;
  const fromPartOwners = new Map<string, string>(), toPartOwners = new Map<string, string>();
  const addPartOwners = (
    side: string,
    groupId: string,
    sourcePartIds: readonly string[],
    owners: Map<string, string>
  ): void => {
    for (const partId of sourcePartIds) {
      if (owners.has(partId)) throw createSafeValidationError(side + " revizyonunda Part birden fazla levha grubuna atanamaz.");
      owners.set(partId, groupId);
    }
  };

  if (partOwnershipManifest !== undefined) {
    const fromGroups = new Map<string, ProjectQuoteRevisionStockSheetPartOwnershipGroup>(
      partOwnershipManifest.from.map(group => [group.groupId, group] as const)
    );
    const toGroups = new Map<string, ProjectQuoteRevisionStockSheetPartOwnershipGroup>(
      partOwnershipManifest.to.map(group => [group.groupId, group] as const)
    );
    const expectedFromGroupCount = groupCounts.removedGroupCount + groupCounts.changedGroupCount + groupCounts.unchangedGroupCount;
    const expectedToGroupCount = groupCounts.addedGroupCount + groupCounts.changedGroupCount + groupCounts.unchangedGroupCount;
    if (partOwnershipManifest.from.length !== expectedFromGroupCount ||
        partOwnershipManifest.to.length !== expectedToGroupCount) {
      throw createSafeValidationError("Tam Part sahipliği manifesti grup sayılarıyla uzlaşmıyor.");
    }

    const changedGroupIds = new Set(groupChanges.map(change => change.groupId));
    for (const change of groupChanges) {
      const fromGroup = fromGroups.get(change.groupId);
      const toGroup = toGroups.get(change.groupId);
      if ((change.from === null && fromGroup !== undefined) ||
          (change.from !== null && (fromGroup === undefined ||
            JSON.stringify(fromGroup.sourcePartIds) !== JSON.stringify(change.from.sourcePartIds))) ||
          (change.to === null && toGroup !== undefined) ||
          (change.to !== null && (toGroup === undefined ||
            JSON.stringify(toGroup.sourcePartIds) !== JSON.stringify(change.to.sourcePartIds)))) {
        throw createSafeValidationError("Part sahipliği manifesti değişen levha grubu snapshot'larıyla uyuşmuyor.");
      }
    }

    const allGroupIds = new Set([...fromGroups.keys(), ...toGroups.keys()]);
    for (const groupId of allGroupIds) {
      if (changedGroupIds.has(groupId)) continue;
      const fromGroup = fromGroups.get(groupId);
      const toGroup = toGroups.get(groupId);
      if (fromGroup === undefined || toGroup === undefined ||
          JSON.stringify(fromGroup.sourcePartIds) !== JSON.stringify(toGroup.sourcePartIds)) {
        throw createSafeValidationError("Değişmeyen levha grubunun tam Part üyeliği iki revizyonda aynı olmalıdır.");
      }
    }

    for (const group of partOwnershipManifest.from) addPartOwners("Başlangıç", group.groupId, group.sourcePartIds, fromPartOwners);
    for (const group of partOwnershipManifest.to) addPartOwners("Hedef", group.groupId, group.sourcePartIds, toPartOwners);
  } else {
    for (const change of groupChanges) {
      if (change.from !== null) addPartOwners("Başlangıç", change.groupId, change.from.sourcePartIds, fromPartOwners);
      if (change.to !== null) addPartOwners("Hedef", change.groupId, change.to.sourcePartIds, toPartOwners);
    }
  }

  const expectedPartChanges: ProjectQuoteRevisionStockSheetPartChange[] = [];
  const affectedPartIds = [...new Set([...fromPartOwners.keys(), ...toPartOwners.keys()])].sort();
  for (const partId of affectedPartIds) {
    const fromGroupId = fromPartOwners.get(partId) ?? null;
    const toGroupId = toPartOwners.get(partId) ?? null;
    if (fromGroupId === null && toGroupId !== null) {
      expectedPartChanges.push({ type: "added", partId, fromGroupId: null, toGroupId });
    } else if (fromGroupId !== null && toGroupId === null) {
      expectedPartChanges.push({ type: "removed", partId, fromGroupId, toGroupId: null });
    } else if (fromGroupId !== null && toGroupId !== null && fromGroupId !== toGroupId) {
      expectedPartChanges.push({ type: "moved", partId, fromGroupId, toGroupId });
    }
  }
  if (partOwnershipManifest !== undefined) {
    const expectedPartCounts = {
      fromPartCount: fromPartOwners.size,
      toPartCount: toPartOwners.size,
      addedPartCount: expectedPartChanges.filter(change => change.type === "added").length,
      removedPartCount: expectedPartChanges.filter(change => change.type === "removed").length,
      movedPartCount: expectedPartChanges.filter(change => change.type === "moved").length,
      unchangedPartCount: [...fromPartOwners].filter(([partId, groupId]) => toPartOwners.get(partId) === groupId).length
    };
    if (JSON.stringify(expectedPartCounts) !== JSON.stringify(stockSheetPartCounts)) {
      throw createSafeValidationError("Tam Part sahipliği manifesti Part sayaçlarıyla uzlaşmıyor.");
    }
  }
  if (JSON.stringify(expectedPartChanges) !== JSON.stringify(stockSheetPartChanges)) {
    throw createSafeValidationError("Levha Part sahipliği farkları tam grup manifestiyle uyuşmuyor.");
  }

  return {
    schemaVersion: nestedSchemaVersion, projectId, fromRevisionId, fromRevisionNumber, toRevisionId, toRevisionNumber, currencyCode,
    fromStockSheetCostMinor, toStockSheetCostMinor, stockSheetCostDeltaMinor, fromSheetCount, toSheetCount, sheetCountDelta,
    fromMaterialCategoryTotalMinor, toMaterialCategoryTotalMinor, materialCategoryDeltaMinor,
    fromGrandTotalMinor, toGrandTotalMinor, grandTotalDeltaMinor, categoryDeltasMinor, groupCounts,
    stockSheetPartCounts, stockSheetPartChanges,
    ...(partOwnershipManifest === undefined ? {} : { partOwnershipManifest }),
    stockSheetManifestComparison, groupChanges
  };
}


const materialYieldComparisonKeys = new Set(["from", "to"]);
const materialYieldBasisSnapshotKeys = new Set(["basis", "materialCostBasisSchemaVersion", "materialYield"]);
const materialYieldSnapshotKeys = new Set(["schemaVersion", "inputs", "summary"]);
const materialYieldInputKeys = new Set(["materialId", "thicknessMm", "yieldPercent"]);
const materialYieldSummaryKeys = new Set([
  "status", "lineCount", "configuredLineCount", "unconfiguredLineCount", "lines",
  "totalNetAreaM2", "totalGrossAreaM2", "totalWasteAreaM2", "diagnostics"
]);
const materialYieldLineKeysV1 = new Set([
  "material", "materialId", "thicknessMm", "partIds", "netAreaM2", "status",
  "yieldPercent", "grossAreaM2", "wasteAreaM2"
]);
const materialYieldLineKeysV2 = new Set([...materialYieldLineKeysV1, "totalQuantity"]);

function materialYieldAreaMicros(value: unknown, label: string, allowZero = false): bigint {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || (!allowZero && value === 0)) {
    throw createSafeValidationError(label + " geçerli bir m² alanı olmalıdır.");
  }
  const scaled = value * 1_000_000;
  const rounded = Math.round(scaled);
  if (!Number.isSafeInteger(rounded) || rounded < 0 || (!allowZero && rounded === 0) ||
      Math.abs(scaled - rounded) > 1e-4) {
    throw createSafeValidationError(label + " 0.000001 m² hassasiyetinde olmalıdır.");
  }
  return BigInt(rounded);
}

function materialYieldThickness(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 ||
      !Number.isSafeInteger(Math.round(value * 10)) ||
      Math.abs(Math.round(value * 10) / 10 - value) > 1e-9) {
    throw createSafeValidationError(label + " pozitif ve 0.1 mm hassasiyetinde olmalıdır.");
  }
  return value;
}

function materialYieldPercent(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 100) {
    throw createSafeValidationError(label + " 0'dan büyük ve 100'e eşit veya küçük bir yüzde olmalıdır.");
  }
  const basisPoints = Math.round(value * 100);
  if (!Number.isSafeInteger(basisPoints) || basisPoints < 1 || basisPoints > 10_000 ||
      Math.abs(value - basisPoints / 100) > 1e-8) {
    throw createSafeValidationError(label + " 0.01 yüzde puanı hassasiyetinde olmalıdır.");
  }
  return basisPoints / 100;
}

function validateMaterialYieldSnapshot(
  value: unknown
): NonNullable<ProjectQuoteRevisionMaterialYieldBasisSnapshot["materialYield"]> {
  if (!isRecord(value)) throw createSafeValidationError("Malzeme verim snapshot nesnesi olmalıdır.");
  requireExactKeys(value, materialYieldSnapshotKeys, "Malzeme verim snapshot'ı");
  if ((value.schemaVersion !== 1 && value.schemaVersion !== 2) || !Array.isArray(value.inputs) ||
      value.inputs.length === 0 || value.inputs.length > 10_000) {
    throw createSafeValidationError("Malzeme verim snapshot sürümü veya girdi sayısı geçersiz.");
  }

  const inputsByKey = new Map<string, number>();
  const inputs = Array.from(value.inputs, (raw, index) => {
    if (!isRecord(raw)) throw createSafeValidationError("Malzeme verim girdisi " + (index + 1) + " geçersiz.");
    requireExactKeys(raw, materialYieldInputKeys, "Malzeme verim girdisi");
    const materialId = requireText(raw.materialId, "Verim malzeme kimliği", 64);
    if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(materialId)) {
      throw createSafeValidationError("Verim malzeme kimliği katalog biçiminde olmalıdır.");
    }
    const thicknessMm = materialYieldThickness(raw.thicknessMm, "Verim kalınlığı");
    const yieldPercent = materialYieldPercent(raw.yieldPercent, "Verim yüzdesi");
    const key = JSON.stringify([materialId, Math.round(thicknessMm * 10)]);
    if (inputsByKey.has(key)) throw createSafeValidationError("Verim girdileri yinelenen malzeme/kalınlık içeriyor.");
    inputsByKey.set(key, yieldPercent);
    return { materialId, thicknessMm, yieldPercent };
  });
  const inputKeysInOrder = inputs.map(input =>
    JSON.stringify([input.materialId, Math.round(input.thicknessMm * 10)])
  );

  if (!isRecord(value.summary)) throw createSafeValidationError("Malzeme verim özeti bulunmalıdır.");
  const summary = value.summary;
  requireExactKeys(summary, materialYieldSummaryKeys, "Malzeme verim özeti");
  if (summary.status !== "ready") throw createSafeValidationError("Karşılaştırma yalnızca hazır malzeme verim snapshot'ı taşıyabilir.");
  const lineCount = requireSafeInteger(summary.lineCount, "Verim satır sayısı", 1);
  if (lineCount !== inputs.length ||
      requireSafeInteger(summary.configuredLineCount, "Yapılandırılmış verim satırı", 0) !== lineCount ||
      requireSafeInteger(summary.unconfiguredLineCount, "Eksik verim satırı", 0) !== 0 ||
      !Array.isArray(summary.lines) || summary.lines.length !== lineCount ||
      !Array.isArray(summary.diagnostics) || summary.diagnostics.length !== 0) {
    throw createSafeValidationError("Verim özeti tüm malzeme gruplarını eksiksiz kapsamalıdır.");
  }

  const usedInputs = new Set<string>();
  const seenPartIds = new Set<string>();
  const lines = Array.from(summary.lines, (rawLine, index) => {
    if (!isRecord(rawLine)) throw createSafeValidationError("Verim özeti satırı " + (index + 1) + " geçersiz.");
    requireExactKeys(rawLine, value.schemaVersion === 1 ? materialYieldLineKeysV1 : materialYieldLineKeysV2, "Verim özeti satırı");
    if (rawLine.status !== "ready") throw createSafeValidationError("Verim özeti yalnızca hazır satırlar içerebilir.");
    const material = requireText(rawLine.material, "Verim malzeme adı", 240);
    const materialId = requireText(rawLine.materialId, "Verim malzeme kimliği", 64);
    if (!/^[a-z0-9][a-z0-9._-]{0,63}$/.test(materialId)) {
      throw createSafeValidationError("Verim satır malzeme kimliği katalog biçiminde olmalıdır.");
    }
    const thicknessMm = materialYieldThickness(rawLine.thicknessMm, "Verim satır kalınlığı");
    const key = JSON.stringify([materialId, Math.round(thicknessMm * 10)]);
    if (inputKeysInOrder[index] !== key) {
      throw createSafeValidationError("Verim girdileri ve özet satırları aynı malzeme/kalınlık sırasını izlemelidir.");
    }
    const yieldPercent = inputsByKey.get(key);
    if (yieldPercent === undefined || rawLine.yieldPercent !== yieldPercent || usedInputs.has(key)) {
      throw createSafeValidationError("Verim satırı açık kullanıcı girdisiyle eşleşmelidir.");
    }
    usedInputs.add(key);

    const net = materialYieldAreaMicros(rawLine.netAreaM2, "Net verim alanı");
    const gross = materialYieldAreaMicros(rawLine.grossAreaM2, "Brüt verim alanı");
    const waste = materialYieldAreaMicros(rawLine.wasteAreaM2, "Fire verim alanı", true);
    const basisPoints = Math.round(yieldPercent * 100);
    const expectedGross = (net * 10_000n + BigInt(basisPoints) / 2n) / BigInt(basisPoints);
    if (gross !== expectedGross || waste !== gross - net) {
      throw createSafeValidationError("Brüt/fire alanı açık verim yüzdesiyle uyuşmuyor.");
    }

    if (!Array.isArray(rawLine.partIds) || rawLine.partIds.length === 0 || rawLine.partIds.length > 10_000) {
      throw createSafeValidationError("Verim Part kapsamı geçersiz.");
    }
    const partIds = Array.from(rawLine.partIds, (partId, partIndex) =>
      requireIdentifier(partId, "Verim Part kimliği " + (partIndex + 1))
    );
    if (new Set(partIds).size !== partIds.length || partIds.some(partId => seenPartIds.has(partId))) {
      throw createSafeValidationError("Verim Part kimlikleri yinelenemez veya birden fazla malzeme grubuna atanamaz.");
    }
    for (const partId of partIds) seenPartIds.add(partId);
    const totalQuantity = value.schemaVersion === 2
      ? requireSafeInteger(rawLine.totalQuantity, "Verim toplam Part adedi", partIds.length)
      : undefined;
    return {
      material, materialId, thicknessMm, partIds,
      ...(totalQuantity === undefined ? {} : { totalQuantity }),
      netAreaM2: Number(net) / 1_000_000,
      status: "ready" as const,
      yieldPercent,
      grossAreaM2: Number(gross) / 1_000_000,
      wasteAreaM2: Number(waste) / 1_000_000
    };
  });

  const totalNet = lines.reduce((sum, line) => sum + materialYieldAreaMicros(line.netAreaM2, "Toplam net alan"), 0n);
  const totalGross = lines.reduce((sum, line) => sum + materialYieldAreaMicros(line.grossAreaM2, "Toplam brüt alan"), 0n);
  const totalWaste = lines.reduce((sum, line) => sum + materialYieldAreaMicros(line.wasteAreaM2, "Toplam fire alanı", true), 0n);
  if (usedInputs.size !== inputsByKey.size ||
      materialYieldAreaMicros(summary.totalNetAreaM2, "Toplam net alan") !== totalNet ||
      materialYieldAreaMicros(summary.totalGrossAreaM2, "Toplam brüt alan") !== totalGross ||
      materialYieldAreaMicros(summary.totalWasteAreaM2, "Toplam fire alanı", true) !== totalWaste ||
      totalGross - totalNet !== totalWaste) {
    throw createSafeValidationError("Verim snapshot toplamları satır toplamlarıyla uyuşmuyor.");
  }

  return {
    schemaVersion: value.schemaVersion,
    inputs,
    summary: {
      status: "ready",
      lineCount,
      configuredLineCount: lineCount,
      unconfiguredLineCount: 0,
      lines,
      totalNetAreaM2: Number(totalNet) / 1_000_000,
      totalGrossAreaM2: Number(totalGross) / 1_000_000,
      totalWasteAreaM2: Number(totalWaste) / 1_000_000,
      diagnostics: []
    }
  };
}

function validateMaterialYieldBasisSnapshot(
  value: unknown,
  label: string
): ProjectQuoteRevisionMaterialYieldBasisSnapshot | null {
  if (value === null) return null;
  if (!isRecord(value)) throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
  requireExactKeys(value, materialYieldBasisSnapshotKeys, label);
  const basis = value.basis;
  const rawSchemaVersion = requireSafeInteger(
    value.materialCostBasisSchemaVersion, label + " maliyet temeli sürümü", 1
  );
  if (rawSchemaVersion !== 1 && rawSchemaVersion !== 2 && rawSchemaVersion !== 3) {
    throw createSafeValidationError(label + " maliyet temeli sürümü desteklenmiyor.");
  }
  const materialCostBasisSchemaVersion = rawSchemaVersion as 1 | 2 | 3;
  const materialYield = value.materialYield === null
    ? null
    : validateMaterialYieldSnapshot(value.materialYield);

  if (basis === "net-consumption") {
    if ((materialCostBasisSchemaVersion !== 1 && materialCostBasisSchemaVersion !== 3) ||
        (materialCostBasisSchemaVersion === 1 && materialYield !== null) ||
        (materialCostBasisSchemaVersion === 3 && materialYield === null)) {
      throw createSafeValidationError(label + " net tüketim maliyet temeli/verim sürümü tutarsız.");
    }
  } else if (basis === "stock-sheet-purchase") {
    if (materialCostBasisSchemaVersion !== 2 || materialYield !== null) {
      throw createSafeValidationError(label + " levha satın alma maliyet temeli/verim sürümü tutarsız.");
    }
  } else {
    throw createSafeValidationError(label + " maliyet temeli desteklenmiyor.");
  }

  return { basis, materialCostBasisSchemaVersion, materialYield };
}

function canonicalJsonPrimitive(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number") {
    const serialized = JSON.stringify(value);
    if (serialized === undefined) throw createSafeValidationError("Verim grubu farkı JSON uyumlu olmayan değer içeriyor.");
    return serialized;
  }
  throw createSafeValidationError("Verim grubu farkı yalnızca JSON değerleri içerebilir.");
}

function requireCanonicalJsonArray(value: unknown[]): void {
  const keys = Object.keys(value);
  const ownNames = Object.getOwnPropertyNames(value);
  if (Object.getPrototypeOf(value) !== Array.prototype ||
      Object.getOwnPropertySymbols(value).length !== 0 ||
      keys.length !== value.length ||
      ownNames.length !== value.length + 1) {
    throw createSafeValidationError("Verim grubu farkı yoğun ve düz JSON dizileri içermelidir.");
  }
}

function canonicalJsonObjectKeys(value: Record<string, unknown>): string[] {
  const keys = Object.keys(value);
  if ((Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) ||
      Object.getOwnPropertyNames(value).length !== keys.length ||
      Object.getOwnPropertySymbols(value).length !== 0) {
    throw createSafeValidationError("Verim grubu farkı düz JSON nesneleri içermelidir.");
  }
  return keys;
}

function validateCanonicalJsonContainer(value: object, ancestors: WeakSet<object>): void {
  if (Array.isArray(value)) {
    const array = value as unknown[];
    requireCanonicalJsonArray(array);
    for (let index = 0; index < array.length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(array, String(index));
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError("Verim grubu farkı accessor veya sparse dizi içeremez.");
      }
      validateCanonicalJsonValue(descriptor.value, ancestors);
    }
    return;
  }

  const record = value as Record<string, unknown>;
  const keys = canonicalJsonObjectKeys(record);
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(record, key);
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError("Verim grubu farkı accessor alanı içeremez.");
    }
    validateCanonicalJsonValue(descriptor.value, ancestors);
  }
}

function validateCanonicalJsonValue(value: unknown, ancestors = new WeakSet<object>()): void {
  if (value === null || typeof value === "string" || typeof value === "boolean" || typeof value === "number") {
    canonicalJsonPrimitive(value);
    return;
  }
  if (typeof value !== "object") throw createSafeValidationError("Verim grubu farkı yalnızca JSON değerleri içerebilir.");
  if (ancestors.has(value)) throw createSafeValidationError("Verim grubu farkı döngüsel veri içeriyor.");
  ancestors.add(value);
  try {
    validateCanonicalJsonContainer(value, ancestors);
  } finally {
    ancestors.delete(value);
  }
}

/**
 * Compares canonical JSON semantics without building a serialized copy of either tree.
 * Object key order is ignored; array order and JSON primitive serialization remain exact.
 */
function canonicalJsonEqual(
  left: unknown,
  right: unknown,
  leftAncestors = new WeakSet<object>(),
  rightAncestors = new WeakSet<object>()
): boolean {
  const leftIsObject = typeof left === "object" && left !== null;
  const rightIsObject = typeof right === "object" && right !== null;

  if (!leftIsObject && !rightIsObject) {
    return canonicalJsonPrimitive(left) === canonicalJsonPrimitive(right);
  }
  if (!leftIsObject) {
    canonicalJsonPrimitive(left);
    validateCanonicalJsonValue(right);
    return false;
  }
  if (!rightIsObject) {
    validateCanonicalJsonValue(left);
    canonicalJsonPrimitive(right);
    return false;
  }

  if (leftAncestors.has(left) || rightAncestors.has(right)) {
    throw createSafeValidationError("Verim grubu farkı döngüsel veri içeriyor.");
  }
  leftAncestors.add(left);
  rightAncestors.add(right);
  try {
    const leftIsArray = Array.isArray(left);
    const rightIsArray = Array.isArray(right);
    if (leftIsArray !== rightIsArray) {
      validateCanonicalJsonContainer(left, leftAncestors);
      validateCanonicalJsonContainer(right, rightAncestors);
      return false;
    }

    if (leftIsArray) {
      const leftArray = left as unknown[];
      const rightArray = right as unknown[];
      requireCanonicalJsonArray(leftArray);
      requireCanonicalJsonArray(rightArray);
      let equal = leftArray.length === rightArray.length;
      const sharedLength = Math.min(leftArray.length, rightArray.length);

      for (let index = 0; index < sharedLength; index += 1) {
        const leftDescriptor = Object.getOwnPropertyDescriptor(leftArray, String(index));
        const rightDescriptor = Object.getOwnPropertyDescriptor(rightArray, String(index));
        if (!leftDescriptor || !leftDescriptor.enumerable || !("value" in leftDescriptor) ||
            !rightDescriptor || !rightDescriptor.enumerable || !("value" in rightDescriptor)) {
          throw createSafeValidationError("Verim grubu farkı accessor veya sparse dizi içeremez.");
        }
        if (!canonicalJsonEqual(leftDescriptor.value, rightDescriptor.value, leftAncestors, rightAncestors)) {
          equal = false;
        }
      }

      for (let index = sharedLength; index < leftArray.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(leftArray, String(index));
        if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
          throw createSafeValidationError("Verim grubu farkı accessor veya sparse dizi içeremez.");
        }
        validateCanonicalJsonValue(descriptor.value, leftAncestors);
        equal = false;
      }
      for (let index = sharedLength; index < rightArray.length; index += 1) {
        const descriptor = Object.getOwnPropertyDescriptor(rightArray, String(index));
        if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
          throw createSafeValidationError("Verim grubu farkı accessor veya sparse dizi içeremez.");
        }
        validateCanonicalJsonValue(descriptor.value, rightAncestors);
        equal = false;
      }
      return equal;
    }

    const leftRecord = left as Record<string, unknown>;
    const rightRecord = right as Record<string, unknown>;
    const leftKeys = canonicalJsonObjectKeys(leftRecord);
    const rightKeys = canonicalJsonObjectKeys(rightRecord);
    const leftKeySet = new Set(leftKeys);
    const rightKeySet = new Set(rightKeys);
    let equal = leftKeys.length === rightKeys.length;

    for (const key of leftKeys) {
      const leftDescriptor = Object.getOwnPropertyDescriptor(leftRecord, key);
      if (!leftDescriptor || !leftDescriptor.enumerable || !("value" in leftDescriptor)) {
        throw createSafeValidationError("Verim grubu farkı accessor alanı içeremez.");
      }
      if (!rightKeySet.has(key)) {
        validateCanonicalJsonValue(leftDescriptor.value, leftAncestors);
        equal = false;
        continue;
      }
      const rightDescriptor = Object.getOwnPropertyDescriptor(rightRecord, key);
      if (!rightDescriptor || !rightDescriptor.enumerable || !("value" in rightDescriptor)) {
        throw createSafeValidationError("Verim grubu farkı accessor alanı içeremez.");
      }
      if (!canonicalJsonEqual(leftDescriptor.value, rightDescriptor.value, leftAncestors, rightAncestors)) {
        equal = false;
      }
    }

    for (const key of rightKeys) {
      if (leftKeySet.has(key)) continue;
      const descriptor = Object.getOwnPropertyDescriptor(rightRecord, key);
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError("Verim grubu farkı accessor alanı içeremez.");
      }
      validateCanonicalJsonValue(descriptor.value, rightAncestors);
      equal = false;
    }
    return equal;
  } finally {
    leftAncestors.delete(left);
    rightAncestors.delete(right);
  }
}

function validateMaterialYieldComparison(
  value: unknown,
  allowGroupChanges = false
): ProjectQuoteRevisionMaterialYieldComparison {
  if (!isRecord(value)) throw createSafeValidationError("Teklif malzeme verim karşılaştırması geçerli bir nesne olmalıdır.");
  const keys = allowGroupChanges
    ? new Set([...materialYieldComparisonKeys, "groupChanges"])
    : materialYieldComparisonKeys;
  requireExactKeys(value, keys, "Teklif malzeme verim karşılaştırması");
  const from = validateMaterialYieldBasisSnapshot(value.from, "Başlangıç malzeme verim temeli");
  const to = validateMaterialYieldBasisSnapshot(value.to, "Hedef malzeme verim temeli");
  const hasExplicitYield =
    (from !== null && from.materialYield !== null) ||
    (to !== null && to.materialYield !== null);
  if (!hasExplicitYield) {
    throw createSafeValidationError("Verim karşılaştırması en az bir açık kullanıcı verim varsayımı içermelidir.");
  }
  if (!allowGroupChanges) return { from, to };

  const expectedGroupChanges = compareProjectQuoteRevisionMaterialYieldGroups(from, to);
  if (!Array.isArray(value.groupChanges) ||
      !canonicalJsonEqual(value.groupChanges, expectedGroupChanges)) {
    throw createSafeValidationError("Verim grubu farkları doğrulanmış başlangıç/hedef snapshot'larıyla uzlaşmıyor.");
  }
  return { from, to, groupChanges: expectedGroupChanges };
}

function validateComparison(
  value: unknown,
  allowResourceIdentity: boolean,
  allowHardwareBom: boolean,
  allowStockSheetGroupComparison: boolean,
  allowMaterialYieldComparison = false,
  allowMaterialYieldGroupChanges = false
): ProjectQuoteRevisionComparison {
  if (!isRecord(value)) throw createSafeValidationError("Teklif revizyon karşılaştırması geçerli bir nesne olmalıdır.");
  const allowedComparisonKeys = new Set([
    ...comparisonKeys,
    ...(allowStockSheetGroupComparison ? ["stockSheetGroupComparison"] : []),
    ...(allowMaterialYieldComparison ? ["materialYieldComparison"] : [])
  ]);
  const requiredComparisonKeys = new Set([
    ...comparisonKeys,
    ...(allowStockSheetGroupComparison ? ["stockSheetGroupComparison"] : []),
    ...(allowMaterialYieldComparison ? ["materialYieldComparison"] : [])
  ]);
  requireAllowedKeys(value, allowedComparisonKeys, "Teklif revizyon karşılaştırması");
  requireRequiredKeys(value, requiredComparisonKeys, "Teklif revizyon karşılaştırması");
  if (value.schemaVersion !== 1) throw createSafeValidationError("Desteklenmeyen teklif karşılaştırma sürümü.");
  const projectId = requireIdentifier(value.projectId, "Proje kimliği");
  const fromRevisionId = requireIdentifier(value.fromRevisionId, "Başlangıç revizyon kimliği");
  const toRevisionId = requireIdentifier(value.toRevisionId, "Hedef revizyon kimliği");
  const fromRevisionNumber = requireSafeInteger(value.fromRevisionNumber, "Başlangıç revizyon numarası", 1);
  const toRevisionNumber = requireSafeInteger(value.toRevisionNumber, "Hedef revizyon numarası", 1);
  if (toRevisionNumber <= fromRevisionNumber || fromRevisionId === toRevisionId) {
    throw createSafeValidationError("Hedef revizyon başlangıç revizyonundan daha yeni olmalıdır.");
  }
  const currencyCode = requireText(value.currencyCode, "Teklif para birimi", 3);
  if (!currencyPattern.test(currencyCode)) throw createSafeValidationError("Teklif para birimi üç büyük harfli kod olmalıdır.");
  const fromGrandTotalMinor = requireSafeInteger(value.fromGrandTotalMinor, "Başlangıç genel toplamı");
  const toGrandTotalMinor = requireSafeInteger(value.toGrandTotalMinor, "Hedef genel toplamı");
  const grandTotalDeltaMinor = requireSafeInteger(value.grandTotalDeltaMinor, "Genel toplam farkı", Number.MIN_SAFE_INTEGER);
  const expectedGrandDelta = toGrandTotalMinor - fromGrandTotalMinor;
  if (!Number.isSafeInteger(expectedGrandDelta) || grandTotalDeltaMinor !== expectedGrandDelta) {
    throw createSafeValidationError("Genel toplam farkı revizyon toplamlarıyla uyuşmuyor.");
  }

  if (!isRecord(value.categoryDeltasMinor)) throw createSafeValidationError("Kategori farkları geçerli bir nesne olmalıdır.");
  requireExactKeys(value.categoryDeltasMinor, categoryKeys, "Kategori farkları");
  const categoryDeltasMinor = {} as Record<ProjectQuoteCostCategory, number>;
  const categoryLineDeltas = new Map<ProjectQuoteCostCategory, bigint>(categories.map((category) => [category, 0n]));
  let categoryGrandDelta = 0n;
  for (const category of categories) {
    const delta = requireSafeInteger(value.categoryDeltasMinor[category], category + " kategori farkı", Number.MIN_SAFE_INTEGER);
    categoryDeltasMinor[category] = delta;
    categoryGrandDelta += BigInt(delta);
  }
  if (categoryGrandDelta !== BigInt(grandTotalDeltaMinor)) {
    throw createSafeValidationError("Kategori farkları genel toplam farkıyla uyuşmuyor.");
  }

  if (!Array.isArray(value.lineChanges)) throw createSafeValidationError("Teklif satır farkları listesi olmalıdır.");
  if (value.lineChanges.length > PROJECT_QUOTE_REVISION_COMPARISON_MAX_LINE_CHANGES) {
    throw createSafeValidationError("Teklif satır farkları en fazla 2.000 kayıt içerebilir.");
  }
  const fromIdentities = new Set<string>();
  const toIdentities = new Set<string>();
  const lineChanges: ProjectQuoteRevisionLineChange[] = value.lineChanges.map((entry, index) => {
    if (!isRecord(entry)) throw createSafeValidationError("Teklif satır farkı " + (index + 1) + " geçerli bir nesne olmalıdır.");
    requireExactKeys(entry, lineChangeKeys, "Teklif satır farkı");
    if (entry.type !== "added" && entry.type !== "removed" && entry.type !== "changed") {
      throw createSafeValidationError("Teklif satır fark türü desteklenmiyor.");
    }
    const type = entry.type;
    if (type === "added" && (entry.from !== null || entry.to === null)) {
      throw createSafeValidationError("Eklenen satır yalnızca hedef revizyonda bulunmalıdır.");
    }
    if (type === "removed" && (entry.from === null || entry.to !== null)) {
      throw createSafeValidationError("Kaldırılan satır yalnızca başlangıç revizyonunda bulunmalıdır.");
    }
    if (type === "changed" && (entry.from === null || entry.to === null)) {
      throw createSafeValidationError("Değişen satır her iki revizyonda da bulunmalıdır.");
    }
    const from = entry.from === null ? null : validateLine(entry.from, currencyCode, allowResourceIdentity, allowHardwareBom);
    const to = entry.to === null ? null : validateLine(entry.to, currencyCode, allowResourceIdentity, allowHardwareBom);
    if (from !== null) requireUniqueComparisonLineIdentity(from, fromIdentities, "Başlangıç");
    if (to !== null) requireUniqueComparisonLineIdentity(to, toIdentities, "Hedef");
    if (type === "changed" && from !== null && to !== null && !sameChangedLineIdentity(from, to)) {
      throw createSafeValidationError("Değişen satırın kaynak, kategori, birim, yön veya Part kimliği sabit kalmalıdır.");
    }
    const category = (from ?? to)?.category;
    if (category === undefined) throw createSafeValidationError("Satır farkı kategori içermiyor.");
    const delta = (to === null ? 0n : BigInt(to.lineTotalMinor)) - (from === null ? 0n : BigInt(from.lineTotalMinor));
    categoryLineDeltas.set(category, (categoryLineDeltas.get(category) ?? 0n) + delta);
    return { type, from, to };
  });

  const stockSheetGroupComparison = allowStockSheetGroupComparison
    ? validateStockSheetGroupComparison(value.stockSheetGroupComparison, {
        projectId, fromRevisionId, fromRevisionNumber, toRevisionId, toRevisionNumber,
        currencyCode, fromGrandTotalMinor, toGrandTotalMinor, grandTotalDeltaMinor, categoryDeltasMinor
      })
    : undefined;
  const materialYieldComparison = allowMaterialYieldComparison
    ? validateMaterialYieldComparison(value.materialYieldComparison, allowMaterialYieldGroupChanges)
    : undefined;
  if (materialYieldComparison !== undefined &&
      [materialYieldComparison.from, materialYieldComparison.to].some(endpoint => endpoint?.basis === "stock-sheet-purchase") &&
      stockSheetGroupComparison === undefined) {
    throw createSafeValidationError("Levha satın alma verim uç noktası doğrulanmış grup karşılaştırması gerektirir.");
  }

  for (const category of categories) {
    const stockSheetCostDelta = category === "material" && stockSheetGroupComparison !== undefined
      ? BigInt(stockSheetGroupComparison.stockSheetCostDeltaMinor)
      : 0n;
    const expectedLineDelta = BigInt(categoryDeltasMinor[category]) - stockSheetCostDelta;
    if (categoryLineDeltas.get(category) !== expectedLineDelta) {
      throw createSafeValidationError(stockSheetGroupComparison === undefined
        ? category + " satır farkları kategori toplam farkıyla uyuşmuyor."
        : category + " satır ve levha grubu farkları kategori toplamıyla uyuşmuyor.");
    }
  }

  return {
    schemaVersion: 1, projectId, fromRevisionId, fromRevisionNumber, toRevisionId, toRevisionNumber,
    currencyCode, fromGrandTotalMinor, toGrandTotalMinor, grandTotalDeltaMinor, categoryDeltasMinor,
    ...(stockSheetGroupComparison === undefined ? {} : { stockSheetGroupComparison }),
    ...(materialYieldComparison === undefined ? {} : { materialYieldComparison }),
    lineChanges
  };
}

function blockedSerialization(message: string): ProjectQuoteRevisionComparisonFileSerializationResult {
  return Object.freeze({ status: "blocked" as const, json: null, diagnostics: Object.freeze([message]) });
}

function blockedParse(message: string): ProjectQuoteRevisionComparisonFileParseResult {
  return Object.freeze({ status: "blocked" as const, file: null, comparison: null, diagnostics: Object.freeze([message]) });
}

/** Serializes a fully validated revision comparison; currency, units and source metadata remain exact. */
export function serializeProjectQuoteRevisionComparisonFile(
  resultValue: unknown
): ProjectQuoteRevisionComparisonFileSerializationResult {
  try {
    const copiedResultValue = copyComparisonJsonValue(resultValue, "Teklif karşılaştırması");
    if (!isRecord(copiedResultValue)) throw createSafeValidationError("Teklif karşılaştırma sonucu geçerli bir nesne olmalıdır.");
    requireExactKeys(copiedResultValue, new Set(["status", "comparison", "diagnostics"]), "Teklif karşılaştırma sonucu");
    if (copiedResultValue.status !== "ready") throw createSafeValidationError("Yalnızca hazır teklif karşılaştırmaları JSON'a aktarılabilir.");
    if (!Array.isArray(copiedResultValue.diagnostics) || copiedResultValue.diagnostics.length !== 0) {
      throw createSafeValidationError("Hazır teklif karşılaştırması tanı/engel içermemelidir.");
    }
    const hasStockSheetGroupComparison = isRecord(copiedResultValue.comparison) &&
      Object.prototype.hasOwnProperty.call(copiedResultValue.comparison, "stockSheetGroupComparison");
    const hasMaterialYieldComparison = isRecord(copiedResultValue.comparison) &&
      Object.prototype.hasOwnProperty.call(copiedResultValue.comparison, "materialYieldComparison");
    const yieldComparisonRecord = isRecord(copiedResultValue.comparison) &&
      isRecord(copiedResultValue.comparison.materialYieldComparison)
      ? copiedResultValue.comparison.materialYieldComparison
      : null;
    const hasMaterialYieldGroupChanges = yieldComparisonRecord !== null &&
      Object.prototype.hasOwnProperty.call(yieldComparisonRecord, "groupChanges");
    const comparison = validateComparison(
      copiedResultValue.comparison,
      true,
      true,
      hasStockSheetGroupComparison,
      hasMaterialYieldComparison,
      hasMaterialYieldGroupChanges
    );
    const hasHardwareBomMetadata = comparison.lineChanges.some(change =>
      [change.from, change.to].some(line => line !== null && [...hardwareMetadataKeys].some(key => Object.prototype.hasOwnProperty.call(line, key)))
    );
    const file: ProjectQuoteRevisionComparisonFile = {
      fileType: PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE,
      schemaVersion: hasMaterialYieldGroupChanges ? 6 : hasMaterialYieldComparison ? 5 : hasStockSheetGroupComparison ? 4 : hasHardwareBomMetadata ? 3 : 2,
      comparison
    };
    const json = JSON.stringify(file);
    if (typeof json !== "string") throw createSafeValidationError("Teklif karşılaştırması JSON metnine dönüştürülemedi.");
    if (json.length > PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES ||
      !hasUtf8ByteLengthAtMost(json, PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES)) {
      throw createSafeValidationError("Teklif karşılaştırma JSON dosyası 1 MiB sınırını aşamaz.");
    }
    return Object.freeze({ status: "ready" as const, json, diagnostics: Object.freeze([]) });
  } catch (error) {
    return blockedSerialization(safeThrownMessage(error, "Teklif karşılaştırması güvenli biçimde incelenemedi."));
  }
}

/** Parses strict legacy JSON v1, resource-aware JSON v2, hardware-BOM JSON v3, stock-sheet JSON v4, yield provenance JSON v5, and yield-group deltas JSON v6. */
export function parseProjectQuoteRevisionComparisonFile(
  jsonValue: unknown
): ProjectQuoteRevisionComparisonFileParseResult {
  if (typeof jsonValue !== "string") return blockedParse("Teklif karşılaştırma dosyası JSON metni olmalıdır.");
  if (jsonValue.length > PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES ||
    !hasUtf8ByteLengthAtMost(jsonValue, PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES)) {
    return blockedParse("Teklif karşılaştırma JSON dosyası 1 MiB sınırını aşamaz.");
  }
  // The supported v1-v5 comparison shape is fixed-depth; this is not a new format depth limit.
  // Only a confirmed duplicate blocks here; inconclusive input still reaches JSON.parse and schema validation.
  if (preflightJsonDuplicateObjectKeys(jsonValue, PROJECT_QUOTE_REVISION_COMPARISON_JSON_SCAN_MAX_DEPTH) === "duplicate") {
    return blockedParse("Teklif karşılaştırma dosyası yinelenen JSON nesne anahtarı içeriyor.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonValue) as unknown;
  } catch {
    return blockedParse("Teklif karşılaştırma dosyası geçerli JSON içermiyor.");
  }
  if (!isRecord(parsed)) return blockedParse("Teklif karşılaştırma dosya zarfı geçerli bir nesne olmalıdır.");
  try {
    requireExactKeys(parsed, envelopeKeys, "Teklif karşılaştırma dosyası");
    if (parsed.fileType !== PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE) {
      throw createSafeValidationError("Dosya türü MobilyaCAD teklif karşılaştırması değildir.");
    }
    if (parsed.schemaVersion !== 1 && parsed.schemaVersion !== 2 && parsed.schemaVersion !== 3 &&
        parsed.schemaVersion !== 4 && parsed.schemaVersion !== 5 && parsed.schemaVersion !== 6) {
      throw createSafeValidationError("Desteklenmeyen teklif karşılaştırma JSON sürümü.");
    }
    const schemaVersion = parsed.schemaVersion as 1 | 2 | 3 | 4 | 5 | 6;
    const comparisonRecord = isRecord(parsed.comparison) ? parsed.comparison : null;
    const hasStockSheetGroupComparison = comparisonRecord !== null &&
      Object.prototype.hasOwnProperty.call(comparisonRecord, "stockSheetGroupComparison");
    const comparison = deepFreeze(validateComparison(
      parsed.comparison,
      schemaVersion >= 2,
      schemaVersion >= 3,
      schemaVersion === 4 || ((schemaVersion === 5 || schemaVersion === 6) && hasStockSheetGroupComparison),
      schemaVersion === 5 || schemaVersion === 6,
      schemaVersion === 6
    ));
    const file = deepFreeze({
      fileType: PROJECT_QUOTE_REVISION_COMPARISON_FILE_TYPE,
      schemaVersion,
      comparison
    });
    return Object.freeze({ status: "ready" as const, file, comparison, diagnostics: Object.freeze([]) });
  } catch (error) {
    return blockedParse(safeThrownMessage(error, "Teklif karşılaştırma dosyası güvenli biçimde incelenemedi."));
  }
}
