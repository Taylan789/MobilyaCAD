import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import {
  validateBodyPanelMaterialOverrides
} from "./bodyPanelMaterials.ts";
import type {
  BodyPanelGroup,
  BodyPanelMaterialCatalogEntry
} from "./bodyPanelMaterials.ts";
import {
  calculateCabinetConstruction,
  validateCabinetConstructionRequest
} from "./cabinetConstruction.ts";
import type {
  BackPanelConstruction,
  CabinetConstructionFurniture,
  CabinetConstructionPart,
  CabinetConstructionResult,
  EdgeBandingEdges
} from "./cabinetConstruction.ts";

export type BookshelfPanelGroup = Exclude<BodyPanelGroup, "door">;

export const BOOKSHELF_PANEL_GROUPS: readonly BookshelfPanelGroup[] = [
  "leftSide",
  "rightSide",
  "top",
  "bottom",
  "shelf",
  "back"
];

export interface BookshelfConstructionProfile {
  panelThicknessMm: number;
  /** Optional per-group mm overrides; omitted groups use panelThicknessMm. */
  panelThicknessMmByGroup?: Partial<Record<BookshelfPanelGroup, number>>;
  carcassStyle: "between-sides" | "over-sides";
  backPanel: BackPanelConstruction;
  shelfCount: number;
  edgeBandingByGroup: Readonly<Record<BookshelfPanelGroup, EdgeBandingEdges>>;
}

export type BookshelfGrainDirection = "width" | "length" | "none";

export interface BookshelfVerticalDividerSpec {
  id: string;
  /** Left face offset from the inside face of the left side panel, in mm. */
  offsetFromInnerLeftMm: number;
  thicknessMm: number;
  materialId: string;
  edgeBanding: EdgeBandingEdges;
  grainDirection: BookshelfGrainDirection;
}

export interface BookshelfShelfSupportHardwareSpec {
  id: string;
  /** Exact manufacturer-catalogue item identity supplied by the operator. */
  hardwareId: string;
  /** Catalogue name; no generic fitting name is inferred. */
  name: string;
  /** Explicit BOM quantity and unit; no support count is calculated from shelf geometry. */
  quantity: number;
  unit: string;
  /** Manufacturer catalogue URL, document/page or part-number reference. */
  sourceReference: string;
}

export interface BookshelfShelfSpec {
  id: string;
  /** Left edge from the inside face of the left side panel, in mm. */
  leftOffsetMm: number;
  /** Right edge from the inside face of the left side panel, in mm. */
  rightOffsetMm: number;
  /** Bottom face from the inside face of the bottom panel, in mm. */
  heightFromInnerBottomMm: number;
  /** Front edge from the inside front reference plane, in mm. */
  frontOffsetMm: number;
  depthMm: number;
  thicknessMm: number;
  materialId: string;
  edgeBanding: EdgeBandingEdges;
  grainDirection: BookshelfGrainDirection;
  /** Optional user-supplied manufacturer-catalogue BOM rows for this exact shelf. */
  supportHardware?: readonly BookshelfShelfSupportHardwareSpec[];
}

export interface BookshelfConstructionRequest {
  schemaVersion: 1;
  family: "bookshelf";
  furniture: CabinetConstructionFurniture;
  profile: BookshelfConstructionProfile;
  materials: readonly BodyPanelMaterialCatalogEntry[];
  panelMaterialOverrides?: unknown;
  /** Optional in v1 for backward compatibility; omitted or [] means no dividers. */
  verticalDividers?: readonly BookshelfVerticalDividerSpec[];
  /** Optional explicit shelves; omitted or [] means no custom shelf is used. */
  shelves?: readonly BookshelfShelfSpec[];
}

export interface BookshelfDividerPart extends CabinetConstructionPart {
  offsetFromInnerLeftMm: number;
  grainDirection: BookshelfGrainDirection;
}

export interface BookshelfShelfPart extends CabinetConstructionPart {
  leftOffsetMm: number;
  rightOffsetMm: number;
  heightFromInnerBottomMm: number;
  frontOffsetMm: number;
  grainDirection: BookshelfGrainDirection;
}

export interface BookshelfConstructionHardwareItem {
  id: string;
  furnitureId: string;
  hardwareId: string;
  name: string;
  quantity: number;
  unit: string;
  sourceReference: string;
  sourcePartIds: string[];
}

export type BookshelfConstructionPart =
  CabinetConstructionPart | BookshelfDividerPart | BookshelfShelfPart;

export interface BookshelfConstructionResult extends Omit<CabinetConstructionResult, "parts"> {
  family: "bookshelf";
  parts: BookshelfConstructionPart[];
  /** Present only when explicit shelf-support catalogue rows were supplied. */
  hardwareItems?: BookshelfConstructionHardwareItem[];
}

const NO_DOOR_BANDING: EdgeBandingEdges = {
  top: false,
  bottom: false,
  left: false,
  right: false
};

const ROOT_KEYS = [
  "schemaVersion",
  "family",
  "furniture",
  "profile",
  "materials",
  "panelMaterialOverrides",
  "verticalDividers",
  "shelves"
] as const;

const PROFILE_KEYS = [
  "panelThicknessMm",
  "panelThicknessMmByGroup",
  "carcassStyle",
  "backPanel",
  "shelfCount",
  "edgeBandingByGroup"
] as const;

const EDGE_KEYS = ["top", "bottom", "left", "right"] as const;
const DIVIDER_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const MATERIAL_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const SHELF_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const MAX_VERTICAL_DIVIDERS = 100;
const MAX_BOOKSHELF_SHELVES = 500;
const MAX_SHELF_SUPPORT_HARDWARE_ITEMS = 100;
const MAX_BOOKSHELF_SUPPORT_HARDWARE_ITEMS = 1000;

const EDGE_KEY_SET = new Set<string>(EDGE_KEYS);
const BOOKSHELF_GROUP_KEY_SET = new Set<string>(BOOKSHELF_PANEL_GROUPS);
const ROOT_KEY_SET = new Set<string>(ROOT_KEYS);
const PROFILE_KEY_SET = new Set<string>(PROFILE_KEYS);
const DIVIDER_KEYS = new Set([
  "id", "offsetFromInnerLeftMm", "thicknessMm", "materialId", "edgeBanding", "grainDirection"
]);
const SHELF_KEYS = new Set([
  "id", "leftOffsetMm", "rightOffsetMm", "heightFromInnerBottomMm",
  "frontOffsetMm", "depthMm", "thicknessMm", "materialId", "edgeBanding", "grainDirection", "supportHardware"
]);
const SUPPORT_HARDWARE_KEYS = new Set(["id", "hardwareId", "name", "quantity", "unit", "sourceReference"]);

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function copyPlainDataRecord(
  value: unknown,
  label: string,
  allowedKeys: ReadonlySet<string> | undefined,
  unknownKeyMessage?: (key: string) => string
): Record<string, unknown> {
  try {
    if (!isRecord(value)) {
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
      if (allowedKeys !== undefined && !allowedKeys.has(key)) {
        throw createSafeValidationError(
          unknownKeyMessage === undefined ? label + " için desteklenmeyen alan: " + key + "." : unknownKeyMessage(key)
        );
      }
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor || !descriptor.enumerable || !Object.prototype.hasOwnProperty.call(descriptor, "value")) {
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

function requirePositiveMm(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw createSafeValidationError(label + " sıfırdan büyük ve sonlu bir mm değeri olmalıdır.");
  }
  return value;
}

function requireNonNegativeMm(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw createSafeValidationError(label + " sıfır veya pozitif ve sonlu bir mm değeri olmalıdır.");
  }
  return value;
}

function toTenthsMm(value: number, label: string): number {
  const scaled = value * 10;
  const rounded = Math.round(scaled);
  if (!Number.isFinite(scaled) || !Number.isSafeInteger(rounded)) {
    throw createSafeValidationError(label + " güvenli 0.1 mm aralığında olmalıdır.");
  }
  return rounded;
}

function validateBookshelfDivider(value: unknown, index: number): BookshelfVerticalDividerSpec {
  const divider = copyPlainDataRecord(
    value,
    "Kitaplık dikey bölücüsünün " + (index + 1) + ". kaydı",
    DIVIDER_KEYS,
    (key) => "Kitaplık dikey bölücüsünde desteklenmeyen alan: " + key + "."
  );

  const id = divider.id;
  if (typeof id !== "string" || id.trim() === "" || id.trim() !== id || !DIVIDER_ID_PATTERN.test(id)) {
    throw createSafeValidationError("Kitaplık dikey bölücü kimliği geçersiz.");
  }
  const materialId = divider.materialId;
  if (typeof materialId !== "string" || materialId.trim() !== materialId ||
      !MATERIAL_ID_PATTERN.test(materialId)) {
    throw createSafeValidationError("Kitaplık dikey bölücü malzeme kimliği geçersiz.");
  }
  if (divider.grainDirection !== "width" &&
      divider.grainDirection !== "length" &&
      divider.grainDirection !== "none") {
    throw createSafeValidationError("Kitaplık dikey bölücü damar yönü width, length veya none olmalıdır.");
  }

  const rawEdges = copyPlainDataRecord(
    divider.edgeBanding,
    "Kitaplık dikey bölücü kenar bantlama ayarları",
    EDGE_KEY_SET,
    (key) => "Kitaplık dikey bölücüsünde desteklenmeyen kenar: " + key + "."
  );
  const edgeBanding = {} as EdgeBandingEdges;
  for (const edge of EDGE_KEYS) {
    if (typeof rawEdges[edge] !== "boolean") {
      throw createSafeValidationError("Kitaplık dikey bölücü " + edge + " kenar bantlama değeri boolean olmalıdır.");
    }
    edgeBanding[edge] = rawEdges[edge] as boolean;
  }

  const offsetTenths = toTenthsMm(
    requireNonNegativeMm(divider.offsetFromInnerLeftMm, "Kitaplık dikey bölücü iç sol kenar ofseti"),
    "Kitaplık dikey bölücü iç sol kenar ofseti"
  );
  const thicknessTenths = toTenthsMm(
    requirePositiveMm(divider.thicknessMm, "Kitaplık dikey bölücü kalınlığı"),
    "Kitaplık dikey bölücü kalınlığı"
  );
  if (thicknessTenths <= 0) {
    throw createSafeValidationError("Kitaplık dikey bölücü kalınlığı 0.1 mm hassasiyetinde pozitif kalmalıdır.");
  }

  return {
    id,
    offsetFromInnerLeftMm: offsetTenths / 10,
    thicknessMm: thicknessTenths / 10,
    materialId,
    edgeBanding,
    grainDirection: divider.grainDirection
  };
}

function validateBookshelfShelfSupportHardware(value: unknown, index: number): BookshelfShelfSupportHardwareSpec {
  const item = copyPlainDataRecord(
    value,
    "Kitaplık raf destek donanımının " + (index + 1) + ". kaydı",
    SUPPORT_HARDWARE_KEYS,
    (key) => "Kitaplık raf destek donanımında desteklenmeyen alan: " + key + "."
  );
  const readText = (raw: unknown, label: string, maxLength: number): string => {
    if (typeof raw !== "string" || raw.trim() === "" || raw.trim() !== raw || raw.length > maxLength) {
      throw createSafeValidationError(label + " boş olmayan, sınırlandırılmış ve kenar boşluğu içermeyen bir metin olmalıdır.");
    }
    return raw;
  };
  const id = readText(item.id, "Kitaplık raf destek donanımı satır kimliği", 64);
  if (!SHELF_ID_PATTERN.test(id)) throw createSafeValidationError("Kitaplık raf destek donanımı satır kimliği geçersiz.");
  const hardwareId = readText(item.hardwareId, id + " üretici katalog donanım kimliği", 128);
  const name = readText(item.name, id + " üretici katalog donanım adı", 256);
  const unit = readText(item.unit, id + " donanım birimi", 32);
  const sourceReference = readText(item.sourceReference, id + " üretici katalog kaynak referansı", 2048);
  if (typeof item.quantity !== "number" || !Number.isFinite(item.quantity) ||
      item.quantity <= 0 || item.quantity > Number.MAX_SAFE_INTEGER) {
    throw createSafeValidationError(id + " donanım adedi pozitif, sonlu ve güvenli sayısal aralıkta olmalıdır.");
  }
  return { id, hardwareId, name, quantity: item.quantity, unit, sourceReference };
}

function validateBookshelfShelf(value: unknown, index: number): BookshelfShelfSpec {
  const shelf = copyPlainDataRecord(
    value,
    "Kitaplık rafının " + (index + 1) + ". kaydı",
    SHELF_KEYS,
    (key) => "Kitaplık rafında desteklenmeyen alan: " + key + "."
  );
  const id = shelf.id;
  if (typeof id !== "string" || id.trim() === "" || id.trim() !== id || !SHELF_ID_PATTERN.test(id)) {
    throw createSafeValidationError("Kitaplık raf kimliği geçersiz.");
  }
  const materialId = shelf.materialId;
  if (typeof materialId !== "string" || materialId.trim() !== materialId ||
      !MATERIAL_ID_PATTERN.test(materialId)) {
    throw createSafeValidationError("Kitaplık raf malzeme kimliği geçersiz.");
  }
  if (shelf.grainDirection !== "width" && shelf.grainDirection !== "length" && shelf.grainDirection !== "none") {
    throw createSafeValidationError("Kitaplık raf damar yönü width, length veya none olmalıdır.");
  }
  const rawEdges = copyPlainDataRecord(
    shelf.edgeBanding,
    "Kitaplık rafı kenar bantlama ayarları",
    EDGE_KEY_SET,
    (key) => "Kitaplık rafında desteklenmeyen kenar: " + key + "."
  );
  const edgeBanding = {} as EdgeBandingEdges;
  for (const edge of EDGE_KEYS) {
    if (typeof rawEdges[edge] !== "boolean") {
      throw createSafeValidationError("Kitaplık rafı " + edge + " kenar bantlama değeri boolean olmalıdır.");
    }
    edgeBanding[edge] = rawEdges[edge] as boolean;
  }
  const rawSupportHardware = shelf.supportHardware;
  const denseSupportHardware = rawSupportHardware === undefined
    ? []
    : denseDataArray(
        rawSupportHardware,
        id + " raf destek donanımı",
        id + " raf destek donanımı en fazla " + MAX_SHELF_SUPPORT_HARDWARE_ITEMS + " katalog satırı içeren bir liste olmalıdır.",
        MAX_SHELF_SUPPORT_HARDWARE_ITEMS
      );
  const seenSupportHardwareIds = new Set<string>();
  const supportHardware = denseSupportHardware.map((entry, hardwareIndex) => {
    const item = validateBookshelfShelfSupportHardware(entry, hardwareIndex);
    if (seenSupportHardwareIds.has(item.id)) {
      throw createSafeValidationError(id + " rafında yinelenen destek donanımı satır kimliği: " + item.id + ".");
    }
    seenSupportHardwareIds.add(item.id);
    return item;
  });

  return {
    id,
    leftOffsetMm: requireNonNegativeMm(shelf.leftOffsetMm, "Kitaplık raf sol ofseti"),
    rightOffsetMm: requirePositiveMm(shelf.rightOffsetMm, "Kitaplık raf sağ ofseti"),
    heightFromInnerBottomMm: requireNonNegativeMm(shelf.heightFromInnerBottomMm, "Kitaplık raf alt yüzey kotu"),
    frontOffsetMm: requireNonNegativeMm(shelf.frontOffsetMm, "Kitaplık raf ön ofseti"),
    depthMm: requirePositiveMm(shelf.depthMm, "Kitaplık raf derinliği"),
    thicknessMm: requirePositiveMm(shelf.thicknessMm, "Kitaplık raf kalınlığı"),
    materialId,
    edgeBanding,
    grainDirection: shelf.grainDirection,
    ...(rawSupportHardware === undefined ? {} : { supportHardware })
  };
}

/**
 * Validates an open bookshelf profile and adapts it to the shared carcass
 * geometry engine. Door settings and door-panel overrides are deliberately
 * excluded from this family rather than silently ignored.
 */
export function validateBookshelfConstructionRequest(
  value: unknown
): BookshelfConstructionRequest {
  try {
    return validateBookshelfConstructionRequestInternal(value);
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Kitaplık konstrüksiyon isteği güvenli biçimde incelenemedi.");
  }
}

function validateBookshelfConstructionRequestInternal(
  value: unknown
): BookshelfConstructionRequest {
  const root = copyPlainDataRecord(
    value,
    "Kitaplık konstrüksiyon isteği",
    ROOT_KEY_SET,
    (key) => "Kitaplık isteğinde desteklenmeyen alan: " + key + "."
  );
  if (root.schemaVersion !== 1) {
    throw createSafeValidationError("Desteklenmeyen kitaplık konstrüksiyon şema sürümü.");
  }
  if (root.family !== "bookshelf") {
    throw createSafeValidationError("Kitaplık konstrüksiyon ailesi açıkça bookshelf olmalıdır.");
  }
  if (!Array.isArray(root.materials)) {
    throw createSafeValidationError("Panel malzeme kataloğu bir liste olmalıdır.");
  }

  const profile = copyPlainDataRecord(
    root.profile,
    "Kitaplık konstrüksiyon profili",
    PROFILE_KEY_SET,
    (key) => "Kitaplık profilinde desteklenmeyen alan: " + key + "."
  );
  const furniture = copyPlainDataRecord(root.furniture, "Mobilya ölçüleri", undefined);
  const backPanel = copyPlainDataRecord(profile.backPanel, "Arkalık konstrüksiyonu", undefined);

  const rawEdgesOuter = copyPlainDataRecord(
    profile.edgeBandingByGroup,
    "Kitaplık panel grubu kenar bantlama ayarları",
    BOOKSHELF_GROUP_KEY_SET,
    (key) => "Kitaplık için desteklenmeyen panel grubu: " + key + "."
  );
  for (const group of BOOKSHELF_PANEL_GROUPS) {
    if (!Object.prototype.hasOwnProperty.call(rawEdgesOuter, group)) {
      throw createSafeValidationError("Kitaplık " + group + " panel grubu kenar bantlama ayarı eksik.");
    }
  }
  const edgeBandingCopies: Record<string, Record<string, unknown>> = {};
  for (const group of BOOKSHELF_PANEL_GROUPS) {
    edgeBandingCopies[group] = copyPlainDataRecord(rawEdgesOuter[group], group + " kenar bantlama", undefined);
  }

  const rawPanelThicknesses = profile.panelThicknessMmByGroup === undefined
    ? undefined
    : copyPlainDataRecord(
        profile.panelThicknessMmByGroup,
        "Kitaplık panel grubu kalınlıkları",
        BOOKSHELF_GROUP_KEY_SET,
        (key) => "Kitaplık için desteklenmeyen panel kalınlık grubu: " + key + "."
      );

  const panelMaterialOverrides = validateBodyPanelMaterialOverrides(root.panelMaterialOverrides);
  if (Object.prototype.hasOwnProperty.call(panelMaterialOverrides, "door")) {
    throw createSafeValidationError("Kitaplık konstrüksiyonunda kapak malzeme override alanı kullanılamaz.");
  }

  const cabinetRequest = validateCabinetConstructionRequest({
    schemaVersion: 1,
    furniture,
    profile: {
      panelThicknessMm: profile.panelThicknessMm,
      ...(rawPanelThicknesses === undefined ? {} : { panelThicknessMmByGroup: rawPanelThicknesses }),
      carcassStyle: profile.carcassStyle,
      backPanel,
      shelfCount: profile.shelfCount,
      doors: { enabled: false, count: 0 },
      edgeBandingByGroup: {
        ...edgeBandingCopies,
        door: NO_DOOR_BANDING
      }
    },
    materials: root.materials,
    ...(root.panelMaterialOverrides === undefined
      ? {}
      : { panelMaterialOverrides })
  });

  for (const group of BOOKSHELF_PANEL_GROUPS) {
    const thickness = cabinetRequest.profile.panelThicknessMmByGroup?.[group];
    if (thickness === undefined) continue;

    const materialId = panelMaterialOverrides[group] ?? cabinetRequest.furniture.materialId;
    if (materialId === undefined) {
      throw createSafeValidationError(group + " panel grubu kalınlığı için katalog malzeme kimliği gereklidir.");
    }
    const material = cabinetRequest.materials.find((entry) => entry.id === materialId);
    if (!material) {
      throw createSafeValidationError(group + " panel grubu için " + materialId + " malzeme kimliği katalogda bulunamadı.");
    }
    if (!Array.isArray(material.thicknessesMm) || !material.thicknessesMm.includes(thickness)) {
      throw createSafeValidationError(group + " panel grubu için " + material.name + " malzemesinde " + thickness + " mm kalınlık katalogda tanımlı değil.");
    }
  }

  const rawDividerInput = root.verticalDividers === undefined ? [] : root.verticalDividers;
  const rawDividers = denseDataArray(
    rawDividerInput,
    "Kitaplık dikey bölücüleri",
    "Kitaplık dikey bölücüleri en fazla " + MAX_VERTICAL_DIVIDERS + " kayıt içeren bir liste olmalıdır.",
    MAX_VERTICAL_DIVIDERS
  );
  const seenDividerIds = new Set<string>();
  const verticalDividers = rawDividers.map((entry, index) => {
    const divider = validateBookshelfDivider(entry, index);
    if (seenDividerIds.has(divider.id)) {
      throw createSafeValidationError("Kitaplık içinde yinelenen dikey bölücü kimliği: " + divider.id + ".");
    }
    seenDividerIds.add(divider.id);
    return divider;
  });

  const rawShelfInput = root.shelves === undefined ? [] : root.shelves;
  const rawShelves = denseDataArray(
    rawShelfInput,
    "Kitaplık rafları",
    "Kitaplık rafları en fazla " + MAX_BOOKSHELF_SHELVES + " kayıt içeren bir liste olmalıdır.",
    MAX_BOOKSHELF_SHELVES
  );
  const seenShelfIds = new Set<string>();
  const shelves = rawShelves.map((entry, index) => {
    const shelf = validateBookshelfShelf(entry, index);
    if (seenShelfIds.has(shelf.id)) {
      throw createSafeValidationError("Kitaplık içinde yinelenen raf kimliği: " + shelf.id + ".");
    }
    seenShelfIds.add(shelf.id);
    return {
      ...shelf,
      leftOffsetMm: toTenthsMm(shelf.leftOffsetMm, "Kitaplık raf sol ofseti") / 10,
      rightOffsetMm: toTenthsMm(shelf.rightOffsetMm, "Kitaplık raf sağ ofseti") / 10,
      heightFromInnerBottomMm: toTenthsMm(shelf.heightFromInnerBottomMm, "Kitaplık raf alt yüzey kotu") / 10,
      frontOffsetMm: toTenthsMm(shelf.frontOffsetMm, "Kitaplık raf ön ofseti") / 10,
      depthMm: toTenthsMm(shelf.depthMm, "Kitaplık raf derinliği") / 10,
      thicknessMm: toTenthsMm(shelf.thicknessMm, "Kitaplık raf kalınlığı") / 10
    };
  });
  const totalSupportHardwareItems = shelves.reduce(
    (total, shelf) => total + (shelf.supportHardware?.length ?? 0),
    0
  );
  if (totalSupportHardwareItems > MAX_BOOKSHELF_SUPPORT_HARDWARE_ITEMS) {
    throw createSafeValidationError("Kitaplık raf destek donanımı toplamı " + MAX_BOOKSHELF_SUPPORT_HARDWARE_ITEMS + " katalog satırını aşamaz.");
  }

  if (verticalDividers.length > 0 && cabinetRequest.profile.shelfCount > 0) {
    throw createSafeValidationError("Kitaplık dikey bölücülerinde tam genişlik raf adedi sıfır olmalıdır; bölme rafları shelves alanında açıkça tanımlanmalıdır.");
  }
  if (shelves.length > 0 && cabinetRequest.profile.shelfCount > 0) {
    throw createSafeValidationError("Açık ölçülü kitaplık rafları tanımlandığında tam genişlik raf adedi sıfır olmalıdır.");
  }

  if (verticalDividers.length > 0 || shelves.length > 0) {
    const baseResult = calculateCabinetConstruction(cabinetRequest);
    const innerWidthTenths = toTenthsMm(baseResult.innerDimensionsMm.width, "Kitaplık iç genişliği");
    const innerHeightTenths = toTenthsMm(baseResult.innerDimensionsMm.height, "Kitaplık iç yüksekliği");
    const innerDepthTenths = toTenthsMm(baseResult.innerDimensionsMm.depth, "Kitaplık iç derinliği");
    const orderedDividers = [...verticalDividers].sort(
      (first, second) => first.offsetFromInnerLeftMm - second.offsetFromInnerLeftMm
    );
    const dividerIntervals: Array<{ start: number; end: number }> = [];
    let previousEndTenths = 0;
    for (const divider of orderedDividers) {
      const offsetTenths = toTenthsMm(divider.offsetFromInnerLeftMm, "Kitaplık dikey bölücü iç sol kenar ofseti");
      const thicknessTenths = toTenthsMm(divider.thicknessMm, "Kitaplık dikey bölücü kalınlığı");
      const endTenths = offsetTenths + thicknessTenths;
      if (!Number.isSafeInteger(endTenths)) throw createSafeValidationError("Kitaplık dikey bölücü yerleşimi güvenli mm aralığını aşıyor.");
      if (offsetTenths < previousEndTenths) throw createSafeValidationError("Kitaplık dikey bölücüleri birbiriyle çakışamaz.");
      if (endTenths > innerWidthTenths) throw createSafeValidationError("Kitaplık dikey bölücüsü iç genişlik sınırını aşıyor.");
      const material = cabinetRequest.materials.find((entry) => entry.id === divider.materialId);
      if (!material) throw createSafeValidationError(divider.id + " kitaplık dikey bölücüsü için " + divider.materialId + " malzemesi katalogda bulunamadı.");
      if (!material.thicknessesMm.includes(divider.thicknessMm)) {
        throw createSafeValidationError(divider.id + " kitaplık dikey bölücüsü için " + material.name + " malzemesinde " + divider.thicknessMm + " mm kalınlık katalogda tanımlı değil.");
      }
      dividerIntervals.push({ start: offsetTenths, end: endTenths });
      previousEndTenths = endTenths;
    }

    const shelfIntervals: Array<{ id: string; left: number; right: number; bottom: number; top: number; front: number; back: number }> = [];
    for (const shelf of shelves) {
      const left = toTenthsMm(shelf.leftOffsetMm, "Kitaplık raf sol ofseti");
      const right = toTenthsMm(shelf.rightOffsetMm, "Kitaplık raf sağ ofseti");
      const bottom = toTenthsMm(shelf.heightFromInnerBottomMm, "Kitaplık raf alt yüzey kotu");
      const thickness = toTenthsMm(shelf.thicknessMm, "Kitaplık raf kalınlığı");
      const front = toTenthsMm(shelf.frontOffsetMm, "Kitaplık raf ön ofseti");
      const depth = toTenthsMm(shelf.depthMm, "Kitaplık raf derinliği");
      const top = bottom + thickness;
      const back = front + depth;
      if (right <= left) throw createSafeValidationError(shelf.id + " rafının sağ ofseti sol ofsetinden büyük olmalıdır.");
      if (thickness <= 0 || depth <= 0) throw createSafeValidationError(shelf.id + " raf kalınlığı ve derinliği 0.1 mm hassasiyetinde pozitif kalmalıdır.");
      if (!Number.isSafeInteger(top) || !Number.isSafeInteger(back)) throw createSafeValidationError(shelf.id + " raf yerleşimi güvenli mm aralığını aşıyor.");
      if (right > innerWidthTenths) throw createSafeValidationError(shelf.id + " rafı kitaplık iç genişlik sınırını aşıyor.");
      if (top > innerHeightTenths) throw createSafeValidationError(shelf.id + " rafı kitaplık net iç yüksekliğini aşıyor.");
      if (back > innerDepthTenths) throw createSafeValidationError(shelf.id + " rafı kitaplık iç derinlik sınırını aşıyor.");
      for (const divider of dividerIntervals) {
        if (left < divider.end && right > divider.start) {
          throw createSafeValidationError(shelf.id + " rafı dikey bölücü alanına giremez; raf bir bölmenin içinde kalmalıdır.");
        }
      }
      for (const previous of shelfIntervals) {
        const overlapsX = left < previous.right && right > previous.left;
        const overlapsY = bottom < previous.top && top > previous.bottom;
        const overlapsZ = front < previous.back && back > previous.front;
        if (overlapsX && overlapsY && overlapsZ) throw createSafeValidationError(shelf.id + " rafı " + previous.id + " rafıyla çakışamaz.");
      }
      const material = cabinetRequest.materials.find((entry) => entry.id === shelf.materialId);
      if (!material) throw createSafeValidationError(shelf.id + " rafı için " + shelf.materialId + " malzemesi katalogda bulunamadı.");
      if (!material.thicknessesMm.includes(shelf.thicknessMm)) {
        throw createSafeValidationError(shelf.id + " rafı için " + material.name + " malzemesinde " + shelf.thicknessMm + " mm kalınlık katalogda tanımlı değil.");
      }
      shelfIntervals.push({ id: shelf.id, left, right, bottom, top, front, back });
    }
  }

  const edgeBandingByGroup = {} as Record<BookshelfPanelGroup, EdgeBandingEdges>;
  for (const group of BOOKSHELF_PANEL_GROUPS) {
    edgeBandingByGroup[group] = { ...cabinetRequest.profile.edgeBandingByGroup[group] };
  }

  return {
    schemaVersion: 1,
    family: "bookshelf",
    furniture: cabinetRequest.furniture,
    profile: {
      panelThicknessMm: cabinetRequest.profile.panelThicknessMm,
      ...(cabinetRequest.profile.panelThicknessMmByGroup === undefined
        ? {}
        : { panelThicknessMmByGroup: cabinetRequest.profile.panelThicknessMmByGroup as Partial<Record<BookshelfPanelGroup, number>> }),
      carcassStyle: cabinetRequest.profile.carcassStyle,
      backPanel: cabinetRequest.profile.backPanel,
      shelfCount: cabinetRequest.profile.shelfCount,
      edgeBandingByGroup
    },
    materials: cabinetRequest.materials,
    ...(root.panelMaterialOverrides === undefined
      ? {}
      : { panelMaterialOverrides }),
    ...(root.verticalDividers === undefined ? {} : { verticalDividers }),
    ...(root.shelves === undefined ? {} : { shelves })
  };
}

/**
 * Calculates an open bookshelf using the shared carcass geometry rules.
 * The request must explicitly provide all six real panel-group edge settings;
 * the non-existent door group is disabled internally and is never emitted.
 */
export function calculateBookshelfConstruction(
  value: unknown
): BookshelfConstructionResult {
  try {
    return calculateBookshelfConstructionInternal(value);
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Kitaplık konstrüksiyonu güvenli biçimde incelenemedi.");
  }
}

function calculateBookshelfConstructionInternal(
  value: unknown
): BookshelfConstructionResult {
  const request = validateBookshelfConstructionRequest(value);
  const result = calculateCabinetConstruction({
    schemaVersion: 1,
    furniture: request.furniture,
    profile: {
      ...request.profile,
      doors: { enabled: false, count: 0 },
      edgeBandingByGroup: {
        ...request.profile.edgeBandingByGroup,
        door: NO_DOOR_BANDING
      }
    },
    materials: request.materials,
    ...(request.panelMaterialOverrides === undefined
      ? {}
      : { panelMaterialOverrides: request.panelMaterialOverrides })
  });

  const dividerParts: BookshelfDividerPart[] = (request.verticalDividers ?? []).map((divider) => {
    const material = request.materials.find((entry) => entry.id === divider.materialId);
    if (!material) throw createSafeValidationError("Doğrulanmış kitaplık dikey bölücü malzemesi katalogda bulunamadı.");
    return {
      id: request.furniture.id + "-vertical-divider-" + divider.id,
      furnitureId: request.furniture.id,
      name: "Dikey Bölücü " + divider.id,
      width: result.innerDimensionsMm.depth,
      length: result.innerDimensionsMm.height,
      thickness: divider.thicknessMm,
      quantity: 1,
      material: material.name.trim(),
      materialId: divider.materialId,
      edgeBanding: { ...divider.edgeBanding },
      offsetFromInnerLeftMm: divider.offsetFromInnerLeftMm,
      grainDirection: divider.grainDirection
    };
  });
  const shelfParts: BookshelfShelfPart[] = (request.shelves ?? []).map((shelf) => {
    const material = request.materials.find((entry) => entry.id === shelf.materialId);
    if (!material) throw createSafeValidationError("Doğrulanmış kitaplık raf malzemesi katalogda bulunamadı.");
    return {
      id: request.furniture.id + "-shelf-" + shelf.id,
      furnitureId: request.furniture.id,
      name: "Raf " + shelf.id,
      width: shelf.depthMm,
      length: shelf.rightOffsetMm - shelf.leftOffsetMm,
      thickness: shelf.thicknessMm,
      quantity: 1,
      material: material.name.trim(),
      materialId: shelf.materialId,
      edgeBanding: { ...shelf.edgeBanding },
      leftOffsetMm: shelf.leftOffsetMm,
      rightOffsetMm: shelf.rightOffsetMm,
      heightFromInnerBottomMm: shelf.heightFromInnerBottomMm,
      frontOffsetMm: shelf.frontOffsetMm,
      grainDirection: shelf.grainDirection
    };
  });

  const hardwareItems: BookshelfConstructionHardwareItem[] = (request.shelves ?? []).flatMap((shelf) =>
    (shelf.supportHardware ?? []).map((item) => ({
      id: request.furniture.id + "-shelf-" + shelf.id + "-hardware-" + item.id,
      furnitureId: request.furniture.id,
      hardwareId: item.hardwareId,
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      sourceReference: item.sourceReference,
      sourcePartIds: [request.furniture.id + "-shelf-" + shelf.id]
    }))
  );

  return {
    ...result,
    family: "bookshelf",
    parts: [...result.parts, ...dividerParts, ...shelfParts],
    ...(hardwareItems.length === 0 ? {} : { hardwareItems })
  };
}
