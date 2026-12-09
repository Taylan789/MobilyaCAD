import type { SheetNestingBatchResult, SheetNestingRotation } from "./sheetNestingInput.ts";
import { validateSheetNestingInput } from "./sheetNestingInput.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

export const MAX_SHEET_NESTING_LAYOUT_PIECES = 50_000;
export interface SheetNestingEdgeTrimMm {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
export interface SheetNestingPlacement {
  sourcePartId: string; pieceNumber: number; xMm: number; yMm: number;
  widthMm: number; lengthMm: number; rotationDeg: SheetNestingRotation;
}
export interface SheetNestingLayoutSheet { index: number; placements: SheetNestingPlacement[]; pieceCount: number; }
export interface SheetNestingLayoutResult {
  schemaVersion: 1; strategy: "deterministic-shelf-v1";
  sheet: SheetNestingBatchResult["sheet"]; kerfMm: number;
  edgeTrimMm?: SheetNestingEdgeTrimMm;
  sheets: SheetNestingLayoutSheet[]; totalPieceCount: number;
}
export type SheetNestingLayoutReport =
  | { schemaVersion: 1; status: "ready" | "empty"; result: SheetNestingLayoutResult; diagnostics: [] }
  | { schemaVersion: 1; status: "blocked"; result: null; diagnostics: string[] };

type Rec = Record<string, unknown>;
type Part = SheetNestingBatchResult["parts"][number];
type Piece = { part: Part; pieceNumber: number };
type Row = { yMm: number; heightMm: number; usedWidthMm: number };
type MutableSheet = { index: number; rows: Row[]; placements: SheetNestingPlacement[]; pieceCount: number };
type Oriented = { rotationDeg: SheetNestingRotation; widthMm: number; lengthMm: number };
type ExistingCandidate = Oriented & {
  sheetIndex: number; rowIndex: number; xMm: number; endXmm: number;
  verticalSlackMm: number; horizontalSlackMm: number;
};
type NewRowCandidate = Oriented & { sheetIndex: number; yMm: number; horizontalSlackMm: number };

const INPUT_KEYS = new Set([
  "schemaVersion", "sheet", "kerfMm", "parts", "totalPieceCount", "edgeTrimMm"
]);
const SHEET_KEYS = new Set(["materialId", "widthMm", "lengthMm", "thicknessMm", "grainDirection"]);
const PART_KEYS = new Set([
  "id", "materialId", "widthMm", "lengthMm", "thicknessMm", "quantity",
  "grainDirection", "geometry", "allowedRotationsDeg"
]);
const TRIM_KEYS = new Set(["left", "right", "top", "bottom"]);
const MAX_SHEET_NESTING_BATCH_PARTS = 100_000;

function copyDataRecord(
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
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}
function roundMm(value: number, label: string): number {
  const scaled = value * 10;
  if (!Number.isFinite(value) || !Number.isFinite(scaled)) {
    throw createSafeValidationError(label + " sonlu 0.1 mm koordinat aralığını aşıyor.");
  }
  return Math.round(scaled + Number.EPSILON * 10) / 10;
}
function addMm(a: number, b: number, label: string): number { return roundMm(a + b, label); }
function asc(a: number, b: number): number { return a < b ? -1 : a > b ? 1 : 0; }
function desc(a: number, b: number): number { return a > b ? -1 : a < b ? 1 : 0; }
function textOrder(a: string, b: string): number { return a < b ? -1 : a > b ? 1 : 0; }
function orient(part: Part, rotationDeg: SheetNestingRotation): Oriented {
  return {
    rotationDeg,
    widthMm: rotationDeg === 0 ? part.widthMm : part.lengthMm,
    lengthMm: rotationDeg === 0 ? part.lengthMm : part.widthMm
  };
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
    if (length > MAX_SHEET_NESTING_BATCH_PARTS) {
      throw createSafeValidationError(label + " liste olmalı ve " + MAX_SHEET_NESTING_BATCH_PARTS + " satırı aşmamalıdır.");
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
function normalizeEdgeTrimMm(
  value: unknown,
  sheet: SheetNestingBatchResult["sheet"]
): SheetNestingEdgeTrimMm {
  const trim = copyDataRecord(value, "Levha kenar trim payı", TRIM_KEYS);
  const read = (candidate: unknown, label: string): number => {
    if (typeof candidate !== "number" || !Number.isFinite(candidate) || candidate < 0) {
      throw createSafeValidationError(label + " sıfır veya pozitif ve sonlu bir mm değeri olmalıdır.");
    }
    const scaled = candidate * 10;
    if (!Number.isFinite(scaled) || Math.abs(scaled) > Number.MAX_SAFE_INTEGER) {
      throw createSafeValidationError(label + " güvenli 0.1 mm hassasiyet aralığını aşıyor.");
    }
    if (!Number.isInteger(scaled)) {
      throw createSafeValidationError(label + " 0.1 mm hassasiyetinde normalize edilmiş olmalıdır.");
    }
    const normalized = Math.round(scaled + Number.EPSILON * 10) / 10;
    if (normalized !== candidate) {
      throw createSafeValidationError(label + " 0.1 mm hassasiyetinde normalize edilmiş olmalıdır.");
    }
    return normalized === 0 ? 0 : normalized;
  };
  const left = read(trim.left, "Sol trim payı");
  const right = read(trim.right, "Sağ trim payı");
  const top = read(trim.top, "Üst trim payı");
  const bottom = read(trim.bottom, "Alt trim payı");
  const horizontalTicks = left * 10 + right * 10;
  const verticalTicks = top * 10 + bottom * 10;
  if (!Number.isSafeInteger(horizontalTicks) || horizontalTicks >= sheet.widthMm * 10) {
    throw createSafeValidationError("Sol/sağ trim payları levhada pozitif kullanılabilir genişlik bırakmalıdır.");
  }
  if (!Number.isSafeInteger(verticalTicks) || verticalTicks >= sheet.lengthMm * 10) {
    throw createSafeValidationError("Üst/alt trim payları levhada pozitif kullanılabilir uzunluk bırakmalıdır.");
  }
  return { left, right, top, bottom };
}
function normalizeLayoutInput(value: unknown): {
  batch: SheetNestingBatchResult;
  edgeTrimMm?: SheetNestingEdgeTrimMm;
} {
  const input = copyDataRecord(value, "Levha nesting batch sonucu", INPUT_KEYS);
  if (input.schemaVersion !== 1) throw createSafeValidationError("Desteklenmeyen levha nesting batch şema sürümü.");
  const rawParts = denseDataArray(input.parts, "Levha nesting batch parçaları");
  const parts = rawParts.map((raw, index) => {
    const part = copyDataRecord(raw, "Levha nesting batch parçasının " + (index + 1) + ". kaydı", PART_KEYS);
    // Recompute derived rotations instead of trusting caller-provided data.
    return {
      id: part.id, materialId: part.materialId, widthMm: part.widthMm,
      lengthMm: part.lengthMm, thicknessMm: part.thicknessMm,
      quantity: part.quantity, grainDirection: part.grainDirection, geometry: part.geometry
    };
  });
  const validated = validateSheetNestingInput({
    schemaVersion: 1, sheet: copyDataRecord(input.sheet, "Levha", SHEET_KEYS), kerfMm: input.kerfMm, parts
  });
  if (validated.status === "blocked" || validated.result === null) {
    throw createSafeValidationError(validated.diagnostics.join(" "));
  }
  if (typeof input.totalPieceCount !== "number" ||
      !Number.isSafeInteger(input.totalPieceCount) ||
      input.totalPieceCount !== validated.result.totalPieceCount) {
    throw createSafeValidationError("Levha nesting batch toplam parça adedi içerikle eşleşmiyor.");
  }
  const edgeTrimMm = input.edgeTrimMm === undefined
    ? undefined
    : normalizeEdgeTrimMm(input.edgeTrimMm, validated.result.sheet);
  return {
    batch: validated.result,
    ...(edgeTrimMm === undefined ? {} : { edgeTrimMm })
  };
}
function comparePieces(a: Piece, b: Piece): number {
  const longest = desc(Math.max(a.part.widthMm, a.part.lengthMm), Math.max(b.part.widthMm, b.part.lengthMm));
  if (longest !== 0) return longest;
  const shortest = desc(Math.min(a.part.widthMm, a.part.lengthMm), Math.min(b.part.widthMm, b.part.lengthMm));
  if (shortest !== 0) return shortest;
  const id = textOrder(a.part.id, b.part.id);
  return id !== 0 ? id : asc(a.pieceNumber, b.pieceNumber);
}
function compareExisting(a: ExistingCandidate, b: ExistingCandidate): number {
  return asc(a.verticalSlackMm, b.verticalSlackMm) ||
    asc(a.horizontalSlackMm, b.horizontalSlackMm) ||
    asc(a.sheetIndex, b.sheetIndex) || asc(a.rowIndex, b.rowIndex) || asc(a.rotationDeg, b.rotationDeg);
}
function compareNewRow(a: NewRowCandidate, b: NewRowCandidate): number {
  return asc(a.lengthMm, b.lengthMm) || asc(a.horizontalSlackMm, b.horizontalSlackMm) ||
    asc(a.sheetIndex, b.sheetIndex) || asc(a.rotationDeg, b.rotationDeg);
}
function placement(piece: Piece, dims: Oriented, xMm: number, yMm: number): SheetNestingPlacement {
  return {
    sourcePartId: piece.part.id, pieceNumber: piece.pieceNumber, xMm, yMm,
    widthMm: dims.widthMm, lengthMm: dims.lengthMm, rotationDeg: dims.rotationDeg
  };
}

/** Deterministic machine-independent shelf heuristic; not optimal nesting or CNC output. */
export function calculateSheetNestingLayout(value: unknown): SheetNestingLayoutReport {
  try {
    const { batch, edgeTrimMm } = normalizeLayoutInput(value);
    const trim = edgeTrimMm ?? { left: 0, right: 0, top: 0, bottom: 0 };
    const usableRightMm = roundMm(batch.sheet.widthMm - trim.right, "Net levha sağ sınırı");
    const usableBottomMm = roundMm(batch.sheet.lengthMm - trim.bottom, "Net levha alt sınırı");
    const usableWidthMm = roundMm(usableRightMm - trim.left, "Net levha genişliği");
    const usableLengthMm = roundMm(usableBottomMm - trim.top, "Net levha uzunluğu");
    if (usableWidthMm <= 0 || usableLengthMm <= 0) {
      throw createSafeValidationError("Trim payları levhada pozitif kullanılabilir alan bırakmalıdır.");
    }
    if (batch.totalPieceCount > MAX_SHEET_NESTING_LAYOUT_PIECES) {
      throw createSafeValidationError("Yerleşim tek seferde en fazla " + MAX_SHEET_NESTING_LAYOUT_PIECES + " fiziksel parçayı destekler.");
    }
    const pieces: Piece[] = [];
    for (const part of batch.parts) {
      for (let pieceNumber = 1; pieceNumber <= part.quantity; pieceNumber += 1) pieces.push({ part, pieceNumber });
    }
    pieces.sort(comparePieces);
    const sheets: MutableSheet[] = [];

    for (const piece of pieces) {
      const existing: ExistingCandidate[] = [];
      for (const sheet of sheets) {
        for (const [rowIndex, row] of sheet.rows.entries()) {
          const xMm = row.usedWidthMm === 0 ? trim.left : addMm(row.usedWidthMm, batch.kerfMm, "Parça X koordinatı");
          for (const rotationDeg of piece.part.allowedRotationsDeg) {
            const dims = orient(piece.part, rotationDeg);
            const endXmm = addMm(xMm, dims.widthMm, "Parça sağ sınırı");
            if (dims.lengthMm <= row.heightMm && endXmm <= usableRightMm) {
              existing.push({
                ...dims, sheetIndex: sheet.index, rowIndex, xMm, endXmm,
                verticalSlackMm: row.heightMm - dims.lengthMm,
                horizontalSlackMm: usableRightMm - endXmm
              });
            }
          }
        }
      }
      if (existing.length > 0) {
        existing.sort(compareExisting);
        const candidate = existing[0];
        if (!candidate) throw createSafeValidationError("Yerleşim sıra adayı kayboldu.");
        const target = sheets[candidate.sheetIndex - 1];
        if (!target) throw createSafeValidationError("Yerleşim levhası bulunamadı.");
        const row = target.rows[candidate.rowIndex];
        if (!row) throw createSafeValidationError("Yerleşim sırası bulunamadı.");
        row.usedWidthMm = candidate.endXmm;
        target.placements.push(placement(piece, candidate, candidate.xMm, row.yMm));
        target.pieceCount += 1;
        continue;
      }

      const newRows: NewRowCandidate[] = [];
      for (const sheet of sheets) {
        const last = sheet.rows[sheet.rows.length - 1];
        const yMm = last === undefined ? trim.top :
          addMm(addMm(last.yMm, last.heightMm, "Yeni sıra Y koordinatı"), batch.kerfMm, "Yeni sıra kerf aralığı");
        for (const rotationDeg of piece.part.allowedRotationsDeg) {
          const dims = orient(piece.part, rotationDeg);
          const endYmm = addMm(yMm, dims.lengthMm, "Parça alt sınırı");
          if (dims.widthMm <= usableWidthMm && endYmm <= usableBottomMm) {
            newRows.push({
              ...dims, sheetIndex: sheet.index, yMm,
              horizontalSlackMm: usableWidthMm - dims.widthMm
            });
          }
        }
      }
      if (newRows.length > 0) {
        newRows.sort(compareNewRow);
        const candidate = newRows[0];
        if (!candidate) throw createSafeValidationError("Yeni yerleşim sırası adayı kayboldu.");
        const target = sheets[candidate.sheetIndex - 1];
        if (!target) throw createSafeValidationError("Yeni yerleşim levhası bulunamadı.");
        target.rows.push({
          yMm: candidate.yMm,
          heightMm: candidate.lengthMm,
          usedWidthMm: addMm(trim.left, candidate.widthMm, "Yeni sıra sağ sınırı")
        });
        target.placements.push(placement(piece, candidate, trim.left, candidate.yMm));
        target.pieceCount += 1;
        continue;
      }

      const orientations = piece.part.allowedRotationsDeg
        .map((rotationDeg) => orient(piece.part, rotationDeg))
        .filter((dims) => dims.widthMm <= usableWidthMm && dims.lengthMm <= usableLengthMm)
        .sort((a, b) =>
          asc(a.lengthMm, b.lengthMm) ||
          asc(usableWidthMm - a.widthMm, usableWidthMm - b.widthMm) ||
          asc(a.rotationDeg, b.rotationDeg)
        );
      const first = orientations[0];
      if (!first) throw createSafeValidationError(piece.part.id + " parçası damar yönüne izin verilen dönüşlerde levha sınırlarına sığmıyor.");
      sheets.push({
        index: sheets.length + 1,
        rows: [{
          yMm: trim.top, heightMm: first.lengthMm,
          usedWidthMm: addMm(trim.left, first.widthMm, "İlk parça sağ sınırı")
        }],
        placements: [placement(piece, first, trim.left, trim.top)],
        pieceCount: 1
      });
    }

    const placed = sheets.reduce((sum, sheet) => sum + sheet.pieceCount, 0);
    if (placed !== batch.totalPieceCount) throw createSafeValidationError("Yerleşim tüm fiziksel parçaları kayıpsız yerleştiremedi.");
    const result: SheetNestingLayoutResult = {
      schemaVersion: 1, strategy: "deterministic-shelf-v1", sheet: { ...batch.sheet },
      kerfMm: batch.kerfMm,
      ...(edgeTrimMm === undefined ? {} : { edgeTrimMm: { ...edgeTrimMm } }),
      sheets: sheets.map((sheet) => ({
        index: sheet.index, placements: sheet.placements, pieceCount: sheet.pieceCount
      })),
      totalPieceCount: placed
    };
    return { schemaVersion: 1, status: placed === 0 ? "empty" : "ready", result, diagnostics: [] };
  } catch (error) {
    return { schemaVersion: 1, status: "blocked", result: null, diagnostics: [safeThrownMessage(error, "Levha nesting yerleşimi güvenli biçimde hesaplanamadı.")] };
  }
}
