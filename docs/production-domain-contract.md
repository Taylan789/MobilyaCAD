# Üretim Domain Entegrasyon Sözleşmesi

> Durum: mevcut kodun doğrulanmış sözleşmesini ve frontend yenileme ekibinin entegrasyon sınırlarını açıklar. Bu belge tek başına UI entegrasyonu veya üretime hazır CNC çıktısı anlamına gelmez.
>
> Kapsam: `Taylan789/MobilyaCAD` / `dev/github-work`. Ölçü birimi aksi açıkça belirtilmedikçe milimetredir (mm).

## 1. Sahiplik ve mimari sınır

- `domain/production/**`: frontend dışı üretim domain motoru ve ortak sözleşmeler. Bu alanı domain geliştirme akışı sürdürür.
- `frontend/**`: ayrı frontend yenileme dalının sahipliğindedir. Bu belge mevcut frontend tiplerini yalnızca entegrasyon gereksinimini tarif etmek için okur; frontend dosyalarını değiştirmez.
- Domain modelleri frontend'in `Part` tipine benzer alanlar taşısa da birebir aynı tip değildir. Özellikle domain gövde parçalarında `grainDirection` ve `cncOperations` alanları yoktur. Bir adapter bu alanları açıkça ele almadan domain sonucunu doğrudan CNC/üretim emri olarak sunmamalıdır.

## 2. Mevcut domain API'leri

### 2.1 Tek dolap konstrüksiyonu

Kaynak: `domain/production/cabinetConstruction.ts`

Giriş `CabinetConstructionRequest` sözleşmesidir:

- `schemaVersion: 1`
- `furniture`: `id`, `widthMm`, `heightMm`, `depthMm`, `material` ve isteğe bağlı `materialId`
- `profile`:
  - `panelThicknessMm`
  - `carcassStyle`: `between-sides` veya `over-sides`
  - `backPanel`: açıkça kapalı veya `overlay`, `grooved` (açık `grooveDepthMm`) ya da `inset` (açık `insetMm`) montajı
  - `shelfCount`
  - `doors`: kapalı `count: 0` veya açık adet, `full-overlay` / `half-overlay` / `inset` stili ve pozitif `gapMm`
  - `edgeBandingByGroup`: yedi panel grubunun her biri için `top`, `bottom`, `left`, `right` boolean değerleri
- `materials`: `id`, `name`, `category: "panel"`, `thicknessesMm` ve `unit: "mm"` alanları olan katalog kayıtları
- isteğe bağlı `panelMaterialOverrides`: panel grubu → katalog malzeme kimliği eşlemesi

Panel grupları: `leftSide`, `rightSide`, `top`, `bottom`, `shelf`, `back`, `door`.

Hesaplayıcı eksik ölçü, montaj, adet, kenar bayrağı veya katalog kalınlığı için varsayılan uydurmaz. Override malzemesi gerçek parça kalınlığını katalogda bulundurmalıdır. Legacy serbest metin malzeme kimliği olmayan satırlarda korunabilir.

Çıktı `CabinetConstructionResult` içindeki `innerDimensionsMm` ve `parts` listesidir. Parçalar `id`, `furnitureId`, `name`, `width`, `length`, `thickness`, `quantity`, `material`, isteğe bağlı `materialId` ve dört kenar bayrağını taşır. Ölçüler mm, adet pozitif güvenli tam sayıdır; boyutlar 0.1 mm hassasiyetinde yuvarlanır.

Gövde parça ID son ekleri sabit eşlemedir: `left-side`, `right-side`, `top`, `bottom`, `shelf`, `back`, `door`. Bilinmeyen parça anahtarı bir gövde panel grubu olarak tahmin edilmez.

### 2.2 Proje agregatörü

Kaynak: `domain/production/projectProduction.ts`

Çağrı: `calculateCabinetProjectProduction({ schemaVersion: 1, furniture: [...], drawerBoxes?: [...] })`.

- `furniture`, aile ayrımlı sürüm 1 isteklerini taşır. `family` alanı olmayan eski kayıtlar dolap olarak hesaplanır; `family: "cabinet"` açık dolap, `family: "bookshelf"` ise kitaplık konstrüksiyon motorunu seçer. Bilinmeyen aile reddedilir.
- Kitaplık isteği altı panel grubunun (yanlar, üst, alt, raf, arkalık) kenar bayraklarını açıkça ister; kapak profili ve `door` override'ı kabul edilmez. Dolap isteğinin eski alanları ve sonucu değişmez.
- İsteğe bağlı `drawerBoxes`, `calculateDrawerBoxConstruction` tarafından doğrulanan sürüm 1 çekmece kutusu isteklerini taşır. Her çekmece isteğinin `furniture.id` değeri `furniture` listesindeki bir mobilyaya ait olmalıdır.
- Aynı mobilya altında `drawerGroup.id` benzersiz olmalıdır. Bilinmeyen mobilya, yinelenen grup/parça kimliği veya geçersiz çekmece girdisi reddedilir.
- Çıktı, gövde, kitaplık ve çekmece satırlarını tek `parts` listesinde birleştirir. Çekmece satırları ek olarak `drawerGroupId` ve `grainDirection` taşır; `drawerGroups` ölçü özeti yalnızca en az bir çekmece grubu varsa bulunur.
- `drawerBoxes` alanı verilmeyen veya boş olan eski çağrılarda önceki sonuç şekli korunur; `drawerGroups` alanı eklenmez.

Gövde, kitaplık ve çekmece parçaları ayrı satırlar olarak kalır. Kaynak mobilya/parça kimlikleri, mm ölçüleri, katalog malzeme alanları, kenar bayrakları ve `quantity` korunur; adetler yeniden yorumlanmaz.

### 2.3 Proje malzeme tüketimi ve kenar bantlama özeti

Kaynak: `domain/production/projectMaterialSummary.ts`

Çağrı: `calculateProjectMaterialConsumptionSummary(projectProductionResult)`.

Girdi, agregatörün aynı `parts` listesini kullanan sürüm 1 sonucudur. Gruplama anahtarı katalog `materialId` (varsa), normalize malzeme adı ve gerçek `thicknessMm` değeridir. Aynı isimli fakat farklı kimlikli veya farklı kalınlıklı malzemeler ayrı kalır.

Özet alanları:

- `partLineCount`, `totalQuantity`
- net panel yüzey alanı `panelAreaM2`
- net hacim `volumeM3`
- `edgeBanding.widthEdgesLengthMm`, `lengthEdgesLengthMm`, `totalLengthMm`, `edgeCount`

`top/bottom` kenarları parça genişliği; `left/right` kenarları parça uzunluğu boyunca sayılır ve her kenar parça `quantity` değeriyle çarpılır. Alan 6, hacim 9, bant uzunluğu 0.1 ondalık basamağa yuvarlanır.
- Aynı mobilyaya bağlı birden fazla drawerBoxes grubu ayrı kimlik ve kendi panelMaterialIds/quantity değerleriyle tek proje Part listesine katılır. Malzeme özeti her grubun parça satırlarını malzeme kimliği ve gerçek kalınlığa göre birleştirir; adet, alan, hacim ve bant uzunluğu her satırın quantity değeriyle ağırlıklandırılır.

Bu değerler net tüketimdir. Fire, levha verimi, kerf, bant kalınlığı, rulo payı, donanım, fiyat, nesting, delik, CNC veya işçilik eklenmez.

Aynı Part listesinden gelen katalog/ölçü özeti ile calculateProjectEdgeBandingConsumptionSummary(value) kenar bandı tüketim özeti birlikte okunmalıdır. İkinci özet, açık edgeBandingByEdge yönsel atamasını ilgili kenarda kullanır; atanmamış yönlerde açık Part düzeyi edgeBandingMaterialId / edgeBandingUnit fallback'ini korur. Her iki kaynak da yoksa legacy tüketim edgeBandingId: null, unit: "mm" olarak görünür; fiyatlanmış katalog kimliği varmış gibi davranılmaz.

Kenar bandı tüketim satırındaki totalLengthMm fiziksel uzunluğu daima mm olarak verir. totalQuantity, yalnızca satırın açık unit alanına göre mm veya m cinsindedir; m dönüşümü açıkça totalLengthMm / 1000 olarak yapılır. Birim otomatik tahmin edilmez. Aynı Part snapshot'ından hesaplandığında tüm kenar bandı satırlarının totalLengthMm ve edgeCount toplamları, malzeme özetindeki edgeBanding.totalLengthMm ve edgeBanding.edgeCount ile eşleşmelidir. Snapshot, her yönün katalog kimliğini ve açık birimini de korur; bu atamalardan birinin değişmesi snapshot freshness karşılaştırmasında değişiklik sayılır. Bu çapraz kontrol JSON v2/CSV adapter desteği veya CNC üretim onayı anlamına gelmez.

JSON v2/v3 kesim planı freshness doğrulaması, canonical Part snapshot'ındaki her `edgeBandingByEdge` yönünün katalog kimliğini ve açık `mm` / `m` birimini de karşılaştırır. Kaydedilmiş plandan sonra bu kimlik veya birim değişirse plan `stale` olur; `createFreshProjectSheetCutPlanExport` `result: null` ve `json: null` döndürerek dışa aktarımı atomik biçimde engeller. JSON v3 levha kaynağı/revizyon metadatası kayıtlı JSON'da değişmeden kalır. Bu davranış legacy JSON v1/CSV adapter desteği veya CNC üretim onayı sağlamaz.


### 2.4 Çekmece kutusu konstrüksiyon domain motoru

Kaynak: `domain/production/drawerBoxConstruction.ts`

Çağrı: `calculateDrawerBoxConstruction({ schemaVersion: 1, furniture, drawerGroup, spec, materials })`.

- Mobilya ve çekmece grubu kimlikleri ayrı taşınır; çıktı parça kimlikleri mevcut `furnitureId-drawerGroupId-suffix` sözleşmesini korur.
- Dört panel grubu üretilir: yan paneller (2 × quantity), ön/arka paneller (2 × quantity), taban (quantity) ve görünür ön panel (quantity).
- `innerWidthMm = outerWidth - 2 × sideThickness`; `bottomLengthMm = outerDepth - 2 × frontBackThickness`. Sonuçlar 0.1 mm hassasiyetinde yuvarlanır ve pozitif kalmalıdır.
- Her grup için kalınlık, kenar bantlama bayrakları ve damar yönü açık girdidir. `panelMaterialIds` override'ı ilgili katalog kimliğini ve o grubun gerçek kalınlığını doğrular; override yoksa `materialId`, o da yoksa legacy serbest metin malzeme korunur.
- Taban montajı yalnızca `between-sides-and-front-back` olarak desteklenir. Eksik ölçü, katalog referansı, kenar bayrağı veya damar yönü varsayılmaz.
- Bu modül artık `calculateCabinetProjectProduction` içindeki isteğe bağlı `drawerBoxes` listesiyle proje seviyesinde birleştirilebilir. Her grup, mevcut bir gövde mobilya kimliğine bağlanır; grup ve parça kimlikleri proje çapında doğrulanır. Frontend JSON/CSV adapter'ı henüz bu domain alanını çağırmamaktadır.

Motor ray boşluğu, reveal, bağlantı, delik, işleme payı, CNC koordinatı, fire veya üretim güvenliği hesabı yapmaz. Gerçek ray/bağlantı seçimi ve fiziksel uygunluk operatör/atölye doğrulaması gerektirir.


### 2.5 Açık kitaplık konstrüksiyon domain motoru

Kaynak: domain/production/bookshelfConstruction.ts

Çağrı: calculateBookshelfConstruction({ schemaVersion: 1, family: "bookshelf", furniture, profile, materials, panelMaterialOverrides? }).

- Mobilya dış ölçüleri, ortak gövde kalınlığı, between-sides / over-sides konstrüksiyonu, raf adedi, arkalık montajı ve panel malzeme kataloğu açıkça verilir.
- Kenar bantlama ayarları yalnızca altı gerçek grup için zorunludur: leftSide, rightSide, top, bottom, shelf, back. Kapak grubu ve kapak profili bu ailede reddedilir.
- Geometri, mevcut doğrulanmış düz gövde hesaplayıcısı üzerinden üretilir; böylece iç ölçü, arkalık montajı, raf ölçüsü, malzeme override'ı ve 0.1 mm yuvarlama kuralları ikinci kez kopyalanmaz.
- Raflar tek parça satırında quantity = shelfCount olarak kalır. Parça kimlikleri mevcut gövde suffix sözleşmesini korur; sonuç family = bookshelf işaretini taşır.
- Proje agregatörü furniture listesinde kitaplık isteğini kabul eder ve kitaplık Part satırlarını gövde/çekmece parçalarıyla aynı proje listesine ekler. Malzeme özeti aynı Part listesinden quantity ağırlıklı hesaplanır.
- `profile.panelThicknessMmByGroup` isteğe bağlı kısmi bir mm kalınlık haritasıdır. Altı gerçek kitaplık grubundan (leftSide, rightSide, top, bottom, shelf, back) yalnızca verilenler override edilir; diğer gruplar legacy `panelThicknessMm` değerini kullanır. Eski isteklerde alanın bulunmaması önceki geometriyi aynen korur.
- Yan panel kalınlıkları iç genişliği; `over-sides` konstrüksiyonunda üst/alt kalınlıkları iç yüksekliği ve yan panel boyunu etkiler. Raf kalınlığı raf Part satırına uygulanır. `back` override'ı etkin arkalığın profil kalınlığının yerine geçer; içten montaj derinlik hesabı da bu etkin kalınlığı kullanır. Kapak grubu kitaplıkta reddedilir.
- Kalınlığı override edilen her grup için seçili malzeme kimliği (grup override'ı veya mobilyanın varsayılan `materialId` değeri) zorunludur ve katalog kaydının `thicknessesMm` listesinde gerçek kalınlık bulunmalıdır. Serbest metin legacy malzeme, grup kalınlığı override'ı verilmediğinde geriye uyumlu kalır.
- Dikey bölücü, raf aralığı, duvar sabitlemesi, delik, bağlantı, donanım, nesting, CNC, fire veya üretim güvenliği hesabı bu dilime dahil değildir; bunlar ayrı ve açık parametreli dilimlerdir.

### 2.6 Kitaplık dikey bölücüleri

Kaynak: `domain/production/bookshelfConstruction.ts`

- Sürüm 1 kitaplık isteği, geriye uyumluluk için opsiyonel root `verticalDividers` listesi kabul eder; alanın olmaması veya `[]` verilmesi mevcut kitaplık parça listesini değiştirmez.
- Her bölücü açık `id`, iç sol yüzden `offsetFromInnerLeftMm`, `thicknessMm`, katalog `materialId`, dört kenar için `edgeBanding` bayrakları ve `grainDirection` taşır. Varsayılan kalınlık, malzeme, bağlantı veya konum üretilmez.
- Bölücü, doğrulanmış kitaplık iç derinliği boyunca ve net iç yüksekliği boyunca tek bir tam yükseklik Part satırı olarak üretilir. Yalnızca yatay ofset ve kalınlık aralığı doğrulanır; bağlantı/delik, montaj payı veya CNC koordinatı hesaplanmaz.
- Bölücü listesi en fazla 100 kayıt içerir; kimlikler benzersizdir; bölücüler 0.1 mm hassasiyetinde normalize edilir, iç genişlik sınırını aşamaz ve birbirleriyle çakışamaz. Seçilen katalog malzemesi gerçek bölücü kalınlığını içermelidir.
- Tam genişlik `shelfCount` ile dikey bölücü aynı anda kullanılamaz; bu kombinasyon sessizce kesişen parçalara dönüştürülmez. Bölme bazlı raf yerleşimi sonraki ayrı dilimdir.
- Proje agregatörü bu satırları aynı `parts` listesine taşır; malzeme özeti quantity, net alan/hacim ve açık kenar bayraklarını aynı kaynak Part listesi üzerinden hesaplar.
- Bu opsiyonel istek alanı mevcut JSON v1 dosya biçimini veya frontend adapter'ını kendiliğinden değiştirmez. UI entegrasyonu, kitaplık isteğine açık `verticalDividers` listesi göndermeli; bölücü varken tam genişlik raf sayısını sıfır tutmalı ve domain blocked tanılarını göstermelidir.

### 2.7 Masa ailesinin proje agregatörüne bağlanması

Kaynaklar: `domain/production/tableConstruction.ts`, `domain/production/projectProduction.ts`, `domain/production/projectMaterialSummary.ts`.

- Proje isteğinde `family: "table"` bulunan kayıtlar `calculateTableConstruction` motoruna yönlendirilir; `TableConstructionPart` satırları cabinet/bookshelf/drawer satırlarıyla aynı `parts` listesine eklenir.
- Masa mobilya sonucu `overallDimensionsMm: { width, length, height }` alanını taşır. Dolap ve kitaplık sonuçlarının `innerDimensionsMm` alanı ve family-less legacy dolap sonucu değişmez; masa sonucuna sahte iç ölçü eklenmez.
- Stabil parça ID'si, kaynak `furnitureId`, mm ölçüleri, quantity, `materialId`, kenar bantlama ve damar yönü aynen korunur. Masa motoru kendi başına çekmece parçası üretmez; proje agregatörü, açıkça sağlanan `drawerBoxes` isteklerini `furnitureId` ile projedeki bir mobilyaya bağlayabilir. Masa için otomatik çekmece veya ölçü varsayımı yapılmaz.
- Proje malzeme özeti aynı birleşik `parts` listesini kullanır. Malzeme katalog kimliği ve gerçek kalınlık grupları ayrıdır; quantity ağırlıklı net alan/hacim ve yalnızca açık kenar bayraklarından bant uzunluğu hesaplanır.
- Kabul testleri cabinet + bookshelf + table karışık projede legacy/inner/overall ölçü şekillerini, masa parça ID/adet/malzeme alanlarını ve aynı liste üzerinden masa alan/hacim/bantlama toplamlarını doğrular. Bozuk masa isteği ve bilinmeyen aile reddedilir.
- Bu entegrasyon yalnızca domain agregatörüdür. Frontend JSON v1/CSV adapter'ı henüz bu domain API'yi çağırmaz; UI, CNC, nesting, bağlantı koordinatı, fire, levha verimi, fiyat veya üretim güvenliği onayı sağlamaz.

## 3. Mevcut frontend proje verisi ve uyumluluk

Kaynaklar: `frontend/src/types/placedFurniture.ts`, `frontend/src/engine/projectFile.ts`, `frontend/src/engine/drawerBoxParts.ts`, `frontend/src/engine/projectProduction.ts`.

- Dosya biçimi `format: "MobilyaCAD"`, `formatVersion: 1`; oda ölçüleri mm'dir. `materials` isteğe bağlıdır.
- Eski v1 dosyalarında `room.unit` ve `drawerBoxSpecs` bulunmayabilir; mevcut parser bunları geriye uyumlu kabul eder ve oda ölçülerini mm yorumlar.
- `PlacedFurniture` mevcut durumda `drawerBoxSpecs?: DrawerBoxProjectConfig[]` alanını taşır. Bu konfigürasyonlar proje v1 JSON içinde saklanır; hesaplanan domain sonuçları henüz bu dosya biçimine bağlanmış değildir.
- Çekmece kutusu girdisi açık dış genişlik, yan yüksekliği, dış derinlik, dört panel grubu için kalınlık, görünür ön ölçüleri, adet, malzeme, kenar bayrakları, damar yönü ve yalnızca `between-sides-and-front-back` taban kurgusunu ister. Ray boşluğu, reveal, bağlantı ve CNC koordinatı çıkarılmaz.
- Çekmece kutusu geometrisinin mevcut kullanıcı akışı `frontend/src/engine/drawerBoxParts.ts` içindedir. Aynı açık ölçü ve panel grubu sözleşmesini kullanan frontend dışı domain motoru `domain/production/drawerBoxConstruction.ts`, artık proje agregatörünün isteğe bağlı `drawerBoxes` girdisine bağlanmıştır. Frontend JSON v1 / CSV adapter'ı henüz bu domain agregatörünü çağırmamaktadır.
- Frontend `projectProduction.ts` mevcut aşamada yalnızca belirli düz mutfak gövde katalog kimliklerini destekler; köşe, cihaz ve evye varyasyonları ile diğer mobilya ailelerini özel geometri olmadan dışarıda bırakır. Çekmece yapılandırması geçersiz/eksikse kesim listesi dışa aktarımı engellenir.

Önemli veri boşluğu: mevcut `PlacedFurniture` tipinde gövde panel grubu malzeme override'larını kalıcılaştıran bir alan henüz tanımlı değildir. Domain `panelMaterialOverrides` girdisini kabul etse de frontend bunu proje v1'e eklemiş gibi davranmamalıdır. Gelecekte eklenecek alanlar v1'e yalnızca opsiyonel ve eski dosyalar için güvenli varsayılanı olmayan şekilde eklenmeli; uyumsuz değişiklikte format sürümü artırılmalıdır.

## 4. Frontend entegrasyon akışı

Frontend sahibi entegrasyonu aşağıdaki sırayla yapmalıdır:

1. Her desteklenen mobilya için mevcut `PlacedFurniture`, katalog kaydı, mobilyaya çözülmüş konstrüksiyon kuralları ve malzeme kataloğundan aile ayrımlı bir istek üret: legacy/dolap için `CabinetConstructionRequest`, açık kitaplık için `BookshelfConstructionRequest`, masa için `TableConstructionRequest` üret.
2. mm ölçülerini dönüştürmeden taşı; mm dışı bir kaynaktan dönüşüm gerekiyorsa tek adapter noktasında yap ve test et.
3. `materialId` ve panel override referanslarını katalogda doğrula; gerçek parça kalınlığı `thicknessesMm` listesinde yoksa sonucu hatalı/engelli göster.
4. Her mobilyanın stabil ID'sini ve agregatörün ürettiği parça ID'sini aynen koru. Dolap, kitaplık ve masa isteklerini `furniture` listesinde; yalnızca ilgili gövde mobilyasına ait açık çekmece isteklerini `drawerBoxes` alanında aynı agregatör çağrısına ver.
5. Domain `ProjectProductionPart` birleşiminde gövde, masa ve çekmece satırlarını ayırt et. Çekmece satırlarının `drawerGroupId` ve `grainDirection` alanlarını koru; gövde satırlarına uydurma damar yönü veya CNC operasyonu ekleme.
6. Malzeme özeti aynı birleşik agregatör sonucundan hesaplanmalıdır; UI veya CSV için ikinci, bağımsız geometri hesabı yazılmamalıdır.
7. Üretilmiş parça listesi ve özet proje JSON'a sessizce yazılmaz. JSON v1 mevcut tasarım girdilerini ve katalog referanslarını saklamaya devam eder; türetilmiş sonuç gerektiğinde yeniden hesaplanır.

### UI durumları ve kabul kriterleri

- **Hazır:** desteklenen tüm mobilyalar doğrulanmış ve parça listesi/özet hesaplanmışsa parça adedi, quantity, mm ölçüleri, malzeme kimliği, kalınlık ve kenar bantlama toplamı gösterilir.
- **Boş:** projede desteklenen üretim mobilyası yoksa sıfır parçalı sahte kesim listesi veya tahmini malzeme maliyeti gösterilmez; boş durum açıkça anlatılır.
- **Kısmi destek:** desteklenmeyen mobilyalar `unsupportedFurniture` gerekçeleriyle listelenir; eksik aileler sessizce düz gövdeye dönüştürülmez.
- **Engelli / hata:** `errors`, `blockedFurniture` veya `exportBlockReason` varsa üretim dışa aktarımı engellenir ve ilgili mobilya/parça sebebi gösterilir.
- **Geriye uyumluluk:** eski v1 dosyaları yeni opsiyonel alanlar olmadan açılabilmeli; yeni alanların bozuk veya bilinmeyen enum değerleri sessizce atılmamalıdır.
- **İzlenebilirlik:** her parça kaynak mobilyasına, malzeme kataloğu kimliğine ve kullanılan açık konstrüksiyon girdilerine geri bağlanabilmelidir.

## 5. Açıkça kapsam dışı olanlar

Bu sözleşme makineye hazır CNC, DXF, nesting/levha optimizasyonu, kesim kerfi, fire, levha verimi, donanım/bağlantı koordinatı, ray boşluğu, fiyat, işçilik veya fiziksel üretim güvenliği onayı sağlamaz. Bunlar için kullanıcı kataloğu, gerçek üretici standardı ve atölye doğrulaması gerekir.

## 6. Sıradaki teknik dilimler

1. Frontend sahibi, mevcut `drawerBoxSpecs` kayıtlarını domain `drawerBoxes` isteklerine dönüştüren adapter'ı kendi frontend dalında uygulasın; JSON v1 geriye uyumluluğunu ve boş/hata durumlarını korusun.
2. [x] Kitaplık panel grubu bazlı kalınlık girdileri ve gerçek katalog kalınlığı doğrulaması.
3. [x] Masa motorunu proje agregatörüne bağla; aileye özgü `overallDimensionsMm` ve ortak Part listesi doğrulandı.
4. [x] `calculateCabinetProjectProductionWithDiagnostics` ile desteklenmeyen aile, geçersiz konstrüksiyon/çekmece ve proje düzeyi hataları açıkça raporla; bloklu projede kısmi Part listesi verme.
5. Frontend sahibi domain agregatörünü JSON v1/CSV adapter'ına bağladıktan sonra aynı Part listesinin export ile birebir uzlaştığını otomatik test et.

### Proje üretim hazır olma raporu

Kaynak: `domain/production/projectProduction.ts`.

- `calculateCabinetProjectProductionWithDiagnostics(value)` `cabinet`, `bookshelf` ve `table` ailelerini doğrular; bilinmeyen aileleri `unsupportedFurniture` listesinde mobilya ID'siyle bildirir.
- Geçersiz mobilya/çekmece konfigürasyonları `blockedFurniture` içinde `invalid-request`, `invalid-construction` veya `invalid-drawer` koduyla döner. Proje zarfı ve yinelenen kimlik sorunları `projectErrors` alanındadır.
- `status` `ready`, `blocked` veya `empty`; `canExport` yalnızca hatasız ve boş olmayan projede true'dur.
- Herhangi bir hata varsa `result: null`; kısmi parça listesi dışarı verilmez. UI tanılama gösterebilir ancak blocked durumda kesim listesi/CSV export etmemelidir.
- Eski `calculateCabinetProjectProduction` strict API'si ve geçerli proje sonuç şekli korunur. Boş proje strict agregatörde boş sonuç döndürür; rapor ise boş durumu ayrıca işaretler.
- Hesap CNC, ray/donanım, delik, nesting, fire veya fiyat tahmini yapmaz; fiziksel üretim onayı değildir.


### 2.6 Açık parametreli masa konstrüksiyon domain motoru

Kaynak: `domain/production/tableConstruction.ts`

Çağrı: `calculateTableConstruction({ schemaVersion: 1, family: "table", furniture, profile, materials })`.

- Mobilya ölçülerinde `widthMm` ve `lengthMm` tabla plan ölçüleridir; `heightMm` zeminden tabla üst yüzeyine toplam yüksekliği belirtir.
- Profil tabla kalınlığını, ayak en/derinlik kesitini ve ayak adedini açıkça ister. Ayak yüksekliği yalnızca `heightMm - topThicknessMm` olarak hesaplanır; sonuç 0.1 mm hassasiyetinde pozitif olmalıdır.
- Kayıtlar `enabled: false` ile kapatılabilir. Etkin kayıtta uzun/kısa kayıt uzunlukları ve adetleri ayrı ayrı verilir; kullanılmayan yönün uzunluğu ve adedi sıfır olmalıdır. Kayıt yüksekliği ve kalınlığı açıkça sağlanır.
- Parça grupları `top`, `legs`, `longApron`, `shortApron` şeklindedir. Her grup için dört kenar bantlama bayrağı ve `length | width | none` damar yönü açıkça verilir. Grup malzeme override'ı katalog kimliği ve gerçek `thicknessesMm` değeriyle doğrulanır.
- Çıktı tabla, ayak ve etkin kayıtları ayrı satırlar olarak verir; stabil parça kimliği, kaynak mobilya kimliği, mm ölçüleri, quantity, malzeme kimliği, kenar bantlama ve damar yönü korunur.
- Bu ilk dilim bir kesim-parça hesabıdır; ayak/kayıt konumları, tabla taşması, birleşim/vida standardı, delik, donanım, CNC, nesting, fire veya montaj güvenliği üretmez. Fiziksel yerleşim ve bağlantı seçimi atölye tarafından doğrulanmalıdır.


## 7. Masa motoru sonrası güncel domain sırası — 16 Kasım 2026

1. Masa ailesini `calculateCabinetProjectProduction` proje agregatörüne ekle. `ProjectProductionPart` birleşimine `TableConstructionPart` eklenirken eski cabinet/bookshelf isteklerinin sonuç şekli ve legacy family-less davranışı değişmemelidir.
2. Proje mobilya sonucunda masa için `overallDimensionsMm` gibi aileye özgü dış ölçü alanı ekle; mevcut cabinet/bookshelf `innerDimensionsMm` alanını kaldırma veya yeniden yorumlama. Eski sonuçlarda yeni alan bulunmaması geriye uyumlu kalmalıdır.
3. `calculateProjectMaterialConsumptionSummary` aynı birleşik Part listesinden masa quantity, net alan/hacim ve kenar bantlama toplamlarını hesaplamalı; farklı ailelerin malzeme kimliği/kalınlık grupları ayrılmalıdır.
4. Desteklenmeyen aile ve eksik konfigürasyonlar için proje düzeyinde açık `unsupportedFurniture` / hata tanılaması tasarla; bilinmeyen aile hiçbir zaman dolap olarak varsayılmamalıdır.
5. Frontend sahibi domain agregatörünü JSON v1/CSV adapter'ına bağlarken masa sonuçlarını aynı Part listesinden kullanmalı; bu domain dalı `frontend/**` dosyalarını değiştirmez.

Bu sıra masa motorunun mevcut durumunu supersede eder; motor tek başına üretim koordinatı, bağlantı standardı veya CNC çıktısı sağlamaz.


## 2.8 Açık parametreli gardırop gövdesi ve dikey bölücüler

Kaynak: domain/production/wardrobeConstruction.ts ve domain/production/projectProduction.ts.

Çağrı: calculateWardrobeConstruction({ schemaVersion: 1, family: "wardrobe", furniture, profile, materials, verticalDividers }).

- Gardırop dış ölçüleri, gövde stili, panel kalınlıkları, arkalık, raf ve kapak ayarları mevcut cabinet gövde motorunun açık parametreli sözleşmesini kullanır; legacy dolap hesapları değişmez.
- verticalDividers alanı zorunludur. Boş liste, dikey bölücü olmadığını açıkça belirtir. Her bölücü için benzersiz kimlik, iç sol panel yüzünden sol yüzüne kadar mm ofset, pozitif kalınlık, katalog malzeme kimliği, dört kenar bandı bayrağı ve damar yönü açıkça sağlanır.
- Gardırop `innerDimensionsMm.height`, üst ve alt panel kalınlıkları dış yükseklikten çıkarılarak net iç açıklık olarak döner; bu ailede dikey bölücü de aynı net yüksekliğe göre üretilir. Legacy cabinet/bookshelf sonuçları değiştirilmez. Konumlar 0.1 mm hassasiyetinde doğrulanır; bölücüler birbirleriyle çakışamaz ve iç genişlik sınırını aşamaz. Katalogda bulunmayan malzeme veya eşleşmeyen kalınlık reddedilir.
- Bölücü varken `profile.shelfCount` ile tam genişlik rafı reddedilir. Açık ölçülü `shelves` alanı ise bölme bazlı rafları destekler; her rafın sol/sağ X ofseti, net iç tabandan Y kotu, ön Z ofseti, derinliği, kalınlığı, katalog `materialId`, dört kenar bandı bayrağı ve damar yönü açıkça sağlanır. Raf açıklığı bölücü yüzleri arasında kalmalı; raflar net iç genişlik/yükseklik/derinlik sınırlarını aşmamalı ve birbirleriyle hacimsel olarak çakışmamalıdır. Rafların katalog kalınlığı gerçek malzemede bulunmalıdır.
- Proje agregatörü wardrobe ailesini destekler; sonuç cabinet/bookshelf ile aynı innerDimensionsMm alanını ve ortak Part listesini kullanır. Malzeme tüketim özeti bölücü satırlarını aynı quantity/alan/hacim/kenar bantlama hesabına dahil eder.
- Bu dilim askı borusu, çekmece yerleşimi, kısmi bölücü, raf taşıma kapasitesi, menteşe/delik, bağlantı elemanı, nesting, CNC veya montaj güvenliği hesaplamaz. Fiziksel üretimden önce atölye doğrulaması gerekir.
- Frontend JSON v1/CSV adapter'ı bu domain motoruna henüz bağlı değildir; frontend sahibi family=wardrobe için explicit verticalDividers/shelves girdilerini ve ready/blocked tanı durumunu ayrı entegrasyon diliminde bağlamalıdır. Bu otomasyon frontend/** dosyalarını değiştirmez.


### 2.9 Açık ölçülü gardırop bölme rafları

Kaynak: `domain/production/wardrobeConstruction.ts`.

- `WardrobeConstructionRequest.shelves` geriye uyumlu opsiyonel bir alandır. Alanın olmaması veya boş liste, özel raf üretilmeyeceğini belirtir; mevcut v1 wardrobe istekleri geçerli kalır.
- Her raf benzersiz bir `id`, `leftOffsetMm`, `rightOffsetMm`, `heightFromInnerBottomMm`, `frontOffsetMm`, `depthMm`, `thicknessMm`, katalog `materialId`, dört kenar bantlama bayrağı ve `width | length | none` damar yönü ister. Tüm ölçüler mm'dir ve 0.1 mm hassasiyetinde normalize edilir.
- Parça ölçüleri `width = depthMm`, `length = rightOffsetMm - leftOffsetMm`, `thickness = thicknessMm` olarak türetilir. Raf sol/sağ ofsetleri iç sol yan panel yüzüne; yükseklik net iç taban yüzüne; ön ofset iç ön referans düzlemine göredir.
- Net gardırop iç yüksekliği dış yükseklikten gerçek üst/alt panel kalınlıkları çıkarılarak hesaplanır. Bu düzeltme yalnızca wardrobe sonucu ve bölücüler için geçerlidir; legacy cabinet/bookshelf geometri sözleşmesi değişmez.
- Raflar bölücü panel aralıklarının içine tamamen sığmalıdır; bölücü alanına giren, iç sınırları aşan, katalogda bulunmayan malzeme/kalınlık kullanan, yinelenen kimlik taşıyan veya başka rafla 3D hacimde çakışan istek reddedilir. Yüzeylerin yalnızca temas etmesi çakışma sayılmaz.
- Özel raflarla `profile.shelfCount` tam genişlik rafları aynı istekte birleştirilemez. Bu, çift sayım ve çakışan üretim satırlarını engeller.
- Proje agregatörü ve malzeme tüketim özeti rafları ortak Part listesi üzerinden taşır; her raf quantity 1 olarak ayrı izlenir. Frontend JSON v1/CSV adapter entegrasyonu bu domain diliminin kapsamında değildir.
- Bu model raf panel geometrisi ve yerleşim zarfını doğrular; raf taşıma kapasitesi, bağlantı elemanı, delik, ray/donanım, CNC, nesting, fire veya montaj güvenliği hesaplamaz. Fiziksel üretim öncesi atölye doğrulaması gerekir.


## 2.10 Floor-standing TV ünitesi v1

Kaynak: `domain/production/tvUnitConstruction.ts` ve `domain/production/projectProduction.ts`.

Çağrı: `calculateTvUnitConstruction({ schemaVersion: 1, family: "tv-unit", mounting: "floor-standing", furniture, profile, materials, panelMaterialOverrides? })`.

- V1 sözleşmesi `family: "tv-unit"` ve `mounting: "floor-standing"` alanlarını açıkça ister. Gövde dış ölçüleri, panel kalınlıkları, gövde stili, arkalık, raf/kapak, panel malzeme override'ları ve kenar bantlama mevcut cabinet motorunun aynı doğrulanmış parametrelerini kullanır.
- Çıktı `family: "tv-unit"`, `mounting: "floor-standing"`, `innerDimensionsMm` ve ortak Part satırlarını taşır. Proje agregatörü TV ünitesini ayrı bir desteklenen aile olarak tanır; kaynak mobilya/parça kimlikleri, mm ölçüleri, quantity, katalog malzeme kimliği ve kenar bayrakları korunur. Malzeme tüketimi aynı Part listesinden hesaplanır.
- Bu dilim yalnızca açıkça tanımlanmış, zemine oturan gövde parçalarını kapsar. Ayak, baza/plinth, duvar braketi, ankraj, duvar taşıma kapasitesi, TV yükü, bağlantı/delik, donanım, CNC, nesting, fire veya fiyat hesabı üretmez.
- `mounting: "wall-mounted"` ve diğer montaj biçimleri reddedilir; gerçek üretici/duvar/ankraj standardı doğrulanmadan duvara montajlı üretim verisi sunulmaz.
- Frontend JSON v1/CSV adapter'ı bu aileyi henüz çağırmaz. Ayrı frontend sahibi, TV ünitesi isteği için açık montaj seçimini, `ready/blocked` raporunu ve ortak Part listesini kendi entegrasyon testleriyle bağlamalıdır. Bu domain dilimi hiçbir `frontend/**` dosyasını değiştirmez.


### 2.11 Açık ölçülü floor-standing TV ünitesi rafları

Kaynak: domain/production/tvUnitConstruction.ts ve domain/production/projectProduction.ts.

- TvUnitConstructionRequest.shelves geriye uyumlu opsiyonel bir alandır. Alanın bulunmaması veya boş liste mevcut TV ünitesi v1 davranışını korur; profile.shelfCount ile üretilen tam genişlik raflar aynı şekilde çalışmaya devam eder.
- Özel raflar için benzersiz id, iç sol yan panel yüzünden sol/sağ ofset, net iç taban referansından alt yüzey kotu, iç ön referans düzleminden ön ofset, derinlik, kalınlık, katalog materialId, dört kenar bandı bayrağı ve width | length | none damar yönü açıkça sağlanır. Ölçüler mm ve 0.1 mm hassasiyetinde normalize edilir.
- Raf parçası width = depthMm, length = rightOffsetMm - leftOffsetMm, thickness = thicknessMm, quantity = 1 olarak ortak Part listesine eklenir. Kendi malzeme kimliği ve katalog kalınlığı kullanılır; diğer gövde panellerinin grup override'larından türetilmez.
- Raflar gövde motorunun net iç genişliği/derinliği ve dış yükseklikten üst-alt gerçek panel kalınlıkları çıkarılarak bulunan net iç yüksekliği içinde kalmalıdır. Raflar 3D hacimde çakışamaz; yalnızca yüzey teması kabul edilir. Açık ölçülü raflarla profile.shelfCount birlikte kullanılamaz.
- Proje agregatörü yeni TV raf Part satırlarını aynı listeye taşır; malzeme özeti quantity, alan, hacim ve kenar bantlamayı bu gerçek Part satırlarından hesaplar.
- Bu dilim bölücü/compartment paneli, raf taşıma kapasitesi, ayak/baza, duvar braketi/ankraj, bağlantı/delik, donanım, CNC, nesting, fire veya fiyat hesabı üretmez. Bu sınırlar için üretici/atölye girdisi ve fiziksel doğrulama gerekir.
- Frontend JSON v1/CSV adapter'ı bu alanı henüz çağırmaz; frontend sahibinin family: tv-unit için shelves girdisini ve ready/blocked raporunu ayrı otomatik entegrasyon testleriyle bağlaması gerekir. Bu otomasyon hiçbir frontend/** dosyasını değiştirmez.


## 2.12 Açık ölçülü floor-standing TV ünitesi dikey bölücüleri

Kaynak: `domain/production/tvUnitConstruction.ts` ve mevcut `projectProduction.ts` / `projectMaterialSummary.ts` akışı.

Çağrı: `calculateTvUnitConstruction({ schemaVersion: 1, family: "tv-unit", mounting: "floor-standing", furniture, profile, materials, verticalDividers?, shelves? })`.

- `verticalDividers` geriye uyumlu opsiyonel bir listedir. Alanın bulunmaması veya `[]`, önceki TV ünitesi v1 gövde/raf davranışını korur. Sonuçtaki `innerDimensionsMm.height`, dış yükseklikten gerçek üst/alt panel kalınlıkları çıkarılmış net iç açıklıktır (420 mm dış yükseklik ve 18 mm üst/alt panel için 384 mm).
- Her panel benzersiz `id`, iç sol yan panel yüzünden sol yüz ofseti, net iç tabandan alt yüzey ofseti, açık `heightMm`, iç ön referanstan `frontOffsetMm`, açık `depthMm`, `thicknessMm`, katalog `materialId`, dört kenar bantlama bayrağı ve `width | length | none` damar yönü taşır. Hiçbir bölücünün tam yükseklikte veya tam derinlikte olduğu varsayılmaz.
- Bütün ölçüler mm'dir ve 0.1 mm hassasiyetinde normalize edilir. Panelin sağ yüzü `leftOffsetMm + thicknessMm`; üst yüzü `bottomOffsetMm + heightMm`; arka yüzü `frontOffsetMm + depthMm` olarak doğrulanır. Net iç genişlik/yükseklik/derinlik dışına taşma, yinelenen kimlik, bilinmeyen alan, katalogda bulunmayan malzeme veya gerçek katalog kalınlığıyla uyuşmayan panel reddedilir.
- Dikey bölücüler birbiriyle ve özel raflarla pozitif hacimde çakışamaz. Yüzey teması serbesttir; rafın bölücü yüzünde bitmesi ve diğer bölmede başlaması geçerlidir. Bölücü varken koordinatsız `profile.shelfCount` tam genişlik rafları reddedilir; kullanıcı bölme raflarını açık `shelves` girdileriyle tanımlar.
- Üretilen Part satırı `width = depthMm`, `length = heightMm`, `thickness = thicknessMm`, `quantity = 1` kullanır; konum, malzeme kimliği, damar yönü ve kenar bayrakları korunur. Proje agregatörü yeni Part tipini mevcut TV ünitesi birleşimine taşır; malzeme özeti aynı Part listesinden quantity, net alan/hacim ve kenar bantlama hesabını yapar.
- Kabul testleri: eski istek ve `verticalDividers: []` uyumluluğu; panel sınırları ve katalog kalınlığı; bölücü-bölücü ve raf-bölücü hacim çakışması; yüzey teması; proje `ready/blocked` durumu; MDF 18 / MDF 8 quantity, alan, hacim ve bant uzunluğu uzlaşması.
- Bu dilim bağlantı/vida, taşıma kapasitesi, TV yükü, ayak/baza, duvar braketi/ankraj, delik, donanım, CNC, nesting, fire veya fiyat hesabı sağlamaz. Fiziksel üretim öncesi gerçek atölye ve malzeme standardı doğrulanmalıdır.
- Frontend JSON v1/CSV adapter'ı bu alanı henüz çağırmaz. Ayrı frontend sahibi `verticalDividers` ve bölme `shelves` girdilerini proje dosyasında açıkça saklamalı, aynı domain agregatörünü çağırmalı ve herhangi bir `blocked` raporda export'u kapatmalıdır. Bu otomasyon `frontend/**` dosyalarını değiştirmez.
## 17 Kasım 2026 — dikdörtgen iç açıklıklı panel geometri öncülü

- domain/production/panelCutoutGeometry.ts, bir dikdörtgen panel üzerinde kullanıcı tarafından açıkça tanımlanan, eksenlere paralel dikdörtgen geçiş açıklıklarını doğrular ve tek panel için geometri tüketimini hesaplar.
- Panel dış ölçüleri, kalınlık, her dış kenarın bant durumu ve her açıklığın X/Y ofseti, genişliği, uzunluğu ve dört iç kenar bant bayrağı zorunludur. Ölçüler 0.1 mm'ye normalize edilir; açıklık dış sınıra temas edemez, panel dışına taşamaz, başka bir açıklıkla kesişemez veya temas edemez.
- Sonuç dış alan, açıklık alanı, net yüzey alanı, net hacim, dış/iç çevre ve dış/iç kenar bantlama uzunluklarını ayrı verir. Alan ve hacim tek panel içindir; quantity, fire, levha verimi, kerf, malzeme, işçilik ve fiyat hesaplanmaz.
- Kabul testleri: net alan/hacim ve iç çevre; dış/iç bantlama toplamı; 0.1 mm normalizasyon; çoklu ayrık açıklık; sınır, kesişim/temas, yinelenen kimlik, eksik/yanlış kenar bayrağı, bilinmeyen alan, şema ve taşma reddi; kaynak isteğin değişmezliği.
- Bu modül henüz ProjectProductionPart, proje agregatörü veya calculateProjectMaterialConsumptionSummary ile birleştirilmez. Mevcut dikdörtgen Part ve CSV/JSON tüketicilerine kesitli parça gönderilmez; bu nedenle henüz üretim kesim listesi, CNC veya banyo dolabı desteği değildir.
- Fiziksel lavabo/armatür ölçüsü, köşe yarıçapı, pah, iç yüzey işlemi, bağlantı ve makine standardı varsayılmaz. Bu dilim yalnızca dikdörtgen geçiş açıklığı geometri öncülüdür; atölye/operatör doğrulaması olmadan üretim onayı vermez.


## 2.13 Proje üretim Part'larında kesitli panel geometrisi

Kaynak: `domain/production/panelCutoutGeometry.ts`, `domain/production/projectProduction.ts` ve `domain/production/projectMaterialSummary.ts`.

Çağrı: `calculateCabinetProjectProduction({ schemaVersion: 1, furniture, drawerBoxes?, panelCutouts? })`.

- `panelCutouts` geriye uyumlu opsiyonel bir listedir. Her kayıt yalnızca mevcut üretim Part kimliğini (`partId`) ve açık geometri isteğini (`geometry`) taşır. Aynı Part için ikinci profil, bilinmeyen Part kimliği veya bilinmeyen alan reddedilir.
- Geometri şema sürümü 1'dir; panelin normalize edilmiş genişlik/uzunluk/kalınlığı ve dış kenar bant bayrakları hedef Part ile eşleşmelidir. İç açıklıklar panelin içinde kalmalı, birbirleriyle kesişmemeli/temas etmemeli ve iç kenar bant bayrakları açıkça verilmelidir.
- Doğrulanan geometri, yalnızca ilgili Part üzerinde opsiyonel `panelGeometry` alanı olarak saklanır. Profil alanı olmayan legacy dikdörtgen Part satırları ve mevcut proje isteği v1 davranışı değişmez.
- `calculateProjectMaterialConsumptionSummary` kesitli Part için dış alan yerine net yüzey alanını, dış hacim yerine net hacmi kullanır. Dış ve iç kenar bantlama uzunlukları yönlerine göre ayrılır ve Part `quantity` değeriyle çarpılır. Geometri özetindeki türetilmiş sayılar doğrudan güvenilmez; tüketim sırasında geometri yeniden doğrulanıp hesaplanır.
- Geçerli kesit geometrisi domain sonucu içinde `status: "ready"` kalır; ancak mevcut JSON v1/CSV adapter'ı `panelGeometry` alanını kayıpsız taşımadığı için `canExport: false` ve açık bir `exportBlockers` mesajı döner. Adapter destek eklediğinde bu blokaj kaldırılmalıdır.
- Herhangi bir kesit kaydı geçersizse proje raporu `blocked`, `canExport: false` ve `result: null` olur; kısmi Part listesi verilmez. Eski isteklerde `panelCutouts` alanının bulunmaması geçerlidir.
- Bu domain sonucu henüz frontend JSON v1/CSV adapter'ına bağlanmamıştır. Bu dilim CNC operasyonu, lavabo ölçüsü/armatür standardı, köşe yarıçapı, pah, fire, levha verimi veya makine postprocessor'ı üretmez; fiziksel üretim öncesi atölye doğrulaması gerekir.


## 2.14 Açık ölçülü banyo dolabı üst panel açıklığı v1

Kaynak: `domain/production/projectProduction.ts` ve `domain/production/panelCutoutGeometry.ts`.

Proje isteğinde `family: "bathroom-vanity"` kullanılır. Diğer gövde ölçüleri, panel kalınlıkları, arkalık, kapak, raf, malzeme kataloğu ve kenar bantlama alanları mevcut `CabinetConstructionRequest` sözleşmesiyle açıkça sağlanır.

- Banyo dolabı ailesi mevcut doğrulanmış cabinet carcass motorunu kullanır; sonuç `innerDimensionsMm` ve ortak Part listesini korur.
- Üst panel Part kimliği `<furniture.id>-top` olmalıdır. `panelCutouts` içinde bu Part'a bağlanan geometri ve en az bir açıklık zorunludur. Geometri panelin gerçek genişlik/uzunluk/kalınlık ve dış kenar bant bayraklarıyla eşleşmelidir.
- Bir üst panel geometrisinde birden fazla, birbirine temas etmeyen dikdörtgen geçiş açıklığı tanımlanabilir. Her açıklığın konumu (sol/üst kenardan X/Y), ölçüsü ve dört iç kenar bant bayrağı açıkça girilir. Net alan/hacim ve iç kenar bantlama aynı Part satırından quantity ağırlıklı malzeme özetine taşınır.
- Açıklık eksikse veya yalnızca yan panel gibi başka bir Part'a bağlanmışsa proje `blocked`, `result: null` olur; kısmi parça listesi verilmez.
- Kesitli Part için mevcut JSON v1/CSV adapter desteği henüz bulunmadığından geçerli geometri `ready` hesap sonucu üretse bile `canExport: false` kalır.
- Bu ilk aile dilimi yalnızca eksenlere paralel dikdörtgen geçiş açıklıklarını kapsar. Oval/özel lavabo şablonu, musluk/drenaj deliği, sifon/tesisat boşluğu, köşe yarıçapı, pah, tezgâh bindirmesi, ayak/baza, duvar montajı, ankraj, yük, bağlantı, donanım veya CNC koordinatı üretmez. Gerçek lavabo/armatür ölçüsü ve fiziksel uygunluk üretici/atölye tarafından ayrıca doğrulanmalıdır.
- Frontend JSON v1/CSV adapter'ı ayrı frontend sahibinin kapsamındadır; bu domain değişikliği hiçbir `frontend/**` dosyasını değiştirmez.

Çoklu açıklıkların kesişme/temas kontrolü X sweep-line ve koordinat sıkıştırmalı Y aralık maksimum ağacıyla O(n log n) çalışır. Koordinatlar mevcut 0.1 mm normalizasyonundan sonra karşılaştırılır; kenar veya köşe teması da geçersizdir. Bu algoritma yalnızca panel açıklıklarının kendi aralarındaki geometri doğrulamasıdır. `createProjectSheetNestingInput`, `panelGeometry` içeren parçaları hâlâ blocked/`result: null` ile reddeder; açıklık içi parça yerleşimi, kerf açıklığı, kesim sırası veya CNC toolpath üretmez.



## 2.15 Karışık aile projelerinde kesitli panel tüketimi

`panelCutouts` her desteklenen mobilya ailesinin mevcut `ProjectProductionPart` kimliğine bağlanabilir; yalnızca banyo dolabı üst paneline özgü değildir. Domain kabul testi, aynı projede `bathroom-vanity` üst panelinde iki dikdörtgen açıklığı ve `bookshelf` rafında bir açıklığı birlikte doğrular.

- Banyo üst paneli 18 mm `mdf-18`; kitaplık rafı 8 mm `mdf-8` katalog malzemesi ve üç adet olarak hesaplanır. Diğer kitaplık gövde parçaları kendi malzeme/kalınlık gruplarında kalır.
- Kesit geometri eklemek Part satır sayısını veya `quantity` değerini değiştirmez. Malzeme özeti net alan/hacim ve iç kenar bantlamasını her malzeme + kalınlık grubu için aynı Part listesinden, quantity ile ağırlıklandırarak hesaplar.
- Test, kesit öncesi ve sonrası özet farkını karşılaştırır: 18 mm grupta 0.08 m² / 0.00144 m³ ve 600 mm iç bant; 8 mm grupta raf adedi üç olduğu için 0.06 m² / 0.00048 m³ ve 900 mm iç bant farkı beklenir.
- Birden fazla ailede geçerli kesit bulunması yine `status: "ready"` üretir; ancak JSON v1/CSV adapter'ı `panelGeometry` alanını kayıpsız taşımadığından `canExport: false` kalır. Bu test, dışa aktarımın üretime hazır olduğu anlamına gelmez.
- Bu kapsam geometriyi yalnız dikdörtgen geçiş açıklıklarıyla sınırlar; CNC, lavabo/armatür standardı, yük, bağlantı, fire, levha optimizasyonu veya fiyat hesabı eklemez. Fiziksel üretim öncesi atölye doğrulaması gerekir.


## Açık donanım BOM satırları — domain sözleşmesi v1

Proje agregatörü, `hardwareItems` alanında kullanıcı/katalog tarafından açıkça sağlanan donanım kalemlerini panel `Part[]` listesinden ayrı taşır. Her satır `id`, `furnitureId`, `hardwareId`, `name`, `quantity`, `unit` ve isteğe bağlı `sourceReference` alanlarını içerir. Donanım kimliği harici katalogda doğrulanmaz; kaynak referansı yalnızca izlenebilir kullanıcı metnidir.

Miktar pozitif, sonlu ve güvenli sayısal aralıkta olmalıdır. Birim kullanıcı tarafından açıkça verilir; adet/takım/metre arasında dönüşüm yapılmaz ve kesirli miktar korunur. Satır kimliği proje içindeki donanım satırları arasında benzersizdir. Yinelenen kimlik, bozuk alan veya proje dışında/hesaplanmamış mobilya ilişkisi projeyi `blocked` yapar; kısmi sonuç döndürülmez.

Geçerli satırlar `result.hardwareItems` içinde kaynak sırası ve miktarı korunarak taşınır; panel `Part[]`, alan/hacim ve kenar bantlama özetine karıştırılmaz. Mevcut JSON v1/CSV adapter'ı bu alanı kayıpsız taşımadığı için donanım satırı bulunan hazır sonuçta `canExport: false` ve açık `exportBlockers` döner. Frontend entegrasyonu tüm alanları kayıpsız saklamalı ve adapter desteği gelene kadar dışa aktarımı engellemelidir.

Bu sözleşme üretici/model standardı, montaj reçetesi, vida/menteşe ölçüsü, delik koordinatı, bağlantı, fiyat, stok, CNC operasyonu veya güvenlik payı üretmez.


## Donanım BOM tüketim özeti — domain v1

Kaynak: `calculateProjectHardwareConsumptionSummary` in `domain/production/projectMaterialSummary.ts`.

- Fonksiyon, proje agregatörünün doğruladığı `hardwareItems` satırlarını `hardwareId + unit` anahtarıyla gruplar. Aynı kimlik/birim grubundaki adlar tutarlı olmalıdır; farklı birimler ayrı satırlardır.
- Her özet; donanım kimliği, ad, özgün birim, kaynak BOM satır sayısı, toplam miktar, ilişkili mobilya sayısı/kimlikleri ve varsa benzersiz kullanıcı kaynak referanslarını taşır.
- Kesirli miktarlar korunur. Toplam, giriş sayıların ondalık metinsel gösterimlerinden tam ondalık aritmetik ile hesaplanır; JavaScript sayı türüne güvenli ve kayıpsız dönüştürülemeyen toplam reddedilir. Birimler arasında dönüşüm yapılmaz.
- Donanım özeti panel Part listesine, panel alan/hacim hesabına veya kenar bantlama özetine karıştırılmaz. Donanım olmayan eski v1 proje sonuçları boş özet döndürür.
- Bu çıktı yalnızca miktar/BOM özetidir; fiyat, stok, tedarik, montaj reçetesi, donanım ölçüsü, delik koordinatı veya CNC operasyonu üretmez. Teklif katmanı fiyatları ancak kullanıcı/katalog girdisi sağlandığında ekleyebilir.
- Donanım satırı bulunan sonuçlarda JSON v1/CSV adapter desteği doğrulanana kadar proje agregatörünün `canExport: false` ve `exportBlockers` davranışı değişmez.


## Proje maliyet özeti — domain v1

Kaynak: domain/production/projectCostSummary.ts, calculateProjectCostSummary.

- Girdi, açıkça sağlanan maliyet satırlarının listesidir. Her satırda benzersiz id, category, description, quantity, unit, unitPriceMinor ve currencyCode bulunur; sourceReference isteğe bağlıdır.
- Desteklenen kategoriler: material, hardware, labor, operation, waste ve profit. Fire ve kâr yalnızca açık tutarlı satır olarak girilir; yüzde veya oran otomatik uygulanmaz.
- unitPriceMinor, verilen para biriminin en küçük birimindeki negatif olmayan güvenli tam sayıdır. Para birimi kodu üç büyük harfli etikettir; ISO kataloğundan doğrulama veya kur dönüşümü yapılmaz. Aynı özet içindeki bütün satırlar aynı kodu kullanmalıdır.
- quantity pozitif, sonlu ve güvenli aralıkta olmalı; en fazla altı anlamlı ondalık basamak desteklenir. Her satır ayrı ayrı en yakın küçük para birimine yarım-yukarı yuvarlanır. BigInt ara hesapları kullanılır; satır, kategori veya proje toplamı Number.MAX_SAFE_INTEGER sınırını aşarsa sonuç reddedilir.
- Boş liste status=empty ve sıfır toplamlar üretir; bu, ücretsiz teklif veya fiyatı doğrulanmış proje anlamına gelmez. Geçerli satırlar status=ready döndürür. Herhangi bir geçersiz satır veya para birimi uyuşmazlığı tüm hesabı reddeder; kısmi toplam sunulmaz.
- Bu ilk dilim maliyet satırlarını henüz ProjectMaterialConsumptionSummary veya ProjectHardwareConsumptionSummary ile otomatik eşlemez. Kullanıcı/katalog fiyatı eksikse varsayılan fiyat üretmez.
- Vergi, kur, iskonto, işçilik süresi, operasyon tarifi, levha fire oranı, kâr yüzdesi, teklif revizyonu ve geçerlilik tarihi bu sürümde yoktur. Bunlar ayrı kullanıcı/ticari sözleşme girdileri gerektirir.


## Üretim tüketiminden fiyatlı maliyet özeti — domain v1

Kaynak: `domain/production/projectPricedConsumption.ts`, `calculateProjectPricedConsumptionSummary`.

- Girdi, `calculateCabinetProjectProductionWithDiagnostics` tarafından üretilen v1 proje raporu ve kullanıcı/katalog tarafından sağlanan fiyat satırlarıdır. `blocked` üretim raporu veya bozuk Part/BOM sonucu fiyatlandırılmaz; kısmi üretim verisinden toplam çıkarılmaz.
- Fiyat anahtarı `resourceType + resourceId + unit` bileşimidir. Malzeme için `materialId + m2` kullanılır; `panelAreaM2` net tüketimidir. Donanım için `hardwareId + BOM satırındaki özgün unit` kullanılır. Adet/takım/metre/m² arasında dönüşüm yapılmaz.
- Her fiyat satırı negatif olmayan güvenli tam sayı `unitPriceMinor` ve üç büyük harfli `currencyCode` taşır. Sıfır fiyat yalnızca açık satırla geçerlidir. Yinelenen anahtar, geçersiz alan/fiyat veya farklı para birimiyle karışık toplam reddedilir.
- Fiyatı olmayan kaynak, malzeme katalog kimliği olmayan legacy Part veya birim uyuşmazlığı `missingPrices` içinde gösterilir. Bu durumda `status: "incomplete"`, `costSummary: null`; kısmi parasal toplam verilmez.
- Kenar bantlama uzunluğu mevcut Part özetinde mm cinsinden bulunur ancak ayrı kenar bandı katalog kimliği henüz taşınmadığı için `unpriced-edge-banding` kapsam engeli üretir. Panel fiyatı kenar bandı fiyatı yerine kullanılamaz.
- `status: "ready"` ve `costSummary` yalnızca tüm panel/donanım/kenar bandı tüketim gereksinimleri fiyatla karşılandığında ve tek para birimi kullanıldığında döner. `requiredLineCount` / `pricedLineCount` kapsama durumunu verir.
- Üretim raporunun `canExport: false` olması (ör. mevcut JSON v1/CSV adapter'ının `hardwareItems` veya `panelGeometry` alanını taşımaması) domain içi fiyat hesabını tek başına engellemez; bu sonuç CNC/atölye dışa aktarım onayı değildir.
- Vergi, kur, iskonto, fire yüzdesi, rulo payı, levha verimi, stok ve tedarik varsayılmaz. Fiyat kaynağı/versiyonu kullanıcı girdisidir; bu dilim fiyat geçerlilik tarihi veya teklif revizyonu üretmez.
- Frontend entegrasyon sözleşmesi: UI `ready` dışında `grandTotalMinor` göstermemeli; `incomplete` durumunda `missingPrices` satırlarını, `blocked` durumunda `diagnostics` alanını açıklamalıdır. Bu domain diliminde `frontend/**` değiştirilmez.


## 2.16 Kenar bandı katalog kimliği ve fiyat birimi v1

Kaynak: `domain/production/projectProduction.ts`, `domain/production/projectMaterialSummary.ts` ve `domain/production/projectPricedConsumption.ts`.

Proje isteği, opsiyonel `edgeBandingAssignments` listesinde her üretim Part'ı için açık bir atama alır:

```ts
{
  partId: "cabinet-1-left-side",
  edgeBandingId: "pvc-white-1",
  unit: "m" // veya "mm"
}
```

- `edge` alanı olmayan legacy atama, Part üzerindeki tüm bantlı dış ve açıklık iç kenarları için Part-level fallback olur. `edge` alanlı yönsel atama ise aynı Part üzerindeki ilgili yöndeki bütün bantlı dış ve iç kenarlara uygulanır; aynı yöndeki ayrı açıklıklara farklı malzeme atamak bu sözleşmede desteklenmez.
- `edgeBandingId`, boş olmayan ve küçük harf/rakam/nokta/alt çizgi/tire biçimindeki kararlı kullanıcı/katalog kimliğidir. Domain harici katalogda kimliğin gerçekten var olduğunu iddia etmez; ad, renk, kalınlık, yapışkan ve tedarikçi bilgisi uydurulmaz.
- `unit` açıkça `mm` veya `m` seçilir. Geometri mm olarak hesaplanır; yalnızca atama `m` seçtiğinde tam metrik dönüşümle 1000'e bölünür. Fiyat tablosu `resourceType: "edge-banding"`, aynı `edgeBandingId` ve aynı birimle eşleşmelidir. Birim otomatik tahmin edilmez.
- Atama bilinmeyen Part'a, bantlanmamış Part'a, yinelenen Part'a veya geçersiz kimlik/birime bağlanırsa proje `blocked`, `result: null` olur. Kısmi parça listesi döndürülmez.
- Bantlı bir Part için atama bulunmuyorsa tüketim özeti `edgeBandingId: null` ve `unit: "mm"` döndürür; fiyatlı maliyet `incomplete` kalır ve parasal toplam üretmez.
- `calculateProjectEdgeBandingConsumptionSummary`, Part quantity değerini her dış/iç bant uzunluğuna uygular ve tüketimi `edgeBandingId + unit` anahtarıyla toplar. Aynı ID'nin mm ve m satırları ayrı kalır; farklı kaynaklar birleştirilmez.
- Atama bulunan Part'lar `edgeBandingMaterialId` ve `edgeBandingUnit` alanlarını taşır. Mevcut JSON v1/CSV adapter'ı bu alanları kayıpsız taşımadığı için proje `canExport: false` ve açık `exportBlockers` üretir; adapter desteği gelmeden dışa aktarım onayı verilmez.
- Kenar bandı fiyatı maliyet özetinde malzeme kategorisine eklenir. Eksik fiyat veya aynı ID için farklı fiyat birimi `incomplete` olur; farklı para birimleri `blocked` kalır. Sıfır fiyat yalnızca açık fiyat satırıyla geçerlidir.
- Rulo payı, fire, bant kalınlığı, yapıştırıcı, işçilik, tedarik ve CNC işlemi hesaplanmaz. Fiziksel üretim öncesi gerçek katalog ve atölye koşulları ayrıca doğrulanmalıdır.


## Kullanıcı girdili işçilik ve operasyon tarifesi — domain v1

Kaynak: `domain/production/projectLaborOperationPricing.ts`, `calculateProjectLaborOperationPricingSummary`.

- İş kullanım satırı `id`, `category: "labor" | "operation"`, açıklama, pozitif `duration`, açık süre birimi (`min` veya `h`) ve `tariffId` taşır.
- Tarife tablosu `tariffId`, aynı kategori, açık birim, negatif olmayan güvenli tam sayı `unitPriceMinor`, üç büyük harfli `currencyCode` ve zorunlu `sourceReference` taşır. Sıfır fiyat yalnızca açık tarife satırıyla geçerlidir.
- Kullanım ve tarife birimleri birebir eşleşmelidir. Dakika-saat dönüşümü, varsayılan süre, varsayılan tarife veya katalog fiyatı üretilmez. Dönüşüm gerekiyorsa çağıran taraf doğrulanmış süreyi tarife biriminde açıkça sağlamalıdır.
- Tarife kimliği benzersiz olmalıdır; aynı tarife birden fazla iş satırında kullanılabilir. İş satırı kimlikleri de benzersiz olmalıdır. Tarife kategorisi iş satırı kategorisiyle eşleşmelidir.
- Eksik tarife veya birim uyuşmazlığı `status: "incomplete"` ve `missingTariffs` üretir; `costSummary: null` kalır. Kategori/para birimi/şema uyuşmazlığı veya geçersiz satır `blocked` döndürür. Kısmi parasal toplam gösterilmez.
- Hazır maliyet satırında `lines[].tariffId` ve `lines[].sourceReference` korunur. Kaynak referansı kullanıcının sağladığı tarife belgesine işaret eder; domain kaynağın gerçekliğini veya güncelliğini doğruladığını iddia etmez.
- Süreler mevcut maliyet motoruyla tutarlı olarak en fazla altı ondalık basamakta işlenir ve her satır küçük para birimine yarım-yukarı yuvarlanır. Farklı para birimleri birleştirilmez.
- Bu dilim yalnızca işçilik/operasyon maliyet özetidir; üretim tüketim fiyatlarıyla tek teklif toplamında birleştirme, tarife geçerlilik tarihi, vergi, kur, indirim ve teklif revizyonu sonraki ayrı görevlerdir.
- Frontend entegrasyon sözleşmesi: `ready` durumunda tarife kimliği, kaynak referansı, süre, birim ve satır toplamı gösterilebilir; `incomplete` durumunda `missingTariffs`, `blocked` durumunda `diagnostics` açıklanmalıdır. `costSummary` yalnızca `ready` durumunda gösterilir. Bu dilimde `frontend/**` değiştirilmez.


## Birleşik teklif toplamı — domain v1

Kaynak: `domain/production/projectQuoteSummary.ts`.

Çağrı: `calculateProjectQuoteSummary(productionReport, consumptionPriceTable, workItems, tariffTable)`.

- Fonksiyon mevcut `calculateProjectPricedConsumptionSummary` ve `calculateProjectLaborOperationPricingSummary` hesaplarını çağırır; yeni fiyat, süre, katalog kaydı veya varsayılan tarife üretmez.
- Malzeme, donanım ve kenar bandı tüketim fiyatları ilk alt kapsamdan; kullanıcı girdili işçilik ve operasyon süreleri ikinci alt kapsamdan gelir. Her iki alt kapsam aynı `calculateProjectCostSummary` motoruna aktarılır.
- Herhangi bir alt kapsam `blocked` ise birleşik durum `blocked`; herhangi biri `incomplete` ise ve blocked yoksa `incomplete` olur. Her iki durumda `costSummary: null` ve `lineSources: []`; kısmi parasal toplam sunulmaz.
- Her iki alt kapsam empty ise sonuç empty olur. Bir alt kapsam empty, diğeri ready ise yalnızca ready kapsamın açık satırlarıyla toplam hesaplanabilir.
- Alt kapsamlar ayrı ayrı ready olsa bile para birimleri farklıysa ortak maliyet motoru hesabı reddeder ve birleşik durum blocked olur. Kur dönüşümü yapılmaz.
- Birleşik maliyet satırları kaynak tipine göre `consumption-0001` / `work-0001` kimlikleri alır. `lineSources`, her yeni maliyet kimliğini özgün üretim veya işçilik satırı kimliğine bağlar; işçilik/operasyon satırlarında tarife kimliği de korunur.
- Miktar hassasiyeti ve satır bazlı küçük para birimi yuvarlaması mevcut `projectCostSummary.ts` sözleşmesini izler. Güvenli tam sayı taşması ve yinelenen kimlik kontrolü aynı motor tarafından uygulanır.
- Bu dilim vergi, kur, indirim, fire/kâr yüzdesi, katalog geçerlilik tarihi, teklif revizyonu veya dışa aktarım sağlamaz. Fiziksel üretim/CNC onayı değildir.


## Fiyat ve tarife sürüm snapshot'ı — domain v1

Kaynak: domain/production/projectQuotePricingSnapshot.ts, createProjectQuotePricingSnapshot.

- Girdi, teklif takvim günü (quotedOn), üretim fiyat tablosu ve işçilik/operasyon tarife tablosuna ait kullanıcı kaynaklı katalog kimliği, sürümü, effectiveFrom ve isteğe bağlı effectiveTo alanlarını taşır.
- Tarihler katı YYYY-MM-DD takvim günüdür. effectiveTo dahil olmak üzere teklif günü başlangıç/bitiş aralığında olmalıdır. Saat dilimi veya sistem saati kullanılmaz.
- Snapshot yalnızca birleşik teklif ready durumundaysa oluşturulur. Fiyatlı üretim tüketimi varsa consumptionPriceList; işçilik/operasyon satırı varsa laborOperationTariffList zorunludur. İlgili kapsam boşsa metadata null kalabilir.
- Snapshot, teklif maliyet satırları ve lineSources eşlemesini mevcut quote summary üzerinden saklar. Kaynak metadata ve maliyet ağacı runtime'da derin dondurulur; snapshot sonradan fiyat tablosu değişse de eski teklifi yeniden fiyatlandırmaz.
- Incomplete, blocked veya empty teklif için snapshot oluşturulmaz. Eksik metadata, geçersiz tarih, teklif gününün geçerlilik aralığı dışında kalması veya bilinmeyen alan blocked döndürür; kısmi snapshot sunulmaz.
- Katalog kimliği/sürümü/geçerlilik tarihi kullanıcı girdisidir. Domain kaynağın gerçekliğini, fiyatın geçmişte gerçekten yürürlükte olduğunu veya üretici fiyatını doğruladığını iddia etmez.
- Frontend entegrasyon sözleşmesi: ready snapshot için schemaVersion, quotedOn, consumptionPriceList, laborOperationTariffList ve quoteSummary alanları; boş/eksik/blok durumları için status ve diagnostics kullanılır. Bu dilimde frontend, JSON v1 ve CSV adapter dosyaları değiştirilmemiştir.


## Teklif revizyon zarfı — domain v1

Kaynak: domain/production/projectQuoteRevision.ts, createProjectQuoteRevision.

- Girdi, proje kimliği, revizyon kimliği, pozitif sıra numarası, saat dilimi içeren ISO 8601 oluşturulma tarihi, önceki revizyon referansı ve hazır ProjectQuotePricingSnapshot taşır.
- İlk revizyon için previousRevision açıkça null ve revisionNumber tam olarak 1 olmalıdır. Sonraki revizyon aynı projectId değerini korur; önceki revisionId değerine bağlanır, sıra numarasını tam bir artırır ve daha yeni bir createdAt zamanı taşır.
- Revizyon kimlikleri, proje kimlikleri, tarih-saat, katalog sürümü ve teklif snapshot yapısı runtime'da doğrulanır. Saat dilimsiz veya takvimde bulunmayan tarih kabul edilmez.
- Yalnızca status ready olan ve satır toplamı, kategori toplamı, para birimi, lineSources eşlemesi tutarlı bir maliyet snapshot'ı revizyona alınır. Eksik, boş, blocked veya incomplete teklif için kısmi revizyon üretilmez.
- Pricing snapshot, JSON uyumlu derin kopyaya alınır ve zarfla birlikte runtime'da derin dondurulur. Sonradan fiyat tablosu veya çağıran nesne değişse bile geçmiş revizyonun maliyet satırları değişmez.
- Bu domain zarfı ayrı bir revizyon kaydıdır; mevcut proje JSON v1 şeması, serializer ve parser değiştirilmez. Kalıcı revizyon geçmişi için çağıran depolama katmanı bu zarfı ayrı kayıt olarak saklamalıdır.
- Bu dilim yalnızca önceki revizyon referansını, proje kimliğini, ardışık sıra numarasını ve kronolojiyi doğrular. Tüm geçmiş boyunca revisionId tekilliği ve kalıcı sıralama, ilerideki depolama/adapter katmanında ayrıca garanti edilmelidir.
- Frontend entegrasyon sözleşmesi: ready sonucunda schemaVersion, projectId, revisionId, revisionNumber, createdAt, previousRevisionId ve pricingSnapshot alanları salt okunur geçmiş girdisi olarak gösterilebilir. blocked sonucunda diagnostics açıklanır; ready olmayan maliyet snapshot'ı revizyon geçmişine eklenmez.
- Bu modül teklif fiyatının, katalog kaynağının veya üretici standardının gerçekliğini doğrulamaz; vergi, kur dönüşümü, iskonto, fiyat tahmini veya CNC/atölye üretim onayı eklemez.


## Açık fire ve kâr maliyet satırları — domain v1

Kaynak: `domain/production/projectQuoteSummary.ts`, `domain/production/projectQuotePricingSnapshot.ts` ve `domain/production/projectQuoteRevision.ts`.

Çağrı: `calculateProjectQuoteSummary(productionReport, consumptionPriceTable, workItems, tariffTable, quoteAdjustments?)`. Teklif fiyat snapshot'ı oluşturulurken aynı opsiyonel `quoteAdjustments` alanı `createProjectQuotePricingSnapshot` girdisine eklenebilir.

- `quoteAdjustments` yalnızca açık kullanıcı girdili `waste` veya `profit` maliyet satırlarını kabul eder. Her satır `id`, `category`, `description`, pozitif `quantity`, açık `unit`, negatif olmayan güvenli tam sayı `unitPriceMinor`, üç büyük harfli `currencyCode` ve zorunlu `sourceReference` taşır.
- Miktar, birim fiyat, para birimi ve kaynak referansı kullanıcı tarafından sağlanır. Yüzde, marj, vergi, varsayılan fire oranı, varsayılan kâr veya katalog fiyatı hesaplanmaz. Bilinmeyen alanlar reddedilir.
- Ek satırlar mevcut `calculateProjectCostSummary` motoruyla hesaplanır; satır bazında küçük para birimine yarım-yukarı yuvarlama, altı ondalık miktar hassasiyeti, güvenli tam sayı ve tek para birimi kuralları korunur.
- Ek satırlar `adjustment-0001` gibi ayrı maliyet kimlikleriyle birleşik teklife eklenir. `lineSources` içinde `sourceType: "quote-adjustment"` ve kullanıcının özgün satır kimliği korunur; maliyet satırında `sourceReference` kaybolmaz.
- Doğrudan `quoteAdjustments` girdisi mevcut `calculateProjectCostSummary` cost-line doğrulama sınırından geçer: standart ve yoğun dizi, ek özelliksiz indeks yapısı ve en fazla 10.000 satır; satırlar yalnızca allowlist alanlarını own enumerable data descriptor olarak taşıyan düz JSON/null-prototype nesneleridir. Accessor, inherited/custom prototype, sembol/bilinmeyen alan, sparse/ek özellikli dizi ve Proxy reflection hatası fail-closed reddedilir.
- Herhangi bir ek satır (önceki satırlar geçerli olsa bile) kategori, kaynak referansı, miktar/fiyat veya para birimi kuralını ihlal ederse bütün teklif `blocked`, `costSummary: null` ve `lineSources: []` döndürür; kısmi maliyet toplamı yayımlanmaz. Üretim ve işçilik kapsamları boş olsa bile en az bir geçerli açık ek satır ready teklif oluşturabilir.
- Fiyat snapshot'ı ek satırları, kaynak referanslarını ve toplamları mevcut `quoteSummary` ağacında derin dondurur. Revizyon doğrulaması, fire/kâr kategorisini yalnızca `quote-adjustment` kaynağıyla kabul eder; tarife kimliği kabul etmez.
- Bu dilim JSON v1 proje dosyasını, CSV adapter'ını veya frontend'i değiştirmez. Frontend entegrasyonu `quoteAdjustments` girdisini ve ready/blocked teklif durumunu kullanmalı; satır açıklaması, miktar, birim, kullanıcı fiyatı, para birimi ve kaynak referansını göstermelidir. Fiziksel fire verimi, levha nesting, kerf, vergi ve ticari marj varsayımı yapılmaz.

## Teklif revizyon geçmişi aggregate'ı — domain v1

Kaynak: domain/production/projectQuoteRevision.ts, validateProjectQuoteRevisionHistory.

- Girdi projectId ve kronolojik sırada revisions dizisidir. Dizi sıralanmaz, eksik kayıt tamamlanmaz veya zincir otomatik onarılmaz.
- Kaynak zinciri en fazla `PROJECT_QUOTE_REVISION_HISTORY_MAX_REVISIONS = 2.000` kayıt kabul eder. Sınır aşıldığında geçmiş bütünüyle blocked ve `history: null` olur; kayıt kırpılmaz veya kısmi sonuç üretilmez. Bu bir arşivleme/retention özelliği değildir.
- Boş dizi empty, doğrulanmış geçmiş ready, bozuk kayıt veya zincir blocked döndürür. Blocked sonucunda kısmi geçmiş sunulmaz.
- Her kayıt schemaVersion 1, aynı projectId, benzersiz revisionId, 1'den başlayan kesintisiz revisionNumber ve önceki kayda tam eşit previousRevisionId taşımalıdır.
- Her revizyonun oluşturulma zamanı önceki revizyondan kesin olarak sonra olmalıdır. Önceki snapshot doğrulaması createProjectQuoteRevision ile yeniden yapılır; yalnızca hazır ve tutarlı maliyet snapshot'ları kabul edilir.
- Başarılı geçmiş ve içindeki snapshot'lar runtime'da derin dondurulur. Kalıcı depolama, eşzamanlı yazma kilidi veya cihazlar arası ID üretimi bu fonksiyonun kapsamı dışındadır.
- Frontend sözleşmesi: status, history.projectId, history.revisions[] ve diagnostics; empty boş liste, blocked ise kısmi kayıt içermez.


## Doğrulanmış teklif revizyon geçmişine immutable append — domain v1

Kaynak: `domain/production/projectQuoteRevision.ts`, `appendProjectQuoteRevision(history, revisionInput)`.

- Önce mevcut geçmiş `validateProjectQuoteRevisionHistory` ile doğrulanır. Bozuk geçmişe ekleme yapılmaz; blocked sonucu `history: null` döndürür, hiçbir kayıt onarılmaz veya sıralanmaz. Fonksiyonun ürettiği `schemaVersion: 1` geçmiş aynı doğrulayıcıya ve sonraki append çağrısına yeniden girdi olarak verilebilir; eski girdilerde schemaVersion alanının bulunmaması geriye uyumludur, sağlanmışsa yalnızca 1 kabul edilir.
- Yeni girdi yalnızca `revisionId`, saat dilimli ISO 8601 `createdAt` ve hazır `pricingSnapshot` alanlarını kabul eder. `projectId`, sıra numarası ve önceki revizyon bağlantısı çağıran tarafından override edilemez.
- Proje kimliği doğrulanmış geçmişten alınır; yeni sıra numarası mevcut kayıt adedi + 1, `previousRevisionId` ise son doğrulanmış kaydın kimliğidir. Boş geçmişe ekleme ilk revizyonu 1 numarasıyla oluşturur.
- `revisionId` tüm mevcut geçmiş boyunca benzersiz olmalıdır. Tarih son revizyondan kesin olarak sonra gelmeli; snapshot hazır, tutarlı ve desteklenen şemada olmalıdır.
- Bilinmeyen alan, duplicate ID, kopuk/bozuk geçmiş, geriye giden tarih veya geçersiz snapshot blocked döndürür. Kısmi geçmiş sunulmaz; girdi geçmişi değiştirilmez.
- Başarılı append sonucu tüm geçmişi yeniden doğrular ve revizyon/snapshot nesnelerini runtime'da derin dondurur.
- Bu saf domain işlemi kalıcı depolama, transaction, eşzamanlı yazma kilidi veya cihazlar arası ID üretimi sağlamaz. Çağıran depolama katmanı append işlemini atomik biçimde kaydetmeli ve eşzamanlı güncellemeleri ayrıca koordine etmelidir.
- Frontend, JSON v1 ve CSV adapter entegrasyonu bu dilimin dışındadır. Frontend sözleşmesi: `ready` durumunda yeni immutable history; `empty` yalnızca append öncesi boş geçmiş doğrulamasında; `blocked` durumunda `history: null` ve `diagnostics`.


## Teklif revizyon snapshot satır aritmetiği — domain v1

Kaynak: `domain/production/projectCostSummary.ts`, `calculateProjectCostLineTotalMinor` ve `domain/production/projectQuoteRevision.ts`.

- Her teklif satırının `lineTotalMinor` değeri, aynı domain yardımcı fonksiyonuyla `quantity × unitPriceMinor` üzerinden doğrulanır. Miktar en fazla altı anlamlı ondalık basamakla mikro-birim tam sayısına çevrilir; sonuç küçük para birimine satır bazında yarım-yukarı yuvarlanır.
- Miktar/fiyat çarpımı güvenli tam sayı aralığını aşarsa, miktar altı basamak kuralını ihlal ederse veya saklanan satır toplamı hesaplanan değerle uyuşmazsa teklif snapshot'ı revizyona alınmaz. Kategori ve genel toplamlar birlikte değiştirilmiş olsa bile satır aritmetiği ayrıca denetlenir.
- Teklif maliyet hesaplayıcısı ve revizyon doğrulayıcısı aynı `calculateProjectCostLineTotalMinor` fonksiyonunu kullanır; yuvarlama mantığı iki yerde kopyalanmaz. Geçerli mevcut snapshot'ların sayısal sonucu değişmez; yalnızca aritmetik olarak tutarsız girdiler artık blocked olur.
- Bu doğrulama JSON v1 proje şemasını veya frontend'i değiştirmez. Para birimi dönüşümü, vergi, iskonto, otomatik fire/kâr oranı ve fiziksel üretim onayı eklemez.


## DOM-016 — Teklif revizyon karşılaştırma sözleşmesi

Kaynak: `domain/production/projectQuoteRevision.ts`.

API: `compareProjectQuoteRevisions(history, fromRevisionId, toRevisionId)`.

- Girdi geçmişi önce `validateProjectQuoteRevisionHistory` ile bütünüyle doğrulanır. Bozuk/boş geçmiş, bulunmayan kimlik, aynı veya daha eski hedef revizyon karşılaştırma üretmez.
- Başlangıç ve hedef revizyon aynı proje geçmişinde olmalıdır; hedefin sıra numarası başlangıçtan büyük olmalıdır. Aradaki revizyonlar atlanabilir, fakat geçmişin tamamı yine de zincir ve snapshot doğrulamasından geçer.
- İki snapshot aynı para birimini kullanmalıdır. Sonuç minor currency unit cinsinden `fromGrandTotalMinor`, `toGrandTotalMinor`, `grandTotalDeltaMinor` ve altı maliyet kategorisi için `categoryDeltasMinor` döndürür. Pozitif fark artışı, negatif fark azalışı belirtir.
- Çıktı immutable'dır. Kısmi/blocked geçmişte, para birimi farklılığında veya eksik toplamda karşılaştırma yoktur; kur, vergi, iskonto, fiyat veya kategori eşlemesi tahmin edilmez.
- Bu ilk dilim yalnızca kategori ve genel toplam farkı verir; satır bazlı değişim, açıklama/ürün kapsamı farkı, PDF/teklif görünümü veya kalıcı depolama sağlamaz. UI entegrasyonu ayrı frontend sahibinin sorumluluğundadır.


## Teklif revizyon geçmişi JSON dosyası — domain v1

Kaynak: domain/production/projectQuoteRevisionFile.ts.

- serializeProjectQuoteRevisionHistoryFile(history) önce mevcut aggregate doğrulayıcısını çalıştırır. Yalnızca ready veya empty geçmiş için fileType "mobilyacad-quote-revision-history", schemaVersion 1 zarfı üretir; blocked geçmişte JSON metni ve kısmi kayıt döndürmez.
- parseProjectQuoteRevisionHistoryFile(json) yalnızca JSON metni kabul eder. Dosya türü, dosya sürümü ve zarf alanları kapalı şemayla doğrulanır; bilinmeyen alan veya desteklenmeyen sürüm reddedilir.
- importProjectQuoteRevisionHistoryFileIntoProject(project, json) aynı strict parser ve history validator sözleşmesini kullanır. Yalnızca aynı projectId değerine sahip, boş history içeren proje JSON v2 zarfına aktarır; desteklenmeyen file/history/revision sürümü veya bilinmeyen envelope/revision alanı blocked + project:null + history:null döndürür. Başarısız import hedef projeyi, metadata, vendorExtension ve own JSON __proto__ verisini değiştirmez.
- Zarf içindeki geçmiş yeniden validateProjectQuoteRevisionHistory üzerinden doğrulanır. Proje kimliği, revizyon ID tekilliği, kesintisiz sıra, previousRevisionId zinciri, kronoloji ve her maliyet snapshot'ının satır/kategori/genel toplam tutarlılığı korunur.
- Serializer ve parser UTF-8 byte uzunluğunu ölçerek `PROJECT_QUOTE_REVISION_HISTORY_FILE_MAX_BYTES = 1.048.576` (1 MiB) sınırını uygular. Parser bu kontrolü `JSON.parse` öncesinde yapar; serializer sınırı aşan çıktıda `json: null`, parser ise `history: null` ile blocked döndürür. UTF-16 string uzunluğu byte sayısı yerine kullanılmaz.
- Bu kaynak sınırları schemaVersion 1'i değiştirmez ve veriyi sessizce kırpmaz; 2.000 revizyondan veya 1 MiB dosya boyutundan büyük geçmişler açık hata ile reddedilir.
- Eski v1 geçmişlerinde iç history.schemaVersion alanının bulunmaması mevcut doğrulayıcıyla geriye uyumludur; serializer yeniden dışa aktarırken sürüm 1 alanını kanonik biçimde yazar. Boş geçmiş empty durumuyla round-trip eder.
- Bu, mevcut proje JSON v1 dosyasına gömülü bir alan değildir; teklif geçmişi için ayrı ve taşınabilir bir JSON zarfıdır. Frontend, mevcut proje dosyası entegrasyonu, otomatik kayıt, atomik disk yazımı, eşzamanlılık kilidi ve yedekleme bu dilimin kapsamı dışındadır.
- CNC, fiziksel üretim, fiyat kaynağının gerçekliği, kur dönüşümü veya ticari varsayım üretmez.


## 7. Gelecekteki proje JSON v2 teklif geçmişi uzantısı

Kaynak: `domain/production/projectQuoteRevisionProjectFile.ts`.

Mevcut frontend proje dosyası `format: "MobilyaCAD", formatVersion: 1` biçimindedir ve kararlı bir `projectId` taşımaz. Bu nedenle teklif revizyon geçmişi mevcut v1 dosyasına eklenmemelidir. V1 parser'ı bilmediği alanları normalize edilmiş dönüş nesnesine taşımaz; uzantıyı v1 içine yazmak sessiz veri kaybına yol açabilir.

V2 için domain uzantı sözleşmesi:

- Host proje zarfı `format: "MobilyaCAD"`, `formatVersion: 2` ve kullanıcı/uygulama tarafından kalıcı biçimde sağlanan `projectId` içermelidir. Domain adapter kimlik üretmez.
- Opsiyonel `quoteRevisionHistory` alanı, `ProjectQuoteRevisionHistory` v1 nesnesidir: `schemaVersion`, `projectId`, `revisions`. Uzantı yoksa boş geçmiş kabul edilir; varsa bütün revizyon zinciri doğrulanır ve `history.projectId === project.projectId` olmalıdır.
- V1 uzantı alanı olmadan `legacy` olarak okunur. V1 üzerinde `quoteRevisionHistory` alanı varsa adapter işlemi blocked döndürür; bu, v1 parser'ının alanı atması nedeniyle oluşabilecek sessiz veri kaybını önler.
- `appendProjectQuoteRevisionToProjectFile` yalnızca v2 zarfında çalışır. Sıra ve önceki revizyon bağlantısı doğrulanmış geçmişten türetilir; yalnızca hazır snapshot kabul edilir. Başarılı sonuç yeni bir üst seviye proje nesnesi döndürür, girdiyi değiştirmez. Hata durumunda proje/history kısmi olarak döndürülmez.
- `importProjectQuoteRevisionHistoryFileIntoProject` önce hedef zarfın kendi `quoteRevisionHistory` data descriptor alanını güvenli biçimde inceler ve mevcut geçmişi `projectId` ile doğrular. Dolu geçmiş varsa import dosyasını parse etmeden ve hedef zarfın geri kalanını kopyalamadan `blocked` döner; accessor/non-enumerable alan getter çalıştırılmadan reddedilir. Alan yoksa veya geçerli geçmiş boşsa import devam eder; v1 dosyaları hâlâ blocked kalır. Başarılı yolda kopya sonrası boşluk kontrolü de korunur; Proxy reflection trap'leri garanti kapsamı dışındadır.
- Bu helper yalnızca proje zarfı kimliğini ve teklif uzantısını doğrular; oda, mobilya, malzeme ve diğer v2 alanlarının tam şema doğrulaması çağıran proje parser'ının sorumluluğundadır. Disk yazımı, atomik transaction, eşzamanlı yazma kilidi, otomatik kayıt veya backup sağlamaz.
- Bu bir v2 entegrasyon sözleşmesidir; mevcut v1 serializer/parser veya UI entegrasyonunun tamamlandığı anlamına gelmez. Frontend sahibi v2 dosya migrasyonu ve kalıcı `projectId` atamasını ayrı akışta ele almalıdır.


## DOM-019 — Levha nesting girdisi ön doğrulaması v1

Kaynak: domain/production/sheetNestingInput.ts, validateSheetNestingInput.

- Girdi schemaVersion 1, kullanıcı tarafından sağlanan tek bir levha (materialId, widthMm, lengthMm, thicknessMm, grainDirection), açık kerfMm ve parça listesidir. Malzeme kimliği, ölçüler, kalınlık, quantity ve damar yönü her parça için açıkça verilmelidir; varsayılan levha ölçüsü, kerf veya damar yönü üretilmez.
- Tüm mm ölçüleri 0.1 mm hassasiyetinde normalize edilir. Kerf sıfır veya pozitif, sonlu mm değeri olabilir. Parça quantity değeri pozitif güvenli tam sayı olmalı; batch toplamı da güvenli tam sayı sınırını aşmamalıdır.
- Tek batch yalnızca aynı materialId ve normalize edilmiş kalınlıktaki parçaları kabul eder. Parça kimlikleri benzersiz olmalıdır. İlk dilimde yalnızca geometry: rectangular desteklenir; kesit/açıklık geometrisi açıkça blocked olur.
- Damar yönü length, width veya none değeridir. Levha ve parça yönleri birlikte değerlendirilerek yalnızca damar hizasını bozmayan 0/90 derece dönüşler listelenir; listede yalnızca levha zarfına sığan yönler kalır. Hiçbir izinli yön sığmıyorsa tüm batch blocked olur.
- Sonuç ready, empty veya blocked durumudur. Blocked durumda result null'dır; geçerli görünen önceki parçalar kısmi liste olarak sunulmaz. Çıktı yalnızca doğrulanmış batch girdisi ve izinli dönüş adaylarını taşır.
- Kerf bu aşamada yalnızca doğrulanıp saklanır; levha kenar payı, kesim sırası, parça yerleşimi, nesting optimizasyonu, fire/yield veya CNC koordinatı hesaplanmaz. 0/90 adayları fiziksel kesim ya da üretim güvenliği onayı değildir.
- Frontend entegrasyonu levha ölçüsü, kerf, levha damar yönü ve her parçanın malzeme/kalınlık/quantity/parça damar yönü girdilerini açıkça sağlamalı; ready/empty/blocked durumunu ve diagnostics alanını göstermelidir. Bu modül mevcut JSON v1/CSV adapter'ını veya frontend dosyalarını değiştirmez.


## 5. Proje Part listesinden levha nesting girdisi

Kaynak: `domain/production/projectSheetNestingInput.ts`

Çağrı: `createProjectSheetNestingInput({ schemaVersion: 1, productionReport, sheet, kerfMm, partIds?, grainDirectionsByPartId? })`.

- Yalnızca `status: "ready"` ve v1 `result.parts` içeren proje üretim raporu kabul edilir. `partIds` verilmezse bütün Part satırları tek batch'e adaydır; verilirse yalnızca benzersiz ve projede bulunan seçili ID'ler alınır.
- Sonuç `sourcePartIds` ile batch'e alınan Part kimliklerini, `excludedPartIds` ile açıkça seçilmeyenleri bildirir. Malzeme/kalınlık otomatik gruplandırılmaz; seçilen Part'lardan biri levha materialId veya thicknessMm ile uyuşmazsa tüm batch blocked olur.
- Part `id`, `quantity`, `width`, `length`, `thickness` ve `materialId` alanları sırasıyla nesting ID, adet, genişlik/uzunluk/kalınlık mm ve katalog kimliği olarak taşınır. Serbest metin `material` alanından katalog kimliği türetilmez.
- Açık Part `grainDirection` değeri varsa kullanılır. Bu alanı taşımayan legacy gövde parçaları için `grainDirectionsByPartId` üzerinden kullanıcı girdisi zorunludur; varsayılan damar yönü oluşturulmaz. Override yalnızca seçili Part ID'lerine uygulanabilir.
- Seçili Part satırında `panelGeometry` veya rectangular dışı açık geometri bulunursa batch blocked olur; açık seçim dışında kalan Part satırları (kesitli olanlar dahil) `excludedPartIds` ile korunur ve seçili batch'i etkilemez.
- Batch, mevcut `validateSheetNestingInput` üzerinden 0.1 mm normalizasyonu, pozitif güvenli integer quantity, tek malzeme/kalınlık ve grain uyumlu 0/90 derece zarf sığması denetiminden geçer. Bir hata tüm sonucu blocked ve `result: null` yapar.
- Bu API yerleşim algoritması değildir: kerf doğrulanıp saklanır ama yerleşimde tüketilmez; koordinat, levha verimi/fire, kesim sırası, CNC/postprocessor veya makine standardı üretmez. Donanım ve kenar bandı BOM'u bu batch sözleşmesinin dışındadır.


## DOM-021 — Proje Part listesini malzeme/kalınlık levha batch gruplarına ayırma

Kaynak: domain/production/projectSheetNestingBatches.ts, createProjectSheetNestingBatches.

İstek sözleşmesi v1:
- productionReport, hazır v1 proje üretim raporudur.
- partIds verilmezse bütün Part satırları seçilir; verilirse boş olmayan, benzersiz ve raporda bulunan ID listesi gerekir. Çıktı seçili ve hariç tutulan ID'leri proje kaynak sırasıyla korur.
- stockSheets, her seçili materialId + 0.1 mm'ye normalize edilmiş thicknessMm grubu için tam bir kullanıcı tanımlı kayıt içermelidir. Her kayıt kendi sheet ve kerfMm değerini taşır; opsiyonel grainDirectionsByPartId yalnızca o grubun Part kimliklerine uygulanabilir.
- Parçalar otomatik olarak katalog materialId ve aynı 0.1 mm kalınlık anahtarına göre gruplanır. Malzeme metninden katalog kimliği türetilmez; fiyat, levha ölçüsü, kerf veya damar yönü varsayılmaz.
- Eksik, yinelenen veya seçili gruba karşılık gelmeyen levha tanımı; başka gruba ait grain override; geçersiz geometri, ölçü, adet veya tek levha doğrulama hatası aggregate sonucu blocked yapar. Herhangi bir hata varsa result null'dır; geçerli görünen diğer gruplar kısmi sonuç olarak döndürülmez.
- Grup sırası, seçili Part listesindeki ilk kaynak görünümüne göre deterministiktir. Her grup mevcut createProjectSheetNestingInput ve validateSheetNestingInput doğrulayıcılarından geçer; ID, quantity, mm ölçüleri, malzeme ve kalınlık doğrulaması tekrar yazılmaz.
- Bu dilim yalnızca çoklu levha batch girdisini doğrular. Kerf doğrulanıp her batch içinde saklanır ancak yerleşimde tüketilmez; koordinat, nesting optimizasyonu, fire/yield, kesim sırası, CNC/postprocessor veya makine standardı üretmez.
- Frontend entegrasyonu her malzeme/kalınlık grubu için kullanıcıdan ayrı levha en-boy/kalınlık, kerf ve levha damar yönü istemeli; eksik grup tanımında tüm nesting hazırlığını blocked göstermeli ve seçili/hariç tutulan Part ID'lerini korumalıdır. UI, tek bir grubun ready olmasını tüm projenin hazır olduğu şeklinde sunmamalıdır.


## 7. DOM-022 — deterministik 2D levha yerleşimi

Kaynak: `domain/production/sheetNestingLayout.ts`; API: `calculateSheetNestingLayout(validatedBatch)`.

- Girdi, `validateSheetNestingInput` veya `createProjectSheetNestingBatches` tarafından üretilmiş v1 batch sonucudur. Layout motoru girdiyi tekrar doğrular; `allowedRotationsDeg` güvenilir kabul edilmez, yeniden hesaplanır.
- Çıktı `strategy: "deterministic-shelf-v1"` taşır. Parçalar en uzun kenar, kısa kenar, kaynak ID ve parça sıra numarasına göre kararlı sıralanır; mevcut sıralar, yeni sıra ve yeni levha sırasıyla değerlendirilir.
- Koordinat başlangıcı levhanın sol üst köşesidir: X levha genişliği, Y levha uzunluğu yönünde mm cinsindedir. Placement kaynak Part ID, 1 tabanlı fiziksel parça numarası, yerleşmiş genişlik/uzunluk ve 0/90 derece dönüşü taşır.
- Kerf yalnızca aynı sıradaki komşu parçalar ve ardışık sıralar arasında tüketilir. Opsiyonel edgeTrimMm dört kenarı kullanıcı girdisi olarak alır; alan verilmezse legacy davranış korunur ve kenar payı uydurulmaz. Dönüşler yalnızca doğrulanmış damar uyumlu yönlerden seçilir.
- Quantity fiziksel placement kayıtlarına açılır. Tek batch en fazla 50.000 fiziksel parçadır; üstü blocked olur. Hata veya tutarsızlıkta `result: null`; boş batch `empty` döner.
- Bu algoritma deterministik raf (shelf) sezgisidir; küresel optimum, fire/yield, kesim sırası/yolu, CNC koordinatı veya makineye özel çıktı iddia etmez. Fiziksel kesim güvenliği operatör/atölye doğrulaması gerektirir.
- Frontend: `ready` durumunda levha/placement koordinatlarını mm göster; `empty` boş durum, `blocked` ise tüm yerleşimi engelleyen tanılama olarak sunulmalıdır. `strategy` optimizasyon garantisi değildir.


## DOM-023 — Makine bağımsız levha kesim planı v1

Kaynak: domain/production/sheetCutPlan.ts  
API: createSheetCutPlan({ schemaVersion: 1, batch, layout })

- Girdi, doğrulanmış tek malzeme/kalınlık batch'i ve calculateSheetNestingLayout tarafından üretilen ready/empty yerleşim raporudur. Batch, mevcut validateSheetNestingInput üzerinden yeniden doğrulanır; türetilmiş 0/90 dönüş izinleri güvenilir kabul edilmez, tekrar hesaplanır.
- Çıktı; kullanıcı levha stoğunu, açık kerf değerini, kaynak Part kimliği/ölçüsü/malzeme/kalınlık/quantity/damar yönünü ve her fiziksel placement için kaynak ID, parça numarası, 1 tabanlı levha indeksi, X/Y koordinatı, döndürülmüş ölçüler ve dönüş açısını korur.
- Her placement kaynak Part ve quantity ile eşleşmeli; her fiziksel adet tam bir kez bulunmalı; ölçü/dönüş grain kısıtıyla uyumlu ve levha sınırları içinde olmalıdır. Sheet index kesintisiz, pieceCount placement adediyle eşit olmalıdır. Batch ile yerleşim raporunun stock sheet ve kerf değerleri aynı olmalıdır.
- Herhangi bir hata, upstream blocked rapor veya eksik/çift adet tüm kesim planını blocked ve result=null yapar. Boş batch yalnızca boş levha/placement listesiyle empty döner.
- Bu sözleşme makine bağımsız veri modelidir; kesim sırası, testere yolu, fire/yield, ortak kesim hattı, CNC operasyonu, postprocessor, makine kodu veya üretim güvenliği iddiası taşımaz. Kullanıcı trim payı DOM-025 ile açıkça taşınır.
- Bu dilimde kerf değeri batch'ten aynen korunur ve eşitliği doğrulanır; placement çiftleri arasındaki geometrik çakışma ve kerf mesafesinin bağımsız doğrulaması DOM-024 kapsamındadır. Fiziksel kesim güvenliği atölye doğrulaması gerektirir.
- Frontend JSON v1/CSV adapter'ı ve tüm frontend/** dosyaları değişmemiştir. Gelecekteki entegrasyon, blocked tanıları göstermeli ve doğrulanmamış planı üretim emri/CNC çıktısı olarak sunmamalıdır.


## 5. Makine bağımsız kesim planı geometri doğrulaması ve JSON dosyası

Kaynak: `domain/production/sheetCutPlan.ts`.

- `createSheetCutPlan({ schemaVersion: 1, batch, layout })`, kaynak Part/adet kimliği, 1 tabanlı levha indeksi, mm koordinatı, döndürülmüş ölçü ve kerf ilişkisini doğrular.
- Her levhadaki placement çifti için bağımsız çakışma/kerf denetimi yapılır. Her dikdörtgen, kerf değerinin yarısı kadar dört yönde genişletilir; pozitif alan kesişimi, gerçek parça aralığının kerf değerinden küçük olduğunu veya parçaların çakıştığını gösterir. Tam kerf boşluğu ve sıfır kerf ile kenar teması geçerlidir.
- Geometri denetimi X başlangıç/bitiş sıralı sweep-line ve koordinat sıkıştırmalı Y aralık maksimum ağacı kullanır; placement başına çift taraması yapmaz ve `MAX_SHEET_NESTING_LAYOUT_PIECES = 50_000` sınırını korur. Farklı levhalardaki koordinatlar birbirinden bağımsızdır.
- Koordinat/ölçü değerleri güvenli tam sayı 0.1 mm tick aralığında olmalıdır; güvenli integer hassasiyetini aşan değerler kesim planına alınmaz.
- `serializeSheetCutPlanJson(report)` yalnızca ready/empty planı tam geometri doğrulamasından sonra `MobilyaCADSheetCutPlan` / formatVersion 1 zarfında serileştirir; blocked rapor JSON üretmez.
- `parseSheetCutPlanJson(json)` kapalı zarf/plan şemasını, kaynak adetleri, levha sınırını, dönüş/grain ilişkisini, kerf mesafesini ve bütün geometriyi yeniden doğrular. Round-trip sonucu aynı plan verisini korumalıdır.
- JSON biçimi makine bağımsız veri taşıma biçimidir; kesim sırası, testere yolu, takım/koordinat sistemi, CNC G-code veya üretici standardı içermez. Fiziksel üretim öncesi levha/kerf ve atölye güvenliği operatör tarafından doğrulanmalıdır.

## DOM-025 — Kullanıcı tanımlı levha kenar trim payları

Kaynak: domain/production/sheetNestingLayout.ts ve domain/production/sheetCutPlan.ts.

- calculateSheetNestingLayout({ ...validatedBatch, edgeTrimMm }) isteğinde edgeTrimMm, fiziksel levhanın sol/sağ/üst/alt kenarından ayrılacak payı mm cinsinden taşır. Dört alan da açıkça verilmelidir.
- Her pay sonlu, sıfır veya pozitif ve 0.1 mm hassasiyetinde olmalıdır. Yatay/düşey toplam pay, levhada pozitif kullanılabilir genişlik ve uzunluk bırakmalıdır; aksi durumda tüm yerleşim blocked ve result: null olur.
- Koordinat başlangıcı fiziksel levhanın sol üst köşesidir. Yerleşim sol/üst paydan başlar; sağ/alt sınırlar karşılık gelen kullanıcı payı kadar içeri alınır. Kerf davranışı ve damar uyumlu dönüşler değişmez.
- Alan verilmezse eski v1 davranışı korunur: sıfır kenar payı uygulanır, herhangi bir güvenlik payı veya fire yüzdesi tahmin edilmez. Açıkça verilen sıfır değerleri de round-trip içinde korunur.
- SheetNestingLayoutResult.edgeTrimMm ve SheetCutPlanResult.edgeTrimMm opsiyoneldir. Kesim planı JSON formatVersion 1'e eklenen alan geriye dönük uyumlu ve opsiyoneldir; parser trim geometrisini tekrar doğrular. Yerleşim trim sınırını ihlal ederse kesim planı blocked olur.
- Bu model fire/yield yüzdesi, gerçek kesim kaybı, optimizasyon verimi veya CNC/makine standardı üretmez. Kullanıcı girdisi olmayan trim payı uydurulmaz; fiziksel kesim öncesi operatör/atölye doğrulaması gerekir.
- Frontend entegrasyonu dört kenarı ayrı mm alanlarıyla isteğe bağlı toplamalı; net kullanılabilir dikdörtgeni ve fiziksel levha sınırını ayrı göstermeli, JSON round-trip'te alanı korumalı ve blocked tanısını görünür kılmalıdır.


## DOM-026 — geometrik levha ve yerleşen parça alanı özeti

Kaynak: `domain/production/sheetCutPlan.ts`; API: `calculateSheetCutPlanAreaSummary(sheetCutPlanReport)`.

- API, ready/empty `SheetCutPlanReport` girdisini yeniden doğrular; blocked raporun tanılarını korur. Değiştirilmiş kaynak ölçüsü, adet, trim, levha sınırı veya geometri alan özeti üretmez.
- Her kullanılan levha için brüt levha alanı, kullanıcı trim paylarıyla ayrılan alan, net kullanılabilir levha alanı, dikdörtgen placement ölçülerinin toplamı olan yerleşen net parça alanı ve kullanılabilir alanda kalan geometrik alan ayrı hesaplanır. Aynı değerler proje/plan toplamında da verilir.
- Alanlar mm² cinsindedir. 0.1 mm ölçüler integer tick'e çevrilerek 0.01 mm² çözünürlükte BigInt aritmetiğiyle toplanır; güvenli Number aralığını aşan sonuç blocked olur. Doluluk yüzdesi `placedPartAreaMm2 / usableSheetAreaMm2 × 100` olarak iki ondalık basamağa yuvarlanır.
- `unoccupiedUsableAreaMm2`, kerf aralıklarını, kullanılmayan levha bölgelerini ve olası offcut alanlarını birlikte içerir. Bu değer fire, malzeme verimi, kesim kaybı veya optimizasyon sonucu değildir. Kesim yolu ve CNC operasyonu hesaplanmaz.
- Empty plan hiç levha kullanmadığı için tüm toplam alanlar sıfır, geometrik doluluk yüzdesi `null` olur. Trim verilmemişse sıfır trim davranışı korunur; varsayılan pay veya verim yüzdesi üretilmez.
- Frontend entegrasyonu ready/empty raporunu toplam ve levha bazında gösterebilir; empty durumda yüzde göstermemeli, blocked tanısını korumalı ve kalan geometrik alanı fire/yield etiketiyle sunmamalıdır.


## DOM-027 — proje geneli malzeme/kalınlık bazlı kesim planı alan özeti

Kaynak: domain/production/projectSheetCutPlanAreaSummary.ts; API: calculateProjectSheetCutPlanAreaSummary({ schemaVersion: 1, sourcePartIds, groups }).

- Girdi, createProjectSheetNestingBatches tarafından seçilen proje Part ID listesi ile her malzeme/0.1 mm kalınlık grubu için ayrı SheetCutPlanReport içerir. Her grup kendi kullanıcı levha ölçüsü, kerf ve trim girdileriyle hazırlanmış olmalıdır.
- Grup kimliği, katalog materialId ve normalize edilmiş 0.1 mm kalınlık tick'inden deterministik bir JSON tuple anahtarı olarak türetilir. Aynı malzeme/kalınlık grubu iki kez verilemez.
- Her kesim planı calculateSheetCutPlanAreaSummary üzerinden yeniden doğrulanır. Levha malzemesi/kalınlığı, tüm kaynak Part kimlikleri ve sırası grup tanımıyla eşleşmelidir. Seçili her Part ID tam bir kez bulunmalı; farklı gruplar aynı Part ID'yi paylaşamaz.
- Çıktı grup sırasını, grup kimliğini, malzeme/kalınlığı, kaynak Part ID'lerini ve grup içindeki levha bazlı alan toplamlarını korur. Proje toplamları mm² cinsinden BigInt tabanlı 0.01 mm² alt birimlerinde birleştirilir; güvenli Number sınırı aşılırsa sonuç blocked olur.
- Proje geometrik doluluk yüzdesi toplam yerleşen dikdörtgen parça alanının toplam net kullanılabilir levha alanına ağırlıklı oranıdır. Grup yüzdeleri ayrıca korunur. Bu değer fire/yield, malzeme verimi, kesim kaybı veya optimal nesting değildir.
- Herhangi bir blocked/empty grup, eksik/çift Part ID, grup/plan uyuşmazlığı veya geçersiz alan toplamı tüm proje raporunu blocked ve result: null yapar; kısmi proje toplamı sunulmaz. Boş seçili proje listesi yalnızca boş grup listesiyle empty döner.
- Frontend entegrasyonu her grup için kendi alan özetini ve yerel levha indekslerini göstermeli; proje toplamının farklı malzeme/kalınlık gruplarının ağırlıklı geometrik özeti olduğunu açıkça ayırmalıdır. Kalan alan fire/yield etiketiyle sunulmamalıdır.


## DOM-028 — Çoklu grup kesim planı JSON zarfı v1

Kaynak: `domain/production/projectSheetCutPlanFile.ts`. API'ler: `serializeProjectSheetCutPlanJson(report)` ve `parseProjectSheetCutPlanJson(json)`.

- Zarf biçimi `format: "MobilyaCADProjectSheetCutPlan"`, `formatVersion: 1` ve `result` alanlarından oluşur. Result, proje kaynak sırasındaki `sourcePartIds` listesini ve `groups` listesini taşır.
- Her grup `groupId`, katalog `materialId`, 0.1 mm'ye normalize edilmiş `thicknessMm`, kaynak `sourcePartIds` ve tek grup `SheetCutPlanResult` nesnesini `cutPlan` alanında taşır. Tek grup planı kendi `stockSheet`, `kerfMm`, opsiyonel dört kenar `edgeTrimMm`, `sourceParts`, levha indeksleri ve placement koordinatlarını korur.
- Her iç plan mevcut `serializeSheetCutPlanJson` / `parseSheetCutPlanJson` üzerinden tam geometri doğrulamasından geçirilir. Proje kapsamı `calculateProjectSheetCutPlanAreaSummary` ile tekrar doğrulanır; her seçili Part ID tam bir kez bulunmalı, grup malzeme/kalınlık anahtarı ve kaynak sırası planla eşleşmelidir.
- Parser kapalı zarf/grup şeması kullanır. Bilinmeyen alan, bozuk JSON, farklı format/sürüm, eksik/çift grup, duplicate/missing/unknown Part ID, yanlış groupId, blocked/empty iç grup veya bozuk placement/trim/kerf/levha indeksi tüm dosyayı blocked yapar; kısmi grup listesi dönmez.
- Empty yalnızca `sourcePartIds: []` ve `groups: []` birlikte verildiğinde kabul edilir. Ready dosyada her grup tam doğrulanmış ready kesim planı taşımalıdır.
- Mevcut `MobilyaCADSheetCutPlan` / formatVersion 1 tek grup JSON sözleşmesi değişmez. Yeni zarf makine bağımsız veri taşıma biçimidir; kesim sırası, testere yolu, CNC, postprocessor veya makine standardı üretmez.
- Frontend entegrasyonu bu yeni proje zarfını ayrı dosya türü/iş akışı olarak tüketebilir; tek grup JSON v1 parser'ını değiştirmemeli ve tüm gruplar doğrulanmadan dışa aktarımı hazır göstermemelidir.


## DOM-029 — Proje nesting batch ve layout raporlarının atomik kesim planına bağlanması

Kaynak: domain/production/projectSheetCutPlan.ts

API: createProjectSheetCutPlan({ schemaVersion: 1, batchReport, layoutReports }).

- batchReport, createProjectSheetNestingBatches çıktısıdır. Her layout eşlemesi groupId ve layoutReport taşır; layout eşlemeleri farklı sırada gelse bile çıktı grupları batch raporunun proje kaynak sırasını izler.
- groupId, katalog materialId ve normalize 0.1 mm kalınlıktan JSON anahtarı olarak türetilir. Her grubun kaynak Part ID listesi, batch parça listesi, levha malzemesi ve kalınlığı ile tekrar karşılaştırılır.
- Her layout, createSheetCutPlan üzerinden yeniden doğrulanır. Yerleşim koordinatı, dönüş, levha/trim sınırı, kerf aralığı ve quantity tamlığı mevcut tek-grup motorunun kurallarıyla korunur.
- Proje kaynak Part ID'leri gruplarda tam bir kez bulunmalıdır. Eksik, yinelenen, fazla veya yanlış gruba ait layout; blocked batch/layout; kaynak kimliği, grup sırası, malzeme ya da kalınlık uyuşmazlığı tüm sonucu blocked yapar. Blocked sonuç result:null ve json:null taşır; kısmi grup listesi üretilmez.
- Ready sonuç, mevcut MobilyaCADProjectSheetCutPlan formatVersion 1 serializer/parser'ından geçirilir. Grup sırası, kaynak kimlikleri, her grubun yerel 1 tabanlı levha indeksleri ve opsiyonel trim/kerf round-trip içinde korunur. Seçim dışında kalan excludedPartIds rapor metadata'sında tutulur; JSON dosyasına seçilmemiş parça eklenmez.
- Bu rapor makine bağımsız dikdörtgen yerleşimidir. Kesim sırası/testere yolu, fire/yield, CNC/postprocessor, makine standardı veya fiziksel üretim onayı üretmez; atölye doğrulaması gerekir.
- Frontend entegrasyon sözleşmesi: status, result, json, sourcePartIds, excludedPartIds ve diagnostics alanları; ready/blocked durumları atomik tüketilmelidir. Frontend dosyaları bu teslimatta değiştirilmemiştir.


### DOM-030 — Kaydedilmiş proje kesim planı güncellik doğrulaması

Kaynak: `domain/production/projectSheetCutPlanFreshness.ts`.

Çağrı: `validateProjectSheetCutPlanFreshness({ schemaVersion: 1, savedPlanJson, productionReport, grainDirectionsByPartId? })`.

- Kaydedilmiş çoklu grup JSON v1 önce mevcut strict parser ile doğrulanır; güncel `CabinetProjectProductionReport` her grup için kayıtlı stock sheet ve kerf kullanılarak yeniden batch doğrulamasından geçirilir.
- Seçili kaynak Part ID, proje sırası, mm genişlik/uzunluk, quantity, materialId, 0.1 mm normalize kalınlık, etkin damar yönü ve rectangular geometri karşılaştırılır.
- Değişen, silinen veya artık aynı batch'e sığmayan kaynak Part varsa `stale`; bozuk/blocked üretim raporu veya karşılaştırılamayan eksik damar yönü varsa `blocked` döner. Her iki durumda da `result` ve `json` null'dır; kısmi plan dışarı verilmez.
- `fresh` yalnızca bütün seçili Part snapshot'ı eşleştiğinde kayıtlı JSON'u ve doğrulanmış sonucu döndürür. Yerleşim koordinatları yeniden hesaplanmaz.
- Legacy Part satırında `grainDirection` yoksa veya kayıtlı etkin yön güncel Part yönünden farklı bir override ile belirlenmişse aynı `grainDirectionsByPartId` girdisi tekrar verilmelidir; varsayılan damar yönü üretilmez.
- v1 plan dosyası yalnızca seçili `sourcePartIds` listesini saklar. Bu API seçilmemiş Part'ların eklenmesini/değişmesini planın kapsamı dışında tutar; tüm proje snapshot kapsamı gelecekteki zarf sürümünde ayrıca saklanmalıdır.

UI sözleşmesi: `fresh` dışa aktarılabilir plan durumu; `stale` ve `blocked` durumlarında JSON/CSV/CNC dışa aktarımı kapalı kalmalı, tanılar kullanıcıya gösterilmelidir. Bu domain commit'i hiçbir `frontend/**` dosyasını değiştirmez.

Bu doğrulama makine bağımsız dikdörtgen kesim planı tazeliğidir; CNC, testere yolu/sırası, fire/yield, makine standardı veya fiziksel üretim onayı değildir.

## DOM-031 — Tam proje Part snapshot'ı ve kesim planı JSON v2

Kaynaklar: `domain/production/projectPartSnapshot.ts`, `projectSheetNestingBatches.ts`, `projectSheetCutPlanFile.ts` ve `projectSheetCutPlanFreshness.ts`.

- `createProjectSheetNestingBatches` seçilen parçaların yanında üretim raporundaki bütün Part kayıtlarını proje sırasıyla kanonik JSON snapshot'ında taşır. Snapshot seçilmemiş, kesitli veya farklı malzemeli Part kayıtlarını da kapsar; her Part kimliği benzersiz olmalıdır.
- `createProjectSheetCutPlan` seçili + hariç tutulan Part ID kümelerinin tam snapshot kapsamıyla eşleşmesini doğrular. Yeni planlar `MobilyaCADProjectSheetCutPlan` formatVersion 2 üretir; v2 tam proje Part snapshot'ını içerir.
- Parser/serializer legacy formatVersion 1 dosyalarını okumaya devam eder. v1 snapshot alanı taşıyamaz; v2 dosyalarında snapshot zorunludur. İç kesim planı geometrisi ve grup/Part doğrulamaları korunur.
- `validateProjectSheetCutPlanFreshness` v2 için güncel `currentSelectedPartIds` listesini proje sırasıyla zorunlu ister. Seçim kapsamı farklıysa `stale`; liste verilmezse `blocked`; tam proje snapshot'ında Part ekleme, silme, sıra veya herhangi bir Part alanı değişikliği varsa `stale` ve `result/json: null` döner.
- Snapshot kriptografik imza değildir; canonical JSON eşitliğiyle veri değişimini tespit eder. Kaydedilmiş v1 planlar geriye uyumlu biçimde parse edilir ve eski seçili-Part freshness davranışını korur.
- Bu model kesim sırası, testere yolu, fire/yield, CNC/postprocessor, makine standardı veya fiziksel üretim onayı üretmez; fiziksel kesim öncesi operatör/atölye doğrulaması gerekir.


## DOM-032 — Freshness doğrulamalı proje kesim planı v2 export kapısı

Kaynak: domain/production/projectSheetCutPlanExport.ts
API: createFreshProjectSheetCutPlanExport({ schemaVersion: 1, freshness }).

- Bu API, kaydedilmiş çoklu grup planını dışa aktarmak için tek domain kapısıdır. freshness girdisi zorunludur; doğrudan serializer çağrısı yeni UI export akışında ready kabul edilmemelidir.
- Güncel productionReport yalnızca status ready, canExport true, result mevcut ve exportBlockers boş olduğunda freshness kontrolüne geçer. Boş/blocked rapor, adapter blocker veya eksik/bozuk blocker listesi export'u engeller.
- Kayıtlı plan MobilyaCADProjectSheetCutPlan formatVersion 2 ve tam projectPartSnapshot taşımalıdır. Legacy v1 dosyaları parse edilebilir fakat bu yeni export kapısından geçmez.
- v2 freshness için güncel currentSelectedPartIds proje sırasıyla zorunludur. Tam proje snapshot'ında seçili/hariç Part ekleme, silme, sıralama veya herhangi bir alan değişikliği; ayrıca kullanıcı seçim kapsamı değişikliği stale üretir. Eksik/bozuk girdiler blocked olur.
- Yalnızca status ready ve freshnessStatus fresh sonucu result ve JSON verir. stale/blocked her durumda result null, json null döner; kısmi dışa aktarım yoktur.
- Bu kapı plan koordinatlarını yeniden hesaplamaz. Snapshot canonical JSON eşitliğidir, kriptografik imza değildir. JSON CNC, kesim sırası/yolu, fire/yield veya makine standardı iddiası taşımaz.
- Frontend entegrasyonu ready/json çıktısını indirebilir; blocked durumunda tanılar gösterilir ve JSON indirme kapalı kalır. Bu teslimat hiçbir frontend/** veya adapter dosyasını değiştirmez.


## DOM-033 — Levha kaynağı/revizyon provenance metadata'sı (JSON v3)

Kaynak: `domain/production/projectSheetCutPlanFile.ts`  
API: `serializeProjectSheetCutPlanJson` / `parseProjectSheetCutPlanJson`  
Alan: `groups[].stockSheetSource = { sourceId, revision }`.

- Metadata her malzeme/kalınlık grubunda opsiyoneldir; kullanılıyorsa `sourceId` ve `revision` birlikte, boş olmayan ve kenar boşluğu içermeyen metin olmalıdır. Bilinmeyen alanlar reddedilir.
- Değerler kullanıcı/atölye tarafından sağlanır. Otomatik tedarikçi, levha kataloğu, fiyat, stok, sertifika veya üretici standardı doğrulaması yapılmaz; varsayılan kimlik/revizyon üretilmez.
- En az bir grupta provenance varsa ve tam `projectPartSnapshot` mevcutsa serializer JSON `formatVersion: 3` üretir. v3 tam proje snapshot'ı ve en az bir provenance kaydı gerektirir; diğer gruplarda metadata bulunmayabilir.
- v1 ve v2 biçimleri değişmeden parse edilir. v1 snapshot/provenance taşıyamaz; v2 tam snapshot taşır fakat provenance alanı taşıyamaz.
- Freshness v3'ü v2 ile aynı tam proje snapshot kurallarıyla kontrol eder; export kapısı fresh v2/v3 dosyasını kabul eder ve metadata'yı JSON'da korur. stale/blocked durumda JSON null kalır.
- Metadata fiziksel levha ölçüsünü/kalitesini veya tedarik zincirini kanıtlamaz; fiziksel atölye doğrulaması gerekir.

Frontend entegrasyon notu: v3 arayüzü `stockSheetSource` alanını grup bazında opsiyonel form girdisi olarak taşımalı ve JSON aç/kaydet sırasında korumalıdır. Kullanıcı vermediyse değer uydurulmamalı; CSV/CNC çıktısına destekleniyormuş gibi eklenmemelidir. Bu teslimat `frontend/**` ve adapter dosyalarına dokunmaz.

## DOM-034 — Kesim planı provenance kapsam özeti

Kaynak: `domain/production/projectSheetCutPlanProvenanceSummary.ts`  
API: `summarizeProjectSheetCutPlanProvenance(savedPlanJson)`.

- Girdi, `parseProjectSheetCutPlanJson` strict parser'ından geçirilir; JSON v1/v2/v3 aynı grup doğrulama kurallarını kullanır.
- Ready/empty sonuç her grubu proje sırasıyla `groupId`, `materialId`, `thicknessMm`, `sourcePartIds`, `provenanceStatus` ve opsiyonel `stockSheetSource` bilgisiyle özetler.
- `groupsWithProvenance` ve `groupsMissingProvenance` yalnızca `sourceId + revision` alanlarının birlikte bulunmasını sayar. v1/v2 planlarda tüm gruplar eksik; v3 planlarda provenance bulunmayan gruplar eksik olarak görünür.
- Empty plan empty ve sıfır grup/sayaçla kalır. Bozuk/uyumsuz JSON blocked döner; sayaçlar sıfır, grup listesi boş ve tanılar doludur. Kısmi özet üretilmez.
- Özet kullanıcı girdisini değiştirmez ve kaynak/revizyon değerlerinin tedarikçi, katalog, fiziksel levha, sertifika veya makine standardı tarafından doğrulandığını iddia etmez.
- Frontend sözleşmesi: kapsam sayaçlarını ve grup bazlı provided/missing durumunu gösterebilir; blocked durumda kısmi satır gösterilmemeli, tanılar sunulmalıdır. Bu domain dilimi `frontend/**` ve adapter dosyalarına dokunmaz.


## 7. DOM-035 — proje kesim planı export tanılarını kayıpsız taşıma

Kaynak: `domain/production/projectSheetCutPlanExport.ts`.

- `createFreshProjectSheetCutPlanExport` güncel üretim raporundaki `unsupportedFurniture`, `blockedFurniture`, `projectErrors`, `exportBlockers` ve ayrıca temsil edilmeyen `firstError` bilgisini okur.
- Blocked rapor tanıları `productionDiagnostics` alanında kaynak türü, `furnitureId`, `family`, `code` ve özgün `message` ile korunur. Mevcut `diagnostics: string[]` alanı geriye uyumlu, insan tarafından okunabilir bağlamlı metinleri sunmaya devam eder.
- Desteklenmeyen aile, geçersiz panel açıklığı geometrisi veya adapter'ın henüz taşıyamadığı geçerli kesitli panel geometrisi varsa export `blocked`; `result` ve `json` kesinlikle `null` kalır. Kısmi kesim planı üretilmez.
- `ready` raporunda bile herhangi bir domain tanısı veya export blocker bulunması JSON dışa aktarımını engeller. Eski consumer'lar yeni `productionDiagnostics` alanını yok sayabilir; mevcut alanlar ve JSON v1/v2/v3 dosya biçimleri değişmez.
- Bu kapı panel açıklığını nesting algoritmasına dönüştürmez, CNC/işleme koordinatı üretmez ve fiziksel üretim onayı değildir. Dikdörtgen nesting, gerçek kesit geometrisini destekleyene kadar bu parçalar export dışında kalır.


## DOM-037 — Gövde panel override'larının aileler arası veri sözleşmesi

`panelMaterialOverrides` ve `panelThicknessMmByGroup`, mevcut ortak cabinet carcass motorundan geçen beş ailede aynı ana gövde parça kimliklerine uygulanır: `cabinet`, `bookshelf`, `wardrobe`, `tv-unit` (yalnızca `floor-standing`) ve `bathroom-vanity`.

Her override yalnızca katalog `materialId` seçer. Parçanın gerçek `thickness` değeri konstrüksiyon profilinden gelir ve seçilen katalog kaydının `thicknessesMm` listesinde aynen bulunmalıdır. Bir grup için override verilmemişse mevcut parça materialId'si korunur; legacy ID'siz serbest metin malzeme için katalog kimliği veya varsayılan değer üretilmez. Bilinmeyen grup/kimlik veya kalınlık uyuşmazlığı proje raporunu blocked yapar ve kısmi `result` döndürmez.

Ana gövde parça ID son ekleri `left-side`, `right-side`, `top`, `bottom`, `shelf`, `back`, `door` olarak kalır. Özel gardırop/TV rafları (`shelf-<id>`) ve dikey bölücüler (`vertical-divider-<id>`) bu grup eşlemesine dahil değildir; bunların `materialId`, kalınlık ve yerleşimi açık spec alanlarından gelir. Grup override'ı bu özel parçalara uygulanmaz.

`createProjectPartSnapshot` her Part kaydının tüm JSON alanlarını canonical olarak saklar. Çözülmüş `materialId`, malzeme adı, `thickness` (mm), `quantity`, ölçüler ve aileye özgü yerleşim alanları snapshot karşılaştırmasına dahildir. `calculateProjectMaterialConsumptionSummary` gruplamayı `materialId + material + thickness` anahtarıyla yapar ve alan/hacim/kenar bantlama toplamlarını Part quantity değeriyle ağırlıklandırır.

Otomatik kabul testi: `domain/production/bodyPanelMaterialsFamilies.test.mjs`. Banyo dolabı geçerli kesit geometrisi taşısa da mevcut JSON/CSV adapter'ı `panelGeometry` alanını kayıpsız taşımadığından `canExport: false` kalır; bu blocker bu görevde kaldırılmaz. CNC, kesim yolu veya fiziksel üretim uygunluğu iddiası yoktur.


### DOM-038 — gövde panel override değişiminde kesim planı güncelliği

Kesim planı JSON v2, nesting seçiminden bağımsız olarak projedeki tüm üretim Part kayıtlarının canonical snapshot'ını taşır. Bu nedenle seçili olmayan veya farklı malzeme grubundaki bir gövde panelinin `materialId` ya da gerçek `thickness` (mm) değeri değiştiğinde kayıtlı plan güncel kabul edilmez.

`domain/production/bodyPanelMaterialsFreshness.test.mjs` beş desteklenen aileyi (dolap, kitaplık, gardırop, TV ünitesi ve banyo dolabı) gerçek proje üretim agregatörü üzerinden çalıştırır. Sabit üst panel Part kimlikleri ve seçim kapsamı korunurken malzeme kimliği veya kalınlık değişimi `stale` üretmeli; `result` ve `json` null kalmalıdır. Başlangıç snapshot'ı değişmediyse aynı kayıt `fresh` kalır. Legacy Part satırları stored grainDirection taşımadığında, freshness isteği plan oluşturulurken kullanılan aynı açık `grainDirectionsByPartId` eşlemesini tekrar vermelidir; eksik override `blocked` durumudur.

Kesim planı yalnızca dört ailenin dikdörtgen üst panellerini seçer. Banyo dolabının açıklıklı üst paneli (`panelGeometry`) nesting seçimine alınmaz; buna rağmen tam proje snapshot'ında kalır ve değişikliği freshness kontrolünde yakalanır. Testteki 5000 mm levha, sıfır kerf ve `none` damar girdileri yalnızca deterministik fixture değerleridir; atölye/üretici standardı veya fiziksel kesim onayı değildir. Kesit geometrisi için mevcut nesting/export blocker'ı kaldırılmaz.


## DOM-039 — Kalınlık duyarlı malzeme fiyatlandırması

Kaynak: `domain/production/projectPricedConsumption.ts`  
API: `calculateProjectPricedConsumptionSummary(productionReport, priceTable)`  
Fiyat girdisi: `ProjectConsumptionPriceInput.thicknessMm` (opsiyonel, yalnızca `resourceType: "material"` için).

- Malzeme fiyatı anahtarı katalog kimliği + `m2` birimi + gerçek parça kalınlığı (mm) bileşimidir. Aynı görünen malzeme adı farklı `materialId` değerlerini birleştirmez; aynı katalog kimliğinin farklı kalınlıkları da ayrı fiyat ve maliyet satırlarıdır.
- `thicknessMm` pozitif, sonlu ve en fazla 0.1 mm hassasiyetinde olmalıdır. Donanım ve kenar bandı fiyat satırlarında kalınlık alanı reddedilir.
- Tam `materialId + m2 + thicknessMm` fiyatı varsa önceliklidir. Kalınlık alanı olmayan legacy fiyat, yalnızca proje içinde o `materialId` için tek bir farklı kalınlık bulunuyorsa geriye uyumlu biçimde kullanılabilir.
- Aynı `materialId` birden fazla kalınlıkta tüketiliyorsa kalınlık belirtmeyen legacy fiyat hiçbir gruba uygulanmaz. Eksik satırlar `missingPrices` içinde `thicknessMm` ve varsa `legacyPriceAvailable` bilgisiyle raporlanır; sonuç `incomplete`, `costSummary: null` olur. Kısmi parasal toplam verilmez.
- Maliyet satırı açıklaması malzeme adı, mm kalınlığı ve katalog kimliğini korur. Donanım/kenar bandı anahtarları ve özgün birimleri değişmez; otomatik fiyat, kur veya birim dönüşümü yapılmaz.
- Otomatik kabul testleri: `projectPricedConsumption.test.mjs` aynı adı taşıyan farklı kimlikleri, aynı kimliğin farklı kalınlıklarını, legacy fiyat belirsizliğini ve fiyat anahtarı doğrulamasını; `projectQuoteSummary.test.mjs` birleşik teklif satırları ile eksik kalınlık fiyatında toplamın gizlenmesini doğrular.

Bu değişiklik fiyat girdisinin şemasını geriye uyumlu genişletir; fiyatlar hâlâ kullanıcı/atölye tarafından sağlanmalıdır. Üretici fiyatı, stok, fire/yield veya fiziksel üretim onayı değildir.


## DOM-040 — Gardırop ve TV ünitesi özel raf/bölücü snapshot sadakati

Kaynaklar: `domain/production/wardrobeConstruction.ts`, `domain/production/tvUnitConstruction.ts`, `domain/production/projectPartSnapshot.ts`, `domain/production/projectSheetCutPlanFile.ts`.

- Gardırop özel rafları `leftOffsetMm`, `rightOffsetMm`, `heightFromInnerBottomMm`, `frontOffsetMm`, `grainDirection`; dikey bölücüler `offsetFromInnerLeftMm` ve damar yönünü Part kaydında taşır. TV ünitesi rafları aynı açık raf ofsetlerini; dikey bölücüler `leftOffsetMm`, `bottomOffsetMm`, `heightMm`, `frontOffsetMm` ve `depthMm` alanlarını taşır.
- Özel raf/bölücü Part satırlarının ortak üretim alanları `materialId`, katalogdan çözülen `material`, gerçek `thickness` (mm), `quantity`, ölçüler ve `edgeBanding` alanlarıdır. Bu aileye özgü alanlar ana gövde panel override eşlemesine dahil değildir; kendi açık konstrüksiyon spec'lerinden gelir.
- `createProjectPartSnapshot` tüm Part nesnesini canonical JSON olarak saklar. Proje kesim planı JSON v2/v3 `projectPartSnapshot` tam proje listesini içerir; nesting seçiminden hariç tutulan özel bölücüler de snapshot kapsamındadır.
- `domain/production/projectSpecialPartSnapshot.test.mjs` gerçek proje üretim agregatöründen iki aileyi hesaplar, yalnızca özel rafları nesting'e seçer, JSON v2 planını serialize/parse eder ve hem seçili rafların hem hariç bölücülerin malzeme, kalınlık, adet, damar, kenar bantlama ve yerleşim alanlarını karşılaştırır.
- Bu dilim generic snapshot runtime kodunu değiştirmez; test, mevcut veri sözleşmesinin aileye özgü alanları kaybetmemesini güvence altına alır. Snapshot kriptografik imza değildir ve CNC/atölye fiziksel doğrulaması sağlamaz.


## DOM-041 — gardırop/TV özel Part tüketimi ve kalınlık duyarlı teklif doğrulaması

Kaynak test: `domain/production/projectSpecialPartPricing.test.mjs`.

- Test, `calculateCabinetProjectProductionWithDiagnostics` üzerinden gerçek gardırop ve floor-standing TV ünitesi konstrüksiyonlarını hesaplar; doğrudan fixture Part listesi üretmez.
- Özel raflar (`wardrobe-1-shelf-lower`, `tv-1-shelf-middle`) ve dikey bölücüler (`wardrobe-1-vertical-divider-center`, `tv-1-vertical-divider-center`) aynı proje `result.parts` listesinde kalır. Test tüm Part satırlarından bağımsız beklenen `materialId + material + thickness` gruplarını ve quantity ağırlıklı net alanı hesaplayıp `calculateProjectMaterialConsumptionSummary` ile karşılaştırır.
- 18 mm MDF ve 8 mm MDF aynı projede ayrı malzeme tüketim/fiyat satırlarıdır. `calculateProjectPricedConsumptionSummary` yalnızca `materialId + m2 + thicknessMm` fiyat anahtarını kullanır; özel parça kalınlığı fiyat açıklamasına ve satır miktarına yansır.
- Aynı kullanıcı girdili fiyat tablosu `calculateProjectQuoteSummary(report, prices, [], [])` üzerinden birleşik teklif katmanına da bağlanır; hazır durumda tüm tüketim satırlarının kaynak eşlemesi korunur.
- 8 mm özel rafın fiyatı kaldırıldığında tüketim fiyatlandırması ve birleşik teklif `incomplete` döner; eksik `mdf-8 / 8 mm` satırı görünür, `costSummary: null` kalır ve kısmi toplam sunulmaz.
- Özel raf/bölücü kenar bantları yalnızca test fixture'ında açık `edgeBandingAssignments` ve `pvc-white-1 / m` fiyatıyla karşılanır. Bu fiyatlar gerçek piyasa/tedarikçi fiyatı değildir; ürün varsayılanı veya kullanıcı kataloğu olarak kullanılmaz.
- Testteki fiyat/ölçü girdileri deterministik kabul fixture'larıdır. Fire, vergi, kur, levha verimi, CNC, makine standardı veya fiziksel üretim uygunluğu iddiası yoktur. Runtime üretim hesap motoru değiştirilmez.


## DOM-042 — Gardırop/TV özel Part kesim planı freshness doğrulaması

Kaynak test: domain/production/projectSpecialPartFreshness.test.mjs. Kullanıcı akışı: gardırop ve floor-standing TV ünitesi üretiminden seçili özel raflarla JSON v2 kesim planı oluştur; kaydedilmiş planı aynı proje üretim raporuna karşı yeniden doğrula.

- Test, doğrudan Part fixture'ı yerine calculateCabinetProjectProductionWithDiagnostics gerçek proje agregatörünü kullanır. İki özel raf nesting için seçilir; gardırop ve TV dikey bölücüleri seçilmemiş olsa da JSON v2 tam projectPartSnapshot kapsamındadır.
- Değişmeyen proje/Part verisi fresh kalır. Dört özel Part türünün (gardırop rafı, gardırop dikey bölücüsü, TV rafı, TV dikey bölücüsü) her biri için materialId, gerçek thicknessMm veya aileye özgü yerleşim alanı değiştirildiğinde freshness stale olmalıdır.
- Her stale sonuç result ve json alanlarını null tutar; tanı değişen özel Part kimliğini içerir. Böylece seçilmemiş bölücü değişikliği de eski kesim planının sessizce kullanılmasını engeller.
- Runtime üretim/freshness kodu değiştirilmez; mevcut canonical tam proje snapshot sözleşmesi doğrulanır. Snapshot kriptografik imza değildir.
- Frontend entegrasyon sözleşmesi değişmez: yalnızca fresh sonucu export edilebilir; stale/blocked durumda kısmi JSON veya CSV indirme açılmamalı ve tanılar gösterilmelidir. CNC, kesim sırası, makine standardı veya fiziksel üretim onayı sağlanmaz.

## DOM-043 — Özel Part teklif snapshot ve revizyon kaynak izi

- `projectSpecialPartQuoteRevision.test.mjs`, gerçek gardırop + floor-standing TV üretim agregatöründen gelen özel raf/bölücü Part'larını fiyat snapshot ve revizyon dosyası akışına taşır.
- Malzeme fiyat eşleşmesi `materialId + m2 + thicknessMm` anahtarıyla doğrulanır. 18 mm ve 8 mm özel Part grupları ayrı teklif satırları üretir; satır açıklaması malzeme kimliği/kalınlığı, `sourceReference` atölye fiyat kaynağını, `lineSources` ise costLineId → üretim-tüketim satır kimliği eşlemesini korur.
- İki ayrı fiyat listesi sürümüyle oluşturulan teklif snapshot'ları proje JSON v2 `quoteRevisionHistory` alanına ardışık revizyon olarak eklenir; proje dosyasından okunur ve standalone revision-history JSON v1 serializer/parser round-trip sonrasında katalog sürümü, maliyet satırları, fiyat kaynağı ve lineSources alanları karşılaştırılır.
- Exact 8 mm fiyatı eksik olduğunda snapshot `incomplete`, `costSummary: null` ve `snapshot: null` olur; revizyon append engellenir. `lineSources.costLineId` ile maliyet satırı uyuşmazsa append ve JSON serialization blocked/null kalır.
- Sınır: teklif satırları `materialId + kalınlık` bazında gruplanır. `lineSources.sourceId`, tekil Part ID'si değil, doğrulanmış üretim-tüketim özet satırının kimliğidir. Orijinal Part kimlikleri üretim raporu/snapshot katmanında kalır; teklif satırı her Part'ı ayrı fiyatlandırdığı iddiasında değildir. Fiyatlar yalnızca test fixture'ıdır; gerçek tedarikçi fiyatı veya fiziksel üretim onayı değildir.


## DOM-044 — açıklıklı banyo üst paneli net tüketim ve exact kalınlık fiyatı

Kaynak test: domain/production/projectBathroomVanityPanelPricing.test.mjs.

- Test, doğrudan Part fixture'ı yerine calculateCabinetProjectProductionWithDiagnostics gerçek proje agregatörünü kullanır. bathroom-vanity üst paneline 200 × 150 mm dikdörtgen geçiş açıklığı eklenir; test panelin dış alanından açıklık alanını çıkarır ve net hacmi net alan × gerçek panel kalınlığı olarak doğrular.
- calculateProjectMaterialConsumptionSummary, panelGeometry.netFaceAreaMm2 ve netVolumeMm3 değerlerini 8 mm malzeme/kalınlık grubunun panelAreaM2 ve volumeM3 alanlarına taşır. Açıklık geometrisi Part quantity değerini değiştirmez.
- Aynı katalog materialId hem 8 mm üst panelde hem 18 mm diğer gövde panellerinde kullanılır. Fiyatlandırma yalnızca materialId + m2 + exact thicknessMm anahtarıyla iki ayrı satır üretir; 8 mm satırının miktarı açıklık düşülmüş net m² alanıdır.
- 8 mm fiyatı kaldırıldığında mevcut 18 mm fiyatı 8 mm üst paneli karşılamaz. Üretim tüketim fiyatı ve birleşik teklif incomplete, costSummary null döner; kısmi parasal toplam gösterilmez.
- Geçerli panelGeometry, JSON v1/CSV adapter'ı geometriyi kayıpsız taşımadığı için canExport false durumunu korur. Bu test dışa aktarım, nesting, CNC veya fiziksel üretim onayı sağlamaz.
- Fiyatlar yalnızca deterministik test fixture'larıdır; gerçek tedarikçi fiyatı, vergi, kur, fire/yield veya stok varsayımı değildir. Lavabo/armatür standardı ve fiziksel uygunluk atölye/üretici tarafından doğrulanmalıdır.


## DOM-045 — JSON v3 levha kaynağı provenance ve freshness

- projectSheetCutPlanFreshness.test.mjs, JSON v3 planındaki kullanıcı/atölye stockSheetSource.sourceId ve revision metadata'sını doğrulama akışına taşır.
- Part snapshot değişmediğinde freshness sonucu fresh kalır, exact kayıtlı JSON stringini döndürür ve doğrulanmış result.groups[].stockSheetSource alanını korur.
- Part snapshot değiştiğinde (örnekte quantity), sonuç stale; result/json null, tanı kaynak Part ID'sini içerir. Kısmi/eskimiş export açılmaz; orijinal kaydedilmiş JSON v3 metadata'sı değiştirilmez.
- Mevcut runtime davranışı zaten parse edilmiş doğrulanmış planı fresh sonuçta döndürdüğünden değişmedi; test bu sözleşmeyi sabitler. Metadata gerçek tedarikçi/levha doğrulaması değildir.


## DOM-046 — grouped consumption quote Part provenance

- `calculateProjectMaterialConsumptionSummary` her malzeme/kalınlık grubuna katkı veren üretim Part ID'lerini sorted unique `partIds` alanıyla taşır. Bu alan adet/alan/hacim hesabını değiştirmez.
- `calculateProjectPricedConsumptionSummary` fiyatlanmış malzeme ve kenar-bant tüketim satırlarını `linePartSources` içinde cost-line ID → sorted unique Part ID listesiyle eşler. Donanım BOM satırları mobilya kaynaklıdır; Part bağlantısı uydurulmaz.
- `ProjectQuoteSummary.lineSources` üretim tüketim satırlarında isteğe bağlı `sourcePartIds` alanını içerir. `projectQuoteRevision` doğrulaması yeni alanı yalnızca üretim tüketiminde kabul eder, boş/tekrarlı/sırasız ID'leri reddeder.
- Snapshot ve quote revision JSON v1 şeması değişmez. Eski snapshot'larda `sourcePartIds` bulunmaması geriye uyumlu kabul edilir; yeni alan varsa round-trip sırasında korunur.
- Bu kaynak izi hesaplanan tüketim satırının hangi Part kayıtlarından geldiğini gösterir; fiziksel malzeme/atölye doğrulaması değildir.


## DOM-048 — explicit edge-band assignment regression coverage

- `domain/production/projectEdgeBandingAssignments.test.mjs` mevcut project-production doğrulamasını gerçek domain agregatörüyle sınar.
- Geçerli atama yalnızca hedef Part'a `edgeBandingMaterialId` ve açık `edgeBandingUnit` taşır; JSON v1/CSV alanları kayıpsız desteklenmediğinden export blocker korunur.
- Unknown Part, duplicate Part assignment, banded edge olmayan Part, syntax-invalid katalog ID, unsupported unit ve unknown assignment field projeyi blocked yapar. Geçerli atama ile hatalı atama birlikte olduğunda da partial `result` verilmez.
- Bu testler katalogda ID varlığını, bant kalınlığını, rulo/fire payını veya fiziksel üretim güvenliğini doğrulamaz.


## DOM-049 — project edge-band consumption summary acceptance

- `domain/production/projectEdgeBandingConsumption.test.mjs` verifies `calculateProjectEdgeBandingConsumptionSummary` with mixed cabinet/bookshelf/table source IDs. Same catalogue ID + `mm` aggregates cabinet and table Parts; same ID + `m` remains a distinct group.
- `totalLengthMm` is quantity-weighted measured length in millimetres. `totalQuantity` expresses that length in the selected unit: mm rounded to 0.1, or m rounded to 0.0001; it is not Part count. `edgeCount` is quantity-weighted, `partLineCount` counts source Part rows, and sorted `partIds`/`furnitureIds` preserve provenance.
- Legacy Parts without an explicit edge-band ID or unit stay in `edgeBandingId: null, unit: "mm"`; Parts with no banded edges are omitted. Duplicate Part IDs are rejected.
- The test proves summary arithmetic only; it does not verify catalogue existence, band thickness, waste/roll allowance, pricing, CNC, or physical manufacturing.

## DOM-050 — edge-band exact pricing and quote Part provenance round-trip

- domain/production/projectEdgeBandingQuoteRevision.test.mjs uses a real project production report with an explicit edge-band assignment. The same catalogue ID is priced separately in m and mm; only the required m key is applied, with its source reference preserved.
- The priced consumption line maps to sorted source Part IDs. The quote snapshot and revision history v1 JSON serializer/parser round-trip preserve sourcePartIds, cost-line unit, unit price and sourceReference.
- When the only price uses the wrong unit (mm for an m requirement), the quote stays incomplete, lists the available unit and returns no pricing snapshot. No unit conversion, partial total or fallback price is inferred.
- Price values are deterministic test fixtures only; catalogue availability, supplier pricing, waste/roll allowance, CNC and physical manufacturing are not validated.


## DOM-052 — Kenar bandı ataması değişince kesim planı freshness ve export blocker

- Proje JSON v2/v3 cut-plan `projectPartSnapshot` her üretim Part kaydının kanonik JSON snapshot'ını taşır. `edgeBandingMaterialId` ve `edgeBandingUnit` alanları bu snapshot'a dahildir; assignment ID/unit değişimi veya atamanın kaldırılması snapshot farkıdır.
- `validateProjectSheetCutPlanFreshness` aynı edge-band assignment ile fresh döner; assignment ID, `mm`/`m` unit veya assignment presence değiştiğinde `stale`, `result: null`, `json: null` ve kaynak Part ID tanısı döndürür. v3 `stockSheetSource.sourceId/revision` orijinal kayıtta korunur; stale validation kaydedilmiş JSON'u mutate etmez.
- Mevcut `calculateCabinetProjectProductionWithDiagnostics` explicit Part-level edge-band assignment'ı doğrular fakat JSON v1/CSV adapter bu alanları kayıpsız taşımadığı için `canExport: false` ve açık `exportBlockers` verir. `createFreshProjectSheetCutPlanExport` blocker'ı `productionDiagnostics` içinde tutar, kısmi sonuç veya JSON döndürmez.
- Kabul testleri `domain/production/projectSheetCutPlanEdgeBandingFreshness.test.mjs` dosyasında gerçek proje agregatörüyle çalışır; v3 round-trip, unchanged freshness, ID/unit/removal stale ve export fail-closed davranışını doğrular.
- Bu test dilimi runtime geometri veya adapter değiştirmez. Gerçek edge-band katalog/fiyat, rulo/fire payı, makine standardı veya fiziksel üretim doğrulaması sağlamaz.


## 2.17 Per-edge kenar bandı atamaları — DOM-053

- edgeBandingAssignments kayıtlarında edge alanı opsiyoneldir. Alan yoksa mevcut v1 Part-level atama davranışı aynen korunur (edgeBandingMaterialId + edgeBandingUnit); bu değer, aynı Part'taki per-edge override'ların bulunmadığı kenarlar için fallback'tir.
- edge yalnızca top, bottom, left veya right olabilir. Her yön, Part'ın dış kenarında veya açık panelGeometry cutout kenarında gerçekten bantlı olmalıdır; bantlanmayan yön atanamaz.
- Bir Part bir legacy Part-level atama ve birden çok yönsel atama taşıyabilir. Part-level atama tekil kalır; aynı Part+edge yönüne ikinci atama bloklanır. Farklı yönler için ayrı katalog kimliği ve birim geçerlidir.
- Yönsel atamalar `parts[].edgeBandingByEdge` üzerinde `{ edgeBandingId, unit }` olarak korunur. Map yalnızca açık override yönlerini içerir; legacy fallback `edgeBandingMaterialId/edgeBandingUnit` alanlarında korunur. DOM-054 ile tüketim ve fiyat gruplaması dış kenarlarla birlikte aynı yön bayrağına sahip tüm açıklık iç kenarlarını da quantity ağırlıklı toplar; exact katalog kimliği ve `mm`/`m` birimi korunur.
- Legacy edgeBandingAssignments v1 ve mevcut JSON/CSV export adapter yönsel atamaları, `panelGeometry` ile birlikte kayıpsız taşımadığı için export blocker sürer. Domain tüketim/teklif hesabı destekleniyor olsa da adapter kanıtı gelmeden dışa aktarım onaylanmaz.
- Test kapsamı: dört yön ayrı ID/unit, legacy fallback + override, duplicate edge, unknown edge, banded olmayan yön ve mevcut legacy Part-level regresyonları.


## DOM-055 — Per-edge kenar bandı proje JSON uzantısı

- Domain API: `readProjectEdgeBandingAssignmentsFromProjectFile` ve `updateProjectEdgeBandingAssignmentsInProjectFile`; `edgeBandingAssignments` alanını MobilyaCAD proje zarfında okur/yazar, diğer proje alanlarını korur ve kaynak nesneyi mutate etmez.
- JSON v1 yalnızca legacy Part-level `partId/edgeBandingId/unit` atamalarını round-trip yapar. Yönsel `edge` alanı v1'de desteklenmez ve unknown-field blocker ile reddedilir; otomatik migrasyon yapılmaz.
- JSON v2, kararlı `projectId` zorunluluğu ile legacy default atama ve `top/bottom/left/right` override'larını birlikte korur. Atama anahtarı Part+edge (legacy default için Part) olup duplicate kayıtlar blocked/null döner.
- Unknown alan, invalid Part ID/katalog ID/unit/direction, bozuk envelope, unsupported version ve 10000 kayıt sınırı fail-closed doğrulanır. Geometri, Part existence, gerçekten bantlı edge ve sağlanan edge-band catalogue membership kontrolleri `calculateCabinetProjectProductionWithDiagnostics` sorumluluğundadır.
- Kabul testleri v1/v2 JSON round-trip, v1 directional blocker, v2 default+override, empty extension, duplicate/invalid/unknown fields, projectId/version ve input immutability koşullarını kapsar. Frontend proje parser/adapter entegrasyonu ayrı sahiplikte; bu domain API tek başına UI/CSV export blocker'ını kaldırmaz.


## DOM-058 — Directional quote revision project-file persistence

- appendProjectQuoteRevisionToProjectFile and readProjectQuoteRevisionHistoryFromProjectFile support the versioned MobilyaCAD project JSON v2 envelope with a stable projectId; quoteRevisionHistory is a v1 history extension. DOM-058 adds a regression proving per-edge quote line data survives project-object JSON stringify/parse and domain read validation.
- Persisted lines keep direction in the existing description, exact unit (m or mm), quantity, unit price, sourceReference, and lineSources.sourcePartIds. No unit conversion or pricing inference is introduced.
- Legacy project JSON v1 is read as legacy and revision append is blocked. Unsupported history versions and unknown pricing-snapshot fields are blocked with null history/project; no partial data is returned.
- The test is domain-level only. Frontend project parser/import/export integration is not implied, and per-edge direction is still not a structured quote-line field. CNC or physical workshop validation is not provided.


## DOM-059 — Yönsel teklif revizyon satır karşılaştırması

- `compareProjectQuoteRevisions` artık `lineChanges` alanını döndürür; satır kimliği cost-line ID'sine bağlı değildir. Eşleşme yalnızca tam kaynak türü/kimliği, kategori, açıklama (kenar yön etiketi dahil), birim, tarife kimliği ve sıralı kaynak Part ID'leriyle yapılır.
- Aynı eşleşen satırın miktar, birim fiyat, satır toplamı veya `sourceReference` değişirse `changed` olarak iki snapshot'ı birlikte verir. Yön, birim, kaynak kimliği veya Part provenance değişirse eski/yeni satır ayrı `removed`/`added` olarak kalır; mm↔m dönüşümü, fiyat veya kaynak tahmini yapılmaz.
- Her satır snapshot'ı immutable comparison sonucuna dahil edilir. Bozuk history veya farklı para birimleri önceki fail-closed karşılaştırma kapısını kullanır.
- UI entegrasyon sözleşmesi: `lineChanges` yalnızca doğrulanmış quote snapshot'lardan gelen delta listesidir; frontend'in bunu revision paneline bağlaması ayrı frontend sahipliğindedir. Direction hâlâ description text'te; DOM-061 structured field işi ayrı.


## DOM-060 — Quote revision source integrity
- `createProjectQuoteRevision` accepts the additive `sourceIntegrityVersion: 1` input marker for strict source validation; callers creating new revisions should supply it. `appendProjectQuoteRevision` always adds the marker. Quote-history and pricing-snapshot schema versions remain unchanged.
- Marked revisions enforce ordered one-to-one `costLineId` mapping, unique `sourceType/sourceId` identity, source-type/category alignment, and non-empty sorted unique Part provenance for `material` consumption rows (including edge-band lines). Hardware consumption may be furniture-scoped; labor/operation rows require their tariff ID; explicit waste/profit rows keep their source reference.
- Older revision v1 records and direct create calls without the marker retain the previous validation rules for backward compatibility. Unsupported integrity marker versions fail closed.
- Missing/duplicate source mapping or material Part IDs never produce a partial strict revision; quote amounts, currency, source references and exact units are not inferred or converted.
- The domain-only tests cover the strict new path and legacy read compatibility. UI, project-import/export adapter, CNC and physical workshop validation remain separate.



## DOM-061 — Structured quote edge direction

- Cost line `edgeDirection` is an optional enum (`top`, `bottom`, `left`, `right`) for explicit edge-banding material rows. It is carried from the per-edge consumption summary through priced consumption, quote summary, immutable revision snapshots, and JSON history round-trip.
- Direction metadata is validated as a material / production-consumption line and requires non-empty source Part IDs. Unknown direction values and metadata on non-material or non-consumption lines fail closed. No unit conversion or cost changes are implied.
- Revision comparisons use structured direction as identity when present; display description is still retained and compared as a value. Legacy v1 lines without the field remain valid and continue to use their description-based identity, so no migration is required.
- The field is additive in the existing JSON v1 quote-history envelope. Frontend/export integration and physical workshop/CNC verification remain separate.


## DOM-062 — Teklif revizyon karşılaştırması JSON dışa aktarım sözleşmesi

- Yeni `domain/production/projectQuoteRevisionComparisonFile.ts`, yalnızca `compareProjectQuoteRevisions` tarafından hazır olarak dönen karşılaştırmayı sürümlü `mobilyacad-quote-revision-comparison` JSON zarfına serileştirir; parser zarfı ve karşılaştırma alanlarını strict doğrular.
- Satır farkları `added/removed/changed` biçiminde, kategori, açıklama, mikt, exact unit, birim fiyat, satır toplamı, currency, sourceType/sourceId, sourceReference, tariffId, kaynak Part ID'leri ve edgeDirection (varsa) ile korunur. mm↔m dönüşümü veya kur/fiyat tahmini yapılmaz.
- Genel toplam farkı revizyon toplamlarıyla; kategori farkları satır değişimlerinin kategori bazlı toplamıyla; tüm kategori delta'ları genel delta ile tutarlı olmalıdır. Satır toplamı quantity × unitPriceMinor hesaplamasıyla doğrulanır.
- Bilinmeyen alan/sürüm, bozuk JSON, tutarsız toplam, eksik satır uçları, geçersiz metadata veya blocked karşılaştırma export/parse için fail-closed: `json/file/comparison=null`.
- Otomatik kabul: round-trip, TRY/currency, kaynak Part/tarife/edgeDirection, mm ve m'yi ayrı satır farkı olarak koruma, bozuk totals, unsupported fields/version ve blocked input. UI adapter ve gerçek dosya indirme entegrasyonu bu domain sözleşmesinin dışında.


### DOM-062 QA düzeltme notu
- İlk QA #44632666298, comparison line snapshot'larında optional `sourceReference`, `tariffId`, `sourcePartIds` ve `edgeDirection` alanlarının zorunlu sanılması nedeniyle dört export testini düşürdü. Satır doğrulaması optional alanları kabul ederken yalnızca temel satır alanlarını zorunlu kılacak şekilde ayrıldı.
- Delta regresyon fixture'ı kategori farkları toplamını genel farkla eşit tutup satır/kategori tutarsızlığını doğrudan sınar. Testler zayıflatılmadı; export fail-closed kalır.


### DOM-062 final QA (20 Kasım 2026)
- Implementation `c5491e4` and optional-field correction `e4dcc985` verified by [CI #44632874056](https://github.com/Taylan789/MobilyaCAD/actions/runs/44632874056), [QA #44632874051](https://github.com/Taylan789/MobilyaCAD/actions/runs/44632874051), [Pages #44632874042](https://github.com/Taylan789/MobilyaCAD/actions/runs/44632874042).
- Final QA: 124/124 frontend tests and 451/451 domain tests, strict domain TypeScript, lint, production build and production dependency audit (0 vulnerabilities) passed. Initial four export tests failed because optional source metadata was incorrectly required; allowed/required validation was separated and the corrected SHA passed.


## DOM-063 — Teklif revizyon karşılaştırması CSV v1

- `domain/production/projectQuoteRevisionComparisonCsv.ts` sabit kolon sıralı CSV v1 serializer/parser sağlar. Proje/revizyon/para birimi/toplam metadata, genel toplam satırı, altı kategori delta satırı ve satır farkları ayrı rowType değerleriyle taşınır; metadata tüm satırlarda aynı karşılaştırmaya bağlıdır.
- Satır farkları added/removed/changed için from/to alanlarıyla açıklama, quantity, exact unit, unitPriceMinor, lineTotalMinor, currency, sourceReference, sourceType/sourceId, tariffId, sorted sourcePartIds ve edgeDirection (varsa) saklar. mm↔m dönüşümü veya fiyat/kur tahmini yapılmaz.
- Bütün hücreler çift tırnaklanır, iç tırnaklar ikiye katlanır, CRLF ve UTF-8 BOM kullanılır. Parser sabit header/version, satır sırası, metadata tutarlılığı, kategori tamlığı ve mevcut strict JSON domain validation kapısını kullanır; 5 MB ve 10.000 satır fark sınırı vardır.
- Round-trip, Türkçe metin, comma/quote/multiline, mm/m, optional metadata, empty comparison, malformed quoting, unknown header ve inconsistent delta testleri. Final QA 124/124 frontend + 457/457 domain; strict TS/lint/build/audit geçti (0 production vulnerability).
- UI download adapter ve gerçek dosya indirme entegrasyonu ayrı frontend sahipliğinde; CNC veya fiziksel atölye doğrulaması bu sözleşmeye dahil değildir.



## DOM-064 — Explicit waste/profit adjustment provenance in project quote history

- Quote adjustments remain explicit cost lines in the existing `waste` or `profit` category. Quantity, unit, unit price, currency and a non-empty user-supplied source reference are required; percentage-based defaults or inferred pricing are not added.
- Each revision snapshot keeps the generated cost-line ID and the `quote-adjustment` source type with the adjustment's original line ID as `sourceId`; the cost line retains its exact `sourceReference`. Strict revision validation rejects adjustment categories outside waste/profit, duplicate source identities, missing references and partial totals.
- JSON v2 project-history append/read must preserve both adjustment categories, their source IDs/references, units, prices, line totals and reconciled category/grand totals. This is domain persistence only; frontend import/export adapters and physical workshop/CNC verification are separate.


## DOM-065 — Revision-comparison adjustment-line provenance

- Quote comparison JSON v1 and CSV v1 round-trip added, removed, and changed `quote-adjustment` lines for both `waste` and `profit`, retaining the exact source ID/reference, quantity, unit, unit price, line total and currency on each side.
- Comparison validation reconciles line deltas to the waste/profit category delta and category deltas to the grand-total delta. The tests also verify the revision comparator emits all six adjustment change shapes; JSON/CSV use the same strict validation gate and reject partial results.
- No inferred waste percentage, profit rate, currency conversion, or unit conversion is introduced. This is a domain serialization contract; frontend download wiring and physical workshop/CNC validation remain separate.
- DOM-065 verification: [test commit 58cd6aa](https://github.com/Taylan789/MobilyaCAD/commit/58cd6aa1588341a9a9df124c6dd81627c93e8b90), CI [#44661291150](https://github.com/Taylan789/MobilyaCAD/actions/runs/44661291150), QA [#44661291069](https://github.com/Taylan789/MobilyaCAD/actions/runs/44661291069), Pages [#44661291112](https://github.com/Taylan789/MobilyaCAD/actions/runs/44661291112) successful; 459/459 domain tests.


## 8. Malzeme tüketim özeti JSON v1

Kaynak: `domain/production/projectMaterialSummaryFile.ts`.

- `serializeProjectMaterialConsumptionSummaryFile` ve `parseProjectMaterialConsumptionSummaryFile`, hesaplanmış malzeme gruplarını `mobilyacad-material-consumption-summary` JSON v1 zarfında taşır.
- Birimler açık ve sabittir: panel kalınlığı mm, net alan m², net hacim m³, kenar bant uzunluğu mm. Material ID (varsa), kalınlık, grup Part kimlikleri, Part satır sayısı, quantity, alan/hacim ve yönsel bant alt toplamları korunur.
- Parser/serializer unknown key, unsupported schema/unit, duplicate grup/Part ID, sırasız kimlik, Part sayısı/adet tutarsızlığı, alan-kalınlık-hacim uyuşmazlığı veya bant uzunluğu/edgeCount tutarsızlığında fail-closed çalışır; kısmi JSON üretmez. JSON 5 MB, grup 1.000 ve Part ID toplamı 10.000 ile sınırlandırılır.
- Boş özet ve katalog kimliği olmayan legacy material groups geçerlidir. Bu dosya yalnızca net tüketimi taşır; fire, levha verimi, fiyat, kerf, CNC veya atölye standardı eklemez.
- Kabul: gerçek domain hesap çıktısı JSON round-trip; boş/legacy; invalid totals, unknown fields, duplicate IDs ve oversized input otomatik testlerle kapsanır. Frontend indirme entegrasyonu ayrıca yapılmalıdır.

\n## DOM-070C phase 2 — Birleşik teklif içinde rulo fiyatlama modu

`calculateProjectQuoteSummary(..., quoteAdjustments, options)` altıncı parametre olarak açık fiyatlama modu kabul eder. Varsayılan `length` mevcut davranışı korur. `roll` modunda malzeme fiyat tablosu kenar bandı uzunluk fiyatı gerektirmez; rulo ölçü tanımları ve `rulo` birimli fiyat tablosu üretim rapundaki aynı Part tüketiminden türetilen planı hesaplar. Rulo satın alım satırları metre/mm satırlarının yerine geçer; katalog kimliği, rulo ölçüsü, satın alınan uzunluk, Part/mobilya kaynakları ve plan/fiyat referansları metadata olarak korunur. Eksik ölçü/fiyat veya para birimi uyuşmazlığı kısmi toplamı kapatır.

DOM-070C phase 3 — Snapshot/revision JSON v2 round-trip (Actions verified)

`createProjectQuotePricingSnapshot` açık `edgeBandingPricingMode`, `edgeBandingRollSpecs` ve `edgeBandingRollPriceTable` seçeneklerini kabul eder; aynı üretim raporundan hesaplanan rulo satın alım satırları ve kaynak metadata immutable fiyat snapshot'ına taşınır. Strict revision validator `rulo` birimini yalnızca edge-banding kaynaklı material satırlarında kabul eder; roll count, quantity, roll length, purchased length, sorted unique Part/furniture ID'leri ve opsiyonel plan/fiyat referanslarını doğrular. JSON v2 project-file append/read round-trip bu metadata'yı kayıpsız korur. Kod SHA `023156bb`; CI #44738166332, QA #44738166417 (502/502), Pages #44738166308 başarılı.

**Sınır:** Roll specs ve fiyat girdileri proje JSON v2'de ayrı, düzenlenebilir girişler olarak henüz saklanmaz; DOM-071 bunu strict validation ve legacy-safe persistence ile ele alır. Revision comparison roll provenance (DOM-072) sonraki iştir. UI/frontend, adapter ve fiziksel CNC üretim doğrulaması bu domain diliminde yapılmamıştır.

## DOM-071 — Editable roll inputs in project JSON v2

The domain-only project-file extension `edgeBandingRollPricing` schema v1 stores `rollSpecs` and `rollPriceTable` independently. Roll specs retain catalog ID, explicit roll length (0.1 mm precision), fixed waste allowance (0.1 mm precision; omitted means zero), and optional source reference. Price rows retain catalog ID, `rulo` unit, non-negative safe-integer price in minor currency units, uppercase three-letter currency code, and optional source reference.

Each table is limited to 1,000 rows, rejects duplicate catalog IDs and unknown fields, and is canonicalized by catalog ID. Price-only inputs can be saved for later configuration; quote calculation still rejects missing or unused data. Empty inputs remove the extension. The writer is immutable and refuses to replace an invalid saved extension.

Project JSON v1 remains legacy/read-only for this extension; an extension on v1 is blocked rather than silently discarded. v2 requires a stable projectId. This stores user inputs only: no prices, roll lengths, waste rates, currency conversion, yield, CNC standard, or workshop approval is inferred. Frontend controls/download wiring remain UI-owned.

## Structured material identity conflict provenance

The diagnostic report adds the optional `blockedFurniture[].materialIdentityConflict` field for `invalid-material` identity-name conflicts. It carries the catalogue `materialId` and a deterministic `sources` list of every material-bearing Part in that conflicting ID group, including `furnitureId`, `partId`, and the original `materialLabel`. Sources are sorted by furniture ID then Part ID. Every blocked contributor receives the same complete provenance; legacy diagnostic `message`, ordering, atomic blocking, and strict aggregator behavior remain unchanged. Other diagnostic codes omit this field.


## DOM-113 — Structured material conflict provenance through cut-plan export diagnostics

- The cut-plan export gate preserves the optional `materialIdentityConflict` metadata on blocked `invalid-material` diagnostics, alongside the legacy source, furniture ID, family, code and message fields.
- Metadata is accepted only when the catalog ID and source identifiers/labels are non-empty, sources are sorted and unique by furniture ID then Part ID, normalized labels genuinely conflict, and the blocked diagnostic's furniture ID is present in the source set. The source furniture set must be covered by diagnostics carrying the same conflict metadata; mismatched or incomplete provenance blocks the export gate.
- Invalid metadata is fail-closed: the export report is blocked with `result=null` and `json=null`. No schema or CNC output is changed. Frontend diagnostic presentation remains UI-owned and may consume the additive optional field; it must continue to honor blocked exports and preserve the legacy message.

## DOM-114 — Nesting-batch blocked diagnostic provenance

- When the source project-production report is blocked, the nesting-batch report keeps the existing human-readable `diagnostics` and adds `productionDiagnostics` only when the shared production-diagnostic parser returns validated records.
- The additive structured diagnostics preserve source, furniture/family/code/message, and validated material-conflict catalog/source provenance. They are ordered exactly as the source report.
- Any malformed or incomplete conflict source coverage/order fails closed: no structured diagnostics are emitted and the nesting batch remains blocked with a diagnostic message. Batch result remains null; no partial layouts are produced.


## DOM-115 — Blocked material-conflict reconciliation across consumers

- For a mixed-family production report blocked by conflicting labels for one catalogue ID, the structured conflict source set must match the Part IDs and furniture IDs surfaced by material-consumption summaries from each isolated, valid source furniture report.
- The same conflict source IDs must be present in a validated full Part snapshot built from those isolated results. This is test evidence for provenance completeness only; isolated results must not be merged into a valid production project.
- The blocked nesting-batch report must retain validated source diagnostics while keeping `result: null` and omitting `projectPartSnapshot`. It must not construct a misleading complete project snapshot from partial/isolated source data.
- Regression coverage also verifies distinct conflicting labels and input immutability. No material totals are emitted for the blocked combined project and no partial nesting layout is allowed.
- VERIFIED by test commit [d04b156](https://github.com/Taylan789/MobilyaCAD/commit/d04b156fdb49ff742659194cda3938df4c607fa1): exact-SHA CI [#45056168193](https://github.com/Taylan789/MobilyaCAD/actions/runs/45056168193), QA [#45056168306](https://github.com/Taylan789/MobilyaCAD/actions/runs/45056168306) and Pages [#45056168182](https://github.com/Taylan789/MobilyaCAD/actions/runs/45056168182) succeeded (165 frontend + 641 domain tests; strict TS, lint 32 warnings/0 errors, build and audit 0 vulnerabilities).
- Previous QA [#45051528277](https://github.com/Taylan789/MobilyaCAD/actions/runs/45051528277) found only an assertion-message mismatch (640 domain tests passed, one assertion failed); the test regex now matches the existing production diagnostic.
- QA [#45055923801](https://github.com/Taylan789/MobilyaCAD/actions/runs/45055923801) next found duplicate source IDs only because the test flattened identical full source sets repeated across furniture diagnostics; the corrected assertion checks the unique set plus complete coverage in each diagnostic. Exact-SHA rerun is pending.
- Previous QA [#45051528277](https://github.com/Taylan789/MobilyaCAD/actions/runs/45051528277) found only an assertion-message mismatch (640 domain tests passed, one assertion failed); the test regex now matches the existing production diagnostic. Reverification on the correction SHA is pending.

## DOM-118 — Levha tanımı ve grup tanılarının deterministik sırası

- Batch üretiminde levha tanımı listesi (stockSheets) sırası, hazır batch içeriğini veya grup sırasını değiştirmez. Batch grup sırası seçili proje Part'larının ilk kaynak sırasını korur.
- Eksik/invalid grup ve kullanılmayan levha tanımı tanıları katalog materialId ve normalize edilmiş 0.1 mm kalınlık (sayısal) sırasıyla üretilir. Tanı sırası proje Part veya levha tanımı giriş sırasından bağımsızdır.
- Yinelenen normalize malzeme/kalınlık tanımları fail-closed olarak blocked kalır; kullanılmayan tanımlar açık tanı üretir ve sessizce yok olmaz.
- Bu slice levha seçimini/ölçülerini değiştirmez, nesting algoritmasını optimize etmez, fire/yield veya CNC üretim onayı sağlamaz.

## DOM-122 — Combined quote cross-consumer reconciliation

The combined quote must reconcile the ready priced-consumption summary, labor/operation tariff summary, and explicit waste/profit adjustments before it exposes monetary totals. A regression fixture independently derives panel area from Part dimensions and quantities, hardware quantity from the supplied BOM rows, and top-edge banding length from the source Part; it then independently computes minor-unit line totals using the documented six-decimal quantity scale and half-up rounding. Component rows and combined quote rows are compared for category, quantity, unit, price, currency, source reference and total. Category/grand totals and line-source mappings must reconcile, and no partial monetary output is accepted.

This is test evidence only; it does not add pricing defaults, unit conversions, taxes, waste rates, profit percentages, hardware-to-Part links, CNC operations or workshop assumptions. The test is domain/production/projectQuoteSummary.test.mjs (DOM-122).

Verification for DOM-122: code/test commit [467627bd](https://github.com/Taylan789/MobilyaCAD/commit/467627bd1ca85e5d70ed21c451a6cecfbd1633ce); exact-SHA CI [#45097364302](https://github.com/Taylan789/MobilyaCAD/actions/runs/45097364302), QA [#45097364273](https://github.com/Taylan789/MobilyaCAD/actions/runs/45097364273), and Pages [#45097364279](https://github.com/Taylan789/MobilyaCAD/actions/runs/45097364279) succeeded. QA recorded 175 frontend + 651 domain tests, 0 failures, strict shared-domain TypeScript, lint 32 warnings/0 errors, production build and audit 0 vulnerabilities. Test site: https://taylan789.github.io/MobilyaCAD/.


## DOM-123 — Priced hardware BOM source mapping

A ready `calculateProjectPricedConsumptionSummary` result exposes `lineHardwareSources` as a separate, furniture-scoped mapping for each priced hardware cost line. Each mapping uses the exact hardware cost-line `costLineId`, hardware catalogue `hardwareId`, original `unit`, sorted unique `furnitureIds`, and optional sorted unique BOM `sourceReferences`. BOM references are kept distinct from the hardware price-list `sourceReference`, which remains on the corresponding cost-summary line. Hardware mappings intentionally do not contain `sourcePartIds`: no hardware-to-panel-Part relationship is inferred. Empty, blocked, and incomplete summaries expose no partial hardware-source mapping. DOM-124 will carry this mapping into quote line sources; snapshot/JSON/CSV validation remains a separate compatibility slice.


## DOM-124 — Hardware BOM provenance in combined quote line sources
A ready `calculateProjectQuoteSummary` maps each priced hardware consumption cost line to the same `hardwareId`, original BOM unit, sorted unique furniture IDs and optional sorted unique BOM source references from `lineHardwareSources`. The additive quote source fields are `hardwareId`, `hardwareUnit`, `hardwareFurnitureIds` and `hardwareSourceReferences`; `sourceId` remains the priced-consumption cost-line ID and `costLineId` is the combined quote line ID. The cost line's `sourceReference` remains the hardware price-list reference and is separate from BOM source references. Hardware mappings do not carry `sourcePartIds`.
The quote refuses to expose ready source mappings if a priced hardware line lacks exactly one source map. DOM-124 exact-SHA verification: commit [2621c51c](https://github.com/Taylan789/MobilyaCAD/commit/2621c51cfc507627f5b5b929f7a71e0995d38449), CI [#45111962178](https://github.com/Taylan789/MobilyaCAD/actions/runs/45111962178), QA [#45111961982](https://github.com/Taylan789/MobilyaCAD/actions/runs/45111961982), Pages [#45111961983](https://github.com/Taylan789/MobilyaCAD/actions/runs/45111961983) passed. DOM-125 adds strict optional hardware metadata validation and JSON/CSV v1 round-trip compatibility while preserving legacy snapshots; code [6025de0](https://github.com/Taylan789/MobilyaCAD/commit/6025de0a9e5612ff7ac67deab45a6df10a94b456), assertion fix [332299f](https://github.com/Taylan789/MobilyaCAD/commit/332299fbb852d690031d376fe82a9f390436c55e), CI [#45118738218](https://github.com/Taylan789/MobilyaCAD/actions/runs/45118738218), QA [#45118738120](https://github.com/Taylan789/MobilyaCAD/actions/runs/45118738120) and Pages [#45118738144](https://github.com/Taylan789/MobilyaCAD/actions/runs/45118738144) all passed. Test site: https://taylan789.github.io/MobilyaCAD/.


## DOM-125 — Hardware BOM provenance persistence

Quote-summary JSON v1 now accepts the additive fields `hardwareId`, `hardwareUnit`, `hardwareFurnitureIds` and optional `hardwareSourceReferences` only on production-consumption hardware cost lines. Hardware ID/unit/furniture provenance is required as a complete set; furniture IDs and BOM source references must be sorted, unique and bounded. Partial or misplaced metadata fails closed, and no hardware-to-Part relationship is fabricated.

Quote-summary CSV v1 writes the four fields as additive trailing columns. The parser accepts both the new strict header and the prior v1 header: legacy rows are normalized with blank metadata fields, so existing snapshots remain readable and do not gain invented provenance. Both formats recompute cost totals through the same JSON validator. Exact-SHA verification: feature commit [6025de0](https://github.com/Taylan789/MobilyaCAD/commit/6025de0a9e5612ff7ac67deab45a6df10a94b456), test correction [332299f](https://github.com/Taylan789/MobilyaCAD/commit/332299fbb852d690031d376fe82a9f390436c55e), CI #45118738218, QA #45118738120 and Pages #45118738144 all succeeded; the test site is https://taylan789.github.io/MobilyaCAD/.


## Quote revision hardware BOM provenance (DOM-126a, verified)

- Revision snapshot source validation accepts additive hardware BOM fields hardwareId, hardwareUnit, hardwareFurnitureIds and optional hardwareSourceReferences only on production-consumption hardware cost lines.
- Identity, unit and sorted unique furniture IDs are all-or-nothing; hardware unit matches the cost-line unit. Optional BOM references are sorted, unique and bounded. Hardware price-list sourceReference remains distinct from BOM provenance.
- Legacy revision snapshots without these optional fields remain valid; no hardware-to-Part IDs are fabricated. Regression coverage preserves provenance through standalone history JSON and project-v2 embedded history and rejects partial/misplaced metadata.
- Verified code/test [53c72cbd](https://github.com/Taylan789/MobilyaCAD/commit/53c72cbdf8e04c9df46d2ab13b7d499fe7fae5b4); CI [#45132439080](https://github.com/Taylan789/MobilyaCAD/actions/runs/45132439080), QA [#45132439155](https://github.com/Taylan789/MobilyaCAD/actions/runs/45132439155) and Pages [#45132439031](https://github.com/Taylan789/MobilyaCAD/actions/runs/45132439031) all succeeded. Comparison projection and comparison JSON/CSV remain DOM-126b.


## DOM-126b — Hardware BOM provenance in revision comparison value (verified)
- Revision comparison line snapshots preserve the hardware BOM `hardwareId`, original `hardwareUnit`, sorted `hardwareFurnitureIds` and `hardwareSourceReferences` as additive fields. BOM source-reference changes are compared as line-value changes; stable hardware line identity is retained and category/grand-total money deltas remain zero when only BOM provenance changes. BOM source references are not price-list `sourceReference` values; hardware furniture IDs do not imply panel Part links.
- Regression uses two real quote revisions from the same production/pricing fixture, changes only the hardware BOM source references, and asserts one `changed` line with unchanged hardware category/grand total.
- Verified commit/test [ec937609](https://github.com/Taylan789/MobilyaCAD/commit/ec9376091721bee90605caf292b5e88af3f2748d), CI [#45144318230](https://github.com/Taylan789/MobilyaCAD/actions/runs/45144318230), QA [#45144317923](https://github.com/Taylan789/MobilyaCAD/actions/runs/45144317923) and Pages [#45144317913](https://github.com/Taylan789/MobilyaCAD/actions/runs/45144317913) all successful. Test site: https://taylan789.github.io/MobilyaCAD/.
- Comparison JSON/CSV still omit hardware BOM fields; their versioned adapters are separate DOM-126c/d. No frontend or machine-specific output was added.


## DOM-126c — Hardware BOM provenance in revision-comparison JSON v3

- Comparison JSON export stays at v2 when no hardware BOM metadata is present, preserving existing cross-format consumers. When hardware BOM fields are present, the serializer emits v3; v1 and v2 readers remain supported.
- JSON v3 accepts both existing catalog resource identity and the hardware-only fields `hardwareId`, `hardwareUnit`, `hardwareFurnitureIds`, and optional `hardwareSourceReferences`. Identity, unit and furniture IDs are all-or-nothing; unit must equal the cost-line unit; identifier arrays must be sorted, unique and bounded. BOM fields are only valid on `hardware` / `production-consumption` lines.
- Partial, misplaced, mismatched-unit, empty/unsorted metadata and BOM fields in legacy v1/v2 envelopes are rejected atomically with no partial file/comparison. BOM furniture references do not infer Part IDs; hardware `sourcePartIds` remains absent unless separately supplied by a validated source.
- Acceptance is covered by JSON v3 round-trip and fail-closed regression tests, while legacy JSON v1/v2 fixtures remain valid. Exact-SHA CI [#45148425243], QA [#45148425227] and Pages [#45148425478] succeeded (178 frontend + 664 domain tests; strict TS, production build, lint 32 warnings/0 errors, audit 0); test site: https://taylan789.github.io/MobilyaCAD/. CSV v4 hardware fields are a separate DOM-126d slice.


## DOM-126d — Quote revision comparison CSV v4 hardware BOM provenance
- CSV v4 appends paired `hardwareId`, `hardwareUnit`, `hardwareFurnitureIds` and optional `hardwareSourceReferences` fields for each comparison side; v3 resource/catalog columns are preserved.
- Exact-header parser supports v1/v2/v3/v4. Hardware BOM data round-trips through CSV v4 and validated JSON v3; partial and unsorted BOM metadata is rejected atomically. CSV v3 resource identity remains readable.
- BOM furniture IDs are provenance only: this does not create panel Part links, drilling coordinates, CNC operations, or machine-specific output. Frontend export integration remains separately owned.
- Verification: CI run 45157106818 success; QA run 45157106928 success (184 unit tests + 666 shared-domain tests; type-check, lint, build, dependency audit); Pages deployment run 45157106790 success. Published test site: https://taylan789.github.io/MobilyaCAD/.


## DOM-127a — Explicit hardware BOM-to-Part traceability

- A user-supplied project `hardwareItems` row may include optional `sourcePartIds`. It must be a non-empty, sorted, unique list of exact generated Part IDs (maximum 10,000 IDs).
- Every referenced Part must exist in the same production project and belong to the hardware row's `furnitureId`. Unknown IDs, cross-furniture IDs, malformed, duplicate or unsorted lists block the project atomically; partial production results are not returned.
- Omitted `sourcePartIds` means the BOM row has no Part-level link. The engine does not infer links from names, hardware catalog IDs, BOM references, dimensions or furniture IDs.
- Hardware consumption summaries expose a sorted union of explicit Part IDs for each hardware identity/unit group. This is traceability only: the aggregate summary does not allocate each hardware row's quantity to individual Parts. Preserve the original BOM rows for that finer allocation.
- Quote source snapshots and revision JSON/CSV already carry the generic `sourcePartIds` field; the explicit mapping is passed through those existing contracts. Physical assembly suitability remains operator-verified.


## Hardware BOM satır traceability — DOM-127b

Kaynak: `domain/production/projectMaterialSummary.ts`, `calculateProjectHardwareBomTrace(projectProduction)`.

- Her kullanıcı BOM satırı ayrı `bomRowId`, mobilya/hardware kimliği, açıklama, özgün `bomQuantity`, birim ve isteğe bağlı kaynak referansıyla; kaynak satır sırası korunarak döndürülür.
- Yalnızca kullanıcı tarafından açıkça verilen `sourcePartIds` bağları sunulur. Bağlı Part snapshot'ları Part kimliği, adı, kendi üretim quantity değeri, malzeme/katalog kimliği ve mm ölçülerini içerir. Part quantity, donanım BOM miktarının o parçaya dağıtıldığı anlamına gelmez.
- Satır kimliği, quantity, unit, katalog/hardware kimliği, aynı mobilya kapsamı, Part ID varlığı ve Part ölçü/adet doğrulamaları mevcut domain kontrolleriyle fail-closed uygulanır. Eksik bağlantı tahmin edilmez.
- `calculateProjectHardwareConsumptionSummary` gruplu costing kaynağı olarak değişmeden kalır; bu API maliyet toplamlarını veya birim dönüşümlerini değiştirmez.
- Frontend/export entegrasyonu henüz yapılmamıştır. JSON/CSV export hardwareItems alanını kayıpsız desteklemeden dışa aktarım blokajı korunmalıdır. CNC, bağlantı/kurulum, Part başına hardware miktar dağıtımı veya fiziksel üretim standardı hesaplanmaz.


## DOM-128 — Hardware identity in quote revision comparison

Hardware comparison line identity now includes the hardware catalog ID, original hardware unit, sorted furniture scope and explicit source Part IDs. A change in any of these identity fields is represented as separate removed/added lines, not a single changed line that could obscure the source mapping. BOM source references remain value-only: reference changes can still appear as one changed line when the hardware identity and source scope are unchanged. Comparison JSON and CSV validators enforce the same changed-line identity boundary; hardware units must still equal the cost line unit. This is quote/revision provenance only and does not claim per-Part hardware quantity allocation or machine-ready output.


## DOM-131 — Immutable quote revision source-map audit

`calculateProjectQuoteRevisionSourceMapAudit(historyValue)` accepts a project quote revision history and validates the complete history before producing an audit. The result is revision-ordered and deeply immutable. Each revision reports source-map lines and aggregate counts for cost/source rows, explicit Part links, unique Part IDs, resource identities, hardware BOM references/furniture scope, labor-operation mappings, adjustment mappings, price-reference rows, source types and cost categories.

- Ready histories return the full audit; a valid empty history returns an empty audit with zero counts.
- Invalid history returns `status: blocked`, `audit: null`, and diagnostics—no partial revision is emitted.
- The audit copies only validated source metadata. It does not infer missing Part links, normalize hardware quantities, calculate costs, or add any JSON/CSV persistence schema.
- Cost-line `sourceReference` remains separate from hardware BOM `hardwareSourceReferences` and edge-band plan/price references. Legacy revisions with no `sourceIntegrityVersion` remain visible as `null`; no strict source integrity is retroactively claimed.
- Acceptance: two-revision mixed-source fixture, exact metadata separation, count reconciliation, deterministic output, deep-freeze and input-immutability; empty and invalid histories fail safely.


## DOM-132 — Legacy source identity duplicate audit

Quote source identity is the pair (sourceType, sourceId) within one revision. The immutable source-map audit now surfaces repeated identity groups without changing or rejecting a valid legacy revision: counts.duplicateSourceIdentityCount counts repeated groups, counts.duplicateSourceIdentityLineReferenceCount counts every cost-line reference participating in those groups, and duplicateSourceIdentities provides the exact identity and sorted costLineIds. Group order is deterministic by source type and source ID; line references are sorted lexically, so the report remains stable when source lines are reordered. Duplicate groups are revision-scoped; totals sum per-revision groups and participating references. Strict sourceIntegrityVersion: 1 history continues to reject repeated source identities, while legacy histories remain readable and audit-ready. This is diagnostic-only and does not infer or repair source mappings, alter cost totals, or persist a new export schema.


## DOM-133 — Provenance-only quote revision comparison

`compareProjectQuoteRevisionSourceMaps(history, fromRevisionId, toRevisionId)` compares validated quote source maps without mixing price arithmetic into the result. It matches lines by validated `costLineId` and reports only added, removed or changed source metadata; unchanged lines are counted but omitted from the change list. Output is deterministic by cost-line ID and deeply immutable.

- Provenance fields include source identity/type/reference, tariff, Part links, resource identity/unit, edge direction, roll-plan and price references, hardware identity/scope and hardware BOM references.
- Cost, quantity, unit-price, line-total, category/unit/currency changes are not included in this API; monetary/category deltas remain in `compareProjectQuoteRevisions`.
- Different source metadata on a stable cost-line ID is a `changed` provenance row. New/removed cost-line IDs are `added`/`removed` rows. No source mapping is inferred.
- Acceptance: source-only change with zero monetary delta; added/removed/unchanged reconciliation; stable order when source and cost rows are reordered together; immutable result and input; invalid/missing revision fail closed.
- This is a domain API only. No frontend, comparison JSON/CSV schema, adapter, CNC output or machine standard is changed.


## DOM-134 — Three-revision source-map audit reconciliation

The source-map audit is checked across three consecutive quote revisions with repeated legacy (sourceType, sourceId) identities. Duplicate groups remain revision-local and ordered by source type/identity; each group's cost-line IDs are lexically sorted. Additive project counts reconcile with the sum of revision counts, while unique Part, hardware-furniture and BOM-reference identities are deduplicated across the full project history rather than added per revision.

- Acceptance: three valid revisions with two duplicate identity groups each; exact revision-local group/reference counts; project additive totals and unique-ID totals reconcile; reversing paired cost/source rows leaves the audit summary stable; input remains unchanged and duplicate-group arrays are immutable.
- Test-only contract guard for the existing audit API; no schema, export, monetary calculation, CNC output or machine standard is changed.


## DOM-135 — Explicit legacy/strict source-integrity marker disclosure

Source-map revision comparisons now expose revision-level `fromSourceIntegrityVersion` and `toSourceIntegrityVersion` values from the validated source-map audit. A value of `1` means the strict source-integrity marker is present; `null` explicitly means the legacy revision has no marker. The comparison does not infer strict integrity from a well-formed legacy revision, does not rewrite history, and does not treat marker presence as a line-provenance delta. Strict v1 validation rules are unchanged.

- Acceptance: a legacy → strict v1 → legacy chain reports `null / 1 / null`; both comparisons retain unchanged line counts and zero provenance changes; history is immutable and valid.
- Additive domain comparison contract only. No project/revision schema, export adapter, frontend, CNC output or machine standard is changed.


## DOM-136 — Project strict/legacy source-integrity coverage audit

- API: `calculateProjectQuoteRevisionSourceIntegrityAudit(historyValue)`, built from the validated immutable source-map audit snapshots.
- Returns project-wide `revisionCount`, `strictRevisionCount` (marker `1`), `legacyRevisionCount` (missing marker represented as `null`) and an ordered per-revision marker snapshot.
- Acceptance: per-revision markers are preserved; strict + legacy counts reconcile to `revisionCount`; empty histories remain `empty`; invalid histories or unsupported markers return `blocked` with no partial audit; input and output are immutable.
- This audit does not upgrade legacy records, infer integrity, or alter quote arithmetic/export formats.


## DOM-137 — Project-file append/read source-integrity reconciliation

The project JSON v2 quote-history wrapper is tested as an end-to-end consumer of the strict/legacy source-integrity audit. A pre-existing legacy revision without `sourceIntegrityVersion` remains unchanged when strict v1 revisions are appended; readback and audit must agree on ordered markers and counts. Repeated appends preserve revision numbering/previous links and the original project snapshots.
- Acceptance: legacy → strict → strict readback reports `[null, 1, 1]`, `legacyRevisionCount = 1`, `strictRevisionCount = 2`, and `revisionCount = 3`; both prior project snapshots are immutable.
- Domain integration regression only; no frontend, export adapter, machine/CNC output or pricing arithmetic changes.


## DOM-139 — Explicit stock-sheet purchase cost summary

`calculateProjectSheetNestingStockCostSummary` accepts a raw project cut-plan area-summary request and a `sheetPrices` list. It revalidates the area request before calculating costs. Each price definition identifies one stable material/thickness `groupId`, matching `materialId` and normalized `thicknessMm`, an explicit non-negative safe-integer `pricePerSheetMinor`, a three-letter uppercase `currencyCode`, and an optional `sourceReference`.

- Every validated nesting group requires exactly one price definition; duplicate, unused, missing, mismatched or malformed prices block the entire result.
- Currency is homogeneous across the project summary. Per-group and project totals use safe minor-unit arithmetic and block overflow; partial costs are never returned.
- Group results preserve source Part IDs and validated sheet counts. Output is deterministic and deeply immutable; input remains unchanged.
- Empty plans return zero totals. This purchase-cost summary is separate from net-area material consumption and is not automatically added to quote totals, preventing double counting.
- Supplier prices, waste/yield, machine/CNC standards or production-ready output are not inferred.


## DOM-140 — Explicit material-cost basis selection

`calculateProjectMaterialCostBasisSummary` is a version-1, fail-closed selection contract. Request fields are exactly `schemaVersion`, `basis` (`net-consumption` or `stock-sheet-purchase`) and `sourceReport`. It intentionally accepts only the selected report; it does not require the alternate source or add the two costs together.
- Net-consumption basis extracts only the material category from a complete, homogeneous-currency `ProjectCostSummary`; all six category totals, line totals and grand total must reconcile, and the report must be fully priced.
- Stock-sheet-purchase basis extracts only validated group purchase totals from the stock-cost summary. Group currency, sheet count × explicit price, source Part IDs, and group/project totals are reconciled.
- Empty selected source returns zero; incomplete/blocked sources return no monetary amount. Unknown request fields, invalid schema/basis, inconsistent or unsafe totals fail closed.
- VERIFIED code/test commit [207df9aa](https://github.com/Taylan789/MobilyaCAD/commit/207df9aa51548ab1156aed8327173f4cfc6dbc52): exact-SHA CI [#45315954884](https://github.com/Taylan789/MobilyaCAD/actions/runs/45315954884), QA [#45315954813](https://github.com/Taylan789/MobilyaCAD/actions/runs/45315954813) and Pages [#45315954792](https://github.com/Taylan789/MobilyaCAD/actions/runs/45315954792) passed; 204 frontend + 693 domain tests, strict TS, build, lint 34 warnings/0 errors, audit 0 vulnerabilities; test site deployed https://taylan789.github.io/MobilyaCAD/. Initial commit 92f361b9 had 2 QA failures, corrected by 207df9aa.
- This is a selector contract, not quote integration. DOM-141 must carry the chosen basis into the quote contract and must never double-count net area and stock-sheet purchase.


## DOM-141 — Teklifte tek panel malzeme maliyet temeli v1

Kaynaklar: `projectPricedConsumption.ts`, `projectMaterialCostBasis.ts`, `projectQuoteSummary.ts`.

- Çağrı: `calculateProjectQuoteWithMaterialCostBasis({ schemaVersion: 1, basis, productionReport, consumptionPriceTable, workItems, tariffTable, ... })`.
- `basis: "net-consumption"`: panel Part net alan fiyatları mevcut tüketim motorundan gelir. Her material satırının Part kaynak eşlemesi zorunludur; `resourceType: "material"` panel maliyetine, `resourceType: "edge-banding"` ayrı kenar bandı maliyetine gider.
- `basis: "stock-sheet-purchase"`: `stockSheetPurchaseReport` zorunludur. Panel net alan fiyat satırları hesap dışında bırakılır; donanım, kenar bandı, işçilik ve operasyon satırları normal şekilde fiyatlanır. Levha gruplarının Part kimlikleri proje Part snapshot'ını eksiksiz ve tekrarsız kapsamalı; her grubun `materialId` ve 0.1 mm normalize kalınlığı gerçek Part değerleriyle eşleşmelidir.
- Çıktı şema v1'dir: panel maliyeti, kenar bandı maliyeti, kategori toplamları ve genel toplam aynı para biriminde güvenli tam sayılarla döner. Stock-sheet modunda temel `quoteSummary` yalnızca panel dışı satırları içerir; nihai panel toplamı wrapper'da eklenir. Bu henüz teklif revizyon snapshot'ına kalıcı yazma anlamına gelmez.
- Eksik fiyat, kaynak Part kapsamı, malzeme/kalınlık uyuşmazlığı, para birimi farkı veya çift panel fiyatlama birleşik tutarı engeller. Fiyat, fire, levha verimi veya üretim standardı tahmin edilmez.
- UI entegrasyonu: seçili temeli, panel maliyetini, kenar bandı maliyetini, kaynak sayısını ve birleşik toplamı ayrı göster; temel `quoteSummary` satırlarını aggregate panel maliyetiyle tekrar toplama. Frontend yenileme sahibinin alanına dokunulmadı.
- Sonraki dilim: seçilen temel ve kaynak provenance'ını teklif fiyat snapshot/revizyon sözleşmesine geriye uyumlu biçimde eklemek; eski v1 snapshot'ları değiştirmemek.


## Quote pricing snapshot v2 — explicit panel material-cost basis

createProjectQuotePricingSnapshot accepts an optional materialCostBasis object:
- { basis: "net-consumption" } uses validated Part-linked net material consumption and the existing consumption price table.
- { basis: "stock-sheet-purchase", stockSheetPurchaseReport } requires a ready stock-cost report whose groups cover the project Part snapshot exactly and match material IDs and normalized millimetre thickness.

When this input is present, the returned immutable quote pricing snapshot uses schemaVersion 2 and stores materialCostBasis: the selected basis, currency, panel and edge-band costs, combined material/category/grand totals, source count, and stock-sheet group provenance. Each stock group stores its stable group ID, material ID, 0.1 mm-normalized thickness, sorted unique Part IDs, sheet count, explicit per-sheet price, reconciled group cost, currency and optional price source reference. No supplier price, yield or currency conversion is inferred.

Snapshots without materialCostBasis retain the legacy schemaVersion 1 shape and remain readable by the revision validator. Stock-sheet-only quotes may have an empty line-level quoteSummary; the v2 basis snapshot carries the validated panel purchase amount. Stock-sheet revision comparison and source-map audit remain fail-closed until group-aware consumers are implemented in DOM-143.


## DOM-143A — Stock-sheet source-map audit

`calculateProjectQuoteRevisionSourceMapAudit` now audits validated quote snapshot v2 stock-sheet purchase groups without merging them into line-level quote provenance.

- Each revision exposes a separate immutable `stockSheetGroups` list with group ID, material ID, normalized millimetre thickness, source Part IDs, sheet count, explicit per-sheet price, group cost, currency and optional price-source reference.
- Per-revision and project totals separately report `stockSheetGroupCount`, `stockSheetPartReferenceCount`, `stockSheetUniquePartIdCount` and `stockSheetPriceSourceReferenceCount`. The unique Part count is deduplicated across revisions; line-level Part counts retain their existing meaning.
- A valid stock-only quote whose base `quoteSummary` is empty and has no cost lines can still be audited. It contributes zero quote lines and its stored stock-sheet group provenance is reported separately.
- The audit copies only provenance already present in the validated v2 snapshot. It does not infer missing Part IDs, sheet counts, prices, currencies or machine operations.
- Stock-sheet revision comparison and JSON/CSV group-delta export remain fail-closed until the next DOM-143 slice; no UI or adapter behavior is claimed by this change.

Acceptance tests cover a mixed base quote with stock-sheet purchase groups, a stock-only empty base quote, per-revision counts, project-wide Part de-duplication and immutable results. The project-file round-trip test also verifies the stock-sheet audit after JSON persistence while keeping revision comparison blocked. The first exact-SHA QA run found one outdated assertion that still expected the audit to be blocked; the follow-up updates it to assert the new ready result. The correction passed exact-SHA CI, 211/211 unit tests, 708/708 domain tests, type-check, lint, production build, production dependency audit and Pages deployment on commit 12687c9b.


## DOM-143B — Stock-sheet group revision comparison core

compareProjectQuoteRevisionStockSheetGroups(history, fromRevisionId, toRevisionId) compares explicit stock-sheet purchase groups from two validated quote revisions without mixing those groups into line-level quote provenance.

- At least one compared revision must use the explicit stock-sheet-purchase basis. The other side may be a legacy v1 or net-consumption revision; it contributes zero stock-sheet groups while its validated quote totals remain part of the comparison.
- Groups match by their persisted stable groupId (material identity plus normalized 0.1 mm thickness). A material or thickness identity change is represented as a removed group and an added group, never as an inferred in-place replacement.
- A matched group becomes changed when its source Part IDs, sheet count, explicit per-sheet price, reconciled group cost, currency or optional price-source reference changes. Added, removed and changed records retain complete before/after group snapshots.
- The result reports stock-sheet purchase-cost and sheet-count deltas separately from material-category and grand-total deltas. Group-cost changes must reconcile exactly to the stored panel purchase-cost delta; all category deltas must reconcile to the grand-total delta using safe integer arithmetic and one currency.
- A stock-only revision with an empty line-level quote summary remains comparable from its validated v2 material-cost-basis snapshot. No synthetic quote line is created.
- Invalid histories, unsupported cost bases, currency mismatches, missing totals or arithmetic inconsistencies return a blocked result with no partial comparison. Results and nested Part ID arrays are immutable.

This is the domain comparison primitive only. The existing full quote-comparison envelope and JSON/CSV adapters remain fail-closed for stock-sheet groups until DOM-143C and DOM-143D integrate and round-trip the new group-change data. No frontend or machine-specific CNC behavior is claimed by this slice.


## DOM-143B1 — Levha grubu fark sayacı

`compareProjectQuoteRevisionStockSheetGroups` sonucu artık `groupCounts` alanında `addedGroupCount`, `removedGroupCount`, `changedGroupCount` ve `unchangedGroupCount` sayaçlarını döndürür.

- Sayaçlar iki doğrulanmış revizyondaki kararlı grup kimliklerinin birleşimi üzerinden, sıralı ve deterministik biçimde hesaplanır.
- Değişmeyen gruplar `groupChanges` listesine gereksiz kayıt olarak eklenmez; buna rağmen `unchangedGroupCount` içinde sayılır.
- Eklenen, kaldırılan ve değişen sayaçları listelenen fark kayıtlarıyla bire bir uzlaşır. Sonuç ve sayaç nesnesi deep-freeze ile değiştirilemez kalır.
- Sayaçlar yalnızca snapshot'ta doğrulanmış grupları sayar; eksik malzeme/Part/fiyat bilgisi tamamlanmış gibi tahmin edilmez.
- Bu, frontend ve JSON/CSV adapter'larından bağımsız domain sözleşmesidir. JSON karşılaştırma zarfı ve CSV grup satırları adapter sahibi entegrasyon/performance rolünün ayrı teslimatlarıdır; o dosyalara bu domain diliminde dokunulmaz.


Verification: code/test commit [511796f](https://github.com/Taylan789/MobilyaCAD/commit/511796f60b5274ee8cacf93a85f5ef1944f8df66), exact-SHA CI [#45352730741](https://github.com/Taylan789/MobilyaCAD/actions/runs/45352730741), QA [#45352730704](https://github.com/Taylan789/MobilyaCAD/actions/runs/45352730704) and Pages [#45352730829](https://github.com/Taylan789/MobilyaCAD/actions/runs/45352730829) succeeded. QA: 218/218 unit tests, 713/713 domain tests, strict domain type-check, lint 34 warnings/0 errors, production build and production dependency audit with 0 vulnerabilities. Test site: https://taylan789.github.io/MobilyaCAD/.


## DOM-143B2 — Levha grubu alan bazlı fark nedenleri

compareProjectQuoteRevisionStockSheetGroups artık her grup fark kaydında changedFields alanını döndürür.

- Eşleşen grup için alan anahtarları sabit sırayla raporlanır: sourcePartIds, sheetCount, pricePerSheetMinor, stockSheetCostMinor ve sourceReference.
- Malzeme veya normalize kalınlık değişimi aynı grup içinde alan farkı sayılmaz; kararlı grup kimliği değiştiğinden kaldırılan + eklenen grup olarak kalır.
- Eklenen ve kaldırılan gruplarda changedFields: [] kullanılır; karşılaştırılamayan bir alan değişikliği uydurulmaz.
- Kaynak Part kimlikleri snapshot doğrulamasında sıralandığından alan karşılaştırması giriş sırasından bağımsızdır. Eksik ve undefined kaynak referansı aynı yokluk değerine normalize edilir.
- Alan anahtarları ve sonuç iç içe dizileri deep-freeze ile değiştirilemez; bu alan domain API'sidir, JSON/CSV adapter çıktısı olarak sunulmaz.

Bu dilim yalnızca karşılaştırma nedenlerini açıklar. JSON/CSV adapter entegrasyonu, makine postprocessor'ı ve fiziksel üretim doğrulaması kapsam dışıdır.


## DOM-143C-domain — Tam revizyon karşılaştırma zarfında levha grubu desteği

`compareProjectQuoteRevisions`, iki revizyondan en az biri açık `stock-sheet-purchase` maliyet temeli kullandığında doğrulanmış `compareProjectQuoteRevisionStockSheetGroups` sonucunu `stockSheetGroupComparison` alanında taşır.

- Üst karşılaştırmanın para birimi, başlangıç/hedef genel toplamları, genel toplam farkı ve kategori farkları aynı doğrulanmış stok-grubu karşılaştırmasından alınır; kategori farkları genel toplam farkına tekrar uzlaştırılır.
- Mevcut `lineChanges` alanı korunur. Normal teklif satırları kendi kaynak kimlikleriyle karşılaştırılmaya devam eder; stok levha grupları sentetik maliyet satırına dönüştürülmez.
- Doğrulanmış boş teklif özeti (`status: empty`, sıfır kaynak ve `costSummary: null`) stok-temelli revizyonlarda boş satır farkı olarak kabul edilir. Bu durum yalnızca history validator tarafından kabul edilen boş snapshot için geçerlidir.
- Eski net-tüketim/legacy karşılaştırmalarının alan şekli değişmez; `stockSheetGroupComparison` yalnızca en az bir tarafta stok levha satın alma temeli olduğunda eklenir.
- Grup kimliği, para birimi, güvenli tam sayı aritmetiği, kategori/genel toplam veya grup maliyeti uzlaşmazsa tam karşılaştırma `blocked` döner ve kısmi zarf üretmez.
- JSON karşılaştırma dosyası ve CSV adaptörleri bu ek alanı henüz serialize etmez. Mevcut katı anahtar doğrulaması nedeniyle bu zarfı dışa aktarma girişimi fail-closed kalır; adapter schema/round-trip işi entegrasyon-performans sahibinin kapsamındadır.

Otomatik kabul: stok grubu değişimi ile aynı anda değişen hardware quote line farkının birlikte korunması; stok-only boş quote karşılaştırmasında sıfır sentetik line change; üst ve alt toplamların bire bir uzlaşması; deep-freeze ve input immutability. Fiziksel levha verimi, CNC makine çıktısı ve atölye uygunluğu bu domain testleriyle onaylanmış sayılmaz.


## DOM-144 — Cross-revision stock-sheet Part ownership

The domain stock-sheet comparison now exposes Part-level ownership transitions in addition to group-level cost and field deltas.

- `stockSheetPartCounts` reports unique stock-sheet source Part counts on both revisions plus added, removed, moved and unchanged counts.
- `stockSheetPartChanges` emits only added/removed/moved Part IDs in deterministic Part-ID order. A moved Part retains its identity and reports both `fromGroupId` and `toGroupId`; absent sides are `null`.
- Counts reconcile independently against the from/to unique Part sets: from = removed + moved + unchanged; to = added + moved + unchanged.
- Snapshot validation already rejects a Part assigned to multiple stock-sheet groups in one revision; the comparison rechecks that invariant before building ownership maps.
- A three-revision regression audits each revision and compares consecutive transitions, covering group moves, additions, removals, stable Parts, deterministic ordering, immutability and input preservation.

This is source-group ownership evidence only; it does not claim that the saved group IDs cover every current project Part. JSON/CSV comparison adapters remain specialist-owned and fail-closed until their schema and round-trip work is verified. No frontend behavior, machine-specific CNC output or physical workshop validation is implied.


## DOM-146 — Teklif revizyon zinciri import ve proje geri yükleme doğrulaması

- Standalone geçmiş import'u `parseProjectQuoteRevisionHistoryFile` üzerinden, proje JSON v2 geri yüklemesi ise `readProjectQuoteRevisionHistoryFromProjectFile` üzerinden aynı `validateProjectQuoteRevisionHistory` zincir doğrulamasını kullanır.
- Her revizyonun `previousRevisionId` alanı tam olarak önceki kaydın `revisionId` değerine eşit olmalıdır; sıra numarası, proje kimliği ve kronoloji de kesintisiz kalmalıdır.
- Maliyet snapshot'ındaki `lineSources[].costLineId` alanı aynı snapshot içindeki maliyet satırı kimliğiyle eşleşmelidir. Import ve restore sırasında bozuk kaynak bağlantısı veya kopuk önceki-revizyon bağlantısı kısmi geçmiş üretmeden `blocked` döndürür.
- Başarısız import hedef proje nesnesini değiştirmez; başarısız restore `history: null` döndürür. Bu kontroller teklif snapshot'ının kendi kaynak izini doğrular; kaynak Part'ların güncel 3D geometriyle veya fiziksel CNC operasyonlarıyla eşleştiğini kanıtlamaz.

## DOM-147 — JSON v2 proje append zarfı için derin kopya ve değişmezlik

- `appendProjectQuoteRevisionToProjectFile` başarılı sonuç üretmeden önce proje zarfının tamamını mevcut JSON-uyumluluk kurallarıyla derin kopyalar ve dondurur; yalnızca üst seviye nesneyi kopyalayıp iç içe `room`, `furniture`, `materials` veya özel metadata referanslarını paylaşmaz.
- Bilinmeyen ama geçerli JSON alanları korunur. Yeni `quoteRevisionHistory` aynı sonuç içindeki doğrulanmış, derin dondurulmuş geçmiş nesnesine bağlanır.
- Döngüsel veya JSON dışı değer içeren proje zarfı `blocked`, `project: null` ve `history: null` döndürür; kısmi proje üretilmez ve giriş nesnesi değiştirilmez.
- Kabul: nested object/array referansları girişten ayrıdır; çıktıdaki iç içe nesneler ve diziler frozen durumdadır; değişiklik girişe yayılmaz; geçersiz zarf fail-closed kalır.
- Bu değişiklik proje JSON v2 şemasını, mm/adet hesaplarını, teklif aritmetiğini, geometriyi, export adapter'larını veya CNC/makine uyumluluğunu değiştirmez. Derin kopya maliyeti proje zarfı boyutuyla doğrusal orantılıdır.


## DOM-148 — JSON v2 append zarfı descriptor sınırı

appendProjectQuoteRevisionToProjectFile yalnızca JSON olarak temsil edilebilen veri ağacını yeni immutable proje snapshot'ına alır.

- Düz kayıtlar hem Object.prototype hem de null prototype ile kabul edilir; çıktı kayıtları güvenli normal JSON nesneleridir.
- Own __proto__ alanı prototype değiştiricisi değil, korunması gereken sıradan bir veri anahtarıdır.
- Diziler yoğun olmalıdır; sparse index, accessor, symbol veya enumerable olmayan ek alan içeren dizi reddedilir.
- Nesnelerde accessor, symbol ve enumerable olmayan own alan reddedilir; getter çalıştırılarak değer okunmaz.
- Reddedilen append status: blocked, project: null, history: null döndürür; kaynak proje ve özel zarf referansları değiştirilmez.
- Bu sözleşme JSON şema sürümünü değiştirmez, alanları otomatik düzeltmez ve kısmi snapshot üretmez. Fiziksel üretim veya CNC uyumluluğu iddiası taşımaz.


## DOM-149 — JSON v2 proje zarfı kaynak sınırları

- appendProjectQuoteRevisionToProjectFile ve importProjectQuoteRevisionHistoryFileIntoProject yalnızca v2 proje zarfında tam JSON ağacını güvenli biçimde kopyalar; giriş zarfı 16 MiB UTF-8 JSON boyutunu veya 64 iç içe nesne/dizi seviyesini aşarsa işlem bloklanır.
- Boyut hesabı JSON string kaçışlarını, anahtarları, ayraçları ve UTF-8 çok baytlı karakterleri kapsar; JavaScript UTF-16 string.length ölçüsü kullanılmaz.
- Yeni revizyon eklendikten veya standalone geçmiş içe aktarıldıktan sonra oluşan son proje zarfı aynı limitlerle yeniden doğrulanır. Aşımda status: blocked, project: null, history: null döner; giriş proje nesnesi değişmez ve kısmi çıktı üretilmez.
- Standalone revizyon geçmişi JSON dosyasının 1 MiB sınırı ve geçmiş doğrulayıcısının 2.000 revizyon sınırı ayrıdır; proje zarfına 1 MiB sınırı uygulanmaz.
- JSON v1 legacy okuma, v2 şema alanları, ölçü/miktar/teklif hesapları ve CNC/adapter sözleşmeleri değişmez.


## DOM-150 — JSON v2 teklif geçmişi doğrudan okuma sınırları

- `readProjectQuoteRevisionHistoryFromProjectFile`, v2 geçmişini doğrulamadan önce tüm proje zarfına DOM-149 ile aynı 16 MiB UTF-8 JSON boyut ve 64 nesne/dizi derinliği sınırını uygular.
- Tam 16 MiB ve 64 seviye kabul edilir; bir byte veya bir seviye aşımı `blocked`, `projectId: null`, `history: null` ile sonuçlanır. Kaynak proje değiştirilmez ve kısmi geçmiş dönmez.
- Okuma yolu da JSON olmayan descriptor'ları (accessor, sparse array, symbol ve gizli own alanlar) reddeder; getter çalıştırmaz.
- JSON v1, `quoteRevisionHistory` alanı yoksa mevcut `legacy` sonucunu korur; v1 içine bu alan yazılmışsa mevcut fail-closed davranış sürer.
- `importProjectQuoteRevisionHistoryFileIntoProject` zaten hedef zarfı güvenli derin kopyalayıp aynı sınırları uygular ve birleştirilmiş sonucu yeniden denetler; ayrı bir restore API veya şema sürümü eklenmez.
- Bu sınır yalnızca teklif geçmişi uzantısının güvenli okuma/kopyalama maliyetini kapsar. Tam oda/mobilya/malzeme şema doğrulaması ana proje parser'ının sorumluluğundadır; CNC/makine uyumluluğu iddiası yoktur.


## DOM-151 — JSON v2 proje zarfı teklif geçmişi JSON round-trip

- İki revizyon içeren v2 proje zarfı gerçek JSON metnine serileştirilip yeniden parse edildiğinde quoteRevisionHistory aynı doğrulanmış snapshot ve previousRevisionId zinciriyle okunabilmelidir.
- Bilinmeyen top-level ve nested metadata, own __proto__ dahil, JSON veri alanı olarak korunur; normal object prototype değiştirilmez.
- Reparse edilmiş projeye üçüncü revizyon eklenmesi ve ikinci stringify/parse turu da geçmiş zincirini korumalıdır.
- JSON v1, geçmiş alanı yokken legacy okuma sonucunu korur; v1 içine quote-history alanı eklenmesi engellenir.
- Bu sözleşme yalnızca domain/production/projectQuoteRevisionProjectFile.ts teklif-geçmişi uzantısını doğrular. Tam oda/mobilya/malzeme şema doğrulaması veya editörün ana save/open parser'ı değildir.
- UI entegrasyon handoff'u: frontend/src/engine/projectFile.ts şu anda yalnızca JSON v1'i kabul eder ve bilinen alanlardan yeni sonuç nesnesi kurar; v2 quote history ve bilinmeyen üst seviye metadata uygulamanın kaydet/aç akışına henüz bağlı değildir. UI ajanı frontend/** sahibi olduğundan domain akışı bu dosyayı değiştirmez. INT-003 bu entegrasyon için ayrılmıştır.
- **Doğrulama:** implementation [748d9aa4](https://github.com/Taylan789/MobilyaCAD/commit/748d9aa4c2101d62fb137532b4d2408ec9193900), fixture correction [640dbf51](https://github.com/Taylan789/MobilyaCAD/commit/640dbf51c225b5595fa7c706901f4749bc8cc138); exact-SHA CI [#45457153776](https://github.com/Taylan789/MobilyaCAD/actions/runs/45457153776), QA [#45457153728](https://github.com/Taylan789/MobilyaCAD/actions/runs/45457153728), Pages [#45457153747](https://github.com/Taylan789/MobilyaCAD/actions/runs/45457153747) başarılı. QA 242 frontend + 735 domain test; strict TypeScript, lint 36 warnings/0 errors, production build and production audit 0 vulnerabilities.
- İlk QA denemesinde test fixture snapshot'ı empty üretti; fixture'a açık quote adjustment eklendi. Test silinmedi veya zayıflatılmadı.

## DOM-152 — JSON v2 zarf ayırt edici alanlarında getter güvenliği

- Teklif geçmişi uzantısının zarf incelemesi `format`, `formatVersion` ve v2 `projectId` alanlarını doğrudan property access ile okumaz; yalnızca own, enumerable data descriptor kabul edilir.
- Own accessor, inherited accessor, eksik veya enumerable olmayan discriminator alanı `blocked` döndürür. Getter çalıştırılmaz; read sonucu geçmiş içermez, append sonucu `project: null` ve `history: null` kalır.
- Normal JSON v1 legacy okuma ve normal JSON v2 history okuma/append davranışı korunur. Tam oda/mobilya/malzeme doğrulaması ana proje parser'ına aittir.
- Bu koruma domain envelope giriş sınırıdır; UI parser/save/open entegrasyonunun tamamlandığı anlamına gelmez. INT-003 UI sahipliğinde kalır.


## DOM-154 — Direct quote revision API input descriptor safety

The public domain APIs validate unknown JavaScript values. Before reading any field, the history validator, revision creator and append entry point now copy input through own enumerable data descriptors only.

- Own accessors, inherited/custom prototypes, symbol keys, non-enumerable properties, sparse/extended arrays, cycles, non-finite numbers and non-JSON values are rejected without invoking accessor getters.
- Copied object records use a null prototype, so an inherited getter on Object.prototype cannot supply a missing optional field during later validation.
- Optional own data properties whose value is undefined remain preserved for compatibility; ordinary JSON-parsed objects and previously validated immutable histories retain their accepted behavior.
- The copy is bounded to 64 total object/array levels, including the root. Project-v2 envelope byte limits and standalone history-file byte limits remain independently enforced by their existing entry points.
- This is domain API hardening, not a project-file schema migration or editor save/open integration. UI-owned INT-003 and its later DOM-153 editor round-trip remain separate.


### DOM-154 implementation clarification

The direct revision API input copy counts the root as level 1, matching the project-v2 envelope guard: 64 total object/array levels are accepted by the copy phase, and the 65th is blocked. The normalized revision object always carries its optional source-integrity marker as an own data property (including an own undefined value), preventing Object.prototype from supplying it through an inherited accessor.


### DOM-155 — Quote revision count preflight

`validateProjectQuoteRevisionHistory` inspects the own enumerable data descriptor for `revisions` and the array's own length descriptor before recursively copying revision payloads. Histories above the existing 2,000-revision limit are rejected before nested revision descriptors are traversed; accessor-backed `revisions` properties are never invoked. The existing post-copy schema/count validation remains as defense in depth. This is a count guard, not a byte-size replacement: project-v2 and standalone-file byte limits remain enforced by their existing entry points. Proxy reflection traps remain outside this guarantee.


## DOM-156 — Append-capacity preflight

`appendProjectQuoteRevision` now checks the own enumerable data descriptor for `revisions` and its array length before validating/copying the existing history or reading the incoming revision. If the existing count is already 2,000, the append is rejected immediately with a blocked result and no partial history. This prevents an impossible 2,001st append from traversing up to 2,000 nested snapshots and copying the incoming snapshot first.

The check is intentionally append-specific: `validateProjectQuoteRevisionHistory` still accepts a valid history containing exactly 2,000 revisions for reading/export. A history at that limit cannot accept another revision. Below-limit appends continue through the existing full validation and immutable-copy path. Accessor-backed history fields are not invoked; proxy reflection traps remain outside this guarantee.


**DOM-156 doğrulaması:** [CI #45510837681](https://github.com/Taylan789/MobilyaCAD/actions/runs/45510837681), [QA #45510837534](https://github.com/Taylan789/MobilyaCAD/actions/runs/45510837534) ve [Pages #45510837542](https://github.com/Taylan789/MobilyaCAD/actions/runs/45510837542) aynı commit `e4daf7fad89aa5ef15ee2f85f3f00e14ce42894e` için başarılıdır. QA 245 frontend + 741 domain testi, strict TypeScript, lint 36 uyarı/0 hata, production build ve production-only audit 0 bulgu verdi. `npm ci` tam bağımlılık ağacında ayrıca 4 orta seviye bulgu raporladı; bu turda bağımlılık yükseltmesi yapılmadı.


## DOM-157 — Project-v2 append capacity preflight

`appendProjectQuoteRevisionToProjectFile` now inspects the project's own enumerable data descriptor for `quoteRevisionHistory` and uses the shared append-capacity guard on its own `revisions` array length before cloning the full project envelope. If 2,000 revisions already exist, the append returns `blocked` before traversing nested revision entries, reading the incoming revision, or measuring/copying the potentially 16 MiB project envelope.

This is append-only preflight: the normal history validator continues to accept a valid 2,000-revision history for read/export, while a further append is rejected. Missing history and below-capacity histories continue through the existing immutable clone, schema validation and final 16 MiB/64-level resource checks. JSON v1 behavior is unchanged. Accessor-backed or non-enumerable project history fields fail closed without invoking getters; JavaScript Proxy reflection traps remain outside this guarantee.

The DOM-157 regression uses an envelope already over the 16 MiB limit together with a full sparse revision array whose first entry and incoming revision identifier are accessor-backed. The result must report the revision-cap blocker first, return no partial project/history, and leave both getter counters at zero.

## JSON v1 zarfı reflection hata sınırı — DOM-159

- Teklif geçmişi read, append ve standalone import API'leri legacy JSON v1 zarfında `quoteRevisionHistory` alanının own-property varlığını kontrol eder. Bu kontrol sırasında Proxy descriptor reflection trap'i hata fırlatırsa hata public API dışına sızdırılmaz; sonuç `blocked`, proje/geçmiş payload'ları ise null olur.
- Bu koruma Proxy trap'lerinin çalışmasını engellemez ve Proxy nesnelerini güvenilir JSON verisi olarak kabul etmez. Yalnızca v1 discriminator kontrolündeki reflection hatasını fail-closed sonuca dönüştürür.
- Normal v1 dosyaları `legacy` olarak okunmaya devam eder; v1 içinde `quoteRevisionHistory` bulunması yine blocked kalır. JSON v2, dosya şeması, mm/adet/maliyet hesapları ve CNC/adapter sözleşmeleri değişmez.


## DOM-160 — JSON v2 kenar bandı rulo girdilerinde güvenli zarf sınırı

- `readProjectEdgeBandingRollPricingFromProjectFile`, `format`, `formatVersion`, `projectId` ve `edgeBandingRollPricing` alanlarını own enumerable data descriptor üzerinden okur; own/inherited getter çalıştırmaz. JSON v1, bu uzantı için legacy/read-only kalır; v1 üzerinde uzantı varsa blocked döner.
- v2 yazımı tüm proje zarfını derin kopyalar ve dondurur. Yalnızca düz JSON nesneleri, dense diziler ve own enumerable data alanları kabul edilir; accessor, symbol, non-enumerable alan, özel prototype, sparse array, cycle, sonlu olmayan sayı ve JSON dışı değerler fail-closed reddedilir.
- Proje zarfı sınırı quote-history v2 ile tutarlıdır: en fazla 16 MiB UTF-8 ve 64 iç içe nesne/dizi seviyesi. Bilinmeyen JSON metadata ve own `__proto__` veri anahtarı kayıpsız korunur.
- Yazma sonucu kaynak projedeki nested oda/mobilya/malzeme/metadata nesneleriyle referans paylaşmaz; proje ve pricing snapshot derin biçimde immutable döner.
- Proxy reflection trap'lerinin çalıştırılmasını engellediği iddia edilmez; descriptor/ownKeys/prototype trap'leri hata fırlatırsa public read/write API'leri exception sızdırmadan blocked döner.
- Fiyat, rulo uzunluğu ve sabit ek pay kullanıcı girdisidir. Yüzde fire, rulo standardı, verim, makine veya fiziksel atölye onayı tahmin edilmez. Frontend kontrol ve indirme entegrasyonu UI sahibindedir.


## DOM-161 — Persisted JSON v2 edge-band roll pricing in quote snapshots

- `ProjectQuotePricingSnapshotInput.projectFile` may supply the actual project envelope to the quote snapshot domain API. It is accepted only together with the explicit `edgeBandingPricingMode: "roll"`; the mode is never inferred from the presence of saved roll data.
- The quote snapshot reads `edgeBandingRollPricing` through `readProjectEdgeBandingRollPricingFromProjectFile`. A malformed/blocked extension or legacy JSON v1 project blocks the complete snapshot; no partial quote or cost lines are returned.
- When the v2 extension is empty, its validated empty roll lists are passed to the existing quote calculator. If measured edge-band consumption needs roll definitions/prices, the quote remains incomplete rather than falling back to length pricing.
- Supplying `projectFile` together with explicit `edgeBandingRollSpecs` or `edgeBandingRollPriceTable` is rejected to avoid ambiguous pricing sources. Existing explicit-array callers remain backward compatible.
- The same resolved options are used with both the normal quote path and the material-cost-basis path. Roll count, roll length, Part IDs, furniture IDs and plan/price source references remain in the immutable quote snapshot.
- Frontend handoff: after INT-003 editor JSON v2 integration, pass the current project envelope and explicit roll mode; do not duplicate the persisted roll arrays in UI state. Length pricing remains an explicit independent mode. This API does not infer roll standards, prices, waste percentages or CNC operations.

## DOM-162 — Quote pricing snapshot request-envelope descriptor safety

- `createProjectQuotePricingSnapshot` copies the top-level request, catalog-version records and material-cost-basis record using own enumerable data descriptors before reading their fields. Copies, resolved roll options and the internal material-basis request use null prototypes, so inherited optional getters cannot supply a missing pricing mode or metadata value.
- Own accessors, symbol keys, non-enumerable properties and custom prototypes are rejected. Prototype/ownKeys/property-descriptor reflection failures return a `blocked` result with null quote/snapshot payloads; getter calls are not used to validate request metadata.
- Ordinary JSON objects and null-prototype records remain supported. Existing input keys, quote arithmetic, mm units, currency rules, JSON v1/v2 formats and explicit roll-vs-length selection do not change.
- Scope boundary: production reports, price tables, work-item arrays, roll arrays and stock-sheet reports remain validated by their respective downstream domain calculators; this slice does not claim to recursively sanitize every nested payload or suppress Proxy traps. It converts reflection failures encountered while inspecting the request/metadata records into fail-closed results.
- Automatic acceptance: own/inherited getter counters remain zero; prototype/ownKeys/descriptor trap failures do not escape; malformed metadata yields no partial quote/snapshot; ordinary and null-prototype requests retain the existing ready behavior.
- No frontend, adapter, CNC/postprocessor, price source, machine standard or physical workshop behavior is introduced.


## DOM-163 — Quote snapshot levha satın alma raporu için güvenli nested input

- createProjectQuotePricingSnapshot, materialCostBasis.basis açıkça stock-sheet-purchase olduğunda raporu herhangi bir maliyet hesaplayıcısına vermeden önce own enumerable data descriptor üzerinden kopyalar.
- Rapor ve tüm nested nesne/dizilerde accessor, inherited alan, symbol, non-enumerable alan, özel prototype, sparse/ek özellikli dizi, cycle, JSON dışı değer ve reflection trap hatası fail-closed reddedilir; getter çalıştırılmaz.
- Kopya null-prototype nesneler ve yoğun dizilerden oluşur. Sınırlar root dahil 64 seviye, 250.000 ziyaret edilen değer ve 16 MiB UTF-8 payload'dır. Bu sınırlar yalnızca stock-sheet quote snapshot rapor girdisine uygulanır; proje JSON v1/v2 şeması değiştirilmez.
- Aynı güvenli kopya hem material-cost-basis hesaplayıcısına hem snapshot grup/provenance çıkarımına gider; ikinci kez ham kullanıcı nesnesi okunmaz.
- Proxy trap'lerinin çalıştırılmasını engellediği iddia edilmez; hata fırlatan reflection trap'leri public snapshot API dışına exception sızdırmadan blocked döner.
- Net-consumption akışı, quote aritmetiği, mm/adet/para birimi kuralları ve mevcut geçerli stock-sheet snapshot çıktısı değişmez. CNC, makine veya fiziksel üretim doğrulaması değildir.
## DOM-164 — Quote adjustment and public quote-request input safety

- `calculateProjectCostSummary` snapshots its line array before reading line fields. The array must be a standard dense array with no extra own properties and at most 10,000 entries. Each line must be a plain or null-prototype record containing only allowed own enumerable data properties.
- Accessors, inherited values, symbol keys, non-enumerable/unknown fields, custom prototypes, sparse or extended arrays, oversized lists and reflection-trap failures are rejected. Accessor getters are not invoked; invalid input throws a controlled validation error and no partial cost summary is returned.
- `calculateProjectQuoteSummary` checks quote-specific waste/profit category and mandatory source reference only on normalized cost-summary lines. The caller's original adjustment objects are never read again.
- Quote option envelopes and `calculateProjectQuoteWithMaterialCostBasis` top-level request envelopes use the same own-data-descriptor boundary and accept ordinary JSON and null-prototype records. Own/inherited getters and reflection failures fail closed.
- Nested roll-spec/roll-price arrays and production/price/work-item source payloads remain delegated to their domain validators; this slice does not claim to deep-clone every nested quote source. Explicit prices, currencies, mm units, six-decimal quantity precision and half-up minor-unit rounding are unchanged.
- Acceptance: direct cost-summary, direct quote, material-basis quote and quote-snapshot paths reject accessor/proxy inputs without getter calls or partial totals; normal JSON/null-prototype requests retain their previous arithmetic and provenance.
- This is quote-domain input hardening only; no frontend, adapter, CNC/postprocessor, machine standard or physical-production behavior is introduced.


## 2.11 Teklifte kenar bandı rulo girdilerinin güven sınırı

Kaynaklar: `domain/production/projectEdgeBandingRollPlan.ts`, `projectEdgeBandingRollCostSummary.ts` ve ortak `descriptorSafeInput.ts` yardımcı modülü.

- `calculateProjectQuoteSummary` içindeki açık `edgeBandingPricingMode: "roll"` akışı, rulo ölçü ve fiyat tablolarını iki ayrı public domain sınırından geçirir: rulo planı ve rulo maliyet özeti.
- Her iki sınır da en fazla 1.000 satırlık standart, yoğun ve ek özelliksiz dizileri; yalnızca plain veya null-prototype satır nesnelerini kabul eder. Satır alanları ilgili API'nin whitelist'iyle sınırlıdır.
- Dizi indeksleri ve satır alanları `Object.getOwnPropertyDescriptor` üzerinden okunur. Accessor, inherited/custom prototype, symbol/unknown/non-enumerable alan, sparse/extended array veya Proxy reflection hatası getter çalıştırmadan blocked sonuç üretir.
- Rulo ölçüsü 0.1 mm hassasiyetini, açık kullanıcı ek payını ve pozitif uzunluğu korur. Fiyat yalnızca kullanıcının sağladığı güvenli minor-unit tutarı ve üç büyük harfli para birimi koduyla hesaplanır.
- Geçersiz nested girdi kısmi teklif, rulo planı veya maliyet toplamı üretmez. Bu doğrulama fire yüzdesi, fiyat, rulo standardı, CNC koordinatı veya fiziksel üretim uygunluğu tahmin etmez.
- JSON v2 proje zarfındaki kayıtlı rulo uzantısı kendi descriptor-safe okuyucusunu kullanmaya devam eder; normal ve null-prototype JSON kayıtları geriye uyumludur.


## Public quote source input boundary (DOM-166)

`createProjectQuotePricingSnapshot` copies `productionReport`, `consumptionPriceTable`, `workItems` and `tariffTable` before passing them to quote calculators. The four sources share a bounded JSON-copy budget: maximum depth 64, 250,000 visited nodes and 16 MiB serialized UTF-8. Only finite JSON-like primitives, plain/null-prototype records with own enumerable data properties, and dense standard arrays are accepted. Accessors, inherited-only values, symbols, custom prototypes, sparse/extended arrays, cycles and Proxy reflection failures block the entire quote before any partial monetary summary or snapshot is exposed. The downstream domain validators remain responsible for business rules, units, currencies, price/tariff matching and catalog semantics; this boundary does not infer prices or machine standards.

## DOM-167 — Saved JSON v2 / direct roll quote parity

The quote snapshot boundary accepts exactly one roll-pricing source: either direct edgeBandingRollSpecs + edgeBandingRollPriceTable inputs, or the saved edgeBandingRollPricing extension inside a validated MobilyaCAD JSON v2 project envelope. With explicit edgeBandingPricingMode: "roll", both paths must normalize to the same quote result.

Regression coverage compares the complete quoteSummary and immutable snapshot for direct versus saved inputs in both the line-only quote path and the net-consumption material-cost-basis path. Equality covers cost totals, roll quantities and line amounts, Part/furniture source IDs, roll-plan source references and price-list source references. Prices, currency, roll length and allowance remain explicit user inputs; no roll standard, price or CNC operation is inferred. The editor's persistent JSON v2 save/open wiring remains UI-owned and is not claimed by this domain test.



## DOM-168 — Saved/direct roll parity with stock-sheet-purchase basis

With explicit `edgeBandingPricingMode: "roll"`, the quote snapshot API must produce the same immutable result when roll specifications/prices are supplied directly or read from the validated JSON v2 `edgeBandingRollPricing` envelope, including when the selected panel-material basis is `stock-sheet-purchase`.

The stock-sheet purchase amount remains derived only from the validated nesting purchase report and is preserved in `materialCostBasis.stockSheetGroups` with stable group identity, normalized millimetre thickness, source Part IDs, sheet count, explicit per-sheet price, group cost, currency and price-source reference. Panel net-consumption lines remain excluded from the base quote in this mode. The edge-band roll remains an independent quote line whose Part/furniture IDs, roll count, purchased length and plan/price references are preserved. The combined material and grand totals reconcile the stock-sheet panel cost plus the edge-band roll cost without adding a synthetic panel line or double-counting either source.

The regression compares the complete `quoteSummary` and v2 snapshot for direct and saved inputs, then independently checks stock-group Part/cost coverage and roll-line provenance. Because the roll line remains a `production-consumption` source, the quote still requires explicit dated `consumptionPriceList` identity/version metadata even though panel purchase cost comes from the stock-sheet report; this metadata is not a substitute for, or inference of, a roll price. This is a domain snapshot contract only: it does not complete the UI-owned editor save/open integration, infer prices or roll standards, or validate physical workshop/CNC output.


## DOM-169 — Stock-sheet + roll + labor/operation + quote-adjustment reconciliation

The stock-sheet-purchase quote path must keep the purchased panel-sheet amount separate from line-level quote costs while still combining explicit edge-band roll, labor, operation, waste and profit inputs into one category/grand-total snapshot. Direct roll arrays and the saved JSON v2 roll-pricing envelope must produce identical quote and immutable snapshot values when all other user inputs are equal.

The regression independently reconciles the line-only quote totals and source mappings: labor and operation lines retain their tariff IDs and original quantities; quote adjustments retain their waste / profit categories and explicit source references; the roll line retains its Part/furniture IDs, roll count, purchased millimetres and plan/price references. A half-minor-unit operation fixture verifies the existing half-up rounding rule. The stock-sheet group costs sum to the panel purchase amount, which is added once to the material category and grand total without creating a duplicate panel consumption line.

All prices, currencies, durations, tariffs and adjustments in the test are explicit synthetic fixture inputs, not defaults or workshop price recommendations. The dated consumption/tariff catalogue metadata remains mandatory where source types require it. This contract does not complete the UI-owned JSON v2 editor save/open flow and does not certify physical production, CNC coordinates or machine output.


## DOM-170 — v2 stock-sheet basis through revision persistence

The domain persistence path must preserve a schema-version-2 quote pricing snapshot when it is appended to a project JSON v2 envelope, serialized as a standalone quote-history file, imported into an empty project with the same `projectId`, restored through project JSON stringify/parse, and followed by another append.

The regression verifies that the selected `stock-sheet-purchase` basis, stock-sheet group identity and Part/source references, panel/edge-band/material category totals, grand total, and line-level quote provenance survive every boundary. The base quote's waste/profit lines keep their original category and explicit `sourceReference`; their `costLineId` mapping remains aligned with the cost lines. A subsequent revision keeps the ordered `previousRevisionId` chain and remains comparable/auditable without synthesizing stock-sheet cost lines.

The test uses explicit synthetic fixture amounts only. It does not infer supplier prices, currencies, yield, CNC operations or physical production standards. JSON v1 legacy history behavior remains unchanged. This domain regression does not claim the UI-owned editor startup/save/open wiring is complete; INT-003 remains with the frontend owner.


## DOM-171 — Stock-sheet snapshot Part-coverage manifest

New stock-sheet-purchase material-cost-basis snapshots use inner `schemaVersion: 2` and persist a sorted, unique `sourcePartIds` manifest equal to the union of every group's `sourcePartIds`. The revision validator checks the manifest against the group union in addition to the existing group-cost, currency, category-total and grand-total reconciliation. A one-sided edit to a group Part list or the aggregate category totals therefore blocks revision creation, standalone history serialization/import and JSON v2 project restore without returning a partial history/project.

Net-consumption snapshots continue to use material-cost-basis schema v1. Previously saved stock-sheet material-basis schema v1 revisions remain readable for backward compatibility; they do not contain the new aggregate manifest and therefore retain only their existing per-group validation. The manifest is an internal consistency check, not a cryptographic signature: coordinated edits to both the group list and manifest cannot establish authenticity without a separately trusted signature or external source record. This contract does not certify physical stock usage, workshop yield or CNC output.


## DOM-172 — Stock-sheet v2 Part-manifest coverage

`calculateProjectQuoteRevisionSourceMapAudit` now reports the material-cost basis kind and schema version for every revision, plus the stock-sheet manifest version and Part count when present. Aggregate counters distinguish all stock-sheet purchase revisions, schema-v2 manifest revisions, legacy schema-v1 stock-sheet revisions, manifest Part references across revisions and project-wide unique manifest Part IDs.

`compareProjectQuoteRevisionStockSheetGroups` and `compareProjectQuoteRevisionSourceMaps` expose `stockSheetManifestComparison`. Exact added/removed Part IDs are calculated only when both revisions contain a validated schema-v2 manifest. If either side is legacy schema v1 or has no stock-sheet purchase basis, the comparison reports which side lacks manifest coverage and returns null counts/changes; it does not infer a manifest or fabricate additions/removals from legacy group data.

The output is additive to the existing domain result schema. Existing group-level Part ownership comparisons remain available for legacy snapshots. No JSON/CSV comparison adapter, frontend, CNC postprocessor or machine output was changed; adapter serialization remains with the designated Integration/Performance owner and requires its own versioned round-trip work.


## DOM-173 — Cross-revision stock-sheet manifest audit reconciliation

The source-map audit distinguishes two different project-history measures: manifest Part references are additive across schema-v2 stock-sheet revisions, while project-wide unique manifest Part IDs are deduplicated across those revisions. Each revision's unique count remains local to that revision. Legacy schema-v1 stock-sheet groups continue to contribute to the existing stock-sheet group/Part audit, but never to schema-v2 manifest reference or unique-ID totals; revisions without a stock-sheet purchase basis contribute to neither measure.

The regression covers two v2 revisions with one shared Part ID, a legacy v1 stock-sheet revision, and a revision with no stock-sheet basis. It reconciles per-revision and project totals, verifies that legacy group Part IDs do not leak into manifest totals, checks the downstream source-integrity audit, and confirms that paired cost/source-line reordering does not change the aggregate audit. This is audit-only behavior: it does not alter pricing, Part geometry, JSON/CSV adapters, frontend wiring, CNC operations or physical production claims.


## DOM-174 — Non-adjacent stock-sheet manifest comparison reconciliation

The existing revision comparison APIs accept any later revision pair, not only adjacent revisions. The regression now checks every non-adjacent pair in a six-revision history containing schema-v2 stock-sheet manifests, legacy schema-v1 stock-sheet purchase snapshots, and a revision without a stock-sheet basis.

- compareProjectQuoteRevisionStockSheetGroups, compareProjectQuoteRevisions and compareProjectQuoteRevisionSourceMaps must expose the same manifest comparison for each pair (the full quote comparison carries it under stockSheetGroupComparison).
- Each comparison endpoint's from/to coverage must exactly match the corresponding source-map audit revision: basis, material-cost-basis schema version, manifest version and Part count.
- For v2→v2 pairs, from/to Part counts, added/removed/unchanged counts and deterministic Part-ID changes reconcile with the two validated manifests and per-revision audit counters. Any pair with a legacy/no-basis side explicitly reports unavailable coverage and keeps counts/changes null; no legacy Part delta is inferred.
- The six-revision fixture checks all 10 non-adjacent pairs, project totals (3 v2 revisions, 2 legacy revisions, 6 manifest references, 4 project-wide unique manifest Part IDs), deep-freeze and input immutability.
- This is domain comparison/audit regression coverage only. JSON/CSV adapters remain specialist-owned; UI editor wiring, physical stock usage, CNC output and workshop certification are not implied.


## DOM-175 — Immutable append sonrası mixed manifest uzlaştırması

Kaynak test: `domain/production/projectQuoteRevision.test.mjs`.

- Beş kayıtlı geçmişe sırasıyla manifest v2, legacy v1, manifest v2, legacy v1 ve manifest v2 revizyonları eklenir; `appendProjectQuoteRevision` ile önce bir manifest v2, ardından levha maliyet temeli olmayan bir strict revizyon eklenir.
- Her append yeni immutable geçmiş üretir; önceki geçmiş ve ilk append sonucu sonraki append sırasında değişmez. Yeni sıra numarası ve `previousRevisionId` yalnızca doğrulanmış zincirden türetilir; yeni kayıt `sourceIntegrityVersion: 1` taşır.
- Son geçmişin proje geneli audit toplamları 6 levha satın alma revizyonu, 4 manifest v2, 2 legacy, 8 manifest Part referansı / 5 benzersiz manifest Part kimliği ve tüm levha gruplarında 10 referans / 7 benzersiz Part kimliği olarak uzlaştırılır. Strict/legacy kaynak bütünlüğü denetimi 2 strict + 5 legacy revizyonu korur.
- Manifest v2 ↔ v2, legacy v1 ↔ v2, v2 ↔ no-basis ve legacy ↔ no-basis çiftlerinde grup karşılaştırması, tam maliyet karşılaştırması ve kaynak haritası karşılaştırması aynı manifest kapsam sonucunu verir. Legacy veya no-basis tarafta Part listesi yoksa eklenen/çıkarılan Part uydurulmaz.
- Yinelenen revisionId ile yapılan geçersiz append `blocked` + `history: null` döndürür; mevcut geçmişte kısmi değişiklik oluşmaz.
- Bu test domain append/audit davranışını doğrular; kalıcı depolama transaction'ı, UI entegrasyonu, proje JSON v2 editör akışı veya fiziksel CNC doğrulaması iddia etmez. JSON v2 save/open entegrasyonu ayrı UI sahibi INT-003 kapsamındadır.


## DOM-176 — Standalone teklif revizyon geçmişi JSON dosyası

Kaynak: `domain/production/projectQuoteRevisionFile.ts`.

- `serializeProjectQuoteRevisionHistoryFile(history)` önce tüm geçmişi `validateProjectQuoteRevisionHistory` ile doğrular; yalnızca geçerli ve tam geçmişi `fileType: "mobilyacad-quote-revision-history"`, `schemaVersion: 1` ve `history` alanlarından oluşan standalone JSON zarfına yazar.
- `parseProjectQuoteRevisionHistoryFile(json)` metin olmayan girdiyi, bozuk JSON'u, yanlış dosya türünü, bilinmeyen zarf alanlarını, desteklenmeyen sürümü ve geçersiz revizyon zincirini `blocked` + `history: null` ile reddeder. Dosya boyutu UTF-8 byte olarak en fazla 1 MiB'dir; serializer ve parser aynı sınırı uygular.
- Başarılı parse sonucu domain validator tarafından yeniden doğrulanmış, immutable geçmiş döndürür. `appendProjectQuoteRevision` parse edilmiş bu geçmiş üzerinde güvenle kullanılabilir; sıra numarası ve `previousRevisionId` doğrulanmış son revizyondan türetilir.
- Legacy revizyonlarda bulunmayan `sourceIntegrityVersion` alanı import sırasında uydurulmaz. Yeni append edilen revizyonlar `sourceIntegrityVersion: 1` taşır. Material-basis schema v1, manifest-v2 ve basis bulunmayan snapshot'lar kendi açık kapsamlarıyla korunur.
- DOM-176 regresyonu, beş karışık revizyonu standalone JSON üzerinden round-trip eder, parse sonrası iki revizyon ekler, son geçmişi yeniden round-trip eder ve source-map/source-integrity audit ile beş non-adjacent comparison sonucunu uzlaştırır.
- Bu domain API'si tek başına frontend editörünün startup/new/save/open akışına bağlı değildir. UI-owned INT-003 envelope state entegrasyonu ve DOM-153 gerçek editör save/reopen doğrulaması ayrı kabul kapılarıdır.


## DOM-177 — Mixed standalone history import into a JSON v2 project

- The regression imports a seven-revision standalone history into an empty MobilyaCAD project-v2 envelope with the same stable projectId. The source contains manifest-v2, legacy material-cost-basis-v1 and no-basis snapshots; the first five revisions retain the absent legacy source-integrity marker, while the final two carry strict marker v1.
- Import is atomic and non-mutating: the empty target remains unchanged, the imported project identity and seven-revision order/previousRevisionId chain are preserved, and the project envelope is deeply immutable.
- JSON stringify/parse followed by project-history restore must reproduce the exact source-map and source-integrity audits. Expected source-map totals: 6 stock-sheet purchase revisions, 4 manifest-v2, 2 legacy, 8 manifest Part references / 5 unique manifest Parts, and 10 total stock-sheet Part references / 7 unique Parts. Source-integrity totals: 2 strict + 5 legacy.
- Manifest availability remains explicit across five representative pairs: v2→v2 comparable; legacy→v2 from-unavailable; v2→no-basis to-unavailable; legacy→no-basis both-unavailable; v2→no-basis to-unavailable. Group, full-quote and source-map comparison APIs must agree with the audit coverage.
- After restore, a strict no-basis eighth revision is appended, the project is stringified/parsed again, and the standalone history is re-exported and parsed without changing the seven imported revisions or their audit totals. The final integrity audit is 3 strict + 5 legacy.
- This is domain regression coverage for the existing project-envelope API. It does not complete the UI-owned editor startup/new/save/open integration, JSON/CSV adapter work, CNC output, or physical workshop validation.


## DOM-178 — Safe project-envelope metadata preservation during standalone import

- The standalone-history import path preserves unrelated top-level and nested JSON v2 project metadata while adding the validated quoteRevisionHistory extension. Own enumerable __proto__ properties are treated as JSON data, not as prototype mutations, and remain present after import plus JSON stringify/parse and project-history restore.
- The regression checks the root and nested own-property descriptors, verifies that their prototypes remain Object.prototype, and confirms that no prototype pollution occurs. The original target project remains unchanged.
- Nested own accessors and Proxy reflection failures must return blocked with project: null and history: null; accessors are never invoked and no partial history is written.
- The existing envelope clone limits remain explicit: at most 16 MiB UTF-8 and 64 nested object/array levels. The import regression checks that both over-limit cases fail closed without mutating the target.
- This slice adds end-to-end domain contract coverage for the existing descriptor-safe clone/import implementation; it does not introduce a new project format or complete UI editor startup/new/save/open integration, JSON/CSV adapter round-trip, CNC output or physical workshop validation.



## DOM-179 — Restored project envelope and immutable quote-history append

- User flow: import a standalone quote-revision history into an empty JSON v2 project, persist it through JSON stringify/parse, reopen the restored envelope, append the next revision, save/reopen again and export the resulting history.
- Acceptance: unrelated top-level/nested metadata and own `__proto__` JSON data keys remain own enumerable data properties through import, restore and append; object prototypes remain unchanged; the original target/restored input is not mutated; the appended revision sequence and previous-revision link are valid; project-history read and standalone JSON export/parser return the same two-revision history.
- This is a domain contract regression, not editor startup/new/save/open integration. UI-owned INT-003 remains separate; no frontend or CSV adapter file is changed.

## DOM-180 — Inclusive JSON v2 project-envelope resource boundaries

- The project envelope depth budget counts the root object as level 1. Exactly 64 total object/array levels are accepted; level 65 is blocked.
- The 16 MiB budget is measured in serialized UTF-8 JSON bytes, not JavaScript UTF-16 code units. Boundary regressions use multi-byte UTF-8 text and compare against Buffer.byteLength(JSON.stringify(project), "utf8").
- readProjectQuoteRevisionHistoryFromProjectFile accepts exactly 16 MiB and blocks at 16 MiB + 1 byte. appendProjectQuoteRevisionToProjectFile and importProjectQuoteRevisionHistoryFileIntoProject are checked against the final envelope after adding the history extension: an exactly 16 MiB result is accepted, while a final result one byte larger returns blocked, project: null, and history: null.
- The same exact-depth / depth-plus-one checks cover read, append and standalone import. Blocked append/import leave their input envelopes unchanged and do not add a partial quoteRevisionHistory property.
- These are domain boundary regressions for the existing JSON v2 extension; no new schema version, frontend wiring, adapter round-trip, CNC output or physical production validation is implied.

## DOM-181 — Escaped JSON string byte accounting

- The existing project-envelope resource budget measures the serialized JSON representation in UTF-8 bytes. The boundary fixture includes U+0000 and U+001F control characters (escaped as \u0000 / \u001f), LF/TAB short escapes, lone high and low surrogates (well-formed JSON.stringify escapes as \ud800 / \udc00), and a valid astral character (four UTF-8 bytes).
- The regression uses Buffer.byteLength(JSON.stringify(project), "utf8") as the byte-count oracle. Read, append and standalone import accept a final envelope of exactly 16 MiB and block a final envelope at 16 MiB + 1 byte.
- Append/import overflow is tested while the input envelope itself remains below 16 MiB; blocked results contain no project/history payload, do not add a partial quoteRevisionHistory field, and do not mutate the input.
- This is test-only evidence for the existing serializer contract. No production source/API, schema version, frontend wiring, adapter round-trip, CNC output or physical production validation is changed or claimed.


## DOM-183 — Explicit bookshelf compartment shelves

- The optional `shelves` array adds individually positioned bookshelf shelves without changing legacy `profile.shelfCount` requests. Omitted or empty `shelves` retains the existing behavior.
- Each shelf records a stable ID, left/right cavity offsets, bottom-face elevation, front offset, depth, thickness, catalog material ID, four edge-band flags and grain direction. Dimensions are normalized to 0.1 mm before geometry checks.
- A custom-shelf request must set `profile.shelfCount` to zero; the engine does not silently mix counted full-width shelves with explicit shelf geometry.
- Every shelf must fit inside the calculated inner width, height and depth, use a catalog-supported thickness, avoid every full-height divider interval, and avoid 3D volume overlap with other shelves. Touching faces are allowed.
- Each accepted shelf becomes a quantity-one Part with its measured span/depth, material identity, edge-band flags and placement metadata. The existing project Part aggregator and material-consumption summary consume these Parts without a new export or CNC claim.
- This contract describes geometric placement and material accounting only. It does not infer shelf supports, fasteners, load capacity, drilling coordinates or machine-specific operations; workshop and physical-load validation remain human responsibilities.


## DOM-184 — Manufacturer-referenced bookshelf shelf-support BOM

- Each explicit shelves[] row may optionally contain supportHardware[]. Every row requires a stable local ID, exact user-supplied manufacturer catalogue hardwareId, catalogue name, positive finite quantity, explicit unit and non-empty sourceReference (catalogue URL, document/page or part-number reference).
- The engine preserves the supplied quantity and unit verbatim. It does not derive support count from shelf width/depth, select a fitting, convert units, infer a manufacturer, or generate screw, drilling, mounting or load values.
- A nested row is linked to exactly the shelf Part that contains it. Its project BOM ID is deterministically scoped by furniture ID, shelf ID and local BOM row ID; sourcePartIds contains that exact generated shelf Part ID. The shared project hardware validator and calculateProjectHardwareBomTrace then validate and expose the same provenance.
- The source reference is recorded as user-supplied catalogue evidence; the application does not fetch or certify a manufacturer's catalogue. Unknown/empty references and invalid quantities fail closed. Omitted or empty supportHardware preserves the existing bookshelf result.
- Any resulting hardwareItems still blocks project JSON v1/CSV export until the separately owned adapters preserve the complete BOM row and Part provenance. No frontend files or adapter code are changed by this domain slice.
- Physical shelf-support selection, screw/fastener compatibility, mounting geometry, drilling coordinates, load rating and workshop validation remain human/manufacturer responsibilities.


## DOM-185 — Shelf-support hardware price provenance in quote snapshots

- A ready hardware cost line keeps two separate evidence channels: `hardwareSourceReferences` are the manufacturer/catalogue references supplied with the shelf BOM row; the user-supplied hardware price-table reference remains on the exact `ProjectCostLine.sourceReference`.
- The existing quote-summary cost line already carries that `sourceReference`; immutable quote revisions and revision comparisons copy it to `ProjectQuoteRevisionCostLineSnapshot.sourceReference`. This is intentionally separate from the BOM source map and from `ProjectQuoteLineSource.priceSourceReference`, which remains the existing roll-purchase metadata field.
- No hardware price, currency, unit conversion or source reference is inferred. If the explicit hardware price is missing, the quote remains incomplete and no quote snapshot or partial source map is returned. A hardware price row without a source reference remains compatible with the existing optional price-table contract.
- Existing quote-summary JSON/CSV, standalone revision-history JSON and revision-comparison CSV already preserve the cost-line `sourceReference`; no new source-map property, schema version or adapter implementation change is introduced.
- Regression coverage uses a real bookshelf shelf-support BOM row linked to its exact generated shelf Part, distinguishes manufacturer BOM evidence from price-list evidence, checks price-source-only revision comparison and CSV round-trip without a monetary delta, validates standalone revision-history JSON round-trip and verifies missing-price no-snapshot behavior.
- This is a quote/audit contract only. It does not certify supplier prices, manufacturer catalogue authenticity, fitting compatibility, mounting, drilling, load capacity or physical workshop safety.


## Material ve kenar bandı fiyat kaynağı revizyon karşılaştırması — DOM-187

- Malzeme tüketim satırının kullanıcı girdili fiyat kaynağı `ProjectCostLine.sourceReference` alanında korunur; revizyon source-map audit ve comparison bu alanı maliyet satırı kimliğiyle eşleştirir.
- Kenar bandı rulo satırında fiyat listesi referansı `ProjectCostLine.sourceReference` ve `ProjectQuoteLineSource.priceSourceReference` alanlarında taşınır. Kesim/rulo planının `planSourceReference` alanı ayrı kalır ve fiyat listesi revizyonuyla değişmez.
- Yalnızca fiyat kaynağı değiştiğinde source-map comparison birer material ve edge-banding provenance değişikliği raporlar; satır ekleme/silme, Part/furniture kimliği değişimi veya kısmi geçmiş üretmez.
- Bu karşılaştırma fiyatı yeniden hesaplamaz, birim/para birimi dönüştürmez ve fiyatın üretici tarafından doğrulandığını iddia etmez. Miktar, birim, currencyCode, unitPriceMinor, lineTotalMinor ve toplamlar mevcut snapshot değerlerinde kalır.
- Kaynak referansları kullanıcı girdisidir; fiziksel rulo ölçüsü, bant uyumluluğu, uygulama toleransı ve atölye standardı ayrıca doğrulanmalıdır. CNC/makine çıktısı bu sözleşmenin kapsamında değildir.


## DOM-188 — Stock-sheet purchase price-source provenance comparison

- The revision source-map audit exposes each stock-sheet purchase group's stable groupId, material/thickness identity, Part references and optional user-supplied sourceReference; stock-sheet purchase groups remain separate from quote cost lines.
- compareProjectQuoteRevisionSourceMaps now includes stockSheetGroupProvenanceComparison. It matches groups by stable groupId and reports added, removed or changed provenance, with changed fields limited to sourcePartIds and sourceReference. Price, quantity, sheet count, currency and monetary totals remain the responsibility of the existing stock-sheet group / quote comparison APIs.
- A price-source-only change is represented as one changed group with changedFields containing only sourceReference; the v2 aggregate Part-manifest comparison remains independently available and unchanged when Part membership is unchanged.
- No FX conversion, price inference, catalogue verification or production-machine data is performed. Legacy v1 snapshots retain group-level Part provenance, while aggregate manifest comparison remains explicitly unavailable unless both revisions carry schema v2.
- Physical sheet yield, saw kerf, nesting quality, supplier price authenticity and CNC/workshop suitability remain outside this domain contract and require separately supplied standards or human validation.

## DOM-189 — Standalone revision-history JSON stock-sheet provenance round-trip

The standalone quote-revision history file remains the existing v1 envelope; no schema or adapter format change is required. A validated stock-sheet purchase group's optional `sourceReference` must survive serialize → parse → restore exactly. After restore, source-map audit, source-integrity audit, source-map comparison and stock-sheet group comparison must equal their pre-export results.

The regression uses two schema-v2 stock-sheet snapshots that differ only in the user-supplied price-source reference. The restored comparison must report exactly one changed group with `changedFields: ["sourceReference"]`; the aggregate Part manifest remains comparable with no Part additions/removals, TRY currency and all material/group/grand totals remain unchanged, and the original history is not mutated. This proves provenance persistence only; it does not validate supplier authenticity, physical sheet yield, CNC output or workshop production.

## DOM-190 — Legacy stock-sheet v1 optional price provenance

Legacy quote revisions may contain a stock-sheet purchase material-cost-basis v1 group without the optional `sourceReference`. The standalone revision-history JSON v1 serializer/parser must preserve that absence exactly: do not add `null`, an empty string, a placeholder, or a guessed supplier reference. The restored group remains schema v1, and its source-map audit must report zero stock-sheet price-source references. If both compared revisions omit the field, provenance comparison reports the group as unchanged rather than inventing a source change.

This is a backward-compatibility and provenance-preservation contract only. It does not certify supplier identity, sheet yield, kerf, nesting, CNC compatibility, or physical workshop suitability.

## DOM-191 — Legacy v1 stock-sheet provenance transition

A legacy revision may have a schema-v1 stock-sheet purchase group with no sourceReference, while a later revision has an explicit user-supplied price-source reference for the same stable group. The old group must remain property-absent; the later value is reported as new provenance, not as evidence about the historical supplier.

The source-map audit reports zero stock-sheet price-source references on the legacy revision and one on the later revision. Source-map provenance comparison reports exactly one changed group with changedFields containing only sourceReference; the from snapshot must not own a sourceReference property. The stock-sheet group comparison may reconcile existing group-level Part IDs and costs, but the aggregate manifest comparison remains both-unavailable with null counts and changes because neither schema-v1 basis carries the schema-v2 aggregate Part manifest. Group-level IDs must never be promoted to an aggregate manifest.

The standalone revision-history JSON v1 round-trip preserves the missing legacy property and the later explicit value. When no other pricing input changes, stock-sheet cost, sheet count, TRY currency, category totals and grand total remain unchanged. No supplier, price, currency conversion, sheet yield, kerf, nesting or CNC data is inferred or certified.


## DOM-192 — Legacy stock-sheet provenance transition after immutable append

A validated legacy history may end with a schema-v1 stock-sheet purchase group that has no own `sourceReference` property. When `appendProjectQuoteRevision` adds a later revision carrying an explicit user-supplied source for the same group, the append must not rewrite or backfill the prior revision. The previous revision remains legacy (`sourceIntegrityVersion` absent) and the appended revision receives the existing strict marker (`sourceIntegrityVersion: 1`); both pricing snapshots may retain material-cost-basis schema v1.

The source-map audit must continue to report zero stock-sheet price-source references on the legacy revision and one on the appended revision. Source-map provenance comparison reports exactly one changed group with `changedFields: ["sourceReference"]`, while the aggregate Part-manifest comparison remains `both-unavailable` because neither basis carries the schema-v2 aggregate manifest. Group-level Part IDs, sheet count, TRY currency, stock-sheet cost and quote grand total remain unchanged. The original input history and already validated history are immutable.

The standalone revision-history JSON v1 round-trip preserves both the absent legacy property and the later explicit source, along with each revision's legacy/strict marker. This is a history-append and backward-compatibility contract only; it does not certify supplier identity, price authenticity, sheet yield, kerf, nesting, CNC compatibility or physical workshop suitability.

## DOM-193 — Multiple immutable appends preserve legacy and explicit stock-sheet provenance

A validated quote history may begin with a schema-v1 stock-sheet group that has no own `sourceReference`. A first immutable append may add an explicit user-supplied source for that group; a second append may replace it with a different explicit source. Neither append may backfill the legacy revision or rewrite the first explicit revision.

The three-revision history must preserve the original property absence, the first appended source, and the second appended source independently. The source-map audit reports per-revision source-reference counts `[0, 1, 1]` and a project total of two; the integrity audit reports one legacy and two strict revisions. Adjacent and non-adjacent source-map comparisons report exactly one changed group with `changedFields: ["sourceReference"]`. The aggregate Part-manifest comparison remains `both-unavailable` for schema-v1 material-cost bases.

The two appends must preserve revision numbers and previous-revision links, group Part identities, sheet quantity, user-entered price/currency and all monetary totals. The original history, validated history and first append remain immutable. Standalone quote-revision JSON v1 serialize/parse must preserve all three source states and reproduce the same audit and comparison results. This verifies data integrity only; it does not certify supplier identity, sheet yield, kerf, nesting quality, CNC compatibility or physical workshop suitability.



## DOM-194 — JSON v2 project-envelope append / restore / export

- A MobilyaCAD JSON v2 envelope may already contain a validated quote history whose first stock-sheet purchase group uses material-cost-basis schema v1 and has no own sourceReference property. Two appendProjectQuoteRevisionToProjectFile calls must preserve that legacy absence and the two later user-supplied source values independently; the second append is performed after a JSON stringify/parse restore.
- After the final project JSON export/parse, readProjectQuoteRevisionHistoryFromProjectFile must return the same three-revision chain. The source-map audit remains [0, 1, 1] with total two; integrity audit remains one legacy and two strict revisions; adjacent and non-adjacent comparisons report only sourceReference; schema-v1 aggregate Part-manifest comparison remains both-unavailable.
- Part IDs, sheet count, TRY currency, stock-sheet cost and quote grand total remain unchanged. The original project envelope and the first restored envelope are not mutated.
- Unknown top-level and nested metadata, including own __proto__ JSON data keys, must survive both appends and the final export/restore. Object prototypes remain unchanged and prototype pollution does not occur.
- This is a domain regression for the existing JSON v2 envelope API. It does not implement UI-owned editor startup/new/save/open integration (INT-003), adapter download wiring, CNC output, supplier verification, or physical workshop validation.


## DOM-195 — Standalone history import into an empty JSON v2 project envelope

- A validated standalone quote-history JSON v1 file containing a mixed legacy/strict revision chain may be imported only into an empty JSON v2 project envelope with the same stable projectId.
- Import preserves revision IDs, numbers, previous-revision links and each revision's own integrity-marker presence. A legacy revision must remain marker-absent; import must not backfill or upgrade it.
- After the imported project is serialized as project JSON and restored, a new immutable revision append must extend the imported chain without mutating the original target, imported result or restored input.
- Unknown top-level and nested project metadata, including own __proto__ JSON data keys, must survive import, project JSON stringify/parse, append and final restore without prototype mutation or pollution.
- Final project-history read and standalone JSON v1 export/parse must return the same full revision chain.
- Attempting to import another standalone history into the now non-empty project must return blocked, with null partial output and no mutation of the existing project.
- This verifies the existing domain import/append contract only; it does not complete UI-owned INT-003 editor startup/new/save/open integration or certify supplier, CNC or physical workshop data.


## DOM-196 — Imported mixed-version source-map and integrity audit reconciliation

A standalone quote-history JSON v1 file may contain both a legacy material-cost-basis v1 revision without an aggregate Part manifest and a strict v2 revision with an explicit aggregate Part manifest. Import into an empty matching JSON v2 project, project JSON stringify/parse restore, immutable append and final standalone export/parse must preserve source-map and source-integrity audit results.

The regression checks that the legacy revision remains manifest-unavailable while the strict revision retains its v2 Part manifest. Comparing legacy to strict must report from-unavailable; comparing strict to a later revision with no material-cost basis must report to-unavailable. Group-level Part provenance is not promoted to an aggregate manifest. After append, project-wide additive counters must reconcile with the appended revision, while unique Part/furniture/BOM totals remain set-deduplicated. The imported envelope's own __proto__ JSON data keys remain ordinary data without prototype mutation or pollution.

This is a domain persistence/audit regression only. It does not alter the project-file schema, frontend startup/save/open integration, adapters, supplier evidence, CNC output, sheet yield, kerf or physical workshop validation.


## 26 Kasım 2026 — DOM-197: Bağımsız özel panel ailesi

Kaynak: `domain/production/panelConstruction.ts`

Çağrı: `calculatePanelConstruction({ schemaVersion: 1, family: "panel", furniture, profile, materials })`.

- `furniture` açıkça `id`, `name`, `widthMm`, `lengthMm`, `thicknessMm`, `quantity`, `material` ve isteğe bağlı `materialId` taşır.
- `profile`, dört dış kenar için boolean `edgeBanding` ve `length | width | none` damar yönünü zorunlu kılar.
- Ölçüler mm'dir ve 0.1 mm'ye normalize edilir. Adet pozitif güvenli tam sayıdır; varsayılan adet, ölçü, konum veya birleştirme yöntemi üretilmez.
- Her istek tek bir `<furnitureId>-panel` Part satırı üretir; `quantity` aynı Part satırında korunur. Parça `group: "panel"`, malzeme kimliği, kenar bantlama ve damar yönünü taşır.
- `materialId` verilirse katalogda aynı kimlik ve gerçek kalınlık bulunmalıdır; yoksa istek bloklanır. Kimlik verilmeyen legacy serbest metin malzeme adı aynen korunur.
- Aile, proje üretim agregatöründe `family: "panel"` olarak desteklenir. Part satırı mevcut net alan/hacim, kenar bantlama, Part snapshot ve nesting domain akışlarına temel veri sağlar.
- Açık dikdörtgen geçiş açıklıkları mevcut `panelCutouts` isteğiyle tam Part kimliğine bağlanabilir. Kesit geometrisi net tüketimde hesaplanır; mevcut export adapter'ı bu geometriyi kayıpsız taşıdığı kanıtlanana kadar `canExport` kapalı kalır.
- Bu modül yerleşim, bağlantı, ayak/taşıyıcı, kenar profili, fire, levha yerleşimi, delik, CNC koordinatı veya makine postprocessor'ı üretmez. Tezgâh/raf gibi gerçek kullanım için destek ve montaj güvenliği ayrıca tasarımcı/atölye tarafından doğrulanmalıdır.

**Frontend entegrasyon sözleşmesi (UI-owned):** Özel panel oluşturma akışı `family: "panel"` ve yukarıdaki açık ölçü/adet/malzeme/kenar/damar alanlarını gönderir; sonuçta `parts[0]` ve `overallDimensionsMm` tüketilir. `panelGeometry` mevcut adapter'larda desteklenmiyorsa kesitli Part için dışa aktarma engeli kullanıcıya görünür olmalıdır. Bu turda `frontend/**` değiştirilmemiştir.

## Özel panel Part snapshot ve nesting sözleşmesi

- `panel` ailesi üretim raporunda tek kararlı Part kimliği (`<furnitureId>-panel`), mm ölçüleri, açık adet, katalog malzeme kimliği, kalınlık, damar yönü ve dört kenar bantlama bayrağı üretir.
- `createProjectSheetNestingBatches`, seçilen dikdörtgen özel paneli yalnızca aynı `materialId` + normalize kalınlık için kullanıcı tarafından tanımlanmış levha grubuna aktarır. Part kimliği, genişlik/uzunluk/kalınlık, quantity ve grain yönü nesting girdisinde korunur.
- Proje Part snapshot'ı seçilen ve seçilmeyen tüm Part kayıtlarını kaynak sırasıyla saklar. Böylece seçilmeyen panelin malzeme, ölçü, adet, damar ve kenar bantlama verileri de snapshot karşılaştırmasında görünür kalır.
- Bu sözleşme yalnızca doğrulanmış dikdörtgen nesting girdisini kapsar; yerleşim optimizasyonu, kesitli panel nesting'i, adapter round-trip veya CNC/postprocessor uyumluluğu iddiası değildir. Kesit geometrisi mevcut fail-closed kapısında kalır.


### 2.7 Özel panel değişiklikleri ve kayıtlı kesim planı freshness

Kaynaklar: `domain/production/panelConstruction.ts`, `projectProduction.ts`, `projectSheetCutPlan.ts` ve `projectSheetCutPlanFreshness.ts`.

- `family: "panel"` isteği açık mm genişlik/uzunluk/kalınlık, pozitif adet, malzeme kimliği/etiketi, dört kenar bandı ve damar yönüyle tek `<furnitureId>-panel` Part satırı üretir. Katalog kimliği verilmişse gerçek kalınlık katalogda bulunmalıdır.
- `createProjectSheetNestingBatches` tam proje Part snapshot'ını (seçilen ve hariç tutulan kayıtlar) üretir; bu snapshot JSON v2/v3 kesim planı zarfında saklanır.
- `validateProjectSheetCutPlanFreshness` JSON v2/v3 için güncel tam proje snapshot'ını kayıtlı snapshot ile kanonik olarak karşılaştırır. Özel panelin ölçüsü, adedi, malzeme adı/kimliği, kalınlığı, damar yönü, kenar bantlama bayrakları veya başka bir Part alanı değişirse plan `stale` olur; `result` ve `json` null kalır. Hariç tutulan özel paneldeki değişiklik de aynı şekilde stale üretir.
- JSON v2/v3 freshness çağrısında mevcut kullanıcı seçimi `currentSelectedPartIds` zorunludur. Seçim sırası/kapsamı değişirse yine stale döner. JSON v1 legacy planlarında tam proje snapshot'ı bulunmadığından yalnızca kayıtlı seçili kaynak Part'lar karşılaştırılır.
- Bu doğrulama yalnızca kaydedilmiş makine-bağımsız kesim planının mevcut domain Part verisiyle eşleşmesini sağlar. Kesitli geometri nesting/export adapter'ında desteklenmiyorsa export fail-closed kalır; CNC koordinatı, makine standardı veya fiziksel üretim güvenliği doğrulaması değildir.


## DOM-200 — özel panelden kullanıcı fiyatlı teklif revizyonuna domain sözleşmesi

**Kaynak akışı:** calculateCabinetProjectProductionWithDiagnostics içindeki açık family panel isteği tek kararlı furnitureId-panel Part üretir. calculateProjectPricedConsumptionSummary bu Part'ı katalog materialId + gerçek thicknessMm + m2 anahtarıyla fiyatlar; miktar, projectMaterialSummary tarafından quantity ağırlıklı net yüz alanıdır. Fiyat girdisi kullanıcıya aittir: unitPriceMinor, currencyCode, sourceReference ve fiyat listesi kimliği/sürümü/geçerlilik tarihleri açıkça sağlanmalıdır.

**Teklif/revizyon sözleşmesi:**
- Teklif satırı quantity net m² tüketimini, unitPriceMinor kullanıcı fiyatını ve lineTotalMinor yuvarlanmış satır tutarını taşır; lineSources aynı maliyet satırını resourceType material, resourceId, unit m2 ve kaynak Part ID listesiyle eşleştirir.
- materialCostBasis: { basis: net-consumption } kullanıldığında panel maliyet temeli ile teklif material kategori/genel toplamı aynı kaynaktan uzlaştırılır. Hazır snapshot v2 zarfında bu temel, fiyat para birimi ve kaynak sayısıyla immutable saklanır.
- Yeni ölçü/adet/katalog malzeme değişikliği yeni üretim raporu ve yeni kullanıcı fiyat tablosu/sürümüyle yeni teklif snapshot'ı üretir. Önceki revizyonun fiyatı, miktarı, toplamı ve kaynak Part ID'si sonradan değiştirilmez.
- Aynı materialId için yanlış kalınlık fiyatı legacy fiyat olarak otomatik seçilmez; eksik/eşleşmeyen fiyat incomplete döndürür, costSummary ve revizyon snapshot'ı üretmez. Partial monetary total sunulmaz.
- Proje JSON v2 quote revision append ve standalone history JSON serialize/parse akışı, revision ID/number/previous link ve kaynak satırı eşlemesini korur.

**Otomatik kabul testi:** domain/production/projectCustomPanelQuoteRevision.test.mjs iki gerçek özel panel raporunu 2.4 m² × 1,250 = 3,000 minor TRY ve 3.78 m² × 1,400 = 5,292 minor TRY olarak karşılaştırır; aynı Part ID kaynağını, farklı katalog sürümlerini, immutable ilk snapshot'ı ve iki revizyon JSON round-trip'ini denetler. 36 mm fiyatın 38 mm panele uygulanmasını ve eksik fiyatla revizyon oluşmasını reddeder. VERIFIED for implementation [2a226df4108f6d8233b93b78839a65e07ce8ffd0](https://github.com/Taylan789/MobilyaCAD/commit/2a226df4108f6d8233b93b78839a65e07ce8ffd0): CI [#45906549744](https://github.com/Taylan789/MobilyaCAD/actions/runs/45906549744) SUCCESS; QA [#45906549666](https://github.com/Taylan789/MobilyaCAD/actions/runs/45906549666) SUCCESS (389 frontend + 841 domain; DOM-200 tests #107–108); Pages [#45906549742](https://github.com/Taylan789/MobilyaCAD/actions/runs/45906549742) SUCCESS and deployment log confirms pages_build_version=2a226df4108f6d8233b93b78839a65e07ce8ffd0 at https://taylan789.github.io/MobilyaCAD/.

**Sınırlar:** Bu test UI save/open, adapter JSON v1/CSV, cutout-aware fiyat, nesting yerleşim optimizasyonu, CNC/postprocessor veya fiziksel atölye uygunluğu sağlamaz. Kesitli panelin export blocker'ı kaldırılmaz; gerçek makine/atölye doğrulaması yapılmış sayılmaz.


## Kesitli özel panelin teklif alanı — DOM-201

- `calculateCabinetProjectProductionWithDiagnostics` içindeki özel panel Part'ına bağlanan `panelCutouts` geometrisi, `panelGeometry.netFaceAreaMm2` değerini dış yüz alanından yalnızca açıkça tanımlanmış dikdörtgen açıklık alanlarını çıkararak hesaplar.
- `calculateProjectMaterialConsumptionSummary`, `panelGeometry` bulunduğunda dikdörtgen bounding area yerine doğrulanmış net yüz alanını kullanır; Part `quantity` değeri bu net alanı ağırlıklandırır. Ölçüler mm, fiyat miktarı m² olarak kalır.
- Teklif fiyatı yalnızca kullanıcı tarafından sağlanan exact `materialId` + gerçek panel kalınlığı + `m2` birim fiyatından gelir. Teklif `lineSources` kaydı maliyet satırını aynı kararlı Part ID'sine bağlar; fiyat, para birimi veya kesit boşluğu varsayılmaz.
- Kabul regresyonu: 2000 × 600 × 38 mm, açık 400 × 300 mm açıklık, Part quantity 2 ve açık 1,250 minor TRY/m² fiyatı için net tüketim 2.16 m², toplam 2,700 minor TRY olmalıdır. Kaynak `custom-worktop-panel` olarak kalır.
- Kesitli panel `panelGeometry` taşıdığı sürece `canExport` false ve JSON v1/CSV export blocker korunur. Bu test nesting/CSV/JSON adapter desteği, CNC işlemi veya fiziksel üretim onayı sağlamaz.

## DOM-202 — Kesit geometrisi fail-closed teklif ve revizyon kapısı

- Her `panelCutouts` kaydı tam olarak mevcut bir üretim Part kimliğine bağlanmalı; aynı Part için yinelenen geometri, bulunmayan Part, desteklenmeyen alan veya geçersiz şema reddedilir.
- Açıklık ölçüleri ve konumları sonlu, pozitif mm değerleri olmalı; açıklık panel sınırının içinde kalmalı ve diğer açıklıklarla kesişmemeli veya kenar/köşe teması yapmamalıdır.
- Geometri dış genişlik, uzunluk ve kalınlığı normalize edilmiş üretim Part ölçüleriyle; dış kenar bantlama bayrakları da Part kenar bayraklarıyla birebir eşleşmelidir.
- Herhangi bir hata `invalid-panel-geometry` tanısı üretir, proje raporunu `blocked` yapar ve tüm `result` parça listesini null bırakır. Başka geçerli Part veya fiyat satırı olsa bile kısmi üretim/teklif sonucu döndürülmez.
- Bloklu rapor `createProjectQuotePricingSnapshot` için `blocked` döndürür; snapshot null, para birimi null, `lineSources` boş ve `costSummary` null kalır. Bu girdiden proje teklif revizyonu eklenemez.
- Bu kapı, DOM-201'deki geçerli kesit fiyatlamasını değiştirmez. Geçerli `panelGeometry` için JSON v1/CSV adapter kayıpsızlık kanıtı gelene kadar `canExport=false` korunur.
- Bu domain regresyonu nesting optimizer, CNC/postprocessor, makine koordinatı veya fiziksel atölye uygunluğu iddiası değildir.

## DOM-203 — Kesit iç kenar bandı tüketimi ve teklif kaynak uzlaştırması

- Açık `panelCutouts` geometrisindeki her açıklık kenarı, yalnızca kendi `edgeBanding` boolean değeri `true` ise tüketim üretir. Dış panel kenarları bantlı değilken de açıklık iç kenarları için yönsel `edgeBandingAssignments` verilebilir.
- `edgeBandingByEdge` yön override'ı aynı Part üzerindeki aynı yönlü bütün bantlı dış ve iç kenarlara uygulanır. Birden çok açıklığın aynı yöndeki kenar uzunlukları toplanır; Part `quantity` hem toplam uzunluğa hem kenar adedine bir kez uygulanır. Açıklık kimliği bazlı farklı malzeme ataması bu sözleşmede desteklenmez.
- `calculateProjectEdgeBandingConsumptionSummary` sonuçları exact `edgeBandingId`, yön ve açık `mm`/`m` birimiyle gruplar. `m` seçimi yalnızca açık 1000'e bölme dönüşümüdür; mm ve m fiyatları birbirinin yerine kullanılamaz.
- Fiyat tablosu her kaynak kimliği/birimi için açık kullanıcı `unitPriceMinor`, `currencyCode` ve `sourceReference` sağlamalıdır. Fiyatlı satır `edgeDirection` ve kararlı `sourcePartIds` taşır; quote snapshot ve immutable revision-history JSON round-trip aynı fiyat kaynağını ve Part izini korur.
- Bir iç kenar bandı fiyatı eksik veya yanlış birimdeyse tüm fiyatlı tüketim `incomplete` olur; `snapshot`, `costSummary` ve `lineSources` kısmi sonuç vermez. Varsayılan fiyat veya birim dönüşümü uydurulmaz.
- Kabul regresyonu `domain/production/projectEdgeBandingQuoteRevision.test.mjs` içinde gerçek özel panel proje agregatörünü kullanır: iki açıklıkta 700 mm üst, 300 mm sol ve 200 mm sağ iç kenar / panel; quantity 2 ile sırasıyla 1.4 m, 600 mm ve 400 mm fiyat miktarı. Her satırın kullanıcı fiyatı, kaynak referansı, edgeDirection ve aynı `custom-worktop-panel` Part ID'si teklif revizyon JSON round-trip'inde doğrulanır.
- `panelGeometry` ve `edgeBandingByEdge` mevcut JSON v1/CSV adapter'ında kayıpsız taşınmadığından `canExport=false` kalır. Bu domain testi CNC/postprocessor, kesim yolu, nesting veya fiziksel atölye güvenliği doğrulaması değildir.

## DOM-204 — Kesit iç kenar bandı ataması ve JSON v2/v3 kesim planı freshness

- createProjectSheetNestingBatches tam proje Part snapshot'ını seçim uygulanmadan önce üretir. Nesting seçimi yalnızca dikdörtgen Part'ları içerse bile hariç tutulan kesitli özel panel snapshot'ta kalır.
- createProjectPartSnapshot her Part kaydını kanonik JSON olarak saklar; panelGeometry.cutouts[].edgeBanding iç kenar bayrakları ve edgeBandingByEdge katalog kimliği/birimi bu kaydın parçasıdır.
- validateProjectSheetCutPlanFreshness JSON v2/v3'te tam proje snapshot'ını karşılaştırır. Hariç kesitli Part'ın iç kenar bandı katalog kimliği, açık mm/m birimi veya cutout kenar bayrağı değiştiğinde kayıtlı plan stale olur; result ve json null kalır.
- Aynı proje ve aynı currentSelectedPartIds ile değişmeyen v2/v3 plan fresh kalır. JSON v3 stockSheetSource metadata'sı giriş dosyasında korunur; freshness kontrolü kaydedilmiş JSON'u değiştirmez.
- Regresyon domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs gerçek proje üretim agregatörünü kullanır: bir dikdörtgen panel nesting'e seçilir, kesitli özel panel hariç tutulur ancak tam snapshot'a girer. Assignment ID, unit ve cutout edge flag değişiklikleri v2/v3 freshness'i stale yapar.
- Bu doğrulama kesitli paneli nesting'e dahil etmez. panelGeometry ve edgeBandingByEdge mevcut JSON v1/CSV adapter'ında kayıpsız desteklenmediğinden canExport=false ve export blocker'ları korunur. CNC/postprocessor, makine standardı veya fiziksel atölye doğrulaması değildir.

## DOM-205 — Kesit iç kenar bandı değişikliklerinde downstream kesim planı export kapısı

- createFreshProjectSheetCutPlanExport, kaydedilmiş JSON v2/v3 planları için freshness doğrulamasını tüketen tek ready-export kapısıdır. Kaydedilmiş tam proje snapshot'ındaki hariç kesitli Part'ın iç kenar bandı katalog kimliği, açık mm/m birimi veya cutout kenar bayrağı değişmişse freshness stale olur; export status=blocked, result=null ve json=null döndürür.
- DOM-205 regresyonu aynı gerçek iki-panel proje fixture'ını JSON v2 ve v3 için kullanır. Değişmeyen plan freshness/export kapısından geçer; üç farklı cutout edge-band değişikliği, testte adapter kapısı kontrollü olarak açılmış olsa dahi downstream export'u stale nedeniyle durdurur.
- Aynı test gerçek üretim raporunu da kullanarak mevcut panelGeometry ve edgeBandingByEdge export blocker'larının korunduğunu doğrular. Test-only override yalnızca freshness katmanını izole eder; ürünün canExport değerini değiştirmez.
- JSON v1 legacy planları okunabilir kalır ancak ready-export kapısından geçmez. Mevcut JSON v1/CSV adapter'ının kesit geometri ve yönsel kenar bandı alanlarını kayıpsız taşıdığı iddia edilmez; adapter desteği kanıtlanana kadar fail-closed davranış korunur.
- Otomatik kabul testi: domain/production/projectSheetCutPlanCutoutEdgeBandingFreshness.test.mjs. CNC/postprocessor, makine standardı veya fiziksel atölye uygunluğu doğrulaması değildir.

## DOM-206 — Hariç kesitli Part açıklık geometrisi ve JSON v2/v3 freshness

- `createProjectPartSnapshot` her üretim Part kaydını kanonik JSON olarak saklar; `panelGeometry.cutouts[]` içindeki açıklık kimliği, x/y konumu, width/length ölçüleri ve kenar bayrakları tam Part snapshot'ının parçasıdır.
- Nesting seçiminden hariç tutulan kesitli Part'ta yalnızca x, y, width veya length alanlarından biri değişse bile `compareProjectPartSnapshots` farkı görür ve `validateProjectSheetCutPlanFreshness` JSON v2/v3 planını stale yapar. Downstream `createFreshProjectSheetCutPlanExport` kapısı `blocked`, `result=null`, `json=null` döndürmelidir.
- DOM-206 testi gerçek iki-panel proje agregatörünü kullanır; değişmeyen v2/v3 fresh kalır, dört geometri alanının her biri ayrı değiştirildiğinde freshness ve downstream export stale/null davranışını doğrular.
- Test-only adapter override yalnızca freshness davranışını izole eder. Gerçek raporun `panelGeometry` ve `edgeBandingByEdge` blocker'ları korunur; kesitli geometri JSON v1/CSV adapter'ında destekleniyor sayılmaz.
- Bu sözleşme makine-bağımsız freshness kontrolüdür; nesting'e kesitli panel eklemez, CNC koordinatı/postprocessor veya fiziksel atölye güvenliği doğrulaması değildir.


**DOM-206 doğrulaması:** Implementation [4b72a34cf35eb677a6518be69d27da11db0562a2](https://github.com/Taylan789/MobilyaCAD/commit/4b72a34cf35eb677a6518be69d27da11db0562a2); CI [#45942934395](https://github.com/Taylan789/MobilyaCAD/actions/runs/45942934395), QA [#45942934439](https://github.com/Taylan789/MobilyaCAD/actions/runs/45942934439) ve exact-SHA Pages [#45942934489](https://github.com/Taylan789/MobilyaCAD/actions/runs/45942934489) başarılı. 407 frontend + 848 domain testi geçti; gerçek kesit geometri adapter blocker'ları değişmedi.


## DOM-207 — Hariç kesitli Part açıklık listesi freshness

- `panelGeometry.cutouts[]` proje Part snapshot'ının parçasıdır. Açıklık ekleme veya silme, açıklık kimliğini değiştirme ve aynı açıklıkların sırasını değiştirme, nesting seçiminden hariç tutulan kesitli Part'ın üretim verisini değiştirir.
- JSON v2/v3 kaydedilmiş planında değişmeyen proje fresh kalır. Bu dört liste değişikliğinin her biri `validateProjectSheetCutPlanFreshness` sonucunu `stale` yapmalı; `createFreshProjectSheetCutPlanExport` ise `blocked`, `result=null`, `json=null` döndürmelidir.
- DOM-207 regresyonu gerçek iki-panel proje agregatörünü kullanır; dikdörtgen Part seçili kalır, kesitli özel panel tam proje snapshot'ında hariç Part olarak korunur. Test-only adapter override yalnızca freshness kapısını izole eder; gerçek üretim raporundaki `panelGeometry` ve `edgeBandingByEdge` export blocker'ları ayrıca doğrulanır.
- JSON v3 stock-sheet source metadata ve kaydedilmiş JSON değişmez. Bu dilim kesitli geometriyi nesting'e veya JSON v1/CSV adapter'ına eklemez; mevcut fail-closed davranış sürer.
- CNC koordinatı, postprocessor veya fiziksel atölye uygunluğu iddiası değildir; makine/operatör doğrulaması ayrı gereklidir.


**DOM-207 doğrulaması:** Implementation [395fe2f5f41205f3291cc77bcdf5fcd395d67d6e](https://github.com/Taylan789/MobilyaCAD/commit/395fe2f5f41205f3291cc77bcdf5fcd395d67d6e); exact-SHA CI [#45948449800](https://github.com/Taylan789/MobilyaCAD/actions/runs/45948449800), QA [#45948449810](https://github.com/Taylan789/MobilyaCAD/actions/runs/45948449810) ve Pages [#45948449825](https://github.com/Taylan789/MobilyaCAD/actions/runs/45948449825) başarılı. QA 408 frontend + 849 domain testi geçti; DOM-207 #666 başarılı. İlk denemede yalnızca test fixture'ı, kaldırılan açıklığın tek sağ-kenar bandı eşlemesini de kaldırdığı için blocked olmuştu; fixture düzeltildi, runtime domain kodu değişmedi. Pages `pages_build_version` değeri implementation SHA ile eşleşir.


## DOM-208 — Hariç kesitli Part geometri şeması, pano ölçüsü ve dış kenar freshness

- `createProjectPartSnapshot` tam üretim Part kaydını kanonik JSON olarak saklar. Hariç tutulan kesitli Part için `panelGeometry.schemaVersion`, `widthMm`, `lengthMm`, `thicknessMm` ve `outerEdgeBanding` alanları da snapshot kapsamındadır.
- Kaydedilmiş JSON v2/v3 snapshot'ında `panelGeometry.schemaVersion` değişirse mevcut üretim raporuyla karşılaştırma `stale` olmalıdır. Snapshot metadatası değişikliği özgün kayıtlı JSON'u veya JSON v3 `stockSheetSource` bilgisini değiştirmez.
- Pano genişliği, uzunluğu veya kalınlığı üretim Part'ı ve kesit geometrisinde birlikte, geçerli katalog/ölçü girdisiyle değiştirildiğinde eski v2/v3 planı stale olur. Dış kenar bant metadata'sı da Part'ın `edgeBanding` bayrakları ve `panelGeometry.outerEdgeBanding` birlikte değiştirildiğinde snapshot farkı üretir.
- Üretim girdisinde desteklenmeyen geometri şeması, eksik `outerEdgeBanding`/açıklık listesi, Part ile uyuşmayan pano ölçüsü, Part kenar bayraklarıyla uyuşmayan dış metadata veya bilinmeyen alan bulunursa üretim raporu `blocked`, `result=null`, `canExport=false` olmalıdır. Kısmi Part listesi döndürülmez.
- Geçerli değişiklikte `validateProjectSheetCutPlanFreshness` stale; `createFreshProjectSheetCutPlanExport` blocked, `result=null`, `json=null` döndürür. Geçersiz güncel geometri ise freshness/export akışına ready rapor olarak sokulmaz; üretim kapısında fail-closed kalır.
- DOM-208 regresyonu gerçek iki-panel proje agregatörünü kullanır: dikdörtgen Part nesting'e seçilir, kesitli özel panel hariç bırakılır ama tam snapshot'ta kalır. JSON v2/v3, değişmeyen plan, boyut/kenar metadata mutasyonları, kayıtlı schema metadata değişikliği ve altı geçersiz geometri girdisi denetlenir.
- Test-only adapter override yalnızca freshness katmanını izole eder. Gerçek `panelGeometry` ve `edgeBandingByEdge` JSON v1/CSV export blocker'ları korunur. Kesitli panel nesting/adapter desteği, CNC/postprocessor, makine standardı veya fiziksel atölye uygunluğu iddia edilmez.


**DOM-208 doğrulaması:** Implementation [1b92a3fb5af1e29d0d1bb396947fae29fada88f6](https://github.com/Taylan789/MobilyaCAD/commit/1b92a3fb5af1e29d0d1bb396947fae29fada88f6); exact-SHA CI [#45953383797](https://github.com/Taylan789/MobilyaCAD/actions/runs/45953383797), QA [#45953383660](https://github.com/Taylan789/MobilyaCAD/actions/runs/45953383660) and Pages [#45953383663](https://github.com/Taylan789/MobilyaCAD/actions/runs/45953383663) SUCCESS. QA: 412 frontend + 850 domain tests, DOM-208 #667; 36 lint warnings / 0 errors; production build and production-only audit (0 vulnerabilities) passed. Pages deployment log confirms exact SHA at https://taylan789.github.io/MobilyaCAD/.


## DOM-209 — bounded canonical Part snapshot

The version-1 `projectPartSnapshot` envelope is bounded to **8 MiB UTF-8** after JSON string escaping, including entry IDs and array/object framing. Canonical Part records are also bounded during traversal, and nested object/array depth is limited to **64 containers** (the Part root counts as level 1). The byte budget is checked incrementally while canonical JSON is built; validation checks the escaped snapshot-entry budget before parsing its embedded JSON string.

An over-limit or over-depth snapshot is rejected as a whole. `createProjectPartSnapshot` does not return a partial list, and `serializeProjectSheetCutPlanJson` returns `status: "blocked"` with `json: null` before producing cut-plan JSON. Existing valid JSON v2/v3 snapshot fixtures remain supported under these limits. This guard does not add cutout nesting, JSON v1/CSV adapter support, CNC output, machine coordinates, or physical-production approval.


## DOM-210 — bounded Part snapshot failure through the project and saved-plan consumers

- The regression starts from the real two-panel production report: the rectangular MDF Part is selected for nesting and the cutout worktop Part is excluded. The excluded Part remains part of the canonical full-project snapshot.
- An oversized metadata field attached to the excluded Part must make createProjectSheetNestingBatches return blocked, result=null, and no projectPartSnapshot. The downstream createProjectSheetCutPlan must also return blocked, result=null, and json=null; no selected-only or partial snapshot may escape.
- Previously saved JSON v2 and v3 plans remain fresh against the unchanged production report. When the current excluded Part exceeds the 8 MiB UTF-8 snapshot envelope budget, both v2 and v3 freshness checks return blocked, result=null, and json=null.
- The saved-plan export test uses a test-only adapter-ready override solely to reach the full-project freshness gate. The real production report's unsupported panelGeometry / edgeBandingByEdge adapter blockers remain in force; this does not add JSON v1/CSV support.
- This is an automated domain regression contract, not a nesting algorithm, CNC/postprocessor, machine-coordinate or physical workshop approval.



**DOM-210 exact-SHA verification:** Implementation [1d43eb6a13fae21b79bc728256a3d08d1a2f1465](https://github.com/Taylan789/MobilyaCAD/commit/1d43eb6a13fae21b79bc728256a3d08d1a2f1465); CI [#45968038463](https://github.com/Taylan789/MobilyaCAD/actions/runs/45968038463), QA [#45968038468](https://github.com/Taylan789/MobilyaCAD/actions/runs/45968038468), and Pages [#45968038343](https://github.com/Taylan789/MobilyaCAD/actions/runs/45968038343) all SUCCESS. QA passed 418 frontend + 854 domain tests (DOM-210 #670); strict shared-domain TypeScript, production build, and production-only audit (0 vulnerabilities) passed; lint reported 36 warnings and 0 errors. Pages deployed the exact implementation SHA to https://taylan789.github.io/MobilyaCAD/.

## DOM-211 — tam 8 MiB Part snapshot sınırının gerçek geometri ve kayıtlı plan akışı

- Regresyon, iki geçerli açıklıklı gerçek kesitli panel üretim raporundan başlar. İlk açıklığın opak kimliği, tam proje Part snapshot zarfının UTF-8 JSON temsilini **tam 8 MiB** yapacak şekilde hesaplanır; açıklık geometrisi yine domain doğrulamasından geçer.
- Nesting'e yalnızca dikdörtgen Part seçilir. Hariç kesitli Part'ın uzun açıklık kimliği ve tüm `panelGeometry` metadata'sı proje snapshot'ında korunur; agregatör `ready` döner, kaynak ve hariç Part kimlikleri değişmez.
- Aynı tam sınır snapshot'ı JSON v2 ve v3 kayıtlı kesim planlarına kaydedilir. Her iki sürüm, aynı güncel üretim raporuna karşı `fresh` kalır; snapshot içindeki açıklık kimliği byte-for-byte aynı kanonik Part JSON'u olarak korunur.
- Test-only adapter-ready override yalnızca freshness/export kapısını izole etmek için kullanılır. Gerçek raporla yapılan export hâlâ `panelGeometry` ve `edgeBandingByEdge` blocker'ları nedeniyle `blocked`, `result=null`, `json=null` döner; bu test JSON v1/CSV adapter desteği iddia etmez.
- Bu dilim runtime hesaplama davranışını değiştirmez; DOM-209 sınırının tam kabul edilen ucunu gerçek üretim agregatörü ve saved-plan tüketicileri üzerinden kanıtlar. CNC, postprocessor, makine koordinatı veya fiziksel üretim onayı sağlamaz.

**DOM-211 exact-SHA verification:** Implementation [7af3969](https://github.com/Taylan789/MobilyaCAD/commit/7af39694e8fce58edde3f03425b09c5f2c567741); CI [#45977252307](https://github.com/Taylan789/MobilyaCAD/actions/runs/45977252307), QA [#45977252261](https://github.com/Taylan789/MobilyaCAD/actions/runs/45977252261) and Pages [#45977252247](https://github.com/Taylan789/MobilyaCAD/actions/runs/45977252247) all SUCCESS. QA passed 421 frontend + 855 domain tests; DOM-211 #671 passed; strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint 36 warnings / 0 errors. Pages deployment log confirms the exact SHA and https://taylan789.github.io/MobilyaCAD/.



## DOM-212 — geçerli kesit metadata'sında 8 MiB + 1 byte sınırı

- `projectPartSnapshot` tam proje Part snapshot zarfını gerçek UTF-8 JSON boyutuyla sınırlar; sınır tek bir Part'a değil bütün proje zarfına uygulanır.
- Regresyon, üretim domain'i tarafından kabul edilen kesitli panel açıklık kimliğini yalnızca 1 ASCII byte büyüterek toplam snapshot'ı tam 8 MiB + 1 byte yapar. Üretim raporu yine `ready` kalır; bu, bozuk geometri girdisi testi değildir.
- Gerçek nesting batch agregatörü `blocked`, `result: null` ve `projectPartSnapshot` olmadan döner. Cut-plan oluşturucu kısmi plan veya JSON üretmez.
- Mevcut JSON v2/v3 kayıtları, aynı oversized güncel proje ile freshness ve kontrollü freshness-export kapısından `blocked` / `null` döner; eski kayıt değişmeden kalır.
- Gerçek production export, `panelGeometry` ve `edgeBandingByEdge` adapter alanları desteklenmediği için bloklu kalır. Test override'ı yalnızca snapshot/freshness kapısını izole eder; üretime hazır adapter veya CNC desteği iddiası değildir.
- Bu dilim test/dokümantasyon kapsamındadır; CNC makine standardı, fiziksel üretim veya viewport performans ölçümü sağlamaz.


## DOM-213 — çoklu Part için ortak 8 MiB proje snapshot bütçesi

- Snapshot boyut sınırı her Part'a ayrı ayrı uygulanmış bir kota değildir; tüm Part kayıtlarının ID'leri, kanonik JSON metinleri, ayraçları ve zarf yapısı tek bir 8 MiB UTF-8 bütçesini paylaşır.
- Regresyon, her biri tek başına 8 MiB altında kalan iki ayrı, domain tarafından kabul edilmiş kesitli panel Part'ı üretir. Açıklık kimlikleri ASCII byte'larıyla büyütülür ve tam proje zarfı 8 MiB + 1 byte olacak şekilde hesaplanır.
- Gerçek nesting batch agregatörü blocked, result=null ve projectPartSnapshot olmadan dönmelidir; seçilen dikdörtgen Part kimliği korunur, iki hariç kesitli Part da excludedPartIds içinde kalır. Cut-plan oluşturucu result=null, json=null döndürür.
- Daha önce kaydedilmiş JSON v2/v3 planları baseline projede fresh kalır. İki Part'ın toplamı sınırı aştığında her iki sürüm için freshness ve kontrollü freshness-export blocked, result=null, json=null olmalıdır.
- Gerçek production export, panelGeometry ve edgeBandingByEdge adapter alanları desteklenmediği için bloklu kalır. Bu regresyon JSON v1/CSV round-trip, kesit nesting, CNC/postprocessor veya fiziksel üretim uygunluğu iddia etmez.

- Before serializing the bounded full-project snapshot, the aggregator validates the requested selection and resolves selected/excluded Part IDs. If the shared 8 MiB budget is exceeded, the blocked report retains those IDs for actionable diagnostics but returns no partial snapshot, nesting result or cut-plan JSON.


## DOM-214 — çoklu Part için tam 8 MiB snapshot sınırının kabulü

- Regresyon, iki ayrı kesitli panel Part'ının her birini tek başına 8 MiB altında tutarken tam proje snapshot zarfını tam 8 MiB UTF-8 boyutuna getirir. Eklenen baytlar iki farklı Part'ın açıklık kimliklerine dağıtılır; her iki geometri de domain doğrulamasından geçer.
- Gerçek nesting batch agregatörü ready kalmalı, seçili dikdörtgen Part'ı ve iki hariç kesitli Part'ı doğru kimliklerle taşımalı ve tam sınırdaki eksiksiz snapshot'ı döndürmelidir.
- Aynı snapshot JSON v2 ve v3 kesim planlarında kayıpsız korunmalı; iki sürüm de aynı üretim raporuyla fresh kalmalı. Kontrollü freshness-export kapısı ready döner.
- Gerçek production export yine panelGeometry ve edgeBandingByEdge adapter desteği bulunmadığından blocked kalır. Test-only override yalnızca snapshot/freshness doğrulamasını izole eder; adapter veya CNC desteği iddia etmez.
- Bu dilim mevcut runtime limitini değiştirmez; kabul edilen tam sınırın çoklu Part senaryosunda uçtan uca regresyon kanıtını ekler. Viewport performansı benchmark edilmez; CNC/atölye uygunluğu insan doğrulaması gerektirir.


**DOM-214 exact-SHA verification:** Implementation [6234eb27](https://github.com/Taylan789/MobilyaCAD/commit/6234eb27f1fdd4379f39139891dab4ddb29d57f8); CI [#46003090185](https://github.com/Taylan789/MobilyaCAD/actions/runs/46003090185), QA [#46003090291](https://github.com/Taylan789/MobilyaCAD/actions/runs/46003090291) and Pages [#46003090263](https://github.com/Taylan789/MobilyaCAD/actions/runs/46003090263) all SUCCESS. QA passed 424 frontend + 858 domain tests; DOM-214 subtest #674 passed; strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint 36 warnings / 0 errors. Pages deployment log confirms the exact SHA and https://taylan789.github.io/MobilyaCAD/.


## DOM-215 — tam-sınır Part snapshot'ının JSON v2/v3 restore ve sıralama freshness sözleşmesi

- DOM-214'ün iki kesitli Part ile oluşturduğu tam 8 MiB UTF-8 snapshot'ı JSON v2 ve v3 planlarında parse → validate → serialize → restore döngüsünden geçirilir; snapshot'ın boyutu, Part kayıtları ve v3 kullanıcı girdili levha kaynağı provenance'ı korunur.
- Güncel üretim Part nesnelerinin yalnızca JSON nesne anahtar sırası değişirse kanonik snapshot aynı kalmalı ve kayıtlı v2/v3 planı fresh kalmalıdır. Bu, nesne alan sırasının proje verisi değişikliği sayılmamasını güvence altına alır.
- Proje Part dizisinin sırası değişirse tam snapshot karşılaştırması stale dönmeli; freshness sonucu result=null ve json=null olmalı, freshness-gated export ise result/json üretmeden blocked kalmalıdır.
- Kontrol, nesting'e seçilmeyen kesitli Part'ları da içerir; bunların proje sırası ve metadata'sı freshness kapsamındadır. Gerçek panelGeometry / edgeBandingByEdge adapter export blocker'ları kaldırılmaz.
- Bu dilim yalnızca domain regresyonu ve sözleşme kanıtıdır. JSON v1/CSV adapter round-trip, CNC/postprocessor, makine koordinatı, viewport performansı veya fiziksel atölye uygunluğu iddia etmez.


## DOM-216 — restored JSON v2/v3 Part identity membership freshness

- Build a real project production report and save a selected-part cut plan as JSON v2 and v3; parse and serialize each version before checking current-project freshness.
- A newly added excluded Part must make the full-project snapshot stale even though the selected nesting scope is unchanged.
- Removing an excluded Part must also be stale; excluded Parts remain part of the saved project snapshot contract.
- Changing the stable ID of the selected Part is treated as one added identity plus one removed identity, not as the same Part.
- For all three mutations, freshness returns `stale`, preserves the saved selected Part IDs for diagnostics, and returns `result=null` / `json=null`. The freshness-gated export returns `blocked` with `freshnessStatus="stale"` and no partial result or JSON.
- The regression uses the existing full-project snapshot and export gate; it does not change runtime calculation behavior or remove the real `panelGeometry` / `edgeBandingByEdge` adapter blockers. JSON v1/CSV adapter round-trip, nesting of cutout geometry, CNC/postprocessor and physical workshop validation are not implied.


**DOM-216 exact-SHA verification — 27 Kasım 2026 17:45 TRT:** Implementation [daca116dc295ee843f9d9c452bd20a1d95d2db21](https://github.com/Taylan789/MobilyaCAD/commit/daca116dc295ee843f9d9c452bd20a1d95d2db21); CI [#46018555573](https://github.com/Taylan789/MobilyaCAD/actions/runs/46018555573), QA [#46018555482](https://github.com/Taylan789/MobilyaCAD/actions/runs/46018555482) and Pages [#46018555718](https://github.com/Taylan789/MobilyaCAD/actions/runs/46018555718) all SUCCESS. QA passed 424 frontend + 860 domain tests, including DOM-216 #675; strict shared-domain TypeScript, lint (36 warnings / 0 errors), production build and production-only audit (0 vulnerabilities) passed. Pages deployment log confirms the exact SHA at https://taylan789.github.io/MobilyaCAD/.


## DOM-217 — Excluded Part quantity and restored JSON v2/v3 freshness

- The canonical full-project Part snapshot includes every production Part, including Parts excluded from the selected nesting batch; the snapshot records the complete Part JSON, not only its identity.
- A quantity-only change on an excluded Part therefore changes the canonical snapshot and makes a previously restored JSON v2/v3 cut plan stale, even when the selected Part IDs, selected Part geometry and nesting placements are unchanged.
- After parse → serialize → restore, freshness returns `stale`, preserves the saved selected Part IDs for diagnostics, and returns no partial result or JSON. The freshness-gated export returns `blocked` with `freshnessStatus="stale"`.
- This is a domain regression contract only. It does not enable JSON v1/CSV export for `panelGeometry` or `edgeBandingByEdge`, and does not claim CNC, machine-coordinate or physical workshop validation.


**DOM-217 exact-SHA verification — 27 Kasım 2026 18:55 TRT:** Implementation [2cf8a922cf5498eb990b640a9c33aca8aa74fdc8](https://github.com/Taylan789/MobilyaCAD/commit/2cf8a922cf5498eb990b640a9c33aca8aa74fdc8); CI [#46028894378](https://github.com/Taylan789/MobilyaCAD/actions/runs/46028894378) SUCCESS; QA [#46028894306](https://github.com/Taylan789/MobilyaCAD/actions/runs/46028894306) SUCCESS — 425/425 frontend + 861/861 domain tests, DOM-217 subtest #676 passed; strict shared-domain TypeScript, production build and production-only audit (0 vulnerabilities) passed; lint 36 warnings / 0 errors. Pages [#46028894369](https://github.com/Taylan789/MobilyaCAD/actions/runs/46028894369) SUCCESS; deployment log confirms pages_build_version=2cf8a922cf5498eb990b640a9c33aca8aa74fdc8 and https://taylan789.github.io/MobilyaCAD/.


## DOM-229 — Descriptor-safe project Part snapshot input

`createProjectPartSnapshot` is an `unknown`-input boundary used by the full-project freshness contract. It now reads Part-list entries and Part IDs only through own data descriptors. Canonical JSON traversal also reads enumerable object fields and array elements through their descriptors; getter/setter-backed fields, accessor-backed array indexes, and sparse arrays are rejected without evaluating getters. Inherited IDs are not accepted.

This hardening does not change the canonical JSON format, field ordering, UTF-8 byte budget (8 MiB), or maximum nesting depth (64). Ordinary JSON-compatible Part data remains unchanged. It does not add adapter, CNC, machine-coordinate, or physical-production support.


## DOM-241B — panel-cutout geometry diagnostic provenance

All validation and numeric-safety failures produced by `calculatePanelCutoutGeometry` are registered through the shared WeakMap-backed `createSafeValidationError` factory. The project-production panel-cutout boundary reads failures with `safeThrownMessage`: registered internal messages remain actionable, while arbitrary thrown objects and Proxies are not inspected, coerced, reflected or stringified.

An invalid or hostile panel-cutout request blocks the complete project production report (`canExport=false`, `result=null`); no partial Part list is returned. This diagnostic hardening does not change panel geometry formulas, 0.1 mm normalization, Part IDs, quantity, outer/inner edge-banding totals or the existing JSON v1/CSV export blocker for `panelGeometry`. It does not define corner radii, hardware, drilling, CNC coordinates or machine postprocessor behavior; physical manufacturing remains subject to operator/manufacturer validation.


## DOM-243 — project production report outer fail-closed boundary

`calculateCabinetProjectProductionWithDiagnostics` now wraps the complete project validation, construction, reconciliation and report-assembly pipeline in one public diagnostic boundary. Unexpected failures from the root request envelope, collection iteration or late project reconciliation no longer escape as exceptions or expose arrays accumulated before the failure.

- Registered internal validation errors retain their original safe message through the shared `safeThrownMessage` registry. Arbitrary thrown objects and Proxies are never reflected, coerced, read or stringified; they receive the stable project-report fallback.
- An unexpected failure returns `status: "blocked"`, `canExport: false`, `result: null`, no supported/blocked/unsupported partial rows, and one project-level diagnostic. The strict `calculateCabinetProjectProduction` API continues to reject the blocked report.
- Regression coverage includes a hostile root request getter, a late `drawerBoxes.entries` failure after a valid furniture calculation (proving accumulated Parts are discarded), and preservation of a registered internal diagnostic.
- Normal JSON inputs, family-specific diagnostics, mm/0.1 mm normalization, quantity, Part IDs, material/edge-banding provenance and JSON v1/CSV export blockers are unchanged. This boundary does not add CNC/postprocessor output, machine coordinates or physical-production approval; those still require manufacturer/operator validation.


## DOM-248 — strict directional edge-band quote provenance

For strict quote revisions (sourceIntegrityVersion: 1), a cost line carrying edgeDirection must also carry a complete edge-band catalog source: resourceType "edge-banding", a valid resourceId, an explicit unit equal to the cost line unit, the same edge direction, and non-empty sorted source Part IDs. A directional line without the catalog identity is blocked; legacy revisions without the strict source-integrity marker remain readable for backward compatibility.

Quote revision comparisons match directional edge-band lines by exact source identity, catalog ID, unit, direction and Part provenance. A price-list sourceReference or price change with that identity unchanged is a value change; a catalog-ID or mm/m unit change is represented as a removed/added pair. Comparison remains within one explicit currency. No price, currency conversion, or unit conversion is inferred.

Regression coverage uses real production reports and explicit fixture price rows. It does not change edge-length calculations, manufacturing rules, adapters, CNC output, or physical production approval.


## DOM-249 — strict directional edge-band Part ownership

Strict quote revisions (sourceIntegrityVersion: 1) validate directional edge-band source Part IDs against the same pricing snapshot's panel Part scope. For net-consumption pricing, that scope is the union of Part IDs on production-consumption material lines. For stock-sheet-purchase pricing, it is the Part IDs in the validated stock-sheet groups. A directional edge-band source may reference a subset of that scope, but cannot claim a Part from another project or an unknown Part. Missing/foreign IDs block revision creation with no partial revision.

The existing catalog contract remains strict: resource type must be edge-banding, catalog resource ID must be present, source unit must equal the cost-line unit (mm or m), and source direction must equal the cost-line direction. Wrong resource type, missing catalog ID, unit mismatch and direction mismatch are rejected. Legacy revisions without the strict source-integrity marker remain readable and are not retroactively assigned Part ownership.

Automated regressions cover valid and foreign Part IDs for both net-consumption and stock-sheet-purchase snapshots, the four catalog metadata mismatch classes, blocked/null behavior, and legacy compatibility. No price, currency, unit conversion, geometry, adapter, CNC output or physical production approval is inferred.


## DOM-250 — strict quote source identity and panel Part ownership collisions

For strict quote revisions (sourceIntegrityVersion: 1), a panel Part listed by a net-consumption material source row may appear in only one panel-material cost row. The check is global across the snapshot: assigning the same Part to a second material catalog group, or repeating it in another row of the same group, blocks revision creation with revision: null. Disjoint Part subsets across separate material groups remain valid.

Strict source identity remains scoped to the pair (sourceType, sourceId). Reusing a sourceId for a second row is rejected even when that row supplies a different resourceId; adding the catalog resource ID to the identity key would conceal this collision. Equal textual IDs under different source types remain separate source namespaces.

Directional edge-band rows are deliberately excluded from the panel-material uniqueness set: one physical panel can legitimately be referenced by several edge directions. For stock-sheet-purchase pricing, validated stock-sheet groups remain the authoritative panel Part scope and already reject a Part repeated across groups. No price, currency, quantity, unit conversion or cost total is rewritten. Legacy revisions without the strict source-integrity marker remain readable.

Automated coverage includes disjoint material groups, cross-group Part overlap, repeated source identity with a different catalog resource ID, immutable input behavior, explicit quantity/unit/price/currency retention, and legacy compatibility. This does not verify a supplier catalogue, material composition, CNC program or physical workshop process.


## DOM-251 — field-level quote source-map provenance comparison

`compareProjectQuoteRevisionSourceMaps` continues to pair source rows by their validated `costLineId`. When a row exists in both revisions but its source provenance changes, the result now includes a deterministic `changedFields` list. It identifies changes to `sourceType`, `sourceId`, `resourceId`, `sourcePartIds`, and the other source-map provenance fields without forcing consumers to diff the full snapshots themselves.

- `changedFields` is additive and appears only on a matched row whose provenance changed; added/removed rows retain their existing shape. The persisted quote-history schema and comparison schema version do not change.
- The source-map comparison remains provenance-only. Quantity, cost-line unit, unit price, line total and currency remain the responsibility of `compareProjectQuoteRevisions`; a source/catalog/Part ownership change does not rewrite any commercial value.
- DOM-251 regression coverage changes only `sourceId`, `resourceId` and `sourcePartIds` across two consecutive strict revisions, asserts the exact field list, preserves m² quantity/price/TRY values, and verifies zero monetary delta plus immutable input history.
- This API result does not add supplier verification, adapter round-trip, CNC output or physical workshop approval.

## DOM-252 — Quote provenance diffs across history persistence

The field-level `changedFields` value is derived from validated revision source maps at comparison time; it is not stored as a second, potentially stale copy inside the revision history. A standalone quote-history v1 JSON export/import must preserve the underlying source-map snapshots so the same comparison reconstructs the same ordered field list after parsing.

The project JSON v2 extension follows the same rule: importing a standalone history into an empty project, serializing and restoring the project envelope, appending another immutable revision, and restoring again must preserve `projectId`, revision order, source-map provenance and the derived field-level diff. The project envelope remains `formatVersion: 2`; the standalone history envelope and revision-history schema remain version 1.

The regression does not persist comparison output, rewrite user-entered prices, convert units/currencies, or add frontend adapter support. Quantity, unit, unit price, line total and currency remain the monetary comparison contract. Import never overwrites a non-empty history, and append does not mutate the source project.

## DOM-253 — deterministic full quote-provenance field ordering

compareProjectQuoteRevisionSourceMaps keeps the 19 supported provenance keys in one stable order: sourceType, sourceId, sourceReference, tariffId, sourcePartIds, resourceType, resourceId, resourceUnit, edgeDirection, rollCount, rollLengthMm, purchasedLengthMm, furnitureIds, planSourceReference, priceSourceReference, hardwareId, hardwareUnit, hardwareFurnitureIds, hardwareSourceReferences.

- Each matched cost line reports only the keys whose validated provenance values differ; comparison rows remain sorted by costLineId.
- Coverage spans panel material, labor/operation tariff, directional edge-band, roll purchase, hardware BOM and user quote-adjustment rows. sourceReference remains the cost-line price/source reference; hardware BOM references remain separate.
- Mixed legacy → strict and strict → legacy revision pairs are both compared. The sourceType transition is exercised only when the receiving revision is legacy; strict source-type/category constraints are unchanged.
- The regression keeps every line total and quote category/grand total unchanged while changing selected quantity/unit/price inputs together. compareProjectQuoteRevisions remains the sole commercial-delta API; this provenance comparison performs no unit or currency conversion and invents no supplier or machine data.
- No history schema, comparison schema, project envelope version or runtime API changed.


## DOM-254 — Standalone provenance-only comparison JSON v1

serializeProjectQuoteRevisionSourceMapComparisonFile(result) and parseProjectQuoteRevisionSourceMapComparisonFile(json) persist only the validated output of compareProjectQuoteRevisionSourceMaps. The standalone envelope uses file type mobilyacad-quote-source-map-comparison and its own JSON schema version 1; it is separate from the monetary quote-comparison JSON/CSV formats.

- The file stores revision identity, source-integrity markers, manifest coverage, optional stock-sheet group provenance, line counts, reconciliation counts and source-only added/removed/changed snapshots.
- It does not store currency, quantities, units, unit prices, line totals, category deltas or monetary lineChanges. Those remain in compareProjectQuoteRevisions and its existing file/CSV contracts.
- Parsing rejects unknown/missing fields, unsupported versions, invalid revision ordering, unsorted/duplicate change IDs, inconsistent changed-field ordering, mismatched counts, unavailable-manifest Part deltas, malformed JSON and files over 1 MiB UTF-8.
- Serialization copies bounded JSON data properties only; accessors, custom prototypes, sparse/extended arrays, symbols, non-finite numbers and reflection failures fail closed without invoking getters.
- Acceptance: deterministic serialize/parse round-trip preserves provenance fields and manifest/group metadata, result immutability, zero monetary delta and separation from monetary comparison formats.
- No frontend adapter, project JSON schema, price calculation, CNC output or machine standard is changed. UI/adapter integration remains separately owned.


### DOM-254 QA düzeltmesi — 29 Kasım 2026 17:45 TRT

- İlk implementation commit 897a4cf: CI #46274474852 SUCCESS; QA #46274474859 tüm 929/929 domain testini geçti ancak strict TypeScript iki literal type hatası buldu.
- Hatalar: resourceType, mevcut ProjectQuoteLineSource union'ı olan material/edge-banding ile daraltılmamıştı; manifest added/removed değişiklik türü nesne literalinde string'e genişliyordu.
- Düzeltme: yalnızca mevcut iki resourceType değeri kabul edilir ve manifest change type literal union olarak korunur. Test/validation kuralları gevşetilmedi.
- Pages #46274474856 build artifact oluşturdu fakat exact-SHA CI/QA kapısı beklemede; başarısız QA commit'i dağıtılmadı.
- Correction commit için exact-SHA kontrolleri bekleniyor.


### DOM-254 exact-SHA verification — 29 Kasım 2026 17:47 TRT

- Implementation commit 897a4cf61c1408a50d3689472557ac66947a5737 passed CI and all 929 domain tests; strict TypeScript identified two literal-narrowing issues. No first-attempt Pages deployment occurred.
- Correction commit 20efcffdce500dcd19461198780f70dd597cb58f passed CI #46274643011 and QA #46274642994. QA: 541/541 frontend + 929/929 domain; strict shared-domain TypeScript and production build passed; lint 36 warnings/0 errors; production-only audit 0 vulnerabilities.
- Pages #46274643008 succeeded and its deploy log confirms exact pages_build_version 20efcffdce500dcd19461198780f70dd597cb58f at https://taylan789.github.io/MobilyaCAD/.
- Full dependency installation still reports 4 moderate advisories; the existing >500 kB bundle warning is unchanged. This domain contract does not claim supplier, CNC or physical workshop validation.

## DOM-255 — Mixed legacy/strict provenance comparison JSON v1 round-trip

- The standalone provenance comparison JSON v1 preserves both source-integrity directions: legacy marker absence (null) to strict marker 1, and strict 1 to legacy absence.
- Stock-sheet purchase material-cost-basis schema v1 has no aggregate Part manifest. Schema v2 carries the explicit aggregate sourcePartIds manifest. When one side lacks that manifest, the comparison preserves the exact from-unavailable or to-unavailable status and keeps Part counts/changes null; it does not infer a Part delta from legacy group rows.
- The regression serializes and parses both directions, checks exact coverage snapshots and integrity markers, and preserves an optional stock-sheet group provenance change independently of manifest availability.
- Stock-sheet group IDs are canonical JSON tuples of material ID and normalized 0.1 mm thickness ticks. The parser validates this exact identity rather than applying the simple catalog-ID character set to the tuple; malformed/non-canonical group IDs remain blocked.
- This is compatibility/serialization evidence only. It does not change revision/history schemas, calculate material or monetary values, or claim supplier, nesting, CNC, machine or physical workshop validation.


## DOM-256 — Comparable schema-v2 manifest provenance JSON v1 round-trip

- Both quote revisions carry an explicit schema-v2 aggregate Part manifest, so the provenance comparison must report `comparable` rather than an unavailable state.
- The regression verifies one retained Part, one removed Part and one added Part; IDs are emitted in deterministic lexical order and all from/to/added/removed/unchanged counts reconcile.
- The same revision pair changes the stock-sheet group's Part membership and source reference. Group-level provenance remains independently represented as one changed group with the exact ordered fields `sourcePartIds` and `sourceReference`.
- The standalone JSON v1 serializer/parser round-trips the full comparison deterministically. A tampered manifest count and an unsorted Part-delta list are rejected.
- This contract stores provenance only. It does not add prices, quantities, currency, material-cost calculations, machine coordinates or CNC readiness; physical production validation remains outside automated JSON tests.


## DOM-257 — Multi-group Part movement and aggregate manifest reconciliation

The standalone provenance comparison JSON v1 parser now reconciles changed stock-sheet group snapshots with the schema-v2 aggregate Part manifest when both revisions use stock-sheet-purchase and both manifests are comparable.

- A Part that moves from one material/thickness group to another remains present in the project-wide manifest. The comparison records the source Part membership change on both groups, while aggregate addedPartCount and removedPartCount remain zero for that Part.
- A Part appearing in only one side of the changed-group snapshots must match the aggregate manifest's exact added or removed entry. A forged group change that omits the destination group, or an aggregate add/remove pair for a moved Part, is blocked.
- Duplicate Part ownership across changed group snapshots on the same revision is rejected. This also catches a Part repeated inside one changed group's own sourcePartIds list.
- Legacy/unavailable manifests and non-stock-sheet cost bases do not gain inferred Part deltas; the existing compatibility behavior remains unchanged.
- Regression coverage builds two material/thickness groups, moves one Part between them, round-trips the standalone JSON v1 comparison, and rejects duplicate membership, missing movement evidence and a count-consistent but false aggregate delta.

This is provenance validation only. It does not recalculate material consumption, sheet yield, prices, currency, nesting geometry, CNC operations or machine output. Physical production and manufacturer/operator validation remain separate.


## DOM-258 — Added/removed stock-sheet group lifecycle and manifest availability

The standalone provenance comparison JSON v1 contract must preserve group-level lifecycle independently from project-wide Part-manifest availability.

- A comparison may contain a changed group, a newly added group and a removed group in the same revision pair. Group rows are ordered by canonical groupId; added rows carry only the target snapshot and an empty changedFields array, removed rows carry only the source snapshot and an empty changedFields array, and changed rows list the exact ordered sourcePartIds/sourceReference differences.
- A Part moved from a group that is removed to a newly added material/thickness group remains present in the project-wide Part manifest. For comparable schema-v2 manifests it is not emitted as an aggregate add/remove; only genuinely new or removed Part IDs appear in the manifest delta.
- Manifest availability is a four-state matrix: both-unavailable, from-unavailable, to-unavailable and comparable. When either side lacks the schema-v2 aggregate manifest, Part counts and changes remain null. Group-level added/removed/changed snapshots remain available and are not used to invent an aggregate Part delta.
- The regression round-trips every availability state through the standalone JSON v1 serializer/parser and rejects malformed added/removed group shapes. In the comparable case, a forged aggregate Part delta that conflicts with group membership is blocked.
- This is provenance-only validation and test coverage. It does not change quote pricing, material consumption, persisted quote revision schema, frontend adapters, geometry, nesting, CNC operations or machine output. Physical workshop validation remains separate.


## DOM-259 — Versioned stock-sheet group cardinality provenance

The standalone provenance-only comparison file keeps its outer JSON envelope at schema v1. Its optional `stockSheetGroupProvenanceComparison` now carries a separately versioned nested contract:

- New comparisons use nested `schemaVersion: 2` and include `fromGroupCount` and `toGroupCount` alongside added, removed, changed and unchanged group counts.
- The counts must reconcile exactly: `fromGroupCount = removedGroupCount + changedGroupCount + unchangedGroupCount`; `toGroupCount = addedGroupCount + changedGroupCount + unchangedGroupCount`.
- Unchanged groups remain omitted from the detailed `changes` list; their contribution is represented by the explicit unchanged count and the two full cardinalities.
- The parser continues to accept the previous nested v1 shape (no nested version and no from/to cardinality fields). Legacy files are normalized as v1 and are not presented as having cardinality checks that their data cannot support.
- Unknown nested versions, partial v2 cardinality fields, unsafe counts, and inconsistent from/to totals are rejected. Monetary values, quote currency, source Part membership, and the outer file envelope are unchanged.

This is a provenance serialization contract only. It does not add supplier prices, nesting/yield assumptions, CNC coordinates, or machine-ready output; physical machine/workshop validation remains an operator and manufacturer responsibility.


## DOM-260 — Complete stock-sheet group membership coverage (nested v3)

The outer standalone provenance comparison file remains schema v1. New stock-sheet group comparisons use nested schema v3:

- The existing `changes` array continues to contain only added, removed and changed groups. A separate, canonically ordered `unchangedGroups` array carries one snapshot for each group whose identity, Part membership and source reference are unchanged.
- The v3 parser requires `unchangedGroups.length === unchangedGroupCount`, unique sorted group IDs, no overlap with changed group IDs, and the existing from/to group-cardinality equations. Part ownership is unique across changed and unchanged snapshots on each revision side.
- When both schema-v2 manifests are comparable and use the stock-sheet-purchase basis, the union of complete group snapshots must reconcile exactly with `fromPartCount` and `toPartCount`. Aggregate added/removed Part changes are derived from complete membership maps; a Part moved between material/thickness groups remains present on both sides and is not reported as an aggregate add/remove.
- Nested v1 and v2 comparison files remain readable. They do not contain unchanged-group snapshots, so the new full-coverage count check applies only to nested v3; legacy manifest and net-consumption behavior remains unchanged.
- Missing snapshots, duplicate Part ownership, incomplete Part coverage, unsorted/overlapping group rows and inconsistent cardinalities fail closed. The existing 1 MiB standalone JSON file limit still applies.

This is a provenance and export-validation contract only. It does not change material consumption, pricing, nesting geometry, CNC coordinates, machine-specific output or physical workshop validation.

## DOM-261 — Empty stock-sheet groups and zero-Part manifests under nested v3

- A stock-sheet group may carry an empty `sourcePartIds` list when the group exists but has no assigned Parts. This exception is scoped only to stock-sheet group snapshots; other required production-consumption Part references remain non-empty.
- A schema-v2 aggregate manifest may be an empty list when no Part is assigned, including when the stock-sheet group list itself is empty.
- Nested group provenance v3 still emits exact from/to group cardinalities, deterministic added/changed/unchanged group rows and a complete empty Part-membership map.
- The standalone provenance JSON serializer/parser round-trips zero-Part groups and no-group manifests. If a file claims non-zero manifest Part counts without matching group membership, parsing remains blocked; no Part delta is inferred from empty snapshots.
- This is a data-integrity/serialization change only. It does not alter pricing, material consumption, nesting geometry, CNC operations, machine output or physical workshop validation.

## DOM-262 — Zero-Part groups across legacy and unavailable manifest states

- A legacy quote snapshot without a material-cost basis and a legacy stock-sheet purchase basis at schema v1 do not expose an aggregate Part manifest. Their comparison must report both-unavailable, with counts and changes set to null.
- When only one side has a schema-v2 stock-sheet manifest, the comparison reports from-unavailable or to-unavailable. Even an explicit empty manifest (sourcePartIds: []) on that side does not make the pair comparable.
- Nested group provenance v3 remains independently useful: it may report added/removed stock-sheet groups whose sourcePartIds are empty, while aggregate Part counts and deltas remain unavailable.
- The standalone provenance JSON v1 serializer/parser round-trips these states. A file that forges Part counts or Part changes while manifest coverage is unavailable is rejected.
- This is a compatibility/data-integrity contract only; no Part ownership, price, quantity, nesting geometry, CNC operation or machine output is inferred.

## DOM-263 — Zero-Part group sheet-count and cost revisions independent of manifest coverage

- A stock-sheet purchase group may have an empty sourcePartIds list while retaining a real user-entered sheetCount, pricePerSheetMinor, derived stockSheetCostMinor, currency and source reference.
- compareProjectQuoteRevisionStockSheetGroups compares the validated group-level sheet count, unit price and derived group cost independently from the aggregate schema-v2 Part manifest.
- When aggregate manifest coverage is missing on both sides or only one side, stockSheetManifestComparison remains both-unavailable, from-unavailable or to-unavailable; its Part counts and changes remain null. This does not suppress the independent group-level cost/quantity comparison.
- Zero-Part groups reconcile to zero Part membership counts and an empty Part-change list. They must not produce invented added, removed or moved Part IDs.
- Stock-sheet cost, material-category and grand-total deltas must reconcile with the user-entered group sheet-count and unit-price changes. No price, currency, sheet quantity or supplier reference is inferred by the comparison.
- Regression coverage exercises both-unavailable, from-unavailable and to-unavailable manifest states, including positive and negative sheet-count/cost deltas, while preserving immutable input history.
- This is a quote-revision comparison contract/test slice. It does not add pricing defaults, change material consumption, modify nesting geometry, emit CNC operations or claim machine/workshop validation.


## DOM-264 — Zero-Part stock-sheet revisions in standalone quote comparison JSON v4

- appendProjectQuoteRevision may append a stock-sheet purchase snapshot whose sourcePartIds list is empty; the appended revision keeps its user-entered sheet count, per-sheet price, derived group cost, currency and source reference.
- compareProjectQuoteRevisions retains the complete stockSheetGroupComparison when either compared revision uses stock-sheet purchase. The monetary standalone comparison file now uses schema v4 when that nested comparison is present; legacy JSON v1-v3 remain strict and unchanged.
- JSON v4 preserves group snapshots, ordered changedFields, group counts, Part counts/changes and manifest coverage. The parser checks canonical material/thickness group identity, 0.1 mm group-id normalization, empty-or-sorted unique Part IDs, positive sheet quantity, safe integer price/cost arithmetic, currency agreement, group cost/quantity deltas, category totals and grand-total reconciliation.
- If either aggregate schema-v2 manifest is unavailable, its status remains both-unavailable, from-unavailable or to-unavailable, and aggregate manifest counts/changes remain null. Group-level Part counts remain separate; an empty Part list never creates a Part ID or delta.
- Stock-sheet purchase group cost is represented by the nested group comparison rather than quote line changes. JSON v4 validation therefore reconciles material line deltas after accounting for stockSheetCostDeltaMinor; it does not double-count panel purchase costs.
- The JSON v4 import/export path fails closed for inconsistent group snapshots, changed-field lists, totals, manifest coverage or tampered group costs. It does not infer prices, quantities, supplier references, nesting geometry, CNC coordinates, machine standards or workshop safety.

This is a quote-revision append and standalone JSON compatibility slice. It does not add UI integration, CSV support, CNC output or physical workshop validation.


### DOM-264 QA correction

The initial exact-SHA QA run exposed a fixture issue: an empty quote summary intentionally removes all cost lines, while revision append requires at least one valid quote line. The zero-Part regression now keeps the ordinary non-panel quote lines and assigns an empty Part-ID list only to the stock-sheet group. The parser also preserves the pre-existing diagnostic for legacy comparisons without nested stock-sheet data.


### DOM-264 fixture-isolation correction

DOM-263 remains the original compare-only regression with an intentionally empty quote base. DOM-264 is the separate append/standalone JSON v4 regression: it retains valid non-panel quote cost lines while its stock-sheet group has an empty Part-ID list. The non-empty quote assertions belong only to DOM-264, so the two regression fixtures remain independent.


### DOM-264 parser type-safety correction

The strict manifest parser keeps the allowed change discriminators as the literal union added/removed. The implementation binds the validated discriminator to a narrowed local variable before building the typed manifest change array; this is a compile-time correction only and does not loosen runtime validation.


### DOM-264 final verification

Final implementation commit f267812cf564471ada2765bbd4c6b78fb91d358d passed MobilyaCAD CI (46330685291) and QA & Test (46330685276), including unit/shared-domain tests, shared-domain TypeScript check, lint, production build and dependency audit. GitHub Pages deployment run 46330685372 completed successfully from that exact SHA. The live test site is https://taylan789.github.io/MobilyaCAD/. These checks establish software-level quote/export integrity only; they do not certify CNC postprocessors, machine coordinates, material supplier data or physical production safety.


## DOM-265 — Zero-Part stock-sheet revisions in project JSON v2 round-trip

- A project JSON v2 quote-history append must retain a stock-sheet purchase snapshot whose aggregate manifest and stock-sheet group's `sourcePartIds` are both empty.
- Saving with JSON.stringify and reopening with JSON.parse must preserve the schema-v2 material-cost basis, canonical material/thickness group identity, sheet count, per-sheet price, derived group cost, currency and user-supplied source reference.
- The restored history remains appendable. Revision numbers and `previousRevisionId` links must remain continuous, and a subsequent save/reopen must retain every zero-Part group snapshot.
- When both revisions contain schema-v2 empty manifests, comparison remains `comparable` with zero Part counts and an empty Part-change list. The independent group comparison still preserves the actual sheet-count, unit-price and stock-sheet-cost changes.
- The project envelope remains formatVersion 2; this is a compatibility regression slice, not a schema bump. JSON v1 legacy behavior and the existing envelope size/depth limits remain unchanged.
- No Part identity, price, quantity, material supplier, nesting geometry, CNC coordinate, machine standard or physical workshop safety is inferred. Frontend wiring and adapter round-trip evidence remain separately owned.


### DOM-265 fixture correction

The first exact-SHA QA run correctly reported `sourceReference` in `changedFields`: the initial fixture used a different reference in each revision, so the production comparison correctly surfaced four changed fields rather than only sheet count, unit price and derived cost. The regression's intended scenario is a stable purchase source with changed commercial values. All three snapshots now use the same source reference, and the test asserts that reference survives project save/reopen. The comparison behavior and validation rules are unchanged.

### DOM-265 final verification

Corrected implementation commit `56f4a5a00bc0bf02b9c3a20a8e322fd597cc6165` passed CI [#46334512370](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334512370) and QA [#46334512274](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334512274): 563/563 unit + 938/938 domain tests, DOM-265 subtest #618, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities. Pages [#46334512334](https://github.com/Taylan789/MobilyaCAD/actions/runs/46334512334) deployed this exact SHA to https://taylan789.github.io/MobilyaCAD/. The first fixture correctly failed because it changed sourceReference as well as the commercial fields; the corrected fixture holds the source reference constant. This validates project-file persistence only, not CSV adapter fidelity, CNC output or physical workshop safety.


### DOM-266 — zero-Part standalone quote-history JSON import/export

The existing standalone file contract remains `fileType: "mobilyacad-quote-revision-history"`, `schemaVersion: 1`; this delivery does not introduce a schema bump. The regression path now covers two strict quote revisions whose schema-v2 stock-sheet purchase basis contains a group with `sourcePartIds: []`.

- The history is serialized and parsed through `serializeProjectQuoteRevisionHistoryFile` / `parseProjectQuoteRevisionHistoryFile`, then imported by `importProjectQuoteRevisionHistoryFileIntoProject` into an empty project-v2 envelope with the matching `projectId`.
- JSON stringify/parse of the restored project preserves the full history. A subsequent revision append continues the revision number and `previousRevisionId` chain.
- Group identity, zero Part membership, sheet count, per-sheet price, derived `stockSheetCostMinor`, currency and source reference survive. Comparison keeps Part counts and Part changes at zero while exposing the group-level commercial delta.
- A tampered group cost is rejected at standalone parse/import boundaries, and the target project remains unchanged.
- This is an import/export contract regression, not a new price engine, nesting algorithm, CNC postprocessor or machine-ready output. Supplier prices remain user-supplied; physical workshop and machine acceptance still require operator/manufacturer validation.

Exact-SHA CI [#46342594203](https://github.com/Taylan789/MobilyaCAD/actions/runs/46342594203), QA [#46342594064](https://github.com/Taylan789/MobilyaCAD/actions/runs/46342594064) and Pages [#46342594130](https://github.com/Taylan789/MobilyaCAD/actions/runs/46342594130) succeeded for implementation commit `584cd0426577e6e6390c172c8d20f85ed191e45c`; the exact SHA is deployed at https://taylan789.github.io/MobilyaCAD/.

 
## DOM-267 — Multi-group zero-Part quote history round-trip

A schema-v2 stock-sheet purchase snapshot may contain multiple material/thickness groups even when every group's sourcePartIds is empty and the aggregate sourcePartIds manifest is empty. The standalone quote-history JSON v1 export/import path and the JSON v2 project envelope must preserve every canonical group ID, group order, user-entered sheet count, per-sheet price, derived group cost, currency and optional source reference.

The regression appends two revisions with two distinct groups, deliberately supplies the group fixtures in different input orders, exports and parses the standalone history, imports it into an empty matching project-v2 envelope, then JSON-stringifies/reopens the project and re-exports the history. The canonical group order and standalone JSON must remain deterministic.

For each revision, the sum of stock-sheet group costs must equal panelMaterialCostMinor; each group cost must equal sheetCount multiplied by pricePerSheetMinor; panelMaterialCostMinor plus edgeBandingCostMinor must equal materialCategoryTotalMinor; categoryTotalsMinor.material must equal that material total; and all category totals must reconcile with grandTotalMinor. The revision comparison must report both groups in stable group-ID order, reconcile their individual cost changes with the aggregate stock-sheet/material/grand-total deltas, and retain zero Part counts and an empty Part-change list. No synthetic Part IDs or source coverage are inferred.

All amounts, currencies, sheet quantities and operator references in this regression are explicit synthetic fixture inputs, not catalogue defaults or workshop price recommendations. This contract does not complete UI-owned INT-003 editor save/open integration, adapter-owned CSV geometry/quantity round-trip, nesting optimization, CNC postprocessing, supplier verification or physical workshop validation.


## DOM-268 — Multi-group stock-sheet comparison transitions

A project quote comparison must distinguish four stable-group outcomes across two stock-sheet purchase revisions: unchanged, changed, added and removed. Group identity remains the canonical JSON tuple of material ID and normalized thickness ticks; comparison walks the sorted union of IDs. Unchanged groups increment unchangedGroupCount but are omitted from groupChanges; matched changed groups expose stable ordered field keys, while added/removed groups have no field-level diff.

The regression appends two zero-Part stock-sheet revisions to a project-v2 envelope, serializes/reopens the project JSON, and compares the restored history. It verifies all four outcomes in one comparison, canonical ordering, unchanged snapshot equality, exact changed fields, empty added/removed field diffs, and separate zero-Part ownership counts. Both schema-v2 aggregate manifests remain comparable with zero Part counts and no added/removed Part IDs. Group-level stock-sheet cost deltas must reconcile with panel-material, material-category and quote grand-total deltas; each group cost remains sheetCount × pricePerSheetMinor.

The fixture uses explicit synthetic material IDs, prices, quantities and operator source references. It does not infer catalogue prices, Part membership, nesting yield, CNC coordinates or machine standards. This is domain comparison regression coverage, not CSV adapter integration or physical workshop validation.


DOM-268 exact-SHA verification: implementation commit [2959e6736d0bdd674d0193548a2e9e2c39bc9712](https://github.com/Taylan789/MobilyaCAD/commit/2959e6736d0bdd674d0193548a2e9e2c39bc9712) passed CI [#46353792938](https://github.com/Taylan789/MobilyaCAD/actions/runs/46353792938) and QA [#46353793046](https://github.com/Taylan789/MobilyaCAD/actions/runs/46353793046): 569/569 unit + 941/941 domain tests, DOM-268 test #635, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities. Pages [#46353792919](https://github.com/Taylan789/MobilyaCAD/actions/runs/46353792919) deployed this exact SHA to https://taylan789.github.io/MobilyaCAD/.

## DOM-269 — Non-empty stock-sheet Part ownership transitions

Schema-v2 stock-sheet purchase snapshots keep both per-group sourcePartIds and one aggregate Part manifest. Revision comparison must distinguish ownership changes from aggregate membership changes: a Part present in both revisions but assigned to a different material/thickness group is **moved**, not added or removed. A Part present only in the target is added; a Part present only in the source is removed; a Part retained in the same group is unchanged.

The regression appends two revisions to a project-v2 envelope, saves/reopens the JSON, and compares multiple non-empty stock-sheet groups. It covers added, removed, moved and unchanged Part ownership, verifies stable group and Part ordering, and reconciles the per-group ownership counts:
- source count = removed + moved + unchanged;
- target count = added + moved + unchanged.

The aggregate schema-v2 manifest is checked independently. A moved Part remains present in both aggregate manifests and therefore contributes to the unchanged manifest count; only genuinely added/removed IDs appear in manifest changes. In this fixture, three Parts retain the same group ownership and one additional Part is moved, so the group-ownership unchanged count is 3 while the aggregate-manifest unchanged count is 4. Group costs and sheet counts remain reconciled with the material and quote totals.

A Part ID may belong to only one stock-sheet group within a revision. Cross-group duplicate ownership is rejected by quote snapshot/history validation; comparison fails closed and returns no partial result. These tests validate stored provenance only and do not infer Part geometry, nesting yield, machine coordinates or physical production readiness.


DOM-269 exact-SHA verification: implementation/correction commit [74dc8b57c147b2ffe5d772b092bc1b57ee7a36a9](https://github.com/Taylan789/MobilyaCAD/commit/74dc8b57c147b2ffe5d772b092bc1b57ee7a36a9) passed CI [#46360881640](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360881640) and QA [#46360881667](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360881667): 582/582 unit + 942/942 domain tests, DOM-269 test #636, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities. Pages [#46360881604](https://github.com/Taylan789/MobilyaCAD/actions/runs/46360881604) deployed the exact SHA to https://taylan789.github.io/MobilyaCAD/. The initial test expected aggregate manifest unchangedPartCount=3; QA showed 4 because the moved Part remains in both aggregate manifests. The correction changes only that assertion; group-ownership unchangedPartCount remains 3.


## DOM-270 — Standalone comparison JSON v4: non-empty Part ownership integrity

The standalone quote-revision comparison serializer emits JSON v4 when a stock-sheet group comparison is present. Non-empty ownership transitions must survive serialize/parse exactly: a Part moved between material/thickness groups remains a **moved** Part, while genuinely new and removed Parts remain separate. The aggregate manifest continues to report only actual additions/removals; a moved Part remains present on both sides.

The strict comparison reader/writer now cross-checks each added/removed/moved Part transition against the corresponding changed-group snapshots. The source and target group IDs in every Part change must match the group snapshots, and the complete expected transition list derived from those snapshots must equal the stored Part-change list. Existing aggregate manifest changes must also match the same added/removed Part IDs. A mismatch blocks both serialization and parsing atomically; no partial comparison is returned. Legacy standalone comparison JSON v1-v3 readers remain unchanged.

The regression creates two non-empty stock-sheet revisions, serializes the resulting comparison as JSON v4, parses it and checks exact equality. It also mutates a Part owner group ID, a changed-group Part snapshot and an aggregate manifest Part ID; both reader and writer must fail closed for each mutation. This validates stored provenance only; it does not infer Part geometry, catalogue prices, nesting yield, CNC coordinates or machine readiness.


DOM-270 exact-SHA verification: commit [a9d79fd544a342d38023488ff2b723b2c594a014](https://github.com/Taylan789/MobilyaCAD/commit/a9d79fd544a342d38023488ff2b723b2c594a014) passed CI [#46368737237](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368737237) and QA [#46368737315](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368737315): 585/585 unit + 943/943 domain tests, DOM-270 test #562, strict shared-domain TypeScript, lint 36 warnings/0 errors, production build and production-only audit 0 vulnerabilities. Pages [#46368737236](https://github.com/Taylan789/MobilyaCAD/actions/runs/46368737236) deployed this exact SHA to https://taylan789.github.io/MobilyaCAD/.

## DOM-271 — Full Part ownership manifest in standalone comparison JSON v4

- Newly generated `ProjectQuoteRevisionStockSheetGroupComparison` results use nested `schemaVersion: 2` and add `partOwnershipManifest` (manifest schema v1). The manifest contains deterministic `from` and `to` arrays for **every** stock-sheet group, each represented by its canonical `groupId` and sorted unique `sourcePartIds`. Empty Part lists and zero-Part groups are preserved.
- The outer standalone quote-comparison envelope remains `schemaVersion: 4`; the parser and serializer continue to accept legacy nested group-comparison `schemaVersion: 1` files without a manifest. No outer JSON version bump is required.
- Nested v2 validation checks exact from/to group cardinalities against added/removed/changed/unchanged group counts, exact membership agreement between changed group snapshots and the full manifest, and identical Part membership for groups omitted from `groupChanges` (the unchanged groups).
- Part IDs must have one owner per revision. The parser reconstructs added/removed/moved/unchanged counts and changes from the complete manifest and checks them against the stored Part counts, group changes and the separate aggregate schema-v2 manifest comparison. Missing groups, duplicate ownership, forged unchanged membership and snapshot/manifest mismatches fail closed with no partial comparison.
- Existing monetary values, units, group pricing, material-category totals and quote deltas remain unchanged. This is a versioned provenance/serialization contract, not a new pricing or nesting algorithm; it does not infer material prices, CNC coordinates, machine formats or physical production readiness.
- Frontend integration is additive: existing `stockSheetPartCounts`, `stockSheetPartChanges` and `groupChanges` remain available. A frontend consumer may read `partOwnershipManifest` for full revision-side membership; no frontend file is changed by this domain slice.

**DOM-271 exact-SHA verification:** commit [7e4a594171eb9681b8b6f764f5a74a34c844809f](https://github.com/Taylan789/MobilyaCAD/commit/7e4a594171eb9681b8b6f764f5a74a34c844809f) passed CI [#46372434161](https://github.com/Taylan789/MobilyaCAD/actions/runs/46372434161) and QA [#46372434376](https://github.com/Taylan789/MobilyaCAD/actions/runs/46372434376): 585/585 frontend + 943/943 domain tests; DOM-270 test #562 (extended with nested-v2/legacy-v1 assertions); strict shared-domain TypeScript; lint 36 warnings / 0 errors; production build; production-only audit 0 vulnerabilities. Pages [#46372434093](https://github.com/Taylan789/MobilyaCAD/actions/runs/46372434093) SUCCESS; deploy log confirms exact pages_build_version=7e4a594171eb9681b8b6f764f5a74a34c844809f at https://taylan789.github.io/MobilyaCAD/.


## Teklif revizyonu karşılaştırması — Part sahipliği manifesti sınırları

Nested group comparison schema v2, outer standalone comparison JSON v4 içinde tam Part sahipliği manifesti taşır. Her revision tarafında:

- Manifest nesnesi yalnızca schemaVersion, from ve to alanlarını içerir.
- from ve to listelerinin her biri en fazla 10.000 levha grubu içerebilir.
- Her grup yalnızca canonical JSON groupId ve sourcePartIds alanlarını taşır. Group ID, malzeme kimliği ile 0,1 mm kalınlık tick değerinden oluşan canonical JSON tuple olmalıdır.
- sourcePartIds boş olabilir; boş olmayan liste en fazla 10.000 geçerli kimlik içermeli ve alfabetik olarak sıralı, benzersiz olmalıdır.
- Aynı revision tarafında bir Part birden fazla levha grubuna atanamaz.
- Standalone JSON dosyasının toplamı UTF-8 olarak 1 MiB sınırını aşamaz. Parser ve serializer sınırı uygular; aşımda kısmi dosya/karşılaştırma döndürülmez.

Outer JSON v4 içindeki legacy nested group schema v1 dosyaları okunabilir ve aynı nested v1 biçiminde yeniden yazılabilir. Nested v1 dosyasında tam Part sahipliği manifesti bulunmaz; yalnızca değişen grup snapshot'larından tam proje sahipliği çıkarımı yapılmaz. Nested v2 ise manifest alanını zorunlu tutar.


## DOM-273 — Standalone quote-history reopen → comparison JSON v4

- The domain regression composes the standalone quote-history v1 serializer/parser with the standalone comparison JSON v4 serializer/parser. It creates two non-empty stock-sheet revisions, serializes the complete history, reopens it through `parseProjectQuoteRevisionHistoryFile`, and generates the comparison from that reopened immutable history rather than from the original in-memory object.
- The comparison must preserve moved, added and removed Part transitions, the full deterministic from/to ownership manifest (including an empty group), and the nested group-comparison schema v2 inside the outer JSON v4 envelope.
- Parsing and reserializing the reopened comparison must produce a deep-equal comparison and the same deterministic JSON text. The history envelope remains v1; no format bump or monetary calculation change is introduced.
- This is an automated domain serialization-chain test, not proof of browser download/upload or filesystem persistence. Frontend adapters, CNC output, machine compatibility and physical workshop validation remain separate and are not implied.


## DOM-274 — Reopened non-adjacent revisions and mixed manifest availability

- A comparison is requested by explicit revision IDs from one validated, append-only history. The source and target do not need to be adjacent; the target sequence must still be newer.
- Standalone history JSON v1 save/reopen must preserve all intermediate revisions while the comparison uses only the requested endpoint snapshots. Intermediate revisions are not folded into a cumulative delta.
- A stock-sheet purchase material-cost basis schema v1 retains exact per-group `sourcePartIds` but has no aggregate schema-v2 `sourcePartIds` manifest. Comparing v1 with v2 therefore marks aggregate coverage as `from-unavailable` or `to-unavailable` and keeps aggregate `counts` / `changes` null.
- Group-level Part movement/addition/removal may still be derived from the exact from/to group snapshots; it must not be presented as an aggregate manifest delta. The nested comparison schema v2 and outer comparison JSON v4 preserve this distinction through parse/reserialize.
- This contract does not infer geometry, material pricing, nesting yield, CNC coordinates or machine readiness.

## DOM-275 — Longer reopened history and deterministic unchanged groups

- A four-revision append-only history is serialized to standalone history JSON v1 and reopened before any comparison is calculated.
- The revision sequence is strict manifest v2 → legacy material-cost basis v1 → strict manifest v2 → strict manifest v2. The final two revisions contain the same Part ownership but provide their stock-sheet groups and Part IDs in reversed input order.
- Non-adjacent r1→r4 and legacy-endpoint r2→r4 comparisons use only their requested endpoint snapshots. Intermediate revisions do not contribute cumulative Part deltas.
- Strict-to-strict endpoint comparisons reconcile aggregate counts and deterministic added-Part IDs. A legacy endpoint keeps aggregate manifest coverage unavailable with null aggregate counts/changes while exact group-level Part ownership remains independently comparable.
- Repeated unchanged groups, including a zero-Part group, appear once in the complete from/to ownership manifest. Group IDs and Part IDs remain deterministically ordered; identical endpoint membership produces zero group/Part changes and the full unchanged cardinality.
- The outer comparison JSON remains v4 and the nested stock-sheet group comparison remains schema v2; parse/reserialize must preserve deep equality and byte-identical JSON.
- This is a domain regression/serialization contract only. It does not add waste/yield rates, alter material prices or production calculations, or prove browser file download, CSV adapter, CNC, machine or physical workshop behavior.


## DOM-276 — Explicit material-yield estimator

`calculateProjectMaterialYieldSummary(productionResult, yieldInputs)` consumes a validated v1 project production result and the existing quantity-weighted net material summary. Each yield input is an exact `{ materialId, thicknessMm, yieldPercent }` record.

- `yieldPercent` means net usable panel face area divided by gross purchased material area. It is not a markup percentage.
- Accepted percentages are 0.01–100.00 with at most 0.01 percentage-point precision. Inputs match exact catalogue material ID and normalized 0.1 mm thickness; no material-name, legacy-price or thickness fallback is applied.
- For a configured group, `grossAreaM2 = round6(netAreaM2 / (yieldPercent / 100))` and `wasteAreaM2 = grossAreaM2 - netAreaM2`. Integer micro-m² arithmetic uses half-up rounding.
- A missing yield or missing catalogue material ID produces a `not-configured` line with null yield/gross/waste values. If any line is unconfigured, the project-wide gross and waste totals remain null; no partial project total is exposed.
- Duplicate or unknown material/thickness inputs, invalid percentage/thickness precision, malformed or accessor-backed records, and unsafe area values block the complete result. Empty production remains `empty`.
- The source `calculateProjectMaterialConsumptionSummary` remains net-only and immutable. This first slice does not change existing priced-consumption lines, quote snapshots, project JSON, nesting, kerf, edge-band waste, CSV adapters or CNC output.

**Frontend/quote handoff:** a future UI may collect yield per material catalogue ID and panel thickness and display net/gross/waste plus the incomplete reason. The quote-pricing integration must be opt-in and preserve the current net-area cost behavior when no yield input is supplied. Persist the selected assumption in the immutable quote snapshot before presenting it as a saved quote calculation. Supplier yield values remain user-entered; physical board utilization still requires workshop validation.


## DOM-277 — Opt-in yield-priced quote and immutable pricing snapshot

User flow: A caller explicitly selects the net-consumption panel cost basis, then supplies one materialYieldInputs row for each exact catalogue material ID and panel thickness. The quote prices panel material with the gross purchased area from DOM-276; omitting yield inputs preserves the existing net-area quote path.

Request contract:
- materialCostBasis.basis must be net-consumption when materialYieldInputs is present.
- Each input contains only materialId, thicknessMm and yieldPercent. The ID and thickness must match a real production material group exactly.
- Yield is net usable panel area divided by gross purchased panel area. Accepted values remain 0.01–100.00 in 0.01 percentage-point increments; no default, supplier rate, tax, price or currency conversion is inferred.
- Missing groups produce an incomplete quote with no partial monetary total. Invalid, duplicate, unknown, accessor-backed or oversized inputs fail closed.
- stock-sheet-purchase and yield pricing cannot be combined; whole-sheet purchase already prices explicit sheet counts and must not double-count gross-area estimates.

Snapshot contract: The outer quote pricing snapshot remains schema v2. Its materialCostBasis uses nested schema v3 when yield pricing is applied and stores materialYield.schemaVersion=1, normalized explicit inputs and the complete net/gross/waste summary. The quote revision validator recomputes the integer half-up area relation, matches every Part group to exactly one panel-material quote line, and requires that line quantity to equal the saved gross area. Existing nested schema-v1 net-area and schema-v2 stock-sheet snapshots remain readable.

Rounding and limits: Area stays at 0.000001 m² with integer half-up arithmetic; the panel price unit remains the caller-supplied m2 price. This is not a nesting/kerf/sheet-count optimizer and does not price edge-band waste. Actual board utilization remains an explicit operator/supplier input and physical workshop acceptance.


## DOM-278 — Standalone quote-history JSON v1 for nested material-cost-basis schema v3

The standalone quote-history file envelope remains `fileType: "mobilyacad-quote-revision-history"`, `schemaVersion: 1`. The outer file version is independent of the nested pricing snapshot version and must not be bumped merely because a revision carries explicit yield pricing.

The regression covers one immutable history containing:
- legacy net-consumption material-cost-basis schema v1;
- stock-sheet purchase material-cost-basis schema v2, including its explicit group/cost data;
- net-consumption material-cost-basis schema v3 with user-entered material/thickness yield and the saved net/gross/waste summary.

The first legacy revision intentionally omits the later `sourceIntegrityVersion` marker. Standalone serialization, parsing, project JSON v2 import, JSON stringify/parse reopen and deterministic re-export must preserve that absence while newer appended revisions retain marker 1. The v3 yield input and gross-area material quote-line quantity must remain reconciled after every round-trip.

A tampered v3 gross-area summary must be rejected by the standalone parser and import boundary; a rejected import must leave the target project unchanged. No default yield, supplier rate or material price is inferred.

This is a domain regression for existing generic history validation/serialization; it does not add a new file version, UI yield controls, adapter-owned CSV support, nesting/kerf, CNC output or physical workshop acceptance. Exact-SHA CI [#46434040221](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040221), QA [#46434040140](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040140) and Pages [#46434040097](https://github.com/Taylan789/MobilyaCAD/actions/runs/46434040097) all succeeded for implementation `d706a3f57b11356fea424e619186cf294a225fb3`. QA passed 591/591 frontend + 961/961 domain tests, strict TypeScript, production build and production dependency audit (0 vulnerabilities); Pages deployed the exact SHA to https://taylan789.github.io/MobilyaCAD/.


## DOM-279 — Non-adjacent quote comparison and audits after yield-history reopen

The DOM-278 mixed history is now exercised beyond serialization: after standalone quote-history JSON v1 import into project JSON v2 and JSON stringify/parse reopen, the domain compares revision 1 directly with revision 3. Revision 2 remains present in the history but is not treated as a cumulative pricing delta; the comparison uses only the selected endpoint snapshots.

The regression verifies that the legacy net-consumption material line and the later explicit-yield material line compare as one changed m² line, with the later quantity equal to the saved gross-area estimate and greater than the earlier net quantity. The positive material and grand-total deltas must reconcile to the two endpoint totals; the intermediate stock-sheet revision does not inject a stock-sheet group comparison when neither endpoint uses that basis.

After reopen, the source-map audit must still report the ordered nested material-cost-basis versions `[1, 2, 3]`, with the legacy first revision's missing `sourceIntegrityVersion` represented as `null` rather than inferred. The source-integrity audit must report one legacy and two strict revisions. A direct source-map provenance comparison of revisions 1 and 3 must preserve the endpoint revision numbers, legacy/strict marker values and line counts from the audit.

This slice adds regression coverage for existing comparison/audit APIs only. It does not change quote arithmetic, material yield inputs, file schema versions, UI behavior, adapter-owned CSV behavior, nesting/kerf, CNC output or physical workshop acceptance.

### DOM-279 verification correction

The first exact-SHA QA run passed the frontend unit suite but caught an over-specific regression matcher: quote comparison preserves exact source identity, so a source-identity change can be represented as an added/removed pair rather than one `changed` row. The correction checks the legacy and yield-priced endpoint material lines directly, then verifies that the comparison's changed/added/removed rows carry both endpoint quantities. The comparison contract and production behavior are unchanged.

### DOM-279 exact-SHA verification

The corrected regression passed exact-SHA CI [#46444617662](https://github.com/Taylan789/MobilyaCAD/actions/runs/46444617662) and QA [#46444617807](https://github.com/Taylan789/MobilyaCAD/actions/runs/46444617807) for implementation `f15eb1943b4ef896bfad3797972c0de838131253`. QA passed 594/594 frontend and 961/961 domain tests, strict shared-domain TypeScript, lint, production build and production-only dependency audit (0 vulnerabilities). Pages [#46444617669](https://github.com/Taylan789/MobilyaCAD/actions/runs/46444617669) deployed that exact SHA to https://taylan789.github.io/MobilyaCAD/.

## DOM-280 — Project-v2 append/restore for yield-priced quote history

- The project JSON v2 envelope remains `formatVersion: 2`; the quote-history extension remains `schemaVersion: 1`. Nested material-cost-basis schema v3 is a snapshot version and does not require an outer project/history format bump.
- `appendProjectQuoteRevisionToProjectFile` accepts the existing v2 project envelope plus a ready immutable pricing snapshot. It derives the next revision number and `previousRevisionId` from the validated project history, returns a new frozen project, and does not mutate the supplied project.
- `readProjectQuoteRevisionHistoryFromProjectFile` is the restore boundary after JSON stringify/parse. A restored history must remain appendable; a subsequent append must preserve all earlier revisions and their exact nested snapshots.
- The regression starts with a marker-free legacy net-consumption v1 revision, a stock-sheet v2 revision and an explicit-yield v3 revision. It imports standalone history JSON v1 into project JSON v2, saves/reopens, appends two further v3 yield revisions with explicit 70% and 60% assumptions, and saves/reopens after each append.
- Acceptance: revision IDs/numbers/previous links remain continuous; nested basis versions remain `[1,2,3,3,3]`; the legacy revision's absent `sourceIntegrityVersion` is not inferred; strict revisions retain marker 1; each v3 gross-area material quote-line quantity equals its saved yield summary; the project and history inputs remain unchanged; restored history/snapshots remain deeply frozen.
- Frontend handoff: the editor must pass the complete v2 project envelope to the project-file append API and restore with the read API after save/open. It must not rebuild or discard `quoteRevisionHistory`, overwrite unknown envelope metadata, or upgrade the file version merely because a nested snapshot uses schema v3. This is a domain contract; no frontend file is changed here.
- Limits: these tests prove domain API + JSON stringify/parse behavior, not browser download/upload, filesystem persistence, CSV adapter fidelity, supplier yield correctness, nesting/kerf optimization, CNC output or physical workshop acceptance. Yield remains explicit operator input; workshop utilization requires human validation.


### DOM-280 exact-SHA verification

Implementation [7f0fc91](https://github.com/Taylan789/MobilyaCAD/commit/7f0fc91b6801b70a175ab5de96f88c24363510aa) passed CI [#46452160310](https://github.com/Taylan789/MobilyaCAD/actions/runs/46452160310), QA [#46452160019](https://github.com/Taylan789/MobilyaCAD/actions/runs/46452160019) and Pages [#46452159729](https://github.com/Taylan789/MobilyaCAD/actions/runs/46452159729) on the exact same SHA. QA passed 594/594 frontend and 962/962 domain tests, strict shared-domain TypeScript, lint (36 existing warnings / 0 errors), production build and production-only dependency audit (0 vulnerabilities). The Pages deployment log confirms `pages_build_version=7f0fc91b6801b70a175ab5de96f88c24363510aa` at https://taylan789.github.io/MobilyaCAD/.


## Teklif revizyonlarında açık malzeme verim varsayımı — DOM-281

compareProjectQuoteRevisions sonucu, seçilen iki uç revizyondan en az birinde doğrulanmış materialCostBasis.materialYield bulunduğunda opsiyonel materialYieldComparison alanını taşır. Her uç nokta basis, materialCostBasisSchemaVersion ve materialYield içerir. materialYield nesnesi; kullanıcı tarafından girilmiş malzeme/kalınlık/verim yüzdelerini ve aynı revizyonda fiyatlanan net, brüt ve fire alanı özetini korur.

- from veya to değeri null ise o revizyonda kayıtlı bir malzeme maliyet temeli yoktur.
- basis: net-consumption ve sürüm 1 ise materialYield: null legacy net tüketim anlamına gelir; %100 verim varsayılmaz.
- basis: stock-sheet-purchase ve sürüm 2 ise materialYield: null levha satın alma modelinin açık verim yüzdesi taşımadığını belirtir.
- basis: net-consumption ve sürüm 3 ise materialYield zorunludur. Yüzde, kalınlık, Part kapsamı ve net/brüt/fire alanları aynı snapshot içinde doğrulanır.
- Eksik geçmiş verisinden tedarikçi verimi, fire oranı veya varsayılan yüzde türetilmez. null/legacy durumları karşılaştırma çıktısında açıkça korunur.
- Standalone teklif karşılaştırma JSON v5 bu alanı katı şema doğrulamasıyla saklar. Önceki v1–v4 dosyaları değişmeden okunmaya devam eder; v5 içinde verim girdisi veya alan toplamı değiştirilmişse parse işlemi blocked döner.
- Bu alan fiyat farkını yeniden hesaplamaz; mevcut endpoint maliyet ve satır farklarıyla birlikte yalnızca her revizyonun kayıtlı verim varsayımını gösterir. Alan bir tedarikçi garantisi, nesting sonucu veya CNC üretim onayı değildir.


## Teklif revizyonlarında çoklu malzeme verim grupları — DOM-282

- Yeni teklif snapshot'larında verim girdileri ve özet satırları aynı deterministik kimlik sırasını kullanır: ASCII katalog `materialId`, ardından 0.1 mm hassasiyetindeki `thicknessMm`. Görünen malzeme adı sıralama anahtarı değildir.
- `materialYield.inputs[i]` ile `materialYield.summary.lines[i]` aynı malzeme/kalınlık grubunu göstermelidir. Teklif revizyonu doğrulaması ve bağımsız karşılaştırma JSON içe aktarma bu sıra uyuşmazlığını reddeder.
- Karşılaştırma `from` ve `to` alanlarında her uç revizyonun tam grup snapshot'ı korunur. Tüketici, grup kimliği küme farkından eklenen/kaldırılan grupları çıkarabilir; eksik gruba varsayılan yüzde, tedarikçi verimi veya fire oranı atanmaz.
- Bu sıralama yalnızca yeni snapshot yazımını normalize eder. Önceden kaydedilmiş v3 snapshot'ların kendi içindeki girdi/satır sırası korunur; geçerli eski kayıtlar okunurken yeniden sıralanmaz.
- Bu sözleşme maliyet farkını veya nesting sonucunu yeniden hesaplamaz; fiyat ve alan değerleri her uç snapshot'tan okunur.

## DOM-283 — Teklif karşılaştırmasında malzeme grubu değişirken Part kaynak izini koruma

- `materialYieldComparison.from` ve `to`, iki seçili revizyonun bağımsız ve tam uç nokta snapshot'larıdır; türetilmiş bir malzeme-grubu delta listesi değildir.
- Aynı stabil Part ID bir revizyonda `mdf-18@18`, sonraki revizyonda `birch-15@15` grubuna atanmışsa iki uç snapshot da kendi malzeme kimliği, kalınlığı, verim girdisi ve Part ID listesini aynen taşır. Bu durum Part ekleme/silme değil, aynı Part'ın malzeme grubu yeniden atamasıdır.
- Maliyet temeli bulunmayan eski fiyat snapshot'ı uç noktada `null` kalır. Net tüketim maliyet temeli schema v1, `materialYield: null` olarak korunur; stok levha satın alma schema v2 de `materialYield: null` taşır ve ayrı doğrulanmış `stockSheetGroupComparison` alanını gerektirir. Açık verim yalnızca net tüketim schema v3'te bulunur.
- Eski revision'daki `sourceIntegrityVersion` alanının yokluğu geriye dönük uyumluluk için yok olarak kalır; append/import işlemi bu işareti geçmişe dönük eklemez.
- Standalone teklif karşılaştırma JSON v5, no-basis / net-consumption v1 / stock-sheet v2 / explicit-yield v3 uç nokta durumlarını ve Part ID listelerini kayıpsız round-trip eder. Stock-sheet manifest kapsamı net-consumption v3 hedefinde `manifestVersion: null` ve `partCount: null` tutar; yalnızca doğrulanmış stock-sheet schema v2 manifestVersion 2 taşıyabilir. Eksik verim, tedarikçi yüzdesi veya fire oranı türetilmez.
- Bu doğrulama domain karşılaştırma API'si ve strict JSON parser/serializer kapsamındadır; browser download/upload, CSV adapter, nesting/kerf, CNC/makine uyumluluğu veya fiziksel atölye kabulü değildir.


## DOM-284 — Project JSON v2 restore sonrası uzak revizyon karşılaştırması

- Teklif geçmişi standalone JSON v1 olarak doğrulanıp boş project JSON v2 zarfına aktarıldıktan sonra proje JSON stringify/parse ile yeniden açıldığında tüm revizyon snapshot'ları korunmalıdır.
- Aynı stabil Part ID'nin ilk uç noktada `mdf-18@18`, üçüncü uç noktada `birch-15@15` grubunda bulunması bir malzeme/kalınlık yeniden atamasıdır; iki uç noktanın tam verim girdileri, net/brüt/fire özeti ve Part ID listeleri birbirinden bağımsız korunur.
- Aradaki ikinci revizyon marker-free legacy schema-v1 snapshot'ıdır. `sourceIntegrityVersion` alanının yokluğu project JSON v2 import/restore ve daha sonraki strict revizyon append işleminden sonra da yok kalır; source-map ve source-integrity audit bu revizyonu legacy olarak sayar.
- `compareProjectQuoteRevisions` yalnızca istenen birinci ve üçüncü revizyonu karşılaştırır. Ara revizyonun maliyet/Part verileri uç nokta farkına karıştırılmaz. Kaynak eşleme karşılaştırması da aynı 1 → 3 revizyon numaralarını ve endpoint integrity marker'larını taşır.
- Standalone karşılaştırma JSON v5, restore edilmiş geçmişten üretilen iki tam yield endpoint snapshot'ını ve ortak stabil Part ID listesini kayıpsız round-trip eder. Eksik legacy verim girdisi, tedarikçi yüzdesi veya fire oranı türetilmez.
- Bu regresyon domain API'leri ve JSON serialize/parse sınırlarını doğrular; browser download/upload, CSV adapter, dosya sistemi kalıcılığı, nesting/kerf, CNC/makine uyumluluğu veya fiziksel atölye kabulünü kanıtlamaz.


## DOM-285 — Project JSON v2 restore sonrası çoklu malzeme verim grubu geçişleri

- Teklif geçmişi standalone JSON v1 olarak içe aktarılıp project JSON v2 zarfına yerleştirildikten ve JSON stringify/parse ile yeniden açıldıktan sonra 1 → 3 gibi non-adjacent karşılaştırmalar yalnızca seçilen uç revizyonları kullanır.
- Çoklu malzeme/kalınlık gruplarının eklenmesi ve kaldırılması, normalize materialId@thicknessMm kimliklerinin küme farkıyla tam olarak korunur. Aynı stabil Part ID'nin MDF 18 mm grubundan huş 15 mm grubuna taşınması yeni/kaldırılmış Part olarak sayılmaz; iki uç snapshot da kendi açık verim yüzdesini ve Part listesini taşır.
- Karşılaştırma 1 ve 3 numaralı net tüketim schema v3 uçlarını seçtiğinde, aradaki stock-sheet schema v2 revizyonundan manifest veya levha kapsamı devralmaz. stockSheetGroupComparison yalnızca seçilen uçlardan biri doğrulanmış stock-sheet satın alma temeline sahip olduğunda üretilir; net tüketim schema v3 için stock-sheet manifest sürümü/Part sayısı türetilmez.
- Summary satırları ve yield girdileri aynı deterministik malzeme/kalınlık sırasını korur. Her uçtaki yüzde, net/brüt/fire özeti ve Part sahipliği birbirinden bağımsızdır; eksik gruba varsayılan verim veya tedarikçi oranı atanmaz.
- Strict comparison JSON v5, restore edilmiş uç snapshot'larını kayıpsız round-trip eder; girdi/satır sırası bozulmuş geçmiş veya JSON blocked döner ve kısmi karşılaştırma üretmez.
- Bu dilim mevcut domain API ve JSON v5 sözleşmesini değiştirmez; project-v2 geçmiş geri yükleme, karşılaştırma ve export doğrulamasını genişletir. Browser dosya aktarımı, CSV adapter, nesting/kerf, CNC/makine standardı ve fiziksel atölye kabulü bu testin kapsamı değildir.


## DOM-286 — Project JSON v2 restore sonrası yeni çoklu malzeme verim revizyonu

- Başlangıç geçmişi, açık kullanıcı verimi taşıyan net-tüketim schema v3 revizyonu ve arada stock-sheet schema v2 revizyonu içerir. History JSON v1, boş project JSON v2 zarfına aktarılır; proje JSON stringify/parse ile yeniden açılır.
- Restore edilmiş v2 proje zarfına appendProjectQuoteRevisionToProjectFile üzerinden yeni, çoklu malzeme/kalınlık schema-v3 revizyonu eklenir. Revision number ve previousRevisionId doğrulanmış geçmişten türetilir.
- Kabul: eski iki revizyonun snapshot JSON'u, proje girdisi ve önceden hesaplanan source-map/source-integrity audit satırları değişmez; yeni revizyon katı source-integrity marker 1 taşır; proje v2 zarfı ve history tekrar JSON save/reopen/export/parse işleminden geçer.
- Yeni revizyonda aynı Part'ın mdf@18 → birch@15 geçişi aynı Part kimliğini korur; sabit birch@15 Part'ları kalır, walnut@12 grubu kaldırılır ve oak@10 grubu eklenir. Yüzdeler açık kullanıcı girdisidir; eksik malzeme için verim varsayılmaz.
- Non-adjacent r1 → r3 comparison ve source-map comparison yalnızca seçilen uç snapshot'ları kullanır; aradaki stock-sheet v2 grubu yield karşılaştırmasına sızmaz. Comparison JSON v5 round-trip doğrulanır.
- Bu dilim mevcut domain API ve JSON stringify/parse davranışını test eder; browser dosya aktarımı, CSV adapter fidelity, supplier yield, nesting/kerf, CNC ve fiziksel atölye kabulü iddia etmez. Makine/atölye doğrulaması üretici/operatör kanıtı gerektirir.



### DOM-286 test correction

The first exact-SHA QA run identified a test-only missing import for parseProjectQuoteRevisionHistoryFile. The new DOM-286 scenario reached the post-append history re-export assertion, while the other 967 domain tests passed. The test now imports the existing parser explicitly; no runtime/domain calculation or file schema was changed. Corrected exact-SHA CI/QA/Pages results remain pending.



**DOM-286 exact-SHA validation:** CI [#46539541150](https://github.com/Taylan789/MobilyaCAD/actions/runs/46539541150) SUCCESS; QA [#46539541183](https://github.com/Taylan789/MobilyaCAD/actions/runs/46539541183) SUCCESS — 620/620 frontend tests + 968/968 domain tests (DOM-286 test #594 passed), strict shared-domain type-check, lint 36 warnings / 0 errors, production TypeScript/Vite build, production-only audit 0 vulnerabilities. Pages [#46539541201](https://github.com/Taylan789/MobilyaCAD/actions/runs/46539541201) SUCCESS; exact pages_build_version=9922755aae968ab2efc60e7288f9aa705ddaca5f deployed to https://taylan789.github.io/MobilyaCAD/. The preceding failed QA attempt was corrected by importing the existing history parser; no production code/schema change was required.



## DOM-287 — Project JSON v2 restore sonrasında geçersiz teklif revizyonu eklemeyi atomik olarak engelleme

- Geçmiş, standalone quote-history JSON v1 olarak doğrulanır; boş project JSON v2 zarfına aktarılır ve JSON stringify/parse ile yeniden açılır. Append işlemi yalnızca bu geri yüklenmiş proje zarfı üzerinden sınanır.
- Geçmişte zaten bulunan `revisionId` tekrar kullanılırsa append `blocked` döner; `project` ve `history` alanları `null` kalır. Geçerli bir snapshot verilmiş olsa bile yinelenen kimlik yeni revizyon üretmez.
- Birden fazla malzeme/kalınlık verim grubu içeren yeni snapshot'ta kullanıcı girdisi yüzde aralık dışına çıkarılırsa append yine `blocked` döner; kısmi proje veya geçmiş döndürülmez.
- Her iki hata yolunda da import edilmiş proje, restore edilmiş proje zarfı, geçmiş, önceki snapshot'lar ve source-map/source-integrity audit kayıtları byte-stable JSON/nesne karşılaştırmasıyla değişmeden kalır. Girdi snapshot'ları da append tarafından mutate edilmez.
- Bu dilim mevcut domain API'nin fail-closed davranışını regresyon testine bağlar; runtime hesaplama, fiyat, schema version, frontend veya adapter sözleşmesi değiştirilmez. Tarayıcı dosya aktarımı, CSV adapter, nesting/kerf, CNC/makine uyumluluğu ve fiziksel atölye kabulü kapsam dışıdır.


## DOM-288 — Project JSON v2 restore sınırında bozuk teklif geçmişini reddetme

- İki geçerli teklif revizyonu project JSON v2 zarfına append edilir, JSON olarak kaydedilip tekrar parse edilerek gerçek save/reopen sınırı taklit edilir.
- Restore edilmiş geçmişte yinelenen `revisionId` ve kopuk `previousRevisionId` zinciri ayrı ayrı `readProjectQuoteRevisionHistoryFromProjectFile` tarafından `blocked` olarak reddedilir; geçmiş sonucu `null` kalır.
- Aynı bozuk zarf üzerinde yeni revizyon append girişimi de `blocked` döner; yeni `project` ve `history` sonuçları `null` olur. Kısmi geçmiş veya onarılmış gibi görünen kayıt üretilmez.
- Her iki bozuk durumda da orijinal restore edilmiş JSON byte-for-byte değişmeden kalır. Bilinmeyen `metadata` ve `vendorExtension` alanları ile own JSON `__proto__` verisi korunur; nesnenin gerçek prototype zinciri değiştirilmez.
- Mevcut domain validator zaten benzersiz revision kimliği ve kesintisiz revision numarası/previous-link zinciri şartlarını uygular; bu dilim üretim hesabı, fiyat, şema sürümü veya API değiştirmeden project-v2 restore sınırındaki regresyon kanıtını genişletir.
- Bu otomatik test JSON stringify/parse ve domain API davranışını doğrular; tarayıcı dosya seçici/indirme, yerel dosya sistemi kalıcılığı, CSV adapter, nesting/kerf, CNC/makine uyumluluğu ve fiziksel atölye kabulü kapsam dışıdır.


## DOM-289 — Project JSON v2 restore'da quote-history şema ve revision alanlarını fail-closed doğrulama

- İki geçerli revizyon içeren proje JSON v2 zarfı JSON stringify/parse ile yeniden açılır; restore edilmiş geçmişte desteklenmeyen history schemaVersion, desteklenmeyen revision schemaVersion ve bilinmeyen revision alanı ayrı ayrı bozulur.
- Her bozuk geçmiş readProjectQuoteRevisionHistoryFromProjectFile ve yeni append sınırında blocked döner; history/project null kalır ve hiçbir kısmi veya otomatik onarılmış geçmiş sunulmaz.
- Her hata yolunda restore edilmiş JSON byte-stable kalır; proje seviyesindeki metadata, vendorExtension ve own __proto__ JSON verisi korunur, prototype zinciri değiştirilmez.
- quoteRevisionHistory.schemaVersion alanı bulunmayan legacy geçmiş mevcut validator davranışı gereği okunabilir kalır; desteklenen sürüm 1 ve geriye uyumluluk sessizce kırılmaz.
- Mevcut validator zaten history/revision anahtarlarını allowlist ile sınırlar ve revision schema v1'i zorunlu tutar; bu dilim yeni runtime kuralı eklemeden project-v2 restore regresyon kanıtını genişletir. Browser dosya aktarımı, CSV adapter, nesting/kerf, CNC/makine standardı ve fiziksel atölye kabulü kapsam dışıdır.


## Standalone teklif geçmişi JSON — duplicate object key güvenliği

- parseProjectQuoteRevisionHistoryFile, dosyanın mevcut 1 MiB UTF-8 sınırını geçtikten sonra JSON metnini JSON.parse öncesi doğrusal bir tarayıcıdan geçirir. Tarayıcı her nesne kapsamı için ayrı anahtar kümesi tutar; aynı decoded anahtar aynı nesnede ikinci kez görülürse parse blocked ve history null döner.
- JSON string escape'leri anahtar karşılaştırmasından önce çözülür. Örneğin projectId ve \\u0070rojectId aynı anahtar sayılır; aynı alan adının envelope, history ve farklı revision nesnelerinde tekrar kullanılması geçerlidir.
- Tarayıcı yalnızca duplicate-key preflight yapar. JSON sözdiziminin tamamını yine JSON.parse, schema/alan/chain doğruluğunu validateProjectQuoteRevisionHistory denetler. Böylece JSON'un son anahtar değerini sessizce seçen parser farklılıkları import'a taşınmaz.
- Duplicate-key reddi standalone project import'a aynen yansır: project ve history null kalır; hedef proje, metadata, vendor extension ve own __proto__ verisi değiştirilmez.
- Bu sözleşme yalnızca standalone quote-history JSON domain parser'ı içindir; frontend project-file parser/adapter veya browser dosya aktarımının duplicate-key davranışı bu değişiklikle onaylanmış sayılmaz.

## DOM-292 — Duplicate-key preflight için dosya boyutu ve derinlik sınırları

- Standalone quote-history JSON parser'ı tam 1 MiB UTF-8 girdiyi kabul eder; 1 MiB + 1 byte girdi, duplicate-key taraması başlamadan mevcut boyut tanısıyla reddedilir.
- Tam 1 MiB sınırındaki büyük payload'ın sonundaki duplicate decoded object key de taranır ve history null ile fail-closed reddedilir.
- History kökü dahil 64 nesne/dizi seviyesi için preflight, root file envelope'un ek çerçevesini hesaba katar; en derin izinli seviyedeki duplicate key JSON.parse öncesi yakalanır.
- History kökü + 64 iç içe nesne (65 history seviyesi) mevcut validator'ın 64 seviye sınırında reddedilir. Tarayıcı derinlik bütçesi 65 frame olsa da history validator sınırı artırılmaz.
- Bu sözleşme yalnızca standalone quote-history parser'ına aittir; frontend project JSON v2 raw-text parser'ı ve browser file transfer davranışı ayrıca doğrulanmalıdır.

## DOM-293 — Frontend project JSON v2 raw-text duplicate-key handoff

The domain implementation in `domain/production/projectQuoteRevisionFile.ts` is a reference for duplicate-key handling, but its standalone quote-history v1 parser is not the project-file parser. The UI owner must implement the equivalent preflight in the project JSON file-loading path, without changing this domain-owned file.

- Read the complete file as raw text and scan it **before** calling `JSON.parse`; once parsed, duplicate object members may already have been collapsed.
- Compare decoded JSON member names, so escaped spellings such as `projectId` and `\\u0070rojectId` count as the same key when they occur twice in the same object.
- Keep a separate key set per object scope. The same member name in a sibling object or a nested object is valid and must not be treated as a duplicate in its parent.
- The preflight detects duplicate members only. `JSON.parse` remains responsible for complete JSON grammar; the existing project schema validator remains responsible for MobilyaCAD format/version and field semantics.
- On a duplicate or malformed file, return a clear blocked/error result before changing the active project. No partial furniture, materials, room dimensions, quote history or UI state may escape.
- Preserve existing project JSON v1 compatibility and project JSON v2 envelope behavior, including `projectId`, `quoteRevisionHistory`, and unknown vendor/metadata fields that the project-file contract already preserves. Do not apply the standalone quote-history v1 allowlist to the entire project envelope.
- Keep the project's existing file-size/depth resource policy. The standalone quote-history parser's 1 MiB / 64-level limits are specific to that file format and are **not** a new limit for the complete project JSON file.
- Required UI-owned acceptance: raw-text duplicate tests (literal and escaped key spellings), valid repeated keys across distinct object scopes, v1 and v2 round-trips, unknown-envelope metadata preservation, and failed-import immutability.

**Ownership:** `frontend/**` belongs to Arayüz Tasarımı. This is a domain-to-UI contract handoff only; no frontend implementation or browser file-picker/download behavior is claimed by this commit.
## DOM-295 — Duplicate-key import atomikliği mevcut boş geçmiş ve audit temeli üzerinde

- Hedef project JSON v2 zarfı, aynı projectId ile açıkça mevcut fakat boş bir quoteRevisionHistory (schema v1, sıfır revision) taşıyabilir. Bu durum standalone history import için geçerli boş hedeftir.
- Import öncesi readProjectQuoteRevisionHistoryFromProjectFile, calculateProjectQuoteRevisionSourceMapAudit ve calculateProjectQuoteRevisionSourceIntegrityAudit ile boş geçmişin mevcut doğrulanmış audit temeli alınır.
- Standalone history JSON envelope'unda yinelenen decoded anahtar varsa import blocked, project: null, history: null döndürür. Hedef proje JSON'u, mevcut boş geçmiş, metadata/vendor alanları ve prototype verisi değişmez.
- Import sonrasında history yeniden okunur; source-map ve source-integrity audit sonuçları, import öncesi immutable audit snapshot'larıyla birebir eşit kalır.
- Bu domain testi browser file picker, frontend project-file parser veya CSV adapter round-trip doğrulaması değildir; tam proje JSON raw-text duplicate-key preflight frontend sahibinin DOM-293 görevidir.


## DOM-297 — Paylaşılan raw JSON duplicate-key preflight sözleşmesi

`domain/production/jsonDuplicateKeyPreflight.ts` modülü, JSON metni `JSON.parse` öncesinde aynı nesne kapsamındaki yinelenen, decode edilmiş anahtarları tespit eden saf bir yardımcı sunar:

- `preflightJsonDuplicateObjectKeys(rawText, maxDepth)` sonucu `"duplicate"` ise dosya parse edilmeden reddedilir.
- `"clear"` yalnızca tarayıcının verdiğiniz derinlik bütçesi içinde yinelenen anahtar görmediği anlamına gelir; tam JSON grameri için yine `JSON.parse` kullanılmalıdır.
- `"inconclusive"` bozuk/eksik metin veya derinlik bütçesinin aşılması anlamına gelir. Çağıran katman bunu tek başına başarı kabul etmemeli; `JSON.parse` ve mevcut şema/kaynak sınırı doğrulaması devam etmelidir.
- `maxDepth` root nesne/diziyi seviye 1 sayar. Yardımcı dosya boyutu veya şema limiti belirlemez; her format kendi mevcut kaynak sınırını verir.
- Standalone quote-history JSON v1 parser'ı root dosya zarfı + mevcut 64 history seviyesi için 65 tarama çerçevesi kullanır; 1 MiB dosya ve 64 history seviyesi sınırı değişmez.
- Project JSON v2 tüketicisi, `PROJECT_QUOTE_REVISION_PROJECT_ENVELOPE_MAX_DEPTH` (64) ile çağırabilir. Bu, project-v2 domain zarfının mevcut 16 MiB / 64-seviye kaynağını değiştirmez.

**Kapsam:** Bu commit domain yardımcı API'sini ve standalone history parser kullanımını doğrular. `frontend/**` dosyaları değiştirilmedi; UI sahibi DOM-293/DOM-296 kapsamında browser project-file raw-text yoluna bu yardımcıyı entegre etmeli ve JSON v1/v2 round-trip, unknown metadata, duplicate literal/escaped key ve failed-import immutability testlerini sürdürmelidir.


## DOM-299 — Kaynak eşleme karşılaştırması JSON v1 duplicate-key güvenliği

Kaynak: `domain/production/projectQuoteRevisionSourceMapComparisonFile.ts`.

- Standalone provenance comparison JSON v1 içe aktarımı, `JSON.parse` öncesinde ortak `preflightJsonDuplicateObjectKeys` taramasını çalıştırır. Aynı nesne kapsamındaki literal veya JSON escape çözümlemesi sonrası eşit anahtarlar `blocked` döndürür; kısmi `file` veya `comparison` verilmez.
- Tarama, dosyanın mevcut 1 MiB UTF-8 sınırı kontrol edildikten sonra çalışır. `copyJson` kökü depth 0 sayıp 64 değer derinliğine izin verdiği için tarama bütçesi 65 frame'dir (root + 64).
- `clear` yalnızca tarama bütçesi içinde duplicate görülmediğini ifade eder. `inconclusive` başarı sayılmaz; JSON grameri yine `JSON.parse`, şema/manifest/snapshot bütünlüğü ise mevcut doğrulayıcılar tarafından denetlenir. Mevcut 50.000 node ve derinlik sınırları korunur.
- Aynı alan adının `from` ve `to` gibi ayrı nesne kapsamlarında tekrar etmesi geçerlidir. Monetary comparison JSON/CSV sözleşmesi, fiyat, miktar veya toplam alanları bu provenance-only dosyaya eklenmez.
- Bu koruma standalone source-map comparison JSON v1 içindir; frontend project JSON v1/v2 raw-text yükleyicisi (DOM-296), project-v2 16 MiB/64-level entegrasyon çapraz testi (DOM-298), CSV adapter ve browser file-transfer akışını tamamlamaz.


## DOM-300 — Teklif karşılaştırma JSON v1-v5 duplicate-key güvenliği

Kaynak: `domain/production/projectQuoteRevisionComparisonFile.ts`.

- `parseProjectQuoteRevisionComparisonFile`, mevcut 1 MiB UTF-8 byte sınırını uyguladıktan sonra ortak `preflightJsonDuplicateObjectKeys` yardımcısını `JSON.parse` öncesinde çağırır.
- Literal veya JSON escape çözümlemesi sonrası aynı olan zarf/iç karşılaştırma anahtarları `blocked` döndürür; `file` ve `comparison` null kalır. Böylece son-anahtar-kazanır parser davranışı teklif karşılaştırma şeması doğrulamasını atlayamaz.
- Tarama bütçesi 64 nesne/dizi çerçevesidir. Desteklenen v1-v5 karşılaştırma yapısı sabit ve bu bütçenin altındadır; bu değer yeni bir dosya derinlik politikası değildir. Tarama `inconclusive` döndürürse mevcut `JSON.parse` ve şema doğrulaması aynen devam eder.
- Aynı anahtarın `from`, `to`, satır ve manifest gibi ayrı nesne kapsamlarında tekrar kullanılması geçerlidir; her nesnenin kendi anahtar kümesi korunur.
- JSON v1-v5 geriye uyumluluğu, 1 MiB limiti, satır/adet/para birimi/tutar kontrolleri ve serializer çıktısı değişmez. CSV adapter, browser file-picker ve CNC/atölye davranışı bu dilimin kapsamı değildir.

## DOM-301 — Proje kesim planı JSON v1-v3 duplicate-key güvenliği

Kaynak: `domain/production/projectSheetCutPlanFile.ts`.

- `parseProjectSheetCutPlanJson`, ham proje kesim planı JSON metninde ortak `preflightJsonDuplicateObjectKeys` yardımcısını `JSON.parse` öncesinde çağırır.
- Aynı nesne kapsamındaki literal veya JSON escape çözümlemesi sonrası eşit anahtarlar `blocked` döndürür; `result` null kalır ve hiçbir kısmi grup/Part listesi sunulmaz.
- 64 çerçevelik tarama bütçesi mevcut v1-v3 zarfının sabit yapısı için bir preflight bütçesidir; yeni bir dosya/şema derinlik sınırı değildir. `inconclusive` tarama sonucu başarı sayılmaz veya JSON gramerinin yerine geçmez; `JSON.parse` ve mevcut grup, geometri, snapshot, format ve provenance doğrulamaları çalışmaya devam eder.
- Farklı grup nesnelerinde `materialId`, `sourcePartIds` gibi alanların tekrar etmesi geçerlidir; anahtar kümeleri nesne kapsamına özeldir.
- JSON v1 legacy, v2 tam proje Part snapshot'ı ve v3 levha kaynağı provenance davranışı; mm, kerf, adet, yerleşim, freshness ve export kapıları değiştirilmez.
- Bu dilim browser project JSON yükleyicisi (DOM-296), CSV adapter round-trip, CNC postprocessor veya fiziksel atölye kabulü değildir.


## DOM-302 — Malzeme tüketim özeti JSON v1 duplicate-key güvenliği

Kaynak: domain/production/projectMaterialSummaryFile.ts.

- parseProjectMaterialConsumptionSummaryFile, mevcut 5.000.000 karakterlik JSON boyut kontrolünden sonra ortak preflightJsonDuplicateObjectKeys yardımcısını JSON.parse öncesinde çağırır.
- Aynı nesne kapsamındaki literal veya JSON escape çözümlemesi sonrası eşit anahtarlar blocked döndürür; file ve materials null kalır. Zarf ve iç içe malzeme/kenar bantlama nesneleri aynı korumadan geçer.
- Tarama için 64 frame kullanılır. Bu yalnızca duplicate-key ön tarama bütçesidir; yeni bir JSON şema derinliği veya dosya boyutu sınırı değildir. inconclusive sonuç mevcut JSON.parse ve doğrulayıcılara bırakılır.
- Ayrı malzeme grubu nesnelerinde material, materialId, thicknessMm gibi alanların tekrarlanması geçerlidir; her nesnenin anahtar kümesi bağımsızdır.
- JSON v1 zarfı, birim etiketleri, katalog kimliği, Part provenance, quantity, alan/hacim ve yönsel kenar bantlama kontrolleri değişmez. Serializer davranışı ve 5 MB karakter sınırı korunur.
- Bu domain parser koruması frontend dosya yükleme akışını, CSV adapter round-trip'i veya CNC/atölye doğrulamasını tamamlamaz.


## DOM-303 — Kenar bandı tüketim JSON v1 duplicate-key güvenliği

Kaynak: `domain/production/projectEdgeBandingConsumptionFile.ts`.

- `parseProjectEdgeBandingConsumptionFile`, mevcut 5.000.000 karakterlik JSON boyut sınırını uyguladıktan sonra ortak `preflightJsonDuplicateObjectKeys` yardımcısını `JSON.parse` öncesinde çağırır.
- Aynı nesne kapsamındaki literal veya JSON escape çözümlemesi sonrası eşit zarf, birim veya grup anahtarları `blocked` döndürür; `file` ve `groups` null kalır. Hiçbir kısmi yönsel tüketim grubu sunulmaz.
- Tarama bütçesi 64 frame'dir; yalnızca duplicate-key ön taraması içindir ve yeni bir şema derinliği/dosya boyutu politikası değildir. `inconclusive` tarama mevcut `JSON.parse` ve schema doğrulamasına bırakılır.
- Ayrı yönsel grup nesnelerinde `edgeBandingId`, `unit`, `totalLengthMm`, `partIds` ve diğer ortak alanların tekrarlanması geçerlidir; anahtar kapsamı nesne başına ayrıdır.
- Mevcut mm/m dönüşümü, 0.1 mm ve 4 ondalık yuvarlama, yön, katalog kimliği, Part/mobilya provenance, kanonik grup sırası ve 5 MB karakter hızlı reddi korunur. DOM-330 ile serializer ve parser ayrıca aynı 5.000.000 UTF-8 byte ceiling uygular.
- Bu koruma standalone JSON v1 parser'ı içindir; frontend file-picker/CSV adapter round-trip, fiyat/rulo hesabı, CNC postprocessor veya fiziksel atölye kabulünü tamamlamaz.


## DOM-304 — Yönsel kenar bandı JSON v1 import provenance sınırları

- parseProjectEdgeBandingConsumptionFile mevcut şema doğrulamasında Part satır sayısı / Part kimliği adedi, kenar sayısı alt sınırı, benzersiz ve kanonik sıralı Part/mobilya kimlikleri, katalog kimliği, yön, fiziksel mm uzunluğu ve açık mm/m miktarını birlikte doğrular.
- Import regresyonları, serializer'dan üretilmiş geçerli bir dosyanın son yönsel grubunu bozarak miktar-mm/m uyuşmazlığı, 0,1 mm hassasiyet ihlali, satır/adet uyuşmazlığı, kenar sayısı, sırasız/tekrarlı kimlik, geçersiz yön ve katalog kimliği durumlarını parser sınırında sınar.
- Bozuk son grup veya kanonik olmayan grup sırası blocked döndürür; file ve groups null kalır. Önceki geçerli gruplar kısmi sonuç olarak dışarı verilmez.
- Geçerli aynı Part'in farklı yönsel gruplarda bulunması, boş özet round-trip'i, mm/m dönüşümü ve mevcut yuvarlama sözleşmesi korunur. Bu görev hesap motoru, fiyat/fire/rulo tahmini veya CNC/makine çıktısı eklemez.


## DOM-305 — Proje JSON içindeki kenar bandı atama uzantısı güvenli nesne sınırı

Kaynak: `domain/production/projectEdgeBandingProjectFile.ts`.

- Bu modül ham JSON metni değil, uygulamanın zaten parse ettiği proje nesnesini alır. Bu nedenle duplicate-key tespiti bu API'de mümkün değildir; ham metin taraması `JSON.parse` öncesinde UI-owned DOM-296 project-file loader sınırında kalır. Standalone yönsel tüketim JSON v1 için duplicate-key preflight DOM-303 parser'ında uygulanır.
- Proje zarfı ve atama kayıtları yalnızca düz JSON nesnesi, own enumerable data property ve yoğun JSON dizisi olarak kabul edilir. Accessor, inherited alan, symbol/non-enumerable alan ve reflection trap hatası çalıştırılmadan/kaçırılmadan `blocked` döndürür.
- Okuma ve güncelleme all-or-nothing davranır: bozuk atama listesi `assignments: null`; bozuk mevcut uzantının üzerine yeni veri yazma girişimi `project: null` ile reddedilir.
- Güncelleme proje zarfının own data alanlarını güvenli biçimde kopyalar; bilinmeyen vendor metadata korunur ve own `__proto__` JSON alanı olarak kalır. Kaynak proje değiştirilmez.
- JSON v1 whole-Part ve JSON v2 yönsel `top/bottom/left/right` sözleşmesi, mm/m birimleri, 10.000 kayıt sınırı ve mevcut Part/katalog kimliği biçimleri değişmez. Gerçek Part varlığı/geometri eşlemesi yine üretim agregatörünün sorumluluğundadır.
- Bu domain accessor sertleştirmesi browser file-picker, frontend project JSON raw-text parser, CSV adapter, CNC veya fiziksel üretim kabulünü tamamlamaz.


## DOM-306 — Proje kenar bandı atamalarında katalog referansı uzlaştırması

Kaynak: `domain/production/projectProduction.ts`.

- Proje üretim isteği isteğe bağlı `edgeBandingCatalog: { id, name }[]` alır. Katalog kimliği mevcut edge-band ID biçimine uymalı, ad boş olmayan ve trim edilmiş bir metin olmalı, kimlikler benzersiz olmalıdır; katalog en fazla 10.000 kayıt içerebilir.
- Katalog verildiğinde her `edgeBandingAssignments[].edgeBandingId` aynı katalogdaki bir kimliğe çözülmelidir. Eksik Part veya katalog referansı, yinelenen katalog kimliği ve bozuk kayıt tüm proje raporunu `blocked` / `result: null` yapar; kısmi parça listesi verilmez.
- Katalog verilmediğinde önceki domain çağrıları geriye uyumlu olarak hesaplanabilir; ancak atama kimliklerinin katalog üyeliği doğrulanmadığı ayrı bir export blocker olarak bildirilir. JSON v1/CSV adapter blocker'ı da korunur.
- Katalog yalnızca kararlı kimlik ve görünen ad taşır. Fiyat, kalınlık, tedarikçi, renk, fire, rulo payı veya makine standardı üretilmez. Atama birimi her satırda açık `mm` / `m` olarak kalır.
- Proje JSON object helper yalnızca uzantı biçimini doğrular. UI project-file consumer, edge-band kataloğunu açıkça saklayıp yüklemeli ve aynı proje üretim isteğinde `edgeBandingCatalog` ile `edgeBandingAssignments` alanlarını birlikte vermelidir. Mevcut frontend `materials` kataloğu yalnızca panel malzemesidir; edge-band kataloğu olarak kullanılamaz.
- Kabul testleri: geçerli katalog eşleşmesi; eksik Part; bilinmeyen katalog ID; yinelenen katalog ID/çakışan etiket; katalogsuz legacy çağrının export-blocked kalması. Bu dilim CNC/postprocessor veya fiziksel atölye doğrulaması değildir.


## DOM-308 — Kenar bandı kataloğu güvenli veri sınırı

Kaynak: `domain/production/projectProduction.ts`.

- Proje üretim agregatörüne verilen `edgeBandingCatalog` dizisi yoğun, yalnızca kendi enumerable data-property kayıtlarından oluşmalıdır; boşluk, accessor slot, sembol veya ek dizi alanı reddedilir.
- Her katalog kaydı yalnızca `Object.prototype` veya null prototipli düz nesne olabilir. Kayıt alanları own enumerable data property olmalıdır; getter çalıştırılmaz, inherited/symbol/non-enumerable alanlar ve desteklenmeyen anahtarlar reddedilir.
- Proxy reflection trap hataları güvenli `blocked` raporuna dönüştürülür. Herhangi bir katalog kaydı geçersizse proje üretim sonucu `result: null` kalır; önceden hesaplanan parça listesi kısmi çıktı olarak açığa çıkmaz.
- Katalog ID/name biçimi, benzersizlik, 10.000 kayıt sınırı, Part/katalog referansı uzlaştırması, mm/m birimleri ve legacy katalogsuz çağrıların export-blocker davranışı değişmez.
- Bu object-level doğrulama ham JSON duplicate-key tespiti değildir; DOM-296 UI-owned raw-text parser sınırında kalır. CNC, fiyat, kalınlık, tedarikçi veya fiziksel üretim standardı eklenmez.


## DOM-309 — Gövde panel malzeme kataloğu ve override güvenli veri sınırı

Kaynak: `domain/production/bodyPanelMaterials.ts`.

- Gövde panel malzeme kataloğu en fazla 10.000 yoğun kayıt kabul eder. Kayıtlar yalnızca own enumerable data-property alanları `id`, `name`, `category`, `thicknessesMm` ve `unit` ile isteğe bağlı metin `decor` alanını taşıyabilir; düz JSON veya null-prototype nesne kabul edilir. `decor` yalnızca insan tarafından verilen etiket bilgisidir.
- Katalog satır dizisinde sparse/accessor indeks, sembol/ek alan, özel prototip ve Proxy reflection hatası reddedilir. Alanlar descriptor üzerinden kopyalanır; getter çalıştırılmaz.
- Her malzemenin `thicknessesMm` dizisi ayrıca en fazla 10.000 yoğun own-data indeks içermelidir. Sparse/accessor/özel prototipli dizi, yinelenen, sıfır, negatif veya sonlu olmayan kalınlık reddedilir.
- `decor` alanı metin değilse reddedilir; dekor değeri fiyat, renk veya tedarikçi standardına dönüştürülmez. `panelMaterialOverrides` yalnızca yedi bilinen panel grubunun own enumerable data-property alanlarını kabul eder. Accessor, symbol, özel prototip ve Proxy reflection hataları güvenli doğrulama hatası üretir; getter çalıştırılmaz.
- Hatalı katalog veya override, herhangi bir malzeme ataması çözülmeden reddedilir. Legacy `undefined` override ve katalog kimliği olmayan serbest metin Part davranışı korunur; varsayılan malzeme/kalınlık, fiyat, tedarikçi, fire veya CNC standardı eklenmez.
- Ölçü birimi mm, Part quantity ve mevcut gövde panel grup eşlemesi değişmez. Bu dilim yalnızca domain veri sınırını sertleştirir; frontend JSON/CSV adapter entegrasyonu ve fiziksel üretim kabulü değildir.


## DOM-310 — Donanım BOM giriş sınırı

- calculateProjectHardwareConsumptionSummary ve calculateProjectHardwareBomTrace doğrudan çağrıldığında da hardwareItems kaynağını kopyalayıp doğrular; proje üzerindeki isteğe bağlı alan own enumerable data property olarak okunur.
- BOM satır listesi standart, yoğun ve ek özelliksiz dizi olmalı; en fazla 100.000 satır kabul edilir. Satırlar yalnızca id, furnitureId, hardwareId, name, quantity, unit, sourceReference ve sourcePartIds alanlarını own enumerable data property olarak taşıyabilir.
- sourcePartIds varsa standart, yoğun, ek özelliksiz 1–10.000 elemanlı bir dizi olmalı; her öğe own data descriptor üzerinden okunur. Getter, sparse/ek özellikli dizi, özel prototype ve Proxy reflection hataları fail-closed reddedilir.
- Mevcut ondalıklı BOM miktarı, özgün birim, hardwareId+unit gruplaması, mobilya/Part bağlantısı ve kaynak referansı korunur. Fiyat, stok, montaj veya CNC operasyonu türetilmez; fiziksel üretim doğrulaması bu kapsamda değildir.
- Bu sınır doğrudan BOM özet/iz API'lerini korur. Teklif snapshot'ının bounded JSON kaynak kopyası ayrı bir koruma katmanı olarak kalır.



## DOM-311 — Doğrudan teklif fiyat ve işçilik/operasyon tarife giriş sınırları

Kaynaklar: domain/production/projectPricedConsumption.ts ve domain/production/projectLaborOperationPricing.ts.

- calculateProjectPricedConsumptionSummary doğrudan çağrıldığında tüketim fiyat tablosunu; calculateProjectLaborOperationPricingSummary doğrudan çağrıldığında workItems ve tariffTable dizilerini hesaplamadan önce ortak copyDenseDataRecordList sınırından geçirir.
- Listeler standart, yoğun ve ek özelliksiz diziler olmalı; en fazla 100.000 satır kabul edilir. Satırlar yalnızca ilgili validator'ın allowlist alanlarını own enumerable data property olarak taşıyabilir; düz JSON veya null-prototype nesne dışında prototype kabul edilmez.
- Accessor alan/indeksleri, inherited/custom prototype, sembol ve ek alanlar, sparse diziler ve Proxy reflection trap hataları getter çalıştırılmadan güvenli blocked sonucuna çevrilir. Bozuk liste hiçbir kısmi parasal toplam veya maliyet satırı açığa çıkarmaz.
- Non-array girişler için mevcut Türkçe tanı metinleri korunur. Fiyatın para birimi ve kaynak referansı, süre/fiyat hassasiyeti, açık sıfır fiyat, özgün birim, kategori eşleşmesi ve eksik tarife davranışları değişmez; dakika-saat veya para birimi dönüşümü yapılmaz.
- Teklif snapshot API'sinin mevcut bounded JSON kopyası korunur; bu görev doğrudan domain hesaplayıcılarını da aynı güvenli liste sınırına taşır.
- Fiyat, tarife, kur, işçilik süresi, fire veya makine standardı varsayılmaz. UI, JSON/CSV adapter, CNC ve fiziksel atölye kabulü bu domain-only dilimin kapsamı değildir.


## DOM-313 — Doğrudan malzeme verim API'si üretim girdisi güvenliği

- `calculateProjectMaterialYieldSummary`, tüketim özetinin kullandığı `schemaVersion`, `furniture[].furnitureId` ve Part alanlarını güvenli descriptor kopyası üzerinden geçirir; ilgisiz üst seviye ve Part metadata alanları okunmaz.
- Mobilya ve Part dizileri standart, yoğun, ek özelliksiz ve en fazla 100.000 satır olmalıdır. Part alanları yalnızca own enumerable data descriptor üzerinden okunur; getter'lar ve dizi iterator'ları çalıştırılmaz.
- `edgeBanding`, `edgeBandingByEdge` ve `panelGeometry` içindeki iç içe kayıtlar düz JSON/null-prototype veri olarak kopyalanır; accessor, sembol, özel prototype, sparse/ek alanlı dizi, döngüsel veri, 32 seviyeden derin yapı, 1.000.000 düğüm üst sınırı ve 100.000 elemandan uzun dizi fail-closed reddedilir.
- Proxy reflection hataları güvenli `blocked` sonucuna çevrilir. Proxy `get` trap'i çağrılmaz; yalnızca gereken own data descriptor değerleri kopyalanır. Bozuk üretim girdisi veya yield satırı varsa Part satırları ve net/brüt/fire toplamları atomik olarak boş/null kalır.
- Mevcut 0.1 mm kalınlık, pozitif güvenli tam sayı Part quantity, katalog malzeme/kalınlık eşlemesi, 0.01 yüzde puanı yield hassasiyeti, altı ondalık m² half-up yuvarlama ve eksik yield için `incomplete` davranışı değişmez. Varsayılan yield, fiyat, para birimi, fire oranı veya CNC standardı türetilmez.
- Bu sınır yalnızca domain yield API'sidir; frontend, JSON/CSV adapter, CNC postprocessor ve fiziksel atölye kabulü değildir.


## DOM-314 — Material-yield report JSON v1

Source: domain/production/projectMaterialYieldFile.ts.

- File type is mobilyacad-material-yield-summary, schema version 1. Units explicitly identify thickness in mm, net/gross/waste area in m² and yield as percent.
- The envelope contains one validated summary with empty, incomplete or ready status. A blocked calculation cannot be serialized.
- Each material/thickness group preserves sorted unique Part IDs. Groups are canonical by material label, catalogue identity and thickness. A Part ID cannot occur in multiple groups.
- For ready rows, gross area is recomputed from net area and the explicit 0.01 percentage-point yield; waste must equal gross minus net. Project totals must equal the sum of their rows at 0.000001 m² precision.
- Incomplete rows retain net area and a structured missing-material-ID or missing-yield reason. Project gross and waste totals remain null until every group is configured.
- Serializer input is read through own enumerable data descriptors and dense bounded arrays. Accessors, custom prototypes, symbols, unknown keys, sparse/extended arrays and Proxy reflection failures fail closed without partial JSON.
- Parser rejects unsupported versions/units, unknown fields, malformed JSON, duplicate decoded object keys and files above 5 MB. Limits are 1,000 material groups and 10,000 total Part IDs.
- No price, currency, default yield, waste percentage, stock-sheet size, CNC coordinate or machine standard is inferred. UI file-picker/save lifecycle and JSON/CSV application adapters remain separately owned; physical workshop acceptance is not claimed.


## DOM-315 — Material-yield report / current consumption reconciliation

API: `reconcileProjectMaterialYieldSummaryWithConsumption(summary, consumptionGroups)`.

- The caller supplies a validated yield summary (normally `parseProjectMaterialYieldFile(json).summary`) and a fresh `calculateProjectMaterialConsumptionSummary(currentProductionResult)` result from the current project snapshot.
- A match requires the same number of material groups, normalized material label, exact catalogue `materialId` (or the explicit legacy null identity), 0.1 mm thickness, sorted unique Part IDs, Part-line count and net panel area at 0.000001 m² precision.
- Evidence rows are read only through own enumerable data descriptors for the consumed fields. Dense bounded arrays, valid material identities and unique Part provenance are required; accessors, malformed rows, stale/missing/extra groups and mismatched net area return one atomic `blocked` result with `summary: null` and no partial match count.
- Successful reconciliation returns a frozen validated summary and the exact matched group count. Input order of the consumption groups is irrelevant.
- The report does not contain quantity totals, so this check does not invent or compare quantities; Part IDs and the source summary's Part-line count establish row coverage. Supplier yield accuracy, prices, board dimensions, kerf, CNC standards and physical utilization are not verified.

Frontend handoff: before displaying a saved material-yield report as current, rebuild the material-consumption summary from the same live production result and require `status === "matched"`. A blocked result must remain visible as stale/unverified and must not expose a partial accepted summary. This domain API does not change JSON v1 or any browser file-picker/save workflow.


## DOM-316 — Teklif snapshot kabulünde güncel verim uzlaştırması

- createProjectQuotePricingSnapshot içinde kullanıcı materialYieldInputs verdiğinde, hesaplanan hazır verim özeti snapshot'a alınmadan önce aynı üretim sonucundan yeniden hesaplanan calculateProjectMaterialConsumptionSummary kanıtıyla reconcileProjectMaterialYieldSummaryWithConsumption üzerinden uzlaştırılır.
- Kabul için malzeme katalog kimliği (legacy null dahil), normalize malzeme etiketi, 0.1 mm kalınlık, sıralı Part kimlikleri ve 0.000001 m² net alan bire bir eşleşmelidir. Grup sayısının tek başına eşleşmesi yeterli değildir.
- Uzlaştırma blocked dönerse teklif snapshot'ı üretilmez; kısmi snapshot veya brüt/fire toplamı dışarı verilmez. Hesaplama hatası da fail-closed blocked sonucudur.
- materialYieldInputs verilmediğinde mevcut net tüketim fiyatlaması ve nested material-cost basis schema v1 korunur. Açık yield girdileriyle mevcut nested schema v3 kullanılır; quote snapshot zarfının v1/v2 sürümleri değiştirilmez.
- incomplete yield ve stock-sheet-purchase kuralları değişmez. Varsayılan verim, fire, fiyat, kur, quantity veya CNC standardı türetilmez.


### 2.8 Malzeme verim raporu JSON v2 — Part adet provenance

Kaynak: `domain/production/projectMaterialYield.ts` ve `domain/production/projectMaterialYieldFile.ts`.

- Mevcut `serializeProjectMaterialYieldFile` API'si JSON v1 üretmeye devam eder; böylece eski çağrıların ve quote-revision içindeki `ProjectMaterialYieldSummary` nesne şeklinin davranışı değişmez.
- Yeni `serializeProjectMaterialYieldFileV2(summary, consumption)` API'si güncel `calculateProjectMaterialConsumptionSummary` kanıtını zorunlu alır. Önce malzeme kimliği, normalize etiket, kalınlık, Part IDs ve net alanı uzlaştırır; sonra her malzeme/kalınlık satırına güvenli grup `totalQuantity` toplamını ekleyip `schemaVersion: 2` ve `units.totalQuantity: "pieces"` yazar.
- JSON v2 parser, `totalQuantity` alanını zorunlu tutar ve değerin Part ID adedinden küçük olmasını, kesirli/güvensiz sayıları veya yanlış birimi reddeder. V2 rapor uzlaştırması, güncel malzeme grubunun `totalQuantity` değeriyle rapor satırını da karşılaştırır. V2 serializer, zaten v2 olarak açılmış bir raporu da aynı güncel kanıtla yeniden uzlaştırabilir.
- JSON v1 parser ve serializer geriye dönük olarak korunur. Eski v1 dosyalarında quantity provenance bulunmadığı için v1 raporları önceki malzeme kimliği/kalınlık/Part ID/net alan kontrolleriyle okunup uzlaştırılır; v1 dosyasına var olmayan adet verisi eklenmez.
- Bu alan malzeme/kalınlık grubu toplamıdır; dosya, tek tek Part satırlarının quantity dağılımını ayrı ayrı sakladığını iddia etmez. UI save/open ve proje JSON bağlantısı UI-owned INT-003; browser/CSV adapter round-trip specialist-owned INT-002 kapsamındadır.
- Fiyat, fire varsayımı, nesting/kerf, levha standardı, CNC koordinatı veya fiziksel üretim onayı üretilmez.

## DOM-318 — Teklif revizyon geçmişinde material-yield quantity provenance v2

- Yeni ProjectQuoteMaterialYieldSnapshot kayıtları nested schemaVersion 2 kullanır ve her malzeme/kalınlık satırında totalQuantity saklar. Bu değer, DOM-316 kabulünde uzlaştırılmış aynı güncel ProjectMaterialConsumptionSummary grubundan alınır; materialId, 0.1 mm kalınlık, sıralı Part ID kapsamı ve 0.000001 m² net alan eşleşmeden adet kopyalanmaz.
- V2 satırındaki totalQuantity pozitif güvenli tam sayı olmalı ve benzersiz Part satırı sayısından küçük olamaz. Bu alan grup toplamıdır; tek tek Part satırlarının adet dağılımını temsil etmez.
- Legacy nested yield snapshot schemaVersion 1 kabul edilmeye devam eder. V1 satırına quantity eklenmez veya geriye dönük tahmin yapılmaz.
- Dış teklif snapshot v1/v2, material-cost basis v1/v2/v3 ve teklif geçmişi dosya zarfı v1 sürümleri değişmez. Teklif karşılaştırma dosyası zarfı v5 kalır; nested yield v1/v2 ayrımını korur.
- JSON/CSV uygulama adapter'ı, UI save/open akışı ve CNC postprocessor bu değişiklikte yer almaz; INT-003 UI-owned, INT-002/PERF-001 specialist-owned kalır. Makine standardı, fiyat veya fiziksel üretim kabulü çıkarılmaz.


## DOM-319 — Quote revision source-map audit and material-yield quantity provenance

- `calculateProjectQuoteRevisionSourceMapAudit` now exposes a per-revision `materialYield` field alongside line and stock-sheet provenance. It is `null` when that revision has no explicit yield snapshot; otherwise it returns the already validated nested snapshot without recalculating or changing it.
- Nested yield schema v1 remains quantity-free. Its audit rows do not gain a `totalQuantity` property. Nested schema v2 retains the exact aggregate Part quantity per material/thickness group, together with its existing Part IDs, yield percentage and net/gross/waste area evidence.
- The quantity remains a material/thickness group total, not a per-Part quantity distribution. The audit does not infer a value for legacy records or reconstruct it from Part count.
- `compareProjectQuoteRevisions` remains the comparison contract for monetary and yield endpoints; its nested v1/v2 snapshots carry their exact endpoint data through quote-comparison JSON. `compareProjectQuoteRevisionSourceMaps` and the standalone source-map comparison JSON v1 remain provenance-only and intentionally do not include yield quantities or monetary deltas.
- The source-map audit field is additive. No quote-history envelope, pricing snapshot, quote-comparison file or source-map comparison file version changes. No frontend, browser/CSV adapter, CNC or machine-specific output is changed.
- UI handoff: render `materialYield` as a separate per-revision group summary. Show `totalQuantity` only when nested `schemaVersion === 2`; never label the aggregate as an individual Part quantity. UI save/open remains INT-003-owned and browser/CSV fidelity remains INT-002 specialist-owned.


## DOM-320 — Teklif revizyonlarında malzeme/verim grubu farkları

```ts
compareProjectQuoteRevisions(history, fromRevisionId, toRevisionId)
``` artık açık malzeme verim snapshot'ı bulunan karşılaştırmalarda `materialYieldComparison.groupChanges` alanını üretir.

- Grup kimliği `materialId + thicknessMm` çiftidir; kalınlık mm cinsinden 0.1 mm hassasiyetle doğrulanmış endpoint snapshot'larından alınır.
- Gruplar malzeme kimliği ve sayısal kalınlığa göre deterministik sıralanır. Her fark `added`, `removed` veya `changed` türünü; başlangıç/hedef satır snapshot'larını ve sabit sıradaki `changedFields` listesini taşır.
- `totalQuantityDelta`, yalnızca iki eşleşen endpoint satırında da açık nested material-yield v2 `totalQuantity` değeri varsa sayısaldır. Legacy nested v1, eklenmiş veya kaldırılmış gruplar için değer `null` kalır.
- Bir endpoint v1, diğeri v2 ise `totalQuantityAvailability` bilgi farkı olarak işaretlenir; eski revizyona adet yazılmaz ve sayısal adet farkı hesaplanmaz.
- Standalone teklif karşılaştırma JSON v6 bu farkları saklar ve parser, gönderilen fark listesini doğrulanmış endpoint snapshot'larından yeniden hesaplayarak karşılaştırır. JSON v1-v5 eski şekilleriyle okunmaya devam eder; v5'te yalnızca `from`/`to` bulunur.
- Bu alan parasal teklif farkı, tedarikçi verim doğruluğu, levha optimizasyonu, CNC veya üretim onayı değildir. Fiyat ve makine standardı tahmin edilmez.

Frontend entegrasyon sözleşmesi: karşılaştırma paneli `materialYieldComparison.groupChanges` alanı varsa grup türünü, `groupId` değerini, `changedFields` listesini ve `totalQuantityDelta: null` durumunu açıkça gösterebilir. Legacy v5 dosyaları için bu alan bulunmayabilir; tüketici `from`/`to` endpoint'lerini kullanmaya devam etmelidir. UI/JSON project-file adapter dosyaları bu dilimde değiştirilmemiştir.


## DOM-321 — JSON v6 verim grubu farklarının geçmiş dışa/içe aktarma ve proje v2 geri yüklemesinde korunması

- DOM-320'nin materialYieldComparison.groupChanges alanı, standalone teklif geçmişi JSON v1 dosyasına yazılan revizyon snapshot'larından yeniden hesaplanır; geçmiş dosya zarfının sürümü değiştirilmez.
- Kabul edilen akış: serializeProjectQuoteRevisionHistoryFile → parseProjectQuoteRevisionHistoryFile → boş, aynı projectId değerine sahip proje JSON v2 zarfına importProjectQuoteRevisionHistoryFileIntoProject → JSON stringify/parse → readProjectQuoteRevisionHistoryFromProjectFile → compareProjectQuoteRevisions → karşılaştırma JSON v6 serialize/parse.
- Her aşamada grup farkı aynı materialId + thicknessMm kimliğini, changedFields sırasını ve endpoint snapshot'larını korumalıdır. Legacy nested material-yield v1 satırında totalQuantity bulunmaz; v1→v2 karşılaştırmasında totalQuantityAvailability bilgi farkı olarak kalır ve totalQuantityDelta null olur.
- JSON v1 standalone history ve project-v2 envelope sürümleri değişmez; v1 adet bilgisi geriye dönük tahmin edilmez. JSON v6 parser farkları doğrulanmış endpoint snapshot'larından yeniden doğrular.
- Bu test domain serializer/parser ve project-v2 domain envelope sınırını doğrular; gerçek editör startup/new/save/open yaşam döngüsü UI-owned INT-003 kapsamındadır. Browser/CSV adapter fidelity INT-002 specialist-owned kalır.
- CNC, nesting, tedarikçi verimi veya fiziksel atölye doğrulaması iddia edilmez.


## DOM-322 — Teklif karşılaştırma CSV v5: malzeme verim grubu farkları

- Teklif karşılaştırma CSV sürümü v5, mevcut total/category/line satırlarını korur ve yieldBasisJson ile yieldGroupJson sütunlarını ekler.
- Genel toplam satırındaki yieldBasisJson, doğrulanmış başlangıç/hedef malzeme maliyet temeli snapshot'larını ve groupChanges alanının var olup olmadığını taşır. Her malzeme/kalınlık farkı ayrı bir yield-group satırında taşınır; added/removed/changed satırları CSV kayıtlarında filtrelenebilir.
- Her JSON hücresi JSON.parse öncesi duplicate-key preflight'tan geçer. Sonrasında karşılaştırma JSON v6 domain validator'ından geçirilir; groupChanges endpoint snapshot'larından yeniden hesaplanıp bire bir doğrulanır. Tamper edilmiş grup satırı, yinelenen anahtar, eksik endpoint veya tutarsız delta atomik olarak blocked döner.
- CSV v1-v4 başlıkları geriye dönük okunmaya devam eder. Legacy nested yield v1 adet alanı olmayan biçimde korunur; v1→v2 karşılaştırmasında totalQuantityAvailability kalır ve totalQuantityDelta null olur.
- Dosya boyutu 1 MiB, teklif satır farkı 2.000 ve verim grubu farkı 10.000 kayıt sınırları korunur. Bilinmeyen adet, tedarikçi verimi, fiyat veya CNC standardı türetilmez.
- UI entegrasyonu ve tarayıcı download/upload adapter'ı bu domain CSV sözleşmesinin parçası değildir; INT-003 UI-owned, INT-002 specialist-owned kalır.

## DOM-323 — CSV v5 çoklu verim grubu sırası ve parser sınırları

- Farklı malzeme kimlikleri ve aynı malzemenin farklı kalınlıkları için yield-group satırları domain karşılaştırmasının kanonik materialId, ardından sayısal thicknessMm sırasını korur. Tüm teklif line satırları, yield-group satırlarından önce kalır.
- Çoklu grup CSV v5 export/import ve tekrar export byte-stability regresyonları, eklenen/kaldırılan/değişen grupların kimliğini ve nested v2 quantity değerlerini kayıpsız doğrular.
- UTF-8 parser sınırı tam 1 MiB ve 1 byte üzeri olarak test edilir. Aggregate record collector sınırı 8 sabit kayıt + 2.000 line + 10.000 yield-group = 12.008; 12.008 kayıt sınır hatası üretmez, 12.009 kayıt fail-closed reddedilir.
- 10.000 yield-group sınırı savunma amaçlı yapısal üst sınırdır; 1 MiB dosya limiti gerçek CSV'de bu sayıya ulaşılmadan önce devreye girebilir. Bu nedenle 10.000 adet grubun tek dosyada taşınabildiği iddia edilmez.
- CSV sürümü, JSON şeması, fiyat/quantity varsayımları ve CNC sözleşmesi değişmez; v1-v4 okuma uyumluluğu korunur.


## DOM-325 — CSV v5 exporter exact UTF-8 boundary

- The quote-comparison CSV v5 exporter counts UTF-8 bytes for each appended record, including the three-byte BOM and CRLF delimiters. The total output ceiling remains 1,048,576 bytes.
- A valid 600-group material-yield comparison with 240-code-unit multibyte material labels is used to construct an exact-limit export. Quote substitutions keep the JSON endpoint envelope bounded while exercising CSV cell escaping.
- The exact-limit CSV must retain the BOM and CRLF terminator, remain byte-identical on repeated export, and parse back as v5 with the same comparison, group identities and quantity provenance.
- Increasing one explicit source-reference field by one ASCII byte creates a valid JSON envelope whose CSV export must fail closed with status=blocked, csv=null and the 1 MiB diagnostic. No partial CSV is returned and the input comparison is not mutated.
- CSV columns/version and v1-v4 parser compatibility are unchanged. This is a domain serializer contract, not browser download/upload adapter validation; INT-002 remains specialist-owned.


## DOM-330 — Yönsel kenar bandı tüketim JSON v1 UTF-8 byte sınırı

Kaynak: domain/production/projectEdgeBandingConsumptionFile.ts.

- PROJECT_EDGE_BANDING_CONSUMPTION_FILE_MAX_BYTES standalone JSON v1 import ve export için 5.000.000 UTF-8 byte ceiling tanımlar.
- Mevcut 5.000.000 UTF-16 code-unit hızlı reddi korunur; byte sayımı ortak hasUtf8ByteLengthAtMost yardımcısıyla yapılır ve tam Uint8Array kopyası oluşturmaz.
- Parser, byte sınırını 64-frame duplicate-key preflight ve JSON.parse öncesinde uygular. Serializer aynı sınırı JSON metnini döndürmeden uygular.
- 5 MB UTF-8 exact boundary kabul edilir; +1 byte veya 5 MB altında UTF-16 uzunluğa sahip fakat byte sınırını aşan çok baytlı içerik blocked ve null file/groups/json ile atomik reddedilir.
- JSON v1 zarfı, mm/m birimleri, yönsel kimlik/provenance, 1.000 grup ve 10.000 benzersiz Part/mobilya kimliği limitleri, kanonik sıralama ve legacy küçük dosyalar değişmez.
- Bu standalone JSON sınırı frontend file-picker, CSV adapter, fiyat/fire/rulo hesabı, CNC postprocessor veya fiziksel atölye onayı sağlamaz; bunlar ayrı entegrasyon ve insan doğrulama işleridir.


## 2.6 Proje kesim planı JSON — identifier/provenance boyut sözleşmesi (DOM-335)

İncelenen kaynaklar: `domain/production/projectSheetCutPlanFile.ts`, `domain/production/sheetCutPlan.ts`, `domain/production/projectPartSnapshot.ts` ve `domain/production/sheetNestingLayout.ts`.

- Proje kesim planı `identifier()` doğrulaması yalnızca değerin string olmasını, boş olmamasını ve baş/son whitespace içermemesini ister. `sourcePartIds`, grup `materialId`, nested plan Part/material kimlikleri ve opsiyonel `stockSheetSource.sourceId/revision` için ayrı bir karakter veya UTF-8 byte uzunluk tavanı bulunmaz.
- `groupId` bağımsız serbest metadata değildir: malzeme kimliği ve 0.1 mm kalınlık ondalığından `JSON.stringify([materialId, normalizedThicknessTenthsMm])` ile türetilir ve yeniden hesaplanan grup anahtarıyla karşılaştırılır. Dolayısıyla uzun `materialId` aynı zamanda türetilmiş grup kimliğini de uzatır.
- Kaynak Part kimlikleri grup listeleri ve nested plan içindeki kaynaklarla eşleştirilir; JSON zarfı boyunca yinelenen/uyumsuz kimlikler reddedilir. Bu ilişkisel doğrulama string boyutunu sınırlamaz.
- Nested sheet planındaki Part/material kimlikleri de mevcut `identifier()` sözleşmesini kullanır. Fiziksel placement ve kaynak Part adet tavanları, ID string boyutuna üst sınır sağlamaz.
- `projectPartSnapshot` kendi canonical JSON içeriği için 8 MiB UTF-8 ve 64 derinlik sınırı uygular; snapshot entry ID'leri bu 8 MiB bütçesine dahildir. Bu bütçe, proje kesim planı zarfındaki diğer ID'leri, grup anahtarlarını veya levha sourceId/revision metadatasını kapsamaz.
- Mevcut JSON v1/v2/v3 dosyaları için gerçek maksimum ID/provenance uzunluğu veya üretici kaynaklı sözleşme kanıtı bulunmadığından bu incelemede yeni bir limit eklenmemiştir. Keyfî tavan eski geçerli dosyaları reddedebilir.

**DOM-335 çıkış kriteri:** Temsilî legacy v1/v2/v3 dosya korpusu veya yetkili üretici uzunluk sözleşmesi edin; tüm kimlik/provenance alanlarının aggregate UTF-8 hesabını parser ve serializer'da ortak uygula; tam sınır, +1 byte, legacy round-trip ve atomik blocked/null testlerini ekle. CNC/atölye formatı veya fiziksel üretim onayı bu byte bütçesinin kapsamı değildir.


## DOM-338 — proje kesim planı kurucusunda dense-array doğrulaması

Kaynak: domain/production/projectSheetCutPlan.ts (`createProjectSheetCutPlan`).

- Seçili `sourcePartIds`, hariç `excludedPartIds`, her grup `sourcePartIds`, `layoutReports` ve blocked batch raporu `diagnostics` listeleri, doğrulama öncesinde her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler `boş veya erişimci içeren öğe taşıyamaz` tanısıyla atomik blocked (result=null, json=null) sonuç verir; getter çalıştırılmaz.
- Layout rapor uzunluk denetimi dense kopya üzerinden yapılır; böylece sparse/accessor listeler uzunluk uyumsuzluğundan önce yakalanır.
- Doğrulama hataları paylaşılan `createSafeValidationError` factory ile üretilir; opak atılan değerler incelenmez veya mesajı çıkarılmaz.
- Geçerli dense girdilerin mm ölçüleri, 0.1 mm grup kimlikleri, adet/placement uzlaşısı, snapshot/provenance sözleşmesi ve JSON v1/v2/v3 wire formatı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.


## DOM-339 — proje levha nesting batch grubunda dense-array doğrulaması

Kaynak: domain/production/projectSheetNestingBatches.ts (`createProjectSheetNestingBatches`).

- Üretim raporu `result.parts`, açık seçim `partIds` ve `stockSheets` listeleri, doğrulama öncesinde her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler `boş veya erişimci içeren öğe taşıyamaz` tanısıyla atomik blocked (result=null) sonuç verir; getter çalıştırılmaz ve kısmi batch seti döndürülmez.
- Red, kanonik Part snapshot'ı, malzeme/kalınlık gruplaması ve grup başına nesting girdisi oluşturulmadan önce gerçekleşir; böylece bozuk liste hiçbir aşağı akış hesaplamasına ulaşmaz.
- Doğrulama hataları paylaşılan `createSafeValidationError` factory ile üretilir.
- Geçerli dense girdilerin mm ölçüleri, adet/quantity uzlaşısı, 0.1 mm grup kimlikleri, snapshot/provenance sözleşmesi ve JSON v1 wire formatı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.


## DOM-341 — tek levha nesting girdisinde dense-array doğrulaması

Kaynak: domain/production/sheetNestingInput.ts (`validateSheetNestingInput`).

- Parça listesi `parts`, doğrulama öncesinde her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler `boş veya erişimci içeren öğe taşıyamaz` tanısıyla atomik blocked (result=null) sonuç verir; getter çalıştırılmaz ve kısmi parça listesi döndürülmez.
- Red, parça normalizasyonu ve toplam adet (`totalPieceCount`) hesabından önce gerçekleşir; böylece delikli liste ready sonuçla eksik adet üretemez.
- Doğrulama hataları paylaşılan `createSafeValidationError` factory ile üretilir.
- Geçerli dense girdilerin mm ölçüleri, adet/quantity uzlaşısı, malzeme/kalınlık kimlikleri ve JSON v1 wire formatı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.


## DOM-342 — tek levha nesting yerleşim batch'inde dense-array doğrulaması

Kaynak: domain/production/sheetNestingLayout.ts (`calculateSheetNestingLayout` / `normalizeLayoutInput`).

- Batch parça listesi `parts`, doğrulama öncesinde her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler `Levha nesting batch parçaları boş veya erişimci içeren öğe taşıyamaz` tanısıyla atomik blocked (result=null) sonuç verir; getter çalıştırılmaz ve kısmi yerleşim döndürülmez.
- Red, parça normalizasyonu ve downstream `validateSheetNestingInput` çağrısından önce gerçekleşir; accessor öğeler artık getter çalıştırmadan reddedilir.
- Dense-list doğrulama hatası paylaşılan `createSafeValidationError` factory ile üretilir.
- Geçerli dense girdilerin mm ölçüleri, adet/quantity uzlaşısı, malzeme/kalınlık kimlikleri ve JSON v1 wire formatı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.


## DOM-343 — tek levha kesim planında dense-array doğrulaması

Kaynak: domain/production/sheetCutPlan.ts (`createSheetCutPlan` / `validateSheetCutPlanResult` ve diagnostics okuyan rapor girişleri).

- Batch parça listesi, yerleşim levha ve placement listeleri, kesim planı kaynak parça/levha/placement listeleri ve rapor diagnostics listeleri, doğrulama öncesinde her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler ilgili liste etiketiyle (`... boş veya erişimci içeren öğe taşıyamaz`) atomik blocked (result=null / json=null) sonuç verir; getter çalıştırılmaz ve kısmi plan döndürülmez.
- Red, parça/levha/placement normalizasyonu ve geometri/kerf uzlaşısından önce gerçekleşir; accessor öğeler artık getter çalıştırmadan reddedilir.
- Dense-list doğrulama hatası paylaşılan `createSafeValidationError` factory ile üretilir.
- Geçerli dense girdilerin mm ölçüleri, adet/quantity uzlaşısı, malzeme/kalınlık kimlikleri ve JSON v1 wire formatı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.


## DOM-344 — proje kesim planı güncelliğinde dense-array doğrulaması

Kaynak: domain/production/projectSheetCutPlanFreshness.ts (`validateProjectSheetCutPlanFreshness`).

- Güncel üretim raporu `result.parts` listesi ve v2/v3 `currentSelectedPartIds` listesi, doğrulama öncesinde her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler ilgili liste etiketiyle (`Güncel proje üretim Part listesi ...` / `Güncel seçili Part ID listesi ... boş veya erişimci içeren öğe taşıyamaz`) atomik blocked (result=null, json=null) sonuç verir; getter çalıştırılmaz ve kısmi/fresh plan döndürülmez.
- Snapshot karşılaştırması, Part ID indeksleme ve seçim uzlaşısı dense kopya üzerinden yapılır; bloklu sonuçta kayıtlı plandan gelen `sourcePartIds` korunur.
- Dense-list doğrulama hatası paylaşılan `createSafeValidationError` factory ile üretilir.
- Geçerli dense girdilerin mm ölçüleri, adet/quantity uzlaşısı, malzeme/kalınlık/damar kimlikleri, fresh/stale ayrımı ve JSON v1/v2/v3 biçimleri değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.

## DOM-347 — panel kesit geometrisinde dense-array doğrulaması

Kaynak: domain/production/panelCutoutGeometry.ts (`calculatePanelCutoutGeometry`).

- `cutouts` listesi, açıklık normalizasyonu öncesinde her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler `Panel açıklıkları boş veya erişimci içeren öğe taşıyamaz` tanısıyla güvenli doğrulama hatası verir; getter çalıştırılmaz, kısmi geometri döndürülmez ve ham `TypeError` sızdırılmaz.
- Açıklık kimliği/konum/boyut normalizasyonu, çakışma-temas reddi, net alan/hacim/çevre ve kenar bantlama toplamları dense kopya üzerinden hesaplanır.
- Dense-list doğrulama hatası paylaşılan `createSafeValidationError` factory ile üretilir.
- Geçerli dense girdilerin mm ölçüleri, 0.1 mm normalizasyonu ve geometri uzlaşısı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.

## DOM-349 — özel panel kataloğunda dense-array doğrulaması

Kaynak: domain/production/panelConstruction.ts (`validatePanelConstructionRequest`/`calculatePanelConstruction`).

- `materials` listesi ve her katalog kaydı için `thicknessesMm` listesi, normalizasyon öncesinde her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler ilgili liste etiketiyle (`Özel panel malzeme kataloğu …` / `<id> panel kalınlıkları …`) güvenli doğrulama hatası verir; getter çalıştırılmaz ve delikli ready sonuç döndürülmez.
- Katalog kimliği/adı, kalınlık 0.1 mm normalizasyonu ve Part malzeme/kalınlık/adet çözümü dense kopya üzerinden hesaplanır.
- Dense-list doğrulama hatası paylaşılan `createSafeValidationError` factory ile üretilir.
- Geçerli dense girdilerin mm ölçüleri, adet ve katalog uzlaşısı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.

## DOM-350 — çekmece kutusu kataloğunda dense-array doğrulaması

Kaynak: domain/production/drawerBoxConstruction.ts (`validateDrawerBoxConstructionRequest`/`calculateDrawerBoxConstruction`).

- `materials` listesi ve her katalog kaydı için `thicknessesMm` listesi, normalizasyon öncesinde her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler ilgili liste etiketiyle (`Çekmece panel malzeme kataloğu …` / `<id> panel kalınlıkları …`) güvenli doğrulama hatası verir; getter çalıştırılmaz ve delikli ready sonuç döndürülmez.
- Katalog kimliği/adı, kalınlık çözümü ve Part mm geometri/adet uzlaşısı dense kopya üzerinden hesaplanır.
- Dense-list doğrulama hatası paylaşılan `createSafeValidationError` factory ile üretilir.
- Geçerli dense girdilerin mm ölçüleri, adet ve katalog uzlaşısı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.

## DOM-351 — masa konstrüksiyonu kataloğunda dense-array doğrulaması

Kaynak: domain/production/tableConstruction.ts (`validateTableConstructionRequest`/`calculateTableConstruction`).

- `materials` listesi ve her katalog kaydı için `thicknessesMm` listesi, normalizasyon öncesinde her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler ilgili liste etiketiyle (`Masa panel malzeme kataloğu …` / `<id> panel kalınlıkları …`) güvenli doğrulama hatası verir; getter çalıştırılmaz ve delikli ready sonuç döndürülmez.
- Katalog kimliği/adı, kalınlık çözümü ve Part mm geometri/adet uzlaşısı dense kopya üzerinden hesaplanır.
- Dense-list doğrulama hatası paylaşılan `createSafeValidationError` factory ile üretilir.
- Geçerli dense girdilerin mm ölçüleri, adet ve katalog uzlaşısı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.

## DOM-352 — gardırop bölücü ve raflarında dense-array doğrulaması

Kaynak: domain/production/wardrobeConstruction.ts (`validateWardrobeConstructionRequest`/`calculateWardrobeConstruction`).

- `verticalDividers` ve `shelves` listeleri, spec doğrulaması öncesinde her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler ilgili liste etiketiyle (`Gardırop dikey bölücüleri …` / `Gardırop rafları …`) güvenli doğrulama hatası verir; getter çalıştırılmaz, delikli ready sonuç döndürülmez ve ham TypeError sızdırılmaz.
- Bölücü/raf mm yerleşimi, katalog kimliği/kalınlık çözümü ve Part geometri/adet uzlaşısı dense kopya üzerinden hesaplanır.
- Dense-list doğrulama hatası paylaşılan `createSafeValidationError` factory ile üretilir.
- Geçerli dense girdilerin mm ölçüleri, adet ve katalog uzlaşısı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.

## DOM-353 — kitaplık bölücü, raf ve raf destek donanımında dense-array doğrulaması

Kaynak: domain/production/bookshelfConstruction.ts (`validateBookshelfConstructionRequest`/`calculateBookshelfConstruction`).

- `verticalDividers`, `shelves` ve per-shelf `supportHardware` listeleri, spec doğrulaması öncesinde her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler ilgili liste etiketiyle (`Kitaplık dikey bölücüleri …` / `Kitaplık rafları …` / `<shelfId> raf destek donanımı …`) güvenli doğrulama hatası verir; getter çalıştırılmaz, delikli ready sonuç döndürülmez, ham TypeError sızdırılmaz ve destek-donanım toplamı delik atlanarak eksik uzlaştırılmaz.
- Bölücü/raf mm yerleşimi, katalog kimliği/kalınlık çözümü, destek-donanım satırları ve Part geometri/adet uzlaşısı dense kopya üzerinden hesaplanır; mevcut liste üst sınırları korunur.
- Dense-list doğrulama hatası paylaşılan `createSafeValidationError` factory ile üretilir.
- Geçerli dense girdilerin mm ölçüleri, adet, donanım satırları ve katalog uzlaşısı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.

## DOM-355 — malzeme tüketim CSV özet ve furnitureIds listelerinde dense-array doğrulaması

Kaynak: domain/production/projectMaterialSummaryCsv.ts (`serializeProjectMaterialConsumptionCsv`/`validateFurnitureIds`).

- Üst düzey malzeme özeti listesi ve grup `furnitureIds` listesi, `.map`/`.entries()` ile okunmadan önce her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler ilgili liste etiketiyle (`Malzeme özeti …` / `<grup etiketi> mobilya kimlikleri …`) bloklanmış atomik sonuç verir; getter çalıştırılmaz, delikli ready CSV döndürülmez ve ham TypeError sızdırılmaz.
- Malzeme grubu sayısı mevcut 1.000 sınırıyla, Part/furnitureIds kimlik sıra ve benzersizlik kontrolleri dense kopya üzerinden korunur; mm/m²/m³ birimleri, adet uzlaşısı ve CSV v1 biçimi değişmez.
- Geçerli dense girdilerin birimleri, adetleri, provenance uzlaşısı ve round-trip davranışı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.

## DOM-356 — malzeme tüketim özeti JSON özet ve Part kimlik listelerinde dense-array doğrulaması

Kaynak: domain/production/projectMaterialSummaryFile.ts (`serializeProjectMaterialConsumptionSummaryFile`/`validateMaterialSummaries`/`validateMaterialSummary`/`stripFurnitureIds`).

- Üst düzey malzeme özeti listesi ve grup `partIds` listesi, `.map`/`.entries()` ile okunmadan önce her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler ilgili liste etiketiyle (`Malzeme özeti …` / `<grup etiketi> Part kimlikleri …`) bloklanmış atomik sonuç verir; getter çalıştırılmaz, delikli ready JSON döndürülmez ve ham TypeError sızdırılmaz.
- Malzeme grubu sayısı mevcut 1.000 sınırıyla, Part kimlik sıra ve benzersizlik kontrolleri dense kopya üzerinden korunur; mm/m²/m³ birimleri, adet uzlaşısı ve JSON v1 biçimi değişmez. Sınırı aşan üst liste, öğeleri okunmadan reddedilir.
- Geçerli dense girdilerin birimleri, adetleri, provenance uzlaşısı ve round-trip davranışı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.

## DOM-357 — kenar bandı tüketim JSON grup ve kimlik listelerinde dense-array doğrulaması

Kaynak: domain/production/projectEdgeBandingConsumptionFile.ts (`serializeProjectEdgeBandingConsumptionFile`/`validateGroups`/`validateGroup`).

- Üst düzey grup listesi ile grup `partIds` ve `furnitureIds` listeleri, `.entries()`/doğrudan döngü ile okunmadan önce her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler ilgili liste etiketiyle (`Kenar bandı grupları …` / `<grup etiketi> Part kimlikleri …` / `<grup etiketi> mobilya kimlikleri …`) bloklanmış atomik sonuç verir; getter çalıştırılmaz, delikli ready JSON döndürülmez.
- Grup sayısı mevcut 1.000 sınırıyla, toplam Part/mobilya kimliği mevcut 10.000 sınırlarıyla, Part/furnitureIds kimlik sıra ve benzersizlik kontrolleri dense kopya üzerinden korunur; mm/m birimleri, adet uzlaşısı ve JSON v1 biçimi değişmez. Sınırı aşan üst liste, öğeleri okunmadan reddedilir.
- Geçerli dense girdilerin birimleri, adetleri, provenance uzlaşısı ve round-trip davranışı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.

## DOM-359 — kenar bandı rulo maliyet CSV kaynak ve maliyet satırı listelerinde dense-array doğrulaması

Kaynak: domain/production/projectEdgeBandingRollCostCsv.ts (`serializeProjectEdgeBandingRollCostCsv`/`validateReadySummary`/`validateSortedIds`).

- Üst düzey `lineSources` listesi, `costSummary.lines` listesi ve kaynak `partIds`/`furnitureIds` listeleri, `.map`/indeks/`.entries()` ile okunmadan önce her indeks için own data descriptor ister. Sparse (delikli) veya getter/accessor taşıyan listeler ilgili liste etiketiyle (`Rulo maliyet kaynakları …` / `Rulo maliyet satırları …` / `<kaynak etiketi> Part ID'leri …`) bloklanmış atomik sonuç verir; getter çalıştırılmaz, delikli ready CSV döndürülmez ve ham TypeError sızdırılmaz.
- Satır sayısı mevcut 1.000 sınırıyla, satır/uzunluk/adet ve para birimi toplamı uzlaşısı, Part/furnitureIds kimlik sıra ve benzersizlik kontrolleri dense kopya üzerinden korunur; mm birimi ve CSV v1 biçimi değişmez.
- Geçerli dense girdilerin birimleri, adetleri, provenance uzlaşısı ve round-trip davranışı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.

## DOM-361 — kenar bandı rulo maliyet özetinde rulo planı zarf/satır/kimlik girdilerinde dense-array doğrulaması

Kaynak: domain/production/projectEdgeBandingRollCostSummary.ts (`calculateProjectEdgeBandingRollCostSummary`/`validateRollPlan`/`validateSourceIds`/`validateTextList`).

- Rulo planı zarfı (`status`/`plans`/`missingRollSpecs`/`diagnostics`), plan satırları (`plans`) ve satır içi `partIds`/`furnitureIds` ile zarf `missingRollSpecs`/`diagnostics` listeleri, herhangi bir alan değeri okunmadan önce own data descriptor ile dense kopyaya alınır. Sparse (delikli), ek özellikli veya getter/accessor taşıyan girdiler ilgili etiketle bloklanmış atomik sonuç verir; getter çalıştırılmaz ve bozuk girdiden ready maliyet üretilmez.
- Plan sayısı mevcut 1.000 sınırı, kaynak kimlik sayısı mevcut 10.000 sınırı, mm uzunluk/rulo adedi/satın alınan uzunluk aritmetik uzlaşısı, para birimi toplamları ve Part/furnitureIds benzersizlik kontrolleri dense kopya üzerinden korunur; rulo fiyat tablosu ve teklif snapshot proje dosyası yollarının mevcut descriptor-safe davranışı değişmez.
- Geçerli dense girdilerin birimleri (mm rulo/satın alma uzunlukları), adetleri, toplamları ve provenance uzlaşısı değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.

## DOM-363 — dolap konstrüksiyonu malzeme kataloğu girdilerinde dense-array doğrulaması

Kaynak: domain/production/cabinetConstruction.ts (`validateCabinetConstructionRequest`/`copyCabinetMaterialCatalog`/`copyDenseThicknessList`).

- Panel malzeme kataloğu (`materials`), kayıt içi `thicknessesMm` listeleri ve `panelMaterialOverrides`, validated request döndürülmeden önce own data descriptor ile dense kopyaya alınır. Sparse (delikli), ek özellikli veya getter/accessor taşıyan girdiler ilgili etiketle reddedilir; getter çalıştırılmaz, kaynak istek değiştirilmez ve bozuk katalog validated request içinde taşınmaz.
- Katalog sayısı mevcut 10.000 sınırı, izinli katalog alanları (`id`/`name`/`category`/`decor`/`thicknessesMm`/`unit`), mm ölçüleri, parça adetleri, 0.1 mm kalınlık ve katalog malzeme kimliği uzlaşısı dense kopya üzerinden korunur; gardırop/kitaplık/TV ünitesi delegasyonları aynı sınırı kullanır. `thicknessesMm` dizi değilse önceki davranış korunur ve değer katalog çözümlemesinde reddedilir.
- Geçerli dense girdilerin ölçüleri, adetleri ve malzeme/override kimlikleri değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; CNC/makine standardı veya fiziksel atölye onayı sağlamaz.

## DOM-364 — proje levha yerleşim girdisinde dense-array doğrulaması

Kaynak: domain/production/projectSheetNestingInput.ts (`createProjectSheetNestingInput`/`copyDataRecord`/`copyDenseValueList`).

- İstek zarfı, üretim raporu ve sonuç kayıtları, üretim Part listesi ve Part kayıtları, açık seçim `partIds`, `grainDirectionsByPartId` eşlemesi ve `sheet` kaydı, downstream `validateSheetNestingInput` çağrılmadan önce own data descriptor ile dense kopyaya alınır. Sparse (delikli), ek özellikli veya getter/accessor taşıyan girdiler ilgili etiketle bloklanmış atomik sonuç verir; getter çalıştırılmaz, bozuk girdiden ready batch üretilmez ve opaque Proxy hataları mevcut generic tanıya dönüşür.
- Part/seçim listeleri 100.000 kayıt sınırıyla, kayıt alanları düz JSON nesnesi ve own enumerable data property zorunluluğuyla doğrulanır; mm levha/parça ölçüleri, 0.1 mm normalizasyonu, kerf, malzeme/kalınlık kimlikleri, damar yönleri, quantity ve toplam parça adedi uzlaşısı dense kopya üzerinden korunur.
- Geçerli dense girdilerin ölçüleri, adetleri ve provenance kimlikleri değişmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; yerleşim algoritması, kesim planı veya CNC/makine standardı sağlamaz.

## DOM-365 — proje levha batch gruplamasında dense-array doğrulaması

Kaynak: domain/production/projectSheetNestingBatches.ts (`createProjectSheetNestingBatches`/`copyDataRecord`/`copyDenseValueList`).

- İstek zarfı, üretim raporu ve sonuç kayıtları, üretim Part listesi ve Part kayıtları, açık seçim `partIds`, `stockSheets` listesi, her levha tanımı kaydı ve levha kaydı, gruplama/snapshot/downstream batch çağrılarından önce own data descriptor ile dense kopyaya alınır. Sparse (delikli), ek özellikli veya getter/accessor taşıyan girdiler ilgili etiketle bloklanmış atomik sonuç verir; getter çalıştırılmaz, bozuk girdiden ready batch seti üretilmez ve hata tanıları güvenli mesajlarla sınırlıdır.
- Part/seçim/levha tanımı listeleri 100.000 kayıt sınırıyla, kayıt alanları düz JSON nesnesi ve own enumerable data property zorunluluğuyla doğrulanır; mm levha/parça ölçüleri, 0.1 mm kalınlık normalizasyonu, kerf, malzeme/kalınlık kimlikleri, damar yönleri, quantity ve grup/toplam parça adedi uzlaşısı dense kopya üzerinden korunur.
- Geçerli dense girdilerin ölçüleri, adetleri ve provenance kimlikleri değişmez; kaynak istek değiştirilmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; yerleşim algoritması, kesim planı veya CNC/makine standardı sağlamaz.

## DOM-366 — levha satın alma maliyeti özetinde dense-array doğrulaması

Kaynak: domain/production/projectSheetNestingStockCostSummary.ts (`calculateProjectSheetNestingStockCostSummary`/`copyDataRecord`/`copyDenseValueList`).

- İstek zarfı (izinli alanlarla), `sheetPrices` listesi ve her levha fiyat kaydı, alan özeti/downstream maliyet hesaplarından önce own data descriptor ile dense kopyaya alınır. Sparse (delikli), ek özellikli veya getter/accessor taşıyan girdiler atomik `blocked` sonuç verir; getter çalıştırılmaz, bozuk girdiden ready maliyet üretilmez ve opaque Proxy hataları generic tanıya dönüşür.
- Fiyat listesi 100.000 kayıt sınırıyla, kayıt alanları düz JSON nesnesi ve own enumerable data property zorunluluğuyla doğrulanır; mm kalınlıklar, 0.1 mm normalizasyonu, levha adetleri, minor-unit fiyat/toplamları, para birimi ve kaynak Part kimlikleri uzlaşısı dense kopya üzerinden korunur.
- Geçerli dense girdilerin ölçüleri, adetleri ve provenance kimlikleri değişmez; kaynak istek değiştirilmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; yerleşim algoritması, kesim planı veya CNC/makine standardı sağlamaz.

## DOM-367 — proje kesim planı alan özetinde zarf/grup/nested plan girdilerinde dense-array doğrulaması

Kaynak: domain/production/projectSheetCutPlanAreaSummary.ts (`calculateProjectSheetCutPlanAreaSummary`/`copyDataRecord`/`copyDenseValueList`/`copyCutPlanReport`).

- İstek zarfı (izinli alanlarla), seçili ve grup Part ID listeleri, her grup kaydı ve nested kesim planı raporu (rapor, plan, levha tanımı, kenar trim, kaynak Part, levha ve placement kayıtları) downstream alan özeti/uzlaşma hesaplarından önce own data descriptor ile dense kopyaya alınır. Sparse (delikli), ek özellikli veya getter/accessor taşıyan girdiler atomik `blocked` sonuç verir; getter çalıştırılmaz, bozuk girdiden ready özet üretilmez ve opaque Proxy hataları generic tanıya dönüşür.
- Listeler 100.000 kayıt sınırıyla, kayıt alanları düz JSON nesnesi ve own enumerable data property zorunluluğuyla doğrulanır; mm geometri, 0.1 mm normalizasyonu, levha adetleri, alan toplamları ve kaynak Part kimlikleri uzlaşısı dense kopya üzerinden korunur.
- Geçerli dense girdilerin ölçüleri, adetleri ve provenance kimlikleri değişmez; kaynak istek değiştirilmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; yerleşim algoritması, kesim planı veya CNC/makine standardı sağlamaz.

## DOM-368 — TV ünitesi konstrüksiyonunda zarf/bölücü/raf liste ve kayıtlarında dense-array doğrulaması

Kaynak: domain/production/tvUnitConstruction.ts (`calculateTvUnitConstruction`/`copyPlainDataRecord`/`copyTvUnitRecordList`).

- İstek zarfı (izinli alanlarla), dikey bölücü listesi (en fazla 100 kayıt), raf listesi (en fazla 500 kayıt), her bölücü/raf kaydı ve nested `edgeBanding` kaydı downstream gövde hesabından önce own data descriptor ile dense kopyaya alınır. Sparse (delikli), ek özellikli veya getter/accessor taşıyan girdiler atomik hata verir; getter çalıştırılmaz, bozuk girdiden geçerli Part listesi üretilmez ve opaque Proxy hataları kayıtlı güvenli tanıya dönüşür.
- Kayıt alanları düz JSON nesnesi ve own enumerable data property zorunluluğuyla doğrulanır; mm geometri, 0.1 mm normalizasyonu, Part adetleri ve katalog malzeme/kalınlık kimlikleri uzlaşısı dense kopya üzerinden korunur.
- Geçerli dense girdilerin ölçüleri, adetleri ve kimlikleri değişmez; kaynak istek değiştirilmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; yerleşim algoritması, kesim planı veya CNC/makine standardı sağlamaz.

## DOM-369 — `sheetCutPlan` kayıt alanlarında dense-array ve own-data doğrulaması

Kaynak: domain/production/sheetCutPlan.ts (`createSheetCutPlan`/`validateSheetCutPlanResult`/`calculateSheetCutPlanAreaSummary`/`parseSheetCutPlanJson`/`serializeSheetCutPlanJson`/`copyPlainDataRecord`/`denseDataArray`).

- İstek, batch, layout raporu/sonucu ve plan zarfları (izinli alanlarla), batch parçası, levha, kenar trim, layout levhası/placement ve plan kaynak parçası/levha/placement kayıtları downstream geometri denetiminden önce own data descriptor ile dense kopyaya alınır; alt katmanlara yalnızca kopyalanmış kayıtlar iletilir. Sparse (delikli), ek özellikli/subclass veya getter/accessor taşıyan girdiler atomik `blocked` sonuç verir; getter çalıştırılmaz, bozuk girdiden `ready` plan üretilmez ve opaque Proxy hataları kayıtlı güvenli tanıya dönüşür.
- Kayıt alanları düz JSON nesnesi ve own enumerable data property zorunluluğuyla, listeler standart prototip ve yoğun indeks zorunluluğuyla doğrulanır; mm geometri, 0.1 mm normalizasyonu, fiziksel adetler, kerf ayrımı, alan toplamları ve kaynak Part kimlikleri uzlaşısı dense kopya üzerinden korunur.
- Geçerli dense girdilerin ölçüleri, adetleri ve kimlikleri değişmez; kaynak istek değiştirilmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; yerleşim algoritması, kesim planı veya CNC/makine standardı sağlamaz.

## DOM-371 — kesim planı freshness girdilerinde dense-array ve own-data doğrulaması

Kaynak: domain/production/projectSheetCutPlanFreshness.ts (`validateProjectSheetCutPlanFreshness`/`denseDataArray`).

- `grainDirectionsByPartId` eşlemesi (en fazla 100.000 kayıt) ile güncel üretim Part listesi (en fazla 100.000 kayıt) ve her Part kaydı, freshness karşılaştırmasından ve downstream nesting girdisinden önce own data descriptor ile dense kopyaya alınır; alt katmanlara yalnızca kopyalanmış kayıtları taşıyan üretim raporu iletilir. Sparse (delikli), ek özellikli/subclass veya getter/accessor taşıyan girdiler atomik `blocked` sonuç verir; getter çalıştırılmaz, bozuk girdiden `fresh` plan üretilmez ve opaque Proxy hataları kayıtlı genel tanıya dönüşür.
- Kayıt alanları düz JSON nesnesi ve own enumerable data property zorunluluğuyla, listeler standart prototip ve yoğun indeks zorunluluğuyla doğrulanır; mm geometri, 0.1 mm normalizasyonu, fiziksel adetler ve kaynak Part kimlikleri uzlaşısı dense kopya üzerinden korunur; geçerli dense girdi `fresh` kalır.
- Geçerli dense girdilerin ölçüleri, adetleri ve kimlikleri değişmez; kaynak istek değiştirilmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; yerleşim algoritması, kesim planı veya CNC/makine standardı sağlamaz.

## DOM-372 — kenar bandı tüketim JSON girdilerinde dense-array ve own-data doğrulaması

Kaynak: domain/production/projectEdgeBandingConsumptionFile.ts (`serializeProjectEdgeBandingConsumptionFile`/`parseProjectEdgeBandingConsumptionFile`).

- Grup kayıtları, JSON zarfı ve `units` kaydı ile grup listesi (en fazla 1.000 kayıt) ve Part/mobilya ID listeleri (grup başına en fazla 10.000 kayıt), doğrulamadan ve JSON çıktısından önce own data descriptor ile dense kopyaya alınır; alt katmanlara yalnızca kopyalanmış kayıtlar iletilir. Sparse (delikli), ek özellikli/subclass veya getter/accessor taşıyan girdiler atomik `blocked` sonuç verir; getter çalıştırılmaz, bozuk girdiden `ready` tüketim üretilmez ve opaque Proxy hataları kayıtlı genel tanıya dönüşür.
- Kayıt alanları düz JSON nesnesi ve own enumerable data property zorunluluğuyla, listeler standart prototip ve yoğun indeks zorunluluğuyla doğrulanır; mm uzunluk toplamları, mm/m adet uzlaşısı, kenar adetleri ve Part/mobilya kimlikleri provenance'ı dense kopya üzerinden korunur; geçerli dense girdi `ready` kalır.
- Geçerli dense girdilerin ölçüleri, adetleri ve kimlikleri değişmez; kaynak grup değiştirilmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; yerleşim algoritması, kesim planı veya CNC/makine standardı sağlamaz.

## DOM-373 — malzeme tüketim JSON girdilerinde dense-array ve own-data doğrulaması

Kaynak: domain/production/projectMaterialSummaryFile.ts (`serializeProjectMaterialConsumptionSummaryFile`/`parseProjectMaterialConsumptionSummaryFile`).

- Özet kayıtları, iç içe kenar bantlama kaydı, JSON zarfı ve `units` kaydı ile özet listesi (en fazla 1.000 kayıt) ve Part kimliği listeleri (en fazla 10.000 kayıt), doğrulamadan ve JSON çıktısından önce own data descriptor ile dense kopyaya alınır; `furnitureIds` yalnızca serializer kopyasından silinir ve strict JSON parser tarafından hâlâ reddedilir; alt katmanlara yalnızca kopyalanmış kayıtlar iletilir. Sparse (delikli), ek özellikli/subclass veya getter/accessor taşıyan girdiler atomik `blocked` sonuç verir; getter çalıştırılmaz, bozuk girdiden `ready` tüketim üretilmez ve opaque Proxy hataları kayıtlı genel tanıya dönüşür.
- Kayıt alanları düz JSON nesnesi ve own enumerable data property zorunluluğuyla, listeler standart prototip ve yoğun indeks zorunluluğuyla doğrulanır; mm kalınlık, m²/m³ toplamları, kenar bantlama uzunlukları, fiziksel adetler ve Part kimlikleri provenance'ı dense kopya üzerinden korunur; geçerli dense girdi `ready` kalır.
- Geçerli dense girdilerin ölçüleri, adetleri ve kimlikleri değişmez; kaynak özet değiştirilmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; yerleşim algoritması, kesim planı veya CNC/makine standardı sağlamaz.

## DOM-374 — malzeme tüketim ve kenar bandı tüketim CSV girdilerinde dense-array ve own-data doğrulaması

Kaynak: domain/production/projectMaterialSummaryCsv.ts (`serializeProjectMaterialConsumptionCsv`/`parseProjectMaterialConsumptionCsv`) ve domain/production/projectEdgeBandingConsumptionCsv.ts (`serializeProjectEdgeBandingConsumptionCsv`/`parseProjectEdgeBandingConsumptionCsv`).

- Malzeme özet kayıtları `furnitureIds` alanına erişmeden önce own data descriptor ile kopyalanır; özet listesi (en fazla 1.000 kayıt) ve mobilya kimliği listeleri (en fazla 10.000 kayıt), kenar bandı grupları ise sertleştirilmiş JSON dosya doğrulayıcısıyla denetlenir. Sparse (delikli), ek özellikli/subclass veya getter/accessor taşıyan girdiler atomik `blocked` sonuç verir; getter çalıştırılmaz, bozuk girdiden `ready` CSV üretilmez ve opaque Proxy hataları kayıtlı genel tanıya dönüşür.
- Kayıt alanları düz nesne ve own enumerable data property zorunluluğuyla, listeler standart prototip ve yoğun indeks zorunluluğuyla doğrulanır; mm kalınlık/uzunluklar, m²/m³ toplamları, kenar adetleri, fiziksel adetler ve Part/mobilya kimlikleri provenance'ı dense kopya üzerinden korunur; geçerli dense girdi `ready` kalır.
- Geçerli dense girdilerin ölçüleri, adetleri ve kimlikleri değişmez; kaynak kayıtlar değiştirilmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; yerleşim algoritması, kesim planı veya CNC/makine standardı sağlamaz.

## DOM-375 — teklif özeti JSON ve CSV girdilerinde dense-array ve own-data doğrulaması

Kaynak: domain/production/projectQuoteSummaryFile.ts (`serializeProjectQuoteSummaryFile`/`parseProjectQuoteSummaryFile`) ve domain/production/projectQuoteSummaryCsv.ts (`serializeProjectQuoteSummaryCsv`/`parseProjectQuoteSummaryCsv`).

- Özet, maliyet özeti, kategori toplamları, maliyet satırı ve kaynak eşleme kayıtları ile JSON zarfı ve `units` kaydı, satır/kaynak listeleri (en fazla 10.000 kayıt) ve Part/mobilya kimliği listeleri (en fazla 10.000 kayıt), doğrulamadan ve çıktıdan önce own data descriptor ile dense kopyaya alınır; alt katmanlara yalnızca kopyalanmış kayıtlar iletilir. Sparse (delikli), ek özellikli/subclass veya getter/accessor taşıyan girdiler atomik `blocked` sonuç verir; getter çalıştırılmaz, bozuk girdiden `ready` teklif üretilmez ve opaque hatalar (CSV bozuk JSON hücresi dahil) kayıtlı genel tanıya dönüşür.
- Kayıt alanları düz nesne ve own enumerable data property zorunluluğuyla, listeler standart prototip ve yoğun indeks zorunluluğuyla doğrulanır; mm rulo uzunlukları, kategori/genel toplamları, fiziksel adetler ve Part/mobilya/donanım kimlikleri provenance'ı dense kopya üzerinden korunur; geçerli dense girdi `ready` kalır.
- Geçerli dense girdilerin ölçüleri, adetleri ve kimlikleri değişmez; kaynak özet değiştirilmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; yerleşim algoritması, kesim planı veya CNC/makine standardı sağlamaz.

## DOM-376 — fiyatlı tüketim ve teklif roll planı girdilerinde üretim raporu zarfı descriptor-safe kopyalama

Kaynak: domain/production/projectPricedConsumption.ts (`calculateProjectPricedConsumptionSummary`) ve domain/production/projectQuoteSummary.ts (`calculateProjectQuoteSummary` roll dalı); ortak yardımcı domain/production/descriptorSafeInput.ts (`copyDenseDataRecordList`).

- Üretim raporu zarfı (schemaVersion/status/firstError/result), sonuç kaydı (schemaVersion/furniture/parts/hardwareItems) ve fiyatlama seçenekleri, alan değeri okunmadan/doğrulama ve downstream hesapları beslemeden önce own data descriptor ile düz nesne kopyaya alınır; alt hesaplara yalnızca kopyalanmış kayıtlar iletilir. Accessor, class-instance veya Proxy taşıyan girdiler atomik `blocked` sonuç verir; getter çalıştırılmaz, bozuk girdiden `ready` fiyatlı tüketim/teklif üretilmez ve opaque Proxy/throw mesajları (raporun tamamından kaçanlar dahil) kayıtlı genel tanıya dönüşür.
- `copyDenseDataRecordList` iç hataları kayıtlı güvenli mesajlar üretir; reflection sırasında opaque bir değer fırlatılırsa yabancı hata mesajı yeniden fırlatılmaz, etiketli genel tanı kullanılır.
- Geçerli dense girdilerin mm kalınlık/uzunlukları, m²/adet miktarları, para birimi toplamları ve Part/mobilya/donanım provenance'ı dense kopya üzerinden korunur; geçerli dense girdi `ready` kalır.
- Geçerli dense girdilerin ölçüleri, adetleri ve kimlikleri değişmez; kaynak rapor/seçenek nesneleri değiştirilmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; yerleşim algoritması, kesim planı veya CNC/makine standardı sağlamaz.

## DOM-377 — proje üretim agregatöründe descriptor-safe zarf, kimlik ve kayıt kopyalama

Kaynak: domain/production/projectProduction.ts (`calculateCabinetProjectProductionWithDiagnostics`/`calculateCabinetProjectProduction`).

- Üretim zarfı alanları (schemaVersion/furniture/drawerBoxes/panelCutouts/hardwareItems/edgeBandingCatalog/edgeBandingAssignments), mobilya kimlik ve aile alanları, çekmece grubu kimliği, donanım/kenar bandı atama/panel açıklığı kayıtları, alan değeri okunmadan önce own data descriptor ile düz/kapalı kayıt kopyaya alınır; zarf listeleri (en fazla 100.000 satır; donanım kaynak Part ID listesinde mevcut 10.000 sınırı) descriptor length, standart prototip, yoğun indeks ve own enumerable öğe zorunluluğuyla doğrulanır; downstream hesaplama yalnızca kopyalanmış zarf alanlarını tüketir. Kenar bandı katalog listesi okuyucusu da standart prototip zorunluluğunu uygular ve DOM-308 tanılarını korur.
- Accessor, sparse/ek özellikli/subclass liste, class-instance zarf/kayıt veya fırlatan Proxy taşıyan girdiler atomik `blocked` sonuç verir; getter çalıştırılmaz, bozuk girdiden `ready` üretim raporu üretilmez ve opaque Proxy/throw mesajları kayıtlı genel tanılara dönüşür.
- Geçerli dense girdilerin mm ölçüleri (764×720×542 iç ölçü dahil), Part adetleri, donanım adet/provenance'ı ve kenar bandı atama uzlaşısı korunur; geçerli dense girdi `ready` kalır ve kaynak istek değiştirilmez. Bu koruma doğrudan domain API çağrılarındaki bozuk in-memory nesneleri hedefler; yerleşim algoritması, kesim planı veya CNC/makine standardı sağlamaz.

## DOM-379 — proje kesim planı dosyasında descriptor-safe zarf, sonuç, grup ve iç plan kopyalama

`projectSheetCutPlanFile.ts` (JSON v1/v2/v3 serileştirme ve ayrıştırma) rapor, sonuç, grup, levha kaynağı ve JSON zarfı kayıtlarını alan değeri okumadan önce own-data descriptor kopyasına alır; kapalı izinli-anahtar kümeleri accessor, non-enumerable, sembol anahtarlı, class-instance ve ek alanlı kayıtları reddeder. Kaynak Part, grup, grup Part kimliği ve tanı listeleri en fazla 100.000 öğe, descriptor length, standart dizi prototipi, yoğun sıralı indeksler ve own enumerable data öğeler ister (mevcut 100.000 seçili kaynak Part tanısı korunur). İç kesim planı, DOM-369'da sertleştirilmiş tek levha plan parser'ına serileştirilmeden önce mevcut 64 derinlik tavanıyla düz JSON verisi olarak derin kopyalanır; undefined/function/symbol nesne alanları JSON.stringify atlama semantiğiyle düşürülür, dizi öğeleri null olur. Döngüsel ve accessor planlar getter çalıştırmadan atomik bloklanır. Kabul/test: DOM-379 regresyonu tüm düzeylerde sıfır getter çalışması, atomik blocked sonuç/JSON ve gizli Proxy mesajı sızıntısı yokluğu ile dense geçerli mm ölçü, adet ve kaynak Part kapsamını doğrular; wire formatları değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-380 — kesim planı export kapısında sınırlı descriptor-safe tanı kopyalama

`projectSheetCutPlanExport.ts` içindeki `safeRecord`/`safeArray` yardımcıları (export kapısı isteği ve `readProductionDiagnostics` doğrudan okuyucusu) kayıtlı güvenli mesajları koruyup yabancı Proxy reflection throw'larını `<label> güvenli biçimde incelenemedi.` tanısına dönüştürür; tanı listeleri (unsupported/blocked furniture, projectErrors, exportBlockers) ve material-identity conflict kaynak listeleri en fazla 100.000 öğe ister, sınır `Reflect.ownKeys` taramasından önce length descriptor'ından denetlenir. Accessor/sparse/ek özellikli/subclass girdi atomik blocked sonuç verir; getter çalıştırılmaz, kısmi JSON/sonuç dönülmez ve opaque Proxy mesajları sızdırılmaz. Kabul/test: DOM-380 regresyonu doğrudan okuyucu/girdi düzeyi fırlatan Proxy'ler, 100.001 öğe taşması, tam 100.000 sınırında source/furnitureId/family/code/message provenance korunumu ve kaynak rapor mutasyonsuzluğunu doğrular; wire formatı değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-381 — proje kesim planı oluşturmada descriptor-safe kayıt ve liste kopyalama

`projectSheetCutPlan.ts` (`createProjectSheetCutPlan`) istek, batch raporu/sonuç, grup, batch, batch parçası, kullanıcı levhası, layout eşlemesi ve snapshot zarfı/kayıtlarını alan değeri okumadan önce own-data descriptor ile düz/null-prototype kopyaya alır; accessor, non-enumerable, sembol anahtarlı ve class-instance kayıtlar reddedilir. Batch grubu, batch parçası, layout raporu, snapshot kaydı ve tanı listeleri en fazla 100.000 öğe, descriptor length (sınır `Reflect.ownKeys` taramasından önce denetlenir), standart dizi prototipi, yoğun sıralı indeksler ve own enumerable data öğeler ister. Modül içi doğrulama hatalarının tamamı kayıtlı güvenli mesajlardır; opaque Proxy reflection throw'ları `<label> güvenli biçimde incelenemedi.` tanısına dönüşür ve ham mesajlar sızdırılmaz. Snapshot zarfı/kayıtları bu tüketici sınırında kopyalanır; doğrudan snapshot API sertleştirmesi DOM-345 (sahiplenilmiş PR #433) olarak kalır. Kabul/test: DOM-381 regresyonu tüm düzeylerde sıfır getter çalışması, atomik blocked sonuç/JSON ve gizli Proxy mesajı sızıntısı yokluğu ile dense geçerli mm ölçü, adet, kaynak Part kapsamı, JSON round-trip ve kaynak istek mutasyonsuzluğunu doğrular; wire formatları değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-382 — tek levha nesting girdisi ve layoutunda descriptor-safe kayıt ve liste kopyalama

`sheetNestingInput.ts` (`validateSheetNestingInput`) ve `sheetNestingLayout.ts` (`calculateSheetNestingLayout`) istek/batch zarfı, levha, parça ve kenar trim kayıtlarını alan değeri okumadan önce own-data descriptor ile düz/null-prototype ve kapalı izinli-anahtar kümeleriyle kopyaya alır; accessor, non-enumerable, sembol anahtarlı ve class-instance kayıtlar reddedilir. Parça listeleri en fazla 100.000 öğe, descriptor length (sınır `Reflect.ownKeys` taramasından önce denetlenir), standart dizi prototipi, yoğun sıralı indeksler ve own enumerable data öğeler ister. Layout modülündeki tüm doğrulama hataları kayıtlı güvenli mesajlardır ve catch'ler `safeThrownMessage` kullanır; opaque Proxy reflection throw'ları `<label> güvenli biçimde incelenemedi.` tanısına dönüşür ve ham mesajlar sızdırılmaz (DOM-341/DOM-342 yalnızca parça dizisi öğelerini sertleştirmişti). Kabul/test: DOM-382 regresyonları zarf/levha/parça/trim düzeylerinde sıfır getter çalışması, atomik blocked sonuç ve gizli Proxy mesajı sızıntısı yokluğu ile dense geçerli mm ölçü, adet, damar dönüşü ve kaynak girdi mutasyonsuzluğunu doğrular; wire formatları değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-384 — malzeme tüketim özetleri ve donanım BOM izinde descriptor-safe kayıt ve liste kopyalama

`projectMaterialSummary.ts` (`calculateProjectMaterialConsumptionSummary`, `calculateProjectEdgeBandingConsumptionSummary`, `calculateProjectHardwareBomTrace`) üretim zarfı, furniture sonuçları, Part listesi ve Part kayıtları ile iç içe kenar bandı, yönsel kenar bandı ataması, panel kesit geometrisi ve açıklık kayıtlarını alan değeri okumadan önce own-data descriptor ile düz/null-prototype kopyaya alır; accessor, non-enumerable, sembol anahtarlı ve class-instance kayıtlar reddedilir (Part şekli aileye göre değiştiğinden Part ve zarf kopyaları izinli-geniştir, listeler yoğunludur). Furniture/Part/açıklık listeleri en fazla 100.000 öğe, descriptor length (sınır `Reflect.ownKeys` taramasından önce denetlenir), standart dizi prototipi, yoğun sıralı indeksler ve own enumerable data öğeler ister. Modül içi doğrulama hatalarının tamamı kayıtlı güvenli mesajlardır ve catch'ler `safeThrownMessage` kullanır; opaque Proxy reflection throw'ları `<label> güvenli biçimde incelenemedi.` tanısına dönüşür ve ham mesajlar sızdırılmaz (DOM-336..383 deseni). Kabul/test: DOM-384 regresyonları zarf/furniture/liste/Part/iç kayıt düzeylerinde sıfır getter çalışması, atomik blocked sonuç ve gizli Proxy mesajı sızıntısı yokluğu ile dense geçerli mm ölçü, adet, m²/m³ toplamı, Part/donanım provenance'ı ve kaynak girdi mutasyonsuzluğunu doğrular; wire formatları değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-385 — teklif revizyonu kaynak eşleme karşılaştırma dosyasında kayıtlı güvenli hata mesajları

`projectQuoteRevisionSourceMapComparisonFile.ts` girdiyi descriptor-safe `copyJson` ile kopyalar; modül içi doğrulama hatalarının tamamı kayıtlı güvenli mesajlardır (`createSafeValidationError`) ve serialize/parse catch'leri `safeThrownMessage` kullanır; opaque Proxy reflection throw'ları kayıtlı genel tanıya dönüşür ve ham mesajlar sızdırılmaz (DOM-336..384 deseni). Kabul/test: DOM-385 regresyonu kök ve iç içe fırlatan Proxy durumunda gizli mesaj sızıntısı yokluğu ile atomik blocked/null sonuç, accessor zarfta sıfır getter çalışması, class-instance zarf reddi ve dense geçerli provenance karşılaştırmasının ready kalmasını doğrular; wire formatları değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-386 — proje kenar bandı atama dosyasında kayıtlı güvenli hata mesajları

`projectEdgeBandingProjectFile.ts` proje ve atama kayıtlarını own-descriptor denetimleriyle doğrular; modül içi doğrulama hatalarının tamamı kayıtlı güvenli mesajlardır (`createSafeValidationError`) ve inspect/read/update catch'leri `safeThrownMessage` kullanır; opaque Proxy reflection throw'ları kayıtlı genel tanıya dönüşür ve ham mesajlar sızdırılmaz (DOM-336..385 deseni). Kabul/test: DOM-386 regresyonu kök ve iç içe fırlatan Proxy durumunda gizli mesaj sızıntısı yokluğu ile atomik blocked/null proje+atama sonucu, accessor zarfta sıfır getter çalışması ve dense geçerli v2 mm/m atamalarının (tüm-Parça ve kenar bazlı) ready kalmasını doğrular; wire formatları ve birimler değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-387 — proje kenar bandı rulo fiyatlama dosyasında kayıtlı güvenli hata mesajları

`projectEdgeBandingRollPricingProjectFile.ts` proje ve fiyatlama kayıtlarını own-descriptor denetimleriyle doğrular ve JSON zarfını sınırlı bütçeyle klonlar; modül içi doğrulama hatalarının tamamı kayıtlı güvenli mesajlardır (`createSafeValidationError`) ve inspect/read/write catch'leri `safeThrownMessage` kullanır; opaque Proxy reflection throw'ları kayıtlı genel tanıya dönüşür ve ham mesajlar sızdırılmaz (DOM-336..386 deseni). Kabul/test: DOM-387 regresyonu kök, iç içe ve kayıtlı uzantı fırlatan Proxy durumunda gizli mesaj sızıntısı yokluğu ile atomik blocked/null proje+fiyatlama sonucu ve dense geçerli mm rulo ölçüleri (100000/50000 mm, 25 mm sabit ek payı), `rulo` birimli minor fiyatları ile para birimi/kaynak provenance'ının ready kalmasını doğrular; wire formatları ve birimler değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-390 — kenar bandı rulo maliyet CSV'sinde kayıtlı güvenli hata mesajları

`projectEdgeBandingRollCostCsv.ts` hazır rulo maliyet özetini CSV v1 olarak serileştirir ve ayrıştırır; modül içi doğrulama hatalarının tamamı kayıtlı güvenli mesajlardır (`createSafeValidationError`) ve serialize/parse catch'leri `safeThrownMessage` kullanır; opaque Proxy reflection throw'ları kayıtlı genel tanıya dönüşür ve ham mesajlar sızdırılmaz, kayıtlı parse tanıları korunur (DOM-336..389 deseni). Kabul/test: DOM-390 regresyonu kök, `ownKeys` ve iç içe fırlatan Proxy durumunda gizli mesaj sızıntısı yokluğu ile atomik blocked/null CSV sonucu ve dense geçerli v1 mm rulo uzunlukları (500/1000 mm), rulo adetleri, satın alınan uzunluklar, TRY minor toplamları (62000) ve Part/mobilya/kaynak provenance'ının ready kalmasını doğrular; wire formatları ve birimler değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-391 — işçilik/operasyon fiyatlandırmasında kayıtlı güvenli hata mesajları

`projectLaborOperationPricing.ts` iş öğelerini ve tarife tablosunu descriptor-safe liste kopyasıyla doğrular; modül içi doğrulama hatalarının tamamı kayıtlı güvenli mesajlardır (`createSafeValidationError`) ve doğrulama/maliyet catch'leri `safeThrownMessage` kullanır; iptal edilmiş Proxy listelerinin `Array.isArray` denetiminden ve diğer opaque Proxy reflection throw'larından gelen ham mesajlar kayıtlı genel tanılara dönüşür ve ham mesajlar sızdırılmaz (DOM-336..390 deseni). Kabul/test: DOM-391 regresyonu revoked tariff/usage Proxy listeleri, fırlatan `getPrototypeOf` tarife dizisi ve fırlatan `ownKeys` kullanım satırında gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile atomik blocked/null maliyet sonucu ve dense geçerli 1,5 h × 2400 minor = 3600 TRY toplamı ile tarife/kaynak provenance'ının ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; birim dönüşümü yapılmaz, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-392 — kenar bandı rulo maliyet özetinde kayıtlı güvenli hata mesajları

`projectEdgeBandingRollCostSummary.ts` doğrulanmış rulo planını açık `rulo` fiyatlarıyla quote-ready material satırlarına dönüştürür; modül içi doğrulama hatalarının tamamı kayıtlı güvenli mesajlardır (`createSafeValidationError`) ve `diagnosticMessage` `safeThrownMessage` kullanır; iptal edilmiş Proxy rulo planının `Array.isArray` denetiminden ve fırlatan `getPrototypeOf`/`ownKeys` Proxy reflection throw'larından gelen ham mesajlar kayıtlı genel tanıya (`Kenar bandı rulo maliyet özeti güvenli biçimde incelenemedi.`) dönüşür ve ham mesajlar sızdırılmaz (DOM-336..391 deseni). Kabul/test: DOM-392 regresyonu revoked plan/fiyat Proxy'leri, fırlatan zarf ve fırlatan Part-ID listesinde gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile atomik blocked/null maliyet sonucu ve dense geçerli mm rulo uzunlukları (500/1000 mm), rulo adetleri (2/1), satın alınan uzunluklar, TRY minor toplamları (62000) ve Part/mobilya/kaynak provenance'ının ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; tel formatları ve birimler değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-393 — teklif fiyat snapshot'ında kayıtlı güvenli hata mesajları

`projectQuotePricingSnapshot.ts` tarihli teklif snapshot'ını katalog sürüm bilgileriyle üretir; modül içi doğrulama hatalarının tamamı kayıtlı güvenli mesajlardır (`createSafeValidationError`), descriptor-safe kayıt kopya catch'i yalnızca kayıtlı hataları yeniden fırlatır ve giriş catch'leri `safeThrownMessage` kullanır; fırlatan `getPrototypeOf`/`ownKeys` ve iptal edilmiş Proxy reflection throw'larından gelen ham mesajlar kayıtlı genel tanılara (`Teklif fiyat snapshot girdisi güvenli biçimde incelenemedi.`) dönüşür ve ham mesajlar sızdırılmaz (DOM-336..392 deseni). Kabul/test: DOM-393 regresyonu fırlatan zarf/cost-basis/fiyat tablosu ve iptal edilmiş zarf Proxy'lerinde gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile atomik blocked/null snapshot sonucu ve dense geçerli tarihli snapshot'ın (2026-11-30, fiyat/tarife katalog provenance'ı, 2 satır kaynağı, genel toplam uzlaşımı) ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; tel formatları ve birimler (mm) değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-394 — çekirdek teklif revizyonunda kayıtlı güvenli hata mesajları

`projectQuoteRevision.ts` teklif revizyonlarının oluşturma/doğrulama/ekleme/karşılaştırma/denetim giriş noktalarını barındırır ve quote-revision file/comparison/source-map tüketicilerinin kaynağıdır; modül içi doğrulama hatalarının tamamı kayıtlı güvenli mesajlardır (`createSafeValidationError`) ve on giriş catch'i `safeThrownMessage` kullanır; fırlatan `ownKeys`/`getOwnPropertyDescriptor` ve iptal edilmiş Proxy reflection throw'larından gelen ham mesajlar giriş noktası başına kayıtlı genel tanılara dönüşür ve ham mesajlar sızdırılmaz (DOM-336..393 deseni). Kabul/test: DOM-394 regresyonu fırlatan create/validate/compare girdileri, fırlatan kapasite/append geçmişi ve iptal edilmiş create zarfında gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile atomik blocked/null revizyon+geçmiş+karşılaştırma sonucu ve dense geçerli ilk revizyonun (project-42, revizyon 1, genel toplam uzlaşımı) ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; tel formatları ve birimler (mm) değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-395 — teklif karşılaştırma JSON dosyasında kayıtlı güvenli hata mesajları

`projectQuoteRevisionComparisonFile.ts` teklif revizyon karşılaştırmasının standalone JSON v1-v6 serialize/parse giriş noktalarını barındırır ve comparison CSV serileştiricisinin kaynağıdır; modül içi doğrulama hatalarının tamamı kayıtlı güvenli mesajlardır (`createSafeValidationError`), iki giriş catch'i `safeThrownMessage` kullanır ve kayıt kontrolü serileştirici try'ı içindedir; fırlatan `ownKeys`/`getOwnPropertyDescriptor` ve iptal edilmiş Proxy reflection throw'larından gelen ham mesajlar kayıtlı genel tanılara (`Teklif karşılaştırması güvenli biçimde incelenemedi.`) dönüşür ve ham mesajlar sızdırılmaz (DOM-336..394 deseni). Kabul/test: DOM-395 regresyonu fırlatan zarf/comparison Proxy'lerinde, iptal edilmiş zarfta ve CSV yayılımında gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile atomik blocked/null json+csv sonucu ve dense geçerli hazır karşılaştırmanın (project-42) ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; tel formatları ve birimler (mm) değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-396 — teklif karşılaştırma CSV ayrıştırıcısında kayıtlı güvenli hata mesajları

`projectQuoteRevisionComparisonCsv.ts` teklif revizyon karşılaştırmasının CSV v1-v5 serialize/parse giriş noktalarını barındırır; modül içi doğrulama hatalarının tamamı kayıtlı güvenli mesajlardır (`createSafeValidationError`), parser catch'i `safeThrownMessage` kullanır ve sourcePartIds/rulo/donanım liste hücrelerinin tamamı bozuk JSON'u kayıtlı etiket tanısına eşleyen `parseStringListCell` üzerinden geçer; ham motor `SyntaxError` mesajları (`Unterminated string in JSON at position …`) ve opak Proxy reflection throw'larından gelen ham mesajlar kayıtlı tanılara (`CSV kaynak Part ID alanı JSON string listesi olmalıdır.`, `Teklif karşılaştırma CSV dosyası güvenli biçimde incelenemedi.`) dönüşür ve hücre içeriği sızdırılmaz (DOM-336..395 deseni). Kabul/test: DOM-396 regresyonu bozuk liste hücrelerinde gizli mesaj ve ham motor mesajı sızıntısı yokluğu ile atomik blocked/null karşılaştırma sonucu, kayıtlı tırnak tanısının korunması, iptal edilmiş Proxy girdileri ve dense geçerli round-trip'in (project-42, donanım BOM kökeni) ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; tel formatları ve birimler (mm) değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-397 — teklif revizyon geçmişi JSON dosyasında kayıtlı güvenli hata mesajları

`projectQuoteRevisionFile.ts` standalone teklif revizyon geçmişi JSON v1 serialize/parse giriş noktalarını barındırır; doğrulama çağrısı serileştirici try içindedir, modül içi tek doğrulama hatası kayıtlı güvenli mesajdır (`createSafeValidationError`) ve serialize/parse catch'leri `safeThrownMessage` kullanır; iptal edilmiş Proxy ve opak reflection throw'larından gelen ham mesajlar kayıtlı genel tanılara (`Teklif revizyon geçmişi JSON dosyası güvenli biçimde incelenemedi.`, `Teklif revizyon geçmişi dosyası güvenli biçimde incelenemedi.`) dönüşür, çağrıya ham hata fırlatılmaz ve gizli mesajlar sızdırılmaz (DOM-336..396 deseni). Kabul/test: DOM-397 regresyonu iptal edilmiş Proxy geçmiş girdisinde atomik blocked/null sonuç ve ham `IsArray`/`revoked`/gizli mesaj yokluğu, fırlatan `ownKeys` Proxy ve iptal edilmiş parse girdisini ve dense geçerli round-trip'in (2 revizyon, genel toplam mutabakatı) ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; tel formatı, 1 MiB sınırı ve birimler (mm) değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-398 — kenar bandı rulo planında kayıtlı güvenli hata mesajları

`projectEdgeBandingRollPlan.ts` edge-banding consumption JSON v1 gruplarını açık rulo uzunlukları ve ek paylarıyla mm cinsinden rulo planına çevirir; modül içi 8 doğrulama hatasının tamamı kayıtlı güvenli mesajlardır (`createSafeValidationError`) ve giriş catch'i `safeThrownMessage` kullanır; iptal edilmiş iç Part/mobilya kimlik listeleri ile fırlatan `getPrototypeOf`/`ownKeys` Proxy reflection throw'larından gelen ham mesajlar kayıtlı genel tanıya (`Kenar bandı rulo planı güvenli biçimde incelenemedi.`) dönüşür ve gizli mesajlar sızdırılmaz, atomik blocked/null plan döner (DOM-336..397 deseni). Kabul/test: DOM-398 regresyonu iptal edilmiş/fırlatan iç kimlik listelerinde atomik blocked/null sonuç ve ham `IsArray`/`revoked`/gizli mesaj yokluğu ile dense geçerli mm rulo mutabakatının (2100 tüketilen, 100 mm açık ek pay ile 2200 gerekli, 3 rulo, 3000 satın alınan, 800 artık) ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; tel formatı ve birimler (mm) değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-399 — malzeme maliyet temelinde kayıtlı güvenli hata mesajları

`projectMaterialCostBasis.ts` net tüketim ve levha satın alma alternatiflerinden tek malzeme maliyet temelini seçer ve teklif özetiyle birleştirir; modül içi 69 doğrulama hatasının tamamı kayıtlı güvenli mesajlardır (`createSafeValidationError`) ve giriş catch'i ile `quoteDiagnostic` `safeThrownMessage` kullanır; iptal edilmiş zarf/iç rapor Proxy'leri ile fırlatan `ownKeys`/`get` reflection throw'larından gelen ham mesajlar kayıtlı genel tanılara (`Malzeme maliyet temeli güvenli biçimde incelenemedi.`, `Teklif malzeme maliyet temeli güvenli biçimde incelenemedi.`) dönüşür ve gizli mesajlar sızdırılmaz, atomik blocked/null maliyet döner (DOM-336..398 deseni). DOM-383/PR #446'nın sparse/accessor descriptor-kopya kapsamı bu dosyada ayrıca uygulanmadı ve PR #446 sahipliğindedir. Kabul/test: DOM-399 regresyonu iptal edilmiş/fırlatan zarf/iç rapor Proxy'lerinde atomik blocked/null sonuç ve ham `IsArray`/`revoked`/gizli mesaj yokluğu, özgül kategori-toplamı tamper tanısının korunması ile dense geçerli net tüketim temelinin (TRY, materialCostMinor 2000, sourceCount 2) ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; tel formatı ve birimler (mm) değişmez, fiyat/donanım/CNC çıkarımı yapılmaz.

## DOM-400 — donanım tüketimi/BOM izinde kayıtlı güvenli hata mesajları

`projectMaterialSummary.ts` açık donanım BOM satırlarını donanım kimliği+birimle gruplar ve satır düzeyinde Part kökeniyle izler; donanım tüketimi girişi artık aynı dosyadaki kayıtlı catch desenini izler: iptal edilmiş üretim zarfı Proxy'leri ile fırlatan `getPrototypeOf` zarflarından gelen ham reflection throw'ları kayıtlı genel tanıya (`Proje üretim sonucu güvenli biçimde incelenemedi.`) dönüşür ve gizli mesajlar sızdırılmaz; iç içe furniture/parts/hardwareItems/sourcePartIds için mevcut kayıtlı tanılar korunur (DOM-336..399 deseni). Kabul/test: DOM-400 regresyonu iptal edilmiş/fırlatan zarflarda iki donanım girişinde de atomik kayıtlı hata ve ham `IsArray`/`revoked`/gizli mesaj yokluğu ile dense geçerli donanım mutabakatının (hinge-110, adet, satır 1, totalQuantity 2, kaynak Part kökeni, iz thicknessMm 18 mm) ready kalmasını ve kaynak girdi mutasyonsuzluğunu doğrular; tel formatı ve birimler (mm) değişmez, fiyat/CNC çıkarımı yapılmaz.

## DOM-401 — panel kesit geometrisinde kayıtlı güvenli hata mesajları

`panelCutoutGeometry.ts` mm cinsinden dikdörtgen panelin eksen hizalı dikdörtgen açıklıklarını, net yüzey alanını/hacmi ve kenar bandı uzunluklarını hesaplar; zarf, açıklık ve kenar-bandı kayıtları artık own-enumerable-data descriptor kopyalarıyla okunur (yalnız düz/null prototip), açıklık listesi standart Array prototipi/data length/dense own key ister ve giriş sarmalayıcısı kalan opak Proxy throw'larını kayıtlı genel tanıya (`Panel kesit geometrisi güvenli biçimde incelenemedi.`) çevirir; accessor alanlar getter çalıştırılmadan reddedilir ve gizli mesajlar sızdırılmaz (DOM-336..400 deseni; DOM-347 yalnızca liste kopyası kapsamıştı). Özgül tanılar (sparse/accessor liste, 0,1 mm normalizasyonu, sınır teması/çakışma) korunur. Kabul/test: DOM-401 regresyonu iptal edilmiş/fırlatan zarf-liste-açıklık Proxy'lerinde atomik kayıtlı hata ve ham `IsArray`/`revoked`/gizli mesaj yokluğu, accessor alanlarda sıfır getter çalışması ile dense geçerli geometrinin (cutoutAreaMm2 120000, netFaceAreaMm2 480000, netVolumeMm3 8640000; kaynak mutasyonsuz) ready kalmasını doğrular; birimler (mm) ve 0,1 mm normalizasyonu değişmez, CNC çıkarımı yapılmaz.

## DOM-403 — kitaplık konstrüksiyonunda kayıtlı güvenli hata mesajları

`bookshelfConstruction.ts` açık kitaplık gövdesini mm/0,1 mm normalizasyonuyla, açık dikey bölücü/raf yerleşimi ve katalog raf-destek donanımı satırlarıyla hesaplar; validate/calculate girişleri artık opak Proxy reflection throw'larını kayıtlı genel tanıya (`Kitaplık konstrüksiyon isteği güvenli biçimde incelenemedi.`) çevirir ve gizli mesajlar sızdırılmaz (DOM-336..402 deseni; DOM-402 dolap deseni). Özgül tanılar (şema sürümü, bölücü/raf kimliği ve yerleşimi, katalog kalınlığı, donanım miktarı/kaynağı) korunur. Kabul/test: DOM-403 regresyonu iptal edilmiş/fırlatan zarf ile iptal edilmiş malzeme/mobilya/raf/bölücü kayıtlarında atomik kayıtlı hata ve ham `IsArray`/`revoked`/gizli mesaj yokluğu ile dense geçerli geometrinin (iç 764x2000x282 mm, raf adedi 3; kaynak mutasyonsuz) ready kalmasını doğrular; birimler (mm), miktarlar ve donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-404 — gardırop konstrüksiyonunda kayıtlı güvenli hata mesajları

`wardrobeConstruction.ts` gardırop gövdesini mm/0,1 mm normalizasyonuyla, açık dikey bölücü/raf yerleşimi ve katalog kalınlığı satırlarıyla hesaplar; validate/calculate girişleri artık opak Proxy reflection throw'larını kayıtlı genel tanılara (`Gardırop konstrüksiyon isteği güvenli biçimde incelenemedi.` / `Gardırop konstrüksiyonu güvenli biçimde incelenemedi.`) çevirir ve gizli mesajlar sızdırılmaz (DOM-336..403 deseni; DOM-402/403 konstrüksiyon deseni). Özgül tanılar (şema sürümü, bölücü/raf kimliği ve yerleşimi, katalog kalınlığı) korunur. Kabul/test: DOM-404 regresyonu iptal edilmiş/fırlatan zarf ile iptal edilmiş malzeme/mobilya/bölücü/raf kayıtlarında atomik kayıtlı hata ve ham `IsArray`/`revoked`/gizli mesaj yokluğu ile dense geçerli geometrinin (iç 1764x2164x582 mm, bölücü 582x2164x18 mm adet 1; kaynak mutasyonsuz) ready kalmasını doğrular; birimler (mm), miktarlar ve donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-405 — çekmece kutusu konstrüksiyonunda kayıtlı güvenli hata mesajları

`drawerBoxConstruction.ts` çekmece kutusunu mm/0,1 mm normalizasyonuyla, dört panel grubunun açık geometrisi, kenar bandı/damar ayarları ve katalog malzeme kalınlıklarıyla hesaplar; validate/calculate girişleri artık opak Proxy reflection throw'larını kayıtlı genel tanılara (`Çekmece kutusu konstrüksiyon isteği güvenli biçimde incelenemedi.` / `Çekmece kutusu konstrüksiyonu güvenli biçimde incelenemedi.`) çevirir ve gizli mesajlar sızdırılmaz (DOM-336..404 deseni; DOM-402/403/404 konstrüksiyon deseni). Özgül tanılar (şema sürümü, mm ölçüleri, taban oturuşu, katalog kalınlığı/malzeme kimliği, adet) korunur. Kabul/test: DOM-405 regresyonu iptal edilmiş/fırlatan zarf ile iptal edilmiş malzeme/kalınlık listesi, mobilya, çekmece grubu, ölçü, kenar bandı, damar yönü ve panel malzeme atama kayıtlarında atomik kayıtlı hata ve ham `IsArray`/`revoked`/gizli mesaj yokluğu ile dense geçerli geometrinin (innerWidthMm 468, bottomLengthMm 418, adetler 4/4/2/2, kalınlıklar 16/16/8/18 mm; kaynak mutasyonsuz) ready kalmasını doğrular; birimler (mm), miktarlar ve donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-406 — özel panel konstrüksiyonunda kayıtlı güvenli hata mesajları

`panelConstruction.ts` özel paneli mm/0,1 mm normalizasyonuyla, açık genişlik/uzunluk/kalınlık/adet, kenar bandı/damar ayarları ve katalog malzeme kalınlıklarıyla hesaplar; validate/calculate girişleri artık opak Proxy reflection throw'larını kayıtlı genel tanılara (`Özel panel konstrüksiyon isteği güvenli biçimde incelenemedi.` / `Özel panel konstrüksiyonu güvenli biçimde incelenemedi.`) çevirir ve gizli mesajlar sızdırılmaz (DOM-336..405 deseni; DOM-402/403/404/405 konstrüksiyon deseni). Özgül tanılar (şema sürümü, mm ölçüleri, katalog kalınlığı/malzeme kimliği, adet, damar/kenar bandı) korunur. Kabul/test: DOM-406 regresyonu iptal edilmiş/fırlatan zarf ile iptal edilmiş malzeme listesi/kaydı, kalınlık listesi, mobilya, profil ve kenar bandı kayıtlarında atomik kayıtlı hata ve ham `IsArray`/`revoked`/gizli mesaj yokluğu ile dense geçerli geometrinin (genel 900x250x18 mm, adet 2, kalınlık 18 mm, materialId mdf-18; kaynak mutasyonsuz) ready kalmasını doğrular; birimler (mm), miktarlar ve donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-407 — masa konstrüksiyonunda kayıtlı güvenli hata mesajları

`tableConstruction.ts` masayı mm/0,1 mm normalizasyonuyla, açık tabla/ayak/kayıt ölçüleri/adetleri, kenar bandı/damar ayarları ve katalog malzeme kalınlıklarıyla hesaplar; validate/calculate girişleri artık opak Proxy reflection throw'larını kayıtlı genel tanılara (`Masa konstrüksiyon isteği güvenli biçimde incelenemedi.` / `Masa konstrüksiyonu güvenli biçimde incelenemedi.`) çevirir ve gizli mesajlar sızdırılmaz (DOM-336..406 deseni; DOM-402/403/404/405/406 konstrüksiyon deseni). Özgül tanılar (şema sürümü, mm ölçüleri, kayıt/ayak geometrisi, katalog kalınlığı/malzeme kimliği, adet, damar/kenar bandı) korunur. Kabul/test: DOM-407 regresyonu iptal edilmiş/fırlatan zarf ile iptal edilmiş malzeme listesi/kaydı, kalınlık listesi, mobilya, profil, kayıt, kenar bandı grubu, damar yönü grubu ve malzeme atama kayıtlarında atomik kayıtlı hata ve ham `IsArray`/`revoked`/gizli mesaj yokluğu ile dense geçerli geometrinin (genel 1200x700x750 mm, adetler 1/4/2/2, kalınlıklar 18/60/18/18 mm, materialId mdf-18/wood-60; kaynak mutasyonsuz) ready kalmasını doğrular; birimler (mm), miktarlar ve donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-408 — TV ünitesi konstrüksiyonunda kayıtlı güvenli hata mesajları

`tvUnitConstruction.ts` TV ünitesini ortak cabinet geometrisiyle mm/0,1 mm normalizasyonuyla, açık bölücü/raf yerleşimleri ve katalog malzeme kalınlıklarıyla hesaplar; tek public calculate girişi artık opak Proxy reflection throw'larını kayıtlı genel tanıya (`TV ünitesi konstrüksiyonu güvenli biçimde incelenemedi.`) çevirir ve gizli mesajlar sızdırılmaz (DOM-336..407 deseni; DOM-402/403/404/405/406/407 konstrüksiyon deseni). Zarf ve liste kaydı zaten kendi kayıtlı tanılarındaydı; özgül tanılar (şema sürümü, mm ölçüleri, bölücü/raf geometrisi, katalog kalınlığı/malzeme kimliği, adet, damar/kenar bandı) korunur. Kabul/test: DOM-408 regresyonu iptal edilmiş furniture, profile, materials/kalınlık listeleri, bölücü/raf listeleri, kenar bandı grubu, arka panel ve kapı kayıtlarında atomik kayıtlı hata ve ham `IsArray`/`revoked`/gizli mesaj yokluğu ile dense geçerli geometrinin (iç 1764x384x432 mm, adetler 1/1/1/1/2; kaynak mutasyonsuz) ready kalmasını doğrular; birimler (mm), miktarlar ve donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-409 — gövde panel malzeme çözümlemesinde kayıtlı güvenli hata mesajları

`bodyPanelMaterials.ts` cabinet gövde panel malzemelerini açık katalog ve override girdileriyle çözer; kalınlıklar mm'dir ve seçilen malzemenin katalog kalınlıklarında yer almalıdır. İki public resolve girişi artık opak Proxy reflection throw'larını kayıtlı genel tanılara (`Gövde panel malzeme çözümlemesi güvenli biçimde incelenemedi.` / `Gövde panel parça çözümlemesi güvenli biçimde incelenemedi.`) çevirir ve gizli mesajlar sızdırılmaz (DOM-336..408 deseni; DOM-402..408 konstrüksiyon deseni). Override doğrulama ve katalog kopyası zaten descriptor-safe idi; özgül tanılar (liste zorunluluğu, katalog malzeme kimliği, mm kalınlık-katalog eşleşmesi, mobilya kimliği) korunur. Kabul/test: DOM-409 regresyonu iptal edilmiş/fırlatan `get` parça listesi ve kayıtlarında atomik kayıtlı hata ve ham `IsArray`/`revoked`/gizli mesaj yokluğu ile dense geçerli atamaların (üst 18 mm mdf-18 adet 2, raf 8 mm mdf-8 adet 2; cabinet üst override ply-18 18 mm adet 2, diğer mobilya satırı geçişi; kaynak mutasyonsuz) ready kalmasını doğrular; birimler (mm), miktarlar ve donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-410 — teklif revizyon geçmişi doğrulaması ve verim grubu karşılaştırmasında kayıtlı güvenli hata mesajları

`projectQuoteRevision.ts` append-only teklif revizyon geçmişini ve malzeme verim grubu farklarını doğrular; mm kalınlıklar 0,1 mm normalizasyonuyla gruplanır ve m² net/brüt/fire alanları ile açık v2 adetler korunur. Geçmiş doğrulayıcısı kayıt denetimini artık try içinde yapar; iptal edilmiş geçmiş ham reflection hatası yerine kayıtlı `Teklif revizyon geçmişi güvenli biçimde incelenemedi.` tanısıyla atomik bloklanır ve doğrulamayı önce çağıran karşılaştırma/stok-levha grubu/kaynak haritası/bütünlük girişleri de aynı kayıtlı bloklu sonucu üretir. Verim grubu karşılaştırması opak Proxy throw'larını kayıtlı `Teklif revizyon verim grubu karşılaştırması güvenli biçimde incelenemedi.` tanısına çevirir; özgül tanılar (nesne olmayan geçmiş, açık malzeme kimliği) korunur (DOM-336..409 deseni). Kabul/test: DOM-410 regresyonu iptal edilmiş geçmişte altı girişte, iptal edilmiş/fırlatan `get` verim snapshot/liste/satırlarında gizli mesaj ve ham `IsArray`/`revoked` sızıntısı yokluğu ile dense geçerli verim farklarının (m-mdf@18, değişen alanlar partIds/netAreaM2/grossAreaM2/wasteAreaM2/totalQuantity, totalQuantityDelta 1; kaynak snapshot'lar mutasyonsuz) ready kalmasını doğrular; DOM-397 geçmiş-dosyası beklentisi yaprağın kayıtlı tanısını doğrular. Birimler (mm/m²), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-411 — paylaşılan yaprak yardımcılarında kayıtlı güvenli hata mesajları

`materialIdentity.ts` malzeme katalog adlarını NFKC/boşluk/küçük harf normalizasyonuyla karşılaştırır; `jsonUtf8ByteLimit.ts` TextEncoder ile eşit UTF-8 bayt sayısını tahsissiz sayar; `descriptorSafeInput.ts` yoğun düz kayıt listelerini own-data tanımlayıcılarıyla kopyalar. Üç yaprak artık opak Proxy/accessor throw'larını kayıtlı genel tanılara (`Malzeme katalog adı güvenli biçimde incelenemedi.`, `UTF-8 byte sınırı güvenli biçimde incelenemedi.`, `Liste etiketi güvenli biçimde incelenemedi.`) çevirir ve gizli mesajlar sızdırılmaz (DOM-336..410 deseni); tanımlayıcı yansıması iptal edilmiş/accessor girdileri getter çalıştırmadan sınıflandırır, özgül tanılar (metin olmayan katalog adı, liste/maksimum, desteklenmeyen alan) korunur. Kabul/test: DOM-411 regresyonları iptal edilmiş/fırlatan yaprak girdilerinde ve accessor alanlarında (getter sıfır çalışma) gizli mesaj ve ham `IsArray`/`revoked` yokluğu ile dense geçerli normalizasyonun (`mdf 18`), bayt sayımının (ASCII/emoji/TextEncoder) ve kayıt kopyalarının (kaynak mutasyonsuz) ready kalmasını doğrular. Birimler (mm), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-412 — maliyet satırı toplamında kayıtlı güvenli hata mesajları

`projectCostSummary.ts` `calculateProjectCostLineTotalMinor`, altı basamaklı miktar ve yarım-yukarı küçük para birimi yuvarlamasıyla tek satır tutarını hesaplar; çağıran etiketi tanılara yalnızca doğrulanmış ilkel metin olarak girer. İptal edilmiş/fırlatan-`get`/accessor/Symbol etiketler artık trap/getter çalıştırmadan kayıtlı `Maliyet satırı etiketi güvenli biçimde incelenemedi.` tanısına eşlenir ve gizli mesajlar sızdırılmaz (DOM-336..411 deseni); boş etiket `Maliyet satırı` yedeğini kullanır, özgül miktar/birim-fiyat/tutar tanıları korunur. Kabul/test: DOM-412 regresyonu opaque etiketlerde gizli mesaj ve ham `IsArray`/`revoked` yokluğu ile dense geçerli tutarların (0,000001×500000→1, 2,5×1250→3125, 0,42×25→11) korunduğunu doğrular. Birimler (mm), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-413 — güvenli hata yaprağında kayıtlı güvenli hata mesajları

`safeThrownMessage.ts` iç doğrulama hatalarını WeakMap'te kaydeder ve kayıtlı mesajları dış throw'lardan ayırt eder; iki export artık yalnız typeof ile sınıflandırır. İptal edilmiş/fırlatan-`get`/accessor/Symbol mesajlar zorlanmadan kayıtlı `Doğrulama mesajı güvenli biçimde incelenemedi.` tanısına, metin olmayan fallback'ler boş sentinel'a eşlenir ve gizli mesajlar sızdırılmaz (DOM-336..412 deseni); ilkel metin mesajlar (boş dahil) aynen kaydedilir, özgül kayıtlı tanılar opak fallback'te bile korunur. Kabul/test: DOM-413 regresyonu opaque mesaj/fallback'lerde gizli mesaj ve ham `IsArray`/`revoked`/`Symbol` yokluğu ile dense korumanın (özgül mesaj, fırlatılan metin, boş→fallback, maliyet toplamı 3125) korunduğunu doğrular. Birimler (mm), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-414 — özel panel konstrüksiyonunda tanımlayıcı-güvenli kayıt kopyalama

`panelConstruction.ts` özel panel isteğini doğrular ve tek adet-ağırlıklı Part satırı üretir; zarf, mobilya, profil, kenar-bantlama ve katalog kaydı alanları artık alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalanır (düz/null prototip, kapalı izinli anahtarlar, sembol anahtar yok) ve katalog/kalınlık listeleri tanımlayıcı uzunluğu (10.000), standart prototip, yoğun indeksler ve own-enumerable öğeler ister (DOM-336..413 deseni; DOM-349 sparse/accessor öğe tanıları korunur). Erişimci (getter) alanları hiç çalıştırılmadan, opak Proxy yansımaları kayıtlı etiket genel tanısına eşlenerek bloklanır ve gizli mesajlar sızdırılmaz. Kabul/test: DOM-414 regresyonu accessor/sınıf-örneği/sembol/uzatılmış-aşırı listelerde sıfır getter çalışması ve gizli mesaj yokluğu ile dense geçerli mm geometrinin (0,1 mm normalize 900,3×250×18), adet 2 ve katalog malzeme/kalınlık kimliğinin korunduğunu ve kaynak isteğin değişmediğini doğrular. Birimler (mm), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-415 — projectProduction panel-açıklığı döngüsü yapı düzeltmesi

`projectProduction.ts` panel-açıklığı istek döngüsü gövdesinde hiç okunmayan `index` değişkenini ayırıyordu; bu, frontend `tsc -b` production build'ini TS6133 ile reddediyordu. Döngü artık yalnız isteği ayırır; panel-açıklığı geometrisi, parça kimliği eşlemesi, miktarlar ve tanılar değişmez. Birimler (mm), fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-416 — çekmece kutusu konstrüksiyonunda tanımlayıcı-güvenli kayıt kopyalama

`drawerBoxConstruction.ts` dört panel grubunu açık mm geometrisiyle üretir; zarf, mobilya, çekmece grubu, spec, grup ve iç kenar bantlama, damar yönü, panel malzeme ataması ve katalog kaydı alanları artık alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalanır (düz/null prototip, kapalı izinli anahtarlar ve özgül bilinmeyen-grup tanıları korunur, sembol anahtar yok) ve katalog/kalınlık listeleri tanımlayıcı uzunluğu (10.000), standart prototip, yoğun indeksler ve own-enumerable öğeler ister (DOM-336..415 deseni; DOM-350 sparse/accessor öğe tanıları korunur). Erişimci (getter) alanları hiç çalıştırılmadan, opak Proxy yansımaları kayıtlı etiket genel tanısına eşlenerek bloklanır ve gizli mesajlar sızdırılmaz. Kabul/test: DOM-416 regresyonu accessor/sınıf-örneği/sembol/uzatılmış-aşırı listelerde sıfır getter çalışması ve gizli mesaj yokluğu ile dense geçerli mm geometrinin (0,1 mm yuvarlama iç genişlik 468,2, taban uzunluğu 418,2), adetlerin 4/4/2/2, kalınlıkların 16/16/8/18 mm korunduğunu ve kaynak isteğin değişmediğini doğrular. Birimler (mm), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-417 — kitaplık konstrüksiyonunda tanımlayıcı-güvenli kayıt kopyalama

`bookshelfConstruction.ts` açık kitaplık gövdesini ve açık ölçülü bölücü/raf Part'larını üretir; zarf, profil, bölücü, raf, raf destek donanımı ve kenar kayıtları artık alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalanır (düz/null prototip, kapalı izinli anahtarlar ve özgül bilinmeyen-alan/grup/kenar tanıları korunur, sembol anahtar yok) ve bölücü/raf/donanım listeleri tanımlayıcı uzunluğu (100/500/100), standart prototip, yoğun indeksler ve own-enumerable öğeler ister (DOM-336..416 deseni; DOM-353 sparse/accessor öğe tanıları korunur). Dolaba devredilen mobilya/arkalık/grup kenar kayıtları da tanımlayıcıyla kopyalanır; malzeme kataloğu mevcut cabinet deskriptör kopyalamasına devredilmeye devam eder. Erişimci (getter) alanları hiç çalıştırılmadan, opak Proxy yansımaları kayıtlı etiket genel tanısına eşlenerek bloklanır ve gizli mesajlar sızdırılmaz. Kabul/test: DOM-417 regresyonu accessor/sınıf-örneği/sembol/uzatılmış-aşırı listelerde sıfır getter çalışması ve gizli mesaj yokluğu ile dense geçerli mm geometrinin (iç 764×2000×282) ve bölücü Part'ının korunduğunu doğrular. Birimler (mm), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-418 — gardırop konstrüksiyonunda tanımlayıcı-güvenli kayıt kopyalama

`wardrobeConstruction.ts` gardırop gövdesini ve açık ölçülü bölücü/raf Part'larını üretir; zarf, profil, bölücü, raf ve kenar kayıtları artık alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalanır (düz/null prototip, kapalı izinli anahtarlar ve özgül bilinmeyen-alan/grup/kenar tanıları korunur, sembol anahtar yok) ve bölücü/raf listeleri tanımlayıcı uzunluğu (10.000), standart prototip, yoğun indeksler ve own-enumerable öğeler ister (DOM-336..417 deseni; DOM-352 sparse/accessor öğe tanıları korunur). Dolaba devredilen mobilya/arkalık/kapak/grup kenar/panel kalınlık kayıtları da tanımlayıcıyla kopyalanır; malzeme kataloğu mevcut cabinet deskriptör kopyalamasına devredilmeye devam eder. Erişimci (getter) alanları hiç çalıştırılmadan, opak Proxy yansımaları kayıtlı etiket genel tanısına eşlenerek bloklanır ve gizli mesajlar sızdırılmaz. Kabul/test: DOM-418 regresyonu accessor/sınıf-örneği/sembol/uzatılmış-aşırı listelerde sıfır getter çalışması ve gizli mesaj yokluğu ile dense geçerli mm geometrinin (iç 1764×2164×582) ve bölücü Part'ının korunduğunu doğrular. Birimler (mm), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-419 — masa konstrüksiyonunda tanımlayıcı-güvenli kayıt kopyalama

`tableConstruction.ts` masa tablasından, ayaklardan ve açıkça verilen kayıt ölçülerinden parça satırlarını üretir; zarf, mobilya, profil, kayıt, parça grubu kenar bantlama, damar yönü, malzeme grubu ve katalog kayıtları artık alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalanır (düz/null prototip, kapalı izinli anahtarlar ve özgül bilinmeyen-alan/grup/kenar tanıları korunur, sembol anahtar yok) ve katalog/kalınlık listeleri tanımlayıcı uzunluğu (10.000), standart prototip, yoğun indeksler ve own-enumerable öğeler ister (DOM-336..418 deseni; DOM-351 sparse/accessor öğe tanıları korunur). Erişimci (getter) alanları hiç çalıştırılmadan, opak Proxy yansımaları kayıtlı etiket genel tanısına eşlenerek bloklanır ve gizli mesajlar sızdırılmaz. Kabul/test: DOM-419 regresyonu accessor/sınıf-örneği/sembol/uzatılmış-aşırı listelerde sıfır getter çalışması ve gizli mesaj yokluğu ile dense geçerli mm geometrinin (tabla 1200×700×18, ayak 60×732×60) ve adetlerin (1/4/2/2) korunduğunu doğrular. Birimler (mm), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-420 — TV ünitesi konstrüksiyonunda dolaba devredilen kayıtlarda tanımlayıcı-güvenli kopyalama

`tvUnitConstruction.ts` TV ünitesi gövdesini ortak cabinet geometrisiyle ve açık ölçülü raf/bölücü Part'larıyla üretir; dolaba devredilen mobilya, profil, arkalık, kapak, parça grubu kenar bantlama ve panel kalınlık kayıtları artık alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalanır (düz/null prototip, sembol anahtar yok; profil kapalı anahtar kümesiyle, devredilen alt kayıtlar cabinet bilinmeyen-anahtar semantiği korunarak; DOM-336..419 deseni). Erişimci (getter) alanları hiç çalıştırılmadan, opak Proxy yansımaları kayıtlı etiket genel tanısına eşlenerek bloklanır ve gizli mesajlar sızdırılmaz; malzeme kataloğu mevcut cabinet deskriptör kopyalamasına devredilmeye devam eder. Kabul/test: DOM-420 regresyonu accessor/sınıf-örneği/sembol/bilinmeyen-anahtar/fırlatan-Proxy girdilerinde sıfır getter çalışması ve gizli mesaj yokluğu ile dense geçerli mm geometrinin (iç 1764×384×432) ve adetlerin ([1,1,1,1,2]) korunduğunu doğrular. Birimler (mm), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-421 — gövde panel parça çözümlemesinde tanımlayıcı-güvenli kayıt kopyalama

`bodyPanelMaterials.ts` gövde panel malzeme atamalarını ve cabinet Part uyarlamasını açık katalog kimlikleriyle çözer; parça listesi ve her parça kaydı artık alan okunmadan önce own-enumerable veri tanımlayıcılarıyla kopyalanır (düz/null prototip, sembol anahtar yok; liste tanımlayıcı uzunluğu 10.000 sınırı, standart prototip, yoğun indeksler ve own-enumerable öğeler ister; DOM-336..420 deseni). Erişimci (getter) alanları hiç çalıştırılmadan, opak Proxy yansımaları kayıtlı giriş genel tanısına eşlenerek bloklanır ve gizli mesajlar sızdırılmaz; özgül liste/kimlik, mm kalınlık-katalog ve mobilya kimliği tanıları korunur. Kabul/test: DOM-421 regresyonu accessor/enumerable-olmayan/sınıf-örneği/sembol/sparse-uzatılmış-aşırı parça girdilerinde sıfır getter çalışması ile dense geçerli atamaların (ply-18, 18 mm, adet 2, ek alanlar) korunduğunu doğrular. Birimler (mm), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-422 — malzeme verim tüketim kanıtında tanımlayıcı-güvenli kapalı alan reddi

`projectMaterialYieldFile.ts` malzeme verim raporlarını güncel tüketim kanıtıyla uzlaştırır ve kanıt-adet kaynağıyla v2 JSON yayımlar; tüketim kanıtı kayıtları artık kopyalamadan önce own anahtarlarıyla denetlenir (sembol anahtarlar ve yayımlanan kanıt kümesi dışındaki alanlar atomik bloklanır; accessor/enumerable-olmayan izinli alanlar hiç çalıştırılmadan reddedilir; DOM-336..421 deseni). `calculateProjectMaterialConsumptionSummary` çıktısındaki tüketilmeyen `furnitureIds`/`volumeM3`/`edgeBanding` alanları izinli kümede kalır ve uzlaştırma kimliği, 0.1 mm kalınlığı, m² net alanı ve Part adetlerini bu alanlardan türetmez. Kabul/test: DOM-422 regresyonu ek/sembol/gizli kanıt alanlarında uzlaştırma ve v2 serileştirmede atomik bloklama ile sıfır getter çalışmasını, yoğun geçerli kanıtın eşleşmesini doğrular. Birimler (mm/m²), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-423 — teklif karşılaştırma serileştirmesinde tanımlayıcı-güvenli derin kopyalama

`projectQuoteRevisionComparisonFile.ts` teklif revizyon karşılaştırmalarını JSON v1–v6 (ve delegasyonla CSV v5) olarak yayımlar; serileştirme girişi artık tüm sonucu alan okunmadan önce own-data tanımlayıcılarıyla derin kopyalar (250.000 düğüm bütçesi, 64 derinlik tavanı; standart prototip, yoğun diziler, sembol anahtar yok; döngüler ve accessor'lar hiç çalıştırılmadan bloklanır; DOM-336..422 deseni) ve yalnızca kopyalar aşağı akış doğrulamasına akar. Opak Proxy yansıma hataları giriş yakalayıcısında DOM-395 kayıtlı genel tanısına eşlenir; enumerable-olmayan data alanları okunmadan düşürülür (CSV parse sonucunun enumerable-olmayan `formatVersion` metadata'sı ve parse→serialize round-trip sözleşmesi korunur, DOM-100/105/106/323). Parse yolu değişmez. Kabul/test: DOM-423 regresyonu accessor düzeylerinde sıfır getter çalışmasıyla bloklamayı ve yoğun geçerli karşılaştırmanın round-trip'ini doğrular. Tel formatları (JSON v1–v6, CSV v5), birimler (mm), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-424 — gövde panel parça sonekine kalıtımsal üye sızıntısının giderilmesi

`bodyPanelMaterials.ts` `getBodyPanelGroupFromPartId`, motorun ürettiği parça kimliği sonekini gövde panel grubuna eşler; sonek tablosu artık düz kayıt yerine `Map` olduğundan yalnızca yedi kararlı sonek (`left-side`, `right-side`, `top`, `bottom`, `shelf`, `back`, `door`) çözülür. `__proto__`, `constructor`, `toString` gibi kalıtımsal `Object.prototype` üye adları dahil her bilinmeyen sonek `null` döner; `resolveCabinetBodyPanelParts` bu parçaları tahmin etmeden ve hata fırlatmadan olduğu gibi geçirir (DOM-336..423 deseni). Kabul/test: DOM-424 regresyonu kalıtımsal soneklerde `null` dönüşünü, uçtan uca değişmeden geçirmeyi ve yoğun geçerli override çözümünü doğrular. Birimler (mm), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.

## DOM-425 — malzeme verim grubu karşılaştırmasında tanımlayıcı-güvenli uç kopyalama

`projectQuoteRevision.ts` `compareProjectQuoteRevisionMaterialYieldGroups`, iki snapshot ucunu da alan okumadan önce own-data tanımlayıcılarıyla derin kopyalar (250.000 düğüm bütçesi, 64 derinlik tavanı; standart prototipler, yoğun diziler, sembol anahtar yok; accessor/enumerable-olmayan/sparse/genişletilmiş/sınıf/döngüsel girdiler hiç getter çalıştırılmadan bloklanır; DOM-336..424 deseni) ve yalnızca kopyalar karşılaştırmaya ve dönen satır snapshot'larına akar. Böylece sparse `partIds` artık yanlışlıkla değişmemiş raporlanamaz; materialId + 0.1 mm kalınlık kimliği, değişen-alan sırası, v2 adet farkı ve legacy v1 bilinmeyen adet korunur. Kabul/test: DOM-425 regresyonu accessor düzeylerinde sıfır getter çalışmasıyla bloklamayı ve yoğun geçerli karşılaştırmayı doğrular. Birimler (mm/m²), miktarlar, fiyatlar, donanım toplamları değişmez, CNC çıkarımı yapılmaz.
