import type { CabinetProjectProductionResult } from "./projectProduction.ts";
import {
  calculateProjectMaterialConsumptionSummary,
  type ProjectMaterialConsumptionSummary
} from "./projectMaterialSummary.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

export interface ProjectMaterialYieldInput {
  materialId: string;
  thicknessMm: number;
  /** Net usable panel area as a percentage of the gross purchased material area. */
  yieldPercent: number;
}

export interface ProjectMaterialYieldLine {
  material: string;
  materialId: string | null;
  thicknessMm: number;
  partIds: string[];
  /** Aggregate quantity of the source Part rows in this material group. */
  totalQuantity?: number;
  netAreaM2: number;
  status: "ready" | "not-configured";
  yieldPercent: number | null;
  grossAreaM2: number | null;
  wasteAreaM2: number | null;
  unconfiguredReason?: "missing-material-id" | "missing-yield-input";
}

export interface ProjectMaterialYieldSummary {
  status: "empty" | "incomplete" | "ready" | "blocked";
  lineCount: number;
  configuredLineCount: number;
  unconfiguredLineCount: number;
  lines: ProjectMaterialYieldLine[];
  /** Net panel face area is always available for a valid production result. */
  totalNetAreaM2: number | null;
  /** Gross/waste totals are null until every material group has an explicit yield. */
  totalGrossAreaM2: number | null;
  totalWasteAreaM2: number | null;
  diagnostics: string[];
}

const materialIdPattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const areaScale = 1_000_000n;
const yieldScale = 10_000n;
const maxYieldInputCount = 10_000;
const allowedInputKeys = new Set(["materialId", "thicknessMm", "yieldPercent"]);

function inspect<T>(read: () => T, label: string): T {
  try {
    return read();
  } catch {
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

const maxProductionArrayLength = 100_000;
const maxProductionNestedDataDepth = 32;
const maxProductionNestedDataNodes = 1_000_000;
const maxProductionObjectKeys = 100_000;

type ProductionCopyState = {
  nodes: number;
  active: WeakSet<object>;
};

const productionPartFields = [
  "id", "furnitureId", "name", "width", "length", "thickness", "quantity",
  "material", "materialId", "edgeBanding", "edgeBandingMaterialId",
  "edgeBandingUnit", "edgeBandingByEdge", "panelGeometry"
];
const nestedProductionPartFields = new Set([
  "edgeBanding", "edgeBandingByEdge", "panelGeometry"
]);

/** Bounded plain-data clone; property getters and array iterators are never invoked. */
function copyPlainProductionData(
  value: unknown,
  label: string,
  state: ProductionCopyState,
  depth = 0
): unknown {
  state.nodes += 1;
  if (state.nodes > maxProductionNestedDataNodes) {
    throw createSafeValidationError(label + " güvenli veri boyutu sınırını aşıyor.");
  }
  if (depth > maxProductionNestedDataDepth) {
    throw createSafeValidationError(label + " iç içe veri derinliği sınırını aşıyor.");
  }
  if (value === null || value === undefined || typeof value === "string" ||
      typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value !== "object") {
    throw createSafeValidationError(label + " yalnızca JSON uyumlu veri içerebilir.");
  }

  const objectValue = value as object;
  if (state.active.has(objectValue)) {
    throw createSafeValidationError(label + " döngüsel veri içeremez.");
  }
  state.active.add(objectValue);
  try {
    if (inspect(() => Array.isArray(value), label)) {
      const input = value as unknown[];
      if (inspect(() => Object.getPrototypeOf(input), label) !== Array.prototype) {
        throw createSafeValidationError(label + " standart dizi olmalıdır.");
      }
      const lengthDescriptor = inspect(
        () => Object.getOwnPropertyDescriptor(input, "length"), label
      );
      const length = lengthDescriptor && "value" in lengthDescriptor
        ? lengthDescriptor.value : undefined;
      if (typeof length !== "number" || !Number.isSafeInteger(length) ||
          length < 0 || length > maxProductionArrayLength) {
        throw createSafeValidationError(label + " en fazla 100.000 elemanlı güvenli bir dizi olmalıdır.");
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
          () => Object.getOwnPropertyDescriptor(input, String(index)), label
        );
        if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
          throw createSafeValidationError(label + " own enumerable data indeksleri içermelidir.");
        }
        copied.push(copyPlainProductionData(
          descriptor.value, label + "[" + index + "]", state, depth + 1
        ));
      }
      return copied;
    }

    const prototype = inspect(() => Object.getPrototypeOf(value), label);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
    }
    const keys = inspect(() => Reflect.ownKeys(value), label);
    if (keys.length > maxProductionObjectKeys) {
      throw createSafeValidationError(label + " çok fazla alan içeriyor.");
    }
    const copied = Object.create(null) as Record<string, unknown>;
    for (const key of keys) {
      if (typeof key !== "string") {
        throw createSafeValidationError(label + " sembol anahtarı içeremez.");
      }
      const descriptor = inspect(
        () => Object.getOwnPropertyDescriptor(value, key), label + "." + key
      );
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError(label + "." + key + " own enumerable data property olmalıdır.");
      }
      Object.defineProperty(copied, key, {
        value: copyPlainProductionData(
          descriptor.value, label + "." + key, state, depth + 1
        ),
        enumerable: true, configurable: true, writable: true
      });
    }
    return copied;
  } finally {
    state.active.delete(objectValue);
  }
}

function copyProductionRecordFields(
  value: unknown,
  fields: readonly string[],
  nestedFields: ReadonlySet<string>,
  label: string,
  state: ProductionCopyState
): Record<string, unknown> {
  if (typeof value !== "object" || value === null ||
      inspect(() => Array.isArray(value), label)) {
    throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
  }
  const prototype = inspect(() => Object.getPrototypeOf(value), label);
  if (prototype !== Object.prototype && prototype !== null) {
    throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
  }
  const copied = Object.create(null) as Record<string, unknown>;
  for (const key of fields) {
    const descriptor = inspect(
      () => Object.getOwnPropertyDescriptor(value, key), label + "." + key
    );
    if (!descriptor) continue;
    if (!descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(label + "." + key + " own enumerable data property olmalıdır.");
    }
    Object.defineProperty(copied, key, {
      value: nestedFields.has(key)
        ? copyPlainProductionData(descriptor.value, label + "." + key, state)
        : descriptor.value,
      enumerable: true, configurable: true, writable: true
    });
  }
  return copied;
}

function copyProductionRows(
  value: unknown,
  label: string,
  copyRow: (row: unknown, index: number) => Record<string, unknown>
): Record<string, unknown>[] {
  if (!inspect(() => Array.isArray(value), label)) {
    throw createSafeValidationError(label + " bir liste olmalıdır.");
  }
  const input = value as unknown[];
  if (inspect(() => Object.getPrototypeOf(input), label) !== Array.prototype) {
    throw createSafeValidationError(label + " standart bir liste olmalıdır.");
  }
  const lengthDescriptor = inspect(
    () => Object.getOwnPropertyDescriptor(input, "length"), label
  );
  const length = lengthDescriptor && "value" in lengthDescriptor
    ? lengthDescriptor.value : undefined;
  if (typeof length !== "number" || !Number.isSafeInteger(length) ||
      length < 0 || length > maxProductionArrayLength) {
    throw createSafeValidationError(label + " en fazla 100.000 satırlık güvenli bir liste olmalıdır.");
  }
  const keys = inspect(() => Reflect.ownKeys(input), label);
  if (keys.length !== length + 1) {
    throw createSafeValidationError(label + " yoğun ve ek özelliksiz olmalıdır.");
  }
  for (const key of keys) {
    if (key !== "length" &&
        (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length)) {
      throw createSafeValidationError(label + " yalnızca sıralı indeks içermelidir.");
    }
  }
  const copied: Record<string, unknown>[] = [];
  for (let index = 0; index < length; index += 1) {
    const descriptor = inspect(
      () => Object.getOwnPropertyDescriptor(input, String(index)), label
    );
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(label + " yoğun own enumerable data satırları içermelidir.");
    }
    copied.push(copyRow(descriptor.value, index));
  }
  return copied;
}

/** Copies only fields consumed by the material summary; unrelated metadata is not read. */
function copyProductionResultForYield(value: unknown): CabinetProjectProductionResult {
  const state: ProductionCopyState = { nodes: 0, active: new WeakSet<object>() };
  const project = copyProductionRecordFields(
    value, ["schemaVersion", "furniture", "parts"], new Set(),
    "Proje üretim sonucu", state
  );
  if (project.furniture !== undefined) {
    project.furniture = copyProductionRows(
      project.furniture, "Proje mobilya sonuçları",
      (row, index) => copyProductionRecordFields(
        row, ["furnitureId"], new Set(),
        "Projenin " + (index + 1) + ". mobilya sonucu", state
      )
    );
  }
  if (project.parts !== undefined) {
    project.parts = copyProductionRows(
      project.parts, "Proje üretim parçaları",
      (row, index) => copyProductionRecordFields(
        row, productionPartFields, nestedProductionPartFields,
        "Proje üretim listesinin " + (index + 1) + ". parçası", state
      )
    );
  }
  return project as unknown as CabinetProjectProductionResult;
}

function copyYieldInputRecord(value: unknown, index: number): Record<string, unknown> {
  const label = "Malzeme verim girdisinin " + (index + 1) + ". satırı";
  if (typeof value !== "object" || value === null) {
    throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
  }
  if (inspect(() => Array.isArray(value), label)) {
    throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
  }
  const prototype = inspect(() => Object.getPrototypeOf(value), label);
  if (prototype !== Object.prototype && prototype !== null) {
    throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
  }

  const copy = Object.create(null) as Record<string, unknown>;
  const keys = inspect(() => Reflect.ownKeys(value), label);
  for (const key of keys) {
    if (typeof key !== "string") {
      throw createSafeValidationError(label + " sembol anahtarı içeremez.");
    }
    if (!allowedInputKeys.has(key)) {
      throw createSafeValidationError(label + " desteklenmeyen alan içeriyor: " + key + ".");
    }
    const descriptor = inspect(() => Object.getOwnPropertyDescriptor(value, key), label);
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
}

function copyYieldInputRows(value: unknown): Record<string, unknown>[] {
  const label = "Malzeme verim girdileri";
  if (!inspect(() => Array.isArray(value), label)) {
    throw createSafeValidationError(label + " bir liste olmalıdır.");
  }
  const input = value as unknown[];
  if (inspect(() => Object.getPrototypeOf(input), label) !== Array.prototype) {
    throw createSafeValidationError(label + " standart bir liste olmalıdır.");
  }
  const lengthDescriptor = inspect(() => Object.getOwnPropertyDescriptor(input, "length"), label);
  if (!lengthDescriptor || !("value" in lengthDescriptor) ||
      typeof lengthDescriptor.value !== "number" ||
      !Number.isSafeInteger(lengthDescriptor.value) ||
      lengthDescriptor.value < 0 ||
      lengthDescriptor.value > maxYieldInputCount) {
    throw createSafeValidationError(label + " en fazla 10.000 satırlık güvenli bir liste olmalıdır.");
  }

  const length = lengthDescriptor.value;
  const keys = inspect(() => Reflect.ownKeys(input), label);
  for (const key of keys) {
    if (key === "length") continue;
    if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length) {
      throw createSafeValidationError(label + " yalnızca sıralı indeks içerebilir.");
    }
  }
  if (keys.length !== length + 1) {
    throw createSafeValidationError(label + " yoğun ve ek özelliksiz olmalıdır.");
  }

  const copied: Record<string, unknown>[] = [];
  for (let index = 0; index < length; index += 1) {
    const descriptor = inspect(
      () => Object.getOwnPropertyDescriptor(input, String(index)),
      label
    );
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(label + " yoğun own enumerable data satırları içermelidir.");
    }
    copied.push(copyYieldInputRecord(descriptor.value, index));
  }
  return copied;
}

function requireMaterialId(value: unknown, label: string): string {
  if (
    typeof value !== "string" ||
    value.trim() !== value ||
    !materialIdPattern.test(value)
  ) {
    throw createSafeValidationError(label + " geçerli bir katalog malzeme kimliği olmalıdır.");
  }
  return value;
}

function requireThicknessMm(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw createSafeValidationError(label + " sıfırdan büyük ve sonlu bir mm değeri olmalıdır.");
  }
  const normalized = Math.round(value * 10) / 10;
  if (!Number.isFinite(normalized) || Math.abs(normalized - value) > 1e-9) {
    throw createSafeValidationError(label + " en fazla 0.1 mm hassasiyetinde olmalıdır.");
  }
  return normalized;
}

function requireYieldBasisPoints(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 100) {
    throw createSafeValidationError(label + " 0'dan büyük ve 100'e eşit veya küçük bir yüzde olmalıdır.");
  }
  const basisPoints = Math.round(value * 100);
  if (
    !Number.isSafeInteger(basisPoints) ||
    basisPoints < 1 ||
    basisPoints > 10_000 ||
    Math.abs(value - basisPoints / 100) > 1e-8
  ) {
    throw createSafeValidationError(label + " en fazla 0.01 yüzde puanı hassasiyetinde olmalıdır.");
  }
  return basisPoints;
}

function materialGroupKey(materialId: string, thicknessMm: number): string {
  return JSON.stringify([materialId, Math.round(thicknessMm * 10)]);
}

function validateYieldInputs(value: unknown): ProjectMaterialYieldInput[] {
  const rows = copyYieldInputRows(value);
  const seen = new Set<string>();
  return rows.map((row, index) => {
    const label = "Malzeme verim girdisinin " + (index + 1) + ". satırı";
    const materialId = requireMaterialId(row.materialId, label + " malzeme kimliği");
    const thicknessMm = requireThicknessMm(row.thicknessMm, label + " kalınlığı");
    const yieldBasisPoints = requireYieldBasisPoints(row.yieldPercent, label + " verimi");
    const key = materialGroupKey(materialId, thicknessMm);
    if (seen.has(key)) {
      throw createSafeValidationError(
        "Yinelenen malzeme verim girdisi: " + materialId + " / " + thicknessMm + " mm."
      );
    }
    seen.add(key);
    return {
      materialId,
      thicknessMm,
      yieldPercent: yieldBasisPoints / 100
    };
  });
}

function areaToMicros(value: unknown, label: string): bigint {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw createSafeValidationError(label + " pozitif ve sonlu bir m² alanı olmalıdır.");
  }
  const scaled = value * 1_000_000;
  const rounded = Math.round(scaled);
  if (
    !Number.isSafeInteger(rounded) ||
    rounded <= 0 ||
    Math.abs(scaled - rounded) > 1e-4
  ) {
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

function emptySummary(): ProjectMaterialYieldSummary {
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

function blockedSummary(message: string): ProjectMaterialYieldSummary {
  return {
    status: "blocked",
    lineCount: 0,
    configuredLineCount: 0,
    unconfiguredLineCount: 0,
    lines: [],
    totalNetAreaM2: null,
    totalGrossAreaM2: null,
    totalWasteAreaM2: null,
    diagnostics: [message]
  };
}

/**
 * Estimates gross purchased panel area from explicit per-material/per-thickness
 * yield inputs. yieldPercent means net usable panel area divided by gross
 * purchased area; it is not a markup percentage. Missing inputs remain
 * unconfigured and suppress project-wide gross/waste totals.
 *
 * All area results use six decimal places in m² and half-up integer rounding.
 * This function does not alter the source material summary or quote price lines.
 */
export function calculateProjectMaterialYieldSummary(
  productionResult: unknown,
  yieldInputs: unknown = []
): ProjectMaterialYieldSummary {
  try {
    const safeProductionResult = copyProductionResultForYield(productionResult);
    const materials = calculateProjectMaterialConsumptionSummary(safeProductionResult);
    const inputs = validateYieldInputs(yieldInputs);
    if (materials.length === 0 && inputs.length === 0) return emptySummary();

    const materialsByKey = new Map<string, ProjectMaterialConsumptionSummary>();
    for (const material of materials) {
      if (material.materialId !== undefined) {
        materialsByKey.set(materialGroupKey(material.materialId, material.thicknessMm), material);
      }
    }

    const yieldByKey = new Map<string, ProjectMaterialYieldInput>();
    for (const input of inputs) {
      const key = materialGroupKey(input.materialId, input.thicknessMm);
      if (!materialsByKey.has(key)) {
        throw createSafeValidationError(
          "Verim girdisi bu projede bulunmayan malzeme/kalınlık grubuna ait: " +
          input.materialId + " / " + input.thicknessMm + " mm."
        );
      }
      yieldByKey.set(key, input);
    }

    const lines: ProjectMaterialYieldLine[] = [];
    const diagnostics: string[] = [];
    let totalNetMicros = 0n;
    let totalGrossMicros = 0n;
    let totalWasteMicros = 0n;
    let configuredLineCount = 0;
    let unconfiguredLineCount = 0;

    for (const material of materials) {
      const label = material.material + " (" + material.thicknessMm + " mm)";
      const netMicros = areaToMicros(material.panelAreaM2, label + " net alanı");
      totalNetMicros += netMicros;
      const input = material.materialId === undefined
        ? undefined
        : yieldByKey.get(materialGroupKey(material.materialId, material.thicknessMm));

      if (input === undefined) {
        unconfiguredLineCount += 1;
        const unconfiguredReason = material.materialId === undefined
          ? "missing-material-id"
          : "missing-yield-input";
        diagnostics.push(
          unconfiguredReason === "missing-material-id"
            ? label + " için katalog malzeme kimliği bulunmadığından verim girdisi eşleştirilemedi."
            : label + " için kullanıcı verim yüzdesi girilmedi."
        );
        lines.push({
          material: material.material,
          materialId: material.materialId ?? null,
          thicknessMm: material.thicknessMm,
          partIds: [...material.partIds],
          totalQuantity: material.totalQuantity,
          netAreaM2: areaFromMicros(netMicros, label + " net alanı"),
          status: "not-configured",
          yieldPercent: null,
          grossAreaM2: null,
          wasteAreaM2: null,
          unconfiguredReason
        });
        continue;
      }

      const yieldBasisPoints = Math.round(input.yieldPercent * 100);
      const grossMicros = (
        netMicros * yieldScale + BigInt(yieldBasisPoints) / 2n
      ) / BigInt(yieldBasisPoints);
      const wasteMicros = grossMicros - netMicros;
      totalGrossMicros += grossMicros;
      totalWasteMicros += wasteMicros;
      configuredLineCount += 1;
      lines.push({
        material: material.material,
        materialId: material.materialId ?? null,
        thicknessMm: material.thicknessMm,
        partIds: [...material.partIds],
        totalQuantity: material.totalQuantity,
        netAreaM2: areaFromMicros(netMicros, label + " net alanı"),
        status: "ready",
        yieldPercent: input.yieldPercent,
        grossAreaM2: areaFromMicros(grossMicros, label + " brüt alanı"),
        wasteAreaM2: areaFromMicros(wasteMicros, label + " fire alanı")
      });
    }

    const totalNetAreaM2 = areaFromMicros(totalNetMicros, "Proje net malzeme alanı");
    const isComplete = unconfiguredLineCount === 0;
    return {
      status: isComplete ? "ready" : "incomplete",
      lineCount: lines.length,
      configuredLineCount,
      unconfiguredLineCount,
      lines,
      totalNetAreaM2,
      totalGrossAreaM2: isComplete
        ? areaFromMicros(totalGrossMicros, "Proje brüt malzeme alanı")
        : null,
      totalWasteAreaM2: isComplete
        ? areaFromMicros(totalWasteMicros, "Proje fire alanı")
        : null,
      diagnostics
    };
  } catch (error) {
    return blockedSummary(safeThrownMessage(
      error,
      "Proje malzeme verim hesabı güvenli biçimde tamamlanamadı."
    ));
  }
}
