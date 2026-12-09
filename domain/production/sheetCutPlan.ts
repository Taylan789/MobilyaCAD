import {
  MAX_SHEET_NESTING_LAYOUT_PIECES,
  type SheetNestingEdgeTrimMm
} from "./sheetNestingLayout.ts";
import {
  validateSheetNestingInput,
  type SheetNestingBatchResult,
  type SheetNestingRotation
} from "./sheetNestingInput.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

export interface SheetCutPlanSourcePart {
  id: string;
  materialId: string;
  widthMm: number;
  lengthMm: number;
  thicknessMm: number;
  quantity: number;
  grainDirection: SheetNestingBatchResult["parts"][number]["grainDirection"];
  geometry: "rectangular";
}
export interface SheetCutPlanPlacement {
  sourcePartId: string;
  pieceNumber: number;
  sheetIndex: number;
  xMm: number;
  yMm: number;
  widthMm: number;
  lengthMm: number;
  rotationDeg: SheetNestingRotation;
}
export interface SheetCutPlanSheet {
  index: number;
  pieceCount: number;
  placements: SheetCutPlanPlacement[];
}
export interface SheetCutPlanResult {
  schemaVersion: 1;
  strategy: "deterministic-shelf-v1";
  stockSheet: SheetNestingBatchResult["sheet"];
  kerfMm: number;
  edgeTrimMm?: SheetNestingEdgeTrimMm;
  sourceParts: SheetCutPlanSourcePart[];
  sheets: SheetCutPlanSheet[];
  totalPieceCount: number;
}
export type SheetCutPlanReport =
  | { schemaVersion: 1; status: "ready" | "empty"; result: SheetCutPlanResult; diagnostics: [] }
  | { schemaVersion: 1; status: "blocked"; result: null; diagnostics: string[] };

type Rec = Record<string, unknown>;
type Part = SheetNestingBatchResult["parts"][number];

const REQUEST_KEYS = new Set(["schemaVersion", "batch", "layout"]);
const REPORT_KEYS = new Set(["schemaVersion", "status", "result", "diagnostics"]);
const BATCH_KEYS = new Set(["schemaVersion", "sheet", "kerfMm", "parts", "totalPieceCount"]);
const BATCH_PART_KEYS = new Set([
  "id", "materialId", "widthMm", "lengthMm", "thicknessMm",
  "quantity", "grainDirection", "geometry", "allowedRotationsDeg"
]);
const SHEET_KEYS = new Set(["materialId", "widthMm", "lengthMm", "thicknessMm", "grainDirection"]);
const TRIM_KEYS = new Set(["left", "right", "top", "bottom"]);
const LAYOUT_RESULT_KEYS = new Set([
  "schemaVersion", "strategy", "sheet", "kerfMm", "edgeTrimMm", "sheets", "totalPieceCount"
]);
const LAYOUT_SHEET_KEYS = new Set(["index", "placements", "pieceCount"]);
const PLACEMENT_KEYS = new Set([
  "sourcePartId", "pieceNumber", "xMm", "yMm", "widthMm", "lengthMm", "rotationDeg"
]);
const PLAN_KEYS = new Set([
  "schemaVersion", "strategy", "stockSheet", "kerfMm", "edgeTrimMm",
  "sourceParts", "sheets", "totalPieceCount"
]);
const SOURCE_PART_KEYS = new Set([
  "id", "materialId", "widthMm", "lengthMm", "thicknessMm", "quantity", "grainDirection", "geometry"
]);
const PLAN_SHEET_KEYS = new Set(["index", "pieceCount", "placements"]);
const PLAN_PLACEMENT_KEYS = new Set([
  "sourcePartId", "pieceNumber", "sheetIndex", "xMm", "yMm", "widthMm", "lengthMm", "rotationDeg"
]);
const JSON_ENVELOPE_KEYS = new Set(["format", "formatVersion", "plan"]);

/**
 * Copies a plain record through own enumerable data descriptors only.
 * Accessors, inherited/custom prototypes, symbol keys and Proxy reflection
 * failures are rejected before any field value is read; opaque thrown values
 * are never inspected beyond the registered safe-message WeakMap lookup.
 */
function copyPlainDataRecord(
  value: unknown,
  label: string,
  allowedKeys: ReadonlySet<string>
): Rec {
  try {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
    }
    const copy = Object.create(null) as Rec;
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
    if (
      (typeof error === "object" && error !== null) &&
      safeThrownMessage(error, "") !== ""
    ) {
      throw error;
    }
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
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
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw createSafeValidationError(label + " boş veya erişimci içeren öğe taşıyamaz.");
      }
      items.push(descriptor.value);
    }
    return items;
  } catch (error) {
    if (
      (typeof error === "object" && error !== null) &&
      safeThrownMessage(error, "") !== ""
    ) {
      throw error;
    }
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}
function identifier(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "" || value.trim() !== value) {
    throw createSafeValidationError(label + " boş olmayan ve kenar boşluğu içermeyen bir metin olmalıdır.");
  }
  return value;
}
function mm(value: unknown, label: string, zero: boolean): number {
  if (typeof value !== "number" || !Number.isFinite(value) || (zero ? value < 0 : value <= 0)) {
    throw createSafeValidationError(label + (zero
      ? " sıfır veya pozitif ve sonlu bir mm değeri olmalıdır."
      : " sıfırdan büyük ve sonlu bir mm değeri olmalıdır."));
  }
  const scaled = value * 10;
  if (!Number.isFinite(scaled) || Math.abs(scaled) > Number.MAX_SAFE_INTEGER) {
    throw createSafeValidationError(label + " güvenli 0.1 mm hassasiyet aralığını aşıyor.");
  }
  const normalized = Math.round(scaled + Number.EPSILON * 10) / 10;
  if (normalized !== value) throw createSafeValidationError(label + " 0.1 mm hassasiyetinde normalize edilmiş olmalıdır.");
  return normalized === 0 ? 0 : value;
}
function addMm(a: number, b: number, label: string): number {
  const value = a + b;
  const scaled = value * 10;
  if (!Number.isFinite(scaled) || Math.abs(scaled) > Number.MAX_SAFE_INTEGER) {
    throw createSafeValidationError(label + " güvenli 0.1 mm koordinat aralığını aşıyor.");
  }
  return Math.round(scaled + Number.EPSILON * 10) / 10;
}
function normalizeEdgeTrimMm(
  value: unknown,
  stockSheet: SheetNestingBatchResult["sheet"]
): SheetNestingEdgeTrimMm | undefined {
  if (value === undefined) return undefined;
  const trim = copyPlainDataRecord(value, "Levha kenar trim payı", TRIM_KEYS);
  const left = mm(trim.left, "Sol trim payı", true);
  const right = mm(trim.right, "Sağ trim payı", true);
  const top = mm(trim.top, "Üst trim payı", true);
  const bottom = mm(trim.bottom, "Alt trim payı", true);
  if (addMm(left, right, "Yatay trim toplamı") >= stockSheet.widthMm) {
    throw createSafeValidationError("Sol/sağ trim payları levhada pozitif kullanılabilir genişlik bırakmalıdır.");
  }
  if (addMm(top, bottom, "Düşey trim toplamı") >= stockSheet.lengthMm) {
    throw createSafeValidationError("Üst/alt trim payları levhada pozitif kullanılabilir uzunluk bırakmalıdır.");
  }
  return { left, right, top, bottom };
}
const validationFallback = "Kesim planı güvenli biçimde doğrulanamadı.";
const parserFallback = "Kesim planı JSON içeriği güvenli biçimde doğrulanamadı.";
const areaSummaryFallback = "Kesim planı alan özeti güvenli biçimde hesaplanamadı.";
const serializationFallback = "Kesim planı JSON serileştirmesi güvenli biçimde tamamlanamadı.";

function fail(error: unknown, fallback = validationFallback): SheetCutPlanReport {
  return {
    schemaVersion: 1,
    status: "blocked",
    result: null,
    diagnostics: [safeThrownMessage(error, fallback)]
  };
}

type ExpandedPlacement = {
  left: number;
  right: number;
  top: number;
  bottom: number;
  topIndex: number;
  bottomIndex: number;
};

function safeInteger(value: number, label: string): number {
  if (!Number.isSafeInteger(value)) {
    throw createSafeValidationError(label + " güvenli 0.1 mm koordinat aralığını aşıyor.");
  }
  return value;
}

function mmTicks(value: number, label: string): number {
  return safeInteger(value * 10, label);
}

function safeAddInteger(a: number, b: number, label: string): number {
  return safeInteger(a + b, label);
}

function safeSubtractInteger(a: number, b: number, label: string): number {
  return safeInteger(a - b, label);
}

function safeDoubleInteger(value: number, label: string): number {
  return safeInteger(value * 2, label);
}

/** Range-add / range-maximum tree over compressed Y intervals. */
class IntervalCoverageTree {
  private readonly segmentCount: number;
  private readonly maximum: Int32Array;
  private readonly lazy: Int32Array;

  constructor(segmentCount: number) {
    this.segmentCount = segmentCount;
    const capacity = Math.max(4, segmentCount * 4 + 4);
    this.maximum = new Int32Array(capacity);
    this.lazy = new Int32Array(capacity);
  }

  add(start: number, end: number, delta: number): void {
    this.update(1, 0, this.segmentCount - 1, start, end, delta);
  }

  max(start: number, end: number): number {
    return this.query(1, 0, this.segmentCount - 1, start, end);
  }

  private update(
    node: number,
    left: number,
    right: number,
    queryLeft: number,
    queryRight: number,
    delta: number
  ): void {
    if (queryLeft <= left && right <= queryRight) {
      this.maximum[node] = (this.maximum[node] ?? 0) + delta;
      this.lazy[node] = (this.lazy[node] ?? 0) + delta;
      return;
    }

    const middle = Math.floor((left + right) / 2);
    if (queryLeft <= middle) {
      this.update(node * 2, left, middle, queryLeft, queryRight, delta);
    }
    if (queryRight > middle) {
      this.update(node * 2 + 1, middle + 1, right, queryLeft, queryRight, delta);
    }
    this.maximum[node] = (this.lazy[node] ?? 0) +
      Math.max(this.maximum[node * 2] ?? 0, this.maximum[node * 2 + 1] ?? 0);
  }

  private query(
    node: number,
    left: number,
    right: number,
    queryLeft: number,
    queryRight: number
  ): number {
    if (queryLeft <= left && right <= queryRight) {
      return this.maximum[node] ?? 0;
    }

    const middle = Math.floor((left + right) / 2);
    let result = Number.NEGATIVE_INFINITY;
    if (queryLeft <= middle) {
      result = Math.max(
        result,
        this.query(node * 2, left, middle, queryLeft, queryRight)
      );
    }
    if (queryRight > middle) {
      result = Math.max(
        result,
        this.query(node * 2 + 1, middle + 1, right, queryLeft, queryRight)
      );
    }
    return (this.lazy[node] ?? 0) + result;
  }
}

/**
 * Detects any pair whose expanded rectangles overlap with positive area.
 * Expanding each rectangle by kerf / 2 on all sides makes this equivalent to
 * requiring at least kerf clearance in one axis for every pair. A sweep line
 * plus a compressed-Y range-max tree keeps the check O(n log n), not O(n²).
 */
function assertKerfSeparated(
  placements: readonly SheetCutPlanPlacement[],
  kerfMm: number,
  sheetIndex: number
): void {
  if (placements.length < 2) return;

  const kerfTicks = mmTicks(kerfMm, "Kerf");
  const expanded = placements.map((item) => {
    const x = mmTicks(item.xMm, "Placement X");
    const y = mmTicks(item.yMm, "Placement Y");
    const width = mmTicks(item.widthMm, "Placement genişliği");
    const length = mmTicks(item.lengthMm, "Placement uzunluğu");
    const right = safeAddInteger(x, width, "Placement sağ sınırı");
    const bottom = safeAddInteger(y, length, "Placement alt sınırı");

    return {
      left: safeSubtractInteger(safeDoubleInteger(x, "Placement X"), kerfTicks, "Genişletilmiş sol sınır"),
      right: safeAddInteger(safeDoubleInteger(right, "Placement sağ sınırı"), kerfTicks, "Genişletilmiş sağ sınır"),
      top: safeSubtractInteger(safeDoubleInteger(y, "Placement Y"), kerfTicks, "Genişletilmiş üst sınır"),
      bottom: safeAddInteger(safeDoubleInteger(bottom, "Placement alt sınırı"), kerfTicks, "Genişletilmiş alt sınır"),
      topIndex: -1,
      bottomIndex: -1
    };
  });

  const yCoordinates = Array.from(
    new Set(expanded.flatMap((item) => [item.top, item.bottom]))
  ).sort((a, b) => a - b);
  const yIndices = new Map<number, number>(
    yCoordinates.map((coordinate, index) => [coordinate, index])
  );

  const intervals: ExpandedPlacement[] = expanded.map((item) => {
    const topIndex = yIndices.get(item.top);
    const bottomIndex = yIndices.get(item.bottom);
    if (topIndex === undefined || bottomIndex === undefined || bottomIndex <= topIndex) {
      throw createSafeValidationError("Yerleşim kerf denetimi için Y aralığı geçersiz.");
    }
    return { ...item, topIndex, bottomIndex: bottomIndex - 1 };
  });

  const byStart = [...intervals].sort((a, b) =>
    a.left - b.left || a.right - b.right || a.top - b.top || a.bottom - b.bottom
  );
  const byEnd = [...intervals].sort((a, b) =>
    a.right - b.right || a.left - b.left || a.top - b.top || a.bottom - b.bottom
  );
  const coverage = new IntervalCoverageTree(yCoordinates.length - 1);
  let nextEnd = 0;

  for (const current of byStart) {
    while (nextEnd < byEnd.length && byEnd[nextEnd]!.right <= current.left) {
      const expired = byEnd[nextEnd]!;
      coverage.add(expired.topIndex, expired.bottomIndex, -1);
      nextEnd += 1;
    }

    if (coverage.max(current.topIndex, current.bottomIndex) > 0) {
      throw createSafeValidationError(
        "Levha " + sheetIndex +
        " üzerindeki placement'lar çakışıyor veya gereken kerf aralığını korumuyor."
      );
    }
    coverage.add(current.topIndex, current.bottomIndex, 1);
  }
}
function normalizeBatch(value: unknown): SheetNestingBatchResult {
  const input = copyPlainDataRecord(value, "Levha nesting batch sonucu", BATCH_KEYS);
  if (input.schemaVersion !== 1) throw createSafeValidationError("Desteklenmeyen levha nesting batch şema sürümü.");
  const rawParts = denseDataArray(input.parts, "Levha nesting batch parçaları");
  const parts = rawParts.map((raw, index) => {
    const part = copyPlainDataRecord(raw, "Levha nesting batch parçasının " + (index + 1) + ". kaydı", BATCH_PART_KEYS);
    return {
      id: part.id, materialId: part.materialId, widthMm: part.widthMm,
      lengthMm: part.lengthMm, thicknessMm: part.thicknessMm,
      quantity: part.quantity, grainDirection: part.grainDirection, geometry: part.geometry
    };
  });
  const sheet = copyPlainDataRecord(input.sheet, "Levha", SHEET_KEYS);
  const validated = validateSheetNestingInput({
    schemaVersion: 1, sheet, kerfMm: input.kerfMm, parts
  });
  if (validated.status === "blocked" || validated.result === null) {
    throw createSafeValidationError(validated.diagnostics.join(" "));
  }
  if (
    typeof input.totalPieceCount !== "number" ||
    !Number.isSafeInteger(input.totalPieceCount) ||
    input.totalPieceCount !== validated.result.totalPieceCount
  ) throw createSafeValidationError("Levha nesting batch toplam parça adedi içerikle eşleşmiyor.");
  if (validated.result.totalPieceCount > MAX_SHEET_NESTING_LAYOUT_PIECES) {
    throw createSafeValidationError("Kesim planı tek seferde en fazla " + MAX_SHEET_NESTING_LAYOUT_PIECES + " fiziksel parçayı destekler.");
  }
  return validated.result;
}

/** Creates a machine-independent plan; it does not emit cut order, saw paths or CNC instructions. */
export function createSheetCutPlan(value: unknown): SheetCutPlanReport {
  try {
    const request = copyPlainDataRecord(value, "Makine bağımsız kesim planı isteği", REQUEST_KEYS);
    if (request.schemaVersion !== 1) throw createSafeValidationError("Desteklenmeyen makine bağımsız kesim planı şema sürümü.");
    const batch = normalizeBatch(request.batch);

    const report = copyPlainDataRecord(request.layout, "Levha yerleşim raporu", REPORT_KEYS);
    if (report.schemaVersion !== 1) throw createSafeValidationError("Desteklenmeyen levha yerleşim raporu şema sürümü.");
    if (report.status === "blocked") {
      if (report.result !== null) {
        throw createSafeValidationError("Blocked yerleşim raporu geçerli tanı ve null sonuç taşımalıdır.");
      }
      const rawDiagnostics = denseDataArray(report.diagnostics, "Yerleşim raporu tanıları");
      const diagnostics = rawDiagnostics.filter(
        (item): item is string => typeof item === "string" && item.trim() !== ""
      );
      if (diagnostics.length !== rawDiagnostics.length || diagnostics.length === 0) {
        throw createSafeValidationError("Blocked yerleşim raporu boş olmayan metin tanıları taşımalıdır.");
      }
      throw createSafeValidationError(diagnostics.join(" "));
    }
    if (report.status !== "ready" && report.status !== "empty") {
      throw createSafeValidationError("Yerleşim raporu ready, empty veya blocked durumunda olmalıdır.");
    }
    if (denseDataArray(report.diagnostics, "Yerleşim raporu tanıları").length !== 0) {
      throw createSafeValidationError("Ready/empty yerleşim raporu tanı içermemelidir.");
    }

    const layout = copyPlainDataRecord(report.result, "Levha yerleşim sonucu", LAYOUT_RESULT_KEYS);
    if (layout.schemaVersion !== 1 || layout.strategy !== "deterministic-shelf-v1") {
      throw createSafeValidationError("Desteklenmeyen levha yerleşim sonucu sürümü veya stratejisi.");
    }
    const stock = copyPlainDataRecord(layout.sheet, "Yerleşim levhası", SHEET_KEYS);
    for (const key of ["materialId", "widthMm", "lengthMm", "thicknessMm", "grainDirection"] as const) {
      if (stock[key] !== batch.sheet[key]) {
        throw createSafeValidationError("Yerleşim levhası " + key + " alanı doğrulanmış batch ile eşleşmiyor.");
      }
    }
    const kerfMm = mm(layout.kerfMm, "Yerleşim kerf değeri", true);
    if (kerfMm !== batch.kerfMm) throw createSafeValidationError("Yerleşim kerf değeri doğrulanmış batch ile eşleşmiyor.");
    const edgeTrimMm = normalizeEdgeTrimMm(layout.edgeTrimMm, batch.sheet);
    const leftBoundaryMm = edgeTrimMm?.left ?? 0;
    const topBoundaryMm = edgeTrimMm?.top ?? 0;
    const rightBoundaryMm = batch.sheet.widthMm - (edgeTrimMm?.right ?? 0);
    const bottomBoundaryMm = batch.sheet.lengthMm - (edgeTrimMm?.bottom ?? 0);
    if (
      typeof layout.totalPieceCount !== "number" ||
      !Number.isSafeInteger(layout.totalPieceCount) ||
      layout.totalPieceCount !== batch.totalPieceCount
    ) throw createSafeValidationError("Yerleşim toplam parça adedi doğrulanmış batch ile eşleşmiyor.");
    const rawSheets = denseDataArray(layout.sheets, "Yerleşim levhaları");
    if (
      (batch.totalPieceCount === 0 && (report.status !== "empty" || rawSheets.length !== 0)) ||
      (batch.totalPieceCount > 0 && (report.status !== "ready" || rawSheets.length === 0))
    ) throw createSafeValidationError("Yerleşim empty/ready durumu batch parça adediyle eşleşmiyor.");

    const partsById = new Map<string, Part>();
    for (const part of batch.parts) partsById.set(part.id, part);
    const seen = new Set<string>();
    let placementCount = 0;
    const sheets: SheetCutPlanSheet[] = rawSheets.map((rawSheet, offset) => {
      const sheet = copyPlainDataRecord(rawSheet, "Yerleşim levhası kaydı", LAYOUT_SHEET_KEYS);
      const index = offset + 1;
      if (sheet.index !== index) throw createSafeValidationError("Yerleşim levha indeksleri 1'den başlayan kesintisiz sırada olmalıdır.");
      const rawPlacements = denseDataArray(sheet.placements, "Yerleşim placement kayıtları");
      if (rawPlacements.length === 0) {
        throw createSafeValidationError("Yerleşim levhası boş olmayan placement listesi taşımalıdır.");
      }
      if (
        typeof sheet.pieceCount !== "number" ||
        !Number.isSafeInteger(sheet.pieceCount) ||
        sheet.pieceCount !== rawPlacements.length
      ) throw createSafeValidationError("Yerleşim levhası parça adedi placement sayısıyla eşleşmiyor.");

      const placements: SheetCutPlanPlacement[] = rawPlacements.map((rawPlacement, placementOffset) => {
        const item = copyPlainDataRecord(rawPlacement, "Yerleşim placement kaydının " + (placementOffset + 1) + ". öğesi", PLACEMENT_KEYS);
        const sourcePartId = identifier(item.sourcePartId, "Placement kaynak parça kimliği");
        const part = partsById.get(sourcePartId);
        if (!part) throw createSafeValidationError("Placement projede bulunmayan kaynak Part ID içeriyor: " + sourcePartId + ".");
        if (
          typeof item.pieceNumber !== "number" ||
          !Number.isSafeInteger(item.pieceNumber) ||
          item.pieceNumber <= 0 ||
          item.pieceNumber > part.quantity
        ) throw createSafeValidationError(sourcePartId + " placement parça numarası kaynak quantity sınırını aşıyor.");
        const pieceKey = JSON.stringify([sourcePartId, item.pieceNumber]);
        if (seen.has(pieceKey)) throw createSafeValidationError(sourcePartId + " kaynak parçasının aynı fiziksel parça numarası birden fazla yerleştirilmiş.");
        seen.add(pieceKey);

        if (item.rotationDeg !== 0 && item.rotationDeg !== 90) {
          throw createSafeValidationError(sourcePartId + " placement dönüşü yalnızca 0 veya 90 derece olabilir.");
        }
        const rotationDeg = item.rotationDeg as SheetNestingRotation;
        if (!part.allowedRotationsDeg.includes(rotationDeg)) {
          throw createSafeValidationError(sourcePartId + " placement dönüşü damar yönü kısıtıyla uyumlu değil.");
        }
        const xMm = mm(item.xMm, sourcePartId + " X koordinatı", true);
        const yMm = mm(item.yMm, sourcePartId + " Y koordinatı", true);
        const widthMm = mm(item.widthMm, sourcePartId + " yerleşim genişliği", false);
        const lengthMm = mm(item.lengthMm, sourcePartId + " yerleşim uzunluğu", false);
        const expectedWidth = rotationDeg === 0 ? part.widthMm : part.lengthMm;
        const expectedLength = rotationDeg === 0 ? part.lengthMm : part.widthMm;
        if (widthMm !== expectedWidth || lengthMm !== expectedLength) {
          throw createSafeValidationError(sourcePartId + " placement ölçüleri kaynak Part ve dönüş ile eşleşmiyor.");
        }
        if (
          xMm < leftBoundaryMm || yMm < topBoundaryMm ||
          addMm(xMm, widthMm, sourcePartId + " sağ sınırı") > rightBoundaryMm ||
          addMm(yMm, lengthMm, sourcePartId + " alt sınırı") > bottomBoundaryMm
        ) throw createSafeValidationError(sourcePartId + " placement kullanıcı levhası veya tanımlı trim sınırlarının dışına taşıyor.");

        placementCount += 1;
        return { sourcePartId, pieceNumber: item.pieceNumber, sheetIndex: index, xMm, yMm, widthMm, lengthMm, rotationDeg };
      });
      assertKerfSeparated(placements, kerfMm, index);
      return { index, pieceCount: placements.length, placements };
    });

    if (placementCount !== batch.totalPieceCount) {
      throw createSafeValidationError("Kesim planı placement toplamı kaynak batch quantity toplamıyla eşleşmiyor.");
    }
    for (const part of batch.parts) {
      for (let pieceNumber = 1; pieceNumber <= part.quantity; pieceNumber += 1) {
        if (!seen.has(JSON.stringify([part.id, pieceNumber]))) {
          throw createSafeValidationError(part.id + " kaynak parçasının " + pieceNumber + ". fiziksel adedi yerleşimde eksik.");
        }
      }
    }

    const result: SheetCutPlanResult = {
      schemaVersion: 1,
      strategy: "deterministic-shelf-v1",
      stockSheet: { ...batch.sheet },
      kerfMm: batch.kerfMm,
      ...(edgeTrimMm === undefined ? {} : { edgeTrimMm: { ...edgeTrimMm } }),
      sourceParts: batch.parts.map((part) => ({
        id: part.id, materialId: part.materialId, widthMm: part.widthMm,
        lengthMm: part.lengthMm, thicknessMm: part.thicknessMm,
        quantity: part.quantity, grainDirection: part.grainDirection, geometry: part.geometry
      })),
      sheets,
      totalPieceCount: placementCount
    };
    return {
      schemaVersion: 1,
      status: batch.totalPieceCount === 0 ? "empty" : "ready",
      result,
      diagnostics: []
    };
  } catch (error) {
    return fail(error);
  }
}

export type SheetCutPlanJsonReport =
  | { schemaVersion: 1; status: "ready" | "empty"; json: string; diagnostics: [] }
  | { schemaVersion: 1; status: "blocked"; json: null; diagnostics: string[] };

export interface SheetCutPlanAreaSummarySheet {
  sheetIndex: number;
  grossSheetAreaMm2: number;
  trimExcludedAreaMm2: number;
  usableSheetAreaMm2: number;
  placedPartAreaMm2: number;
  unoccupiedUsableAreaMm2: number;
  geometricOccupancyPercent: number;
}
export interface SheetCutPlanAreaSummary {
  schemaVersion: 1;
  sheetCount: number;
  grossSheetAreaMm2: number;
  trimExcludedAreaMm2: number;
  usableSheetAreaMm2: number;
  placedPartAreaMm2: number;
  unoccupiedUsableAreaMm2: number;
  geometricOccupancyPercent: number | null;
  sheets: SheetCutPlanAreaSummarySheet[];
}
export type SheetCutPlanAreaSummaryReport =
  | { schemaVersion: 1; status: "ready" | "empty"; result: SheetCutPlanAreaSummary; diagnostics: [] }
  | { schemaVersion: 1; status: "blocked"; result: null; diagnostics: string[] };


function validateSheetCutPlanResult(value: unknown): SheetCutPlanReport {
  const plan = copyPlainDataRecord(value, "Kesim planı JSON içeriği", PLAN_KEYS);
  if (plan.schemaVersion !== 1 || plan.strategy !== "deterministic-shelf-v1") {
    throw createSafeValidationError("Desteklenmeyen kesim planı şema sürümü veya yerleşim stratejisi.");
  }
  const rawSourceParts = denseDataArray(plan.sourceParts, "Kesim planı kaynak parçaları");

  const parts = rawSourceParts.map((rawPart, offset) => {
    const part = copyPlainDataRecord(rawPart, "Kesim planı kaynak parçasının " + (offset + 1) + ". kaydı", SOURCE_PART_KEYS);
    return {
      id: part.id,
      materialId: part.materialId,
      widthMm: part.widthMm,
      lengthMm: part.lengthMm,
      thicknessMm: part.thicknessMm,
      quantity: part.quantity,
      grainDirection: part.grainDirection,
      geometry: part.geometry
    };
  });

  const rawPlanSheets = denseDataArray(plan.sheets, "Kesim planı levhaları");
  const sheets = rawPlanSheets.map((rawSheet, offset) => {
    const sheet = copyPlainDataRecord(rawSheet, "Kesim planı levhasının " + (offset + 1) + ". kaydı", PLAN_SHEET_KEYS);
    const rawPlacements = denseDataArray(sheet.placements, "Kesim planı placement kayıtları");
    const placements = rawPlacements.map((rawPlacement, placementOffset) => {
      const item = copyPlainDataRecord(
        rawPlacement,
        "Kesim planı placement kaydının " + (placementOffset + 1) + ". öğesi",
        PLAN_PLACEMENT_KEYS
      );
      if (item.sheetIndex !== sheet.index) {
        throw createSafeValidationError("Kesim planı placement sheetIndex değeri levha indeksiyle eşleşmiyor.");
      }
      return {
        sourcePartId: item.sourcePartId,
        pieceNumber: item.pieceNumber,
        xMm: item.xMm,
        yMm: item.yMm,
        widthMm: item.widthMm,
        lengthMm: item.lengthMm,
        rotationDeg: item.rotationDeg
      };
    });
    return { index: sheet.index, pieceCount: sheet.pieceCount, placements };
  });

  const totalPieceCount = plan.totalPieceCount;
  const empty = totalPieceCount === 0;
  return createSheetCutPlan({
    schemaVersion: 1,
    batch: {
      schemaVersion: 1,
      sheet: plan.stockSheet,
      kerfMm: plan.kerfMm,
      parts,
      totalPieceCount
    },
    layout: {
      schemaVersion: 1,
      status: empty ? "empty" : "ready",
      diagnostics: [],
      result: {
        schemaVersion: 1,
        strategy: plan.strategy,
        sheet: plan.stockSheet,
        kerfMm: plan.kerfMm,
        ...(plan.edgeTrimMm === undefined ? {} : { edgeTrimMm: plan.edgeTrimMm }),
        sheets,
        totalPieceCount
      }
    }
  });
}

const MAX_SAFE_AREA_TICKS = BigInt(Number.MAX_SAFE_INTEGER);

function rectangleAreaTicks(widthMm: number, lengthMm: number, label: string): bigint {
  return BigInt(mmTicks(widthMm, label + " genişliği")) *
    BigInt(mmTicks(lengthMm, label + " uzunluğu"));
}
function areaTicksToMm2(value: bigint, label: string): number {
  if (value < 0n || value > MAX_SAFE_AREA_TICKS) {
    throw createSafeValidationError(label + " güvenli 0.01 mm² hassasiyet aralığını aşıyor.");
  }
  return Number(value) / 100;
}
function calculateGeometricOccupancyPercent(placedArea: bigint, usableArea: bigint): number | null {
  if (usableArea === 0n) return null;
  const roundedHundredths = (placedArea * 10_000n + usableArea / 2n) / usableArea;
  return Number(roundedHundredths) / 100;
}

/**
 * Summarizes verified rectangular area only. The remaining area includes kerf gaps
 * and unoccupied/offcut regions; it is not a material-yield or waste estimate.
 */
export function calculateSheetCutPlanAreaSummary(value: unknown): SheetCutPlanAreaSummaryReport {
  try {
    const report = copyPlainDataRecord(value, "Kesim planı alan özeti girdisi", REPORT_KEYS);
    if (report.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen kesim planı alan özeti şema sürümü.");
    }
    if (report.status === "blocked") {
      if (report.result !== null) {
        throw createSafeValidationError("Blocked kesim planı raporu null sonuç ve tanı listesi taşımalıdır.");
      }
      const rawDiagnostics = denseDataArray(report.diagnostics, "Kesim planı alan özeti tanıları");
      const diagnostics = rawDiagnostics.filter(
        (item): item is string => typeof item === "string" && item.trim() !== ""
      );
      if (diagnostics.length !== rawDiagnostics.length || diagnostics.length === 0) {
        throw createSafeValidationError("Blocked kesim planı raporu boş olmayan metin tanıları taşımalıdır.");
      }
      return { schemaVersion: 1, status: "blocked", result: null, diagnostics };
    }
    if (report.status !== "ready" && report.status !== "empty") {
      throw createSafeValidationError("Kesim planı alan özeti ready, empty veya blocked durumunda olmalıdır.");
    }
    if (denseDataArray(report.diagnostics, "Kesim planı alan özeti tanıları").length !== 0) {
      throw createSafeValidationError("Ready/empty kesim planı raporu tanı içermemelidir.");
    }

    const validated = validateSheetCutPlanResult(report.result);
    if (validated.status === "blocked" || validated.result === null) {
      throw createSafeValidationError(validated.diagnostics.join(" "));
    }
    if (validated.status !== report.status) {
      throw createSafeValidationError("Kesim planı ready/empty durumu alan özeti girdisiyle eşleşmiyor.");
    }

    const plan = validated.result;
    const trim = plan.edgeTrimMm ?? { left: 0, right: 0, top: 0, bottom: 0 };
    const stockWidthTicks = BigInt(mmTicks(plan.stockSheet.widthMm, "Levha genişliği"));
    const stockLengthTicks = BigInt(mmTicks(plan.stockSheet.lengthMm, "Levha uzunluğu"));
    const usableWidthTicks = stockWidthTicks -
      BigInt(mmTicks(trim.left, "Sol trim payı")) -
      BigInt(mmTicks(trim.right, "Sağ trim payı"));
    const usableLengthTicks = stockLengthTicks -
      BigInt(mmTicks(trim.top, "Üst trim payı")) -
      BigInt(mmTicks(trim.bottom, "Alt trim payı"));
    if (usableWidthTicks <= 0n || usableLengthTicks <= 0n) {
      throw createSafeValidationError("Trim payları pozitif kullanılabilir levha alanı bırakmalıdır.");
    }

    const grossPerSheet = stockWidthTicks * stockLengthTicks;
    const usablePerSheet = usableWidthTicks * usableLengthTicks;
    const trimPerSheet = grossPerSheet - usablePerSheet;
    let grossTotal = 0n;
    let trimTotal = 0n;
    let usableTotal = 0n;
    let placedTotal = 0n;

    const sheets = plan.sheets.map((sheet) => {
      const placedArea = sheet.placements.reduce(
        (sum, placement) => sum + rectangleAreaTicks(
          placement.widthMm, placement.lengthMm,
          "Levha " + sheet.index + " yerleşen parça alanı"
        ),
        0n
      );
      if (placedArea > usablePerSheet) {
        throw createSafeValidationError("Levha " + sheet.index + " yerleşen parça alanı kullanılabilir levha alanını aşıyor.");
      }
      const unoccupiedArea = usablePerSheet - placedArea;
      grossTotal += grossPerSheet;
      trimTotal += trimPerSheet;
      usableTotal += usablePerSheet;
      placedTotal += placedArea;
      const occupancy = calculateGeometricOccupancyPercent(placedArea, usablePerSheet);
      if (occupancy === null) {
        throw createSafeValidationError("Kullanılan levha için geometrik doluluk oranı hesaplanamadı.");
      }
      return {
        sheetIndex: sheet.index,
        grossSheetAreaMm2: areaTicksToMm2(grossPerSheet, "Brüt levha alanı"),
        trimExcludedAreaMm2: areaTicksToMm2(trimPerSheet, "Trim ile ayrılan alan"),
        usableSheetAreaMm2: areaTicksToMm2(usablePerSheet, "Net kullanılabilir levha alanı"),
        placedPartAreaMm2: areaTicksToMm2(placedArea, "Yerleşen net parça alanı"),
        unoccupiedUsableAreaMm2: areaTicksToMm2(unoccupiedArea, "Kullanılmayan kullanılabilir alan"),
        geometricOccupancyPercent: occupancy
      };
    });

    const summary: SheetCutPlanAreaSummary = {
      schemaVersion: 1,
      sheetCount: sheets.length,
      grossSheetAreaMm2: areaTicksToMm2(grossTotal, "Toplam brüt levha alanı"),
      trimExcludedAreaMm2: areaTicksToMm2(trimTotal, "Toplam trim alanı"),
      usableSheetAreaMm2: areaTicksToMm2(usableTotal, "Toplam net kullanılabilir levha alanı"),
      placedPartAreaMm2: areaTicksToMm2(placedTotal, "Toplam yerleşen net parça alanı"),
      unoccupiedUsableAreaMm2: areaTicksToMm2(usableTotal - placedTotal, "Toplam kullanılmayan kullanılabilir alan"),
      geometricOccupancyPercent: calculateGeometricOccupancyPercent(placedTotal, usableTotal),
      sheets
    };
    return { schemaVersion: 1, status: validated.status, result: summary, diagnostics: [] };
  } catch (error) {
    return {
      schemaVersion: 1,
      status: "blocked",
      result: null,
      diagnostics: [safeThrownMessage(error, areaSummaryFallback)]
    };
  }
}

/** Parses and fully revalidates the versioned machine-independent cut-plan JSON envelope. */
export function parseSheetCutPlanJson(value: unknown): SheetCutPlanReport {
  try {
    if (typeof value !== "string") {
      throw createSafeValidationError("Kesim planı JSON içeriği metin olmalıdır.");
    }
    const envelope = copyPlainDataRecord(JSON.parse(value) as unknown, "Kesim planı JSON zarfı", JSON_ENVELOPE_KEYS);
    if (envelope.format !== "MobilyaCADSheetCutPlan" || envelope.formatVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen kesim planı JSON formatı veya sürümü.");
    }
    return validateSheetCutPlanResult(envelope.plan);
  } catch (error) {
    return fail(error, parserFallback);
  }
}

/** Serializes only a ready/empty plan after a full geometry check and parser round-trip. */
export function serializeSheetCutPlanJson(value: unknown): SheetCutPlanJsonReport {
  try {
    const report = copyPlainDataRecord(value, "Kesim planı raporu", REPORT_KEYS);
    if (report.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen kesim planı rapor şema sürümü.");
    }
    if (report.status === "blocked") {
      if (report.result !== null) {
        throw createSafeValidationError("Blocked kesim planı raporu null sonuç ve tanı listesi taşımalıdır.");
      }
      const rawDiagnostics = denseDataArray(report.diagnostics, "Kesim planı raporu tanıları");
      const diagnostics = rawDiagnostics.filter(
        (item): item is string => typeof item === "string" && item.trim() !== ""
      );
      if (diagnostics.length !== rawDiagnostics.length || diagnostics.length === 0) {
        throw createSafeValidationError("Blocked kesim planı raporu boş olmayan metin tanıları taşımalıdır.");
      }
      return { schemaVersion: 1, status: "blocked", json: null, diagnostics };
    }
    if (report.status !== "ready" && report.status !== "empty") {
      throw createSafeValidationError("Kesim planı raporu ready, empty veya blocked durumunda olmalıdır.");
    }
    if (denseDataArray(report.diagnostics, "Kesim planı raporu tanıları").length !== 0) {
      throw createSafeValidationError("Ready/empty kesim planı raporu tanı içermemelidir.");
    }

    const validated = validateSheetCutPlanResult(report.result);
    if (validated.status !== report.status || validated.result === null) {
      throw createSafeValidationError("Kesim planı rapor durumu içerikle eşleşmiyor.");
    }
    const json = JSON.stringify({
      format: "MobilyaCADSheetCutPlan",
      formatVersion: 1,
      plan: validated.result
    });
    const roundTrip = parseSheetCutPlanJson(json);
    if (
      roundTrip.status === "blocked" ||
      roundTrip.result === null ||
      JSON.stringify(roundTrip.result) !== JSON.stringify(validated.result)
    ) {
      throw createSafeValidationError("Kesim planı JSON round-trip doğrulaması başarısız.");
    }
    return { schemaVersion: 1, status: validated.status, json, diagnostics: [] };
  } catch (error) {
    return {
      schemaVersion: 1,
      status: "blocked",
      json: null,
      diagnostics: [safeThrownMessage(error, serializationFallback)]
    };
  }
}

