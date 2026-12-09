import assert from "node:assert/strict";
import test from "node:test";
import { calculateSheetNestingLayout } from "./sheetNestingLayout.ts";
import { validateSheetNestingInput } from "./sheetNestingInput.ts";

const sheetBase = { materialId: "mdf-18", widthMm: 1003, lengthMm: 1003, thicknessMm: 18, grainDirection: "none" };
const partBase = {
  id: "part-1", materialId: "mdf-18", widthMm: 500, lengthMm: 500,
  thicknessMm: 18, quantity: 1, grainDirection: "none", geometry: "rectangular"
};
function batch(options = {}) {
  const report = validateSheetNestingInput({
    schemaVersion: 1, sheet: { ...sheetBase, ...(options.sheet ?? {}) },
    kerfMm: options.kerfMm ?? 3,
    parts: options.parts ?? [{ ...partBase, ...(options.part ?? {}) }]
  });
  if (report.status === "blocked" || report.result === null) throw new Error(report.diagnostics.join(" "));
  return report.result;
}
function blocked(value, pattern) {
  const report = calculateSheetNestingLayout(value);
  assert.equal(report.status, "blocked");
  assert.equal(report.result, null);
  assert.ok(report.diagnostics.length > 0);
  if (pattern) assert.match(report.diagnostics.join(" "), pattern);
}

test("aynı sıradaki parçalar arasında kerf kadar boşluk bırakır", () => {
  const r = calculateSheetNestingLayout(batch({
    sheet: { widthMm: 1003, lengthMm: 500 },
    parts: [{ ...partBase, id: "part-a" }, { ...partBase, id: "part-b" }]
  }));
  assert.equal(r.status, "ready");
  assert.equal(r.result?.sheets.length, 1);
  assert.deepEqual(r.result?.sheets[0].placements.map((p) => p.xMm), [0, 503]);
  const placements = r.result?.sheets[0].placements ?? [];
  assert.equal(placements[1].xMm - placements[0].xMm - placements[0].widthMm, 3);
});

test("kerf dahil yatay aralık sığmazsa ikinci levhayı açar", () => {
  const r = calculateSheetNestingLayout(batch({
    sheet: { widthMm: 1002.9, lengthMm: 500 },
    parts: [{ ...partBase, id: "a" }, { ...partBase, id: "b" }]
  }));
  assert.equal(r.status, "ready");
  assert.equal(r.result?.sheets.length, 2);
});

test("ardışık sıralar arasında kerf tüketir", () => {
  const r = calculateSheetNestingLayout(batch({
    sheet: { widthMm: 500, lengthMm: 1003 },
    parts: [{ ...partBase, id: "a" }, { ...partBase, id: "b" }]
  }));
  assert.equal(r.status, "ready");
  assert.deepEqual(r.result?.sheets[0].placements.map((p) => p.yMm), [0, 503]);
});

test("kerf dahil düşey aralık sığmazsa yeni levha kullanır", () => {
  const r = calculateSheetNestingLayout(batch({
    sheet: { widthMm: 500, lengthMm: 1002.9 },
    parts: [{ ...partBase, id: "a" }, { ...partBase, id: "b" }]
  }));
  assert.equal(r.status, "ready");
  assert.equal(r.result?.sheets.length, 2);
});

test("damar uyumlu 90 derece dönüşte yerleşmiş ölçüleri değiştirir", () => {
  const r = calculateSheetNestingLayout(batch({
    sheet: { widthMm: 700, lengthMm: 500, grainDirection: "length" },
    part: { widthMm: 500, lengthMm: 700, grainDirection: "width" }
  }));
  assert.equal(r.status, "ready");
  assert.deepEqual(r.result?.sheets[0].placements[0], {
    sourcePartId: "part-1", pieceNumber: 1, xMm: 0, yMm: 0,
    widthMm: 700, lengthMm: 500, rotationDeg: 90
  });
});

test("quantity her fiziksel parça için ayrı placement ve sıra numarası üretir", () => {
  const r = calculateSheetNestingLayout(batch({ part: { quantity: 3 } }));
  assert.equal(r.status, "ready");
  assert.equal(r.result?.totalPieceCount, 3);
  assert.deepEqual(r.result?.sheets.flatMap((s) => s.placements.map((p) => p.pieceNumber)), [1, 2, 3]);
  assert.deepEqual(r.result?.sheets.map((s) => s.pieceCount), [3]);
});

test("uzun kenara göre kararlı sıralar ve aynı girdide aynı sonucu üretir", () => {
  const input = batch({ parts: [
    { ...partBase, id: "small", widthMm: 200, lengthMm: 200 },
    { ...partBase, id: "large", widthMm: 600, lengthMm: 400 }
  ] });
  const first = calculateSheetNestingLayout(input);
  assert.equal(first.status, "ready");
  assert.deepEqual(first, calculateSheetNestingLayout(input));
  assert.deepEqual(first.result?.sheets[0].placements.map((p) => p.sourcePartId), ["large", "small"]);
});

test("yerleşimler levha sınırında kalır ve her parça çifti arasında kerf korunur", () => {
  const r = calculateSheetNestingLayout(batch({ part: { quantity: 4 } }));
  assert.equal(r.status, "ready");
  const placements = r.result?.sheets[0].placements ?? [];
  const kerf = r.result?.kerfMm ?? 0;
  const sheet = r.result?.sheet;
  for (const p of placements) {
    assert.ok(p.xMm >= 0 && p.yMm >= 0);
    assert.ok(p.xMm + p.widthMm <= (sheet?.widthMm ?? 0));
    assert.ok(p.yMm + p.lengthMm <= (sheet?.lengthMm ?? 0));
  }
  for (let i = 0; i < placements.length; i += 1) {
    for (let j = i + 1; j < placements.length; j += 1) {
      const a = placements[i], b = placements[j];
      const separated =
        a.xMm + a.widthMm + kerf <= b.xMm ||
        b.xMm + b.widthMm + kerf <= a.xMm ||
        a.yMm + a.lengthMm + kerf <= b.yMm ||
        b.yMm + b.lengthMm + kerf <= a.yMm;
      assert.ok(separated);
    }
  }
});

test("trim payı tanımlanmadığında levha kenarına ek boşluk uydurmaz", () => {
  const r = calculateSheetNestingLayout(batch({
    sheet: { widthMm: 1000, lengthMm: 1000 }, kerfMm: 5,
    part: { widthMm: 1000, lengthMm: 1000 }
  }));
  assert.equal(r.status, "ready");
  assert.deepEqual(r.result?.sheets[0].placements.map(({ xMm, yMm }) => [xMm, yMm]), [[0, 0]]);
  assert.equal("edgeTrimMm" in (r.result ?? {}), false);
});

test("kullanıcı tanımlı dört kenar trim payı fiziksel levha koordinatlarına uygulanır", () => {
  const input = batch({
    sheet: { widthMm: 1000, lengthMm: 1000 },
    kerfMm: 0,
    part: { widthMm: 900, lengthMm: 900 }
  });
  const edgeTrimMm = { left: 10, right: 20, top: 30, bottom: 40 };
  const report = calculateSheetNestingLayout({ ...input, edgeTrimMm });
  assert.equal(report.status, "ready");
  assert.deepEqual(report.result?.edgeTrimMm, edgeTrimMm);
  assert.deepEqual(
    report.result?.sheets[0].placements.map(({ xMm, yMm }) => [xMm, yMm]),
    [[10, 30]]
  );
  const placement = report.result?.sheets[0].placements[0];
  assert.ok(placement);
  assert.ok(placement.xMm + placement.widthMm <= 980);
  assert.ok(placement.yMm + placement.lengthMm <= 960);
});

test("yeni nesting sırası da sol trim payından başlar", () => {
  const input = batch({
    sheet: { widthMm: 1000, lengthMm: 900 },
    kerfMm: 0,
    part: { widthMm: 900, lengthMm: 400, quantity: 2 }
  });
  const report = calculateSheetNestingLayout({
    ...input,
    edgeTrimMm: { left: 10, right: 10, top: 20, bottom: 20 }
  });
  assert.equal(report.status, "ready");
  assert.deepEqual(
    report.result?.sheets[0].placements.map(({ xMm, yMm }) => [xMm, yMm]),
    [[10, 20], [10, 420]]
  );
});

test("geçersiz veya kullanılabilir alan bırakmayan trim payları yerleşimi engeller", () => {
  const input = batch({ sheet: { widthMm: 1000, lengthMm: 1000 } });
  blocked({ ...input, edgeTrimMm: { left: -1, right: 0, top: 0, bottom: 0 } }, /sıfır veya pozitif/);
  blocked({ ...input, edgeTrimMm: { left: 0.05, right: 0, top: 0, bottom: 0 } }, /0.1 mm hassasiyetinde/);
  blocked({ ...input, edgeTrimMm: { left: 500, right: 500, top: 0, bottom: 0 } }, /pozitif kullanılabilir genişlik/);
  blocked({ ...input, edgeTrimMm: { left: 0, right: 0, top: 500, bottom: 500 } }, /pozitif kullanılabilir uzunluk/);
});

test("kesirli kenar payları 0.1 mm integer tick toplamıyla kabul edilir", () => {
  const input = batch({
    sheet: { widthMm: 1000, lengthMm: 1000 },
    kerfMm: 0,
    part: { widthMm: 500, lengthMm: 500 }
  });
  const edgeTrimMm = { left: 0.1, right: 0.2, top: 0.3, bottom: 0.4 };
  const report = calculateSheetNestingLayout({ ...input, edgeTrimMm });
  assert.equal(report.status, "ready");
  assert.deepEqual(report.result?.edgeTrimMm, edgeTrimMm);
  assert.deepEqual(
    report.result?.sheets[0].placements.map(({ xMm, yMm }) => [xMm, yMm]),
    [[0.1, 0.3]]
  );
});

test("boş batch empty döner ve levha oluşturmaz", () => {
  const r = calculateSheetNestingLayout(batch({ parts: [] }));
  assert.equal(r.status, "empty");
  assert.deepEqual(r.result?.sheets, []);
  assert.equal(r.result?.totalPieceCount, 0);
});

test("türetilmiş dönüşler yeniden hesaplanır ve giriş nesnesi değiştirilmez", () => {
  const input = batch({
    sheet: { widthMm: 1000, lengthMm: 500, grainDirection: "length" },
    part: { widthMm: 500, lengthMm: 400, grainDirection: "length" }
  });
  input.parts[0].allowedRotationsDeg = [90];
  const before = JSON.stringify(input);
  const r = calculateSheetNestingLayout(input);
  assert.equal(r.status, "ready");
  assert.equal(r.result?.sheets[0].placements[0].rotationDeg, 0);
  assert.equal(JSON.stringify(input), before);
});

test("toplam adet uyuşmazlığı ve bilinmeyen alanlar kısmi sonuç üretmez", () => {
  const input = batch();
  blocked({ ...input, totalPieceCount: 2 }, /toplam parça adedi/);
  blocked({ ...input, unexpected: true }, /desteklenmeyen alan/);
});

test("kesitli geometri yerleşimi bütünüyle engeller", () => {
  const input = batch();
  blocked({ ...input, parts: [{ ...input.parts[0], geometry: "cutout" }] }, /yalnızca rectangular/);
});

test("50.000 üzerindeki quantity bellek sınırı nedeniyle blocked döner", () => {
  blocked(batch({ part: { quantity: 50_001 } }), /en fazla 50000 fiziksel parçayı/);
});

test("DOM-342 sparse ve accessor batch parça listelerini getter çalıştırmadan atomik reddeder", () => {
  const input = batch();
  const sparseParts = [];
  sparseParts.length = 2;
  sparseParts[1] = input.parts[0];
  blocked({ ...input, parts: sparseParts }, /Levha nesting batch parçaları boş veya erişimci/);

  let getterRuns = 0;
  const accessorParts = [];
  Object.defineProperty(accessorParts, "0", {
    enumerable: true,
    get() { getterRuns += 1; return input.parts[0]; }
  });
  accessorParts.length = 1;
  blocked({ ...input, parts: accessorParts }, /Levha nesting batch parçaları boş veya erişimci/);
  assert.equal(getterRuns, 0);
});

test("DOM-382 zarf, levha, parça ve trim alanlarındaki accessor/sınıf/sembol girdilerini getter çalıştırmadan atomik reddeder", () => {
  const input = batch();
  let getterRuns = 0;
  const withAccessor = (target, key, value) => {
    const copy = { ...target };
    Object.defineProperty(copy, key, {
      enumerable: true,
      get() { getterRuns += 1; return value; }
    });
    return copy;
  };

  blocked(withAccessor(input, "schemaVersion", 1), /own enumerable data property/);
  blocked(withAccessor(input, "totalPieceCount", input.totalPieceCount), /own enumerable data property/);
  blocked(withAccessor(input, "kerfMm", input.kerfMm), /own enumerable data property/);
  blocked({ ...input, sheet: withAccessor(input.sheet, "widthMm", input.sheet.widthMm) }, /own enumerable data property/);
  blocked({ ...input, parts: [withAccessor(input.parts[0], "quantity", 1)] }, /own enumerable data property/);
  blocked(
    { ...input, edgeTrimMm: withAccessor({ left: 0, right: 0, top: 0, bottom: 0 }, "left", 0) },
    /own enumerable data property/
  );
  assert.equal(getterRuns, 0);

  class Wrap {
    constructor(value) { Object.assign(this, value); }
  }
  blocked(new Wrap({ ...input, sheet: new Wrap(input.sheet), parts: [new Wrap(input.parts[0])] }), /düz JSON nesnesi/);

  const symbolInput = { ...input, sheet: { ...input.sheet } };
  symbolInput.sheet[Symbol("extra")] = 1;
  blocked(symbolInput, /yalnızca metin anahtarı/);

  const extended = { ...input, parts: [...input.parts] };
  extended.parts.extra = 1;
  blocked(extended, /boş veya erişimci/);
  class SubArray extends Array {}
  blocked({ ...input, parts: SubArray.from(input.parts) }, /standart yoğun dizi/);

  const secret = "gizli-proxy-ileti";
  const throwingProxy = new Proxy({}, {
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); },
    getPrototypeOf() { throw new Error(secret); }
  });
  const proxyReport = calculateSheetNestingLayout(throwingProxy);
  assert.equal(proxyReport.status, "blocked");
  assert.equal(proxyReport.result, null);
  assert.ok(!proxyReport.diagnostics.join(" ").includes(secret));

  const before = JSON.stringify(input);
  const ready = calculateSheetNestingLayout(input);
  assert.equal(ready.status, "ready");
  assert.equal(ready.result?.sheet.widthMm, input.sheet.widthMm);
  assert.equal(ready.result?.totalPieceCount, input.totalPieceCount);
  assert.equal(ready.result?.sheets[0].placements[0].sourcePartId, "part-1");
  assert.equal(JSON.stringify(input), before);
});
