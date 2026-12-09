import type { CabinetProjectProductionResult } from "./projectProduction.ts";
import { calculatePanelCutoutGeometry } from "./panelCutoutGeometry.ts";
import { normalizeMaterialCatalogLabel } from "./materialIdentity.ts";
import { copyDenseDataRecordList } from "./descriptorSafeInput.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

const EDGE_KEYS = ["top", "bottom", "left", "right"] as const;
type EdgeKey = (typeof EDGE_KEYS)[number];
export type ProjectEdgeBandingEdge = EdgeKey;
const materialIdPattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const hardwareBomItemKeys = new Set([
  "id",
  "furnitureId",
  "hardwareId",
  "name",
  "quantity",
  "unit",
  "sourceReference",
  "sourcePartIds"
]);

export interface ProjectEdgeBandingSummaryMm {
  /** Banded top/bottom edges, which run along part width. */
  widthEdgesLengthMm: number;
  /** Banded left/right edges, which run along part length. */
  lengthEdgesLengthMm: number;
  totalLengthMm: number;
  /** Individual banded edges, including each part's quantity. */
  edgeCount: number;
}

export interface ProjectMaterialConsumptionSummary {
  /** Trimmed material label; catalogue identity and thickness remain separate. */
  material: string;
  /** Stable catalogue identity; omitted for legacy/free-text material rows. */
  materialId?: string;
  /** Part thickness in millimetres. */
  thicknessMm: number;
  /** Sorted, unique IDs of Parts contributing to this material group. */
  partIds: string[];
  /** Sorted furniture IDs contributing to this material group. Optional for legacy JSON v1. */
  furnitureIds?: string[];
  /** Number of distinct production Part rows in this group. */
  partLineCount: number;
  /** Sum of each Part row's quantity. */
  totalQuantity: number;
  /** Net panel face area in square metres; excludes waste and board yield. */
  panelAreaM2: number;
  /** Net panel volume in cubic metres; excludes machining allowance. */
  volumeM3: number;
  /** Explicit edge-banding demand; no roll or waste allowance is inferred. */
  edgeBanding: ProjectEdgeBandingSummaryMm;
}

export interface ProjectEdgeBandingConsumptionSummary {
  edgeBandingId: string | null;
  unit: "mm" | "m";
  /** Present when consumption comes from an explicit directional override. */
  edge?: EdgeKey;
  partLineCount: number;
  totalQuantity: number;
  totalLengthMm: number;
  edgeCount: number;
  partIds: string[];
  furnitureIds: string[];
}

interface EdgeBandingAccumulator {
  edgeBandingId: string | null;
  unit: "mm" | "m";
  edge?: EdgeKey;
  partLineCount: number;
  totalLengthMm: number;
  edgeCount: number;
  partIds: Set<string>;
  furnitureIds: Set<string>;
}

interface MaterialAccumulator {
  material: string;
  materialId?: string;
  thicknessMm: number;
  partLineCount: number;
  totalQuantity: number;
  panelAreaMm2: number;
  volumeMm3: number;
  widthEdgesLengthMm: number;
  lengthEdgesLengthMm: number;
  edgeCount: number;
  partIds: Set<string>;
  furnitureIds: Set<string>;
}

interface ValidatedPart {
  id: string;
  furnitureId: string;
  width: number;
  length: number;
  thickness: number;
  quantity: number;
  material: string;
  materialId?: string;
  edgeBandingMaterialId?: string;
  edgeBandingUnit?: "mm" | "m";
  edgeBandingByEdge?: Partial<Record<EdgeKey, { edgeBandingId: string; unit: "mm" | "m" }>>;
  edgeBanding: Record<EdgeKey, boolean>;
  edgeLengthsMm: Record<EdgeKey, number>;
  edgeCountsByEdge: Record<EdgeKey, number>;
  panelAreaMm2: number;
  volumeMm3: number;
  widthEdgesLengthMm: number;
  lengthEdgesLengthMm: number;
  edgeCount: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
  }
  return value;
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

/**
 * Copies a plain record through own enumerable data descriptors only, before
 * any field is read (DOM-336..383 pattern). Accessors, class instances,
 * symbol keys, sparse/extended shapes and opaque Proxy reflection failures
 * are rejected with registered safe messages; getters never execute.
 */
function copyPlainDataRecord(
  value: unknown,
  label: string,
  allowedKeys?: ReadonlySet<string>
): Record<string, unknown> {
  try {
    const record = requireRecord(value, label);
    const prototype = Object.getPrototypeOf(record);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
    }
    const copy = Object.create(null) as Record<string, unknown>;
    for (const key of Reflect.ownKeys(record)) {
      if (typeof key !== "string") {
        throw createSafeValidationError(label + " satırları sembol anahtarı içeremez.");
      }
      if (allowedKeys !== undefined && !allowedKeys.has(key)) {
        throw createSafeValidationError(label + " satırı desteklenmeyen alan içeriyor: " + key + ".");
      }
      const descriptor = Object.getOwnPropertyDescriptor(record, key);
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError(label + " satırları own enumerable data property içermelidir.");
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

/** Reads only an own enumerable data property from a plain JSON-like record. */
function readOwnDataProperty(value: unknown, key: string, label: string): unknown {
  try {
    const record = requireRecord(value, label);
    const prototype = Object.getPrototypeOf(record);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
    }
    const descriptor = Object.getOwnPropertyDescriptor(record, key);
    if (!descriptor) return undefined;
    if (!descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(label + " own enumerable data property içermelidir.");
    }
    return descriptor.value;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

/** Copies a bounded, standard, dense array without invoking indexed getters or iterators. */
function copyDenseArrayValues(value: unknown, label: string, maximum: number): unknown[] {
  try {
    if (!Array.isArray(value)) throw createSafeValidationError(label + " bir liste olmalıdır.");
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw createSafeValidationError(label + " standart dizi olmalıdır.");
    }
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor && "value" in lengthDescriptor
      ? lengthDescriptor.value
      : undefined;
    if (
      typeof length !== "number" ||
      !Number.isSafeInteger(length) ||
      length < 0 ||
      length > maximum
    ) {
      throw createSafeValidationError(label + " 0-" + maximum + " arası yoğun bir liste olmalıdır.");
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1) {
      throw createSafeValidationError(label + " dizileri yoğun ve ek özelliksiz olmalıdır.");
    }
    for (const key of keys) {
      if (
        key !== "length" &&
        (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length)
      ) {
        throw createSafeValidationError(label + " dizileri yalnızca sıralı indeks içermelidir.");
      }
    }
    const copied: unknown[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError(label + " dizileri own enumerable data property içermelidir.");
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

/** Copies the optional hardware BOM before either the grouped summary or trace reads it. */
function copyHardwareBomItems(project: Record<string, unknown>): Record<string, unknown>[] {
  const value = readOwnDataProperty(project, "hardwareItems", "Proje donanım kalemleri");
  if (value === undefined) return [];
  try {
    if (!Array.isArray(value)) {
      throw createSafeValidationError("Proje donanım kalemleri bir liste olmalıdır.");
    }
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Proje donanım kalemleri güvenli biçimde incelenemedi.");
  }

  const rows = copyDenseDataRecordList(
    value,
    "Proje donanım kalemleri",
    hardwareBomItemKeys,
    100000
  );
  return rows.map((row, index) => {
    if (row.sourcePartIds === undefined) return row;
    const label = "Donanım BOM satırının " + (index + 1) + ". kaynak Part ID listesi";
    const values = copyDenseArrayValues(row.sourcePartIds, label, 10000);
    if (values.length === 0) {
      throw createSafeValidationError(label + " 1-10.000 arası öğe içermelidir.");
    }
    const sourcePartIds = values.map((partId, partIndex) =>
      requireIdentifier(partId, label + " " + (partIndex + 1) + ". öğe")
    );
    return { ...row, sourcePartIds };
  });
}

function requirePositiveMm(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw createSafeValidationError(label + " sıfırdan büyük ve sonlu bir mm değeri olmalıdır.");
  }
  return value;
}

function validateEdgeBanding(value: unknown, label: string): Record<EdgeKey, boolean> {
  const source = copyPlainDataRecord(value, label);
  for (const key of Object.keys(source)) {
    if (!(EDGE_KEYS as readonly string[]).includes(key)) {
      throw createSafeValidationError(label + " için desteklenmeyen kenar: " + key + ".");
    }
  }

  const result = {} as Record<EdgeKey, boolean>;
  for (const edge of EDGE_KEYS) {
    if (typeof source[edge] !== "boolean") {
      throw createSafeValidationError(label + " " + edge + " kenarı boolean olmalıdır.");
    }
    result[edge] = source[edge] as boolean;
  }
  return result;
}

function validateDirectionalEdgeBanding(
  value: unknown,
  edgeCountsByEdge: Record<EdgeKey, number>,
  label: string
): Partial<Record<EdgeKey, { edgeBandingId: string; unit: "mm" | "m" }>> | undefined {
  if (value === undefined) return undefined;
  const source = copyPlainDataRecord(value, label);
  const keys = Object.keys(source);
  if (keys.length === 0) throw createSafeValidationError(label + " en az bir yönsel atama içermelidir.");
  for (const key of keys) {
    if (!(EDGE_KEYS as readonly string[]).includes(key)) {
      throw createSafeValidationError(label + " için desteklenmeyen kenar: " + key + ".");
    }
  }

  const result: Partial<Record<EdgeKey, { edgeBandingId: string; unit: "mm" | "m" }>> = {};
  for (const edge of EDGE_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(source, edge)) continue;
    const entry = copyPlainDataRecord(source[edge], label + " " + edge + " ataması");
    const unknownKey = Object.keys(entry).find((key) => key !== "edgeBandingId" && key !== "unit");
    if (unknownKey !== undefined) {
      throw createSafeValidationError(label + " " + edge + " atamasında desteklenmeyen alan: " + unknownKey + ".");
    }
    const edgeBandingId = entry.edgeBandingId;
    if (typeof edgeBandingId !== "string" || edgeBandingId.trim() !== edgeBandingId ||
        !materialIdPattern.test(edgeBandingId)) {
      throw createSafeValidationError(label + " " + edge + " kenar bandı katalog kimliği geçersiz.");
    }
    if (entry.unit !== "mm" && entry.unit !== "m") {
      throw createSafeValidationError(label + " " + edge + " kenar bandı birimi yalnızca mm veya m olabilir.");
    }
    if (edgeCountsByEdge[edge] === 0) {
      throw createSafeValidationError(label + " " + edge + " yönünde bantlanmış kenar bulunmuyor.");
    }
    result[edge] = { edgeBandingId, unit: entry.unit };
  }
  return result;
}

function validatePart(value: unknown, index: number): ValidatedPart {
  const part = copyPlainDataRecord(value, "Proje üretim listesinin " + (index + 1) + ". parçası");
  const id = requireIdentifier(part.id, "Üretim parçası kimliği");
  const furnitureId = requireIdentifier(part.furnitureId, id + " mobilya kimliği");
  const name = requireIdentifier(part.name, id + " parça adı");
  const width = requirePositiveMm(part.width, name + " genişliği");
  const length = requirePositiveMm(part.length, name + " uzunluğu");
  const thickness = requirePositiveMm(part.thickness, name + " kalınlığı");

  if (!Number.isSafeInteger(part.quantity) || (part.quantity as number) < 1) {
    throw createSafeValidationError(name + " adet değeri pozitif güvenli tam sayı olmalıdır.");
  }
  const quantity = part.quantity as number;
  if (typeof part.material !== "string" || part.material.trim() === "") {
    throw createSafeValidationError(name + " için malzeme adı belirtilmelidir.");
  }
  const material = (part.material as string).trim();

  const materialId = part.materialId;
  if (
    materialId !== undefined &&
    (typeof materialId !== "string" ||
      materialId.trim() !== materialId ||
      !materialIdPattern.test(materialId))
  ) {
    throw createSafeValidationError(name + " malzeme kimliği geçersiz.");
  }

  const edgeBanding = validateEdgeBanding(part.edgeBanding, name + " kenar bantlama");
  const outerWidthEdgeCount = Number(edgeBanding.top) + Number(edgeBanding.bottom);
  const outerLengthEdgeCount = Number(edgeBanding.left) + Number(edgeBanding.right);
  let panelAreaMm2 = width * length;
  let volumeMm3 = panelAreaMm2 * thickness;
  let widthEdgesLengthMm = width * outerWidthEdgeCount;
  let lengthEdgesLengthMm = length * outerLengthEdgeCount;
  let edgeCount = outerWidthEdgeCount + outerLengthEdgeCount;
  const edgeLengthsMm: Record<EdgeKey, number> = {
    top: edgeBanding.top ? width : 0,
    bottom: edgeBanding.bottom ? width : 0,
    left: edgeBanding.left ? length : 0,
    right: edgeBanding.right ? length : 0
  };
  const edgeCountsByEdge: Record<EdgeKey, number> = {
    top: Number(edgeBanding.top),
    bottom: Number(edgeBanding.bottom),
    left: Number(edgeBanding.left),
    right: Number(edgeBanding.right)
  };

  if (part.panelGeometry !== undefined) {
    const rawGeometry = copyPlainDataRecord(part.panelGeometry, name + " panel kesit geometrisi");
    if (rawGeometry.schemaVersion !== 1) throw createSafeValidationError(name + " panel kesit geometrisi şema sürümü desteklenmiyor.");
    const geometryOuterEdges = validateEdgeBanding(rawGeometry.outerEdgeBanding, name + " panel kesit dış kenar bantlama");
    for (const edge of EDGE_KEYS) {
      if (geometryOuterEdges[edge] !== edgeBanding[edge]) {
        throw createSafeValidationError(name + " panel kesit dış kenar bantlaması üretim parçasıyla eşleşmelidir.");
      }
    }
    const cutoutRows = copyDenseArrayValues(
      rawGeometry.cutouts,
      name + " panel kesit açıklıkları",
      100000
    );
    const cutouts = cutoutRows.map((cutout, cutoutIndex) => {
      const opening = copyPlainDataRecord(
        cutout,
        name + " panel kesit açıklığının " + (cutoutIndex + 1) + ". öğesi"
      );
      return {
        ...opening,
        edgeBanding: validateEdgeBanding(
          opening.edgeBanding,
          name + " panel kesit açıklığının " + (cutoutIndex + 1) + ". öğesi kenar bantlama"
        )
      };
    });
    const geometry = calculatePanelCutoutGeometry({
      schemaVersion: rawGeometry.schemaVersion,
      widthMm: rawGeometry.widthMm,
      lengthMm: rawGeometry.lengthMm,
      thicknessMm: rawGeometry.thicknessMm,
      outerEdgeBanding: geometryOuterEdges,
      cutouts
    });
    if (
      geometry.widthMm !== normalizePanelMm(width, name + " genişliği") ||
      geometry.lengthMm !== normalizePanelMm(length, name + " uzunluğu") ||
      geometry.thicknessMm !== normalizePanelMm(thickness, name + " kalınlığı")
    ) throw createSafeValidationError(name + " panel kesit geometrisi ölçüleri üretim parçasıyla eşleşmelidir.");
    panelAreaMm2 = geometry.netFaceAreaMm2;
    volumeMm3 = geometry.netVolumeMm3;
    for (const opening of geometry.cutouts) {
      const openingWidthEdgeCount = Number(opening.edgeBanding.top) + Number(opening.edgeBanding.bottom);
      const openingLengthEdgeCount = Number(opening.edgeBanding.left) + Number(opening.edgeBanding.right);
      widthEdgesLengthMm += opening.widthMm * openingWidthEdgeCount;
      lengthEdgesLengthMm += opening.lengthMm * openingLengthEdgeCount;
      edgeCount += openingWidthEdgeCount + openingLengthEdgeCount;
      for (const edge of EDGE_KEYS) {
        if (!opening.edgeBanding[edge]) continue;
        edgeLengthsMm[edge] += edge === "top" || edge === "bottom"
          ? opening.widthMm
          : opening.lengthMm;
        edgeCountsByEdge[edge] += 1;
      }
    }
  }

  const edgeBandingMaterialId = part.edgeBandingMaterialId;
  const edgeBandingUnit = part.edgeBandingUnit;
  if ((edgeBandingMaterialId === undefined) !== (edgeBandingUnit === undefined)) {
    throw createSafeValidationError(name + " kenar bandı katalog kimliği ve birimi birlikte verilmelidir.");
  }
  if (
    edgeBandingMaterialId !== undefined &&
    (typeof edgeBandingMaterialId !== "string" ||
      edgeBandingMaterialId.trim() !== edgeBandingMaterialId ||
      !materialIdPattern.test(edgeBandingMaterialId))
  ) {
    throw createSafeValidationError(name + " kenar bandı katalog kimliği geçersiz.");
  }
  if (edgeBandingUnit !== undefined && edgeBandingUnit !== "mm" && edgeBandingUnit !== "m") {
    throw createSafeValidationError(name + " kenar bandı birimi yalnızca mm veya m olabilir.");
  }
  if (edgeBandingMaterialId !== undefined && edgeCount === 0) {
    throw createSafeValidationError(name + " bantlanmış kenarı olmadığı halde kenar bandı katalog kimliği taşıyor.");
  }
  const edgeBandingByEdge = validateDirectionalEdgeBanding(
    part.edgeBandingByEdge,
    edgeCountsByEdge,
    name + " yönsel kenar bandı ataması"
  );

  return {
    id,
    furnitureId,
    width,
    length,
    thickness,
    quantity,
    material,
    ...(materialId === undefined ? {} : { materialId: materialId as string }),
    ...(edgeBandingMaterialId === undefined ? {} : { edgeBandingMaterialId }),
    ...(edgeBandingUnit === undefined ? {} : { edgeBandingUnit }),
    ...(edgeBandingByEdge === undefined ? {} : { edgeBandingByEdge }),
    edgeBanding,
    edgeLengthsMm,
    edgeCountsByEdge,
    panelAreaMm2,
    volumeMm3,
    widthEdgesLengthMm,
    lengthEdgesLengthMm,
    edgeCount
  };
}

function normalizePanelMm(value: number, label: string): number {
  const scaled = value * 10;
  if (!Number.isFinite(scaled)) throw createSafeValidationError(label + " 0.1 mm normalizasyon aralığını aşıyor.");
  return Math.round(scaled + Number.EPSILON * 10) / 10;
}

function roundTo(value: number, decimalPlaces: number): number {
  const factor = 10 ** decimalPlaces;
  const scaled = value * factor;
  if (!Number.isFinite(scaled)) {
    throw createSafeValidationError("Proje malzeme tüketimi yuvarlama aralığını aşıyor.");
  }
  return Math.round(scaled + Number.EPSILON * factor) / factor;
}

/**
 * Calculates quantity-weighted net material use from the exact Part rows
 * returned by calculateCabinetProjectProduction.
 *
 * Groups are keyed by catalogue ID (when present), material label and panel
 * thickness. Legacy rows without an ID are grouped by label and thickness.
 * All dimensions are millimetres. No waste, sheet yield, kerf, band thickness,
 * roll allowance, hardware, machining or CNC operation is inferred.
 */
/**
 * A source Part snapshot explicitly linked to one hardware BOM row.
 * Part quantity describes the production Part row; it is not an allocation of hardware quantity.
 */
export interface ProjectHardwareBomTracePart {
  partId: string;
  name: string;
  quantity: number;
  material: string;
  materialId?: string;
  widthMm: number;
  lengthMm: number;
  thicknessMm: number;
}

/**
 * Preserves each original BOM row and its own quantity/unit/source mapping.
 * Output follows the original BOM row order; grouped costing is unchanged.
 */
export interface ProjectHardwareBomTraceRow {
  bomRowId: string;
  furnitureId: string;
  hardwareId: string;
  name: string;
  bomQuantity: number;
  unit: string;
  sourceReference?: string;
  /** Omitted if the source row has no explicit Part links. */
  sourceParts?: ProjectHardwareBomTracePart[];
}

/**
 * Returns a validated, line-level trace of the project's explicit hardware BOM.
 * Part links are never inferred and hardware quantities are never apportioned
 * across linked Parts. The existing grouped hardware summary remains the pricing source.
 */
export function calculateProjectHardwareBomTrace(
  value: CabinetProjectProductionResult
): ProjectHardwareBomTraceRow[] {
  const hardwareSummary = calculateProjectHardwareConsumptionSummary(value);
  if (hardwareSummary.length === 0) return [];

  const project = copyPlainDataRecord(value, "Proje üretim sonucu");
  const hardwareItems = copyHardwareBomItems(project);
  if (hardwareItems.some((item) => item.sourcePartIds !== undefined)) {
    // Validate linked Part quantities and dimensions before exposing their snapshots.
    calculateProjectMaterialConsumptionSummary(value);
  }
  const partRows = copyDenseArrayValues(project.parts, "Proje üretim parçaları", 100000);
  const partsById = new Map<string, Record<string, unknown>>();
  for (const [index, rawPart] of partRows.entries()) {
    const part = copyPlainDataRecord(rawPart, "Projenin " + (index + 1) + ". üretim parçası");
    partsById.set(part.id as string, part);
  }
  return hardwareItems.map((item) => {
    const sourcePartIds = item.sourcePartIds as string[] | undefined;
    const sourceParts = sourcePartIds?.map((partId) => {
      const part = partsById.get(partId);
      if (part === undefined) {
        throw createSafeValidationError(item.id + " donanım kaynak Part ID'si proje parça listesinde bulunamadı: " + partId + ".");
      }
      return {
        partId: part.id as string,
        name: part.name as string,
        quantity: part.quantity as number,
        material: part.material as string,
        ...(part.materialId === undefined ? {} : { materialId: part.materialId as string }),
        widthMm: part.width as number,
        lengthMm: part.length as number,
        thicknessMm: part.thickness as number
      };
    });
    return {
      bomRowId: item.id as string,
      furnitureId: item.furnitureId as string,
      hardwareId: item.hardwareId as string,
      name: item.name as string,
      bomQuantity: item.quantity as number,
      unit: item.unit as string,
      ...(item.sourceReference === undefined ? {} : { sourceReference: item.sourceReference as string }),
      ...(sourceParts === undefined ? {} : { sourceParts })
    };
  });
}

export function calculateProjectMaterialConsumptionSummary(
  value: CabinetProjectProductionResult
): ProjectMaterialConsumptionSummary[] {
  const project = copyPlainDataRecord(value, "Proje üretim sonucu");
  if (project.schemaVersion !== 1) {
    throw createSafeValidationError("Desteklenmeyen proje üretim sonucu şema sürümü.");
  }
  const furnitureRows = copyDenseArrayValues(project.furniture, "Proje mobilya sonuçları", 100000);
  const partRows = copyDenseArrayValues(project.parts, "Proje üretim parçaları", 100000);

  const furnitureIds = new Set<string>();
  for (const [index, entry] of furnitureRows.entries()) {
    const furniture = copyPlainDataRecord(entry, "Projenin " + (index + 1) + ". mobilya sonucu");
    const furnitureId = requireIdentifier(furniture.furnitureId, "Proje mobilya kimliği");
    if (furnitureIds.has(furnitureId)) {
      throw createSafeValidationError("Proje üretim sonucunda yinelenen mobilya kimliği: " + furnitureId + ".");
    }
    furnitureIds.add(furnitureId);
  }

  const groups = new Map<string, MaterialAccumulator>();
  const materialLabelsById = new Map<string, { normalizedLabel: string; label: string; partId: string }>();
  const seenPartIds = new Set<string>();

  for (const [index, rawPart] of partRows.entries()) {
    const part = validatePart(rawPart, index);
    if (!furnitureIds.has(part.furnitureId)) {
      throw createSafeValidationError(part.id + " parçasının mobilya kimliği proje sonuçlarında bulunamadı.");
    }
    if (seenPartIds.has(part.id)) {
      throw createSafeValidationError("Proje üretim sonucunda yinelenen parça kimliği: " + part.id + ".");
    }
    seenPartIds.add(part.id);

    if (part.materialId !== undefined) {
      const normalizedLabel = normalizeMaterialCatalogLabel(part.material);
      const previous = materialLabelsById.get(part.materialId);
      if (previous !== undefined && previous.normalizedLabel !== normalizedLabel) {
        throw createSafeValidationError(
          part.materialId + " katalog kimliği farklı malzeme adlarıyla kullanılıyor: \"" +
          previous.label + "\" (" + previous.partId + ") ve \"" + part.material + "\" (" + part.id + ")."
        );
      }
      if (previous === undefined) {
        materialLabelsById.set(part.materialId, {
          normalizedLabel,
          label: part.material,
          partId: part.id
        });
      }
    }

    const groupLabel = part.materialId === undefined
      ? part.material
      : normalizeMaterialCatalogLabel(part.material);
    const key = JSON.stringify([part.materialId ?? null, groupLabel, part.thickness]);
    let group = groups.get(key);
    if (!group) {
      group = {
        material: part.material,
        ...(part.materialId === undefined ? {} : { materialId: part.materialId }),
        thicknessMm: part.thickness,
        partLineCount: 0,
        totalQuantity: 0,
        panelAreaMm2: 0,
        volumeMm3: 0,
        widthEdgesLengthMm: 0,
        lengthEdgesLengthMm: 0,
        edgeCount: 0,
        partIds: new Set<string>(),
        furnitureIds: new Set<string>()
      };
      groups.set(key, group);
    }

    const areaContribution = part.panelAreaMm2 * part.quantity;
    const volumeContribution = part.volumeMm3 * part.quantity;
    const widthBandingContribution = part.widthEdgesLengthMm * part.quantity;
    const lengthBandingContribution = part.lengthEdgesLengthMm * part.quantity;
    const edgeCountContribution = part.edgeCount * part.quantity;

    group.partLineCount += 1;
    group.totalQuantity += part.quantity;
    group.panelAreaMm2 += areaContribution;
    group.volumeMm3 += volumeContribution;
    group.widthEdgesLengthMm += widthBandingContribution;
    group.lengthEdgesLengthMm += lengthBandingContribution;
    group.edgeCount += edgeCountContribution;
    group.partIds.add(part.id);
    group.furnitureIds.add(part.furnitureId);

    if (
      !Number.isSafeInteger(group.partLineCount) ||
      !Number.isSafeInteger(group.totalQuantity) ||
      !Number.isFinite(group.panelAreaMm2) ||
      !Number.isFinite(group.volumeMm3) ||
      !Number.isFinite(group.widthEdgesLengthMm) ||
      !Number.isFinite(group.lengthEdgesLengthMm) ||
      !Number.isSafeInteger(group.edgeCount)
    ) {
      throw createSafeValidationError("Proje malzeme tüketimi toplamı güvenli aralıkta hesaplanamadı.");
    }
  }

  return [...groups.values()]
    .sort((first, second) =>
      first.material.localeCompare(second.material, "tr") ||
      (first.materialId ?? "").localeCompare(second.materialId ?? "") ||
      first.thicknessMm - second.thicknessMm
    )
    .map((group) => {
      const totalBandingLengthMm = group.widthEdgesLengthMm + group.lengthEdgesLengthMm;
      if (!Number.isFinite(totalBandingLengthMm)) {
        throw createSafeValidationError("Proje kenar bantlama toplamı güvenli aralıkta hesaplanamadı.");
      }

      return {
        material: group.material,
        ...(group.materialId === undefined ? {} : { materialId: group.materialId }),
        thicknessMm: group.thicknessMm,
        partLineCount: group.partLineCount,
        totalQuantity: group.totalQuantity,
        partIds: [...group.partIds].sort(),
        furnitureIds: [...group.furnitureIds].sort(),
        panelAreaM2: roundTo(group.panelAreaMm2 / 1_000_000, 6),
        volumeM3: roundTo(group.volumeMm3 / 1_000_000_000, 9),
        edgeBanding: {
          widthEdgesLengthMm: roundTo(group.widthEdgesLengthMm, 1),
          lengthEdgesLengthMm: roundTo(group.lengthEdgesLengthMm, 1),
          totalLengthMm: roundTo(totalBandingLengthMm, 1),
          edgeCount: group.edgeCount
        }
      };
    });
}


/**
 * Groups measured edge-band demand by the explicitly assigned catalogue ID and
 * unit. Unassigned legacy banded Parts remain visible as a null-ID mm row so
 * pricing cannot silently treat them as covered.
 *
 * Geometry is measured in mm. A Part explicitly assigned unit "m" receives the
 * exact mm-to-m conversion; no roll, waste, thickness or price is inferred.
 */
export function calculateProjectEdgeBandingConsumptionSummary(
  value: CabinetProjectProductionResult
): ProjectEdgeBandingConsumptionSummary[] {
  const project = copyPlainDataRecord(value, "Proje üretim sonucu");
  if (project.schemaVersion !== 1) throw createSafeValidationError("Desteklenmeyen proje üretim sonucu şema sürümü.");
  const furnitureRows = copyDenseArrayValues(project.furniture, "Proje mobilya sonuçları", 100000);
  const partRows = copyDenseArrayValues(project.parts, "Proje üretim parçaları", 100000);

  const furnitureIds = new Set<string>();
  for (const [index, entry] of furnitureRows.entries()) {
    const furniture = copyPlainDataRecord(entry, "Projenin " + (index + 1) + ". mobilya sonucu");
    const furnitureId = requireIdentifier(furniture.furnitureId, "Proje mobilya kimliği");
    if (furnitureIds.has(furnitureId)) {
      throw createSafeValidationError("Proje üretim sonucunda yinelenen mobilya kimliği: " + furnitureId + ".");
    }
    furnitureIds.add(furnitureId);
  }

  const groups = new Map<string, EdgeBandingAccumulator>();
  const seenPartIds = new Set<string>();
  const addContribution = (
    part: ValidatedPart,
    edgeBandingId: string | null,
    unit: "mm" | "m",
    edge: EdgeKey | undefined,
    lengthMm: number,
    edgeCount: number
  ): void => {
    if (edgeCount === 0) return;
    const key = JSON.stringify([edgeBandingId, unit, edge ?? null]);
    let group = groups.get(key);
    if (!group) {
      group = {
        edgeBandingId,
        unit,
        ...(edge === undefined ? {} : { edge }),
        partLineCount: 0,
        totalLengthMm: 0,
        edgeCount: 0,
        partIds: new Set<string>(),
        furnitureIds: new Set<string>()
      };
      groups.set(key, group);
    }
    if (!group.partIds.has(part.id)) group.partLineCount += 1;
    group.totalLengthMm += lengthMm;
    group.edgeCount += edgeCount;
    group.partIds.add(part.id);
    group.furnitureIds.add(part.furnitureId);
    if (!Number.isSafeInteger(group.partLineCount) || !Number.isFinite(group.totalLengthMm) ||
        !Number.isSafeInteger(group.edgeCount)) {
      throw createSafeValidationError("Proje kenar bandı tüketimi toplamı güvenli aralıkta hesaplanamadı.");
    }
  };

  for (const [index, rawPart] of partRows.entries()) {
    const part = validatePart(rawPart, index);
    if (!furnitureIds.has(part.furnitureId)) {
      throw createSafeValidationError(part.id + " parçasının mobilya kimliği proje sonuçlarında bulunamadı.");
    }
    if (seenPartIds.has(part.id)) {
      throw createSafeValidationError("Proje üretim sonucunda yinelenen parça kimliği: " + part.id + ".");
    }
    seenPartIds.add(part.id);
    if (part.edgeCount === 0) continue;

    if (part.edgeBandingByEdge === undefined) {
      addContribution(
        part,
        part.edgeBandingMaterialId ?? null,
        part.edgeBandingUnit ?? "mm",
        undefined,
        (part.widthEdgesLengthMm + part.lengthEdgesLengthMm) * part.quantity,
        part.edgeCount * part.quantity
      );
      continue;
    }

    for (const edge of EDGE_KEYS) {
      const edgeCountContribution = part.edgeCountsByEdge[edge] * part.quantity;
      if (edgeCountContribution === 0) continue;
      const override = part.edgeBandingByEdge[edge];
      addContribution(
        part,
        override?.edgeBandingId ?? part.edgeBandingMaterialId ?? null,
        override?.unit ?? part.edgeBandingUnit ?? "mm",
        override === undefined ? undefined : edge,
        part.edgeLengthsMm[edge] * part.quantity,
        edgeCountContribution
      );
    }
  }

  return [...groups.values()]
    .sort((first, second) =>
      (first.edgeBandingId ?? "").localeCompare(second.edgeBandingId ?? "") ||
      first.unit.localeCompare(second.unit) ||
      (first.edge === undefined ? -1 : EDGE_KEYS.indexOf(first.edge)) -
        (second.edge === undefined ? -1 : EDGE_KEYS.indexOf(second.edge))
    )
    .map((group) => ({
      edgeBandingId: group.edgeBandingId,
      unit: group.unit,
      ...(group.edge === undefined ? {} : { edge: group.edge }),
      partLineCount: group.partLineCount,
      totalQuantity: group.unit === "mm"
        ? roundTo(group.totalLengthMm, 1)
        : roundTo(group.totalLengthMm / 1000, 4),
      totalLengthMm: roundTo(group.totalLengthMm, 1),
      edgeCount: group.edgeCount,
      partIds: [...group.partIds].sort((first, second) => first.localeCompare(second)),
      furnitureIds: [...group.furnitureIds].sort((first, second) => first.localeCompare(second))
    }));
}

/** Quantity-only summary for explicit hardware BOM rows; no price or unit conversion is inferred. */
export interface ProjectHardwareConsumptionSummary {
  hardwareId: string;
  name: string;
  unit: string;
  /** Number of source BOM rows grouped into this hardware identity and unit. */
  lineCount: number;
  /** Exact decimal sum of source quantities, expressed in the original unit. */
  totalQuantity: number;
  furnitureCount: number;
  furnitureIds: string[];
  /** Sorted union of explicitly linked production Part IDs; absent when no BOM row maps Parts. */
  sourcePartIds?: string[];
  /** Unique user-supplied references; omitted when no row provides one. */
  sourceReferences?: string[];
}

interface HardwareAccumulator {
  hardwareId: string;
  name: string;
  unit: string;
  lineCount: number;
  quantities: number[];
  furnitureIds: Set<string>;
  sourcePartIds: Set<string>;
  sourceReferences: Set<string>;
}

function decimalParts(value: number): { coefficient: bigint; scale: number } {
  const [mantissa, exponentText] = value.toString().toLowerCase().split("e");
  const exponent = exponentText === undefined ? 0 : Number(exponentText);
  const [integerPart, fractionalPart = ""] = mantissa.split(".");
  let coefficient = BigInt(integerPart + fractionalPart);
  let scale = fractionalPart.length - exponent;
  if (scale < 0) {
    coefficient *= 10n ** BigInt(-scale);
    scale = 0;
  }
  return { coefficient, scale };
}

function sumHardwareQuantities(values: readonly number[]): number {
  const parts = values.map(decimalParts);
  const scale = Math.max(0, ...parts.map((part) => part.scale));
  const total = parts.reduce(
    (sum, part) => sum + part.coefficient * 10n ** BigInt(scale - part.scale),
    0n
  );
  const result = Number(total.toString() + "e-" + scale);
  if (!Number.isFinite(result) || result <= 0 || result > Number.MAX_SAFE_INTEGER) {
    throw createSafeValidationError("Donanım miktar toplamı güvenli sayısal aralıkta hesaplanamadı.");
  }

  // Do not silently lose a fractional quantity when converting the exact decimal sum
  // back to the public JavaScript number representation.
  const converted = decimalParts(result);
  const commonScale = Math.max(scale, converted.scale);
  const expected = total * 10n ** BigInt(commonScale - scale);
  const actual = converted.coefficient * 10n ** BigInt(commonScale - converted.scale);
  if (expected !== actual) {
    throw createSafeValidationError("Donanım miktar toplamı güvenli sayısal aralıkta tam temsil edilemiyor.");
  }
  return result;
}

/**
 * Aggregates explicit hardware BOM rows by hardware identity and their original
 * unit. Decimal quantities are summed without unit conversion; furniture and
 * source references remain traceable. No prices, stock, mounting or CNC data
 * are inferred.
 */
export function calculateProjectHardwareConsumptionSummary(
  value: CabinetProjectProductionResult
): ProjectHardwareConsumptionSummary[] {
  let project: Record<string, unknown>;
  try {
    project = requireRecord(value, "Proje üretim sonucu");
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Proje üretim sonucu güvenli biçimde incelenemedi.");
  }
  if (readOwnDataProperty(project, "schemaVersion", "Proje üretim sonucu") !== 1) {
    throw createSafeValidationError("Desteklenmeyen proje üretim sonucu şema sürümü.");
  }

  const furnitureRows = copyDenseArrayValues(
    readOwnDataProperty(project, "furniture", "Proje mobilya sonuçları"),
    "Proje mobilya sonuçları",
    100000
  );
  const partRows = copyDenseArrayValues(
    readOwnDataProperty(project, "parts", "Proje üretim parçaları"),
    "Proje üretim parçaları",
    100000
  );

  const furnitureIds = new Set<string>();
  for (const [index, entry] of furnitureRows.entries()) {
    const furnitureId = requireIdentifier(
      readOwnDataProperty(entry, "furnitureId", "Projenin " + (index + 1) + ". mobilya sonucu"),
      "Proje mobilya kimliği"
    );
    if (furnitureIds.has(furnitureId)) {
      throw createSafeValidationError("Proje üretim sonucunda yinelenen mobilya kimliği: " + furnitureId + ".");
    }
    furnitureIds.add(furnitureId);
  }

  const hardwareItems = copyHardwareBomItems(project);
  if (hardwareItems.length === 0) return [];

  let partById: Map<string, Record<string, unknown>> | null = null;
  const findProjectPart = (partId: string): Record<string, unknown> | undefined => {
    if (partById === null) {
      const indexedParts = new Map<string, Record<string, unknown>>();
      for (const [partIndex, rawPart] of partRows.entries()) {
        const label = "Projenin " + (partIndex + 1) + ". üretim parçası";
        const id = requireIdentifier(readOwnDataProperty(rawPart, "id", label), "Proje Part kimliği");
        if (indexedParts.has(id)) throw createSafeValidationError("Proje Part listesinde yinelenen kimlik: " + id + ".");
        const furnitureId = readOwnDataProperty(rawPart, "furnitureId", label);
        indexedParts.set(id, { furnitureId });
      }
      partById = indexedParts;
    }
    return partById.get(partId);
  };

  const groups = new Map<string, HardwareAccumulator>();
  const seenHardwareItemIds = new Set<string>();
  for (const item of hardwareItems) {
    const id = requireIdentifier(item.id, "Donanım kalemi kimliği");
    const furnitureId = requireIdentifier(item.furnitureId, id + " mobilya kimliği");
    const hardwareId = requireIdentifier(item.hardwareId, id + " donanım kimliği");
    const name = requireIdentifier(item.name, id + " donanım adı");
    const unit = requireIdentifier(item.unit, id + " donanım birimi");
    const quantity = item.quantity;
    if (typeof quantity !== "number" || !Number.isFinite(quantity) ||
        quantity <= 0 || quantity > Number.MAX_SAFE_INTEGER) {
      throw createSafeValidationError(id + " donanım miktarı pozitif, sonlu ve güvenli sayısal aralıkta olmalıdır.");
    }
    const sourceReference = item.sourceReference === undefined
      ? undefined
      : requireIdentifier(item.sourceReference, id + " kaynak referansı");
    const sourcePartIds = item.sourcePartIds as string[] | undefined;
    if (sourcePartIds !== undefined) {
      if (sourcePartIds.length === 0 || sourcePartIds.length > 10000) {
        throw createSafeValidationError(id + " donanım kaynak Part ID listesi 1-10.000 arası öğe içermelidir.");
      }
      if (sourcePartIds.some((partId, partIndex) =>
        partIndex > 0 && sourcePartIds[partIndex - 1] >= partId
      )) {
        throw createSafeValidationError(id + " kaynak Part ID listesi sıralı ve benzersiz olmalıdır.");
      }
      for (const partId of sourcePartIds) {
        const part = findProjectPart(partId);
        if (part === undefined) {
          throw createSafeValidationError(id + " donanım kaynak Part ID'si proje parça listesinde bulunamadı: " + partId + ".");
        }
        const partFurnitureId = requireIdentifier(part.furnitureId, partId + " mobilya kimliği");
        if (partFurnitureId !== furnitureId) {
          throw createSafeValidationError(id + " donanım kaynak Part ID'si farklı mobilyaya bağlı: " + partId + ".");
        }
      }
    }

    if (!furnitureIds.has(furnitureId)) {
      throw createSafeValidationError(id + " donanım kaleminin mobilya kimliği proje sonuçlarında bulunamadı.");
    }
    if (seenHardwareItemIds.has(id)) {
      throw createSafeValidationError("Proje üretim sonucunda yinelenen donanım kalemi kimliği: " + id + ".");
    }
    seenHardwareItemIds.add(id);

    const key = JSON.stringify([hardwareId, unit]);
    let group = groups.get(key);
    if (!group) {
      group = {
        hardwareId,
        name,
        unit,
        lineCount: 0,
        quantities: [],
        furnitureIds: new Set<string>(),
        sourcePartIds: new Set<string>(),
        sourceReferences: new Set<string>()
      };
      groups.set(key, group);
    } else if (group.name !== name) {
      throw createSafeValidationError(hardwareId + " donanım kimliği ve " + unit + " birimi için ad tutarlı olmalıdır.");
    }

    group.lineCount += 1;
    group.quantities.push(quantity);
    group.furnitureIds.add(furnitureId);
    if (sourcePartIds !== undefined) sourcePartIds.forEach((partId) => group.sourcePartIds.add(partId));
    if (sourceReference !== undefined) group.sourceReferences.add(sourceReference);
    if (!Number.isSafeInteger(group.lineCount)) {
      throw createSafeValidationError("Donanım BOM satır sayısı güvenli sayısal aralıkta hesaplanamadı.");
    }
  }

  return [...groups.values()]
    .sort((first, second) =>
      first.hardwareId.localeCompare(second.hardwareId, "tr") ||
      first.unit.localeCompare(second.unit, "tr")
    )
    .map((group) => {
      const totalQuantity = sumHardwareQuantities(group.quantities);
      const sourceReferences = [...group.sourceReferences].sort((a, b) => a.localeCompare(b, "tr"));
      return {
        hardwareId: group.hardwareId,
        name: group.name,
        unit: group.unit,
        lineCount: group.lineCount,
        totalQuantity,
        furnitureCount: group.furnitureIds.size,
        furnitureIds: [...group.furnitureIds].sort((a, b) => a.localeCompare(b, "tr")),
        ...(group.sourcePartIds.size === 0 ? {} : { sourcePartIds: [...group.sourcePartIds].sort() }),
        ...(sourceReferences.length === 0 ? {} : { sourceReferences })
      };
    });
}

