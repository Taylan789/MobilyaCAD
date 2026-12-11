import { createSafeValidationError, safeThrownMessage } from "./safeThrownMessage.ts";

/**
 * Copies a bounded array of plain records using own data descriptors only.
 * Accessors, inherited/custom prototypes, sparse or extended arrays and Proxy
 * reflection failures are rejected before any row value is read.
 */
export function copyDenseDataRecordList(
  value: unknown,
  label: string,
  allowedKeys: ReadonlySet<string>,
  maximum: number
): Record<string, unknown>[] {
  let diagnosticLabel = "Liste";
  try {
    if (typeof label === "string" && label.trim() !== "") diagnosticLabel = label;
    else if (typeof label !== "string") {
      throw createSafeValidationError("Liste etiketi güvenli biçimde incelenemedi.");
    }
    if (typeof maximum !== "number" || !Number.isSafeInteger(maximum) || maximum < 0) {
      throw createSafeValidationError(diagnosticLabel + " güvenli biçimde incelenemedi.");
    }
    if (!Array.isArray(value)) {
      throw createSafeValidationError(diagnosticLabel + " liste olmalı ve " + maximum + " satırı aşmamalıdır.");
    }

    const arrayPrototype = Object.getPrototypeOf(value);
    if (arrayPrototype !== Array.prototype) {
      throw createSafeValidationError(diagnosticLabel + " standart dizi olmalıdır.");
    }

    const lengthDescriptor = Object.getOwnPropertyDescriptor(value, "length");
    const length = lengthDescriptor && "value" in lengthDescriptor ? lengthDescriptor.value : undefined;
    if (
      typeof length !== "number" ||
      !Number.isSafeInteger(length) ||
      length < 0 ||
      length > maximum
    ) {
      throw createSafeValidationError(diagnosticLabel + " liste olmalı ve " + maximum + " satırı aşmamalıdır.");
    }

    const arrayKeys = Reflect.ownKeys(value);
    if (arrayKeys.length !== length + 1) {
      throw createSafeValidationError(diagnosticLabel + " dizileri yoğun ve ek özelliksiz olmalıdır.");
    }
    for (const key of arrayKeys) {
      if (key === "length") continue;
      if (
        typeof key !== "string" ||
        !/^(0|[1-9]\d*)$/.test(key) ||
        Number(key) >= length
      ) {
        throw createSafeValidationError(diagnosticLabel + " dizileri yalnızca sıralı indeks içermelidir.");
      }
    }

    const copied: Record<string, unknown>[] = [];
    for (let index = 0; index < length; index += 1) {
      const rowDescriptor = Object.getOwnPropertyDescriptor(value, String(index));
      if (!rowDescriptor || !rowDescriptor.enumerable || !("value" in rowDescriptor)) {
        throw createSafeValidationError(diagnosticLabel + " dizileri own enumerable data property içermelidir.");
      }

      const row = rowDescriptor.value;
      if (typeof row !== "object" || row === null || Array.isArray(row)) {
        throw createSafeValidationError(diagnosticLabel + " satırları düz JSON nesnesi olmalıdır.");
      }

      const rowPrototype = Object.getPrototypeOf(row);
      if (rowPrototype !== Object.prototype && rowPrototype !== null) {
        throw createSafeValidationError(diagnosticLabel + " satırları düz JSON nesnesi olmalıdır.");
      }

      const rowCopy = Object.create(null) as Record<string, unknown>;
      for (const key of Reflect.ownKeys(row)) {
        if (typeof key !== "string") {
          throw createSafeValidationError(diagnosticLabel + " satırları sembol anahtarı içeremez.");
        }
        if (!allowedKeys.has(key)) {
          throw createSafeValidationError(diagnosticLabel + " satırı desteklenmeyen alan içeriyor: " + key + ".");
        }

        const descriptor = Object.getOwnPropertyDescriptor(row, key);
        if (!descriptor || !descriptor.enumerable || !("value" in descriptor)) {
          throw createSafeValidationError(diagnosticLabel + " satırları own enumerable data property içermelidir.");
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
    throw createSafeValidationError(diagnosticLabel + " güvenli biçimde incelenemedi.");
  }
}
