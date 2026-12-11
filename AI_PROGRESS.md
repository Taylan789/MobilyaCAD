## 4 Aralık 2026 23:49 TRT — DOM-333 QA regresyon matcher düzeltmesi

- **Base:** `daff2655da20f7c54d1514a31bb9d4266108cf54` (test düzeltmesi commit'i).
- **Bulgular:** Önceki exact-SHA QA [#47374575635](https://github.com/Taylan789/MobilyaCAD/actions/runs/47374575635) shared-domain testlerinde 1060/1061 geçti. Üretim davranışı doğru biçimde 100.000 sınır tanısını üretti; yeni testteki regex iki ters eğik çizgiyi literal beklediği için eşleşmedi.
- **Düzeltme:** Yalnızca `domain/production/projectSheetCutPlanFile.test.mjs` içindeki iki assertion matcher'ı gerçek nokta karakterini kaçışlayan tek ters eğik çizgiye düzeltildi. Üretim kodu ve test kapsamı değiştirilmedi/zayıflatılmadı.
- **Test commit:** [daff2655](https://github.com/Taylan789/MobilyaCAD/commit/daff2655da20f7c54d1514a31bb9d4266108cf54).
- **Exact-SHA CI/QA/Pages:** Bu commit sonrası sonuçlar henüz alınmadı; doğrulama bekleniyor. Önceki Pages [#47374575601](https://github.com/Taylan789/MobilyaCAD/actions/runs/47374575601) QA kapısında durdu, deploy adımı çalışmadı.
- **AI Developer:** [#47397821793](https://github.com/Taylan789/MobilyaCAD/actions/runs/47397821793) OpenRouter free-model günlük kotası HTTP 429 (50/50, kalan 0) nedeniyle başarısız; rerun yapılmadı. Integration/performance job skipped; bu turda uzman branch/job kanıtı yok.
- **Sahiplik:** Frontend, adapter/benchmark, workflow/secrets, diğer ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki:** DOM-334 aggregate physical placement bütçesi; ancak önce bu düzeltmenin exact-SHA CI/QA/Pages sonuçları doğrulanacak.

## 4 Aralık 2026 19:16 TRT — DOM-333 IMPLEMENTED; exact-SHA validation pending

- **Base HEAD:** ef732829535e28425ada40826f20b07d0e2a6f30. **Implementation commit:** [5b78f907](https://github.com/Taylan789/MobilyaCAD/commit/5b78f9073143c79c523a77610e4517cfb4ddadc6).
- **Teslimat:** Çoklu grup proje kesim planı JSON v1/v2/v3 ortak doğrulama yoluna seçili kaynak Part listesi için 100.000 öğe tavanı eklendi. Tavan mevcut nesting girdisi 100.000 öğe sınırını yeniden kullanır; böylece mevcut grup sayısı ≤ seçili kaynak Part sayısı invariantı grup sayısını da sınırlar. Aşım, import ve export sırasında ID eşleme/nested plan doğrulamasından önce atomik blocked/null sonuç üretir.
- **Regresyon testi:** 100.001 Part ID ile serializer ve parser ayrı ayrı blocked/null davranışı ve tanı metni doğrulanıyor. Önceki grup sayısı > kaynak Part sayısı regresyonu korunuyor.
- **Değişen dosyalar:** domain/production/projectSheetCutPlanFile.ts, domain/production/projectSheetCutPlanFile.test.mjs, AI_COORDINATION.md, PRODUCT_ROADMAP.md. Frontend, adapter/benchmark, workflow, secrets, diğer ajan branch'leri ve main değiştirilmedi.
- **Exact-SHA CI/QA/Pages:** Bu kayıt yazılırken henüz run görünmedi; doğrulama bekliyor, başarı iddiası yok. Önceki HEAD ef732829 için CI [#47288448546](https://github.com/Taylan789/MobilyaCAD/actions/runs/47288448546), QA [#47288448511](https://github.com/Taylan789/MobilyaCAD/actions/runs/47288448511) ve Pages [#47288448496](https://github.com/Taylan789/MobilyaCAD/actions/runs/47288448496) SUCCESS idi; bu yeni SHA'nın yerine geçmez.
- **AI Developer:** [#47310170932](https://github.com/Taylan789/MobilyaCAD/actions/runs/47310170932) OpenRouter free-model daily HTTP 429 ile başarısız; log incelendi. Integration/performance specialist job aynı run'da skipped; mevcut specialist branch/job kanıtı yok. Tekrar eden aynı 429 için kör rerun yapılmadı; ücretli servis/secret/ayar değiştirilmedi.
- **Bilinen sınırlar:** Bu dilim toplam physical placement, ID/provenance metadata UTF-8 byte bütçesi veya tüm JSON zarfı byte tavanı getirmez. Mevcut 8 MiB Part snapshot sınırı yalnızca snapshot içindir. CNC/atölye doğrulaması yok.
- **Sonraki görev DOM-334:** Çoklu grup totalPieceCount toplamını tek 100.000 öğe bütçesiyle sınırla ve sınır/taşma regresyonlarını v1/v2/v3 için kapsa; ardından metadata byte bütçesi ve bütün zarf UTF-8 tavanını geriye uyumlu tasarla.

---

## 2 Aralık 2026 22:37 TRT — DOM-330 IMPLEMENTED; exact-SHA validation pending

- **Base HEAD:** 45cd08b9ef81fe1b4a586f0a0b2a985a7cb55039. **Implementation commit:** de314eedaf191314b91569959aea28dcc7b16da9.
- **Previous task closeout:** DOM-329 implementation e9e32bd3bebfe1b2e7975808e0ab0886e93375f7 is verified and deployed: CI #46939727787, QA #46939727799, Pages #46939728010 all SUCCESS; Pages exact SHA confirmed. QA: 715/715 frontend + 1056/1056 shared-domain tests, strict domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities.
- **Delivery:** The standalone directional edge-banding consumption JSON v1 adapter now has a 5,000,000-byte UTF-8 ceiling for both import and export. It reuses the allocation-free hasUtf8ByteLengthAtMost helper. Existing 5,000,000 UTF-16 code-unit fast rejection, duplicate-key preflight, 64-frame scan budget, JSON v1 envelope, mm/m units and provenance validation remain unchanged.
- **Acceptance coverage:** exact 5,000,000 UTF-8 byte input accepted; +1 byte rejected with null file/groups; multibyte payload whose code-unit length remains below 5 MB but UTF-8 bytes exceed the cap is rejected before duplicate-key scanning; oversized export returns json: null. Existing legacy round-trip and malformed-provenance tests are retained.
- **Changed files:** domain/production/projectEdgeBandingConsumptionFile.ts, domain/production/projectEdgeBandingConsumptionFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Exact-SHA CI:** [#46955552709](https://github.com/Taylan789/MobilyaCAD/actions/runs/46955552709) SUCCESS — frontend TypeScript/production build and lint; 36 existing warnings, 0 errors.
- **Exact-SHA QA:** [#46955552799](https://github.com/Taylan789/MobilyaCAD/actions/runs/46955552799) SUCCESS — deployment contract 2/2, frontend 719/719, shared-domain 1058/1058; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities. Full install still reports 4 moderate findings; no dependency changes.
- **Exact-SHA Pages:** [#46955552717](https://github.com/Taylan789/MobilyaCAD/actions/runs/46955552717) SUCCESS for implementation de314eed; deploy log confirms pages_build_version=de314eedaf191314b91569959aea28dcc7b16da9.
- **Test-site verification:** documentation closeout [6edba385](https://github.com/Taylan789/MobilyaCAD/commit/6edba385c7ce0bcc3580f2d6d7903717e4da7833) also passed CI [#46956042875](https://github.com/Taylan789/MobilyaCAD/actions/runs/46956042875), QA [#46956042864](https://github.com/Taylan789/MobilyaCAD/actions/runs/46956042864) and Pages [#46956042941](https://github.com/Taylan789/MobilyaCAD/actions/runs/46956042941). Deploy log confirms exact pages_build_version=6edba385c7ce0bcc3580f2d6d7903717e4da7833. Current test site: https://taylan789.github.io/MobilyaCAD/.
- **AI Developer:** #46931257327 failed with OpenRouter free-model daily HTTP 429 (50/50 requests; remaining 0). The rate-limit reset is 3 Dec 2026 03:00 TRT; no rerun before reset, paid fallback, secret or workflow setting change.
- **Parallel ownership:** no open PR references the selected adapter; no agent/integration-performance-* branch was found and the specialist job was skipped. No frontend/**, specialist-owned adapter/benchmark files, workflow, secrets/settings, other agent branch or main changes.
- **Known limits:** this is a domain standalone JSON adapter, not the UI file-picker or CSV integration. It adds no price, waste, roll, CNC, machine-standard or physical-workshop claims. Viewport p95/scene-update/memory remain NOT MEASURED.
- **Next task:** DOM-331 — inspect quote-summary JSON v1 schema/count limits and legacy fixtures before selecting a compatibility-safe UTF-8 ceiling; INT-003 UI-owned, INT-002/PERF-001 specialist-owned, QA-003 read-only.

---
## 2 Aralık 2026 08:41 TRT — DOM-317 VERIFIED AND DEPLOYED

- **Base HEAD:** `c8cbcee31e7f2df279ce3a5d6495d1c6d7093495`. **Final implementation:** [025233f8](https://github.com/Taylan789/MobilyaCAD/commit/025233f8b6f63ca9984d69957bee024d4f36bf53), based on the QA correction to the initial [9c8bdffe](https://github.com/Taylan789/MobilyaCAD/commit/9c8bdffe1c292798ebdd2ced1c67f98931b4930d).
- **Delivery:** Legacy `serializeProjectMaterialYieldFile(summary)` remains JSON v1. New `serializeProjectMaterialYieldFileV2(summary, freshConsumption)` verifies current material identity, normalized label, thickness, Part IDs and net area, then adds the safe aggregate group `totalQuantity` with `pieces` units to the v2 file envelope. The calculated `ProjectMaterialYieldSummary` runtime shape remains unchanged, so quote-revision/project-history snapshot allowlists and existing outer/nested snapshot schema versions are preserved.
- **Compatibility and regression evidence:** JSON v1 serialize/parse/re-serialize passes. JSON v2 round-trip, missing quantity evidence, invalid/fractional/unsafe quantity, wrong unit and stale quantity reconciliation are covered. The first attempt's 10 quote-revision failures were fixed by moving quantity out of the internal summary; existing history tests were retained unchanged.
- **Exact-SHA CI:** [#46818715697](https://github.com/Taylan789/MobilyaCAD/actions/runs/46818715697) SUCCESS — frontend build/lint.
- **Exact-SHA QA:** [#46818715619](https://github.com/Taylan789/MobilyaCAD/actions/runs/46818715619) SUCCESS — 685/685 frontend tests, 1042/1042 shared-domain tests; strict shared-domain TypeScript; lint 36 existing warnings / 0 errors; production build; production-only dependency audit 0 vulnerabilities. Full npm install still reports 4 moderate findings in the full dependency tree; no dependency/lockfile changes were made.
- **Exact-SHA Pages:** [#46818716951](https://github.com/Taylan789/MobilyaCAD/actions/runs/46818716951) SUCCESS. Deployment log confirms `pages_build_version=025233f8b6f63ca9984d69957bee024d4f36bf53` and publishes https://taylan789.github.io/MobilyaCAD/.
- **Changed files across the DOM-317 slice:** `domain/production/projectMaterialYieldFile.ts`, `domain/production/projectMaterialYieldFile.test.mjs`, `domain/production/projectMaterialYield.ts` (runtime output restored to its prior shape), `domain/production/projectMaterialYield.test.mjs` (prior summary expectation restored), `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Parallel ownership:** no frontend/**, adapter/benchmark specialist-owned files, workflows, secrets/settings, other agent branches/PRs or main changes. UI PR [#385](https://github.com/Taylan789/MobilyaCAD/pull/385) remains a separate open frontend-only PR and is not part of this deployment. No integration/performance specialist branch was found; its job was skipped, not run.
- **AI Developer:** [#46798154764](https://github.com/Taylan789/MobilyaCAD/actions/runs/46798154764) failed deterministically with `Unsupported event type: push`; no rerun because the same event cannot resolve it. A separate workflow-trigger fix remains queued; no paid model, secret or workflow setting was changed.
- **Known limits:** `totalQuantity` is the aggregate per material/thickness group, not a per-Part quantity breakdown. UI save/open remains UI-owned INT-003; adapter round-trip and viewport p95/memory remain specialist-owned or NOT MEASURED. CNC standards, supplier yield values and physical workshop acceptance remain human validation.
- **Next domain task:** DOM-318 — preserve the v2 yield quantity provenance through quote-revision history without changing legacy quote snapshot versions. INT-003, INT-002, PERF-001 and QA-003 retain their separate owners.

## 2 Aralık 2026 01:19 TRT — DOM-312 VERIFIED AND DEPLOYED

- **Base HEAD:** `f102caf9e38b319bf2541f99ef5a36187aafb525`. **Implementation commit:** [7cda0a0261dcc670f3c9892af34060b29d11541b](https://github.com/Taylan789/MobilyaCAD/commit/7cda0a0261dcc670f3c9892af34060b29d11541b).
- **Teslimat:** Doğrudan teklif ek maliyet doğrulaması `calculateQuoteAdjustmentCostSummary` özel sınırında toplandı ve mevcut `calculateProjectCostSummary` motorunu kullanmaya devam ediyor. Yalnızca açık `waste/profit` satırları ve zorunlu `sourceReference` kabul edilir.
- **Regresyonlar:** Doğrudan quote API'sinde sparse adjustment array, Proxy ownKeys reflection failure, geçerli satırdan sonra geçersiz kategori, eksik sourceReference ve 10.001 satır sınırı test edildi; her durumda blocked, null costSummary ve boş lineSources beklenir.
- **Değişen dosyalar:** `domain/production/projectQuoteSummary.ts`, `domain/production/projectQuoteSummary.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Exact-SHA CI:** [#46758170779](https://github.com/Taylan789/MobilyaCAD/actions/runs/46758170779) SUCCESS — TypeScript, production build ve lint.
- **Exact-SHA QA:** [#46758170912](https://github.com/Taylan789/MobilyaCAD/actions/runs/46758170912) SUCCESS — 676/676 frontend + 1023/1023 shared-domain test; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build ve production-only audit 0 vulnerabilities.
- **Pages / test site:** [#46758171020](https://github.com/Taylan789/MobilyaCAD/actions/runs/46758171020) SUCCESS; deploy log exact `pages_build_version=7cda0a0261dcc670f3c9892af34060b29d11541b` doğruluyor: https://taylan789.github.io/MobilyaCAD/.
- **AI Developer:** [#46753570748](https://github.com/Taylan789/MobilyaCAD/actions/runs/46753570748) OpenRouter free-model daily HTTP 429 (limit 50, remaining 0); reset 2 Aralık 2026 03:00 TRT. 01:13 TRT itibarıyla reset öncesi olduğundan rerun yapılmadı; ücretli fallback, secret veya workflow ayarı değiştirilmedi.
- **Paralel sahiplik:** Integration/Performance job skipped ve `agent/integration-performance-*` branch bulunmadı; INT-002/PERF-001 specialist-owned kalıyor. UI PR'ları ayrı branch'lerinde; bu teslimat frontend/**, adapter/benchmark dosyaları, workflow, secrets/settings veya main'e dokunmaz.
- **Bilinen sınırlar:** Bu dilim domain/test/doc düzeyindedir; frontend teklif formu entegrasyonu UI sahibindedir. CSV/browser adapter round-trip ve viewport p95/memory NOT MEASURED; CNC/makine ve fiziksel atölye kabulü yapılmadı.
- **Sonraki görev:** DOM-313 — doğrudan teklif malzeme verim/yield input boundary cross-check.

## 2 Aralık 2026 00:48 TRT — DOM-311 VERIFIED AND DEPLOYED

- **Base HEAD:** `9f1318b87df7d9b2514e3139cb090f3e000eac4e`. **Implementation commit:** [2234e0cbce3640d03cab55d22a6c801bd2a4a582](https://github.com/Taylan789/MobilyaCAD/commit/2234e0cbce3640d03cab55d22a6c801bd2a4a582).
- **Teslimat:** Doğrudan tüketim fiyat tablosu, işçilik kullanım satırları ve işçilik/operasyon tarife listeleri ortak descriptor tabanlı dense-list kopyasına alındı. Accessor/getter, sparse/accessor indeks, özel prototype, bilinmeyen alan ve Proxy reflection hataları hesaplama öncesinde reddedilir; bozuk girdiden kısmi parasal toplam çıkmaz. Her liste için 100.000 satır üst sınırı vardır.
- **Değişen dosyalar:** `domain/production/projectPricedConsumption.ts`, `domain/production/projectPricedConsumption.test.mjs`, `domain/production/projectLaborOperationPricing.ts`, `domain/production/projectLaborOperationPricing.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **Exact-SHA CI:** [#46752620233](https://github.com/Taylan789/MobilyaCAD/actions/runs/46752620233) SUCCESS — production TypeScript/build and lint.
- **Exact-SHA QA:** [#46752620157](https://github.com/Taylan789/MobilyaCAD/actions/runs/46752620157) SUCCESS — 676/676 frontend unit + 1022/1022 shared-domain tests; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities.
- **Pages / test site:** [#46752620062](https://github.com/Taylan789/MobilyaCAD/actions/runs/46752620062) SUCCESS; deploy log confirms exact `pages_build_version=2234e0cbce3640d03cab55d22a6c801bd2a4a582` and https://taylan789.github.io/MobilyaCAD/.
- **Bilinen sınırlar:** Bu domain-only dilim frontend görünümünü değiştirmez. CSV/browser adapter round-trip ve viewport p95/scene-update/bellek ölçümleri NOT MEASURED; CNC/makine ve fiziksel atölye kabulü yapılmadı.
- **AI Developer:** [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) OpenRouter free-model günlük kotası 50/50 nedeniyle HTTP 429 ile başarısız. Reset 2 Aralık 2026 03:00 TRT olduğundan bu turda rerun yapılmadı; ücretli fallback, secret veya workflow ayarı değiştirilmedi. Integration/Performance specialist branch bulunmadı ve specialist job skipped; INT-002/PERF-001 specialist-owned, QA-003 adapter kanıtını bekliyor.
- **Sonraki görev:** DOM-312 — doğrudan teklif ek maliyet/quote adjustment girişlerinin ve cost-line doğrulama sınırlarının çapraz denetimi.

## 1 Aralık 2026 17:20 TRT — DOM-304 VERIFIED; INCLUDED IN CURRENT TEST SITE

- **Base HEAD:** `147f51831b5935a77db56c7b55a1b24d3f1c88dc`. **Implementation/test commit:** [a2bf0f17056c070b1fde3ee6631a415c0856d6ff](https://github.com/Taylan789/MobilyaCAD/commit/a2bf0f17056c070b1fde3ee6631a415c0856d6ff).
- **Teslimat:** Yönsel kenar bandı JSON v1 parser sınırında malformed provenance ve all-or-nothing rejection için iki regresyon eklendi. Miktar-mm/m uyuşmazlığı, 0,1 mm hassasiyet, birim, Part satır sayısı, kenar adedi, sırasız/tekrarlı Part ve mobilya kimlikleri, geçersiz yön/katalog kimliği ve kanonik olmayan grup sırası bozuk import olarak reddediliyor; `file` ve `groups` null kalıyor.
- **Değişen dosyalar:** `domain/production/projectEdgeBandingConsumptionFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. Üretim runtime kodu değişmedi; mevcut parser davranışı otomatik güvenceye alındı.
- **Exact-SHA CI:** [#46666801558](https://github.com/Taylan789/MobilyaCAD/actions/runs/46666801558) SUCCESS.
- **Exact-SHA QA:** [#46666801626](https://github.com/Taylan789/MobilyaCAD/actions/runs/46666801626) SUCCESS — 652/652 frontend + 995/995 shared-domain tests; DOM-304 #146–147; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build ve production-only audit (0 vulnerabilities) geçti.
- **Pages / test site:** [#46666801601](https://github.com/Taylan789/MobilyaCAD/actions/runs/46666801601) exact SHA `a2bf0f1...` için build/verify geçti ve deploy adımı `pages_build_version=a2bf0f17056c070b1fde3ee6631a415c0856d6ff` ile success bildirdi; genel run, hemen ardından gelen UI merge deployment'ı nedeniyle cancelled oldu. UI PR [#375](https://github.com/Taylan789/MobilyaCAD/pull/375) yalnızca `frontend/**` dosyalarıyla birleştirildi. Mevcut HEAD `69ce63bd74d701017424824fc947bfaa63cb024e`, DOM-304 commit'inin doğrudan ardılıdır (1 commit ahead / 0 behind); en son Pages [#46667057771](https://github.com/Taylan789/MobilyaCAD/actions/runs/46667057771) SUCCESS ve log `pages_build_version=69ce63bd74d701017424824fc947bfaa63cb024e` olarak doğruluyor. Test sitesi: https://taylan789.github.io/MobilyaCAD/.
- **UI görünür ilerleme:** PR #375 gerçek `configuredCount / expectedDrawerCount` değerlerine bağlı erişilebilir çekmece kapsam çubuğunu ekledi; UI commit'i için CI [#46667058055](https://github.com/Taylan789/MobilyaCAD/actions/runs/46667058055) ve QA [#46667057901](https://github.com/Taylan789/MobilyaCAD/actions/runs/46667057901) SUCCESS. Bu ajan `frontend/**` dosyalarına dokunmadı.
- **AI Developer:** [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) OpenRouter free-model daily limit 50/50 nedeniyle HTTP 429 ile başarısız oldu. Reset 2 Aralık 2026 03:00 TRT olduğundan bu turda rerun yapılmadı; ücretli fallback, secret veya workflow ayarı kullanılmadı/değiştirilmedi.
- **Bilinen sınırlar:** CSV/browser adapter round-trip, viewport p95/scene-update/bellek ölçümleri ve fiziksel CNC/atölye kabulü doğrulanmadı. Integration/Performance job disabled ve specialist branch yok; INT-002/PERF-001 specialist-owned, QA-003 adapter kanıtını bekliyor.
- **Sonraki görev:** DOM-305 — kalan edge-band project-file JSON import yüzeylerinde duplicate-key preflight, strict provenance ve atomic rejection denetimi.

## 1 Aralık 2026 16:42 TRT — DOM-303 VERIFIED AND DEPLOYED

- **Base HEAD:** `deec5e7fe7ace044984cdb29a308c1e4bde4fd55`. **Implementation commit:** [4c92e17781842cd51c143939c0b9d478f580f5c5](https://github.com/Taylan789/MobilyaCAD/commit/4c92e17781842cd51c143939c0b9d478f580f5c5).
- **Delivery:** `parseProjectEdgeBandingConsumptionFile` now runs the shared 64-frame decoded duplicate-key preflight after the existing 5,000,000-character guard and before `JSON.parse`. Duplicate envelope, escaped-equivalent envelope, nested units and group keys return `blocked` with `file: null` and `groups: null`; repeated field names in separate directional group objects remain valid.
- **Regression evidence:** DOM-303 tests #143–145 passed: duplicate keys fail closed without partial groups; sibling-group key reuse remains valid; the 5 MB guard runs before scanning. Existing mm/m arithmetic, 0.1 mm / 4-decimal rounding, directional grouping, canonical order and Part/furniture provenance remain unchanged.
- **Changed files:** `domain/production/projectEdgeBandingConsumptionFile.ts`, `domain/production/projectEdgeBandingConsumptionFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **Exact-SHA CI:** [#46659711641](https://github.com/Taylan789/MobilyaCAD/actions/runs/46659711641) SUCCESS — production TypeScript/build and lint.
- **Exact-SHA QA:** [#46659710887](https://github.com/Taylan789/MobilyaCAD/actions/runs/46659710887) SUCCESS — 652/652 frontend + 993/993 domain tests; DOM-303 #143–145; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46659710865](https://github.com/Taylan789/MobilyaCAD/actions/runs/46659710865) SUCCESS; deployment log confirms `pages_build_version=4c92e17781842cd51c143939c0b9d478f580f5c5` and https://taylan789.github.io/MobilyaCAD/.
- **AI Developer:** [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) failed before product work on OpenRouter free-model daily HTTP 429 (50/50, remaining 0; reset 2 December 2026 03:00 TRT). Logs inspected; no rerun because the reset had not yet occurred; no paid fallback or secret/setting change.
- **Parallel ownership:** no `agent/integration-performance-*` branch found and specialist workflow job remains disabled/skipped; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence. UI-owned INT-003 PR #206 remains separate. No `frontend/**`, adapter/benchmark-owned, workflow, secret/setting or `main` changes.
- **Known limits:** CSV/browser adapter round-trip and viewport p95/memory remain NOT MEASURED; CNC/machine and physical workshop acceptance require manufacturer/operator validation. Existing 36 lint warnings and >500 KB bundle warning remain.
- **Next:** DOM-304 — audit standalone edge-band JSON v1 import round-trip and malformed provenance boundaries after duplicate-key protection; keep INT-002/PERF-001, QA-003 and UI-owned DOM-296 isolated.

## 29 Kasım 2026 09:42 TRT — DOM-247 VERIFIED

- **Base HEAD:** `51afea8c448395b0babd4736008c0fdf744c3de0`. **Implementation/test commit:** [9e8770391c73ec204eb17efd7bf0b3332d245dd3](https://github.com/Taylan789/MobilyaCAD/commit/9e8770391c73ec204eb17efd7bf0b3332d245dd3).
- **Delivery:** Added a JSON v2/v3 freshness/export regression matrix for directional `edgeBandingByEdge` catalog identity and explicit `mm` / `m` unit changes. The unchanged plan remains fresh; either edit makes the complete Part snapshot stale and the export gate returns blocked with null result/JSON. v3 stock-sheet source/revision metadata remains unchanged.
- **Changed files:** `domain/production/projectSheetCutPlanExport.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Exact-SHA CI:** [#46234433618](https://github.com/Taylan789/MobilyaCAD/actions/runs/46234433618) SUCCESS.
- **Exact-SHA QA:** [#46234433615](https://github.com/Taylan789/MobilyaCAD/actions/runs/46234433615) SUCCESS — 525/525 frontend + 916/916 domain tests; DOM-247 regression #736 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit found 0 vulnerabilities.
- **Exact-SHA Pages:** [#46234433707](https://github.com/Taylan789/MobilyaCAD/actions/runs/46234433707) SUCCESS; deployment log confirms `pages_build_version=9e8770391c73ec204eb17efd7bf0b3332d245dd3` and https://taylan789.github.io/MobilyaCAD/.
- **Ownership:** Domain regression/documentation only; no `frontend/**`, adapter/benchmark-owned files, workflows, secrets/settings, helper-agent branches or `main` changes. INT-002/PERF-001 remain specialist-owned; no integration/performance branch or PR was found. UI-owned INT-003 PR #206 remains separate.
- **Known limits:** Legacy JSON v1/CSV unsupported geometry/per-edge fields remain fail-closed; no CNC/machine or physical workshop validation is claimed; viewport p95/memory remain NOT MEASURED. Existing lint warnings and bundle-size advisory remain.
- **AI Developer:** run [#46228346765](https://github.com/Taylan789/MobilyaCAD/actions/runs/46228346765) failed before product work on OpenRouter free daily HTTP 429 (50/50, remaining 0; reset 30 November 2026 03:00 TRT). It was not rerun and no paid fallback or credential/settings change was made.
- **Next:** DOM-248 — audit quote-revision snapshots and priced edge-band lines for directional catalog identity/unit provenance while keeping price/currency inputs explicit.

## 29 Kasım 2026 08:39 TRT — DOM-246 VERIFIED

- **Base HEAD:** ff2d18afcf0af9db19d1ff759c670e193766af07. **Implementation/test commit:** [1cf2607b272387d1addf70391d4a3633582cb12d](https://github.com/Taylan789/MobilyaCAD/commit/1cf2607b272387d1addf70391d4a3633582cb12d).
- **Delivery:** Added a domain regression that creates the canonical snapshot from the complete Part list, JSON-restores it, and compares material-consumption and per-edge banding summaries from the restored Parts. Physical mm totals and edge counts reconcile; explicit mm/m quantities remain distinct. Changing only a directional assignment unit marks the snapshot changed and changes only the declared quantity unit, not physical length or material geometry totals.
- **Changed files:** domain/production/projectEdgeBandingConsumption.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Exact-SHA CI:** [#46229984915](https://github.com/Taylan789/MobilyaCAD/actions/runs/46229984915) SUCCESS.
- **Exact-SHA QA:** [#46229984938](https://github.com/Taylan789/MobilyaCAD/actions/runs/46229984938) SUCCESS — 525/525 frontend + 915/915 domain tests; DOM-246 regression #126 passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46229984943](https://github.com/Taylan789/MobilyaCAD/actions/runs/46229984943) SUCCESS; deployment log confirms pages_build_version=1cf2607b272387d1addf70391d4a3633582cb12d and https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** Runtime production calculations and public APIs are unchanged. No frontend, adapter, benchmark, workflow, secret/setting or main files changed. JSON v1/CSV unsupported geometry/per-edge fields remain fail-closed; CNC/machine and physical workshop validation remain human-only; viewport p95/memory remain NOT MEASURED.
- **Parallel ownership:** UI-owned INT-003 PR #206 remains draft and separate. No integration/performance specialist branch was found; the specialist workflow job remains disabled, so INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked.
- **AI Developer:** run [#46228346765](https://github.com/Taylan789/MobilyaCAD/actions/runs/46228346765) failed on OpenRouter free daily HTTP 429 (50/50, remaining 0; reset 30 November 2026 03:00 TRT). It was not rerun and no paid fallback or credential/settings change was made.
- **Next:** DOM-247 — restored JSON v2/v3 cut-plan freshness and atomic export regression for directional edge-band catalog identity/unit changes.

## 29 Kasım 2026 05:53 TRT — DOM-243 VERIFIED

- **Base HEAD:** `cdda06663923d31c97d342931bec6a7a7630c308`; implementation/test commit: [39097668d0f2c40c4f00a5f0343aaa71c08c426d](https://github.com/Taylan789/MobilyaCAD/commit/39097668d0f2c40c4f00a5f0343aaa71c08c426d).
- **Delivery:** `calculateCabinetProjectProductionWithDiagnostics` now wraps the complete project validation, construction, reconciliation and report-assembly pipeline. Unexpected root-envelope, collection-iteration or late-stage failures return a stable opaque-safe `blocked` report; partial supported/blocked/unsupported rows and Part results are discarded. Registered internal validation messages remain specific through the shared WeakMap registry.
- **Regressions:** DOM-243 test #357 covers a hostile root request getter; test #358 forces `drawerBoxes.entries` to throw after a valid furniture calculation and proves no accumulated rows/Parts escape. The same test preserves a registered validation diagnostic. The thrown Proxy's reflection traps remain at zero.
- **Changed files:** `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`.
- **Exact-SHA CI:** [#46218016307](https://github.com/Taylan789/MobilyaCAD/actions/runs/46218016307) SUCCESS.
- **Exact-SHA QA:** [#46218016234](https://github.com/Taylan789/MobilyaCAD/actions/runs/46218016234) SUCCESS — 521/521 frontend unit tests + 910/910 domain tests; both DOM-243 regressions passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit found 0 vulnerabilities.
- **Exact-SHA Pages:** [#46218016288](https://github.com/Taylan789/MobilyaCAD/actions/runs/46218016288) SUCCESS; deployment log confirms `pages_build_version=39097668d0f2c40c4f00a5f0343aaa71c08c426d` at https://taylan789.github.io/MobilyaCAD/.
- **Invariants:** geometry, 0.1 mm normalization, quantity, Part IDs, material/edge-banding provenance, JSON v1/v2 and CSV contracts are unchanged. No `frontend/**`, adapter/benchmark-owned files, workflow, secrets/settings, CNC/postprocessor or `main` files changed.
- **Known limits:** 36 existing lint warnings and the bundle-size advisory remain; viewport p95/memory are NOT MEASURED. JSON v1/CSV adapter blockers for `panelGeometry`, `edgeBandingByEdge` and explicit hardware remain; CNC/machine and physical workshop validation require manufacturer/operator evidence.
- **Parallel ownership:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft/unmerged. No `agent/integration-performance-*` branch was found; the specialist job was skipped, so INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked.
- **AI Developer:** run [#46204057797](https://github.com/Taylan789/MobilyaCAD/actions/runs/46204057797) failed on OpenRouter free-tier HTTP 429 (50/50, remaining 0); the exact reset is 30 November 2026 03:00 TRT. It was not rerun before reset; no paid fallback or secret/settings change.
- **Next:** DOM-244 — connect project-production diagnostic/provenance state to the existing JSON v2/v3 cut-plan freshness/export boundary; blocked reports must remain blocked/null and ready snapshots must retain complete Part provenance without touching frontend adapters.

## 28 Kasım 2026 14:10 TRT — DOM-235 VERIFIED

- Base HEAD: `84ae36953a0c40def173f5a62733b3c78f3afa80`; implementation/test commit: [df40ebecd8183254d1ba8adbf60d8023e5b8630e](https://github.com/Taylan789/MobilyaCAD/commit/df40ebecd8183254d1ba8adbf60d8023e5b8630e).
- Delivery: `projectSheetCutPlanFile.ts` now creates all its own validation failures through the shared WeakMap-backed `createSafeValidationError` factory. Parser/validator/serializer catch boundaries use `safeThrownMessage`; native JSON syntax failures get a stable fallback, while registered internal validation diagnostics remain intact. Opaque thrown Proxy values are never reflected, read, or coerced.
- Regression coverage: DOM-235 verifies deterministic malformed-JSON fallback, preservation of a registered format diagnostic, and serializer fail-closed `blocked/null` behavior with zero calls to the thrown Proxy's `getPrototypeOf`, `get`, `ownKeys`, and descriptor traps.
- Changed files in implementation commit: `domain/production/projectSheetCutPlanFile.ts`, `domain/production/projectSheetCutPlanFile.test.mjs`, `AI_COORDINATION.md`.
- Exact-SHA CI [#46138780964](https://github.com/Taylan789/MobilyaCAD/actions/runs/46138780964) SUCCESS. Exact-SHA QA [#46138780977](https://github.com/Taylan789/MobilyaCAD/actions/runs/46138780977) SUCCESS: 473/473 unit + 887/887 domain tests; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit found 0 vulnerabilities.
- Exact-SHA Pages [#46138780993](https://github.com/Taylan789/MobilyaCAD/actions/runs/46138780993) SUCCESS. Deployment log confirms `pages_build_version=df40ebecd8183254d1ba8adbf60d8023e5b8630e`; test site: https://taylan789.github.io/MobilyaCAD/.
- Known limits: nested single-plan parser/serializer and area-summary catch boundaries in `sheetCutPlan.ts` still contain older error-message extraction and are the next bounded task. Existing lint warnings, chunk-size advisory and Node.js 20 action deprecation warnings remain; viewport p95/memory NOT MEASURED. CNC/postprocessor and physical workshop validation are not claimed.
- Parallel ownership: no `frontend/**`, adapter/benchmark-owned, workflow, secrets/settings or `main` files changed. UI PR #297 remains unmerged; its exact-head QA [#46132213163](https://github.com/Taylan789/MobilyaCAD/actions/runs/46132213163) failed six domain freshness/export tests on stale base SHA `60e2920a` (DOM-210/212/213/225/230/231), so it must not merge until rebased/updated and all required checks pass. UI-owned INT-003 PR #206 remains draft with App wiring deferred. No `agent/integration-performance-*` branch was found; the specialist job was skipped.
- AI Developer run [#46137450855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46137450855) failed on OpenRouter free daily HTTP 429 (remaining 0; reset 29 Nov 2026 00:00 UTC / 03:00 TRT). It was not rerun before reset; no paid fallback or secrets/settings change.
- Next: DOM-236 — normalize safe thrown-value handling in nested single-plan JSON parser/serializer and area-summary boundaries without changing JSON v1/v2/v3 compatibility, geometry, mm, quantity or blocked/null contracts.

## 28 Kasım 2026 07:47 TRT — DOM-230 VERIFIED

- Base `dev/github-work` HEAD: `7e4b2df1b83f9558e6b85ef58874d8ab4e7eff11`; target file blob SHAs and branch HEAD were re-read immediately before the implementation write.
- Implementation/test commit: [17b024e93c33725f3b2d3fb7018b27aad57c1742](https://github.com/Taylan789/MobilyaCAD/commit/17b024e93c33725f3b2d3fb7018b27aad57c1742).
- Delivery: direct Part snapshot creation rejects Proxy `ownKeys`, `getOwnPropertyDescriptor` and `getPrototypeOf` trap failures. Real restored JSON v2/v3 plans are covered through public freshness and freshness-gated export for all three traps.
- Acceptance evidence: direct snapshot API throws without a partial snapshot; freshness/export return blocked with null result/JSON, preserve saved sourcePartIds, and never execute the unrelated getter. DOM-230 regression subtests #274 and #729 both passed.
- Changed files: `domain/production/projectPartSnapshot.test.mjs`, `domain/production/projectSheetCutPlanFreshness.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Exact-SHA CI [#46109449237](https://github.com/Taylan789/MobilyaCAD/actions/runs/46109449237) SUCCESS. Exact-SHA QA [#46109449259](https://github.com/Taylan789/MobilyaCAD/actions/runs/46109449259) SUCCESS: 458/458 frontend + 877/877 domain tests; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) passed.
- Exact-SHA Pages [#46109449267](https://github.com/Taylan789/MobilyaCAD/actions/runs/46109449267) SUCCESS; deploy log confirms `pages_build_version=17b024e93c33725f3b2d3fb7018b27aad57c1742` and https://taylan789.github.io/MobilyaCAD/.
- Known limits: no production runtime algorithm or frontend/adapter changed; JSON v1/CSV adapter gaps remain; viewport p95/memory NOT MEASURED; CNC/postprocessor and physical workshop validation remain human-only.
- Parallel ownership: UI PRs #206, #289 and #292 remain separate and untouched. No `agent/integration-performance-*` branch exists; the specialist workflow job is disabled, so INT-002/PERF-001 remain specialist-owned.
- Next: DOM-231 — verify Proxy/accessor reflection failures at the outer freshness request and production-report envelope boundary.

## 28 Kasım 2026 06:31 TRT — DOM-229 VERIFIED

- Base `dev/github-work` HEAD: `e0fbf8234c78ac83043966b921abf0927dc21a14`; target file blobs and branch HEAD were re-read immediately before the implementation commit.
- Delivery: `projectPartSnapshot.ts` now reads Part-list indexes, Part IDs and nested enumerable values through own data descriptors. Accessor-backed fields/indexes, inherited IDs and sparse arrays fail closed without executing getters. Canonical JSON ordering, schema and existing 8 MiB / 64-level limits are unchanged.
- Changed files in the implementation/test commit: `domain/production/projectPartSnapshot.ts`, `domain/production/projectPartSnapshot.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- Implementation/test commit: [e0fbf8234c78ac83043966b921abf0927dc21a14](https://github.com/Taylan789/MobilyaCAD/commit/e0fbf8234c78ac83043966b921abf0927dc21a14).
- Exact-SHA CI [#46103144562](https://github.com/Taylan789/MobilyaCAD/actions/runs/46103144562) SUCCESS. Exact-SHA QA [#46103144543](https://github.com/Taylan789/MobilyaCAD/actions/runs/46103144543) SUCCESS: 454/454 frontend + 875/875 domain tests; DOM-229 regression #273 passed; strict domain TypeScript, lint, production build and production-only audit (0 vulnerabilities) passed.
- Exact-SHA Pages [#46103144540](https://github.com/Taylan789/MobilyaCAD/actions/runs/46103144540) SUCCESS; deployment log confirms `pages_build_version=e0fbf8234c78ac83043966b921abf0927dc21a14` at https://taylan789.github.io/MobilyaCAD/.
- Known limits: no production geometry algorithm, frontend or adapter changed; JSON v1/CSV `panelGeometry` / `edgeBandingByEdge` adapter blockers remain; viewport p95/memory NOT MEASURED; CNC/postprocessor and physical workshop validation remain human-only.
- Parallel ownership: UI-owned PRs #206, #289 and #290 were not modified or merged. No `agent/integration-performance-*` branch exists and the specialist workflow job remains disabled; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- AI Developer run [#46099799704](https://github.com/Taylan789/MobilyaCAD/actions/runs/46099799704) failed with OpenRouter free-model HTTP 429 (daily remaining 0; reset 29 November 2026 00:00 UTC / 03:00 TRT). No rerun before reset, paid fallback, secret or quota change.
- Next: DOM-230 — verify Proxy reflection traps fail closed through snapshot creation and restored freshness/export without getter invocation or partial output.

## 27 Kasım 2026 18:55 TRT — DOM-217 VERIFIED

- Base `dev/github-work` HEAD: `dfd52d00af4b4c39ed74131aea1fc05ea52ff61a`; target blob SHAs were re-read immediately before the write.
- Delivery: add a domain regression proving that changing only the quantity of an excluded Part from 2 to 3 makes a restored JSON v2/v3 cut plan stale. The selected Part and selected IDs remain unchanged; the freshness-gated export blocks with no partial result/JSON.
- Changed files: `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Implementation/test commit: [2cf8a922cf5498eb990b640a9c33aca8aa74fdc8](https://github.com/Taylan789/MobilyaCAD/commit/2cf8a922cf5498eb990b640a9c33aca8aa74fdc8).
- Automated checks: CI [#46028894378](https://github.com/Taylan789/MobilyaCAD/actions/runs/46028894378) SUCCESS; QA [#46028894306](https://github.com/Taylan789/MobilyaCAD/actions/runs/46028894306) SUCCESS — 425/425 frontend + 861/861 domain tests, DOM-217 subtest #676 passed; strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint 36 warnings / 0 errors. Pages [#46028894369](https://github.com/Taylan789/MobilyaCAD/actions/runs/46028894369) SUCCESS; deployment log confirms pages_build_version=2cf8a922cf5498eb990b640a9c33aca8aa74fdc8 and https://taylan789.github.io/MobilyaCAD/.
- Known limits: no production runtime change; `panelGeometry` / `edgeBandingByEdge` JSON v1/CSV adapter blockers remain; CNC/postprocessor, machine coordinates, physical workshop validation and viewport p95/memory are not covered.
- Parallel ownership: no `frontend/**`, adapter/benchmark-owned, secrets/settings or `main` changes. UI-owned PR #271 and INT-003 PR #206 remain untouched. No specialist branch was found; INT-002/PERF-001 remain specialist-owned.
- AI Developer run [#45993066297](https://github.com/Taylan789/MobilyaCAD/actions/runs/45993066297) failed because OpenRouter free-model daily quota was exhausted (HTTP 429, remaining 0; reset 28 Nov 2026 03:00 TRT). Logs were inspected; rerun is deferred until after reset, with no paid fallback or credential change.
- Next: DOM-218 — test excluded Part dimension/material/thickness/grain metadata mutations against restored v2/v3 freshness and fail-closed export.

## 27 Kasım 2026 17:45 TRT — DOM-216 VERIFIED

- Base `dev/github-work` HEAD: `e1949b057a44596716e061593782f1a3c8085901`. Branch HEAD and target blob SHAs were re-read immediately before the write; no active CI/QA/AI Developer/Pages run was found.
- Delivery: added a regression to `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs` for restored JSON v2/v3 plans. Added excluded Part, removed excluded Part and renamed selected Part stable ID all produce stale full-project freshness; export is blocked, selected IDs remain available, and partial result/JSON stay null.
- Changed files: `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Implementation/test commit: [daca116dc295ee843f9d9c452bd20a1d95d2db21](https://github.com/Taylan789/MobilyaCAD/commit/daca116dc295ee843f9d9c452bd20a1d95d2db21).
- Exact-SHA CI [#46018555573](https://github.com/Taylan789/MobilyaCAD/actions/runs/46018555573) SUCCESS; QA [#46018555482](https://github.com/Taylan789/MobilyaCAD/actions/runs/46018555482) SUCCESS — 424 frontend + 860 domain tests, 0 failures; DOM-216 subtest #675 passed; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities passed.
- Exact-SHA Pages [#46018555718](https://github.com/Taylan789/MobilyaCAD/actions/runs/46018555718) SUCCESS; deployment log confirms pages_build_version=daca116dc295ee843f9d9c452bd20a1d95d2db21 and https://taylan789.github.io/MobilyaCAD/.
- Known limits: no runtime calculation change; JSON v1/CSV adapter support for `panelGeometry` and `edgeBandingByEdge` remains blocked; no CNC/postprocessor or physical workshop validation; viewport p95/memory NOT MEASURED.
- Parallel ownership: UI-owned PR #271 remains frontend-only and unmerged; UI-owned INT-003 PR #206 remains separate. No integration/performance specialist branch was found; specialist job skipped, INT-002/PERF-001 remain specialist-owned.
- AI Developer run [#45993066297](https://github.com/Taylan789/MobilyaCAD/actions/runs/45993066297) was inspected: OpenRouter free-model daily limit returned HTTP 429 (50/50; reset 28 Nov 2026 03:00 TRT). No rerun before reset, paid fallback, secret or quota change.
- Next: DOM-217 — excluded Part quantity changes must invalidate restored v2/v3 freshness and block export.

## 27 Kasım 2026 06:17 TRT — DOM-205 VERIFIED

- Base dev/github-work HEAD: 171b11a01c1f58670b31f294927f9c53a4951621.
- Implementation/test/docs commit: [bff283f6f3d8d5a11ea64f4ef238819b8b29f4bd](https://github.com/Taylan789/MobilyaCAD/commit/bff283f6f3d8d5a11ea64f4ef238819b8b29f4bd).
- Delivery: added a cross-consumer regression to the real excluded-cutout project fixture. JSON v2/v3 unchanged plans pass the freshness/export gate; changing the excluded Part's inner-edge catalog ID, explicit mm/m unit or cutout edge flag returns blocked/stale with result=null and json=null. The test also proves the real production report remains blocked by panelGeometry and edgeBandingByEdge adapter blockers.
- Changed files: domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md. No runtime domain API, frontend/**, adapter/benchmark-owned, CNC/postprocessor, workflow, secret/setting or main change.
- Exact-SHA CI [#45933127495](https://github.com/Taylan789/MobilyaCAD/actions/runs/45933127495) SUCCESS. Exact-SHA QA [#45933127510](https://github.com/Taylan789/MobilyaCAD/actions/runs/45933127510) SUCCESS: 404/404 frontend + 847/847 domain tests, 0 failures; DOM-205 subtest #664 passed; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) passed.
- Exact-SHA Pages [#45933127485](https://github.com/Taylan789/MobilyaCAD/actions/runs/45933127485) SUCCESS. Deployment log confirms pages_build_version=bff283f6f3d8d5a11ea64f4ef238819b8b29f4bd and environment URL https://taylan789.github.io/MobilyaCAD/.
- Known limits: JSON v1/CSV adapters still cannot preserve panelGeometry and edgeBandingByEdge, so the real export blockers remain. No CNC/postprocessor or physical workshop validation; machine/fitment safety remains human responsibility. Viewport p95/memory baseline remains NOT MEASURED.
- Parallel lanes: UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and untouched. Integration/Performance workflow job is disabled (if: false); no specialist branch/PR was found, so INT-002/PERF-001 remain specialist-owned and QA-003 remains gated on adapter evidence.
- Latest AI Developer run [#45931417737](https://github.com/Taylan789/MobilyaCAD/actions/runs/45931417737) failed on OpenRouter free-models-per-day HTTP 429; reset is 28 November 2026 00:00 UTC / 03:00 TRT. No rerun before reset, paid fallback, credential or settings change.
- Next: DOM-206 — prove that cutout x/y/width/length edits on an excluded custom panel invalidate saved JSON v2/v3 cut-plan freshness and keep downstream export null; continue UI-owned INT-003 and specialist-owned INT-002/PERF-001 boundaries.

## 27 Kasım 2026 05:26 TRT — DOM-204 VERIFIED

- Base dev/github-work HEAD: 031df3415768ffb6fce332c9164ad6864e3713b9. This base already included UI PR #262 and had successful CI #45924916792, QA #45924916795 and Pages #45924916931; the Pages log confirmed exact-SHA deployment.
- Implementation/test/documentation commit: 81696ac96e91d2f0e35b9f72d5a3a8b430d64132.
- Delivery: a real two-panel production project selects only a rectangular panel for nesting while the cutout custom panel remains excluded but included in the complete project Part snapshot. Unchanged JSON v2/v3 plans remain fresh; changing the excluded panel's inner-edge catalog ID, explicit unit or cutout edge-band flag marks the saved plan stale and returns result=null/json=null.
- Regression: new domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs; both DOM-204 subtests passed as shared-domain tests #662 and #663. Existing panelGeometry and edgeBandingByEdge export blockers remain; no cutout nesting or adapter support is implied.
- Files in the implementation commit: domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs, docs/production-domain-contract.md, PRODUCT_ROADMAP.md, AI_COORDINATION.md. No frontend/**, adapter/benchmark-owned files, CNC/postprocessor, secrets/settings or main changes.
- Exact-SHA CI #45928886533 SUCCESS. QA #45928886601 SUCCESS: 401/401 frontend + 846/846 domain tests, 0 failures; strict shared-domain type-check passed; lint 36 warnings / 0 errors; TypeScript + production build passed; production-only dependency audit found 0 vulnerabilities.
- Exact-SHA Pages #45928886574 SUCCESS. Deployment log confirms pages_build_version=81696ac96e91d2f0e35b9f72d5a3a8b430d64132 and environment URL https://taylan789.github.io/MobilyaCAD/.
- Latest AI Developer run #45920651690 failed with OpenRouter free-models-per-day HTTP 429 (limit 50, remaining 0; reset 28 November 2026 00:00 UTC / 03:00 TRT); its integration/performance job was skipped. Rerun was not safe before reset. No paid fallback, secret, quota or workflow setting changed. No specialist branch was found; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked.
- UI-owned INT-003 PR #206 remains draft/unmerged; editor startup/new/save/open integration is not claimed. Physical CNC/machine/workshop validation remains human responsibility.
- Next: DOM-205 — verify a cutout edge-band edit cannot leave downstream saved cut-plan consumers exportable/fresh; keep frontend and adapter ownership separate.

## 26 Kasım 2026 05:35 TRT — DOM-179 VERIFIED

- **Base / implementation:** `dev/github-work` base HEAD `1faaaae212f2d3afe7afa07c29ab10b6c547b870`; code/test + contract/coordination/roadmap commit [`d6a654c76cb1315c9857e09c36b665067f9fa948`](https://github.com/Taylan789/MobilyaCAD/commit/d6a654c76cb1315c9857e09c36b665067f9fa948).
- **Delivery:** standalone quote history is imported into an empty JSON v2 envelope, restored through JSON stringify/parse, appended immutably with revision 2, re-read and exported again. Unknown top-level/nested metadata and own `__proto__` JSON data properties survive; prototypes remain ordinary; target/restored inputs remain unchanged; revision sequence and previous link reconcile.
- **Changed files in implementation commit:** `domain/production/projectQuoteRevisionProjectFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. No production source/API, `frontend/**`, adapter/benchmark-owned files, CNC/machine, secrets/settings or `main` changed.
- **Exact-SHA automation:** CI [#45742984051](https://github.com/Taylan789/MobilyaCAD/actions/runs/45742984051) succeeded; QA [#45742983965](https://github.com/Taylan789/MobilyaCAD/actions/runs/45742983965) succeeded with 337/337 frontend + 799/799 domain tests; DOM-179 regression test #514 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit found 0 vulnerabilities.
- **Test-site deployment:** Pages [#45742983909](https://github.com/Taylan789/MobilyaCAD/actions/runs/45742983909) succeeded. Deployment log confirms `pages_build_version` exactly equals `d6a654c76cb1315c9857e09c36b665067f9fa948`; test site deployed at https://taylan789.github.io/MobilyaCAD/.
- **Measured limits:** Vite JS 1,699.10 kB (475.21 kB gzip), CSS 463.83 kB (77.95 kB gzip); the >500 kB chunk warning remains. Viewport p95/memory are NOT MEASURED; overall 10/10 gate remains unchecked. Physical CNC/machine/workshop validation remains human validation.
- **Parallel roles:** UI-owned INT-001 project CSV identity/parser round-trip is partial verified on [commit 1faaaae](https://github.com/Taylan789/MobilyaCAD/commit/1faaaae212f2d3afe7afa07c29ab10b6c547b870); unsupported cutout geometry, catalog edge-band assignments and CNC operations fail closed. UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft/unmergeable and untouched. Integration/Performance job was skipped and no specialist branch was found; INT-002/PERF-001 remain specialist-owned, QA-003 remains blocked on INT-002 evidence.
- **AI Developer:** run [#45732081049](https://github.com/Taylan789/MobilyaCAD/actions/runs/45732081049) failed with OpenRouter free daily quota HTTP 429 (limit 50, remaining 0; reset 27 November 2026 03:00 TRT). No rerun before reset, paid fallback, secret or quota change.
- **Next:** DOM-180 — verify inclusive 64-level / 16 MiB JSON v2 envelope resource boundaries; preserve atomic blocking at boundary +1 and all existing restore/append behavior.

## 26 Kasım 2026 01:35 TRT — DOM-176 VERIFIED

- Base `dev/github-work` HEAD: `4afe0d37ae2f816837d3d2e0c37504ef0eed26c1`. Initial test commit [`988638a`](https://github.com/Taylan789/MobilyaCAD/commit/988638a6472a4d5dd6711a2de85d1b04e33b762b) passed CI but exact-SHA QA found one fixture projection mismatch: legacy `sourceIntegrityVersion` is intentionally absent (`undefined`), not `null`. No domain implementation failure was observed and the failed SHA was not deployed. Corrected test commit: [`4f628835`](https://github.com/Taylan789/MobilyaCAD/commit/4f6288356e361d98197202fc9683bb9bf6ad7973).
- Added DOM-176 regression in `domain/production/projectQuoteRevision.test.mjs`: serialize/parse a five-revision mixed material-basis history (v2 manifest, legacy v1, v2, v1, v2), append a strict v2 revision and a strict no-basis revision after parse, serialize/parse again, and prove the history remains byte-stable on re-export. The test also verifies legacy marker absence, new marker presence, sequence/previous links, immutable inputs, duplicate-ID fail-closed behavior, exact source-map/source-integrity audit equality and five non-adjacent pair comparisons across group/full/source-map APIs.
- Reconciled totals: 6 stock-sheet purchase revisions, 4 manifest-v2, 2 legacy, 8 manifest Part references / 5 unique manifest Part IDs, and 10 total stock-sheet Part references / 7 unique Part IDs; strict/legacy source integrity 2 + 5. Manifest availability remains explicit for legacy/no-basis comparisons; no Part delta is fabricated.
- Changed in implementation commits: `domain/production/projectQuoteRevision.test.mjs`, `AI_COORDINATION.md`. Documentation follow-up: `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`. No production calculation source changed because existing serializer/parser/append/audit/comparison APIs satisfied the contract.
- Exact-SHA CI [#45715035645](https://github.com/Taylan789/MobilyaCAD/actions/runs/45715035645), QA [#45715035664](https://github.com/Taylan789/MobilyaCAD/actions/runs/45715035664), and Pages [#45715035731](https://github.com/Taylan789/MobilyaCAD/actions/runs/45715035731) all succeeded for `4f6288356e361d98197202fc9683bb9bf6ad7973`. QA: 323/323 frontend + 794/794 shared-domain tests; DOM-176 test #435 passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- Pages deploy log confirms `pages_build_version` exactly equals `4f6288356e361d98197202fc9683bb9bf6ad7973`; test site deployed at https://taylan789.github.io/MobilyaCAD/.
- Known limits: Vite JS bundle 1,698.57 kB (475.10 kB gzip), CSS 452.87 kB (76.20 kB gzip), and the >500 kB chunk warning remain. Full-install audit's previous baseline had 4 moderate findings; this run only executed the production-only audit (0 vulnerabilities). Viewport p95/memory remain NOT MEASURED. No physical CNC/machine/workshop validation or UI editor startup/new/save/open integration is claimed.
- AI Developer run [#45690500003](https://github.com/Taylan789/MobilyaCAD/actions/runs/45690500003) was inspected and failed on OpenRouter free daily quota HTTP 429 (limit 50, remaining 0; reset 26 Nov 2026 03:00 TRT). At this run it was still before reset, so no rerun or paid fallback was attempted. Integration/Performance job remains disabled (`if: false`) and branch search found no specialist branch. UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and unmerged.
- `frontend/**`, adapter/benchmark ownership, secrets/settings, and `main` were not changed.
- Next: DOM-177 — import the same mixed standalone history into an empty project-v2 envelope, JSON stringify/parse/restore, append and re-export, then reconcile exact audits and pairwise comparison coverage. Keep editor wiring with UI-owned INT-003; DOM-153 follows only after that integration. PERF-001/INT-002 remain specialist-owned.

## 26 Kasım 2026 00:56 TRT — DOM-175 VERIFIED

- Base `dev/github-work` HEAD: `dc173adfbd467f093f783777e23310496e2daf8e`. Test + contract/roadmap/coordination implementation commit: [`132e20a6`](https://github.com/Taylan789/MobilyaCAD/commit/132e20a6dec1f2fa1322cb5b2acad5fc01bec900).
- Domain behavior: a five-revision mixed history (manifest v2, legacy v1, v2, v1, v2) receives an immutable manifest-v2 append and a second immutable no-basis append. The test verifies derived sequence/previous links, strict source-integrity markers on appended revisions, frozen outputs, and that the original history and first append remain unchanged.
- Reconciled totals after both appends: 6 stock-sheet purchase revisions, 4 manifest-v2 revisions, 2 legacy revisions, 8 manifest Part references / 5 unique manifest Part IDs, and 10 total stock-sheet Part references / 7 unique Part IDs. Strict/legacy audit: 2 strict + 5 legacy revisions. Five selected pairwise comparisons agree across group, full quote and source-map APIs; legacy/no-basis coverage never invents Part deltas. Duplicate revisionId append is blocked with `history: null` and no mutation.
- Changed files: `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. No production calculation source changed because the existing append API satisfied the new regression contract; this slice adds proof rather than changing pricing behavior.
- Exact-SHA CI [#45708700332](https://github.com/Taylan789/MobilyaCAD/actions/runs/45708700332), QA [#45708700517](https://github.com/Taylan789/MobilyaCAD/actions/runs/45708700517), and Pages [#45708700298](https://github.com/Taylan789/MobilyaCAD/actions/runs/45708700298) all succeeded for `132e20a6dec1f2fa1322cb5b2acad5fc01bec900`. QA: 323/323 frontend + 793/793 shared-domain tests; DOM-175 test #434 passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- Pages deploy log confirms `pages_build_version` equals the exact implementation SHA and deployment succeeded at https://taylan789.github.io/MobilyaCAD/.
- Known limits: Vite JS bundle 1,698.57 kB (475.10 kB gzip) and CSS 452.87 kB (76.20 kB gzip); the 500 kB chunk warning remains. Full-install audit retains 4 moderate findings from the prior baseline; production-only audit is clean. Viewport p95/memory remain NOT MEASURED. No physical CNC/machine/workshop validation, UI editor save/open integration, or JSON/CSV adapter integration is claimed.
- AI Developer run [#45690500003](https://github.com/Taylan789/MobilyaCAD/actions/runs/45690500003) failed on OpenRouter free daily quota (HTTP 429, remaining 0; reset 26 Nov 2026 03:00 TRT). It was not rerun before reset. Integration/Performance specialist job remains disabled (`if: false`); no specialist branch found. UI-owned INT-003 PR #206 remains draft and isolated.
- `frontend/**`, adapter/benchmark ownership, secrets/settings, and `main` were not changed.
- Next: DOM-176 — round-trip the mixed revision history through the standalone quote-revision JSON file serializer/parser, then append and reconcile audit/comparison results; keep editor-level JSON v2 wiring with UI owner INT-003.

## 25 Kasım 2026 14:07 TRT — DOM-165 VERIFIED

- Base `dev/github-work` HEAD: `9940200117b4f7011ccb1567be266b4353d74c82`. İlk implementation commit: [`e77957c`](https://github.com/Taylan789/MobilyaCAD/commit/e77957c2d5472a539f2f2a64c37be56d3744d1f2); strict TypeScript QA `TS18046` ile ham `rollSpecs.length` okumasını yakaladı. Bu SHA test sitesine dağıtılmadı. Düzeltilmiş code/test commit: [`ffab4aa`](https://github.com/Taylan789/MobilyaCAD/commit/ffab4aa29051182a825c1ba77428a911a48fad55).
- Domain behavior: ortak `copyDenseDataRecordList` helper'ı rulo ölçü ve rulo fiyat listelerini en fazla 1.000 satırlık standart yoğun diziler ve plain/null-prototype satırlar olarak descriptor üzerinden kopyalar. Accessor/inherited/custom prototype, symbol/unknown/non-enumerable alan, sparse/extended array ve Proxy reflection trap fail-closed engellenir; getter çalıştırılmaz. Hem doğrudan rulo hesaplayıcıları hem birleşik quote yolu aynı sınırları kullanır.
- Ek regresyon: boş tüketimde bile raw Proxy array `length` getter'ı okunmaz; yalnızca normalize edilmiş liste uzunluğu kullanılır. Geçerli mm/0.1 mm, açık ek pay, roll count, kullanıcı fiyatı, para birimi ve kaynak provenance davranışı korunur.
- Değişen dosyalar: `domain/production/descriptorSafeInput.ts`, `domain/production/projectEdgeBandingRollPlan.ts`, `domain/production/projectEdgeBandingRollPlan.test.mjs`, `domain/production/projectEdgeBandingRollCostSummary.ts`, `domain/production/projectEdgeBandingRollCostSummary.test.mjs`, `domain/production/projectQuoteSummary.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- Exact-SHA CI [#45602592844](https://github.com/Taylan789/MobilyaCAD/actions/runs/45602592844), QA [#45602592876](https://github.com/Taylan789/MobilyaCAD/actions/runs/45602592876) ve Pages [#45602593126](https://github.com/Taylan789/MobilyaCAD/actions/runs/45602593126) başarılı. QA: 290/290 frontend + 777/777 domain testi; strict shared-domain TypeScript; lint 36 uyarı/0 hata; production build; production-only audit 0 vulnerability.
- Test sitesi doğrulanmış SHA'dan dağıtıldı: https://taylan789.github.io/MobilyaCAD/.
- Bilinen kısıtlar: production JS ana chunk 1.698 MB (gzip 475 kB), Vite 500 kB uyarısı sürüyor; viewport p95 ve bellek ölçümü NOT MEASURED. Fiziksel CNC/makine standardı veya atölye doğrulaması yapılmadı. UI-owned INT-003 PR #206 açık/draft; merge edilmedi. Integration/Performance specialist branch bulunmadı; PERF-001/INT-002 sahipliği korunuyor. AI Developer son run'ı OpenRouter free-tier HTTP 429 ile başarısız; reset 26 Kasım 2026 03:00 TRT öncesinde rerun yapılmadı.
- `frontend/**`, adapter/benchmark dosyaları, secrets/settings ve `main` değiştirilmedi.
- Next: DOM-166 — production report, consumption price table, work items ve tariff table public quote sınırlarının nested descriptor audit'i; UI-owned INT-003/DOM-153 bağımlılığını ayrı tut.

## 25 Kasım 2026 14:03 TRT — DOM-164 VERIFIED

- Base `dev/github-work` HEAD: `7e3a14f3c3daab52da3451d795b0aa8dc41ac643`. Final verified code/test commit: [`b932c60`](https://github.com/Taylan789/MobilyaCAD/commit/b932c60acfc6d673155721398abc777ca5d124b1). Intermediate commits: [`56e270f`](https://github.com/Taylan789/MobilyaCAD/commit/56e270f79b28e8a03cba5827962556ff54760bd3) and [`7bd58ca`](https://github.com/Taylan789/MobilyaCAD/commit/7bd58caaa47799c130b5c113def453ca1d06cbdf); both were corrected before final exact-SHA verification.
- Domain behavior: `calculateProjectCostSummary` now copies a standard dense cost-line array (maximum 10,000 entries) and plain/null-prototype line records through own enumerable data descriptors. Accessors, inherited fields, symbols, non-enumerable/unknown fields, custom prototypes, sparse/extended/oversized arrays and thrown reflection traps fail closed without invoking getters. Quote-specific waste/profit and mandatory source-reference checks use only normalized summary lines.
- Public quote options and the top-level material-cost-basis request are descriptor-safe copied before field reads. The same adjustment guard covers direct quote, material-basis quote and immutable pricing-snapshot paths. Invalid input returns no partial cost summary, quote total or pricing snapshot.
- Changed files: `domain/production/projectCostSummary.ts`, `domain/production/projectCostSummary.test.mjs`, `domain/production/projectQuoteSummary.ts`, `domain/production/projectQuoteSummary.test.mjs`, `domain/production/projectMaterialCostBasis.ts`, `domain/production/projectMaterialCostBasis.test.mjs`, `domain/production/projectQuotePricingSnapshot.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- Exact-SHA CI [#45600686688](https://github.com/Taylan789/MobilyaCAD/actions/runs/45600686688), QA [#45600686727](https://github.com/Taylan789/MobilyaCAD/actions/runs/45600686727) and Pages [#45600686669](https://github.com/Taylan789/MobilyaCAD/actions/runs/45600686669) all succeeded for `b932c60`. QA: 290/290 frontend + 773/773 domain tests; strict shared-domain TypeScript; lint 36 warnings/0 errors; production build; production-only dependency audit 0 vulnerabilities. Pages build, exact-SHA gate and deploy job succeeded.
- Test site deployed from the verified SHA: https://taylan789.github.io/MobilyaCAD/.
- Validation history: `56e270f` first passed CI but QA found a stale `isRecord` reference (117 shared-domain test failures); removed in `7bd58ca`. That correction exposed one assertion-order mismatch in the extended-array regression; validation order was corrected in `b932c60`. The final exact SHA passed all tests; earlier failed runs did not deploy.
- Known limits: nested roll-spec/roll-price arrays and production/price/work-item source payloads remain delegated to their respective validators; this slice does not claim to deep-clone every nested quote source. The 10,000-line cap is explicit. AI Developer's latest OpenRouter free-quota run remains HTTP 429 until 26 Nov 2026 03:00 TRT; it was not rerun. Integration/Performance workflow job remains disabled (`if: false`) and no specialist branch exists. UI-owned INT-003 PR #206 remains draft/unmergeable; no frontend integration is claimed.
- No `frontend/**`, adapter/performance-owned files, secrets/settings or `main` changes. No physical CNC or machine validation is claimed.
- Next: DOM-165 — descriptor-safe validation of nested roll-spec/roll-price arrays and their line records; keep INT-003 UI editor integration and DOM-153 save/reopen work under the frontend owner's separate scope.

## 25 Kasım 2026 09:53 TRT — DOM-161 VERIFIED

- Base `dev/github-work` HEAD before the slice: `860af5abee1bed478368897a86abbabff310d8d0`. Code/test commit: [`279067c7`](https://github.com/Taylan789/MobilyaCAD/commit/279067c73135e19e36392be76f0fb2ca75e206cc).
- Persisted JSON v2 `edgeBandingRollPricing` now feeds `createProjectQuotePricingSnapshot` when `edgeBandingPricingMode: "roll"` is explicit. Legacy v1, malformed/blocked extensions, ambiguous mode and duplicate persisted/explicit sources fail closed; roll count, price, Part IDs and plan/price provenance remain in the immutable snapshot.
- Changed files: `domain/production/projectQuotePricingSnapshot.ts`, `domain/production/projectQuotePricingSnapshot.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- Exact-SHA CI [#45563745096](https://github.com/Taylan789/MobilyaCAD/actions/runs/45563745096), QA [#45563745095](https://github.com/Taylan789/MobilyaCAD/actions/runs/45563745095) and Pages [#45563745097](https://github.com/Taylan789/MobilyaCAD/actions/runs/45563745097) all succeeded. QA: 277/277 frontend + 754/754 domain tests; strict shared-domain TypeScript; lint 36 warnings/0 errors; production build; production dependency audit 0 vulnerabilities.
- Test site deployed from the verified SHA: https://taylan789.github.io/MobilyaCAD/.
- Known limits: UI must pass the current v2 envelope after INT-003 is integrated; roll mode is explicit and never inferred. Legacy v1 roll persistence, CNC/machine output and physical production validation are not included. No frontend, adapter/performance-owned files, secrets/settings or `main` changes.
- Next: UI-owned INT-003 editor save/open integration (draft PR #206); then DOM-153 editor append → save → reopen → append.

## 25 Kasım 2026 09:04 TRT — DOM-160 VERIFIED

- Code commit [757e959](https://github.com/Taylan789/MobilyaCAD/commit/757e959842a24c697ae1d5f92ce1b96f6a80359d) and test correction [357198f](https://github.com/Taylan789/MobilyaCAD/commit/357198fda15f71ae10aabf0a541174fcd05ebe19) added descriptor-safe JSON v2 edge-band roll-pricing reads, a 16 MiB UTF-8 / 64-level bounded deep clone, nested metadata isolation and fail-closed reflection-trap handling.
- Exact-SHA CI [#45557877841](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557877841), QA [#45557878887](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557878887) and Pages [#45557877766](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557877766) succeeded; QA: 272/272 frontend + 752/752 domain, strict TypeScript, lint 36 warnings/0 errors, production build and production dependency audit 0 vulnerabilities.
- Test site deployed: https://taylan789.github.io/MobilyaCAD/. Full dependency installation audit still reported 4 moderate findings; production-only audit reported 0 vulnerabilities.
- Next: INT-003 UI-owned JSON v2 editor save/open integration; DOM-153 remains dependent on it.

## 25 Kasım 2026 07:18 TRT — DOM-159 VERIFIED

- Base `dev/github-work` HEAD: `f3d38be0c385b631031db81ecf05429aa1833330`. Code/test commit: [`585a4d4a`](https://github.com/Taylan789/MobilyaCAD/commit/585a4d4a01c4e097ca63a06bedcd86be58c4da49).
- Finding: legacy v1 `inspectProjectEnvelope` checked own-property presence of `quoteRevisionHistory` outside a try/catch. A Proxy `getOwnPropertyDescriptor` trap could leak an exception from public quote-history read, append and import APIs.
- Change: reflection failure now returns a generic fail-closed blocked result. Regression covers all three public APIs, null partial payloads and exactly one descriptor-trap call per API. Normal v1 legacy read and v1 history rejection remain unchanged.
- Changed files: `domain/production/projectQuoteRevisionProjectFile.ts`, `domain/production/projectQuoteRevisionProjectFileResourceLimits.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Exact-SHA CI [#45545857249](https://github.com/Taylan789/MobilyaCAD/actions/runs/45545857249), QA [#45545857344](https://github.com/Taylan789/MobilyaCAD/actions/runs/45545857344) and Pages [#45545857268](https://github.com/Taylan789/MobilyaCAD/actions/runs/45545857268) all succeeded. QA: 272/272 frontend + 746/746 domain tests; strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production dependency audit 0 vulnerabilities. Full install audit still reports 4 moderate findings; no dependency change was made.
- Test site deployed from the verified SHA: https://taylan789.github.io/MobilyaCAD/. The preceding UI-owned PRs #216 and #217 were also merged and deployed on their own verified SHA before this domain delivery.
- Known limit: Proxy reflection traps can still execute; this change only contains thrown reflection errors and does not claim safe arbitrary Proxy execution. No frontend, adapter/performance-owned files, CNC output, secrets/settings or `main` changes.
- Next: UI-owned INT-003 JSON v2 editor save/open integration; then DOM-153 editor append → save → reopen → append contract tests.

## 25 Kasım 2026 06:48 TRT — DOM-158 VERIFIED

- Base `dev/github-work` HEAD: `9c18bcea5d9b27321ef671d20da380e4ce496eab`. Code/test commit: [`8b5d2fda`](https://github.com/Taylan789/MobilyaCAD/commit/8b5d2fdacc06825b568c944857a1da7aa14357e4).
- Import preflight: the target v2 envelope's own enumerable data descriptor for `quoteRevisionHistory` is inspected and validated before parsing the standalone history file or cloning unrelated project fields. A non-empty valid history blocks immediately; project identity mismatch and malformed/accessor-backed histories fail closed.
- Regressions: oversized envelope + non-empty history returns the existing-history blocker before the 16 MiB limit; own accessor getter remains uncalled; explicit empty-history import remains ready; JSON v1 import remains blocked. No partial project/history and no source mutation.
- Changed files: `domain/production/projectQuoteRevisionProjectFile.ts`, `domain/production/projectQuoteRevisionProjectFileResourceLimits.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Exact-SHA CI [#45542323197](https://github.com/Taylan789/MobilyaCAD/actions/runs/45542323197), QA [#45542323156](https://github.com/Taylan789/MobilyaCAD/actions/runs/45542323156) and Pages [#45542323163](https://github.com/Taylan789/MobilyaCAD/actions/runs/45542323163) all succeeded. QA: 259/259 frontend + 745/745 domain tests; strict shared-domain TypeScript, lint 36 warnings/0 errors, TypeScript + production build, production dependency audit 0 vulnerabilities. Exact-SHA deployment to https://taylan789.github.io/MobilyaCAD/ completed. Build retains the existing ~1.70 MB minified entry-chunk warning.
- Known limits: JavaScript Proxy reflection traps remain outside descriptor-safety guarantees; this is not editor JSON v2 save/open integration or CNC/physical-production validation. No `frontend/**`, adapter/performance-owned files, secrets/settings or `main` changes.
- Next: UI-owned INT-003 parser/save/open integration; then DOM-153 editor append → save → reopen → append contract tests.

## 25 Kasım 2026 05:27 TRT — DOM-157 VERIFIED

- Base `dev/github-work` HEAD before the code slice: `c2a6364a809e01ebedecf02e9656d8a373104c8b`. Code/test commit: [`9a109959`](https://github.com/Taylan789/MobilyaCAD/commit/9a10995914e6d36cbd954acee3565b263a521701).
- Domain behavior: project-v2 append now checks the own data descriptor for `quoteRevisionHistory` and the shared append-capacity guard before cloning the full envelope. At 2,000 revisions it blocks before reading existing entries or the incoming revision, and before the 16 MiB envelope traversal.
- Regression: a project already over 16 MiB with a full sparse 2,000-slot history returns the revision-cap diagnostic first; both the first existing-entry getter and incoming `revisionId` getter remain uncalled. The operation returns no partial project/history and leaves source references unchanged.
- Changed files: `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevisionProjectFile.ts`, `domain/production/projectQuoteRevisionProjectFileResourceLimits.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- Exact-SHA CI [#45532828711](https://github.com/Taylan789/MobilyaCAD/actions/runs/45532828711) and QA [#45532829097](https://github.com/Taylan789/MobilyaCAD/actions/runs/45532829097) passed. QA: 259/259 frontend + 742/742 domain tests; strict domain TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities. The full `npm ci` audit still reports 4 moderate findings; no dependency changes were made.
- Exact-SHA Pages [#45532828671](https://github.com/Taylan789/MobilyaCAD/actions/runs/45532828671) passed and deployed to https://taylan789.github.io/MobilyaCAD/.
- AI Developer [#45526607336](https://github.com/Taylan789/MobilyaCAD/actions/runs/45526607336) failed on the older `0d169e5` SHA because OpenRouter's free daily quota was exhausted (HTTP 429, 50/50 used; reset 26 Nov 2026 03:00 TRT). It was not rerun: the run is stale and another shared-branch writer would conflict. The integration/performance specialist job remains disabled (`if: false`); no specialist branch/PR exists.
- Known limits: Proxy reflection traps remain outside descriptor-safety guarantees; JSON v2 editor save/open integration is UI-owned; no CNC/machine output or physical-production claim was added. No `frontend/**`, adapter/performance-owned files, secrets/settings, or `main` changed.
- Next: DOM-158 — reject importing standalone quote history into a project that already has history before cloning a potentially large target envelope; keep empty-history import and JSON v1 legacy behavior unchanged.

## 25 Kasım 2026 02:29 TRT — DOM-156 VERIFIED

- Base dev/github-work HEAD: b11b0f39742181b67317187a018c2c3137a0180a. Write-time preflight re-read the branch HEAD, all six target blob SHAs and workflow status; no active CI/QA/AI Developer/Pages run was present.
- Domain behavior: appendProjectQuoteRevision now reads the own enumerable data descriptor for revisions and the array's own length before validating/copying any existing revision entry or reading the incoming revision. At 2,000 existing revisions it returns blocked immediately; the standalone history validator still accepts exactly 2,000 records for read/export.
- Regression: a 2,000-length sparse array with an accessor at index 0 and an incoming snapshot accessor are both rejected without either getter being called; result contains no partial history and the source length remains unchanged.
- Changed files: domain/production/projectQuoteRevision.ts, domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- Exact-SHA CI [#45510837681](https://github.com/Taylan789/MobilyaCAD/actions/runs/45510837681), QA [#45510837534](https://github.com/Taylan789/MobilyaCAD/actions/runs/45510837534) and Pages [#45510837542](https://github.com/Taylan789/MobilyaCAD/actions/runs/45510837542) all succeeded. QA: 245/245 frontend + 741/741 domain tests; strict domain TypeScript, lint 36 warnings/0 errors, production build and production-only dependency audit (0 vulnerabilities). The full npm ci audit summary reported 4 moderate findings; no dependency changes were made.
- Known limits: JavaScript Proxy reflection traps are not suppressed; project-v2 envelope cloning still occurs before its project-file append reaches this direct history API. No frontend, adapter/performance-owned files, CNC/machine profiles, secrets/settings, or main changed.
- AI Developer [#45450013010](https://github.com/Taylan789/MobilyaCAD/actions/runs/45450013010) was inspected again: free-model daily quota HTTP 429, limit 50/remaining 0, reset at 25 Nov 2026 03:00 TRT; specialist job skipped because its workflow job is disabled. No rerun before reset, no paid fallback, and no secret/quota changes.
- Next: DOM-157 — move the same append-capacity preflight to the project-v2 append boundary before the 16 MiB envelope copy, preserving read/restore semantics; INT-003 remains UI-owned.

## 24 Kasım 2026 18:48 TRT — DOM-149 VERIFIED

- Ürün dilimi: JSON v2 teklif geçmişi append/import için tüm proje zarfında 16 MiB UTF-8 JSON byte sınırı ve 64 iç içe nesne/dizi seviyesi. Giriş ve revizyon eklenmiş son sonuç ayrı ayrı doğrulanır; sınır aşımında `blocked`, `project: null`, `history: null`, kaynak nesne değişmeden kalır.
- İlk implementation commit [488ca963](https://github.com/Taylan789/MobilyaCAD/commit/488ca9635def2417dc18dd0acae16eb8c83306c1) QA'da `projectIdPattern is not defined` ve import kontrol sıralaması nedeniyle başarısız oldu; CI #45429155224 geçti, QA [#45429155456](https://github.com/Taylan789/MobilyaCAD/actions/runs/45429155456) başarısız olduğu için Pages [#45429155410](https://github.com/Taylan789/MobilyaCAD/actions/runs/45429155410) deploy'u doğru biçimde atladı. Bu SHA yayımlanmadı.
- Düzeltme commit [4c9c14c6](https://github.com/Taylan789/MobilyaCAD/commit/4c9c14c6acb3d059d7fe91783a4b931f54c06542) pattern tanımını geri koydu ve import akışında güvenli kopya → history read → overwrite kontrolü sırasını düzeltti.
- Exact-SHA CI [#45429499653](https://github.com/Taylan789/MobilyaCAD/actions/runs/45429499653), QA [#45429500219](https://github.com/Taylan789/MobilyaCAD/actions/runs/45429500219) ve Pages [#45429500230](https://github.com/Taylan789/MobilyaCAD/actions/runs/45429500230) başarılı. QA: 235/235 unit + 730/730 domain; strict TypeScript, lint 36 uyarı / 0 hata, production build ve production dependency audit 0 açık zafiyet.
- Pages yalnızca doğrulanmış düzeltme SHA'sını yayımladı: https://taylan789.github.io/MobilyaCAD/. Değişen dosyalar: `domain/production/projectQuoteRevisionProjectFile.ts`, yeni `domain/production/projectQuoteRevisionProjectFileResourceLimits.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- Standalone geçmiş dosyasının 1 MiB sınırı ve 2.000 revizyon sınırı ayrı kaldı; JSON v1 legacy read, şema, mm/adet hesapları, adapter/CNC ve frontend davranışı değiştirilmedi. Doğrudan history read/restore API sınırı DOM-150'ye bırakıldı.
- AI Developer [#45338253254](https://github.com/Taylan789/MobilyaCAD/actions/runs/45338253254) logları OpenRouter ücretsiz günlük model kotası HTTP 429 olduğunu doğruladı; tekrar çalıştırılmadı. Workflow içindeki integration/performance job `if: false`; gerçek specialist branch/PR yok. Ücretli fallback, secret/kota değişikliği, frontend/**, adapter, CNC veya main değişikliği yapılmadı.
- Sonraki görev: DOM-150 — doğrudan project-v2 history read/restore yolunda aynı sınırları uygularken v1 legacy okumasını koru.

## 24 Kasım 2026 02:51 TRT — DOM-137 VERIFIED
- Code/test commit [4f67c7d6](https://github.com/Taylan789/MobilyaCAD/commit/4f67c7d6d205f054faef866e93bc574b23bbf613): JSON v2 append/read cross-consumer test starts from legacy marker-absent revision, appends two strict revisions, and reconciles readback audit to `[null, 1, 1]` (strict=2, legacy=1, total=3). Revision links and both prior project snapshots are preserved.
- Exact-SHA CI [#45292256838](https://github.com/Taylan789/MobilyaCAD/actions/runs/45292256838) and QA [#45292256730](https://github.com/Taylan789/MobilyaCAD/actions/runs/45292256730) passed; QA **201 frontend + 679 domain tests**, strict TypeScript, lint **34 warnings / 0 errors**, production build and audit **0 vulnerabilities**. Pages [#45292256696](https://github.com/Taylan789/MobilyaCAD/actions/runs/45292256696) successful; deployed test site https://taylan789.github.io/MobilyaCAD/.
- Files: `domain/production/projectQuoteRevisionProjectFile.test.mjs`, `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`. Local Node tests were not run; exact-SHA Actions are the evidence.
- DOM-136 [commit 384a1f94](https://github.com/Taylan789/MobilyaCAD/commit/384a1f94a031622b3db03dc5db712e62f037d30a) was separately verified by CI [#45275145213](https://github.com/Taylan789/MobilyaCAD/actions/runs/45275145213), QA [#45275145182](https://github.com/Taylan789/MobilyaCAD/actions/runs/45275145182) and Pages [#45275145114](https://github.com/Taylan789/MobilyaCAD/actions/runs/45275145114).
- AI Developer [#45278475274](https://github.com/Taylan789/MobilyaCAD/actions/runs/45278475274) remains failed on OpenRouter free daily quota HTTP 429 (50/50 exhausted); no retry, paid fallback, secret/quota change. Integration/performance specialist is disabled/skipped and no separate agent PR verified. UI PRs remain separate/unmerged; no frontend, adapter/performance-owned files or `main` changes.
- Next: DOM-139 explicit nesting stock-sheet cost summary; DOM-138 and DOM-130 stay deferred until adapter ownership is available.


## 22 Kasım 2026 21:38 TRT — DOM-115 VERIFIED

- Test-only commit [d04b156](https://github.com/Taylan789/MobilyaCAD/commit/d04b156fdb49ff742659194cda3938df4c607fa1): blocked mixed-family conflict kaynak Part ID'leri unique set olarak karşılaştırılıyor ve her conflict diagnostic'in kaynak kapsamı ayrı doğrulanıyor. İki önceki QA başarısızlığı yalnız assertion beklentilerinden kaynaklandı; üretim tanı kodu değiştirilmedi.
- Exact-SHA CI [#45056168193](https://github.com/Taylan789/MobilyaCAD/actions/runs/45056168193), QA [#45056168306](https://github.com/Taylan789/MobilyaCAD/actions/runs/45056168306), Pages [#45056168182](https://github.com/Taylan789/MobilyaCAD/actions/runs/45056168182) başarılı. QA: **165 frontend + 641 domain testi**, strict domain TypeScript, lint **32 warning / 0 error**, production build ve dependency audit **0 vulnerability**.
- Test site deploy doğrulandı: https://taylan789.github.io/MobilyaCAD/. Frontend, production calculation source, adapter/performance-owned files, CNC output ve `main` değişmedi.
- AI Developer [#45045107407](https://github.com/Taylan789/MobilyaCAD/actions/runs/45045107407) OpenRouter free-model günlük kotası HTTP 429 nedeniyle başarısız; specialist job skipped/disabled, ayrı specialist branch/PR doğrulanmadı. Paid fallback, secret veya quota değişikliği yapılmadı.
- Next: DOM-116 ready nesting-batch selected/excluded Part snapshot ve material/thickness group consistency.


## 22 Kasım 2026 21:30 TRT — DOM-115 ikinci QA düzeltmesi, doğrulama bekliyor

- [Commit 1324c78](https://github.com/Taylan789/MobilyaCAD/commit/1324c78c7bce82b4dff5bf60f567e2355deb3dec) CI [#45055923770](https://github.com/Taylan789/MobilyaCAD/actions/runs/45055923770) başarılı; QA [#45055923801](https://github.com/Taylan789/MobilyaCAD/actions/runs/45055923801) başarısız: 640 domain testi geçti, 1 DOM-115 assertion failed. İlk regex düzeltmesi geçti; yeni hata, her blocked-furniture tanısının aynı tam conflict kaynak listesini taşıması ve testin flatten edilmiş tekrarları tekil listeyle karşılaştırmasıydı.
- Yeni test düzeltmesi conflict kaynak Part ID'lerini unique set olarak karşılaştırıyor ve her conflict diagnostic'in kendi kaynak listesini ayrıca doğruluyor. Üretim tanı kodu değiştirilmedi; bu commit için Actions henüz tetiklenmedi.
- Pages run [#45055923800](https://github.com/Taylan789/MobilyaCAD/actions/runs/45055923800) site build/artifact adımları başarılı; exact-SHA QA kapısı önceki QA failure nedeniyle son kontrolümde beklemede. Test site henüz yeni SHA'yı almamıştır; son başarılı deploy [#45049246309](https://github.com/Taylan789/MobilyaCAD/actions/runs/45049246309), [URL](https://taylan789.github.io/MobilyaCAD/).
- AI Developer [#45045107407](https://github.com/Taylan789/MobilyaCAD/actions/runs/45045107407) ücretsiz model kotası HTTP 429; specialist job skipped/disabled, ayrı uzman branch/PR doğrulanmadı. Ücret/secrets/kota değişmedi.
- Bu düzeltmenin commit SHA'sı ve exact-SHA CI/QA/Pages sonuçları sonraki progress kaydında yer alacak. Next: DOM-115 testini doğrula, ardından DOM-116 ready nesting-batch kaynak/grup tutarlılığı.


## 22 Kasım 2026 21:30 TRT — DOM-115 QA düzeltmesi, doğrulama bekliyor

- İncelenen branch HEAD: `f909ed3a3f55b1fd1308217f15a62f9d3a76963a`. CI [#45051528250](https://github.com/Taylan789/MobilyaCAD/actions/runs/45051528250) başarılı; QA [#45051528277](https://github.com/Taylan789/MobilyaCAD/actions/runs/45051528277) başarısız: 640 domain testi geçti, yalnız DOM-115 testinin tanı mesajı regex'i gerçek metinle uyuşmadı. Üretim tanısı `katalog kimliği farklı adlarla kullanılıyor` diyor; test beklentisi `farklı malzeme adlarıyla` idi.
- Test beklentisi gerçek mevcut mesajla hizalandı; üretim kodu ve davranışı değiştirilmedi. CI/QA/Pages yeni SHA için bekleniyor; bu runtime'da yerel Node testleri çalıştırılamadı.
- Pages run [#45051528272](https://github.com/Taylan789/MobilyaCAD/actions/runs/45051528272) build'i başarılı olsa da QA kapısı başarısız olduğundan deploy atlandı. Son başarılı test-site sürümü [#45049246309](https://github.com/Taylan789/MobilyaCAD/actions/runs/45049246309); [test site](https://taylan789.github.io/MobilyaCAD/).
- AI Developer [#45045107407](https://github.com/Taylan789/MobilyaCAD/actions/runs/45045107407) OpenRouter ücretsiz model günlük kotası HTTP 429 nedeniyle başarısız; integration/performance job skipped/disabled, ayrı uzman branch/PR doğrulanmadı. Ücret, secret veya kota değişikliği yapılmadı.
- Files in this correction: `domain/production/projectSheetNestingBatches.test.mjs`, `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`. Commit SHA and exact-SHA Actions evidence will be recorded in the next progress update. Next: verify DOM-115 and then DOM-116.


## 22 Kasım 2026 20:43 TRT — DOM-115 IMPLEMENTED, Actions pending

- Added a cross-consumer regression: blocked mixed-family material-conflict Part/furniture provenance must exactly reconcile with material summaries from isolated valid source reports and a validated full Part snapshot; no partial nesting result or project snapshot is exposed.
- Files: `domain/production/projectSheetNestingBatches.test.mjs`, `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md`, `AI_COORDINATION.md`.
- Test/contract-only slice; no production engine behavior/schema, frontend, adapter/performance-owned files, CNC output or `main` changes.
- Commit SHA and exact-SHA CI/QA/Pages are pending. Local execution unavailable in this runtime; no test success is claimed before Actions.
- AI Developer run [#45045107407](https://github.com/Taylan789/MobilyaCAD/actions/runs/45045107407) failed on OpenRouter free-model daily quota HTTP 429. No rerun/paid fallback/secret/quota changes; integration-performance job is disabled/skipped and no specialist branch was found.
- Next: DOM-116 ready nesting-batch consistency between selected/excluded Part snapshots and material/thickness batch source groups.

## 22 Kasım 2026 19:19 TRT — DOM-114 VERIFIED

- Blocked nesting-batch reports now preserve validated source-aware production diagnostics via the additive `productionDiagnostics` field; legacy human-readable diagnostics remain, and no partial batch/layout result is returned.
- Added a mixed cabinet/bookshelf conflict regression that checks complete sorted source-Part coverage, per-furniture diagnostic coverage, input-order invariance, input immutability, and fail-closed incomplete provenance.
- Files: `domain/production/projectSheetNestingBatches.ts`, `domain/production/projectSheetNestingBatches.test.mjs`, `domain/production/projectSheetCutPlanExport.ts`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- Code/test commit: [751065b](https://github.com/Taylan789/MobilyaCAD/commit/751065b1437da702200696da588949bc0243596d). Exact-SHA [CI](https://github.com/Taylan789/MobilyaCAD/actions/runs/45043968666), [QA](https://github.com/Taylan789/MobilyaCAD/actions/runs/45043968727) and [Pages](https://github.com/Taylan789/MobilyaCAD/actions/runs/45043968653) succeeded. QA: 162 frontend + 640 domain tests, strict TypeScript, lint 32 warnings/0 errors, production build and dependency audit 0 vulnerabilities.
- Test site deployed: https://taylan789.github.io/MobilyaCAD/. Local tests were not run in this runtime; GitHub Actions is the verification evidence.
- AI Developer [run #44972838278](https://github.com/Taylan789/MobilyaCAD/actions/runs/44972838278) failed on OpenRouter free-model quota HTTP 429; no rerun, paid fallback, or quota/secret change. Integration/Performance job remains disabled/skipped; no specialist agent run is claimed. Frontend PRs remain separate and unmerged.
- Documentation/progress commit [3eaf7f8](https://github.com/Taylan789/MobilyaCAD/commit/3eaf7f82a89f8b5eebc65b91fd382fbd8c72aabb) was also verified at exact SHA: [CI #45044150354](https://github.com/Taylan789/MobilyaCAD/actions/runs/45044150354), [QA #45044150376](https://github.com/Taylan789/MobilyaCAD/actions/runs/45044150376), [Pages #45044150367](https://github.com/Taylan789/MobilyaCAD/actions/runs/45044150367) all succeeded.
- Next: DOM-115 blocked mixed-family nesting/material-summary/Part-snapshot reconciliation.

## 22 Kasım 2026 11:10 TRT — DOM-108 VERIFIED

- Mixed-family material-reference regression covers a cabinet override to a missing catalog ID alongside a valid table, and a valid cabinet alongside a table assigning an 8 mm top to an 18 mm-only material. Both must block the project, return no partial Parts, retain family-specific diagnostics, throw through the strict aggregator, and leave request inputs unchanged.
- Files: domain/production/projectProduction.test.mjs, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. No production source, frontend, adapter/performance-owned files, schema, or machine output changed.
- [Test commit 5595e8c9](https://github.com/Taylan789/MobilyaCAD/commit/5595e8c9a36b4edf8dd1decb2dbfc27dc1fb7ef7) passed exact-SHA [CI #45001931586](https://github.com/Taylan789/MobilyaCAD/actions/runs/45001931586), [QA #45001931594](https://github.com/Taylan789/MobilyaCAD/actions/runs/45001931594), and [Pages #45001931632](https://github.com/Taylan789/MobilyaCAD/actions/runs/45001931632). QA: 148 frontend + 632 domain tests; strict domain TypeScript, lint 32 warnings/0 errors, production build, and audit 0 vulnerabilities passed. Local tests unavailable; Actions are the evidence.
- Test site deployed: https://taylan789.github.io/MobilyaCAD/. Pages deployment success confirmed from run #45001931632.
- AI Developer [#44972838278](https://github.com/Taylan789/MobilyaCAD/actions/runs/44972838278) failed on OpenRouter free-model daily quota HTTP 429 (remaining 0; reset 23 Nov 2026 03:00 TRT). No rerun, paid fallback, secret, or quota change.
- UI PRs #151, #149 and #147 remain draft/unmerged; the visible redesign is not yet on the test site. No frontend ownership boundary crossed.
- Next: DOM-109 cross-family material ID/name reconciliation; DOM-110 material-summary quantity/thickness invariants; DOM-111 deterministic diagnostics. INT-001 frontend-owned, INT-002/PERF-001 specialist-owned; QA-003 blocked until integration evidence.


## 22 Kasım 2026 10:32 TRT — DOM-107 VERIFIED

- Added a table-family project aggregation regression: the tabletop uses an explicit 8 mm catalog override, legs use the 60 mm group material, and aprons retain the default material. The test checks Part rows, snapshot serialize/validate/compare, material summary quantity/line count/area/volume, and input immutability.
- Files: `domain/production/projectProduction.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`. No production calculation/schema, frontend, adapter/performance-owned files, or machine output changed.
- [Commit 55d8e104](https://github.com/Taylan789/MobilyaCAD/commit/55d8e104d8842f48faad1b53f6e32230ec88eb89) passed exact-SHA [CI #44999210991](https://github.com/Taylan789/MobilyaCAD/actions/runs/44999210991), [QA #44999210952](https://github.com/Taylan789/MobilyaCAD/actions/runs/44999210952), and [Pages #44999210947](https://github.com/Taylan789/MobilyaCAD/actions/runs/44999210947). QA unit/domain tests, strict domain TypeScript, lint (32 warnings/0 errors), production build, and dependency audit (0 vulnerabilities) succeeded. Local tests unavailable; Actions provide evidence. Test site deployed: https://taylan789.github.io/MobilyaCAD/.
- Latest AI Developer [#44972838278](https://github.com/Taylan789/MobilyaCAD/actions/runs/44972838278) failed on OpenRouter free-model HTTP 429; no rerun, paid fallback, quota, or secret change.
- Next: DOM-108 mixed-family invalid material/catalog reference atomicity and diagnostics, without frontend or specialist-owned adapter/performance files.


## 22 Kasım 2026 09:31 TRT — DOM-106 VERIFIED

- Added a cross-format regression slice to the existing legacy CSV v1/v2 fixture: import → canonical CSV v3 parse → JSON v2 serialize/parse → CSV v3 serialize/parse. Each transition checks exact normalized comparison equality, supported metadata and legacy catalog-identity omission.
- Files: `domain/production/projectQuoteRevisionComparisonCsv.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`. No production serializer/schema, frontend, adapter/performance-owned file or machine-specific output changed.
- Verified on branch SHA `9f3d8ba3a180cf18b83b9b18d528c11c6a4f80fb`: [CI #44996078563](https://github.com/Taylan789/MobilyaCAD/actions/runs/44996078563), [QA #44996078516](https://github.com/Taylan789/MobilyaCAD/actions/runs/44996078516), and [Pages #44996078532](https://github.com/Taylan789/MobilyaCAD/actions/runs/44996078532) all succeeded. QA completed unit/domain tests, strict TypeScript, lint, production build and dependency audit; local test execution unavailable
- Latest AI Developer run [#44972838278](https://github.com/Taylan789/MobilyaCAD/actions/runs/44972838278) failed with OpenRouter free-model daily quota HTTP 429; specialist job was skipped. No quota/secrets/paid fallback change or rerun.
- Next: DOM-107 table-family material group override propagation through aggregated Parts, snapshot and consumption summary; project JSON/frontend persistence remains frontend-owned

## 22 Kasım 2026 08:29 TRT — DOM-105 VERIFIED

- Canonical export test: legacy CSV v1/v2 imports → current v3 serializer → v3 parse equality. Supported line provenance, source Part IDs, edge direction, tariffs and quote adjustment references remain intact; v2 additionally retains roll count/length, furniture IDs, plan/price references. Missing catalog resource identity stays absent instead of being inferred.
- Code/test correction commit [1d4503be](https://github.com/Taylan789/MobilyaCAD/commit/1d4503be5a277ec8a9eca8e1c5fc71120caee214). Initial commit [28ed773](https://github.com/Taylan789/MobilyaCAD/commit/28ed773e8b8dc3a266d0eead4ecb1f8c739ef488) passed CI but QA failed a test helper's baseline total expectation (1,075 vs v2 fixture 1,375); explicit expected totals fixed the fixture, with no assertion weakening.
- Exact-SHA CI [#44990018540](https://github.com/Taylan789/MobilyaCAD/actions/runs/44990018540), QA [#44990018528](https://github.com/Taylan789/MobilyaCAD/actions/runs/44990018528), and Pages [#44990018506](https://github.com/Taylan789/MobilyaCAD/actions/runs/44990018506) all succeeded. QA: **144 frontend + 630 domain tests**, strict shared-domain TypeScript, lint **32 warnings / 0 errors**, production build, audit **0 vulnerabilities**.
- Test site deployment confirmed: https://taylan789.github.io/MobilyaCAD/. Local tests were unavailable; exact-SHA Actions are the verification evidence. No frontend, production serializer/schema, adapter/performance-owned files, or CNC output changed.
- AI Developer [#44972838278](https://github.com/Taylan789/MobilyaCAD/actions/runs/44972838278) failed on OpenRouter free-model daily HTTP 429; integration/performance job skipped. No rerun, paid fallback, quota or secret changes. No specialist integration/performance branch/PR found.
- UI PRs [#145](https://github.com/Taylan789/MobilyaCAD/pull/145) and [#147](https://github.com/Taylan789/MobilyaCAD/pull/147) remain draft/unmerged; their QA runs [#44975896881](https://github.com/Taylan789/MobilyaCAD/actions/runs/44975896881) and [#44984158739](https://github.com/Taylan789/MobilyaCAD/actions/runs/44984158739) succeeded, but neither is deployed. Visible frontend redesign is not yet on the test site.
- Next: DOM-106 legacy v1/v2 → canonical v3 → JSON v2 → CSV v3 cross-format round-trip; INT-001 frontend-owned; INT-002/PERF-001 specialist-owned; QA-003 blocked until adapter evidence.

## 22 Kasım 2026 07:07 TRT — DOM-104 VERIFIED

- Repeated quote-comparison CSV exports from the same and equivalent deep-copy inputs are byte-identical. Regression coverage also verifies UTF-8 BOM, CRLF terminator, v3 parse equality, and no input mutation.
- Serializer/schema unchanged; this is a behavior-contract test slice. Files: `domain/production/projectQuoteRevisionComparisonCsv.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Code/test commit [614d559](https://github.com/Taylan789/MobilyaCAD/commit/614d559c902cc4038f9c177eaa31ce86045ef3fe). Exact-SHA CI [#44983853404](https://github.com/Taylan789/MobilyaCAD/actions/runs/44983853404), QA [#44983853400](https://github.com/Taylan789/MobilyaCAD/actions/runs/44983853400), and Pages [#44983853533](https://github.com/Taylan789/MobilyaCAD/actions/runs/44983853533) succeeded: **142 frontend + 629 domain tests**, strict domain TypeScript, lint 32 warnings/0 errors, production build, audit 0 vulnerabilities.
- Test site deployment confirmed: https://taylan789.github.io/MobilyaCAD/. Local tests were unavailable; exact-SHA Actions passed.
- AI Developer [#44972838278](https://github.com/Taylan789/MobilyaCAD/actions/runs/44972838278) failed on OpenRouter free-model daily HTTP 429; integration/performance job skipped. No rerun due explicit daily quota exhaustion, and no paid fallback/secrets/quota settings changed. No specialist integration/performance branch or PR was found.
- UI PR [#145](https://github.com/Taylan789/MobilyaCAD/pull/145) is draft/unmerged; QA [#44975896881](https://github.com/Taylan789/MobilyaCAD/actions/runs/44975896881) succeeded. No visible frontend redesign deployed yet.
- Next: DOM-105 legacy CSV v1/v2 import → canonical v3 export and metadata preservation/omission tests; INT-001, INT-002, PERF-001 remain agent-owned.

## 22 Kasım 2026 07:07 TRT — DOM-104 IN_PROGRESS

- Added repeated quote-comparison CSV export regression coverage across three equivalent inputs: exact byte equality, BOM/CRLF contract, CSV v3 parser round-trip, and input immutability.
- Existing serializer already has deterministic fixed-column/category/input-line ordering; no production code/schema changes were necessary. No frontend, adapter/performance-owned files, or machine-specific output changed.
- Commit SHA and exact-SHA CI/QA/Pages verification are pending. Local tests are unavailable; do not claim success before GitHub Actions results.
- Next: DOM-105 legacy CSV v1/v2 import followed by canonical v3 export with supported metadata round-trip and explicit catalog-identity omission; INT-001/INT-002/PERF-001 remain separately owned.

## 22 Kasım 2026 06:46 TRT — DOM-103 VERIFIED

- Quote-comparison CSV parser success results expose the detected `formatVersion` (`1 | 2 | 3`) for direct UI disclosure; the property is non-enumerable so the existing strict JSON serializer can accept a CSV parser result without leaking CSV metadata. Blocked imports omit version.
- Code/test: [fix commit 431b044](https://github.com/Taylan789/MobilyaCAD/commit/431b044cd20d07209104f2fdd422352400c56750), files `domain/production/projectQuoteRevisionComparisonCsv.ts` and `.test.mjs`. Tests cover v3, legacy v1/v2, blocked results, and non-enumerability.
- **Recovery:** initial commit [361bfa1](https://github.com/Taylan789/MobilyaCAD/commit/361bfa152c1e4137592757e26911ae0d8230a3db) passed CI but failed QA in the DOM-100 cross-format JSON serializer because enumerable metadata broke strict exact-key validation. The correction kept direct version access while making the field non-enumerable; no tests or strict validation were weakened.
- Exact-SHA CI [#44982525644](https://github.com/Taylan789/MobilyaCAD/actions/runs/44982525644), QA [#44982525656](https://github.com/Taylan789/MobilyaCAD/actions/runs/44982525656), and Pages [#44982525667](https://github.com/Taylan789/MobilyaCAD/actions/runs/44982525667) all succeeded. QA: **142 frontend + 628 domain tests**, strict shared-domain TypeScript, lint **32 warnings / 0 errors**, production build and audit **0 vulnerabilities**.
- **Test site deployed:** https://taylan789.github.io/MobilyaCAD/ (Pages exact-SHA run succeeded). Domain-only slice; no visible frontend redesign.
- No frontend, adapter/performance-owned files, or machine-specific/CNC output changed. Local tests were unavailable; exact-SHA Actions are the evidence. AI Developer [#44972838278](https://github.com/Taylan789/MobilyaCAD/actions/runs/44972838278) failed on OpenRouter free-model daily HTTP 429; integration/performance job skipped. No paid fallback, rerun, quota or secrets changes.
- **Next:** DOM-104 byte-stable repeated CSV export; INT-001 frontend-owned; INT-002/PERF-001 specialist-owned; QA-003 remains dependent on INT-001/INT-002.

## 22 Kasım 2026 05:03 TRT — DOM-102 VERIFIED
- Legacy quote-comparison matrix covers JSON v1/v2 and CSV v1/v2/v3. JSON v1 remains readable; JSON v2 preserves resource identity and rejects partial/mismatched metadata; legacy CSV v1/v2 preserves supported line/roll provenance while omitting resource identity unavailable in their columns; CSV v3 preserves complete resource identity and rejects partial metadata.
- Added explicit CSV v1/v2 resource-identity omission coverage while retaining sourceReference and Part IDs. Initial QA failed because test-only legacy conversion helpers split CSV on commas and corrupted JSON-array Part IDs; corrected in [fix commit 8bc5ede](https://github.com/Taylan789/MobilyaCAD/commit/8bc5ede4c2f34158929d1272ffbc253184380242), reusing quote-aware test parsing/encoding. No production parser changes or weakened assertions.
- Exact-SHA CI [#44974595633](https://github.com/Taylan789/MobilyaCAD/actions/runs/44974595633), QA [#44974595666](https://github.com/Taylan789/MobilyaCAD/actions/runs/44974595666), and Pages [#44974595608](https://github.com/Taylan789/MobilyaCAD/actions/runs/44974595608) all succeeded. QA: **142 frontend + 628 domain tests**, strict domain TypeScript, lint **32 warnings / 0 errors**, production build and audit **0 vulnerabilities**.
- Test site deployed: https://taylan789.github.io/MobilyaCAD/. This was a domain/test-only slice; no visible frontend redesign.
- AI Developer [#44972838278](https://github.com/Taylan789/MobilyaCAD/actions/runs/44972838278) failed with OpenRouter free-model daily HTTP 429; no paid fallback, quota/secrets change or rerun. Integration/performance job skipped.
- Next: DOM-103 additive CSV formatVersion disclosure for legacy import; frontend warning remains UI-agent-owned. No frontend files changed.

## 22 Kasım 2026 03:44 TRT — DOM-101 VERIFIED

- Added adversarial regression coverage in `domain/production/projectQuoteRevisionComparisonCsv.test.mjs`: valid BOM/no-BOM and CRLF/LF/single-CR record delimiters round-trip exactly; malformed quote boundaries, trailing characters, unquoted quotes, extra blank record and unfinished quoted field fail closed with `comparison=null`.
- Production CSV parser/serializer unchanged. DOM-099's 1 MiB UTF-8 and 2,000-line bounds remain intact.
- Code/test commit: [24b5bdc](https://github.com/Taylan789/MobilyaCAD/commit/24b5bdc358d6b8e5fa8404a063dde0f024fd3068). Exact-SHA CI [#44968313006](https://github.com/Taylan789/MobilyaCAD/actions/runs/44968313006), QA [#44968312997](https://github.com/Taylan789/MobilyaCAD/actions/runs/44968312997), and Pages [#44968312947](https://github.com/Taylan789/MobilyaCAD/actions/runs/44968312947) succeeded.
- QA: 142 frontend + 624 domain tests, strict domain type-check, lint 32 warnings/0 errors, production build and audit 0 vulnerabilities. Test site deployed: https://taylan789.github.io/MobilyaCAD/. No visible UI change.
- AI Developer [#44953172176](https://github.com/Taylan789/MobilyaCAD/actions/runs/44953172176) still failed on OpenRouter free-model daily HTTP 429; integration/performance job skipped, no specialist branch/PR; no quota, paid-service or secret changes.
- Next: DOM-102 legacy JSON v1/v2 and CSV v1/v2/v3 compatibility matrix; INT-001 frontend-owned, INT-002/PERF-001 specialist-owned.

## 22 Kasım 2026 02:34 TRT — DOM-100 VERIFIED

- Code/test commit: [f704bbd6](https://github.com/Taylan789/MobilyaCAD/commit/f704bbd6af908a1626c61c9d9aa13663ed313087). JSON v2 → CSV v3 → JSON v2 cross-format exact round-trip preserves catalog resource IDs/units, Part IDs and provenance; malformed CSV line-row version rejects with no partial comparison.
- First attempt [5f6b3b19](https://github.com/Taylan789/MobilyaCAD/commit/5f6b3b19d33a50942e61a43f5930d160dbed9d08) failed QA because CSV serializer rejects the parser result's extra file envelope property. Correction explicitly passes only status, diagnostics, and comparison; no test was weakened.
- Exact-SHA CI [#44962373022](https://github.com/Taylan789/MobilyaCAD/actions/runs/44962373022), QA [#44962373046](https://github.com/Taylan789/MobilyaCAD/actions/runs/44962373046), Pages [#44962373013](https://github.com/Taylan789/MobilyaCAD/actions/runs/44962373013) all succeeded. QA: 142 frontend + 622 domain tests, strict shared-domain TypeScript, lint 32 warnings/0 errors, production build and audit 0 vulnerabilities.
- Test site: https://taylan789.github.io/MobilyaCAD/ — deployment confirmed. Local tests were not run in this runtime; exact-SHA Actions are the evidence.
- Next: DOM-101 adversarial CSV quoting/record boundaries; DOM-102 legacy format compatibility; INT-001 remains frontend-owned.


## 22 Kasım 2026 00:15 TRT — DOM-097 VERIFIED

- Fractional hardware quantity and labor/operation tariff revisions reconcile rounded line/category/grand totals over r1→r3; exact JSON v2/CSV v3 round-trip is covered.
- DOM-097 code/test commit: [56e00eef](https://github.com/Taylan789/MobilyaCAD/commit/56e00eefa5d8a29a77362bea10345a3b31586745). Current exact-SHA CI [#44948272866](https://github.com/Taylan789/MobilyaCAD/actions/runs/44948272866), QA [#44948272895](https://github.com/Taylan789/MobilyaCAD/actions/runs/44948272895), and Pages [#44948272855](https://github.com/Taylan789/MobilyaCAD/actions/runs/44948272855) succeeded.
- This verification was superseded by the DOM-098 exact-SHA run; no frontend, adapter/performance-owned files or CNC output changed.

## 22 Kasım 2026 00:15 TRT — DOM-098 VERIFIED

- **Code/test:** [feature commit 88bb19f](https://github.com/Taylan789/MobilyaCAD/commit/88bb19f441349563fb7c23fd858a2ba0df490755); [fixture correction 2ed95db](https://github.com/Taylan789/MobilyaCAD/commit/2ed95db6639a1f9bdb70cb95c5f9e156f6136e2e). Changes limited to `domain/production/projectQuoteRevisionComparisonFile.ts` and its test.
- JSON comparison imports reject payloads above 1 MiB UTF-8 before parsing, and line-change arrays above 2,000 before mapping. Serializer applies the same line cap and byte limit; all failures return null JSON/file/comparison rather than partial data. Tests cover multibyte UTF-8, 2,001 rows and 2,000 long lines.
- Exact-SHA CI [#44950880826](https://github.com/Taylan789/MobilyaCAD/actions/runs/44950880826), QA [#44950880888](https://github.com/Taylan789/MobilyaCAD/actions/runs/44950880888), Pages [#44950880938](https://github.com/Taylan789/MobilyaCAD/actions/runs/44950880938) all succeeded: **142 frontend + 620 domain tests**, strict domain TS, lint 32 warnings/0 errors, production build and audit 0 vulnerabilities.
- **Test site:** https://taylan789.github.io/MobilyaCAD/ (exact-SHA Pages deployment succeeded).
- Initial QA #44950816716 failed on a syntax typo in the multibyte fixture; corrected in 2ed95db and final QA passed. No tests weakened.
- **Next:** DOM-099 bounded comparison CSV import; DOM-100 cross-format JSON/CSV integrity tests. INT-001 remains frontend-owned; INT-002/PERF-001 specialist-owned and no active specialist PR found.


## 21 Kasım 2026 21:14 TRT — DOM-095 VERIFIED

- **Test commit:** [9258473e](https://github.com/Taylan789/MobilyaCAD/commit/9258473ebe4521ee1df5143c8215e1ab4772fb0f); only domain/production/projectQuoteRevision.test.mjs changed for the feature slice.
- **Coverage:** r1→r3 skips the middle r2, compares a 1.25 m² material line reduced 1000→800 minor units plus a 0.5 m² material addition at 600, hardware 250→300 with quantity 2, labor 200→250, operation removal (400), waste reduction 300→100, and unchanged profit.
- **Reconciliation:** material +50, hardware +100, labor +50, operation −400, waste −200, profit 0; grand total −400. Added/removed/changed counts 1/1/4. Part provenance and exact JSON v2 / CSV v3 round-trip are asserted.
- **Exact-SHA Actions:** CI [#44934335237](https://github.com/Taylan789/MobilyaCAD/actions/runs/44934335237), QA [#44934335265](https://github.com/Taylan789/MobilyaCAD/actions/runs/44934335265), and Pages [#44934335205](https://github.com/Taylan789/MobilyaCAD/actions/runs/44934335205) succeeded. QA: **142 frontend + 614 domain tests**, strict domain TS, lint 32 warnings/0 errors, production build, audit 0 vulnerabilities.
- **Test site:** https://taylan789.github.io/MobilyaCAD/; exact-SHA deployment succeeded. No frontend, production engine or CNC output changed.
- **Incident/recovery:** first Git tree commit [aca859e8](https://github.com/Taylan789/MobilyaCAD/commit/aca859e88ba6071c474001f2a0f04512811f6357) omitted the base tree. Immediate restoration commit [c97986a8](https://github.com/Taylan789/MobilyaCAD/commit/c97986a88bda5c9afac200ce382143795049396e) restored all **253 tree entries and 4 workflows**; no history rewrite was used. That restoration SHA's QA exposed invalid quote-adjustment categories, fixed in 9258473e; final exact-SHA CI/QA/Pages are green.
- **AI Developer:** [run #44934045185](https://github.com/Taylan789/MobilyaCAD/actions/runs/44934045185) failed with “Unsupported event type: push”; previous run [#44924539196](https://github.com/Taylan789/MobilyaCAD/actions/runs/44924539196) hit OpenRouter free-model daily 429. No rerun (deterministic trigger/quota); no paid retry or secret/quota changes. Integration/performance specialist job skipped.
- **Next:** DOM-096 malformed comparison JSON/CSV fail-closed tests; INT-001 adapter contract; DOM-097 fractional hardware and labor/operation revision reconciliation.

## 21 Kasım 2026 20:35 TRT — DOM-094 VERIFIED

- **Test commit:** [3235df04](https://github.com/Taylan789/MobilyaCAD/commit/3235df04df6fc0d3e7c4937590f9c3ac8dd60bb5); regression in `domain/production/projectQuoteRevision.test.mjs`. Three-revision r1→r3 test verifies fractional quantity rounding, price reduction, and intermediate r2 isolation.
- **Behavior:** 0.375 m² at 101→80 minor-unit/m² rounds line totals 38→30; a 0.5×1 minor-unit line rounds half-up to 1 while 0.4×1 rounds to 0. Comparison has exactly one changed line and material/grand deltas −8 minor units; other categories are 0. JSON v2 and CSV v3 round-trip exactly.
- CI [#44931241164](https://github.com/Taylan789/MobilyaCAD/actions/runs/44931241164), QA [#44931241180](https://github.com/Taylan789/MobilyaCAD/actions/runs/44931241180), Pages [#44931241155](https://github.com/Taylan789/MobilyaCAD/actions/runs/44931241155) all succeeded: **142 frontend + 613 domain tests**, strict domain type-check, lint 32 warnings / 0 errors, production build, production audit 0 vulnerabilities.
- **Test site:** https://taylan789.github.io/MobilyaCAD/; deployment verified. Regression-only slice; no production calculations or frontend files changed.
- **Limits:** first QA attempts exposed test fixture source-ID expectations; corrected and reverified. AI Developer [#44924539196](https://github.com/Taylan789/MobilyaCAD/actions/runs/44924539196) remains blocked by OpenRouter free-model daily HTTP 429; no paid retry or quota/secrets change. Integration/performance lane skipped. UI PRs #140 and #141 are drafts; no visible frontend redesign is included in this domain slice.
- **Next:** DOM-096 adversarial comparison JSON/CSV rejection without partial payload; INT-001 adapter contract remains shared with frontend; DOM-097 fractional hardware quantity and labor/operation revision reconciliation.

## 21 Kasım 2026 19:27 TRT — DOM-093 VERIFIED

- **Code/test commit:** [34381ae4](https://github.com/Taylan789/MobilyaCAD/commit/34381ae4231f291c2826509fa7b3369a6e3964ff); regression test in `domain/production/projectQuoteRevision.test.mjs`. Coordination and roadmap also updated.
- **Behavior:** r1→r3 ignores the intermediate r2 quantity change, isolates the one Part-scope replacement as a removed/added pair, keeps the other Part-scoped line unchanged, and reconciles material/grand totals to 0. JSON v2 and CSV v3 round-trip exactly.
- Exact-SHA CI [#44925107973](https://github.com/Taylan789/MobilyaCAD/actions/runs/44925107973), QA [#44925108135](https://github.com/Taylan789/MobilyaCAD/actions/runs/44925108135), and Pages [#44925107985](https://github.com/Taylan789/MobilyaCAD/actions/runs/44925107985) succeeded. QA: **142 frontend + 612 domain tests**, DOM-093 passed, strict domain TypeScript, lint **32 warnings / 0 errors**, production build, audit **0 vulnerabilities**.
- **Test site:** https://taylan789.github.io/MobilyaCAD/; deployment run verified. Local tests were not run in this runtime; remote Actions are the verification source.
- **Limits:** no frontend/runtime calculation changes. AI Developer [#44924539196](https://github.com/Taylan789/MobilyaCAD/actions/runs/44924539196) failed on OpenRouter free-model daily 429; no paid retry, quota/secrets change. Integration/performance job skipped; UI PR #139 remains draft/unmerged.
- **Next:** DOM-094 price reductions and fractional quantities with rounded line/category/grand-total reconciliation; DOM-095 mixed-category comparison.

## 21 Kasım 2026 22:46 TRT — DOM-096 VERIFIED

- Final code/test commit: [798e29b84731352e8249012c16e635a6a97d28f0](https://github.com/Taylan789/MobilyaCAD/commit/798e29b84731352e8249012c16e635a6a97d28f0). Changes: `domain/production/projectQuoteRevisionComparisonFile.ts`, `domain/production/projectQuoteRevisionComparisonFile.test.mjs`, `domain/production/projectQuoteRevisionComparisonCsv.test.mjs`.
- Duplicate guard rejects repeated exact line snapshots per from/to side. Repeated source identity with differing quantity/price is allowed, preserving DOM-091. Inconsistent JSON/CSV category/grand totals return blocked/null payload; valid JSON v2 and CSV v3 round-trip remains exact.
- Exact-SHA Actions: CI [#44943420344](https://github.com/Taylan789/MobilyaCAD/actions/runs/44943420344), QA [#44943420373](https://github.com/Taylan789/MobilyaCAD/actions/runs/44943420373), Pages [#44943420330](https://github.com/Taylan789/MobilyaCAD/actions/runs/44943420330) succeeded. QA: **142 frontend + 616 domain tests**, strict domain TS, production build, audit 0 vulnerabilities; lint 32 warnings / 0 errors.
- Test site verified: https://taylan789.github.io/MobilyaCAD/.
- Earlier iterations failed QA (DOM-091 repeated identity regression; duplicate-test diagnostic assertion; CSV metadata fixture). These were corrected and rerun; only final SHA is marked verified.
- AI Developer [#44934045185](https://github.com/Taylan789/MobilyaCAD/actions/runs/44934045185) failed deterministically on unsupported `push` event; no rerun or paid/quota/secrets changes. Integration/performance lane skipped; UI PRs #140/#141 remain separate frontend ownership.
- Next: DOM-097 fractional hardware + labor/operation reconciliation; INT-001 frontend/domain export contract; DOM-098 bounded comparison JSON import.

## 21 Kasım 2026 23:44 TRT — DOM-097 IMPLEMENTED, Actions verification pending

- **Code/test commit:** [56e00eef](https://github.com/Taylan789/MobilyaCAD/commit/56e00eefa5d8a29a77362bea10345a3b31586745); added regression coverage in `domain/production/projectQuoteRevision.test.mjs`.
- **Coverage:** r1→r3 comparison includes fractional hardware quantity (1.25→2.5), existing labor quantity/tariff change (1.5 h × 2,400→1.75 h × 2,800), and operation change (0.125 h × 1,010→0.5 h × 1,020); the intermediate r2 is deliberately ignored.
- **Expected reconciliation asserted:** hardware +1,000, labor +1,300, operation +384, grand total +2,684 minor currency units; line totals use the shared half-up rounding helper. Exact comparison JSON v2 and CSV v3 round-trip assertions included.
- **Files:** only `domain/production/projectQuoteRevision.test.mjs` changed for code/test; no frontend, adapter/performance-owned file, production calculation or CNC output changed.
- **Actions:** push CI/QA are configured for `dev/github-work`; this run could not retrieve the exact-SHA workflow run list, and the current combined status was empty. CI/QA therefore remain **unverified/pending**, not green. Test site https://taylan789.github.io/MobilyaCAD/ is not claimed updated; latest known verified deployment is Pages [#44943420330](https://github.com/Taylan789/MobilyaCAD/actions/runs/44943420330) on the DOM-096 SHA.
- **Next:** verify DOM-097 exact-SHA CI/QA and Pages deployment; then DOM-098 bounded comparison JSON import rejection.


## 22 Kasım 2026 01:37 TRT — DOM-099 VERIFIED

- **Code/test commit:** [24f945c0](https://github.com/Taylan789/MobilyaCAD/commit/24f945c0dd05c2653daaacdba5361460f20883b6); changed `domain/production/projectQuoteRevisionComparisonCsv.ts` and `domain/production/projectQuoteRevisionComparisonCsv.test.mjs`, plus roadmap/progress/coordination.
- CSV parser now rejects UTF-8 payloads above 1 MiB before parsing and caps records to 8 fixed rows + 2,000 line changes. CSV serializer enforces the same byte cap. v1/v2/v3 headers remain unchanged.
- Regression tests cover a multibyte input that is under the character-count limit but over the byte limit, and 2,001 line rows in a 640,024-byte fixture; rejected imports return no comparison.
- Exact-SHA CI [#44958138720](https://github.com/Taylan789/MobilyaCAD/actions/runs/44958138720), QA [#44958138801](https://github.com/Taylan789/MobilyaCAD/actions/runs/44958138801), and Pages [#44958138729](https://github.com/Taylan789/MobilyaCAD/actions/runs/44958138729) all succeeded. QA: **142 frontend + 621 domain tests**, strict domain TypeScript, lint 32 warnings/0 errors, production build, audit 0 vulnerabilities.
- **Test site:** https://taylan789.github.io/MobilyaCAD/ — Pages deployment confirmed; direct browser fetch was unavailable in this runtime.
- AI Developer [#44953172176](https://github.com/Taylan789/MobilyaCAD/actions/runs/44953172176) failed on OpenRouter free-model daily HTTP 429; integration/performance specialist job skipped and no specialist branch/PR found. No quota, paid service, or secrets changed.
- **Next:** DOM-100 cross-format JSON v2 ↔ CSV v3 integrity tests; DOM-101 adversarial CSV quoting/record boundaries; INT-001 remains frontend-owned.


## 22 Kasım 2026 13:52 TRT — DOM-109 VERIFIED

- **Commit:** [a6d34fe17bf7eddc26f2aac97373adb61e346d03](https://github.com/Taylan789/MobilyaCAD/commit/a6d34fe17bf7eddc26f2aac97373adb61e346d03). Same material catalogue ID across mixed-family Parts now must use a single normalized label; conflicting names diagnose both source furniture/Part rows and block the project without partial results.
- Compatible labels normalize Unicode compatibility, case and whitespace; the consumption summary groups them by ID and thickness, and direct summary input rejects conflicting labels.
- Files: `domain/production/projectProduction.ts`, `projectProduction.test.mjs`, new `materialIdentity.ts`, `projectMaterialSummary.ts`, `projectMaterialSummary.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. No frontend, adapter/performance-owned files, export schema or CNC output changed.
- **Exact-SHA Actions:** CI [#45014447877](https://github.com/Taylan789/MobilyaCAD/actions/runs/45014447877), QA [#45014447767](https://github.com/Taylan789/MobilyaCAD/actions/runs/45014447767), and Pages [#45014447798](https://github.com/Taylan789/MobilyaCAD/actions/runs/45014447798) succeeded. QA **150/150 frontend + 635/635 domain**, strict domain TypeScript, lint **32 warnings / 0 errors**, production build, dependency audit **0 vulnerabilities**. The Pages deploy job completed successfully.
- **Test site:** https://taylan789.github.io/MobilyaCAD/ — updated and deployment confirmed.
- AI Developer [#45004322556](https://github.com/Taylan789/MobilyaCAD/actions/runs/45004322556) failed because OpenRouter free-model daily quota returned HTTP 429; specialist lane skipped. No paid retry, quota or secrets changes.
- **Next:** DOM-110 mixed-family material summary invariants, then DOM-111 deterministic multi-error diagnostics.



## 22 Kasım 2026 16:30 TRT — DOM-111 VERIFIED

- **Code commit:** [864f37d](https://github.com/Taylan789/MobilyaCAD/commit/864f37d2523b71bf360f9b3e1d62410d9f4345a2). Material-ID groups now gather all Parts, use deterministic normalized-label representatives, narrow materialId for strict TypeScript, and block every furniture source sharing a conflicting catalogue ID. Diagnostic messages also list the full sorted affected furniture IDs, including label peers; project result remains null (no partial Parts).
- **Exact-SHA verification:** CI [#45027201001](https://github.com/Taylan789/MobilyaCAD/actions/runs/45027201001) passed; QA [#45027201043](https://github.com/Taylan789/MobilyaCAD/actions/runs/45027201043) passed **150/150 frontend + 637/637 domain**, strict TypeScript, lint **32 warnings / 0 errors**, production build, audit **0 vulnerabilities**. Pages [#45027200963](https://github.com/Taylan789/MobilyaCAD/actions/runs/45027200963) deployed successfully.
- **Test site updated:** https://taylan789.github.io/MobilyaCAD/ — deployment run success confirmed. No CNC output/schema/frontend files changed.
- Prior failed runs were investigated and corrected: [CI #45021592403](https://github.com/Taylan789/MobilyaCAD/actions/runs/45021592403), [QA #45021592322](https://github.com/Taylan789/MobilyaCAD/actions/runs/45021592322); intermediate QA [#45027062707](https://github.com/Taylan789/MobilyaCAD/actions/runs/45027062707) identified message completeness, fixed without weakening tests.
- AI Developer latest known run [#45004322556](https://github.com/Taylan789/MobilyaCAD/actions/runs/45004322556) failed on OpenRouter free-model daily HTTP 429; no paid retry, quota/secret changes or rerun. No integration/performance branch found. Frontend PR [#155](https://github.com/Taylan789/MobilyaCAD/pull/155) remains draft/unmerged, so the full redesign is not deployed.
- **Next:** DOM-112 additive structured material conflict provenance (catalog ID + all source furniture/Part IDs), retaining the legacy diagnostic message contract; INT-001 frontend-owned, INT-002/PERF-001 specialist-owned.


## 22 Kasım 2026 17:22 TRT — DOM-112 IMPLEMENTED, Actions pending

- Added the optional typed `materialIdentityConflict` metadata to blocked material diagnostics: catalogue `materialId`, plus a complete deterministic list of source furniture IDs, Part IDs, and original material labels. Each blocked contributor receives the complete source set; legacy message/order and atomic failure behavior are preserved.
- Regression coverage derives expected provenance from independently calculated cabinet/bookshelf/table requests, checks every source and every blocked diagnostic, and confirms table provenance remains stable when request order is reversed.
- Files: `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`. No frontend/**, adapter/performance-owned files, project JSON/CSV schema or CNC output changed.
- Final code/test commit [2cf8ff82](https://github.com/Taylan789/MobilyaCAD/commit/2cf8ff82fbae62ef8b8d7ca9bd807d2653e7ffcf) passed CI [#45032940332](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032940332) and QA [#45032940341](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032940341): **158 frontend + 637 domain tests**, strict domain TypeScript, lint **32 warnings/0 errors**, production build, dependency audit **0 vulnerabilities**. Pages [#45032940318](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032940318) deployed successfully. Local tests unavailable; exact-SHA Actions are the evidence.
- Next: DOM-113 structured provenance consumer validation and fail-closed export-readiness contract.


## 22 Kasım 2026 17:24 TRT — DOM-112 QA test correction

- Exact-SHA CI [#45032813075](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032813075) passed build/lint, but QA [#45032813113](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032813113) failed one test: the new `Array.every` assertion passed a boolean rather than a callback (TypeError: `boolean false is not a function`). **636/637 domain tests passed; this was a test harness assertion error, not a reported production behavior failure.**
- Pages [#45032813098](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032813098) failed its CI+QA gate and did not deploy.
- Corrected the assertion to a direct loop with `assert.deepEqual`; assertions are not weakened. Final code/test commit [2cf8ff82](https://github.com/Taylan789/MobilyaCAD/commit/2cf8ff82fbae62ef8b8d7ca9bd807d2653e7ffcf) passed CI [#45032940332](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032940332) and QA [#45032940341](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032940341) (**158 frontend + 637 domain tests**, strict TS, lint 32 warnings/0 errors, build, audit 0 vulnerabilities); Pages [#45032940318](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032940318) deployed successfully.


## 22 Kasım 2026 17:28 TRT — DOM-112 VERIFIED

- Final code/test SHA: [2cf8ff82](https://github.com/Taylan789/MobilyaCAD/commit/2cf8ff82fbae62ef8b8d7ca9bd807d2653e7ffcf). The test callback correction is included; no assertions were weakened.
- Exact-SHA CI [#45032940332](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032940332) and QA [#45032940341](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032940341) passed: **158 frontend + 637 domain tests**, strict domain TypeScript, lint **32 warnings/0 errors**, production build, and dependency audit **0 vulnerabilities**.
- Pages [#45032940318](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032940318) succeeded. Test site: https://taylan789.github.io/MobilyaCAD/.
- First attempt failed only because the new test assertion was not a callback; CI was successful, QA found the TypeError, and the test was corrected in the verified SHA. No frontend, adapter/performance-owned files, persistence/export schemas or CNC output changed.
- Next: DOM-113 validate structured provenance consumers and fail-closed export readiness; INT-001 remains frontend-owned, INT-002/PERF-001 specialist-owned.


## 22 Kasım 2026 18:51 TRT — DOM-113 IMPLEMENTED, Actions pending
- **Code/test:** cut-plan export diagnostics now preserve optional structured material conflict provenance. Strict consumer validation checks the material ID, exact source fields, sorted unique source Part identities, genuinely conflicting normalized labels, blocked furniture source membership, and complete source-furniture diagnostic coverage per catalog ID. Malformed/incomplete provenance blocks; no partial JSON or cut-plan result is emitted.
- **Tests:** one valid metadata-preservation regression plus malformed/out-of-order/duplicate/normalized-label/source-membership/code/unknown-field/incomplete-coverage cases. Assertions are fail-closed and retain legacy diagnostics.
- **Files:** `domain/production/projectSheetCutPlanExport.ts`, `domain/production/projectSheetCutPlanExport.test.mjs`, `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md`, `AI_COORDINATION.md`. No frontend, adapter/performance-owned files, persistence schema or CNC output changed.
- **Commit/Actions:** exact SHA and CI/QA/Pages evidence will be recorded after the initial commit completes; local execution is unavailable in this runtime.
- **Next:** DOM-114 conflict provenance coverage/order invariants; frontend structured diagnostic display remains UI-owned and specialist INT-002/PERF-001 remains isolated.


## 22 Kasım 2026 18:58 TRT — DOM-113 test-fixture correction
- Initial code commit [e19ee858](https://github.com/Taylan789/MobilyaCAD/commit/e19ee85861d43734e4acf70039213f5b8e87b9bf): CI [#45040992194](https://github.com/Taylan789/MobilyaCAD/actions/runs/45040992194) succeeded. QA [#45040992251](https://github.com/Taylan789/MobilyaCAD/actions/runs/45040992251) failed one acceptance test because the valid source list was not sorted lexically (638/639 domain tests passed); the consumer correctly blocked the malformed fixture. Pages [#45040992198](https://github.com/Taylan789/MobilyaCAD/actions/runs/45040992198) did not deploy.
- Reordered only the valid and shared malformed-case fixture sources to canonical furniture/Part order; assertions unchanged. Correction commit and exact-SHA CI/QA/Pages pending.


## 22 Kasım 2026 19:01 TRT — DOM-113 VERIFIED
- **Final code/test commit:** [b8fdbda7](https://github.com/Taylan789/MobilyaCAD/commit/b8fdbda7c1175afa766712c471ed8974c5ba369a). Added explicit narrowing of diagnostic furniture identity after the prior strict TypeScript run rejected a nullable ID in conflict-coverage accumulation; null identity now has a fail-closed regression.
- **Exact-SHA Actions:** CI [#45041353850](https://github.com/Taylan789/MobilyaCAD/actions/runs/45041353850), QA [#45041353786](https://github.com/Taylan789/MobilyaCAD/actions/runs/45041353786), and Pages [#45041353780](https://github.com/Taylan789/MobilyaCAD/actions/runs/45041353780) succeeded. QA: **162 frontend + 639 domain tests**, strict domain TypeScript, lint **32 warnings / 0 errors**, production build, and production audit **0 vulnerabilities**.
- **Test site:** https://taylan789.github.io/MobilyaCAD/ — deployment run succeeded on this SHA.
- **Correction history:** e19ee858 failed one ordered-fixture assertion; dc204108 fixed fixture ordering but strict TypeScript exposed nullable narrowing; b8fdbda7 fixed the guard. No test assertions were weakened. Local test execution unavailable in this runtime.
- **Next:** DOM-114 structured conflict provenance through nesting-batch diagnostics; UI/adapter ownership remains unchanged.


## 22 Kasım 2026 22:48 TRT — DOM-116 VERIFIED

- **Test-only commit:** [5fd1b751](https://github.com/Taylan789/MobilyaCAD/commit/5fd1b751e0b8d1c0de5ee32ababfdf92f73f00c6). `domain/production/projectSheetNestingBatches.test.mjs` verifies selected/excluded ID separation and project order, complete canonical snapshot coverage, excluded cutout metadata preservation, and batch source/material/normalized 0.1 mm thickness/per-Part quantity/total-piece consistency.
- **Exact-SHA CI:** [#45063059018](https://github.com/Taylan789/MobilyaCAD/actions/runs/45063059018) succeeded. **QA:** [#45063059051](https://github.com/Taylan789/MobilyaCAD/actions/runs/45063059051) succeeded — 165 frontend + 642 domain tests (0 failures), strict domain TypeScript, lint 32 warnings/0 errors, production build, production audit 0 vulnerabilities. **Pages:** [#45063058957](https://github.com/Taylan789/MobilyaCAD/actions/runs/45063058957) succeeded; test site updated: https://taylan789.github.io/MobilyaCAD/.
- **Files:** domain regression test, AI_COORDINATION.md, PRODUCT_ROADMAP.md and AI_PROGRESS.md. No production engine/schema, frontend, adapter/performance-owned files, CNC output or `main` changed. Local tests unavailable; Actions evidence is authoritative.
- **Known limitation:** npm install surfaced 4 moderate dependency advisories; production-only audit is clean. The excluded cutout Part remains snapshot-only, not nestable.
- **Next:** DOM-117 grouped Part quantity and aggregate total reconciliation against canonical snapshots, including safe-integer boundaries.



## 22 Kasım 2026 — DOM-117 VERIFIED

- **Code/test commit:** [492fed69](https://github.com/Taylan789/MobilyaCAD/commit/492fed69afe459e436e2ba603968da3ed088d187). Added two nesting-batch regressions: grouped Part quantity/material/normalized-thickness reconciliation from the canonical snapshot, and exact `Number.MAX_SAFE_INTEGER` acceptance versus overflow atomic blocking (no partial result/snapshot).
- **Exact-SHA Actions:** CI [#45066750467](https://github.com/Taylan789/MobilyaCAD/actions/runs/45066750467) and QA [#45066750708](https://github.com/Taylan789/MobilyaCAD/actions/runs/45066750708) passed. QA: **165 frontend + 644 domain tests (0 failures)**, strict domain TypeScript, lint **32 warnings / 0 errors**, production build, production dependency audit **0 vulnerabilities**.
- **Test site:** Pages [#45066750453](https://github.com/Taylan789/MobilyaCAD/actions/runs/45066750453) succeeded and deployed to https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** Local tests unavailable; GitHub Actions is authoritative. npm install reports 4 moderate dependency advisories (production audit is clean). The production bundle remains oversized (1.687 MB minified JS / 472.29 KB gzip; Vite >500 kB warning). AI Developer run [#45045107407](https://github.com/Taylan789/MobilyaCAD/actions/runs/45045107407) failed due OpenRouter free-model daily 429; no rerun on stale SHA and no paid fallback. Integration/performance job is disabled; no specialist branch/PR verified.
- **Scope:** test file and project records only; no production calculation source, frontend, adapter/performance-owned files, project schema, CNC output or `main`.
- **Next:** DOM-118 deterministic stock-sheet group/order diagnostics; DOM-119 ready batch → cut-plan source coverage and atomic reconciliation; INT-001 UI-owned, INT-002/PERF-001 specialist-owned.

## 23 Kasım 2026 00:35 TRT — DOM-118 VERIFIED

- **Code/test commit:** [d081696ce27d6ad9f9a52604a3c47ef2a8ad4700](https://github.com/Taylan789/MobilyaCAD/commit/d081696ce27d6ad9f9a52604a3c47ef2a8ad4700). Stock-definition reversal preserves ready batch payload/group order; missing and unused diagnostics sort canonically by material ID and numeric normalized thickness; duplicate normalized groups block with order-invariant diagnostics.
- **Tests:** exact-SHA QA passed **169 frontend + 647 domain tests (0 failures)**. CI [#45072743130](https://github.com/Taylan789/MobilyaCAD/actions/runs/45072743130) and QA [#45072741019](https://github.com/Taylan789/MobilyaCAD/actions/runs/45072741019) passed; strict domain TypeScript, lint, production build, production audit **0 vulnerabilities**. Pages [#45072740981](https://github.com/Taylan789/MobilyaCAD/actions/runs/45072740981) deployed successfully.
- **Test site:** https://taylan789.github.io/MobilyaCAD/ — Pages deployment verified for the code/test SHA.
- **Files:** domain/production/projectSheetNestingBatches.ts, domain/production/projectSheetNestingBatches.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. No frontend/**, adapter/performance-owned files, schema, CNC output or main changed.
- **Known limits:** local tests unavailable; GitHub Actions is authoritative. npm install reports 4 moderate advisories, while the production dependency audit is clean. Existing bundle warning remains (1.687 MB JS / 472.30 KB gzip).
- **Next:** DOM-119 ready batch → cut-plan source coverage and atomic reconciliation; INT-001 frontend-owned, INT-002/PERF-001 specialist-owned.

## 23 Kasım 2026 01:48 TRT — DOM-119 (verification pending)

- **Slice:** Added a mixed-material project cut-plan regression that reconciles each group to its nesting batch and canonical Part snapshot, preserves material/measure/grain/quantity, verifies physical piece numbers 1..quantity exactly once, checks group/layout totals, and keeps excluded Parts snapshot-only.
- **Files:** `domain/production/projectSheetCutPlan.test.mjs`, `PRODUCT_ROADMAP.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`.
- **Commit:** pending; exact-SHA CI, QA, production build, audit and Pages are not yet observed.
- **Known limits:** test-only slice; no production code or frontend change. Local tests unavailable; GitHub Actions is authoritative.
- **Next:** DOM-120 project cut-plan area-summary reconciliation; DOM-121 edge-band/material summary provenance; DOM-122 priced-consumption/quote total reconciliation.
- **AI Developer:** run [#45075174069](https://github.com/Taylan789/MobilyaCAD/actions/runs/45075174069) failed on OpenRouter free-model daily 429. The reset is scheduled for 23 Nov 2026 03:00 TRT; do not rerun before reset. No paid fallback or quota/secrets changes.
- **Test site:** latest verified deployment remains [#45074176186](https://github.com/Taylan789/MobilyaCAD/actions/runs/45074176186) for previous SHA; new deployment is pending. URL: https://taylan789.github.io/MobilyaCAD/.

## 23 Kasım 2026 01:55 TRT — DOM-119 QA correction

- **Initial verification:** CI [#45079989113](https://github.com/Taylan789/MobilyaCAD/actions/runs/45079989113) passed. QA [#45079989219](https://github.com/Taylan789/MobilyaCAD/actions/runs/45079989219) failed in the shared domain tests: 647 passed, 1 failed; the new test referenced `validateProjectPartSnapshot` without importing it.
- **Correction:** added the missing test import. No production behavior was changed. The first Pages run [#45079989158](https://github.com/Taylan789/MobilyaCAD/actions/runs/45079989158) was still waiting for exact-SHA QA and is expected to be superseded by the corrected commit's deployment workflow.
- **Correction commit:** pending SHA; new exact-SHA CI/QA/Pages runs are pending.

## 23 Kasım 2026 02:05 TRT — DOM-119 VERIFIED

- **Code/test:** [e778a992](https://github.com/Taylan789/MobilyaCAD/commit/e778a992b068cc6cd21b7a992427b033b8d31947). Added validator import after first QA caught it; no production behavior changed.
- **Exact-SHA Actions:** CI [#45080100519](https://github.com/Taylan789/MobilyaCAD/actions/runs/45080100519) and QA [#45080100502](https://github.com/Taylan789/MobilyaCAD/actions/runs/45080100502) succeeded. QA: **172 frontend + 648 domain tests, 0 failures**, strict domain TypeScript, lint **32 warnings / 0 errors**, production build, audit **0 vulnerabilities**.
- **Pages:** [#45080100538](https://github.com/Taylan789/MobilyaCAD/actions/runs/45080100538) succeeded; test site deployed: https://taylan789.github.io/MobilyaCAD/.
- **Scope:** test only, plus product/coordination records. No production source, frontend, adapter/performance-owned files, schema, CNC output, or `main` changed.
- **Known limitations:** bundle remains 1.687 MB JS / 472.42 KB gzip (Vite warning); npm install reports 4 moderate advisories, production audit remains clean. Local test execution unavailable; Actions evidence is authoritative.
- **AI Developer:** [#45075174069](https://github.com/Taylan789/MobilyaCAD/actions/runs/45075174069) failed with OpenRouter free-model daily 429; specialist integration/performance job skipped. No rerun before the documented 03:00 TRT reset, no paid fallback, quota or secrets changes.
- **Next:** DOM-120 area-summary reconciliation, then DOM-121 edge-band/material summary provenance, DOM-122 priced-consumption/quote totals. INT-001 frontend-owned, INT-002/PERF-001 specialist-owned; QA-003 blocked.

## 23 Kasım 2026 02:23 TRT — DOM-120 VERIFIED

- **Slice:** Test-only cross-consumer reconciliation for project cut-plan area summaries. Independent geometry arithmetic verifies each group's per-sheet gross/trim/usable/placed/unoccupied areas and occupancy, then reconciles mixed-stock project sums and weighted occupancy. The plywood fixture requires multiple sheets; MDF uses nonzero trim.
- **Code/test commit:** [31ca52de](https://github.com/Taylan789/MobilyaCAD/commit/31ca52de6334d4f36b0b37e7594d20affde91c16); test file `domain/production/projectSheetCutPlanAreaSummary.test.mjs`.
- **Exact-SHA Actions:** CI [#45083257996](https://github.com/Taylan789/MobilyaCAD/actions/runs/45083257996) and QA [#45083257987](https://github.com/Taylan789/MobilyaCAD/actions/runs/45083257987) succeeded. QA: **172 frontend + 649 domain tests**, strict domain TypeScript, lint **32 warnings / 0 errors**, production build, audit **0 vulnerabilities**.
- **Pages:** [#45083257991](https://github.com/Taylan789/MobilyaCAD/actions/runs/45083257991) deployed successfully to https://taylan789.github.io/MobilyaCAD/.
- **Scope:** test and coordination/roadmap only; no frontend, production algorithm, schema, export adapter, machine-specific output or `main` changed. Local tests unavailable; GitHub Actions is authoritative.
- **Known blockers:** AI Developer run [#45075174069](https://github.com/Taylan789/MobilyaCAD/actions/runs/45075174069) failed with OpenRouter free-model daily 429; exact logs confirm quota exhaustion. The recorded reset is 03:00 TRT. No rerun before reset or paid fallback.
- **Next:** DOM-121 edge-band/material summary provenance across mixed-family snapshots; DOM-122 priced-consumption/quote reconciliation. INT-001 frontend-owned; INT-002/PERF-001 specialist-owned; QA-003 remains blocked.

## 23 Kasım 2026 03:46 TRT — DOM-121 VERIFIED

- **Slice:** mixed-family material and edge-band summaries reconciled their Part/furniture provenance, material grouping, quantities, directional edge assignments and unit conversions against canonical Part snapshots; reversed source Part/furniture order leaves both summaries identical.
- **Code/test commit:** [96f122d8](https://github.com/Taylan789/MobilyaCAD/commit/96f122d8be2fbeedcb8d3b11df7aea0d713cdc50); test file `domain/production/projectEdgeBandingConsumption.test.mjs`.
- **Exact-SHA Actions:** CI [#45090552662](https://github.com/Taylan789/MobilyaCAD/actions/runs/45090552662) and QA [#45090552670](https://github.com/Taylan789/MobilyaCAD/actions/runs/45090552670) succeeded. QA: **172 frontend + 650 domain tests, 0 failures**, strict shared-domain TypeScript, lint **32 warnings / 0 errors**, production build and production audit **0 vulnerabilities**.
- **Pages:** [#45090552717](https://github.com/Taylan789/MobilyaCAD/actions/runs/45090552717) succeeded; test site deployed to https://taylan789.github.io/MobilyaCAD/.
- **Scope:** test-only plus coordination/roadmap records; no production algorithm, frontend, adapter/performance-owned files, schema, CNC output or `main` changed. Local tests unavailable; Actions is authoritative.
- **Known blockers:** INT-001 remains frontend-owned; INT-002/PERF-001 specialist-owned; QA-003 is blocked until integration evidence. AI Developer run [#45075174069](https://github.com/Taylan789/MobilyaCAD/actions/runs/45075174069) failed with OpenRouter free daily 429; logs confirm quota exhaustion. Reset passed; a safe failed-job rerun is considered after this docs update. No paid fallback or quota/secrets changes.
- **Next:** DOM-122 reconcile priced-consumption and quote totals against source pricing/labor-operation rows.

## 23 Kasım 2026 04:48 TRT — DOM-122 (VERIFIED)

- **Slice:** Mixed quote regression reconciles material, hardware BOM, directional edge-band, labor, operation, explicit waste and profit; independent source quantities, pricing/source references, per-line rounded totals, all seven quote source mappings, category totals and grand total.
- **Code/test commit:** [467627bd](https://github.com/Taylan789/MobilyaCAD/commit/467627bd1ca85e5d70ed21c451a6cecfbd1633ce); test `domain/production/projectQuoteSummary.test.mjs`.
- **Exact-SHA Actions:** CI [#45097364302](https://github.com/Taylan789/MobilyaCAD/actions/runs/45097364302) and QA [#45097364273](https://github.com/Taylan789/MobilyaCAD/actions/runs/45097364273) passed. QA: **175 frontend + 651 domain tests, 0 failures**, strict shared-domain TypeScript, lint **32 warnings / 0 errors**, production build and production audit **0 vulnerabilities**.
- **Pages:** [#45097364279](https://github.com/Taylan789/MobilyaCAD/actions/runs/45097364279) succeeded; test site deployed: https://taylan789.github.io/MobilyaCAD/.
- **Scope:** test/documentation only; no production algorithm, frontend, specialist-owned adapter/performance files, project schema, CNC output or main branch changed. Local test execution unavailable; GitHub Actions is authoritative.
- **Known blockers:** AI Developer [#45091325066](https://github.com/Taylan789/MobilyaCAD/actions/runs/45091325066) still failed on OpenRouter free daily 429; reset is 24 Nov 2026 03:00 TRT. Integration/performance job skipped and no specialist branch/PR found. No paid fallback or quota/secrets changes.
- **Next:** DOM-123 preserve hardware BOM furniture/source references in priced-consumption and quote provenance.


## 23 Kasım 2026 05:23 TRT — DOM-123 VERIFIED

- **Slice:** additive `lineHardwareSources` maps each priced hardware cost line to hardware ID, original unit, sorted furniture IDs and optional sorted BOM references. BOM references stay separate from price-list `sourceReference`; no hardware-to-Part IDs are fabricated.
- **Regression:** two furniture IDs, multiple hardware/unit groups, repeated BOM references, source-reference-free rows, cost-line IDs/quantities/units/prices, input immutability, reversed BOM/furniture order invariance, and incomplete-pricing no-partial-mapping behavior.
- **Code/test commit:** [2362065f](https://github.com/Taylan789/MobilyaCAD/commit/2362065f73426adce64cade856d4e4fb180c39fc); test `domain/production/projectHardwarePricedSource.test.mjs`.
- **Exact-SHA Actions:** CI [#45099919245](https://github.com/Taylan789/MobilyaCAD/actions/runs/45099919245) and QA [#45099919275](https://github.com/Taylan789/MobilyaCAD/actions/runs/45099919275) successful. QA: **175 frontend + 653 domain tests, 0 failures**, strict shared-domain TypeScript, lint **32 warnings / 0 errors**, production build, production audit **0 vulnerabilities**. Full install reports 4 moderate dependency findings.
- **Pages:** [#45099919290](https://github.com/Taylan789/MobilyaCAD/actions/runs/45099919290) successful and deployed to https://taylan789.github.io/MobilyaCAD/.
- **Scope:** domain priced-consumption API/test + docs; no frontend, quote source/snapshot/CSV schema, CNC output, price defaults, adapter/performance files or `main` changed. Local Node syntax check passed; full test execution was Actions-only.
- **Known blockers:** AI Developer [#45091325066](https://github.com/Taylan789/MobilyaCAD/actions/runs/45091325066) failed with OpenRouter free-model daily 429; reset is 24 Nov 2026 03:00 TRT. No rerun before reset; no paid fallback/secrets changes. Integration/performance job skipped; no specialist branch/PR found; QA-003 remains blocked. UI PR [#166](https://github.com/Taylan789/MobilyaCAD/pull/166) is still draft and not deployed.
- **Next:** DOM-126 quote revision/snapshot hardware-provenance coverage and cross-consumer reconciliation.


## 23 Kasım 2026 07:28 TRT — DOM-124 VERIFIED

- Combined quote `lineSources` now carry hardware BOM identity (`hardwareId`), original unit, sorted furniture IDs and optional BOM source references in dedicated fields; the price-list `sourceReference` remains on the priced cost line and is never conflated with BOM references.
- Fail-closed coverage checks require exactly one source map for every priced hardware line; no hardware Part IDs are fabricated. The mixed two-furniture regression covers repeated/unsorted BOM references, input immutability and reversed-input invariance.
- **Code/test commit:** [2621c51c](https://github.com/Taylan789/MobilyaCAD/commit/2621c51cfc507627f5b5b929f7a71e0995d38449).
- **Exact-SHA CI:** [#45111962178](https://github.com/Taylan789/MobilyaCAD/actions/runs/45111962178) successful; build and lint jobs passed.
- **Exact-SHA QA:** [#45111961982](https://github.com/Taylan789/MobilyaCAD/actions/runs/45111961982) successful — **175 frontend + 654 domain tests, 0 failures**, strict shared-domain TypeScript, lint **32 warnings / 0 errors**, production build and production audit **0 vulnerabilities**.
- **Pages:** [#45111961983](https://github.com/Taylan789/MobilyaCAD/actions/runs/45111961983) successful; test site deployed: https://taylan789.github.io/MobilyaCAD/.
- **Scope:** quote domain source/test + roadmap/progress/coordination/domain contract; no frontend, adapter/performance-owned files, quote JSON/CSV validator, CNC output or `main` changed. Local full suite unavailable; Actions is authoritative.
- **Compatibility (DOM-125 verified):** quote JSON/CSV v1 preserves hardware provenance with strict validation and legacy CSV header support.
- AI Developer [#45091325066](https://github.com/Taylan789/MobilyaCAD/actions/runs/45091325066) logs confirm OpenRouter free-model daily quota HTTP 429; reset is 24 Nov 2026 03:00 TRT. No rerun before reset; specialist job skipped and no integration/performance branch or PR verified.
- Next: DOM-126 quote revision/snapshot hardware-provenance coverage and cross-consumer reconciliation.


## 23 Kasım 2026 08:27 TRT — DOM-125 IMPLEMENTED
- Quote-summary JSON v1 strict validator now preserves optional hardware BOM fields (hardware ID, unit, sorted furniture IDs, optional sorted source references) only on production-consumption hardware cost lines; partial metadata fails closed. Legacy JSON without these fields remains valid.
- Quote-summary CSV v1 adds four trailing columns and parses legacy v1 headers by normalizing missing columns to blanks; no provenance is invented. Added round-trip and negative/legacy compatibility tests.
- Files: `domain/production/projectQuoteSummaryFile.ts`, `projectQuoteSummaryFile.test.mjs`, `projectQuoteSummaryCsv.ts`, `projectQuoteSummaryCsv.test.mjs`, `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md`, `AI_COORDINATION.md`. No frontend, specialist-owned adapter/performance files, machine output or `main` changed.
- Local full suite unavailable; GitHub Actions is authoritative. AI Developer last run [#45091325066](https://github.com/Taylan789/MobilyaCAD/actions/runs/45091325066) failed due OpenRouter free daily quota 429; specialist job skipped, no separate integration/performance branch/PR verified.
- Next: DOM-126 quote revision/snapshot hardware-provenance coverage and cross-consumer reconciliation.


## 23 Kasım 2026 08:30 TRT — DOM-125 QA regresyon düzeltmesi
- Exact-SHA QA [#45118632745](https://github.com/Taylan789/MobilyaCAD/actions/runs/45118632745) initially failed only because the new CSV assertion had a missing quote; no tests were weakened. The assertion was corrected in [332299f](https://github.com/Taylan789/MobilyaCAD/commit/332299fbb852d690031d376fe82a9f390436c55e).


## 23 Kasım 2026 08:36 TRT — DOM-125 doğrulandı
- Feature commit: [6025de0](https://github.com/Taylan789/MobilyaCAD/commit/6025de0a9e5612ff7ac67deab45a6df10a94b456); CSV test assertion correction: [332299f](https://github.com/Taylan789/MobilyaCAD/commit/332299fbb852d690031d376fe82a9f390436c55e). This entry's code SHA was 332299f; current branch includes documentation-only follow-ups.
- Exact-SHA CI [#45118738218](https://github.com/Taylan789/MobilyaCAD/actions/runs/45118738218) successful (production build + lint); QA [#45118738120](https://github.com/Taylan789/MobilyaCAD/actions/runs/45118738120) successful — 175 frontend + 658 domain tests, strict domain TypeScript, lint 32 warnings/0 errors, production build, production audit 0 vulnerabilities.
- Pages deployment [#45118738144](https://github.com/Taylan789/MobilyaCAD/actions/runs/45118738144) successful: https://taylan789.github.io/MobilyaCAD/. This domain-only slice updates the deployed build but makes no visible frontend redesign; UI-agent PRs remain separate and unmerged.
- Initial QA failure was a typo in the new CSV test assertion; corrected without weakening coverage. No local tests run (repository checkout/network unavailable).
- Next: DOM-126 quote revision/snapshot hardware-provenance coverage and cross-consumer reconciliation.


## 23 Kasım 2026 08:38 TRT — Roadmap/contract consistency cleanup
- Verified DOM-125 links/status and next task DOM-126 are synchronized; stale DOM-124/125 “next” wording removed. Contract separates DOM-124 and DOM-125 exact-SHA evidence correctly.
- Documentation-only commit [0a5082f](https://github.com/Taylan789/MobilyaCAD/commit/0a5082f9efc4ca81d2cc5aee97ce842428ff0072) passed CI #45119088992, QA #45119089072 and Pages #45119089128. Final cleanup [7326aea](https://github.com/Taylan789/MobilyaCAD/commit/7326aea5e4e25e3b4eb8e460bf8796a71a5fb218) passed CI #45119292180, QA #45119292188 and Pages #45119292242.


## 23 Kasım 2026 08:42 TRT — Final SHA and documentation verification
- Current checked branch head before this record: [7326aea](https://github.com/Taylan789/MobilyaCAD/commit/7326aea5e4e25e3b4eb8e460bf8796a71a5fb218). Feature [6025de0](https://github.com/Taylan789/MobilyaCAD/commit/6025de0a9e5612ff7ac67deab45a6df10a94b456) and CSV test correction [332299f](https://github.com/Taylan789/MobilyaCAD/commit/332299fbb852d690031d376fe82a9f390436c55e) are verified by exact-SHA CI/QA/Pages #45118738218 / #45118738120 / #45118738144.
- Latest docs cleanup [7326aea](https://github.com/Taylan789/MobilyaCAD/commit/7326aea5e4e25e3b4eb8e460bf8796a71a5fb218) passed exact-SHA CI #45119292180, QA #45119292188 and Pages #45119292242. QA: 175 frontend + 658 domain tests, strict TypeScript, production build, lint 32 warnings/0 errors, production audit 0 vulnerabilities.
- No local test run; no manual test requested. UI agent PRs remain separate; domain-only deployment does not claim visible UI redesign.
- AI Developer #45091325066 remains blocked by OpenRouter free-model quota HTTP 429; specialist integration/performance job/PR not found. Next DOM-126.


## 23 Kasım 2026 10:38 TRT — DOM-126a verified
- Code/test commit: [53c72cbd](https://github.com/Taylan789/MobilyaCAD/commit/53c72cbdf8e04c9df46d2ab13b7d499fe7fae5b4); changed domain/production/projectQuoteRevision.ts, new projectQuoteRevisionHardwareProvenance.test.mjs, production-domain contract, roadmap, progress and coordination.
- Quote revisions now accept DOM-125 hardware BOM fields with strict all-or-nothing identity/unit/furniture validation; units reconcile to the cost line, optional BOM refs remain sorted, and misplaced metadata blocks.
- CI: [#45132439080](https://github.com/Taylan789/MobilyaCAD/actions/runs/45132439080) successful. QA: [#45132439155](https://github.com/Taylan789/MobilyaCAD/actions/runs/45132439155) successful — 175 frontend + 660 domain tests, 0 failures; strict domain TypeScript, lint 32 warnings/0 errors, production build, production dependency audit 0 vulnerabilities.
- Pages: [#45132439031](https://github.com/Taylan789/MobilyaCAD/actions/runs/45132439031) successful; test site deployed: https://taylan789.github.io/MobilyaCAD/.
- Known gap: revision comparison snapshots/JSON/CSV still do not expose hardware BOM metadata; next DOM-126b. Local tests unavailable (no checkout mounted); exact-SHA Actions is authoritative. AI Developer [#45091325066](https://github.com/Taylan789/MobilyaCAD/actions/runs/45091325066) failed on OpenRouter free-model quota 429; specialist job skipped and no specialist branch/PR verified. No paid fallback/quota/secrets changes.


## 23 Kasım 2026 11:47 TRT — DOM-126b VERIFIED
- **Commit:** [ec937609](https://github.com/Taylan789/MobilyaCAD/commit/ec9376091721bee90605caf292b5e88af3f2748d). Revision comparison line snapshots preserve hardware BOM identity, unit, furniture IDs and BOM source references; BOM-source-only changes now appear as line-level changes without monetary delta.
- **Test:** added an actual two-revision regression changing BOM source references only; validates line comparison, unchanged hardware category/grand totals and exact sorted provenance. **Actions:** CI [#45144318230](https://github.com/Taylan789/MobilyaCAD/actions/runs/45144318230), QA [#45144317923](https://github.com/Taylan789/MobilyaCAD/actions/runs/45144317923) succeeded; 661 domain tests, strict TypeScript, lint 32 warnings/0 errors, build and audit 0 vulnerabilities.
- **Test site:** Pages deployment [#45144317913](https://github.com/Taylan789/MobilyaCAD/actions/runs/45144317913) succeeded at https://taylan789.github.io/MobilyaCAD/ for this exact SHA.
- **Known limits:** comparison JSON/CSV hardware fields are not yet implemented; no local checkout/manual test, CNC/machine output, UI, integration/performance-owned files or `main` changes. AI Developer run [#45091325066](https://github.com/Taylan789/MobilyaCAD/actions/runs/45091325066) remains quota-blocked (OpenRouter free-model daily 429); specialist integration/performance evidence is not present.
- **Next:** DOM-126c comparison JSON v3, then DOM-126d CSV v4 and DOM-127 traceability review.


## 23 Kasım 2026 12:23 TRT — DOM-126c JSON v3 VERIFIED

- Comparison JSON emits v3 only when hardware BOM metadata is present; legacy no-BOM exports remain v2. v1/v2 imports stay supported; BOM identity/unit/furniture/source metadata is strict and restricted to production-consumption hardware lines.
- Tests cover BOM round-trip and source-only changes without monetary delta, partial/misplaced/wrong-unit/non-hardware/empty or unsorted metadata rejection, and legacy v1/v2 readers. No CSV adapter or frontend files changed.
- Code/test commit: [8af748584c5f301b38a5ee6daff783b49c69ded4](https://github.com/Taylan789/MobilyaCAD/commit/8af748584c5f301b38a5ee6daff783b49c69ded4). CI [#45148425243](https://github.com/Taylan789/MobilyaCAD/actions/runs/45148425243) succeeded; QA [#45148425227](https://github.com/Taylan789/MobilyaCAD/actions/runs/45148425227) passed: 178 frontend + 664 domain tests, strict domain TypeScript, production build, lint 32 warnings/0 errors, production audit 0 vulnerabilities. Pages [#45148425478](https://github.com/Taylan789/MobilyaCAD/actions/runs/45148425478) deployed to https://taylan789.github.io/MobilyaCAD/.
- AI Developer attempt 3 [#45091325066](https://github.com/Taylan789/MobilyaCAD/actions/runs/45091325066) failed again; its job-log endpoint returned 404/BlobNotFound, so no new error detail was available. The run did not move branch HEAD. Integration/performance specialist job was skipped; no integration-performance PR is open. UI agent PRs remain separate and unmerged; frontend files were not changed here.
- Local tests could not be run because the repository is not mounted in this runtime; exact-SHA Actions are authoritative.
- Next: DOM-126d comparison CSV v4 BOM columns and v1/v2/v3 compatibility, then DOM-127 traceability boundary review.


## 23 Kasım 2026 13:08 TRT — DOM-126d CSV v4 implementation (verification pending)
- Comparison CSV v4 adds paired hardware BOM ID/unit/furniture/source-reference columns; v1/v2/v3 readers remain strict and compatible. Tests added for hardware metadata round-trip, partial/unsorted rejection, JSON v3 cross-format preservation and legacy v3 compatibility.
- Code/test commit: pending creation. Exact-SHA CI, QA and Pages results pending. Local test execution unavailable because the runtime could not resolve GitHub for a read-only clone.
- Frontend files, machine-specific output, integration/performance-owned adapters and `main` remain untouched. Next: DOM-127 hardware traceability boundary.


## 23 Kasım 2026 13:08 TRT — DOM-126d verification correction
- Commit `6a6f2c6c7d79bdf94505a3aa553ac0add313eeb1` added CSV v4 implementation and regression tests.
- CI build/lint: **success** (run 45156744492). QA shared-domain suite: **failure** (run 45156744371): 656/666 pass; ten tests expected CSV version 3 but current serializer is version 4. New DOM-126d hardware-BOM test itself passed.
- Pages build started but is gated by QA; deployment is not verified. Fixing the ten stale version assertions and the DOM-084 test title now.


## 23 Kasım 2026 13:08 TRT — DOM-126d verified delivery
- Code/test commit: `6a6f2c6c7d79bdf94505a3aa553ac0add313eeb1`. QA initially caught ten stale shared-domain assertions expecting CSV v3; tests were corrected to v4 without weakening behavior.
- Fix/test/docs commit: `32e15e753f02c3d43d2be2eb660c31d1154e840b`. CI **success** (run 45157106818). QA **success** (run 45157106928): unit 184/184 and shared-domain 666/666; type-check, lint, production build and dependency audit all passed.
- Pages deployment **success** (run 45157106790), exact SHA. Test site: https://taylan789.github.io/MobilyaCAD/ .
- Next: DOM-127 hardware BOM-to-furniture/Part traceability boundary; no UI/CNC mapping is claimed.


## 23 Kasım 2026 14:07 TRT — DOM-127a explicit hardware BOM-to-Part mapping (verified)
- Added optional `hardwareItems[].sourcePartIds`; production rejects empty/oversized, unsorted/duplicate, unknown Part IDs and cross-furniture mappings. No link is inferred when absent.
- Hardware summary aggregates explicit Part-ID union; priced-consumption and quote source metadata carry it through revision/history and comparison JSON v3/CSV v4. The grouped summary does not allocate hardware quantities per Part.
- Domain regressions added for valid/invalid mapping, summary aggregation, priced source map, standalone/project-v2 revision history, and comparison JSON/CSV round-trip.
- Code commit: `5ecbeeec9aff394782f9df866e09b1b6445827b1`; follow-up type-check fix: `4808746daa13d4bbce55ff78657098308c4f4694`. Files: projectProduction.ts/.test.mjs, projectMaterialSummary.ts/.test.mjs, projectPricedConsumption.ts/.test.mjs, projectQuoteSummary.ts, projectQuoteRevisionHardwareProvenance.test.mjs, production-domain-contract.md, PRODUCT_ROADMAP.md, AI_COORDINATION.md, AI_PROGRESS.md.
- Exact-SHA CI `45165232791` and QA `45165232778` **success** (unit/shared-domain tests, type-check, lint, build, production dependency audit); Pages build, exact-SHA gate and deploy `45165232708` **success**, URL: https://taylan789.github.io/MobilyaCAD/ . Local tests not run; Actions are the verification evidence.
- AI Developer run `45160490760` failed due OpenRouter free-model daily quota 429 (remaining 0); not rerun because quota is still exhausted. Integration/performance specialist job was skipped. Frontend files and `main` untouched. Next: DOM-127b per-BOM-row Part/quantity traceability.


## 23 Kasım 2026 15:22 TRT — DOM-127b VERIFIED
- Added `calculateProjectHardwareBomTrace`: each validated BOM row retains its own quantity/unit/reference and explicit same-furniture Part links. Linked Part snapshots expose ID/name, production quantity, material identity and mm dimensions; BOM quantity is not allocated across Parts.
- Regression coverage: grouped rows across two furniture, fractional per-row quantities, distinct Part mappings/references, unlinked rows, aggregate total/union consistency, input immutability, legacy empty projects, missing/cross-furniture links. No tests were deleted or weakened.
- Commits: feature [8d2df770](https://github.com/Taylan789/MobilyaCAD/commit/8d2df77027b19bb4c36e694207871cb481043331); corrections [7e334d77](https://github.com/Taylan789/MobilyaCAD/commit/7e334d770ec26acc44a08637cd6639cc9ee6b06b); final code [a87c46f6](https://github.com/Taylan789/MobilyaCAD/commit/a87c46f6f0ecf57eccd327004ac1ae743ac81dc8).
- First two QA attempts exposed callback syntax errors; logs [#45172983047](https://github.com/Taylan789/MobilyaCAD/actions/runs/45172983047) and [#45173218272](https://github.com/Taylan789/MobilyaCAD/actions/runs/45173218272) were inspected and corrected. Final exact-SHA CI [#45173461621](https://github.com/Taylan789/MobilyaCAD/actions/runs/45173461621) and QA [#45173461653](https://github.com/Taylan789/MobilyaCAD/actions/runs/45173461653) succeeded: **188 frontend + 668 domain tests**, strict TypeScript, lint **34 warnings/0 errors**, production build, audit **0 vulnerabilities**. Pages [#45173461683](https://github.com/Taylan789/MobilyaCAD/actions/runs/45173461683) succeeded and deployed the final code SHA. Test site: https://taylan789.github.io/MobilyaCAD/.
- AI Developer [#45160490760](https://github.com/Taylan789/MobilyaCAD/actions/runs/45160490760) failed with OpenRouter free daily quota HTTP 429; no paid fallback, secret or quota changes. Integration/performance specialist job skipped; no specialist PR verified. UI PRs remain unmerged; frontend untouched and `main` untouched.
- Next: DOM-128 cross-consumer quote source-map identity/unit reconciliation.


## 23 Kasım 2026 16:53 TRT — DOM-128 implementation (verification pending)

- Reconciled quote revision comparison identity across the engine and strict comparison JSON/CSV validator: hardware catalog ID, hardware unit, furniture scope and explicit Part links are identity fields. Source-reference-only changes remain value changes.
- Regression coverage exercises hardware ID, furniture scope and Part-link changes as removed/added pairs through JSON and CSV round-trips; monetary deltas remain zero. Wrong hardware unit is blocked, and forged changed-line metadata with different hardware identity fails JSON and CSV serialization.
- Code/test/docs initial commit [68439af3](https://github.com/Taylan789/MobilyaCAD/commit/68439af3056311ae2a1109951f36fc17abd157bc). CI [#45190007818](https://github.com/Taylan789/MobilyaCAD/actions/runs/45190007818) passed; QA [#45190007996](https://github.com/Taylan789/MobilyaCAD/actions/runs/45190007996) failed only because the new unit-mismatch regression expected different diagnostic wording. The validator correctly blocked the mismatch. Pages build [#45190007847](https://github.com/Taylan789/MobilyaCAD/actions/runs/45190007847) succeeded but the exact-SHA gate failed and deployment was skipped. Correcting the assertion; full local test execution unavailable.
- Verified preceding SHA 7c674ce50588d43a6a86881fc674eadbf75ecc82 had CI [#45174000820](https://github.com/Taylan789/MobilyaCAD/actions/runs/45174000820), QA [#45174000901](https://github.com/Taylan789/MobilyaCAD/actions/runs/45174000901), Pages [#45174000796](https://github.com/Taylan789/MobilyaCAD/actions/runs/45174000796) all successful. Test site: https://taylan789.github.io/MobilyaCAD/.
- AI Developer [#45160490760](https://github.com/Taylan789/MobilyaCAD/actions/runs/45160490760) log confirmed OpenRouter free-model daily quota 429 (limit 50, remaining 0); integration/performance job skipped. No paid fallback, secret or quota changes. No specialist PR verified.
- No frontend, adapter/performance-owned files, CNC output or main changes. Next: DOM-129 lossless production metadata import/export compatibility guards.


## 23 Kasım 2026 16:55 TRT — DOM-128 QA assertion correction (verification pending)

- QA log confirmed the feature comparisons passed; failure was the wrong expected diagnostic text in the unit-mismatch regression. Actual validator message: “Teklif donanım birimi maliyet satırı birimiyle uyuşmalıdır.”
- Corrected only the assertion; production logic unchanged in this follow-up.
- Follow-up commit [75a88485](https://github.com/Taylan789/MobilyaCAD/commit/75a884850b631716c35232c1ce699b19bb4ddedb). CI [#45190394525](https://github.com/Taylan789/MobilyaCAD/actions/runs/45190394525) and QA [#45190394796](https://github.com/Taylan789/MobilyaCAD/actions/runs/45190394796) passed: 188 frontend + 669 domain tests, strict domain TypeScript, lint 34 warnings/0 errors, production build, audit 0 vulnerabilities. Pages [#45190394590](https://github.com/Taylan789/MobilyaCAD/actions/runs/45190394590) succeeded and deployed this SHA to https://taylan789.github.io/MobilyaCAD/. Local full tests were not run.


## 23 Kasım 2026 18:05 TRT — DOM-129 QA düzeltmesi, doğrulama bekliyor

- İlk test commit [55377614](https://github.com/Taylan789/MobilyaCAD/commit/553776146bdb2d049336bf5d19ac76bfebc76caa) CI [#45201279037](https://github.com/Taylan789/MobilyaCAD/actions/runs/45201279037) başarılı; QA [#45201278908](https://github.com/Taylan789/MobilyaCAD/actions/runs/45201278908) başarısız: test fixture raporun `firstError` alanını kullanması gerekirken olmayan `diagnostics` alanına erişti. DOM-129 test yüklemesi durdu; 666 test geçti, 1 test modülü başarısız.
- Pages [#45201279068](https://github.com/Taylan789/MobilyaCAD/actions/runs/45201279068) exact-SHA QA kapısında durdu; test sitesi bu commit'e deploy edilmedi.
- Düzeltme: rapor hata mesajı `firstError` üzerinden alındı; hardware source-map assertions JSON/CSV parse sonuçlarını karşılaştırmadan önce tanımlandı. Üretim davranışı veya test kriteri gevşetilmedi.
- Kapsam yalnızca `domain/production/projectQuoteRevisionExports.test.mjs`, koordinasyon, roadmap ve progress; frontend, adapter/performance-owned dosyalar, CNC ve `main` değişmedi. Yerel test çalıştırılmadı.
- Next: corrected DOM-129 exact-SHA CI/QA/Pages; başarılı Actions kanıtı olmadan doğrulanmış sayma.


## 23 Kasım 2026 18:10 TRT — DOM-129 ikinci QA düzeltmesi

- Correction commit [51da41df](https://github.com/Taylan789/MobilyaCAD/commit/51da41dfdc38b4cd39366d1d10a6310a3935b086) CI [#45201700181](https://github.com/Taylan789/MobilyaCAD/actions/runs/45201700181) successful; QA [#45201699809](https://github.com/Taylan789/MobilyaCAD/actions/runs/45201699809) failed only in the new integration test: `hardwareSource` was read before its declaration (ReferenceError). Pages [#45201699855](https://github.com/Taylan789/MobilyaCAD/actions/runs/45201699855) exact-SHA gate failed, deployment skipped.
- Correction moves JSON/CSV source-map comparisons after the source declaration. No production behavior, serializer schema, or test assertions are weakened. This remains a test-only export-compatibility slice; local tests unavailable.
- Next: corrected exact-SHA CI/QA/Pages; DOM-129 is not VERIFIED until those results succeed.


## 23 Kasım 2026 18:18 TRT — DOM-129 VERIFIED

- Final code/test commit [16d64031](https://github.com/Taylan789/MobilyaCAD/commit/16d640313b056c57385fbbdbc8a93ccb1d921147) corrected assertion ordering. DOM-129 now proves hardware BOM provenance (catalog ID/unit, furniture IDs, sorted BOM source references) survives project JSON v2 revision history, standalone history JSON v1, quote-summary JSON v1 and CSV v1; price source reference remains separate from BOM provenance.
- Exact-SHA CI [#45201700181](https://github.com/Taylan789/MobilyaCAD/actions/runs/45201700181) and QA [#45202029123](https://github.com/Taylan789/MobilyaCAD/actions/runs/45202029123) succeeded. QA: **188 frontend + 669 domain tests**, strict shared-domain TypeScript, lint **34 warnings / 0 errors**, production build and dependency audit **0 vulnerabilities**.
- Pages [#45202029099](https://github.com/Taylan789/MobilyaCAD/actions/runs/45202029099) succeeded and deployed to https://taylan789.github.io/MobilyaCAD/. This was a domain/test slice; no visible UI redesign is included.
- Changed files: `domain/production/projectQuoteRevisionExports.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`. No production calculation, frontend, adapter/performance-owned file, CNC/machine output or `main` changed. Local tests unavailable; exact-SHA Actions are the evidence.
- Earlier QA fixture failures were fixed without weakening assertions. Next: DOM-130 hardware BOM trace persistence/export contract and schema compatibility; DOM-131 immutable quote source-map audit summary.


## 23 Kasım 2026 18:14 TRT — DOM-131 VERIFIED

- **Code/test SHA:** [5f1fbf1f55ff2bd45468939abf7d2e76fecd0cdf](https://github.com/Taylan789/MobilyaCAD/commit/5f1fbf1f55ff2bd45468939abf7d2e76fecd0cdf).
- **Deliverable:** `calculateProjectQuoteRevisionSourceMapAudit` validates all quote history before returning immutable per-revision source lines/counts and global totals. It preserves price-list source references, hardware BOM references, resource/Part provenance and legacy `sourceIntegrityVersion=null`; empty and invalid histories are handled atomically.
- **Changed files:** `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `docs/production-domain-contract.md`.
- **Exact-SHA Actions:** CI [#45204878883](https://github.com/Taylan789/MobilyaCAD/actions/runs/45204878883) and QA [#45204879024](https://github.com/Taylan789/MobilyaCAD/actions/runs/45204879024) succeeded. QA: **188 frontend + 671 domain tests**, strict domain TS, production build, lint 34 warnings/0 errors, production audit 0 vulnerabilities. Pages [#45204879129](https://github.com/Taylan789/MobilyaCAD/actions/runs/45204879129) deployed https://taylan789.github.io/MobilyaCAD/.
- Local tests unavailable in this runtime. `npm ci` showed 4 moderate full-tree dependency findings; production-only audit is clean. The 34 existing lint warnings remain.
- No frontend, adapter/performance-owned files, machine/CNC output or `main` changed. DOM-130 is deferred until adapter ownership; next domain tasks are DOM-132 legacy duplicate identity audit and DOM-133 provenance-only revision deltas.


## 23 Kasım 2026 19:32 TRT — DOM-132 VERIFIED
- Code/test commit [7b52344dff6d848b238971060b68e9eeefda6c8d](https://github.com/Taylan789/MobilyaCAD/commit/7b52344dff6d848b238971060b68e9eeefda6c8d); legacy quote source-map audit reports duplicate source-identity groups and stable sorted cost-line references, with counts per revision and totals.
- Regression: legacy history remains valid/ready, source mapping is immutable, duplicate line references stay stable under paired reordering, and strict integrity v1 still rejects duplicates.
- Exact-SHA CI [#45217498055](https://github.com/Taylan789/MobilyaCAD/actions/runs/45217498055) and QA [#45217498277](https://github.com/Taylan789/MobilyaCAD/actions/runs/45217498277) passed; **191 frontend + 672 domain tests**, strict shared-domain TypeScript, production build, lint **34 warnings / 0 errors**, production dependency audit **0 vulnerabilities**.
- Pages [#45217499095](https://github.com/Taylan789/MobilyaCAD/actions/runs/45217499095) succeeded and deployed https://taylan789.github.io/MobilyaCAD/. Local test execution unavailable; exact-SHA Actions is authoritative.
- No frontend, adapter/performance-owned files, CNC/machine output or main changed.
- Latest AI Developer run [#45160490760](https://github.com/Taylan789/MobilyaCAD/actions/runs/45160490760) failed on OpenRouter free daily 429 quota; specialist job skipped. No retry was issued because the daily quota exhaustion is not transient and no paid fallback/secret was changed.
- Next: DOM-133 provenance-only comparison; DOM-134 three-revision audit reconciliation; DOM-135 legacy integrity-marker disclosure.



## 23 Kasım 2026 20:40 TRT — DOM-133 implementation (verification pending)
- Added a domain-only revision source-map comparison that matches validated cost-line IDs and reports source metadata changes separately from money, quantity, unit-price and line-total arithmetic.
- Regression coverage: source-only identity/Part/reference change with zero monetary delta; added/removed/unchanged row reconciliation; paired source/cost row reorder determinism; immutable result/input; missing revision and invalid-history fail-closed behavior.
- Files: `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`.
- Corrected code/test commit [0944028fdf51c3b3e4fce0f5395e74885029239a](https://github.com/Taylan789/MobilyaCAD/commit/0944028fdf51c3b3e4fce0f5395e74885029239a) is verified by CI [#45231997148](https://github.com/Taylan789/MobilyaCAD/actions/runs/45231997148), QA [#45231996953](https://github.com/Taylan789/MobilyaCAD/actions/runs/45231996953) and Pages [#45231997189](https://github.com/Taylan789/MobilyaCAD/actions/runs/45231997189); local tests are unavailable in this runtime.
- Ownership: no frontend, adapter/performance-owned files, CNC/machine output or `main` changes.
- Next: DOM-134 three-revision source-map audit reconciliation; DOM-135 legacy integrity-marker disclosure. DOM-130 remains deferred because adapter ownership is unavailable.


## 23 Kasım 2026 20:40 TRT — DOM-133 QA correction
- Initial code/test commit [f9bdafd4](https://github.com/Taylan789/MobilyaCAD/commit/f9bdafd4f9565921a23c61b6a4cf715d43bed958): CI [#45231664059](https://github.com/Taylan789/MobilyaCAD/actions/runs/45231664059) succeeded. QA [#45231664097](https://github.com/Taylan789/MobilyaCAD/actions/runs/45231664097) failed only in the added DOM-133 deterministic ordering assertion: implementation sorts costLineIds lexically, while the expected list had the reverse order (673/674 domain tests passed).
- Pages [#45231664060](https://github.com/Taylan789/MobilyaCAD/actions/runs/45231664060) built successfully but its exact-SHA CI/QA gate failed; deploy was skipped. No broken version was published.
- Correction changes the expected added/removed row order to match lexical costLineId sorting. Assertions and production behavior are unchanged; no tests were weakened. Corrected commit SHA and exact-SHA Actions results are pending.
- Next: DOM-134 three-revision source-map audit reconciliation; DOM-135 legacy source-integrity disclosure. DOM-130 stays deferred due adapter ownership.


## 23 Kasım 2026 20:40 TRT — DOM-133 VERIFIED
- **Code/test commit:** [0944028fdf51c3b3e4fce0f5395e74885029239a](https://github.com/Taylan789/MobilyaCAD/commit/0944028fdf51c3b3e4fce0f5395e74885029239a).
- Exact-SHA CI [#45231997148](https://github.com/Taylan789/MobilyaCAD/actions/runs/45231997148) and QA [#45231996953](https://github.com/Taylan789/MobilyaCAD/actions/runs/45231996953) passed; QA **191 frontend + 674 domain tests**, strict domain TypeScript, production build, lint **34 warnings / 0 errors**, production dependency audit **0 vulnerabilities**.
- Pages [#45231997189](https://github.com/Taylan789/MobilyaCAD/actions/runs/45231997189) succeeded; test site deployed: https://taylan789.github.io/MobilyaCAD/.
- Initial QA failure was only the new deterministic-order expectation; corrected expected lexical costLineId order without changing production behavior or weakening tests. Exact-SHA revalidation passed.
- Local test execution unavailable in this runtime; Actions is the verification evidence. No frontend, adapter/performance-owned files, CNC/machine output or `main` changed.
- Next: DOM-134 three-revision source-map audit reconciliation; DOM-135 legacy source-integrity disclosure. DOM-130 remains deferred due adapter ownership.


## 23 Kasım 2026 20:40 TRT — documentation SHA bb794e2f verified
- Documentation/coordination commit [bb794e2fdcc4ec4b4d9e9b081239f36eeaf42de0](https://github.com/Taylan789/MobilyaCAD/commit/bb794e2fdcc4ec4b4d9e9b081239f36eeaf42de0) exact-SHA CI [#45232392957](https://github.com/Taylan789/MobilyaCAD/actions/runs/45232392957), QA [#45232393080](https://github.com/Taylan789/MobilyaCAD/actions/runs/45232393080) and Pages [#45232393061](https://github.com/Taylan789/MobilyaCAD/actions/runs/45232393061) all succeeded.
- Pages deploy run [#45232393061](https://github.com/Taylan789/MobilyaCAD/actions/runs/45232393061) deployed the documentation commit and verified https://taylan789.github.io/MobilyaCAD/.


## 23 Kasım 2026 22:19 TRT — DOM-134 VERIFIED
- Test-only commit [cbbe098c](https://github.com/Taylan789/MobilyaCAD/commit/cbbe098cc7e86d50b9c08a2c24bf752e09c1a09b) adds three-revision coverage for two revision-local duplicate identity groups per revision, deterministic group/line-ID ordering, additive count reconciliation and project-wide unique Part/hardware IDs. Paired source/cost-row reversal leaves the audit summary unchanged; input and nested output remain immutable.
- Exact-SHA CI [#45248747459](https://github.com/Taylan789/MobilyaCAD/actions/runs/45248747459) and QA [#45248747535](https://github.com/Taylan789/MobilyaCAD/actions/runs/45248747535) passed: **191 frontend + 675 domain tests**, strict shared-domain TypeScript, lint **34 warnings / 0 errors**, production build, and production dependency audit **0 vulnerabilities**. Pages [#45248747497](https://github.com/Taylan789/MobilyaCAD/actions/runs/45248747497) succeeded; test site: https://taylan789.github.io/MobilyaCAD/.
- Local tests are unavailable in this runtime; exact-SHA Actions are the evidence. No production calculation, export schema/adapter, frontend, CNC/machine output or main changes.
- Latest AI Developer run [#45160490760](https://github.com/Taylan789/MobilyaCAD/actions/runs/45160490760) failed on OpenRouter free daily quota HTTP 429; specialist job skipped. No paid fallback, secret/quota change or retry was made.
- Next: DOM-135 legacy source-integrity marker disclosure. DOM-130 remains deferred until adapter ownership is available.


## 23 Kasım 2026 23:06 TRT — DOM-135 VERIFIED
- Code/test commit [2db79730c805ebcc12148ac25d9362fa63591776](https://github.com/Taylan789/MobilyaCAD/commit/2db79730c805ebcc12148ac25d9362fa63591776) adds `fromSourceIntegrityVersion` / `toSourceIntegrityVersion` to source-map revision comparisons. Strict marker `1` and legacy missing marker `null` are copied from the validated audit; no integrity is inferred and no history is rewritten.
- Regression covers legacy → strict v1 → legacy (`null / 1 / null`), zero provenance deltas, unchanged line reconciliation, validated history and immutability.
- Exact-SHA CI [#45256565667](https://github.com/Taylan789/MobilyaCAD/actions/runs/45256565667), QA [#45256565549](https://github.com/Taylan789/MobilyaCAD/actions/runs/45256565549), and Pages [#45256565818](https://github.com/Taylan789/MobilyaCAD/actions/runs/45256565818) all succeeded. QA: **194 frontend + 676 domain tests**, strict TypeScript, production build, lint **34 warnings / 0 errors**, production dependency audit **0 vulnerabilities**.
- Test site deployed: https://taylan789.github.io/MobilyaCAD/. Local tests unavailable in this runtime; exact-SHA Actions are the verification evidence.
- Files: `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`. No frontend, adapter/performance-owned files, CNC/machine output or `main` changes.
- Latest AI Developer run [#45160490760](https://github.com/Taylan789/MobilyaCAD/actions/runs/45160490760) failed on OpenRouter free-model daily quota HTTP 429; integration specialist was skipped. No rerun, paid fallback, secret or quota change.
- Next: DOM-136 strict/legacy revision-count reconciliation. DOM-130 remains deferred until adapter ownership is available.



## 24 Kasım 2026 00:55 TRT — DOM-136 implementation (verification pending)
- Added `calculateProjectQuoteRevisionSourceIntegrityAudit`: strict marker `1` and legacy `null` counts derived from validated source-map audit snapshots, with project revision-count reconciliation and ordered per-revision markers.
- Regression coverage: legacy → strict v1 → legacy, strict/legacy totals equal revisionCount, repeat-call determinism, input/output immutability, empty history and malformed marker fail-closed.
- Files: `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`. Commit SHA is reported in the run notification.
- CI/QA/Pages exact-SHA verification pending. This runtime can read commit-associated PR runs and commit status, but no push-run/check-run listing is exposed; therefore no Actions success or deployment is claimed. Test site remains https://taylan789.github.io/MobilyaCAD/ until deployment is verified.
- No frontend, adapter/performance-owned files, machine/CNC output or `main` changes. Next: DOM-137 append/read integrity coverage reconciliation; DOM-130 remains adapter-owned/deferred.


## 24 Kasım 2026 03:29 TRT — DOM-139 VERIFIED
- Code/test [commit 538c3bd46514de1b5e0aabd7dc1e8714bdda569c](https://github.com/Taylan789/MobilyaCAD/commit/538c3bd46514de1b5e0aabd7dc1e8714bdda569c) adds `calculateProjectSheetNestingStockCostSummary`: fresh cut-plan area validation, explicit per-group sheet prices, currency/source references, exact group identity and reconciled purchase totals. Net-consumption quote pricing remains separate.
- Regression suite covers mixed material groups, multi-sheet cost, reversed price-definition order, empty plans, missing/duplicate/unused/mismatched prices, invalid currency/price/reference, mixed currencies, overflow, blocked plans and input/output immutability.
- Exact-SHA CI [#45298432627](https://github.com/Taylan789/MobilyaCAD/actions/runs/45298432627), QA [#45298432528](https://github.com/Taylan789/MobilyaCAD/actions/runs/45298432528) and Pages [#45298432481](https://github.com/Taylan789/MobilyaCAD/actions/runs/45298432481) all succeeded. Test site: https://taylan789.github.io/MobilyaCAD/.
- Files: `domain/production/projectSheetNestingStockCostSummary.ts`, its test, and QA strict TypeScript target list (in the code commit); this follow-up records verified status in `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`, and `docs/production-domain-contract.md`.
- No frontend, adapter/performance-owned files, CNC/machine output or `main` changes. Next: DOM-140 explicit material-cost basis contract before quote integration; DOM-138/DOM-130 remain adapter-owned/deferred.


## 24 Kasım 2026 05:50 TRT — DOM-140 implementation (verification pending)
- Added `calculateProjectMaterialCostBasisSummary`: selects one explicit basis (`net-consumption` or `stock-sheet-purchase`), validates currency/category/group totals and source consistency, and never combines the two bases.
- Regression covers ready net consumption, a real nesting stock-cost report, incomplete/empty input, inconsistent totals, unsupported request fields, deterministic output and immutability.
- Code commit SHA and exact-SHA CI/QA/Pages status pending. No frontend or adapter/performance-owned files changed; `main` untouched.
- Next: DOM-141 quote integration remains separate and must preserve basis selection without double counting; DOM-138/DOM-130 remain adapter-owned/deferred.


## 24 Kasım 2026 05:50 TRT — DOM-140 initial verification failure and correction
- Initial code/test commit [92f361b9](https://github.com/Taylan789/MobilyaCAD/commit/92f361b9f01df1be96c064c4cf39cd045ebc7d09) CI passed, but QA domain tests reported **691 pass / 2 fail**: incomplete missing-price fixture used issue objects (the helper incorrectly required strings), and the stock-cost test attempted to mutate a frozen calculator output. Pages build passed, exact-SHA QA gate failed, deploy was skipped; test site was not updated.
- Fix: accept missing-price issue records as a list while requiring string diagnostics; clone the immutable stock report before corrupting its test fixture. No test weakened.
- Fix commit SHA and rerun results pending. No frontend or adapter/performance-owned files changed; `main` untouched. Next: verify corrected DOM-140 and then DOM-141 quote basis integration contract.


## 24 Kasım 2026 05:57 TRT — DOM-140 VERIFIED
- Code/test commit [207df9aa](https://github.com/Taylan789/MobilyaCAD/commit/207df9aa51548ab1156aed8327173f4cfc6dbc52) fixes the initial QA failures (missing-price issue records remain objects; immutable stock reports are cloned before test corruption). Selector API and tests now pass.
- Exact-SHA CI [#45315954884](https://github.com/Taylan789/MobilyaCAD/actions/runs/45315954884), QA [#45315954813](https://github.com/Taylan789/MobilyaCAD/actions/runs/45315954813), and Pages [#45315954792](https://github.com/Taylan789/MobilyaCAD/actions/runs/45315954792) succeeded. QA: **204 frontend + 693 domain tests**, strict domain TypeScript, production build, lint **34 warnings / 0 errors**, production audit **0 vulnerabilities**. Pages deployment confirmed at https://taylan789.github.io/MobilyaCAD/.
- First attempt [92f361b9](https://github.com/Taylan789/MobilyaCAD/commit/92f361b9f01df1be96c064c4cf39cd045ebc7d09) had CI success but QA 691/693 and Pages gate failed; the two test issues were fixed without weakening tests. No frontend, adapter/performance-owned files, CNC/machine output or `main` changes.
- Next: DOM-141 versioned quote integration carrying the selected material basis; DOM-138/DOM-130 remain adapter-owned/deferred. QA-003 stays blocked on INT-001/INT-002 evidence.


## 24 Kasım 2026 07:23 TRT — DOM-141 first verification and scope correction
- Feature commit: `890f7872ab71e382d190feeaff3f8b5ba2b15e07` — [commit](https://github.com/Taylan789/MobilyaCAD/commit/890f7872ab71e382d190feeaff3f8b5ba2b15e07).
- Changed in feature commit: `domain/production/projectPricedConsumption.ts`, `domain/production/projectQuoteSummary.ts`, `domain/production/projectMaterialCostBasis.ts`, `domain/production/projectMaterialCostBasis.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- Exact-SHA CI: **success** ([45326042764](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326042764)); frontend production build and lint completed successfully.
- Exact-SHA QA: **failure** ([45326042829](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326042829)); shared domain suite reported 64 failures from one `ReferenceError` scope regression. 558/622 tests passed; no tests were removed or weakened. Domain type-check, QA lint/build and audit were skipped after the test step failed.
- Pages: build artifact succeeded, but gate failed and deploy job was skipped ([45326042849](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326042849)); test site was not updated.
- Follow-up fix commit: `2daf2046d37cc2d0aaf562c4e61da5ea455852d9`. Shared cost arrays/counters and thickness lookup now sit outside the optional panel-price block; only panel net-area line generation is conditional. Exact-SHA CI, QA and Pages all passed.
- Known external blocker: AI Developer run [45322819775](https://github.com/Taylan789/MobilyaCAD/actions/runs/45322819775) hit OpenRouter free daily quota HTTP 429, remaining 0; reset timestamp resolves to 25 Nov 2026 03:00 TRT. No rerun, paid credits, secret or quota setting changed.
- Next: verify the scope fix on a new SHA; only then persist selected basis/provenance into a backward-compatible quote pricing snapshot.


## 24 Kasım 2026 07:26 TRT — DOM-141 verified; UI integration also deployed
- Verified domain fix commit: `2daf2046d37cc2d0aaf562c4e61da5ea455852d9` — [commit](https://github.com/Taylan789/MobilyaCAD/commit/2daf2046d37cc2d0aaf562c4e61da5ea455852d9).
- Domain CI: **success** — [45326255975](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326255975).
- Domain QA: **success** — [45326255984](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326255984): 206/206 unit tests, 701/701 shared-domain tests, strict domain TypeScript check, lint, production build and security audit passed; audit reported 0 vulnerabilities.
- Domain Pages deployment: **success** — [45326256041](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326256041).
- Separate UI agent PR [#187](https://github.com/Taylan789/MobilyaCAD/pull/187) was merged by its owner. Merge commit `ab570f680acd7dd4d5eace0452b728747fd22385` changes only the viewport HUD CSS and its test. Exact-merge CI [45326441304](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326441304) passed; QA [45326441439](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326441439) passed with 208/208 unit tests and 701/701 shared-domain tests, strict type-check, lint, build and 0 audit vulnerabilities; Pages [45326441274](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326441274) passed.
- Current test site: https://taylan789.github.io/MobilyaCAD/ (deployed branch head `adc448d58a3c905e602515f3d4bfe207737b1c5c`; Pages run [45326675155](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326675155)).
- Next: DOM-142 — persist the selected material basis and stock-group provenance in quote pricing snapshots/revisions with backward-compatible v1 reads.
- AI Developer [45322819775](https://github.com/Taylan789/MobilyaCAD/actions/runs/45322819775) remains blocked by OpenRouter free-models-per-day quota (429, remaining 0, reset 25 Nov 2026 03:00 TRT); no paid credits, secret or quota setting was changed.


## 24 Kasım 2026 07:30 TRT — verification record finalized
- Documentation handoff commit: `adc448d58a3c905e602515f3d4bfe207737b1c5c` — [commit](https://github.com/Taylan789/MobilyaCAD/commit/adc448d58a3c905e602515f3d4bfe207737b1c5c).
- CI passed: [45326675153](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326675153).
- QA passed: [45326675196](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326675196); shared-domain tests, strict domain type-check, lint, production build and dependency audit passed.
- Pages deployment passed: [45326675155](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326675155). Test site is deployed at the exact documentation handoff SHA.
- This entry supersedes the earlier pending-fix note above; the first failed SHA remains recorded as history.


## 24 Kasım 2026 08:31 TRT — DOM-142 quote snapshot v2 implementation (verification pending)
- Base branch HEAD: b52d4795eb3379b8962ec773f6d5a348d76daf2f; the branch had no active CI, QA or deployment runs before this change.
- Added explicit material-cost-basis support to quote pricing snapshots. New snapshots use schema v2 only when the caller supplies a basis; existing v1 snapshot shape remains unchanged.
- Snapshot v2 stores selected basis, panel/edge/material/category/grand totals and immutable stock-sheet group provenance (material ID, normalized mm thickness, source Part IDs, sheet count, per-sheet price, group cost, currency and optional price source reference).
- Stock-only quotes can create a ready snapshot even when the line-level quoteSummary is empty; the v2 basis carries the independently validated purchase cost.
- Revision validation accepts legacy v1 and strict v2 snapshots, checks group arithmetic, Part identity uniqueness/order, currency and quote-total reconciliation. Stock-sheet revision comparison and source-map audit fail closed until group-aware consumers are implemented.
- Changed files: domain/production/projectQuotePricingSnapshot.ts, domain/production/projectQuotePricingSnapshot.test.mjs, domain/production/projectQuoteRevision.ts, domain/production/projectQuoteRevisionProjectFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- Automated CI/QA/Pages: pending exact-SHA GitHub Actions.
- Known limitation: stock-sheet group comparison/source-map reporting is deliberately blocked; DOM-143 will add group-aware comparison and audit before enabling those consumers.
- AI Developer run 45322819775 failed with provider HTTP 429 (free-models-per-day, remaining 0, reset 25 Nov 2026 03:00 TRT); the integration/performance specialist job was skipped. No rerun, paid credits, secrets or quota settings were changed.
- Next: verify this exact SHA, then implement DOM-143 group-aware revision comparison and source-map audit.


## 24 Kasım 2026 08:34 TRT — DOM-142 exact-SHA QA correction
- CI for implementation SHA d54077703b80f26f95837245cb613fa2c68d1c6c passed; QA found exactly one domain regression test: net-consumption basis was incorrectly compared with the stock-sheet group count.
- Corrected the guard so group-count reconciliation applies only to stock-sheet-purchase mode; net-consumption source count remains the number of priced panel lines and its group list remains empty.
- The stock-sheet snapshot and Part-coverage tests passed in the same QA run; only the net-consumption snapshot test failed.
- Pages build/artifact succeeded, but the exact-SHA CI+QA gate failed and deployment was skipped. No broken build was published.
- Fix commit: pending creation; exact-SHA CI/QA/Pages verification pending.


## 24 Kasım 2026 08:36 TRT — DOM-142 verified
- Fix commit: 0f72244657a3f0c940529e1f3299eb53c9b271b7 — [commit](https://github.com/Taylan789/MobilyaCAD/commit/0f72244657a3f0c940529e1f3299eb53c9b271b7).
- CI [45335196984](https://github.com/Taylan789/MobilyaCAD/actions/runs/45335196984): success; TypeScript and production build, lint all passed.
- QA [45335197030](https://github.com/Taylan789/MobilyaCAD/actions/runs/45335197030): success; 208/208 unit tests, 706/706 shared-domain tests, shared-domain type-check, lint, production build and production dependency audit passed.
- Pages [45335197060](https://github.com/Taylan789/MobilyaCAD/actions/runs/45335197060): success; exact-SHA CI/QA gate, site build, artifact upload and deployment passed.
- Current test site: https://taylan789.github.io/MobilyaCAD/ — deployed from 0f72244657a3f0c940529e1f3299eb53c9b271b7.
- QA history: initial implementation SHA d54077703b80f26f95837245cb613fa2c68d1c6c had one failing net-consumption test; corrected in 0f722446. The failed SHA was not deployed.
- Security: production dependency audit passed at the configured high threshold; four moderate findings remain in development dependencies. No dependencies or secrets were changed.
- AI Developer [45322819775](https://github.com/Taylan789/MobilyaCAD/actions/runs/45322819775) remains blocked by OpenRouter free-model daily quota (HTTP 429, remaining 0; reset 25 Nov 2026 03:00 TRT). No rerun or paid credit purchase.
- Next task: DOM-143 group-aware stock-sheet revision comparison and source-map audit. Stock-sheet consumers remain fail-closed until that slice is tested.


## 24 Kasım 2026 08:48 TRT — DOM-143A stock-sheet source-map audit (verification pending)
- Base branch HEAD: 50a9db88690201dcd5a7386e838fb02e2d93319d; no active CI, QA or AI Developer run was present before the change.
- Extended `calculateProjectQuoteRevisionSourceMapAudit` to preserve stock-sheet purchase group provenance separately from quote cost lines.
- Added per-revision and project-level group, Part-reference, unique-Part and explicit price-source-reference counts. Project-level unique stock-sheet Part IDs are deduplicated across revisions.
- Valid stock-only snapshots with an empty base quote summary and no cost lines are now auditable; they produce zero quote lines while retaining the snapshot's explicit stock-sheet groups.
- Added regression tests for mixed quote + stock-sheet revisions, stock-only empty quote revisions, immutable group provenance and cross-revision Part de-duplication.
- Changed files: `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Implementation commit: [f0209200](https://github.com/Taylan789/MobilyaCAD/commit/f0209200e1a50ea326fe06547d33b8f17e6794b9); CI [45336429047](https://github.com/Taylan789/MobilyaCAD/actions/runs/45336429047) passed. QA [45336429057](https://github.com/Taylan789/MobilyaCAD/actions/runs/45336429057) found 1 stale integration-test expectation (707/708 domain tests passed): the project-file test still expected the source-map audit to be blocked. Pages [45336428994](https://github.com/Taylan789/MobilyaCAD/actions/runs/45336428994) remained gated and did not deploy the failed-QA SHA.
- Known limits: stock-sheet revision comparison, source-map provenance comparison and JSON/CSV group-delta exports remain fail-closed; no frontend, adapter/performance-owned files or CNC output changed.
- Next: verify this exact commit, then implement group-aware revision comparison and its backward-compatible JSON/CSV representation.


## 24 Kasım 2026 08:49 TRT — DOM-143A integration-test correction (verification pending)
- QA evidence: the source-map implementation and its two new domain tests passed; the only failure was the older project-file integration assertion at `projectQuoteRevisionProjectFile.test.mjs:680`, which still expected the audit to be blocked.
- Updated that integration test to require a ready audit and verify the persisted stock-sheet group, explicit Part ID, separate line count and project-level unique-Part count. Revision comparison remains intentionally blocked.
- Changed files: `domain/production/projectQuoteRevisionProjectFile.test.mjs`, `AI_PROGRESS.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `docs/production-domain-contract.md`.
- Follow-up test correction commit: [12687c9b](https://github.com/Taylan789/MobilyaCAD/commit/12687c9b2fb6c7a9623cbdea0f604a6ff8aeb66c); CI [45336610959](https://github.com/Taylan789/MobilyaCAD/actions/runs/45336610959), QA [45336611027](https://github.com/Taylan789/MobilyaCAD/actions/runs/45336611027) and Pages [45336610985](https://github.com/Taylan789/MobilyaCAD/actions/runs/45336610985) all passed.
- The failed-QA SHA was not deployed; Pages is re-triggered from the follow-up commit and must pass its exact-SHA CI/QA gate.
- Next: verify the follow-up SHA; only after all gates pass proceed to DOM-143B group-aware revision comparison.


## 24 Kasım 2026 08:50 TRT — DOM-143A verified
- Final code/test commit: [12687c9b2fb6c7a9623cbdea0f604a6ff8aeb66c](https://github.com/Taylan789/MobilyaCAD/commit/12687c9b2fb6c7a9623cbdea0f604a6ff8aeb66c).
- CI [45336610959](https://github.com/Taylan789/MobilyaCAD/actions/runs/45336610959): success; production TypeScript build and lint passed.
- QA [45336611027](https://github.com/Taylan789/MobilyaCAD/actions/runs/45336611027): success; 211/211 unit tests, 708/708 shared-domain tests, shared-domain type-check, lint, production build and production dependency audit passed; 0 vulnerabilities reported by the configured audit.
- Pages [45336610985](https://github.com/Taylan789/MobilyaCAD/actions/runs/45336610985): success; exact-SHA CI/QA gate, site build, artifact upload and deployment passed.
- Test site: https://taylan789.github.io/MobilyaCAD/ — deployed from the verified follow-up SHA.
- The initial DOM-143A commit f0209200 passed CI but QA caught one stale project-file assertion; the failed SHA was not deployed. Commit 12687c9b updated the integration assertion and all exact-SHA gates passed.
- DOM-143 remains IN PROGRESS: stock-sheet revision comparison and backward-compatible JSON/CSV group-delta output are not implemented yet.
- Next: DOM-143B group-aware revision comparison, keeping unsupported/ambiguous group identity changes fail-closed.


## 24 Kasım 2026 09:39 TRT — DOM-143B stock-sheet group comparison core (VERIFIED)

- Base dev/github-work HEAD: d52f98ff71b5e3e76381cef2af49e60514041f80; no active MobilyaCAD AI Developer or QA run was present before the write. Latest CI #45336813670, QA #45336813656 and Pages #45336813951 passed on that base SHA.
- Added compareProjectQuoteRevisionStockSheetGroups, a dedicated immutable comparison API for validated revisions with at least one explicit stock-sheet purchase basis.
- Stable group IDs match groups in place; material/thickness identity changes are represented as removed + added. Same-identity changes preserve full before/after Part IDs, sheet count, explicit unit price, group cost, currency and optional price-source reference.
- Group purchase-cost deltas must reconcile to the stored panel stock-purchase delta; material-category and grand-total deltas use the selected snapshot basis and must reconcile across all categories. Unsafe integer arithmetic and currency mismatch block the whole comparison.
- Stock-only revisions with an empty line-level quote summary are supported without creating synthetic quote lines. Legacy v1/net-consumption revisions can be compared against a stock-sheet revision with zero stock-sheet groups on the legacy side.
- Added four regression tests for changed/removed/added groups, Part/source-reference preservation, material and grand-total reconciliation, stock-only empty summaries, legacy-v1 transition and unsupported-basis blocking.
- Changed files: domain/production/projectQuoteRevision.ts, domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- Implementation commit: [b6b39177ea93a56b1679fb871b8a4e23a18537bc](https://github.com/Taylan789/MobilyaCAD/commit/b6b39177ea93a56b1679fb871b8a4e23a18537bc). CI [#45343121349](https://github.com/Taylan789/MobilyaCAD/actions/runs/45343121349) passed; QA [#45343121488](https://github.com/Taylan789/MobilyaCAD/actions/runs/45343121488) passed with 211/211 unit tests and 712/712 domain tests, domain type-check, lint, production build and production dependency audit (0 production vulnerabilities). Pages [#45343121506](https://github.com/Taylan789/MobilyaCAD/actions/runs/45343121506) passed the exact-SHA gate, site build, artifact upload and deployment. npm install still reports four moderate development-dependency advisories; the production-only audit reports zero.
- Test site: https://taylan789.github.io/MobilyaCAD/ — deployed from the verified DOM-143B commit via Pages #45343121506.
- Known limits: the existing full quote-comparison API and JSON/CSV stock-sheet exports remain fail-closed until DOM-143C/D integrate and round-trip the new group comparison. No frontend, adapter/performance-owned files or CNC output changed.
- AI Developer #45338253254 failed because OpenRouter free-model daily quota returned HTTP 429 (limit 50, remaining 0; reset 25 November 2026 03:00 TRT). Its integration/performance specialist job was skipped. No retry, paid credits, secrets or quota settings were changed.
- Next: after exact-SHA gates pass, DOM-143C integrates the group comparison into backward-compatible comparison JSON while preserving legacy comparison files; DOM-143D adds CSV group rows and source-map provenance deltas.


## 24 Kasım 2026 10:57 TRT — DOM-143B1 stock-sheet group count contract (verification pending)

- Base `dev/github-work` HEAD: `31e5828a291a08f393d7a721ed44430219b7fb78`. Before this change, exact-SHA CI [#45351731249](https://github.com/Taylan789/MobilyaCAD/actions/runs/45351731249), QA [#45351731323](https://github.com/Taylan789/MobilyaCAD/actions/runs/45351731323) and Pages [#45351731251](https://github.com/Taylan789/MobilyaCAD/actions/runs/45351731251) all completed successfully. No active CI, QA or AI Developer job was present before the write.
- Added immutable `groupCounts` to `ProjectQuoteRevisionStockSheetGroupComparison`: added, removed, changed and unchanged groups are now explicit. The counters are derived from the sorted union of validated stable group IDs; unchanged groups remain omitted from `groupChanges`.
- Added regression assertions for the existing changed/removed/added fixture and a separate identical-revision fixture requiring two unchanged groups, zero change records and a frozen count object.
- Changed files: `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Implementation commit: [511796f60b5274ee8cacf93a85f5ef1944f8df66](https://github.com/Taylan789/MobilyaCAD/commit/511796f60b5274ee8cacf93a85f5ef1944f8df66). CI [#45352730741](https://github.com/Taylan789/MobilyaCAD/actions/runs/45352730741) and QA [#45352730704](https://github.com/Taylan789/MobilyaCAD/actions/runs/45352730704) passed; QA reported 218/218 unit tests and 713/713 domain tests, strict domain type-check, lint (34 warnings/0 errors), production build and production dependency audit (0 vulnerabilities). Pages [#45352730829](https://github.com/Taylan789/MobilyaCAD/actions/runs/45352730829) passed its exact-SHA CI/QA gate, site build, artifact upload and deployment.
- Known constraints: no frontend, comparison JSON/CSV adapter, benchmark, machine-specific CNC output, secret/setting or `main` changes. The integration/performance branch search returned no matching specialist branch; AI Developer [#45338253254](https://github.com/Taylan789/MobilyaCAD/actions/runs/45338253254) failed with OpenRouter free-model daily quota HTTP 429 and its specialist job was skipped. JSON/CSV adapter work remains deferred to that owner.
- Test site: https://taylan789.github.io/MobilyaCAD/ — deployed from verified code/test SHA 511796f60b5274ee8cacf93a85f5ef1944f8df66 via Pages #45352730829.
- Next domain slice: expose stable changed-field reasons for matched stock-sheet groups so downstream consumers can distinguish price, sheet count, Part provenance and source-reference changes without re-deriving them.


## 24 Kasım 2026 11:33 TRT — DOM-143B2 alan bazlı levha grubu farkları (VERIFIED)

- Base dev/github-work HEAD: 111e91257d7f72e70ffb6503900d68131e879006; write preflight re-read confirmed the same branch HEAD and all target blob SHAs before creating the code/test commit.
- Implementation commit: [a294cb7bd2bd2546f7c2e10e9464f64c2b13d182](https://github.com/Taylan789/MobilyaCAD/commit/a294cb7bd2bd2546f7c2e10e9464f64c2b13d182).
- Changed files: domain/production/projectQuoteRevision.ts; domain/production/projectQuoteRevision.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md; AI_PROGRESS.md.
- Exact-SHA CI [#45357651839](https://github.com/Taylan789/MobilyaCAD/actions/runs/45357651839): success (frontend production build and lint).
- Exact-SHA QA [#45357651760](https://github.com/Taylan789/MobilyaCAD/actions/runs/45357651760): success — 218/218 unit tests, 713/713 domain tests, strict domain type-check, lint 34 warnings/0 errors, production build, production dependency audit found 0 vulnerabilities.
- Exact-SHA Pages [#45357651858](https://github.com/Taylan789/MobilyaCAD/actions/runs/45357651858): success — build, exact-commit CI/QA gate and GitHub Pages deployment all completed.
- Domain result: each changed stock-sheet group exposes ordered changedFields for sourcePartIds, sheetCount, pricePerSheetMinor, stockSheetCostMinor and sourceReference. Added/removed groups expose []; material/thickness identity changes remain explicit remove/add records. The immutable result contract is preserved.
- Known constraints: no frontend/**, JSON/CSV adapter, benchmark, CNC/machine output, secrets/settings or main changes. Integration/performance specialist branch was not found; INT-002/PERF-001 remain specialist-owned. AI Developer [#45338253254](https://github.com/Taylan789/MobilyaCAD/actions/runs/45338253254) failed with OpenRouter free-model daily quota HTTP 429 and its specialist job was skipped; no retry or paid fallback was attempted because the daily limit was exhausted until 25 November 2026 03:00 TRT.
- Test site: https://taylan789.github.io/MobilyaCAD/ — deployed from exact verified commit a294cb7 via Pages #45357651858.
- Next: DOM-143C-domain — integrate the validated stock-sheet comparison primitive into the full revision-comparison envelope with fail-closed behavior, while keeping JSON/CSV adapter files outside this domain lane.


## 24 Kasım 2026 12:09 TRT — DOM-143C-domain implementation (verification pending)

- Base `dev/github-work` HEAD: `c9e8a2bfc828d11e1203610710fea9023aef9dc4`; exact-SHA base CI [#45357879265](https://github.com/Taylan789/MobilyaCAD/actions/runs/45357879265), QA [#45357879360](https://github.com/Taylan789/MobilyaCAD/actions/runs/45357879360) and Pages [#45357879321](https://github.com/Taylan789/MobilyaCAD/actions/runs/45357879321) were successful. The test site was deployed from this base SHA.
- Implemented optional immutable `stockSheetGroupComparison` on the full `compareProjectQuoteRevisions` envelope whenever either revision uses explicit stock-sheet purchase basis. Top-level currency, grand totals and category deltas come from the validated group comparison and are reconciled again.
- Preserved line-level changes independently; valid empty stock-only quote summaries now return an empty line-change list without synthetic cost lines. Legacy/non-stock comparisons omit the optional property and retain their previous shape.
- Added two regression tests for mixed stock-group + hardware line changes and stock-only empty quote revisions. No adapter or adapter-owned test files changed; JSON/CSV strict schemas remain fail-closed for this additive field.
- Changed files: `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Implementation commit: [cdc483f33bd2c83b5f63842870c2ecdd470e9307](https://github.com/Taylan789/MobilyaCAD/commit/cdc483f33bd2c83b5f63842870c2ecdd470e9307). QA correction commits: [6037bb2c](https://github.com/Taylan789/MobilyaCAD/commit/6037bb2c4b1e22330bedab90fd0c1bc2c90d6b7a) and [0c75f4b1](https://github.com/Taylan789/MobilyaCAD/commit/0c75f4b1e3a1008df2e4bad688b1527bc15b74d3).
- Final exact-SHA CI [#45364406712](https://github.com/Taylan789/MobilyaCAD/actions/runs/45364406712), QA [#45364406673](https://github.com/Taylan789/MobilyaCAD/actions/runs/45364406673), and Pages [#45364406852](https://github.com/Taylan789/MobilyaCAD/actions/runs/45364406852) all passed. QA: 218/218 unit + 715/715 domain tests, strict TypeScript, lint, production build, production audit 0 vulnerabilities.
- AI Developer [#45338253254](https://github.com/Taylan789/MobilyaCAD/actions/runs/45338253254) failed because OpenRouter free-model daily quota returned HTTP 429 (limit 50, remaining 0; reset 25 November 2026 03:00 TRT); integration/performance specialist job was skipped. No retry, paid fallback, secret or quota setting was changed. No specialist branch/PR was verified.
- Test site deployed from the final verified SHA: https://taylan789.github.io/MobilyaCAD/ — Pages [#45364406852](https://github.com/Taylan789/MobilyaCAD/actions/runs/45364406852).
- Next: verify this commit, then keep JSON/CSV round-trip work with the integration/performance owner; continue with a separate domain-only cross-revision provenance task.


## 24 Kasım 2026 12:09 TRT — DOM-143C-domain QA correction (verification pending)

- Initial implementation commit: [cdc483f33bd2c83b5f63842870c2ecdd470e9307](https://github.com/Taylan789/MobilyaCAD/commit/cdc483f33bd2c83b5f63842870c2ecdd470e9307).
- Exact-SHA CI [#45363669819](https://github.com/Taylan789/MobilyaCAD/actions/runs/45363669819) passed. QA [#45363669828](https://github.com/Taylan789/MobilyaCAD/actions/runs/45363669828) failed with **713/715 domain tests**: the new mixed fixture has a labor line, not a hardware line; the project-file integration assertion still expected the former blocked result. No production behavior failure was reported in the test log.
- Pages [#45363669878](https://github.com/Taylan789/MobilyaCAD/actions/runs/45363669878) built the site artifact but the exact-SHA CI/QA gate failed and deployment was skipped. The failed SHA was not deployed.
- Correction: update the mixed regression to mutate/reconcile its actual labor line and update the project-file round-trip assertion to require the ready stock-sheet group comparison. No tests removed or weakened; production source remains unchanged.
- Correction files: `domain/production/projectQuoteRevision.test.mjs`, `domain/production/projectQuoteRevisionProjectFile.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Correction commit SHA and exact-SHA CI/QA/Pages: pending.


## 24 Kasım 2026 12:09 TRT — DOM-143C-domain second QA correction (verification pending)

- Correction commit [6037bb2c4b1e22330bedab90fd0c1bc2c90d6b7a](https://github.com/Taylan789/MobilyaCAD/commit/6037bb2c4b1e22330bedab90fd0c1bc2c90d6b7a) passed CI [#45364042394](https://github.com/Taylan789/MobilyaCAD/actions/runs/45364042394).
- QA [#45364042088](https://github.com/Taylan789/MobilyaCAD/actions/runs/45364042088) reported 714/715 domain tests passing. The only remaining failure was a fixture-source mismatch: the test updated quoteSummary labor totals but not the matching materialCostBasis labor category total. The project-file ready assertion and labor-line selection now pass.
- Pages [#45364042077](https://github.com/Taylan789/MobilyaCAD/actions/runs/45364042077) built successfully but correctly skipped deployment because the exact-SHA QA gate failed.
- Fix updates the materialCostBasis labor category by the same calculated line delta; no production code or test assertions were weakened.
- Next correction commit and exact-SHA CI/QA/Pages verification: pending.


## 24 Kasım 2026 12:09 TRT — DOM-143C-domain VERIFIED

- Final code/test SHA: [0c75f4b1e3a1008df2e4bad688b1527bc15b74d3](https://github.com/Taylan789/MobilyaCAD/commit/0c75f4b1e3a1008df2e4bad688b1527bc15b74d3).
- Exact-SHA CI [#45364406712](https://github.com/Taylan789/MobilyaCAD/actions/runs/45364406712) passed: TypeScript production build and lint.
- Exact-SHA QA [#45364406673](https://github.com/Taylan789/MobilyaCAD/actions/runs/45364406673) passed: 218/218 unit + 715/715 shared-domain tests, strict domain TypeScript, lint, production build and production dependency audit (0 production vulnerabilities).
- Exact-SHA Pages [#45364406852](https://github.com/Taylan789/MobilyaCAD/actions/runs/45364406852) passed its CI/QA gate, site build, artifact upload and deployment. Test site: https://taylan789.github.io/MobilyaCAD/.
- QA history: initial implementation cdc483f had two stale test expectations; 6037bb2 corrected those but exposed one materialCostBasis fixture-total mismatch; 0c75f4b reconciled both independent total sources. The failed intermediate SHAs were not deployed; no assertions were weakened.
- Remaining constraints: JSON/CSV comparison serializers still reject the additive nested group-comparison field by design; adapter schema/round-trip remains specialist-owned. No integration/performance specialist branch or PR was verified. Build continues to warn that the main JS bundle is about 1.69 MB (gzip about 473 kB), so measured code splitting remains a performance follow-up.
- No frontend, adapter/performance-owned files, CNC output, secrets/settings or main changes. AI Developer [#45338253254](https://github.com/Taylan789/MobilyaCAD/actions/runs/45338253254) failed on OpenRouter free-model daily HTTP 429; reset is 25 November 2026 03:00 TRT; no retry or paid fallback.
- Next: verify a real specialist branch/PR before JSON/CSV schema integration; continue domain-side cross-revision source-map and stock-sheet Part reconciliation without touching adapter files.


## 24 Kasım 2026 13:26 TRT — DOM-144 stock-sheet Part ownership (verification pending)

- Base branch HEAD: `d05ae40622f277e3ec2c9ba67615b72d43a65a0f`; the branch and all six target blob SHAs were re-read immediately before authoring. No queued/in-progress Actions run existed on `dev/github-work`.
- Added `stockSheetPartCounts` and deterministic `stockSheetPartChanges` to the stock-sheet group comparison. Part IDs moved between material/thickness groups now retain identity with explicit from/to group IDs; unchanged Parts remain count-only.
- Added a three-revision regression that checks the source-map audit's per-revision and project-wide unique Part counts, then compares r1→r2 and r2→r3 for added, removed, moved and unchanged Parts. Counts reconcile to both revision snapshots; input remains immutable.
- Changed files: `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Implementation commit: [65060046d16c3e93fbc3cf40e58295ffec64ae4f](https://github.com/Taylan789/MobilyaCAD/commit/65060046d16c3e93fbc3cf40e58295ffec64ae4f).
- Exact-SHA CI [#45375791634](https://github.com/Taylan789/MobilyaCAD/actions/runs/45375791634) passed. QA [#45375791806](https://github.com/Taylan789/MobilyaCAD/actions/runs/45375791806) passed 715/716 shared-domain tests; the sole failure was the new fixture's expected unchanged count (actual 3, expected 2).
- Pages build completed, but its exact-SHA gate failed and deployment was skipped [#45375791704](https://github.com/Taylan789/MobilyaCAD/actions/runs/45375791704). The failed implementation SHA was not published.
- Base SHA checks were successful before this change: CI [#45366454894](https://github.com/Taylan789/MobilyaCAD/actions/runs/45366454894), QA [#45366455124](https://github.com/Taylan789/MobilyaCAD/actions/runs/45366455124), Pages [#45366454872](https://github.com/Taylan789/MobilyaCAD/actions/runs/45366454872). Test site base: https://taylan789.github.io/MobilyaCAD/.
- AI Developer [#45338253254](https://github.com/Taylan789/MobilyaCAD/actions/runs/45338253254) failed with OpenRouter free-model daily HTTP 429; its integration/performance specialist job was skipped. No specialist branch/PR was found; no rerun, paid fallback, secret or quota setting was changed. Provider reset reported as 25 November 2026 03:00 TRT.
- Known limits: stock-sheet Part IDs are persisted source-group provenance, not proof of completeness against the current project Part snapshot. JSON/CSV comparison adapters remain fail-closed and specialist-owned; no frontend, adapter, benchmark, CNC/machine, secrets/settings or `main` changes.
- Next: exact-SHA CI/QA/Pages verification; then DOM-145 history-size/performance and fail-closed import/export boundaries.


## 24 Kasım 2026 13:27 TRT — DOM-144 VERIFIED

- Root cause: the three-revision fixture's r1→r2 transition retains three Parts in the same group (part-a, part-c and part-stay); the expected unchanged count was incorrectly set to two. The production result was correct and its from/to reconciliation passed.
- Corrected only the regression expectation to 3. No production code changed, and no test was removed or weakened.
- Correction commit: [90523051fafadda9001e7ad405628b5a63e8ff8e](https://github.com/Taylan789/MobilyaCAD/commit/90523051fafadda9001e7ad405628b5a63e8ff8e). Exact-SHA CI [#45376004983](https://github.com/Taylan789/MobilyaCAD/actions/runs/45376004983), QA [#45376004882](https://github.com/Taylan789/MobilyaCAD/actions/runs/45376004882) and Pages [#45376005022](https://github.com/Taylan789/MobilyaCAD/actions/runs/45376005022) all passed. QA: 221/221 unit + 716/716 domain; strict TypeScript, lint, production build and production audit 0 vulnerabilities. Test site deployed: https://taylan789.github.io/MobilyaCAD/. The initial 65060046 SHA was not deployed because one expected-count assertion failed; correction changed only the expected unchanged count from 2 to 3.
- Next: verify the correction SHA; only after CI, QA and production build gates pass may Pages deploy the updated test site.


## DOM-144 VERIFIED — 24 Kasım 2026 13:27 TRT

- Final correction commit: [90523051fafadda9001e7ad405628b5a63e8ff8e](https://github.com/Taylan789/MobilyaCAD/commit/90523051fafadda9001e7ad405628b5a63e8ff8e).
- Exact-SHA CI [#45376004983](https://github.com/Taylan789/MobilyaCAD/actions/runs/45376004983), QA [#45376004882](https://github.com/Taylan789/MobilyaCAD/actions/runs/45376004882) and Pages [#45376005022](https://github.com/Taylan789/MobilyaCAD/actions/runs/45376005022) all completed successfully.
- QA: 221/221 unit + 716/716 shared-domain tests; strict domain TypeScript, lint, production build and production dependency audit passed (0 production vulnerabilities).
- Test site deployed from the verified correction SHA: https://taylan789.github.io/MobilyaCAD/.
- Initial 65060046 implementation SHA had one test-only expectation error (three unchanged Parts, not two); it was not deployed. The correction commit changed only that expected count, with no test weakening.
- No frontend, JSON/CSV adapter, benchmark-owned file, CNC/machine output, secrets/settings or `main` changes.
- Next: DOM-145 history-size/performance bounds and fail-closed import/export limits; specialist-owned JSON/CSV group serializers remain blocked until a real specialist branch/PR is verified.


## 24 Kasım 2026 14:45 TRT — DOM-145 VERIFIED

- Base `dev/github-work` HEAD: `0450f958928183ed98b8014b6e9488d58fc3fb06`; current base CI #45377173510, QA #45377173553 and Pages #45377173673 were successful before this change. No queued/in-progress run existed on the owned branch; the AI Developer run was inactive and its free-model quota failure was left untouched.
- Added a shared 2,000-revision maximum to `validateProjectQuoteRevisionHistory`; the count is rejected before per-revision snapshot validation, and all callers (including project-v2 history reads/appends) inherit the same fail-closed rule.
- Added a 1 MiB UTF-8 byte limit to standalone quote-history JSON parse/serialize. Parsing rejects oversized input before `JSON.parse`; oversized serialization returns `json: null`; no truncation or partial history is emitted.
- Added regressions for the 2,001-revision boundary and a multi-byte UTF-8 payload whose JavaScript string length remains below 1 MiB while encoded bytes exceed it.
- Changed files: `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `domain/production/projectQuoteRevisionFile.ts`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Implementation commit: [ea8d1d6dbb25c9737347c66a357981c56a505cbc](https://github.com/Taylan789/MobilyaCAD/commit/ea8d1d6dbb25c9737347c66a357981c56a505cbc). Exact-SHA CI [#45388338099](https://github.com/Taylan789/MobilyaCAD/actions/runs/45388338099) passed; exact-SHA QA [#45388338060](https://github.com/Taylan789/MobilyaCAD/actions/runs/45388338060) passed; exact-SHA Pages [#45388338056](https://github.com/Taylan789/MobilyaCAD/actions/runs/45388338056) passed and deployed the same SHA. No local test runner was available in this automation; Actions is authoritative.
- QA evidence: 225/225 frontend unit tests and 718/718 shared-domain tests passed; strict shared-domain TypeScript, lint (34 warnings/0 errors), production build and production dependency audit (0 vulnerabilities) passed. The new revision-count and multi-byte UTF-8 regressions both passed.
- Known limits: no automatic history pruning/archive, no schema version bump, no frontend changes, no JSON/CSV comparison adapter or benchmark files changed. The 1 MiB guard applies to the standalone history JSON file; project-v2 embedded history inherits the 2,000 revision count guard through the shared validator.
- Test site: https://taylan789.github.io/MobilyaCAD/ — deployed from exact verified code/test SHA `ea8d1d6dbb25c9737347c66a357981c56a505cbc` via Pages [#45388338056](https://github.com/Taylan789/MobilyaCAD/actions/runs/45388338056).
- Next: DOM-146 revision-chain import/restore linkage audit; keep stock-sheet comparison JSON/CSV serialization with a verified specialist owner only.


## 24 Kasım 2026 15:39 TRT — DOM-146 VERIFIED

- Base `dev/github-work` HEAD: `366a2727976c658a7585607ba9eb8125061aec92`; branch HEAD ve beş hedef dosyanın blob SHA'ları yazma öncesinde yeniden okundu. Bu sırada sahip olunan dalda queued/in-progress Actions run bulunmadı.
- DOM-145 exact-SHA CI #45388338099, QA #45388338060 ve Pages #45388338056 başarılıydı; güncel base SHA 366a272 için CI #45388615961, QA #45388616004 ve Pages #45388616015 de başarılı.
- Import ve project-v2 restore yolları zaten ortak domain geçmiş doğrulayıcısını kullanıyor; üretim davranışını değiştirmek yerine eksik uçtan uca regresyon kanıtı eklendi. İki yeni test, kopuk `previousRevisionId` zincirini ve snapshot `lineSources[].costLineId` bozulmasını hem standalone import hem proje geri yükleme sırasında reddeder; hiçbirinde kısmi geçmiş/proje dönmez ve hedef girdi değişmez.
- Değişen dosyalar: `domain/production/projectQuoteRevisionProjectFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Implementation commit: [b0bf259cb5b68b61ad69f3c2bb4ba6963cac3992](https://github.com/Taylan789/MobilyaCAD/commit/b0bf259cb5b68b61ad69f3c2bb4ba6963cac3992). Exact-SHA CI [#45396661732](https://github.com/Taylan789/MobilyaCAD/actions/runs/45396661732), QA [#45396661870](https://github.com/Taylan789/MobilyaCAD/actions/runs/45396661870) ve Pages [#45396661726](https://github.com/Taylan789/MobilyaCAD/actions/runs/45396661726) başarılı; Pages aynı SHA'yı deploy etti.
- Bilinen sınırlar: frontend/**, JSON/CSV comparison adapter, benchmark, CNC/makine çıktısı ve main dalı değiştirilmedi. Integration/Performance uzman dalı bulunmadı; PERF-001/INT-002 uzman sahipliğinde kalıyor. AI Developer #45338253254 OpenRouter free-model daily HTTP 429 nedeniyle başarısız; uzman job atlandı, ücretli fallback veya kota/secrets değişikliği yapılmadı.
- QA kanıtı: 225/225 frontend unit + 720/720 domain test; strict domain TypeScript, lint 34 warnings/0 errors, production build ve production dependency audit (0 vulnerabilities) başarılı. İki yeni import/restore bağlantı regresyonu geçti.
- Test sitesi: https://taylan789.github.io/MobilyaCAD/ — exact verified SHA b0bf259 üzerinden Pages [#45396661726](https://github.com/Taylan789/MobilyaCAD/actions/runs/45396661726) ile deploy edildi.
- Sonraki görev: DOM-147 project-v2 append derin kopya/immutability sınırı; uzman adapter işleri için gerçek branch/PR kanıtını bekle.

## 24 Kasım 2026 16:32 TRT — DOM-147 implementation (verification pending)

- Base `dev/github-work` HEAD: `ba2d0f263b4310a29bd5b5523de83789fce7feb0`. Branch HEAD ve altı hedef dosyanın blob SHA'ları yazma öncesinde yeniden okundu; owned branch üzerinde queued/in-progress Actions run bulunmadı.
- Base SHA CI [#45396997065](https://github.com/Taylan789/MobilyaCAD/actions/runs/45396997065), QA [#45396997090](https://github.com/Taylan789/MobilyaCAD/actions/runs/45396997090) ve Pages [#45396997357](https://github.com/Taylan789/MobilyaCAD/actions/runs/45396997357) başarılıydı. QA kanıtı: 225/225 frontend + 720/720 domain test, strict TypeScript, lint 34 warning/0 error, production build ve production dependency audit 0 vulnerability.
- DOM-147, `appendProjectQuoteRevisionToProjectFile` için import yolunda zaten kullanılan `cloneAndFreezeProjectEnvelope` sınırını uygular. Başarılı append nested project verisini girişten ayırır ve dondurur; cyclic/non-JSON envelope `blocked` döner.
- Yeni regresyonlar: nested room/furniture/material/custom metadata referans ayrımı ve deep-freeze; non-JSON/cyclic envelope için `project: null`, `history: null`, input immutability.
- Değişen dosyalar: `domain/production/projectQuoteRevisionProjectFile.ts`, `domain/production/projectQuoteRevisionProjectFileImportImmutability.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Implementation commit: [61184f659213ce56b2e4c7c961ba58f963366f4d](https://github.com/Taylan789/MobilyaCAD/commit/61184f659213ce56b2e4c7c961ba58f963366f4d). Exact-SHA CI [#45405142317](https://github.com/Taylan789/MobilyaCAD/actions/runs/45405142317), QA [#45405142329](https://github.com/Taylan789/MobilyaCAD/actions/runs/45405142329) ve Pages [#45405142314](https://github.com/Taylan789/MobilyaCAD/actions/runs/45405142314) successful; Pages aynı SHA'yı https://taylan789.github.io/MobilyaCAD/ adresine deploy etti.
- QA kanıtı: 225/225 frontend unit + 722/722 domain test; iki DOM-147 regresyonu geçti; strict TypeScript, lint 34 warnings/0 errors, production build ve production dependency audit (0 vulnerabilities) başarılı. CI build/lint ve Pages build/deploy de başarılı. Yerel test runner kullanılmadı; Actions authoritative doğrulama kaynağıdır.
- Bilinen sınırlar: frontend/**, JSON/CSV comparison adapter, benchmark, CNC/makine çıktısı ve `main` değiştirilmedi. Integration/Performance specialist branch/job doğrulanmadı; INT-002/PERF-001 uzman sahipliğinde kalıyor. AI Developer #45338253254 OpenRouter free-model günlük kotası HTTP 429 nedeniyle başarısız; kota reseti bekleniyor, rerun/ücretli fallback/secrets değişikliği yapılmadı.
- Sonraki görev: DOM-148 adversarial project-envelope JSON sınır testleri; ardından yalnızca gerçek uzman sahipliği ve round-trip kanıtı geldiğinde DOM-143C-json/INT-002 adapter işi.


## 24 Kasım 2026 17:37 TRT — DOM-148 VERIFIED

- Base `dev/github-work` HEAD: `7f050c53ca1d68394280fa488bc6f1335be8e438`; implementation commit: [7f050c53ca1d68394280fa488bc6f1335be8e438](https://github.com/Taylan789/MobilyaCAD/commit/7f050c53ca1d68394280fa488bc6f1335be8e438).
- Exact-SHA CI [#45415951229](https://github.com/Taylan789/MobilyaCAD/actions/runs/45415951229), QA [#45415951209](https://github.com/Taylan789/MobilyaCAD/actions/runs/45415951209) and Pages [#45415951415](https://github.com/Taylan789/MobilyaCAD/actions/runs/45415951415) all succeeded.
- QA: 228/228 frontend unit tests and 726/726 shared-domain tests passed; all four DOM-148 regressions passed. Strict domain TypeScript, lint (34 warnings / 0 errors), production build and production dependency audit (0 vulnerabilities) passed.
- Test site deployed from the exact verified implementation SHA: https://taylan789.github.io/MobilyaCAD/.
- Changed files: `domain/production/projectQuoteRevisionProjectFileImportImmutability.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Production behavior and JSON schema were unchanged; no tests were removed/weakened. No frontend, adapter/performance-owned file, CNC/machine output, secrets/settings or `main` changes.
- Known limits: specialist Integration/Performance branch/PR remains unverified; INT-002/PERF-001 remain specialist-owned. AI Developer [#45338253254](https://github.com/Taylan789/MobilyaCAD/actions/runs/45338253254) failed on OpenRouter free-model daily HTTP 429; no rerun or paid fallback was used.
- Next: DOM-149 — assess project-envelope size/depth resource guards without changing the standalone-history 1 MiB limit.


## 24 Kasım 2026 19:40 TRT — DOM-150 VERIFIED

- Base `dev/github-work` HEAD: `7647af2e293ffa7acd76535915e435a5ce49f954`; base exact-SHA CI [#45433287316](https://github.com/Taylan789/MobilyaCAD/actions/runs/45433287316), QA [#45433287250](https://github.com/Taylan789/MobilyaCAD/actions/runs/45433287250) ve Pages [#45433287402](https://github.com/Taylan789/MobilyaCAD/actions/runs/45433287402) başarılıydı; branch üzerinde aktif run yoktu.
- Read API'deki boşluk: `readProjectQuoteRevisionHistoryFromProjectFile` yalnızca üst seviye v2 format/projectId ve history alanını doğruluyor, tam proje zarfına DOM-149 kaynak limitlerini uygulamıyordu.
- Uygulama: public read, history validation öncesinde aynı 16 MiB UTF-8 / 64-level resource guard'ını çalıştırır. Append/import, zaten `cloneAndFreezeProjectEnvelope` ile doğrulanmış immutable clone üzerinde internal helper kullanır; gereksiz tekrar taraması yapılmaz. Yeni append/import sonucu için son envelope guard korunur.
- Yeni testler: exact 16 MiB read kabulü; +1 byte read block; exact 64-level kabulü; 65-level block; JSON v1 legacy read preservation; accessor getter'ın çağrılmaması ve kaynak değişmezliği.
- Implementation commit: [36d38aec](https://github.com/Taylan789/MobilyaCAD/commit/36d38aec3199a2b76f9397bcfb4a30bd9b20fe84). Changed files: `domain/production/projectQuoteRevisionProjectFile.ts`, `domain/production/projectQuoteRevisionProjectFileResourceLimits.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Exact-SHA CI [#45441047955](https://github.com/Taylan789/MobilyaCAD/actions/runs/45441047955) passed; QA [#45441047792](https://github.com/Taylan789/MobilyaCAD/actions/runs/45441047792) passed: 239/239 frontend unit + 733/733 domain tests; strict domain TypeScript, lint 36 warnings/0 errors, production build and production dependency audit (0 vulnerabilities) passed.
- Exact-SHA Pages [#45441047926](https://github.com/Taylan789/MobilyaCAD/actions/runs/45441047926) passed its CI/QA gate, site build, artifact upload and deployment. Test site: https://taylan789.github.io/MobilyaCAD/.
- Known limits: no separate restore API exists; current import function already checks target and merged envelope. Full project schema validation remains the main parser's responsibility. No frontend, JSON/CSV adapter, benchmark, CNC/machine, secrets/settings or `main` changes.
- Latest AI Developer [#45338253254](https://github.com/Taylan789/MobilyaCAD/actions/runs/45338253254) failed due OpenRouter free-model daily HTTP 429 (limit 50, remaining 0); specialist job skipped. No rerun or paid fallback.
- Next: DOM-151 — verify the full project parser/save-load path preserves quote history and unknown envelope metadata without changing JSON v1 compatibility.


## 24 Kasım 2026 21:04–21:15 TRT — DOM-151 DOMAIN SLICE VERIFIED

- Base dev/github-work HEAD: c2c8602d0726b60ffad5e3007633c3f598f0793c; base exact-SHA CI #45452648538, QA #45452648463 ve Pages #45452648316 başarılıydı; base SHA üzerinde aktif CI/QA/Pages yoktu.
- Implementation commit: [748d9aa4c2101d62fb137532b4d2408ec9193900](https://github.com/Taylan789/MobilyaCAD/commit/748d9aa4c2101d62fb137532b4d2408ec9193900). Yeni domain test dosyası, production-domain contract, roadmap, coordination board ve progress kaydı eklendi.
- İlk QA #45456898652, 733/734 domain test ile başarısız oldu: fixture'ın quote snapshot sonucu empty idi, test ready bekliyordu. CI #45456898432 başarılıydı; Pages #45456898370 exact-SHA gate nedeniyle başarısız oldu ve bu SHA yayınlanmadı. Log incelendi; test fixture'ına açık quote adjustment eklendi.
- Correction commit: [640dbf51c225b5595fa7c706901f4749bc8cc138](https://github.com/Taylan789/MobilyaCAD/commit/640dbf51c225b5595fa7c706901f4749bc8cc138). Testler silinmedi veya gevşetilmedi.
- Final exact-SHA CI [#45457153776](https://github.com/Taylan789/MobilyaCAD/actions/runs/45457153776), QA [#45457153728](https://github.com/Taylan789/MobilyaCAD/actions/runs/45457153728) ve Pages [#45457153747](https://github.com/Taylan789/MobilyaCAD/actions/runs/45457153747) başarılı. QA: 242/242 frontend + 735/735 domain; DOM-151 JSON v2 2→3 revision, unknown metadata ve own __proto__ round-trip ile v1 legacy testleri geçti; strict TypeScript, lint 36 uyarı/0 hata, production build ve audit 0 açık production vulnerability.
- Test sitesi exact-SHA Pages deployment ile https://taylan789.github.io/MobilyaCAD/ adresine güncellendi. Bu domain/test/dokümantasyon dilimi görünür frontend tasarımını değiştirmez.
- Bilinen sınır: frontend/src/engine/projectFile.ts halen JSON v1 parser/serializer; v2 quote history ve unknown top-level metadata editörün save/open akışına henüz bağlı değil. frontend/** UI sahibinde; INT-003 UI-owned handoff olarak READY. Tam uygulama save/load entegrasyonu tamamlandı iddiası yok.
- AI Developer [#45450013010](https://github.com/Taylan789/MobilyaCAD/actions/runs/45450013010) OpenRouter free-model daily quota HTTP 429 (limit 50, remaining 0) ile başarısız; log reset zamanını 25 Kasım 2026 03:00 TRT olarak verdi. Kota tükenmişken rerun yapılmadı; ücretli fallback, secret veya kota ayarı değiştirilmedi.
- Integration/Performance job .github/workflows/ai-developer.yml içinde if: false; uzman branch/PR bulunamadı. INT-002/PERF-001 uzman sahipliğinde kaldı. No frontend, adapter, benchmark, CNC/machine, secrets/settings or main changes.
- Next: INT-003 UI-owned v2 project parser/save/open integration; then DOM-152 exact editor save/reopen round-trip. INT-002/PERF-001 and QA-003 remain specialist/QA-owned.

## 24 Kasım 2026 23:31 TRT — DOM-152 VERIFIED

- Base `dev/github-work` HEAD: `c3700e533791b6dacce0e58aea236bab82bcccc3`; implementation commit: [dd8061718c88b2e0ddad2f6994a64a3362c88726](https://github.com/Taylan789/MobilyaCAD/commit/dd8061718c88b2e0ddad2f6994a64a3362c88726).
- Write-time preflight re-read the owned branch and all six target blob SHAs; no queued/in-progress Actions run existed. No frontend, adapter, benchmark, CNC/machine, secrets/settings or `main` changes.
- `inspectProjectEnvelope` previously read `format`, `formatVersion` and `projectId` directly, which could execute own or inherited accessors before the later JSON descriptor validator rejected the envelope. It now accepts only own, enumerable data descriptors for those discriminator fields.
- Added six regressions across read and append entry points: own and inherited accessors for all three discriminator fields. All assert zero getter calls, blocked status and no partial project/history.
- Exact-SHA CI [#45482452559](https://github.com/Taylan789/MobilyaCAD/actions/runs/45482452559) passed. Exact-SHA QA [#45482452470](https://github.com/Taylan789/MobilyaCAD/actions/runs/45482452470) passed: 245/245 frontend unit + 737/737 shared-domain tests; strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production dependency audit (0 vulnerabilities).
- Exact-SHA Pages [#45482452461](https://github.com/Taylan789/MobilyaCAD/actions/runs/45482452461) passed its CI/QA gate, site build, artifact upload and deployment. Test site: https://taylan789.github.io/MobilyaCAD/.
- Known performance note: production build still reports a 1.69 MB minified JS entry chunk (>500 kB warning); no bundle split or viewport profiling was attempted in this domain security slice. INT-002/PERF-001 remain specialist-owned; no `agent/integration-performance-*` branch was found. AI Developer [#45450013010](https://github.com/Taylan789/MobilyaCAD/actions/runs/45450013010) remains blocked by OpenRouter free-model daily HTTP 429 until 25 November 2026 03:00 TRT; no rerun, paid fallback, secret or quota change.
- INT-003 remains UI-owned: [PR #206](https://github.com/Taylan789/MobilyaCAD/pull/206) is still draft and not mergeable; its scope is limited to `frontend/src/engine/projectFile.ts` and `frontend/tests/projectFileV2Envelope.test.mjs`. This domain commit does not claim editor save/open v2 integration is complete.
- Next: INT-003 UI parser/save/open integration; then DOM-153 exact editor v2 append/save/reopen/append round-trip. No manual user test is required for this domain slice; exact-SHA Actions are authoritative.


## 25 Kasım 2026 00:54 TRT — DOM-154 implementation (verification pending)

- Base dev/github-work HEAD: c18830a08e9958b967acec179eedd0e8e28307d0. Write-time preflight re-read the branch HEAD, current target blob SHAs and Actions state; no active AI Developer or QA run existed.
- Code change: validateProjectQuoteRevisionHistory, createProjectQuoteRevision and appendProjectQuoteRevision now copy unknown inputs through own enumerable data descriptors before reading fields. Object copies use null prototypes so inherited getters cannot supply missing optional values.
- Regressions cover own top-level, inherited top-level, nested snapshot, direct create and append accessors; every getter call count must remain zero and each operation must return blocked without partial history.
- Changed files: domain/production/projectQuoteRevision.ts, domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, PRODUCT_ROADMAP.md, AI_COORDINATION.md, AI_PROGRESS.md.
- First implementation commit [6ecde75](https://github.com/Taylan789/MobilyaCAD/commit/6ecde75d272e7337b7f73b6955eacf1e96d64594) passed exact-SHA CI [#45496632246](https://github.com/Taylan789/MobilyaCAD/actions/runs/45496632246), QA [#45496632307](https://github.com/Taylan789/MobilyaCAD/actions/runs/45496632307) and Pages [#45496632088](https://github.com/Taylan789/MobilyaCAD/actions/runs/45496632088); QA 245/245 frontend + 738/738 domain.
- Known limits: this does not prevent JavaScript Proxy reflection traps; it rejects accessor descriptors, custom prototypes, symbols, non-enumerable fields, sparse arrays, cycles, non-finite numbers and depth above 64 total object/array levels. No frontend, adapter, benchmark, CNC/machine, secrets/settings or main changes.
- AI Developer run [#45450013010](https://github.com/Taylan789/MobilyaCAD/actions/runs/45450013010) failed after retry with OpenRouter free-tier daily HTTP 429 (limit 50, remaining 0; reset 25 November 2026 03:00 TRT). The failed job log was inspected; no rerun or paid fallback was attempted before reset. Integration/Performance job is disabled in the workflow and no specialist branch was found.
- Next: UI-owned INT-003 parser/save/open integration remains in draft PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206); then DOM-153 editor save/reopen round-trip. INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked.


## 25 Kasım 2026 01:02 TRT — DOM-154 boundary correction (verification pending)

- Prior implementation [6ecde75](https://github.com/Taylan789/MobilyaCAD/commit/6ecde75d272e7337b7f73b6955eacf1e96d64594) passed exact-SHA CI [#45496632246](https://github.com/Taylan789/MobilyaCAD/actions/runs/45496632246), QA [#45496632307](https://github.com/Taylan789/MobilyaCAD/actions/runs/45496632307) and Pages [#45496632088](https://github.com/Taylan789/MobilyaCAD/actions/runs/45496632088). QA: 245/245 frontend + 738/738 domain tests; strict domain TypeScript, lint 36 warnings/0 errors, production build and production dependency audit (0 vulnerabilities).
- Review found two boundary details before finalizing: the depth counter needed to count the root as level 1, and the internal normalized revision input needed an own optional sourceIntegrityVersion property even when undefined.
- Correction sets the exact boundary to 64 total object/array levels and adds regressions for 64/65 levels plus an Object.prototype getter on the omitted optional marker.
- Boundary correction commit [f5d8581](https://github.com/Taylan789/MobilyaCAD/commit/f5d8581d9dd250dacd410136a0755d693dc18c98) passed exact-SHA CI [#45497019522](https://github.com/Taylan789/MobilyaCAD/actions/runs/45497019522), QA [#45497019530](https://github.com/Taylan789/MobilyaCAD/actions/runs/45497019530) and Pages [#45497019534](https://github.com/Taylan789/MobilyaCAD/actions/runs/45497019534). QA: 245/245 frontend + 740/740 domain; strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production dependency audit (0 vulnerabilities). Test site deployed from the verified correction SHA: https://taylan789.github.io/MobilyaCAD/.


## 25 Kasım 2026 01:06 TRT — DOM-155 VERIFIED

- Base `dev/github-work` HEAD: `2615c058d8b544239b4062e6ec8b4defc606177b`; write preflight re-read the branch HEAD and all six target blob SHAs immediately before creating the commit. No active CI, QA, AI Developer or Pages run was present.
- Domain change: `validateProjectQuoteRevisionHistory` now checks the own enumerable data descriptor for `revisions` and its own array-length descriptor before recursively copying revision entries. Histories above 2,000 are blocked before nested payload traversal; the original post-copy count/schema check remains.
- Regression coverage: exactly 2,000 entries continue to schema validation; 2,001 entries are rejected with the limit diagnostic before a nested accessor is traversed; an accessor-backed `revisions` property is not invoked.
- Changed files: `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Exact-SHA CI [#45498324216](https://github.com/Taylan789/MobilyaCAD/actions/runs/45498324216), QA [#45498324252](https://github.com/Taylan789/MobilyaCAD/actions/runs/45498324252) and Pages [#45498324257](https://github.com/Taylan789/MobilyaCAD/actions/runs/45498324257) all succeeded. QA: 245/245 frontend + 740/740 domain tests; strict domain TypeScript, lint 36 warnings/0 errors, production build and production dependency audit (0 vulnerabilities). Test site deployed from the verified SHA: https://taylan789.github.io/MobilyaCAD/.
- Known limits: JavaScript Proxy reflection traps are not suppressed; this count preflight does not replace the existing standalone/project-v2 byte guards. No frontend, adapter, benchmark, CNC/machine, secrets/settings or `main` files were changed.
- Next: verify exact-SHA Actions; keep INT-003 with the UI owner, then continue to DOM-153 after editor integration. INT-002/PERF-001 remain specialist-owned.


## 25 Kasım 2026 08:56 TRT — DOM-160 implementation (verified after correction)

- Base `dev/github-work` HEAD: `cdf4b0345cc91a792b11db0b59e04bbca659e13f`; pre-write file SHA checks: code `ee83e1aafd46270fd4d71138e200ae9ac76a2fd4`, test `db174fb234d251a20c8acf7f92cdaf731db899b7`, contract `8837d3821765229691df10478b743c3ed644ba90`, coordination `66e06801892c270e57774beb9d174656b79ec6e9`, roadmap `85191f288f0158545e41feda61ac24dbf79716bd`, progress `53bbac9be17164533e22a41b52b001313f460654`. No active CI, QA, AI Developer or Pages run existed at preflight.
- Domain change: JSON v2 edge-band roll-pricing reads now use own enumerable data descriptors; v2 writes clone/freeze the complete project envelope with the same 16 MiB UTF-8 / 64-level bound as quote-history project envelopes. Pricing input is descriptor-cloned before validation. Nested project metadata no longer aliases the source object.
- Regression coverage added for own/inherited envelope and nested pricing accessors (zero getter calls), Proxy reflection failures (blocked result, no exception escape), deep clone/freeze, own `__proto__` metadata, and 16 MiB/64-depth limits.
- Changed files: `domain/production/projectEdgeBandingRollPricingProjectFile.ts`, `domain/production/projectEdgeBandingRollPricingProjectFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- First exact-SHA CI [#45557729163](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557729163) succeeded. QA [#45557728923](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557728923) failed 751/752: the Proxy test expected a read-only API to invoke an ownKeys trap it did not need to enumerate. Production code was not weakened; the test now checks descriptor-trap failures on read/write and ownKeys-trap failure on write. Pages [#45557728945](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557728945) failed its exact-SHA QA gate; this SHA was not deployed. Physical CNC/roll supplier validation is not part of this domain safety slice.
- Latest AI Developer run [#45526607336](https://github.com/Taylan789/MobilyaCAD/actions/runs/45526607336) failed with OpenRouter free-tier daily HTTP 429 (limit 50, remaining 0; reset 26 November 2026 03:00 TRT). No rerun or paid fallback was attempted before the published reset; integration/performance specialist job was skipped. INT-003 remains UI-owned in draft [PR #206](https://github.com/Taylan789/MobilyaCAD/pull/206); DOM-153 remains dependent on that editor integration.
- Next: verify this exact SHA; keep INT-003 with the UI owner, then implement DOM-153 editor append → save → reopen → append only after the UI handoff is complete.


## 25 Kasım 2026 — DOM-160 QA correction (verified)

- Failed test was isolated from [QA #45557728923](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557728923), job 139013738201: 751/752 domain tests passed. The only failure was a test expectation, not a production regression: the read API checks own descriptors for known fields and does not enumerate unrelated project keys, so an ownKeys-only Proxy trap is not invoked on that read path.
- Correction preserves production behavior and strengthens the test's precision: a getOwnPropertyDescriptor trap must produce blocked for read and write; an ownKeys trap must produce blocked for the full-envelope write clone. No assertion or existing test was removed or relaxed.
- The initial CI [#45557729163](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557729163) passed. Initial Pages [#45557728945](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557728945) failed its exact-SHA QA gate; the unverified SHA was not deployed.
- Test correction commit: [357198f](https://github.com/Taylan789/MobilyaCAD/commit/357198fda15f71ae10aabf0a541174fcd05ebe19). Exact-SHA CI [#45557877841](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557877841), QA [#45557878887](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557878887), and Pages [#45557877766](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557877766) all succeeded; QA 272 frontend + 752 domain, strict TypeScript, lint 36 warnings/0 errors, production build, production audit 0 vulnerabilities. The verified test-site deployment is https://taylan789.github.io/MobilyaCAD/.

## 25 Kasım 2026 10:53 TRT — DOM-162 implementation (verification pending)

- Base branch: `dev/github-work`; exact pre-write HEAD `fda35c4b61aae9fea128d3eb7b21b359df8bdf51`. Immediately before writes, all six target blob SHAs were re-read and matched; no queued/in-progress Actions run existed.
- Latest verified base evidence: CI [#45571389399](https://github.com/Taylan789/MobilyaCAD/actions/runs/45571389399), QA [#45571389330](https://github.com/Taylan789/MobilyaCAD/actions/runs/45571389330), Pages [#45571389340](https://github.com/Taylan789/MobilyaCAD/actions/runs/45571389340) succeeded on the same SHA. QA: 283/283 frontend + 754/754 domain; strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production audit 0 vulnerabilities.
- Domain behavior: quote snapshot request, catalog-version records and material-cost-basis metadata now copy only own enumerable data descriptors into null-prototype records before field reads. Own accessors, symbols, non-enumerable fields and custom prototypes are blocked. Proxy reflection errors are caught and returned as blocked with null quote/snapshot.
- Regressions added: own top-level accessor; inherited Object.prototype pricing-mode getter; nested catalog accessor; nested material-cost-basis accessor; getPrototypeOf/ownKeys/getOwnPropertyDescriptor trap failures; null-prototype request/catalog compatibility.
- Changed files: `domain/production/projectQuotePricingSnapshot.ts`, `domain/production/projectQuotePricingSnapshot.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- First implementation commit: [537c447](https://github.com/Taylan789/MobilyaCAD/commit/537c447eedfed46c2c81cadc397e1a23a5713d48). CI passed; QA found one downstream inherited-getter leak (759/760); Pages correctly skipped deployment. No frontend, adapter/performance-owned, CNC/machine, secrets/settings or `main` changes.
- AI Developer [#45526607336](https://github.com/Taylan789/MobilyaCAD/actions/runs/45526607336) failed with OpenRouter free-tier daily HTTP 429 (remaining 0; reset 26 Kasım 2026 03:00 TRT). It was not rerun before reset. Integration/Performance job is disabled in `.github/workflows/ai-developer.yml` and no specialist branch was found. UI-owned INT-003 [PR #206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and intentionally unmerged.
- Known limit: nested production reports, price tables, work-item/roll arrays and stock-sheet reports remain validated by downstream domain APIs; this slice does not claim recursive sanitization, Proxy suppression or physical CNC validation.
- Next: verify this exact SHA; then continue INT-003 handoff and DOM-153 only after editor save/open integration is complete.

## 25 Kasım 2026 10:55 TRT — DOM-162 QA correction (verification pending)

- First implementation commit [537c447](https://github.com/Taylan789/MobilyaCAD/commit/537c447eedfed46c2c81cadc397e1a23a5713d48): CI [#45572449314](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572449314) passed; QA [#45572449465](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572449465) failed 759/760 domain tests. One new test proved that an ordinary empty options object still inherited Object.prototype.edgeBandingPricingMode inside the downstream quote calculator.
- Pages [#45572449362](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572449362) built the site but its exact-SHA QA gate failed; deployment was skipped. The failed SHA was not published.
- Correction: both resolved roll options and the internal material-cost-basis request are now null-prototype records. The inherited getter test covers normal quote and material-cost-basis paths. No test/assertion was removed or relaxed.
- Changed files in correction: `domain/production/projectQuotePricingSnapshot.ts`, `domain/production/projectQuotePricingSnapshot.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Correction commit: [25f04468](https://github.com/Taylan789/MobilyaCAD/commit/25f044686aa7cbed89ed73d0bd8285a09908fe8e). Exact-SHA CI [#45572928664](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572928664), QA [#45572928650](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572928650) and Pages [#45572928855](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572928855) all passed. No frontend, adapter/performance-owned, CNC/machine, secrets/settings or `main` changes.
- Next: inspect the correction's exact-SHA Actions; publish only after CI, QA and Pages all pass.

## 25 Kasım 2026 11:00 TRT — DOM-162 VERIFIED

- Final code/test correction commit [25f04468](https://github.com/Taylan789/MobilyaCAD/commit/25f044686aa7cbed89ed73d0bd8285a09908fe8e); it includes descriptor-safe request/catalog/material-basis records and null-prototype resolved roll options plus the material-basis internal request.
- The first implementation [537c447](https://github.com/Taylan789/MobilyaCAD/commit/537c447eedfed46c2c81cadc397e1a23a5713d48) passed CI but QA found one real inherited-getter leak in the downstream options object (759/760). That SHA was not deployed. The correction covers both normal and material-cost-basis quote paths; no test was removed or weakened.
- Exact-SHA CI [#45572928664](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572928664), QA [#45572928650](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572928650) and Pages [#45572928855](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572928855) all succeeded. QA: 283/283 frontend + 760/760 domain tests; strict shared-domain TypeScript, lint 36 warnings/0 errors, production build, production dependency audit 0 vulnerabilities.
- Test site deployed from verified SHA: https://taylan789.github.io/MobilyaCAD/.
- Changed files: `domain/production/projectQuotePricingSnapshot.ts`, `domain/production/projectQuotePricingSnapshot.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- No frontend, adapter/performance-owned file, CNC/machine output, secrets/settings or `main` changes. Nested production reports/tables remain the responsibility of downstream validators; physical production/CNC validation is not claimed.
- Next: UI-owned INT-003 JSON v2 editor save/open integration; then DOM-153 append → save → reopen → append contract. Keep INT-003 PR #206 draft until App.tsx owners complete; specialist INT-002/PERF-001 remains unverified/disabled.


## 25 Kasım 2026 11:23 TRT — DOM-163 implementation (verification pending)

- Base dev/github-work HEAD: 952d485b4992c61426de2380ea96a7fbb3d4e689. Write preflight re-read the branch ref, all six target blob SHAs and Actions state; no active CI, QA, AI Developer or Pages run existed.
- Domain change: stock-sheet purchase report input is now copied through own enumerable data descriptors before any material-cost-basis or quote snapshot consumer reads it. Nested accessors, inherited values, custom prototypes, symbol/non-enumerable fields, sparse/extended arrays, cycles, non-JSON values, oversized depth/node/UTF-8 payload and throwing Proxy reflection traps fail closed.
- The same bounded clone is used by the material-cost calculator and the final snapshot group/provenance projection; the raw nested report is not read again.
- Regressions cover nested group accessor, source Part array index accessor, Object.prototype inherited sheetCount, Proxy prototype reflection failure, depth 64/65 and payload size over 16 MiB. Existing valid stock-sheet and net-consumption snapshot cases remain in the suite.
- Changed files: domain/production/projectQuotePricingSnapshot.ts, domain/production/projectQuotePricingSnapshot.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- Implementation commit: [ae76e538](https://github.com/Taylan789/MobilyaCAD/commit/ae76e538fcbd1aa60b22a5d42c602b04e58e4d42). Exact-SHA CI [#45576697914](https://github.com/Taylan789/MobilyaCAD/actions/runs/45576697914), QA [#45576697866](https://github.com/Taylan789/MobilyaCAD/actions/runs/45576697866) and Pages [#45576697868](https://github.com/Taylan789/MobilyaCAD/actions/runs/45576697868) all succeeded. QA: 283/283 frontend + 763/763 domain tests; strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production-only dependency audit 0 vulnerabilities. Test site deployed: https://taylan789.github.io/MobilyaCAD/. Build reports main JS chunk 1.698 MB (475 kB gzip) and a Vite >500 kB chunk warning; viewport p95 and memory remain NOT MEASURED.
- No frontend, adapter/performance-owned, CNC/machine, secrets/settings or main changes. UI-owned INT-003 PR #206 remains draft; no specialist agent/integration-performance branch was found.
- Next: inspect exact-SHA Actions, then audit DOM-164 nested quote-adjustment/report inputs without touching UI or adapter ownership.


## 25 Kasım 2026 11:31 TRT — DOM-163 VERIFIED

- Exact implementation commit: [ae76e538](https://github.com/Taylan789/MobilyaCAD/commit/ae76e538fcbd1aa60b22a5d42c602b04e58e4d42).
- CI [#45576697914](https://github.com/Taylan789/MobilyaCAD/actions/runs/45576697914) passed. QA [#45576697866](https://github.com/Taylan789/MobilyaCAD/actions/runs/45576697866) passed 283/283 frontend + 763/763 domain tests, strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities).
- Pages [#45576697868](https://github.com/Taylan789/MobilyaCAD/actions/runs/45576697868) passed the exact-SHA CI/QA gate and deployed this SHA to https://taylan789.github.io/MobilyaCAD/.
- Build baseline: main JS chunk 1.698 MB (475 kB gzip), CSS 430.45 kB; Vite emitted the existing >500 kB chunk warning. Viewport p95, scene update latency and memory remain NOT MEASURED; 10/10 reliability/performance gate stays unchecked.
- The new regressions prove nested group/sourcePartIds accessors are not invoked, inherited sheetCount cannot supply a missing value, Proxy prototype reflection failures block without escaping, depth 64 is accepted/65 blocked and payload above 16 MiB is blocked. Existing stock-sheet and net-consumption snapshot tests remain green.
- AI Developer [#45526607336](https://github.com/Taylan789/MobilyaCAD/actions/runs/45526607336) remains failed on OpenRouter free-tier daily HTTP 429 (remaining 0; reset 26 Kasım 2026 03:00 TRT); no premature rerun, quota purchase or secret change. Integration/Performance job remains disabled and no specialist branch exists. UI-owned INT-003 [PR #206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft; no merge attempted.
- Next: DOM-164 nested quote-adjustment and remaining public quote input boundary audit; UI-owned INT-003 save/open integration stays separate.


## 25 Kasım 2026 15:16 TRT — DOM-166 public quote input boundary

- **Branch:** `dev/github-work` only. Implementation commit: [ca1a3768dad42cf7dec91be5ba6bbeb2c91caab8](https://github.com/Taylan789/MobilyaCAD/commit/ca1a3768dad42cf7dec91be5ba6bbeb2c91caab8). Test expectation correction: [15583066d9f77a243c03a74d083154a826a55439](https://github.com/Taylan789/MobilyaCAD/commit/15583066d9f77a243c03a74d083154a826a55439).
- **Changed files:** `domain/production/projectQuotePricingSnapshot.ts`, `domain/production/projectQuotePricingSnapshot.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. The correction commit changed the domain test and coordination/roadmap evidence only. No `frontend/**` files changed.
- **Capability delivered:** `productionReport`, `consumptionPriceTable`, `workItems` and `tariffTable` are copied through own enumerable data descriptors before downstream quote calculators run. The four sources share a 64-depth, 250,000-node and 16 MiB UTF-8 JSON budget. Accessors, inherited-only fields, custom prototypes, sparse/extended arrays, cycles and Proxy reflection failures fail closed without a partial quote.
- **Automated verification:** CI [#45611964638](https://github.com/Taylan789/MobilyaCAD/actions/runs/45611964638) success; QA [#45611964676](https://github.com/Taylan789/MobilyaCAD/actions/runs/45611964676) success — frontend 294/294 and domain 781/781, shared-domain TypeScript, lint, production build and production dependency audit all passed; Pages [#45611964911](https://github.com/Taylan789/MobilyaCAD/actions/runs/45611964911) success for exact SHA `15583066d9f77a243c03a74d083154a826a55439`.
- **Deployment:** https://taylan789.github.io/MobilyaCAD/ — exact-SHA deployment reported success by GitHub Pages.
- **Correction history:** first implementation SHA `ca1a3768` had CI success but QA 779/781 because two new assertions expected `quoteSummary: null` where the existing API correctly returns a blocked summary, and used a mismatched Turkish diagnostic regex. The test expectations were corrected; the first SHA was not deployed. The corrected SHA passed all checks and was deployed.
- **Known constraints:** this boundary accepts JSON-like source inputs only; it does not add price defaults, currency conversion, CNC operations, machine postprocessors or physical-production guarantees. Those remain explicit catalogue/operator inputs and human verification. No UI changes were made.
- **Other agent status:** AI Developer run [#45594366361](https://github.com/Taylan789/MobilyaCAD/actions/runs/45594366361) failed because OpenRouter returned HTTP 429 `free-models-per-day`, limit 50/remaining 0; reset timestamp resolves to 26 Nov 2026 03:00 TRT. No rerun was attempted because the daily quota had not reset and paid credits are not authorized. Integration/performance specialist job was skipped and no `integration-performance` branch was found. UI-owned PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains open/draft and is not owned or merged by this automation.
- **Next:** DOM-167 saved/direct JSON v2 roll quote parity tests; continue to keep INT-003 with the UI agent and PERF-001/INT-002 with the integration/performance owner.

## 25 Kasım 2026 16:39 TRT — DOM-167 VERIFIED

- **Implementation commit:** [45121ab9](https://github.com/Taylan789/MobilyaCAD/commit/45121ab9c96f786d51c65af7976e3ae24cb1f14c).
- **Base:** dev/github-work HEAD 318f72391bd9eac9ac6ff5f26db6b7fe62d98220; no active CI, QA or AI Developer run existed at write preflight. All five target blob SHAs were re-read and matched immediately before creating Git objects.
- **Change:** Added a domain regression comparing direct roll specs/prices against the same values persisted in a MobilyaCAD JSON v2 envelope. The test checks both line-only and net-consumption material-cost-basis snapshot paths.
- **Assertions:** Complete quoteSummary and immutable snapshot equality; grand total; roll count and purchased length; source Part IDs, furniture IDs, plan source reference and price source reference.
- **Changed files:** domain/production/projectQuotePricingSnapshot.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Automated verification:** CI [#45626563361](https://github.com/Taylan789/MobilyaCAD/actions/runs/45626563361), QA [#45626563381](https://github.com/Taylan789/MobilyaCAD/actions/runs/45626563381) and Pages [#45626563478](https://github.com/Taylan789/MobilyaCAD/actions/runs/45626563478) all succeeded for exact SHA 0c9bc0d2c77c644a275d5e9b5ed475561f502a22. QA: 297/297 frontend + 782/782 domain tests; strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities. Test site deployed: https://taylan789.github.io/MobilyaCAD/. No local test execution is claimed.
- **Known limits:** No production calculator behavior changed. UI-owned INT-003 editor save/open wiring remains draft in PR #206; the integration/performance workflow specialist job is disabled and no specialist branch was found. AI Developer run #45594366361 failed on OpenRouter free-tier HTTP 429 (50/50 daily requests); paid fallback, secret changes and quota purchase are not authorized. No frontend, adapter/benchmark, CNC/machine, secrets/settings or main files changed.
- **Branch head after evidence update:** 0c9bc0d2c77c644a275d5e9b5ed475561f502a22; implementation/test commit 45121ab9c96f786d51c65af7976e3ae24cb1f14c.
- **Next:** DOM-168 — extend parity to the stock-sheet-purchase material-cost-basis path and reconcile stock-group totals with roll-line Part/price provenance.



## 25 Kasım 2026 17:07 TRT — DOM-168 ilk doğrulama bulgusu ve fixture düzeltmesi

- İlk implementation/test commit: [7fbaa51ff24cb784752428f3afac519196053279](https://github.com/Taylan789/MobilyaCAD/commit/7fbaa51ff24cb784752428f3afac519196053279).
- Exact-SHA CI [#45631251152](https://github.com/Taylan789/MobilyaCAD/actions/runs/45631251152) başarılı. QA [#45631251161](https://github.com/Taylan789/MobilyaCAD/actions/runs/45631251161) domain testlerini 783 çalıştırdı: 782 geçti, yeni DOM-168 fixture'ı eksik tarihli `consumptionPriceList` kimlik/sürüm metadata'sı nedeniyle başarısız oldu.
- Pages [#45631251069](https://github.com/Taylan789/MobilyaCAD/actions/runs/45631251069) build başarılıydı; exact-SHA QA gate başarısız olduğu için deploy atlandı. Başarısız SHA test sitesine yayınlanmadı.
- Kök neden: roll satırı mevcut API'de `production-consumption` kaynak türünde olduğundan snapshot, açık fiyat girdilerinden bağımsız olarak tarihli consumption price-list metadata'sı ister. Fixture mevcut `consumptionPriceList` örneğini kullanacak şekilde düzeltildi; fiyat, kur veya rulo standardı uydurulmadı.
- Düzeltme commit SHA ve exact-SHA Actions sonuçları sonraki doğrulama kaydında eklenecek. Frontend, adapter/performance-owned dosyalar, CNC/makine, secrets/settings ve `main` değiştirilmedi.
- Next: verify the corrected DOM-168 exact-SHA CI, QA, production build and Pages deployment; then DOM-169 — combine stock-sheet + roll material costs with explicit labor/operation and quote-adjustment lines.


## 25 Kasım 2026 17:14 TRT — DOM-168 VERIFIED

- **Implementation/test commit:** [9ff2f0a195c2810b4d8df47d2578e71140d03559](https://github.com/Taylan789/MobilyaCAD/commit/9ff2f0a195c2810b4d8df47d2578e71140d03559). İlk test commit'i [7fbaa51ff24cb784752428f3afac519196053279](https://github.com/Taylan789/MobilyaCAD/commit/7fbaa51ff24cb784752428f3afac519196053279) QA'da 782/783 ile kaldı; tek yeni testte eksik tarihli `consumptionPriceList` metadata'sı bulundu. Bu SHA Pages'e deploy edilmedi.
- **Düzeltme:** Mevcut `consumptionPriceList` metadata fixture'ı kullanıldı. Bu yalnızca katalog kimliği/sürüm/geçerlilik kaydıdır; yeni fiyat, para birimi dönüşümü, rulo ölçüsü veya makine standardı uydurulmadı.
- **Değişen ürün dosyaları:** `domain/production/projectQuotePricingSnapshot.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. Yalnızca test ve sözleşme/koordinasyon dokümantasyonu değişti; production calculator kaynak kodu değişmedi.
- **Exact-SHA CI:** [#45631529177](https://github.com/Taylan789/MobilyaCAD/actions/runs/45631529177) successful.
- **Exact-SHA QA:** [#45631529133](https://github.com/Taylan789/MobilyaCAD/actions/runs/45631529133) successful — frontend 297/297, domain 783/783; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only dependency audit (0 vulnerabilities).
- **Pages:** [#45631528919](https://github.com/Taylan789/MobilyaCAD/actions/runs/45631528919) successful. Deploy log confirms exact SHA `9ff2f0a195c2810b4d8df47d2578e71140d03559` at https://taylan789.github.io/MobilyaCAD/.
- **Regression assertions:** Direct roll lists and saved JSON v2 roll extension produce identical complete quoteSummary and v2 snapshot under `stock-sheet-purchase`. Stock-sheet group Part coverage, sheet/cost/currency totals and price source are checked independently from roll line Part/furniture IDs, roll count, purchased mm, plan reference and price reference. Panel purchase cost remains outside line-level quote to prevent double counting.
- **Known constraints:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and intentionally unmerged; its editor startup/new/save/open wiring is still deferred. Integration/Performance specialist job is disabled and no specialist branch was verified. Latest AI Developer [#45594366361](https://github.com/Taylan789/MobilyaCAD/actions/runs/45594366361) remains failed on OpenRouter free-tier HTTP 429; no paid fallback, quota purchase, secret change or premature rerun. Vite main JS bundle remains 1,698.03 kB (475.00 kB gzip); viewport p95/memory remain NOT MEASURED. No frontend, adapter/benchmark, CNC/machine, secrets/settings or `main` files changed.
- **Next:** DOM-169 — verify stock-sheet + roll material costs with explicit labor/operation tariff lines and quote adjustments; then keep INT-003 with the UI owner and DOM-153 dependent on its completed editor integration.


## 25 Kasım 2026 18:53 TRT — DOM-169 implementation submitted; exact-SHA verification pending

- Base: dev/github-work HEAD eb17f0d8a165074a2d35d5e5e1123b35350392c4; write preflight re-read this SHA and all five target blob SHAs. No active CI, QA or AI Developer Actions run existed at preflight.
- Development slice: added a full stock-sheet-purchase + saved/direct JSON v2 roll + labor + operation + explicit waste/profit adjustment integration regression. It independently checks the stock-sheet panel amount, roll line, tariff/source mappings, quote category totals, grand total, no panel double-counting and half-up rounding of a 50.5 minor-unit operation amount to 51.
- Changed files: domain/production/projectQuotePricingSnapshot.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- Implementation/test commit: [26294b35](https://github.com/Taylan789/MobilyaCAD/commit/26294b35e00d0d5d57c81a6ca7408b48c995d13d).
- Base SHA evidence: CI #45636714715 passed; QA #45636714549 passed (783 domain tests, 0 failures; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities); Pages #45636714784 deployed exact base SHA to https://taylan789.github.io/MobilyaCAD/.
- Exact-SHA CI [#45650070879](https://github.com/Taylan789/MobilyaCAD/actions/runs/45650070879) passed. QA [#45650070989](https://github.com/Taylan789/MobilyaCAD/actions/runs/45650070989) passed: 300/300 frontend + 784/784 domain tests; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only dependency audit 0 vulnerabilities. Full install audit still reports 4 moderate findings; no dependency update was made. No local test run is claimed.
- Known constraints: no production calculator source change was necessary; this slice hardens the end-to-end regression contract around existing calculators. UI-owned INT-003 PR #206 and UI PR #227 were not modified or merged. No frontend, adapter, benchmark, CNC/machine, secrets/settings or main changes.
- AI Developer: run #45594366361 failed on OpenRouter free-tier HTTP 429 (50/50 daily quota; reset 26 Nov 2026 03:00 TRT). It was not rerun before reset; no paid fallback, credit purchase or secret/quota change is authorized.
- Integration/Performance: specialist job was skipped and no agent/integration-performance-* branch was found; PERF-001 / INT-002 remain specialist-owned.
- Next: verify exact-SHA CI/QA/Pages; then DOM-170 quote revision snapshot preservation. INT-003 remains UI-owned and DOM-153 waits for its save/open integration.


## 25 Kasım 2026 19:03 TRT — DOM-169 Pages retry outcome

- Documentation evidence commit: [693b6de6](https://github.com/Taylan789/MobilyaCAD/commit/693b6de6abc1098f78e35c68b9725e6de8fedd09); it records the implementation SHA 26294b35 and its exact-SHA CI/QA results.
- Exact-SHA CI [#45650478874](https://github.com/Taylan789/MobilyaCAD/actions/runs/45650478874) succeeded. QA [#45650479011](https://github.com/Taylan789/MobilyaCAD/actions/runs/45650479011) succeeded: 300/300 frontend + 784/784 domain tests; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities.
- Pages [#45650478862](https://github.com/Taylan789/MobilyaCAD/actions/runs/45650478862): build and exact-SHA CI/QA verification jobs succeeded, but the deploy job again failed creating the GitHub Pages deployment with HTTP 500 (request ID 5940:F7B88:22888AD:6CFC7AD:6B0706AF). No deployment for 693b6de was published.
- The previous verified test-site deployment remains the 25 November 14:42 UTC deployment from SHA eb17f0d8: [Pages run #45636714784](https://github.com/Taylan789/MobilyaCAD/actions/runs/45636714784), https://taylan789.github.io/MobilyaCAD/.
- A targeted rerun of the failed deploy job was attempted but the GitHub rerun tool returned an internal error. No rerun is claimed; no workflow, secret, environment or Pages setting was changed.
- **Current limitation:** GitHub Pages deployment API is returning server-side HTTP 500 for two consecutive exact-SHA deployments even though CI, QA, build and gate succeed. Product code/tests are verified, but the test site is not updated to the new DOM-169 SHA.
- **Next:** continue DOM-170 domain revision snapshot preservation; retry the Pages deployment only when the GitHub deployment endpoint is available. UI-owned INT-003 and specialist-owned PERF-001 / INT-002 remain untouched.


## 25 Kasım 2026 19:55 TRT — DOM-170 implementation submitted; exact-SHA verification pending

- **Base / preflight:** `dev/github-work` HEAD `dbe63fee4dcc2db5655d1f30505dec5551442099`; all five target file blob SHAs were re-read immediately before creating Git objects. No active CI, QA or AI Developer workflow run existed.
- **Current baseline evidence:** CI [#45655745937](https://github.com/Taylan789/MobilyaCAD/actions/runs/45655745937) and QA [#45655745930](https://github.com/Taylan789/MobilyaCAD/actions/runs/45655745930) passed for exact base SHA dbe63fee; QA 302/302 frontend + 784/784 domain, strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities. Pages [#45655746021](https://github.com/Taylan789/MobilyaCAD/actions/runs/45655746021) deployed that exact SHA to https://taylan789.github.io/MobilyaCAD/. Bundle: JS 1,698.03 kB (475.00 kB gzip), CSS 437.26 kB (74.44 kB gzip); viewport p95/memory remain NOT MEASURED.
- **DOM-169 closure:** implementation/test [26294b35](https://github.com/Taylan789/MobilyaCAD/commit/26294b35e00d0d5d57c81a6ca7408b48c995d13d) passed exact-SHA CI [#45650070879](https://github.com/Taylan789/MobilyaCAD/actions/runs/45650070879) and QA [#45650070989](https://github.com/Taylan789/MobilyaCAD/actions/runs/45650070989). Its earlier Pages attempt failed HTTP 500, but verified deployed descendant dbe63fee contains 26294b35 in its parent chain; no claim is made that the failed 693b6de deployment succeeded.
- **DOM-170 slice:** added a single end-to-end regression for schemaVersion 2 stock-sheet purchase basis through project append, standalone history serialization/import, JSON stringify/parse restore and a subsequent append. It reconciles material/category/grand totals, preserves stock-group Part/source references and line-source/cost-line mapping, then verifies the two-revision chain, comparison and source-map audit.
- **Changed files:** `domain/production/projectQuoteRevisionProjectFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`. No production calculator source, frontend, adapter/performance-owned, CNC/machine, secrets/settings or `main` files changed.
- **Verification status:** the DOM-170 commit's exact-SHA CI/QA/Pages results are pending. No local test run is claimed; GitHub Actions are the verification source.
- **Known constraints:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains separate; editor startup/save/open wiring is not claimed. Integration/Performance specialist job was skipped and no specialist branch was verified; PERF-001 / INT-002 remain specialist-owned. AI Developer [#45594366361](https://github.com/Taylan789/MobilyaCAD/actions/runs/45594366361) failed on OpenRouter free-model daily HTTP 429; it was not rerun before its 26 November 2026 03:00 TRT reset, and no paid fallback or secret/quota change was made.
- **Next:** inspect exact-SHA CI/QA/Pages; then DOM-171 — reject imported/restored stock-sheet snapshots whose category totals or Part-group coverage have been tampered with, without partial project output.


## 25 Kasım 2026 20:02 TRT — DOM-170 QA fixture correction

- Implementation/test commit [97e83df3](https://github.com/Taylan789/MobilyaCAD/commit/97e83df30aa05bb1d9be3c26413e77c57cdee58e): CI [#45660172685](https://github.com/Taylan789/MobilyaCAD/actions/runs/45660172685) passed; QA [#45660172615](https://github.com/Taylan789/MobilyaCAD/actions/runs/45660172615) failed 784/785 on one new test assertion only. The quote calculator correctly canonicalizes adjustment line IDs to `adjustment-0001` / `adjustment-0002`; the test had incorrectly expected caller-supplied fixture IDs. No production behavior failed.
- Pages [#45660172951](https://github.com/Taylan789/MobilyaCAD/actions/runs/45660172951) built the artifact but its exact-SHA CI/QA gate failed, so deployment was skipped; the failed SHA was not published.
- **Correction:** changed only the new regression's expected canonical line IDs. Source references, waste/profit categories, line-source mapping, stock-sheet basis and total assertions remain intact. No tests were removed/weakened and no production source changed.
- Changed files in correction commit: `domain/production/projectQuoteRevisionProjectFile.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`. Frontend, adapter/performance-owned, CNC/machine, secrets/settings and `main` remain untouched.
- **Next:** exact-SHA CI/QA/Pages for the corrected commit; only after all gates pass may the test site move from verified base SHA dbe63fee.


## 25 Kasım 2026 20:04 TRT — DOM-170 VERIFIED

- **Corrected implementation/test SHA:** [bab26550](https://github.com/Taylan789/MobilyaCAD/commit/bab26550e0bd28239c0150721ceb2de42af7bba8). Exact-SHA CI [#45660461079](https://github.com/Taylan789/MobilyaCAD/actions/runs/45660461079), QA [#45660461372](https://github.com/Taylan789/MobilyaCAD/actions/runs/45660461372) and Pages [#45660460992](https://github.com/Taylan789/MobilyaCAD/actions/runs/45660460992) all succeeded.
- **QA:** 302/302 frontend + 785/785 domain tests; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit found 0 vulnerabilities. Dependency-install/full audit still reports 4 moderate findings; no dependency changes were made.
- **Initial failure and correction:** first test commit [97e83df3](https://github.com/Taylan789/MobilyaCAD/commit/97e83df30aa05bb1d9be3c26413e77c57cdee58e) passed CI but QA failed 784/785 because the new assertion expected caller-provided adjustment IDs. The quote calculator correctly assigns canonical IDs `adjustment-0001` / `adjustment-0002`; only the fixture expectation was corrected in bab26550. No test was removed/weakened and no production calculator source changed. The failed SHA was not deployed.
- **Test-site deployment:** Pages log confirms `pages_build_version` and deployment ID both equal `bab26550e0bd28239c0150721ceb2de42af7bba8`; deployment reported success at https://taylan789.github.io/MobilyaCAD/.
- **Scope / constraints:** stock-sheet v2 basis, Part/source group provenance, category/grand totals, adjustment line-source mapping, standalone JSON export/import, project JSON restore, next append, revision comparison and source-map audit are covered. This is synthetic domain regression coverage, not physical CNC/workshop certification. Frontend, adapter/performance-owned, CNC/machine, secrets/settings and `main` were not changed.
- **Parallel roles:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains separate; editor save/open integration is not claimed. Integration/Performance specialist job was skipped and no specialist branch was verified; PERF-001 / INT-002 remain specialist-owned. AI Developer [#45594366361](https://github.com/Taylan789/MobilyaCAD/actions/runs/45594366361) remains blocked by OpenRouter free-model HTTP 429; no rerun, paid fallback, secret or quota change was made.
- **Next:** DOM-171 — add fail-closed import/restore tests for tampered stock-sheet category totals and Part-group source coverage; keep INT-003 and specialist-owned tasks isolated.


## 25 Kasım 2026 20:26 TRT — DOM-171 VERIFIED

- Base/preflight HEAD: `b0981e0b9e90fc73672129ec27d71bb4300e35ad`; no queued/in-progress workflow run existed. Base exact-SHA CI [#45661236019](https://github.com/Taylan789/MobilyaCAD/actions/runs/45661236019), QA [#45661235989](https://github.com/Taylan789/MobilyaCAD/actions/runs/45661235989) and Pages [#45661236014](https://github.com/Taylan789/MobilyaCAD/actions/runs/45661236014) all succeeded; Pages logs confirm `b0981e0b9e90fc73672129ec27d71bb4300e35ad` was deployed to https://taylan789.github.io/MobilyaCAD/.
- New stock-sheet-purchase material-cost-basis snapshots now emit inner schemaVersion 2 with a sorted aggregate `sourcePartIds` manifest; revision validation compares it exactly with the union of group Part IDs. Legacy inner schemaVersion 1 and net-consumption snapshots remain readable.
- Added regressions for tampered category totals and changed group Part coverage through standalone-history import and JSON v2 project restore; both paths must return blocked/null without mutating the target. Added legacy v1 compatibility and generated-manifest coverage assertions.
- Changed files: `domain/production/projectQuotePricingSnapshot.ts`, `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuotePricingSnapshot.test.mjs`, `domain/production/projectQuoteRevisionProjectFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- Implementation commit: [deb962ff3813b8a4257ef0fc361bb79cba391cb9](https://github.com/Taylan789/MobilyaCAD/commit/deb962ff3813b8a4257ef0fc361bb79cba391cb9). Exact-SHA CI [#45665861844](https://github.com/Taylan789/MobilyaCAD/actions/runs/45665861844), QA [#45665861889](https://github.com/Taylan789/MobilyaCAD/actions/runs/45665861889) and Pages [#45665861859](https://github.com/Taylan789/MobilyaCAD/actions/runs/45665861859) all succeeded. QA: 306/306 frontend + 787/787 domain; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. Pages log reports exact deployed SHA `deb962ff3813b8a4257ef0fc361bb79cba391cb9`. No local test run is claimed; GitHub Actions executed the checks.
- Known limits: the manifest detects one-sided inconsistencies, not coordinated malicious edits; no cryptographic signature or external trusted source record exists. Legacy material-basis v1 has no aggregate manifest. No frontend, adapter/benchmark-owned, CNC/machine, secrets/settings or `main` files changed.
- Latest AI Developer [#45594366361](https://github.com/Taylan789/MobilyaCAD/actions/runs/45594366361) was inspected: OpenRouter free-model daily limit 50/50, HTTP 429, reset 26 November 2026 03:00 TRT. It was not rerun before reset; no paid fallback or secret/quota change. Integration/Performance job was skipped and branch search found no specialist branch; PERF-001/INT-002 remain specialist-owned.
- UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains open/draft; it was not modified or merged.
- Next: verify exact-SHA CI/QA/Pages, then DOM-172 — expose schema-v2 Part-manifest coverage distinctly in revision comparison/source-audit output without touching adapter-owned files.


## 25 Kasım 2026 21:52 TRT — DOM-172 VERIFIED

- **Base / preflight:** `dev/github-work` HEAD `66cd8ccecc2e07090454a00d2989d4afbfe48ed4`; no active CI, QA or AI Developer run was present. The base SHA's CI [#45671911991](https://github.com/Taylan789/MobilyaCAD/actions/runs/45671911991), QA [#45671912129](https://github.com/Taylan789/MobilyaCAD/actions/runs/45671912129) and Pages [#45671911758](https://github.com/Taylan789/MobilyaCAD/actions/runs/45671911758) all succeeded; Pages deployed that exact SHA to https://taylan789.github.io/MobilyaCAD/.
- **DOM-172 slice:** domain revision audit now distinguishes stock-sheet purchase basis schema v1 (legacy, no aggregate manifest) from schema v2 (validated aggregate Part manifest). Per-revision and project-wide counters expose manifest coverage separately from quote cost-line provenance and legacy group Part references.
- **Comparison:** stock-sheet group comparison, full quote comparison (through its group comparison), and source-map provenance comparison expose `stockSheetManifestComparison`. Added/removed Part IDs are returned only for v2→v2 comparisons; legacy/absent sides explicitly report unavailable coverage with null diff counts/changes.
- **Acceptance tests added:** v1/v2/no-basis audit coverage, aggregate counters, exact v2→v2 Part diff, full comparison and source-map comparison propagation, legacy↔v2 non-inference, immutability and input non-mutation.
- **Changed files:** `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Implementation commit:** [0a04f260387d66b01e0c4879f4afe16e6fab8718](https://github.com/Taylan789/MobilyaCAD/commit/0a04f260387d66b01e0c4879f4afe16e6fab8718) on `dev/github-work`.
- **Exact-SHA verification:** CI [#45681167545](https://github.com/Taylan789/MobilyaCAD/actions/runs/45681167545) passed; QA [#45681167621](https://github.com/Taylan789/MobilyaCAD/actions/runs/45681167621) passed with 310/310 frontend tests and 790/790 domain tests, strict shared-domain TypeScript, production build, lint (36 existing warnings / 0 errors) and production-only dependency audit (0 vulnerabilities). Pages [#45681167542](https://github.com/Taylan789/MobilyaCAD/actions/runs/45681167542) passed; deployment log confirms `pages_build_version` = `0a04f260387d66b01e0c4879f4afe16e6fab8718` and environment URL https://taylan789.github.io/MobilyaCAD/. No local test run is claimed; GitHub Actions performed these checks.
- **Parallel roles:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and untouched. Integration/Performance specialist job is disabled/skipped and no agent/integration-performance branch was verified; INT-002/PERF-001 adapter/benchmark files were not changed.
- **AI Developer blocker:** run [#45594366361](https://github.com/Taylan789/MobilyaCAD/actions/runs/45594366361) failed with OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 26 November 2026 03:00 TRT). It was not rerun before reset; no paid fallback, secret, quota or workflow setting was changed.
- **Next:** hand off the additive comparison contract for a versioned JSON/CSV adapter round-trip to its designated owner; keep the adapter files untouched until INT-002 ownership is active.


## 25 Kasım 2026 22:21 TRT — DOM-173 VERIFIED

- **Preflight:** target branch dev/github-work HEAD was d5de6d2c3a721fb1d5eb57702f76fb90ba366c81. No active CI, QA or AI Developer run was present before editing. Latest base SHA CI #45683761827, QA #45683761812 and Pages #45683761775 were successful. The base QA had 314/314 frontend + 790/790 domain tests. The UI-owned PR #206 remained draft and untouched.
- **Delivery:** added a multi-revision regression for two schema-v2 stock-sheet manifests with one overlapping Part ID, a legacy schema-v1 stock-sheet revision, and a revision without stock-sheet basis. It verifies additive v2 manifest references, project-wide unique-ID de-duplication, separation from all-stock-sheet group counts, parity with the source-integrity audit, paired cost/source-line order invariance, input immutability and frozen output.
- **Changed files:** domain/production/projectQuoteRevision.ts; domain/production/projectQuoteRevision.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md. No frontend, JSON/CSV adapter, benchmark, CNC/machine, secret/settings or main changes.
- **Implementation commit:** [a021b0a5db7de0634ab33443d43890df20736db9](https://github.com/Taylan789/MobilyaCAD/commit/a021b0a5db7de0634ab33443d43890df20736db9) on dev/github-work.
- **Exact-SHA automation:** CI [#45685137601](https://github.com/Taylan789/MobilyaCAD/actions/runs/45685137601) passed. QA [#45685137577](https://github.com/Taylan789/MobilyaCAD/actions/runs/45685137577) passed: 314/314 frontend + 791/791 domain tests; the new DOM-173 regression is test 432 and passed; strict shared-domain TypeScript passed; lint reported 36 warnings / 0 errors; production build passed; production-only audit found 0 vulnerabilities. Full npm install audit still has 4 moderate findings; no dependency change was made. Vite output: JS 1,698.03 kB (475.00 kB gzip), CSS 442.80 kB (75.05 kB gzip); viewport p95/memory remain NOT MEASURED.
- **Test-site deployment:** Pages [#45685137617](https://github.com/Taylan789/MobilyaCAD/actions/runs/45685137617) succeeded. Deployment logs confirm pages_build_version = a021b0a5db7de0634ab33443d43890df20736db9 and environment URL https://taylan789.github.io/MobilyaCAD/.
- **Parallel roles:** UI-owned INT-003 PR #206 remains open/draft and untouched. Integration/Performance job was skipped; no specialist branch was verified, so INT-002/PERF-001 adapter/benchmark files remain specialist-owned and unchanged. QA-003 remains blocked until INT-001/INT-002 evidence is available.
- **AI Developer:** run [#45594366361](https://github.com/Taylan789/MobilyaCAD/actions/runs/45594366361) was inspected. Its OpenRouter free-model call failed with HTTP 429, daily limit 50/50 and remaining 0; provider reset is 26 November 2026 03:00 TRT. It was not rerun before reset; no paid fallback, secret, quota or workflow setting was changed.
- **Known limits:** the manifest is an internal consistency record, not a cryptographic signature or external trusted source; legacy schema-v1 records have no aggregate manifest. This slice does not validate physical stock usage, workshop yield, CNC coordinates or machine output. Frontend editor save/open wiring and adapter round-trip are not claimed.
- **Next:** DOM-174 — compare manifest coverage for non-adjacent revision pairs in a mixed v2/v1 history and reconcile each comparison with source-map audit counts. Keep INT-003, INT-002 and PERF-001 with their designated owners.


## 25 Kasım 2026 23:31 TRT — DOM-174 VERIFIED

- Preflight: base dev/github-work HEAD 77dc6e3763509667bdbb95b7a96499df8067d7cf; no active CI, QA or AI Developer job before the code write. Exact-SHA CI #45695587251, QA #45695587084 and Pages #45695587158 succeeded for implementation commit ea724ee532dcbe4f86c5143ec598b918fecab0f3.
- Delivery: added a six-revision mixed history (v2, legacy v1, v2, legacy v1, v2, no basis) and checked all 10 non-adjacent pairs. Group comparison, full quote comparison and source-map comparison expose identical manifest coverage; every endpoint's from/to coverage reconciles with source-map audit basis/schema/version/Part counts. v2→v2 Part counts and deterministic added/removed IDs reconcile; legacy/no-basis transitions retain null counts/changes. Inputs remain unchanged and results are frozen.
- Implementation/test commit: [ea724ee532dcbe4f86c5143ec598b918fecab0f3](https://github.com/Taylan789/MobilyaCAD/commit/ea724ee532dcbe4f86c5143ec598b918fecab0f3), on dev/github-work.
- Changed files: domain/production/projectQuoteRevision.test.mjs (regression only); documentation follow-up updates docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md and AI_PROGRESS.md.
- Exact-SHA automation: CI [#45695587251](https://github.com/Taylan789/MobilyaCAD/actions/runs/45695587251) passed. QA [#45695587084](https://github.com/Taylan789/MobilyaCAD/actions/runs/45695587084) passed: 314/314 frontend + 792/792 domain tests; new DOM-174 test 433 passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. Full npm install audit still reports 4 moderate findings; no dependency change was made. JS bundle 1,698.03 kB (475.00 kB gzip), CSS 442.80 kB (75.05 kB gzip); viewport p95/memory NOT MEASURED.
- Test-site deployment: Pages [#45695587158](https://github.com/Taylan789/MobilyaCAD/actions/runs/45695587158) succeeded. Deployment logs confirm pages_build_version = ea724ee532dcbe4f86c5143ec598b918fecab0f3 and https://taylan789.github.io/MobilyaCAD/.
- Follow-on UI agent delivery (read-only): commit [3532ee7122769ebf7d171e629696f0ded01e0846](https://github.com/Taylan789/MobilyaCAD/commit/3532ee7122769ebf7d171e629696f0ded01e0846) changed only frontend/src/components/ui/cad-transform-mode-rail.css, frontend/src/components/ui/toggle-group.tsx and frontend/tests/cadTransformModeRail.test.mjs. CI [#45695923410](https://github.com/Taylan789/MobilyaCAD/actions/runs/45695923410), QA [#45695923351](https://github.com/Taylan789/MobilyaCAD/actions/runs/45695923351), Pages [#45695923248](https://github.com/Taylan789/MobilyaCAD/actions/runs/45695923248) all succeeded; QA 318/318 frontend + 792/792 domain, 36 lint warnings/0 errors, production build and production audit 0 vulnerabilities. Pages deployed exact SHA 3532ee7122769ebf7d171e629696f0ded01e0846 to https://taylan789.github.io/MobilyaCAD/. No frontend file was modified by Product Development.
- Parallel roles: UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains open/draft, unmergeable and untouched. Integration/Performance job was skipped; branch search found no agent/integration-performance-* branch, so INT-002/PERF-001 remain specialist-owned. No JSON/CSV adapter, benchmark, CNC/machine, secrets/settings or main changes.
- AI Developer blocker: run [#45690500003](https://github.com/Taylan789/MobilyaCAD/actions/runs/45690500003) failed with OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 26 November 2026 03:00 TRT). It was inspected and not rerun before reset; no paid fallback, secret, quota or workflow setting was changed.
- Known limits: this is test/contract coverage for existing generic pair comparison logic, not a new UI capability. JSON/CSV round-trip and editor save/open are not claimed; manifest is an internal consistency record, not a cryptographic signature. Physical stock use, CNC coordinates, machine output and workshop validation remain outside automated evidence.
- Next: DOM-175 — verify appendProjectQuoteRevision preserves mixed manifest coverage, pairwise comparisons and project-wide audit totals after immutable appends; keep INT-003, INT-002 and PERF-001 with their designated owners.


## 26 Kasım 2026 02:16 TRT — DOM-177 VERIFIED

- **Base / implementation:** dev/github-work base HEAD 83f2e884f3bb329c4364a7cd3a9046c7531bed91; implementation commit [a0b9bce37321bce696896689a762cb7e0e461eb1](https://github.com/Taylan789/MobilyaCAD/commit/a0b9bce37321bce696896689a762cb7e0e461eb1).
- **Delivery:** a seven-revision mixed manifest-v2 / legacy material-basis-v1 / no-basis standalone history is imported into an empty matching project-v2 envelope, stringified/parsed/restored, appended with an eighth strict no-basis revision, and re-exported/parsed.
- **Changed files:** domain/production/projectQuoteRevisionProjectFile.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md; AI_PROGRESS.md. No production calculator source, frontend, adapter/benchmark, CNC/machine, secrets/settings or main files changed.
- **Exact-SHA automation:** CI [#45720805718](https://github.com/Taylan789/MobilyaCAD/actions/runs/45720805718), QA [#45720805740](https://github.com/Taylan789/MobilyaCAD/actions/runs/45720805740), and Pages [#45720805720](https://github.com/Taylan789/MobilyaCAD/actions/runs/45720805720) all succeeded for a0b9bce37321bce696896689a762cb7e0e461eb1. QA: 323/323 frontend + 795/795 domain tests; DOM-177 regression test #510 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit found 0 vulnerabilities.
- **Test-site deployment:** Pages log confirms pages_build_version exactly equals a0b9bce37321bce696896689a762cb7e0e461eb1; deployment succeeded at https://taylan789.github.io/MobilyaCAD/.
- **Measured limits:** Vite JS 1,698.57 kB (475.10 kB gzip), CSS 452.87 kB (76.20 kB gzip); the >500 kB chunk warning remains. Viewport p95/memory are NOT MEASURED. This domain test does not complete editor startup/new/save/open wiring, JSON/CSV adapter integration, or physical CNC/workshop validation.
- **Parallel roles:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and untouched; dev/assistant-visual-design remains UI-owned. Integration/Performance job is disabled and no specialist branch was found; INT-002/PERF-001 remain specialist-owned. QA-003 remains blocked pending integration evidence.
- **AI Developer:** run [#45690500003](https://github.com/Taylan789/MobilyaCAD/actions/runs/45690500003) was inspected and failed with OpenRouter free-model daily HTTP 429 (limit 50/50; reset 26 November 2026 03:00 TRT). It was not rerun before reset; no paid fallback, quota, secret or workflow setting was changed.
- **Next:** DOM-178 — preserve unrelated project-v2 envelope metadata and prototype-sensitive own JSON fields through standalone import/restore, with atomic fail-closed tests. DOM-153 follows only after UI-owned INT-003 editor save/open wiring.


## 26 Kasım 2026 03:43 TRT — DOM-178 IMPLEMENTED (exact-SHA verification pending)

- **Preflight:** dev/github-work HEAD 2fe37df24a0fd495962ca130727ceb5ac5125c49; current-head CI [#45729456572](https://github.com/Taylan789/MobilyaCAD/actions/runs/45729456572), QA [#45729456678](https://github.com/Taylan789/MobilyaCAD/actions/runs/45729456678), and Pages [#45729456589](https://github.com/Taylan789/MobilyaCAD/actions/runs/45729456589) all completed successfully before this change. Pages log confirmed that exact base SHA at https://taylan789.github.io/MobilyaCAD/. No active CI/QA run was observed in the latest run list. The last AI Developer run [#45690500003](https://github.com/Taylan789/MobilyaCAD/actions/runs/45690500003) failed on OpenRouter free-model daily HTTP 429; the recorded provider reset was 26 November 2026 03:00 TRT. No paid fallback, secret or quota setting was changed.
- **Delivery:** added three domain regressions for standalone history import into a project-v2 envelope: preservation of unknown top-level/nested metadata and own __proto__ JSON data through stringify/parse/restore; zero-invocation accessor and fail-closed Proxy reflection handling; and atomic blocking when envelope depth exceeds 64 or UTF-8 size exceeds 16 MiB.
- **Changed files:** domain/production/projectQuoteRevisionProjectFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md and AI_PROGRESS.md. No production source, frontend/**, adapter/benchmark, CNC/machine, secrets/settings or main files changed.
- **Implementation commit:** [b16c5534297a632db5415bd3e7397317256bd8be](https://github.com/Taylan789/MobilyaCAD/commit/b16c5534297a632db5415bd3e7397317256bd8be) on dev/github-work.
- **Exact-SHA automation:** CI [#45731610179](https://github.com/Taylan789/MobilyaCAD/actions/runs/45731610179) passed; QA [#45731610384](https://github.com/Taylan789/MobilyaCAD/actions/runs/45731610384) passed with 330/330 frontend + 798/798 domain tests. DOM-178 regressions #511-#513 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit found 0 vulnerabilities. JS bundle 1,698.57 kB (475.10 kB gzip), CSS 462.39 kB (77.81 kB gzip); the >500 kB chunk warning remains.
- **Test-site deployment:** Pages [#45731610243](https://github.com/Taylan789/MobilyaCAD/actions/runs/45731610243) succeeded; deployment log confirms pages_build_version exactly equals b16c5534297a632db5415bd3e7397317256bd8be at https://taylan789.github.io/MobilyaCAD/. The merged UI-owned PR [#236](https://github.com/Taylan789/MobilyaCAD/pull/236) is included in the deployed branch; its visible graphite launch-screen work was authored by the UI owner, not Product Development.
- **Known limits:** this is regression coverage for the existing bounded descriptor-safe import implementation, not editor startup/new/save/open integration or JSON/CSV adapter round-trip. Viewport p95/memory remain NOT MEASURED; physical CNC/workshop validation remains human validation. UI-owned INT-003 PR #206 stays draft/untouched; Integration/Performance job is disabled and no specialist branch was found; QA-003 remains blocked on INT-001/INT-002.
- **Next:** verify exact-SHA CI/QA/Pages. If green, record the actual commit/run links and proceed to the next unclaimed domain contract; keep DOM-153 dependent on UI-owned INT-003.

## 26 Kasım 2026 06:29 TRT — DOM-180 VERIFIED

- **Preflight:** dev/github-work HEAD d75ef5e528a1b1a5819523956a8c9eb3cb66548a; no active CI, QA or AI Developer run was present before the write. Base CI [#45743219773](https://github.com/Taylan789/MobilyaCAD/actions/runs/45743219773), QA [#45743219610](https://github.com/Taylan789/MobilyaCAD/actions/runs/45743219610) and Pages [#45743219725](https://github.com/Taylan789/MobilyaCAD/actions/runs/45743219725) all succeeded. Pages log confirmed pages_build_version exactly equals the base SHA at https://taylan789.github.io/MobilyaCAD/.
- **Delivery:** two new domain regressions verify root-inclusive 64-level mixed object/array acceptance and level-65 blocking across project-history read, append and standalone import. UTF-8 byte tests accept exactly 16 MiB; they verify read at the input boundary and append/import at the final output boundary after history is added, then block at +1 byte without partial project/history output. Multi-byte é payloads distinguish UTF-8 bytes from UTF-16 string.length.
- **Changed files:** domain/production/projectQuoteRevisionProjectFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. No production source/API, frontend, adapter/benchmark, CNC/machine, secrets/settings or main files changed.
- **Implementation commit:** [4792c96ed9175b1af3dd556ef2424c356f8d15fe](https://github.com/Taylan789/MobilyaCAD/commit/4792c96ed9175b1af3dd556ef2424c356f8d15fe) on dev/github-work.
- **Exact-SHA automation:** CI [#45749853857](https://github.com/Taylan789/MobilyaCAD/actions/runs/45749853857) passed; QA [#45749853815](https://github.com/Taylan789/MobilyaCAD/actions/runs/45749853815) passed with 337/337 frontend + 801/801 domain tests. DOM-180 regressions #515 and #516 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit found 0 vulnerabilities. JS bundle 1,699.10 kB (475.21 kB gzip), CSS 463.83 kB (77.95 kB gzip); the >500 kB chunk warning remains.
- **Test-site deployment:** Pages [#45749853790](https://github.com/Taylan789/MobilyaCAD/actions/runs/45749853790) succeeded; deployment log confirms pages_build_version exactly equals 4792c96ed9175b1af3dd556ef2424c356f8d15fe at https://taylan789.github.io/MobilyaCAD/.
- **AI Developer / parallel roles:** latest AI Developer [#45743919035](https://github.com/Taylan789/MobilyaCAD/actions/runs/45743919035) failed with OpenRouter free-model HTTP 429 (limit 50, remaining 0; provider reset 27 November 2026 03:00 TRT). It was not rerun before reset; no paid fallback, secret or quota setting was changed. Integration/Performance specialist job was skipped and no agent/integration-performance branch was found; INT-002/PERF-001 remain specialist-owned. UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft with App startup/new/save/open wiring intentionally deferred. UI-owned PR [#240](https://github.com/Taylan789/MobilyaCAD/pull/240) changes only frontend/src/components/catalog/FurnitureCatalogCardAction.css and frontend/tests/catalogAddActionAffordance.test.mjs; its head CI [#45748096263](https://github.com/Taylan789/MobilyaCAD/actions/runs/45748096263) and QA [#45748099955](https://github.com/Taylan789/MobilyaCAD/actions/runs/45748099955) passed, but it remains unmerged and not deployed. No UI-owned PR/branch was modified or merged.
- **Known limits:** viewport p95/memory remain NOT MEASURED; the latest base build reports JS 1,699.10 kB (475.21 kB gzip) and CSS 463.83 kB with the >500 kB chunk warning. Physical CNC/machine/workshop validation remains human validation.
- **Next:** DOM-181 — verify JSON escaped control-character and lone-surrogate byte accounting at the 16 MiB boundary. Keep DOM-153 dependent on UI-owned INT-003; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked until integration evidence.

## 26 Kasım 2026 07:06 TRT — DOM-181 VERIFIED

- **Preflight:** dev/github-work HEAD was 2ab8b79357e22894aefa3d6aa64f666722cba2f1; no active AI Developer, CI or QA run was present before this verification record. The previous base SHA f4acde80202eba404c15d0e01fff14da11224fc3 had successful CI #45750095181, QA #45750095240 and Pages #45750095205.
- **Delivery:** added one focused domain regression to domain/production/projectQuoteRevisionProjectFile.test.mjs. It uses a JSON payload with U+0000/U+001F, LF/TAB, lone high/low surrogates and a valid astral character. Buffer.byteLength(JSON.stringify(project), "utf8") is the byte oracle. Read, append and standalone import accept exactly 16 MiB; +1 byte is blocked. Append/import cases keep the input envelope below the limit, prove no partial project/history result, and assert input immutability. Existing byte-accounting implementation and serializer contract were unchanged.
- **Changed files:** domain/production/projectQuoteRevisionProjectFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md. No production source/API, frontend/**, adapter/benchmark, CNC/machine, secrets/settings or main files changed.
- **Implementation commit:** [2ab8b79357e22894aefa3d6aa64f666722cba2f1](https://github.com/Taylan789/MobilyaCAD/commit/2ab8b79357e22894aefa3d6aa64f666722cba2f1) on dev/github-work.
- **Exact-SHA automation:** CI [#45752954951](https://github.com/Taylan789/MobilyaCAD/actions/runs/45752954951) passed; QA [#45752954816](https://github.com/Taylan789/MobilyaCAD/actions/runs/45752954816) passed with 337/337 frontend + 802/802 domain tests. DOM-181 test #517 passed; shared-domain TypeScript and production build passed; lint reported 36 warnings / 0 errors; production-only audit found 0 vulnerabilities.
- **Test-site deployment:** Pages [#45752954849](https://github.com/Taylan789/MobilyaCAD/actions/runs/45752954849) succeeded. Deployment logs confirm pages_build_version exactly equals 2ab8b79357e22894aefa3d6aa64f666722cba2f1; URL: https://taylan789.github.io/MobilyaCAD/.
- **Parallel lanes:** AI Developer [#45743919035](https://github.com/Taylan789/MobilyaCAD/actions/runs/45743919035) failed on OpenRouter free-model daily HTTP 429 (50/50 quota exhausted; reset 27 November 2026 03:00 TRT). No rerun before reset, paid fallback, secret or quota change. UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and untouched. UI PR [#240](https://github.com/Taylan789/MobilyaCAD/pull/240) has successful exact-head CI [#45748096263](https://github.com/Taylan789/MobilyaCAD/actions/runs/45748096263) and QA [#45748099955](https://github.com/Taylan789/MobilyaCAD/actions/runs/45748099955), but remains open/unmerged and is not in this deployment. No agent/integration-performance branch was found; the specialist job is disabled, so INT-002/PERF-001 remain specialist-owned.
- **Known limits:** viewport p95/memory remain NOT MEASURED; the production build still emits the existing >500 kB chunk warning; CNC/machine/workshop validation remains human-only. DOM-181 does not claim editor save/open integration or JSON/CSV adapter round-trip.
- **Next:** preserve UI ownership for INT-003; once editor startup/new/save/open wiring is complete, continue DOM-153 append → save → reopen → append. Keep INT-002/PERF-001 and QA-003 blocked on the specialist adapter/measurement evidence.


## 26 Kasım 2026 08:48 TRT — DOM-182 kitaplık dikey bölücüler (verified)

- **Implementation commit:** `6e33056474c1c23d0cc7c667b670fcb44a80ad18` — [commit](https://github.com/Taylan789/MobilyaCAD/commit/6e33056474c1c23d0cc7c667b670fcb44a80ad18). İlk commit `1af2a2d08b94b17efb4554c32f6dd383167620a1` strict TypeScript hataları verdi; `6e33056` eksik `CabinetConstructionPart` import'unu ve cutout callback tipini düzeltti.
- **Değişen dosyalar:** `domain/production/bookshelfConstruction.ts`, `domain/production/bookshelfConstruction.test.mjs`, `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **Ürün davranışı:** opsiyonel v1 `verticalDividers`; katalogda gerçek kalınlık, benzersiz ID, 0.1 mm normalizasyon, iç genişlik/çakışma kontrolü, damar yönü ve kenar bant bayrakları; tam yükseklik/derinlik Part satırı; proje agregasyonu ve material/edge-banding summary. Eski istekte alan yoksa sonuç aynı kalır.
- **Otomatik doğrulama:** [CI #45763849005](https://github.com/Taylan789/MobilyaCAD/actions/runs/45763849005) SUCCESS; [QA #45763848992](https://github.com/Taylan789/MobilyaCAD/actions/runs/45763848992) SUCCESS — 807 test, 807 pass, 0 fail; shared-domain type-check, lint, production build ve production-only audit başarılı; [Pages #45763849102](https://github.com/Taylan789/MobilyaCAD/actions/runs/45763849102) SUCCESS.
- **Test sitesi:** https://taylan789.github.io/MobilyaCAD/ — Pages deploy exact SHA `6e33056474c1c23d0cc7c667b670fcb44a80ad18` ile tamamlandı. Bu teslimat domain kabiliyetidir; görünür UI yenilemesi değildir.
- **Bilinen sınırlar:** dikey bölücü varken tam genişlik raf adedi reddedilir; bölme bazlı raflar DOM-183'tür. Bağlantı/delik, yük taşıma, makine postprocessor veya CNC koordinatı üretilmez. 36 frontend lint uyarısı ve 1,703.34 kB JS / 475.72 kB gzip bundle uyarısı mevcut; p95 viewport/bellek ölçülmedi. npm install 4 moderate toplam dependency bulgusu gösterdi; production-only audit 0 bulgu.
- **İlk deneme / düzeltme kanıtı:** [CI #45763718867](https://github.com/Taylan789/MobilyaCAD/actions/runs/45763718867), [QA #45763718912](https://github.com/Taylan789/MobilyaCAD/actions/runs/45763718912) ve [Pages #45763718913](https://github.com/Taylan789/MobilyaCAD/actions/runs/45763718913) ilk SHA'da başarısızdı; loglara göre test komutu geçti, ancak iki strict TypeScript hatası build'i ve deploy gate'ini durdurdu. Düzeltme sonrası exact-SHA kontrollerinin tamamı başarılı.
- **Sonraki görev:** DOM-183 — kitaplık dikey bölücü aralıklarına bağlı açık ölçülü bölme rafları; önce 3D/üretim konum sözleşmesi ve çakışma/kenar bant/katalog testleri. UI sahibi frontend/** alanında kalır.


## 26 Kasım 2026 10:06 TRT — DOM-183 kitaplık bölme rafları (verified)

- **Implementation commit:** [47ab46d](https://github.com/Taylan789/MobilyaCAD/commit/47ab46de848eeadafc83905209cf2b2113d0ff55) added the optional v1 `shelves` contract, shelf Part type and construction geometry. **Correction commit:** [6cb0d98](https://github.com/Taylan789/MobilyaCAD/commit/6cb0d9807c8d7794257fb7c78288f051a519d22f) fixed the regression-test request factory so it forwards the optional `shelves` field. The first exact-SHA QA run exposed this test-fixture omission (809/812 domain tests); production build and CI were already successful. The Pages gate correctly blocked that SHA.
- **Changed files across both commits:** `domain/production/bookshelfConstruction.ts`, `domain/production/bookshelfConstruction.test.mjs`, `domain/production/projectProduction.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. No `frontend/**`, adapter/benchmark, CNC postprocessor, secrets/settings or `main` files changed.
- **Delivered behavior:** individually positioned bookshelf shelves use stable IDs, left/right cavity offsets, bottom elevation, front offset, depth, thickness, catalog material, grain direction and four edge-band flags. 0.1 mm normalization, catalog thickness, cavity bounds, divider exclusion, duplicate IDs and 3D shelf/shelf overlap are validated. Touching shelf faces are allowed. Each shelf is a quantity-one Part and flows into project material/edge-band summaries. Legacy requests and omitted/empty `shelves` remain unchanged; explicit shelves cannot be mixed with counted full-width shelves.
- **Exact-SHA automation for correction commit:** [CI #45772704166](https://github.com/Taylan789/MobilyaCAD/actions/runs/45772704166) SUCCESS; [QA #45772704138](https://github.com/Taylan789/MobilyaCAD/actions/runs/45772704138) SUCCESS — 350/350 unit tests and 812/812 domain tests, shared-domain type-check, lint, production build and production dependency audit all passed. The earlier fixture-only QA failure [#45772537959](https://github.com/Taylan789/MobilyaCAD/actions/runs/45772537959) is recorded as corrected, not hidden.
- **Test-site deployment:** [Pages #45772704183](https://github.com/Taylan789/MobilyaCAD/actions/runs/45772704183) SUCCESS. Deployment log confirms `pages_build_version` exactly equals `6cb0d9807c8d7794257fb7c78288f051a519d22f`; URL: https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** no shelf supports, pins, screws, load capacity, drilling coordinates, CNC operations or machine-specific output are inferred. Physical support/load/assembly validation requires the workshop and manufacturer data. Frontend integration remains UI-owned; no visible UI redesign is claimed. Existing bundle warning and viewport p95/memory NOT MEASURED remain open.
- **Parallel lanes:** AI Developer run [#45743919035](https://github.com/Taylan789/MobilyaCAD/actions/runs/45743919035) remains blocked by OpenRouter free-model daily HTTP 429 until 27 November 2026 03:00 TRT; no rerun, paid fallback, secret or quota change. UI-owned PR #206 and specialist-owned INT-002/PERF-001 remain untouched.
- **Next:** DOM-184 — define explicit shelf-support/hardware BOM inputs only from a supplied manufacturer/catalogue specification; do not invent drilling, screw or load values.


## 26 Kasım 2026 11:08 TRT — DOM-184 implementation (verified)

- **Base:** dev/github-work HEAD 44a5102f9f2af371a50ba5dd9ec802cdebcafcfc. **Implementation commit:** [60db74731a3498d0910a2a988f629191df3673b9](https://github.com/Taylan789/MobilyaCAD/commit/60db74731a3498d0910a2a988f629191df3673b9).
- **Delivery:** optional BookshelfShelfSpec.supportHardware captures exact user-supplied manufacturer catalogue identity/name/reference, positive finite quantity and explicit unit. The domain emits furniture/shelf-scoped hardware BOM rows with an exact sourcePartIds link to the containing shelf Part.
- **Files:** `domain/production/bookshelfConstruction.ts`, `domain/production/bookshelfConstruction.test.mjs`, `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Acceptance:** omitted/empty supportHardware preserves legacy results; duplicate row IDs, missing catalogue identity/reference, invalid quantity and unknown fields are rejected; project aggregation and calculateProjectHardwareBomTrace preserve the BOM row and exact shelf snapshot.
- **Automation:** feature commit 60db747 exact-SHA CI [#45780523636](https://github.com/Taylan789/MobilyaCAD/actions/runs/45780523636), QA [#45780523812](https://github.com/Taylan789/MobilyaCAD/actions/runs/45780523812) and Pages [#45780523647](https://github.com/Taylan789/MobilyaCAD/actions/runs/45780523647) all SUCCESS — 355/355 frontend + 815/815 domain tests; strict shared-domain TypeScript and production build passed; lint 36 warnings / 0 errors; production-only audit 0 vulnerabilities. Documentation verification commit ad277ebe707b367b3fd6fc508cd02ee0bdd8943b also passed exact-SHA CI [#45780878070](https://github.com/Taylan789/MobilyaCAD/actions/runs/45780878070), QA [#45780878030](https://github.com/Taylan789/MobilyaCAD/actions/runs/45780878030) and Pages [#45780878005](https://github.com/Taylan789/MobilyaCAD/actions/runs/45780878005); deployment log confirms pages_build_version ad277ebe707b367b3fd6fc508cd02ee0bdd8943b at https://taylan789.github.io/MobilyaCAD/.
- **Limits:** manufacturer catalogue content is user-supplied and not fetched/certified; no support count, screws, drilling coordinates, mounting geometry, load rating or CNC operation is inferred. Hardware-bearing projects remain blocked from JSON v1/CSV export until adapter support exists.
- **Ownership:** no frontend/**, adapter/performance-owned files, secrets/settings or main changes. UI-owned INT-003 PR #206 remains draft/untouched; INT-002/PERF-001 remain specialist-owned (workflow job disabled; no specialist branch verified).
- **Next:** DOM-185 — connect explicit user-supplied hardware price-source provenance to quote snapshots without default prices; JSON/CSV persistence remains a separate UI/adapter handoff.


## 26 Kasım 2026 11:14 TRT — DOM-185 hardware price-source provenance (VERIFIED)

- **Final exact-SHA:** [b9ba589b0d5bef575e0e58d642574f597fbac1fd](https://github.com/Taylan789/MobilyaCAD/commit/b9ba589b0d5bef575e0e58d642574f597fbac1fd) on `dev/github-work`.
- **Delivery:** no new quote source-map field was introduced. The user-supplied hardware price-row `sourceReference` stays on the exact `ProjectCostLine.sourceReference`; manufacturer/catalogue BOM evidence stays on `hardwareSourceReferences`. Existing immutable revision cost-line snapshots/comparisons and JSON/CSV serializers preserve both evidence channels without changing adapter schemas.
- **Regression:** real bookshelf `supportHardware` row linked to its exact shelf Part; a price-source-only revision change is visible with unchanged monetary total; revision-history JSON and revision-comparison CSV round-trips preserve the reference; missing hardware price yields incomplete and no snapshot.
- **Files across implementation/correction commits:** `domain/production/projectQuoteSummary.ts`, `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteHardwarePriceProvenance.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`. No frontend or adapter implementation files changed.
- **Exact-SHA automation:** CI [#45784169304](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169304) SUCCESS; QA [#45784169276](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169276) SUCCESS — 355/355 frontend + 817/817 domain tests, 0 failures; strict shared-domain type-check and production build passed; lint 36 warnings / 0 errors; production-only audit 0 vulnerabilities.
- **Test-site deployment:** Pages [#45784169272](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169272) SUCCESS. Deployment log explicitly confirms `pages_build_version=b9ba589b0d5bef575e0e58d642574f597fbac1fd`, deployment reported success and environment URL https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** price and source reference are user supplied; no default price, currency conversion or supplier-catalogue certification. Hardware-bearing projects remain blocked from unsupported JSON v1/CSV adapter export. Physical fitting, mounting, drilling, load and workshop safety remain manufacturer/human validation.
- **Parallel lanes:** no `frontend/**`, adapter/benchmark-owned, secrets/settings or `main` files changed; UI-owned PR #206 and specialist-owned INT-002/PERF-001 untouched.
- **Next:** DOM-186 — independently verify price-source-only changes across quote revision comparison and project source-map audit; UI-owned JSON v2 editor envelope remains separate.


## DOM-185 correction — 26 Kasım 2026 11:14 TRT

- **Initial implementation:** [3c469575795c370b71e402c88e2cf16c2ba291cc](https://github.com/Taylan789/MobilyaCAD/commit/3c469575795c370b71e402c88e2cf16c2ba291cc). CI [#45782637626](https://github.com/Taylan789/MobilyaCAD/actions/runs/45782637626) SUCCESS; QA [#45782637565](https://github.com/Taylan789/MobilyaCAD/actions/runs/45782637565) FAILED (814/817 domain tests). The 3 failures were a comparison assertion plus existing DOM-124/DOM-129 strict quote source-map/JSON/CSV contracts rejecting the newly named `hardwarePriceSourceReference`.
- **Deployment gate:** Pages [#45782637742](https://github.com/Taylan789/MobilyaCAD/actions/runs/45782637742) build SUCCESS, required CI+QA gate FAILED, deploy SKIPPED. The test site remains on the previously verified SHA; the failing commit was not published.
- **Final correction:** do not add a hardware price field to the quote source map. The exact user-supplied hardware price reference remains on `ProjectCostLine.sourceReference`; the BOM source remains in `hardwareSourceReferences`.
- **Updated regressions:** bookshelf shelf-support quote/revision comparison; quote summary source mapping; revision-history hardware provenance; quote-summary JSON/CSV round-trip; missing hardware price still returns incomplete with no snapshot.
- **Final exact-SHA:** [b9ba589b0d5bef575e0e58d642574f597fbac1fd](https://github.com/Taylan789/MobilyaCAD/commit/b9ba589b0d5bef575e0e58d642574f597fbac1fd) passed CI [#45784169304](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169304), QA [#45784169276](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169276) and Pages [#45784169272](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169272); deployment log confirms `pages_build_version=b9ba589b0d5bef575e0e58d642574f597fbac1fd` at https://taylan789.github.io/MobilyaCAD/.
- **Next:** DOM-186 — independently verify price-source-only changes across quote revision comparison and source-map audit; UI-owned JSON v2 editor envelope work remains separate.


## DOM-185 final correction — 26 Kasım 2026 11:14 TRT

- **Initial implementation:** [3c469575795c370b71e402c88e2cf16c2ba291cc](https://github.com/Taylan789/MobilyaCAD/commit/3c469575795c370b71e402c88e2cf16c2ba291cc). CI [#45782637626](https://github.com/Taylan789/MobilyaCAD/actions/runs/45782637626) SUCCESS; QA [#45782637565](https://github.com/Taylan789/MobilyaCAD/actions/runs/45782637565) FAILED (814/817); Pages [#45782637742](https://github.com/Taylan789/MobilyaCAD/actions/runs/45782637742) build SUCCESS, gate FAILED, deploy SKIPPED. The new `hardwarePriceSourceReference` property was not part of existing strict quote JSON/CSV source-map contracts.
- **Second attempt:** [032bd72104a4d59558bdd2b84eaa0d2d38d86e74](https://github.com/Taylan789/MobilyaCAD/commit/032bd72104a4d59558bdd2b84eaa0d2d38d86e74). CI [#45783411587](https://github.com/Taylan789/MobilyaCAD/actions/runs/45783411587) SUCCESS; QA [#45783411521](https://github.com/Taylan789/MobilyaCAD/actions/runs/45783411521) FAILED (814/817); Pages [#45783411664](https://github.com/Taylan789/MobilyaCAD/actions/runs/45783411664) build SUCCESS, gate FAILED, deploy SKIPPED. Reusing `priceSourceReference` for hardware violated its roll-purchase-only validation contract.
- **Final correction:** no hardware price field is added to `ProjectQuoteLineSource`. The exact user-supplied hardware price reference remains on `ProjectCostLine.sourceReference`, already copied into immutable revision cost-line snapshots/comparisons and supported by existing quote-summary JSON/CSV and revision-comparison CSV. Manufacturer BOM evidence remains in `hardwareSourceReferences`.
- **Updated regressions:** real bookshelf shelf-support Part trace; distinct BOM and cost-line price references; price-source-only revision comparison and comparison-CSV round-trip without monetary delta; standalone revision-history JSON round-trip; missing hardware price still returns incomplete with no snapshot.
- **Final correction:** [b9ba589b0d5bef575e0e58d642574f597fbac1fd](https://github.com/Taylan789/MobilyaCAD/commit/b9ba589b0d5bef575e0e58d642574f597fbac1fd) passed CI [#45784169304](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169304), QA [#45784169276](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169276) and Pages [#45784169272](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169272); 355/355 frontend + 817/817 domain tests passed, production-only audit 0 vulnerabilities, deployment exact SHA confirmed at https://taylan789.github.io/MobilyaCAD/.
- **Next:** DOM-186 — independently verify price-source-only changes across quote revision comparison and source-map audit; UI-owned JSON v2 editor envelope work remains separate.


## DOM-185 third-run test harness correction — 26 Kasım 2026

- **Third implementation:** [066adb689c69c4afd7cdbb40eb7e13de2ac4a0a6](https://github.com/Taylan789/MobilyaCAD/commit/066adb689c69c4afd7cdbb40eb7e13de2ac4a0a6). CI [#45783904521](https://github.com/Taylan789/MobilyaCAD/actions/runs/45783904521) SUCCESS; QA [#45783904529](https://github.com/Taylan789/MobilyaCAD/actions/runs/45783904529) FAILED with 816/817 domain tests. The only failure was the new DOM-185 test passing `comparison.comparison` instead of the full validated result envelope to `serializeProjectQuoteRevisionComparisonCsv`; the serializer correctly rejected the unsupported `schemaVersion` at the envelope level.
- **Pages:** [#45783904390](https://github.com/Taylan789/MobilyaCAD/actions/runs/45783904390) build SUCCESS; CI+QA gate did not authorize deploy. Test site remains on the last verified deployment.
- **Fix:** the test now passes the full `compareProjectQuoteRevisions` result to the existing CSV serializer. No production source, adapter or frontend code changed in this correction.
- **Final exact-SHA result:** [b9ba589b0d5bef575e0e58d642574f597fbac1fd](https://github.com/Taylan789/MobilyaCAD/commit/b9ba589b0d5bef575e0e58d642574f597fbac1fd) passed CI [#45784169304](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169304), QA [#45784169276](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169276) and Pages [#45784169272](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169272); the test site now runs this exact SHA at https://taylan789.github.io/MobilyaCAD/.


## DOM-185 final verification — 26 Kasım 2026 11:14 TRT

- **Final branch HEAD / implementation:** `dev/github-work` `b9ba589b0d5bef575e0e58d642574f597fbac1fd`; exact commit [b9ba589b0d5bef575e0e58d642574f597fbac1fd](https://github.com/Taylan789/MobilyaCAD/commit/b9ba589b0d5bef575e0e58d642574f597fbac1fd).
- **CI:** [#45784169304](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169304) SUCCESS; shared-domain strict type-check, lint (36 warnings / 0 errors) and production build passed.
- **QA:** [#45784169276](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169276) SUCCESS; 355/355 frontend and 817/817 domain tests passed, 0 failures; production-only `npm audit --omit=dev --audit-level=high` reported 0 vulnerabilities.
- **Pages:** [#45784169272](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169272) SUCCESS; deployment payload `pages_build_version` exactly matched `b9ba589b0d5bef575e0e58d642574f597fbac1fd`, Pages reported success, environment URL https://taylan789.github.io/MobilyaCAD/.
- **Test site is updated** to the verified SHA. The failed intermediate commits were blocked by the required QA gate and were not deployed.
- **Next:** DOM-186 — price-source-only revision comparison/source-map audit; then continue UI-owned JSON v2 editor envelope integration without touching frontend files.


## 26 Kasım 2026 11:47 TRT — DOM-186 implementation (VERIFIED)

- **Base:** `dev/github-work` HEAD `1255c1459ab9385577cc92ef22d44ed241643356`; no active CI, QA or Pages run at the time of the change.
- **Delivery:** added a focused regression to `domain/production/projectQuoteRevision.test.mjs`. It changes only the user-supplied hardware price-table `ProjectCostLine.sourceReference`, then verifies quote revision comparison, source-map audit and source-map provenance comparison. Exactly one hardware provenance line changes; monetary deltas remain zero; manufacturer BOM references and source Part IDs remain unchanged; history remains immutable.
- **Files:** `domain/production/projectQuoteRevision.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Implementation commit:** [fbfeabe8a0cb91b2303bb6828f72a9707492cb60](https://github.com/Taylan789/MobilyaCAD/commit/fbfeabe8a0cb91b2303bb6828f72a9707492cb60) on `dev/github-work`.
- **CI:** [#45785925148](https://github.com/Taylan789/MobilyaCAD/actions/runs/45785925148) SUCCESS; shared-domain TypeScript and production build passed.
- **QA:** [#45785924988](https://github.com/Taylan789/MobilyaCAD/actions/runs/45785924988) SUCCESS — 355/355 frontend + 818/818 domain tests, 0 failures; strict shared-domain type-check, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities.
- **Pages:** [#45785925029](https://github.com/Taylan789/MobilyaCAD/actions/runs/45785925029) SUCCESS; deployment log confirms exact `pages_build_version=fbfeabe8a0cb91b2303bb6828f72a9707492cb60` and https://taylan789.github.io/MobilyaCAD/.
- **10/10 checklist delta:** production provenance/revision correctness now has an exact-SHA automated regression. CAD Core and UX are unchanged; viewport p95/memory remains NOT MEASURED. CNC, fitting compatibility, drilling, mounting and load safety remain manufacturer/workshop human validation.
- **Known limits:** no frontend, JSON/CSV adapter, integration/performance-owned, secret/settings or `main` files changed. Integration/Performance job remains disabled and no specialist branch is verified. AI Developer run [#45743919035](https://github.com/Taylan789/MobilyaCAD/actions/runs/45743919035) failed on OpenRouter free-tier HTTP 429 (daily limit 50, remaining 0); reset is 27 November 2026 03:00 TRT, so it was not rerun.
- **Next:** DOM-187 — verify material and edge-banding price-source-only provenance changes without unit or currency conversion; then continue the separately owned INT-003/INT-001/INT-002 and PERF-001 handoffs.


## 26 Kasım 2026 12:12 TRT — DOM-187 VERIFIED

- **Base HEAD:** `dev/github-work` `7c177ee69ef529de8d3e1664138334883018abeb`.
- **Implementation commit:** [71c10ae1ed6b7aba17fd57a41fa493b8915fad73](https://github.com/Taylan789/MobilyaCAD/commit/71c10ae1ed6b7aba17fd57a41fa493b8915fad73).
- **Delivery:** added a focused regression in `domain/production/projectQuoteRevision.test.mjs`. It changes only the user-supplied material price-list reference and edge-band roll price reference across two immutable quote revisions. Source-map audit/comparison reports exactly two changed provenance rows; material/edge-band units, TRY currency, quantities, unit prices, line totals, roll plan reference, Part/furniture IDs and roll lengths remain unchanged. Monetary comparison reports zero category and grand-total deltas.
- **Files:** `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **CI:** [#45789559597](https://github.com/Taylan789/MobilyaCAD/actions/runs/45789559597) SUCCESS; frontend build/lint job passed.
- **QA:** [#45789559560](https://github.com/Taylan789/MobilyaCAD/actions/runs/45789559560) SUCCESS — 355/355 frontend + 819/819 domain tests, 0 failures; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities.
- **Pages:** [#45789559675](https://github.com/Taylan789/MobilyaCAD/actions/runs/45789559675) SUCCESS; deploy log confirms exact `pages_build_version=71c10ae1ed6b7aba17fd57a41fa493b8915fad73` and https://taylan789.github.io/MobilyaCAD/.
- **10/10 checklist delta:** material and edge-band price-source provenance now has exact-SHA automated coverage. CAD Core and UX unchanged; viewport p95/memory remains NOT MEASURED. Build still reports a >500 kB JS chunk (1,710.38 kB / 476.76 kB gzip) and CSS 470.17 kB. CNC, edge-band application and workshop safety remain human validation.
- **Test site:** updated to the verified SHA `71c10ae1ed6b7aba17fd57a41fa493b8915fad73`.
- **Parallel ownership:** no `frontend/**` or adapter/performance-owned files changed. UI-owned INT-003 PR #206 remains draft and untouched. Integration/Performance workflow job remains disabled and no specialist branch was found; PERF-001/INT-002 remain specialist-owned.
- **AI Developer:** run [#45743919035](https://github.com/Taylan789/MobilyaCAD/actions/runs/45743919035) failed with OpenRouter free-tier HTTP 429 (`free-models-per-day`, 50 limit / 0 remaining, reset 27 November 2026 03:00 TRT). It was not rerun because the daily quota had not reset; no paid fallback, secret or quota change was attempted.
- **Known limits:** this is domain provenance regression coverage, not frontend visibility, adapter export, currency conversion, physical edge-band validation or CNC readiness.
- **Next:** DOM-188 — compare stock-sheet purchase group price-source provenance across revision source-map audit/comparison while preserving manifest Part coverage and all monetary/unit/currency values.


## 26 Kasım 2026 13:54 TRT — DOM-188 VERIFIED

- **Base HEAD:** dev/github-work a871b1454b94fd9c9689ecc7a1cf0d57a633b378. The branch moved to this UI-owned merge while the previous inspection was in progress; the write was aborted and all target blobs were re-read before the implementation.
- **Implementation commit:** [54e3c1734d4f0918b32202cf016ceccf51b3e624](https://github.com/Taylan789/MobilyaCAD/commit/54e3c1734d4f0918b32202cf016ceccf51b3e624) on dev/github-work.
- **Delivery:** added an additive, optional stockSheetGroupProvenanceComparison to compareProjectQuoteRevisionSourceMaps. It matches stock-sheet purchase groups by stable groupId and reports added/removed/changed provenance with sourcePartIds/sourceReference changed fields. Existing stock-sheet group monetary comparison and the schema-v2 Part manifest comparison remain separate.
- **Regression:** domain/production/projectQuoteRevision.test.mjs verifies that changing only a stock-sheet price-source reference creates exactly one provenance change; group Part references and schema-v2 manifest coverage stay unchanged; TRY, sheet cost, category/grand totals and immutable history are preserved.
- **Files:** domain/production/projectQuoteRevision.ts; domain/production/projectQuoteRevision.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md.
- **CI:** [#45805438263](https://github.com/Taylan789/MobilyaCAD/actions/runs/45805438263) SUCCESS — TypeScript and production build passed; lint 36 warnings / 0 errors.
- **QA:** [#45805438085](https://github.com/Taylan789/MobilyaCAD/actions/runs/45805438085) SUCCESS — 361/361 frontend and 820/820 domain tests passed, including DOM-188; production build passed; production-only audit 0 vulnerabilities. Full dependency audit still reports 4 moderate findings.
- **Pages:** [#45805438063](https://github.com/Taylan789/MobilyaCAD/actions/runs/45805438063) SUCCESS; deployment log confirms pages_build_version exactly equals 54e3c1734d4f0918b32202cf016ceccf51b3e624 at https://taylan789.github.io/MobilyaCAD/.
- **10/10 checklist delta:** production quote provenance comparison now includes stock-sheet purchase group sources and retains v2 manifest Part coverage. CAD Core and UX were not changed by this domain commit. Viewport p95/memory remains NOT MEASURED; current production bundle remains large (JS 1,710.46 kB / 476.79 kB gzip; CSS 472.79 kB).
- **Parallel work:** UI-owned PR [#246](https://github.com/Taylan789/MobilyaCAD/pull/246) merged as a871b1454b94fd9c9689ecc7a1cf0d57a633b378 and passed CI [#45804929363], QA [#45804929386] (361/361 frontend + 819/819 domain) and Pages [#45804929408]; it adds visible catalog drag-state feedback. PR #206 / INT-003 remains UI-owned and untouched. No frontend/** or adapter/performance-owned files changed in DOM-188.
- **AI Developer:** latest known run [#45743919035](https://github.com/Taylan789/MobilyaCAD/actions/runs/45743919035) failed on OpenRouter free-tier HTTP 429; quota reset is 27 November 2026 03:00 TRT. No paid fallback, secret or quota change was attempted; no rerun was started before reset.
- **Known limits:** this is a domain/API comparison change, not a new UI panel or a CNC-ready output. Supplier price authenticity, sheet yield/kerf, nesting quality and physical workshop validation remain external checks.
- **Next:** DOM-189 — round-trip stock-sheet price-source provenance through standalone quote revision history JSON, then re-run source-map audit/comparison after restore.

## 26 Kasım 2026 14:17 TRT — DOM-189 VERIFIED

- **Base HEAD:** `dev/github-work` `9fd83a445ea687804c4f8e82ad6f1a85d15f8875`.
- **Implementation commit:** [`2a3e5ce7`](https://github.com/Taylan789/MobilyaCAD/commit/2a3e5ce7a8070dee0306ca97938c1915afe2d2bb).
- **Delivery:** extended `domain/production/projectQuoteRevision.test.mjs` to serialize and parse a two-revision standalone quote-history v1 JSON file where the only changed stock-sheet field is the user-supplied `sourceReference`. After restore, the exact source references, source-map audit, source-integrity audit, source-map comparison and stock-sheet group comparison are identical to their pre-export results.
- **Regression evidence:** restored comparison reports exactly one changed stock-sheet group and only `sourceReference` in `changedFields`; the schema-v2 aggregate Part manifest has no changes; TRY currency, material/group/grand totals and immutable source history are preserved. No production calculation or adapter implementation was changed because the existing serializer/parser already fulfilled this contract.
- **Files:** `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **CI:** [#45809056992](https://github.com/Taylan789/MobilyaCAD/actions/runs/45809056992) SUCCESS.
- **QA:** [#45809057029](https://github.com/Taylan789/MobilyaCAD/actions/runs/45809057029) SUCCESS — 361/361 frontend + 821/821 domain tests, including DOM-189; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities.
- **Pages:** [#45809056997](https://github.com/Taylan789/MobilyaCAD/actions/runs/45809056997) SUCCESS; deployment log confirms `pages_build_version=2a3e5ce7a8070dee0306ca97938c1915afe2d2bb` at https://taylan789.github.io/MobilyaCAD/.
- **10/10 checklist delta:** standalone stock-sheet price-source persistence and post-restore provenance reconciliation now have exact-SHA automated coverage. CAD Core and UX unchanged; viewport p95/memory remains NOT MEASURED. Production build still emits the existing large-bundle warning (JS 1,710.46 kB / 476.79 kB gzip; CSS 472.79 kB).
- **Known limits:** supplier source authenticity, stock-sheet yield/kerf, physical workshop validation and CNC machine compatibility are not established by this regression.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark-owned files, secrets/settings or `main` changes. UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and untouched. Integration/Performance specialist job remains disabled and no specialist branch was verified; PERF-001/INT-002 remain specialist-owned, QA-003 remains blocked pending their evidence.
- **AI Developer:** run [#45743919035](https://github.com/Taylan789/MobilyaCAD/actions/runs/45743919035) failed on OpenRouter free-tier HTTP 429 (limit 50 / 0 remaining; reset 27 November 2026 03:00 TRT). It was not rerun before reset; no paid fallback, secret or quota setting was changed.
- **Next:** DOM-190 — preserve the absence of optional stock-sheet `sourceReference` in legacy v1 revision history JSON round-trip without synthesizing a default; continue UI/specialist-owned INT-003, INT-001/INT-002 and PERF-001 handoffs separately.

## 26 Kasım 2026 15:46 TRT — DOM-190 implementation (exact-SHA Actions pending)

- **Base HEAD:** `dev/github-work` `8802efdb6020d95277d7ac10fb54a6c794eb07f5`.
- **Implementation commit:** [81c381dc](https://github.com/Taylan789/MobilyaCAD/commit/81c381dce64cfc93b78597e12fcb3ed28989e2c9) on `dev/github-work`.
- **Delivery:** added a legacy stock-sheet purchase material-cost-basis v1 revision-history regression. The optional group `sourceReference` is absent on both revisions and must remain absent through standalone JSON v1 serialize/parse/restore; no empty, null, placeholder or guessed source is accepted.
- **Acceptance evidence in test:** legacy revision records have no `sourceIntegrityVersion`; v1 groups retain no own `sourceReference`; source-map audit reports zero stock-sheet price-source references; two absent references compare as one unchanged group; source-integrity audit, stock-sheet comparison, TRY currency, monetary totals and immutable source history reconcile before and after restore.
- **Files:** `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`.
- **First exact-SHA checks:** CI [#45823301249](https://github.com/Taylan789/MobilyaCAD/actions/runs/45823301249) SUCCESS. QA [#45823301243](https://github.com/Taylan789/MobilyaCAD/actions/runs/45823301243) FAILED 821/822: the new test read `revisions` from the outer file envelope, while the existing v1 contract stores them under `history.revisions`. Pages [#45823301260](https://github.com/Taylan789/MobilyaCAD/actions/runs/45823301260) failed the exact-SHA CI+QA gate; deployment was not performed.
- **Known limits:** no production calculation source or frontend/adapter/benchmark code changed. Supplier provenance, sheet yield/kerf, CNC and physical workshop validation remain unverified.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark-owned files, secrets/settings or `main` changes. UI-owned INT-003 PR #206 and specialist-owned INT-002/PERF-001 remain untouched.
- **Correction:** read the already-supported `history.revisions` envelope path in the test fixture; no product serializer/parser behavior changes. Correction Actions are pending.
- **Next:** DOM-191 — compare a legacy v1 revision with missing price-source provenance against a later revision with an explicit source, without backfilling the legacy record or claiming a v1 aggregate Part manifest.


## 26 Kasım 2026 15:50 TRT — DOM-190 QA correction (VERIFIED)

- **Base HEAD:** `dev/github-work` `81c381dce64cfc93b78597e12fcb3ed28989e2c9`.
- **Correction commit:** [6c311108](https://github.com/Taylan789/MobilyaCAD/commit/6c3111084ed139c61def54c09b4ff41ad3be9772) on `dev/github-work`; fixed only the new regression's inspection path from the outer envelope to the existing `history.revisions` property. The standalone v1 serializer/parser contract and production code are unchanged.
- **Evidence-driven diagnosis:** initial CI succeeded; QA reported exactly one failure (821/822), `exportedEnvelope.revisions is not iterable`, at the new assertion. All other domain tests passed. Pages correctly withheld deployment because the exact-SHA QA gate failed.
- **Files:** `domain/production/projectQuoteRevision.test.mjs`, `AI_PROGRESS.md`, `AI_COORDINATION.md`.
- **Exact-SHA CI:** [#45823486332](https://github.com/Taylan789/MobilyaCAD/actions/runs/45823486332) SUCCESS — frontend build, TypeScript and lint completed; 36 existing warnings / 0 errors.
- **Exact-SHA QA:** [#45823486223](https://github.com/Taylan789/MobilyaCAD/actions/runs/45823486223) SUCCESS — 369/369 frontend + 822/822 domain tests; strict shared-domain TypeScript; production build; production-only dependency audit 0 vulnerabilities. Full install audit still reports 4 moderate findings.
- **Exact-SHA Pages:** [#45823486156](https://github.com/Taylan789/MobilyaCAD/actions/runs/45823486156) SUCCESS; deploy log confirms `pages_build_version=6c3111084ed139c61def54c09b4ff41ad3be9772` at https://taylan789.github.io/MobilyaCAD/.
- **Measured build:** JS 1,711.52 kB / 476.99 kB gzip; CSS 475.26 kB. Viewport p95 and memory remain NOT MEASURED.
- **Known limits:** supplier provenance, sheet yield/kerf, CNC and physical workshop validation remain unverified; no frontend, adapter, benchmark, secret/settings or main changes.

## 26 Kasım 2026 16:47 TRT — DOM-191 verified

- Base HEAD: dev/github-work 87297fa67f8052e53506dcb79b5feb91c77de3a6.
- Implementation commit: [82bee401](https://github.com/Taylan789/MobilyaCAD/commit/82bee401371dae2809ae05bf8cfa75b569a31be1).
- Evidence-driven correction commit: [54febb60](https://github.com/Taylan789/MobilyaCAD/commit/54febb60dcf7378c8e293954d7bb6ba711c61c36); only the new regression's Part-count expectation changed from a hard-coded 1 to the four source Part IDs in the fixture, with zero added/removed/moved assertions.
- Exact-SHA CI [#45832339844](https://github.com/Taylan789/MobilyaCAD/actions/runs/45832339844) SUCCESS.
- Exact-SHA QA [#45832339808](https://github.com/Taylan789/MobilyaCAD/actions/runs/45832339808) SUCCESS — 369/369 frontend + 823/823 domain tests; strict shared-domain TypeScript; lint 36 warnings / 0 errors; TypeScript + production build; production-only audit 0 vulnerabilities.
- Exact-SHA Pages [#45832339931](https://github.com/Taylan789/MobilyaCAD/actions/runs/45832339931) SUCCESS; deployment log confirms pages_build_version=54febb60dcf7378c8e293954d7bb6ba711c61c36 at https://taylan789.github.io/MobilyaCAD/.
- Acceptance: legacy sourceReference remains absent; later explicit user source is the only changed provenance field; both schema-v1 aggregate manifests remain unavailable; group-level Part IDs reconcile without being promoted to an aggregate manifest; stock-sheet/quote monetary deltas remain zero; standalone JSON v1 restore reproduces audits and comparisons without mutating history.
- Known limits: supplier authenticity, sheet yield/kerf, nesting, CNC and physical workshop suitability remain unverified. Viewport p95/memory remain NOT MEASURED; the existing large-bundle warning remains. The full install audit has previously reported 4 moderate findings; production-only audit for this SHA is clean.
- Parallel ownership: no frontend/**, adapter/benchmark, secrets/settings or main changes. UI-owned PR #250 remains draft and is not deployed; UI-owned INT-003 PR #206 remains draft pending editor integration. Integration/Performance specialist job was skipped/disabled; no specialist branch was verified.
- AI Developer: run [#45810848741](https://github.com/Taylan789/MobilyaCAD/actions/runs/45810848741) failed on OpenRouter free-tier HTTP 429 (50/50 daily requests used; reset 27 November 2026 03:00 TRT). It was not rerun before reset; no paid fallback or quota/settings change.
- Next: DOM-192 — preserve the legacy-absence → explicit-source transition after immutable append without backfilling the historical revision.


## 26 Kasım 2026 17:45 TRT — DOM-192 immutable append regression (Actions pending)

- **Base HEAD:** `dev/github-work` `3150103c67d623f9c9a65b59e211aa508f016b12`.
- **Delivery:** added a domain regression proving that `appendProjectQuoteRevision` preserves a legacy schema-v1 stock-sheet group's absent `sourceReference` while appending a later revision with an explicit user-supplied source. The appended revision retains the existing strict `sourceIntegrityVersion: 1` marker without upgrading its material-cost-basis schema.
- **Files:** `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Acceptance:** audit source-reference counts remain 0 on the legacy revision and 1 on the appended revision; source-map provenance reports only `sourceReference`; the v1 aggregate manifest stays both-unavailable; Part IDs, sheet count, TRY cost and quote total remain unchanged; original histories remain immutable; standalone JSON v1 round-trip preserves absent/present properties and legacy/strict markers.
- **Commit:** [2dd0bb68](https://github.com/Taylan789/MobilyaCAD/commit/2dd0bb680e239b078f2ed1a73d11e43db1a76c8c) on `dev/github-work`.
- **Exact-SHA CI:** [#45842895034](https://github.com/Taylan789/MobilyaCAD/actions/runs/45842895034) SUCCESS — TypeScript + production build and lint; 36 warnings / 0 errors.
- **Exact-SHA QA:** [#45842895043](https://github.com/Taylan789/MobilyaCAD/actions/runs/45842895043) SUCCESS — 371/371 frontend + 824/824 domain tests; DOM-192 passed as test 457; strict shared-domain TypeScript; production build; production-only audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#45842895077](https://github.com/Taylan789/MobilyaCAD/actions/runs/45842895077) SUCCESS; deployment log confirms `pages_build_version=2dd0bb680e239b078f2ed1a73d11e43db1a76c8c` at https://taylan789.github.io/MobilyaCAD/.
- **Previous HEAD evidence:** CI [#45840832302](https://github.com/Taylan789/MobilyaCAD/actions/runs/45840832302), QA [#45840832280](https://github.com/Taylan789/MobilyaCAD/actions/runs/45840832280) (371/371 frontend + 823/823 domain; strict shared-domain TypeScript; lint 36 warnings/0 errors; production build; production-only audit 0 vulnerabilities) and Pages [#45840832273](https://github.com/Taylan789/MobilyaCAD/actions/runs/45840832273) succeeded for exact SHA `3150103c67d623f9c9a65b59e211aa508f016b12`. The deployment log confirms the same `pages_build_version` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** supplier identity/price authenticity, sheet yield, kerf, nesting quality, CNC compatibility and physical workshop suitability remain unverified. Viewport p95/memory remain NOT MEASURED; the existing large JS chunk warning remains.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark-owned, secrets/settings or `main` changes. UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft because editor startup/new/save/open integration is explicitly deferred; no Integration/Performance specialist branch was found, so INT-002/PERF-001 remain unverified and untouched.
- **Next:** DOM-193 — extend append provenance coverage to a second immutable append while preserving the original legacy absence and exact source-map totals.

## 26 Kasım 2026 18:50 TRT — DOM-193 VERIFIED

- **Base HEAD:** `dev/github-work` `bd70107b8a75fae1ecf982127dadb4356864e6a3`.
- **Implementation commit:** [f71879b40956ea0b45c4b7bf0622997a05fb978d](https://github.com/Taylan789/MobilyaCAD/commit/f71879b40956ea0b45c4b7bf0622997a05fb978d).
- **Delivery:** Added a second immutable append after the legacy-v1 → first-explicit-source transition. The three revisions retain source-reference presence as absent / first user value / second user value; sequence and previous-revision links remain r1 → r2 → r3. Source-map counts are exactly [0, 1, 1] (project total 2); integrity audit is 1 legacy + 2 strict. Adjacent and non-adjacent comparisons report only `sourceReference`; the v1 aggregate Part manifest remains `both-unavailable`. Part identities, sheet count, stock-sheet cost and quote total remain unchanged. Original, validated and first-appended histories are not mutated; standalone JSON v1 round-trip preserves the full chain and audits.
- **Changed files in implementation commit:** `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. No production source/API, `frontend/**`, adapter/benchmark-owned files, secrets/settings or `main` changed.
- **Exact-SHA CI:** [#45853697010](https://github.com/Taylan789/MobilyaCAD/actions/runs/45853697010) SUCCESS — TypeScript + production build and lint; 36 warnings / 0 errors.
- **Exact-SHA QA:** [#45853697073](https://github.com/Taylan789/MobilyaCAD/actions/runs/45853697073) SUCCESS — 378/378 frontend + 825/825 domain tests; DOM-193 passed as domain test #458; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#45853697145](https://github.com/Taylan789/MobilyaCAD/actions/runs/45853697145) SUCCESS; deployment log confirms `pages_build_version=f71879b40956ea0b45c4b7bf0622997a05fb978d` at https://taylan789.github.io/MobilyaCAD/.
- **Measured limits:** JS 1,711.52 kB (476.99 kB gzip), CSS 480.28 kB (80.28 kB gzip); 36 existing lint warnings and the large JS chunk warning remain. Dependency installation reported 4 moderate advisories in the full graph; the required production-only audit found 0 vulnerabilities. Viewport p95/memory are NOT MEASURED. CNC, supplier authenticity, sheet yield/kerf and physical workshop suitability remain human/unverified.
- **Parallel lanes:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft/untouched. No `agent/integration-performance-*` branch was found; the specialist workflow job is disabled/skipped, so INT-002/PERF-001 remain specialist-owned and unverified. QA-003 remains blocked on INT-002 evidence.
- **AI Developer:** [run #45810848741](https://github.com/Taylan789/MobilyaCAD/actions/runs/45810848741) failed with OpenRouter free-tier HTTP 429 (50/50 requests used; reset 27 November 2026 03:00 TRT). No rerun before reset, paid fallback, secret or quota change.
- **Next:** DOM-194 — verify the JSON v2 project-file append path preserves the legacy → explicit → explicit provenance chain and unrelated envelope metadata through restore/export; then continue the UI-owned INT-003 and specialist-owned INT-002/PERF-001 handoffs.



## 26 Kasım 2026 19:18 TRT — DOM-194 JSON v2 project-envelope provenance round-trip (Actions pending)

- **Base HEAD:** dev/github-work 163820a17747ef9d42f151d00e4ce2d468c89757.
- **Delivery:** domain/production/projectQuoteRevision.test.mjs now exercises two appendProjectQuoteRevisionToProjectFile calls separated by JSON stringify/parse restore. The three revisions preserve the legacy absent sourceReference, first explicit user source and second explicit user source; revision links/numbers, source-map counts [0, 1, 1], integrity counts (1 legacy + 2 strict), source-only comparisons and the v1 aggregate manifest's both-unavailable state are asserted.
- **Data integrity:** Part IDs, sheet count, TRY currency, stock-sheet cost and quote grand total remain unchanged. Unknown top-level/nested metadata and own __proto__ JSON data keys survive both appends and final export/restore; ordinary prototypes remain unchanged; original and first-restored inputs remain immutable.
- **Files:** domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Implementation commit:** [4dc588e5](https://github.com/Taylan789/MobilyaCAD/commit/4dc588e5a1944f14890be98dbcd2cbb6e1d0d6d3) on dev/github-work.
- **Exact-SHA CI:** [#45858358394](https://github.com/Taylan789/MobilyaCAD/actions/runs/45858358394) SUCCESS — TypeScript + production build and lint.
- **Exact-SHA QA:** [#45858358421](https://github.com/Taylan789/MobilyaCAD/actions/runs/45858358421) SUCCESS — 378/378 frontend + 826/826 domain tests; DOM-194 passed as domain test #459; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. Full dependency installation reported 4 moderate advisories.
- **Exact-SHA Pages:** [#45858358411](https://github.com/Taylan789/MobilyaCAD/actions/runs/45858358411) SUCCESS; deployment log confirms pages_build_version=4dc588e5a1944f14890be98dbcd2cbb6e1d0d6d3 at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** no production runtime/API change and no frontend/**, adapter/benchmark-owned, secrets/settings or main files changed. UI-owned INT-003 remains separate; INT-002/PERF-001 remain specialist-owned and no specialist branch was verified. CNC, supplier authenticity, sheet yield/kerf and physical workshop suitability remain unverified; viewport p95/memory remain NOT MEASURED.
- **Next:** DOM-195 — verify standalone history import into an empty JSON v2 envelope, then immutable append and export/restore with metadata preservation and non-empty-history overwrite protection.


## 26 Kasım 2026 20:07 TRT — DOM-195 VERIFIED

- **Base HEAD:** dev/github-work 08b8bc77cc243d04703fb229e5b657166ad3fe33.
- **Implementation/test commit:** [6422193ca4c788b5c343ad347e7b2edde9885d7a](https://github.com/Taylan789/MobilyaCAD/commit/6422193ca4c788b5c343ad347e7b2edde9885d7a) on dev/github-work.
- **Delivery:** Added a domain regression that exports a mixed legacy/strict quote-revision history to standalone JSON v1, imports it into an empty matching JSON v2 project envelope, serializes/restores the project, appends a third revision, re-reads the project history and exports/parses the standalone history again. The test also proves the imported legacy marker remains absent, strict markers remain explicit, own __proto__ metadata survives without prototype pollution, all source/target objects remain immutable, and a second import cannot overwrite the now non-empty history.
- **Files in implementation commit:** domain/production/projectQuoteRevisionProjectFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md. No production runtime source, frontend/**, adapter/benchmark-owned files, workflow, secrets/settings or main changed.
- **Exact-SHA CI:** [#45865536152](https://github.com/Taylan789/MobilyaCAD/actions/runs/45865536152) SUCCESS — TypeScript, production build and lint; 36 existing warnings / 0 errors.
- **Exact-SHA QA:** [#45865536280](https://github.com/Taylan789/MobilyaCAD/actions/runs/45865536280) SUCCESS — 378/378 frontend + 827/827 domain tests; DOM-195 passed as domain test #542; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#45865536182](https://github.com/Taylan789/MobilyaCAD/actions/runs/45865536182) SUCCESS; deployment log confirms pages_build_version=6422193ca4c788b5c343ad347e7b2edde9885d7a at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** This is a tested domain/import contract slice, not editor UI integration. CAD geometry/3D synchronization and UX did not change. Viewport p95/memory remain NOT MEASURED; existing large JS chunk warning and 36 lint warnings remain. CNC, supplier authenticity, kerf/sheet yield and physical workshop suitability remain unverified/human validation.
- **Parallel lanes:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and untouched because App startup/new/save/open wiring is still deferred. No agent/integration-performance-* branch or specialist PR was found; the specialist workflow job is disabled, so INT-002/PERF-001 remain specialist-owned and unverified. QA-003 remains blocked on INT-001/INT-002 evidence.
- **AI Developer:** run [#45810848741](https://github.com/Taylan789/MobilyaCAD/actions/runs/45810848741) failed with OpenRouter free-model daily HTTP 429 (50/50 requests exhausted; reset 27 November 2026 03:00 TRT). It was not rerun before reset; no paid fallback, secret or quota setting change.
- **Next:** DOM-196 — reconcile imported mixed-version history source-map/integrity audit totals before and after project-envelope restore and a subsequent append, without promoting legacy/missing manifests into comparable data.


## 26 November 2026 21:50 TRT — DOM-196 mixed-version quote-history audit reconciliation (VERIFIED)

- **Implementation commit:** [2157fd25dabeec248effec10faa9907e603db5a4](https://github.com/Taylan789/MobilyaCAD/commit/2157fd25dabeec248effec10faa9907e603db5a4) on dev/github-work.
- **Delivery:** Added an end-to-end domain regression for a legacy material-cost-basis v1 revision without an aggregate Part manifest and a strict v2 revision with an explicit manifest. The test verifies source-map and source-integrity audit equality before/after standalone-history import and project JSON restore; then appends a strict revision with no material-cost basis, checks additive counters against the new revision, preserves set-deduplicated unique IDs, confirms from-unavailable/to-unavailable manifest comparisons, re-exports/re-parses, and checks own __proto__ metadata remains safe.
- **Implementation files:** domain/production/projectQuoteRevisionProjectFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md. No production runtime source, frontend/**, adapter/performance-owned files, workflow, secrets/settings or main changed.
- **Exact-SHA CI:** [#45879471806](https://github.com/Taylan789/MobilyaCAD/actions/runs/45879471806) SUCCESS — TypeScript production build and lint; 36 existing warnings / 0 errors.
- **Exact-SHA QA:** [#45879471993](https://github.com/Taylan789/MobilyaCAD/actions/runs/45879471993) SUCCESS — 384/384 frontend + 828/828 domain tests; DOM-196 passed as domain test #543; shared-domain typecheck, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) all passed.
- **Exact-SHA Pages:** [#45879471822](https://github.com/Taylan789/MobilyaCAD/actions/runs/45879471822) SUCCESS — deployment log confirms pages_build_version=2157fd25dabeec248effec10faa9907e603db5a4 at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** This is audit/persistence regression coverage, not a new runtime feature or editor UI integration. The production bundle still reports a large JS chunk (~1.71 MB); lint has 36 existing warnings; viewport p95 and memory remain NOT MEASURED. CNC, supplier authenticity, sheet yield, kerf and physical workshop suitability remain unverified/human validation.
- **Parallel lanes:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and untouched; open UI PRs were not merged. No agent/integration-performance branch or specialist PR was found; specialist job was skipped, so INT-002/PERF-001 remain specialist-owned and unverified. QA-003 remains dependent on INT-001/INT-002 evidence.
- **AI Developer:** run [#45810848741](https://github.com/Taylan789/MobilyaCAD/actions/runs/45810848741) failed with OpenRouter free-model daily HTTP 429 (50/50 requests exhausted; reset 27 November 2026 03:00 TRT). No rerun was attempted before reset; no paid fallback, secret or quota setting was changed.
- **Next:** INT-003 — UI-owned JSON v2 editor startup/new/save/open integration; then exact-SHA INT-001/INT-002 adapter evidence, specialist-owned PERF-001 baseline, and QA-003 after those prerequisites.


## 26 Kasım 2026 22:17 TRT — DOM-197 özel panel ailesi (VERIFIED)

- **Base HEAD:** `dev/github-work` `eff12f35d89f79d3ed54d9c80f324b6f23aa3682`.
- **Implementation commit:** [ea22d47fb1fbbe8a2b43c339d3efb26ab355952a](https://github.com/Taylan789/MobilyaCAD/commit/ea22d47fb1fbbe8a2b43c339d3efb26ab355952a), yalnızca `dev/github-work`.
- **Teslimat:** Bağımsız `panel` ailesi eklendi. Kullanıcı açık mm genişlik/uzunluk/kalınlık, adet, malzeme kimliği veya legacy etiketi, dört kenar bantlama bayrağı ve damar yönü verir. Motor tek kararlı Part satırı üretir; katalog kimliği varsa gerçek kalınlığı katalogla eşleştirir.
- **Uçtan uca kapsam:** Proje agregatörü yeni aileyi tanır. Açık dikdörtgen kesit mevcut `panelCutouts` ile Part'a bağlanır; net alan/hacim ve kenar bantlama özeti hesaplanır. Kesitli panel export adapter geometriyi koruyana kadar export engeli sürer.
- **Değişen dosyalar:** `domain/production/panelConstruction.ts`, `domain/production/panelConstruction.test.mjs`, `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `.github/workflows/qa-test.yml`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Exact-SHA CI:** [#45882909727](https://github.com/Taylan789/MobilyaCAD/actions/runs/45882909727) SUCCESS — frontend production build ve lint.
- **Exact-SHA QA:** [#45882909771](https://github.com/Taylan789/MobilyaCAD/actions/runs/45882909771) SUCCESS — 387/387 frontend + 837/837 domain test; yeni özel panel ve proje entegrasyon regresyonları geçti; shared-domain strict TypeScript, lint (36 warning / 0 error), production build ve production-only dependency audit (0 vulnerability) geçti.
- **Exact-SHA Pages:** [#45882909861](https://github.com/Taylan789/MobilyaCAD/actions/runs/45882909861) SUCCESS — deployment log `pages_build_version=ea22d47fb1fbbe8a2b43c339d3efb26ab355952a` doğruladı; https://taylan789.github.io/MobilyaCAD/.
- **Bilinen sınırlar:** Ana JS chunk 1.716 MB ve 500 kB üstü uyarı sürüyor; 36 lint warning var. Kesitli panel adapter export'u bilerek bloklanır. Frontend UI, yerleşim, bağlantı, taşıyıcı, CNC/postprocessor ve fiziksel tezgâh/raf güvenliği bu dilimde tamamlanmadı.
- **Paralel roller:** `frontend/**` değiştirilmedi. UI ajanının önceki commit'i [eff12f3](https://github.com/Taylan789/MobilyaCAD/commit/eff12f35d89f79d3ed54d9c80f324b6f23aa3682) ayrı bir UI görünürlük iyileştirmesiydi; exact-SHA CI/QA/Pages başarıyla dağıtıldı. Integration/Performance branch'i bulunmadı; specialist-owned INT-002/PERF-001 ölçülmedi. AI Developer [#45810848741](https://github.com/Taylan789/MobilyaCAD/actions/runs/45810848741) OpenRouter free-model daily HTTP 429 ile başarısız; limit reset 27 Kasım 2026 03:00 TRT olduğundan bu turda rerun edilmedi; secret/ücretli fallback ayarı değiştirilmedi.
- **Sonraki adım:** DOM-198 — özel panel Part'ının snapshot/nesting veri akışında kimlik, adet, malzeme, kalınlık ve damar yönü kayıpsızlığını doğrula; UI-owned editor handoff ve specialist-owned INT-002/PERF-001 ayrı kalır.

## 26 Kasım 2026 23:10 TRT — DOM-198 VERIFIED

- **Base HEAD:** `dev/github-work` `c97121734a96818a5abdfbc91b391defd2499b30`.
- **Implementation/test commit:** [`96904d1d9e5ce577919da2f9cecb45acca0860d5`](https://github.com/Taylan789/MobilyaCAD/commit/96904d1d9e5ce577919da2f9cecb45acca0860d5).
- **Delivery:** Added `panelPartNestingContract.test.mjs`. A selected custom panel is checked across production aggregation, grouped nesting input and the complete project Part snapshot. The regression verifies stable Part/furniture IDs, 1200 × 620 × 18 mm dimensions, quantity 3, catalog material ID, grain direction, edge-banding flags and an excluded second panel's full snapshot metadata. The production report remains immutable and the batch piece count equals the selected quantity.
- **Changed files in implementation commit:** `domain/production/panelPartNestingContract.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. No runtime production source, `frontend/**`, adapter/performance-owned file, workflow, secret/setting or `main` change.
- **Exact-SHA CI:** [#45888896593](https://github.com/Taylan789/MobilyaCAD/actions/runs/45888896593) SUCCESS — frontend production build and lint; 36 existing warnings / 0 errors.
- **Exact-SHA QA:** [#45888896546](https://github.com/Taylan789/MobilyaCAD/actions/runs/45888896546) SUCCESS — 387/387 frontend + 838/838 domain tests; DOM-198 passed as domain test #87; shared-domain strict TypeScript, lint 36 warnings / 0 errors, production build and production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#45888896526](https://github.com/Taylan789/MobilyaCAD/actions/runs/45888896526) SUCCESS — deployment log confirms `pages_build_version=96904d1d9e5ce577919da2f9cecb45acca0860d5` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** This is a domain contract/regression slice, not a new UI or nesting placement optimizer. The main JS chunk remains 1,716.70 kB (gzip 477.77 kB) with the existing 500 kB warning; lint retains 36 warnings. Cutout geometry remains blocked from nesting/export until an adapter proves lossless support. No CNC/postprocessor or physical workshop validation is claimed.
- **Parallel lanes:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and unmerged; its description explicitly defers editor startup/new/save/open wiring until App.tsx owners finish. No `agent/integration-performance-*` branch was found and the specialist job was skipped; INT-002/PERF-001 remain specialist-owned and unverified. QA-003 remains blocked on INT-001/INT-002 evidence.
- **AI Developer:** [run #45810848741](https://github.com/Taylan789/MobilyaCAD/actions/runs/45810848741) failed with OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 27 November 2026 03:00 TRT). It was not rerun before reset; no paid fallback, secret or quota setting was changed.
- **Next:** DOM-199 — verify custom-panel dimension/material/thickness/grain/edge changes invalidate an existing saved cut-plan freshness snapshot; keep INT-003, INT-002 and PERF-001 ownership isolated.


## 27 Kasım 2026 00:58 TRT — DOM-199 VERIFIED

- **Base HEAD:** `dev/github-work` `e2c557ab3b1066b1ff83770e61ec0644c0e5a735`.
- **Implementation commit:** [`ea92da77d71c1e79d92754f11cac234bf0f5da7f`](https://github.com/Taylan789/MobilyaCAD/commit/ea92da77d71c1e79d92754f11cac234bf0f5da7f).
- **Delivery:** Added a real custom-panel production → selected nesting batch → JSON v2 project Part snapshot → saved cut-plan freshness regression. A baseline remains fresh; changing width, length, quantity, catalogue material, thickness, grain direction or any edge-band flag makes the saved plan stale with null result/JSON. A changed excluded custom panel also invalidates the full project snapshot. The saved plan input remains unchanged.
- **Changed files:** `domain/production/projectSheetCutPlanFreshness.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`. No `frontend/**`, adapter/benchmark-owned file, runtime CNC/machine output, secret/setting or `main` change.
- **Exact-SHA CI:** [#45902162133](https://github.com/Taylan789/MobilyaCAD/actions/runs/45902162133) SUCCESS — frontend production build and lint.
- **Exact-SHA QA:** [#45902162093](https://github.com/Taylan789/MobilyaCAD/actions/runs/45902162093) SUCCESS — 389/389 frontend + 839/839 domain tests; DOM-199 passed as domain test #692; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#45902162123](https://github.com/Taylan789/MobilyaCAD/actions/runs/45902162123) SUCCESS — deployment log confirms `pages_build_version=ea92da77d71c1e79d92754f11cac234bf0f5da7f` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** This is a domain freshness contract test, not editor UI wiring or cutout-aware nesting/export. The build retains its existing >500 kB chunk warning; lint retains 36 warnings. CNC, machine-specific postprocessor and physical workshop validation remain unverified.
- **Parallel lanes:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and unmerged; its App startup/new/save/open integration is explicitly deferred. No integration/performance specialist branch exists; that workflow job remains disabled and INT-002/PERF-001 stay specialist-owned. Latest AI Developer [#45890606689](https://github.com/Taylan789/MobilyaCAD/actions/runs/45890606689) failed on OpenRouter free-model daily HTTP 429; reset is 27 November 2026 03:00 TRT, so it was not rerun.
- **Next:** DOM-200 — reconcile custom-panel edits with user-priced material consumption and immutable quote snapshot/revision source totals without inventing prices; UI/adapter integration remains with its owners.
- **Base HEAD:** `dev/github-work` `e2c557ab3b1066b1ff83770e61ec0644c0e5a735`.
- **Implementation commit:** this entry is included in the implementation commit; the resulting SHA and exact-SHA Actions evidence will be recorded after GitHub creates and verifies that commit.
- **Delivery:** Added a real custom-panel production → selected nesting batch → JSON v2 project Part snapshot → saved cut-plan freshness regression. A baseline remains fresh; changing width, length, quantity, catalogue material, thickness, grain direction or any edge-band flag makes the saved plan stale with null result/JSON. A changed excluded custom panel also invalidates the full project snapshot. The saved plan input remains unchanged.
- **Changed files:** `domain/production/projectSheetCutPlanFreshness.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`. No `frontend/**`, adapter/benchmark-owned file, runtime CNC/machine output, secret/setting or `main` change.
- **Automated checks:** exact-SHA CI, QA, strict shared-domain TypeScript, lint, production build, production dependency audit and Pages deployment are pending; no result is claimed yet.
- **Known limits:** This is a domain freshness contract test, not editor UI wiring or cutout-aware nesting/export. CNC, machine-specific postprocessor and physical workshop validation remain unverified.
- **Parallel lanes:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and unmerged; its App startup/new/save/open integration is explicitly deferred. No integration/performance specialist branch exists; that workflow job remains disabled and INT-002/PERF-001 stay specialist-owned. Latest AI Developer [#45890606689](https://github.com/Taylan789/MobilyaCAD/actions/runs/45890606689) failed on OpenRouter free-model daily HTTP 429; reset is 27 November 2026 03:00 TRT, so it was not rerun.
- **Next:** DOM-200 — reconcile custom-panel edits with user-priced material consumption and immutable quote snapshot/revision source totals without inventing prices; UI/adapter integration remains with its owners.


## 27 Kasım 2026 01:44 TRT — DOM-200 VERIFIED: özel panel teklif fiyatı / revizyon kaynağı

- **Implementation commit:** [2a226df4108f6d8233b93b78839a65e07ce8ffd0](https://github.com/Taylan789/MobilyaCAD/commit/2a226df4108f6d8233b93b78839a65e07ce8ffd0) on dev/github-work.
- **Teslimat:** domain/production/projectCustomPanelQuoteRevision.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md; AI_PROGRESS.md. Runtime production source and frontend were not changed.
- **Otomatik test:** exact-SHA QA [#45906549666](https://github.com/Taylan789/MobilyaCAD/actions/runs/45906549666) SUCCESS. Frontend 389/389, domain 841/841; new DOM-200 tests #107 and #108 passed. The test verifies a real family=panel production Part, 38 mm catalog match, normalized mm dimensions, quantity-weighted net m² pricing, net-consumption cost basis, immutable snapshots, two quote revisions and history JSON serialize/parse. 36 mm price cannot be applied to a 38 mm Part; missing/mismatched price returns incomplete with no partial total or revision.
- **Maliyet kanıtı:** first quote 2 × 2000 × 600 mm = 2.4 m² × 1,250 minor TRY = 3,000; edited quote 3 × 2100 × 600 mm = 3.78 m² × 1,400 minor TRY = 5,292. Both revisions preserve the stable Part ID and their own price-list version/source reference; the first snapshot remains unchanged.
- **CI:** [#45906549744](https://github.com/Taylan789/MobilyaCAD/actions/runs/45906549744) SUCCESS — frontend TypeScript/production build and lint completed. QA strict shared-domain TypeScript and production build succeeded; lint reported 36 warnings / 0 errors; production-only audit found 0 vulnerabilities. Full npm install reported 4 moderate dependency advisories; no dependency change was made.
- **Test-site deployment:** [Pages #45906549742](https://github.com/Taylan789/MobilyaCAD/actions/runs/45906549742) SUCCESS. Deploy log confirms pages_build_version=2a226df4108f6d8233b93b78839a65e07ce8ffd0 and environment URL https://taylan789.github.io/MobilyaCAD/. This commit contains domain tests/docs only, so it does not introduce a visible frontend redesign.
- **Known limits:** UI save/open integration remains UI-owned INT-003 (PR #206 draft, untouched). Cutout-aware quote pricing, adapter lossless export, viewport p95/memory and CNC/postprocessor remain unverified. No integration-performance branch was found; specialist job skipped, INT-002/PERF-001 still specialist-owned. AI Developer [#45890606689](https://github.com/Taylan789/MobilyaCAD/actions/runs/45890606689) failed on OpenRouter free-model HTTP 429; reset 27 Nov 03:00 TRT, so no premature rerun or paid/secret/config change.
- **Next:** DOM-201 — verify custom-panel cutout-aware net face area pricing and source Part provenance while preserving the existing export blocker.


## 27 Kasım 2026 02:47 TRT — DOM-201 kesitli özel panel teklif alanı (Actions pending)

- **Base HEAD:** `dev/github-work` `74742731b0ced2a90c613de0cb6ac5f239a97208`.
- **Implementation commit:** [0bf61e6ec3fe68186642eed21c61525d8477085d](https://github.com/Taylan789/MobilyaCAD/commit/0bf61e6ec3fe68186642eed21c61525d8477085d).
- **Teslimat:** `projectCustomPanelQuoteRevision.test.mjs` fixture'ı opsiyonel açık `panelCutouts` isteğini kullanabilir hale geldi. DOM-201 regresyonu, 2000 × 600 × 38 mm özel panelde 400 × 300 mm açık geçiş açıklığının net yüz alanından çıkarıldığını, quantity 2 ile 2.16 m² fiyatlandığını, 1,250 minor TRY/m² kullanıcı fiyatıyla 2,700 minor TRY toplamı ve `custom-worktop-panel` source Part izini doğrular.
- **Fail-closed kabulü:** Kesitli Part `panelGeometry` taşıdığı için üretim raporu `canExport=false` kalır ve JSON v1/CSV export blocker kaldırılmaz. Bu test adapter desteği varmış gibi davranmaz.
- **Değişen dosyalar:** `domain/production/projectCustomPanelQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`. Runtime production source, `frontend/**`, adapter/benchmark-owned files, workflows, secrets/settings ve `main` değiştirilmedi.
- **Otomatik kontroller:** VERIFIED — CI [#45913317715](https://github.com/Taylan789/MobilyaCAD/actions/runs/45913317715) SUCCESS; QA [#45913317625](https://github.com/Taylan789/MobilyaCAD/actions/runs/45913317625) SUCCESS (392/392 frontend + 842/842 domain, strict TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities); Pages [#45913317691](https://github.com/Taylan789/MobilyaCAD/actions/runs/45913317691) SUCCESS, exact implementation SHA deployed to https://taylan789.github.io/MobilyaCAD/.
- **Bilinen sınırlar:** Bu domain fiyatlama regresyonudur; frontend editor/save-open, JSON/CSV adapter, nesting optimizer, CNC/postprocessor ve fiziksel atölye doğrulaması sağlamaz. Viewport p95/bellek ölçülmedi; specialist-owned INT-002/PERF-001 ve QA-003 blokajı sürüyor.
- **Paralel roller:** UI-owned INT-003 PR #206 draft/untouched; Integration/Performance job `if: false`, no specialist branch/PR; INT-002/PERF-001 specialist-owned and QA-003 blocked. AI Developer #45890606689 hit OpenRouter free daily HTTP 429; reset passed at 03:00 TRT, but no rerun was started during this branch write/verification window to avoid a second concurrent writer.
- **Next:** DOM-202 — invalid, overlapping or Part-dimension-mismatched cutout geometry must block quote snapshot/revision creation with no partial monetary total; then preserve UI-owned INT-003 and specialist-owned INT-002/PERF-001 boundaries.

## 27 Kasım 2026 03:53 TRT — DOM-202 kesit geometrisi fail-closed teklif kapısı (VERIFIED)

- **Base HEAD:** `dev/github-work` `841da3240cebd732ddb725496edd06af3192f40b`.
- **First attempt:** [59cb664710177f160dea87f89f2c2ce6e43181fd](https://github.com/Taylan789/MobilyaCAD/commit/59cb664710177f160dea87f89f2c2ce6e43181fd); CI passed, QA caught one missing test-local helper, and Pages correctly skipped deployment.
- **Correction implementation commit:** [d65ff698c2262ee51e62e985252634db189eca8f](https://github.com/Taylan789/MobilyaCAD/commit/d65ff698c2262ee51e62e985252634db189eca8f).
- **Delivery:** Added four quote-path regressions for an out-of-bounds opening, overlapping openings, outer geometry width that differs from the production Part, and a missing Part ID. Each case must block the production report with `invalid-panel-geometry`, return no Part result, block the pricing snapshot with null snapshot/currency/cost summary and empty line-source mapping, and reject project revision append.
- **Acceptance:** No partial production list or monetary total can escape from invalid cutout geometry; DOM-201 valid cutout pricing and the existing `panelGeometry` JSON v1/CSV export blocker remain unchanged.
- **Changed files:** `domain/production/projectCustomPanelQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`. No production runtime source, `frontend/**`, adapter/benchmark-owned file, workflow, secret/setting or `main` change.
- **First exact-SHA checks:** CI [#45919823964](https://github.com/Taylan789/MobilyaCAD/actions/runs/45919823964) SUCCESS. QA [#45919824164](https://github.com/Taylan789/MobilyaCAD/actions/runs/45919824164) FAILED: frontend 395/395 passed; domain 842/843 passed, with only the new DOM-202 test failing because `validGeometry`/`opening` helpers were not declared inside the test scope. Type-check/lint/build/audit steps were skipped after the test failure. Pages [#45919824165](https://github.com/Taylan789/MobilyaCAD/actions/runs/45919824165) built the artifact but its exact-SHA gate failed and deploy was skipped; the failed SHA was not published. The test site remains on the prior verified SHA `841da3240cebd732ddb725496edd06af3192f40b`.
- **Known limits:** This verifies domain validation and quote fail-closed behavior only. UI editor/save/open, JSON v1/CSV adapter lossless support, nesting optimization, viewport p95/memory, CNC/postprocessor and physical workshop validation remain outside this slice.
- **Parallel lanes:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft and untouched. Integration/Performance job remains disabled (`if: false`); no specialist branch/PR was verified, so INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked. The prior AI Developer run [#45890606689](https://github.com/Taylan789/MobilyaCAD/actions/runs/45890606689) failed on OpenRouter free daily HTTP 429; no rerun was started because it would introduce another writer on this same branch during the current commit/verification.
- **Next:** DOM-203 — verify cutout inner-edge banding length/quantity and user-priced edge-band quote source reconciliation, without removing unsupported geometry export blockers.

### DOM-202 QA correction — 27 Kasım 2026 03:55 TRT (VERIFIED)

- **Root cause:** The first QA run executed the new domain test and caught a test-harness scoping error: the `opening` and `validGeometry` helpers were constructed in the automation edit script but omitted from the emitted test function. This is a regression-test fixture error, not a production behavior failure.
- **Correction:** Declare both helpers inside the DOM-202 test before constructing its four invalid geometry cases. Keep all production assertions intact; no test is removed or weakened.
- **Changed files in correction:** `domain/production/projectCustomPanelQuoteRevision.test.mjs`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`. No runtime source, frontend, adapter, benchmark, CNC, workflow, secret or `main` changes.
- **Correction exact-SHA CI:** [#45919933383](https://github.com/Taylan789/MobilyaCAD/actions/runs/45919933383) SUCCESS — frontend production build and lint.
- **Correction exact-SHA QA:** [#45919933315](https://github.com/Taylan789/MobilyaCAD/actions/runs/45919933315) SUCCESS — 395/395 frontend + 843/843 domain tests; DOM-202 passed; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities.
- **Correction exact-SHA Pages:** [#45919933307](https://github.com/Taylan789/MobilyaCAD/actions/runs/45919933307) SUCCESS — deployment log confirms `pages_build_version=d65ff698c2262ee51e62e985252634db189eca8f` at https://taylan789.github.io/MobilyaCAD/.
- **Result:** The corrected test fixture is verified; the first failed SHA was never published. DOM-203 is the next domain slice.

## 27 Kasım 2026 04:35 TRT — DOM-203 kesit iç kenar bandı teklif provenance (VERIFIED)

- **Base HEAD:** `dev/github-work` `fd0a98e3a56c78c1c5f1addadbd10f95f1cebf8b`.
- **Implementation commit:** [2bffc90ba97d975c139777032c5387cb567c871c](https://github.com/Taylan789/MobilyaCAD/commit/2bffc90ba97d975c139777032c5387cb567c871c).
- **Delivery:** Added a real project-aggregator regression with two non-overlapping cutouts on a quantity-2 custom panel. It proves inner-only top/left/right banding, direction grouping, quantity-weighted length/count, exact `mm`/`m` price units, user `sourceReference`, stable Part provenance, immutable quote revision JSON round-trip, and no partial snapshot when an inner-edge price is missing.
- **Measured geometry:** Per panel, 700 mm top + 300 mm left + 200 mm right inner edges; quantity 2 produces 1.4 m top, 600 mm left and 400 mm right. Priced fixture total is 4,985 minor TRY; fixture values are test-only and are not a real workshop price.
- **Changed files:** `domain/production/projectEdgeBandingQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. No production runtime source, `frontend/**`, adapter/benchmark-owned file, workflow, secret/setting or `main` change.
- **Exact-SHA CI:** [#45923732361](https://github.com/Taylan789/MobilyaCAD/actions/runs/45923732361) SUCCESS — frontend production TypeScript build and lint.
- **Exact-SHA QA:** [#45923732431](https://github.com/Taylan789/MobilyaCAD/actions/runs/45923732431) SUCCESS — 395/395 frontend tests + 844/844 domain tests; DOM-203 passed; shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only dependency audit (0 vulnerabilities) passed. `npm ci` also reported 4 moderate vulnerabilities across the full dependency tree; no blind dependency update was applied. Existing frontend bundle warning remains (>500 kB chunk; measured main JS 1,716.70 kB).
- **Exact-SHA Pages:** [#45923732356](https://github.com/Taylan789/MobilyaCAD/actions/runs/45923732356) SUCCESS — deploy log confirms `pages_build_version=2bffc90ba97d975c139777032c5387cb567c871c` at https://taylan789.github.io/MobilyaCAD/.
- **Export safety:** `canExport=false` remains for `panelGeometry` and `edgeBandingByEdge`; JSON v1/CSV adapter losslessness is not claimed. This slice proves domain consumption/pricing only, not nesting, CNC, machine coordinates or physical workshop safety.
- **Parallel lanes:** UI-owned PR [#261](https://github.com/Taylan789/MobilyaCAD/pull/261) remains separate and untouched; its head `2f37e7c` has CI [#45919520281](https://github.com/Taylan789/MobilyaCAD/actions/runs/45919520281) and QA [#45919551496](https://github.com/Taylan789/MobilyaCAD/actions/runs/45919551496) SUCCESS, but it has not been merged or deployed and visual screenshot acceptance is not evidenced. No Integration/Performance specialist branch/PR was found; PERF-001/INT-002 remain specialist-owned, and QA-003 remains gated on adapter evidence.
- **AI Developer:** [run #45920651690](https://github.com/Taylan789/MobilyaCAD/actions/runs/45920651690) failed on OpenRouter free daily HTTP 429. No active run existed, but the returned rate-limit reset is 2026-11-28 00:00 UTC / 03:00 TRT; no unsafe early rerun was attempted and no credentials/settings were changed.
- **Next:** DOM-204 — prove that changing a cutout inner-edge band ID/unit invalidates saved JSON v2/v3 cut-plan freshness while export remains fail-closed; then preserve UI-owned INT-003 and specialist-owned INT-002/PERF-001 boundaries.


## 27 Kasım 2026 07:54 TRT — DOM-206 hariç kesitli Part açıklık geometrisi freshness (VERIFIED)

- **Base HEAD:** `dev/github-work` `7a6f27043fc8c0eb072290b9022513254ad75c31`.
- **Kullanıcı akışı:** Kullanıcı yalnızca dikdörtgen paneli nesting'e seçer; aynı projedeki kesitli özel panel hariç kalır. Hariç panelde açıklığın x/y konumu veya genişlik/uzunluğu değiştiğinde kayıtlı kesim planı eski geometriyi kullanmamalıdır.
- **Teslimat:** Gerçek `calculateCabinetProjectProductionWithDiagnostics` proje fixture'ında ilk açıklığın x, y, width ve length alanlarını ayrı ayrı değiştirerek JSON v2/v3 freshness ve `createFreshProjectSheetCutPlanExport` kapısını doğrulayan DOM-206 regresyonu eklendi. Değişmeyen plan fresh kalır; her geometri değişikliği stale/blocked, `result=null`, `json=null` üretir.
- **Güvenlik/kapsam:** Test-only adapter override yalnızca freshness katmanını izole eder. Gerçek rapor hâlâ `panelGeometry` ve `edgeBandingByEdge` blocker'larıyla export edilemez. Runtime domain kodu, frontend, adapter, benchmark, CNC, workflow, secrets/settings ve `main` değiştirilmedi.
- **Değişen dosyalar:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Implementation commit:** [4b72a34cf35eb677a6518be69d27da11db0562a2](https://github.com/Taylan789/MobilyaCAD/commit/4b72a34cf35eb677a6518be69d27da11db0562a2).
- **Exact-SHA CI:** [#45942934395](https://github.com/Taylan789/MobilyaCAD/actions/runs/45942934395) SUCCESS — frontend TypeScript production build and lint.
- **Exact-SHA QA:** [#45942934439](https://github.com/Taylan789/MobilyaCAD/actions/runs/45942934439) SUCCESS — 407/407 frontend + 848/848 domain tests; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit (0 vulnerabilities).
- **Exact-SHA Pages:** [#45942934489](https://github.com/Taylan789/MobilyaCAD/actions/runs/45942934489) SUCCESS — deployment log confirms `pages_build_version=4b72a34cf35eb677a6518be69d27da11db0562a2` at https://taylan789.github.io/MobilyaCAD/.
- **Build observation:** existing >500 kB chunk warning remains; main JS 1,717.26 kB (477.91 kB gzip), CSS 496.59 kB (82.20 kB gzip). No performance claim is made.
- **Bilinen sınırlar:** Kesitli geometri JSON v1/CSV adapter'ında desteklenmiyor; CNC/postprocessor veya fiziksel üretim uygunluğu yok. Viewport p95/bellek NOT MEASURED.
- **Paralel işler:** UI-owned PR [#265](https://github.com/Taylan789/MobilyaCAD/pull/265) ayrı kalıyor; QA [#45942284817](https://github.com/Taylan789/MobilyaCAD/actions/runs/45942284817) 408/408 frontend + 847/847 domain test geçti, ancak exact-head CI bu turda doğrulanamadı; merge/deploy yapılmadı. AI Developer [#45931417737](https://github.com/Taylan789/MobilyaCAD/actions/runs/45931417737) OpenRouter free daily HTTP 429 nedeniyle başarısız; reset 28 Kasım 2026 03:00 TRT, bu nedenle erken rerun yapılmadı.
- **Sonraki adım:** DOM-207 — excluded cutout Part'ta açıklık ekleme/silme/ID ve sıralama değişikliklerinin v2/v3 freshness ve downstream null-export kapısını doğrula; UI-owned INT-003, specialist-owned INT-002/PERF-001 ve QA-003 bağımlılıklarını koru.


## 27 Kasım 2026 08:54 TRT — DOM-207 VERIFIED

- **Base HEAD:** `dev/github-work` `a4d4a8c4703b5a192c15e6962487ac341c5b5529`; bu sırada UI-owned PR [#265](https://github.com/Taylan789/MobilyaCAD/pull/265) ayrı UI kapsamıyla dalda birleştirildi ve önceki Pages run [#45948065058](https://github.com/Taylan789/MobilyaCAD/actions/runs/45948065058) bu SHA'yı başarıyla dağıttı. Bu ajan frontend dosyalarına dokunmadı.
- **İlk implementation commit:** [28505655f6ce49bca46a404f0bba22aeedbd370a](https://github.com/Taylan789/MobilyaCAD/commit/28505655f6ce49bca46a404f0bba22aeedbd370a). CI [#45948321896](https://github.com/Taylan789/MobilyaCAD/actions/runs/45948321896) SUCCESS; QA [#45948321870](https://github.com/Taylan789/MobilyaCAD/actions/runs/45948321870) found one DOM-207 fixture failure (848/849 domain tests). The fixture removed the only cutout carrying a configured right-edge band, so the production fixture correctly blocked before the freshness assertion. Pages [#45948321879](https://github.com/Taylan789/MobilyaCAD/actions/runs/45948321879) failed its exact-SHA QA gate; this SHA was not deployed.
- **Düzeltme / final implementation:** [395fe2f5f41205f3291cc77bcdf5fcd395d67d6e](https://github.com/Taylan789/MobilyaCAD/commit/395fe2f5f41205f3291cc77bcdf5fcd395d67d6e). Fixture now keeps the configured top/left/right edge-band coverage in the remaining openings while testing add, remove, ID replacement and order changes. No runtime domain behavior was changed.
- **Değişen dosyalar:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`; correction commit only updates the domain regression fixture. No `frontend/**`, adapter/benchmark-owned file, CNC/postprocessor, workflow, secret/setting or `main` change.
- **Exact-SHA CI:** [#45948449800](https://github.com/Taylan789/MobilyaCAD/actions/runs/45948449800) SUCCESS.
- **Exact-SHA QA:** [#45948449810](https://github.com/Taylan789/MobilyaCAD/actions/runs/45948449810) SUCCESS — 408/408 frontend + 849/849 domain tests; DOM-207 subtest #666 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit found 0 vulnerabilities.
- **Exact-SHA Pages:** [#45948449825](https://github.com/Taylan789/MobilyaCAD/actions/runs/45948449825) SUCCESS. Deployment log confirms `pages_build_version=395fe2f5f41205f3291cc77bcdf5fcd395d67d6e`; test site: https://taylan789.github.io/MobilyaCAD/.
- **Build observation:** Vite JS bundle 1,717.77 kB (478.04 kB gzip), CSS 497.55 kB (82.31 kB gzip); >500 kB chunk warning remains. Viewport p95 and memory are NOT MEASURED; no performance claim is made.
- **Paralel işler:** UI-owned PR [#265](https://github.com/Taylan789/MobilyaCAD/pull/265) is merged and included in the deployed branch; UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft/unmerged and untouched. Integration/Performance job was skipped (`if: false`) and no specialist branch was found; INT-002/PERF-001 remain specialist-owned, QA-003 remains gated on adapter evidence.
- **AI Developer:** run [#45931417737](https://github.com/Taylan789/MobilyaCAD/actions/runs/45931417737) failed with OpenRouter free-model daily HTTP 429 (remaining 0; reset 28 November 2026 03:00 TRT). No premature rerun, paid fallback, secret or workflow setting change.
- **Bilinen sınırlar:** cutout `panelGeometry` and `edgeBandingByEdge` adapter blockers remain; no cutout nesting, JSON v1/CSV round-trip or CNC/postprocessor support is claimed. Physical machine/workshop validation remains human responsibility.
- **Sonraki adım:** DOM-208 — excluded cutout Part `panelGeometry` schema, board dimensions and outer-edge metadata edits must invalidate freshness; malformed/incomplete geometry must remain fail-closed.

## 27 Kasım 2026 09:34 TRT — DOM-208 VERIFIED

- **Base HEAD:** `dev/github-work` `4590bccebf85a0489134c206ca4819cc71b5bcc1`.
- **Implementation commit:** [1b92a3fb5af1e29d0d1bb396947fae29fada88f6](https://github.com/Taylan789/MobilyaCAD/commit/1b92a3fb5af1e29d0d1bb396947fae29fada88f6).
- **Teslimat:** DOM-208 regression slice extends the real project aggregator fixture. It checks JSON v2/v3 freshness for excluded cutout Part panelGeometry schema metadata, valid board width/length/thickness changes, and matched outer-edge metadata changes. It also checks unsupported schema, missing outer-edge metadata/cutout list, Part dimension mismatch, outer-edge mismatch, and unknown geometry fields fail closed without partial Parts.
- **Changed files:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`. No production runtime source, `frontend/**`, adapter/benchmark-owned file, CNC/postprocessor, workflow, secret/setting or `main` change.
- **Acceptance:** unchanged v2/v3 stays fresh; valid geometry/Part changes stale and downstream export returns blocked/null; invalid current geometry is blocked at the production aggregator with no partial result; actual JSON v1/CSV `panelGeometry` and `edgeBandingByEdge` blockers remain.
- **Exact-SHA CI:** [#45953383797](https://github.com/Taylan789/MobilyaCAD/actions/runs/45953383797) SUCCESS — frontend TypeScript production build and lint.
- **Exact-SHA QA:** [#45953383660](https://github.com/Taylan789/MobilyaCAD/actions/runs/45953383660) SUCCESS — 412/412 frontend + 850/850 domain tests; DOM-208 test #667 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit found 0 vulnerabilities.
- **Exact-SHA Pages:** [#45953383663](https://github.com/Taylan789/MobilyaCAD/actions/runs/45953383663) SUCCESS — deployment log confirms `pages_build_version=1b92a3fb5af1e29d0d1bb396947fae29fada88f6` and URL https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** this is regression/contract evidence only. It does not add cutout nesting, JSON v1/CSV adapter support, CNC output, machine coordinates or physical workshop validation. Viewport p95/memory remain NOT MEASURED.
- **Parallel lanes:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft/open and untouched. No `agent/integration-performance-*` branch was found; INT-002/PERF-001 remain specialist-owned, QA-003 remains blocked on adapter evidence. AI Developer [run #45931417737](https://github.com/Taylan789/MobilyaCAD/actions/runs/45931417737) is blocked by OpenRouter free daily 429 until 28 November 2026 03:00 TRT; no early rerun or paid fallback.
- **Next:** DOM-209 — add bounded byte/depth limits to canonical project Part snapshot serialization; oversized geometry metadata must fail atomically.


## 27 Kasım 2026 10:40 TRT — DOM-209 VERIFIED

- **Base HEAD:** `dev/github-work` `73508afff590153c60bfbb284e9e1014d2f9c687`.
- **Product slice:** canonical project Part snapshot v1 now has an 8 MiB UTF-8 serialized-envelope limit (including JSON escaping, IDs and envelope framing) and a maximum nesting depth of 64 object/array containers. Byte accounting is incremental during canonicalization; validation checks the serialized entry budget before parsing embedded Part JSON.
- **Atomic failure:** an oversized or over-depth Part throws before a snapshot is returned. The existing cut-plan serializer validates the snapshot before JSON.stringify and returns `status: "blocked"`, `json: null`; no partial Part snapshot or cut-plan JSON is emitted.
- **Regression coverage added:** exact 8 MiB boundary accepted; one byte over rejected by creation and validation; 64 nested containers accepted and 65 rejected; oversized `panelGeometry` blocks cut-plan JSON with null output. Existing v2/v3 round-trip fixtures remain in the suite.
- **Changed files:** `domain/production/projectPartSnapshot.ts`, `domain/production/projectPartSnapshot.test.mjs`, `domain/production/projectSheetCutPlanFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Implementation commit:** [7b4a1517](https://github.com/Taylan789/MobilyaCAD/commit/7b4a1517eb95788ade26c944fc53736715f6c0d0).
- **Exact-SHA CI:** [CI #45961079534](https://github.com/Taylan789/MobilyaCAD/actions/runs/45961079534) SUCCESS — frontend build and lint.
- **Exact-SHA QA:** [QA #45961079509](https://github.com/Taylan789/MobilyaCAD/actions/runs/45961079509) SUCCESS — 415/415 frontend + 853/853 domain tests; DOM-209 tests #270, #271 and #696 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit 0 vulnerabilities.
- **Exact-SHA Pages:** [Pages #45961079519](https://github.com/Taylan789/MobilyaCAD/actions/runs/45961079519) SUCCESS — deployment log confirms `pages_build_version=7b4a1517eb95788ade26c944fc53736715f6c0d0`; test site https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** this is a resource-boundary and fail-closed slice, not cutout nesting, JSON v1/CSV support, CNC/postprocessor output, machine coordinates or physical workshop validation. Viewport p95 and memory remain NOT MEASURED.
- **Parallel ownership:** no frontend files changed. UI-owned INT-003 PR #206 remains separate; specialist INT-002/PERF-001 remain specialist-owned (the integration/performance workflow job is disabled with `if: false`); QA-003 still awaits adapter evidence. The latest AI Developer run #45931417737 failed due OpenRouter free daily HTTP 429; rerun remains unsafe before the documented reset on 28 November 2026 at 03:00 TRT.
- **Next:** DOM-210 — exercise oversized panelGeometry through the real project aggregator and downstream saved cut-plan freshness/export path.


- **Verification-record update:** the implementation commit above is exact-SHA verified and deployed. This follow-up documentation commit records its evidence; no domain or frontend source is changed in this evidence-only update.


## 27 Kasım 2026 11:41 TRT — DOM-210 VERIFIED

- **Base HEAD:** dev/github-work 879a39945ef3576c0796924414f079fd8a48075a.
- **Implementation commit:** [1d43eb6a13fae21b79bc728256a3d08d1a2f1465](https://github.com/Taylan789/MobilyaCAD/commit/1d43eb6a13fae21b79bc728256a3d08d1a2f1465).
- **Delivery:** Added a real two-panel project regression. The excluded cutout Part receives oversized metadata; the real nesting-batch aggregator blocks with no result or partial Part snapshot, and the downstream cut-plan builder emits no JSON.
- **Saved-plan coverage:** Existing unchanged JSON v2/v3 fixtures remain fresh. The same oversized current Part makes v2/v3 freshness and saved-plan export return blocked/null. The test-only adapter-ready override reaches freshness without removing the real unsupported adapter blockers.
- **Changed files:** domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Exact-SHA CI:** [#45968038463](https://github.com/Taylan789/MobilyaCAD/actions/runs/45968038463) SUCCESS — frontend production build and lint.
- **Exact-SHA QA:** [#45968038468](https://github.com/Taylan789/MobilyaCAD/actions/runs/45968038468) SUCCESS — 418/418 frontend + 854/854 domain tests; DOM-210 test #670 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#45968038343](https://github.com/Taylan789/MobilyaCAD/actions/runs/45968038343) SUCCESS — deployment log confirms pages_build_version 1d43eb6a13fae21b79bc728256a3d08d1a2f1465 and test site https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** no runtime production algorithm change, JSON v1/CSV adapter support, CNC/postprocessor, machine coordinates, physical workshop validation, frontend/** change or performance baseline.
- **Parallel ownership:** no frontend files changed. UI-owned INT-003 PR #206 remains separate/draft; specialist-owned INT-002/PERF-001 remain unverified because the integration/performance workflow job is disabled with if: false and no specialist branch/PR is present; QA-003 remains blocked on adapter evidence.
- **Next:** DOM-211 — exercise the exact accepted 8 MiB boundary through the real aggregator and saved JSON v2/v3 freshness flow.

## 27 Kasım 2026 12:48 TRT — DOM-211 VERIFIED

- **Base HEAD:** `dev/github-work` `aa1eccf91debc0608be20abf3993106fd4775252`.
- **Implementation commit:** [`7af39694e8fce58edde3f03425b09c5f2c567741`](https://github.com/Taylan789/MobilyaCAD/commit/7af39694e8fce58edde3f03425b09c5f2c567741).
- **Teslimat:** Gerçek ve domain tarafından doğrulanan kesitli panel açıklık kimliği, tam proje Part snapshot zarfını tam **8 MiB UTF-8** boyutuna getiriyor. Nesting'e seçilmeyen kesitli Part snapshot içinde kalıyor; agregatör `ready` dönüyor ve açıklık/geometri metadata'sı kayıpsız korunuyor. JSON v2/v3 kayıtlı planları aynı snapshot ile `fresh` kalıyor.
- **Değişen dosyalar:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md`, `AI_COORDINATION.md`. Runtime production source ve `frontend/**` değişmedi.
- **Exact-SHA CI:** [#45977252307](https://github.com/Taylan789/MobilyaCAD/actions/runs/45977252307) **SUCCESS** — frontend production build ve lint.
- **Exact-SHA QA:** [#45977252261](https://github.com/Taylan789/MobilyaCAD/actions/runs/45977252261) **SUCCESS** — 421/421 frontend + 855/855 domain test; DOM-211 subtest #671 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#45977252247](https://github.com/Taylan789/MobilyaCAD/actions/runs/45977252247) **SUCCESS** — deployment log confirms `pages_build_version=7af39694e8fce58edde3f03425b09c5f2c567741`; test site: https://taylan789.github.io/MobilyaCAD/.
- **Bilinen sınırlar:** Gerçek adapter export hâlâ `panelGeometry` ve `edgeBandingByEdge` alanları nedeniyle blocked; JSON v1/CSV round-trip, cutout nesting, CNC/postprocessor, makine koordinatı ve fiziksel atölye uygunluğu iddia edilmez. Viewport p95/bellek NOT MEASURED.
- **Paralel işler:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) ayrı/draft ve bu ajan tarafından değiştirilmedi. `agent/integration-performance-*` branch/PR bulunmadı; workflow specialist job `if: false` olduğu için INT-002/PERF-001 doğrulanmadı, QA-003 adapter kanıtını bekliyor. AI Developer [run #45931417737](https://github.com/Taylan789/MobilyaCAD/actions/runs/45931417737) OpenRouter free-model daily HTTP 429 (limit 50, remaining 0) ile başarısız; reset 28 Kasım 2026 03:00 TRT. Erken rerun, ücretli fallback, secret veya workflow ayarı değişikliği yapılmadı.
- **Sonraki görev:** DOM-212 — geçerli geometri metadata'sıyla 8 MiB + 1 byte sınırını gerçek agregatör ve kayıtlı JSON v2/v3 freshness/export akışında fail-closed doğrula; kısmi snapshot üretme.



## 27 Kasım 2026 13:43 TRT — DOM-212 implementation (Actions pending)

- **Base HEAD:** `dev/github-work` `f5e68464ce24d9da967c6e1c0e450bcddc9c3c1e`.
- **Teslimat:** DOM-211 exact 8 MiB sınır testini tamamlayacak şekilde, geçerli kesit geometri metadata'sı içindeki açıklık kimliği tam olarak 1 UTF-8 byte daha büyütülerek 8 MiB + 1 byte regresyonu eklendi.
- **Kabul:** Domain production raporu `ready` kalır; gerçek nesting aggregator blocked/null ve snapshot'sız döner; cut-plan JSON üretmez; saved JSON v2/v3 freshness ve kontrollü export gate blocked/null döner. Gerçek adapter blocker'ları korunur.
- **Değişen dosyalar:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Implementation commit:** [bd1b18c1e6a29de14b8b30a59dc77f575812cf30](https://github.com/Taylan789/MobilyaCAD/commit/bd1b18c1e6a29de14b8b30a59dc77f575812cf30).
- **Exact-SHA CI:** [#45984924097](https://github.com/Taylan789/MobilyaCAD/actions/runs/45984924097) SUCCESS — frontend production build and lint.
- **Exact-SHA QA:** [#45984923933](https://github.com/Taylan789/MobilyaCAD/actions/runs/45984923933) SUCCESS — 421/421 frontend + 856/856 domain tests; DOM-212 subtest #672 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#45984923998](https://github.com/Taylan789/MobilyaCAD/actions/runs/45984923998) SUCCESS — deployment log confirms `pages_build_version=bd1b18c1e6a29de14b8b30a59dc77f575812cf30` and test site https://taylan789.github.io/MobilyaCAD/.
- **Bilinen kısıtlar:** gerçek `panelGeometry` / `edgeBandingByEdge` adapter export blocker'ları sürer; JSON v1/CSV round-trip, cutout nesting, CNC/postprocessor ve fiziksel atölye uygunluğu iddia edilmez. Viewport p95/bellek NOT MEASURED.
- **Paralel işler:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) ayrı/draft. Integration/Performance workflow job `if: false` ve specialist branch/PR yok; INT-002/PERF-001 unverified, QA-003 gated. AI Developer [#45931417737](https://github.com/Taylan789/MobilyaCAD/actions/runs/45931417737) free-model daily 429 nedeniyle başarısız; reset 28 Kasım 2026 03:00 TRT, erken rerun yok.
- **Sonraki görev:** DOM-213 — çoklu Part toplam snapshot bütçesi: her Part tek başına limit altında olsa bile proje zarfı limit+1 olduğunda atomik fail-closed.


## 27 Kasım 2026 14:23 TRT — DOM-213 implementation (Actions pending)

- Base HEAD: dev/github-work 363f3b56e5be31ad52fb3a07a60a8068c764f46e.
- Implementation commit: [347d89c314cb1a8d60b93422b3ac2b6affd7ec87](https://github.com/Taylan789/MobilyaCAD/commit/347d89c314cb1a8d60b93422b3ac2b6affd7ec87).
- Teslimat: Her biri tek başına 8 MiB altında kalan iki geçerli kesitli Part'ın toplam proje snapshot zarfını tam 8 MiB + 1 byte yapan regression eklendi. Gerçek batch aggregator, cut-plan, saved JSON v2/v3 freshness ve freshness-export kapıları için atomik fail-closed kabul kriterleri eklendi.
- Değişen dosyalar: domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- Otomatik kontroller: CI #45991040511 SUCCESS. QA #45991040528 FAILURE — 424/424 frontend tests passed; 856/857 domain tests passed; DOM-213 subtest #673 failed because blocked snapshot overflow returned empty sourcePartIds before selection resolution. Strict TS/lint/build/audit were skipped after the domain failure. Pages #45991040543 build SUCCESS, exact-SHA QA gate FAILURE, deploy SKIPPED. Base UI SHA 363f3b56e5be31ad52fb3a07a60a8068c764f46e için CI #45990593938, QA #45990594049 ve Pages #45990593942 SUCCESS idi; QA 424 frontend + 856 domain test, strict TS, lint 36 warnings / 0 errors, production build ve audit 0 vulnerabilities.
- Bilinen kısıtlar: gerçek panelGeometry / edgeBandingByEdge adapter export blocker'ları sürer; JSON v1/CSV round-trip, kesit nesting, CNC/postprocessor, makine koordinatı ve fiziksel atölye uygunluğu iddia edilmez. Viewport p95/bellek NOT MEASURED.
- Sonraki görev: DOM-214 — çoklu Part toplam snapshot zarfının tam 8 MiB sınırını gerçek agregatör ve JSON v2/v3 freshness akışında kabul et.


## 27 Kasım 2026 14:23 TRT — DOM-213 QA düzeltmesi (Actions pending)

- **Base HEAD:** dev/github-work 347d89c314cb1a8d60b93422b3ac2b6affd7ec87.
- **Kök neden:** QA #45991040528 içinde DOM-213 #673, createProjectPartSnapshot çağrısının seçili/hariç Part listeleri hesaplanmadan önce çalışması nedeniyle sourcePartIds=[] döndüğünü kanıtladı. 856 domain testi geçti; yalnızca yeni regresyonun provenance beklentisi başarısız oldu.
- **Düzeltme:** nesting agregatörü artık geçerli seçim ve excluded Part kimliklerini önce çözümler, sonra tam proje snapshot'ını serileştirir. Snapshot limiti aşılırsa blocked response ID'leri korur ancak projectPartSnapshot/result/json üretmez.
- **Değişen dosyalar:** domain/production/projectSheetNestingBatches.ts, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Önceki commit doğrulaması:** CI #45991040511 SUCCESS; QA #45991040528 FAILURE (856/857 domain); Pages #45991040543 FAILURE at exact-SHA QA gate, deploy skipped. Test site remains at verified SHA 363f3b56: https://taylan789.github.io/MobilyaCAD/.
- **Düzeltme implementation commit:** [89565ca0d20f1d9f0410ee40b5746302b9f26146](https://github.com/Taylan789/MobilyaCAD/commit/89565ca0d20f1d9f0410ee40b5746302b9f26146).
- **Bilinen sınırlar:** panelGeometry / edgeBandingByEdge adapter export blockers remain; no JSON v1/CSV round-trip, cutout nesting, CNC/postprocessor or physical workshop validation claim. Viewport p95/memory NOT MEASURED.
- **Next:** DOM-214 — prove exact 8 MiB aggregate acceptance across multiple Parts through the real aggregator and JSON v2/v3 freshness.


## 27 Kasım 2026 14:34 TRT — DOM-213 VERIFIED

- **Implementation SHA:** 89565ca0d20f1d9f0410ee40b5746302b9f26146.
- **Changed files:** domain/production/projectSheetNestingBatches.ts, domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Exact-SHA CI:** [#45991397180](https://github.com/Taylan789/MobilyaCAD/actions/runs/45991397180) SUCCESS.
- **Exact-SHA QA:** [#45991397198](https://github.com/Taylan789/MobilyaCAD/actions/runs/45991397198) SUCCESS — 424/424 frontend + 857/857 domain; DOM-213 test #673 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#45991397197](https://github.com/Taylan789/MobilyaCAD/actions/runs/45991397197) SUCCESS — deployment log confirms pages_build_version=89565ca0d20f1d9f0410ee40b5746302b9f26146; test site https://taylan789.github.io/MobilyaCAD/.
- **QA correction:** initial test-only commit 347d89c failed because snapshot serialization ran before selection resolution. Corrective runtime commit 89565ca moved the bounded snapshot after selection and stock-sheet validation, preserving source/excluded IDs on blocked responses without exposing partial snapshot/result/json.
- **Known limits:** panelGeometry / edgeBandingByEdge adapter export blockers remain; JSON v1/CSV round-trip, cutout nesting, CNC/postprocessor, machine coordinates and physical workshop validation are not claimed. Viewport p95/memory NOT MEASURED.
- **Next:** DOM-214 — validate the exact 8 MiB aggregate boundary across multiple Parts through the real aggregator and JSON v2/v3 freshness path.


## 27 Kasım 2026 16:00 TRT — DOM-214 VERIFIED

- **Base HEAD:** dev/github-work c4b7f77183bc5e476203927313a50a16b7537176.
- **Teslimat:** İki ayrı, geçerli kesitli Part'ın her biri ayrı ayrı 8 MiB altında kalırken ortak kanonik UTF-8 snapshot zarfının tam 8 MiB olarak kabul edilmesini doğrulayan otomatik regresyon eklendi.
- **Kapsam:** gerçek nesting batch agregatörü, selected/excluded Part kimlikleri, JSON v2/v3 tam-snapshot saklama, freshness ve kontrollü freshness-export. Gerçek adapter blocker'ları ayrıca korunur.
- **Değişen dosyalar:** domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Implementation SHA:** [6234eb27f1fdd4379f39139891dab4ddb29d57f8](https://github.com/Taylan789/MobilyaCAD/commit/6234eb27f1fdd4379f39139891dab4ddb29d57f8).
- **Exact-SHA CI:** [#46003090185](https://github.com/Taylan789/MobilyaCAD/actions/runs/46003090185) SUCCESS.
- **Exact-SHA QA:** [#46003090291](https://github.com/Taylan789/MobilyaCAD/actions/runs/46003090291) SUCCESS — 424/424 frontend + 858/858 domain test; DOM-214 subtest #674 passed; strict shared-domain TypeScript and production build passed; lint 36 warnings / 0 errors; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46003090263](https://github.com/Taylan789/MobilyaCAD/actions/runs/46003090263) SUCCESS — deployment log confirms pages_build_version=6234eb27f1fdd4379f39139891dab4ddb29d57f8; test site https://taylan789.github.io/MobilyaCAD/.
- **Bilinen kısıtlar:** panelGeometry / edgeBandingByEdge gerçek export blocker'ları sürer; JSON v1/CSV adapter round-trip, CNC/postprocessor ve fiziksel atölye uygunluğu iddia edilmez. Viewport p95/bellek NOT MEASURED.
- **Sonraki görev:** DOM-215 — tam-sınır çoklu Part snapshot'ının JSON v2/v3 stringify/parse/restore ve Part sırası değişikliği sonrasında canonical freshness davranışını doğrula.


- **AI Developer workflow:** [#45993066297](https://github.com/Taylan789/MobilyaCAD/actions/runs/45993066297) failed in the OpenCode product job with OpenRouter free-models-per-day HTTP 429 (limit 50, remaining 0; reset 28 November 2026 00:00 UTC / 03:00 TRT). The specialist job was skipped. No rerun before reset; no paid fallback, secret or quota setting change.


## 27 Kasım 2026 16:54 TRT — DOM-215 implementation (Actions pending)

- **Base HEAD:** `ed0e4ee8b646e2290bf421f3e36a0b33c5fb4590` on `dev/github-work`.
- **First attempt SHA:** [79bee1aa8c1a0629f5e5cc3568c7b754ce0cfec9](https://github.com/Taylan789/MobilyaCAD/commit/79bee1aa8c1a0629f5e5cc3568c7b754ce0cfec9); QA found the misplaced nested async test and the correction is recorded below.
- **Delivery:** DOM-214 exact 8 MiB multi-Part fixture now covers JSON v2/v3 parse → serialize → restore, stable snapshot bytes, v3 stock-sheet source provenance, canonical object-key-order invariance, and stale/null freshness plus blocked/null export after project Part array reordering.
- **Changed files:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Checks before this commit:** base HEAD CI [#46010022234](https://github.com/Taylan789/MobilyaCAD/actions/runs/46010022234), QA [#46010022151](https://github.com/Taylan789/MobilyaCAD/actions/runs/46010022151) and Pages [#46010022295](https://github.com/Taylan789/MobilyaCAD/actions/runs/46010022295) were SUCCESS; Pages log confirmed the exact base SHA deployment. These do not verify this new commit.
- **Post-commit checks:** CI/QA/Pages pending; no success claim.
- **Known limits:** real `panelGeometry` / `edgeBandingByEdge` adapter export blockers remain; JSON v1/CSV adapter round-trip, CNC/postprocessor, machine coordinates and physical workshop validation are not claimed. Viewport p95/memory NOT MEASURED.
- **Parallel lanes:** UI-owned PR #271 and INT-003 PR #206 remain separate/draft; no frontend files changed. No Integration/Performance specialist branch/PR was found; specialist job skipped, INT-002/PERF-001 remain specialist-owned, QA-003 blocked.
- **AI Developer:** run [#45993066297](https://github.com/Taylan789/MobilyaCAD/actions/runs/45993066297) failed with OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 28 November 2026 03:00 TRT). No rerun before reset; no paid fallback or secret/quota changes.
- **Next:** DOM-216 — verify fail-closed freshness/export after a Part is added, removed or has its stable ID changed in a restored JSON v2/v3 project.


## 27 Kasım 2026 17:02 TRT — DOM-215 QA correction (Actions pending)

- **Failed implementation SHA:** [79bee1aa8c1a0629f5e5cc3568c7b754ce0cfec9](https://github.com/Taylan789/MobilyaCAD/commit/79bee1aa8c1a0629f5e5cc3568c7b754ce0cfec9).
- **Exact-SHA CI:** [#46011893316](https://github.com/Taylan789/MobilyaCAD/actions/runs/46011893316) SUCCESS — frontend build and lint.
- **Exact-SHA QA:** [#46011893309](https://github.com/Taylan789/MobilyaCAD/actions/runs/46011893309) FAILURE — unit tests passed; domain tests 847/848. The only failure was `SyntaxError: Unexpected reserved word`, caused by placing the nested `await t.test` block in the synchronous DOM-210 test callback rather than the DOM-214 async fixture. Strict type-check, lint, production build and audit were skipped after the domain failure.
- **Exact-SHA Pages:** [#46011893384](https://github.com/Taylan789/MobilyaCAD/actions/runs/46011893384) build SUCCESS, exact-SHA CI/QA gate FAILURE, deploy skipped. No broken SHA was published; last verified site remains https://taylan789.github.io/MobilyaCAD/ at base SHA `ed0e4ee8b646e2290bf421f3e36a0b33c5fb4590`.
- **Correction:** move the nested DOM-215 subtest from DOM-210 into the DOM-214 async exact-boundary test, where `plans`, `exactReport` and `exactSnapshot` are defined. No production runtime or frontend source changes.
- **Correction commit SHA:** [4cff6f4e4ed00f9d1f9b3a94e19df59e8cfdc7b9](https://github.com/Taylan789/MobilyaCAD/commit/4cff6f4e4ed00f9d1f9b3a94e19df59e8cfdc7b9).
- **Exact-SHA CI:** [#46012253926](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012253926) SUCCESS.
- **Exact-SHA QA:** [#46012253982](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012253982) SUCCESS — 424/424 frontend + 859/859 domain tests; DOM-215 passed; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) passed. Full dependency installation reported 4 moderate advisories.
- **Exact-SHA Pages:** [#46012254039](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012254039) SUCCESS; deployment log confirms pages_build_version=4cff6f4e4ed00f9d1f9b3a94e19df59e8cfdc7b9 and https://taylan789.github.io/MobilyaCAD/.
- **Status:** DOM-215 VERIFIED. The first implementation SHA 79bee1aa failed QA due a test-placement syntax error and was not deployed; correction 4cff6f4e is the verified delivery.
- **Next:** DOM-216 — restored v2/v3 freshness must fail closed when a Part is added, removed or its stable ID changes.


## 27 Kasım 2026 17:04 TRT — DOM-215 VERIFIED

- **Verified implementation SHA:** [4cff6f4e4ed00f9d1f9b3a94e19df59e8cfdc7b9](https://github.com/Taylan789/MobilyaCAD/commit/4cff6f4e4ed00f9d1f9b3a94e19df59e8cfdc7b9).
- **CI:** [#46012253926](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012253926) SUCCESS.
- **QA:** [#46012253982](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012253982) SUCCESS — 424 frontend + 859 domain tests, 0 failures; nested DOM-215 subtest passed. Strict shared-domain TypeScript and production build passed; lint 36 warnings / 0 errors; production-only dependency audit 0 vulnerabilities. Full install reported 4 moderate dependency advisories.
- **Pages:** [#46012254039](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012254039) SUCCESS; pages_build_version exactly matches 4cff6f4e4ed00f9d1f9b3a94e19df59e8cfdc7b9; live test site https://taylan789.github.io/MobilyaCAD/.
- **Correction history:** first attempt 79bee1aa passed CI but QA failed 847/848 because the nested test was attached to DOM-210. It was moved under DOM-214's async exact-boundary fixture; failed SHA was not deployed.
- **Known limits:** real panelGeometry / edgeBandingByEdge export blockers remain; JSON v1/CSV adapter round-trip, CNC/postprocessor, machine coordinates and physical workshop validation are not claimed. Viewport p95/memory NOT MEASURED.
- **Next:** DOM-216 — verify fail-closed freshness/export after a Part is added, removed or its stable ID changes in restored JSON v2/v3.


## 27 Kasım 2026 17:06 TRT — DOM-215 verification-record tree correction (Actions pending)

- **Current base HEAD:** `11016ed6a69ee2bbaf129abd2130e4b3bfb46438`.
- **Root cause:** the documentation-only commit 11016ed6 was created from the first failed attempt's tree `272d90f...` rather than the verified correction tree `4cff6f4...`. This accidentally restored the earlier misplaced DOM-215 test block even though the docs stated the feature was verified.
- **Exact-SHA CI:** [#46012692948](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012692948) SUCCESS.
- **Exact-SHA QA:** [#46012693286](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012693286) FAILURE — 424 frontend + 847/848 domain; the same `SyntaxError: Unexpected reserved word` returned because the test file reverted to the first attempt.
- **Exact-SHA Pages:** [#46012693023](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012693023) build SUCCESS, exact-SHA CI/QA gate FAILURE, deploy skipped. The failed docs SHA was not published; the last verified deployment remains feature SHA 4cff6f4e.
- **Correction:** restore the verified test blob `54fabb43b0811de6fc81f40cced29ec7617e6a90` from 4cff6f4 while retaining current roadmap, coordination and progress files. Restoration commit: [8d4c6c12e21e032f70678888d22fa25417561899](https://github.com/Taylan789/MobilyaCAD/commit/8d4c6c12e21e032f70678888d22fa25417561899).
- **Exact-SHA CI:** [#46013059236](https://github.com/Taylan789/MobilyaCAD/actions/runs/46013059236) SUCCESS.
- **Exact-SHA QA:** [#46013059182](https://github.com/Taylan789/MobilyaCAD/actions/runs/46013059182) SUCCESS — 424/424 frontend + 859/859 domain; DOM-215 nested test passed; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) passed. Full install reported 4 moderate dependency advisories.
- **Exact-SHA Pages:** [#46013059223](https://github.com/Taylan789/MobilyaCAD/actions/runs/46013059223) SUCCESS; deployment log confirms pages_build_version=8d4c6c12e21e032f70678888d22fa25417561899 and https://taylan789.github.io/MobilyaCAD/.
- **Status:** DOM-215 VERIFIED on restoration SHA 8d4c6c12. The intermediate docs commit 11016ed6 used the wrong base tree, restored the earlier failed test, failed QA and was not deployed; this is recorded above.
- **Next:** DOM-216 — restored v2/v3 freshness must fail closed when a Part is added, removed or its stable ID changes.


## 27 Kasım 2026 17:08 TRT — DOM-215 VERIFIED after tree restoration

- **Verified restoration SHA:** [8d4c6c12e21e032f70678888d22fa25417561899](https://github.com/Taylan789/MobilyaCAD/commit/8d4c6c12e21e032f70678888d22fa25417561899).
- **CI:** [#46013059236](https://github.com/Taylan789/MobilyaCAD/actions/runs/46013059236) SUCCESS.
- **QA:** [#46013059182](https://github.com/Taylan789/MobilyaCAD/actions/runs/46013059182) SUCCESS — 424 frontend + 859 domain tests, 0 failures; DOM-215 nested subtest passed. Strict shared-domain TypeScript and production build passed; lint 36 warnings / 0 errors; production-only dependency audit 0 vulnerabilities. Full install reported 4 moderate dependency advisories.
- **Pages:** [#46013059223](https://github.com/Taylan789/MobilyaCAD/actions/runs/46013059223) SUCCESS; pages_build_version exactly matches 8d4c6c12e21e032f70678888d22fa25417561899; live test site https://taylan789.github.io/MobilyaCAD/.
- **Tree correction history:** docs commit 11016ed6 accidentally used the failed attempt's tree and reverted the test file. The current commit restores the exact passing test blob from 4cff6f4 and passes all exact-SHA checks; 11016ed6 was never deployed.
- **Known limits:** real panelGeometry / edgeBandingByEdge export blockers remain; JSON v1/CSV adapter round-trip, CNC/postprocessor, machine coordinates and physical workshop validation are not claimed. Viewport p95/memory NOT MEASURED.
- **Next:** DOM-216 — verify fail-closed freshness/export after a Part is added, removed or its stable ID changes in restored JSON v2/v3.


## 27 Kasım 2026 19:22 TRT — DOM-218 VERIFIED

- **Base HEAD:** `c819af1d5ff1cbc78b52d5470b2e8f283d1cab14`.
- **Implementation/test commit:** [`9fdac62e8e535d6b65c7a8a971ef8e8c7bd312b1`](https://github.com/Taylan789/MobilyaCAD/commit/9fdac62e8e535d6b65c7a8a971ef8e8c7bd312b1).
- **Changed files:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. No production runtime code or `frontend/**` changed.
- **Delivery:** added a real-aggregator regression for JSON v2/v3 parse → serialize → restore. Five excluded `custom-worktop-panel` metadata changes (width, length, material name/ID, thickness, grain direction) independently make the plan stale; selected Part and IDs remain unchanged; the real freshness-gated export returns blocked/stale with null result and JSON. Known adapter blockers are bypassed only to isolate the freshness gate.
- **Exact-SHA CI:** [#46032693075](https://github.com/Taylan789/MobilyaCAD/actions/runs/46032693075) SUCCESS.
- **Exact-SHA QA:** [#46032693250](https://github.com/Taylan789/MobilyaCAD/actions/runs/46032693250) SUCCESS — 425 frontend + 862 domain tests; DOM-218 subtest #677 passed; strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint 36 warnings / 0 errors.
- **Exact-SHA Pages:** [#46032693063](https://github.com/Taylan789/MobilyaCAD/actions/runs/46032693063) SUCCESS; deployment log confirms `pages_build_version=9fdac62e8e535d6b65c7a8a971ef8e8c7bd312b1`; https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** no JSON v1/CSV adapter support for `panelGeometry` / `edgeBandingByEdge`; no CNC/postprocessor or physical workshop validation. Viewport p95/memory NOT MEASURED. Production bundle remains >500 kB warning (JS 1,717.81 kB / 478.06 kB gzip; CSS 501.35 kB / 82.74 kB gzip).
- **Parallel ownership:** UI-owned PR #271 and INT-003 PR #206 remain open/draft and untouched. Specialist job is disabled and no integration/performance specialist branch/PR was verified; INT-002/PERF-001 remain specialist-owned.
- **AI Developer:** [#45993066297](https://github.com/Taylan789/MobilyaCAD/actions/runs/45993066297) failed with OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 28 Nov 2026 03:00 TRT). Logs inspected; no rerun before reset, no paid fallback or credential/quota change.
- **Next:** DOM-219 — test excluded Part cutout-geometry metadata freshness and fail-closed export across restored JSON v2/v3.


## 27 Kasım 2026 20:20 TRT — DOM-219 VERIFIED

- **Base HEAD:** c9e9f40cb9d5c97be58e60e01635f6f5f2e6bbd4; branch: dev/github-work.
- **Implementation commit:** [7a7b6ad20738507f9434616718af9b40ed468f61](https://github.com/Taylan789/MobilyaCAD/commit/7a7b6ad20738507f9434616718af9b40ed468f61).
- **Changed files:** domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs, AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md. No production runtime, frontend/**, adapter/benchmark-owned files, workflow definitions, secrets/settings or main changes.
- **Delivery:** DOM-219 regression verifies the real excluded cutout Part's calculated geometry summary (180,000 mm² cutout area; 1,020,000 mm² net face area; 38,760,000 mm³ net volume; 2,400 mm cutout perimeter; 1,200 mm inner edge-band length; 4 inner edges) survives JSON v2/v3 restore. Six independent saved-snapshot derived-field mutations become stale and block the real freshness-gated export with null result/JSON and preserved selected IDs.
- **Exact-SHA CI:** [#46040714882](https://github.com/Taylan789/MobilyaCAD/actions/runs/46040714882) SUCCESS — frontend build and lint passed.
- **Exact-SHA QA:** [#46040714112](https://github.com/Taylan789/MobilyaCAD/actions/runs/46040714112) SUCCESS — 425/425 frontend + 863/863 domain tests; DOM-219 subtest #678 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; npm audit --omit=dev --audit-level=high found 0 vulnerabilities.
- **Exact-SHA Pages:** [#46040714405](https://github.com/Taylan789/MobilyaCAD/actions/runs/46040714405) SUCCESS — deployment log confirms pages_build_version=7a7b6ad20738507f9434616718af9b40ed468f61 at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** JSON v1/CSV panelGeometry and edgeBandingByEdge adapters remain unsupported; no CNC/postprocessor or physical workshop validation is claimed. Viewport p95/memory remains NOT MEASURED; production bundle remains above the 500 kB chunk warning.
- **Ownership:** no frontend/** or adapter/benchmark-owned files changed. UI-owned PR #206 and redesign PRs remain separate; Integration/Performance job is disabled and no specialist branch/PR was verified.
- **Next:** DOM-220 — verify fail-closed handling for invalid/missing excluded cutout geometry records, then continue the UI-owned INT-003 and specialist-owned INT-002/PERF-001 handoffs.


## 27 Kasım 2026 21:25 TRT — DOM-220 VERIFIED

- **Base HEAD:** 0a4e76729ac034570ea50c6b37276f965b840a9b; branch: dev/github-work.
- **Implementation/test commit:** [321fbd853d407786374eaff6fb67f8b29a116529](https://github.com/Taylan789/MobilyaCAD/commit/321fbd853d407786374eaff6fb67f8b29a116529).
- **Changed files:** domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs, AI_COORDINATION.md, PRODUCT_ROADMAP.md. No frontend, production runtime, adapter/benchmark-owned files, workflow definitions, secrets/settings or main changes.
- **Delivery:** DOM-220 adds real production-aggregator and downstream JSON v2/v3 regression coverage. Missing geometry object, missing cutout list and malformed opening on the excluded custom-worktop Part all block production with no partial Part result; freshness remains blocked with selected IDs preserved and export returns null result/JSON plus the structured invalid-panel-geometry diagnostic. Removing or replacing the saved excluded Part panelGeometry with an incomplete record makes the restored plan stale and the real freshness-gated export blocked.
- **Exact-SHA CI:** [#46049201608](https://github.com/Taylan789/MobilyaCAD/actions/runs/46049201608) SUCCESS — frontend TypeScript/production build and lint passed.
- **Exact-SHA QA:** [#46049201578](https://github.com/Taylan789/MobilyaCAD/actions/runs/46049201578) SUCCESS — 425/425 frontend + 864/864 domain tests; DOM-220 subtest #679 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit found 0 vulnerabilities.
- **Exact-SHA Pages:** [#46049201593](https://github.com/Taylan789/MobilyaCAD/actions/runs/46049201593) SUCCESS; deployment log confirms pages_build_version=321fbd853d407786374eaff6fb67f8b29a116529 at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** this slice adds regression coverage and documentation, not a new visible UI or production runtime feature. JSON v1/CSV panelGeometry and edgeBandingByEdge adapters remain unsupported; no CNC/postprocessor, machine coordinates or physical workshop validation is claimed. Viewport p95/memory remains NOT MEASURED; production bundle still exceeds the 500 kB chunk warning.
- **Parallel ownership:** UI-owned PR #206 (INT-003), #271, #278 and #279 remain open and untouched; no frontend files changed. Integration/Performance specialist job remains disabled and no specialist branch/PR was verified; INT-002/PERF-001 remain specialist-owned.
- **AI Developer:** [#45993066297](https://github.com/Taylan789/MobilyaCAD/actions/runs/45993066297) remains failed by OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 28 November 2026 03:00 TRT). No rerun was attempted before reset; no paid fallback or credential/quota change.
- **Next:** DOM-221 — verify that one invalid geometry among multiple excluded cutout Parts atomically blocks the project snapshot, nesting batch, restored freshness and export; continue to leave UI-owned INT-003 and specialist-owned INT-002/PERF-001 files untouched.


## 27 Kasım 2026 22:22 TRT — DOM-221 IMPLEMENTED (exact-SHA verification pending)

- **Base HEAD:** `5ca69666607d981ac1aa275e6cdd9b2aafcc8ab6`.
- **Implementation/test commit:** [b6711e7995a204847bb4d15304df7761b530df5a](https://github.com/Taylan789/MobilyaCAD/commit/b6711e7995a204847bb4d15304df7761b530df5a) on `dev/github-work`.
- **Changed files:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Delivery:** DOM-221 adds a two-excluded-Part regression. With two valid cutout custom-worktops saved in JSON v2/v3, corrupting either Part's cutout list independently blocks production aggregation, emits no partial Part result, prevents nesting from returning a project snapshot, blocks the cut plan, marks restored freshness blocked, and returns no export result/JSON. Structured diagnostics retain the invalid furniture identity.
- **Acceptance:** both v2 and v3 parse → serialize → restore baselines remain fresh; invalid-first and invalid-second scenarios both fail closed at production, batch, cut-plan, freshness and export boundaries.
- **Exact-SHA CI / QA / Pages:** pending after this branch update; no success or deployment is claimed yet.
- **Known limits:** this is regression coverage, not a new visible UI or runtime behavior change. JSON v1/CSV adapter support for `panelGeometry` / `edgeBandingByEdge` remains unsupported; CNC/postprocessor, machine coordinates and physical workshop validation are not claimed. Viewport p95/memory remains NOT MEASURED; production bundle warning remains.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark-owned, workflow, secret/settings or `main` files changed. UI-owned PR #206 remains draft/unmerged; no Integration/Performance specialist branch was found, so INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- **AI Developer:** run [#45993066297](https://github.com/Taylan789/MobilyaCAD/actions/runs/45993066297) failed on OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 28 November 2026 03:00 TRT). Logs were inspected; no rerun before reset, paid fallback, secret or quota change.
- **Next:** DOM-222 — verify one malformed saved `panelGeometry` snapshot among multiple excluded cutout Parts invalidates restored v2/v3 freshness and blocks export; keep UI-owned INT-003 and specialist-owned INT-002/PERF-001 isolated.


## 27 Kasım 2026 22:27 TRT — DOM-221 test-fixture correction (verification pending)

- **Failed implementation SHA:** [b6711e7995a204847bb4d15304df7761b530df5a](https://github.com/Taylan789/MobilyaCAD/commit/b6711e7995a204847bb4d15304df7761b530df5a).
- **Exact-SHA CI:** [#46056614485](https://github.com/Taylan789/MobilyaCAD/actions/runs/46056614485) SUCCESS.
- **Exact-SHA QA:** [#46056614497](https://github.com/Taylan789/MobilyaCAD/actions/runs/46056614497) FAILURE — frontend unit tests passed; shared-domain suite failed at DOM-221 with `ReferenceError: additionalCutoutPanels is not defined`. Type-check, lint, production build and audit were skipped after the failing domain test.
- **Root cause and correction:** the new test fixture was declared in the authoring context but omitted from the test body. Correction commit [b52800dee2f34d0d02177f6d6bf332426421ee8c](https://github.com/Taylan789/MobilyaCAD/commit/b52800dee2f34d0d02177f6d6bf332426421ee8c) declares the two-opening second worktop fixture locally before building the baseline report.
- **Files:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Pages:** first deployment run [#46056614479](https://github.com/Taylan789/MobilyaCAD/actions/runs/46056614479) remained gated on failed QA; no deployment of the failed SHA is claimed.
- **Known limits:** no runtime/production algorithm or UI change; JSON v1/CSV adapters, CNC/postprocessor and physical workshop validation remain unsupported/unverified; viewport p95/memory NOT MEASURED.
- **Next:** exact-SHA CI, QA and Pages for the corrected branch head; if successful, update this record with the real run links.


## 27 Kasım 2026 22:31 TRT — DOM-221 export-contract correction (verification pending)

- **Prior corrected SHA:** [bac9404bd0316d339c85d0ceeda7cf6696b58f6e](https://github.com/Taylan789/MobilyaCAD/commit/bac9404bd0316d339c85d0ceeda7cf6696b58f6e).
- **Exact-SHA CI:** [#46056785856](https://github.com/Taylan789/MobilyaCAD/actions/runs/46056785856) SUCCESS.
- **Exact-SHA QA:** [#46056785813](https://github.com/Taylan789/MobilyaCAD/actions/runs/46056785813) FAILURE at DOM-221: the freshness report correctly retained `sourcePartIds=[nestable-panel-panel]`, but the export gate checks a blocked production report before invoking freshness and therefore correctly returned `sourcePartIds=[]`. The test's export-ID expectation was invalid; no production defect was indicated by this failure.
- **Correction commit:** [0992a37179832889292e8515d61ae5b9352031ae](https://github.com/Taylan789/MobilyaCAD/commit/0992a37179832889292e8515d61ae5b9352031ae) removes only that unsupported assertion while retaining the assertions for blocked export status, null result/JSON and structured invalid-furniture diagnostics.
- **Pages:** [#46056785896](https://github.com/Taylan789/MobilyaCAD/actions/runs/46056785896) is still gated on the failed QA run; no failed SHA deployment is claimed.
- **Next:** exact-SHA CI, QA and Pages for the corrected test; do not change the production export API solely to satisfy an incorrect test expectation.


## 27 Kasım 2026 22:32 TRT — DOM-221 VERIFIED

- **Base HEAD:** `5ca69666607d981ac1aa275e6cdd9b2aafcc8ab6`.
- **Implementation/test commits:** [b6711e7995a204847bb4d15304df7761b530df5a](https://github.com/Taylan789/MobilyaCAD/commit/b6711e7995a204847bb4d15304df7761b530df5a), fixture correction [b52800dee2f34d0d02177f6d6bf332426421ee8c](https://github.com/Taylan789/MobilyaCAD/commit/b52800dee2f34d0d02177f6d6bf332426421ee8c), final test correction [0992a37179832889292e8515d61ae5b9352031ae](https://github.com/Taylan789/MobilyaCAD/commit/0992a37179832889292e8515d61ae5b9352031ae).
- **Verified branch SHA:** [90a2117ab8afbcdbe2dbcd0ff850fbb69944c518](https://github.com/Taylan789/MobilyaCAD/commit/90a2117ab8afbcdbe2dbcd0ff850fbb69944c518).
- **Changed files:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`. No frontend, runtime production algorithm, adapter/benchmark-owned, workflow, secret/settings or `main` files changed.
- **Delivery:** two excluded custom-worktop Parts remain present in JSON v2/v3 restored snapshots. Invalidating either Part's cutout list independently blocks production with no partial Part result; nesting returns no result/project snapshot; cut-plan returns null result/JSON; freshness returns blocked with selected Part IDs preserved; export returns null result/JSON and structured diagnostics for the invalid furniture. Export sourcePartIds is intentionally empty for a blocked production report because the export gate exits before freshness; the test no longer asserts otherwise.
- **Exact-SHA CI:** [#46057022547](https://github.com/Taylan789/MobilyaCAD/actions/runs/46057022547) SUCCESS — TypeScript/production build and lint passed.
- **Exact-SHA QA:** [#46057022500](https://github.com/Taylan789/MobilyaCAD/actions/runs/46057022500) SUCCESS — 439/439 frontend + 865/865 domain tests; DOM-221 #680 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit found 0 vulnerabilities.
- **Exact-SHA Pages:** [#46057022469](https://github.com/Taylan789/MobilyaCAD/actions/runs/46057022469) SUCCESS — deploy log confirms `pages_build_version=90a2117ab8afbcdbe2dbcd0ff850fbb69944c518` and https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** no visible UI or runtime behavior change. JSON v1/CSV `panelGeometry` and `edgeBandingByEdge` adapters remain unsupported; no CNC/postprocessor, machine coordinates or physical workshop validation is claimed. Viewport p95/memory remains NOT MEASURED; production bundle warning remains.
- **Parallel ownership:** UI-owned PR #206 remains draft; #271/#278/#279 were merged by their owner. No Integration/Performance specialist branch was found; INT-002/PERF-001 remain specialist-owned, QA-003 waits on adapter evidence.
- **AI Developer:** [#45993066297](https://github.com/Taylan789/MobilyaCAD/actions/runs/45993066297) failed on OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 28 November 2026 03:00 TRT); no rerun, paid fallback, secret or quota change.
- **Next:** DOM-222 — one malformed saved `panelGeometry` snapshot among multiple excluded cutout Parts must stale the restored v2/v3 plan and block export; keep INT-003 and specialist-owned adapter/performance lanes isolated.


## 27 Kasım 2026 22:39 TRT — DOM-221 QA count reconciliation

- Re-read exact-SHA QA logs [#46057022500](https://github.com/Taylan789/MobilyaCAD/actions/runs/46057022500) and [#46057280738](https://github.com/Taylan789/MobilyaCAD/actions/runs/46057280738): frontend test suite `# tests 439 / # pass 439 / # fail 0`; shared domain suite `# tests 865 / # pass 865 / # fail 0`.
- Corrected the earlier 425 frontend count to 439 in the DOM-221 verified record. DOM-221 remains subtest #680 and both exact-SHA runs passed.


## 27 Kasım 2026 23:14 TRT — DOM-222 VERIFIED

- **Base HEAD:** `be80456a480a5a7d777e4745b6f9dd0e0c877723` on `dev/github-work`.
- **Implementation/test commit:** [95e889287011d6726dad2aed841aebf71b332587](https://github.com/Taylan789/MobilyaCAD/commit/95e889287011d6726dad2aed841aebf71b332587).
- **Changed files:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Delivery:** the snapshot test helper can target a stable Part ID. DOM-222 builds a real project with two excluded cutout custom-worktop Parts, restores JSON v2/v3, then corrupts either Part's saved `panelGeometry` to an incomplete record. The test verifies parse/serialize preservation, complete Part identity/order, unchanged unaffected snapshot, stale freshness with the damaged Part ID in diagnostics, and a blocked freshness export with null result/JSON.
- **Acceptance:** both v2/v3 baselines remain fresh; first-Part and second-Part snapshot corruption each fail closed independently; selected Part IDs remain unchanged; no partial export is returned.
- **Exact-SHA CI:** [#46062590732](https://github.com/Taylan789/MobilyaCAD/actions/runs/46062590732) SUCCESS — Vite production build and lint passed; 36 warnings / 0 errors.
- **Exact-SHA QA:** [#46062590713](https://github.com/Taylan789/MobilyaCAD/actions/runs/46062590713) SUCCESS — 443/443 frontend + 866/866 domain tests; DOM-222 subtest #681 passed; strict shared-domain TypeScript and production build passed; production-only audit found 0 vulnerabilities. The full dependency install reported 4 moderate findings; no dependency changes were made.
- **Exact-SHA Pages:** [#46062590768](https://github.com/Taylan789/MobilyaCAD/actions/runs/46062590768) SUCCESS — deployment log confirms `pages_build_version=95e889287011d6726dad2aed841aebf71b332587` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** this is domain regression coverage and documentation, not a runtime algorithm or visible UI change. JSON v1/CSV adapter support for `panelGeometry` / `edgeBandingByEdge` remains unsupported; no CNC/postprocessor, machine coordinates or physical workshop validation is claimed. Viewport p95/memory remains NOT MEASURED.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark-owned, workflow, secrets/settings or `main` files changed. UI-owned INT-003 [PR #206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft/unmerged; its only changed files are `frontend/src/engine/projectFile.ts` and `frontend/tests/projectFileV2Envelope.test.mjs`, with App integration explicitly deferred while UI PRs own `App.tsx`. The `dev/assistant-visual-design` branch exists; no `agent/integration-performance-*` branch was found, so INT-002/PERF-001 remain specialist-owned and QA-003 waits on adapter evidence.
- **AI Developer:** [#45993066297](https://github.com/Taylan789/MobilyaCAD/actions/runs/45993066297) failed on OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 28 November 2026 03:00 TRT); specialist job was skipped. No rerun before reset, paid fallback, secret or quota change.
- **Next:** DOM-223 — verify deterministic source identity/error provenance for malformed Part snapshots under JSON v2/v3 restore ordering; keep INT-003 and specialist-owned adapter/performance lanes isolated.


## 28 Kasım 2026 00:50 TRT — DOM-223 IMPLEMENTED (Actions pending)

- **Base HEAD:** `ba3259cda488e3a43e2bf3432d9212ad50531c4a` on `dev/github-work`; current branch and all four target blob SHAs were re-read immediately before the write. No active AI Developer, CI or QA run was present.
- **Initial implementation/test commit:** [c894647f19eb3e0057ae52007113492d861181ac](https://github.com/Taylan789/MobilyaCAD/commit/c894647f19eb3e0057ae52007113492d861181ac); CI [#46073157607](https://github.com/Taylan789/MobilyaCAD/actions/runs/46073157607) SUCCESS, QA [#46073157608](https://github.com/Taylan789/MobilyaCAD/actions/runs/46073157608) FAILED at DOM-223 diagnostic-order assertion; Pages [#46073157582](https://github.com/Taylan789/MobilyaCAD/actions/runs/46073157582) failed its exact-SHA QA gate.
- **Changed files:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`. No `frontend/**`, adapter/benchmark-owned files, workflow definitions, secrets/settings or `main` changes.
- **Delivery:** DOM-223 reverses the complete saved Part snapshot order after corrupting both excluded custom-worktop Parts, then exercises JSON v2/v3 parse → serialize → restore, stable nested Part identity, unchanged selected-Part snapshot, deterministic canonical-production-order diagnostics with both exact damaged Part IDs, and freshness-gated export with null result/JSON. JSON v3 stock-sheet provenance is retained.
- **Exact-SHA CI / QA / Pages:** correction commit 8a02f186 and exact run evidence are recorded in the verified entry below.
- **Known limits:** no geometry or CNC algorithm change and no visible UI change. The correction changes only diagnostic ordering in the Part snapshot comparator; JSON v1/CSV adapter support for cutout `panelGeometry` and `edgeBandingByEdge` remains unsupported. No CNC/postprocessor, machine coordinates or physical workshop validation is claimed. Viewport p95/memory remains NOT MEASURED.
- **Parallel ownership:** UI-owned INT-003 PR #206 and all UI redesign PRs remain outside this change. Integration/Performance workflow job is disabled and no specialist branch/PR was verified; INT-002/PERF-001 remain specialist-owned, QA-003 waits on adapter evidence.
- **AI Developer:** run [#46062919972](https://github.com/Taylan789/MobilyaCAD/actions/runs/46062919972) failed because OpenRouter free-model daily quota was exhausted (HTTP 429; limit 50, remaining 0; reset 28 November 2026 03:00 TRT). Logs were inspected; no premature rerun, paid fallback or secret/quota change.
- **Next:** DOM-224 — verify that duplicate/mismatched nested Part snapshot identity cannot produce a partial JSON v2/v3 freshness/export result; do not repeat direct validator coverage already present in `projectPartSnapshot.test.mjs`.


## 28 Kasım 2026 00:54 TRT — DOM-223 QA correction (verified below)

- **Failed implementation SHA:** [c894647f19eb3e0057ae52007113492d861181ac](https://github.com/Taylan789/MobilyaCAD/commit/c894647f19eb3e0057ae52007113492d861181ac).
- **Exact-SHA CI:** [#46073157607](https://github.com/Taylan789/MobilyaCAD/actions/runs/46073157607) SUCCESS — frontend build and lint passed.
- **Exact-SHA QA:** [#46073157608](https://github.com/Taylan789/MobilyaCAD/actions/runs/46073157608) FAILURE — 866/867 domain tests passed; DOM-223 #682 failed only because the comparator emitted changed-Part diagnostics in saved snapshot order (second excluded Part before first), while the acceptance criterion requires stable current-production order. Part IDs and source selection were not misattributed; the test exposed an ordering inconsistency, not a geometry calculation failure.
- **Pages:** [#46073157582](https://github.com/Taylan789/MobilyaCAD/actions/runs/46073157582) FAILED the exact-SHA QA gate; the failing SHA was not deployed.
- **Correction:** compare changed Part snapshots by ID but iterate the current production Part list for diagnostics. Add a focused unit regression for reversed saved order and keep the JSON v2/v3 end-to-end assertion intact.
- **Files:** domain/production/projectPartSnapshot.ts, domain/production/projectPartSnapshot.test.mjs, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. No frontend/**, adapter/benchmark-owned files, workflow/secrets/settings or main changes.
- **Next:** DOM-223 is VERIFIED on correction SHA 8a02f186; DOM-224 remains the next domain slice.


## 28 Kasım 2026 00:57 TRT — DOM-223 VERIFIED

- **Base HEAD:** c894647f19eb3e0057ae52007113492d861181ac.
- **Correction commit:** [8a02f186edfbc3dcf3df8c45532597116d258272](https://github.com/Taylan789/MobilyaCAD/commit/8a02f186edfbc3dcf3df8c45532597116d258272).
- **Changed files:** domain/production/projectPartSnapshot.ts, domain/production/projectPartSnapshot.test.mjs, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. The initial DOM-223 integration regression remains in domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs.
- **Delivery:** Part snapshot comparison now reports changed Part records in current production order while matching snapshots by stable Part ID. The focused unit test and full JSON v2/v3 restore test prove reversed saved order does not misattribute damaged excluded Parts; selected source IDs and unaffected selected-Part snapshot remain intact; freshness/export fail closed with null result/JSON.
- **Exact-SHA CI:** [#46073348896](https://github.com/Taylan789/MobilyaCAD/actions/runs/46073348896) SUCCESS — frontend build and lint passed.
- **Exact-SHA QA:** [#46073348909](https://github.com/Taylan789/MobilyaCAD/actions/runs/46073348909) SUCCESS — 446/446 frontend + 868/868 domain tests; DOM-223 subtest #683 passed; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) passed.
- **Exact-SHA Pages:** [#46073348926](https://github.com/Taylan789/MobilyaCAD/actions/runs/46073348926) SUCCESS — deployment log confirms pages_build_version=8a02f186edfbc3dcf3df8c45532597116d258272 at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** no CNC/postprocessor, machine coordinate or physical workshop validation is claimed. JSON v1/CSV cutout panelGeometry and edgeBandingByEdge adapter support remains unsupported. Viewport p95/memory remains NOT MEASURED. No frontend/** files changed.
- **Parallel ownership:** UI-owned INT-003 PR #206 remains draft/unmerged; no Integration/Performance specialist branch was found and its workflow job remains disabled, so INT-002/PERF-001 remain specialist-owned and QA-003 waits for adapter evidence.
- **AI Developer:** run [#46062919972](https://github.com/Taylan789/MobilyaCAD/actions/runs/46062919972) failed on OpenRouter free-model daily HTTP 429; reset is 28 November 2026 03:00 TRT. No rerun before reset, paid fallback, or secret/quota change.
- **Next:** DOM-224 — verify duplicate/mismatched nested Part snapshot identity through the real JSON v2/v3 restore/freshness/export boundary without duplicating direct validator tests.


## 28 Kasım 2026 01:51 TRT — DOM-224 VERIFIED

- **Base HEAD:** `323a813674a5c78d0db9e23ebfda1651d669ff65` on `dev/github-work`; branch and target document blob SHAs were re-read immediately before this documentation update. No active AI Developer or QA run was present.
- **Test commit:** [74bf4d2b3c81fbbae888500885ff2f8a6915b3c8](https://github.com/Taylan789/MobilyaCAD/commit/74bf4d2b3c81fbbae888500885ff2f8a6915b3c8).
- **Changed implementation/test file:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs`. This documentation commit updates `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, and `AI_PROGRESS.md`.
- **Delivery:** JSON v2/v3 restore regression covers duplicate snapshot entry IDs and mismatched nested Part JSON IDs through the real parser, serializer, freshness and freshness-gated export APIs. Invalid files return blocked/null at every boundary; no partial result, JSON or source ID list leaks.
- **Exact-SHA CI:** [#46078981789](https://github.com/Taylan789/MobilyaCAD/actions/runs/46078981789) SUCCESS.
- **Exact-SHA QA:** [#46078981618](https://github.com/Taylan789/MobilyaCAD/actions/runs/46078981618) SUCCESS — 447/447 frontend + 869/869 domain tests; DOM-224 #684 passed; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit (0 vulnerabilities) passed.
- **Exact-SHA Pages:** [#46078981609](https://github.com/Taylan789/MobilyaCAD/actions/runs/46078981609) SUCCESS — deployment log confirms `pages_build_version=74bf4d2b3c81fbbae888500885ff2f8a6915b3c8` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** no runtime geometry/calculation change or visible UI change; JSON v1/CSV adapter limitations remain; no CNC/postprocessor, machine-coordinate or physical workshop validation; viewport p95/memory NOT MEASURED.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark-owned, workflow, secrets/settings or `main` files changed. No Integration/Performance specialist branch was found; INT-002/PERF-001 remain specialist-owned and QA-003 waits for adapter evidence. UI-owned PRs remain untouched.
- **AI Developer:** [#46062919972](https://github.com/Taylan789/MobilyaCAD/actions/runs/46062919972) failed on OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 28 November 2026 03:00 TRT). No rerun before reset, paid fallback, secret or quota change.
- **Next:** DOM-225 — duplicate stable IDs in the current production Part list must block restored JSON v2/v3 freshness/export atomically.

## 28 Kasım 2026 02:45 TRT — DOM-225 IMPLEMENTED (initial QA fixture correction required)

- **Base HEAD:** bb0c0ba27e84c9578de9b7d044e0fd73b34584a4 on dev/github-work; branch HEAD and all five target file blob SHAs were re-read before writing.
- **Initial implementation commit:** [4acdee58deed1160a0262042be166abc3b6d0c66](https://github.com/Taylan789/MobilyaCAD/commit/4acdee58deed1160a0262042be166abc3b6d0c66).
- **Changed files:** domain/production/projectProduction.test.mjs, domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Delivery:** cross-family bookshelf-shelf/tabletop collision uses distinct furniture IDs but the same generated Part ID; production aggregation must return blocked with null result. JSON v2/v3 parse→serialize/restore then exercises duplicate selected and excluded Part IDs in a cloned current ready report; freshness and export must return blocked/null with the saved selected source ID and duplicate identity diagnostic preserved.
- **Acceptance:** no partial Part list or JSON; both v2 and v3 covered; duplicate selected and excluded records covered independently.
- **Initial exact-SHA CI:** [#46084633976](https://github.com/Taylan789/MobilyaCAD/actions/runs/46084633976) SUCCESS. **QA:** [#46084634035](https://github.com/Taylan789/MobilyaCAD/actions/runs/46084634035) FAILED, 870 passed / 1 failed of 871 shared-domain tests. DOM-225 freshness/export subtest #686 passed; the cross-family aggregator fixture failed because the helper's bookshelf shelfCount remained 3 while explicit shelves require 0. **Pages:** [#46084633944](https://github.com/Taylan789/MobilyaCAD/actions/runs/46084633944) FAILED its QA gate; build succeeded but deploy was skipped. No deployment is claimed.
- **Known limits:** test-only defensive report mutation simulates corrupted in-memory state after the production aggregator; no runtime calculation, frontend, adapter, benchmark, CNC/postprocessor, workflow, secret/settings or main changes. Viewport p95/memory NOT MEASURED; physical workshop validation remains human-only.
- **Parallel status:** UI-owned INT-003 PR #206 remains draft/unmerged with App integration explicitly deferred; no Integration/Performance specialist branch found; INT-002/PERF-001 remain specialist-owned and QA-003 waits for adapter evidence. AI Developer #46062919972 remains rate-limited until 03:00 TRT; no premature rerun.
- **Next:** DOM-226 — validate missing/extra excluded Part coverage against the restored v2/v3 full-project snapshot.

## 28 Kasım 2026 02:47 TRT — DOM-225 test fixture correction

- **Base HEAD:** 4acdee58deed1160a0262042be166abc3b6d0c66; branch HEAD and target file blob SHAs re-read immediately before this correction.
- **Correction:** set bookshelf.profile.shelfCount=0 in the cross-family Part-ID collision fixture, satisfying the existing bookshelf construction contract for explicitly positioned shelves. Production runtime code remains unchanged.
- **Failure diagnosis:** the first QA run had 870/871 domain tests passing; only the new aggregator collision fixture failed before reaching the collision because the bookshelf fixture itself was invalid. The separate JSON v2/v3 freshness/export test #686 passed.
- **Verification:** correction commit and exact-SHA CI/QA/Pages runs are pending; no success or deployment is claimed.
- **Next:** inspect exact-SHA run results; if the cross-family fixture passes, record DOM-225 VERIFIED and proceed to DOM-226.
## 28 Kasım 2026 02:53 TRT — DOM-225 VERIFIED

- **Verified branch HEAD:** [2e9091e1d72ed49beef2e0ed85a5ac587e31ccea](https://github.com/Taylan789/MobilyaCAD/commit/2e9091e1d72ed49beef2e0ed85a5ac587e31ccea) on dev/github-work.
- **Implementation/test commit:** [4acdee58deed1160a0262042be166abc3b6d0c66](https://github.com/Taylan789/MobilyaCAD/commit/4acdee58deed1160a0262042be166abc3b6d0c66). **Fixture correction:** [2e9091e1d72ed49beef2e0ed85a5ac587e31ccea](https://github.com/Taylan789/MobilyaCAD/commit/2e9091e1d72ed49beef2e0ed85a5ac587e31ccea).
- **Changed files across the slice:** domain/production/projectProduction.test.mjs, domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Exact-SHA CI:** [#46084786018](https://github.com/Taylan789/MobilyaCAD/actions/runs/46084786018) SUCCESS — frontend production build and lint passed.
- **Exact-SHA QA:** [#46084785972](https://github.com/Taylan789/MobilyaCAD/actions/runs/46084785972) SUCCESS — 451/451 frontend + 871/871 domain tests; DOM-225 subtest #686 passed; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit (0 vulnerabilities) passed.
- **Exact-SHA Pages:** [#46084786069](https://github.com/Taylan789/MobilyaCAD/actions/runs/46084786069) SUCCESS — deployment log confirms pages_build_version=2e9091e1d72ed49beef2e0ed85a5ac587e31ccea at https://taylan789.github.io/MobilyaCAD/.
- **Delivery:** real cross-family Part ID collision is blocked by the production aggregator with no partial result; JSON v2/v3 freshness/export rejects duplicate selected and excluded current Part IDs atomically, preserves the saved selected source ID and duplicate diagnostic, and returns null result/JSON.
- **Correction history:** initial QA on 4acdee58 had 870/871 domain tests passing; the sole failure was a fixture omission (explicit bookshelf shelves require shelfCount=0). The correction commit fixes the fixture; exact-SHA QA now passes 871/871 domain tests.
- **Known limits:** no production runtime geometry or visible UI change; JSON v1/CSV adapter limitations remain; no CNC/postprocessor or physical workshop validation; viewport p95/memory NOT MEASURED. No frontend, adapter/benchmark, workflow, secrets/settings or main changes.
- **Next:** DOM-226 — validate missing/extra excluded Part coverage against the restored v2/v3 full-project snapshot.

## 28 Kasım 2026 03:07 TRT — DOM-226 VERIFIED

- **Base HEAD:** `6f60c2a4a2ce706705aebc56db8ff84247e8166b` on `dev/github-work`.
- **Test file:** `domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs` (blob `e91f283154930bc77e54ac64c59d5abb84c848b3` before this change).
- **Documentation:** `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Regression:** JSON v2/v3 saved full-project snapshot with a missing excluded Part entry and with an extra stale excluded Part entry. Both cases exercise parser, serializer, restored freshness and freshness-gated export.
- **Expected safety:** missing/extra coverage returns stale/blocked, null result/JSON, preserves selected sourcePartIds, and includes the offending excluded Part ID in deterministic added/removed diagnostics.
- **Exact-SHA CI:** [#46086412623](https://github.com/Taylan789/MobilyaCAD/actions/runs/46086412623) SUCCESS.
- **Exact-SHA QA:** [#46086412898](https://github.com/Taylan789/MobilyaCAD/actions/runs/46086412898) SUCCESS — 451 frontend + 872 domain tests; DOM-226 #687 passed; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46086412643](https://github.com/Taylan789/MobilyaCAD/actions/runs/46086412643) SUCCESS; deployment log confirms `pages_build_version=0c8482d0560bfcd4417b94bbd28217f9fb19aa07` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** no runtime geometry or visible UI change; JSON v1/CSV adapter limits, CNC/postprocessor, machine validation and viewport p95/memory remain outside this slice.
- **Next:** DOM-227 — currentSelectedPartIds duplicate/order/missing freshness/export boundary coverage.
- **Result:** missing excluded snapshot entry is reported as a newly added current Part; extra stale excluded snapshot entry is reported as a removed Part. Both v2/v3 freshness/export paths fail closed with null result/JSON and preserved selected source IDs.

## 28 Kasım 2026 04:23 TRT — DOM-227 VERIFIED

- **Base HEAD:** `0cb26e9dea0cdc8a6e6959e85e65b13cd0f94cbf` on `dev/github-work`.
- **Implementation/test commit:** [dd68268e5b6c01ba3fae966a44a40346147c845d](https://github.com/Taylan789/MobilyaCAD/commit/dd68268e5b6c01ba3fae966a44a40346147c845d).
- **Changed files:** `domain/production/projectSheetCutPlanFreshness.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Delivery:** JSON v2/v3 parse → serialize/restore regression covers duplicate selected IDs, reordered selected IDs, a missing selected ID, and a missing `currentSelectedPartIds` list through the real freshness and freshness-gated export APIs. v3 stock-sheet provenance and saved source ID order are asserted.
- **Result:** duplicate and missing-list inputs are blocked; reordered and missing-member selections are stale. Every negative case preserves saved `sourcePartIds` and returns `result=null`, `json=null` from freshness/export.
- **Exact-SHA CI:** [#46093242758](https://github.com/Taylan789/MobilyaCAD/actions/runs/46093242758) SUCCESS — frontend production build and lint passed.
- **Exact-SHA QA:** [#46093242728](https://github.com/Taylan789/MobilyaCAD/actions/runs/46093242728) SUCCESS — 454/454 frontend + 873/873 domain tests; DOM-227 subtest #725 passed; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) passed.
- **Exact-SHA Pages:** [#46093242732](https://github.com/Taylan789/MobilyaCAD/actions/runs/46093242732) SUCCESS — deploy log confirms `pages_build_version=dd68268e5b6c01ba3fae966a44a40346147c845d` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** regression-test/documentation slice only; no runtime calculation, frontend, adapter, benchmark, CNC/postprocessor, workflow, secret/setting or `main` changes. JSON v1/CSV adapter limitations remain; viewport p95/memory NOT MEASURED; physical CNC/workshop validation remains human-only.
- **Parallel status:** no active CI/QA/AI Developer run at inspection time; no `agent/integration-performance-*` branch was found. UI-owned INT-003 PR #206 remains separate and unmerged; UI PR #289 was not modified. AI Developer [#46062919972](https://github.com/Taylan789/MobilyaCAD/actions/runs/46062919972) remains failed on OpenRouter HTTP 429; its `X-RateLimit-Reset` is 29 November 2026 03:00 TRT, so no premature rerun, paid fallback, secret or quota change was made.
- **Next:** DOM-228 — verify empty/whitespace and invalid-type currentSelectedPartIds fail closed after JSON v2/v3 restore; keep UI-owned INT-003 and specialist-owned INT-002/PERF-001 isolated.


## 28 Kasım 2026 06:26 TRT — DOM-229 VERIFIED

- **Implementation/test commit:** [e0fbf8234c78ac83043966b921abf0927dc21a14](https://github.com/Taylan789/MobilyaCAD/commit/e0fbf8234c78ac83043966b921abf0927dc21a14).
- **Changed files:** `domain/production/projectPartSnapshot.ts`, `domain/production/projectPartSnapshot.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Delivery:** Part snapshot serialization rejects accessor-backed IDs/fields, inherited IDs, accessor array entries and sparse arrays without invoking getters; canonical JSON format and 8 MiB / 64-level bounds remain unchanged.
- **Exact-SHA CI:** [#46103144562](https://github.com/Taylan789/MobilyaCAD/actions/runs/46103144562) SUCCESS. **QA:** [#46103144543](https://github.com/Taylan789/MobilyaCAD/actions/runs/46103144543) SUCCESS — 454 frontend + 875 domain tests; DOM-229 #273 passed; strict TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities. **Pages:** [#46103144540](https://github.com/Taylan789/MobilyaCAD/actions/runs/46103144540) SUCCESS.
- **Limits:** no UI, geometry, CNC or physical workshop validation; viewport p95/memory NOT MEASURED.

## 28 Kasım 2026 07:47 TRT — DOM-230 VERIFIED

- **Implementation/test commit:** [17b024e93c33725f3b2d3fb7018b27aad57c1742](https://github.com/Taylan789/MobilyaCAD/commit/17b024e93c33725f3b2d3fb7018b27aad57c1742).
- **Changed files:** `domain/production/projectPartSnapshot.ts`, `domain/production/projectPartSnapshot.test.mjs`, `domain/production/projectSheetCutPlanFreshness.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **Delivery:** Proxy ownKeys/getOwnPropertyDescriptor/getPrototypeOf traps fail closed at direct snapshot creation and restored JSON v2/v3 freshness/export; no getter executes and no partial result/JSON leaks.
- **Exact-SHA CI:** [#46109449237](https://github.com/Taylan789/MobilyaCAD/actions/runs/46109449237) SUCCESS. **QA:** [#46109449259](https://github.com/Taylan789/MobilyaCAD/actions/runs/46109449259) SUCCESS — 458 frontend + 877 domain tests; DOM-230 #274/#729 passed; strict TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities. **Pages:** [#46109449267](https://github.com/Taylan789/MobilyaCAD/actions/runs/46109449267) SUCCESS.
- **Limits:** viewport p95/memory NOT MEASURED; JSON v1/CSV adapter, CNC/postprocessor and physical workshop validation remain outside this slice.

## 28 Kasım 2026 08:31 TRT — DOM-231 VERIFIED

- **Base HEAD:** `32905073141fcad436ae6206b343bdbec1c976de` on `dev/github-work`.
- **Implementation/test commit:** [97fdf95862f5c807a297ac54db9e3b66ec5ac0bf](https://github.com/Taylan789/MobilyaCAD/commit/97fdf95862f5c807a297ac54db9e3b66ec5ac0bf).
- **Changed files:** `domain/production/projectSheetCutPlanFreshness.ts`, `domain/production/projectSheetCutPlanFreshness.test.mjs`, `domain/production/projectSheetCutPlanExport.ts`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **Delivery:** plain freshness/export envelope roots are copied using own data descriptors. Accessor-backed savedPlanJson/report.status, symbol/non-enumerable keys, custom prototypes and throwing Proxy reflection traps are rejected before getter execution. Direct freshness and freshness-gated export return blocked/null with no partial JSON; saved sourcePartIds survive failures after the production-report boundary is reached.
- **Exact-SHA CI:** [#46112183540](https://github.com/Taylan789/MobilyaCAD/actions/runs/46112183540) SUCCESS.
- **Exact-SHA QA:** [#46112183560](https://github.com/Taylan789/MobilyaCAD/actions/runs/46112183560) SUCCESS — 464/464 frontend + 878/878 domain tests; DOM-231 test #730 passed; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) passed. Full-install audit reported 4 moderate findings.
- **Exact-SHA Pages:** [#46112183534](https://github.com/Taylan789/MobilyaCAD/actions/runs/46112183534) SUCCESS — deployment log confirms `pages_build_version=97fdf95862f5c807a297ac54db9e3b66ec5ac0bf` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** DOM-232 still needs nested diagnostic-array accessor/sparse-index coverage; JSON v1/CSV adapter limitations remain; viewport p95/memory NOT MEASURED; no CNC/postprocessor or physical workshop validation is claimed. No frontend/** or adapter/benchmark-owned files changed.
- **Parallel status:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft/unmergeable with App startup/new/save/open wiring deferred. No Integration/Performance specialist branch exists and its workflow job remains disabled (`if: false`); INT-002/PERF-001 remain specialist-owned and QA-003 awaits adapter evidence.
- **AI Developer:** run [#46099799704](https://github.com/Taylan789/MobilyaCAD/actions/runs/46099799704) failed on OpenRouter free daily HTTP 429 at historical head `5ba766e5`. It was not rerun because its workflow-dispatch SHA is stale relative to the current branch; no dispatch action is available. No paid fallback, secret, quota or settings change.
- **Next:** DOM-232 — make export diagnostic array/entry traversal descriptor-safe and prove zero getter execution with blocked/null output.


## 28 Kasım 2026 09:39 TRT — DOM-232 BLOCKED BEFORE IMPLEMENTATION

- **Branch HEAD:** `8b5a0206abc488335f08a6426215dd2dc7c8f7e0` on `dev/github-work`. The intervening merged UI PR #294 changed only `frontend/**`; it was not modified by this agent.
- **Latest verified PR QA:** [#46115358475](https://github.com/Taylan789/MobilyaCAD/actions/runs/46115358475) SUCCESS; all QA job steps completed, including frontend/domain tests, strict shared-domain TypeScript, lint, production build and production-only audit. This run is for PR head `2884b6290b2bb0f22798c7168148478c6dafce08`, not the merged push SHA.
- **DOM-232 remains READY:** descriptor-safe traversal is needed for `unsupportedFurniture`, `blockedFurniture`, `projectErrors`, `exportBlockers`, nested material-conflict `sources`, and each diagnostic entry. Acceptance remains zero getter execution, sparse/accessor rejection, blocked/null export, and no partial `productionDiagnostics`.
- **Write-safety blocker:** the available GitHub file writer creates one commit per file. The multi-file Git-tree path cannot be used safely because the current commit's tree SHA is not exposed by the available read action; passing the commit SHA as a tree SHA was rejected by GitHub (422). Sequential writes would split the source/test/coordination/roadmap/progress slice across commits and trigger/cancel exact-SHA checks, contrary to the one-commit and post-commit verification rules.
- **Actions visibility limitation:** the available workflow-run reader returns PR-triggered runs only; exact push CI/QA and Pages run state for merged SHA `8b5a0206` could not be confirmed. No active run was assumed successful and no deployment was claimed.
- **This run:** no product-code commit; no frontend, adapter/benchmark-owned files, workflow, secrets/settings or `main` changes. This entry records the concrete prerequisite rather than creating a no-op product commit.
- **Next:** once a multi-file commit/tree-read operation and exact-SHA push-run listing are available, implement DOM-232 as one tested domain slice, then verify CI, QA and Pages before marking it VERIFIED.


## 28 Kasım 2026 10:15 TRT — DOM-232 VERIFIED

- **Base HEAD:** `d4160b45b674572fb3a99957f19e87591f6cdcb1`; implementation/test commit: [b3d45b1e7920aa8de5bbd384b6acd2cc049fd93c](https://github.com/Taylan789/MobilyaCAD/commit/b3d45b1e7920aa8de5bbd384b6acd2cc049fd93c) on `dev/github-work`.
- **Changed files:** `domain/production/projectSheetCutPlanExport.ts`, `domain/production/projectSheetCutPlanExport.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md` (verification follow-up).
- **Delivery:** all four production report diagnostic collections, each diagnostic entry, material-conflict envelope and nested source entry are read via own data descriptors. Accessor/sparse arrays and accessor-backed fields fail closed; getter call count remains zero; export returns blocked/null and no partial production diagnostics.
- **Regression evidence:** [QA #46120659491](https://github.com/Taylan789/MobilyaCAD/actions/runs/46120659491) SUCCESS — 468/468 frontend + 881/881 domain tests; DOM-232 #706, #707, #708 passed. Strict shared-domain TypeScript passed. Lint: 36 warnings, 0 errors. Production build passed. Production-only audit: 0 vulnerabilities.
- **Exact-SHA CI:** [#46120659492](https://github.com/Taylan789/MobilyaCAD/actions/runs/46120659492) SUCCESS.
- **Exact-SHA Pages:** [#46120659490](https://github.com/Taylan789/MobilyaCAD/actions/runs/46120659490) SUCCESS — deployment log confirms `pages_build_version=b3d45b1e7920aa8de5bbd384b6acd2cc049fd93c` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** 36 existing lint warnings and a chunk-splitting advisory remain; viewport p95/memory NOT MEASURED; CNC/postprocessor and physical workshop validation not claimed. No `frontend/**`, adapter/benchmark-owned, workflow, secrets/settings or `main` files changed.
- **Parallel status:** UI-owned INT-003 PR #206 was not changed or merged. Specialist-owned INT-002/PERF-001 remain separate; no active specialist job/branch evidence and the workflow job remains disabled. Historical AI Developer run [#46099799704](https://github.com/Taylan789/MobilyaCAD/actions/runs/46099799704) failed on stale SHA `5ba766e5` with OpenRouter HTTP 429; no rerun against stale code, paid fallback or secrets/settings change.
- **Next:** DOM-233 — harden error-message normalization for thrown accessor/Proxy values so a failure cannot invoke user-controlled getters or coercion.


## 28 Kasım 2026 11:24 TRT — DOM-233 IMPLEMENTED (exact-SHA validation pending)

- **Base HEAD:** `c15432ffb4910f9b496924c4d6ccc2127b10b7b1` on `dev/github-work`.
- **Implementation:** added `domain/production/safeThrownMessage.ts`; both `projectSheetCutPlanFreshness.ts` and `projectSheetCutPlanExport.ts` now register their own validation errors in a private WeakMap and normalize catch values without `instanceof`, property reads, reflection or string coercion. All local validation throws use the registered error factory, preserving existing Turkish diagnostics.
- **Regression:** `projectSheetCutPlanExport.test.mjs` sends opaque thrown Proxy values through both public boundaries; `getPrototypeOf`, `get`, `ownKeys`, descriptor and message getter counters must remain zero. A paired test verifies internally-created validation messages remain unchanged.
- **Changed files:** `domain/production/safeThrownMessage.ts`, `domain/production/projectSheetCutPlanFreshness.ts`, `domain/production/projectSheetCutPlanExport.ts`, `domain/production/projectSheetCutPlanExport.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Validation:** pending exact implementation SHA CI, QA (unit/domain tests, strict shared-domain TypeScript, lint, production build, production-only audit) and Pages. No success is inferred from the base SHA.
- **Limits/ownership:** no `frontend/**`, adapter/benchmark-owned files, workflows, secrets/settings or `main` changes. Viewport p95/memory remain NOT MEASURED; CNC/postprocessor and physical workshop validation are not claimed.
- **Parallel lanes:** UI-owned INT-003 and specialist-owned INT-002/PERF-001 remain separate; no specialist branch was found. Historical AI Developer run [#46099799704](https://github.com/Taylan789/MobilyaCAD/actions/runs/46099799704) failed on stale SHA `5ba766e5` due OpenRouter free daily HTTP 429; it is not safe to rerun against obsolete code and no quota/secret/settings change is authorized.
- **Next:** after exact-SHA Actions pass, record final commit/run evidence; then DOM-234 will audit safe diagnostic normalization for errors propagated from dependent domain functions.


## 28 Kasım 2026 12:46 TRT — DOM-233 QA düzeltmesi (exact-SHA doğrulaması bekleniyor)

- **Base HEAD:** `60e2920a8a777638009b15747ef246eeac62b7d0` (`dev/github-work`). Aktif AI Developer/QA/CI run bulunmadı; son UI commitinin dosyalarına dokunulmadı.
- **İncelenen kanıt:** CI [#46129294396](https://github.com/Taylan789/MobilyaCAD/actions/runs/46129294396) SUCCESS; QA [#46129294361](https://github.com/Taylan789/MobilyaCAD/actions/runs/46129294361) FAILED — 883 domain testin 877'si geçti; DOM-210, DOM-212, DOM-213, DOM-225, DOM-230 ve DOM-231 etkilendi. Pages [#46129294387](https://github.com/Taylan789/MobilyaCAD/actions/runs/46129294387) build/artifact başarılı olsa da exact-SHA gate başarısız olduğu için deploy atlandı.
- **Kök neden:** DOM-233 WeakMap registry yalnızca freshness/export modüllerinin kendi validation Error'larını tanıyordu. `projectPartSnapshot.ts` içindeki dahili size/depth/duplicate/snapshot doğrulama hataları kayıtlı değildi; bu yüzden güvenli fallback geçerli tanıyı gizliyordu. DOM-230/231 testleri dış Proxy trap Error mesajlarının açığa çıkmasını bekliyordu; bu beklenti yeni güvenlik sözleşmesiyle çelişiyordu.
- **Değişen dosyalar:** `domain/production/projectPartSnapshot.ts` (tüm dahili validation errors ortak güvenli factory ile), `domain/production/projectSheetCutPlanFreshness.test.mjs` (opaque trap mesajı yerine freshness/export sabit fallback'i doğrular), `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Implementation commit:** [4b1e9ddb4524b715937d22f023d339ef1594cc2e](https://github.com/Taylan789/MobilyaCAD/commit/4b1e9ddb4524b715937d22f023d339ef1594cc2e) on `dev/github-work`; exact-SHA verification is recorded below.
- **Kabul kriterleri:** Dahili snapshot validation mesajları (8 MiB UTF-8, duplicate ID vb.) korunur; dış Proxy trap mesajları okunmaz/sızdırılmaz; DOM-230/231 blocked/null ve sıfır getter beklentileri sürer; JSON v2/v3, mm/adet ve snapshot limitleri değişmez.
- **Bilinen sınırlar:** 36 mevcut lint uyarısı ve bundle-splitting uyarısı sürüyor; viewport p95/bellek NOT MEASURED. CNC/makine ve fiziksel atölye doğrulaması iddia edilmez.
- **Sahiplik:** `frontend/**`, adapter/benchmark-owned files, workflows, secrets/settings ve `main` değiştirilmedi. UI-owned INT-003 ve specialist-owned INT-002/PERF-001 ayrı tutuldu.
- **Sonraki görev:** DOM-233 exact-SHA doğrulamasını tamamla; ardından DOM-234 ile freshness/export çağrı zincirindeki diğer bağımlı domain hata kayıtlarını incele.

## 28 Kasım 2026 12:50 TRT — DOM-233 VERIFIED

- **Implementation commit:** [4b1e9ddb4524b715937d22f023d339ef1594cc2e](https://github.com/Taylan789/MobilyaCAD/commit/4b1e9ddb4524b715937d22f023d339ef1594cc2e), based on 60e2920a8a777638009b15747ef246eeac62b7d0 on dev/github-work.
- **Changed files:** domain/production/projectPartSnapshot.ts, domain/production/projectSheetCutPlanFreshness.test.mjs, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Delivery:** all snapshot module validation errors now use the shared WeakMap-backed safe error factory. Freshness/export preserve internal diagnostics such as the 8 MiB UTF-8 limit and duplicate Part IDs without reflecting on thrown values. Unregistered Proxy-trap errors expose only fixed boundary-specific fallbacks; DOM-230/231 continue to assert blocked/null results and no getter execution.
- **Exact-SHA CI:** [#46132273744](https://github.com/Taylan789/MobilyaCAD/actions/runs/46132273744) SUCCESS.
- **Exact-SHA QA:** [#46132273762](https://github.com/Taylan789/MobilyaCAD/actions/runs/46132273762) SUCCESS — 473/473 unit + 883/883 shared-domain tests; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit found 0 vulnerabilities.
- **Exact-SHA Pages:** [#46132273779](https://github.com/Taylan789/MobilyaCAD/actions/runs/46132273779) SUCCESS — deploy log confirms pages_build_version=4b1e9ddb4524b715937d22f023d339ef1594cc2e; test site: https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** 36 existing lint warnings and a chunk-splitting advisory remain; viewport p95/memory NOT MEASURED. CNC/postprocessor, machine-specific output and physical workshop validation are not claimed.
- **Parallel ownership:** no frontend/**, adapter/benchmark-owned files, workflows, secrets/settings or main changes. UI-owned INT-003 PR #206 remains separate. No specialist branch was verified; INT-002/PERF-001 remain specialist-owned. AI Developer run [#46099799704](https://github.com/Taylan789/MobilyaCAD/actions/runs/46099799704) remains failed on stale SHA 5ba766e5 due OpenRouter free daily HTTP 429 (limit 50, remaining 0); it was not rerun because rerunning would reuse an obsolete SHA and no workflow dispatch action is available.
- **Next:** DOM-234 — audit other dependent domain functions in the freshness/export call chain and ensure internally-generated validation failures are safely registered without relaxing opaque thrown-value handling.

## 28 Kasım 2026 13:24 TRT — DOM-234 VERIFIED

- Base HEAD: 7511dcc35771b3d35b1dfeddae437096e003bdeb on dev/github-work.
- Görev: Freshness çağrı zincirindeki proje levha nesting adapter'ı ve doğrudan sheet validator bağımlılığının güvenli hata normalizasyonunu tamamlamak.
- Değişiklik: projectSheetNestingInput.ts ve sheetNestingInput.ts artık beklenen tüm dahili doğrulama hatalarını createSafeValidationError ile kaydeder; catch sınırları bilinmeyen thrown object/function/Proxy değerlerini safeThrownMessage ile sabit fallback'e indirger.
- Regresyon testleri: İki yeni test, thrown Proxy'nin getPrototypeOf, get, ownKeys ve descriptor trap'lerinin normalizasyon sırasında sıfır kez çağrıldığını; sonuçların blocked ve result=null kaldığını doğrular. Mevcut mm, quantity, grain, kerf ve Türkçe validation tanısı testleri korunur.
- Değişen dosyalar: domain/production/projectSheetNestingInput.ts, domain/production/projectSheetNestingInput.test.mjs, domain/production/sheetNestingInput.ts, domain/production/sheetNestingInput.test.mjs, AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md.
- Implementation commit: [b1718461459d30d86b60653e9c4cc43a30d4cc2d](https://github.com/Taylan789/MobilyaCAD/commit/b1718461459d30d86b60653e9c4cc43a30d4cc2d).
- Exact-SHA CI: [#46135365335](https://github.com/Taylan789/MobilyaCAD/actions/runs/46135365335) SUCCESS.
- Exact-SHA QA: [#46135365316](https://github.com/Taylan789/MobilyaCAD/actions/runs/46135365316) SUCCESS — 473/473 unit + 885/885 domain tests; both new Proxy regression tests passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- Exact-SHA Pages: [#46135365346](https://github.com/Taylan789/MobilyaCAD/actions/runs/46135365346) SUCCESS — deployment log confirms pages_build_version=b1718461459d30d86b60653e9c4cc43a30d4cc2d at https://taylan789.github.io/MobilyaCAD/.
- Bilinen sınırlar: mevcut lint uyarıları ve bundle-splitting advisory ayrı teknik borç olarak kalır; viewport p95/bellek NOT MEASURED. CNC/postprocessor ve fiziksel üretim doğrulaması yapılmadı.
- Sahiplik: frontend/**, adapter/benchmark-owned files, workflows, secrets/settings ve main değiştirilmedi. UI-owned INT-003 ve specialist-owned INT-002/PERF-001 ayrı tutuldu.
- Sonraki görev: DOM-235 — cut-plan parser/serializer hata sınırlarını denetle; exact-SHA Actions sonuçları görülmeden yeni aynı-dosya değişikliği başlatma.


## 28 Kasım 2026 16:00 TRT — DOM-236 VERIFIED

- **Base HEAD:** `063fd48be46a6738ec66664539eaaa8127321040` on `dev/github-work`; latest base CI #46141910340, QA #46141910343 and Pages #46141910486 were already SUCCESS before this change.
- **Dilim:** Single-plan JSON parser/serializer, create-plan failure handling, single-plan area summary and project-level area summary now use the shared WeakMap-backed safe validation error registry. Opaque external thrown objects/functions/Proxies are never inspected, reflected or coerced; internal validation messages remain available.
- **Regressions:** Stable malformed-JSON fallback; preserved unsupported-format diagnostic; Proxy ownKeys throws through create, serialize, single area-summary and project area-summary boundaries with zero opaque thrown-value trap calls; blocked/null outputs and no partial JSON.
- **Changed files:** `domain/production/sheetCutPlan.ts`, `domain/production/sheetCutPlan.test.mjs`, `domain/production/projectSheetCutPlanAreaSummary.ts`, `domain/production/projectSheetCutPlanAreaSummary.test.mjs`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Implementation/test commit:** [0dc469a9d9336a62381e3e51828f74d7391bb81b](https://github.com/Taylan789/MobilyaCAD/commit/0dc469a9d9336a62381e3e51828f74d7391bb81b).
- **Exact-SHA CI:** [#46147301686](https://github.com/Taylan789/MobilyaCAD/actions/runs/46147301686) SUCCESS — frontend build and lint.
- **Exact-SHA QA:** [#46147301727](https://github.com/Taylan789/MobilyaCAD/actions/runs/46147301727) SUCCESS — 477/477 frontend + 890/890 domain tests; DOM-236 regressions passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46147301677](https://github.com/Taylan789/MobilyaCAD/actions/runs/46147301677) SUCCESS — deployment log confirms pages_build_version=0dc469a9d9336a62381e3e51828f74d7391bb81b at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** Existing lint warnings/chunk-size advisory remain; viewport p95/memory NOT MEASURED. CNC, machine-specific output and physical workshop validation are not claimed.
- **Ownership:** No `frontend/**`, adapter/benchmark-owned files, workflow, secrets/settings or `main` changes. UI-owned INT-003 and specialist-owned INT-002/PERF-001 remain isolated.
- **Next:** DOM-237 — audit remaining public production report/summary catch boundaries for unsafe thrown-value normalization.


## 28 Kasım 2026 16:16 TRT — DOM-237 VERIFIED

- **Base HEAD:** `3b2bf244e2b4d883c015ecd9a294589914a1b11b` on `dev/github-work`.
- **Implementation/test commit:** [16dfb52389a19f3573dd37f597f19ec36151fb62](https://github.com/Taylan789/MobilyaCAD/commit/16dfb52389a19f3573dd37f597f19ec36151fb62).
- **Changed files:** `domain/production/projectCostSummary.ts`, `domain/production/projectCostSummary.test.mjs`, `domain/production/projectQuoteSummaryFile.ts`, `domain/production/projectQuoteSummaryFile.test.mjs`, `AI_COORDINATION.md`.
- **Delivery:** quote JSON v1 parser/serializer catches use `safeThrownMessage`; cost-summary internal validation errors use `createSafeValidationError`. Opaque thrown Proxy values are not inspected or coerced. Existing cost arithmetic, currency minor-unit, quantity and source-provenance rules are unchanged.
- **Regressions:** cost-input reflection failure produces a registered safe fallback with zero opaque Proxy traps; JSON serialize/parse retain internal cost validation diagnostics; failed export returns `blocked/json:null`, failed parse returns `blocked/file:null`.
- **Exact-SHA CI:** [#46148646492](https://github.com/Taylan789/MobilyaCAD/actions/runs/46148646492) SUCCESS.
- **Exact-SHA QA:** [#46148646451](https://github.com/Taylan789/MobilyaCAD/actions/runs/46148646451) SUCCESS — 485/485 frontend + 893/893 domain tests; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46148646464](https://github.com/Taylan789/MobilyaCAD/actions/runs/46148646464) SUCCESS — deployment log confirms `pages_build_version=16dfb52389a19f3573dd37f597f19ec36151fb62` and https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** 36 lint warnings and the bundle-size advisory remain; viewport p95/memory NOT MEASURED. No CNC/postprocessor or physical workshop validation.
- **Ownership:** No `frontend/**`, adapter/benchmark-owned, workflow, secrets/settings or `main` files changed in the implementation commit. UI-owned INT-003 and specialist-owned INT-002/PERF-001 remain isolated.
- **AI Developer:** run [#46137450855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46137450855) failed on OpenRouter free daily HTTP 429 (limit 50, remaining 0; reset 29 Nov 2026 03:00 TRT). No rerun on stale SHA, paid fallback, secret or setting change.
- **Next:** DOM-238 — audit and harden `projectProduction.ts` public report catch boundaries with construction-family dependency diagnostics migrated in bounded slices.


## 28 Kasım 2026 17:44 TRT — DOM-238 VERIFIED

- **Base HEAD:** `f29df1f8ec7fba70bf056fcf1659a0349e397f4d` on `dev/github-work`.
- **First implementation attempt:** [f54abaf57f8b87f183600cefd11f70061ddf57a0](https://github.com/Taylan789/MobilyaCAD/commit/f54abaf57f8b87f183600cefd11f70061ddf57a0). CI [#46155953233](https://github.com/Taylan789/MobilyaCAD/actions/runs/46155953233) SUCCESS; QA [#46155953231](https://github.com/Taylan789/MobilyaCAD/actions/runs/46155953231) FAILED on frontend adapter test 369 because unsupported string family metadata `custom-family` was changed to null. Pages [#46155953222](https://github.com/Taylan789/MobilyaCAD/actions/runs/46155953222) correctly skipped deployment.
- **Corrected implementation/test commit:** [8d471c86fe4697b97d30bca0f47306a86b6e7aa2](https://github.com/Taylan789/MobilyaCAD/commit/8d471c86fe4697b97d30bca0f47306a86b6e7aa2).
- **Changed files:** `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. The verification record is completed in this progress update.
- **Delivery:** furniture ID/family, drawer-group ID, hardware BOM and edge-band assignment parser catches use the WeakMap-backed safe validation registry and `safeThrownMessage`; hostile thrown values are not reflected/coerced. Furniture ID failure no longer rereads a potentially hostile family getter. Unsupported string family metadata remains unchanged for the frontend adapter contract; non-string/accessor failures use safe fallbacks.
- **Regressions:** 6 DOM-238 tests cover opaque Proxy reflection traps, hostile family getter re-read, drawer-group, hardware, edge-band and unsupported family metadata preservation. Trap counters remain zero; no partial production result is returned.
- **Exact-SHA CI:** [#46156078306](https://github.com/Taylan789/MobilyaCAD/actions/runs/46156078306) SUCCESS.
- **Exact-SHA QA:** [#46156078311](https://github.com/Taylan789/MobilyaCAD/actions/runs/46156078311) SUCCESS — 485/485 frontend + 899/899 domain; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities. Full-install audit reports 4 moderate development-tree findings.
- **Exact-SHA Pages:** [#46156078332](https://github.com/Taylan789/MobilyaCAD/actions/runs/46156078332) SUCCESS — deployment log confirms `pages_build_version=8d471c86fe4697b97d30bca0f47306a86b6e7aa2` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** Remaining construction-family dependency catches, drawer-box calculation and panel-cutout geometry catches are not yet migrated; this is a bounded slice. Viewport p95/memory NOT MEASURED. No CNC, machine-postprocessor or physical workshop validation.
- **Ownership:** No `frontend/**`, adapter/benchmark-owned files, workflow, secrets/settings or `main` changes. UI PR #302 remains separate; specialist branch/job for INT-002/PERF-001 was not found.
- **AI Developer:** run [#46137450855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46137450855) failed on OpenRouter free daily HTTP 429 at stale SHA `84ae3695`; no safe current-SHA rerun/dispatch was available, no paid fallback or secret/setting changes.
- **Next:** DOM-239 — migrate cabinet/wardrobe construction validation errors and dependency catch boundaries in one tested family slice.


## 28 Kasım 2026 18:17 TRT — DOM-239 IMPLEMENTED (exact-SHA validation pending)

- **Base HEAD:** `e55b5d14f0634673a28277d5a2be8d20b8a7e901` on `dev/github-work`.
- **Implementation commit:** pending GitHub commit creation; this entry will be finalized with the returned SHA and exact-SHA Actions evidence after validation.
- **Delivery:** cabinet and wardrobe validation errors, plus the shared body-panel material resolver errors used by those families, are now registered with the shared WeakMap-backed safe error helper. Project production report catches for cabinet, wardrobe and bathroom-vanity carcass calculations use `safeThrownMessage` with fixed family-specific fallbacks. Other construction families retain their current diagnostic path for their own upcoming migration.
- **Regressions:** two project-level tests assert that internal cabinet/wardrobe diagnostics remain specific, missing body-panel material references remain readable, opaque Proxy/getter throws produce blocked/null reports, and all Proxy reflection trap counters remain zero.
- **Changed files:** `domain/production/cabinetConstruction.ts`, `domain/production/wardrobeConstruction.ts`, `domain/production/bodyPanelMaterials.ts`, `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Validation:** exact-SHA CI, QA unit/domain tests, strict shared-domain TypeScript, lint, production build, production-only dependency audit and Pages are pending. No local or remote success is inferred.
- **Known limits:** bookshelf/table/TV/panel/drawer and panel-cutout geometry catch boundaries remain separate tasks; existing lint warnings and bundle-size advisory remain. Viewport p95/memory NOT MEASURED. CNC/postprocessor and physical workshop validation are not claimed.
- **Ownership:** no `frontend/**`, adapter/benchmark-owned files, workflows, secrets/settings, helper-agent branches or `main` changes. UI-owned PR #303 remains separate; specialist-owned INT-002/PERF-001 remains unverified because its workflow job is disabled.
- **AI Developer:** run [#46137450855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46137450855) failed on OpenRouter free daily quota HTTP 429 (limit 50, remaining 0; reset 29 Nov 2026 03:00 TRT). No rerun, paid fallback or secret/setting change.
- **Next:** DOM-240 — migrate bookshelf/table/TV/panel construction errors and their public report boundaries in small family-specific slices.


## 28 Kasım 2026 18:24 TRT — DOM-239 QA correction (exact-SHA validation pending)

- **Base HEAD:** `a4355c9f14868370c7a732ac05bb7c32332ef507`.
- **Failed first SHA:** [a4355c9f14868370c7a732ac05bb7c32332ef507](https://github.com/Taylan789/MobilyaCAD/commit/a4355c9f14868370c7a732ac05bb7c32332ef507). CI [#46159643104](https://github.com/Taylan789/MobilyaCAD/actions/runs/46159643104) reported TS2304 for the missing `createSafeValidationError` import in `bodyPanelMaterials.ts`; QA [#46159643261](https://github.com/Taylan789/MobilyaCAD/actions/runs/46159643261) failed frontend test 359 because the shared resolver's missing-material diagnostic became the safe fallback. Pages [#46159643137](https://github.com/Taylan789/MobilyaCAD/actions/runs/46159643137) remains gated and must not deploy the failed SHA.
- **Correction:** add the missing import after the module header comment. All geometry, mm/quantity calculations, Part IDs and existing material validation messages remain unchanged.
- **Changed files:** `domain/production/bodyPanelMaterials.ts`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Validation:** corrected commit SHA and exact-SHA CI/QA/Pages results pending.
- **Next:** verify the corrected SHA, then proceed to DOM-240 bookshelf/table/TV/panel safe diagnostic boundaries.


## 28 Kasım 2026 18:29 TRT — DOM-239 VERIFIED

- **Base HEAD:** `e55b5d14f0634673a28277d5a2be8d20b8a7e901`.
- **First implementation attempt:** [a4355c9f14868370c7a732ac05bb7c32332ef507](https://github.com/Taylan789/MobilyaCAD/commit/a4355c9f14868370c7a732ac05bb7c32332ef507). CI [#46159643104](https://github.com/Taylan789/MobilyaCAD/actions/runs/46159643104) FAILED with TS2304 because the shared body-panel resolver used `createSafeValidationError` without importing it; QA [#46159643261](https://github.com/Taylan789/MobilyaCAD/actions/runs/46159643261) FAILED at frontend test 359 because the missing import replaced the expected missing-material diagnostic with a generic fallback. Pages [#46159643137](https://github.com/Taylan789/MobilyaCAD/actions/runs/46159643137) FAILED at the exact-SHA gate; that SHA was not deployed.
- **Corrected implementation/test commit:** [ea80b08b2ea5ecbfbec90d4113a35f81e4e1922f](https://github.com/Taylan789/MobilyaCAD/commit/ea80b08b2ea5ecbfbec90d4113a35f81e4e1922f).
- **Changed files across implementation and correction:** `domain/production/cabinetConstruction.ts`, `domain/production/wardrobeConstruction.ts`, `domain/production/bodyPanelMaterials.ts`, `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Delivery:** cabinet/wardrobe construction and shared body-panel material validation errors are WeakMap-registered. Cabinet, wardrobe and bathroom-vanity carcass report catches preserve registered internal messages and use fixed fallbacks for unregistered thrown values. Geometry, mm rounding, quantities, Part IDs, material totals and export contracts are unchanged.
- **Regressions:** 2 new project-level tests cover cabinet and wardrobe diagnostics, missing body-panel material propagation, blocked/null atomic output and zero opaque Proxy reflection traps.
- **Exact-SHA CI:** [#46159753219](https://github.com/Taylan789/MobilyaCAD/actions/runs/46159753219) SUCCESS.
- **Exact-SHA QA:** [#46159753375](https://github.com/Taylan789/MobilyaCAD/actions/runs/46159753375) SUCCESS — 485/485 frontend + 901/901 domain tests; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; `npm audit --omit=dev --audit-level=high` found 0 vulnerabilities.
- **Exact-SHA Pages:** [#46159753224](https://github.com/Taylan789/MobilyaCAD/actions/runs/46159753224) SUCCESS — deployment log reports `pages_build_version=ea80b08b2ea5ecbfbec90d4113a35f81e4e1922f`; test site https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** 36 lint warnings and bundle-size advisory remain; viewport p95/memory NOT MEASURED. CNC machine output and physical workshop validation are not claimed.
- **AI Developer:** [#46137450855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46137450855) failed due OpenRouter free daily quota HTTP 429 (limit 50, remaining 0; reset 29 Nov 2026 03:00 TRT). No rerun, paid fallback or secret/setting change.
- **Ownership:** no frontend/**, adapter/benchmark-owned files, workflows, secrets/settings or main changes. UI PRs #302/#303 remain separate; no matching integration/performance branch was surfaced in the first branch listing page.
- **Next:** DOM-240 — migrate bookshelf/table/TV/panel construction diagnostics and public catch boundaries.

## 28 Kasım 2026 19:47 TRT — DOM-240A VERIFIED

- **Base HEAD:** 2a028cddfb1629464ab187a4a7bf9a466d96955c on dev/github-work.
- **Implementation commit:** [5cc7f8af2531c8dc1d12422f74a1b11682c63957](https://github.com/Taylan789/MobilyaCAD/commit/5cc7f8af2531c8dc1d12422f74a1b11682c63957).
- **Changed files:** domain/production/bookshelfConstruction.ts, domain/production/projectProduction.ts, domain/production/projectProduction.test.mjs, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Delivery:** all 59 local bookshelf throw new Error validation paths now create WeakMap-registered safe errors. Project report diagnostics preserve registered bookshelf messages and use a fixed fallback for unregistered opaque thrown values.
- **Regression:** 1 new project-level test covers the registered invalid-divider diagnostic, blocked/null atomic output, hostile getter throw and zero Proxy reflection traps.
- **Exact-SHA CI:** [#46167440486](https://github.com/Taylan789/MobilyaCAD/actions/runs/46167440486) SUCCESS.
- **Exact-SHA QA:** [#46167440432](https://github.com/Taylan789/MobilyaCAD/actions/runs/46167440432) SUCCESS — 498/498 frontend + 902/902 domain tests; 0 failures; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46167440430](https://github.com/Taylan789/MobilyaCAD/actions/runs/46167440430) SUCCESS — pages_build_version exactly matches 5cc7f8af2531c8dc1d12422f74a1b11682c63957; test site https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** table/TV/panel family boundaries, drawer-box/panel-cutout boundaries and remaining project reconciliation catches are separate tasks. Existing lint warnings/bundle advisory remain; viewport p95/memory NOT MEASURED; CNC/physical workshop validation is not claimed.
- **Ownership:** no frontend/**, adapter/benchmark-owned files, workflows, secrets/settings, helper-agent branches or main changes. UI-owned INT-003 PR #206 remains staged/unmerged pending App integration. Integration/performance job is disabled and no specialist branch was found; INT-002/PERF-001 remain specialist-owned, QA-003 blocked.
- **AI Developer:** run [#46137450855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46137450855) failed with OpenRouter free-model daily HTTP 429 (50 limit / 0 remaining; reset 29 Nov 2026 03:00 TRT). Logs inspected; no stale-SHA rerun, paid fallback, secret or settings change.
- **Next:** DOM-240B — table/TV/panel diagnostic boundaries in separate tested slices, then DOM-241 drawer-box/panel-cutout.



## 28 Kasım 2026 20:30 TRT — DOM-240B VERIFIED

- **Verification time:** 28 Kasım 2026 20:35 TRT.
- **Base HEAD:** `d33906d69ca87b970ab620f2997b071300f5659a` on `dev/github-work`; the latest base CI [#46167843194](https://github.com/Taylan789/MobilyaCAD/actions/runs/46167843194), QA [#46167843186](https://github.com/Taylan789/MobilyaCAD/actions/runs/46167843186) and Pages [#46167843158](https://github.com/Taylan789/MobilyaCAD/actions/runs/46167843158) were SUCCESS before this change.
- **Implementation/test commit:** [2015cf1a0facfdd959939ebac905e3815f3c4250](https://github.com/Taylan789/MobilyaCAD/commit/2015cf1a0facfdd959939ebac905e3815f3c4250).
- **Delivery:** all table-construction validation failures now use the shared WeakMap-backed `createSafeValidationError` registry. The project production diagnostic boundary preserves registered table messages and uses the fixed fallback `Masa konstrüksiyonu güvenli biçimde doğrulanamadı.` for unregistered thrown values.
- **Regression coverage:** a project-level test verifies a registered invalid-table-width diagnostic remains specific; an accessor throwing an opaque Proxy produces blocked/null output with zero Proxy reflection traps.
- **Changed files:** `domain/production/tableConstruction.ts, domain/production/projectProduction.ts, domain/production/projectProduction.test.mjs, AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md`.
- **Invariants:** no table geometry formula, 0.1 mm rounding, Part IDs, material mapping, edge-band flags, grain direction, quantity or JSON/CSV contract changed. No CNC or joinery assumptions were added.
- **Exact-SHA CI:** [#46171089260](https://github.com/Taylan789/MobilyaCAD/actions/runs/46171089260) SUCCESS — frontend TypeScript/production build and lint; 36 warnings / 0 errors; JS bundle 1,721.86 kB (479.56 kB gzip), CSS 526.20 kB (85.92 kB gzip), existing chunk-size advisory remains.
- **Exact-SHA QA:** [#46171089230](https://github.com/Taylan789/MobilyaCAD/actions/runs/46171089230) SUCCESS — 500/500 frontend + 903/903 domain tests; DOM-240B regressions passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. Full dependency install still reports 4 moderate development-tree findings.
- **Exact-SHA Pages:** [#46171089188](https://github.com/Taylan789/MobilyaCAD/actions/runs/46171089188) SUCCESS — deploy log confirms pages_build_version=2015cf1a0facfdd959939ebac905e3815f3c4250 at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** TV-unit and custom-panel safe diagnostic boundaries remain separate slices; existing lint warnings and bundle-size advisory remain; viewport p95/memory NOT MEASURED. CNC/postprocessor and physical workshop validation are not claimed.
- **Ownership:** no `frontend/**`, adapter/benchmark-owned files, workflows, secrets/settings, helper-agent branches or `main` changes. UI-owned PRs remain separate. Integration/performance specialist branch was not found and its workflow job was skipped; INT-002/PERF-001 remain specialist-owned.
- **AI Developer:** [run #46137450855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46137450855) failed with OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 29 Nov 2026 03:00 TRT). Logs were inspected; no stale-SHA rerun, paid fallback, secret or settings change.
- **Next:** DOM-240C — migrate TV-unit construction validation errors and its project-report fallback; then DOM-240D — custom-panel boundary, followed by DOM-241 drawer-box/panel-cutout.



## 28 Kasım 2026 22:55 TRT — DOM-240C IMPLEMENTED (exact-SHA validation pending)

- **Base HEAD:** `45df865c2c3e20e27ff715cb6462586aee4fb923` on `dev/github-work`; no active CI, QA or AI Developer run was found at inspection time.
- **Delivery:** all 45 local validation throws in `domain/production/tvUnitConstruction.ts` now use the shared `createSafeValidationError` registry. `projectProduction.ts` preserves registered TV-unit diagnostics and uses the fixed fallback `TV ünitesi konstrüksiyonu güvenli biçimde doğrulanamadı.` for opaque unregistered throws.
- **Regression:** one project-level test verifies both the exact registered invalid-divider message and a hostile getter throwing an opaque Proxy; the report must be blocked with `result: null`, `canExport: false`, and zero reflection traps.
- **Changed files:** `domain/production/tvUnitConstruction.ts`, `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Invariants:** no TV-unit geometry, 0.1 mm normalization, dimensions, Part IDs, material mapping, edge-band flags, grain direction, quantity or JSON/CSV contracts changed. No wall-mount hardware, drilling or CNC standard is inferred.
- **Exact-SHA CI/QA/Pages:** pending; base-SHA success is not evidence for this commit. Test site remains at its last verified deployment until the new exact-SHA Pages run succeeds.
- **AI Developer:** run [#46176721750](https://github.com/Taylan789/MobilyaCAD/actions/runs/46176721750) failed on OpenRouter free daily HTTP 429 (limit 50, remaining 0; reset 29 Nov 2026 03:00 TRT). No rerun before reset; no paid fallback or secret/setting changes.
- **Parallel ownership:** UI PR #306 is frontend-only and remains separate. No `agent/integration-performance-*` branch was found; INT-002/PERF-001 remain specialist-owned. No `frontend/**`, adapter/benchmark-owned, workflow, secret/settings, helper-agent branch or `main` changes.
- **Known limits:** 36 existing lint warnings and the bundle-size advisory remain; viewport p95/memory NOT MEASURED. CNC/postprocessor standard and physical workshop validation are not claimed.
- **Next:** DOM-240D — custom-panel construction diagnostics; then DOM-241 drawer-box/panel-cutout geometry boundaries and DOM-242 remaining reconciliation/export catches.

## 28 Kasım 2026 23:37 TRT — DOM-240D VERIFIED

- **Implementation/test commit:** [1a5be28c8dfb4661c7f614f0a4dcfb7c2465e060](https://github.com/Taylan789/MobilyaCAD/commit/1a5be28c8dfb4661c7f614f0a4dcfb7c2465e060) on `dev/github-work`.
- **Delivery:** every validation failure in `domain/production/panelConstruction.ts` now uses the shared WeakMap-backed `createSafeValidationError` registry. The project-production diagnostic boundary preserves registered custom-panel messages and returns a fixed family fallback for opaque, unregistered throws.
- **Regression:** project-level coverage proves the exact invalid-width diagnostic remains specific; a hostile `profile` getter throwing an opaque Proxy yields `blocked`, `canExport=false`, `result=null`, and zero Proxy reflection traps.
- **Changed files:** `domain/production/panelConstruction.ts`, `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `AI_COORDINATION.md`.
- **Invariants:** no panel geometry formula, 0.1 mm normalization, quantity, Part ID, material mapping, grain direction, edge-banding or JSON/CSV contract changed. No joinery, fastener, drill or CNC coordinates were inferred.
- **Exact-SHA CI:** [#46187251366](https://github.com/Taylan789/MobilyaCAD/actions/runs/46187251366) SUCCESS — frontend TypeScript/production build and lint.
- **Exact-SHA QA:** [#46187251329](https://github.com/Taylan789/MobilyaCAD/actions/runs/46187251329) SUCCESS — 500/500 frontend + 905/905 domain tests; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only dependency audit 0 vulnerabilities. Full-install audit still reports 4 moderate development-tree findings.
- **Exact-SHA Pages:** [#46187251332](https://github.com/Taylan789/MobilyaCAD/actions/runs/46187251332) SUCCESS — deployment log confirms `pages_build_version=1a5be28c8dfb4661c7f614f0a4dcfb7c2465e060` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** bundle-size advisory remains (JS 1,721.77 kB / 479.49 kB gzip; CSS 527.45 kB / 86.09 kB gzip). Viewport p95/memory NOT MEASURED. CNC/postprocessor standard and physical workshop validation are not claimed.
- **Parallel ownership:** UI PR [#306](https://github.com/Taylan789/MobilyaCAD/pull/306) remains open and unmerged; its head is not yet deployable against the current base. No integration/performance specialist branch was found and its job was skipped; INT-002/PERF-001 remain specialist-owned. AI Developer [#46176721750](https://github.com/Taylan789/MobilyaCAD/actions/runs/46176721750) remains blocked by OpenRouter free daily HTTP 429; no stale-SHA rerun, paid fallback, secret or setting change.
- **Next:** DOM-241 — migrate drawer-box validation errors and its project-report catch boundary; then DOM-241B panel-cutout geometry catches and DOM-242 remaining reconciliation/export diagnostics.



## 29 Kasım 2026 00:17 TRT — DOM-241 VERIFIED

- Implementation/test commit: [5164298caf617f1ad92ab310f4c35d191c184d8d](https://github.com/Taylan789/MobilyaCAD/commit/5164298caf617f1ad92ab310f4c35d191c184d8d) on `dev/github-work`.
- All local drawer-box validation and rounded-dimension errors now use the shared WeakMap-backed `createSafeValidationError` registry. The project-production drawer catch preserves registered Turkish messages and uses a fixed fallback for unregistered opaque throws instead of the unsafe generic formatter.
- Regression: exact invalid outer-width diagnostic is preserved; a hostile `spec` getter throwing an opaque Proxy returns `blocked`, `canExport=false`, `result=null`, and zero Proxy reflection traps.
- Changed files: `domain/production/drawerBoxConstruction.ts`, `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `AI_COORDINATION.md`.
- Exact-SHA CI [#46190607859](https://github.com/Taylan789/MobilyaCAD/actions/runs/46190607859) SUCCESS. Exact-SHA QA [#46190607753](https://github.com/Taylan789/MobilyaCAD/actions/runs/46190607753) SUCCESS: 500/500 frontend + 906/906 domain tests; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit found 0 vulnerabilities.
- Exact-SHA Pages [#46190607766](https://github.com/Taylan789/MobilyaCAD/actions/runs/46190607766) SUCCESS; deployment log confirms `pages_build_version=5164298caf617f1ad92ab310f4c35d191c184d8d` and https://taylan789.github.io/MobilyaCAD/.
- Invariants: drawer panel dimensions, 0.1 mm rounding, Part IDs, material assignments, edge-banding flags, grain directions, quantities and JSON/CSV contracts are unchanged. No runner clearance, joinery, fastener, drilling or CNC coordinates are inferred.
- Known limits: 36 existing lint warnings and the bundle-size advisory remain; viewport p95/memory NOT MEASURED. CNC/postprocessor standard and physical workshop validation are not claimed.
- Parallel ownership: UI PR [#308](https://github.com/Taylan789/MobilyaCAD/pull/308) remains frontend-only and separate; UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft with App integration deferred. No `agent/integration-performance-*` branch was found and the specialist workflow job was skipped; INT-002/PERF-001 remain specialist-owned. AI Developer run [#46176721750](https://github.com/Taylan789/MobilyaCAD/actions/runs/46176721750) failed on OpenRouter free daily HTTP 429 (reset 29 Nov 2026 03:00 TRT); no rerun before reset, paid fallback, secret or setting change.
- Next: DOM-241B — migrate panel-cutout geometry errors and its project-production catch to safe registered diagnostics; preserve geometry and edge-banding reconciliation, block atomically, and avoid partial exports. Then DOM-242 — audit remaining reconciliation/export catch boundaries.



## 29 Kasım 2026 01:33 TRT — DOM-241B IMPLEMENTED (exact-SHA verification pending)

- Base HEAD: `9a27aa1ab0a3aff71b008b5847d749dae9974384` on `dev/github-work`.
- Implementation commit: [39a432436f06283d6fb12ad292a6eda162f5933e](https://github.com/Taylan789/MobilyaCAD/commit/39a432436f06283d6fb12ad292a6eda162f5933e) on `dev/github-work`.
- Delivery: all `panelCutoutGeometry.ts` validation/calculation errors now use the shared WeakMap-backed safe validation error registry; the project-production panel-geometry catch uses `safeThrownMessage` with a fixed opaque-value fallback.
- Regression: registered invalid-width diagnostic preserved; hostile `schemaVersion` getter throwing an opaque Proxy yields blocked/null output, export disabled, and zero reflection traps.
- Changed files: `domain/production/panelCutoutGeometry.ts`, `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`, `docs/production-domain-contract.md`.
- Exact-SHA CI [#46197611338](https://github.com/Taylan789/MobilyaCAD/actions/runs/46197611338) SUCCESS. Exact-SHA QA [#46197611316](https://github.com/Taylan789/MobilyaCAD/actions/runs/46197611316) SUCCESS: 500/500 frontend + 907/907 domain tests; DOM-241B regression #356 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit found 0 vulnerabilities.
- Exact-SHA Pages [#46197611296](https://github.com/Taylan789/MobilyaCAD/actions/runs/46197611296) SUCCESS; deployment log confirms `pages_build_version=39a432436f06283d6fb12ad292a6eda162f5933e` at https://taylan789.github.io/MobilyaCAD/.
- Constraints: geometry/edge-band/quantity contracts unchanged; JSON v1/CSV cutout export remains fail-closed; CNC, postprocessor, machine standard and physical workshop validation are not claimed. Viewport p95/memory remain NOT MEASURED.
- Parallel ownership: UI PR [#308](https://github.com/Taylan789/MobilyaCAD/pull/308) was separately merged by its owner as frontend-only commit [dbb90fed2c317ba1275d5920dea769246b9f0201](https://github.com/Taylan789/MobilyaCAD/commit/dbb90fed2c317ba1275d5920dea769246b9f0201); exact-SHA CI [#46197733588](https://github.com/Taylan789/MobilyaCAD/actions/runs/46197733588), QA [#46197733574](https://github.com/Taylan789/MobilyaCAD/actions/runs/46197733574) and Pages [#46197733589](https://github.com/Taylan789/MobilyaCAD/actions/runs/46197733589) SUCCESS (502 frontend + 907 domain tests). The live test site now serves exact SHA `dbb90fed2c317ba1275d5920dea769246b9f0201` at https://taylan789.github.io/MobilyaCAD/; this UI slice distinguishes isolated-out scene rows and preserves forced-colors readability, not a claim that the full redesign is complete. UI-owned INT-003 PR #206 remains draft; no integration/performance specialist branch found; INT-002/PERF-001 remain specialist-owned. AI Developer #46176721750 failed on OpenRouter free daily HTTP 429; reset 03:00 TRT, no rerun before reset.
- Next: DOM-242 — audit remaining project-production reconciliation/export catch boundaries and add bounded opaque-safe regressions.


## 29 Kasım 2026 02:31 TRT — DOM-242 IMPLEMENTED (exact-SHA verification pending)

- **Base HEAD:** `e5234334d99a50698a6bfaec6ff81f838b956f32` on `dev/github-work`.
- **Implementation commit:** [d05054ab94712eb429295167b00ab961087e8237](https://github.com/Taylan789/MobilyaCAD/commit/d05054ab94712eb429295167b00ab961087e8237) — `fix(domain): make project family diagnostics exhaustively opaque-safe`.
- **Delivery:** replaced the final generic `Error.message` / `String(error)` construction-diagnostic fallback with a typed `Record<SupportedProjectFurnitureFamily, string>` covering all seven supported families. The public report path now always uses `safeThrownMessage`; registered Turkish validation messages and fixed family fallbacks are preserved without inspecting arbitrary thrown objects.
- **Regression:** added `domain/production/projectProductionDiagnostics.test.mjs` to enforce the complete family map, safe fallback lookup and absence of arbitrary thrown-value stringification. The existing strict shared-domain TypeScript gate verifies the map remains exhaustive if the union changes.
- **Changed files in implementation commit:** `domain/production/projectProduction.ts`, `domain/production/projectProductionDiagnostics.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **Traceability update:** this `AI_PROGRESS.md` entry records the implementation SHA in a follow-up documentation commit so the code commit can be referenced exactly.
- **Corrected exact-SHA verification:** **Exact-SHA verification:** code/test chain verified on branch HEAD `82fd2f03c3cf3c2819549827e327f4b33de08c68`. CI [#46202619250](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619250) SUCCESS; QA [#46202619248](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619248) SUCCESS — 509/509 frontend + 908/908 domain tests, strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities. Pages [#46202619213](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619213) SUCCESS; deployment log confirms `pages_build_version=82fd2f03c3cf3c2819549827e327f4b33de08c68` at https://taylan789.github.io/MobilyaCAD/.
- **Invariants:** no geometry, mm precision, quantity, Part IDs, material assignment, edge-banding, JSON v1/v2 or CSV contracts changed; no CNC/postprocessor assumptions added.
- **Known limits:** viewport p95/memory NOT MEASURED; existing bundle-size advisory and lint warnings remain. Physical machine/workshop validation is not claimed.
- **Ownership:** no `frontend/**`, adapter/benchmark-owned files, workflows, secrets/settings, helper-agent branches or `main` changes. UI-owned INT-003 PR #206 remains draft; INT-002/PERF-001 remain specialist-owned. AI Developer run #46176721750 failed on OpenRouter free-tier HTTP 429 and is not rerun before the 03:00 TRT reset.
- **Next:** DOM-243 — audit remaining project reconciliation/export diagnostic boundaries for opaque thrown-value handling and atomic blocked/null behavior.


## 29 Kasım 2026 02:31 TRT — DOM-242 test correction (exact-SHA verification pending)

- **Implementation commit:** [d05054ab94712eb429295167b00ab961087e8237](https://github.com/Taylan789/MobilyaCAD/commit/d05054ab94712eb429295167b00ab961087e8237) — exhaustive opaque-safe fallback for all seven supported furniture families.
- **First exact-SHA CI:** [#46202456070](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202456070) SUCCESS.
- **First exact-SHA QA:** [#46202456084](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202456084) FAILURE in the newly added source-contract test: an escaped template-literal delimiter caused a Node `SyntaxError`. The previous 907 domain tests passed; the new test file failed during module parsing.
- **First Pages gate:** [#46202456076](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202456076) FAILURE because exact-SHA QA did not pass; deployment did not run, so the test site was not updated.
- **Test correction commit:** [6c337d8a245e34411d2fe43e783125c30db0e73c](https://github.com/Taylan789/MobilyaCAD/commit/6c337d8a245e34411d2fe43e783125c30db0e73c) — replace the escaped template literal in the assertion message with ordinary string concatenation. Production source and calculation behavior are unchanged.
- **Corrected exact-SHA verification:** **Exact-SHA verification:** code/test chain verified on branch HEAD `82fd2f03c3cf3c2819549827e327f4b33de08c68`. CI [#46202619250](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619250) SUCCESS; QA [#46202619248](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619248) SUCCESS — 509/509 frontend + 908/908 domain tests, strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities. Pages [#46202619213](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619213) SUCCESS; deployment log confirms `pages_build_version=82fd2f03c3cf3c2819549827e327f4b33de08c68` at https://taylan789.github.io/MobilyaCAD/.
- **Correction commit:** [6c337d8a245e34411d2fe43e783125c30db0e73c](https://github.com/Taylan789/MobilyaCAD/commit/6c337d8a245e34411d2fe43e783125c30db0e73c) changes only the assertion message to ordinary string concatenation; production source is unchanged.
- **Next:** proceed to DOM-243 — audit remaining project reconciliation/export diagnostic catches for opaque thrown-value handling and atomic blocked/null behavior.


## 29 Kasım 2026 02:31 TRT — DOM-242 VERIFIED

- **Implementation commit:** [d05054ab94712eb429295167b00ab961087e8237](https://github.com/Taylan789/MobilyaCAD/commit/d05054ab94712eb429295167b00ab961087e8237).
- **Test correction commit:** [6c337d8a245e34411d2fe43e783125c30db0e73c](https://github.com/Taylan789/MobilyaCAD/commit/6c337d8a245e34411d2fe43e783125c30db0e73c).
- **Exact-SHA verification:** code/test chain verified on branch HEAD `82fd2f03c3cf3c2819549827e327f4b33de08c68`. CI [#46202619250](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619250) SUCCESS; QA [#46202619248](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619248) SUCCESS — 509/509 frontend + 908/908 domain tests, strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities. Pages [#46202619213](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619213) SUCCESS; deployment log confirms `pages_build_version=82fd2f03c3cf3c2819549827e327f4b33de08c68` at https://taylan789.github.io/MobilyaCAD/.
- Initial exact-SHA QA [#46202456084](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202456084) failed only because the new test source had an escaped template literal; 907 existing domain tests passed. The correction was applied, not hidden or waived.
- Corrected QA passed 509 frontend + 908 domain tests; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production audit (0 vulnerabilities) passed.
- Known limits: viewport p95/memory NOT MEASURED; existing bundle-size advisory and lint warnings remain; physical CNC/postprocessor/workshop validation is not claimed.
- Next: DOM-243 — audit remaining project reconciliation/export diagnostic catch boundaries and preserve atomic blocked/null behavior.


## 29 Kasım 2026 06:25 TRT — DOM-244 VERIFIED

- **Base HEAD:** `33bb65ec018a5e785046c9d16294c6b2797ccab9`; first implementation commit: [f5b598fc4cf84b83d1896de877460794e9f7c054](https://github.com/Taylan789/MobilyaCAD/commit/f5b598fc4cf84b83d1896de877460794e9f7c054); semantic correction: [6f6e9bd194710bee38a14b637fc383cc73359f2d](https://github.com/Taylan789/MobilyaCAD/commit/6f6e9bd194710bee38a14b637fc383cc73359f2d); final fixture correction: [cb0f20d6f2ff5636a12bc9111ea60555d230daa2](https://github.com/Taylan789/MobilyaCAD/commit/cb0f20d6f2ff5636a12bc9111ea60555d230daa2).
- **Delivery:** `validateProjectSheetCutPlanFreshness` continues to represent Part snapshot freshness, not export-adapter readiness. Blocked production input must be `canExport=false` and `result=null`; inconsistent blocked input returns blocked/null. The JSON v2/v3 export gate requires ready + canExport + no structured production diagnostics. A malformed blocked report with partial Parts returns blocked/null and keeps validated `productionDiagnostics` provenance.
- **Regressions:** Real `calculateCabinetProjectProductionWithDiagnostics` reports drive v2/v3 plan generation, freshness and export. Full `ProjectPartSnapshot` is compared; v3 stock-sheet source/revision is preserved. A real material-identity conflict remains blocked and its source provenance survives the export response. Test fixture explicitly provides catalog `materialId` and per-Part `grainDirectionsByPartId`; no production default was invented.
- **Changed files across implementation chain:** `domain/production/projectSheetCutPlanFreshness.ts`, `domain/production/projectSheetCutPlanFreshness.test.mjs`, `domain/production/projectSheetCutPlanExport.ts`, `domain/production/projectSheetCutPlanExport.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. This progress entry is the follow-up documentation update. No `frontend/**` or specialist-owned adapter/benchmark files changed.
- **Initial validation and correction history:** f5b598fc CI succeeded but QA failed 27/912 because freshness was incorrectly coupled to export readiness; Pages gate failed and did not deploy. 6f6e9bd corrected that semantic boundary; QA then failed only the two new real-report tests because the fixture omitted explicit `materialId`/grain input. cb0f20d supplied explicit catalog and per-Part grain inputs without weakening production validation.
- **Final exact-SHA CI:** [#46219687715](https://github.com/Taylan789/MobilyaCAD/actions/runs/46219687715) SUCCESS.
- **Final exact-SHA QA:** [#46219687754](https://github.com/Taylan789/MobilyaCAD/actions/runs/46219687754) SUCCESS — 521/521 frontend tests + 913/913 domain tests; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production dependency audit found 0 vulnerabilities.
- **Final exact-SHA Pages:** [#46219687711](https://github.com/Taylan789/MobilyaCAD/actions/runs/46219687711) SUCCESS; deployment log confirms `pages_build_version=cb0f20d6f2ff5636a12bc9111ea60555d230daa2` at https://taylan789.github.io/MobilyaCAD/.
- **Parallel ownership:** UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft/unmerged. No `agent/integration-performance-*` branch was found; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked.
- **AI Developer:** run [#46204057797](https://github.com/Taylan789/MobilyaCAD/actions/runs/46204057797) remains failed due OpenRouter free-tier HTTP 429 (50/50, remaining 0); reset is 30 November 2026 03:00 TRT. It was not rerun on the stale SHA before reset; no paid fallback or secret/settings change.
- **Known limits:** viewport p95/memory NOT MEASURED; 36 lint warnings and bundle-size advisory remain. JSON v1/CSV adapter blockers for `panelGeometry`, `edgeBandingByEdge` and explicit hardware remain fail-closed. CNC/postprocessor standard and physical workshop validation require manufacturer/operator evidence.
- **Next:** DOM-245 — verify full JSON v2/v3 Part-snapshot round-trip for panel geometry, per-edge banding, grain, material identity, dimensions and quantity.

## 29 Kasım 2026 07:45 TRT — DOM-245 VERIFIED

- **Base HEAD:** 2040fe9ec18a2c9c5defa150a5a2d6b48985a764 on dev/github-work.
- **Implementation commit:** [510d7a41c6c43296d45e9fa6e0040c9dea413fa0](https://github.com/Taylan789/MobilyaCAD/commit/510d7a41c6c43296d45e9fa6e0040c9dea413fa0) — test(domain): cover complete canonical Part snapshot fields.
- **Changed files:** domain/production/projectPartSnapshot.test.mjs, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Delivery:** Added a canonical Part snapshot regression covering nested panelGeometry/cutouts, per-edge edgeBandingByEdge catalog identity and explicit mm/m unit, grainDirection, materialId, mm dimensions, and quantity. JSON stringify/parse followed by validateProjectPartSnapshot restores the complete Part record. Mutating each covered field makes compareProjectPartSnapshots report changed.
- **Exact-SHA CI:** [#46226492690](https://github.com/Taylan789/MobilyaCAD/actions/runs/46226492690) SUCCESS.
- **Exact-SHA QA:** [#46226492660](https://github.com/Taylan789/MobilyaCAD/actions/runs/46226492660) SUCCESS — 524/524 frontend + 914/914 domain tests; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only dependency audit found 0 vulnerabilities.
- **Exact-SHA Pages:** [#46226492653](https://github.com/Taylan789/MobilyaCAD/actions/runs/46226492653) SUCCESS; deployment log confirms pages_build_version=510d7a41c6c43296d45e9fa6e0040c9dea413fa0 at https://taylan789.github.io/MobilyaCAD/.
- **Ownership:** Domain snapshot primitive test only. JSON v2/v3 envelope and CSV adapter round-trip remain specialist-owned INT-002. No frontend/**, adapter tests, benchmark/profiling files, workflow, secret/setting, helper-agent branch, or main changes.
- **Known limits:** This does not enable legacy JSON v1/CSV for panelGeometry or edgeBandingByEdge; those adapters must continue to fail closed. CNC/postprocessor and physical workshop validation are not claimed. Viewport p95/memory remain NOT MEASURED.
- **Parallel agents:** UI-owned INT-003 PR #206 remains draft. No agent/integration-performance-* branch was found; the integration/performance workflow job is disabled/skipped, so INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked.
- **AI Developer:** Run [#46204057797](https://github.com/Taylan789/MobilyaCAD/actions/runs/46204057797) failed due OpenRouter free-tier HTTP 429 (limit 50, remaining 0); reset is 30 November 2026 03:00 TRT. No stale-SHA rerun, paid fallback, secret or setting change.
- **Next:** DOM-246 — reconcile per-edge banding/material provenance against the same Part snapshot and material-consumption summary, preserving explicit units.


## 29 Kasım 2026 10:31 TRT — DOM-248 VERIFIED

- **Commit:** f2e4cf29535dc8e6fa0937813778179b13803b79 — https://github.com/Taylan789/MobilyaCAD/commit/f2e4cf29535dc8e6fa0937813778179b13803b79
- **Files:** domain/production/projectQuoteRevision.ts; domain/production/projectQuoteRevision.test.mjs; domain/production/projectEdgeBandingQuoteRevision.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md.
- **Behavior:** strict quote revisions block directional edge-band lines without edge-band catalog ID/unit provenance; legacy unmarked revisions remain readable. Real production reports cover price-source-only changes versus catalog-ID/mm/m identity changes in revision comparisons.
- **Automatic checks:** CI #46238782646 SUCCESS; QA #46238782663 SUCCESS — 529 frontend + 919 domain tests passed, DOM-248 tests #151/#152 passed, strict shared-domain TypeScript and production build passed, lint 36 warnings / 0 errors, production-only audit 0 vulnerabilities. Pages #46238782674 SUCCESS and deployed exact pages_build_version f2e4cf29535dc8e6fa0937813778179b13803b79 to https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** no adapter, frontend, CNC/postprocessor or physical workshop validation was added. Legacy records are readable but do not gain retroactive catalog provenance. Frontend bundle size warnings remain UI-agent owned.
- **Next:** DOM-249 — expand strict directional provenance validation for malformed/missing/mismatched resource metadata and Part ownership; INT-002/PERF-001 remain specialist-owned and unassigned.


## 29 Kasım 2026 12:28 TRT — DOM-249 VERIFIED

- **Base HEAD:** 1b980cbff99dbd3c1e830cec0faf6cccef3d646f on dev/github-work.
- **Implementation commit:** [e481469308d3c1c5b272f3a8de360ce8131db04d](https://github.com/Taylan789/MobilyaCAD/commit/e481469308d3c1c5b272f3a8de360ce8131db04d) — feat(domain): validate directional edge-band Part ownership.
- **Changed implementation files:** domain/production/projectQuoteRevision.ts; domain/production/projectQuoteRevision.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md.
- **Delivery:** Strict quote revisions now check that every directional edge-band source Part belongs to the same pricing snapshot's panel scope. Net-consumption uses the Part IDs from material consumption lines; stock-sheet-purchase uses validated stock-sheet group Part IDs. Valid subsets remain accepted; unknown/foreign Parts block with revision null. Legacy unmarked revisions remain readable.
- **Regression coverage:** DOM-249 tests #504–506 passed: net-consumption ownership + legacy compatibility; stock-sheet group ownership; wrong resource type, missing catalog ID, unit mismatch and direction mismatch.
- **Exact-SHA CI:** [#46247895828](https://github.com/Taylan789/MobilyaCAD/actions/runs/46247895828) SUCCESS.
- **Exact-SHA QA:** [#46247895769](https://github.com/Taylan789/MobilyaCAD/actions/runs/46247895769) SUCCESS — 532/532 frontend + 922/922 domain tests; DOM-249 regressions #504–506 passed; strict shared-domain TypeScript and production build passed; lint 36 warnings / 0 errors; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46247895899](https://github.com/Taylan789/MobilyaCAD/actions/runs/46247895899) SUCCESS; deploy log confirms pages_build_version=e481469308d3c1c5b272f3a8de360ce8131db04d at https://taylan789.github.io/MobilyaCAD/.
- **Ownership:** domain validation/tests and docs only. No frontend/**, JSON/CSV adapter, specialist-owned benchmark/profiling files, workflow, secret/setting, helper-agent branch or main changes. UI PR #320 and INT-003 PR #206 remain separate and untouched.
- **Known limits:** viewport p95/memory NOT MEASURED; legacy JSON v1/CSV adapter gaps remain fail-closed; no CNC/postprocessor or physical workshop validation is claimed.
- **AI Developer:** [#46228346765](https://github.com/Taylan789/MobilyaCAD/actions/runs/46228346765) remains failed on OpenRouter free-tier HTTP 429 (limit 50 / 0 remaining; reset 30 November 2026 03:00 TRT). No rerun, paid fallback, secret or setting change.
- **Parallel roles:** no agent/integration-performance-* branch was found; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- **Next:** DOM-250 — audit strict quote source identity collisions across catalog groups without changing explicit user prices, currencies or unit semantics.


## 29 Kasım 2026 13:30 TRT — DOM-250 VERIFIED

- **Final verified commit / branch HEAD:** 3c42033514e2543a08894577988db2482384332b on dev/github-work — https://github.com/Taylan789/MobilyaCAD/commit/3c42033514e2543a08894577988db2482384332b.
- **Commit trail:** 6ff7c471313be95d6ef3edab84ae247ca8fac42d added strict panel Part ownership across net-consumption material rows, sourceType/sourceId collision coverage, contract docs, roadmap and coordination. CI passed, but QA caught three existing tests relying on the stable duplicate-source diagnostic (DOM-060/092/132). 91a742e95ac259acc7bd9bd46ecb8eeecb451fdc restored the diagnostic unchanged; all 924 domain tests passed, but strict TypeScript caught sourceId typed unknown. 3c42033514e2543a08894577988db2482384332b narrowed the fallback through requireIdentifier and passed the full exact-SHA gate.
- **Changed files:** domain/production/projectQuoteRevision.ts; domain/production/projectQuoteRevision.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md. This progress entry is the post-verification record.
- **CI:** #46252479218 SUCCESS — frontend build and lint.
- **QA:** #46252479202 SUCCESS — 537/537 frontend + 924/924 domain tests; DOM-250 regressions #507/#508 passed; strict shared-domain TypeScript and production build passed; lint 36 warnings / 0 errors; production dependency audit 0 vulnerabilities.
- **Pages:** #46252479186 SUCCESS — deploy log confirms exact pages_build_version 3c42033514e2543a08894577988db2482384332b at https://taylan789.github.io/MobilyaCAD/.
- **Behavior:** Strict net-consumption quote revisions now reject a panel Part repeated across material cost rows/catalog groups; duplicate (sourceType, sourceId) remains blocked even if resourceId differs. Disjoint groups remain valid. Directional edge-band references remain allowed; stock-sheet group uniqueness is unchanged. Legacy revisions remain readable. Explicit quantity, m2 unit, unit price, TRY currency and input immutability are covered.
- **Known limits:** This does not validate supplier catalogue truth, actual material composition, CNC/postprocessor output or physical workshop safety. Viewport p95/memory remain NOT MEASURED. JSON/CSV adapter work remains specialist-owned; no integration-performance specialist branch/job was found.
- **Parallel work:** UI PR #289 and INT-003 PR #206 remain untouched. INT-002/PERF-001 remain specialist-owned; QA-003 remains blocked pending adapter evidence. No main, frontend, secret/setting or workflow changes.
- **Next task:** DOM-251 — reconcile sourceId/resourceId/Part ownership changes across consecutive quote revisions while keeping user-supplied prices, currency and units value-only.


## 29 Kasım 2026 14:19 TRT — DOM-251 VERIFIED

- **Base HEAD:** `a5c1c66228906663bc5e5001cf2f345d93304b5c` on `dev/github-work`.
- **Implementation commit:** [`aed08b22361a09da633073a1b1428e50729b0e60`](https://github.com/Taylan789/MobilyaCAD/commit/aed08b22361a09da633073a1b1428e50729b0e60) — `feat(domain): expose quote provenance field diffs`.
- **Changed files:** `domain/production/projectQuoteRevision.ts`; `domain/production/projectQuoteRevision.test.mjs`; `docs/production-domain-contract.md`; `AI_COORDINATION.md`; `PRODUCT_ROADMAP.md`.
- **Delivery:** `compareProjectQuoteRevisionSourceMaps` now exposes a deterministic, additive `changedFields` list for matched cost-line provenance changes. It distinguishes `sourceId`, `resourceId`, `sourcePartIds` and the remaining source-map metadata. Added/removed rows retain their existing shape; persisted history and comparison schema versions are unchanged.
- **Regression:** QA passed DOM-251 subtest **#509**. Two consecutive strict revisions change only source identity, catalog ID and Part ownership. The test confirms exact field names, unchanged quantity/unit/unit price/line total/TRY currency, zero monetary delta, immutable input history and the existing added/removed behavior of the monetary comparison.
- **CI:** [#46257055832](https://github.com/Taylan789/MobilyaCAD/actions/runs/46257055832) SUCCESS — frontend build, TypeScript and lint completed.
- **QA:** [#46257055728](https://github.com/Taylan789/MobilyaCAD/actions/runs/46257055728) SUCCESS — **537/537 frontend + 925/925 domain tests**; DOM-251 #509 passed; shared-domain TypeScript and production build passed; lint **36 warnings / 0 errors**; production dependency audit **0 vulnerabilities**.
- **Pages:** [#46257055784](https://github.com/Taylan789/MobilyaCAD/actions/runs/46257055784) SUCCESS — deployment log confirms exact `pages_build_version=aed08b22361a09da633073a1b1428e50729b0e60` at https://taylan789.github.io/MobilyaCAD/.
- **10/10 checklist delta:** Reliability/data integrity gains deterministic field-level source/catalog/Part provenance diffs with commercial values kept separate. CAD geometry, viewport, UX and performance were not changed; viewport p95/memory remain **NOT MEASURED**. CNC, supplier truth and physical workshop validation are not claimed.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark-owned files, secrets/settings, workflow definitions or `main` changes. UI-owned PRs #323, #289 and INT-003 PR #206 remain separate and untouched. No `agent/integration-performance-*` branch was found; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- **AI Developer:** latest known run [#46228346765](https://github.com/Taylan789/MobilyaCAD/actions/runs/46228346765) failed because OpenRouter free-model daily quota was exhausted (limit 50, remaining 0; reset **30 November 2026 03:00 TRT**). No rerun, paid fallback, secret or setting change was attempted.
- **Next:** DOM-252 — verify the field-level provenance diff after standalone quote-history JSON and project JSON v2 restore/append without changing the schema version.

## 29 Kasım 2026 15:44 TRT — DOM-252 VERIFIED

- **Base HEAD:** `5142b57c412cff8b38dc54934ca824bd92114982` on `dev/github-work`.
- **Implementation/test commit:** [`4231507d323e2af6fb1e59e0a0b8eb0beb671ff3`](https://github.com/Taylan789/MobilyaCAD/commit/4231507d323e2af6fb1e59e0a0b8eb0beb671ff3).
- **Changed files:** `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **Delivery:** DOM-251's derived field-level source-map diff now has persistence-path regression coverage: standalone quote-history v1 serialize/parse; import into an empty project JSON v2 envelope; JSON stringify/parse/read; immutable revision append; second stringify/parse/read; and a new revision-pair comparison. No persisted comparison copy or schema bump was introduced.
- **Regression:** QA passed DOM-252 subtest **#510**. The exact ordered `changedFields` list survives both history paths, project `formatVersion: 2` and history schema v1 remain unchanged, the source project is not mutated by append, and the monetary grand-total delta remains zero.
- **CI:** [#46264107329](https://github.com/Taylan789/MobilyaCAD/actions/runs/46264107329) SUCCESS — frontend build, TypeScript and lint workflow passed.
- **QA:** [#46264107314](https://github.com/Taylan789/MobilyaCAD/actions/runs/46264107314) SUCCESS — **541/541 frontend + 926/926 domain tests**; DOM-252 #510 passed; shared-domain strict TypeScript and production build passed; lint **36 warnings / 0 errors**; production-only dependency audit **0 vulnerabilities**. Full dependency tree still reports **4 moderate advisories**.
- **Pages:** [#46264107308](https://github.com/Taylan789/MobilyaCAD/actions/runs/46264107308) SUCCESS — deployment log confirms exact `pages_build_version=4231507d323e2af6fb1e59e0a0b8eb0beb671ff3` at https://taylan789.github.io/MobilyaCAD/.
- **10/10 checklist delta:** Reliability/data integrity gains verified persistence-path coverage for derived quote-provenance diffs. CAD geometry, UI/UX and viewport performance were not changed; viewport p95/memory remain **NOT MEASURED**. CNC, supplier truth and physical workshop validation are not claimed.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark-owned files, workflow definitions, secrets/settings or `main` changes. UI-owned PRs #289 and INT-003 PR #206 remain separate and untouched. No `agent/integration-performance-*` branch was found; specialist job was skipped, so INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- **AI Developer:** [run #46228346765](https://github.com/Taylan789/MobilyaCAD/actions/runs/46228346765) was inspected; OpenRouter free-model daily limit returned HTTP 429 (limit 50, remaining 0; reset **30 November 2026 03:00 TRT**). No rerun before reset, paid fallback, secret or setting change.
- **Known limits:** 36 existing lint warnings, the 4 moderate full-tree advisories and >500 kB bundle warning remain. JSON v1/CSV adapter gaps, viewport p95/memory and physical CNC/workshop validation are not resolved by this test-only domain slice.
- **Next:** DOM-253 — verify deterministic ordering for the full supported provenance-field set across strict and legacy revision pairs; keep commercial values in the monetary comparison API.


## 29 Kasım 2026 16:46 TRT — DOM-253 VERIFIED

- Base HEAD: 4b6ea9dc8e5f2fe9cb7723e28870c08d8f07f9fe on dev/github-work.
- Task: DOM-253 — verify the complete deterministic provenance-field ordering across all supported quote source rows and both mixed legacy/strict revision directions.
- Acceptance: all 19 supported changedFields keys are exercised; comparison rows sort by costLineId; strict → strict, legacy → strict and strict → legacy histories remain readable; source-type/category validation is not relaxed; commercial totals remain in the monetary API and the test fixture has zero grand-total/category delta.
- Changed files: domain/production/projectQuoteRevision.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md; AI_PROGRESS.md. No runtime source, frontend, adapter, benchmark, workflow or schema files changed.
- Regression: added DOM-253 covering material, labor tariff, directional edge-band, roll purchase, hardware BOM and quote-adjustment provenance. It verifies all 19 keys in the canonical order, stable cost-line ordering, immutable revision history and both mixed legacy/strict directions. sourceType transition is tested only with a legacy receiving revision.
- First implementation/test SHA f7dc6539: CI #46269207567 SUCCESS; QA #46269207568 FAILED only at the new DOM-253 coverage assertion after 926/927 domain tests; Pages #46269207624 correctly skipped deployment.
- Correction commit: [2c2a68ff](https://github.com/Taylan789/MobilyaCAD/commit/2c2a68ff4b5729466c23c44f9de886b418bbfb62). It uses a legacy v1 pricing snapshot without materialCostBasis for the legacy-only resourceType transition and a legacy labor row for the sourceType/tariffId transition; strict validation remains unchanged.
- Exact-SHA CI: [#46269407494](https://github.com/Taylan789/MobilyaCAD/actions/runs/46269407494) SUCCESS.
- Exact-SHA QA: [#46269407499](https://github.com/Taylan789/MobilyaCAD/actions/runs/46269407499) SUCCESS — 541/541 frontend + 927/927 domain; DOM-253 #511 passed; strict shared-domain TypeScript and production build passed; lint 36 warnings / 0 errors; production-only audit 0 vulnerabilities. Full install reports 4 moderate advisories.
- Exact-SHA Pages: [#46269407505](https://github.com/Taylan789/MobilyaCAD/actions/runs/46269407505) SUCCESS; deployment log confirms pages_build_version=2c2a68ff4b5729466c23c44f9de886b418bbfb62 at https://taylan789.github.io/MobilyaCAD/.
- Known limits: viewport p95/memory remain NOT MEASURED; JSON/CSV adapter round-trip remains specialist-owned; CNC/postprocessor, supplier truth and physical workshop validation are not covered. The latest AI Developer run remains failed on OpenRouter free-tier HTTP 429 and is not rerun before the documented quota reset.
- Next: DOM-254 — versioned standalone JSON serialize/parse for provenance-only comparison, separate from the monetary comparison file contract.


## 29 Kasım 2026 16:44 TRT — DOM-253 QA correction (VERIFIED)

- First implementation/test SHA f7dc6539: CI [#46269207567](https://github.com/Taylan789/MobilyaCAD/actions/runs/46269207567) SUCCESS; QA [#46269207568](https://github.com/Taylan789/MobilyaCAD/actions/runs/46269207568) FAILED only at DOM-253 test #511 after 926/927 domain tests passed; Pages [#46269207624](https://github.com/Taylan789/MobilyaCAD/actions/runs/46269207624) withheld deployment at the exact-SHA QA gate.
- Failure: the coverage assertion checked only strict fixture rows and omitted sourceType/resourceType transitions that were intended to be exercised by the mixed legacy/strict pair.
- Correction: use a legacy pricing-snapshot v1 target without materialCostBasis; change resourceType/resourceId/resourceUnit on its material row and sourceType/sourceId/tariffId on its labor row. The coverage assertion now includes both legacy transition rows. Strict category/source-type rules and all existing tests remain unchanged.
- Changed files: domain/production/projectQuoteRevision.test.mjs, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- Corrected implementation/test SHA 2c2a68ff is verified: CI #46269407494 SUCCESS; QA #46269407499 SUCCESS (541/541 frontend + 927/927 domain, DOM-253 #511, strict TypeScript, production build, lint 36 warnings/0 errors, production audit 0 vulnerabilities); Pages #46269407505 SUCCESS with exact pages_build_version 2c2a68ff4b5729466c23c44f9de886b418bbfb62.
- Documentation-only follow-up commit 3fcb30dc666643cf4a789c56c2ef3c9c7299f303 also passed CI #46269570930, QA #46269570806 and Pages #46269570858; Pages confirms exact deployed SHA 3fcb30dc666643cf4a789c56c2ef3c9c7299f303.


- **10/10 checklist delta:** reliability/data-integrity coverage now exercises all 19 quote provenance fields, stable cost-line ordering, immutable revision input and both mixed legacy/strict directions. CAD Core/UX unchanged; viewport p95/memory NOT MEASURED; adapter round-trip remains specialist-owned; CNC/machine/workshop verification remains human/producer validation.


## 29 Kasım 2026 17:35 TRT — DOM-254 IMPLEMENTED (exact-SHA verification pending)

- **Base HEAD:** 505f309523c7d76bc5defe91846efb657fe49d0f on dev/github-work.
- **Delivery:** Added domain/production/projectQuoteRevisionSourceMapComparisonFile.ts, a separate strict standalone JSON v1 contract for compareProjectQuoteRevisionSourceMaps. It stores provenance-only fields and excludes monetary totals, prices, quantity and unit values.
- **Validation:** Revision order, source-integrity marker, manifest availability, stock-sheet group snapshots, deterministic changedFields, sorted unique costLineIds, count reconciliation and 1 MiB UTF-8 limit are validated. Accessor-backed and unsafe JSON object/array shapes fail closed without getter execution.
- **Changed files:** domain/production/projectQuoteRevisionSourceMapComparisonFile.ts; domain/production/projectQuoteRevision.test.mjs; .github/workflows/qa-test.yml; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md; AI_PROGRESS.md.
- **Regression coverage:** DOM-254 round-trip, provenance/monetary separation, tampered changedFields order, count mismatch, unknown envelope field, unsupported version, malformed/oversized JSON and accessor no-getter execution.
- **Exact-SHA CI / QA / Pages:** correction commit 20efcffdce500dcd19461198780f70dd597cb58f verified — CI #46274643011 SUCCESS; QA #46274642994 SUCCESS (541/541 frontend + 929/929 domain; strict TypeScript/build; lint 36 warnings/0 errors; production audit 0 vulnerabilities); Pages #46274643008 SUCCESS with exact pages_build_version 20efcffdce500dcd19461198780f70dd597cb58f at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** Frontend and project-file adapter integration are unchanged; UI-owned INT-003 and specialist-owned INT-002/PERF-001 remain separate. No CNC, machine or physical workshop validation is claimed.
- **Next task:** DOM-255 — exercise mixed legacy/strict source-integrity markers and stock-sheet manifest availability transitions through provenance-only JSON v1 round-trip.


### DOM-254 QA correction — 29 Kasım 2026 17:45 TRT (revalidation pending)

- First implementation SHA: 897a4cf61c1408a50d3689472557ac66947a5737.
- Exact-SHA CI #46274474852 SUCCESS. QA #46274474859 ran all 929/929 domain tests successfully, then strict TypeScript reported two compile-only errors: resourceType lacked narrowing to the existing material/edge-banding union, and manifest change type literals widened to string.
- Correction: resourceType now accepts only the existing domain union; manifest added/removed rows preserve their literal union. No tests or validation were weakened.
- Pages #46274474856 created a build artifact but its exact-SHA CI/QA gate was still pending; no deployment is claimed.
- **Correction commit:** 20efcffdce500dcd19461198780f70dd597cb58f. Both compile-only TypeScript issues were corrected without changing the 929 passing domain tests or weakening validation. Exact-SHA CI/QA/Pages are successful as listed above.


## 29 Kasım 2026 17:47 TRT — DOM-254 VERIFIED

- **Implementation commit:** 897a4cf61c1408a50d3689472557ac66947a5737. Initial CI passed and 929/929 domain tests passed; strict TypeScript exposed two literal type errors, so the first Pages deployment gate correctly withheld the revision.
- **Correction commit:** 20efcffdce500dcd19461198780f70dd597cb58f. Exact-SHA CI [#46274643011](https://github.com/Taylan789/MobilyaCAD/actions/runs/46274643011) SUCCESS; QA [#46274642994](https://github.com/Taylan789/MobilyaCAD/actions/runs/46274642994) SUCCESS — 541/541 frontend + 929/929 domain; strict shared-domain TypeScript and production build passed; lint 36 warnings / 0 errors; production-only audit 0 vulnerabilities.
- **Test site:** Pages [#46274643008](https://github.com/Taylan789/MobilyaCAD/actions/runs/46274643008) SUCCESS; deployment log confirms exact pages_build_version 20efcffdce500dcd19461198780f70dd597cb58f at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** full dependency installation reports 4 moderate advisories; frontend bundle warning remains (>500 kB JS). No UI redesign, adapter round-trip, viewport p95/memory, CNC postprocessor or physical workshop verification is claimed.
- **Next:** DOM-255 — mixed legacy/strict source-integrity markers and stock-sheet manifest availability JSON round-trip.

## 29 Kasım 2026 18:39 TRT — DOM-255 IMPLEMENTED (exact-SHA verification pending)

- Base HEAD: ab66f777b8bbee2a2eefa9e376145636a993418b on dev/github-work.
- Task: DOM-255 — preserve mixed legacy/strict source-integrity markers and stock-sheet manifest availability through provenance-only comparison JSON v1.
- Acceptance: legacy null → strict 1 and strict 1 → legacy null round-trip; schema-v1 stock-sheet purchase basis without aggregate manifest versus schema-v2 explicit Part manifest; exact from-unavailable / to-unavailable status; unavailable Part counts/changes remain null; optional group sourceReference change survives.
- Changed files: domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. No runtime source, frontend, adapter/benchmark, workflow, secrets/settings or main files changed.
- Automated checks: exact-SHA CI/QA/Pages are pending; no test success or deployment is claimed yet. Current base HEAD ab66f777b8bbee2a2eefa9e376145636a993418b had CI [#46276669141](https://github.com/Taylan789/MobilyaCAD/actions/runs/46276669141), QA [#46276669066](https://github.com/Taylan789/MobilyaCAD/actions/runs/46276669066), and Pages [#46276669063](https://github.com/Taylan789/MobilyaCAD/actions/runs/46276669063) SUCCESS.
- Known limits: No UI adapter, project JSON v2 editor wiring, viewport p95/memory measurement, supplier verification, CNC postprocessor or physical workshop validation. Existing full-tree moderate dependency advisories, lint warnings and >500 kB bundle warning remain.
- AI Developer: run [#46271920418](https://github.com/Taylan789/MobilyaCAD/actions/runs/46271920418) log confirms OpenRouter free-model daily HTTP 429, limit 50 / remaining 0 / reset 30 November 2026 03:00 TRT. Not rerun before reset; no paid fallback or secrets/settings change.
- Parallel ownership: UI-owned PR #325 and INT-003 PR #206 untouched; no Integration/Performance specialist branch/job available (workflow job disabled); INT-002/PERF-001 remain specialist-owned.
- Next: DOM-256 — comparable schema-v2 manifest JSON v1 round-trip with added/removed Part IDs and count reconciliation.

### DOM-255 QA correction — 29 Kasım 2026 18:40 TRT

- First implementation commit: 9e024a2f50ae424cadb2a3e237171daf11d121be.
- CI #46280088609 SUCCESS. QA #46280088606 FAILED at DOM-255 test #514; the other 929 domain tests passed (930 total).
- Failure evidence: parseProjectQuoteRevisionSourceMapComparisonFile rejected a valid stock-sheet group ID with “Grup kimliği geçersiz kimlik.” Root cause was using the simple ID regex for a canonical JSON tuple group ID.
- Correction commit being prepared: accept only bounded material ID text, positive thickness at existing 0.1 mm precision, and exact JSON.stringify([materialId, normalizedThicknessTicks]) group identity; comparison-row group ID is bounded text and must equal its validated from/to snapshot IDs. Added a tampered-group-ID blocked assertion.
- Pages #46280088529 build job SUCCESS; exact-SHA QA gate pending, so no deployment is claimed.
- Next: commit the parser correction and rerun exact-SHA CI/QA/Pages.

## 29 Kasım 2026 18:48 TRT — DOM-255 VERIFIED

- **Implementation commit:** [9e024a2f50ae424cadb2a3e237171daf11d121be](https://github.com/Taylan789/MobilyaCAD/commit/9e024a2f50ae424cadb2a3e237171daf11d121be). First QA correctly caught the parser's simple-ID validation rejecting the canonical JSON tuple group ID; Pages was withheld by the exact-SHA QA gate.
- **Correction commit:** [d650bb1a2657166b443af34790055a7f31f4df36](https://github.com/Taylan789/MobilyaCAD/commit/d650bb1a2657166b443af34790055a7f31f4df36). It validates bounded material ID text, 0.1 mm thickness ticks, canonical JSON tuple identity, and comparison-row/snapshot identity equality. Added a tampered-group-ID blocked regression.
- **Changed files:** domain/production/projectQuoteRevisionSourceMapComparisonFile.ts; domain/production/projectQuoteRevision.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md; AI_PROGRESS.md.
- **Exact-SHA checks:** CI [#46280277505](https://github.com/Taylan789/MobilyaCAD/actions/runs/46280277505) SUCCESS; QA [#46280277504](https://github.com/Taylan789/MobilyaCAD/actions/runs/46280277504) SUCCESS — 545/545 unit + 930/930 domain tests, strict TypeScript, production build, lint 36 warnings/0 errors, production audit 0 vulnerabilities. Pages [#46280277448](https://github.com/Taylan789/MobilyaCAD/actions/runs/46280277448) SUCCESS; exact pages_build_version d650bb1a2657166b443af34790055a7f31f4df36 deployed to https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** No frontend integration, adapter/benchmark, viewport p95/memory, supplier authenticity, CNC postprocessor or physical workshop verification. Existing 36 lint warnings, 4 moderate full-tree dependency advisories and >500 kB bundle warning remain.
- **Next:** DOM-256 — comparable schema-v2 manifest provenance JSON v1 round-trip with deterministic added/removed Part IDs and count reconciliation.


## 29 Kasım 2026 19:12 TRT — DOM-256 VERIFIED (exact-SHA CI/QA/Pages passed)

- **Base HEAD:** a12eab1c8056ec333459de230eca191a87219704 on `dev/github-work`.
- **Implementation commit:** [6229e013a156f278cc09171c9338bd0ee9376fa4](https://github.com/Taylan789/MobilyaCAD/commit/6229e013a156f278cc09171c9338bd0ee9376fa4). **Verification record commit:** [c2000cde1ae4868568a0d9b6adc29b601363536f](https://github.com/Taylan789/MobilyaCAD/commit/c2000cde1ae4868568a0d9b6adc29b601363536f).
- **Delivery:** Added a comparable schema-v2 aggregate Part-manifest provenance JSON v1 regression. It checks deterministic removed/added Part IDs, from/to/added/removed/unchanged counts, an independent stock-sheet group provenance change, deterministic serialization and strict rejection of tampered counts/unsorted deltas.
- **Changed files:** domain/production/projectQuoteRevision.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md; AI_PROGRESS.md.
- **Automatic checks:** Exact-SHA CI [#46283004965](https://github.com/Taylan789/MobilyaCAD/actions/runs/46283004965) SUCCESS; QA [#46283004983](https://github.com/Taylan789/MobilyaCAD/actions/runs/46283004983) SUCCESS — 545/545 frontend + 931/931 domain tests, strict shared-domain TypeScript, production build, lint 36 warnings / 0 errors, production-only audit 0 vulnerabilities. Pages [#46283005032](https://github.com/Taylan789/MobilyaCAD/actions/runs/46283005032) SUCCESS; deployment log confirms exact pages_build_version=6229e013a156f278cc09171c9338bd0ee9376fa4 at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** No runtime calculation/schema change, frontend integration, adapter/benchmark measurement, supplier verification, CNC postprocessor or physical workshop validation. Existing lint warnings, dependency advisories and bundle-size warning remain.
- **Next:** DOM-257 — validate multi-group schema-v2 manifest Part movement across material/thickness groups without conflating aggregate manifest identity with group provenance.


## 29 Kasım 2026 20:17 TRT — DOM-257 VERIFIED

- Base HEAD: e531906a28cb20a863ad70a89f3a21fdac5339a8; implementation/test commit: [cf79b6a24aed2aee48b097ae7e778c51e71635d9](https://github.com/Taylan789/MobilyaCAD/commit/cf79b6a24aed2aee48b097ae7e778c51e71635d9) on dev/github-work.
- Delivery: The standalone provenance comparison JSON v1 parser now reconciles changed stock-sheet group Part membership with the schema-v2 aggregate manifest. A Part moved between material/thickness groups remains unchanged at project-manifest level; false add/remove deltas, omitted movement evidence and duplicate ownership fail closed.
- Changed files: domain/production/projectQuoteRevisionSourceMapComparisonFile.ts, domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- Regression acceptance: Two-group Part movement round-trip; aggregate counts remain 3/3 with zero added/removed; both group membership changes are deterministic; duplicate Part membership, missing destination-group evidence and a count-consistent forged aggregate delta are rejected.
- Exact-SHA automatic checks: CI [#46289284861](https://github.com/Taylan789/MobilyaCAD/actions/runs/46289284861) SUCCESS; QA [#46289284992](https://github.com/Taylan789/MobilyaCAD/actions/runs/46289284992) SUCCESS — 545/545 frontend + 932/932 domain tests, DOM-257 subtest #516 passed, strict shared-domain TypeScript, production build, lint 36 warnings / 0 errors, production-only audit 0 vulnerabilities. Full dependency installation still reports 4 moderate advisories.
- Parallel ownership: No frontend files, adapter/performance-owned files, helper-agent branches, workflow definitions, secrets/settings or main were changed. UI PR #328 and UI-owned INT-003 PR #206 remain separate; no integration-performance branch exists and its specialist workflow job was skipped.
- AI Developer: run #46271920418 was inspected; OpenRouter free-model daily limit returned HTTP 429 (50/50, remaining 0; reset 30 November 2026 03:00 TRT). It was not rerun before reset; no paid fallback or credential/setting change was made.
- Test site: Pages [#46289284855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46289284855) SUCCESS; deploy log confirms exact pages_build_version=cf79b6a24aed2aee48b097ae7e778c51e71635d9 at https://taylan789.github.io/MobilyaCAD/. This domain-only slice has no visible frontend redesign.
- Known limits: No price/currency inference, CNC/machine output, supplier verification or physical workshop validation is claimed. Existing lint warnings, full-tree dependency advisories and bundle-size warning remain; viewport p95/memory are NOT MEASURED.
- Next: DOM-258 — verify strict manifest reconciliation across added/removed stock-sheet groups and mixed legacy/unavailable manifest transitions.

## 29 Kasım 2026 21:02 TRT — DOM-258 IMPLEMENTED (exact-SHA verification pending)

- **Base HEAD:** `3e46da0082b5ea969041cfc1c23e4bcfe39929f6` on `dev/github-work`.
- **Implementation/test commit:** [4fe1212201628e0aee1f9faa4966a8e765f91ebe](https://github.com/Taylan789/MobilyaCAD/commit/4fe1212201628e0aee1f9faa4966a8e765f91ebe).
- **Coordination commit:** [ccebf9498fb9c39de0dc382747996bcfb6e7eb1b](https://github.com/Taylan789/MobilyaCAD/commit/ccebf9498fb9c39de0dc382747996bcfb6e7eb1b). **Domain contract documentation:** [e71323cba94db9f84f7730ff9950bbde57e78228](https://github.com/Taylan789/MobilyaCAD/commit/e71323cba94db9f84f7730ff9950bbde57e78228). **Roadmap update:** [f042e8bed61d20c103a8ed958b15a2b6f14d1dfd](https://github.com/Taylan789/MobilyaCAD/commit/f042e8bed61d20c103a8ed958b15a2b6f14d1dfd).
- **Delivery:** Added one domain regression matrix for added/removed stock-sheet group lifecycle across `both-unavailable`, `from-unavailable`, `to-unavailable` and `comparable` manifest states. A Part moved from a removed group into an added material/thickness group remains unchanged in the comparable project-wide manifest; only genuine added/removed Part IDs become aggregate deltas.
- **Acceptance covered:** canonical ordered group IDs; one changed, one added and one removed group; exact sourcePartIds/changedFields; manifest coverage versions; null counts/changes whenever either manifest is unavailable; serializer→parser deep round-trip; malformed added/removed group shapes blocked; forged aggregate Part delta blocked.
- **Changed files:** `domain/production/projectQuoteRevision.test.mjs`, `AI_COORDINATION.md`, `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md`. No runtime calculation/source, `frontend/**`, adapter/performance-owned file, workflow, secrets/settings, helper-agent branch or `main` file changed.
- **Automated checks:** exact-SHA CI/QA/Pages for the implementation and docs-updated HEAD have not been confirmed in the available Actions read view. Do not claim tests passed or deployment occurred. The latest verified domain baseline remains DOM-257 SHA `cf79b6a24aed2aee48b097ae7e778c51e71635d9`: CI [#46289284861](https://github.com/Taylan789/MobilyaCAD/actions/runs/46289284861), QA [#46289284992](https://github.com/Taylan789/MobilyaCAD/actions/runs/46289284992), Pages [#46289284855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46289284855) all SUCCESS; QA 545/545 frontend + 932/932 domain.
- **UI/CI context:** UI commit [3e46da0082b5ea969041cfc1c23e4bcfe39929f6](https://github.com/Taylan789/MobilyaCAD/commit/3e46da0082b5ea969041cfc1c23e4bcfe39929f6) has exact-head QA job [#46280594934](https://github.com/Taylan789/MobilyaCAD/actions/runs/46280594934) completed SUCCESS; push-CI status and Pages deployment for that newer UI head were not confirmed. The test site remains last verified on DOM-257 SHA at https://taylan789.github.io/MobilyaCAD/.
- **AI Developer:** run [#46271920418](https://github.com/Taylan789/MobilyaCAD/actions/runs/46271920418) was inspected and completed failed on OpenRouter free-tier HTTP 429 (limit 50, remaining 0; reset 30 November 2026 03:00 TRT). It was not rerun before reset; no paid fallback, credential or setting change.
- **Parallel ownership:** UI-owned PRs and INT-003 remain separate; no integration-performance specialist branch was found and its workflow job remains disabled. INT-002/PERF-001 remain specialist-owned; no adapter/benchmark files were changed. `main` was untouched.
- **Known limits:** This is a provenance contract/test slice, not a visible UI delivery or production calculation change. Existing lint warnings, full-tree moderate dependency advisories and >500 kB bundle advisory remain; viewport p95/memory are NOT MEASURED; supplier, CNC/machine and physical workshop validation are not claimed.
- **Next:** DOM-259 — assess whether `unchangedGroupCount` can be validated against full from/to group cardinalities without breaking existing schema-v1 comparison files; design a versioned contract if required. Keep INT-003 UI-owned and INT-002/PERF-001 specialist-owned.


## 29 Kasım 2026 22:35 TRT — DOM-259 VERIFIED (exact-SHA CI/QA/Pages passed)

- **Base HEAD:** `a707cefbc72601affc9dd165371364d47f4c12c5` on `dev/github-work`.
- **Delivery:** Added nested stock-sheet group provenance schema v2. New domain comparisons carry full `fromGroupCount` and `toGroupCount`; strict standalone JSON validation reconciles each against added/removed/changed/unchanged groups. The outer standalone provenance comparison envelope remains v1, and the previous nested v1 shape remains readable without pretending its unavailable cardinalities were validated.
- **Regression coverage:** A stable unchanged group is included beside changed/added/removed groups; v2 JSON round-trip, both cardinality equations, forged from/to/unchanged counts, unknown nested version and legacy v1 parsing are covered. Existing single-/multi-group expectations were updated.
- **Changed files:** `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevisionSourceMapComparisonFile.ts`, `domain/production/projectQuoteRevision.test.mjs`, `.github/workflows/qa-test.yml`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Implementation commit:** [75703b8817bc8315e99fe4b8eaeab4d63a3099e2](https://github.com/Taylan789/MobilyaCAD/commit/75703b8817bc8315e99fe4b8eaeab4d63a3099e2). **Test correction commit:** [c1b3e1e4234b4a4b6e751bf4d7a73b8fca700b83](https://github.com/Taylan789/MobilyaCAD/commit/c1b3e1e4234b4a4b6e751bf4d7a73b8fca700b83).
- **Automated checks:** final correction HEAD CI [#46302538873](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538873), QA [#46302538851](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538851) and Pages [#46302538833](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538833) all SUCCESS. QA: 557/557 frontend + 933/933 domain tests, strict shared-domain TypeScript including `projectQuoteRevisionSourceMapComparisonFile.ts`, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities. The first QA attempt exposed seven stale DOM-188–194 expectations; the follow-up updated those expected count objects without deleting or weakening tests. Pages build version exactly matches correction SHA c1b3e1e4234b4a4b6e751bf4d7a73b8fca700b83. The base HEAD's exact-SHA CI [#46298280412](https://github.com/Taylan789/MobilyaCAD/actions/runs/46298280412), QA [#46298280404](https://github.com/Taylan789/MobilyaCAD/actions/runs/46298280404) and Pages [#46298280425](https://github.com/Taylan789/MobilyaCAD/actions/runs/46298280425) succeeded (557/557 frontend + 933/933 domain tests; strict TypeScript; lint 36 warnings / 0 errors; production build; audit 0 vulnerabilities; exact Pages SHA deployed).
- **Test site:** Pages [#46302538833](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538833) SUCCESS; deploy log confirms exact `pages_build_version=c1b3e1e4234b4a4b6e751bf4d7a73b8fca700b83` at https://taylan789.github.io/MobilyaCAD/.
- **AI Developer:** run [#46271920418](https://github.com/Taylan789/MobilyaCAD/actions/runs/46271920418) failed on OpenRouter free-tier HTTP 429 (50/50, remaining 0; reset 30 November 2026 03:00 TRT). No rerun before reset, paid fallback, credential or setting change.
- **Parallel ownership:** no `frontend/**`, specialist adapter/benchmark, helper-agent branch, secrets/settings or `main` changes. The Integration/Performance workflow job remains disabled; no specialist branch was found, so INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked.
- **10/10 checklist delta:** reliability/data integrity gains explicit full group-cardinality reconciliation and a backward-compatible nested version contract. CAD geometry, frontend UX, adapter round-trip, viewport p95/memory and CNC/machine output did not change; p95/memory remain NOT MEASURED and physical workshop validation is not claimed.
- **Next:** DOM-260 — reconcile full group-level Part membership coverage without changing aggregate manifest semantics; keep UI-owned INT-003 and specialist-owned INT-002/PERF-001 isolated.


## 29 Kasım 2026 22:45 TRT — DOM-259 test expectation correction

- **Cause:** Exact-SHA QA exposed seven stale assertions in DOM-188 through DOM-194. The new domain API correctly adds `fromGroupCount` and `toGroupCount`; the legacy tests still deep-compared only the four previous counters.
- **Correction:** Updated all seven assertions with the fixture's actual one-group cardinalities. The test cases and validation strength remain intact.
- **Files:** `domain/production/projectQuoteRevision.test.mjs`, `AI_COORDINATION.md`, `AI_PROGRESS.md`.
- **Verification:** Correction commit [c1b3e1e4234b4a4b6e751bf4d7a73b8fca700b83](https://github.com/Taylan789/MobilyaCAD/commit/c1b3e1e4234b4a4b6e751bf4d7a73b8fca700b83) passed exact-SHA CI [#46302538873](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538873), QA [#46302538851](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538851) and Pages [#46302538833](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538833). QA passed 557 frontend + 933 domain tests; Pages deploy log matches the exact SHA.
- **Next:** Verify the corrected test suite and strict type-check, then confirm exact-SHA Pages deployment before marking DOM-259 VERIFIED.


## 29 Kasım 2026 22:50 TRT — DOM-259 VERIFIED

- **Verified HEAD:** `c1b3e1e4234b4a4b6e751bf4d7a73b8fca700b83`.
- **CI:** [#46302538873](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538873) SUCCESS.
- **QA:** [#46302538851](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538851) SUCCESS — 557/557 frontend + 933/933 domain tests; strict shared-domain TypeScript includes the new standalone provenance serializer; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- **Pages:** [#46302538833](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538833) SUCCESS; exact `pages_build_version` is `c1b3e1e4234b4a4b6e751bf4d7a73b8fca700b83` at https://taylan789.github.io/MobilyaCAD/.
- **Correction evidence:** the first QA run found seven stale DOM-188–194 count expectations; all were corrected. No tests were removed or weakened.
- **Known limits:** npm install still reports four moderate full-tree advisories; production-only audit is clean. Lint warnings remain 36. Viewport p95/memory NOT MEASURED; CNC and physical workshop validation are not claimed.
- **Next:** DOM-260 — reconcile full group-level Part membership coverage, including unchanged groups, while preserving aggregate manifest movement semantics.


## 29 Kasım 2026 23:47 TRT — DOM-260 IMPLEMENTED (exact-SHA verification pending)

- **Base HEAD:** `4b70f65aae5424fa507658c246860c56892321f8` on `dev/github-work`.
- **Implementation commit:** [`8d2500fb297b8be8d14469e2bc139feb848f446a`](https://github.com/Taylan789/MobilyaCAD/commit/8d2500fb297b8be8d14469e2bc139feb848f446a); **fixture correction commit:** [`3c89dec01dc4d0acb369125f9e38d41e2e631dd1`](https://github.com/Taylan789/MobilyaCAD/commit/3c89dec01dc4d0acb369125f9e38d41e2e631dd1).
- **Delivery:** New nested stock-sheet group provenance schema v3 emits deterministic snapshots for unchanged groups while retaining the existing added/removed/changed rows. The parser reconciles the complete per-side Part membership sets against comparable stock-sheet manifest Part counts and derives aggregate add/remove deltas from those complete sets.
- **Regression acceptance:** two sorted unchanged groups; all four manifest availability states; nested v1 and v2 compatibility; missing, unsorted and overlapping unchanged snapshots; incomplete Part coverage; full from/to group cardinality; and Part movement between groups without false aggregate add/remove.
- **Changed files:** `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevisionSourceMapComparisonFile.ts`, `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Exact-SHA verification:** implementation [8d2500fb](https://github.com/Taylan789/MobilyaCAD/commit/8d2500fb297b8be8d14469e2bc139feb848f446a) CI [#46309190538](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309190538) SUCCESS; its first QA run [#46309190631](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309190631) found one stale legacy fixture expectation (932/933) and correctly blocked deployment. After the test-only correction, correction HEAD [3c89dec0](https://github.com/Taylan789/MobilyaCAD/commit/3c89dec01dc4d0acb369125f9e38d41e2e631dd1) passed CI [#46309374854](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309374854), QA [#46309374877](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309374877) and Pages [#46309374924](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309374924). QA: 557/557 unit + 933/933 domain tests; shared-domain TypeScript and production build passed; lint 36 warnings/0 errors; production-only dependency audit 0 vulnerabilities. Pages deploy log confirms exact `pages_build_version=3c89dec01dc4d0acb369125f9e38d41e2e631dd1` and reports success at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** standalone comparison JSON remains capped at 1 MiB; very large provenance exports continue to fail closed. No frontend, adapter/performance-owned file, CNC postprocessor, price assumption, workflow, secret, setting, helper-agent branch or `main` change is included. Viewport p95/memory remain NOT MEASURED; physical CNC/workshop validation is not claimed.
- **Parallel roles:** UI-owned INT-003/PRs remain separate; no Integration/Performance specialist branch was found and its job remains skipped. INT-002/PERF-001 remain specialist-owned; QA-003 remains blocked on adapter evidence.
- **Next:** DOM-261 — cover empty/zero-Part groups and empty stock-sheet manifests under nested v3; keep INT-003, INT-002 and PERF-001 ownership boundaries intact.


## DOM-260 QA correction — 29 Kasım 2026 23:56 TRT

The first exact-SHA QA run identified one stale expectation in the nested-v1 compatibility fixture: after the regression fixture was expanded to two unchanged groups, the normalized legacy count still expected one. Updated that assertion to two in correction commit `3c89dec01dc4d0acb369125f9e38d41e2e631dd1`. The production code and all other tests were unchanged; no tests were removed or weakened. Correction HEAD CI [#46309374854](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309374854), QA [#46309374877](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309374877) and Pages [#46309374924](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309374924) all succeeded; Pages deployed that exact SHA.


## 29 Kasım 2026 23:59 TRT — DOM-260 exact-SHA verification completed

- **Verified branch HEAD:** `3c89dec01dc4d0acb369125f9e38d41e2e631dd1` on `dev/github-work`.
- **CI:** [#46309374854](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309374854) SUCCESS.
- **QA:** [#46309374877](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309374877) SUCCESS — 557/557 unit tests and 933/933 shared-domain tests; shared-domain type-check and production build passed; lint 36 warnings / 0 errors; production-only dependency audit 0 vulnerabilities.
- **Test site:** [Pages run #46309374924](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309374924) SUCCESS; deployment log confirms `pages_build_version=3c89dec01dc4d0acb369125f9e38d41e2e631dd1` at https://taylan789.github.io/MobilyaCAD/.
- **AI Developer:** run [#46271920418](https://github.com/Taylan789/MobilyaCAD/actions/runs/46271920418) failed on OpenRouter free-model daily limit (HTTP 429; remaining 0; reset 30 Kasım 2026 03:00 TRT). No rerun was attempted before reset; no active AI Developer run remains.
- **Parallel ownership:** UI-owned [PR #332](https://github.com/Taylan789/MobilyaCAD/pull/332) remains open/unmerged; its CI [#46306186836](https://github.com/Taylan789/MobilyaCAD/actions/runs/46306186836) and QA [#46306191612](https://github.com/Taylan789/MobilyaCAD/actions/runs/46306191612) succeeded, but its frontend changes are not in the test deployment. No Integration/Performance specialist branch was found; PERF-001/INT-002 ownership remains reserved.
- **Next:** DOM-261 — validate empty/zero-Part groups and empty stock-sheet manifests under nested v3.

## 30 Kasım 2026 00:28 TRT — DOM-261 VERIFIED

- **Base HEAD:** `d3ebcf1024b13243f80b3c6c4703e7668a5547b5` on `dev/github-work`.
- **Implementation commit:** [e585e0d93fcb59055de1db1d73f21336f53f52d0](https://github.com/Taylan789/MobilyaCAD/commit/e585e0d93fcb59055de1db1d73f21336f53f52d0). **Test-fixture correction:** [07be03ba224abffbb73d8728cc226ad6488834e2](https://github.com/Taylan789/MobilyaCAD/commit/07be03ba224abffbb73d8728cc226ad6488834e2).
- **Delivery:** Stock-sheet purchase groups now accept an empty Part-membership list without weakening non-empty checks for other identifier collections. Nested v3 comparisons preserve empty added/changed/unchanged groups and explicit zero-group/zero-Part manifests. Standalone JSON v1 serialization/import round-trips these states; a forged non-zero manifest count without matching group Part evidence remains blocked.
- **Changed files:** `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. The correction commit changed only `domain/production/projectQuoteRevision.test.mjs` and `AI_COORDINATION.md`.
- **Initial QA finding:** The first test fixture explicitly supplied `sourceIntegrityVersion: null`, which the public revision-input contract rejects. The correction removes the field to exercise the legacy marker-absent path. The original QA result was 557/557 frontend + 933/934 domain (one fixture setup failure); no production assertion was weakened or removed.
- **Exact correction-HEAD verification:** CI [#46312101321](https://github.com/Taylan789/MobilyaCAD/actions/runs/46312101321) SUCCESS; QA [#46312101405](https://github.com/Taylan789/MobilyaCAD/actions/runs/46312101405) SUCCESS — 557/557 frontend + 934/934 domain, strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only dependency audit 0 vulnerabilities. Pages [#46312101400](https://github.com/Taylan789/MobilyaCAD/actions/runs/46312101400) SUCCESS; deploy log confirms exact `pages_build_version=07be03ba224abffbb73d8728cc226ad6488834e2` at https://taylan789.github.io/MobilyaCAD/.
- **Documentation follow-up HEAD:** [4efb054cea51b41d704e603d4ff98810db95ab6b](https://github.com/Taylan789/MobilyaCAD/commit/4efb054cea51b41d704e603d4ff98810db95ab6b) passed CI [#46312301347](https://github.com/Taylan789/MobilyaCAD/actions/runs/46312301347), QA [#46312301318](https://github.com/Taylan789/MobilyaCAD/actions/runs/46312301318) and Pages [#46312301319](https://github.com/Taylan789/MobilyaCAD/actions/runs/46312301319); the Pages log confirms that exact documentation HEAD is deployed.
- **Known limits:** 36 existing lint warnings and the >500 kB bundle advisory remain. Viewport p95/memory are NOT MEASURED. No CNC, machine-standard or physical workshop validation is claimed.
- **Parallel ownership:** No frontend/**, adapter/benchmark, workflow, secrets/settings, helper-agent branch or `main` changes. No Integration/Performance specialist branch was found and its workflow job remains skipped; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence. UI-owned PRs remain separate and unmerged.
- **Next:** DOM-262 — validate empty/zero-Part groups across legacy and one-sided manifest-availability states without inferring Part deltas; keep INT-003, INT-002 and PERF-001 ownership boundaries intact.

## 30 Kasım 2026 01:08 TRT — DOM-262 VERIFIED

- **Base HEAD:** 3a05067de37e0b7d0a9eca5dc9480d372a2e8bee on dev/github-work.
- **Implementation/test commit:** [85f8e720a5d96264101145a53459d567e62f21a8](https://github.com/Taylan789/MobilyaCAD/commit/85f8e720a5d96264101145a53459d567e62f21a8).
- **Delivery:** Added a regression matrix for legacy snapshots without materialCostBasis, legacy stock-sheet schema v1, and one-sided schema-v2 aggregate manifest availability in both directions. Zero-Part group membership remains valid group-level provenance without creating aggregate Part deltas.
- **Changed files:** domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Exact-SHA CI:** [#46316478934](https://github.com/Taylan789/MobilyaCAD/actions/runs/46316478934) SUCCESS.
- **Exact-SHA QA:** [#46316479113](https://github.com/Taylan789/MobilyaCAD/actions/runs/46316479113) SUCCESS — 557/557 frontend + 935/935 domain tests; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46316478958](https://github.com/Taylan789/MobilyaCAD/actions/runs/46316478958) SUCCESS; deploy log confirms pages_build_version=85f8e720a5d96264101145a53459d567e62f21a8 at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** This was a domain regression/contract slice, not a runtime pricing, material-consumption, CAD geometry, frontend, adapter or CNC feature. Existing lint warnings and the >500 kB bundle advisory remain; viewport p95/memory are NOT MEASURED; machine/workshop validation is not claimed.
- **AI Developer:** run [#46314083005](https://github.com/Taylan789/MobilyaCAD/actions/runs/46314083005) failed before product work on OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 30 November 2026 03:00 TRT). It was not rerun before the reset; no paid fallback or credential/settings change was made.
- **Parallel ownership:** UI-owned PRs remain separate; no agent/integration-performance-* branch was found and the specialist job remains disabled. INT-002/PERF-001 remain specialist-owned; QA-003 remains blocked on adapter evidence.
- **Next:** DOM-263 — verify zero-Part stock-sheet group sheet-count and cost revisions independently of aggregate Part manifest coverage.

## 30 Kasım 2026 02:24 TRT — DOM-263 VERIFIED

- **Base HEAD:** 85f8e720a5d96264101145a53459d567e62f21a8 on dev/github-work.
- **Delivery:** Added a domain regression for user-entered stock-sheet group sheet-count and unit-price changes when sourcePartIds is empty. The comparison still exposes group-level sheetCount, pricePerSheetMinor and derived stockSheetCostMinor changes independently from aggregate Part-manifest coverage.
- **Acceptance coverage:** both-unavailable, from-unavailable and to-unavailable manifest states; positive and negative sheet-count/cost deltas; material-category and grand-total reconciliation; zero Part counts; no invented Part changes; immutable input history.
- **Changed files:** domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Implementation commit:** [00b605cb8972fc49d47cc35c01c7fc9541cf0a0a](https://github.com/Taylan789/MobilyaCAD/commit/00b605cb8972fc49d47cc35c01c7fc9541cf0a0a).
- **Exact-SHA CI:** [#46323546330](https://github.com/Taylan789/MobilyaCAD/actions/runs/46323546330) SUCCESS.
- **Exact-SHA QA:** [#46323546404](https://github.com/Taylan789/MobilyaCAD/actions/runs/46323546404) SUCCESS — 557/557 frontend + 936/936 domain tests; DOM-263 passed as subtest #520; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46323546394](https://github.com/Taylan789/MobilyaCAD/actions/runs/46323546394) SUCCESS; deploy log confirms pages_build_version=00b605cb8972fc49d47cc35c01c7fc9541cf0a0a at https://taylan789.github.io/MobilyaCAD/.
- **Verification follow-up:** this documentation commit records the implementation SHA and exact Actions evidence; its own SHA and Actions are tracked by the next automation pass.
- **Known limits:** Test/contract coverage only; no runtime pricing algorithm, supplier data, frontend, adapter, geometry, nesting, CNC or machine output changed. No prices or sheet quantities are recommended. Viewport p95/memory remain NOT MEASURED; physical workshop validation remains human-only.
- **Parallel ownership:** No frontend/**, adapter/benchmark-owned, workflow, secret/setting, helper-agent branch or main files changed. UI-owned INT-003 remains separate; INT-002/PERF-001 remain specialist-owned.
- **Next:** DOM-264 — round-trip zero-Part group cost/sheet-count revisions through quote-history append and standalone comparison JSON without changing manifest availability or Part-delta semantics.


## 30 Kasım 2026 03:39 TRT — DOM-264 IMPLEMENTED; EXACT-SHA VERIFICATION PENDING

- **Base HEAD:** 81ba800bd76e0e3babee4995a9b6dc6ed4f5a7a8 on dev/github-work.
- **Visible test-site baseline:** UI-owned viewport-toolbar and material-thickness responsive improvements are present at this HEAD; CI, QA and Pages deployment completed successfully. This domain commit does not touch frontend files.
- **Delivery:** Quote-history append now has an end-to-end regression for zero-Part stock-sheet groups across both-unavailable, from-unavailable and to-unavailable aggregate manifest states. The resulting monetary comparison retains group-level sheet count, per-sheet price, derived cost, currency/source reference and zero Part membership.
- **Standalone export:** Monetary comparison JSON v4 carries the nested stock-sheet group comparison. Strict parsing checks canonical group identity, normalized thickness key, empty/sorted Part lists, sheet-count × unit-price arithmetic, changed fields, group/Part counts, manifest coverage, and group/category/grand-total reconciliation. Existing JSON v1-v3 remain supported; v4 rejects tampered group costs.
- **Changed files:** domain/production/projectQuoteRevisionComparisonFile.ts, domain/production/projectQuoteRevision.test.mjs, domain/production/projectQuoteRevisionComparisonFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Implementation commit:** this delivery commit; exact SHA and Actions run IDs will be recorded in the verification follow-up.
- **Automatic verification:** CI, QA Test and Pages are expected to trigger from this push. No result is claimed until the exact-HEAD Actions runs complete.
- **Known limits:** No frontend or CSV adapter change; no new price defaults, nesting/CNC/machine output or physical workshop validation. Existing lint warnings and unmeasured viewport p95/memory remain separate checklist gaps.
- **Parallel ownership:** No frontend/**, adapter/benchmark-owned files, workflow/secrets/settings, helper-agent branch or main changes. Integration/Performance job remains disabled and no specialist branch is assigned; UI-owned PRs remain separate.
- **AI Developer:** the prior free-model HTTP 429 run is stale relative to this HEAD; a failed-job rerun will be attempted only after this commit and exact-SHA checks, using the workflow's explicit dev/github-work checkout.
- **Next:** DOM-265 — persist zero-Part stock-sheet quote revisions through the project-file append/save/reopen path without losing the nested comparison or manifest availability.


## 30 Kasım 2026 03:41 TRT — DOM-264 QA CORRECTION; RERUN PENDING

- **First implementation:** 9e3cf4159cc0fb324eb4adf31528ef05941289c6 on dev/github-work.
- **Observed exact-SHA checks:** MobilyaCAD CI succeeded (run 46330259353). QA Test failed only in shared domain tests (run 46330259235): the new fixture set emptyBase=true, which deliberately removes every quote cost line; append correctly rejected that invalid quote. The same run also caught a legacy error-message compatibility assertion.
- **Correction:** DOM-264 fixture now retains valid non-panel quote cost lines while its stock-sheet group has an empty sourcePartIds list; explicit assertions guard both conditions. Comparisons without nested stock-sheet data retain their previous diagnostic wording. Existing tests were not weakened.
- **Pages:** site artifact build succeeded, but the exact-SHA CI/QA gate did not deploy 9e3cf; the last confirmed deployment remains the UI baseline at 81ba800bd76e0e3babee4995a9b6dc6ed4f5a7a8.
- **Changed files in this correction:** domain/production/projectQuoteRevisionComparisonFile.ts, domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md.
- **Next verification:** new commit's CI, QA (shared tests, domain type-check, lint, production build, dependency audit) and Pages deployment. No success is claimed before the exact-SHA runs finish.


## 30 Kasım 2026 03:42 TRT — DOM-264 FIXTURE ISOLATION; RERUN PENDING

- **Correction commit under review:** f74ac4a9cc8deee2bc1978b56456356255afda9d.
- **Exact-SHA checks:** CI succeeded (run 46330424601). Unit tests passed. DOM-264 itself passed, but shared domain tests failed because four DOM-264-only non-empty quote assertions were inserted into the earlier DOM-263 compare-only test (run 46330424598).
- **Fix in this follow-up:** remove those four assertions from DOM-263 and place them only in DOM-264. DOM-263's original empty-base fixture remains unchanged; DOM-264 retains valid non-panel quote lines and explicitly proves the stock-sheet Part list is empty. No tests are removed or weakened.
- **Pages:** build artifact succeeded, but deployment remains gated on QA; the last confirmed live test-site SHA remains 81ba800bd76e0e3babee4995a9b6dc6ed4f5a7a8.
- **Next:** rerun exact-SHA CI/QA, then confirm Pages deployment before reporting the domain slice live.


## 30 Kasım 2026 03:44 TRT — DOM-264 TYPE-CHECK FIX; RERUN PENDING

- **Correction commit under review:** cd30ee8eaddb44d8bbde4ac1ba8c8450d835744b.
- **Exact-SHA checks:** CI passed (run 46330557040); QA unit tests and shared domain tests passed, including DOM-263 and DOM-264. QA then failed at strict domain type-check (run 46330556984): TypeScript widened the manifest change entry discriminator to string when constructing the returned array.
- **Fix in this follow-up:** explicitly type the parsed manifest changes array and bind the validated discriminator to a local const narrowed to added/removed before constructing each item. No runtime acceptance rule is relaxed.
- **Pages:** artifact build is ready but deployment is gated on QA; last confirmed live test-site SHA remains 81ba800bd76e0e3babee4995a9b6dc6ed4f5a7a8.
- **Next:** rerun CI/QA including type-check, lint, production build and audit; then verify the exact-SHA Pages deployment.


## 30 Kasım 2026 03:46 TRT — DOM-264 VERIFIED AND DEPLOYED

- **Final implementation SHA:** f267812cf564471ada2765bbd4c6b78fb91d358d on dev/github-work ([commit](https://github.com/Taylan789/MobilyaCAD/commit/f267812cf564471ada2765bbd4c6b78fb91d358d)).
- **Delivery:** zero-Part stock-sheet purchase group changes survive quote-history append and standalone monetary comparison JSON v4. The nested comparison retains sheet quantity, per-sheet price, derived group cost, currency/source reference, manifest availability and zero Part counts/changes. JSON v1-v3 compatibility remains; v4 rejects inconsistent group arithmetic and tampered costs.
- **Changed files across the DOM-264 implementation/fix slice:** domain/production/projectQuoteRevisionComparisonFile.ts, domain/production/projectQuoteRevision.test.mjs, domain/production/projectQuoteRevisionComparisonFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md. No frontend/** or adapter/performance-owned files changed.
- **Exact-SHA CI:** success — [run 46330685291](https://github.com/Taylan789/MobilyaCAD/actions/runs/46330685291); frontend production build and lint passed.
- **Exact-SHA QA:** success — [run 46330685276](https://github.com/Taylan789/MobilyaCAD/actions/runs/46330685276); project structure, unit tests, shared domain tests (including DOM-263/DOM-264), shared domain type-check, lint, TypeScript/production build and production dependency audit all passed.
- **Test-site deployment:** success — [Pages run 46330685372](https://github.com/Taylan789/MobilyaCAD/actions/runs/46330685372). The test site https://taylan789.github.io/MobilyaCAD/ is deployed from this exact SHA. UI-owned responsive viewport-toolbar/material-thickness changes are included in the deployed baseline.
- **Known limits:** no CSV adapter geometry/quantity proof, nesting/CNC postprocessor, machine-specific output or physical workshop validation. Viewport p95 and memory remain NOT MEASURED. Do not treat the domain slice as CNC-ready.
- **Parallel roles:** UI-owned PR work stays separate; Integration/Performance specialist branch/job is not active or assigned in the repository. No PR from another agent was merged by this role.
- **AI Developer:** previous run 46314083005 failed only because OpenRouter free-model daily quota returned HTTP 429; reset time has passed. Rerun will be attempted after this documentation update and its deployment gate.
- **Next:** DOM-265 — preserve zero-Part stock-sheet group quote revisions through project JSON v2 append/save/reopen/restore, then add round-trip tests for the nested comparison and manifest availability.


## 30 Kasım 2026 04:26 TRT — DOM-265 VERIFIED AND DEPLOYED

- **Base HEAD:** `11adc9db0075ddc033d94bf3221b61e55c6c650b` on `dev/github-work`.
- **Initial implementation attempt:** [`f98e2bf6477e852ff18db68678e2496283a21ae6`](https://github.com/Taylan789/MobilyaCAD/commit/f98e2bf6477e852ff18db68678e2496283a21ae6). CI [#46334343160](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334343160) passed; QA [#46334343140](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334343140) correctly caught one new assertion mismatch (937/938 domain tests passed): the fixture changed `sourceReference` as well as sheet count and unit price. The domain correctly included that provenance change in `changedFields`. Pages [#46334343167](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334343167) built the artifact but withheld deployment because QA failed.
- **Corrected implementation:** [`56f4a5a00bc0bf02b9c3a20a8e322fd597cc6165`](https://github.com/Taylan789/MobilyaCAD/commit/56f4a5a00bc0bf02b9c3a20a8e322fd597cc6165). All revisions now retain the same operator source reference, so the test isolates only sheet count, per-sheet price and derived group-cost changes; the reference is still asserted after save/reopen.
- **Delivery:** two zero-Part stock-sheet revisions are appended to a project JSON v2 envelope, JSON-stringified, parsed and restored. Empty schema-v2 aggregate manifests remain comparable with zero Part counts/changes; group-level price/quantity deltas remain intact. A third revision can be appended after restore and survives a second save/reopen.
- **Changed files:** `domain/production/projectQuoteRevisionProjectFileJsonRoundTrip.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. No runtime calculation, frontend, adapter/benchmark, workflow, secret/setting, helper-agent branch or `main` file changed.
- **Exact-SHA CI:** [#46334512370](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334512370) SUCCESS.
- **Exact-SHA QA:** [#46334512274](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334512274) SUCCESS — 563/563 unit tests + 938/938 domain tests; DOM-265 subtest #618 passed; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only dependency audit (0 vulnerabilities) passed.
- **Test-site deployment:** [Pages #46334512334](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334512334) SUCCESS; log confirms `pages_build_version=56f4a5a00bc0bf02b9c3a20a8e322fd597cc6165` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** this is project-file quote-history persistence coverage, not a new runtime pricing algorithm or visible UI change. CSV adapter geometry/quantity round-trip, viewport p95/memory, nesting/CNC machine output and physical workshop validation remain unverified; p95/memory are NOT MEASURED and machine/workshop acceptance requires operator/manufacturer validation.
- **Parallel ownership:** no frontend/**, specialist-owned adapter/benchmark files, helper-agent branch or other agent PR was changed or merged. No Integration/Performance specialist branch/job was active; its workflow job remains disabled. UI-owned INT-003 stays separate; INT-002/PERF-001 stay specialist-owned.
- **AI Developer:** run [#46331408695](https://github.com/Taylan789/MobilyaCAD/actions/runs/46331408695) failed because OpenRouter free-model daily quota returned HTTP 429 (50/50 requests; reset 1 December 2026 03:00 TRT). No rerun before reset, paid fallback or credential/settings change.
- **Next:** DOM-266 — round-trip zero-Part quote history through standalone history JSON export/import, empty project-v2 restore and a subsequent append.


## 30 Kasım 2026 05:45 TRT — DOM-266 VERIFIED AND DEPLOYED

- **Base HEAD:** `42566654d3e996431ee11e184836d348f23f6a50` on `dev/github-work`; this included the separately owned UI PR #339 merge. No UI files were changed in this domain slice.
- **Implementation commit:** [`584cd0426577e6e6390c172c8d20f85ed191e45c`](https://github.com/Taylan789/MobilyaCAD/commit/584cd0426577e6e6390c172c8d20f85ed191e45c).
- **Delivery:** added DOM-266 regression coverage for two zero-Part stock-sheet quote revisions serialized through standalone history JSON v1, parsed and imported into an empty matching project v2, JSON-stringified/reopened, and appended with a third revision. The test checks that zero Part counts/deltas remain zero, group cost delta is correct, and group identity, quantity, unit price, currency and operator source reference survive. A tampered group cost is rejected by parse and import without mutating the target project.
- **Changed source/test file:** `domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs`. Existing runtime serializer/import APIs and file schema were not changed; this closes the missing zero-Part standalone import coverage rather than introducing a duplicate implementation.
- **Exact-SHA CI:** [#46342594203](https://github.com/Taylan789/MobilyaCAD/actions/runs/46342594203) SUCCESS.
- **Exact-SHA QA:** [#46342594064](https://github.com/Taylan789/MobilyaCAD/actions/runs/46342594064) SUCCESS — 566/566 unit tests + 939/939 shared domain tests; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only dependency audit (0 vulnerabilities) passed.
- **Test-site deployment:** [Pages #46342594130](https://github.com/Taylan789/MobilyaCAD/actions/runs/46342594130) SUCCESS; deploy log confirms `pages_build_version=584cd0426577e6e6390c172c8d20f85ed191e45c` at https://taylan789.github.io/MobilyaCAD/.
- **10/10 checklist delta:** reliability/data integrity and project import/export now have zero-Part standalone history round-trip, matching-project restore, subsequent append and tamper-rejection coverage. CAD geometry, visible UI, CSV adapter round-trip and viewport performance did not change; p95/memory remain NOT MEASURED.
- **Known limits:** no runtime pricing algorithm, supplier catalogue defaults, nesting/CNC output, machine-specific postprocessor or physical workshop validation was added. Physical machine/workshop acceptance remains an operator/manufacturer gate.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark-owned files, workflow, secrets/settings, helper-agent branch or `main` changed. UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft/unmerged. No `agent/integration-performance-*` branch exists and the specialist job was skipped; INT-002/PERF-001 remain specialist-owned, QA-003 remains blocked on adapter evidence.
- **AI Developer:** run [#46331408695](https://github.com/Taylan789/MobilyaCAD/actions/runs/46331408695) failed due OpenRouter free-model daily quota HTTP 429 (50/50 requests; reset 1 December 2026 03:00 TRT). No rerun before reset, paid fallback or credential/settings change.
- **Next:** DOM-267 — verify deterministic standalone export/import and project-v2 restore for multiple zero-Part stock-sheet groups, including independent group costs and aggregate material-total reconciliation.

 

## 30 Kasım 2026 06:20 TRT — DOM-267 VERIFIED AND DEPLOYED

- **Base HEAD:** c08fe9e992a07d2a9e11a1b8e9d3eb8359dbaf56 on dev/github-work; CI, QA and Pages were complete before the implementation began, and no AI Developer/QA job was active.
- **Implementation commit:** [2dd4d803b83ac332191b935a55608a67d0bde81d](https://github.com/Taylan789/MobilyaCAD/commit/2dd4d803b83ac332191b935a55608a67d0bde81d).
- **Delivery:** added a two-revision, two-group zero-Part regression through project-v2 append, standalone history JSON v1 export/parse, import into an empty matching project, project JSON save/reopen, and deterministic re-export. The test checks group order, individual sheet-count × unit-price arithmetic, aggregate panel/material/category/grand-total reconciliation, stable per-group changes and zero Part deltas.
- **Changed files:** domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Exact-SHA CI:** [#46346896291](https://github.com/Taylan789/MobilyaCAD/actions/runs/46346896291) SUCCESS.
- **Exact-SHA QA:** [#46346896287](https://github.com/Taylan789/MobilyaCAD/actions/runs/46346896287) SUCCESS — 569/569 unit tests + 940/940 shared-domain tests; DOM-267 subtest #634 passed; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only dependency audit 0 vulnerabilities.
- **Test-site deployment:** [Pages #46346896272](https://github.com/Taylan789/MobilyaCAD/actions/runs/46346896272) SUCCESS; deploy log confirms pages_build_version=2dd4d803b83ac332191b935a55608a67d0bde81d at https://taylan789.github.io/MobilyaCAD/.
- **10/10 checklist delta:** reliability/data integrity and project import/export now automatically cover multiple zero-Part groups, deterministic canonical ordering, standalone history import into project v2, save/reopen, byte-identical re-export, per-group cost arithmetic and aggregate reconciliation. CAD geometry/transform, visible UI, CSV adapter geometry/quantity and viewport performance did not change; p95/memory remain NOT MEASURED.
- **Known limits:** this is domain regression coverage, not a new pricing algorithm or visible UI change. No catalogue prices, supplier data, sheet yield, nesting/CNC standard or machine output is inferred. QA install still reports 4 moderate full-tree dependency advisories; the production-only audit is clean. Existing 36 lint warnings and the >500 kB frontend bundle warning remain.
- **Parallel ownership:** no frontend/**, adapter/benchmark-owned files, helper-agent branch, workflow, secrets/settings or main changed. UI-owned PR #335 remains separate and untouched. No agent/integration-performance-* branch exists and its workflow job was skipped, so INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- **AI Developer:** run [#46344157162](https://github.com/Taylan789/MobilyaCAD/actions/runs/46344157162) failed on OpenRouter free-model daily quota HTTP 429 (50/50 requests; reset 1 December 2026 03:00 TRT). No rerun before reset, paid fallback or credential/settings change.
- **Next:** DOM-268 — verify multi-group unchanged/changed/added/removed transitions with deterministic ordering, zero-Part manifest reconciliation and no inferred Part movement.


## 30 Kasım 2026 07:27 TRT — DOM-268 VERIFIED AND DEPLOYED

- **Base HEAD:** 4239d15f66c2805fb20e5faeda553cf077f271d0 on dev/github-work; base CI [#46347146143](https://github.com/Taylan789/MobilyaCAD/actions/runs/46347146143), QA [#46347146140](https://github.com/Taylan789/MobilyaCAD/actions/runs/46347146140) and Pages [#46347146172](https://github.com/Taylan789/MobilyaCAD/actions/runs/46347146172) were successful before the change.
- **Implementation commit:** [2959e6736d0bdd674d0193548a2e9e2c39bc9712](https://github.com/Taylan789/MobilyaCAD/commit/2959e6736d0bdd674d0193548a2e9e2c39bc9712).
- **Delivery:** one domain regression covers unchanged, changed, added and removed stock-sheet groups in one two-revision comparison after project-v2 append and JSON save/reopen.
- **Coverage:** canonical group IDs and deterministic order; unchanged group counted but omitted from groupChanges; stable changedFields order; added/removed null-side snapshots and empty field diffs; schema-v2 aggregate manifest comparable with zero Part counts/changes; per-group sheetCount × unit-price arithmetic and group/panel/material/grand-total delta reconciliation.
- **Changed files:** domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Exact-SHA CI:** [#46353792938](https://github.com/Taylan789/MobilyaCAD/actions/runs/46353792938) SUCCESS.
- **Exact-SHA QA:** [#46353793046](https://github.com/Taylan789/MobilyaCAD/actions/runs/46353793046) SUCCESS — 569/569 frontend/unit tests and 941/941 domain tests; DOM-268 subtest #635 passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- **Test-site deployment:** [Pages #46353792919](https://github.com/Taylan789/MobilyaCAD/actions/runs/46353792919) SUCCESS; deploy log confirms pages_build_version=2959e6736d0bdd674d0193548a2e9e2c39bc9712 at https://taylan789.github.io/MobilyaCAD/.
- **10/10 checklist delta:** reliability/data integrity and quote-revision comparison now automatically cover all four stock-sheet group transitions, deterministic ordering, zero-Part manifest separation and aggregate cost reconciliation. CAD geometry/transform, visible UI, CSV adapter geometry/quantity and viewport performance did not change; p95/memory remain NOT MEASURED.
- **Known limits:** full dependency installation reports 4 moderate advisories; the production-only audit is clean. Existing lint has 36 warnings and the frontend bundle remains above the 500 kB warning threshold (QA build output: 1.72 MB JS and 556 kB CSS before gzip). No catalogue defaults, supplier prices, nesting yield, CNC coordinates or machine standard are inferred. Physical workshop/machine acceptance requires operator/manufacturer validation.
- **AI Developer:** run [#46344157162](https://github.com/Taylan789/MobilyaCAD/actions/runs/46344157162) was inspected; OpenRouter free-model daily quota failed with HTTP 429 (limit 50, remaining 0; reset 1 December 2026 03:00 TRT). No rerun before reset, paid fallback or credential/settings change.
- **Parallel ownership:** no active AI Developer or QA job was present before the implementation. No agent/integration-performance-* branch was found and its job was skipped; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence. UI-owned PRs remain separate and untouched. No frontend, adapter/benchmark, workflow, secrets/settings, helper-agent branch or main files changed.
- **Next:** DOM-269 — test non-empty Part ownership added/removed/moved/unchanged transitions across multiple groups, aggregate manifest reconciliation and duplicate ownership rejection.


## 30 Kasım 2026 08:32 TRT — DOM-269 IMPLEMENTED (exact-SHA verification pending)

- **Base HEAD:** 08e27e1bfcab428ab8ef9e81775342c147d018e2 on dev/github-work; base CI [#46359562129](https://github.com/Taylan789/MobilyaCAD/actions/runs/46359562129), QA [#46359562199](https://github.com/Taylan789/MobilyaCAD/actions/runs/46359562199) and Pages [#46359562159](https://github.com/Taylan789/MobilyaCAD/actions/runs/46359562159) were successful before this slice.
- **Delivery:** added a non-empty Part ownership regression across two project-v2 quote revisions and JSON save/reopen. It covers one moved, one added, one removed and three unchanged Parts across multiple material/thickness groups; aggregate manifest changes remain separate, and a moved Part stays in both manifest snapshots.
- **Acceptance:** source/target ownership equations reconcile; Part/group rows are deterministic; group cost and quote deltas reconcile; cross-group duplicate Part ownership is rejected by history validation and comparison returns no partial result.
- **Changed files:** domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Implementation commit:** [ae185a105422e50d48b1f71e586adb90bae4f6a2](https://github.com/Taylan789/MobilyaCAD/commit/ae185a105422e50d48b1f71e586adb90bae4f6a2). CI [#46360711048](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360711048) SUCCESS. QA [#46360711042](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360711042) FAILED only on DOM-269 subtest #636 (941/942 domain tests passed): expected aggregate manifest unchangedPartCount 3, actual 4. A moved Part remains in both aggregate manifests; group-ownership unchanged is 3, aggregate-manifest unchanged is 4. This is a fixture expectation correction, not a production-code defect. Pages [#46360711045](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360711045) build succeeded, but the exact-SHA CI/QA deployment gate has not passed; no deployment is claimed.
- **Parallel ownership:** no frontend/**, adapter/benchmark-owned files, workflow, secrets/settings, helper-agent branch or main changed. UI PR [#335](https://github.com/Taylan789/MobilyaCAD/pull/335) remains separate (frontend-only catalog handoff); INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft with editor save/open integration deferred. No agent/integration-performance-* branch exists and the specialist job was skipped; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- **AI Developer:** run [#46344157162](https://github.com/Taylan789/MobilyaCAD/actions/runs/46344157162) was inspected; OpenRouter free-model daily quota returned HTTP 429 (limit 50, remaining 0; reset 1 December 2026 03:00 TRT). No rerun before reset, paid fallback or credential/settings change.
- **Known limits:** no runtime pricing/nesting algorithm, CSV adapter change, CNC/postprocessor or physical workshop validation was added. Existing lint warnings, full-tree moderate advisories and >500 kB frontend bundle warning remain as previously recorded; viewport p95/memory remain NOT MEASURED.
- **Next:** DOM-270 — round-trip non-empty Part ownership comparison through standalone comparison JSON v4 and reject tampered Part/group/manifest changes.


### DOM-269 QA correction — 30 Kasım 2026 08:36 TRT

- Exact-SHA CI [#46360711048](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360711048) passed.
- Exact-SHA QA [#46360711042](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360711042) ran 942 domain tests: 941 passed, only DOM-269 subtest #636 failed. The fixture incorrectly expected aggregate manifest unchangedPartCount=3; the actual value is 4 because the moved Part remains in both aggregate manifests. Per-group ownership unchangedPartCount correctly remains 3.
- Correcting the test expectation and clarifying the separate group-ownership vs aggregate-manifest counts. No production calculation or comparison rule is changed, and no test is removed or weakened.
- Pages [#46360711045](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360711045) built the artifact, but the exact-SHA CI/QA gate did not pass; deployment is not claimed.
- Next: rerun exact-SHA CI/QA/Pages on the correction commit.


## 30 Kasım 2026 08:40 TRT — DOM-269 VERIFIED AND DEPLOYED

- **Base HEAD:** 08e27e1bfcab428ab8ef9e81775342c147d018e2; no active AI Developer or QA job was present before implementation.
- **Implementation attempt:** [ae185a105422e50d48b1f71e586adb90bae4f6a2](https://github.com/Taylan789/MobilyaCAD/commit/ae185a105422e50d48b1f71e586adb90bae4f6a2). CI [#46360711048](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360711048) SUCCESS; QA [#46360711042](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360711042) caught one incorrect test expectation. The aggregate manifest correctly counted the moved Part as unchanged because it remains present on both sides.
- **Correction:** [74dc8b57c147b2ffe5d772b092bc1b57ee7a36a9](https://github.com/Taylan789/MobilyaCAD/commit/74dc8b57c147b2ffe5d772b092bc1b57ee7a36a9) changed only the aggregate manifest fixture expectation from 3 to 4 and clarified the distinction: 3 Parts keep their group; 1 additional Part moves but remains in the aggregate manifest. No production code or test coverage was weakened.
- **Exact-SHA CI:** [#46360881640](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360881640) SUCCESS.
- **Exact-SHA QA:** [#46360881667](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360881667) SUCCESS — 582/582 unit + 942/942 domain tests; DOM-269 subtest #636 passed; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities. Build output retains the existing large-bundle warning (1.72 MB JS, 558.98 kB CSS).
- **Test-site deployment:** [Pages #46360881604](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360881604) SUCCESS; deploy log confirms pages_build_version=74dc8b57c147b2ffe5d772b092bc1b57ee7a36a9 at https://taylan789.github.io/MobilyaCAD/.
- **Changed files:** domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. No frontend/**, adapter/benchmark-owned files, workflows, secrets/settings, helper-agent branches or main files changed.
- **Parallel work:** UI PR [#335](https://github.com/Taylan789/MobilyaCAD/pull/335) remains separate and frontend-only; INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft with editor save/open integration deferred. No agent/integration-performance-* branch exists; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- **AI Developer:** run [#46344157162](https://github.com/Taylan789/MobilyaCAD/actions/runs/46344157162) failed on OpenRouter free-model quota HTTP 429 (50/50 requests, 0 remaining; reset 1 December 2026 03:00 TRT). Failed job logs were inspected; no rerun before reset, paid fallback or credential/settings change.
- **Known limits:** this is stored Part provenance comparison coverage, not a nesting algorithm, CSV adapter change, CNC/postprocessor or physical workshop validation. Viewport p95/memory remain NOT MEASURED; CNC/machine acceptance requires operator/manufacturer verification.
- **Next:** DOM-270 — round-trip non-empty Part ownership comparison through standalone comparison JSON v4 and reject tampered Part/group/manifest changes.


## 30 Kasım 2026 09:38 TRT — DOM-270 VERIFIED

- **Base HEAD:** ba149f22c9c74482edb9ac29ec9437be367375b7 on dev/github-work; no active GitHub Actions run was present before this change.
- **Delivery:** standalone quote-revision comparison JSON v4 now has regression coverage for non-empty Part ownership round-trip. Parser and serializer cross-check added/removed/moved Part group IDs against changed-group snapshots and aggregate manifest changes.
- **Tamper coverage:** a forged Part destination group, a changed-group Part membership and an aggregate manifest Part ID each must block both parse and serialize with no partial output.
- **Acceptance:** moved Parts remain in both aggregate manifests and are excluded from manifest added/removed changes; JSON v4 parse result deep-equals the source comparison; legacy JSON v1-v3 parsing remains untouched.
- **Changed files:** domain/production/projectQuoteRevisionComparisonFile.ts, domain/production/projectQuoteRevisionComparisonFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **First exact-SHA attempt:** implementation commit [809328634dacca29c0b3a0c794bf3f69daa78b90](https://github.com/Taylan789/MobilyaCAD/commit/809328634dacca29c0b3a0c794bf3f69daa78b90). CI [#46368319048](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368319048) SUCCESS; QA [#46368319049](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368319049) FAILED (942/943 domain tests) because the fixture passed unsupported sourceIntegrityVersion to appendProjectQuoteRevision; the API sets strict source integrity internally. This is a fixture-only failure, not a production validator failure. Pages [#46368319064](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368319064) gate failed and deploy was skipped.
- **Independent UI integration head:** commit [8ca28934a4083a49bf42d277ff83245737b8c496](https://github.com/Taylan789/MobilyaCAD/commit/8ca28934a4083a49bf42d277ff83245737b8c496) changed frontend production overview only. CI [#46368469705](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368469705) SUCCESS; QA [#46368469856](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368469856) repeated the same fixture failure (942/943); Pages [#46368469672](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368469672) gate failed and deploy was skipped. This UI commit is preserved and was not modified by this agent.
- **Correction:** removed only the unsupported sourceIntegrityVersion field from the append fixture; no production rule or test coverage was weakened.
- **Final verified commit:** [a9d79fd544a342d38023488ff2b723b2c594a014](https://github.com/Taylan789/MobilyaCAD/commit/a9d79fd544a342d38023488ff2b723b2c594a014).
- **Exact-SHA CI:** [#46368737237](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368737237) SUCCESS.
- **Exact-SHA QA:** [#46368737315](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368737315) SUCCESS — 585/585 unit + 943/943 domain tests; DOM-270 test #562 passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. The full dependency tree still reports 4 moderate advisories; no dependency changes were made.
- **Test-site deployment:** [Pages #46368737236](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368737236) SUCCESS; deployment log confirms exact pages_build_version=a9d79fd544a342d38023488ff2b723b2c594a014 at https://taylan789.github.io/MobilyaCAD/.
- **Integrated UI work:** frontend commit [8ca28934a4083a49bf42d277ff83245737b8c496](https://github.com/Taylan789/MobilyaCAD/commit/8ca28934a4083a49bf42d277ff83245737b8c496) replaces production KPI cards with a live semantic register; it is included in the deployed tree and was not edited by this agent. UI-owned PR #335 remains separate/open and is not claimed as deployed.
- **Next:** DOM-271 — add a versioned full Part-ownership manifest for changed and unchanged stock-sheet groups while retaining compatibility with existing comparison JSON v4.
- **Parallel ownership:** no frontend/**, adapter/benchmark-owned files, workflow, secrets/settings, helper-agent branches or main changes. UI-owned PR #335 and UI-owned INT-003 PR #206 remain separate. No agent/integration-performance-* branch exists; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- **AI Developer:** run [#46344157162](https://github.com/Taylan789/MobilyaCAD/actions/runs/46344157162) failed on OpenRouter free-model daily HTTP 429 (50/50 requests, 0 remaining; reset 1 December 2026 03:00 TRT). Failed job logs were inspected; no rerun before reset, paid fallback or credential/settings change.
- **Known limits:** this is standalone stored-provenance comparison validation, not a CSV adapter, nesting algorithm, CNC/postprocessor or physical workshop validation. Viewport p95/memory remain NOT MEASURED.
- **Next:** DOM-271 — add a versioned full Part-ownership manifest for changed and unchanged stock-sheet groups while retaining compatibility with existing comparison JSON v4.

## 30 Kasım 2026 10:17 TRT — DOM-271 VERIFIED

- **Base HEAD:** `cc71e3fe756927cdfa8d80ce09153b5f46c0adc5` on `dev/github-work`. Base CI [#46369049019](https://github.com/Taylan789/MobilyaCAD/actions/runs/46369049019) and QA [#46369049050](https://github.com/Taylan789/MobilyaCAD/actions/runs/46369049050) were SUCCESS; base Pages [#46369049047](https://github.com/Taylan789/MobilyaCAD/actions/runs/46369049047) deployed that exact SHA to https://taylan789.github.io/MobilyaCAD/.
- **Delivery:** new nested stock-sheet comparison schema v2 adds a complete deterministic from/to `partOwnershipManifest`, including unchanged groups and zero-Part groups. The outer standalone quote comparison envelope remains JSON v4.
- **Validation:** changed-group snapshots must match the manifest; unlisted groups must exist on both sides with identical Part membership; group cardinalities and all Part add/remove/move/unchanged counts are reconstructed from the full manifest. Duplicate owners, missing groups and tampered membership block parse and serialize without partial output. Legacy outer JSON v4 with nested group schema v1 remains readable and re-serializable.
- **Changed files:** `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevisionComparisonFile.ts`, `domain/production/projectQuoteRevisionComparisonFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Implementation commit:** [7e4a594171eb9681b8b6f764f5a74a34c844809f](https://github.com/Taylan789/MobilyaCAD/commit/7e4a594171eb9681b8b6f764f5a74a34c844809f).
- **Exact-SHA CI:** [#46372434161](https://github.com/Taylan789/MobilyaCAD/actions/runs/46372434161) SUCCESS.
- **Exact-SHA QA:** [#46372434376](https://github.com/Taylan789/MobilyaCAD/actions/runs/46372434376) SUCCESS — 585/585 frontend + 943/943 domain tests, DOM-270 test #562 (extended with DOM-271 ownership/legacy assertions), strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities.
- **Test-site deployment:** [Pages #46372434093](https://github.com/Taylan789/MobilyaCAD/actions/runs/46372434093) SUCCESS; deploy log confirms exact pages_build_version=7e4a594171eb9681b8b6f764f5a74a34c844809f at https://taylan789.github.io/MobilyaCAD/.
- **AI Developer:** latest run [#46344157162](https://github.com/Taylan789/MobilyaCAD/actions/runs/46344157162) failed before repository work because OpenRouter free-model daily quota returned HTTP 429 (50/50, 0 remaining; reset 1 December 2026 03:00 TRT). Logs were inspected; no premature rerun, paid fallback, secret or setting change.
- **Parallel ownership:** no `agent/integration-performance-*` branch exists; the specialist workflow job is disabled/skipped, so INT-002/PERF-001 remain specialist-owned. UI PR #335 and UI-owned INT-003 PR #206 remain separate. No `frontend/**`, adapter/benchmark-owned files, workflow, secrets/settings, helper-agent branch or `main` changed.
- **10/10 checklist delta:** reliability, export fidelity and backward compatibility gain full group-level Part-ownership round-trip and unchanged/zero-Part coverage. CAD geometry/transform, visible UI, CSV adapter geometry/quantity, viewport p95/memory and CNC/machine acceptance did not change; p95/memory remain NOT MEASURED and physical machine acceptance requires operator/manufacturer validation.
- **Known limits:** the 1 MiB standalone comparison JSON limit remains; the new manifest is provenance only and does not add pricing, nesting, CNC or machine-ready output.
- **Next:** DOM-272 — expand malformed/duplicate/oversized manifest boundary coverage and the legacy nested-v1 compatibility matrix.


## 30 Kasım 2026 11:14 TRT — DOM-272 VERIFIED AND DEPLOYED

- **Base HEAD:** a3ef7455aa227ded72a1525b83b34ed90f9e2601 on dev/github-work.
- **Implementation commit:** [1536cc52ed4397620527919bdd0edaef69ac181b](https://github.com/Taylan789/MobilyaCAD/commit/1536cc52ed4397620527919bdd0edaef69ac181b).
- **Delivery:** added a focused DOM-272 regression for the nested v2 Part-ownership manifest. It exercises exactly 10,000 sorted Part IDs as a valid round-trip, rejects duplicate/unsorted/non-canonical group and Part identities, duplicate Part ownership, missing/extra keys, unsupported schema versions, more than 10,000 groups/Part IDs, and a manifest-expanded file above the 1 MiB UTF-8 limit.
- **Backward compatibility:** outer JSON v4 with legacy nested schema v1 remains readable and serializable without adding or inferring a full ownership manifest; nested v2 without its required manifest is rejected.
- **Changed files:** domain/production/projectQuoteRevisionComparisonFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. No runtime calculation/source, frontend, adapter/benchmark, workflow, secret/setting, helper-agent branch or main file changed.
- **Acceptance:** parser and serializer must both fail closed with null file/comparison/JSON for every malformed or over-limit case; valid 10,000-Part input round-trips exactly.
- **Exact-SHA CI:** [#46380957333](https://github.com/Taylan789/MobilyaCAD/actions/runs/46380957333) SUCCESS. **QA:** [#46380957249](https://github.com/Taylan789/MobilyaCAD/actions/runs/46380957249) SUCCESS — 585/585 frontend + 944/944 domain tests; DOM-272 test #563 passed; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities. Full dependency install still reports 4 moderate advisories.
- **AI Developer:** run #46344157162 failed before product work with OpenRouter free-model daily HTTP 429 (50 limit, 0 remaining; reset 1 December 2026 03:00 TRT). Logs inspected; no premature rerun, paid fallback or credential/settings change. Its integration-performance job was skipped; no agent/integration-performance-* branch exists.
- **Parallel ownership:** DOM-272 did not modify frontend/** or specialist-owned adapter/benchmark files. UI PR [#345](https://github.com/Taylan789/MobilyaCAD/pull/345) was merged by its owner at 11:26 TRT; its CSS/test change is present in the branch and passed CI [#46381736222](https://github.com/Taylan789/MobilyaCAD/actions/runs/46381736222), QA [#46381736291](https://github.com/Taylan789/MobilyaCAD/actions/runs/46381736291) and Pages [#46381736228](https://github.com/Taylan789/MobilyaCAD/actions/runs/46381736228). UI PR [#335](https://github.com/Taylan789/MobilyaCAD/pull/335) remains open; UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remains draft. No agent/integration-performance-* branch/job is active; INT-002/PERF-001 remain specialist-owned.
- **Current integrated test site:** Pages [#46382030345](https://github.com/Taylan789/MobilyaCAD/actions/runs/46382030345) SUCCESS; exact current HEAD 4059a62bb6b6d357e56468875baa59e44bcfdbc2 is deployed at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** viewport p95/memory remain NOT MEASURED; CSV adapter geometry/quantity round-trip and physical CNC/machine acceptance remain unverified. Physical production acceptance requires operator/manufacturer validation.
- **Test-site deployment:** [Pages #46380957402](https://github.com/Taylan789/MobilyaCAD/actions/runs/46380957402) SUCCESS; deploy log confirms exact pages_build_version=1536cc52ed4397620527919bdd0edaef69ac181b at https://taylan789.github.io/MobilyaCAD/.
- **Next:** DOM-273 — verify project quote-history save/reopen followed by standalone comparison JSON v4 Part-ownership manifest round-trip.


## 30 Kasım 2026 12:17 TRT — DOM-273 VERIFIED AND DEPLOYED

- **Base HEAD:** `306040e6aaa75bb1622b32814ef150fc2fc12997` on `dev/github-work`. Pre-change CI [#46382359922](https://github.com/Taylan789/MobilyaCAD/actions/runs/46382359922), QA [#46382360016](https://github.com/Taylan789/MobilyaCAD/actions/runs/46382360016) and Pages [#46382359966](https://github.com/Taylan789/MobilyaCAD/actions/runs/46382359966) were successful for the base SHA; no active run existed before the change.
- **Delivery:** a new DOM-273 domain regression saves two non-empty quote revisions through standalone history JSON v1, reopens the validated history, compares the reopened revisions, and round-trips the complete Part-ownership manifest through standalone comparison JSON v4 / nested schema v2.
- **Coverage:** exact revision chain and source-integrity markers; moved/added/removed Part semantics; deterministic full from/to manifest including a zero-Part group; outer/nested schema versions; parse/deep-equality and deterministic reserialization.
- **Changed files:** `domain/production/projectQuoteRevisionComparisonFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Implementation commit:** [0b7b215eaf48797c3844350061a32317ae4a96a5](https://github.com/Taylan789/MobilyaCAD/commit/0b7b215eaf48797c3844350061a32317ae4a96a5). **Exact-SHA CI:** [#46389778817](https://github.com/Taylan789/MobilyaCAD/actions/runs/46389778817) SUCCESS. **QA:** [#46389778542](https://github.com/Taylan789/MobilyaCAD/actions/runs/46389778542) SUCCESS — 588/588 unit + 945/945 domain tests; DOM-273 regression #564 passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. **Pages:** [#46389778511](https://github.com/Taylan789/MobilyaCAD/actions/runs/46389778511) SUCCESS; deployment log confirms exact pages_build_version=0b7b215eaf48797c3844350061a32317ae4a96a5 at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** this verifies domain JSON serialization chaining, not browser download/upload or disk persistence. No runtime calculation, UI, CSV adapter, nesting algorithm, CNC/postprocessor, workflow, secret/setting, helper-agent branch or `main` file changed. CNC/machine and physical production suitability remain human/manufacturer validation; viewport p95/memory remain NOT MEASURED.
- **Parallel work:** UI PR #335 remains open/separate; INT-003 PR #206 remains draft/separate. No `agent/integration-performance-*` branch exists; specialist job is disabled/skipped, so INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- **AI Developer:** run [#46344157162](https://github.com/Taylan789/MobilyaCAD/actions/runs/46344157162) failed on OpenRouter free daily HTTP 429; the logged reset is 1 December 2026 03:00 TRT, still in the future at this run. No rerun, paid fallback or credential/setting change.
- **Next:** DOM-274 — compare non-adjacent revisions after standalone history reopen, including mixed legacy/manifest availability without inventing Part deltas.


## 30 Kasım 2026 13:49 TRT — DOM-274 IMPLEMENTED (exact-SHA verification pending)

- **Base HEAD:** `9f5c94e211ff13de8b4f5f47fe4369c164c3fe24` on `dev/github-work`; the base SHA's CI, QA and Pages runs were all completed successfully before this domain-only test change.
- **Delivery:** added a three-revision standalone history JSON v1 regression. It reopens the full chain, compares non-adjacent r1→r3 endpoints, and separately exercises v2→legacy-v1 and legacy-v1→v2 manifest availability.
- **Acceptance:** non-adjacent comparison ignores the intermediate revision for delta calculation; aggregate manifest counts/changes remain null when either endpoint lacks schema-v2 aggregate coverage; exact group-level Part movement/add/remove data remains round-trippable through outer comparison JSON v4 / nested group schema v2.
- **Changed files:** `domain/production/projectQuoteRevisionComparisonFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Implementation commit:** [13b473ea49babb655e4ca5e03f24ee5d46c5221f](https://github.com/Taylan789/MobilyaCAD/commit/13b473ea49babb655e4ca5e03f24ee5d46c5221f).
- **Exact-SHA CI:** [#46404154417](https://github.com/Taylan789/MobilyaCAD/actions/runs/46404154417) SUCCESS.
- **Exact-SHA QA:** [#46404154335](https://github.com/Taylan789/MobilyaCAD/actions/runs/46404154335) SUCCESS — 591/591 unit + 946/946 domain tests; DOM-274 regression #565 passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- **Test-site deployment:** [Pages #46404154306](https://github.com/Taylan789/MobilyaCAD/actions/runs/46404154306) SUCCESS; deploy log confirms exact pages_build_version=13b473ea49babb655e4ca5e03f24ee5d46c5221f at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** this is domain serialization/provenance regression coverage, not browser file download/upload or physical disk persistence. No runtime pricing, frontend, CSV adapter, nesting or CNC behavior changed.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark-owned files, workflows, secrets/settings, helper-agent branches or `main` files changed. UI PR #335 remains separate; INT-003 PR #206 remains draft; no Integration/Performance specialist branch exists.
- **AI Developer:** run [#46344157162](https://github.com/Taylan789/MobilyaCAD/actions/runs/46344157162) remains failed on OpenRouter free daily HTTP 429 (50/50 requests, 0 remaining; reset 1 December 2026 03:00 TRT). Failed job logs were inspected; no premature rerun, paid fallback or credential/setting change.
- **Next:** DOM-275 — exercise mixed manifest availability across a longer reopened history with repeated unchanged endpoint groups and deterministic comparison ordering.

## 30 Kasım 2026 14:13 TRT — DOM-275 VERIFIED

- **Base HEAD:** `b07d4c8c7f4f09b7c8b2edad88131dec5584fb54` on `dev/github-work`; base CI [#46404447515](https://github.com/Taylan789/MobilyaCAD/actions/runs/46404447515), QA [#46404447495](https://github.com/Taylan789/MobilyaCAD/actions/runs/46404447495) and Pages [#46404447494](https://github.com/Taylan789/MobilyaCAD/actions/runs/46404447494) were completed successfully before this change.
- **Delivery:** added a four-revision quote-history v1 round-trip with strict v2 → legacy v1 → strict v2 → strict v2 manifest coverage. The last two revisions deliberately reverse group and Part input order while retaining identical ownership.
- **Acceptance:** non-adjacent r1→r4 and legacy r2→r4 comparisons use endpoint snapshots only; legacy aggregate manifest counts/changes stay null while exact group-level provenance remains comparable; repeated unchanged and zero-Part groups remain in the full manifest; strict r3→r4 has zero group/Part changes; ordering and comparison JSON v4 / nested schema v2 parse-reserialize are deterministic.
- **Changed files:** `domain/production/projectQuoteRevisionComparisonFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Implementation commit:** [69a6f7bc8cef2ac50612a8e79a68daf8ffff66e1](https://github.com/Taylan789/MobilyaCAD/commit/69a6f7bc8cef2ac50612a8e79a68daf8ffff66e1).
- **Exact-SHA CI:** [#46408368138](https://github.com/Taylan789/MobilyaCAD/actions/runs/46408368138) SUCCESS. [Exact-SHA QA #46408368064](https://github.com/Taylan789/MobilyaCAD/actions/runs/46408368064) SUCCESS — 591/591 unit + 947/947 domain tests; DOM-275 #566 passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. [Pages #46408368214](https://github.com/Taylan789/MobilyaCAD/actions/runs/46408368214) SUCCESS; deploy log confirms `pages_build_version=69a6f7bc8cef2ac50612a8e79a68daf8ffff66e1` at https://taylan789.github.io/MobilyaCAD/.
- **Runtime scope:** no production calculation, pricing, frontend, CSV adapter, nesting algorithm, CNC/postprocessor, workflow, secrets/settings or `main` files changed. This is automated domain regression coverage, not browser download/upload or filesystem persistence. Production build still reports oversized chunks (JS 1.72 MB, CSS 567.54 KB); viewport p95/memory are NOT MEASURED and frontend/performance ownership remains separate.
- **Parallel ownership:** UI PR [#347](https://github.com/Taylan789/MobilyaCAD/pull/347), UI PR [#335](https://github.com/Taylan789/MobilyaCAD/pull/335) and UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) remain separate and untouched. No `agent/integration-performance-*` branch exists; specialist-owned INT-002/PERF-001 remain unassigned and QA-003 remains blocked on adapter evidence.
- **AI Developer:** run [#46344157162](https://github.com/Taylan789/MobilyaCAD/actions/runs/46344157162) failed before product work on OpenRouter free-tier daily HTTP 429 (50/50 requests; reset 1 December 2026 03:00 TRT). Failed job logs were inspected; no premature rerun, paid fallback or credential/setting change.
- **Next:** DOM-276 — define an explicit, user-configured material waste/yield input for production and quote estimates, unset by default and without inferring any waste rate; keep machine/physical acceptance separate.


## 30 Kasım 2026 15:25 TRT — DOM-276 IMPLEMENTED (exact-SHA verification pending)

- **Base HEAD:** `345f2da092cf18e6e2af12be635d4d8fe3ba7560` on `dev/github-work`; base CI [#46408717638](https://github.com/Taylan789/MobilyaCAD/actions/runs/46408717638), QA [#46408717677](https://github.com/Taylan789/MobilyaCAD/actions/runs/46408717677) and Pages [#46408717661](https://github.com/Taylan789/MobilyaCAD/actions/runs/46408717661) completed successfully before this change. No active CI/QA/deployment run was present at the pre-write check.
- **Delivery:** added `calculateProjectMaterialYieldSummary`, which groups validated production material consumption by exact catalogue `materialId + thicknessMm`, accepts an explicit 0.01–100.00% yield, and calculates gross purchased area and waste area using integer half-up rounding to 0.000001 m².
- **Fail-closed behavior:** missing yield and free-text material identity remain unconfigured; project-wide gross/waste totals stay null until every group is configured. Duplicate/unknown groups, unsupported precision, malformed records, accessors and unsafe area values block the complete result. No default percentage is supplied.
- **Changed files:** `domain/production/projectMaterialYield.ts`, `domain/production/projectMaterialYield.test.mjs`, `.github/workflows/qa-test.yml`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Implementation commit:** [b9ef54e3bdb1c5ecda5d26b543cfc335b3dcd4cb](https://github.com/Taylan789/MobilyaCAD/commit/b9ef54e3bdb1c5ecda5d26b543cfc335b3dcd4cb).\n- **Exact-SHA verification:** CI [#46419499765](https://github.com/Taylan789/MobilyaCAD/actions/runs/46419499765) SUCCESS; QA [#46419499606](https://github.com/Taylan789/MobilyaCAD/actions/runs/46419499606) SUCCESS — 591/591 frontend + 957/957 domain tests (10 new DOM-276 tests), strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities; Pages [#46419499711](https://github.com/Taylan789/MobilyaCAD/actions/runs/46419499711) SUCCESS. Deployment log confirms exact `pages_build_version=b9ef54e3bdb1c5ecda5d26b543cfc335b3dcd4cb` at https://taylan789.github.io/MobilyaCAD/.\n- **Existing build note:** the production build still reports the pre-existing >500 KB chunk warning (JS 1.72 MB, CSS 567.54 KB); viewport p95/memory remain NOT MEASURED.
- **Runtime scope:** existing material net-area summary and quote pricing are unchanged. This slice does not persist yield in project JSON/quote snapshots, alter nesting, calculate kerf or edge-band waste, or produce CNC output. No frontend, adapter/benchmark-owned files, secrets/settings, helper-agent branch or `main` files were changed.
- **Parallel work:** UI PRs #348 and #347 remain separate and untouched; UI-owned INT-003 PR #206 remains draft. No `agent/integration-performance-*` branch exists; specialist-owned INT-002/PERF-001 remain unavailable/unassigned.
- **AI Developer:** latest run [#46344157162](https://github.com/Taylan789/MobilyaCAD/actions/runs/46344157162) failed before product work on OpenRouter free-model daily HTTP 429; job logs were inspected and the recorded reset is 1 December 2026 03:00 TRT. No rerun, paid fallback or credential/setting change was made.
- **Next:** DOM-278 — add standalone quote-history JSON v1 round-trip coverage for yield-priced nested schema-v3 snapshots and legacy compatibility.


## 30 Kasım 2026 16:26 TRT — DOM-277 IMPLEMENTED (exact-SHA verification pending)

- Base HEAD: 464db429ff5a7076dd3eed42c09ea8a364fdcbe5 on dev/github-work; CI, QA and Pages for that exact base SHA were successful. No active CI/QA/Pages run was present before implementation.
- Delivery: explicit materialYieldInputs now flows through calculateProjectPricedConsumptionSummary, calculateProjectQuoteSummary and the net-consumption material-cost basis. Panel material quote quantity uses the gross area from DOM-276 only when the caller supplies the exact material/thickness yield row.
- Snapshot: nested material-cost-basis schema v3 stores normalized inputs and the complete net/gross/waste summary. Quote revision validation checks the half-up area formula, exact Part ownership, and that each panel material quote line quantity equals its saved gross area.
- Compatibility: no-yield calls preserve the legacy net-area quantity and nested schema v1; stock-sheet-purchase remains schema v2 and rejects yield input to avoid double-counting. Missing yield yields an incomplete quote without partial monetary totals.
- Changed files: domain/production/projectPricedConsumption.ts, domain/production/projectQuoteSummary.ts, domain/production/projectMaterialCostBasis.ts, domain/production/projectQuotePricingSnapshot.ts, domain/production/projectQuotePricingSnapshot.test.mjs, domain/production/projectQuoteRevision.ts, domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md.
- Implementation commit: this commit; exact SHA and Actions links will be recorded in the follow-up verification entry after the commit object is created.
- Automated checks: new quote and revision regression cases added; exact-SHA CI/QA/Pages results are pending. Do not treat tests as passed until Actions reports them.
- Known limits: no UI integration, project JSON yield-settings persistence, nesting/kerf, board rounding, CNC output or physical workshop validation. Yield remains explicit user input; no supplier percentage or price is inferred.
- Parallel ownership: no frontend/**, UI-owned PR, adapter/benchmark-owned file, helper-agent branch, workflow, secret/setting or main was modified. No Integration/Performance specialist branch exists; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- AI Developer: latest run #46423646327 failed before product work on OpenRouter free daily HTTP 429 (50/50 requests, 0 remaining; reset 1 December 2026 03:00 TRT). Failed job logs were inspected; no rerun, paid fallback or credential/setting change.
- Next: DOM-278 — standalone quote-history JSON v1 round-trip for yield-priced nested schema-v3 snapshots, preserving legacy v1 and stock-sheet v2 compatibility.


## DOM-277 exact-SHA QA correction

- Implementation commit: 1880c5d2d03b34fd531ee714c6c9bad7c4a2e0ae.
- CI: [run 46431637334](https://github.com/Taylan789/MobilyaCAD/actions/runs/46431637334) SUCCESS.
- QA: [run 46431637296](https://github.com/Taylan789/MobilyaCAD/actions/runs/46431637296) FAILURE — the new revision regression referenced undefined test variables workItems/tariffs. The failure was a test-fixture ReferenceError, not a failed production assertion.
- Test-site deployment: [run 46431637507](https://github.com/Taylan789/MobilyaCAD/actions/runs/46431637507) FAILURE at the required CI/QA gate; the deploy job was SKIPPED. The test site was not updated with this revision.
- Fix: the regression now uses the same explicit labor-work and tariff fixture as the existing snapshot fixture. No production behavior or test assertion was weakened or removed.
- Follow-up commit: this commit; exact SHA and rerun results will be recorded after creation.
- Next: verify CI, QA and the gated Pages deployment on the corrected exact SHA.


## DOM-277 schema-v3 audit/parser correction

- Follow-up test-fixture commit: f686ebec3ab5f9832f8153d05571a4697650301e.
- CI: [run 46431998149](https://github.com/Taylan789/MobilyaCAD/actions/runs/46431998149) SUCCESS.
- QA: [run 46431998055](https://github.com/Taylan789/MobilyaCAD/actions/runs/46431998055) FAILURE — all 960/960 unit tests passed; strict TypeScript then found the revision audit/coverage public types and source-map comparison parser still constrained nested material-cost-basis schema to 1|2. The new schema-v3 quote snapshot therefore could not flow through source-map audit metadata.
- Test-site deployment: [run 46431998100](https://github.com/Taylan789/MobilyaCAD/actions/runs/46431998100) FAILURE at the required CI/QA gate; deploy job was SKIPPED. The test site remains on the last verified deployment.
- Fix: audit/coverage types and the source-map comparison parser now accept nested schema v3; the revision regression also round-trips the v3 audit metadata through the standalone comparison JSON file. No test was removed or weakened.
- Follow-up commit: this commit; exact SHA and rerun results will be recorded after creation.
- Next: verify strict TypeScript, all 960+ tests, CI and the gated Pages deployment on this exact SHA.


## 30 Kasım 2026 16:54 TRT — DOM-278 IMPLEMENTED (exact-SHA verification pending)

- Base HEAD: `4d20d0da3a0b1249241dda72cab6fae1a57a0229` on `dev/github-work`. The base had no active CI/QA/Pages or AI Developer job.
- Previous slice DOM-277 is now verified on that exact base: CI [#46432573989](https://github.com/Taylan789/MobilyaCAD/actions/runs/46432573989) SUCCESS; QA [#46432574008](https://github.com/Taylan789/MobilyaCAD/actions/runs/46432574008) SUCCESS (591/591 frontend + 960/960 domain; strict shared-domain TypeScript; lint 36 warnings/0 errors; production build; production-only audit 0 vulnerabilities); Pages [#46432574003](https://github.com/Taylan789/MobilyaCAD/actions/runs/46432574003) SUCCESS with exact pages_build_version `4d20d0da3a0b1249241dda72cab6fae1a57a0229`.
- Delivery: added `domain/production/projectQuoteRevisionHistoryYieldRoundTrip.test.mjs`. One end-to-end regression creates a legacy nested material-cost-basis v1 quote, a stock-sheet purchase v2 quote, and an explicit-yield v3 quote; appends them to one immutable history; removes the later source-integrity marker from the legacy first revision; serializes/parses the standalone history JSON v1; imports it into an empty project JSON v2 envelope; reopens and deterministically re-exports it.
- Acceptance: nested versions remain `[1,2,3]`; legacy `sourceIntegrityVersion` stays absent while new revisions retain marker 1; 80% yield inputs, net/gross/waste summary and gross-area quote-line quantity survive; forged gross area is blocked at parse/import and the target project remains unchanged.
- Changed files: `domain/production/projectQuoteRevisionHistoryYieldRoundTrip.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`. No runtime pricing code, frontend, adapter/benchmark-owned file, workflow, secret/setting, helper-agent branch or `main` file changed.
- Implementation commit: [d706a3f](https://github.com/Taylan789/MobilyaCAD/commit/d706a3f57b11356fea424e619186cf294a225fb3).
- Exact-SHA CI [#46434040221](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040221) SUCCESS; QA [#46434040140](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040140) SUCCESS — 591/591 frontend + 961/961 domain tests, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities.
- Pages [#46434040097](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040097) SUCCESS; deployment log confirms exact pages_build_version `d706a3f57b11356fea424e619186cf294a225fb3` at https://taylan789.github.io/MobilyaCAD/.
- UI PR [#351](https://github.com/Taylan789/MobilyaCAD/pull/351) was reviewed read-only. Its QA [#46432361581](https://github.com/Taylan789/MobilyaCAD/actions/runs/46432361581) failed strict TypeScript against stale base `f686ebec`; current shared base `4d20d0d` fixes the v1/v2-only audit union. The UI owner must update/rebase its branch and rerun exact-SHA QA. The PR was not modified or merged.
- AI Developer run [#46423646327](https://github.com/Taylan789/MobilyaCAD/actions/runs/46423646327) failed on OpenRouter free daily HTTP 429 (50/50, reset 1 December 2026 03:00 TRT); no rerun before reset, paid fallback or credential/setting change.
- No `agent/integration-performance-*` branch/job was available; specialist-owned INT-002/PERF-001 and QA-003 remain blocked on adapter evidence.
- Next: DOM-279 — compare non-adjacent revisions and re-run source-map audit after the yield-priced history has been imported and reopened.


## DOM-278 exact-SHA verification — 30 Kasım 2026 17:00 TRT

- Implementation commit: `d706a3f57b11356fea424e619186cf294a225fb3`.
- CI [#46434040221](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040221) SUCCESS.
- QA [#46434040140](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040140) SUCCESS — frontend 591/591; domain 961/961; strict shared-domain TypeScript PASS; lint 36 warnings / 0 errors; TypeScript + production build PASS; production dependency audit 0 vulnerabilities.
- Pages [#46434040097](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040097) SUCCESS. Deployment log confirms exact `pages_build_version=d706a3f57b11356fea424e619186cf294a225fb3` and environment URL https://taylan789.github.io/MobilyaCAD/.
- Known non-blocking warnings: existing lint warnings and >500 KB bundle warning remain; viewport p95/memory are not measured. No CNC/machine output or physical workshop validation is claimed.
- Next: DOM-279 — non-adjacent quote revision comparison and source-map/source-integrity audit after yield-priced history import/reopen.


## 30 Kasım 2026 17:48 TRT — DOM-279 IMPLEMENTED (exact-SHA verification pending)

- **Base HEAD:** `5e042584e7ea851267d18ff5c316523969c34d63` on `dev/github-work`; branch ref and all five target blob SHAs were re-read immediately before writing. No active GitHub Actions run was present; no AI Developer or QA job was running.
- **Base validation:** CI [#46442226166](https://github.com/Taylan789/MobilyaCAD/actions/runs/46442226166), QA [#46442226156](https://github.com/Taylan789/MobilyaCAD/actions/runs/46442226156) and Pages [#46442226153](https://github.com/Taylan789/MobilyaCAD/actions/runs/46442226153) succeeded for exact base SHA `5e042584e7ea851267d18ff5c316523969c34d63`. The Pages workflow's exact-SHA CI/QA gate also passed.
- **Delivery:** extended the DOM-278 mixed v1/v2/v3 yield-history regression to compare non-adjacent revision 1 and revision 3 after standalone history JSON v1 import into project JSON v2 and JSON reopen. The intermediate stock-sheet revision remains in history but does not contribute to endpoint-only monetary deltas.
- **New assertions:** gross-area material quantity is greater than legacy net quantity and matches the saved yield snapshot; material/grand-total deltas are positive and reconcile to endpoint totals; source-map audit retains nested versions `[1,2,3]`; source-integrity audit retains one legacy marker absence and two strict revisions; source-map comparison preserves the legacy-to-strict endpoint markers and audit line counts.
- **Changed files:** `domain/production/projectQuoteRevisionHistoryYieldRoundTrip.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`. No runtime pricing source, frontend, adapter/benchmark-owned file, workflow, secret/setting, helper-agent branch or `main` file changed.
- **Implementation commit:** pending creation in this run; exact-SHA CI/QA/Pages results must be recorded after Actions finish. No test success or new deployment is claimed yet.
- **Known limits:** domain API and JSON/project round-trip coverage only; not browser file download/upload or physical filesystem persistence. CSV adapter fidelity and viewport p95/memory remain specialist-owned/not measured; CNC and machine acceptance remain operator/manufacturer validation.
- **Next:** DOM-280 — preserve nested schema-v3 yield-priced snapshots through project-level history append, restore and a subsequent revision append, with immutable history and legacy compatibility.

### DOM-279 first exact-SHA verification — correction required

- Implementation [f114634](https://github.com/Taylan789/MobilyaCAD/commit/f114634acea36b3c15c129a8b38859c0d8839339). CI [#46443999835](https://github.com/Taylan789/MobilyaCAD/actions/runs/46443999835) SUCCESS; QA [#46443999728](https://github.com/Taylan789/MobilyaCAD/actions/runs/46443999728) FAILURE — frontend unit suite passed, 960/961 shared-domain tests passed, with only DOM-279 failing at `assert.ok(yieldMaterialChange)`.
- Root cause: the test assumed a material cost-line identity change would always be represented by one `changed` pair. The comparison contract may correctly express an exact-source-identity difference as separate `removed` and `added` rows. The assertion was too strict; no production code failure was observed.
- Pages [#46443999843](https://github.com/Taylan789/MobilyaCAD/actions/runs/46443999843) failed the exact-SHA CI/QA gate and skipped deployment. The live test site remains on the last verified SHA until a corrected exact-SHA QA passes.
- Correction: assert net and gross quantities directly from the selected endpoint snapshots, then verify that comparison rows carry both quantities whether represented as `changed` or add/remove. No test is deleted or weakened.

## 30 Kasım 2026 17:48 TRT — DOM-279 VERIFIED

- **Correction implementation:** [f15eb194](https://github.com/Taylan789/MobilyaCAD/commit/f15eb1943b4ef896bfad3797972c0de838131253). The earlier implementation [f114634](https://github.com/Taylan789/MobilyaCAD/commit/f114634acea36b3c15c129a8b38859c0d8839339) passed CI but QA correctly caught an over-specific `changed`-row assertion; Pages withheld that SHA.
- **Exact-SHA CI:** [#46444617662](https://github.com/Taylan789/MobilyaCAD/actions/runs/46444617662) SUCCESS.
- **Exact-SHA QA:** [#46444617807](https://github.com/Taylan789/MobilyaCAD/actions/runs/46444617807) SUCCESS — frontend 594/594; shared domain 961/961; DOM-279 passed; strict shared-domain TypeScript PASS; lint PASS (existing 36 warnings, 0 errors); production build PASS; production-only dependency audit PASS (0 vulnerabilities).
- **Exact-SHA Pages:** [#46444617669](https://github.com/Taylan789/MobilyaCAD/actions/runs/46444617669) SUCCESS. Deployment log confirms `pages_build_version=f15eb1943b4ef896bfad3797972c0de838131253` and https://taylan789.github.io/MobilyaCAD/.
- **Verified behavior:** reopened mixed v1/v2/v3 history compares endpoint revisions 1→3; the net and gross material quantities reconcile to their endpoint snapshots; comparison rows may be `changed` or an exact-identity add/remove pair; source-map and source-integrity audits preserve nested versions and the legacy marker absence.
- **Next:** DOM-280 — preserve yield-priced schema-v3 snapshots through project-level history append, restore and subsequent quote revision append.

## 30 Kasım 2026 18:30 TRT — DOM-280 VERIFIED AND DEPLOYED

- **Base HEAD:** `a18ebb150e246abba949b8149e22075aad78465d` on `dev/github-work`. The branch ref, target file blob SHAs and latest workflow state were re-read immediately before writing; no active CI, QA or AI Developer run was present.
- **Base validation:** CI [#46445139548](https://github.com/Taylan789/MobilyaCAD/actions/runs/46445139548), QA [#46445139517](https://github.com/Taylan789/MobilyaCAD/actions/runs/46445139517) and Pages [#46445139622](https://github.com/Taylan789/MobilyaCAD/actions/runs/46445139622) all succeeded for exact base SHA `a18ebb150e246abba949b8149e22075aad78465d`. The Pages log confirmed `pages_build_version=a18ebb150e246abba949b8149e22075aad78465d` at https://taylan789.github.io/MobilyaCAD/.
- **Delivery:** added a project-file regression that imports a mixed legacy net-consumption v1 / stock-sheet v2 / yield-priced v3 history into project JSON v2, saves/reopens it, appends a 70% yield-priced revision, saves/reopens again, then appends a 60% revision and restores the final project.
- **Acceptance:** revision sequence and previous links remain continuous through both project-level appends; nested material-cost-basis versions remain `[1,2,3,3,3]`; the first legacy revision remains without `sourceIntegrityVersion`; strict revisions keep marker 1; each explicit 80/70/60% yield input and gross/net/waste summary remains tied to the saved gross-area material quote line; source projects are not mutated and restored histories/snapshots are deeply frozen.
- **Changed files:** `domain/production/projectQuoteRevisionHistoryYieldRoundTrip.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`. No runtime pricing source, frontend, adapter/benchmark-owned file, workflow, secret/setting, helper-agent branch or `main` file changed.
- **Implementation commit:** [7f0fc91](https://github.com/Taylan789/MobilyaCAD/commit/7f0fc91b6801b70a175ab5de96f88c24363510aa).
- **Exact-SHA CI:** [#46452160310](https://github.com/Taylan789/MobilyaCAD/actions/runs/46452160310) SUCCESS.
- **Exact-SHA QA:** [#46452160019](https://github.com/Taylan789/MobilyaCAD/actions/runs/46452160019) SUCCESS — frontend 594/594; shared domain 962/962 including DOM-280; strict shared-domain TypeScript PASS; lint 36 warnings / 0 errors; production build PASS; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46452159729](https://github.com/Taylan789/MobilyaCAD/actions/runs/46452159729) SUCCESS. Deployment log confirms `pages_build_version=7f0fc91b6801b70a175ab5de96f88c24363510aa` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** this validates domain API and JSON stringify/parse restore, not browser download/upload or physical filesystem persistence. CSV adapter fidelity and viewport p95/memory remain specialist-owned/not measured; CNC and workshop acceptance remain operator/manufacturer validation.
- **Parallel ownership:** UI PR #350 remains open and separate; UI-owned INT-003 PR #206 remains draft. No `agent/integration-performance-*` branch was found and its specialist job was skipped; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- **AI Developer:** run [#46423646327](https://github.com/Taylan789/MobilyaCAD/actions/runs/46423646327) was inspected and failed before product work on OpenRouter free daily HTTP 429 (50/50 requests, 0 remaining; reset 1 December 2026 03:00 TRT). No rerun before reset, paid fallback or credential/setting change.
- **Next:** DOM-281 — compare project-restored yield revisions and expose explicit yield-assumption provenance without inferring supplier data.



## 30 Kasım 2026 20:07 TRT — DOM-281 VERIFIED AND DEPLOYED

- **Base HEAD:** 1cfb25dec8260426a73d6185f67be6c41928fec2 on dev/github-work; the branch ref and seven target file blob SHAs were re-read after a frontend-only UI commit. No active CI, QA, Pages or AI Developer job was running.
- **Delivery:** quote revision comparisons now expose endpoint material-cost-basis provenance when either endpoint has an explicit schema-v3 yield snapshot. Each side records its basis and nested schema version; a legacy net-consumption v1 side carries materialYield: null, while schema-v3 sides preserve explicit user percentages and the validated net/gross/waste summary. Missing basis remains null; no default or supplier yield is inferred.
- **Standalone comparison file:** strict comparison JSON v5 preserves the new provenance. The parser validates material/thickness/yield input identity, 0.01 percentage-point precision, Part membership uniqueness, 0.1 mm thickness, 0.000001 m² area precision, gross-area formula, waste and aggregate totals. Legacy comparison JSON v1–v4 remains supported.
- **Changed files:** domain/production/projectQuoteRevision.ts; domain/production/projectQuoteRevisionComparisonFile.ts; domain/production/projectQuoteRevisionHistoryYieldRoundTrip.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; AI_PROGRESS.md; PRODUCT_ROADMAP.md. No frontend, adapter/benchmark-owned files, workflows, secrets/settings, helper-agent branches or main files changed.
- **Implementation commit:** [6ae7fdd](https://github.com/Taylan789/MobilyaCAD/commit/6ae7fdd480707026e65b67cc11722e5a7c8d0307).
- **Exact-SHA CI:** [#46471554013](https://github.com/Taylan789/MobilyaCAD/actions/runs/46471554013) SUCCESS; TypeScript and production build PASS; lint PASS (36 existing warnings, 0 errors).
- **Exact-SHA QA:** [#46471554116](https://github.com/Taylan789/MobilyaCAD/actions/runs/46471554116) SUCCESS — frontend 600/600; shared domain 963/963 including DOM-281; strict shared-domain TypeScript PASS; production build PASS; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46471554267](https://github.com/Taylan789/MobilyaCAD/actions/runs/46471554267) SUCCESS. Deployment log confirms pages_build_version=6ae7fdd480707026e65b67cc11722e5a7c8d0307 and https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** validated domain comparison and standalone JSON only, not browser download/upload or physical filesystem persistence. The comparison preserves explicit user inputs; it does not establish supplier guarantees, nesting optimization, CNC compatibility or physical workshop safety. CSV comparison adapters and viewport p95/memory remain specialist-owned/not measured.
- **Parallel ownership:** UI commit 1cfb25d and PRs #350/#349 remain separate and frontend-only; no files from those changes were modified or merged. No agent/integration-performance-* branch/job was found; specialist-owned INT-002/PERF-001 and QA-003 remain blocked on adapter evidence. AI Developer run [#46423646327](https://github.com/Taylan789/MobilyaCAD/actions/runs/46423646327) failed before product work on OpenRouter free daily HTTP 429 (50/50 requests, 0 remaining); no rerun, paid fallback or credential/setting change was made.
- **Next:** DOM-282 — verify multi-material yield comparison ordering and material-group additions/removals without inventing assumptions.


## 30 Kasım 2026 22:00 TRT — DOM-282 VERIFIED AND DEPLOYED

- **Base HEAD:** `503694a5808c38d051f8d7157867f0f24f14b8f7` on `dev/github-work`. No active CI/QA/Pages/AI Developer run was present before implementation.
- **Implementation commits:** [`4a0fda0`](https://github.com/Taylan789/MobilyaCAD/commit/4a0fda04f85cefd43690e328d3bc78fa5540a940) added canonical snapshot ordering, fail-closed positional validation, the multi-group comparison regression and the domain contract. Its first QA run found one fixture issue: the test used legacy material prices without `thicknessMm` for a material used at multiple thicknesses. The production price engine correctly requires explicit thickness-specific prices in that case. [`49b74ac`](https://github.com/Taylan789/MobilyaCAD/commit/49b74ac759bd28df1641162516c7ad7a9a2bc3fc) corrected only the test fixture to provide a price row for each material/thickness pair; no test was weakened.
- **Changed files:** `domain/production/projectQuotePricingSnapshot.ts`, `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevisionComparisonFile.ts`, new `domain/production/projectQuoteRevisionMaterialYieldComparison.test.mjs`, `docs/production-domain-contract.md`.
- **Exact-SHA CI:** [#46490240578](https://github.com/Taylan789/MobilyaCAD/actions/runs/46490240578) SUCCESS — frontend build and lint completed; 36 existing lint warnings, 0 errors.
- **Exact-SHA QA:** [#46490240580](https://github.com/Taylan789/MobilyaCAD/actions/runs/46490240580) SUCCESS — frontend 604/604; shared domain 964/964 including DOM-282; strict shared-domain TypeScript PASS; lint PASS (36 warnings, 0 errors); production build PASS; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46490240590](https://github.com/Taylan789/MobilyaCAD/actions/runs/46490240590) SUCCESS. Deployment log confirms `pages_build_version=49b74ac759bd28df1641162516c7ad7a9a2bc3fc` at https://taylan789.github.io/MobilyaCAD/.
- **Delivered behavior:** new yield-priced snapshots sort by ASCII `materialId` then `thicknessMm`; revision and comparison JSON validators require input/summary positional identity. The regression compares `z-mdf@8` removed and `birch@15` added groups, retains exact explicit percentages and round-trips comparison JSON v5. Missing groups never receive inferred yield.
- **Known limits:** domain snapshots and strict JSON are covered; browser download/upload, CSV adapter round-trip, viewport p95/memory and physical CNC acceptance are not established by these tests. Machine compatibility and workshop safety remain manufacturer/operator validation.
- **Parallel ownership:** no frontend files changed; UI PRs #350/#349/#348/#347 remain separate and unmerged. No `agent/integration-performance-*` branch/job was found; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- **AI Developer:** [run #46423646327](https://github.com/Taylan789/MobilyaCAD/actions/runs/46423646327) remains failed before product work on OpenRouter free daily HTTP 429 (50/50 requests, 0 remaining; reset 1 December 2026 03:00 TRT). No rerun before reset, paid fallback or credential/setting change.
- **Next:** DOM-283 — verify quote comparison source provenance when material-group identity changes and preserve legacy v1/v2 endpoint semantics.

## 30 Kasım 2026 22:40 TRT — DOM-283 VERIFIED

- **Base HEAD:** `6a62a8719af524c4c2da989740a70043be86ee08` on `dev/github-work`.
- **Implementation/test commit:** [`82143fd56b6d0f039fd0f71a66a1b57484e99c1e`](https://github.com/Taylan789/MobilyaCAD/commit/82143fd56b6d0f039fd0f71a66a1b57484e99c1e). Its first QA run exposed a strict JSON v5 parser gap; the test site was not deployed from that attempt.
- **Parser correction commit:** [`d71889d4ef8f3a387033cbb0d49593ff9305d0e2`](https://github.com/Taylan789/MobilyaCAD/commit/d71889d4ef8f3a387033cbb0d49593ff9305d0e2). It accepts net-consumption schema v3 as an unavailable stock-sheet manifest only when `manifestVersion` and `partCount` are null; stock-sheet purchase remains restricted to schema v1/v2 and only schema v2 carries manifest version 2.
- **Exact-SHA CI:** [#46499791416](https://github.com/Taylan789/MobilyaCAD/actions/runs/46499791416) SUCCESS.
- **Exact-SHA QA:** [#46499791406](https://github.com/Taylan789/MobilyaCAD/actions/runs/46499791406) SUCCESS — 604/604 frontend + 965/965 domain tests; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit found 0 vulnerabilities.
- **Exact-SHA Pages:** [#46499791461](https://github.com/Taylan789/MobilyaCAD/actions/runs/46499791461) SUCCESS. Deployment log confirms `pages_build_version=d71889d4ef8f3a387033cbb0d49593ff9305d0e2`; test site: https://taylan789.github.io/MobilyaCAD/.
- **Initial failure evidence:** commit `82143fd` CI [#46499382019](https://github.com/Taylan789/MobilyaCAD/actions/runs/46499382019) passed, QA [#46499382014](https://github.com/Taylan789/MobilyaCAD/actions/runs/46499382014) failed because the strict comparison parser rejected the valid net-consumption v3 manifest-coverage state; Pages [#46499382085](https://github.com/Taylan789/MobilyaCAD/actions/runs/46499382085) built but its required gate failed and deploy was skipped. The correction commit passed all three exact-SHA gates.
- **Final changed files:** `domain/production/projectQuoteRevisionMaterialYieldComparison.test.mjs`, `domain/production/projectQuoteRevisionComparisonFile.ts`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`. No `frontend/**`, specialist-owned adapter/benchmark file, workflow, secret/setting, helper-agent branch or `main` file changed.
- **Known limits:** this proves domain comparison and strict JSON v5 serialization only; browser download/upload, CSV adapter fidelity, viewport p95/memory, supplier yield, nesting/kerf, CNC compatibility and physical workshop safety remain unverified. Machine and workshop acceptance require operator/manufacturer validation.
- **Parallel ownership:** AI Developer run [#46423646327](https://github.com/Taylan789/MobilyaCAD/actions/runs/46423646327) failed before product work on OpenRouter free-tier HTTP 429 (50/50 daily requests; reset 1 December 2026 03:00 TRT); no rerun, paid fallback or credential/setting change was made. The integration/performance job remains disabled (`if: false`); no specialist branch/job was available, so INT-002/PERF-001 and QA-003 remain specialist-blocked.
- **Next:** DOM-284 — verify reassigned Part provenance after project JSON v2 restore and non-adjacent quote revision selection.


## 30 Kasım 2026 23:26 TRT — DOM-284 VERIFIED AND DEPLOYED

- **Base HEAD:** `de16451636830260416bc3fbf33b17ec5a7f8f3a`; implementation/test commit: [`68e272f0aa7061cb293699f9de8dec992a9d6db3`](https://github.com/Taylan789/MobilyaCAD/commit/68e272f0aa7061cb293699f9de8dec992a9d6db3) on `dev/github-work`.
- **Delivery:** standalone quote-history JSON v1 → project JSON v2 import → JSON save/reopen/restore → non-adjacent comparison (revision 1 → 3) → source-map/source-integrity audits → strict comparison JSON v5 round-trip. Same Part IDs remain under `mdf-18@18` and `birch-15@15`.
- **Legacy behavior:** the marker-free middle schema-v1 revision remains without `sourceIntegrityVersion` after later strict append, project import/restore and history re-export. Both audits report one legacy and two strict revisions.
- **Changed files:** `domain/production/projectQuoteRevisionMaterialYieldComparison.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Exact-SHA CI:** [#46505818352](https://github.com/Taylan789/MobilyaCAD/actions/runs/46505818352) SUCCESS.
- **Exact-SHA QA:** [#46505818333](https://github.com/Taylan789/MobilyaCAD/actions/runs/46505818333) SUCCESS — 604/604 frontend + 966/966 domain tests; DOM-284 subtest #592 passed; strict shared-domain TypeScript PASS; lint 36 warnings / 0 errors; production build PASS; production-only dependency audit 0 vulnerabilities. `npm ci` reports 4 moderate vulnerabilities in the full dependency graph; the production-only audit is clean and this slice did not update dependencies.
- **Exact-SHA Pages:** [#46505818230](https://github.com/Taylan789/MobilyaCAD/actions/runs/46505818230) SUCCESS. Deployment log confirms `pages_build_version=68e272f0aa7061cb293699f9de8dec992a9d6db3` and https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** domain API and JSON serialization are covered, not browser download/upload, filesystem persistence, CSV adapter fidelity, viewport p95/memory, nesting/kerf, CNC/machine compatibility or physical workshop safety. Supplier yield is not inferred; machine/workshop acceptance remains operator/manufacturer validation.
- **Parallel ownership:** no frontend, adapter/benchmark, workflow, secret/setting, helper-agent branch or `main` files changed. The Integration/Performance job is disabled and no specialist branch exists; INT-002/PERF-001 and QA-003 remain blocked on specialist adapter evidence. UI-owned PRs remain separate and untouched.
- **AI Developer:** [run #46423646327](https://github.com/Taylan789/MobilyaCAD/actions/runs/46423646327) remains failed on OpenRouter free daily HTTP 429 until 1 December 2026 03:00 TRT; no rerun or paid fallback.
- **Next:** DOM-285 — project-v2 restored non-adjacent multi-material yield comparison for group additions/removals and stable Part moves.


## 1 Aralık 2026 02:01 TRT — DOM-285 VERIFIED AND DEPLOYED

- **Base HEAD:** 5b122d3be0680b9f9b0c550ed35fae8dd5004069. **Implementation/test commit:** [3b9144f4dc1d3d241566d46d678599a4ecb63dfc](https://github.com/Taylan789/MobilyaCAD/commit/3b9144f4dc1d3d241566d46d678599a4ecb63dfc) on dev/github-work.
- **Delivery:** Project JSON v2 restore regression covers non-adjacent multi-material/multi-thickness yield comparisons, exact group additions/removals, same-Part moves from mdf@18 to birch@15, unchanged groups, and added/removed Part identities. Explicit yield percentages and deterministic input/summary ordering remain endpoint-specific.
- **Manifest boundary:** The intervening stock-sheet schema-v2 revision is skipped by the 1 → 3 comparison. Both selected endpoints remain net-consumption schema v3; no stock-sheet group comparison or manifest coverage leaks from the unselected middle revision.
- **Round-trip / failure behavior:** Standalone history JSON v1 → project JSON v2 import → JSON stringify/parse restore → non-adjacent compare → strict comparison JSON v5 round-trip. Tampered yield input order is rejected with a blocked result and null comparison.
- **Changed files:** domain/production/projectQuoteRevisionMaterialYieldComparison.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md. No frontend/**, runtime pricing code, adapter/benchmark-owned files, workflows, secrets/settings, helper-agent branches or main files changed.
- **Exact-SHA CI:** [#46532458881](https://github.com/Taylan789/MobilyaCAD/actions/runs/46532458881) SUCCESS — TypeScript/production build and lint; 36 existing warnings, 0 errors.
- **Exact-SHA QA:** [#46532458997](https://github.com/Taylan789/MobilyaCAD/actions/runs/46532458997) SUCCESS — frontend 611/611; shared domain 967/967; DOM-285 test #593 passed; strict shared-domain TypeScript PASS; lint 36 warnings / 0 errors; production build PASS; production-only dependency audit 0 vulnerabilities. Full dependency install still reports 4 moderate vulnerabilities; no dependency update was made.
- **Exact-SHA Pages:** [#46532458985](https://github.com/Taylan789/MobilyaCAD/actions/runs/46532458985) SUCCESS. Deployment log confirms pages_build_version=3b9144f4dc1d3d241566d46d678599a4ecb63dfc at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** This validates domain and JSON string round-trips, not browser download/upload, filesystem persistence, CSV adapter fidelity, nesting/kerf, viewport p95/memory, CNC compatibility or physical workshop safety. CNC/machine acceptance remains manufacturer/operator validation.
- **Parallel ownership:** UI-owned frontend PRs remain separate and untouched. No integration/performance specialist branch was available; its job remains skipped/disabled, so INT-002/PERF-001 and QA-003 remain specialist-blocked. AI Developer run [#46423646327](https://github.com/Taylan789/MobilyaCAD/actions/runs/46423646327) failed before product work on OpenRouter free-tier HTTP 429 (50/50 requests; reset 1 December 2026 03:00 TRT); no rerun, paid fallback or credential/setting change.
- **Next:** DOM-286 — append a new multi-material yield revision after project-v2 restore and verify immutable prior snapshots, audits and non-adjacent comparison continuity.


## 1 Aralık 2026 02:39 TRT — DOM-286 IMPLEMENTED (exact-SHA validation pending)

- **Base HEAD:** 1aa0f395907cb9f963e10bb4290318c2f4ec2edb. Initial implementation/test commit: ced78b364bbe2e0c0fbfc765db621f6e5710e983. CI #46539274213 SUCCESS; QA #46539274205 FAILURE only because parseProjectQuoteRevisionHistoryFile was referenced but not imported; Pages #46539274271 build SUCCESS, gate FAILURE and deployment SKIPPED. Corrected follow-up commit is recorded below.
- **Delivery:** Added a project-v2 restore → new multi-material yield revision append regression. It proves continuous revision IDs/numbers/previous links, explicit material/thickness yield groups, same-Part reassignment, added/removed groups, immutable prior snapshots and additive source-map/source-integrity audits.
- **Round-trip:** Standalone history JSON v1 import → project JSON v2 stringify/parse restore → append → project save/reopen → history export/parse → non-adjacent r1→r3 comparison and comparison JSON v5 round-trip. The intervening stock-sheet v2 revision does not leak into the selected yield endpoints.
- **Changed files:** domain/production/projectQuoteRevisionMaterialYieldComparison.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md.
- **Exact-SHA CI/QA/Pages:** pending commit creation and Actions results; no test is claimed successful in this entry.
- **Known limits:** Browser file transfer/persistence, CSV adapter fidelity, supplier yield correctness, nesting/kerf, viewport p95/memory, CNC/machine compatibility and physical workshop safety remain unverified. Yield percentages remain explicit operator input.
- **Ownership:** No frontend/**, adapter/benchmark-owned files, workflow, secrets/settings, helper-agent branch or main files changed. No Integration/Performance branch exists; its job is disabled/skipped, so INT-002/PERF-001 and QA-003 remain specialist-blocked. UI-owned INT-003 remains separate.
- **AI Developer:** run [#46423646327](https://github.com/Taylan789/MobilyaCAD/actions/runs/46423646327) failed before product work on OpenRouter free daily HTTP 429 (50/50 requests; reset 1 December 2026 03:00 TRT). It is not rerun before reset; no paid fallback or credential/setting change.
- **Next:** DOM-287 — verify duplicate revision ID and malformed yield append fail-closed after project-v2 restore, with null outputs and no mutation of the original project/history.


## 1 Aralık 2026 02:45 TRT — DOM-286 test-only correction (exact-SHA validation pending)

- **Base HEAD:** ced78b364bbe2e0c0fbfc765db621f6e5710e983.
- **QA finding:** Exact-SHA CI [#46539274213](https://github.com/Taylan789/MobilyaCAD/actions/runs/46539274213) SUCCESS. QA [#46539274205](https://github.com/Taylan789/MobilyaCAD/actions/runs/46539274205) FAILED in shared-domain tests: DOM-286 referenced parseProjectQuoteRevisionHistoryFile without importing the existing parser. The other 967 domain tests passed; DOM-286 reached the post-append export/parse section before the ReferenceError.
- **Correction:** Added the missing named import from projectQuoteRevisionFile.ts. No production code, schema, pricing arithmetic or API changed.
- **Initial Pages:** [#46539274271](https://github.com/Taylan789/MobilyaCAD/actions/runs/46539274271) build SUCCESS; exact-SHA CI/QA gate FAILED because QA was red; deploy job SKIPPED. The test site was not updated to the failed SHA.
- **Correction commit:** 9922755aae968ab2efc60e7288f9aa705ddaca5f. Exact-SHA CI [#46539541150](https://github.com/Taylan789/MobilyaCAD/actions/runs/46539541150) SUCCESS; QA [#46539541183](https://github.com/Taylan789/MobilyaCAD/actions/runs/46539541183) SUCCESS — 620/620 frontend + 968/968 domain tests (DOM-286 #594 passed), strict shared-domain TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities. Pages [#46539541201](https://github.com/Taylan789/MobilyaCAD/actions/runs/46539541201) SUCCESS; exact pages_build_version=9922755aae968ab2efc60e7288f9aa705ddaca5f deployed at https://taylan789.github.io/MobilyaCAD/.
- **Known limits / ownership:** Browser persistence, CSV adapter fidelity, viewport p95/memory, nesting/kerf, CNC/machine and physical workshop validation remain unverified. No frontend, adapter/benchmark, workflow, secret/setting, helper-agent branch or main files changed.
- **Next:** Confirm corrected DOM-286 exact-SHA QA, then proceed to DOM-287 fail-closed append rejection coverage.


## 1 Aralık 2026 02:47 TRT — DOM-286 exact-SHA verification complete

- **Verified implementation/test commit:** [9922755aae968ab2efc60e7288f9aa705ddaca5f](https://github.com/Taylan789/MobilyaCAD/commit/9922755aae968ab2efc60e7288f9aa705ddaca5f). It includes the explicit history parser import correction; the first implementation commit ced78b... had one test-only ReferenceError and was superseded by this corrected commit.
- **CI:** [#46539541150](https://github.com/Taylan789/MobilyaCAD/actions/runs/46539541150) SUCCESS — frontend TypeScript/Vite production build and lint; 36 existing warnings, 0 errors.
- **QA:** [#46539541183](https://github.com/Taylan789/MobilyaCAD/actions/runs/46539541183) SUCCESS — 620/620 frontend tests, 968/968 domain tests (DOM-286 #594 passed), strict shared-domain type-check, production build, production-only npm audit 0 vulnerabilities.
- **Pages:** [#46539541201](https://github.com/Taylan789/MobilyaCAD/actions/runs/46539541201) SUCCESS; exact pages_build_version=9922755aae968ab2efc60e7288f9aa705ddaca5f at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** Build still reports its existing large-chunk warning; lint has 36 warnings and 0 errors. No viewport p95/memory, browser file-transfer, CSV adapter, nesting/kerf, CNC or physical workshop validation is claimed.
- **Next:** DOM-287 — fail-closed duplicate revision ID and malformed multi-material yield append after project-v2 restore, proving original project/history/snapshots/audits remain unchanged.



## 1 Aralık 2026 03:25 TRT — DOM-287 VERIFIED AND DEPLOYED

- **Base HEAD:** `94ee6adc7140271e7e7f4003a3e8316c47797ee5`; **implementation/test commit:** [1acc82da055070d25f83be94ba88cb7f81a3a8fe](https://github.com/Taylan789/MobilyaCAD/commit/1acc82da055070d25f83be94ba88cb7f81a3a8fe) on `dev/github-work`.
- **Delivery:** Project JSON v2 history restore sonrası duplicate revision ID ve malformed multi-material yield append denemeleri fail-closed reddedildi. Her iki sonuç `blocked`, `project: null`, `history: null`; önceki history, snapshot, source-map ve source-integrity audit kayıtları değişmeden kaldı.
- **CI:** [#46544740530](https://github.com/Taylan789/MobilyaCAD/actions/runs/46544740530) SUCCESS on implementation SHA 1acc82da; descendant HEAD [3d1b4a7328d27b75165d3f7d15a4c9204f4317eb](https://github.com/Taylan789/MobilyaCAD/commit/3d1b4a7328d27b75165d3f7d15a4c9204f4317eb) CI [#46544793459](https://github.com/Taylan789/MobilyaCAD/actions/runs/46544793459) SUCCESS.
- **QA:** Exact implementation-SHA run [#46544740692](https://github.com/Taylan789/MobilyaCAD/actions/runs/46544740692) was cancelled when the UI agent pushed a separate frontend-only commit. The descendant QA [#46544793494](https://github.com/Taylan789/MobilyaCAD/actions/runs/46544793494) SUCCESS includes the DOM-287 regression (#595 passed), 623/623 frontend and 969/969 domain tests, strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, and production-only audit 0 vulnerabilities.
- **Test site:** Pages [#46544793491](https://github.com/Taylan789/MobilyaCAD/actions/runs/46544793491) SUCCESS; deployment log confirms `pages_build_version=3d1b4a7328d27b75165d3f7d15a4c9204f4317eb` at https://taylan789.github.io/MobilyaCAD/.
- **Changed files in implementation commit:** `domain/production/projectQuoteRevisionMaterialYieldComparison.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`. The concurrent UI commit [3d1b4a7](https://github.com/Taylan789/MobilyaCAD/commit/3d1b4a7328d27b75165d3f7d15a4c9204f4317eb) changed only `frontend/src/components/viewport/ViewportCameraWorkbench.css` and `frontend/tests/viewportHudShortDesktopHeight.test.mjs`; no frontend file was edited by this agent.
- **Known limits:** This proves domain API/JSON restore and append failure atomicity, not browser file transfer, filesystem persistence, CSV adapter fidelity, nesting/kerf, viewport p95/memory, CNC compatibility or physical workshop acceptance. Existing lint warnings (36) and large production chunk warning remain; production audit found 0 vulnerabilities.
- **Parallel ownership:** No Integration/Performance specialist branch is available; its workflow job remains disabled, so INT-002/PERF-001 and QA-003 remain blocked on specialist adapter evidence. UI-owned INT-003 remains separate.
- **AI Developer:** run [#46423646327](https://github.com/Taylan789/MobilyaCAD/actions/runs/46423646327) failed before product work on OpenRouter free-tier HTTP 429. The 03:00 TRT reset has passed; rerun is deferred until this documentation commit's CI/QA/Pages gates finish, so no active job is overlapped.
- **Next:** DOM-288 — reject malformed duplicate-ID quote history at the project-v2 restore boundary before append while preserving unknown envelope metadata and the original JSON atomically.


## 1 Aralık 2026 04:45 TRT — DOM-288 VERIFIED AND DEPLOYED

- **Base HEAD:** `2cbfdcb886847aad067d1e3eac26b650e7230630`; **implementation/test commit:** [`2cbfdcb886847aad067d1e3eac26b650e7230630`](https://github.com/Taylan789/MobilyaCAD/commit/2cbfdcb886847aad067d1e3eac26b650e7230630) on `dev/github-work`.
- **Delivery:** Project JSON v2 save/reopen sonrası duplicate `revisionId` ve kopuk `previousRevisionId` zincirleri read/append sınırında fail-closed reddedildi. Her iki yol `blocked`, history/project null; restore edilmiş JSON byte-for-byte değişmedi.
- **Unknown metadata:** `metadata`, `vendorExtension` ve own JSON `__proto__` alanı korundu; nesnenin gerçek prototype zinciri değişmedi ve prototype pollution oluşmadı.
- **Changed files:** `domain/production/projectQuoteRevisionProjectFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **CI:** [#46556304746](https://github.com/Taylan789/MobilyaCAD/actions/runs/46556304746) SUCCESS — TypeScript/production build and lint passed.
- **QA:** [#46556304740](https://github.com/Taylan789/MobilyaCAD/actions/runs/46556304740) SUCCESS — 627/627 frontend tests + 970/970 shared-domain tests; DOM-288 test #604 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit found 0 vulnerabilities.
- **Pages:** [#46556304739](https://github.com/Taylan789/MobilyaCAD/actions/runs/46556304739) SUCCESS. Deployment log confirms exact `pages_build_version=2cbfdcb886847aad067d1e3eac26b650e7230630` at https://taylan789.github.io/MobilyaCAD/.
- **AI Developer:** run [#46546494956](https://github.com/Taylan789/MobilyaCAD/actions/runs/46546494956) failed before product work with OpenRouter free-model HTTP 429 (daily limit 50, remaining 0); no rerun, paid fallback, credential, secret or workflow-setting change.
- **Parallel ownership:** `dev/assistant-visual-design` exists and remains untouched; no `agent/integration-performance-*` branch exists and its workflow job is disabled (`if: false`). UI-owned INT-003 and specialist-owned INT-002/PERF-001 remain separate; QA-003 stays blocked on specialist adapter evidence. No frontend, adapter/benchmark, workflow, secret/setting, helper branch or `main` file changed.
- **Known limits:** Browser file picker/download, filesystem persistence, CSV adapter fidelity, nesting/kerf, viewport p95/memory, CNC compatibility and physical workshop acceptance remain unverified. Existing lint warnings and production chunk-size warning remain.
- **Next:** DOM-289 — fail closed on unsupported quote-history schema versions and unknown revision fields after project-v2 restore, while preserving unrelated project-envelope metadata.


## 1 Aralık 2026 05:28 TRT — DOM-289 IMPLEMENTED (exact-SHA validation pending)

- **Base HEAD:** a319c5cbcd41fabb93ba3afaab9e81af5ddad2f9; implementation/test commit: aac3028884e08be23a3187e9d9e1188710cff8e2.
- **Delivery:** Added three project JSON v2 restore regressions: unsupported history schema v2, unsupported revision schema v2 and unknown revision key. Both read and append must return blocked/null without changing the restored JSON.
- **Compatibility:** Added an explicit assertion that versionless legacy quote history remains readable; unrelated project metadata and own __proto__ data are preserved.
- **Changed files:** domain/production/projectQuoteRevisionProjectFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Exact-SHA CI/QA/Pages:** pending; no successful test or deployment is claimed yet.
- **Known limits:** This validates the domain restore API and JSON stringify/parse, not browser file transfer, CSV adapter fidelity, filesystem persistence, nesting/kerf, viewport p95/memory, CNC compatibility or physical workshop safety. No machine standard or supplier value is inferred.
- **AI Developer:** [run #46546494956](https://github.com/Taylan789/MobilyaCAD/actions/runs/46546494956) failed before product work on OpenRouter free-tier HTTP 429; its response header resets at 2 December 2026 03:00 TRT. No rerun, paid fallback or credential/setting change.
- **Parallel ownership:** no frontend, adapter/benchmark-owned files, workflow, secret/setting, helper-agent branch or main file changed. The Integration/Performance job remains disabled and no specialist branch exists; INT-002/PERF-001 and QA-003 remain blocked. UI-owned INT-003 remains separate.
- **Next:** DOM-290 — strict standalone history JSON import schema/key rejection with target-project immutability.


## 1 Aralık 2026 06:39 TRT — DOM-290 VERIFIED AND DEPLOYED

- **Base HEAD:** 15d8abb519565019e2606afefa1f14a669110b95 on dev/github-work.
- **Implementation/test commit:** [c39a421713d626da5a44b4d4952e35ab93cdc994](https://github.com/Taylan789/MobilyaCAD/commit/c39a421713d626da5a44b4d4952e35ab93cdc994).
- **Delivery:** One integration regression covers five malformed standalone history JSON inputs: unsupported file schema v2, unknown envelope key, unsupported history schema v2, unsupported revision schema v2 and unknown revision key. Each case blocks parser and project import, returns null history/project, and preserves target JSON, metadata, vendor extension, own __proto__ data and actual prototype.
- **CI:** [#46569908221](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569908221) SUCCESS — TypeScript/production build and lint passed.
- **QA:** [#46569908096](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569908096) SUCCESS — 630/630 frontend + 972/972 domain tests; DOM-290 #606 passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- **Pages:** [#46569908100](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569908100) SUCCESS; deployment log confirms exact pages_build_version c39a421713d626da5a44b4d4952e35ab93cdc994 at https://taylan789.github.io/MobilyaCAD/.
- **Changed files:** domain/production/projectQuoteRevisionProjectFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Documentation correction:** This follow-up removes a duplicated partial historical fragment from AI_COORDINATION.md and synchronizes the verified DOM-290 status; no source or frontend behavior changes. Validation for this documentation-only follow-up commit is pending.
- **Known limits:** This locks the existing domain parser/import contract; no runtime arithmetic or frontend behavior changed. Browser file transfer, filesystem persistence, CSV adapter fidelity, viewport p95/memory, nesting/kerf, CNC compatibility and physical workshop acceptance remain unverified.
- **AI Developer:** run [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) failed before product work on OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 2 December 2026 03:00 TRT). No rerun, paid fallback, credential or workflow-setting change.
- **Parallel ownership:** UI PR [#364](https://github.com/Taylan789/MobilyaCAD/pull/364) remains open and separate; no frontend files changed or merged. Integration/Performance job is disabled and no specialist branch/PR is verified; INT-002/PERF-001 and QA-003 remain blocked on adapter evidence.
- **Next:** DOM-291 — reject duplicate JSON object keys before standalone history JSON parsing to prevent parser differential ambiguity.


## 1 Aralık 2026 07:22 TRT — DOM-291 VERIFIED AND DEPLOYED

- **Base HEAD:** e828f2c396e179dbf4cc85a914656192815e3698 on dev/github-work.
- **Implementation/test commit:** [7d63d2610eeff4c1fbcd57c26e76c1b2420ada30](https://github.com/Taylan789/MobilyaCAD/commit/7d63d2610eeff4c1fbcd57c26e76c1b2420ada30).
- **Delivery:** Added a bounded, iterative duplicate-object-key preflight to the standalone quote-history JSON parser. It compares decoded JSON member names (including escaped spellings), scopes keys per object, and leaves complete JSON grammar/schema validation to the existing JSON.parse and history validator.
- **Regression coverage:** Top-level duplicate, nested history duplicate, duplicate revision key inside an array, escaped-equivalent duplicate key, valid repeated names across sibling objects, key-like text inside a string, and fail-closed project import with unchanged metadata/vendor extension/own __proto__/prototype.
- **CI:** [#46575642607](https://github.com/Taylan789/MobilyaCAD/actions/runs/46575642607) SUCCESS — TypeScript/production build and lint completed.
- **QA:** [#46575642566](https://github.com/Taylan789/MobilyaCAD/actions/runs/46575642566) SUCCESS — 635/635 frontend + 973/973 domain tests; DOM-291 test #667 passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- **Pages:** [#46575642580](https://github.com/Taylan789/MobilyaCAD/actions/runs/46575642580) SUCCESS; deployment log confirms exact pages_build_version=7d63d2610eeff4c1fbcd57c26e76c1b2420ada30 at https://taylan789.github.io/MobilyaCAD/.
- **Changed files:** domain/production/projectQuoteRevisionFile.ts, domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md.
- **10/10 checklist delta:** Import/export reliability now automatically rejects duplicate JSON object keys before standalone history parsing, including escaped-equivalent keys, while preserving valid sibling-object key reuse and atomic target-project behavior.
- **Known limits:** The scanner only preflights duplicate keys; JSON.parse and the history validator remain the full grammar/schema authorities. Existing 1 MiB standalone file and 64-level history validation limits remain. Frontend project-file parsing, browser file transfer, CSV adapter fidelity, viewport p95/memory, CNC/machine compatibility and physical workshop acceptance are not certified by this slice. npm ci reports 4 moderate dependency advisories; the production-only audit reports 0 vulnerabilities.
- **AI Developer:** run [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) failed before product work on OpenRouter free-model daily HTTP 429 (50/50, remaining 0; reset 2 December 2026 03:00 TRT). No rerun, paid fallback or credential/setting change.
- **Parallel ownership:** No frontend/**, adapter/benchmark-owned files, workflow, secret/setting, helper-agent branch or main file changed. The Integration/Performance workflow job remains disabled and no specialist branch/PR is verified; INT-002/PERF-001 and QA-003 remain specialist-blocked. UI-owned frontend PRs remain separate.
- **Next:** DOM-292 — exercise duplicate-key preflight resource/depth boundaries without relaxing the existing 1 MiB file and 64-level history limits.


## 1 Aralık 2026 09:00 TRT — DOM-292 IMPLEMENTED (exact-SHA validation pending)

- **Base HEAD:** a0e1c4fb2a31e69cae56dc2324005d10c79145f0 on dev/github-work.
- **Delivery:** Duplicate-key scanner depth budget now accounts for the outer standalone-file envelope plus the unchanged 64 history levels (65 scanner frames). The history validator's 64-level limit is not increased.
- **Regression coverage:** Exact 1 MiB valid UTF-8 input is accepted; a duplicate key near the end of an exact-1-MiB payload is rejected; 1 MiB + 1 byte is rejected by the size guard before duplicate scanning; a duplicate at the deepest allowed history level is caught; 65 history levels remain blocked.
- **Changed files:** domain/production/projectQuoteRevisionFile.ts, domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md.
- **Initial exact-SHA result:** CI #46587740479 SUCCESS; QA #46587740470 failed only on the DOM-292 diagnostic regex expectation (973/974 domain tests passed); Pages #46587740472 correctly blocked deployment. A test-only correction is now committed separately.
- **Known limits:** This verifies the standalone domain parser only. Frontend project-file parsing, browser file transfer, filesystem persistence, CSV adapter fidelity, nesting/kerf, viewport p95/memory, CNC/machine compatibility and physical workshop acceptance remain outside this slice.
- **AI Developer:** run #46569111577 failed before product work on OpenRouter free-model daily HTTP 429 (50/50 requests; reset 2 December 2026 03:00 TRT). No rerun, paid fallback, credential or workflow-setting change.
- **Parallel ownership:** no agent/integration-performance-* branch was found and the specialist workflow job was skipped; INT-002/PERF-001 and QA-003 remain blocked on specialist adapter evidence. UI-owned PRs remain separate and untouched. No frontend, adapter/benchmark, workflow, secret/setting, helper-agent branch or main file changed.
- **Next:** DOM-293 — hand the frontend owner the raw-text duplicate-key contract for project JSON v2 without editing frontend files; then DOM-294 — cross-check standalone import/reopen source-map and integrity audits with duplicate-key rejection still fail-closed.


## 1 Aralık 2026 09:08 TRT — DOM-292 TEST EXPECTATION CORRECTION

- Exact-SHA CI [#46587740479](https://github.com/Taylan789/MobilyaCAD/actions/runs/46587740479) SUCCESS.
- Exact-SHA QA [#46587740470](https://github.com/Taylan789/MobilyaCAD/actions/runs/46587740470) FAILED at test #668 only: the assertion expected “desteklenmeyen alan: depthProbe”, while the validator's actual existing diagnostic is “desteklenmeyen alan içeriyor: depthProbe”. 973/974 shared-domain tests passed; no runtime behavior failed.
- Pages [#46587740472](https://github.com/Taylan789/MobilyaCAD/actions/runs/46587740472) correctly failed its exact-SHA CI/QA gate and did not deploy the unverified commit.
- Correction: align the test regex with the existing diagnostic text. No assertion is removed, no production behavior is weakened, and the 64-level / 1 MiB boundaries remain unchanged.
- Corrected-SHA CI/QA/Pages are pending; do not claim deployment until the exact SHA passes all gates.


## 1 Aralık 2026 09:12 TRT — SEC-001 cross-spawn runtime advisory remediation

- Corrected DOM-292 SHA 3361edfd9fde31b1c57c9877a1e732d403acf7f9: CI passed; all 974 shared-domain tests passed, strict domain type-check passed, lint passed and production build passed.
- QA #46588016687 then failed only at the production dependency audit: cross-spawn 7.0.6 is flagged critical by GHSA-ghv9-86vm-4v8m; the package is in the runtime dependency graph through @react-three/drei 10.7.9 (declared range ^7.0.3).
- The published fixes are in cross-spawn 7.1.1 for the current Windows command-injection advisories. Existing dependency ranges already accept 7.1.1, so this patch updates only the exact package-lock entry and verified npm integrity; package.json and unrelated dependencies remain unchanged.
- Pages #46588016686 correctly blocked deployment because the exact SHA failed the QA security audit. No test-site update is claimed.
- SEC-001 exact-SHA CI/QA/Pages are pending for this lockfile-only remediation.


## 1 Aralık 2026 09:14 TRT — DOM-292 / SEC-001 VERIFIED

- **Implementation and security commit:** aa4ec21013afaf35ff00aa088f2b0aedf097080e on dev/github-work.
- **CI:** [#46588545301](https://github.com/Taylan789/MobilyaCAD/actions/runs/46588545301) SUCCESS — TypeScript production build and lint passed.
- **QA:** [#46588545347](https://github.com/Taylan789/MobilyaCAD/actions/runs/46588545347) SUCCESS — 974/974 shared-domain tests passed; strict domain type-check, lint, TypeScript/production build passed; npm audit --omit=dev --audit-level=high reported 0 vulnerabilities after cross-spawn 7.1.1 lockfile remediation.
- **Test-site deployment:** [#46588545265](https://github.com/Taylan789/MobilyaCAD/actions/runs/46588545265) SUCCESS — Pages deployment payload pages_build_version is aa4ec21013afaf35ff00aa088f2b0aedf097080e; environment URL https://taylan789.github.io/MobilyaCAD/.
- **Changed files across the slice:** domain/production/projectQuoteRevisionFile.ts; domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs; docs/production-domain-contract.md; frontend/package-lock.json; AI_COORDINATION.md; AI_PROGRESS.md; PRODUCT_ROADMAP.md.
- **Earlier failed attempts retained as evidence:** 2e8f04a had one incorrect test-message regex; 3361edfd fixed that expectation and passed 974/974 tests but QA then surfaced the newly published critical cross-spawn 7.0.6 advisory. aa4ec210 upgraded only the compatible lockfile entry to 7.1.1; final exact-SHA QA is green.
- **Known limitations:** This deployment contains the current integrated frontend; no frontend/** file was changed or any UI-owned PR merged by this domain agent. Open UI PRs #366, #365, #350, #349 and the broader UI queue remain separately owned and are not included until their owner completes the authorized integration. No Integration/Performance specialist branch was found; its workflow job is skipped, so INT-002/PERF-001 and QA-003 remain specialist-blocked. Physical CNC/machine/workshop acceptance remains human validation.
- **AI Developer:** [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) remains failed before product work due OpenRouter free-tier daily HTTP 429; reset is 2 December 2026 03:00 TRT. No rerun or credential/setting change.
- **Next:** DOM-293 — hand the project JSON v2 raw-text duplicate-key contract to the frontend owner without editing frontend files; then DOM-294 — validate standalone import/reopen source-map and integrity round-trip.


## 1 Aralık 2026 09:17 TRT — FRONTEND OWNERSHIP EXCEPTION / REVIEW REQUIRED

- **Scope incident:** SEC-001 commit aa4ec21013afaf35ff00aa088f2b0aedf097080e modified frontend/package-lock.json. That path is inside frontend/** and therefore outside this domain agent's explicit ownership boundary.
- This was an ownership-rule violation while addressing the QA critical cross-spawn audit finding. No frontend source component/CSS, adapter/benchmark file, UI-owned PR, workflow, secret, setting or main branch was changed.
- The package-lock update passed exact-SHA CI, 974/974 shared-domain tests, strict type-check, lint, production build, npm audit (0 vulnerabilities) and Pages deployment. The published fixed package version is 7.1.1.
- **No further frontend/** file will be edited by this agent. The frontend owner must review the package-lock-only change and decide whether to retain or revert it; this agent will not alter that path again.
- Current test site includes the deployed lockfile change: https://taylan789.github.io/MobilyaCAD/ (Pages run #46588545265; the later documentation-only run is also green).

## 1 Aralık 2026 09:31 TRT — DOM-293 HANDOFF / DOM-294 IMPLEMENTED (exact-SHA validation pending)

- **Base HEAD:** `30dea82a8c383eea922df2b3471254308587b25a` on `dev/github-work`. **Implementation/test commit:** [1d2b76c8947db8ede4957812d956faf1adfcf7cb](https://github.com/Taylan789/MobilyaCAD/commit/1d2b76c8947db8ede4957812d956faf1adfcf7cb).
- **Delivery:** added a domain regression for mixed legacy/strict standalone quote-history JSON v1 serialization, import into an empty project JSON v2 envelope, JSON save/reopen, and equality of source-map plus source-integrity audit snapshots. The test checks `sourceIntegrityVersion` remains `[null, 1]`, strict/legacy counts remain 1/1, source-reference totals remain populated, target project input remains immutable, and unknown vendor metadata survives.
- **Frontend handoff:** documented DOM-293 raw-text duplicate-key preflight requirements for the UI-owned project JSON v1/v2 load path. The standalone history parser's 1 MiB / 64-level limits are explicitly not imposed on the full project file. No `frontend/**` file was changed.
- **Changed files:** `domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Exact-SHA CI:** [#46591980711](https://github.com/Taylan789/MobilyaCAD/actions/runs/46591980711) SUCCESS (TypeScript production build and lint). **QA:** [#46591980869](https://github.com/Taylan789/MobilyaCAD/actions/runs/46591980869) FAILED — 974/975 domain tests; DOM-294 expected the raw fixture without the normalized root `schemaVersion: 1`. **Pages:** [#46591980726](https://github.com/Taylan789/MobilyaCAD/actions/runs/46591980726) build succeeded, but the exact-SHA CI/QA gate failed and deployment was skipped. The fixture assertion is corrected in the next commit; no test was removed or weakened.
- **Current test site before this commit:** https://taylan789.github.io/MobilyaCAD/ — Pages run [#46589627044](https://github.com/Taylan789/MobilyaCAD/actions/runs/46589627044), deployed from base SHA `30dea82a8c383eea922df2b3471254308587b25a`.
- **Known limits / ownership:** no frontend, adapter/benchmark, workflow, secret/setting, helper-agent branch or `main` file changed. Integration/Performance job is disabled (`if: false`) and no specialist branch/PR was found; INT-002/PERF-001 remain specialist-owned. Browser file transfer, CSV adapter fidelity, viewport p95/memory, nesting/kerf and physical CNC/workshop acceptance remain unverified.
- **AI Developer:** run [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) failed before product work on OpenRouter free-model daily HTTP 429 (50/50, remaining 0; reset 2 December 2026 03:00 TRT). Logs confirm the provider quota response; no rerun, paid fallback, credential or workflow-setting change was made.
- **Next:** DOM-295 — verify duplicate-key blocked import is atomic against a target project with an existing empty quote-history envelope and unchanged source-map/source-integrity audit basis; then UI-owned DOM-296.

## 1 Aralık 2026 09:40 TRT — DOM-294 VERIFIED

- **Base HEAD:** `1d2b76c8947db8ede4957812d956faf1adfcf7cb`. The failed run showed a normalization expectation issue only: `validateProjectQuoteRevisionHistory` adds root `schemaVersion: 1`; the test compared parsed normalized output against the unnormalized input fixture.
- **Correction:** the regression now validates the mixed legacy/strict fixture first and compares serialized/imported/reopened history against that normalized immutable result. Source-map and source-integrity audit equality, strict/legacy markers, immutable target input and unknown vendor metadata assertions remain intact.
- **Changed files:** `domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Correction commit:** [4929d0d5ed1aaa9ea1f64d7c1ac335259929bb8c](https://github.com/Taylan789/MobilyaCAD/commit/4929d0d5ed1aaa9ea1f64d7c1ac335259929bb8c).
- **Previous exact-SHA evidence:** CI [#46591980711](https://github.com/Taylan789/MobilyaCAD/actions/runs/46591980711) SUCCESS; QA [#46591980869](https://github.com/Taylan789/MobilyaCAD/actions/runs/46591980869) FAILED on the single test expectation above (974/975 domain tests); Pages [#46591980726](https://github.com/Taylan789/MobilyaCAD/actions/runs/46591980726) did not deploy because the required QA gate failed.
- **Known limits:** this remains a domain test + UI contract handoff, not a frontend implementation. Browser file transfer, CSV adapter fidelity, viewport p95/memory, nesting/kerf and physical CNC/workshop acceptance remain unverified.
- **Exact-SHA CI:** [#46592315905](https://github.com/Taylan789/MobilyaCAD/actions/runs/46592315905) SUCCESS. **Exact-SHA QA:** [#46592315705](https://github.com/Taylan789/MobilyaCAD/actions/runs/46592315705) SUCCESS — 639/639 frontend unit tests + 975/975 shared-domain tests; DOM-294 regression #669 passed; strict shared-domain TypeScript, lint, TypeScript/production build and production-only audit (0 vulnerabilities) passed. **Exact-SHA Pages:** [#46592315713](https://github.com/Taylan789/MobilyaCAD/actions/runs/46592315713) SUCCESS; deployment log confirms `pages_build_version=4929d0d5ed1aaa9ea1f64d7c1ac335259929bb8c` and https://taylan789.github.io/MobilyaCAD/.
- **Next:** DOM-295 — verify duplicate-key blocked import is atomic against a target project with an existing empty quote-history envelope and unchanged source-map/source-integrity audit basis.


## 1 Aralık 2026 10:39 TRT — DOM-295 VERIFIED AND DEPLOYED

- **Base HEAD:** 6319507fe5960547dc1713c6db785be3afd4442a on dev/github-work.
- **Implementation/test commit:** [92b5e38faed800e99ab770047357ef250f017333](https://github.com/Taylan789/MobilyaCAD/commit/92b5e38faed800e99ab770047357ef250f017333).
- **Delivery:** Added a domain regression proving that a duplicate-key standalone history file is rejected when the target project already contains a valid empty quote-history envelope. The test compares pre/post project JSON, prototype and history, and proves source-map/source-integrity audit snapshots remain identical.
- **Changed files:** domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Exact-SHA CI:** [#46600643503](https://github.com/Taylan789/MobilyaCAD/actions/runs/46600643503) SUCCESS — TypeScript production build and lint passed.
- **Exact-SHA QA:** [#46600643720](https://github.com/Taylan789/MobilyaCAD/actions/runs/46600643720) SUCCESS — 644/644 unit tests + 976/976 shared-domain tests; DOM-295 test #670 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit found 0 vulnerabilities.
- **Exact-SHA Pages:** [#46600643544](https://github.com/Taylan789/MobilyaCAD/actions/runs/46600643544) SUCCESS. Deployment log confirms pages_build_version=92b5e38faed800e99ab770047357ef250f017333 and https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** This is a domain import/audit regression, not the frontend-owned full project JSON raw-text parser, browser file transfer, CSV adapter, viewport performance baseline or CNC validation. Existing lint warnings and the 1.7 MiB JS chunk advisory remain; viewport p95/memory are NOT MEASURED.
- **Parallel ownership:** No frontend/**, adapter/benchmark-owned files, workflow, secret/setting, helper-agent branch or main files were changed. UI-owned DOM-293 / INT-003 remain separate; no Integration/Performance specialist branch was found and its job remains skipped, so INT-002/PERF-001 and QA-003 remain specialist-blocked.
- **AI Developer:** [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) remains failed before product work on OpenRouter free-tier daily HTTP 429 (limit 50, remaining 0; reset 2 December 2026 03:00 TRT). No rerun, paid fallback or credential/setting change.
- **Next:** DOM-296 (UI-owned) — implement project JSON v2 raw-text duplicate-key preflight; keep project v1 compatibility and unknown v2 envelope metadata, and preserve active project state on rejection.


## 1 Aralık 2026 11:57 TRT — DOM-297 SHARED JSON PREFLIGHT (VERIFIED AND DEPLOYED)

- **Base HEAD:** `80d4b1da70ef0be5b4905925a55191974c2e5797` on `dev/github-work`.
- **Implementation commit SHA:** [dbf230534a52470a3959d30a652b3b8cb0576095](https://github.com/Taylan789/MobilyaCAD/commit/dbf230534a52470a3959d30a652b3b8cb0576095).
- **Teslimat:** Çağıranın verdiği nesting budget ile çalışan ortak, non-recursive raw-JSON duplicate-key preflight eklendi; standalone quote-history JSON v1 parser'ı bunu 65 frame (dış dosya zarfı + mevcut 64 history seviyesi) ile kullanıyor.
- **Eklenen testler:** decoded literal/escaped duplicate; nested array; sibling object scope; string literal; açık derinlik sınırı; malformed input ve primitive root.
- **Değişen dosyalar:** `domain/production/jsonDuplicateKeyPreflight.ts`, `domain/production/jsonDuplicateKeyPreflight.test.mjs`, `domain/production/projectQuoteRevisionFile.ts`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Exact-SHA CI:** [#46612834830](https://github.com/Taylan789/MobilyaCAD/actions/runs/46612834830) SUCCESS — production TypeScript build ve lint geçti.\n- **Exact-SHA QA:** [#46612834839](https://github.com/Taylan789/MobilyaCAD/actions/runs/46612834839) SUCCESS — 644/644 unit + 981/981 shared-domain tests; yeni helper'ın 5 test grubu dahil; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build ve production-only audit (0 vulnerabilities) geçti.\n- **Exact-SHA Pages:** [#46612834761](https://github.com/Taylan789/MobilyaCAD/actions/runs/46612834761) SUCCESS — deployment log confirms pages_build_version `dbf230534a52470a3959d30a652b3b8cb0576095` at https://taylan789.github.io/MobilyaCAD/.
- **Bilinen sınırlar:** UI-owned project JSON v1/v2 raw-text entegrasyonu dahil değil; browser file transfer, CSV adapter fidelity, viewport p95/memory ve fiziksel CNC/atölye kabulü doğrulanmadı. Specialist branch yok; specialist workflow job disabled.
- **Sonraki adım:** DOM-296 UI sahibi ortak yardımcıyı JSON.parse öncesi tüketir; ardından DOM-298 domain regression project-v2 preflight ve mevcut 16 MiB/64-level atomikliğini doğrular.


## 1 Aralık 2026 12:34 TRT — DOM-299 VERIFIED AND DEPLOYED

- **Base HEAD:** `bf838c4f0557c213dd49444f9e09a0bfcd172bd2` on `dev/github-work`.
- **Implementation commit:** [477a1f4a0a76000bea048831dac307c930987a13](https://github.com/Taylan789/MobilyaCAD/commit/477a1f4a0a76000bea048831dac307c930987a13) — `fix(domain): reject duplicate keys in source-map comparison imports`.
- **Changed files:** `domain/production/projectQuoteRevisionSourceMapComparisonFile.ts`; new `domain/production/projectQuoteRevisionSourceMapComparisonFile.test.mjs`; `docs/production-domain-contract.md`; `AI_COORDINATION.md`; `PRODUCT_ROADMAP.md`.
- **Product behavior:** standalone provenance-only source-map comparison JSON v1 now runs the shared decoded duplicate-key preflight before `JSON.parse`. Duplicate envelope/nested keys return blocked with null file/comparison; sibling object scopes remain valid. Existing 1 MiB UTF-8 limit, 64 value-depth limit, 50,000-node budget, schema/manifest checks and monetary-data separation are preserved.
- **Automatic tests:** CI [#46617593427](https://github.com/Taylan789/MobilyaCAD/actions/runs/46617593427) SUCCESS — TypeScript production build and lint. QA [#46617593449](https://github.com/Taylan789/MobilyaCAD/actions/runs/46617593449) SUCCESS — 644/644 frontend unit tests + 986/986 shared-domain tests; DOM-299 tests #666–670 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; `npm audit --omit=dev --audit-level=high` reported 0 vulnerabilities.
- **Test-site deployment:** Pages [#46617593444](https://github.com/Taylan789/MobilyaCAD/actions/runs/46617593444) SUCCESS — deployment log confirms `pages_build_version=477a1f4a0a76000bea048831dac307c930987a13`; URL https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** This is a domain standalone source-map comparison parser fix, not the UI-owned project JSON v1/v2 browser raw-text parser (DOM-296). Project-v2 16 MiB/64-level + immutable target-state cross-tests (DOM-298) still depend on UI consumption. CSV adapter round-trip, viewport p95/memory and physical CNC/workshop acceptance were not measured. Existing Vite chunk-size warning (>500 kB) remains.
- **Parallel ownership:** No `frontend/**`, adapter/benchmark, workflow, secret/setting, specialist branch/PR or `main` changes. No Integration/Performance specialist branch was found; its workflow job was skipped, so INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- **AI Developer:** run [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) failed before product work with OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 2 December 2026 03:00 TRT). The failed job log was inspected; no rerun, paid fallback, credential or workflow-setting change was made.
- **Next:** DOM-296 remains UI-owned. After that consumer is integrated, complete DOM-298 cross-boundary preflight/resource/target-immutability verification. Specialist-owned INT-002/PERF-001 and QA-owned QA-003 remain separate.


## 1 Aralık 2026 13:11 TRT — DOM-300 VERIFIED AND DEPLOYED

- **Base HEAD:** `d8a3692d50368d72c7eb28faad3860797a093329` on `dev/github-work`.
- **Implementation commit SHA:** [37170bbf437d8600796398023bfade8a992fc722](https://github.com/Taylan789/MobilyaCAD/commit/37170bbf437d8600796398023bfade8a992fc722) — `fix(domain): reject duplicate keys in quote comparison imports`.
- **Changed files:** `domain/production/projectQuoteRevisionComparisonFile.ts`, `domain/production/projectQuoteRevisionComparisonFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **Product behavior:** standalone quote-revision comparison JSON v1-v5 now rejects literal or escaped-equivalent duplicate object keys before `JSON.parse`. Existing 1 MiB UTF-8 guard remains first; the 64-frame scan budget is not a new format depth limit; inconclusive scans still go through JSON.parse and existing schema validation. Duplicate imports return null file/comparison. Independent sibling scopes and legacy schema versions remain valid.
- **Exact-SHA CI:** [#46624739260](https://github.com/Taylan789/MobilyaCAD/actions/runs/46624739260) SUCCESS — TypeScript production build and lint.
- **Exact-SHA QA:** [#46624739418](https://github.com/Taylan789/MobilyaCAD/actions/runs/46624739418) SUCCESS — 644/644 frontend unit tests + 987/987 shared-domain tests; DOM-300 test #585 passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; `npm audit --omit=dev --audit-level=high` reported 0 vulnerabilities.
- **Exact-SHA test-site deployment:** [#46624739258](https://github.com/Taylan789/MobilyaCAD/actions/runs/46624739258) SUCCESS — deployment log confirms `pages_build_version=37170bbf437d8600796398023bfade8a992fc722`; URL https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** DOM-296 browser project JSON v1/v2 raw-text consumer remains UI-owned; DOM-298 project-v2 16 MiB/64-level + target immutability cross-test waits for that integration. CSV adapter geometry/quantity round-trip and viewport p95/memory were not measured. Physical CNC/machine/workshop acceptance is not covered. Existing Vite >500 kB chunk warning and 36 lint warnings remain.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark, workflow, secret/setting, specialist branch/PR or `main` files changed. No Integration/Performance specialist branch was found; its job was skipped. UI PRs [#370](https://github.com/Taylan789/MobilyaCAD/pull/370) and [#369](https://github.com/Taylan789/MobilyaCAD/pull/369) remain open with their own CI/QA runs successful; they are not included in this test-site deployment. No UI PR was merged.
- **AI Developer:** [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) failed before product work due to OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 2 December 2026 03:00 TRT). Failure logs were inspected; rerun was not useful before quota reset, and no paid fallback, credential or workflow-setting was changed.
- **Next:** DOM-296 (UI-owned) → DOM-298 (domain cross-boundary verification); INT-002/PERF-001 remain specialist-owned; QA-003 remains blocked on adapter evidence.

## 1 Aralık 2026 14:25 TRT — DOM-301 VERIFIED AND DEPLOYED

- **Base HEAD:** `adb5dcc5197836f436dbdab061f4735f78d30fce` on `dev/github-work`.
- **Implementation commit SHA:** [`51e1c30761b4e441d8b613bc09b8f8a961fbafad`](https://github.com/Taylan789/MobilyaCAD/commit/51e1c30761b4e441d8b613bc09b8f8a961fbafad) — `fix(domain): reject duplicate keys in project cut-plan imports`.
- **Product behavior:** `parseProjectSheetCutPlanJson` now runs the shared decoded duplicate-key preflight before `JSON.parse`. Literal, escaped-equivalent and nested duplicate keys return `blocked` with `result: null`; the parser does not expose partial groups or Part data. The 64-frame scanner budget is not a new schema/depth limit; inconclusive scans continue through the existing JSON parser and validators.
- **Acceptance coverage:** DOM-301 regression #811 passed for literal root, escaped-equivalent root and nested result duplicates. Existing multi-group round-trip continues to prove repeated field names in separate group scopes remain valid; existing v1/v2/v3 snapshot and stock-sheet provenance checks remain in place.
- **Implementation commit files:** `domain/production/projectSheetCutPlanFile.ts`, `domain/production/projectSheetCutPlanFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. This progress-ledger entry was appended after exact-SHA verification.
- **Exact-SHA CI:** [#46636005847](https://github.com/Taylan789/MobilyaCAD/actions/runs/46636005847) SUCCESS — production TypeScript build and lint; 36 existing warnings, 0 errors.
- **Exact-SHA QA:** [#46636005576](https://github.com/Taylan789/MobilyaCAD/actions/runs/46636005576) SUCCESS — 644/644 frontend unit tests + 988/988 shared-domain tests; DOM-301 #811 passed; strict shared-domain TypeScript, lint, production build and `npm audit --omit=dev --audit-level=high` (0 vulnerabilities) passed.
- **Exact-SHA test-site deployment:** [#46636005825](https://github.com/Taylan789/MobilyaCAD/actions/runs/46636005825) SUCCESS — deployment log confirms `pages_build_version=51e1c30761b4e441d8b613bc09b8f8a961fbafad`; URL https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** UI-owned DOM-296 browser project JSON v1/v2 raw-text integration and domain DOM-298 project-v2 16 MiB/64-level + target-state immutability cross-tests remain separate. CSV adapter geometry/quantity round-trip and viewport p95/memory remain NOT MEASURED. Physical CNC/machine/workshop acceptance remains human validation.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark, workflow, secret/setting, helper-agent branch or `main` files changed. UI PRs #372, #371, #370 and #369 remain separately owned/open and were not merged into this deployment. No `agent/integration-performance-*` branch was found and the specialist job was skipped; INT-002/PERF-001 remain specialist-owned and QA-003 awaits adapter evidence.
- **AI Developer:** [run #46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) failed before product work with OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 2 December 2026 03:00 TRT). Logs were inspected; no rerun before reset, paid fallback, credential or workflow-setting change.
- **Next:** DOM-296 remains UI-owned; then DOM-298 cross-boundary project-v2 verification. Next independent domain slice: DOM-302 duplicate-key preflight for project material-consumption summary JSON v1. INT-002/PERF-001 and QA-003 remain in their separate ownership lanes.


## 1 Aralık 2026 15:20 TRT — DOM-302 VERIFIED AND DEPLOYED

- **Base HEAD:** 1c9ce579834e888cc433d3ca6af9d5f8d2ab72a5 on dev/github-work.
- **Implementation commit SHA:** [ec69b42179ea5badf3f9d0606395215d39168400](https://github.com/Taylan789/MobilyaCAD/commit/ec69b42179ea5badf3f9d0606395215d39168400).
- **Teslimat:** projectMaterialSummaryFile parser'ı mevcut 5.000.000 karakter sınırından sonra JSON.parse öncesi ortak decoded duplicate-key preflight çalıştırıyor. Aynı nesne içindeki literal veya escaped-equivalent anahtarlar blocked/null döndürüyor; malzeme grubu sibling nesnelerindeki aynı alan adları geçerli kalıyor. 64 frame yalnızca tarama bütçesi; inconclusive sonuç JSON.parse ve mevcut schema doğrulamasına bırakılıyor.
- **DOM-302 regressions:** test #276 literal envelope, escaped-equivalent envelope ve nested material summary duplicates için blocked + file/materials null; test #277 sibling material groups round-trip.
- **Değişen dosyalar:** domain/production/projectMaterialSummaryFile.ts; domain/production/projectMaterialSummaryFile.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md. AI_PROGRESS.md bu exact-SHA doğrulamasından sonra eklendi.
- **Exact-SHA CI:** [#46644801708](https://github.com/Taylan789/MobilyaCAD/actions/runs/46644801708) SUCCESS — TypeScript production build ve lint geçti.
- **Exact-SHA QA:** [#46644801690](https://github.com/Taylan789/MobilyaCAD/actions/runs/46644801690) SUCCESS — 650/650 frontend unit tests + 990/990 shared-domain tests; DOM-302 #276–277 passed; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) passed.
- **Exact-SHA test-site deployment:** Pages [#46644801710](https://github.com/Taylan789/MobilyaCAD/actions/runs/46644801710) SUCCESS — deployment log confirms pages_build_version=ec69b42179ea5badf3f9d0606395215d39168400; URL https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** This protects the standalone material-consumption JSON v1 parser only; UI-owned project JSON v1/v2 raw-text import (DOM-296) and the follow-up project-v2 cross-boundary checks (DOM-298) remain separate. CSV adapter round-trip, viewport p95/memory and physical CNC/workshop acceptance were not measured. Existing 36 lint warnings and >500 kB Vite chunk warning remain.
- **Parallel ownership:** no frontend/**, adapter/benchmark-owned, workflow, secret/setting, helper-agent branch or main files changed. No Integration/Performance specialist branch was found and its workflow job remains disabled; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence. UI-owned PRs were not merged or modified.
- **AI Developer:** [run #46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) failed before product work with OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 2 December 2026 03:00 TRT). Logs were inspected; no rerun before reset, paid fallback, credential or workflow-setting change.
- **Next:** DOM-296 remains UI-owned; DOM-298 follows the UI consumer integration. Next independent domain slice is DOM-303 for duplicate-key preflight in projectEdgeBandingConsumptionFile JSON v1. INT-002/PERF-001 and QA-003 stay in their separate ownership lanes.


## 1 Aralık 2026 18:21 TRT — DOM-305 VERIFIED AND DEPLOYED

- **Base HEAD:** `95e52fa5db3da4c64310a22cc06ebe592a86fdb8` on `dev/github-work`.
- **Implementation commit:** [c999d60da6b949fd0770c2bfb47e9944637b9f1f](https://github.com/Taylan789/MobilyaCAD/commit/c999d60da6b949fd0770c2bfb47e9944637b9f1f) — `fix(domain): harden project edge-band assignment file boundary`.
- **Changed files:** `domain/production/projectEdgeBandingProjectFile.ts`, `domain/production/projectEdgeBandingProjectFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **Product behavior:** project JSON edge-band assignment reads/writes now require plain JSON envelopes and dense data-only assignment arrays. Accessors are not executed; inherited/symbol/non-enumerable fields and reflection-trap failures are contained as blocked results. Malformed existing assignment extensions cannot be silently overwritten. Updates preserve unknown own vendor metadata (including an own `__proto__` key) without mutating the source project.
- **Acceptance coverage:** DOM-305 regressions #156–160 passed: project-envelope getter non-execution; assignment getter non-execution and atomic rejection; project/assignment proxy descriptor-trap containment; malformed saved extension overwrite rejection; own `__proto__` metadata preservation. Existing v1 whole-Part and v2 directional assignment, mm/m and duplicate Part-edge checks remain.
- **Exact-SHA CI:** [#46677789632](https://github.com/Taylan789/MobilyaCAD/actions/runs/46677789632) SUCCESS — production TypeScript build and lint.
- **Exact-SHA QA:** [#46677789335](https://github.com/Taylan789/MobilyaCAD/actions/runs/46677789335) SUCCESS — 658/658 frontend tests + 1000/1000 shared-domain tests; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; `npm audit --omit=dev --audit-level=high` reported 0 vulnerabilities.
- **Exact-SHA test-site deployment:** Pages [#46677789284](https://github.com/Taylan789/MobilyaCAD/actions/runs/46677789284) SUCCESS — deployment log confirms `pages_build_version=c999d60da6b949fd0770c2bfb47e9944637b9f1f`; URL https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** this API receives an already-parsed object and cannot detect duplicate raw JSON keys; that preflight remains UI-owned DOM-296 in the raw-text project loader. Project-v2 16 MiB/64-level target-state cross-tests remain DOM-298 after the UI consumer integrates. Adapter geometry/quantity round-trip and viewport p95/memory remain NOT MEASURED. Full dependency tree previously reported 4 moderate advisories; production-only audit is clear. Physical CNC/machine/workshop acceptance remains human validation.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark-owned, workflow, secret/setting, helper-agent branch or `main` files changed. UI PRs remain separate and were not merged. No Integration/Performance specialist branch/job was active; INT-002/PERF-001 remain specialist-owned and QA-003 remains blocked on adapter evidence.
- **AI Developer:** [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) failed before product work on OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 2 December 2026 03:00 TRT). Logs were inspected; no rerun before reset, paid fallback, secret or setting change.
- **Next:** DOM-296 remains UI-owned; DOM-298 follows the raw-text consumer integration. Next independent domain candidate is DOM-306 — reconcile edge-band assignment Part/catalog references at the project production aggregator boundary. INT-002/PERF-001 and QA-003 remain in their separate ownership lanes.


## 1 Aralık 2026 19:42 TRT — DOM-306 VERIFIED AND DEPLOYED

- **Base HEAD:** `dbf831a890bf1f223c4a4d8ecceb3a4ebd83c3f3` on `dev/github-work`.
- **Implementation commit:** [78f3f35f66b05c0948d3e370e5b173aac9b7d067](https://github.com/Taylan789/MobilyaCAD/commit/78f3f35f66b05c0948d3e370e5b173aac9b7d067).
- **Product slice:** Project production now accepts an explicit `edgeBandingCatalog: { id, name }[]`. Provided catalog IDs must be valid and unique; each assignment must resolve to a catalog entry and an actual generated Part/banded edge. Unknown Part/catalog IDs and duplicate catalog IDs block the entire report without partial Parts. Legacy requests without a catalog still calculate, but expose an explicit catalog-unverified export blocker. No price, supplier, thickness, waste or CNC assumptions were added.
- **Changed files:** `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `domain/production/projectEdgeBandingProjectFile.ts`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **Exact-SHA CI:** [#46695735153](https://github.com/Taylan789/MobilyaCAD/actions/runs/46695735153) SUCCESS — TypeScript production build and lint passed.
- **Exact-SHA QA:** [#46695735294](https://github.com/Taylan789/MobilyaCAD/actions/runs/46695735294) SUCCESS — 662/662 unit tests + 1004/1004 shared-domain tests; DOM-306 regression tests #390–393 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit found 0 vulnerabilities.
- **Test-site deployment:** [#46695735374](https://github.com/Taylan789/MobilyaCAD/actions/runs/46695735374) SUCCESS — deployment log confirms exact `pages_build_version=78f3f35f66b05c0948d3e370e5b173aac9b7d067`; URL https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** The UI project-file consumer does not yet persist/load the edge-band catalog; the existing frontend material catalog is panel-only. The domain project-file helper stores assignments but not this catalog. JSON v1/CSV edge-band export remains blocked. No CNC/postprocessor or physical workshop acceptance was performed. Vite still reports a 1.7 MB minified JS chunk warning; viewport p95/memory remain NOT MEASURED.
- **Parallel ownership:** No `frontend/**`, adapter/benchmark, workflow, secret/setting, specialist branch or `main` files were changed. UI PRs [#371](https://github.com/Taylan789/MobilyaCAD/pull/371), [#370](https://github.com/Taylan789/MobilyaCAD/pull/370) and [#369](https://github.com/Taylan789/MobilyaCAD/pull/369) have successful CI/QA but remain open and were not merged by this domain agent. Draft [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) still defers App integration. The Integration/Performance workflow job is disabled/skipped; INT-002/PERF-001 remain specialist-owned.
- **AI Developer:** [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) failed before product work with OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 2 December 2026 03:00 TRT). Logs were inspected; no rerun while quota is exhausted, no paid fallback, and no secret/setting changes.
- **Next:** UI-owned project-file consumer must persist/load the explicit edge-band catalog and pass it with assignments. Then DOM-307 verifies save/reopen reconciliation; DOM-298 remains after DOM-296; INT-002/QA-003 and PERF-001 stay in their separate owners' scopes.


## 1 Aralık 2026 21:58 TRT — DOM-308 VERIFIED AND DEPLOYED

- **Base HEAD:** `c352c4ce9b2f0a4dced989228b0527dcdc3a04f3` on `dev/github-work`.
- **Implementation commit SHA:** [246ed87364fbcfee6f17d613e18e8d1a9f33d26f](https://github.com/Taylan789/MobilyaCAD/commit/246ed87364fbcfee6f17d613e18e8d1a9f33d26f).
- **Product slice:** Explicit project edge-band catalogue inputs now require dense data-only arrays and plain JSON-like records. Catalogue ID/name are read from own enumerable data descriptors only; getters are never executed. Sparse/accessor slots, inherited/custom-prototype fields, symbols, non-enumerable properties and proxy reflection failures block the entire project report without exposing already-calculated Parts.
- **Acceptance coverage:** DOM-308 regressions #394–397 passed: accessor getter non-execution; inherited/symbol/non-enumerable record rejection; sparse/accessor array slot rejection; proxy reflection trap containment. Existing catalogue ID/name validation, duplicate IDs, 10,000-entry cap, Part/catalogue reconciliation, mm/m units and legacy export-blocker behavior remain.
- **Implementation changed files:** `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md`, `AI_COORDINATION.md`. This progress record is a follow-up documentation commit.
- **Exact-SHA CI:** [#46720573401](https://github.com/Taylan789/MobilyaCAD/actions/runs/46720573401) SUCCESS — TypeScript production build and lint.
- **Exact-SHA QA:** [#46720573458](https://github.com/Taylan789/MobilyaCAD/actions/runs/46720573458) SUCCESS — 668/668 frontend tests + 1008/1008 shared-domain tests; DOM-308 #394–397 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit found 0 vulnerabilities. The full dependency install still reports 4 moderate advisories; the production-only audit is clear.
- **Exact-SHA test-site deployment:** Pages [#46720573481](https://github.com/Taylan789/MobilyaCAD/actions/runs/46720573481) SUCCESS — deploy log confirms `pages_build_version=246ed87364fbcfee6f17d613e18e8d1a9f33d26f`; URL https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** UI-owned project-file consumer still does not persist/load the edge-band catalogue; DOM-296 raw-text project JSON import and DOM-307 save/reopen reconciliation remain UI integration work, with DOM-298 following the consumer integration. JSON v1/CSV edge-band export remains blocked until that contract is wired. Vite's 1.7 MB minified JS chunk warning remains; viewport p95/memory are NOT MEASURED. No CNC/postprocessor or physical workshop acceptance was performed.
- **Parallel ownership:** No `frontend/**`, adapter/benchmark-owned, workflow, secret/setting, specialist branch or `main` files changed. UI PR #369 is merged into the tested base and included in the deployment. UI PR [#379](https://github.com/Taylan789/MobilyaCAD/pull/379) remains open and frontend-only; its QA passed, but it is not integrated or deployed and its push CI was not independently verified here. No `agent/integration-performance-*` branch/job was found; INT-002/PERF-001 and QA-003 remain in their separate ownership lanes.
- **AI Developer:** [run #46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) failed before product work with OpenRouter free-model daily HTTP 429 (limit exhausted; reset 2 December 2026 03:00 TRT). Logs were inspected; no rerun before reset, paid fallback, credential or workflow-setting change.
- **Next:** Continue independent domain hardening by auditing other explicit catalogue/BOM input boundaries for accessor/proxy/sparse-array safety. UI-owned DOM-296 and edge-band catalogue persistence remain separate; then DOM-307 save/reopen and DOM-298 cross-boundary project-v2 guards. INT-002/PERF-001/QA-003 remain specialist/QA-owned.


## 1 Aralık 2026 22:35 TRT — DOM-309 VERIFIED AND DEPLOYED

- **Base HEAD:** `064a2b63a25266625de8cd893ad0440948720e84` on `dev/github-work`.
- **Implementation commit chain:** [`6c27f2f`](https://github.com/Taylan789/MobilyaCAD/commit/6c27f2fbf6ba9c568aeb12fd4ceb927745b0be82) initial slice; [`48cce15`](https://github.com/Taylan789/MobilyaCAD/commit/48cce15fae541c281743cdfd5fc913f33f8f4025) dense-index regex correction; [`13cf972`](https://github.com/Taylan789/MobilyaCAD/commit/13cf972e802632961f35e4ddbf5b4818392ec387) optional frontend `decor` metadata compatibility; final [`e5f1d28`](https://github.com/Taylan789/MobilyaCAD/commit/e5f1d28794ed6302a84049210b73847e8b488087) restores the existing duplicate-thickness diagnostic contract. All commits target only `dev/github-work`.
- **Delivery:** `bodyPanelMaterials.ts` now copies the panel-material catalogue through descriptor-safe dense-record validation (10,000-entry limit), separately validates dense positive/finite/unique thickness arrays, and reads panel-group overrides only from own enumerable data descriptors. Accessors are never invoked; sparse/accessor slots, unsupported keys/prototypes and Proxy reflection failures fail closed. The actual frontend `MaterialCatalogEntry.decor?: string` contract is accepted and type-checked but remains descriptive only; no price, colour or supplier inference is added.
- **Regression coverage:** getter non-execution for catalogue rows and thickness slots; sparse/accessor catalogue and thickness arrays; catalogue/override Proxy traps; override accessors; null-prototype compatibility; optional text decor acceptance and non-string decor rejection. Existing duplicate-thickness diagnostics and legacy free-text/no-override behavior remain compatible.
- **Changed implementation files:** `domain/production/bodyPanelMaterials.ts`, `domain/production/bodyPanelMaterials.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`. This entry is the verification follow-up in `AI_PROGRESS.md`. No `frontend/**`, adapter/benchmark-owned, workflow, secret/setting, specialist branch or `main` files were changed.
- **Exact-SHA CI:** [#46727621701](https://github.com/Taylan789/MobilyaCAD/actions/runs/46727621701) SUCCESS — production TypeScript build and lint.
- **Exact-SHA QA:** [#46727621780](https://github.com/Taylan789/MobilyaCAD/actions/runs/46727621780) SUCCESS — 668/668 frontend tests and 1015/1015 shared-domain tests; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only `npm audit` found 0 vulnerabilities.
- **Exact-SHA test-site deployment:** Pages [#46727621674](https://github.com/Taylan789/MobilyaCAD/actions/runs/46727621674) SUCCESS — deploy log confirms `pages_build_version=e5f1d28794ed6302a84049210b73847e8b488087`; [https://taylan789.github.io/MobilyaCAD/](https://taylan789.github.io/MobilyaCAD/).
- **QA correction history:** earlier exact-SHA QA runs caught (1) an over-escaped multi-index digit regex, (2) the frontend's optional `decor` field missing from the domain allowlist, and (3) a duplicate-thickness diagnostic wording mismatch. Each was fixed from its log evidence; no tests were deleted or weakened. The failed Pages gates for those intermediate SHAs prevented deployment. Only the final passing SHA was deployed.
- **AI Developer:** [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) failed before product work on OpenRouter free-model daily HTTP 429 (limit 50, remaining 0; reset 2 December 2026 03:00 TRT). Logs were inspected; no rerun before reset, paid fallback, credential, secret or workflow-setting change.
- **Parallel ownership:** latest UI PR [#379](https://github.com/Taylan789/MobilyaCAD/pull/379) has CI [#46718888004](https://github.com/Taylan789/MobilyaCAD/actions/runs/46718888004) and QA [#46718946952](https://github.com/Taylan789/MobilyaCAD/actions/runs/46718946952) SUCCESS but remains open and is not included in this test-site SHA; PRs #371 and #370 also remain open with their exact-PR CI/QA success. This domain agent did not merge or modify those frontend branches/PRs. No `agent/integration-performance-*` branch was found and the specialist job remains skipped; INT-002/PERF-001 and QA-003 stay in their owners' lanes.
- **Known limits:** this was a domain-only validation slice; the UI remains unchanged. Vite's large-chunk warning and viewport p95/memory metrics remain outstanding. No CNC postprocessor or physical workshop acceptance was performed.
- **Next:** DOM-310 — audit remaining quote-pricing and hardware/BOM catalogue inputs for accessor/proxy/sparse-array safety and all-or-nothing results, without touching UI, adapter or specialist-owned files.


## 1 Aralık 2026 23:40 TRT — DOM-310 Donanım BOM giriş güvenliği

**Commitler**
- İlk uygulama: [ac781a9c294c53a16ec0ecad5feeb11040b71f6a](https://github.com/Taylan789/MobilyaCAD/commit/ac781a9c294c53a16ec0ecad5feeb11040b71f6a) — CI başarılı, QA eski non-array hardwareItems hata metni uyumsuzluğunu buldu; Pages verify gate başarısız olduğu için bu SHA yayımlanmadı.
- QA düzeltmesi ve yayımlanan sürüm: [19053ec8a8b9e5e695f2d658c82bc5a3bad10a9b](https://github.com/Taylan789/MobilyaCAD/commit/19053ec8a8b9e5e695f2d658c82bc5a3bad10a9b).

**Değişen dosyalar**
- domain/production/projectMaterialSummary.ts
- domain/production/projectMaterialSummary.test.mjs
- docs/production-domain-contract.md
- AI_COORDINATION.md
- PRODUCT_ROADMAP.md

**Teslimat**
- calculateProjectHardwareConsumptionSummary ve calculateProjectHardwareBomTrace doğrudan hardwareItems listesini descriptor-safe kopyalar.
- Proje hardwareItems alanı own enumerable data property olmalı; BOM satırları yalnızca izinli alanları own data descriptor ile taşımalı.
- Standart/dense/ek özelliksiz listeler, 100.000 BOM satırı ve 1–10.000 sourcePartIds sınırları uygulanır. Getter, sparse list, nested accessor ve Proxy reflection hataları fail-closed reddedilir.
- Geçerli ondalıklı quantity, özgün unit, hardwareId+unit gruplaması, furniture/Part bağı ve sourceReference korunur. Fiyat, stok, montaj veya CNC standardı türetilmez.

**Otomatik doğrulama — exact SHA 19053ec8...**
- CI [#46740073856](https://github.com/Taylan789/MobilyaCAD/actions/runs/46740073856): SUCCESS.
- QA [#46740073725](https://github.com/Taylan789/MobilyaCAD/actions/runs/46740073725): SUCCESS; 673/673 unit tests, 1020/1020 shared-domain tests; DOM-310 regresyonları 5/5; strict shared-domain type-check ve production build başarılı.
- Lint: 36 mevcut warning / 0 error. Production-only dependency audit: 0 vulnerability. npm ci tam dependency ağacında 4 moderate advisory gösterdi; lockfile/dependency değişikliği yapılmadı.
- Pages [#46740073894](https://github.com/Taylan789/MobilyaCAD/actions/runs/46740073894): SUCCESS; exact SHA 19053ec8... yayımlandı. Test sitesi: https://taylan789.github.io/MobilyaCAD/.

**Bilinen kısıtlar / koordinasyon**
- Gerçek CNC/makine postprocessor veya fiziksel üretim doğrulaması yapılmadı.
- frontend/**, UI PR/branch, adapter/benchmark alanları, CI workflow, secrets ve main değiştirilmedi. UI agent'ın açık PR'ları bu çalışmada merge edilmedi.
- Integration/Performance agent branch'i bulunmadı; PERF-001/INT-002 ayrı sahiplikte kaldı.
- MobilyaCAD AI Developer run [#46569111577](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569111577) OpenRouter free-model daily 429 nedeniyle başarısız; reset 2 Aralık 2026 03:00 TRT. Rerun yapılmadı, secret/ayar değiştirilmedi.
- Sonraki görev: DOM-311 — doğrudan teklif tüketim fiyat tablosu ve işçilik/operasyon tarife validator girişlerini descriptor-safe doğrulama açısından denetle.


## 2 Aralık 2026 04:47 TRT — DOM-313 VERIFIED AND DEPLOYED

- **Implementation commit:** [`e8ac003503046d15f3644445bcc1672a74e765b3`](https://github.com/Taylan789/MobilyaCAD/commit/e8ac003503046d15f3644445bcc1672a74e765b3) on `dev/github-work`.
- **Changed implementation files:** `domain/production/projectMaterialYield.ts`, `domain/production/projectMaterialYield.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **Delivery:** direct `calculateProjectMaterialYieldSummary` now projects only `schemaVersion`, `furniture[].furnitureId` and the Part fields consumed by material aggregation through own-data descriptors. It rejects accessor-backed envelope/Part fields, sparse/accessor furniture and Part arrays, unsafe nested edge-banding/panel-geometry records, custom prototypes, symbol keys, cycles, depth >32, arrays >100,000 and >1,000,000 nested values. Unrelated top-level/Part metadata is not read; proxy `get` traps are not invoked. Invalid data yields an atomic `blocked` result with no partial material/yield totals.
- **Exact-SHA CI:** [#46789778423](https://github.com/Taylan789/MobilyaCAD/actions/runs/46789778423) SUCCESS — TypeScript and production build, lint.
- **Exact-SHA QA:** [#46789778568](https://github.com/Taylan789/MobilyaCAD/actions/runs/46789778568) SUCCESS — 679/679 frontend unit tests and 1032/1032 shared-domain tests; all four new production-input regression tests passed; strict shared-domain TypeScript and production build passed; lint 36 warnings / 0 errors; production-only `npm audit` found 0 vulnerabilities.
- **Exact-SHA test-site deployment:** [Pages #46789778446](https://github.com/Taylan789/MobilyaCAD/actions/runs/46789778446) SUCCESS — deployment log confirms `pages_build_version=e8ac003503046d15f3644445bcc1672a74e765b3`; test site: https://taylan789.github.io/MobilyaCAD/.
- **Existing warnings:** Vite still reports the large main JS chunk (~1.73 MB) and CSS (~596 KB); viewport p95/memory remain NOT MEASURED. Lint warnings are existing frontend warnings; no frontend files were changed.
- **AI Developer:** latest run [#46781720798](https://github.com/Taylan789/MobilyaCAD/actions/runs/46781720798) failed on OpenRouter free-model daily limit (HTTP 429; 50 requests/day exhausted; reset 3 Dec 2026 03:00 TRT). No rerun, paid fallback, secret or workflow setting change.
- **Parallel work:** UI PR [#382](https://github.com/Taylan789/MobilyaCAD/pull/382) (production register) and [#381](https://github.com/Taylan789/MobilyaCAD/pull/381) (material inventory density) remain open, target `dev/github-work`, and touch only `frontend/**`; their QA runs passed, but both report `mergeable=false`, so neither was merged. No `agent/integration-performance-*` branch exists and its workflow job is disabled/skipped; INT-002/PERF-001 stay with their owner.
- **Known limits:** no JSON/CSV yield report/export, frontend wiring, CNC postprocessor or physical workshop acceptance was added. No price, currency, default yield, waste factor or machine standard is inferred.
- **Next:** DOM-314 — explicit material-yield report file contract and strict round-trip; INT-003 remains UI-owned, INT-002/PERF-001 specialist-owned, QA-003 read-only.


## 2 Aralık 2026 05:40 TRT — DOM-314 VERIFIED AND DEPLOYED

- **Implementation commit:** [aec58f6ae4c2005d42b342db4494ec87920fb5fc](https://github.com/Taylan789/MobilyaCAD/commit/aec58f6ae4c2005d42b342db4494ec87920fb5fc) on dev/github-work.
- **Restoration safety:** documentation closeout commit d5a3834 created an incomplete tree because its base-tree identifier was not the Git tree SHA. It was immediately superseded by normal, non-force restore commit [fc907422abd2205cb91feb27dae698a83342b2e4](https://github.com/Taylan789/MobilyaCAD/commit/fc907422abd2205cb91feb27dae698a83342b2e4), which restored the exact 473-entry implementation tree. No force-push or history rewrite was used; the current branch contains the full repository.
- **Changed implementation files:** domain/production/projectMaterialYieldFile.ts, domain/production/projectMaterialYieldFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md and .github/workflows/qa-test.yml.
- **Delivery:** strict JSON v1 file envelope for explicit material-yield reports; ready, incomplete and empty summaries round-trip. The parser rechecks sorted Part provenance, group counts, yield-derived gross area, waste arithmetic, aggregate totals, units and duplicate decoded JSON keys. The serializer reads only own enumerable data descriptors and rejects accessors, sparse arrays and Proxy reflection failures without partial JSON.
- **Acceptance:** 0.1 mm thickness, 0.01 percentage-point yield and 0.000001 m² half-up arithmetic remain explicit; incomplete reports keep gross/waste totals null. Prices, currency, default yield, waste factors and machine standards are not inferred.
- **Implementation exact-SHA CI:** [#46797765274](https://github.com/Taylan789/MobilyaCAD/actions/runs/46797765274) SUCCESS.
- **Implementation exact-SHA QA:** [#46797765288](https://github.com/Taylan789/MobilyaCAD/actions/runs/46797765288) SUCCESS — 682/682 frontend unit tests and 1037/1037 shared-domain tests; DOM-314 regressions 5/5; strict shared-domain TypeScript and production build passed; lint 36 warnings / 0 errors; production-only npm audit found 0 vulnerabilities.
- **Implementation exact-SHA Pages:** [#46797765441](https://github.com/Taylan789/MobilyaCAD/actions/runs/46797765441) SUCCESS — exact pages_build_version=aec58f6ae4c2005d42b342db4494ec87920fb5fc.
- **Restored-head exact-SHA checks:** CI [#46798154742](https://github.com/Taylan789/MobilyaCAD/actions/runs/46798154742), QA [#46798154683](https://github.com/Taylan789/MobilyaCAD/actions/runs/46798154683) and Pages [#46798154727](https://github.com/Taylan789/MobilyaCAD/actions/runs/46798154727) all SUCCESS. Pages log confirms pages_build_version=fc907422abd2205cb91feb27dae698a83342b2e4; test site https://taylan789.github.io/MobilyaCAD/.
- **Existing warnings:** Vite still reports the large main JS chunk (~1.73 MB) and CSS (~596 KB); viewport p95/memory remain NOT MEASURED. Existing lint warnings were not changed.
- **Parallel work:** UI PRs #382 and #381 remain separate and untouched; INT-003 PR #206 remains UI-owned. No agent/integration-performance-* branch exists and the specialist workflow job is disabled/skipped; INT-002/PERF-001 remain specialist-owned and QA-003 remains read-only.
- **AI Developer:** run [#46798154764](https://github.com/Taylan789/MobilyaCAD/actions/runs/46798154764) failed with Unsupported event type: push; no rerun because the same push event cannot be handled and no workflow-dispatch action is available. Earlier [#46781720798](https://github.com/Taylan789/MobilyaCAD/actions/runs/46781720798) failed on OpenRouter free-model HTTP 429; no paid fallback, secret or setting was changed.
- **Known limits:** no frontend wiring/browser file picker, JSON/CSV application adapter, CNC postprocessor or physical workshop acceptance was added. No price, currency or machine standard is inferred.
- **Next:** DOM-315 — reconcile material-yield report group/Part identities with material-consumption evidence while leaving UI and specialist-owned adapters untouched.


## 2 Aralık 2026 06:53 TRT — DOM-315 IMPLEMENTED (exact-SHA verification pending)

- **Implementation commit:** [c85af73f2dadb39871cff641d4dd9fd6f92b3807](https://github.com/Taylan789/MobilyaCAD/commit/c85af73f2dadb39871cff641d4dd9fd6f92b3807).
- **Changed files:** `domain/production/projectMaterialYieldFile.ts`, `domain/production/projectMaterialYieldFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Delivery:** `reconcileProjectMaterialYieldSummaryWithConsumption` validates a saved DOM-314 yield summary against a fresh material-consumption summary. It requires matching normalized material identity, exact catalogue ID/legacy-null identity, 0.1 mm thickness, sorted unique Part IDs, Part-line count and 0.000001 m² net area. Evidence is read through own-data descriptors; malformed, sparse, accessor, stale, missing or extra groups return an atomic blocked result.
- **Acceptance:** reordered evidence groups match; stale Part/material/thickness/net-area and missing-group evidence blocks with null summary and zero partial matches; accessors do not execute; successful summaries are deeply frozen.
- **Automatic checks:** [CI #46806600755](https://github.com/Taylan789/MobilyaCAD/actions/runs/46806600755) SUCCESS; [QA #46806600765](https://github.com/Taylan789/MobilyaCAD/actions/runs/46806600765) SUCCESS — 682/682 frontend tests, 1040/1040 shared-domain tests, 3/3 DOM-315 regressions, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production dependency audit 0 vulnerabilities. [Pages #46806600829](https://github.com/Taylan789/MobilyaCAD/actions/runs/46806600829) SUCCESS; deploy log confirms exact `pages_build_version=c85af73f2dadb39871cff641d4dd9fd6f92b3807` at https://taylan789.github.io/MobilyaCAD/.
- **Known limits:** quantity totals are not part of the DOM-314 yield report and are not inferred; UI save/open remains INT-003-owned, JSON/CSV adapters INT-002-specialist-owned, viewport performance unmeasured, and CNC/workshop acceptance requires human validation.
- **Coordination:** no active Integration/Performance specialist branch was found; INT-002/PERF-001 remain specialist-owned READY tasks. UI PR [#384](https://github.com/Taylan789/MobilyaCAD/pull/384) has successful QA [#46804478008](https://github.com/Taylan789/MobilyaCAD/actions/runs/46804478008) but remains open and reported mergeable=false; it was not merged or included in this domain-only deployment. The latest AI Developer run [#46798154764](https://github.com/Taylan789/MobilyaCAD/actions/runs/46798154764) failed with `Unsupported event type: push`; no rerun was attempted because this trigger event is unsupported and the workflow has no safe push rerun path.
- **Next:** DOM-316 — audit the quote-snapshot acceptance boundary for current yield reconciliation while preserving the existing net-consumption default; keep INT-003, INT-002/PERF-001 and QA-003 in their assigned lanes.


## 2 Aralık 2026 07:13 TRT — DOM-316 IMPLEMENTED (exact-SHA verification pending)

- Base HEAD: 9f93a82378ad632016caa49b00bbbb45b79a9738 on dev/github-work.
- Implementation commit: SHA will be recorded in the exact-SHA verification close-out after Git object creation.
- Changed files: domain/production/projectQuotePricingSnapshot.ts, domain/production/projectQuotePricingSnapshot.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- Delivery: explicit material-yield quote snapshots now reconcile the calculated yield summary against fresh calculateProjectMaterialConsumptionSummary evidence before acceptance. Material identity, normalized label, 0.1 mm thickness, sorted Part IDs and 0.000001 m² net area must match; mismatch/reflection/calculation errors fail closed with no snapshot.
- Regression coverage: quote snapshot tests assert the stored yield summary is fully reconciled to current material groups and Part/net-area evidence, while omitted yield inputs retain the legacy nested schema v1 and no yield snapshot.
- Automatic checks: exact-SHA CI, QA and Pages are pending; no local repository execution or successful Actions result is claimed for this new SHA.
- Known limits: UI save/open remains INT-003-owned; JSON/CSV adapters and quantity round-trip remain INT-002 specialist-owned; viewport performance remains unmeasured; no CNC or physical workshop acceptance.
- Coordination: no agent/integration-performance-* branch was found and its workflow job was skipped; INT-002/PERF-001 remain specialist-owned and QA-003 remains read-only. UI PR #384 remains separate/open and is not merged. AI Developer run #46798154764 failed on Unsupported event type: push; logs were inspected and rerun is unsafe for the same unsupported event.
- Next: DOM-317 — add explicit Part quantity provenance to a versioned material-yield JSON contract while preserving v1 compatibility; keep INT-003, INT-002/PERF-001 and QA-003 in their assigned lanes.


## 2 Aralık 2026 07:14 TRT — DOM-316 type-check correction

- **Initial implementation:** [4015bcc7536045646fe98d386ff570cda2919be8](https://github.com/Taylan789/MobilyaCAD/commit/4015bcc7536045646fe98d386ff570cda2919be8).
- **Observed Actions:** [CI #46808897279](https://github.com/Taylan789/MobilyaCAD/actions/runs/46808897279) SUCCESS; [QA #46808897278](https://github.com/Taylan789/MobilyaCAD/actions/runs/46808897278) FAILURE at strict shared-domain TypeScript. Unit tests and shared-domain tests passed before the type-check step. The exact error was TS2352 at projectQuotePricingSnapshot.ts:703: Record<string, unknown> could not be asserted directly as CabinetProjectProductionResult. The Pages build job succeeded but its required CI+QA gate was still waiting; no deployment is claimed.
- **Correction:** add an explicit unknown intermediate to the type assertion; no runtime behavior or public API changes. Corrected-SHA Actions are pending.
- **Next:** confirm corrected SHA strict type-check, full QA, production build/audit and Pages gate before marking DOM-316 verified.


## 2 Aralık 2026 07:21 TRT — DOM-316 VERIFIED AND DEPLOYED

- **Final code SHA:** [d5662d1506ee2890f2bb5853e40f0583109a1b5c](https://github.com/Taylan789/MobilyaCAD/commit/d5662d1506ee2890f2bb5853e40f0583109a1b5c) on dev/github-work.
- **CI:** [#46809055477](https://github.com/Taylan789/MobilyaCAD/actions/runs/46809055477) SUCCESS — TypeScript/production build and lint completed.
- **QA:** [#46809055319](https://github.com/Taylan789/MobilyaCAD/actions/runs/46809055319) SUCCESS — 1040/1040 shared-domain tests passed; strict shared-domain TypeScript passed; lint 36 existing warnings/0 errors; production build passed; production-only npm audit found 0 vulnerabilities.
- **Test site:** [Pages deployment #46809055399](https://github.com/Taylan789/MobilyaCAD/actions/runs/46809055399) SUCCESS. Deploy log confirms pages_build_version=d5662d1506ee2890f2bb5853e40f0583109a1b5c at https://taylan789.github.io/MobilyaCAD/.
- **Correction trail:** initial commit 4015bcc CI passed but QA caught TS2352; the cast was corrected with an explicit unknown intermediate, then the corrected exact SHA passed all checks. The first Pages run was gated and failed, so no broken build was published.
- **Next:** DOM-317 — add explicit Part quantity provenance to a versioned material-yield JSON contract while preserving v1 compatibility; UI-owned INT-003, specialist-owned INT-002/PERF-001 and read-only QA-003 remain separate.

## 2 Aralık 2026 09:06 TRT — DOM-317 VERIFIED AND DEPLOYED

- Implementation SHA: 025233f8b6f63ca9984d69957bee024d4f36bf53.
- CI: #46818715697 SUCCESS.
- QA: #46818715619 SUCCESS — 685/685 frontend + 1042/1042 shared-domain tests; strict TypeScript/build; lint 36 warnings / 0 errors; production-only audit 0 vulnerabilities.
- Pages: #46818716951 SUCCESS; exact pages_build_version equals the implementation SHA at https://taylan789.github.io/MobilyaCAD/.
- Correction: first DOM-317 attempt failed QA due strict quote-history allowlists and was not deployed; the final implementation kept the internal summary shape unchanged and passed exact-SHA checks.

## 2 Aralık 2026 09:06 TRT — DOM-318 VERIFIED AND DEPLOYED (implementation SHA 8ddd1f54)

- Base HEAD: 677b9be048ccbd544ca331e2aae1c797abec3095 on dev/github-work.
- Initial implementation SHA: [ea9eed21b616a596f4ab20b6649a02e3044f24d2](https://github.com/Taylan789/MobilyaCAD/commit/ea9eed21b616a596f4ab20b6649a02e3044f24d2) was not deployed after QA caught a test-message assertion mismatch. Final correction SHA: [8ddd1f54baa90b9977b8f6d8ca64de801e39e7c1](https://github.com/Taylan789/MobilyaCAD/commit/8ddd1f54baa90b9977b8f6d8ca64de801e39e7c1).
- Changed files: domain/production/projectQuotePricingSnapshot.ts, projectQuoteRevision.ts, projectQuoteRevisionComparisonFile.ts, projectMaterialYield.ts, three focused domain regression tests, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- Delivery: newly created quote yield snapshots use nested schema v2 and persist each material group's aggregate Part totalQuantity from the same fresh consumption evidence already reconciled before pricing. History and comparison validators accept nested v1/v2 separately; v1 remains quantity-free, and outer pricing/history/comparison envelope versions remain unchanged.
- Acceptance tests added: exact quantity equality against current material consumption; legacy nested v1 history compatibility; v2 history/comparison round-trip; unsafe low quantity rejection at history and comparison boundaries.
- Initial SHA evidence: CI [#46823180868](https://github.com/Taylan789/MobilyaCAD/actions/runs/46823180868) SUCCESS; QA [#46823180864](https://github.com/Taylan789/MobilyaCAD/actions/runs/46823180864) had 1041/1042 domain tests pass, with only the assertion regex missing the diagnostic spelling “adedi”; Pages [#46823180910](https://github.com/Taylan789/MobilyaCAD/actions/runs/46823180910) build succeeded but the gate failed and deploy was skipped. No failed SHA was published.
- Final correction SHA evidence: CI [#46823420488](https://github.com/Taylan789/MobilyaCAD/actions/runs/46823420488) SUCCESS; QA [#46823420431](https://github.com/Taylan789/MobilyaCAD/actions/runs/46823420431) SUCCESS — 688/688 frontend tests and 1042/1042 shared-domain tests; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities. Pages [#46823420415](https://github.com/Taylan789/MobilyaCAD/actions/runs/46823420415) SUCCESS; deploy log confirms pages_build_version=8ddd1f54baa90b9977b8f6d8ca64de801e39e7c1 at https://taylan789.github.io/MobilyaCAD/.
- Documentation/coordination closeout: [11c8916bc5607f22a773ddc4d8045a332bb7d3c1](https://github.com/Taylan789/MobilyaCAD/commit/11c8916bc5607f22a773ddc4d8045a332bb7d3c1); exact-SHA CI [#46823706028](https://github.com/Taylan789/MobilyaCAD/actions/runs/46823706028), QA [#46823705995](https://github.com/Taylan789/MobilyaCAD/actions/runs/46823705995), Pages [#46823706016](https://github.com/Taylan789/MobilyaCAD/actions/runs/46823706016) SUCCESS; Pages payload pages_build_version=11c8916bc5607f22a773ddc4d8045a332bb7d3c1.
- Known limits: quantity is aggregate per material/thickness group, not per-Part quantity distribution. UI save/open remains INT-003-owned; browser/CSV adapter round-trip and geometry fidelity remain INT-002 specialist-owned; viewport performance is unmeasured; CNC/workshop acceptance requires human validation.
- Correction: broadened only the diagnostic assertion to include “adedi”; no production behavior or test expectation was weakened. The corrected exact SHA passed CI, QA, production build/audit and Pages deployment.
- Next: DOM-319 — audit history/comparison/source-map domain consumers for nested yield v2 quantity provenance without changing specialist-owned CSV/browser adapters.


## 2 Aralık 2026 10:16 TRT — DOM-319 VERIFIED AND DEPLOYED

- Base HEAD: `6b7e43c7af2597244e902e9ff76b1f7277bc6ea6` on `dev/github-work`.
- Implementation commit: [9bbbbd5687c187de430d8950f26d0e7cd9f4995b](https://github.com/Taylan789/MobilyaCAD/commit/9bbbbd5687c187de430d8950f26d0e7cd9f4995b).
- Implementation files: `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevisionHistoryYieldRoundTrip.test.mjs`, `AI_COORDINATION.md`.
- Delivery: source-map audit now exposes the already validated per-revision nested material-yield snapshot. Legacy nested v1 remains without `totalQuantity`; nested v2 preserves the exact aggregate Part quantity per material/thickness group. Quote comparison JSON remains responsible for yield endpoints; source-map comparison and its JSON v1 remain provenance-only.
- Regression coverage: v1 quantity absence; v2 audit equality with fresh material consumption; quote comparison v1→v2 round-trip; source-map comparison JSON does not claim yield quantity; immutable input history.
- CI [#46832135547](https://github.com/Taylan789/MobilyaCAD/actions/runs/46832135547) SUCCESS.
- QA [#46832134347](https://github.com/Taylan789/MobilyaCAD/actions/runs/46832134347) SUCCESS — 688/688 frontend tests + 1043/1043 shared-domain tests; strict shared-domain TypeScript; lint 36 existing warnings / 0 errors; TypeScript + production build; production-only audit 0 vulnerabilities.
- Pages [#46832134222](https://github.com/Taylan789/MobilyaCAD/actions/runs/46832134222) SUCCESS; deployment log confirms `pages_build_version=9bbbbd5687c187de430d8950f26d0e7cd9f4995b` at https://taylan789.github.io/MobilyaCAD/.
- AI Developer: latest observed run [#46798154764](https://github.com/Taylan789/MobilyaCAD/actions/runs/46798154764) failed with `Unsupported event type: push`. This is a deterministic trigger mismatch, not a transient quota failure; it was not rerun. No AI Developer run for the implementation SHA was observed.
- Parallel ownership: UI PR [#386](https://github.com/Taylan789/MobilyaCAD/pull/386) remains open and frontend-only. Its PR QA [#46827955450](https://github.com/Taylan789/MobilyaCAD/actions/runs/46827955450) passed 692/692 frontend + 1042/1042 domain tests, but the PR body says exact-head CI is not independently verified; it is not merged or deployed. No active `agent/integration-performance-*` branch/job was found; INT-002/PERF-001 remain specialist-owned.
- Known limits: quantity is aggregate per material/thickness group, not a per-Part quantity distribution. UI save/open remains INT-003-owned; browser/CSV adapter round-trip and geometry fidelity remain INT-002-owned; viewport performance is unmeasured; supplier yield accuracy and CNC/workshop acceptance require human validation.
- Next: DOM-320 — add a stable material/thickness yield-group added/removed/changed delta summary to quote comparison while preserving unknown quantity for legacy nested v1.


- Documentation/coordination closeout commit: [71e56864d59e72c8b595943a77fe113bc7e34f8f](https://github.com/Taylan789/MobilyaCAD/commit/71e56864d59e72c8b595943a77fe113bc7e34f8f); exact-SHA CI [#46832473785](https://github.com/Taylan789/MobilyaCAD/actions/runs/46832473785), QA [#46832473658](https://github.com/Taylan789/MobilyaCAD/actions/runs/46832473658), Pages [#46832473866](https://github.com/Taylan789/MobilyaCAD/actions/runs/46832473866) SUCCESS. Pages payload equals the closeout SHA.


## 2 Aralık 2026 11:50 TRT — DOM-320 VERIFIED AND DEPLOYED

- **Base HEAD:** `003a0d35185d10467c25909621fb1e3cbc40dd13` on `dev/github-work`.
- **Final implementation SHA:** [9e5d402a4858f63bee223558bdcfc88549f6c607](https://github.com/Taylan789/MobilyaCAD/commit/9e5d402a4858f63bee223558bdcfc88549f6c607).
- **Commit trail:** initial implementation [3dcc607428df972910ab64e5ce5eeab5be4c89ad](https://github.com/Taylan789/MobilyaCAD/commit/3dcc607428df972910ab64e5ce5eeab5be4c89ad); key-order-independent strict JSON comparison [b24d7ee555ddc7a03db9a6414918d3e6af33e718](https://github.com/Taylan789/MobilyaCAD/commit/b24d7ee555ddc7a03db9a6414918d3e6af33e718); JSON v6 expectations and legacy v5 assertions [1b2e96cb22ec4d11431fc03c739d2b534dd29ded](https://github.com/Taylan789/MobilyaCAD/commit/1b2e96cb22ec4d11431fc03c739d2b534dd29ded); strict materialId narrowing and runtime guard [9e5d402a4858f63bee223558bdcfc88549f6c607](https://github.com/Taylan789/MobilyaCAD/commit/9e5d402a4858f63bee223558bdcfc88549f6c607).
- **Changed files:** `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevisionComparisonFile.ts`, `domain/production/projectQuoteRevisionMaterialYieldComparison.test.mjs`, `domain/production/projectQuoteRevisionHistoryYieldRoundTrip.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **Delivery:** quote revision comparisons now expose stable materialId + 0.1 mm thickness yield-group added/removed/changed summaries. Matched groups expose deterministic changedFields and endpoints. `totalQuantityDelta` is numeric only when both endpoint lines have nested v2 quantity; v1→v2 uses `totalQuantityAvailability`, keeps the legacy value absent and leaves numeric delta null. Standalone comparison JSON v6 validates the summary against endpoint snapshots; v1-v5 remain readable.
- **Automatic checks:** CI [#46844605678](https://github.com/Taylan789/MobilyaCAD/actions/runs/46844605678) SUCCESS; QA [#46844605802](https://github.com/Taylan789/MobilyaCAD/actions/runs/46844605802) SUCCESS — 692/692 frontend unit tests, 1044/1044 shared-domain tests, strict shared-domain TypeScript, lint 36 warnings/0 errors, TypeScript + production build, production-only audit 0 vulnerabilities.
- **Test-site deployment:** Pages [#46844605711](https://github.com/Taylan789/MobilyaCAD/actions/runs/46844605711) SUCCESS; deployment log confirms exact `pages_build_version=9e5d402a4858f63bee223558bdcfc88549f6c607` at https://taylan789.github.io/MobilyaCAD/.
- **Correction trail and failures:** 3dcc607 passed CI but QA rejected the first JSON comparison due to object key-order sensitivity; Pages gate failed and deploy was skipped. b24d7ee corrected canonical comparison; QA then identified tests still expecting JSON v5. 1b2e96cb updated those assertions; all tests passed but strict TypeScript caught possibly-null materialId. 9e5d402 added explicit runtime narrowing; exact-SHA CI, QA, production build/audit and Pages all passed. No failed SHA was deployed.
- **Known limits:** frontend does not yet render the new groupChanges summary; UI ownership remains separate. No CNC, nesting, supplier-yield or physical workshop validation is claimed; viewport p95/scene-update/memory remain NOT MEASURED.
- **Coordination:** UI PR [#386](https://github.com/Taylan789/MobilyaCAD/pull/386) remains open and frontend-only; not merged or modified. No `agent/integration-performance-*` branch/job was found; INT-002/PERF-001 remain specialist-owned, INT-003 UI-owned and QA-003 read-only. AI Developer [#46798154764](https://github.com/Taylan789/MobilyaCAD/actions/runs/46798154764) failed with `Unsupported event type: push`; logs were inspected and rerun was not attempted because it would repeat the unsupported event.
- **Next:** DOM-321 — verify JSON v6 yield-group deltas after standalone quote-history export/import and project-v2 restore, preserving legacy v1 unknown quantity.


## 2 Aralık 2026 12:19 TRT — DOM-321 VERIFIED AND DEPLOYED

- **Base HEAD:** 836885d571b47aa95e482d3c994b6002baa9e320. **Implementation commit:** [4c4745fe4bf5bfb3ae7601a3a9474ffa8c94de80](https://github.com/Taylan789/MobilyaCAD/commit/4c4745fe4bf5bfb3ae7601a3a9474ffa8c94de80) on dev/github-work.
- **Delivery:** Added an end-to-end domain regression for quote revision material-yield comparison across standalone history JSON v1 serialize/parse, import into a matching empty project-v2 envelope, JSON stringify/parse and history restore, recomputed comparison groupChanges, and comparison JSON v6 serialize/parse.
- **Compatibility:** Legacy nested material-yield v1 keeps totalQuantity absent. A v1→v2 group transition retains totalQuantityAvailability and totalQuantityDelta null. No runtime source or file schema version changed.
- **Changed files:** domain/production/projectQuoteRevisionHistoryYieldRoundTrip.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md; AI_PROGRESS.md.
- **Exact-SHA CI:** [#46850565981](https://github.com/Taylan789/MobilyaCAD/actions/runs/46850565981) SUCCESS — TypeScript/production build and lint.
- **Exact-SHA QA:** [#46850566141](https://github.com/Taylan789/MobilyaCAD/actions/runs/46850566141) SUCCESS — 692/692 frontend unit tests and 1045/1045 shared-domain tests; DOM-321 regression passed; strict shared-domain TypeScript; lint 36 warnings/0 errors; production build; production-only dependency audit 0 vulnerabilities.
- **Test-site deployment:** [Pages #46850565969](https://github.com/Taylan789/MobilyaCAD/actions/runs/46850565969) SUCCESS; deployment log confirms pages_build_version=4c4745fe4bf5bfb3ae7601a3a9474ffa8c94de80 and https://taylan789.github.io/MobilyaCAD/.
- **Failure review:** Prior DOM-320 intermediate QA #46844406925 failed strict TypeScript because nullable materialId was not narrowed; the final DOM-320 commit 9e5d402 fixed the guard and exact-SHA QA #46844605802 passed. The AI Developer run [#46798154764](https://github.com/Taylan789/MobilyaCAD/actions/runs/46798154764) failed deterministically with Unsupported event type: push; rerun was not attempted because it would repeat the same unsupported event. No active AI Developer run was present.
- **Parallel ownership:** UI PR #388 remains CSS-only on its separate branch; INT-003 PR #206 remains draft because App/editor lifecycle wiring is deferred. No integration-performance specialist branch/job was found; INT-002/PERF-001 remain specialist-owned and QA-003 read-only. No frontend/**, adapter/benchmark, workflow, secrets/settings, other agent branch/PR or main changes.
- **Known limits:** This verifies domain JSON contracts, not the actual UI editor startup/new/save/open lifecycle, browser/CSV adapter fidelity, viewport p95/memory, nesting, supplier yield, CNC or physical workshop acceptance.
- **Next:** DOM-322 — add versioned CSV representation and strict round-trip for material-yield groupChanges while preserving CSV v1-v4 compatibility; keep UI and specialist ownership separate.



## 2 Aralık 2026 13:27 TRT — DOM-322 CSV v5 implementation

- **Base HEAD:** 467f8b9acb06fb26a168a93a78d1591a1bdbc27d on dev/github-work.
- **Implementation commit:** 72e8a969f866848d4084b63ca40262bc0a80ff0e (this entry's source/test implementation).
- **Exact-SHA CI:** [#46862626419](https://github.com/Taylan789/MobilyaCAD/actions/runs/46862626419) SUCCESS — TypeScript/production build and lint.
- **Exact-SHA QA:** [#46862606787](https://github.com/Taylan789/MobilyaCAD/actions/runs/46862606787) FAILURE — 1,035 passed / 12 failed. The DOM-322 v5 group-change/legacy-v1 test and v4 compatibility test passed; 10 failures were stale current-version assertions in projectQuoteRevision.test.mjs, one CSV test's corruption mutation became a no-op after the version bump, and one legacy-import assertion still expected version 4.
- **Exact-SHA Pages:** [#46862606809](https://github.com/Taylan789/MobilyaCAD/actions/runs/46862606809) FAILURE at the CI/QA gate; build artifact succeeded, deploy job was SKIPPED. No deployment occurred.
- **Delivery:** quote-comparison CSV advances from v4 to v5. The total row carries validated from/to yield-basis JSON metadata; each material/thickness groupChanges entry has a separate yield-group row. CSV v1-v4 headers remain readable.
- **Safety:** JSON cells are duplicate-key preflighted before parsing; reconstructed comparisons pass the existing JSON v6 domain validator, which recomputes groupChanges from endpoint snapshots. Legacy nested v1 quantity stays absent and numeric delta stays null.
- **Changed files:** domain/production/projectQuoteRevisionComparisonCsv.ts, domain/production/projectQuoteRevisionComparisonCsv.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- **Automatic checks:** new v5 round-trip, v1→v2 unknown quantity, duplicate-key rejection, group-delta tamper rejection and v4 compatibility regressions added. GitHub Actions exact-SHA CI/QA/Pages pending; no local or remote test result is claimed yet.
- **Known limits:** UI/browser file adapter is not changed; viewport performance is NOT MEASURED; nesting, supplier yield and physical CNC/workshop acceptance are not claimed.
- **Next:** DOM-323 — expand multi-group ordering and record/byte-limit boundary tests; keep INT-003 UI-owned and INT-002/PERF-001 specialist-owned.


## 2 Aralık 2026 13:38 TRT — DOM-322 verified delivery and QA correction

- **Implementation commit:** 72e8a969f866848d4084b63ca40262bc0a80ff0e.
- **Correction commit:** 0071730b4fec0437e3ff05e476bcc442c0b4bdcb.
- **Exact-SHA CI:** [#46862938320](https://github.com/Taylan789/MobilyaCAD/actions/runs/46862938320) SUCCESS — TypeScript/production build and lint.
- **Exact-SHA QA:** [#46862938220](https://github.com/Taylan789/MobilyaCAD/actions/runs/46862938220) SUCCESS — frontend npm test passed; 1047/1047 shared-domain tests; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA test-site deployment:** [Pages #46862938216](https://github.com/Taylan789/MobilyaCAD/actions/runs/46862938216) SUCCESS — build, exact-SHA CI/QA gate and deploy jobs all succeeded; environment URL https://taylan789.github.io/MobilyaCAD/. The deployment run's head SHA is the correction commit above.
- **Failure correction history:** implementation SHA 72e8a969 passed CI but QA found 12 stale version expectations after the CSV v4→v5 bump (10 in projectQuoteRevision tests, one no-op corruption mutation and one canonical-import row-version assertion). The v5 group-change regression and v4 compatibility regression already passed. Correction SHA 0071730 updated those assertions without weakening tests; exact-SHA QA then passed 1047/1047 domain tests. The first Pages run correctly skipped deploy behind its failed QA gate; no failed SHA was published.
- **Changed files across the two commits:** domain/production/projectQuoteRevisionComparisonCsv.ts; domain/production/projectQuoteRevisionComparisonCsv.test.mjs; domain/production/projectQuoteRevision.test.mjs; docs/production-domain-contract.md; AI_COORDINATION.md; PRODUCT_ROADMAP.md; AI_PROGRESS.md.
- **Known limits:** no frontend/** files or adapter/benchmark files changed. UI lifecycle remains INT-003-owned; browser CSV adapter and performance baselines remain INT-002/PERF-001 specialist-owned. No nesting, supplier-yield, CNC machine standard or physical workshop acceptance is claimed.
- **Next:** DOM-323 — extend multi-group ordering and byte/record-boundary tests; preserve INT-003, INT-002/PERF-001 and QA-003 ownership.

## 2 Aralık 2026 14:29 TRT — DOM-323 initial implementation verification

- **Base HEAD:** 115e8ffd65fe61ab0e283cafba8f947d9279abb5 on `dev/github-work`.
- **Implementation commit:** [79552ea2c4694b16e1228dd994b2648c35bd2024](https://github.com/Taylan789/MobilyaCAD/commit/79552ea2c4694b16e1228dd994b2648c35bd2024).
- **Delivery:** deterministic CSV v5 multi-material/multi-thickness yield-group ordering and repeat-export stability; exact 1 MiB UTF-8 and 1 byte over checks; 12,008/12,009 aggregate record-count boundary.
- **Exact-SHA CI:** [#46872685711](https://github.com/Taylan789/MobilyaCAD/actions/runs/46872685711) SUCCESS.
- **Exact-SHA QA:** [#46872686221](https://github.com/Taylan789/MobilyaCAD/actions/runs/46872686221) FAILURE — 1048/1049 shared-domain tests passed. Multi-group ordering/round-trip, over-byte and record-count checks passed. The only failure was the exact-1-MiB test expecting a header diagnostic; the parser correctly passed the byte gate and then reported that the intentionally single-field input lacked the fixed total/category rows.
- **Exact-SHA Pages:** [#46872685744](https://github.com/Taylan789/MobilyaCAD/actions/runs/46872685744) FAILURE at the required CI/QA gate; build succeeded, deploy was SKIPPED. No failed SHA was published.
- **Correction:** change only the exact-limit assertion to expect the actual fixed-row diagnostic while retaining the assertion that no 1 MiB error occurs. No production code, schema, UI, adapter or specialist-owned file changed.
- **Known limits:** the 10,000 yield-group cap is defensive; 1 MiB may dominate. UI lifecycle/browser adapter, viewport p95/memory, supplier yield, nesting and physical CNC/workshop acceptance remain separate/unverified.
- **Next:** verify the correction SHA with exact-SHA CI, QA and Pages; then record the final commit SHA and evidence.

- **Base HEAD:** 115e8ffd65fe61ab0e283cafba8f947d9279abb5 on `dev/github-work`.
- **Implementation commit:** SHA will be recorded in the metadata closeout after the Git commit is created.
- **Delivery:** Added deterministic CSV v5 multi-material/multi-thickness yield-group ordering and repeat-export stability regressions. Added exact 1 MiB UTF-8 and 1 byte over parser checks, plus the 12,008/12,009 aggregate record-count boundary.
- **Compatibility:** No runtime implementation or schema version changed. CSV v1-v4 reading and legacy nested v1 quantity semantics remain unchanged.
- **Changed files:** `domain/production/projectQuoteRevisionComparisonCsv.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Automatic checks:** exact-SHA CI, QA and Pages have not run for this commit yet; no success is claimed. Local dependency-backed test execution was not available in this run.
- **Known limits:** 10,000 yield-group is a defensive structural cap; the 1 MiB file ceiling can dominate before a valid CSV reaches that count. UI/browser adapter and specialist-owned performance files were not changed. Viewport p95/memory, supplier yield, nesting and physical CNC/workshop acceptance remain unverified.
- **Next:** verify exact-SHA CI/QA/Pages, then record their run IDs and final commit SHA; next domain slice DOM-324 targets exporter-side byte-ceiling behavior.

## 2 Aralık 2026 14:36 TRT — DOM-323 corrected and verified

- **Correction commit:** [776c766cd88b9e5cc08a6be845c419b204f1108e](https://github.com/Taylan789/MobilyaCAD/commit/776c766cd88b9e5cc08a6be845c419b204f1108e).
- **Changed files:** `domain/production/projectQuoteRevisionComparisonCsv.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Fix:** at exactly 1 MiB, assert the parser's missing fixed-row diagnostic, while separately asserting that the 1 MiB byte-limit diagnostic is absent. The 1-byte-over case still must return the byte-limit diagnostic.
- **Exact-SHA CI:** [#46872992393](https://github.com/Taylan789/MobilyaCAD/actions/runs/46872992393) SUCCESS — frontend production build and lint.
- **Exact-SHA QA:** [#46872992313](https://github.com/Taylan789/MobilyaCAD/actions/runs/46872992313) SUCCESS — 704/704 frontend + 1049/1049 shared-domain tests; strict domain TypeScript; lint 36 warnings / 0 errors; production build; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46872992396](https://github.com/Taylan789/MobilyaCAD/actions/runs/46872992396) SUCCESS — build, exact-SHA CI/QA gate and deploy; log confirms `pages_build_version=776c766cd88b9e5cc08a6be845c419b204f1108e` at https://taylan789.github.io/MobilyaCAD/.
- **Next:** DOM-324 — add exporter-side byte-ceiling and large nested endpoint metadata fail-closed regressions; preserve CSV v1-v4 and the 1 MiB contract.

## 2 Aralık 2026 15:05 TRT — DOM-324 exporter byte-bounded implementation (exact-SHA Actions pending)

- **Base HEAD:** `099e0339e65723dfd68b9f709c7a82bf267ac69d` on `dev/github-work`.
- **Implementation commit:** [8b7534e6afb2215a9c1545d38021dc30a5782bbd](https://github.com/Taylan789/MobilyaCAD/commit/8b7534e6afb2215a9c1545d38021dc30a5782bbd).
- **Changed files:** `domain/production/projectQuoteRevisionComparisonCsv.ts`, `domain/production/projectQuoteRevisionComparisonCsv.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Delivery:** CSV serialization now appends records incrementally and counts UTF-8 bytes including the three-byte BOM and CRLF delimiters. It stops before adding a record that would exceed 1 MiB and returns an atomic blocked result with `csv: null`; the full CSV string is never assembled for an oversized export.
- **Regression:** 600 quote-heavy material-yield groups are constructed so the validated JSON envelope remains within 1 MiB while CSV escaping expands the export beyond the byte ceiling. The test requires blocked/null output and unchanged input.
- **Compatibility:** CSV v5 columns, row order, BOM, CRLF, and parser v1-v4 support remain unchanged. No frontend, adapter, benchmark, workflow, secret, or machine-specific code changed.
- **Exact-SHA CI:** [#46878448867](https://github.com/Taylan789/MobilyaCAD/actions/runs/46878448867) SUCCESS — frontend TypeScript/production build and lint.
- **Exact-SHA QA:** [#46878448402](https://github.com/Taylan789/MobilyaCAD/actions/runs/46878448402) FAILURE — 1049/1050 shared-domain tests passed; the new DOM-324 test failed while building its JSON fixture because `0.1` net area produced a floating-point subtraction result that strict micro-area normalization canonicalized differently.
- **Exact-SHA Pages:** [#46878448488](https://github.com/Taylan789/MobilyaCAD/actions/runs/46878448488) FAILURE at the required exact-SHA CI/QA gate; build succeeded and deploy was SKIPPED. No failed SHA was published.
- **Correction:** change only the test fixture to binary-exact `net=0.125`, `gross=0.15625`, `waste=0.03125`; production calculations remain unchanged.
- **Known limits:** a single validated row is still materialized before its byte length can be measured; the validated JSON envelope keeps that row bounded. Viewport p95/memory, supplier yield, nesting and physical CNC/workshop acceptance remain unverified.
- **Next:** verify the fixture correction on a new exact SHA through CI/QA/Pages; only then mark DOM-324 verified. Then DOM-325 targets exact exporter UTF-8 boundary coverage.


## 2 Aralık 2026 15:15 TRT — DOM-324 corrected, verified and deployed

- **Implementation commit:** [8b7534e6afb2215a9c1545d38021dc30a5782bbd](https://github.com/Taylan789/MobilyaCAD/commit/8b7534e6afb2215a9c1545d38021dc30a5782bbd).
- **Correction commit / deployed SHA:** [d62483e286096eaa6864b707fb8261ec574e4e72](https://github.com/Taylan789/MobilyaCAD/commit/d62483e286096eaa6864b707fb8261ec574e4e72).
- **Correction:** initial QA rejected the test fixture because 0.1 net area produced a floating-point waste value that normalized to a different 0.000001 m² integer. The fixture now uses binary-exact net=0.125, gross=0.15625, waste=0.03125; no production area arithmetic changed.
- **Exact-SHA CI:** [#46878836190](https://github.com/Taylan789/MobilyaCAD/actions/runs/46878836190) SUCCESS — frontend TypeScript, production build and lint.
- **Exact-SHA QA:** [#46878836148](https://github.com/Taylan789/MobilyaCAD/actions/runs/46878836148) SUCCESS — 704/704 frontend + 1050/1050 shared-domain tests; DOM-324 regression passed; strict domain TypeScript; lint 36 warnings / 0 errors; production build; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46878836294](https://github.com/Taylan789/MobilyaCAD/actions/runs/46878836294) SUCCESS — build, exact-SHA CI/QA gate and deploy all passed. Deployment log confirms pages_build_version=d62483e286096eaa6864b707fb8261ec574e4e72 at https://taylan789.github.io/MobilyaCAD/.
- **Failure safety:** implementation SHA 8b7534e passed CI but the initial QA fixture failed; its Pages run skipped deploy. Only the corrected, fully verified SHA above was published.
- **Next:** DOM-325 — exact UTF-8 exporter boundary and multibyte field coverage. INT-003 remains UI-owned; INT-002/PERF-001 remain specialist-owned; QA-003 remains read-only. No frontend or adapter files changed.


## 2 Aralık 2026 16:08 TRT — DOM-325 exact-boundary assertion correction (verification pending)

- **Base HEAD:** 2ac56637a13b2e5e7f1f68eb42909e0d41356361 on dev/github-work.
- **Initial implementation:** [abe1a12b6061291913b2508fb0f2cd145672c0aa](https://github.com/Taylan789/MobilyaCAD/commit/abe1a12b6061291913b2508fb0f2cd145672c0aa). CI [#46889697069](https://github.com/Taylan789/MobilyaCAD/actions/runs/46889697069) SUCCESS; QA [#46889696753](https://github.com/Taylan789/MobilyaCAD/actions/runs/46889696753) found 1050/1051 shared-domain tests passed because the initial 600-group all-multibyte base itself exceeded 1 MiB; Pages [#46889696979](https://github.com/Taylan789/MobilyaCAD/actions/runs/46889696979) failed the exact-SHA gate and skipped deploy.
- **Fixture correction:** [9aeed70db0ef567244eeebc0b38ace85ee160264](https://github.com/Taylan789/MobilyaCAD/commit/9aeed70db0ef567244eeebc0b38ace85ee160264) dynamically selected a group count where multibyte-only data fits and quote-heavy data exceeds the limit. CI [#46890160453](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890160453) SUCCESS; QA [#46890160515](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890160515) again found 1050/1051. The new test reached the exact 1 MiB output, but its assertion incorrectly required bestBytes < maxBytes; the exact-limit candidate itself is valid. Pages [#46890160702](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890160702) failed its gate and deploy was SKIPPED.
- **Current correction:** allow bestBytes === maxBytes (zero additional padding) while retaining the one-byte-over case, valid JSON envelope, parser round-trip, deterministic bytes, BOM/CRLF and unchanged-input checks. No production serializer code or existing test expectation was weakened.
- **Exact-SHA CI/QA/Pages for this correction:** pending; no success is claimed.
- **Known limits:** browser download/upload adapter, viewport p95/memory, nesting, supplier-yield accuracy and physical CNC/workshop acceptance remain unverified.
- **Next:** confirm the exact-boundary regression passes, then record final CI/QA/Pages evidence and continue with DOM-326.


## 2 Aralık 2026 16:22 TRT — DOM-325 VERIFIED AND DEPLOYED

- **Base HEAD:** 2ac56637a13b2e5e7f1f68eb42909e0d41356361 on dev/github-work.
- **Final implementation/correction SHA:** [402e0c81f8bcdb34e9ad0ee73b146fa03425b2d9](https://github.com/Taylan789/MobilyaCAD/commit/402e0c81f8bcdb34e9ad0ee73b146fa03425b2d9).
- **Changed files:** domain/production/projectQuoteRevisionComparisonCsv.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. No frontend, adapter, benchmark, workflow, secret or machine-specific file changed.
- **Delivery:** a dynamically selected, valid multi-group fixture now proves a CSV v5 export at exactly 1,048,576 UTF-8 bytes. The test checks the BOM, CRLF terminator, multibyte material labels, deterministic repeat export, exact-boundary parser round-trip, unchanged input and a valid JSON envelope whose CSV is one byte over the limit; the latter returns blocked with csv=null.
- **Exact-SHA CI:** [#46890503360](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890503360) SUCCESS — TypeScript/production build and lint.
- **Exact-SHA QA:** [#46890503371](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890503371) SUCCESS — 710/710 frontend unit tests and 1051/1051 shared-domain tests; DOM-325 regression passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only dependency audit 0 vulnerabilities.
- **Test-site deployment:** [Pages #46890503857](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890503857) SUCCESS. Deployment log confirms pages_build_version=402e0c81f8bcdb34e9ad0ee73b146fa03425b2d9 and https://taylan789.github.io/MobilyaCAD/.
- **Failure safety:** initial fixture SHA abe1a12 failed because its 600-group all-multibyte baseline already exceeded 1 MiB; the second SHA 9aeed70 found the exact boundary but used an overly strict less-than assertion. Both Pages gates failed and deploy was skipped. The final SHA accepts an already-exact result and independently verifies the next byte is blocked; no failed SHA was published.
- **Parallel ownership:** UI branch dev/assistant-visual-design remains separate and untouched. No agent/integration-performance-* branch was found; the specialist job remains disabled/skipped, so INT-002/PERF-001 stay specialist-owned and QA-003 remains read-only.
- **Known limits:** browser download/upload adapter fidelity, viewport p95/scene-update/memory, nesting/kerf, supplier-yield accuracy and physical CNC/workshop acceptance remain unverified.
- **Next:** DOM-326 — reduce duplicate allocation for a single large yield-group JSON/CSV record before byte-budget append, preserving fail-closed output; keep INT-003, INT-002/PERF-001 and QA-003 in their assigned lanes.


## 2 Aralık 2026 16:24 TRT — documentation closeout SHA verified and deployed

- **Documentation closeout commit:** [f3f35f2579ee36466727a1a120f88950612699a7](https://github.com/Taylan789/MobilyaCAD/commit/f3f35f2579ee36466727a1a120f88950612699a7) updated AI_COORDINATION.md, AI_PROGRESS.md and PRODUCT_ROADMAP.md after the implementation SHA 402e0c81 passed its exact-SHA checks.
- **Exact-SHA CI:** [#46890920227](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890920227) SUCCESS.
- **Exact-SHA QA:** [#46890920182](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890920182) SUCCESS — 710/710 frontend tests, 1051/1051 shared-domain tests, strict domain TypeScript, lint 36 warnings / 0 errors, production build and 0 production dependency vulnerabilities.
- **Exact-SHA Pages:** [#46890921224](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890921224) SUCCESS; deployment log confirms pages_build_version=f3f35f2579ee36466727a1a120f88950612699a7 at https://taylan789.github.io/MobilyaCAD/.
- **Current state:** dev/github-work HEAD and test-site deployment both resolve to f3f35f2579ee36466727a1a120f88950612699a7. The DOM-325 implementation SHA 402e0c81 is the tested code slice; f3f35f25 is the verified documentation closeout.
- **Next:** DOM-326 — reduce duplicate allocation for one large yield-group JSON/CSV record before byte-budget append, preserving atomic fail-closed behavior. No frontend or adapter ownership changes.


## 2 Aralık 2026 16:27 TRT — final roadmap/progress synchronization

- **Implementation SHA:** [402e0c81f8bcdb34e9ad0ee73b146fa03425b2d9](https://github.com/Taylan789/MobilyaCAD/commit/402e0c81f8bcdb34e9ad0ee73b146fa03425b2d9) — CI [#46890503360](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890503360), QA [#46890503371](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890503371), Pages [#46890503857](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890503857) SUCCESS.
- **First documentation closeout:** [f3f35f2579ee36466727a1a120f88950612699a7](https://github.com/Taylan789/MobilyaCAD/commit/f3f35f2579ee36466727a1a120f88950612699a7) — CI [#46890920227](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890920227), QA [#46890920182](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890920182), Pages [#46890921224](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890921224) SUCCESS.
- **Roadmap/coordination correction:** [c19ba6dbb20d8a2587c18ee47079209d0cd7ae36](https://github.com/Taylan789/MobilyaCAD/commit/c19ba6dbb20d8a2587c18ee47079209d0cd7ae36) — CI [#46891345007](https://github.com/Taylan789/MobilyaCAD/actions/runs/46891345007), QA [#46891345125](https://github.com/Taylan789/MobilyaCAD/actions/runs/46891345125), Pages [#46891344734](https://github.com/Taylan789/MobilyaCAD/actions/runs/46891344734) SUCCESS; Pages log confirms exact pages_build_version=c19ba6dbb20d8a2587c18ee47079209d0cd7ae36.
- **QA evidence:** 710/710 frontend and 1051/1051 shared-domain tests; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; 0 production dependency vulnerabilities.
- **Current test site:** https://taylan789.github.io/MobilyaCAD/ at c19ba6dbb20d8a2587c18ee47079209d0cd7ae36. This record synchronizes roadmap and coordination after the successful deployment.
- **Next:** DOM-326 — reduce duplicate allocation for a single large yield-group JSON/CSV record before byte-budget append, preserving fail-closed output; maintain UI/specialist/QA ownership boundaries.

## 2 Aralık 2026 17:26 TRT — DOM-326 VERIFIED AND DEPLOYED

- **Base HEAD:** `1466ce267cdec102aa4d3c0d53210282912f471a`.
- **Implementation commit:** [8149aab00277b4406b6831499d285366bc95299c](https://github.com/Taylan789/MobilyaCAD/commit/8149aab00277b4406b6831499d285366bc95299c) — replaced per-record `TextEncoder.encode` allocation with exact UTF-8 byte counting and preflighted a large yield-group JSON cell before CSV quote escaping.
- **Fixture correction:** [23302ef83a919d434a7bf705c28bb679cb935491](https://github.com/Taylan789/MobilyaCAD/commit/23302ef83a919d434a7bf705c28bb679cb935491) corrected aggregate `totalQuantity` to match the 8,200 Part IDs. The first implementation SHA's QA failed only because the fixture supplied quantity 1; its Pages verification gate failed and it was not deployed.
- **Acceptance evidence:** a single yield-group JSON envelope fits under 1 MiB while the corresponding escaped CSV exceeds the byte ceiling; exporter returns `status=blocked`, `csv=null` and leaves the input unchanged. The preflight counts UTF-8 bytes, CSV quote expansion, UTF-16 character length, BOM and CRLF before allocating the escaped record.
- **Changed code files:** `domain/production/projectQuoteRevisionComparisonCsv.ts`, `domain/production/projectQuoteRevisionComparisonCsv.test.mjs`.
- **Exact-SHA CI:** [#46902170764](https://github.com/Taylan789/MobilyaCAD/actions/runs/46902170764) SUCCESS — frontend TypeScript/production build and lint.
- **Exact-SHA QA:** [#46902171170](https://github.com/Taylan789/MobilyaCAD/actions/runs/46902171170) SUCCESS — 710/710 frontend tests and 1052/1052 shared-domain tests; strict shared-domain TypeScript; lint 36 existing warnings / 0 errors; production build; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46902171063](https://github.com/Taylan789/MobilyaCAD/actions/runs/46902171063) SUCCESS. Deployment log confirms `pages_build_version=23302ef83a919d434a7bf705c28bb679cb935491` and publishes https://taylan789.github.io/MobilyaCAD/.
- **Parallel ownership:** no `frontend/**`, specialist-owned adapter/benchmark files, workflows, secrets/settings, helper-agent branches/PRs or main changes. No `agent/integration-performance-*` branch was found; the Integration & Performance job in the latest AI Developer run was skipped, not executed. UI and specialist work remain separate.
- **AI Developer:** [#46798154764](https://github.com/Taylan789/MobilyaCAD/actions/runs/46798154764) failed with deterministic `Unsupported event type: push` in OpenCode; logs were inspected. It was not rerun because repeating the same unsupported event cannot fix it. No dispatch, workflow, secret or paid-model change was made.
- **Known limits:** this is an allocation guard, not a measured heap benchmark. Browser adapter round-trip and viewport p95/scene-update/memory remain NOT MEASURED. Supplier yield, nesting/kerf, CNC standards and physical workshop acceptance still require external/operational validation.
- **Current state:** dev/github-work HEAD and Pages test-site SHA are both `23302ef83a919d434a7bf705c28bb679cb935491`. The failed 8149aab SHA was not deployed.
- **Next domain task:** DOM-327 — audit quote-comparison JSON v6 canonicalization for redundant full-string allocations while preserving exact equality, duplicate-key rejection and the existing 1 MiB/64-depth limits. INT-003 remains UI-owned; INT-002/PERF-001 remain specialist-owned; QA-003 remains read-only.


## 2 Aralık 2026 18:21 TRT — DOM-327 VERIFIED AND DEPLOYED

- **Base HEAD:** `2b0f693c716be7fecab5bd3728075f914e6257a2`.
- **Implementation commit:** [2b0f693c716be7fecab5bd3728075f914e6257a2](https://github.com/Taylan789/MobilyaCAD/commit/2b0f693c716be7fecab5bd3728075f914e6257a2).
- **Changed files:** `domain/production/projectQuoteRevisionComparisonFile.ts`, `domain/production/projectQuoteRevisionMaterialYieldComparison.test.mjs`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Behavior:** replaced full canonical JSON tree serialization for v6 yield-group delta equality with recursive descriptor-safe structural comparison. Object key order remains irrelevant; array order and JSON primitive serialization semantics remain exact. Accessors are not invoked; sparse arrays and cycles fail closed.
- **Regression:** [DOM-327 test](https://github.com/Taylan789/MobilyaCAD/blob/2b0f693c716be7fecab5bd3728075f914e6257a2/domain/production/projectQuoteRevisionMaterialYieldComparison.test.mjs) passed key-order equivalence, array-order sensitivity, getter non-execution, sparse/cyclic rejection and v6 duplicate decoded-key rejection.
- **Exact-SHA CI:** [#46914822315](https://github.com/Taylan789/MobilyaCAD/actions/runs/46914822315) SUCCESS — frontend production build and lint.
- **Exact-SHA QA:** [#46914822343](https://github.com/Taylan789/MobilyaCAD/actions/runs/46914822343) SUCCESS — 715/715 frontend tests and 1053/1053 shared-domain tests; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only dependency audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46914822313](https://github.com/Taylan789/MobilyaCAD/actions/runs/46914822313) SUCCESS. Deployment log confirms `pages_build_version=2b0f693c716be7fecab5bd3728075f914e6257a2` at https://taylan789.github.io/MobilyaCAD/.
- **Performance evidence:** the implementation removes full canonical JSON strings, per-property serialized strings and joined array/object copies by code inspection. No runtime/heap benchmark was run or claimed; viewport p95/scene-update/memory remain NOT MEASURED.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark, workflow, secret, helper-agent branch/PR or `main` changes. The open UI PR #392 remains separate.
- **AI Developer:** [#46798154764](https://github.com/Taylan789/MobilyaCAD/actions/runs/46798154764) was inspected; OpenCode failed deterministically with `Unsupported event type: push`, and the integration/performance specialist job was skipped. No active run remains; it was not rerun because retrying the same unsupported push event would not resolve it.
- **Known limits:** the 1 MiB comparison file cap and 64-level duplicate-key preflight were unchanged. Supplier yield, nesting/kerf, CNC machine standards and physical workshop acceptance still require operator/manufacturer validation.
- **Current test site:** https://taylan789.github.io/MobilyaCAD/ at exact SHA `2b0f693c716be7fecab5bd3728075f914e6257a2`.
- **Next:** DOM-328 — audit the quote-comparison JSON serializer's UTF-8 byte-limit allocation while preserving exact 1 MiB behavior. INT-003 remains UI-owned; INT-002/PERF-001 specialist-owned; QA-003 read-only.

## 2 Aralık 2026 19:11 TRT — DOM-328 implementation committed; exact-SHA verification pending

- **Base HEAD:** `636fdc02f380479a9150254bf4d921d97601166f` on `dev/github-work`; no active CI, QA or AI Developer job was present before the write.
- **Implementation SHA:** [5ab3c20243c8dca5f33ce7bd373f8a4b0b38c9bb](https://github.com/Taylan789/MobilyaCAD/commit/5ab3c20243c8dca5f33ce7bd373f8a4b0b38c9bb). The initial Git-data ref update did not produce observable Actions runs; exact-SHA CI/QA/Pages remain pending and no success is claimed.
- **Changed files:** `domain/production/projectQuoteRevisionComparisonFile.ts`, `domain/production/projectQuoteRevisionMaterialYieldComparison.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Delivery:** the quote-comparison JSON parser and serializer now count UTF-8 bytes incrementally and stop at the existing 1 MiB ceiling without allocating a complete `Uint8Array`. Valid surrogate pairs count as four UTF-8 bytes; isolated surrogates match TextEncoder replacement semantics.
- **Acceptance coverage:** exact 1,048,576-byte multibyte JSON parse; +1-byte atomic rejection while UTF-16 length remains under the ceiling; serializer rejection of a valid comparison whose UTF-8 size exceeds 1 MiB while its UTF-16 length remains below the ceiling.
- **Base exact-SHA evidence:** CI [#46915290324](https://github.com/Taylan789/MobilyaCAD/actions/runs/46915290324), QA [#46915290351](https://github.com/Taylan789/MobilyaCAD/actions/runs/46915290351), Pages [#46915290344](https://github.com/Taylan789/MobilyaCAD/actions/runs/46915290344) SUCCESS on base SHA `636fdc02f380479a9150254bf4d921d97601166f`; QA verified 715/715 frontend and 1053/1053 shared-domain tests, strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and 0 production dependency vulnerabilities. Pages log confirms exact `pages_build_version=636fdc02f380479a9150254bf4d921d97601166f` at https://taylan789.github.io/MobilyaCAD/.
- **AI Developer:** latest observed run [#46798154764](https://github.com/Taylan789/MobilyaCAD/actions/runs/46798154764) failed deterministically with `Unsupported event type: push`; logs were inspected. No active AI Developer run exists; no rerun was attempted because the same unsupported event would fail again. Integration/performance specialist job was skipped and no `agent/integration-performance-*` branch exists.
- **Parallel ownership:** no `frontend/**`, adapter/benchmark, workflow, secret/setting, helper-agent branch/PR or `main` changes. Open UI PRs remain separate; the changed domain/test files are not owned by an open PR.
- **Known limits:** no runtime heap benchmark is claimed; browser adapter round-trip, viewport p95/scene-update/memory, supplier yield, nesting/kerf, CNC machine standards and physical workshop acceptance remain unverified.
- **Next:** DOM-329 — inventory remaining production JSON byte guards and optimize only verified full-buffer allocations; INT-003 remains UI-owned, INT-002/PERF-001 specialist-owned and QA-003 read-only.

## 2 Aralık 2026 20:44 TRT — OPS-001 VERIFIED AND DEPLOYED; DOM-328 LIVE

- **Base HEAD:** `3f4df013cf146bc790d9f756240f6d1b84e919e2`. The first deployment attempt [#46924315719](https://github.com/Taylan789/MobilyaCAD/actions/runs/46924315719) built but timed out waiting for CI; exact-SHA CI [#46924315725](https://github.com/Taylan789/MobilyaCAD/actions/runs/46924315725) and QA [#46924315744](https://github.com/Taylan789/MobilyaCAD/actions/runs/46924315744) had both succeeded. The initial branch-scoped run-list correction `ebf9d4cebbf366f0d2101ac7e9109cf5e54b0e4b` also passed CI/QA but was not deployed because the Actions run-list endpoint still exposed no exact-SHA rows.
- **Final implementation commit:** [d62af65cb26fc294801df945bcce38eadc0ef686](https://github.com/Taylan789/MobilyaCAD/commit/d62af65cb26fc294801df945bcce38eadc0ef686). The Pages gate now reads commit-specific Check Runs, matches exact SHA + expected check name + GitHub Actions app, follows `details_url` to the workflow run, and validates workflow ID, branch and `push` event. It requires both check and workflow-run conclusions to be `success`.
- **Deployment safety:** all Pages jobs (`build`, `verify`, `deploy`) have a `refs/heads/dev/github-work` guard, so manual dispatch from `main` or another ref cannot publish. QA includes two source-contract regressions for the dev-only guards and exact-SHA check-run selection.
- **Exact-SHA CI:** [#46934274855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46934274855) SUCCESS — frontend build and lint.
- **Exact-SHA QA:** [#46934274834](https://github.com/Taylan789/MobilyaCAD/actions/runs/46934274834) SUCCESS — 715/715 frontend tests + 1054/1054 shared-domain tests; deployment contract 2/2; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- **Exact-SHA Pages:** [#46934274833](https://github.com/Taylan789/MobilyaCAD/actions/runs/46934274833) SUCCESS. Deployment log explicitly reports `pages_build_version=d62af65cb26fc294801df945bcce38eadc0ef686` and `Reported success!`; published URL: https://taylan789.github.io/MobilyaCAD/.
- **Changed files across the OPS-001 slice:** `.github/workflows/pages.yml`, `.github/workflows/qa-test.yml`, `.github/tests/pagesWorkflowContract.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, and this progress log. No `frontend/**`, adapter/specialist-owned files, other agent branches/PRs, secrets/settings or `main` changes.
- **Parallel ownership:** the integration/performance specialist job was skipped and no `agent/integration-performance-*` branch was found. UI PRs remain separate and unmerged by this agent. QA remains read-only outside its automated workflow.
- **AI Developer:** [#46931257327](https://github.com/Taylan789/MobilyaCAD/actions/runs/46931257327) failed with OpenRouter HTTP 429 `free-models-per-day` and `X-RateLimit-Remaining: 0`. No rerun was attempted because the free daily quota is exhausted until reset; no secret, paid credit, workflow setting or account setting was changed.
- **Known limits:** Vite chunk-size warning remains; viewport p95/scene-update/memory are NOT MEASURED; physical CNC/machine standards, supplier yield and workshop acceptance still require operator/manufacturer validation.
- **Next domain task:** DOM-329 — inventory remaining production JSON import/export byte guards and optimize only verified full-buffer allocations while preserving each format's size/depth/diagnostic and compatibility contracts.


## 2 Aralık 2026 21:16 TRT — DOM-329 implementation; exact-SHA verification pending

- **Base HEAD:** `5f4bd1d7a2f2808c600eeb7f225467fc84596e96` on `dev/github-work`. Before this slice, exact-SHA CI [#46934472082](https://github.com/Taylan789/MobilyaCAD/actions/runs/46934472082), QA [#46934472128](https://github.com/Taylan789/MobilyaCAD/actions/runs/46934472128) and Pages [#46934472168](https://github.com/Taylan789/MobilyaCAD/actions/runs/46934472168) completed successfully. Pages confirms `pages_build_version=5f4bd1d7a2f2808c600eeb7f225467fc84596e96` at https://taylan789.github.io/MobilyaCAD/.
- **Implementation commit:** SHA will be recorded in the exact-SHA verification closeout.
- **Changed files:** `domain/production/jsonUtf8ByteLimit.ts`, `domain/production/jsonUtf8ByteLimit.test.mjs`, `domain/production/projectQuoteRevisionComparisonFile.ts`, `domain/production/projectQuoteRevisionFile.ts`, `domain/production/projectQuoteRevisionSourceMapComparisonFile.ts`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.
- **Delivery:** extracted the TextEncoder-compatible UTF-8 counter into a shared domain helper. Standalone quote-history JSON and source-map-comparison JSON now count bytes incrementally instead of allocating a full encoded `Uint8Array`; quote-comparison JSON uses the same helper. Existing 1 MiB limits, UTF-16 fast reject, duplicate-key preflight, depth ceilings, diagnostics, schemas and atomic blocked results are unchanged.
- **Regression coverage:** helper tests compare ASCII, two-/three-byte BMP characters, valid surrogate pairs and isolated high/low surrogates with `TextEncoder`. Existing DOM-292 history JSON exact-limit/+1-byte tests and DOM-328 quote-comparison serializer/parser boundary tests remain active; source-map comparison retains its supplementary-Unicode overflow regression.
- **Inventory boundary:** project-v2 envelope and edge-band roll-pricing project JSON already use descriptor-safe bounded traversal. Material-yield, material-summary, edge-banding-consumption, quote-summary and sheet-cut-plan JSON file adapters have no explicit byte ceiling; DOM-330 will assess their schema/count/depth constraints before selecting a compatibility-safe cap. The in-memory quote snapshot bound and CSV byte guards were not changed.
- **Exact-SHA CI/QA/Pages for this implementation:** pending; no success is claimed until the new SHA's Actions and deployment payload are inspected.
- **AI Developer:** [#46931257327](https://github.com/Taylan789/MobilyaCAD/actions/runs/46931257327) failed with OpenRouter free-model daily HTTP 429 and zero remaining quota; no active run exists and no rerun was attempted because the same quota failure is deterministic. The integration/performance specialist job was skipped; no `agent/integration-performance-*` branch exists.
- **Known limits:** no runtime heap benchmark is claimed. Vite's large-chunk warning remains; viewport p95/scene-update/memory are NOT MEASURED. CNC standards, supplier yield, nesting/kerf and physical workshop acceptance still require operator/manufacturer validation.
- **Next:** DOM-330 — assess remaining unbounded production JSON file adapters and derive one defensible format-specific limit with exact-boundary, +1-byte, legacy and atomic-rejection tests. INT-003 remains UI-owned; INT-002/PERF-001 specialist-owned; QA-003 read-only.


## 2 Aralık 2026 23:18 TRT — DOM-331 implementation; exact-SHA verification pending

- **Base HEAD:** `a91321c6bcc7bf8b509f2a4adc9668f6d61e7879`; **implementation commit:** [38e59b46c3f92c715c9f78b97b18893381104b35](https://github.com/Taylan789/MobilyaCAD/commit/38e59b46c3f92c715c9f78b97b18893381104b35).
- **Delivery:** standalone quote-summary JSON v1 serializer/parser reuse `hasUtf8ByteLengthAtMost` and enforce a 5,000,000-byte UTF-8 ceiling after retaining the existing 5,000,000 UTF-16 code-unit fast reject. Parser checks before `JSON.parse`; serializer checks before returning the JSON payload.
- **Regression:** a 5,000,000-byte multibyte JSON payload reaches schema validation; a 5,000,001-byte payload whose UTF-16 length is still below 5,000,000 is rejected with the existing 5 MB diagnostic. Legacy v1 schema and small-file round-trip tests remain unchanged.
- **Files in implementation commit:** `domain/production/projectQuoteSummaryFile.ts`, `domain/production/projectQuoteSummaryFile.test.mjs`. This documentation closeout also updates `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md` and this progress record.
- **Exact-SHA CI/QA/Pages:** pending; no success or deployment is claimed until the three workflow results and exact Pages payload are checked.
- **Ownership:** no `frontend/**`, adapter/benchmark-owned files, workflow, secrets/settings, other agent branch/PR or `main` changes. INT-003 remains UI-owned; INT-002/PERF-001 specialist-owned; QA-003 read-only. AI Developer latest observed failure [#46931257327](https://github.com/Taylan789/MobilyaCAD/actions/runs/46931257327); no active AI Developer run exists and no deterministic rerun was started.
- **Next:** DOM-332 — assess sheet-cut-plan JSON schema/count/legacy constraints before selecting a defensible UTF-8 ceiling.


## 3 Aralık 2026 00:50 TRT — DOM-332 sınır denetimi; güvenli toplam tavan belirlenemedi

- **Başlangıç HEAD:** `6986414a88696ac7891db37fa98296aafb9a7ea5` (`dev/github-work`). Önceki exact-SHA doğrulama: CI [#46976049468](https://github.com/Taylan789/MobilyaCAD/actions/runs/46976049468) SUCCESS; QA [#46976049425](https://github.com/Taylan789/MobilyaCAD/actions/runs/46976049425) SUCCESS; Pages [#46976049524](https://github.com/Taylan789/MobilyaCAD/actions/runs/46976049524) SUCCESS. Pages workflow build, exact-SHA CI/QA gate ve deploy adımları tamamlandı.
- **İncelenen dosyalar:** `domain/production/projectSheetCutPlanFile.ts`, `projectSheetCutPlanFile.test.mjs`, `projectPartSnapshot.ts`, `sheetCutPlan.ts`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.
- **Bulgular:** Part snapshot kendi serialized envelope'u için 8 MiB UTF-8 ve 64 derinlik sınırına sahip; bu sınır dış kesim planı JSON'un tamamını kapsamıyor. Çoklu grup kesim planı/placement verisi snapshot dışında. İç planlar 100.000 fiziksel parça sınırına sahip olsa da proje zarfında ortak toplam grup/Part/placement byte bütçesi yok. Mevcut sözleşmeden güvenli toplam dosya tavanı türetilemedi.
- **Karar:** Uyumluluğu bozabilecek keyfî 8/16 MiB toplam tavan eklenmedi; DOM-332 için kod/test değişikliği ve yeni commit yok. Bu, güvenli geliştirme önkoşulu eksikliği nedeniyle bilinçli durdurmadır.
- **Dokümantasyon commit:** `6d2f4914af3dbeb42b740b6929014976a74ca974` — yalnızca `PRODUCT_ROADMAP.md` güncellendi; DOM-333 için aggregate kaynak Part/grup/placement bütçesi tanımlama ve sonra exact-boundary/+1-byte v1/v2/v3 regresyonlarıyla byte tavanı ekleme planlandı.
- **AI Developer:** [#46931257327](https://github.com/Taylan789/MobilyaCAD/actions/runs/46931257327) başarısız; job logunda OpenRouter free-model daily quota HTTP 429, remaining 0. Aktif AI Developer run yok; aynı deterministik kota hatası nedeniyle rerun yapılmadı. Integration/performance specialist job skipped; specialist branch kanıtı yok.
- **Bilinen kısıtlar:** viewport p95/scene-update/memory ölçülmedi; CNC, tedarikçi verimi ve fiziksel atölye doğrulaması operatör/üretici gerektirir. Frontend/**, adapter/benchmark alanları, workflow/secrets ve main değiştirilmedi.
- **Sonraki adım:** DOM-333 — aggregate cut-plan JSON kaynak/placement bütçesini geriye uyumlu biçimde tanımla; ardından UTF-8 byte tavanı ve tam sınır/+1 byte testlerini ekle.
\n## 4 Aralık 2026 01:18 TRT — DOM-332 sınır analizi tamamlandı; güvenli kod değişikliği yok\n\n- **Base HEAD:** \`0882a134fd9538420bd590e73c07927950c7f6e6\`. Bu turda yeni kod commit'i yok; güvenli toplam dosya tavanı mevcut sözleşmeden türetilemedi.\n- **İncelenen alan:** \`domain/production/projectSheetCutPlanFile.ts\`, \`domain/production/projectSheetCutPlanFile.test.mjs\`, \`domain/production/jsonUtf8ByteLimit.ts\`, mevcut roadmap ve koordinasyon panosu.\n- **Bulgular:** v1/v2/v3 proje kesim planı zarfı çoklu grup planlarını ve v2/v3 Part snapshot'ını taşır. Snapshot kendi içinde 8 MiB UTF-8 sınırına sahiptir; bu sınır grup/placement JSON'unu kapsamaz. Plan doğrulaması 100.000 fiziksel placement tavanı uygular; ancak bütün dosyayı kapsayan toplam grup, source-Part, identifier/metadata ve placement byte bütçesi yoktur.\n- **Karar:** 8 MiB snapshot sınırını tüm dosyaya uygulamak veya 16 MiB gibi keyfî bir limit seçmek geçerli büyük v1/v2/v3 dosyalarını bozabilir. Bu nedenle serializer/parser davranışı değiştirilmedi; testler zayıflatılmadı.\n- **Koordinasyon:** DOM-332 inceleme sonucu kaydedildi. UI-owned INT-003, specialist-owned INT-002/PERF-001 ve read-only QA-003 sahiplikleri korunuyor; bu HEAD'de specialist job skipped.\n- **CI/QA/Pages:** Bu turda yeni commit olmadığı için yeni Actions run tetiklenmedi. HEAD \`0882a134fd9538420bd590e73c07927950c7f6e6\` için önceki CI [#47143039213](https://github.com/Taylan789/MobilyaCAD/actions/runs/47143039213), QA [#47143039151](https://github.com/Taylan789/MobilyaCAD/actions/runs/47143039151) ve Pages [#47143039330](https://github.com/Taylan789/MobilyaCAD/actions/runs/47143039330) başarılı; Pages exact SHA bu HEAD.\n- **AI Developer:** [#47177285203](https://github.com/Taylan789/MobilyaCAD/actions/runs/47177285203) OpenRouter free-tier daily 429 nedeniyle başarısız; logda limit 50/50 ve reset 4 Aralık 2026 03:00 TRT. Bu saatten önce rerun yapılmadı; ücretli fallback, secret veya workflow ayarı değiştirilmedi.\n- **Değişen dosyalar:** AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md (yalnızca bu kayıt).\n- **Sonraki görev DOM-333:** toplam kaynak Part, grup, placement, snapshot ve kimlik/metadata byte bütçelerini tek domain sözleşmesinde açıkça tanımla; ardından atomik UTF-8 limit ve v1/v2/v3 sınır/round-trip testlerini uygula. Bu bütçe belirlenmeden limit eklenmeyecek.\n

## 5 Aralık 2026 01:10 TRT — DOM-334 aggregate placement sınırı

- **Başlangıç HEAD:** `8131e2aa85099ca2f7c6216c37e4687c6b865568` (`dev/github-work`); önceki exact-SHA CI #47422607046, QA #47422607054 ve Pages #47422607029 başarılı.
- **Seçilen dilim:** DOM-334; çoklu malzeme/kalınlık gruplarında fiziksel placement toplamı artık proje kesim planı import/export doğrulamasında ortak 100.000 tavanına tabi.
- **Kabul:** Her nested plan mevcut v1 parser'ından geçtikten sonra tüm sheet placement adetleri toplanır; 100.001 sınırında import ve export blocked olur ve kısmi JSON/sonuç dönmez. v1/v2/v3 zarf biçimi değişmez.
- **Değişen dosyalar:** `domain/production/projectSheetCutPlanFile.ts`, `domain/production/projectSheetCutPlanFile.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Kod/test commit'i:** bu kayıt hazırlanırken oluşturuluyor; SHA ve exact-SHA Actions sonuçları sonraki kayıtta eklenecek.
- **Doğrulama başlangıç kanıtı:** önceki HEAD CI #47422607046 SUCCESS, QA #47422607054 SUCCESS, Pages #47422607029 SUCCESS. Bu yeni değişiklik için CI/QA/Pages henüz tetiklenmedi; başarılı sayılmıyor.
- **Bilinen kısıtlar:** test yeni çok büyük nested planlar kurduğu için QA süresi/performansı gözlenecek. Tüm zarf UTF-8 tavanı yok; ID/provenance metadata bütçesi ayrıca tasarlanacak. Viewport performansı ölçülmedi; CNC/atölye uygunluğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, diğer ajan branch/PR'ları ve main değiştirilmedi. UI-owned INT-003, specialist-owned INT-002/PERF-001 ve read-only QA-003 ayrı kalıyor.
- **Sonraki görev:** DOM-335 — snapshot dışı kimlik/provenance metadata için aggregate UTF-8 bütçesini tanımla ve geriye uyumlu atomik parser/serializer testleri ekle.


## DOM-334 QA fixture correction — 5 Aralık 2026 02:26 TRT

- İlk uygulama commit'i 40bbbd85bafc8880b9737a5fa2ea4b0fda0f6496 üzerindeki QA, 1.062 shared-domain testinden 1.061'ini geçti; DOM-334 regresyon fixture'ı makeCutPlan önkoşulunda başarısız oldu. Kök neden: her tekil nesting girdisinin gerçek üst sınırı 50.000 iken test ilk gruba 50.001 adet veriyordu; aggregate sınırı test edilmeden fixture reddediliyordu.
- Düzeltme: iki ayrı geçerli grup 25.001 + 25.000 placement ile oluşturuluyor. Her grup kendi 50.000 sınırının altında, proje toplamı 50.001 olduğu için yalnızca yeni aggregate proje sınırı tarafından reddedilmeli. Üretim davranışı ve mevcut test beklentileri değiştirilmedi.
- Değişiklik yalnızca domain/production/projectSheetCutPlanFile.test.mjs fixture'ında; UI, adapter, benchmark, workflow ve diğer ajan dosyalarına dokunulmadı.
- Yeni commit: CI/QA/Pages exact-SHA sonuçları bekleniyor; başarısı henüz iddia edilmiyor. Sonraki adım: QA sonucunu incele; başarılıysa Pages deployment exact SHA'sını doğrula, değilse gerçek regresyonu düzelt.


## 5 Aralık 2026 12:47 TRT — DOM-334 VERIFIED AND DEPLOYED; documentation closeout

- **Başlangıç HEAD:** `9e4b2cfd9cd7d765736d8b00478a7d0441b9aae5` (`dev/github-work`). Bu turda kaynak kod değişikliği yapılmadı; önceki DOM-334 uygulaması ve QA fixture düzeltmesi exact-SHA sonuçlarıyla kapatıldı.
- **Ürün teslimatı:** Çoklu grup proje kesim planında tüm doğrulanmış nested planların fiziksel placement sayısı ortak 100.000 bütçede toplanıyor. 100.001 toplamda parser ve serializer atomik `blocked/null` döndürüyor. v1/v2/v3 format alanları değişmedi.
- **Kod/test:** implementation [40bbbd85](https://github.com/Taylan789/MobilyaCAD/commit/40bbbd85bafc8880b9737a5fa2ea4b0fda0f6496); test fixture correction [9e4b2cfd](https://github.com/Taylan789/MobilyaCAD/commit/9e4b2cfd9cd7d765736d8b00478a7d0441b9aae5). İki ayrı geçerli plan 25.001 + 25.000 placement ile aggregate overflow kanıtlanıyor; tek planın 50.000 sınırı ihlal edilmiyor.
- **Exact-SHA Actions:** CI [#47446870261](https://github.com/Taylan789/MobilyaCAD/actions/runs/47446870261) SUCCESS; QA [#47446870282](https://github.com/Taylan789/MobilyaCAD/actions/runs/47446870282) SUCCESS; QA raporu 1.062 shared-domain testten oluşan suite'i başarıyla tamamladı; Pages [#47446870214](https://github.com/Taylan789/MobilyaCAD/actions/runs/47446870214) SUCCESS. Deployment run exact `pages_build_version=9e4b2cfd9cd7d765736d8b00478a7d0441b9aae5` olarak teyit edildi.
- **Değişen dosyalar bu closeout commit'inde:** `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`. DOM-334 kaynak/test dosyaları bu turda değiştirilmedi. Frontend/**, adapter/benchmark, workflow, secrets, diğer ajan branch/PR'ları ve main'e dokunulmadı.
- **AI Developer:** [#47501808120](https://github.com/Taylan789/MobilyaCAD/actions/runs/47501808120) OpenRouter free-model daily quota nedeniyle başarısız; bu job için ayrıntılı log URL'si dönmedi. Integration/performance specialist job skipped. Aynı kota hatası için kör rerun yapılmadı; ücretli servis/secret/ayar değiştirilmedi.
- **Bilinen sınırlar:** snapshot dışı ID/provenance metadata için aggregate UTF-8 bütçesi ve bütün JSON envelope için byte tavanı yok; mevcut 8 MiB sınırı yalnızca Part snapshot'ına aittir. Fiziksel CNC/atölye doğrulaması yapılmadı.
- **Sonraki görev DOM-335:** kaynak Part ID, grup kimliği, levha sourceId/revision ve snapshot dışı metadata için savunulabilir aggregate UTF-8 bütçesi tasarla; geriye uyumluluk ve import/export fail-closed testleri ekle. INT-003 UI-owned, INT-002/PERF-001 specialist-owned, QA-003 read-only sahiplikleri korunur.


## 6 Aralık 2026 00:40 TRT — DOM-335 güvenli sınır önkoşulu; uygulama ertelendi

- **HEAD:** `778238cdc965372a690d613311f96b2d95b6af54` (`dev/github-work`).
- **Karar:** DOM-335 için ID/provenance aggregate UTF-8 limiti henüz kodlanmadı. Mevcut sözleşme yalnızca Part snapshot'ına 8 MiB sınır koyuyor; proje zarfındaki 100.000 kaynak Part ve placement sayısı string uzunluklarını/UTF-8 baytlarını sınırlamıyor. Bu sayısal tavanlardan geriye uyumlu bir byte bütçesi türetilemiyor. Keyfî bir limit eski geçerli dosyaları reddedebileceği için parser/serializer değiştirilmedi ve test uydurulmadı.
- **İncelenen alan:** `domain/production/projectSheetCutPlanFile.ts`, ilgili regresyon testleri, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`. DOM-334 aggregate placement sınırı korunuyor.
- **Doğrulama mevcut HEAD:** CI [#47506172464](https://github.com/Taylan789/MobilyaCAD/actions/runs/47506172464) SUCCESS; QA [#47506172433](https://github.com/Taylan789/MobilyaCAD/actions/runs/47506172433) SUCCESS; Pages [#47506172421](https://github.com/Taylan789/MobilyaCAD/actions/runs/47506172421) SUCCESS. Pages deploy adımları tamamlandı; test sitesi https://taylan789.github.io/MobilyaCAD/.
- **AI Developer:** [#47549612932](https://github.com/Taylan789/MobilyaCAD/actions/runs/47549612932) OpenRouter free-model daily quota HTTP 429 nedeniyle başarısız; log doğrulandı. Rerun kota engelini çözmeyeceğinden yapılmadı; secret, ücretli servis veya workflow ayarı değiştirilmedi. Integration/performance specialist job skipped ve `agent/integration-performance-*` branch bulunmadı.
- **Sahiplik:** UI PR'ları ayrı kaldı; frontend/**, adapter/benchmark, workflow, secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki adım:** DOM-335 için önce format başına kabul edilen maksimum ID/provenance uzunlukları ve mevcut gerçek dosya örneklerinden uyumluluk envanteri çıkar; sonra ortak UTF-8 bütçesini açık sözleşmeye bağlayıp exact-boundary, +1-byte, legacy round-trip ve atomik rejection testlerini ekle. İnsan kararı gerekmez; ürün sözleşmesi kanıtı gerekir.


## 6 Aralık 2026 10:30 TRT — DOM-335 identifier/provenance sözleşme envanteri

- **Base HEAD:** `c3da28bcd1f828c2a3ddaa8128861ca3155b227a`. **Commit:** bu kayıt hazırlanırken oluşturuluyor; exact SHA aşağıdaki commit kaydıyla sabitlenecek.
- **İnceleme:** `projectSheetCutPlanFile.ts`, `sheetCutPlan.ts`, `sheetNestingLayout.ts` ve `projectPartSnapshot.ts` okundu. Mevcut identifier validator sadece non-empty, trimmed string şartı koyuyor. Grup kimliği malzeme ID + normalize kalınlıktan türetiliyor. Levha sourceId/revision serbest metin; nested Part/material ID'leri de uzunluk sınırı taşımıyor. Snapshot'ın 8 MiB sınırı kendi canonical payload'ına ait; dış kesim planı metadata'sını kapsamıyor.
- **Teslimat:** DOM-335 için doğrulanmış sözleşme envanteri `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md` ve `AI_COORDINATION.md` içine işlendi. Keyfî bir cap eklenmedi; legacy uyumluluk korunuyor.
- **Otomatik kontroller:** Bu turda kod/test davranışı değişmedi; yeni test çalıştırılmadı. Exact-SHA CI/QA/Pages sonuçları commit sonrasında kontrol edilecek.
- **Bilinen kısıt:** Gerçek legacy JSON v1/v2/v3 dosya korpusu veya yetkili üretici maksimum ID/provenance uzunluk sözleşmesi yok. Bu kanıt gelmeden byte tavanı belirlemek güvenli değil.
- **Sonraki görev:** Kanıtı edinip tüm metadata alanları için ortak aggregate UTF-8 bütçesi ve parser/serializer tam-sınır/+1/legacy-round-trip/atomik-rejection testleri eklemek. UI ve specialist-owned dosyalara dokunulmadı.


## 8 Aralık 2026 21:18 TRT — DOM-336 dense-array güvenlik dilimi

- **Başlangıç HEAD:** `979ba5adacfae9a40e5927fb1b9bc0b3669a28c3` (dev/github-work). Önceki exact-SHA CI [#48117854687](https://github.com/Taylan789/MobilyaCAD/actions/runs/48117854687), QA [#48117854837](https://github.com/Taylan789/MobilyaCAD/actions/runs/48117854837) ve Pages [#48117854689](https://github.com/Taylan789/MobilyaCAD/actions/runs/48117854689) SUCCESS.
- **Teslimat:** `projectSheetCutPlanFile.ts` proje kaynak ID, grup ve grup kaynak ID dizilerini own data descriptor üzerinden dense kopyaya dönüştürüyor; sparse/accessor öğeler güvenli şekilde reddediliyor ve getter çalıştırılmıyor.
- **Regresyonlar:** `projectSheetCutPlanFile.test.mjs` root sparse ID, group sparse ID ve throwing getter senaryolarını ekliyor. JSON v1/v2/v3 wire formatı değişmedi.
- **Değişen dosyalar:** `domain/production/projectSheetCutPlanFile.ts`, `domain/production/projectSheetCutPlanFile.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.
- **Doğrulama:** Bu commit için CI/QA/Pages henüz tetiklenmedi; başarılı olduğu iddia edilmiyor.
- **Kısıtlar:** Gerçek legacy metadata ID uzunluk korpusu bulunmadığından DOM-335 byte budget hâlâ bloklu. CNC/makine/atölye doğrulaması yapılmadı; viewport p95/memory ölçülmedi.
- **Sahiplik:** frontend/**, adapter/benchmark, başka ajan branch/PR'ları, workflow/secrets ve main değiştirilmedi.
- **Sonraki görev:** DOM-337 — üretim domain API'lerinde array descriptor/Proxy sınırlarını denetle; yalnızca doğrulanabilir güvenlik açığı için küçük testli düzeltme yap.


## 8 Aralık 2026 22:10 TRT — DOM-336 TypeScript daraltma düzeltmesi

- **Base HEAD:** `1ffb8df06b9532fe08820089925604c345261dfa`.
- **Bulgu:** CI ve QA, `record()` dönüşündeki `unknown` alanların dense own-data kopyaları oluşturulduktan sonra hâlâ doğrudan `result.sourcePartIds` / `result.groups` üzerinden `.length` ve döngü sınırı okunması nedeniyle TS18046 ile durdu. Aynı doğrulama sonrası oluşturulan `rawSourcePartIds` ve `rawGroups` dizileri kullanılarak güvenli daraltma tamamlandı; getter/accessor çalıştırılmıyor.
- **Kabul:** TypeScript shared-domain + frontend production build geçmeli; sparse/accessor regresyonları korunmalı; JSON v1/v2/v3 wire format değişmemeli.
- **Değişen dosyalar:** `domain/production/projectSheetCutPlanFile.ts`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`. Test dosyası ve frontend/** değiştirilmedi.
- **Commit:** oluşturuluyor; exact SHA aşağıdaki Actions kayıtlarıyla sabitlenecek.
- **Önceki SHA doğrulaması:** CI [#48129063469](https://github.com/Taylan789/MobilyaCAD/actions/runs/48129063469) FAILED (TS18046 satır 112 ve 123); QA [#48129063540](https://github.com/Taylan789/MobilyaCAD/actions/runs/48129063540) FAILED aynı shared-domain type-check aşamasında. Pages [#48129064136](https://github.com/Taylan789/MobilyaCAD/actions/runs/48129064136) FAILED güvenlik kapısı nedeniyle deploy etmedi.
- **Kısıtlar:** Bu yeni commit için CI/QA/Pages henüz çalışmadı. Test sitesi önceki yayımlanmış SHA `979ba5adacfae9a40e5927fb1b9bc0b3669a28c3` seviyesinde kalıyor.
- **Sonraki adım:** Yeni SHA'da CI + QA + production build başarılarını, ardından exact-SHA Pages deployment'ını doğrula. Sonrasında DOM-337 domain boundary audit.


## DOM-337 — proje kesim planı alan özetinde dense-array doğrulaması

- **Base HEAD:** `2a5c874c6cef22981415cedd37e4086efd1fc532` on `dev/github-work`.
- **Bulgu:** `calculateProjectSheetCutPlanAreaSummary`, seçili Part ID listesini `.map`/`.filter` ile işliyordu; sparse (delikli) üst liste `ready` sonuçta delik taşıyordu, accessor öğeler getter çalıştırıyordu. Grup kaynak ID accessor'ı da getter çalıştırıp ready dönebiliyordu.
- **Teslimat:** Seçili Part ID, grup ve grup kaynak Part ID listeleri DOM-336 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler `boş veya erişimci içeren öğe taşıyamaz` tanısıyla atomik blocked/null sonuç veriyor, getter çalıştırılmıyor. mm² toplamları, 0.1 mm grup kimliği ve formatlar değişmedi.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1065/1065 passed; hedef test dosyası 8/8 passed. Exact-SHA CI/QA/Pages bu commit sonrası bekleniyor; başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-338 — komşu üretim sınırlarında (ör. projectSheetCutPlan kimlik/tanı listeleri) aynı sparse/accessor denetimini sürdür; DOM-335 legacy korpus beklediği için bloklu.

## DOM-338 — proje kesim planı kurucusunda dense-array doğrulaması

- **Base HEAD:** `a8bba5defaa85d416d1ebb6e681f9ef83e7f36ae` on `dev/github-work`.
- **Bulgu:** `createProjectSheetCutPlan`, seçili/hariç Part ID ve grup kaynak Part ID listelerini `.map` ile, layout raporlarını indeks okumayla işliyordu; sparse/accessor öğeler getter çalıştırabiliyor veya delik taşıyabiliyordu. Blocked tanı listesi de `.map` ile okunuyordu.
- **Teslimat:** Seçili/hariç Part ID, grup kaynak Part ID, layout rapor ve blocked tanı listeleri DOM-336/337 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler `boş veya erişimci içeren öğe taşıyamaz` tanısıyla atomik blocked/null sonuç veriyor, getter çalıştırılmıyor. Doğrulama hataları `createSafeValidationError` ile üretiliyor. Layout uzunluk denetimi dense kopya üzerinden yapılıyor.
- **Doğrulama:** Yerel `node --test domain/production/*.test.mjs` 1066/1066 passed; strict shared-domain TypeScript (QA listesi) başarılı. Exact-SHA CI/QA/Pages bu commit sonrası bekleniyor; başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-339 — kalan komşu üretim sınırlarında aynı denetimi sürdür; DOM-335 legacy korpus beklediği için bloklu.

## DOM-339 — proje levha nesting batch gruplamasında dense-array doğrulaması

- **Base HEAD:** `8007a0f8cd947f031b121c403ad4175b64d5768b` on `dev/github-work`.
- **Bulgu:** `createProjectSheetNestingBatches`, üretim sonucu `parts` listesini `.map` ile, açık `partIds` seçimini ve `stockSheets` tanımlarını indeks okumayla işliyordu. Accessor öğeler ready sonuçla birlikte getter çalıştırıyordu (parts getter'ı aşağı akışta ikinci kez de çalışıyordu); sparse parts listesi `.map` tarafından sessizce atlanıp iç TypeError tanısına düşüyordu.
- **Teslimat:** Üretim parçası, parça seçimi ve levha tanımı listeleri DOM-336/337/338 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler `boş veya erişimci içeren öğe taşıyamaz` tanısıyla kanonik snapshot, gruplama ve grup nesting girdisinden önce atomik blocked/null sonuç veriyor, getter çalıştırılmıyor. Doğrulama hataları `createSafeValidationError` ile üretiliyor.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1067/1067 passed; hedef test dosyası 21/21 passed; strict shared-domain TypeScript (QA listesi) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-340 — kalan komşu üretim sınırlarında aynı denetimi sürdür (ör. `createProjectSheetNestingInput` üretim parçası/seçim listeleri); DOM-335 legacy korpus beklediği için bloklu.

## DOM-341 — tek levha nesting girdi doğrulamasında dense-array doğrulaması

- **Base HEAD:** `32b416fc9576aab60ba8b24960a9751d8dfa7367` on `dev/github-work`. DOM-340 (`createProjectSheetNestingInput`) paralel dispatch koşusunda sahiplenildiği için (PR #432) tekrarlanmadı.
- **Bulgu:** `validateSheetNestingInput`, parça listesini doğrudan `.map` ile işliyordu. Sparse parçalar sessizce atlanıyor, sonuç `ready` ile delikli `result.parts` ve eksik sayılmış `totalPieceCount` dönüyordu; accessor öğeler getter çalıştırarak ready sonuç üretiyordu (yerel repro ile doğrulandı).
- **Teslimat:** Parça listesi DOM-336/337/338/339 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler `boş veya erişimci içeren öğe taşıyamaz` tanısıyla atomik blocked/null sonuç veriyor, getter çalıştırılmıyor.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1068/1068 passed (baz 1067 + yeni regresyon); hedef test dosyası 16/16 passed; strict shared-domain TypeScript (değişen modül + bağımlıları) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-342 — kalan komşu üretim sınırlarında aynı denetimi sürdür (ör. `calculateSheetNestingLayout` batch `parts` listesi); DOM-335 legacy korpus beklediği için bloklu.

## DOM-342 — tek levha nesting yerleşim batch girdisinde dense-array doğrulaması

- **Base HEAD:** `8a51f3f8053aa4b41d9fcda95d17eb4029102813` on `dev/github-work` (dispatch dalı aynı SHA'daydı; çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok); DOM-340 PR #432 ile paralel koşuda sahiplenilmiş, tekrarlanmadı.
- **Bulgu:** `normalizeLayoutInput`, batch `parts` listesini doğrudan `.map` ile işliyordu. Accessor öğeler getter çalıştırarak ready yerleşim üretiyordu (yerel repro: getterRuns=1); sparse liste downstream DOM-341 denetimine takılsa da sınır tanısı batch listesine ait değildi.
- **Teslimat:** Batch parça listesi DOM-336/337/338/339/341 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler `Levha nesting batch parçaları boş veya erişimci içeren öğe taşıyamaz` tanısıyla atomik blocked/null sonuç veriyor, getter çalıştırılmıyor (regresyon sonrası getterRuns=0).
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1069/1069 passed (baz 1068 + yeni regresyon); hedef test dosyası `sheetNestingLayout.test.mjs` 19/19 passed; strict shared-domain TypeScript QA listesiyle başarılı (yerelde TS 6 stand-in; frontend/node_modules kurulu olmadığından TS 7 çalıştırılmadı). Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-343 — kalan komşu üretim sınırlarında aynı denetimi sürdür (üretim rapor/export yollarında kalan doğrudan `.map`/indeks okumaları); DOM-335 legacy korpus beklediği için bloklu.

## DOM-343 — tek levha kesim planı girdisinde dense-array doğrulaması

- **Base HEAD:** `eac7c99038408ddf3aa4ba789ee090bbc68d1217` on `dev/github-work` (dispatch dalı aynı SHA'daydı; çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok).
- **Bulgu:** `createSheetCutPlan`, batch `parts`, layout `sheets`/`placements` ve rapor `diagnostics` listelerini doğrudan okuyordu. Yerel repro: accessor batch parçaları ve accessor yerleşim levhaları getter çalıştırarak ready kesim planı üretiyordu (getterRuns=1); sparse placements genel "güvenli biçimde doğrulanamadı" tanısıyla reddediliyordu.
- **Teslimat:** Tüm dizi girdileri (batch parçaları, levhalar, placement'lar, kaynak parçalar/levhalar ve üç giriş noktasında da diagnostics) DOM-336..342 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler ilgili liste etiketiyle atomik blocked/null sonuç veriyor, getter çalıştırılmıyor (regresyon sonrası getterRuns=0).
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1070/1070 passed (baz 1069 + yeni regresyon); hedef test dosyası `sheetCutPlan.test.mjs` 29/29 passed; strict shared-domain TypeScript (değişen modül + bağımlıları, QA listesiyle aynı bayraklar) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-344 — kalan komşu üretim sınırlarında aynı denetimi sürdür (üretim rapor/export yollarında kalan doğrudan `.map`/indeks okumaları); DOM-335 legacy korpus beklediği için bloklu.

## DOM-344 — proje kesim planı güncellik doğrulamasında dense-array doğrulaması

- **Base HEAD:** `194d3995a85e54d37aea1eb815e4ed09a5a78fea` on `dev/github-work` (dispatch dalı aynı SHA'daydı; çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok).
- **Bulgu:** `validateProjectSheetCutPlanFreshness`, güncel üretim raporunun `result.parts` listesini indeksle ve v2/v3 `currentSelectedPartIds` listesini `.map` ile doğrudan okuyordu. Yerel repro: accessor öğeli Part listesi getter çalıştırarak `fresh` kesim planı üretiyordu (regresyon öncesi durum `fresh`, getterRuns>0); sparse seçim listesi `.map` tarafından atlanıp stale sonucu üretebiliyordu.
- **Teslimat:** İki liste de DOM-336..343 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler ilgili liste etiketiyle atomik blocked/null sonuç veriyor, getter çalıştırılmıyor (regresyon sonrası getterRuns=0). Snapshot karşılaştırması, Part indeksleme ve seçim uzlaşısı dense kopya üzerinden yapılıyor; bloklu sonuçta kayıtlı `sourcePartIds` korunuyor.
- **Doğrulama:** Yerel `node --test domain/production/*.test.mjs` 1071/1071 passed (baz 1070 + yeni regresyon); hedef test dosyası `projectSheetCutPlanFreshness.test.mjs` 16/16 passed; strict shared-domain TypeScript (değişen modül, QA listesiyle aynı bayraklar; frontend `npm ci` sonrası gerçek `tsc`) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-345 — kalan komşu üretim sınırlarında aynı denetimi sürdür (ör. `projectSheetNestingStockCostSummary` `sheetPrices` listesi); DOM-335 legacy korpus beklediği için bloklu.

## DOM-347 — panel kesit geometrisinde dense-array doğrulaması

- **Base HEAD:** `263f6e37a86c2d8f23a30516ace68fb1fa82099f` on `dev/github-work` (dispatch dalı aynı SHA'daydı; çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok). DOM-345 (`validateProjectPartSnapshot`) ve DOM-346 (`projectSheetNestingStockCostSummary` `sheetPrices`) paralel dispatch koşularında sahiplenildiği için (PR #433/#434) tekrarlanmadı.
- **Bulgu:** `calculatePanelCutoutGeometry`, `request.cutouts` listesini doğrudan `.map` ile okuyordu. Yerel repro: accessor öğeli açıklık listesi getter çalıştırarak (regresyon öncesi getterRuns=1) ready geometri üretiyordu; sparse liste ise alan toplamında ham `TypeError` sızdırıyordu (güvenli doğrulama hatası yerine).
- **Teslimat:** Açıklık listesi DOM-336..344 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler `Panel açıklıkları boş veya erişimci içeren öğe taşıyamaz` tanısıyla güvenli doğrulama hatası veriyor, getter çalıştırılmıyor (regresyon sonrası getterRuns=0). Açılış normalizasyonu, çakışma/temas reddi, net alan/hacim/çevre ve kenar bantlama toplamları dense kopya üzerinden hesaplanıyor.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1072/1072 passed (baz 1071 + yeni regresyon); hedef test dosyası `panelCutoutGeometry.test.mjs` 15/15 passed; strict shared-domain TypeScript (değişen modül, QA listesiyle aynı bayraklar) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-348 — kalan komşu üretim sınırlarında aynı denetimi sürdür (üretim rapor/export yollarında kalan doğrudan `.map`/indeks okumaları); DOM-335 legacy korpus beklediği için bloklu.

## DOM-349 — özel panel malzeme kataloğunda dense-array doğrulaması

- **Base HEAD:** `7a4578db9f9d1b57242f055a6c67470465fa5edb` on `dev/github-work` (dispatch dalı aynı SHA'daydı; çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok). DOM-348 (proje aggregator hardwareItems/sourcePartIds) paralel dispatch koşusunda sahiplenildiği için (PR #435) tekrarlanmadı.
- **Bulgu:** `normalizeMaterials`, `materials` listesini ve her kayıt için `thicknessesMm` listesini doğrudan `.map` ile okuyordu. Yerel repro: accessor öğeli katalog/kalınlık listeleri getter çalıştırarak (regresyon öncesi getterRuns=1) ready sonuç üretiyordu; sparse listeler delikli (hole) ready sonuç döndürüyordu.
- **Teslimat:** İki liste de DOM-336..347 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler ilgili liste etiketiyle güvenli doğrulama hatası veriyor, getter çalıştırılmıyor (regresyon sonrası getterRuns=0). Katalog kimliği, kalınlık normalizasyonu ve Part çözümü dense kopya üzerinden hesaplanıyor.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1073/1073 passed (baz 1072 + yeni regresyon); hedef test dosyası `panelConstruction.test.mjs` 9/9 passed; strict shared-domain TypeScript (değişen modül, QA listesiyle aynı bayraklar) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-350 — kalan komşu üretim sınırlarında aynı denetimi sürdür (üretim rapor/export yollarında kalan doğrudan `.map`/indeks okumaları); DOM-335 legacy korpus beklediği için bloklu.

## DOM-350 — çekmece kutusu malzeme kataloğunda dense-array doğrulaması

- **Base HEAD:** `37ec148746f1b18d45ed24a019f98818c645b59c` on `dev/github-work` (dispatch dalı aynı SHA'daydı; çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok). DOM-345/DOM-346/DOM-348 paralel dispatch koşularında sahiplenildiği için (PR #433/#434/#435) tekrarlanmadı.
- **Bulgu:** `normalizeMaterialCatalog`, `materials` listesini ve her kayıt için `thicknessesMm` listesini doğrudan `.map` ile okuyordu. Yerel repro: accessor öğeli katalog/kalınlık listeleri getter çalıştırarak (regresyon öncesi getterRuns=1) ready sonuç üretiyordu; sparse kalınlık listesi delikli (hole) ready sonuç döndürüyordu ve sparse katalog ham `TypeError` sızdırıyordu.
- **Teslimat:** İki liste de DOM-336..349 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler ilgili liste etiketiyle güvenli doğrulama hatası veriyor, getter çalıştırılmıyor (regresyon sonrası getterRuns=0). Katalog kimliği, kalınlık çözümü ve Part geometri/adet hesabı dense kopya üzerinden hesaplanıyor.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1074/1074 passed (baz 1073 + yeni regresyon); hedef test dosyası `drawerBoxConstruction.test.mjs` 16/16 passed; strict shared-domain TypeScript (değişen modül, QA listesiyle aynı bayraklar) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-351 — kalan komşu üretim sınırlarında aynı denetimi sürdür (üretim rapor/export yollarında kalan doğrudan `.map`/indeks okumaları, örn. `tableConstruction` malzeme/kalınlık listeleri); DOM-335 legacy korpus beklediği için bloklu.

## DOM-351 — masa konstrüksiyonu malzeme kataloğunda dense-array doğrulaması

- **Base HEAD:** `a2bb8c77fda5f058f58209a01a62c745efff63d9` on `dev/github-work` (dispatch dalı aynı SHA'daydı; çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok). DOM-345/DOM-346/DOM-348 paralel dispatch koşularında sahiplenildiği için (PR #433/#434/#435) tekrarlanmadı; DOM-351 açık PR'larda sahiplenilmemişti.
- **Bulgu:** `normalizeMaterials`, `materials` listesini ve her kayıt için `thicknessesMm` listesini doğrudan `.map` ile okuyordu. Yerel repro: accessor öğeli katalog/kalınlık listeleri getter çalıştırarak (regresyon öncesi getterRuns=1) ready sonuç üretiyordu; sparse katalog/kalınlık listeleri delikli (hole) ready sonuç döndürüyordu (kalınlık `[null,18]`).
- **Teslimat:** İki liste de DOM-336..350 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler ilgili liste etiketiyle güvenli doğrulama hatası veriyor, getter çalıştırılmıyor (regresyon sonrası getterRuns=0). Katalog kimliği, kalınlık çözümü ve Part geometri/adet hesabı dense kopya üzerinden hesaplanıyor.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1075/1075 passed (baz 1074 + yeni regresyon); hedef test dosyası `tableConstruction.test.mjs` 14/14 passed; strict shared-domain TypeScript (değişen modül, QA listesiyle aynı bayraklar) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-352 — kalan komşu üretim sınırlarında aynı denetimi sürdür (üretim rapor/export yollarında kalan doğrudan `.map`/indeks okumaları); DOM-335 legacy korpus beklediği için bloklu.

## DOM-352 — gardırop dikey bölücü ve raf listelerinde dense-array doğrulaması

- **Base HEAD:** `c869b3b1fcb59f7c3ee63162b8d49c5ca24838a4` on `dev/github-work` (dispatch dalı aynı SHA'daydı; çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok). DOM-352 açık PR'larda sahiplenilmemişti.
- **Bulgu:** `resolveWardrobeInput`, `verticalDividers` ve `shelves` listelerini doğrudan `.map` ile okuyordu. Yerel repro: accessor öğeli listeler getter çalıştırarak (regresyon öncesi getterRuns=1) ready sonuç üretiyordu; sparse listeler downstream'de ham `TypeError: Cannot read properties of undefined` sızdırıyordu.
- **Teslimat:** İki liste de DOM-336..351 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler ilgili liste etiketiyle güvenli doğrulama hatası veriyor, getter çalıştırılmıyor (regresyon sonrası getterRuns=0). Bölücü/raf yerleşimi ve Part geometri/adet hesabı dense kopya üzerinden hesaplanıyor.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1076/1076 passed (baz 1075 + yeni regresyon); hedef test dosyası `wardrobeConstruction.test.mjs` 17/17 passed; strict shared-domain TypeScript (değişen modül, QA listesiyle aynı bayraklar) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-353 — kalan komşu üretim sınırlarında aynı denetimi sürdür (üretim rapor/export yollarında kalan doğrudan `.map`/indeks okumaları, örn. `bookshelfConstruction` bölücü/raf/destek-donanım listeleri); DOM-335 legacy korpus beklediği için bloklu.

## DOM-353 — kitaplık dikey bölücü, raf ve raf destek donanım listelerinde dense-array doğrulaması

- **Base HEAD:** `08ac853edabe624e11399f857711743f54286258` on `dev/github-work` (dispatch dalı aynı SHA'daydı; çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok). DOM-353 açık PR'larda sahiplenilmemişti.
- **Bulgu:** `validateBookshelfConstructionRequest` ve `validateBookshelfShelf`, `verticalDividers`, `shelves` ve per-shelf `supportHardware` listelerini doğrudan `.map` ile okuyordu. Yerel repro: accessor öğeli listeler getter çalıştırarak (regresyon öncesi getterRuns=1) ready sonuç üretiyordu; sparse bölücü/raf listeleri downstream'de ham `TypeError: Cannot read properties of undefined` sızdırıyordu; sparse destek-donanım listesi delik atlanarak sessizce kabul ediliyor, donanım toplam adedi eksik uzlaşıyordu.
- **Teslimat:** Üç liste de DOM-336..352 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler ilgili liste etiketiyle güvenli doğrulama hatası veriyor, getter çalıştırılmıyor (regresyon sonrası getterRuns=0). Bölücü/raf yerleşimi, raf destek donanım satırları ve Part geometri/adet hesabı dense kopya üzerinden hesaplanıyor; mevcut üst sınır mesajları ve mm/0.1 mm normalizasyonu korunuyor.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1077/1077 passed (baz 1076 + yeni regresyon); hedef test dosyası `bookshelfConstruction.test.mjs` 19/19 passed; strict shared-domain TypeScript (değişen modül, QA listesiyle aynı bayraklar) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-354 — kalan komşu üretim sınırlarında aynı denetimi sürdür (üretim rapor/export yollarında kalan doğrudan `.map`/indeks okumaları, örn. `cabinetConstruction`/`tvUnitConstruction` malzeme ve bölücü/raf listeleri); DOM-335 legacy korpus beklediği için bloklu.

## DOM-355 — malzeme tüketim CSV özet/furnitureIds listelerinde dense-array doğrulaması

- **Base HEAD:** `69a6adb2faae622035fd60d5f23815e3be9d5cd1` on `dev/github-work` (dispatch dalı aynı SHA'daydı; çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok). DOM-354 (`tvUnitConstruction`) paralel dispatch koşusunda sahiplenildi (PR #436) ve tekrarlanmadı; DOM-355 açık PR'larda sahiplenilmemişti.
- **Bulgu:** `serializeProjectMaterialConsumptionCsv`, üst düzey malzeme özeti listesini `.map` ile ve grup `furnitureIds` listesini `.entries()` ile doğrudan okuyordu. Yerel repro: accessor öğeli üst liste getter'ı iki kez çalıştırıp (regresyon öncesi getterRuns=2) ready CSV üretiyordu; accessor `furnitureIds` öğesi getter'ı bir kez çalıştırıyordu (getterRuns=1); sparse üst liste downstream'de ham `TypeError: Cannot read properties of undefined (reading 'materialId')` sızdırıyordu.
- **Teslimat:** İki liste de DOM-336..353 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler ilgili liste etiketiyle bloklanmış atomik sonuç veriyor, getter çalıştırılmıyor (regresyon sonrası getterRuns=0) ve ham TypeError sızdırılmıyor. Üst düzey grup sayısı mevcut 1.000 grup sınırıyla korunuyor; mm/m²/m³ birimleri, adet ve Part/furnitureIds provenance uzlaşısı ile CSV v1 biçimi dense kopya üzerinden değişmedi.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1078/1078 passed (baz 1077 + yeni regresyon); hedef test dosyası `projectMaterialSummaryCsv.test.mjs` 10/10 passed; strict shared-domain TypeScript (değişen modül, QA listesiyle aynı bayraklar) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-356 — kalan komşu üretim sınırlarında aynı denetimi sürdür (üretim rapor/export yollarında kalan doğrudan `.map`/indeks okumaları, örn. `projectMaterialSummaryFile` Part kimlik listeleri); DOM-335 legacy korpus beklediği için bloklu.

## DOM-356 — malzeme tüketim özeti JSON'ında sparse/accessor özet ve Part kimlik listelerinde dense-array doğrulaması

- **Base HEAD:** `82c22d093efa72380af74216ddaf6bc36b4af060` on `dev/github-work` (dispatch dalı aynı SHA'daydı; çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok). DOM-356 açık PR'larda sahiplenilmemişti.
- **Bulgu:** `serializeProjectMaterialConsumptionSummaryFile`, üst düzey malzeme özeti listesini `stripFurnitureIds` içinde `.map` ile ve grup `partIds` listesini `.entries()` ile doğrudan okuyordu. Yerel repro: sparse üst liste downstream'de ham `TypeError: Cannot read properties of undefined (reading 'materialId')` sızdırıyordu; accessor öğeler getter çalıştırıyordu.
- **Teslimat:** İki liste de DOM-336..355 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler ilgili liste etiketiyle (`Malzeme özeti …` / `<grup etiketi> Part kimlikleri …`) bloklanmış atomik sonuç veriyor, getter çalıştırılmıyor (regresyon sonrası getterRuns=0) ve ham TypeError sızdırılmıyor. Üst düzey grup sayısı mevcut 1.000 grup sınırıyla korunuyor (aşan listeler öğe okunmadan reddediliyor); mm/m²/m³ birimleri, adet ve Part provenance uzlaşısı ile JSON v1 biçimi dense kopya üzerinden değişmedi.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1079/1079 passed (baz 1078 + yeni regresyon); hedef test dosyası `projectMaterialSummaryFile.test.mjs` 7/7 passed; strict shared-domain TypeScript (değişen modül, QA listesiyle aynı bayraklar) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-357 — kalan komşu üretim sınırlarında aynı denetimi sürdür (üretim rapor/export yollarında kalan doğrudan `.map`/indeks okumaları); DOM-335 legacy korpus beklediği için bloklu.

## DOM-357 — kenar bandı tüketim JSON'ında sparse/accessor grup ve kimlik listelerinde dense-array doğrulaması

- **Base HEAD:** `31e7541c1f050d838fa35bf0ce6f03470f40a6e3` on `dev/github-work` (dispatch dalı aynı SHA'daydı; çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok). DOM-357 açık PR'larda sahiplenilmemişti (açık domain PR'ları en fazla DOM-354'e kadar).
- **Bulgu:** `serializeProjectEdgeBandingConsumptionFile`, üst düzey grup listesini `validateGroups` içinde `.entries()` ile ve grup `partIds`/`furnitureIds` listelerini doğrudan döngüyle okuyordu. Yerel repro: accessor öğeler getter çalıştırıp ready JSON döndürüyordu (grup getterRuns=1, mobilya kimliği getterRuns=1); sparse listeler ancak yanıltıcı genel teşhislerle bloklanıyordu.
- **Teslimat:** Üç liste de DOM-336..356 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler ilgili liste etiketiyle (`Kenar bandı grupları …` / `<grup etiketi> Part kimlikleri …` / `<grup etiketi> mobilya kimlikleri …`) bloklanmış atomik sonuç veriyor, getter çalıştırılmıyor (regresyon sonrası getterRuns=0). Üst düzey grup sayısı mevcut 1.000 grup sınırıyla, kimlik listeleri mevcut 10.000 sınırıyla korunuyor (aşan listeler öğe okunmadan reddediliyor); mm/m uzunluk toplamları, adet ve Part/mobilya provenance uzlaşısı ile JSON v1 biçimi dense kopya üzerinden değişmedi.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1080/1080 passed (baz 1079 + yeni regresyon); hedef test dosyası `projectEdgeBandingConsumptionFile.test.mjs` 13/13 passed; strict shared-domain TypeScript (değişen modül, QA listesiyle aynı bayraklar) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-358 — kalan komşu üretim sınırlarında aynı denetimi sürdür (üretim rapor/export yollarında kalan doğrudan `.map`/indeks okumaları); DOM-335 legacy korpus beklediği için bloklu.

## DOM-359 — kenar bandı rulo maliyet CSV'sinde sparse/accessor kaynak, maliyet satırı ve kimlik listelerinde dense-array doğrulaması

- **Base HEAD:** `a9b3f759d1048062245598eda3dbb3a2d7523fba` on `dev/github-work` (dispatch dalı aynı SHA'daydı; çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok). DOM-358 (`projectEdgeBandingRollCostSummary`) paralel dispatch koşusunda sahiplenilmişti (açık PR #437) — tekrarlanmadı; DOM-359 bu koşuda sahiplenildi.
- **Bulgu:** `serializeProjectEdgeBandingRollCostCsv`, `lineSources` listesini `.map`, `costSummary.lines` listesini indeks okumasıyla ve kaynak `partIds`/`furnitureIds` listelerini `.entries()` ile okuyordu. Yerel repro: accessor öğeler getter çalıştırıp ready CSV döndürüyordu (kaynak/maliyet/kimlik getterRuns=1); sparse `lineSources` ham `TypeError: Cannot read properties of undefined (reading 'costLineId')` sızdırıyordu.
- **Teslimat:** Üç liste de DOM-336..358 desenindeki own-data descriptor kopyasından doğrulanıyor; sparse/accessor öğeler ilgili liste etiketiyle (`Rulo maliyet kaynakları …` / `Rulo maliyet satırları …` / `<kaynak etiketi> Part ID'leri …`) bloklanmış atomik sonuç veriyor, getter çalıştırılmıyor (regresyon sonrası getterRuns=0), ham TypeError sızdırılmıyor. Satır sayısı/uzunluk uyuşumu mevcut kontrollerle korunuyor; mm rulo/satın alma uzunlukları, rulo adetleri, para birimi toplamları ve Part/mobilya provenance uzlaşısı ile CSV v1 biçimi dense kopya üzerinden değişmedi.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1081/1081 passed (baz 1080 + yeni regresyon); hedef test dosyası `projectEdgeBandingRollCostCsv.test.mjs` 16/16 passed; strict shared-domain TypeScript (değişen modül, QA listesiyle aynı bayraklar) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi.
- **Sonraki görev:** DOM-360 — kalan komşu üretim sınırlarında aynı denetimi sürdür (üretim rapor/export yollarında kalan doğrudan `.map`/indeks okumaları); DOM-335 legacy korpus beklediği için bloklu.


## 9 Aralık 2026 08:26 TRT — DOM-360 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `0a12fb10431b7edf846ebe45d53f29e1b8d78854` (`dev/github-work`). **Teslimat:** `calculateProjectEdgeBandingRollPlan` artık tüketim gruplarını `copyDenseDataRecordList` ile, nested `partIds` / `furnitureIds` listelerini own-data descriptor kontrolleriyle kopyalıyor. JSON v1 serializer ve rulo agregasyonu yalnızca bu güvenli kopyayı tüketiyor.
- **Regresyon:** Group alan accessor'ı, nested ID accessor'ı ve sparse ID listesi blocked/null sonuç verir; getter çağrı sayısı sıfırdır. Mevcut mm/m dönüşümü, 0,1 mm normalizasyonu, açık rulo uzunluğu/ek payı ve provenance korunur.
- **Değişen dosyalar:** `domain/production/projectEdgeBandingRollPlan.ts`, `domain/production/projectEdgeBandingRollPlan.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`. Frontend/**, adapter/benchmark uzman dosyaları, workflow/secrets, diğer ajan branch/PR'ları ve main değiştirilmedi.
- **Otomatik doğrulama:** Bu commit için Actions henüz çalışmadı; CI/QA/Pages sonucu görülmeden başarılı sayılmayacak. Önceki branch HEAD'inde exact-SHA CI/QA/Pages check-run bulunmuyordu. AI Developer [#48229860294](https://github.com/Taylan789/MobilyaCAD/actions/runs/48229860294) başarısız; OpenCode sürüm çözümleme adımı GitHub release lookup exit 1 ile bitti, model çalıştırılmadı. Kör rerun yapılmadı.
- **Bilinen kısıtlar:** Testler bu ortamda çalıştırılmadı; yeni regresyonun kanıtı exact-SHA QA bekliyor. Test sitesi bu SHA için henüz deploy edilmedi. Fiziksel rulo standardı/atölye kabulü insan doğrulaması gerektirir.
- **Sonraki görev:** DOM-361 — rulo fiyatlandırma proje dosyası ve teklif revizyonu sınırlarında kalan array/property okumalarını audit et; DOM-335 için legacy fixture korpus önkoşulunu ayrıca çöz.


## 9 Aralık 2026 10:25 TRT — DOM-360 doğrulandı ve test sitesine dağıtıldı

- **Branch HEAD:** `33768a42b16e20994d2ca69de7f8066791c7961d` (`dev/github-work`). DOM-360 uygulaması bu SHA üzerinde doğrulandı.
- **Teslimat:** Kenar bandı rulo planı artık tüketim gruplarını ve nested Part/mobilya ID dizilerini güvenli own-data descriptor kopyalarıyla doğruluyor. Accessor getter çalıştırılmaz; sparse/ek özellikli/geçersiz girdiler atomik `blocked`/null plan sonucu üretir. Geçerli yoğun girdilerin mm/m dönüşümü, 0,1 mm hassasiyeti, açık rulo/fire girdileri ve JSON v1 sözleşmesi korunur.
- **Değişen ürün dosyaları:** `domain/production/projectEdgeBandingRollPlan.ts`, `domain/production/projectEdgeBandingRollPlan.test.mjs`; bu kayıtla birlikte `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md` doğrulama durumu güncelleniyor.
- **Exact-SHA CI:** [#48236339299](https://github.com/Taylan789/MobilyaCAD/actions/runs/48236339299) SUCCESS.
- **Exact-SHA QA:** [#48236339343](https://github.com/Taylan789/MobilyaCAD/actions/runs/48236339343) SUCCESS; unit/shared-domain testleri, strict domain TypeScript, lint, production build ve production dependency audit adımları tamamlandı.
- **Exact-SHA Pages:** [#48236339400](https://github.com/Taylan789/MobilyaCAD/actions/runs/48236339400) SUCCESS; build, exact-SHA CI/QA kapısı ve deploy job'ları başarılı. Test sitesi: https://taylan789.github.io/MobilyaCAD/.
- **Paralel işler:** UI PR [#426](https://github.com/Taylan789/MobilyaCAD/pull/426) ayrı branch'te; son görülen QA run'ı başarısız ve PR hâlâ draft/open, bu nedenle merge/deploy edilmedi. Frontend dosyalarına dokunulmadı. AI Developer son run [#48229860294](https://github.com/Taylan789/MobilyaCAD/actions/runs/48229860294) başarısız; önceki logda OpenCode sürüm çözümleme hatası kaydı var, bu turda tekrar çalıştırılmadı. Integration/performance uzman işi bu run listesinde kanıtlanmadı.
- **Bilinen kısıtlar:** Tam üretim/atölye ve fiziksel rulo kabulü insan doğrulaması gerektirir. Viewport p95/memory ölçümü hâlâ yok; full-install audit bulguları bu dilimde yeniden ölçülmedi.
- **Sonraki görev:** DOM-361 — kenar bandı rulo maliyet CSV'sinden sonra kalan teklif revizyonu/proje dosyası sınırlarında accessor/sparse array ve descriptor güvenliğini incele; regresyon ekle. DOM-335 legacy corpus önkoşulu ayrı bloklu kalır.


## 9 Aralık 2026 — DOM-361 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `0e8f856358121364ee796eaa446291ae65feee67` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-335 legacy korpus beklediği için bloklu (uygulanan cap yok).
- **Denetim bulgusu:** Rulo fiyatlandırma proje dosyası (`readProjectEdgeBandingRollPricingFromProjectFile`/`setProjectEdgeBandingRollPricingInProjectFile`) ve teklif snapshot'ının doğrudan/`projectFile` rulo yolları yerel repro ile zaten descriptor-safe doğrulandı (accessor öğe/alan/uzantı girdileri sıfır getter ile blocked). Kalan boşluk `calculateProjectEdgeBandingRollCostSummary` içindeki `validateRollPlan` idi: accessor plan öğesi ve plan alanı (`rollCount`) ile nested `partIds` accessor öğesi getter çalıştırıp `ready` maliyet döndürüyordu (yerel repro: getterRuns=1..6); zarf alanları (`status`/`plans`/`missingRollSpecs`/`diagnostics`) doğrudan okunuyordu.
- **Teslimat:** Zarf, plan satırları ve nested kaynak/metin kimlik listeleri artık own-data descriptor kopyalarından okunuyor (DOM-336..360 deseni); sparse/accessor/ek özellikli girdiler atomik `blocked` sonuç veriyor, getter çalıştırılmıyor, ham TypeError sızdırılmıyor. Dense geçerli girdilerin mm rulo/satın alma uzunlukları, rulo adetleri, para birimi toplamları ve Part/mobilya provenance uzlaşısı değişmedi. DOM-358 dizi öğe işleme paralel dispatch PR #437 tarafından sahiplenilmiş durumda; DOM-361 zarf/kayıt-özellik sınırını `dev/github-work` üzerinde tamamlıyor.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1083/1083 passed (baz 1082 + yeni DOM-361 regresyonu); hedef test dosyası 13/13 passed; strict shared-domain TypeScript (değişen modül, QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sahiplik:** frontend/**, adapter/benchmark, workflow/secrets, başka ajan branch/PR'ları ve main değiştirilmedi; hiçbir PR merge edilmedi.
- **Sonraki görev:** DOM-362 — DOM-335 legacy fixture korpus önkoşulunu çöz; kanıtlanmadan tüm zarf byte sınırı koyma.


## 9 Aralık 2026 — DOM-363 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `131bae2de85e810ce5128f4428e1d0fc20fdc31c` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok), bu dilimde uydurma sınır eklenmedi.
- **Denetim bulgusu:** `validateCabinetConstructionRequest`, `materials` dizisini yalnızca `Array.isArray` ile denetleyip çağıranın sparse/accessor/ek özellikli dizisini olduğu gibi döndürüyordu (yerel repro: sparse/accessor/extended katalog `validate`dan aynen geçti, aynı array referansı döndü). `calculateCabinetConstruction` aynı girdileri `bodyPanelMaterials` içindeki descriptor kopyasıyla zaten reddediyordu; gardırop/kitaplık/TV ünitesi doğrulayıcıları da malzemeyi bu sınırdan geçirdiği için validated-request yüzeyi kalan boşluktu. Panel (DOM-349), çekmece (DOM-350) ve masa (DOM-351) katalog sınırları aynı desende kapatılmıştı; dolap ailesi kalmıştı.
- **Teslimat:** Katalog kayıtları `copyDenseDataRecordList` (en fazla 10.000 kayıt, izinli alanlar), kayıt içi `thicknessesMm` listeleri ve `panelMaterialOverrides` (`validateBodyPanelMaterialOverrides`) artık own-data descriptor kopyalarından doğrulanıyor; sparse/accessor/ek özellikli girdiler getter çalıştırmadan reddediliyor, kaynak istek değiştirilmiyor. Dense geçerli girdilerin mm ölçüleri, parça adetleri, kalınlık/malzeme kimlikleri ve override uzlaşısı değişmedi; fiyat, donanım veya CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1084/1084 passed (baz 1083 + yeni DOM-363 regresyonu); hedef test dosyası 16/16 passed; strict shared-domain TypeScript (değişen modül + dolap delegatörleri wardrobe/bookshelf/tvUnit, QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-362 — DOM-335 legacy fixture korpus önkoşulunu çöz; kanıtlanmadan tüm zarf byte sınırı koyma. Bu bloklu iş dışında kalan production sınır denetimi bir sonraki dilime devredilir.

## 9 Aralık 2026 — DOM-364 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `34461a1471e4bd6f26148a23936d62cb1c416142` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok), bu dilimde uydurma sınır eklenmedi.
- **Denetim bulgusu:** `createProjectSheetNestingInput`, üretim raporundaki Part listesini ve kayıtlarını, açık `partIds` seçimini, `grainDirectionsByPartId` değerlerini, `sheet` kaydını ve istek zarfı alanlarını doğrudan okuyordu (yerel repro: accessor Part öğesi/alanı, seçim öğesi, damar değeri, zarf alanı ve levha alanı getter çalıştırıp `ready` batch döndürüyordu, getterRuns=1; sparse seçimler delikler atlanarak `ready` döndürüyordu; ek özellikli Part listesi via geçti). Alt katman `validateSheetNestingInput` kendi `parts` listesini dense kopyalıyordu, ancak bu giriş fonksiyonunun zarf/Part/seçim/levha okumaları kalan boşluktu.
- **Teslimat:** Zarf (izinli alanlarla), üretim raporu/sonuç kayıtları, Part listesi ve kayıtları, açık seçim listesi, damar eşlemesi ve levha kaydı artık own-data descriptor kopyalarından okunuyor (DOM-336..363 deseni); sparse/accessor/ek özellikli girdiler atomik `blocked` sonuç veriyor, getter çalıştırılmıyor, ham TypeError sızdırılmıyor ve opaque Proxy hatası mevcut generic tanıya dönüşüyor. Dense geçerli girdilerin mm ölçüleri, kerf, malzeme/kalınlık kimlikleri, quantity ve toplam parça adedi değişmedi; yerleşim/fiyat/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1085/1085 passed (baz 1084 + yeni DOM-364 regresyonu); hedef test dosyası 12/12 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + çağıranlar sheetNestingInput/projectSheetNestingBatches/projectSheetCutPlanFreshness, QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-365 — kalan production sınır denetimi; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-365 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `3f958f499f2fa9a7f07595ebf6cdd0e87b2452fe` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok), bu dilimde uydurma sınır eklenmedi.
- **Denetim bulgusu:** `createProjectSheetNestingBatches`, istek zarfını, üretim raporu/sonuç kayıtlarını, Part kayıt alanlarını, levha tanımı kayıtlarını (`sheet`/`kerfMm`/`grainDirectionsByPartId`) ve levha kayıt alanlarını doğrudan okuyordu (yerel repro: zarf `schemaVersion`, levha tanımı `sheet`/`kerfMm` accessor alanları getter çalıştırıp `ready` batch döndürüyordu, ek özellikli `stockSheets`/`partIds` dizileri sessizce kabul ediliyordu; rapor/Part/levha accessor alanlarında getter çalışıyordu). DOM-339 yalnızca dizi öğe düzeyini kapatmıştı; kayıt alanı ve ek-özellik düzeyleri kalan boşluktu.
- **Teslimat:** Zarf (izinli alanlarla), üretim raporu/sonuç kayıtları, Part listesi ve kayıtları, açık seçim listesi, `stockSheets` listesi, her levha tanımı kaydı ve levha kaydı artık own-data descriptor kopyalarından okunuyor (DOM-336..364 deseni); sparse/accessor/ek özellikli girdiler atomik `blocked` sonuç veriyor, getter çalıştırılmıyor, ham hata mesajı sızdırılmıyor. Dense geçerli girdilerin mm ölçüleri, kerf değerleri, malzeme/kalınlık kimlikleri, quantity, grup toplamları ve kaynak seçimi uzlaşısı değişmedi; kaynak istek değiştirilmiyor; yerleşim/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1086/1086 passed (baz 1085 + yeni DOM-365 regresyonu); hedef test dosyası 22/22 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + çağıranlar projectSheetNestingInput/projectSheetCutPlanFreshness/projectSheetCutPlanExport, QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-366 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-366 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `2f3af5114083cb3c8bd497cbee33bc9e5319ed65` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok), bu dilimde uydurma sınır eklenmedi.
- **Denetim bulgusu:** `calculateProjectSheetNestingStockCostSummary`, istek zarfını, `sheetPrices` listesini/öğelerini ve levha fiyat kayıt alanlarını doğrudan okuyordu (yerel repro: zarf `schemaVersion`/`areaSummaryRequest` accessor getterRuns=1, `sheetPrices` accessor getterRuns=4, fiyat alanları getterRuns=1-4 ile `ready` maliyet döndürüyordu; ek özellikli `sheetPrices` ve class-instance fiyat kayıtları sessizce kabul ediliyordu; Proxy `ownKeys` trap opaque hata mesajını tanıya sızdırıyordu).
- **Teslimat:** Zarf (izinli alanlarla), `sheetPrices` listesi ve her fiyat kaydı artık own-data descriptor kopyalarından okunuyor (DOM-336..365 deseni); sparse/accessor/ek özellikli girdiler atomik `blocked` sonuç veriyor, getter çalıştırılmıyor, ham/opaque hata mesajı sızdırılmıyor. Dense geçerli girdilerin mm kalınlıkları, levha adetleri, minor-unit toplamları ve kaynak Part kimlikleri değişmedi; kaynak istek değiştirilmiyor; yerleşim/fiyat kaynağı/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1087/1087 passed (baz 1086 + yeni DOM-366 regresyonu); hedef test dosyası 7/7 passed; strict shared-domain TypeScript 7.0.2 (değişen modül, QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-367 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-367 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `c621755` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok), bu dilimde uydurma sınır eklenmedi.
- **Denetim bulgusu:** `calculateProjectSheetCutPlanAreaSummary`, istek zarfını/sıralı listeleri kısmen descriptor ile kopyalasa da zarf alanlarını, grup kayıt alanlarını ve nested `cutPlanReport` alanlarını doğrudan okuyordu (yerel repro: zarf `schemaVersion`/`sourcePartIds` accessor getterRuns=1, grup `materialId`/`cutPlanReport` accessor getterRuns=1, nested `cutPlanReport.status` getterRuns=4 ile `ready` özet döndürüyordu; ek özellikli/non-enumerable listeler, class-instance zarf/grup kayıtları, subclass diziler ve symbol/non-enumerable zarf anahtarları sessizce kabul ediliyordu).
- **Teslimat:** Zarf (izinli alanlarla), seçili/grup Part ID listeleri (100.000 sınırıyla), her grup kaydı ve nested kesim planı raporu (rapor, plan, levha tanımı, trim, kaynak Part, levha ve placement kayıtları) artık downstream hesaplarından önce own-data descriptor kopyalarından okunuyor (DOM-336..366 deseni); sparse/accessor/ek özellikli girdiler atomik `blocked` sonuç veriyor, getter çalıştırılmıyor, ham/opaque hata mesajı sızdırılmıyor. Dense geçerli girdilerin mm geometrisi, levha adetleri, alan toplamları ve kaynak Part kimlikleri değişmedi; kaynak istek değiştirilmiyor; wire format/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1088/1088 passed (baz 1087 + yeni DOM-367 regresyonu); hedef test dosyası 9/9 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + çağıranlar projectSheetNestingStockCostSummary/projectMaterialCostBasis/projectQuotePricingSnapshot, QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-368 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar, örn. `sheetCutPlan` kayıt alanları); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-368 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `9c27dba` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok), bu dilimde uydurma sınır eklenmedi.
- **Denetim bulgusu:** `calculateTvUnitConstruction`, istek zarfını ve `verticalDividers`/`shelves` listelerini doğrudan okuyordu (yerel repro: accessor öğe getterRuns=1, raf `id` alan accessor getterRuns=1 ve zarf `shelves` accessor getterRuns=2 ile geçerli sonuç dönüyordu; sparse raf listesi ham `TypeError: Cannot read properties of undefined (reading 'leftOffsetMm')` sızdırıyordu; liste uzunluk sınırı yoktu).
- **Teslimat:** Zarf (izinli alanlarla), dikey bölücü (en fazla 100) ve raf (en fazla 500) listeleri ile her kayıt ve nested `edgeBanding` kaydı artık downstream hesaplarından önce own-data descriptor kopyalarından okunuyor (DOM-336..367 deseni); sparse/accessor/ek özellikli girdiler atomik hata veriyor, getter çalıştırılmıyor, ham/opaque hata mesajı sızdırılmıyor. Dense geçerli girdilerin mm geometrisi, Part adetleri ve katalog kimlikleri değişmedi; kaynak istek değiştirilmiyor; wire format/fiyat/donanım/CNC çıkarımı yok. DOM-240C hostile zarf beklentisi, fırlatan getter artık hiç çalışmadığı ve kayıtlı tanı korunduğu için yeni özgün mesajla güncellendi (getterRuns=0 assertion'ı eklendi).
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1089/1089 passed (baz 1088 + yeni DOM-368 regresyonu); hedef test dosyası 14/14 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + çağıran projectProduction, QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-369 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar, örn. `sheetCutPlan` kayıt alanları); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-369 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `fd922c6` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok), bu dilimde uydurma sınır eklenmedi.
- **Denetim bulgusu:** `sheetCutPlan` modülü (DOM-343'te yalnızca dizi öğeleri sıkılaştırılmıştı) istek/batch/layout/plan kayıt alanlarını ve levha/trim/placement alanlarını doğrudan okuyordu (yerel repro baz `fd922c6`: zarf `schemaVersion`, batch parçası `quantity`, batch levhası `widthMm`, placement `xMm`, serializer kaynak parçası `quantity` accessor getterRuns=1 ile `ready` dönüyordu; class-instance zarf, ek özellikli placement listesi sessizce kabul ediliyor, alan özeti zarfı `status` getterRuns=3 ile `ready` dönüyordu).
- **Teslimat:** Zarf, batch, batch parçası, levha, layout raporu/sonucu, trim, levha/placement ve plan kaynak parçası/levha/placement kayıtları ile JSON zarfı artık alan değeri okumadan önce own-data descriptor kopyalarından okunuyor (DOM-336..368 deseni); `denseDataArray` standart prototip, yoğun indeks ve own enumerable öğe zorunluluğu da denetliyor. Alt katmanlara yalnızca kopyalanmış kayıtlar iletiliyor; sparse/accessor/ek özellikli/subclass girdiler atomik `blocked` sonuç veriyor, getter çalıştırılmıyor, opaque hata mesajı sızdırılmıyor (yalnızca kayıtlı güvenli mesaj WeakMap aramasıyla iade ediliyor). Dense geçerli girdilerin mm geometrisi, 0.1 mm normalizasyonu, adetleri, alan toplamları ve kaynak Part kimlikleri değişmedi; kaynak istek değiştirilmiyor; wire format/fiyat/donanım/CNC çıkarımı yok. DOM-236 hostile-proxy beklentisi, durdurma noktasının kayıtlı zarf etiketi tanısına güncellendi (sıfır trap assertion'ı korunuyor).
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1090/1090 passed (baz 1089 + yeni DOM-369 regresyonu); hedef test dosyası 30/30 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + çağıranlar projectSheetCutPlan/projectSheetCutPlanAreaSummary, QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-370 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-371 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `dc15214` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-370, `dc15214` üzerinden dispatch dalında PR #439 ile sahiplenildiği için tekrarlanmadı; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok), bu dilimde uydurma sınır eklenmedi.
- **Denetim bulgusu:** `projectSheetCutPlanFreshness` (DOM-230/231 zarfları ve DOM-344 liste öğeleri sıkılaştırılmıştı) `grainDirectionsByPartId` eşlemesini `record`/`Object.entries` ile ve güncel üretim Part alanlarını (`id`, `grainDirection`) doğrudan okuyordu; `denseDataArray` prototip/yoğun anahtar/uzunluk sınırı olmadan `value.length` okuyordu (yerel repro baz `dc15214`: grain eşlemesi accessor getterRuns=2 ile `fresh`, Part `grainDirection` getterRuns=3, Part `id` getterRuns=1, class-instance grain eşlemesi `fresh` dönüyordu; class-instance Part kaydı ve ek özellikli Part listesi ancak freshness alan okumalarından sonra downstream'de reddediliyordu).
- **Teslimat:** Grain eşlemesi (en fazla 100.000 kayıt) ve her güncel Part kaydı artık alan değeri okumadan önce own-data descriptor ile kopyaya alınıyor; `denseDataArray` descriptor length (en fazla 100.000), standart prototip, yoğun indeks ve own enumerable öğe zorunluluğu denetliyor (DOM-344 öğe tanısı korunuyor); downstream'e yalnızca kopyalanmış üretim raporu/Part kayıtları iletiliyor (DOM-336..370 deseni); opaque hata değerleri kayıtlı genel tanıya dönüşüyor. Dense geçerli girdilerin mm geometrisi, adetleri ve kaynak Part kimlikleri değişmedi ve `fresh` kalıyor; kaynak istek değiştirilmiyor; wire format/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1091/1091 passed (baz 1090 + yeni DOM-371 regresyonu); hedef test dosyası 17/17 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + çağıran projectSheetCutPlanExport, QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-372 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-372 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `35a1835` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-370 PR #439 ile sahiplenildiğinden tekrarlanmadı; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok), bu dilimde uydurma sınır eklenmedi.
- **Denetim bulgusu:** `projectEdgeBandingConsumptionFile` (DOM-357'de yalnızca dizi öğeleri sıkılaştırılmıştı) grup kayıt alanlarını (`edgeBandingId`, `totalLengthMm`, …) doğrudan okuyor, `denseDataArray` prototip/yoğun anahtar/uzunluk sınırı olmadan `value.length` okuyor ve catch blokları `error.message` sızdırıyordu (yerel repro baz `35a1835`: accessor `totalLengthMm` getterRuns=1, ek özellikli/subclass grup dizileri ve Proxy grup dizisi `ready`, Proxy grup kaydı gizli mesajı diagnostic'e sızdırıyordu).
- **Teslimat:** Grup kayıtları, JSON zarfı ve `units` kaydı artık alan değeri okumadan önce own-data descriptor ile kopyaya alınıyor; listeler descriptor length (grup en fazla 1.000; Part/mobilya ID en fazla 10.000, mevcut sınırlar), standart prototip, yoğun indeks ve own enumerable öğe zorunluluğuyla denetleniyor (DOM-357 sparse tanısı korunuyor); downstream'e yalnızca kopyalanmış kayıtlar iletiliyor (DOM-336..371 deseni); modül içi doğrulama hataları kayıtlı güvenli mesajlar ve opaque hatalar genel tanıya dönüşüyor. Dense geçerli girdilerin mm toplamları (1100 mm), adetleri ve Part/mobilya provenance'ı değişmedi; kaynak grup değiştirilmiyor; wire format/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1092/1092 passed (baz 1091 + yeni DOM-372 regresyonu); hedef test dosyası 14/14 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + çağıranlar projectEdgeBandingConsumptionCsv/projectMaterialSummary/projectProduction, QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-373 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-373 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `14923bd` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-370 PR #439 ile sahiplenildiğinden tekrarlanmadı; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok), bu dilimde uydurma sınır eklenmedi.
- **Denetim bulgusu:** `projectMaterialSummaryFile` (DOM-356'da yalnızca dizi öğeleri sıkılaştırılmıştı) `stripFurnitureIds` içinde özet kayıtlarını spread ile kopyalıyor (atılan `furnitureIds` getter'ı dahil alan getter'ları çalışıyordu), özet ve iç içe kenar bantlama alanlarını doğrudan okuyor, `denseDataArray` prototip/yoğun anahtar/uzunluk sınırı olmadan `value.length` okuyor ve catch blokları `error.message`/`String(error)` ile opaque mesaj sızdırıyordu (yerel repro baz `14923bd`: accessor `material`/`furnitureIds`/`partIds`/iç içe `totalLengthMm` getterRuns=1 ile `ready`, ek özellikli/subclass özet ve Part listeleri, class-instance ve sembol anahtarlı kayıtlar `ready`, Proxy kayıt/dizi gizli mesajı diagnostic'e sızıyordu).
- **Teslimat:** Özet kayıtları, iç içe kenar bantlama kaydı, JSON zarfı ve `units` kaydı artık alan değeri okumadan önce own-data descriptor ile kopyaya alınıyor; `stripFurnitureIds` descriptor kopyadan `furnitureIds` siliyor (strict JSON parser `furnitureIds`'i hâlâ reddediyor); listeler descriptor length (özet en fazla 1.000; Part kimliği en fazla 10.000, mevcut sınırlar), standart prototip, yoğun indeks ve own enumerable öğe zorunluluğuyla denetleniyor (DOM-356 sparse tanısı korunuyor); downstream'e yalnızca kopyalanmış kayıtlar iletiliyor (DOM-336..372 deseni); modül içi doğrulama hataları kayıtlı güvenli mesajlar ve opaque hatalar genel tanıya dönüşüyor. Dense geçerli girdilerin mm kalınlığı, m²/m³ toplamları, adetleri ve Part provenance'ı değişmedi; kaynak özet değiştirilmiyor; wire format/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1093/1093 passed (baz 1092 + yeni DOM-373 regresyonu); hedef test dosyası 8/8 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + çağıran projectMaterialSummaryCsv, QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-374 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar, örn. kenar bandı tüketim CSV ve malzeme özet CSV own catch'leri); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-374 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `fc9d60a` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-370 PR #439 ile sahiplenildiğinden tekrarlanmadı; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectMaterialSummaryCsv` sertleştirilmiş JSON doğrulayıcısından önce `value.length` ve `group.furnitureIds` alanını doğrudan okuyordu (yerel repro baz `fc9d60a`: accessor `furnitureIds` getterRuns=1, fırlatan Proxy grup/dizi gizli mesajı diagnostic'e sızdırıyordu, ek özellikli/subclass özet listeleri `ready` dönüyordu); her iki CSV modülü de `error.message` catch'iyle opaque mesaj sızdırıyordu. Kenar bandı CSV serializer girdisini DOM-372'de sertleştirilmiş JSON dosya doğrulayıcısına devrediyordu ancak kendi catch'i aynı sızıntıya açıktı.
- **Teslimat:** Malzeme özet kayıtları `furnitureIds` okumadan önce own-data descriptor ile kopyalanıyor; özet (en fazla 1.000) ve mobilya kimliği (en fazla 10.000, mevcut sınırlar) listeleri descriptor length, standart prototip, yoğun indeks ve own enumerable öğe zorunluluğuyla denetleniyor (DOM-355 sparse tanısı korunuyor); iki CSV modülünün serializer/parser iç hataları kayıtlı güvenli mesajlar (`createSafeValidationError`/`safeThrownMessage`, DOM-336..373 deseni) ve opaque hatalar genel tanıya dönüşüyor. Dense geçerli girdilerin mm kalınlık/uzunlukları, adetleri ve Part/mobilya provenance'ı değişmedi; kaynak kayıtlar değiştirilmiyor; wire format/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1095/1095 passed (baz 1093 + yeni DOM-374 regresyonları); hedef CSV testleri 18/18 passed; strict shared-domain TypeScript 7.0.2 (değişen modüller + doğrudan bağımlılıklar QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-375 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-375 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `f6ae743` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-370 PR #439 ile sahiplenildiğinden tekrarlanmadı; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectQuoteSummaryFile` özet, maliyet özeti, kategori toplamları, maliyet satırı ve kaynak eşleme alanlarını doğrudan okuyor, liste `length`/`entries` çağrılarını prototip/yoğun anahtar sınırı olmadan yapıyordu (yerel repro baz `f6ae743`: accessor `status` getterRuns=2, satır `quantity` ve kategori toplamı `material` getterRuns=1, `sourcePartIds[0]` getterRuns=1 ile `ready`; ek özellikli/subclass `lineSources`, class-instance ve sembol anahtarlı özetler `ready`). `projectQuoteSummaryCsv` catch'leri `error.message` ile bozuk JSON hücresindeki `SyntaxError` mesajını (position içeren) diagnostic'e sızdırıyordu.
- **Teslimat:** Özet, maliyet özeti, kategori toplamları, maliyet satırı, kaynak eşleme kayıtları ile JSON zarfı/`units` kaydı artık alan değeri okumadan önce own-data descriptor ile kopyaya alınıyor; listeler descriptor length (satır/kaynak en fazla 10.000; Part/mobilya kimliği en fazla 10.000, mevcut sınırlar), standart prototip, yoğun indeks ve own enumerable öğe zorunluluğuyla denetleniyor; downstream'e yalnızca kopyalanmış kayıtlar iletiliyor (DOM-336..374 deseni). Teklif CSV modülünün iç hataları kayıtlı güvenli mesajlar (`createSafeValidationError`/`safeThrownMessage`) üretiyor; bozuk JSON hücresi yalnızca genel `CSV doğrulanamadı.` tanısını döndürüyor. Dense geçerli girdilerin mm rulo uzunlukları (100000/200000 mm), adetleri ve Part/donanım provenance'ı değişmedi; kaynak özet değiştirilmiyor; wire format/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1097/1097 passed (baz 1095 + yeni DOM-375 regresyonları); hedef testler quote-summary JSON 20/20 ve CSV 23/23 passed; strict shared-domain TypeScript 7.0.2 (değişen modüller + doğrudan bağımlılıklar QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-376 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-376 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `83ebabf` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-370 PR #439 ile sahiplenildiğinden tekrarlanmadı; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `calculateProjectPricedConsumptionSummary` üretim raporu zarfını (`schemaVersion`/`status`/`firstError`/`result`), sonuç kaydını ve fiyatlama seçenek alanlarını doğrudan okuyordu (yerel repro baz `83ebabf`: accessor `result` length modunda getterRuns=1 ile `ready`, roll modunda getterRuns=3; fırlatan Proxy rapor çağrının tamamından ham mesajıyla kaçıyordu). Teklif özeti roll dalı da `productionReport.result` alanını doğrudan okuyordu.
- **Teslimat:** Rapor zarfı, sonuç kaydı (`schemaVersion`/`furniture`/`parts`/`hardwareItems`) ve fiyatlama seçenekleri artık alan değeri okumadan önce own-data descriptor ile kopyaya alınıyor; downstream'e yalnızca kopyalanmış kayıtlar iletiliyor (DOM-336..375 deseni). İki modülün iç hataları kayıtlı güvenli mesajlar (`createSafeValidationError`/`safeThrownMessage`) üretiyor. `descriptorSafeInput.copyDenseDataRecordList` hataları kayıtlı güvenli mesajlara çeviriyor ve opaque reflection throw'larını etiket genel tanısına bağlıyor; sızan trap mesajını bekleyen üç eski test beklentisi (roll-spec ownKeys, roll-price descriptor, DOM-310 BOM trap) kayıtlı genel tanı + mesaj yokluğu olarak güncellendi (DOM-368/DOM-369 emsali). Dense geçerli girdilerin mm kalınlık/uzunlukları, adetleri, para birimi toplamları ve Part/donanım provenance'ı değişmedi; wire format/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1099/1099 passed (baz 1097 + yeni DOM-376 regresyonları); hedef testler priced-consumption + quote-summary + roll-plan + roll-cost + material-summary 87/87 passed; strict shared-domain TypeScript 7.0.2 (değişen modüller + doğrudan tüketiciler QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-377 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-377 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `d049554` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-370 PR #439 ile sahiplenildiğinden tekrarlanmadı; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectProduction.ts` zarf alanlarını (`schemaVersion`, listeler), mobilya `id`/`family` alanlarını, donanım/atama/panel açıklığı kayıt alanlarını ve çekmece grubu `id` alanını doğrudan okuyordu (yerel repro baz `d049554`: zarf `schemaVersion` getterRuns=1, mobilya `id`/`family` getterRuns=2, donanım `quantity` getterRuns=5, panel açıklığı `partId` getterRuns=5 ile `ready`; ek özellikli/subclass mobilya listeleri `ready`).
- **Teslimat:** Zarf alanları ve kimlik kayıtları artık alan değeri okumadan önce own-data descriptor ile kopyaya alınıyor; zarf listeleri (en fazla 100.000) descriptor length, standart prototip, yoğun indeks ve own enumerable öğe zorunluluğuyla denetleniyor; donanım/atama/panel açıklığı kayıtları kapalı izinli-anahtar kayıtları olarak kopyalanıyor; kenar bandı katalog liste okuyucusu DOM-308 mesajlarını koruyarak standart prototip zorunluluğunu da uyguluyor; downstream'e yalnızca kopyalanmış zarf alanları iletiliyor (DOM-336..376 deseni). Opaque reflection throw'ları kayıtlı genel tanılara dönüşüyor. DOM-238/DOM-243 hostile-getter beklentileri emsal uyarınca (DOM-368/DOM-369/DOM-376) kayıtlı kopya-sınırı tanıları + sıfır getter/trap iddiası korunarak güncellendi; DOM-243 geç-failure senaryosu descriptor fırlatan çekmece isteğiyle hâlâ blocked/kısmi sonuç yok iddiasını koruyor. Dense geçerli girdilerin mm ölçüleri (764×720×542 iç), Part adetleri, donanım adet/provenance'ı ve kenar bandı atama uzlaşısı değişmedi; kaynak istek değiştirilmiyor; wire format/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1100/1100 passed (baz 1099 + yeni DOM-377 regresyonu); hedef testler project-production + diagnostics 75/75 passed; strict shared-domain TypeScript 7.0.2 (değişen modül QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-378 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-379 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `b0945f6` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-378 açık PR #444 ile sahiplenildiğinden (roll-cost CSV) tekrarlanmadı; DOM-362 başlığındaki DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectSheetCutPlanFile.ts` rapor/sonuç/grup/levha-kaynağı alanlarını doğrudan okuyor ve iç kesim planını doğrulamadan önce ham haliyle `JSON.stringify` ediyordu (yerel repro baz `b0945f6`: accessor rapor `status` getterRuns=3, sonuç `sourcePartIds` getterRuns=1, grup `groupId` getterRuns=1 ve iç plan `stockSheet.widthMm` getterRuns=1 ile `ready`; ek özellikli/subclass grup listeleri, class-instance grup kaydı ve non-enumerable `groupId` sessizce kabul ediliyordu).
- **Teslimat:** Rapor/sonuç/grup/levha-kaynağı ve JSON zarfı kayıtları artık alan değeri okumadan önce own-data descriptor ile kapalı izinli-anahtar kopyasına alınıyor; kaynak Part/grup/Part kimliği/tanı listeleri (her biri en fazla 100.000; mevcut 100.000 seçili Part mesajı korunuyor) descriptor length, standart prototip, yoğun indeks ve own enumerable öğe zorunluluğuyla denetleniyor; iç kesim planı DOM-369'da sertleştirilmiş parser'a serileştirilmeden önce düz JSON verisi olarak derin kopyalanıyor (mevcut 64 derinlik tavanı, undefined/function/symbol alanlarında JSON.stringify atlama semantiği) — döngüsel/accessor planlar sıfır getter çalışmasıyla atomik bloklanıyor (DOM-336..378 deseni). DOM-235 opaque-Proxy beklentisi emsal uyarınca kayıtlı kopya-sınırı tanısına güncellendi; sıfır trap çağrısı iddiaları korunuyor. Dense geçerli girdilerin mm ölçüleri, Part adetleri, kaynak Part kapsamı ve snapshot round-trip'i değişmedi; wire format/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1101/1101 passed (baz 1100 + yeni DOM-379 regresyonu); hedef testler sheet-cut-plan file + provenance + freshness 78/78 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + doğrudan tüketiciler QA bayraklarıyla) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-380 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-380 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `e64acbf` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-378 açık PR #444 ile (roll-cost CSV), DOM-370 açık PR #439 ile sahiplenildiğinden tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectSheetCutPlanExport.ts` içindeki yerel `safeRecord`/`safeArray` kopyaları accessor/sparse/ek özellikli/subclass girdileri reddediyordu ancak yabancı Proxy reflection throw'ları `readProductionDiagnostics` üzerinden ham kaçıyordu ve tanı listeleri sınırsızdı (yerel repro baz `e64acbf`: fırlatan Proxy rapor trap mesajını aynen sızdırdı; 100.001 öğeli `projectErrors` listesi 100.001 tanı döndürdü).
- **Teslimat:** İki yardımcı da DOM-376 `copyDenseDataRecordList` desenine alındı; kayıtlı güvenli mesajlar korunur, opaque reflection throw'ları `<label> güvenli biçimde incelenemedi.` tanısına dönüşür; tanı ve conflict kaynak listeleri length descriptor'ından `Reflect.ownKeys` taramasından önce denetlenen kardeş 100.000 sınırına bağlandı. DOM-233/DOM-231 export kapısı beklentileri emsal uyarınca (DOM-368/DOM-369/DOM-376) kayıtlı kopya-sınırı tanılarına güncellendi; sıfır inspection/sızıntı iddiaları korundu. Dense geçerli girdilerin tanı provenance'ı (source/furnitureId/family/code/message), mm ölçüleri ve Part kapsamı değişmedi; kaynak rapor değiştirilmiyor; wire format/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1102/1102 passed (baz 1101 + yeni DOM-380 regresyonu); hedef testler export + freshness + nesting-batches + provenance 64/64 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + doğrudan tüketiciler QA bayraklarıyla, çıkış 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-381 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-381 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `da42512` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-378 açık PR #444 ile (roll-cost CSV), DOM-370 açık PR #439 ve DOM-345 açık PR #433 ile sahiplenildiğinden tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectSheetCutPlan.ts` içindeki `record()` yalnızca nesne tipini denetliyor ve ham referansı döndürüyordu; `denseDataArray` yalnızca length/indeks descriptor'ına bakıyordu (yerel repro baz `da42512`: accessor istek `schemaVersion`, batch raporu `status`, grup `materialId` ve layout `groupId` getterRuns=1 ile `ready` döndü; ek özellikli/subclass batch listeleri ve class-instance grup sessizce kabul edildi; fırlatan Proxy zarf ham mesajını sızdırdı; batch parça/levha accessor'ları downstream bloklansa da getter çalıştırdı).
- **Teslimat:** Kayıtlar alan değeri okumadan önce own-data descriptor ile düz/null-prototype kopyaya alınıyor; batch/grup/layout/snapshot listeleri length descriptor'ı `Reflect.ownKeys` taramasından önce denetlenen, standart prototipli (en fazla 100.000), yoğun indeksli ve own enumerable öğeli olma zorunluluğuyla doğrulanıyor; modül içi tüm doğrulama hataları kayıtlı güvenli mesajlar ve catch `safeThrownMessage` kullanıyor — opaque Proxy throw'ları yalnızca kayıtlı genel tanıya dönüşüyor. Snapshot zarfı/kayıtları bu tüketici sınırında kopyalanıp `validateProjectPartSnapshot`'a öyle veriliyor; doğrudan snapshot create/validate/compare sertleştirmesi DOM-345 (açık PR #433) olarak kaldı ve o dosya değiştirilmedi. Ölü `identifiers()` yardımcısı kaldırıldı. Dense geçerli girdilerin mm ölçüleri, Part adetleri/kapsamı, JSON round-trip'i değişmedi; kaynak istek değiştirilmiyor; wire format/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1103/1103 passed (baz 1102 + yeni DOM-381 regresyonu); hedef test `projectSheetCutPlan.test.mjs` 11/11 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + komşu sheet-cut-plan modülleri QA bayraklarıyla, çıkış 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-382 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-382 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `928de09` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-378 açık PR #444 ile (roll-cost CSV), DOM-370 açık PR #439 ve DOM-345 açık PR #433 ile sahiplenildiğinden tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** DOM-341/DOM-342 yalnızca parça dizisi öğelerini sertleştirmişti; `sheetNestingInput.ts` ve `sheetNestingLayout.ts` zarf/levha/parça/trim alanlarını doğrudan okuyordu (yerel repro baz `928de09`: accessor zarf `schemaVersion`, levha `widthMm` ve parça `quantity` getterRuns=5 ile `ready` döndü; class-instance zarf/levha/parça, sembol anahtarlı levha, ek özellikli/subclass parça listeleri ve enumerable olmayan `quantity` kabul edildi; layout `totalPieceCount` accessor'ı getterRuns=3 ile `ready` döndü; fırlatan Proxy gizli mesajını `errorMessage` üzerinden aynen sızdırdı).
- **Teslimat:** İstek/levha/parça/batch zarfı/trim kayıtları alan değeri okumadan önce own-data descriptor ile kapalı izinli-anahtar kümeleriyle düz/null-prototype kopyaya alınıyor; parça listeleri length descriptor'ı `Reflect.ownKeys` taramasından önce denetlenen, standart prototipli (en fazla 100.000), yoğun indeksli ve own enumerable öğeli olma zorunluluğuyla doğrulanıyor; layout modülündeki tüm doğrulama hataları kayıtlı güvenli mesajlar ve her iki catch `safeThrownMessage` kullanıyor — opaque Proxy throw'ları yalnızca kayıtlı genel tanıya dönüşüyor. DOM-341 dönemi opaque-Proxy beklentisi sıfır-trap iddiası korunarak kayıtlı kopya-sınırı tanısına güncellendi (DOM-368/369/376/379/380/381 emsali). Dense geçerli girdilerin mm geometrisi (2800×2070 levha, 500×700 parça), adetleri, damar dönüşleri ve kaynak girdi mutasyonsuzluğu değişmedi; tel formatı/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1105/1105 passed (baz 1103 + yeni DOM-382 regresyonları); hedef testler sheet-nesting input + layout 37/37 passed; strict shared-domain TypeScript 7.0.2 (değişen modüller + doğrudan tüketiciler sheetCutPlan/projectSheetNestingInput/projectSheetNestingBatches/projectSheetCutPlan QA bayraklarıyla, çıkış 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-383 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-384 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `f0e4e49` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-383 açık PR #446 ile sahiplenildiğinden (`projectMaterialCostBasis.ts`) tekrarlanmadı; DOM-378/370/345 açık PR'larla sahipli; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectMaterialSummary.ts` zarf `schemaVersion`, furniture/Part listeleri ve Part alanlarını (`materialId`, ölçüler, `quantity`, `panelGeometry`, `edgeBandingByEdge`) doğrudan okuyordu; donanım BOM izi de `value.parts` alanlarını doğrudan okuyordu (yerel repro baz `f0e4e49`: accessor zarf/furniture/`materialId`/kenar bandı/yönsel giriş getter'ları çalışıp `ready` döndü; class-instance Part kayıtları ve ek özellikli Part listeleri kabul edildi; fırlatan Proxy Part gizli mesajını aynen sızdırdı).
- **Teslimat:** Zarf, furniture ve Part kayıtları (Part şekli aileye göre değiştiğinden izinli geniş kopya) ile iç içe kenar bandı/yönsel/panel geometrisi/açıklık kayıtları alan değeri okumadan önce own-data descriptor ile düz/null-prototype kopyaya alınıyor; furniture/Part/açıklık listeleri length descriptor'ı `Reflect.ownKeys` öncesinde denetlenen, standart prototipli (en fazla 100.000), yoğun indeksli ve own enumerable öğeli olma zorunluluğuyla doğrulanıyor; modül içi tüm doğrulama hataları kayıtlı güvenli mesajlar ve catch'ler `safeThrownMessage` kullanıyor — opaque Proxy throw'ları yalnızca kayıtlı genel tanıya dönüşüyor (DOM-336..383 deseni). Dense geçerli girdilerin mm geometrisi, adetleri, m²/m³ toplamları ve Part/donanım provenance'ı değişmedi; kaynak girdi değiştirilmiyor; tel formatı/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1107/1107 passed (baz 1105 + 2 DOM-384 regresyonu); hedef test `projectMaterialSummary.test.mjs` 22/22 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + doğrudan tüketiciler QA bayraklarıyla, çıkış 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-385 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-385 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `0567eb9` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-383 açık PR #446 ile sahiplenildiğinden (`projectMaterialCostBasis.ts`) tekrarlanmadı; DOM-378/370/345 açık PR'larla sahipli; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectQuoteRevisionSourceMapComparisonFile.ts` girdiyi descriptor-safe `copyJson` ile kopyalasa da modül içi ham `Error` throw'ları ve `error instanceof Error ? error.message` catch'i kullanıyordu; opaque Proxy reflection throw'u ham mesajı aynen diagnostics'e sızdırıyordu (yerel repro baz `0567eb9`: fırlatan Proxy `serializeProjectQuoteRevisionSourceMapComparisonFile` sonucunda gizli mesajı blocked diagnostics içinde döndürdü).
- **Teslimat:** Modül içi tüm doğrulama hataları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi ve her iki catch `safeThrownMessage` kullanıyor — opaque Proxy throw'ları yalnızca kayıtlı genel tanıya dönüşüyor (DOM-336..384 deseni). Dense geçerli girdilerin provenance karşılaştırması, JSON v1 round-trip ve kayıtlı tanı mesajları değişmedi; tel formatı/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1108/1108 passed (baz 1107 + 1 DOM-385 regresyonu); hedef test `projectQuoteRevisionSourceMapComparisonFile.test.mjs` 6/6 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `projectQuoteRevision`/`safeThrownMessage`, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-386 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-386 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `663c620` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-383 açık PR #446 ile sahiplenildiğinden (`projectMaterialCostBasis.ts`) tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectEdgeBandingProjectFile.ts` proje/atama kayıtlarını own-descriptor denetimleriyle güvenli kopyalasa da modül içi ham `Error` throw'ları ve üç `error instanceof Error ? error.message` catch'i kullanıyordu; opaque Proxy reflection throw'u ham mesajı aynen diagnostics'e sızdırıyordu (yerel repro baz `663c620`: fırlatan Proxy zarf read/update ve iç içe fırlatan Proxy atama gizli mesajı blocked diagnostics içinde döndürdü).
- **Teslimat:** Modül içi tüm doğrulama hataları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi ve üç catch de `safeThrownMessage` kullanıyor — opaque Proxy throw'ları yalnızca kayıtlı genel tanıya dönüşüyor (DOM-336..385 deseni); DOM-305 trap-mesaj beklentileri genel tanı + sızıntı-yokluğu assertion'larıyla sıkılaştırıldı. Dense geçerli v2 mm/m atamaları (tüm-Parça ve kenar bazlı), JSON v1/v2 zarf sözleşmesi ve kayıtlı tanı mesajları değişmedi; tel formatı/birim/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1109/1109 passed (baz 1108 + 1 DOM-386 regresyonu); hedef test `projectEdgeBandingProjectFile.test.mjs` 14/14 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `safeThrownMessage`, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-387 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-387 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `d6ab806` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-383 açık PR #446 ile sahiplenildiğinden (`projectMaterialCostBasis.ts`) tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectEdgeBandingRollPricingProjectFile.ts` proje ve fiyatlama kayıtlarını own-descriptor denetimleriyle güvenli kopyalasa da modül içi ham `Error` throw'ları ve üç `error instanceof Error ? error.message : String(error)` catch'i kullanıyordu; opaque Proxy reflection throw'u ham mesajı aynen diagnostics'e sızdırıyordu (yerel repro baz `d6ab806`: fırlatan Proxy proje read/write, iç içe fırlatan Proxy fiyatlama write ve kayıtlı uzantı descriptor trap'i gizli mesajı blocked diagnostics içinde döndürdü).
- **Teslimat:** Modül içi tüm doğrulama hataları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi ve üç catch de `safeThrownMessage` kullanıyor — opaque Proxy throw'ları yalnızca kayıtlı genel tanıya dönüşüyor (DOM-336..386 deseni); mevcut descriptor/ownKeys trap-mesajı beklentileri genel tanı + sızıntı-yokluğu assertion'larıyla sıkılaştırıldı. Dense geçerli mm rulo ölçüleri (100000/50000 mm, 25 mm sabit ek payı), `rulo` birimli minor fiyatları, para birimi ve kaynak provenance'ı ile v1/v2 proje zarf sözleşmesi değişmedi; tel formatı/birim/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1110/1110 passed (baz 1109 + 1 DOM-387 regresyonu); hedef test `projectEdgeBandingRollPricingProjectFile.test.mjs` 23/23 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `safeThrownMessage` + `projectQuotePricingSnapshot` tüketicisi, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-388 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-390 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `bab975e` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-388 açık PR #447, DOM-389 açık PR #448 ve DOM-383 açık PR #446 ile sahiplenildiğinden tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectEdgeBandingRollCostCsv.ts` modül içi ham `Error` throw'ları ve serialize/parse `error instanceof Error ? error.message : String(error)` catch'leri kullanıyordu; opaque Proxy trap throw'u ham mesajı aynen diagnostics'e sızdırıyordu (yerel repro baz `bab975e`: zarf `status` get trap'i ve `ownKeys` trap'i gizli mesajı blocked diagnostics içinde döndürdü).
- **Teslimat:** Modül içi tüm doğrulama hataları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi ve serialize/parse catch'leri `safeThrownMessage` kullanıyor — opaque Proxy throw'ları yalnızca kayıtlı genel tanıya dönüşüyor (DOM-336..389 deseni); kayıtlı parse tanıları (örn. başlık/özet satırı eksikliği) korundu. Dense geçerli CSV v1 mm rulo uzunlukları (500/1000 mm), rulo adetleri, satın alınan uzunluklar, TRY minor toplamları (62000) ve Part/mobilya/kaynak provenance'ı değişmedi; tel formatı/birim/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1111/1111 passed (baz 1110 + 1 DOM-390 regresyonu); hedef test `projectEdgeBandingRollCostCsv.test.mjs` 17/17 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `safeThrownMessage` + `projectEdgeBandingRollCostSummary`, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-391 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-391 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `314586b` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-388 açık PR #447, DOM-389 açık PR #448 ve DOM-383 açık PR #446 ile sahiplenildiğinden tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectLaborOperationPricing.ts` kullanım/tarife listelerini descriptor-safe kopya ile doğrulasa da modül içi ham `Error` throw'ları ve iki `error instanceof Error ? error.message : String(error)` catch'i kullanıyordu; iptal edilmiş Proxy listelerinde `Array.isArray` denetiminden fırlayan ham motor mesajı doğrudan `diagnostics` içine sızıyordu (yerel repro baz `314586b`: revoked tariff/usage Proxy girdileri `Cannot perform 'IsArray' on a proxy that has been revoked` döndürdü).
- **Teslimat:** Modül içi tüm doğrulama hataları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi ve doğrulama/maliyet catch'leri `safeThrownMessage` kullanıyor — opaque Proxy throw'ları yalnızca kayıtlı ilgili genel tanılara dönüşüyor (DOM-336..390 deseni). Dense geçerli işçilik/operasyon süreleri, `min`/`h` birim eşleşmesi, TRY minor toplamları (1,5 h × 2400 = 3600) ve tarife/kaynak provenance'ı değişmedi; birim dönüşümü, fiyat, donanım veya CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1112/1112 passed (baz 1111 + 1 DOM-391 regresyonu); hedef test `projectLaborOperationPricing.test.mjs` 11/11 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `safeThrownMessage` + `projectQuoteSummary` tüketicisi, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-392 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-392 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `d51cbf5` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-388 açık PR #447, DOM-389 açık PR #448 ve DOM-383 açık PR #446 ile sahiplenildiğinden tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectEdgeBandingRollCostSummary.ts` DOM-390 CSV serileştiricisinin kaynağıdır; plan/fiyat kayıtlarını descriptor-safe kopya ile doğrulasa da modül içi ham `Error` throw'ları ve `error instanceof Error ? error.message : String(error)` tabanlı `diagnosticMessage` kullanıyordu; iptal edilmiş Proxy rulo planında `Array.isArray` denetiminden ve fırlatan `getPrototypeOf` zarfından gelen ham mesajlar doğrudan `diagnostics` içine sızıyordu (yerel repro baz `d51cbf5`: revoked plan `Cannot perform 'IsArray'...` döndürdü, fırlatan zarf gizli mesajı döndürdü).
- **Teslimat:** Modül içi tüm doğrulama hataları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi ve `diagnosticMessage` `safeThrownMessage` kullanıyor — opaque Proxy throw'ları yalnızca kayıtlı genel tanıya dönüşüyor (DOM-336..391 deseni). Dense geçerli mm rulo uzunlukları (500/1000 mm), rulo adetleri (2/1), satın alınan uzunluklar, TRY minor toplamları (62000) ve Part/mobilya/kaynak provenance'ı değişmedi; tel formatı/birim/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1113/1113 passed (baz 1112 + 1 DOM-392 regresyonu); hedef test `projectEdgeBandingRollCostSummary.test.mjs` 14/14 passed; özet+CSV testleri 31/31 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `safeThrownMessage` + `projectEdgeBandingRollCostCsv` tüketicisi, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-393 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-393 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `7f4b06f` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-388 açık PR #447, DOM-389 açık PR #448 ve DOM-383 açık PR #446 ile sahiplenildiğinden tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectQuotePricingSnapshot.ts` zarfı, katalog kayıtlarını ve sınırlı teklif kaynaklarını descriptor-safe kopyayla doğrulasa da modül içi ham `Error` throw'ları, herhangi bir `Error`'ı aynen yeniden fırlatan `copyOwnEnumerableDataRecord` catch'i ve dört `error instanceof Error ? error.message : String(error)` catch'i kullanıyordu; fırlatan `getPrototypeOf` zarfından, fırlatan `ownKeys` maliyet-temeli kaydından ve fırlatan `getPrototypeOf` fiyat tablosundan gelen ham mesajlar doğrudan `diagnostics` içine sızıyordu (yerel repro baz `7f4b06f`: üç yol da gizli mesajı döndürdü).
- **Teslimat:** Modül içi tüm doğrulama hataları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi; kayıt kopya catch'i yalnızca kayıtlı hataları yeniden fırlatıyor, diğerleri kayıtlı genel etikete dönüşüyor ve giriş catch'leri `safeThrownMessage` kullanıyor — opaque Proxy throw'ları yalnızca kayıtlı genel tanılara dönüşüyor (DOM-336..392 deseni). Dense geçerli tarihli snapshot (quotedOn 2026-11-30), fiyat/tarife katalog provenance'ı, 2 satır kaynağı ve genel toplam uzlaşımı değişmedi; tel formatı/birim/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1114/1114 passed (baz 1113 + 1 DOM-393 regresyonu); hedef test `projectQuotePricingSnapshot.test.mjs` 36/36 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `safeThrownMessage` + `projectQuoteSummary` tüketicisi, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-394 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-394 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `90fedc7` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-388 açık PR #447, DOM-389 açık PR #448 ve DOM-383 açık PR #446 ile sahiplenildiğinden tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectQuoteRevision.ts` revizyon girdisini descriptor-safe `cloneRevisionInput` ile kopyalasa da modül içi 209 ham `Error` throw'u ve on `error instanceof Error ? error.message : String(error)` catch'i kullanıyordu; fırlatan `ownKeys` zarfından create/validate/compare yolları, fırlatan `getOwnPropertyDescriptor` geçmişinden kapasite/append yolları ve iptal edilmiş zarftan ham `IsArray` mesajı doğrudan `diagnostics` içine ve kapasite engelleyici metnine sızıyordu (yerel repro baz `90fedc7`: beş yol da gizli mesajı döndürdü, iptal edilmiş Proxy ham revoked mesajını döndürdü). Bu modül quote-revision file/comparison/source-map tüketicilerinin yukarısındadır; sızıntının kök kaynağı burasıdır.
- **Teslimat:** Modül içi tüm doğrulama hataları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi ve on giriş catch'i de `safeThrownMessage` kullanıyor — opaque Proxy throw'ları giriş noktası başına kayıtlı genel tanıya dönüşüyor (DOM-336..393 deseni). Dense geçerli ilk revizyon (project-42, revizyon 1) ve genel toplam uzlaşımı değişmedi; tel formatı/birim/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1115/1115 passed (baz 1114 + 1 DOM-394 regresyonu); hedef test `projectQuoteRevision.test.mjs` 125/125 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `safeThrownMessage` + `projectQuoteRevisionFile`/`projectQuoteRevisionComparisonFile`/`projectQuoteRevisionComparisonCsv` tüketicileri, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-395 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar, örn. quote-revision comparison file/CSV serileştirici catch'leri); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-395 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `df7372e` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-388 açık PR #447, DOM-389 açık PR #448 ve DOM-383 açık PR #446 ile sahiplenildiğinden tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectQuoteRevisionComparisonFile.ts` modül içi ~180 ham `Error` throw'u, iki `error instanceof Error ? error.message : String(error)` catch'i ve try öncesi `isRecord` kontrolü kullanıyordu; fırlatan `ownKeys`/`getOwnPropertyDescriptor` zarfı ve iç içe comparison Proxy'leri gizli trap mesajını blocked JSON ve CSV tanılarına sızdırıyordu, iptal edilmiş zarf ise ham `IsArray`/revoked mesajını çağırana fırlatıyordu (yerel repro baz `df7372e`). Bu modül comparison CSV serileştiricisinin kaynağıdır; sızıntının kök kaynağı burasıdır.
- **Teslimat:** Modül içi tüm doğrulama hataları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi, iki giriş catch'i de `safeThrownMessage` kullanıyor ve kayıt kontrolü serileştirici try'ı içine taşındı — opaque Proxy throw'ları yalnızca kayıtlı genel tanılara dönüşüyor (DOM-336..394 deseni) ve CSV tüketicisi artık sızan trap mesajı taşımıyor. Dense geçerli hazır karşılaştırma (project-42) değişmedi; tel formatı/birim/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1116/1116 passed (baz 1115 + 1 DOM-395 regresyonu); hedef test `projectQuoteRevisionComparisonFile.test.mjs` 23/23 passed; strict shared-domain TypeScript (yerel 5.9.2 binary'si; CI 7.0.2 pinler) değişen modül + `safeThrownMessage` + `projectQuoteRevisionComparisonCsv` tüketicisinde exit 0 başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-396 — kalan production sınır denetimi (örn. comparison CSV serileştiricisinin kendi catch'leri); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-396 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `71ec7cc` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-388 açık PR #447, DOM-389 açık PR #448 ve DOM-383 açık PR #446 ile sahiplenildiğinden tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectQuoteRevisionComparisonCsv.ts` modül içi 38 ham `Error` throw'u ve ham motor `SyntaxError` mesajlarını blocked tanılara sızdıran bir parser catch'i (`error instanceof Error ? error.message : String(error)`) kullanıyordu; üç doğrudan `JSON.parse` liste-hücre sitesi (sourcePartIds, rulo furnitureIds, donanım listeleri) kapanmamış JSON'da `Unterminated string in JSON at position 20 (line 1 column 21)` benzeri motor mesajını aynen döndürüyordu (yerel repro baz `71ec7cc`). Serileştirici girişi DOM-395 ile zaten yukarı akışta korunuyordu.
- **Teslimat:** Modül içi tüm doğrulama hataları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi, parser catch'i `safeThrownMessage` kullanıyor ve liste hücrelerinin tamamı bozuk JSON'u kayıtlı etiket tanısına eşleyen `parseStringListCell` üzerinden geçiyor — opak throw'lar yalnızca kayıtlı tanılara dönüşüyor (DOM-336..395 deseni). Dense geçerli round-trip (project-42, donanım BOM kökeni) değişmedi; tel formatı/birim/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1117/1117 passed (baz 1116 + 1 DOM-396 regresyonu); hedef test `projectQuoteRevisionComparisonCsv.test.mjs` 32/32 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `safeThrownMessage` + `projectQuoteRevisionComparisonFile` tüketicisi, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-397 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-397 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `f341b9f` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-388 açık PR #447, DOM-389 açık PR #448 ve DOM-383 açık PR #446 ile sahiplenildiğinden tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectQuoteRevisionFile.ts` `validateProjectQuoteRevisionHistory` çağrısını serileştirici try dışında yapıyor ve catch'i `error instanceof Error ? error.message : String(error)` kullanıyordu; iptal edilmiş Proxy geçmiş girdisi, yukarı akış doğrulayıcının try öncesi kayıt kontrolü `Array.isArray` ile karşılaştığı için çağrıdan ham `Cannot perform 'IsArray' on a proxy that has been revoked` TypeError olarak kaçıyordu (yerel repro baz `f341b9f`).
- **Teslimat:** Doğrulama ve serileştirme aynı try içinde; modül içi tek doğrulama hatası kayıtlı güvenli mesaj (`createSafeValidationError`), serileştirici catch'i `safeThrownMessage` ile kayıtlı genel tanıyı (`Teklif revizyon geçmişi JSON dosyası güvenli biçimde incelenemedi.`) kullanıyor ve parser son doğrulamayı aynı desenle sarıyor — opak throw'lar yalnızca kayıtlı tanılara dönüşüyor (DOM-336..396 deseni). Dense geçerli v1 round-trip (2 revizyon, genel toplam mutabakatı) değişmedi; tel formatı/1 MiB sınırı/birim/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1118/1118 passed (baz 1117 + 1 DOM-397 regresyonu); hedef test `projectQuoteRevision.test.mjs` 126/126 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `safeThrownMessage` + `projectQuoteRevisionProjectFile` tüketicisi, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-398 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-398 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `f29aa4a` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-388 açık PR #447, DOM-389 açık PR #448 ve DOM-383 açık PR #446 ile sahiplenildiğinden tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectEdgeBandingRollPlan.ts` üst seviye tüketim/rulo listelerini descriptor-safe kopyalasa da iç Part/mobilya kimlik listelerini kopyalayan yerel `copyDenseStringList` doğrudan okuyor ve giriş catch'i `error instanceof Error ? error.message : String(error)` kullanıyordu; iptal edilmiş iç Part kimlik listesi ham `Cannot perform 'IsArray' on a proxy that has been revoked` mesajını, fırlatan `getPrototypeOf`/`ownKeys` Proxy'leri gizli trap mesajını tanıya sızdırıyordu (yerel repro baz `f29aa4a`).
- **Teslimat:** Modül içi 8 doğrulama hatasının tamamı kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi (özgül tanılar korunur), catch `safeThrownMessage` ile kayıtlı genel tanıyı (`Kenar bandı rulo planı güvenli biçimde incelenemedi.`) kullanıyor — opak throw'lar yalnızca kayıtlı tanılara dönüşüyor (DOM-336..397 deseni). Dense geçerli mm rulo toplamları (2100 tüketilen, 100 mm açık ek pay ile 2200 gerekli, 3 rulo, 3000 satın alınan, 800 artık) değişmedi; tel formatı/birim/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1119/1119 passed (baz 1118 + 1 DOM-398 regresyonu); hedef test `projectEdgeBandingRollPlan.test.mjs` 11/11 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `safeThrownMessage` + `projectQuoteSummary` tüketicisi, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-399 — kalan production sınır denetimi (`f29aa4a` bazında envanterlenen kalan sızıntılı catch'ler: `projectQuoteRevisionProjectFile.ts`, `projectMaterialCostBasis.ts`); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-399 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `fc33a11` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-388 açık PR #447, DOM-389 açık PR #448 ve DOM-383 açık PR #446 ile sahiplenildiğinden tekrarlanmadı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectMaterialCostBasis.ts` 69 ham `Error` throw'u, ham mesaj okuyan giriş catch'i ve aynı desende `quoteDiagnostic` yardımcısı kullanıyordu; iptal edilmiş zarf/iç rapor ham `Cannot perform 'IsArray' on a proxy that has been revoked` mesajını, fırlatan `ownKeys` zarfı ve iç rapor `get` trap'i gizli trap mesajını tanıya sızdırıyordu (yerel repro baz `fc33a11`).
- **Teslimat:** Modül içi 69 doğrulama hatasının tamamı kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi (kategori toplamı uyumsuzluğu gibi özgül tanılar korunur), iki giriş tanısı da `safeThrownMessage` ile kayıtlı genel tanılara (`Malzeme maliyet temeli güvenli biçimde incelenemedi.`, `Teklif malzeme maliyet temeli güvenli biçimde incelenemedi.`) dönüşür — opak throw'lar yalnızca kayıtlı tanılara dönüşüyor (DOM-336..398 deseni). Kapsam notu: DOM-383/PR #446'nın bu dosyadaki sparse/accessor descriptor-kopya kapsamı burada uygulanmadı ve PR #446'nındır; iki iş de land ederse hata-kayıt satırlarının merge'de uzlaştırılması gerekir. Dense geçerli net tüketim temeli (TRY, 2000 minor, 2 kaynak) değişmedi; tel formatı/birim/fiyat/donanım/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1120/1120 passed (baz 1119 + 1 DOM-399 regresyonu); hedef test `projectMaterialCostBasis.test.mjs` 19/19 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `safeThrownMessage` + `projectQuotePricingSnapshot` tüketicisi, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-400 — kalan production sınır denetimi (bu bazdaki kalan ham-mesaj envanteri: DOM-388/PR #447 sahipliğindeki `projectQuoteRevisionProjectFile.ts`; davranmadan önce sahiplik durumu yeniden kontrol edilmeli); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 9 Aralık 2026 — DOM-400 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `18e3ab7` (`dev/github-work`; dispatch dalı aynı SHA'daydı, çalışma `dev/github-work` üzerinde yapıldı). DOM-002 DONE; DOM-388 açık PR #447, DOM-389 açık PR #448 ve DOM-383 açık PR #446 ile sahiplenildiğinden tekrarlanmadı; kalan tek ham `error.message` envanteri PR #447 sahipliğindeki `projectQuoteRevisionProjectFile.ts` olarak bu bazda yeniden doğrulandı; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectMaterialSummary.ts` içinde `calculateProjectHardwareConsumptionSummary` korumasız `requireRecord` (`Array.isArray`) ile giriyordu; kardeş malzeme/kenar bandı özetleri descriptor-güvenli kopya üzerinden girerken iptal edilmiş üretim zarfı donanım tüketimi ve ondan önce ona devreden donanım BOM izinde ham `Cannot perform 'IsArray' on a proxy that has been revoked` TypeError olarak kaçıyordu (yerel repro baz `18e3ab7`); iç içe furniture/parts/hardwareItems/sourcePartIds iptal edilmiş Proxy'leri zaten kayıtlı tanılara dönüşüyordu.
- **Teslimat:** Donanım tüketimi girişi aynı dosyadaki `copyPlainDataRecord` catch desenini izler: kayıtlı mesajlar korunur, opak throw'lar yalnızca kayıtlı genel tanıya (`Proje üretim sonucu güvenli biçimde incelenemedi.`) dönüşür (DOM-336..399 deseni); BOM izi aynı kayıtlı tanıyı zarf girişinde de miras alır. Dense geçerli donanım toplamları (hinge-110, adet, 1 satır, totalQuantity 2, kaynak Part kökeni; izde thicknessMm 18) değişmedi; tel formatı/birim/miktar/fiyat/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1121/1121 passed (baz 1120 + 1 DOM-400 regresyonu); hedef test `projectMaterialSummary.test.mjs` 23/23 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `safeThrownMessage` + malzeme özeti dosya/CSV tüketicileri, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-401 — kalan production sınır denetimi (bu bazda envanterlenen sonraki opak-throw adayı: `projectPartSnapshot.ts` doğrulayıcıları iptal edilmiş Proxy `IsArray` TypeError'larını ve ham snapshot `JSON.parse` SyntaxError'larını çağırana kaçırıyor); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-401 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `dc0752f` (`dev/github-work`). DOM-002 DONE; DOM-400'ün önerdiği `projectPartSnapshot.ts` kapsamı DOM-345/açık PR #433 ile sahiplendiğinden tekrarlanmadı; DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `panelCutoutGeometry.ts` yalnızca açıklık listesini descriptor ile kopyalıyordu (DOM-347); zarf/açıklık/kenar-bandı kayıtları doğrudan okunuyordu. Yerel repro (baz `dc0752f`): iptal edilmiş zarf ile iptal edilmiş açıklık listesi/açıklık kaydı ham `Cannot perform 'IsArray' on a proxy that has been revoked` TypeError olarak kaçıyor, fırlatan `ownKeys` zarfı gizli trap mesajını sızdırıyordu; accessor `widthMm`/`cutouts` alanı, açıklık `xMm` ve dış kenar bandı `top` getter çalıştırarak (sırasıyla 1/1/1/2) hazır geometri üretiyordu.
- **Teslimat:** Zarf, açıklıklar ve iki kenar-bandı kaydı artık own-enumerable-data descriptor kopyalarıyla giriyor (yalnız düz/null prototip; sembol/accessor/non-enumerable alanlar reddedilir); açıklık listesi ayrıca standart Array prototipi, data length ve dense own key ister; giriş sarmalayıcısı kalan opak throw'ları kayıtlı genel tanıya (`Panel kesit geometrisi güvenli biçimde incelenemedi.`) çevirir ve özgül kayıtlı tanılar (DOM-347 sparse/accessor listesi, 0.1 mm normalizasyonu, sınır/ayrışma) korunur (DOM-336..400 deseni). DOM-241B tüketici beklentisi, getter hiç çalışmadan yaprağın özgül accessor tanısını koruyacak şekilde güncellendi. Dense geçerli geometri (cutoutAreaMm2 120000, netFaceAreaMm2 480000, netVolumeMm3 8640000) değişmedi; birimler (mm)/0.1 mm normalizasyon/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1122/1122 passed (baz 1121 + 1 DOM-401 regresyonu); hedef testler `panelCutoutGeometry.test.mjs` 16/16, `projectProduction.test.mjs` 74/74, `projectMaterialSummary.test.mjs` 23/23 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + `safeThrownMessage` + `projectProduction`/`projectMaterialSummary` tüketicileri, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-402 — kalan production sınır denetimi (aday: DOM-345/PR #433 sahipliğindeki `projectPartSnapshot.ts` ham opak-throw kaçakları; davranmadan önce sahiplik durumu yeniden kontrol edilmeli); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-403 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `554aa41` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-385/DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `bookshelfConstruction.ts` validate/calculate girişleri zarfı doğrudan okuyordu. Yerel repro (baz `554aa41`): iptal edilmiş zarf ham `Cannot perform 'IsArray' on a proxy that has been revoked` TypeError olarak kaçıyor, fırlatan `getPrototypeOf`/`ownKeys` zarfı gizli trap mesajını sızdırıyordu; iptal edilmiş materials/furniture/shelves/divider kayıtları da aynı şekilde kaçıyordu.
- **Teslimat:** İki giriş DOM-402 dolap desenini izler: iç uygulamalar özgül kayıtlı tanıları (şema, mm/0.1 mm normalizasyonu, bölücü/raf geometrisi, katalog donanımı) korur, public sarmalayıcılar opak throw'ları `safeThrownMessage` ile kayıtlı genel tanıya (`Kitaplık konstrüksiyon isteği güvenli biçimde incelenemedi.`) çevirir (DOM-336..402 deseni). DOM-240A tüketici beklentisi yaprağın kayıtlı genel tanısına güncellendi (DOM-402 uygulaması). Dense geçerli geometri (iç 764x2000x282 mm, raf adedi 3) değişmedi; birimler (mm)/miktar/donanım toplamları/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1123/1123 passed (baz 1122 + 1 DOM-403 regresyonu); hedef testler bookshelf 20/20, projectProduction+wardrobe+cabinet birleşik 127/127 passed; frontend unit 742/742 passed; strict shared-domain TypeScript (değişen modül + safeThrownMessage + bodyPanelMaterials/cabinet/projectProduction tüketicileri, exit 0) başarılı; lint exit 0 (önceden var olan frontend uyarıları). Frontend/** değiştirilmedi; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-404 — kalan production sınır denetimi (baz `554aa41` envanteri: wardrobe/drawerBox/panel/table konstrüksiyon girişleri sarılmamış); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-404 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `6add6b4` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `wardrobeConstruction.ts` validate/calculate girişleri zarfı doğrudan okuyordu. Yerel repro (baz `6add6b4`): iptal edilmiş zarf her iki girişten de ham `Cannot perform 'IsArray' on a proxy that has been revoked` TypeError olarak kaçıyordu; iptal edilmiş materials/furniture/verticalDividers/shelves kayıtları da aynı şekilde kaçıyordu.
- **Teslimat:** İki giriş DOM-402/403 desenini izler: iç uygulamalar özgül kayıtlı tanıları (şema, mm/0.1 mm normalizasyonu, bölücü/raf geometrisi, katalog kalınlığı) korur, public sarmalayıcılar opak throw'ları `safeThrownMessage` ile kayıtlı genel tanılara (`Gardırop konstrüksiyon isteği güvenli biçimde incelenemedi.` / `Gardırop konstrüksiyonu güvenli biçimde incelenemedi.`) çevirir (DOM-336..403 deseni). DOM-239 tüketici beklentisi yaprağın kayıtlı genel tanısına güncellendi (DOM-402/403 uygulaması). Dense geçerli geometri (iç 1764x2164x582 mm, bölücü 582x2164x18 mm adet 1) değişmedi; birimler (mm)/miktar/donanım toplamları/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1124/1124 passed (baz 1123 + 1 DOM-404 regresyonu); hedef testler wardrobe 18/18, projectProduction 74/74 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + safeThrownMessage + projectProduction/projectMaterialSummary tüketicileri, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-405 — kalan production sınır denetimi (baz `6add6b4` envanteri: drawerBox/panel/table konstrüksiyon girişleri sarılmamış); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-405 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `11a31ac` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `drawerBoxConstruction.ts` validate/calculate girişleri zarfı doğrudan okuyordu. Yerel repro (baz `11a31ac`): iptal edilmiş zarf her iki girişten de ham `Cannot perform 'IsArray' on a proxy that has been revoked` TypeError olarak kaçıyor, fırlatan `getPrototypeOf` zarfı gizli trap mesajını sızdırıyordu; iptal edilmiş materials/furniture/drawerGroup/spec/edgeBanding/grainDirection/panelMaterialIds kayıtları da aynı şekilde kaçıyordu.
- **Teslimat:** İki giriş DOM-402/403/404 desenini izler: iç uygulamalar özgül kayıtlı tanıları (şema, mm/0,1 mm normalizasyonu, taban oturuşu, katalog kalınlığı/malzemesi) korur, public sarmalayıcılar opak throw'ları `safeThrownMessage` ile kayıtlı genel tanılara (`Çekmece kutusu konstrüksiyon isteği güvenli biçimde incelenemedi.` / `Çekmece kutusu konstrüksiyonu güvenli biçimde incelenemedi.`) çevirir (DOM-336..404 deseni). DOM-241 tüketici beklentisi yaprağın kayıtlı genel tanısına güncellendi (DOM-402/403/404 uygulaması). Dense geçerli geometri (innerWidthMm 468, bottomLengthMm 418, adetler 4/4/2/2, kalınlıklar 16/16/8/18 mm) değişmedi; birimler (mm)/miktar/donanım toplamları/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1125/1125 passed (baz 1124 + 1 DOM-405 regresyonu); hedef testler drawerBox 17/17, projectProduction 74/74 (birleşik 91/91); strict shared-domain TypeScript 7.0.2 (değişen modül + safeThrownMessage + projectProduction/projectMaterialSummary tüketicileri, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-406 — kalan production sınır denetimi (baz `11a31ac` envanteri: panel/table konstrüksiyon girişleri sarılmamış); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-406 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `e9aa956` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `panelConstruction.ts` validate/calculate girişleri zarfı doğrudan okuyordu. Yerel repro (baz `e9aa956`): iptal edilmiş zarf her iki girişten de ham `Cannot perform 'IsArray' on a proxy that has been revoked` TypeError olarak kaçıyor, fırlatan `getPrototypeOf` zarfı gizli trap mesajını sızdırıyordu; iptal edilmiş materials listesi/kaydı, kalınlık listesi, furniture, profile ve edgeBanding kayıtları da aynı şekilde kaçıyordu.
- **Teslimat:** İki giriş DOM-402/403/404/405 desenini izler: iç uygulamalar özgül kayıtlı tanıları (şema, mm/0,1 mm normalizasyonu, katalog kalınlığı/malzemesi, adet, damar/kenar bandı) korur, public sarmalayıcılar opak throw'ları `safeThrownMessage` ile kayıtlı genel tanılara (`Özel panel konstrüksiyon isteği güvenli biçimde incelenemedi.` / `Özel panel konstrüksiyonu güvenli biçimde incelenemedi.`) çevirir (DOM-336..405 deseni). DOM-240D tüketici beklentisi yaprağın kayıtlı genel tanısına güncellendi (DOM-402/403/404/405 uygulaması). Dense geçerli geometri (genel 900x250x18 mm, adet 2, kalınlık 18 mm, materialId mdf-18) değişmedi; birimler (mm)/miktar/donanım toplamları/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1126/1126 passed (baz 1125 + 1 DOM-406 regresyonu); hedef testler panel+projectProduction+projectMaterialSummary 107/107 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + safeThrownMessage + projectProduction/projectMaterialSummary tüketicileri, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-407 — kalan production sınır denetimi (baz `e9aa956` envanteri: table konstrüksiyon girişleri sarılmamış); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-407 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `36148c6` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `tableConstruction.ts` validate/calculate girişleri zarfı doğrudan okuyordu. Yerel repro (baz `36148c6`): iptal edilmiş zarf her iki girişten de ham `Cannot perform 'IsArray' on a proxy that has been revoked` TypeError olarak kaçıyordu; iptal edilmiş materials listesi/kaydı, kalınlık listesi, furniture, profile, aprons, edgeBandingByGroup, grainDirectionByGroup ve materialIdByGroup kayıtları da aynı şekilde kaçıyordu.
- **Teslimat:** İki giriş DOM-402/403/404/405/406 desenini izler: iç uygulamalar özgül kayıtlı tanıları (şema, mm/0,1 mm normalizasyonu, kayıt/ayak geometrisi, katalog kalınlığı/malzemesi, adet, damar/kenar bandı) korur, public sarmalayıcılar opak throw'ları `safeThrownMessage` ile kayıtlı genel tanılara (`Masa konstrüksiyon isteği güvenli biçimde incelenemedi.` / `Masa konstrüksiyonu güvenli biçimde incelenemedi.`) çevirir (DOM-336..406 deseni). DOM-240B tüketici beklentisi yaprağın kayıtlı genel tanısına güncellendi (DOM-402..406 uygulaması). Dense geçerli geometri (genel 1200x700x750 mm, adetler 1/4/2/2, kalınlıklar 18/60/18/18 mm, materialId mdf-18/wood-60) değişmedi; birimler (mm)/miktar/donanım toplamları/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1127/1127 passed (baz 1126 + 1 DOM-407 regresyonu); hedef testler table+projectProduction+projectMaterialSummary 112/112 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + safeThrownMessage + projectProduction/projectMaterialSummary tüketicileri, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-408 — kalan production sınır denetimi (yeni bazda üretim rapor/export yollarında kalan doğrudan okumaları yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-408 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `6b81fb5` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `tvUnitConstruction.ts` tek public girişe (`calculateTvUnitConstruction`) sahip; zarf ve bölücü/raf liste kayıtları zaten `copyPlainDataRecord`/`copyTvUnitRecordList` ile kayıtlı tanıya eşleniyordu. Yerel repro (baz `6b81fb5`): iptal edilmiş furniture, profile, materials listesi, malzeme kalınlık listesi, verticalDividers/shelves listeleri, edgeBandingByGroup, backPanel ve doors kayıtları ham `Cannot perform 'IsArray' on a proxy that has been revoked` TypeError olarak kaçıyordu.
- **Teslimat:** Giriş DOM-402/403/404/405/406/407 desenini izler: iç uygulama özgül kayıtlı tanıları (şema, mm/0,1 mm normalizasyonu, bölücü/raf geometrisi, katalog kalınlığı/malzemesi, adet, damar/kenar bandı) korur, public sarmalayıcı opak throw'ları `safeThrownMessage` ile kayıtlı genel tanıya (`TV ünitesi konstrüksiyonu güvenli biçimde incelenemedi.`) çevirir (DOM-336..407 deseni). DOM-240C tüketici beklentisi değişmedi (opak-throw yolu cabinet yaprağına ulaşmadan kayıtlı kök tanıya çözülüyordu). Dense geçerli geometri (iç 1764x384x432 mm, adetler 1/1/1/1/2) değişmedi; birimler (mm)/miktar/donanım toplamları/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1128/1128 passed (baz 1127 + 1 DOM-408 regresyonu); hedef testler tvUnit+projectProduction+projectMaterialSummary 112/112 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + safeThrownMessage + projectProduction/projectMaterialSummary tüketicileri, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-409 — kalan production sınır denetimi (yeni bazda üretim rapor/export yollarında kalan doğrudan okumaları yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-409 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `96d837d` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `bodyPanelMaterials.ts` resolve girişleri parçalar listesini/kayıtlarını doğrudan okuyordu; yerel repro (baz `96d837d`): iptal edilmiş parça listesi ve parça kaydı ham `Cannot perform 'IsArray' on a proxy that has been revoked` TypeError olarak, fırlatan `get` parça kaydı gizli trap iletisini aynen kaçırıyordu. Override doğrulama ve katalog kopyası zaten descriptor-safe idi.
- **Teslimat:** İki giriş DOM-402..408 desenini izler: iç uygulamalar özgül kayıtlı tanıları (liste zorunluluğu, katalog malzeme kimliği, mm kalınlık-katalog eşleşmesi, mobilya kimliği) korur, public sarmalayıcılar opak throw'ları `safeThrownMessage` ile kayıtlı genel tanılara (`Gövde panel malzeme çözümlemesi güvenli biçimde incelenemedi.` / `Gövde panel parça çözümlemesi güvenli biçimde incelenemedi.`) çevirir (DOM-336..408 deseni). Dense geçerli atamalar (üst 18 mm mdf-18 adet 2, raf 8 mm mdf-8 adet 2; cabinet üst override ply-18 18 mm adet 2 ve diğer mobilya satırı geçişi) değişmedi; birimler (mm)/miktar/donanım toplamları/CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1129/1129 passed (baz 1128 + 1 DOM-409 regresyonu); hedef testler bodyPanelMaterials+families+freshness+cabinet+projectProduction+projectMaterialSummary 137/137 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + safeThrownMessage + cabinet/projectProduction/projectMaterialSummary tüketicileri, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-410 — kalan production sınır denetimi (baz `96d837d` envanterinde kalan ham opak-throw export'lar: `projectQuoteRevision.ts` audit/source-map/compare kalan export'ları — iş öncesi sahiplik durumunu yeniden doğrula); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-410 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `5f7ef75` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `projectQuoteRevision.ts` içinde `validateProjectQuoteRevisionHistory` `isRecord` denetimini (`Array.isArray`) try öncesinde yapıyordu. Yerel repro (baz `5f7ef75`): iptal edilmiş geçmiş ham `Cannot perform 'IsArray' on a proxy that has been revoked` TypeError olarak kaçıyordu; doğrulamayı try bloklarından önce çağıran compare/stock-sheet-group/source-map/source-integrity/source-map-compare girişleri de aynı ham hatayı miras alıyordu. `compareProjectQuoteRevisionMaterialYieldGroups` snapshot/satırları doğrudan okuyordu; iptal edilmiş girdiler ham hata, fırlatan `get` trap'leri gizli mesaj sızıntısı üretiyordu.
- **Teslimat:** Kayıt denetimi doğrulayıcı try'sının içine alındı (kayıtlı `Teklif revizyon geçmişi güvenli biçimde incelenemedi.` tanısı; nesne-olmayan tanısı korunur), böylece tüm alt girişler atomik bloklanır. Verim grubu karşılaştırması DOM-402..409 desenini izler: iç uygulama özgül kayıtlı tanıyı (`Verim karşılaştırma grubu açık malzeme kimliği gerektirir.`) korur, public sarmalayıcı opak throw'ları `Teklif revizyon verim grubu karşılaştırması güvenli biçimde incelenemedi.` tanısına çevirir. DOM-397 geçmiş-dosyası beklentisi dosya düzeyi yedeği yerine yaprağın kayıtlı tanısını doğrular (DOM-368/369/376 uygulaması); blocked/null/sızıntısız assertion'ları değişmedi. Dense geçerli verim grubu farkları (m-mdf@18, totalQuantityDelta 1) ve revizyon toplamları değişmedi; birimler (mm/m²), miktarlar, fiyatlar, donanım ve CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1130/1130 passed (baz 1129 + 1 DOM-410 regresyonu); hedef testler quoteRevision+comparisonCsv+comparisonFile+historyFile 182/182 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + safeThrownMessage + quote-revision file/CSV/comparison tüketicileri, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-411 — kalan production sınır denetimi (yeni bazda üretim rapor/export yollarında kalan doğrudan okumaları yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-411 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `e965c87` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** Baz `e965c87` üzerinde tüm üretim export'larına iptal edilmiş/fırlatan-`get` Proxy sondası uygulandı. Sızdıran yapraklar sahiplenilmiş DOM-402 (cabinet), DOM-345 (projectPartSnapshot) ve DOM-388 (projectQuoteRevisionProjectFile) ile sınırlı; ayrıca sahiplenilmemiş üç ortak yaprak sızdırıyordu: `materialIdentity.ts` `normalizeMaterialCatalogLabel` değerleri `.normalize()` ile zorluyordu, `jsonUtf8ByteLimit.ts` ham `.length`/`charCodeAt` okuyordu, `descriptorSafeInput.ts` catch yedeğinde çağıran `label`'ını ve `maximum`'u enterpole ediyordu.
- **Teslimat:** Üç yaprak da DOM-336..410 desenini izler: özgül kayıtlı tanılar (`Malzeme katalog adı metin olmalıdır.`, liste/maksimum tanıları) korunur; opak throw'lar yalnızca kayıtlı genel tanılara (`Malzeme katalog adı güvenli biçimde incelenemedi.`, `UTF-8 byte sınırı güvenli biçimde incelenemedi.`, `Liste etiketi güvenli biçimde incelenemedi.`) eşlenir. Tanımlayıcı yansıması iptal edilmiş/accessor etiketleri getter çalıştırmadan sınıflandırır. Dense geçerli normalizasyon (`MDF 18`→`mdf 18`), bayt sayımı (ASCII/emoji/TextEncoder eşitliği) ve kayıt kopyaları değişmedi; birimler (mm), miktarlar, fiyatlar, donanım ve CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1133/1133 passed (baz 1130 + 3 DOM-411 regresyonu); hedef testler materialIdentity+jsonUtf8+materialSummary+materialYieldFile+projectProduction+sheetCutPlanExport+quoteSummaryFile+quoteRevisionFile+rollPlan+laborPricing 175/175 passed; strict shared-domain TypeScript 7.0.2 (değişen modüller + safeThrownMessage + material/production/file tüketicileri, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-412 — kalan production sınır denetimi (kalan ham opak-throw export'lar yukarıdaki sahiplenilmiş yapraklar; yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-412 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `632ffa4` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** Baz `632ffa4` üzerinde DOM-411 envanteri tüm üretim export'larına iptal edilmiş/fırlatan-`get` Proxy sondasıyla yeniden uygulandı. Sızdıran yapraklar sahiplenilmiş DOM-402 (cabinet), DOM-345 (projectPartSnapshot) ve DOM-388 (projectQuoteRevisionProjectFile) ile sınırlı; ayrıca sahiplenilmemiş tek yaprak sızdırıyordu: `projectCostSummary.ts` `calculateProjectCostLineTotalMinor`, çağıran `label`ını tanılara enterpole ediyordu; iptal edilmiş/fırlatan-`get` etiket trap çalıştırıp gizli mesajı sızdırıyor, Symbol etiket ham TypeError fırlatıyordu.
- **Teslimat:** Yaprak DOM-336..411 desenini izler: boş olmayan ilkel metin etiketi aynen kullanılır, boş etiket `Maliyet satırı` yedeğine döner; metin olmayan/opak etiketler yalnızca kayıtlı `Maliyet satırı etiketi güvenli biçimde incelenemedi.` tanısına eşlenir (özgül miktar/birim-fiyat/tutar tanıları `safeThrownMessage` ile korunur). Dense geçerli tutarlar değişmedi (0,000001×500000→1, 0,000001×499999→0, 2,5×1250→3125, 0,42×25→11, özet grandTotalMinor 3125); birimler (mm), miktarlar, fiyatlar, donanım ve CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1134/1134 passed (baz 1133 + 1 DOM-412 regresyonu); hedef testler costSummary+quoteRevision+stockCostSummary+comparisonFile 176/176 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + safeThrownMessage + quote-revision/stock-cost/comparison tüketicileri, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-413 — kalan production sınır denetimi (kalan ham opak-throw export'lar yukarıdaki sahiplenilmiş yapraklar; yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-413 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `538e6e5` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** Baz `538e6e5` üzerinde her üretim export'una her argüman konumunda iptal edilmiş/fırlatan-`get` nesne/dizi Proxy sondası uygulandı. Sızdıran yapraklar sahiplenilmiş DOM-402 (cabinet), DOM-345 (projectPartSnapshot) ve DOM-388 (projectQuoteRevisionProjectFile) ile sınırlı; ayrıca sahiplenilmemiş merkezi yaprağın kendisi sızdırıyordu: `createSafeValidationError` mesajı `new Error(message)` ile zorluyordu (trap/getter çalışıyor, gizli mesaj sızıyor, Symbol ham TypeError fırlatıyordu) ve `safeThrownMessage` metin olmayan fallback'i aynen döndürüyordu (çağıran birleştirmede trap çalışıyordu).
- **Teslimat:** İki export da yalnız typeof sınıflandırması yapar (DOM-336..412 deseni): ilkel metin mesaj aynen (boş dahil) kaydedilir, metin olmayan/opak mesajlar yalnızca kayıtlı `Doğrulama mesajı güvenli biçimde incelenemedi.` tanısına, metin olmayan fallback'ler yalnızca boş sentinel'a eşlenir; özgül kayıtlı tanılar opak fallback'te bile korunur. Dense davranış değişmedi (özgül mesaj, fırlatılan metin, boş→fallback, kayıtsız→fallback, maliyet satırı toplamı 3125 ve özgül birim-fiyat tanısı); birimler (mm), miktarlar, fiyatlar, donanım ve CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1135/1135 passed (baz 1134 + 1 DOM-413 regresyonu); hedef testler safeThrownMessage+projectCostSummary 20/20 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + projectCostSummary ve projectProduction/projectMaterialSummary tüketicileri, exit 0) başarılı. Frontend/** değiştirilmediğinden frontend build/lint yerelde çalıştırılmadı; exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-414 — kalan production sınır denetimi (kalan ham opak-throw export'lar yukarıdaki sahiplenilmiş yapraklar; yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-414 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `8237cb0` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** Baz `8237cb0` üzerinde her üretim export'una iptal edilmiş/trap-özgül (has/getPrototypeOf/ownKeys/getOwnPropertyDescriptor)/fırlatan-`get` Proxy'ler, Symbol/BigInt/fonksiyon/`toString`-fırlatan girdiler ve iç içe konumlar sondalandı. Ham opak-throw sızıntıları yalnız sahiplenilmiş yapraklarda (cabinet DOM-402/PR #450, snapshot DOM-345/PR #433, proje dosyası DOM-388/PR #447). Sahiplenilmemiş eksik: `panelConstruction.ts` yalnızca DOM-406 opak-eşleme katmanına sahipti; alanları doğrudan okuyordu (yerel repro: zarf `schemaVersion` ve mobilya `widthMm` accessor getterRuns=1 ile geçerli Part döndü; sınıf örneği mobilya ve uzatılmış/alt-sınıf katalog listeleri sessizce kabul edildi; `denseDataArray` uzunluğu sınırsız/prototipsiz okuyordu).
- **Teslimat:** Zarf/mobilya/profil/kenar-bantlama/katalog kaydı kayıtları alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalanır (düz/null prototip, kapalı izinli anahtarlar, sembol anahtar yok); katalog/kalınlık listeleri tanımlayıcı uzunluğu öğe okumadan önce denetleyerek standart prototip, yoğun indeksler ve own-enumerable öğeler ister (DOM-349 sparse/accessor tanıları korunur; ikisi de kardeş gövde-panel 10.000 sınırında). Opak yansımalar kayıtlı etiket genel tanısına eşlenir (DOM-336..413 deseni); DOM-406/DOM-240D beklentileri kayıtlı kopya sınırı tanılarına güncellendi (getter sıfır çalışma/no-leak korunur). Tel formatı, birimler (mm), miktarlar, fiyatlar, donanım ve CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1136/1136 passed (baz 1135 + 1 DOM-414 regresyonu); hedef testler panelConstruction+projectProduction(+diagnostics) 86/86 passed; frontend birim testleri 742/742 passed; lint (36 uyarı, mevcut) çalıştırıldı; strict shared-domain TypeScript 7.0.2 (değişen modül + safeThrownMessage + projectProduction, exit 0) başarılı. Exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-415 — kalan production sınır denetimi (production report/export yollarında güvenilmeyen kayıtlarda kalan doğrudan alan okumaları, örn. bookshelf/wardrobe/table/drawer construction giriş kayıtları; iş öncesi sahiplenme durumu yeniden denetlenir); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy fixture korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-415 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `0f2d63b` (DOM-414, `dev/github-work`). DOM-414 doğrulaması sırasında bulunan, önceden var olan yapı kırığı: `projectProduction.ts:1045` panel-açıklığı döngüsündeki kullanılmayan `index` (TS6133), baz `8237cb0` üzerinde frontend `tsc -b` production build'i reddediyordu (DOM-377 ile girmiş).
- **Teslimat:** Döngü artık `[, request]` olarak ayrıştırıyor; davranış, geometri, miktar, donanım ve tanılarda değişiklik yok. Sahiplenilmiş yapraklar tekrarlanmadı.
- **Doğrulama:** Düzeltme sonrası `npm run build` (`tsc -b && vite build`) başarılı (öncesi TS6133 ile başarısız); hedef testler projectProduction+diagnostics+panelCutoutGeometry 91/91 passed; lint 36 uyarı/0 hata (exit 0). Exact-SHA CI/QA/Pages bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-416 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları, örn. bookshelf/wardrobe/table/drawer giriş kayıtları; iş öncesi sahiplenme yeniden denetlenir); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-416 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `8978de4` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `drawerBoxConstruction.ts` yalnızca DOM-405 opak-eşleme katmanına sahipti; alanları doğrudan okuyordu (yerel repro baz `8978de4`: zarf `schemaVersion`, mobilya `id`, spec `outerWidth`/`quantity`, kenar-bantlama iç/dış, damar, panel-malzeme ve katalog kaydı accessor getter'ları çalıştı ve geçerli geometri döndü; sınıf örneği mobilya ile uzatılmış/alt-sınıf/aşırı katalog listeleri sessizce kabul edildi).
- **Teslimat:** Zarf/mobilya/çekmece-grubu/spec/grup-bazlı kenar-bantlama/iç kenar/damar/panel-malzeme/katalog kaydı kayıtları alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalanır (düz/null prototip, kapalı izinli anahtarlar ve özgül bilinmeyen-grup tanıları korunur, sembol anahtar yok); katalog/kalınlık listeleri tanımlayıcı uzunluğu öğe okumadan önce denetleyerek standart prototip, yoğun indeksler ve own-enumerable öğeler ister (DOM-350 sparse/accessor tanıları korunur; ikisi de kardeş 10.000 sınırında). Opak yansımalar kayıtlı etiket genel tanısına eşlenir (DOM-336..415 deseni); DOM-405/DOM-241 beklentileri kayıtlı kopya sınırı tanılarına güncellendi. Tel formatı, birimler (mm), miktarlar, fiyatlar, donanım ve CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1137/1137 passed (baz 1136 + 1 DOM-416 regresyonu); hedef testler drawerBox+projectProduction+projectMaterialSummary 115/115 passed; frontend birim testleri 742/742 passed; strict shared-domain TypeScript (değişen modül + safeThrownMessage + projectProduction/projectMaterialSummary, exit 0) başarılı; lint 36 uyarı/0 hata (exit 0); production build başarılı. Exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-417 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları, örn. bookshelf/wardrobe/table giriş kayıtları; iş öncesi sahiplenme yeniden denetlenir); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus önkoşulu ayrıca bloklu kalır.

## 11 Aralık 2026 — DOM-417 uygulandı; exact-SHA doğrulaması bekleniyor

- **Base HEAD:** `6743280` (`dev/github-work`). DOM-002 DONE; DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı; DOM-345/PR #433, DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus önkoşulu bloklu (uygulanan cap yok).
- **Denetim bulgusu:** `bookshelfConstruction.ts` yalnızca DOM-403 opak-eşleme katmanına sahipti; alanları doğrudan okuyordu (yerel repro baz `6743280`: zarf `schemaVersion`, mobilya `widthMm`, profil `shelfCount`, bölücü `offsetFromInnerLeftMm` accessor getter'ları çalıştı ve geçerli geometri döndü; sınıf örneği mobilya ile uzatılmış/alt-sınıf bölücü listeleri sessizce kabul edildi).
- **Teslimat:** Zarf/profil/bölücü/raf/raf destek donanımı/kenar kayıtları alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalanır (düz/null prototip, kapalı izinli anahtarlar ve özgül bilinmeyen-alan/grup/kenar tanıları korunur, sembol anahtar yok); dolaba devredilen mobilya/arkalık/grup kenar kayıtları da tanımlayıcıyla kopyalanır (cabinet semantiği korunur); bölücü/raf/donanım listeleri tanımlayıcı uzunluğu öğe okumadan önce denetleyerek standart prototip, yoğun indeksler ve own-enumerable öğeler ister (mevcut 100/500/100 sınırları yoğun kontrolde uygulanır; DOM-353 sparse/accessor tanıları korunur). Opak yansımalar kayıtlı etiket genel tanısına eşlenir (DOM-336..416 deseni); DOM-403/DOM-240A beklentileri kayıtlı kopya sınırı tanılarına güncellendi. Malzeme kataloğu cabinet deskriptör kopyalamasına (DOM-402 öncesi mevcut `copyCabinetMaterialCatalog`) devredilmeye devam eder. Tel formatı, birimler (mm), miktarlar, fiyatlar, donanım toplamları ve CNC çıkarımı yok.
- **Doğrulama:** Yerel `node --experimental-strip-types --test domain/production/*.test.mjs` 1138/1138 passed (baz 1137 + 1 DOM-417 regresyonu); hedef testler bookshelf+projectProduction 95/95 passed; frontend birim testleri 742/742 passed; strict shared-domain TypeScript 7.0.2 (değişen modül + safeThrownMessage + projectProduction, exit 0) başarılı; lint 36 uyarı/0 hata (exit 0); production build başarılı. Exact-SHA CI/QA/Pages bu commit sonrası bekleniyor, başarılı olduğu iddia edilmiyor.
- **Sonraki görev:** DOM-418 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları, örn. wardrobe/table giriş kayıtları; iş öncesi sahiplenme yeniden denetlenir); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus önkoşulu ayrıca bloklu kalır.
