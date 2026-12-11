import assert from "node:assert/strict";
import test from "node:test";
import { calculateProjectLaborOperationPricingSummary } from "./projectLaborOperationPricing.ts";

const usage = (overrides = {}) => ({
  id: "assembly-labor",
  category: "labor",
  description: "Dolap montaj işçiliği",
  duration: 1.5,
  unit: "h",
  tariffId: "labor-hourly",
  ...overrides
});
const tariff = (overrides = {}) => ({
  tariffId: "labor-hourly",
  category: "labor",
  unit: "h",
  unitPriceMinor: 2400,
  currencyCode: "TRY",
  sourceReference: "atolye-tarife:v1",
  ...overrides
});

test("işçilik ve operasyon sürelerini aynı birimli açık tarifelerle fiyatlandırır", () => {
  const summary = calculateProjectLaborOperationPricingSummary([
    usage(),
    usage({ id: "edge-trimming", category: "operation", description: "Kenar işleme operasyonu", duration: 15, unit: "min", tariffId: "edge-operation-minute" })
  ], [
    tariff(),
    tariff({ tariffId: "edge-operation-minute", category: "operation", unit: "min", unitPriceMinor: 30, sourceReference: "makine-tarife:2026-11" })
  ]);
  assert.equal(summary.status, "ready");
  assert.equal(summary.currencyCode, "TRY");
  assert.equal(summary.requiredLineCount, 2);
  assert.equal(summary.pricedLineCount, 2);
  assert.deepEqual(summary.lines.map((line) => line.lineTotalMinor), [3600, 450]);
  assert.deepEqual(summary.lines.map((line) => line.tariffId), ["labor-hourly", "edge-operation-minute"]);
  assert.deepEqual(summary.lines.map((line) => line.sourceReference), ["atolye-tarife:v1", "makine-tarife:2026-11"]);
  assert.equal(summary.costSummary.categoryTotalsMinor.labor, 3600);
  assert.equal(summary.costSummary.categoryTotalsMinor.operation, 450);
  assert.equal(summary.costSummary.grandTotalMinor, 4050);
});

test("boş proje fiyat veya süre uydurmadan empty döndürür", () => {
  const summary = calculateProjectLaborOperationPricingSummary([], []);
  assert.equal(summary.status, "empty");
  assert.equal(summary.costSummary, null);
  assert.equal(summary.requiredLineCount, 0);
});

test("eksik tarife kısmi parasal toplam üretmez", () => {
  const summary = calculateProjectLaborOperationPricingSummary([
    usage(),
    usage({ id: "drilling", category: "operation", tariffId: "drilling-minute", unit: "min" })
  ], [tariff()]);
  assert.equal(summary.status, "incomplete");
  assert.equal(summary.costSummary, null);
  assert.equal(summary.lines.length, 0);
  assert.equal(summary.requiredLineCount, 2);
  assert.equal(summary.pricedLineCount, 1);
  assert.deepEqual(summary.missingTariffs.map((issue) => [issue.code, issue.usageId, issue.tariffId, issue.requiredUnit]),
    [["missing-tariff", "drilling", "drilling-minute", "min"]]);
});

test("tarife birimi farklıysa dakika-saat dönüşümü yapmadan incomplete döndürür", () => {
  const summary = calculateProjectLaborOperationPricingSummary([usage({ duration: 30, unit: "min" })], [tariff()]);
  assert.equal(summary.status, "incomplete");
  assert.equal(summary.costSummary, null);
  assert.equal(summary.missingTariffs[0].code, "unit-mismatch");
  assert.equal(summary.missingTariffs[0].requiredUnit, "min");
  assert.deepEqual(summary.missingTariffs[0].availableUnits, ["h"]);
});

test("işçilik satırı operasyon tarifesini kullanamaz", () => {
  const summary = calculateProjectLaborOperationPricingSummary([usage()], [tariff({ category: "operation" })]);
  assert.equal(summary.status, "blocked");
  assert.match(summary.diagnostics[0], /kategorisi.*eşleşmiyor/);
});

test("farklı para birimli tarifeler tek toplamı bloklar", () => {
  const summary = calculateProjectLaborOperationPricingSummary([
    usage(),
    usage({ id: "machine", category: "operation", tariffId: "machine-hourly" })
  ], [tariff(), tariff({ tariffId: "machine-hourly", category: "operation", currencyCode: "USD", sourceReference: "machine-rate:v1" })]);
  assert.equal(summary.status, "blocked");
  assert.equal(summary.costSummary, null);
  assert.match(summary.diagnostics[0], /farklı para birimleri/);
});

test("yinelenen kullanım/tarife kimliği ve bilinmeyen alan reddedilir", () => {
  const summaries = [
    calculateProjectLaborOperationPricingSummary([usage(), usage()], [tariff()]),
    calculateProjectLaborOperationPricingSummary([usage()], [tariff(), tariff()]),
    calculateProjectLaborOperationPricingSummary([usage({ guessedDuration: 2 })], [tariff()])
  ];
  for (const summary of summaries) {
    assert.equal(summary.status, "blocked");
    assert.equal(summary.costSummary, null);
    assert.equal(summary.diagnostics.length, 1);
  }
});

test("süre, birim, fiyat, para birimi ve kaynak referansı doğrulanır", () => {
  const cases = [
    { items: [usage({ duration: 0 })], rates: [tariff()] },
    { items: [usage({ duration: 0.0000001 })], rates: [tariff()] },
    { items: [usage({ unit: "adet" })], rates: [tariff()] },
    { items: [usage()], rates: [tariff({ unitPriceMinor: -1 })] },
    { items: [usage()], rates: [tariff({ currencyCode: "try" })] },
    { items: [usage()], rates: [tariff({ sourceReference: " " })] }
  ];
  for (const entry of cases) {
    const summary = calculateProjectLaborOperationPricingSummary(entry.items, entry.rates);
    assert.equal(summary.status, "blocked");
    assert.equal(summary.costSummary, null);
  }
});

test("açık sıfır tarife fiyatı geçerlidir ancak varsayılmaz", () => {
  const summary = calculateProjectLaborOperationPricingSummary([usage()], [
    tariff({ unitPriceMinor: 0, sourceReference: "approved-free-work:v1" })
  ]);
  assert.equal(summary.status, "ready");
  assert.equal(summary.costSummary.grandTotalMinor, 0);
  assert.equal(summary.lines[0].unitPriceMinor, 0);
  assert.equal(summary.lines[0].sourceReference, "approved-free-work:v1");
});



test("doğrudan işçilik ve tarife listeleri accessor, sparse array ve Proxy girdilerini atomik reddeder", () => {
  let usageGetterCalls = 0;
  const accessorUsage = usage();
  Object.defineProperty(accessorUsage, "duration", {
    enumerable: true,
    configurable: true,
    get() {
      usageGetterCalls += 1;
      return 1.5;
    }
  });
  const accessorUsageSummary = calculateProjectLaborOperationPricingSummary([accessorUsage], [tariff()]);
  assert.equal(accessorUsageSummary.status, "blocked");
  assert.equal(accessorUsageSummary.costSummary, null);
  assert.deepEqual(accessorUsageSummary.lines, []);
  assert.equal(usageGetterCalls, 0);

  let tariffGetterCalls = 0;
  const accessorTariff = tariff();
  Object.defineProperty(accessorTariff, "unitPriceMinor", {
    enumerable: true,
    configurable: true,
    get() {
      tariffGetterCalls += 1;
      return 2400;
    }
  });
  const accessorTariffSummary = calculateProjectLaborOperationPricingSummary([usage()], [accessorTariff]);
  assert.equal(accessorTariffSummary.status, "blocked");
  assert.equal(accessorTariffSummary.costSummary, null);
  assert.deepEqual(accessorTariffSummary.lines, []);
  assert.equal(tariffGetterCalls, 0);

  const sparseUsages = [];
  sparseUsages.length = 1;
  const sparseUsageSummary = calculateProjectLaborOperationPricingSummary(sparseUsages, [tariff()]);
  assert.equal(sparseUsageSummary.status, "blocked");
  assert.equal(sparseUsageSummary.costSummary, null);

  const proxyUsageRow = new Proxy(usage(), {
    ownKeys() {
      throw new Error("work item reflection failed");
    }
  });
  let proxyUsageSummary;
  assert.doesNotThrow(() => {
    proxyUsageSummary = calculateProjectLaborOperationPricingSummary([proxyUsageRow], [tariff()]);
  });
  assert.equal(proxyUsageSummary.status, "blocked");
  assert.equal(proxyUsageSummary.costSummary, null);

  const proxyTariffs = new Proxy([tariff()], {
    ownKeys() {
      throw new Error("tariff table reflection failed");
    }
  });
  let proxyTariffSummary;
  assert.doesNotThrow(() => {
    proxyTariffSummary = calculateProjectLaborOperationPricingSummary([usage()], proxyTariffs);
  });
  assert.equal(proxyTariffSummary.status, "blocked");
  assert.equal(proxyTariffSummary.costSummary, null);

  const oversizedUsages = new Array(100_001);
  const oversizedSummary = calculateProjectLaborOperationPricingSummary(oversizedUsages, [tariff()]);
  assert.equal(oversizedSummary.status, "blocked");
  assert.equal(oversizedSummary.costSummary, null);
  assert.match(oversizedSummary.diagnostics[0], /100000/);
});

test("DOM-391: iptal edilmiş ve fırlatan Proxy işçilik/tarife girdileri ham mesaj sızdırmadan atomik bloklanır", () => {
  const secret = "DOM391_GIZLI_PROXY_MESAJI";
  const assertBlockedWithoutLeak = (summary) => {
    assert.equal(summary.status, "blocked");
    assert.equal(summary.costSummary, null);
    assert.deepEqual(summary.lines, []);
    assert.equal(summary.diagnostics.length, 1);
    assert.equal(summary.diagnostics.join("\n").includes(secret), false);
    assert.equal(summary.diagnostics.join("\n").includes("IsArray"), false);
    assert.equal(summary.diagnostics.join("\n").includes("revoked"), false);
  };

  const revokedTariffs = Proxy.revocable([tariff()], {});
  revokedTariffs.revoke();
  // DOM-428: revoked tariff-list classification now surfaces its registered
  // label diagnostic instead of collapsing to the whole-summary generic.
  assertBlockedWithoutLeak(calculateProjectLaborOperationPricingSummary([usage()], revokedTariffs.proxy));
  assert.equal(
    calculateProjectLaborOperationPricingSummary([usage()], revokedTariffs.proxy).diagnostics[0],
    "İşçilik/operasyon tarife tablosu güvenli biçimde incelenemedi."
  );

  const revokedUsages = Proxy.revocable([usage()], {});
  revokedUsages.revoke();
  assertBlockedWithoutLeak(calculateProjectLaborOperationPricingSummary(revokedUsages.proxy, [tariff()]));

  const throwingTariffArray = new Proxy([tariff()], {
    getPrototypeOf() {
      throw new Error(secret);
    }
  });
  assertBlockedWithoutLeak(calculateProjectLaborOperationPricingSummary([usage()], throwingTariffArray));

  const throwingUsageRow = new Proxy(usage(), {
    ownKeys() {
      throw new Error(secret);
    }
  });
  assertBlockedWithoutLeak(calculateProjectLaborOperationPricingSummary([throwingUsageRow], [tariff()]));

  const denseUsages = [usage()];
  const denseTariffs = [tariff()];
  const denseSnapshot = JSON.parse(JSON.stringify({ denseUsages, denseTariffs }));
  const ready = calculateProjectLaborOperationPricingSummary(denseUsages, denseTariffs);
  assert.equal(ready.status, "ready");
  assert.equal(ready.currencyCode, "TRY");
  assert.equal(ready.requiredLineCount, 1);
  assert.equal(ready.pricedLineCount, 1);
  assert.equal(ready.lines[0].lineTotalMinor, 3600);
  assert.equal(ready.lines[0].tariffId, "labor-hourly");
  assert.equal(ready.costSummary.grandTotalMinor, 3600);
  assert.deepEqual({ denseUsages, denseTariffs }, denseSnapshot);
});

test("DOM-428 labor-operation list classifications never leak opaque reflection failures", () => {
  const secret = "dom428-opaque-secret";
  const revoked = (target = []) => {
    const revocable = Proxy.revocable(target, {});
    revocable.revoke();
    return revocable.proxy;
  };
  const throwing = (target = []) => new Proxy(target, {
    getPrototypeOf() { throw new Error(secret); },
    ownKeys() { throw new Error(secret); },
    getOwnPropertyDescriptor() { throw new Error(secret); }
  });
  const assertBlocked = (summary, diagnostics) => {
    assert.equal(summary.status, "blocked");
    assert.equal(summary.costSummary, null);
    assert.deepEqual(summary.lines, []);
    assert.deepEqual(summary.diagnostics, diagnostics);
    const serialized = JSON.stringify(summary.diagnostics);
    assert.equal(serialized.includes(secret), false);
    assert.equal(serialized.includes("IsArray"), false);
    assert.equal(serialized.includes("revoked"), false);
  };

  // Revoked tariff table: label diagnostic, not the whole-summary generic.
  assert.doesNotThrow(() => {
    assertBlocked(
      calculateProjectLaborOperationPricingSummary([usage()], revoked([tariff()])),
      ["İşçilik/operasyon tarife tablosu güvenli biçimde incelenemedi."]);
  });
  assertBlocked(calculateProjectLaborOperationPricingSummary([usage()], throwing([tariff()])),
    ["İşçilik/operasyon tarife tablosu güvenli biçimde incelenemedi."]);
  assertBlocked(calculateProjectLaborOperationPricingSummary([usage()], "x"),
    ["İşçilik/operasyon tarife tablosu bir liste olmalıdır."]);

  // Revoked usage list (tariffs validated first, so pass dense tariffs).
  assert.doesNotThrow(() => {
    assertBlocked(
      calculateProjectLaborOperationPricingSummary(revoked([usage()]), [tariff()]),
      ["İşçilik/operasyon kullanım satırları güvenli biçimde incelenemedi."]);
  });
  assertBlocked(calculateProjectLaborOperationPricingSummary(throwing([usage()]), [tariff()]),
    ["İşçilik/operasyon kullanım satırları güvenli biçimde incelenemedi."]);
  assertBlocked(calculateProjectLaborOperationPricingSummary("x", [tariff()]),
    ["İşçilik/operasyon kullanım satırları bir liste olmalıdır."]);

  // Dense valid input stays ready and the sources are not mutated.
  const denseUsages = [usage()];
  const denseTariffs = [tariff()];
  const before = JSON.stringify({ denseUsages, denseTariffs });
  const valid = calculateProjectLaborOperationPricingSummary(denseUsages, denseTariffs);
  assert.equal(valid.status, "ready");
  assert.equal(valid.currencyCode, "TRY");
  assert.equal(valid.requiredLineCount, 1);
  assert.equal(valid.pricedLineCount, 1);
  assert.equal(valid.lines[0].lineTotalMinor, 3600);
  assert.equal(valid.costSummary.grandTotalMinor, 3600);
  assert.equal(JSON.stringify({ denseUsages, denseTariffs }), before);
});
