/**
 * Shared domain contract for independent material assignments on cabinet body panels.
 *
 * This module deliberately lives outside frontend/ so the production domain can
 * evolve without colliding with the separately-owned frontend redesign.
 * All thickness values are millimetres and must be explicitly present in the
 * selected material catalogue entry.
 */

import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import { copyDenseDataRecordList } from "./descriptorSafeInput.ts";

export const BODY_PANEL_GROUPS = [
  "leftSide",
  "rightSide",
  "top",
  "bottom",
  "shelf",
  "back",
  "door"
] as const;

export type BodyPanelGroup = (typeof BODY_PANEL_GROUPS)[number];

export type BodyPanelMaterialOverrides = Partial<Record<BodyPanelGroup, string>>;

export interface BodyPanelMaterialCatalogEntry {
  id: string;
  name: string;
  category: "panel";
  /** Optional human-readable decor label; no colour or supplier standard is inferred. */
  decor?: string;
  thicknessesMm: readonly number[];
  unit: "mm";
}

export interface BodyPanelMaterialPart {
  id: string;
  group: BodyPanelGroup;
  thicknessMm: number;
  material: string;
  materialId?: string;
}

const materialIdPattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const bodyPanelMaterialCatalogKeys = new Set(["id", "name", "category", "decor", "thicknessesMm", "unit"]);
const maxBodyPanelMaterialCatalogEntries = 10_000;
const maxBodyPanelThicknessEntries = 10_000;

const partKeyToGroup: Readonly<Record<string, BodyPanelGroup>> = {
  "left-side": "leftSide",
  "right-side": "rightSide",
  top: "top",
  bottom: "bottom",
  shelf: "shelf",
  back: "back",
  door: "door"
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBodyPanelGroup(value: string): value is BodyPanelGroup {
  return (BODY_PANEL_GROUPS as readonly string[]).includes(value);
}

function isMaterialId(value: unknown): value is string {
  return typeof value === "string" && value.trim() === value && materialIdPattern.test(value);
}

/**
 * Maps the stable part-key suffixes currently emitted by the cabinet
 * construction engine to the shared domain group names. Unknown parts are
 * intentionally not guessed.
 */
export function getBodyPanelGroupFromPartId(
  furnitureId: string,
  partId: string
): BodyPanelGroup | null {
  if (
    typeof furnitureId !== "string" ||
    furnitureId.trim() === "" ||
    typeof partId !== "string" ||
    !partId.startsWith(`${furnitureId}-`)
  ) {
    return null;
  }

  const partKey = partId.slice(furnitureId.length + 1);
  return partKeyToGroup[partKey] ?? null;
}

/** Missing data is valid for legacy project files; malformed supplied data is not. */
function inspectBodyPanelInput<T>(read: () => T, label: string): T {
  try {
    return read();
  } catch {
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function copyBodyPanelMaterialOverrideRecord(value: unknown): Record<string, unknown> {
  const label = "Gövde panel malzeme atamaları";
  if (
    typeof value !== "object" ||
    value === null ||
    inspectBodyPanelInput(() => Array.isArray(value), label)
  ) {
    throw createSafeValidationError(label + " bir nesne olmalıdır.");
  }

  const prototype = inspectBodyPanelInput(() => Object.getPrototypeOf(value), label);
  if (prototype !== Object.prototype && prototype !== null) {
    throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
  }

  const copied = Object.create(null) as Record<string, unknown>;
  const keys = inspectBodyPanelInput(() => Reflect.ownKeys(value), label);
  for (const key of keys) {
    if (typeof key !== "string") {
      throw createSafeValidationError(label + " sembol anahtarı içeremez.");
    }
    if (!isBodyPanelGroup(key)) {
      throw createSafeValidationError(`Desteklenmeyen gövde panel grubu: ${key}.`);
    }

    const descriptor = inspectBodyPanelInput(
      () => Object.getOwnPropertyDescriptor(value, key),
      label
    );
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(label + " own enumerable data property içermelidir.");
    }

    Object.defineProperty(copied, key, {
      value: descriptor.value,
      enumerable: true,
      configurable: true,
      writable: true
    });
  }

  return copied;
}

function copyDenseBodyPanelThicknesses(value: unknown, materialId: string): number[] {
  const label = materialId + " panel kalınlıkları";
  if (!inspectBodyPanelInput(() => Array.isArray(value), label)) {
    throw createSafeValidationError(label + " bir liste olmalıdır.");
  }

  const input = value as unknown[];
  if (inspectBodyPanelInput(() => Object.getPrototypeOf(input), label) !== Array.prototype) {
    throw createSafeValidationError(label + " standart bir liste olmalıdır.");
  }

  const lengthDescriptor = inspectBodyPanelInput(
    () => Object.getOwnPropertyDescriptor(input, "length"),
    label
  );
  if (
    !lengthDescriptor ||
    !("value" in lengthDescriptor) ||
    typeof lengthDescriptor.value !== "number" ||
    !Number.isSafeInteger(lengthDescriptor.value) ||
    lengthDescriptor.value < 0 ||
    lengthDescriptor.value > maxBodyPanelThicknessEntries
  ) {
    throw createSafeValidationError(label + " en fazla 10.000 kayıt içerebilir.");
  }

  const length = lengthDescriptor.value;
  const keys = inspectBodyPanelInput(() => Reflect.ownKeys(input), label);
  if (keys.length !== length + 1) {
    throw createSafeValidationError(label + " yoğun ve ek özelliksiz olmalıdır.");
  }
  for (const key of keys) {
    if (key === "length") continue;
    if (
      typeof key !== "string" ||
      !/^(0|[1-9]\d*)$/.test(key) ||
      Number(key) >= length
    ) {
      throw createSafeValidationError(label + " yalnızca sıralı indeks içermelidir.");
    }
  }

  const copied: number[] = [];
  const seen = new Set<number>();
  for (let index = 0; index < length; index += 1) {
    const descriptor = inspectBodyPanelInput(
      () => Object.getOwnPropertyDescriptor(input, String(index)),
      label
    );
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(label + " own enumerable data property içermelidir.");
    }

    const thickness = descriptor.value;
    if (typeof thickness !== "number" || !Number.isFinite(thickness) || thickness <= 0) {
      throw createSafeValidationError(label + " sıfırdan büyük ve sonlu mm değerleri olmalıdır.");
    }
    if (seen.has(thickness)) {
      throw createSafeValidationError(materialId + " için yinelenen panel kalınlığı bulundu.");
    }
    seen.add(thickness);
    copied.push(thickness);
  }

  return copied;
}

/** Missing data is valid for legacy project files; malformed supplied data is not. */
export function validateBodyPanelMaterialOverrides(
  value: unknown
): BodyPanelMaterialOverrides {
  if (value === undefined) return {};
  const entries = copyBodyPanelMaterialOverrideRecord(value);

  const normalized: BodyPanelMaterialOverrides = {};
  for (const [group, materialId] of Object.entries(entries)) {
    if (!isBodyPanelGroup(group)) {
      throw createSafeValidationError(`Desteklenmeyen gövde panel grubu: ${group}.`);
    }
    if (!isMaterialId(materialId)) {
      throw createSafeValidationError(`${group} panel grubu için malzeme kimliği geçersiz.`);
    }
    normalized[group] = materialId;
  }

  return normalized;
}

function normalizeMaterialCatalog(
  value: unknown
): Map<string, { id: string; name: string; thicknessesMm: number[] }> {
  let entries: Record<string, unknown>[];
  try {
    entries = copyDenseDataRecordList(
      value,
      "Panel malzeme kataloğu",
      bodyPanelMaterialCatalogKeys,
      maxBodyPanelMaterialCatalogEntries
    );
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Panel malzeme kataloğu")) {
      throw error;
    }
    throw createSafeValidationError("Panel malzeme kataloğu güvenli biçimde incelenemedi.");
  }

  const catalog = new Map<string, { id: string; name: string; thicknessesMm: number[] }>();
  for (const [index, entry] of entries.entries()) {
    const id = entry.id;
    const name = entry.name;
    if (!isMaterialId(id)) {
      throw createSafeValidationError(`Panel malzeme kataloğunun ${index + 1}. kimliği geçersiz.`);
    }
    if (typeof name !== "string" || name.trim() === "") {
      throw createSafeValidationError(`${id} panel malzemesinin adı boş olamaz.`);
    }
    if (entry.category !== "panel" || entry.unit !== "mm") {
      throw createSafeValidationError(`${id} yalnızca mm birimli panel malzemesi olabilir.`);
    }
    if (entry.decor !== undefined && typeof entry.decor !== "string") {
      throw createSafeValidationError(`${id} dekor etiketi metin olmalıdır.`);
    }

    const thicknessesMm = copyDenseBodyPanelThicknesses(entry.thicknessesMm, id);
    if (thicknessesMm.length === 0) {
      throw createSafeValidationError(`${id} için en az bir panel kalınlığı tanımlanmalıdır.`);
    }

    if (catalog.has(id)) {
      throw createSafeValidationError(`Yinelenen panel malzeme kimliği: ${id}.`);
    }
    catalog.set(id, { id, name: name.trim(), thicknessesMm });
  }

  return catalog;
}

/**
 * Resolves body-panel overrides without inventing a default material or
 * thickness. A group override wins over the part's existing materialId;
 * otherwise an existing catalogue reference is retained. Legacy free-text
 * parts without a materialId pass through unchanged.
 */
export function resolveBodyPanelMaterialAssignments<T extends BodyPanelMaterialPart>(
  parts: readonly T[],
  overrides: unknown,
  materials: readonly BodyPanelMaterialCatalogEntry[]
): T[] {
  try {
    return resolveBodyPanelMaterialAssignmentsInternal(parts, overrides, materials);
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Gövde panel malzeme çözümlemesi güvenli biçimde incelenemedi.");
  }
}

function resolveBodyPanelMaterialAssignmentsInternal<T extends BodyPanelMaterialPart>(
  parts: readonly T[],
  overrides: unknown,
  materials: readonly BodyPanelMaterialCatalogEntry[]
): T[] {
  if (!Array.isArray(parts)) {
    throw createSafeValidationError("Gövde panel parçaları bir liste olmalıdır.");
  }

  const normalizedOverrides = validateBodyPanelMaterialOverrides(overrides);
  const catalog = normalizeMaterialCatalog(materials);

  for (const [group, materialId] of Object.entries(normalizedOverrides)) {
    if (!catalog.has(materialId)) {
      throw createSafeValidationError(
        `${group} panel grubu için ${materialId} malzeme kimliği katalogda bulunamadı.`
      );
    }
  }

  const seenPartIds = new Set<string>();

  return parts.map((part, index) => {
    if (!isRecord(part)) {
      throw createSafeValidationError(`Gövde panel parçalarının ${index + 1}. kaydı geçersiz.`);
    }
    if (typeof part.id !== "string" || part.id.trim() === "") {
      throw createSafeValidationError(`Gövde panel parçalarının ${index + 1}. kimliği eksik.`);
    }
    if (seenPartIds.has(part.id)) {
      throw createSafeValidationError(`Yinelenen gövde panel parça kimliği: ${part.id}.`);
    }
    seenPartIds.add(part.id);

    if (typeof part.group !== "string" || !isBodyPanelGroup(part.group)) {
      throw createSafeValidationError(`${part.id} için gövde panel grubu geçersiz.`);
    }
    if (
      typeof part.thicknessMm !== "number" ||
      !Number.isFinite(part.thicknessMm) ||
      part.thicknessMm <= 0
    ) {
      throw createSafeValidationError(`${part.id} kalınlığı pozitif ve sonlu bir mm değeri olmalıdır.`);
    }
    if (typeof part.material !== "string" || part.material.trim() === "") {
      throw createSafeValidationError(`${part.id} için legacy malzeme adı boş olamaz.`);
    }
    if (part.materialId !== undefined && !isMaterialId(part.materialId)) {
      throw createSafeValidationError(`${part.id} malzeme kimliği geçersiz.`);
    }

    const materialId = normalizedOverrides[part.group] ?? part.materialId;
    if (materialId === undefined) return { ...part } as unknown as T;

    const material = catalog.get(materialId);
    if (!material) {
      throw createSafeValidationError(`${part.id} için ${materialId} malzeme kimliği katalogda bulunamadı.`);
    }
    if (!material.thicknessesMm.includes(part.thicknessMm)) {
      throw createSafeValidationError(
        `${part.id}: ${material.name} için ${part.thicknessMm} mm kalınlık katalogda tanımlı değil.`
      );
    }

    return {
      ...part,
      material: material.name,
      materialId
    } as T;
  });
}


/** Minimal shape of the existing production Part rows; no frontend type import is required. */
export interface CabinetBodyPanelPartLike {
  id: string;
  furnitureId: string;
  thickness: number;
  material: string;
  materialId?: string;
}

/**
 * Applies the shared body-panel material contract to known cabinet Part rows.
 *
 * Stable part IDs are mapped explicitly. Unknown rows and rows belonging to
 * other furniture instances pass through unchanged; no drawer/hardware/CNC
 * part is guessed to be a carcass panel. Original Part fields and mm thickness
 * values are preserved.
 */
export function resolveCabinetBodyPanelParts<T extends CabinetBodyPanelPartLike>(
  furnitureId: string,
  parts: readonly T[],
  overrides: unknown,
  materials: readonly BodyPanelMaterialCatalogEntry[]
): T[] {
  try {
    return resolveCabinetBodyPanelPartsInternal(furnitureId, parts, overrides, materials);
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError("Gövde panel parça çözümlemesi güvenli biçimde incelenemedi.");
  }
}

function resolveCabinetBodyPanelPartsInternal<T extends CabinetBodyPanelPartLike>(
  furnitureId: string,
  parts: readonly T[],
  overrides: unknown,
  materials: readonly BodyPanelMaterialCatalogEntry[]
): T[] {
  if (typeof furnitureId !== "string" || furnitureId.trim() === "" || furnitureId.trim() !== furnitureId) {
    throw createSafeValidationError("Gövde panel malzeme çözümlemesi için geçerli mobilya kimliği gereklidir.");
  }
  if (!Array.isArray(parts)) {
    throw createSafeValidationError("Gövde panel parçaları bir liste olmalıdır.");
  }

  const recognized: Array<{ index: number; part: T; group: BodyPanelGroup }> = [];
  for (const [index, part] of parts.entries()) {
    if (typeof part !== "object" || part === null || Array.isArray(part)) {
      throw createSafeValidationError(`Gövde panel parçalarının ${index + 1}. kaydı geçersiz.`);
    }
    const record = part as unknown as Record<string, unknown>;
    if (
      typeof record.furnitureId !== "string" ||
      record.furnitureId.trim() === "" ||
      typeof record.id !== "string" ||
      record.id.trim() === ""
    ) {
      throw createSafeValidationError(`Gövde panel parçalarının ${index + 1}. mobilya/parça kimliği eksik.`);
    }
    if (record.furnitureId !== furnitureId) continue;

    const group = getBodyPanelGroupFromPartId(furnitureId, record.id);
    if (group === null) continue;
    recognized.push({ index, part, group });
  }

  const resolved = resolveBodyPanelMaterialAssignments(
    recognized.map(({ part, group }) => ({
      id: part.id,
      group,
      thicknessMm: part.thickness,
      material: part.material,
      ...(part.materialId === undefined ? {} : { materialId: part.materialId })
    })),
    overrides,
    materials
  );

  const assignments = new Map(
    recognized.map(({ index }, resolvedIndex) => {
      const part = resolved[resolvedIndex];
      return [
        index,
        {
          material: part.material,
          ...(part.materialId === undefined ? {} : { materialId: part.materialId })
        }
      ] as const;
    })
  );

  return parts.map((part, index) => {
    const assignment = assignments.get(index);
    if (!assignment) return part;
    return {
      ...part,
      material: assignment.material,
      ...(assignment.materialId === undefined ? {} : { materialId: assignment.materialId })
    };
  });
}
