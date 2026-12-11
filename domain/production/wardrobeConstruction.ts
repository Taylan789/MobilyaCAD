import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

import {
  calculateCabinetConstruction,
  validateCabinetConstructionRequest
} from "./cabinetConstruction.ts";
import type {
  CabinetConstructionPart,
  CabinetConstructionProfile,
  CabinetConstructionFurniture,
  CabinetConstructionResult,
  EdgeBandingEdges
} from "./cabinetConstruction.ts";
import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import type { BodyPanelMaterialCatalogEntry } from "./bodyPanelMaterials.ts";

const EDGE_KEYS = ["top", "bottom", "left", "right"] as const;
const ROOT_KEYS = ["schemaVersion", "family", "furniture", "profile", "materials", "panelMaterialOverrides", "verticalDividers", "shelves"] as const;
const PROFILE_KEYS = ["panelThicknessMm", "panelThicknessMmByGroup", "carcassStyle", "backPanel", "shelfCount", "doors", "edgeBandingByGroup"] as const;
const MATERIAL_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const DIVIDER_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const SHELF_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const MAX_WARDROBE_DIVIDERS = 10_000;
const MAX_WARDROBE_SHELVES = 10_000;

const EDGE_KEY_SET = new Set<string>(EDGE_KEYS);
const GROUP_KEY_SET = new Set<string>(BODY_PANEL_GROUPS);
const ROOT_KEY_SET = new Set<string>(ROOT_KEYS);
const PROFILE_KEY_SET = new Set<string>(PROFILE_KEYS);
const DIVIDER_KEYS = new Set([
  "id", "offsetFromInnerLeftMm", "thicknessMm", "materialId", "edgeBanding", "grainDirection"
]);
const SHELF_KEYS = new Set([
  "id", "leftOffsetMm", "rightOffsetMm", "heightFromInnerBottomMm",
  "frontOffsetMm", "depthMm", "thicknessMm", "materialId", "edgeBanding", "grainDirection"
]);

export type WardrobeGrainDirection = "width" | "length" | "none";

export interface WardrobeVerticalDividerSpec {
  id: string;
  /** Left face offset from the inside face of the left side panel, in mm. */
  offsetFromInnerLeftMm: number;
  thicknessMm: number;
  materialId: string;
  edgeBanding: EdgeBandingEdges;
  grainDirection: WardrobeGrainDirection;
}

export interface WardrobeShelfSpec {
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
  grainDirection: WardrobeGrainDirection;
}

export interface WardrobeConstructionRequest {
  schemaVersion: 1;
  family: "wardrobe";
  furniture: CabinetConstructionFurniture;
  profile: CabinetConstructionProfile;
  materials: readonly BodyPanelMaterialCatalogEntry[];
  panelMaterialOverrides?: unknown;
  /** Required explicitly; [] means that no internal divider is used. */
  verticalDividers: readonly WardrobeVerticalDividerSpec[];
  /** Optional explicit shelves; omitted or [] means that no custom shelf is used. */
  shelves?: readonly WardrobeShelfSpec[];
}

export interface WardrobeDividerPart extends CabinetConstructionPart {
  offsetFromInnerLeftMm: number;
  grainDirection: WardrobeGrainDirection;
}

export interface WardrobeShelfPart extends CabinetConstructionPart {
  leftOffsetMm: number;
  rightOffsetMm: number;
  heightFromInnerBottomMm: number;
  frontOffsetMm: number;
  grainDirection: WardrobeGrainDirection;
}

export type WardrobeConstructionPart = CabinetConstructionPart | WardrobeDividerPart | WardrobeShelfPart;

export interface WardrobeConstructionResult {
  family: "wardrobe";
  /** Clear cavity dimensions between the carcass panels, in mm. */
  innerDimensionsMm: CabinetConstructionResult["innerDimensionsMm"];
  parts: WardrobeConstructionPart[];
}

interface ResolvedWardrobeInput {
  request: WardrobeConstructionRequest;
  baseResult: CabinetConstructionResult;
  innerDimensionsMm: CabinetConstructionResult["innerDimensionsMm"];
  shelves: WardrobeShelfSpec[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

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

function requireIdentifier(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "" || value.trim() !== value) {
    throw createSafeValidationError(label + " boş olmayan ve kenar boşluğu içermeyen bir metin olmalıdır.");
  }
  return value;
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

function validateEdgeBanding(value: unknown, label: string): EdgeBandingEdges {
  const source = copyPlainDataRecord(
    value,
    label + " kenar bantlama ayarları",
    EDGE_KEY_SET,
    (key) => label + " için desteklenmeyen kenar: " + key + "."
  );
  const result = {} as EdgeBandingEdges;
  for (const edge of EDGE_KEYS) {
    if (typeof source[edge] !== "boolean") {
      throw createSafeValidationError(label + " " + edge + " kenar bantlama değeri boolean olmalıdır.");
    }
    result[edge] = source[edge] as boolean;
  }
  return result;
}

function validateDivider(value: unknown, index: number): WardrobeVerticalDividerSpec {
  const divider = copyPlainDataRecord(
    value,
    "Gardırop dikey bölücüsünün " + (index + 1) + ". kaydı",
    DIVIDER_KEYS,
    (key) => "Dikey bölücüde desteklenmeyen alan: " + key + "."
  );
  const id = requireIdentifier(divider.id, "Dikey bölücü kimliği");
  if (!DIVIDER_ID_PATTERN.test(id)) {
    throw createSafeValidationError("Dikey bölücü kimliği yalnızca küçük harf, rakam, nokta, alt çizgi ve tire içerebilir.");
  }
  const materialId = requireIdentifier(divider.materialId, "Dikey bölücü malzeme kimliği");
  if (!MATERIAL_ID_PATTERN.test(materialId)) throw createSafeValidationError("Dikey bölücü malzeme kimliği geçersiz.");
  if (divider.grainDirection !== "width" && divider.grainDirection !== "length" && divider.grainDirection !== "none") {
    throw createSafeValidationError("Dikey bölücü damar yönü width, length veya none olmalıdır.");
  }
  return {
    id,
    offsetFromInnerLeftMm: requireNonNegativeMm(divider.offsetFromInnerLeftMm, "Dikey bölücü iç sol kenar ofseti"),
    thicknessMm: requirePositiveMm(divider.thicknessMm, "Dikey bölücü kalınlığı"),
    materialId,
    edgeBanding: validateEdgeBanding(divider.edgeBanding, "Dikey bölücü"),
    grainDirection: divider.grainDirection
  };
}

function validateShelf(value: unknown, index: number): WardrobeShelfSpec {
  const shelf = copyPlainDataRecord(
    value,
    "Gardırop rafının " + (index + 1) + ". kaydı",
    SHELF_KEYS,
    (key) => "Gardırop rafında desteklenmeyen alan: " + key + "."
  );

  const id = requireIdentifier(shelf.id, "Gardırop raf kimliği");
  if (!SHELF_ID_PATTERN.test(id)) {
    throw createSafeValidationError("Gardırop raf kimliği yalnızca küçük harf, rakam, nokta, alt çizgi ve tire içerebilir.");
  }
  const materialId = requireIdentifier(shelf.materialId, "Gardırop raf malzeme kimliği");
  if (!MATERIAL_ID_PATTERN.test(materialId)) throw createSafeValidationError("Gardırop raf malzeme kimliği geçersiz.");
  if (shelf.grainDirection !== "width" && shelf.grainDirection !== "length" && shelf.grainDirection !== "none") {
    throw createSafeValidationError("Gardırop raf damar yönü width, length veya none olmalıdır.");
  }

  return {
    id,
    leftOffsetMm: requireNonNegativeMm(shelf.leftOffsetMm, "Gardırop raf sol ofseti"),
    rightOffsetMm: requirePositiveMm(shelf.rightOffsetMm, "Gardırop raf sağ ofseti"),
    heightFromInnerBottomMm: requireNonNegativeMm(shelf.heightFromInnerBottomMm, "Gardırop raf alt yüzey kotu"),
    frontOffsetMm: requireNonNegativeMm(shelf.frontOffsetMm, "Gardırop raf ön ofseti"),
    depthMm: requirePositiveMm(shelf.depthMm, "Gardırop raf derinliği"),
    thicknessMm: requirePositiveMm(shelf.thicknessMm, "Gardırop raf kalınlığı"),
    materialId,
    edgeBanding: validateEdgeBanding(shelf.edgeBanding, "Gardırop rafı " + id),
    grainDirection: shelf.grainDirection
  };
}

function resolveWardrobeInput(value: unknown): ResolvedWardrobeInput {
  const root = copyPlainDataRecord(
    value,
    "Gardırop konstrüksiyon isteği",
    ROOT_KEY_SET,
    (key) => "Gardırop isteğinde desteklenmeyen alan: " + key + "."
  );
  if (root.schemaVersion !== 1) throw createSafeValidationError("Desteklenmeyen gardırop konstrüksiyon şema sürümü.");
  if (root.family !== "wardrobe") throw createSafeValidationError("Gardırop konstrüksiyon ailesi açıkça wardrobe olmalıdır.");
  if (!Array.isArray(root.materials)) throw createSafeValidationError("Panel malzeme kataloğu bir liste olmalıdır.");
  const rawDividers = denseDataArray(
    root.verticalDividers,
    "Gardırop dikey bölücüleri",
    "Gardırop dikey bölücüleri açıkça bir liste olmalıdır.",
    MAX_WARDROBE_DIVIDERS
  );
  const rawShelfInput = root.shelves === undefined ? [] : root.shelves;
  const rawShelves = denseDataArray(
    rawShelfInput,
    "Gardırop rafları",
    "Gardırop rafları bir liste olmalıdır.",
    MAX_WARDROBE_SHELVES
  );

  const profile = copyPlainDataRecord(
    root.profile,
    "Gardırop konstrüksiyon profili",
    PROFILE_KEY_SET,
    (key) => "Gardırop profilinde desteklenmeyen alan: " + key + "."
  );
  const furniture = copyPlainDataRecord(root.furniture, "Mobilya ölçüleri", undefined);
  const backPanel = copyPlainDataRecord(profile.backPanel, "Arkalık konstrüksiyonu", undefined);
  const doors = copyPlainDataRecord(profile.doors, "Kapak konstrüksiyonu", undefined);

  const rawEdgesOuter = copyPlainDataRecord(
    profile.edgeBandingByGroup,
    "Parça grubu kenar bantlama ayarları",
    GROUP_KEY_SET,
    (key) => "Desteklenmeyen kenar bantlama grubu: " + key + "."
  );
  const edgeBandingCopies: Record<string, Record<string, unknown>> = {};
  for (const group of BODY_PANEL_GROUPS) {
    edgeBandingCopies[group] = copyPlainDataRecord(rawEdgesOuter[group], group + " kenar bantlama", undefined);
  }
  const rawPanelThicknesses = profile.panelThicknessMmByGroup === undefined
    ? undefined
    : copyPlainDataRecord(
        profile.panelThicknessMmByGroup,
        "Panel grubu kalınlık ayarları",
        GROUP_KEY_SET,
        (key) => "Desteklenmeyen panel kalınlık grubu: " + key + "."
      );

  const cabinetRequest = validateCabinetConstructionRequest({
    schemaVersion: 1,
    furniture,
    profile: {
      panelThicknessMm: profile.panelThicknessMm,
      ...(rawPanelThicknesses === undefined ? {} : { panelThicknessMmByGroup: rawPanelThicknesses }),
      carcassStyle: profile.carcassStyle,
      backPanel,
      shelfCount: profile.shelfCount,
      doors,
      edgeBandingByGroup: edgeBandingCopies
    },
    materials: root.materials,
    ...(root.panelMaterialOverrides === undefined ? {} : { panelMaterialOverrides: root.panelMaterialOverrides })
  });

  const seenDividerIds = new Set<string>();
  const dividers = rawDividers.map((entry, index) => {
    const divider = validateDivider(entry, index);
    if (seenDividerIds.has(divider.id)) {
      throw createSafeValidationError("Gardırop içinde yinelenen dikey bölücü kimliği: " + divider.id + ".");
    }
    seenDividerIds.add(divider.id);
    return {
      ...divider,
      offsetFromInnerLeftMm: toTenthsMm(divider.offsetFromInnerLeftMm, "Dikey bölücü iç sol kenar ofseti") / 10,
      thicknessMm: toTenthsMm(divider.thicknessMm, "Dikey bölücü kalınlığı") / 10
    };
  });

  const seenShelfIds = new Set<string>();
  const shelves = rawShelves.map((entry, index) => {
    const shelf = validateShelf(entry, index);
    if (seenShelfIds.has(shelf.id)) {
      throw createSafeValidationError("Gardırop içinde yinelenen raf kimliği: " + shelf.id + ".");
    }
    seenShelfIds.add(shelf.id);
    return {
      ...shelf,
      leftOffsetMm: toTenthsMm(shelf.leftOffsetMm, "Gardırop raf sol ofseti") / 10,
      rightOffsetMm: toTenthsMm(shelf.rightOffsetMm, "Gardırop raf sağ ofseti") / 10,
      heightFromInnerBottomMm: toTenthsMm(shelf.heightFromInnerBottomMm, "Gardırop raf alt yüzey kotu") / 10,
      frontOffsetMm: toTenthsMm(shelf.frontOffsetMm, "Gardırop raf ön ofseti") / 10,
      depthMm: toTenthsMm(shelf.depthMm, "Gardırop raf derinliği") / 10,
      thicknessMm: toTenthsMm(shelf.thicknessMm, "Gardırop raf kalınlığı") / 10
    };
  });

  if (dividers.length > 0 && cabinetRequest.profile.shelfCount > 0) {
    throw createSafeValidationError("Dikey bölücülü gardıropta tam genişlik rafları desteklenmez; bölme bazlı raflar tanımlanana kadar raf adedi sıfır olmalıdır.");
  }
  if (shelves.length > 0 && cabinetRequest.profile.shelfCount > 0) {
    throw createSafeValidationError("Açık ölçülü raflar tanımlandığında tam genişlik raf adedi sıfır olmalıdır.");
  }

  const baseResult = calculateCabinetConstruction(cabinetRequest);
  const outerHeightTenths = toTenthsMm(cabinetRequest.furniture.heightMm, "Gardırop dış yüksekliği");
  const topThicknessTenths = toTenthsMm(
    cabinetRequest.profile.panelThicknessMmByGroup?.top ?? cabinetRequest.profile.panelThicknessMm,
    "Gardırop üst panel kalınlığı"
  );
  const bottomThicknessTenths = toTenthsMm(
    cabinetRequest.profile.panelThicknessMmByGroup?.bottom ?? cabinetRequest.profile.panelThicknessMm,
    "Gardırop alt panel kalınlığı"
  );
  const innerHeightTenths = outerHeightTenths - topThicknessTenths - bottomThicknessTenths;
  if (!Number.isSafeInteger(innerHeightTenths) || innerHeightTenths <= 0) {
    throw createSafeValidationError("Gardırop net iç yüksekliği üst ve alt panel kalınlıklarından sonra pozitif kalmalıdır.");
  }
  const innerDimensionsMm = {
    ...baseResult.innerDimensionsMm,
    height: innerHeightTenths / 10
  };

  const innerWidthTenths = toTenthsMm(baseResult.innerDimensionsMm.width, "Gardırop iç genişliği");
  const innerDepthTenths = toTenthsMm(baseResult.innerDimensionsMm.depth, "Gardırop iç derinliği");
  const orderedDividers = [...dividers].sort((first, second) => first.offsetFromInnerLeftMm - second.offsetFromInnerLeftMm);
  const dividerIntervals: Array<{ start: number; end: number }> = [];
  let previousEndTenths = 0;

  for (const divider of orderedDividers) {
    const offsetTenths = toTenthsMm(divider.offsetFromInnerLeftMm, "Dikey bölücü iç sol kenar ofseti");
    const thicknessTenths = toTenthsMm(divider.thicknessMm, "Dikey bölücü kalınlığı");
    const endTenths = offsetTenths + thicknessTenths;
    if (thicknessTenths <= 0) throw createSafeValidationError("Dikey bölücü kalınlığı 0.1 mm hassasiyetinde pozitif kalmalıdır.");
    if (!Number.isSafeInteger(endTenths)) throw createSafeValidationError("Dikey bölücü yerleşimi güvenli mm aralığını aşıyor.");
    if (offsetTenths < previousEndTenths) throw createSafeValidationError("Gardırop dikey bölücüleri birbiriyle çakışamaz.");
    if (endTenths > innerWidthTenths) throw createSafeValidationError("Gardırop dikey bölücüsü iç genişlik sınırını aşıyor.");

    const material = cabinetRequest.materials.find((entry) => entry.id === divider.materialId);
    if (!material) {
      throw createSafeValidationError(divider.id + " dikey bölücüsü için " + divider.materialId + " malzemesi katalogda bulunamadı.");
    }
    if (!material.thicknessesMm.includes(divider.thicknessMm)) {
      throw createSafeValidationError(divider.id + " dikey bölücüsü için " + material.name + " malzemesinde " + divider.thicknessMm + " mm kalınlık katalogda tanımlı değil.");
    }
    dividerIntervals.push({ start: offsetTenths, end: endTenths });
    previousEndTenths = endTenths;
  }

  const shelfIntervals: Array<{
    id: string;
    left: number;
    right: number;
    bottom: number;
    top: number;
    front: number;
    back: number;
  }> = [];

  for (const shelf of shelves) {
    const left = toTenthsMm(shelf.leftOffsetMm, "Gardırop raf sol ofseti");
    const right = toTenthsMm(shelf.rightOffsetMm, "Gardırop raf sağ ofseti");
    const bottom = toTenthsMm(shelf.heightFromInnerBottomMm, "Gardırop raf alt yüzey kotu");
    const thickness = toTenthsMm(shelf.thicknessMm, "Gardırop raf kalınlığı");
    const front = toTenthsMm(shelf.frontOffsetMm, "Gardırop raf ön ofseti");
    const depth = toTenthsMm(shelf.depthMm, "Gardırop raf derinliği");
    const top = bottom + thickness;
    const back = front + depth;

    if (right <= left) throw createSafeValidationError(shelf.id + " rafının sağ ofseti sol ofsetinden büyük olmalıdır.");
    if (thickness <= 0 || depth <= 0) {
      throw createSafeValidationError(shelf.id + " raf kalınlığı ve derinliği 0.1 mm hassasiyetinde pozitif kalmalıdır.");
    }
    if (!Number.isSafeInteger(top) || !Number.isSafeInteger(back)) {
      throw createSafeValidationError(shelf.id + " raf yerleşimi güvenli mm aralığını aşıyor.");
    }
    if (right > innerWidthTenths) throw createSafeValidationError(shelf.id + " rafı gardırop iç genişlik sınırını aşıyor.");
    if (top > innerHeightTenths) throw createSafeValidationError(shelf.id + " rafı gardırop net iç yüksekliğini aşıyor.");
    if (back > innerDepthTenths) throw createSafeValidationError(shelf.id + " rafı gardırop iç derinlik sınırını aşıyor.");

    for (const divider of dividerIntervals) {
      if (left < divider.end && right > divider.start) {
        throw createSafeValidationError(shelf.id + " rafı dikey bölücü alanına giremez; raf bir bölmenin içinde kalmalıdır.");
      }
    }

    for (const previous of shelfIntervals) {
      const overlapsX = left < previous.right && right > previous.left;
      const overlapsY = bottom < previous.top && top > previous.bottom;
      const overlapsZ = front < previous.back && back > previous.front;
      if (overlapsX && overlapsY && overlapsZ) {
        throw createSafeValidationError(shelf.id + " rafı " + previous.id + " rafıyla çakışamaz.");
      }
    }

    const material = cabinetRequest.materials.find((entry) => entry.id === shelf.materialId);
    if (!material) {
      throw createSafeValidationError(shelf.id + " rafı için " + shelf.materialId + " malzemesi katalogda bulunamadı.");
    }
    if (!material.thicknessesMm.includes(shelf.thicknessMm)) {
      throw createSafeValidationError(shelf.id + " rafı için " + material.name + " malzemesinde " + shelf.thicknessMm + " mm kalınlık katalogda tanımlı değil.");
    }

    shelfIntervals.push({ id: shelf.id, left, right, bottom, top, front, back });
  }

  const request: WardrobeConstructionRequest = {
    schemaVersion: 1,
    family: "wardrobe",
    furniture: cabinetRequest.furniture,
    profile: cabinetRequest.profile,
    materials: cabinetRequest.materials,
    ...(cabinetRequest.panelMaterialOverrides === undefined ? {} : { panelMaterialOverrides: cabinetRequest.panelMaterialOverrides }),
    verticalDividers: dividers,
    ...(root.shelves === undefined ? {} : { shelves })
  };
  return { request, baseResult, innerDimensionsMm, shelves };
}

/** Explicit wardrobe carcass, dividers and optional shelves; no rail, hinge or CNC defaults are inferred. */
export function validateWardrobeConstructionRequest(value: unknown): WardrobeConstructionRequest {
  try {
    return resolveWardrobeInput(value).request;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Gardırop konstrüksiyon isteği güvenli biçimde incelenemedi.");
  }
}

/** Calculates the carcass, full-cavity dividers and explicitly positioned shelf panels. */
export function calculateWardrobeConstruction(value: unknown): WardrobeConstructionResult {
  try {
    return calculateWardrobeConstructionInternal(value);
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Gardırop konstrüksiyonu güvenli biçimde incelenemedi.");
  }
}

function calculateWardrobeConstructionInternal(value: unknown): WardrobeConstructionResult {
  const { request, baseResult, innerDimensionsMm, shelves } = resolveWardrobeInput(value);
  const dividerParts: WardrobeDividerPart[] = request.verticalDividers.map((divider) => {
    const material = request.materials.find((entry) => entry.id === divider.materialId);
    if (!material) throw createSafeValidationError("Doğrulanmış dikey bölücü malzemesi katalogda bulunamadı.");
    return {
      id: request.furniture.id + "-vertical-divider-" + divider.id,
      furnitureId: request.furniture.id,
      name: "Dikey Bölücü " + divider.id,
      width: baseResult.innerDimensionsMm.depth,
      length: innerDimensionsMm.height,
      thickness: divider.thicknessMm,
      quantity: 1,
      material: material.name.trim(),
      materialId: divider.materialId,
      edgeBanding: { ...divider.edgeBanding },
      offsetFromInnerLeftMm: divider.offsetFromInnerLeftMm,
      grainDirection: divider.grainDirection
    };
  });
  const shelfParts: WardrobeShelfPart[] = shelves.map((shelf) => {
    const material = request.materials.find((entry) => entry.id === shelf.materialId);
    if (!material) throw createSafeValidationError("Doğrulanmış gardırop raf malzemesi katalogda bulunamadı.");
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
  return {
    family: "wardrobe",
    innerDimensionsMm: { ...innerDimensionsMm },
    parts: [...baseResult.parts, ...dividerParts, ...shelfParts]
  };
}
