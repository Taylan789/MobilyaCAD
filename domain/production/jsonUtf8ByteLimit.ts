/**
 * Counts the UTF-8 bytes produced by TextEncoder without allocating its Uint8Array.
 * Returns as soon as the configured byte ceiling is exceeded.
 */
export function hasUtf8ByteLengthAtMost(value: string, maximumBytes: number): boolean {
  let byteLength = 0;

  for (let index = 0; index < value.length; index += 1) {
    const codeUnit = value.charCodeAt(index);

    if (codeUnit >= 0xd800 && codeUnit <= 0xdbff) {
      const nextCodeUnit = value.charCodeAt(index + 1);
      if (nextCodeUnit >= 0xdc00 && nextCodeUnit <= 0xdfff) {
        byteLength += 4;
        index += 1;
      } else {
        byteLength += 3;
      }
    } else if (codeUnit >= 0xdc00 && codeUnit <= 0xdfff) {
      byteLength += 3;
    } else if (codeUnit <= 0x7f) {
      byteLength += 1;
    } else if (codeUnit <= 0x7ff) {
      byteLength += 2;
    } else {
      byteLength += 3;
    }

    if (byteLength > maximumBytes) return false;
  }

  return true;
}
