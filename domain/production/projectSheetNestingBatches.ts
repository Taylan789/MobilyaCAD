import type { CabinetProjectProductionReport } from "./projectProduction.ts";
import { readProductionDiagnostics } from "./projectSheetCutPlanExport.ts";
import type { ProjectSheetCutPlanExportDiagnostic } from "./projectSheetCutPlanExport.ts";
import { createProjectSheetNestingInput } from "./projectSheetNestingInput.ts";
import type {
  SheetGrainDirection,
  SheetNestingBatchResult,
  SheetNestingSheet
} from "./sheetNestingInput.ts";
import { createProjectPartSnapshot, type ProjectPartSnapshot } from "./projectPartSnapshot.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

export interface ProjectSheetNestingStockDefinition {
  sheet: SheetNestingSheet;
  kerfMm: number;
  /** Explicit grain overrides for legacy Part rows that do not store a direction. */
  grainDirectionsByPartId?: Readonly<Record<string, SheetGrainDirection>>;
}

export interface ProjectSheetNestingBatchesRequest {
  schemaVersion: 1;
  productionReport: CabinetProjectProductionReport;
  /** Omitted means every project Part; otherwise only these unique IDs are selected. */
  partIds?: readonly string[];
  /** Exactly one user-defined stock-sheet/kerf definition is required per selected group. */
  stockSheets: readonly ProjectSheetNestingStockDefinition[];
}

export interface ProjectSheetNestingBatchGroup {
  materialId: string;
  thicknessMm: number;
  /** Selected source Part IDs in project order. */
  sourcePartIds: string[];
  batch: SheetNestingBatchResult;
}

export interface ProjectSheetNestingBatchesResult {
  schemaVersion: 1;
  batches: ProjectSheetNestingBatchGroup[];
}

export interface ProjectSheetNestingBatchesReport {
  schemaVersion: 1;
  status: "ready" | "blocked";
  /** All groups are returned together, or null when any group is invalid. */
  result: ProjectSheetNestingBatchesResult | null;
  sourcePartIds: string[];
  /** Project Part IDs not selected by the caller. */
  excludedPartIds: string[];
  /** Complete project Part snapshot, including Parts excluded from this nesting selection. */
  projectPartSnapshot?: ProjectPartSnapshot;
  diagnostics: string[];
  /** Validated production diagnostics retained when the source project is blocked. */
  productionDiagnostics?: ProjectSheetCutPlanExportDiagnostic[];
}

type RecordValue = Record<string, unknown>;
type SourcePart = { id: string; part: RecordValue };
type PartGroup = {
  materialId: string;
  thicknessMm: number;
  parts: SourcePart[];
};
type StockDefinition = {
  sheet: unknown;
  kerfMm: unknown;
  grainDirectionsByPartId: unknown;
};

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireRecord(value: unknown, label: string): RecordValue {
  try {
    if (!isRecord(value)) {
      throw createSafeValidationError(label + " geçerli bir nesne olmalıdır.");
    }
    return value;
  } catch (error) {
    const message = safeThrownMessage(error, "");
    if (message !== "") throw createSafeValidationError(message);
    throw createSafeValidationError(label + " güvenli biçimde incelenemedi.");
  }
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

const REQUEST_KEYS = new Set([
  "schemaVersion",
  "productionReport",
  "partIds",
  "stockSheets"
]);
const STOCK_DEFINITION_KEYS = new Set(["sheet", "kerfMm", "grainDirectionsByPartId"]);
const SHEET_KEYS = new Set([
  "materialId",
  "widthMm",
  "lengthMm",
  "thicknessMm",
  "grainDirection"
]);
const MAX_BATCH_LIST_ITEMS = 100_000;
const MAX_BATCH_RECORD_KEYS = 100_000;

function copyDataRecord(
  value: RecordValue,
  label: string,
  allowedKeys?: ReadonlySet<string>
): RecordValue {
  try {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw createSafeValidationError(label + " düz JSON nesnesi olmalıdır.");
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length > MAX_BATCH_RECORD_KEYS) {
      throw createSafeValidationError(label + " alanları güvenli biçimde incelenemedi.");
    }
    const copy = Object.create(null) as RecordValue;
    for (const key of keys) {
      if (typeof key !== "string") {
        throw createSafeValidationError(label + " alanları yalnızca metin anahtarı içermelidir.");
      }
      if (allowedKeys !== undefined && !allowedKeys.has(key)) {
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

function copyDenseValueList(value: unknown, label: string, maximum: number): unknown[] {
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
      length > maximum
    ) {
      throw createSafeValidationError(label + " bir liste olmalıdır ve " + maximum + " kaydı aşmamalıdır.");
    }
    const keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1) {
      throw createSafeValidationError(label + " boş veya erişimci öğe ya da ek alan taşıyamaz.");
    }
    for (const key of keys) {
      if (key === "length") continue;
      if (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= length) {
        throw createSafeValidationError(label + " yalnızca sıralı indeks içermelidir.");
      }
    }
    const copied: unknown[] = [];
    for (let index = 0; index < length; index += 1) {
      const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
        throw createSafeValidationError(label + " boş veya erişimci öğe taşıyamaz; own enumerable data property olmalıdır.");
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

/** Uses the same 0.1 mm half-up normalization as the single-sheet validator. */
function normalizeThicknessMm(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    throw createSafeValidationError(label + " sıfırdan büyük ve sonlu bir mm değeri olmalıdır.");
  }

  const scaled = value * 10;
  if (!Number.isFinite(scaled)) {
    throw createSafeValidationError(label + " 0.1 mm normalizasyon aralığını aşıyor.");
  }

  const normalized = Math.round(scaled + Number.EPSILON * 10) / 10;
  if (!Number.isFinite(normalized) || normalized <= 0) {
    throw createSafeValidationError(label + " 0.1 mm normalizasyonundan sonra geçerli kalmalıdır.");
  }
  return normalized;
}

function groupKey(materialId: string, thicknessMm: number): string {
  return JSON.stringify([materialId, thicknessMm.toFixed(1)]);
}

function blocked(
  diagnostics: string[],
  sourcePartIds: string[] = [],
  excludedPartIds: string[] = [],
  productionDiagnostics: ProjectSheetCutPlanExportDiagnostic[] = []
): ProjectSheetNestingBatchesReport {
  return {
    schemaVersion: 1,
    status: "blocked",
    result: null,
    sourcePartIds,
    excludedPartIds,
    diagnostics,
    ...(productionDiagnostics.length === 0 ? {} : { productionDiagnostics })
  };
}

/**
 * Partitions an explicit project Part selection by catalog material ID and
 * normalized thickness. Every group needs its own user-defined sheet and kerf.
 *
 * Each group is passed through the existing single-sheet validator. The function
 * returns no partial batch set: one missing or invalid group blocks the aggregate.
 * Kerf is validated and retained, but this input stage does not place parts or
 * consume kerf in a layout algorithm.
 */
export function createProjectSheetNestingBatches(
  value: unknown
): ProjectSheetNestingBatchesReport {
  let selectedPartIds: string[] = [];
  let excludedPartIds: string[] = [];

  try {
    const request = copyDataRecord(
      requireRecord(value, "Proje levha batch gruplama isteği"),
      "Proje levha batch gruplama isteği",
      REQUEST_KEYS
    );

    if (request.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen proje levha batch gruplama şema sürümü.");
    }

    const productionReport = copyDataRecord(
      requireRecord(request.productionReport, "Proje üretim raporu"),
      "Proje üretim raporu"
    );
    if (productionReport.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen proje üretim raporu şema sürümü.");
    }
    if (productionReport.status !== "ready") {
      const productionDiagnostics = readProductionDiagnostics(productionReport);
      const detail = typeof productionReport.firstError === "string"
        ? productionReport.firstError
        : "Proje üretim raporu ready durumunda değil.";
      return blocked([detail], selectedPartIds, excludedPartIds, productionDiagnostics);
    }

    const productionResult = copyDataRecord(
      requireRecord(productionReport.result, "Proje üretim sonucu"),
      "Proje üretim sonucu"
    );
    if (productionResult.schemaVersion !== 1) {
      throw createSafeValidationError("Proje üretim sonucu geçerli bir v1 Part listesi içermelidir.");
    }
    let partsIsList = false;
    try {
      partsIsList = Array.isArray(productionResult.parts);
    } catch {
      throw createSafeValidationError("Proje üretim parçaları güvenli biçimde incelenemedi.");
    }
    if (!partsIsList) {
      throw createSafeValidationError("Proje üretim sonucu geçerli bir v1 Part listesi içermelidir.");
    }
    const rawParts = copyDenseValueList(
      productionResult.parts,
      "Proje üretim parçası listesi",
      MAX_BATCH_LIST_ITEMS
    );
    if (rawParts.length === 0) {
      throw createSafeValidationError("Levha batch gruplaması için projede üretim parçası bulunmuyor.");
    }

    const sourceParts: SourcePart[] = rawParts.map((rawPart, index) => {
      const partLabel = "Proje üretim listesinin " + (index + 1) + ". parçası";
      const part = copyDataRecord(requireRecord(rawPart, partLabel), partLabel);
      const id = requireIdentifier(part.id, "Proje üretim parçası kimliği");
      return { id, part };
    });

    const sourceIdSet = new Set<string>();
    for (const sourcePart of sourceParts) {
      if (sourceIdSet.has(sourcePart.id)) {
        throw createSafeValidationError(
          "Proje üretim listesinde yinelenen parça kimliği: " +
          sourcePart.id +
          "."
        );
      }
      sourceIdSet.add(sourcePart.id);
    }

    if (request.partIds === undefined) {
      selectedPartIds = sourceParts.map((sourcePart) => sourcePart.id);
    } else {
      const rawRequestedIds = copyDenseValueList(
        request.partIds,
        "Levha batch parça seçimi",
        MAX_BATCH_LIST_ITEMS
      );
      if (rawRequestedIds.length === 0) {
        throw createSafeValidationError("Levha batch parça seçimi boş olmayan bir kimlik listesi olmalıdır.");
      }
      const requestedIds = new Set<string>();
      for (let index = 0; index < rawRequestedIds.length; index += 1) {
        const id = requireIdentifier(
          rawRequestedIds[index],
          "Seçilen " + (index + 1) + ". parça kimliği"
        );
        if (requestedIds.has(id)) {
          throw createSafeValidationError("Levha batch seçiminde yinelenen parça kimliği: " + id + ".");
        }
        if (!sourceIdSet.has(id)) {
          throw createSafeValidationError(
            "Levha batch seçimi projede bulunmayan parça kimliğini içeriyor: " +
            id +
            "."
          );
        }
        requestedIds.add(id);
      }
      selectedPartIds = sourceParts
        .filter((sourcePart) => requestedIds.has(sourcePart.id))
        .map((sourcePart) => sourcePart.id);
    }

    const selectedSet = new Set(selectedPartIds);
    const selectedParts = sourceParts.filter((sourcePart) => selectedSet.has(sourcePart.id));
    excludedPartIds = sourceParts
      .filter((sourcePart) => !selectedSet.has(sourcePart.id))
      .map((sourcePart) => sourcePart.id);

    if (selectedParts.length === 0) {
      throw createSafeValidationError("Levha batch gruplaması için en az bir seçili Part gereklidir.");
    }

    const rawStockSheets = copyDenseValueList(
      request.stockSheets,
      "Levha tanımı listesi",
      MAX_BATCH_LIST_ITEMS
    );
    if (rawStockSheets.length === 0) {
      throw createSafeValidationError("Her malzeme/kalınlık grubu için açık levha ve kerf tanımı gereklidir.");
    }

    // Resolve selection provenance before the bounded full-project snapshot can fail.
    const projectPartSnapshot = createProjectPartSnapshot(sourceParts.map((sourcePart) => sourcePart.part));

    const groups = new Map<string, PartGroup>();
    for (const sourcePart of selectedParts) {
      const materialId = requireIdentifier(
        sourcePart.part.materialId,
        sourcePart.id + " malzeme kimliği"
      );
      const thicknessMm = normalizeThicknessMm(
        sourcePart.part.thickness,
        sourcePart.id + " kalınlığı"
      );
      const key = groupKey(materialId, thicknessMm);
      const group = groups.get(key);
      if (group) {
        group.parts.push(sourcePart);
      } else {
        groups.set(key, { materialId, thicknessMm, parts: [sourcePart] });
      }
    }

    const definitions = new Map<string, StockDefinition>();
    for (let index = 0; index < rawStockSheets.length; index += 1) {
      const definitionLabel = "Levha tanımının " + (index + 1) + ". kaydı";
      const rawDefinition = copyDataRecord(
        requireRecord(rawStockSheets[index], definitionLabel),
        "Levha tanımı",
        STOCK_DEFINITION_KEYS
      );

      const sheetLabel = "Levha tanımının " + (index + 1) + ". levhası";
      const sheet = copyDataRecord(
        requireRecord(rawDefinition.sheet, sheetLabel),
        "Levha",
        SHEET_KEYS
      );
      const materialId = requireIdentifier(
        sheet.materialId,
        "Levha malzeme kimliği"
      );
      const thicknessMm = normalizeThicknessMm(
        sheet.thicknessMm,
        "Levha kalınlığı"
      );
      const key = groupKey(materialId, thicknessMm);
      if (definitions.has(key)) {
        throw createSafeValidationError(
          materialId +
          " / " +
          thicknessMm +
          " mm grubu için yinelenen levha tanımı var."
        );
      }

      definitions.set(key, {
        sheet,
        kerfMm: rawDefinition.kerfMm,
        grainDirectionsByPartId: rawDefinition.grainDirectionsByPartId
      });
    }

    const diagnostics: {
      materialId: string;
      thicknessMm: number;
      message: string;
    }[] = [];
    const batches: ProjectSheetNestingBatchGroup[] = [];

    for (const [key, group] of groups) {
      const definition = definitions.get(key);
      if (!definition) {
        diagnostics.push({
          materialId: group.materialId,
          thicknessMm: group.thicknessMm,
          message:
            group.materialId +
            " / " +
            group.thicknessMm +
            " mm grubu için kullanıcı tarafından tanımlanmış levha ve kerf bulunmuyor."
        });
        continue;
      }

      const batch = createProjectSheetNestingInput({
        schemaVersion: 1,
        productionReport,
        sheet: definition.sheet,
        kerfMm: definition.kerfMm,
        partIds: group.parts.map((sourcePart) => sourcePart.id),
        ...(definition.grainDirectionsByPartId === undefined
          ? {}
          : { grainDirectionsByPartId: definition.grainDirectionsByPartId })
      });

      if (batch.status !== "ready" || batch.result === null) {
        diagnostics.push({
          materialId: group.materialId,
          thicknessMm: group.thicknessMm,
          message:
            group.materialId +
            " / " +
            group.thicknessMm +
            " mm grubu: " +
            batch.diagnostics.join(" ")
        });
        continue;
      }

      batches.push({
        materialId: group.materialId,
        thicknessMm: group.thicknessMm,
        sourcePartIds: batch.sourcePartIds,
        batch: batch.result
      });
    }

    for (const key of definitions.keys()) {
      if (!groups.has(key)) {
        const definition = definitions.get(key);
        if (!definition) continue;
        const sheet = requireRecord(definition.sheet, "Levha");
        const materialId = requireIdentifier(
          sheet.materialId,
          "Levha malzeme kimliği"
        );
        const thicknessMm = normalizeThicknessMm(
          sheet.thicknessMm,
          "Levha kalınlığı"
        );
        diagnostics.push({
          materialId,
          thicknessMm,
          message:
            materialId +
            " / " +
            String(sheet.thicknessMm) +
            " mm levha tanımı seçili Part gruplarından hiçbirine karşılık gelmiyor."
        });
      }
    }

    diagnostics.sort((left, right) => {
      if (left.materialId !== right.materialId) {
        return left.materialId < right.materialId ? -1 : 1;
      }
      if (left.thicknessMm !== right.thicknessMm) {
        return left.thicknessMm < right.thicknessMm ? -1 : 1;
      }
      return left.message < right.message ? -1 : left.message > right.message ? 1 : 0;
    });
    const diagnosticMessages = diagnostics.map((entry) => entry.message);

    if (diagnosticMessages.length > 0) {
      return blocked(diagnosticMessages, selectedPartIds, excludedPartIds);
    }

    return {
      schemaVersion: 1,
      status: "ready",
      result: {
        schemaVersion: 1,
        batches
      },
      sourcePartIds: selectedPartIds,
      excludedPartIds,
      projectPartSnapshot,
      diagnostics: []
    };
  } catch (error) {
    return blocked(
      [safeThrownMessage(error, "Proje levha batch girdisi güvenli biçimde doğrulanamadı.")],
      selectedPartIds,
      excludedPartIds
    );
  }
}
