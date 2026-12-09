import type { PlacedFurniture, FurniturePart } from "../types/placedFurniture";
import { readProjectQuoteRevisionHistoryFromProjectFile } from "../../../domain/production/projectQuoteRevisionProjectFile.ts";
import type { ProjectQuoteRevisionHistory } from "../../../domain/production/projectQuoteRevision.ts";
import {
  isValidDrawerBoxProjectSpecs,
  resolveDrawerPanelMaterialAssignments
} from "./drawerBoxProject";
import {
  validateMaterialCatalog,
  type MaterialCatalogEntry
} from "./materialCatalog";

export interface ProjectRoomDimensions {
  width: number;
  length: number;
  height: number;
}

export interface ProjectFileEnvelopeState {
  projectId: string;
  quoteRevisionHistory: ProjectQuoteRevisionHistory;
  metadata: Record<string, unknown>;
}

export interface MobilyaCadProjectFileV1 {
  format: "MobilyaCAD";
  formatVersion: 1;
  savedAt?: string;
  room: ProjectRoomDimensions & { unit: "mm" };
  furniture: PlacedFurniture[];
  materials?: MaterialCatalogEntry[];
}

export function createProjectFileEnvelopeState(): ProjectFileEnvelopeState {
  const projectId = typeof globalThis.crypto?.randomUUID === "function"
    ? globalThis.crypto.randomUUID()
    : `mobilyacad-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return {
    projectId,
    quoteRevisionHistory: { schemaVersion: 1, projectId, revisions: [] },
    metadata: {},
  };
}

export interface MobilyaCadProjectFileV2 extends Omit<MobilyaCadProjectFileV1, "formatVersion"> {
  formatVersion: 2;
  projectId: string;
  quoteRevisionHistory: ProjectQuoteRevisionHistory;
  envelopeMetadata: Record<string, unknown>;
}

export type MobilyaCadProjectFile = MobilyaCadProjectFileV1 | MobilyaCadProjectFileV2;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPositiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isValidPosition(value: unknown): value is [number, number, number] {
  return Array.isArray(value) &&
    value.length === 3 &&
    value.every((coordinate) => typeof coordinate === "number" && Number.isFinite(coordinate));
}

function isValidFurniturePart(value: unknown): value is FurniturePart {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    ["door", "drawer", "shelf", "panel"].includes(String(value.type)) &&
    isPositiveNumber(value.width) &&
    isPositiveNumber(value.height) &&
    isPositiveNumber(value.depth) &&
    isValidPosition(value.position) &&
    typeof value.rotation === "number" &&
    Number.isFinite(value.rotation) &&
    typeof value.color === "string" &&
    typeof value.material === "string"
  );
}

function isValidPlacedFurniture(value: unknown): value is PlacedFurniture {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === "string" &&
    typeof value.catalogId === "string" &&
    typeof value.name === "string" &&
    isPositiveNumber(value.width) &&
    isPositiveNumber(value.height) &&
    isPositiveNumber(value.depth) &&
    isValidPosition(value.position) &&
    typeof value.rotation === "number" &&
    Number.isFinite(value.rotation) &&
    typeof value.color === "string" &&
    Number.isInteger(value.doorCount) &&
    Number(value.doorCount) >= 0 &&
    Number.isInteger(value.drawerCount) &&
    Number(value.drawerCount) >= 0 &&
    Number.isInteger(value.shelfCount) &&
    Number(value.shelfCount) >= 0 &&
    typeof value.hasBackPanel === "boolean" &&
    isPositiveNumber(value.backThickness) &&
    typeof value.edgeBanding === "boolean" &&
    typeof value.material === "string" &&
    (value.materialId === undefined ||
      (typeof value.materialId === "string" && value.materialId.trim() !== "")) &&
    isValidDrawerBoxProjectSpecs(value.drawerBoxSpecs) &&
    Array.isArray(value.parts) &&
    value.parts.every(isValidFurniturePart)
  );
}

function validateProjectMaterialReferences(
  furniture: readonly PlacedFurniture[],
  materials: readonly MaterialCatalogEntry[]
): void {
  const materialById = new Map(materials.map((material) => [material.id, material]));
  for (const item of furniture) {
    if (item.materialId !== undefined && !materialById.has(item.materialId)) {
      throw new Error(
        `${item.name}: ${item.materialId} malzeme kimliği proje kataloğunda bulunamadı.`
      );
    }
    for (const config of item.drawerBoxSpecs ?? []) {
      try {
        resolveDrawerPanelMaterialAssignments(config.spec, materials);
      } catch (error) {
        throw new Error(
          `${item.name}: çekmece grubu ${config.id}: ${error instanceof Error ? error.message : "malzeme ataması geçersiz."}`
        );
      }
    }
  }
}

/** Serializes the current editor state using the existing, versioned JSON v1 contract. */
export function serializeProjectFile(
  room: ProjectRoomDimensions,
  furniture: PlacedFurniture[],
  savedAt = new Date().toISOString(),
  materials?: readonly MaterialCatalogEntry[],
  envelopeState?: ProjectFileEnvelopeState
): string {
  const validatedMaterials = materials === undefined
    ? undefined
    : validateMaterialCatalog(materials);
  try {
    validateProjectMaterialReferences(furniture, validatedMaterials ?? []);
  } catch (error) {
    throw new Error(
      "Proje malzeme referansı geçersiz: " +
      (error instanceof Error ? error.message : "katalog kimliği doğrulanamadı.")
    );
  }
  const core = {
    savedAt,
    room: { width: room.width, length: room.length, height: room.height, unit: "mm" as const },
    furniture,
    ...(validatedMaterials === undefined ? {} : { materials: validatedMaterials }),
  };
  if (!envelopeState) {
    const project: MobilyaCadProjectFileV1 = { format: "MobilyaCAD", formatVersion: 1, ...core };
    return JSON.stringify(project, null, 2);
  }

  const reserved = new Set(["format", "formatVersion", "projectId", "quoteRevisionHistory", "savedAt", "room", "furniture", "materials"]);
  const metadata = Object.fromEntries(Object.entries(envelopeState.metadata).filter(([key]) => !reserved.has(key)));
  const project = {
    ...metadata,
    format: "MobilyaCAD" as const,
    formatVersion: 2 as const,
    projectId: envelopeState.projectId,
    quoteRevisionHistory: envelopeState.quoteRevisionHistory,
    ...core,
  };
  const history = readProjectQuoteRevisionHistoryFromProjectFile(project);
  if (history.status === "blocked" || history.history === null) {
    throw new Error(history.diagnostics[0] ?? "Proje JSON v2 zarfı doğrulanamadı.");
  }
  return JSON.stringify(project, null, 2);
}

/**
 * Parses and validates a MobilyaCAD JSON v1 file.
 * Older v1 files without a room unit or drawerBoxSpecs remain compatible;
 * dimensions are interpreted as millimetres, as in the original editor.
 */
export function parseProjectFile(content: string): MobilyaCadProjectFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("Proje dosyası geçerli JSON değil.");
  }

  if (!isRecord(parsed)) {
    throw new Error("Dosya MobilyaCAD proje formatıyla uyumlu değil.");
  }

  const room = parsed.room;
  const validRoom =
    isRecord(room) &&
    typeof room.width === "number" &&
    Number.isFinite(room.width) &&
    room.width >= 100 &&
    typeof room.length === "number" &&
    Number.isFinite(room.length) &&
    room.length >= 100 &&
    typeof room.height === "number" &&
    Number.isFinite(room.height) &&
    room.height >= 100 &&
    (room.unit === undefined || room.unit === "mm");

  const validFurniture =
    Array.isArray(parsed.furniture) &&
    parsed.furniture.every(isValidPlacedFurniture);

  let materials: MaterialCatalogEntry[] | undefined;
  if (parsed.materials !== undefined) {
    try {
      materials = validateMaterialCatalog(parsed.materials);
    } catch {
      throw new Error("Proje malzeme kataloğu geçersiz; kimlik, kalınlık ve mm birimini kontrol et.");
    }
  }

  if (validFurniture) {
    try {
      validateProjectMaterialReferences(parsed.furniture as PlacedFurniture[], materials ?? []);
    } catch {
      throw new Error(
        "Proje malzeme referansı geçersiz; mobilya kimliğinin katalogda bulunduğunu kontrol et."
      );
    }
  }

  if (
    parsed.format !== "MobilyaCAD" ||
    (parsed.formatVersion !== 1 && parsed.formatVersion !== 2) ||
    !validRoom ||
    !validFurniture
  ) {
    throw new Error("Dosya MobilyaCAD proje formatıyla uyumlu değil.");
  }

  const validSavedAt = typeof parsed.savedAt === "string"
    ? { savedAt: parsed.savedAt }
    : {};

  const core = {
    format: "MobilyaCAD" as const,
    ...validSavedAt,
    room: { width: room.width as number, length: room.length as number, height: room.height as number, unit: "mm" as const },
    furniture: parsed.furniture as PlacedFurniture[],
    ...(materials === undefined ? {} : { materials }),
  };
  if (parsed.formatVersion === 1) {
    const legacyEnvelope = readProjectQuoteRevisionHistoryFromProjectFile(parsed);
    if (legacyEnvelope.status === "blocked") {
      throw new Error(legacyEnvelope.diagnostics[0] ?? "Proje JSON v1 zarfı doğrulanamadı.");
    }
    return { ...core, formatVersion: 1 };
  }

  const history = readProjectQuoteRevisionHistoryFromProjectFile(parsed);
  if (history.status === "blocked" || history.history === null || history.projectId === null) {
    throw new Error(history.diagnostics[0] ?? "Proje JSON v2 zarfı doğrulanamadı.");
  }
  const reserved = new Set(["format", "formatVersion", "projectId", "quoteRevisionHistory", "savedAt", "room", "furniture", "materials"]);
  const envelopeMetadata = Object.fromEntries(Object.entries(parsed).filter(([key]) => !reserved.has(key)));
  return {
    ...core,
    formatVersion: 2,
    projectId: history.projectId,
    quoteRevisionHistory: history.history as ProjectQuoteRevisionHistory,
    envelopeMetadata,
  };
}
