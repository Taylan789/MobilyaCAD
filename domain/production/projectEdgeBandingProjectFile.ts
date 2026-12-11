import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

export const PROJECT_EDGE_BANDING_ASSIGNMENTS_FIELD = "edgeBandingAssignments" as const;

export type ProjectEdgeBandingFileEdge = "top" | "bottom" | "left" | "right";
export type ProjectEdgeBandingFileUnit = "mm" | "m";

export interface ProjectEdgeBandingFileAssignment {
  partId: string;
  edgeBandingId: string;
  unit: ProjectEdgeBandingFileUnit;
  /** Available only in MobilyaCAD project JSON v2; absent means legacy whole-Part assignment. */
  edge?: ProjectEdgeBandingFileEdge;
}

export interface ProjectEdgeBandingProjectFileReadResult {
  status: "legacy" | "empty" | "ready" | "blocked";
  projectVersion: 1 | 2 | null;
  assignments: readonly ProjectEdgeBandingFileAssignment[] | null;
  diagnostics: readonly string[];
}

export interface ProjectEdgeBandingProjectFileUpdateResult {
  status: "ready" | "empty" | "blocked";
  project: Readonly<Record<string, unknown>> | null;
  assignments: readonly ProjectEdgeBandingFileAssignment[] | null;
  diagnostics: readonly string[];
}

const EDGE_KEYS = ["top", "bottom", "left", "right"] as const;
const partIdPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const edgeBandingIdPattern = /^[a-z0-9][a-z0-9._-]{0,63}$/;
const projectIdPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const assignmentKeysV1 = new Set(["partId", "edgeBandingId", "unit"]);
const assignmentKeysV2 = new Set(["partId", "edge", "edgeBandingId", "unit"]);
const MAX_ASSIGNMENTS = 10000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readOwnEnumerableDataProperty(value: Record<string, unknown>, key: string): unknown {
  const descriptor = Object.getOwnPropertyDescriptor(value, key);
  if (!descriptor) return undefined;
  if (!descriptor.enumerable || !("value" in descriptor)) {
    throw createSafeValidationError("Kenar bandı proje alanları own enumerable data property olmalıdır.");
  }
  return descriptor.value;
}

function assertPlainJsonRecord(value: Record<string, unknown>, label: string): string[] {
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
  }
  const keys = Object.keys(value);
  const ownNames = Object.getOwnPropertyNames(value);
  if (ownNames.length !== keys.length || Object.getOwnPropertySymbols(value).length !== 0) {
    throw createSafeValidationError(label + " JSON dışı alan içeriyor.");
  }
  for (const key of keys) readOwnEnumerableDataProperty(value, key);
  return keys;
}

function copyProjectDataProperties(value: Record<string, unknown>): Record<string, unknown> {
  const keys = assertPlainJsonRecord(value, "MobilyaCAD proje dosyası");
  const copy: Record<string, unknown> = {};
  for (const key of keys) {
    Object.defineProperty(copy, key, {
      value: readOwnEnumerableDataProperty(value, key),
      enumerable: true,
      configurable: true,
      writable: true
    });
  }
  return copy;
}

function freezeAssignments(value: ProjectEdgeBandingFileAssignment[]): readonly ProjectEdgeBandingFileAssignment[] {
  return Object.freeze(value.map((item) => Object.freeze({ ...item })));
}

function blockedRead(message: string): ProjectEdgeBandingProjectFileReadResult {
  return Object.freeze({
    status: "blocked" as const,
    projectVersion: null,
    assignments: null,
    diagnostics: Object.freeze([message])
  });
}

function blockedUpdate(message: string): ProjectEdgeBandingProjectFileUpdateResult {
  return Object.freeze({
    status: "blocked" as const,
    project: null,
    assignments: null,
    diagnostics: Object.freeze([message])
  });
}

function inspectProjectEnvelope(value: unknown):
  | { version: 1 | 2; project: Record<string, unknown> }
  | { error: string } {
  try {
    if (!isRecord(value)) return { error: "MobilyaCAD proje dosyası geçerli bir nesne olmalıdır." };
    assertPlainJsonRecord(value, "MobilyaCAD proje dosyası");
    const format = readOwnEnumerableDataProperty(value, "format");
    const formatVersion = readOwnEnumerableDataProperty(value, "formatVersion");
    if (format !== "MobilyaCAD") return { error: "Dosya MobilyaCAD proje formatıyla uyumlu değil." };
    if (formatVersion !== 1 && formatVersion !== 2) {
      return { error: "Kenar bandı uzantısı yalnızca MobilyaCAD proje JSON v1 veya v2 zarfını destekler." };
    }
    if (formatVersion === 2) {
      const projectId = readOwnEnumerableDataProperty(value, "projectId");
      if (
        typeof projectId !== "string" ||
        projectId.trim() === "" ||
        projectId.trim() !== projectId ||
        !projectIdPattern.test(projectId)
      ) {
        return { error: "Proje JSON v2, kenar bandı uzantısı için kararlı ve geçerli projectId içermelidir." };
      }
    }
    return { version: formatVersion, project: value };
  } catch (error) {
    return { error: safeThrownMessage(error, "MobilyaCAD proje zarfı güvenli biçimde okunamadı.") };
  }
}

function validateAssignments(
  value: unknown,
  version: 1 | 2
): { assignments: readonly ProjectEdgeBandingFileAssignment[] | null; diagnostics: readonly string[] } {
  // DOM-443: guard the list classification/reflection pre-checks so revoked or
  // otherwise opaque assignment lists surface the list-label diagnostic instead
  // of collapsing to the whole-entry generic (DOM-442 precedent).
  let length = 0;
  try {
    if (!Array.isArray(value)) {
      return { assignments: null, diagnostics: Object.freeze(["Kenar bandı atamaları bir liste olmalıdır."]) };
    }
    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const descriptorLength = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
    if (typeof descriptorLength !== "number" || !Number.isSafeInteger(descriptorLength) || descriptorLength < 0) {
      return { assignments: null, diagnostics: Object.freeze(["Kenar bandı atama listesi geçerli bir dizi olmalıdır."]) };
    }
    length = descriptorLength;
    if (length > MAX_ASSIGNMENTS) {
      return { assignments: null, diagnostics: Object.freeze(["Kenar bandı atama listesi 10000 kayıt sınırını aşamaz."]) };
    }
    const arrayKeys = Object.keys(value);
    const arrayNames = Object.getOwnPropertyNames(value);
    if (arrayKeys.length !== length || arrayNames.length !== length + 1 || Object.getOwnPropertySymbols(value).length !== 0) {
      return { assignments: null, diagnostics: Object.freeze(["Kenar bandı atama listesi yoğun ve yalnızca JSON veri alanları içermelidir."]) };
    }
  } catch (error) {
    const message = safeThrownMessage(error, "");
    return {
      assignments: null,
      diagnostics: Object.freeze([message !== "" ? message : "Kenar bandı atama listesi güvenli biçimde incelenemedi."])
    };
  }

  const seen = new Set<string>();
  const assignments: ProjectEdgeBandingFileAssignment[] = [];
  for (let index = 0; index < length; index += 1) {
    let itemDescriptor: PropertyDescriptor | undefined;
    try {
      itemDescriptor = Object.getOwnPropertyDescriptor(value, String(index));
    } catch (error) {
      const message = safeThrownMessage(error, "");
      return {
        assignments: null,
        diagnostics: Object.freeze([message !== ""
          ? message
          : "Kenar bandı atamasının " + (index + 1) + ". kaydı güvenli biçimde incelenemedi."])
      };
    }
    if (!itemDescriptor || !itemDescriptor.enumerable || !("value" in itemDescriptor)) {
      return { assignments: null, diagnostics: Object.freeze(["Kenar bandı atamasının " + (index + 1) + ". kaydı veri alanı olmalıdır."]) };
    }
    const entry = itemDescriptor.value;
    // DOM-443: a revoked/opaque entry must surface its entry-label diagnostic,
    // not the whole-entry generic from the caller's catch.
    let entryIsRecord = false;
    try {
      entryIsRecord = isRecord(entry);
    } catch {
      return { assignments: null, diagnostics: Object.freeze(["Kenar bandı atamasının " + (index + 1) + ". kaydı güvenli biçimde incelenemedi."]) };
    }
    if (!entryIsRecord) {
      return { assignments: null, diagnostics: Object.freeze(["Kenar bandı atamasının " + (index + 1) + ". kaydı geçerli bir nesne olmalıdır."]) };
    }
    const entryKeys = assertPlainJsonRecord(entry, "Kenar bandı ataması");
    const allowed = version === 1 ? assignmentKeysV1 : assignmentKeysV2;
    const unknownKey = entryKeys.find((key) => !allowed.has(key));
    if (unknownKey !== undefined) {
      return { assignments: null, diagnostics: Object.freeze(["Kenar bandı atamasında desteklenmeyen alan: " + unknownKey + "."]) };
    }
    const partId = readOwnEnumerableDataProperty(entry, "partId");
    if (typeof partId !== "string" || partId.trim() === "" || partId.trim() !== partId || !partIdPattern.test(partId)) {
      return { assignments: null, diagnostics: Object.freeze(["Kenar bandı atamasının parça kimliği geçersiz."]) };
    }
    const edgeBandingId = readOwnEnumerableDataProperty(entry, "edgeBandingId");
    if (
      typeof edgeBandingId !== "string" ||
      edgeBandingId.trim() === "" ||
      edgeBandingId.trim() !== edgeBandingId ||
      !edgeBandingIdPattern.test(edgeBandingId)
    ) {
      return { assignments: null, diagnostics: Object.freeze([partId + " kenar bandı katalog kimliği geçersiz."]) };
    }
    const unit = readOwnEnumerableDataProperty(entry, "unit");
    if (unit !== "mm" && unit !== "m") {
      return { assignments: null, diagnostics: Object.freeze([partId + " kenar bandı birimi yalnızca mm veya m olabilir."]) };
    }
    const edgeValue = readOwnEnumerableDataProperty(entry, "edge");
    let edge: ProjectEdgeBandingFileEdge | undefined;
    if (version === 2 && edgeValue !== undefined) {
      if (typeof edgeValue !== "string" || !(EDGE_KEYS as readonly string[]).includes(edgeValue)) {
        return { assignments: null, diagnostics: Object.freeze([partId + " kenar bandı yönü top, bottom, left veya right olmalıdır."]) };
      }
      edge = edgeValue as ProjectEdgeBandingFileEdge;
    }
    const key = JSON.stringify([partId, edge ?? null]);
    if (seen.has(key)) {
      return {
        assignments: null,
        diagnostics: Object.freeze([partId + (edge ? " " + edge : "") + " için yinelenen kenar bandı ataması."])
      };
    }
    seen.add(key);
    assignments.push({ partId, edgeBandingId, unit, ...(edge === undefined ? {} : { edge }) });
  }
  return { assignments: freezeAssignments(assignments), diagnostics: Object.freeze([]) };
}

function resultStatus(assignments: readonly ProjectEdgeBandingFileAssignment[]): "empty" | "ready" {
  return assignments.length === 0 ? "empty" : "ready";
}

/**
 * Reads the edge-band extension from a project envelope without changing unrelated fields.
 * JSON v1 accepts whole-Part assignments only; JSON v2 also accepts directional overrides.
 * Geometry, Part existence and optional edge-band catalogue membership checks remain the production aggregator's responsibility.
 */
export function readProjectEdgeBandingAssignmentsFromProjectFile(
  projectValue: unknown
): ProjectEdgeBandingProjectFileReadResult {
  try {
    const envelope = inspectProjectEnvelope(projectValue);
    if ("error" in envelope) return blockedRead(envelope.error);
    const descriptor = Object.getOwnPropertyDescriptor(envelope.project, PROJECT_EDGE_BANDING_ASSIGNMENTS_FIELD);
    if (!descriptor && envelope.version === 1) {
      return Object.freeze({
        status: "legacy" as const,
        projectVersion: 1,
        assignments: null,
        diagnostics: Object.freeze([])
      });
    }
    if (descriptor && (!descriptor.enumerable || !("value" in descriptor))) {
      return blockedRead("Kenar bandı proje uzantısı own enumerable data property olmalıdır.");
    }
    const rawAssignments = descriptor ? descriptor.value : [];
    const validated = validateAssignments(rawAssignments, envelope.version);
    if (validated.assignments === null) return blockedRead(validated.diagnostics[0] ?? "Kenar bandı atamaları doğrulanamadı.");
    return Object.freeze({
      status: resultStatus(validated.assignments),
      projectVersion: envelope.version,
      assignments: validated.assignments,
      diagnostics: Object.freeze([])
    });
  } catch (error) {
    return blockedRead(safeThrownMessage(error, "Kenar bandı atamaları güvenli biçimde okunamadı."));
  }
}

/**
 * Updates only the edge-band extension on an existing project envelope.
 * JSON v1 rejects directional assignments; callers must explicitly migrate to v2.
 * The input project and nested source fields are never mutated.
 */
export function updateProjectEdgeBandingAssignmentsInProjectFile(
  projectValue: unknown,
  assignmentsValue: unknown
): ProjectEdgeBandingProjectFileUpdateResult {
  try {
    const envelope = inspectProjectEnvelope(projectValue);
    if ("error" in envelope) return blockedUpdate(envelope.error);
    const existing = readProjectEdgeBandingAssignmentsFromProjectFile(projectValue);
    if (existing.status === "blocked") {
      return blockedUpdate(existing.diagnostics[0] ?? "Mevcut kenar bandı uzantısı doğrulanamadı; üzerine yazılamaz.");
    }
    const validated = validateAssignments(assignmentsValue, envelope.version);
    if (validated.assignments === null) {
      return blockedUpdate(validated.diagnostics[0] ?? "Kenar bandı atamaları doğrulanamadı.");
    }
    const projectCopy = copyProjectDataProperties(envelope.project);
    Object.defineProperty(projectCopy, PROJECT_EDGE_BANDING_ASSIGNMENTS_FIELD, {
      value: validated.assignments,
      enumerable: true,
      configurable: true,
      writable: true
    });
    const project = Object.freeze(projectCopy);
    return Object.freeze({
      status: resultStatus(validated.assignments),
      project,
      assignments: validated.assignments,
      diagnostics: Object.freeze([])
    });
  } catch (error) {
    return blockedUpdate(safeThrownMessage(error, "Kenar bandı atamaları güvenli biçimde güncellenemedi."));
  }
}
