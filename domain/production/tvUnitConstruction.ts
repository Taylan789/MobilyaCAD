import { copyDenseDataRecordList } from "./descriptorSafeInput.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import { BODY_PANEL_GROUPS } from "./bodyPanelMaterials.ts";
import {
  calculateCabinetConstruction,
  validateCabinetConstructionRequest
} from "./cabinetConstruction.ts";
import type {
  CabinetConstructionPart,
  CabinetConstructionRequest,
  CabinetConstructionResult,
  EdgeBandingEdges
} from "./cabinetConstruction.ts";

const EDGE_KEYS = ["top", "bottom", "left", "right"] as const;
const ROOT_KEYS = [
  "schemaVersion",
  "family",
  "mounting",
  "furniture",
  "profile",
  "materials",
  "panelMaterialOverrides",
  "verticalDividers",
  "shelves"
] as const;
const MATERIAL_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const SHELF_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const DIVIDER_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const MAX_TV_UNIT_VERTICAL_DIVIDERS = 100;
const MAX_TV_UNIT_SHELVES = 500;
const ROOT_KEY_SET = new Set<string>(ROOT_KEYS);
const EDGE_KEY_SET = new Set<string>(EDGE_KEYS);
const PROFILE_KEY_SET = new Set<string>([
  "panelThicknessMm",
  "panelThicknessMmByGroup",
  "carcassStyle",
  "backPanel",
  "shelfCount",
  "doors",
  "edgeBandingByGroup"
]);
const GROUP_KEY_SET = new Set<string>(BODY_PANEL_GROUPS);
const SHELF_KEYS = new Set([
  "id", "leftOffsetMm", "rightOffsetMm", "heightFromInnerBottomMm",
  "frontOffsetMm", "depthMm", "thicknessMm", "materialId", "edgeBanding", "grainDirection"
]);
const DIVIDER_KEYS = new Set([
  "id", "leftOffsetMm", "bottomOffsetMm", "heightMm", "frontOffsetMm",
  "depthMm", "thicknessMm", "materialId", "edgeBanding", "grainDirection"
]);

export type TvUnitGrainDirection = "width" | "length" | "none";

export interface TvUnitShelfSpec {
  id: string;
  /** Left edge from the inside face of the left side panel, in mm. */
  leftOffsetMm: number;
  /** Right edge from the inside face of the left side panel, in mm. */
  rightOffsetMm: number;
  /** Bottom face from the clear inside bottom reference, in mm. */
  heightFromInnerBottomMm: number;
  /** Front edge from the inside front reference plane, in mm. */
  frontOffsetMm: number;
  depthMm: number;
  thicknessMm: number;
  materialId: string;
  edgeBanding: EdgeBandingEdges;
  grainDirection: TvUnitGrainDirection;
}

export interface TvUnitVerticalDividerSpec {
  id: string;
  /** Left face from the inside face of the left side panel, in mm. */
  leftOffsetMm: number;
  /** Bottom face from the clear inside bottom reference, in mm. */
  bottomOffsetMm: number;
  /** Explicit panel height in mm; no full-height assumption is inferred. */
  heightMm: number;
  /** Front edge from the inside front reference plane, in mm. */
  frontOffsetMm: number;
  /** Explicit panel depth in mm. */
  depthMm: number;
  thicknessMm: number;
  materialId: string;
  edgeBanding: EdgeBandingEdges;
  grainDirection: TvUnitGrainDirection;
}

export interface TvUnitConstructionRequest {
  schemaVersion: 1;
  family: "tv-unit";
  mounting: "floor-standing";
  furniture: unknown;
  profile: unknown;
  materials: unknown;
  panelMaterialOverrides?: unknown;
  /** Optional explicit vertical panels; omitted or [] preserves existing behavior. */
  verticalDividers?: readonly TvUnitVerticalDividerSpec[];
  /** Optional explicit shelf placements; omitted or [] preserves cabinet shelfCount behavior. */
  shelves?: readonly TvUnitShelfSpec[];
}

export interface TvUnitShelfPart extends CabinetConstructionPart {
  leftOffsetMm: number;
  rightOffsetMm: number;
  heightFromInnerBottomMm: number;
  frontOffsetMm: number;
  grainDirection: TvUnitGrainDirection;
}

export interface TvUnitVerticalDividerPart extends CabinetConstructionPart {
  leftOffsetMm: number;
  bottomOffsetMm: number;
  heightMm: number;
  frontOffsetMm: number;
  depthMm: number;
  grainDirection: TvUnitGrainDirection;
}

export type TvUnitConstructionPart =
  | CabinetConstructionPart
  | TvUnitShelfPart
  | TvUnitVerticalDividerPart;

export interface TvUnitConstructionResult {
  family: "tv-unit";
  mounting: "floor-standing";
  innerDimensionsMm: CabinetConstructionResult["innerDimensionsMm"];
  parts: TvUnitConstructionPart[];
}

interface ResolvedTvUnitInput {
  cabinetRequest: CabinetConstructionRequest;
  baseResult: CabinetConstructionResult;
  innerDimensionsMm: CabinetConstructionResult["innerDimensionsMm"];
  verticalDividers: TvUnitVerticalDividerSpec[];
  shelves: TvUnitShelfSpec[];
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
    if (error instanceof Error && safeThrownMessage(error, "") !== "") throw error;
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function copyTvUnitRecordList(
  value: unknown,
  label: string,
  allowedKeys: ReadonlySet<string>,
  maximum: number
): Record<string, unknown>[] {
  try {
    return copyDenseDataRecordList(value, label, allowedKeys, maximum);
  } catch (error) {
    if (error instanceof Error && safeThrownMessage(error, "") !== "") throw error;
    if (error instanceof Error && error.message.startsWith(label)) {
      throw createSafeValidationError(error.message);
    }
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
  const source = copyPlainDataRecord(value, label + " kenar bantlama ayarları", EDGE_KEY_SET);
  const result = {} as EdgeBandingEdges;
  for (const edge of EDGE_KEYS) {
    if (typeof source[edge] !== "boolean") {
      throw createSafeValidationError(label + " " + edge + " kenar bantlama değeri boolean olmalıdır.");
    }
    result[edge] = source[edge] as boolean;
  }
  return result;
}

function validateShelf(value: unknown, index: number): TvUnitShelfSpec {
  const shelf = requireRecord(value, "TV ünitesi rafının " + (index + 1) + ". kaydı");
  const allowedKeys = [
    "id", "leftOffsetMm", "rightOffsetMm", "heightFromInnerBottomMm",
    "frontOffsetMm", "depthMm", "thicknessMm", "materialId", "edgeBanding", "grainDirection"
  ];
  for (const key of Object.keys(shelf)) {
    if (!allowedKeys.includes(key)) {
      throw createSafeValidationError("TV ünitesi rafında desteklenmeyen alan: " + key + ".");
    }
  }

  const id = requireIdentifier(shelf.id, "TV ünitesi raf kimliği");
  if (!SHELF_ID_PATTERN.test(id)) {
    throw createSafeValidationError("TV ünitesi raf kimliği yalnızca küçük harf, rakam, nokta, alt çizgi ve tire içerebilir.");
  }
  const materialId = requireIdentifier(shelf.materialId, "TV ünitesi raf malzeme kimliği");
  if (!MATERIAL_ID_PATTERN.test(materialId)) {
    throw createSafeValidationError("TV ünitesi raf malzeme kimliği geçersiz.");
  }
  if (
    shelf.grainDirection !== "width" &&
    shelf.grainDirection !== "length" &&
    shelf.grainDirection !== "none"
  ) {
    throw createSafeValidationError("TV ünitesi raf damar yönü width, length veya none olmalıdır.");
  }

  return {
    id,
    leftOffsetMm: toTenthsMm(
      requireNonNegativeMm(shelf.leftOffsetMm, "TV ünitesi raf sol ofseti"),
      "TV ünitesi raf sol ofseti"
    ) / 10,
    rightOffsetMm: toTenthsMm(
      requirePositiveMm(shelf.rightOffsetMm, "TV ünitesi raf sağ ofseti"),
      "TV ünitesi raf sağ ofseti"
    ) / 10,
    heightFromInnerBottomMm: toTenthsMm(
      requireNonNegativeMm(shelf.heightFromInnerBottomMm, "TV ünitesi raf alt yüzey kotu"),
      "TV ünitesi raf alt yüzey kotu"
    ) / 10,
    frontOffsetMm: toTenthsMm(
      requireNonNegativeMm(shelf.frontOffsetMm, "TV ünitesi raf ön ofseti"),
      "TV ünitesi raf ön ofseti"
    ) / 10,
    depthMm: toTenthsMm(
      requirePositiveMm(shelf.depthMm, "TV ünitesi raf derinliği"),
      "TV ünitesi raf derinliği"
    ) / 10,
    thicknessMm: toTenthsMm(
      requirePositiveMm(shelf.thicknessMm, "TV ünitesi raf kalınlığı"),
      "TV ünitesi raf kalınlığı"
    ) / 10,
    materialId,
    edgeBanding: validateEdgeBanding(shelf.edgeBanding, "TV ünitesi rafı " + id),
    grainDirection: shelf.grainDirection
  };
}

function validateVerticalDivider(value: unknown, index: number): TvUnitVerticalDividerSpec {
  const divider = requireRecord(value, "TV ünitesi dikey bölücüsünün " + (index + 1) + ". kaydı");
  const allowedKeys = [
    "id", "leftOffsetMm", "bottomOffsetMm", "heightMm", "frontOffsetMm",
    "depthMm", "thicknessMm", "materialId", "edgeBanding", "grainDirection"
  ];
  for (const key of Object.keys(divider)) {
    if (!allowedKeys.includes(key)) {
      throw createSafeValidationError("TV ünitesi dikey bölücüsünde desteklenmeyen alan: " + key + ".");
    }
  }

  const id = requireIdentifier(divider.id, "TV ünitesi dikey bölücü kimliği");
  if (!DIVIDER_ID_PATTERN.test(id)) {
    throw createSafeValidationError("TV ünitesi dikey bölücü kimliği yalnızca küçük harf, rakam, nokta, alt çizgi ve tire içerebilir.");
  }
  const materialId = requireIdentifier(divider.materialId, "TV ünitesi dikey bölücü malzeme kimliği");
  if (!MATERIAL_ID_PATTERN.test(materialId)) {
    throw createSafeValidationError("TV ünitesi dikey bölücü malzeme kimliği geçersiz.");
  }
  if (
    divider.grainDirection !== "width" &&
    divider.grainDirection !== "length" &&
    divider.grainDirection !== "none"
  ) {
    throw createSafeValidationError("TV ünitesi dikey bölücü damar yönü width, length veya none olmalıdır.");
  }

  return {
    id,
    leftOffsetMm: toTenthsMm(
      requireNonNegativeMm(divider.leftOffsetMm, "TV ünitesi dikey bölücü sol ofseti"),
      "TV ünitesi dikey bölücü sol ofseti"
    ) / 10,
    bottomOffsetMm: toTenthsMm(
      requireNonNegativeMm(divider.bottomOffsetMm, "TV ünitesi dikey bölücü alt ofseti"),
      "TV ünitesi dikey bölücü alt ofseti"
    ) / 10,
    heightMm: toTenthsMm(
      requirePositiveMm(divider.heightMm, "TV ünitesi dikey bölücü yüksekliği"),
      "TV ünitesi dikey bölücü yüksekliği"
    ) / 10,
    frontOffsetMm: toTenthsMm(
      requireNonNegativeMm(divider.frontOffsetMm, "TV ünitesi dikey bölücü ön ofseti"),
      "TV ünitesi dikey bölücü ön ofseti"
    ) / 10,
    depthMm: toTenthsMm(
      requirePositiveMm(divider.depthMm, "TV ünitesi dikey bölücü derinliği"),
      "TV ünitesi dikey bölücü derinliği"
    ) / 10,
    thicknessMm: toTenthsMm(
      requirePositiveMm(divider.thicknessMm, "TV ünitesi dikey bölücü kalınlığı"),
      "TV ünitesi dikey bölücü kalınlığı"
    ) / 10,
    materialId,
    edgeBanding: validateEdgeBanding(divider.edgeBanding, "TV ünitesi dikey bölücüsü " + id),
    grainDirection: divider.grainDirection
  };
}

function resolveTvUnitInput(value: unknown): ResolvedTvUnitInput {
  const root = copyPlainDataRecord(value, "TV ünitesi isteği", ROOT_KEY_SET);
  if (root.schemaVersion !== 1) {
    throw createSafeValidationError("Desteklenmeyen TV ünitesi konstrüksiyon şema sürümü.");
  }
  if (root.family !== "tv-unit") {
    throw createSafeValidationError("TV ünitesi family alanı tv-unit olmalıdır.");
  }
  if (root.mounting !== "floor-standing") {
    throw createSafeValidationError("TV ünitesi v1 yalnızca floor-standing gövdeyi destekler; duvar montajı için doğrulanmış bağlantı standardı gerekir.");
  }

  const rawDividerInput = root.verticalDividers === undefined ? [] : root.verticalDividers;
  if (!Array.isArray(rawDividerInput)) {
    throw createSafeValidationError("TV ünitesi dikey bölücüleri bir liste olmalıdır.");
  }
  const rawShelfInput = root.shelves === undefined ? [] : root.shelves;
  if (!Array.isArray(rawShelfInput)) {
    throw createSafeValidationError("TV ünitesi rafları bir liste olmalıdır.");
  }

  const profile = copyPlainDataRecord(
    root.profile,
    "TV ünitesi konstrüksiyon profili",
    PROFILE_KEY_SET,
    (key) => "TV ünitesi profilinde desteklenmeyen alan: " + key + "."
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
    ...(root.panelMaterialOverrides === undefined
      ? {}
      : { panelMaterialOverrides: root.panelMaterialOverrides })
  });

  const rawDividers = copyTvUnitRecordList(
    rawDividerInput,
    "TV ünitesi dikey bölücüleri",
    DIVIDER_KEYS,
    MAX_TV_UNIT_VERTICAL_DIVIDERS
  );
  const seenDividerIds = new Set<string>();
  const verticalDividers = rawDividers.map((entry, index) => {
    const divider = validateVerticalDivider(entry, index);
    if (seenDividerIds.has(divider.id)) {
      throw createSafeValidationError("TV ünitesi içinde yinelenen dikey bölücü kimliği: " + divider.id + ".");
    }
    seenDividerIds.add(divider.id);
    return divider;
  });

  const rawShelves = copyTvUnitRecordList(
    rawShelfInput,
    "TV ünitesi rafları",
    SHELF_KEYS,
    MAX_TV_UNIT_SHELVES
  );
  const seenShelfIds = new Set<string>();
  const shelves = rawShelves.map((entry, index) => {
    const shelf = validateShelf(entry, index);
    if (seenShelfIds.has(shelf.id)) {
      throw createSafeValidationError("TV ünitesi içinde yinelenen raf kimliği: " + shelf.id + ".");
    }
    seenShelfIds.add(shelf.id);
    return shelf;
  });

  if (verticalDividers.length > 0 && cabinetRequest.profile.shelfCount > 0) {
    throw createSafeValidationError("Dikey TV ünitesi bölücüleri tanımlandığında tam genişlik raf adedi sıfır olmalıdır.");
  }
  if (shelves.length > 0 && cabinetRequest.profile.shelfCount > 0) {
    throw createSafeValidationError("Açık ölçülü TV ünitesi rafları tanımlandığında tam genişlik raf adedi sıfır olmalıdır.");
  }

  const baseResult = calculateCabinetConstruction(cabinetRequest);
  const outerHeightTenths = toTenthsMm(
    cabinetRequest.furniture.heightMm,
    "TV ünitesi dış yüksekliği"
  );
  const topThicknessTenths = toTenthsMm(
    cabinetRequest.profile.panelThicknessMmByGroup?.top ?? cabinetRequest.profile.panelThicknessMm,
    "TV ünitesi üst panel kalınlığı"
  );
  const bottomThicknessTenths = toTenthsMm(
    cabinetRequest.profile.panelThicknessMmByGroup?.bottom ?? cabinetRequest.profile.panelThicknessMm,
    "TV ünitesi alt panel kalınlığı"
  );
  const innerHeightTenths = outerHeightTenths - topThicknessTenths - bottomThicknessTenths;
  if (!Number.isSafeInteger(innerHeightTenths) || innerHeightTenths <= 0) {
    throw createSafeValidationError("TV ünitesi net iç yüksekliği üst ve alt panel kalınlıklarından sonra pozitif kalmalıdır.");
  }
  const innerDimensionsMm = {
    ...baseResult.innerDimensionsMm,
    height: innerHeightTenths / 10
  };

  const innerWidthTenths = toTenthsMm(baseResult.innerDimensionsMm.width, "TV ünitesi iç genişliği");
  const innerDepthTenths = toTenthsMm(baseResult.innerDimensionsMm.depth, "TV ünitesi iç derinliği");
  const dividerIntervals: Array<{
    id: string;
    left: number;
    right: number;
    bottom: number;
    top: number;
    front: number;
    back: number;
  }> = [];

  for (const divider of verticalDividers) {
    const left = toTenthsMm(divider.leftOffsetMm, "TV ünitesi dikey bölücü sol ofseti");
    const thickness = toTenthsMm(divider.thicknessMm, "TV ünitesi dikey bölücü kalınlığı");
    const right = left + thickness;
    const bottom = toTenthsMm(divider.bottomOffsetMm, "TV ünitesi dikey bölücü alt ofseti");
    const height = toTenthsMm(divider.heightMm, "TV ünitesi dikey bölücü yüksekliği");
    const top = bottom + height;
    const front = toTenthsMm(divider.frontOffsetMm, "TV ünitesi dikey bölücü ön ofseti");
    const depth = toTenthsMm(divider.depthMm, "TV ünitesi dikey bölücü derinliği");
    const back = front + depth;

    if (
      !Number.isSafeInteger(right) ||
      !Number.isSafeInteger(top) ||
      !Number.isSafeInteger(back) ||
      thickness <= 0 ||
      height <= 0 ||
      depth <= 0
    ) {
      throw createSafeValidationError(divider.id + " dikey bölücüsü 0.1 mm hassasiyetinde güvenli ve pozitif ölçüler taşımalıdır.");
    }
    if (right > innerWidthTenths) {
      throw createSafeValidationError(divider.id + " dikey bölücüsü TV ünitesi iç genişlik sınırını aşıyor.");
    }
    if (top > innerHeightTenths) {
      throw createSafeValidationError(divider.id + " dikey bölücüsü TV ünitesi net iç yüksekliğini aşıyor.");
    }
    if (back > innerDepthTenths) {
      throw createSafeValidationError(divider.id + " dikey bölücüsü TV ünitesi iç derinlik sınırını aşıyor.");
    }

    for (const previous of dividerIntervals) {
      const overlapsX = left < previous.right && right > previous.left;
      const overlapsY = bottom < previous.top && top > previous.bottom;
      const overlapsZ = front < previous.back && back > previous.front;
      if (overlapsX && overlapsY && overlapsZ) {
        throw createSafeValidationError(divider.id + " dikey bölücüsü " + previous.id + " dikey bölücüsüyle hacimsel olarak çakışamaz.");
      }
    }

    const material = cabinetRequest.materials.find((entry) => entry.id === divider.materialId);
    if (!material) {
      throw createSafeValidationError(divider.id + " dikey bölücüsü için " + divider.materialId + " malzemesi katalogda bulunamadı.");
    }
    if (!material.thicknessesMm.includes(divider.thicknessMm)) {
      throw createSafeValidationError(
        divider.id + " dikey bölücüsü için " + material.name + " malzemesinde " +
        divider.thicknessMm + " mm kalınlık katalogda tanımlı değil."
      );
    }

    dividerIntervals.push({ id: divider.id, left, right, bottom, top, front, back });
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
    const left = toTenthsMm(shelf.leftOffsetMm, "TV ünitesi raf sol ofseti");
    const right = toTenthsMm(shelf.rightOffsetMm, "TV ünitesi raf sağ ofseti");
    const bottom = toTenthsMm(shelf.heightFromInnerBottomMm, "TV ünitesi raf alt yüzey kotu");
    const thickness = toTenthsMm(shelf.thicknessMm, "TV ünitesi raf kalınlığı");
    const front = toTenthsMm(shelf.frontOffsetMm, "TV ünitesi raf ön ofseti");
    const depth = toTenthsMm(shelf.depthMm, "TV ünitesi raf derinliği");
    const top = bottom + thickness;
    const back = front + depth;

    if (right <= left) {
      throw createSafeValidationError(shelf.id + " rafının sağ ofseti sol ofsetinden büyük olmalıdır.");
    }
    if (thickness <= 0 || depth <= 0) {
      throw createSafeValidationError(shelf.id + " raf kalınlığı ve derinliği 0.1 mm hassasiyetinde pozitif kalmalıdır.");
    }
    if (!Number.isSafeInteger(top) || !Number.isSafeInteger(back)) {
      throw createSafeValidationError(shelf.id + " raf yerleşimi güvenli mm aralığını aşıyor.");
    }
    if (right > innerWidthTenths) {
      throw createSafeValidationError(shelf.id + " rafı TV ünitesi iç genişlik sınırını aşıyor.");
    }
    if (top > innerHeightTenths) {
      throw createSafeValidationError(shelf.id + " rafı TV ünitesi net iç yüksekliğini aşıyor.");
    }
    if (back > innerDepthTenths) {
      throw createSafeValidationError(shelf.id + " rafı TV ünitesi iç derinlik sınırını aşıyor.");
    }

    for (const divider of dividerIntervals) {
      const overlapsX = left < divider.right && right > divider.left;
      const overlapsY = bottom < divider.top && top > divider.bottom;
      const overlapsZ = front < divider.back && back > divider.front;
      if (overlapsX && overlapsY && overlapsZ) {
        throw createSafeValidationError(shelf.id + " rafı " + divider.id + " dikey bölücüsüyle çakışamaz.");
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
      throw createSafeValidationError(
        shelf.id + " rafı için " + material.name + " malzemesinde " +
        shelf.thicknessMm + " mm kalınlık katalogda tanımlı değil."
      );
    }

    shelfIntervals.push({ id: shelf.id, left, right, bottom, top, front, back });
  }

  return { cabinetRequest, baseResult, innerDimensionsMm, verticalDividers, shelves };
}

/**
 * Calculates a floor-standing TV-unit carcass using the shared cabinet
 * geometry and material rules, plus explicitly positioned shelf panels.
 * Feet, plinths, wall anchors, loads, hardware and CNC remain outside v1.
 */
export function calculateTvUnitConstruction(
  value: unknown
): TvUnitConstructionResult {
  try {
    return calculateTvUnitConstructionInternal(value);
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("TV ünitesi konstrüksiyonu güvenli biçimde incelenemedi.");
  }
}

function calculateTvUnitConstructionInternal(
  value: unknown
): TvUnitConstructionResult {
  const { cabinetRequest, baseResult, innerDimensionsMm, verticalDividers, shelves } = resolveTvUnitInput(value);
  const dividerParts: TvUnitVerticalDividerPart[] = verticalDividers.map((divider) => {
    const material = cabinetRequest.materials.find((entry) => entry.id === divider.materialId);
    if (!material) {
      throw createSafeValidationError("Doğrulanmış TV ünitesi dikey bölücü malzemesi katalogda bulunamadı.");
    }
    return {
      id: cabinetRequest.furniture.id + "-vertical-divider-" + divider.id,
      furnitureId: cabinetRequest.furniture.id,
      name: "TV Ünitesi Dikey Bölücüsü " + divider.id,
      width: divider.depthMm,
      length: divider.heightMm,
      thickness: divider.thicknessMm,
      quantity: 1,
      material: material.name.trim(),
      materialId: divider.materialId,
      edgeBanding: { ...divider.edgeBanding },
      leftOffsetMm: divider.leftOffsetMm,
      bottomOffsetMm: divider.bottomOffsetMm,
      heightMm: divider.heightMm,
      frontOffsetMm: divider.frontOffsetMm,
      depthMm: divider.depthMm,
      grainDirection: divider.grainDirection
    };
  });
  const shelfParts: TvUnitShelfPart[] = shelves.map((shelf) => {
    const material = cabinetRequest.materials.find((entry) => entry.id === shelf.materialId);
    if (!material) {
      throw createSafeValidationError("Doğrulanmış TV ünitesi raf malzemesi katalogda bulunamadı.");
    }
    return {
      id: cabinetRequest.furniture.id + "-shelf-" + shelf.id,
      furnitureId: cabinetRequest.furniture.id,
      name: "TV Ünitesi Rafı " + shelf.id,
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
    family: "tv-unit",
    mounting: "floor-standing",
    innerDimensionsMm: { ...innerDimensionsMm },
    parts: [...baseResult.parts, ...dividerParts, ...shelfParts]
  };
}
