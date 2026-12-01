import {
  validateProjectQuoteRevisionHistory,
  type ProjectQuoteRevisionHistoryResult
} from "./projectQuoteRevision.ts";

export const PROJECT_QUOTE_REVISION_FILE_TYPE = "mobilyacad-quote-revision-history" as const;
export const PROJECT_QUOTE_REVISION_HISTORY_FILE_MAX_BYTES = 1_048_576;

const fileSizeLimitMessage = "Teklif revizyon geçmişi JSON dosyası 1 MiB UTF-8 boyut sınırını aşamaz.";

export interface ProjectQuoteRevisionFileSerializationResult {
  status: "ready" | "empty" | "blocked";
  json: string | null;
  diagnostics: readonly string[];
}

const envelopeKeys = new Set(["fileType", "schemaVersion", "history"]);

function exceedsFileByteLimit(value: string): boolean {
  if (value.length > PROJECT_QUOTE_REVISION_HISTORY_FILE_MAX_BYTES) return true;
  return new TextEncoder().encode(value).byteLength > PROJECT_QUOTE_REVISION_HISTORY_FILE_MAX_BYTES;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

type JsonKeyScanFrame = {
  kind: "object" | "array";
  state: "first" | "key" | "colon" | "value" | "comma-or-end";
  keys?: Set<string>;
};

/**
 * Detects duplicate decoded member names before JSON.parse can silently keep
 * only the last value. Invalid JSON is left to JSON.parse for its normal error.
 */
function containsDuplicateJsonObjectKeys(json: string): boolean {
  let index = 0;
  const frames: JsonKeyScanFrame[] = [];

  function skipWhitespace(): void {
    while (index < json.length) {
      const code = json.charCodeAt(index);
      if (code !== 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) break;
      index += 1;
    }
  }

  function readString(decode: boolean): string | null {
    if (json[index] !== '"') return null;
    const start = index;
    index += 1;

    while (index < json.length) {
      const character = json[index];
      const code = json.charCodeAt(index);
      if (character === '"') {
        index += 1;
        if (!decode) return "";
        try {
          const value = JSON.parse(json.slice(start, index)) as unknown;
          return typeof value === "string" ? value : null;
        } catch {
          return null;
        }
      }
      if (character === "\\") {
        index += 1;
        if (index >= json.length) return null;
        index += json[index] === "u" ? 5 : 1;
        continue;
      }
      if (code < 0x20) return null;
      index += 1;
    }
    return null;
  }

  function readPrimitive(): boolean {
    const start = index;
    while (index < json.length) {
      const character = json[index];
      const code = json.charCodeAt(index);
      if (
        character === "," ||
        character === "]" ||
        character === "}" ||
        code === 0x20 ||
        code === 0x09 ||
        code === 0x0a ||
        code === 0x0d
      ) break;
      index += 1;
    }
    return index > start;
  }

  function beginValue(): boolean {
    skipWhitespace();
    const character = json[index];
    if (character === "{" || character === "[") {
      // The quote-history validator independently rejects values deeper than
      // its existing 64-level limit; stop scanning beyond that bounded depth.
      if (frames.length >= 64) return false;
      index += 1;
      frames.push(character === "{"
        ? { kind: "object", state: "first", keys: new Set<string>() }
        : { kind: "array", state: "first" });
      return true;
    }
    if (character === '"') return readString(false) !== null;
    return readPrimitive();
  }

  skipWhitespace();
  if (!beginValue()) return false;

  while (frames.length > 0) {
    const frame = frames[frames.length - 1];
    skipWhitespace();

    if (frame.kind === "object") {
      if (frame.state === "first" && json[index] === "}") {
        index += 1;
        frames.pop();
        continue;
      }
      if (frame.state === "first" || frame.state === "key") {
        const key = readString(true);
        if (key === null) return false;
        const keys = frame.keys;
        if (!keys) return false;
        if (keys.has(key)) return true;
        keys.add(key);
        frame.state = "colon";
        continue;
      }
      if (frame.state === "colon") {
        if (json[index] !== ":") return false;
        index += 1;
        frame.state = "value";
        continue;
      }
      if (frame.state === "value") {
        frame.state = "comma-or-end";
        if (!beginValue()) return false;
        continue;
      }
      if (frame.state === "comma-or-end") {
        if (json[index] === ",") {
          index += 1;
          frame.state = "key";
          continue;
        }
        if (json[index] === "}") {
          index += 1;
          frames.pop();
          continue;
        }
        return false;
      }
    } else {
      if (frame.state === "first" && json[index] === "]") {
        index += 1;
        frames.pop();
        continue;
      }
      if (frame.state === "first" || frame.state === "value") {
        frame.state = "comma-or-end";
        if (!beginValue()) return false;
        continue;
      }
      if (frame.state === "comma-or-end") {
        if (json[index] === ",") {
          index += 1;
          frame.state = "value";
          continue;
        }
        if (json[index] === "]") {
          index += 1;
          frames.pop();
          continue;
        }
        return false;
      }
    }
  }

  // JSON.parse remains responsible for trailing content and complete grammar.
  return false;
}

function blockedSerialization(message: string): ProjectQuoteRevisionFileSerializationResult {
  return Object.freeze({ status: "blocked" as const, json: null, diagnostics: Object.freeze([message]) });
}

function blockedParse(message: string): ProjectQuoteRevisionHistoryResult {
  return Object.freeze({ status: "blocked" as const, history: null, diagnostics: Object.freeze([message]) });
}

/** Serializes only a fully validated quote history into a standalone v1 JSON envelope. */
export function serializeProjectQuoteRevisionHistoryFile(historyValue: unknown): ProjectQuoteRevisionFileSerializationResult {
  const validated = validateProjectQuoteRevisionHistory(historyValue);
  if (validated.status === "blocked" || validated.history === null) {
    return blockedSerialization(validated.diagnostics[0] ?? "Teklif revizyon geçmişi JSON dosyasına dönüştürülemedi.");
  }
  try {
    const json = JSON.stringify({
      fileType: PROJECT_QUOTE_REVISION_FILE_TYPE,
      schemaVersion: 1,
      history: validated.history
    });
    if (typeof json !== "string") throw new Error("Teklif revizyon geçmişi JSON metnine dönüştürülemedi.");
    if (exceedsFileByteLimit(json)) return blockedSerialization(fileSizeLimitMessage);
    return Object.freeze({ status: validated.status, json, diagnostics: Object.freeze([]) });
  } catch (error) {
    return blockedSerialization(error instanceof Error ? error.message : String(error));
  }
}

/** Parses the standalone v1 envelope and revalidates every revision; unknown fields/versions are rejected. */
export function parseProjectQuoteRevisionHistoryFile(jsonValue: unknown): ProjectQuoteRevisionHistoryResult {
  if (typeof jsonValue !== "string") return blockedParse("Teklif revizyon geçmişi dosyası JSON metni olmalıdır.");
  if (exceedsFileByteLimit(jsonValue)) return blockedParse(fileSizeLimitMessage);
  if (containsDuplicateJsonObjectKeys(jsonValue)) {
    return blockedParse("Teklif revizyon geçmişi dosyası yinelenen JSON nesne anahtarı içeriyor.");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonValue) as unknown;
  } catch {
    return blockedParse("Teklif revizyon geçmişi dosyası geçerli JSON içermiyor.");
  }
  if (!isRecord(parsed)) return blockedParse("Teklif revizyon geçmişi dosya zarfı geçerli bir nesne olmalıdır.");
  const unknownKey = Object.keys(parsed).find((key) => !envelopeKeys.has(key));
  if (unknownKey !== undefined) return blockedParse("Teklif revizyon geçmişi dosyasında desteklenmeyen alan: " + unknownKey + ".");
  if (parsed.fileType !== PROJECT_QUOTE_REVISION_FILE_TYPE) return blockedParse("Dosya türü MobilyaCAD teklif revizyon geçmişi değildir.");
  if (parsed.schemaVersion !== 1) return blockedParse("Desteklenmeyen teklif revizyon geçmişi dosya sürümü.");
  return validateProjectQuoteRevisionHistory(parsed.history);
}
