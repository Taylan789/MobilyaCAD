import { calculateProjectCostSummary, type ProjectCostSummary } from "./projectCostSummary.ts";
import { copyDenseDataRecordList } from "./descriptorSafeInput.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

export interface ProjectEdgeBandingRollPriceInput {
  edgeBandingId: string;
  /** Explicit price per roll in the smallest currency unit. */
  unit: "rulo";
  unitPriceMinor: number;
  currencyCode: string;
  sourceReference?: string;
}

export interface ProjectEdgeBandingRollCostLineSource {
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

export interface ProjectEdgeBandingRollCostSummary {
  status: "empty" | "incomplete" | "ready" | "blocked";
  currencyCode: string | null;
  requiredLineCount: number;
  pricedLineCount: number;
  missingRollSpecs: string[];
  missingPrices: string[];
  diagnostics: string[];
  lineSources: ProjectEdgeBandingRollCostLineSource[];
  costSummary: ProjectCostSummary | null;
}

interface ValidatedRollPlan {
  edgeBandingId: string;
  consumedLengthMm: number;
  wasteAllowanceMm: number;
  requiredLengthMm: number;
  rollLengthMm: number;
  rollCount: number;
  purchasedLengthMm: number;
  leftoverLengthMm: number;
  partIds: string[];
  furnitureIds: string[];
  sourceReference?: string;
}

interface ValidatedRollPrice {
  edgeBandingId: string;
  unitPriceMinor: number;
  currencyCode: string;
  sourceReference?: string;
}

const allowedEnvelopeKeys = new Set(["status", "plans", "missingRollSpecs", "diagnostics"]);
const allowedPlanKeys = new Set([
  "edgeBandingId", "consumedLengthMm", "wasteAllowanceMm", "requiredLengthMm",
  "rollLengthMm", "rollCount", "purchasedLengthMm", "leftoverLengthMm",
  "partIds", "furnitureIds", "sourceReference"
]);
const allowedPriceKeys = new Set(["edgeBandingId", "unit", "unitPriceMinor", "currencyCode", "sourceReference"]);
const identifierPattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const currencyPattern = /^[A-Z]{3}$/;
const maxRollLengthMm = 10_000_000;
const maxPlans = 1_000;
const maxSourceIds = 10_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function diagnosticMessage(error: unknown): string {
  return safeThrownMessage(error, "Kenar bandı rulo maliyet özeti güvenli biçimde incelenemedi.");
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

function requireIdentifier(value: unknown, label: string): string {
  const id = requireText(value, label, 64);
  if (!identifierPattern.test(id)) throw createSafeValidationError(label + " geçersiz.");
  return id;
}

function mmToTenths(value: unknown, label: string, allowZero: boolean, maximum = Number.MAX_SAFE_INTEGER / 10): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < (allowZero ? 0 : Number.MIN_VALUE) ||
    value > maximum
  ) {
    throw createSafeValidationError(label + " geçerli, " + (allowZero ? "negatif olmayan" : "sıfırdan büyük") + " mm değeri olmalıdır.");
  }
  const tenths = Math.round(value * 10);
  if (!Number.isSafeInteger(tenths) || Math.abs(tenths / 10 - value) > 1e-8) {
    throw createSafeValidationError(label + " en fazla 0.1 mm hassasiyetinde olmalıdır.");
  }
  return tenths;
}

function mmFromTenths(value: number): number {
  return value / 10;
}

function copyDenseStringList(value: unknown, label: string, maximum: number, invalidMessage: string): string[] {
  try {
    if (!Array.isArray(value)) throw createSafeValidationError(invalidMessage);
    if (Object.getPrototypeOf(value) !== Array.prototype) throw createSafeValidationError(label + " standart dizi olmalıdır.");
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
    if (typeof length !== "number" || !Number.isSafeInteger(length) || length < 0 || length > maximum) {
      throw createSafeValidationError(invalidMessage);
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1 || keys.some(key => key !== "length" && (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length))) {
      throw createSafeValidationError(label + " yoğun ve ek özelliksiz olmalıdır.");
    }
    const copied: string[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor) || typeof descriptor.value !== "string") {
        throw createSafeValidationError(label + " own-data metin öğeleri içermelidir.");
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

function copyRollPlanEnvelope(value: Record<string, unknown>): Record<string, unknown> {
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError("Rulo planı düz JSON nesnesi olmalıdır.");
    }
    const copy = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string" || !allowedEnvelopeKeys.has(key)) {
        throw createSafeValidationError("Rulo planı desteklenmeyen alan içeriyor: " + String(key) + ".");
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError("Rulo planı alanları own enumerable data property olmalıdır.");
      }
      Object.defineProperty(copy, key, {
        value: descriptor.value, enumerable: true, configurable: true, writable: true
      });
    }
    return copy;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Rulo planı güvenli biçimde incelenemedi.");
  }
}

function validateSourceIds(value: unknown, label: string): string[] {
  const invalidMessage = label + " en fazla " + maxSourceIds + " kaynak kimliğinden oluşan bir liste olmalıdır.";
  const copiedIds = copyDenseStringList(value, label, maxSourceIds, invalidMessage);
  const ids = new Set<string>();
  for (const [index, rawId] of copiedIds.entries()) {
    const id = requireText(rawId, label + " " + (index + 1) + ". kimliği", 128);
    if (ids.has(id)) throw createSafeValidationError(label + " içinde yinelenen kaynak kimliği: " + id + ".");
    ids.add(id);
  }
  return [...ids].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
}

function validateTextList(value: unknown, label: string, maximum = maxPlans): string[] {
  const copied = copyDenseStringList(value, label, maximum, label + " geçerli bir liste olmalıdır.");
  return copied.map((item, index) => requireText(item, label + " " + (index + 1), 500));
}

function blockedResult(diagnostics: string[], requiredLineCount = 0): ProjectEdgeBandingRollCostSummary {
  return {
    status: "blocked",
    currencyCode: null,
    requiredLineCount,
    pricedLineCount: 0,
    missingRollSpecs: [],
    missingPrices: [],
    diagnostics,
    lineSources: [],
    costSummary: null
  };
}

function validateRollPlan(value: unknown): {
  status: "empty" | "ready" | "incomplete" | "blocked";
  plans: ValidatedRollPlan[];
  missingRollSpecs: string[];
  diagnostics: string[];
} {
  let envelopeRecord: Record<string, unknown>;
  try {
    if (!isRecord(value)) throw createSafeValidationError("Rulo planı geçerli bir nesne olmalıdır.");
    envelopeRecord = value;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Rulo planı güvenli biçimde incelenemedi.");
  }
  const envelope = copyRollPlanEnvelope(envelopeRecord);
  if (envelope.status !== "empty" && envelope.status !== "ready" && envelope.status !== "incomplete" && envelope.status !== "blocked") {
    throw createSafeValidationError("Rulo planı durumu desteklenmiyor.");
  }
  const missingRollSpecs = validateTextList(envelope.missingRollSpecs, "Eksik rulo tanımları", maxPlans).map((id) => requireIdentifier(id, "Eksik rulo kimliği"));
  if (new Set(missingRollSpecs).size !== missingRollSpecs.length) throw createSafeValidationError("Eksik rulo tanımları yinelenemez.");
  const diagnostics = validateTextList(envelope.diagnostics, "Rulo planı tanıları");
  if (envelope.status === "blocked" || envelope.status === "incomplete") {
    if (envelope.plans !== null) throw createSafeValidationError("Blocked/incomplete rulo planı kısmi plan içermemelidir.");
    if (envelope.status === "incomplete" && missingRollSpecs.length === 0) throw createSafeValidationError("Incomplete rulo planı eksik tanımları belirtmelidir.");
    if (envelope.status === "blocked" && diagnostics.length === 0) diagnostics.push("Rulo planı engellendi.");
    return { status: envelope.status, plans: [], missingRollSpecs, diagnostics };
  }
  if (missingRollSpecs.length !== 0 || diagnostics.length !== 0) throw createSafeValidationError("Hazır rulo planı eksik tanım veya tanı içermemelidir.");
  const densePlans = copyDenseDataRecordList(envelope.plans, "Rulo planları", allowedPlanKeys, maxPlans);
  if (envelope.status === "empty") {
    if (densePlans.length !== 0) throw createSafeValidationError("Boş rulo planı satın alım satırı içermemelidir.");
    return { status: "empty", plans: [], missingRollSpecs: [], diagnostics: [] };
  }
  if (densePlans.length === 0) throw createSafeValidationError("Ready rulo planı en az bir satın alım satırı içermelidir.");

  const plans: ValidatedRollPlan[] = [];
  const seen = new Set<string>();
  for (const [index, rawPlan] of densePlans.entries()) {
    const label = "Rulo planının " + (index + 1) + ". satırı";
    const edgeBandingId = requireIdentifier(rawPlan.edgeBandingId, label + " katalog kimliği");
    if (seen.has(edgeBandingId)) throw createSafeValidationError("Yinelenen rulo planı: " + edgeBandingId + ".");
    seen.add(edgeBandingId);
    const consumedTenths = mmToTenths(rawPlan.consumedLengthMm, label + " tüketimi", true);
    const wasteTenths = mmToTenths(rawPlan.wasteAllowanceMm, label + " ek payı", true);
    const requiredTenths = mmToTenths(rawPlan.requiredLengthMm, label + " gereken uzunluk", true);
    const rollLengthTenths = mmToTenths(rawPlan.rollLengthMm, label + " rulo uzunluğu", false, maxRollLengthMm);
    if (rollLengthTenths === 0) throw createSafeValidationError(label + " rulo uzunluğu en az 0.1 mm olmalıdır.");
    const purchasedTenths = mmToTenths(rawPlan.purchasedLengthMm, label + " satın alınan uzunluk", true);
    const leftoverTenths = mmToTenths(rawPlan.leftoverLengthMm, label + " kalan uzunluk", true);
    if (typeof rawPlan.rollCount !== "number" || !Number.isSafeInteger(rawPlan.rollCount) || rawPlan.rollCount < 1) {
      throw createSafeValidationError(label + " rulo adedi pozitif güvenli bir tam sayı olmalıdır.");
    }
    const expectedRequired = consumedTenths + wasteTenths;
    const expectedRollCountBig = requiredTenths === 0
      ? 0n
      : (BigInt(requiredTenths) + BigInt(rollLengthTenths) - 1n) / BigInt(rollLengthTenths);
    const expectedPurchasedBig = BigInt(rawPlan.rollCount) * BigInt(rollLengthTenths);
    if (!Number.isSafeInteger(expectedRequired) || expectedRequired !== requiredTenths) {
      throw createSafeValidationError(label + " gereken uzunluk tüketim ve ek pay ile tutarlı olmalıdır.");
    }
    if (BigInt(rawPlan.rollCount) !== expectedRollCountBig) {
      throw createSafeValidationError(label + " rulo adedi gerekli uzunluk için en düşük tam rulo adedi olmalıdır.");
    }
    if (expectedPurchasedBig > BigInt(Number.MAX_SAFE_INTEGER)) {
      throw createSafeValidationError(label + " satın alınan uzunluk güvenli sayı sınırını aşmamalıdır.");
    }
    const expectedPurchased = Number(expectedPurchasedBig);
    const expectedLeftover = expectedPurchased - requiredTenths;
    if (
      expectedPurchased !== purchasedTenths ||
      expectedLeftover < 0 ||
      expectedLeftover !== leftoverTenths
    ) {
      throw createSafeValidationError(label + " rulo adedi, satın alınan ve kalan uzunluk tutarsız.");
    }
    const partIds = validateSourceIds(rawPlan.partIds, label + " Part ID'leri");
    const furnitureIds = validateSourceIds(rawPlan.furnitureIds, label + " mobilya ID'leri");
    const sourceReference = rawPlan.sourceReference === undefined
      ? undefined
      : requireText(rawPlan.sourceReference, label + " kaynak referansı", 256);
    plans.push({
      edgeBandingId,
      consumedLengthMm: mmFromTenths(consumedTenths),
      wasteAllowanceMm: mmFromTenths(wasteTenths),
      requiredLengthMm: mmFromTenths(requiredTenths),
      rollLengthMm: mmFromTenths(rollLengthTenths),
      rollCount: rawPlan.rollCount,
      purchasedLengthMm: mmFromTenths(purchasedTenths),
      leftoverLengthMm: mmFromTenths(leftoverTenths),
      partIds,
      furnitureIds,
      ...(sourceReference === undefined ? {} : { sourceReference })
    });
  }
  plans.sort((a, b) => a.edgeBandingId < b.edgeBandingId ? -1 : a.edgeBandingId > b.edgeBandingId ? 1 : 0);
  return { status: "ready", plans, missingRollSpecs: [], diagnostics: [] };
}

function validatePriceTable(value: unknown): Map<string, ValidatedRollPrice> {
  const validatedRows = copyDenseDataRecordList(
    value,
    "Rulo fiyat tablosu",
    allowedPriceKeys,
    maxPlans
  );
  const prices = new Map<string, ValidatedRollPrice>();
  let currencyCode: string | null = null;
  for (const [index, rawPrice] of validatedRows.entries()) {
    const label = "Rulo fiyatının " + (index + 1) + ". satırı";
    if (!isRecord(rawPrice)) throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
    for (const key of Object.keys(rawPrice)) if (!allowedPriceKeys.has(key)) throw createSafeValidationError(label + " desteklenmeyen alan içeriyor: " + key + ".");
    const edgeBandingId = requireIdentifier(rawPrice.edgeBandingId, label + " katalog kimliği");
    if (rawPrice.unit !== "rulo") throw createSafeValidationError(label + " fiyat birimi rulo olmalıdır.");
    if (prices.has(edgeBandingId)) throw createSafeValidationError("Yinelenen rulo fiyatı: " + edgeBandingId + ".");
    if (typeof rawPrice.unitPriceMinor !== "number" || !Number.isSafeInteger(rawPrice.unitPriceMinor) || rawPrice.unitPriceMinor < 0) {
      throw createSafeValidationError(label + " birim fiyatı negatif olmayan güvenli bir tam sayı olmalıdır.");
    }
    const priceCurrency = requireText(rawPrice.currencyCode, label + " para birimi", 3);
    if (!currencyPattern.test(priceCurrency)) throw createSafeValidationError(label + " para birimi üç büyük harfli kod olmalıdır.");
    if (currencyCode !== null && currencyCode !== priceCurrency) throw createSafeValidationError("Rulo fiyat tablosunda farklı para birimleri birlikte kullanılamaz.");
    currencyCode = priceCurrency;
    const sourceReference = rawPrice.sourceReference === undefined
      ? undefined
      : requireText(rawPrice.sourceReference, label + " kaynak referansı", 256);
    prices.set(edgeBandingId, {
      edgeBandingId,
      unitPriceMinor: rawPrice.unitPriceMinor,
      currencyCode: priceCurrency,
      ...(sourceReference === undefined ? {} : { sourceReference })
    });
  }
  return prices;
}

/**
 * Calculates explicit per-roll edge-band purchase costs for a verified roll plan.
 * Currency and prices are user-supplied; incomplete or invalid inputs never expose
 * partial monetary totals. This produces quote-ready material lines, not a quote
 * revision or persisted project pricing snapshot.
 */
export function calculateProjectEdgeBandingRollCostSummary(
  rollPlanInput: unknown,
  rollPriceTable: unknown
): ProjectEdgeBandingRollCostSummary {
  let requiredLineCount = 0;
  try {
    const rollPlan = validateRollPlan(rollPlanInput);
    if (rollPlan.status === "blocked") return blockedResult(rollPlan.diagnostics, 0);
    if (rollPlan.status === "incomplete") {
      validatePriceTable(rollPriceTable);
      return {
        status: "incomplete",
        currencyCode: null,
        requiredLineCount: 0,
        pricedLineCount: 0,
        missingRollSpecs: rollPlan.missingRollSpecs,
        missingPrices: [],
        diagnostics: rollPlan.diagnostics,
        lineSources: [],
        costSummary: null
      };
    }

    requiredLineCount = rollPlan.plans.length;
    const prices = validatePriceTable(rollPriceTable);
    const unusedPrices = [...prices.keys()].filter((id) => !rollPlan.plans.some((plan) => plan.edgeBandingId === id)).sort();
    if (unusedPrices.length !== 0) {
      return blockedResult(["Tüketim planında bulunmayan rulo fiyatları: " + unusedPrices.join(", ") + "."], requiredLineCount);
    }
    if (rollPlan.status === "empty") {
      return {
        status: "empty",
        currencyCode: null,
        requiredLineCount: 0,
        pricedLineCount: 0,
        missingRollSpecs: [],
        missingPrices: [],
        diagnostics: [],
        lineSources: [],
        costSummary: null
      };
    }

    const missingPrices = rollPlan.plans.filter((plan) => !prices.has(plan.edgeBandingId)).map((plan) => plan.edgeBandingId);
    const pricedLineCount = rollPlan.plans.length - missingPrices.length;
    if (missingPrices.length !== 0) {
      return {
        status: "incomplete",
        currencyCode: null,
        requiredLineCount,
        pricedLineCount,
        missingRollSpecs: [],
        missingPrices,
        diagnostics: ["Her kenar bandı rulo alımı için açık bir fiyat ve para birimi tanımlanmalıdır."],
        lineSources: [],
        costSummary: null
      };
    }

    const costLines = rollPlan.plans.map((plan, index) => {
      const price = prices.get(plan.edgeBandingId)!;
      const costLineId = "edge-roll-" + String(index + 1).padStart(4, "0");
      return {
        id: costLineId,
        category: "material" as const,
        description: "Kenar bandı rulo satın alımı — " + plan.edgeBandingId,
        quantity: plan.rollCount,
        unit: "rulo",
        unitPriceMinor: price.unitPriceMinor,
        currencyCode: price.currencyCode,
        ...(price.sourceReference === undefined ? {} : { sourceReference: price.sourceReference })
      };
    });
    const costSummary = calculateProjectCostSummary(costLines);
    if (costSummary.status !== "ready" || costSummary.lineCount !== requiredLineCount || costSummary.currencyCode === null) {
      return blockedResult(["Rulo satın alım maliyet özeti tüm satırları doğrulayamadı."], requiredLineCount);
    }
    const lineSources = rollPlan.plans.map((plan, index) => {
      const price = prices.get(plan.edgeBandingId)!;
      return {
        costLineId: costLines[index].id,
        edgeBandingId: plan.edgeBandingId,
        rollCount: plan.rollCount,
        rollLengthMm: plan.rollLengthMm,
        purchasedLengthMm: plan.purchasedLengthMm,
        partIds: [...plan.partIds],
        furnitureIds: [...plan.furnitureIds],
        ...(plan.sourceReference === undefined ? {} : { planSourceReference: plan.sourceReference }),
        ...(price.sourceReference === undefined ? {} : { priceSourceReference: price.sourceReference })
      };
    });
    return {
      status: "ready",
      currencyCode: costSummary.currencyCode,
      requiredLineCount,
      pricedLineCount: requiredLineCount,
      missingRollSpecs: [],
      missingPrices: [],
      diagnostics: [],
      lineSources,
      costSummary
    };
  } catch (error) {
    return blockedResult([diagnosticMessage(error)], requiredLineCount);
  }
}
