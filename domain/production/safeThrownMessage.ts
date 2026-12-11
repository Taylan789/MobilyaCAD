const safeValidationErrorMessages = new WeakMap<object, string>();
const opaqueValidationMessage = "Doğrulama mesajı güvenli biçimde incelenemedi.";

/**
 * Creates a validation error whose message can be recovered without inspecting the thrown value.
 * Only primitive strings are registered as-is; opaque values are classified by
 * typeof checks only and surface the registered generic diagnostic instead of
 * being coerced, which would execute traps/getters.
 */
export function createSafeValidationError(message: string): Error {
  const safeMessage = typeof message === "string" ? message : opaqueValidationMessage;
  const error = new Error(safeMessage);
  safeValidationErrorMessages.set(error, safeMessage);
  return error;
}

/**
 * Reads only primitive strings or messages registered for internally-created
 * validation errors. Arbitrary objects, accessors and Proxies are never
 * reflected, coerced or stringified.
 */
export function safeThrownMessage(value: unknown, fallback: string): string {
  const safeFallback = typeof fallback === "string" ? fallback : "";
  if (typeof value === "string") {
    return value.trim() === "" ? safeFallback : value;
  }
  if ((typeof value === "object" && value !== null) || typeof value === "function") {
    return safeValidationErrorMessages.get(value as object) ?? safeFallback;
  }
  return safeFallback;
}
