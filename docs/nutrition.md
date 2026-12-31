# Beslenme bölümü: tasarım notu

Durum (2026-12-30): `feature/beslenme` dalında (iki depoda da). Sunucu ve 250 yemeklik liste yazıldı (V47, V48); öğrenci ve hoca ekranları yazıldı. Sırada gizlilik metni ve telefonda deneme.

## Amaç

Öğrenci bir hesaplama sihirbazının yardımıyla günlük kalori hedefini belirler ve yediğini kaydeder. Hocası hedefi onaylar ya da kendisi koyar ve gidişatı görür.
Hoca yemek listesi ya da diyet yazmaz. Arayüzde "diyet" yerine "beslenme", "hedef" ve "takip" denir (kişiye özel diyet yazmak diyetisyenlik alanına girebilir, hukukçuya sorulacak).

## Kararlaştırıldı

### Ekranlar
- **Beslenme sekmesi** yalnızca öğrencide. Hoca, öğrenci sayfasındaki "Beslenme" satırından görür (hocada zaten 4-5 sekme var). Kendisi de öğrenci olan hoca kendi beslenmesine Özetim'den girer.
- **Hesaplama sihirbazı:** hedef (kilo ver / koru / kilo al) → boy, kilo, yaş, cinsiyet (bilinenler dolu gelir) → hareket düzeyi → kısa sağlık soruları → kalori ve protein önerisi. Öğrenci öneriyi değiştirip kaydedebilir, sihirbazı sonra yeniden açabilir.
- **Günlük ekran:** üstte alınan / hedef kalori ve protein, altında öğünler ve "Yemek ekle".
- **Yemek ekleme:** yemek aranır, gram ya da porsiyon yazılır, kalori kendiliğinden hesaplanır.

### Yemekler
- 250 hazır yemek: kalori, protein, karbonhidrat, yağ, porsiyon. Önce USDA FoodData Central, ev yemekleri malzemelerinden hesaplanır, USDA'da birebir olmayan 36 Türk gıdası TürKomp'tan. Her yemeğin kaynağı `foods.source` ve `source_ref`'te. Liste ve tarifler `pt-server/scripts/foods/`.
- Liste sunucuda durur (hazır egzersizler gibi migration ile eklenir); yeni yemek eklemek uygulama güncellemesi istemez.
- Değerler 100 gram üzerinden saklanır, porsiyonlar bunun üstüne tanımlanır (ör. "1 kase = 250 g").
- Değerler arayüzde "yaklaşık" diye belirtilir.
- Öğrenci listede olmayan yemeği adı ve kalorisiyle kendisi ekleyebilir.
- Hazır yemeğin değerini yanlış bulan öğrenci düzeltebilir; bu yalnızca kendi kopyasını etkiler, ortak liste değişmez.

### Profil ve kalori hesabı
- Cinsiyet, doğum tarihi ve boyun yeri profildir: varsa sorulmaz, eksikse sihirbaz bir kez sorar ve profile yazar. Kilo sık değiştiği için dolu gelir ama görünür kalır.
- Yeni sorular: hedef, günlük hareket düzeyi ve sağlık soruları.
- Formül Mifflin-St Jeor: `10 × kg + 6,25 × cm − 5 × yaş + 5` (erkek) ya da `− 161` (kadın), sonuç hareket katsayısıyla çarpılır, hedefe göre azaltılır ya da artırılır.
- Hesap bir öneridir; öğrenci kabul eder ya da kendi hedefini yazar.

### Hedefi kim koyar?
- Hedefi öğrenci ya da hocası koyar. Hocanın koyduğu hedef onay istemez.
- Öğrencinin koyduğu hedef hocanın onayına gider. Onay beklerken de geçerlidir, yanında "Hocan henüz onaylamadı" yazar.
- Hocası olmayan öğrencide onay yoktur.
- Hocanın hedef koyması ve onaylaması sunucuda tek ayarla kapatılabilir. Hukukçunun cevabı yayından önce gelmeli; olumsuzsa ayar kapatılır, hoca yalnızca görür.
- Her hedefte değer, kimin girdiği, onay durumu, onaylayan ve tarihler saklanır; yeni hedef eskisini silmez.

### Kim ne görür?
- Takip eden hoca hedefi her zaman görür (onay için gerekli); günlük toplamları ve öğünleri yalnızca öğrenci izin verirse görür.
- Salon yöneticisi beslenme bilgisini görmez. İleride eklenirse öğrencinin ayrı izni ve gizlilik metninin güncellenmesi gerekir.

### Diyetisyen (ilk sürümde yok)
- İhtiyaç olursa ayrı bir rol ve ayrı ekranlar olarak eklenir. O zamana kadar diyetisyenle çalışan öğrenci, ondan aldığı hedefi kendisi girer.
- Eklenirse `relationships` tablosuna konmaz, ayrı bir diyetisyen-danışan tablosu açılır: ders, paket, program, takvim ve salona görünme yetkileri `relationships.trainer_id`'ye dayanır.
- Diploma kontrolü gerekir. Hem hoca hem diyetisyen varsa diyetisyenin hedefi geçerli olur.

### Kilo girişi ve onay
- Kilonun tek geçmişi Ölçümler'dir (`body_measurements`). Öğrenci Beslenme ayarlarından, sihirbazdan ya da Ölçümler ekranından girer; çalıştığı bütün hocalar görür. Aynı gün yeniden girerse kendi kaydı düzelir.
- Eski ölçümlerin hesapları o günün kilosuyla kalır.
- Öğrenci kilosunu kendisi girebilir. Kayıt hemen görünür, "Öğrenci girdi" etiketi taşır, onay beklemez.
- Kilo onay istemez; onay yalnızca hedef içindir.
- Kilo belirgin değişirse (2-3 kg) hedefi koyana (öğrenci ya da hoca) "Hedef güncellensin mi?" diye sorulur; o zamana kadar eski hedef geçerlidir. Hedefi eski hoca koyduysa takip eden yeni hocaya, takip eden hoca yoksa öğrenciye sorulur.
- Öğrencinin girdiği kilo hocanın ölçümünü değiştirmez ve silmez. Hesapta en yeni kilo kullanılır, kimin girdiği yazar.
- Olağan dışı girişte (ör. bir haftada 10 kg fark) öğrenciye "Doğru mu?" diye sorulur.

### Hoca ve görünürlük
- Birden fazla hocada da tek hedef olur; öğrenci beslenmesini hangi hocanın takip edeceğini seçer, onay ona gider.
- Hocayla çalışma bitince hoca yeni kayıtları göremez; öğrenci kendi geçmişini görmeye devam eder.

### Kayıt
- Öğünler: kahvaltı, öğle, akşam, ara öğün.
- Son yenenler ve "dünü kopyala"; bir kayıt 10-15 saniyeyi geçmemeli.
- Porsiyonlar günlük dille ("1 kepçe", "1 dilim"), gram da girilebilir.
- Yemeğin değerleri kayda kopyalanır; yemek sonradan düzeltilse de geçmiş günler değişmez.
- Geçmiş güne kayıt eklenebilir (en fazla 30 gün).

### Hedef
- Hareket katsayıları: az 1,2 / hafif 1,375 / orta 1,55 / çok 1,725. Hedefe göre: ver %15 eksik, koru aynı, al %10 fazla. Protein kilo başına 1,6 g.
- Cinsiyeti "diğer" olanda kadın ve erkek formülünün ortası kullanılır.
- Hocanın onay ekranında "Onayla" ve "Değiştir" vardır, "Reddet" yoktur. Hocayla çalışma bitince hedef geçerli kalır, onay istenmez.
- Kalori, protein, yağ ve karbonhidrat birlikte önerilir, kaydedilir ve onaylanır. Yağ kalorinin %30'u; karbonhidrat saklanmaz, kalan kaloridir (protein ve karbonhidrat 4, yağ 9 kcal/g), böylece toplam hep kaloriyi tutar. Ekranda karbonhidrat da yazılabilir: o değişince kalori, diğerleri değişince karbonhidrat kendiliğinden değişir.
- İlk kurulum sihirbazla yapılır (sağlık soruları orada). Sonra öğrenci Beslenme ayarlarında "Elle değiştir" ile kalori, protein ve yağı yazar, "Önerilene dön" güncel öneriyi getirir. Hoca da aynı alanları değiştirir. Alt sınır ve onay elle girişte de geçerlidir; aynı değerler yeniden onaya gitmez.
- Günlük ekranda çubuk yalnızca kalori ve proteinde; karbonhidrat ve yağ "35 / 213 g" yazar.
- Antrenman kalorisi ayrıca eklenmez (hareket düzeyi zaten içerir).
- Hedef aşılınca suçlayıcı dil ve kırmızı uyarı yok: "Hedefin 200 kcal üstünde".

### Güvenlik
- Hedefin bir alt sınırı olur; kim koyarsa koysun altına inemez. Geçici değerler: kadın 1.200, erkek 1.500, diğer 1.350; yayından önce uzmana doğrulatılacak.
- 18 yaş altı, hamilelik, emzirme, yeme bozukluğu ya da ilgili hastalıkta hedef verilmez, hoca da koyamaz (yemek kaydı yapılabilir); doktora ya da diyetisyene yönlendirilir.
- Beden kitle indeksi 18,5'in altındaysa kilo verme hedefi önerilmez.
- Sekmeyi gizleme ayarı yok: hedef belirlenene kadar sekme yalnızca sihirbazı tanıtır, bildirim göndermez.
- Öğrenci Beslenme ekranından "Takibi bırak" diyebilir: hedef ve bildirimler durur, sekme başlangıç haline döner, geçmiş silinmez.

### Gizlilik ve mağaza
- Beslenme kaydı sağlık verisi gibi ele alınır: sağlık verisi rızası yoksa bölüm açılmaz.
- Gizlilik metninin taslağı ve hukukçu soruları: `docs/privacy-draft.md`. Metin 2026-12-31 sürümüyle uygulamaya, web sayfasına ve `pt-server` `privacy.json`'a işlendi; hukukçu onayı bekleniyor.
- "Hesabımı sil" beslenme kayıtlarını, hedefleri ve öğrencinin eklediği yemekleri de siler.
- Hesabın yönteminin kaynağı uygulamada gösterilir; mağaza veri beyanları güncellenir (kurallar o tarihte yeniden kontrol edilecek).
- Büyük özellik olduğu için `eas update` ile değil, mağaza sürümüyle çıkar.

## İlk sürümde yok

"Uydum / Kısmen / Uymadım" işareti, hatırlatma bildirimi, barkod, öğün fotoğrafı, ayrıntılı grafikler, hocanın yemek listesi yazması, diyetisyen rolü.

## Yayından önce

- [ ] Canlıda hoca yetkisi kapalı başlar; hukukçu onaylarsa sunucuda `NUTRITION_TRAINER_TARGETS=true`
- [ ] 3-5 hocaya beslenmeyi şu an nasıl takip ettiklerini sor
- [ ] Hukukçu (en geç yayından önce): "Spor eğitmeni, uygulama üzerinden öğrencisine günlük kalori ve protein hedefi verebilir ya da onaylayabilir mi?"
- [ ] Hukukçu (en geç yayından önce): beslenme verisi için KVKK metni
- [ ] Tarifleri ve porsiyon gramlarını gözden geçir (`pt-server/scripts/foods/recipes.txt`, `foods.txt`)
- [ ] TürKomp: ücretsiz kullanım için Bursa Gıda ve Yem Kontrol Merkez Araştırma Enstitüsü'nden yazılı izin al (bursagida@tarimorman.gov.tr); izin yoksa V48 çıkarılır
- [x] Uygulamada kaynak yaz: USDA FoodData Central ve TürKomp (günlük ekranın ve ayarların altında; TürKomp çıkarılırsa `lib/nutrition.ts` `FOOD_SOURCES` da değişir)
- [ ] Kalori alt sınırını uzmana doğrulat

Yayından önce 3-5 öğrenciyle iki hafta denenecek; ölçüt, iki hafta sonunda kaç kişinin hâlâ kayıt girdiği.
