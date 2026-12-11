import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

/**
 * Normalizes a catalogue material label for identity comparisons.
 * Stable IDs remain authoritative; labels are compared after Unicode compatibility,
 * whitespace and case normalization to catch inconsistent cross-family catalogues.
 * Opaque Proxy/accessor failures surface only a registered generic diagnostic;
 * non-string labels are rejected instead of being coerced.
 */
export function normalizeMaterialCatalogLabel(value: string): string {
  try {
    if (typeof value !== "string") {
      if (value === null || value === undefined || (typeof value !== "object" && typeof value !== "function")) {
        throw createSafeValidationError("Malzeme katalog adı metin olmalıdır.");
      }
      let isOpaque = false;
      try {
        Object.getOwnPropertyDescriptor(value, "normalize");
      } catch {
        isOpaque = true;
      }
      if (isOpaque) {
        throw createSafeValidationError("Malzeme katalog adı güvenli biçimde incelenemedi.");
      }
      try {
        const descriptor = Object.getOwnPropertyDescriptor(value, "normalize");
        if (descriptor !== undefined && !("value" in descriptor)) {
          throw createSafeValidationError("Malzeme katalog adı güvenli biçimde incelenemedi.");
        }
      } catch (inner) {
        const innerMessage = safeThrownMessage(inner, "");
        if (innerMessage === "Malzeme katalog adı güvenli biçimde incelenemedi.") {
          throw createSafeValidationError(innerMessage);
        }
        throw createSafeValidationError("Malzeme katalog adı güvenli biçimde incelenemedi.");
      }
      throw createSafeValidationError("Malzeme katalog adı metin olmalıdır.");
    }
    return value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
  } catch (error) {
    const assessment = safeThrownMessage(error, "");
    if (
      assessment === "Malzeme katalog adı metin olmalıdır." ||
      assessment === "Malzeme katalog adı güvenli biçimde incelenemedi."
    ) {
      throw createSafeValidationError(assessment);
    }
    throw createSafeValidationError("Malzeme katalog adı güvenli biçimde incelenemedi.");
  }
}
