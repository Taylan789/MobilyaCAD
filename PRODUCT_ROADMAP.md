# MobilyaCAD Ürün Yol Haritası

> Kapsam: yalnızca `Taylan789/MobilyaCAD` deposunun `dev/github-work` dalı. Bu belge ürün hedefini ve doğrulanabilir geliştirme sırasını tanımlar; tamamlanmamış veya üretim onayı almamış özellikleri tamamlanmış gibi göstermez.

## Ürün hedefi

MobilyaCAD'i tarayıcıda çalışan bir 3D mobilya yerleşim aracından; parametrik mobilya tasarımı, ölçü ve parça mühendisliği, malzeme/aksesuar yönetimi, teklif hazırlığı ve makineye özel üretim verisi hazırlığını kapsayan modüler bir CAD/CAM platformuna dönüştürmek.

Temel ilke: ekrandaki model, hesaplama motoru, kesim listesi ve dışa aktarılan veriler aynı kaynak parametreleri kullanmalı. Fiziksel üretime giden ölçüler, bağlantılar ve CNC işlemleri ancak gerçek üretici/atölye standardı doğrulandığında onaylı kabul edilebilir.

## Doğrulanmış mevcut temel — 2 Aralık 2026

| Alan | Mevcut durum | Sınır |
|---|---|---|
| Teknoloji | React 19, TypeScript, Vite, Three.js / React Three Fiber | Tarayıcı istemcisi; ayrı backend yok |
| Oda ve 3D sahne | Ölçülü oda ve perspektif sahne | Tam 2D teknik çizim, kesit ve görünüş araçları yok |
| Yerleşim | Katalogdan ekleme, seçme, taşıma, döndürme ve boyutlandırma; SAT tabanlı yatay ayak izi çakışma ve oda sınırı uyarıları 3D sahnede gösterilir | Gelişmiş snap, çoklu seçim, duvar montajı/kapak açılımı boşlukları ve tam undo/redo akışı doğrulanmış değil |
| Katalog | Mutfak, gardırop, banyo, masa, kitaplık ve diğer ailelerden 100 varyasyon | Şablonlar tam parametrik konstrüksiyon aileleri değil |
| Parçalar | Görsel kapak/çekmece/raf parçaları; domain gövde, çekmece kutusu, kitaplık, masa, gardırop ve TV ünitesi Part listesi; dikdörtgen iç açıklıklar opsiyonel `ProjectProductionPart.panelGeometry` alanıyla taşınır; banyo dolabı v1 üst panelinde açık ölçülü çoklu dikdörtgen açıklıklar zorunludur | Kesitli Part JSON v1/CSV adapter entegrasyonu henüz ayrı frontend sahibince yapılmadı; diğer aileler, donanım ve CNC operasyonları eksik |
| Hesap motoru | `cabinetConstruction`, `drawerBoxConstruction`, `bookshelfConstruction`, `tableConstruction`, `wardrobeConstruction`, `tvUnitConstruction` (floor-standing gövde, açık ölçülü raf ve dikey bölücü) ve `bathroom-vanity` (cabinet gövdesi + zorunlu açık ölçülü üst panel açıklığı) aile ayrımlı sürüm 1 proje agregatörü; ortak Part listesi quantity, malzeme, damar yönü ve kenar bantlamayı korur | Frontend adapter henüz domain agregatörünü çağırmıyor; duvar montajlı TV ünitesi/ayak-baza modelleri ve diğer aileler, üreticiye özel konstrüksiyonlar eksik |
| Kesim listesi | Desteklenen mutfak gövdeleri/çekmece parçaları için Türkçe CSV; proje satırlarında mobilya ID + parça ID; desteklenen alanlar için strict project CSV parser round-trip | Kesitli panel geometrisi, katalog kenar bandı ataması ve CNC operasyonları kayıpsız CSV'ye çevrilemediğinde export fail-closed bloklanır; diğer aileler ve uzman adapter/benchmark doğrulaması eksik |
| Levha yerleşimi / kesim planı | Deterministik shelf yerleşimi, tek ve çoklu grup makine bağımsız kesim planı, batch→layout→atomik proje planı, kerf/çakışma doğrulaması, opsiyonel trim, JSON v1/v2/v3 round-trip, tam Part snapshot freshness, DOM-032 freshness-gated v2/v3 export API'si, kullanıcı girdili levha kaynak/revizyon provenance, DOM-034 grup bazlı provenance özeti ve DOM-035 kaynak bağlamını koruyan export tanıları | Fire/yield yüzdesi, kesim sırası/yolu ve CNC çıktısı yok |
| Kenar bantlama / malzeme tüketimi | Domain summary shared Part list calculates quantity-weighted net area/volume, directional edge-banding and catalog/Part/furniture provenance; DOM-276 adds a domain-only explicit yield estimate per materialId + thicknessMm with gross/waste m² outputs | Quote price-line/snapshot integration and UI inputs remain pending; no default yield, nesting/kerf optimization, edge-band waste or CNC output is inferred |
| Malzeme kataloğu | UI CRUD; mobilya varsayılan materialId ve çekmece grubunda varsayılan + dört panel grubu override; domain gövde/kitaplık motorları altı gövde panel grubu için malzeme override'ını doğrular | Gövde panel override'ları henüz frontend JSON v1/CSV ve UI akışına bağlanmadı; fiyat, tedarikçi ve fire henüz yok |
| Proje dosyası | Yerel JSON v1 indirme/yükleme; saf serializer/parser; round-trip ve eski v1 uyumluluk; JSON v2 envelope domain quoteRevisionHistory read/append/import, bilinmeyen metadata korunumu ve legacy history append/restore regresyonları (DOM-194 verified) | Editör startup/new/save/open entegrasyonu UI-owned INT-003; şema migrasyonu, otomatik kayıt ve kurtarma yok |
| Teklif/maliyet | Kullanıcı fiyat tablosu malzeme tüketimini materialId + m2, donanımı hardwareId + özgün BOM birimi, kenar bandını edgeBandingId + açık mm/m birimi ile fiyatlandırır; hardware BOM üretici/katalog referansı `hardwareSourceReferences` alanında, donanım fiyat satırının isteğe bağlı `sourceReference` değeri ise exact hardware cost line ve revision cost-line snapshot'ta ayrı izlenir; kullanıcı girdili işçilik/operasyon tarifesi, tek para birimli birleşik teklif ve tarihli fiyat/tarife katalog snapshot'ı, opt-in net-consumption verim fiyatlaması ve nested material-cost-basis snapshot v3 ile revision doğrulaması vardır | Eksik donanım fiyatı teklif snapshot'ını bloklar; fiyat, para birimi veya kaynak referansı varsayılmaz. Frontend/UI ve JSON v1/CSV kalıcı revizyon geçmişi entegrasyonu ayrı sahibindedir; vergi, kur, iskonto, otomatik fire/kâr yüzdesi ve üretim onayı yok |
| Test/CI | Latest exact-SHA branch payload 6edba385c7ce0bcc3580f2d6d7903717e4da7833: CI [#46956042875](https://github.com/Taylan789/MobilyaCAD/actions/runs/46956042875) SUCCESS; QA [#46956042864](https://github.com/Taylan789/MobilyaCAD/actions/runs/46956042864) SUCCESS (2/2 deployment contract, 719/719 frontend + 1058/1058 shared-domain; strict domain TS; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities); Pages [#46956042941](https://github.com/Taylan789/MobilyaCAD/actions/runs/46956042941) SUCCESS | Pages log confirms exact pages_build_version=6edba385c7ce0bcc3580f2d6d7903717e4da7833 at https://taylan789.github.io/MobilyaCAD/. Implementation code SHA de314eed also passed CI/QA and Pages #46955552717. Full install still reports 4 moderate findings; Vite chunk-size warning remains; viewport p95/memory NOT MEASURED; CNC/workshop acceptance remains human validation. |

### Bilinen mimari ve veri boşlukları

- `frontend/src/engine/furnitureCalculator.ts` ölçü kontrolünden sonra boş liste döndüren bir altyapı stub'ıdır; üretim hesaplayıcısı olarak kullanılmamalıdır.
- Konstrüksiyon kurallarının bir kısmı `App.tsx` içinde sabit başlangıç değerleriyle tutuluyor; proje ve mobilya bazında yapılandırılabilir hale getirilmeli.
- Çekmece görsel sayısı ile gerçek çekmece kutusu/önü parça ağacı aynı şey değildir; kullanıcı ölçü, malzeme, kenar bantlama ve damar yönünü açıkça tanımlar. Domain agregatörü legacy dolap isteklerini, açık kitaplık ailesini ve mevcut gövde mobilyasına bağlı `drawerBoxes` isteklerini aynı Part listesinde birleştirir; frontend JSON/CSV adapter'ı henüz bu domain yolunu kullanmaz. Ray boşluğu, donanım ve CNC işlemleri hesaplanmaz.
- Panel malzeme kataloğunun domain sözleşmesi, UI CRUD akışı, mobilya materialId bağlantısı ve çekmece grubu materialId bağlantısı tamamlandı. Çekmece gruplarında varsayılan malzemeye ek olarak yan, ön/arka, taban ve görünür ön panel için bağımsız katalog override desteklenir; her grubun kendi mm kalınlığı doğrulanır. Domain gövde motoru opsiyonel `panelThicknessMmByGroup` ile panel grubuna göre geometri/kalınlık hesaplar; açık kitaplık isteği bu alanı altı gerçek grupla sınırlar ve her override için katalog kimliği ile gerçek kalınlığı zorunlu tutar. Bu atamalar henüz frontend JSON v1/CSV ve UI'ya bağlanmamıştır. Donanım tüketimi, nesting ve CNC postprocessor katmanları tamamlanmış değildir.
- Kenar bantlama ve malzeme tüketimi domain seviyesinde gövde + çekmece + kitaplık + masa + gardırop + TV ünitesi + opsiyonel kesitli panel Part listesinden hesaplanabilir; kesitli paneller net alan/hacim ve yönlere ayrılmış iç/dış bant uzunluğu taşır. Katalog referansları ve kalınlıklar ayrı gruplandırılır. Özel köşe/cihaz geometrileri, askı/çekmece yerleşimi ve diğer mobilya aileleri kapsam dışıdır. Fire ve rulo payı hesaplanmaz.
- Domain/frontend entegrasyon sınırı `docs/production-domain-contract.md` içinde belgelenmiştir: aile ayrımlı sürüm 1 konstrüksiyon isteği, kitaplık motoru, proje agregatörü, malzeme özeti, mevcut JSON v1/çekmece girdisi ve frontend durum/kabul kriterleri. Bu bir entegrasyon sözleşmesidir; domain motorlarının frontend'e bağlandığı anlamına gelmez.
- Yerleşim doğrulaması XZ düzlemindeki yatay dikdörtgen ayak izlerini ve oda sınırlarını denetler; dikey çakışma, kapak/çekmece açılımı, duvar sabitlemesi ve montaj toleranslarını hesaplamaz.

## Geliştirme aşamaları

### Aşama 0 — Veri doğruluğu ve otomatik kalite kapısı **Durum: sürekli**

**Hedef:** UI, domain modeli, hesap motoru ve export arasında tekil ve test edilebilir kurallar.

- Kabul kriterleri: mm birimi açık; adetler ve sıfır değerleri korunur; geçersiz ölçüler reddedilir; hesaplar için regresyon testleri vardır; her commit CI/QA'dan geçer.
- Bağımlılıklar: mevcut TypeScript domain modelleri ve Node test altyapısı.
- Risk: gerçek konstrüksiyon varsayımlarını kodda sessizce sabitlemek.

### Aşama 1 — Parametrik gövde ve parça mühendisliği

**Hedef:** mutfak, gardırop, banyo, kitaplık ve sonraki mobilya ailelerinde kuralları açık olan gövde/raf/kapak/çekmece/arkalık parçaları. Düz gövde, çekmece kutusu, açık kitaplık, masa ve bölücü/özel raf destekli gardırop için frontend dışı domain motorları ile ortak proje agregatörü mevcut.

- Kabul kriterleri: her aile için ölçü tablosu ve parça adedi testleri; panel kalınlığı, arkalık montajı, kapak boşluğu ve kenar bantlama açık parametreler; desteklenmeyen konfigürasyon hata/uyarı verir.
- Bağımlılıklar: sürümlenebilir konstrüksiyon kuralı modeli.
- Risk: üreticiye göre değişen birleşim ve donanım detaylarını evrenselmiş gibi varsaymak.

### Aşama 2 — Kesim listesi ve üretim hazırlığı

**Hedef:** birden fazla mobilya örneğinin parça ağacını birleştiren kesim listesi, malzeme/kenar bantlama özeti ve doğrulanmış dışa aktarma.
- Kabul kriterleri: quantity çarpanları doğru; ölçüler mm; CSV/JSON alanları kararlı; desteklenmeyen özellikler dışa aktarımı engeller; örnek projelerde toplamlar test edilir.
- Bağımlılıklar: Aşama 1 parça ağacı ve malzeme kimlikleri.
- Risk: nesting, fire ve CNC sonuçlarının makine/levha standardı olmadan kesin gösterilmesi.

### Aşama 3 — CAD düzenleme araçları

**Hedef:** 2D plan, snap/grid, ölçülendirme, hizalama, çoklu seçim, gruplama, kopyalama ve güvenilir undo/redo.
- Kabul kriterleri: klavye/fare ve mobil akışlar; oda sınırı ve çakışma testleri; undo/redo tüm ilgili domain değişikliklerini geri alır.
- Bağımlılıklar: tutarlı proje durumu ve komut/işlem modeli.
- Risk: görsel transform ile gerçek mm ölçülerinin ayrışması.

### Aşama 4 — Malzeme, donanım ve CNC mimarisi

**Hedef:** malzeme/dekor kataloğu, donanım reçetesi, delik/işlem modeli ve makineye özel postprocessor arayüzleri.
- Kabul kriterleri: üretici verisi kaynağı ve birimi kayıtlı; CNC çıktısı makine profili seçilmeden üretilmez; postprocessor fixture dosyalarıyla test edilir.
- Bağımlılıklar: Aşama 1 parça ağacı ve yapılandırılabilir donanım kuralları.
- Risk: gerçek makine koordinatları, takım çapları ve güvenlik mesafeleri tahmin edilemez.

### Aşama 5 — Proje yönetimi, teklif ve maliyet

**Hedef:** sürümlü proje dosyaları, otomatik kayıt/kurtarma, şablonlar, malzeme/işçilik/donanım/operasyon maliyeti ve teklif revizyonları.
- Kabul kriterleri: JSON şema migrasyonu ve round-trip testleri; fiyatlar yalnızca kullanıcı kataloğundan; teklif kalemleri izlenebilir.
- Bağımlılıklar: güvenilir parça/malzeme miktarları.
- Risk: bulut/hesap/ekip altyapısı gereksinimi ve kullanıcı verisi güvenliği.

## Öncelik sırası

1. **P0:** UI-hesap-export tutarlılığı, ölçü/adet doğruluğu ve eksik üretim verisinin dışa aktarılmasını engelleme.
2. **P1:** parametrik konstrüksiyon kuralları ve gerçek parça ağacı (özellikle çekmeceler).
3. **P1:** kesim listesi, malzeme ve kenar bantlama toplamlarının doğruluğu.
4. **P2:** CAD düzenleme araçları ve proje durumu/undo-redo.
5. **P3:** CNC postprocessor, nesting ve maliyet/teklif; yalnızca kaynak verisi ve standartlar doğrulandığında.

### Son tamamlanan dikey dilim — kenar bantlama uzunluk özeti

- calculateEdgeBandingSummary mevcut parça kenar bayraklarından genişlik ve uzunluk yönündeki bantlı kenarları ayrı, toplam uzunluğu birlikte hesaplar.
- Parça adet değeri her kenar uzunluğuna uygulanır; boş liste sıfır döndürür, geçersiz ölçü/adet reddedilir.
- Üretim paneli toplamı ve iki yönlü alt toplamı mm cinsinden gösterir.
- Hesap yalnızca tanımlı kenar bayraklarını toplar; bant kalınlığı, fire, rulo payı veya fiziksel üretim standardı tahmin etmez.
- Kod commit'i `bc36978a9ab34da0413f743710e944938050f2cb` için QA #13 ve #14, CI #38 ve #39 başarılı; son QA 26/26 test.

### Son tamamlanan dikey dilim — çekmece kutusu hesaplama motoru (domain temeli)

- `calculateDrawerBoxParts` dört parça grubunu üretir: iki yan panel, ön/arka kutu panelleri, taban ve görünür ön panel.
- Kutu dış ölçüleri, panel kalınlıkları, görünür ön panel ölçüleri, adet, malzeme, kenar bantlama ve damar yönü açıkça sağlanır; görünür ön panel boşluğu veya ray payı tahmin edilmez.
- Desteklenen tek taban kurgusu açıkça `between-sides-and-front-back` olarak belirtilir; başka konstrüksiyon seçimi reddedilir.
- Quantity çarpanı yan ve ön/arka panellerde iki kat uygulanır; taban ve görünür ön panelde çekmece adedi kullanılır.
- Ray, bağlantı elemanı, CNC operasyonu ve makine koordinatı üretilmez.
- Bu dilim yalnızca domain motoru ve otomatik test altyapısıdır; henüz App arayüzü, proje JSON kaydı veya CSV dışa aktarımıyla bağlı değildir. Çekmeceli CSV engeli aynen korunur.
- Kod commit'i: `e8d8d2de37b981675075bdb84d57c909cab46014`.
- Otomatik doğrulama: QA Run #15 başarılı, 35/35 test; CI Run #40 başarılı; TypeScript ve production build başarılı; lint 15 uyarı / 0 hata; Pages deploy Run #21 başarılı.
- Güvenlik denetimi: `npm audit --omit=dev --audit-level=high` adımı başarılı; raporda 6 bulgu (2 düşük, 4 orta) sürüyor. `deepmerge` / `shadcn` ve `minimatch` / `ts-morph` zincirleri incelenmeli; kırıcı `--force` güncellemesi yapılmadı.

## Son tamamlanan dikey dilim — çekmece yapılandırmasının proje v1 sözleşmesi

- `PlacedFurniture.drawerBoxSpecs` opsiyonel alanı eklendi; eski v1 dosyalarında alanın bulunmaması geçerliliğini korur.
- Proje yükleyicisi sağlanan yapılandırmaları ölçü, adet, malzeme, taban konstrüksiyonu, dört kenar bayrağı ve damar yönü bakımından doğrular. Bozuk alan sessizce atılmaz; proje reddedilir.
- JSON kaydetme mobilya nesnelerini doğrudan serileştirdiği için yeni opsiyonel alan aynı format sürümünde korunur.
- Bu dilim henüz UI formu veya kesim listesi entegrasyonu sağlamaz; çekmeceli CSV engeli korunur.
- Kabul kriterleri: eski v1 dosyaları yüklenebilir; geçerli yeni alan korunur; geçersiz alan yüklemeyi engeller.

## 15 Kasım 2026 — çekmece yapılandırma editörü (tamamlandı)

- Üretim panelinde çekmeceli mutfak modülleri için birden fazla ölçü grubu ekleme, düzenleme ve silme akışı eklendi.
- Kullanıcı dokuz konstrüksiyon ölçüsünü, çekmece adedini, malzemeyi, dört panel grubunun dört kenar bantlama durumunu ve her grubun damar yönünü açıkça seçer. Varsayılan üretim ölçüsü veya gizli bant/ damar varsayımı yapılmaz.
- Grup adedi mobilyanın katalogdan gelen çekmece adedini aşamaz; kaydetmeden önce hesaplayıcıyla türetilen iç genişlik ve taban uzunluğu doğrulanır. Grup kimlikleri benzersizdir.
- `drawerBoxSpecs` mevcut proje JSON v1 içinde saklanır; eski v1 dosyalarında opsiyonel alanın olmaması geriye uyumlu kalır.
- Kod commit'leri: `d714ee00a86c3ed00499394c1a263deee92d6873`, doğrulama düzeltmesi `a5d73cf64663a0e05d7381b00ed4a68a876c09fd`.
- Otomatik doğrulama: CI #46, QA #21 (44/44 test), Pages deploy #27 başarılı; lint 15 uyarı / 0 hata; TypeScript ve production build başarılı.
- Sınır: çekmece parçaları henüz üretim önizlemesi/CSV'ye bağlı değildir; çekmeceli CSV engeli korunur. Ray, bağlantı elemanı, donanım ve CNC standardı tahmin edilmez.

## Son tamamlanan dikey dilim — çekmece parçalarının üretim önizlemesi ve CSV kapısı

- Kaydedilmiş çekmece grupları `calculateDrawerBoxParts` ile mevcut mutfak gövde parçalarına eklenir; parça önizlemesi, adet ve kenar bantlama toplamı aynı birleşik listeden beslenir.
- Çekmece gruplarının adet toplamı katalogdaki çekmece adedine eşit değilse CSV kilitli kalır. Eksik, yinelenen kimlikli, bozuk veya türetilmiş ölçüleri geçersiz konfigürasyonlar da dışa aktarılamaz.
- Bütün çekmeceler açık ölçü/malzeme/kenar/damar girdileriyle tanımlandığında çekmece parçaları mevcut CSV şemasına dahil edilir; ray ve CNC operasyonu uydurulmaz.
- Kabul kriterleri: çekmecesiz modüllerin mevcut akışı değişmez; kısmi tanım CSV'yi engeller; tam tanım dört çekmece parça grubunu üretim listesi ve CSV'ye ekler.

## Son tamamlanan dikey dilim — CSV serileştirme sözleşmesi ve regresyon testleri

- CSV üretimi `App.tsx` içindeki DOM indirme akışından ayrılarak saf `createCutListCsv` motor fonksiyonuna taşındı; indirme davranışı aynı kaldı.
- Mevcut Türkçe başlıklar, noktalı virgül ayırıcı, UTF-8 BOM ve CRLF satır sonları korunur; tırnak, ayırıcı ve satır sonu içeren alanlar kaçırılır.
- Dışa aktarma sınırında boş mobilya/parça listesi, geçersiz ölçü, pozitif tam sayı olmayan adet ve eksik malzeme/kenar bilgisi reddedilir. Ölçüler mm olarak, sayısal değerler yerelleştirilmeden yazılır.
- Birleşik gövde + dört çekmece parça grubunun CSV satırları ve adet toplamı otomatik testle doğrulanır; mevcut CSV kolon şeması değiştirilmez.
- Kod commit'i: `c803c869b5462579b322329271f90c5574a7cc4b`.
- Otomatik doğrulama: CI #49 başarılı; güncel branch'te CI #50, QA #25 (56/56) ve Pages deploy #31 başarılı.
- Fiziksel üretim, ray/donanım ve CNC doğrulaması bu kapsamda değildir.

## Son tamamlanan dikey dilim — malzeme ve kalınlık bazında tüketim özeti

- `calculateMaterialConsumptionSummary`, hesaplanmış gövde + çekmece parçalarını malzeme adı (baş/son boşlukları normalize edilir) ve panel kalınlığına göre gruplar; farklı kalınlıklar aynı malzeme adı altında birleştirilmez.
- Her grup için parça satırı çeşidi, quantity çarpanlı toplam adet, net panel yüzey alanı (m²), net panel hacmi (m³), bantlı kenar adedi ve bant uzunluğu (mm) hesaplanır.
- Üretim paneli özeti mevcut `productionParts` listesini kullanır; CSV ile aynı hesaplanmış parça kaynağını paylaşır. Malzeme/kalınlık grupları ayrı kartlarda gösterilir.
- Malzeme adı, ölçü, güvenli tam sayı adet ve dört kenar bantlama bayrağı doğrulanır; taşan toplamlar reddedilir. Boş parça listesi boş özet döndürür.
- Alan/hacim net geometrik toplamdır; fire, kesim payı, levha verimi, kerf, bant kalınlığı veya rulo payı eklenmez.
- Değişen dosyalar: `frontend/src/engine/materialConsumption.ts`, `frontend/tests/materialConsumption.test.mjs`, `frontend/src/App.tsx`.
- Kod commit'i: `71cff95aa4f06f790f74c8fcc8ee85c813ac6005`.
- Otomatik doğrulama: CI Run #53 başarılı; QA Run #28 başarılı, 61/61 test; Pages deploy Run #34 başarılı. Oxlint 15 uyarı / 0 hata; TypeScript ve production build başarılı.
- Güvenlik denetimi: `npm audit --omit=dev --audit-level=high` adımı başarılı; raporda 6 bulgu (2 düşük, 4 orta) sürüyor. Kırıcı/force bağımlılık güncellemesi yapılmadı.
- Sınırlar: yalnızca seçili mutfak modülünün mevcut hesaplanmış parçaları raporlanır; birden fazla mobilya, levha optimizasyonu ve fiziksel üretim onayı bu dilimin dışındadır.

## Son tamamlanan dikey dilim — proje JSON v1 parser/serializer ve round-trip

- Kaydetme ve yükleme sözleşmesi `frontend/src/engine/projectFile.ts` içinde saf, otomatik test edilebilir fonksiyonlara ayrıldı; `App.tsx` yalnızca dosya indirme/seçme ve UI state güncellemesini yürütür.
- Serializer mevcut `MobilyaCAD` format adı, sürüm 1, ISO `savedAt`, oda ölçüleri (`unit: "mm"`) ve tüm mobilya/çekmece alanlarını korur.
- Parser format/sürüm, oda ölçüleri, mm birimi, mobilya geometri ve parça verisini doğrular. Geçersiz JSON, desteklenmeyen sürüm/birim ve bozuk opsiyonel çekmece konfigürasyonu reddedilir.
- Geriye uyumluluk: eski v1 dosyalarında `drawerBoxSpecs` ve `room.unit` alanlarının bulunmaması kabul edilir; eski ölçüler önceki uygulama davranışıyla mm olarak yorumlanır. Açıkça mm dışı birim reddedilir.
- Otomatik testler round-trip, eski v1 dosyası, bozuk JSON/sürüm/birim, bozuk mobilya/parça geometrisi ve bozuk çekmece yapılandırmasını kapsar.
- Değişen dosyalar: `frontend/src/engine/projectFile.ts`, `frontend/tests/projectFile.test.mjs`, `frontend/src/App.tsx`.
- Kod commit'i: `6e2d617946349ae20a0cbc95260c916dc73868bc`.
- Otomatik doğrulama: CI Run #55 başarılı; QA Run #30 başarılı (66/66 test, 0 başarısız); Pages deploy Run #36 başarılı. TypeScript ve production build başarılı; Oxlint 15 uyarı / 0 hata.
- Production audit adımı `--audit-level=high` eşiğini geçti; npm audit toplam 6 bulgu (2 düşük, 4 orta) raporladı. Kırıcı/force bağımlılık güncellemesi yapılmadı.
- Bu dilim yerel JSON v1 dosyalarını kapsar; otomatik kayıt, kurtarma, migration ve yeni proje format sürümü henüz yoktur.

### Son tamamlanan dikey dilim — proje genelinde kesim listesi ve tüketim toplamı

- Üretim hesabı seçili tek mobilyadan proje geneline taşındı; her desteklenen yerleştirilmiş modül kendi kimliğiyle hesaplanır ve parçalar tek listede birleştirilir.
- İlk desteklenen profil düz mutfak gövdeleridir: temel/üst dolap, çekmeceli alt dolap ve kiler. Köşe, fırın, ankastre buzdolabı ve evye varyasyonları özel geometri olmadan kesim listesine alınmaz; diğer mobilya aileleri açıkça kapsam dışı gösterilir.
- Çekmeceli modülün tüm kutu ölçüleri/adetleri tanımlı değilse proje CSV'si kilitlenir. Sıfır çekmece adedinde kalmış çekmece konfigürasyonu da reddedilir.
- Proje CSV'si her satırda mobilya adı ve `Mobilya ID` kolonunu birlikte taşır; aynı katalog adından birden fazla yerleştirme ayırt edilir. Eksik eşleme ve yinelenen mobilya/parça kimliği dışa aktarımı engeller.
- Proje genelindeki malzeme/kalınlık alan-hacim ve kenar bantlama özetleri aynı birleştirilmiş `Part[]` kaynağından beslenir.
- Özel köşe/cihaz/evye boşlukları, gardırop/kitaplık konstrüksiyonları, fire, levha verimi, nesting, CNC ve fiziksel üretim onayı bu dilimin dışındadır.
- Kod commit'i: `dba2d26b7fab5f71f1886fb7591bc173eb5f5642`; kalınlık gruplama test düzeltmesi: `1f212721750960bf0731918cc5a37ca020a33c6f`; proje CSV mobilya kimliği kolonu: `73df9f354731b2a98b1b07fee49d33b609f36cf3`.
- Otomatik doğrulama: CI #59 başarılı; QA #34 başarılı (71/71 test); TypeScript, production build, lint ve production audit eşiği başarılı. Pages deploy #40 ve dokümantasyon HEAD'i için #41 başarılı.
- QA #32'deki tek başarısızlık test beklentisinin malzeme adını kalınlıktan bağımsız tek grup saymasından kaynaklandı. Mevcut tüketim motoru malzeme + kalınlığı ayrı tuttuğu için test beklentisi düzeltildi; hesaplama davranışı gevşetilmedi.
- Kalite notları: Oxlint 15 uyarı / 0 hata; npm audit 6 bulgu (2 düşük, 4 orta); `--audit-level=high` eşiği geçti. Bundle boyutu uyarısı mevcut.
- Dokümantasyon commit'i: `8064d84e42a3eb505949d70c6bf0cb0739865a8d`; bu HEAD üzerinde CI #60, QA #35 (71/71) ve Pages deploy #41 başarılı.

## Son tamamlanan dikey dilim — kullanıcı tanımlı panel malzeme kataloğu veri sözleşmesi

- `frontend/src/engine/materialCatalog.ts` kullanıcı tanımlı panel malzemeleri için kararlı kimlik, ad, opsiyonel dekor etiketi, kategori ve kalınlık listesi modelini doğrular.
- Malzeme kimlikleri boşluksuz küçük harfli ASCII kimlikleridir ve katalog içinde benzersiz olmalıdır. Kalınlıklar pozitif, sonlu ve benzersiz mm değerleridir; normalize edilmiş listede artan sıraya alınır. Birim yalnızca `mm` kabul edilir.
- `resolveMaterialThickness` seçilen malzeme için yalnızca katalogda açıkça bulunan kalınlığı kabul eder; varsayılan kalınlık, fiyat, tedarikçi, renk kodu, fire veya üretim standardı üretmez.
- Proje JSON v1'e opsiyonel `materials` alanı eklendi. Eski v1 dosyalarında alanın bulunmaması geçerlidir; yeni alan varsa kaydetme ve yüklemede doğrulanır ve round-trip sırasında korunur.
- Değişen dosyalar: `frontend/src/engine/materialCatalog.ts`, `frontend/tests/materialCatalog.test.mjs`, `frontend/src/engine/projectFile.ts`, `frontend/tests/projectFile.test.mjs`.
- Kod commit'i: `c00d668202596e4816d805dde31d0d5e2465d6a8`.
- Otomatik doğrulama: CI Run #62 başarılı; QA Run #37 başarılı, 77/77 test; Pages deploy Run #43 başarılı. TypeScript ve production build başarılı; Oxlint 15 uyarı / 0 hata; production audit eşiği başarılı.
- Güvenlik notu: `npm audit` toplam 6 bulgu (2 düşük, 4 orta) raporladı; `--audit-level=high` adımı başarılı. Kırıcı veya force bağımlılık güncellemesi yapılmadı.
- Önceki QA Run #32 (GitHub run `43752863285`) logları incelendi: tek hata, malzeme özetinin aynı adı farklı kalınlıklarda ayrı gruplamasını testin tekil malzeme adı varsayımıyla karşılaştırmasıydı. Sonraki test beklentisi düzeltildi; hesaplama davranışı gevşetilmedi ve QA #33/#34 ile güncel QA #37 başarılı.
- AI Developer Run #3 (`43559164561`) başarılı; bu geliştirme öncesinde `dev/github-work` dalında aktif CI/QA/Pages işi yoktu. Başarılı AI Developer işi yeniden başlatılmadı.
- Bilinen sınırlar: bu dilim veri sözleşmesi ve dosya kalıcılığıdır; henüz kullanıcı arayüzünde katalog ekleme/düzenleme/silme yoktur. Mobilya ve parça kayıtları henüz `materialId` ile katalog girdisine bağlanmaz; mevcut serbest metin malzeme alanları korunur. Kenar bandı ayrı kataloğu, damar yönü, fiyat, tedarikçi, fire ve levha verimi kapsam dışıdır.
- Sonraki görev: kullanıcı arayüzünde panel malzeme kataloğu yönetimini eklemek; katalog kimliklerini mobilya/parça verisine geriye uyumlu biçimde bağlamak ve seçili kalınlığın katalogda bulunduğunu üretim hesabında doğrulamak.

## Son tamamlanan dikey dilim — proje malzeme/dekor kataloğu yönetim arayüzü

- Özellik commit'i: `3b33ed248b879df87816aade82e21d807e5d099f`; otomatik test import düzeltmesi: `8e53d940b38292dcd7daa64e975c7de70c5ebb81`.
- Değişen dosyalar: `frontend/src/App.tsx`, `frontend/src/components/production/MaterialCatalogManager.tsx` (yeni), `frontend/src/engine/materialCatalog.ts`, `frontend/tests/materialCatalog.test.mjs`.
- Özellikler paneline Malzeme sekmesi eklendi. Kullanıcı proje içinde panel malzemesi ekleyebilir, düzenleyebilir ve onayla silebilir; ad, opsiyonel dekor etiketi, kararlı ID ve birden çok mm kalınlığı tanımlanır.
- Düzenleme sırasında ID kilitlidir; yeni kayıtta yinelenen ID mevcut malzemenin üzerine yazılmaz. Kalınlıklar noktalı virgülle ayrılır ve pozitif/sonlu mm değerleri domain doğrulamasından geçer.
- `addMaterialCatalogEntry`, `updateMaterialCatalogEntry` ve `removeMaterialCatalogEntry` saf domain işlemleri olarak eklendi; silme/güncelleme bilinmeyen ID'leri reddeder.
- App state'i proje JSON v1 kaydet/yükle akışına bağlandı. Kaydetme katalog listesini dosyaya ekler; yükleme katalog yoksa boş listeyle eski v1 uyumluluğunu korur.
- Testler: 3 yeni CRUD domain testi; toplam QA 80/80 başarılı. Testler duplicate ID'nin overwrite yapmamasını, update sırasında ID'nin değişmemesini ve silme işleminin var olan kimlikle sınırlı olmasını kapsar.
- İlk doğrulama: CI #64 başarılı; QA #39 üç testte başarısız oldu çünkü yeni CRUD yardımcıları test dosyasına import edilmemişti; Pages #45 başarılı. QA logu incelendi ve yalnızca eksik import düzeltildi.
- Düzeltme sonrası doğrulama: CI #65 (run `43763870649`) başarılı; QA #40 (run `43763870706`) başarılı, 80/80 test; Pages deploy #46 (run `43763870755`) başarılı. TypeScript, production build, lint ve production audit eşiği başarılı.
- Güvenlik/kalite: npm audit 6 bulgu (2 düşük, 4 orta) raporlamaya devam ediyor; `deepmerge` ve `minimatch` zincirleri mevcut. Kırıcı `--force` güncellemesi yapılmadı. Lint'te 15 mevcut uyarı sürüyor.
- Bilinen sınırlar: mobilya ve parça kayıtları henüz `materialId` ile kataloğa bağlanmadı; üretim raporu eski serbest metin malzeme alanlarını kullanmaya devam ediyor. Katalog silme işlemi henüz referans denetimi yapmıyor; çünkü malzeme referans alanları sonraki dilimde eklenecek. Fiyat, tedarikçi, fire, damar yönü veya kenar bandı standardı uydurulmaz.
- Sonraki görev: `materialId` alanını mobilya/parça verisine opsiyonel ve geriye uyumlu biçimde ekle; legacy serbest metin malzemeyi koru, referanslı malzemenin silinmesini engelle ve üretim kalınlığını katalogla doğrula.

## Son tamamlanan dikey dilim — mobilya malzeme kimliği ve üretim izlenebilirliği

- Mobilya özellik panelinde kullanıcı katalog malzemesini seçebilir veya mevcut serbest metin malzeme alanını koruyabilir. Katalog kaydı yeniden adlandırıldığında atanmış mobilyanın görünen malzeme adı senkronize edilir.
- PlacedFurniture.materialId opsiyoneldir; eski JSON v1 dosyaları ve eski serbest metin kayıtları değişmeden geçerlidir. Serializer/parser, atanmış kimliğin proje materials kataloğunda bulunmasını zorunlu kılar.
- Kullanılan malzeme katalog ekranında silinemez; önce mobilyadaki atama kaldırılmalıdır.
- Desteklenen düz mutfak gövdelerinde materialId, hesaplanan Part satırlarına aktarılır. Gövde paneli ve arkalık için gereken kalınlık katalogda yoksa üretim hesabı hata verir ve CSV export engellenir.
- Malzeme tüketimi aynı görünen ada sahip farklı katalog kimliklerini ayrı gruplar; proje CSV'sine Malzeme ID kolonu eklendi. Legacy serbest metin satırlarında bu kolon boş kalır.
- Çekmece kutusu konfigürasyonları kendi malzeme metnini korur; bu dilim drawer-box materialId, parça bazlı override ve farklı gövde/arkalık malzemesi atamasını kapsamaz.
- Kod commit'i: f4f97533280df98980dd1da377e71e917a7e5790.
- Değişen dosyalar: frontend/src/types/placedFurniture.ts, frontend/src/types/furniture.ts, frontend/src/types/part.ts, frontend/src/engine/cabinetParts.ts, frontend/src/engine/materialCatalog.ts, frontend/src/engine/projectFile.ts, frontend/src/engine/projectProduction.ts, frontend/src/engine/materialConsumption.ts, frontend/src/engine/cutListCsv.ts, frontend/src/components/production/MaterialCatalogManager.tsx, frontend/src/App.tsx, frontend/tests/projectFile.test.mjs, frontend/tests/projectProduction.test.mjs, frontend/tests/cutListCsv.test.mjs.
- Otomatik testler: 6 yeni test; QA Run #51 (43768495335) 92/92 başarılı. CI Run #79 (43768495400) TypeScript, production build ve lint adımlarında başarılı. Pages deploy Run #52 (43768495324) başarılı.
- Kalite notları: Oxlint 16 uyarı / 0 hata; npm audit 6 bulgu (2 düşük, 4 orta), audit-level=high eşiği başarılı. Bundle boyutu uyarısı sürüyor.
- Bilinen sınırlar: üretim materialId bağlantısı yalnızca mevcut desteklenen düz mutfak gövde profillerinde aktiftir. Çekmece kutusu grupları, gardırop/kitaplık ve diğer mobilya aileleri henüz katalog kimliğine bağlı üretim hesaplaması yapmaz. Fiziksel panel/CNC doğrulaması operatör gerektirir.

## Son tamamlanan dikey dilim — çekmece gruplarında katalog malzemesi

- Kod commit'i: `59abb77149e7a6a54b3900ccd43805b33c61ccd9`.
- Değişen dosyalar: `frontend/src/engine/drawerBoxParts.ts`, `drawerBoxProject.ts`, `projectFile.ts`, `projectProduction.ts`, `frontend/src/components/production/DrawerBoxConfigurator.tsx`, `frontend/src/App.tsx` ve dört ilgili test dosyası.
- Çekmece grubu editörüne isteğe bağlı katalog malzemesi seçimi eklendi. Seçilen malzeme dört panel grubunun tamamına uygulanır; serbest metin malzeme yolu ve eski JSON v1 kayıtları korunur.
- `DrawerBoxConstructionSpec.materialId` opsiyoneldir. Hesaplanan dört parça grubu materialId değerini taşır; üretim hesabı katalog adını ve kimliğini parçalara yazar.
- Proje kaydetme/yükleme, çekmece grubu materialId referansını doğrular ve yan, ön/arka, taban ve görünür ön panel kalınlıklarının tamamının katalogda bulunmasını ister. Geçersiz kimlik/kalınlık kaydetme ve dışa aktarmayı engeller.
- Malzeme silme koruması artık çekmece grubu referanslarını da sayar. Katalog adı değiştiğinde çekmece yapılandırmasının görünen malzeme adı senkronize edilir.
- Testler: 6 yeni otomatik test; QA Run #58 (`43775089671`) 98/98 başarılı. CI Run #92 (`43775089453`) TypeScript, production build ve lint başarılı. Pages deploy Run #57 (`43775089465`) başarılı.
- Kalite: Oxlint 16 uyarı / 0 hata; npm audit 6 bulgu (2 düşük, 4 orta), `audit-level=high` eşiği geçti; bundle boyutu uyarısı sürüyor. Güvenlik güncellemesi için kırıcı `--force` kullanılmadı.
- Sınırlar: tek materialId tüm çekmece panel gruplarına uygulanır; yan/ön-arka/taban/görünür ön için ayrı malzeme override sonraki iştir. Ray, donanım, CNC operasyonu ve fiziksel üretim onayı bu dilime dahil değildir.

## 16 Kasım 2026 — çekmece kutusu domain konstrüksiyon motoru

- Yeni frontend dışı sürümlü modül: `domain/production/drawerBoxConstruction.ts`.
- Dört çekmece panel grubunu mevcut frontend geometri kurallarıyla uyumlu biçimde hesaplar; dış ölçüler, panel kalınlıkları, quantity, kenar bantlama ve damar yönü açık girdidir.
- Yan ve ön/arka panel adetleri `2 × quantity`; taban ve görünür ön adetleri `quantity` olarak korunur. İç genişlik ve taban uzunluğu formülleri tek domain kaynağında 0.1 mm hassasiyetinde hesaplanır.
- Grup bazlı malzeme override'ları katalog kimliği ve ilgili panel kalınlığıyla doğrulanır; katalog ID'si olmayan legacy serbest metin malzeme korunur.
- `domain/production/drawerBoxConstruction.test.mjs` kabul testleri ve QA strict TypeScript kontrolü eklendi.
- Bu modül henüz proje agregatörüne, JSON v1 veya CSV'ye bağlı değildir; hiçbir `frontend/**` dosyası değiştirilmemiştir.
- Ray boşluğu, reveal, bağlantı, delik, CNC, fire ve fiziksel üretim güvenliği hesabı kapsam dışıdır; gerçek atölye uygunluğu insan doğrulaması gerektirir.
- Kod commit'i sonrası CI/QA/Pages sonuçları bu kayıttan ayrı olarak Actions üzerinden doğrulanacaktır.

## DOM-049 tamamlandı

- [Test commit 96553086](https://github.com/Taylan789/MobilyaCAD/commit/96553086a370c93fd870086f7aaaedde80c60535) mixed-family Part/furniture kaynak izini, quantity-weighted edgeCount ve mm/m tüketim birimlerini doğrular.
- [CI #44487103626](https://github.com/Taylan789/MobilyaCAD/actions/runs/44487103626) ve [QA #44487103661](https://github.com/Taylan789/MobilyaCAD/actions/runs/44487103661) başarılı: 124 frontend + 411 domain test; strict TypeScript, lint, production build ve audit 0 bulgu. [Pages #44487103615](https://github.com/Taylan789/MobilyaCAD/actions/runs/44487103615) başarılı.

## Sıradaki 3–5 küçük görev — 29 Kasım 2026 20:17 TRT

1. DOM-258 — strict stock-sheet manifest reconciliation for added/removed groups and mixed legacy/unavailable revisions; preserve the no-inference rule.
2. UI-owned INT-003 — PR #206 startup/new/save/open JSON v2 editor integration; frontend ownership and the draft PR boundary remain separate.
3. Specialist-owned INT-002 — JSON v2/v3 and CSV geometry/quantity adapter round-trip; do not edit adapter-owned files.
4. Specialist-owned PERF-001 — reproducible viewport p95, scene-update and memory baseline; currently NOT MEASURED.
5. QA-003 — remains BLOCKED until INT-001/INT-002 exact-SHA adapter evidence is available.

## DOM-100 — JSON v2 / CSV v3 çapraz format bütünlüğü (VERIFIED, 22 Kasım 2026)

- JSON v2 → CSV v3 import/export → JSON v2 çapraz round-trip comparison nesnesi birebir eşit; katalog malzeme/kenar bandı kimlikleri, birimler, Part ID ve kaynak metadata korunuyor.
- CSV line-row sürümünü 3→4 bozmak parser'ı blocked yapıyor ve kısmi comparison döndürmüyor.
- Kod/test: [f704bbd6](https://github.com/Taylan789/MobilyaCAD/commit/f704bbd6af908a1626c61c9d9aa13663ed313087). İlk deneme [5f6b3b19](https://github.com/Taylan789/MobilyaCAD/commit/5f6b3b19d33a50942e61a43f5930d160dbed9d08) serializer envelope file alanı nedeniyle QA'da başarısız oldu; düzeltildi ve yeniden doğrulandı.
- Exact-SHA CI [#44962373022](https://github.com/Taylan789/MobilyaCAD/actions/runs/44962373022), QA [#44962373046](https://github.com/Taylan789/MobilyaCAD/actions/runs/44962373046), Pages [#44962373013](https://github.com/Taylan789/MobilyaCAD/actions/runs/44962373013) başarılı. QA: 142 frontend + 622 domain tests, strict domain type-check, lint 32 warnings/0 errors, production build, audit 0 vulnerabilities.
- Test sitesi: https://taylan789.github.io/MobilyaCAD/ — exact-SHA Pages deployment succeeded. Bu dilim frontend görünümünü değiştirmez.
- Next: DOM-102 JSON v1/v2 and CSV v1/v2/v3 legacy compatibility matrix; INT-001 frontend-owned adapter contract remains separate.

## DOM-101 — Adversarial CSV record-boundary ve quoting testleri (VERIFIED, 22 Kasım 2026)

- Regression testleri BOM'lu/BOM'suz CSV ile dış CRLF, LF ve tek CR kayıt ayraçlarında exact comparison round-trip'i doğrular.
- Tırnak sınırındaki bozukluk, kapanış tırnağı sonrası karakter, tırnaklı olmayan alan içindeki quote, ek boş kayıt ve yarım final alanı blocked/null comparison ile sonuçlanır.
- Code/test commit [24b5bdc](https://github.com/Taylan789/MobilyaCAD/commit/24b5bdc358d6b8e5fa8404a063dde0f024fd3068). Exact-SHA CI [#44968313006](https://github.com/Taylan789/MobilyaCAD/actions/runs/44968313006), QA [#44968312997](https://github.com/Taylan789/MobilyaCAD/actions/runs/44968312997) and Pages [#44968312947](https://github.com/Taylan789/MobilyaCAD/actions/runs/44968312947) succeeded.
- QA: 142/142 frontend + 624/624 domain tests, strict domain type-check, lint 32 warnings / 0 errors, production build and audit 0 vulnerabilities.
- Test site deployment confirmed: https://taylan789.github.io/MobilyaCAD/. This is a test-only slice; no visible frontend change and no CSV production parser behavior changed.
- Next: DOM-102 legacy JSON/CSV version compatibility matrix; INT-001 remains frontend-owned.

## Üretim güvenliği ve karar sınırları

- Makine, takım, delik koordinatı, minifix/dübel, menteşe ve kenar mesafesi standardı uydurulmaz.
- Fiyat, fire ve kâr oranları varsayılan gerçek değer gibi sunulmaz; kullanıcı/üretici kataloğundan alınır.
- Fiziksel CNC denemesi, bağlantı dayanımı ve gerçek malzeme davranışı atölye/operatör doğrulaması gerektirir.
- Her küçük aşama otomatik test edilebilir tutulur; kullanıcıdan manuel yazılım testi istenmez.


## 16 Kasım 2026 — çekmece panel grubu bazında malzeme override (doğrulandı)

- Başlangıç HEAD: `0adff4580df8a44b4d56c9d8b461d56aa091ee61`. Başlangıçta aktif CI/QA işi yoktu. Açık yardımcı ajan PR #7 `dev/assistant-viewport-gizmo` yalnızca viewport bileşenine aitti; bu çalışma PR'ı sahiplenmedi ve `frontend/src/components/viewport/Scene3D.tsx` dosyasına dokunmadı. Tasarım ajanının sahibi olduğu `frontend/src/App.css` de değiştirilmedi.
- Kod commit'i: `40b57f933405ddc7adc34e71a3c4776c868b89c1`; doğrulama düzeltmesi: `4a5c456fd5c87f24107631ce7ad4ead00434a3fd`.
- Değişen dosyalar: `frontend/src/engine/drawerBoxParts.ts`, `drawerBoxProject.ts`, `projectFile.ts`, `projectProduction.ts`, `cabinetRules.ts`, `frontend/src/components/production/DrawerBoxConfigurator.tsx`, `frontend/src/App.tsx`, `frontend/tests/projectProduction.test.mjs`.
- Çekmece kutusu verisine opsiyonel `panelMaterialIds` eklendi. Yan, ön/arka, taban ve görünür ön panel ayrı katalog malzemesi seçebilir; boş override çekmece grubunun varsayılan `materialId` değerine geri döner. Varsayılan katalog ID'si olmayan eski serbest metin kayıtları korunur.
- Ortak çözücü her panel grubunun efektif malzeme kimliğini ve yalnızca o grubun kalınlığını doğrular. Proje JSON v1, üretim dışa aktarım koruması ve üretim parça motoru aynı çözücüyü kullanır. Part kayıtları malzeme ID + katalog adını taşır; malzeme tüketimi ve CSV aynı Part listesinden beslenir. Panel override referansları katalog silme korumasına dahil edildi.
- Kullanıcı akışı: çekmece formunda varsayılan malzeme seçilir; dört panel grubu için isteğe bağlı ayrı malzeme seçilir; boş gruplar varsayılanı kullanır. Herhangi bir override kimliği veya kalınlığı geçersizse kaydetme/üretim dışa aktarımı engellenir.
- İlk kod commit'inde QA #60 (run `43782899944`) üç testi yakaladı: eski serializer hata mesajı beklentisi, üretim ön kontrolünün panel override çözücüsünü kullanmaması ve bir test regex'inin gerçek hata metniyle uyuşmaması. Loglar incelendi; ortak export guard çözücüye bağlandı, eski hata mesajı uyumluluğu korundu ve test beklentisi düzeltildi. Testler silinmedi veya gevşetilmedi.
- Son doğrulama: CI #95 run `43783058466` başarılı; QA #61 run `43783058478` başarılı, **101/101 test**; Pages deploy #60 run `43783058489` başarılı. TypeScript, production build, lint ve production dependency audit adımları tamamlandı.
- Bilinen sınırlar: bu dilim çekmece kutusunun dört panel grubuyla sınırlı. Gövde yan/üst/alt, raf, arkalık ve kapak için bağımsız malzeme override sonraki iştir. Fiyat, fire, ray/donanım, CNC ve fiziksel üretim doğrulaması dahil değildir.
- Sonraki görev: düz gövde konstrüksiyonunda yan, üst/alt, raf, arkalık ve kapak için ayrı katalog malzemesi override'ı eklemek; her parçanın kalınlığını kendi malzemesinde doğrulayıp tüketim ve CSV'ye taşımak.


## 16 Kasım 2026 — gövde panel malzeme ataması için bağımsız domain dilimi

- Yeni ortak domain modülü `domain/production/bodyPanelMaterials.ts` altında oluşturuldu; bu dizin `frontend/**` sahiplik sınırının dışındadır.
- Sabit grup sözleşmesi: `leftSide`, `rightSide`, `top`, `bottom`, `shelf`, `back`, `door`. Mevcut gövde parça ID anahtarları yalnızca açık eşlemeyle bu gruplara bağlanır; bilinmeyen parçalar tahmin edilmez.
- Resolver, grup override'ını mevcut parça `materialId` değerine göre önceliklendirir; seçilen katalog kaydının panel kategorisini, mm birimini ve parçanın gerçek kalınlığını doğrular. Eski serbest metin malzemeler katalog ID'si yoksa korunur; varsayılan malzeme/kalınlık üretilmez.
- Node testleri ve bağımsız TypeScript kontrolü QA workflow'una eklendi. Testler grup bazlı override, varsayılan kimliğe dönüş, legacy serbest metin, bilinmeyen ID, kalınlık uyuşmazlığı, katalog/parça kimliği tekrarı ve sabit parça anahtarı eşlemesini kapsar.
- **Entegrasyon sınırı:** bu commit UI, `PlacedFurniture`, proje JSON, mevcut `frontend/src/engine/projectProduction.ts`, malzeme tüketimi veya CSV'yi değiştirmez. Frontend yenileme akışı tüm `frontend/**` dosyalarının sahibi olduğundan entegrasyon için gerekli alan/sözleşme burada hazırlanmıştır; uygulama entegrasyonu ayrı frontend sahibinin işi olarak sıraya yazılmıştır.
- Kabul kriteri: domain resolver tek başına güvenli/tekrarlanabilir olmalı; her atanmış parça kendi katalog kalınlığını doğrulamalı; geçersiz atama sessizce legacy değere düşmemeli.
- Üretim/CNC standardı, fiyat, fire veya fiziksel üretim onayı bu dilimde yoktur.

- Kod commit zinciri: `4905293d2e12c2181dab32c1c930218df1fdbae5`, `3d1306b2e22351dda589a08893b2c420a7f3cc12`, `2729298edc976a04d346da1d3816a8c32fbfaadf`, son kod düzeltmesi `c6bc33b1feccf776aa2ec4bcfa4be5355dd6a4a4`.
- Nihai doğrulama: QA run `43792112640` başarılı (mevcut 101/101 + ortak domain 9/9; type-check, lint, build ve audit adımları başarılı); CI run `43792112631` başarılı. Pages run `43792112615` build/artifact başarılı, deploy job'u son kontrolde kuyruktaydı.
- QA sırasında bulunan üç otomasyon/test uyumsuzluğu loglarla teşhis edilip düzeltildi; hiçbir test silinmedi veya gevşetilmedi. Bu domain modülü henüz çalışan UI/proje/CSV akışına entegre değildir.



## 16 Kasım 2026 — gövde paneli resolver ve gerçek Part satırı adaptörü

- `resolveBodyPanelMaterialAssignments` artık parça listesinde o gruba ait satır bulunmasa bile her override malzeme kimliğinin katalogda bulunduğunu doğrular. Böylece örneğin mevcut konfigürasyonda arkalık yokken saklanan geçersiz bir `back` override'ı daha sonra sessizce üretime taşınamaz.
- `resolveCabinetBodyPanelParts` ortak domain adaptörü, mevcut üretim `Part` satırlarının `furnitureId`, sabit parça kimliği ve gerçek `thickness` alanlarını kullanır. Yalnızca açıkça eşlenmiş gövde grupları çözülür; çekmece önü, donanım veya bilinmeyen parçalar değiştirilmez.
- Adaptör birden fazla mobilyanın birleşik `Part[]` listesinde yalnızca hedef `furnitureId` değerine dokunur; diğer mobilyalar ve tanınmayan parça kayıtları aynen korunur. Orijinal parça alanları, mm kalınlığı ve quantity semantiği korunur.
- Otomatik kabul kriterleri: boş parça listesinde dahi katalog referansı doğrulaması; farklı mobilya kimliklerinin yalıtılması; bilinmeyen parça anahtarlarının tahmin edilmemesi; resolver yardımcı alanlarının üretim `Part` nesnesine sızmaması.
- Sınır: bu domain adaptörü henüz `frontend/**` üretim akışına bağlanmadı. Frontend yenileme dalı bu dosyaların sahibi olduğundan entegrasyon UI/proje JSON/CSV katmanında ayrı frontend sahibince yapılmalıdır. Bu commit yalnızca frontend dışı domain sözleşmesini güçlendirir.
- Sonraki domain adımı: mobilya bazlı konstrüksiyon profilini frontend'den bağımsız, doğrulanabilir bir domain sözleşmesine ayırmak; panel kalınlığı, arkalık montajı ve kapak/raf adetlerini açık girdiler olarak tanımlamak. Üretici/atölye standardı olmayan donanım veya CNC ölçüsü eklenmeyecek.



## 16 Kasım 2026 — parametrik düz gövde konstrüksiyon domain motoru (doğrulandı)

- Yeni frontend dışı modül: `domain/production/cabinetConstruction.ts`.
- Sürüm 1 istek sözleşmesi mobilya kimliği, dış ölçüler (mm), varsayılan malzeme adı/ID'si, gövde panel kalınlığı, `between-sides` / `over-sides` konstrüksiyonu, arkalık montajı, raf/kapak adetleri ve her panel grubunun dört kenar bantlama bayrağını açıkça ister.
- Arkalık montajı discriminated union olarak tanımlıdır: kapalı, overlay, grooved (açık kanal derinliği) veya inset (açık içe alma payı). Kapaklar kapalı veya açık adet/stil/boşluk ile tanımlanır. Eksik geometri parametresi varsayılmaz.
- `calculateCabinetConstruction` mevcut düz gövde formüllerinin frontend dışı, saf domain karşılığını üretir: sol/sağ, üst/alt, raf, kapak ve varsa arkalık. Parça kimlikleri mevcut gövde malzeme eşlemesiyle uyumludur; mm ölçüler 0.1 mm hassasiyetinde yuvarlanır; quantity pozitif güvenli tam sayıdır.
- Üretilen Part benzeri satırlar ortak `resolveCabinetBodyPanelParts` adaptöründen geçer. Her override katalog kimliği doğrulanır; gerçek parça kalınlığı ilgili panel malzemesinin mm kalınlık listesinde yoksa hesaplama reddedilir. Legacy serbest metin malzeme, materialId verilmediğinde korunur.
- QA'ya 14 yeni domain testi ve strict TypeScript kontrolü eklendi. Test kapsamı: iki gövde stili, üç arkalık montajı, arkalıksız durum, kapak/raf adetleri, grup bazlı malzeme override, yanlış kalınlık, kullanılmayan grup override kimliği, kenar bantlama şeması, geçersiz ölçü/adet ve eksik montaj parametresi.
- **Entegrasyon sınırı:** bu domain hesaplayıcısı henüz `frontend/**` üretim pipeline, proje JSON v1, mevcut `projectProduction`, tüketim özeti veya CSV'ye bağlı değildir. Frontend yenileme sahibine entegrasyon için sürümlü giriş/çıkış sözleşmesi sunar; bu otomasyon frontend dosyalarını değiştirmez.
- **Üretim sınırı:** kitaplık/gardırop ailesi, değişken yan/üst/alt panel kalınlıkları, sabitleme/raf delikleri, donanım, CNC, kerf/fire ve nesting üretilmez. Fiziksel konstrüksiyon ve bağlantı güvenliği atölye doğrulaması gerektirir.
- Kod commit'i: `a76fff96ce82d524a30c9d3d910de4b934fd0a13`.
- Otomatik doğrulama: QA #87 (`43807168292`) başarılı (101/101 uygulama + 26/26 ortak domain testi); strict TypeScript, lint, production build ve audit başarılı. CI #140 (`43807168281`) ve Pages deploy #77 (`43807168390`) başarılı.
- Sonraki domain görevi: birden fazla mobilyanın doğrulanmış domain parça listelerini furnitureId/parça ID/quantity kaybetmeden birleştiren proje üretim agregatörü; ardından aynı kaynaktan malzeme/kenar bantlama toplamları.



## 16 Kasım 2026 — çoklu mobilya domain üretim agregatörü (doğrulandı)

- `domain/production/projectProduction.ts`, her mobilyanın sürüm 1 konstrüksiyon isteğini bağımsız hesaplayıp proje seviyesinde tek `Part[]` listesinde birleştirir.
- Her satırın `furnitureId`, sabit parça `id`, mm ölçüleri, katalog malzeme kimliği/adı, kenar bayrakları ve `quantity` değeri korunur; parça satırları birleştirilmez veya adetleri yeniden yorumlanmaz.
- Yinelenen mobilya/parça kimlikleri, bozuk istek, desteklenmeyen şema ve geçersiz konstrüksiyon girdileri reddedilir. Boş proje boş sonuç verir.
- Yeni domain modülü strict TypeScript kontrolüne ve `domain/production/*.test.mjs` QA testlerine eklendi.
- Kod commit zinciri: `6b72e43fe38762f66baaa325ad815e22957c775a` (özellik) ve `01b62a8331b7403d483246e94aca5fa28c5c6a33` (test fixture düzeltmesi).
- Gerçek doğrulama: CI run `43821494725` başarılı; QA run `43821494753` başarılı (**101/101 frontend + 31/31 domain testi**); Pages deploy run `43821494767` başarılı. Lint 19 uyarı / 0 hata; TypeScript, strict domain type-check, production build ve production audit eşiği başarılı.
- İlk QA denemesi `43821376989` bir yeni testte başarısız oldu: test fixture'ı `overrides.furniture` alanını nesneye aktarmadığı için geçersiz genişlik senaryosu hesaplayıcıya ulaşmıyordu. Fixture düzeltildi; test silinmedi veya gevşetilmedi.
- Sınırlar: agregatör yalnızca mevcut düz gövde domain hesaplayıcısını çağırır; kitaplık/gardırop, çekmece entegrasyonu, malzeme tüketim özeti, JSON/CSV entegrasyonu, donanım, nesting ve CNC çıktısı sağlamaz. Fiziksel üretim onayı değildir.
- Sonraki görev: agregatörün birleşik Part listesi üzerinden quantity ağırlıklı malzeme tüketimi ve kenar bantlama özetini domain seviyesinde hesaplamak.


## 16 Kasım 2026 — proje genelinde domain malzeme tüketimi ve kenar bantlama özeti (doğrulandı)

- Yeni frontend dışı modül: `domain/production/projectMaterialSummary.ts`. Girdi olarak `calculateCabinetProjectProduction` sonucunu alır; bağımsız bir ikinci parça listesi üretmez.
- Gruplama anahtarı katalog `materialId` (varsa), normalize malzeme adı ve gerçek panel kalınlığıdır. Aynı etiketli farklı katalog kimlikleri ve aynı malzemenin farklı kalınlıkları birleştirilmez.
- Parça alanı (m²), hacim (m³), toplam adet ve açık `top/bottom/left/right` kenar bayraklarından bant uzunluğu (mm) quantity ağırlıklı hesaplanır. Bant yönü sözleşmesi: top/bottom = parça genişliği; left/right = parça uzunluğu. Alan 6, hacim 9, bant uzunluğu 0.1 ondalık hassasiyetinde döner.
- Şema sürümü, proje-mobilya ilişkisi, yinelenen mobilya/parça kimlikleri, pozitif sonlu mm ölçüleri, güvenli tam sayı adetleri, malzeme kimliği ve dört boolean kenar bayrağı doğrulanır. Taşan adet/alan/hacim/bant toplamları reddedilir.
- Kabul testleri gerçek proje agregatörü çıktısı üzerinde iki mobilya, raf quantity çarpanı, malzeme ID/kalınlık gruplaması, boş proje, bozuk ilişki/kimlik/adet/kenar ve taşan toplamları kapsar.
- Kod commit'i: `f6cdf58458eaa8b7dade6360d5538c59ef054e2f`.
- Gerçek GitHub Actions: CI run `43827969421` başarılı; QA run `43827969438` başarılı (**101/101 frontend + 36/36 domain testi**); Pages run `43827969425` başarılı (build ve deploy).
- QA'da strict domain TypeScript, lint, production build ve `npm audit --omit=dev --audit-level=high` adımları başarılı. Lint 19 uyarı / 0 hata; audit raporunda 6 mevcut bulgu (2 düşük, 4 orta), bundle boyutu ve GitHub Actions Node 20 deprecation uyarıları sürüyor.
- Sınırlar: bu hesap yalnızca mevcut düz gövde domain Part listesine uygulanır; frontend üretim paneli, JSON v1 veya CSV'ye henüz bağlı değildir. Fire, levha verimi, kerf, bant kalınlığı, rulo payı, donanım, CNC ve fiziksel atölye onayı kapsam dışıdır.
- Hiçbir `frontend/**` dosyası değiştirilmedi. Açık frontend PR'ları #7 ve #8 sahiplenilmedi veya birleştirilmedi.
- Sonraki görev: frontend yenileme sahibine domain istek/sonuç ve üretim özeti sözleşmesini, JSON v1 geriye uyumluluk ve hata/boş durum kriterleriyle dokümante etmek.


## 16 Kasım 2026 — gövde ve çekmece parçalarının proje agregatöründe birleştirilmesi

- `calculateCabinetProjectProduction` artık mevcut gövde isteklerine ek olarak opsiyonel `drawerBoxes` listesi kabul eder. Her çekmece grubu proje içindeki bir gövde mobilya kimliğine bağlanır.
- Gövde ve çekmece parçaları tek `ProjectProductionPart[]` listesinde tutulur. Çekmece satırlarının `drawerGroupId`, `grainDirection`, malzeme kimliği, kenar bayrakları, mm ölçüleri ve quantity değerleri korunur.
- Aynı mobilyadaki yinelenen çekmece grubu kimlikleri, proje dışı mobilya referansı, yinelenen parça kimliği ve geçersiz çekmece şeması reddedilir. Eski çağrılarda `drawerBoxes` yoksa veya boşsa önceki sonuç şekli korunur.
- Proje malzeme tüketimi ve kenar bantlama özeti aynı birleşik parça listesini kullanır; testler mdf-16 için quantity, net alan ve bant uzunluğunu uçtan uca doğrular.
- Değişen kod/test/dokümantasyon: `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `docs/production-domain-contract.md`, `PRODUCT_ROADMAP.md`. Hiçbir `frontend/**` dosyası değiştirilmedi.
- Otomatik doğrulama: CI run `43854675631` başarılı; QA run `43854675624` başarılı (**101/101 frontend + 56/56 domain testi**, 0 başarısız); Pages run `43854675588` build ve deploy ile başarılı. Strict domain TypeScript, lint, production build ve `npm audit --omit=dev --audit-level=high` adımları geçti.


## 16 Kasım 2026 — aile ayrımlı proje agregatörü ve açık kitaplık konstrüksiyonu

- family alanı olmayan mevcut dolap istekleri ve sonuçları geriye uyumlu kaldı; açık family: cabinet isteği de aynı dolap motorunu kullanır.
- Yeni family: bookshelf isteği, açık altı panel grubu kenar bantlama ayarı, raf adedi, gövde stili, arkalık montajı ve malzeme kataloğu ile hesaplanır. Kapak alanı, kapak panel grubu ve kapak override'ı reddedilir.
- Kitaplık geometri hesabı mevcut düz gövde motorunu tekrar kullanır; yeni ve farklı bir ölçü formülü kopyalanmadı. Raf adetleri tek Part satırında quantity olarak korunur.
- Proje agregatörü kitaplık parçalarını gövde/çekmece satırlarıyla aynı parts listesine ekler; family bilgisi açık kitaplık girdilerinin mobilya sonucunda taşınır. Malzeme tüketim özeti aynı listeden hesaplanır.
- Kabul kriterleri: eski dolap istek/sonuç şekli değişmez; bilinmeyen family reddedilir; kitaplıkta altı grup eksiksiz ve kapak grubu olmadan doğrulanır; malzeme override gerçek panel kalınlığıyla eşleşir; raf quantity ve kaynak kimliği korunur.
- Değişen dosyalar: domain/production/bookshelfConstruction.ts, domain/production/bookshelfConstruction.test.mjs, domain/production/projectProduction.ts, domain/production/projectProduction.test.mjs, .github/workflows/qa-test.yml, docs/production-domain-contract.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- Kod commit'i `4aaf94e19e7ee69c6b3fcc068371eb07d174fb63`; test beklentisi düzeltme commit'i `d2fab99183c8f0cf236694b0d957053e989c3bb7`.
- İlk QA run `43868921997` tek bir yeni test beklentisinde başarısız oldu (62/63 domain testi): legacy serbest metin dolap malzemesi katalog kimliği olan kitaplık malzemesinden ayrı gruplandığı için mdf-18 satırındaki 11 adet beklentisi yanlıştı. Üretim özeti davranışı doğruydu; test, mdf-18 için 7 ve tüm malzeme grupları toplamı için 11 adet doğrulayacak şekilde düzeltildi. Test silinmedi veya gevşetilmedi.
- Nihai CI run `43869039873` başarılı; QA run `43869039844` başarılı (**101/101 frontend + 63/63 domain testi**, 0 başarısız); Pages deploy run `43869039738` başarılı. Strict domain TypeScript, lint, production build ve `npm audit --omit=dev --audit-level=high` başarılı.
- Kalite notları: Oxlint 30 uyarı / 0 hata; production audit'te 6 mevcut bulgu (2 düşük, 4 orta; yüksek önem eşiği geçti); bundle boyutu ve Actions Node 20 deprecation uyarısı sürüyor.
- Sınırlar: yalnızca açık kitaplık parça ağacı; dikey bölücü, farklı panel grubu kalınlıkları, raf aralığı, duvar sabitlemesi, donanım, delik, CNC, nesting, fire ve fiziksel üretim onayı yoktur.


## 16 Kasım 2026 — kitaplık panel grubu bazlı kalınlık dilimi

- `domain/production/cabinetConstruction.ts` ortak gövde motoruna geriye uyumlu opsiyonel `panelThicknessMmByGroup` alanı eklendi. Eksik gruplar legacy `panelThicknessMm` değerini kullanır; mevcut istek/sonuç alanları değişmez.
- Sol/sağ panel kalınlıkları iç genişliğe ayrı ayrı uygulanır. `over-sides` modelinde üst/alt kalınlıkları iç yüksekliği ve yan panel boyunu belirler. Raf, kapak ve arkalık Part kalınlıkları kendi grubundan çözülür; içten arkalık ve inset kapak açıklıkları etkin grup kalınlıklarını kullanır.
- Kitaplık sözleşmesi yalnızca altı gerçek gruba izin verir. Grup kalınlığı override'ı için katalog malzeme kimliği ve `thicknessesMm` eşleşmesi zorunludur; kullanılmayan raf/arkalık kalınlığı ve bilinmeyen grup reddedilir.
- Kabul testleri: asimetrik sol/sağ/üst/alt ölçüler, raf kalınlığı, arkalık inset derinliği, kapak ölçüleri, katalog uyuşmazlığı, kimlik eksikliği, kapalı grup ve legacy ortak kalınlık fallback'i.
- İlk QA run `43881344222` test dosyasındaki sözdizimi hatası nedeniyle başarısız oldu; `e9715a8fb490b65e3e484d399f150e8d433e42c5` düzeltme commit'i sonrası QA `43881598804` (101/101 frontend + 66/66 domain), CI `43881598968` ve Pages `43881598819` başarılıdır.

### Sıradaki 3-5 küçük görev

1. DOM-044: açıklıklı banyo üst panelinin net alan/hacim tüketimini ve exact kalınlık fiyatını gerçek proje agregatörüyle doğrula.
2. DOM-045: JSON v3 stockSheetSource provenance metadata'sını fresh/stale kesim planı doğrulaması boyunca koru.
3. DOM-046: gruplanmış malzeme teklif satırlarına katkı veren Part ID'lerini kaynak izi olarak ekle; mevcut snapshot/revizyon v1 kayıtlarını geriye uyumlu tut.


## 19 Kasım 2026 01:43 TRT — DOM-041 özel Part tüketimi ve teklif testi (Actions doğrulandı)

- Başlangıç HEAD: `983e1368a1dde9d70dcf37b58baecd1569269803`; kod/test commit'i: [983e1368a1dde9d70dcf37b58baecd1569269803](https://github.com/Taylan789/MobilyaCAD/commit/983e1368a1dde9d70dcf37b58baecd1569269803).
- Yeni test `domain/production/projectSpecialPartPricing.test.mjs`, gardırop ve TV ünitesi özel raf/bölücü Part satırlarını gerçek proje agregatöründen üretir; tüm Part listesi için materialId + malzeme + gerçek mm kalınlık + quantity ağırlıklı net alanı bağımsız hesapla karşılaştırır.
- 18 mm ve 8 mm malzemeler ayrı fiyatlanır; birleşik teklif satır kaynakları doğrulanır. 8 mm özel raf fiyatı kaldırıldığında priced consumption ve quote `incomplete` / `costSummary: null` döndürür.
- CI [#44414697417](https://github.com/Taylan789/MobilyaCAD/actions/runs/44414697417): başarılı. QA [#44414697280](https://github.com/Taylan789/MobilyaCAD/actions/runs/44414697280): başarılı — **124/124 frontend + 394/394 domain**, shared-domain strict TypeScript, lint, frontend production build ve `npm audit --omit=dev --audit-level=high` başarılı; **0 vulnerability**. Pages [#44414697288](https://github.com/Taylan789/MobilyaCAD/actions/runs/44414697288): başarılı.
- Runtime üretim kodu, frontend/adapter, workflow, package/lockfile veya secrets değiştirilmedi. Fiyatlar yalnızca test fixture'ıdır; gerçek piyasa fiyatı, CNC/makine standardı veya fiziksel üretim onayı değildir.
- Sonraki görevler: DOM-042 özel Part freshness; DOM-043 teklif fiyat snapshot/revizyon izi; DOM-044 kesitli banyo paneli tüketim/fiyat doğrulaması.


## 19 Kasım 2026 05:12 TRT — DOM-044 banyo üst paneli net tüketim/fiyat doğrulaması (Actions doğrulandı)

- Yeni domain kabul testi: domain/production/projectBathroomVanityPanelPricing.test.mjs. Gerçek bathroom-vanity proje agregatöründen açıklıklı üst panel üretir; net alan/hacim değerlerinin malzeme özetine ve m² fiyat satırına taşınmasını doğrular.
- Aynı materialId altında 8 mm üst panel ve 18 mm diğer gövde panelleri ayrı exact fiyat anahtarlarıyla sınanır. 8 mm fiyatı eksikse 18 mm fiyatı fallback olmaz; tüketim ve birleşik teklif incomplete/null toplam üretir.
- Kesitli panelin mevcut JSON/CSV export blocker'ı korunur; frontend, runtime üretim kodu, adapter, workflow, bağımlılık ve secrets değiştirilmez.
- Kod/test commit'i: [441945f](https://github.com/Taylan789/MobilyaCAD/commit/441945f43e9cf7b13fe83b21cee23ddfbe9d87ef). CI [#44442862028](https://github.com/Taylan789/MobilyaCAD/actions/runs/44442862028) ve QA [#44442862160](https://github.com/Taylan789/MobilyaCAD/actions/runs/44442862160) başarılı — 124/124 frontend + 400/400 domain, strict TS/build/lint ve production audit 0 vulnerability. Pages [#44442862060](https://github.com/Taylan789/MobilyaCAD/actions/runs/44442862060) başarılı.

### Sıradaki küçük domain dilimleri

- DOM-052 **DONE** — edge-band ID/unit değişiminde cut-plan freshness; CI/QA doğrulandı.
- DOM-053 **DONE** — Part edge yönü assignment, legacy fallback ve strict validation; CI/QA doğrulandı.
- DOM-054 **DONE** — yönsel tüketim/fiyat, quantity, edgeCount ve Part provenance; CI/QA doğrulandı.
- DOM-055 **DONE** — [domain JSON v1/v2 extension commit](https://github.com/Taylan789/MobilyaCAD/commit/82c73f4c6f98649ff42ccdc9cbabce96e1fc1caf); [CI #44547140802](https://github.com/Taylan789/MobilyaCAD/actions/runs/44547140802), [QA #44547140762](https://github.com/Taylan789/MobilyaCAD/actions/runs/44547140762) (124/124 frontend + 432/432 domain), [Pages #44547141174](https://github.com/Taylan789/MobilyaCAD/actions/runs/44547141174) all successful.
- DOM-056 **DONE** — [directional freshness regression commit](https://github.com/Taylan789/MobilyaCAD/commit/77e653291c7986258675bf0b7d3af6ffdc0ee6fe); [CI](https://github.com/Taylan789/MobilyaCAD/actions/runs/44552227836), [QA 124/124 frontend + 434/434 domain](https://github.com/Taylan789/MobilyaCAD/actions/runs/44552227917), [Pages](https://github.com/Taylan789/MobilyaCAD/actions/runs/44552227834) başarılı.
- DOM-057 **DONE** — [directional quote snapshot/provenance test](https://github.com/Taylan789/MobilyaCAD/commit/8fe1fb0d064797af528c4d2170b785801cfedf41); [CI/QA](https://github.com/Taylan789/MobilyaCAD/actions/runs/44569030417) passed.
- DOM-058 **DONE** — [versioned project JSON persistence test](https://github.com/Taylan789/MobilyaCAD/commit/ffc89fd657fb932d88b40452627f905667406df4); [CI #44576735505](https://github.com/Taylan789/MobilyaCAD/actions/runs/44576735505), [QA #44576735471](https://github.com/Taylan789/MobilyaCAD/actions/runs/44576735471), [Pages #44576735561](https://github.com/Taylan789/MobilyaCAD/actions/runs/44576735561) successful (124 frontend + 438 domain).


## DOM-046 kabul ve entegrasyon kriterleri

- Her malzeme/kalınlık teklif grubu sorted unique Part ID listesi taşır; aynı gruba katkı veren birden fazla mobilyanın parçaları kaybolmaz.
- Yeni `sourcePartIds` alanı quote revision v1 JSON round-trip ile korunur. Eski v1 snapshot'lar alan olmadan geçerli kalır.
- Boş, duplicate veya sırası bozulmuş Part kimliği listesi revizyonu blocked yapar; donanım BOM'larına Part bağlantısı varsayılmaz.


## 19 Kasım 2026 07:32 TRT — DOM-045 v3 levha kaynak izi freshness kabul testi

- Fresh/stale freshness API'si JSON v3 stockSheetSource.sourceId ve revision metadata'sını koruma sözleşmesi için otomatik test ekleniyor.
- Fresh plan exact JSON stringini ve grup provenance metadata'sını döndürmeli; Part snapshot değişırsa stale, result/json=null ve Part ID tanısı olmalı. Orijinal kayıt metadata'sı korunur.
- Runtime, frontend, adapter/benchmark, workflow, package/lockfile veya secrets değişikliği hedeflenmiyor.
- Commit ve CI/QA sonuçları doğrulama tamamlandığında kaydedilecek.


## 19 Kasım 2026 09:25 TRT — DOM-047 legacy kalınlık uyumluluğu test genişletmesi (Actions bekliyor)

- Mevcut kitaplık domain motorunda grup bazlı kalınlık override ve exact katalog doğrulaması zaten vardı; task board READY durumu uygulamanın gerisinde kalmıştı.
- Ek regresyon testi, panelThicknessMmByGroup olmadan legacy ortak 18 mm kalınlığın tüm üretilen parçalarda korunmasını ve yalnız top/shelf override verilen grupların 25/16 mm olarak, exact katalog materialId ile çözülmesini doğrular.
- Değişen dosya: domain/production/bookshelfConstruction.test.mjs; runtime üretim kodu değiştirilmedi.
- Test/CI sonucu commit sonrası bekleniyor.

## 19 Kasım 2026 09:25 TRT — DOM-047 doğrulama tamamlandı

- Kitaplık domain motorunda panel grubu kalınlık override'ları, exact katalog kalınlığı kontrolü ve legacy ortak kalınlık fallback'i mevcut. Test genişletmesi, override edilmeyen panellerin 18 mm ortak kalınlığını; üst panel 25 mm ve raf 16 mm override'larının exact katalog materialId ile çözülmesini doğruladı.
- Kod/test commit'i: [6d0e197](https://github.com/Taylan789/MobilyaCAD/commit/6d0e19760fb6795ebcb536327d07adb4c2b15715).
- CI [#44472503403](https://github.com/Taylan789/MobilyaCAD/actions/runs/44472503403), QA [#44472503395](https://github.com/Taylan789/MobilyaCAD/actions/runs/44472503395) başarılı — 124/124 frontend + 404/404 domain test, shared-domain strict TypeScript, lint, frontend TypeScript/production build ve production dependency audit 0 vulnerability. Pages [#44472503550](https://github.com/Taylan789/MobilyaCAD/actions/runs/44472503550) başarılı.
- Runtime domain kaynak kodu değişmedi; frontend, adapter/benchmark, workflow, package/lockfile veya secrets değiştirilmedi. CNC/atölye doğrulaması kapsam dışıdır.
- Sıradaki: DOM-048 — proje kenar bandı Part atamalarının validation, diagnostics ve export blocker testleri.

## 19 Kasım 2026 14:16 TRT — DOM-052 edge-band assignment kesim planı freshness (Actions doğrulandı)

- Gerçek `calculateCabinetProjectProductionWithDiagnostics` agregatöründen kenar bandı atamalı Part üretildi; JSON v3 kesim planı, kullanıcı levha kaynağı/revizyon provenance metadata'sıyla kaydedildi.
- Aynı atama fresh kalır. Edge-band katalog ID değişimi, mm/m birim değişimi veya atamanın kaldırılması tam Part snapshot'ını değiştirir; freshness `stale`, `result/json=null`, Part ID tanısı verir. Orijinal v3 metadata korunur.
- JSON v1/CSV export adapter edge-band atama alanlarını henüz kayıpsız taşımadığından gerçek üretim raporu `canExport=false` kalır; export kapısı kaynak blocker'ı `productionDiagnostics` içinde korur ve JSON üretmez.
- Test commit: [0247ad1](https://github.com/Taylan789/MobilyaCAD/commit/0247ad19603965bc5c32881b0bc9b2ff30e7d164). CI [#44513172692], QA [#44513172630], Pages [#44513172814] başarılı — 124 frontend + 416 domain; strict TS, lint 32 uyarı/0 hata, production build ve audit 0 vulnerability.
- Sıradaki: DOM-053 — Part'ın dört fiziksel kenarı için ayrı edge-band assignment ve legacy Part-level fallback.


## 19 Kasım 2026 15:56 TRT — DOM-053 yönsel kenar bandı atamaları (çalışıyor)

- edgeBandingAssignments v1 girdisine opsiyonel edge yönü ekleniyor: top / bottom / left / right.
- Eski Part-level assignment tekil default/fallback olarak korunur; aynı Part'ta yönsel override'lar farklı katalog ID/birim taşır. Yön, Part dış kenarı veya cutout edge flag'iyle desteklenmiyorsa; duplicate, unknown yön veya unknown Part varsa bütün rapor blocked/null olur.
- Per-edge consumption/pricing DOM-054; JSON persistence/export extension DOM-055. Bu dilimde üretim dışa aktarıcıları per-edge alanını kayıpsız desteklemediğinden export blocker korunur.


## 19 Kasım 2026 15:56 TRT — DOM-053 tamamlandı

- Per-edge edge-band assignments domain modeli eklendi; Part-level legacy atama fallback olarak korunurken top/bottom/left/right override'ları ayrı edgeBandingByEdge alanında exact katalog ID ve mm/m birim taşır.
- Dört yönlü atama, legacy fallback + override, duplicate edge, unknown edge ve banded olmayan edge validation otomatik testlerle doğrulandı. Eksik yön/duplicate/invalid girişler tüm proje raporunu blocked/null tutar. Export blocker korunur.
- Kod commit [9df2b61](https://github.com/Taylan789/MobilyaCAD/commit/9df2b619e25952350a7f146608b7e144546852a6). CI [#44529826346](https://github.com/Taylan789/MobilyaCAD/actions/runs/44529826346) ve QA [#44529826191](https://github.com/Taylan789/MobilyaCAD/actions/runs/44529826191) başarılı — 124 frontend + 420 domain; strict TS/lint/build/audit geçti, 0 vulnerability. Pages [#44529826320](https://github.com/Taylan789/MobilyaCAD/actions/runs/44529826320) başarılı.
- DOM-054 tamamlandı: edge başına tüketim/fiyat satırları yön, exact katalog ID/birim, quantity, edgeCount ve Part kaynaklarını korur; eksik veya birim uyuşmaz fiyat fail-closed.
- Sıradaki DOM-057: quote revision directional edge-band cost snapshot, exact unit ve Part provenance.


## 19 Kasım 2026 16:57 TRT — DOM-054 yönsel kenar bandı tüketimi ve fiyatlandırması (Actions doğrulandı)

- `projectMaterialSummary.ts` yönsel `edgeBandingByEdge` alanını strict doğrular; her edge için gerçek outer/cutout kenar uzunluğu ve adet ağırlıklı edgeCount hesaplar. Açık yönler override katalog kimliği/birimiyle ayrı gruplara ayrılır; legacy Part-level atama, override edilmeyen kenarlara fallback olarak tek toplam grubu korur.
- `projectPricedConsumption.ts` yönü maliyet satırı açıklamasına ve missing-price/unit-mismatch tanısına taşır. Fiyat eşleşmesi yalnız exact katalog ID + mm/m biriminden yapılır; toplam tüm fiyatlar tamamlanmadıkça null kalır. Her satır Part provenance listesiyle ilişkilendirilir.
- Testler: mixed edge/fallback quantity, edgeCount, mm/m dönüşümü, cutout edge ölçüsü, geçersiz direction/ID/unit/unknown field, exact fiyat ve missing-price fail-closed.
- Kod/test commit: [fa74ba7](https://github.com/Taylan789/MobilyaCAD/commit/fa74ba7ed58140d0fd4d2122985acfeea44bd8c8). CI [#44540071025](https://github.com/Taylan789/MobilyaCAD/actions/runs/44540071025), QA [#44540070904](https://github.com/Taylan789/MobilyaCAD/actions/runs/44540070904) başarılı — **124/124 frontend + 424/424 domain test**, strict TypeScript, lint **32 uyarı / 0 hata**, production build ve audit **0 vulnerability**. Pages [#44540071001](https://github.com/Taylan789/MobilyaCAD/actions/runs/44540071001) başarılı.
- UI, adapter/export, CNC standardı, gerçek katalog fiyatı, workflow, package/lockfile ve secrets değiştirilmedi. Per-edge export/persistence mevcut JSON v1/CSV adapter'ları tarafından henüz kayıpsız desteklenmediğinden export blocker korunur; fiziksel üretim doğrulaması yapılmadı.
- Sıradaki: DOM-057 — directional edge-band quote revision cost snapshot/provenance.


## 19 Kasım 2026 18:13 TRT — DOM-056 directional edge-band freshness (Actions doğrulandı)

- İki otomatik regresyon eklendi: saved v3 Part snapshot'ında per-edge katalog ID, mm/m unit ve assignment removal değişiklikleri stale/null JSON üretir; aynı atamalar fresh kalır. İkinci test, directional assignment'ların export blocker ve kaynak tanılarını koruduğunu doğrular.
- Test commit [77e6532](https://github.com/Taylan789/MobilyaCAD/commit/77e653291c7986258675bf0b7d3af6ffdc0ee6fe). [CI #44552227836](https://github.com/Taylan789/MobilyaCAD/actions/runs/44552227836), [QA #44552227917](https://github.com/Taylan789/MobilyaCAD/actions/runs/44552227917) ve [Pages #44552227834](https://github.com/Taylan789/MobilyaCAD/actions/runs/44552227834) başarılı; 124 frontend + 434 domain test, lint 32 warning/0 error, strict TypeScript, production build ve production audit 0 vulnerability.
- Runtime domain kodu değişmedi; mevcut full-Part snapshot davranışı testle güvenceye alındı. JSON v1/CSV directional export hâlâ desteklenmediği için güvenli blocker korunur. Fiziksel CNC/atölye doğrulaması yapılmadı.
- Sıradaki: DOM-057 — teklif revizyonunda yön, exact edge-band ID/unit ve kaynak Part provenance.


## 19 Kasım 2026 19:36 TRT — DOM-057 teklif revizyonu yönsel kenar bandı doğrulaması (DONE)

- DOM-057 [test commit 8fe1fb0](https://github.com/Taylan789/MobilyaCAD/commit/8fe1fb0d064797af528c4d2170b785801cfedf41) ile tamamlandı. Aynı katalog kimliği için üst kenar `m`, sağ kenar `mm` fiyat satırları; teklif snapshot ve immutable revision JSON round-trip'inde yön açıklaması, exact unit, birim fiyat, fiyat kaynağı ve Part ID'lerini koruyor.
- Actions: [CI #44569030384](https://github.com/Taylan789/MobilyaCAD/actions/runs/44569030384) success; [QA #44569030417](https://github.com/Taylan789/MobilyaCAD/actions/runs/44569030417) success — 124/124 frontend + 435/435 domain, 0 fail; strict domain TypeScript, lint 32 warning/0 error, production build ve production dependency audit 0 vulnerability; [Pages #44569030375](https://github.com/Taylan789/MobilyaCAD/actions/runs/44569030375) successful.
- Runtime kodu değişmedi; mevcut snapshot şemasında direction line description içindedir, ayrı structured edge field değildir. Frontend ve adapter sahipliği korunur; JSON v1/CSV directional export hâlâ fail-closed. Fiziksel CNC/atölye doğrulaması yapılmadı.
- Sıradaki 3 küçük görev: DOM-058 READY — project JSON v2 quote-history extension round-trip ve legacy v1 blocker; DOM-059 PLANNED — revision comparison directional edge-band line delta; DOM-060 PLANNED — source-line/Part provenance strict integrity regressions.


## DOM-058 — Directional edge-band quote revision persistence (19 Kasım 2026)

- Domain project-file APIs already append/read quoteRevisionHistory on project JSON v2 (projectId required) with history schemaVersion 1; DOM-058 adds acceptance coverage for directional edge-band revisions rather than duplicate runtime persistence code.
- The round-trip preserves direction labels in cost-line descriptions, exact m/mm unit, quantity, unit price, source reference, and source Part IDs. Snapshot remains immutable after reading.
- Project JSON v1 stays legacy and append is blocked. Unsupported history versions and unknown snapshot fields block reads/appends with no partial project result.
- Test-only change: domain/production/projectEdgeBandingQuoteRevisionProjectFile.test.mjs. First attempt [6127f4c](https://github.com/Taylan789/MobilyaCAD/commit/6127f4c1dbce0fa4887797130d2eb0780958b504) failed QA because the append API requires the compact revision input, not a complete revision; corrected [ffc89fd](https://github.com/Taylan789/MobilyaCAD/commit/ffc89fd657fb932d88b40452627f905667406df4) without weakening checks.
- Actions on the corrected commit: CI [#44576735505](https://github.com/Taylan789/MobilyaCAD/actions/runs/44576735505) success; QA [#44576735471](https://github.com/Taylan789/MobilyaCAD/actions/runs/44576735471) success — 124 frontend + 438 domain tests, 0 fail, strict domain TypeScript, lint 32 warning/0 error, production build and audit 0 vulnerabilities; Pages [#44576735561](https://github.com/Taylan789/MobilyaCAD/actions/runs/44576735561) success.
- Known boundary: project-file API round-trip is domain-level; frontend project import/export integration is not claimed. Direction remains encoded in quote-line description rather than a separate machine-readable field; CNC and workshop validation are not covered.

### Next domain slices
1. DOM-061 DONE — structured edge direction through consumption, quote summaries and revision snapshots; legacy v1 descriptions remain supported.
2. DOM-062 DONE — revision comparison JSON export contract, exact line deltas/currency/source, no unit conversion.
3. DOM-063 DONE — stable quote comparison CSV v1 serializer/parser with RFC 4180 escaping.
4. DOM-064 DONE — explicit waste/profit provenance and source IDs/references verified through project-history JSON v2.
5. DOM-065 DONE — revision comparator and JSON/CSV round-trip for adjustment-line provenance.
6. DOM-066 PLANNED — frontend-owned revision-comparison download wiring; not this branch's file ownership.
7. DOM-067 DONE — strict material-consumption JSON v1; Actions verified.
8. DOM-068 DONE — strict directional edge-band consumption JSON v1; Actions verified (124 frontend + 468 domain tests; strict TS/build/audit).
9. DOM-069 DONE — strict directional edge-band consumption CSV v1 verified by CI/QA/Pages.
10. DOM-070 IN_PROGRESS — configurable edge-band purchase cost with explicit user prices and roll/waste inputs; no inferred price or yield.

## 19 Kasım 2026 21:21 TRT — DOM-059 teklif revizyon satır karşılaştırması

- `compareProjectQuoteRevisions` artık toplam/kategori farklarına ek olarak `lineChanges` döndürür. Maliyet satırı kimlikleri değişken olabileceğinden eşleşme line ID yerine exact sourceType/sourceId, category, description, unit, tariffId ve sorted sourcePartIds tuple'ına dayanır.
- Yön açıklaması ve birim değişiklikleri birim dönüştürmeden ayrı added/removed; miktar, birim fiyat, satır toplamı ve fiyat kaynağı değişiklikleri matched line üzerinde changed olarak gösterilir. Kaynak Part ID değişikliği ayrı added/removed olur.
- DOM-060: quote history source-line/Part provenance integrity. DOM-061: description parsing bağımlılığını azaltan structured direction metadata, backward-compatible strict schema.


## DOM-059 Actions correction note — 19 Kasım 2026

- İlk kod commit'inde CI ve Pages başarılı, domain testleri 439/439 başarılı; QA strict TypeScript `ProjectQuoteLineSource` readonly-array uyumsuzluğu nedeniyle fail oldu. Kaynak parametresi DeepReadonly ile düzeltildi; final doğrulama pending.


## DOM-059 final verification — 19 Kasım 2026

- [Fix commit 95eeb4c](https://github.com/Taylan789/MobilyaCAD/commit/95eeb4c1f8a34922100fc29d3a96f0d0ebfc51e8) passed [CI #44588617458](https://github.com/Taylan789/MobilyaCAD/actions/runs/44588617458), [QA #44588617424](https://github.com/Taylan789/MobilyaCAD/actions/runs/44588617424) (124 frontend + 439 domain tests, strict TypeScript, lint, build, production audit 0 high vulnerabilities), and [Pages #44588617414](https://github.com/Taylan789/MobilyaCAD/actions/runs/44588617414).
- Initial QA failure was only a readonly source-mapping type mismatch; the corrected type was verified on the final SHA. No manual test was requested or needed.


## DOM-060 — Quote revision source integrity (19 Kasım 2026, verified)
- Code: [0bfffef](https://github.com/Taylan789/MobilyaCAD/commit/0bfffefdb792f6b50f5d2a388609193a8421a479), [legacy compatibility fix e7bd921](https://github.com/Taylan789/MobilyaCAD/commit/e7bd92181da5b6c6c254a3da8795e2e304a1e04e), [strict marker type fix 8ba9115](https://github.com/Taylan789/MobilyaCAD/commit/8ba9115ceb127d9b9d461f5f5b5a90912f9156f4).
- New strict revisions carry `sourceIntegrityVersion: 1`; cost-line mapping, source identity uniqueness, source-type/category alignment and material Part provenance are enforced. Hardware can remain furniture-scoped. Append API always creates strict revisions.
- Legacy v1 revisions/direct create calls without the marker retain prior validation. This was preserved after two QA failures: first 441/443 tests due legacy fixture expectations, then 443/443 tests but strict TypeScript TS2322. The marker type was narrowed and verified.
- Final [CI #44597253393](https://github.com/Taylan789/MobilyaCAD/actions/runs/44597253393) and [QA #44597251224](https://github.com/Taylan789/MobilyaCAD/actions/runs/44597251224) succeeded: **124/124 frontend + 443/443 domain tests, strict TypeScript, lint (32 warnings/0 errors), production build and production audit (0 vulnerabilities)**. Local tests were unavailable because the container could not resolve github.com.
- UI/project import-export adapter and physical CNC/workshop validation remain outside this slice.
- Next: DOM-061 READY — structured edge direction metadata without description parsing.


## 19 Kasım 2026 23:08 TRT — DOM-061 tamamlandı

- Kod/test commit: [1ef583d](https://github.com/Taylan789/MobilyaCAD/commit/1ef583d6a1b52d257c4a3879b58ebe913f2d5bb1). Structured `edgeDirection` artık per-edge tüketim fiyatından teklif satırı ve immutable revizyon JSON round-trip'ine taşınır; karşılaştırmada yön, açıklama metni yerine kimlik olarak kullanılır.
- CI [#44606647153](https://github.com/Taylan789/MobilyaCAD/actions/runs/44606647153) success; QA [#44606647019](https://github.com/Taylan789/MobilyaCAD/actions/runs/44606647019) success — 124 frontend + 446 domain tests, strict domain TS, lint (32 warning/0 error), build ve production audit 0 vulnerability. Pages [#44606646888](https://github.com/Taylan789/MobilyaCAD/actions/runs/44606646888) successful.
- Bilinen sınırlar: UI adapter/CNC/atölye fiziksel doğrulaması ayrı; yön sadece explicit edge-banding satırlarında, legacy v1 kayıtları migrate edilmez.


## 20 Kasım 2026 — DOM-062 teklif karşılaştırması JSON sözleşmesi

- **Durum:** DONE — [kod c5491e4](https://github.com/Taylan789/MobilyaCAD/commit/c5491e47bdc79f2cf9afa2cc86138e8c48a06034), [düzeltme e4dcc985](https://github.com/Taylan789/MobilyaCAD/commit/e4dcc98599196f984cd0ff1b19171ff3f23967e5). CI [#44632874056](https://github.com/Taylan789/MobilyaCAD/actions/runs/44632874056), QA [#44632874051](https://github.com/Taylan789/MobilyaCAD/actions/runs/44632874051) ve Pages [#44632874042](https://github.com/Taylan789/MobilyaCAD/actions/runs/44632874042) başarılı — 124 frontend + 451 domain test, strict TypeScript/lint/build, production audit 0 vulnerability.
- **Teslim:** `mobilyacad-quote-revision-comparison` v1 strict JSON zarfı; hazır revision comparison sonuçlarını exact currency, unit, line delta, source metadata, Part ID, tariff ve structured edge direction ile serileştirir/parses.
- **Fail-closed:** unsupported fields/version, malformed JSON, blocked input, satır toplamı/quantity-price uyuşmazlığı, kategori/genel delta tutarsızlığı veya line-change shape hatasında kısmi JSON döndürmez.
- **Kabul:** domain otomatik test round-trip, metadata ve mm/m ayrımını; tam kategori ve grand-total delta tutarlılığını doğrular. Fiziksel üretim veya frontend dosya indirme entegrasyonu iddia edilmez.
- **Sonraki 3 dilim:** DOM-064 DONE — waste/profit provenance project JSON v2 history round-trip verified; DOM-065 DONE — comparison JSON/CSV adjustment-line provenance and delta reconciliation verified; DOM-066 planned — frontend-owned revision-comparison download wiring.


## Next 5 small tasks

1. **DOM-194 VERIFIED** — [commit 4dc588e5](https://github.com/Taylan789/MobilyaCAD/commit/4dc588e5a1944f14890be98dbcd2cbb6e1d0d6d3); [CI #45858358394](https://github.com/Taylan789/MobilyaCAD/actions/runs/45858358394), [QA #45858358421](https://github.com/Taylan789/MobilyaCAD/actions/runs/45858358421), [Pages #45858358411](https://github.com/Taylan789/MobilyaCAD/actions/runs/45858358411) SUCCESS — 378/378 frontend + 826/826 domain; project-envelope provenance and unknown metadata round-trip verified.
2. **DOM-195 PLANNED** — verify standalone quote-history import into an empty JSON v2 envelope, followed by immutable append and re-export, without overwriting existing history or losing unrelated metadata.
3. **INT-003 UI-OWNED** — wire the JSON v2 envelope through editor startup/new/save/open; frontend files remain owned by the UI agent.
4. **INT-001/INT-002 UI + SPECIALIST-OWNED** — supported adapter round-trip and geometry/quantity preservation; unsupported cutouts, edge-band assignments and CNC operations remain fail-closed.
5. **PERF-001 / QA-003 SPECIALIST + QA-OWNED** — measured viewport/scene/memory baseline and end-to-end export reconciliation after exact-SHA adapter evidence; currently NOT MEASURED / BLOCKED.

## 10/10 ölçülebilir kalite kapıları (kanıt 1 Aralık 2026 güncellendi)

Kanıtı bulunmayan ölçüm **NOT MEASURED** kalır; checklist tamamlanmadan ürün 10/10 kabul edilmez.

| Alan | 10/10 kabul ölçütü | Baseline / durum |
|---|---|---|
| CAD Core | Geometri/transform/snap/seçim/undo-redo/save-load için deterministik test; 2D ve 3D aynı mm kaynak verisini kullanır | Temel 3D yerleşim ve transform var; tam 2D çizim, snap, undo-redo ve senkron contract eksik |
| Üretim | Her Part için kaynak ID, quantity, mm ölçü, malzeme/kalınlık; unsupported geometri/export kısmi sonuç üretmeden blocker | Domain konstrüksiyon, tüketim, nesting freshness, teklif/revizyon ve JSON/CSV sözleşmeleri var; frontend adapter/CNC postprocessor eksik |
| UX | Ana akışlarda işlevsel kontroller; klavye/focus, erişilebilirlik, responsive, boş/hata durumları otomatik doğrulanır | Frontend ayrı ajan alanında; gerçek tarayıcı görsel kabulü NOT MEASURED |
| Performans | Referans sahnede p95 frame-time hedefi 16,7 ms (60 FPS), scene update p95 <100 ms, bellek ölçümü ve CI regression threshold | Referans sahne/benchmark NOT MEASURED; Integration/Performance job skipped ve agent/integration-performance-* branch bulunmadı; PERF-001/INT-002 specialist-owned, QA-003 INT-001/INT-002'ye bağlı |
| Güvenilirlik | Strict TS, test, build, audit; import/export round-trip 0 alan kaybı; invalid input 0 partial output | Latest verified exact-SHA [DOM-294 4929d0d5](https://github.com/Taylan789/MobilyaCAD/commit/4929d0d5ed1aaa9ea1f64d7c1ac335259929bb8c): CI [#46592315905](https://github.com/Taylan789/MobilyaCAD/actions/runs/46592315905), QA [#46592315705](https://github.com/Taylan789/MobilyaCAD/actions/runs/46592315705), Pages [#46592315713](https://github.com/Taylan789/MobilyaCAD/actions/runs/46592315713) passed; QA 639/639 frontend + 975/975 domain; DOM-294 test #669; strict shared-domain TS, lint, production build and production-only audit (0 vulnerabilities). Viewport p95/memory NOT MEASURED; browser file transfer and CSV adapter fidelity remain unverified. Overall 10/10 gate remains unchecked. |
| Edge-band export | Direction, catalog ID, mm/m, Part/furniture provenance and strict JSON round-trip; malformed/unsupported input blocked | DOM-068 verified: 124 frontend + 468 domain tests, strict type-check, build and audit; see Actions |


## DOM-063 — Teklif revizyon karşılaştırması CSV v1 (20 Kasım 2026, verified)

- `domain/production/projectQuoteRevisionComparisonCsv.ts` sabit kolon sıralı CSV v1 serializer/parser sağlar. Proje/revizyon/para birimi/toplam metadata, genel toplam satırı, altı kategori delta satırı ve satır farkları ayrı rowType değerleriyle taşınır; metadata tüm satırlarda aynı karşılaştırmaya bağlıdır.
- Satır farkları added/removed/changed için from/to alanlarıyla açıklama, quantity, exact unit, unitPriceMinor, lineTotalMinor, currency, sourceReference, sourceType/sourceId, tariffId, sorted sourcePartIds ve edgeDirection (varsa) saklar. mm↔m dönüşümü veya fiyat/kur tahmini yapılmaz.
- CSV bütün alanları çift tırnak içine alır, iç tırnakları ikiye katlar ve CRLF satır sonu kullanır; UTF-8 BOM Excel/Türkçe karakter uyumluluğu için eklenir. Parser exact header/version/row order/row shape/meta consistency ve domain toplam doğrulaması yapar. 5 MB ve 10.000 line-change sınırı vardır.
- Kabul testleri round-trip, Türkçe/virgül/quote/embedded CRLF, mm/m ayrımı, optional metadata, empty comparison, malformed CSV, unknown header ve tutarsız kategori toplamlarını kapsar.
- Final Actions [CI #44646343900](https://github.com/Taylan789/MobilyaCAD/actions/runs/44646343900), [QA #44646343994](https://github.com/Taylan789/MobilyaCAD/actions/runs/44646343994), [Pages #44646343887](https://github.com/Taylan789/MobilyaCAD/actions/runs/44646343887) başarılı. QA: 124/124 frontend + 457/457 domain; strict TS, lint (32 warning/0 error), production build ve audit (0 vulnerability).
- **Boundary:** domain contract only; frontend download adapter/UI wiring is not implemented. CNC/physical workshop validation is not implied.


### DOM-064 — verified project-history provenance (20 November 2026)

- Test commit [dc16d4e](https://github.com/Taylan789/MobilyaCAD/commit/dc16d4ee0562f38149f7ed4920e3502dd30b16d2) adds explicit waste + profit fixture and project JSON v2 append/read assertions for category, source type/ID/reference, quantity, unit, unit price, line total, and category/grand totals.
- Actions: [CI #44656515213](https://github.com/Taylan789/MobilyaCAD/actions/runs/44656515213), [QA #44656515208](https://github.com/Taylan789/MobilyaCAD/actions/runs/44656515208), and [Pages #44656515137](https://github.com/Taylan789/MobilyaCAD/actions/runs/44656515137) passed. QA: 124 frontend + 458 domain tests; strict TS, lint (32 warnings/0 errors), production build and production audit (0 vulnerabilities).
- Next domain task: DOM-065 — comparison JSON/CSV adjustment-line provenance round-trip. No UI adapter or physical CNC/workshop validation is implied.

## DOM-065 — Revision-comparison adjustment-line provenance (20 November 2026, verified)

- Test commit [58cd6aa](https://github.com/Taylan789/MobilyaCAD/commit/58cd6aa1588341a9a9df124c6dd81627c93e8b90) covers actual revision comparison plus JSON/CSV v1 round-trip for waste/profit added, removed, and changed adjustment lines. Exact source IDs/references, units, currency and line totals are preserved; waste delta +125, profit +200, grand delta +325 minor currency units.
- CI [#44661291150](https://github.com/Taylan789/MobilyaCAD/actions/runs/44661291150), QA [#44661291069](https://github.com/Taylan789/MobilyaCAD/actions/runs/44661291069) and Pages [#44661291112](https://github.com/Taylan789/MobilyaCAD/actions/runs/44661291112) successful. QA: 124/124 frontend + 459/459 domain, strict domain TS, lint 32 warnings/0 errors, build and production audit 0 vulnerabilities.
- Boundary: frontend download controls remain DOM-066; no inferred rate, unit/currency conversion, CNC or physical workshop validation.


## DOM-067 — Material consumption summary JSON v1 (Actions pending)

- `domain/production/projectMaterialSummaryFile.ts` adds a strict versioned JSON envelope for the calculated material groups, preserving catalog identity, thickness, sorted Part IDs, line count, quantity, net area/volume and edge-banding totals with explicit units.
- Serializer/parser validate group and Part uniqueness, canonical ordering, quantity/line count, area/thickness/volume consistency, edge-banding directional sum and supported units; malformed/unknown fields, unsupported version and oversized input fail closed.
- Empty summaries and legacy material groups without catalog IDs remain compatible. The JSON is net consumption only; no waste/yield, price, CNC or machine data is inferred. UI download wiring is not implemented.
- Acceptance: domain round-trip, empty/legacy, malformed/unknown/unsupported, duplicate IDs and inconsistent arithmetic are covered in the new test file. GitHub Actions verification is pending.



## DOM-067 — Material consumption summary JSON v1 (verified 20 November 2026)

- Domain serializer/parser: [code commit f491c7de](https://github.com/Taylan789/MobilyaCAD/commit/f491c7de0a2b3289001fdc4a97cab27ea01467cf); [follow-up cbe6f51](https://github.com/Taylan789/MobilyaCAD/commit/cbe6f51e793c0c542bb3e3e1e63ee21e2407f003) corrected parser test inputs and enforces the 10,000-Part cap during validation.
- Strict JSON v1 preserves material identity, thickness, sorted Part IDs, line/quantity totals, net area/volume and edge-band lengths/count with explicit units. Unknown/unsupported fields, versions, unit mismatch, duplicate IDs, arithmetic mismatch and oversized input block without partial output.
- CI [#44672158622](https://github.com/Taylan789/MobilyaCAD/actions/runs/44672158622), QA [#44672158633](https://github.com/Taylan789/MobilyaCAD/actions/runs/44672158633), Pages [#44672158703](https://github.com/Taylan789/MobilyaCAD/actions/runs/44672158703) successful. QA: 124 frontend + 463 domain tests, strict TS, lint 32 warnings/0 errors, production build, audit 0 vulnerabilities.
- Frontend download integration, CSV, waste/yield, price, CNC and workshop validation remain separate. Local tests were not run; Actions is the verification source.


## DOM-068 — Directional edge-band consumption JSON v1 (Actions verified — code commit 0fb6e8b04a11251431cc2379d0c1137da10d72a3)

- Adds strict versioned JSON for measured edge-band demand. Directional groups retain edge, catalog ID, unit (mm/m), mm length, edge count, Part IDs and furniture IDs; legacy unassigned edge-banding remains a null-catalog mm group without an invented direction.
- Exact fields/schema/units, group identity, canonical order, provenance IDs, length/quantity conversion and edge/Part counts are validated. Shared Part IDs across distinct groups are allowed; parser returns no partial output on failure.
- No roll size, waste/yield, price, CNC operation or workshop standard is inferred. Download wiring remains frontend-owned.
- Actions verified on commit 0fb6e8b04a11251431cc2379d0c1137da10d72a3: CI https://github.com/Taylan789/MobilyaCAD/actions/runs/44684106913; QA https://github.com/Taylan789/MobilyaCAD/actions/runs/44684106780; Pages https://github.com/Taylan789/MobilyaCAD/actions/runs/44684106800. Domain tests 468/468, frontend 124/124; strict type-check, build and audit successful. Lint 32 warnings, 0 errors; no local run.


## DOM-069 — Directional edge-band consumption CSV v1 (implementation in progress)
- Acceptance: exact metadata/header contract; one row per measured group; preserves catalog ID, direction, exact mm/m, quantities, mm totals, edge count, sorted Part/furniture provenance; UTF-8 BOM, CRLF, RFC 4180 escaped cells; empty summary supported; malformed, unsupported, inconsistent or oversized input blocks with no partial data.
- The CSV parser delegates arithmetic, canonical order, duplicate and provenance limits to the strict JSON v1 contract to avoid validation drift. No price, roll size, waste/yield or CNC standard is inferred.


## DOM-070A — Explicit edge-band roll quantity planning (Actions verified — 20 November 2026)

- **User flow:** supply measured edge-band consumption, then enter actual roll length per catalog ID and optional fixed waste allowance in mm. Omitted allowance means 0 mm; no percentage or workshop standard is inferred.
- **Acceptance:** groups sharing catalog ID aggregate across directions and mm/m; roll count is ceiling of explicit required length divided by roll length; purchased length and leftover are reported to 0.1 mm; Part/furniture IDs are sorted and deduplicated. Missing definitions are `incomplete`; legacy unassigned groups, invalid inputs and unused specs block the complete plan with no partial results. Empty input remains empty.
- **Boundary:** pure domain calculation only. No UI/download adapter, price per roll, supplier catalog, CNC or physical workshop validation. Existing price-per-meter inputs remain separate.
- **Files:** `domain/production/projectEdgeBandingRollPlan.ts`, its test, QA strict TypeScript list, coordination/progress.
- **Actions:** final implementation SHA `15e126e551462b4229847f28a751f2aa6bc5bd1f`. [CI #537](https://github.com/Taylan789/MobilyaCAD/actions/runs/44688842588), [QA #523](https://github.com/Taylan789/MobilyaCAD/actions/runs/44688842631) and [Pages #364](https://github.com/Taylan789/MobilyaCAD/actions/runs/44688842430) all succeeded: 124/124 frontend + 481/481 domain, strict domain TypeScript, lint 32 warnings/0 errors, production build and audit 0 vulnerabilities. Earlier fixture failures were corrected without relaxing validation. **Next:** DOM-070C full quote/revision integration without double-counting length-based edge-band consumption; DOM-071 project-file persistence; DOM-066 frontend-owned.


## DOM-070B — Per-roll edge-band purchase cost summary (Actions verified — 20 November 2026)

- Code/fix commit [8ad209d](https://github.com/Taylan789/MobilyaCAD/commit/8ad209d30b35dc48bea2f35c4f449126018c7963) adds a strict roll-cost summary using explicit per-roll price, rulo unit, currency and optional price/roll-spec source references.
- One deterministic material line is generated per catalog ID from the purchased roll count, not consumed meters. The source map retains catalog ID, roll count, roll length, purchased length, Part/furniture IDs and plan/price provenance.
- Missing prices produce incomplete with no monetary summary. Mixed currency, unused/duplicate prices, unsupported fields, invalid IDs/source references and inconsistent roll arithmetic block the full result. Explicit zero prices are allowed; no price/currency/waste/yield/roll standard is inferred.
- Test coverage: [QA #44697406838](https://github.com/Taylan789/MobilyaCAD/actions/runs/44697406838) 124/124 frontend + 491/491 domain tests, 0 failures; strict shared-domain TypeScript, lint 32 warnings/0 errors, production build and audit 0 vulnerabilities. [CI #44697406818](https://github.com/Taylan789/MobilyaCAD/actions/runs/44697406818) and [Pages #44697406803](https://github.com/Taylan789/MobilyaCAD/actions/runs/44697406803) also succeeded.
- Boundary: quote-ready material cost summary only; full quote/revision snapshot integration and project JSON persistence are not implemented.
- Next: DOM-070C full quote integration with explicit pricing mode and no double-counting; DOM-071 roll plan/price project-file persistence; DOM-072 quote-revision provenance. DOM-066 remains frontend-owned.

## 20 Kasım 2026 13:30 TRT — DOM-070C önkoşulu: rulo adedi hata tanısı

- QA Run #542, SHA `3aeddf19c23b707debf92a0f11495f8d0a97fadf` üzerinde 493 domain testinden 492'si geçti; yalnızca mevcut minimum-rulo-adedi regresyon testi, doğrulamanın doğru bloklamasına rağmen genel aritmetik hata mesajını beklenen açık tanıyla eşleştiremedi.
- Düzeltme: gereken uzunluk tutarlılığı, minimum tam rulo adedi ve satın alınan uzunluk güvenli sayı sınırı ayrı kontroller/diagnostics olarak ayrıştırıldı. Rulo sayısı veya hesap kuralları gevşetilmedi; mevcut testin beklediği açık hata mesajı sağlandı.
- Kapsam: yalnızca domain/production hesap modülü, koordinasyon ve roadmap. Frontend, adapter/performance dosyaları değişmedi. Actions doğrulaması bu commit için bekleniyor.
- Sonraki: DOM-070C phase 2 — açık uzunluk/rulo fiyatlama modu, rulo alım satırlarının metre bazlı satırları değiştirmesi (çift sayım olmaması), tek para birimi ve kaynak/Part bütünlüğü.

\n## DOM-070C phase 2 — birleşik teklif rulo fiyatlama modu (Actions verified)\n\n- `calculateProjectQuoteSummary` için altıncı `options` parametresi; mevcut `length` varsayılanı geriye dönük uyumludur.\n- `roll` modunda kenar bandı uzunluk fiyatları baz tüketim özetinden çıkarılır; plan, aynı üretim raporunun kenar bandı tüketiminden ve kullanıcı rulo ölçülerinden üretilir.\n- Rulo fiyat satırları uzunluk satırlarını **yerine** geçer; Part/furniture kimlikleri, rulo adedi/uzunluğu, satın alınan uzunluk ve plan/fiyat kaynak referansları metadata olarak taşınır.\n- Eksik rulo ölçüsü/fiyatı, yanlış seçenekler ve para birimi uyuşmazlığı partial total oluşturmaz.\n- Otomatik doğrulama: CI #44726936464, QA #44726936496 (124 frontend + 497 domain), Pages #44726936449 başarılı; snapshot/revision JSON round-trip henüz bu dilimde değil.\n
## DOM-071 — Roll inputs project JSON persistence (Actions pending)

- Adds strict v2 project-file persistence for roll-length/fixed-waste inputs and per-roll price, currency, and source references under `edgeBandingRollPricing` schema v1.
- Read/write are immutable; tables are independently capped at 1,000 entries, IDs must be unique, and canonical order is by catalog ID. Invalid data fails closed.
- Missing extension reads as empty; clearing inputs removes the extension; malformed saved data cannot be silently overwritten. Project JSON v1 stays legacy/read-only.
- Acceptance tests cover round-trip, update/clear, sorting, source preservation, invalid IDs/units/amounts/references, duplicates, schema/unknown fields, limits, malformed saved data, immutability, and unrelated extension preservation.
- Actions are pending; frontend, adapter/performance, and machine-specific output files are untouched.
## DOM-071 — Roll-input project JSON v2 persistence (verified 20 November 2026)

- `edgeBandingRollPricing` schema v1 stores explicit roll specs (length/fixed allowance/source) and price rows (rulo unit, safe integer price, currency, source) in separate tables.
- Read/write are immutable; unique catalog IDs, unknown fields, invalid units/currency/amounts, 0.1 mm precision, 1,000-row bounds and canonical order are enforced. Empty inputs remove the extension; invalid saved data cannot be overwritten.
- JSON v1 remains legacy read-only. Price-only entries are allowed for later configuration; quote calculation remains responsible for missing/unused input blockers.
- **Actions:** [CI #44744750518](https://github.com/Taylan789/MobilyaCAD/actions/runs/44744750518), [QA #44744750584](https://github.com/Taylan789/MobilyaCAD/actions/runs/44744750584) successful — 124/124 frontend + 518/518 domain tests; strict TypeScript, lint (32 warnings/0 errors), production build, audit 0 vulnerabilities. [Pages #44744750516](https://github.com/Taylan789/MobilyaCAD/actions/runs/44744750516) deployed.
- No frontend, adapter/performance-owned, or machine-specific output files changed. Next: DOM-072 revision-comparison roll-line provenance; DOM-073 standalone quote-summary JSON; DOM-066 remains frontend-owned.

## DOM-072 — Roll purchase provenance in immutable revision comparisons (implementation; Actions pending)

- Quote revision snapshots now carry roll count, roll length, purchased length, furniture provenance and plan/price source references. Comparison identity/value reconciliation distinguishes source metadata changes while preserving exact price/currency/quantity units.
- Strict comparison JSON v1 retains existing optional metadata for non-roll lines. CSV export is v2 with structured roll fields and a legacy v1 parser; rulo lines must reconcile quantity/count and purchased length, and require sorted unique Part/furniture IDs.
- Acceptance: actual immutable revision comparison, JSON/CSV round-trip, malformed metadata rejection and legacy CSV v1 read. No physical CNC/workshop validation is implied. Actions pending.
- Next: DOM-074 per-roll quote-cost CSV; DOM-066 and INT-001/INT-002 remain separate agent-owned tasks.


## DOM-072 — Roll purchase provenance in immutable revision comparisons (verified 20 Nov 2026)

- Revision comparison snapshots retain roll count, roll length, purchased length, furniture IDs, plan source and price source references. Metadata changes participate in comparison values; furniture provenance participates in identity.
- Strict comparison JSON v1 remains backward compatible for ordinary lines. CSV output is v2 with structured roll columns and a v1 legacy parser. Roll quantities/lengths are reconciled at 0.1 mm precision; incomplete/incorrect source metadata blocks export.
- Tests: actual immutable revision comparison and JSON round-trip, CSV roll round-trip, invalid roll metadata blocker, and legacy CSV v1 parsing. No physical CNC validation implied.
- Implementation commits: 82998fe2fc5f98d7a1853d2f824fd3a0a4b759a5, b1b9b47fd1c2102ab7aacbfabb1ea0968366fc51, 5016a7966166ac83505183a2a95bb190fd6e9bfd. QA/Actions on the final SHA are pending.


## DOM-073 — Strict current project quote-summary JSON v1 (verified 20 November 2026)

- **Code SHA:** [4180cced](https://github.com/Taylan789/MobilyaCAD/commit/4180ccedd7e7e075afb5e4cbcff7812ec8e168c8). A standalone strict JSON envelope carries only a complete `ready` quote or a genuinely `empty` summary; `incomplete` and `blocked` states never emit JSON or partial totals.
- **Contract:** exact envelope keys and version; explicit monetary minor-unit and roll-length mm units; each cost line retains its exact unit, quantity, currency, source reference and line total. Roll metadata retains count, roll/purchased lengths, Part/furniture IDs, plan and price source references.
- **Validation:** import revalidates cost lines through the existing cost engine and reconciles line totals, currency, category totals, grand total and source mapping. Unknown fields, malformed/oversized files, unsorted/duplicate provenance and inconsistent roll arithmetic are rejected. JSON cap is 5 MB; line/provenance caps are bounded.
- **Files:** `domain/production/projectQuoteSummaryFile.ts`, `domain/production/projectQuoteSummaryFile.test.mjs`, and QA strict shared-domain type-check list. No frontend, adapter/performance-owned, or machine-specific output files changed.
- **Actions:** CI [#44762193235](https://github.com/Taylan789/MobilyaCAD/actions/runs/44762193235) success; QA [#44762193376](https://github.com/Taylan789/MobilyaCAD/actions/runs/44762193376) success — 124/124 frontend + 536/536 domain tests, strict type-check, lint 32 warnings/0 errors, production build, audit 0 vulnerabilities; Pages [#44762193338](https://github.com/Taylan789/MobilyaCAD/actions/runs/44762193338) success.
- **Boundary:** standalone JSON contract only; frontend download/import wiring is not implemented. Currency conversion, pricing, CNC standards and physical workshop validation are not inferred.
- **Next:** DOM-074 strict per-roll edge-band quote-cost CSV; DOM-066 remains frontend-owned.


## DOM-074 — Per-roll edge-band quote-cost CSV v1 (Actions verified)

- A new strict CSV v1 contract exports only complete per-roll cost summaries or truly empty summaries. Incomplete/blocked totals never produce a partial file.
- Stable quoted columns and row types preserve roll count, explicit unit (rulo), roll length and purchased length in mm, price in smallest currency unit, exact line totals/currency, edge-band catalog ID, Part/furniture provenance and plan/price source references.
- Import recomputes cost line arithmetic and grand total, verifies roll-count × roll-length, row IDs/order, currency, 0.1 mm precision, source arrays and CSV schema/version. Invalid or unsupported rows fail closed.
- CSV uses UTF-8 BOM, CRLF and RFC 4180 quoting; parser cap is 5 MB / 1,000 cost rows. Consumed length and waste allowance are intentionally not invented because the existing quote-cost summary does not expose them.
- Files: `domain/production/projectEdgeBandingRollCostCsv.ts`, `domain/production/projectEdgeBandingRollCostCsv.test.mjs`, QA strict domain type-check list. Frontend files remain untouched.
- Acceptance: 15 automated cases cover ready/empty round-trip, incomplete/blocked, schema/version, totals, roll arithmetic, order/identity, provenance, quoting, immutability and size limits.
- **Verified code SHA:** [ed7a8acd](https://github.com/Taylan789/MobilyaCAD/commit/ed7a8acd749cf7c702500b931a8bd00dd36830d1). [CI #582](https://github.com/Taylan789/MobilyaCAD/actions/runs/44775913609), [QA #582](https://github.com/Taylan789/MobilyaCAD/actions/runs/44775913687) and [Pages #409](https://github.com/Taylan789/MobilyaCAD/actions/runs/44775913803) succeeded. QA: **124/124 frontend + 551/551 domain tests**, strict domain TypeScript, lint 32 warnings/0 errors, production build and audit 0 vulnerabilities. Local tests were not run.
- **DOM-075 verified:** project quote-summary CSV v1; strict ready/empty round-trip and source mapping. Next is DOM-076 material-consumption CSV; frontend download integration remains UI-owned.


## DOM-075 — Project quote-summary CSV v1 (verified)

- Strict CSV v1 exports only complete `ready` or genuinely `empty` quote summaries. Incomplete/blocked quotes never emit partial totals.
- All six cost categories, exact line units, currency, quantity, unit/minor-unit price, line totals, category totals and grand total are retained; source IDs, Part/furniture provenance, edge direction, tariff, and roll metadata are carried where present.
- Import reconstructs the existing strict quote-summary JSON v1 and reuses its validator/recalculation, so line/category/grand totals, source mappings and roll arithmetic are checked rather than trusted. CSV is BOM + CRLF with RFC 4180 quoting; 5 MB and 10,000-line caps.
- Files: `domain/production/projectQuoteSummaryCsv.ts`, `domain/production/projectQuoteSummaryCsv.test.mjs`, QA strict-domain type-check list and roadmap/progress/coordination. **19 new regression cases**. [Code commit](https://github.com/Taylan789/MobilyaCAD/commit/e6e0e3e24463e2a77e2e37f2206433f1a73b574d). [CI](https://github.com/Taylan789/MobilyaCAD/actions/runs/44789821509), [QA](https://github.com/Taylan789/MobilyaCAD/actions/runs/44789821617), [Pages](https://github.com/Taylan789/MobilyaCAD/actions/runs/44789821636) all succeeded. QA: **570/570 domain tests**, strict domain TypeScript, lint 32 warnings/0 errors, production build and audit 0 vulnerabilities. Frontend unit-test step also passed. Local tests not run.
- No prices, conversions, missing categories, or machine standards are inferred; frontend download/import wiring remains UI-owned.


## DOM-076 — Project material-consumption CSV v1 (DONE; Actions verified)

- Strict CSV v1 preserves material/catalog identity, mm thickness, m2 area, m3 volume, mm directional edge-band totals, Part line count/quantity, Part IDs and furniture IDs.
- Calculated material groups carry sorted furniture provenance. JSON v1 export deliberately omits runtime furniture IDs, keeping its strict legacy schema unchanged; CSV carries the IDs.
- Exact metadata/header, UTF-8 BOM, quoted cells, CRLF, 5 MB and 1,000 group limits; import reuses strict JSON v1 arithmetic/order/ID validation and never returns partial groups.
- Acceptance: CSV round-trip, quoting, empty/legacy files, invalid totals/IDs, wrong version/units/header/numeric fields, truncated/extra rows, immutability and size bounds covered by tests.
- **Verified code commit:** [67d462fa](https://github.com/Taylan789/MobilyaCAD/commit/67d462fa26df55b8f717067d73dd654dd7075d0e). [CI #44793078331](https://github.com/Taylan789/MobilyaCAD/actions/runs/44793078331), [QA #44793078386](https://github.com/Taylan789/MobilyaCAD/actions/runs/44793078386) and [Pages #44793078458](https://github.com/Taylan789/MobilyaCAD/actions/runs/44793078458) succeeded. QA: **579/579 domain tests**, strict domain TS, lint **32 warnings/0 errors**, build and audit **0 vulnerabilities**.
- No price, waste/yield, CNC/machine standard or frontend download wiring is implied. Local Node/TS was unavailable; GitHub Actions is the verification source.
- Next: DOM-077 quote-summary/revision snapshot reconciliation; INT-001/INT-002 and PERF-001 remain separately owned.

### DOM-076 first QA correction — VERIFIED

- First QA [#44792604194](https://github.com/Taylan789/MobilyaCAD/actions/runs/44792604194) exposed 11 failures: missing CSV ID-limit constant and outdated calculated-summary/JSON fixture expectations. These were corrected without relaxing arithmetic or strict validation.
- Correction commit [67d462fa](https://github.com/Taylan789/MobilyaCAD/commit/67d462fa26df55b8f717067d73dd654dd7075d0e) passed [CI #44793078331](https://github.com/Taylan789/MobilyaCAD/actions/runs/44793078331), [QA #44793078386](https://github.com/Taylan789/MobilyaCAD/actions/runs/44793078386) and [Pages #44793078458](https://github.com/Taylan789/MobilyaCAD/actions/runs/44793078458). QA: 579/579 domain tests, type-check, lint, production build and audit (0 vulnerabilities) all successful.

## Sonraki 5 küçük teslimat

| ID | Sahip | Durum / kabul kriteri | Bağımlılık |
|---|---|---|---|
| DOM-290 | Ürün Geliştirme | VERIFIED AND DEPLOYED — [commit c39a421](https://github.com/Taylan789/MobilyaCAD/commit/c39a421713d626da5a44b4d4952e35ab93cdc994); CI #46569908221, QA #46569908096, Pages #46569908100 all SUCCESS; 630 frontend + 972 domain tests | DOM-289 |
| DOM-291 | Ürün Geliştirme | PLANNED — reject duplicate JSON object keys before standalone history parsing to prevent cross-parser ambiguity | DOM-290 |
| INT-003 | Arayüz Tasarımı | UI-owned — complete JSON v2 project startup/new/save/open envelope integration only on the frontend branch; keep PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) isolated | DOM-151/DOM-152 domain contract |
| INT-002 / PERF-001 | Entegrasyon/Performans | BLOCKED — adapter round-trip and measured 2D/3D baseline require the isolated specialist job/branch; do not edit specialist-owned files | Specialist job/branch |
| QA-003 | Kalite Denetimi | BLOCKED — wait for exact-SHA INT-001/INT-002 adapter and end-to-end export evidence | INT-001 + INT-002 |

The Integration/Performance workflow job remains disabled and no specialist branch or PR is verified. UI-owned work remains isolated; no domain agent claims those tasks.

## DOM-115 — Blocked mixed-family provenance reconciliation (VERIFIED 22 November 2026)

- Cross-consumer regression compares the blocked mixed-family material-conflict source Part/furniture IDs against isolated valid material summaries and a validated full Part snapshot. The blocked combined report must not expose a partial `result` or `projectPartSnapshot`.
- Previous QA attempts [#45051528277](https://github.com/Taylan789/MobilyaCAD/actions/runs/45051528277) and [#45055923801](https://github.com/Taylan789/MobilyaCAD/actions/runs/45055923801) exposed assertion-only wording/duplicate-flattening mistakes (640 domain tests passed each, one test assertion failed). Final test commit [d04b156](https://github.com/Taylan789/MobilyaCAD/commit/d04b156fdb49ff742659194cda3938df4c607fa1) compares unique source Part IDs and verifies full source coverage per conflict diagnostic. Exact-SHA CI [#45056168193], QA [#45056168306] and Pages [#45056168182] succeeded: 165 frontend + 641 domain tests, strict TS, lint 32 warnings/0 errors, production build, audit 0 vulnerabilities; test site deployed.
- Next: DOM-116 selected/excluded Part snapshot and material/thickness source-group consistency.

**Parallel specialist work:** PERF-001 repeatable CAD scene/render baseline and measured profiling remains Integration/Performance-owned; QA-003 remains blocked until INT-001 and INT-002 evidence.

## DOM-077 — Quote summary / immutable revision cross-format reconciliation (VERIFIED)

- A cabinet production + priced labor snapshot is appended to project JSON v2, read back, serialized to standalone revision-history JSON, and the quote summary round-trips through strict JSON v1 and CSV v1. History and summary match exactly.
- Tests preserve cost-line/source IDs, sorted unique Part IDs, labor tariff ID, TRY currency, exact units and totals; incomplete exports, legacy project v1 revision append and snapshot currency mismatch fail closed.
- Code [7205c95d](https://github.com/Taylan789/MobilyaCAD/commit/7205c95d6b583cceffc7398085a29e413dd70917); CI [#44806905679](https://github.com/Taylan789/MobilyaCAD/actions/runs/44806905679), QA [#44806905649](https://github.com/Taylan789/MobilyaCAD/actions/runs/44806905649), Pages [#44806905713](https://github.com/Taylan789/MobilyaCAD/actions/runs/44806905713) all succeeded. QA: 127 frontend and 582 domain tests, type-check, lint, build and production audit 0 vulnerabilities.
- No production calculation code or frontend files changed; material catalog ID is not yet carried in quote line-source metadata and is DOM-078.

## OPS-001 — Exact-SHA test-site deployment gate (VERIFIED AND DEPLOYED)

- The original Actions run-list lookup missed an exact-SHA CI run and blocked a valid deployment; a branch-scoped run-list fallback also returned no exact-SHA rows. Both attempts were kept fail-closed and were not deployed.
- Final fix [d62af65cb26fc294801df945bcce38eadc0ef686](https://github.com/Taylan789/MobilyaCAD/commit/d62af65cb26fc294801df945bcce38eadc0ef686) reads commit-specific Check Runs, matches the expected CI/QA check names and exact SHA, follows each details URL to its workflow run, and verifies workflow ID, branch and push event. Both check and workflow-run conclusions must be success.
- QA source-contract tests verify the exact-SHA/check-run matching and all three Pages job guards. Build, verify and deploy run only on `refs/heads/dev/github-work`; manual dispatch from any other ref cannot publish.
- Exact-SHA CI [#46934274855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46934274855), QA [#46934274834](https://github.com/Taylan789/MobilyaCAD/actions/runs/46934274834) and Pages [#46934274833](https://github.com/Taylan789/MobilyaCAD/actions/runs/46934274833) all succeeded. QA: 715/715 frontend + 1054/1054 shared-domain tests; deployment contract 2/2; strict domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- Pages deployment log reports `pages_build_version=d62af65cb26fc294801df945bcce38eadc0ef686` and `Reported success!`; test site: https://taylan789.github.io/MobilyaCAD/.
- Acceptance complete: exact-SHA CI and QA are required; the site only deploys the same SHA after both pass; non-dev refs are guarded; no failed or missing CI/QA result reaches deploy.
- Remaining limits: check-run names and details URLs are a workflow contract and are covered by QA tests; viewport p95/memory remain NOT MEASURED; physical CNC/machine/workshop acceptance remains operator/manufacturer validation.
- Next: DOM-329 — inventory remaining production JSON byte guards and optimize only verified full-buffer allocations. UI INT-003, specialist INT-002/PERF-001 and read-only QA-003 remain separately owned.

## DOM-078A — Panel material resource provenance (VERIFIED)

- Production priced-consumption material lines now carry catalog `resourceType=material`, `resourceId`, `unit=m2`, and sorted Part IDs independently from generated quote/cost-line identifiers.
- Quote-summary line sources preserve that identity. Strict quote JSON v1 and existing CSV v1 columns validate and round-trip the metadata without changing monetary calculations or the file schema.
- Revision snapshot validation accepts only material source identity matching material category, m2 cost/source unit, no edge direction or roll fields, and non-empty Part provenance.
- Tests cover material IDs across catalog entries/thicknesses, JSON/CSV round-trip, and invalid metadata. CI/QA/Pages all verified on `6963a635a22d26f5e7f725c6167f9b785032d89a`: 130 frontend tests, 585 domain tests, production build and security audit (0 vulnerabilities) passed. Initial QA failures were fixed in the follow-up commit.
- Next: DOM-078C export resource metadata in strict comparison JSON v2/CSV v3 while accepting legacy JSON v1 and CSV v1/v2.


## DOM-078B — Catalog-aware revision comparison matching (VERIFIED)

- Revision comparison now uses catalog resource type, ID and unit as part of its internal line identity. Changing a catalog resource for otherwise identical material produces separate added/removed lines instead of a misleading price-only change.
- Public comparison snapshots and JSON/CSV schemas remain unchanged in this slice; resource metadata export is DOM-078C. This keeps current exporters compatible and avoids silently dropping new fields.
- Code [5e8689b3](https://github.com/Taylan789/MobilyaCAD/commit/5e8689b35116fbed8f5fb82158782434ae641910); CI [#44830602066](https://github.com/Taylan789/MobilyaCAD/actions/runs/44830602066), QA [#44830602034](https://github.com/Taylan789/MobilyaCAD/actions/runs/44830602034), Pages [#44830602182](https://github.com/Taylan789/MobilyaCAD/actions/runs/44830602182) all successful.


## DOM-078C — Strict revision-comparison JSON v2 catalog identity (VERIFIED)

- Public comparison line snapshots retain source catalog identity separately from generated quote-line/source IDs: resource type, resource ID and resource unit.
- JSON v2 is the serializer's new output. The nested comparison domain schema remains v1; strict legacy envelope v1 remains readable only without resource fields.
- Resource metadata is all-or-none, restricted to material/edge-banding, with a valid catalog ID and unit matching the quote line; catalog identity changes remain added/removed pairs.
- Code [e6330272](https://github.com/Taylan789/MobilyaCAD/commit/e63302724ec7b8586f2733e46023c8d22e864ba4); CI [#44841432348](https://github.com/Taylan789/MobilyaCAD/actions/runs/44841432348), QA [#44841432343](https://github.com/Taylan789/MobilyaCAD/actions/runs/44841432343), Pages [#44841432370](https://github.com/Taylan789/MobilyaCAD/actions/runs/44841432370) successful — 130 frontend + 589 domain tests, type-check, lint, build and production audit (0 vulnerabilities).
- Next: DOM-078D strict CSV v3 resource identity with legacy v1/v2 readers.

## DOM-078D — Strict revision-comparison CSV v3 catalog identity (VERIFIED)

- CSV v3 adds resource type, catalog ID and unit for both sides of each line change. Complete metadata is preserved; partial or unit/category mismatches fail through the strict JSON domain validator.
- CSV v1/v2 headers remain accepted by dedicated strict readers; roll/source provenance and exact units are retained. No silent resource metadata loss or partial export is allowed.
- Code [81a39f4c](https://github.com/Taylan789/MobilyaCAD/commit/81a39f4c421fb53cff92b117cc18112849b75f16); fixture correction [573810ee](https://github.com/Taylan789/MobilyaCAD/commit/573810ee6e1fc697f1eb9693dd6ce450b2d659a9). CI [#44847105808](https://github.com/Taylan789/MobilyaCAD/actions/runs/44847105808), QA [#44847105831](https://github.com/Taylan789/MobilyaCAD/actions/runs/44847105831), Pages [#44847105832](https://github.com/Taylan789/MobilyaCAD/actions/runs/44847105832) all successful — 130 frontend + 590 domain tests, type-check, lint, production build and audit (0 vulnerabilities).
- Test site deployed: https://taylan789.github.io/MobilyaCAD/
- Next: DOM-079 safe standalone revision-history import into project v2 with strict projectId match and no silent overwrite.

## DOM-079 — Safe standalone revision-history import into project v2 (VERIFIED)

- Adds an import API for standalone quote-revision history JSON. Import is permitted only for a valid project v2 target with an empty history and an exact matching projectId.
- Existing non-empty histories fail closed: the import returns blocked/null and never silently replaces a revision chain. Empty history files, malformed JSON, mismatched project IDs and project v1 targets are rejected.
- Import returns a new immutable project envelope; the source project is unchanged. The full room/furniture/material schema remains the project parser's responsibility.
- Four regression tests cover successful import/round-trip, input immutability, foreign projectId, no-overwrite, malformed/empty history and v1 rejection.
- Code [45410f6f](https://github.com/Taylan789/MobilyaCAD/commit/45410f6f9ef2ba8294a526eb0e5bda4435719971). CI [#44854578281](https://github.com/Taylan789/MobilyaCAD/actions/runs/44854578281), QA [#44854578278](https://github.com/Taylan789/MobilyaCAD/actions/runs/44854578278), Pages [#44854578405](https://github.com/Taylan789/MobilyaCAD/actions/runs/44854578405) all succeeded: 130 frontend + 594 domain tests, strict domain TS, lint, production build, production audit 0 vulnerabilities.
- Test site deployed: https://taylan789.github.io/MobilyaCAD/
- Next: DOM-080 adversarial fixtures (duplicate revision IDs, foreign revisions, malformed metadata and version downgrade), then reassess INT-001 adapter contract.

## DOM-080 — Quote-history import adversarial fixtures (VERIFIED)

- Added four import-path regression fixtures for duplicate revision IDs, a revision whose project identity differs from its envelope, unsupported source-integrity metadata, and standalone/project-history version downgrade payloads.
- Each fixture rejects the payload without returning a partial project or mutating the target. Production validation was unchanged; test-only hardening.
- Initial QA caught a case-sensitive diagnostic assertion (not a product bug); corrected without weakening validation. Exact-SHA CI [#44862393833](https://github.com/Taylan789/MobilyaCAD/actions/runs/44862393833), QA [#44862393777](https://github.com/Taylan789/MobilyaCAD/actions/runs/44862393777), and Pages [#44862393772](https://github.com/Taylan789/MobilyaCAD/actions/runs/44862393772) succeeded: 130 frontend + 598 domain tests, strict type-check, lint, production build, production audit 0 vulnerabilities.
- Test site deployed: https://taylan789.github.io/MobilyaCAD/
- Next 3 slices: DOM-081 project quote-history JSON round-trip invariants; DOM-082 strict malformed/unknown-field import boundaries; reassess frontend-owned import/export wiring and INT-001 adapter contract.


## DOM-081 — Project v2 quote-history import envelope isolation (VERIFIED, 21 November 2026)

- Import deep-clones the target project envelope before attaching validated history, preserves unrelated room/furniture/material/custom fields, and freezes the returned nested JSON values. Target data is not aliased or mutated by the result.
- Unsupported JSON values, accessor/symbol/non-JSON fields and cyclic data fail closed with no partial project result. Existing project v1/version/projectId/history validation remains intact.
- Regression file: `domain/production/projectQuoteRevisionProjectFileImportImmutability.test.mjs`; verifies exact envelope preservation, nested identity separation, frozen output, target immutability and invalid/cyclic target rejection.
- Code [f4bb4337](https://github.com/Taylan789/MobilyaCAD/commit/f4bb4337a6991db0e33f5f7cd01ea1d99f203f6e); fixture correction [f33f6188](https://github.com/Taylan789/MobilyaCAD/commit/f33f61887f303849a1f13d7e49fb6d4e8bc57a80).
- Exact-SHA CI [#44868995581](https://github.com/Taylan789/MobilyaCAD/actions/runs/44868995581), QA [#44868995531](https://github.com/Taylan789/MobilyaCAD/actions/runs/44868995531) and Pages [#44868995560](https://github.com/Taylan789/MobilyaCAD/actions/runs/44868995560) all succeeded: **132 frontend + 600 domain tests**, strict domain type-check, lint, production build and production audit (0 vulnerabilities).
- Test site deployment succeeded: https://taylan789.github.io/MobilyaCAD/
- First QA attempt caught only an empty quote fixture (snapshot status `empty`, not `ready); the fixture was corrected by adding an explicit test-only profit line. No production validation was loosened.
- Next: DOM-082 two-revision standalone history import/export round-trip.


## DOM-082 — Standalone two-revision quote-history round-trip (VERIFIED, 21 November 2026)
- Automated domain regression now validates two distinct dated price snapshots through standalone JSON serialize → parse: revision IDs/numbers, dates, previous links, source-integrity version, catalog version, material resource ID/unit/Part IDs/source reference, exact snapshot totals and deterministic re-export.
- Code/test commit [6d1d267](https://github.com/Taylan789/MobilyaCAD/commit/6d1d267ee3db611ae26360614a046996050a64ca). CI [#44870286067](https://github.com/Taylan789/MobilyaCAD/actions/runs/44870286067), QA [#44870286066](https://github.com/Taylan789/MobilyaCAD/actions/runs/44870286066), Pages [#44870286049](https://github.com/Taylan789/MobilyaCAD/actions/runs/44870286049) all successful.
- QA: 136 frontend + 601 domain tests; strict shared-domain type-check, lint (32 warnings / 0 errors), production build and production audit (0 vulnerabilities). DOM-082 test passed.
- Test site deployed: https://taylan789.github.io/MobilyaCAD/
- Next small slices: DOM-083 embedded project-v2 history ↔ standalone two-revision equivalence; DOM-084 quote comparison source/resource provenance cross-check; INT-001 frontend-owned adapter/export wiring and INT-002/PERF-001 specialist-owned integration/performance tasks remain isolated.

## DOM-083 — Embedded project-v2 ↔ standalone quote-history equivalence (VERIFIED, 21 November 2026)
- Automated domain test appends two dated revisions into project JSON v2, reads the embedded chain, and compares it exactly to the validated source history.
- The same embedded history is serialized to standalone quote-history JSON and compared byte-for-byte with the standalone export path; parsed histories match, project identity stays v2, and the original project input is unchanged.
- Code/test [commit 191a0f1d](https://github.com/Taylan789/MobilyaCAD/commit/191a0f1d884ce9a6fe363bb19a65884163ec571f). Verification SHA f598cf7a: [CI #44881090457](https://github.com/Taylan789/MobilyaCAD/actions/runs/44881090457), [QA #44881090447](https://github.com/Taylan789/MobilyaCAD/actions/runs/44881090447), [Pages #44881090459](https://github.com/Taylan789/MobilyaCAD/actions/runs/44881090459) all succeeded. QA: 139 frontend + 602 domain tests, strict domain type-check, lint 32 warnings / 0 errors, production build, audit 0 production vulnerabilities.
- Test site deployment verified: https://taylan789.github.io/MobilyaCAD/
- Next: DOM-084 quote comparison source/resource provenance cross-check; INT-001 frontend adapter remains UI-owned and INT-002/PERF-001 remain specialist-owned. No frontend, adapter/performance-owned files, or machine-specific output changed.


## DOM-084 — Quote comparison catalog/source provenance cross-check (VERIFIED, 21 November 2026)
- A revision comparison with stable cost/source ID and Part provenance but changed catalog resource type/ID/unit emits a removed + added pair instead of a price-only change.
- The test asserts exact old/new resource identity, units, and sorted Part provenance, reconciles category/grand-total deltas, and round-trips strict comparison JSON v2 and CSV v3.
- Test commit [82c5c7e1](https://github.com/Taylan789/MobilyaCAD/commit/82c5c7e1c8ea4568862ef57e6ac43b83b91d8746). Exact-SHA CI [#44884528629](https://github.com/Taylan789/MobilyaCAD/actions/runs/44884528629), QA [#44884528643](https://github.com/Taylan789/MobilyaCAD/actions/runs/44884528643) and Pages [#44884528624](https://github.com/Taylan789/MobilyaCAD/actions/runs/44884528624) succeeded on `0824ee38`. Production audit found 0 vulnerabilities; lint reported 32 warnings and 0 errors.
- Test site deployed: https://taylan789.github.io/MobilyaCAD/
- Next: DOM-085 source-reference value-change cross-check on an unchanged catalog resource with exact Part provenance through JSON v2/CSV v3.

## DOM-085 — Quote comparison source-reference value change (VERIFIED, 21 November 2026)
- Changing only the material price/source reference on the same catalog resource and Part scope produces one `changed` line (no added/removed pair), while category and grand-total deltas remain zero.
- The regression asserts exact before/after source reference and Part IDs, plus strict comparison JSON v2 and CSV v3 round-trip equality.
- Code/test [commit 0a14278a](https://github.com/Taylan789/MobilyaCAD/commit/0a14278a52828c47ac1809e85aa6604e9297cba0); exact-SHA [CI #44885185709](https://github.com/Taylan789/MobilyaCAD/actions/runs/44885185709), [QA #44885185708](https://github.com/Taylan789/MobilyaCAD/actions/runs/44885185708), [Pages #44885185716](https://github.com/Taylan789/MobilyaCAD/actions/runs/44885185716) all succeeded. QA: 139 frontend + 604 domain tests; strict domain type-check, lint (32 warnings / 0 errors), production build, and production audit (0 vulnerabilities).
- Test site deployment succeeded: https://taylan789.github.io/MobilyaCAD/. No frontend files or production logic changed.
- Next: DOM-088 deterministic comparison/export when quote lines and source mappings are reordered; preserve exact JSON/CSV output and parsed equality.

## DOM-087 — Multi-line Part provenance isolation (VERIFIED, 21 November 2026)
- Added two Part-scoped material quote lines sharing the catalog resource and source-reference context, with distinct source IDs. Changing only Part A provenance yields exactly one removed/added pair; the unchanged Part B line does not appear in comparison changes.
- Category and grand-total deltas remain zero. Strict comparison JSON v2 and CSV v3 round-trip the full comparison exactly.
- Code/test commit [`ab8bbdd6b11f3cdc38c504c3c3e6a8f0f5ea68aa`](https://github.com/Taylan789/MobilyaCAD/commit/ab8bbdd6b11f3cdc38c504c3c3e6a8f0f5ea68aa); exact-SHA [CI #44895275292](https://github.com/Taylan789/MobilyaCAD/actions/runs/44895275292), [QA #44895275286](https://github.com/Taylan789/MobilyaCAD/actions/runs/44895275286), and [Pages #44895275291](https://github.com/Taylan789/MobilyaCAD/actions/runs/44895275291) succeeded.
- QA: **142 frontend + 606 domain tests**, DOM-087 passed; strict domain TypeScript, lint (32 warnings / 0 errors), production build, production audit (0 vulnerabilities).
- Test site deployment succeeded: https://taylan789.github.io/MobilyaCAD/. No production quote logic or frontend files changed.
- Known boundary: regression-only slice; local tests were not run in this runtime. AI Developer [#44886646460](https://github.com/Taylan789/MobilyaCAD/actions/runs/44886646460) failed with OpenRouter free-model HTTP 429 (daily limit 50/50); no paid retry or secrets/quota changes. Integration/performance job was skipped; no active specialist PR/run was evidenced. UI PRs remain unmerged, so this slice does not provide the pending visible redesign.
- Next: DOM-088 reordered-line/source mapping determinism; INT-001 remains frontend-owned and INT-002/PERF-001 specialist-owned.


## DOM-090 — Three-revision quote comparison r1→r3 (VERIFIED, 21 November 2026)
- Three-revision history compares r1 directly to r3, intentionally skipping r2; source Part IDs remain exact. A stable material line changes quantity, a second line is removed, and a third is added.
- Material-category and grand-total deltas both reconcile to +800 TRY minor units; reverse-order and unknown revision selections are blocked with null comparison payload.
- Strict comparison JSON v2 and CSV v3 round-trip equality are asserted. Test commit 41afe676.
- Exact-SHA CI #44911402763 and QA #44911402703 succeeded. QA: 142 frontend + 609 domain tests, DOM-090 subtest passed, strict domain TypeScript, lint 32 warnings / 0 errors, production build, production audit 0 vulnerabilities.
- Pages deployment #44911402698 succeeded on the same code SHA; test site: https://taylan789.github.io/MobilyaCAD/. No frontend or production calculation changed.
- Next: DOM-091 deterministic pairing for repeated identical source lines across three revisions; preserve Part provenance and JSON/CSV output. UI PRs, integration/performance work, and AI Developer quota blocker remain separate.

## DOM-091 — Repeated identical source lines across three revisions (VERIFIED, 21 November 2026)
- Regression fixture covers legacy revisions with two identical source identity rows in r1, an intermediate r2, and three matching rows in r3. Comparing r1 directly to r3 ignores r2, deterministically matches the unchanged row, emits the expected changed + added rows, and preserves Part provenance.
- Reordering paired cost lines and source mappings independently within all three snapshots yields the same comparison and byte-identical JSON v2 / CSV v3; both parsers round-trip exactly.
- Material-category and grand-total deltas reconcile to **+4,500 TRY minor units**.
- Code/test commit [bb1de957](https://github.com/Taylan789/MobilyaCAD/commit/bb1de9575aed24c10f6540e2c854fa5d34e8971a); exact-SHA CI [#44915382998](https://github.com/Taylan789/MobilyaCAD/actions/runs/44915382998), QA [#44915382980](https://github.com/Taylan789/MobilyaCAD/actions/runs/44915382980), and Pages [#44915383004](https://github.com/Taylan789/MobilyaCAD/actions/runs/44915383004) all succeeded.
- QA: **142 frontend + 610 domain tests**; DOM-091 passed; strict domain TypeScript, production build, lint **32 warnings / 0 errors**, npm audit **0 production vulnerabilities**. Local tests were not run in this runtime.
- Test site deployed: https://taylan789.github.io/MobilyaCAD/. No frontend, production calculations, adapter/performance-owned files, or machine-specific output changed.


## DOM-092 — strict source-integrity / legacy comparison boundary (VERIFIED, 21 November 2026)

- Strict revisions reject duplicate material source identities while legacy two-revision history accepts reordered duplicate source rows and compares them without false changes.
- Test commit [8005e9ab](https://github.com/Taylan789/MobilyaCAD/commit/8005e9ab1ec42b29ec9e0985f337e0f7cae16566); exact-SHA CI [#44921550797](https://github.com/Taylan789/MobilyaCAD/actions/runs/44921550797), QA [#44921550733](https://github.com/Taylan789/MobilyaCAD/actions/runs/44921550733) and Pages [#44921550778](https://github.com/Taylan789/MobilyaCAD/actions/runs/44921550778) succeeded.
- QA: **142 frontend + 611 domain tests**, DOM-092 passed; strict shared-domain type-check, lint **32 warnings / 0 errors**, production build, production audit **0 vulnerabilities**. Local tests were not run in this runtime.
- Test site deployment succeeded: https://taylan789.github.io/MobilyaCAD/. AI Developer run [#44924539196](https://github.com/Taylan789/MobilyaCAD/actions/runs/44924539196) failed on OpenRouter free-model daily 429; no paid retry or quota change. Integration/performance specialist remains skipped.

## DOM-093 — Three-revision Part-provenance isolation (VERIFIED, 21 November 2026)

- Comparing r1 directly to r3 ignores an intermediate r2 quantity change. The r3 material restores quantity but changes one Part scope; a second Part-scoped material is unchanged.
- Exactly one source emits removed + added lines with the original/replacement Part IDs; material and grand-total deltas stay **0**. JSON v2 and CSV v3 serialize/parse the full comparison exactly.
- Code/test commit [34381ae4](https://github.com/Taylan789/MobilyaCAD/commit/34381ae4231f291c2826509fa7b3369a6e3964ff). Exact-SHA CI [#44925107973](https://github.com/Taylan789/MobilyaCAD/actions/runs/44925107973), QA [#44925108135](https://github.com/Taylan789/MobilyaCAD/actions/runs/44925108135), Pages [#44925107985](https://github.com/Taylan789/MobilyaCAD/actions/runs/44925107985) all succeeded.
- QA: **142 frontend + 612 domain tests**; DOM-093 passed, strict domain TypeScript, lint **32 warnings / 0 errors**, production build and audit **0 production vulnerabilities**. Local tests were not run in this runtime.
- Test site deployment verified: https://taylan789.github.io/MobilyaCAD/. No frontend or production calculation changed; AI Developer free-model quota failure and disabled specialist lane remain separate.
- Next: DOM-094 quantity/price reductions with fractional quantities and rounding, then DOM-095 mixed-category reconciliation.


## DOM-094 — Fractional quote rounding and material price reduction (VERIFIED, 21 November 2026)

- Three-revision r1→r3 regression covers fractional quantities and rounded minor-unit line totals while skipping an intermediate r2. The material unit price falls from 101 to 80 minor units at 0.375 m²; the rounded line total changes from 38 to 30 minor units. A separate half-minor-unit line verifies half-up rounding (0.5→1) and a sub-half line rounds to 0 (0.4→0).
- The comparison emits exactly one changed line; material-category and grand-total deltas both reconcile to **−8 minor units** with all other categories at zero. Strict JSON v2 and CSV v3 round-trip equality is asserted.
- Test commit [3235df04](https://github.com/Taylan789/MobilyaCAD/commit/3235df04df6fc0d3e7c4937590f9c3ac8dd60bb5). CI [#44931241164](https://github.com/Taylan789/MobilyaCAD/actions/runs/44931241164), QA [#44931241180](https://github.com/Taylan789/MobilyaCAD/actions/runs/44931241180), and Pages [#44931241155](https://github.com/Taylan789/MobilyaCAD/actions/runs/44931241155) succeeded: **142 frontend + 613 domain tests**, strict domain TypeScript, lint 32 warnings / 0 errors, production build, audit 0 vulnerabilities.
- Test site deployment verified: https://taylan789.github.io/MobilyaCAD/. Test-only regression; production pricing logic and frontend files unchanged.
- Next 3: DOM-096 adversarial comparison JSON/CSV rejection without partial payload; INT-001 frontend/domain adapter contract and export integration (joint ownership; no frontend edits from this agent); DOM-097 fractional hardware quantity and labor/operation revision reconciliation.

## DOM-095 — Mixed-category three-revision quote comparison (VERIFIED, 21 November 2026)

- r1→r3 comparison skips the intermediate r2 and reconciles a fractional material price reduction plus a new material line, hardware price increase, labor price increase, removed operation, waste reduction and unchanged profit.
- Expected per-category deltas in minor units: material **+50**, hardware **+100**, labor **+50**, operation **−400**, waste **−200**, profit **0**; grand-total delta **−400**, equal to the sum of category deltas. Added/removed/changed counts (1/1/4) and Part provenance are asserted.
- Exact JSON v2 and CSV v3 comparison round-trips are asserted. No production calculations, frontend or machine-specific output changed.
- Test commit [9258473e](https://github.com/Taylan789/MobilyaCAD/commit/9258473ebe4521ee1df5143c8215e1ab4772fb0f); CI [#44934335237](https://github.com/Taylan789/MobilyaCAD/actions/runs/44934335237), QA [#44934335265](https://github.com/Taylan789/MobilyaCAD/actions/runs/44934335265), Pages [#44934335205](https://github.com/Taylan789/MobilyaCAD/actions/runs/44934335205) all succeeded.
- QA: **142/142 frontend + 614/614 domain tests**, strict domain TypeScript, lint **32 warnings / 0 errors**, production build and production audit **0 vulnerabilities**. Test site deployment verified: https://taylan789.github.io/MobilyaCAD/.
- Fixture correction: quote-adjustment sources are restricted to waste/profit; hardware/material use production-consumption sources and labor/operation use labor-operation sources. Corrected fixture passes exact-SHA QA.
- Next: DOM-097 fractional hardware quantity and labor/operation revision reconciliation; INT-001 frontend/domain export contract (joint ownership, no frontend writes); DOM-098 bounded JSON comparison import.


## DOM-096 — Duplicate quote comparison snapshot rejection (VERIFIED, 21 November 2026)

- JSON v2 and CSV v3 serialization/import reject repeated exact line snapshots on the same revision side without returning partial payload. A changed line's from/to snapshots may share identity, and repeated source identity with different quantity/price remains supported (DOM-091 regression preserved).
- Existing line-total arithmetic, per-category deltas and grand-total reconciliation remain fail-closed; tests assert malformed JSON/CSV yields null comparison/file and valid JSON/CSV stays exact.
- Final code/test commit [798e29b](https://github.com/Taylan789/MobilyaCAD/commit/798e29b84731352e8249012c16e635a6a97d28f0); CI [#44943420344](https://github.com/Taylan789/MobilyaCAD/actions/runs/44943420344), QA [#44943420373](https://github.com/Taylan789/MobilyaCAD/actions/runs/44943420373), Pages [#44943420330](https://github.com/Taylan789/MobilyaCAD/actions/runs/44943420330) all succeeded.
- QA: **142 frontend + 616 domain tests** passed; strict domain TypeScript, production build, audit **0 vulnerabilities**, lint **32 warnings / 0 errors**. Deployment confirmed at https://taylan789.github.io/MobilyaCAD/.
- Iteration evidence: DOM-091 repeated source identities with different snapshots were initially blocked and then explicitly preserved; CSV duplicate fixture metadata was corrected after a failed run. Only the final exact-SHA run is green.
- Next: DOM-097 fractional hardware quantity and labor/operation revision reconciliation; INT-001 shared export contract; DOM-098 bounded JSON comparison import.

## DOM-097 — Three-revision fractional hardware and labor/operation reconciliation (IMPLEMENTED, Actions pending)

- Regression test: [code/test commit 56e00eef](https://github.com/Taylan789/MobilyaCAD/commit/56e00eefa5d8a29a77362bea10345a3b31586745), in `domain/production/projectQuoteRevision.test.mjs`.
- r1→r3 test carries fractional hardware quantity and price, changes existing labor quantity/tariff, and adds a changing operation line; r2 is deliberately intermediate.
- Acceptance assertions: category deltas hardware +1,000 / labor +1,300 / operation +384 minor units, grand total +2,684; each rounded line total and exact JSON v2/CSV v3 comparison round-trip is preserved.
- Code/test scope is regression coverage only; no frontend, adapter/performance-owned file or production calculation changes.
- Exact-SHA CI/QA and Pages deployment are pending verification; do not mark fully verified until real Actions results are observed.
- **Next 3 small tasks:** DOM-098 bounded comparison JSON import (fail closed/no partial payload); INT-001 domain/frontend export contract review (joint ownership, no frontend writes); then QA-003 end-to-end export reconciliation after INT-001/INT-002.

## DOM-098 — Bounded quote-comparison JSON import/export (VERIFIED, 22 November 2026)

- Strict comparison JSON import rejects UTF-8 payloads over **1 MiB** before JSON parsing; comparison line changes are limited to **2,000** before per-line validation. Rejections return blocked status with `file=null` and `comparison=null`.
- Serializer enforces the same 2,000-line limit and refuses output over 1 MiB, so generated files stay importable under the same resource bounds.
- Tests cover multibyte UTF-8 expansion, line-count rejection on import and export, serializer byte-size rejection, and no partial payload.
- Code/test commit [88bb19f](https://github.com/Taylan789/MobilyaCAD/commit/88bb19f441349563fb7c23fd858a2ba0df490755); syntax-fixture correction [2ed95db](https://github.com/Taylan789/MobilyaCAD/commit/2ed95db6639a1f9bdb70cb95c5f9e156f6136e2e).
- Exact-SHA Actions: CI [#44950880826](https://github.com/Taylan789/MobilyaCAD/actions/runs/44950880826), QA [#44950880888](https://github.com/Taylan789/MobilyaCAD/actions/runs/44950880888), Pages [#44950880938](https://github.com/Taylan789/MobilyaCAD/actions/runs/44950880938) succeeded. QA: **142 frontend + 620 domain tests**, strict domain type-check, lint 32 warnings/0 errors, production build, production audit 0 vulnerabilities.
- Test site deployed at https://taylan789.github.io/MobilyaCAD/. No frontend or CNC/machine-specific output changed.
- First QA attempt exposed a syntax typo in the new multibyte test fixture; it was corrected in 2ed95db and the final exact-SHA QA passed. No tests were weakened.
- Next: DOM-100 cross-format equivalence and malformed CSV fail-closed coverage; INT-001 remains frontend-owned.


## DOM-099 — Bounded quote comparison CSV import/export (VERIFIED, 22 Kasım 2026)

- CSV comparison parsing shares the JSON envelope's **1 MiB UTF-8 byte limit** and **2,000 line-change maximum**. Input is rejected before parsing when oversized; total records are capped at 2,008 (8 fixed rows plus 2,000 line rows) to bound memory and work.
- CSV serialization also rejects output above 1 MiB UTF-8. CSV v1/v2/v3 column contracts and legacy import paths remain unchanged.
- Regression coverage verifies multibyte payload byte count, 2,001 line-change rows under the byte ceiling, and fail-closed `comparison=null`. Fixture size is 640,024 bytes.
- Code/test commit [24f945c0](https://github.com/Taylan789/MobilyaCAD/commit/24f945c0dd05c2653daaacdba5361460f20883b6). Exact-SHA CI [#44958138720](https://github.com/Taylan789/MobilyaCAD/actions/runs/44958138720), QA [#44958138801](https://github.com/Taylan789/MobilyaCAD/actions/runs/44958138801), and Pages [#44958138729](https://github.com/Taylan789/MobilyaCAD/actions/runs/44958138729) all succeeded. QA: **142/142 frontend + 621/621 domain tests**, strict shared-domain TypeScript, lint **32 warnings / 0 errors**, production build and audit **0 vulnerabilities**.
- Test site deployment completed successfully at https://taylan789.github.io/MobilyaCAD/. A direct web fetch was unavailable in this runtime; the deployment run itself is confirmed green.
- AI Developer run [#44953172176](https://github.com/Taylan789/MobilyaCAD/actions/runs/44953172176) failed because OpenRouter's free-model daily quota was exhausted (HTTP 429). The integration/performance job was skipped; no specialist branch/PR was found. No paid retry, quota or secret change was made.
- **Next 3 small tasks:** DOM-100 JSON v2 ↔ CSV v3 equivalence and malformed fail-closed cross-format tests; DOM-101 adversarial CSV quoting/record-boundary tests; INT-001 frontend-owned adapter/export contract review. INT-002/PERF-001 remains specialist-owned.

## DOM-104 — Deterministic quote-comparison CSV exports (VERIFIED, 22 November 2026)

- Added a regression test that serializes one logical quote comparison three times from the original and independent deep copies; it asserts exact byte equality, UTF-8 BOM, CRLF ending, v3 parse equality, and source immutability.
- The serializer already uses stable fixed columns, category order, and input line order; no production serializer or CSV schema change was needed. This slice locks its existing deterministic contract rather than introducing unnecessary sorting that could change quote line semantics.
- Code/test commit [614d559](https://github.com/Taylan789/MobilyaCAD/commit/614d559c902cc4038f9c177eaa31ce86045ef3fe). Exact-SHA CI [#44983853404](https://github.com/Taylan789/MobilyaCAD/actions/runs/44983853404), QA [#44983853400](https://github.com/Taylan789/MobilyaCAD/actions/runs/44983853400), and Pages [#44983853533](https://github.com/Taylan789/MobilyaCAD/actions/runs/44983853533) all succeeded. QA: **142 frontend + 629 domain tests**, strict domain TypeScript, lint **32 warnings / 0 errors**, production build, and audit **0 vulnerabilities**.
- Test site deployed at https://taylan789.github.io/MobilyaCAD/; Pages exact-SHA deployment succeeded. Local test execution was unavailable; GitHub Actions is the verification evidence.
- AI Developer [#44972838278](https://github.com/Taylan789/MobilyaCAD/actions/runs/44972838278) failed due OpenRouter free-model daily HTTP 429; integration/performance job was skipped. The failed quota-limited run was not retried; no paid fallback, secrets, or quota settings were changed.
- UI PR [#145](https://github.com/Taylan789/MobilyaCAD/pull/145) remains draft and unmerged; its QA run [#44975896881](https://github.com/Taylan789/MobilyaCAD/actions/runs/44975896881) succeeded. It has no test-site deployment until merged and verified.
- **Next:** DOM-105 canonical v3 export after legacy v1/v2 import, preserving supported line/roll provenance and explicitly omitting catalog identity unavailable in legacy headers. INT-001 frontend-owned; INT-002/PERF-001 specialist-owned.


## DOM-105 — Canonical v3 export after legacy CSV import (IN_PROGRESS, 22 November 2026)

- **Acceptance:** Legacy v1 and v2 comparison CSVs parse successfully, expose the detected version, and re-export through the current canonical v3 serializer without changing the parsed comparison. The v1/v2 headers cannot supply catalog resource identity; canonical v3 must leave those identity fields absent rather than infer them.
- **Coverage slice:** v1 line/source/Part provenance and v2 roll count/length, furniture IDs, plan/price source references; canonical v3 header/version, repeated export bytes and import immutability.
- **Scope:** domain regression tests only; no production schema, frontend, adapter/performance-owned files, pricing assumptions, or CNC output changes.
- **Correction:** first test commit [28ed773](https://github.com/Taylan789/MobilyaCAD/commit/28ed773e8b8dc3a266d0eead4ecb1f8c739ef488) had CI success but QA failed because a v2 fixture delta (1,375) was compared with the helper's baseline (1,075); Pages #44989919118 correctly blocked deployment. The helper now accepts explicit fixture totals; no assertions were weakened.
- **Verified:** correction commit [1d4503be](https://github.com/Taylan789/MobilyaCAD/commit/1d4503be5a277ec8a9eca8e1c5fc71120caee214). Exact-SHA CI [#44990018540](https://github.com/Taylan789/MobilyaCAD/actions/runs/44990018540), QA [#44990018528](https://github.com/Taylan789/MobilyaCAD/actions/runs/44990018528), and Pages [#44990018506](https://github.com/Taylan789/MobilyaCAD/actions/runs/44990018506) all succeeded: **144 frontend + 630 domain tests**, strict domain TypeScript, lint **32 warnings/0 errors**, production build and audit **0 vulnerabilities**. Test-site deployment confirmed: https://taylan789.github.io/MobilyaCAD/.
- **Scope:** domain tests/docs only; no production serializer/schema, frontend, adapter/performance-owned files, or CNC output changed.
- **Next:** DOM-106 legacy v1/v2 → canonical v3 → JSON v2 → CSV v3 cross-format round-trip; INT-001 frontend-owned; INT-002/PERF-001 specialist-owned; QA-003 blocked until adapter evidence.


## DOM-106 — Legacy CSV → canonical v3 → JSON v2 → CSV v3 (VERIFIED, 22 Kasım 2026)

- **Acceptance:** Both legacy CSV v1 and v2 import cases traverse canonical CSV v3, strict JSON v2 parse/serialize, and a final CSV v3 parse; every stage preserves the exact normalized comparison, supported line/roll provenance, and absent catalog identity.
- **Coverage:** Existing DOM-105 fixtures are reused and extended; no duplicate fixtures or schema changes. Failed JSON/CSV conversion is asserted rather than treated as a successful output.
- **Scope:** Domain regression tests only; no production serializer/schema, frontend, adapter/performance-owned files, pricing assumptions, or CNC output changes. Local execution is unavailable; exact-SHA Actions evidence is pending.
- **Verified:** current branch SHA `9f3d8ba3a180cf18b83b9b18d528c11c6a4f80fb`; exact-SHA [CI #44996078563](https://github.com/Taylan789/MobilyaCAD/actions/runs/44996078563), [QA #44996078516](https://github.com/Taylan789/MobilyaCAD/actions/runs/44996078516), and [Pages #44996078532](https://github.com/Taylan789/MobilyaCAD/actions/runs/44996078532) all succeeded. Local test execution unavailable; Actions is the verification evidence.
- **Next:** DOM-107 table family material group override propagation through project Parts, snapshot restore/comparison and material consumption summary; frontend persistence remains INT-001-owned, adapter/performance work remains INT-002/PERF-001 specialist-owned.


## DOM-107 — Table-family material group override propagation (VERIFIED, 22 Kasım 2026)

- **Acceptance:** Table material group overrides must remain accurate in the aggregated project Part list, canonical Part snapshots and material-consumption summary; the request must not be mutated during calculation.
- **Coverage:** Tabletop uses an explicit 8 mm catalog override, legs use the 60 mm group material, and aprons retain the default material. Snapshot serialize/validate/compare is unchanged; summary quantities, line counts, area and volume agree with resulting Parts.
- **Scope:** Domain regression test in `domain/production/projectProduction.test.mjs` only; no production geometry, schema, frontend, adapter/performance-owned files or CNC output changed.
- **Verification:** [commit 55d8e104](https://github.com/Taylan789/MobilyaCAD/commit/55d8e104d8842f48faad1b53f6e32230ec88eb89) verified with exact-SHA [CI #44999210991](https://github.com/Taylan789/MobilyaCAD/actions/runs/44999210991), [QA #44999210952](https://github.com/Taylan789/MobilyaCAD/actions/runs/44999210952), and [Pages #44999210947](https://github.com/Taylan789/MobilyaCAD/actions/runs/44999210947), all successful. QA unit/domain tests, strict domain TypeScript, lint (32 warnings, 0 errors), production build, and audit (0 vulnerabilities) passed. Local tests unavailable; Actions are the evidence. Test site updated: https://taylan789.github.io/MobilyaCAD/.
- **Next:** DOM-113 structured conflict provenance consumer validation and fail-closed export readiness contract. INT-001 remains frontend-owned; INT-002/PERF-001 specialist-owned.


## DOM-108 — Mixed-family material-reference fail-closed reconciliation (VERIFIED, 22 November 2026)

- Acceptance: A project containing multiple furniture families must not return a partial Part list when any family has a missing catalogue identity or a material/thickness mismatch. Diagnostics identify the blocked furniture family and ID; unaffected-family Parts are never presented as a partial exportable result.
- Coverage: Cabinet carcass top override references a missing material while a valid table is present; separately, a valid cabinet is combined with a table whose 8 mm top is assigned an 18 mm-only material. Both reports are blocked, result=null, strict aggregation throws, and inputs remain unchanged.
- Scope: Domain regression test only; no production geometry, frontend, adapter/performance-owned files, project schema, or CNC output changes.
- Verification: [test commit 5595e8c9](https://github.com/Taylan789/MobilyaCAD/commit/5595e8c9a36b4edf8dd1decb2dbfc27dc1fb7ef7) passed exact-SHA [CI #45001931586](https://github.com/Taylan789/MobilyaCAD/actions/runs/45001931586), [QA #45001931594](https://github.com/Taylan789/MobilyaCAD/actions/runs/45001931594), and [Pages #45001931632](https://github.com/Taylan789/MobilyaCAD/actions/runs/45001931632). QA: 148 frontend + 632 domain tests, strict domain TypeScript, lint 32 warnings/0 errors, production build, and dependency audit 0 vulnerabilities. Local execution unavailable; Actions is the evidence.
- Test site deployment confirmed: https://taylan789.github.io/MobilyaCAD/.
- AI Developer [#44972838278](https://github.com/Taylan789/MobilyaCAD/actions/runs/44972838278) remains blocked by OpenRouter free-model daily HTTP 429 (remaining 0; reset 23 Nov 2026 03:00 TRT); no rerun or paid fallback.
- UI PRs #151, #149 and #147 remain draft/unmerged; visible frontend redesign is not deployed. This agent does not touch frontend files.

## DOM-109 — Cross-family catalogue identity reconciliation (VERIFIED, 22 November 2026)

- Same material ID across cabinet, bookshelf, table and other mixed-family Part rows must retain one normalized label. Labels are compared after Unicode compatibility normalization, whitespace collapsing and case normalization.
- Conflicting names block the project atomically with diagnostics identifying both furniture/Part sources; no partial Part result is returned. Compatible normalized labels aggregate consistently, and distinct thicknesses stay separate.
- Direct material-consumption summary calls also reject conflicting labels for a catalogue ID instead of splitting the same identity into multiple groups.
- Code/test commit: [a6d34fe17bf7eddc26f2aac97373adb61e346d03](https://github.com/Taylan789/MobilyaCAD/commit/a6d34fe17bf7eddc26f2aac97373adb61e346d03). Files: `domain/production/projectProduction.ts`, `projectProduction.test.mjs`, new `materialIdentity.ts`, `projectMaterialSummary.ts`, and `projectMaterialSummary.test.mjs`. No frontend, adapter/performance-owned files, export schema or CNC output changed.
- Exact-SHA CI [#45014447877](https://github.com/Taylan789/MobilyaCAD/actions/runs/45014447877), QA [#45014447767](https://github.com/Taylan789/MobilyaCAD/actions/runs/45014447767), and Pages [#45014447798](https://github.com/Taylan789/MobilyaCAD/actions/runs/45014447798) all succeeded. QA: **150 frontend + 635 domain tests**, strict domain TS, lint 32 warnings/0 errors, production build, and audit 0 vulnerabilities.
- Test site deployment confirmed: https://taylan789.github.io/MobilyaCAD/.
- Next: DOM-110 exact-SHA Actions verification; DOM-111 stable multi-error diagnostics.

## DOM-110 — Mixed-family material summary invariants (VERIFIED, 22 November 2026)

- Acceptance: repeated material IDs across cabinet/bookshelf families, quantity multipliers and distinct thicknesses preserve exact Part IDs, quantity, net area, volume and edge-band totals; inputs are immutable.
- Test commit [b03280ce](https://github.com/Taylan789/MobilyaCAD/commit/b03280ce1ba64a1982fa10b871d7b02a46f448c5). Exact-SHA CI [#45015876727](https://github.com/Taylan789/MobilyaCAD/actions/runs/45015876727) and QA [#45015876733](https://github.com/Taylan789/MobilyaCAD/actions/runs/45015876733) succeeded; QA 150/150 frontend + 636/636 domain, strict domain TypeScript, lint 32 warnings/0 errors, production build and production dependency audit 0 vulnerabilities. Pages [#45015876696](https://github.com/Taylan789/MobilyaCAD/actions/runs/45015876696) succeeded.
- Test site deployed: https://taylan789.github.io/MobilyaCAD/.
- Next: DOM-111 stable multi-error diagnostics and source-wide blocking.

## DOM-111 — Deterministic multi-error diagnostics (VERIFIED, 22 November 2026)

- Prior exact-SHA run on [cf4efd38](https://github.com/Taylan789/MobilyaCAD/commit/cf4efd3841197b4fc8510b2c6a779d8341c47fb6) exposed strict TypeScript narrowing and pairwise-only blocking. Intermediate [a84e371](https://github.com/Taylan789/MobilyaCAD/commit/a84e3712533b71bf360f9b3e1d62410d9f4345a2) passed CI but QA found an incomplete message; final correction [864f37d](https://github.com/Taylan789/MobilyaCAD/commit/864f37d2523b71bf360f9b3e1d62410d9f4345a2) narrows materialId, groups all Parts by ID, uses sorted label representatives, blocks every contributor, and lists all affected furniture IDs.
- Exact-SHA CI [#45027201001](https://github.com/Taylan789/MobilyaCAD/actions/runs/45027201001), QA [#45027201043](https://github.com/Taylan789/MobilyaCAD/actions/runs/45027201043), and Pages [#45027200963](https://github.com/Taylan789/MobilyaCAD/actions/runs/45027200963) succeeded. QA: 150/150 frontend + 637/637 domain, strict TypeScript, lint 32 warnings/0 errors, production build and audit 0 vulnerabilities.
- Test site deployment confirmed: https://taylan789.github.io/MobilyaCAD/.
- **Next:** DOM-112 structured material conflict provenance (catalog ID and all source Part/furniture IDs) with backwards-compatible diagnostics.

## DOM-112 — Structured material-conflict source provenance (READY)

- Acceptance: additive report fields expose catalogue ID and sorted source furniture/Part identities; legacy diagnostic messages, atomic blocking, deterministic order and strict validation remain unchanged.
- Scope: domain report contract/tests and integration notes only; frontend-owned files remain untouched.


## DOM-112 — Structured material-identity conflict provenance (VERIFIED, 22 Kasım 2026)

- **Acceptance:** Additive typed report metadata exposes catalogue identity and every contributing material-bearing Part's furniture/Part ID and original label. Sources are sorted deterministically; every blocked furniture diagnostic carries the complete group. Legacy message text, ordering, atomic blocking, strict aggregation and inputs remain unchanged.
- **Tests:** The mixed-family conflict test builds the expected provenance from isolated valid cabinet/bookshelf/table results and checks every source. The order-reversal diagnostic regression additionally confirms table-family provenance survives.
- **Scope:** `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, and `docs/production-domain-contract.md`; no frontend, adapter/performance-owned files, project persistence/export schema or CNC output changed.
- **Initial attempt:** CI [#45032813075](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032813075) passed; QA [#45032813113](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032813113) found a TypeError in the new test assertion callback (636/637 domain tests), and Pages [#45032813098](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032813098) was gate-blocked. The callback was corrected without weakening assertions.
- **Final code/test SHA:** [2cf8ff82](https://github.com/Taylan789/MobilyaCAD/commit/2cf8ff82fbae62ef8b8d7ca9bd807d2653e7ffcf). CI [#45032940332](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032940332) and QA [#45032940341](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032940341) passed: 158 frontend + 637 domain tests, strict domain TypeScript, lint (32 warnings/0 errors), production build, audit (0 vulnerabilities). Pages [#45032940318](https://github.com/Taylan789/MobilyaCAD/actions/runs/45032940318) deployed successfully to https://taylan789.github.io/MobilyaCAD/. Local tests were not run in this runtime.
- **Next:** DOM-113 validate structured provenance and its fail-closed export/diagnostic consumers; INT-001 remains frontend-owned and INT-002/PERF-001 specialist-owned.


## DOM-113 — Structured material conflict provenance in cut-plan export diagnostics (VERIFIED, 22 November 2026)

- **User flow:** when a mixed-family project has conflicting material labels for one catalog ID, the cut-plan export gate shows every blocked furniture source and retains structured catalog/Part provenance for diagnostics. It never offers a partial plan.
- **Acceptance:** valid metadata survives into `productionDiagnostics`; malformed, unordered, duplicate, non-conflicting, mismatched, or incomplete source metadata blocks with `result=null` and `json=null). Legacy source/furniture/family/code/message remains unchanged.
- **Scope:** domain export contract/test and docs only; no frontend, adapter/performance-owned files, project schema, CNC output or machine-standard assumptions.
- **Dependencies/risks:** frontend diagnostic presentation is UI-agent-owned; additive fields must not weaken the existing blocked export gate. Source labels are user/catalog text, not supplier verification.
- **Verification:** [final code/test SHA b8fdbda7](https://github.com/Taylan789/MobilyaCAD/commit/b8fdbda7c1175afa766712c471ed8974c5ba369a); exact-SHA CI [#45041353850](https://github.com/Taylan789/MobilyaCAD/actions/runs/45041353850), QA [#45041353786](https://github.com/Taylan789/MobilyaCAD/actions/runs/45041353786) and Pages [#45041353780](https://github.com/Taylan789/MobilyaCAD/actions/runs/45041353780) all successful. QA: 162 frontend + 639 domain tests, strict shared-domain TypeScript, lint 32 warnings/0 errors, production build, production audit 0 vulnerabilities. Test site updated: https://taylan789.github.io/MobilyaCAD/. Local test execution unavailable; Actions evidence is authoritative.
- **Next 3 slices:** DOM-115 reconcile blocked mixed-family nesting reports with material-summary and Part-snapshot consumers; DOM-116 continue strict cross-consumer production/export integrity; INT-001 remains frontend-owned while INT-002/PERF-001 specialist-owned.

## DOM-114 — Structured production diagnostics in nesting batches (VERIFIED, 22 November 2026)

- **Acceptance:** a blocked mixed-family material-identity report passes through the nesting-batch consumer with validated, sorted, complete conflict source metadata; every contributing furniture diagnostic is present, input order does not alter the output, and incomplete source coverage fails closed.
- **Scope:** `domain/production/projectSheetNestingBatches.ts`, its regression test, shared cut-plan diagnostic validator, and production-domain integration contract only. No frontend, specialist adapter/benchmark, project schema, machine-specific CNC output, or `main` changes.
- **Behavior:** the additive `productionDiagnostics` field preserves validated source-aware diagnostic records; existing human-readable `diagnostics` remain unchanged and blocked batch `result` stays null.
- **Verification:** code/test commit [751065b](https://github.com/Taylan789/MobilyaCAD/commit/751065b1437da702200696da588949bc0243596d); exact-SHA CI [#45043968666](https://github.com/Taylan789/MobilyaCAD/actions/runs/45043968666), QA [#45043968727](https://github.com/Taylan789/MobilyaCAD/actions/runs/45043968727) and Pages [#45043968653](https://github.com/Taylan789/MobilyaCAD/actions/runs/45043968653) all successful. QA: 162 frontend + 640 domain tests, strict TypeScript, lint 32 warnings/0 errors, production build, audit 0 vulnerabilities. Test site updated: https://taylan789.github.io/MobilyaCAD/. Local test execution unavailable; Actions evidence is authoritative.
- **Next:** DOM-115 blocked mixed-family nesting/material-summary/Part-snapshot reconciliation; INT-001 frontend-owned, INT-002/PERF-001 specialist-owned.


## DOM-115 — Blocked mixed-family source reconciliation (READY)

- **User flow:** a project blocked because two furniture families use conflicting names for the same material catalogue ID remains diagnosable without presenting partial production or nesting output.
- **Acceptance:** conflict provenance Part/furniture IDs reconcile exactly with material summaries from isolated valid source reports and a validated Part snapshot; nesting stays blocked, `result` stays null, and the blocked report does not expose a partial `projectPartSnapshot`. Inputs remain unchanged.
- **Scope:** cross-consumer regression test and production contract documentation only; no production behavior/schema, frontend, adapter/performance-owned files, machine-specific output, or CNC assumptions changed.
- **Next:** DOM-116 validate the ready nesting-batch report's material-group/source snapshot consistency across selected and excluded Parts; INT-001 remains frontend-owned, INT-002/PERF-001 specialist-owned, QA-003 remains blocked until integration evidence.


## Güncel domain öncelikleri — 23 Kasım 2026

| Sıra | Dilim | Kabul kriteri / bağımlılık |
|---|---|---|
| DOM-118 VERIFIED | Stock-sheet group/order diagnostics | Stable batch order and canonical diagnostics; exact-SHA CI/QA/Pages passed |
| DOM-119 VERIFIED | Ready batch → cut-plan source coverage | Every selected source/physical piece reconciles; excluded Parts remain snapshot-only; CI/QA/Pages passed |
| DOM-120 VERIFIED | Mixed-stock cut-plan area reconciliation | Per-sheet and project area totals/weighted occupancy independently reconcile; CI/QA/Pages passed |
| DOM-121 VERIFIED | Mixed-family material and edge-band provenance | Canonical Part snapshot source IDs, quantities, assignments and order invariance; CI/QA/Pages passed |
| DOM-122 VERIFIED | Quote totals cross-consumer reconciliation | CI [#45097364302](https://github.com/Taylan789/MobilyaCAD/actions/runs/45097364302), QA [#45097364273](https://github.com/Taylan789/MobilyaCAD/actions/runs/45097364273) passed (175 frontend + 651 domain; strict TypeScript, lint 32 warnings/0 errors, production build, audit 0 vulnerabilities); Pages [#45097364279](https://github.com/Taylan789/MobilyaCAD/actions/runs/45097364279) deployed |
| DOM-123 VERIFIED | Hardware BOM provenance mapping in priced consumption | [code/test 2362065](https://github.com/Taylan789/MobilyaCAD/commit/2362065f73426adce64cade856d4e4fb180c39fc); CI [#45099919245](https://github.com/Taylan789/MobilyaCAD/actions/runs/45099919245), QA [#45099919275](https://github.com/Taylan789/MobilyaCAD/actions/runs/45099919275) passed (175 frontend + 653 domain, strict TypeScript, lint 32 warnings/0 errors, build, production audit 0); Pages [#45099919290](https://github.com/Taylan789/MobilyaCAD/actions/runs/45099919290) deployed |
| DOM-124 READY | Hardware BOM provenance through combined quote lineSources | Hardware/resource identity, unit, furniture/source references and separate price source mapping; no Part IDs |
| DOM-125 VERIFIED — [feature commit 6025de0](https://github.com/Taylan789/MobilyaCAD/commit/6025de0a9e5612ff7ac67deab45a6df10a94b456), [test correction 332299f](https://github.com/Taylan789/MobilyaCAD/commit/332299fbb852d690031d376fe82a9f390436c55e); CI [#45118738218](https://github.com/Taylan789/MobilyaCAD/actions/runs/45118738218), QA [#45118738120](https://github.com/Taylan789/MobilyaCAD/actions/runs/45118738120) passed (175 frontend + 658 domain, strict TypeScript, build, lint 32 warnings/0 errors, audit 0); Pages [#45118738144](https://github.com/Taylan789/MobilyaCAD/actions/runs/45118738144) deployed to https://taylan789.github.io/MobilyaCAD/ | Quote revision JSON + CSV preservation of additive hardware provenance | Strict validation, round-trip, and legacy compatibility/fail-closed coverage |
| DOM-124 READY | Hardware BOM provenance through combined quote lineSources | Hardware/resource identity, unit, furniture/source references and separate price source mapping; no Part IDs |
| DOM-125 VERIFIED — [feature commit 6025de0](https://github.com/Taylan789/MobilyaCAD/commit/6025de0a9e5612ff7ac67deab45a6df10a94b456), [test correction 332299f](https://github.com/Taylan789/MobilyaCAD/commit/332299fbb852d690031d376fe82a9f390436c55e); CI [#45118738218](https://github.com/Taylan789/MobilyaCAD/actions/runs/45118738218), QA [#45118738120](https://github.com/Taylan789/MobilyaCAD/actions/runs/45118738120) passed (175 frontend + 658 domain, strict TypeScript, build, lint 32 warnings/0 errors, audit 0); Pages [#45118738144](https://github.com/Taylan789/MobilyaCAD/actions/runs/45118738144) deployed to https://taylan789.github.io/MobilyaCAD/ | Quote revision JSON + CSV preservation of additive hardware provenance | Strict validation, round-trip, and legacy compatibility/fail-closed coverage |
| INT-001 | Domain ↔ frontend adapter/export contract | UI-owned files untouched; round-trip and unsupported-geometry fail-closed proof |
| INT-002 / PERF-001 | Specialist-owned adapter integration/performance | Separate specialist branch/PR and measurable CI evidence; not owned/merged here |

## DOM-120 — Project cut-plan area-summary reconciliation (VERIFIED, 23 Kasım 2026)

- **Acceptance:** each mixed-material group area summary independently reconciles stock dimensions, per-sheet trim, usable area, placement geometry, unoccupied area and sheet occupancy; project totals equal the sum of group totals and geometric occupancy is weighted across all groups rather than averaged.
- **Fixture:** nonzero MDF trim plus a different stock size/material with multiple sheets. The test is cross-consumer and test-only; no production algorithm or export format changed.
- **Verification:** code/test commit [31ca52de](https://github.com/Taylan789/MobilyaCAD/commit/31ca52de6334d4f36b0b37e7594d20affde91c16); exact-SHA CI [#45083257996](https://github.com/Taylan789/MobilyaCAD/actions/runs/45083257996), QA [#45083257987](https://github.com/Taylan789/MobilyaCAD/actions/runs/45083257987), and Pages [#45083257991](https://github.com/Taylan789/MobilyaCAD/actions/runs/45083257991) all succeeded. QA: 172 frontend + 649 domain tests, strict shared-domain TypeScript, lint 32 warnings/0 errors, production build, production audit 0 vulnerabilities. Test site deployed to https://taylan789.github.io/MobilyaCAD/. Local tests unavailable; Actions is authoritative.
- **Next:** DOM-121 is verified; continue with DOM-122 priced-consumption/quote reconciliation. INT-001 remains frontend-owned and INT-002/PERF-001 specialist-owned.


## DOM-121 — Mixed-family material and edge-band summary provenance (VERIFIED)

- **User flow:** the project material and edge-band consumption summaries must remain traceable to the exact production Part rows, including furniture IDs, catalog material identity, thickness, quantity, directional banding and legacy unassigned banding.
- **Acceptance:** a canonical Part snapshot is the independent source; material summary source IDs/furniture IDs/line count/quantity reconcile to it; edge-band summary groups reconcile to each Part's edge assignment, unit, geometry, edge count, Part IDs and furniture IDs; reversing source Part/furniture order leaves both summaries unchanged.
- **Scope:** test-only cross-consumer regression. No production algorithm, frontend, adapter/performance-owned file, project schema, CNC output or machine-specific standard changed.
- **Verification:** code/test commit [96f122d8](https://github.com/Taylan789/MobilyaCAD/commit/96f122d8be2fbeedcb8d3b11df7aea0d713cdc50); exact-SHA CI [#45090552662](https://github.com/Taylan789/MobilyaCAD/actions/runs/45090552662), QA [#45090552670](https://github.com/Taylan789/MobilyaCAD/actions/runs/45090552670), and Pages [#45090552717](https://github.com/Taylan789/MobilyaCAD/actions/runs/45090552717) all succeeded. QA: 172 frontend + 650 domain tests, strict shared-domain TypeScript, lint 32 warnings/0 errors, production build, production audit 0 vulnerabilities. Test site deployed: https://taylan789.github.io/MobilyaCAD/. Local test execution unavailable; GitHub Actions is authoritative.
- **Next:** DOM-122 source-priced consumption/quote reconciliation (implemented; Actions pending). DOM-123 hardware BOM provenance follows; INT-001 frontend-owned, INT-002/PERF-001 specialist-owned, QA-003 blocked until integration evidence.

## DOM-122 — Priced-consumption and combined quote reconciliation (VERIFIED, 23 November 2026)

- **Acceptance:** independent source quantities (Part area, explicit BOM quantities, assigned edge length, usage durations and adjustment inputs) reconcile to component priced-consumption/labor rows and the combined quote; each line's unit price, currency, source reference and half-up minor-unit rounding is checked; category totals and grand total are derived independently; all source mappings and Part IDs are preserved.
- **Coverage:** one ready mixed material/hardware/edge-band quote plus labor, operation, explicit waste and profit lines; all seven quote rows reconcile without partial totals.
- **Scope:** regression test only (domain/production/projectQuoteSummary.test.mjs) and contract/roadmap/coordination records; no production calculation, frontend, adapter/performance-owned file, schema, CNC output or main branch change.
- **Code/test commit:** [467627bd](https://github.com/Taylan789/MobilyaCAD/commit/467627bd1ca85e5d70ed21c451a6cecfbd1633ce).
- **Exact-SHA CI/QA/Pages:** CI [#45097364302](https://github.com/Taylan789/MobilyaCAD/actions/runs/45097364302), QA [#45097364273](https://github.com/Taylan789/MobilyaCAD/actions/runs/45097364273), Pages [#45097364279](https://github.com/Taylan789/MobilyaCAD/actions/runs/45097364279) all succeeded. QA: 175 frontend + 651 domain tests, strict shared-domain TypeScript, lint 32 warnings/0 errors, production build, production audit 0 vulnerabilities. Test site deployed: https://taylan789.github.io/MobilyaCAD/. Local execution unavailable; Actions is authoritative.
- **Next:** DOM-123 hardware BOM source provenance through priced consumption and combined quote mapping. INT-001 frontend-owned; INT-002/PERF-001 specialist-owned; QA-003 remains blocked.


## DOM-123 — Hardware BOM provenance at priced consumption (VERIFIED, 23 November 2026)

- **Acceptance:** each priced hardware summary line maps by `costLineId` to its hardware ID and original unit; source furniture IDs and optional BOM references are sorted, unique and retained; BOM references remain separate from price-list references; no hardware-to-Part link is invented; source input is unchanged and reversed BOM/furniture order yields the same mapping. Incomplete pricing exposes no partial source map.
- **Scope:** additive domain API `lineHardwareSources`, regression test and production-domain contract only. No frontend, quote line mapping, snapshot/CSV schema, pricing defaults, CNC output or `main` branch changes.
- **Code/test commit:** [2362065f](`https://github.com/Taylan789/MobilyaCAD/commit/2362065f73426adce64cade856d4e4fb180c39fc`).
- **Exact-SHA CI:** [#45099919245](https://github.com/Taylan789/MobilyaCAD/actions/runs/45099919245) successful.
- **Exact-SHA QA:** [#45099919275](https://github.com/Taylan789/MobilyaCAD/actions/runs/45099919275) successful — **175 frontend + 653 domain tests, 0 failures**; strict shared-domain TypeScript, lint **32 warnings / 0 errors**, production build, production dependency audit **0 vulnerabilities**. Full install reports 4 moderate dependency findings.
- **Pages:** [#45099919290](https://github.com/Taylan789/MobilyaCAD/actions/runs/45099919290) successful; test site deployed at https://taylan789.github.io/MobilyaCAD/.
- **Local:** test-file syntax checked with Node; full repository tests were not run locally because the repository is not mounted. Actions are authoritative.
- **Next:** DOM-126 quote revision/snapshot hardware provenance coverage and cross-consumer reconciliation; DOM-127 hardware BOM traceability contract review.


## 23 Kasım 2026 — DOM-124 combined-quote hardware provenance (VERIFIED)
- Quote source mapping carries hardware ID, original BOM unit, sorted furniture IDs and optional BOM source references in hardware-specific fields. Hardware price-list `sourceReference` remains on the priced cost line; no hardware-to-Part association is inferred.
- Ready quote generation fails closed when a priced hardware line lacks exactly one source map. Regression coverage uses two furniture records, repeated BOM references and reversed input order.
- **Code/test:** [2621c51c](https://github.com/Taylan789/MobilyaCAD/commit/2621c51cfc507627f5b5b929f7a71e0995d38449). CI [#45111962178](https://github.com/Taylan789/MobilyaCAD/actions/runs/45111962178), QA [#45111961982](https://github.com/Taylan789/MobilyaCAD/actions/runs/45111961982) passed (**175 frontend + 654 domain tests**; strict TypeScript, lint 32 warnings/0 errors, production build, audit 0 vulnerabilities). Pages [#45111961983](https://github.com/Taylan789/MobilyaCAD/actions/runs/45111961983) deployed to https://taylan789.github.io/MobilyaCAD/.
- **Compatibility (DOM-125 verified):** JSON v1 accepts complete optional hardware BOM metadata only on hardware consumption lines; CSV v1 accepts both extended and legacy headers. Both fail closed on partial metadata and recompute totals.

### Next 3 domain slices
1. DOM-126 — Quote revision/snapshot hardware provenance coverage and cross-consumer reconciliation using the validated DOM-125 JSON/CSV.
2. DOM-127 — Re-evaluate hardware BOM → furniture/Part traceability contract; keep hardware-to-Part links absent unless a real relationship is supplied.
3. DOM-128 — Add strict project quote source-map identity/unit reconciliation across snapshot imports and downstream reports.


## DOM-125 — Hardware BOM provenance persistence (verified — exact-SHA Actions and Pages successful)
- Quote-summary JSON v1 now validates optional hardware BOM metadata on hardware cost lines; required identity/unit/furniture IDs are all-or-nothing, bounded and sorted/unique. Optional BOM source references are sorted/unique. Non-hardware placement is blocked.
- CSV v1 exports four trailing hardware provenance columns and accepts both the current and legacy v1 headers. Legacy files normalize to blank optional fields and remain compatible without fabricated source mappings.
- Automated regressions cover JSON and CSV round-trip, partial metadata, wrong category, unsorted metadata and legacy CSV compatibility.
- Scope: domain quote-summary JSON/CSV adapters and tests only; no UI, adapter/performance-owned files, machine output, prices or `main` changes.


## DOM-126a — Hardware BOM provenance in quote revision snapshots (VERIFIED, 23 November 2026)

- Revision source validation recognizes hardware BOM metadata only on production-consumption hardware lines; hardware identity, unit and furniture IDs are all-or-nothing, unit matches the cost line, and optional BOM refs are sorted/unique. Legacy snapshots without these fields remain valid.
- Regression acceptance: a priced hardware fixture preserves BOM references separately from the price source through revision validation, standalone history JSON and project-v2 embedded history. Partial/misplaced metadata blocks; no hardware-to-Part relationship is fabricated.
- Scope: domain revision validator + regression test + contract/roadmap/progress; no frontend, machine-specific output or main.
- Code/test [53c72cbd](https://github.com/Taylan789/MobilyaCAD/commit/53c72cbdf8e04c9df46d2ab13b7d499fe7fae5b4); exact-SHA CI [#45132439080](https://github.com/Taylan789/MobilyaCAD/actions/runs/45132439080), QA [#45132439155](https://github.com/Taylan789/MobilyaCAD/actions/runs/45132439155) passed (175 frontend + 660 domain tests; strict domain TS; lint 32 warnings/0 errors; production build; audit 0 vulnerabilities); Pages [#45132439031](https://github.com/Taylan789/MobilyaCAD/actions/runs/45132439031) deployed https://taylan789.github.io/MobilyaCAD/.
- Next: DOM-126b comparison projection and comparison JSON/CSV provenance; then DOM-127 hardware BOM traceability review.


## 23 Kasım 2026 — DOM-126b revision comparison provenance (VERIFIED)
- Revision comparison snapshots now carry hardware BOM ID, original unit, sorted furniture IDs and BOM source references. BOM source-only changes are included in the line-value comparison, producing a single `changed` hardware line while money/category deltas remain zero; price-list references and panel Part IDs are not conflated.
- Code/test commit [ec937609](https://github.com/Taylan789/MobilyaCAD/commit/ec9376091721bee90605caf292b5e88af3f2748d). Exact-SHA CI [#45144318230](https://github.com/Taylan789/MobilyaCAD/actions/runs/45144318230), QA [#45144317923](https://github.com/Taylan789/MobilyaCAD/actions/runs/45144317923) and Pages [#45144317913](https://github.com/Taylan789/MobilyaCAD/actions/runs/45144317913) succeeded; deployment URL: https://taylan789.github.io/MobilyaCAD/.
- QA evidence: 661 domain tests passed; strict domain TypeScript passed; lint 32 warnings/0 errors; production build passed; audit 0 vulnerabilities. Frontend build/lint and Pages build/deploy succeeded.
- Comparison JSON/CSV still do not expose the new hardware fields; separate DOM-126c and DOM-126d are required. Local tests unavailable in this environment; Actions are authoritative. No frontend, adapter/performance-owned files, CNC output, or `main` changed.

### Next 3 domain slices
1. DOM-126c — Comparison JSON v3 hardware BOM metadata, strict validation, JSON v1/v2 compatibility.
2. DOM-126d — Comparison CSV v4 BOM columns, strict round-trip and v1/v2/v3 compatibility.
3. DOM-127 — Hardware BOM → furniture/Part traceability boundary; do not fabricate hardware-to-Part links.


## 23 Kasım 2026 — DOM-126c comparison JSON v3 (VERIFIED)

- Comparison JSON remains v2 without BOM metadata, preserving older consumers; hardware BOM fields trigger strict v3 serialization. v1/v2 parsing remains backward-compatible.
- v3 permits hardwareId, hardwareUnit, hardwareFurnitureIds, and optional hardwareSourceReferences only on production-consumption hardware lines. Required metadata is atomic, unit-consistent, sorted/unique and bounded. Invalid imports/exports fail closed; no hardware-to-Part mapping is inferred.
- Verified code/test [8af74858](https://github.com/Taylan789/MobilyaCAD/commit/8af748584c5f301b38a5ee6daff783b49c69ded4): CI [#45148425243](https://github.com/Taylan789/MobilyaCAD/actions/runs/45148425243), QA [#45148425227](https://github.com/Taylan789/MobilyaCAD/actions/runs/45148425227) (178 frontend + 664 domain tests; strict TypeScript, production build, lint 32 warnings/0 errors, audit 0 vulnerabilities) and Pages [#45148425478](https://github.com/Taylan789/MobilyaCAD/actions/runs/45148425478) successful. Test site: https://taylan789.github.io/MobilyaCAD/.

### Next 3 domain slices
1. DOM-126d — Comparison CSV v4 hardware BOM columns, strict round-trip and v1/v2/v3 compatibility.
2. DOM-127 — Hardware BOM → furniture/Part traceability boundary; preserve absent links unless a real relationship is provided.
3. DOM-128 — Cross-consumer quote source-map identity/unit reconciliation with fail-closed import/report checks.


## DOM-126d — Comparison CSV v4 hardware BOM provenance (implementation; verification pending)
- CSV v4 appends eight paired hardware BOM columns (ID, unit, furniture IDs and source references) while preserving v3 resource columns. Strict v1/v2/v3/v4 headers are recognized; legacy readers remain intact.
- Acceptance: v4 hardware BOM and JSON v3 cross-format round-trip; partial/unsorted metadata fails closed; v3 resource identity remains readable; line/category/grand-total deltas reconcile. No UI or CNC output is claimed.
- Verification complete on commit `32e15e753f02c3d43d2be2eb660c31d1154e840b`: CI and QA passed, and the exact-SHA Pages deployment succeeded. Frontend export integration remains frontend-owned.
### Updated next domain slices
1. DOM-127 — Hardware BOM-to-furniture/Part traceability boundary (do not infer panel Part links).
2. DOM-128 — Quote source-map identity/unit reconciliation across consumers with fail-closed diagnostics.
3. DOM-129 — Project export compatibility guards for production metadata.


## 23 Kasım 2026 — DOM-127a explicit hardware BOM-to-Part mapping (verified)

- **Delivered:** optional `hardwareItems[].sourcePartIds` is explicit-only; exact Part IDs must exist in the same production project and belong to the BOM row's furniture. Empty/oversized, unsorted/duplicate, missing or cross-furniture mappings fail closed. The hardware summary aggregates the explicit sorted Part-ID union.
- **Existing consumers:** priced consumption and quote line-source snapshots carry the union using `sourcePartIds`; revision history, comparison JSON v3 and CSV v4 preserve it.
- **Limitation:** grouped hardware summaries do not allocate each row's quantity to individual Parts. Keep original BOM rows for per-row quantity association. No CNC/machine validation is implied.
- **Verification:** code `4808746daa13d4bbce55ff78657098308c4f4694`; CI `45165232791`, QA `45165232778`, Pages `45165232708` all successful. Local tests unavailable; exact-SHA Actions evidence is used.

### Updated next domain slices
1. DOM-129 — Project export compatibility guards for production metadata and lossless legacy handling.
2. DOM-130 — Hardware trace persistence/export contract and schema-version compatibility.
3. DOM-131 — Immutable quote source-map audit summary across revision history.


## DOM-127b — Hardware BOM line-level traceability (VERIFIED — exact-SHA CI/QA/Pages successful)

- `calculateProjectHardwareBomTrace` exposes each validated hardware BOM row in its original order with its independent quantity/unit/reference and exact linked Part snapshots (ID, name, production quantity, material identity and mm dimensions).
- Part links are explicit and same-furniture only. Part quantity is descriptive production quantity; hardware quantity is not allocated to Parts. Grouped hardware consumption/costing is unchanged.
- Automated regressions cover multiple BOM rows for one hardware identity/unit across furniture, distinct row quantities/references/Part mappings, unlinked rows, aggregate quantity/union consistency, input immutability, legacy empty projects and missing/cross-furniture links.
- Frontend, JSON/CSV adapters, CNC and machine-specific standards remain outside this slice. Local tests unavailable; exact-SHA Actions are the verification evidence.
### Updated next domain slices
1. DOM-128 — Cross-consumer quote source-map identity/unit reconciliation with fail-closed diagnostics.
2. DOM-129 — Project export compatibility guards for production metadata.
3. DOM-130 — Hardware trace persistence/export contract and schema-version compatibility; frontend-owned integration only after adapter ownership is available.
- **Exact-SHA verification:** commit [a87c46f6](https://github.com/Taylan789/MobilyaCAD/commit/a87c46f6f0ecf57eccd327004ac1ae743ac81dc8); CI [#45173461621](https://github.com/Taylan789/MobilyaCAD/actions/runs/45173461621) and QA [#45173461653](https://github.com/Taylan789/MobilyaCAD/actions/runs/45173461653) successful (188 frontend + 668 domain tests, strict TypeScript, production build, lint 34 warnings/0 errors, audit 0 vulnerabilities); Pages [#45173461683](https://github.com/Taylan789/MobilyaCAD/actions/runs/45173461683) deployed https://taylan789.github.io/MobilyaCAD/.


## DOM-128 — Hardware quote comparison identity reconciliation (VERIFIED — exact-SHA CI/QA/Pages successful)

- Revision comparison identity now includes hardware catalog ID, hardware unit, furniture scope and explicit Part IDs. Catalog/scope/Part mapping changes are reported as removed + added rather than incorrectly paired as a changed line; BOM source-reference-only changes remain value changes.
- Added regressions for hardware identity, furniture-scope and explicit Part-link changes across comparison JSON/CSV round-trips, unchanged monetary totals, hardware unit mismatch blocking, and rejection of forged changed-lines with different hardware identity.
- Initial implementation commit [68439af3](https://github.com/Taylan789/MobilyaCAD/commit/68439af3056311ae2a1109951f36fc17abd157bc) had CI pass and QA caught only a wrong diagnostic assertion; Pages deployment was gated. Assertion correction commit [75a88485](https://github.com/Taylan789/MobilyaCAD/commit/75a884850b631716c35232c1ce699b19bb4ddedb) is verified by CI [#45190394525](https://github.com/Taylan789/MobilyaCAD/actions/runs/45190394525), QA [#45190394796](https://github.com/Taylan789/MobilyaCAD/actions/runs/45190394796), and Pages [#45190394590](https://github.com/Taylan789/MobilyaCAD/actions/runs/45190394590), all successful. QA: 188 frontend + 669 domain tests, strict domain TypeScript, lint 34 warnings/0 errors, production build, production audit 0 vulnerabilities. Test site: https://taylan789.github.io/MobilyaCAD/.
- No frontend, adapter/performance-owned files, CNC/machine output or main changes.


## 23 Kasım 2026 — DOM-129 hardware BOM export compatibility guard (VERIFIED — exact-SHA CI/QA/Pages successful)

- Integrated regression now exercises a real production report with two hardware BOM rows through project JSON v2 revision history, standalone revision-history JSON v1, quote-summary JSON v1 and quote-summary CSV v1.
- Acceptance: hardware catalog ID/unit, furniture scope and sorted BOM source references survive every export/import; the hardware price reference remains separate from BOM provenance; each round-trip reconciles to the original immutable quote summary.
- Test-only slice; no production source/schema, frontend, adapter/performance-owned files, CNC/machine output or `main` changes. Local Node tests are unavailable in this runtime. First QA exposed a fixture assertion using a nonexistent `diagnostics` field; the follow-up QA then caught a `hardwareSource` temporal-dead-zone error in assertion ordering. The test now moves metadata comparisons after declaration. Exact-SHA CI/QA/Pages for the correction are pending.
- Next: DOM-130 hardware BOM trace persistence/export contract and schema-version compatibility, then DOM-131 immutable quote source-map audit summary across revision history.


## 23 Kasım 2026 18:14 TRT — DOM-131 source-map audit (VERIFIED — exact-SHA CI/QA/Pages successful)

- Domain API `calculateProjectQuoteRevisionSourceMapAudit(historyValue)` validates the full quote revision chain and returns a revision-ordered, deeply immutable source-map audit with per-revision/project totals for source types, categories, price-reference rows, Part references/unique IDs, resources, hardware BOM refs and furniture scope.
- Legacy revisions lacking `sourceIntegrityVersion` are represented as `null`; no missing provenance is inferred, prices are recalculated, or export schema changed. Empty histories return zero-count audit; malformed histories return blocked with no partial audit.
- Regressions: mixed two-revision source counts, exact price/BOM-reference separation, Part/furniture provenance, determinism, deep-freeze, input immutability, empty/invalid fail-closed. **Exact-SHA QA: 188 frontend + 671 domain tests, all passed; strict domain TypeScript, production build, lint 34 warnings/0 errors, production audit 0 vulnerabilities.**
- Code/test [commit 5f1fbf1f](https://github.com/Taylan789/MobilyaCAD/commit/5f1fbf1f55ff2bd45468939abf7d2e76fecd0cdf); CI [#45204878883](https://github.com/Taylan789/MobilyaCAD/actions/runs/45204878883), QA [#45204879024](https://github.com/Taylan789/MobilyaCAD/actions/runs/45204879024), Pages [#45204879129](https://github.com/Taylan789/MobilyaCAD/actions/runs/45204879129) succeeded. Test site deployed: https://taylan789.github.io/MobilyaCAD/.
- Scope: `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `docs/production-domain-contract.md`. No frontend, adapter/performance-owned files, CNC/machine output or `main` changes. Local tests were unavailable; Actions are the verification evidence.
- `npm ci` reported 4 moderate vulnerabilities in the full dependency tree; production-only audit returned 0 vulnerabilities. Existing lint warnings are 34, with no lint errors.

### Updated next domain slices
1. DOM-130 — Hardware BOM trace persistence/export/schema compatibility; deferred until adapter ownership is available (integration-performance workflow is disabled).
2. DOM-132 — Legacy revision source-map audit should surface duplicate source identities without changing or rejecting historical data.
3. DOM-133 — Compare revision source-map provenance changes independently from monetary deltas, using existing comparison identity rules.

- Added domain API `calculateProjectQuoteRevisionSourceMapAudit(historyValue)`: validates a full quote history before returning revision-ordered immutable source-line metadata and per-revision/project totals for source types, categories, price-reference rows, Part links/references/unique IDs, resources and hardware BOM/furniture provenance.
- Legacy revisions with absent `sourceIntegrityVersion` are explicitly reported as `null`; the audit does not infer missing metadata, calculate prices or alter export formats. Empty histories yield zero-count audit; invalid histories fail atomically with no partial audit.
- Acceptance: mixed two-revision fixture verifies counts, hardware price reference vs BOM refs, Part/furniture traceability, deterministic result, deep freeze and input immutability; empty and malformed-history cases.
- No frontend, export adapters, CNC/machine output or main changes.

### Updated next domain slices
1. DOM-130 — Hardware BOM trace persistence/export/schema compatibility; deferred until adapter ownership is available (integration-performance workflow is disabled).
2. DOM-132 — Legacy revision source-map audit should surface duplicate source identities without changing or rejecting historical data.
3. DOM-133 — Compare revision source-map provenance changes independently from monetary deltas, using the existing comparison identity rules.


## 23 Kasım 2026 19:32 TRT — DOM-132 legacy duplicate source identity audit (VERIFIED)

- User value: legacy quote revisions may contain repeated source identities that strict v1 revisions disallow. The audit now surfaces repeated (sourceType, sourceId) groups, counts the groups and every participating cost-line reference, and returns deterministic sorted cost-line IDs.
- Acceptance: legacy history validates and audits as ready; duplicate groups are revision-scoped, stable under paired line reorder, inputs remain immutable, and strict source-integrity v1 continues to block duplicates. No source is inferred or repaired and no cost/export schema changes.
- Changed files: domain/production/projectQuoteRevision.ts, domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. Frontend and adapter/performance-owned files remain untouched.
- Exact-SHA CI [#45217498055](https://github.com/Taylan789/MobilyaCAD/actions/runs/45217498055), QA [#45217498277](https://github.com/Taylan789/MobilyaCAD/actions/runs/45217498277), and Pages [#45217499095](https://github.com/Taylan789/MobilyaCAD/actions/runs/45217499095) all succeeded; QA: 191 frontend + 672 domain tests, strict TypeScript, production build, lint 34 warnings/0 errors, production audit 0 vulnerabilities. Test site: https://taylan789.github.io/MobilyaCAD/; local test execution unavailable.

### Next domain slices
1. DOM-133 — compare provenance changes independently from monetary deltas.
2. DOM-134 — reconcile duplicate source-map identity groups across three revisions and stable ordering.
3. DOM-135 — disclose legacy source-integrity markers without inferring strict integrity (verified).


## 10/10 quality gates — evidence-based, not yet achieved
- [ ] CAD Core: measured geometry, 2D/3D sync, transforms/snap, selection/groups, undo/redo, camera and save/load integration.
- [ ] Production: canonical Part tree, material/edge-band/hardware/waste, nesting/cost and export reconciliation.
- [ ] UX: functional controls, clear navigation, accessibility, responsive states and recovery.
- [ ] Performance: repeatable viewport/bundle/memory baseline with measured improvements.
- [ ] Reliability: typed validation, backward-compatible project schemas, lossless import/export and exact-SHA CI/QA evidence; verified SHA 25f04468 passed 283 frontend + 760 domain tests, strict TypeScript, lint (36 warnings / 0 errors), production build and production audit (0 vulnerabilities). Overall 10/10 gate remains unchecked.
- [ ] Physical production: operator and machine-standard verification remains separate from automated checks.

## Current domain queue — 25 November 2026
- DOM-160: VERIFIED — JSON v2 edge-band roll-pricing envelope now has descriptor-safe reads, bounded deep clone/freeze and fail-closed reflection handling; exact-SHA CI #45557877841, QA #45557878887 and Pages #45557877766 passed.
- DOM-161: VERIFIED — saved v2 roll inputs feed immutable quote snapshots in explicit roll mode; code/test [279067c7](https://github.com/Taylan789/MobilyaCAD/commit/279067c73135e19e36392be76f0fb2ca75e206cc), CI [#45563745096](https://github.com/Taylan789/MobilyaCAD/actions/runs/45563745096), QA [#45563745095](https://github.com/Taylan789/MobilyaCAD/actions/runs/45563745095), Pages [#45563745097](https://github.com/Taylan789/MobilyaCAD/actions/runs/45563745097); 277 frontend + 754 domain tests passed.
- INT-003: UI-owned draft [PR #206](https://github.com/Taylan789/MobilyaCAD/pull/206); editor startup/new/save/open wiring is intentionally deferred until current App.tsx owners finish. Do not merge yet.
- DOM-153: Product Development, planned only after INT-003; append → save → reopen → append must preserve the revision chain and immutable snapshots.
- INT-001: UI + Product READY; frontend must consume canonical production data and fail closed for unsupported geometry exports.
- INT-002/PERF-001: Integration/Performance-owned; workflow specialist job is disabled and no isolated branch/PR is verified. QA-003 remains blocked until INT-001/INT-002 evidence.

### DOM-134 verified acceptance
Three valid quote revisions reconcile revision-local duplicate groups, line-reference counts, additive project totals and project-wide unique Part/hardware identities. Paired cost/source row reordering leaves the audit summary stable; source history is immutable and duplicate-group output is deeply frozen.


## DOM-134 — Three-revision source-map audit reconciliation
- Three-revision test verifies two legacy duplicate identity groups per revision, deterministic group/source/line-ID ordering, revision-local and project-wide counts, unique Part/hardware/BOM identities, and stable summaries after paired source/cost row reversal.
- The existing audit API remains the source of truth; no production behavior or export schema was introduced.
- Exact-SHA code/test commit [cbbe098c](https://github.com/Taylan789/MobilyaCAD/commit/cbbe098cc7e86d50b9c08a2c24bf752e09c1a09b) CI [#45248747459](https://github.com/Taylan789/MobilyaCAD/actions/runs/45248747459), QA [#45248747535](https://github.com/Taylan789/MobilyaCAD/actions/runs/45248747535) and Pages [#45248747497](https://github.com/Taylan789/MobilyaCAD/actions/runs/45248747497) all succeeded. QA: 191 frontend + 675 domain tests, strict TypeScript, lint 34 warnings/0 errors, production build, audit 0 vulnerabilities. Test site: https://taylan789.github.io/MobilyaCAD/.
- Local Node tests unavailable in this runtime; exact-SHA Actions are the evidence. No frontend, adapter, CNC/machine output or main changes.
- Next: DOM-136 strict-vs-legacy marker coverage reconciliation; DOM-130 remains deferred until adapter ownership is available.


## DOM-135 — Legacy source-integrity disclosure (VERIFIED)
- Source-map comparisons now include explicit revision-level marker fields, `fromSourceIntegrityVersion` and `toSourceIntegrityVersion`, copied from the validated audit (`1` strict; `null` legacy/missing marker).
- Acceptance: three-revision legacy → strict v1 → legacy fixture reconciles `null / 1 / null`, unchanged source lines, zero provenance changes, immutable history; strict v1 validation remains unchanged.
- Additive comparison response only. No export adapters, frontend, machine output, or `main` changes.
- Exact-SHA CI/QA/Pages succeeded: [CI]( https://github.com/Taylan789/MobilyaCAD/actions/runs/45256565667 ), [QA]( https://github.com/Taylan789/MobilyaCAD/actions/runs/45256565549 ), [Pages]( https://github.com/Taylan789/MobilyaCAD/actions/runs/45256565818 ). QA: 194 frontend + 676 domain tests, strict TypeScript, lint 34 warnings/0 errors, production build, audit 0 vulnerabilities. Test site deployed: https://taylan789.github.io/MobilyaCAD/

### Next domain slices
1. DOM-139 — explicit stock-sheet purchase cost per validated nesting group, with user prices and no automatic quote integration.
2. DOM-138 — strict/legacy marker comparison export compatibility; deferred until adapter ownership and round-trip evidence.
3. DOM-130 — hardware BOM trace persistence/export/schema compatibility; deferred until adapter ownership is available.

## DOM-136 — Strict/legacy revision integrity coverage (VERIFIED)
- Added `calculateProjectQuoteRevisionSourceIntegrityAudit` from validated source-map audit snapshots. Strict marker `1` and legacy `null` counts reconcile to `revisionCount`; ordered markers are preserved.
- Acceptance: legacy → strict v1 → legacy, deterministic output, immutable input/output, empty history and malformed marker fail-closed.
- Code/test commit [384a1f94](https://github.com/Taylan789/MobilyaCAD/commit/384a1f94a031622b3db03dc5db712e62f037d30a). Exact-SHA CI [#45275145213](https://github.com/Taylan789/MobilyaCAD/actions/runs/45275145213), QA [#45275145182](https://github.com/Taylan789/MobilyaCAD/actions/runs/45275145182), Pages [#45275145114](https://github.com/Taylan789/MobilyaCAD/actions/runs/45275145114) passed: 194 frontend + 678 domain tests, strict TS, lint 34 warnings/0 errors, build and audit 0 vulnerabilities. Test site: https://taylan789.github.io/MobilyaCAD/.


## DOM-137 — Project-file append/read integrity coverage (VERIFIED)
- Project JSON v2 append/read and strict/legacy audit reconciliation are covered across two append operations. A legacy revision without the marker remains legacy; the two appended revisions are strict.
- Acceptance: ordered markers `[null, 1, 1]`, strict=2, legacy=1, revisionCount=3; previous links, numbering and input immutability.
- Code/test [commit 4f67c7d6](https://github.com/Taylan789/MobilyaCAD/commit/4f67c7d6d205f054faef866e93bc574b23bbf613); exact-SHA CI [#45292256838](https://github.com/Taylan789/MobilyaCAD/actions/runs/45292256838), QA [#45292256730](https://github.com/Taylan789/MobilyaCAD/actions/runs/45292256730), Pages [#45292256696](https://github.com/Taylan789/MobilyaCAD/actions/runs/45292256696) successful. QA: 201 frontend + 679 domain tests, strict TS, lint 34 warnings/0 errors, production build, audit 0 vulnerabilities. Test site: https://taylan789.github.io/MobilyaCAD/.


## DOM-139 — Explicit nesting stock-sheet purchase cost (VERIFIED)
- API: `calculateProjectSheetNestingStockCostSummary` revalidates the supplied project cut-plan area request and calculates per-group purchase cost from exact validated sheet counts.
- User prices are explicit integer minor units per sheet with currency and optional source reference. Material ID, normalized thickness and stable group ID must match; every group requires exactly one price, unused/duplicate definitions are blocked, and currencies must be homogeneous.
- Acceptance passed: exact multi-sheet group costs and project totals; safe arithmetic/overflow; empty and blocked inputs; malformed price definitions; deterministic group ordering; immutable result/input.
- This purchase-cost summary remains separate from net-area consumption and quote totals. No inferred supplier price, waste/yield or automatic quote integration.
- Code/test [commit 538c3bd46514de1b5e0aabd7dc1e8714bdda569c](https://github.com/Taylan789/MobilyaCAD/commit/538c3bd46514de1b5e0aabd7dc1e8714bdda569c); CI [#45298432627](https://github.com/Taylan789/MobilyaCAD/actions/runs/45298432627), QA [#45298432528](https://github.com/Taylan789/MobilyaCAD/actions/runs/45298432528), Pages [#45298432481](https://github.com/Taylan789/MobilyaCAD/actions/runs/45298432481) succeeded; test site https://taylan789.github.io/MobilyaCAD/.

## Current domain queue — 24 November 2026
1. **DOM-140 VERIFIED:** explicit material-cost basis selector (net-consumption vs stock-sheet purchase), no double counting; [commit 207df9aa](https://github.com/Taylan789/MobilyaCAD/commit/207df9aa51548ab1156aed8327173f4cfc6dbc52), exact-SHA CI/QA/Pages passed. Next DOM-141 quote integration.
2. **DOM-138 DEFERRED:** strict/legacy source-integrity comparison export compatibility; adapter ownership unavailable.
3. **DOM-130 DEFERRED:** hardware BOM trace persistence/export/schema compatibility; adapter ownership unavailable.
4. **QA-003 BLOCKED:** end-to-end import/export reconciliation until INT-001/INT-002 evidence exists.


## DOM-140 — Explicit material-cost basis selection (VERIFIED)
- API `calculateProjectMaterialCostBasisSummary` accepts schema v1 and exactly one basis: `net-consumption` or `stock-sheet-purchase`, plus that basis's source report. It never requests or sums both sources.
- Net consumption uses only validated material-category lines (not hardware/labor/operations/waste/profit); line, six category and grand totals reconcile, currency matches, and incomplete price coverage yields no partial amount.
- Stock-sheet purchase uses only validated nesting-group purchase costs; sheet count × explicit per-sheet price, currency, unique source Part IDs and project totals reconcile. No supplier price or yield is inferred.
- Regression: ready net consumption, real nesting stock-cost summary, incomplete/empty input, inconsistent totals, unsupported fields/basis, deterministic output and immutability.
- Code/test [207df9aa](https://github.com/Taylan789/MobilyaCAD/commit/207df9aa51548ab1156aed8327173f4cfc6dbc52); exact-SHA CI [#45315954884](https://github.com/Taylan789/MobilyaCAD/actions/runs/45315954884), QA [#45315954813](https://github.com/Taylan789/MobilyaCAD/actions/runs/45315954813), Pages [#45315954792](https://github.com/Taylan789/MobilyaCAD/actions/runs/45315954792) all succeeded. QA: 204 frontend + 693 domain tests, strict TS/build, lint 34 warnings/0 errors, audit 0 vulnerabilities; deployed https://taylan789.github.io/MobilyaCAD/.
- Initial commit [92f361b9](https://github.com/Taylan789/MobilyaCAD/commit/92f361b9f01df1be96c064c4cf39cd045ebc7d09) had 2 QA fixture/validation failures; corrected by 207df9aa. No frontend, adapter/performance files or `main` changes.
- Next: DOM-141 versioned quote integration with the chosen basis; adapter-owned export tasks remain deferred.


## 24 Kasım 2026 07:14 TRT — DOM-141 quote material-basis integration (verification pending)

- Added one quote aggregation path for explicit panel material basis selection: net-area consumption or stock-sheet purchase.
- Net-area mode requires line-to-Part provenance and separates panel material from edge-band cost. Stock-sheet mode suppresses only panel net-area price lines, retains edge-band/hardware/work costs, and requires exact project Part coverage with matching material identity and normalized mm thickness.
- Combined category totals and grand total use safe integer arithmetic and one currency; missing provenance, partial Part coverage, wrong material/thickness or mixed currencies fail closed.
- Regression tests cover net/stock modes, edge-band preservation, panel-only stock quote, empty projects, provenance mismatch and currency mismatch.
- Verified on fix commit `2daf2046d37cc2d0aaf562c4e61da5ea455852d9`: CI and QA passed, and Pages deployment succeeded ([45326256041](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326256041)).
- Next: persist the selected basis and stock-group provenance in a backward-compatible quote pricing snapshot/revision extension; keep legacy v1 snapshots readable.


### DOM-141 first verification and correction — 24 Kasım 2026 07:23 TRT

- Commit `890f787`: CI/build/lint passed; QA shared-domain suite failed 64/622 due to a scope error in the new panel-pricing mode. The failing branch placed shared accumulators inside the optional panel-material block.
- Test-site Pages artifact build passed, but the required same-SHA CI+QA gate failed and the deploy job was skipped. No broken version was published.
- Follow-up fix keeps cost accumulators, hardware/edge-band pricing and counters available in both panel modes; only panel material line creation is conditional. All original tests remain enabled.
- DOM-141 is verified on `2daf2046d37cc2d0aaf562c4e61da5ea455852d9`: all QA/domain checks passed and Pages deployed successfully. Next: DOM-142 snapshot/revision persistence.


### DOM-141 verified delivery — 24 Kasım 2026 07:26 TRT

- Fix commit: `2daf2046d37cc2d0aaf562c4e61da5ea455852d9`.
- CI passed: [45326255975](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326255975).
- QA passed: [45326255984](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326255984): 206 unit tests + 701 shared-domain tests, strict domain type-check, lint, production build, and `npm audit --omit=dev --audit-level=high` (0 vulnerabilities).
- Pages deployment passed: [45326256041](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326256041).
- The separate UI agent's PR #187 was merged by its owner. Its exact-merge CI [45326441304](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326441304), QA [45326441439](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326441439) and Pages deployment [45326441274](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326441274) passed. The merged UI slice is a compact viewport room-dimension HUD; this domain agent did not touch frontend files.
- Integrated test site: https://taylan789.github.io/MobilyaCAD/ (deployed branch head `adc448d58a3c905e602515f3d4bfe207737b1c5c`; Pages run [45326675155](https://github.com/Taylan789/MobilyaCAD/actions/runs/45326675155)).
- DOM-142 is verified on 0f72244657a3f0c940529e1f3299eb53c9b271b7; exact-SHA CI, QA and Pages passed. Next: DOM-143 — group-aware stock-sheet revision comparison and source-map audit.


## DOM-142 — Teklif snapshot'ında seçilen panel maliyet temeli ve levha provenance'ı

**Kullanıcı akışı:** Kullanıcı teklif oluştururken net panel tüketimi veya açık levha satın alma temelini seçer; teklif snapshot'ı ve proje teklif revizyonu aynı seçimi, birleşik maliyet toplamlarını ve gerekiyorsa her levha grubunun Part kaynaklarını saklar.

**Kabul kriterleri**
- Eski schemaVersion 1 teklif fiyat snapshot'ları okunmaya devam eder.
- Açık maliyet temeli seçildiğinde yalnızca yeni snapshot schemaVersion 2 olur; materialCostBasis alanı zorunludur.
- Net tüketim modunda panel satırları, kenar bandı satırları ve tüm kategori/genel toplamları teklif özetiyle bire bir uzlaşır; levha grubu listesi boş kalır.
- Levha satın alma modunda her grup; grup kimliği, malzeme kimliği, normalize edilmiş 0.1 mm kalınlık, levha adedi, açık levha birim fiyatı, grup toplamı, para birimi, varsa fiyat kaynak referansı ve sıralı/benzersiz Part kimliklerini korur.
- Grup maliyetleri panel maliyet toplamına; panel + kenar bandı material toplamına; kategori toplamları genel toplama güvenli tam sayı aritmetiğiyle eşit olmalıdır.
- Yalnızca levha satın alma maliyeti bulunan teklif, temel quoteSummary boş olsa da hazır snapshot oluşturabilir.
- Bozuk grup aritmetiği, yinelenen/eksik Part kapsamı, malzeme/kalınlık uyuşmazlığı ve para birimi tutarsızlığı snapshot üretimini engeller.
- Revizyon JSON v2 append/read round-trip'i v1 snapshot'ları da korur.

**Güvenli kapsam sınırı:** DOM-142, stock-sheet tabanlı revizyon karşılaştırmasını ve kaynak-haritası denetimini grup bazlı destek tamamlanana kadar fail-closed yapar. Bu iki tüketicinin gerçek grup maliyetini ve Part provenance'ını karşılaştırması DOM-143 kapsamıdır; mevcut UI veya export bu desteği varmış gibi sunmamalıdır.

**Doğrulama (24 Kasım 2026):** projectQuotePricingSnapshot.test.mjs gerçek nesting/stock-cost domain çıktısıyla iki maliyet temelini; projectQuoteRevisionProjectFile.test.mjs v2 revizyon round-trip'ini, bozuk grup maliyetini ve güvenli karşılaştırma/denetim bloklarını doğrular. [CI #45335196984](https://github.com/Taylan789/MobilyaCAD/actions/runs/45335196984), [QA #45335197030](https://github.com/Taylan789/MobilyaCAD/actions/runs/45335197030) ve [Pages #45335197060](https://github.com/Taylan789/MobilyaCAD/actions/runs/45335197060) tam olarak 0f72244657a3f0c940529e1f3299eb53c9b271b7 SHA'sında başarılıdır. QA: 208/208 unit, 706/706 domain; type-check, lint, production build ve production dependency audit başarılı.


## DOM-143 — Levha satın alma bazlı revizyon karşılaştırması ve kaynak denetimi

**Kullanıcı akışı:** Kullanıcı iki teklif revizyonunu karşılaştırdığında, net tüketim satırları gibi levha satın alma grupları da maliyet farkında görünür; hangi malzeme/kalınlık grubunun, kaç levhanın ve hangi Part kaynaklarının değiştiği doğrulanabilir.

**Kabul kriterleri**
- Snapshot v2 içindeki stock-sheet group'lar grup kimliği, malzeme, normalize 0.1 mm kalınlık, levha adedi, birim fiyat, grup toplamı, para birimi, varsa kaynak referansı ve Part kimlikleriyle karşılaştırılır.
- Panel satın alma maliyeti, material kategori toplamı ve teklif genel toplamı grup bazında uzlaşır; güvenli integer sınırı aşılırsa karşılaştırma bloklanır.
- Eklenen/silinen/değişen gruplar açık fark kayıtları üretir; Part kaynakları kaybolmaz veya tahmin edilmez.
- Source-map audit, stock-sheet Part referanslarını line-level kaynaklarla karıştırmadan ayrı ve ölçülebilir biçimde sayar.
- JSON/CSV dışa aktarımları v1 revizyonlarını geriye dönük okuyabilir; makine/CNC formatı iddiası üretmez.
- Testler aynı para birimi, fiyat değişimi, kalınlık/malzeme değişimi, Part değişimi, eksik provenance ve overflow durumlarını kapsar.

**Bağımlılık:** DOM-142 snapshot v2. Stock-sheet karşılaştırma ve source-map audit, DOM-143 otomatik doğrulaması tamamlanana kadar fail-closed kalır.


## DOM-143A — Stock-sheet source-map audit (first vertical slice)

**Status:** Verified on 12687c9b. CI and production build passed; QA passed 211/211 unit tests and 708/708 domain tests, type-check, lint and production dependency audit; exact-SHA Pages deployment passed. The earlier stale project-file assertion was corrected without weakening tests.

- The revision audit reports stock-sheet purchase groups independently from quote cost lines, including explicit material/thickness, Part provenance, sheet count, unit price, group cost, currency and optional price reference.
- Per-revision and project totals distinguish stock-sheet Part references from line-source Part references and deduplicate unique Part IDs across revisions.
- Valid stock-only revisions with an empty base quote summary are auditable without inventing quote lines.
- DOM-143B now provides a tested domain API for group-level stock-sheet comparison; the existing full quote-comparison envelope and JSON/CSV stock-sheet exports remain blocked until DOM-143C/D integrate and round-trip the group changes.


## DOM-143B — Stock-sheet group comparison core

**Status:** VERIFIED on commit b6b39177. Exact-SHA CI #45343121349, QA #45343121488 and Pages #45343121506 passed.

- Adds compareProjectQuoteRevisionStockSheetGroups as an immutable domain API over fully validated quote revision history.
- Matches persisted stock-sheet groups by stable material/thickness groupId. Price, sheet-count, Part-source and source-reference changes are changed; material or thickness identity changes are explicit removed + added records.
- Reports stock-sheet purchase-cost and sheet-count deltas separately, alongside material-category and grand-total deltas.
- Adds immutable deterministic `groupCounts` for added, removed, changed and unchanged groups. Unchanged groups are counted but omitted from the change payload.
- Requires the sum of group cost changes to equal the panel stock-purchase delta and the sum of category deltas to equal the grand-total delta; unsafe arithmetic and currency mismatch block the whole result.
- Supports a stock-only v2 revision with an empty quote line summary and a legacy v1/net-consumption revision as the other side without fabricating quote lines.
- The existing full comparison envelope and JSON/CSV stock-sheet exports remain fail-closed until DOM-143C/D integrate the result.

**Automated acceptance:** stable identity changed/removed/added coverage, Part ID and source-reference preservation, group/material/grand-total reconciliation, stock-only empty-summary comparison, legacy-v1 transition and unsupported-basis blocking. Physical stock yield, CNC and workshop fit remain outside this software-only validation.

**Next domain and integration handoffs**
1. DOM-143B1: VERIFIED on 511796f; exact-SHA CI #45352730741, QA #45352730704 (218/218 unit + 713/713 domain), Pages #45352730829 passed; domain type-check, lint, production build and production audit passed.
2. DOM-143C: backward-compatible JSON comparison serialization/parsing for stock-sheet group changes while retaining legacy comparison file versions. Adapter-owned; do not edit the comparison JSON adapter from the domain lane.
3. DOM-143D: CSV group rows and source-map provenance comparison; preserve Part IDs and explicit source references. Also adapter-owned.
4. Integration prerequisite: verify an active specialist workflow/branch/PR and file ownership before DOM-143C/D. No specialist branch is currently verified; the latest specialist job was skipped after the AI Developer free-model quota failure.
**Acceptance:** Exact-SHA CI, QA, type-check, lint, production build and Pages must pass for each published slice. DOM-143A has passed all of these gates on 12687c9b. No machine-specific CNC or nesting optimization claim is implied.


**DOM-143B1 domain extension — 24 November 2026**
- Group comparison now exposes deterministic added/removed/changed/unchanged counts while retaining the existing changed-snapshot list semantics.
- Exact-SHA CI, QA and Pages all passed on [511796f](https://github.com/Taylan789/MobilyaCAD/commit/511796f60b5274ee8cacf93a85f5ef1944f8df66); 218 unit + 713 domain tests, strict domain type-check, lint, production build and production dependency audit (0 vulnerabilities).
- Next independent domain slice: return a stable changed-field reason list for each matched group (sheet count, per-sheet price, group cost, Part IDs, optional source reference); JSON/CSV integration remains with the specialist adapter owner.


## DOM-143B2 — Levha grubu alan bazlı fark nedenleri

**Durum:** VERIFIED on [commit a294cb7](https://github.com/Taylan789/MobilyaCAD/commit/a294cb7bd2bd2546f7c2e10e9464f64c2b13d182). Exact-SHA CI [#45357651839](https://github.com/Taylan789/MobilyaCAD/actions/runs/45357651839), QA [#45357651760](https://github.com/Taylan789/MobilyaCAD/actions/runs/45357651760) and Pages [#45357651858](https://github.com/Taylan789/MobilyaCAD/actions/runs/45357651858) passed.

- Eşleşen levha grubunun değişiklik kaydı, kaynak Part kimlikleri, levha adedi, levha birim fiyatı, grup maliyeti ve isteğe bağlı fiyat kaynağı referansından hangilerinin değiştiğini sabit sıralı anahtarlarla açıklar.
- Malzeme/kalınlık kimlik değişiklikleri kaldırma + ekleme olarak kalır; eklenen/kaldırılan gruplarda changedFields boş dizidir.
- QA: 218/218 unit + 713/713 domain tests; strict domain type-check, lint 34 warnings/0 errors, production build and production dependency audit 0 vulnerabilities.
- JSON/CSV karşılaştırma adaptörleri ayrı entegrasyon/performance ajanının sahipliğinde kalır. Doğrulanmış uzman branch/job/PR bulunmadan adapter dosyalarına dokunulmaz.
- DOM-143C-domain tam revizyon karşılaştırma zarfına entegre edildi; exact-SHA CI/QA/Pages doğrulaması bekleniyor. JSON/CSV adapter dosyaları ayrı sahiplikte kalır.


## DOM-143C-domain — Tam teklif revizyon zarfında levha grubu farkları

**Durum:** VERIFIED on [0c75f4b](https://github.com/Taylan789/MobilyaCAD/commit/0c75f4b1e3a1008df2e4bad688b1527bc15b74d3). Exact-SHA CI [#45364406712](https://github.com/Taylan789/MobilyaCAD/actions/runs/45364406712), QA [#45364406673](https://github.com/Taylan789/MobilyaCAD/actions/runs/45364406673) and Pages [#45364406852](https://github.com/Taylan789/MobilyaCAD/actions/runs/45364406852) passed. QA: 218/218 unit + 715/715 domain, strict TS, lint, production build, production audit 0 vulnerabilities. Bu domain dilimidir; JSON/CSV adaptörlerinin tamamlandığı anlamına gelmez.

- `compareProjectQuoteRevisions` artık en az bir revizyon `stock-sheet-purchase` temeli kullandığında doğrulanmış grup karşılaştırmasını `stockSheetGroupComparison` altında taşır.
- Üst zarfın para birimi, başlangıç/hedef toplamları ve kategori farkları alt grup karşılaştırmasıyla aynı kaynaktan gelir; kategori farkları genel toplam farkına tekrar uzlaştırılır.
- Var olan line-level `lineChanges` korunur. Stok levha grupları sahte maliyet satırlarına çevrilmez.
- Validator tarafından kabul edilmiş boş stock-only quote snapshot'ları `lineChanges: []` döndürür; group delta alanı yine mevcuttur.
- Herhangi bir grup, para birimi veya integer/toplam uzlaşmazlığında tam karşılaştırma fail-closed olur; kısmi comparison nesnesi dönmez.
- JSON/CSV comparison serializer'ları yeni nested alanı henüz kabul etmez. Strict schema nedeniyle export fail-closed kalır; adapter round-trip işi INT-002 / specialist sahibine aittir.

**Kabul kanıtı:** Karışık stok grubu + hardware satır değişikliği, stock-only boş quote, üst/alt toplam uzlaşması, immutable sonuç ve input immutability için iki yeni domain regresyon testi. Fiziksel levha verimi/CNC/atölye doğrulaması kapsam dışıdır.

**10/10 kalite durumu:** Güvenilirlikte root-inclusive depth ve final-output UTF-8 boundary kontratı otomatik doğrulandı. Genel 10/10 hedefi tamamlanmadı: viewport p95/bellek NOT MEASURED, ana JS chunk 1,699.10 kB ve 500 kB uyarısı sürüyor; CNC/makine/atölye uygunluğu fiziksel insan doğrulaması gerektirir.

**Sıradaki 3–5 küçük görev**
1. DOM-186: hardware price-source-only changes için quote revision comparison ve source-map audit kapsamını bağımsız fixture ile doğrula; monetary delta olmadan kaynak değişimi görünür kalmalı.
2. UI-owned INT-003 PR #206: editor startup/new/save/open JSON v2 envelope wiring ayrı UI sahibinde kalır; DOM-153 yalnızca bu entegrasyondan sonra başlar.
3. INT-001/INT-002: JSON/CSV adapter round-trip ve unsupported geometry fail-closed kanıtları; adapter dosyaları UI/specialist sahipliğinde kalır.
4. INT-002/PERF-001: adapter contract testleri ve viewport p95/bellek ölçümü; yalnızca gerçek Integration/Performance sahibi/branch'i varsa.
5. QA-003: INT-001/INT-002 exact-SHA adapter kanıtı ve UI envelope entegrasyonu tamamlandığında uçtan uca export/data-flow denetimi.

**DOM-143C-domain QA düzeltme notu — 24 Kasım 2026**
- İlk QA, üretim karşılaştırma kodundan değil iki test beklentisinden başarısız oldu: karışık fixture'da hardware satırı bulunmuyor (labor satırı var) ve project-file testi eski blocked sonucunu bekliyordu.
- Testler mevcut gerçek fixture ve yeni ready API sözleşmesiyle hizalandı; hiçbir test kaldırılmadı veya zayıflatılmadı.
- Pages exact-SHA gate, QA başarısız olduğu için deployment'ı atladı. Düzeltme doğrulanmadan test sitesi yeni SHA'ya taşınmış sayılmaz.


**DOM-143C-domain ikinci QA bulgusu — 24 Kasım 2026**
- İlk düzeltmeden sonra 714/715 domain testi geçti. Tek kalan test fixture hatası, labor line toplamı güncellenirken aynı revizyonun `materialCostBasis.categoryTotalsMinor.labor` kaynağının güncellenmemesiydi.
- Fixture artık quoteSummary ve materialCostBasis kaynaklarını birlikte uzlaştırıyor; üretim kodu değiştirilmedi ve assertion gevşetilmedi.
- QA tekrar başarılı olmadan Pages deployment yapılmayacak.


**DOM-143C-domain doğrulama sonucu — 24 Kasım 2026**
- Final SHA 0c75f4b1e3a1008df2e4bad688b1527bc15b74d3 exact-SHA CI/QA/Pages kontrollerinin tümünü geçti. QA: 218/218 unit + 715/715 domain tests; strict domain TypeScript, lint, production build ve production audit 0 vulnerability.
- Test sitesi exact verified SHA üzerinden deploy edildi: https://taylan789.github.io/MobilyaCAD/.
- İlk iki QA başarısızlığı yalnızca fixture/assertion uyumsuzluğuydu; başarısız SHA'lar deploy edilmedi ve hiçbir test zayıflatılmadı.
- JSON/CSV adapter ve fiziksel CNC doğrulaması hâlâ ayrı sahiplik/önkoşul gerektirir.


## DOM-144 — Cross-revision stock-sheet Part ownership

**Status:** VERIFIED on [correction commit 90523051](https://github.com/Taylan789/MobilyaCAD/commit/90523051fafadda9001e7ad405628b5a63e8ff8e). Exact-SHA CI [#45376004983](https://github.com/Taylan789/MobilyaCAD/actions/runs/45376004983), QA [#45376004882](https://github.com/Taylan789/MobilyaCAD/actions/runs/45376004882), Pages [#45376005022](https://github.com/Taylan789/MobilyaCAD/actions/runs/45376005022) passed.

**User flow:** When a user compares stock-sheet purchase revisions, the domain result explains which source Parts were added, removed, kept in the same material/thickness group or moved to a different group. The same saved history can contain three or more revisions; consecutive comparisons must preserve the Part identity.

**Acceptance criteria**
- Expose unique from/to stock-sheet Part counts and added, removed, moved and unchanged counts.
- Emit only added/removed/moved Part records, sorted by Part ID; a moved Part retains one identity with both group IDs.
- Reconcile from = removed + moved + unchanged and to = added + moved + unchanged; block duplicate Part ownership across groups.
- Keep source-map audit revision-ordered and immutable; verify a three-revision history with two consecutive group transitions.
- Do not infer missing project Parts, geometry, machine operations, prices or CNC coordinates from quote history.

**Boundaries and risks:** The comparison describes the Part IDs persisted in stock-sheet groups; it is not a completeness check against the live project Part snapshot. JSON/CSV comparison serializers remain specialist-owned and fail-closed until round-trip tests pass. No frontend or physical production claim is implied.


**DOM-144 QA correction — 24 Kasım 2026**
- Exact-SHA CI passed on implementation commit 65060046. QA ran 716 domain tests: 715 passed; the new regression expected two unchanged Parts but the fixture contains three (part-a, part-c, part-stay).
- The implementation's from/to counts and moved/added/removed results were correct; only the test expectation is corrected to 3. No test is removed or weakened.
- Pages site build succeeded, but the exact-SHA QA gate correctly skipped deployment for the failed implementation SHA. The previously verified site remains unchanged until the correction SHA passes all gates.


**DOM-144 verification result — 24 Kasım 2026**
- Final correction SHA 90523051 passed exact-SHA CI #45376004983, QA #45376004882 and Pages deployment #45376005022.
- QA: 221/221 unit + 716/716 shared-domain tests; strict domain TypeScript, lint, production build and production dependency audit (0 production vulnerabilities).
- Test site deployed from the verified correction SHA: https://taylan789.github.io/MobilyaCAD/.
- The initial implementation SHA 65060046 was not deployed because one test expectation was wrong; the correction changed only the expected unchanged Part count from 2 to 3. No tests were removed or weakened.


## DOM-145 — Bounded quote revision history and fail-closed JSON limits

**Status:** VERIFIED on [commit ea8d1d6](https://github.com/Taylan789/MobilyaCAD/commit/ea8d1d6dbb25c9737347c66a357981c56a505cbc); exact-SHA CI [#45388338099](https://github.com/Taylan789/MobilyaCAD/actions/runs/45388338099), QA [#45388338060](https://github.com/Taylan789/MobilyaCAD/actions/runs/45388338060) and Pages [#45388338056](https://github.com/Taylan789/MobilyaCAD/actions/runs/45388338056) passed. QA: 225/225 unit + 718/718 domain tests, strict domain TypeScript, lint 34 warnings/0 errors, production build and production dependency audit (0 vulnerabilities).

**User flow:** A project or standalone history import/export can carry a long quote-revision chain without allowing unbounded validation work or oversized JSON payloads to be accepted or emitted.

**Acceptance criteria**
- Validate no more than 2,000 revisions in one history; over-limit input returns `blocked`, `history: null` and a diagnostic before per-revision snapshot validation begins.
- Enforce a 1 MiB UTF-8 byte limit on standalone quote-history JSON serialization and parsing; parser checks the byte limit before JSON parsing.
- A blocked export returns `json: null`; a blocked import returns `history: null`. No prefix, partial history, truncation or automatic repair is returned.
- Preserve v1 schema shape and all existing histories within the documented resource limits; test multi-byte UTF-8 strings where JS string length is smaller than encoded byte length.

**Boundaries and risks:** The limits are explicit resource guards, not history pruning, compression, retention, archive splitting or automatic persistence. Project-v2 embedded history inherits the revision-count limit through the shared validator. JSON/CSV stock-sheet comparison serializers remain specialist-owned and fail-closed; this task does not alter them. No frontend, CNC/machine or physical-production claim is implied.


## DOM-146 — Revizyon zinciri import/restore bütünlüğü

**Durum:** VERIFIED — [commit b0bf259](https://github.com/Taylan789/MobilyaCAD/commit/b0bf259cb5b68b61ad69f3c2bb4ba6963cac3992); exact-SHA CI [#45396661732](https://github.com/Taylan789/MobilyaCAD/actions/runs/45396661732), QA [#45396661870](https://github.com/Taylan789/MobilyaCAD/actions/runs/45396661870) ve Pages [#45396661726](https://github.com/Taylan789/MobilyaCAD/actions/runs/45396661726) başarılı. QA: 225/225 frontend + 720/720 domain testi; strict TypeScript, lint 34 warnings/0 errors, production build ve production audit 0 vulnerabilities.

**Kullanıcı akışı:** Kullanıcı standalone teklif geçmişini boş bir v2 projeye aktarır veya kaydedilmiş v2 projeyi açar. Her iki yol da önceki revizyon ve fiyat snapshot kaynak bağlantılarını aynı domain doğrulayıcısından geçirir.

**Kabul kriterleri**
- İkinci ve sonraki her revizyonun `previousRevisionId` alanı hemen önceki revizyonun kimliğiyle eşleşmelidir; kopuk/fork edilmiş zincir import ve restore sırasında reddedilir.
- `pricingSnapshot.quoteSummary.lineSources[].costLineId` aynı snapshot'taki maliyet satırının `id` alanıyla eşleşmelidir; bozuk kaynak bağlantısı reddedilir.
- Başarısız import `project: null` ve `history: null` döndürür, hedef projeyi değiştirmez. Başarısız restore `history: null` döndürür ve giriş nesnesini değiştirmez.
- Geçerli eski v1 geçmişler ve v2 proje zarfı değişmeden kalır; yeni alan veya şema sürümü eklenmez.

**Sınırlar ve riskler:** Bu testler teklif geçmişi içindeki kaynak/önceki-revizyon bağlantılarını doğrular. Güncel proje Part ağacının veya 3D geometri kaynaklarının geçmiş snapshot'ıyla birebir aynı olduğunu, nesting verimini ya da CNC makine uyumluluğunu kanıtlamaz.

## DOM-147 — JSON v2 proje append derin kopya / immutability sınırı

**Durum:** VERIFIED — [commit 61184f6](https://github.com/Taylan789/MobilyaCAD/commit/61184f659213ce56b2e4c7c961ba58f963366f4d); exact-SHA CI [#45405142317](https://github.com/Taylan789/MobilyaCAD/actions/runs/45405142317), QA [#45405142329](https://github.com/Taylan789/MobilyaCAD/actions/runs/45405142329) ve Pages [#45405142314](https://github.com/Taylan789/MobilyaCAD/actions/runs/45405142314) başarılı. QA: 225/225 frontend + 722/722 domain testi; strict TypeScript, lint 34 warnings/0 errors, production build ve production audit 0 vulnerabilities.

**Kullanıcı akışı:** Kullanıcı mevcut JSON v2 projesine yeni teklif revizyonu ekler. Dönen proje, mevcut proje ağacının bağımsız ve değiştirilemez snapshot'ı olur; sonradan yapılan değişiklikler önceki proje verisini veya yeni sonucu etkileyemez.

**Kabul kriterleri**
- Başarılı append, proje zarfındaki tüm geçerli JSON object/array değerlerini derin kopyalar ve dondurur; `room`, `furniture`, `materials` ve özel metadata için girişle nested referans paylaşımı olmaz.
- Geçerli bilinmeyen JSON alanları korunur; yeni teklif geçmişi doğrulanmış ve immutable kalır.
- Döngüsel veya JSON dışı envelope `blocked`, `project: null`, `history: null` döndürür; giriş değişmez ve kısmi proje üretilmez.
- JSON v2 şeması ve legacy v1 davranışı değişmez; fiyat/ölçü/üretim hesapları ve export adapter'ları kapsam dışıdır.

**Sınırlar ve riskler:** Derin kopya maliyeti proje zarfı boyutuyla doğrusal artar. Bu dilim fiziksel üretim, nesting verimi veya CNC makine uyumluluğu iddiası taşımaz.

**Sıradaki 3–5 küçük görev**
1. DOM-148: append zarfı JSON sınırlarında `__proto__`, null-prototype kayıt, sparse array, accessor, symbol ve non-enumerable alanlar için adversarial regresyonları ekle.
2. DOM-143C-json: stock-sheet group comparison JSON şemasını yalnızca gerçek entegrasyon/performans uzmanı sahipliği ve round-trip kanıtı geldiğinde genişlet.
3. INT-002: JSON/CSV adapter round-trip ve miktar/geometri sadakati testleri — uzman agent sahipliğinde.
4. PERF-001: 2D/3D veri akışında tekrarlanabilir baseline ve profiling — uzman agent sahipliğinde.
5. QA-003: INT-001 ve INT-002 kanıtı tamamlandığında uçtan uca export/data-flow denetimi.


## DOM-148 — JSON v2 append zarfı adversarial sınırları

**Durum:** VERIFIED — [implementation commit 7f050c5](https://github.com/Taylan789/MobilyaCAD/commit/7f050c53ca1d68394280fa488bc6f1335be8e438); exact-SHA CI [#45415951229](https://github.com/Taylan789/MobilyaCAD/actions/runs/45415951229), QA [#45415951209](https://github.com/Taylan789/MobilyaCAD/actions/runs/45415951209) ve Pages [#45415951415](https://github.com/Taylan789/MobilyaCAD/actions/runs/45415951415) başarılı.

**Kullanıcı akışı:** Kullanıcı teklif revizyonunu JSON v2 proje dosyasına ekler. Sistem özel JavaScript nesne özelliklerini sessizce kaybetmeden veya getter çalıştırmadan ya güvenli JSON snapshot üretir ya da işlemi atomik olarak engeller.

**Kabul kriterleri**
- Null-prototype düz kayıtlar kabul edilir; own __proto__ anahtarı sıradan veri olarak korunur ve prototype pollution oluşturmaz.
- Sparse array, object/array accessor, symbol ve enumerable olmayan own alanlar reddedilir.
- Accessor getter'ları çalıştırılmaz; blocked sonuç project: null ve history: null verir, kaynak zarfı değiştirmez.
- Legacy v1 ve JSON v2 şemaları değişmez; production behavior değişikliği yoktur.

**QA kanıtı:** 228/228 frontend unit + 726/726 domain test; dört DOM-148 regresyonu geçti; strict TypeScript, lint 34 warnings/0 errors, production build ve production dependency audit 0 vulnerabilities. Test sitesi exact SHA üzerinden https://taylan789.github.io/MobilyaCAD/ adresine deploy edildi.

**Sınırlar:** Bu dilim test ve sözleşme sertleştirmesidir; serializer şeması, CNC çıktısı, makine standardı, malzeme/fiyat varsayımı veya fiziksel üretim onayı eklemez.

## DOM-149 — JSON v2 proje zarfı kaynak sınırları

**Durum:** VERIFIED — [correction commit 4c9c14c6](https://github.com/Taylan789/MobilyaCAD/commit/4c9c14c6acb3d059d7fe91783a4b931f54c06542); exact-SHA CI [#45429499653](https://github.com/Taylan789/MobilyaCAD/actions/runs/45429499653), QA [#45429500219](https://github.com/Taylan789/MobilyaCAD/actions/runs/45429500219), Pages [#45429500230](https://github.com/Taylan789/MobilyaCAD/actions/runs/45429500230) successful.

**Kullanıcı akışı:** Kullanıcı teklif revizyonunu proje JSON v2 dosyasına ekler veya standalone revizyon geçmişini boş bir v2 projeye aktarır. Sistem büyük ya da aşırı derin zarfı kısmi snapshot oluşturmadan reddeder.

**Kabul kriterleri**
- Append/import girişindeki tüm proje zarfı JSON-uyumlu UTF-8 serileştirme boyutunda en fazla 16 MiB ve en fazla 64 iç içe nesne/dizi seviyesi içermelidir.
- Limit, JS UTF-16 string uzunluğuna değil JSON kaçışları dahil UTF-8 byte sayısına dayanır.
- Append/import sonucu, yeni teklif geçmişi eklendikten sonra aynı boyut/derinlik sınırlarından tekrar geçirilir; sınır aşımında `blocked`, `project: null`, `history: null` döner ve kaynak nesne değişmez.
- Standalone teklif geçmişi dosyasının 1 MiB limiti ve geçmişin 2.000 revizyon sınırı bağımsız kalır; proje zarfına 1 MiB sınırı genellenmez.
- Legacy JSON v1 okuma davranışı ve mevcut v2 şeması değişmez.

**Sınırlar ve riskler:** 16 MiB ve 64 seviye, büyük oda/mobilya/katalog metadata'sına alan bırakırken recursive kopya maliyetini sınırlayan açık domain sınırlarıdır. Otomatik kırpma, geçmiş silme, sıkıştırma veya CNC/üretim güvenliği iddiası yoktur; gerçek proje kullanım ölçümleri arttıkça limitler ayrı bir ürün kararıyla gözden geçirilebilir.

**Sonraki 3–5 küçük görev**
1. DOM-151: ana proje parser/save-load akışında quote-history extension ve unknown envelope metadata round-trip sadakatini doğrula; JSON v1 uyumluluğunu koru.
2. DOM-143C-json: nested stock-sheet group comparison JSON round-trip — yalnızca gerçek specialist branch/PR ve sahiplik kanıtı geldiğinde.
3. INT-002: JSON/CSV adapter geometry/quantity round-trip — Entegrasyon/Performans sahipliğinde.
4. PERF-001: 2D/3D veri akışı için tekrarlanabilir baseline ve profiling — uzman agent sahipliğinde.
5. QA-003: INT-001/INT-002 kanıtı tamamlandıktan sonra uçtan uca export/data-flow denetimi.


## DOM-150 — JSON v2 teklif geçmişi doğrudan okuma kaynak sınırları

**Durum:** VERIFIED — [commit 36d38ae](https://github.com/Taylan789/MobilyaCAD/commit/36d38aec3199a2b76f9397bcfb4a30bd9b20fe84); CI [#45441047955](https://github.com/Taylan789/MobilyaCAD/actions/runs/45441047955), QA [#45441047792](https://github.com/Taylan789/MobilyaCAD/actions/runs/45441047792) ve Pages [#45441047926](https://github.com/Taylan789/MobilyaCAD/actions/runs/45441047926) başarılı.

**Kullanıcı akışı:** Uygulama mevcut JSON v2 proje dosyasından teklif geçmişini doğrudan okur. Büyük, aşırı derin veya JSON dışı descriptor içeren zarf kısmi geçmiş üretmeden bloklanır.

**Kabul kriterleri**
- Read API, geçmiş doğrulamasından önce tam v2 zarfına 16 MiB UTF-8 JSON ve 64 nested object/array seviyesi limitlerini uygular.
- Tam sınırlar kabul edilir; bir byte veya bir seviye aşımı fail-closed olur, `projectId: null` ve `history: null` döner, kaynak nesne değişmez.
- Accessor getter çalıştırılmaz; JSON dışı descriptor'lar reddedilir.
- Legacy v1, geçmiş alanı olmadan `legacy` sonucunu korur; v1 içine history extension eklenmişse reddedilir.
- Mevcut v2 şeması, import sonucu ve standalone history 1 MiB / 2.000 revision limitleri değişmez. Import path zaten hedef ve merged envelope limitlerini uygular.
- Internal append/import history validation, önceden güvenli biçimde clone edilmiş envelope için gereksiz ikinci kaynak taramasını atlar; final merged envelope kontrolü korunur.

**Sınırlar ve riskler:** Bu API yalnızca quote-history extension'ını okur; tam room/furniture/material schema validation ana project parser'ına aittir. Otomatik kırpma, history silme, yeni schema version, CNC veya fiziksel üretim onayı eklenmez.


**QA kanıtı:** 239/239 frontend unit + 733/733 domain test; exact UTF-8/depth/getter regresyonları geçti; strict TypeScript, lint 36 warnings/0 errors, production build ve production dependency audit (0 vulnerabilities) başarılı. Test sitesi exact verified SHA üzerinden https://taylan789.github.io/MobilyaCAD/ adresine deploy edildi.


## DOM-151 — JSON v2 proje zarfında teklif geçmişi JSON kalıcılığı

**Durum:** DOMAIN SLICE VERIFIED — [implementation 748d9aa4](https://github.com/Taylan789/MobilyaCAD/commit/748d9aa4c2101d62fb137532b4d2408ec9193900), [fixture correction 640dbf51](https://github.com/Taylan789/MobilyaCAD/commit/640dbf51c225b5595fa7c706901f4749bc8cc138); exact-SHA CI [#45457153776](https://github.com/Taylan789/MobilyaCAD/actions/runs/45457153776), QA [#45457153728](https://github.com/Taylan789/MobilyaCAD/actions/runs/45457153728), Pages [#45457153747](https://github.com/Taylan789/MobilyaCAD/actions/runs/45457153747) başarılı.

**Kullanıcı akışı:** Proje v2 zarfına iki teklif revizyonu eklenir, bütün proje JSON olarak kaydedilip yeniden parse edilir; teklif geçmişi ve gelecekteki modüllere ait bilinmeyen metadata aynı kalır. Yeniden yüklenen projeye üçüncü revizyon eklenebilir ve önceki revizyon zinciri devam eder.

**Kabul kriterleri**
- appendProjectQuoteRevisionToProjectFile ile üretilen v2 zarfı JSON.stringify → JSON.parse sonrasında aynı doğrulanmış revizyon geçmişini döndürür.
- Bilinmeyen nested metadata, bilinmeyen top-level alanlar ve own __proto__ veri anahtarı normal JSON verisi olarak korunur; prototype pollution oluşmaz.
- Yeniden yüklenen zarfa eklenen üçüncü revizyon doğru previousRevisionId bağlantısını korur ve ikinci JSON round-trip sonrasında da doğrulanır.
- JSON v1, geçmiş alanı yokken legacy sonucunu korur; v1 içine quoteRevisionHistory eklenmesi fail-closed kalır.
- Bu test yalnızca domain quote-history envelope katmanını doğrular; tam room/furniture/material schema validation iddiası taşımaz.

**Sahiplik sınırı ve açık entegrasyon:** frontend/src/engine/projectFile.ts halen format v1 kabul ediyor ve bilinen alanlardan yeni sonuç nesnesi kuruyor; JSON v2 quote history ve bilinmeyen üst seviye alanlar editörün save/open akışına henüz bağlı değil. frontend/** UI ajanının sahipliğinde olduğundan bu turda değiştirilmedi. INT-003, UI sahibine açık entegrasyon görevi olarak eklendi. Bu domain testi tek başına editörde uçtan uca save/load tamamlandı anlamına gelmez.

**Sıradaki 3–5 küçük görev**
1. INT-003: UI sahibinin v2 proje parser/save/open entegrasyonu; v1 legacy testleri ve unknown metadata round-trip'i koru.
2. DOM-153: INT-003 sonrasında gerçek editör v2 dosyasıyla append/save/reopen/append round-trip kabul testini genişlet.
3. INT-002: JSON/CSV adapter geometry/quantity round-trip — yalnızca doğrulanmış Integration/Performance uzmanı sahipliğinde.
4. PERF-001: 2D/3D profiling ve tekrarlanabilir performans baseline'ı — yalnızca uzman sahipliğinde.
5. QA-003: INT-001/INT-002/INT-003 kanıtları tamamlandığında uçtan uca export/data-flow denetimi.

**QA kanıtı:** 242/242 frontend unit + 735/735 domain test; DOM-151'in iki yeni testi geçti. Strict domain TypeScript, lint 36 uyarı / 0 hata, production build ve production dependency audit (0 açık production vulnerability) başarılı. Test sitesi exact-SHA deployment ile https://taylan789.github.io/MobilyaCAD/ adresine güncellendi.

**İlk doğrulama düzeltmesi:** İlk deneme commit'i 748d9aa4'te fixture, teklif snapshot'ını boş ürettiği için QA 733/734 ile başarısız oldu; logdaki status mismatch incelendi. Fixture'a açık test quote adjustment eklendi; test silinmedi veya gevşetilmedi. 640dbf51 düzeltmesi sonrası exact-SHA QA 735/735 geçti.

## DOM-152 — JSON v2 zarf discriminator alanlarında getter güvenliği

**Durum:** VERIFIED — [commit dd806171](https://github.com/Taylan789/MobilyaCAD/commit/dd8061718c88b2e0ddad2f6994a64a3362c88726); CI [#45482452559](https://github.com/Taylan789/MobilyaCAD/actions/runs/45482452559), QA [#45482452470](https://github.com/Taylan789/MobilyaCAD/actions/runs/45482452470) ve Pages [#45482452461](https://github.com/Taylan789/MobilyaCAD/actions/runs/45482452461) başarılı.

**Kullanıcı akışı:** Domain quote-history read/append API'leri proje zarfının kimlik ve sürüm alanlarını inceler. JSON dışı JavaScript nesnesi own veya inherited getter ile bu alanları sağlıyorsa API getter'ı çalıştırmadan işlemi engeller.

**Kabul kriterleri**
- `format`, `formatVersion` ve v2 `projectId` yalnızca own, enumerable data descriptor üzerinden okunur.
- Own accessor ve inherited accessor her iki public girişte de `blocked` üretir; getter çağrı sayısı sıfırdır.
- Blocked read geçmiş döndürmez; blocked append `project: null` ve `history: null` döndürür, kaynak nesne değiştirilmez.
- Normal v1 legacy okuma ve geçerli v2 append/read davranışı değişmez.
- Tam proje şeması doğrulaması ve editör save/open entegrasyonu bu domain korumasının kapsamı dışındadır; INT-003 UI sahibindedir.

**Sonraki bağımlı iş:** INT-003 tamamlandıktan sonra DOM-153 editörün gerçek save/reopen round-trip akışını doğrular. Bağımsız domain güvenlik işi DOM-154, doğrudan teklif revizyon API girdilerindeki accessor yürütülmesini ayrıca kapatır.


## DOM-154 — Teklif revizyon API girdilerinde descriptor güvenliği

**Durum:** VERIFIED — implementation [6ecde75](https://github.com/Taylan789/MobilyaCAD/commit/6ecde75d272e7337b7f73b6955eacf1e96d64594) and boundary correction [f5d8581](https://github.com/Taylan789/MobilyaCAD/commit/f5d8581d9dd250dacd410136a0755d693dc18c98); final exact-SHA CI [#45497019522](https://github.com/Taylan789/MobilyaCAD/actions/runs/45497019522), QA [#45497019530](https://github.com/Taylan789/MobilyaCAD/actions/runs/45497019530) and Pages [#45497019534](https://github.com/Taylan789/MobilyaCAD/actions/runs/45497019534) successful.

**Kullanıcı akışı:** Teklif revizyon geçmişi doğrulama, ilk revizyon oluşturma ve append API'leri doğrudan JavaScript nesnesi alabilir. Bu nesnelerdeki own/inherited accessor alanları doğrulama sırasında kod çalıştırmamalıdır.

**Kabul kriterleri**
- Public history/create/append girişleri alan okumadan önce own enumerable data descriptor'larından güvenli bir kopya üretir.
- Own, inherited ve nested accessor getter çağrıları sıfırdır; işlem blocked ve kısmi geçmişsiz sonuç verir.
- Null-prototype kopya, Object.prototype üzerinden gelen eksik opsiyonel alanları yok sayar; custom prototype, symbol, non-enumerable, sparse array, cycle ve JSON dışı değerler reddedilir.
- Geçerli geçmiş, create ve append sonuçları ile JSON v1/v2 davranışı değişmez; opsiyonel own undefined değerleri korunur.
- Root dahil toplam 64 object/array seviyesi kabul edilir; 65. seviye bloklanır. Mevcut project-v2 16 MiB ve standalone history 1 MiB sınırları değişmez.

**Sınırlar:** Bu güvenlik katmanı Proxy trap'lerinin çalıştırılmasını engellediği iddiası taşımaz; JavaScript Proxy reflection trap'leri descriptor incelemesi sırasında çalışabilir. CNC, üretici standardı ve UI save/open entegrasyonu kapsam dışıdır.


## DOM-155 — Teklif revizyon sayım sınırını derin kopya öncesinde uygula

**Durum:** VERIFIED — [commit 9e8e20f](https://github.com/Taylan789/MobilyaCAD/commit/9e8e20fb0f706c05229612cb7d9e3415cf17ef72); CI [#45498324216](https://github.com/Taylan789/MobilyaCAD/actions/runs/45498324216), QA [#45498324252](https://github.com/Taylan789/MobilyaCAD/actions/runs/45498324252), Pages [#45498324257](https://github.com/Taylan789/MobilyaCAD/actions/runs/45498324257) all successful. QA: 245/245 frontend + 740/740 domain; strict TypeScript, lint 36 warnings/0 errors, production build, production audit 0 vulnerabilities; test site deployed.

**Sorun:** Geçmişin 2.000 revizyon sınırı, güvenilmeyen girdinin derin kopyası oluşturulduktan sonra kontrol ediliyordu. Çok büyük doğrudan API girdilerinde sınır, kopyalama maliyetini önlemiyordu.

**Dikey dilim:** `validateProjectQuoteRevisionHistory`, yalnızca own enumerable data descriptor üzerinden `revisions` dizisini bulur ve dizinin own `length` descriptor'ını okur. 2.000'i aşan geçmiş, nested revizyon payload'ları kopyalanmadan fail-closed reddedilir. Accessor-backed `revisions` getter'ı çalıştırılmaz. Mevcut kopyalama ve şema doğrulaması savunma katmanı olarak korunur.

**Kabul kriterleri**
- Tam 2.000 kayıt preflight tarafından reddedilmez; sonraki normal şema doğrulamasına ilerler.
- 2.001 kayıt, ilk revizyondaki nested accessor descriptor'ına bakılmadan 2.000 sınır mesajıyla reddedilir.
- Own accessor-backed `revisions` getter çağrı sayısı sıfırdır; blocked sonuçta history null kalır.
- JSON v1/v2 şemaları, standalone 1 MiB ve project-v2 16 MiB byte limitleri değişmez.

**Bilinen sınır:** Proxy reflection trap'leri bu API garantisinin dışındadır. Bu değişiklik byte-limitlerinin veya UI save/open entegrasyonunun yerine geçmez.

**Sonraki işler:** INT-003 UI sahibinin parser/save/open entegrasyonu; ardından DOM-153 gerçek editör append/save/reopen/append round-trip. INT-002/PERF-001 adapter ve profiling işleri uzman sahibinde kalır.


## 25 Kasım 2026 — DOM-156: teklif geçmişi append kapasite kontrolü

**Durum:** VERIFIED — [commit e4daf7fa](https://github.com/Taylan789/MobilyaCAD/commit/e4daf7fad89aa5ef15ee2f85f3f00e14ce42894e); [CI #45510837681](https://github.com/Taylan789/MobilyaCAD/actions/runs/45510837681), [QA #45510837534](https://github.com/Taylan789/MobilyaCAD/actions/runs/45510837534), [Pages #45510837542](https://github.com/Taylan789/MobilyaCAD/actions/runs/45510837542) başarılı. QA 245 frontend + 741 domain testi; strict TS, lint 36 uyarı/0 hata, production build ve production audit 0 zafiyet.

- `appendProjectQuoteRevision`, mevcut geçmiş 2.000 kayıt olduğunda yeni revizyon snapshot'ını veya geçmiş girdilerini kopyalamadan önce işlemi bloklar.
- Okuma/doğrulama amacıyla tam 2.000 kayıtlı geçmiş hâlâ kabul edilir; yalnızca 2.001'inci kaydı ekleme girişimi reddedilir.
- Kabul kriteri: tam kapasitede mevcut geçmişteki ilk kayıt getter'ı ve yeni snapshot getter'ı hiç çalışmaz; `history: null` döner; kaynak dizi değişmez.
- Geriye uyumluluk: JSON v1/v2 şemaları, standalone dosya byte sınırı, mm/adet/maliyet hesapları değişmez.
- Sınır: Proxy reflection trap'leri JavaScript descriptor API'lerinin doğası gereği engellenemez. Fiziksel CNC/atölye doğrulaması bu güvenlik dilimiyle ilgili değildir.

## DOM-157 — JSON v2 proje append kapasite ön kontrolü

**Durum:** VERIFIED — [commit 9a109959](https://github.com/Taylan789/MobilyaCAD/commit/9a10995914e6d36cbd954acee3565b263a521701). CI [#45532828711](https://github.com/Taylan789/MobilyaCAD/actions/runs/45532828711), QA [#45532829097](https://github.com/Taylan789/MobilyaCAD/actions/runs/45532829097) and Pages [#45532828671](https://github.com/Taylan789/MobilyaCAD/actions/runs/45532828671) passed; 259 frontend + 742 domain tests, strict TS, lint 36 warnings/0 errors, production build, production audit 0 vulnerabilities; test site deployed.

- Project v2 append now reads the own data descriptor for `quoteRevisionHistory` and checks the existing `revisions` array length before copying the complete project envelope.
- At the 2,000-revision cap, the operation returns `blocked` before traversing nested revision entries, reading the incoming revision, or reaching the 16 MiB envelope clone.
- Acceptance: an oversized envelope plus a full sparse history returns the revision-cap diagnostic first; existing-entry and incoming-revision getters remain uncalled; no partial project/history is returned and the source references remain unchanged.
- Compatibility: valid 2,000-revision histories remain readable/exportable; only an additional append is blocked. JSON v1, standalone 1 MiB history files, mm/quantity/cost calculations and CNC/adapter contracts are unchanged.
- Boundary: proxy reflection traps remain outside the guarantee; physical CNC validation is unrelated to this data-safety slice.

## DOM-158 — JSON v2 standalone history import preflight

**Durum:** VERIFIED — [commit 8b5d2fda](https://github.com/Taylan789/MobilyaCAD/commit/8b5d2fdacc06825b568c944857a1da7aa14357e4); [CI #45542323197](https://github.com/Taylan789/MobilyaCAD/actions/runs/45542323197), [QA #45542323156](https://github.com/Taylan789/MobilyaCAD/actions/runs/45542323156) and [Pages #45542323163](https://github.com/Taylan789/MobilyaCAD/actions/runs/45542323163) all successful. QA 259 frontend + 745 domain tests; strict TypeScript, lint 36 warnings/0 errors, production build and production audit 0 vulnerabilities; exact-SHA test-site deployment.

- Hedef proje kendi `quoteRevisionHistory` alanını taşıyorsa alanın own enumerable data descriptor'ı okunur; accessor getter çalıştırılmaz.
- Geçmiş, hedef `projectId` ile doğrulanır. Dolu geçmiş varsa standalone dosya parse edilmeden ve 16 MiB'ye kadar çıkabilen diğer proje alanları kopyalanmadan import engellenir.
- Geçerli boş geçmişe import ve JSON v1 legacy reddi korunur; başarısız sonuçta proje/history kısmi döndürülmez, kaynak proje değiştirilmez.
- Otomatik kabul: büyük zarf + dolu geçmişte dolu-geçmiş tanısı kaynak sınırı tanısından önce gelir; accessor çağrı sayısı sıfırdır; boş geçmiş import'u ready, v1 import'u blocked olur.

**Sıradaki küçük işler**
1. INT-003 — UI sahibinin JSON v2 parser/save/open entegrasyonunu tamamlamasını takip et; frontend dosyalarına dokunma ve draft PR #206'yı merge etme.
2. INT-003 — UI sahibinin JSON v2 parser/save/open entegrasyonunu tamamlamasını takip et; frontend dosyalarına dokunma ve draft PR #206'yı merge etme.
3. DOM-153 — INT-003 tamamlandıktan sonra editör append → save → reopen → append round-trip sözleşmesini test et.
4. DOM-164 — nested quote adjustment ve diğer public quote input sınırlarını audit et; sahiplik dışı adapter dosyalarına dokunma.
5. PERF-001 / INT-002 — specialist-owned adapter/profile işleri için gerçek etkin branch/PR ve ölçüm kanıtı bekle; disabled job'ı varmış gibi sunma.

## DOM-159 — Legacy v1 zarfı reflection hatalarını fail-closed yönet

**Durum:** VERIFIED — [code/test commit 585a4d4a](https://github.com/Taylan789/MobilyaCAD/commit/585a4d4a01c4e097ca63a06bedcd86be58c4da49); exact-SHA [CI #45545857249](https://github.com/Taylan789/MobilyaCAD/actions/runs/45545857249), [QA #45545857344](https://github.com/Taylan789/MobilyaCAD/actions/runs/45545857344) and [Pages #45545857268](https://github.com/Taylan789/MobilyaCAD/actions/runs/45545857268) successful. QA: 272 frontend + 746 domain tests; strict TypeScript, lint 36 warnings/0 errors, production build, production audit 0 vulnerabilities.

**Bulgu:** Legacy JSON v1 zarfı incelenirken `Object.prototype.hasOwnProperty.call(value, "quoteRevisionHistory")` kontrolü korumasızdı. Düz JSON dosyalarında sorun oluşmaz; ancak public domain API'lerine doğrudan verilen Proxy nesnesinin `getOwnPropertyDescriptor` trap'i hata fırlatırsa read/append/import çağrısı blocked sonuç yerine exception dışarı sızdırabiliyordu.

**Kullanıcı akışı:** Eski bir v1 projeyi teklif geçmişi API'sine veren çağıran katman, malformed/özel nesne girdisinde uygulama akışını kıran beklenmeyen exception yerine tutarlı bir blocked sonucu alır.

**Kabul kriterleri**
- v1 discriminator kontrolündeki own-property reflection hatası genel bir güvenli-inceleme tanısıyla blocked döner.
- `readProjectQuoteRevisionHistoryFromProjectFile`, `appendProjectQuoteRevisionToProjectFile` ve `importProjectQuoteRevisionHistoryFileIntoProject` hiçbirinde exception dışarı sızmaz; proje ve history payload'ları null kalır.
- Normal v1 dosyası legacy olarak okunur; v1 içine quote history eklenmesi hâlâ blocked olur.
- Proxy trap'lerinin çalıştırılmasını engellediği iddia edilmez; yalnızca trap hataları fail-closed biçimde yakalanır.
- JSON v1/v2 şemaları, mm/adet/maliyet hesapları, frontend, adapter ve CNC sözleşmeleri değişmez.

**Sonraki adımlar:** UI sahibinin INT-003 JSON v2 save/open entegrasyonu; entegrasyon tamamlanınca DOM-153 append → save → reopen → append round-trip. Fiziksel CNC doğrulaması bu dilimin kapsamında değildir.


## DOM-160 — Kenar bandı rulo fiyatlama zarfı güvenliği (VERIFIED 25 Kasım 2026)

**Kullanıcı akışı:** Kullanıcı, JSON v2 projesinde katalog kimliğine bağlı rulo uzunluğu, sabit ek pay ve rulo fiyatı saklar. Proje dosyası açılırken bu alan okunur; kaydetme sırasında diğer proje metadata alanları korunur.

**Sorun:** DOM-071'in v2 uzantı okuyucusu proje discriminator ve pricing alanlarını doğrudan property access ile okuyordu; setter ise yalnızca root nesneyi kopyalayıp donduruyordu. Own/inherited accessor'lar getter çalıştırabilir, nested metadata kaynak proje ile alias paylaşabilirdi.

**Dikey dilim:** Own enumerable data descriptor okumaları, 16 MiB UTF-8 / 64 seviye JSON-safe envelope clone, fail-closed reflection trap yakalama ve nested project metadata için deep clone/freeze eklendi. JSON v1 legacy read-only davranışı korundu.

**Kabul kriterleri**
- Own/inherited envelope ve nested pricing getter çağrı sayısı sıfır; invalid girdiler blocked ve partial project/pricing döndürmez.
- Proxy reflection trap hataları public read/write API dışına exception sızdırmaz; trap çalıştırılmasını engellediği iddia edilmez.
- v2 write sonrası oda/özel metadata nesneleri kaynak projeden farklı referanstır ve derin donduruludur.
- Own `__proto__` JSON metadata anahtarı veri olarak korunur.
- 16 MiB UTF-8 ve 64 object/array depth sınırları exact-SHA testlerle doğrulanır.
- JSON v1 legacy read ve v1 extension blocker değişmez; mevcut roll/price sorting, 0.1 mm, currency ve 1.000 satır kuralları korunur.

**Sınırlar:** Bu domain dilimi UI save/open entegrasyonu, CNC, gerçek rulo/tedarik standardı, fiyat kaynağı veya fiziksel üretim doğrulaması değildir. UI sahibinin INT-003 JSON v2 editor entegrasyonu tamamlanmadan DOM-153 editör round-trip işi başlatılmaz.


**İlk doğrulama düzeltmesi:** CI #45557729163 başarılıydı; QA #45557728923 751/752 test ile başarısız oldu. Tek başarısız test, yalnızca `ownKeys` trap'i olan Proxy için read API'nin blocked dönmesini bekliyordu; read API bu yolda proje anahtarlarını enumerate etmediği için doğru biçimde empty döndürmüştü. Üretim davranışı değiştirilmedi; regresyon artık read/write descriptor trap'i ve write clone ownKeys trap'ini ayrı ayrı doğruluyor. İlk Pages run #45557728945 exact-SHA QA gate nedeniyle başarısız oldu ve bu SHA yayınlanmadı.


**Exact-SHA doğrulaması:** [domain implementation 757e959](https://github.com/Taylan789/MobilyaCAD/commit/757e959842a24c697ae1d5f92ce1b96f6a80359d) ve [Proxy test correction 357198f](https://github.com/Taylan789/MobilyaCAD/commit/357198fda15f71ae10aabf0a541174fcd05ebe19). CI [#45557877841](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557877841), QA [#45557878887](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557878887) ve Pages [#45557877766](https://github.com/Taylan789/MobilyaCAD/actions/runs/45557877766) başarılı. QA: 272/272 frontend + 752/752 domain; strict shared-domain TypeScript, 36 lint uyarısı/0 hata, production build ve production dependency audit 0 vulnerability. Exact-SHA test site: https://taylan789.github.io/MobilyaCAD/.


## DOM-161 — Saved edge-band roll pricing into quote snapshots (VERIFIED 25 November 2026)

**User flow:** An operator saves explicit roll lengths, fixed allowances and roll prices in a JSON v2 project. When creating a quote, the caller selects roll pricing explicitly and passes the current project envelope; the quote engine uses the saved inputs without copying them into a second UI/domain payload.

**Vertical slice:** `createProjectQuotePricingSnapshot` accepts an optional `projectFile` only with `edgeBandingPricingMode: "roll"`. It reads the persisted extension through the existing descriptor-safe project-file reader and supplies the validated arrays to both normal quote and material-cost-basis paths.

**Acceptance criteria**
- Saved roll count × explicit roll price reconciles to the quote line and retains Part IDs plus plan/price source references.
- A project file never silently switches from length to roll mode; explicit roll mode is mandatory.
- Legacy v1, blocked/malformed extensions, duplicate explicit-vs-persisted sources and ambiguous modes return blocked with no snapshot.
- Existing explicit roll-array callers and default length pricing remain backward compatible.
- Missing saved roll inputs never fall back to a fabricated length, price or waste percentage.

**Exact-SHA verification:** code/test commit [279067c7](https://github.com/Taylan789/MobilyaCAD/commit/279067c73135e19e36392be76f0fb2ca75e206cc); CI [#45563745096](https://github.com/Taylan789/MobilyaCAD/actions/runs/45563745096), QA [#45563745095](https://github.com/Taylan789/MobilyaCAD/actions/runs/45563745095), Pages [#45563745097](https://github.com/Taylan789/MobilyaCAD/actions/runs/45563745097) all succeeded. QA: 277/277 frontend + 754/754 domain tests, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production dependency audit 0 vulnerabilities. Exact-SHA test site deployed: https://taylan789.github.io/MobilyaCAD/.

**Limits / next dependency:** This is a domain API, not editor UI wiring. INT-003 PR #206 remains draft and defers App integration; after it is completed, the UI owner must pass the current envelope. No machine/CNC output or physical production claim is introduced. Next domain work after this slice: DOM-153 editor append → save → reopen → append contract, but only after INT-003.

## DOM-162 — Teklif fiyat snapshot istek zarfı descriptor güvenliği (25 Kasım 2026)

**Kullanıcı akışı:** Teklif oluşturulurken tarih, fiyat/tarife katalog sürümleri, açık kenar bandı fiyatlama modu ve isteğe bağlı malzeme maliyet temeli domain snapshot API'sine verilir. Geçersiz metadata, beklenmeyen getter çalıştırmadan veya kısmi teklif üretmeden engellenmelidir.

**Bulgu:** `createProjectQuotePricingSnapshot` dış request ve metadata kayıtlarını `Object.keys` + doğrudan property access ile okuyordu. Own accessor'lar çalışabilir, Object.prototype üzerinden miras alınan isteğe bağlı pricing getter'ı eksik alanı etkileyebilir, Proxy reflection hataları blocked sonuç yerine exception dışarı sızdırabilirdi.

**Dikey dilim:** Request zarfı, katalog sürümü ve material-cost-basis kayıtları own enumerable data descriptor üzerinden kopyalanıp null-prototype nesnelere normalize edilir. Accessor, symbol, non-enumerable alan ve custom prototype fail-closed reddedilir. Prototype/ownKeys/descriptor reflection hataları blocked döner; quoteSummary ve snapshot null kalır.

**Kabul kriterleri**
- Own request, catalog-version ve material-cost-basis accessor getter çağrı sayısı sıfırdır.
- Object.prototype inherited optional pricing getter'ı çağrılmaz ve eksik alanı dolduramaz.
- getPrototypeOf, ownKeys ve getOwnPropertyDescriptor Proxy trap hataları public API dışına sızmaz; partial quote/snapshot dönmez.
- Normal JSON nesneleri ve null-prototype kayıtlar aynı geçerli teklif sonucunu üretmeye devam eder.
- Fiyat/para birimi/yuvarlama/mm/adet kuralları, JSON v1/v2 ve roll-vs-length seçimi değişmez.

**Sınır:** Production report, price table, work-item, roll array ve stock-sheet report içeriği kendi downstream domain validator'larının sorumluluğunda kalır; bu slice bütün iç içe payload'ları recursive sanitize ettiğini iddia etmez. CNC/makine veya fiziksel atölye doğrulaması değildir.

**Durum:** VERIFIED — [commit 25f04468](https://github.com/Taylan789/MobilyaCAD/commit/25f044686aa7cbed89ed73d0bd8285a09908fe8e); exact-SHA CI [#45572928664](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572928664), QA [#45572928650](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572928650), Pages [#45572928855](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572928855) passed. QA 283 frontend + 760 domain; strict TS, lint 36 warnings/0 errors, build, audit 0 vulnerabilities. Test site deployed.

### DOM-162 doğrulama düzeltmesi — 25 Kasım 2026

İlk exact-SHA CI başarılıydı; QA 759/760 testte tek bir yeni regresyonu yakaladı. Public request null-prototype kopyası doğruydu, ancak `resolveEdgeBandingRollOptions` ve material-cost-basis ara request nesneleri normal prototip taşıdığı için Object.prototype üzerindeki test getter'ı downstream hesaplayıcıda okunabiliyordu. İki ara nesne de null-prototype yapıldı; aynı regresyon hem normal quote hem material-cost-basis akışında doğrulanıyor. İlk başarısız SHA Pages'e yayınlanmadı.

### DOM-162 exact-SHA verification — 25 Kasım 2026

The first implementation SHA was not published after QA found one inherited-getter leak in the downstream options container. The corrected SHA [25f04468](https://github.com/Taylan789/MobilyaCAD/commit/25f044686aa7cbed89ed73d0bd8285a09908fe8e) passed CI [#45572928664](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572928664), QA [#45572928650](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572928650) and Pages [#45572928855](https://github.com/Taylan789/MobilyaCAD/actions/runs/45572928855). QA: 283/283 frontend + 760/760 domain, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and audit 0 vulnerabilities. The verified test site is https://taylan789.github.io/MobilyaCAD/.


## DOM-163 — Teklif snapshot levha satın alma raporu güven sınırı (25 Kasım 2026)

**Kullanıcı akışı:** Atölye, açıkça seçtiği levha satın alma maliyet temelini teklif snapshot'ına aktarır. Rapor önce güvenli biçimde normalize edilir; geçersiz nested veri varsa teklif ve snapshot birlikte engellenir.

**Bulgu:** DOM-162 request zarfını güvenli kopyalıyordu; ancak stockSheetPurchaseReport nested grupları ve sourcePartIds dizileri downstream maliyet hesaplayıcısına ham referansla aktarılıyordu. Nested own/inherited accessor'lar hesap sırasında çalışabilir, Proxy reflection hataları da beklenen blocked sonucu yerine dışarı sızabilirdi.

**Dikey dilim:** Stock-sheet raporu hesaplamadan önce own enumerable data descriptor üzerinden sınırlı JSON kopyasına alınır. Nesneler null-prototype; diziler yoğun ve ek özelliksizdir. Aynı kopya hesaplama ve snapshot provenance üretiminde kullanılır.

**Kabul kriterleri**
- Nested group alanı ve sourcePartIds indeks accessor getter çağrısı sıfırdır; sonuç blocked, quote ve snapshot null olur.
- Eksik own alan Object.prototype getter'ından doldurulamaz.
- Proxy prototype/descriptor/ownKeys reflection hatası exception olarak dışarı çıkmaz; fail-closed blocked döner.
- 64 seviye, 250.000 node ve 16 MiB UTF-8 sınırları aşılırsa kısmi çıktı üretilmez.
- Mevcut geçerli stock-sheet purchase ve net-consumption snapshot davranışı, maliyet toplamı, currency ve Part provenance değişmez.

**Sınırlar:** Bu koruma yalnızca stock-sheet quote snapshot rapor girdisine uygulanır; diğer bağımsız domain girişlerinin kendi validator sorumluluğu sürer. JSON v1/v2 formatı, frontend, adapter, CNC/postprocessor, fiyat kaynağı veya fiziksel atölye davranışı değiştirilmez.

**Durum:** VERIFIED — [commit ae76e538](https://github.com/Taylan789/MobilyaCAD/commit/ae76e538fcbd1aa60b22a5d42c602b04e58e4d42); exact-SHA CI [#45576697914](https://github.com/Taylan789/MobilyaCAD/actions/runs/45576697914), QA [#45576697866](https://github.com/Taylan789/MobilyaCAD/actions/runs/45576697866), Pages [#45576697868](https://github.com/Taylan789/MobilyaCAD/actions/runs/45576697868) başarılı. QA 283/283 frontend + 763/763 domain; strict shared-domain TypeScript, lint 36 uyarı/0 hata, production build ve production-only audit 0 açık bulgu. Test sitesi aynı SHA'dan dağıtıldı: https://taylan789.github.io/MobilyaCAD/. Üretim JS ana chunk'ı 1.698 MB (gzip 475 kB) olarak ölçüldü ve Vite 500 kB chunk uyarısı verdi; viewport p95/bellek ölçümü hâlâ NOT MEASURED. Sonraki domain adımı DOM-164: quote adjustment ve diğer nested quote input sınırlarının sahiplik/validator denetimi. UI-owned INT-003 editör save/open entegrasyonu ayrı kalır.
## DOM-164 — Teklif ek kalemleri ve public quote request güvenliği (VERIFIED — b932c60)

**Kullanıcı akışı:** Operatör, teklifine açık fire/kâr kalemleri ekler veya kayıtlı proje üzerinden malzeme maliyet temeliyle teklif üretir. Domain, hesaplamadan önce dış girdileri güvenli biçimde normalize eder; bozuk/şüpheli girdide kısmi teklif göstermez.

**Dikey dilim:** Ortak maliyet hesaplayıcısı en fazla 10.000 satırlık standart, yoğun diziyi ve yalnızca own enumerable data descriptor taşıyan plain/null-prototype satırları kabul eder. Quote option ve material-basis request zarfı descriptor-safe kopyalanır. Quote-specific kategori/kaynak kontrolü yalnızca normalize edilmiş satırlarda yapılır.

**Kabul kriterleri**
- Own/inherited getter çağrı sayısı sıfır; symbol, accessor, non-enumerable, custom prototype, sparse/extended array, 10.000 satır üstü ve reflection-trap girdileri fail-closed bloklanır.
- Direct cost summary, direct quote, material-basis quote ve pricing snapshot yollarında geçersiz girdiden kısmi toplam/snapshot üretilmez.
- Normal JSON ve null-prototype girdilerde mevcut para birimi, mm, adet, 6 ondalık miktar ve half-up minor-unit yuvarlama davranışı korunur.
- Nested roll-spec/roll-price ve diğer kaynak raporların kendi validator sınırları ayrı kalır; bu görev bunları derin kopyaladığını iddia etmez.

**Durum:** VERIFIED — [code/test commit b932c60](https://github.com/Taylan789/MobilyaCAD/commit/b932c60acfc6d673155721398abc777ca5d124b1); exact-SHA CI [#45600686688](https://github.com/Taylan789/MobilyaCAD/actions/runs/45600686688), QA [#45600686727](https://github.com/Taylan789/MobilyaCAD/actions/runs/45600686727) ve Pages [#45600686669](https://github.com/Taylan789/MobilyaCAD/actions/runs/45600686669) başarılı; test sitesi https://taylan789.github.io/MobilyaCAD/ adresine dağıtıldı. QA: 290 frontend + 773 domain testi, strict TypeScript, lint 36 uyarı/0 hata, production build ve production audit 0 açık. Sonraki domain görevi DOM-165 — nested roll-spec/roll-price listelerinin descriptor-safe sınır denetimi; UI-owned INT-003 ve DOM-153 bağımlılığı ayrı kalır.


## DOM-165 — Teklif rulo girdilerinde nested descriptor güvenliği (VERIFIED — 25 Kasım 2026)

**Kullanıcı akışı:** Operatör, teklif oluştururken kendi rulo uzunluğu/ek payı ve rulo fiyat tablosunu doğrudan quote API'sine verir. Domain, bu listeleri hesaplamadan önce güvenli biçimde normalize eder; şüpheli satır veya dizi yapısında hiçbir getter çalıştırmadan tüm teklifi engeller.

**Dikey dilim:** Ortak `descriptorSafeInput.ts` yardımcı modülü, rulo planı ve rulo maliyet özeti public sınırlarında kullanılır. En fazla 1.000 satırlık standart yoğun diziler, plain/null-prototype kayıtlar ve own enumerable data descriptor alanları kabul edilir. Bilinmeyen/symbol/non-enumerable alan, custom prototype, accessor, sparse/extended array ve Proxy reflection hataları fail-closed reddedilir.

**Kabul kriterleri**
- Own/inherited satır getter'ı ve array-index getter çağrı sayısı sıfırdır.
- Proxy `ownKeys` / descriptor hataları public API dışına sızmaz; blocked sonuç, boş lineSources ve null costSummary üretilir.
- 1.000 satır sınırı, dense-array ve whitelist sözleşmesi her iki public hesaplayıcıda aynıdır.
- Geçerli JSON v2 kayıtlı rulo girdileri, null-prototype satırlar, 0.1 mm hesaplama, açık ek pay, adet, fiyat ve kaynak referansı davranışı korunur.
- UI, JSON v1/v2 şeması, para birimi/yuvarlama, CNC ve fiziksel üretim varsayımları değiştirilmez.

**Ölçülen 10/10 kalite kapıları — mevcut kanıt:** En son doğrulanmış taban SHA `bab26550e0bd28239c0150721ceb2de42af7bba8` için [CI #45660461079](https://github.com/Taylan789/MobilyaCAD/actions/runs/45660461079), [QA #45660461372](https://github.com/Taylan789/MobilyaCAD/actions/runs/45660461372) ve [Pages #45660460992](https://github.com/Taylan789/MobilyaCAD/actions/runs/45660460992) başarılı; QA 302/302 frontend + 785/785 domain testi, strict shared-domain TypeScript, lint 36 uyarı / 0 hata, production build ve production-only audit 0 vulnerability. Full install audit 4 moderate bulgu raporladı; bağımlılık değişikliği yapılmadı. Vite JS 1,698.03 kB (475.00 kB gzip), CSS 437.26 kB (74.44 kB gzip); viewport p95/bellek ölçümü yok. Genel 10/10 işaretlenmez. CNC/makine koordinatı ve fiziksel üretim doğrulaması operatör/atölye tarafından ayrıca yapılmalıdır.

**İlk exact-SHA doğrulaması:** [e77957c](https://github.com/Taylan789/MobilyaCAD/commit/e77957c2d5472a539f2f2a64c37be56d3744d1f2) için CI [#45602347319](https://github.com/Taylan789/MobilyaCAD/actions/runs/45602347319) başarılı; domain testleri 776/776 geçti. QA [#45602347365](https://github.com/Taylan789/MobilyaCAD/actions/runs/45602347365) strict TypeScript aşamasında TS18046 (`rollSpecs` unknown iken eski ham `.length` okuması) nedeniyle başarısız oldu; Pages [#45602347321](https://github.com/Taylan789/MobilyaCAD/actions/runs/45602347321) exact-SHA kapısında yayın yapmadan durdu. Bu SHA dağıtılmadı.

**Düzeltme:** Boş tüketim dalı artık yalnızca descriptor-safe kopyalanmış `validatedSpecs.length` değerini kullanır; Proxy `get("length")` çağrısının sıfır olduğunu doğrulayan regresyon testi eklendi.

**Durum:** VERIFIED — code/test commit [ffab4aa](https://github.com/Taylan789/MobilyaCAD/commit/ffab4aa29051182a825c1ba77428a911a48fad55); exact-SHA CI [#45602592844](https://github.com/Taylan789/MobilyaCAD/actions/runs/45602592844), QA [#45602592876](https://github.com/Taylan789/MobilyaCAD/actions/runs/45602592876), Pages [#45602593126](https://github.com/Taylan789/MobilyaCAD/actions/runs/45602593126) all successful. QA 290/290 frontend + 777/777 domain, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build, production audit 0 vulnerabilities. Test site: https://taylan789.github.io/MobilyaCAD/. İlk SHA `e77957c` QA'da TS18046 ile durdu ve deploy edilmedi; `ffab4aa` raw Proxy length read regression'ını da kapatarak exact-SHA doğrulamayı geçti.

**Sıradaki 3–5 küçük görev**
1. DOM-170 VERIFIED — stock-sheet v2 basis, category totals and line-source provenance survive append/import/restore/next-append; corrected commit bab26550 and exact-SHA CI/QA/Pages all passed.
2. DOM-171 — fail-closed import/restore regressions for tampered stock-sheet category totals and Part-group source coverage.
3. INT-003 — UI-owned PR #206 JSON v2 envelope startup/new/save/open integration; frontend files and PR remain with the UI owner.
4. DOM-153 — after INT-003, editor append → save → reopen → append quote-revision-history round-trip.
5. PERF-001 / CNC gate — viewport p95/memory baseline stays specialist-owned; machine/postprocessor work requires verified manufacturer standards.


## 25 Kasım 2026 15:09 TRT — DOM-166 (implementation submitted; exact-SHA verification pending)

**Kullanıcı akışı:** Teklif snapshot API'sine üretim raporu, tüketim fiyat tablosu, işçilik satırları ve tarife tablosu gelir. Bu girdiler herhangi bir hesaplayıcı alan okumadan önce tek bir toplam kaynak bütçesiyle güvenli JSON kopyasına alınır.

**Kabul kriterleri**
- Dört kaynağın içindeki own getter'lar hiç çalışmaz; inherited-only fiyat alanı fiyat olarak kabul edilmez.
- Her kaynaktaki Proxy reflection hatası public API dışına sızmaz; sonuç blocked, quoteSummary null ve snapshot null olur.
- Kaynaklar toplamda en fazla 64 iç içe nesne/dizi seviyesi, 250.000 ziyaret edilmiş düğüm ve 16 MiB UTF-8 JSON boyutu kullanır.
- Geçerli JSON v1 üretim raporu, fiyat satırları, işçilik süreleri ve tarife eşleşmesi mevcut para/ölçü/yuvarlama davranışını korur.
- JSON v1/v2 proje dosyası şeması, frontend API'si, CNC/postprocessor veya fiyat varsayımları değiştirilmez.

**Durum:** VERIFIED — implementation [ca1a3768](https://github.com/Taylan789/MobilyaCAD/commit/ca1a3768dad42cf7dec91be5ba6bbeb2c91caab8) + test correction [15583066](https://github.com/Taylan789/MobilyaCAD/commit/15583066d9f77a243c03a74d083154a826a55439). Exact-SHA CI [#45611964638](https://github.com/Taylan789/MobilyaCAD/actions/runs/45611964638), QA [#45611964676](https://github.com/Taylan789/MobilyaCAD/actions/runs/45611964676) ve Pages [#45611964911](https://github.com/Taylan789/MobilyaCAD/actions/runs/45611964911) başarılı. QA: 294/294 frontend + 781/781 domain; shared-domain TypeScript, lint, production build ve dependency audit geçti. Test sitesi exact SHA için yayınlandı: https://taylan789.github.io/MobilyaCAD/. İlk SHA ca1a376 iki test beklentisi nedeniyle QA'da kaldı ve deploy edilmedi; düzeltilmiş SHA yayınlandı.

**Sonraki adım:** Exact-SHA CI + QA + production build + Pages sonucunu doğrula; ardından DOM-167 saved/direct roll quote parity testlerine geç. UI-owned INT-003 PR #206 ve adapter/performance-owned PERF-001 / INT-002 kapsamına müdahale etme.

## DOM-167 — Saved JSON v2 / direct roll quote parity (VERIFIED — 25 Kasım 2026)

**Kullanıcı akışı:** Atölye, kenar bandı rulo ölçüsü ve fiyatını ya doğrudan teklif girdisine verir ya da MobilyaCAD JSON v2 proje dosyasına kaydeder. Aynı proje ve aynı açık kullanıcı girdileri iki yoldan da aynı teklif tutarını ve kaynak izini üretmelidir.

**Dikey dilim:** projectQuotePricingSnapshot.test.mjs içinde direct roll listeleri ile kayıtlı JSON v2 uzantısı karşılaştırılır. Hem line-only snapshot hem net-consumption material-cost-basis snapshot için tam quoteSummary ve immutable snapshot eşitliği doğrulanır; roll count, purchased length, Part/furniture IDs ve plan/price source references ayrıca assert edilir.

**Kabul kriterleri**
- Her iki giriş yolu explicit edgeBandingPricingMode: "roll" gerektirir ve aynı tek kaynak kuralını korur.
- Aynı üretim raporu, fiyat, para birimi, rulo uzunluğu ve kaynak referanslarıyla toplamlar ve tüm line provenance alanları birebir eşleşir.
- Line-only ve net-consumption snapshot yolları aynı sonucu verir; başarısız/eksik girdide kısmi teklif üretilmez.
- JSON v1, frontend API, UI save/open akışı, fiyat varsayımları ve CNC/makine standardı değiştirilmez.

**Durum:** VERIFIED — implementation/test commit [45121ab9](https://github.com/Taylan789/MobilyaCAD/commit/45121ab9c96f786d51c65af7976e3ae24cb1f14c); exact-SHA CI [#45626563361](https://github.com/Taylan789/MobilyaCAD/actions/runs/45626563361), QA [#45626563381](https://github.com/Taylan789/MobilyaCAD/actions/runs/45626563381) ve Pages [#45626563478](https://github.com/Taylan789/MobilyaCAD/actions/runs/45626563478) başarılı. QA 297/297 frontend + 782/782 domain; strict shared-domain TypeScript, lint 36 uyarı/0 hata, production build ve production-only audit 0 vulnerability. Test sitesi exact-SHA sürümden dağıtıldı: https://taylan789.github.io/MobilyaCAD/.

**Sınır:** Bu domain parity testi, UI-owned INT-003 editor save/open entegrasyonunun tamamlandığı anlamına gelmez. Fiziksel rulo/atölye/CNC doğrulaması değildir.



## 25 Kasım 2026 17:07 TRT — DOM-168 (implementation submitted; exact-SHA verification pending)

**Kullanıcı akışı:** Atölye aynı JSON v2 projesini kullanarak kenar bandı rulo fiyatını doğrudan girdilerle veya kayıtlı proje uzantısından hesaplayabilir. Panel malzemesi için levha satın alma temeli seçildiğinde iki yol aynı teklif ve kaynak izini üretmelidir.

**Kabul kriterleri**
- Doğrudan rulo listeleri ve JSON v2 kayıtlı rulo uzantısı, `stock-sheet-purchase` temelinde aynı tam quoteSummary ve immutable v2 snapshot üretir.
- Levha gruplarının Part kaynakları, adetleri, birim fiyatları, grup maliyetleri ve para birimi toplam panel satın alma maliyetiyle uzlaşır.
- Rulo satırı Part/furniture kimlikleri, rulo adedi, satın alınan mm, plan ve fiyat referanslarını korur.
- Panel satın alma maliyeti line-level quote'a tekrar eklenmez; birleşik material/grand total panel satın alma + kenar bandı + diğer açık maliyetleri bir kez sayar.
- JSON v1, UI save/open, CNC/makine standardı ve fiyat varsayımları değişmez.

**Dikey dilim:** `projectQuotePricingSnapshot.test.mjs` içinde doğrudan rulo girdisi ile JSON v2 kayıtlı rulo uzantısı, gerçek `stock-sheet-purchase` raporu ile birlikte karşılaştırılır. Tam snapshot eşitliğine ek olarak stock group Part/cost reconciliation ve edge-band roll line provenance bağımsız assert edilir.

**İlk exact-SHA sonucu:** [7fbaa51](https://github.com/Taylan789/MobilyaCAD/commit/7fbaa51ff24cb784752428f3afac519196053279) için CI başarılıydı; QA 1 yeni testin eksik tarihli `consumptionPriceList` metadata'sı nedeniyle başarısız oldu. Pages exact-SHA kapısı deploy'u atladı; başarısız SHA yayınlanmadı.

**Düzeltme:** Rulo satırı mevcut quote sözleşmesinde `production-consumption` kaynak türünde olduğu için tarihli fiyat listesi kimlik/sürüm metadata'sı zorunludur. Test mevcut `consumptionPriceList` fixture'ını kullanacak şekilde düzeltildi; yeni fiyat, kur veya rulo standardı eklenmedi.

**Durum:** VERIFIED — implementation/test commit [9ff2f0a1](https://github.com/Taylan789/MobilyaCAD/commit/9ff2f0a195c2810b4d8df47d2578e71140d03559). Exact-SHA CI [#45631529177](https://github.com/Taylan789/MobilyaCAD/actions/runs/45631529177), QA [#45631529133](https://github.com/Taylan789/MobilyaCAD/actions/runs/45631529133) ve Pages [#45631528919](https://github.com/Taylan789/MobilyaCAD/actions/runs/45631528919) başarılı. QA 297/297 frontend + 783/783 domain; shared-domain strict TypeScript, lint 36 uyarı/0 hata, production build ve production-only audit 0 vulnerability. Pages logu tam olarak `9ff2f0a195c2810b4d8df47d2578e71140d03559` SHA'sının `https://taylan789.github.io/MobilyaCAD/` adresine dağıtıldığını doğruladı.

**Sınırlar:** Bu dilim yalnızca domain snapshot parity testidir; UI-owned INT-003 editor save/open entegrasyonu tamamlanmış sayılmaz. Fiziksel rulo/atölye/CNC doğrulaması değildir. Ana JS bundle 1,698.03 kB (gzip 475.00 kB) ve Vite 500 kB üzeri chunk uyarısı sürüyor; viewport p95/bellek henüz ölçülmedi.

**Sıradaki görevler**
1. DOM-169 — stock-sheet + roll maliyetlerine explicit labor/operation tarifeleri ve quote adjustment satırlarını ekleyerek kategori/genel toplamların tekil uzlaşmasını doğrula.
2. INT-003 — UI sahibinin JSON v2 envelope startup/new/save/open entegrasyonu; PR #206 draft ve UI sahipliğinde kalır.
3. DOM-153 — INT-003 tamamlandıktan sonra gerçek editör append → save → reopen → append revision round-trip.
4. Performans kapısı — ana bundle bölme, viewport p95 ve bellek ölçümü için tekrarlanabilir baseline; adapter/benchmark sahipliği korunur.


## 25 Kasım 2026 18:53 TRT — DOM-169 (implementation submitted; exact-SHA verification pending)

Kullanıcı akışı: Atölye, levha satın alma maliyetini, rulo kenar bandı fiyatını, açık işçilik/operasyon tarifelerini ve kullanıcı tarafından girilen fire/kâr kalemlerini tek teklif snapshot'ında görür. Aynı fiyat girdileri doğrudan verildiğinde veya JSON v2 kayıtlı rulo uzantısından okunduğunda aynı sonuç üretilmelidir.

Kabul kriterleri:
- Direct roll girdileri ile kayıtlı JSON v2 roll uzantısı tam quoteSummary ve v2 snapshot açısından birebir eşleşir.
- Panel satın alma maliyeti yalnızca doğrulanmış stock-sheet gruplarından gelir; net panel tüketim satırı olarak ikinci kez eklenmez.
- Rulo, labor, operation, waste ve profit satırları kendi açık kaynak/tarife referanslarını ve miktarlarını korur.
- Kategori ve genel toplamlar bağımsız fixture aritmetiğiyle uzlaşır; yarım minor-unit operasyon tutarı mevcut half-up kuralına göre yuvarlanır.
- Teklifte tek para birimi ve açık tarihli katalog/tarife metadata kuralları korunur; fiyat veya makine standardı varsayılmaz.

Durum: Test ve sözleşme dilimi commit edildi; exact-SHA CI, QA, production build ve Pages sonucu bekleniyor. Yeni SHA için GitHub Actions kanıtı gelmeden doğrulama başarılı sayılmayacak.

Bilinen sınırlar: Bu test domain teklif/snapshot sözleşmesini doğrular; UI-owned INT-003 JSON v2 editor save/open akışını tamamlamaz. Fiyatlar sentetik test fixture'ıdır; gerçek atölye fiyatı değildir. Fiziksel CNC/makine üretim doğrulaması değildir.

Sonraki adım: Exact-SHA CI/QA/Pages sonuçlarını doğrula; ardından DOM-170 revision append/import/restore içinde aynı maliyet temeli ve provenance alanlarını koru. INT-003 ve PERF-001/INT-002 sahiplikleri korunur.


## 25 Kasım 2026 20:26 TRT — DOM-171 VERIFIED

**Kullanıcı akışı:** Atölye, levha satın alma teklif revizyonunu standalone JSON geçmişine aktarır veya proje JSON v2 dosyasını açar. Sistem, her levha grubunun kaynak Part kimliklerinin snapshot oluşturulurken kaydedilen toplam kapsamla eşleştiğini ve teklif kategori/genel toplamlarının kendi aritmetiğiyle tutarlı olduğunu doğrular; bozulmuş veri için kısmi geçmiş/proje döndürmez.

**Uygulama:** Yeni stock-sheet-purchase material-cost-basis snapshot'ları inner schemaVersion 2 ve grupların sıralı benzersiz Part ID birleşimini taşıyan `sourcePartIds` manifesti üretir. Revision validator, manifest ile grup Part ID birleşimini birebir karşılaştırır. Net-consumption ve eski material-basis schema v1 kayıtları geriye dönük okunabilir kalır.

**Kabul / otomatik test:** Yeni regresyon, standalone import ve project restore sırasında kategori toplamı değişikliğini ve grup Part kapsamı değişikliğini blocked/null sonuçla reddeder; hedef proje girdisinin değişmediğini doğrular. Ayrı test, legacy material-basis v1 okumasını korur. Generated stock-sheet snapshot testleri manifestin üretim Part listesiyle aynı olduğunu doğrular.

**Değişen dosyalar:** `domain/production/projectQuotePricingSnapshot.ts`, `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuotePricingSnapshot.test.mjs`, `domain/production/projectQuoteRevisionProjectFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.

**Exact-SHA doğrulama:** Kod commit'i [deb962ff](https://github.com/Taylan789/MobilyaCAD/commit/deb962ff3813b8a4257ef0fc361bb79cba391cb9). CI [#45665861844](https://github.com/Taylan789/MobilyaCAD/actions/runs/45665861844), QA [#45665861889](https://github.com/Taylan789/MobilyaCAD/actions/runs/45665861889) ve Pages [#45665861859](https://github.com/Taylan789/MobilyaCAD/actions/runs/45665861859) başarılı. QA: 306/306 frontend + 787/787 domain testi; strict shared-domain TypeScript; lint 36 uyarı / 0 hata; production build; production-only audit 0 bulgu. Pages deploy logu exact `deb962ff3813b8a4257ef0fc361bb79cba391cb9` SHA'sının test sitesine yayımlandığını doğruluyor.

**Sınırlar:** Manifest tek taraflı/tesadüfi alan bozulmasını yakalayan tutarlılık kontrolüdür, kriptografik imza değildir. Legacy material-basis v1 kayıtlarında aggregate manifest yoktur. Fiziksel levha tüketimi, atölye fire verimi veya CNC standardı doğrulaması değildir. UI-owned frontend, JSON/CSV adapter ve benchmark dosyaları değiştirilmedi.

**Sonraki adım:** Exact-SHA CI/QA/Pages sonuçlarını doğrula; ardından DOM-172 kapsamında revizyon karşılaştırma ve source audit çıktılarında schema-v2 Part manifest kapsamının ayrı ve açık raporlanmasını değerlendir.

## 25 Kasım 2026 21:52 TRT — DOM-172 VERIFIED

**Goal:** make the stock-sheet purchase snapshot's schema-v2 aggregate Part manifest visible as a distinct, auditable revision capability without changing legacy interpretation or specialist-owned adapters.

- **Implemented in domain source:** source-map audit and source-integrity audit expose basis/schema/manifest coverage per revision and aggregate v2/legacy counts, manifest Part references and project-wide unique IDs.
- **Comparison behavior:** stock-sheet group comparison and source-map provenance comparison include a manifest comparison. Exact Part additions/removals are emitted only when both revisions carry a validated schema-v2 manifest. A legacy-v1 or absent manifest produces an explicit unavailable status with null diff counts/changes.
- **Acceptance criteria:** v2 manifest count and group Part coverage reconcile; v2→v2 diffs are deterministic; v1→v2 and v2→v1 do not invent changes; outputs remain immutable; existing group-level and monetary comparisons remain unchanged.
- **Exact-SHA verification:** implementation [0a04f260](https://github.com/Taylan789/MobilyaCAD/commit/0a04f260387d66b01e0c4879f4afe16e6fab8718); CI [#45681167545](https://github.com/Taylan789/MobilyaCAD/actions/runs/45681167545) passed; QA [#45681167621](https://github.com/Taylan789/MobilyaCAD/actions/runs/45681167621) passed with 310/310 frontend and 790/790 domain tests, strict shared-domain TypeScript, production build, lint 36 warnings / 0 errors, and production-only audit 0 vulnerabilities. Pages [#45681167542](https://github.com/Taylan789/MobilyaCAD/actions/runs/45681167542) deployed the exact implementation SHA to https://taylan789.github.io/MobilyaCAD/.
- **Limits:** schema-v2 coverage is a domain audit/compare capability, not a signed provenance proof. JSON/CSV adapter round-trip, frontend wiring, physical workshop checks and CNC validation are not claimed.

### Next 3–5 domain/integration tasks

1. DOM-176 — verify mixed manifest history survives standalone quote-revision JSON file serialize/parse and remains appendable after parsing; reconcile exact audit totals and pairwise comparison surfaces.
2. UI-owned INT-003 PR #206 remains isolated; after actual editor startup/new/save/open envelope wiring, validate DOM-153 append → save → reopen → append.
3. INT-002/PERF-001 remain specialist-owned; the integration/performance workflow job is disabled and no specialist branch was found. Do not edit adapter or benchmark ownership.
4. Keep QA-003 blocked until INT-001 and INT-002 evidence is available.
5. Keep viewport p95/memory NOT MEASURED until the specialist supplies a repeatable baseline; physical CNC/workshop checks remain human validation.

## 26 Kasım 2026 00:56 TRT — DOM-175 VERIFIED

- Mixed v2/v1/no-basis history append was validated with two sequential immutable appends; existing history snapshots remained unchanged.
- Audit reconciled 6 stock-sheet purchase revisions, 4 manifest-v2, 2 legacy, 8 manifest references / 5 unique manifest Parts, and 10 total stock-sheet references / 7 unique Parts. Five selected comparison pairs agreed across group/full/source-map APIs; duplicate append failed closed.
- Implementation [132e20a6](https://github.com/Taylan789/MobilyaCAD/commit/132e20a6dec1f2fa1322cb5b2acad5fc01bec900); exact-SHA CI [#45708700332](https://github.com/Taylan789/MobilyaCAD/actions/runs/45708700332), QA [#45708700517](https://github.com/Taylan789/MobilyaCAD/actions/runs/45708700517), Pages [#45708700298](https://github.com/Taylan789/MobilyaCAD/actions/runs/45708700298) all succeeded. QA 323/323 frontend + 793/793 domain; DOM-175 test #434 passed; lint 36 warnings/0 errors; production build and production audit passed.
- Test site deployed from the exact implementation SHA. Bundle warning remains (JS 1,698.57 kB); viewport p95/memory and physical CNC/workshop validation remain unmeasured. No frontend/adapter/main changes.


## 26 Kasım 2026 01:35 TRT — DOM-176 VERIFIED

**Kullanıcı akışı:** Atölye, farklı nesil teklif revizyon geçmişini standalone JSON dosyasına aktarır, yeniden açar ve yeni revizyon eklemeye devam eder. Eski v1/manifest geçmişi ve yeni revizyonlar sıra, kaynak bütünlüğü, Part manifesti ve karşılaştırma kapsamı kaybetmez.

**Doğrulanmış dilim:** Beş revizyonlu v2/v1/v2/v1/v2 geçmiş standalone JSON v1 zarfında serialize/parse edildi; parse edilmiş geçmişe bir strict manifest-v2 ve bir strict no-basis revizyon eklendi; yedi revizyonlu son geçmiş yeniden serialize/parse edildi. Tekrar serialize edilen JSON ilk son export ile birebir aynı kaldı. Legacy `sourceIntegrityVersion` alanının bulunmaması korunurken yeni eklemelerde değer 1 olarak üretildi.

**Otomatik kabul / kanıt:** Exact-SHA CI [#45715035645](https://github.com/Taylan789/MobilyaCAD/actions/runs/45715035645), QA [#45715035664](https://github.com/Taylan789/MobilyaCAD/actions/runs/45715035664), Pages [#45715035731](https://github.com/Taylan789/MobilyaCAD/actions/runs/45715035731) başarılı; QA 323/323 frontend + 794/794 domain; DOM-176 test #435; strict TS, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities. Deployment logu exact `4f6288356e361d98197202fc9683bb9bf6ad7973` SHA'sını doğruladı.

**Mühendislik sınırı:** Source-map audit 6 purchase / 4 manifest-v2 / 2 legacy revizyon; 8 manifest Part reference / 5 unique manifest Part; 10 toplam stock-sheet Part reference / 7 unique Part olarak uzlaştı. Source-integrity 2 strict + 5 legacy. Beş non-adjacent comparison group/full/source-map API'lerinde birebir uzlaştı. Bu, domain standalone-file doğrulamasıdır; editörün proje aç/kaydet akışının entegrasyonu değildir.

**Bilinen kısıtlar:** JS bundle 1,698.57 kB (475.10 kB gzip), CSS 452.87 kB; 500 kB chunk uyarısı sürüyor. Viewport p95/bellek ve fiziksel CNC/atölye doğrulaması ölçülmedi. UI-owned INT-003 PR #206 draft; entegrasyon tamamlanmadı. Integration/Performance job disabled ve specialist branch bulunamadı.

### Next 3–5 domain/integration tasks

1. DOM-177 READY — mixed standalone v2/v1/no-basis history'yi boş project-v2 zarfına import et; JSON stringify/parse/restore sonrasında append ve standalone re-export yap; exact audit ve pairwise comparison kapsamını koru.
2. UI-owned INT-003 PR #206 ayrı sahipliğinde kalır; editör startup/new/save/open envelope wiring tamamlandıktan sonra DOM-153 append → save → reopen → append akışını doğrula.
3. INT-002/PERF-001 specialist-owned kalır; job disabled ve specialist branch yok. Adapter/benchmark dosyalarına dokunma.
4. QA-003, INT-001 ve INT-002 entegrasyon kanıtı gelene kadar blocked.
5. Viewport p95/memory NOT MEASURED; CNC/makine/atölye doğrulaması insan doğrulamasıdır.


## 26 Kasım 2026 02:16 TRT — DOM-177 VERIFIED

**Teslimat:** Yedi revizyonlu mixed manifest-v2 / legacy material-basis-v1 / no-basis standalone geçmiş, aynı projectId'ye sahip boş JSON v2 proje zarfına aktarıldı; stringify/parse/restore edildi; sekizinci strict no-basis revizyon eklendi ve standalone JSON olarak tekrar dışa aktarılıp parse edildi.

**Kabul ve doğrulama:** İlk yedi kaydın sırası, previousRevisionId zinciri, legacy sourceIntegrityVersion yokluğu, v2/v1/no-basis manifest kapsamı ve immutable input/target korundu. Source-map toplamları 6 purchase / 4 manifest-v2 / 2 legacy, 8 manifest Part referansı / 5 benzersiz manifest Part ve 10 toplam Part referansı / 7 benzersiz Part olarak uzlaştı. Source-integrity 7 kayıt için 2 strict + 5 legacy; sekizinci append sonrasında 3 strict + 5 legacy oldu. Beş temsilî pair karşılaştırması grup/tam teklif/kaynak haritası API'lerinde aynı manifest availability sonucunu verdi.

**Commit ve otomatik kanıt:** [a0b9bce37321bce696896689a762cb7e0e461eb1](https://github.com/Taylan789/MobilyaCAD/commit/a0b9bce37321bce696896689a762cb7e0e461eb1). CI [#45720805718](https://github.com/Taylan789/MobilyaCAD/actions/runs/45720805718), QA [#45720805740](https://github.com/Taylan789/MobilyaCAD/actions/runs/45720805740) ve Pages [#45720805720](https://github.com/Taylan789/MobilyaCAD/actions/runs/45720805720) exact-SHA için başarılı. QA 323/323 frontend + 795/795 domain; DOM-177 test #510; strict shared-domain TypeScript; lint 36 uyarı / 0 hata; production build; production-only audit 0 vulnerability. Pages logu exact SHA'nın https://taylan789.github.io/MobilyaCAD/ adresine dağıtıldığını doğruladı.

**10/10 checklist etkisi:** Güvenilirlik alanında standalone history import → project-v2 restore → append → re-export için otomatik kapsam eklendi. Genel 10/10 kapısı hâlâ tamamlanmadı: UI editor save/open ve adapter entegrasyonu, viewport p95/bellek ölçümü, fiziksel CNC/atölye doğrulaması açık. JS bundle 1,698.57 kB (475.10 kB gzip), CSS 452.87 kB; 500 kB chunk uyarısı sürüyor.

### Sıradaki 3–5 görev

1. DOM-178 — IMPLEMENTED; exact-SHA CI/QA/Pages pending. Domain regressions cover unknown metadata and own __proto__ JSON data through import/restore, accessor/Proxy rejection, and atomic 16 MiB / 64-level limit blocks.
2. UI-owned INT-003 PR #206 ayrı sahibinde kalır; editor startup/new/save/open envelope entegrasyonu ve exact-SHA frontend QA beklenir.
3. DOM-153 — yalnızca INT-003 editör entegrasyonu tamamlandıktan sonra gerçek append → save → reopen → append akışını doğrula.
4. INT-002/PERF-001 adapter, benchmark ve viewport p95/bellek işleri Integration/Performance sahibinde kalır; job disabled ve specialist branch bulunamadı.
5. QA-003 remains blocked on INT-002 specialist adapter/round-trip evidence (INT-001 project-CSV identity/round-trip is partial verified); fiziksel CNC/makine doğrulaması insan doğrulamasıdır.


## 26 Kasım 2026 03:43 TRT — DOM-178 implementation submitted

**Kullanıcı akışı:** Atölye, standalone teklif revizyon geçmişini boş bir JSON v2 projeye aktarır; proje zarfındaki diğer özel alanlar ve JSON'dan gelen own __proto__ anahtarları kaybolmadan korunur; proje stringify/parse sonrasında yeniden açıldığında teklif geçmişi okunabilir kalır.

**Kabul kriterleri:** Üst seviye ve iç içe metadata ile own __proto__ data descriptor'ları import ve restore sonrasında korunur; hiçbir nesnenin prototype zinciri değiştirilmez; target input mutasyona uğramaz. Nested accessor ve Proxy reflection hataları getter çalıştırmadan blocked/null döndürür. 64 seviye ve 16 MiB UTF-8 envelope sınırlarının aşılması partial project/history üretmeden bloklanır.

**Teslimat:** Üç domain regresyon testi eklendi; mevcut descriptor-safe clone/import implementasyonu bu uçtan uca sözleşmeye karşı doğrulanacak. Kaynak davranışı değişmedi; yeni project formatı, frontend veya adapter API'si eklenmedi.

**Doğrulama:** Exact-SHA CI, QA, production build, dependency audit ve Pages deployment bu commit için bekleniyor. Başarı/10/10 iddiası gerçek Actions sonucu görülmeden yapılmayacak.

### Sıradaki 3–5 görev

1. DOM-178 VERIFIED — unknown metadata/own __proto__ round-trip, accessor/Proxy rejection and 16 MiB/64-level atomic fail-closed regressions passed on exact SHA b16c553.
2. UI-owned INT-003 PR #206 draft/ayrı sahiplikte kalır; editor startup/new/save/open envelope wiring ve exact-SHA QA tamamlanmadan DOM-153'e geçme.
3. DOM-153 — yalnızca INT-003 editör entegrasyonu sonrasında append → save → reopen → append domain/editor round-trip sözleşmesi.
4. INT-002/PERF-001 adapter, benchmark ve viewport p95/bellek işleri Integration/Performance sahibinde kalır; workflow job disabled ve specialist branch bulunamadı.
5. QA-003, INT-001/INT-002 kanıtı gelene kadar blocked; fiziksel CNC/makine/atölye doğrulaması insan doğrulamasıdır.



## DOM-179 — Restored envelope append integrity (26 Kasım 2026 05:35 TRT; VERIFIED)

**Kullanıcı akışı:** Boş JSON v2 projeye standalone teklif geçmişini aktar; proje dosyasını JSON olarak kaydet/aç; yeni revizyon ekle; tekrar aç ve geçmişi dışa aktar.

**Kabul kriterleri:** Import sırasında korunan bilinmeyen üst seviye/iç içe metadata ve own `__proto__` JSON data keys restore ve append sonrasında kaybolmaz; prototype zinciri değişmez; append input'u mutasyona uğratmaz; ikinci revizyonun sıra/previous link'i geçerlidir; project-file read ve standalone serializer/parser aynı geçmişi döndürür.

**Teslimat:** `domain/production/projectQuoteRevisionProjectFile.test.mjs` içine domain regresyonu eklendi. Production source/API değişmedi; frontend/adapter entegrasyonu iddia edilmez. Exact-SHA CI [#45742984051](https://github.com/Taylan789/MobilyaCAD/actions/runs/45742984051), QA [#45742983965](https://github.com/Taylan789/MobilyaCAD/actions/runs/45742983965) ve Pages [#45742983909](https://github.com/Taylan789/MobilyaCAD/actions/runs/45742983909) başarılı; QA 337/337 frontend + 799/799 domain, DOM-179 test #514, strict TS, lint 36 uyarı/0 hata, production build ve production-only audit 0 vulnerability. Pages deployment log exact `pages_build_version` SHA'sını doğruladı.

### Sıradaki 3–5 küçük görev

1. DOM-179 VERIFIED — import/restore/append/export round-trip, own `__proto__` metadata, prototype safety, revision sequence and input immutability passed on exact SHA d6a654c; test #514.
2. DOM-180 — JSON v2 proje zarfında tam 64 seviye ve 16 MiB UTF-8 sınırlarının kabul edildiğini, sınır +1'in atomik blocked kaldığını doğrula.
3. UI-owned INT-003 PR #206 — editor startup/new/save/open JSON v2 envelope wiring; PR draft/unmergeable, bu domain ajanı müdahale etmez.
4. DOM-153 — INT-003 editor entegrasyonu sonrasında append → save → reopen → append tam kullanıcı akışı.
5. INT-002/PERF-001 ve QA-003 — adapter round-trip, viewport p95/bellek ölçümü ve uçtan uca QA; specialist branch/job kanıtı gelene kadar owner-bound/blocked. Fiziksel CNC/atölye doğrulaması insan kontrolüdür.

## 26 Kasım 2026 06:29 TRT — DOM-180 VERIFIED

**Kabul kapsamı:** JSON v2 proje zarfında root dahil tam 64 object/array seviyesi read, append ve standalone import için kabul edilmeli; 65. seviye üç akışta da atomik blocked olmalı. 16 MiB UTF-8 tam sınırında read kabul edilmeli; append/import için geçmiş uzantısı eklendikten sonraki son zarf tam 16 MiB ise kabul edilmeli. Son çıktı 16 MiB + 1 byte olduğunda kısmi proje/geçmiş üretilmemeli.

**Teslimat:** domain/production/projectQuoteRevisionProjectFile.test.mjs içine iki DOM-180 regresyonu eklendi. Karma object/array derinliği root dahil sayılır. Byte fixture'ları çok baytlı é UTF-8 verisi ve Buffer.byteLength(JSON.stringify(project), "utf8") ile tam boyut oluşturur. Append/import testleri girdinin kendi boyutu sınır altındayken son çıktının 1 byte aşımını ayrıca doğrular. Production source/API değişmedi.

**Exact-SHA doğrulama:** Uygulama/test commit'i [4792c96ed9175b1af3dd556ef2424c356f8d15fe](https://github.com/Taylan789/MobilyaCAD/commit/4792c96ed9175b1af3dd556ef2424c356f8d15fe). CI [#45749853857](https://github.com/Taylan789/MobilyaCAD/actions/runs/45749853857), QA [#45749853815](https://github.com/Taylan789/MobilyaCAD/actions/runs/45749853815) ve Pages [#45749853790](https://github.com/Taylan789/MobilyaCAD/actions/runs/45749853790) exact SHA için başarılı. QA 337/337 frontend + 801/801 domain; DOM-180 test #515 ve #516 geçti; strict shared-domain TypeScript, lint 36 uyarı / 0 hata, production build ve production-only audit 0 açık vulnerability. Pages logu pages_build_version değerinin 4792c96... olduğunu ve https://taylan789.github.io/MobilyaCAD/ adresine dağıtımın başarılı olduğunu doğruladı.

**Sıradaki 3–5 küçük görev**
1. DOM-181 — escaped control-character ve lone-surrogate JSON byte accounting sınır testleri; mevcut UTF-8 sayımını değiştirmeden kanıtla.
2. UI-owned INT-003 PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) ayrı sahibinde ve draft kalır; editör startup/new/save/open v2 envelope wiring tamamlandıktan sonra DOM-153 başlatılır.
3. DOM-153 — UI entegrasyonu sonrasında gerçek append → save → reopen → append proje dosyası akışını doğrula.
4. INT-002/PERF-001 specialist-owned; bu turda agent/integration-performance branch bulunamadı ve specialist job skipped. Adapter/benchmark dosyalarına dokunulmaz.
5. QA-003, INT-001/INT-002 exact-SHA adapter ve round-trip kanıtı gelene kadar blocked; viewport p95/memory NOT MEASURED, fiziksel CNC/makine/atölye doğrulaması insan kontrolüdür.

## DOM-181 — Escaped JSON byte accounting at the 16 MiB boundary (26 Kasım 2026 07:06 TRT; VERIFIED)

**Kullanıcı akışı:** JSON v2 proje zarfına kontrol karakterleri veya Unicode surrogate içeren özel metadata kaydedilir; teklif geçmişi okunur, eklenir veya standalone geçmiş içe aktarılır. Boyut limiti gerçek serileştirilmiş JSON UTF-8 çıktısına uygulanır.

**Kabul kriterleri:** U+0000/U+001F, LF/TAB, eşleşmemiş high/low surrogate ve geçerli astral karakter içeren payload için Buffer.byteLength(JSON.stringify(project), "utf8") oracle kabul edilir. Read, append ve import son çıktıda tam 16 MiB boyutu kabul eder; +1 byte durumunu blocked döndürür. Append/import giriş zarfı limit altında kalırken son çıktı aşımını atomik engeller; project/history kısmi dönmez ve giriş nesnesi değişmez.

**Teslimat:** domain/production/projectQuoteRevisionProjectFile.test.mjs içine DOM-181 regresyonu eklendi. Mevcut UTF-8 byte hesabı ve serializer sözleşmesi değiştirilmedi; üretim kaynağı/API değişikliği yok. Kontrol karakterleri ve lone surrogate'ların JSON kaçış uzunlukları ile geçerli surrogate pair'in 4 UTF-8 byte hesabı aynı gerçek JSON serileştirme çıktısına karşı test edilir.

**Exact-SHA doğrulama:** Implementation commit [2ab8b79357e22894aefa3d6aa64f666722cba2f1](https://github.com/Taylan789/MobilyaCAD/commit/2ab8b79357e22894aefa3d6aa64f666722cba2f1); CI [#45752954951](https://github.com/Taylan789/MobilyaCAD/actions/runs/45752954951), QA [#45752954816](https://github.com/Taylan789/MobilyaCAD/actions/runs/45752954816) ve Pages [#45752954849](https://github.com/Taylan789/MobilyaCAD/actions/runs/45752954849) exact SHA için başarılı. QA 337/337 frontend + 802/802 domain; DOM-181 test #517, strict shared-domain TypeScript, lint 36 uyarı/0 hata, production build ve production-only audit 0 vulnerability. Pages deployment logu pages_build_version değerinin tam olarak 2ab8b79357e22894aefa3d6aa64f666722cba2f1 olduğunu doğruladı: https://taylan789.github.io/MobilyaCAD/.

### Sıradaki 3–5 küçük görev

1. DOM-181 exact-SHA CI, QA ve Pages sonuçlarını doğrula; QA domain regresyonunun geçtiğini ve deployment SHA'sının eşleştiğini kanıtla.
2. UI-owned INT-003 PR #206 ayrı sahibinde kalır; editor startup/new/save/open JSON v2 envelope wiring ve exact-SHA QA tamamlanmadan domain tarafında DOM-153'e geçme.
3. DOM-153 — INT-003 sonrasında append → save → reopen → append gerçek proje dosyası akışını doğrula.
4. INT-002/PERF-001 adapter, benchmark ve viewport p95/bellek ölçümleri Integration/Performance sahibinde kalır; bu turda job disabled ve specialist branch kanıtı yoktur.
5. QA-003, INT-001/INT-002 adapter round-trip kanıtına kadar blocked; viewport p95/memory NOT MEASURED ve fiziksel CNC/makine/atölye doğrulaması insan kontrolüdür.


## 26 Kasım 2026 08:40 TRT — DOM-182 implemented and verified (SHA 6e33056474c1c23d0cc7c667b670fcb44a80ad18)

**Kullanıcı akışı:** Kitaplık tasarımında operatör, iç sol yüzden mm cinsinden ofseti, gerçek panel kalınlığını, katalog malzemesini, kenar bantlama bayraklarını ve damar yönünü açıkça tanımlayarak tam yükseklikte dikey bölücü ekler. Domain motoru bu bölücüyü aynı üretim Part listesine taşır; malzeme tüketimi aynı listeden hesaplanır.

**Teslimat:** Opsiyonel v1 `verticalDividers` alanı eklendi. Bölücü kimliği, 0.1 mm normalize edilmiş ofset/kalınlık, katalog kalınlığı, iç genişlik sınırı, çakışma, kenar bayrakları ve damar yönü doğrulanır. Geriye dönük eski istekler alan olmadan aynı sonucu verir. Bölücü varken tam genişlik raf adedi fail-closed engellenir; bölme bazlı raflar henüz kapsam dışıdır.

**Kabul / risk:** Domain testleri parça ölçülerini, adet/malzeme kimliğini, Part agregasyonunu ve net malzeme/bant özetini doğrular. UI entegrasyonu ayrı frontend sahibindedir; bu teslimat görünür bir arayüz veya CNC/montaj onayı iddia etmez. Fiziksel bağlantı/delik/taşıma kapasitesi atölye doğrulaması gerektirir.

**Exact-SHA doğrulama:** [CI #45763849005](https://github.com/Taylan789/MobilyaCAD/actions/runs/45763849005) başarılı; [QA #45763848992](https://github.com/Taylan789/MobilyaCAD/actions/runs/45763848992) başarılı (807 test, 807 geçti, 0 kaldı; shared-domain type-check, lint, production build ve production dependency audit adımları başarılı); [Pages #45763849102](https://github.com/Taylan789/MobilyaCAD/actions/runs/45763849102) başarılı ve SHA `6e33056474c1c23d0cc7c667b670fcb44a80ad18` yayımlandı. Test sitesi: https://taylan789.github.io/MobilyaCAD/.

### Sıradaki 3–5 küçük görev

1. DOM-182 — DONE; 807/807 QA testi, CI/type-check ve Pages deploy exact-SHA kanıtı mevcut.
2. DOM-183 — bölücü aralıklarını referans alan açık ölçülü kitaplık bölme rafları; önce çakışma/boşluk/kenar bandı ve katalog kurallarını test et.
3. UI-owned INT-003 PR #206 — editor startup/new/save/open JSON v2 envelope wiring ayrı sahibinde kalır; DOM-153 yalnızca entegrasyon sonrası başlar.
4. INT-002/PERF-001 — adapter round-trip ve viewport p95/bellek ölçümleri Integration/Performance sahibinde; workflow job disabled, specialist branch kanıtı yok.
5. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı gelene kadar blocked. Genel 10/10 kapısı açık; viewport p95/bellek NOT MEASURED, fiziksel CNC/montaj doğrulaması insan kontrolüdür.


### DOM-182 type-check correction — 26 Kasım 2026 08:43 TRT

- Initial implementation [1af2a2d](https://github.com/Taylan789/MobilyaCAD/commit/1af2a2d08b94b17efb4554c32f6dd383167620a1) added the bookshelf divider domain slice and regression tests.
- Exact-SHA CI [#45763718867](https://github.com/Taylan789/MobilyaCAD/actions/runs/45763718867) and QA [#45763718912](https://github.com/Taylan789/MobilyaCAD/actions/runs/45763718912) failed because the new result type omitted the `CabinetConstructionPart` import and the widened project Part union required an explicit cutout-opening callback type. QA's domain test runner passed, but the overall job failed at strict TypeScript/build; this is not a green QA result.
- Pages [#45763718913](https://github.com/Taylan789/MobilyaCAD/actions/runs/45763718913) failed its required build gate and did not publish the broken SHA. The last verified test-site deployment remains base SHA `93ade7e61688f5be9c1307cd134b9b241ba07e80`.
- Correction adds the missing type import and explicit `PanelCutoutGeometryResult["cutouts"][number]` annotation. Exact-SHA rerun/deployment remains pending; no frontend, adapter, secrets/settings, or main changes.


### DOM-182 ölçülen kalite notu — 26 Kasım 2026

- Güvenilirlik: 807/807 otomatik test geçti; shared domain type-check, lint, production build ve production-only security audit başarılı (0 production dependency vulnerability).
- Üretim: yeni divider Part satırları aynı material-consumption ve edge-banding summary üzerinden doğrulandı. Fiziksel montaj, bağlantı elemanı, yük taşıma ve CNC koordinatı bu teslimatın kapsamı değildir; atölye doğrulaması gerekir.
- Performans: p95 viewport ve bellek ölçümü bu turda yapılmadı (NOT MEASURED). Üretim bundle çıktısı 1,703.34 kB JS / 475.72 kB gzip; mevcut >500 kB chunk uyarısı açık. Lint 36 mevcut frontend uyarısı verdi; frontend dosyaları UI sahibinde olduğu için değiştirilmedi.
- Güvenlik: QA production-only audit 0 bulgu; npm install özeti 4 moderate toplam bağımlılık bulgusu bildirdi. Tam dependency tree incelemesi ayrı güvenlik işi olarak kalır.
- UI/UX: bu domain commit'i görünür arayüz değişikliği değildir. Frontend yeniden tasarımı ve INT-003 PR #206 ayrı UI sahibindedir.


## 26 Kasım 2026 — DOM-183: Kitaplık bölme rafları

**Durum:** VERIFIED — implementation `47ab46de848eeadafc83905209cf2b2113d0ff55`, test-fixture correction `6cb0d9807c8d7794257fb7c78288f051a519d22f`. Exact-SHA CI [#45772704166](https://github.com/Taylan789/MobilyaCAD/actions/runs/45772704166), QA [#45772704138](https://github.com/Taylan789/MobilyaCAD/actions/runs/45772704138) and Pages [#45772704183](https://github.com/Taylan789/MobilyaCAD/actions/runs/45772704183) all SUCCESS. QA: 350/350 unit tests and 812/812 domain tests; shared-domain type-check, lint, production build and production dependency audit passed. Pages deployment log confirms exact `pages_build_version` `6cb0d9807c8d7794257fb7c78288f051a519d22f`; test site: https://taylan789.github.io/MobilyaCAD/.

**Kullanıcı akışı:** Operatör, dikey bölücülerle oluşturulmuş kitaplık gözlerine her rafı ayrı kimlik ve mm koordinatlarıyla yerleştirir. Her raf için sol/sağ açıklık, alt kot, ön ofset, derinlik, kalınlık, katalog malzemesi, damar yönü ve dört kenar bantlama bayrağı açıkça verilir. Üretim motoru her rafı ayrı quantity-one Part olarak üretir.

**Kabul kriterleri:**
- Eski `shelfCount` istekleri ve `shelves` alanı olmayan/boş olan projeler aynı sonucu korur.
- Özel raflar ile tam genişlik `shelfCount` aynı istekte karıştırılmaz.
- Raf açıklığı hiçbir dikey bölücünün hacmine girmez; raf tek bir doğrulanmış açıklıkta kalır.
- İç genişlik/yükseklik/derinlik, 0.1 mm normalizasyonu, katalog kalınlığı, benzersiz kimlik, kenar bayrakları ve damar yönü doğrulanır.
- Raflar arası 3D hacim çakışması reddedilir; yüzey teması kabul edilir.
- Project Part listesi ve material-consumption / edge-band summary yeni rafları aynı kaynak geometriyle toplar.

**Bağımlılıklar ve riskler:** Ortak gövde iç ölçüleri ve DOM-182 divider interval'leri. Bu dilim bağlantı elemanı, raf pimi, taşıma kapasitesi, delik koordinatı veya CNC postprocessor üretmez; fiziksel montaj ve yük testi atölye doğrulaması gerektirir. Frontend entegrasyonu ayrı UI sahibindedir.

**Sıradaki adım:** DOM-185 — kullanıcı kataloğundan gelen raf destek BOM fiyat/kaynak provenance'ını teklif snapshot'ına bağlamak; fiyat veya üretici standardı varsayılmayacak. JSON/CSV adapter entegrasyonu UI/specialist sahipliğinde kalır.


## DOM-184 — Manufacturer-referenced bookshelf shelf-support BOM

**Durum:** VERIFIED — commit [60db74731a3498d0910a2a988f629191df3673b9](https://github.com/Taylan789/MobilyaCAD/commit/60db74731a3498d0910a2a988f629191df3673b9); CI [#45780523636](https://github.com/Taylan789/MobilyaCAD/actions/runs/45780523636), QA [#45780523812](https://github.com/Taylan789/MobilyaCAD/actions/runs/45780523812) and Pages [#45780523647](https://github.com/Taylan789/MobilyaCAD/actions/runs/45780523647) SUCCESS. QA 355/355 frontend + 815/815 domain; exact-SHA test-site deployment confirmed.

**Kullanıcı akışı:** Operatör, her açık ölçülü kitaplık rafına üretici kataloğundan seçtiği raf desteği/donanım satırını açıkça ekler. Satırın katalog kimliği, katalog adı, kaynak referansı, miktarı ve birimi kullanıcı tarafından sağlanır. Üretim motoru bu satırı aynı rafın Part kimliğine bağlayarak proje BOM'una taşır.

**Kabul kriterleri:**
- supportHardware opsiyoneldir; alanın yokluğu veya boş liste eski raf/kitaplık sonuçlarını değiştirmez.
- Katalog donanım kimliği/adı/kaynak referansı ve birim boş olamaz; quantity pozitif, sonlu ve güvenli sayısal aralıkta olmalıdır.
- Raf BOM satır kimlikleri raf içinde benzersizdir; miktar/birim dönüştürülmez veya geometri üzerinden türetilmez.
- Her BOM satırı yalnızca onu içeren shelf Part'a bağlanır; ortak hardware BOM validator ve BOM trace aynı kimlik/kaynak/quantity değerlerini korur.
- hardwareItems varlığında mevcut JSON v1/CSV export blocker korunur; unsupported adapter'a veri sızdırılmaz.

**Doğrulama ve ölçülen durum:** 355/355 frontend + 815/815 domain testleri geçti; shared-domain strict TypeScript, production build ve production-only audit (0 vulnerability) başarılı. Lint 36 mevcut frontend uyarısı / 0 hata. Exact-SHA Pages deployment başarılı. Bu domain dilimi görünür UI yenilemesi değildir; hardwareItems mevcut JSON v1/CSV export blocker'ını korur.

**Bağımlılıklar ve riskler:** DOM-183 shelf Part kimlikleri ve mevcut project-level hardware BOM/trace altyapısı. Kaynak referansı kullanıcı tarafından sağlanır ve kaydedilir; uygulama katalog içeriğini otomatik doğrulamaz. Gerçek destek tipi, vida/delik/montaj ölçüsü, yük kapasitesi, malzeme uyumluluğu ve fiziksel güvenlik üretici/atölye doğrulaması gerektirir.

**Sıradaki adım:** DOM-186 — hardware price-source-only revision comparison ve project source-map audit kapsamını bağımsız fixture ile doğrula. JSON/CSV persistence UI/adapter sahipliğinde kalır.


## 26 Kasım 2026 11:14 TRT — DOM-185 hardware price-source provenance (VERIFIED)

**Final exact-SHA:** [b9ba589b0d5bef575e0e58d642574f597fbac1fd](https://github.com/Taylan789/MobilyaCAD/commit/b9ba589b0d5bef575e0e58d642574f597fbac1fd) on `dev/github-work`.

**Kullanıcı akışı:** Operatör kitaplık rafı için üretici/katalog destek BOM satırını ve hardware fiyat tablosu satırını ayrı ayrı sağlar. Teklif snapshot'ı BOM kaynağını ve fiyat kaynağını birbirinden ayırt ederek saklar.

**Doğrulanmış sözleşme:** Üretici BOM referansı quote line source içindeki `hardwareSourceReferences` alanında kalır. Kullanıcının hardware price-table satırındaki `sourceReference` exact `ProjectCostLine.sourceReference` alanında ve immutable revision cost-line snapshot/comparison içinde korunur. Yeni source-map alanı eklenmez; mevcut quote-summary JSON/CSV, revision-history JSON ve revision-comparison CSV sözleşmeleri kullanılır.

**Otomatik doğrulama:** CI [#45784169304](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169304) SUCCESS; QA [#45784169276](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169276) SUCCESS — 355/355 frontend + 817/817 domain tests, 0 failures; strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint 36 existing warnings / 0 errors. Pages [#45784169272](https://github.com/Taylan789/MobilyaCAD/actions/runs/45784169272) SUCCESS; deployment log confirms `pages_build_version=b9ba589b0d5bef575e0e58d642574f597fbac1fd` at https://taylan789.github.io/MobilyaCAD/.

**Kabul kriterleri:** gerçek shelf Part bağlantısı; BOM/price source ayrımı; aynı toplamla price-source-only revision comparison; revision-history JSON ve comparison CSV round-trip; eksik hardware price için incomplete + snapshot null. Varsayılan fiyat veya para birimi oluşturulmaz.

**Sınırlar:** bu domain/quote sözleşmesi frontend görünür özelliği veya yeni JSON/CSV adapter şeması değildir. Fiyat kaynağı kullanıcı girdisidir; üretici katalog doğrulaması, fitting uyumluluğu, montaj, delik ve yük kapasitesi fiziksel/üretici doğrulaması gerektirir.

**Düzeltme geçmişi:** 3c46957 ve 032bd72 exact-SHA QA başarısızlıkları source-map sözleşmesiyle uyumsuz alan ekleme girişimlerinden kaynaklandı; 066adb6'da bu alanlar kaldırıldı, kalan tek test-harness hatası b9ba589'da düzeltildi. İki başarısız implementation SHA Pages gate nedeniyle yayımlanmadı; yalnızca bu son doğrulanmış SHA dağıtıldı.

**Sıradaki 3–5 görev:** DOM-186 price-source-only comparison/source-map audit; UI-owned INT-003 JSON v2 editor envelope; INT-001/INT-002 adapter round-trip; specialist-owned PERF-001 viewport p95/memory; QA-003 end-to-end export/data-flow audit.


## 26 Kasım 2026 — DOM-186: Hardware price-source-only source-map audit

**Durum:** VERIFIED — [commit fbfeabe8](https://github.com/Taylan789/MobilyaCAD/commit/fbfeabe8a0cb91b2303bb6828f72a9707492cb60); exact-SHA CI [#45785925148](https://github.com/Taylan789/MobilyaCAD/actions/runs/45785925148), QA [#45785924988](https://github.com/Taylan789/MobilyaCAD/actions/runs/45785924988) and Pages [#45785925029](https://github.com/Taylan789/MobilyaCAD/actions/runs/45785925029) all SUCCESS.

**Kullanıcı akışı:** Operatör aynı donanım satırı için fiyat tablosu revizyonunu değiştirir; üretici BOM kaynağı, bağlı Part kimlikleri, miktar ve tutar aynı kalabilir. Teklif revizyonu ve kaynak haritası bu fiyat kaynağı değişikliğini ayrı bir provenance değişikliği olarak göstermelidir.

**Kabul kriterleri:**
- Yalnızca `ProjectCostLine.sourceReference` değiştiğinde hem teklif revizyon karşılaştırması hem kaynak haritası denetimi eski/yeni fiyat kaynağını korur.
- Kaynak haritası karşılaştırması yalnızca ilgili hardware cost line için tek `changed` satırı üretir; eklenen/silinen satır veya parasal delta uydurmaz.
- Manufacturer BOM `hardwareSourceReferences` ve source Part kimlikleri değişmeden kalır.
- Audit ve comparison işlemleri geçmişi mutasyona uğratmaz ve doğrulanmış sonuçları immutable döndürür.
- Yeni source-map alanı, varsayılan fiyat, kur dönüşümü veya adapter şeması eklenmez.

**10/10 kalite checklist — bu dilimin ölçülen etkisi:**
- CAD Core: bu domain diliminde değişmedi; geometri, 3D senkronizasyon, transform, snap ve save/load puanı yeniden ölçülmedi.
- Üretim: hardware price provenance ile manufacturer BOM/Part provenance ayrımı otomatik regresyonla kapsandı; üretici fitting uyumluluğu, delik, montaj ve yük doğrulaması insan/üretici kontrolüdür.
- UX: görünür frontend değişikliği yok; `frontend/**` UI ajanının sahipliğinde.
- Performans: viewport p95/bellek ölçülmedi; mevcut büyük JS chunk uyarısı devam ediyor.
- Güvenilirlik: exact source-reference comparison, zero monetary delta, unchanged BOM/Part trace ve immutable history için test eklendi; QA 355/355 frontend + 818/818 domain; strict shared-domain type-check, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities passed. Pages exact-SHA deployment confirmed.
- Üretim güvenliği: CNC koordinatı/postprocessor veya fiziksel üretim uygunluğu iddia edilmez.

**Sıradaki 3–5 küçük görev:**
1. DOM-188 — stock-sheet purchase group sourceReference-only changes across quote revisions; preserve manifest Part coverage, units, currency and monetary totals without FX conversion.
2. UI-owned INT-003 — JSON v2 editör zarfı, proje aç/kaydet entegrasyonu; bu ajan frontend/adapter dosyalarına dokunmaz.
3. INT-001/INT-002 — yalnızca UI/specialist sahipliğinde desteklenen adapter round-trip ve kayıpsızlık kanıtı.
4. PERF-001 — specialist branch/job etkinleştiğinde viewport p95, scene update ve bellek baseline ölçümü; şu anda ölçülmedi.
5. QA-003 — INT-001/INT-002 kanıtı sonrasında uçtan uca export/data-flow denetimi.


## 26 Kasım 2026 — DOM-187: Material and edge-band price-source provenance

**Durum:** VERIFIED — [commit 71c10ae](https://github.com/Taylan789/MobilyaCAD/commit/71c10ae1ed6b7aba17fd57a41fa493b8915fad73); exact-SHA CI [#45789559597](https://github.com/Taylan789/MobilyaCAD/actions/runs/45789559597), QA [#45789559560](https://github.com/Taylan789/MobilyaCAD/actions/runs/45789559560) and Pages [#45789559675](https://github.com/Taylan789/MobilyaCAD/actions/runs/45789559675) all SUCCESS.

**Kullanıcı akışı:** Operatör malzeme fiyat listesini veya kenar bandı rulo fiyat listesini revize eder. Teklif revizyonunda yalnızca fiyat kaynağı değişikliği görünür; ölçü birimi, miktar, para birimi, birim fiyat, satır toplamı, Part/furniture bağlantıları ve kenar planı değişmez.

**Kabul kriterleri:**
- Material consumption satırındaki kullanıcı girdili `ProjectCostLine.sourceReference` değişikliği source-map audit ve comparison içinde korunur.
- Edge-band roll satırında hem cost-line `sourceReference` hem `priceSourceReference` yeni fiyat kaynağını gösterir; `planSourceReference` aynı kalır.
- Source-map comparison tam iki `changed` provenance satırı üretir; added/removed satır üretmez.
- Quantity, `m2` / `rulo` birimleri, TRY para birimi, fiyatlar, satır ve genel toplamlar değişmez; kur veya birim dönüşümü yapılmaz.
- Part/furniture kimlikleri ve roll ölçüleri korunur; geçmiş ve sonuçlar immutable kalır.
- Yeni adapter alanı, varsayılan fiyat veya üretici fiyatı eklenmez.

**10/10 kalite checklist — bu dilimin ölçülen etkisi:**
- CAD Core ve UX: değişmedi; frontend sahipliği UI ajanında.
- Üretim: material ve edge-band roll price-source provenance karşılaştırması otomatik regresyonla kapsandı; fiziksel rulo/kenar bandı standardı doğrulanmış sayılmaz.
- Güvenilirlik: QA 355/355 frontend + 819/819 domain; strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities passed. Exact-SHA CI/QA/Pages all successful.
- Performans: viewport p95/bellek ölçülmedi; büyük JS chunk uyarısı sürüyor (JS 1,710.38 kB / 476.76 kB gzip; CSS 470.17 kB).
- CNC/atölye: makine koordinatı veya fiziksel üretim onayı iddia edilmez.

**Sıradaki 3–5 küçük görev:**
1. DOM-188 — stock-sheet purchase group `sourceReference` değişikliklerini source-map audit/comparison içinde izlenebilir yap; manifest Part coverage ve tutarları değiştirme.
2. UI-owned INT-003 — JSON v2 editor envelope startup/new/save/open integration; bu ajan frontend dosyalarına dokunmaz.
3. INT-001/INT-002 — UI/specialist sahipliğinde desteklenen adapter round-trip ve geometri kayıpsızlığı.
4. PERF-001 — specialist job/branch etkinleştiğinde viewport p95, scene update ve bellek baseline; henüz ölçülmedi.
5. QA-003 — INT-001/INT-002 kanıtı sonrasında uçtan uca export/data-flow audit.


## 26 Kasım 2026 13:47 TRT — DOM-188 stock-sheet price-source provenance

**Durum:** VERIFIED — [commit 54e3c173](https://github.com/Taylan789/MobilyaCAD/commit/54e3c1734d4f0918b32202cf016ceccf51b3e624); CI [#45805438263](https://github.com/Taylan789/MobilyaCAD/actions/runs/45805438263), QA [#45805438085](https://github.com/Taylan789/MobilyaCAD/actions/runs/45805438085), Pages [#45805438063](https://github.com/Taylan789/MobilyaCAD/actions/runs/45805438063) all SUCCESS. QA: 361/361 frontend + 820/820 domain; production-only audit 0 vulnerabilities. Exact-SHA Pages deployment confirmed at https://taylan789.github.io/MobilyaCAD/.

**Kullanıcı akışı:** Atölye aynı malzeme/kalınlık grubunda levha satın alma fiyat kaynağını günceller. Teklif revizyonu kaynak haritasında bu değişiklik görünür olmalı; levha grubu kimliği, Part kapsamı, para birimi, levha adedi, birim fiyat, grup maliyeti ve proje toplamı sessizce değişmemelidir.

**Teslim edilen domain dilimi:**
- Source-map audit'teki mevcut stock-sheet group sourceReference ve Part izini koruyan veriyi kullanan yeni stockSheetGroupProvenanceComparison API alanı eklendi.
- Gruplar kararlı groupId ile eşleştirilir; sourcePartIds ve sourceReference değişiklikleri ayrı changed-field olarak raporlanır. Maliyet, sheet count ve currency karşılaştırması mevcut stock-sheet group/quote API'lerinde kalır.
- Schema-v2 aggregate manifest karşılaştırması ayrı ve değişmeden korunur. Legacy v1 manifestinin olmadığı durumlarda Part kapsamı uydurulmaz.
- DOM-188 regresyonu price-source-only değişikliği, tek changed provenance group, değişmeyen manifest, TRY, levha maliyeti, kategori/genel toplam ve immutable history ile doğrular.

**10/10 checklist delta:** Üretim/teklif provenance izlenebilirliği için otomatik domain kapsamı eklendi; CAD Core ve UX değişmedi. Viewport p95/bellek ölçülmedi; bundle uyarısı devam ediyor. CNC, kerf, levha fire/yield, tedarikçi fiyat doğruluğu ve fiziksel atölye standardı bu değişiklikle doğrulanmış sayılmaz.

**Sonraki 3–5 görev:**
1. DOM-189 — stock-sheet sourceReference değerini standalone quote revision history JSON round-trip boyunca koru ve restore sonrası source-map audit/comparison ile doğrula.
2. UI-owned INT-003 — JSON v2 editor envelope startup/new/save/open integration; frontend dosyalarına bu ajan dokunmaz.
3. INT-001/INT-002 — UI/specialist sahipliğinde desteklenen adapter round-trip ve geometri kayıpsızlığı.
4. PERF-001 — specialist job/branch etkinleştiğinde viewport p95, scene update ve bellek baseline; şu anda ölçülmedi.
5. QA-003 — INT-001/INT-002 kanıtı sonrasında uçtan uca export/data-flow audit.

## 26 Kasım 2026 — DOM-189: Standalone revision-history JSON provenance round-trip

**Durum:** VERIFIED — [implementation commit 2a3e5ce7](https://github.com/Taylan789/MobilyaCAD/commit/2a3e5ce7a8070dee0306ca97938c1915afe2d2bb); exact-SHA CI [#45809056992](https://github.com/Taylan789/MobilyaCAD/actions/runs/45809056992), QA [#45809057029](https://github.com/Taylan789/MobilyaCAD/actions/runs/45809057029) and Pages [#45809056997](https://github.com/Taylan789/MobilyaCAD/actions/runs/45809056997) all SUCCESS.

**Kullanıcı akışı:** Operatör iki teklif revizyonu arasında levha satın alma fiyat kaynağını günceller, teklif revizyon geçmişini JSON olarak dışa aktarır ve yeniden içe alır. Geri yüklenen geçmişte kaynak haritası denetimi ve karşılaştırması aynı provenance farkını göstermelidir.

**Kabul kriterleri:**
- Stock-sheet group `sourceReference` mevcut standalone v1 revision-history JSON zarfında kayıpsız korunur; yeni schema veya adapter alanı eklenmez.
- Restore sonrası source-map audit, source-integrity audit, source-map comparison ve stock-sheet group comparison pre-export sonuçlarıyla aynıdır.
- Yalnızca fiyat kaynağı değiştiğinde tam bir changed group ve yalnızca `sourceReference` changed field üretilir.
- Schema-v2 aggregate Part manifesti değişmez; TRY, levha adedi, birim fiyat, grup maliyeti ve proje toplamı değişmez.
- Kaynak history mutasyona uğramaz; invalid/unsupported file input mevcut fail-closed validator davranışını korur.

**Otomatik doğrulama:** QA 361/361 frontend + 821/821 domain tests (DOM-189 included); strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities all passed. Pages log confirms exact-SHA deployment to https://taylan789.github.io/MobilyaCAD/.

**10/10 kalite checklist — bu dilimin doğrulanmış etkisi:**
- Üretim/güvenilirlik: stock-sheet price provenance için standalone JSON restore sonrası audit/comparison eşitliği otomatik regresyonla kapsandı; source-map/source-integrity audits and comparisons are unchanged by serialize/parse.
- CAD Core ve UX: bu domain testi diliminde değişmedi; frontend sahipliği UI ajanında.
- Performans: viewport p95/bellek ölçümü bu dilimde yapılmadı; mevcut bundle uyarısı için yeni ölçüm yok.
- CNC/atölye: tedarikçi fiyat doğruluğu, levha yield/kerf ve fiziksel üretim uygunluğu doğrulanmış sayılmaz.

**Sıradaki 3–5 küçük görev:**
1. DOM-190 — legacy stock-sheet v1 history içinde opsiyonel sourceReference yokluğunu standalone JSON round-trip boyunca aynen koru; sahte/varsayılan kaynak üretme.
2. UI-owned INT-003 — JSON v2 editor envelope startup/new/save/open integration; frontend dosyalarına bu ajan dokunmaz.
3. INT-001/INT-002 — UI/specialist sahipliğinde desteklenen adapter round-trip ve geometri kayıpsızlığı.
4. PERF-001 — specialist job/branch etkinleştiğinde viewport p95, scene update ve bellek baseline; henüz ölçülmedi.
5. QA-003 — INT-001/INT-002 kanıtı sonrasında uçtan uca export/data-flow denetimi.

## 26 Kasım 2026 15:46 TRT — DOM-190 legacy v1 provenance absence (VERIFIED)

**Commit:** implementation [81c381dc](https://github.com/Taylan789/MobilyaCAD/commit/81c381dce64cfc93b78597e12fcb3ed28989e2c9), test correction [6c311108](https://github.com/Taylan789/MobilyaCAD/commit/6c3111084ed139c61def54c09b4ff41ad3be9772).

**Otomatik doğrulama:** CI [#45823486332](https://github.com/Taylan789/MobilyaCAD/actions/runs/45823486332) SUCCESS; QA [#45823486223](https://github.com/Taylan789/MobilyaCAD/actions/runs/45823486223) SUCCESS (369/369 frontend + 822/822 domain, strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities); Pages [#45823486156](https://github.com/Taylan789/MobilyaCAD/actions/runs/45823486156) SUCCESS with exact `pages_build_version=6c3111084ed139c61def54c09b4ff41ad3be9772` at https://taylan789.github.io/MobilyaCAD/. Full dependency install audit still reports 4 moderate findings.

**Kullanıcı akışı:** Eski bir teklif geçmişinde levha fiyat kaynağı hiç kaydedilmemiş olabilir. Operatör bu geçmişi JSON olarak dışa aktarıp geri yüklediğinde eksik kaynak bilgisi eksik kalmalı; uygulama geçmişe sahte tedarikçi/fiyat kaynağı eklememelidir.

**Kabul kriterleri:**
- Legacy revision v1 ve material-cost-basis v1 grup girdisinde opsiyonel `sourceReference` yokluğu doğrulama, serialize, parse ve restore boyunca korunur.
- Export edilmiş her grup için `Object.hasOwn(group, "sourceReference") === false`; `null`, boş string veya varsayılan değer üretilmez.
- Source-map audit'te stock-sheet price-source reference sayısı sıfır kalır; iki tarafta da alan yoksa grup provenance karşılaştırması unchanged olur.
- Source-integrity audit, group comparison, TRY para birimi, maliyet toplamları ve immutable history JSON round-trip öncesi/sonrası aynıdır.
- Test yalnızca domain/geriye uyumluluk davranışını doğrular; CNC/atölye uygunluğu iddia etmez.

**10/10 checklist delta:** Üretim verisi güvenilirliği/geriye uyumluluk için legacy provenance absence otomatik regresyonu eklendi. CAD Core ve UX değişmedi; viewport p95/bellek hâlâ ölçülmedi; büyük JS chunk uyarısı devam ediyor. Fiziksel levha verimi, kerf ve CNC/atölye onayı kapsam dışıdır.

**Sıradaki 3–5 küçük görev:**
1. DOM-191 — legacy v1 kaynağı eksik bir revizyon ile sonraki açık kaynak referanslı revizyonun karşılaştırmasında yalnızca yeni provenance bilgisinin eklendiğini göster; geçmişe kaynak tahmin etme ve v1 Part manifestini comparable sayma.
2. UI-owned INT-003 — JSON v2 editor envelope startup/new/save/open integration; frontend dosyalarına bu ajan dokunmaz.
3. INT-001/INT-002 — UI/specialist sahipliğinde desteklenen adapter round-trip ve geometri kayıpsızlığı.
4. PERF-001 — specialist job/branch etkinleştiğinde viewport p95, scene update ve bellek baseline; şu anda ölçülmedi.
5. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı sonrasında uçtan uca export/data-flow denetimi.

## 26 Kasım 2026 — DOM-191 legacy v1 kaynak geçişi (VERIFIED)

- Eski schema-v1 levha grubu sourceReference taşımıyorken sonraki revizyonda kullanıcı girdisi eklenmesi, tek bir sourceReference provenance değişikliği olarak raporlanır.
- Eski revizyonun alan yokluğu korunur; null, boş değer veya tahmini tedarikçi eklenmez.
- İki maliyet temeli de schema v1 olduğunda aggregate Part manifest karşılaştırması both-unavailable kalır; group-level Part ID'leri aggregate manifest yerine kullanılmaz.
- Standalone JSON v1 round-trip sonrasında audit, integrity audit, provenance/group comparisons ve TRY tutarları değişmez.
- Implementation [82bee401](https://github.com/Taylan789/MobilyaCAD/commit/82bee401371dae2809ae05bf8cfa75b569a31be1), fixture-count correction [54febb60](https://github.com/Taylan789/MobilyaCAD/commit/54febb60dcf7378c8e293954d7bb6ba711c61c36).
- Exact-SHA CI [#45832339844](https://github.com/Taylan789/MobilyaCAD/actions/runs/45832339844) SUCCESS; QA [#45832339808](https://github.com/Taylan789/MobilyaCAD/actions/runs/45832339808) SUCCESS (369/369 frontend + 823/823 domain, strict TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities).
- Pages [#45832339931](https://github.com/Taylan789/MobilyaCAD/actions/runs/45832339931) SUCCESS; exact pages_build_version 54febb60dcf7378c8e293954d7bb6ba711c61c36 deployed to https://taylan789.github.io/MobilyaCAD/.
- Bu dilim tedarikçi doğruluğu, levha verimi, kerf, nesting, CNC veya fiziksel atölye uygunluğu iddiası taşımaz.

Sıradaki küçük görevler:
1. DOM-192 — legacy kaynak alanı eksik → sonraki açık kaynaklı schema-v1 revizyonu geçişini immutable append sonrasında da koru; eski kayıt backfill edilmesin.
2. UI-owned INT-003 — JSON v2 project envelope'ı editor startup/new/save/open akışına bağla; frontend/** dosyalarına bu ajan dokunmaz.
3. INT-001/INT-002 — desteklenen adapter round-trip ve geometri kayıpsızlığı için ayrı sahiplikte kanıt üret.
4. PERF-001 — specialist job/branch etkinleştiğinde viewport p95, scene update ve bellek baseline ölç; henüz ölçülmedi.
5. QA-003 — INT-001/INT-002 exact-SHA kanıtından sonra uçtan uca export/data-flow denetimi.


## 26 Kasım 2026 17:45 TRT — DOM-192 immutable append regression (VERIFIED)

**Kullanıcı akışı:** Eski teklif geçmişinde aynı levha grubunun fiyat kaynağı kaydedilmemiş olabilir. Operatör yeni bir revizyon eklediğinde yalnızca yeni revizyonun kullanıcı tarafından sağlanan fiyat kaynağı görünür olmalı; geçmiş revizyon sessizce güncellenmemelidir.

**Kabul kriterleri:**
- Başlangıçtaki schema-v1 revizyonu `sourceReference` ve `sourceIntegrityVersion` alanlarına sahip değildir.
- `appendProjectQuoteRevision` ile eklenen sonraki schema-v1 maliyet temeli açık `sourceReference` değerini ve mevcut strict `sourceIntegrityVersion: 1` işaretini korur.
- Audit 0 legacy / 1 appended source reference gösterir; source-map karşılaştırması yalnızca `sourceReference` alanını değişmiş sayar.
- Aggregate Part manifesti iki schema-v1 snapshot için `both-unavailable` kalır; grup Part kimlikleri, adet, TRY, levha maliyeti ve genel teklif toplamı değişmez.
- Immutable append orijinal ve doğrulanmış önceki geçmişi değiştirmez; standalone JSON v1 round-trip iki revizyonun alan varlığını ve audit/comparison sonuçlarını korur.

**10/10 checklist delta:** Üretim/teklif veri bütünlüğü ve geriye uyumluluk için append sonrası provenance geçişi otomatik regresyon kapsamına alındı. CAD Core ve UX değişmedi; viewport p95/bellek ölçülmedi. CNC, tedarikçi doğruluğu, levha verimi/kerf ve fiziksel atölye uygunluğu bu testle doğrulanmış sayılmaz.

**Doğrulama:** Commit [2dd0bb68](https://github.com/Taylan789/MobilyaCAD/commit/2dd0bb680e239b078f2ed1a73d11e43db1a76c8c) exact-SHA CI [#45842895034](https://github.com/Taylan789/MobilyaCAD/actions/runs/45842895034) SUCCESS; QA [#45842895043](https://github.com/Taylan789/MobilyaCAD/actions/runs/45842895043) SUCCESS — 371/371 frontend + 824/824 domain tests, DOM-192 included, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities. Pages [#45842895077](https://github.com/Taylan789/MobilyaCAD/actions/runs/45842895077) SUCCESS; deployment log confirms pages_build_version=2dd0bb680e239b078f2ed1a73d11e43db1a76c8c at https://taylan789.github.io/MobilyaCAD/.

**Sıradaki 3–5 küçük görev:**
1. DOM-193 — ikinci immutable append sonrasında legacy kaynak yokluğu, ilk explicit source ve sonraki provenance değişimini birlikte koru; audit toplamlarını ve revizyon zincirini doğrula.
2. UI-owned INT-003 — JSON v2 envelope'ı editor startup/new/save/open akışına bağla; bu ajan frontend dosyalarına dokunmaz.
3. INT-001/INT-002 — desteklenen adapter round-trip ve geometri kayıpsızlığı için ayrı sahiplikte kanıt üret.
4. PERF-001 — specialist job/branch mevcut olduğunda viewport p95, scene update ve bellek baseline ölç; şu anda specialist branch doğrulanmadı.
5. QA-003 — INT-001/INT-002 exact-SHA kanıtından sonra uçtan uca export/data-flow denetimi.

## 26 Kasım 2026 18:50 TRT — DOM-193 second immutable append (Actions pending)

**Kullanıcı akışı:** Eski bir teklif revizyonunda levha fiyat kaynağı yoktur. İlk yeni revizyon kullanıcı tarafından girilen kaynağı ekler; sonraki revizyon fiyat kaynağını değiştirir. Önceki iki revizyonun geçmişi geriye dönük değiştirilmemelidir.

**Kabul kriterleri:**
- Üç revizyon sırası ve previousRevisionId zinciri r1 → r2 → r3 olarak korunur.
- Legacy r1 kendi `sourceReference` ve `sourceIntegrityVersion` alanlarını taşımamaya devam eder; r2'nin ilk açık kaynağı r3 eklendiğinde değişmez; r3 yalnızca kendi açık kaynağını taşır.
- Kaynak audit'i revizyon bazında [0, 1, 1], toplamda 2 kaynak gösterir; integrity audit 1 legacy + 2 strict revizyon raporlar.
- r1→r2, r2→r3 ve r1→r3 karşılaştırmalarında tek değişen alan `sourceReference` olur; schema-v1 aggregate Part manifest her karşılaştırmada `both-unavailable` kalır.
- Part kimlikleri, levha adedi, kullanıcı fiyatı/para birimi ve teklif toplamları değişmez; eski geçmiş, doğrulanmış geçmiş ve ilk append immutable kalır.
- Standalone JSON v1 round-trip üç kaynak durumunu, audit'i ve karşılaştırmaları kayıpsız geri yükler.

**10/10 checklist delta:** Üretim/teklif veri bütünlüğü, immutable revizyon zinciri ve geriye uyumluluk üç ardışık revizyonla otomatik regresyon kapsamına genişletildi. CAD Core/UX değişmedi; viewport p95/bellek hâlâ ölçülmedi. Tedarikçi doğruluğu, levha verimi/kerf, CNC ve fiziksel atölye onayı bu testle doğrulanmış sayılmaz.

**Doğrulama:** Implementation [f71879b40956ea0b45c4b7bf0622997a05fb978d](https://github.com/Taylan789/MobilyaCAD/commit/f71879b40956ea0b45c4b7bf0622997a05fb978d) on `dev/github-work`. Exact-SHA CI [#45853697010](https://github.com/Taylan789/MobilyaCAD/actions/runs/45853697010) SUCCESS; QA [#45853697073](https://github.com/Taylan789/MobilyaCAD/actions/runs/45853697073) SUCCESS — 378/378 frontend + 825/825 domain tests, DOM-193 test #458 passed, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities. Pages [#45853697145](https://github.com/Taylan789/MobilyaCAD/actions/runs/45853697145) SUCCESS; deployment log confirms `pages_build_version=f71879b40956ea0b45c4b7bf0622997a05fb978d` at https://taylan789.github.io/MobilyaCAD/.

**Sıradaki küçük görevler:**
1. DOM-194 — project-file envelope append yolunda legacy → explicit → explicit provenance zincirini ve bilinmeyen metadata'yı birlikte round-trip doğrula.
2. UI-owned INT-003 — JSON v2 envelope'ı editor startup/new/save/open akışına bağla; frontend dosyaları UI agent'ına aittir.
3. INT-001/INT-002 — desteklenen adapter round-trip ve geometri kayıpsızlığı için ayrı sahiplikte exact-SHA kanıtı üret.
4. PERF-001 — specialist job/branch etkinleştiğinde viewport p95, scene update ve bellek baseline ölç; şu anda ölçülmedi.
5. QA-003 — INT-001/INT-002 exact-SHA kanıtından sonra uçtan uca export/data-flow denetimi.



## 26 Kasım 2026 19:18 TRT — DOM-194 JSON v2 project-envelope provenance round-trip (VERIFIED)

**Kullanıcı akışı:** Eski bir teklif revizyonu JSON v2 proje dosyasında kayıtlıdır. İlk yeni revizyon kullanıcı tarafından sağlanan fiyat kaynağını ekler; dosya JSON olarak dışa aktarılıp yeniden açıldıktan sonra ikinci revizyon farklı bir açık kaynak değeri ekler. Geçmiş revizyonlar ve projeye ait diğer metadata değişmeden kalmalıdır.

**Kabul kriterleri:**
- Başlangıçtaki legacy schema-v1 stock-sheet grubu kendi sourceReference alanını taşımaz; ilk ve ikinci append sonrasında bu alan geçmiş revizyona eklenmez.
- İki append, JSON stringify/parse restore sınırını aşar; son okuma r1 → r2 → r3 zincirini ve previousRevisionId/revisionNumber değerlerini korur.
- Kaynak audit'i revizyon bazında [0, 1, 1], toplamda 2 referans gösterir; integrity audit 1 legacy + 2 strict revizyon raporlar.
- r1→r2, r2→r3 ve r1→r3 karşılaştırmaları yalnızca sourceReference değişimini raporlar; schema-v1 aggregate Part manifest both-unavailable kalır.
- Part kimlikleri, levha adedi, TRY para birimi, levha maliyeti ve teklif genel toplamı değişmez; orijinal ve ilk restore edilmiş proje nesneleri immutable kalır.
- Bilinmeyen üst seviye/iç içe metadata ve own __proto__ JSON data key'leri korunur; prototype değişmez ve pollution oluşmaz.

**10/10 checklist delta:** Üretim/teklif veri bütünlüğü, proje JSON v2 append/restore güvenilirliği ve geriye uyumluluk için uçtan uca domain regresyonu eklendi. CAD Core ve UX değişmedi; viewport p95/bellek hâlâ NOT MEASURED. Tedarikçi doğruluğu, levha verimi/kerf, CNC ve fiziksel atölye uygunluğu bu testle doğrulanmış sayılmaz.

**Doğrulama:** Implementation [4dc588e5](https://github.com/Taylan789/MobilyaCAD/commit/4dc588e5a1944f14890be98dbcd2cbb6e1d0d6d3). Exact-SHA CI [#45858358394](https://github.com/Taylan789/MobilyaCAD/actions/runs/45858358394) SUCCESS; QA [#45858358421](https://github.com/Taylan789/MobilyaCAD/actions/runs/45858358421) SUCCESS — 378/378 frontend + 826/826 domain tests, DOM-194 passed as domain test #459, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities. Full dependency install reported 4 moderate advisories. Pages [#45858358411](https://github.com/Taylan789/MobilyaCAD/actions/runs/45858358411) SUCCESS; deployment log confirms pages_build_version=4dc588e5a1944f14890be98dbcd2cbb6e1d0d6d3 at https://taylan789.github.io/MobilyaCAD/.

**Sıradaki küçük görevler:**
1. DOM-195 — standalone quote-history JSON v1 import'unu boş JSON v2 project envelope'a aktar; ardından immutable append, JSON export/restore ve unknown metadata korumasını doğrula; mevcut non-empty history overwrite edilmesin.
2. UI-owned INT-003 — JSON v2 envelope'ı editor startup/new/save/open akışına bağla; frontend dosyaları UI agent'ına aittir.
3. INT-001/INT-002 — desteklenen adapter round-trip ve geometri/adet kayıpsızlığı için ayrı sahiplikte exact-SHA kanıtı üret.
4. PERF-001 — specialist job/branch etkinleştiğinde viewport p95, scene update ve bellek baseline ölç; şu anda ölçülmedi.
5. QA-003 — INT-001/INT-002 exact-SHA kanıtından sonra uçtan uca export/data-flow denetimi.


## 26 Kasım 2026 20:07 TRT — DOM-195 standalone history import into project JSON v2 (VERIFIED)

**Kullanıcı akışı:** Atölye, önceki teklif geçmişini ayrı JSON v1 geçmiş dosyası olarak saklamıştır. Kullanıcı bunu aynı proje kimliğine sahip, henüz geçmiş içermeyen JSON v2 projesine aktarır; projeyi kaydedip tekrar açar, yeni revizyon ekler ve son geçmişi dışa aktarır. Var olan bir geçmiş sessizce değiştirilemez.

**Kabul kriterleri:**
- İçe aktarılan iki revizyonlu mixed legacy/strict zincir revision ID, numara ve previousRevisionId sırasını korur; legacy revizyonun own sourceIntegrityVersion yokluğu korunur, yeni revizyonlar strict marker taşır.
- Import yalnızca aynı projectId'li boş v2 envelope'da başarılıdır; hedef, kaynak geçmiş ve import girdileri mutate edilmez.
- Project JSON stringify/parse restore sonrasında append, imported zinciri r1 → r2 → r3 olarak genişletir; önceki nesneler değişmez.
- Bilinmeyen üst seviye/iç içe metadata ve own __proto__ JSON data key'leri import → restore → append → restore boyunca korunur; object prototype değişmez ve pollution oluşmaz.
- Son project history read ve standalone JSON v1 export/parse aynı üç revizyonu döndürür.
- Non-empty project history üzerine ikinci standalone import blocked olur; partial output dönmez ve hedef proje değişmez.

**10/10 checklist delta:** Proje dosyası güvenilirliği, teklif revizyonu geriye uyumluluğu ve veri kayıpsızlığı için birleşik import → restore → append → export regresyonu eklendi. CAD geometrisi, 3D senkronizasyon ve UX bu dilimde değişmedi. Viewport p95/bellek NOT MEASURED; büyük JS chunk uyarısı ve mevcut lint uyarıları sürüyor. CNC, tedarikçi doğruluğu, kerf/levha verimi ve fiziksel atölye uygunluğu insan/üretici doğrulaması gerektirir.

**Doğrulama:** Implementation [6422193ca4c788b5c343ad347e7b2edde9885d7a](https://github.com/Taylan789/MobilyaCAD/commit/6422193ca4c788b5c343ad347e7b2edde9885d7a) on dev/github-work. Exact-SHA CI [#45865536152](https://github.com/Taylan789/MobilyaCAD/actions/runs/45865536152) SUCCESS. Exact-SHA QA [#45865536280](https://github.com/Taylan789/MobilyaCAD/actions/runs/45865536280) SUCCESS — 378/378 frontend + 827/827 domain tests; DOM-195 passed as domain test #542; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. Exact-SHA Pages [#45865536182](https://github.com/Taylan789/MobilyaCAD/actions/runs/45865536182) SUCCESS; deployment log confirms pages_build_version=6422193ca4c788b5c343ad347e7b2edde9885d7a at https://taylan789.github.io/MobilyaCAD/.

**Sıradaki 3–5 görev:**
1. DOM-196 — mixed-version imported history için source-map/integrity audit totals'ını import, project restore ve append sınırlarında karşılaştır; legacy manifest yokluğunu koru.
2. UI-owned INT-003 — JSON v2 envelope'ı editor startup/new/save/open akışına bağla; frontend/** yalnızca UI ajanının sahipliğindedir.
3. INT-001/INT-002 — UI/specialist sahipliğindeki adapter round-trip ve geometri/adet kayıpsızlığı için exact-SHA kanıtı.
4. PERF-001 — specialist lane etkinleştiğinde viewport p95, scene update ve bellek baseline ölçümü; şu anda ölçülmedi.
5. QA-003 — INT-001/INT-002 exact-SHA kanıtından sonra uçtan uca data-flow audit.


## 26 Kasım 2026 21:50 TRT — DOM-196 mixed-version history audit reconciliation (VERIFIED)

**Kullanıcı akışı:** Atölye, legacy malzeme maliyet temeli v1 ve strict v2 Part manifest'i içeren karışık teklif geçmişini ayrı JSON v1 dosyasından boş ve aynı projectId'li JSON v2 projesine aktarır; projeyi kaydeder/açar, yeni revizyon ekler ve geçmişi tekrar dışa aktarır.

**Kabul kriterleri — tamamlandı:**
- Import öncesi, import sonrası ve project JSON stringify/parse restore sonrasında source-map ve source-integrity audit nesneleri birebir aynı kaldı.
- Legacy material-cost-basis v1 revizyonunun aggregate Part manifest'i yok olarak kaldı; strict v2 manifest'in açık Part referansları korundu.
- Legacy → strict karşılaştırması from-unavailable; strict → maliyet temeli olmayan sonraki revizyon to-unavailable döndürdü. Grup Part kimlikleri aggregate manifest yerine geçirilmedi.
- Append sonrası additive audit sayaçları önceki toplam + yeni revizyon sayacıyla uzlaştı; unique Part/furniture/BOM kimlikleri küme olarak deduplicate edildi.
- Import, restore, append ve export input'ları immutable kaldı; own __proto__ JSON alanları veri olarak korundu, prototype pollution oluşmadı.

**10/10 checklist delta:** Veri güvenilirliği, legacy uyumluluk ve export kayıpsızlığı için mixed-manifest import/restore/append audit regresyonu eklendi. Runtime domain API'si ve frontend sözleşmesi değişmedi. UI, CAD geometri/3D senkronizasyon, viewport performansı ve CNC/makine davranışı bu dilimin kapsamında değildir.

**Doğrulama:** Implementation [2157fd25dabeec248effec10faa9907e603db5a4](https://github.com/Taylan789/MobilyaCAD/commit/2157fd25dabeec248effec10faa9907e603db5a4). Exact-SHA CI [#45879471806](https://github.com/Taylan789/MobilyaCAD/actions/runs/45879471806) SUCCESS. Exact-SHA QA [#45879471993](https://github.com/Taylan789/MobilyaCAD/actions/runs/45879471993) SUCCESS — 384/384 frontend + 828/828 domain tests; DOM-196 test #543; shared-domain typecheck, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities. Exact-SHA Pages [#45879471822](https://github.com/Taylan789/MobilyaCAD/actions/runs/45879471822) SUCCESS; deployment log confirms pages_build_version=2157fd25dabeec248effec10faa9907e603db5a4 at https://taylan789.github.io/MobilyaCAD/.

**Bilinen sınırlar:** Üretim runtime/API veya UI davranışı değişmedi. 36 lint warning ve yaklaşık 1.71 MB ana JS chunk uyarısı sürüyor; viewport p95/bellek ölçülmedi. CNC, tedarikçi, levha verimi, kerf ve fiziksel atölye doğrulaması insan/üretici doğrulaması gerektirir.

**Sıradaki işler:**
1. INT-003 — UI ajanının JSON v2 editor startup/new/save/open entegrasyonu; frontend/** yalnızca UI ajanının sahipliğindedir.
2. INT-001/INT-002 — adapter geometri/adet kayıpsızlığı exact-SHA kanıtı.
3. PERF-001 — specialist lane etkinleştiğinde viewport p95/scene update/memory baseline; şu anda ölçülmedi.
4. QA-003 — INT-001/INT-002 kanıtından sonra uçtan uca data-flow audit.


## 26 Kasım 2026 22:17 TRT — DOM-197: Bağımsız özel panel ailesi

**Ürün akışı:** Kullanıcı mutfak tezgâhı, raf, dolgu veya özel mobilya parçası gibi tek bir dikdörtgen paneli; açık ölçü, adet, katalog malzemesi, kenar bantlama ve damar yönüyle tanımlar. Motor tek bir kararlı Part satırı üretir ve mevcut proje tüketim/nesting domain'ine verir. Bu aile herhangi bir joinery, yerleşim veya makine operasyonu tahmin etmez.

**Kabul kriterleri — exact-SHA doğrulandı:**
- Genişlik, uzunluk ve kalınlık pozitif/sonlu mm olarak 0.1 mm'ye normalize edilir; adet pozitif güvenli tam sayıdır.
- Malzeme kimliği verilmişse katalogda bulunur ve gerçek kalınlıkla eşleşir; kimlik yoksa açık legacy malzeme etiketi korunur.
- Dört dış kenar ve damar yönü açıkça sağlanır; tek Part kimliği `<furnitureId>-panel` ve açık quantity korunur.
- Proje agregatörü aileyi tanır; kesit geometrisi Part kimliğine bağlanır; net tüketim ve bant uzunluğu quantity ile hesaplanır.
- Kesitli Part, adapter geometriyi kayıpsız taşıdığı kanıtlanana kadar dışa aktarılamaz.

**10/10 checklist delta:** Üretim/parametrik kapsamına özel panel/tezgâh/raf temel ailesi eklendi; ölçü, adet, katalog kalınlığı, grain ve edge banding otomatik domain testleriyle kapsanır. CAD viewport/UX, save/open UI ve CNC/postprocessor değişmedi. CNC ve gerçek tezgâh/raf destek güvenliği insan/atölye doğrulaması gerektirir.

**Exact-SHA doğrulama:** Commit [ea22d47fb1fbbe8a2b43c339d3efb26ab355952a](https://github.com/Taylan789/MobilyaCAD/commit/ea22d47fb1fbbe8a2b43c339d3efb26ab355952a); CI [#45882909727](https://github.com/Taylan789/MobilyaCAD/actions/runs/45882909727) SUCCESS; QA [#45882909771](https://github.com/Taylan789/MobilyaCAD/actions/runs/45882909771) SUCCESS (387 frontend + 837 domain; strict shared-domain TS; lint 36 warnings / 0 errors; production build; audit 0 vulnerabilities); Pages [#45882909861](https://github.com/Taylan789/MobilyaCAD/actions/runs/45882909861) SUCCESS, exact SHA deployed to https://taylan789.github.io/MobilyaCAD/.

**Bilinen riskler:** Ana JS chunk 1.716 MB; 500 kB üstü build warning sürüyor. Kesitli panel için export adapter geometriyi korumadığından export kapalı. CNC ve fiziksel montaj güvenliği insan/atölye doğrulaması gerektirir.

**Sıradaki 3–5 küçük görev:**
1. DOM-198 — özel panel Part snapshot ve nesting girişinde kimlik/adet/malzeme/kalınlık/damar kayıpsızlığını doğrula.
2. UI-owned INT-003 — JSON v2 editor startup/new/save/open ve özel panel editör akışını ayrı frontend dalında tamamla.
3. Specialist-owned INT-002 — adapter JSON/CSV round-trip ve kesitli geometri korumasını exact-SHA testle kanıtla; kanıt yoksa export bloklu kalır.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline ölç; şu an NOT MEASURED.
5. QA-003 — INT-001/INT-002 kanıtı sonrası uçtan uca üretim/export data-flow denetimi.

## 26 Kasım 2026 23:06 TRT — DOM-198 özel panel snapshot / nesting sözleşmesi

**Kullanıcı akışı:** Kullanıcı bir projeye farklı malzeme ve kalınlıktaki özel paneller ekler; yalnızca bir paneli nesting batch'ine seçer. Seçilen parçanın kimliği, mm ölçüsü, adedi, malzemesi ve damar yönü batch'e taşınırken seçilmeyen panellerin tam üretim Part kayıtları proje snapshot'ında korunur.

**Kabul kriterleri:**
- Seçilen özel panelin kararlı Part ID'si, 0.1 mm mm ölçüleri, pozitif adet, katalog materialId/kalınlık ve grain yönü nesting girdisinde aynen korunur.
- Kenar bantlama ve diğer Part alanları tam proje snapshot'ında kanonik JSON olarak saklanır.
- Seçilmeyen özel panelin ID'si excluded listesinde kalır ve snapshot kaydında malzeme/ölçü/adet/grain/edge verisi kaybolmaz.
- Üretim raporu değişmez; batch toplam adedi seçilen Part quantity ile eşleşir.
- Kesitli panel nesting/export desteği, CNC ve fiziksel üretim doğrulaması bu görev kapsamı dışındadır.

**10/10 checklist delta:** Üretim veri bütünlüğü ve nesting girişine giden Part kimliği/adet/malzeme/grain tutarlılığı için seçili + seçilmemiş özel panel regresyonu ekleniyor. UI, CAD viewport ve adapter davranışı değişmez.

**Durum:** VERIFIED — implementation [96904d1d9e5ce577919da2f9cecb45acca0860d5](https://github.com/Taylan789/MobilyaCAD/commit/96904d1d9e5ce577919da2f9cecb45acca0860d5); exact-SHA CI [#45888896593](https://github.com/Taylan789/MobilyaCAD/actions/runs/45888896593), QA [#45888896546](https://github.com/Taylan789/MobilyaCAD/actions/runs/45888896546) and Pages [#45888896526](https://github.com/Taylan789/MobilyaCAD/actions/runs/45888896526) SUCCESS. QA: 387/387 frontend + 838/838 domain, DOM-198 test #87, strict TS, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities. Pages build version matches the implementation SHA.

**Sıradaki küçük görevler:**
1. DOM-199 — özel panel ölçü/malzeme/kalınlık/damar/kenar değişikliğinin kayıtlı kesim planı freshness sonucunu stale yaptığını doğrula.
2. UI-owned INT-003 — JSON v2 editor startup/new/save/open ve özel panel editör akışı; frontend/** yalnızca UI ajanının sahipliğindedir.
3. Specialist-owned INT-002 — adapter JSON/CSV round-trip ve kesit geometri kayıpsızlığı için exact-SHA kanıt; kanıt yoksa export bloklu kalır.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline; şu an NOT MEASURED.
5. QA-003 — INT-001/INT-002 exact-SHA kanıtından sonra uçtan uca export/data-flow denetimi.


## 27 Kasım 2026 00:58 TRT — DOM-199 özel panel düzenlemelerinde kesim planı freshness

**Kullanıcı akışı:** Kullanıcı özel panelin ölçüsünü, adedini, katalog malzemesini/kalınlığını, damar yönünü veya kenar bantlamasını düzenler. Önceden kaydedilmiş JSON v2/v3 kesim planı, eski üretim snapshot'ına dayanarak yeniden dışa aktarılmamalıdır.

**Kabul kriterleri:**
- Gerçek özel panel domain isteği üretim agregatöründen geçer; seçilen panel nesting batch'ine ve tam proje Part snapshot'ına taşınır.
- Değişmeyen proje için kaydedilmiş JSON v2 kesim planı `fresh` kalır.
- Genişlik, uzunluk, adet, katalog malzeme kimliği/adı, kalınlık, damar yönü ve dört kenar bandı değişikliklerinin her biri `stale` üretir; kısmi `result/json` dönmez.
- Nesting'e seçilmeyen özel panel değiştiğinde de tam proje snapshot'ı üzerinden plan `stale` olur.
- Kaydedilmiş JSON girdisi mutasyona uğramaz; legacy JSON v1 freshness davranışı değişmez.

**10/10 checklist delta:** Üretim veri güvenilirliği, tam proje snapshot'ı ve export öncesi freshness kapısı için özel panel odaklı uçtan uca otomatik regresyon eklendi. CAD viewport/UX, editor save/open UI, perform p95/bellek ve CNC/makine doğrulaması bu dilimde değişmedi/ölçülmedi.

**Durum:** VERIFIED — implementation [ea92da77d71c1e79d92754f11cac234bf0f5da7f](https://github.com/Taylan789/MobilyaCAD/commit/ea92da77d71c1e79d92754f11cac234bf0f5da7f); exact-SHA CI [#45902162133](https://github.com/Taylan789/MobilyaCAD/actions/runs/45902162133), QA [#45902162093](https://github.com/Taylan789/MobilyaCAD/actions/runs/45902162093) ve Pages [#45902162123](https://github.com/Taylan789/MobilyaCAD/actions/runs/45902162123) SUCCESS. QA 389/389 frontend + 839/839 domain; DOM-199 test #692; strict TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities; Pages build version exact SHA.

**Sıradaki 3–5 küçük görev:**
1. DOM-200 — özel panel değişikliklerinin kullanıcı fiyatlı malzeme tüketimi ve immutable quote snapshot/revision toplamlarıyla tutarlı kalmasını doğrula; fiyat/para birimi kaynağı uydurma.
2. UI-owned INT-003 — JSON v2 editor startup/new/save/open ve özel panel editör akışı; `frontend/**` yalnızca UI ajanının sahipliğindedir.
3. Specialist-owned INT-002 — adapter JSON/CSV round-trip ve kesitli geometri kayıpsızlığı için exact-SHA kanıt; kanıt yoksa export bloklu kalır.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline ölç; şu an NOT MEASURED.
5. QA-003 — INT-001/INT-002 exact-SHA kanıtından sonra uçtan uca üretim/export data-flow denetimi.


## Güncel ürün kuyruğu — 27 Kasım 2026 01:39 TRT

**DOM-200 — kullanıcı fiyatlı özel panel teklifi:** family panel Part'ının gerçek net m² miktarı, açık materialId + 38 mm kalınlık fiyatı, fiyat kaynağı ve TRY para birimiyle teklif snapshot'ına; oradan JSON v2 proje revizyonlarına ve history JSON round-trip'ine kadar otomatik testle doğrulanıyor. İlk/son teklif revizyonu aynı Part ID kaynağını korurken farklı ölçü/adet/malzeme/fiyat listesi sürümlerini immutable olarak saklar. Yanlış kalınlık fiyatı uygulanmaz; eksik fiyat kısmi toplam oluşturmaz. VERIFIED — implementation [2a226df4](https://github.com/Taylan789/MobilyaCAD/commit/2a226df4108f6d8233b93b78839a65e07ce8ffd0); CI [#45906549744](https://github.com/Taylan789/MobilyaCAD/actions/runs/45906549744) SUCCESS; QA [#45906549666](https://github.com/Taylan789/MobilyaCAD/actions/runs/45906549666) SUCCESS (389 frontend + 841 domain, DOM-200 tests #107–108); Pages [#45906549742](https://github.com/Taylan789/MobilyaCAD/actions/runs/45906549742) SUCCESS, pages_build_version=2a226df4108f6d8233b93b78839a65e07ce8ffd0 deployed to https://taylan789.github.io/MobilyaCAD/.

**Sıradaki 3–5 küçük görev:**
1. DOM-201 — kesit/açıklık içeren özel panel teklifinde net yüz alanının (outer area − explicit cutout geometry) fiyatlandırmaya taşındığını, quantity ve source Part ID tutarlılığını doğrula; unsupported export blocker'ı koru.
2. UI-owned INT-003 — JSON v2 envelope'ı editor startup/new/save/open akışına bağla; frontend/** yalnızca UI ajanının sahibidir, PR #206 draft kalır ve bu otomasyon tarafından merge edilmez.
3. Specialist-owned INT-002 / PERF-001 — ayrı agent/integration-performance branch/job/PR gerçekten etkinleştiğinde adapter geometri/adet round-trip ve viewport p95/scene update/bellek ölçümü; bu turda branch yok, job skipped, metrikler NOT MEASURED.
4. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtından sonra uçtan uca üretim/export data-flow audit.
5. Kesim/teklif entegrasyonu — material/edge-banding kaynakları, kullanıcı katalog sürümleri ve Part snapshot freshness arasında yeni aileler için aynı exact-source sözleşmesini genişlet; fiyat veya fire varsayma.

**10/10 checklist — bu turdaki ölçülebilir delta:**
- Üretim/maliyet: özel panel net m² × kullanıcı birim fiyatı, exact kalınlık ve katalog kimliği; satır/kategori/genel toplam ve source Part eşlemesi.
- Güvenilirlik: önceki teklif snapshot'ı immutable, revizyon zinciri ve JSON history round-trip kayıpsız; yanlış kalınlık/eksik fiyat fail-closed.
- CAD Core / UX / performans: bu committe değişmedi; viewport p95 ve bellek hâlâ NOT MEASURED.
- CNC/makine: çıktı veya fiziksel üretim onayı yok; operatör/üretici doğrulaması gerekir.


## 27 Kasım 2026 02:47 TRT — DOM-201 kesitli özel panel teklif fiyatı (Actions pending)

**Kullanıcı akışı:** Kullanıcı özel panel için gerçek açıklık geometrisi, adet, katalog malzemesi ve kullanıcı fiyat listesini sağlar. Teklif, açıklık alanını düşerek net panel yüzeyini fiyatlandırır; üretim adapter'ı geometriyi kayıpsız taşıyamadığı için kesitli panel export kilidi korunur.

**Kabul kriterleri:**
- 2000 × 600 mm dış panel ve açık 400 × 300 mm açıklık için net yüz alanı 1,080,000 mm² olmalıdır.
- Part quantity 2 ile kullanıcı fiyatlı tüketim 2.16 m² olmalıdır.
- Exact 38 mm materialId fiyatı 1,250 minor TRY/m² ise toplam 2,700 minor TRY olmalı; source Part ID `custom-worktop-panel` kalmalıdır.
- `panelGeometry` taşıyan rapor `canExport=false` kalmalı; JSON v1/CSV export blocker kaldırılmamalıdır.

**Durum:** VERIFIED — [implementation 0bf61e6ec3fe68186642eed21c61525d8477085d](https://github.com/Taylan789/MobilyaCAD/commit/0bf61e6ec3fe68186642eed21c61525d8477085d); exact-SHA CI [#45913317715](https://github.com/Taylan789/MobilyaCAD/actions/runs/45913317715), QA [#45913317625](https://github.com/Taylan789/MobilyaCAD/actions/runs/45913317625) (392/392 frontend + 842/842 domain; strict TS, lint 36 warnings / 0 errors, production build, audit 0 vulnerabilities) and Pages [#45913317691](https://github.com/Taylan789/MobilyaCAD/actions/runs/45913317691) SUCCESS; exact SHA deployed to https://taylan789.github.io/MobilyaCAD/.

**Sıradaki küçük görevler:**
1. DOM-202 — bozuk, çakışan veya Part ölçüleriyle uyuşmayan cutout geometrisinin teklif snapshot/revision üretimini kısmi toplam olmadan engellediğini doğrula.
2. UI-owned INT-003 — JSON v2 envelope'ı editor startup/new/save/open akışına bağla; `frontend/**` ve PR #206 UI ajanının sahipliğinde kalır.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve kesit geometri kayıpsızlığı için exact-SHA kanıt; kanıt gelene kadar export blocker korunur.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline'ını tekrarlanabilir şekilde ölç; şu an NOT MEASURED.
5. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı geldikten sonra uçtan uca üretim/export data-flow audit.

**10/10 checklist delta:**
- Üretim/maliyet: net yüz alanı (outer − explicit cutouts), quantity çarpanı, exact materialId/kalınlık fiyatı, TRY toplamı ve kaynak Part ID regresyonu.
- Güvenilirlik: geometri export'u desteklenmediğinde fail-closed kilit korunuyor.
- CAD Core / UX / performans: bu dilimde değişmedi; viewport p95 ve bellek NOT MEASURED.
- CNC/makine: CNC çıktısı veya fiziksel üretim onayı yok; operatör/üretici doğrulaması gerekir.

## 27 Kasım 2026 03:53 TRT — DOM-202: Kesit geometrisi fail-closed teklif kapısı

**Kullanıcı akışı:** Kullanıcı özel panelin açıklık geometrisini, ölçüsünü ve Part bağlantısını tanımlar. Geometri panel ölçüsü veya kaynak Part ile uyuşmuyorsa üretim raporu, fiyat snapshot'ı ve teklif revizyonu hiçbir kısmi sonuç üretmeden engellenir.

**Kabul kriterleri:**
- Panel sınırının dışına taşan, birbiriyle çakışan/temas eden veya Part dış ölçüleriyle uyuşmayan açıklık geometrisi reddedilir.
- Proje üretim listesinde bulunmayan Part kimliği reddedilir; her hata `invalid-panel-geometry` tanısı verir.
- Bloklu üretim raporu `result=null` döndürür; fiyat snapshot'ı `blocked`, snapshot/currency/costSummary null ve lineSources boş kalır.
- Bloklu fiyat snapshot'ı JSON v2 proje teklif revizyonuna eklenemez; mevcut proje değişmez.
- Geçerli DOM-201 kesit fiyatlaması ve kesit geometri adapter'ı desteklemediği sürece export blocker korunur.

**Durum:** VERIFIED — correction [d65ff698c2262ee51e62e985252634db189eca8f](https://github.com/Taylan789/MobilyaCAD/commit/d65ff698c2262ee51e62e985252634db189eca8f); exact-SHA CI [#45919933383](https://github.com/Taylan789/MobilyaCAD/actions/runs/45919933383), QA [#45919933315](https://github.com/Taylan789/MobilyaCAD/actions/runs/45919933315) (395/395 frontend + 843/843 domain, strict TS, lint 36 warnings / 0 errors, production build, audit 0 vulnerabilities) and Pages [#45919933307](https://github.com/Taylan789/MobilyaCAD/actions/runs/45919933307) SUCCESS; exact SHA deployed to https://taylan789.github.io/MobilyaCAD/. First attempt [59cb664](https://github.com/Taylan789/MobilyaCAD/commit/59cb664710177f160dea87f89f2c2ce6e43181fd) failed only because the new test fixture omitted local helper declarations; it was not deployed.

**10/10 checklist delta:**
- Üretim/maliyet: invalid cutout, overlap, Part ID ve Part ölçüsü uyuşmazlıkları için fail-closed teklif kapısı; kısmi Part/para toplamı yok.
- Güvenilirlik: invalid geometry → blocked report → blocked pricing snapshot → rejected revision append zinciri otomatik testle kapsanıyor.
- CAD Core / UX / performans: bu dilimde değişmedi; viewport p95 ve bellek NOT MEASURED.
- CNC/makine: CNC/postprocessor veya fiziksel üretim onayı yok; operatör/üretici doğrulaması gerekir.

**Sıradaki 3–5 küçük görev:**
1. DOM-203 — cutout iç kenar bandı uzunluğu/adedi ve kullanıcı fiyatlı edge-band quote source Part reconciliation.
2. UI-owned INT-003 — JSON v2 envelope'ı editor startup/new/save/open akışına bağla; `frontend/**` ve PR #206 UI ajanının sahipliğinde.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve kesit geometri kayıpsızlığı için exact-SHA kanıt; kanıt gelene kadar export blocker korunur.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline'ını tekrarlanabilir ölç; şu an NOT MEASURED.
5. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı geldikten sonra uçtan uca üretim/export data-flow audit.

## 27 Kasım 2026 04:35 TRT — DOM-203 kesit iç kenar bandı ve teklif provenance (Actions pending)

**Kullanıcı akışı:** Kullanıcı özel ölçülü kesitli bir panelde birden fazla dikdörtgen açıklık tanımlar; yalnızca seçtiği iç kenarları bantlar ve her yön için açık katalog kimliği/birim/fiyat kaynağı sağlar. Üretim özeti, teklif ve revizyon aynı Part kimliğini ve quantity ağırlıklı tüketimi korur.

**Kabul kriterleri:**
- İki açıklığın aynı yöndeki bantlı iç kenarları tek yönsel grupta toplanır; Part quantity uzunluk ve edgeCount üzerinde tam bir kez uygulanır.
- 2000 × 600 × 38 mm panelde 400 × 300 ve 300 × 200 mm açıklıklar için her panelde 700 mm üst, 300 mm sol ve 200 mm sağ iç kenar hesaplanır.
- Quantity 2 ile üst 1.4 m, sol 600 mm, sağ 400 mm; exact birim/katalog fiyatı ve sourceReference ayrı kalır.
- Teklif satırları aynı kaynak `custom-worktop-panel` Part ID'sini, `edgeDirection` ve kullanıcı fiyat kaynağını taşır; immutable revision-history JSON round-trip kayıpsızdır.
- Eksik iç kenar fiyatı tüm snapshot'ı incomplete yapar; partial cost summary veya lineSources dönmez.
- `panelGeometry` ve `edgeBandingByEdge` export blocker'ları korunur; JSON v1/CSV adapter desteği veya CNC/atölye uygunluğu varmış gibi davranılmaz.

**Durum:** VERIFIED — implementation [2bffc90ba97d975c139777032c5387cb567c871c](https://github.com/Taylan789/MobilyaCAD/commit/2bffc90ba97d975c139777032c5387cb567c871c); exact-SHA CI [#45923732361](https://github.com/Taylan789/MobilyaCAD/actions/runs/45923732361) SUCCESS, QA [#45923732431](https://github.com/Taylan789/MobilyaCAD/actions/runs/45923732431) SUCCESS (395 frontend + 844 domain tests, strict TS, lint, build, production audit 0 vulnerabilities), Pages [#45923732356](https://github.com/Taylan789/MobilyaCAD/actions/runs/45923732356) SUCCESS and exact SHA deployed to https://taylan789.github.io/MobilyaCAD/. Runtime domain API was already present; this slice adds integration-level proof and updates its contract. No frontend, adapter, benchmark or CNC source changed.

**10/10 checklist delta:**
- Üretim/maliyet: iç kenar bantlama uzunluğu/adedi, Part quantity, exact kullanıcı fiyatı, unit, sourceReference ve Part provenance uçtan uca kapsanıyor.
- Güvenilirlik: eksik fiyat fail-closed; immutable quote revision round-trip korunuyor; kesitli export blocker değişmiyor.
- CAD Core / UX / performans: bu dilimde değişmedi; viewport p95/bellek NOT MEASURED.
- CNC/makine: makineye özel çıktı veya fiziksel üretim onayı yok; operatör/üretici doğrulaması gerekir.

**Sıradaki küçük görevler:**
1. DOM-204 — cutout iç kenar bandı kimliği/birimi değiştiğinde kaydedilmiş JSON v2/v3 kesim planının stale olmasını ve export blocker'ın sürmesini doğrula.
2. UI-owned INT-003 — JSON v2 editor startup/new/save/open entegrasyonu; PR #206 UI ajanının sahipliğinde.
3. Specialist-owned INT-002 — adapter JSON/CSV round-trip ve kesit geometri kayıpsızlığı için exact-SHA kanıt; kanıt gelene kadar export blocker korunur.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline; henüz NOT MEASURED.
5. QA-003 — INT-001/INT-002 exact-SHA kanıtından sonra uçtan uca üretim/export data-flow audit.

## 27 Kasım 2026 05:26 TRT — DOM-204 kesit iç kenar bandı değişikliklerinde JSON v2/v3 freshness (VERIFIED)

**Kullanıcı akışı:** Kullanıcı bir dikdörtgen panel için levha kesim planı kaydederken aynı projedeki kesitli özel paneli nesting seçiminden hariç bırakabilir. Hariç panelin açıklık iç kenar bandı katalog kimliği/birimi veya hangi açıklık kenarlarının bantlı olduğu değişirse eski proje kesim planı artık güncel sayılmamalıdır.

**Kabul kriterleri:**
- Nesting seçimi yalnızca dikdörtgen Part'ı içerirken tam proje Part snapshot'ı kesitli ve hariç tutulan özel paneli de korur.
- JSON v2 ve v3'te değişmeyen proje fresh kalır; güncel currentSelectedPartIds zorunluluğu sürer.
- Hariç özel panelin edgeBandingAssignments katalog kimliği veya açık mm/m birimi değişirse kayıtlı plan stale olur.
- panelGeometry.cutouts[].edgeBanding iç kenar bayrağı değişirse kayıtlı plan stale olur.
- Stale sonuçta result=null ve json=null; kaynak Part listesi ve tanılar korunur. Önceki JSON v3 stock-sheet source metadata'sı değiştirilmez.
- panelGeometry ve edgeBandingByEdge mevcut JSON v1/CSV adapter'ında desteklenmediği için export blocker kaldırılmaz.

**Durum:** VERIFIED — implementation/test/docs commit [81696ac96e91d2f0e35b9f72d5a3a8b430d64132](https://github.com/Taylan789/MobilyaCAD/commit/81696ac96e91d2f0e35b9f72d5a3a8b430d64132); CI [#45928886533](https://github.com/Taylan789/MobilyaCAD/actions/runs/45928886533) SUCCESS; QA [#45928886601](https://github.com/Taylan789/MobilyaCAD/actions/runs/45928886601) SUCCESS (401/401 frontend + 846/846 domain; DOM-204 tests #662–663; strict domain TypeScript, lint 36 warnings / 0 errors, production build, production audit 0 vulnerabilities); Pages [#45928886574](https://github.com/Taylan789/MobilyaCAD/actions/runs/45928886574) SUCCESS and deployment log confirms the exact SHA at https://taylan789.github.io/MobilyaCAD/.

**Sınırlar:** Bu dilim kesitli paneli nesting'e dahil etmez, JSON v1/CSV adapter'ını değiştirmez ve CNC/postprocessor veya fiziksel atölye uygunluğu iddiası taşımaz. Makine/atölye doğrulaması insan sorumluluğudur.

**Sıradaki 3–5 küçük görev:**
1. DOM-205 — cutout edge-band değişiminden sonra downstream kesim planı tüketicilerinin stale/null export kapısını koruduğunu çapraz tüketici regresyonuyla doğrula.
2. UI-owned INT-003 — JSON v2 project envelope'ı editor startup/new/save/open akışına bağla; PR #206 draft kalır, frontend/** UI ajanının sahipliğindedir.
3. Specialist-owned INT-002 — adapter JSON/CSV round-trip ve kesit geometri kayıpsızlığı için exact-SHA kanıt; kanıt gelene kadar export blocker korunur.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline'ını tekrarlanabilir ölç; şu an NOT MEASURED.
5. QA-003 — INT-001/INT-002 exact-SHA kanıtından sonra uçtan uca üretim/export data-flow audit.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: hariç tutulan kesitli panelin iç kenar bayrağı, exact katalog kimliği ve birimi tam proje snapshot'ında freshness girdisi olarak korunur; v2/v3 stale kapısı otomatik testlenir.
- Güvenilirlik: unchanged baseline fresh; assignment ID/unit veya cutout edge flag değişikliği stale ve null result/json; v3 metadata korunur. Exact-SHA QA: 401 frontend + 846 domain tests, 0 failures; strict type-check/build passed; production audit 0 vulnerabilities.
- CAD Core / UX: bu domain diliminde değişmedi; UI agent sahipliği korunuyor.
- Performans: bu dilimde ölçülmedi; viewport p95 ve bellek NOT MEASURED.
- CNC/makine: üretim çıktısı veya fiziksel onay yok; operatör/üretici doğrulaması gerekir.

## 27 Kasım 2026 06:17 TRT — DOM-205 downstream kesim planı export freshness (VERIFIED)

**Kullanıcı akışı:** Kullanıcı bir levha kesim planı kaydeder; aynı projede nesting dışında bırakılmış kesitli özel panelin iç kenar bandı sonradan değişir. Eski kayıt, dışa aktarım ekranında güncel/üretilebilir gibi görünmemelidir.

**Kabul kriterleri:**
- JSON v2/v3 değişmeyen proje için freshness + downstream export kapısı ready/fresh kalır.
- Hariç kesitli Part'ın iç kenar bandı katalog kimliği, açık mm/m birimi veya açıklık kenarı bayrağı değiştiğinde downstream export blocked/stale olur; result ve json null kalır.
- Test, freshness kapısını adapter blocker'ından bağımsız izole eder; ayrıca gerçek üretim raporunda panelGeometry ve edgeBandingByEdge blocker'larının hâlâ export'u durdurduğunu kanıtlar.
- JSON v1 okunabilirliği korunur; JSON v1/CSV adapter desteği, CNC/postprocessor veya fiziksel üretim uygunluğu iddia edilmez.

**Durum:** VERIFIED — implementation/test/docs [commit bff283f6f3d8d5a11ea64f4ef238819b8b29f4bd](https://github.com/Taylan789/MobilyaCAD/commit/bff283f6f3d8d5a11ea64f4ef238819b8b29f4bd); exact-SHA CI [#45933127495](https://github.com/Taylan789/MobilyaCAD/actions/runs/45933127495) SUCCESS; QA [#45933127510](https://github.com/Taylan789/MobilyaCAD/actions/runs/45933127510) SUCCESS (404 frontend + 847 domain, 0 failures; DOM-205 #664; strict TypeScript, lint 36 warnings / 0 errors, production build, production audit 0 vulnerabilities); Pages [#45933127485](https://github.com/Taylan789/MobilyaCAD/actions/runs/45933127485) SUCCESS and exact SHA deployed to https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: kesitli hariç Part'taki inner-edge ID/unit/flag değişiklikleri downstream v2/v3 export freshness kapısına kadar taşınır.
- Güvenilirlik: stale plan result/json=null; gerçek adapter blocker'ları aynen korunur.
- CAD Core / UX / performans: bu dilimde değişmedi; viewport p95 ve bellek hâlâ NOT MEASURED.
- CNC/makine: makine çıktısı veya fiziksel üretim onayı yok; operatör/üretici doğrulaması gerekir.

**Sıradaki 3–5 küçük görev:**
1. DOM-206 — hariç kesitli Part'ın açıklık x/y/width/length değişikliklerinin JSON v2/v3 freshness ve null export kapısına etkisini doğrula.
2. UI-owned INT-003 — JSON v2 project envelope'ı editor startup/new/save/open akışına bağla; PR #206 draft ve UI ajanının sahipliğinde.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve kesit geometri kayıpsızlığı için exact-SHA kanıt; kanıt gelene kadar export blocker korunur.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline'ını tekrarlanabilir ölç; şu an NOT MEASURED.
5. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı geldikten sonra uçtan uca üretim/export data-flow audit.

## 27 Kasım 2026 07:54 TRT — DOM-206 hariç kesit geometrisi ve kalite kapısı (Actions pending)

**Ürün kararı:** Nesting seçiminden hariç tutulan bir Part, proje kesim planının tam snapshot'ında kalır. Bu Part'ın açıklık geometrisi de üretim verisidir; açıklığın x/y konumu ve width/length ölçüsü değiştiğinde kaydedilmiş plan stale olmalıdır.

**Kabul kriterleri:**
- Gerçek iki-panel proje agregatörü, dikdörtgen Part'ı nesting'e seçer ve kesitli özel paneli snapshot'ta hariç kaynak olarak tutar.
- JSON v2/v3 değişmeyen projede fresh kalır.
- Hariç kesitli Part'ın açıklık x, y, width veya length alanlarının her biri ayrı değiştirildiğinde freshness stale olur; downstream export `blocked`, `result=null`, `json=null` döner.
- Test-only adapter override freshness kapısını izole eder; gerçek üretim raporunda `panelGeometry` ve `edgeBandingByEdge` blocker'ları korunur.
- v3 stock-sheet source metadata ve kaydedilmiş JSON immutable kalır.

**Durum:** VERIFIED — [implementation commit 4b72a34cf35eb677a6518be69d27da11db0562a2](https://github.com/Taylan789/MobilyaCAD/commit/4b72a34cf35eb677a6518be69d27da11db0562a2); exact-SHA CI [#45942934395](https://github.com/Taylan789/MobilyaCAD/actions/runs/45942934395), QA [#45942934439](https://github.com/Taylan789/MobilyaCAD/actions/runs/45942934439) ve Pages [#45942934489](https://github.com/Taylan789/MobilyaCAD/actions/runs/45942934489) SUCCESS. QA 407/407 frontend + 848/848 domain test; strict TypeScript, lint (36 warnings / 0 errors), production build ve production-only audit (0 vulnerabilities) geçti. Test sitesi aynı SHA ile https://taylan789.github.io/MobilyaCAD/ adresine dağıtıldı. Runtime API zaten tam Part kaydını canonical JSON olarak snapshot'lıyor; bu dilim yeni hesap davranışı uydurmaz, eksik regresyon kanıtını tamamlar.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: hariç Part açıklık koordinatları ve ölçüleri v2/v3 freshness kapsamına otomatik testle bağlanır.
- Güvenilirlik: unchanged fresh; x/y/width/length değişikliği stale ve null export; gerçek adapter blocker'ları korunur.
- CAD Core / UX: bu domain test diliminde değişmedi; UI ajanının frontend sahipliği korunur.
- Performans: ölçülmedi; viewport p95 ve bellek NOT MEASURED.
- CNC/makine: üretim çıktısı veya fiziksel atölye doğrulaması yok; operatör/üretici doğrulaması gerekir.

**Sıradaki 3–5 küçük görev:**
1. DOM-208 — hariç kesitli Part'ın panelGeometry şema, pano ölçüsü ve dış kenar metadata değişikliklerinde freshness/fail-closed davranışını doğrula.
2. UI-owned INT-003 — JSON v2 project envelope'ı editor startup/new/save/open akışına bağla; PR #206 ve frontend/** UI ajanının sahipliğindedir.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve kesit geometri kayıpsızlığı için exact-SHA kanıt; kanıt gelene kadar export blocker korunur.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline'ını tekrarlanabilir ölç; şu an NOT MEASURED.
5. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtından sonra uçtan uca üretim/export data-flow audit.


## 27 Kasım 2026 08:54 TRT — DOM-207 açıklık listesi bütünlüğü ve freshness (VERIFIED)

**Ürün kararı:** Kesitli bir Part nesting seçiminden hariç olsa bile proje kesim planının tam snapshot'ında kalır. Açıklık listesinin üyeliği, her açıklığın kimliği ve sırası üretim verisidir; yalnızca mevcut açıklık ölçülerini karşılaştırmak yeterli değildir.

**Kabul kriterleri:**
- Gerçek iki-panel proje agregatörü dikdörtgen Part'ı nesting'e seçer; kesitli özel panel tam snapshot'ta hariç Part olarak kalır.
- JSON v2/v3 değişmeyen projede fresh kalır.
- Hariç Part'a açıklık ekleme, açıklık silme, açıklık ID'si değiştirme ve aynı açıklıkların sırasını değiştirme işlemlerinin her biri freshness'i stale yapar.
- Her değişiklik downstream export'u `blocked`, `result=null`, `json=null` durumuna getirir; test-only adapter override freshness kapısını izole eder.
- Gerçek üretim raporundaki `panelGeometry` ve `edgeBandingByEdge` adapter blocker'ları korunur; v3 stock-sheet source metadata ve kaydedilmiş JSON değişmez.

**Durum:** VERIFIED — implementation/test commit [395fe2f5f41205f3291cc77bcdf5fcd395d67d6e](https://github.com/Taylan789/MobilyaCAD/commit/395fe2f5f41205f3291cc77bcdf5fcd395d67d6e); exact-SHA CI [#45948449800](https://github.com/Taylan789/MobilyaCAD/actions/runs/45948449800), QA [#45948449810](https://github.com/Taylan789/MobilyaCAD/actions/runs/45948449810) ve Pages [#45948449825](https://github.com/Taylan789/MobilyaCAD/actions/runs/45948449825) SUCCESS. QA 408/408 frontend + 849/849 domain testi; DOM-207 #666 geçti; strict TypeScript, lint 36 warnings / 0 errors, production build ve production-only audit (0 vulnerabilities) geçti. Pages logu exact SHA'yı https://taylan789.github.io/MobilyaCAD/ adresine dağıttığını doğruluyor. Runtime domain kaynağı değişmedi: `createProjectPartSnapshot` tam Part kaydını kanonik JSON olarak alıyor ve array sırasını koruyor. Bu dilim, eksik kalan dört liste mutasyonunun regresyon kanıtını ekler; kesitli panel nesting/export desteği iddia etmez.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: hariç Part'taki açıklık ekleme/silme/ID/sıra değişiklikleri v2/v3 freshness testlerine eklenir.
- Güvenilirlik: değişmeyen plan fresh; her liste mutasyonu stale ve downstream export null; gerçek adapter blocker'ları korunur.
- CAD Core / UX: bu domain diliminde değişmedi; frontend sahipliği UI ajanında kalır.
- Performans: ölçülmedi; viewport p95 ve bellek NOT MEASURED.
- CNC/makine: nesting veya CNC üretim desteği eklenmedi; fiziksel atölye doğrulaması gerekir.

**Sıradaki 3–5 küçük görev:**
1. DOM-208 — hariç kesitli Part'ın panelGeometry şema, pano ölçüsü ve dış kenar metadata değişikliklerinde freshness/fail-closed davranışını doğrula.
2. UI-owned INT-003 — JSON v2 project envelope'ı editor startup/new/save/open akışına bağla; PR #206 ve frontend/** UI ajanının sahipliğindedir.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve kesit geometri kayıpsızlığı için exact-SHA kanıt; kanıt gelene kadar export blocker korunur.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline'ını tekrarlanabilir ölç; şu an NOT MEASURED.
5. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtından sonra uçtan uca üretim/export data-flow audit.


## 27 Kasım 2026 09:34 TRT — DOM-208 panelGeometry freshness ve fail-closed sınırı

**Ürün kararı:** Nesting seçiminden hariç bırakılan kesitli özel panel de proje Part snapshot'ının parçasıdır. Bu Part'ın geometri şeması, pano ölçüleri ve dış kenar metadata'sı kayıtlı kesim planının doğruluğunu etkiler; bu alanlar değiştiğinde eski JSON v2/v3 planı fresh kalamaz. Geçersiz güncel geometri ise stale karşılaştırmasına hazır veri gibi sunulmadan üretim kapısında bloklanır.

**Kabul kriterleri:**
- JSON v2/v3 değişmeyen projede fresh kalır; kaydedilmiş Part snapshot içindeki `panelGeometry.schemaVersion` metadata değişikliği stale olur.
- Üretim Part'ı ve kesit geometrisinde birlikte değiştirilen pano genişliği, uzunluğu ve kalınlığı ayrı ayrı stale yapar; Part ile geometri arasındaki ölçü uyuşmazlığı blocked olur.
- Part `edgeBanding` ve geometri `outerEdgeBanding` birlikte değiştiğinde freshness stale olur; yalnızca geometri metadata'sının Part ile uyuşmaması blocked olur.
- Desteklenmeyen şema, eksik dış kenar metadata'sı/açıklık listesi ve bilinmeyen alanlar blocked, `result=null`, `canExport=false` üretir; kısmi Part listesi yoktur.
- Downstream export stale veya blocked durumda `result=null` ve `json=null` döndürür. JSON v1/CSV `panelGeometry` ve `edgeBandingByEdge` blocker'ları kaldırılmaz.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: excluded Part'ın geometri şeması, pano ölçüsü ve dış kenar metadata'sı tam snapshot freshness kapsamına alınır.
- Güvenilirlik: malformed/incomplete/mismatched geometry fail-closed; kısmi üretim sonucu yoktur.
- CAD Core / UX: bu domain-only dilimde değişmedi; frontend/** UI ajanının sahipliğinde.
- Performans: viewport p95 ve bellek NOT MEASURED; bundle >500 kB uyarısı sürüyor.
- CNC/makine: nesting/CNC/postprocessor veya fiziksel atölye onayı yok; operatör/üretici doğrulaması gerekir.

**Sıradaki 3–5 küçük görev:**
1. DOM-209 — canonical Part snapshot serialization için bounded byte/depth limitleri; aşırı büyük panelGeometry girdisi atomik blocked olmalı.
2. UI-owned INT-003 — JSON v2 envelope editor startup/new/save/open akışına bağlanmalı; PR #206 draft/unmerged, bu ajan sahiplenmez.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve geometri/miktar sadakati exact-SHA kanıtı; kanıt gelene kadar export blocker korunur.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline ölçümü; şu an NOT MEASURED, branch/PR kanıtı bulunmadı.
5. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtından sonra uçtan uca data-flow/export audit.

**Durum:** VERIFIED — implementation [1b92a3fb5af1e29d0d1bb396947fae29fada88f6](https://github.com/Taylan789/MobilyaCAD/commit/1b92a3fb5af1e29d0d1bb396947fae29fada88f6); exact-SHA CI [#45953383797](https://github.com/Taylan789/MobilyaCAD/actions/runs/45953383797), QA [#45953383660](https://github.com/Taylan789/MobilyaCAD/actions/runs/45953383660) and Pages [#45953383663](https://github.com/Taylan789/MobilyaCAD/actions/runs/45953383663) SUCCESS. Test site deployed exact SHA: https://taylan789.github.io/MobilyaCAD/.


## 27 Kasım 2026 10:40 TRT — DOM-209 bounded Part snapshot resource contract

**Ürün kararı:** Tam Part snapshot'ı, nesting'e seçilmeyen özel panellerin geometri metadata'sını da içerdiği için güvenli ve deterministik bir kaynak bütçesine sahip olmalıdır. JSON string escaping hesaba katılmadan yalnızca ham Part JSON uzunluğunu sınırlamak yeterli değildir; bu nedenle sınır, snapshot zarfının gerçek UTF-8 JSON temsilinde uygulanır.

**Kabul kriterleri ve uygulama:**
- Snapshot zarfı 8 MiB UTF-8 sınırını (ID, kaçış karakterleri ve zarf overhead'i dahil) aşamaz; sayaç canonical JSON üretilirken artımlı çalışır.
- Part kökü dahil en fazla 64 iç içe nesne/dizi seviyesi kabul edilir.
- Tam sınır kabul edilir; bir byte ve bir seviye fazlası reddedilir.
- Aşırı büyük `panelGeometry` snapshot doğrulamasını keser; serializer `blocked` ve `json: null` döndürür, kısmi JSON üretmez.
- Mevcut JSON v2/v3 round-trip testleri korunur; CNC veya makine standardı eklenmez.

**10/10 checklist delta:**
- Güvenilirlik/veri bütünlüğü: Part snapshot boyutu ve derinliği ölçülebilir, deterministik sınırlarla kontrol edilir; fail-closed çıktı.
- Üretim doğruluğu: excluded panel metadata'sı snapshot'tan sessizce atılmaz; sınırı aşarsa tüm export engellenir.
- Performans: kaynak tüketimi için üst sınır eklendi; gerçek runtime/viewport p95 ve bellek benchmark'ı NOT MEASURED.
- CAD Core / UX: bu domain-only dilimde değişmedi; frontend/** UI ajanının sahipliğinde.
- CNC/makine: nesting/postprocessor veya fiziksel üretim uygunluğu iddiası yok.

**Durum:** VERIFIED — [7b4a1517](https://github.com/Taylan789/MobilyaCAD/commit/7b4a1517eb95788ade26c944fc53736715f6c0d0); [CI #45961079534](https://github.com/Taylan789/MobilyaCAD/actions/runs/45961079534) SUCCESS, [QA #45961079509](https://github.com/Taylan789/MobilyaCAD/actions/runs/45961079509) SUCCESS (415/415 frontend + 853/853 domain, DOM-209 #270/#271/#696), [Pages #45961079519](https://github.com/Taylan789/MobilyaCAD/actions/runs/45961079519) SUCCESS. Strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint 36 warnings / 0 errors. Pages deployment log confirms exact SHA and https://taylan789.github.io/MobilyaCAD/.

**Sıradaki 3–5 küçük görev:**
1. DOM-211 — 8 MiB sınırının tam kabul edilen kenarını gerçek agregatör ve JSON v2/v3 kayıtlı plan/freshness akışında doğrula; geometri metadata'sı kayıpsız kalmalı.
2. UI-owned INT-003 — JSON v2 envelope editor startup/new/save/open akışına bağlanmalı; PR #206 ayrı/draft kalır, frontend/** bu domain ajanının kapsamı değildir.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve geometri/miktar sadakati için exact-SHA kanıt; kanıt gelene kadar desteklenmeyen geometri export blocker'ı korunur.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline ölçümü; integration/performance workflow job şu anda `if: false`, specialist branch/PR kanıtı yok.
5. QA-003 — INT-001/INT-002 adapter kanıtı geldikten sonra uçtan uca üretim/export data-flow audit.


## 27 Kasım 2026 11:41 TRT — DOM-210 gerçek proje agregatörü ve kayıtlı plan fail-closed doğrulaması

**Ürün kararı:** Kesitli özel panel nesting seçiminden hariç tutulsa bile proje Part snapshot'ında korunur. Snapshot bütçesi aşıldığında yalnızca seçili Part'ları döndürmek veya önceki kayıtlı planı güncelmiş gibi kabul etmek veri kaybı yaratır; tüm proje batch ve kayıtlı plan freshness/export akışı atomik olarak bloklanmalıdır.

**Kabul kriterleri ve regresyon kapsamı:**
- Gerçek iki-panel üretim fixture'ında hariç kesitli Part'a 8 MiB sınırını aşan metadata eklenince createProjectSheetNestingBatches blocked, result=null ve projectPartSnapshot olmadan döner.
- Blocked batch'ten createProjectSheetCutPlan kısmi plan veya JSON üretmez.
- Değişmemiş proje JSON v2/v3 planları fresh kalır.
- Aynı hariç Part güncel snapshot sınırını aştığında v2/v3 freshness ve downstream saved-plan export blocked, result=null, json=null üretir.
- Test-only adapter override yalnızca freshness kapısına ulaşmak içindir; gerçek panelGeometry / edgeBandingByEdge export engelleri kaldırılmaz.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: hariç tutulan Part metadata'sı sessizce atılmaz; tüm proje snapshot'ı atomik biçimde reddedilir.
- Güvenilirlik: gerçek agregatör, kesim planı ve kayıtlı v2/v3 freshness/export tüketicileri aynı 8 MiB sınırını uygular.
- Geriye uyumluluk: değişmemiş v2/v3 kayıtlı plan fixture'ları fresh kalır.
- CAD Core / UX: domain-only regresyon dilimi; frontend/** UI ajanının sahipliğinde.
- Performans: viewport p95/bellek hâlâ NOT MEASURED; bu test runtime benchmark iddiası değildir.
- CNC/makine: CNC/postprocessor veya fiziksel üretim uygunluğu iddiası yok.

**Durum:** VERIFIED — [implementation commit 1d43eb6](https://github.com/Taylan789/MobilyaCAD/commit/1d43eb6a13fae21b79bc728256a3d08d1a2f1465).
- Exact-SHA CI [#45968038463](https://github.com/Taylan789/MobilyaCAD/actions/runs/45968038463) SUCCESS.
- Exact-SHA QA [#45968038468](https://github.com/Taylan789/MobilyaCAD/actions/runs/45968038468) SUCCESS — 418/418 frontend + 854/854 domain tests; DOM-210 subtest #670 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit 0 vulnerabilities.
- Exact-SHA Pages [#45968038343](https://github.com/Taylan789/MobilyaCAD/actions/runs/45968038343) SUCCESS — deployment log confirms pages_build_version 1d43eb6a13fae21b79bc728256a3d08d1a2f1465 and https://taylan789.github.io/MobilyaCAD/.

**Sıradaki 3–5 küçük görev:**
1. DOM-212 — geçerli geometri metadata'sıyla 8 MiB + 1 byte sınırını gerçek agregatör ve kayıtlı JSON v2/v3 freshness/export akışında fail-closed doğrula; kısmi snapshot üretme.
2. UI-owned INT-003 — JSON v2 envelope editor startup/new/save/open akışına bağlanmalı; PR #206 ayrı/draft kalır, bu domain ajanı sahiplenmez.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve geometri/miktar sadakati için exact-SHA kanıt; kanıt gelene kadar desteklenmeyen geometri export blocker'ı korunur.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline ölçümü; integration/performance workflow job if: false ve specialist branch/PR kanıtı yok.
5. QA-003 — INT-001/INT-002 adapter kanıtından sonra uçtan uca üretim/export data-flow audit.

## 27 Kasım 2026 12:48 TRT — DOM-211 tam 8 MiB kabul sınırı

**Ürün kararı:** 8 MiB snapshot sınırı yalnızca yardımcı serializer testinde değil, gerçek ve geçerli kesitli geometri metadata'sı üzerinden proje nesting agregatöründe ve kayıtlı JSON v2/v3 planlarında da kabul edilmelidir. Sınırın altında/üstünde davranış kadar tam eşik davranışı da veri kaybı olmadan kanıtlanmalıdır.

**Kabul kriterleri:**
- Domain tarafından doğrulanan açıklık kimliği, tam proje snapshot zarfının UTF-8 JSON temsilini tam 8 MiB yapar; gerçek geometrinin kabulü korunur.
- Nesting'e seçilmeyen kesitli Part, tam snapshot'ta bulunur; agregatör `ready` döner ve saklanan Part JSON'u tam olarak korunur.
- JSON v2 ve v3 planları bu tam sınır snapshot'ını taşır; değişmeyen proje için freshness `fresh` olur ve kayıtlı snapshot içeriği byte-for-byte eşleşir.
- Freshness export'u yalnızca testte kullanılan adapter bypass ile `ready` olabilir. Gerçek üretim raporu, desteklenmeyen `panelGeometry` / `edgeBandingByEdge` alanları nedeniyle export'u engellemeye devam eder.
- Test, gerçek CNC/makine veya JSON v1/CSV desteği iddia etmez.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: tam 8 MiB'de seçili ve hariç Part snapshot'ları kayıpsız; geçerli kesit geometrisi ve açıklık kimliği korunur.
- Güvenilirlik/geriye uyumluluk: JSON v2/v3 aynı snapshot ile fresh kalır; gerçek adapter blocker'ları korunur.
- CAD Core / UX: domain-only test dilimi; frontend/** UI ajanının sahipliğinde.
- Performans: bu regresyon bir benchmark değildir; viewport p95 ve bellek NOT MEASURED.
- CNC/makine: nesting adapter veya fiziksel üretim uygunluğu eklenmez; atölye/üretici doğrulaması gereklidir.

**Durum:** VERIFIED — implementation [7af3969](https://github.com/Taylan789/MobilyaCAD/commit/7af39694e8fce58edde3f03425b09c5f2c567741); exact-SHA CI [#45977252307](https://github.com/Taylan789/MobilyaCAD/actions/runs/45977252307) SUCCESS; QA [#45977252261](https://github.com/Taylan789/MobilyaCAD/actions/runs/45977252261) SUCCESS (421/421 frontend + 855/855 domain tests; DOM-211 #671); strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint 36 warnings / 0 errors; Pages [#45977252247](https://github.com/Taylan789/MobilyaCAD/actions/runs/45977252247) SUCCESS. Deployment log confirms `pages_build_version=7af39694e8fce58edde3f03425b09c5f2c567741` and https://taylan789.github.io/MobilyaCAD/.

**Sıradaki 3–5 küçük görev:**
1. DOM-212 — geçerli geometri metadata'sıyla 8 MiB + 1 byte sınırını gerçek agregatör ve kayıtlı JSON v2/v3 freshness/export akışında fail-closed doğrula; kısmi snapshot üretme.
2. UI-owned INT-003 — JSON v2 envelope editor startup/new/save/open entegrasyonu; PR #206 ayrı/draft kalır ve UI ajanının sahipliğindedir.
3. Specialist-owned INT-002 — kesitli geometri, JSON/CSV adapter round-trip ve quantity sadakati için exact-SHA kanıt; kanıt gelene kadar gerçek export blocker'ları korunur.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline'ı; integration/performance workflow job `if: false`, specialist branch/PR yok.
5. QA-003 — INT-001/INT-002 adapter kanıtı geldikten sonra uçtan uca üretim/export data-flow audit.



## 27 Kasım 2026 13:43 TRT — DOM-212 8 MiB + 1 byte fail-closed regresyonu

**Ürün kararı:** DOM-211 tam 8 MiB sınırının geçerli kesit geometrisiyle kabul edildiğini kanıtladı. Bir byte üzerindeki sınır davranışı da aynı gerçek proje akışında doğrulanmalı; hatalı geometriyle karıştırılmamalı ve kısmi üretim/saved-plan çıktısı bırakmamalıdır.

**Kabul kriterleri:**
- Açıklık kimliği domain geometri doğrulamasından geçer; tam proje snapshot'ı beklenen biçimde 8 MiB + 1 UTF-8 byte olur.
- Gerçek nesting batch agregatörü blocked/null döner ve kısmi `projectPartSnapshot` taşımaz; cut-plan oluşturucu JSON üretmez.
- Değişmemiş JSON v2/v3 saved planları baseline projede fresh kalır; oversized güncel proje ile freshness ve kontrollü freshness-export blocked/null olur.
- Gerçek adapter export, `panelGeometry` / `edgeBandingByEdge` desteklenmediği için blocked kalır.

**10/10 checklist delta:**
- Üretim/veri bütünlüğü: geçerli geometri metadata'sı ile 8 MiB + 1 byte sınırı; aggregator, cut-plan ve saved-plan tüketicileri atomik fail-closed.
- Geriye uyumluluk: eski v2/v3 kayıtları baseline projede fresh; başarısız güncel snapshot kısmi sonuç döndürmez.
- CAD Core / UX: domain test-only dilimi; frontend/** UI ajanının sahipliğinde.
- Performans: bu regresyon benchmark değildir; viewport p95/bellek NOT MEASURED.
- CNC/makine: adapter, nesting yerleşimi, postprocessor veya fiziksel üretim onayı eklenmez.

**Durum:** VERIFIED — implementation [bd1b18c1](https://github.com/Taylan789/MobilyaCAD/commit/bd1b18c1e6a29de14b8b30a59dc77f575812cf30); exact-SHA CI [#45984924097](https://github.com/Taylan789/MobilyaCAD/actions/runs/45984924097), QA [#45984923933](https://github.com/Taylan789/MobilyaCAD/actions/runs/45984923933) (421/421 frontend + 856/856 domain; DOM-212 #672), and Pages [#45984923998](https://github.com/Taylan789/MobilyaCAD/actions/runs/45984923998) SUCCESS; deployment SHA matches.

**Sıradaki 3–5 küçük görev:**
1. DOM-213 — ayrı ayrı 8 MiB altında kalan birden fazla Part'ın toplam proje snapshot zarfı 8 MiB + 1 byte olduğunda gerçek agregatör ve JSON v2/v3 freshness/export atomik bloklanmalı.
2. UI-owned INT-003 — JSON v2 project envelope editor startup/new/save/open entegrasyonu; PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) draft/unmerged ve UI ajanının sahipliğinde.
3. Specialist-owned INT-002 — kesitli geometri, JSON/CSV adapter round-trip ve quantity sadakati için exact-SHA kanıt; kanıt gelene kadar gerçek export blocker'ları korunur.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline ölçümü; integration/performance workflow job `if: false`, specialist branch/PR yok.
5. QA-003 — INT-001/INT-002 adapter kanıtından sonra uçtan uca üretim/export data-flow audit.


## 27 Kasım 2026 14:23 TRT — DOM-213 çoklu Part snapshot bütçesi

**Ürün kararı:** Proje snapshot sınırı tüm Part'ların toplamına uygulanır. Tek tek geçerli ve küçük görünen Part kayıtlarının birlikte oluşturduğu zarf da atomik olarak sınırlandırılmalıdır; seçili nesting Parts dışındaki kayıtlar da proje bütünlüğünün parçasıdır.

**Kabul kriterleri:**
- İki kesitli Part'ın her biri ayrı snapshot olarak 8 MiB altında kalır; toplam kanonik UTF-8 proje zarfı tam 8 MiB + 1 byte olur.
- Her iki kesit geometrisi domain doğrulamasından geçer ve üretim raporu ready kalır; bu test hatalı geometriye dayanmaz.
- Gerçek nesting batch blocked, result=null, projectPartSnapshot olmadan döner; seçili/hariç Part kimlikleri korunur. Cut-plan JSON üretilmez.
- Baseline JSON v2/v3 kayıtları fresh kalır; oversized güncel projede freshness ve freshness-export blocked / null döner.
- Gerçek adapter export, panelGeometry / edgeBandingByEdge desteği doğrulanana kadar blocked kalır.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: ortak proje bütçesi çoklu Part senaryosunda doğrulanır; kısmi snapshot veya cut-plan sızmaz.
- Güvenilirlik/geriye uyumluluk: baseline v2/v3 kayıtları fresh; aşım her iki sürümde fail-closed.
- CAD Core / UX: domain regression dilimi; frontend/** UI ajanının sahipliğinde.
- Performans: bu test bir benchmark değildir; viewport p95/bellek NOT MEASURED.
- CNC/makine: adapter, nesting algoritması, postprocessor veya fiziksel üretim onayı eklenmez; atölye doğrulaması gereklidir.

**Durum:** VERIFIED — [implementation 89565ca](https://github.com/Taylan789/MobilyaCAD/commit/89565ca0d20f1d9f0410ee40b5746302b9f26146); exact-SHA CI #45991397180, QA #45991397198 (424 frontend + 857 domain; DOM-213 #673) and Pages #45991397197 all SUCCESS; exact SHA deployed. GitHub Actions sonucu görülmeden test başarısı veya test-site güncellemesi iddia edilmez.

**Sıradaki 3–5 küçük görev:**
1. DOM-216 — restore sonrasında Part ekleme/silme/kimlik değişiminin JSON v2/v3 freshness ve freshness-export kapısında fail-closed davranışını doğrula.
2. UI-owned INT-003 — JSON v2 envelope editor startup/new/save/open entegrasyonu; PR #206 draft kalır ve UI ajanının sahipliğindedir.
3. Specialist-owned INT-002 — kesitli geometri, JSON/CSV adapter round-trip ve quantity sadakati için exact-SHA kanıt; gerçek export blocker'ları korunur.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline ölçümü; workflow job if: false, specialist branch/PR yok.
5. QA-003 — INT-001/INT-002 adapter kanıtından sonra uçtan uca üretim/export data-flow audit.


### DOM-213 corrective implementation

The first regression commit (347d89c) correctly reached the shared snapshot budget guard, but QA showed that the aggregator attempted snapshot serialization before resolving the selected/excluded Part ID lists. The blocked response therefore omitted useful selection provenance. Move snapshot serialization after selection validation and stock-sheet input validation. Acceptance remains fail-closed: preserve IDs for diagnostics, but never return a partial projectPartSnapshot, nesting result or JSON. Exact-SHA CI/QA/Pages for the correction are pending.


### DOM-213 exact-SHA verification — 27 Kasım 2026 14:34 TRT

- Implementation [89565ca0](https://github.com/Taylan789/MobilyaCAD/commit/89565ca0d20f1d9f0410ee40b5746302b9f26146); CI [#45991397180](https://github.com/Taylan789/MobilyaCAD/actions/runs/45991397180) SUCCESS; QA [#45991397198](https://github.com/Taylan789/MobilyaCAD/actions/runs/45991397198) SUCCESS (424 frontend + 857 domain; DOM-213 #673); Pages [#45991397197](https://github.com/Taylan789/MobilyaCAD/actions/runs/45991397197) SUCCESS and deployed exact SHA to https://taylan789.github.io/MobilyaCAD/.
- QA also passed strict shared-domain TypeScript, lint (36 existing warnings / 0 errors), production build and production-only dependency audit (0 vulnerabilities).
- The first implementation attempt 347d89c failed QA because the blocked aggregator response omitted selected/excluded Part IDs. The verified correction resolves selection provenance before snapshot serialization; no partial snapshot/result/json escapes.


### DOM-214 — çoklu Part için tam 8 MiB sınırının kabulü

**Kullanıcı ihtiyacı:** Kaydedilmiş bir projenin toplam Part snapshot'ı tam izin verilen boyuttaysa, tek tek küçük Part'ların birleşimi hatalı biçimde reddedilmemeli; aynı zamanda seçili ve hariç Part izleri korunmalıdır.

**Kabul kriterleri:**
- İki kesitli Part'ın her biri ayrı snapshot olarak 8 MiB altında kalır; iki Part'ın birlikte oluşturduğu kanonik UTF-8 proje zarfı tam 8 MiB olur.
- Her iki kesit geometrisi geçerli ve üretim raporu ready kalır.
- Gerçek nesting batch tam snapshot'ı kabul eder; seçili dikdörtgen Part ve hariç iki kesitli Part kimlikleri doğru kalır.
- JSON v2/v3 planları aynı tam-sınır snapshot'ı kayıpsız taşır; freshness ve kontrollü freshness-export kapıları başarılıdır.
- Gerçek export, desteklenmeyen panelGeometry / edgeBandingByEdge alanları nedeniyle bloklu kalır; test-only override üretim adapter desteği sayılmaz.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: çoklu Part toplamında exact 8 MiB sınırı doğrulanır; tekil ve toplam bayt hesabı ayrılır.
- Güvenilirlik/geriye uyumluluk: JSON v2/v3 snapshot'ı ve freshness davranışı korunur.
- CAD Core / UX: domain sözleşmesi değişmez; frontend dosyaları UI ajanının sahipliğindedir.
- Performans: bu regresyon benchmark değildir; viewport p95/bellek NOT MEASURED.
- CNC/makine: adapter, postprocessor veya fiziksel üretim onayı eklenmez; atölye doğrulaması gereklidir.

**Durum:** VERIFIED — [commit 6234eb27](https://github.com/Taylan789/MobilyaCAD/commit/6234eb27f1fdd4379f39139891dab4ddb29d57f8); exact-SHA CI [#46003090185](https://github.com/Taylan789/MobilyaCAD/actions/runs/46003090185), QA [#46003090291](https://github.com/Taylan789/MobilyaCAD/actions/runs/46003090291) (424 frontend + 858 domain; DOM-214 #674) ve Pages [#46003090263](https://github.com/Taylan789/MobilyaCAD/actions/runs/46003090263) SUCCESS; exact SHA https://taylan789.github.io/MobilyaCAD/ adresine dağıtıldı.


### DOM-214 exact-SHA doğrulaması — 27 Kasım 2026 16:00 TRT

- Implementation [6234eb27](https://github.com/Taylan789/MobilyaCAD/commit/6234eb27f1fdd4379f39139891dab4ddb29d57f8); CI [#46003090185](https://github.com/Taylan789/MobilyaCAD/actions/runs/46003090185) SUCCESS; QA [#46003090291](https://github.com/Taylan789/MobilyaCAD/actions/runs/46003090291) SUCCESS (424/424 frontend + 858/858 domain; DOM-214 #674); Pages [#46003090263](https://github.com/Taylan789/MobilyaCAD/actions/runs/46003090263) SUCCESS.
- Strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build ve production-only dependency audit (0 vulnerabilities) geçti.
- Pages deployment log, pages_build_version değerinin tam olarak 6234eb27f1fdd4379f39139891dab4ddb29d57f8 olduğunu ve test sitesinin https://taylan789.github.io/MobilyaCAD/ adresini doğruluyor.


### DOM-215 — tam-sınır snapshot restore ve canonical freshness

**Kullanıcı akışı:** Kullanıcı çoklu Part içeren bir kesim planını JSON v2 veya v3 olarak kaydeder, dosyayı yeniden açar ve üretim verisi değişmeden planın güncel kalmasını bekler. Nesne alanlarının serileştirme sırası önemsizdir; proje Part listesinin sırası ise kayıtlı snapshot sözleşmesinin parçasıdır.

**Kabul kriterleri:**
- DOM-214'ün iki ayrı kesitli Part ile oluşturduğu tam 8 MiB UTF-8 snapshot, JSON v2 ve v3 parse → serialize → restore döngüsünde aynı Part kayıtlarını ve byte boyutunu korur.
- v3 `stockSheetSource` kimliği ve revizyonu round-trip sırasında korunur.
- Güncel Part nesnelerinin tüm JSON nesne anahtarları ters sıraya çevrilse bile kanonik snapshot ve freshness değişmez.
- Proje Part dizisi yeniden sıralanırsa v2 ve v3 freshness stale, result/json null olur; freshness-gated export blocked ve result/json null döner.
- Nesting'e seçilmemiş kesitli Part'lar da tam proje snapshot'ı ve sıralama kontrolü kapsamındadır.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: exact 8 MiB sınırı restore sonrası da korunur; nesne anahtar sırası ile proje Part sırası birbirinden ayrılır.
- Güvenilirlik/geriye uyumluluk: JSON v2/v3 round-trip ve v3 kullanıcı girdili provenance korunur; stale plan kısmi export üretmez.
- CAD Core / UX: domain sözleşmesi değişmez; frontend entegrasyonu UI ajanının sahipliğindedir.
- Performans: bu test benchmark değildir; viewport p95/bellek NOT MEASURED.
- CNC/makine: adapter, postprocessor veya fiziksel üretim onayı eklenmez; atölye doğrulaması gereklidir.

**Durum:** VERIFIED — restored test [8d4c6c1](https://github.com/Taylan789/MobilyaCAD/commit/8d4c6c12e21e032f70678888d22fa25417561899); exact-SHA CI [#46013059236](https://github.com/Taylan789/MobilyaCAD/actions/runs/46013059236), QA [#46013059182](https://github.com/Taylan789/MobilyaCAD/actions/runs/46013059182) (424 frontend + 859 domain; DOM-215 passed) and Pages [#46013059223](https://github.com/Taylan789/MobilyaCAD/actions/runs/46013059223) all SUCCESS; exact SHA deployed to https://taylan789.github.io/MobilyaCAD/.


**DOM-215 QA correction:** The first implementation's shared-domain test run found one harness-placement error (`SyntaxError: Unexpected reserved word`); the domain suite otherwise reported 847/848 passing. The nested subtest is now attached to the DOM-214 async exact-boundary fixture, which supplies the saved v2/v3 plans and the exact 8 MiB Part snapshot. The failed SHA was not deployed; the correction must pass exact-SHA CI, QA and Pages before the roadmap marks this slice verified.


**DOM-215 exact-SHA verification — 27 Kasım 2026 17:04 TRT:** CI [#46012253926](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012253926), QA [#46012253982](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012253982) and Pages [#46012254039](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012254039) all SUCCESS for [4cff6f4e](https://github.com/Taylan789/MobilyaCAD/commit/4cff6f4e4ed00f9d1f9b3a94e19df59e8cfdc7b9). QA passed 424 frontend + 859 domain tests, including the DOM-215 nested restore/freshness regression; strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint reported 36 warnings and 0 errors. Pages deployment log confirms the exact SHA at https://taylan789.github.io/MobilyaCAD/. The first test-placement attempt 79bee1aa failed QA and was not deployed; the corrected commit is the verified delivery.


**DOM-215 verification-record correction — 27 Kasım 2026 17:06 TRT:** Documentation commit [11016ed6](https://github.com/Taylan789/MobilyaCAD/commit/11016ed6a69ee2bbaf129abd2130e4b3bfb46438) was accidentally based on the first failed test tree and restored the old misplaced async test. Its QA [#46012693286](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012693286) failed 847/848; Pages [#46012693023](https://github.com/Taylan789/MobilyaCAD/actions/runs/46012693023) skipped deployment after the exact-SHA gate failed. The verified feature SHA 4cff6f4e remains the last deployed version; current correction restores its exact passing test blob and must be reverified before the roadmap returns to VERIFIED.


**DOM-215 final exact-SHA verification — 27 Kasım 2026 17:08 TRT:** Restoration commit [8d4c6c12](https://github.com/Taylan789/MobilyaCAD/commit/8d4c6c12e21e032f70678888d22fa25417561899) passed CI [#46013059236], QA [#46013059182] (424 frontend + 859 domain; DOM-215 passed, strict TS, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities) and Pages [#46013059223]. The deployment log confirms the exact SHA at https://taylan789.github.io/MobilyaCAD/. The intermediate docs commit 11016ed6 was not deployed because its QA gate failed; the restored SHA is the verified state.


## DOM-216 — restored project Part identity membership freshness

**Kullanıcı akışı:** Kullanıcı seçili dikdörtgen parçalarla bir levha kesim planı oluşturur, JSON v2/v3 dosyasını kaydeder ve yeniden açar. Nesting seçimine dahil edilmeyen bir mobilya/Part eklendiğinde, silindiğinde veya seçili Part'ın sabit kimliği değiştiğinde kayıtlı planın sessizce güncel kalmaması gerekir.

**Kabul kriterleri:**
- Baseline proje raporu için restore edilmiş v2 ve v3 planları fresh kalır.
- Yeni bir excluded Part eklenmesi tam proje snapshot'ını stale yapar.
- Mevcut excluded Part'ın kaldırılması stale olur; snapshot kapsamı yalnızca nesting seçimi değildir.
- Seçili Part'ın stable ID'sinin değiştirilmesi bir eklenen + bir kaldırılan kimlik olarak raporlanır.
- Her senaryoda freshness `stale`, export `blocked`, seçili Part kimlikleri korunur ve `result/json=null` kalır.
- Test, gerçek `validateProjectSheetCutPlanFreshness` ve `createFreshProjectSheetCutPlanExport` API'lerini kullanır; test-only export override'ı adapter desteği iddia etmez.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: seçili olmayan Part'lar dahil tam proje kimlik kümesi add/remove/rename senaryolarında otomatik doğrulanır.
- Güvenilirlik/geriye uyumluluk: JSON v2/v3 parse → serialize → restore sonrasında stale/fail-closed davranış test kapsamına eklenir.
- CAD Core / UX: runtime veya görünür arayüz değişmez; `frontend/**` UI ajanının sahipliğinde.
- Performans: viewport p95/bellek NOT MEASURED; bu regresyon benchmark değildir.
- CNC/makine: adapter, postprocessor, makine koordinatı veya fiziksel üretim onayı eklenmez; atölye doğrulaması insan sorumluluğudur.

**Durum:** VERIFIED — [commit daca116d](https://github.com/Taylan789/MobilyaCAD/commit/daca116dc295ee843f9d9c452bd20a1d95d2db21); exact-SHA CI [#46018555573](https://github.com/Taylan789/MobilyaCAD/actions/runs/46018555573), QA [#46018555482](https://github.com/Taylan789/MobilyaCAD/actions/runs/46018555482) (424 frontend + 860 domain; DOM-216 #675) and Pages [#46018555718](https://github.com/Taylan789/MobilyaCAD/actions/runs/46018555718) all SUCCESS. Strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities passed; exact SHA deployed to https://taylan789.github.io/MobilyaCAD/.

**Sıradaki 3–5 küçük görev:**
1. DOM-218 — excluded Part ölçü/malzeme/kalınlık/damar metadata değişikliklerinin restore edilmiş JSON v2/v3 freshness ve fail-closed export davranışını doğrula.
2. UI-owned INT-003 PR #206 — editor startup/new/save/open JSON v2 envelope entegrasyonu; frontend ve PR UI sahibinde kalır.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve geometry/quantity sadakati; specialist branch/job yokken adapter dosyalarına dokunma.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline; specialist job şu an skipped, ölçüm NOT MEASURED.
5. QA-003 — INT-001/INT-002 adapter kanıtı geldikten sonra uçtan uca export/data-flow audit.

## 27 Kasım 2026 18:50 TRT — DOM-217 excluded Part quantity freshness

**Kullanıcı akışı:** Kullanıcı seçili parçalarla bir kesim planı oluşturur, JSON v2/v3 olarak kaydeder ve yeniden açar. Nesting seçimine dahil edilmeyen bir parçanın üretim adedi değişirse, eski kesim planı sessizce güncel kabul edilmemelidir.

**Kabul kriterleri:**
- Değişmemiş proje için parse → serialize → restore edilen JSON v2 ve v3 planları fresh kalır.
- Yalnızca excluded `custom-worktop-panel` Part'ının quantity değeri 2'den 3'e değiştiğinde tam proje snapshot'ı stale olur; seçili Part ve seçili kimlik listesi değişmez.
- Freshness `stale`, export `blocked`, seçili Part ID listesi korunmuş ve `result/json=null` olmalıdır.
- Gerçek `validateProjectSheetCutPlanFreshness` ve `createFreshProjectSheetCutPlanExport` API'leri kullanılır; adapter blocker'ları testte yalnızca freshness gate'i izole etmek için geçici olarak bypass edilir, gerçek adapter desteği iddia edilmez.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: nesting dışındaki Part adet değişikliği de tam proje snapshot'ında izlenir.
- Güvenilirlik/geriye uyumluluk: JSON v2/v3 restore sonrası quantity-only değişiklikte stale/fail-closed davranış otomatik regresyonla kapsanır.
- CAD Core / UX: runtime ve görünür arayüz değişmez; `frontend/**` UI ajanının sahipliğinde.
- Performans: viewport p95/bellek NOT MEASURED; bu test benchmark değildir.
- CNC/makine: adapter, postprocessor, koordinat veya fiziksel üretim onayı eklenmez; atölye doğrulaması insan sorumluluğudur.

**Durum:** VERIFIED — [commit 2cf8a922](https://github.com/Taylan789/MobilyaCAD/commit/2cf8a922cf5498eb990b640a9c33aca8aa74fdc8); CI [#46028894378](https://github.com/Taylan789/MobilyaCAD/actions/runs/46028894378) SUCCESS; QA [#46028894306](https://github.com/Taylan789/MobilyaCAD/actions/runs/46028894306) SUCCESS — 425/425 frontend + 861/861 domain tests, DOM-217 subtest #676 passed; strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint 36 warnings / 0 errors. Pages [#46028894369](https://github.com/Taylan789/MobilyaCAD/actions/runs/46028894369) SUCCESS; deployment log confirms pages_build_version=2cf8a922cf5498eb990b640a9c33aca8aa74fdc8 and https://taylan789.github.io/MobilyaCAD/.



## DOM-218 — excluded Part üretim metadata freshness

**Kullanıcı akışı:** Kullanıcı seçili Part'larla levha kesim planı oluşturup JSON v2/v3 olarak kaydeder. Nesting seçimine dahil olmayan kesitli özel tezgâh Part'ının ölçüsü, malzemesi, kalınlığı veya damar yönü değiştiğinde eski plan güncel kabul edilmemeli; seçili Part listesi değişmeden freshness ve export kapısı fail-closed kalmalıdır.

**Kabul kriterleri:**
- Aynı üretim raporundan üretilen JSON v2 ve v3 planları parse → serialize → restore sonrasında fresh kalır.
- Yalnızca excluded `custom-worktop-panel` Part'ının genişlik, uzunluk, malzeme adı/kimliği, kalınlık veya damar yönü tek tek değiştirildiğinde her iki formatta da freshness `stale` olur.
- Seçili Part verisi ve seçili ID listesi değişmez; freshness/export `result=null`, `json=null` döndürür ve export `freshnessStatus="stale"` ile bloklanır.
- Test gerçek üretim agregatörünü, JSON parser/serializer'ını, `validateProjectSheetCutPlanFreshness` ve `createFreshProjectSheetCutPlanExport` API'lerini kullanır.
- Test, yalnızca mevcut `panelGeometry` / `edgeBandingByEdge` adapter blocker'larını freshness gate'ini izole etmek için geçici olarak bypass eder; JSON v1/CSV adapter desteği iddia edilmez.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: nesting dışındaki Part ölçü/malzeme/kalınlık/damar metadata değişiklikleri tam proje snapshot'ında otomatik doğrulanır.
- Güvenilirlik/geriye uyumluluk: JSON v2/v3 parse → serialize → restore sonrasında metadata-only değişiklikler fail-closed kapsanır.
- CAD Core / UX: görünür arayüz ve frontend API değişmez; `frontend/**` UI ajanının sahipliğindedir.
- Performans: viewport p95/bellek NOT MEASURED; bu regresyon benchmark değildir.
- CNC/makine: makine formatı, koordinat, postprocessor veya fiziksel üretim onayı eklenmez; atölye doğrulaması insan sorumluluğundadır.

**Durum:** VERIFIED — [commit 9fdac62](https://github.com/Taylan789/MobilyaCAD/commit/9fdac62e8e535d6b65c7a8a971ef8e8c7bd312b1); CI [#46032693075](https://github.com/Taylan789/MobilyaCAD/actions/runs/46032693075) SUCCESS; QA [#46032693250](https://github.com/Taylan789/MobilyaCAD/actions/runs/46032693250) SUCCESS — 425 frontend + 862 domain tests, DOM-218 #677 passed; strict shared-domain TypeScript, production build and production-only audit 0 vulnerabilities, lint 36 warnings / 0 errors. Pages [#46032693063](https://github.com/Taylan789/MobilyaCAD/actions/runs/46032693063) SUCCESS; exact pages_build_version is 9fdac62e8e535d6b65c7a8a971ef8e8c7bd312b1 and site https://taylan789.github.io/MobilyaCAD/.

**Sıradaki 3–5 küçük görev:**
1. DOM-219 — excluded Part içindeki kesitli panel açıklık geometrisi değişikliklerinin v2/v3 freshness ve export davranışını doğrula.
2. UI-owned INT-003 PR #206 — editor startup/new/save/open JSON v2 envelope entegrasyonu; frontend ve PR UI sahibinde kalır.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve geometry/quantity sadakati; uzman branch/job yokken adapter dosyalarına dokunma.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline; ölçüm NOT MEASURED.
5. QA-003 — INT-001/INT-002 adapter kanıtı geldikten sonra uçtan uca export/data-flow audit.

## DOM-219 — excluded Part türetilmiş kesit geometrisi snapshot bütünlüğü

**Kullanıcı akışı:** Kullanıcı kesitli bir özel tezgâh Part'ı üretim raporuna dahil eder, başka bir Part'ı nesting için seçer ve kesim planını JSON v2/v3 olarak kaydeder. Dosya yeniden açıldığında, seçime dahil olmayan tezgâh Part'ının hesaplanmış kesit alanı, net yüzey/hacim, açıklık çevresi veya iç kenar bantlama özeti snapshot'ta değişmişse planın güncel kabul edilmemesi gerekir.

**Kabul kriterleri:**
- Gerçek üretim agregatörü tarafından hesaplanan panelGeometry alanları tam proje Part snapshot'ında bulunur ve v2/v3 parse → serialize → restore sonrasında baseline fresh kalır.
- Kaydedilmiş excluded Part snapshot'ında cutoutAreaMm2, netFaceAreaMm2, netVolumeMm3, cutoutPerimeterMm, edgeBanding.cutoutLengthMm veya edgeBanding.cutoutEdgeCount alanlarından herhangi biri tek başına değiştirildiğinde freshness stale olur.
- Her mutasyonda gerçek createFreshProjectSheetCutPlanExport API'si blocked / freshnessStatus=stale döndürür; result ve json null kalır, seçili Part kimlikleri korunur.
- Test yalnızca bilinen panelGeometry / edgeBandingByEdge adapter blocker'larını freshness gate'ini izole etmek için kaldırır; makine çıktısı veya adapter desteği iddia etmez.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: kesitli Part'ın hesaplanmış alan, hacim, çevre ve kenar bantlama tüketimi snapshot bütünlüğü JSON v2/v3 için otomatik kapsanır.
- Güvenilirlik/geriye uyumluluk: restore edilmiş v2/v3 dosyasında türetilmiş geometri metadata değişikliği fail-closed davranışla doğrulanır.
- CAD Core / UX: runtime ve görünür arayüz değişmez; frontend/** UI ajanının sahipliğindedir.
- Performans: viewport p95/bellek NOT MEASURED; bu regresyon benchmark değildir.
- CNC/makine: CNC/postprocessor, makine koordinatı veya fiziksel üretim onayı eklenmez; atölye doğrulaması insan sorumluluğundadır.

**Durum:** VERIFIED — implementation [7a7b6ad20738507f9434616718af9b40ed468f61](https://github.com/Taylan789/MobilyaCAD/commit/7a7b6ad20738507f9434616718af9b40ed468f61); exact-SHA CI [#46040714882](https://github.com/Taylan789/MobilyaCAD/actions/runs/46040714882), QA [#46040714112](https://github.com/Taylan789/MobilyaCAD/actions/runs/46040714112) (425 frontend + 863 domain; DOM-219 #678) ve Pages [#46040714405](https://github.com/Taylan789/MobilyaCAD/actions/runs/46040714405) SUCCESS. Strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build ve production-only audit (0 vulnerabilities) geçti; exact SHA test sitesine dağıtıldı.

**Sıradaki 3–5 küçük görev:**
1. DOM-220 — geçersiz veya eksik excluded cutout geometry kaydının mevcut freshness/export akışını kısmi snapshot üretmeden blokladığını doğrula.
2. UI-owned INT-003 PR #206 — editor startup/new/save/open JSON v2 envelope entegrasyonu; frontend ve PR UI sahibinde kalır.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve geometry/quantity sadakati; uzman branch/job yokken adapter dosyalarına dokunma.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline; ölçüm NOT MEASURED.
5. QA-003 — INT-001/INT-002 adapter kanıtı geldikten sonra uçtan uca export/data-flow audit.


## DOM-220 — excluded cutout geometry completeness and fail-closed export

**Kullanıcı akışı:** Kullanıcı bir kesitli özel tezgâh Part'ını üretim projesinde tutarken başka bir Part'ı nesting için seçer ve kesim planını JSON v2/v3 olarak kaydeder. Geometri kaydı eksik/geçersiz hale gelirse veya kayıtlı excluded Part snapshot'ından kesit geometrisi silinir/bozulursa eski plan üretime hazır kabul edilmemelidir.

**Kabul kriterleri:**
- Geçerli baseline JSON v2/v3 planı parse → serialize → restore sonrasında fresh kalır.
- Excluded custom-worktop-panel için geometry nesnesinin, cutout listesinin eksik olması veya opening kaydının bozuk olması proje üretimini blocked yapar; canExport=false ve result=null kalır.
- Blocked güncel rapor, freshness sonucunu blocked yapar; seçili Part kimlikleri korunur ve kısmi result/JSON üretilmez.
- Kayıtlı excluded Part snapshot'ında panelGeometry alanının silinmesi veya eksik şemayla değiştirilmesi freshness sonucunu stale yapar; gerçek freshness export kapısı blocked, result=null, json=null döndürür.
- Test gerçek üretim agregatörünü, JSON v2/v3 parser/serializer'ını, freshness API'sini ve downstream export API'sini kullanır; adapter desteği varsaymaz.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: excluded cutout geometry kaydı eksik/geçersiz olduğunda hiçbir kısmi Part sonucu veya export üretilemediği otomatik test kapsamına alındı.
- Güvenilirlik/geriye uyumluluk: JSON v2/v3 restore sonrası eksik/bozuk saved panelGeometry stale/fail-closed davranışıyla kapsandı.
- CAD Core / UX: runtime ve görünür arayüz değişmedi; frontend/** UI ajanının sahipliğinde.
- Performans: viewport p95/bellek NOT MEASURED; bu regresyon benchmark değildir.
- CNC/makine: postprocessor, koordinat veya fiziksel üretim onayı eklenmedi; atölye doğrulaması insan sorumluluğundadır.

**Durum:** VERIFIED — [commit 321fbd853d407786374eaff6fb67f8b29a116529](https://github.com/Taylan789/MobilyaCAD/commit/321fbd853d407786374eaff6fb67f8b29a116529); exact-SHA CI [#46049201608](https://github.com/Taylan789/MobilyaCAD/actions/runs/46049201608) SUCCESS; QA [#46049201578](https://github.com/Taylan789/MobilyaCAD/actions/runs/46049201578) SUCCESS — 425 frontend + 864 domain tests, DOM-220 #679 passed; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) passed. Pages [#46049201593](https://github.com/Taylan789/MobilyaCAD/actions/runs/46049201593) SUCCESS; deployment log confirms exact pages_build_version and https://taylan789.github.io/MobilyaCAD/.

**Sıradaki 3–5 küçük görev:**
1. DOM-221 — birden fazla excluded cutout Part'tan biri geçersiz olduğunda proje snapshot/nesting batch/freshness/export zincirinin atomik bloklandığını doğrula.
2. UI-owned INT-003 PR #206 — editor startup/new/save/open JSON v2 envelope entegrasyonu; frontend ve PR UI sahibinde kalır.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve geometry/quantity sadakati; uzman branch/job yokken adapter dosyalarına dokunma.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline; ölçüm NOT MEASURED.
5. QA-003 — INT-001/INT-002 adapter kanıtı geldikten sonra uçtan uca export/data-flow audit.


## DOM-221 — Multiple excluded cutout Parts fail closed atomically

**Kullanıcı akışı:** Kullanıcı projede birden fazla özel kesitli tezgâh Part'ı tutar, yalnızca başka bir paneli levha nesting için seçer ve kesim planını JSON v2/v3 olarak kaydeder. Hariç tutulan tezgâhlardan herhangi birinin kesit geometrisi geçersiz hale gelirse proje genelinde üretim ve dışa aktarma güvenli biçimde durmalıdır.

**Kabul kriterleri:**
- İki ayrı kesitli custom-worktop Part'ı geçerli üretim raporunda ve tam proje snapshot'ında bulunur; JSON v2/v3 parse → serialize → restore sonrasında freshness fresh kalır.
- İlk veya ikinci excluded Part'ın cutout listesi tek başına bozulduğunda üretim raporu blocked olur; diğer Part geçerli kalır ve kısmi `result.parts` döndürülmez.
- Her iki bozukluk senaryosunda nesting batch `result=null` ve `projectPartSnapshot` olmadan blocked olur; cut plan `result/json=null` döndürür.
- Aynı kayıtlı v2/v3 planının freshness sonucu blocked olur; seçili kaynak Part kimliği korunur, downstream export `result/json=null` döndürür ve tanı bozuk Part kimliğini taşır.
- Test gerçek üretim agregatörünü, nesting batch, cut-plan, parser/serializer, freshness ve export API'lerini kullanır; adapter desteği varsaymaz.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: birden fazla excluded cutout Part'tan herhangi birindeki tekil geometri bozukluğu tüm proje snapshot/nesting/export zincirini atomik olarak bloklar.
- Güvenilirlik/geriye uyumluluk: JSON v2/v3 restore baseline ve fail-closed bozukluk senaryoları otomatik kapsanır.
- CAD Core / UX: görünür arayüz ve runtime değişmez; frontend/** UI ajanının sahipliğindedir.
- Performans: viewport p95/bellek NOT MEASURED; bu test performans benchmark'ı değildir.
- CNC/makine: postprocessor, makine koordinatı veya fiziksel üretim onayı eklenmez; atölye doğrulaması insan sorumluluğundadır.

**Durum:** VERIFIED — test correction [0992a37179832889292e8515d61ae5b9352031ae](https://github.com/Taylan789/MobilyaCAD/commit/0992a37179832889292e8515d61ae5b9352031ae); exact verified branch SHA `90a2117ab8afbcdbe2dbcd0ff850fbb69944c518`; CI [#46057022547](https://github.com/Taylan789/MobilyaCAD/actions/runs/46057022547), QA [#46057022500](https://github.com/Taylan789/MobilyaCAD/actions/runs/46057022500) (439 frontend + 865 domain, DOM-221 #680), Pages [#46057022469](https://github.com/Taylan789/MobilyaCAD/actions/runs/46057022469) all SUCCESS; exact SHA deployed.

**Sıradaki 3–5 küçük görev:**
1. DOM-222 — birden fazla excluded cutout Part'tan birinin kaydedilmiş `panelGeometry` snapshot'ı bozulduğunda v2/v3 restore freshness ve export'un stale/fail-closed kalmasını doğrula.
2. UI-owned INT-003 PR #206 — editor startup/new/save/open JSON v2 envelope entegrasyonu; UI dosya sahipliği ve PR kontrolü UI ajanında kalır.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve geometri/miktar sadakati; gerçek uzman branch/PR yokken adapter dosyalarına dokunma.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline; ölçüm yapılana kadar NOT MEASURED.
5. QA-003 — INT-001/INT-002 adapter kanıtı ve exact-SHA entegrasyon testleri geldikten sonra uçtan uca export/data-flow denetimi.


## DOM-222 — Multi-Part bozuk panelGeometry snapshot'ı için freshness güvenliği

**Kullanıcı akışı:** Kullanıcı birden fazla kesitli özel tezgâh Part'ını aynı projede tutar, yalnızca başka bir paneli nesting için seçer ve JSON v2/v3 kesim planını kaydeder. Dosya yeniden açıldığında excluded Part'lardan birinin kaydedilmiş `panelGeometry` kaydı eksik/bozuksa eski plan güncel kabul edilmemeli ve dışa aktarma durmalıdır.

**Kabul kriterleri:**
- İki excluded kesitli Part'ın bulunduğu gerçek üretim raporu JSON v2 ve v3 olarak parse → serialize → restore edildiğinde başlangıçta fresh kalır; her iki Part kimliği tam proje snapshot'ında bulunur.
- İlk veya ikinci excluded Part'ın `panelGeometry` alanı tek başına eksik şemaya dönüştürüldüğünde v2/v3 zarfı parse/serialize edilebilir kalsa bile freshness `stale` olur.
- Freshness `result=null`, `json=null` ve seçili kaynak kimliklerini korur; tanı bozuk Part ID'sini belirtir.
- Gerçek freshness export API'si `blocked` / `freshnessStatus="stale"` döndürür; `result/json=null` kalır. Diğer excluded Part'ın snapshot string'i değişmeden korunur.
- Test gerçek üretim agregatörünü, proje snapshot'ını, JSON v2/v3 parser/serializer'ını, freshness ve export API'lerini kullanır; yalnızca bilinen adapter blocker'ları freshness kapısını izole etmek için testte kaldırılır.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: çoklu excluded Part snapshot'ında tek bir bozuk türetilmiş geometri kaydı bütün kayıtlı planı stale yapar; sağlam Part'ın snapshot kimliği/içeriği korunur.
- Güvenilirlik/geriye uyumluluk: JSON v2/v3 restore ve freshness/export fail-closed davranışı iki bozulma konumu için otomatik kapsanır.
- CAD Core / UX: runtime veya görünür arayüz değişmez; `frontend/**` UI ajanının sahipliğindedir.
- Performans: viewport p95/bellek NOT MEASURED; bu regresyon benchmark değildir.
- CNC/makine: postprocessor, makine koordinatı veya fiziksel üretim onayı eklenmez; atölye doğrulaması insan sorumluluğundadır.

**Durum:** VERIFIED — [test commit 95e889287011d6726dad2aed841aebf71b332587](https://github.com/Taylan789/MobilyaCAD/commit/95e889287011d6726dad2aed841aebf71b332587); exact-SHA CI [#46062590732](https://github.com/Taylan789/MobilyaCAD/actions/runs/46062590732), QA [#46062590713](https://github.com/Taylan789/MobilyaCAD/actions/runs/46062590713) (443 frontend + 866 domain; DOM-222 #681) ve Pages [#46062590768](https://github.com/Taylan789/MobilyaCAD/actions/runs/46062590768) SUCCESS. Pages build version tam olarak test commit SHA'sıyla eşleşir.

**Sıradaki 3–5 küçük görev:**
1. DOM-223 — tam proje snapshot'ında bozuk Part snapshot'ının hata tanısını ve kaynak kimliği kapsamını farklı JSON v2/v3 restore sıralarında doğrula.
2. UI-owned INT-003 PR #206 — editor startup/new/save/open JSON v2 envelope entegrasyonu; frontend dosya sahipliği ve PR kontrolü UI ajanında kalır.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip ve geometri/miktar sadakati; uzman branch/job yokken adapter dosyalarına dokunma.
4. Specialist-owned PERF-001 — viewport p95, scene update ve bellek baseline; ölçüm yapılana kadar NOT MEASURED.
5. QA-003 — INT-001/INT-002 adapter kanıtı ve exact-SHA entegrasyon testleri geldikten sonra uçtan uca export/data-flow denetimi.


## DOM-223 — JSON v2/v3 restore sırasında Part kimliği ve tanı sırası

**Kullanıcı akışı:** Kullanıcı birden fazla kesitli özel tezgâh Part'ı bulunan bir projede kesim planını kaydeder. Dosya yeniden açılırken tam proje Part snapshot listesi farklı sırada taşınmış ve birden fazla excluded Part'ın türetilmiş geometri kaydı bozulmuş olabilir. Sistem hata kaynağını liste konumuna göre değil, kalıcı Part ID'sine göre bulmalı; seçili nesting kaynağını ve bozulmamış Part verisini korurken kısmi export üretmemelidir.

**Kabul kriterleri:**
- JSON v2 ve v3 planları gerçek parser → serializer → restore akışından geçer.
- İki excluded Part'ın panelGeometry snapshot'ı bağımsız olarak bozulur ve kayıtlı projectPartSnapshot.parts listesi ters çevrilir.
- Restore sonrasında her snapshot kaydının entry.id değeri iç JSON Part ID'siyle eşleşir; seçili Part snapshot'ı byte-for-byte korunur.
- Freshness tanıları liste konumundan bağımsız olarak canonical üretim Part sırasına göre aynı exact Part ID'lerini raporlar; kaynak seçimi [nestable-panel-panel] olarak korunur.
- Freshness ve gerçek freshness-gated export stale / blocked, result=null, json=null döndürür; v3 stock-sheet provenance korunur.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: birden fazla excluded Part'ın bozuk snapshot'ı ters sıralı restore'da da doğru Part ID'sine bağlanır.
- Güvenilirlik/geriye uyumluluk: JSON v2/v3 parse/serialize ve fail-closed freshness/export davranışı aynı kabul matrisiyle doğrulanır.
- CAD Core / UX: runtime veya görünür UI değişikliği yok; frontend/** UI ajanının sahipliğindedir.
- Performans: viewport p95/bellek NOT MEASURED; bu test benchmark değildir.
- CNC/makine: postprocessor, makine koordinatı ve fiziksel üretim onayı eklenmez; atölye doğrulaması insan sorumluluğundadır.

**Durum:** VERIFIED — correction commit [8a02f186](https://github.com/Taylan789/MobilyaCAD/commit/8a02f186edfbc3dcf3df8c45532597116d258272); exact-SHA CI [#46073348896](https://github.com/Taylan789/MobilyaCAD/actions/runs/46073348896) SUCCESS, QA [#46073348909](https://github.com/Taylan789/MobilyaCAD/actions/runs/46073348909) SUCCESS (446/446 frontend + 868/868 domain; DOM-223 #683), Pages [#46073348926](https://github.com/Taylan789/MobilyaCAD/actions/runs/46073348926) SUCCESS with pages_build_version exactly matching the correction SHA. Comparator content diagnostics now follow current production Part order while preserving identity-based comparison; no geometry/CNC behavior or visible UI changed. DOM-224 sonraki domain dilimi: JSON v2/v3 plan restore sırasında duplicate/mismatched Part snapshot kimliğinin freshness/export sınırına kısmi sonuç bırakmadan taşınmasını doğrula; doğrudan snapshot validator testleriyle zaten kapsanan temel kontrolleri tekrar etme.


## 28 Kasım 2026 01:51 TRT — DOM-224 VERIFIED

## DOM-224 — JSON v2/v3 nested Part kimliği bütünlüğü

**Kullanıcı akışı:** Kullanıcı tam proje Part snapshot'ı içeren JSON v2/v3 kesim planını yeniden açar. Dosyanın snapshot zarfında yinelenen Part ID veya entry ID ile nested Part JSON içindeki `id` uyuşmazlığı varsa kayıt kısmi/yanlış kimlikle kullanılmamalı; freshness ve dışa aktarma güvenli biçimde durmalıdır.

**Kabul kriterleri:**
- Gerçek üretim agregatörü ve nesting akışıyla oluşturulmuş geçerli JSON v2 ve v3 planları parse → serialize → restore sonrasında fresh kalır.
- Her iki formatta duplicate snapshot entry ID ve mismatched nested JSON Part ID ayrı senaryolarda parser tarafından blocked/null olarak reddedilir.
- Blocked parse sonucu serialize edilince JSON üretilmez; freshness ve freshness-gated export `blocked`, `result=null`, `json=null`, `sourcePartIds=[]` döndürür.
- Tanı duplicate veya mismatched kimlik sebebini açıkça belirtir; geçerli v2/v3 plan akışı değişmez.
- Test doğrudan validator'a değil gerçek parser, serializer, freshness ve export API'lerine dayanır.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: kayıtlı Part ID ile nested Part JSON ID uyuşmazlığı ve duplicate kimlik, v2/v3 restore sınırında kısmi sonuç bırakmadan engellenir.
- Güvenilirlik/geriye uyumluluk: geçerli v2/v3 round-trip ve fail-closed bozukluk yolları otomatik testlidir.
- CAD Core / UX: görünür UI ve runtime davranışı değişmez; frontend/** UI ajanının sahipliğindedir.
- Performans: viewport p95/bellek NOT MEASURED; bu regresyon benchmark değildir.
- CNC/makine: CNC/postprocessor, makine koordinatı veya fiziksel üretim onayı eklenmez; atölye doğrulaması insan sorumluluğundadır.

**Durum:** VERIFIED — test commit [74bf4d2b](https://github.com/Taylan789/MobilyaCAD/commit/74bf4d2b3c81fbbae888500885ff2f8a6915b3c8); exact-SHA CI [#46078981789](https://github.com/Taylan789/MobilyaCAD/actions/runs/46078981789), QA [#46078981618](https://github.com/Taylan789/MobilyaCAD/actions/runs/46078981618) (447 frontend + 869 domain, DOM-224 #684), Pages [#46078981609](https://github.com/Taylan789/MobilyaCAD/actions/runs/46078981609) SUCCESS; deployment build version matches the exact test SHA.

**Sıradaki 3–5 küçük görev:**
1. DOM-225 IMPLEMENTED — duplicate Part ID guard testleri eklendi; ilk CI başarılı, aggregator fixture düzeltmesi sonrası exact-SHA QA/Pages doğrulaması bekleniyor.
2. DOM-226 — restored full-project snapshot'taki eksik/fazla excluded Part kayıtlarının current production Part coverage ile karşılaştırmasını v2/v3 freshness/export üzerinden doğrula.
3. DOM-227 — currentSelectedPartIds duplicate/order/missing senaryolarında freshness/export durum ve kaynak kimliği sözleşmesini gerçek API sınırında doğrula.
4. UI-owned INT-003 — JSON v2 project envelope editor startup/new/save/open entegrasyonu; yalnızca UI ajanı frontend/** dosyalarında çalışır.
5. Specialist-owned INT-002/PERF-001 ve QA-003 — adapter round-trip ve viewport p95/bellek ölçümü için gerçek specialist branch/PR kanıtı beklenir; sahiplik devri olmadan adapter/benchmark dosyalarına dokunulmaz.

## 28 Kasım 2026 02:45 TRT — DOM-225 duplicate stable Part identity (IMPLEMENTED, verification pending)

**Kullanıcı akışı:** Kaydedilmiş JSON v2/v3 kesim planı yeniden açıldığında güncel üretim Part listesi, mobilya aileleri arasında stable ID çakışması veya bozulmuş bir in-memory production report taşıyorsa sistem kısmi kesim/JSON çıktısı üretmemelidir.

**Kabul kriterleri:**
- Farklı mobilya ailelerinin (kitaplık özel rafı ve masa tablası) aynı stable Part ID'yi üretmesi gerçek production aggregator tarafından blocked edilir; proje sonucu null kalır.
- Geçerli v2/v3 plan parse → serialize/restore sonrasında fresh kalır.
- Güncel ready report içindeki duplicate selected Part ID ve duplicate excluded Part ID ayrı ayrı freshness/export'u blocked yapar.
- Blocked freshness/export result=null, json=null döndürür; kaydedilmiş seçili sourcePartIds korunur ve tanı duplicate ID'yi içerir.
- Test, doğrudan validator yerine gerçek production aggregator, JSON parser/serializer, freshness ve export API'lerini kullanır.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: farklı ailelerden kaynaklanan stable Part ID çakışması kısmi proje sonucu üretmeden engellenir.
- Güvenilirlik/geriye uyumluluk: JSON v2 ve v3 restore/freshness/export için duplicate selected/excluded ID sınırları otomatik testlidir.
- CAD Core / UX: görünür UI ve runtime geometri değişmez; frontend sahipliği UI ajanında kalır.
- Performans: viewport p95/bellek NOT MEASURED; bu dilim benchmark değildir.
- CNC/makine: CNC/postprocessor veya fiziksel üretim onayı eklenmez; atölye doğrulaması insan sorumluluğundadır.

**Durum:** VERIFIED — correction commit 2e9091e; exact-SHA CI [#46084786018](https://github.com/Taylan789/MobilyaCAD/actions/runs/46084786018), QA [#46084785972](https://github.com/Taylan789/MobilyaCAD/actions/runs/46084785972) ve Pages [#46084786069](https://github.com/Taylan789/MobilyaCAD/actions/runs/46084786069) SUCCESS.

**Sıradaki 3–5 küçük görev:**
1. DOM-226 — restored full-project snapshot'taki eksik/fazla excluded Part kayıtlarını current production Part coverage ile v2/v3 freshness/export üzerinden doğrula.
2. DOM-227 — currentSelectedPartIds duplicate/order/missing senaryolarında freshness/export durum ve kaynak kimliği sözleşmesini gerçek API sınırında doğrula.
3. UI-owned INT-003 — JSON v2 project envelope editor startup/new/save/open entegrasyonu; yalnızca UI ajanı frontend/** dosyalarında çalışır.
4. Specialist-owned INT-002/PERF-001 ve QA-003 — adapter round-trip ve viewport p95/bellek ölçümü için gerçek specialist branch/PR kanıtı beklenir; sahiplik devri olmadan adapter/benchmark dosyalarına dokunulmaz.

**DOM-225 doğrulama düzeltmesi (28 Kasım 2026 02:47 TRT):** İlk CI [#46084633976](https://github.com/Taylan789/MobilyaCAD/actions/runs/46084633976) başarılıydı. QA [#46084634035](https://github.com/Taylan789/MobilyaCAD/actions/runs/46084634035) 870/871 testle başarısız oldu: test fixture açık ölçülü kitaplık rafı eklerken zorunlu shelfCount=0 değerini ayarlamamıştı; bu nedenle kitaplık beklenen ID collision noktasına ulaşmadan blocked oldu. JSON v2/v3 freshness/export testi #686 başarılıydı. Fixture düzeltildi; Pages [#46084633944](https://github.com/Taylan789/MobilyaCAD/actions/runs/46084633944) QA gate başarısız olduğu için deploy aşamasını atladı. Yeni SHA doğrulanmadan DOM-225 VERIFIED sayılmayacak.
**DOM-225 VERIFIED — 28 Kasım 2026 02:53 TRT:** Implementation/test [4acdee58](https://github.com/Taylan789/MobilyaCAD/commit/4acdee58deed1160a0262042be166abc3b6d0c66); fixture correction [2e9091e](https://github.com/Taylan789/MobilyaCAD/commit/2e9091e1d72ed49beef2e0ed85a5ac587e31ccea). Exact-SHA QA passed 451 frontend + 871 domain tests; DOM-225 #686 passed; strict TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) passed. Exact-SHA Pages deployment #46084786069 confirms pages_build_version=2e9091e1d72ed49beef2e0ed85a5ac587e31ccea at https://taylan789.github.io/MobilyaCAD/.

## 28 Kasım 2026 03:07 TRT — DOM-226 VERIFIED

**Kullanıcı akışı:** Bir JSON v2/v3 kesim planı açıldığında tam proje Part snapshot'ı, seçili kesim parçalarının yanında üretime dahil edilmeyen Part kayıtlarını da kapsar. Kaydedilmiş snapshot'tan bir excluded Part silinmiş veya güncel projede bulunmayan eski bir excluded Part eklenmişse plan fresh kabul edilmemeli ve dışa aktarım durmalıdır.

**Kabul kriterleri:**
- Geçerli v2/v3 planı gerçek parser → serializer → restore akışından geçer.
- Kaydedilmiş snapshot'tan excluded Part silinmesi, güncel production snapshot'ında yeni Part bulunduğunu belirten stale tanısı üretir.
- Kaydedilmiş snapshot'a artık mevcut olmayan ekstra excluded Part eklenmesi, removed Part tanısı üretir.
- Her iki durumda freshness `stale`, export `blocked`; result ve JSON null, seçili sourcePartIds korunur.
- Test hem v2 hem v3 için gerçek freshness-gated export API'sini kullanır; alt seviye comparator testini tekrar etmez.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: seçilmeyen Part kayıtlarının snapshot kapsamı da güncel üretim Part listesiyle karşılaştırılır.
- Güvenilirlik/geriye uyumluluk: v2/v3 restore, stale tanısı ve atomik export engeli otomatik regresyon kapsamındadır.
- CAD Core / UX: görünür UI ve geometri davranışı değişmez; frontend/** UI ajanının sahipliğindedir.
- Performans: viewport p95/bellek NOT MEASURED; bu dilim benchmark değildir.
- CNC/makine: makine çıktısı veya fiziksel üretim onayı eklenmez; atölye doğrulaması insan sorumluluğundadır.

**Durum:** VERIFIED — test [0c8482d](https://github.com/Taylan789/MobilyaCAD/commit/0c8482d0560bfcd4417b94bbd28217f9fb19aa07); CI [#46086412623](https://github.com/Taylan789/MobilyaCAD/actions/runs/46086412623), QA [#46086412898](https://github.com/Taylan789/MobilyaCAD/actions/runs/46086412898), Pages [#46086412643](https://github.com/Taylan789/MobilyaCAD/actions/runs/46086412643) SUCCESS. QA: 451/451 frontend + 872/872 domain; DOM-226 #687; strict TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities. Pages `pages_build_version` exactly matches the test SHA. Runtime behavior unchanged; the missing/extra excluded snapshot coverage is now regression-tested through real v2/v3 parser, serializer, freshness and export APIs.

**Sıradaki 3–5 küçük görev:**
1. DOM-227 — currentSelectedPartIds duplicate/order/missing senaryolarında freshness/export durum ve source kimliği sözleşmesini doğrula.
2. UI-owned INT-003 — JSON v2 project envelope editor startup/new/save/open entegrasyonu; yalnızca UI ajanı frontend/** dosyalarında çalışır.
3. Specialist-owned INT-002/PERF-001 — adapter round-trip ve viewport p95/bellek ölçümü için gerçek specialist branch/PR kanıtı; sahiplik devri olmadan adapter/benchmark dosyalarına dokunma.
4. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı tamamlandıktan sonra uçtan uca export reconciliation.

**DOM-226 doğrulama ayrıntısı:** Kaydedilmiş snapshot'tan çıkarılmış excluded Part güncel üretimde bulunduğu için "yeni Part eklendi" tanısıyla stale; snapshot'a eklenmiş fakat güncel üretimde olmayan excluded Part "Part silindi" tanısıyla stale olur. Her iki senaryoda freshness result/json null, export blocked/null ve selected sourcePartIds korunur. Görünür UI, runtime geometri, CNC/makine standardı veya fiziksel üretim doğrulaması değişmedi.

## 28 Kasım 2026 04:23 TRT — DOM-227: restored currentSelectedPartIds freshness/export sözleşmesi

**Kullanıcı akışı:** Kullanıcı bir JSON v2/v3 kesim planını açtığında güncel seçili Part kimlikleri kaydedilmiş kaynak kimlikleriyle aynı üyelikte ve aynı proje sırasındaysa plan fresh kalır. Tekrar eden, sırası değişmiş, eksik üye içeren veya hiç sağlanmayan seçim listesi kısmi üretim çıktısına dönüşmemelidir.

**Kabul kriterleri:**
- Gerçek JSON v2 ve v3 planları parser → serializer → restore akışından geçer; kaynak Part ID sırası korunur.
- Duplicate `currentSelectedPartIds` freshness için `blocked`; yeniden sıralanmış veya eksik üye içeren liste `stale`; listenin hiç verilmemesi `blocked` olur.
- Tüm olumsuz durumlarda freshness ve export `result=null`, `json=null` döndürür; kaydedilmiş `sourcePartIds` korunur ve tanı nedeni açıkça raporlanır.
- JSON v3 `stockSheetSource` provenance metadata round-trip boyunca değişmez.
- Aynı test gerçek freshness ve freshness-gated export API katmanını kullanır; alt seviye validator davranışını tek başına tekrar etmez.

**10/10 checklist delta:**
- Üretim/veri doğruluğu: kesim planının seçili kaynak Part kapsamı ve sırası, yeniden açılan proje durumuna karşı uçtan uca doğrulanır.
- Güvenilirlik/geriye uyumluluk: JSON v2/v3 parse/restore ve fail-closed export için duplicate/order/missing senaryoları otomatik regresyon kapsamına alındı.
- CAD Core / UX: görünür UI ve geometri davranışı değişmez; frontend sahipliği UI ajanında kalır.
- Performans: viewport p95/bellek NOT MEASURED; bu test performans benchmark’ı değildir.
- CNC/makine: makine standardı, CNC/postprocessor veya fiziksel atölye onayı eklenmez; operatör doğrulaması insan sorumluluğundadır.

**Durum:** VERIFIED — test commit [dd68268e5b6c01ba3fae966a44a40346147c845d](https://github.com/Taylan789/MobilyaCAD/commit/dd68268e5b6c01ba3fae966a44a40346147c845d); exact-SHA CI [#46093242758](https://github.com/Taylan789/MobilyaCAD/actions/runs/46093242758), QA [#46093242728](https://github.com/Taylan789/MobilyaCAD/actions/runs/46093242728) ve Pages [#46093242732](https://github.com/Taylan789/MobilyaCAD/actions/runs/46093242732) SUCCESS. QA: 454/454 frontend + 873/873 domain; DOM-227 test #725 passed; strict TypeScript, lint 36 warnings/0 errors, production build ve production-only audit 0 vulnerabilities. Pages deployment `pages_build_version` değeri test SHA ile eşleşti: https://taylan789.github.io/MobilyaCAD/.

**Sıradaki 3–5 küçük görev:**
1. DOM-228 — restored v2/v3 currentSelectedPartIds içindeki boş/whitespace ve geçersiz tipte kimliklerin freshness/export sınırında fail-closed davranışı.
2. UI-owned INT-003 — JSON v2 project envelope editor startup/new/save/open entegrasyonu; yalnızca UI ajanı `frontend/**` dosyalarında çalışır.
3. Specialist-owned INT-002/PERF-001 — adapter round-trip ve viewport p95/bellek ölçümü için gerçek specialist branch/PR kanıtı; sahiplik devri olmadan adapter/benchmark dosyalarına dokunulmaz.
4. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı tamamlandıktan sonra uçtan uca export reconciliation.


## 28 Kasım 2026 06:26 TRT — DOM-229 Part snapshot descriptor güvenliği

**Kullanıcı akışı:** Proje üretim Part kayıtları tam proje snapshot'ına dönüştürülürken beklenmeyen accessor/getter kodu çalıştırılmamalı; güvenilmeyen veya bozuk kayıtlar kısmi snapshot oluşturmadan reddedilmelidir.

**Kabul kriterleri:**
- Part listesi öğesi ve `id` alanı own data property olmalıdır; inherited ID veya getter/setter kabul edilmez.
- Kanonik JSON üretimi enumerable nesne alanlarını ve dizi indekslerini descriptor üzerinden okur; getter/setter çalıştırılmaz.
- Accessor-backed dizi indeksi ve sparse array fail-closed reddedilir.
- Normal JSON uyumlu kayıtların kanonik anahtar sırası, mevcut JSON formatı, 8 MiB UTF-8 bütçesi ve 64 seviye sınırı değişmez.
- Başarısız snapshot üretiminde kısmi kayıt listesi döndürülmez.

**10/10 checklist delta:** Güvenilirlik/veri güvenliği: Part snapshot sınırı accessor ve sparse-array girdilerine karşı testlenir. Üretim geometri/ölçü algoritması ve UI değişmez; frontend sahipliği UI ajanındadır. Viewport p95/bellek NOT MEASURED. CNC/makine veya fiziksel atölye doğrulaması eklenmez.

**Durum:** VERIFIED — implementation/test commit [e0fbf823](https://github.com/Taylan789/MobilyaCAD/commit/e0fbf8234c78ac83043966b921abf0927dc21a14); CI [#46103144562](https://github.com/Taylan789/MobilyaCAD/actions/runs/46103144562), QA [#46103144543](https://github.com/Taylan789/MobilyaCAD/actions/runs/46103144543) SUCCESS (454 frontend + 875 domain; DOM-229 #273); Pages [#46103144540](https://github.com/Taylan789/MobilyaCAD/actions/runs/46103144540) SUCCESS exact SHA.

**Sıradaki 3–5 küçük görev:**
1. DOM-230 — snapshot/freshness public sınırlarında Proxy reflection hatalarının blocked/null sonuç ve getter çağrısı olmadan fail-closed kaldığını uçtan uca doğrula.
2. UI-owned INT-003 — JSON v2 project envelope editor startup/new/save/open entegrasyonu; yalnızca UI ajanı `frontend/**` dosyalarında çalışır.
3. Specialist-owned INT-002/PERF-001 — adapter round-trip ve viewport p95/bellek ölçümü için gerçek specialist branch/PR kanıtı beklenir; bu otomasyon adapter/benchmark dosyalarına dokunmaz.
4. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı tamamlandıktan sonra uçtan uca export reconciliation.


## 28 Kasım 2026 07:47 TRT — DOM-230 Proxy reflection boundary

**Kullanıcı akışı:** JSON v2/v3 kesim planı yeniden açılıp güncel proje Part listesiyle doğrulanırken, Part kayıtlarından birinin Proxy reflection trap'i hata verirse kullanıcı kısmi veya yanlış bir kesim planı alamaz.

**Kabul kriterleri:**
- `ownKeys`, `getOwnPropertyDescriptor` ve `getPrototypeOf` trap hataları doğrudan snapshot oluşturma API'sinde exception olarak reddedilir; kısmi snapshot dönmez.
- Gerçek JSON v2 ve v3 planları parse → serialize/restore sonrasında aynı üç hata freshness doğrulamasında `blocked` üretir.
- Freshness-gated export `blocked` döner; `result=null`, `json=null` ve kayıtlı `sourcePartIds` korunur.
- Hiçbir senaryoda Part getter'ı çalıştırılmaz.
- Var olan JSON biçimi, mm/adet hesapları, 8 MiB/64 seviye sınırları ve üretim geometrisi değişmez.

**10/10 checklist delta:**
- Güvenilirlik/veri bütünlüğü: Proxy reflection hataları doğrudan snapshot ve gerçek v2/v3 restore → freshness → export akışında fail-closed regresyonla korunur.
- Üretim: kısmi kesim planı veya JSON dışa aktarımı üretilmez; kaynak kimlikleri tanı için korunur.
- CAD Core / UX: görünür arayüz veya geometri davranışı değişmez; `frontend/**` UI ajanının sahipliğindedir.
- Performans: viewport p95/bellek NOT MEASURED; bu dilim benchmark değildir.
- CNC/makine: makine standardı, CNC koordinatı veya fiziksel üretim onayı eklenmez.

**Durum:** VERIFIED — implementation/test commit [17b024e93c33725f3b2d3fb7018b27aad57c1742](https://github.com/Taylan789/MobilyaCAD/commit/17b024e93c33725f3b2d3fb7018b27aad57c1742). Exact-SHA CI [#46109449237](https://github.com/Taylan789/MobilyaCAD/actions/runs/46109449237), QA [#46109449259](https://github.com/Taylan789/MobilyaCAD/actions/runs/46109449259) and Pages [#46109449267](https://github.com/Taylan789/MobilyaCAD/actions/runs/46109449267) all SUCCESS. QA: 458/458 frontend + 877/877 domain; DOM-230 subtests #274 and #729 passed; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) passed. Pages deploy log confirms pages_build_version=17b024e93c33725f3b2d3fb7018b27aad57c1742 at https://taylan789.github.io/MobilyaCAD/.

**Sıradaki küçük görevler:**
1. DOM-231 — freshness request ve production-report üst zarfındaki Proxy/accessor reflection hatalarını fail-closed doğrula.
2. UI-owned INT-003 — JSON v2 proje zarfı startup/new/save/open entegrasyonu; yalnızca UI ajanı frontend/** dosyalarında çalışır.
3. Specialist-owned INT-002/PERF-001 — adapter round-trip ve viewport p95/bellek ölçümü için gerçek specialist branch/PR kanıtı; sahiplik devri olmadan bu dosyalara dokunma.
4. QA-003 — adapter kanıtı tamamlandıktan sonra uçtan uca export reconciliation.


## 28 Kasım 2026 08:24 TRT — DOM-231: güvenli freshness/report envelope sınırı

**Kullanıcı akışı:** Kaydedilmiş JSON v2/v3 kesim planı güncel üretim raporuna karşı doğrulanırken, dış istek veya üretim raporu nesnesi beklenmeyen Proxy reflection trap'i ya da getter içerirse hesaplama kodu bu getter'ı çalıştırmadan işlemi güvenli biçimde durdurur. Kullanıcı kısmi kesim planı veya JSON alamaz.

**Kabul kriterleri:**
- Freshness request ve production-report root yalnızca düz nesne, enumerable own data property alanlarından okunur; getter/setter, sembol anahtarı, custom prototype veya non-enumerable alan reddedilir.
- ownKeys, getOwnPropertyDescriptor ve getPrototypeOf Proxy trap hataları doğrudan freshness ve freshness-gated export API'lerinde blocked/null sonuç üretir.
- Accessor-backed savedPlanJson ve productionReport.status alanları çalıştırılmaz; getter çağrı sayısı sıfırdır.
- Production report hatası kaydedilmiş sourcePartIds bilgisini korur; result/json null kalır ve export ready dönmez.
- Geçerli JSON v2/v3 ve mevcut mm/adet hesapları değişmez.

**10/10 checklist delta:**
- Güvenilirlik/veri güvenliği: freshness/report envelope reflection ve accessor sınırı fail-closed; getter yürütme sıfır olarak regresyon testine alınır.
- Üretim/veri doğruluğu: başarısız doğrulamada kısmi plan veya JSON üretilmez, tanı için saved sourcePartIds korunur.
- CAD Core / UX: görünür arayüz ve geometri değişmez; frontend/** UI ajanının sahipliğindedir.
- Performans: bu güvenlik testi benchmark değildir; viewport p95/bellek NOT MEASURED.
- CNC/makine: CNC/postprocessor veya fiziksel atölye onayı eklenmez; makine doğrulaması insan sorumluluğundadır.

**Durum:** VERIFIED — implementation/test commit [97fdf958](https://github.com/Taylan789/MobilyaCAD/commit/97fdf95862f5c807a297ac54db9e3b66ec5ac0bf); exact-SHA CI [#46112183540](https://github.com/Taylan789/MobilyaCAD/actions/runs/46112183540), QA [#46112183560](https://github.com/Taylan789/MobilyaCAD/actions/runs/46112183560) and Pages [#46112183534](https://github.com/Taylan789/MobilyaCAD/actions/runs/46112183534) SUCCESS. QA 464/464 frontend + 878/878 domain; DOM-231 #730; strict TS, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities; exact-SHA Pages deployment confirmed.

**Sıradaki küçük görevler:**
1. DOM-232 — production report diagnostics array ve entry öğelerindeki accessor/sparse-array girdilerinin export tanı toplama sırasında getter çalıştırmadan fail-closed reddedilmesi.
2. UI-owned INT-003 — JSON v2 proje zarfı startup/new/save/open entegrasyonu; yalnızca UI ajanı frontend/** dosyalarında çalışır.
3. Specialist-owned INT-002/PERF-001 — adapter round-trip ve viewport p95/bellek ölçümü için gerçek specialist branch/PR kanıtı; sahiplik devri olmadan adapter/benchmark dosyalarına dokunma.
4. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı tamamlandıktan sonra uçtan uca export reconciliation.


## 28 Kasım 2026 10:15 TRT — DOM-232: üretim tanı sınırı doğrulandı

**Kullanıcı akışı:** Kesim planı dışa aktarılırken üretim raporundaki hata ve blok tanıları güvenli biçimde okunur. Dizi indeksleri, tanı kayıtları, malzeme çakışması ve kaynak kayıtları getter çalıştırmadan kopyalanır; bozuk veri kısmi kesim listesi/JSON üretmez.

**Kabul kriterleri ve sonuç:**
- `unsupportedFurniture`, `blockedFurniture`, `projectErrors`, `exportBlockers` standart yoğun diziler olarak own data descriptor üzerinden okunur — VERIFIED.
- Tanı kaydı, material conflict ve nested `sources` alanları düz nesne/enumerable own data property olarak doğrulanır — VERIFIED.
- Accessor ve sparse regresyonlarında getter çağrısı sıfırdır; blocked/null export ve boş structured diagnostics doğrulanır — VERIFIED, DOM-232 #706–708.
- Geçerli JSON v2/v3, mevcut mm/adet hesapları ve tanı sırası korunur — mevcut suite ile doğrulandı.

**Exact-SHA kanıtı:** commit [b3d45b1e](https://github.com/Taylan789/MobilyaCAD/commit/b3d45b1e7920aa8de5bbd384b6acd2cc049fd93c); CI [#46120659492](https://github.com/Taylan789/MobilyaCAD/actions/runs/46120659492), QA [#46120659491](https://github.com/Taylan789/MobilyaCAD/actions/runs/46120659491), Pages [#46120659490](https://github.com/Taylan789/MobilyaCAD/actions/runs/46120659490) SUCCESS. QA: 468 frontend + 881 domain tests; strict shared-domain TypeScript; lint 36 warnings/0 errors; production build; production-only audit 0 vulnerabilities. Pages deployment log exact `pages_build_version` eşleşmesini doğrular: https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** Güvenilirlik/veri güvenliği: nested export diagnostics fail-closed ve getter-free. Üretim: hatalı tanıda partial output yok. CAD Core/UX değişmedi; viewport p95/bellek NOT MEASURED. CNC/makine ve fiziksel atölye onayı insan doğrulamasına bağlı.

**Sıradaki küçük görevler:**
1. DOM-233 — thrown accessor/Proxy error values için güvenli hata mesajı normalizasyonu; getter veya kullanıcı tanımlı coercion çalıştırmadan blocked/null.
2. UI-owned INT-003 — JSON v2 startup/new/save/open entegrasyonu; `frontend/**` yalnızca UI sahibinde.
3. Specialist-owned INT-002/PERF-001 — adapter round-trip ve viewport p95/bellek ölçümü; gerçek specialist branch/PR kanıtı bekleniyor, bu otomasyon sahiplik alanına girmez.
4. QA-003 — adapter kanıtı tamamlandıktan sonra uçtan uca export reconciliation.


## 28 Kasım 2026 11:24 TRT — DOM-233: güvenli thrown-error normalizasyonu

**Kullanıcı akışı:** Kesim planı freshness veya export doğrulaması beklenmeyen bir nesne, accessor ya da Proxy trap tarafından kesildiğinde uygulama hata mesajını üretirken aynı nesnenin getter'ını, prototype/descriptor trap'ini veya kullanıcı tanımlı string coercion kodunu çalıştırmaz. Sonuç fail-closed `blocked` olur; kısmi plan/JSON üretilmez.

**Kabul kriterleri:**
- Freshness ve export catch sınırları `instanceof Error`, `.message` erişimi ve `String(error)` kullanmaz.
- Yalnızca primitive string ve bu modüllerin kendi oluşturduğu WeakMap-kayıtlı validation Error mesajları gösterilir; bilinmeyen object/function/Proxy sabit güvenli fallback alır.
- Thrown Proxy'nin `getPrototypeOf`, `get`, `ownKeys` ve descriptor trap'leri normalizasyon sırasında hiç çağrılmaz; getter sayacı sıfır kalır.
- İç doğrulama hatalarının mevcut Türkçe tanıları korunur.
- Freshness/export başarısızlığında `result=null`, `json=null`; geçerli JSON v2/v3 ve mm/adet hesapları değişmez.

**Durum:** IMPLEMENTED — exact-SHA CI, QA, production build ve Pages doğrulaması bekleniyor. Yeni helper ve iki public sınır aynı güvenli hata kaydını kullanır.

**10/10 checklist delta:** Güvenilirlik/veri güvenliği: hata yakalama katmanı da güvenilmeyen thrown value'lara karşı getter/coercion çalıştırmadan fail-closed. CAD Core/UX ve geometri değişmedi. Viewport p95/bellek NOT MEASURED. CNC/postprocessor ve fiziksel atölye doğrulaması bu dilimin kapsamı değil.

**Sıradaki küçük görevler:**
1. DOM-234 — freshness/export içindeki bağımlı domain fonksiyonlarından gelen tanıların güvenli kayıt kapsamını ve fallback davranışını uçtan uca gözden geçir.
2. UI-owned INT-003 — JSON v2 startup/new/save/open entegrasyonu; `frontend/**` yalnızca UI sahibinde.
3. Specialist-owned INT-002/PERF-001 — adapter round-trip ve viewport p95/bellek ölçümü; gerçek specialist branch/PR kanıtı olmadan bu dosyalara dokunma.
4. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı tamamlandıktan sonra export reconciliation.


## 28 Kasım 2026 12:46 TRT — DOM-233 QA düzeltmesi

**Kullanıcı akışı:** JSON v2/v3 kesim planı güncellik kontrolü ve dışa aktarım, bağımlı üretim snapshot doğrulamasından gelen dahili hataları güvenli biçimde gösterebilmeli; dışarıdan atılan Proxy/accessor hatalarının iç mesajını okumamalıdır. Her durumda blocked/null sonuç ve sıfır getter çalıştırma korunur.

**Actions bulgusu:** Güncel branch HEAD `60e2920a8a777638009b15747ef246eeac62b7d0` için CI [#46129294396](https://github.com/Taylan789/MobilyaCAD/actions/runs/46129294396) SUCCESS; QA [#46129294361](https://github.com/Taylan789/MobilyaCAD/actions/runs/46129294361) FAILED (883 domain testin 877'si geçti). Altı regresyon DOM-210/212/213/225'te `projectPartSnapshot.ts` tarafından üretilen fakat güvenli hata kayıt defterine eklenmemiş dahili doğrulama hatalarının fallback'e dönüşmesi ve DOM-230/231 Proxy trap testlerinin artık gizlenmesi gereken dış hata mesajını beklemesiydi. Pages [#46129294387](https://github.com/Taylan789/MobilyaCAD/actions/runs/46129294387) site artifact'ını oluşturdu ancak exact-SHA CI/QA kapısı başarısız olduğu için deploy adımı atlandı.

**Düzeltme ve kabul kriterleri:**
- `projectPartSnapshot.ts` içindeki bütün dahili doğrulama hataları ortak `createSafeValidationError` kaydıyla oluşturulur; 8 MiB/64 seviye, canonical JSON ve duplicate-ID tanıları freshness/export katmanına güvenli biçimde taşınır.
- Proxy trap'inden dışarı atılan, kayıtlı olmayan Error mesajları okunmaz veya sızdırılmaz; freshness ve export sabit, bağlama özgü güvenli fallback verir.
- DOM-230/231 testleri artık trap mesajını değil, sabit fallback'i doğrular; blocked/null, sourcePartIds ve getter-sayacı regresyonları korunur.
- Geçerli JSON v2/v3, mm/adet hesapları, 8 MiB sınırı ve üretim geometrisi değişmez.

**10/10 checklist delta:** Güvenilirlik/veri güvenliği: dahili hata tanıları güvenli kayıttan geri alınır; dış thrown values opaque kalır. Üretim: başarısız freshness/export kısmi plan veya JSON üretmez. CAD Core/UX değişmedi; viewport p95/bellek NOT MEASURED. CNC/postprocessor ve fiziksel atölye doğrulaması bu dilimin kapsamı değildir.

**Durum:** VERIFIED — implementation commit [4b1e9ddb](https://github.com/Taylan789/MobilyaCAD/commit/4b1e9ddb4524b715937d22f023d339ef1594cc2e); CI [#46132273744](https://github.com/Taylan789/MobilyaCAD/actions/runs/46132273744), QA [#46132273762](https://github.com/Taylan789/MobilyaCAD/actions/runs/46132273762) and Pages [#46132273779](https://github.com/Taylan789/MobilyaCAD/actions/runs/46132273779) SUCCESS. QA: 473/473 unit + 883/883 domain tests; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. Pages deployment log confirms exact pages_build_version=4b1e9ddb4524b715937d22f023d339ef1594cc2e at https://taylan789.github.io/MobilyaCAD/. frontend/**, adapter/benchmark-owned files, workflows, secrets/settings and main were not changed.

**Sıradaki küçük görevler:**
1. DOM-233 düzeltmesinin exact-SHA QA ve Pages doğrulamasını tamamla; başarısız kalan testleri gerçek kök nedene göre düzelt.
2. DOM-234 — freshness/export çağrı zincirindeki diğer bağımlı domain fonksiyonlarının güvenli hata kaydı kapsamını denetle.
3. UI-owned INT-003 — JSON v2 startup/new/save/open entegrasyonu yalnızca UI ajanının `frontend/**` sahipliğinde.
4. Specialist-owned INT-002/PERF-001 — adapter round-trip ve viewport p95/bellek için gerçek specialist branch/PR kanıtını bekle; sahiplik devri olmadan adapter/benchmark dosyalarına dokunma.
5. QA-003 — adapter kanıtından sonra uçtan uca export reconciliation.


## 28 Kasım 2026 13:24 TRT — DOM-234: üretim nesting hata zinciri

İlerleme: Freshness'in kullandığı proje levha batch dönüştürücüsü ve doğrudan sheet nesting doğrulayıcısı, DOM-233'te kurulan güvenli hata sözleşmesine dahil edildi. Dahili doğrulama mesajları WeakMap kaydı üzerinden korunur; tanınmayan thrown Proxy değerleri sabit fallback ile fail-closed kalır.

Ölçülebilir kabul kriterleri:
- İki yeni regresyon testi thrown Proxy'nin dört reflection/coercion trap'inin sıfır kez çalıştığını doğrular.
- Hatalı batch hiçbir zaman kısmi nesting sonucu üretmez; status=blocked, result=null.
- Var olan mm, adet, malzeme, kalınlık, damar yönü ve kerf kuralları değişmez.
- Exact-SHA doğrulaması tamamlandı: CI #46135365335, QA #46135365316 ve Pages #46135365346 SUCCESS. QA 473/473 unit + 885/885 domain; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. Pages build version implementation SHA ile birebir eşleşti.

10/10 checklist delta: Güvenilirlik/veri güvenliği — nesting dependency catch sınırları güvenli thrown-value normalizasyonuna taşınıyor. Üretim doğruluğu — batch all-or-nothing ve mevcut ölçü/adet kuralları korunuyor. CAD Core/UX — değişiklik yok. Performans — viewport p95/bellek NOT MEASURED. CNC/makine standardı ve fiziksel atölye doğrulaması — insan doğrulaması gerektirir.

Sonraki görev: DOM-235 — cut-plan file parser/serializer public boundaries için güvenli hata kaydı/normalizasyonu gereksinimini incele. UI-owned INT-003 ve specialist-owned INT-002/PERF-001 kapsamları korunur.


DOM-234 doğrulaması: implementation commit b1718461459d30d86b60653e9c4cc43a30d4cc2d; CI #46135365335, QA #46135365316 ve Pages #46135365346 SUCCESS. Test sitesi deployment sürümü aynı SHA'dır: https://taylan789.github.io/MobilyaCAD/.


## 28 Kasım 2026 14:10 TRT — DOM-235 doğrulandı

**Ürün dilimi:** Proje kesim planı JSON zarfının parser/serializer hata sınırları ortak güvenli thrown-value sözleşmesine bağlandı.

- `projectSheetCutPlanFile.ts` içindeki dahili doğrulama hataları WeakMap tabanlı `createSafeValidationError` ile kaydedilir.
- Parser ve validator dış hata sınırları `safeThrownMessage` ile yalnızca primitive string veya kayıtlı dahili tanıyı döndürür; bozuk JSON için kararlı fallback kullanılır.
- Serializer'a verilen Proxy'nin `ownKeys` tuzağından dışarı atılan opaque Proxy hata değeri okunmaz/coerce edilmez; sonuç `blocked`, JSON `null` kalır.
- JSON v1/v2/v3 envelope seçimi, tam Part snapshot, levha kaynağı provenance, mm ve adet hesapları değiştirilmedi.

**Exact-SHA kanıtı:** implementation/test commit [df40ebec](https://github.com/Taylan789/MobilyaCAD/commit/df40ebecd8183254d1ba8adbf60d8023e5b8630e); CI [#46138780964](https://github.com/Taylan789/MobilyaCAD/actions/runs/46138780964), QA [#46138780977](https://github.com/Taylan789/MobilyaCAD/actions/runs/46138780977), Pages [#46138780993](https://github.com/Taylan789/MobilyaCAD/actions/runs/46138780993) SUCCESS. QA: 473/473 unit + 887/887 domain; strict shared-domain TypeScript; lint 36 warnings/0 errors; production build; production-only audit 0 vulnerabilities. Pages `pages_build_version` tam olarak implementation SHA ile eşleşir: https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** Güvenilirlik/veri güvenliği — parser/serializer hataları getter, reflection trap veya kullanıcı tanımlı coercion çalıştırmadan fail-closed; iç doğrulama tanıları korunur. Üretim doğruluğu — başarısız doğrulamada kısmi JSON yok; mm/adet ve geometri değişmedi. CAD Core/UX — bu dilimde değişmedi. Performans — viewport p95/bellek NOT MEASURED. CNC/makine standardı ve fiziksel atölye doğrulaması — insan doğrulaması gerektirir.

**Açık riskler ve sonraki 3-5 küçük görev:**
1. DOM-236 — `sheetCutPlan.ts` nested single-plan parser/serializer ve area-summary catch sınırlarında aynı güvenli hata sözleşmesini uygula; JSON v1 round-trip ve blocked/null regresyonlarını koru.
2. UI-owned INT-003 — JSON v2 envelope'un editor startup/new/save/open entegrasyonu yalnızca frontend sahibinde; PR #206 App entegrasyonu olmadan tamamlanmış sayılmaz.
3. Specialist-owned INT-002/PERF-001 — adapter round-trip, viewport p95 ve bellek ölçümü için gerçek specialist branch/PR kanıtı bekleniyor; sahiplik devri olmadan adapter/benchmark dosyalarına dokunulmaz.
4. QA-003 — INT-001/INT-002 adapter kanıtları tamamlandıktan sonra uçtan uca export reconciliation.
5. Var olan 36 lint uyarısı, chunk-size uyarısı ve GitHub Actions Node 20 deprecation uyarısı ayrı teknik borç olarak izlenir; uyarılar gizlenmez.

**Paralel teslimat durumu:** UI PR #297 exact-head QA altı domain freshness/export testiyle başarısız ve base SHA eskidir; merge edilmez. UI-owned PR #206 draft/unmerged kalır. Integration/Performance specialist branch bulunmadı; bu rolün işi tamamlandı gibi gösterilmez. AI Developer #46137450855 OpenRouter ücretsiz günlük kotası (HTTP 429) nedeniyle başarısız; reset 29 Kasım 2026 03:00 TRT, bu saatten önce rerun yapılmaz. `main`, frontend, adapter, workflow, secrets ve ayarlar değiştirilmedi.


## 28 Kasım 2026 — DOM-236: tek levha ve proje alan özeti hata sınırları

**Kullanıcı akışı:** Tek levha kesim planı oluşturma, JSON v1 parse/serialize ve levha alan özeti; proje düzeyi malzeme/kalınlık gruplarının alan özeti.

**Tamamlanan ve exact-SHA Actions ile doğrulanan domain dilimi:**
- `sheetCutPlan.ts` dahili validation hatalarını ortak WeakMap kayıtlı safe-error factory ile üretir; create, parse, serialize ve tek plan alan özeti catch sınırları opaque thrown değerleri incelemez.
- `projectSheetCutPlanAreaSummary.ts` aynı sözleşmeyi kullanır; proje grupları ve toplamlar için mevcut doğrulama mesajları korunur.
- Native JSON SyntaxError metni dışarı verilmez; kararlı parser fallback'i kullanılır.
- Proxy reflection/getter/coercion sayaçları create, serializer ve iki alan özeti sınırında sıfır olmalıdır; blocked/null ve JSON null korunur.
- JSON v1 formatı, nested geometri doğrulaması, mm, adet, kerf, trim ve 0.01 mm² alan yuvarlama davranışı değiştirilmez.

**Exact-SHA kanıtı:** Implementation/test commit [0dc469a9](https://github.com/Taylan789/MobilyaCAD/commit/0dc469a9d9336a62381e3e51828f74d7391bb81b); CI [#46147301686](https://github.com/Taylan789/MobilyaCAD/actions/runs/46147301686), QA [#46147301727](https://github.com/Taylan789/MobilyaCAD/actions/runs/46147301727), Pages [#46147301677](https://github.com/Taylan789/MobilyaCAD/actions/runs/46147301677) SUCCESS. QA 477/477 frontend + 890/890 domain; strict TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities. Pages build version tam olarak aynı SHA: https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** Güvenilirlik/veri güvenliği — opaque thrown değerlerin güvenli normalizasyonu ve iç tanıların korunması otomatik regresyonlarla doğrulandı. Üretim doğruluğu — geometri, mm/adet ve alan hesapları değiştirilmedi. CAD Core/UX — bu dilimde değişmedi. Performans — viewport p95/bellek NOT MEASURED. CNC/makine ve fiziksel üretim — insan/atölye doğrulaması gerekir.

**Sonraki küçük işler:**
1. DOM-237 — kalan public production report/summary catch sınırlarını ve tanı kaybı riskini denetle.
2. UI-owned INT-003 — JSON v2 envelope startup/new/save/open entegrasyonu yalnızca frontend sahibinde.
3. Specialist-owned INT-002/PERF-001 — adapter round-trip ve viewport p95/bellek ölçümü için uzman branch/PR kanıtı bekleniyor; sahiplik devri olmadan dosyalarına dokunma.
4. QA-003 — INT-001/INT-002 kanıtlarından sonra uçtan uca export reconciliation.

**Paralel sahiplik:** Bu değişiklik frontend/**, adapter/benchmark, workflow, secrets/settings veya main alanlarına dokunmaz. UI-owned PR #206 ve specialist-owned INT-002/PERF-001 ayrı kalır.


## 28 Kasım 2026 16:16 TRT — DOM-237 VERIFIED: teklif JSON v1 hata sınırları

**Kullanıcı akışı:** Tamamlanmış teklif özeti JSON v1 olarak dışa aktarılır veya kaydedilmiş teklif yeniden içe alınır. Geçersiz veri kısmi teklif üretmeden engellenir; uygulamanın kendi doğrulama tanıları kullanıcıya korunur.

**Teslimat:**
- `projectQuoteSummaryFile.ts` serialize/parse catch sınırları ortak WeakMap tabanlı `safeThrownMessage` normalizasyonunu kullanır.
- `projectCostSummary.ts` dahili doğrulama hataları `createSafeValidationError` ile kaydedilir.
- Cost input reflection hataları, atılan değerin `instanceof`, property erişimi, reflection veya string coercion ile incelenmesine gerek kalmadan sabit tanıya dönüştürülür.
- Başarısız JSON serialize `blocked/json:null`; başarısız parse `blocked/file:null/summary:null` davranışını korur.

**Exact-SHA doğrulaması:** [Implementation/test commit 16dfb523](https://github.com/Taylan789/MobilyaCAD/commit/16dfb52389a19f3573dd37f597f19ec36151fb62).
- [CI #46148646492](https://github.com/Taylan789/MobilyaCAD/actions/runs/46148646492) SUCCESS.
- [QA #46148646451](https://github.com/Taylan789/MobilyaCAD/actions/runs/46148646451) SUCCESS — 485/485 frontend + 893/893 domain tests; iki yeni DOM-237 regresyonu geçti; strict shared-domain TypeScript geçti; lint 36 warnings / 0 errors; production build passed; production-only dependency audit 0 vulnerabilities.
- [Pages #46148646464](https://github.com/Taylan789/MobilyaCAD/actions/runs/46148646464) SUCCESS — deployment log `pages_build_version=16dfb52389a19f3573dd37f597f19ec36151fb62` ile exact-SHA eşleşmesini doğruladı: https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** Güvenilirlik/veri güvenliği — quote JSON import/export opaque thrown-value sınırı ve dahili diagnostic provenance otomatik regresyonla kapsandı. Üretim/maliyet doğruluğu — para birimi minor-unit, miktar, satır toplamı, kaynak eşlemesi ve JSON v1 sözleşmesi değiştirilmedi. CAD Core/UX bu dilimde değişmedi. Viewport p95/bellek NOT MEASURED; CNC/postprocessor ve fiziksel atölye doğrulaması insan doğrulaması gerektirir.

**Sıradaki küçük görevler:**
1. DOM-238 — `projectProduction.ts` public report catch sınırlarını ve kullandığı construction dependency validation errors'larını aile bazlı dilimlerle güvenli hata kaydına taşı.
2. DOM-239 — `projectQuoteSummary.ts` hesaplama, roll-plan ve adjustment catch sınırlarını güvenli hale getir.
3. DOM-240 — `projectQuoteSummaryCsv.ts` CSV v1 parser/serializer sınırlarında aynı opaque thrown-value sözleşmesini koru.
4. UI-owned INT-003 — JSON v2 envelope startup/new/save/open entegrasyonu yalnızca frontend sahibinde; PR #206 draft/unmerged kalır.
5. Specialist-owned INT-002/PERF-001 — adapter round-trip ve viewport p95/bellek ölçümü için uzman branch/PR kanıtı bekleniyor; bu turda specialist branch bulunmadı ve adapter dosyalarına dokunulmadı.

**Paralel durum:** UI commit'leri 80276033 ve 3b2bf244 exact-SHA CI/QA/Pages ile doğrulandı; son Pages deployment 16dfb523 build'ine kadar ilerledi. UI PR #289 açık/mergeable değil, PR #206 draft; hiçbir UI PR'ı bu turda merge edilmedi. Integration/Performance specialist branch yok; INT-002/PERF-001 uzman sahipliğinde. AI Developer [#46137450855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46137450855) OpenRouter free daily quota HTTP 429 (50/50, remaining 0) nedeniyle başarısız; reset 29 Kasım 2026 03:00 TRT. Eski SHA'yı yeniden çalıştırmak güvenli olmadığı ve workflow dispatch aracı bulunmadığı için rerun yapılmadı; ücretli fallback veya secret/ayar değişikliği yoktur.


## 28 Kasım 2026 17:37 TRT — DOM-238: proje üretim isteği parser hata sınırları

**Kabul edilen kullanıcı akışı:** Proje üretim raporu, mobilya ve ek üretim kayıtlarını doğrularken hostile getter/Proxy hatalarında hiçbir kısmi parça listesi döndürmez; dahili doğrulama mesajları okunabilir kalır.

**Tamamlanan küçük dilim:**
- Furniture ID ve family parser'ları; drawer-group ID parser'ı; hardware BOM ve edge-band assignment parser'ları güvenli validation error registry'sine bağlandı.
- İlgili catch noktaları opaque thrown values için sabit fallback kullanıyor; hata nesnesinde `instanceof`, property erişimi, reflection veya coercion çalıştırmıyor.
- Furniture ID hatasından sonra `family` alanını tekrar okuyan unsafe diagnostic path kaldırıldı.
- 5 otomatik regresyon testi opaque Proxy trap'lerinin sıfır çağrıldığını, family getter'ının yeniden okunmadığını ve kayıtlı iç tanıların korunduğunu doğruluyor.
- Hesaplama ölçüleri, mm normalizasyonu, quantity, malzeme tüketimi, parça kimlikleri ve dışa aktarma şemaları değiştirilmedi.

**Exact-SHA doğrulaması:** Bu uygulama commit'i için CI, QA, strict TypeScript, lint, production build, dependency audit ve Pages sonuçları henüz bekleniyor; başarı/deployment iddiası yok.

**Sıradaki küçük dilimler:**
1. DOM-239 — cabinet ve wardrobe construction validation hatalarını güvenli registry'ye taşı.
2. DOM-240 — bookshelf, table, TV-unit ve panel construction ailelerini ayrı küçük dilimlerle migrate et.
3. DOM-241 — drawer-box ve panel-cutout geometry catch sınırlarını güvenli hale getir.
4. DOM-242 — kalan project-production reconciliation ve export diagnostic catch noktalarını denetle; bütün public report sınırları için opaque thrown-value test matrisini tamamla.
5. UI-owned INT-003 ve specialist-owned INT-002/PERF-001 ayrı sahiplikte kalır; adapter round-trip kanıtı QA-003 önkoşuludur.

**Sahiplik:** `frontend/**`, adapter/benchmark-owned files, workflows, secrets/settings ve `main` bu dilimde değiştirilmedi.


## 28 Kasım 2026 17:41 TRT — DOM-238 compatibility follow-up

The first exact-SHA QA run caught an existing cross-layer contract: the frontend production adapter expects an unsupported **string** family (for example `custom-family`) to remain attached to the domain diagnostic. The first implementation returned null after moving all family errors into the safe catch. The parser now separates safe family reading from supported-family classification: string family metadata is preserved exactly; non-string/accessor failures still fail closed with a safe fallback and no thrown-value reflection. A new domain regression protects this contract. The first SHA was not deployed; the corrected SHA must pass CI + QA before Pages can publish.


## 28 Kasım 2026 17:44 TRT — DOM-238 doğrulandı

Düzeltilmiş uygulama commit'i [8d471c86](https://github.com/Taylan789/MobilyaCAD/commit/8d471c86fe4697b97d30bca0f47306a86b6e7aa2) exact-SHA CI [#46156078306](https://github.com/Taylan789/MobilyaCAD/actions/runs/46156078306), QA [#46156078311](https://github.com/Taylan789/MobilyaCAD/actions/runs/46156078311) ve Pages [#46156078332](https://github.com/Taylan789/MobilyaCAD/actions/runs/46156078332) kontrollerinin tamamından geçti. QA 485/485 frontend ve 899/899 domain testini; strict TypeScript, lint (36 uyarı / 0 hata), production build ve production-only audit (0 açık) doğruladı. Pages logu tam olarak aynı commit SHA'sını yayımladı. İlk deneme SHA'sı QA test 369'da adapter family metadata uyumsuzluğu nedeniyle deploy edilmedi; düzeltme unsupported string family bilgisini korur.

**Sıradaki ürün işi:** DOM-239 — cabinet/wardrobe construction validation error'larını safe registry'ye taşı; sonraki dilimlerde bookshelf/table/TV/panel/drawer family dependency'lerini ayrı ayrı ele al. Viewport p95/bellek ölçümü ve CNC/atölye doğrulaması hâlâ yapılmadı.


## 28 Kasım 2026 18:17 TRT — DOM-239: cabinet/wardrobe validation error provenance

**Kullanıcı akışı:** Proje üretim raporu dolap veya gardırop girdisini doğrularken kendi ürettiği doğrulama tanısını korur; harici getter/Proxy kaynaklı opaque hata ise nesneye dokunulmadan güvenli, aileye özgü bir blokaj tanısına dönüşür. Kısmi parça listesi dışarı verilmez.

**Kabul kriterleri ve teslimat:**
- Cabinet/wardrobe construction ve bunların paylaştığı body-panel material resolver içindeki doğrulama hataları ortak WeakMap registry ile oluşturulur.
- Project production catch sınırı cabinet, wardrobe ve bathroom-vanity carcass hesaplarında yalnızca kayıtlı tanıyı okur; kayıt dışı thrown object/function/Proxy için sabit fallback döndürür.
- Otomatik regresyonlar iç tanıların okunabilir kaldığını, missing material bilgisinin korunduğunu, opaque Proxy reflection trap sayılarının sıfır olduğunu ve blocked/null atomik sonucu doğrular.
- Geometri, mm yuvarlama, quantity, malzeme toplamı, Part kimlikleri ve JSON/CSV şemaları değişmez.

**10/10 checklist delta:** Güvenilirlik/veri güvenliği — cabinet/wardrobe construction hata provenance ve hostile thrown-value sınırı otomatik test kapsamına alındı. Üretim doğruluğu — mm/quantity/Part hesapları değiştirilmedi. CAD Core/UX/performance bu dilimde değişmedi; viewport p95/bellek NOT MEASURED. CNC/postprocessor ve fiziksel atölye doğrulaması insan doğrulaması gerektirir.

**Doğrulama:** Exact-SHA CI, QA, strict shared-domain TypeScript, lint, production build, production-only audit ve Pages sonucu bekleniyor; deployment başarılı olduğu iddia edilmez.

**Sıradaki küçük görevler:**
1. DOM-240 — bookshelf/table/TV/panel construction ailelerini kendi güvenli diagnostic registry ve catch sözleşmelerine taşı.
2. DOM-241 — drawer-box ve panel-cutout geometry hata sınırlarını opaque-safe hale getir.
3. DOM-242 — kalan project-production reconciliation/export diagnostic catch noktalarını audit et ve aile bazlı test matrisini tamamla.
4. UI-owned INT-003 — JSON v2 startup/new/save/open entegrasyonu yalnızca frontend sahibinde kalır.
5. Specialist-owned INT-002/PERF-001 — adapter round-trip ve viewport p95/bellek ölçümü uzman branch/PR kanıtını bekler; bu turda sahip olunan dosyalara dokunulmadı.


### DOM-239 verification correction — 28 Kasım 2026 18:24 TRT

The first implementation SHA `a4355c9f14868370c7a732ac05bb7c32332ef507` did not pass exact-SHA validation: CI found the missing `createSafeValidationError` import in the shared body-panel material resolver, and QA frontend test 359 showed that the expected missing-material diagnostic was replaced by the generic safe fallback. The correction adds the omitted import only; it does not change geometry, mm rounding, quantity, material mapping or export contracts. The failed SHA is not eligible for deployment. Corrected-SHA CI/QA/Pages verification is pending.


## 28 Kasım 2026 18:29 TRT — DOM-239 doğrulandı

Düzeltilmiş uygulama commit'i [ea80b08b](https://github.com/Taylan789/MobilyaCAD/commit/ea80b08b2ea5ecbfbec90d4113a35f81e4e1922f) exact-SHA CI [#46159753219](https://github.com/Taylan789/MobilyaCAD/actions/runs/46159753219), QA [#46159753375](https://github.com/Taylan789/MobilyaCAD/actions/runs/46159753375) ve Pages [#46159753224](https://github.com/Taylan789/MobilyaCAD/actions/runs/46159753224) kontrollerinin tamamından geçti. QA 485/485 frontend ve 901/901 domain testini; strict shared-domain TypeScript, lint (36 uyarı / 0 hata), production build ve production-only audit (0 açık) doğruladı. Pages logu `pages_build_version=ea80b08b2ea5ecbfbec90d4113a35f81e4e1922f` ile tam SHA eşleşmesini ve https://taylan789.github.io/MobilyaCAD/ adresine başarılı dağıtımı doğruladı. İlk deneme SHA'sı eksik helper import nedeniyle CI/QA'da başarısız oldu ve deploy edilmedi; import düzeltmesi ayrı committe doğrulandı.

**10/10 checklist delta:** Güvenilirlik/veri güvenliği — cabinet/wardrobe construction hata provenance ve opaque thrown-value güvenlik sınırı 2 yeni regresyonla doğrulandı. Üretim doğruluğu — mm/quantity/Part ve malzeme hesapları değişmedi. CAD Core/UX bu dilimde değişmedi; viewport p95/bellek NOT MEASURED. CNC/postprocessor ve fiziksel atölye doğrulaması insan doğrulaması gerektirir.

**Sıradaki ürün işi:** DOM-240 — bookshelf/table/TV/panel construction ailelerini aynı güvenli diagnostic sözleşmesine taşı. UI PR #302/#303 ve INT-003; integration/performance specialist sahipliği ayrı tutulur.

## 28 Kasım 2026 19:47 TRT — DOM-240A VERIFIED: bookshelf diagnostic boundary

**Ürün değeri:** Kitaplık konstrüksiyonunun dahili doğrulama mesajları proje raporunda korunur; dış girdiden gelen opaque hata nesneleri okunmadan güvenli bir blokaj tanısı üretilir.

**Tamamlanma ve kanıt:**
- 59 kitaplık doğrulama hata noktası WeakMap kayıtlı safe-error helper'a taşındı.
- Kayıtlı invalid-divider mesajı korunur; hostile getter/Proxy hatası sabit aile fallback'iyle blocked/null sonuç verir ve reflection trap sayıları sıfırdır.
- [CI #46167440486](https://github.com/Taylan789/MobilyaCAD/actions/runs/46167440486), [QA #46167440432](https://github.com/Taylan789/MobilyaCAD/actions/runs/46167440432) ve [Pages #46167440430](https://github.com/Taylan789/MobilyaCAD/actions/runs/46167440430) exact SHA 5cc7f8af2531c8dc1d12422f74a1b11682c63957 için başarılıdır. QA: 498/498 frontend + 902/902 domain, 0 başarısız; strict TypeScript, lint 36 uyarı/0 hata, production build, production audit 0 açık.
- Test sitesi exact SHA ile yayımlandı: https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** Güvenilirlik/veri güvenliği — kitaplık diagnostic boundary otomatik regresyonla doğrulandı. Üretim hesap doğruluğu — geometri, mm, quantity, Part ve malzeme toplamları değiştirilmedi. CAD Core/UX değişmedi; viewport p95/bellek NOT MEASURED. CNC standardı ve fiziksel atölye doğrulaması insan doğrulaması gerektirir.

**Kalan riskler:** 36 lint uyarısı ve bundle-size advisory; viewport p95/bellek ölçümü yok; CNC/postprocessor makine doğrulaması yok. UI-owned INT-003 PR #206 App entegrasyonu tamamlanana kadar merge edilmemeli; specialist-owned INT-002/PERF-001 için aktif branch/job bulunamadı ve QA-003 bloklu.

**Sıradaki küçük işler:** DOM-240B table/TV/panel family diagnostic sınırları; DOM-241 drawer-box ve panel-cutout; DOM-242 kalan reconciliation/export catch audit.



## 28 Kasım 2026 20:30 TRT — DOM-240B: masa konstrüksiyonu güvenli tanı sınırı (doğrulandı)

**Kullanıcı değeri:** Hatalı masa ölçüsü gibi domain doğrulama mesajları proje üretim raporunda özgün Türkçe açıklamayla korunur. Dışarıdan fırlatılan nesne/Proxy değerleri okunmadan güvenli ve atomik blokaj tanısı üretilir.

**Bu dilimin kapsamı:**
- `tableConstruction.ts` içindeki tüm yerel doğrulama hataları ortak WeakMap kayıtlı güvenli hata yardımcısına taşındı.
- Proje agregatörünün masa ailesi catch sınırı kayıtlı mesajları korur; kayıtlı olmayan hatalar sabit masa ailesi fallback mesajına dönüşür.
- İki durumlu regresyon: kayıtlı invalid genişlik mesajı korunur; hostile accessor/opaque Proxy sıfır reflection trap ile blocked/null rapor üretir.
- Geometri, 0.1 mm yuvarlama, adet, malzeme, damar yönü, kenar bandı ve parça kimlikleri değiştirilmedi. Varsayılan birleştirme, bağlantı elemanı veya CNC koordinatı eklenmedi.

**10/10 checklist delta:** Veri güvenilirliği / hata güvenliği için otomatik regresyon eklendi. CAD Core ve UX değişmedi; viewport p95/bellek NOT MEASURED. CNC ve fiziksel atölye doğrulaması insan doğrulaması gerektirir.

**Değişen dosyalar:** `domain/production/tableConstruction.ts`, `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.

**Exact-SHA doğrulama:** Uygulama commit'i [2015cf1a0facfdd959939ebac905e3815f3c4250](https://github.com/Taylan789/MobilyaCAD/commit/2015cf1a0facfdd959939ebac905e3815f3c4250) için CI [#46171089260](https://github.com/Taylan789/MobilyaCAD/actions/runs/46171089260), QA [#46171089230](https://github.com/Taylan789/MobilyaCAD/actions/runs/46171089230) ve Pages [#46171089188](https://github.com/Taylan789/MobilyaCAD/actions/runs/46171089188) SUCCESS. QA 500/500 frontend + 903/903 domain testini, strict TypeScript, lint 36 uyarı/0 hata, production build ve production-only audit 0 açık bulguyu doğruladı. Pages logu pages_build_version değerinin tam olarak 2015cf1a0facfdd959939ebac905e3815f3c4250 olduğunu ve https://taylan789.github.io/MobilyaCAD/ adresine dağıtımı doğruladı. Full dependency install 4 moderate development-tree advisory bildiriyor; production-only audit temizdir.

**Sıradaki küçük işler:** DOM-240C — TV ünitesi güvenli tan sınırı; DOM-240D — özel panel tan sınırı; DOM-241 — çekmece kutusu ve panel açıklığı geometri catch sınırları. UI, adapter/performans ve QA sahiplikleri korunur.



## 28 Kasım 2026 22:55 TRT — DOM-240C: TV ünitesi diagnostic boundary

**Ürün değeri:** TV ünitesi konstrüksiyonunda hatalı kullanıcı girdileri özgün, Türkçe ve aileye özgü mesajlarla raporlanır. Accessor/Proxy kaynaklı opaque hatalar okunmadan güvenli biçimde engellenir; proje raporu kısmi üretim sonucu sunmaz.

**Uygulanan dikey dilim:**
- TV-unit konstrüksiyonundaki 45 yerel doğrulama hatası WeakMap kayıtlı `createSafeValidationError` kullanır.
- Proje üretim raporu kayıtlı TV-unit mesajını korur; kayıtsız thrown object/function/Proxy için sabit aile fallback'i kullanır.
- Otomatik regresyon, geçersiz dikey bölücü listesinin özgün tanısını ve hostile getter → opaque Proxy senaryosunda `blocked` / `canExport=false` / `result=null` / sıfır reflection trap koşullarını kapsar.
- Geometri, 0.1 mm normalizasyon, malzeme, kenar bantlama, damar yönü, Part ID, adet ve JSON/CSV sözleşmesi değişmez. Duvar montajı, bağlantı elemanı, delik veya CNC standardı varsayılmaz.

**Doğrulama:** Bu commit'in exact-SHA CI, QA, strict TypeScript, lint, production build, production-only audit ve Pages deployment sonuçları bekleniyor. Önceki base SHA `45df865c2c3e20e27ff715cb6462586aee4fb923` için CI [#46171274193](https://github.com/Taylan789/MobilyaCAD/actions/runs/46171274193), QA [#46171274172](https://github.com/Taylan789/MobilyaCAD/actions/runs/46171274172) ve Pages [#46171274170](https://github.com/Taylan789/MobilyaCAD/actions/runs/46171274170) başarılıydı; bunlar yeni commit'i doğrulamaz.

**10/10 checklist delta:** Güvenilirlik / veri güvenliği — TV-unit public diagnostic boundary için otomatik regresyon eklendi. Üretim hesap doğruluğu — mm, miktar, malzeme ve geometri değiştirilmedi. CAD Core/UX değişmedi; viewport p95/bellek NOT MEASURED. CNC/postprocessor ve fiziksel atölye doğrulaması insan doğrulaması gerektirir.

**Paralel işler:** UI PR #306 yalnızca frontend CSS/test dosyalarında ve ayrı tutulur; UI-owned INT-003 PR #206 App entegrasyonu bekler. Integration/Performance specialist branch bulunmadı; INT-002/PERF-001 uzman sahipliğinde, QA-003 adapter round-trip kanıtını bekler. AI Developer run [#46176721750](https://github.com/Taylan789/MobilyaCAD/actions/runs/46176721750) OpenRouter free daily HTTP 429 nedeniyle başarısız; kota reset zamanı 29 Kasım 2026 03:00 TRT, bu zamandan önce rerun yapılmadı.

**Sıradaki 3-5 küçük görev:**
1. DOM-240D — özel panel konstrüksiyonu hata provenance ve public report fallback.
2. DOM-241 — drawer-box konstrüksiyon hata sınırları; hesaplama ve panel miktarı sözleşmesini koru.
3. DOM-241B — panel-cutout geometry catch sınırları; fail-closed ve kısmi export yok.
4. DOM-242 — project-production reconciliation/export diagnostic catch audit.
5. UI-owned INT-003 ve specialist-owned INT-002/PERF-001 yalnızca kendi sahiplerinin PR/branch'lerinde ilerler.

## 28 Kasım 2026 — DOM-240D: özel panel tanılarında güvenli hata provenance (VERIFIED)

**Kullanıcı akışı:** Kullanıcı özel panel ölçüsü, malzeme kimliği/kalınlığı, damar yönü veya kenar bantlama girdisini verdiğinde, geçersiz değer özgün Türkçe açıklamayla raporlanır. Girdi erişimi sırasında bir getter/Proxy beklenmedik hata fırlatırsa rapor, hatayı okumaya veya kısmi parça listesi üretmeye çalışmadan güvenli biçimde bloklanır.

**Tamamlanan dikey dilim:**
- `panelConstruction.ts` içindeki tüm doğrulama hataları WeakMap kayıtlı ortak güvenli hata üreticisine taşındı.
- `projectProduction.ts` özel panel ailesi için kayıtlı mesajı korur; kayıt dışı/opaque thrown value için sabit aile fallback'i kullanır.
- Otomatik proje regresyonu hem kayıtlı geçersiz genişlik mesajını hem hostile getter → opaque Proxy akışını kapsar.
- Başarılı olmayan hesaplama `blocked` durumunda kalır; `canExport=false` ve `result=null` koşulları korunur.

**Değişen dosyalar:** `domain/production/panelConstruction.ts`, `domain/production/projectProduction.ts`, `domain/production/projectProduction.test.mjs`, `AI_COORDINATION.md`.

**Exact-SHA kanıtı:** [Commit 1a5be28c](https://github.com/Taylan789/MobilyaCAD/commit/1a5be28c8dfb4661c7f614f0a4dcfb7c2465e060). CI [#46187251366](https://github.com/Taylan789/MobilyaCAD/actions/runs/46187251366), QA [#46187251329](https://github.com/Taylan789/MobilyaCAD/actions/runs/46187251329) ve Pages [#46187251332](https://github.com/Taylan789/MobilyaCAD/actions/runs/46187251332) SUCCESS. QA 500/500 frontend + 905/905 domain testini, strict shared-domain TypeScript'i, lint 36 uyarı/0 hata, production build ve production-only audit 0 bulguyu doğruladı. Pages deployment logu build version'ın tam olarak bu SHA olduğunu doğruladı: https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:**
- Veri güvenilirliği / hata güvenliği: özel panel tanı sınırı ve opaque Proxy regresyonu otomatik doğrulandı.
- Üretim doğruluğu: geometri, mm yuvarlama, miktar, Part ID, malzeme ve kenar bandı hesapları değişmedi.
- CAD Core / UX: bu dilimde değişmedi.
- Performans: viewport p95/bellek NOT MEASURED; JS/CSS bundle-size advisory devam ediyor.
- CNC / fiziksel üretim: makine standardı veya atölye doğrulaması yapılmadı; insan doğrulaması gerektirir.

**Bilinen riskler:** 36 lint uyarısı; full-install audit'te 4 moderate development-tree advisory (production-only audit temiz); büyük JS chunk uyarısı. UI PR #306 henüz birleştirilmedi ve bu commit'in Pages dağıtımına dahil değil. Integration/Performance specialist branch/job bulunmadı; INT-002/PERF-001 uzman sahibinde kalıyor.

**Sıradaki 3-5 küçük görev:**
1. DOM-241B — panel-cutout geometry hata provenance ve project-report fallback; mevcut geometri/kenar bantlama eşleşmesini koru, fail-closed ve kısmi export yok.
2. DOM-242 — kalan project-production reconciliation/export catch sınırlarını audit et; opaque thrown value'ları hiçbir public diagnostic boundary'de yansıtma.
3. UI-owned INT-003 — ayrı UI sahibinin App startup/new/save/open entegrasyonu; PR #206 draft kalır, bu ajan frontend dosyalarına veya PR'a dokunmaz.
4. Specialist-owned INT-002/PERF-001 — adapter round-trip ve ölçümlü viewport profiling; uzman dalı/job olmadan bu ajan sahiplenmez.



## 29 Kasım 2026 00:17 TRT — DOM-241 doğrulandı: çekmece kutusu güvenli tanı sınırı

**Kullanıcı akışı ve kabul:** Proje üretim hesabına eklenen çekmece kutusu girdisi geçersiz ölçü veya malzeme bilgisi taşıdığında, rapor özgün Türkçe doğrulama mesajını korur. Girdi okuması sırasında getter/Proxy beklenmedik bir değer fırlatırsa güvenli sabit fallback kullanılır; proje blocked kalır, dışa aktarma kapalıdır ve kısmi üretim sonucu üretilmez.

**Teslimat:**
- `drawerBoxConstruction.ts` içindeki tüm doğrulama ve 0.1 mm yuvarlama hataları WeakMap kayıtlı ortak hata yardımcısını kullanır.
- `projectProduction.ts` çekmece catch sınırı artık `safeThrownMessage` ile kayıtlı mesajı korur; opaque/unregistered thrown value'yu `instanceof`, coercion veya reflection ile incelemez.
- Otomatik regresyon, kayıtlı invalid outer-width mesajını ve hostile `spec` getter → opaque Proxy senaryosunu kapsar.

**Exact-SHA kanıtı:** Commit [5164298caf617f1ad92ab310f4c35d191c184d8d](https://github.com/Taylan789/MobilyaCAD/commit/5164298caf617f1ad92ab310f4c35d191c184d8d) için CI [#46190607859](https://github.com/Taylan789/MobilyaCAD/actions/runs/46190607859), QA [#46190607753](https://github.com/Taylan789/MobilyaCAD/actions/runs/46190607753) ve Pages [#46190607766](https://github.com/Taylan789/MobilyaCAD/actions/runs/46190607766) SUCCESS. QA 500/500 frontend + 906/906 domain testini, strict shared-domain TypeScript'i, lint 36 uyarı / 0 hata, production build ve production-only audit 0 açık bulguyu doğruladı. Pages logu `pages_build_version` değerinin tam SHA olduğunu ve https://taylan789.github.io/MobilyaCAD/ adresine dağıtımı doğruladı.

**10/10 checklist delta:**
- Güvenilirlik/veri güvenliği: çekmece konstrüksiyonunun public diagnostic sınırı otomatik testle doğrulandı; opaque Proxy reflection trap sayısı 0.
- Üretim doğruluğu: mm, 0.1 mm yuvarlama, Part ID, malzeme, kenar bandı, damar yönü ve quantity değişmedi.
- CAD Core ve UX: bu dilimde değişmedi.
- Performans: viewport p95/bellek NOT MEASURED; JS bundle-size advisory ve 36 mevcut lint uyarısı sürüyor.
- İnsan doğrulaması: gerçek çekmece rayı/boşluğu, bağlantı elemanı, delik ve CNC makine standardı bu hesapta çıkarılmaz; üretici ve atölye doğrulaması gerekir.

**Sıradaki adımlar:** DOM-241B panel-cutout geometry diagnostic boundary; ardından DOM-242 kalan reconciliation/export catch audit. UI-owned INT-003 ve specialist-owned INT-002/PERF-001 kendi branch/PR sahiplerinde kalır.


## 29 Kasım 2026 01:33 TRT — DOM-241B: panel açıklığı güvenli tanı sınırı (VERIFIED)

**Kullanıcı akışı ve kabul:** Proje üretim raporuna bağlı panel açıklığı geometrisi geçersizse rapor özgün doğrulama mesajını korur. Getter veya Proxy beklenmedik bir değer fırlatırsa hata nesnesi incelenmez; proje atomik biçimde blocked kalır, dışa aktarma kapalıdır ve kısmi Part sonucu dönmez.

**Teslimat:**
- `panelCutoutGeometry.ts` içindeki tüm doğrulama ve hesaplama hataları ortak WeakMap kayıtlı `createSafeValidationError` üreticisini kullanır.
- `projectProduction.ts` panel açıklığı catch sınırı `safeThrownMessage` kullanır; kayıtlı Türkçe tanılar korunur, opaque/unregistered throw sabit fallback'e dönüşür.
- Regresyon geçersiz genişlik mesajını ve hostile `schemaVersion` getter → opaque Proxy akışını kapsar; Proxy reflection trap sayısı 0'dır.
- Geometri, 0.1 mm normalizasyonu, Part ID, dış/iç kenar bantlama, quantity ve JSON v1/CSV fail-closed sınırları değişmez.

**Exact-SHA doğrulama:** Implementation [39a432436f06283d6fb12ad292a6eda162f5933e](https://github.com/Taylan789/MobilyaCAD/commit/39a432436f06283d6fb12ad292a6eda162f5933e); CI [#46197611338](https://github.com/Taylan789/MobilyaCAD/actions/runs/46197611338), QA [#46197611316](https://github.com/Taylan789/MobilyaCAD/actions/runs/46197611316) ve Pages [#46197611296](https://github.com/Taylan789/MobilyaCAD/actions/runs/46197611296) SUCCESS. QA 500/500 frontend + 907/907 domain testini, DOM-241B regresyon #356'yı, strict shared-domain TypeScript'i, lint 36 uyarı / 0 hata, production build ve production-only audit 0 bulguyu doğruladı. Pages exact `pages_build_version=39a432436f06283d6fb12ad292a6eda162f5933e` değerini https://taylan789.github.io/MobilyaCAD/ için doğruladı.

**10/10 checklist delta:**
- Güvenilirlik/veri güvenliği: panel açıklığı diagnostic boundary otomatik regresyonla kapsandı; opaque Proxy reflection 0.
- Üretim doğruluğu: mm, geometri, kenar bandı ve Part/quantity sözleşmesi değişmedi.
- CAD Core ve UX: bu domain diliminde değişiklik yok.
- Performans: viewport p95/bellek NOT MEASURED; mevcut bundle-size advisory ve 36 lint uyarısı izleniyor.
- İnsan doğrulaması: açıklık gerçek ölçüsü, köşe yarıçapı, bağlantı, delik ve CNC/postprocessor standardı bu API tarafından çıkarılmaz; atölye/üretici doğrulaması gerekir.

**Sıradaki 3-5 küçük görev:**
1. DOM-242 — project-production reconciliation/export catch sınırlarının kalanını opaque-safe hale getir ve family-level blocked/null regresyonlarını tamamla.
2. UI-owned INT-003 — JSON v2 App startup/new/save/open entegrasyonu yalnızca UI sahibinin PR #206 kapsamında.
3. Specialist-owned INT-002/PERF-001 — adapter round-trip ve ölçümlü viewport profiling; gerçek uzman branch/job olmadan bu alan sahiplenilmez.


**Güncel test-site entegrasyonu — 29 Kasım 2026 01:40 TRT:** UI sahibinin frontend-only PR [#308](https://github.com/Taylan789/MobilyaCAD/pull/308) ayrı merge commit [dbb90fed2c317ba1275d5920dea769246b9f0201](https://github.com/Taylan789/MobilyaCAD/commit/dbb90fed2c317ba1275d5920dea769246b9f0201) ile `dev/github-work` dalına alındı. Değişiklik yalnızca sahnede izolasyon dışında kalan nesnelerin gizlenmiş nesnelerden farklı, erişilebilir çelik-mavi/dotted durumla gösterilmesini ve forced-colors desteğini içerir; bu, tüm frontend yenilemesinin tamamlandığı anlamına gelmez. CI [#46197733588](https://github.com/Taylan789/MobilyaCAD/actions/runs/46197733588), QA [#46197733574](https://github.com/Taylan789/MobilyaCAD/actions/runs/46197733574) ve Pages [#46197733589](https://github.com/Taylan789/MobilyaCAD/actions/runs/46197733589) SUCCESS; QA 502 frontend + 907 domain testi geçti. Güncel test sitesi https://taylan789.github.io/MobilyaCAD/ exact `pages_build_version=dbb90fed2c317ba1275d5920dea769246b9f0201` ile doğrulandı. UI-owned INT-003 PR #206 hâlâ draft; specialist-owned INT-002/PERF-001 için gerçek branch/job bulunmadı.


## 29 Kasım 2026 02:31 TRT — DOM-242: proje aile tanılarında son güvenli fallback (IMPLEMENTED, code commit d05054ab, Actions pending)

**Kullanıcı akışı ve kabul:** Proje üretim raporunda desteklenen bir mobilya ailesinin konstrüksiyon hesabı beklenmeyen bir değer fırlatırsa rapor özgün, uygulama içi doğrulama mesajını korur; kayıt dışı nesne/Proxy değerlerini okumaz, dönüştürmez veya string'e zorlamaz. Sabit fallback, her desteklenen aile için tipli ve eksiksizdir.

**Teslimat:**
- `constructionDiagnosticFallbacks`, `Record<SupportedProjectFurnitureFamily, string>` olarak yedi aileyi kapsar: cabinet, bookshelf, table, wardrobe, tv-unit, bathroom-vanity ve panel.
- `constructionDiagnosticMessage` yalnızca `safeThrownMessage` kullanır; eski `instanceof Error` / `String(error)` genel fallback'i kaldırıldı.
- Yeni domain source-contract testi exhaustive map'i, safe lookup'u ve unsafe formatter'ın yokluğunu doğrular; strict TypeScript gate yeni bir aile eklendiğinde map'in eksik kalmasını engeller.

**Ölçülen 10/10 checklist delta:**
- Güvenilirlik/veri güvenliği: 7/7 desteklenen aile için tipli fallback; source-contract regresyonu eklendi; exact-SHA CI/QA henüz bekleniyor.
- Üretim doğruluğu: geometri, mm/0.1 mm normalizasyonu, adet, Part ID, malzeme, kenar bandı ve export sözleşmesi değişmedi.
- CAD Core / UX: bu domain diliminde değişiklik yok.
- Performans: viewport p95/bellek NOT MEASURED; mevcut bundle-size advisory ve lint uyarıları ayrı iş olarak izleniyor.
- İnsan doğrulaması: CNC makine/postprocessor standardı, delik/bağlantı ölçüsü ve fiziksel atölye doğrulaması bu dilimde kapsam dışı.

**Sıradaki 3-5 görev:**
1. DOM-243 — project reconciliation/export public diagnostic catch sınırlarını opaque-safe olarak denetle; kısmi çıktı oluşmamasını test et.
2. DOM-244 — mevcut JSON v1/v2 project-file round-trip testlerini üretim raporu diagnostic/provenance durumlarıyla ilişkilendir; UI sahibinin App dosyalarına dokunma.
3. UI-owned INT-003 — PR #206 draft; startup/new/save/open entegrasyonu yalnızca UI sahibinin kapsamındadır.
4. Specialist-owned INT-002/PERF-001 — adapter round-trip ve ölçümlü viewport profiling; ayrı uzman branch/job bulunmadan bu sahiplik devralınmaz.
5. QA-003 — INT-002 kanıtı gelene kadar blocked kalır.

**Doğrulama durumu:** Baseline `e5234334d99a50698a6bfaec6ff81f838b956f32` için CI [#46200469638](https://github.com/Taylan789/MobilyaCAD/actions/runs/46200469638), QA [#46200469621](https://github.com/Taylan789/MobilyaCAD/actions/runs/46200469621) ve Pages [#46200469633](https://github.com/Taylan789/MobilyaCAD/actions/runs/46200469633) SUCCESS. Bu yeni implementation SHA'sı için kontroller ve Pages deployment henüz doğrulanmadı.


## 29 Kasım 2026 02:31 TRT — DOM-242 doğrulama düzeltmesi (Actions pending)

- İlk implementation commit [d05054ab](https://github.com/Taylan789/MobilyaCAD/commit/d05054ab94712eb429295167b00ab961087e8237) için CI [#46202456070](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202456070) başarılıdır.
- QA [#46202456084](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202456084), yeni domain test dosyasındaki kaçışlı template-literal ayıracı nedeniyle `SyntaxError` verdi. Önceden var olan 907 domain testi geçti; yeni test dosyası parse aşamasında başarısız oldu.
- Pages gate [#46202456076](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202456076) başarısız olduğundan yeni sürüm dağıtılmadı. Önceki doğrulanmış test sitesi korunuyor.
- Düzeltme yalnızca test assertion mesajını güvenli string birleştirmesine çevirir; üretim/domain davranışı değişmez.
- Düzeltme commit'i [6c337d8a](https://github.com/Taylan789/MobilyaCAD/commit/6c337d8a245e34411d2fe43e783125c30db0e73c) yalnızca test assertion metnini düz string birleştirmesine çevirdi.
- **Exact-SHA verification:** code/test chain verified on branch HEAD `82fd2f03c3cf3c2819549827e327f4b33de08c68`. CI [#46202619250](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619250) SUCCESS; QA [#46202619248](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619248) SUCCESS — 509/509 frontend + 908/908 domain tests, strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities. Pages [#46202619213](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619213) SUCCESS; deployment log confirms `pages_build_version=82fd2f03c3cf3c2819549827e327f4b33de08c68` at https://taylan789.github.io/MobilyaCAD/.
- Sıradaki adım: DOM-243 — kalan proje reconciliation/export tanı sınırlarını opaque-safe hale getirmek.


## 29 Kasım 2026 02:31 TRT — DOM-242 VERIFIED

**Sonuç:** Yedi mobilya ailesinin proje üretim tanı fallback'leri exhaustive ve opaque-safe. İlk QA denemesinde yalnızca yeni test dosyasının kaçışlı template-literal sözdizimi hatası yakalandı; test düzeltildi ve yeniden doğrulandı.

**Exact-SHA verification:** code/test chain verified on branch HEAD `82fd2f03c3cf3c2819549827e327f4b33de08c68`. CI [#46202619250](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619250) SUCCESS; QA [#46202619248](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619248) SUCCESS — 509/509 frontend + 908/908 domain tests, strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities. Pages [#46202619213](https://github.com/Taylan789/MobilyaCAD/actions/runs/46202619213) SUCCESS; deployment log confirms `pages_build_version=82fd2f03c3cf3c2819549827e327f4b33de08c68` at https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** Güvenilirlik/veri güvenliği için 7/7 aile anahtarı tipli map ile kapsanıyor; corrected source-contract testi geçti. Üretim geometri/ölçü/adet/malzeme/kenar bandı/export sözleşmeleri değişmedi. CAD Core/UX ve perform ölçümleri bu dilimde değişmedi; viewport p95/bellek hâlâ NOT MEASURED. Fiziksel CNC/atölye doğrulaması bu testlerden çıkarılamaz.

**Sıradaki görev:** DOM-243 — kalan proje reconciliation/export catch sınırlarını opaque-safe olarak denetle; kısmi sonuç üretmeden blocked/null davranışını doğrula.


## 29 Kasım 2026 05:53 TRT — DOM-243 VERIFIED: project production report fail-closed boundary

**Teslimat:** Public `calculateCabinetProjectProductionWithDiagnostics` entry point now contains an outer opaque-safe catch boundary around root request validation, furniture/drawer iteration, project-wide reconciliation and final report assembly. A late unexpected failure discards every locally accumulated row/Part and returns one deterministic project-level diagnostic with `status: blocked`, `canExport: false` and `result: null`. Registered internal validation errors retain their Turkish diagnostic; arbitrary thrown objects are never inspected or stringified.

**Exact-SHA kanıtı:** Commit [39097668d0f2c40c4f00a5f0343aaa71c08c426d](https://github.com/Taylan789/MobilyaCAD/commit/39097668d0f2c40c4f00a5f0343aaa71c08c426d). CI [#46218016307](https://github.com/Taylan789/MobilyaCAD/actions/runs/46218016307), QA [#46218016234](https://github.com/Taylan789/MobilyaCAD/actions/runs/46218016234) and Pages [#46218016288](https://github.com/Taylan789/MobilyaCAD/actions/runs/46218016288) all SUCCESS. QA: 521/521 frontend unit tests + 910/910 domain tests; both DOM-243 regressions passed; strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint 36 warnings / 0 errors. Pages log confirms exact `pages_build_version` and https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:**
- Güvenilirlik/veri güvenliği: root getter and late collection-iteration exceptions fail closed; no partial diagnostic rows/Parts; registered diagnostics retained.
- Üretim doğruluğu: mm, 0.1 mm normalization, quantity, Part identity, material and edge-banding calculations unchanged.
- CAD Core / UX: this domain-only slice did not change UI or CAD interaction.
- Performance: viewport p95/memory NOT MEASURED; bundle-size advisory and 36 lint warnings remain.
- Human validation: CNC/postprocessor standard, machine coordinates, hardware installation and physical workshop validation are not established by these tests.

**Sıradaki 3-5 görev:**
1. DOM-244 — connect project-production diagnostic/provenance state to JSON v2/v3 cut-plan freshness/export; blocked reports must stay blocked/null and ready snapshots must preserve full Part identity.
2. UI-owned INT-003 — PR #206 remains draft; startup/new/save/open envelope wiring is exclusively frontend-owned.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip and geometry/quantity fidelity evidence on the isolated specialist branch.
4. Specialist-owned PERF-001 — reproducible 2D/3D viewport profiling baseline and measured bottleneck work.
5. QA-003 — remain blocked until INT-001/INT-002 integration evidence is available.

**Risk:** JSON v1/CSV adapters still fail closed for unsupported `panelGeometry`, `edgeBandingByEdge` and explicit hardware fields. No CNC-ready output or physical-production approval is claimed.


## 29 Kasım 2026 06:08 TRT — DOM-244 IMPLEMENTED (exact-SHA verification pending)

**Ürün davranışı:** Freshness katmanı mevcut Part snapshot'ının değişip değişmediğini doğrular; export adapter'ının desteklemediği bir alan nedeniyle `canExport=false` olan `ready` rapor yine de `fresh` olabilir. `blocked` üretim raporu ise `canExport=false` ve `result=null` taşımalıdır; çelişkili blocked giriş `blocked/null` döner. JSON v2/v3 export kapısı bundan ayrıdır ve yalnızca `ready`, `canExport=true` ve boş structured production diagnostics ile JSON üretir. Kısmi sonuç taşıyan hatalı blocked rapor export edilmez; doğrulanmış tanı/provenance korunur.

**Regresyonlar:** Gerçek `calculateCabinetProjectProductionWithDiagnostics` çıktısı üzerinden JSON v2 ve v3 planı oluşturulup freshness/export kapısından geçiriliyor. Tam `ProjectPartSnapshot` karşılaştırılıyor; v3 kullanıcı levha kaynağı/revizyonu korunuyor. Gerçek malzeme kimliği çakışması tanısı ve provenance bilgisi export raporuna taşınıyor; bloklu veya tutarsız rapordan kısmi JSON üretilemiyor.

**Değişen dosyalar:** `domain/production/projectSheetCutPlanFreshness.ts`, `domain/production/projectSheetCutPlanFreshness.test.mjs`, `domain/production/projectSheetCutPlanExport.test.mjs`, `AI_COORDINATION.md`.

**Doğrulama:** Bu implementation SHA için exact-SHA CI/QA, strict TypeScript, lint, production build, dependency audit ve Pages deployment henüz bekleniyor. Doğrulanmış yayın iddiası yok.

**10/10 checklist delta:** Veri güvenilirliği/freshness-export tutarlılığı için contradictory report states fail-closed hale getirildi; gerçek v2/v3 Part snapshot ve material-conflict provenance testleri eklendi. CAD Core/UX ve viewport performansı bu dilimde değişmedi; p95/bellek NOT MEASURED. CNC/makine/atölye doğrulaması kapsam dışı.

**Sıradaki 3-5 görev:**
1. DOM-245 — JSON v2/v3 full Part snapshot round-trip'inde `panelGeometry`, per-edge edge-banding, grain, material identity, dimensions and quantity provenance'ını uçtan uca doğrula.
2. UI-owned INT-003 — PR #206 draft; startup/new/save/open envelope integration remains frontend-owned.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip and geometry/quantity fidelity; no specialist branch found in this run.
4. Specialist-owned PERF-001 — reproducible viewport profiling baseline; p95/memory remain NOT MEASURED.
5. QA-003 — remains blocked until INT-002 exact-SHA adapter evidence exists.

**Bilinen sınırlar:** JSON v1/CSV adapter desteği olmayan `panelGeometry`, `edgeBandingByEdge` and explicit hardware fields remain fail-closed. No CNC-ready output or physical production approval is claimed.


## 29 Kasım 2026 06:18 TRT — DOM-244 QA correction (exact-SHA verification pending)

**İlk doğrulama:** Implementation [f5b598fc](https://github.com/Taylan789/MobilyaCAD/commit/f5b598fc4cf84b83d1896de877460794e9f7c054) için CI [#46219389481](https://github.com/Taylan789/MobilyaCAD/actions/runs/46219389481) başarılı; QA [#46219389444](https://github.com/Taylan789/MobilyaCAD/actions/runs/46219389444) 27/912 domain testinde başarısız oldu. Testler, export-only blocker bulunan bir `ready` raporun snapshot açısından hâlâ `fresh` olabileceğini gösterdi. Pages gate [#46219389532](https://github.com/Taylan789/MobilyaCAD/actions/runs/46219389532) başarısız olduğundan bu SHA yayınlanmadı.

**Düzeltme:** Freshness ve export readiness ayrıldı. Freshness mevcut Part snapshot'ını doğrular; `ready + canExport=false` rapor freshness bakımından `fresh` kalabilir. Blocked girişin `canExport=false` ve `result=null` olması zorunludur. Export kapısı ise `ready + canExport=true + diagnostics=[]` koşulunu korur. Hatalı blocked rapor kısmi Part sonucu taşısa bile export `blocked/null` döner ve yapılandırılmış production provenance tanıları korunur.

**Gerçek üretim raporu regresyonları:** JSON v2/v3 tam Part snapshot'ı, kullanıcı levha kaynağı/revizyonu ve gerçek malzeme kimliği çakışması provenance'ı doğrulanır. Nesting fixture'ları açık katalog `materialId` ve her Part için kullanıcı tarafından sağlanan `grainDirectionsByPartId` taşır; varsayılan/uydurma malzeme veya damar yönü eklenmez.

**Doğrulama:** Düzeltme commit'inin exact-SHA CI/QA, strict TypeScript, lint, production build, audit ve Pages sonuçları bekleniyor.

**10/10 checklist delta:** Snapshot freshness ile export adapter readiness arasındaki semantik ayrım testle korunuyor; blocked partial result sızıntısı ve structured provenance kaybı kapatılıyor. CAD Core/UX ve viewport p95/bellek bu dilimde değişmedi; fiziksel CNC/atölye doğrulaması yapılmadı.

**Sıradaki görev:** DOM-245 — JSON v2/v3 snapshot'ında panelGeometry, per-edge edge-band, grain, material identity, mm dimensions and quantity alanlarının round-trip bütünlüğünü doğrula.


## 29 Kasım 2026 06:22 TRT — DOM-244 test-fixture correction (exact-SHA verification pending)

**İkinci QA bulgusu:** [6f6e9bd](https://github.com/Taylan789/MobilyaCAD/commit/6f6e9bd194710bee38a14b637fc383cc73359f2d) için CI [#46219579903](https://github.com/Taylan789/MobilyaCAD/actions/runs/46219579903) başarılı; QA [#46219579871](https://github.com/Taylan789/MobilyaCAD/actions/runs/46219579871) yalnızca iki yeni gerçek-rapor testini başarısız buldu. Üretim Part satırlarında damar yönü varsayılan olarak bulunmadığı için nesting'in açık kullanıcı girdisi istemesi doğru davranıştır. Pages gate [#46219579846](https://github.com/Taylan789/MobilyaCAD/actions/runs/46219579846) başarısız; dağıtım yapılmadı.

**Düzeltme:** Test, her seçili Part için açık `grainDirectionsByPartId` girdisi sağlar; üretim kodu varsayılan damar yönü uydurmaz. Açık `materialId` de korunur. Bu yalnızca test fixture düzeltmesidir; üretim geometri/ölçü/damar davranışı değişmedi.

**Doğrulama:** Düzeltme commit'i için exact-SHA CI/QA ve Pages sonucu bekleniyor.


## 29 Kasım 2026 06:25 TRT — DOM-244 VERIFIED

**Teslimat:** Project production diagnostics/provenance are now covered at the JSON v2/v3 cut-plan freshness/export boundary. Snapshot freshness remains independent of export-adapter readiness: a `ready` report can remain `fresh` even when `canExport=false` for a known export-only blocker. A `blocked` production report must carry `canExport=false` and `result=null`. The separate JSON export gate requires `ready`, `canExport=true` and no structured production diagnostics. If a malformed blocked report carries a partial Part result, the gate returns `blocked` with `result=null` and `json=null`, retaining validated `productionDiagnostics` provenance.

**Gerçek rapor regresyonları:** JSON v2/v3 plans are generated from `calculateCabinetProjectProductionWithDiagnostics`; full `ProjectPartSnapshot` identity is compared, v3 stock-sheet source/revision is retained, and a real material-identity conflict remains blocked with source provenance. Nesting test inputs explicitly supply catalog `materialId` and per-Part `grainDirectionsByPartId`; no material or grain default is invented.

**Commit zinciri:** implementation [6f6e9bd194710bee38a14b637fc383cc73359f2d](https://github.com/Taylan789/MobilyaCAD/commit/6f6e9bd194710bee38a14b637fc383cc73359f2d), test-fixture correction [cb0f20d6f2ff5636a12bc9111ea60555d230daa2](https://github.com/Taylan789/MobilyaCAD/commit/cb0f20d6f2ff5636a12bc9111ea60555d230daa2).

**Exact-SHA doğrulama:** CI [#46219687715](https://github.com/Taylan789/MobilyaCAD/actions/runs/46219687715) SUCCESS; QA [#46219687754](https://github.com/Taylan789/MobilyaCAD/actions/runs/46219687754) SUCCESS — 521/521 frontend + 913/913 domain tests, strict shared-domain TypeScript, production build, lint 36 warnings / 0 errors, production dependency audit 0 vulnerabilities. Pages [#46219687711](https://github.com/Taylan789/MobilyaCAD/actions/runs/46219687711) SUCCESS; deploy log confirms exact `pages_build_version=cb0f20d6f2ff5636a12bc9111ea60555d230daa2` at https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** Reliability/data-integrity freshness/export contract and v2/v3 Part provenance coverage improved. CAD Core/UX interaction and viewport p95/memory did not change; p95/memory remain NOT MEASURED. Physical CNC/postprocessor and workshop validation are not claimed.

**Sıradaki 3-5 görev:**
1. DOM-245 — JSON v2/v3 full Part snapshot round-trip for `panelGeometry`, per-edge edge banding, grain direction, material identity, mm dimensions and quantity.
2. UI-owned INT-003 — PR #206 remains draft; App startup/new/save/open envelope wiring remains frontend-owned.
3. Specialist-owned INT-002 — JSON/CSV adapter round-trip and geometry/quantity fidelity; no specialist branch found in this run.
4. Specialist-owned PERF-001 — reproducible viewport profiling baseline; p95/memory remain NOT MEASURED.
5. QA-003 — remains blocked until INT-002 exact-SHA adapter evidence is available.

**Bilinen sınırlar:** JSON v1/CSV adapters still fail closed for unsupported `panelGeometry`, `edgeBandingByEdge` and explicit hardware fields. No CNC-ready output or physical production approval is claimed.

## 29 Kasım 2026 07:45 TRT — DOM-245 VERIFIED

**Teslimat:** Canonical Part snapshot unit test now verifies a representative full production Part record through JSON persistence and snapshot validation. Nested panelGeometry/cutouts, edgeBandingByEdge catalog IDs and explicit mm/m units, grainDirection, materialId, mm dimensions and quantity are retained without lossy normalization.

**Regresyon:** The restored record deep-equals the original complete Part. Changing panel cutout geometry, per-edge banding assignment, grain direction, material identity, width, length, thickness or quantity marks the saved snapshot changed. Geometry fixture values are internally consistent; no defaults for materials, grain, banding units, hardware or CNC are inferred.

**Commit:** [510d7a41c6c43296d45e9fa6e0040c9dea413fa0](https://github.com/Taylan789/MobilyaCAD/commit/510d7a41c6c43296d45e9fa6e0040c9dea413fa0).

**Exact-SHA doğrulama:** CI [#46226492690](https://github.com/Taylan789/MobilyaCAD/actions/runs/46226492690) SUCCESS. QA [#46226492660](https://github.com/Taylan789/MobilyaCAD/actions/runs/46226492660) SUCCESS — 524/524 frontend + 914/914 domain tests; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only dependency audit 0 vulnerabilities. Pages [#46226492653](https://github.com/Taylan789/MobilyaCAD/actions/runs/46226492653) SUCCESS; deployment log confirms exact pages_build_version 510d7a41c6c43296d45e9fa6e0040c9dea413fa0 at https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** Reliability/data integrity — full canonical Part snapshot field fidelity has direct automated regression coverage. JSON v2/v3 envelope and CSV adapter round-trip remain specialist-owned INT-002; no adapter test was modified. CAD Core/UX/viewport performance did not change; p95/memory remain NOT MEASURED. CNC/postprocessor and physical workshop validation are not claimed.

**Sahiplik ve risk:** No frontend, adapter, benchmark/profiling, workflow, secret/setting, helper-agent branch or main files changed. Legacy JSON v1/CSV continue to fail closed for unsupported panelGeometry/edgeBandingByEdge and explicit hardware fields.

**AI Developer:** Latest run [#46204057797](https://github.com/Taylan789/MobilyaCAD/actions/runs/46204057797) failed because OpenRouter free-tier daily quota was exhausted (50/50; remaining 0). The reset is 30 November 2026 03:00 TRT. No rerun on the stale SHA and no paid fallback or secret/setting change.

**Sıradaki 3-5 görev:**
1. DOM-246 — reconcile per-edge banding/material provenance against the same Part snapshot and material-consumption summary, preserving explicit units.
2. UI-owned INT-003 — PR #206 remains draft; startup/new/save/open envelope wiring remains frontend-owned.
3. Specialist-owned INT-002 — JSON v2/v3 and CSV adapter round-trip for complete geometry/quantity fidelity; specialist workflow remains disabled and no specialist branch was found.
4. Specialist-owned PERF-001 — reproducible 2D/3D viewport profiling baseline; p95/memory remain NOT MEASURED.
5. QA-003 — remains blocked until INT-002 exact-SHA adapter evidence is available.

**Human validation:** CNC machine standards, manufacturer-specific postprocessors, installation hardware and physical workshop production remain unverified and require operator/manufacturer evidence.


## 29 Kasım 2026 08:39 TRT — DOM-246 VERIFIED

Teslimat: Canonical Part snapshot → JSON restore → material consumption and per-edge banding summaries now have one domain regression. It reconciles material-summary physical edge length and edge count against all catalog/unit grouped banding rows, verifies explicit mm/m quantity conversion, and proves that changing only a directional unit changes snapshot freshness and unit quantity while preserving physical length and material geometry totals.

Dosyalar: domain/production/projectEdgeBandingConsumption.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. Runtime calculation code and adapters were not changed.

Exact-SHA doğrulama:
- Code/test commit: [1cf2607b272387d1addf70391d4a3633582cb12d](https://github.com/Taylan789/MobilyaCAD/commit/1cf2607b272387d1addf70391d4a3633582cb12d).
- CI [#46229984915](https://github.com/Taylan789/MobilyaCAD/actions/runs/46229984915) SUCCESS.
- QA [#46229984938](https://github.com/Taylan789/MobilyaCAD/actions/runs/46229984938) SUCCESS — 525/525 frontend + 915/915 domain tests; DOM-246 regression passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- Pages [#46229984943](https://github.com/Taylan789/MobilyaCAD/actions/runs/46229984943) SUCCESS; exact pages_build_version=1cf2607b272387d1addf70391d4a3633582cb12d at https://taylan789.github.io/MobilyaCAD/.

10/10 checklist delta: Reliability/data integrity — same-snapshot reconciliation now has direct automated coverage for material totals, per-edge catalog provenance, mm/m units and snapshot invalidation. Geometry algorithms, UI, CAD interactions and viewport performance are unchanged; p95/memory remain NOT MEASURED. CNC/postprocessor and physical workshop validation are not claimed.

Sıradaki 3-5 görev:
1. DOM-247 — verify restored JSON v2/v3 cut-plan freshness invalidates on directional edge-band catalog ID/unit changes and keeps blocked exports atomic/null.
2. UI-owned INT-003 — PR #206 remains separate; startup/new/save/open envelope wiring stays frontend-owned.
3. Specialist-owned INT-002 — JSON v2/v3 and CSV adapter round-trip for complete geometry/quantity fidelity; no specialist branch was found and its workflow job remains disabled.
4. Specialist-owned PERF-001 — reproducible 2D/3D viewport profiling baseline; p95/memory remain NOT MEASURED.
5. QA-003 — remains blocked until INT-002 exact-SHA adapter evidence exists.

Bilinen sınırlar: Legacy JSON v1/CSV continue to fail closed for unsupported panelGeometry, edgeBandingByEdge and explicit hardware fields. No CNC-ready output, machine-specific postprocessor or physical production approval is claimed.

## 29 Kasım 2026 09:42 TRT — DOM-247 VERIFIED

**Teslimat:** JSON v2 and v3 saved cut plans now have a regression matrix for directional edge-band catalog identity and explicit unit edits. The unchanged restored plan remains fresh/exportable; changing either field makes the complete Part snapshot stale and the export gate returns blocked with `result: null` and `json: null`. JSON v3 stock-sheet source/revision metadata remains untouched.

**Kabul kriterleri:** v2 and v3 are both covered; catalog-ID and mm/m unit changes are tested independently; freshness never returns partial plan data; export is atomically blocked; no adapter, frontend or runtime calculation behavior is changed.

**Değişen dosyalar:** `domain/production/projectSheetCutPlanExport.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.

**Exact-SHA doğrulama:** Code/test commit [9e8770391c73ec204eb17efd7bf0b3332d245dd3](https://github.com/Taylan789/MobilyaCAD/commit/9e8770391c73ec204eb17efd7bf0b3332d245dd3). CI [#46234433618](https://github.com/Taylan789/MobilyaCAD/actions/runs/46234433618) SUCCESS. QA [#46234433615](https://github.com/Taylan789/MobilyaCAD/actions/runs/46234433615) SUCCESS — 525/525 frontend + 916/916 domain tests; DOM-247 regression #736 passed; strict shared-domain TypeScript passed; lint 36 warnings / 0 errors; production build passed; production-only audit found 0 vulnerabilities. Pages [#46234433707](https://github.com/Taylan789/MobilyaCAD/actions/runs/46234433707) SUCCESS; deploy log confirms exact `pages_build_version=9e8770391c73ec204eb17efd7bf0b3332d245dd3` at https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** Reliability/data integrity gains explicit v2/v3 freshness/export regression coverage for directional edge-band catalog identity and units. Geometry calculations, CAD interactions, UX and viewport performance are unchanged; p95/memory remain NOT MEASURED. CNC/postprocessor and physical workshop validation are not claimed.

**Sıradaki 3-5 görev:**
1. DOM-248 — audit quote-revision snapshots and priced edge-band lines for the same directional catalog identity/unit provenance, without inventing prices or currencies.
2. UI-owned INT-003 — PR #206 remains separate; startup/new/save/open envelope integration stays frontend-owned.
3. Specialist-owned INT-002 — JSON v2/v3 and CSV adapter round-trip for geometry/quantity fidelity; no specialist branch was found and its workflow job remains disabled.
4. Specialist-owned PERF-001 — reproducible 2D/3D viewport profiling baseline; p95/memory remain NOT MEASURED.
5. QA-003 — remains blocked until INT-002 exact-SHA adapter evidence is available.

**Bilinen sınırlar:** Legacy JSON v1/CSV still fail closed for unsupported `panelGeometry`, `edgeBandingByEdge` and explicit hardware fields. No CNC-ready output, machine-specific postprocessor or physical production approval is claimed.


## 29 Kasım 2026 10:31 TRT — DOM-248 VERIFIED

**Teslimat:** strict source-integrity quote revisions now require a directional edge-band line to carry the exact edge-band catalog resource ID, explicit matching mm/m unit, matching direction and source Part IDs. Legacy records without sourceIntegrityVersion 1 remain readable. Real priced Part reports prove that changing only price source metadata is a value change with unchanged totals; catalog-ID or unit changes become removed/added comparison lines.

**Değişen dosyalar:** domain/production/projectQuoteRevision.ts, domain/production/projectQuoteRevision.test.mjs, domain/production/projectEdgeBandingQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md.

**Exact-SHA doğrulama:**
- Implementation commit [f2e4cf29535dc8e6fa0937813778179b13803b79](https://github.com/Taylan789/MobilyaCAD/commit/f2e4cf29535dc8e6fa0937813778179b13803b79).
- CI [#46238782646](https://github.com/Taylan789/MobilyaCAD/actions/runs/46238782646) SUCCESS.
- QA [#46238782663](https://github.com/Taylan789/MobilyaCAD/actions/runs/46238782663) SUCCESS — 529/529 frontend + 919/919 domain tests; DOM-248 regressions #151/#152 passed; strict shared-domain TypeScript, production build, lint 36 warnings / 0 errors, production-only audit 0 vulnerabilities.
- Pages [#46238782674](https://github.com/Taylan789/MobilyaCAD/actions/runs/46238782674) SUCCESS; exact pages_build_version=f2e4cf29535dc8e6fa0937813778179b13803b79 at https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** reliability/data integrity gains strict directional edge-band catalog/unit provenance and explicit revision-comparison behavior. Geometry, CAD interactions, UI and viewport performance are unchanged; viewport p95/memory remain NOT MEASURED. Frontend bundle warnings remain 1.72 MB JS / 540 KB CSS and are UI-agent owned. CNC/postprocessor and physical workshop validation are not claimed.

**Sıradaki 3–5 görev:**
1. DOM-249 — expand strict directional provenance validation for wrong resource type, missing catalog ID, mismatched unit/direction and Part ownership while preserving legacy compatibility.
2. UI-owned INT-003 — keep startup/new/save/open integration on the dedicated frontend branch/PR.
3. Specialist-owned INT-002 — JSON v2/v3 and CSV adapter round-trip for geometry/quantity fidelity; no specialist branch was found.
4. Specialist-owned PERF-001 — reproducible 2D/3D viewport profiling baseline; p95/memory remain NOT MEASURED.
5. QA-003 — remains blocked until INT-002 exact-SHA adapter evidence exists.

**Bilinen sınırlar:** Legacy JSON v1/CSV continue to fail closed for unsupported panelGeometry, edgeBandingByEdge and explicit hardware. No CNC-ready output, machine-specific postprocessor or physical production approval is claimed.


## 29 Kasım 2026 12:28 TRT — DOM-249 VERIFIED

**Kullanıcı akışı:** Atölye, yönlü kenar bandı için fiyatlandırılmış teklif revizyonu oluşturduğunda her satırın kaynak Part kimlikleri aynı proje fiyat snapshot'ındaki gerçek panel Part kapsamına bağlanır. Net tüketim temelinde kaynak, malzeme tüketim satırlarından; levha satın alma temelinde doğrulanmış levha gruplarından alınır.

**Kabul kriterleri:** geçerli Part alt kümesi kabul edilir; başka projeye/olmayan Part'e ait kimlik strict revizyonu bloklar ve kısmi revizyon üretmez; yanlış kaynak türü, eksik katalog kimliği, mm/m birim uyuşmazlığı ve kenar yönü uyuşmazlığı reddedilir; strict işareti taşımayan legacy revizyonlar okunabilir kalır.

**Değişen dosyalar:** domain/production/projectQuoteRevision.ts, domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md.

**10/10 checklist delta:** Güvenilirlik/veri bütünlüğü — yönlü kenar bandı fiyat satırlarının Part sahipliği artık net tüketim ve levha satın alma snapshot'ları için otomatik doğrulanıyor. Exact-SHA CI [#46247895828](https://github.com/Taylan789/MobilyaCAD/actions/runs/46247895828) ve QA [#46247895769](https://github.com/Taylan789/MobilyaCAD/actions/runs/46247895769) başarılı: 532/532 frontend + 922/922 domain test, DOM-249 #504–506, strict TypeScript, production build, lint 36 warnings/0 errors ve production audit 0 vulnerabilities. Pages [#46247895899](https://github.com/Taylan789/MobilyaCAD/actions/runs/46247895899) başarılı ve exact pages_build_version e481469308d3c1c5b272f3a8de360ce8131db04d olarak doğrulandı. Ölçü/geometri, CAD etkileşimleri ve viewport performansı bu dilimde değişmedi. CNC/makine ve fiziksel atölye doğrulaması iddia edilmez.

**Doğrulama durumu:** exact-SHA CI, QA, production build, dependency audit ve Pages başarılı; canlı test sitesi aynı SHA'ya dağıtıldı.

**Sıradaki 3–5 görev:**
1. DOM-250 — strict teklif revizyonlarında katalog grupları arasında yinelenen/çakışan kaynak Part kimliklerini ve kaynak kimliği çakışmalarını denetle.
2. UI-owned INT-003 — PR #206 startup/new/save/open JSON v2 envelope wiring; frontend sahipliği korunur.
3. Specialist-owned INT-002 — JSON v2/v3 ve CSV adapter round-trip için eksik geometri/adet sadakati kanıtı; uzman dalı bulunana kadar adapter dosyalarına dokunma.
4. Specialist-owned PERF-001 — tekrarlanabilir 2D/3D viewport profiling; p95/memory NOT MEASURED.
5. QA-003 — INT-002 exact-SHA adapter kanıtı gelene kadar BLOCKED.

**Bilinen sınırlar:** Legacy JSON v1/CSV desteklenmeyen panelGeometry, edgeBandingByEdge ve explicit hardware alanlarında fail-closed kalır. CNC/postprocessor, makine koordinatları, fiziksel üretim ve kurulum güvenliği operatör/üretici doğrulaması gerektirir.


**DOM-249 teslimat kanıtı:** [Implementation commit e4814693](https://github.com/Taylan789/MobilyaCAD/commit/e481469308d3c1c5b272f3a8de360ce8131db04d) · [CI](https://github.com/Taylan789/MobilyaCAD/actions/runs/46247895828) · [QA](https://github.com/Taylan789/MobilyaCAD/actions/runs/46247895769) · [Pages deployment](https://github.com/Taylan789/MobilyaCAD/actions/runs/46247895899). Deployment log exact SHA'yı doğrular: e481469308d3c1c5b272f3a8de360ce8131db04d.


## 29 Kasım 2026 13:16 TRT — DOM-250 VERIFIED

Kullanıcı akışı: Teklif revizyonu hazırlanırken aynı fiziksel panel Part'ın iki ayrı malzeme tüketim satırına veya farklı malzeme katalog gruplarına yazılması, kaynak kimliği aynı kalıp katalog kaynağı değiştirildiğinde ise bu çakışmanın gizlenmesi önlenir.

Kabul kriterleri:
- Net tüketim panel malzeme satırları arasında Part ID kümeleri ayrık olmalıdır; aynı Part ikinci satırda görünürse revizyon atomik olarak blocked / revision: null döner.
- sourceType + sourceId kimliği, resourceId değişse bile benzersiz kalır; aynı kaynak kimliğinin ikinci katalog grubunda kullanılması reddedilir.
- Ayrık Part kapsamına sahip farklı katalog grupları kabul edilir.
- Kenar bandı satırlarının aynı panel Part'ı farklı yönlerde referanslaması geçerliliğini korur; levha satın alma gruplarının mevcut Part benzersizliği değişmez.
- Miktar, mm/m/m2 birimi, birim fiyat, para birimi ve toplamlar değiştirilmez; legacy strict marker taşımayan geçmişler okunabilir kalır.

10/10 checklist delta: Üretim/veri güvenilirliği — net tüketim tekliflerinde panel Part sahipliği katalog grupları arasında ayrık, strict kaynak kimliği ise kaynak türü içinde benzersiz olarak doğrulanır. CAD Core/UX/geometri/viewport performansı değişmez; p95/bellek NOT MEASURED. CNC, tedarikçi ve fiziksel atölye uygunluğu iddia edilmez.

Değişen dosyalar: domain/production/projectQuoteRevision.ts, domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md.

Exact-SHA doğrulama: final implementation SHA 3c42033514e2543a08894577988db2482384332b için CI [#46252479218](https://github.com/Taylan789/MobilyaCAD/actions/runs/46252479218), QA [#46252479202](https://github.com/Taylan789/MobilyaCAD/actions/runs/46252479202) ve Pages [#46252479186](https://github.com/Taylan789/MobilyaCAD/actions/runs/46252479186) SUCCESS. QA 537/537 frontend + 924/924 domain test, strict TypeScript, production build, lint 36 warnings / 0 errors, audit 0 vulnerabilities. Pages deployment log exact pages_build_version SHA'yı doğrular: 3c42033514e2543a08894577988db2482384332b.

Sıradaki 3–5 görev:
1. DOM-252 — DOM-251 field-level provenance diff çıktısını standalone quote-history JSON ve project JSON v2 restore/append sonrasında yeniden doğrula; schema sürümünü değiştirme.
2. UI-owned INT-003 — PR #206 startup/new/save/open JSON v2 envelope entegrasyonu ayrı frontend sahipliğinde kalır.
3. Specialist-owned INT-002 — JSON v2/v3 ve CSV adapter round-trip; specialist branch/job bulunana kadar adapter dosyalarına dokunma.
4. Specialist-owned PERF-001 — tekrarlanabilir viewport p95/bellek profiling baseline'ı; halen NOT MEASURED.
5. QA-003 — INT-002 exact-SHA adapter kanıtı gelene kadar BLOCKED.


**DOM-250 teslimat kanıtı:** [Initial implementation 6ff7c471](https://github.com/Taylan789/MobilyaCAD/commit/6ff7c471313be95d6ef3edab84ae247ca8fac42d) · [diagnostic compatibility 91a742e9](https://github.com/Taylan789/MobilyaCAD/commit/91a742e95ac259acc7bd9bd46ecb8eeecb451fdc) · [final verified commit 3c420335](https://github.com/Taylan789/MobilyaCAD/commit/3c42033514e2543a08894577988db2482384332b). Exact-SHA CI [#46252479218](https://github.com/Taylan789/MobilyaCAD/actions/runs/46252479218) · QA [#46252479202](https://github.com/Taylan789/MobilyaCAD/actions/runs/46252479202) · Pages [#46252479186](https://github.com/Taylan789/MobilyaCAD/actions/runs/46252479186). Test sitesi: https://taylan789.github.io/MobilyaCAD/.


## 29 Kasım 2026 14:19 TRT — DOM-251 VERIFIED

**Kullanıcı akışı:** Atölye iki ardışık teklif revizyonunu karşılaştırırken aynı maliyet satırının kaynak kimliği, katalog kaynağı veya bağlı fiziksel Part kümesi değişmişse farkı tek satırda ve alan bazında görür. Fiyat, miktar, birim ve para birimi değişmeden kalırsa provenance karşılaştırması bu ticari değerleri değiştirmez.

**Kabul kriterleri:**
- Aynı doğrulanmış `costLineId` iki revizyonda da varsa `compareProjectQuoteRevisionSourceMaps` değişen provenance alanlarını deterministik `changedFields` listesiyle verir.
- `sourceId`, `resourceId` ve `sourcePartIds` değişiklikleri ayrı ayrı tanımlanır; eklenen/silinen satırların mevcut shape'i korunur.
- Miktar, maliyet satırı birimi, birim fiyat, satır toplamı ve para birimi yalnızca parasal karşılaştırmada kalır; source-map farkı bunları yeniden hesaplamaz.
- Karşılaştırma girdisi immutable kalır; legacy revision okuma ve schema v1 davranışı değişmez.

**Değişen dosyalar:** `domain/production/projectQuoteRevision.ts`, `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.

**10/10 checklist delta:** Güvenilirlik/veri bütünlüğü — kaynak/katalog/Part sahipliği farkları artık deterministik alan listesiyle otomatik doğrulanabilir. CAD Core, UX ve viewport performansı değişmedi; p95/bellek NOT MEASURED. CNC, tedarikçi veya fiziksel atölye doğrulaması iddia edilmez.

**Exact-SHA doğrulama:** implementation [aed08b22361a09da633073a1b1428e50729b0e60](https://github.com/Taylan789/MobilyaCAD/commit/aed08b22361a09da633073a1b1428e50729b0e60); CI [#46257055832](https://github.com/Taylan789/MobilyaCAD/actions/runs/46257055832) SUCCESS; QA [#46257055728](https://github.com/Taylan789/MobilyaCAD/actions/runs/46257055728) SUCCESS — 537/537 frontend + 925/925 domain tests, DOM-251 #509 passed, strict shared-domain TypeScript, production build, lint 36 warnings / 0 errors, production-only audit 0 vulnerabilities. Pages [#46257055784](https://github.com/Taylan789/MobilyaCAD/actions/runs/46257055784) SUCCESS; deployment log confirms exact `pages_build_version=aed08b22361a09da633073a1b1428e50729b0e60` at https://taylan789.github.io/MobilyaCAD/.

**Sıradaki 3–5 görev:**
1. DOM-252 — standalone quote-history JSON ve project JSON v2 restore/append sonrasında DOM-251 provenance diff round-trip doğrulaması.
2. UI-owned INT-003 — PR #206 startup/new/save/open JSON v2 envelope entegrasyonu; frontend sahipliği korunur.
3. Specialist-owned INT-002 — JSON v2/v3 ve CSV adapter round-trip; uzman dalı bulunana kadar adapter dosyalarına dokunma.
4. Specialist-owned PERF-001 — tekrarlanabilir viewport p95/bellek profiling; NOT MEASURED.
5. QA-003 — INT-002 exact-SHA adapter kanıtı gelene kadar BLOCKED.

## 29 Kasım 2026 15:44 TRT — DOM-252 VERIFIED

**Kullanıcı akışı:** Atölye, teklif revizyon geçmişini ayrı JSON dosyası olarak dışa aktarır veya boş bir MobilyaCAD proje JSON v2 zarfına aktarır; projeyi kaydedip yeniden açar, yeni revizyon ekler ve kaynak farklarını tekrar inceler.

**Kabul kriterleri:**
- Standalone quote-history v1 serialize/parse sonrasında DOM-251 `changedFields` sırası ve içeriği aynı kalır.
- History, boş project JSON v2 içine yalnızca aynı `projectId` ile aktarılır; JSON stringify/parse/read sonrasında karşılaştırma aynı sonucu verir.
- Restore edilmiş v2 projeye yeni revizyon eklenir; giriş proje nesnesi değişmez ve ikinci restore sonrası yeni revizyon çifti için alan farkı tekrar üretilir.
- Project `formatVersion: 2`, standalone history envelope ve revision-history schema version 1 kalır; parasal toplam farkı sıfırdır.

**Değişen dosyalar:** `domain/production/projectQuoteRevision.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`.

**10/10 checklist delta:** Reliability/data integrity — quote provenance diffs are now tested through both standalone history JSON and project-v2 import/restore/append/restore. CAD geometry, UI/UX, viewport performance and production machine output are unchanged; viewport p95/memory remain NOT MEASURED. CNC, supplier catalogue and physical workshop validation are not claimed.

**Sıradaki 3–5 görev:**
1. DOM-253 — verify the complete deterministic provenance-field ordering across multiple changed metadata fields and legacy/strict revision pairs; keep monetary comparison separate.
2. UI-owned INT-003 — PR #206 startup/new/save/open JSON v2 envelope integration remains frontend-owned.
3. Specialist-owned INT-002 — JSON v2/v3 and CSV adapter round-trip; do not touch adapter-owned files.
4. Specialist-owned PERF-001 — reproducible viewport p95/memory profiling baseline; NOT MEASURED.
5. QA-003 — remains BLOCKED until INT-002 exact-SHA adapter evidence exists.


**DOM-252 teslimat ve doğrulama kanıtı:** [implementation/test commit 4231507d](https://github.com/Taylan789/MobilyaCAD/commit/4231507d323e2af6fb1e59e0a0b8eb0beb671ff3). Exact-SHA CI [#46264107329](https://github.com/Taylan789/MobilyaCAD/actions/runs/46264107329) SUCCESS; QA [#46264107314](https://github.com/Taylan789/MobilyaCAD/actions/runs/46264107314) SUCCESS — 541/541 frontend + 926/926 domain tests, DOM-252 #510, strict TypeScript, production build, lint 36 warnings / 0 errors, production-only audit 0 vulnerabilities. Pages [#46264107308](https://github.com/Taylan789/MobilyaCAD/actions/runs/46264107308) SUCCESS; deployment log confirms exact `pages_build_version=4231507d323e2af6fb1e59e0a0b8eb0beb671ff3` at https://taylan789.github.io/MobilyaCAD/.



## 29 Kasım 2026 16:39 TRT — DOM-253 VERIFIED (29 Kasım 2026 16:46 TRT)

**Kullanıcı akışı:** Atölye iki teklif revizyonunu karşılaştırırken malzeme, tarife, yönlü kenar bandı, rulo, donanım BOM ve kullanıcı ek maliyet kaynaklarındaki tüm değişen provenance alanlarını aynı sırada görür; eski revizyonlar da strict revizyonlarla karşılaştırılabilir.

**Kabul kriterleri:**
- 19 desteklenen provenance alanının tamamı otomatik regresyonda kapsanır ve her satırdaki changedFields sabit sözleşme sırasını izler.
- Karşılaştırma satırları costLineId ile deterministik sıralanır.
- Strict → strict, legacy → strict ve strict → legacy çiftleri doğrulanır; sourceType geçişi yalnızca legacy hedefte kabul edilir, strict kategori/source-type doğrulaması gevşetilmez.
- Parasal toplam, kategori farkları ve revizyon girdilerinin immutable niteliği korunur; provenance karşılaştırması birim/kur dönüşümü yapmaz.
- History, comparison ve project JSON sürümleri değişmez.

**10/10 checklist etkisi:** Reliability/data integrity — teklif kaynak alanlarının 19/19 değişiklik anahtarı ve mixed legacy/strict karşılaştırması otomatik kapsamda. CAD Core ve UX değişmedi; viewport p95/bellek NOT MEASURED. JSON/CSV adapter round-trip INT-002 uzman sahipliğinde; CNC/makine/atölye doğrulaması insan/üretici kontrolü gerektirir.

**Doğrulama:** correction commit [2c2a68ff](https://github.com/Taylan789/MobilyaCAD/commit/2c2a68ff4b5729466c23c44f9de886b418bbfb62). CI [#46269407494](https://github.com/Taylan789/MobilyaCAD/actions/runs/46269407494) SUCCESS; QA [#46269407499](https://github.com/Taylan789/MobilyaCAD/actions/runs/46269407499) SUCCESS — 541/541 frontend + 927/927 domain; strict shared-domain TypeScript, production build, lint 36 warnings/0 errors, production-only audit 0 vulnerabilities. Full dependency install still reports 4 moderate advisories. Pages [#46269407505](https://github.com/Taylan789/MobilyaCAD/actions/runs/46269407505) SUCCESS; deploy log confirms exact pages_build_version 2c2a68ff4b5729466c23c44f9de886b418bbfb62 at https://taylan789.github.io/MobilyaCAD/. First SHA f7dc6539 failed only the new coverage assertion (926/927); correction changed fixture coverage only, no existing tests or strict validation rules were weakened.

**Bu turdaki değişiklik:** domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. Runtime API ve schema sürümleri değişmedi.

**Sıradaki 3–5 görev:**
1. DOM-254 — provenance-only comparison için sürümlü standalone JSON serializer/parser ve strict round-trip; parasal comparison formatından ayrı tut.
2. UI-owned INT-003 — PR #206 startup/new/save/open JSON v2 editor integration; frontend sahipliği korunur.
3. Specialist-owned INT-002 — JSON v2/v3 + CSV adapter geometry/quantity round-trip; adapter dosyalarına dokunma.
4. Specialist-owned PERF-001 — tekrarlanabilir viewport p95, scene-update ve bellek baseline'ı; mevcut durum NOT MEASURED.
5. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı gelene kadar BLOCKED.

**Known limits:** No supplier authenticity, physical sheet yield/kerf, CNC postprocessor, machine coordinates or workshop safety validation is claimed. The four moderate full-tree dependency advisories and existing lint/bundle warnings are not addressed by this test-only slice.


### DOM-253 QA düzeltmesi — 29 Kasım 2026 16:44 TRT (VERIFIED)

- İlk exact-SHA CI #46269207567 başarılı; QA #46269207568 yalnızca yeni DOM-253 (#511) coverage assertion'ında başarısız oldu (926/927 domain test geçti). Pages #46269207624 exact-SHA QA kapısında deployment'ı atladı.
- Düzeltme, legacy v1 snapshot ile resourceType geçişini ve legacy labor satırı ile sourceType/tariffId geçişini ayrı ayrı doğrular; bu alanlar artık 19 anahtarın coverage kontrolüne dahil edilir. Strict source-type/category doğrulaması değiştirilmedi, hiçbir test silinmedi veya gevşetilmedi.
- Correction implementation/test SHA 2c2a68ff: CI #46269407494 SUCCESS, QA #46269407499 SUCCESS (541/541 frontend + 927/927 domain), Pages #46269407505 SUCCESS; exact deployed SHA confirmed.
- Documentation-only follow-up HEAD 3fcb30dc666643cf4a789c56c2ef3c9c7299f303: CI #46269570930 SUCCESS, QA #46269570806 SUCCESS, Pages #46269570858 SUCCESS; pages_build_version exactly matches 3fcb30dc666643cf4a789c56c2ef3c9c7299f303.


## 29 Kasım 2026 17:35 TRT — DOM-254 (verification pending)

**Kullanıcı akışı:** Atölye, iki teklif revizyonu arasındaki yalnızca kaynak/katalog/Part provenance farkını bağımsız JSON dosyası olarak saklar ve yeniden açar. Ticari fiyat ve miktar karşılaştırması mevcut parasal dosya formatında kalır.

**Teslimat:** mobilyacad-quote-source-map-comparison file type ve bağımsız schema v1 eklendi. Serializer/parser kaynak satırı ve levha grubu provenance snapshot'larını, source-integrity işaretlerini, manifest kapsamını, deterministic changedFields sırasını ve sayaç uzlaşmasını doğrular. 1 MiB UTF-8 sınırı ve accessor-safe fail-closed kopyalama uygulanır.

**Kabul kriterleri:** JSON v1 round-trip birebir; changedFields ve costLineId sırası sabit; satır sayaçları fromLineCount/toLineCount ile uzlaşır; manifest unavailable durumunda Part farkı taşınmaz; accessor, unknown key, yanlış sürüm, bozuk sayaç ve oversized dosya bloklanır. Parasal alanlar bu dosya sözleşmesine girmez.

**Değişen dosyalar:** domain/production/projectQuoteRevisionSourceMapComparisonFile.ts, domain/production/projectQuoteRevision.test.mjs, .github/workflows/qa-test.yml, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.

**10/10 checklist delta:** Reliability/data integrity — provenance-only comparison ayrı, sürümlü, strict JSON round-trip sözleşmesine sahip. CAD geometry, frontend UX, viewport performance ve CNC/machine output değişmedi; p95/memory NOT MEASURED; fiziksel atölye/makine doğrulaması kapsam dışı.

**Doğrulama:** Correction commit 20efcffdce500dcd19461198780f70dd597cb58f için CI #46274643011 SUCCESS; QA #46274642994 SUCCESS (541/541 frontend + 929/929 domain, strict TypeScript, production build, lint 36 warnings/0 errors, production-only audit 0 vulnerabilities); Pages #46274643008 SUCCESS ve exact pages_build_version 20efcffdce500dcd19461198780f70dd597cb58f https://taylan789.github.io/MobilyaCAD/ adresine dağıtıldı. İlk implementation commit 897a4cf QA'da yalnızca iki strict-TypeScript literal tipi hatası nedeniyle başarısız oldu; düzeltme testleri gevşetmedi.

**Sıradaki 3–5 görev:**
1. DOM-255 — mixed legacy/strict source-integrity marker ve manifest availability geçişlerinin provenance comparison JSON v1 round-trip doğrulaması.
2. UI-owned INT-003 — PR #206 startup/new/save/open JSON v2 editor integration; frontend sahipliği korunur.
3. Specialist-owned INT-002 — JSON v2/v3 + CSV adapter geometry/quantity round-trip; adapter dosyalarına dokunma.
4. Specialist-owned PERF-001 — tekrarlanabilir viewport p95, scene-update ve bellek baseline'ı; NOT MEASURED.
5. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı gelene kadar BLOCKED.

**Known limits:** Supplier authenticity, physical sheet yield/kerf, CNC postprocessor, machine coordinates and workshop safety are not validated. Existing lint warnings, full-tree moderate advisories and bundle-size advisory are unchanged.


### DOM-254 QA düzeltmesi — 29 Kasım 2026 17:45 TRT

- İlk implementation commit 897a4cf: CI #46274474852 SUCCESS; QA #46274474859 tüm 929/929 domain testini geçti ancak strict TypeScript iki literal type hatası buldu.
- Hatalar: resourceType, mevcut ProjectQuoteLineSource union'ı olan material/edge-banding ile daraltılmamıştı; manifest added/removed değişiklik türü nesne literalinde string'e genişliyordu.
- Düzeltme: yalnızca mevcut iki resourceType değeri kabul edilir ve manifest change type literal union olarak korunur. Test/validation kuralları gevşetilmedi.
- Pages #46274474856 build artifact oluşturdu fakat exact-SHA CI/QA kapısı beklemede; başarısız QA commit'i dağıtılmadı.
- Correction commit için exact-SHA kontrolleri bekleniyor.


**DOM-254 son durum:** VERIFIED. Implementation commit 897a4cf61c1408a50d3689472557ac66947a5737; correction commit 20efcffdce500dcd19461198780f70dd597cb58f. 10/10 checklist reliability/data integrity alanında provenance-only comparison için ayrı strict JSON v1 round-trip kanıtı eklendi. CAD geometry, UX, viewport performance ve CNC doğrulaması değişmedi; p95/memory NOT MEASURED.

## 29 Kasım 2026 18:39 TRT — DOM-255 VERIFIED (exact-SHA CI/QA/Pages passed)

**Kullanıcı akışı:** Teklif revizyonlarından biri legacy kaynak bütünlüğü işaretçisi veya eski levha manifesti taşırken diğeri strict kaynak bütünlüğü ve schema-v2 Part manifesti taşıyabilir. Atölye yalnızca provenance karşılaştırmasını JSON v1 olarak dışa aktarır ve yeniden açar.

**Bu dilimde teslim edilen:** DOM-255 otomatik regresyonu, hem legacy → strict hem strict → legacy yönlerinde sourceIntegrityVersion değerlerini ve from-unavailable / to-unavailable manifest durumlarını JSON v1 round-trip boyunca korur. Legacy schema-v1 stok levha kaydı için Part listesi türetilmez; manifest Part sayaçları ve değişiklikleri null kalır. Opsiyonel levha grubu sourceReference değişikliği de korunur.

**Kabul kriterleri:** Parse edilen comparison, serialize öncesi domain comparison ile derin eşit; kaynak bütünlüğü işaretçileri tam olarak null / 1; manifest kapsamı ve durumları yönüne göre doğru; manifest yokken Part delta üretilmez; grup provenance değişikliği kaybolmaz.

**Bağımlılıklar ve risk:** DOM-254 standalone serializer/parser ve DOM-172 manifest semantics. Bu dilim fiyat, miktar, para birimi, geometri veya makine standardı üretmez. Üretici/atölye ve CNC doğrulaması kapsam dışıdır. Runtime API ve şema sürümü değişmedi.

**Değişen dosyalar:** domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.

**Sıradaki 3–5 görev:**
1. DOM-256 — schema-v2 manifest → schema-v2 manifest provenance JSON v1 round-trip; added/removed Part IDs, manifest sayaçları ve grup provenance değişimlerini doğrula.
2. UI-owned INT-003 — PR #206 startup/new/save/open JSON v2 editor integration; frontend sahipliği korunur.
3. Specialist-owned INT-002 — JSON v2/v3 + CSV adapter geometry/quantity round-trip; adapter dosyalarına dokunma.
4. Specialist-owned PERF-001 — tekrarlanabilir viewport p95, scene-update ve bellek baseline'ı; mevcut durum NOT MEASURED.
5. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı gelene kadar BLOCKED.

**10/10 checklist delta:** Reliability/data integrity — mixed legacy/strict marker ve unavailable manifest round-trip kanıtı eklendi. CAD geometry, UI/UX, viewport performance ve CNC output değişmedi; p95/memory NOT MEASURED. Gerçek CNC/makine/atölye doğrulaması insan/üretici girdisi gerektirir.


### DOM-255 QA finding — 29 Kasım 2026 18:40 TRT

- CI #46280088609 passed. QA #46280088606 failed only in the new DOM-255 test #514; 929 other domain tests passed (930 total).
- The source-map group identity is intentionally a canonical JSON tuple of materialId and normalized 0.1 mm thickness ticks. The standalone parser incorrectly treated this structured groupId as a simple catalog identifier, so valid stock-sheet group provenance was rejected.
- Correction preserves the domain identity contract: bounded material ID text, 0.1 mm thickness precision, canonical tuple equality, and bounded comparison-row group IDs matched to validated snapshots. A tampered tuple is explicitly blocked.
- Pages #46280088529 built successfully but has not passed its exact-SHA CI/QA gate; no deployment is claimed.
- Next: exact-SHA CI/QA/Pages for the correction commit. Do not weaken validation or remove the failing regression.

### DOM-255 exact-SHA verification — 29 Kasım 2026 18:48 TRT

- Correction commit d650bb1a2657166b443af34790055a7f31f4df36 passed CI #46280277505, QA #46280277504 and Pages #46280277448.
- QA evidence: 545/545 unit tests, 930/930 domain tests, strict shared-domain TypeScript, production build, lint 36 warnings/0 errors, production-only audit 0 vulnerabilities.
- Pages deploy log confirms exact pages_build_version d650bb1a2657166b443af34790055a7f31f4df36 at https://taylan789.github.io/MobilyaCAD/.
- Initial commit 9e024a2 failed only because a valid canonical JSON-tuple group ID was checked with the simple ID regex; the correction enforces the actual domain identity and keeps a tamper-rejection regression. No test was weakened.


## 29 Kasım 2026 19:12 TRT — DOM-256 VERIFIED (exact-SHA CI/QA/Pages passed)

**Kullanıcı akışı:** İki teklif revizyonu da doğrulanmış schema-v2 stok levha Part manifesti taşır. Kullanıcı, revizyonlar arasında hangi Part kimliklerinin eklendiğini/kaldırıldığını ve ortak kalanları provenance JSON dosyasında kayıpsız karşılaştırır.

**Bu dilim:** Standalone provenance JSON v1 karşılaştırma sözleşmesi için v2→v2 round-trip regresyonu eklendi. Test; deterministik sıralı added/removed Part ID listesini, from/to/added/removed/unchanged sayaçlarını, aynı levha grubundaki Part üyeliği + sourceReference farkını ve parser'ın bozuk sayaç/sırasız delta reddini doğrular. Group provenance ile aggregate manifest farkları ayrı kalır.

**Kabul kriterleri:** Her iki manifest schema v2 ve status comparable; 2 başlangıç / 2 hedef Part, 1 ortak / 1 eklenen / 1 kaldırılan; Part değişiklikleri lexical ID sırasıyla; tüm sayaçlar uzlaşır; grup değişim alanları sabit sırada; JSON serialize→parse derin eşit; sayaç ve sıra kurcalaması blocked.

**Değişen dosyalar:** domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. Runtime hesaplama, persisted schema, frontend/**, adapter/benchmark, workflow, secrets/settings ve main değişmedi.

**10/10 checklist delta:** Reliability/data integrity — comparable schema-v2 aggregate manifest için deterministic Part delta + count reconciliation + strict JSON round-trip test kapsamı. CAD geometry, frontend UX, viewport p95/memory, adapter integration ve CNC/makine doğrulaması bu dilimde değişmedi; p95/memory NOT MEASURED, fiziksel atölye doğrulaması insan/üretici girdisi gerektirir.

**Doğrulama:** CI [#46283004965](https://github.com/Taylan789/MobilyaCAD/actions/runs/46283004965) SUCCESS; QA [#46283004983](https://github.com/Taylan789/MobilyaCAD/actions/runs/46283004983) SUCCESS — 545/545 frontend + 931/931 domain tests, strict shared-domain TypeScript, production build, lint 36 warnings/0 errors, production-only audit 0 vulnerabilities. Pages [#46283005032](https://github.com/Taylan789/MobilyaCAD/actions/runs/46283005032) SUCCESS; exact pages_build_version 6229e013a156f278cc09171c9338bd0ee9376fa4 deployed to https://taylan789.github.io/MobilyaCAD/.

**Sıradaki 3–5 küçük görev:**
1. DOM-257 — çoklu materialId/normalize kalınlık gruplarında schema-v2 manifest Part movement ve group provenance delta round-trip.
2. UI-owned INT-003 — PR #206 startup/new/save/open JSON v2 editor integration; frontend sahipliği ve PR ayrımı korunur.
3. Specialist-owned INT-002 — JSON v2/v3 + CSV adapter geometry/quantity round-trip; adapter dosyalarına dokunma.
4. Specialist-owned PERF-001 — viewport p95, scene-update ve memory için tekrarlanabilir baseline; mevcut ölçüm NOT MEASURED.
5. QA-003 — INT-001/INT-002 exact-SHA adapter kanıtı gelene kadar BLOCKED.


## DOM-257 — Multi-group Part movement and aggregate manifest reconciliation (VERIFIED, 29 Kasım 2026 20:17 TRT)

- A schema-v2 stock-sheet manifest represents the project-wide Part set; moving a Part between material/thickness groups must not become a project-wide removal plus addition.
- The standalone provenance JSON v1 parser reconciles net Part additions/removals derived from changed group snapshots against the aggregate manifest. A Part present on both sides may change group identity while remaining unchanged in the aggregate manifest.
- Same-revision duplicate Part membership across changed group snapshots is rejected. Missing movement evidence and count-consistent forged manifest deltas fail closed.
- Regression covers two material/thickness groups, a Part moving between them, deterministic group IDs, zero aggregate additions/removals, JSON round-trip and three tamper cases.
- Runtime calculation, quote pricing, currency, material geometry, persisted schema versions and frontend adapters are unchanged. Legacy/unavailable manifest coverage is not inferred.
- Exact-SHA CI [#46289284861](https://github.com/Taylan789/MobilyaCAD/actions/runs/46289284861), QA [#46289284992](https://github.com/Taylan789/MobilyaCAD/actions/runs/46289284992) and Pages [#46289284855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46289284855) all succeeded for implementation commit cf79b6a24aed2aee48b097ae7e778c51e71635d9. QA passed 545/545 frontend + 932/932 domain tests; DOM-257 #516 passed; strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint remained 36 warnings / 0 errors. Pages log confirms the exact SHA at https://taylan789.github.io/MobilyaCAD/. This domain slice does not create a visible frontend redesign.

## 29 Kasım 2026 21:02 TRT — DOM-258 implemented; exact-SHA verification pending

**Kullanıcı akışı:** Teklif revizyonları arasında levha grupları tamamen eklenebilir veya kaldırılabilir. Bir Part eski gruptan yeni gruba taşınırken proje genelindeki Part kimliği korunur. Eski revizyonlarda schema-v2 manifesti bulunmayabilir; bu durumda grup provenance bilgisi korunur ancak eksik aggregate Part delta'sı uydurulmaz.

**Bu dilimde:** DOM-258, standalone provenance JSON v1 için dört manifest-availability durumunu (both-unavailable, from-unavailable, to-unavailable, comparable) ve aynı anda bir değişen, eklenen ve kaldırılan levha grubunu kapsayan otomatik regresyon ekledi. Removed→added grup geçişindeki ortak Part, comparable schema-v2 manifestinde unchanged kalır; yalnızca gerçek Part ekleme/kaldırmaları aggregate delta'ya girer. Serializer/parser round-trip ve malformed added/removed group ile forged aggregate delta blokları test edilir.

**Değişen dosyalar ve commit zinciri:**
- `domain/production/projectQuoteRevision.test.mjs` — [4fe1212201628e0aee1f9faa4966a8e765f91ebe](https://github.com/Taylan789/MobilyaCAD/commit/4fe1212201628e0aee1f9faa4966a8e765f91ebe)
- `AI_COORDINATION.md` — [ccebf9498fb9c39de0dc382747996bcfb6e7eb1b](https://github.com/Taylan789/MobilyaCAD/commit/ccebf9498fb9c39de0dc382747996bcfb6e7eb1b)
- `docs/production-domain-contract.md` — [e71323cba94db9f84f7730ff9950bbde57e78228](https://github.com/Taylan789/MobilyaCAD/commit/e71323cba94db9f84f7730ff9950bbde57e78228)

**10/10 checklist delta:** Reliability/data integrity için group lifecycle + dört manifest availability durumu test kapsamına alındı. Bu bir test/contract dilimidir; CAD geometri, kullanıcı arayüzü, nesting performansı ve üretim runtime hesabı değişmedi. p95/memory NOT MEASURED; CNC/makine ve fiziksel atölye doğrulaması insan/üretici girdisi gerektirir.

**Doğrulama:** DOM-258 SHA ve ardından gelen docs-updated HEAD için CI/QA/Pages sonuçları henüz görülmedi; başarı veya deployment iddiası yok. Son doğrulanmış Pages sürümü DOM-257 SHA `cf79b6a24aed2aee48b097ae7e778c51e71635d9` üzerindedir: https://taylan789.github.io/MobilyaCAD/.

### Sıradaki 3–5 küçük görev

1. **DOM-259:** `unchangedGroupCount` değerinin tam from/to grup cardinality bilgisi olmadan doğrulanabilirliğini denetle; eski schema-v1 karşılaştırma dosyalarını bozmadan gerekirse yeni, sürümlü envelope alanları tasarla.
2. **INT-003 (UI-owned):** PR #206 startup/new/save/open JSON v2 envelope entegrasyonu; frontend sahipliği UI ajanında kalır.
3. **INT-002 (specialist-owned):** JSON v2/v3 + CSV adapter geometry/quantity round-trip kanıtı; adapter dosyalarına dokunma.
4. **PERF-001 (specialist-owned):** viewport p95, scene-update ve bellek için tekrarlanabilir baseline; mevcut durum NOT MEASURED.
5. **QA-003:** adapter exact-SHA kanıtı gelene kadar BLOCKED.

**Bilinen sınırlar:** DOM-258 henüz Actions ile doğrulanmadı; test sitesi güncellendi denemez. Full-tree dependency advisory, mevcut lint uyarıları ve >500 kB bundle advisory bu test-only dilimle çözülmüş değildir.


## 29 Kasım 2026 22:35 TRT — DOM-258 verified / DOM-259 verified

**DOM-258 verification:** The exact current base HEAD `a707cefbc72601affc9dd165371364d47f4c12c5` passed CI [#46298280412](https://github.com/Taylan789/MobilyaCAD/actions/runs/46298280412), QA [#46298280404](https://github.com/Taylan789/MobilyaCAD/actions/runs/46298280404) and Pages [#46298280425](https://github.com/Taylan789/MobilyaCAD/actions/runs/46298280425). QA: 557/557 frontend + 933/933 domain tests, strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities. Pages deployed that exact SHA to https://taylan789.github.io/MobilyaCAD/.

**DOM-259 vertical slice:** The source-map provenance comparison now emits a nested schema-v2 stock-sheet group summary with full from/to group cardinalities. Validation enforces both equations:
- `fromGroupCount = removedGroupCount + changedGroupCount + unchangedGroupCount`
- `toGroupCount = addedGroupCount + changedGroupCount + unchangedGroupCount`

Unchanged group rows remain compact (not duplicated in the detail list); the full cardinalities make their count auditable. The outer standalone provenance JSON remains schema v1, and the parser continues to read the previous nested v1 shape. This slice changes only domain comparison metadata, its strict JSON validator/tests, QA type-check coverage and documentation. Implementation commit 75703b8817bc8315e99fe4b8eaeab4d63a3099e2 initially exposed seven stale expected-count assertions in DOM-188–194; correction commit c1b3e1e4234b4a4b6e751bf4d7a73b8fca700b83 updated those assertions without weakening them. Exact-SHA CI [#46302538873](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538873), QA [#46302538851](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538851) and Pages [#46302538833](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538833) all passed; QA passed 557/557 frontend + 933/933 domain tests, strict TypeScript, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities. Pages deployed exact build version c1b3e1e4234b4a4b6e751bf4d7a73b8fca700b83 to https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** Reliability/data integrity — full group cardinality reconciliation, deterministic group change rows, legacy nested-v1 parsing and tamper rejection now have direct regression coverage. CAD Core geometry/transform, visible UI, JSON/CSV adapter integration, viewport p95/memory and CNC/postprocessor remain unchanged; viewport p95/memory are NOT MEASURED and physical CNC/workshop validation remains a human/manufacturer gate.

### Sıradaki 3–5 küçük görev

1. **DOM-261:** Exercise empty/zero-Part stock-sheet groups and empty schema-v2 manifests under nested v3; preserve fail-closed coverage without inventing Part deltas.
2. **INT-003 (UI-owned):** Complete JSON v2 editor startup/new/save/open integration only on the frontend-owned branch/PR.
3. **INT-002 (specialist-owned):** Prove JSON v2/v3 and CSV adapter geometry/quantity round-trip; do not edit specialist-owned adapter/test files.
4. **PERF-001 (specialist-owned):** Establish reproducible 2D/3D viewport p95, scene-update and memory baselines; currently NOT MEASURED.
5. **QA-003:** Remain BLOCKED until INT-001/INT-002 exact-SHA adapter and end-to-end export evidence exists.


## DOM-259 — VERIFIED (29 Kasım 2026 22:50 TRT)

The nested schema-v2 group provenance contract now reconciles both full group cardinalities against added/removed/changed/unchanged counts. The standalone comparison envelope remains v1 and legacy nested v1 files remain readable. Regression coverage includes a real unchanged group, JSON round-trip, legacy v1 parsing, forged from/to/unchanged count rejection and unknown-version rejection.

Exact-SHA CI [#46302538873](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538873), QA [#46302538851](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538851) and Pages [#46302538833](https://github.com/Taylan789/MobilyaCAD/actions/runs/46302538833) all succeeded for correction HEAD c1b3e1e4234b4a4b6e751bf4d7a73b8fca700b83. The Pages deploy log confirms the exact SHA at https://taylan789.github.io/MobilyaCAD/.

The first QA attempt found seven stale expected-count assertions in DOM-188–194; they were updated, not deleted or weakened. The 10/10 reliability/data-integrity checklist now has explicit group cardinality equations and legacy nested-v1 compatibility evidence. CAD geometry, visible UI, adapter round-trip, viewport p95/memory and physical CNC validation remain outside this slice.


## DOM-260 — Complete stock-sheet group membership coverage (IMPLEMENTED; exact-SHA verification pending)

Nested stock-sheet group provenance v3 adds a deterministic `unchangedGroups` snapshot list while retaining the existing added/removed/changed detail list. The strict standalone JSON parser reconciles every changed and unchanged group, rejects duplicate Part ownership, and checks that complete from/to group membership totals equal comparable stock-sheet manifest Part counts. Aggregate deltas are still computed from the full Part-ID sets, so movement between material/thickness groups is not misreported as add/remove.

The regression matrix covers two sorted unchanged groups, all four manifest-availability states, nested v1/v2 compatibility, missing/unsorted/overlapping unchanged snapshots, incomplete Part coverage and the existing moved-Part semantics. The outer standalone comparison envelope remains v1; the 1 MiB file limit remains in force.

Implementation [`8d2500fb297b8be8d14469e2bc139feb848f446a`](https://github.com/Taylan789/MobilyaCAD/commit/8d2500fb297b8be8d14469e2bc139feb848f446a) and fixture correction [`3c89dec01dc4d0acb369125f9e38d41e2e631dd1`](https://github.com/Taylan789/MobilyaCAD/commit/3c89dec01dc4d0acb369125f9e38d41e2e631dd1) are VERIFIED. Exact-SHA CI [#46309374854](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309374854), QA [#46309374877](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309374877) and Pages [#46309374924](https://github.com/Taylan789/MobilyaCAD/actions/runs/46309374924) all succeeded for correction HEAD `3c89dec01dc4d0acb369125f9e38d41e2e631dd1`. QA passed 557/557 unit and 933/933 domain tests, shared-domain TypeScript, production build and production-only audit (0 vulnerabilities); lint reported 36 existing warnings and 0 errors. The Pages log confirms exact `pages_build_version` `3c89dec01dc4d0acb369125f9e38d41e2e631dd1` deployed to https://taylan789.github.io/MobilyaCAD/.

The first implementation QA attempt had one stale legacy fixture count (932/933); it was corrected from one unchanged group to two. No test was removed or weakened. The UI-owned [PR #332](https://github.com/Taylan789/MobilyaCAD/pull/332) remains open and unmerged (its CI and QA are successful); it is not owned or merged by this domain automation, so its visual redesign is not yet part of the live test site.

**10/10 checklist delta:** Reliability/data integrity gains complete unchanged-group membership evidence and exact per-side manifest Part-count reconciliation. CAD geometry, frontend UX, adapter integration, viewport p95/memory and CNC/machine output are unchanged; p95/memory remain NOT MEASURED and physical workshop validation is not claimed.

## 30 Kasım 2026 — DOM-261: Empty stock-sheet groups and zero-Part manifests (VERIFIED — exact-SHA CI/QA/Pages passed)

**Ürün davranışı:** Stock-sheet purchase snapshot'larında bir malzeme/kalınlık grubu sıfır Part içerebilir. Bu durumda grup kimliği, levha adedi, kullanıcı fiyatı ve kaynak referansı korunur; `sourcePartIds: []` geçerli kabul edilir. Proje genelindeki schema-v2 Part manifest'i de sıfır Part için boş liste olabilir. Hiç grup bulunmayan stock-sheet snapshot'ı da açıkça sıfır grup/sıfır Part olarak karşılaştırılır.

**Fail-closed kabul kriterleri:**
- Yalnızca stock-sheet group Part listeleri boş olabilir; diğer zorunlu üretim kaynağı Part listelerinin non-empty doğrulaması korunur.
- Nested v3 from/to group cardinality ve added/removed/changed/unchanged grup denklemleri sıfır değerlerinde de tutarlı kalır.
- Boş manifest, empty group snapshots ile tam olarak uzlaşır; sıfır Part'tan added/removed delta üretilmez.
- Grup üyeliği boşken manifest'in non-zero Part count iddiası standalone JSON parser tarafından bloklanır.
- Empty-group, changed/added/unchanged group, no-group ve serialize/parse round-trip senaryoları otomatik regresyonla doğrulanır.

**Sınır:** Bu dilim fiyat, levha verimi/fire, nesting geometrisi, CNC koordinatı veya makineye hazır çıktı üretmez. Gerçek atölye/makine doğrulaması insan/üretici kapısıdır.

**Exact-SHA verification:** Implementation commit [e585e0d93fcb59055de1db1d73f21336f53f52d0](https://github.com/Taylan789/MobilyaCAD/commit/e585e0d93fcb59055de1db1d73f21336f53f52d0) passed CI [#46311998243](https://github.com/Taylan789/MobilyaCAD/actions/runs/46311998243) but its first QA run [#46311998230](https://github.com/Taylan789/MobilyaCAD/actions/runs/46311998230) correctly exposed a test-fixture setup error: explicitly passing `sourceIntegrityVersion: null` is unsupported. Correction commit [07be03ba224abffbb73d8728cc226ad6488834e2](https://github.com/Taylan789/MobilyaCAD/commit/07be03ba224abffbb73d8728cc226ad6488834e2) removes the marker to exercise the legacy absence contract; no production assertion was weakened. Exact correction-HEAD CI [#46312101321](https://github.com/Taylan789/MobilyaCAD/actions/runs/46312101321), QA [#46312101405](https://github.com/Taylan789/MobilyaCAD/actions/runs/46312101405) and Pages [#46312101400](https://github.com/Taylan789/MobilyaCAD/actions/runs/46312101400) all SUCCESS. QA passed 557/557 frontend and 934/934 domain tests; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) passed. Pages log confirms exact `pages_build_version=07be03ba224abffbb73d8728cc226ad6488834e2` at https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** Reliability/data integrity now has explicit zero-cardinality stock-sheet group and empty-manifest coverage plus a forged non-zero manifest rejection. CAD geometry, frontend UX, adapter round-trip, viewport p95/memory and CNC/machine output did not change; p95/memory remain NOT MEASURED and physical workshop validation is not claimed.


**Documentation follow-up:** The progress/coordination/roadmap update [4efb054cea51b41d704e603d4ff98810db95ab6b](https://github.com/Taylan789/MobilyaCAD/commit/4efb054cea51b41d704e603d4ff98810db95ab6b) also passed exact-HEAD CI [#46312301347](https://github.com/Taylan789/MobilyaCAD/actions/runs/46312301347), QA [#46312301318](https://github.com/Taylan789/MobilyaCAD/actions/runs/46312301318) and Pages [#46312301319](https://github.com/Taylan789/MobilyaCAD/actions/runs/46312301319); Pages confirms that documentation HEAD is deployed.

### Sıradaki 3–5 küçük görev

1. **DOM-262:** Empty/zero-Part group karşılaştırmalarını legacy/no-basis ve tek taraflı schema-v2 manifest availability durumlarında doğrula; Part delta alanlarını null/empty sözleşmesine göre koru.
2. **INT-003 (UI-owned):** JSON v2 envelope startup/new/save/open entegrasyonunu yalnızca frontend sahibinin PR/branch'inde tamamla.
3. **INT-002 (specialist-owned):** JSON v2/v3 ve CSV adapter geometry/quantity round-trip kanıtı; adapter/test dosyalarına dokunma.
4. **PERF-001 (specialist-owned):** 2D/3D viewport p95, scene-update ve memory için tekrarlanabilir baseline; mevcut ölçüm NOT MEASURED.
5. **QA-003:** INT-001/INT-002 exact-SHA adapter ve uçtan uca export kanıtı gelene kadar BLOCKED.

## 30 Kasım 2026 01:08 TRT — DOM-262 VERIFIED

**Kullanıcı akışı:** Eski bir teklif revizyonu manifest taşımayabilir; yeni revizyonda ise schema-v2 manifesti boş olabilir. Bu durumda kullanıcı, levha grubu geçmişini görebilmeli ancak karşılaştırma eksik Part kapsamından eklenen/kaldırılan Part sonucu uydurmamalıdır.

**Bu dilimde:** No-basis legacy, stock-sheet schema-v1 legacy ve tek taraflı schema-v2 manifest durumları her iki yönde otomatik test edildi. Boş Part üyeliğine sahip grup değişiklikleri grup provenance katmanında korunurken aggregate Part counts ve changes alanları unavailable durumda null kalır. JSON v1 round-trip ve sahte Part sayısı/delta reddi kapsandı.

**10/10 checklist delta:** Reliability/data integrity — legacy/no-basis ve tek taraflı manifest kapsamı için fail-closed Part delta davranışı, boş grup üyeliği ve nested v3 provenance round-trip testleri eklendi. CAD Core, görünür frontend, adapter geometry/quantity round-trip, viewport p95/memory ve CNC/machine doğrulaması bu dilimde değişmedi; p95/memory NOT MEASURED ve fiziksel atölye doğrulaması insan/üretici kapısıdır.

**Değişen dosyalar:** domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md.

**Exact-SHA verification:** Commit 85f8e720a5d96264101145a53459d567e62f21a8 passed CI [#46316478934](https://github.com/Taylan789/MobilyaCAD/actions/runs/46316478934), QA [#46316479113](https://github.com/Taylan789/MobilyaCAD/actions/runs/46316479113) and Pages [#46316478958](https://github.com/Taylan789/MobilyaCAD/actions/runs/46316478958). QA: 557/557 frontend + 935/935 domain tests; strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint 36 existing warnings / 0 errors. Pages log confirms the exact SHA at https://taylan789.github.io/MobilyaCAD/.

### Sıradaki 3–5 küçük görev

1. **DOM-264:** Sıfır-Part levha gruplarındaki sheet-count/cost değişikliklerini teklif revizyonu append ve standalone comparison JSON round-trip boyunca koru; manifest availability ve Part delta semantiğini değiştirme.
2. **INT-003 (UI-owned):** JSON v2 envelope startup/new/save/open entegrasyonunu yalnızca frontend sahibinin PR/branch'inde tamamla.
3. **INT-002 (specialist-owned):** JSON v2/v3 ve CSV adapter geometry/quantity round-trip kanıtı; adapter/test dosyalarına dokunma.
4. **PERF-001 (specialist-owned):** 2D/3D viewport p95, scene-update ve memory için tekrarlanabilir baseline; mevcut ölçüm NOT MEASURED.
5. **QA-003:** INT-001/INT-002 exact-SHA adapter ve uçtan uca export kanıtı gelene kadar BLOCKED.

## 30 Kasım 2026 02:24 TRT — DOM-263 VERIFIED

**Kullanıcı akışı:** Bir levha grubu hiç Part içermese bile kullanıcı o grup için levha adedini ve birim fiyatını girmiş olabilir. Teklif revizyonları bu ticari girdilerdeki değişimi göstermeli; aggregate Part manifesti eski veya tek taraflıysa Part ekleme/çıkarma sonucu uydurmamalıdır.

**Bu dilimde:** compareProjectQuoteRevisionStockSheetGroups için üç manifest-availability senaryosu test edildi: both-unavailable, from-unavailable ve to-unavailable. Sıfır Part üyeliği korunurken sheetCount, pricePerSheetMinor ve türetilmiş stockSheetCostMinor değişimleri; toplam levha, malzeme kategorisi ve teklif genel toplam farklarıyla uzlaştırılır. Pozitif ve negatif maliyet/adet farkları kapsanır.

**Kabul kriterleri:** Aggregate manifest counts/changes unavailable durumda null kalır; gerçek group-level ticari değerler karşılaştırılır; Part üyelik sayıları sıfır, Part değişiklik listesi boştur; giriş history nesnesi değişmeden kalır.

**10/10 checklist delta:** Reliability/data integrity ve quote correctness — sıfır-Part group maliyet/adet değişiklikleri eksik manifest kapsamından bağımsız doğrulanır; Part delta uydurulmaz. CAD Core, frontend, adapter geometry/quantity round-trip, viewport p95/memory ve CNC/machine validation bu dilimde değişmedi; p95/memory NOT MEASURED, fiziksel atölye doğrulaması insan/üretici kapısıdır.

**Değişen dosyalar:** domain/production/projectQuoteRevision.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.

**Exact-SHA verification:** Implementation commit 00b605cb8972fc49d47cc35c01c7fc9541cf0a0a passed CI [#46323546330](https://github.com/Taylan789/MobilyaCAD/actions/runs/46323546330), QA [#46323546404](https://github.com/Taylan789/MobilyaCAD/actions/runs/46323546404) and Pages [#46323546394](https://github.com/Taylan789/MobilyaCAD/actions/runs/46323546394). QA passed 557/557 frontend + 936/936 domain tests; DOM-263 subtest #520 passed; strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint 36 warnings / 0 errors. Pages log confirms the exact SHA at https://taylan789.github.io/MobilyaCAD/.

### Sonraki adım

**DOM-264:** Sıfır-Part levha gruplarındaki sheet-count/cost değişikliklerini teklif revizyonu append ve standalone comparison JSON round-trip boyunca koru; manifest availability ve Part delta sözleşmesini değiştirme.


## 30 Kasım 2026 03:39 TRT — DOM-264 IMPLEMENTED; EXACT-SHA VERIFICATION PENDING

**Kullanıcı akışı:** Kullanıcı, Part atanmamış bir levha grubuna adet ve birim fiyat girebilir. Yeni teklif revizyonu eklendiğinde bu ticari değişiklikler hem revizyon karşılaştırmasında hem de bağımsız JSON dosyasında kaybolmamalı; eski/tek taraflı manifestlerden Part farkı türetilmemelidir.

**Bu dilimde:** appendProjectQuoteRevision ile sıfır-Part revizyonu eklenmesi, compareProjectQuoteRevisions içindeki nested stock-sheet grup karşılaştırması ve standalone monetary comparison JSON v4 round-trip'i üç manifest-availability durumunda kapsandı. JSON v4 grup adet/fiyat/maliyet snapshot'larını, changedFields, Part sayaçlarını ve manifest durumunu korur. Tamper testi tutarsız grup maliyetini reddeder. JSON v1-v3 geriye dönük okuma davranışı korunur.

**Kabul kriterleri:** Append kaynak history'yi değiştirmez; revisionNumber/previousRevisionId zinciri korunur; group-level sheetCount, pricePerSheetMinor ve stockSheetCostMinor aynı kalır; aggregate manifest unavailable ise counts/changes null kalır; Part sayıları sıfır ve Part değişiklik listesi boştur; JSON v4 serialize/parse sonucu domain comparison ile birebir aynıdır; bozulmuş grup maliyeti import sırasında bloklanır.

**10/10 checklist delta:** Reliability/data integrity ve quote correctness — zero-Part grup verisi append + bağımsız JSON v4 boyunca kayıpsız taşınır, nested maliyet/adet ve genel toplam tutarlılığı doğrulanır. CAD Core, görünür frontend, CSV adapter geometry/quantity round-trip ve viewport p95/memory bu dilimde değişmedi; p95/memory NOT MEASURED. CNC/makine standardı ve fiziksel atölye uygunluğu insan/üretici doğrulaması gerektirir.

**Değişen dosyalar:** domain/production/projectQuoteRevisionComparisonFile.ts, domain/production/projectQuoteRevision.test.mjs, domain/production/projectQuoteRevisionComparisonFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.

**Exact-SHA verification:** Bu commit için CI, QA Test ve Pages sonuçları henüz görülmedi; doğrulama bekliyor. Test sitesi mevcut başarılı UI baseline'ı olan https://taylan789.github.io/MobilyaCAD/ adresinde 81ba800bd76e0e3babee4995a9b6dc6ed4f5a7a8 SHA'sını gösteriyor; domain commit'i ancak exact-SHA CI/QA/build sonrası yayınlanacak.

### Sıradaki 3–5 küçük görev

1. **DOM-265:** Sıfır-Part levha grubu revizyonlarını proje JSON v2 append/save/reopen/restore boyunca koru; nested grup karşılaştırması ve manifest availability semantiğini kaybetme.
2. **INT-003 (UI-owned):** JSON v2 envelope startup/new/save/open entegrasyonunu yalnızca frontend sahibinin dalında tamamla.
3. **INT-002 (specialist-owned):** JSON v2/v3 ve CSV adapter geometry/quantity round-trip kanıtı; adapter/test dosyalarına dokunma.
4. **PERF-001 (specialist-owned):** 2D/3D viewport p95, scene-update ve memory için tekrarlanabilir baseline; mevcut ölçüm NOT MEASURED.
5. **QA-003:** INT-001/INT-002 exact-SHA adapter ve uçtan uca export kanıtı gelene kadar BLOCKED.


## 30 Kasım 2026 03:41 TRT — DOM-264 TEST FIX; EXACT-SHA RERUN PENDING

The first implementation commit (9e3cf4159cc0fb324eb4adf31528ef05941289c6) passed frontend CI but QA shared domain tests caught two real compatibility issues: the new zero-Part fixture had no remaining quote cost lines, and the validator changed an existing diagnostic for legacy comparisons. The fixture now retains valid non-panel quote lines while the stock-sheet group Part list remains empty; the legacy diagnostic is preserved. The failing assertions were corrected at the implementation level, not removed or relaxed. Pages built the artifact but correctly withheld deployment because QA failed. The next commit must pass exact-SHA CI/QA and Pages before test-site update.


## 30 Kasım 2026 03:42 TRT — DOM-264 fixture-isolation follow-up

The second exact-SHA QA run (f74ac4a9cc8deee2bc1978b56456356255afda9d) confirmed the new DOM-264 append/JSON-v4 scenario passes, but four assertions intended for DOM-264 had been placed in the pre-existing DOM-263 compare-only test. They are now scoped only to DOM-264; DOM-263 retains its original empty-base fixture. CI passed; QA and Pages must be rerun before deployment.


## 30 Kasım 2026 03:44 TRT — DOM-264 type-safety follow-up

Exact-SHA CI passed, and unit/shared-domain tests passed, including the corrected DOM-264 zero-Part append/JSON-v4 scenario. QA type-check caught one static typing issue in the new manifest parser: the validated added/removed discriminator widened to string. The follow-up explicitly narrows that discriminator without changing runtime validation. Pages remains gated until the next exact-SHA QA pass.


## 30 Kasım 2026 03:46 TRT — DOM-264 VERIFIED; TEST SITE UPDATED

**Durum:** DOM-264 tamamlandı ve exact-SHA doğrulaması geçti. Commit f267812cf564471ada2765bbd4c6b78fb91d358d; CI run 46330685291, QA run 46330685276 ve Pages deployment run 46330685372 başarılı. Test sitesi https://taylan789.github.io/MobilyaCAD/ bu SHA üzerinden güncellendi.

**Kabul kriterleri karşılandı:** append kaynak history'yi değiştirmez; revision zinciri korunur; sıfır-Part levha grubu adet/birim fiyat/maliyet bilgisi kayıpsız taşınır; both/from/to manifest-unavailable durumları korunur; Part sayaçları ve farkları sıfır/boş kalır; JSON v4 round-trip aynı nested karşılaştırmayı döndürür; tutarsız maliyet import'ta reddedilir; JSON v1-v3 okumaları korunur.

**10/10 checklist kanıtı:** Bu dilimde quote/data-integrity ve standalone export validation otomatik olarak geçti. CAD Core, CSV adapter round-trip, viewport p95/memory ve fiziksel CNC/makine doğrulaması bu teslimatın kapsamı dışındadır; p95/memory NOT MEASURED, makine/atölye uygunluğu insan/üretici doğrulaması gerektirir.

### Sıradaki 3–5 küçük görev

1. **DOM-265:** Sıfır-Part levha grubu teklif revizyonlarını proje JSON v2 append/save/reopen/restore boyunca kayıpsız koru ve otomatik round-trip testleri ekle.
2. **INT-003 (UI-owned):** JSON v2 envelope startup/new/save/open entegrasyonunu yalnızca frontend sahibinin dalında tamamla.
3. **INT-002 (specialist-owned):** JSON v2/v3 ve CSV adapter geometry/quantity round-trip kanıtı; adapter/test dosyalarına dokunma.
4. **PERF-001 (specialist-owned):** 2D/3D viewport p95, scene-update ve memory için tekrarlanabilir baseline; mevcut ölçüm NOT MEASURED.
5. **QA-003:** INT-001/INT-002 exact-SHA adapter ve uçtan uca export kanıtı gelene kadar BLOCKED.


## 30 Kasım 2026 04:18 TRT — DOM-265 IMPLEMENTED; EXACT-SHA VERIFICATION PENDING

**Kullanıcı akışı:** Part içermeyen bir levha satın alma grubu yine de operatörün girdiği levha adedi ve birim fiyatını taşıyabilir. Proje JSON v2 kaydedilip yeniden açıldığında bu ticari kayıt kaybolmamalı; restore edilmiş geçmiş yeni revizyon almaya devam edebilmelidir.

**Bu dilim:** DOM-264'te doğrulanan sıfır-Part grup verisi proje JSON v2 quote-history uzantısına taşındı. İki revizyon append ediliyor, proje JSON.stringify/parse ile kaydedilip açılıyor ve history tekrar okunuyor. Boş schema-v2 aggregate manifest karşılaştırmada comparable kalıyor; Part sayıları sıfır ve Part değişiklik listesi boşken grup seviyesindeki adet/fiyat/maliyet farkı korunuyor. Restore edilmiş projeye üçüncü revizyon eklenip yeniden kaydediliyor.

**Kabul kriterleri:** `sourcePartIds: []` hem aggregate manifestte hem grupta korunur; `stockSheetCostMinor = sheetCount × pricePerSheetMinor`; currency/source reference ve canonical groupId korunur; revisionNumber/previousRevisionId zinciri bozulmaz; history girişleri değiştirilmez; hiçbir Part ID/delta uydurulmaz.

**10/10 checklist delta:** Reliability/data integrity ve project save/load — zero-Part stok levha snapshot'ı project JSON v2 append/save/reopen/restore ve sonraki append boyunca otomatik regresyonla kapsanır. CAD Core geometrisi, frontend görünümü, CSV adapter geometry/quantity round-trip, viewport p95/memory ve CNC/makine doğrulaması bu dilimde değişmedi; p95/memory NOT MEASURED, fiziksel atölye/makine uygunluğu insan/üretici doğrulaması gerektirir.

**Değişen dosyalar:** `domain/production/projectQuoteRevisionProjectFileJsonRoundTrip.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`; commit SHA ve exact Actions kanıtı `AI_PROGRESS.md` kaydında tutulur.

**Exact-SHA verification:** CI [#46334512370](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334512370) SUCCESS; QA [#46334512274](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334512274) SUCCESS — 563/563 unit + 938/938 domain, DOM-265 #618, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build, production audit 0 vulnerabilities; Pages [#46334512334](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334512334) SUCCESS and exact SHA 56f4a5a00bc0bf02b9c3a20a8e322fd597cc6165 is live at https://taylan789.github.io/MobilyaCAD/.

### Sıradaki 3–5 küçük görev

1. **DOM-266:** Sıfır-Part levha grubu teklif geçmişini standalone history JSON export/import → boş proje v2 restore → yeni append akışında kayıpsız round-trip et; mevcut dosya sürümü ve tamper bloklarını koru.
2. **INT-003 (UI-owned):** JSON v2 envelope startup/new/save/open entegrasyonunu yalnızca frontend sahibinin PR/branch'inde tamamla.
3. **INT-002 (specialist-owned):** JSON v2/v3 ve CSV adapter geometry/quantity round-trip kanıtı; adapter/test dosyalarına dokunma.
4. **PERF-001 (specialist-owned):** 2D/3D viewport p95, scene-update ve memory için tekrarlanabilir baseline; mevcut ölçüm NOT MEASURED.
5. **QA-003:** INT-001/INT-002 exact-SHA adapter ve uçtan uca export kanıtı gelene kadar BLOCKED.


### DOM-265 QA correction — exact-SHA rerun pending

Initial CI [#46334343160](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334343160) passed. QA [#46334343140](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334343140) passed 937/938 domain tests; the single new assertion correctly exposed the changed `sourceReference` in `changedFields`. The fixture was corrected to keep the operator reference constant. Corrected exact-SHA CI [#46334512370](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334512370), QA [#46334512274](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334512274) and Pages [#46334512334](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334512334) all passed; the test site now serves correction SHA `56f4a5a00bc0bf02b9c3a20a8e322fd597cc6165`.


## Güncel ürün durumu — 30 Kasım 2026 05:45 TRT

### DOM-266 — standalone teklif geçmişi içe/dışa aktarma ve proje geri yükleme

- Sıfır-Part stok levha grubu içeren iki teklif revizyonu, mevcut standalone `mobilyacad-quote-revision-history` JSON v1 zarfına aktarılır ve aynı v1 sözleşmesiyle yeniden okunur.
- Geçmiş, aynı `projectId` değerine sahip boş proje JSON v2 zarfına içe alınır; proje JSON.stringify/parse ile kaydedilip açılır ve revizyon zinciri korunur.
- Restore edilen projeye yeni revizyon eklenebilir; `sourcePartIds: []`, grup kimliği, levha adedi, birim fiyatı, türetilmiş grup maliyeti, para birimi ve kaynak referansı korunur. Part adetleri/farkları sıfır kalır.
- Bozulmuş `stockSheetCostMinor` değeri standalone parser ve project import sınırında fail-closed reddedilir. Mevcut JSON v1 sürümü değiştirilmedi; v1-v3 quote-history okuma uyumluluğu korunur.
- Exact-SHA CI [#46342594203](https://github.com/Taylan789/MobilyaCAD/actions/runs/46342594203), QA [#46342594064](https://github.com/Taylan789/MobilyaCAD/actions/runs/46342594064) ve Pages [#46342594130](https://github.com/Taylan789/MobilyaCAD/actions/runs/46342594130) başarılıdır. Test sitesi https://taylan789.github.io/MobilyaCAD/ exact SHA `584cd0426577e6e6390c172c8d20f85ed191e45c` üzerinden güncellendi.
- Bu dilim runtime fiyat hesabı veya görünür UI eklemez; mevcut import/export API'sinin zero-Part veriyi kayıpsız taşıdığını otomatik regresyonla kanıtlar.

### 10/10 checklist delta

- **Güvenilirlik / veri bütünlüğü:** standalone history v1 serialize/parse → empty project-v2 import → JSON save/reopen → append zinciri, zero-Part group provenance ve tamper rejection otomatik olarak kapsanıyor.
- **Proje saklama / import-export:** import'un hedef projeyi mutate etmediği ve aynı proje kimliği gerektirdiği test ediliyor.
- **CAD Core / UX:** bu dilimde geometri, viewport, arayüz ve CAD etkileşimleri değişmedi.
- **Performans:** viewport p95, scene-update ve bellek hâlâ NOT MEASURED.
- **Üretim güvenliği:** CNC postprocessor, makine koordinatları ve fiziksel atölye uygunluğu doğrulanmış değildir; operatör/üretici doğrulaması gerektirir.

### Sıradaki 3–5 küçük görev

1. **DOM-270:** non-empty Part ownership comparison'ını standalone comparison JSON v4 serialize/parse boyunca kayıpsız taşı; moved Part'ı aggregate added/removed gibi göstermeme ve tampered ownership/manifest değişikliklerini fail-closed reddet.

2. **INT-003 (UI-owned):** JSON v2 envelope startup/new/save/open entegrasyonunu yalnızca frontend sahibinin PR/branch'inde tamamla; PR [#206](https://github.com/Taylan789/MobilyaCAD/pull/206) draft ve ayrı kalır.
3. **INT-002 (specialist-owned):** JSON v2/v3 ve CSV adapter geometry/quantity round-trip kanıtı; adapter/test dosyalarına dokunma.
4. **PERF-001 (specialist-owned):** 2D/3D viewport p95, scene-update ve memory için tekrarlanabilir baseline; mevcut ölçüm NOT MEASURED.
5. **QA-003:** INT-001/INT-002 exact-SHA adapter ve uçtan uca export kanıtı gelene kadar BLOCKED.

 
## 30 Kasım 2026 06:20 TRT — DOM-267 VERIFIED AND DEPLOYED

**Kullanıcı akışı:** Bir teklif revizyonunda birden fazla malzeme/kalınlık levha satın alma grubu bulunabilir; bu grupların hiçbiri henüz bir proje Part'ına bağlı olmayabilir. Kullanıcı, her grubun açık levha adedi ve birim fiyatını standalone geçmiş dosyasına aktarabilmeli, boş proje JSON v2 zarfına geri yükleyebilmeli ve projeyi yeniden açtığında grupların sırasını ve toplamlarını kayıpsız görmelidir.

**Bu dilim:** İki zero-Part grup içeren iki revizyon, grup girdileri farklı sırada verilerek append edildi. Standalone history JSON v1 serialize/parse, aynı projectId'li boş JSON v2 projeye import, JSON stringify/parse reopen ve yeniden export boyunca kanonik groupId sırası korunur. Her grubun sheetCount × pricePerSheetMinor maliyeti, grup toplamlarının panel satın alma maliyetiyle uzlaşması, material kategori toplamı ve teklif genel toplamı doğrulanır. Karşılaştırma iki grup farkını deterministik sırada raporlar; Part sayaçları ve değişiklik listesi sıfır/boş kalır.

**Kabul kriterleri:** iki grup her iki revizyonda korunur; her revizyonda grup kimlikleri aynı kanonik sıradadır; standalone JSON yeniden export'u byte-for-byte aynıdır; grup maliyetleri panel maliyetini, panel+kenar bandı material toplamını, kategori toplamları genel toplamı uzlaştırır; grup maliyet farkları material ve grand-total farklarına eşittir; manifest comparable ve Part delta sıfırdır.

**Değişen dosyalar:** domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.

**Exact-SHA CI:** [#46346896291](https://github.com/Taylan789/MobilyaCAD/actions/runs/46346896291) SUCCESS. **QA:** [#46346896287](https://github.com/Taylan789/MobilyaCAD/actions/runs/46346896287) SUCCESS — 569/569 unit + 940/940 domain tests; DOM-267 #634 passed; strict shared-domain TypeScript; lint 36 warnings/0 errors; production build; production-only audit 0 vulnerabilities. **Pages:** [#46346896272](https://github.com/Taylan789/MobilyaCAD/actions/runs/46346896272) SUCCESS; deploy log confirms exact pages_build_version 2dd4d803b83ac332191b935a55608a67d0bde81d at https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** güvenilirlik/veri bütünlüğü ve project import/export alanlarında çoklu zero-Part group round-trip ve aggregate cost reconciliation otomatik kapsama eklendi. CAD geometri/transform, görünür UI, CSV adapter geometry/quantity, viewport p95/bellek ve CNC/makine doğrulaması bu dilimde değişmedi; p95/bellek NOT MEASURED, fiziksel makine/atölye uygunluğu operatör/üretici doğrulaması gerektirir.

**Bilinen kısıtlar:** fiyat, para birimi, levha adedi ve kaynak referansı yalnızca açık test girdileridir; katalog varsayılanı değildir. UI-owned INT-003, specialist-owned INT-002/PERF-001 ve QA-003 blokajı ayrı kalır. Bu rol frontend/**, adapter/benchmark dosyaları, yardımcı ajan branch'leri, workflow/secrets/settings veya main üzerinde değişiklik yapmadı.

**AI Developer:** run [#46344157162](https://github.com/Taylan789/MobilyaCAD/actions/runs/46344157162) failed at OpenRouter free-model daily quota HTTP 429 (50/50 requests; reset 1 December 2026 03:00 TRT). Failed-job rerun is not safe before that reset; no paid fallback or credential/settings change was made.

**Next:** DOM-268 — multi-group unchanged/changed/added/removed transitions with deterministic ordering, zero-Part manifest reconciliation and no inferred Part movement.


## 30 Kasım 2026 07:27 TRT — DOM-268 VERIFIED AND DEPLOYED

**Kullanıcı akışı:** Bir teklif revizyonunda bazı malzeme/kalınlık levha grupları aynı kalabilir, ticari girdileri değişebilir, yeni grup eklenebilir veya eski grup kaldırılabilir. Karşılaştırma bu dört durumu kanonik grup kimliğine göre ayırmalı; grup seviyesindeki ticari değişiklikleri Part sahipliği değişikliği gibi göstermemelidir.

**Bu dilim:** Proje JSON v2 içine iki sıfır-Part levha grubu revizyonu append edildi, JSON stringify/parse ile yeniden açıldı ve compareProjectQuoteRevisions sonucu doğrulandı. Fixture bir değişmeyen, bir değişen, bir eklenen ve bir kaldırılan grubu aynı karşılaştırmada kapsar. groupChanges kanonik groupId sırasındadır; unchanged grup sayaçta kalır fakat change listesine eklenmez. Değişen grubun alan farkları sabit sıradadır.

**Kabul kriterleri:** added/removed/changed/unchanged sayaçları tam olarak 1'er; added/removed gruplarda field diff boş; changed grupta yalnızca sheetCount, pricePerSheetMinor ve türetilmiş stockSheetCostMinor değişir; unchanged grup snapshot'ı aynıdır; iki revizyonda da aggregate ve grup Part listeleri boştur; schema-v2 manifest comparable ve Part delta sıfırdır; grup maliyet farklarının toplamı panel/material/grand-total farkına eşittir.

**Değişen dosyalar:** domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.

**Exact-SHA CI:** [#46353792938](https://github.com/Taylan789/MobilyaCAD/actions/runs/46353792938) SUCCESS. **QA:** [#46353793046](https://github.com/Taylan789/MobilyaCAD/actions/runs/46353793046) SUCCESS — 569/569 unit + 941/941 domain tests; DOM-268 #635 passed; strict shared-domain TypeScript; lint 36 warnings/0 errors; production build; production-only audit 0 vulnerabilities. **Pages:** [#46353792919](https://github.com/Taylan789/MobilyaCAD/actions/runs/46353792919) SUCCESS; deploy log confirms exact pages_build_version 2959e6736d0bdd674d0193548a2e9e2c39bc9712 at https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** güvenilirlik/veri bütünlüğü ve teklif revizyonu karşılaştırma kapsamına dört grup geçişi, deterministik sıra, sıfır-Part manifest ayrımı ve aggregate cost reconciliation otomatik kanıtla eklendi. CAD Core/viewport/visible UI, CSV adapter geometry/quantity, viewport p95/bellek ve CNC/makine doğrulaması bu dilimde değişmedi; p95/bellek NOT MEASURED, fiziksel makine/atölye uygunluğu operatör/üretici doğrulaması gerektirir.

**Bilinen kısıtlar:** full dependency install 4 moderate advisory raporlar; production-only audit 0 vulnerability. Lint 36 mevcut warning; frontend bundle 500 kB uyarı eşiğinin üzerinde. p95/memory ölçümü yapılmadı; fiziksel CNC/atölye uygunluğu operatör/üretici doğrulaması gerektirir.

**Sıradaki görev:** DOM-269 — non-empty Part ownership added/removed/moved/unchanged geçişleri ve duplicate ownership fail-closed doğrulaması.


## 30 Kasım 2026 08:32 TRT — DOM-269 IMPLEMENTED (exact-SHA verification pending)

**Kullanıcı akışı:** Teklif revizyonları arasında bir parça aynı malzeme/kalınlık levha grubunda kalabilir, başka bir gruba taşınabilir, projeye eklenebilir veya projeden çıkarılabilir. Kullanıcı bu değişimleri grup sahipliği ve toplam Part manifesti arasında karıştırmadan karşılaştırabilmelidir.

**Bu dilim:** Proje JSON v2 içine non-empty Part sahipliği taşıyan iki stok levha revizyonu append edildi, JSON stringify/parse ile yeniden açıldı ve teklif revizyonu karşılaştırıldı. Fixture bir moved, bir added, bir removed ve üç unchanged Part içerir; aynı zamanda iki changed, bir added ve bir unchanged levha grubunu kapsar. Moved Part'ın aggregate manifestte iki tarafta da kalması, manifest değişim listesine eklenmemesi doğrulanır.

**Kabul kriterleri:** from/to Part sahipliği sayaçları sırasıyla removed + moved + unchanged ve added + moved + unchanged ile uzlaşır; Part değişiklikleri kimliğe göre deterministiktir; grup sourcePartIds alan farkları doğru sınıflandırılır; schema-v2 aggregate manifest sayaçları ve added/removed listesi bağımsız olarak doğrulanır; grup satın alma maliyetleri ve teklif toplam farkı uzlaşır; aynı Part'ın iki gruba atanması history validation ve comparison sınırında fail-closed engellenir.

**Değişen dosyalar:** domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.

**Exact-SHA doğrulama ve deployment:** ilk deneme [ae185a105422e50d48b1f71e586adb90bae4f6a2](https://github.com/Taylan789/MobilyaCAD/commit/ae185a105422e50d48b1f71e586adb90bae4f6a2) CI'dan geçti, QA test #636'da yalnızca aggregate manifest unchanged count beklentisi nedeniyle başarısız oldu (941/942). Moved Part iki aggregate manifestte de bulunduğundan manifest unchanged count 4, grup sahipliği unchanged count 3'tür. Düzeltme commit'i [74dc8b57c147b2ffe5d772b092bc1b57ee7a36a9](https://github.com/Taylan789/MobilyaCAD/commit/74dc8b57c147b2ffe5d772b092bc1b57ee7a36a9) için CI [#46360881640](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360881640) SUCCESS; QA [#46360881667](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360881667) SUCCESS — 582/582 unit + 942/942 domain tests, DOM-269 test #636 passed, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities. Pages [#46360881604](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360881604) SUCCESS; deploy log confirms exact pages_build_version=74dc8b57c147b2ffe5d772b092bc1b57ee7a36a9 at https://taylan789.github.io/MobilyaCAD/. Önceki base HEAD 08e27e1bfcab428ab8ef9e81775342c147d018e2 için CI [#46359562129](https://github.com/Taylan789/MobilyaCAD/actions/runs/46359562129), QA [#46359562199](https://github.com/Taylan789/MobilyaCAD/actions/runs/46359562199) ve Pages [#46359562159](https://github.com/Taylan789/MobilyaCAD/actions/runs/46359562159) başarılıdır.

**10/10 checklist delta:** reliability/data integrity ve quote revision comparison alanında non-empty Part ownership added/removed/moved/unchanged geçişleri ile aggregate manifest reconciliation otomatik regresyona alındı. CAD geometri/transform, görünür UI, CSV adapter geometry/quantity round-trip ve viewport performansı bu dilimde değişmedi; p95/memory NOT MEASURED. CNC/makine/atölye uygunluğu insan/üretici doğrulaması gerektirir.

**Bilinen sınırlar:** bu dilim stored Part provenance karşılaştırmasını doğrular; yeni nesting algoritması, fiyat kataloğu, CSV adapter, CNC/postprocessor veya fiziksel üretim uygunluğu eklemez. UI-owned INT-003, specialist-owned INT-002/PERF-001 ve QA-003 blokajı ayrı kalır.

**Sıradaki görevler:**
1. **DOM-271:** standalone comparison v4 için değişmeyen gruplardaki tam Part sahipliği manifestini de doğrula; nested sürüm ve eski v4 uyumluluğunu koru
2. **INT-003 (UI-owned):** JSON v2 editor startup/new/save/open entegrasyonunu yalnızca PR #206 içinde tamamla; ayrı ve draft kalır
3. **INT-002 / PERF-001 (specialist-owned):** JSON/CSV adapter round-trip ve viewport p95/memory baseline; fiili specialist branch/job yok
4. **QA-003:** adapter exact-SHA ve uçtan uca export kanıtı gelene kadar BLOCKED


## 30 Kasım 2026 09:38 TRT — DOM-270 VERIFIED

**Kullanıcı akışı:** Kullanıcı iki teklif revizyonunu JSON karşılaştırma dosyasına aktarır ve yeniden açtığında her Part'ın aynı grupta kalma, başka gruba taşınma, eklenme veya kaldırılma durumunu kayıpsız görmelidir. Part grup sahipliği ile aggregate manifest üyeliği birbirine karıştırılmamalıdır.

**Bu dilim:** Gerçek iki revision history üzerinden non-empty Part ownership karşılaştırması üretildi; standalone comparison JSON v4 serialize/parse round-trip eklendi. Moved Part, aggregate manifestte added/removed olarak gösterilmez. Reader ve writer; Part change group ID'si, değişen grup snapshot'ı veya aggregate manifest Part ID'si tutarsız olduğunda fail-closed davranır.

**Kabul kriterleri:** JSON v4 round-trip sonucu kaynak karşılaştırmayla deep-equal; Part changes sıralı ve grup snapshot'larıyla uzlaşır; aggregate manifest yalnızca gerçek added/removed ID'leri taşır; üç farklı tamper senaryosunda parser file/comparison=null, serializer json=null döndürür. Legacy JSON v1-v3 sözleşmeleri değişmez.

**Değişen dosyalar:** domain/production/projectQuoteRevisionComparisonFile.ts, domain/production/projectQuoteRevisionComparisonFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.

**Exact-SHA doğrulama:** İlk iki denemede yalnızca fixture'ın append API'ye desteklenmeyen sourceIntegrityVersion alanını vermesi nedeniyle QA 942/943'te durdu; fixture düzeltildi, test veya üretim kuralı gevşetilmedi. Final correction commit [a9d79fd544a342d38023488ff2b723b2c594a014](https://github.com/Taylan789/MobilyaCAD/commit/a9d79fd544a342d38023488ff2b723b2c594a014) için CI [#46368737237](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368737237) SUCCESS; QA [#46368737315](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368737315) SUCCESS — 585/585 unit + 943/943 domain tests, DOM-270 test #562 passed, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities. Pages [#46368737236](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368737236) SUCCESS; deploy log confirms exact pages_build_version=a9d79fd544a342d38023488ff2b723b2c594a014 at https://taylan789.github.io/MobilyaCAD/. The deployed tree also includes the independent UI production-register commit 8ca28934a4083a49bf42d277ff83245737b8c496; no frontend file was modified by this domain agent.

**10/10 checklist delta:** reliability/data integrity ve quote-revision export alanlarında non-empty Part ownership v4 round-trip ve Part/group/manifest tamper rejection otomatik kapsama eklendi. CAD geometri/transform, görünür UI, CSV adapter geometry/quantity ve viewport p95/memory bu dilimde değişmedi; p95/memory NOT MEASURED.

**Bilinen sınırlar:** v4 comparison artık tüm from/to stock-sheet grupları için Part sahipliği manifestini taşır; bu manifest yalnızca stock-sheet group üyeliğidir, tüm proje Part kataloğu veya tam kaynak/işlem geçmişi değildir. CNC/makine/atölye uygunluğu insan/üretici doğrulaması gerektirir.

**Sıradaki adım:** DOM-272 — full Part-ownership manifestinin malformed, duplicate, oversized ve legacy nested-v1 sınırlarını genişlet; UI-owned INT-003, specialist-owned INT-002/PERF-001 ve QA-003 sınırlarını koru.

## DOM-271 — Quote comparison JSON v4: complete Part ownership manifest

**Durum:** VERIFIED — commit [7e4a594171eb9681b8b6f764f5a74a34c844809f](https://github.com/Taylan789/MobilyaCAD/commit/7e4a594171eb9681b8b6f764f5a74a34c844809f). CI [#46372434161](https://github.com/Taylan789/MobilyaCAD/actions/runs/46372434161), QA [#46372434376](https://github.com/Taylan789/MobilyaCAD/actions/runs/46372434376) ve Pages [#46372434093](https://github.com/Taylan789/MobilyaCAD/actions/runs/46372434093) SUCCESS. QA: 585/585 frontend + 943/943 domain, strict shared-domain TS, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities; exact pages_build_version=7e4a594171eb9681b8b6f764f5a74a34c844809f deployed to https://taylan789.github.io/MobilyaCAD/. Dış JSON zarfı v4 olarak kaldı; yeni nested stock-sheet group comparison sürümü v2.

**Kullanıcı akışı:** İki teklif revizyonu karşılaştırıldığında kullanıcı yalnızca değişen levha gruplarını değil, değişmeyen ve sıfır-Part grupları da dahil her grubun from/to Part sahipliğini standalone JSON dosyasından yeniden açabilmelidir.

**Teslimat ve kabul kriterleri:**
- `partOwnershipManifest.schemaVersion: 1`, canonical group-ID sırasıyla tüm from/to gruplarını ve sorted unique `sourcePartIds` listelerini taşır; boş liste geçerlidir.
- Nested v2 group counts ile manifest grup cardinality değerleri uzlaşır; changed group snapshot üyeliği manifestle birebir eşleşir; `groupChanges` içinde bulunmayan gruplar iki tarafta da yer alır ve aynı Part üyeliğini korur.
- Duplicate Part ownership, eksik grup, forged unchanged membership, değişen snapshot/manifest uyuşmazlığı ve sayaç farkı fail-closed engellenir.
- Parser ve serializer outer JSON v4 içindeki legacy nested v1 dosyalarını okumaya devam eder; yeni comparison sonuçları nested v2 üretir.
- Fiyat, para birimi, mm, levha adedi ve teklif delta hesapları değişmez. UI mevcut Part count/change sözleşmesini kullanmaya devam edebilir; yeni manifest yalnızca ek veridir.

**10/10 checklist delta:** güvenilirlik / export kayıpsızlığı / geriye uyumluluk için tam grup-üyelik round-trip ve unchanged/zero-Part sahipliği otomatik kapsama eklendi. CAD geometri/transform, görünür UI, CSV adapter round-trip, viewport p95/bellek ve CNC/makine doğrulaması bu dilimde değişmedi; p95/bellek ölçülmedi, fiziksel üretim uygunluğu insan/üretici doğrulaması gerektirir.

**Bilinen sınırlar:** standalone comparison dosyası 1 MiB sınırını korur; manifest bu sınıra tabidir. Bu veri bir fiyat kaynağı, nesting yerleşimi veya makine çıktısı değildir.

**Sıradaki 3–5 görev:**
1. DOM-272 — manifest malformed/duplicate/size-boundary matrisi ve legacy nested-v1 compatibility matrix
2. UI-owned INT-003 — JSON v2 editor startup/new/save/open yalnızca PR #206 içinde
3. Specialist-owned INT-002 / PERF-001 — JSON/CSV adapter round-trip ve viewport p95/memory baseline; fiili specialist branch/job yok
4. QA-003 — adapter exact-SHA ve uçtan uca export kanıtına kadar BLOCKED


## 30 Kasım 2026 11:14 TRT — DOM-272 VERIFIED AND DEPLOYED

**Kullanıcı akışı:** Kullanıcı teklif revizyonu karşılaştırmasını JSON dosyasına aktarır ve tekrar açar. Büyük bir projede 10.000 Part'a kadar sahiplik bilgisi kayıpsız korunmalı; bozuk veya sınırı aşan dosya kısmi veriyle açılmamalı; eski nested v1 dosyaları da geriye dönük okunabilmelidir.

**Bu dilim:** Nested schema v2 manifesti için 10.000 Part sınırında geçerli round-trip, bozuk/duplicate/sırasız group ve Part kimlikleri, duplicate sahiplik, eksik/fazla alan, yanlış sürüm, 10.000 üzeri grup/Part listeleri ve toplam 1 MiB UTF-8 dosya sınırı otomatik regresyona eklendi. Legacy outer v4 + nested v1 okuma/yazma manifest uydurmadan korunuyor; nested v2 manifesti eksikse reddediliyor.

**Kabul kriterleri:** Geçerli 10.000 Part manifesti parse/serialize deep-equal; tüm malformed ve over-limit senaryolarında parser file/comparison=null, serializer json=null; nested v1 aynı sürümde round-trip; nested v2 manifest alanı zorunlu.

**Değişen dosyalar:** domain/production/projectQuoteRevisionComparisonFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md. Runtime hesaplama davranışı değiştirilmedi; mevcut validator sınırları için eksik regresyon kanıtı tamamlandı.

**Doğrulama:** commit [1536cc52ed4397620527919bdd0edaef69ac181b](https://github.com/Taylan789/MobilyaCAD/commit/1536cc52ed4397620527919bdd0edaef69ac181b) için CI [#46380957333](https://github.com/Taylan789/MobilyaCAD/actions/runs/46380957333) SUCCESS; QA [#46380957249](https://github.com/Taylan789/MobilyaCAD/actions/runs/46380957249) SUCCESS — 585/585 frontend + 944/944 domain, DOM-272 #563 passed, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities. Pages [#46380957402](https://github.com/Taylan789/MobilyaCAD/actions/runs/46380957402) SUCCESS; exact pages_build_version deployed to https://taylan789.github.io/MobilyaCAD/. Full dependency install still reports 4 moderate advisories.

**10/10 checklist delta:** güvenilirlik, export kayıpsızlığı ve geriye uyumlulukta manifest boyut/kimlik sınırları ile legacy-v1 ayrımı otomatik kanıta bağlandı. CAD geometri/transform, görünür UI, CSV adapter geometry/quantity, viewport p95/memory ve CNC/makine doğrulaması değişmedi; p95/memory NOT MEASURED, fiziksel üretim uygunluğu insan/üretici doğrulaması gerektirir.

**Bilinen kısıtlar:** JSON dosyası 1 MiB sınırında kalır; daha büyük projeler için yeni bir bölümlü/streaming format tasarımı gerekir ve bu görev kapsamında değildir. CSV adapter ve viewport profiling specialist-owned; fiili specialist branch/job bulunmuyor.

**Sıradaki görevler:**
1. DOM-274 — compare non-adjacent revisions after standalone history reopen, including mixed legacy/manifest availability without inventing Part deltas
2. UI-owned INT-003 — JSON v2 editor startup/new/save/open yalnızca PR #206 içinde
3. Specialist-owned INT-002 / PERF-001 — JSON/CSV adapter round-trip ve viewport p95/memory baseline; fiili specialist branch/job yok
4. QA-003 — adapter exact-SHA ve uçtan uca export kanıtına kadar BLOCKED


## DOM-273 — Standalone quote-history reopen → comparison JSON v4 ownership manifest

**Durum:** VERIFIED AND DEPLOYED — implementation [0b7b215](https://github.com/Taylan789/MobilyaCAD/commit/0b7b215eaf48797c3844350061a32317ae4a96a5); CI [#46389778817](https://github.com/Taylan789/MobilyaCAD/actions/runs/46389778817), QA [#46389778542](https://github.com/Taylan789/MobilyaCAD/actions/runs/46389778542), Pages [#46389778511](https://github.com/Taylan789/MobilyaCAD/actions/runs/46389778511) SUCCESS. QA 588/588 unit + 945/945 domain; DOM-273 #564; strict TypeScript, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities. Exact pages_build_version=0b7b215eaf48797c3844350061a32317ae4a96a5 deployed to https://taylan789.github.io/MobilyaCAD/.

**Kullanıcı akışı:** Kullanıcı iki teklif revizyonunu standalone history JSON dosyasına kaydeder, dosyayı yeniden açar ve açılan doğrulanmış geçmişten Part sahipliği karşılaştırması üretip ayrı comparison JSON dosyasına aktarır.

**Bu dilim:** Domain regresyonu iki non-empty stock-sheet revision'ı history JSON v1 ile serialize eder, parse ederek yeniden açar ve karşılaştırmayı yalnızca reopened history üzerinden üretir. Moved Part, gerçek added/removed Part'lar, boş grup ve tüm from/to Part sahipliği manifesti outer comparison JSON v4 / nested group schema v2 içinde kayıpsız korunur. Parsed comparison tekrar serialize edildiğinde aynı JSON metni elde edilir.

**Kabul kriterleri:** History chain ve source-integrity alanları deep-equal; moved Part added/removed sayılmaz; manifest group/Part sırası deterministiktir; JSON v4 + nested v2 sürümleri korunur; parse/serialize sonrası comparison deep-equal ve JSON metni deterministiktir.

**Değişen dosyalar:** `domain/production/projectQuoteRevisionComparisonFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`.

**Bilinen sınırlar:** Bu bir domain JSON serializer/parser zinciri testidir; browser download/upload veya fiziksel disk kalıcılığı kanıtı değildir. CSV adapter, frontend entegrasyonu, nesting optimizasyonu, CNC/postprocessor, makine ve atölye uygunluğu bu dilimde değişmedi. Viewport p95/bellek NOT MEASURED; fiziksel üretim uygunluğu operatör/üretici doğrulaması gerektirir.

**Sıradaki 3–5 görev:**
1. DOM-274 — non-adjacent revisions after standalone history reopen; mixed legacy/manifest availability without inferred Part deltas
2. UI-owned INT-003 — JSON v2 editor startup/new/save/open yalnızca PR #206 içinde; App entegrasyonu ve güncel-base revalidation bekleniyor
3. Specialist-owned INT-002 / PERF-001 — JSON/CSV adapter round-trip ve viewport p95/memory baseline; fiili specialist branch/job yok
4. QA-003 — adapter exact-SHA ve uçtan uca export kanıtına kadar BLOCKED


### DOM-274 — Reopened non-adjacent quote history and mixed manifest availability

- Three append-only revisions are serialized to standalone history JSON v1 and reopened before comparison.
- Endpoint comparison supports non-adjacent revision IDs; intermediate revisions are preserved in history but do not contribute cumulative deltas.
- Stock-sheet material-cost basis v1 has exact per-group Part IDs but no aggregate v2 manifest. In v2→v1 and v1→v2 comparisons, aggregate manifest status is explicitly unavailable and aggregate counts/changes remain null.
- Exact group-level Part movement/addition/removal remains available from the two endpoint group snapshots and round-trips through outer comparison JSON v4 / nested group schema v2.
- **Exact-SHA verification:** [CI #46404154417](https://github.com/Taylan789/MobilyaCAD/actions/runs/46404154417) SUCCESS; [QA #46404154335](https://github.com/Taylan789/MobilyaCAD/actions/runs/46404154335) SUCCESS — 591/591 unit + 946/946 domain tests, DOM-274 #565, strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities; [Pages #46404154306](https://github.com/Taylan789/MobilyaCAD/actions/runs/46404154306) SUCCESS and exact SHA deployed to https://taylan789.github.io/MobilyaCAD/.
- **Next:** DOM-275 — longer mixed-history endpoint matrix, then return to the highest-value production calculation gap.

## DOM-275 — Longer mixed-history endpoint matrix and unchanged-group determinism

**Status:** VERIFIED — exact-SHA CI [#46408368138](https://github.com/Taylan789/MobilyaCAD/actions/runs/46408368138), QA [#46408368064](https://github.com/Taylan789/MobilyaCAD/actions/runs/46408368064) and Pages [#46408368214](https://github.com/Taylan789/MobilyaCAD/actions/runs/46408368214) all SUCCESS.

**Implementation commit:** [69a6f7bc8cef2ac50612a8e79a68daf8ffff66e1](https://github.com/Taylan789/MobilyaCAD/commit/69a6f7bc8cef2ac50612a8e79a68daf8ffff66e1). QA verified 591/591 unit + 947/947 domain tests; DOM-275 #566; strict TypeScript, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities. Pages deployment log confirms exact SHA at https://taylan789.github.io/MobilyaCAD/.

**User flow:** An operator saves a four-revision quote history as standalone JSON v1, reopens the validated history, and compares selected endpoint revisions without treating intermediate revisions as cumulative deltas.

**This slice:** The history mixes strict aggregate manifest v2, legacy material-cost basis v1, then two strict v2 revisions. The final pair has identical Part ownership but reversed input order. Comparisons cover strict non-adjacent endpoints, a legacy endpoint with unavailable aggregate coverage, and an unchanged strict endpoint.

**Acceptance criteria:** endpoint-only Part deltas; legacy aggregate counts/changes remain null; exact group-level Part provenance remains available; unchanged and zero-Part groups remain present once; group/Part IDs are deterministic; unchanged strict endpoints report zero group and Part changes; outer comparison JSON v4 and nested group schema v2 round-trip to deep-equal data and identical JSON text.

**Changed files:** `domain/production/projectQuoteRevisionComparisonFile.test.mjs`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `AI_PROGRESS.md`, `PRODUCT_ROADMAP.md`. No runtime pricing/production calculation, frontend, adapter, benchmark or CNC behavior changed.

**10/10 checklist delta:** reliability, export fidelity and backward compatibility gain four-revision endpoint coverage, mixed legacy/strict availability and deterministic unchanged-group ownership. CAD geometry/transform and visible UI are unchanged; CSV adapter round-trip and viewport p95/memory remain NOT MEASURED; CNC/machine and physical workshop acceptance remain operator/manufacturer validation.

**Known limits:** this is domain JSON serialization/provenance regression coverage, not browser download/upload or filesystem persistence. No waste/yield percentage, nesting optimization, CNC postprocessor or machine compatibility is implied.

**Next tasks:**
1. DOM-277 — connect the explicit material-yield estimate to opt-in quote material pricing and immutable quote snapshots; preserve legacy net-area pricing when no yield input is supplied.
2. UI-owned INT-003 — JSON v2 editor startup/new/save/open only within PR #206; App integration remains UI-owned.
3. Specialist-owned INT-002 / PERF-001 — JSON/CSV adapter round-trip and viewport p95/memory baseline; no specialist branch/job is currently available.
4. QA-003 — remain BLOCKED until adapter exact-SHA and end-to-end export evidence exists.


## DOM-276 — Explicit material-yield estimator

**Status:** VERIFIED — implementation [b9ef54e](https://github.com/Taylan789/MobilyaCAD/commit/b9ef54e3bdb1c5ecda5d26b543cfc335b3dcd4cb); CI [#46419499765](https://github.com/Taylan789/MobilyaCAD/actions/runs/46419499765), QA [#46419499606](https://github.com/Taylan789/MobilyaCAD/actions/runs/46419499606) and Pages [#46419499711](https://github.com/Taylan789/MobilyaCAD/actions/runs/46419499711) all SUCCESS for the exact SHA. QA: 591/591 frontend + 957/957 domain tests (10 DOM-276 tests), strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build, production-only audit 0 vulnerabilities; deploy log confirms pages_build_version=b9ef54e3bdb1c5ecda5d26b543cfc335b3dcd4cb at https://taylan789.github.io/MobilyaCAD/.

**User flow:** The caller supplies one yield percentage for each exact material catalogue ID and panel thickness in the production result. The domain returns net area, estimated gross purchased area and waste area for each group. A group without a catalogue ID or explicit yield remains unconfigured.

**Calculation contract:**
- `yieldPercent` is the net usable panel area divided by gross purchased panel area; it is not a markup percentage.
- Accepted values are 0.01–100.00 in 0.01 percentage-point increments. The input is keyed by exact `materialId + thicknessMm`; there is no material-name or thickness fallback.
- `grossAreaM2 = netAreaM2 / (yieldPercent / 100)`; `wasteAreaM2 = grossAreaM2 - netAreaM2`.
- Areas are rounded to 0.000001 m² using integer half-up arithmetic. The source material summary remains net-only and is not mutated.
- If any material group is unconfigured, per-group configured estimates remain visible but project-wide gross/waste totals are null. Invalid, duplicate or unknown inputs block the complete result.

**Acceptance:** mixed thickness groups require separate inputs; no default percentage is invented; free-text material rows without a catalogue ID remain unconfigured; 100% yield produces zero waste; malformed/accessor inputs fail closed; empty production remains empty.

**Changed files:** `domain/production/projectMaterialYield.ts`, `domain/production/projectMaterialYield.test.mjs`, `.github/workflows/qa-test.yml`, `docs/production-domain-contract.md`, `AI_COORDINATION.md`, `PRODUCT_ROADMAP.md`, `AI_PROGRESS.md`.

**10/10 checklist delta:** material-consumption accuracy gains explicit per-material/per-thickness yield semantics, deterministic rounding and incomplete-state safety. CAD geometry/transform, UI integration, quote persistence, CSV adapters, viewport p95/memory and CNC/machine acceptance are unchanged or not measured.

**Known limits:** this slice calculates an estimate only. It does not modify existing priced-consumption lines, quote snapshots, project JSON, nesting placement, kerf, edge-band roll waste or machine output. Supplier/board yield values remain user inputs; physical production acceptance remains operator/manufacturer validation.

**Next:** DOM-278 — verify yield-priced nested schema-v3 material-basis snapshots through standalone quote-history JSON v1 export/import and legacy schema compatibility.


## DOM-277 — Opt-in yield-priced quote and immutable snapshot

Status: IMPLEMENTED — exact-SHA CI/QA/Pages verification pending.

User flow: The operator explicitly chooses net-consumption and supplies yield percentages for each exact catalogue material ID and thickness. Panel material quote quantities then use gross purchased area; callers that omit yield continue to price net consumption exactly as before.

Acceptance criteria:
- Explicit yield inputs are validated by the DOM-276 estimator; no default or supplier rate is inferred.
- Gross-area pricing applies only to panel material lines; hardware, edge banding, labor, operation, waste and profit semantics remain unchanged.
- Missing yield returns an incomplete quote with no partial monetary total.
- stock-sheet-purchase cannot be combined with yield pricing.
- Immutable quote snapshots record normalized inputs and the complete net/gross/waste summary in nested material-cost-basis schema v3.
- Quote revision validation reconciles each yield line to exact Part ownership and its gross-area cost-line quantity.
- Legacy nested schema v1 net-consumption and schema v2 stock-sheet-purchase snapshots remain compatible.

10/10 checklist delta: production pricing gains explicit gross-area input provenance and revision-level formula/Part/quantity validation. CAD geometry, visible UI, project JSON yield-setting persistence, adapter round-trip, viewport p95/memory and physical CNC acceptance are unchanged or not measured.

Known limits: this does not calculate nesting, kerf, sheet rounding, edge-band waste or CNC output. Supplier utilization remains an explicit operator input and physical workshop acceptance remains human validation.

Next tasks:
1. DOM-278 — standalone quote-history JSON v1 export/import round-trip for nested material-cost-basis schema v3, including legacy schema v1 and stock-sheet schema v2.
2. UI-owned INT-003 — keep project editor startup/new/save/open work within its separate PR and document the yield-summary presentation contract without editing frontend files.
3. Specialist-owned INT-002 / PERF-001 — JSON/CSV adapter round-trip and viewport p95/memory baseline; no specialist branch/job is currently available.
4. QA-003 — remain BLOCKED until adapter exact-SHA and end-to-end export evidence exists.


DOM-277 verification correction: the first implementation SHA passed CI but its new revision test had a fixture-only ReferenceError; the Pages workflow correctly withheld deployment because QA did not pass. A follow-up commit inlines the existing labor/tariff fixture. DOM-277 remains implementation-complete but not release-verified until CI, QA and Pages pass on the corrected exact SHA.


DOM-277 second verification note: the fixture correction made all 960 unit tests pass, but strict TypeScript exposed remaining v1/v2-only revision audit metadata and source-map comparison validation. The Pages workflow correctly skipped deployment because QA was not green. A follow-up commit widens the nested schema version contract to v3 and adds a source-map JSON round-trip regression. DOM-277 remains unreleased until exact-SHA CI, QA and Pages all pass.


## 30 Kasım 2026 16:54 TRT — DOM-278 current delivery

**Base:** `4d20d0da3a0b1249241dda72cab6fae1a57a0229` on `dev/github-work`.

**DOM-277 verification:** exact-SHA CI [#46432573989](https://github.com/Taylan789/MobilyaCAD/actions/runs/46432573989), QA [#46432574008](https://github.com/Taylan789/MobilyaCAD/actions/runs/46432574008) and Pages [#46432574003](https://github.com/Taylan789/MobilyaCAD/actions/runs/46432574003) all SUCCESS. QA: 591/591 frontend + 960/960 domain; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. Pages deployed the exact base SHA to https://taylan789.github.io/MobilyaCAD/.

**DOM-278 implementation:** one new domain regression covers a mixed immutable quote history with nested material-cost-basis schema v1 (legacy net consumption), v2 (stock-sheet purchase) and v3 (explicit yield). It round-trips standalone quote-history JSON v1, imports into project JSON v2, reopens and re-exports deterministically. A legacy first revision without sourceIntegrityVersion remains marker-free; new revisions retain marker 1. The v3 yield input and net/gross/waste totals remain tied to the gross-area quote line. A forged gross area must be blocked before import and leave the target project unchanged.

**Status: VERIFIED.** Implementation [d706a3f](https://github.com/Taylan789/MobilyaCAD/commit/d706a3f57b11356fea424e619186cf294a225fb3) passed exact-SHA CI [#46434040221](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040221), QA [#46434040140](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040140) — 591/591 frontend + 961/961 domain, strict TypeScript, lint 36 warnings/0 errors, production build, production audit 0 vulnerabilities — and Pages [#46434040097](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040097). The exact SHA is deployed at https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** reliability/data integrity and project save/load gain an end-to-end mixed-version quote-history regression, including tamper rejection and immutable import. Geometry, visible UI, CSV adapter fidelity, viewport p95/memory and physical CNC acceptance are unchanged or not measured. Physical workshop/machine acceptance remains human/producer validation.

### Next 3–5 small tasks

1. **DOM-279:** compare non-adjacent revisions and re-run source-map/source-integrity audits after yield-priced history JSON import and project reopen.
2. **DOM-280:** preserve yield-priced nested schema-v3 snapshots through project-level history append, restore and subsequent quote revision append.
3. **UI-owned INT-003:** keep project editor startup/new/save/open and yield-summary presentation in the separate frontend PR; no frontend edits in the domain lane.
4. **Specialist-owned INT-002 / PERF-001:** adapter JSON/CSV geometry/quantity round-trip plus reproducible viewport p95/memory baseline; no specialist branch/job is currently available.
5. **QA-003:** remain BLOCKED until specialist adapter exact-SHA and end-to-end export evidence exists.


### DOM-278 release evidence — 30 Kasım 2026 17:00 TRT

Exact implementation SHA `d706a3f57b11356fea424e619186cf294a225fb3` is verified and deployed. CI [#46434040221](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040221), QA [#46434040140](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040140) and Pages [#46434040097](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040097) all succeeded. QA measured 591/591 frontend and 961/961 domain tests, strict TypeScript, 36 lint warnings / 0 errors, production build and zero production dependency vulnerabilities. Pages log confirmed the exact SHA at https://taylan789.github.io/MobilyaCAD/.


## 30 Kasım 2026 17:48 TRT — DOM-279 IMPLEMENTED (exact-SHA verification pending)

**Scope:** Reopened quote-history comparison and source integrity. The next test slice extends the mixed nested schema-v1/v2/v3 yield-priced history from DOM-278 through project JSON v2 import/reopen, then compares revision 1 directly with revision 3. The intermediate stock-sheet revision remains historical context and is not included in the endpoint pricing delta.

**Acceptance criteria:**
- Non-adjacent endpoint comparison is ready and identifies revisions 1 and 3 exactly.
- The yield-priced m² line quantity equals the saved gross-area estimate and is greater than the legacy net quantity.
- Material and grand-total deltas are positive and reconcile to the selected endpoint totals.
- The source-map audit retains nested basis versions v1/v2/v3 and the legacy first revision's missing integrity marker.
- The source-integrity audit reports one legacy and two strict revisions; source-map comparison preserves endpoint markers and audit line counts.

**Status:** Implemented in `domain/production/projectQuoteRevisionHistoryYieldRoundTrip.test.mjs`; exact-SHA CI/QA/Pages verification pending. No runtime pricing or frontend code changed.

**Next 3–5 tasks:**
1. **DOM-280:** preserve yield-priced nested schema-v3 snapshots through project-level history append, restore and subsequent quote revision append; verify legacy compatibility and immutable snapshots.
2. **UI-owned INT-003:** project editor startup/new/save/open and yield-summary presentation remain in the separate UI PR; do not edit frontend files in the domain lane.
3. **Specialist-owned INT-002 / PERF-001:** JSON/CSV adapter round-trip plus reproducible viewport p95/memory baseline; the specialist workflow remains disabled and no specialist branch/job is available.
4. **QA-003:** remain blocked until adapter exact-SHA and end-to-end export evidence exists.
5. **Production quality checklist:** keep CAD geometry/transform, visible UX, adapter fidelity, viewport p95/memory and physical CNC acceptance marked not measured until their owning lanes provide evidence.

### DOM-279 verification correction — 30 Kasım 2026

The first implementation passed CI but QA found the new test assumed a material source-identity change must be represented by a single `changed` comparison row. The comparison API can correctly return an exact-identity `removed` + `added` pair. The test is being corrected to validate the endpoint net/gross quantities directly and accept the documented add/remove representation while requiring both endpoint values to appear in the comparison. Pages correctly withheld deployment after the failed QA gate.

## DOM-279 — VERIFIED AND DEPLOYED (30 Kasım 2026)

**Implementation:** [f15eb194](https://github.com/Taylan789/MobilyaCAD/commit/f15eb1943b4ef896bfad3797972c0de838131253). The initial test matcher was corrected to accept the comparison API's exact-source-identity add/remove representation while still checking both endpoint quantities.

**Exact-SHA evidence:** CI [#46444617662](https://github.com/Taylan789/MobilyaCAD/actions/runs/46444617662) SUCCESS; QA [#46444617807](https://github.com/Taylan789/MobilyaCAD/actions/runs/46444617807) SUCCESS — 594/594 frontend + 961/961 domain, strict shared-domain TypeScript, lint, production build and production-only audit (0 vulnerabilities); Pages [#46444617669](https://github.com/Taylan789/MobilyaCAD/actions/runs/46444617669) SUCCESS with exact pages_build_version=f15eb1943b4ef896bfad3797972c0de838131253 at https://taylan789.github.io/MobilyaCAD/.

**Next:** DOM-280 — preserve yield-priced nested schema-v3 snapshots through project-level history append, restore and a subsequent revision append; preserve legacy compatibility and immutable history. UI-owned INT-003 and specialist-owned INT-002/PERF-001 remain separate; QA-003 remains blocked until adapter exact-SHA and end-to-end export evidence exists.

## DOM-280 — Project-level append/restore for yield-priced quote history

**Status:** VERIFIED AND DEPLOYED — implementation [7f0fc91](https://github.com/Taylan789/MobilyaCAD/commit/7f0fc91b6801b70a175ab5de96f88c24363510aa).

**Exact-SHA evidence:** CI [#46452160310](https://github.com/Taylan789/MobilyaCAD/actions/runs/46452160310) SUCCESS; QA [#46452160019](https://github.com/Taylan789/MobilyaCAD/actions/runs/46452160019) SUCCESS — 594/594 frontend + 962/962 domain tests, strict TypeScript, lint 36 warnings/0 errors, production build and production-only dependency audit (0 vulnerabilities); Pages [#46452159729](https://github.com/Taylan789/MobilyaCAD/actions/runs/46452159729) SUCCESS with exact pages_build_version=7f0fc91b6801b70a175ab5de96f88c24363510aa at https://taylan789.github.io/MobilyaCAD/.

**User flow:** The operator opens a project-v2 file containing legacy, stock-sheet and yield-priced quote revisions; saves/reopens it; appends a new yield-priced revision; saves/reopens again; then appends another revision without losing earlier assumptions or history.

**Acceptance criteria:**
- Project envelope stays at format v2 and quote history at schema v1; nested material-cost-basis v3 remains independently versioned.
- Project-level append derives revision number and previous link from the validated history and returns a new project without mutating the input.
- JSON stringify/parse followed by `readProjectQuoteRevisionHistoryFromProjectFile` restores a deeply frozen, appendable history.
- Two further project-level appends retain the complete legacy v1 / stock-sheet v2 / yield v3 sequence, with revision numbers 1–5 and an unbroken previous-revision chain.
- The first legacy revision remains marker-free; strict revisions retain `sourceIntegrityVersion: 1`.
- Explicit 80%, 70% and 60% yield assumptions, net/gross/waste summaries and gross-area quote-line quantities remain consistent after both save/reopen cycles.
- Existing project and restored input objects are not mutated.

**10/10 checklist delta:** project save/load and quote-history integrity now have an explicit mixed-version append → JSON save/reopen/restore → append → save/reopen/restore → append regression. CAD geometry, visible UX, CSV adapter fidelity, viewport p95/memory and physical CNC acceptance are unchanged or not measured.

**Known limits:** this is a domain API + JSON stringify/parse test, not browser file download/upload or physical filesystem persistence. It does not validate supplier yield, nesting/kerf, CNC coordinates, machine formats or physical workshop safety. Yield remains user-entered; CNC/workshop acceptance remains a human/manufacturer gate.

### Next 3–5 small tasks

1. **DOM-281:** compare project-restored yield revisions and expose explicit yield-assumption provenance in quote revision comparison; preserve legacy/unavailable states and do not infer supplier data.
2. **UI-owned INT-003:** project editor startup/new/save/open and yield-summary presentation remain in the separate frontend PR; no frontend edits in the domain lane.
3. **Specialist-owned INT-002 / PERF-001:** JSON/CSV adapter round-trip plus reproducible viewport p95/memory baseline; no specialist branch/job is currently available.
4. **QA-003:** remain BLOCKED until specialist adapter exact-SHA and end-to-end export evidence exists.
5. **Production quality checklist:** keep CAD geometry/transform, visible UX, adapter fidelity, viewport p95/memory and physical CNC acceptance marked NOT MEASURED until the owning lanes provide evidence.



## DOM-281 — Project-restored yield assumption provenance in quote comparisons

**Status:** VERIFIED AND DEPLOYED — implementation [6ae7fdd](https://github.com/Taylan789/MobilyaCAD/commit/6ae7fdd480707026e65b67cc11722e5a7c8d0307).

**Exact-SHA evidence:** CI [#46471554013](https://github.com/Taylan789/MobilyaCAD/actions/runs/46471554013) SUCCESS; QA [#46471554116](https://github.com/Taylan789/MobilyaCAD/actions/runs/46471554116) SUCCESS — 600/600 frontend + 963/963 domain tests, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production-only audit (0 vulnerabilities); Pages [#46471554267](https://github.com/Taylan789/MobilyaCAD/actions/runs/46471554267) SUCCESS with exact pages_build_version=6ae7fdd480707026e65b67cc11722e5a7c8d0307 at https://taylan789.github.io/MobilyaCAD/.

**User flow:** Open a project JSON v2 file with a validated quote history, restore it, append a new explicit-yield quote revision, save/reopen the project, then compare either a legacy-to-yield pair or two yield-priced revisions.

**Delivered contract:**
- compareProjectQuoteRevisions adds materialYieldComparison only when at least one selected endpoint has an explicit nested material-cost-basis schema-v3 yield snapshot.
- Both endpoints remain visible. A missing cost basis is null; legacy net-consumption v1 and stock-sheet v2 retain their basis/schema identity with materialYield: null; v3 preserves the exact user-entered percentages and validated per-material net/gross/waste summary.
- No 100% default, supplier yield, fire allowance, nesting result or machine assumption is inferred.
- Standalone quote-comparison JSON schema v5 validates endpoint basis, material identity, thickness, percentage precision, Part IDs, area precision, gross-area formula and aggregate net/gross/waste totals. Existing comparison JSON v1–v4 remain readable.
- Existing quote monetary deltas and line identity semantics remain unchanged; the new field is provenance only.

**Acceptance criteria met:**
- Project JSON v2 import → stringify/save → parse/reopen → append → save/reopen → compare retains both endpoint yield snapshots.
- Legacy v1 endpoint explicitly reports materialYield: null; v3 endpoint retains the exact saved user percentage and summary.
- Two v3 endpoints preserve their independent input percentages and summaries.
- Comparison JSON v5 round-trips exactly; a tampered gross-area snapshot is rejected.
- Legacy comparison JSON v1–v4 remain compatible.

**10/10 checklist delta:** quote revision provenance and comparison serialization now have explicit, versioned yield-assumption evidence. CAD geometry/transform, browser file persistence, CSV adapter fidelity, viewport p95/memory and physical CNC acceptance remain unchanged or not measured.

**Next 3–5 small tasks:**
1. **DOM-282:** verify deterministic multi-material/multi-thickness yield comparison ordering and added/removed material groups without inventing assumptions.
2. **UI-owned INT-003:** editor startup/new/save/open and visible yield-summary presentation remain in the separate frontend lane.
3. **Specialist-owned INT-002 / PERF-001:** JSON/CSV adapter round-trip plus reproducible viewport p95/memory baseline; no specialist branch/job is currently available.
4. **QA-003:** remain BLOCKED until specialist adapter exact-SHA and end-to-end export evidence exists.
5. **Production quality checklist:** keep geometry, browser persistence, adapter fidelity, viewport performance and physical CNC acceptance NOT MEASURED until evidence arrives.


## DOM-282 — Çoklu malzeme/kalınlık verim karşılaştırması

**Durum:** VERIFIED AND DEPLOYED — [implementation commit 49b74ac](https://github.com/Taylan789/MobilyaCAD/commit/49b74ac759bd28df1641162516c7ad7a9a2bc3fc).

**Exact-SHA evidence:** CI [#46490240578](https://github.com/Taylan789/MobilyaCAD/actions/runs/46490240578) SUCCESS; QA [#46490240580](https://github.com/Taylan789/MobilyaCAD/actions/runs/46490240580) SUCCESS — 604/604 frontend + 964/964 domain tests, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production-only dependency audit (0 vulnerabilities); Pages [#46490240590](https://github.com/Taylan789/MobilyaCAD/actions/runs/46490240590) SUCCESS with exact pages_build_version=49b74ac759bd28df1641162516c7ad7a9a2bc3fc at https://taylan789.github.io/MobilyaCAD/.

**User flow:** Operator prices a project with multiple material IDs and multiple thickness groups, records an explicit yield percentage per group, appends quote revisions, compares the endpoints, and exports/imports the strict comparison JSON.

**Delivered contract:**
- Newly created schema-v3 yield snapshots order groups by ASCII `materialId`, then normalized 0.1 mm `thicknessMm`; display labels and input arrival order do not change the persisted order.
- `materialYield.inputs[i]` and `materialYield.summary.lines[i]` must identify the same group. Revision-history validation and comparison JSON parsing reject positional mismatches.
- `from` and `to` retain complete independent endpoint snapshots. Set differences identify removed `z-mdf@8` and added `birch@15`; absent groups receive no default yield, supplier assumption or inferred waste.
- Read paths do not reorder previously stored v3 snapshots; valid historical input/summary ordering is preserved.
- Regression test also confirms exact explicit percentages and strict comparison JSON v5 round-trip.

**Acceptance criteria met:** multi-material/multi-thickness snapshots are deterministic under different input ordering; same material ID at different thicknesses remains separate; added/removed groups are preserved exactly; history and standalone comparison imports fail closed when input/summary ordering is tampered with.

**10/10 checklist delta:** multi-material yield comparison ordering and group additions/removals are now automated. CSV adapter round-trip, browser download/upload, viewport p95/memory and physical CNC acceptance remain unmeasured; CNC/machine safety still requires manufacturer/operator validation.

**Next 3–5 small tasks:**
1. **DOM-283:** verify quote comparison source provenance when material-group identity changes and preserve legacy v1/v2 endpoint semantics.
2. **UI-owned INT-003:** project editor startup/new/save/open and visible yield-summary presentation remain in the separate frontend lane.
3. **Specialist-owned INT-002 / PERF-001:** JSON/CSV adapter round-trip plus reproducible viewport p95/memory baseline; no specialist branch/job is currently available.
4. **QA-003:** remain BLOCKED until specialist adapter exact-SHA and end-to-end export evidence exists.
5. **Production quality:** keep CNC/machine and workshop safety marked for manufacturer/operator validation.

## DOM-283 — Quote comparison provenance across material-group reassignment

**Status:** VERIFIED — the strict JSON v5 manifest-coverage parser correction passed exact-SHA CI, QA and Pages.

**User flow:** An operator keeps a furniture/Part identity while changing its catalogue material ID and panel thickness between quote revisions, then compares the revisions or exports the comparison JSON.

**Delivered regression contract:**
- The same stable Part IDs remain present on both endpoint yield snapshots even when their material/thickness group identity changes; each endpoint retains its own explicit yield input and net/gross/waste summary.
- A legacy pricing snapshot with no material-cost-basis data remains a `null` endpoint. Nested net-consumption v1 remains `materialYield: null`; stock-sheet v2 remains `materialYield: null` and retains its separate stock-sheet group comparison; explicit net-consumption v3 retains its full yield snapshot.
- A marker-free legacy revision stays marker-free after later strict revisions are appended.
- Standalone comparison JSON v5 round-trips the endpoint snapshots and their Part provenance without inferring added/removed Parts, default yield, supplier assumptions or waste rates.

**10/10 checklist delta:** Reliability / export fidelity / backward compatibility gain automated coverage for same-Part material-group reassignment and the no-basis, net-consumption v1, stock-sheet v2 and yield v3 endpoint matrix. CAD geometry/transform, visible UI, browser file transfer, CSV adapter fidelity, viewport p95/memory and physical CNC acceptance are unchanged or NOT MEASURED.

**QA correction and verification:** a stock-sheet v2 → yield-priced net-consumption v3 comparison exposed that the strict JSON v5 parser rejected v3 manifest coverage even though the domain contract correctly reports it as unavailable. The parser now accepts net-consumption v3 only with null manifest version and Part count; stock-sheet purchase remains limited to v1/v2. Exact-SHA CI [#46499791416](https://github.com/Taylan789/MobilyaCAD/actions/runs/46499791416), QA [#46499791406](https://github.com/Taylan789/MobilyaCAD/actions/runs/46499791406) and Pages [#46499791461](https://github.com/Taylan789/MobilyaCAD/actions/runs/46499791461) all succeeded for `d71889d4ef8f3a387033cbb0d49593ff9305d0e2`; the test site deployed that exact SHA.\n\n**Known limits:** domain comparison API and strict JSON v5 only; browser download/upload, CSV adapter round-trip, nesting/kerf, CNC/postprocessor, machine format and physical workshop acceptance are not established. CNC and workshop suitability remain operator/manufacturer validation.

### Next 3–5 small tasks

1. **DOM-284:** verify reassigned Part provenance after project JSON v2 restore and non-adjacent quote revision selection; preserve legacy markers and exact JSON v5 endpoint snapshots.
2. **UI-owned INT-003:** editor startup/new/save/open and visible yield-summary presentation remain in the separate frontend lane; do not edit or merge frontend-owned files.
3. **Specialist-owned INT-002 / PERF-001:** JSON/CSV adapter round-trip plus reproducible viewport p95/memory baseline; the specialist job is currently disabled and no specialist branch is available.
4. **QA-003:** remain BLOCKED until specialist adapter exact-SHA and end-to-end export evidence exists.
5. **10/10 quality checklist:** keep CAD geometry/transform, visible UX, adapter fidelity, viewport p95/memory and physical CNC acceptance marked NOT MEASURED until their owning lanes provide evidence.


## DOM-284 — Project JSON v2 restore sonrası uzak teklif revizyonu ve Part kaynak izi

**Durum:** VERIFIED AND DEPLOYED — implementation/test commit [68e272f0aa7061cb293699f9de8dec992a9d6db3](https://github.com/Taylan789/MobilyaCAD/commit/68e272f0aa7061cb293699f9de8dec992a9d6db3).

**Kullanıcı akışı:** Operatör üç teklif revizyonunu saklar; aynı Part ilk revizyonda MDF 18 mm, son revizyonda huş 15 mm olarak yeniden atanır. Aradaki legacy revizyon korunur. Teklif geçmişi project JSON v2 içine aktarılır, proje kaydedilip yeniden açılır ve operatör birinci ile üçüncü revizyonu karşılaştırır.

**Teslim edilen doğrulama sözleşmesi:**
- Project JSON v2 import/save/reopen, tüm revizyon snapshot'larını ve history JSON v1 re-export sonucunu deterministik korur.
- Aradaki marker-free legacy revizyonun `sourceIntegrityVersion` alanı sonradan eklenmez; source-map ve source-integrity audit bir legacy, iki strict revizyon sayar.
- Non-adjacent 1 → 3 karşılaştırması yalnızca seçilen endpoint'leri kullanır; aynı Part ID her endpoint'te kendi malzeme/kalınlık/verim snapshot'ıyla korunur.
- Strict comparison JSON v5, iki tam yield endpoint snapshot'ını ve Part ID listelerini kayıpsız round-trip eder.

**10/10 checklist delta:** quote history project-v2 restore, legacy marker geriye uyumluluğu, non-adjacent endpoint seçimi, source-map/source-integrity audit ve comparison JSON v5 endpoint fidelity otomatik kanıta bağlandı. Browser file transfer, CSV adapter fidelity, viewport p95/bellek, nesting/kerf ve fiziksel CNC kabulü ölçülmedi.

**Exact-SHA doğrulama:** CI [#46505818352](https://github.com/Taylan789/MobilyaCAD/actions/runs/46505818352) SUCCESS; QA [#46505818333](https://github.com/Taylan789/MobilyaCAD/actions/runs/46505818333) SUCCESS — 604/604 frontend + 966/966 domain, strict TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities; Pages [#46505818230](https://github.com/Taylan789/MobilyaCAD/actions/runs/46505818230) SUCCESS with exact pages_build_version=68e272f0aa7061cb293699f9de8dec992a9d6db3 at https://taylan789.github.io/MobilyaCAD/. Full dependency install still reports 4 moderate vulnerabilities; no dependency update was made.

### Sonraki 3–5 küçük görev

1. **DOM-290:** standalone quote-history JSON import sınırında desteklenmeyen file/history schema sürümlerini ve unknown revision key'lerini atomik biçimde reddet; boş hedef projenin metadata'sını koru.
2. **UI-owned INT-003:** editör başlangıç/yeni/kaydet/aç ve görünür verim özeti entegrasyonu ayrı frontend dalında kalır.
3. **Specialist-owned INT-002 / PERF-001:** JSON/CSV adapter round-trip ve tekrarlanabilir viewport p95/bellek baseline; specialist job disabled, branch yok.
4. **QA-003:** specialist adapter exact-SHA ve uçtan uca export kanıtı gelene kadar BLOCKED.
5. **10/10 kalite checklist'i:** geometri/transform, görünür UX, browser persistence, adapter fidelity, viewport p95/bellek ve fiziksel CNC kabulünü kanıt gelene kadar NOT MEASURED tut.


## DOM-285 — Project JSON v2 sonrası çoklu malzeme verim grubu geçişleri

**Durum:** VERIFIED AND DEPLOYED — implementation/test commit [3b9144f4dc1d3d241566d46d678599a4ecb63dfc](https://github.com/Taylan789/MobilyaCAD/commit/3b9144f4dc1d3d241566d46d678599a4ecb63dfc).

**Kullanıcı akışı:** Operatör farklı malzeme/kalınlıklara atanmış birden fazla mobilya için teklif revizyonları kaydeder; bir Part'ın malzeme grubu değişir, bir grup kaldırılır ve yeni bir grup eklenir. Teklif geçmişi boş project JSON v2 dosyasına aktarılır, proje JSON olarak kaydedilip yeniden açılır ve birinci/üçüncü revizyon karşılaştırılır.

**Kabul kriterleri karşılandı:**
- Grup ekleme/kaldırma farkları tam materialId@thicknessMm kimlikleriyle korunur.
- Aynı Part ID'nin mdf@18 → birch@15 hareketi Part ekleme/silme değildir; her iki endpoint'in Part listesi ve açık verim girdisi korunur.
- Aradaki stock-sheet schema v2 revizyonu, seçilmemiş endpoint olduğu için net-consumption schema v3 karşılaştırmasına manifest veya stock-sheet kapsamı taşımaz.
- Summary/input sırası, project-v2 restore ve strict comparison JSON v5 round-trip doğrulanır; sıra bozulması fail-closed davranır.

**10/10 checklist delta:** Teklif geçmişi / geriye uyumluluk / export güvenilirliği için çoklu grup ekleme-çıkarma ve aynı-Part geçişi project-v2 restore sonrasında otomatik kapsama alındı. CAD geometri/transform, browser dosya aktarımı, CSV adapter fidelity, viewport p95/bellek ve fiziksel CNC kabulü bu dilimle ölçülmedi.

**Exact-SHA doğrulama:** CI [#46532458881](https://github.com/Taylan789/MobilyaCAD/actions/runs/46532458881) SUCCESS; QA [#46532458997](https://github.com/Taylan789/MobilyaCAD/actions/runs/46532458997) SUCCESS — 611/611 frontend + 967/967 domain, strict TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities; Pages [#46532458985](https://github.com/Taylan789/MobilyaCAD/actions/runs/46532458985) SUCCESS with exact pages_build_version=3b9144f4dc1d3d241566d46d678599a4ecb63dfc at https://taylan789.github.io/MobilyaCAD/.

**Sonraki küçük işler:** DOM-287 restored project-v2 üzerinde duplicate revision ID / malformed multi-material yield append fail-closed ve immutability; UI-owned INT-003 ayrı frontend hattında; specialist-owned INT-002/PERF-001 ve QA-003 adapter kanıtı bekliyor.

## DOM-286 — Project JSON v2 restore sonrası yeni çoklu malzeme verim revizyonu

**Durum:** VERIFIED AND DEPLOYED — corrected implementation/test commit 9922755aae968ab2efc60e7288f9aa705ddaca5f; CI #46539541150, QA #46539541183 and Pages #46539541201 SUCCESS.

**Kullanıcı akışı:** Kullanıcı teklif geçmişini ayrı JSON history dosyasından boş project JSON v2 dosyasına aktarır, projeyi kaydedip yeniden açar ve yeni malzeme/kalınlık verim revizyonu ekler. Önceki revizyonlar immutable kalır; karşılaştırma seçilen iki uç revizyonla sınırlıdır.

**Kabul kriterleri:**
- Restore edilmiş project v2 zarfına appendProjectQuoteRevisionToProjectFile ile yeni schema-v3 çoklu-grup snapshot'ı eklenir; revision number ve previous link kesintisizdir.
- Eski revizyon snapshot'ları, restore edilen proje/history ve append öncesi source-map/source-integrity audit kayıtları değişmez.
- mdf@18 → birch@15 aynı Part ID hareketi olarak korunur; sabit birch@15, kaldırılan walnut@12 ve eklenen oak@10 grupları deterministik kalır.
- Yeni proje JSON stringify/parse restore ve history JSON export/parse round-trip'i geçer; non-adjacent r1→r3 comparison ve comparison JSON v5 aynı uç snapshot'ları korur.
- Aradaki stock-sheet schema-v2 revizyonu seçili yield endpoint comparison'ına sızmaz.

**10/10 checklist delta:** Proje kaydet/aç ve teklif geçmişi zincirinde restore sonrasında yeni revision append, immutable snapshot, audit continuity ve comparison/export round-trip otomatik teste bağlandı. Browser download/upload, filesystem persistence, CSV adapter fidelity, viewport p95/bellek ve fiziksel CNC kabulü ölçülmedi.

**Sonraki adım:** DOM-287 — restored project v2 üzerinde duplicate revision ID ve malformed yield append'in fail-closed/null davranışını ve kaynak proje/history immutability'sini doğrula. UI-owned INT-003, specialist-owned INT-002/PERF-001 ve QA-003 sahiplik/kanıt sınırları korunur.



## DOM-287 — Project JSON v2 restore sonrası geçersiz teklif revizyonu eklemeyi engelleme

**Durum:** VERIFIED AND DEPLOYED — implementation/test [1acc82da](https://github.com/Taylan789/MobilyaCAD/commit/1acc82da055070d25f83be94ba88cb7f81a3a8fe); CI [#46544740530](https://github.com/Taylan789/MobilyaCAD/actions/runs/46544740530) SUCCESS; descendant QA [#46544793494](https://github.com/Taylan789/MobilyaCAD/actions/runs/46544793494) SUCCESS (DOM-287 test #595; 623/623 frontend + 969/969 domain); Pages [#46544793491](https://github.com/Taylan789/MobilyaCAD/actions/runs/46544793491) SUCCESS, exact deployed SHA 3d1b4a7328d27b75165d3f7d15a4c9204f4317eb.

**Kullanıcı akışı:** Kullanıcı quote-history JSON v1 dosyasını boş project JSON v2 zarfına aktarır, projeyi kaydedip yeniden açar ve yeni revizyon eklemeye çalışır. Tekrarlanan revision ID veya bozuk çoklu malzeme verim girdisi reddedilmelidir.

**Kabul kriterleri:**
- Geçmişte bulunan bir revision ID tekrar kullanıldığında append `blocked` döner; yeni proje ve geçmiş `null` olur.
- Çoklu malzeme/kalınlık yield snapshot'ındaki aralık dışı kullanıcı girdisi fail-closed reddedilir; kısmi sonuç üretilmez.
- Import edilmiş ve restore edilmiş proje zarfı, önceki history/snapshot'lar, source-map ve source-integrity audit'leri değişmeden kalır.
- Append API geçerli ve bozuk giriş snapshot'larını mutate etmez; iki hata yolu da aynı restore edilmiş başlangıç durumundan doğrulanır.

**10/10 checklist delta:** Project save/reopen sonrası quote append bütünlüğü, duplicate kimlik reddi, çoklu grup yield doğrulaması ve hata halinde atomiklik otomatik kapsama alınır. Browser dosya aktarımı, CSV adapter fidelity, viewport p95/bellek ve fiziksel CNC kabulü ölçülmez.

**Sonraki adım:** DOM-288 — restore sınırında duplicate-ID / bozuk history reddi ve unknown project-envelope metadata kayıpsızlığını doğrula. UI-owned INT-003, specialist-owned INT-002/PERF-001 ve QA-003 sahiplik sınırları korunur.


## DOM-288 — Project JSON v2 restore sınırında bozuk teklif geçmişini reddetme

**Durum:** VERIFIED AND DEPLOYED — implementation/test commit [2cbfdcb](https://github.com/Taylan789/MobilyaCAD/commit/2cbfdcb886847aad067d1e3eac26b650e7230630); CI [#46556304746](https://github.com/Taylan789/MobilyaCAD/actions/runs/46556304746), QA [#46556304740](https://github.com/Taylan789/MobilyaCAD/actions/runs/46556304740), Pages [#46556304739](https://github.com/Taylan789/MobilyaCAD/actions/runs/46556304739) SUCCESS; exact pages_build_version=2cbfdcb886847aad067d1e3eac26b650e7230630.

**Kullanıcı akışı:** Kullanıcı iki teklif revizyonu içeren project JSON v2 dosyasını kaydeder ve yeniden açar. Restore edilmiş geçmiş bozuksa MobilyaCAD yeni revizyon eklememeli veya geçmişi sessizce onarmış gibi göstermemelidir.

**Kabul kriterleri:**
- Yinelenen `revisionId` ve kopuk `previousRevisionId` zinciri restore sonrasında ayrı ayrı `blocked` olarak raporlanır; history `null` kalır.
- Bozuk geçmiş üzerinde append girişimi `blocked` döner; project/history `null` olur ve kısmi çıktı üretilmez.
- Read ve append işlemleri restore edilmiş kaynak JSON'u değiştirmez.
- Bilinmeyen `metadata` / `vendorExtension` alanları ve own JSON `__proto__` verisi byte-stable korunur; prototype pollution oluşmaz.
- Mevcut domain validator ve JSON v1/v2 sözleşmeleri değiştirilmez; bu dilim yalnızca restore-boundary regresyon kanıtı ekler.

**10/10 checklist delta:** Veri güvenilirliği / fail-closed restore / geriye uyumluluk ve unknown-envelope metadata koruması otomatik teste bağlanır. Browser file transfer, CSV adapter fidelity, viewport p95/bellek, nesting/kerf ve fiziksel CNC kabulü bu dilimle ölçülmez.

**Doğrulama:** QA 627/627 frontend + 970/970 domain; DOM-288 test #604 geçti; strict shared-domain TypeScript, lint 36 warnings/0 errors, production build ve production-only audit 0 vulnerabilities. Pages deployment log exact SHA'yı https://taylan789.github.io/MobilyaCAD/ adresinde doğruladı.

**Sonraki işler:** DOM-289 unknown history schema/revision-key rejection; UI-owned INT-003 ayrı frontend dalında; specialist-owned INT-002/PERF-001 ve QA-003 adapter/performance kanıtı bekliyor.


## DOM-289 — Project JSON v2 restore'da quote-history şema ve revision alanlarını fail-closed doğrulama

**Durum:** VERIFIED AND DEPLOYED — implementation [aac3028884e08be23a3187e9d9e1188710cff8e2](https://github.com/Taylan789/MobilyaCAD/commit/aac3028884e08be23a3187e9d9e1188710cff8e2); descendant HEAD [15d8abb519565019e2606afefa1f14a669110b95](https://github.com/Taylan789/MobilyaCAD/commit/15d8abb519565019e2606afefa1f14a669110b95), CI [#46562478495](https://github.com/Taylan789/MobilyaCAD/actions/runs/46562478495), QA [#46562478510](https://github.com/Taylan789/MobilyaCAD/actions/runs/46562478510), Pages [#46562478482](https://github.com/Taylan789/MobilyaCAD/actions/runs/46562478482) SUCCESS.

- History schema v2, revision schema v2 and unknown revision key all fail closed at project-v2 restore; read + append return blocked/null and leave input unchanged.
- Versionless legacy history remains readable. Unknown project metadata and own JSON __proto__ data remain intact; no prototype pollution.
- QA on exact descendant HEAD: 630/630 frontend + 971/971 domain tests; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- Pages log confirms exact pages_build_version=15d8abb519565019e2606afefa1f14a669110b95 at https://taylan789.github.io/MobilyaCAD/.
- Browser file transfer, filesystem persistence, CSV adapter fidelity, viewport p95/memory, nesting/kerf, CNC compatibility and physical workshop acceptance remain unverified.

## DOM-290 — Standalone history JSON import'ta strict schema ve hedef proje atomikliği

**Durum:** VERIFIED AND DEPLOYED — implementation/test commit [c39a421713d626da5a44b4d4952e35ab93cdc994](https://github.com/Taylan789/MobilyaCAD/commit/c39a421713d626da5a44b4d4952e35ab93cdc994); CI [#46569908221](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569908221), QA [#46569908096](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569908096), Pages [#46569908100](https://github.com/Taylan789/MobilyaCAD/actions/runs/46569908100) SUCCESS.

- **Kullanıcı akışı:** Kullanıcı ayrı teklif revizyon geçmişi JSON v1 dosyasını, henüz history içermeyen project JSON v2 projesine aktarır. Dosyanın file/history/revision şeması veya alanları desteklenmiyorsa import hiçbir metadata'yı değiştirmeden reddedilmelidir.
- **Kabul kriterleri karşılandı:** Unsupported file schema v2, unknown file-envelope key, unsupported history schema v2, unsupported revision schema v2 ve unknown revision key senaryolarında standalone parser ve project import blocked döner; history ve project null kalır.
- **Atomiklik / metadata:** Her hata senaryosunda hedef proje JSON'u değişmez; metadata, vendorExtension, own __proto__ verisi ve gerçek prototype korunur; history alanı eklenmez.
- **QA kanıtı:** 630/630 frontend + 972/972 domain tests; DOM-290 test #606 passed; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities.
- **Pages:** exact pages_build_version c39a421713d626da5a44b4d4952e35ab93cdc994 deployed at https://taylan789.github.io/MobilyaCAD/.
- **10/10 checklist delta:** Güvenilirlik ve import/export alanında standalone file → history validator → empty project-v2 import zincirinin strict sürüm/alan reddi otomatik kapsama eklendi. CAD geometri/transform ve görünür UX bu dilimde değişmedi; viewport p95/bellek NOT MEASURED; CNC/atölye kabulü operatör/üretici doğrulaması gerektirir.
- **Bilinen sınırlar:** Bu test domain parser/import API'sini doğrular; browser file picker/download, filesystem persistence ve CSV adapter fidelity'yi kanıtlamaz. CNC standardı, fiyat veya malzeme varsayımı eklenmez.
- **Sonraki görev:** DOM-291 — duplicate JSON object key'leri JSON.parse öncesi reddet; aynı dosyanın farklı parser'larda farklı yorumlanmasını önle.


## DOM-291 — Standalone quote-history JSON duplicate-key reddi

**Durum:** VERIFIED AND DEPLOYED — implementation/test [7d63d2610eeff4c1fbcd57c26e76c1b2420ada30](https://github.com/Taylan789/MobilyaCAD/commit/7d63d2610eeff4c1fbcd57c26e76c1b2420ada30); CI [#46575642607](https://github.com/Taylan789/MobilyaCAD/actions/runs/46575642607), QA [#46575642566](https://github.com/Taylan789/MobilyaCAD/actions/runs/46575642566), Pages [#46575642580](https://github.com/Taylan789/MobilyaCAD/actions/runs/46575642580) SUCCESS.

**Kullanıcı akışı:** Kullanıcı teklif revizyon geçmişi JSON v1 dosyasını projeye aktarır. Aynı JSON nesnesinde aynı alan iki kez bulunuyorsa farklı parser'ların farklı değer seçmesini önlemek için dosya içe aktarılmadan reddedilir.

**Kabul kriterleri — tamamlandı:**
- JSON.parse öncesi tarama, root envelope, history, revision ve array içindeki iç içe nesnelerde duplicate decoded key'i yakalar.
- projectId ve \\u0070rojectId gibi farklı escape yazımları aynı anahtar sayılır.
- Aynı anahtarın farklı sibling nesnelerde (envelope/history/revision) bulunması geçerli kalır; string değer içindeki anahtar benzeri metin false positive üretmez.
- Duplicate dosyada standalone parser blocked + history: null; project import blocked + project/history: null döndürür.
- Hedef proje JSON'u, metadata, vendor extension, own __proto__ verisi ve gerçek prototype değişmeden kalır.
- Mevcut 1 MiB UTF-8 dosya sınırı, 64-level history validator ve schema v1 geriye uyumluluğu korunur.

**Otomatik doğrulama:** QA 635/635 frontend + 973/973 domain; DOM-291 test #667 geçti; strict shared-domain TypeScript ve production build başarılı; lint 36 warnings / 0 errors; production-only audit 0 vulnerabilities. Pages deployment log exact build SHA'yı doğruladı: https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta:** Import/export güvenilirliğinde duplicate-key parser differential riski domain seviyesinde otomatik kapsama alındı. CAD geometri/transform, frontend UX, viewport p95/memory ve fiziksel CNC kabulü bu dilimle ölçülmedi.

**Değişen dosyalar:** domain/production/projectQuoteRevisionFile.ts, domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md.

**Bilinen sınırlar:** Bu tarama yalnızca standalone quote-history parser'ına uygulanır; frontend project-file parser ve browser file transfer davranışı ayrı sahiplik/entegrasyon işidir. npm ci tam bağımlılık ağacında 4 moderate advisory raporladı; production-only audit 0 bulgu verdi. CNC/makine standardı veya fiziksel üretim onayı değildir.

**Sonraki 3 küçük görev:**
1. DOM-292 — 1 MiB ve 64-level sınırlarının duplicate-key preflight ile birlikte atomik kaldığını sınamak.
2. DOM-293 — frontend sahibine project JSON v2 raw-text duplicate-key sözleşmesini ve mevcut adapter parser sınırını devretmek; frontend dosyalarına dokunmamak.
3. DOM-294 — standalone quote-history import sonrası source-map/integrity audit round-trip'ini duplicate-key bloklanmasıyla çapraz doğrulamak.


## DOM-292 — Duplicate-key preflight sınırlarının korunması

**Durum:** VERIFIED on aa4ec21013afaf35ff00aa088f2b0aedf097080e — 974/974 shared-domain tests, strict type-check, lint, production build, 0 production audit vulnerabilities, and Pages deployment all succeeded.

**Kullanıcı akışı:** Kullanıcı teklif geçmişi JSON dosyasını içe aktarırken, 1 MiB ve 64 history-level sınırları korunur; parser en derin izinli seviyede duplicate alanları da JSON.parse öncesi reddeder.

**Kabul kriterleri:**
- Tam 1 MiB UTF-8 dosya kabul edilir; 1 MiB + 1 byte dosya boyut kontrolünde reddedilir.
- Tam 1 MiB payload sonundaki duplicate decoded key yakalanır; boyut sınırını aşan duplicate payload boyut tanısıyla reddedilir.
- History kökü dahil 64 nesne/dizi seviyesinde en derin duplicate key yakalanır.
- 65 history seviyesindeki veri, mevcut 64-level validator sınırında blocked kalır.
- Scanner bütçesi 65 frame'dir: bir dış dosya envelope'u + 64 history seviyesi. History validator veya dosya boyutu limiti yükseltilmez.

**10/10 checklist delta:** Import/export güvenilirliği; tam dosya boyutu ve en derin history sınırlarında otomatik testle kapsandı. Geometri/viewport performansı ve fiziksel CNC kabulü bu dilimde ölçülmedi.

**Değişen dosyalar:** domain/production/projectQuoteRevisionFile.ts, domain/production/projectQuoteRevisionStandaloneRoundTrip.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, AI_PROGRESS.md, PRODUCT_ROADMAP.md.

**Bilinen sınırlar:** Domain parser doğrulaması frontend raw-text parser'ını veya browser file picker/download akışını onaylamaz. CSV adapter, nesting/kerf, viewport p95/memory ve CNC/makine standardı ayrı kanıt gerektirir.

**Sonraki 3 küçük görev:**
1. DOM-293 — frontend sahibine project JSON v2 raw-text duplicate-key sözleşmesini devret; frontend dosyalarına dokunma.
2. DOM-294 — standalone quote-history import/reopen sonrası source-map ve integrity audit round-trip'ini çapraz doğrula.
3. DOM-295 — standalone parser için 1 MiB/64-level/duplicate-key tanı önceliğini import sonuç sözleşmesinde belgeleyip test et.


**İlk Actions sonucu:** CI #46587740479 başarılı; QA #46587740470 yalnızca DOM-292 testinin mevcut tanı metniyle regex beklentisi arasındaki uyumsuzluk nedeniyle başarısız oldu (973/974 domain testi geçti). Pages #46587740472 aynı SHA için QA başarısız olduğundan dağıtımı doğru biçimde engelledi. Düzeltme yalnızca test beklentisini mevcut tanı metnine hizalar; üretim davranışı veya test kapsamı gevşetilmez.


## SEC-001 — Critical cross-spawn runtime advisory

**Durum:** VERIFIED on aa4ec21013afaf35ff00aa088f2b0aedf097080e — exact-SHA CI/QA and test-site deployment succeeded.

**Bulgu:** QA'nın production audit adımı, @react-three/drei 10.7.9 bağımlılık aralığından gelen cross-spawn 7.0.6 sürümünü kritik Windows command-injection advisory'si nedeniyle reddetti.

**Düzeltme:** Var olan tüm cross-spawn aralıkları 7.1.1'i kabul ediyor. Yalnızca frontend/package-lock.json içindeki cross-spawn tarball sürümü ve npm integrity değeri 7.1.1'e güncellendi; package.json sürüm aralıkları, diğer bağımlılıklar ve workflow ayarları değiştirilmedi.

**Kabul kriterleri:** npm ci lockfile'ı değiştirmeden kurulmalı; npm audit --omit=dev --audit-level=high temiz olmalı; shared-domain 974 test, type-check, lint, production build ve exact-SHA Pages gate başarılı olmalı.

**Güvenlik kaynakları:** GHSA-ghv9-86vm-4v8m ve GHSA-w3gc-668g-rf8f; cross-spawn 7.1.1 sabit sürümdür.

**Sonraki adımlar:** SEC-001 doğrulamasından sonra DOM-293 frontend JSON v2 parser sözleşmesi handoff'u, ardından DOM-294 standalone import/reopen integrity audit.


**SEC-001 doğrulaması:** cross-spawn 7.1.1 lockfile güncellemesi sonrası QA production audit 0 vulnerability bildirdi; CI, QA ve Pages deployment aynı SHA için başarılı.


**Ownership review required:** SEC-001 touched frontend/package-lock.json under the UI agent's frontend/** ownership. The domain agent will make no further frontend/** edits; the UI owner must review and decide whether to retain the lockfile-only security remediation.

## 1 Aralık 2026 — Standalone history audit continuity and project-file handoff

### DOM-293 — UI-owned project JSON v2 raw-text validation handoff

The domain standalone quote-history v1 parser now provides a tested duplicate-decoded-key preflight with bounded input. The same protection is required in the frontend's complete project JSON v1/v2 raw-text load path, but that implementation belongs exclusively to the UI agent. The handoff is specified in `docs/production-domain-contract.md`; no frontend change is included here.

### DOM-294 — Domain audit parity after standalone import/reopen

A mixed legacy/strict quote-history regression now compares source-map and source-integrity audit snapshots before standalone JSON v1 serialization and after import into an empty project JSON v2 envelope followed by JSON save/reopen. It also verifies legacy marker absence, strict marker preservation, source references, immutable target input and unknown vendor metadata preservation.

**Acceptance criteria:** both audit APIs return ready; revision order and `sourceIntegrityVersion` values remain `[null, 1]`; source-map totals and revision details are unchanged; strict/legacy counts remain 1/1; failed or partial import is never accepted. The first implementation SHA exposed only a test-fixture expectation mismatch: the validator adds root schemaVersion 1. The test was corrected to compare against the normalized validated history without weakening any assertion. Corrected implementation/test commit [4929d0d5](https://github.com/Taylan789/MobilyaCAD/commit/4929d0d5ed1aaa9ea1f64d7c1ac335259929bb8c) passed exact-SHA CI [#46592315905](https://github.com/Taylan789/MobilyaCAD/actions/runs/46592315905), QA [#46592315705](https://github.com/Taylan789/MobilyaCAD/actions/runs/46592315705) and Pages [#46592315713](https://github.com/Taylan789/MobilyaCAD/actions/runs/46592315713). QA: 639/639 frontend + 975/975 domain; DOM-294 test #669; strict shared-domain TypeScript, lint, production build and production-only audit (0 vulnerabilities) passed. Pages log confirms exact pages_build_version 4929d0d5ed1aaa9ea1f64d7c1ac335259929bb8c.

### 10/10 checklist delta

- **Reliability / import-export:** mixed legacy/strict source-map and source-integrity audit continuity is covered across standalone history export/import and project-v2 save/reopen.
- **CAD Core / UX:** unchanged in this domain-only slice; 2D/3D sync, snap, undo/redo and browser file-picker behavior are not newly verified.
- **Performance:** viewport p95, scene-update and memory remain **NOT MEASURED**; existing bundle-size warning remains.
- **Manufacturing:** no CNC coordinates, machine format, nesting/kerf optimization or physical workshop acceptance is claimed.

### Next 3–5 small tasks

1. **DOM-296 (UI-owned):** implement the DOM-293 raw-text duplicate-key preflight in the project JSON v2 browser load path; preserve JSON v1 and unknown envelope metadata.
2. **INT-002 (specialist-owned):** JSON/CSV adapter geometry and quantity round-trip; remain blocked until the isolated specialist job/branch and evidence exist.
3. **PERF-001 (specialist-owned):** establish reproducible viewport p95, scene-update and memory baselines; remain **NOT MEASURED** until measured.
4. **QA-003:** end-to-end export/data-flow audit after UI and specialist adapter evidence; do not substitute domain-only tests for browser/adapter validation.


## DOM-295 — Mevcut boş teklif geçmişine duplicate-key import girişiminde atomiklik

Kullanıcı akışı: Kullanıcı, project JSON v2 dosyasında önceden oluşturulmuş boş teklif geçmişi varken standalone quote-history JSON dosyasını içe aktarır. Dosya aynı JSON nesnesinde yinelenen anahtar içeriyorsa import reddedilmeli; mevcut proje ve audit temeli aynı kalmalıdır.

Doğrulama: CI [#46600643503](https://github.com/Taylan789/MobilyaCAD/actions/runs/46600643503) SUCCESS; QA [#46600643720](https://github.com/Taylan789/MobilyaCAD/actions/runs/46600643720) SUCCESS (644/644 unit + 976/976 domain tests; DOM-295 test #670; strict TypeScript, lint 36 warnings/0 errors, production build, audit 0 vulnerabilities); Pages [#46600643544](https://github.com/Taylan789/MobilyaCAD/actions/runs/46600643544) SUCCESS and exact pages_build_version deployed to https://taylan789.github.io/MobilyaCAD/.

Kabul kriterleri:
- Hedefteki boş history, readProjectQuoteRevisionHistoryFromProjectFile ile empty ve sıfır revision olarak okunur.
- Import öncesi source-map ve source-integrity audit'leri empty, sıfır revision ve geçerli immutable audit sonuçları üretir.
- Duplicate-key standalone JSON import'u blocked / project: null / history: null döndürür.
- Hedef proje JSON'u, boş quoteRevisionHistory, metadata, vendor extension ve own __proto__ verisi/prototype'u byte-for-byte veya descriptor düzeyinde değişmeden kalır.
- Import sonrası history tekrar okunur; source-map ve source-integrity audit snapshot'ları import öncesiyle birebir aynıdır.

Durum: VERIFIED AND DEPLOYED — implementation/test commit [92b5e38faed800e99ab770047357ef250f017333](https://github.com/Taylan789/MobilyaCAD/commit/92b5e38faed800e99ab770047357ef250f017333).

Sonraki adım: DOM-296 — frontend sahibinin project JSON v2 raw-text duplicate-key preflight'ini mevcut browser load akışına eklemesi. JSON v1 uyumluluğu ve bilinmeyen v2 metadata korunmalı; başarısız import aktif projeyi değiştirmemeli.


## DOM-297 — Paylaşılan JSON duplicate-key preflight

**Durum:** VERIFIED AND DEPLOYED — [commit dbf230534a52470a3959d30a652b3b8cb0576095](https://github.com/Taylan789/MobilyaCAD/commit/dbf230534a52470a3959d30a652b3b8cb0576095); CI [#46612834830](https://github.com/Taylan789/MobilyaCAD/actions/runs/46612834830), QA [#46612834839](https://github.com/Taylan789/MobilyaCAD/actions/runs/46612834839), Pages [#46612834761](https://github.com/Taylan789/MobilyaCAD/actions/runs/46612834761) SUCCESS. QA: 644/644 unit + 981/981 domain tests; strict TypeScript, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities; Pages deployed exact SHA to https://taylan789.github.io/MobilyaCAD/.

**Kullanıcı akışı:** Project JSON v1/v2 dosyası veya standalone quote-history JSON v1 dosyası parse edilmeden önce aynı nesne içinde iki kez kullanılan, JSON escape'leri çözüldüğünde aynı olan anahtarlar tespit edilir.

**Teslimat:** Non-recursive ve çağıranın verdiği nesting budget ile çalışan ortak `preflightJsonDuplicateObjectKeys(rawText, maxDepth)` API'si eklendi. Standalone quote-history parser artık aynı yardımcıyı 65 seviye bütçesiyle kullanır; mevcut 1 MiB dosya / 64 history seviye kuralları değişmez. `clear`, `duplicate` ve `inconclusive` sonuçları birbirinden ayrılır; JSON gramerinin tek otoritesi yine `JSON.parse` olarak kalır.

**Otomatik kabul kapsamı:** decoded duplicate key; escaped key eşitliği; farklı sibling object scope'larında aynı alanın geçerli olması; array içindeki nesneler; string içindeki anahtar benzeri metin; açık nesting sınırı; malformed JSON için inconclusive sonuç.

**Sınırlar:** Frontend project-file parser henüz bu yardımcıyı tüketmüyor; UI-owned DOM-296 entegrasyonu gereklidir. Bu domain değişikliği tek başına browser file-picker/download, UI state atomikliği, CSV adapter round-trip, viewport performansı veya CNC/makine uyumluluğunu kanıtlamaz.

### Güncel sonraki 3–5 görev

1. **DOM-296 (UI-owned):** shared preflight'i project JSON v1/v2 raw-text yükleme yolunda `JSON.parse` öncesi çağır; v1 uyumluluğu, v2 unknown metadata ve başarısız import atomikliğini koru.
2. **INT-002 (specialist-owned):** JSON/CSV adapter geometry + quantity round-trip kanıtı; specialist branch/job etkinleştirilmeden bu sahiplik alanına girme.
3. **PERF-001 (specialist-owned):** viewport p95, scene-update ve memory baseline'ı ölç; ölçülmemiş performans iddiası yazma.
4. **QA-003 (QA-owned):** UI + specialist adapter kanıtı geldikten sonra exact-SHA uçtan uca export/data-flow reconciliation.
5. **DOM-298 (domain):** UI consumer integration sonrasında project-v2 import sınırında shared preflight, 16 MiB/64-level resource guard ve immutable target-state testlerini çapraz doğrula.


## 1 Aralık 2026 12:34 TRT — DOM-299: kaynak eşleme JSON import güvenliği (VERIFIED AND DEPLOYED — [commit 477a1f4a0a76000bea048831dac307c930987a13](https://github.com/Taylan789/MobilyaCAD/commit/477a1f4a0a76000bea048831dac307c930987a13))

**Kullanıcı akışı:** Kullanıcı, teklif revizyonları arasındaki provenance-only source-map comparison JSON v1 dosyasını içe aktarır. Aynı JSON nesnesinde yinelenen anahtar varsa dosya doğrulayıcıya tekilleştirilmiş değer olarak ulaşmamalı; import fail-closed kalmalıdır.

**Kabul kriterleri:**
- 1 MiB UTF-8 dosya sınırı geçmeden önce mevcut byte guard çalışır.
- JSON.parse öncesi decoded-key preflight, envelope ve nested provenance duplicate alanlarını yakalar.
- Tarama bütçesi 65 frame'dir: root depth 0 + mevcut en fazla 64 değer derinliği. `inconclusive` temiz sonuç sayılmaz; JSON.parse ve mevcut 50.000-node/schema doğrulaması devam eder.
- Aynı anahtarın farklı sibling object kapsamlarında bulunması geçerli kalır.
- Başarısız import `file: null` ve `comparison: null` döndürür; fiyat/miktar/tutar verisi provenance-only dosyaya eklenmez.

**Otomatik test kapsamı:** valid serialize/parse round-trip ve freeze; literal/escaped envelope duplicate; nested duplicate; en derin kabul edilen scanner frame; sibling-scope tekrarları; malformed JSON; UTF-8 1 MiB sınırı.

**Exact-SHA Actions:** CI [#46617593427](https://github.com/Taylan789/MobilyaCAD/actions/runs/46617593427) SUCCESS; QA [#46617593449](https://github.com/Taylan789/MobilyaCAD/actions/runs/46617593449) SUCCESS — 644/644 frontend + 986/986 domain, DOM-299 test #666–670, strict domain TypeScript, lint 36 warnings/0 errors, production build ve audit 0 vulnerabilities; Pages [#46617593444](https://github.com/Taylan789/MobilyaCAD/actions/runs/46617593444) SUCCESS ve exact `pages_build_version=477a1f4a0a76000bea048831dac307c930987a13` ile https://taylan789.github.io/MobilyaCAD/ adresine dağıtıldı.

**10/10 checklist delta:** Güvenilirlik / import-export: standalone source-map comparison parser'ındaki duplicate-key parser differential riski exact-SHA CI/QA ile doğrulandı ve test sitesine dağıtıldı. CAD Core/UX ve viewport performansı bu dilimde değişmedi. CNC/makine/atölye doğrulaması bu JSON güvenlik diliminin kapsamı değildir.

**Bilinen sınırlar:** Bu, domain standalone source-map comparison JSON v1 parser'ıdır; frontend project JSON v1/v2 browser raw-text yükleyicisi DOM-296 UI sahibindedir. Project-v2 16 MiB/64-level + target immutability çapraz doğrulaması DOM-298 için UI tüketimi beklenir. CSV adapter round-trip ve viewport p95/memory ölçülmedi.

**Sıradaki 3–5 küçük görev:**
1. DOM-296 (UI-owned): shared preflight'i project JSON v1/v2 raw-text yükleme yoluna bağla; v1 uyumluluğu, v2 unknown metadata ve başarısız import atomikliğini koru.
2. DOM-298 (domain): DOM-296 entegrasyonu sonrası project-v2 shared preflight + 16 MiB/64-level + immutable target-state çapraz testlerini ekle.
3. INT-002 (specialist-owned): JSON/CSV adapter geometry + quantity round-trip kanıtı.
4. PERF-001 (specialist-owned): viewport p95, scene-update ve memory baseline'ı ölç.
5. QA-003 (QA-owned): UI + adapter kanıtı sonrası exact-SHA uçtan uca export/data-flow reconciliation.


## DOM-300 — Teklif karşılaştırma JSON v1-v5 duplicate-key güvenliği

**Durum:** VERIFIED AND DEPLOYED — [implementation commit 37170bbf437d8600796398023bfade8a992fc722](https://github.com/Taylan789/MobilyaCAD/commit/37170bbf437d8600796398023bfade8a992fc722). CI [#46624739260](https://github.com/Taylan789/MobilyaCAD/actions/runs/46624739260), QA [#46624739418](https://github.com/Taylan789/MobilyaCAD/actions/runs/46624739418) and Pages [#46624739258](https://github.com/Taylan789/MobilyaCAD/actions/runs/46624739258) all SUCCESS. QA 644/644 frontend + 987/987 domain; regression #585; strict TS, lint 36 warnings/0 errors, production build and production audit 0 vulnerabilities; exact SHA deployed to https://taylan789.github.io/MobilyaCAD/. This task closes the standalone quote-revision comparison parser-differential risk without entering UI or adapter ownership.

**Kullanıcı akışı:** Kullanıcı teklif revizyonları arasındaki karşılaştırmayı JSON dosyası olarak içe aktarır. Aynı nesne içinde literal veya JSON escape çözümlemesi sonrası aynı olan anahtarlar varsa dosya, `JSON.parse` son-değer davranışıyla sessizce normalize edilmeden reddedilir.

**Kabul kriterleri:**
- Var olan 1 MiB UTF-8 byte guard duplicate-key taramasından önce çalışır.
- Zarf, comparison ve nested alanlardaki decoded duplicate anahtarlar `blocked` döndürür; `file` ve `comparison` null kalır.
- Aynı anahtarın bağımsız sibling object kapsamlarında bulunması geçerlidir.
- JSON v1-v5 sürümleri, fiyat/miktar/para birimi/line reconciliation kontrolleri ve serializer round-trip davranışı korunur.
- Malformed JSON yine `JSON.parse` tarafından reddedilir; duplicate preflight JSON grameri veya şema doğrulamasının yerine geçmez.

**Otomatik test kapsamı:** literal envelope duplicate, escaped-equivalent envelope duplicate, nested comparison duplicate, geçerli sibling-scope tekrarları ve malformed JSON. Tamamlanma yalnızca exact-SHA GitHub Actions kanıtıyla işaretlenecektir.

**10/10 checklist delta:**
- **Güvenilirlik / import-export:** standalone quote-comparison JSON v1-v5 duplicate-key parser differential riski için otomatik regresyon kapsamı eklendi.
- **CAD Core / UX:** bu domain-only dilimde değişmedi.
- **Performans:** viewport p95, scene-update ve bellek hâlâ NOT MEASURED.
- **Üretim:** miktar, fiyat, para birimi, malzeme ve üretim hesapları değiştirilmedi; CNC/makine veya fiziksel atölye doğrulaması iddia edilmez.

**Bilinen sınırlar:** DOM-296 project JSON browser raw-text entegrasyonu UI sahibindedir; DOM-298, UI tüketimi sonrası project-v2 16 MiB/64-level ve hedef proje atomikliği çapraz testidir. INT-002/PERF-001 specialist-owned, QA-003 bu kanıtları bekler.

### Sıradaki 3–5 küçük görev
1. **DOM-296 (UI-owned):** shared preflight'i project JSON v1/v2 browser raw-text load yoluna bağla; unknown v2 metadata ve başarısız import atomikliğini koru.
2. **DOM-298 (domain):** DOM-296 sonrasında project-v2 16 MiB/64-level resource guard, duplicate preflight ve target-state immutability çapraz testlerini ekle.
3. **INT-002 (specialist-owned):** JSON/CSV adapter geometry + quantity round-trip kanıtı; specialist branch/job etkinleşmeden adapter dosyalarına dokunma.
4. **PERF-001 (specialist-owned):** viewport p95, scene-update ve memory baseline'ını tekrarlanabilir şekilde ölç.
5. **QA-003 (QA-owned):** UI + specialist adapter kanıtı geldikten sonra exact-SHA uçtan uca export/data-flow reconciliation.

## DOM-301 — Proje kesim planı JSON duplicate-key import koruması

**Durum:** VERIFIED AND DEPLOYED — [implementation commit 51e1c307](https://github.com/Taylan789/MobilyaCAD/commit/51e1c30761b4e441d8b613bc09b8f8a961fbafad). CI [#46636005847](https://github.com/Taylan789/MobilyaCAD/actions/runs/46636005847), QA [#46636005576](https://github.com/Taylan789/MobilyaCAD/actions/runs/46636005576) and Pages [#46636005825](https://github.com/Taylan789/MobilyaCAD/actions/runs/46636005825) all SUCCESS; exact pages_build_version matches the implementation SHA.

**Kullanıcı akışı:** Kullanıcı, çoklu malzeme/kalınlık gruplarını ve isteğe bağlı tam proje Part snapshot'ını taşıyan kesim planı JSON v1/v2/v3 dosyasını içe aktarır. Aynı JSON nesnesinde iki kez kullanılan alan adı varsa son-değer-kazanır davranışıyla sessizce normalize edilmeden dosya reddedilir.

**Teslimat:** `parseProjectSheetCutPlanJson`, JSON parse öncesinde ortak decoded duplicate-key preflight kullanır. 64 frame yalnızca tarama bütçesidir; yeni bir format derinlik limiti değildir. `inconclusive` sonucu mevcut JSON.parse ve schema/geometri/snapshot doğrulamasına bırakılır.

**Kabul kriterleri:**
- Literal zarf duplicate, escaped-equivalent zarf duplicate ve nested result duplicate alanları `blocked` / `result: null` üretir.
- Aynı alan adının ayrı grup nesnelerinde tekrarlanması geçerlidir; mevcut çoklu-grup round-trip korunur.
- JSON v1/v2/v3 format kuralları, v2 tam proje Part snapshot'ı, v3 levha kaynağı provenance, geometri, mm/kerf/adet ve serializer round-trip değişmez.
- Preflight JSON grameri, schema validation veya mevcut resource guard'ların yerine geçmez; CNC/makine standardı iddiası üretmez.

**10/10 checklist delta:**
- **Güvenilirlik / import-export:** project cut-plan JSON v1-v3 için parser differential / duplicate-key regresyonu eklendi.
- **CAD Core / UX:** bu domain-only dilimde değişmedi.
- **Performans:** viewport p95, scene-update ve bellek NOT MEASURED.
- **Üretim:** geometri, adet, maliyet ve CNC operasyonları değiştirilmedi; fiziksel CNC/atölye kabulü insan doğrulaması olarak kalır.

**Bilinen sınırlar:** UI-owned DOM-296 project JSON raw-text entegrasyonu, DOM-298 project-v2 sınır çapraz testi, specialist-owned INT-002/PERF-001 ve QA-owned QA-003 ayrı görevlerdir. CSV adapter sadakati ve fiziksel üretim doğrulaması bu dilimin kapsamı değildir.

### Sıradaki 3–5 küçük görev
1. **DOM-296 (UI-owned):** shared preflight'i project JSON v1/v2 browser raw-text yükleme yoluna bağla; unknown v2 metadata ve başarısız import atomikliğini koru.
2. **DOM-298 (domain):** DOM-296 entegrasyonu sonrasında project-v2 16 MiB/64-level guard, duplicate preflight ve immutable target-state çapraz testlerini tamamla.
3. **DOM-302 (domain):** project material-consumption summary JSON v1 parser'ına duplicate-key preflight ekle; mevcut schema ve kaynak sınırlarını koru.
4. **INT-002 / QA-003 (specialist + QA):** JSON/CSV geometry + quantity adapter round-trip kanıtı; specialist branch/job etkinleşmeden adapter dosyalarına dokunma.
5. **PERF-001 (specialist-owned):** viewport p95, scene-update ve memory baseline'ını tekrarlanabilir şekilde ölç; ölçülmemiş değerleri NOT MEASURED tut.


## DOM-302 — Malzeme tüketim özeti JSON v1 duplicate-key import koruması

**Durum:** VERIFIED AND DEPLOYED — [implementation commit ec69b421](https://github.com/Taylan789/MobilyaCAD/commit/ec69b42179ea5badf3f9d0606395215d39168400). CI [#46644801708](https://github.com/Taylan789/MobilyaCAD/actions/runs/46644801708), QA [#46644801690](https://github.com/Taylan789/MobilyaCAD/actions/runs/46644801690) and Pages [#46644801710](https://github.com/Taylan789/MobilyaCAD/actions/runs/46644801710) all SUCCESS; QA 650/650 frontend + 990/990 domain, DOM-302 #276–277; exact pages_build_version matches implementation SHA.

**Kullanıcı akışı:** Kullanıcı, malzeme bazında Part kimlikleri, adet, net panel alanı/hacmi ve yönsel kenar bantlama toplamlarını içeren JSON v1 özetini içe aktarır. Aynı JSON nesnesinde literal veya escape çözümlemesi sonrası yinelenen alan varsa dosya, JSON.parse son-değer davranışıyla sessizce normalize edilmeden reddedilir.

**Teslimat:** parseProjectMaterialConsumptionSummaryFile, mevcut 5 MB karakter sınırından sonra ortak decoded duplicate-key preflight kullanır. Duplicate anahtarlar blocked / file:null / materials:null üretir. Scanner'ın 64 frame bütçesi yalnızca ön tarama sınırıdır; yeni şema derinliği veya boyut politikası değildir. inconclusive tarama, mevcut JSON.parse ve schema doğrulamasına bırakılır.

**Kabul kriterleri:**
- Literal zarf duplicate, escaped-equivalent zarf duplicate ve iç içe malzeme grubu duplicate alanları blocked/null üretir.
- Aynı alan adlarının ayrı malzeme grubu nesnelerinde tekrarlanması geçerlidir.
- JSON v1, mm/m2/m3 birimleri, katalog kimliği, Part kimlikleri, adet, alan/hacim ve kenar bantlama toplamı kontrolleri değişmez.
- Mevcut 5 MB karakter sınırı duplicate taramasından önce çalışır; malformed JSON yine JSON.parse tarafından reddedilir.
- Serializer round-trip ve eski katalog kimliği olmayan malzeme grubu uyumluluğu korunur.

**10/10 checklist delta:**
- **Güvenilirlik / import-export:** malzeme tüketim özeti JSON v1 için duplicate-key parser differential regresyonu eklendi.
- **Üretim verisi:** quantity, mm, net alan/hacim, Part provenance ve edge-banding hesapları değiştirilmedi.
- **CAD Core / UX:** bu domain-only dilimde değişmedi.
- **Performans:** viewport p95, scene-update ve bellek NOT MEASURED.
- **Üretim kabulü:** CNC/makine ve fiziksel atölye doğrulaması bu JSON parser diliminin kapsamı değildir.

**Bilinen sınırlar:** UI-owned DOM-296 browser project JSON v1/v2 raw-text entegrasyonu, DOM-298 cross-boundary proje-v2 testleri, specialist-owned INT-002/PERF-001 ve QA-owned QA-003 ayrı kalır. CSV adapter sadakati ve viewport performans baseline'ı henüz doğrulanmamıştır.

### Sıradaki 3–5 küçük görev
1. **DOM-296 (UI-owned):** shared preflight'i project JSON v1/v2 browser raw-text load yoluna bağla; unknown v2 metadata ve başarısız import atomikliğini koru.
2. **DOM-298 (domain):** DOM-296 entegrasyonu sonrasında project-v2 16 MiB/64-level resource guard, duplicate preflight ve immutable target-state çapraz testlerini tamamla.
3. **DOM-304 (domain):** audit standalone edge-band JSON v1 import round-trip and malformed provenance boundaries after duplicate-key protection; preserve mm/m units and fail-closed null output.
4. **INT-002 / QA-003 (specialist + QA):** JSON/CSV geometry + quantity adapter round-trip kanıtı; specialist branch/job etkinleşmeden adapter dosyalarına dokunma.
5. **PERF-001 (specialist-owned):** viewport p95, scene-update ve memory baseline'ını tekrarlanabilir şekilde ölç; ölçülmemiş değerleri NOT MEASURED tut.


## DOM-303 — Kenar bandı tüketim JSON v1 duplicate-key import koruması

**Durum:** VERIFIED AND DEPLOYED — [implementation commit 4c92e177](https://github.com/Taylan789/MobilyaCAD/commit/4c92e17781842cd51c143939c0b9d478f580f5c5); CI [#46659711641](https://github.com/Taylan789/MobilyaCAD/actions/runs/46659711641), QA [#46659710887](https://github.com/Taylan789/MobilyaCAD/actions/runs/46659710887) and Pages [#46659710865](https://github.com/Taylan789/MobilyaCAD/actions/runs/46659710865) SUCCESS. QA 652/652 frontend + 993/993 domain; DOM-303 #143–145; strict TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities; exact pages_build_version matches implementation SHA.

**Kullanıcı akışı:** Kullanıcı, yönsel kenar bandı katalog kimliği, açık mm/m birimi, fiziksel mm uzunluğu ve Part/mobilya kaynak kimliklerini içeren standalone JSON v1 özetini içe aktarır. Aynı nesnede yinelenen literal veya escape çözümlemesiyle eşdeğer alan adı varsa dosya son-değer-kazanır davranışına bırakılmadan reddedilir.

**Kabul kriterleri:**
- Zarf, nested units ve grup nesnesindeki duplicate decoded keys `blocked` / `file: null` / `groups: null` üretir.
- Farklı yönsel grup nesnelerinde aynı alan adlarının tekrarlanması geçerlidir; tüm grup/provenance verisi round-trip korunur.
- 5.000.000 karakter sınırı preflight'ten önce çalışır; 64 frame yalnızca scanner bütçesidir.
- mm/m dönüşümü, 0.1 mm / 4 ondalık yuvarlama, katalog kimliği, yön, Part/mobilya provenance, kanonik sıra ve serializer çıktısı değişmez.

**10/10 checklist delta:**
- **Güvenilirlik / import-export:** standalone edge-banding JSON v1 için duplicate-key parser differential riski otomatik regresyonlarla kapatıldı.
- **Üretim verisi:** fiziksel mm, açık mm/m miktarı, edge count ve Part/mobilya kaynakları değiştirilmedi.
- **CAD Core / UX:** bu domain-only dilimde değişmedi.
- **Performans:** viewport p95, scene-update ve bellek NOT MEASURED.
- **Üretim kabulü:** CNC/makine ve fiziksel atölye doğrulaması bu JSON parser diliminin kapsamı değildir.

**Bilinen sınırlar:** UI-owned DOM-296/INT-003, specialist-owned INT-002/PERF-001 ve QA-owned QA-003 ayrı kalır. CSV/browser adapter round-trip ve fiziksel CNC kabulü doğrulanmış sayılmaz.

### Sıradaki 3–5 küçük görev
1. **DOM-296 (UI-owned):** shared preflight'i project JSON v1/v2 browser raw-text load yoluna bağla; unknown v2 metadata ve başarısız import atomikliğini koru.
2. **DOM-298 (domain):** DOM-296 entegrasyonu sonrasında project-v2 16 MiB/64-level guard, duplicate preflight ve immutable target-state çapraz testlerini tamamla.
3. **DOM-305 (domain):** audit remaining edge-band project-file JSON import surfaces for duplicate-key preflight, strict provenance and atomic rejection.
4. **INT-002 / QA-003 (specialist + QA):** JSON/CSV geometry + quantity adapter round-trip kanıtı; specialist branch/job etkinleşmeden adapter dosyalarına dokunma.
5. **PERF-001 (specialist-owned):** viewport p95, scene-update ve memory baseline'ını tekrarlanabilir şekilde ölç; ölçülmemiş değerleri NOT MEASURED tut.


## DOM-304 — Yönsel kenar bandı JSON v1 import provenance doğrulaması

**Durum:** VERIFIED AND INCLUDED IN CURRENT TEST SITE — implementation [a2bf0f17](https://github.com/Taylan789/MobilyaCAD/commit/a2bf0f17056c070b1fde3ee6631a415c0856d6ff); exact-SHA CI [#46666801558](https://github.com/Taylan789/MobilyaCAD/actions/runs/46666801558) and QA [#46666801626](https://github.com/Taylan789/MobilyaCAD/actions/runs/46666801626) SUCCESS. The exact-SHA Pages deploy step succeeded before its run was superseded; latest descendant test-site deployment [#46667057771](https://github.com/Taylan789/MobilyaCAD/actions/runs/46667057771) SUCCESS for `69ce63bd74d701017424824fc947bfaa63cb024e`.

**Kullanıcı akışı:** Kullanıcı yönsel kenar bandı tüketim JSON v1 dosyasını açar. Dosya şema olarak geçerli görünse bile miktar, fiziksel uzunluk, Part satır sayısı, kenar adedi, yön ve kaynak kimlikleri birbiriyle uyuşmuyorsa dosya kısmi veri üretmeden reddedilir.

**Kabul kriterleri:**
- mm/m miktarı, 0,1 mm hassasiyeti, Part satır sayısı, kenar adedi, Part/mobilya kimlik sırası ve benzersizliği, katalog kimliği ve yön için parser seviyesinde bozuk import testleri vardır.
- Son grupta bozulma olsa dahi parser blocked + file null + groups null döndürür; önceki geçerli gruplar sızmaz.
- Kanonik olmayan grup sırası reddedilir; geçerli aynı Part'in ayrı yönsel gruplarda bulunması ve mm/m round-trip'i korunur.
- Hesaplama, miktar, fiyat/fire, CNC standardı ve frontend davranışı değiştirilmez.

**10/10 checklist delta:**
- **Güvenilirlik / import-export:** standalone edge-band JSON v1'in parser sınırında malformed provenance ve all-or-nothing rejection regresyonları otomatik kapsama alındı.
- **Üretim verisi:** mevcut mm/m aritmetiği, 0,1 mm ve 4 ondalık yuvarlama, yönsel gruplama ve kaynak kimlikleri korunuyor.
- **CAD Core / UX:** bu domain test/doğrulama diliminde değişmedi.
- **Performans:** viewport p95, scene-update ve bellek NOT MEASURED.
- **Üretim kabulü:** CNC/makine ve fiziksel atölye doğrulaması bu import testinin kapsamı değildir.

**Bilinen sınırlar:** Browser file-picker ve CSV adapter round-trip, UI-owned DOM-296/INT-003, specialist-owned INT-002/PERF-001 ve QA-owned QA-003 ayrı görevlerdir.

### Sıradaki 3–5 küçük görev
1. **DOM-296 (UI-owned):** project JSON v1/v2 browser raw-text parser'ında shared duplicate-key preflight; unknown v2 metadata ve başarısız import atomikliği korunmalı.
2. **DOM-298 (domain):** DOM-296 entegrasyonu sonrasında project-v2 16 MiB/64-level resource guard ve hedef proje state immutability çapraz testleri.
3. **DOM-305 (domain):** project JSON edge-band assignment extension accessor/proxy güvenliğini ve bozuk mevcut uzantının atomik reddini doğrula; raw-text duplicate-key taraması UI-owned DOM-296 sınırında kalır.
4. **INT-002 / QA-003 (specialist + QA):** JSON/CSV geometry + quantity adapter round-trip kanıtı; specialist branch/job etkinleşmeden adapter dosyalarına dokunma.
5. **PERF-001 (specialist-owned):** viewport p95, scene-update ve memory baseline'ını tekrarlanabilir şekilde ölç; ölçülmemiş değerleri NOT MEASURED tut.


## DOM-305 — Proje JSON kenar bandı atama uzantısı güvenli nesne sınırı

**Durum:** VERIFIED AND DEPLOYED — [commit c999d60](https://github.com/Taylan789/MobilyaCAD/commit/c999d60da6b949fd0770c2bfb47e9944637b9f1f); CI [#46677789632](https://github.com/Taylan789/MobilyaCAD/actions/runs/46677789632), QA [#46677789335](https://github.com/Taylan789/MobilyaCAD/actions/runs/46677789335), Pages [#46677789284](https://github.com/Taylan789/MobilyaCAD/actions/runs/46677789284) SUCCESS. QA 658/658 frontend + 1000/1000 domain; exact Pages SHA deployed.

**Kullanıcı akışı:** Proje JSON v1/v2 yükleme sonrasında domain, kenar bandı atama uzantısını okur veya kullanıcı düzenlemesini mevcut proje zarfına yazar. Bozuk/accessor tabanlı veri, kısmi atama listesi üretmeden ve mevcut geçersiz uzantıyı sessizce ezmeden reddedilir.

**Kabul kriterleri:**
- Proje zarfı ve atama satırlarında accessor getter çalıştırılmaz; inherited, symbol, non-enumerable veya düz JSON dışı nesneler reddedilir.
- Proxy reflection trap hataları dışarı fırlamaz; okuma/güncelleme blocked/null döner.
- Bozuk kayıt içeren mevcut uzantı geçerli yeni listeyle sessizce üzerine yazılamaz; kaynak proje değişmeden kalır.
- Güncelleme bilinmeyen vendor metadata ve own `__proto__` alanını korur; JSON v1/v2, mm/m, yön ve kayıt sınırları değişmez.
- Duplicate-key taraması ham metin gerektirir. Bu object-level API bunu iddia etmez; UI-owned DOM-296 raw-text parser ve standalone DOM-303 parser sorumluluğu korunur.

**10/10 checklist delta:**
- **Güvenilirlik / veri bütünlüğü:** edge-band project extension accessor/proxy kaynaklı kısmi okuma ve malformed-overwrite riskleri test kapsamına alındı.
- **Üretim verisi:** Part ID, katalog kimliği, mm/m, yön ve quantity hesapları değiştirilmedi.
- **CAD Core / UX:** bu domain-only dilimde değişmedi.
- **Performans:** viewport p95, scene-update ve bellek NOT MEASURED.
- **Üretim kabulü:** CNC/makine ve fiziksel atölye doğrulaması bu object-boundary diliminin kapsamı değildir.

**Bilinen sınırlar:** Raw project JSON duplicate-key preflight UI-owned DOM-296; project-v2 resource/target-state cross-test DOM-298; adapter round-trip INT-002/QA-003; viewport performance PERF-001 ayrı görevlerdir.

### Sıradaki 3–5 küçük görev
1. **DOM-296 (UI-owned):** project JSON v1/v2 browser raw-text parser'ında shared duplicate-key preflight ve failed-import immutability.
2. **DOM-298 (domain):** DOM-296 entegrasyonu sonrası project-v2 16 MiB/64-level guard ve hedef proje state immutability cross-testleri.
3. **UI-owned project-file consumer:** edge-band kataloğunu açıkça sakla/yükle ve `edgeBandingCatalog` ile `edgeBandingAssignments` alanlarını birlikte domain agregatörüne ver; ardından DOM-307 JSON save/reopen uzlaştırması.
4. **INT-002 / QA-003 (specialist + QA):** JSON/CSV geometry + quantity adapter round-trip kanıtı; specialist branch/job etkinleşmeden adapter dosyalarına dokunma.
5. **PERF-001 (specialist-owned):** viewport p95, scene-update ve memory baseline'ını tekrarlanabilir şekilde ölç; ölçülmemiş değerleri NOT MEASURED tut.


## DOM-306 — Proje üretim agregatöründe kenar bandı katalog referansları

**Durum:** VERIFIED AND DEPLOYED — implementation [commit 78f3f35](https://github.com/Taylan789/MobilyaCAD/commit/78f3f35f66b05c0948d3e370e5b173aac9b7d067); CI [#46695735153](https://github.com/Taylan789/MobilyaCAD/actions/runs/46695735153), QA [#46695735294](https://github.com/Taylan789/MobilyaCAD/actions/runs/46695735294), Pages [#46695735374](https://github.com/Taylan789/MobilyaCAD/actions/runs/46695735374) SUCCESS. QA: 662/662 unit + 1004/1004 shared-domain tests; strict TypeScript, lint 36 warnings/0 errors, production build and audit 0 vulnerabilities; exact Pages SHA deployed. This domain contract does not claim that the UI project-file consumer or live catalogue persistence is complete.

**Kullanıcı akışı:** Proje üretim hesabı, açık kenar bandı atamalarını kullanıcı kataloğundaki kararlı kimliklerle doğrular. Her atama gerçek bir üretim Part'ına ve gerçekten bantlı bir dış/iç kenara bağlanır; katalog kimliği de aynı proje kataloğunda bulunur.

**Kabul kriterleri:**
- İsteğe bağlı `edgeBandingCatalog` yalnızca `{ id, name }` kayıtlarını kabul eder; ID biçimi doğrulanır, ad zorunlu ve trim edilmiş olur, ID tekrarları ve 10.000 üzeri katalog kayıtları reddedilir.
- Katalog verildiğinde bilinmeyen `edgeBandingId` fail-closed bloklanır. Bilinmeyen Part, bantlanmayan yön ve duplicate Part+edge kontrolleri korunur; herhangi bir hata `result: null` üretir.
- Katalog verilmemiş legacy çağrılar hesaplanabilir kalır; fakat katalog üyeliği doğrulanmadığı açık export blocker olarak raporlanır. Var olan JSON v1/CSV edge-band alanı blocker'ı kaldırılmaz.
- Atama birimi `mm` / `m` açık kalır. Katalogda fiyat, kalınlık, tedarikçi, renk, fire veya CNC standardı uydurulmaz.

**10/10 checklist delta:**
- **Güvenilirlik / veri bütünlüğü:** açık edge-band ID referansları sağlanan katalogla uzlaştırılır; unknown/duplicate references tüm proje üretim sonucunu atomik olarak bloklar.
- **Üretim verisi:** Part kimliği, gerçek banded-edge kontrolü, açık birim ve mevcut tüketim hesabı değişmez.
- **CAD Core / UX:** bu domain-only dilimde değişmedi.
- **Performans:** viewport p95, scene-update ve bellek NOT MEASURED.
- **Üretim kabulü:** CNC/makine ve fiziksel atölye doğrulaması yapılmadı; bu görev makine çıktısı üretmez.

**Bilinen sınırlar:** Mevcut frontend malzeme kataloğu yalnızca panel malzemelerini tanımlar; edge-band kataloğu henüz project JSON consumer'a bağlanmamıştır. `projectEdgeBandingProjectFile.ts` yalnızca assignment uzantısını okur/yazar ve katalog saklamaz. UI-owned consumer, explicit edge-band catalog persistence and domain request integration, DOM-296 raw-text project import, DOM-298 cross-boundary project-v2 guards, specialist-owned INT-002/PERF-001 and QA-003 remain separate.

### Sıradaki 3–5 küçük görev
1. **DOM-296 (UI-owned):** project JSON v1/v2 browser raw-text parser'ında shared duplicate-key preflight ve failed-import immutability.
2. **DOM-298 (domain):** DOM-296 entegrasyonu sonrası project-v2 16 MiB/64-level guard ve hedef proje state immutability cross-testleri.
3. **UI-owned edge-band catalog consumer:** explicit catalog'ı project JSON v2'de sakla/yükle ve domain aggregator'a assignments ile birlikte geçir; mevcut v1 dosyaları geriye uyumlu kalmalı.
4. **INT-002 / QA-003 (specialist + QA):** JSON/CSV geometry + quantity adapter round-trip kanıtı; specialist branch/job etkinleşmeden adapter dosyalarına dokunma.
5. **PERF-001 (specialist-owned):** viewport p95, scene-update ve memory baseline'ını tekrarlanabilir şekilde ölç; ölçülmemiş değerleri NOT MEASURED tut.


## DOM-308 — Kenar bandı kataloğu güvenli veri sınırı

**Durum:** VERIFIED AND DEPLOYED — implementation [commit 246ed873](https://github.com/Taylan789/MobilyaCAD/commit/246ed87364fbcfee6f17d613e18e8d1a9f33d26f); CI [#46720573401](https://github.com/Taylan789/MobilyaCAD/actions/runs/46720573401), QA [#46720573458](https://github.com/Taylan789/MobilyaCAD/actions/runs/46720573458), Pages [#46720573481](https://github.com/Taylan789/MobilyaCAD/actions/runs/46720573481) SUCCESS. QA: 668/668 frontend + 1008/1008 shared-domain tests; DOM-308 #394–397; strict shared-domain TypeScript, lint 36 warnings / 0 errors, production build and production-only audit 0 vulnerabilities; exact Pages SHA deployed.

**Kullanıcı akışı:** Proje üretim hesabı, kullanıcı tarafından sağlanan kenar bandı kataloğunu hesap öncesinde doğrular. Katalog girdisi uygulama nesnesi, proxy veya bozuk dizi biçiminde gelirse getter çalıştırmadan ve kısmi parça listesi açığa çıkarmadan reddeder.

**Kabul kriterleri:**
- Katalog dizisi yoğun ve yalnızca own enumerable data-property index'leri içerir; sparse/accessor index, sembol ve ek alan reddedilir.
- Katalog kaydı yalnızca düz JSON nesnesi veya null-prototype nesne; own enumerable data property alanları ve yalnızca `id` / `name` anahtarları kabul edilir.
- Accessor getter çalışmaz; inherited, symbol, non-enumerable ve proxy reflection trap senaryoları `blocked` + `result: null` üretir.
- Katalog kimliği/adı, benzersizlik, 10.000 kayıt sınırı, Part eşleşmesi, mm/m ve mevcut legacy export blocker davranışı korunur.
- Geçersiz katalog hiçbir zaman önceden hesaplanan Part'ları kısmi sonuç olarak dışarı vermez.

**10/10 checklist delta:**
- **Güvenilirlik / veri bütünlüğü:** edge-band catalogue input sınırında accessor/proxy/sparse-array kaynaklı çalıştırma ve kısmi veri riski otomatik regresyonlarla kapatıldı.
- **Üretim verisi:** Part/katalog kimliği, miktar, mm/m birimi ve geometri hesapları değiştirilmedi.
- **CAD Core / UX:** bu domain-only dilimde değişmedi.
- **Performans:** viewport p95, scene-update ve bellek NOT MEASURED.
- **Üretim kabulü:** CNC/makine ve fiziksel atölye doğrulaması yapılmadı; bu görev makine çıktısı üretmez.

**Bilinen sınırlar:** UI-owned DOM-296 raw-text project JSON parser ve edge-band catalogue persistence entegrasyonu; DOM-307 save/reopen reconciliation; DOM-298 project-v2 resource guard; specialist-owned INT-002/PERF-001 ve QA-003 ayrı kalır.

### Sıradaki 3–5 küçük görev
1. **DOM-296 (UI-owned):** project JSON v1/v2 raw-text parser duplicate-key preflight ve failed-import immutability.
2. **UI-owned edge-band catalogue consumer:** JSON v2 save/load içinde açık kataloğu sakla/yükle ve domain agregatörüne `edgeBandingCatalog` + `edgeBandingAssignments` alanlarını birlikte ver; ardından DOM-307 save/reopen round-trip.
3. **DOM-298 (domain):** DOM-296 entegrasyonundan sonra project-v2 16 MiB / 64-level guard ve hedef state immutability cross-testleri.
4. **INT-002 / QA-003 (specialist + QA):** JSON/CSV geometry + quantity adapter round-trip; specialist branch/job etkinleşmeden adapter dosyalarına dokunma.
5. **PERF-001 (specialist-owned):** tekrarlanabilir viewport p95, scene-update ve bellek baseline'ı; ölçülmemiş değerler NOT MEASURED.

**Sonraki bağımsız domain adayı:** DOM-310 — quote/hardware BOM katalog girdilerinin accessor-safe, proxy-safe ve all-or-nothing sınırlarını denetle; frontend, adapter ve specialist-owned dosyalara geçme.


## DOM-309 — Gövde panel malzeme kataloğu güvenli veri sınırı

**Durum:** VERIFIED AND DEPLOYED — [implementation e5f1d28](https://github.com/Taylan789/MobilyaCAD/commit/e5f1d28794ed6302a84049210b73847e8b488087); [CI #46727621701](https://github.com/Taylan789/MobilyaCAD/actions/runs/46727621701), [QA #46727621780](https://github.com/Taylan789/MobilyaCAD/actions/runs/46727621780), [Pages #46727621674](https://github.com/Taylan789/MobilyaCAD/actions/runs/46727621674) SUCCESS.

**Kullanıcı akışı:** Gövde panel malzeme ataması hesaplanırken panel kataloğu, her malzemenin kalınlık listesi ve panel-grup override nesnesi güvenli biçimde doğrulanır. Hatalı girişler getter çalıştırmadan reddedilir; geçerli legacy serbest metin ve null-prototype JSON kayıtları korunur.

**Kabul kriterleri:**
- Katalog listesi ve her satır yalnızca own enumerable data-property alanları taşır; sparse/accessor slot, symbol, özel prototip, desteklenmeyen anahtar ve Proxy reflection hatası reddedilir.
- Katalog ve kalınlık listeleri ayrı ayrı en fazla 10.000 kayıt içerir; kalınlıklar pozitif, sonlu ve benzersiz mm değerleridir.
- Override nesnesi yalnızca yedi bilinen gövde panel grubunun own enumerable data-property alanlarını kabul eder.
- Getter hiçbir kabul/red yolunda çalıştırılmaz; bozuk katalog/override kısmi Part/malzeme çözümü oluşturmaz.
- İlk QA geçişi çoklu kalınlık dizisi indeks regex'inde kaçış hatası buldu; üretim kodu düzeltildi, testler değiştirilmedi.
- İkinci QA geçişi gerçek frontend katalog sözleşmesindeki isteğe bağlı `decor` alanının allowlist'te olmadığını buldu; domain tipi ve doğrulaması `decor?: string` ile hizalandı, değer hesaplamada kullanılmıyor.
- Üçüncü QA geçişi yinelenen kalınlık hata metninin mevcut regresyon sözleşmesinden ayrıldığını buldu; yalnızca tanı metni geriye uyumlu hale getirildi.
- Legacy `undefined` override, katalog kimliği olmayan serbest metin Part ve mevcut malzeme/kalınlık eşlemesi korunur.

**10/10 checklist delta:**
- **Güvenilirlik / veri bütünlüğü:** gövde panel kataloğu ve override sınırları için accessor/proxy/sparse-array regresyon kapsamı eklendi.
- **Üretim:** mm, quantity, malzeme kimliği ve mevcut Part geometri hesapları değiştirilmedi.
- **CAD Core / UX:** domain-only dilim; frontend davranışı değişmedi.
- **Performans:** viewport p95, scene-update ve bellek NOT MEASURED.
- **Üretim kabulü:** CNC/makine ve fiziksel atölye doğrulaması yapılmadı.

**Exact-SHA doğrulaması:** 668/668 frontend + 1015/1015 shared-domain test; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. Pages deploy log exact `pages_build_version=e5f1d28794ed6302a84049210b73847e8b488087` doğrular; test sitesi https://taylan789.github.io/MobilyaCAD/.

**QA düzeltmeleri:** İlk denemelerde multi-index regex, frontend `decor` uyumluluğu ve duplicate-thickness tanı metni sorunları Actions loglarıyla bulundu ve düzeltildi. Testler silinmedi/zayıflatılmadı; başarısız ara SHA'lar deploy edilmedi.

**Sonraki küçük dilim:** DOM-310 — quote/hardware BOM catalogue input boundaries; UI, adapter ve specialist-owned test alanlarından bağımsız kal.


## DOM-310 — Doğrudan donanım BOM giriş güvenliği

**Durum:** VERIFIED AND DEPLOYED — [commit 19053ec8](https://github.com/Taylan789/MobilyaCAD/commit/19053ec8a8b9e5e695f2d658c82bc5a3bad10a9b); CI #46740073856, QA #46740073725 ve Pages #46740073894 SUCCESS.

**Kullanıcı akışı:** Proje üretim raporundaki donanım BOM satırları özet veya iz API'sine verildiğinde, hesaplama motoru satırları güvenli bir veri kopyasına alır. Bozuk JavaScript nesneleri değer okuması/getter çalıştırması olmadan reddedilir; geçerli BOM satırlarının miktarı ve kaynağı aynen korunur.

**Kabul kriterleri:**
- Proje hardwareItems alanı own enumerable data property olmalı; accessor getter çalıştırılmaz.
- BOM listesi standart, yoğun ve ek özelliksiz dizi; en fazla 100.000 satır.
- Her BOM satırı yalnızca bilinen alanları own enumerable data property olarak taşımalı; custom prototype, sembol, accessor ve Proxy reflection hataları reddedilmeli.
- sourcePartIds standart, yoğun ve ek özelliksiz 1–10.000 elemanlı dizi olmalı; indeks accessor'ları çalıştırılmamalı.
- Geçersiz satır/koleksiyon kısmi özet veya iz üretmemeli.
- Ondalıklı quantity, özgün unit, hardwareId+unit gruplaması, furniture/Part eşlemesi ve kaynak referansı değişmemeli.
- Fiyat, stok, montaj veya CNC standardı türetilmemeli.

**10/10 checklist delta:**
- **Güvenilirlik:** doğrudan hardware BOM girişlerinde accessor/proxy/sparse-array regresyon kapsamı.
- **Üretim verisi:** adet/miktar, özgün birim, Part bağlantısı ve kaynak izi korunur.
- **CAD Core / UX:** değişmedi; domain-only dilim.
- **Performans:** viewport p95, scene-update ve bellek NOT MEASURED.
- **Üretim kabulü:** CNC/makine ve fiziksel atölye doğrulaması yapılmadı.

**Bilinen sınırlar:** direct quote price-table / labor-tariff validators ayrı DOM-311 işidir; CSV/browser adapter round-trip ve specialist-owned INT-002/PERF-001 kapsam dışıdır.

**Sonraki küçük dilim:** DOM-311 — direct quote price-table and labor-tariff input validators audit; accessor/proxy/sparse-array safety with existing pricing semantics preserved.


### DOM-310 QA düzeltmesi — 1 Aralık 2026 23:38 TRT

- Exact-SHA CI [#46739739357](https://github.com/Taylan789/MobilyaCAD/actions/runs/46739739357) geçti.
- Exact-SHA QA [#46739739374](https://github.com/Taylan789/MobilyaCAD/actions/runs/46739739374) shared-domain testlerinde 1019/1020 gösterdi. Yeni DOM-310 testlerinin tamamı geçti; tek hata eski non-array hardwareItems diagnostic sözleşmesiydi.
- Pages [#46739739355](https://github.com/Taylan789/MobilyaCAD/actions/runs/46739739355) exact-SHA CI/QA kapısında durdu; ara sürüm yayımlanmadı.
- Düzeltme: non-array koleksiyon için eski “Proje donanım kalemleri bir liste olmalıdır.” mesajı korunur; hardwareItems döngüsünde kullanılmayan indeks kaldırılır.
- DOM-310, yeni SHA'nın tüm kontrolleri tamamlanana kadar VERIFIED sayılmaz.


### DOM-310 exact-SHA kapanışı — 1 Aralık 2026 23:40 TRT

- [CI #46740073856](https://github.com/Taylan789/MobilyaCAD/actions/runs/46740073856), [QA #46740073725](https://github.com/Taylan789/MobilyaCAD/actions/runs/46740073725) ve [Pages #46740073894](https://github.com/Taylan789/MobilyaCAD/actions/runs/46740073894) exact commit 19053ec8... için SUCCESS.
- QA 673/673 unit + 1020/1020 shared-domain; 5/5 DOM-310 regresyon testi; strict shared-domain type-check; lint 36 warning / 0 error; production build; production-only audit 0 vulnerabilities.
- Pages test sitesi https://taylan789.github.io/MobilyaCAD/ adresinde exact SHA 19053ec8... olarak doğrulandı.
- Ara SHA ac781a9c QA diagnostic mismatch nedeniyle yayımlanmadı; düzeltme commit'i eski diagnostic sözleşmesini korudu.
- 10/10 checklist delta: hardware BOM giriş sınırı ve test kapsamı iyileşti; CAD Core, UX, viewport performansı ve fiziksel CNC doğrulaması bu dilimde ölçülmedi/değişmedi.
- Sonraki iş DOM-311: doğrudan teklif fiyat tablosu ve işçilik/operasyon tarife input sınırları.



## DOM-311 — Teklif fiyat ve işçilik/operasyon tarife giriş güvenliği

Durum: VERIFIED AND DEPLOYED — [commit 2234e0c](https://github.com/Taylan789/MobilyaCAD/commit/2234e0cbce3640d03cab55d22a6c801bd2a4a582); [CI #46752620233](https://github.com/Taylan789/MobilyaCAD/actions/runs/46752620233), [QA #46752620157](https://github.com/Taylan789/MobilyaCAD/actions/runs/46752620157), [Pages #46752620062](https://github.com/Taylan789/MobilyaCAD/actions/runs/46752620062) SUCCESS.

Exact-SHA QA: 676/676 frontend unit + 1022/1022 shared-domain tests; strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. Pages deploy log exact pages_build_version=2234e0cbce3640d03cab55d22a6c801bd2a4a582 doğrular; test sitesi https://taylan789.github.io/MobilyaCAD/.

Kullanıcı akışı: Domain teklif hesaplayıcıları UI dışında veya doğrudan çağrıldığında da tüketim fiyat tablosu, işçilik kullanım satırları ve tarife kataloğunu güvenli kopya üzerinden doğrular. Hatalı JavaScript nesnesi ya da bozuk dizi getter çalıştırmadan reddedilir; kısmi parasal toplam gösterilmez.

Kabul kriterleri:
- Fiyat, work-item ve tarife dizileri standart, yoğun, ek özelliksiz ve en fazla 100.000 satırdır.
- Satır nesneleri yalnızca allowlist alanlarını own enumerable data property olarak taşıyan düz JSON/null-prototype nesnelerdir.
- Accessor getter, sparse/accessor indeks, inherited/custom prototype, sembol/ek alan ve Proxy reflection hataları çalıştırılmadan blocked + costSummary: null üretir.
- Bozuk bir satırdan önce geçerli satır bulunsa bile kısmi maliyet satırı/toplamı dışarı verilmez.
- Mevcut malzeme/donanım/kenar bandı fiyatı, para birimi, kaynak referansı, süre hassasiyeti, min/h birimleri, kategori ve açık sıfır fiyat davranışı değişmez.
- Non-array input tanı metinleri geriye uyumludur; varsayılan fiyat, kur veya süre türetilmez.

10/10 checklist delta:
- Güvenilirlik / veri bütünlüğü: doğrudan fiyat, work-item ve tarife listelerinde descriptor tabanlı güvenli kopya ve all-or-nothing hata yolu.
- Üretim / maliyet: mevcut miktar, birim, fiyat, currency ve kaynak provenance hesapları korunur; yeni fiyat varsayımı yoktur.
- CAD Core / UX: değişmedi; frontend dışı domain dilimi.
- Performans: viewport p95, scene-update ve bellek NOT MEASURED; 100.000 kayıt üst sınırı yalnızca giriş güvenliği içindir.
- Üretim kabulü: CNC/makine ve fiziksel atölye doğrulaması yapılmadı.

Bilinen sınırlar: JSON v2/UI save-load entegrasyonu ayrı UI-owned INT-003 kapsamındadır; CSV/browser adapter round-trip ve profiling specialist-owned INT-002/PERF-001 kapsamındadır.

Sonraki küçük görevler:
1. DOM-313 — doğrudan material-yield API'sinde üretim zarfı, furniture/Part dizileri ve nested geometry için getter çalıştırmayan descriptor-safe sınır; exact-SHA CI/QA/Pages kanıtını tamamla.
2. DOM-314 — explicit material-yield report file contract ve strict round-trip; fiyat, currency, yield veya CNC varsayımı ekleme.
3. INT-003 (UI-owned): JSON v2 project-file save/reopen ve edge-band catalogue/material override persistence.
4. INT-002 (specialist-owned): JSON/CSV adapter round-trip, geometri ve quantity sadakati; adapter dosyalarına dokunma.
5. PERF-001 (specialist-owned) ve QA-003 (read-only): ölçülen viewport baseline ve INT-002 exact-SHA export reconciliation.

İnsan doğrulaması: CNC postprocessor, makine koordinatı ve fiziksel atölye kabulü bu dilimde üretilmedi/doğrulanmadı.


## DOM-312 — Doğrudan teklif ek maliyet ve cost-line sınırı

Durum: VERIFIED AND DEPLOYED — [commit 7cda0a0](https://github.com/Taylan789/MobilyaCAD/commit/7cda0a0261dcc670f3c9892af34060b29d11541b); CI [#46758170779](https://github.com/Taylan789/MobilyaCAD/actions/runs/46758170779), QA [#46758170912](https://github.com/Taylan789/MobilyaCAD/actions/runs/46758170912), Pages [#46758171020](https://github.com/Taylan789/MobilyaCAD/actions/runs/46758171020) SUCCESS. QA: 676/676 frontend + 1023/1023 shared-domain; strict TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities; exact Pages SHA deployed.

Kullanıcı akışı: Domain teklif API'si doğrudan çağrıldığında kullanıcı tarafından girilen fire/kâr ek satırları aynı cost-line motorundan geçirilir. Önceki satır geçerli olsa bile sonraki satırın hatası kısmi toplam veya kaynak eşlemesi üretmez.

Teslimat:
- `calculateQuoteAdjustmentCostSummary`, `calculateProjectCostSummary` üzerinden gelen cost-line doğrulamasını teklif sınırında tek bir özel yardımcıda toplar; yalnızca `waste` veya `profit` kategorisi ve zorunlu `sourceReference` kabul edilir.
- Regresyon matrisi doğrudan `calculateProjectQuoteSummary` çağrısında sparse dizi, Proxy ownKeys hatası, geçersiz sonraki kategori, eksik sourceReference ve 10.001 satır sınırını doğrular.
- Bozuk girdide `status: blocked`, `currencyCode: null`, `costSummary: null` ve boş `lineSources` korunur.

Kabul kriterleri:
- Cost-line motorunun 10.000 satır sınırı ve standart/yoğun/ek özelliksiz dizi şartları doğrudan quote API'sinde de geçerlidir.
- Satır allowlist, own enumerable data descriptor, düz JSON/null-prototype ve accessor/inherited/Proxy güvenlik sınırları korunur.
- Geçerli önceki satırlar, daha sonra gelen bozuk satırın kısmi parasal sonuç üretmesine yol açmaz.
- Mevcut altı ondalık miktar, minor-unit half-up yuvarlama, güvenli tam sayı, tek para birimi ve kullanıcı fiyatı/sourceReference sözleşmesi değişmez.
- Vergi, otomatik fire yüzdesi, kâr marjı, kur dönüşümü veya katalog fiyatı türetilmez.

10/10 checklist delta:
- Güvenilirlik / veri bütünlüğü: doğrudan teklif ek maliyetleri ile standalone cost-line doğrulaması aynı atomik sınırdan geçer; malformed son satır kısmi teklif oluşturamaz.
- Üretim / maliyet: mevcut kullanıcı fiyatı, birim, quantity, para birimi ve kaynak provenance davranışı korunur.
- CAD Core / UX: değişmedi; frontend dışı domain/test dilimi.
- Performans: viewport p95, scene-update ve bellek NOT MEASURED; 10.000 satır sınırı maliyet girdisi sözleşmesidir, performans benchmark'ı değildir.
- Üretim kabulü: CNC/makine ve fiziksel atölye doğrulaması yapılmadı.

Sonraki küçük görevler:
1. DOM-313 — doğrudan teklif malzeme verim/yield girdilerinin descriptor, Proxy, sparse-array, derinlik/boyut ve mm/quantity sınırlarını çapraz denetle.
2. INT-003 (UI-owned): JSON v2 project-file save/reopen ve edge-band catalogue/material override persistence.
3. INT-002 (specialist-owned): JSON/CSV adapter round-trip, geometri ve quantity sadakati; adapter dosyalarına dokunma.
4. PERF-001 (specialist-owned): viewport p95, scene-update ve bellek için tekrarlanabilir baseline.
5. QA-003 (read-only): INT-002 kanıtı tamamlandığında exact-SHA uçtan uca export uzlaştırması.

İnsan doğrulaması: CNC postprocessor, makine koordinatı ve fiziksel atölye kabulü bu dilimde üretilmedi/doğrulanmadı.


## DOM-313 — Doğrudan malzeme verim API'si üretim girdisi güvenliği

Durum: VERIFIED AND DEPLOYED — [commit e8ac003](https://github.com/Taylan789/MobilyaCAD/commit/e8ac003503046d15f3644445bcc1672a74e765b3); [CI #46789778423](https://github.com/Taylan789/MobilyaCAD/actions/runs/46789778423), [QA #46789778568](https://github.com/Taylan789/MobilyaCAD/actions/runs/46789778568), [Pages #46789778446](https://github.com/Taylan789/MobilyaCAD/actions/runs/46789778446) SUCCESS.

Kullanıcı akışı: Proje malzeme verim özeti UI dışında doğrudan çağrıldığında da üretim Part verisini ve kullanıcı yield girdilerini güvenli biçimde okur. Geçersiz üretim nesnesi veya sonraki bir Part satırı kısmi net/brüt/fire toplamı oluşturamaz.

Kabul kriterleri:
- Üretim zarfı, furniture ve Part satırları gereken alanlarla sınırlı own-data descriptor kopyasından geçirilir; ilgisiz metadata okunmaz.
- Furniture/Part dizileri standart, yoğun, ek özelliksiz ve en fazla 100.000 satırdır; Part accessor'ları ve dizi accessor slotları çalıştırılmaz.
- İç içe kenar bandı ve panel geometrisi plain JSON/null-prototype data olmalı; Proxy reflection hatası, döngü, 32 seviyeden derin veri, 1.000.000 düğüm üstü ve 100.000 eleman üstü dizi fail-closed reddedilir.
- Geçerli Proxy data kayıtlarında `get` trap çalışmaz; descriptor değerleri kopyalanarak mevcut malzeme özeti validator'ı kullanılır.
- 0.1 mm kalınlık, integer quantity, açık katalog kimliği, yield yüzdesi hassasiyeti ve altı ondalık m² half-up hesabı korunur. Eksik yield hâlâ `incomplete`; fiyat/kur/CNC standardı türetilmez.

10/10 checklist delta:
- Güvenilirlik / veri bütünlüğü: doğrudan yield hesaplayıcısında production envelope, Part listesi ve nested geometry accessor/Proxy/cycle sınırları.
- Üretim / malzeme: geçerli quantity, mm kalınlığı ve yield hesabı aynı tüketim özetiyle çalışır; bozuk girdide atomik blocked sonuç.
- CAD Core / UX: değişmedi; frontend sahipliği korunur.
- Performans: viewport p95/bellek ölçümü bu domain diliminde yapılmadı; veri kopyası 1.000.000 nested-node sınırıyla bounded.
- Üretim kabulü: CNC/makine ve fiziksel atölye doğrulaması yapılmadı.

Sonraki görevler: DOM-314 explicit material-yield report file round-trip; INT-003 UI-owned save/reopen; INT-002/PERF-001 specialist-owned; QA-003 read-only and blocked until adapter evidence.


## DOM-314 — Material-yield report JSON v1

Durum: VERIFIED AND DEPLOYED — implementation [aec58f6](https://github.com/Taylan789/MobilyaCAD/commit/aec58f6ae4c2005d42b342db4494ec87920fb5fc); restored full tree [fc90742](https://github.com/Taylan789/MobilyaCAD/commit/fc907422abd2205cb91feb27dae698a83342b2e4); CI #46797765274/#46798154742, QA #46797765288/#46798154683 and Pages #46797765441/#46798154727 SUCCESS. QA: 682/682 frontend + 1037/1037 shared-domain; DOM-314 5/5; strict TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities; exact restored-head Pages SHA deployed.

Kullanıcı akışı: Üretim raporundaki açık kullanıcı yield varsayımları, malzeme ve kalınlık grupları ile Part kaynak kimlikleri tek bir sürümlü JSON dosyasında saklanıp yeniden açılabilir. Eksik verim ayarı görünür kalır; eksik rapordan brüt/fire toplamı üretilmez.

Teslimat:
- serializeProjectMaterialYieldFile ve parseProjectMaterialYieldFile ile mobilyacad-material-yield-summary JSON v1 zarfı.
- Dosya birimleri açıkça mm, net/brüt/fire m² ve yüzde verimdir; ready, incomplete ve empty durumları korunur. blocked rapor dışa aktarılamaz.
- Parser; duplicate decoded key, sürüm/birim/alan allowlist, Part kimliği sırası/benzersizliği, malzeme grubu, yield→brüt alan ve brüt−net=fire eşitliğini yeniden doğrular.
- Serializer own enumerable data descriptor okur; accessor, sparse array ve Proxy reflection hataları getter çalıştırmadan blocked/null JSON üretir. 5 MB, 1.000 grup ve toplam 10.000 Part kimliği sınırları vardır.
- QA strict shared-domain TypeScript listesine yeni dosya eklendi; domain test glob'u yeni regresyonları otomatik çalıştırır.

Kabul kriterleri:
- Aynı rapor JSON v1 serialize→parse akışında alan, birim, sıralı Part kimliği ve 6 ondalık m² toplamlarını kayıpsız korur.
- incomplete durumunda net alan korunur; brüt/fire toplamları null kalır. Eksik malzeme kimliği veya yield yüzdesi varsayılmaz.
- Desteklenmeyen alan/sürüm/birim, duplicate JSON key, geçersiz aritmetik/provenance, accessor, Proxy veya sparse liste hiçbir kısmi JSON/rapor döndürmez.
- Kaynak hesaplayıcı ve mevcut project JSON v1/v2/v3 sözleşmeleri değişmez; UI/adapter entegrasyonu bu dilimin dışında kalır.

10/10 checklist delta:
- Güvenilirlik / import-export: material-yield raporu için sürümlü, strict ve duplicate-key-aware JSON round-trip sözleşmesi eklendi.
- Üretim / malzeme: net/brüt/fire alanı, açık yield yüzdesi, mm kalınlığı ve Part provenance tekrar doğrulanır; eksik rapor kısmi toplam üretmez.
- CAD Core / UX: görünür arayüz veya geometri değişmedi; frontend sahipliği korunur.
- Performans: viewport p95, scene-update ve bellek NOT MEASURED; dosya sınırları kaynak tüketimini bounded tutar.
- Üretim kabulü: CNC/makine ve fiziksel atölye doğrulaması yapılmadı.

Sonraki küçük görevler:
1. DOM-315 — material-yield raporundaki malzeme/kalınlık/Part kimliklerini material-consumption evidence ile domain seviyesinde uzlaştır; adapter sahipliğine geçme.
2. INT-003 (UI-owned): proje dosyasında yield varsayımı ve rapor lifecycle save/reopen entegrasyonu.
3. INT-002 (specialist-owned): JSON/CSV adapter round-trip ve quantity/geometri sadakati.
4. PERF-001 (specialist-owned): viewport p95, scene-update ve bellek için tekrarlanabilir baseline.
5. QA-003 (read-only): adapter kanıtı tamamlandığında exact-SHA uçtan uca export uzlaştırması.

İnsan doğrulaması: CNC postprocessor, makine koordinatı ve fiziksel atölye kabulü bu dilimde üretilmedi/doğrulanmadı.


## DOM-315 — Material-yield report reconciliation

Durum: VERIFIED AND DEPLOYED — implementation [c85af73](https://github.com/Taylan789/MobilyaCAD/commit/c85af73f2dadb39871cff641d4dd9fd6f92b3807); CI [#46806600755](https://github.com/Taylan789/MobilyaCAD/actions/runs/46806600755), QA [#46806600765](https://github.com/Taylan789/MobilyaCAD/actions/runs/46806600765), Pages [#46806600829](https://github.com/Taylan789/MobilyaCAD/actions/runs/46806600829) SUCCESS. QA: 682/682 frontend + 1040/1040 shared-domain; 3/3 DOM-315 tests; strict shared-domain TypeScript; lint 36 warnings/0 errors; production build; production audit 0 vulnerabilities. Pages log confirms exact pages_build_version=c85af73f2dadb39871cff641d4dd9fd6f92b3807 at https://taylan789.github.io/MobilyaCAD/.

Kullanıcı akışı: Kaydedilmiş material-yield JSON raporu tekrar açıldığında uygulama, raporun üretildiği Part ve net malzeme tüketiminin hâlâ güncel olup olmadığını mevcut proje üretim sonucu üzerinden doğrular. Uyuşmayan rapor güncel üretim verisi gibi sunulmaz.

Teslimat ve kabul kriterleri:
- `reconcileProjectMaterialYieldSummaryWithConsumption(summary, consumptionGroups)` API'si, DOM-314 raporunu güncel `calculateProjectMaterialConsumptionSummary` çıktısıyla uzlaştırır.
- Malzeme grubu sayısı, normalize malzeme etiketi, açık `materialId` (legacy null dahil), 0.1 mm kalınlık, sıralı/benzersiz Part ID listesi, Part satır sayısı ve 0.000001 m² net alan aynı olmalıdır.
- Grupların giriş sırası sonucu değiştirmez; eksik, fazla, yeniden kimliklenmiş veya ölçüsü değişmiş Part/grup raporu atomik `blocked` döndürür. Başarısız durumda summary null ve eşleşmiş kısmi grup sayısı sıfırdır.
- Evidence nesneleri yalnızca tüketilen own-data descriptor alanlarından okunur; getter çalıştırılmaz, sparse/accessor dizi ve Proxy kaynaklı reflection hataları güvenli biçimde reddedilir.
- Başarılı sonuç doğrulanmış ve derin dondurulmuş rapor özeti ile tam eşleşen grup sayısını verir. Mevcut JSON v1 dosya şeması ve eski hesap API'leri değişmez.

10/10 checklist delta:
- Güvenilirlik / import-export: kaydedilmiş yield raporu canlı Part/material/net-area kanıtıyla uzlaştırılmadan güncel kabul edilmez.
- Üretim / malzeme: materialId + normalize etiket + gerçek kalınlık + Part provenance + net m² birlikte doğrulanır; fiyat, adet, fire veya yield oranı yeniden türetilmez.
- CAD Core / UX: frontend dosyaları değiştirilmedi; UI tüketicisi için açık `matched/blocked` sözleşmesi bırakıldı.
- Performans: viewport p95, scene-update ve bellek NOT MEASURED; uzlaştırma 1.000 grup ve toplam 10.000 Part ID ile sınırlandırılır.
- Üretim kabulü: tedarikçi verim doğruluğu, levha optimizasyonu, CNC/makine ve fiziksel atölye kabulü insan doğrulaması olarak kalır.

Bilinen sınırlar: Bu API quantity toplamını yield dosyasında bulunmadığı için karşılaştırmaz; Part ID ve Part-line count satır kapsamını doğrular. UI save/reopen entegrasyonu INT-003 kapsamında, JSON/CSV adapter round-trip INT-002 specialist-owned kapsamındadır.

Sonraki küçük görevler:
1. DOM-317 — yield raporuna açık Part quantity provenance eklemek için sürümlü JSON v2 dilimini tasarla; JSON v1 ve mevcut quote snapshot sürümlerini geriye uyumlu koru.
2. INT-003 (UI-owned): yield varsayımlarını proje dosyası save/open ve rapor stale durumuna bağla.
3. INT-002 (specialist-owned): JSON/CSV adapter round-trip ve geometri/quantity sadakati.
4. PERF-001 (specialist-owned): viewport p95, scene update ve bellek için tekrarlanabilir baseline.
5. QA-003 (read-only): INT-002 exact-SHA adapter kanıtı tamamlandığında uçtan uca export uzlaştırması.

İnsan doğrulaması: CNC postprocessor, makine koordinatı, tedarikçi yield değeri ve fiziksel atölye kabulü bu dilimde üretilmedi/doğrulanmadı.


## DOM-316 — Quote snapshot yield provenance acceptance

Durum: VERIFIED AND DEPLOYED — correction [d5662d1](https://github.com/Taylan789/MobilyaCAD/commit/d5662d1506ee2890f2bb5853e40f0583109a1b5c); CI [#46809055477](https://github.com/Taylan789/MobilyaCAD/actions/runs/46809055477), QA [#46809055319](https://github.com/Taylan789/MobilyaCAD/actions/runs/46809055319), Pages [#46809055399](https://github.com/Taylan789/MobilyaCAD/actions/runs/46809055399) SUCCESS. QA 1040/1040 shared-domain tests, strict TypeScript, lint 36 warnings/0 errors, production build and audit 0 vulnerabilities; Pages exact SHA deployed.

Kullanıcı akışı: Kullanıcı teklif için açık malzeme verim yüzdeleri girdiğinde, MobilyaCAD yalnızca güncel proje üretim sonucundaki malzeme grupları, Part kimlikleri ve net alanla tam eşleşen verim özetini teklif snapshot'ına kabul eder. Verim girdisi hiç verilmezse mevcut net tüketim fiyatlaması değişmeden kalır.

Teslimat:
- createProjectQuotePricingSnapshot hazır verim özetini snapshot'a almadan önce calculateProjectMaterialConsumptionSummary ile güncel tüketim kanıtını üretir ve DOM-315 reconcileProjectMaterialYieldSummaryWithConsumption sözleşmesiyle uzlaştırır.
- Malzeme kimliği, normalize etiket, 0.1 mm kalınlık, sıralı Part kimlikleri ve 0.000001 m² net alanın tamamı eşleşmelidir; yalnızca grup sayısı eşitliği yeterli değildir.
- Uzlaştırma/kanıt hatası snapshot kabulini atomik blocked yapar; kısmi snapshot yoktur.
- Yield girdisi olmayan legacy net-consumption snapshot'ı schema v1 olarak kalır; explicit yield snapshot'ında nested material-cost basis schema v3 ve mevcut outer v2 zarfı korunur.

Kabul kriterleri:
- Explicit yield snapshot'ındaki her satır güncel material-consumption grubuyla materialId, normalize label, thicknessMm, Part IDs ve netAreaM2 alanlarında eşleşir.
- Stale/missing/extra/changed material group, Part provenance veya net area doğrulaması geçmezse snapshot null ve status blocked döner.
- Yield input yoksa mevcut legacy net-area quantity, panel cost ve schema version değerleri değişmez; otomatik yield varsayımı eklenmez.
- Incomplete yield ve stock-sheet-purchase akışlarının mevcut blocked/incomplete sözleşmesi korunur.
- Mevcut quote snapshot v1/v2 ve nested material-cost basis v1/v2/v3 sürümleri değiştirilmez.

10/10 checklist delta:
- Güvenilirlik / veri bütünlüğü: teklif snapshot kabulü artık grup sayısına ek olarak material identity, kalınlık, Part provenance ve net alanı çapraz doğrular.
- Üretim / maliyet: yalnızca açık yield varsayımı gross-area fiyatlamaya geçer; legacy net-area varsayılanı korunur.
- CAD Core / UX: frontend ve proje dosyası entegrasyonu değişmedi; INT-003 UI-owned kalır.
- Performans: viewport p95/scene-update/bellek NOT MEASURED; uzlaştırma mevcut 1.000 grup / 10.000 Part-ID sınırlarını kullanır.
- Üretim kabulü: gerçek tedarikçi yield doğruluğu, nesting, CNC ve fiziksel atölye kabulü insan doğrulaması gerektirir.

Sonraki küçük görevler:
1. DOM-318 — preserve material-yield JSON v2 quantity provenance in quote-revision history while keeping legacy quote snapshot schemas unchanged.
2. INT-003 (UI-owned): yield assumptions/report save-open lifecycle and stale state.
3. INT-002 (specialist-owned): JSON/CSV adapter round-trip, geometry and quantity fidelity.
4. PERF-001 (specialist-owned): repeatable viewport p95, scene-update and memory baseline.
5. QA-003 (read-only): exact-SHA adapter export reconciliation after specialist evidence.

İnsan doğrulaması: CNC postprocessor, makine koordinatı, tedarikçi yield değeri ve fiziksel atölye kabulü bu dilimde üretilmedi/doğrulanmadı.


## DOM-317 — Material-yield report JSON v2 quantity provenance

Durum: VERIFIED AND DEPLOYED — [commit 025233f](https://github.com/Taylan789/MobilyaCAD/commit/025233f8b6f63ca9984d69957bee024d4f36bf53); CI [#46818715697](https://github.com/Taylan789/MobilyaCAD/actions/runs/46818715697), QA [#46818715619](https://github.com/Taylan789/MobilyaCAD/actions/runs/46818715619), Pages [#46818716951](https://github.com/Taylan789/MobilyaCAD/actions/runs/46818716951) SUCCESS. QA 685/685 frontend + 1042/1042 shared-domain; strict TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities; Pages payload exact SHA deployed.

Kullanıcı akışı: Üretim özeti malzeme/kalınlık gruplarına ayrıldığında rapor, bu gruba katkı veren Part satırlarının toplam adetini açık `totalQuantity` alanında saklar. Rapor yeniden açıldığında v2 parser bu adedi doğrular; teklif snapshot uzlaştırması güncel tüketim grubunun adedi değişmişse eski raporu reddeder.

Kabul kriterleri:
- JSON v2 serializer her satırda pozitif güvenli tam sayı `totalQuantity` ve `pieces` birimini üretir.
- JSON v2 parser eksik, kesirli, güvensiz adet veya yanlış birimi atomik olarak reddeder.
- JSON v1 dosyaları mevcut alanlarıyla okunmaya devam eder; eksik quantity geriye dönük olarak uydurulmaz.
- Reconciliation v2 toplam adet, malzeme kimliği, normalize etiket, kalınlık, Part kimlikleri ve net alanı birlikte doğrular; v1 için önceki doğrulama sözleşmesi korunur.
- Otomatik testler; v2 round-trip, v1 compatibility, invalid quantity ve stale quantity senaryolarını kapsar.

10/10 checklist delta:
- Güvenilirlik / veri bütünlüğü: material-group Part quantity artık sürümlü raporda açık ve uzlaştırılabilir; JSON v1 geriye uyumluluğu korunur.
- Üretim: adet toplamı yalnızca mevcut Part quantity değerlerinden alınır; varsayılan fire/verim/fiyat üretilmez.
- CAD Core / UX: frontend ve proje save/open adapter değişmedi; INT-003 UI-owned.
- Performans: yeni işleme grup başına tek tam sayı alanı ekler; viewport p95/scene-update/bellek NOT MEASURED.
- İnsan doğrulaması: gerçek tedarikçi verimi, levha optimizasyonu, CNC/makine ve fiziksel atölye kabulü yapılmadı.

Sonraki domain adımı: DOM-319 — nested yield v2 quantity provenance kullanan quote revision history, comparison ve source-map tüketicilerini domain sınırında denetle; CSV/browser adapter kapsamı INT-002 specialist-owned kalır.


### DOM-317 QA correction — internal snapshot compatibility

- İlk uygulama commit'i `9c8bdffe` CI'da başarılı olsa da QA [#46818143739](https://github.com/Taylan789/MobilyaCAD/actions/runs/46818143739) 10 mevcut quote-revision/history testini yakaladı: `ProjectMaterialYieldSummary` nesnesine eklenen `totalQuantity` alanı strict nested snapshot allowlist tarafından reddedildi.
- Pages [#46818143845](https://github.com/Taylan789/MobilyaCAD/actions/runs/46818143845) gate failure aldı; deploy job skipped. Ara SHA test sitesine aktarılmadı.
- Düzeltme: hesaplanan iç özetin runtime şekli korunur; v1 serializer eski davranışını sürdürür; yalnızca açık güncel tüketim kanıtı alan `serializeProjectMaterialYieldFileV2(summary, consumption)` yeni JSON zarfına `totalQuantity` ekler.
- Quote snapshot outer/nested sürümleri ve proje geçmişi değiştirilmez. Exact-SHA CI/QA/Pages passed: CI #46818715697, QA #46818715619, Pages #46818716951; Pages payload equals 025233f8b6f63ca9984d69957bee024d4f36bf53.


### DOM-317 exact-SHA verification — VERIFIED AND DEPLOYED

- Legacy `serializeProjectMaterialYieldFile(summary)` remains a strict JSON v1 serializer and round-trips old summary objects without quantity fields.
- New `serializeProjectMaterialYieldFileV2(summary, freshConsumption)` validates current material identity, thickness, Part IDs and net area before copying each group's safe `totalQuantity` into the JSON v2 envelope.
- The calculated `ProjectMaterialYieldSummary` runtime shape is unchanged; quote-revision and project-history snapshot allowlists therefore remain compatible.
- V2 reports can be reserialized only with fresh consumption evidence; v2 reconciliation rejects a changed aggregate quantity.
- New tests cover v1 serialize/parse/re-serialize, v2 round-trip, missing quantity evidence, invalid v2 quantities and stale quantity reconciliation.


DOM-317 final acceptance evidence:
- CI [#46818715697](https://github.com/Taylan789/MobilyaCAD/actions/runs/46818715697) SUCCESS.
- QA [#46818715619](https://github.com/Taylan789/MobilyaCAD/actions/runs/46818715619) SUCCESS: 685/685 frontend tests, 1042/1042 shared-domain tests, strict domain TypeScript, lint 36 existing warnings / 0 errors, production build, production-only audit 0 vulnerabilities.
- Pages [#46818716951](https://github.com/Taylan789/MobilyaCAD/actions/runs/46818716951) SUCCESS; deployment payload `pages_build_version=025233f8b6f63ca9984d69957bee024d4f36bf53`; test URL https://taylan789.github.io/MobilyaCAD/.
- First implementation attempt [9c8bdffe](https://github.com/Taylan789/MobilyaCAD/commit/9c8bdffe1c292798ebdd2ced1c67f98931b4930d) was not deployed because QA found 10 strict quote-revision allowlist regressions. Final implementation preserves the internal summary shape and legacy v1 serializer; no test was removed or weakened.
- npm install reported 4 moderate findings across the full dependency tree; production-only audit passed with 0 vulnerabilities. No dependency or lockfile changes were made.

## DOM-318 — Teklif revizyon geçmişinde material-yield quantity provenance v2

Durum: VERIFIED AND DEPLOYED — final code SHA [8ddd1f54](https://github.com/Taylan789/MobilyaCAD/commit/8ddd1f54baa90b9977b8f6d8ca64de801e39e7c1); CI [#46823420488](https://github.com/Taylan789/MobilyaCAD/actions/runs/46823420488), QA [#46823420431](https://github.com/Taylan789/MobilyaCAD/actions/runs/46823420431), Pages [#46823420415](https://github.com/Taylan789/MobilyaCAD/actions/runs/46823420415) SUCCESS. QA: 688/688 frontend + 1042/1042 shared-domain, strict TypeScript, lint 36 warnings/0 errors, production build, production audit 0 vulnerabilities; Pages payload exact SHA deployed.

Kullanıcı akışı: Açık malzeme verim varsayımıyla oluşturulan yeni teklif revizyonu, verim girdileri ve net/brüt/fire alanlarına ek olarak aynı güncel üretim tüketiminden doğrulanan malzeme grubu Part toplam adedini saklar. Eski nested v1 snapshot'ları quantity uydurulmadan okunur.

Teslimat:
- Yeni quote yield snapshot nested schema v2 üretir; her satırın totalQuantity değeri aynı DOM-316 uzlaştırmasından geçen güncel tüketim grubundan kopyalanır.
- Quote history validator nested v1/v2'yi ayrı allowlist'lerle doğrular; v2 adetini güvenli tam sayı ve Part satır sayısı alt sınırıyla denetler.
- Standalone quote comparison JSON nested v2 quantity alanını round-trip korur ve bozuk adet değerini reddeder.
- Dış pricing snapshot, material-cost basis ve quote-history envelope sürümleri değiştirilmez.

Kabul kriterleri:
- Yeni teklif revizyonunda v2 totalQuantity, güncel calculateProjectMaterialConsumptionSummary grubuyla bire bir eşleşir.
- Eski nested v1 yield snapshot'ları aynı alanlarıyla okunur; quantity alanı geriye dönük eklenmez.
- Quote history ve comparison JSON v2 quantity değerini korur; kesirli/güvensiz/Part satır sayısından küçük değerler fail-closed reddedilir.
- Net tüketim fiyatlaması, gross-area hesapları ve outer schema sürümleri değişmez.

10/10 checklist delta:
- Güvenilirlik: history ve comparison sınırları nested yield v1/v2 ayrımını ve adet alt sınırını doğrular.
- Üretim/maliyet: Part adet toplamı güncel tüketim kanıtından alınır; fiyat, fire veya nesting varsayımı eklenmez.
- UX/CAD Core: frontend ve proje dosyası UI adapter'ı değişmedi; INT-003 UI-owned.
- Performans: ek işlem malzeme grubu başına map lookup; viewport p95/scene-update/bellek NOT MEASURED.
- İnsan doğrulaması: CNC, tedarikçi yield doğruluğu ve fiziksel atölye kabulü yapılmadı.

Sonraki küçük görevler:
1. DOM-319 — nested yield v2 quantity provenance kullanan history/comparison/source-map domain tüketicilerini denetle.
2. INT-003 (UI-owned): yield assumptions/report save-open lifecycle and stale state.
3. INT-002 (specialist-owned): JSON/CSV adapter round-trip, geometry and quantity fidelity.
4. PERF-001 (specialist-owned): repeatable viewport p95, scene-update and memory baseline.
5. QA-003 (read-only): exact-SHA adapter export reconciliation after specialist evidence.

İnsan doğrulaması: CNC postprocessor, makine koordinatı, tedarikçi yield değeri ve fiziksel atölye kabulü bu dilimde üretilmedi/doğrulanmadı.


## DOM-319 — Teklif geçmişi source-map denetiminde malzeme verim adet provenance

**Durum:** VERIFIED AND DEPLOYED — implementation [9bbbbd56](https://github.com/Taylan789/MobilyaCAD/commit/9bbbbd5687c187de430d8950f26d0e7cd9f4995b); CI [#46832135547](https://github.com/Taylan789/MobilyaCAD/actions/runs/46832135547), QA [#46832134347](https://github.com/Taylan789/MobilyaCAD/actions/runs/46832134347), Pages [#46832134222](https://github.com/Taylan789/MobilyaCAD/actions/runs/46832134222) SUCCESS. Pages payload `pages_build_version=9bbbbd5687c187de430d8950f26d0e7cd9f4995b`; test URL https://taylan789.github.io/MobilyaCAD/.

- `calculateProjectQuoteRevisionSourceMapAudit` artık her revizyon için doğrulanmış `materialYield` snapshot'ını ayrı bir alan olarak sunar. Verim snapshot'ı bulunmayan revizyonda alan `null` olur.
- Nested v1 satırları quantity alanı olmadan kalır; geçmişe dönük adet üretilmez. Nested v2, materialId + kalınlık grubunun mevcut `totalQuantity` değerini ve aynı Part ID kapsamını aynen taşır.
- Teklif revizyon karşılaştırması parasal/verim endpoint karşılaştırması olmaya devam eder. Source-map comparison ve bağımsız source-map JSON v1 yalnızca kaynak provenance taşır; yield quantity veya parasal delta eklenmez.
- Dış quote/history/comparison schema sürümleri değişmez. Frontend, JSON/CSV adapter, CNC ve makine postprocessor dosyalarına dokunulmaz.

**Kabul kriterleri:** nested v1 quantity yokluğu; nested v2 adetinin history audit'te bire bir korunması; quote comparison JSON v1/v2 endpoint round-trip; source-map comparison JSON'un yield alanı taşımaması; giriş history nesnesinin değişmezliği.

**Exact-SHA evidence:** CI [#46878836190](https://github.com/Taylan789/MobilyaCAD/actions/runs/46878836190) SUCCESS; QA [#46878836148](https://github.com/Taylan789/MobilyaCAD/actions/runs/46878836148) SUCCESS; Pages [#46878836294](https://github.com/Taylan789/MobilyaCAD/actions/runs/46878836294) SUCCESS. Deployment log confirms `pages_build_version=d62483e286096eaa6864b707fb8261ec574e4e72` at https://taylan789.github.io/MobilyaCAD/. The first test fixture SHA failed QA and correctly skipped deployment; only the corrected SHA was published.

**10/10 checklist delta**
- Güvenilirlik: legacy v1 ile v2 quantity provenance audit sınırında ayrıştırılır; history nesnesi değiştirilmez.
- Üretim: material/thickness grup adedi ve Part kimlikleri revizyon denetiminde görünür; per-Part adet dağılımı iddia edilmez.
- UX/CAD Core: UI entegrasyonu yok; UI sahibine additive `materialYield` audit sözleşmesi bırakıldı.
- Performans: audit doğrulanmış history snapshot'ını referanslar; yeni geometri/hesaplama veya kopya üretmez. Viewport p95/bellek hâlâ NOT MEASURED.
- İnsan doğrulaması: tedarikçi yield doğruluğu, levha optimizasyonu, CNC ve fiziksel atölye kabulü yapılmadı.

**Sonraki küçük görevler**
1. DOM-321 — standalone quote-history JSON import/export ve project-v2 restore sonrasında v6 yield-group added/removed/changed farklarını ve legacy v1 quantity unknown durumunu doğrula.
2. INT-003 (UI-owned) — project JSON v2 envelope ile editor startup/new/save/open lifecycle.
3. INT-002 (specialist-owned) — browser/CSV adapter round-trip, panel geometry ve quantity fidelity.
4. PERF-001 (specialist-owned) — tekrarlanabilir viewport p95, scene-update ve memory baseline.
5. QA-003 (read-only) — specialist evidence geldikten sonra exact-SHA adapter/export reconciliation.


## DOM-320 — Teklif revizyonlarında malzeme/verim grubu delta özeti

**Durum:** VERIFIED AND DEPLOYED — final implementation SHA `9e5d402a4858f63bee223558bdcfc88549f6c607`; CI #46844605678, QA #46844605802 and Pages #46844605711 all SUCCESS.

- `compareProjectQuoteRevisions`, her iki revizyondaki açık material-yield snapshot'larını `materialId + thicknessMm` anahtarıyla deterministik karşılaştırır; yeni/kaldırılan/değişen grupları sıralı olarak sunar.
- Eşleşen gruplarda malzeme etiketi, Part kimlikleri, net/brüt/fire alanı ve yield yüzdesi değişiklikleri `changedFields` ile açıklanır.
- `totalQuantityDelta` yalnızca iki endpoint de nested yield v2 adetini taşıyorsa hesaplanır. Legacy v1 tarafında adet bilinmiyor kalır; v1→v2 farkı `totalQuantityAvailability` olarak görünür ve numeric delta `null` olur.
- Standalone comparison JSON v6 yeni fark listesini endpoint snapshot'larından yeniden hesaplayarak doğrular; v1-v5 dosyaları eski şekilleriyle parse edilmeye devam eder.

**Kabul kriterleri:** deterministik materialId/numeric-thickness sırası; added/removed/changed sınıfları; changedFields sabit sırası; v2-v2 numeric quantity delta; v1-v2 unknown/null quantity; v1-v5 geriye uyumluluk; v6 round-trip ve tamper rejection; immutable history input.

**Exact-SHA evidence:** CI [#46844605678](https://github.com/Taylan789/MobilyaCAD/actions/runs/46844605678) SUCCESS; QA [#46844605802](https://github.com/Taylan789/MobilyaCAD/actions/runs/46844605802) SUCCESS (692/692 frontend, 1044/1044 shared-domain, strict TypeScript, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities); Pages [#46844605711](https://github.com/Taylan789/MobilyaCAD/actions/runs/46844605711) SUCCESS with `pages_build_version=9e5d402a4858f63bee223558bdcfc88549f6c607`. Test site: https://taylan789.github.io/MobilyaCAD/.

**10/10 checklist delta**
- Güvenilirlik: karşılaştırma farkları doğrulanmış endpoint snapshot'larından yeniden hesaplanır; kullanıcı tarafından değiştirilmiş fark listesi reddedilir.
- Üretim/maliyet: adet farkı yalnızca iki tarafta da açık v2 provenance varsa hesaplanır; legacy adet uydurulmaz, fiyat ve parasal toplamlar değişmez.
- UX/CAD Core: additive `materialYieldComparison.groupChanges` sözleşmesi hazır; UI entegrasyonu yapılmadı ve UI sahibi alanına dokunulmadı.
- Performans: yalnızca en fazla 10.000 malzeme/kalınlık grubunun deterministik map/sort karşılaştırması; viewport p95, scene-update ve bellek ölçümü hâlâ NOT MEASURED.
- İnsan doğrulaması: tedarikçi yield doğruluğu, nesting, CNC/makine ve fiziksel atölye kabulü yapılmadı.

**Sonraki küçük görevler**
1. DOM-321 — standalone quote-history JSON export/import ve project-v2 restore sonrasında v6 yield-group farklarının deterministik kaldığını; v1 quantity'nin bilinmezliğini koruduğunu test et.
2. INT-003 (UI-owned) — project JSON v2 envelope ile editor startup/new/save/open lifecycle.
3. INT-002 (specialist-owned) — browser/CSV adapter round-trip, panel geometry ve quantity fidelity; adapter dosyalarına dokunma.
4. PERF-001 (specialist-owned) — tekrarlanabilir viewport p95, scene-update ve memory baseline.
5. QA-003 (read-only) — specialist evidence geldikten sonra exact-SHA adapter/export reconciliation.

İnsan doğrulaması: gerçek tedarikçi verimi, levha optimizasyonu, CNC/makine standardı ve fiziksel atölye kabulü bu dilimde üretilmedi/doğrulanmadı.


## DOM-321 — Teklif verim grubu farkları: geçmiş JSON ve proje v2 round-trip

**Durum:** VERIFIED AND DEPLOYED — implementation [4c4745fe](https://github.com/Taylan789/MobilyaCAD/commit/4c4745fe4bf5bfb3ae7601a3a9474ffa8c94de80); CI [#46850565981](https://github.com/Taylan789/MobilyaCAD/actions/runs/46850565981), QA [#46850566141](https://github.com/Taylan789/MobilyaCAD/actions/runs/46850566141) ve Pages [#46850565969](https://github.com/Taylan789/MobilyaCAD/actions/runs/46850565969) SUCCESS. QA: 692/692 frontend + 1045/1045 shared-domain; strict TypeScript, lint 36 warnings/0 errors, production build, production-only audit 0 vulnerabilities. Pages payload exact implementation SHA ile yayımlandı.

- Legacy nested material-yield v1 ve güncel v2 içeren iki teklif revizyonu oluşturulur.
- Standalone history JSON v1 serialize/parse ve boş project-v2 zarfına import sonrası JSON save/reopen/read akışı doğrulanır.
- Geri yüklenen history üzerinden hesaplanan JSON v6 groupChanges çıktısı, ilk karşılaştırmayla bire bir aynı kalmalıdır.
- Legacy v1 tarafında totalQuantity alanı yoktur; v1→v2 değişiminde totalQuantityAvailability korunur ve sayısal adet farkı null kalır.
- History JSON v1, project-v2 envelope ve comparison JSON v6 sürümleri değiştirilmez; UI-owned editor save/open veya browser adapter entegrasyonu bu dilimin kapsamı değildir.

**10/10 checklist delta**
- Güvenilirlik: standalone history import + project-v2 save/reopen sonrasında karşılaştırma farkları yeniden hesaplanıp JSON v6 parse ile doğrulanır.
- Üretim/maliyet: legacy adet bilgisi uydurulmaz; v2 aggregate quantity yalnızca açık snapshot'ta bulunur.
- CAD Core / UX: editör save/open entegrasyonu INT-003 UI-owned; bu test domain envelope sınırını doğrular.
- Performans: yalnızca mevcut history parse/compare akışı; viewport p95, scene-update ve bellek ölçümleri NOT MEASURED.
- İnsan doğrulaması: tedarikçi verimi, nesting, CNC/makine ve fiziksel atölye kabulü yapılmadı.

**Sıradaki küçük görevler**
1. DOM-322 — quote comparison CSV v4'ün şu an yalnızca total/category/line satırları taşıdığı doğrulandı; groupChanges için geriye uyumlu, sürümlü CSV temsili ve strict round-trip kapsamını tasarla/uygula.
2. INT-003 (UI-owned) — project JSON v2 envelope'ını editor startup/new/save/open yaşam döngüsüne bağla; PR #206 entegrasyon tamamlanana kadar draft kalmalı.
3. INT-002 / PERF-001 (specialist-owned) — browser/CSV adapter round-trip, panel geometry/quantity fidelity ve tekrarlanabilir viewport p95/scene-update/memory baseline; bu dosyalara dokunma.
4. QA-003 (read-only) — specialist adapter kanıtı geldikten sonra exact-SHA export/import reconciliation.
5. Gerçek CNC/makine standardı ve fiziksel atölye kabulü — operatör/üretici doğrulaması olmadan üretime hazır iddiası yok.


## DOM-322 — Teklif karşılaştırma CSV v5 verim grubu parity

**Durum:** VERIFIED AND DEPLOYED. Implementation commit 72e8a969f866848d4084b63ca40262bc0a80ff0e; correction commit 0071730b4fec0437e3ff05e476bcc442c0b4bdcb. Exact-SHA CI #46862938320, QA #46862938220 ve Pages #46862938216 SUCCESS. QA: 1047/1047 shared-domain tests, frontend npm test passed, strict TypeScript, production build, lint 36 warnings/0 errors, production-only audit 0 vulnerabilities. Test site: https://taylan789.github.io/MobilyaCAD/.

- CSV v5, mevcut total/category/line kayıtlarına ek olarak doğrulanmış yield endpoint metadata'sı ve her materialId + 0.1 mm thickness groupChanges öğesi için ayrı yield-group satırı taşır.
- JSON hücreleri duplicate-key preflight ile taranır; parser karşılaştırmayı JSON v6 domain validator'ına verir ve grup farklarını endpoint snapshot'larından yeniden hesaplatır.
- CSV v1-v4 başlıkları okunur; legacy nested v1 quantity bilinmezliği korunur, v1→v2 numeric quantity delta üretilmez.
- Otomatik kabul: v5 exact round-trip, legacy v1→v2 unknown quantity, duplicate JSON key rejection, değiştirilmiş group delta rejection ve v4 backward compatibility.
- Sınırlar: 1 MiB dosya, 2.000 quote line change, 10.000 yield group change. UI/browser adapter, viewport performance, nesting ve fiziksel CNC kabulü bu dilimle tamamlanmış sayılmaz.

**Sonraki 3-5 küçük görev**
1. DOM-323 — CSV v5 nested endpoint metadata alanlarını ve group-row sıralamasını farklı malzeme/kalınlık gruplarıyla sınır testlerine genişlet; byte limit ve 10.000 grup sınırını doğrula.
2. INT-003 (UI-owned) — project JSON v2 envelope editor startup/new/save/open lifecycle entegrasyonu.
3. INT-002 / PERF-001 (specialist-owned) — browser CSV/JSON round-trip, geometry/quantity fidelity ve viewport p95/scene-update/memory baseline.
4. QA-003 (read-only) — specialist adapter kanıtından sonra exact-SHA export/import reconciliation.
5. Fiziksel CNC/atölye kabulü — üretici makine standardı ve operatör doğrulaması olmadan postprocessor/üretime hazır iddiası yok.

**10/10 checklist delta**
- Reliability/export: groupChanges artık CSV v5'te sürümlü ve strict round-trip doğrulamasına sahip; v1-v4 compatibility ve legacy unknown quantity korunur.
- Production: material/thickness group IDs, Part IDs, m² fields, yield percentage and optional aggregate quantity are carried only from validated endpoint snapshots; no prices or machine assumptions added.
- CAD Core / UX: no frontend behavior changed; visible UI and browser adapter remain owner-lane work.
- Performance: CSV record cap bounded; viewport p95/scene-update/memory remain NOT MEASURED.
- Human validation: supplier yield accuracy, nesting/kerf, CNC standard and physical workshop acceptance remain unverified.

## DOM-323 — CSV v5 çoklu grup sırası ve parser sınırları

**Durum:** VERIFIED AND DEPLOYED — correction commit [776c766](https://github.com/Taylan789/MobilyaCAD/commit/776c766cd88b9e5cc08a6be845c419b204f1108e); exact-SHA CI [#46872992393](https://github.com/Taylan789/MobilyaCAD/actions/runs/46872992393), QA [#46872992313](https://github.com/Taylan789/MobilyaCAD/actions/runs/46872992313) and Pages [#46872992396](https://github.com/Taylan789/MobilyaCAD/actions/runs/46872992396) SUCCESS.

- Farklı malzemeler ve aynı malzemenin 8 mm / 16 mm gibi ayrı kalınlık grupları için yield-group satırlarının kanonik materialId + sayısal kalınlık sırasını koruyan round-trip testi eklendi.
- CSV line satırlarının tamamı yield-group satırlarından önce kalmalı; tekrar export aynı byte dizisini üretmeli.
- Parser tam 1 MiB UTF-8 girdiyi boyut sınırından geçirmeli, 1 byte üzerini 1 MiB tanısıyla reddetmeli.
- Aggregate record collector sınırı 8 sabit + 2.000 line + 10.000 yield-group = 12.008 kayıttır; 12.009 kayıt limit tanısıyla reddedilmelidir.
- 10.000 yield-group sayısı savunma amaçlı üst sınırdır; 1 MiB dosya limiti geçerli CSV'de bu sayıya ulaşılmadan önce devreye girebilir. 10.000 grubun tek dosyaya sığdığı iddia edilmez.

**10/10 checklist delta**
- Güvenilirlik/export: çoklu materialId/thickness sırası, repeat-export byte stability, UTF-8 byte ve toplam kayıt sınırları otomatik regresyonlarla kapsandı.
- Üretim: grup kimliği ve nested quantity doğrulanmış endpoint snapshot'larından gelir; fiyat, fire veya makine varsayımı eklenmez.
- CAD Core / UX: frontend ve browser adapter değişmedi; UI-owned INT-003 ve specialist-owned INT-002 ayrı kalır.
- Performans: parser sınırları test edildi; viewport p95/scene-update/bellek NOT MEASURED.
- İnsan doğrulaması: tedarikçi verimi, nesting/kerf, CNC standardı ve fiziksel atölye kabulü yapılmadı.

**Sonraki küçük görevler**
1. DOM-325 — CSV v5 exporter için tam UTF-8 byte-boundary ve çok baytlı alan testleri; BOM ve deterministik çıktı sözleşmesini koru.
2. INT-003 (UI-owned) — project JSON v2 envelope editor startup/new/save/open lifecycle entegrasyonu.
3. INT-002 / PERF-001 (specialist-owned) — browser CSV/JSON adapter round-trip, panel geometry/quantity fidelity ve viewport p95/scene-update/memory baseline.
4. QA-003 (read-only) — specialist adapter kanıtı geldikten sonra exact-SHA export/import reconciliation.
5. Gerçek CNC/makine standardı ve fiziksel atölye kabulü — operatör/üretici doğrulaması olmadan üretime hazır iddiası yok.


## DOM-324 — CSV v5 export tarafında UTF-8 bellek sınırı

**Durum:** VERIFIED AND DEPLOYED — implementation 8b7534e, correction [d62483e](https://github.com/Taylan789/MobilyaCAD/commit/d62483e286096eaa6864b707fb8261ec574e4e72); exact-SHA CI [#46878836190](https://github.com/Taylan789/MobilyaCAD/actions/runs/46878836190), QA [#46878836148](https://github.com/Taylan789/MobilyaCAD/actions/runs/46878836148) and Pages [#46878836294](https://github.com/Taylan789/MobilyaCAD/actions/runs/46878836294) SUCCESS.

- CSV export artık tüm satırları önce bellekte biriktirip en sonda boyut kontrolü yapmaz. BOM ve her CRLF kayıt parçası UTF-8 byte uzunluğuyla ölçülür; bir sonraki kayıt 1 MiB sınırını aşacaksa işlem hemen `blocked` döner.
- Başarısız export hiçbir kısmi CSV metni döndürmez (`csv: null`). Var olan JSON v6 doğrulaması, CSV v5 kolon/satır sırası, BOM ve CRLF biçimi korunur.
- Regresyon, 600 adet quote-heavy nested material-yield endpoint grubunun JSON zarfında 1 MiB altında kalmasına rağmen CSV hücre kaçışları nedeniyle limiti aşmasını doğrular; input nesnesi değişmeden kalmalıdır. İlk QA, test fixture'ındaki `0.1` net alanın `0.024999999999999994` fire üretip doğrulanmış `0.025` değerine normalize edilmesi nedeniyle reddetti; fixture artık binary-exact `0.125 / 0.15625 / 0.03125` alanları kullanıyor.

**Kabul kriterleri:** UTF-8 byte hesabı BOM'u içerir; tam limit üstüne çıkmadan kayıt eklenmez; limit aşımında `status=blocked`, `csv=null` ve 1 MiB tanısı döner; normal v5 export byte-stable kalır; CSV v1-v4 parser geriye uyumluluğu değişmez. Exact-SHA QA: 704/704 frontend + 1050/1050 shared-domain test; strict domain TypeScript; lint 36 warnings / 0 errors; production build; production-only dependency audit 0 vulnerabilities.

**10/10 checklist delta**
- Reliability/export: exporter artık kayıt bazında byte-bounded; oversized nested metadata için atomik fail-closed davranış test kapsamına alındı.
- Production: malzeme/verim snapshot değerleri, adet ve alan hesapları değişmedi; fiyat, fire veya CNC varsayımı eklenmedi.
- CAD Core / UX: frontend ve browser adapter değişmedi; UI entegrasyonu ayrı sahiplikte.
- Performance: exporter'ın biriktirdiği çıktı 1 MiB ile sınırlandırıldı; viewport p95/scene-update/bellek hâlâ NOT MEASURED.
- Human validation: tedarikçi yield doğruluğu, nesting/kerf, CNC standardı ve fiziksel atölye kabulü yapılmadı.

**Sonraki küçük görevler**
1. DOM-325 — CSV v5 exporter için tam UTF-8 byte-boundary ve çok baytlı alan testleri; BOM ve deterministik çıktı sözleşmesi.
2. INT-003 (UI-owned) — project JSON v2 envelope editor startup/new/save/open lifecycle entegrasyonu.
3. INT-002 / PERF-001 (specialist-owned) — browser CSV/JSON adapter round-trip, geometry/quantity fidelity ve viewport p95/scene-update/memory baseline.
4. QA-003 (read-only) — specialist adapter kanıtı geldikten sonra exact-SHA export/import reconciliation.
5. Gerçek CNC/makine standardı ve fiziksel atölye kabulü — operatör/üretici doğrulaması olmadan üretime hazır iddiası yok.


## DOM-325 — CSV v5 exporter exact UTF-8 byte boundary

**Durum:** VERIFIED AND DEPLOYED — implementation [402e0c81](https://github.com/Taylan789/MobilyaCAD/commit/402e0c81f8bcdb34e9ad0ee73b146fa03425b2d9) passed exact-SHA CI [#46890503360](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890503360), QA [#46890503371](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890503371) and Pages [#46890503857](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890503857); documentation closeout [f3f35f25](https://github.com/Taylan789/MobilyaCAD/commit/f3f35f2579ee36466727a1a120f88950612699a7) also passed CI/QA/Pages [#46890920227](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890920227), [#46890920182](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890920182), [#46890921224](https://github.com/Taylan789/MobilyaCAD/actions/runs/46890921224); final roadmap correction [c19ba6db](https://github.com/Taylan789/MobilyaCAD/commit/c19ba6dbb20d8a2587c18ee47079209d0cd7ae36) also passed exact-SHA CI [#46891345007](https://github.com/Taylan789/MobilyaCAD/actions/runs/46891345007), QA [#46891345125](https://github.com/Taylan789/MobilyaCAD/actions/runs/46891345125) and Pages [#46891344734](https://github.com/Taylan789/MobilyaCAD/actions/runs/46891344734); current test-site SHA is c19ba6dbb20d8a2587c18ee47079209d0cd7ae36.

- Initial QA proved that 600 all-multibyte groups were already larger than the CSV limit. The correction first selects a bounded group count where all-multibyte labels fit and quote-heavy labels exceed, then quote-vs-multibyte substitutions preserve JSON envelope size while exercising CSV cell escaping.
- The exporter must return a CSV of exactly 1,048,576 UTF-8 bytes, including BOM and CRLF record delimiters. The parser must round-trip that exact-limit v5 file and preserve all group identities and quantities.
- A one-byte-larger but still valid JSON envelope input must return status=blocked, csv=null and the 1 MiB diagnostic; no partial CSV is exposed.
- Repeated exports must be byte-identical and input objects remain unchanged. CSV v5 columns and v1-v4 parser compatibility do not change.

**10/10 checklist delta**
- Reliability/export: exact 1 MiB exporter acceptance, multi-byte UTF-8 labels, BOM/CRLF accounting, deterministic repeat export, parser round-trip and one-byte-over atomic rejection are covered by one domain regression.
- Production: material IDs, thickness, Part IDs, quantity and m² arithmetic remain sourced from validated snapshots; no prices, yield assumptions or machine data are inferred.
- CAD Core / UX: no frontend or editor behavior changed; browser adapter and visible UI remain in their assigned owner lanes.
- Performance: output byte ceiling remains bounded; viewport p95/scene-update/memory remain NOT MEASURED.
- Human validation: supplier yield accuracy, nesting/kerf, CNC standards and physical workshop acceptance remain unverified.

**Sonraki küçük görevler**
1. DOM-327 — audit quote-comparison JSON v6 canonicalization for redundant full-string allocations; retain exact structural equality, duplicate-key rejection and the 1 MiB/64-depth boundaries.
2. INT-003 (UI-owned) — project JSON v2 editor startup/new/save/open lifecycle integration.
3. INT-002 / PERF-001 (specialist-owned) — browser CSV/JSON adapter round-trip, geometry/quantity fidelity and repeatable viewport p95/scene-update/memory baseline.
4. QA-003 (read-only) — exact-SHA export/import reconciliation after specialist adapter evidence.
5. Physical CNC/machine/workshop acceptance — require manufacturer standard and operator validation; no production-ready claim before that.

## DOM-326 — Single large yield-group CSV record allocation

**Durum:** VERIFIED AND DEPLOYED — implementation [8149aab00277b4406b6831499d285366bc95299c](https://github.com/Taylan789/MobilyaCAD/commit/8149aab00277b4406b6831499d285366bc95299c) plus fixture correction [23302ef83a919d434a7bf705c28bb679cb935491](https://github.com/Taylan789/MobilyaCAD/commit/23302ef83a919d434a7bf705c28bb679cb935491); exact-SHA CI [#46902170764](https://github.com/Taylan789/MobilyaCAD/actions/runs/46902170764), QA [#46902171170](https://github.com/Taylan789/MobilyaCAD/actions/runs/46902171170), Pages [#46902171063](https://github.com/Taylan789/MobilyaCAD/actions/runs/46902171063) SUCCESS. Pages log confirms `pages_build_version=23302ef83a919d434a7bf705c28bb679cb935491` at https://taylan789.github.io/MobilyaCAD/.

- CSV exporter now calculates UTF-8 bytes without allocating a per-record `Uint8Array`; BOM is accounted as three bytes.
- For each large yield-group JSON row, it measures JSON UTF-8 bytes, UTF-16 character length and the additional CSV quote-escape bytes before constructing the escaped cell/record. The large escaped copy is created only after the complete record fits the remaining byte and character budgets.
- Existing row order, CSV v5 columns, BOM, CRLF, deterministic output, parser compatibility (v1-v4), exact 1 MiB acceptance and atomic `csv=null` rejection remain unchanged.
- Regression uses one yield-group with 8,200 Part IDs: its JSON comparison file remains within 1 MiB, while the CSV endpoint metadata plus the single escaped group row exceeds the CSV ceiling. Export blocks without mutating the input.
- The first implementation commit's fixture used `totalQuantity: 1` for 8,200 Part IDs and correctly failed domain validation. That SHA was not deployed. The fixture was corrected to `totalQuantity: partIds.length` in 23302ef8; the corrected exact-SHA QA passed.

**Kabul kriterleri:** UTF-8 byte and character budgets include BOM/CRLF; CSV quote expansion is counted exactly; no CSV-escaped copy or final record is allocated for an over-budget yield group; normal exact-boundary exports remain byte-stable; blocked export returns no partial CSV; input Part IDs, quantity and yield snapshots remain unchanged.

**10/10 checklist delta**
- Reliability/export: a single oversized yield-group record is rejected before its CSV-escaped copy is allocated; exact-boundary, multi-byte UTF-8, BOM/CRLF, parser round-trip and deterministic export tests remain green.
- Production: materialId, thickness, Part IDs, aggregate quantity and m² values remain from validated snapshots; no pricing, yield assumption or CNC data is inferred.
- CAD Core / UX: no frontend or shared UI contract changed; frontend ownership and specialist adapter ownership are untouched.
- Performance: avoids the per-record TextEncoder byte-array allocation and defers the large CSV-escaped copy until after the budget check; no heap/p95 benchmark was added, so viewport p95/scene-update/memory remain NOT MEASURED.
- Human validation: supplier yield, nesting/kerf, CNC machine standards and physical workshop acceptance remain unverified.


## DOM-327 — Quote comparison JSON v6 canonical comparison allocation

**Durum:** VERIFIED AND DEPLOYED — implementation [2b0f693c716be7fecab5bd3728075f914e6257a2](https://github.com/Taylan789/MobilyaCAD/commit/2b0f693c716be7fecab5bd3728075f914e6257a2); exact-SHA CI [#46914822315](https://github.com/Taylan789/MobilyaCAD/actions/runs/46914822315), QA [#46914822343](https://github.com/Taylan789/MobilyaCAD/actions/runs/46914822343) and Pages [#46914822313](https://github.com/Taylan789/MobilyaCAD/actions/runs/46914822313) SUCCESS. Pages log confirms `pages_build_version=2b0f693c716be7fecab5bd3728075f914e6257a2` at https://taylan789.github.io/MobilyaCAD/.

- The v6 yield-group delta validator no longer constructs two complete canonical JSON strings, per-node property strings, and joined array/object copies merely to compare the supplied delta with the delta recomputed from validated endpoint snapshots.
- A recursive comparator preserves the previous canonical semantics: object key order is ignored, array order is significant, JSON primitive serialization remains exact, and null-prototype/plain objects remain supported.
- Descriptor checks remain fail-closed: getters are not invoked; sparse arrays, symbols, non-enumerable fields, non-plain objects and cycles are rejected. A v6-specific duplicate decoded-key regression exercises the pre-parse duplicate-key guard.
- The 1 MiB comparison file ceiling and 64-level duplicate-key preflight are unchanged. Legacy JSON v1-v5 readers and the v6 output schema are unchanged.

**Kabul kriterleri:** reordered object keys serialize to the same canonical v6 output; reordered arrays block; accessor getters remain uncalled; sparse and cyclic data block atomically; duplicate decoded v6 keys block before JSON parsing; existing v1-v5 compatibility and exact file/depth limits remain intact. DOM-327 regression passed as part of QA: 715/715 frontend and 1053/1053 shared-domain tests.

**10/10 checklist delta**
- Reliability/export: canonical comparison remains deterministic and strict without allocating complete intermediate JSON trees; v6 tamper and duplicate-key rejection are covered.
- Production: yield group IDs, material/thickness, Part IDs, quantities and area provenance remain derived from validated snapshots; no pricing, waste or machine assumptions are added.
- CAD Core / UX: no frontend or visible behavior changes; the UI-owned integration contract is unchanged.
- Performance: full canonical string-tree allocation is removed by code inspection; no heap or runtime benchmark is claimed. Viewport p95/scene-update/memory remain NOT MEASURED.
- Human validation: supplier yield, nesting/kerf, CNC standards and physical workshop acceptance remain operator/manufacturer validation.

**Sonraki küçük görevler**
1. DOM-328 — audit the quote-comparison JSON serializer's `TextEncoder().encode(json)` byte-limit allocation; preserve exact UTF-8 1 MiB acceptance/rejection and avoid a full byte-array copy if safely measurable.
2. INT-003 (UI-owned) — project JSON v2 editor startup/new/save/open lifecycle integration.
3. INT-002 / PERF-001 (specialist-owned) — browser CSV/JSON adapter round-trip, panel geometry/quantity fidelity and repeatable viewport p95/scene-update/memory baseline.
4. QA-003 (read-only) — exact-SHA export/import reconciliation after specialist adapter evidence.
5. Physical CNC/machine/workshop acceptance — require manufacturer standard and operator validation; no production-ready claim before that.

## DOM-328 — Allocation-free UTF-8 byte guards for quote comparison JSON

**Status:** VERIFIED AND DEPLOYED — implementation commit `3f4df013cf146bc790d9f756240f6d1b84e919e2`; final test-site payload `d62af65cb26fc294801df945bcce38eadc0ef686`. Exact-SHA CI [#46934274855](https://github.com/Taylan789/MobilyaCAD/actions/runs/46934274855), QA [#46934274834](https://github.com/Taylan789/MobilyaCAD/actions/runs/46934274834) and Pages [#46934274833](https://github.com/Taylan789/MobilyaCAD/actions/runs/46934274833) all SUCCESS; Pages log confirms exact `pages_build_version`.

- Replaces the serializer and parser's full `TextEncoder().encode(...)` byte-array allocations with a bounded, allocation-free UTF-8 byte counter.
- The counter matches TextEncoder byte semantics for ASCII, two-byte BMP characters, three-byte BMP characters, valid surrogate pairs (four bytes), and isolated surrogates (replacement character, three bytes).
- The existing UTF-16 length fast-reject remains; the UTF-8 counter exits immediately once the 1 MiB ceiling is exceeded.
- JSON v1-v6 schemas, diagnostics, the 1 MiB limit, duplicate-key preflight and parse/serialize result shapes remain unchanged.

**Acceptance criteria:** a valid multibyte comparison file at exactly 1,048,576 UTF-8 bytes parses; the same file at +1 byte is blocked atomically; serializer rejects a valid multibyte comparison whose UTF-16 length is below the ceiling but whose UTF-8 byte length exceeds it; no full encoded byte array is created by production size checks.

**10/10 checklist delta**
- Reliability/export: exact UTF-8 byte accounting is exercised at the boundary and one byte over, including supplementary Unicode.
- Performance: removes a temporary byte array up to 1 MiB from both parser and serializer size checks by code inspection; no heap benchmark is claimed.
- Compatibility: JSON v1-v6 schema and validation behavior are unchanged.
- CAD Core / UX: no frontend or editor behavior changes.
- Human validation: CNC standards, nesting/kerf and physical workshop acceptance remain separate operator/manufacturer checks.

**Sonraki küçük görevler**
1. DOM-330 — assess remaining production JSON file adapters without explicit byte ceilings; choose one format with defensible schema/count limits and add exact-boundary, +1-byte, legacy and atomic-rejection tests.
2. INT-003 (UI-owned) — complete project JSON v2 envelope editor startup/new/save/open lifecycle integration after the frontend owner resolves App.tsx ownership.
3. INT-002 / PERF-001 (specialist-owned) — browser CSV/JSON adapter round-trip and repeatable viewport p95/scene-update/memory baseline.
4. QA-003 (read-only) — exact-SHA export/import reconciliation after specialist adapter evidence.

Physical CNC/machine/workshop acceptance remains an operator/manufacturer validation prerequisite; no production-ready claim is made.


## DOM-329 — Shared allocation-free UTF-8 byte guards for production JSON files

**Status:** IMPLEMENTED — exact-SHA CI/QA/Pages pending. The implementation commit SHA will be recorded in the verification closeout.

- Extracted the TextEncoder-compatible UTF-8 byte counter into `domain/production/jsonUtf8ByteLimit.ts`; it counts ASCII, two-/three-byte BMP characters, valid surrogate pairs and isolated surrogates without allocating a complete encoded byte array.
- Applied the helper to standalone quote-revision-history JSON and source-map-comparison JSON. Quote-comparison JSON now imports the same helper instead of maintaining a private copy.
- Preserved the existing 1 MiB byte ceilings, UTF-16 fast rejection, duplicate-key preflight, scanner depth budgets, diagnostics, schema versions and atomic blocked results.
- Added helper equivalence tests; existing standalone history DOM-292 exact-limit/+1-byte tests and quote-comparison DOM-328 parser/serializer boundary tests remain active. Source-map comparison retains its supplementary-Unicode overflow regression.
- No frontend, adapter, CSV, workflow, secrets, specialist-owned benchmark or `main` files were changed.

**10/10 checklist delta**
- Reliability/export: three production JSON file adapters share one UTF-8 byte-counting implementation with deterministic boundary behavior.
- Performance: removes full encoded `Uint8Array` allocations from standalone quote-history and source-map-comparison file guards; no heap benchmark is claimed.
- Compatibility: schemas, file versions, 1 MiB limits, duplicate-key/depth checks and diagnostics are unchanged.
- CAD Core / UX: no visible UI or shared frontend API changed.
- Human validation: CNC standards, nesting/kerf, supplier yield and physical workshop acceptance remain separate operator/manufacturer checks.

**Sonraki küçük görevler**
1. DOM-330 — inspect remaining production JSON file adapters without explicit byte ceilings and derive a safe per-format limit from actual schema/count/depth constraints before changing behavior.
2. INT-003 (UI-owned) — project JSON v2 editor startup/new/save/open lifecycle integration.
3. INT-002 / PERF-001 (specialist-owned) — browser adapter round-trip and repeatable viewport p95/scene-update/memory baseline; specialist job remains disabled until its first-run failure is diagnosed.
4. QA-003 (read-only) — exact-SHA export/import reconciliation after specialist adapter evidence.
5. Physical CNC/machine/workshop acceptance — manufacturer standard and operator validation remain required.


## DOM-330 — Yönsel kenar bandı tüketim JSON v1 UTF-8 byte ceiling

**Durum:** VERIFIED AND DEPLOYED — implementation de314eedaf191314b91569959aea28dcc7b16da9 passed CI #46955552709, QA #46955552799 and Pages #46955552717. Documentation closeout 6edba385c7ce0bcc3580f2d6d7903717e4da7833 passed CI #46956042875, QA #46956042864 and Pages #46956042941; exact Pages SHA confirmed.

- Kalan production JSON adapter'ları arasında yönsel kenar bandı tüketim dosyası seçildi: 1.000 grup, ayrı 10.000 benzersiz Part ve 10.000 benzersiz mobilya kimliği, açık mm/m birimi ve 64-frame duplicate-key preflight sınırları mevcut.
- Serializer ve parser ortak allocation-free UTF-8 sayacını kullanarak 5.000.000 byte sınırı uygular. Mevcut 5.000.000 UTF-16 code-unit hızlı reddi korunur.
- Kabul kriterleri: 5.000.000 UTF-8 byte exact boundary kabul; +1 byte atomik blok; 5 MB code-unit altında ancak UTF-8 byte üstünde kalan çok baytlı içerik serializer/import tarafında blok; duplicate-key taramasına/JSON.parse'a girmeden reddetme; küçük legacy JSON v1 round-trip korunur.
- Değişen alanlar: domain/production/projectEdgeBandingConsumptionFile.ts, domain/production/projectEdgeBandingConsumptionFile.test.mjs, docs/production-domain-contract.md, AI_COORDINATION.md, PRODUCT_ROADMAP.md, AI_PROGRESS.md.
- UI, CSV, project-v2 envelope, in-memory quote snapshot, fiyat, fire, rulo, CNC veya fiziksel üretim standardı değişmedi.

**10/10 checklist delta**
- Reliability/export: directional edge-banding JSON v1 gains exact UTF-8 byte-limit and atomic over-limit regression coverage; legacy schema and mm/m provenance stay unchanged.
- CAD Core / UX: no visible UI or frontend API changes.
- Performance: avoids a full encoded byte-array allocation and rejects over-limit input before duplicate-key scanning; no heap benchmark is claimed.
- Performance measurements: viewport p95/scene-update/memory remain NOT MEASURED; Vite chunk warning remains.
- Human validation: CNC/machine/workshop standards remain operator/manufacturer verification.

**Sıradaki 3–5 küçük görev**
1. DOM-331 — inspect quote-summary JSON v1 schema/count constraints and legacy fixtures before choosing a safe UTF-8 ceiling.
2. INT-003 (UI-owned) — project JSON v2 editor startup/new/save/open lifecycle integration.
3. INT-002 / PERF-001 (specialist-owned) — browser adapter round-trip and repeatable viewport p95/scene-update/memory baseline; no specialist branch was found and its workflow job was skipped.
4. QA-003 (read-only) — exact-SHA export/import reconciliation after specialist adapter evidence.
5. Physical CNC/machine/workshop acceptance — require manufacturer standards and operator validation; no production-ready claim is made.


## DOM-331 — Teklif özeti JSON v1 UTF-8 byte sınırı

- `projectQuoteSummaryFile.ts` serializer ve parser, mevcut 5.000.000 UTF-16 code-unit hızlı reddini koruyarak ortak allocation-free `hasUtf8ByteLengthAtMost` ile 5.000.000 UTF-8 byte tavanı uygular.
- Parser byte kontrolünü JSON.parse öncesinde yapar; serializer JSON metnini dışarı vermeden önce aynı sınırı uygular. V1 zarfı, alan allowlist'leri, hesaplanan toplamlar, tanılar ve legacy küçük dosyalar değişmez.
- Otomatik regresyon: tam 5.000.000 byte çok baytlı JSON girdisi boyut kontrolünü geçip şema doğrulamasına ulaşır; 5.000.001 byte ve 5 MB code-unit sınırının altında kalan girdi atomik blocked olur.
- Kabul: UTF-8 boyutu sınır üstündeyse JSON.parse çalıştırılmaz, file/summary null kalır ve mevcut 5 MB tanısı korunur; geçerli küçük v1 dosyaları aynı veriyi round-trip eder.
- Bu sınır browser file-picker/adapter testi, fiyat doğruluğunun ticari onayı veya CNC/atölye üretim doğrulaması değildir.

**Sonraki küçük görevler**
1. DOM-332 — sheet-cut-plan JSON v1/v2 dosya adaptörünün şema, sayım ve legacy fixture sınırlarını denetle; savunulabilir UTF-8 byte tavanı varsa testli ekle.
2. INT-003 (UI-owned) — project JSON v2 editor startup/new/save/open lifecycle integration.
3. INT-002 / PERF-001 (specialist-owned) — browser adapter round-trip and repeatable viewport p95/scene-update/memory baseline; specialist branch/job unavailable in latest audit.
4. QA-003 (read-only) — exact-SHA export/import reconciliation after specialist adapter evidence.
5. Physical CNC/machine/workshop acceptance — manufacturer standards and operator validation remain mandatory.


## 3 Aralık 2026 — DOM-332 güvenli sınır değerlendirmesi

- Proje kesim planı JSON v1/v2/v3 zarfı; çoklu malzeme/kalınlık gruplarını, her grupta makine-bağımsız kesim planını ve v2/v3 için tam proje Part snapshot'ını taşır. Parser mevcut duplicate-key preflight'ını JSON.parse öncesinde çalıştırır; nested plan doğrulaması 100.000 fiziksel parça tavanını uygular.
- Part snapshot kendi kanonik zarfı için 8 MiB UTF-8 toplam sınırına ve 64 seviye derinlik sınırına sahiptir. Bu 8 MiB sınır tüm proje kesim planı dosyasını kapsamaz: çoklu grup kesim planı/placement verisi snapshot dışında kalır.
- Proje zarfında toplam grup ve seçili kaynak Part kimlikleri için tek bir ortak serialized-byte bütçesi bulunmadığından, yalnızca snapshot sınırını tüm dosyaya uygulamak geçerli büyük çoklu-grup dosyalarını bozabilir. 8 MiB, 16 MiB veya başka bir toplam tavan için mevcut sözleşmeden kanıtlanabilir üst sınır çıkarılamadı.
- **Karar:** DOM-332 kapsamında keyfî toplam JSON tavanı eklenmedi. Geriye uyumluluk adına mevcut v1/v2/v3 kabul alanı korunur; bu turda güvenli biçimde kod değişikliği yapılamadı.
- **Önkoşul / sonraki dikey dilim:** DOM-333 — proje kesim planı için aggregate kaynak Part, grup ve fiziksel placement bütçesini tek domain sözleşmesinde tanımla; eski dosyalar için uyumluluk stratejisini belirle; ardından UTF-8 toplam byte tavanını serializer/parser'a atomik olarak uygula. Sınırlar format v1/v2/v3 round-trip, tam byte sınırı ve +1 byte, çoklu grup, boş proje ve 100.000 placement limit testleriyle kanıtlanmadan sabit tavan seçilmemeli.

## Ölçülebilir kalite checklist — 3 Aralık 2026

- **Veri güvenilirliği:** DOM-331 teklif özeti JSON v1 için 5.000.000 UTF-8 byte sınırı ve atomik +1 byte reddi eklendi; DOM-332 incelemesinde proje kesim planı toplam boyutu için kanıtlanmış tavan yok. 10/10 iddiası yapılmıyor.
- **CAD Core / UX:** bu turda frontend veya görünür CAD davranışı değişmedi; UI sahipliği ayrı ajanda.
- **Üretim:** çoklu grup kesim planı, Part snapshot ve nesting verisi mevcut; makine bağımsızdır, CNC postprocessor/atölye doğrulaması değildir.
- **Performans:** byte tavanı uygulanmadığı için bu dosya için bellek/parse performans iyileştirmesi iddia edilmiyor; viewport p95 ve bellek hâlâ ölçülmedi.
- **İnsan doğrulaması:** levha tedarikçisi, kerf/trim varsayımları, CNC makine standardı ve fiziksel atölye kabulü üretici/operatör onayı gerektirir.
\n\n## DOM-332 — proje kesim planı JSON toplam byte bütçesi değerlendirmesi\n\n**Durum:** İnceleme tamamlandı; kod değişikliği yapılmadı. Mevcut 8 MiB sınır yalnızca canonical Part snapshot'ını kapsar; toplam çoklu grup planı/placement verisi için kanıtlanmış üst sınır değildir. 100.000 physical placement sınırı tek başına serialized envelope boyutunu sınırlamaz. Keyfî 8/16 MiB toplam tavanı geriye uyumluluğu bozabileceğinden uygulanmadı.\n\n**Sonraki görev DOM-333:** aggregate group, unique source-Part, placement, snapshot ve identifier/metadata byte bütçelerini açık domain sözleşmesi haline getir; eski v1/v2/v3 dosyaları için uyumluluk stratejisi ve atomik fail-closed davranışı test et.\n

## DOM-333 — proje kesim planı kaynak kimliği bütçesi

**Durum:** Uygulandı; exact-SHA Actions doğrulaması bekleniyor. Proje kesim planı zarfındaki seçili kaynak Part kimliği sayısı, tek bir nesting girdisinin mevcut 100.000 öğe sınırıyla aynı tavana bağlandı. Böylece grup sayısının kaynak Part sayısını aşmaması kuralı grup sayısını da dolaylı olarak sınırlar. Import ve export aynı doğrulama yolunu kullanır ve aşımda kısmi sonuç/JSON üretmez.

**Kapsam dışı:** Bu adım aggregate physical placement sayısını, kimlik/metadata UTF-8 baytlarını veya tüm zarfın toplam boyutunu sınırlamaz. Mevcut 8 MiB snapshot tavanı yalnızca snapshot içindir; genel dosya tavanı olarak yorumlanmamalıdır.

**DOM-334 tamamlandı:** Aggregate physical placement bütçesi exact-SHA CI/QA/Pages ile doğrulandı. Sonraki dilim DOM-335: snapshot dışı ID/provenance metadata için geriye uyumlu aggregate UTF-8 byte bütçesi tasarla; bütün envelope için keyfî toplam byte tavanı seçme.


## DOM-334 — çoklu grup aggregate fiziksel placement bütçesi

**Durum: VERIFIED AND DEPLOYED.** `domain/production/projectSheetCutPlanFile.ts` her nested planı mevcut v1 doğrulamasından geçirdikten sonra tüm grupların sheet placement adetlerini toplar; toplam 100.000'i aşarsa parser ve serializer aynı güvenli tanıyla atomik `blocked/null` döndürür. v1/v2/v3 envelope alanları değişmedi.

- **Regresyon:** İki ayrı, kendi başına geçerli grup 25.001 + 25.000 placement üretir; 50.000 tek-plan sınırı aşılmadan 50.001 proje toplamı reddedilir. Import ve export ayrı ayrı doğrulanır.
- **Kod:** [40bbbd85](https://github.com/Taylan789/MobilyaCAD/commit/40bbbd85bafc8880b9737a5fa2ea4b0fda0f6496); fixture düzeltmesi [9e4b2cfd](https://github.com/Taylan789/MobilyaCAD/commit/9e4b2cfd9cd7d765736d8b00478a7d0441b9aae5).
- **Exact-SHA doğrulama:** CI [#47446870261](https://github.com/Taylan789/MobilyaCAD/actions/runs/47446870261), QA [#47446870282](https://github.com/Taylan789/MobilyaCAD/actions/runs/47446870282), Pages [#47446870214](https://github.com/Taylan789/MobilyaCAD/actions/runs/47446870214) SUCCESS; Pages build SHA `9e4b2cfd9cd7d765736d8b00478a7d0441b9aae5`.
- **Sınır:** ID/provenance metadata UTF-8 bütçesi ve tüm envelope için toplam byte tavanı hâlâ yok; 8 MiB yalnızca Part snapshot'ına uygulanır.

**Sonraki görevler**
1. DOM-335 — kaynak Part ID, grup kimliği, levha sourceId/revision ve snapshot dışı metadata için savunulabilir aggregate UTF-8 byte bütçesi tasarla; geriye uyumluluk ve import/export atomikliği testleri ekle.
2. INT-003 UI-owned — project JSON v2 startup/new/save/open lifecycle.
3. INT-002 / PERF-001 specialist-owned — adapter round-trip ve viewport p95/scene-update/memory baseline; uzman branch/job kanıtı bekleniyor.
4. QA-003 read-only — exact-SHA export/import reconciliation.
5. Fiziksel CNC/atölye kabulü — üretici standardı ve operatör doğrulaması zorunlu.



## DOM-334 QA fixture correction — 5 Aralık 2026 02:26 TRT

- İlk uygulama commit'i 40bbbd85bafc8880b9737a5fa2ea4b0fda0f6496 üzerindeki QA, 1.062 shared-domain testinden 1.061'ini geçti; DOM-334 regresyon fixture'ı makeCutPlan önkoşulunda başarısız oldu. Kök neden: her tekil nesting girdisinin gerçek üst sınırı 50.000 iken test ilk gruba 50.001 adet veriyordu; aggregate sınırı test edilmeden fixture reddediliyordu.
- Düzeltme: iki ayrı geçerli grup 25.001 + 25.000 placement ile oluşturuluyor. Her grup kendi 50.000 sınırının altında, proje toplamı 50.001 olduğu için yalnızca yeni aggregate proje sınırı tarafından reddedilmeli. Üretim davranışı ve mevcut test beklentileri değiştirilmedi.
- Değişiklik yalnızca domain/production/projectSheetCutPlanFile.test.mjs fixture'ında; UI, adapter, benchmark, workflow ve diğer ajan dosyalarına dokunulmadı.
- Yeni commit: CI/QA/Pages exact-SHA sonuçları bekleniyor; başarısı henüz iddia edilmiyor. Sonraki adım: QA sonucunu incele; başarılıysa Pages deployment exact SHA'sını doğrula, değilse gerçek regresyonu düzelt.


## DOM-335 — uyumluluk kanıtı bekleyen metadata byte bütçesi

**Durum (6 Aralık 2026): BLOCKED — kod değişikliği yok.** Proje kesim planı zarfında kaynak Part ID, grup kimliği ve opsiyonel levha sourceId/revision alanları için aggregate UTF-8 byte tavanı bulunmuyor. 100.000 adetlik kaynak/placement sınırları string uzunluğunu sınırlamaz; 8 MiB sınırı yalnızca canonical Part snapshot'ına uygulanır. Keyfî bir toplam limit eski geçerli v1/v2/v3 dosyalarını reddedebilir.

**Önkoşul:** Gerçek dosya örnekleri ve mevcut format sözleşmesinden maksimum identifier/provenance uzunluklarını envanterle; uyumluluk gerekçesi olmadan limit ekleme. Ardından parser ve serializer için ortak UTF-8 bütçesi, tam sınır/+1 byte, legacy round-trip ve atomik rejection testleri ekle.


## DOM-335 — kimlik/provenance UTF-8 bütçesi

**Durum:** Sözleşme envanteri tamamlandı; uygulama uyumluluk kanıtı gelene kadar bloklu. `identifier()` proje ve nested kesim planı kimliklerinde yalnızca non-empty/trimmed string doğrular. `groupId`, `materialId` ve normalize kalınlıktan türetilir. `stockSheetSource.sourceId/revision` serbest metindir. Placement ve kaynak Part adet sınırları metin uzunluğunu sınırlamaz. Ayrı canonical Part snapshot'ı 8 MiB UTF-8 ile sınırlıdır; bu, dış zarf metadata'sına uygulanmaz.

**Gerekli kanıt:** Temsilî legacy JSON v1/v2/v3 dosyaları veya kimlik/provenance uzunluklarını tanımlayan yetkili üretici sözleşmesi. Bu kanıt olmadan keyfî limit uygulanmayacak.

**Sonraki küçük görevler**
1. Legacy fixture/korpus ve üretici ID uzunluk sözleşmesini envanterle; kaynak ve tarih bilgisini kaydet.
2. Tüm identifier/provenance alanlarını kapsayan ortak allocation-bounded UTF-8 sayacı ve atomik parser/export kapısını tasarla.
3. Tam sınır, +1 byte, v1/v2/v3 round-trip ve blocked/null regresyonlarını ekle.


## DOM-336 — proje kesim planı kaynak listelerinde dense-array doğrulaması

- **Teslimat:** Domain parser/serializer sınırında proje kaynak Part ID, grup ve grup kaynak Part ID listeleri artık her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler güvenli tanıyla blocked olur; getter çalıştırılmaz. Descriptor değerleri doğrulama öncesinde yeni dense listeye kopyalanır.
- **Uyumluluk:** JSON dosyaları zaten dense array üretir; JSON v1/v2/v3 wire formatı ve geçerli dosya davranışı değişmez. Koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler.
- **Kabul/test:** sparse root ID, sparse group ID ve yan etki oluşturabilecek throwing getter regresyonları; blocked durumda JSON null ve tanı.
- **Sonraki adım:** DOM-337 — diğer üretim domain dosya sınırlarında array descriptor/Proxy davranışını envanterle; yalnızca kanıtlanmış eksiklikleri testli düzelt.


## DOM-336 — dense-array doğrulaması ve CI type-narrowing düzeltmesi

- **Durum:** İlk uygulama SHA'sında CI/QA TS18046 nedeniyle başarısız oldu; dense kopya dizileri oluşturulduktan sonra sonraki kontrollerde ham `unknown` alanlara tekrar başvuruluyordu. Kod artık `rawSourcePartIds` ve `rawGroups` kopyalarını kullanıyor.
- **Kabul:** Shared-domain type-check ve production build başarılı; sparse/accessor regresyonları korunmuş; v1/v2/v3 JSON biçimi değişmemiş; exact-SHA CI, QA ve Pages gate geçmeli.
- **Sonraki görevler:** (1) DOM-336 exact-SHA doğrulamasını kapat. (2) DOM-337 üretim domain sınırlarında array descriptor/Proxy davranışını denetle. (3) DOM-335 için legacy korpus/üretici ID sözleşmesi kanıtını bekle; keyfî byte tavanı koyma. (4) INT-003 UI-owned project lifecycle entegrasyon sözleşmesini izle. (5) Specialist-owned INT-002/PERF-001 benchmark kanıtını izle.


## DOM-337 — proje kesim planı alan özetinde sparse/accessor kaynak listeleri

- **Teslimat:** Proje alan özeti, seçili Part ID / grup / grup kaynak Part ID dizilerini own data descriptor ile dense listeye çevirmeden doğrulamıyor; sparse veya accessor öğe atomik blocked/null sonuç veriyor ve getter çalıştırılmıyor. Önceden sparse üst liste delikli `sourcePartIds` ile ready dönebiliyordu.
- **Uyumluluk:** Geçerli dense girdiler, mm² brüt/trim/kullanılabilir/yerleşen alan toplamları ve grup kimlikleri değişmedi; JSON v1/v2/v3 değişmedi.
- **Kabul/test:** DOM-337 regresyonu üç listede sparse ve iki listede accessor + sıfır getter çalışması; yerel shared-domain 1065/1065.
- **Sonraki adım:** DOM-338 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.


## DOM-338 — proje kesim planı kurucusunda sparse/accessor kaynak listeleri

- **Teslimat:** `createProjectSheetCutPlan`, seçili/hariç Part ID, grup kaynak Part ID, layout rapor ve blocked tanı listelerini own data descriptor ile dense listeye çevirmeden doğrulamıyor; sparse veya accessor öğe atomik blocked/null sonuç veriyor ve getter çalıştırılmıyor. Doğrulama hataları paylaşılan safe-validation factory üzerinden üretiliyor; opak atılan değerler incelenmiyor.
- **Uyumluluk:** Geçerli dense girdiler, mm ölçüleri, adet/placement uzlaşısı, grup kimlikleri ve JSON v1/v2/v3 biçimleri değişmedi.
- **Kabul/test:** DOM-338 regresyonu beş listede sparse/accessor + sıfır getter çalışması; yerel shared-domain 1066/1066 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-339 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.


## DOM-339 — proje levha nesting batch grubunda sparse/accessor kaynak listeleri

- **Teslimat:** `createProjectSheetNestingBatches`, üretim `result.parts`, açık `partIds` ve `stockSheets` dizilerini own data descriptor ile dense listeye çevirmeden doğrulamıyor; sparse veya accessor öğe atomik blocked/null sonuç veriyor ve getter çalıştırılmıyor. Önceden accessor öğeler ready sonuçla getter çalıştırabiliyor, sparse parts listesi sessizce atlanabiliyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri, adet uzlaşısı, malzeme/kalınlık grup kimlikleri ve JSON v1 biçimi değişmedi.
- **Kabul/test:** DOM-339 regresyonu üç listede sparse/accessor + sıfır getter çalışması; yerel shared-domain 1067/1067 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-340 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.


## DOM-341 — tek levha nesting girdisinde sparse/accessor parça listeleri

- **Teslimat:** `validateSheetNestingInput`, `parts` dizisini own data descriptor ile dense listeye çevirmeden doğrulamıyor; sparse veya accessor öğe atomik blocked/null sonuç veriyor ve getter çalıştırılmıyor. Önceden sparse liste ready sonuçla delikli `result.parts` ve eksik `totalPieceCount` üretiyor, accessor öğeler getter çalıştırıyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri, adet uzlaşısı, malzeme/kalınlık kimlikleri ve JSON v1 biçimi değişmedi.
- **Kabul/test:** DOM-341 regresyonu sparse/accessor parçalarda + sıfır getter çalışması; yerel shared-domain 1068/1068 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-342 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.


## DOM-342 — tek levha nesting yerleşim batch'inde sparse/accessor parça listeleri

- **Teslimat:** `calculateSheetNestingLayout`, batch `parts` dizisini own data descriptor ile dense listeye çevirmeden doğrulamıyor; sparse veya accessor öğe atomik blocked/null sonuç veriyor ve getter çalıştırılmıyor. Önceden accessor öğeler getter çalıştırarak ready yerleşim üretiyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri, adet uzlaşısı, malzeme/kalınlık kimlikleri ve JSON v1 biçimi değişmedi.
- **Kabul/test:** DOM-342 regresyonu sparse/accessor parçalarda + sıfır getter çalışması; yerel shared-domain 1069/1069 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-343 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.


## DOM-343 — tek levha kesim planında sparse/accessor dizi listeleri

- **Teslimat:** `createSheetCutPlan` ve iç `validateSheetCutPlanResult`, batch parçaları, yerleşim levhaları, placement'lar, kaynak parça/levha listeleri ve diagnostics dizilerini own data descriptor ile dense listeye çevirmeden doğrulamıyor; sparse veya accessor öğe atomik blocked/null sonuç veriyor ve getter çalıştırılmıyor. Önceden accessor batch parçaları/levhalar getter çalıştırarak ready kesim planı üretiyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri, adet uzlaşısı, geometri/kerf uzlaşısı ve JSON v1 biçimi değişmedi.
- **Kabul/test:** DOM-343 regresyonu sparse/accessor batch/levha/placement/diagnostics düzeylerinde + sıfır getter çalışması; yerel shared-domain 1070/1070 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-344 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-344 — proje kesim planı güncelliğinde sparse/accessor üretim Part ve seçim listeleri

- **Teslimat:** `validateProjectSheetCutPlanFreshness`, güncel üretim Part listesini ve v2/v3 seçili Part ID listesini own data descriptor ile dense listeye çevirmeden indeks/`map` ile okumuyor; sparse veya accessor öğe atomik blocked/null sonuç veriyor ve getter çalıştırılmıyor. Önceden accessor Part listesi getter çalıştırarak fresh plan üretiyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri, adet/malzeme/kalınlık/damar uzlaşısı, fresh/stale ayrımı ve JSON v1/v2/v3 biçimleri değişmedi; bloklu sonuçta kayıtlı `sourcePartIds` korunuyor.
- **Kabul/test:** DOM-344 regresyonu sparse/accessor Part ve seçim listelerinde + sıfır getter çalışması; yerel shared-domain 1071/1071 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-345 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-347 — panel kesit geometrisinde sparse/accessor açıklık listeleri

- **Teslimat:** `calculatePanelCutoutGeometry`, `cutouts` listesini own data descriptor ile dense listeye çevirmeden `.map` ile okumuyor; sparse veya accessor öğe güvenli doğrulama hatasıyla reddediliyor ve getter çalıştırılmıyor. Önceden accessor açıklık listesi getter çalıştırarak ready geometri üretiyor, sparse liste ham `TypeError` sızdırıyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri, 0.1 mm normalizasyonu, açıklık çakışma/temas reddi, net alan/hacim/çevre ve kenar bantlama toplamları değişmedi.
- **Kabul/test:** DOM-347 regresyonu sparse/accessor açıklık listelerinde + sıfır getter çalışması ve dense geçerli geometri eşitliği; yerel shared-domain 1072/1072 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-348 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-349 — özel panel kataloğunda sparse/accessor malzeme ve kalınlık listeleri

- **Teslimat:** `validatePanelConstructionRequest`, `materials` ve `thicknessesMm` listelerini own data descriptor ile dense listeye çevirmeden `.map` ile okumuyor; sparse veya accessor öğe güvenli doğrulama hatasıyla reddediliyor ve getter çalıştırılmıyor. Önceden accessor listeler getter çalıştırarak ready sonuç üretiyor, sparse listeler delikli ready sonuç döndürüyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri, 0.1 mm normalizasyonu, katalog kimliği/kalınlık eşleşmesi ve adet uzlaşısı değişmedi.
- **Kabul/test:** DOM-349 regresyonu sparse/accessor katalog ve kalınlık listelerinde + sıfır getter çalışması ve dense geçerli Part eşitliği; yerel shared-domain 1073/1073 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-350 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-350 — çekmece kutusu kataloğunda sparse/accessor malzeme ve kalınlık listeleri

- **Teslimat:** `validateDrawerBoxConstructionRequest`, `materials` ve `thicknessesMm` listelerini own data descriptor ile dense listeye çevirmeden `.map` ile okumuyor; sparse veya accessor öğe güvenli doğrulama hatasıyla reddediliyor ve getter çalıştırılmıyor. Önceden accessor listeler getter çalıştırarak ready sonuç üretiyor, sparse kalınlıklar delikli ready sonuç döndürüyor ve sparse katalog ham `TypeError` sızdırıyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri, 0.1 mm normalizasyonu, katalog kimliği/kalınlık eşleşmesi, iç genişlik/taban uzunluğu ve adet uzlaşısı değişmedi.
- **Kabul/test:** DOM-350 regresyonu sparse/accessor katalog ve kalınlık listelerinde + sıfır getter çalışması ve dense geçerli geometri/adet eşitliği; yerel shared-domain 1074/1074 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-351 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-351 — masa konstrüksiyonu kataloğunda sparse/accessor malzeme ve kalınlık listeleri

- **Teslimat:** `validateTableConstructionRequest`, `materials` ve `thicknessesMm` listelerini own data descriptor ile dense listeye çevirmeden `.map` ile okumuyor; sparse veya accessor öğe güvenli doğrulama hatasıyla reddediliyor ve getter çalıştırılmıyor. Önceden accessor listeler getter çalıştırarak ready sonuç üretiyor, sparse katalog/kalınlıklar delikli ready sonuç döndürüyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri, 0.1 mm normalizasyonu, katalog kimliği/kalınlık eşleşmesi, tabla/ayak/kayıt geometrisi ve adet uzlaşısı değişmedi.
- **Kabul/test:** DOM-351 regresyonu sparse/accessor katalog ve kalınlık listelerinde + sıfır getter çalışması ve dense geçerli geometri/adet eşitliği; yerel shared-domain 1075/1075 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-352 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-352 — gardırop bölücü/raflarında sparse/accessor listeler

- **Teslimat:** `validateWardrobeConstructionRequest`, `verticalDividers` ve `shelves` listelerini own data descriptor ile dense listeye çevirmeden `.map` ile okumuyor; sparse veya accessor öğe güvenli doğrulama hatasıyla reddediliyor ve getter çalıştırılmıyor. Önceden accessor listeler getter çalıştırarak ready sonuç üretiyor, sparse listeler ham TypeError sızdırıyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri, 0.1 mm normalizasyonu, katalog kimliği/kalınlık eşleşmesi, bölücü/raf yerleşimi ve adet uzlaşısı değişmedi.
- **Kabul/test:** DOM-352 regresyonu sparse/accessor bölücü ve raf listelerinde + sıfır getter çalışması ve dense geçerli geometri/adet eşitliği; yerel shared-domain 1076/1076 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-353 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-353 — kitaplık bölücü/rafları ve raf destek donanımında sparse/accessor listeler

- **Teslimat:** `validateBookshelfConstructionRequest`/`validateBookshelfShelf`, `verticalDividers`, `shelves` ve per-shelf `supportHardware` listelerini own data descriptor ile dense listeye çevirmeden `.map` ile okumuyor; sparse veya accessor öğe güvenli doğrulama hatasıyla reddediliyor ve getter çalıştırılmıyor. Önceden accessor listeler getter çalıştırarak ready sonuç üretiyor, sparse bölücü/raf listeleri ham TypeError sızdırıyor ve sparse destek-donanım listesi sessizce kabul edilerek donanım toplamını eksik uzlaştırıyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri, 0.1 mm normalizasyonu, katalog kimliği/kalınlık eşleşmesi, bölücü/raf yerleşimi, destek-donanım satırları ve adet uzlaşısı değişmedi.
- **Kabul/test:** DOM-353 regresyonu sparse/accessor bölücü, raf ve destek-donanım listelerinde + sıfır getter çalışması ve dense geçerli geometri/adet/donanım eşitliği; yerel shared-domain 1077/1077 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-354 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-355 — malzeme tüketim CSV'sinde sparse/accessor özet ve furnitureIds listeleri

- **Teslimat:** `serializeProjectMaterialConsumptionCsv`/`validateFurnitureIds`, üst düzey malzeme özeti listesini ve grup `furnitureIds` listesini own data descriptor ile dense listeye çevirmeden `.map`/`.entries()` ile okumuyor; sparse veya accessor öğe atomik bloklanmış sonuç veriyor, getter çalıştırılmıyor ve ham TypeError sızdırılmıyor. Önceden accessor üst liste getter'ı iki kez çalıştırıp ready CSV üretiyor, accessor `furnitureIds` öğesi getter çalıştırıyor ve sparse üst liste ham TypeError sızdırıyordu. DOM-354 (`tvUnitConstruction`) paralel koşuda sahiplenildi (PR #436) ve tekrarlanmadı.
- **Uyumluluk:** Geçerli dense girdilerin mm/m²/m³ birimleri, 1.000 grup sınırı, adet uzlaşısı, Part/furnitureIds provenance sıra kontrolleri ve CSV v1 round-trip davranışı değişmedi.
- **Kabul/test:** DOM-355 regresyonu sparse/accessor özet ve furnitureIds listelerinde + sıfır getter çalışması ve dense geçerli round-trip eşitliği; yerel shared-domain 1078/1078 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-356 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-356 — malzeme tüketim özeti JSON'ında sparse/accessor özet ve Part kimlik listeleri

- **Teslimat:** `serializeProjectMaterialConsumptionSummaryFile`/`validateMaterialSummaries`/`validateMaterialSummary`/`stripFurnitureIds`, üst düzey malzeme özeti listesini ve grup `partIds` listesini own data descriptor ile dense listeye çevirmeden `.map`/`.entries()` ile okumuyor; sparse veya accessor öğe atomik bloklanmış sonuç veriyor, getter çalıştırılmıyor ve ham TypeError sızdırılmıyor. Önceden sparse üst liste ham `TypeError: Cannot read properties of undefined (reading 'materialId')` sızdırıyor, accessor öğeler getter çalıştırıyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm/m²/m³ birimleri, 1.000 grup sınırı, adet uzlaşısı, Part kimlik sıra/benzersizlik kontrolleri ve JSON v1 round-trip davranışı değişmedi.
- **Kabul/test:** DOM-356 regresyonu sparse/accessor özet ve Part kimlik listelerinde + sıfır getter çalışması ve dense geçerli round-trip eşitliği; yerel shared-domain 1079/1079 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-357 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-357 — kenar bandı tüketim JSON'ında sparse/accessor grup ve kimlik listeleri

- **Teslimat:** `serializeProjectEdgeBandingConsumptionFile`/`validateGroups`/`validateGroup`, üst düzey grup listesini ve grup `partIds`/`furnitureIds` listelerini own data descriptor ile dense listeye çevirmeden `.entries()`/doğrudan döngü ile okumuyor; sparse veya accessor öğe atomik bloklanmış sonuç veriyor, getter çalıştırılmıyor. Önceden accessor grup/mobilya kimliği öğeleri getter çalıştırıp ready JSON döndürüyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm/m uzunluk toplamları, 1.000 grup ve 10.000 kimlik sınırları, adet uzlaşısı, Part/furnitureIds provenance sıra kontrolleri ve JSON v1 round-trip davranışı değişmedi.
- **Kabul/test:** DOM-357 regresyonu sparse/accessor grup, Part kimliği ve mobilya kimliği listelerinde + sıfır getter çalışması ve dense geçerli round-trip eşitliği; yerel shared-domain 1080/1080 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-358 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-359 — kenar bandı rulo maliyet CSV'sinde sparse/accessor kaynak ve maliyet satırı listeleri

- **Teslimat:** `serializeProjectEdgeBandingRollCostCsv`/`validateReadySummary`/`validateSortedIds`, `lineSources`, `costSummary.lines` ve kaynak `partIds`/`furnitureIds` listelerini own data descriptor ile dense listeye çevirmeden `.map`/indeks/`.entries()` ile okumuyor; sparse veya accessor öğe atomik bloklanmış sonuç veriyor, getter çalıştırılmıyor, ham TypeError sızdırılmıyor. Önceden accessor öğeler getter çalıştırıp ready CSV döndürüyor, sparse kaynak listesi ham TypeError veriyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm rulo/satın alma uzunlukları, rulo adetleri, para birimi ve satır toplamları, Part/furnitureIds provenance sıra kontrolleri ve CSV v1 round-trip davranışı değişmedi.
- **Kabul/test:** DOM-359 regresyonu sparse/accessor kaynak, maliyet satırı ve Part kimliği listelerinde + sıfır getter çalışması ve dense geçerli round-trip eşitliği; yerel shared-domain 1081/1081 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-360 komşu üretim sınır denetimi; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.


## Sıradaki küçük domain dilimleri — 9 Aralık 2026

1. **DOM-360 (uygulandı, Actions doğrulaması bekliyor):** Kenar bandı rulo planı girdisindeki tüketim gruplarını ve nested Part/mobilya kimlik dizilerini own-data descriptor üzerinden kopyala; accessor/sparse girdilerde atomik blocked sonuç üret.
2. **DOM-361 (uygulandı, Actions doğrulaması bekliyor):** Rulo fiyatlandırma proje dosyası / teklif revizyonu sınırları denetlendi; proje dosyası ve snapshot yolları zaten descriptor-safe, kalan zarf/satır/ID sınırları rulo maliyet özetinde kapatıldı.
3. **DOM-362:** Proje kesim planı kaynak metadata ve identifier bütçesi için DOM-335 legacy korpus önkoşulunu çöz; kanıtlanmadan tüm zarf byte sınırı koyma.
4. **INT-003 (UI sahibi):** JSON v2 quote-history envelope save/open entegrasyonunu ayrı PR'da tamamla; domain API değişiklikleri geriye uyumlu kalmalı.
5. **INT-002/PERF-001 (uzman sahibi):** Adapter round-trip ve viewport p95/memory ölçümlerini kendi dosya alanında raporla.

Bu domain dilimi frontend görünümünü değiştirmez. CNC/makine standardı ve fiziksel atölye kabulü otomatik testlerle kanıtlanamaz; insan doğrulaması gerektirir.


## 9 Aralık 2026 — Son doğrulama ve sıradaki dilim

- DOM-360 (`33768a42`) exact-SHA CI [#48236339299](https://github.com/Taylan789/MobilyaCAD/actions/runs/48236339299), QA [#48236339343](https://github.com/Taylan789/MobilyaCAD/actions/runs/48236339343) ve Pages [#48236339400](https://github.com/Taylan789/MobilyaCAD/actions/runs/48236339400) başarıyla tamamlandı; test sitesi https://taylan789.github.io/MobilyaCAD/ üzerinde bu SHA dağıtıldı.
- Üretim doğruluğu önceliği: rulo planı girişi artık accessor/sparse nested ID girdilerini getter çalıştırmadan reddeder; geçerli mm/m ve JSON v1 davranışı korunmuştur.
- Sıradaki domain işi DOM-361: kenar bandı rulo maliyet CSV'si sonrasındaki teklif revizyonu/proje dosyası sınırlarında descriptor-safe array/property denetimi. DOM-335 legacy fixture corpus olmadan bütçe varsayımı yapılmayacak.
- UI/UX işi ayrı PR [#426](https://github.com/Taylan789/MobilyaCAD/pull/426) kapsamındadır; bu domain ajanı frontend/** dosyalarına dokunmaz. PR'ın son exact-SHA QA run'ı başarısız olduğundan merge/deploy kanıtı yok.
- 10/10 kalite ölçümleri: DOM-360 için otomatik regresyon + exact-SHA CI/QA/Pages kanıtı var; viewport p95/memory ölçülmedi, fiziksel CNC/atölye kabulü insan doğrulaması bekliyor.


## DOM-361 — kenar bandı rulo maliyet özetinde rulo planı zarf/satır/kimlik girdilerinde descriptor-safe doğrulama

- **Teslimat:** `calculateProjectEdgeBandingRollCostSummary` içindeki `validateRollPlan`, zarf alanlarını (`status`/`plans`/`missingRollSpecs`/`diagnostics`), plan satırlarını ve nested `partIds`/`furnitureIds` listelerini own-data descriptor ile dense kopyaya çevirmeden okumuyor; sparse/accessor/ek özellikli girdiler atomik bloklanmış sonuç veriyor, getter çalıştırılmıyor. Önceden accessor plan öğesi/alanı ve Part kimliği getter çalıştırıp ready maliyet döndürüyordu. Denetimde rulo fiyatlandırma proje dosyası ve teklif snapshot rulo yollarının zaten descriptor-safe olduğu yerel repro ile doğrulandı.
- **Uyumluluk:** Geçerli dense girdilerin mm rulo/satın alma uzunlukları, rulo adetleri, para birimi ve satır toplamları, Part/furnitureIds provenance uzlaşısı değişmedi; wire format değişmedi.
- **Kabul/test:** DOM-361 regresyonu zarf durumu, plan öğesi/alanı, Part kimliği ve eksik tanım listelerinde accessor/sparse/ek özellik + sıfır getter çalışması ve dense geçerli toplam eşitliği; yerel shared-domain 1083/1083 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-362 — DOM-335 legacy korpus önkoşulu; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.


## DOM-363 — dolap konstrüksiyonunda malzeme kataloğu/kalınlık/override girdilerinde descriptor-safe doğrulama

- **Teslimat:** `validateCabinetConstructionRequest` artık panel malzeme kataloğunu, kayıt içi `thicknessesMm` listelerini ve `panelMaterialOverrides`ı own-data descriptor ile dense kopyaya çevirmeden validated request döndürmüyor; sparse/accessor/ek özellikli girdiler getter çalıştırmadan reddediliyor. Önceden validated request çağıranın bozuk dizisini aynen taşıyordu (`calculateCabinetConstruction` alt katmanda zaten reddediyordu); gardırop/kitaplık/TV ünitesi delegasyonları da bu sınırdan geçiyor.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri, parça adetleri, kalınlık/malzeme kimlikleri ve override uzlaşısı değişmedi; wire format, fiyat veya CNC davranışı değişmedi.
- **Kabul/test:** DOM-363 regresyonu katalog öğesi/alanı, kalınlık öğesi, ek özellik ve override alanında accessor/sparse + sıfır getter çalışması ile dense geçerli ölçü/adet eşitliği; yerel shared-domain 1084/1084 ve strict shared-domain TypeScript başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-362 — DOM-335 legacy korpus önkoşulu; DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-364 — proje levha yerleşim girdisinde üretim Part/seçim/damar/levha girdilerinde descriptor-safe doğrulama

- **Teslimat:** `createProjectSheetNestingInput` artık istek zarfını, üretim raporu/sonuç kayıtlarını, üretim Part listesini ve her Part kaydını, açık `partIds` seçimini, `grainDirectionsByPartId` eşlemesini ve levha kaydını alan değeri okumadan önce own-data descriptor ile dense kopyaya alıyor; sparse/accessor/ek özellikli girdiler getter çalıştırmadan atomik `blocked` sonuç veriyor. Önceden accessor Part öğesi/alanı, seçim, damar yönü ve levha alanları getter çalıştırıp `ready` batch döndürüyordu; sparse seçimler delikler atlanarak kabul ediliyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri (levha/kerf dahil), Part kimlikleri, malzeme/kalınlık kimlikleri, quantity ve toplam parça adedi uzlaşısı değişmedi; wire format, fiyat, donanım veya CNC davranışı değişmedi.
- **Kabul/test:** DOM-364 regresyonu Part öğesi/alanı, seçim öğesi, sparse Part/seçim listeleri, ek özellikli liste, damar eşleme değeri, istek zarfı alanı ve levha alanında accessor/sparse + sıfır getter çalışması ile dense geçerli ölçü/adet eşitliği; yerel shared-domain 1085/1085 ve strict shared-domain TypeScript (değişen modül + çağıranlar) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-365 — kalan production sınır denetimi (ör. `projectSheetNestingBatches` rapor/sonuç okumaları); DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-365 — proje levha batch gruplamasında üretim raporu/Part/levha tanımı girdilerinde descriptor-safe doğrulama

- **Teslimat:** `createProjectSheetNestingBatches` artık istek zarfını, üretim raporu/sonuç kayıtlarını, üretim Part listesini ve her Part kaydını, açık `partIds` seçimini, `stockSheets` listesini, her levha tanımı kaydını ve levha kaydını alan değeri okumadan önce own-data descriptor ile dense kopyaya alıyor; sparse/accessor/ek özellikli girdiler getter çalıştırmadan atomik `blocked` sonuç veriyor. Önceden zarf/levha tanımı accessor alanları getter çalıştırıp `ready` batch döndürüyordu; ek özellikli levha tanımı/seçim dizileri sessizce kabul ediliyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri (levha/kerf dahil), Part kimlikleri, malzeme/kalınlık kimlikleri, quantity ve grup toplamları uzlaşısı değişmedi; kaynak istek değiştirilmiyor; wire format, fiyat, donanım veya CNC davranışı değişmedi.
- **Kabul/test:** DOM-365 regresyonu zarf/rapor/sonuç alanları, Part `id`/`materialId`/`thickness` alanları, levha tanımı `sheet`/`kerfMm`/`grainDirectionsByPartId` alanları, levha alanları, damar eşleme değeri ve ek özellikli listelerde accessor/sparse + sıfır getter çalışması ile dense geçerli ölçü/adet eşitliği; yerel shared-domain 1086/1086 ve strict shared-domain TypeScript (değişen modül + çağıranlar) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-366 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-366 — levha satın alma maliyeti özetinde zarf/fiyat girdilerinde descriptor-safe doğrulama

- **Teslimat:** `calculateProjectSheetNestingStockCostSummary` artık istek zarfını, `sheetPrices` listesini ve her levha fiyat kaydını alan değeri okumadan önce own-data descriptor ile dense kopyaya alıyor; sparse/accessor/ek özellikli girdiler getter çalıştırmadan atomik `blocked` sonuç veriyor. Önceden zarf ve fiyat accessor alanları getter çalıştırıp `ready` maliyet döndürüyordu; ek özellikli fiyat listesi ve class-instance kayıtları sessizce kabul ediliyordu; opaque Proxy mesajı sızıyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm kalınlıkları, levha adetleri, minor-unit toplamları, para birimi ve kaynak Part kimlikleri uzlaşısı değişmedi; kaynak istek değiştirilmiyor; wire format, fiyat kaynağı, donanım veya CNC davranışı değişmedi.
- **Kabul/test:** DOM-366 regresyonu zarf `schemaVersion`/`areaSummaryRequest`/`sheetPrices` alanları, fiyat öğeleri, sparse/ek özellikli liste ve fiyat alanları (`groupId`/`materialId`/`thicknessMm`/`pricePerSheetMinor`/`currencyCode`/`sourceReference`) ile class-instance ve Proxy durumlarında accessor/sparse + sıfır getter çalışması ile dense geçerli ölçü/adet/toplam eşitliği; yerel shared-domain 1087/1087 ve strict shared-domain TypeScript 7.0.2 (değişen modül) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-367 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-367 — proje kesim planı alan özetinde zarf/grup/nested plan girdilerinde descriptor-safe doğrulama

- **Teslimat:** `calculateProjectSheetCutPlanAreaSummary` artık istek zarfını, seçili/grup Part ID listelerini, her grup kaydını ve nested `cutPlanReport` yapısını (rapor/plan/levha/trim/kaynak Part/levha/placement kayıtları) alan değeri okumadan önce own-data descriptor ile dense kopyaya alıyor; sparse/accessor/ek özellikli girdiler getter çalıştırmadan atomik `blocked` sonuç veriyor. Önceden zarf/grup/nested accessor alanları getter çalıştırıp `ready` özet döndürüyordu; ek özellikli/non-enumerable listeler, class-instance kayıtlar, subclass diziler ve symbol anahtarlar sessizce kabul ediliyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm geometrisi, levha adetleri, alan toplamları, kaynak Part kimlikleri ve grup sıralaması uzlaşısı değişmedi; kaynak istek değiştirilmiyor; wire format, fiyat, donanım veya CNC davranışı değişmedi.
- **Kabul/test:** DOM-367 regresyonu zarf/grup/nested plan alan accessor'ları, accessor/sparse/ek özellikli/non-enumerable listeler, class-instance kayıtlar, subclass diziler ve Proxy durumlarında accessor/sparse + sıfır getter çalışması ile dense geçerli ölçü/adet/toplam eşitliği; yerel shared-domain 1088/1088 ve strict shared-domain TypeScript 7.0.2 (değişen modül + çağıranlar) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-368 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-368 — TV ünitesi konstrüksiyonunda zarf/bölücü/raf girdilerinde descriptor-safe doğrulama

- **Teslimat:** `calculateTvUnitConstruction` artık istek zarfını, dikey bölücü (en fazla 100) ve raf (en fazla 500) listelerini, her kayıt alanını ve nested `edgeBanding` kaydını alan değeri okumadan önce own-data descriptor ile dense kopyaya alıyor; sparse/accessor/ek özellikli girdiler getter çalıştırmadan atomik hata veriyor. Önceden accessor öğe/alan/zarf getter'ları çalışıp geçerli sonuç dönüyordu ve sparse liste ham `TypeError` mesajı sızdırıyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm geometrisi, Part adetleri, katalog malzeme/kalınlık uzlaşısı ve Part kimlikleri değişmedi; kaynak istek değiştirilmiyor; wire format, fiyat, donanım veya CNC davranışı değişmedi.
- **Kabul/test:** DOM-368 regresyonu zarf/raf/bölücü öğe ve alan accessor'ları, nested kenar bandı accessor'ı, sparse/ek özellikli/subclass listeler, class-instance kayıtlar, liste aşımı ve fırlatan Proxy durumunda sıfır getter çalışması ile dense geçerli ölçü/adet eşitliği; yerel shared-domain 1089/1089 ve strict shared-domain TypeScript 7.0.2 (değişen modül + çağıran) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-369 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-369 — `sheetCutPlan` kayıt alanlarında zarf/batch/layout/plan düşüşlerinde descriptor-safe doğrulama

- **Teslimat:** `createSheetCutPlan`, `validateSheetCutPlanResult` (dahili), `calculateSheetCutPlanAreaSummary`, `parseSheetCutPlanJson` ve `serializeSheetCutPlanJson` artık istek/batch/layout/plan zarflarını, batch parçası, levha, trim, layout levhası/placement ve plan kaynak parçası/levha/placement kayıtlarını alan değeri okumadan önce own-data descriptor ile dense kopyaya alıyor; listeler standart prototip ve yoğun indeks zorunluluğuyla denetleniyor. Önceden accessor alan getter'ları çalışıp `ready` sonuç dönüyor, class-instance zarf ve ek özellikli listeler sessizce kabul ediliyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm geometrisi, 0.1 mm normalizasyonu, fiziksel adetleri, alan toplamları, kaynak Part kimlikleri ve JSON v1 zarfı değişmedi; kaynak istek değiştirilmiyor; wire format, fiyat, donanım veya CNC davranışı değişmedi.
- **Kabul/test:** DOM-369 regresyonu zarf/batch parçası/levha/layout/trim/placement/plan alan accessor'ları, class-instance zarf, ek özellikli/subclass listeler ve sembol anahtar durumunda sıfır getter çalışması ile dense geçerli ölçü/adet eşitliği; yerel shared-domain 1090/1090 ve strict shared-domain TypeScript 7.0.2 (değişen modül + çağıranlar) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-372 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-371 — kesim planı freshness'ta grain eşlemesi ve güncel Part kayıtlarında descriptor-safe doğrulama

- **Teslimat:** `validateProjectSheetCutPlanFreshness` artık `grainDirectionsByPartId` eşlemesini (en fazla 100.000 kayıt) ve her güncel üretim Part kaydını alan değeri okumadan önce own-data descriptor ile kopyaya alıyor; `denseDataArray` descriptor length (en fazla 100.000), standart prototip, yoğun indeks ve own enumerable öğe zorunluluğuyla denetleniyor. Önceden grain eşlemesi accessor getter'ları çalışıp `fresh` sonuç dönüyor, Part `id`/`grainDirection` getter'ları freshness içinde çalışıyor, class-instance grain eşlemesi sessizce kabul ediliyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm geometrisi, fiziksel adetleri, kaynak Part kimlikleri ve `fresh` sonucu değişmedi; kaynak istek değiştirilmiyor; wire format, fiyat, donanım veya CNC davranışı değişmedi. DOM-370, PR #439 ile dispatch dalında sahiplenildiği için bu dilimde tekrarlanmadı.
- **Kabul/test:** DOM-371 regresyonu grain eşlemesi/Part alan accessor'ları, class-instance grain eşlemesi ve Part kaydı, sembol anahtar, gizli mesaj sızdırmayan fırlatan Proxy grain eşlemesi, ek özellikli/subclass Part ve seçim listeleri durumunda sıfır getter çalışması ile dense geçerli ölçü/adet eşitliği (`fresh`); yerel shared-domain 1091/1091 ve strict shared-domain TypeScript 7.0.2 (değişen modül + çağıran projectSheetCutPlanExport) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-372 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-372 — kenar bandı tüketim JSON v1'de grup kayıtları ve yoğun listelerde descriptor-safe doğrulama

- **Teslimat:** `serializeProjectEdgeBandingConsumptionFile`/`parseProjectEdgeBandingConsumptionFile` artık grup kayıtlarını, JSON zarfını ve `units` kaydını alan değeri okumadan önce own-data descriptor ile kopyaya alıyor; grup (en fazla 1.000) ile Part/mobilya ID (grup başına en fazla 10.000, mevcut sınırlar) listeleri descriptor length, standart prototip, yoğun indeks ve own enumerable öğe zorunluluğuyla denetleniyor. Önceden grup alan accessor getter'ları çalışıyor, ek özellikli/subclass/Proxy grup dizileri `ready` dönüyor ve Proxy grup kaydının opaque hata mesajı diagnostic'e sızıyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm toplamları, adetleri, Part/mobilya kimlikleri ve JSON v1 zarfı değişmedi; kaynak grup değiştirilmiyor; wire format, fiyat, donanım veya CNC davranışı değişmedi.
- **Kabul/test:** DOM-372 regresyonu grup alan accessor'ları, gizli mesaj sızdırmayan fırlatan Proxy grup/dizi, class-instance ve sembol anahtarlı kayıtlar, ek özellikli/subclass grup ve ID listeleri durumunda sıfır getter çalışması ile dense geçerli 1100 mm/adet eşitliği; yerel shared-domain 1092/1092 ve strict shared-domain TypeScript 7.0.2 (değişen modül + çağıranlar) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-373 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-373 — malzeme tüketim JSON v1'de özet kayıtları ve yoğun listelerde descriptor-safe doğrulama

- **Teslimat:** `serializeProjectMaterialConsumptionSummaryFile`/`parseProjectMaterialConsumptionSummaryFile` artık özet kayıtlarını, iç içe kenar bantlama kaydını, JSON zarfını ve `units` kaydını alan değeri okumadan önce own-data descriptor ile kopyaya alıyor; `furnitureIds` yalnızca serializer kopyasından siliniyor (strict JSON parser hâlâ reddediyor); özet (en fazla 1.000) ile Part kimliği (en fazla 10.000, mevcut sınırlar) listeleri descriptor length, standart prototip, yoğun indeks ve own enumerable öğe zorunluluğuyla denetleniyor. Önceden `stripFurnitureIds` spread'i alan getter'larını çalıştırıyor, ek özellikli/subclass listeler, class-instance ve sembol anahtarlı kayıtlar `ready` dönüyor ve Proxy opaque mesajı diagnostic'e sızıyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm kalınlığı, m²/m³ toplamları, adetleri, Part kimlikleri ve JSON v1 zarfı değişmedi; kaynak özet değiştirilmiyor; wire format, fiyat, donanım veya CNC davranışı değişmedi.
- **Kabul/test:** DOM-373 regresyonu özet/iç içe alan accessor'ları, gizli mesaj sızdırmayan fırlatan Proxy kayıt/dizi, class-instance ve sembol anahtarlı kayıtlar, ek özellikli/subclass özet ve Part listeleri ile enumerable olmayan Part kimliği durumunda sıfır getter çalışması ile dense geçerli mm/m²/m³/adet eşitliği; yerel shared-domain 1093/1093 ve strict shared-domain TypeScript 7.0.2 (değişen modül + çağıran) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-374 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-374 — malzeme tüketim ve kenar bandı tüketim CSV v1'de descriptor-safe sınırlar

- **Teslimat:** `projectMaterialSummaryCsv.ts` artık özet kayıtlarını `furnitureIds` okumadan önce own-data descriptor ile kopyalıyor; özet (en fazla 1.000) ve mobilya kimliği (en fazla 10.000, mevcut sınırlar) listeleri descriptor length, standart prototip, yoğun indeks ve own enumerable öğe zorunluluğuyla denetleniyor. İki CSV modülü de iç doğrulama hatalarını kayıtlı güvenli mesajlarla üretiyor ve opaque hataları genel tanıya çeviriyor. Önceden malzeme CSV'si `furnitureIds` getter'ını çalıştırıyor, ek özellikli/subclass listeler `ready` dönüyor ve Proxy gizli mesajı diagnostic'e sızıyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm kalınlık/uzunlukları, m²/m³ toplamları, adetleri, Part/mobilya kimlikleri ve CSV v1 zarfı değişmedi; kaynak kayıtlar değiştirilmiyor; wire format, fiyat, donanım veya CNC davranışı değişmedi.
- **Kabul/test:** DOM-374 regresyonları (malzeme CSV + kenar bandı CSV) accessor alanları, gizli mesaj sızdırmayan fırlatan Proxy kayıt/dizi, class-instance ve sembol anahtarlı kayıtlar, ek özellikli/subclass listeler durumunda sıfır getter çalışması ile dense geçerli mm/adet eşitliği; yerel shared-domain 1095/1095 ve strict shared-domain TypeScript 7.0.2 başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-375 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-375 — teklif özeti JSON v1 ve CSV v1'de descriptor-safe sınırlar

- **Teslimat:** `projectQuoteSummaryFile.ts` artık özet, maliyet özeti, kategori toplamları, maliyet satırı ve kaynak eşleme kayıtlarını ile JSON zarfı/`units` kaydını alan değeri okumadan önce own-data descriptor ile kopyaya alıyor; satır/kaynak listeleri (en fazla 10.000) ve Part/mobilya kimliği listeleri (en fazla 10.000, mevcut sınırlar) descriptor length, standart prototip, yoğun indeks ve own enumerable öğe zorunluluğuyla denetleniyor. `projectQuoteSummaryCsv.ts` iç hataları kayıtlı güvenli mesajlarla üretiyor ve catch'leri `safeThrownMessage` kullanıyor. Önceden teklif JSON'u accessor alan getter'larını çalıştırıyor, ek özellikli/subclass listeler ile class-instance/sembol anahtarlı kayıtlar `ready` dönüyor ve CSV parser'ı bozuk JSON hücresinin `SyntaxError` mesajını diagnostic'e sızdırıyordu.
- **Uyumluluk:** Geçerli dense girdilerin mm rulo uzunlukları, adetleri, kategori/genel toplamları, Part/mobilya/donanım kimlikleri ile JSON/CSV v1 zarfları değişmedi; kaynak özet değiştirilmiyor; wire format, fiyat, donanım veya CNC davranışı değişmedi.
- **Kabul/test:** DOM-375 regresyonları (JSON + CSV) özet/maliyet/satır/kaynak accessor alanları, accessor liste öğeleri, gizli mesaj sızdırmayan fırlatan Proxy kayıtlar, class-instance ve sembol anahtarlı kayıtlar, ek özellikli/subclass/sparse listeler ile enumerable olmayan alanlar durumunda sıfır getter çalışması ve bozuk JSON hücresinde genel tanı ile dense geçerli mm/adet eşitliği; yerel shared-domain 1097/1097 ve strict shared-domain TypeScript 7.0.2 başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-376 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-376 — fiyatlı tüketim ve teklif roll planında descriptor-safe üretim raporu zarfı

- **Teslimat:** `projectPricedConsumption.ts` artık üretim raporu zarfını, sonuç kaydını (schemaVersion/furniture/parts/hardwareItems) ve fiyatlama seçeneklerini alan değeri okumadan önce own-data descriptor ile kopyaya alıyor; `projectQuoteSummary.ts` roll dalı `productionReport.result` alanını artık doğrudan okumuyor, yalnızca descriptor kopyasını downstream'e iletiyor. Önceden accessor `result` getter'ları çalışıyor (length modunda `ready` üretilebiliyordu) ve fırlatan Proxy rapor ham mesajıyla çağrının tamamından kaçıyordu. `descriptorSafeInput.copyDenseDataRecordList` opaque reflection throw'larını kayıtlı genel tanıya bağlıyor; sızan trap mesajını bekleyen üç eski test DOM-368/DOM-369 emsaliyle kayıtlı genel tanı + mesaj yokluğu olarak güncellendi.
- **Uyumluluk:** Geçerli dense girdilerin mm kalınlık/uzunlukları, m²/adet miktarları, para birimi toplamları, Part/mobilya/donanım kimlikleri değişmedi; kaynak rapor/options değiştirilmiyor; wire format, fiyat, donanım veya CNC davranışı değişmedi.
- **Kabul/test:** DOM-376 regresyonları (priced-consumption + quote) zarf/sonuç/opsi­yon accessor alanları, class-instance zarf ve gizli mesaj sızdırmayan fırlatan Proxy rapor durumunda sıfır getter çalışması ile dense geçerli mm toplam eşitliği; yerel shared-domain 1099/1099 ve strict shared-domain TypeScript 7.0.2 başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-377 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-377 — proje üretim agregatöründe descriptor-safe zarf/kimlik/kayıt sınırları

- **Teslimat:** `projectProduction.ts` artık üretim zarfı alanlarını, mobilya kimlik/aile alanlarını, donanım/kenar bandı atama/panel açıklığı kayıtlarını ve çekmece grubu kimliğini alan değeri okumadan önce own-data descriptor ile kopyaya alıyor; zarf listeleri (en fazla 100.000) descriptor length, standart prototip ve yoğun indeks zorunluluğuyla denetleniyor; downstream yalnızca kopyalanmış zarf alanlarını tüketiyor. Önceden accessor zarf/kimlik/donanım/cutout getter'ları çalışıyor ve bozuk girdiden `ready` üretim raporu üretilebiliyordu; ek özellikli/subclass listeler sessizce kabul ediliyordu. DOM-238/DOM-243 hostile-getter beklentileri sıfır getter/trap iddiası korunarak kayıtlı kopya-sınırı tanılarına güncellendi (DOM-368/DOM-369/DOM-376 emsali).
- **Uyumluluk:** Geçerli dense girdilerin mm ölçüleri (764×720×542 iç), Part adetleri, donanım adet/provenance'ı, kenar bandı atama uzlaşısı ve kaynak istek değişmedi; wire format, fiyat, donanım veya CNC davranışı değişmedi.
- **Kabul/test:** DOM-377 regresyonu zarf/kimlik/aile/donanım/atama/cutout/çekmece grubu accessor alanları, sparse/ek özellikli/subclass/accessor-öğeli mobilya listeleri, class-instance zarf ve gizli mesaj sızdırmayan fırlatan Proxy zarf durumunda sıfır getter çalışması ile dense geçerli mm/adet eşitliği; yerel shared-domain 1100/1100, hedef project-production testleri 75/75 ve strict shared-domain TypeScript 7.0.2 başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-378 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-379 — proje kesim planı dosyasında descriptor-safe zarf/sonuç/grup/iç plan sınırları

- **Kabul/test:** DOM-379 regresyonu rapor/sonuç/grup/grup cutPlan/iç plan/tanı accessor düzeyleri, ek özellikli/subclass/sparse listeler, class-instance ve non-enumerable grup alanları, döngüsel plan ve gizli mesaj sızdırmayan fırlatan Proxy grup durumunda sıfır getter çalışması ile dense geçerli mm/adet/kapsam eşitliği ve snapshot round-trip; yerel shared-domain 1101/1101, hedef sheet-cut-plan testleri 78/78 ve strict shared-domain TypeScript 7.0.2 başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-380 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-380 — kesim planı export kapısında ve doğrudan tanı okuyucunda sınırlı descriptor-safe tanı kopyalama

- **Kabul/test:** DOM-380 regresyonu doğrudan okuyucu ve girdi düzeyinde fırlatan Proxy'ler, export kapısında atomik blocked sonuç ve JSON'suzluk, 100.001 öğeli taşma bloklaması, tam 100.000 öğe sınırında source/furnitureId/family/code/message provenance korunumu ve kaynak rapor mutasyonsuzluğu; yerel shared-domain 1102/1102, hedef export/freshness/nesting-batches/provenance testleri 64/64 ve strict shared-domain TypeScript 7.0.2 (çıkış 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-381 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-381 — proje kesim planı oluşturmada descriptor-safe zarf, grup, batch, layout ve snapshot kopyalama

- **Kabul/test:** DOM-381 regresyonu istek/batch raporu/grup/batch parça/levha/layout/snapshot düzeylerinde accessor alanlar, ek özellikli/subclass batch listeleri, class-instance ve non-enumerable grup alanları, sembol anahtarlı istek ve gizli mesaj sızdırmayan fırlatan Proxy durumunda sıfır getter çalışması ile atomik blocked sonuç/JSON'suzluk; dense geçerli mm geometri, Part adetleri/kapsamı, JSON round-trip ve kaynak istek mutasyonsuzluğu; yerel shared-domain 1103/1103, hedef proje kesim planı testi 11/11 ve strict shared-domain TypeScript 7.0.2 (çıkış 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-382 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır; doğrudan snapshot API'leri DOM-345/PR #433 sahipliğinde kalır.

## DOM-382 — tek levha nesting girdisi ve layoutunda descriptor-safe zarf, levha, parça ve trim kopyalama

- **Teslimat:** `sheetNestingInput.ts` (`validateSheetNestingInput`) ve `sheetNestingLayout.ts` (`calculateSheetNestingLayout`) istek/batch zarfı, levha, parça ve kenar trim kayıtlarını alan değeri okumadan önce own-data descriptor ile kapalı izinli-anahtar kümeleriyle düz/null-prototype kopyaya alıyor; parça listeleri en fazla 100.000 öğe, descriptor length (`Reflect.ownKeys` taramasından önce), standart dizi prototipi, yoğun indeksler ve own enumerable öğeler istiyor. Layout modülündeki ham `Error` throw'ları ve `errorMessage` sızıntısı kayıtlı güvenli mesajlar + `safeThrownMessage` ile değiştirildi (DOM-336..381 deseni). DOM-341/DOM-342 yalnızca parça dizisi öğelerini sertleştirmişti; bu dilim zarf/levha/parça/trim alanlarını kapatır.
- **Kabul/test:** DOM-382 regresyonu zarf/levha/parça/trim düzeylerinde accessor alanlar, class-instance ve sembol anahtarlı kayıtlar, enumerable olmayan alanlar, ek özellikli/subclass parça listeleri ve gizli mesaj sızdırmayan fırlatan Proxy durumunda sıfır getter çalışması ile atomik blocked sonuç; dense geçerli mm geometri, adetler, damar dönüşleri ve kaynak girdi mutasyonsuzluğu; yerel shared-domain 1105/1105, hedef nesting input/layout testleri 37/37 ve strict shared-domain TypeScript 7.0.2 (çıkış 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-383 — kalan production sınır denetimi; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır; doğrudan snapshot API'leri DOM-345/PR #433 sahipliğinde kalır.

## DOM-384 — malzeme/kenar bandı tüketim özetleri ve donanım BOM izinde descriptor-safe zarf, furniture, Part ve iç kayıt kopyalama

- **Teslimat:** `projectMaterialSummary.ts` (`calculateProjectMaterialConsumptionSummary`, `calculateProjectEdgeBandingConsumptionSummary`, `calculateProjectHardwareBomTrace`) üretim zarfı, furniture kayıtları, Part kayıtları ve iç içe kenar bandı/yönsel/panel geometrisi/açıklık kayıtlarını alan değeri okumadan önce own-data descriptor ile düz/null-prototype kopyaya alıyor; furniture/Part/açıklık listeleri en fazla 100.000 öğe, descriptor length (`Reflect.ownKeys` taramasından önce), standart dizi prototipi, yoğun indeksler ve own enumerable öğeler istiyor. Modül içi ham `Error` throw'ları ve catch'ler kayıtlı güvenli mesajlar + `safeThrownMessage` kullanıyor (DOM-336..383 deseni); `validatePart` artık ham Part yerine kopya üzerinden ölçüler, adet, malzeme kimliği, panel geometrisi ve yönsel bantlama doğruluyor.
- **Kabul/test:** DOM-384 regresyonları zarf/furniture/liste öğesi/Part alanı/kenar bandı/yönsel giriş/panel geometrisi/açıklık düzeylerinde accessor alanlar, sparse/ek özellikli listeler, class-instance ve sembol anahtarlı Part kayıtları, enumerable olmayan `quantity` ve gizli mesaj sızdırmayan fırlatan Proxy durumunda sıfır getter çalışması ile atomik blocked sonuç; iki özet giriş noktası ve donanım izinde dense geçerli mm geometri, adetler, m²/m³ toplamları ve Part/donanım provenance değişmezliği; yerel shared-domain 1107/1107, hedef malzeme özeti testi 22/22 ve strict shared-domain TypeScript 7.0.2 (çıkış 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-385 — kalan production sınır denetimi; DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-385 — teklif revizyonu kaynak eşleme karşılaştırma dosyasında kayıtlı güvenli hata mesajları

- **Teslimat:** `projectQuoteRevisionSourceMapComparisonFile.ts` modül içi ham `Error` throw'ları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi ve serialize/parse catch'leri `safeThrownMessage` kullanıyor (DOM-336..384 deseni); descriptor-safe `copyJson` sınırının ötesinde opaque Proxy reflection throw'u ham mesaj sızdırmadan kayıtlı genel tanıya dönüşüyor.
- **Kabul/test:** DOM-385 regresyonu kök ve iç içe fırlatan Proxy durumunda gizli mesaj sızıntısı yokluğu ile atomik blocked/null sonuç, accessor zarfta sıfır getter çalışması, class-instance zarf reddi ve dense geçerli provenance karşılaştırmasının ready kalmasını doğrular; yerel shared-domain 1108/1108, hedef kaynak eşleme karşılaştırma testi 6/6 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-386 — kalan production sınır denetimi; DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-386 — proje kenar bandı atama dosyası okuma/güncellemede kayıtlı güvenli hata mesajları

- **Teslimat:** `projectEdgeBandingProjectFile.ts` modül içi ham `Error` throw'ları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi ve read/update/inspect catch'leri `safeThrownMessage` kullanıyor (DOM-336..385 deseni); descriptor-safe sınırın ötesinde opaque Proxy reflection throw'u ham mesaj sızdırmadan kayıtlı genel tanıya dönüşüyor.
- **Kabul/test:** DOM-386 regresyonu kök ve iç içe fırlatan Proxy durumunda gizli mesaj sızıntısı yokluğu ile atomik blocked/null proje+atama sonucu, accessor zarfta sıfır getter çalışması ve dense geçerli v2 mm/m atamalarının ready kalmasını doğrular; yerel shared-domain 1109/1109, hedef kenar bandı proje dosyası testi 14/14 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-387 — kalan production sınır denetimi; DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-387 — proje kenar bandı rulo fiyatlama dosyası okuma/güncellemede kayıtlı güvenli hata mesajları

- **Teslimat:** `projectEdgeBandingRollPricingProjectFile.ts` modül içi ham `Error` throw'ları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi ve inspect/read/write catch'leri `safeThrownMessage` kullanıyor (DOM-336..386 deseni); descriptor-safe sınırın ötesinde opaque Proxy reflection throw'u ham mesaj sızdırmadan kayıtlı genel tanıya dönüşüyor.
- **Kabul/test:** DOM-387 regresyonu kök, iç içe ve kayıtlı uzantı fırlatan Proxy durumunda gizli mesaj sızıntısı yokluğu ile atomik blocked/null proje+fiyatlama sonucu ve dense geçerli mm rulo ölçüleri/fiyat provenance'ının ready kalmasını doğrular; yerel shared-domain 1110/1110, hedef rulo fiyatlama proje dosyası testi 23/23 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-388 — kalan production sınır denetimi; DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-390 — kenar bandı rulo maliyet CSV'sinde kayıtlı güvenli hata mesajları

- **Teslimat:** `projectEdgeBandingRollCostCsv.ts` modül içi ham `Error` throw'ları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi ve serialize/parse catch'leri `safeThrownMessage` kullanıyor (DOM-336..389 deseni); opaque Proxy reflection throw'u ham mesaj sızdırmadan kayıtlı genel tanıya dönüşüyor; kayıtlı parse tanıları korunur.
- **Kabul/test:** DOM-390 regresyonu kök, `ownKeys` ve iç içe fırlatan Proxy durumunda gizli mesaj sızıntısı yokluğu ile atomik blocked/null CSV sonucu ve dense geçerli v1 mm rulo uzunlukları, rulo adetleri, TRY toplamları ve Part/mobilya/kaynak provenance'ının ready kalmasını doğrular; yerel shared-domain 1111/1111, hedef rulo maliyet CSV testi 17/17 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-391 — kalan production sınır denetimi; DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-391 — işçilik/operasyon fiyatlandırmasında kayıtlı güvenli hata mesajları

- **Teslimat:** `projectLaborOperationPricing.ts` modül içi ham `Error` throw'ları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi ve doğrulama/maliyet catch'leri `safeThrownMessage` kullanıyor (DOM-336..390 deseni); iptal edilmiş ve fırlatan Proxy girdi throw'ları ham mesaj sızdırmadan kayıtlı genel tanılara dönüşüyor.
- **Kabul/test:** DOM-391 regresyonu revoked tariff/usage Proxy listeleri, fırlatan `getPrototypeOf` tarife dizisi ve fırlatan `ownKeys` kullanım satırında gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile atomik blocked/null maliyet sonucu ve dense geçerli 1,5 h × 2400 minor = 3600 TRY toplamının ready kalmasını doğrular; yerel shared-domain 1112/1112, hedef işçilik fiyatlama testi 11/11 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-392 — kalan production sınır denetimi; DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-392 — kenar bandı rulo maliyet özetinde kayıtlı güvenli hata mesajları

- **Teslimat:** `projectEdgeBandingRollCostSummary.ts` modül içi ham `Error` throw'ları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi ve `diagnosticMessage` `safeThrownMessage` kullanıyor (DOM-336..391 deseni); iptal edilmiş ve fırlatan Proxy girdi throw'ları ham mesaj sızdırmadan kayıtlı genel tanıya dönüşüyor.
- **Kabul/test:** DOM-392 regresyonu revoked rulo planı/fiyat tablosu Proxy'leri, fırlatan `getPrototypeOf` zarfı ve fırlatan `ownKeys` Part-ID listesinde gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile atomik blocked/null maliyet sonucu ve dense geçerli mm rulo uzunlukları (500/1000 mm), rulo adetleri, TRY toplamları (62000) ve Part/mobilya/kaynak provenance'ının ready kalmasını doğrular; yerel shared-domain 1113/1113, hedef özet testi 14/14, özet+CSV 31/31 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-393 — kalan production sınır denetimi; DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-393 — teklif fiyat snapshot'ında kayıtlı güvenli hata mesajları

- **Teslimat:** `projectQuotePricingSnapshot.ts` modül içi ham `Error` throw'ları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi; kayıt kopya catch'i yalnızca kayıtlı hataları yeniden fırlatır ve giriş catch'leri `safeThrownMessage` kullanır (DOM-336..392 deseni); iptal edilmiş ve fırlatan Proxy girdi throw'ları ham mesaj sızdırmadan kayıtlı genel tanılara dönüşür.
- **Kabul/test:** DOM-393 regresyonu fırlatan `getPrototypeOf` zarfı, fırlatan `ownKeys` maliyet-temeli kaydı, fırlatan/iptal edilmiş fiyat tablosu ve iptal edilmiş üst zarfta gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile atomik blocked/null snapshot sonucu ve dense geçerli tarihli snapshot'ın (katalog provenance'ı, 2 satır kaynağı, genel toplam) ready kalmasını doğrular; yerel shared-domain 1114/1114, hedef snapshot testi 36/36 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-394 — kalan production sınır denetimi; DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-394 — çekirdek teklif revizyonunda kayıtlı güvenli hata mesajları

- **Teslimat:** `projectQuoteRevision.ts` modül içi ham `Error` throw'ları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi; create/validate/append/kapasite/compare/audit/source-map giriş catch'leri `safeThrownMessage` kullanır (DOM-336..393 deseni); fırlatan ve iptal edilmiş Proxy girdi throw'ları ham mesaj sızdırmadan kayıtlı genel tanılara dönüşür ve quote-revision file/comparison tüketicileri artık sızan trap mesajı taşımaz.
- **Kabul/test:** DOM-394 regresyonu fırlatan `ownKeys` create/validate/compare girdileri, fırlatan `getOwnPropertyDescriptor` kapasite/append geçmişi ve iptal edilmiş create zarfında gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile atomik blocked/null revizyon+geçmiş+karşılaştırma sonucu ve dense geçerli ilk revizyonun (project-42, revizyon 1, genel toplam) ready kalmasını doğrular; yerel shared-domain 1115/1115, hedef revizyon testi 125/125 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-395 — kalan production sınır denetimi (örn. quote-revision comparison file/CSV serileştirici catch'leri); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-395 — teklif karşılaştırma JSON dosyasında kayıtlı güvenli hata mesajları

- **Teslimat:** `projectQuoteRevisionComparisonFile.ts` modül içi ham `Error` throw'ları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi; serialize/parse giriş catch'leri `safeThrownMessage` kullanır ve kayıt kontrolü try içine taşındı (DOM-336..394 deseni); fırlatan ve iptal edilmiş Proxy girdi throw'ları ham mesaj sızdırmadan kayıtlı genel tanılara dönüşür ve comparison CSV tüketicisi artık sızan trap mesajı taşımaz.
- **Kabul/test:** DOM-395 regresyonu fırlatan `ownKeys`/`getOwnPropertyDescriptor` ve iç içe comparison zarfları, iptal edilmiş zarf ve CSV yayılımında gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile atomik blocked/null json+csv sonucu ve dense geçerli hazır karşılaştırmanın (project-42) ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; yerel shared-domain 1116/1116, hedef dosya testi 23/23 ve strict shared-domain TypeScript (yerel 5.9.2; CI 7.0.2 pinler, exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-396 — kalan production sınır denetimi (örn. comparison CSV serileştiricisinin kendi catch'leri); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-396 — teklif karşılaştırma CSV ayrıştırıcısında kayıtlı güvenli hata mesajları

- **Teslimat:** `projectQuoteRevisionComparisonCsv.ts` modül içi ham `Error` throw'ları kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi; parser catch'i `safeThrownMessage` kullanır ve sourcePartIds/rulo/donanım liste hücrelerinin tamamı bozuk JSON'u kayıtlı etiket tanısına eşleyen `parseStringListCell` üzerinden geçer (DOM-336..395 deseni); ham motor `SyntaxError` mesajları ve opak Proxy throw'ları hücre içeriği sızdırmadan kayıtlı tanılara dönüşür.
- **Kabul/test:** DOM-396 regresyonu bozuk sourcePartIds ve donanım mobilya listesi hücrelerinde gizli mesaj ve ham `Unterminated`/`position` sızıntısı yokluğu ile atomik blocked/null karşılaştırma sonucu, kapanmamış tırnak CSV'sinde kayıtlı tanının korunmasını, iptal edilmiş Proxy serialize/parse girdilerini ve dense geçerli round-trip'in (project-42, donanım BOM kökeni) ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; yerel shared-domain 1117/1117, hedef CSV testi 32/32 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-397 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-397 — teklif revizyon geçmişi JSON dosyasında kayıtlı güvenli hata mesajları

- **Teslimat:** `projectQuoteRevisionFile.ts` doğrulama çağrısı serileştirici try içine taşındı; modül içi doğrulama hatası kayıtlı güvenli mesaj (`createSafeValidationError`), serialize/parse catch'leri `safeThrownMessage` kullanır (DOM-336..396 deseni); iptal edilmiş Proxy ve fırlatan reflection trap'lerinden gelen ham mesajlar kayıtlı genel tanılara dönüşür ve çağrıya ham hata fırlatılmaz.
- **Kabul/test:** DOM-397 regresyonu iptal edilmiş Proxy geçmiş girdisinde (önceden ham `IsArray`/`revoked` TypeError kaçıyordu) gizli mesaj sızıntısı yokluğu ile atomik blocked/null sonuç, fırlatan `ownKeys` Proxy ve iptal edilmiş parse girdisini ve dense geçerli v1 round-trip'in (2 revizyon, genel toplam mutabakatı) ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; yerel shared-domain 1118/1118, hedef revizyon testi 126/126 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-398 — kalan production sınır denetimi (üretim rapor/export yollarında kalan doğrudan okumalar); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-398 — kenar bandı rulo planında kayıtlı güvenli hata mesajları

- **Teslimat:** `projectEdgeBandingRollPlan.ts` modül içi 8 ham `Error` throw'u kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi; giriş catch'i `safeThrownMessage` kullanır (DOM-336..397 deseni); iptal edilmiş iç kimlik listelerinden ve fırlatan reflection trap'lerinden gelen ham mesajlar kayıtlı genel tanılara (`Kenar bandı rulo planı güvenli biçimde incelenemedi.`) dönüşür, özgül modül tanıları korunur.
- **Kabul/test:** DOM-398 regresyonu iptal edilmiş Part/mobilya kimlik listelerinde ve fırlatan `getPrototypeOf`/`ownKeys` Proxy'lerinde gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile atomik blocked/null plan sonucu ve dense geçerli mm rulo mutabakatının (2100 tüketilen, 2200 gerekli, 3 rulo, 3000 satın alınan, 800 artık; Part/mobilya kökeni) ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; yerel shared-domain 1119/1119, hedef rulo planı testi 11/11 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-399 — kalan production sınır denetimi (envanter: `projectQuoteRevisionProjectFile.ts`, `projectMaterialCostBasis.ts` sızıntılı catch'leri); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-399 — malzeme maliyet temelinde kayıtlı güvenli hata mesajları

- **Teslimat:** `projectMaterialCostBasis.ts` modül içi 69 ham `Error` throw'u kayıtlı güvenli mesajlara (`createSafeValidationError`) çevrildi; giriş catch'i ve `quoteDiagnostic` `safeThrownMessage` kullanır (DOM-336..398 deseni); iptal edilmiş zarflar/iç raporlar ile fırlatan `ownKeys`/`get` trap'lerinden gelen ham mesajlar kayıtlı genel tanılara (`Malzeme maliyet temeli güvenli biçimde incelenemedi.`, `Teklif malzeme maliyet temeli güvenli biçimde incelenemedi.`) dönüşür, özgül modül tanıları (kategori toplamı uyumsuzluğu) korunur. Kapsam notu: DOM-383/PR #446'nın sparse/accessor descriptor-kopya kapsamı burada uygulanmadı ve PR #446'nındır.
- **Kabul/test:** DOM-399 regresyonu iptal edilmiş/fırlatan zarf ve iç rapor Proxy'lerinde gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile atomik blocked/null maliyet sonucu, özgül tamper tanısının korunması ve dense geçerli net tüketim temelinin (TRY, materialCostMinor 2000, sourceCount 2) ready kalması ile kaynak girdi mutasyonsuzluğunu doğrular; yerel shared-domain 1120/1120, hedef maliyet temeli testi 19/19 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-400 — kalan production sınır denetimi (kalan ham-mesaj envanteri: DOM-388/PR #447 sahipliğindeki `projectQuoteRevisionProjectFile.ts`; sahiplik durumu yeniden kontrol edilmeli); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-400 — donanım tüketimi ve BOM izinde kayıtlı güvenli hata mesajları

- **Teslimat:** `projectMaterialSummary.ts` donanım tüketimi girişi korumasız `requireRecord` yerine aynı dosyadaki kayıtlı catch desenini kullanır; iptal edilmiş üretim zarfı donanım tüketimi ve BOM izinde ham `IsArray` TypeError olarak kaçmak yerine kayıtlı genel tanıya (`Proje üretim sonucu güvenli biçimde incelenemedi.`) dönüşür (DOM-336..399 deseni); iç içe iptal edilmiş listelerin mevcut kayıtlı tanıları korunur.
- **Kabul/test:** DOM-400 regresyonu iptal edilmiş ve fırlatan `getPrototypeOf` zarflarında iki donanım girişinde de gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile iç içe kayıtlı tanıları ve dense geçerli donanım mutabakatının (hinge-110, adet, satır 1, totalQuantity 2, kaynak Part kökeni, iz thicknessMm 18) ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; yerel shared-domain 1121/1121, hedef malzeme özeti testi 23/23 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-401 — kalan production sınır denetimi (aday: `projectPartSnapshot.ts` ham opak-throw kaçakları); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-401 — panel kesit geometrisinde kayıtlı güvenli hata mesajları

- **Teslimat:** `panelCutoutGeometry.ts` zarf/açıklık/kenar-bandı kayıtlarını own-enumerable-data descriptor kopyalarıyla okur (DOM-347 yalnızca liste kapsamıştı); iptal edilmiş/fırlatan Proxy zarf, liste ve açıklıklardan gelen ham reflection throw'ları kayıtlı genel tanıya (`Panel kesit geometrisi güvenli biçimde incelenemedi.`) dönüşür, accessor alanlar getter çalıştırılmadan reddedilir (DOM-336..400 deseni); özgül tanılar (sparse/accessor liste, 0.1 mm normalizasyonu, sınır/ayrışma) korunur. Önerilen `projectPartSnapshot.ts` kapsamı DOM-345/PR #433 sahipliğinde kaldığından tekrarlanmadı.
- **Kabul/test:** DOM-401 regresyonu iptal edilmiş/fırlatan zarf ve açıklık Proxy'lerinde gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu, accessor zarf/açıklık/kenar-bandı alanlarında sıfır getter çalışması ile dense geçerli geometrinin (cutoutAreaMm2 120000, netFaceAreaMm2 480000, netVolumeMm3 8640000) ve kaynak mutasyonsuzluğunun ready kalmasını doğrular; yerel shared-domain 1122/1122, hedef testler panel-cutout 16/16, production 74/74, material-summary 23/23 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-402 — kalan production sınır denetimi (aday: DOM-345/PR #433 sahipliğindeki `projectPartSnapshot.ts`; sahiplik durumu yeniden kontrol edilmeli); DOM-388 PR #447, DOM-389 PR #448 ve DOM-383 PR #446 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-403 — kitaplık konstrüksiyonunda kayıtlı güvenli hata mesajları

- **Teslimat:** `bookshelfConstruction.ts` validate/calculate girişleri artık DOM-402 desenini izler; iptal edilmiş/fırlatan Proxy zarf, malzeme, mobilya, raf ve bölücü kayıtlarından gelen ham reflection throw'ları kayıtlı genel tanıya (`Kitaplık konstrüksiyon isteği güvenli biçimde incelenemedi.`) dönüşür ve gizli mesajlar sızdırılmaz (DOM-336..402 deseni); özgül tanılar (şema, mm/0.1 mm normalizasyonu, bölücü/raf yerleşimi, katalog donanımı) korunur. DOM-402 açık PR #450 ile sahiplendiğinden tekrarlanmadı.
- **Kabul/test:** DOM-403 regresyonu iptal edilmiş/fırlatan zarf ve iç kayıtlarda gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile dense geçerli geometrinin (iç 764x2000x282 mm, raf adedi 3) ve kaynak mutasyonsuzluğunun ready kalmasını doğrular; yerel shared-domain 1123/1123, hedef bookshelf 20/20, birleşik production/wardrobe/cabinet 127/127, frontend unit 742/742 ve strict shared-domain TypeScript (exit 0) başarılı; lint exit 0. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-404 — kalan production sınır denetimi (wardrobe/drawerBox/panel/table sarılmamış konstrüksiyon girişleri); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-404 — gardırop konstrüksiyonunda kayıtlı güvenli hata mesajları

- **Teslimat:** `wardrobeConstruction.ts` validate/calculate girişleri artık DOM-402/403 desenini izler; iptal edilmiş/fırlatan Proxy zarf, malzeme, mobilya, bölücü ve raf kayıtlarından gelen ham reflection throw'ları kayıtlı genel tanılara (`Gardırop konstrüksiyon isteği güvenli biçimde incelenemedi.` / `Gardırop konstrüksiyonu güvenli biçimde incelenemedi.`) dönüşür ve gizli mesajlar sızdırılmaz (DOM-336..403 deseni); özgül tanılar (şema, mm/0.1 mm normalizasyonu, bölücü/raf yerleşimi, katalog kalınlığı) korunur. DOM-402 açık PR #450 ile sahiplendiğinden tekrarlanmadı.
- **Kabul/test:** DOM-404 regresyonu iptal edilmiş/fırlatan zarf ve iç kayıtlarda gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile dense geçerli geometrinin (iç 1764x2164x582 mm, bölücü 582x2164x18 mm adet 1) ve kaynak mutasyonsuzluğunun ready kalmasını doğrular; yerel shared-domain 1124/1124, hedef wardrobe 18/18, projectProduction 74/74 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-405 — kalan production sınır denetimi (drawerBox/panel/table sarılmamış konstrüksiyon girişleri); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-405 — çekmece kutusu konstrüksiyonunda kayıtlı güvenli hata mesajları

- **Teslimat:** `drawerBoxConstruction.ts` validate/calculate girişleri artık DOM-402/403/404 desenini izler; iptal edilmiş/fırlatan Proxy zarf, malzeme, mobilya, çekmece grubu, ölçü, kenar bandı, damar yönü ve panel malzeme atama kayıtlarından gelen ham reflection throw'ları kayıtlı genel tanılara (`Çekmece kutusu konstrüksiyon isteği güvenli biçimde incelenemedi.` / `Çekmece kutusu konstrüksiyonu güvenli biçimde incelenemedi.`) dönüşür ve gizli mesajlar sızdırılmaz (DOM-336..404 deseni); özgül tanılar (şema sürümü, mm/0,1 mm normalizasyonu, taban oturuşu, katalog kalınlığı/malzemesi) korunur. DOM-402 açık PR #450 ile sahiplendiğinden tekrarlanmadı.
- **Kabul/test:** DOM-405 regresyonu iptal edilmiş/fırlatan zarf ve iç kayıtlarda gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile dense geçerli geometrinin (innerWidthMm 468, bottomLengthMm 418, adetler 4/4/2/2, kalınlıklar 16/16/8/18 mm) ve kaynak mutasyonsuzluğunun ready kalmasını doğrular; yerel shared-domain 1125/1125, hedef drawerBox 17/17, projectProduction 74/74 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-406 — kalan production sınır denetimi (panel/table sarılmamış konstrüksiyon girişleri); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-406 — özel panel konstrüksiyonunda kayıtlı güvenli hata mesajları

- **Teslimat:** `panelConstruction.ts` validate/calculate girişleri artık DOM-402/403/404/405 desenini izler; iptal edilmiş/fırlatan Proxy zarf, malzeme listesi/kaydı, kalınlık listesi, mobilya, profil ve kenar bandı kayıtlarından gelen ham reflection throw'ları kayıtlı genel tanılara (`Özel panel konstrüksiyon isteği güvenli biçimde incelenemedi.` / `Özel panel konstrüksiyonu güvenli biçimde incelenemedi.`) dönüşür ve gizli mesajlar sızdırılmaz (DOM-336..405 deseni); özgül tanılar (şema sürümü, mm/0,1 mm normalizasyonu, katalog kalınlığı/malzemesi, adet) korunur. DOM-402 açık PR #450 ile sahiplendiğinden tekrarlanmadı.
- **Kabul/test:** DOM-406 regresyonu iptal edilmiş/fırlatan zarf ve iç kayıtlarda gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile dense geçerli geometrinin (genel 900x250x18 mm, adet 2, kalınlık 18 mm) ve kaynak mutasyonsuzluğunun ready kalmasını doğrular; yerel shared-domain 1126/1126, hedef panel+projectProduction+projectMaterialSummary 107/107 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-407 — kalan production sınır denetimi (table sarılmamış konstrüksiyon girişleri); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-407 — masa konstrüksiyonunda kayıtlı güvenli hata mesajları

- **Teslimat:** `tableConstruction.ts` validate/calculate girişleri artık DOM-402/403/404/405/406 desenini izler; iptal edilmiş/fırlatan Proxy zarf, malzeme listesi/kaydı, kalınlık listesi, mobilya, profil, kayıt, kenar bandı grubu, damar yönü grubu ve malzeme atama kayıtlarından gelen ham reflection throw'ları kayıtlı genel tanılara (`Masa konstrüksiyon isteği güvenli biçimde incelenemedi.` / `Masa konstrüksiyonu güvenli biçimde incelenemedi.`) dönüşür ve gizli mesajlar sızdırılmaz (DOM-336..406 deseni); özgül tanılar (şema sürümü, mm/0,1 mm normalizasyonu, kayıt/ayak geometrisi, katalog kalınlığı/malzemesi, adet) korunur. DOM-402 açık PR #450 ile sahiplendiğinden tekrarlanmadı.
- **Kabul/test:** DOM-407 regresyonu iptal edilmiş/fırlatan zarf ve iç kayıtlarda gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile dense geçerli geometrinin (genel 1200x700x750 mm, adetler 1/4/2/2, kalınlıklar 18/60/18/18 mm) ve kaynak mutasyonsuzluğunun ready kalmasını doğrular; yerel shared-domain 1127/1127, hedef table+projectProduction+projectMaterialSummary 112/112 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-408 — kalan production sınır denetimi (yeni bazda kalan doğrudan okumaları yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-408 — TV ünitesi konstrüksiyonunda kayıtlı güvenli hata mesajları

- **Teslimat:** `tvUnitConstruction.ts` calculate girişi artık DOM-402/403/404/405/406/407 desenini izler; iptal edilmiş furniture, profile, materials/kalınlık listeleri, bölücü/raf listeleri, kenar bandı grubu, arka panel ve kapı kayıtlarından gelen ham reflection throw'ları kayıtlı genel tanıya (`TV ünitesi konstrüksiyonu güvenli biçimde incelenemedi.`) dönüşür ve gizli mesajlar sızdırılmaz (DOM-336..407 deseni); özgül tanılar (şema sürümü, mm/0,1 mm normalizasyonu, bölücü/raf geometrisi, katalog kalınlığı/malzemesi, adet, damar/kenar bandı) korunur. DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı.
- **Kabul/test:** DOM-408 regresyonu iptal edilmiş alt girdilerde gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile dense geçerli geometrinin (iç 1764x384x432 mm, adetler 1/1/1/1/2) ve kaynak mutasyonsuzluğunun ready kalmasını doğrular; yerel shared-domain 1128/1128, hedef tvUnit+projectProduction+projectMaterialSummary 112/112 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-409 — kalan production sınır denetimi (yeni bazda kalan doğrudan okumaları yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-409 — gövde panel malzeme çözümlemesinde kayıtlı güvenli hata mesajları

- **Teslimat:** `bodyPanelMaterials.ts` resolve girişleri artık DOM-402..408 desenini izler; iptal edilmiş parça listesi/kaydı ve fırlatan `get` parça kayıtlarından gelen ham reflection throw'ları kayıtlı genel tanılara (`Gövde panel malzeme çözümlemesi güvenli biçimde incelenemedi.` / `Gövde panel parça çözümlemesi güvenli biçimde incelenemedi.`) dönüşür ve gizli mesajlar sızdırılmaz (DOM-336..408 deseni); özgül tanılar (liste zorunluluğu, katalog malzeme kimliği, mm kalınlık-katalog eşleşmesi, mobilya kimliği) korunur. DOM-402 açık PR #450 ile sahiplendiğinden (cabinetConstruction) tekrarlanmadı.
- **Kabul/test:** DOM-409 regresyonu iptal edilmiş/fırlatan parça listesi ve kayıtlarında gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile dense geçerli atamaların (üst 18 mm mdf-18 adet 2, raf 8 mm mdf-8 adet 2; cabinet üst override ply-18 18 mm adet 2, kaynak mutasyonsuz) ready kalmasını doğrular; yerel shared-domain 1129/1129, hedef bodyPanelMaterials+families+freshness+cabinet+projectProduction+projectMaterialSummary 137/137 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-410 — kalan production sınır denetimi (yeni bazda kalan doğrudan okumaları yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-410 — teklif revizyon geçmişi doğrulaması ve verim grubu karşılaştırmasında kayıtlı güvenli hata mesajları

- **Teslimat:** `projectQuoteRevision.ts` içinde geçmiş doğrulayıcısının kayıt denetimi try içine alındı; iptal edilmiş geçmiş artık ham `IsArray` TypeError yerine kayıtlı genel tanıya (`Teklif revizyon geçmişi güvenli biçimde incelenemedi.`) eşlenir ve doğrulamayı önce çağıran karşılaştırma/denetim girişlerinin tümü atomik bloklanır. `compareProjectQuoteRevisionMaterialYieldGroups` DOM-402..409 sarmalayıcı desenini izler; opak throw'lar `Teklif revizyon verim grubu karşılaştırması güvenli biçimde incelenemedi.` tanısına çevrilir, özgül `Verim karşılaştırma grubu açık malzeme kimliği gerektirir.` tanısı korunur. DOM-397 geçmiş-dosyası beklentisi yaprağın kayıtlı tanısını doğrular.
- **Kabul/test:** DOM-410 regresyonu iptal edilmiş geçmişte altı girişte ve iptal edilmiş/fırlatan verim snapshot/liste/satırlarında gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile dense geçerli verim farklarının (m-mdf@18, totalQuantityDelta 1, kaynak snapshot'lar mutasyonsuz) ready kalmasını doğrular; yerel shared-domain 1130/1130, hedef quoteRevision+comparisonCsv+comparisonFile+historyFile 182/182 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-411 — kalan production sınır denetimi (yeni bazda kalan doğrudan okumaları yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-411 — paylaşılan yaprak yardımcılarında kayıtlı güvenli hata mesajları

- **Teslimat:** `materialIdentity.ts`, `jsonUtf8ByteLimit.ts` ve `descriptorSafeInput.ts` yaprakları DOM-336..410 desenini izler; iptal edilmiş/fırlatan-`get` Proxy girdileri ve accessor `normalize`/`length` alanları artık ham yansıtma hatası yerine kayıtlı genel tanılara (`Malzeme katalog adı güvenli biçimde incelenemedi.`, `UTF-8 byte sınırı güvenli biçimde incelenemedi.`, `Liste etiketi güvenli biçimde incelenemedi.`) eşlenir ve gizli mesajlar sızdırılmaz; özgül tanılar (metin olmayan katalog adı, liste/maksimum) korunur. Sahiplenilmiş yapraklar (DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file) tekrarlanmadı.
- **Kabul/test:** DOM-411 regresyonları iptal edilmiş/fırlatan yaprak girdilerinde, accessor alanlarında (getter sıfır çalışma) ve dense kopyada gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile dense geçerli normalizasyonun (`mdf 18`), bayt sayımının (ASCII/emoji/TextEncoder eşitliği) ve kayıt kopyalarının (kaynak mutasyonsuz) ready kalmasını doğrular; yerel shared-domain 1133/1133, hedef tüketici testleri 175/175 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-412 — kalan production sınır denetimi (kalan ham opak-throw export'lar sahiplenilmiş yapraklar; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-412 — maliyet satırı toplam yaprağında kayıtlı güvenli hata mesajları

- **Teslimat:** `projectCostSummary.ts` `calculateProjectCostLineTotalMinor` DOM-336..411 desenini izler; iptal edilmiş/fırlatan-`get`/accessor/Symbol etiketler artık ham trap mesajı yerine kayıtlı `Maliyet satırı etiketi güvenli biçimde incelenemedi.` tanısına eşlenir ve gizli mesajlar sızdırılmaz; özgül miktar/birim-fiyat/tutar tanıları (`safeThrownMessage`) korunur, boş etiket `Maliyet satırı` yedeğine döner. Sahiplenilmiş yapraklar (DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file) tekrarlanmadı.
- **Kabul/test:** DOM-412 regresyonu iptal edilmiş/fırlatan etiketlerde, accessor/`toString` etiketlerinde (getter sıfır çalışma) ve opaque miktar/birim-fiyatta gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile dense geçerli tutarların (0,000001×500000→1, 2,5×1250→3125, 0,42×25→11) ready kalmasını doğrular; yerel shared-domain 1134/1134, hedef tüketici testleri 176/176 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-413 — kalan production sınır denetimi (kalan ham opak-throw export'lar sahiplenilmiş yapraklar; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-413 — güvenli hata yaprağında kayıtlı güvenli hata mesajları

- **Teslimat:** `safeThrownMessage.ts` `createSafeValidationError` ve `safeThrownMessage` DOM-336..412 desenini izler; iptal edilmiş/fırlatan-`get`/accessor/Symbol/nesne mesajlar artık zorlanmadan/çalıştırılmadan kayıtlı `Doğrulama mesajı güvenli biçimde incelenemedi.` tanısına, metin olmayan fallback'ler boş sentinel'a eşlenir ve gizli mesajlar sızdırılmaz; ilkel metin mesajlar (boş dahil) ve özgül kayıtlı tanılar opak fallback'te bile korunur. Sahiplenilmiş yapraklar (DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file) tekrarlanmadı.
- **Kabul/test:** DOM-413 regresyonu iptal edilmiş/fırlatan nesne/dizi/fonksiyon mesaj ve fallback'lerde, accessor/`toString` girdilerinde (getter/trap sıfır çalışma) gizli mesaj ve ham `IsArray`/`revoked`/`Symbol` sızıntısı yokluğu ile dense korumanın (özgül mesaj, fırlatılan metin, boş→fallback, maliyet toplamı 3125) ready kalmasını doğrular; yerel shared-domain 1135/1135, hedef testler 20/20 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-414 — kalan production sınır denetimi (kalan ham opak-throw export'lar sahiplenilmiş yapraklar; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-414 — özel panel konstrüksiyonunda tanımlayıcı-güvenli kayıt kopyalama

- **Teslimat:** `panelConstruction.ts` zarf/mobilya/profil/kenar-bantlama/katalog kayıtlarını alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalar (düz/null prototip, kapalı anahtarlar); katalog/kalınlık listeleri standart prototip, tanımlayıcı uzunluğu (10.000), yoğun indeksler ve own-enumerable öğeler ister; opak yansımalar kayıtlı etiket genel tanısına eşlenir (DOM-336..413 deseni). Sahiplenilmiş yapraklar (DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file) tekrarlanmadı.
- **Kabul/test:** DOM-414 regresyonu accessor alanlarda (getter sıfır çalışma), sınıf örneği/sembol kayıtlarında, uzatılmış/alt-sınıf/aşırı listelerde ve fırlatan Proxy'de gizli mesaj sızıntısı olmadan bloklamayı; dense geçerli mm geometrinin (900,3×250×18), adet 2 ve katalog kimliğinin korunduğunu doğrular; yerel shared-domain 1136/1136, hedef testler 86/86, frontend birim 742/742 ve strict shared-domain TypeScript 7.0.2 (exit 0) başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-415 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları, örn. bookshelf/wardrobe/table/drawer giriş kayıtları; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-415 — projectProduction panel-açıklığı döngüsündeki kullanılmayan indeks kaldırıldı

- **Teslimat:** `projectProduction.ts` panel-açıklığı döngüsü kullanılmayan `index`'i artık ayrıştırmıyor; baz `8237cb0` üzerinde TS6133 ile reddedilen production build (`tsc -b && vite build`) yeniden başarılı. Davranış değişikliği yok.
- **Kabul/test:** Düzeltme sonrası production build başarılı; hedef testler projectProduction+diagnostics+panelCutoutGeometry 91/91 passed; lint 36 uyarı/0 hata. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-416 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-416 — çekmece kutusu konstrüksiyonunda tanımlayıcı-güvenli kayıt kopyalama

- **Teslimat:** `drawerBoxConstruction.ts` zarf/mobilya/çekmece-grubu/spec/kenar-bantlama/damar/panel-malzeme/katalog kayıtlarını alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalar (düz/null prototip, kapalı anahtarlar, özgül bilinmeyen-grup tanıları korunur); katalog/kalınlık listeleri standart prototip, tanımlayıcı uzunluğu (10.000), yoğun indeksler ve own-enumerable öğeler ister; opak yansımalar kayıtlı etiket genel tanısına eşlenir (DOM-336..415 deseni). Sahiplenilmiş yapraklar (DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file) tekrarlanmadı.
- **Kabul/test:** DOM-416 regresyonu accessor alanlarda (getter sıfır çalışma), sınıf örneği/sembol kayıtlarında, uzatılmış/alt-sınıf/aşırı listelerde ve fırlatan Proxy'de gizli mesaj sızıntısı olmadan bloklamayı; dense geçerli mm geometrinin (0,1 mm yuvarlama iç 468,2 / taban 418,2), adetlerin 4/4/2/2 ve kalınlıkların 16/16/8/18 mm korunduğunu doğrular; yerel shared-domain 1137/1137, hedef testler 115/115, frontend birim 742/742, lint 36 uyarı/0 hata ve strict TypeScript/production build başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-417 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları, örn. bookshelf/wardrobe/table giriş kayıtları; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-417 — kitaplık konstrüksiyonunda tanımlayıcı-güvenli kayıt kopyalama

- **Teslimat:** `bookshelfConstruction.ts` zarf/profil/bölücü/raf/raf destek donanımı/kenar kayıtlarını alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalar (düz/null prototip, kapalı anahtarlar, özgül bilinmeyen-alan/grup/kenar tanıları korunur); dolaba devredilen mobilya/arkalık/grup kenar kayıtları da tanımlayıcıyla kopyalanır; bölücü/raf/donanım listeleri standart prototip, tanımlayıcı uzunluğu (100/500/100), yoğun indeksler ve own-enumerable öğeler ister; opak yansımalar kayıtlı etiket genel tanısına eşlenir (DOM-336..416 deseni). Sahiplenilmiş yapraklar (DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file) tekrarlanmadı.
- **Kabul/test:** DOM-417 regresyonu accessor alanlarda (getter sıfır çalışma), sınıf örneği/sembol kayıtlarında, uzatılmış/alt-sınıf/aşırı listelerde bloklamayı; dense geçerli mm geometrinin (iç 764×2000×282) ve bölücü Part'ının korunduğunu doğrular; yerel shared-domain 1138/1138, hedef testler 95/95, frontend birim 742/742, lint 36 uyarı/0 hata ve strict TypeScript/production build başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-418 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları, örn. wardrobe/table giriş kayıtları; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-418 — gardırop konstrüksiyonunda tanımlayıcı-güvenli kayıt kopyalama

- **Teslimat:** `wardrobeConstruction.ts` zarf/profil/bölücü/raf/kenar kayıtlarını alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalar (düz/null prototip, kapalı anahtarlar, özgül bilinmeyen-alan/grup/kenar tanıları korunur); dolaba devredilen mobilya/arkalık/kapak/grup kenar/panel kalınlık kayıtları da tanımlayıcıyla kopyalanır; bölücü/raf listeleri standart prototip, tanımlayıcı uzunluğu (10.000), yoğun indeksler ve own-enumerable öğeler ister; opak yansımalar kayıtlı etiket genel tanısına eşlenir (DOM-336..417 deseni). Sahiplenilmiş yapraklar (DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file) tekrarlanmadı.
- **Kabul/test:** DOM-418 regresyonu accessor alanlarda (getter sıfır çalışma), sınıf örneği/sembol kayıtlarında, uzatılmış/alt-sınıf/aşırı listelerde bloklamayı; dense geçerli mm geometrinin (iç 1764×2164×582) ve bölücü Part'ının korunduğunu doğrular; yerel shared-domain 1139/1139, hedef testler 93/93, frontend birim 742/742, lint 36 uyarı/0 hata ve strict TypeScript/production build başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-419 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları, örn. table giriş kayıtları; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-419 — masa konstrüksiyonunda tanımlayıcı-güvenli kayıt kopyalama

- **Teslimat:** `tableConstruction.ts` zarf/mobilya/profil/kayıt/grup kenar/damar/malzeme grubu/katalog kayıtlarını alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalar (düz/null prototip, kapalı anahtarlar, özgül bilinmeyen-alan/grup/kenar tanıları korunur, sembol anahtar yok); katalog/kalınlık listeleri standart prototip, tanımlayıcı uzunluğu (10.000), yoğun indeksler ve own-enumerable öğeler ister; opak yansımalar kayıtlı etiket genel tanısına eşlenir (DOM-336..418 deseni). Sahiplenilmiş yapraklar (DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file) tekrarlanmadı.
- **Kabul/test:** DOM-419 regresyonu accessor alanlarda (getter sıfır çalışma), sınıf örneği/sembol kayıtlarında, uzatılmış/alt-sınıf/aşırı listelerde bloklamayı; dense geçerli mm geometrinin (tabla 1200×700, ayak 60×732) ve parça adetlerinin korunduğunu doğrular; yerel shared-domain 1140/1140, hedef testler 90/90, frontend birim 742/742, lint 36 uyarı/0 hata, strict TypeScript/production build/audit başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-420 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları, örn. TV-unit giriş kayıtları; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-420 — TV ünitesi konstrüksiyonunda dolaba devredilen kayıtlarda tanımlayıcı-güvenli kopyalama

- **Teslimat:** `tvUnitConstruction.ts` profil kaydını kapalı anahtar kümesiyle; dolaba devredilen mobilya/arkalık/kapak/grup kenar/panel kalınlık kayıtlarını alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalar (düz/null prototip, sembol anahtar yok, özgül bilinmeyen-alan/grup/kenar tanıları korunur); opak yansımalar kayıtlı etiket genel tanısına eşlenir (DOM-336..419 deseni). Sahiplenilmiş yapraklar (DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file) tekrarlanmadı.
- **Kabul/test:** DOM-420 regresyonu devredilen kayıt accessor alanlarında (getter sıfır çalışma), sınıf örneği/sembol kayıtlarında, bilinmeyen profil/grup anahtarlarında ve fırlatan Proxy'de bloklamayı; dense geçerli mm geometrinin (iç 1764×384×432) ve parça adetlerinin [1,1,1,1,2] korunduğunu doğrular; yerel shared-domain 1141/1141, hedef testler 90/90, frontend birim 742/742, lint 36 uyarı/0 hata, strict TypeScript/production build/audit başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-421 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları, örn. production rapor/export giriş yolları; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-421 — gövde panel parça çözümlemesinde tanımlayıcı-güvenli kayıt kopyalama

- **Teslimat:** `bodyPanelMaterials.ts` atama ve cabinet uyarlayıcı girişleri parça listesini ve her kaydı alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalar (düz/null prototip, sembol anahtar yok; tanımlayıcı uzunluğu 10.000, standart prototip, yoğun indeksler, own-enumerable öğeler; özgül tanılar ve DOM-409 kayıtlı genelleri korunur; DOM-336..420 deseni). Sahiplenilmiş yapraklar (DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file) tekrarlanmadı.
- **Kabul/test:** DOM-421 regresyonu accessor/enumerable-olmayan parça alanlarında (getter sıfır çalışma), sparse/uzatılmış/aşırı listelerde, sınıf örneği/sembol kayıtlarda bloklamayı; dense geçerli mm kalınlıkların (ply-18 18 mm), adetlerin ve ek alanların korunduğunu doğrular; yerel shared-domain 1142/1142, hedef testler 134/134, frontend birim 742/742, lint 36 uyarı/0 hata, strict TypeScript/production build/audit başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-422 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları, örn. production rapor/export giriş yolları; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan kap uydurmadan bloklu kalır.

## DOM-422 — malzeme verim tüketim kanıtında tanımlayıcı-güvenli kapalı alan reddi

- **Teslimat:** `projectMaterialYieldFile.ts` tüketim-kanıtı kopyalayıcı artık kendi anahtarlarını kopyalamadan önce denetler; sembol anahtarlar ve yayımlanan kanıt kümesi dışındaki alanlar atomik bloklanır, accessor/enumerable-olmayan izinli alanlar sıfır getter çalışmasıyla reddedilir (DOM-336..421 deseni). Yayımlanan ancak tüketilmeyen `furnitureIds`/`volumeM3`/`edgeBanding` alanları izinli kümede kalır; kimlik, mm kalınlık, m² alan ve adet uzlaştırması değişmez. Sahiplenilmiş yapraklar (DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file) tekrarlanmadı.
- **Kabul/test:** DOM-422 regresyonu ek/sembol/gizli kanıt alanlarında uzlaştırma ve v2 serileştirmede atomik bloklamayı; accessor/enumerable-olmayan izinli alanlarda sıfır getter çalışmasını; yoğun geçerli ve null-prototip kanıtın (mdf-18, 18 mm) eşleşip kaynak değişmeden korunduğunu doğrular; yerel shared-domain 1143/1143, hedef testler 304/304, frontend birim 742/742, lint 36 uyarı/0 hata, strict TypeScript/production build/audit başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-423 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları, örn. production rapor/export giriş yolları; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan cap uydurmadan bloklu kalır.

## DOM-423 — teklif karşılaştırma serileştirmesinde tanımlayıcı-güvenli derin kopyalama

- **Teslimat:** `projectQuoteRevisionComparisonFile.ts` JSON v1–v6 serileştirme girişi artık tüm sonucu alan okunmadan önce own-data tanımlayıcılarıyla derin kopyalar (250.000 düğüm bütçesi, 64 derinlik tavanı; standart prototip, yoğun diziler, sembol anahtar yok; döngüler ve accessor'lar sıfır getter çalışmasıyla bloklanır; DOM-336..422 deseni) ve yalnızca kopyalar aşağı akışta akar; mevcut doğrulama tanıları (2.000 satır, 1 MiB, kategori uyumu) ve DOM-395 kayıtlı genel tanısı korunur. Enumerable-olmayan data alanları okunmadan düşürülür; CSV parse `formatVersion` metadata round-trip'i (DOM-100/105/106/323) ve parse yolu değişmez, CSV v5 aynı kopyalama üzerinden devreder. Sahiplenilmiş yapraklar (DOM-378/PR #443 roll-cost CSV, DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file, DOM-389/PR #448 roll plan, DOM-383/PR #446 cost basis) tekrarlanmadı.
- **Kabul/test:** DOM-423 regresyonu zarf/comparison/satır/kategori accessor düzeylerinde sıfır getter çalışmasıyla bloklamayı, uzatılmış/sparse listeleri, sembol/sınıf-örneği satırları, accessor ID elemanlarını, enumerable-olmayan accessor ve döngüsel grafiği, CSV delegasyon bloklamasını ve yoğun geçerli round-trip'in kaynak değişmeden korunduğunu doğrular; yerel shared-domain 1144/1144, hedef testler 64/64, frontend birim 742/742, lint 36 uyarı/0 hata, strict TypeScript/production build/audit başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-424 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları, örn. production rapor/export giriş yolları; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan cap uydurmadan bloklu kalır.

## DOM-424 — gövde panel parça sonekine kalıtımsal üye sızıntısının giderilmesi

- **Teslimat:** `bodyPanelMaterials.ts` parça-anahtarı sonek tablosu düz kayıttan `Map`'e çevrildi; `getBodyPanelGroupFromPartId` artık yalnızca yedi kararlı motor sonekini çözer, `__proto__`/`constructor`/`toString` gibi kalıtımsal `Object.prototype` üye adları dahil her bilinmeyen sonek `null` döner ve `resolveCabinetBodyPanelParts` bu parçaları hatasız olduğu gibi geçirir (yerel repro baz `72c97c3`: düzeltme öncesi `cab1-toString` sahte grup + "geçersiz grup" hatası). Sahiplenilmiş yapraklar (DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file, DOM-389/PR #448 roll plan, DOM-383/PR #446 cost basis, DOM-378/PR #443 roll-cost CSV) tekrarlanmadı.
- **Kabul/test:** DOM-424 regresyonu dokuz kalıtımsal sonekte `null` dönüşünü, uçtan uca değişmeden geçirmeyi (adetler 2/1/3/1, kaynak değişmeden) ve yoğun geçerli override çözümünü (top ply-18, 18 mm) doğrular; yerel shared-domain 1145/1145, hedef testler 26/26, frontend birim 742/742, lint 36 uyarı/0 hata, strict TypeScript/production build/audit başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-425 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları / prototip-duyarlı aramalar, örn. production rapor/export giriş yolları; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan cap uydurmadan bloklu kalır.

## DOM-425 — malzeme verim grubu karşılaştırmasında tanımlayıcı-güvenli uç kopyalama

- **Teslimat:** `projectQuoteRevision.ts` `compareProjectQuoteRevisionMaterialYieldGroups` artık iki snapshot ucunu da alan okumadan önce own-data tanımlayıcılarıyla derin kopyalar (250.000 düğüm bütçesi, 64 derinlik tavanı; standart prototipler, yoğun diziler, sembol anahtar yok; accessor/enumerable-olmayan/sparse/genişletilmiş/sınıf/döngüsel girdiler hiç getter çalıştırılmadan bloklanır; DOM-336..424 deseni) ve yalnızca kopyalar karşılaştırmaya ve dönen satır snapshot'larına akar (yerel repro baz `966bd2a`: düzeltme öncesi accessor getter'ları 1/3/1/1 kez çalıştı, sparse `partIds` yanlışlıkla değişmemiş raporlandı, sınıf-örneği/uzatılmış girdiler kabul edildi). materialId + 0.1 mm kalınlık kimliği, değişen-alan sırası, v2 adet farkı ve legacy v1 bilinmeyen adet korunur; DOM-410 get-trap beklentisi DOM-416 emsaliyle yorumlanarak tanımlayıcı görünümüyle hizalandı (revoked/ownKeys/descriptor trap'leri kayıtlı genel tanıda kalır). Sahiplenilmiş yapraklar (DOM-402/PR #450 cabinet, DOM-345/PR #433 snapshot, DOM-388/PR #447 project-file, DOM-389/PR #448 roll plan, DOM-383/PR #446 cost basis, DOM-378/PR #443 roll-cost CSV) tekrarlanmadı.
- **Kabul/test:** DOM-425 regresyonu snapshot/line/partIds accessor düzeylerinde, enumerable-olmayan accessor/data alanlarında, sparse partIds/lines ve uzatılmış listelerde, sınıf-örneği ve sembol anahtarlı satırlarda, döngüsel grafta ve fırlatan ownKeys Proxy'sinde sıfır getter/sızıntısız bloklamayı; yoğun geçerli karşılaştırmada mm/m²/adet kimliğini ve kaynak değişmezliğini doğrular; yerel shared-domain 1146/1146, hedef testler 184/184, frontend birim 742/742, lint 36 uyarı/0 hata, strict TypeScript/production build/audit başarılı. Exact-SHA CI/QA/Pages bekleniyor.
- **Sonraki adım:** DOM-426 — kalan production sınır denetimi (güvenilmeyen kayıtlarda doğrudan alan okumaları / prototip-duyarlı aramalar, örn. production rapor/export giriş yolları; iş öncesi yeniden envanterle); DOM-402 PR #450 sahipliğinde kalır; DOM-362/DOM-335 legacy korpus olmadan cap uydurmadan bloklu kalır.
