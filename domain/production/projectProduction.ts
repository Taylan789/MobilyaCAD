import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import { calculateCabinetConstruction } from "./cabinetConstruction.ts";
import { calculatePanelConstruction } from "./panelConstruction.ts";
import type { PanelConstructionPart, PanelConstructionResult } from "./panelConstruction.ts";
import { calculateBookshelfConstruction } from "./bookshelfConstruction.ts";
import type { BookshelfConstructionPart } from "./bookshelfConstruction.ts";
import { calculateTableConstruction } from "./tableConstruction.ts";
import { calculateWardrobeConstruction } from "./wardrobeConstruction.ts";
import { calculateTvUnitConstruction } from "./tvUnitConstruction.ts";
import type { TvUnitConstructionPart } from "./tvUnitConstruction.ts";
import type {
  CabinetConstructionPart,
  CabinetInnerDimensionsMm
} from "./cabinetConstruction.ts";
import { calculateDrawerBoxConstruction } from "./drawerBoxConstruction.ts";
import { calculatePanelCutoutGeometry } from "./panelCutoutGeometry.ts";
import { normalizeMaterialCatalogLabel } from "./materialIdentity.ts";
import type { PanelCutoutGeometryResult } from "./panelCutoutGeometry.ts";
import type { DrawerBoxConstructionPart } from "./drawerBoxConstruction.ts";
import type { TableConstructionPart, TableConstructionResult } from "./tableConstruction.ts";
import type { WardrobeConstructionPart } from "./wardrobeConstruction.ts";

const edgeBandingIdPattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const MAX_EDGE_BANDING_CATALOG_ENTRIES = 10000;
const EDGE_KEYS = ["top", "bottom", "left", "right"] as const;
export type ProjectEdgeBandingEdge = (typeof EDGE_KEYS)[number];

export interface CabinetProjectProductionRequest {
  schemaVersion: 1;
  furniture: readonly unknown[];
  /** Optional drawer-box requests, each attached to a furniture entry above. */
  drawerBoxes?: readonly unknown[];
  /** Optional explicit through-cutout geometry, attached to existing Part IDs. */
  panelCutouts?: readonly unknown[];
  /** Optional user-supplied hardware BOM rows; no specifications are inferred. */
  hardwareItems?: readonly unknown[];
  /** Optional explicit edge-band catalogue used to resolve assignment IDs; it carries no price or machine assumptions. */
  edgeBandingCatalog?: readonly unknown[];
  /** Optional one-resource-per-Part edge-band assignment; all banded edges on that Part share it. */
  edgeBandingAssignments?: readonly unknown[];
}

export type CabinetProjectFurnitureResult =
  | {
      furnitureId: string;
      /** Present for explicit non-table family requests; legacy family-less cabinet results omit it. */
      family?: "cabinet" | "bookshelf" | "wardrobe" | "tv-unit" | "bathroom-vanity";
      innerDimensionsMm: CabinetInnerDimensionsMm;
    }
  | {
      furnitureId: string;
      family: "table";
      overallDimensionsMm: TableConstructionResult["overallDimensionsMm"];
    }
  | {
      furnitureId: string;
      family: "panel";
      overallDimensionsMm: PanelConstructionResult["overallDimensionsMm"];
    };

export interface DrawerGroupProductionResult {
  furnitureId: string;
  drawerGroupId: string;
  innerWidthMm: number;
  bottomLengthMm: number;
}

/** Explicit hardware BOM row; quantity and unit are preserved without inference. */
export interface ProjectHardwareItem {
  id: string;
  furnitureId: string;
  hardwareId: string;
  name: string;
  quantity: number;
  unit: string;
  sourceReference?: string;
  /** Optional exact Part links supplied by the user; absent links are never inferred. */
  sourcePartIds?: string[];
}


/** User-supplied edge-band catalogue identity; no price, thickness or supplier data is inferred. */
export interface ProjectEdgeBandingCatalogEntry {
  id: string;
  name: string;
}

/** Explicit catalogue identity and consumption unit for one Part or one directional edge. */
export interface ProjectEdgeBandingAssignment {
  partId: string;
  /** Omitted for the legacy whole-Part default; explicit values override that fallback. */
  edge?: ProjectEdgeBandingEdge;
  edgeBandingId: string;
  unit: "mm" | "m";
}

export interface ProjectEdgeBandingByEdge {
  edgeBandingId: string;
  unit: "mm" | "m";
}

export type ProjectProductionPart = (
  CabinetConstructionPart | BookshelfConstructionPart | DrawerBoxConstructionPart | TableConstructionPart | WardrobeConstructionPart | TvUnitConstructionPart | PanelConstructionPart
) & {
  /** Optional, explicitly validated panel profile; absent on legacy rectangular parts. */
  panelGeometry?: PanelCutoutGeometryResult;
  /** Legacy Part-level edge-band default. Explicit edge entries take precedence. */
  edgeBandingMaterialId?: string;
  /** Legacy Part-level price unit; conversion from mm to m is only explicit. */
  edgeBandingUnit?: "mm" | "m";
  /** Optional per-direction overrides for outer and cutout edges that are actually banded. */
  edgeBandingByEdge?: Partial<Record<ProjectEdgeBandingEdge, ProjectEdgeBandingByEdge>>;
};

export interface CabinetProjectProductionResult {
  schemaVersion: 1;
  furniture: CabinetProjectFurnitureResult[];
  /** Present only when at least one drawer-box request was calculated. */
  drawerGroups?: DrawerGroupProductionResult[];
  /** Present only when explicit user-supplied hardware BOM rows were validated. */
  hardwareItems?: ProjectHardwareItem[];
  parts: ProjectProductionPart[];
}


export type SupportedProjectFurnitureFamily = "cabinet" | "bookshelf" | "table" | "wardrobe" | "tv-unit" | "bathroom-vanity" | "panel";

export interface ProjectProductionMaterialIdentityConflict {
  materialId: string;
  sources: Array<{
    furnitureId: string;
    partId: string;
    materialLabel: string;
  }>;
}

export interface ProjectProductionFurnitureDiagnostic {
  furnitureId: string | null;
  family: string | null;
  code: "unsupported-family" | "invalid-request" | "invalid-construction" | "invalid-drawer" | "invalid-panel-geometry" | "invalid-hardware" | "invalid-edge-banding" | "invalid-material";
  message: string;
  /** Complete deterministic provenance for material identity conflicts; omitted for other diagnostic codes. */
  materialIdentityConflict?: ProjectProductionMaterialIdentityConflict;
}

export interface CabinetProjectProductionReport {
  schemaVersion: 1;
  status: "ready" | "blocked" | "empty";
  /** False for blocked or empty projects; partial part lists are never returned. */
  canExport: boolean;
  isEmpty: boolean;
  supportedFurniture: Array<{
    furnitureId: string;
    family: SupportedProjectFurnitureFamily;
  }>;
  unsupportedFurniture: ProjectProductionFurnitureDiagnostic[];
  blockedFurniture: ProjectProductionFurnitureDiagnostic[];
  projectErrors: string[];
  /** Export adapters must explicitly support panelGeometry before these blockers can be cleared. */
  exportBlockers: string[];
  firstError: string | null;
  /** Null whenever any furniture, drawer group or project-level validation fails. */
  result: CabinetProjectProductionResult | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** DOM-377: reflection on untrusted production inputs never surfaces foreign thrown values. */
function inspectProductionInput<T>(read: () => T, label: string): T {
  try {
    return read();
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (!inspectProductionInput(() => isRecord(value), label)) {
    throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
  }
  return value as Record<string, unknown>;
}

/** Copies only the listed own-data fields of a plain record before any value is read. */
function copyPlainRecordFields(
  value: unknown,
  fields: readonly string[],
  label: string
): Record<string, unknown> {
  if (!inspectProductionInput(() => isRecord(value), label)) {
    throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
  }
  const record = value as Record<string, unknown>;
  const prototype = inspectProductionInput(() => Object.getPrototypeOf(record), label);
  if (prototype !== Object.prototype && prototype !== null) {
    throw createSafeValidationError(label + " yalnızca düz nesne olmalıdır.");
  }
  const copy = Object.create(null) as Record<string, unknown>;
  for (const field of fields) {
    const descriptor = inspectProductionInput(
      () => Object.getOwnPropertyDescriptor(record, field),
      label + "." + field
    );
    if (descriptor === undefined) continue;
    if (!descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(label + "." + field + " own enumerable data property olmalıdır.");
    }
    Object.defineProperty(copy, field, {
      value: descriptor.value,
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  return copy;
}

/** Copies a closed plain record (allowed keys only) through own-data descriptors. */
function copyClosedProductionRecord(
  value: unknown,
  label: string,
  allowedKeys: ReadonlySet<string>,
  unsupportedKeyMessage: (key: string) => string
): Record<string, unknown> {
  if (!inspectProductionInput(() => isRecord(value), label)) {
    throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
  }
  const record = value as Record<string, unknown>;
  const prototype = inspectProductionInput(() => Object.getPrototypeOf(record), label);
  if (prototype !== Object.prototype && prototype !== null) {
    throw createSafeValidationError(label + " yalnızca düz nesne olmalıdır.");
  }
  const copy = Object.create(null) as Record<string, unknown>;
  for (const key of inspectProductionInput(() => Reflect.ownKeys(record), label)) {
    if (typeof key !== "string") {
      throw createSafeValidationError(label + " sembol anahtarı içeremez.");
    }
    if (!allowedKeys.has(key)) {
      throw createSafeValidationError(unsupportedKeyMessage(key));
    }
    const descriptor = inspectProductionInput(
      () => Object.getOwnPropertyDescriptor(record, key),
      label + "." + key
    );
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(label + "." + key + " own enumerable data property olmalıdır.");
    }
    Object.defineProperty(copy, key, {
      value: descriptor.value,
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  return copy;
}

/** Copies a dense standard array (elements by reference) through own-data descriptors. */
function copyDenseProductionList(value: unknown, label: string, maximum: number): unknown[] {
  if (!inspectProductionInput(() => Array.isArray(value), label)) {
    throw createSafeValidationError(label + " bir liste olmalıdır.");
  }
  const list = value as unknown[];
  const prototype = inspectProductionInput(() => Object.getPrototypeOf(list), label);
  if (prototype !== Array.prototype) {
    throw createSafeValidationError(label + " standart dizi olmalıdır.");
  }
  const lengthDescriptor = inspectProductionInput(
    () => Object.getOwnPropertyDescriptor(list, "length"),
    label
  );
  const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
  if (
    typeof length !== "number" ||
    !Number.isSafeInteger(length) ||
    length < 0 ||
    length > maximum
  ) {
    throw createSafeValidationError(label + " liste olmalı ve " + maximum + " satırı aşmamalıdır.");
  }
  const keys = inspectProductionInput(() => Reflect.ownKeys(list), label);
  if (keys.length !== length + 1) {
    throw createSafeValidationError(label + " dizileri yoğun ve ek özelliksiz olmalıdır.");
  }
  for (const key of keys) {
    if (key === "length") continue;
    if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length) {
      throw createSafeValidationError(label + " dizileri yalnızca sıralı indeks içermelidir.");
    }
  }
  const copied: unknown[] = [];
  for (let index = 0; index < length; index += 1) {
    const descriptor = inspectProductionInput(
      () => Object.getOwnPropertyDescriptor(list, String(index)),
      label
    );
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(label + " dizileri own enumerable data property içermelidir.");
    }
    copied.push(descriptor.value);
  }
  return copied;
}

function readFurnitureId(value: unknown, index: number): string {
  const label = "Projenin " + (index + 1) + ". mobilya konstrüksiyon isteği";
  const requestCopy = copyPlainRecordFields(value, ["furniture"], label);
  if (!inspectProductionInput(() => isRecord(requestCopy.furniture), label)) {
    throw createSafeValidationError(label + " geçersiz.");
  }
  const furnitureCopy = copyPlainRecordFields(requestCopy.furniture, ["id"], label + ".furniture");

  const id = furnitureCopy.id;
  if (typeof id !== "string" || id.trim() === "" || id.trim() !== id) {
    throw createSafeValidationError(`Projenin ${index + 1}. mobilya kimliği geçersiz.`);
  }
  return id;
}

function readFurnitureFamily(value: unknown, index: number): string {
  const copy = copyPlainRecordFields(
    value,
    ["family"],
    "Projenin " + (index + 1) + ". mobilya ailesi"
  );
  const family = copy.family;
  if (family === undefined) return "cabinet";
  if (typeof family !== "string") {
    throw createSafeValidationError("Proje mobilya ailesi metin olmalıdır.");
  }
  return family;
}

function isSupportedProjectFurnitureFamily(value: string): value is SupportedProjectFurnitureFamily {
  return value === "cabinet" ||
    value === "bookshelf" ||
    value === "table" ||
    value === "wardrobe" ||
    value === "tv-unit" ||
    value === "bathroom-vanity" ||
    value === "panel";
}
function readProjectHardwareItem(value: unknown, index: number): ProjectHardwareItem {
  const allowed = new Set(["id", "furnitureId", "hardwareId", "name", "quantity", "unit", "sourceReference", "sourcePartIds"]);
  const entry = copyClosedProductionRecord(
    value,
    "Projenin " + (index + 1) + ". donanım kalemi",
    allowed,
    (key) => "Donanım kaleminde desteklenmeyen alan: " + key + "."
  );
  const readText = (raw: unknown, label: string): string => {
    if (typeof raw !== "string" || raw.trim() === "" || raw.trim() !== raw) {
      throw createSafeValidationError(label + " boş olmayan ve kenar boşluğu içermeyen bir metin olmalıdır.");
    }
    return raw;
  };
  const id = readText(entry.id, "Donanım kalemi kimliği");
  const furnitureId = readText(entry.furnitureId, id + " mobilya kimliği");
  const hardwareId = readText(entry.hardwareId, id + " donanım kimliği");
  const name = readText(entry.name, id + " donanım adı");
  const unit = readText(entry.unit, id + " donanım birimi");
  if (typeof entry.quantity !== "number" || !Number.isFinite(entry.quantity) ||
      entry.quantity <= 0 || entry.quantity > Number.MAX_SAFE_INTEGER) {
    throw createSafeValidationError(id + " donanım adedi pozitif, sonlu ve güvenli sayısal aralıkta olmalıdır.");
  }
  const sourceReference = entry.sourceReference === undefined
    ? undefined
    : readText(entry.sourceReference, id + " kaynak referansı");
  const sourcePartIds = entry.sourcePartIds === undefined
    ? undefined
    : (() => {
      let rawPartIds: unknown[];
      try {
        rawPartIds = copyDenseProductionList(entry.sourcePartIds, id + " donanım kaynak Part ID listesi", 10000);
      } catch {
        throw createSafeValidationError(id + " donanım kaynak Part ID listesi 1-10.000 arası öğe içermelidir.");
      }
      if (rawPartIds.length === 0) {
        throw createSafeValidationError(id + " donanım kaynak Part ID listesi 1-10.000 arası öğe içermelidir.");
      }
      const partIds = rawPartIds.map((partId, partIndex) =>
        readText(partId, id + " kaynak Part ID " + (partIndex + 1))
      );
      if (partIds.some((partId, partIndex) => partIndex > 0 && partIds[partIndex - 1] >= partId)) {
        throw createSafeValidationError(id + " kaynak Part ID listesi sıralı ve benzersiz olmalıdır.");
      }
      return partIds;
    })();
  return {
    id, furnitureId, hardwareId, name, quantity: entry.quantity, unit,
    ...(sourceReference === undefined ? {} : { sourceReference }),
    ...(sourcePartIds === undefined ? {} : { sourcePartIds })
  };
}



function readProjectEdgeBandingAssignment(value: unknown, index: number): ProjectEdgeBandingAssignment {
  const allowed = new Set(["partId", "edge", "edgeBandingId", "unit"]);
  const entry = copyClosedProductionRecord(
    value,
    "Projenin " + (index + 1) + ". kenar bandı ataması",
    allowed,
    (key) => "Kenar bandı atamasında desteklenmeyen alan: " + key + "."
  );
  const readText = (raw: unknown, label: string): string => {
    if (typeof raw !== "string" || raw.trim() === "" || raw.trim() !== raw) {
      throw createSafeValidationError(label + " boş olmayan ve kenar boşluğu içermeyen bir metin olmalıdır.");
    }
    return raw;
  };
  const partId = readText(entry.partId, "Kenar bandı parça kimliği");
  const edgeBandingId = readText(entry.edgeBandingId, partId + " kenar bandı katalog kimliği");
  if (!edgeBandingIdPattern.test(edgeBandingId)) {
    throw createSafeValidationError(partId + " kenar bandı katalog kimliği geçersiz.");
  }
  if (entry.unit !== "mm" && entry.unit !== "m") {
    throw createSafeValidationError(partId + " kenar bandı birimi yalnızca mm veya m olabilir.");
  }
  const edge = entry.edge;
  if (edge !== undefined && !(EDGE_KEYS as readonly string[]).includes(edge as string)) {
    throw createSafeValidationError(partId + " kenar bandı yönü top, bottom, left veya right olmalıdır.");
  }
  return { partId, edgeBandingId, unit: entry.unit, ...(edge === undefined ? {} : { edge: edge as ProjectEdgeBandingEdge }) };
}

function readProjectEdgeBandingCatalogRequests(value: unknown): unknown[] {
  const label = "Proje kenar bandı kataloğu";
  if (!inspectProductionInput(() => Array.isArray(value), label)) {
    throw createSafeValidationError(label + " geçerli bir dizi olmalıdır.");
  }
  const list = value as unknown[];
  if (inspectProductionInput(() => Object.getPrototypeOf(list), label) !== Array.prototype) {
    throw createSafeValidationError(label + " yoğun ve yalnızca JSON veri alanları içermelidir.");
  }
  const lengthDescriptor = inspectProductionInput(
    () => Object.getOwnPropertyDescriptor(list, "length"),
    label
  );
  const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
  if (typeof length !== "number" || !Number.isSafeInteger(length) || length < 0) {
    throw createSafeValidationError(label + " geçerli bir dizi olmalıdır.");
  }
  if (length > MAX_EDGE_BANDING_CATALOG_ENTRIES) {
    throw createSafeValidationError("Kenar bandı kataloğu en fazla 10.000 kayıt içerebilir.");
  }

  const keys = inspectProductionInput(() => Reflect.ownKeys(list), label);
  if (keys.length !== length + 1) {
    throw createSafeValidationError(label + " yoğun ve yalnızca JSON veri alanları içermelidir.");
  }
  for (const key of keys) {
    if (key === "length") continue;
    if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length) {
      throw createSafeValidationError(label + " yoğun ve yalnızca JSON veri alanları içermelidir.");
    }
  }

  const entries: unknown[] = [];
  for (let index = 0; index < length; index += 1) {
    const descriptor = inspectProductionInput(
      () => Object.getOwnPropertyDescriptor(list, String(index)),
      label
    );
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError(label + " yoğun ve yalnızca JSON veri alanları içermelidir.");
    }
    entries.push(descriptor.value);
  }
  return entries;
}

function readProjectEdgeBandingCatalogEntry(value: unknown, index: number): ProjectEdgeBandingCatalogEntry {
  const entry = requireRecord(value, "Proje kenar bandı kataloğunun " + (index + 1) + ". kaydı");
  const prototype = Object.getPrototypeOf(entry);
  if (prototype !== Object.prototype && prototype !== null) {
    throw createSafeValidationError("Kenar bandı katalog kaydı düz JSON nesnesi olmalıdır.");
  }

  const keys = Object.keys(entry);
  const ownNames = Object.getOwnPropertyNames(entry);
  if (ownNames.length !== keys.length || Object.getOwnPropertySymbols(entry).length !== 0) {
    throw createSafeValidationError("Kenar bandı katalog kaydı yalnızca JSON veri alanları içermelidir.");
  }

  const data = new Map<string, unknown>();
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(entry, key);
    if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
      throw createSafeValidationError("Kenar bandı katalog kaydı yalnızca own enumerable data property içermelidir.");
    }
    data.set(key, descriptor.value);
  }

  const allowed = ["id", "name"];
  const unknownKey = keys.find((key) => !allowed.includes(key));
  if (unknownKey !== undefined) {
    throw createSafeValidationError("Kenar bandı katalog kaydında desteklenmeyen alan: " + unknownKey + ".");
  }
  const readText = (raw: unknown, label: string): string => {
    if (typeof raw !== "string" || raw.trim() === "" || raw.trim() !== raw) {
      throw createSafeValidationError(label + " boş olmayan ve kenar boşluğu içermeyen bir metin olmalıdır.");
    }
    return raw;
  };
  const id = readText(data.get("id"), "Kenar bandı katalog kimliği");
  if (!edgeBandingIdPattern.test(id)) {
    throw createSafeValidationError("Kenar bandı katalog kimliği geçersiz: " + id + ".");
  }
  const name = readText(data.get("name"), id + " kenar bandı katalog adı");
  return { id, name };
}

function partHasBandedEdge(part: ProjectProductionPart, edge: ProjectEdgeBandingEdge): boolean {
  return part.edgeBanding[edge] || (part.panelGeometry?.cutouts.some((opening: PanelCutoutGeometryResult["cutouts"][number]) => opening.edgeBanding[edge]) ?? false);
}

function partHasBandedEdges(part: ProjectProductionPart): boolean {
  return EDGE_KEYS.some((edge) => partHasBandedEdge(part, edge));
}

function calculateFurnitureRequest(
  request: unknown,
  family: SupportedProjectFurnitureFamily,
  furnitureId: string
): {
  furniture: CabinetProjectFurnitureResult;
  parts: readonly ProjectProductionPart[];
  hardwareItems?: readonly ProjectHardwareItem[];
} {
  if (family === "panel") {
    const result = calculatePanelConstruction(request);
    return {
      furniture: { furnitureId, family: "panel", overallDimensionsMm: { ...result.overallDimensionsMm } },
      parts: result.parts
    };
  }

  if (family === "table") {
    const result = calculateTableConstruction(request);
    return {
      furniture: {
        furnitureId,
        family: "table",
        overallDimensionsMm: { ...result.overallDimensionsMm }
      },
      parts: result.parts
    };
  }

  if (family === "bookshelf") {
    const result = calculateBookshelfConstruction(request);
    return {
      furniture: {
        furnitureId,
        family,
        innerDimensionsMm: { ...result.innerDimensionsMm }
      },
      parts: result.parts,
      ...(result.hardwareItems === undefined ? {} : { hardwareItems: result.hardwareItems })
    };
  }

  const result = family === "wardrobe"
    ? calculateWardrobeConstruction(request)
    : family === "tv-unit"
      ? calculateTvUnitConstruction(request)
      : calculateCabinetConstruction(request);
  const familyCopy = copyPlainRecordFields(request, ["family"], "Proje mobilya isteği");
  const hasExplicitFamily = familyCopy.family !== undefined;

  return {
    furniture: {
      furnitureId,
      ...(hasExplicitFamily ? { family } : {}),
      innerDimensionsMm: { ...result.innerDimensionsMm }
    },
    parts: result.parts
  };
}

const constructionDiagnosticFallbacks: Record<SupportedProjectFurnitureFamily, string> = {
  cabinet: "Dolap konstrüksiyonu güvenli biçimde doğrulanamadı.",
  bookshelf: "Kitaplık konstrüksiyonu güvenli biçimde doğrulanamadı.",
  table: "Masa konstrüksiyonu güvenli biçimde doğrulanamadı.",
  wardrobe: "Gardırop konstrüksiyonu güvenli biçimde doğrulanamadı.",
  "tv-unit": "TV ünitesi konstrüksiyonu güvenli biçimde doğrulanamadı.",
  "bathroom-vanity": "Dolap konstrüksiyonu güvenli biçimde doğrulanamadı.",
  panel: "Özel panel konstrüksiyonu güvenli biçimde doğrulanamadı."
};

function constructionDiagnosticMessage(error: unknown, family: SupportedProjectFurnitureFamily): string {
  return safeThrownMessage(error, constructionDiagnosticFallbacks[family]);
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function compareNullableText(left: string | null, right: string | null): number {
  if (left === right) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return compareText(left, right);
}

function compareProductionDiagnostic(
  left: ProjectProductionFurnitureDiagnostic,
  right: ProjectProductionFurnitureDiagnostic
): number {
  return compareNullableText(left.furnitureId, right.furnitureId) ||
    compareNullableText(left.family, right.family) ||
    compareText(left.code, right.code) ||
    compareText(left.message, right.message);
}

function normalizePanelMm(value: number, label: string): number {
  const scaled = value * 10;
  if (!Number.isFinite(scaled)) {
    throw createSafeValidationError(label + " 0.1 mm normalizasyon aralığını aşıyor.");
  }
  return Math.round(scaled + Number.EPSILON * 10) / 10;
}

/**
 * Validates a complete project without exposing a partial cut list.
 * Unsupported families and invalid furniture/drawer configurations are
 * reported independently so the UI can explain every blocked item.
 */
function calculateCabinetProjectProductionWithDiagnosticsInternal(
  value: unknown
): CabinetProjectProductionReport {
  const supportedFurniture: CabinetProjectProductionReport["supportedFurniture"] = [];
  const unsupportedFurniture: ProjectProductionFurnitureDiagnostic[] = [];
  const blockedFurniture: ProjectProductionFurnitureDiagnostic[] = [];
  const projectErrors: string[] = [];
  const furnitureResults: CabinetProjectFurnitureResult[] = [];
  const drawerGroups: DrawerGroupProductionResult[] = [];
  const hardwareItems: ProjectHardwareItem[] = [];
  const constructionHardwareRequests: unknown[] = [];
  const parts: ProjectProductionPart[] = [];
  const seenFurnitureIds = new Set<string>();
  const calculatedFurnitureIds = new Set<string>();
  const familyByFurnitureId = new Map<string, SupportedProjectFurnitureFamily>();
  const seenDrawerGroupIds = new Set<string>();
  const seenHardwareItemIds = new Set<string>();
  const seenPartIds = new Set<string>();
  let firstError: string | null = null;

  const addProjectError = (message: string): void => {
    projectErrors.push(message);
    firstError ??= message;
  };
  const addUnsupported = (
    furnitureId: string | null,
    family: string | null,
    message: string
  ): void => {
    unsupportedFurniture.push({
      furnitureId,
      family,
      code: "unsupported-family",
      message
    });
    firstError ??= message;
  };
  const addBlocked = (
    furnitureId: string | null,
    family: string | null,
    code: ProjectProductionFurnitureDiagnostic["code"],
    message: string,
    materialIdentityConflict?: ProjectProductionMaterialIdentityConflict
  ): void => {
    blockedFurniture.push({
      furnitureId,
      family,
      code,
      message,
      ...(materialIdentityConflict === undefined ? {} : {
        materialIdentityConflict: {
          materialId: materialIdentityConflict.materialId,
          sources: materialIdentityConflict.sources.map((source) => ({ ...source }))
        }
      })
    });
    firstError ??= message;
  };

  let envelope: Record<string, unknown> | null = null;
  try {
    if (!inspectProductionInput(() => isRecord(value), "Proje üretim isteği")) {
      addProjectError("Proje üretim isteği geçerli bir nesne olmalıdır.");
    } else {
      envelope = copyPlainRecordFields(value, [
        "schemaVersion",
        "furniture",
        "drawerBoxes",
        "panelCutouts",
        "hardwareItems",
        "edgeBandingCatalog",
        "edgeBandingAssignments"
      ], "Proje üretim isteği");
    }
  } catch (error) {
    addProjectError(safeThrownMessage(error, "Proje üretim isteği güvenli biçimde incelenemedi."));
  }

  let furnitureRequests: unknown[] = [];
  let drawerRequests: unknown[] = [];
  let panelCutoutRequests: unknown[] = [];
  let envelopeHardwareRequests: unknown[] = [];
  let edgeBandingRequests: unknown[] = [];
  let edgeBandingCatalogProvided = false;
  let rawEdgeBandingCatalog: unknown;

  if (envelope !== null && projectErrors.length === 0) {
    if (envelope.schemaVersion !== 1) {
      addProjectError("Desteklenmeyen proje üretim şema sürümü.");
    } else {
      try {
        furnitureRequests = copyDenseProductionList(
          envelope.furniture,
          "Proje mobilya konstrüksiyon istekleri",
          100_000
        );
      } catch {
        addProjectError("Proje mobilya konstrüksiyon istekleri bir liste olmalıdır.");
      }
      if (projectErrors.length === 0 && envelope.drawerBoxes !== undefined) {
        try {
          drawerRequests = copyDenseProductionList(
            envelope.drawerBoxes,
            "Proje çekmece kutusu konstrüksiyon istekleri",
            100_000
          );
        } catch {
          addProjectError("Proje çekmece kutusu konstrüksiyon istekleri bir liste olmalıdır.");
        }
      }
      if (projectErrors.length === 0 && envelope.panelCutouts !== undefined) {
        try {
          panelCutoutRequests = copyDenseProductionList(
            envelope.panelCutouts,
            "Proje panel açıklığı istekleri",
            100_000
          );
        } catch {
          addProjectError("Proje panel açıklığı istekleri bir liste olmalıdır.");
        }
      }
      if (projectErrors.length === 0 && envelope.hardwareItems !== undefined) {
        try {
          envelopeHardwareRequests = copyDenseProductionList(
            envelope.hardwareItems,
            "Proje donanım kalemleri",
            100_000
          );
        } catch {
          addProjectError("Proje donanım kalemleri bir liste olmalıdır.");
        }
      }
      if (projectErrors.length === 0 && envelope.edgeBandingCatalog !== undefined) {
        edgeBandingCatalogProvided = true;
        rawEdgeBandingCatalog = envelope.edgeBandingCatalog;
        try {
          if (!inspectProductionInput(
            () => Array.isArray(rawEdgeBandingCatalog),
            "Proje kenar bandı kataloğu"
          )) {
            addProjectError("Proje kenar bandı kataloğu bir liste olmalıdır.");
          }
        } catch (error) {
          addProjectError(safeThrownMessage(
            error,
            "Proje kenar bandı kataloğu güvenli biçimde incelenemedi."
          ));
        }
      }
      if (projectErrors.length === 0 && envelope.edgeBandingAssignments !== undefined) {
        try {
          edgeBandingRequests = copyDenseProductionList(
            envelope.edgeBandingAssignments,
            "Proje kenar bandı atamaları",
            100_000
          );
        } catch {
          addProjectError("Proje kenar bandı atamaları bir liste olmalıdır.");
        }
      }
    }
  }

  if (projectErrors.length > 0 || envelope === null) {
    return {
      schemaVersion: 1,
      status: "blocked",
      canExport: false,
      isEmpty: false,
      supportedFurniture,
      unsupportedFurniture,
      blockedFurniture,
      projectErrors,
      exportBlockers: [],
      firstError,
      result: null
    };
  }

  for (const [index, request] of furnitureRequests.entries()) {
    let furnitureId: string;
    try {
      furnitureId = readFurnitureId(request, index);
    } catch (error) {
      addBlocked(null, null, "invalid-request", safeThrownMessage(error, "Proje mobilya kimliği güvenli biçimde doğrulanamadı."));
      continue;
    }

    if (seenFurnitureIds.has(furnitureId)) {
      addProjectError(`Proje içinde yinelenen mobilya kimliği: ${furnitureId}.`);
      continue;
    }
    seenFurnitureIds.add(furnitureId);

    let familyValue: string;
    try {
      familyValue = readFurnitureFamily(request, index);
    } catch (error) {
      addUnsupported(furnitureId, null, safeThrownMessage(error, "Proje mobilya ailesi güvenli biçimde doğrulanamadı."));
      continue;
    }
    if (!isSupportedProjectFurnitureFamily(familyValue)) {
      addUnsupported(furnitureId, familyValue, "Proje mobilya ailesi desteklenmiyor: " + familyValue + ".");
      continue;
    }
    const family = familyValue;
    familyByFurnitureId.set(furnitureId, family);

    try {
      const calculated = calculateFurnitureRequest(request, family, furnitureId);
      for (const part of calculated.parts) {
        if (part.furnitureId !== furnitureId) {
          throw createSafeValidationError(`${part.id} parçasının mobilya kimliği proje girdisiyle eşleşmiyor.`);
        }
        if (seenPartIds.has(part.id)) {
          throw createSafeValidationError(`Proje içinde yinelenen üretim parçası kimliği: ${part.id}.`);
        }
        seenPartIds.add(part.id);
      }
      if (calculated.hardwareItems !== undefined) {
        constructionHardwareRequests.push(...calculated.hardwareItems);
      }

      furnitureResults.push(calculated.furniture);
      parts.push(...calculated.parts);
      calculatedFurnitureIds.add(furnitureId);
      supportedFurniture.push({ furnitureId, family });
    } catch (error) {
      addBlocked(furnitureId, family, "invalid-construction", constructionDiagnosticMessage(error, family));
    }
  }

  // Reconcile catalogue identity across every Part that references the same material ID.
  // A conflict blocks all contributing furniture, not only the first conflicting pair.
  const materialIdentityParts = parts
    .filter((part): part is ProjectProductionPart & { materialId: string } => part.materialId !== undefined)
    .sort((left, right) =>
      compareText(left.materialId, right.materialId) ||
      compareText(left.furnitureId, right.furnitureId) ||
      compareText(left.id, right.id)
    );
  let materialGroupStart = 0;
  while (materialGroupStart < materialIdentityParts.length) {
    const materialId = materialIdentityParts[materialGroupStart].materialId;
    let materialGroupEnd = materialGroupStart + 1;
    while (
      materialGroupEnd < materialIdentityParts.length &&
      materialIdentityParts[materialGroupEnd].materialId === materialId
    ) {
      materialGroupEnd += 1;
    }

    const materialGroupParts = materialIdentityParts.slice(materialGroupStart, materialGroupEnd);
    const labelRepresentatives = new Map<string, (typeof materialIdentityParts)[number]>();
    for (const part of materialGroupParts) {
      const normalizedLabel = normalizeMaterialCatalogLabel(part.material);
      if (!labelRepresentatives.has(normalizedLabel)) {
        labelRepresentatives.set(normalizedLabel, part);
      }
    }

    if (labelRepresentatives.size > 1) {
      const conflictingParts = [...labelRepresentatives.values()].sort((left, right) =>
        compareText(left.furnitureId, right.furnitureId) ||
        compareText(left.id, right.id)
      );
      const affectedFurnitureIds = [...new Set(materialGroupParts.map((part) => part.furnitureId))]
        .sort(compareText);
      const message = materialId + " katalog kimliği farklı adlarla kullanılıyor: " +
        conflictingParts.map((part) =>
          part.furnitureId + "/" + part.id + " \"" + part.material + "\""
        ).join(" ve ") + ". Etkilenen mobilyalar: " + affectedFurnitureIds.join(", ") + ".";
      const materialIdentityConflict: ProjectProductionMaterialIdentityConflict = {
        materialId,
        sources: materialGroupParts.map((part) => ({
          furnitureId: part.furnitureId,
          partId: part.id,
          materialLabel: part.material
        })).sort((left, right) =>
          compareText(left.furnitureId, right.furnitureId) ||
          compareText(left.partId, right.partId)
        )
      };
      for (const furnitureId of affectedFurnitureIds) {
        addBlocked(
          furnitureId,
          familyByFurnitureId.get(furnitureId) ?? null,
          "invalid-material",
          message,
          materialIdentityConflict
        );
      }
    }

    materialGroupStart = materialGroupEnd;
  }
  for (const [index, request] of drawerRequests.entries()) {
    let furnitureId: string;
    try {
      furnitureId = readFurnitureId(request, index);
    } catch (error) {
      addBlocked(null, null, "invalid-drawer", safeThrownMessage(error, "Çekmece isteğinin mobilya kimliği güvenli biçimde doğrulanamadı."));
      continue;
    }

    const family = familyByFurnitureId.get(furnitureId) ?? null;
    if (!seenFurnitureIds.has(furnitureId)) {
      addBlocked(
        furnitureId,
        family,
        "invalid-drawer",
        `${furnitureId} çekmece grubu için proje mobilya listesinde bulunamadı.`
      );
      continue;
    }
    if (!calculatedFurnitureIds.has(furnitureId)) {
      addBlocked(
        furnitureId,
        family,
        "invalid-drawer",
        `${furnitureId} mobilyasının konstrüksiyonu doğrulanmadığı için çekmece grubu hesaplanamadı.`
      );
      continue;
    }

    let drawerGroupId: string;
    try {
      drawerGroupId = readDrawerGroupId(request, index);
    } catch (error) {
      addBlocked(furnitureId, family, "invalid-drawer", safeThrownMessage(error, "Çekmece grubu kimliği güvenli biçimde doğrulanamadı."));
      continue;
    }

    const groupKey = JSON.stringify([furnitureId, drawerGroupId]);
    if (seenDrawerGroupIds.has(groupKey)) {
      addBlocked(
        furnitureId,
        family,
        "invalid-drawer",
        `Proje içinde yinelenen çekmece grubu kimliği: ${furnitureId}/${drawerGroupId}.`
      );
      continue;
    }
    seenDrawerGroupIds.add(groupKey);

    try {
      const result = calculateDrawerBoxConstruction(request);
      for (const part of result.parts) {
        if (part.furnitureId !== furnitureId || part.drawerGroupId !== drawerGroupId) {
          throw createSafeValidationError(`${part.id} parçasının mobilya veya çekmece grubu kimliği proje girdisiyle eşleşmiyor.`);
        }
        if (seenPartIds.has(part.id)) {
          throw createSafeValidationError(`Proje içinde yinelenen üretim parçası kimliği: ${part.id}.`);
        }
        seenPartIds.add(part.id);
      }

      parts.push(...result.parts);
      drawerGroups.push({
        furnitureId,
        drawerGroupId,
        innerWidthMm: result.innerWidthMm,
        bottomLengthMm: result.bottomLengthMm
      });
    } catch (error) {
      addBlocked(
        furnitureId,
        family,
        "invalid-drawer",
        safeThrownMessage(error, "Çekmece kutusu konstrüksiyonu güvenli biçimde doğrulanamadı.")
      );
    }
  }

  const partById = new Map<string, ProjectProductionPart>(parts.map((part) => [part.id, part] as const));
  const hardwareRequests = [
    ...constructionHardwareRequests,
    ...envelopeHardwareRequests
  ];
  for (const [index, request] of hardwareRequests.entries()) {
    let item: ProjectHardwareItem;
    try {
      item = readProjectHardwareItem(request, index);
    } catch (error) {
      addBlocked(null, null, "invalid-hardware", safeThrownMessage(error, "Donanım kalemi güvenli biçimde doğrulanamadı."));
      continue;
    }
    const family = familyByFurnitureId.get(item.furnitureId) ?? null;
    if (!seenFurnitureIds.has(item.furnitureId)) {
      addBlocked(item.furnitureId, family, "invalid-hardware",
        item.furnitureId + " donanım kalemi için proje mobilya listesinde bulunamadı.");
      continue;
    }
    if (!calculatedFurnitureIds.has(item.furnitureId)) {
      addBlocked(item.furnitureId, family, "invalid-hardware",
        item.furnitureId + " mobilyasının konstrüksiyonu doğrulanmadığı için donanım kalemi eklenemedi.");
      continue;
    }
    if (item.sourcePartIds !== undefined) {
      const invalidSourcePartId = item.sourcePartIds.find((partId) => {
        const part = partById.get(partId);
        return part === undefined || part.furnitureId !== item.furnitureId;
      });
      if (invalidSourcePartId !== undefined) {
        const linkedPart = partById.get(invalidSourcePartId);
        addBlocked(item.furnitureId, family, "invalid-hardware", linkedPart === undefined
          ? item.id + " donanım kaleminin kaynak Part ID'si proje parça listesinde bulunamadı: " + invalidSourcePartId + "."
          : item.id + " donanım kaleminin kaynak Part ID'si farklı mobilyaya bağlı: " + invalidSourcePartId + ".");
        continue;
      }
    }
    if (seenHardwareItemIds.has(item.id)) {
      addBlocked(item.furnitureId, family, "invalid-hardware",
        "Yinelenen donanım kalemi kimliği: " + item.id + ".");
      continue;
    }
    seenHardwareItemIds.add(item.id);
    hardwareItems.push(item);
  }

  const panelGeometryByPartId = new Map<string, PanelCutoutGeometryResult>();
  const seenPanelCutoutPartIds = new Set<string>();

  for (const [, request] of panelCutoutRequests.entries()) {
    let partId: string | null = null;
    let part: ProjectProductionPart | undefined;
    try {
      const entry = copyClosedProductionRecord(
        request,
        "Panel açıklığı isteği",
        new Set(["partId", "geometry"]),
        (key) => "Panel açıklığı isteği için desteklenmeyen alan: " + key + "."
      );
      if (typeof entry.partId !== "string" || entry.partId.trim() === "" || entry.partId.trim() !== entry.partId) {
        throw createSafeValidationError("Panel açıklığı parça kimliği geçerli olmalıdır.");
      }
      partId = entry.partId;
      if (seenPanelCutoutPartIds.has(partId)) throw createSafeValidationError(partId + " parçası için yinelenen panel açıklığı geometrisi.");
      seenPanelCutoutPartIds.add(partId);
      part = partById.get(partId);
      if (!part) throw createSafeValidationError(partId + " panel açıklığı için proje üretim listesinde bulunamadı.");

      const geometry = calculatePanelCutoutGeometry(entry.geometry);
      if (
        geometry.widthMm !== normalizePanelMm(part.width, part.name + " genişliği") ||
        geometry.lengthMm !== normalizePanelMm(part.length, part.name + " uzunluğu") ||
        geometry.thicknessMm !== normalizePanelMm(part.thickness, part.name + " kalınlığı")
      ) throw createSafeValidationError(partId + " panel kesit geometrisi ölçüleri üretim parçasıyla eşleşmelidir.");
      for (const edge of ["top", "bottom", "left", "right"] as const) {
        if (geometry.outerEdgeBanding[edge] !== part.edgeBanding[edge]) {
          throw createSafeValidationError(partId + " panel kesit geometrisinin dış kenar bantlaması üretim parçasıyla eşleşmelidir.");
        }
      }
      panelGeometryByPartId.set(partId, geometry);
    } catch (error) {
      const matchedPart = part ?? (partId === null ? undefined : partById.get(partId));
      addBlocked(
        matchedPart?.furnitureId ?? null,
        matchedPart ? familyByFurnitureId.get(matchedPart.furnitureId) ?? null : null,
        "invalid-panel-geometry",
        safeThrownMessage(error, "Panel kesit geometrisi güvenli biçimde doğrulanamadı.")
      );
    }
  }

  // A bathroom vanity is currently a cabinet carcass with one or more explicitly
  // measured rectangular through-openings in its top panel. No sink template,
  // plumbing clearance, mounting, feet or plinth geometry is inferred.
  for (const furniture of furnitureResults) {
    if (furniture.family !== "bathroom-vanity") continue;

    const topPartId = furniture.furnitureId + "-top";
    const topGeometry = panelGeometryByPartId.get(topPartId);
    if (topGeometry && topGeometry.cutouts.length > 0) continue;

    const alreadyBlocked = blockedFurniture.some((item) =>
      item.furnitureId === furniture.furnitureId && item.code === "invalid-panel-geometry"
    );
    if (!alreadyBlocked) {
      addBlocked(
        furniture.furnitureId,
        "bathroom-vanity",
        "invalid-panel-geometry",
        furniture.furnitureId + " banyo dolabı üst paneli için en az bir açık dikdörtgen geçiş açıklığı geometrisi gereklidir."
      );
    }
  }

  const productionParts = parts.map((part) => {
    const panelGeometry = panelGeometryByPartId.get(part.id);
    return panelGeometry === undefined ? part : { ...part, panelGeometry };
  });
  const productionPartById = new Map(productionParts.map((part) => [part.id, part] as const));
  const edgeBandingCatalogById = new Map<string, ProjectEdgeBandingCatalogEntry>();
  let edgeBandingCatalogValid = true;
  if (edgeBandingCatalogProvided) {
    try {
      const catalogRequests = readProjectEdgeBandingCatalogRequests(rawEdgeBandingCatalog);
      for (let index = 0; index < catalogRequests.length; index += 1) {
        try {
          const entry = readProjectEdgeBandingCatalogEntry(catalogRequests[index], index);
          if (edgeBandingCatalogById.has(entry.id)) {
            throw createSafeValidationError("Kenar bandı katalog kimliği yineleniyor: " + entry.id + ".");
          }
          edgeBandingCatalogById.set(entry.id, entry);
        } catch (error) {
          edgeBandingCatalogValid = false;
          addBlocked(null, null, "invalid-edge-banding",
            safeThrownMessage(error, "Kenar bandı katalog kaydı güvenli biçimde doğrulanamadı."));
        }
      }
    } catch (error) {
      edgeBandingCatalogValid = false;
      addBlocked(null, null, "invalid-edge-banding",
        safeThrownMessage(error, "Kenar bandı kataloğu güvenli biçimde doğrulanamadı."));
    }
  }
  const edgeBandingAssignments: ProjectEdgeBandingAssignment[] = [];
  const seenLegacyEdgeBandingPartIds = new Set<string>();
  const seenDirectionalEdgeBandingKeys = new Set<string>();

  for (const [index, rawAssignment] of edgeBandingRequests.entries()) {
    let assignment: ProjectEdgeBandingAssignment;
    try {
      assignment = readProjectEdgeBandingAssignment(rawAssignment, index);
    } catch (error) {
      addBlocked(null, null, "invalid-edge-banding", safeThrownMessage(error, "Kenar bandı ataması güvenli biçimde doğrulanamadı."));
      continue;
    }
    const part = productionPartById.get(assignment.partId);
    if (!part) {
      addBlocked(null, null, "invalid-edge-banding",
        assignment.partId + " kenar bandı ataması için proje üretim parçasında bulunamadı.");
      continue;
    }
    const family = familyByFurnitureId.get(part.furnitureId) ?? null;
    if (edgeBandingCatalogProvided && edgeBandingCatalogValid &&
        !edgeBandingCatalogById.has(assignment.edgeBandingId)) {
      addBlocked(part.furnitureId, family, "invalid-edge-banding",
        assignment.edgeBandingId + " kenar bandı katalog kimliği proje kataloğunda bulunamadı.");
      continue;
    }
    if (assignment.edge === undefined) {
      if (!partHasBandedEdges(part)) {
        addBlocked(part.furnitureId, family, "invalid-edge-banding",
          part.id + " parçasında kenar bandı atanabilecek bantlı kenar bulunmuyor.");
        continue;
      }
      if (seenLegacyEdgeBandingPartIds.has(part.id)) {
        addBlocked(part.furnitureId, family, "invalid-edge-banding",
          part.id + " parçası için yinelenen kenar bandı ataması.");
        continue;
      }
      seenLegacyEdgeBandingPartIds.add(part.id);
    } else {
      if (!partHasBandedEdge(part, assignment.edge)) {
        addBlocked(part.furnitureId, family, "invalid-edge-banding",
          part.id + " parçasında " + assignment.edge + " kenarı için kenar bandı bulunmuyor.");
        continue;
      }
      const key = JSON.stringify([part.id, assignment.edge]);
      if (seenDirectionalEdgeBandingKeys.has(key)) {
        addBlocked(part.furnitureId, family, "invalid-edge-banding",
          part.id + " parçasının " + assignment.edge + " kenarı için yinelenen kenar bandı ataması.");
        continue;
      }
      seenDirectionalEdgeBandingKeys.add(key);
    }
    edgeBandingAssignments.push(assignment);
  }


  const legacyAssignmentByPartId = new Map<string, ProjectEdgeBandingAssignment>();
  const edgeAssignmentsByPartId = new Map<string, Partial<Record<ProjectEdgeBandingEdge, ProjectEdgeBandingByEdge>>>();
  for (const assignment of edgeBandingAssignments) {
    if (assignment.edge === undefined) {
      legacyAssignmentByPartId.set(assignment.partId, assignment);
      continue;
    }
    let assignmentsByEdge = edgeAssignmentsByPartId.get(assignment.partId);
    if (assignmentsByEdge === undefined) {
      assignmentsByEdge = {};
      edgeAssignmentsByPartId.set(assignment.partId, assignmentsByEdge);
    }
    assignmentsByEdge[assignment.edge] = { edgeBandingId: assignment.edgeBandingId, unit: assignment.unit };
  }
  const productionPartsWithAssignments = productionParts.map((part) => {
    const legacyAssignment = legacyAssignmentByPartId.get(part.id);
    const edgeAssignments = edgeAssignmentsByPartId.get(part.id);
    if (legacyAssignment === undefined && edgeAssignments === undefined) return part;
    return {
      ...part,
      ...(legacyAssignment === undefined ? {} : {
        edgeBandingMaterialId: legacyAssignment.edgeBandingId,
        edgeBandingUnit: legacyAssignment.unit
      }),
      ...(edgeAssignments === undefined ? {} : { edgeBandingByEdge: edgeAssignments })
    };
  });

  const isEmpty = furnitureRequests.length === 0 &&
    drawerRequests.length === 0 &&
    hardwareRequests.length === 0 &&
    edgeBandingRequests.length === 0;
  const canCalculate = unsupportedFurniture.length === 0 &&
    blockedFurniture.length === 0 &&
    projectErrors.length === 0;
  const exportBlockers: string[] = [];
  if (canCalculate && panelGeometryByPartId.size > 0) {
    exportBlockers.push("Kesitli panel geometrisi mevcut; JSON v1/CSV dışa aktarıcısı panelGeometry alanını kayıpsız destekleyene kadar dışa aktarım kapalıdır.");
  }
  if (canCalculate && hardwareItems.length > 0) {
    exportBlockers.push("Açık donanım BOM satırları mevcut; JSON v1/CSV dışa aktarıcısı hardwareItems alanını kayıpsız destekleyene kadar dışa aktarım kapalıdır.");
  }
  if (canCalculate && edgeBandingAssignments.length > 0 && !edgeBandingCatalogProvided) {
    exportBlockers.push("Kenar bandı katalog listesi verilmedi; edgeBandingId referansları doğrulanmadı.");
  }
  if (canCalculate && edgeBandingAssignments.length > 0) {
    exportBlockers.push("Kenar bandı katalog atamaları mevcut; JSON v1/CSV dışa aktarıcısı edgeBandingMaterialId, edgeBandingUnit ve edgeBandingByEdge alanlarını kayıpsız destekleyene kadar dışa aktarım kapalıdır.");
  }
  const result: CabinetProjectProductionResult | null = canCalculate
    ? {
        schemaVersion: 1,
        furniture: furnitureResults,
        ...(drawerGroups.length === 0 ? {} : { drawerGroups }),
        ...(hardwareItems.length === 0 ? {} : { hardwareItems }),
        parts: productionPartsWithAssignments
      }
    : null;

  const orderedProjectErrors = [...projectErrors].sort(compareText);
  const orderedUnsupportedFurniture = [...unsupportedFurniture].sort(compareProductionDiagnostic);
  const orderedBlockedFurniture = [...blockedFurniture].sort(compareProductionDiagnostic);
  const firstDiagnostic = [...orderedUnsupportedFurniture, ...orderedBlockedFurniture]
    .sort(compareProductionDiagnostic)[0];
  const stableFirstError = orderedProjectErrors[0] ?? firstDiagnostic?.message ?? null;

  return {
    schemaVersion: 1,
    status: !canCalculate ? "blocked" : isEmpty ? "empty" : "ready",
    canExport: canCalculate && !isEmpty && exportBlockers.length === 0,
    isEmpty,
    supportedFurniture,
    unsupportedFurniture: orderedUnsupportedFurniture,
    blockedFurniture: orderedBlockedFurniture,
    projectErrors: orderedProjectErrors,
    exportBlockers,
    firstError: stableFirstError,
    result
  };
}

/**
 * Public fail-closed boundary for the complete project report pipeline.
 * Unexpected root-envelope, iteration or reconciliation failures must never
 * escape or expose the partial arrays accumulated by the internal aggregator.
 */
export function calculateCabinetProjectProductionWithDiagnostics(
  value: unknown
): CabinetProjectProductionReport {
  try {
    return calculateCabinetProjectProductionWithDiagnosticsInternal(value);
  } catch (error) {
    const message = safeThrownMessage(
      error,
      "Proje üretim raporu güvenli biçimde oluşturulamadı."
    );
    return {
      schemaVersion: 1,
      status: "blocked",
      canExport: false,
      isEmpty: false,
      supportedFurniture: [],
      unsupportedFurniture: [],
      blockedFurniture: [],
      projectErrors: [message],
      exportBlockers: [],
      firstError: message,
      result: null
    };
  }
}

function readDrawerGroupId(value: unknown, index: number): string {
  const label = "Projenin " + (index + 1) + ". çekmece grubu isteği";
  const requestCopy = copyPlainRecordFields(value, ["drawerGroup"], label);
  if (!inspectProductionInput(() => isRecord(requestCopy.drawerGroup), label)) {
    throw createSafeValidationError(label + " geçersiz.");
  }
  const drawerGroupCopy = copyPlainRecordFields(
    requestCopy.drawerGroup,
    ["id"],
    label + ".drawerGroup"
  );

  const id = drawerGroupCopy.id;
  if (typeof id !== "string" || id.trim() === "" || id.trim() !== id) {
    throw createSafeValidationError(`Projenin ${index + 1}. çekmece grubu kimliği geçersiz.`);
  }
  return id;
}

/**
 * Calculates and combines explicit cabinet, bookshelf, table, wardrobe, floor-standing TV-unit, bathroom-vanity, custom-panel and optional drawer-box requests.
 *
 * Each cabinet is calculated independently using its own profile and material
 * catalogue. Drawer groups must reference one of those furniture IDs. The
 * shared Part list preserves source IDs, mm dimensions, quantities, material
 * references and edge flags; drawer rows additionally retain drawerGroupId
 * and grainDirection. No rows are merged and no missing construction defaults
 * are inferred. This is a domain aggregation primitive, not a CNC-ready export.
 */
export function calculateCabinetProjectProduction(
  value: unknown
): CabinetProjectProductionResult {
  const report = calculateCabinetProjectProductionWithDiagnostics(value);
  if (report.result === null) {
    throw createSafeValidationError(report.firstError ?? "Proje üretim isteği üretime hazır değil.");
  }
  return report.result;
}
