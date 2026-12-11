import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import type {
  CabinetProjectProductionReport
} from "./projectProduction.ts";
import { validateSheetNestingInput } from "./sheetNestingInput.ts";
import type {
  SheetGrainDirection,
  SheetNestingBatchResult,
  SheetNestingSheet
} from "./sheetNestingInput.ts";

export interface ProjectSheetNestingInputRequest {
  schemaVersion: 1;
  productionReport: CabinetProjectProductionReport;
  sheet: SheetNestingSheet;
  kerfMm: number;
  /** Omitted means all project Part rows; an explicit list creates one stock batch. */
  partIds?: readonly string[];
  /** Explicit grain overrides, primarily for legacy Part rows without stored grain direction. */
  grainDirectionsByPartId?: Readonly<Record<string, SheetGrainDirection>>;
}

export interface ProjectSheetNestingInputReport {
  schemaVersion: 1;
  status: "ready" | "blocked";
  /** Validated stock-sheet input only; this is not a placed nesting layout. */
  result: SheetNestingBatchResult | null;
  /** Part IDs represented by result.parts, in project source order. */
  sourcePartIds: string[];
  /** Project Part IDs deliberately left outside this one-material/one-thickness batch. */
  excludedPartIds: string[];
  diagnostics: string[];
}

type RecordValue = Record<string, unknown>;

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
  "sheet",
  "kerfMm",
  "partIds",
  "grainDirectionsByPartId"
]);
const MAX_PROJECT_NESTING_PARTS = 100_000;
const MAX_PROJECT_NESTING_RECORD_KEYS = 100_000;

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
    if (keys.length > MAX_PROJECT_NESTING_RECORD_KEYS) {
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
      throw createSafeValidationError(label + " yoğun ve ek özelliksiz olmalıdır.");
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
        throw createSafeValidationError(label + " own enumerable data property içermelidir.");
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

function blocked(
  message: string,
  sourcePartIds: string[] = [],
  excludedPartIds: string[] = []
): ProjectSheetNestingInputReport {
  return {
    schemaVersion: 1,
    status: "blocked",
    result: null,
    sourcePartIds,
    excludedPartIds,
    diagnostics: [message]
  };
}

/**
 * Maps one explicit project Part selection into a validated single-stock-sheet batch.
 *
 * Part identity, quantity and mm dimensions are carried without reinterpretation.
 * Legacy parts without stored grain direction require a caller-supplied override.
 * Through-cutout geometry is blocked; kerf is validated and retained but is not
 * consumed by a placement algorithm in this input-only stage.
 */
export function createProjectSheetNestingInput(
  value: unknown
): ProjectSheetNestingInputReport {
  let selectedPartIds: string[] = [];
  let excludedPartIds: string[] = [];

  try {
    const request = copyDataRecord(
      requireRecord(value, "Proje levha yerleşim isteği"),
      "Proje levha yerleşim isteği",
      REQUEST_KEYS
    );

    if (request.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen proje levha yerleşim şema sürümü.");
    }

    const productionReport = copyDataRecord(
      requireRecord(request.productionReport, "Proje üretim raporu"),
      "Proje üretim raporu"
    );
    if (productionReport.schemaVersion !== 1) {
      throw createSafeValidationError("Desteklenmeyen proje üretim raporu şema sürümü.");
    }
    if (productionReport.status !== "ready") {
      const detail = typeof productionReport.firstError === "string"
        ? productionReport.firstError
        : "Proje üretim raporu ready durumunda değil.";
      throw createSafeValidationError(detail);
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
    const denseParts = copyDenseValueList(
      productionResult.parts,
      "Proje üretim parçaları",
      MAX_PROJECT_NESTING_PARTS
    );
    if (denseParts.length === 0) {
      throw createSafeValidationError("Levha yerleşimi için projede üretim parçası bulunmuyor.");
    }

    const sourceParts = denseParts.map((rawPart, index) => {
      const partLabel = "Proje üretim listesinin " + (index + 1) + ". parçası";
      const part = copyDataRecord(requireRecord(rawPart, partLabel), partLabel);
      const id = requireIdentifier(part.id, "Proje üretim parçası kimliği");
      return { id, part };
    });

    const sourceIdSet = new Set<string>();
    for (const sourcePart of sourceParts) {
      if (sourceIdSet.has(sourcePart.id)) {
        throw createSafeValidationError("Proje üretim listesinde yinelenen parça kimliği: " + sourcePart.id + ".");
      }
      sourceIdSet.add(sourcePart.id);
    }

    if (request.partIds === undefined) {
      selectedPartIds = sourceParts.map((sourcePart) => sourcePart.id);
    } else {
      const densePartIds = copyDenseValueList(
        request.partIds,
        "Levha batch parça seçimi",
        MAX_PROJECT_NESTING_PARTS
      );
      if (densePartIds.length === 0) {
        throw createSafeValidationError("Levha batch parça seçimi boş olmayan bir kimlik listesi olmalıdır.");
      }

      const selectedSet = new Set<string>();
      selectedPartIds = densePartIds.map((rawId, index) => {
        const id = requireIdentifier(rawId, "Seçilen " + (index + 1) + ". parça kimliği");
        if (selectedSet.has(id)) {
          throw createSafeValidationError("Levha batch seçiminde yinelenen parça kimliği: " + id + ".");
        }
        if (!sourceIdSet.has(id)) {
          throw createSafeValidationError("Levha batch seçimi projede bulunmayan parça kimliğini içeriyor: " + id + ".");
        }
        selectedSet.add(id);
        return id;
      });
    }

    const selectedSet = new Set(selectedPartIds);
    const selectedParts = sourceParts.filter((sourcePart) => selectedSet.has(sourcePart.id));
    excludedPartIds = sourceParts
      .filter((sourcePart) => !selectedSet.has(sourcePart.id))
      .map((sourcePart) => sourcePart.id);
    selectedPartIds = selectedParts.map((sourcePart) => sourcePart.id);

    let grainOverrides: RecordValue = {};
    if (request.grainDirectionsByPartId !== undefined) {
      grainOverrides = copyDataRecord(
        requireRecord(request.grainDirectionsByPartId, "Parça damar yönü eşlemesi"),
        "Parça damar yönü eşlemesi"
      );
    }

    const unknownGrainPartId = Object.keys(grainOverrides).find(
      (id) => !selectedSet.has(id)
    );
    if (unknownGrainPartId !== undefined) {
      throw createSafeValidationError(
        "Damar yönü eşlemesi seçili batch içinde olmayan parça kimliğini içeriyor: " +
        unknownGrainPartId + "."
      );
    }

    const nestingParts = selectedParts.map(({ id, part }) => {
      if (part.panelGeometry !== undefined) {
        throw createSafeValidationError(
          id + " parçası panel kesit geometrisi içeriyor; bu aşamada yalnızca rectangular parça kabul edilir."
        );
      }
      if (part.geometry !== undefined && part.geometry !== "rectangular") {
        throw createSafeValidationError(id + " parçasının geometrisi rectangular değil.");
      }

      const grainDirection = Object.prototype.hasOwnProperty.call(grainOverrides, id)
        ? grainOverrides[id]
        : part.grainDirection;

      if (grainDirection === undefined) {
        throw createSafeValidationError(
          id + " parçası için damar yönü açıkça belirtilmelidir; varsayılan yön üretilmez."
        );
      }

      return {
        id,
        materialId: part.materialId,
        widthMm: part.width,
        lengthMm: part.length,
        thicknessMm: part.thickness,
        quantity: part.quantity,
        grainDirection,
        geometry: "rectangular"
      };
    });

    let sheetValue: unknown;
    try {
      sheetValue = isRecord(request.sheet) ? copyDataRecord(request.sheet, "Levha") : request.sheet;
    } catch (error) {
      const message = safeThrownMessage(error, "");
      if (message !== "") throw createSafeValidationError(message);
      throw createSafeValidationError("Levha güvenli biçimde incelenemedi.");
    }

    const validation = validateSheetNestingInput({
      schemaVersion: 1,
      sheet: sheetValue,
      kerfMm: request.kerfMm,
      parts: nestingParts
    });

    if (validation.status === "blocked") {
      return blocked(
        validation.diagnostics.join(" "),
        selectedPartIds,
        excludedPartIds
      );
    }
    if (validation.status === "empty") {
      return blocked(
        "Levha batch için en az bir seçili üretim parçası gereklidir.",
        selectedPartIds,
        excludedPartIds
      );
    }

    return {
      schemaVersion: 1,
      status: "ready",
      result: validation.result,
      sourcePartIds: selectedPartIds,
      excludedPartIds,
      diagnostics: []
    };
  } catch (error) {
    return blocked(
      safeThrownMessage(error, "Proje levha yerleşim girdisi güvenli biçimde doğrulanamadı."),
      selectedPartIds,
      excludedPartIds
    );
  }
}
