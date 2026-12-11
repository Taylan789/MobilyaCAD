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
const maxBodyPanelPartEntries = 10_000;

const partKeyToGroup: ReadonlyMap<string, BodyPanelGroup> = new Map([
  ["left-side", "leftSide"],
  ["right-side", "rightSide"],
  ["top", "top"],
  ["bottom", "bottom"],
  ["shelf", "shelf"],
  ["back", "back"],
  ["door", "door"]
]);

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
  return partKeyToGroup.get(partKey) ?? null;
}

/** Missing data is valid for legacy project files; malformed supplied data is not. */
function inspectBodyPanelInput<T>(read: () => T, label: string): T {
  try {
    return read();
  } catch {
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

/**
 * Descriptor-copies a bounded dense list of part records (any string keys)
 * before any field is read, so accessor getters never execute and only the
 * copies flow downstream (DOM-414..420 pattern). Opaque reflection failures
 * surface only the entry's registered generic diagnostic.
 */
function copyDenseBodyPanelPartRecords(
  value: unknown,
  genericMessage: string
): Record<string, unknown>[] {
  const label = "Gövde panel parçaları";
  try {
    if (!Array.isArray(value)) {
      throw createSafeValidationError(label + " bir liste olmalıdır.");
    }
    if (Object.getPrototypeOf(value) !== Array.prototype) {
      throw createSafeValidationError(label + " standart bir liste olmalıdır.");
    }

    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
    if (
      typeof length !== "number" ||
      !Number.isSafeInteger(length) ||
      length < 0 ||
      length > maxBodyPanelPartEntries
    ) {
      throw createSafeValidationError(
        label + " liste olmalı ve " + maxBodyPanelPartEntries + " satırı aşmamalıdır."
      );
    }

    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1) {
      throw createSafeValidationError(label + " dizileri yoğun ve ek özelliksiz olmalıdır.");
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (
        typeof key !== "string" ||
        !/^(0|[1-9]\d*)$/.test(key) ||
        Number(key) >= length
      ) {
        throw createSafeValidationError(label + " dizileri yalnızca sıralı indeks içermelidir.");
      }
    }

    const copied: Record<string, unknown>[] = [];
    for (let index = 0; index < length; index += 1) {
      const rowDescriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!rowDescriptor || !rowDescriptor.enumerable || !("value" in rowDescriptor)) {
        throw createSafeValidationError(label + " dizileri own enumerable data property içermelidir.");
      }

      const row = rowDescriptor.value;
      if (typeof row !== "object" || row === null || Array.isArray(row)) {
        throw createSafeValidationError(label + " satırları düz JSON nesnesi olmalıdır.");
      }
      const rowPrototype = Object.getPrototypeOf(row);
      if (rowPrototype !== Object.prototype && rowPrototype !== null) {
        throw createSafeValidationError(label + " satırları düz JSON nesnesi olmalıdır.");
      }

      const rowCopy = Object.create(null) as Record<string, unknown>;
      for (const key of Reflect.ownKeys(row)) {
        if (typeof key !== "string") {
          throw createSafeValidationError(label + " satırları sembol anahtarı içeremez.");
        }
        const descriptor = Object.getOwnPropertyDescriptor(row, key);
        if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
          throw createSafeValidationError(label + " satırları own enumerable data property içermelidir.");
        }
        Object.defineProperty(rowCopy, key, {
          value: descriptor.value,
          enumerable: true,
          configurable: true,
          writable: true
        });
      }
      copied.push(rowCopy);
    }

    return copied;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(genericMessage);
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
  const copiedParts = copyDenseBodyPanelPartRecords(
    parts,
    "Gövde panel malzeme çözümlemesi güvenli biçimde incelenemedi."
  );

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

  return copiedParts.map((part, index) => {
    const id = part.id;
    if (typeof id !== "string" || id.trim() === "") {
      throw createSafeValidationError(`Gövde panel parçalarının ${index + 1}. kimliği eksik.`);
    }
    if (seenPartIds.has(id)) {
      throw createSafeValidationError(`Yinelenen gövde panel parça kimliği: ${id}.`);
    }
    seenPartIds.add(id);

    const group = part.group;
    if (typeof group !== "string" || !isBodyPanelGroup(group)) {
      throw createSafeValidationError(`${id} için gövde panel grubu geçersiz.`);
    }
    const thicknessMm = part.thicknessMm;
    if (
      typeof thicknessMm !== "number" ||
      !Number.isFinite(thicknessMm) ||
      thicknessMm <= 0
    ) {
      throw createSafeValidationError(`${id} kalınlığı pozitif ve sonlu bir mm değeri olmalıdır.`);
    }
    const materialLabel = part.material;
    if (typeof materialLabel !== "string" || materialLabel.trim() === "") {
      throw createSafeValidationError(`${id} için legacy malzeme adı boş olamaz.`);
    }
    const existingMaterialId = part.materialId;
    if (existingMaterialId !== undefined && !isMaterialId(existingMaterialId)) {
      throw createSafeValidationError(`${id} malzeme kimliği geçersiz.`);
    }

    const materialId = normalizedOverrides[group] ?? existingMaterialId;
    if (materialId === undefined) return { ...part } as unknown as T;

    const material = catalog.get(materialId);
    if (!material) {
      throw createSafeValidationError(`${id} için ${materialId} malzeme kimliği katalogda bulunamadı.`);
    }
    if (!material.thicknessesMm.includes(thicknessMm)) {
      throw createSafeValidationError(
        `${id}: ${material.name} için ${thicknessMm} mm kalınlık katalogda tanımlı değil.`
      );
    }

    return {
      ...part,
      material: material.name,
      materialId
    } as unknown as T;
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
  const copiedParts = copyDenseBodyPanelPartRecords(
    parts,
    "Gövde panel parça çözümlemesi güvenli biçimde incelenemedi."
  );

  const recognized: Array<{ index: number; part: Record<string, unknown>; group: BodyPanelGroup }> = [];
  for (const [index, record] of copiedParts.entries()) {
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
    recognized.push({ index, part: record, group });
  }

  const resolved = resolveBodyPanelMaterialAssignments(
    recognized.map(({ part, group }) => ({
      id: part.id as string,
      group,
      thicknessMm: part.thickness as number,
      material: part.material as string,
      ...(part.materialId === undefined ? {} : { materialId: part.materialId as string })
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

  return copiedParts.map((part, index) => {
    const assignment = assignments.get(index);
    if (!assignment) return { ...part } as unknown as T;
    return {
      ...part,
      material: assignment.material,
      ...(assignment.materialId === undefined ? {} : { materialId: assignment.materialId })
    } as unknown as T;
  });
}
