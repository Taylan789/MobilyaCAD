import { preflightJsonDuplicateObjectKeys } from "./jsonDuplicateKeyPreflight.ts";
import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";
import {
  parseProjectQuoteRevisionComparisonFile,
  serializeProjectQuoteRevisionComparisonFile,
  PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES,
  PROJECT_QUOTE_REVISION_COMPARISON_MAX_LINE_CHANGES
} from "./projectQuoteRevisionComparisonFile.ts";
import type {
  ProjectQuoteCostCategory,
  ProjectQuoteRevisionComparison,
  ProjectQuoteRevisionCostLineSnapshot,
  ProjectQuoteRevisionLineChange,
  ProjectQuoteRevisionMaterialYieldBasisSnapshot,
  ProjectQuoteRevisionMaterialYieldGroupChange
} from "./projectQuoteRevision.ts";

export const PROJECT_QUOTE_REVISION_COMPARISON_CSV_FORMAT = "MobilyaCADQuoteRevisionComparisonCsv" as const;
export const PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION = 5 as const;

const legacyColumnsV1 = [
  "format", "formatVersion", "rowType", "projectId",
  "fromRevisionId", "fromRevisionNumber", "toRevisionId", "toRevisionNumber",
  "currencyCode", "fromGrandTotalMinor", "toGrandTotalMinor", "grandTotalDeltaMinor",
  "category", "categoryDeltaMinor", "changeType",
  "fromDescription", "toDescription", "fromQuantity", "toQuantity",
  "fromUnit", "toUnit", "fromUnitPriceMinor", "toUnitPriceMinor",
  "fromLineTotalMinor", "toLineTotalMinor", "fromLineCurrencyCode", "toLineCurrencyCode",
  "fromSourceReference", "toSourceReference", "fromSourceType", "toSourceType",
  "fromSourceId", "toSourceId", "fromTariffId", "toTariffId",
  "fromSourcePartIds", "toSourcePartIds", "fromEdgeDirection", "toEdgeDirection"
] as const;

const legacyColumnsV2 = [
  ...legacyColumnsV1,
  "fromRollCount", "toRollCount", "fromRollLengthMm", "toRollLengthMm",
  "fromPurchasedLengthMm", "toPurchasedLengthMm", "fromFurnitureIds", "toFurnitureIds",
  "fromPlanSourceReference", "toPlanSourceReference", "fromPriceSourceReference", "toPriceSourceReference"
] as const;

const legacyColumnsV3 = [
  ...legacyColumnsV2,
  "fromResourceType", "toResourceType", "fromResourceId", "toResourceId", "fromResourceUnit", "toResourceUnit"
] as const;
const hardwareBomColumns = [
  "fromHardwareId", "toHardwareId", "fromHardwareUnit", "toHardwareUnit",
  "fromHardwareFurnitureIds", "toHardwareFurnitureIds",
  "fromHardwareSourceReferences", "toHardwareSourceReferences"
] as const;
const legacyColumnsV4 = [...legacyColumnsV3, ...hardwareBomColumns] as const;
const yieldComparisonColumns = ["yieldBasisJson", "yieldGroupJson"] as const;
export const PROJECT_QUOTE_REVISION_COMPARISON_CSV_COLUMNS = [
  ...legacyColumnsV4, ...yieldComparisonColumns
] as const;

export interface ProjectQuoteRevisionComparisonCsvSerializationResult {
  status: "ready" | "blocked";
  csv: string | null;
  diagnostics: readonly string[];
}

export interface ProjectQuoteRevisionComparisonCsvParseResult {
  status: "ready" | "blocked";
  /** CSV header version, available only on success; non-enumerable to preserve strict serializer compatibility. */
  formatVersion?: 1 | 2 | 3 | 4 | 5;
  comparison: ProjectQuoteRevisionComparison | null;
  diagnostics: readonly string[];
}

const categories: readonly ProjectQuoteCostCategory[] = [
  "material", "hardware", "labor", "operation", "waste", "profit"
];
const columns = PROJECT_QUOTE_REVISION_COMPARISON_CSV_COLUMNS;
const columnIndex = new Map<string, number>(columns.map((column, index) => [column, index] as const));
const legacyColumnIndexV1 = new Map<string, number>(legacyColumnsV1.map((column, index) => [column, index] as const));
const legacyColumnIndexV2 = new Map<string, number>(legacyColumnsV2.map((column, index) => [column, index] as const));
const legacyColumnIndexV3 = new Map<string, number>(legacyColumnsV3.map((column, index) => [column, index] as const));
const legacyColumnIndexV4 = new Map<string, number>(legacyColumnsV4.map((column, index) => [column, index] as const));
const lineColumns = columns.slice(15, -yieldComparisonColumns.length);
const maximumYieldGroupChanges = 10_000;
const sideRequiredFields = [
  "Description", "Quantity", "Unit", "UnitPriceMinor", "LineTotalMinor",
  "LineCurrencyCode", "SourceType", "SourceId"
] as const;
const maximumCsvRecords = 8 + PROJECT_QUOTE_REVISION_COMPARISON_MAX_LINE_CHANGES + maximumYieldGroupChanges;
const csvLineChangeLimitMessage = "CSV teklif satırı farkı " +
  PROJECT_QUOTE_REVISION_COMPARISON_MAX_LINE_CHANGES.toLocaleString("tr-TR") + " sınırını aşıyor.";

type CsvRowType = "total" | "category" | "line" | "yield-group";

function blockedSerialization(message: string): ProjectQuoteRevisionComparisonCsvSerializationResult {
  return Object.freeze({ status: "blocked" as const, csv: null, diagnostics: Object.freeze([message]) });
}

function blockedParse(message: string): ProjectQuoteRevisionComparisonCsvParseResult {
  return Object.freeze({ status: "blocked" as const, comparison: null, diagnostics: Object.freeze([message]) });
}

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  return '"' + text.replace(/"/g, '""') + '"';
}

function csvRow(values: readonly unknown[]): string {
  return values.map(csvCell).join(",");
}

function utf8ByteLength(value: string): number {
  let byteLength = 0;
  for (let index = 0; index < value.length; index += 1) {
    const codeUnit = value.charCodeAt(index);
    if (codeUnit <= 0x7f) {
      byteLength += 1;
    } else if (codeUnit <= 0x7ff) {
      byteLength += 2;
    } else if (codeUnit >= 0xd800 && codeUnit <= 0xdbff &&
        index + 1 < value.length &&
        value.charCodeAt(index + 1) >= 0xdc00 &&
        value.charCodeAt(index + 1) <= 0xdfff) {
      byteLength += 4;
      index += 1;
    } else {
      // TextEncoder replaces an unpaired surrogate with U+FFFD (three UTF-8 bytes).
      byteLength += 3;
    }
  }
  return byteLength;
}

function countCsvEscapedQuotes(value: string): number {
  let count = 0;
  for (let index = 0; index < value.length; index += 1) {
    if (value.charCodeAt(index) === 0x22) count += 1;
  }
  return count;
}

function metaValues(comparison: ProjectQuoteRevisionComparison, rowType: CsvRowType): unknown[] {
  return [
    PROJECT_QUOTE_REVISION_COMPARISON_CSV_FORMAT,
    PROJECT_QUOTE_REVISION_COMPARISON_CSV_VERSION,
    rowType,
    comparison.projectId,
    comparison.fromRevisionId,
    comparison.fromRevisionNumber,
    comparison.toRevisionId,
    comparison.toRevisionNumber,
    comparison.currencyCode,
    comparison.fromGrandTotalMinor,
    comparison.toGrandTotalMinor,
    comparison.grandTotalDeltaMinor
  ];
}

function blankLineValues(): unknown[] {
  return lineColumns.map(() => "");
}

function lineChangeValues(
  from: ProjectQuoteRevisionCostLineSnapshot | null,
  to: ProjectQuoteRevisionCostLineSnapshot | null
): unknown[] {
  const fromValues = from === null ? Array(25).fill("") : [
    from.description, from.quantity, from.unit, from.unitPriceMinor, from.lineTotalMinor,
    from.currencyCode, from.sourceReference ?? "", from.sourceType, from.sourceId,
    from.tariffId ?? "", from.sourcePartIds === undefined ? "" : JSON.stringify(from.sourcePartIds),
    from.edgeDirection ?? "", from.rollCount ?? "", from.rollLengthMm ?? "",
    from.purchasedLengthMm ?? "", from.furnitureIds === undefined ? "" : JSON.stringify(from.furnitureIds),
    from.planSourceReference ?? "", from.priceSourceReference ?? "",
    from.resourceType ?? "", from.resourceId ?? "", from.resourceUnit ?? "",
    from.hardwareId ?? "", from.hardwareUnit ?? "",
    from.hardwareFurnitureIds === undefined ? "" : JSON.stringify(from.hardwareFurnitureIds),
    from.hardwareSourceReferences === undefined ? "" : JSON.stringify(from.hardwareSourceReferences)
  ];
  const toValues = to === null ? Array(25).fill("") : [
    to.description, to.quantity, to.unit, to.unitPriceMinor, to.lineTotalMinor,
    to.currencyCode, to.sourceReference ?? "", to.sourceType, to.sourceId,
    to.tariffId ?? "", to.sourcePartIds === undefined ? "" : JSON.stringify(to.sourcePartIds),
    to.edgeDirection ?? "", to.rollCount ?? "", to.rollLengthMm ?? "",
    to.purchasedLengthMm ?? "", to.furnitureIds === undefined ? "" : JSON.stringify(to.furnitureIds),
    to.planSourceReference ?? "", to.priceSourceReference ?? "",
    to.resourceType ?? "", to.resourceId ?? "", to.resourceUnit ?? "",
    to.hardwareId ?? "", to.hardwareUnit ?? "",
    to.hardwareFurnitureIds === undefined ? "" : JSON.stringify(to.hardwareFurnitureIds),
    to.hardwareSourceReferences === undefined ? "" : JSON.stringify(to.hardwareSourceReferences)
  ];
  return [
    fromValues[0], toValues[0],
    fromValues[1], toValues[1],
    fromValues[2], toValues[2],
    fromValues[3], toValues[3],
    fromValues[4], toValues[4],
    fromValues[5], toValues[5],
    fromValues[6], toValues[6],
    fromValues[7], toValues[7],
    fromValues[8], toValues[8],
    fromValues[9], toValues[9],
    fromValues[10], toValues[10],
    fromValues[11], toValues[11],
    fromValues[12], toValues[12],
    fromValues[13], toValues[13],
    fromValues[14], toValues[14],
    fromValues[15], toValues[15],
    fromValues[16], toValues[16],
    fromValues[17], toValues[17],
    fromValues[18], toValues[18],
    fromValues[19], toValues[19],
    fromValues[20], toValues[20],
    fromValues[21], toValues[21],
    fromValues[22], toValues[22],
    fromValues[23], toValues[23],
    fromValues[24], toValues[24]
  ];
}

function requireBlank(row: readonly string[], names: readonly string[], label: string, indexMap = columnIndex): void {
  for (const name of names) {
    const index = indexMap.get(name);
    if (index === undefined || row[index] !== "") throw createSafeValidationError(label + " desteklenmeyen satır verisi içeriyor.");
  }
}

function parseCsvRecords(csv: string): string[][] {
  if (csv.length > PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES ||
      new TextEncoder().encode(csv).byteLength > PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES) {
    throw createSafeValidationError("CSV dosyası 1 MiB sınırını aşıyor.");
  }
  const text = csv.charCodeAt(0) === 0xfeff ? csv.slice(1) : csv;
  const records: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let afterQuote = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
          afterQuote = true;
        }
      } else {
        field += char;
      }
      continue;
    }
    if (afterQuote && char !== "," && char !== "\n" && char !== "\r") {
      throw createSafeValidationError("CSV tırnaklı alan sonrasında beklenmeyen karakter içeriyor.");
    }
    if (char === '"' && field === "" && !afterQuote) {
      inQuotes = true;
      continue;
    }
    if (char === '"') throw createSafeValidationError("CSV tırnak kullanımı geçersiz.");
    if (char === ",") {
      row.push(field);
      field = "";
      afterQuote = false;
      continue;
    }
    if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(field);
      records.push(row);
      row = [];
      field = "";
      afterQuote = false;
      if (records.length > maximumCsvRecords) throw createSafeValidationError("CSV teklif karşılaştırma kayıt sınırını aşıyor.");
      continue;
    }
    field += char;
  }
  if (inQuotes) throw createSafeValidationError("CSV tırnaklı alan kapanmamış.");
  if (field.length > 0 || row.length > 0 || afterQuote) {
    row.push(field);
    records.push(row);
    if (records.length > maximumCsvRecords) throw createSafeValidationError("CSV teklif karşılaştırma kayıt sınırını aşıyor.");
  }
  return records;
}

function cell(row: readonly string[], name: string, indexMap = columnIndex): string {
  const index = indexMap.get(name);
  if (index === undefined) throw createSafeValidationError("CSV sözleşme sütunu bulunamadı: " + name + ".");
  return row[index] ?? "";
}

function parseStringListCell(value: string, label: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value) as unknown;
  } catch {
    throw createSafeValidationError(label + " JSON string listesi olmalıdır.");
  }
  if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== "string")) throw createSafeValidationError(label + " JSON string listesi olmalıdır.");
  return parsed as string[];
}
function parseStrictJsonCell(value: string, label: string): unknown {
  if (value === "") throw createSafeValidationError(label + " boş olamaz.");
  const preflight = preflightJsonDuplicateObjectKeys(value, 64);
  if (preflight === "duplicate") throw createSafeValidationError(label + " yinelenen JSON anahtarı içeriyor.");
  if (preflight === "inconclusive") throw createSafeValidationError(label + " güvenli JSON ön kontrolünden geçirilemedi.");
  try {
    return JSON.parse(value) as unknown;
  } catch {
    throw createSafeValidationError(label + " geçerli JSON olmalıdır.");
  }
}

function parseIntegerCell(value: string, label: string, minimum = Number.MIN_SAFE_INTEGER): number {
  if (!/^-?(?:0|[1-9]\d*)$/.test(value)) throw createSafeValidationError(label + " tam sayı olmalıdır.");
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < minimum) throw createSafeValidationError(label + " güvenli tam sayı aralığında olmalıdır.");
  return number;
}

function parseQuantityCell(value: string, label: string): number {
  if (!/^(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value)) {
    throw createSafeValidationError(label + " geçerli sayı olmalıdır.");
  }
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) throw createSafeValidationError(label + " pozitif ve sonlu olmalıdır.");
  return number;
}

function parseRollLengthCell(value: string, label: string): number {
  const length = parseQuantityCell(value, label);
  const tenths = Math.round(length * 10);
  if (!Number.isSafeInteger(tenths) || Math.abs(tenths / 10 - length) > 1e-8) {
    throw createSafeValidationError(label + " en fazla 0.1 mm hassasiyetinde olmalıdır.");
  }
  return tenths / 10;
}

function parseLineSide(
  row: readonly string[],
  side: "from" | "to",
  category: ProjectQuoteCostCategory,
  indexMap: Map<string, number>,
  version: 1 | 2 | 3 | 4 | 5
): ProjectQuoteRevisionCostLineSnapshot | null {
  const names = [
    side + "Description", side + "Quantity", side + "Unit", side + "UnitPriceMinor",
    side + "LineTotalMinor", side + "LineCurrencyCode", side + "SourceReference",
    side + "SourceType", side + "SourceId", side + "TariffId",
    side + "SourcePartIds", side + "EdgeDirection",
    ...(version >= 2 ? [
      side + "RollCount", side + "RollLengthMm", side + "PurchasedLengthMm",
      side + "FurnitureIds", side + "PlanSourceReference", side + "PriceSourceReference"
    ] : []),
    ...(version >= 3 ? [
      side + "ResourceType", side + "ResourceId", side + "ResourceUnit"
    ] : []),
    ...(version === 4 ? [
      side + "HardwareId", side + "HardwareUnit", side + "HardwareFurnitureIds", side + "HardwareSourceReferences"
    ] : [])
  ] as const;
  const values = names.map((name) => cell(row, name, indexMap));
  if (values.every((value) => value === "")) return null;
  const required = sideRequiredFields.map((suffix) => side + suffix);
  for (const name of required) {
    if (cell(row, name, indexMap) === "") throw createSafeValidationError("Teklif CSV satırında " + name + " zorunludur.");
  }
  const sourcePartIdsCell = cell(row, side + "SourcePartIds", indexMap);
  const sourcePartIds = sourcePartIdsCell === "" ? undefined : parseStringListCell(sourcePartIdsCell, "CSV kaynak Part ID alanı");
  const sourceReference = cell(row, side + "SourceReference", indexMap);
  const tariffId = cell(row, side + "TariffId", indexMap);
  const edgeDirection = cell(row, side + "EdgeDirection", indexMap);
  const rollCountCell = version >= 2 ? cell(row, side + "RollCount", indexMap) : "";
  const rollLengthCell = version >= 2 ? cell(row, side + "RollLengthMm", indexMap) : "";
  const purchasedLengthCell = version >= 2 ? cell(row, side + "PurchasedLengthMm", indexMap) : "";
  const furnitureIdsCell = version >= 2 ? cell(row, side + "FurnitureIds", indexMap) : "";
  const planSourceReference = version >= 2 ? cell(row, side + "PlanSourceReference", indexMap) : "";
  const priceSourceReference = version >= 2 ? cell(row, side + "PriceSourceReference", indexMap) : "";
  const resourceTypeCell = version >= 3 ? cell(row, side + "ResourceType", indexMap) : "";
  const resourceIdCell = version >= 3 ? cell(row, side + "ResourceId", indexMap) : "";
  const resourceUnitCell = version >= 3 ? cell(row, side + "ResourceUnit", indexMap) : "";
  const hardwareIdCell = version >= 4 ? cell(row, side + "HardwareId", indexMap) : "";
  const hardwareUnitCell = version >= 4 ? cell(row, side + "HardwareUnit", indexMap) : "";
  const hardwareFurnitureIdsCell = version >= 4 ? cell(row, side + "HardwareFurnitureIds", indexMap) : "";
  const hardwareSourceReferencesCell = version >= 4 ? cell(row, side + "HardwareSourceReferences", indexMap) : "";
  const hardwareFurnitureIds = hardwareFurnitureIdsCell === "" ? undefined : parseStringListCell(hardwareFurnitureIdsCell, "CSV donanım mobilya ID alanı");
  const hardwareSourceReferences = hardwareSourceReferencesCell === "" ? undefined : parseStringListCell(hardwareSourceReferencesCell, "CSV donanım kaynak referansları");
  const furnitureIds = furnitureIdsCell === "" ? undefined : parseStringListCell(furnitureIdsCell, "CSV rulo mobilya ID alanı");
  return {
    category,
    description: cell(row, side + "Description", indexMap),
    quantity: parseQuantityCell(cell(row, side + "Quantity", indexMap), "CSV miktarı"),
    unit: cell(row, side + "Unit", indexMap),
    unitPriceMinor: parseIntegerCell(cell(row, side + "UnitPriceMinor", indexMap), "CSV birim fiyatı", 0),
    lineTotalMinor: parseIntegerCell(cell(row, side + "LineTotalMinor", indexMap), "CSV satır toplamı", 0),
    currencyCode: cell(row, side + "LineCurrencyCode", indexMap),
    ...(sourceReference === "" ? {} : { sourceReference }),
    sourceType: cell(row, side + "SourceType", indexMap) as ProjectQuoteRevisionCostLineSnapshot["sourceType"],
    sourceId: cell(row, side + "SourceId", indexMap),
    ...(tariffId === "" ? {} : { tariffId }),
    ...(sourcePartIds === undefined ? {} : { sourcePartIds }),
    ...(edgeDirection === "" ? {} : { edgeDirection: edgeDirection as ProjectQuoteRevisionCostLineSnapshot["edgeDirection"] }),
    ...(rollCountCell === "" ? {} : { rollCount: parseIntegerCell(rollCountCell, "CSV rulo adedi", 1) }),
    ...(rollLengthCell === "" ? {} : { rollLengthMm: parseRollLengthCell(rollLengthCell, "CSV rulo uzunluğu") }),
    ...(purchasedLengthCell === "" ? {} : { purchasedLengthMm: parseRollLengthCell(purchasedLengthCell, "CSV satın alınan rulo uzunluğu") }),
    ...(furnitureIds === undefined ? {} : { furnitureIds }),
    ...(planSourceReference === "" ? {} : { planSourceReference }),
    ...(priceSourceReference === "" ? {} : { priceSourceReference }),
    ...(resourceTypeCell === "" ? {} : { resourceType: resourceTypeCell as ProjectQuoteRevisionCostLineSnapshot["resourceType"] }),
    ...(resourceIdCell === "" ? {} : { resourceId: resourceIdCell }),
    ...(resourceUnitCell === "" ? {} : { resourceUnit: resourceUnitCell }),
    ...(hardwareIdCell === "" ? {} : { hardwareId: hardwareIdCell }),
    ...(hardwareUnitCell === "" ? {} : { hardwareUnit: hardwareUnitCell }),
    ...(hardwareFurnitureIds === undefined ? {} : { hardwareFurnitureIds }),
    ...(hardwareSourceReferences === undefined ? {} : { hardwareSourceReferences })
  };
}

/** Export a validated comparison as stable UTF-8 CSV; units and currency remain exact. */
export function serializeProjectQuoteRevisionComparisonCsv(
  resultValue: unknown
): ProjectQuoteRevisionComparisonCsvSerializationResult {
  const validatedFile = serializeProjectQuoteRevisionComparisonFile(resultValue);
  if (validatedFile.status !== "ready" || validatedFile.json === null) {
    return blockedSerialization(validatedFile.diagnostics[0] ?? "Yalnızca doğrulanmış teklif karşılaştırmaları CSV'ye aktarılabilir.");
  }
  const parsedFile = parseProjectQuoteRevisionComparisonFile(validatedFile.json);
  if (parsedFile.status !== "ready" || parsedFile.comparison === null) {
    return blockedSerialization(parsedFile.diagnostics[0] ?? "Teklif karşılaştırması CSV için doğrulanamadı.");
  }
  const comparison = parsedFile.comparison;
  const yieldComparison = comparison.materialYieldComparison;
  const hasYieldGroupChanges = yieldComparison !== undefined &&
    Object.prototype.hasOwnProperty.call(yieldComparison, "groupChanges");
  const yieldBasisJson = yieldComparison === undefined
    ? ""
    : JSON.stringify({
        from: yieldComparison.from,
        to: yieldComparison.to,
        groupChangesPresent: hasYieldGroupChanges
      });
  const csvChunks: string[] = ["\uFEFF"];
  let csvCharacterLength = 1;
  let csvByteLength = 3;
  const appendRecord = (values: readonly unknown[]): boolean => {
    const record = csvRow(values) + "\r\n";
    const nextCharacterLength = csvCharacterLength + record.length;
    const nextByteLength = csvByteLength + utf8ByteLength(record);
    if (nextCharacterLength > PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES ||
        nextByteLength > PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES) {
      return false;
    }
    csvChunks.push(record);
    csvCharacterLength = nextCharacterLength;
    csvByteLength = nextByteLength;
    return true;
  };
  const byteLimitDiagnostic = "CSV teklif karşılaştırma dosyası 1 MiB sınırını aşamaz.";
  if (!appendRecord([...columns]) ||
      !appendRecord([...metaValues(comparison, "total"), "", "", "", ...blankLineValues(), yieldBasisJson, ""])) {
    return blockedSerialization(byteLimitDiagnostic);
  }
  for (const category of categories) {
    if (!appendRecord([...metaValues(comparison, "category"), category, comparison.categoryDeltasMinor[category], "", ...blankLineValues(), "", ""])) {
      return blockedSerialization(byteLimitDiagnostic);
    }
  }
  for (const change of comparison.lineChanges) {
    const category = (change.from ?? change.to)?.category;
    if (category === undefined) return blockedSerialization("Teklif satır farkı kategorisi bulunmuyor.");
    if (!appendRecord([...metaValues(comparison, "line"), category, "", change.type, ...lineChangeValues(change.from, change.to), "", ""])) {
      return blockedSerialization(byteLimitDiagnostic);
    }
  }
  if (hasYieldGroupChanges) {
    const groupChanges = yieldComparison?.groupChanges;
    if (!Array.isArray(groupChanges) || groupChanges.length > maximumYieldGroupChanges) {
      return blockedSerialization("Teklif malzeme verim grubu fark listesi geçersiz.");
    }
    const yieldGroupPrefix = csvRow([
      ...metaValues(comparison, "yield-group"),
      "", "", "",
      ...blankLineValues(),
      ""
    ]) + ",";
    const yieldGroupPrefixByteLength = utf8ByteLength(yieldGroupPrefix);
    for (const change of groupChanges) {
      const json = JSON.stringify(change);
      if (json === undefined) return blockedSerialization("Teklif malzeme verim grubu JSON'a dönüştürülemedi.");
      const escapedQuoteCount = countCsvEscapedQuotes(json);
      const recordCharacterLength = yieldGroupPrefix.length + json.length + escapedQuoteCount + 4;
      const recordByteLength = yieldGroupPrefixByteLength + utf8ByteLength(json) + escapedQuoteCount + 4;
      const nextCharacterLength = csvCharacterLength + recordCharacterLength;
      const nextByteLength = csvByteLength + recordByteLength;
      if (nextCharacterLength > PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES ||
          nextByteLength > PROJECT_QUOTE_REVISION_COMPARISON_FILE_MAX_BYTES) {
        return blockedSerialization(byteLimitDiagnostic);
      }
      // Only allocate the CSV-escaped copy after the complete record is known to fit.
      const record = yieldGroupPrefix + '"' + json.replace(/"/g, '""') + '"\r\n';
      csvChunks.push(record);
      csvCharacterLength = nextCharacterLength;
      csvByteLength = nextByteLength;
    }
  }
  const csv = csvChunks.join("");
  return Object.freeze({
    status: "ready" as const,
    csv,
    diagnostics: Object.freeze([])
  });
}

/** Parse strict v1/v2/v3/v4/v5 CSV; reconstructed comparisons must pass the domain JSON validator. */
export function parseProjectQuoteRevisionComparisonCsv(
  csvValue: unknown
): ProjectQuoteRevisionComparisonCsvParseResult {
  if (typeof csvValue !== "string") return blockedParse("Teklif karşılaştırma CSV dosyası metin olmalıdır.");
  try {
    const records = parseCsvRecords(csvValue);
    if (records.length < 8) throw createSafeValidationError("CSV genel toplam ve altı kategori satırını içermelidir.");
    const header = records[0];
    const version: 1 | 2 | 3 | 4 | 5 =
      header.length === legacyColumnsV1.length && header.every((value, index) => value === legacyColumnsV1[index])
        ? 1
        : header.length === legacyColumnsV2.length && header.every((value, index) => value === legacyColumnsV2[index])
          ? 2
          : header.length === legacyColumnsV3.length && header.every((value, index) => value === legacyColumnsV3[index])
            ? 3
            : header.length === legacyColumnsV4.length && header.every((value, index) => value === legacyColumnsV4[index])
              ? 4
              : header.length === columns.length && header.every((value, index) => value === columns[index])
                ? 5
                : (() => { throw createSafeValidationError("Teklif karşılaştırma CSV sütun başlığı desteklenen v1/v2/v3/v4/v5 sözleşmesiyle uyuşmuyor."); })();
    const indexMap = version === 1
      ? legacyColumnIndexV1
      : version === 2
        ? legacyColumnIndexV2
        : version === 3
          ? legacyColumnIndexV3
          : version === 4
            ? legacyColumnIndexV4
            : columnIndex;
    const lineColumnsForVersion = version === 5 ? header.slice(15, -yieldComparisonColumns.length) : header.slice(15);
    const yieldColumnsForVersion = version === 5 ? [...yieldComparisonColumns] : [];
    for (const row of records.slice(1)) {
      if (row.length !== header.length) throw createSafeValidationError("CSV satır sütun sayısı sözleşmeyle uyuşmuyor.");
      if (cell(row, "format", indexMap) !== PROJECT_QUOTE_REVISION_COMPARISON_CSV_FORMAT ||
          cell(row, "formatVersion", indexMap) !== String(version)) {
        throw createSafeValidationError("Teklif karşılaştırma CSV biçimi veya sürümü desteklenmiyor.");
      }
    }
    const total = records[1];
    if (cell(total, "rowType", indexMap) !== "total") throw createSafeValidationError("CSV ilk veri satırı genel toplam olmalıdır.");
    requireBlank(total, [
      "category", "categoryDeltaMinor", "changeType", ...lineColumnsForVersion,
      ...(version === 5 ? ["yieldGroupJson"] : [])
    ], "CSV genel toplam satırı", indexMap);
    const metaNames = header.slice(0, 12).filter((name) => name !== "rowType");
    for (const row of records.slice(2)) {
      for (const name of metaNames) {
        if (cell(row, name, indexMap) !== cell(total, name, indexMap)) {
          throw createSafeValidationError("CSV satır metadata'sı genel toplam satırıyla uyuşmuyor.");
        }
      }
    }
    const projectId = cell(total, "projectId", indexMap);
    const fromRevisionId = cell(total, "fromRevisionId", indexMap);
    const fromRevisionNumber = parseIntegerCell(cell(total, "fromRevisionNumber", indexMap), "Başlangıç revizyon numarası", 1);
    const toRevisionId = cell(total, "toRevisionId", indexMap);
    const toRevisionNumber = parseIntegerCell(cell(total, "toRevisionNumber", indexMap), "Hedef revizyon numarası", 1);
    const currencyCode = cell(total, "currencyCode", indexMap);
    const fromGrandTotalMinor = parseIntegerCell(cell(total, "fromGrandTotalMinor", indexMap), "Başlangıç toplamı", 0);
    const toGrandTotalMinor = parseIntegerCell(cell(total, "toGrandTotalMinor", indexMap), "Hedef toplamı", 0);
    const grandTotalDeltaMinor = parseIntegerCell(cell(total, "grandTotalDeltaMinor", indexMap), "Toplam farkı");

    const categoryRows = records.slice(2, 8);
    const categoryDeltasMinor = {} as Record<ProjectQuoteCostCategory, number>;
    for (let index = 0; index < categories.length; index += 1) {
      const row = categoryRows[index];
      if (row === undefined || cell(row, "rowType", indexMap) !== "category" ||
          cell(row, "category", indexMap) !== categories[index]) {
        throw createSafeValidationError("CSV kategori satırları sabit sıralı ve eksiksiz olmalıdır.");
      }
      requireBlank(row, ["changeType", ...lineColumnsForVersion, ...yieldColumnsForVersion], "CSV kategori satırı", indexMap);
      categoryDeltasMinor[categories[index]] = parseIntegerCell(
        cell(row, "categoryDeltaMinor", indexMap),
        categories[index] + " kategori farkı"
      );
    }

    const lineRows: string[][] = [];
    const yieldGroupRows: string[][] = [];
    let yieldGroupsStarted = false;
    for (const row of records.slice(8)) {
      const rowType = cell(row, "rowType", indexMap);
      if (rowType === "line" && !yieldGroupsStarted) {
        lineRows.push(row);
      } else if (version === 5 && rowType === "yield-group") {
        yieldGroupsStarted = true;
        yieldGroupRows.push(row);
      } else {
        throw createSafeValidationError("CSV kategori satırlarından sonra teklif satırları ve en sonda verim grubu satırları bulunmalıdır.");
      }
    }
    if (lineRows.length > PROJECT_QUOTE_REVISION_COMPARISON_MAX_LINE_CHANGES) {
      throw createSafeValidationError(csvLineChangeLimitMessage);
    }
    if (yieldGroupRows.length > maximumYieldGroupChanges) {
      throw createSafeValidationError("CSV malzeme verim grubu farkı 10.000 sınırını aşıyor.");
    }
    const lineChanges: ProjectQuoteRevisionLineChange[] = lineRows.map((row) => {
      requireBlank(row, ["categoryDeltaMinor", ...yieldColumnsForVersion], "CSV teklif fark satırı", indexMap);
      const category = cell(row, "category", indexMap) as ProjectQuoteCostCategory;
      const type = cell(row, "changeType", indexMap);
      if (type !== "added" && type !== "removed" && type !== "changed") {
        throw createSafeValidationError("CSV satır fark türü desteklenmiyor.");
      }
      const from = parseLineSide(row, "from", category, indexMap, version);
      const to = parseLineSide(row, "to", category, indexMap, version);
      return { type: type as ProjectQuoteRevisionLineChange["type"], from, to };
    });

    const yieldGroupChanges: ProjectQuoteRevisionMaterialYieldGroupChange[] = yieldGroupRows.map((row) => {
      requireBlank(row, [
        "category", "categoryDeltaMinor", "changeType", ...lineColumnsForVersion, "yieldBasisJson"
      ], "CSV malzeme verim grubu satırı", indexMap);
      const raw = parseStrictJsonCell(cell(row, "yieldGroupJson", indexMap), "CSV malzeme verim grubu farkı");
      if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
        throw createSafeValidationError("CSV malzeme verim grubu farkı nesne olmalıdır.");
      }
      return raw as ProjectQuoteRevisionMaterialYieldGroupChange;
    });

    const comparison: ProjectQuoteRevisionComparison = {
      schemaVersion: 1,
      projectId,
      fromRevisionId,
      fromRevisionNumber,
      toRevisionId,
      toRevisionNumber,
      currencyCode,
      fromGrandTotalMinor,
      toGrandTotalMinor,
      grandTotalDeltaMinor,
      categoryDeltasMinor,
      lineChanges
    };
    if (version === 5) {
      const yieldBasisJson = cell(total, "yieldBasisJson", indexMap);
      if (yieldBasisJson === "") {
        if (yieldGroupRows.length > 0) throw createSafeValidationError("CSV verim grubu satırları için başlangıç/hedef verim temeli gereklidir.");
      } else {
        const rawBasis = parseStrictJsonCell(yieldBasisJson, "CSV malzeme verim endpoint metadata'sı");
        if (typeof rawBasis !== "object" || rawBasis === null || Array.isArray(rawBasis)) {
          throw createSafeValidationError("CSV malzeme verim endpoint metadata'sı nesne olmalıdır.");
        }
        const basis = rawBasis as Record<string, unknown>;
        const basisKeys = Object.keys(basis).sort();
        if (basisKeys.length !== 3 || basisKeys.join(",") !== "from,groupChangesPresent,to" ||
            typeof basis.groupChangesPresent !== "boolean") {
          throw createSafeValidationError("CSV malzeme verim endpoint metadata'sı tam ve geçerli olmalıdır.");
        }
        if (!basis.groupChangesPresent && yieldGroupRows.length > 0) {
          throw createSafeValidationError("Legacy verim karşılaştırması groupChanges satırı içeremez.");
        }
        comparison.materialYieldComparison = {
          from: basis.from as ProjectQuoteRevisionMaterialYieldBasisSnapshot | null,
          to: basis.to as ProjectQuoteRevisionMaterialYieldBasisSnapshot | null,
          ...(basis.groupChangesPresent ? { groupChanges: yieldGroupChanges } : {})
        } as NonNullable<ProjectQuoteRevisionComparison["materialYieldComparison"]>;
      }
    }

    const jsonValidation = serializeProjectQuoteRevisionComparisonFile({
      status: "ready",
      comparison,
      diagnostics: []
    });
    if (jsonValidation.status !== "ready" || jsonValidation.json === null) {
      throw createSafeValidationError(jsonValidation.diagnostics[0] ?? "CSV karşılaştırması domain doğrulamasından geçmedi.");
    }
    const normalized = parseProjectQuoteRevisionComparisonFile(jsonValidation.json);
    if (normalized.status !== "ready" || normalized.comparison === null) {
      throw createSafeValidationError(normalized.diagnostics[0] ?? "CSV karşılaştırması doğrulanmış JSON'a dönüştürülemedi.");
    }
    const result: ProjectQuoteRevisionComparisonCsvParseResult = {
      status: "ready" as const,
      comparison: normalized.comparison,
      diagnostics: Object.freeze([])
    };
    Object.defineProperty(result, "formatVersion", { value: version, enumerable: false });
    return Object.freeze(result);
  } catch (error) {
    return blockedParse(safeThrownMessage(error, "Teklif karşılaştırma CSV dosyası güvenli biçimde incelenemedi."));
  }
}
