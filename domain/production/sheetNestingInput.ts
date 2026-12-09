import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
export const SHEET_GRAIN_DIRECTIONS = ["length", "width", "none"] as const;

export type SheetGrainDirection = (typeof SHEET_GRAIN_DIRECTIONS)[number];
export type SheetNestingRotation = 0 | 90;

export interface SheetNestingSheet {
  materialId: string;
  widthMm: number;
  lengthMm: number;
  thicknessMm: number;
  grainDirection: SheetGrainDirection;
}

export interface SheetNestingPart {
  id: string;
  materialId: string;
  widthMm: number;
  lengthMm: number;
  thicknessMm: number;
  quantity: number;
  grainDirection: SheetGrainDirection;
  /** Only explicit rectangular geometry is accepted by this first-stage input contract. */
  geometry: "rectangular";
}

export interface SheetNestingNormalizedPart extends SheetNestingPart {
  allowedRotationsDeg: readonly SheetNestingRotation[];
}

export interface SheetNestingBatchResult {
  schemaVersion: 1;
  sheet: SheetNestingSheet;
  kerfMm: number;
  parts: SheetNestingNormalizedPart[];
  /** Sum of quantities without expanding rows into individual physical pieces. */
  totalPieceCount: number;
}

export type SheetNestingInputReport =
  | {
      schemaVersion: 1;
      status: "ready" | "empty";
      result: SheetNestingBatchResult;
      diagnostics: [];
    }
  | {
      schemaVersion: 1;
      status: "blocked";
      result: null;
      diagnostics: string[];
    };

const MATERIAL_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const ALLOWED_ROTATIONS: readonly SheetNestingRotation[] = [0, 90];

const REQUEST_KEYS = new Set(["schemaVersion", "sheet", "kerfMm", "parts"]);
const SHEET_KEYS = new Set(["materialId", "widthMm", "lengthMm", "thicknessMm", "grainDirection"]);
const PART_KEYS = new Set([
  "id", "materialId", "widthMm", "lengthMm", "thicknessMm",
  "quantity", "grainDirection", "geometry"
]);
const MAX_SHEET_NESTING_PARTS = 100_000;

function copyDataRecord(
  value: unknown,
  label: string,
  allowedKeys: ReadonlySet<string>
): Record<string, unknown> {
  try {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
    }
    const copy = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== "string") {
        throw createSafeValidationError(label + " alanları yalnızca metin anahtarı içermelidir.");
      }
      if (!allowedKeys.has(key)) {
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

function requireIdentifier(value: unknown, label: string): string {
  if (
    typeof value !== "string" ||
    value.trim() === "" ||
    value.trim() !== value
  ) {
    throw createSafeValidationError(label + " boş olmayan ve kenar boşluğu içermeyen bir metin olmalıdır.");
  }
  return value;
}

function requireMaterialId(value: unknown, label: string): string {
  if (typeof value !== "string" || !MATERIAL_ID_PATTERN.test(value)) {
    throw createSafeValidationError(label + " geçerli bir katalog malzeme kimliği olmalıdır.");
  }
  return value;
}

function normalizeMm(value: unknown, label: string, allowZero: boolean): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    (allowZero ? value < 0 : value <= 0)
  ) {
    throw createSafeValidationError(label + (allowZero
      ? " sıfır veya pozitif ve sonlu bir mm değeri olmalıdır."
      : " sıfırdan büyük ve sonlu bir mm değeri olmalıdır."));
  }

  const scaled = value * 10;
  if (!Number.isFinite(scaled)) {
    throw createSafeValidationError(label + " 0.1 mm normalizasyon aralığını aşıyor.");
  }

  const normalized = Math.round(scaled + Number.EPSILON * 10) / 10;
  if (!Number.isFinite(normalized) || (!allowZero && normalized <= 0)) {
    throw createSafeValidationError(label + " 0.1 mm normalizasyonundan sonra geçerli kalmalıdır.");
  }
  return normalized === 0 ? 0 : normalized;
}

function denseDataArray(value: unknown, label: string): unknown[] {
  try {
    if (!Array.isArray(value)) throw createSafeValidationError(label + " bir liste olmalıdır.");
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw createSafeValidationError(label + " standart yoğun dizi olmalıdır.");
    }
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
    if (typeof length !== "number" || !Number.isSafeInteger(length) || length < 0) {
      throw createSafeValidationError(label + " boş veya erişimci içeren öğe taşıyamaz.");
    }
    if (length > MAX_SHEET_NESTING_PARTS) {
      throw createSafeValidationError(label + " liste olmalı ve " + MAX_SHEET_NESTING_PARTS + " satırı aşmamalıdır.");
    }
    const arrayKeys = Reflect.ownKeys(value);
    if (arrayKeys.length !== length + 1) {
      throw createSafeValidationError(label + " boş veya erişimci içeren öğe taşıyamaz.");
    }
    for (const key of arrayKeys) {
      if (key === "length") continue;
      if (
        typeof key !== "string" ||
        !/^(0|[1-9]\d*)$/.test(key) ||
        Number(key) >= length
      ) {
        throw createSafeValidationError(label + " boş veya erişimci içeren öğe taşıyamaz.");
      }
    }
    const items: unknown[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError(label + " boş veya erişimci içeren öğe taşıyamaz.");
      }
      items.push(descriptor.value);
    }
    return items;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function readGrainDirection(value: unknown, label: string): SheetGrainDirection {
  if (
    value !== "length" &&
    value !== "width" &&
    value !== "none"
  ) {
    throw createSafeValidationError(label + " length, width veya none olmalıdır.");
  }
  return value;
}

function grainCompatibleRotations(
  sheetDirection: SheetGrainDirection,
  partDirection: SheetGrainDirection
): SheetNestingRotation[] {
  if (sheetDirection === "none" || partDirection === "none") {
    return [...ALLOWED_ROTATIONS];
  }
  return sheetDirection === partDirection ? [0] : [90];
}

function fitsSheetEnvelope(
  widthMm: number,
  lengthMm: number,
  sheet: SheetNestingSheet,
  rotation: SheetNestingRotation
): boolean {
  return rotation === 0
    ? widthMm <= sheet.widthMm && lengthMm <= sheet.lengthMm
    : lengthMm <= sheet.widthMm && widthMm <= sheet.lengthMm;
}


/**
 * Validates one user-defined stock-sheet batch before any nesting algorithm runs.
 * It checks material/thickness identity, mm dimensions, quantity, grain-compatible
 * 0/90-degree orientations and rectangular sheet-envelope fit. It does not place
 * parts, consume kerf, calculate yield or produce CNC/machine instructions.
 */
export function validateSheetNestingInput(value: unknown): SheetNestingInputReport {
  try {
    const request = copyDataRecord(value, "Levha yerleşim girdisi", REQUEST_KEYS);

    if (request.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen levha yerleşim girdisi şema sürümü.");
    }

    const rawSheet = copyDataRecord(request.sheet, "Levha", SHEET_KEYS);

    const sheet: SheetNestingSheet = {
      materialId: requireMaterialId(rawSheet.materialId, "Levha malzeme kimliği"),
      widthMm: normalizeMm(rawSheet.widthMm, "Levha genişliği", false),
      lengthMm: normalizeMm(rawSheet.lengthMm, "Levha uzunluğu", false),
      thicknessMm: normalizeMm(rawSheet.thicknessMm, "Levha kalınlığı", false),
      grainDirection: readGrainDirection(rawSheet.grainDirection, "Levha damar yönü")
    };
    const kerfMm = normalizeMm(request.kerfMm, "Testere kesim payı (kerf)", true);

    const rawParts = denseDataArray(request.parts, "Levha yerleşim parçaları");

    const seenIds = new Set<string>();
    let totalPieceCount = 0;

    const parts: SheetNestingNormalizedPart[] = rawParts.map((rawPart, index) => {
      const label = "Levha yerleşim parçasının " + (index + 1) + ". kaydı";
      const part = copyDataRecord(rawPart, label, PART_KEYS);

      const id = requireIdentifier(part.id, "Levha yerleşim parçası kimliği");
      if (seenIds.has(id)) {
        throw createSafeValidationError("Yinelenen levha yerleşim parçası kimliği: " + id + ".");
      }
      seenIds.add(id);

      if (part.geometry !== "rectangular") {
        throw createSafeValidationError(id + " parçasının geometrisi desteklenmiyor; yalnızca rectangular kabul edilir.");
      }

      const materialId = requireMaterialId(part.materialId, id + " malzeme kimliği");
      if (materialId !== sheet.materialId) {
        throw createSafeValidationError(id + " parçasının malzeme kimliği levha malzemesiyle eşleşmiyor.");
      }

      const widthMm = normalizeMm(part.widthMm, id + " genişliği", false);
      const lengthMm = normalizeMm(part.lengthMm, id + " uzunluğu", false);
      const thicknessMm = normalizeMm(part.thicknessMm, id + " kalınlığı", false);
      if (thicknessMm !== sheet.thicknessMm) {
        throw createSafeValidationError(id + " parçasının kalınlığı levha kalınlığıyla eşleşmiyor.");
      }

      if (
        typeof part.quantity !== "number" ||
        !Number.isSafeInteger(part.quantity) ||
        part.quantity <= 0
      ) {
        throw createSafeValidationError(id + " parça adedi pozitif güvenli bir tam sayı olmalıdır.");
      }
      totalPieceCount += part.quantity;
      if (!Number.isSafeInteger(totalPieceCount)) {
        throw createSafeValidationError("Toplam parça adedi güvenli tam sayı aralığını aşıyor.");
      }

      const grainDirection = readGrainDirection(part.grainDirection, id + " damar yönü");
      const grainRotations = grainCompatibleRotations(sheet.grainDirection, grainDirection);
      const allowedRotationsDeg = grainRotations.filter((rotation) =>
        fitsSheetEnvelope(widthMm, lengthMm, sheet, rotation)
      );

      if (allowedRotationsDeg.length === 0) {
        throw createSafeValidationError(id + " parçası damar yönünü koruyan 0/90 derece yönlerde levha sınırlarına sığmıyor.");
      }

      return {
        id,
        materialId,
        widthMm,
        lengthMm,
        thicknessMm,
        quantity: part.quantity,
        grainDirection,
        geometry: "rectangular",
        allowedRotationsDeg
      };
    });

    const result: SheetNestingBatchResult = {
      schemaVersion: 1,
      sheet,
      kerfMm,
      parts,
      totalPieceCount
    };

    return {
      schemaVersion: 1,
      status: parts.length === 0 ? "empty" : "ready",
      result,
      diagnostics: []
    };
  } catch (error) {
    return {
      schemaVersion: 1,
      status: "blocked",
      result: null,
      diagnostics: [safeThrownMessage(error, "Levha yerleşim girdisi güvenli biçimde doğrulanamadı.")]
    };
  }
}
