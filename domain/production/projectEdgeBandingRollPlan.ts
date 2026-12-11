import type { ProjectEdgeBandingConsumptionSummary } from "./projectMaterialSummary.ts";
import { serializeProjectEdgeBandingConsumptionFile } from "./projectEdgeBandingConsumptionFile.ts";
import { copyDenseDataRecordList } from "./descriptorSafeInput.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

export interface ProjectEdgeBandingRollPlanSpec {
  edgeBandingId: string;
  rollLengthMm: number;
  /** Explicit extra length for this material; omitted means zero, not an inferred waste rate. */
  wasteAllowanceMm?: number;
  sourceReference?: string;
}

export interface ProjectEdgeBandingRollPlan {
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

export interface ProjectEdgeBandingRollPlanResult {
  status: "empty" | "ready" | "incomplete" | "blocked";
  plans: readonly ProjectEdgeBandingRollPlan[] | null;
  missingRollSpecs: readonly string[];
  diagnostics: readonly string[];
}

const allowedSpecKeys = new Set(["edgeBandingId", "rollLengthMm", "wasteAllowanceMm", "sourceReference"]);
const identifierPattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const maxMm = 10_000_000;
const maxSpecs = 1_000;
const consumptionGroupKeys = new Set(["edgeBandingId", "unit", "edge", "partLineCount", "totalQuantity", "totalLengthMm", "edgeCount", "partIds", "furnitureIds"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}


function copyDenseStringList(value: unknown, label: string): string[] {
  try {
    if (!Array.isArray(value)) throw createSafeValidationError(label + " standart liste olmalıdır.");
    if (Object.getPrototypeOf(value) !== Array.prototype) throw createSafeValidationError(label + " standart dizi olmalıdır.");
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
    if (typeof length !== "number" || !Number.isSafeInteger(length) || length < 1 || length > 10_000) {
      throw createSafeValidationError(label + " 1–10.000 öğe içermelidir.");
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

function copyDenseConsumptionGroups(value: unknown): ProjectEdgeBandingConsumptionSummary[] {
  const rows = copyDenseDataRecordList(value, "Kenar bandı tüketim grupları", consumptionGroupKeys, 1_000);
  return rows.map((row, index) => ({
    ...row,
    partIds: copyDenseStringList(row.partIds, "Kenar bandı grubu " + (index + 1) + " Part kimlikleri"),
    furnitureIds: copyDenseStringList(row.furnitureIds, "Kenar bandı grubu " + (index + 1) + " mobilya kimlikleri")
  })) as unknown as ProjectEdgeBandingConsumptionSummary[];
}

function requireIdentifier(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() !== value || !identifierPattern.test(value)) {
    throw createSafeValidationError(label + " geçerli bir katalog kimliği olmalıdır.");
  }
  return value;
}

function mmToTenths(value: unknown, label: string, allowZero: boolean): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < (allowZero ? 0 : Number.MIN_VALUE) || value > maxMm) {
    throw createSafeValidationError(label + " " + (allowZero ? "negatif olmayan" : "sıfırdan büyük") + " ve en fazla " + maxMm + " mm olmalıdır.");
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

function blocked(message: string): ProjectEdgeBandingRollPlanResult {
  return { status: "blocked", plans: null, missingRollSpecs: [], diagnostics: [message] };
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Calculates roll purchase quantities using only measured consumption and explicit
 * user roll lengths/allowances. No waste percentage, price, or roll standard is inferred.
 * Any missing or invalid input blocks the complete plan instead of returning partial rolls.
 */
export function calculateProjectEdgeBandingRollPlan(
  consumption: unknown,
  rollSpecs: unknown
): ProjectEdgeBandingRollPlanResult {
  try {
    const groups = copyDenseConsumptionGroups(consumption);
    const validatedSummary = serializeProjectEdgeBandingConsumptionFile(groups);
    if (validatedSummary.status !== "ready") {
      return blocked(validatedSummary.diagnostics.join("; ") || "Kenar bantlama tüketim özeti doğrulanamadı.");
    }
    const validatedSpecs = copyDenseDataRecordList(
      rollSpecs,
      "Kenar bandı rulo tanımları",
      allowedSpecKeys,
      maxSpecs
    );
    if (groups.length === 0) {
      if (validatedSpecs.length !== 0) return blocked("Boş tüketim için kullanılmayan rulo tanımı verildi.");
      return { status: "empty", plans: [], missingRollSpecs: [], diagnostics: [] };
    }

    interface Aggregate {
      lengthTenths: number;
      partIds: Set<string>;
      furnitureIds: Set<string>;
    }
    const aggregates = new Map<string, Aggregate>();
    for (const group of groups) {
      if (group.edgeBandingId === null) return blocked("Katalog kimliği olmayan eski kenar bandı grupları rulo planına bağlanamaz.");
      const lengthTenths = mmToTenths(group.totalLengthMm, "Tüketim uzunluğu", true);
      const aggregate = aggregates.get(group.edgeBandingId) ?? {
        lengthTenths: 0, partIds: new Set<string>(), furnitureIds: new Set<string>()
      };
      aggregate.lengthTenths += lengthTenths;
      if (!Number.isSafeInteger(aggregate.lengthTenths)) return blocked("Kenar bandı tüketim toplamı güvenli aralığı aşıyor.");
      for (const partId of group.partIds) aggregate.partIds.add(partId);
      for (const furnitureId of group.furnitureIds) aggregate.furnitureIds.add(furnitureId);
      aggregates.set(group.edgeBandingId, aggregate);
    }

    interface ValidatedRollSpec { edgeBandingId: string; rollLengthMm: number; wasteAllowanceMm: number; rollLengthTenths: number; wasteAllowanceTenths: number; sourceReference?: string; }
    const specs = new Map<string, ValidatedRollSpec>();
    for (const [index, rawSpec] of validatedSpecs.entries()) {
      const label = "Rulo tanımının " + (index + 1) + ". satırı";
      if (!isRecord(rawSpec)) return blocked(label + " nesne olmalıdır.");
      for (const key of Object.keys(rawSpec)) if (!allowedSpecKeys.has(key)) return blocked(label + " desteklenmeyen alan içeriyor: " + key + ".");
      const edgeBandingId = requireIdentifier(rawSpec.edgeBandingId, label + " katalog kimliği");
      if (specs.has(edgeBandingId)) return blocked("Yinelenen rulo tanımı: " + edgeBandingId + ".");
      const rollLengthTenths = mmToTenths(rawSpec.rollLengthMm, label + " rulo uzunluğu", false);
      const wasteAllowanceTenths = rawSpec.wasteAllowanceMm === undefined ? 0 : mmToTenths(rawSpec.wasteAllowanceMm, label + " ek payı", true);
      const sourceReference = rawSpec.sourceReference === undefined ? undefined : rawSpec.sourceReference;
      if (sourceReference !== undefined && (typeof sourceReference !== "string" || sourceReference.trim() === "" || sourceReference.trim() !== sourceReference || sourceReference.length > 256)) {
        return blocked(label + " kaynak referansı boş, kenar boşluklu veya 256 karakterden uzun olamaz.");
      }
      specs.set(edgeBandingId, {
        edgeBandingId, rollLengthMm: mmFromTenths(rollLengthTenths), wasteAllowanceMm: mmFromTenths(wasteAllowanceTenths),
        rollLengthTenths, wasteAllowanceTenths, ...(sourceReference === undefined ? {} : { sourceReference })
      });
    }

    const unusedSpecs = [...specs.keys()].filter(id => !aggregates.has(id)).sort(compareText);
    if (unusedSpecs.length) return blocked("Tüketimde bulunmayan rulo tanımları: " + unusedSpecs.join(", ") + ".");
    const missingRollSpecs = [...aggregates.keys()].filter(id => !specs.has(id)).sort(compareText);
    if (missingRollSpecs.length) {
      return { status: "incomplete", plans: null, missingRollSpecs, diagnostics: ["Her kenar bandı katalog kimliği için rulo uzunluğu tanımlanmalıdır."] };
    }

    const plans: ProjectEdgeBandingRollPlan[] = [];
    for (const edgeBandingId of [...aggregates.keys()].sort(compareText)) {
      const aggregate = aggregates.get(edgeBandingId)!;
      const spec = specs.get(edgeBandingId)!;
      const requiredTenths = aggregate.lengthTenths + spec.wasteAllowanceTenths;
      if (!Number.isSafeInteger(requiredTenths)) return blocked("Gerekli kenar bandı uzunluğu güvenli aralığı aşıyor.");
      const rollCount = Math.ceil(requiredTenths / spec.rollLengthTenths);
      const purchasedTenths = rollCount * spec.rollLengthTenths;
      if (!Number.isSafeInteger(purchasedTenths) || purchasedTenths < requiredTenths) return blocked("Satın alınacak kenar bandı uzunluğu güvenli aralığı aşıyor.");
      const leftoverTenths = purchasedTenths - requiredTenths;
      plans.push({
        edgeBandingId, consumedLengthMm: mmFromTenths(aggregate.lengthTenths), wasteAllowanceMm: spec.wasteAllowanceMm,
        requiredLengthMm: mmFromTenths(requiredTenths), rollLengthMm: spec.rollLengthMm, rollCount,
        purchasedLengthMm: mmFromTenths(purchasedTenths), leftoverLengthMm: mmFromTenths(leftoverTenths),
        partIds: [...aggregate.partIds].sort(compareText), furnitureIds: [...aggregate.furnitureIds].sort(compareText),
        ...(spec.sourceReference === undefined ? {} : { sourceReference: spec.sourceReference })
      });
    }
    return { status: "ready", plans, missingRollSpecs: [], diagnostics: [] };
  } catch (error) {
    return blocked(safeThrownMessage(error, "Kenar bandı rulo planı güvenli biçimde incelenemedi."));
  }
}
