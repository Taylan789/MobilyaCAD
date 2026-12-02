export type JsonDuplicateKeyPreflightResult = "clear" | "duplicate" | "inconclusive";

type JsonKeyScanFrame = {
  kind: "object" | "array";
  state: "first" | "key" | "colon" | "value" | "comma-or-end";
  keys?: Set<string>;
};

/**
 * Detect duplicate decoded member names before JSON.parse can discard them.
 *
 * maxDepth counts the root object/array as level 1. "inconclusive" means the
 * scanner could not finish within that budget or the text was not structurally
 * scannable; callers must still run JSON.parse and their normal schema/resource
 * validation. This helper deliberately does not replace JSON.parse.
 */
export function preflightJsonDuplicateObjectKeys(
  json: string,
  maxDepth: number
): JsonDuplicateKeyPreflightResult {
  if (typeof json !== "string" || !Number.isSafeInteger(maxDepth) || maxDepth < 1) {
    return "inconclusive";
  }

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
      if (frames.length >= maxDepth) return false;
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
  if (!beginValue()) return "inconclusive";
  if (frames.length === 0) return "clear";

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
        if (key === null || !frame.keys) return "inconclusive";
        if (frame.keys.has(key)) return "duplicate";
        frame.keys.add(key);
        frame.state = "colon";
        continue;
      }
      if (frame.state === "colon") {
        if (json[index] !== ":") return "inconclusive";
        index += 1;
        frame.state = "value";
        continue;
      }
      if (frame.state === "value") {
        frame.state = "comma-or-end";
        if (!beginValue()) return "inconclusive";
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
        return "inconclusive";
      }
    } else {
      if (frame.state === "first" && json[index] === "]") {
        index += 1;
        frames.pop();
        continue;
      }
      if (frame.state === "first" || frame.state === "value") {
        frame.state = "comma-or-end";
        if (!beginValue()) return "inconclusive";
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
        return "inconclusive";
      }
    }
  }

  // JSON.parse remains responsible for trailing content and complete grammar.
  return "clear";
}
