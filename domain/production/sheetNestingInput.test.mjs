import assert from "node:assert/strict";
import test from "node:test";
import { validateSheetNestingInput } from "./sheetNestingInput.ts";

const baseSheet = {
  materialId: "mdf-18",
  widthMm: 2800,
  lengthMm: 2070,
  thicknessMm: 18,
  grainDirection: "length"
};

const basePart = {
  id: "part-1",
  materialId: "mdf-18",
  widthMm: 500,
  lengthMm: 700,
  thicknessMm: 18,
  quantity: 2,
  grainDirection: "length",
  geometry: "rectangular"
};

function createInput(options = {}) {
  return {
    schemaVersion: 1,
    sheet: { ...baseSheet, ...(options.sheet ?? {}) },
    kerfMm: options.kerfMm ?? 3.2,
    parts: options.parts ?? [{ ...basePart, ...(options.part ?? {}) }],
    ...(options.root ?? {})
  };
}

function assertBlocked(input, expectedMessage) {
  const report = validateSheetNestingInput(input);
  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.ok(report.diagnostics.length > 0);
  if (expectedMessage) assert.match(report.diagnostics[0], expectedMessage);
}

test("geçerli levha ve dikdörtgen parçayı 0.1 mm hassasiyetinde normalize eder", () => {
  const report = validateSheetNestingInput(createInput({
    part: { widthMm: 500.06, quantity: 3 }
  }));

  assert.equal(report.status, "ready");
  assert.equal(report.result?.sheet.widthMm, 2800);
  assert.equal(report.result?.parts[0].widthMm, 500.1);
  assert.deepEqual(report.result?.parts[0].allowedRotationsDeg, [0]);
  assert.equal(report.result?.totalPieceCount, 3);
  assert.equal(report.result?.kerfMm, 3.2);
});

test("levha ve parça damar eksenleri dik olduğunda yalnızca 90 derece dönüşe izin verir", () => {
  const report = validateSheetNestingInput(createInput({
    part: {
      widthMm: 2050,
      lengthMm: 500,
      grainDirection: "width"
    }
  }));

  assert.equal(report.status, "ready");
  assert.deepEqual(report.result?.parts[0].allowedRotationsDeg, [90]);
});

test("damar yönü none olduğunda sığan iki yönü de korur", () => {
  const report = validateSheetNestingInput(createInput({
    sheet: { grainDirection: "none" },
    part: { grainDirection: "none" }
  }));

  assert.equal(report.status, "ready");
  assert.deepEqual(report.result?.parts[0].allowedRotationsDeg, [0, 90]);
});

test("damar kısıtı olmayan parça yalnızca sığdığı 90 derece yönüyle kabul edilir", () => {
  const report = validateSheetNestingInput(createInput({
    sheet: { widthMm: 2800, lengthMm: 2070, grainDirection: "none" },
    part: { widthMm: 500, lengthMm: 2100, grainDirection: "none" }
  }));

  assert.equal(report.status, "ready");
  assert.deepEqual(report.result?.parts[0].allowedRotationsDeg, [90]);
});

test("kerf açıkça saklanır fakat henüz levha zarfına güvenlik payı gibi uygulanmaz", () => {
  const report = validateSheetNestingInput(createInput({
    sheet: { widthMm: 1000, lengthMm: 1000, grainDirection: "none" },
    kerfMm: 5,
    part: { widthMm: 1000, lengthMm: 1000, grainDirection: "none" }
  }));

  assert.equal(report.status, "ready");
  assert.equal(report.result?.kerfMm, 5);
});

test("parçasız fakat geçerli batch empty döner", () => {
  const report = validateSheetNestingInput(createInput({ parts: [] }));

  assert.equal(report.status, "empty");
  assert.deepEqual(report.result?.parts, []);
  assert.equal(report.result?.totalPieceCount, 0);
});

test("şema sürümü ve bilinmeyen alanlar reddedilir", () => {
  assertBlocked(createInput({ root: { schemaVersion: 2 } }), /şema sürümü/);
  assertBlocked(createInput({ root: { unexpected: true } }), /desteklenmeyen alan/);
});

test("negatif, sonsuz veya normalizasyon aralığını aşan kerf reddedilir", () => {
  assertBlocked(createInput({ kerfMm: -0.1 }), /kerf/);
  assertBlocked(createInput({ kerfMm: Number.POSITIVE_INFINITY }), /kerf/);
  assertBlocked(createInput({ kerfMm: Number.MAX_VALUE }), /normalizasyon aralığını/);
});

test("malzeme kimliği ve kalınlık levha ile birebir eşleşmelidir", () => {
  assertBlocked(createInput({ part: { materialId: "mdf-8" } }), /malzeme kimliği/);
  assertBlocked(createInput({ part: { thicknessMm: 8 } }), /kalınlığı/);
});

test("yinelenen parça kimliği ve güvenli olmayan quantity reddedilir", () => {
  const duplicate = createInput({
    parts: [
      { ...basePart, id: "same" },
      { ...basePart, id: "same" }
    ]
  });
  assertBlocked(duplicate, /yinelenen/i);
  assertBlocked(createInput({ part: { quantity: 1.5 } }), /güvenli bir tam sayı/);
});

test("damar yönü nedeniyle izin verilen hiçbir dönüşe sığmayan parça bloklanır", () => {
  assertBlocked(createInput({
    part: {
      widthMm: 2100,
      lengthMm: 2500,
      grainDirection: "length"
    }
  }), /damar yönünü koruyan/);
});

test("dikdörtgen dışındaki kesit geometrisi nesting girdisine alınmaz", () => {
  assertBlocked(createInput({ part: { geometry: "cutout" } }), /yalnızca rectangular/);
});

test("tek bir geçersiz parça tüm batch sonucunu bloklar; kısmi liste döndürülmez", () => {
  const report = validateSheetNestingInput(createInput({
    parts: [
      { ...basePart, id: "valid" },
      { ...basePart, id: "invalid", materialId: "other-material" }
    ]
  }));

  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
});

test("quantity toplamı güvenli tam sayı sınırını aşarsa batch bloklanır", () => {
  assertBlocked(createInput({
    parts: [
      { ...basePart, id: "large-1", quantity: Number.MAX_SAFE_INTEGER },
      { ...basePart, id: "large-2", quantity: 1 }
    ]
  }), /güvenli tam sayı aralığını/);
});

test("opaque thrown Proxy values are not inspected by sheet nesting diagnostics", () => {
  const trapCalls = { getPrototypeOf: 0, get: 0, ownKeys: 0, getOwnPropertyDescriptor: 0 };
  const opaqueThrown = new Proxy({}, {
    getPrototypeOf() { trapCalls.getPrototypeOf += 1; return Object.prototype; },
    get() { trapCalls.get += 1; return undefined; },
    ownKeys() { trapCalls.ownKeys += 1; return []; },
    getOwnPropertyDescriptor() { trapCalls.getOwnPropertyDescriptor += 1; return undefined; }
  });
  const input = new Proxy(createInput(), {
    ownKeys() { throw opaqueThrown; }
  });

  const report = validateSheetNestingInput(input);

  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.deepEqual(report.diagnostics, ["Levha yerleşim girdisi güvenli biçimde incelenemedi."]);
  assert.deepEqual(trapCalls, { getPrototypeOf: 0, get: 0, ownKeys: 0, getOwnPropertyDescriptor: 0 });
});

test("DOM-341 sparse ve accessor parça listelerini getter çalıştırmadan atomik reddeder", () => {
  const sparseParts = [];
  sparseParts.length = 3;
  sparseParts[1] = { ...basePart, id: "part-b" };
  sparseParts[2] = { ...basePart, id: "part-c", quantity: 1 };
  assertBlocked(createInput({ parts: sparseParts }), /boş veya erişimci/);

  let getterRuns = 0;
  const accessorParts = [];
  Object.defineProperty(accessorParts, "0", {
    enumerable: true,
    get() { getterRuns += 1; return { ...basePart }; }
  });
  accessorParts.length = 1;
  assertBlocked(createInput({ parts: accessorParts }), /boş veya erişimci/);
  assert.equal(getterRuns, 0);
});

test("DOM-382 zarf, levha ve parça alanlarındaki accessor/sınıf/sembol girdilerini getter çalıştırmadan atomik reddeder", () => {
  let getterRuns = 0;
  const withAccessor = (target, key, value) => {
    Object.defineProperty(target, key, {
      enumerable: true,
      get() { getterRuns += 1; return value; }
    });
    return target;
  };

  const envelope = createInput();
  withAccessor(envelope, "schemaVersion", 1);
  assertBlocked(envelope, /own enumerable data property/);

  const sheetAccessor = createInput();
  withAccessor(sheetAccessor.sheet, "widthMm", 2800);
  assertBlocked(sheetAccessor, /own enumerable data property/);

  const partAccessor = createInput();
  withAccessor(partAccessor.parts[0], "quantity", 2);
  assertBlocked(partAccessor, /own enumerable data property/);

  const kerfAccessor = createInput();
  withAccessor(kerfAccessor, "kerfMm", 3.2);
  assertBlocked(kerfAccessor, /own enumerable data property/);
  assert.equal(getterRuns, 0);

  class Wrap {
    constructor(value) { Object.assign(this, value); }
  }
  const classInput = createInput();
  assertBlocked(
    new Wrap({ ...classInput, sheet: new Wrap(classInput.sheet), parts: [new Wrap(classInput.parts[0])] }),
    /düz JSON nesnesi/
  );

  const symbolInput = createInput();
  symbolInput.sheet[Symbol("extra")] = 1;
  assertBlocked(symbolInput, /yalnızca metin anahtarı/);

  const nonEnumerable = createInput();
  const partCopy = { ...basePart };
  delete partCopy.quantity;
  Object.defineProperty(partCopy, "quantity", { enumerable: false, value: 2 });
  nonEnumerable.parts = [partCopy];
  assertBlocked(nonEnumerable, /own enumerable data property/);

  const extended = createInput();
  extended.parts.extra = 1;
  assertBlocked(extended, /boş veya erişimci/);
  class SubArray extends Array {}
  assertBlocked({ ...createInput(), parts: SubArray.from([{ ...basePart }]) }, /standart yoğun dizi/);

  const secret = "gizli-proxy-ileti";
  const throwingProxy = new Proxy({}, {
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); },
    getPrototypeOf() { throw new Error(secret); }
  });
  const proxyReport = validateSheetNestingInput(throwingProxy);
  assert.equal(proxyReport.status, "blocked");
  assert.equal(proxyReport.result, null);
  assert.ok(!proxyReport.diagnostics.join(" ").includes(secret));

  const valid = createInput({ part: { quantity: 3 } });
  const before = JSON.stringify(valid);
  const ready = validateSheetNestingInput(valid);
  assert.equal(ready.status, "ready");
  assert.equal(ready.result?.sheet.widthMm, 2800);
  assert.equal(ready.result?.sheet.lengthMm, 2070);
  assert.equal(ready.result?.parts[0].quantity, 3);
  assert.equal(ready.result?.totalPieceCount, 3);
  assert.equal(JSON.stringify(valid), before);
});
