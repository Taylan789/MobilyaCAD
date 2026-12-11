import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import type { BodyPanelMaterialCatalogEntry } from "./bodyPanelMaterials.ts";
import type { EdgeBandingEdges } from "./cabinetConstruction.ts";

export type PanelGrainDirection = "length" | "width" | "none";

export interface PanelConstructionFurniture {
  id: string;
  name: string;
  widthMm: number;
  lengthMm: number;
  thicknessMm: number;
  quantity: number;
  material: string;
  materialId?: string;
}

export interface PanelConstructionProfile {
  edgeBanding: EdgeBandingEdges;
  grainDirection: PanelGrainDirection;
}

export interface PanelConstructionRequest {
  schemaVersion: 1;
  family: "panel";
  furniture: PanelConstructionFurniture;
  profile: PanelConstructionProfile;
  materials: readonly BodyPanelMaterialCatalogEntry[];
}

export interface PanelConstructionPart {
  id: string;
  furnitureId: string;
  group: "panel";
  name: string;
  width: number;
  length: number;
  thickness: number;
  quantity: number;
  material: string;
  materialId?: string;
  edgeBanding: EdgeBandingEdges;
  grainDirection: PanelGrainDirection;
}

export interface PanelConstructionResult {
  schemaVersion: 1;
  family: "panel";
  overallDimensionsMm: {
    width: number;
    length: number;
    thickness: number;
  };
  parts: PanelConstructionPart[];
}

const EDGE_KEYS = ["top", "bottom", "left", "right"] as const;
const EDGE_KEY_SET = new Set<string>(EDGE_KEYS);
const ROOT_KEYS = new Set(["schemaVersion", "family", "furniture", "profile", "materials"]);
const FURNITURE_KEYS = new Set([
  "id", "name", "widthMm", "lengthMm", "thicknessMm", "quantity", "material", "materialId"
]);
const PROFILE_KEYS = new Set(["edgeBanding", "grainDirection"]);
const MATERIAL_KEYS = new Set(["id", "name", "category", "thicknessesMm", "unit"]);
const MAX_PANEL_MATERIALS = 10_000;
const MAX_PANEL_THICKNESSES = 10_000;
const GRAIN_DIRECTIONS = ["length", "width", "none"] as const;
const MATERIAL_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;

type RecordValue = Record<string, unknown>;

function denseDataArray(value: unknown, label: string, listMessage: string, maximum: number): unknown[] {
  try {
    if (!Array.isArray(value)) throw createSafeValidationError(listMessage);
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw createSafeValidationError(label + " standart dizi olmalıdır.");
    }
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
    if (typeof length !== "number" || !Number.isSafeInteger(length) || length < 0) {
      throw createSafeValidationError(listMessage);
    }
    if (length > maximum) {
      throw createSafeValidationError(label + " en fazla " + maximum + " kayıt içerebilir.");
    }
    const items: unknown[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
        throw createSafeValidationError(label + " boş veya erişimci içeren öğe taşıyamaz.");
      }
      items.push(descriptor.value);
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1) {
      throw createSafeValidationError(label + " yoğun ve ek özelliksiz olmalıdır.");
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length) {
        throw createSafeValidationError(label + " yalnızca sıralı indeks içermelidir.");
      }
    }
    return items;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function copyPlainDataRecord(
  value: unknown,
  label: string,
  allowedKeys: ReadonlySet<string>
): RecordValue {
  try {
    if (!isRecord(value)) {
      throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
    }
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
    }
    const copy = Object.create(null) as RecordValue;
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

function requireText(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "" || value.trim() !== value) {
    throw createSafeValidationError(label + " boş olmayan ve kenar boşluğu içermeyen bir metin olmalıdır.");
  }
  return value;
}

function requireMaterialId(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() !== value || !MATERIAL_ID_PATTERN.test(value)) {
    throw createSafeValidationError(label + " geçerli bir katalog malzeme kimliği olmalıdır.");
  }
  return value;
}

function requirePositiveMm(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw createSafeValidationError(label + " sıfırdan büyük ve sonlu bir mm değeri olmalıdır.");
  }
  const scaled = value * 10;
  if (!Number.isFinite(scaled)) throw createSafeValidationError(label + " 0.1 mm normalizasyon aralığını aşıyor.");
  const rounded = Math.round(scaled + Number.EPSILON * 10) / 10;
  if (!Number.isFinite(rounded) || rounded <= 0) {
    throw createSafeValidationError(label + " 0.1 mm hassasiyetinde pozitif kalmalıdır.");
  }
  return rounded;
}

function requireQuantity(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) {
    throw createSafeValidationError("Özel panel adedi pozitif güvenli bir tam sayı olmalıdır.");
  }
  return value;
}

function validateEdgeBanding(value: unknown): EdgeBandingEdges {
  const source = copyPlainDataRecord(value, "Özel panel kenar bantlama ayarları", EDGE_KEY_SET);
  const result = {} as EdgeBandingEdges;
  for (const edge of EDGE_KEYS) {
    if (typeof source[edge] !== "boolean") {
      throw createSafeValidationError("Özel panel " + edge + " kenar bantlama değeri boolean olmalıdır.");
    }
    result[edge] = source[edge] as boolean;
  }
  return result;
}

function normalizeMaterials(value: unknown): BodyPanelMaterialCatalogEntry[] {
  const rawEntries = denseDataArray(
    value,
    "Özel panel malzeme kataloğu",
    "Özel panel malzeme kataloğu bir liste olmalıdır.",
    MAX_PANEL_MATERIALS
  );
  const seenIds = new Set<string>();
  return rawEntries.map((rawEntry, index) => {
    const entry = copyPlainDataRecord(
      rawEntry,
      "Özel panel malzeme kataloğunun " + (index + 1) + ". kaydı",
      MATERIAL_KEYS
    );
    const id = requireMaterialId(entry.id, "Özel panel katalog kimliği");
    if (seenIds.has(id)) throw createSafeValidationError("Yinelenen özel panel malzeme kimliği: " + id + ".");
    seenIds.add(id);
    if (typeof entry.name !== "string" || entry.name.trim() === "") {
      throw createSafeValidationError(id + " panel malzemesinin adı boş olamaz.");
    }
    if (entry.category !== "panel" || entry.unit !== "mm") {
      throw createSafeValidationError(id + " yalnızca mm birimli panel malzemesi olabilir.");
    }
    const rawThicknesses = denseDataArray(
      entry.thicknessesMm,
      id + " panel kalınlıkları",
      id + " için en az bir panel kalınlığı tanımlanmalıdır.",
      MAX_PANEL_THICKNESSES
    );
    if (rawThicknesses.length === 0) {
      throw createSafeValidationError(id + " için en az bir panel kalınlığı tanımlanmalıdır.");
    }
    const seenThicknesses = new Set<number>();
    const thicknessesMm = rawThicknesses.map((thickness) => {
      const normalized = requirePositiveMm(thickness, id + " panel kalınlığı");
      if (seenThicknesses.has(normalized)) throw createSafeValidationError(id + " için yinelenen panel kalınlığı bulundu.");
      seenThicknesses.add(normalized);
      return normalized;
    });
    return { id, name: entry.name.trim(), category: "panel", thicknessesMm, unit: "mm" };
  });
}

/** Validates one custom, rectangular panel without inferring joinery or placement. */
export function validatePanelConstructionRequest(value: unknown): PanelConstructionRequest {
  try {
    return validatePanelConstructionRequestInternal(value);
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Özel panel konstrüksiyon isteği güvenli biçimde incelenemedi.");
  }
}

function validatePanelConstructionRequestInternal(value: unknown): PanelConstructionRequest {
  const root = copyPlainDataRecord(value, "Özel panel konstrüksiyon isteği", ROOT_KEYS);
  if (root.schemaVersion !== 1) throw createSafeValidationError("Desteklenmeyen özel panel konstrüksiyon şema sürümü.");
  if (root.family !== "panel") throw createSafeValidationError("Özel panel konstrüksiyon ailesi açıkça panel olmalıdır.");

  const furniture = copyPlainDataRecord(root.furniture, "Özel panel ölçüleri", FURNITURE_KEYS);
  const profile = copyPlainDataRecord(root.profile, "Özel panel profili", PROFILE_KEYS);
  const materialId = furniture.materialId === undefined
    ? undefined
    : requireMaterialId(furniture.materialId, "Özel panel malzeme kimliği");
  const normalizedFurniture: PanelConstructionFurniture = {
    id: requireText(furniture.id, "Özel panel kimliği"),
    name: requireText(furniture.name, "Özel panel adı"),
    widthMm: requirePositiveMm(furniture.widthMm, "Özel panel genişliği"),
    lengthMm: requirePositiveMm(furniture.lengthMm, "Özel panel uzunluğu"),
    thicknessMm: requirePositiveMm(furniture.thicknessMm, "Özel panel kalınlığı"),
    quantity: requireQuantity(furniture.quantity),
    material: requireText(furniture.material, "Özel panel malzeme adı"),
    ...(materialId === undefined ? {} : { materialId })
  };
  if (!(GRAIN_DIRECTIONS as readonly unknown[]).includes(profile.grainDirection)) {
    throw createSafeValidationError("Özel panel damar yönü length, width veya none olmalıdır.");
  }
  return {
    schemaVersion: 1,
    family: "panel",
    furniture: normalizedFurniture,
    profile: {
      edgeBanding: validateEdgeBanding(profile.edgeBanding),
      grainDirection: profile.grainDirection as PanelGrainDirection
    },
    materials: normalizeMaterials(root.materials)
  };
}

function resolveMaterial(
  furniture: PanelConstructionFurniture,
  materials: readonly BodyPanelMaterialCatalogEntry[]
): { material: string; materialId?: string } {
  if (furniture.materialId === undefined) return { material: furniture.material };
  const selected = materials.find((entry) => entry.id === furniture.materialId);
  if (!selected) throw createSafeValidationError(furniture.materialId + " özel panel malzeme kimliği katalogda bulunamadı.");
  if (!selected.thicknessesMm.includes(furniture.thicknessMm)) {
    throw createSafeValidationError(selected.name + " için " + furniture.thicknessMm + " mm kalınlık katalogda tanımlı değil.");
  }
  return { material: selected.name, materialId: selected.id };
}

/** Produces one quantity-weighted Part row for an explicitly dimensioned custom panel. */
export function calculatePanelConstruction(value: unknown): PanelConstructionResult {
  try {
    return calculatePanelConstructionInternal(value);
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Özel panel konstrüksiyonu güvenli biçimde incelenemedi.");
  }
}

function calculatePanelConstructionInternal(value: unknown): PanelConstructionResult {
  const request = validatePanelConstructionRequestInternal(value);
  const { furniture, profile } = request;
  const material = resolveMaterial(furniture, request.materials);
  const part: PanelConstructionPart = {
    id: furniture.id + "-panel",
    furnitureId: furniture.id,
    group: "panel",
    name: furniture.name,
    width: furniture.widthMm,
    length: furniture.lengthMm,
    thickness: furniture.thicknessMm,
    quantity: furniture.quantity,
    material: material.material,
    ...(material.materialId === undefined ? {} : { materialId: material.materialId }),
    edgeBanding: { ...profile.edgeBanding },
    grainDirection: profile.grainDirection
  };
  return {
    schemaVersion: 1,
    family: "panel",
    overallDimensionsMm: { width: furniture.widthMm, length: furniture.lengthMm, thickness: furniture.thicknessMm },
    parts: [part]
  };
}
