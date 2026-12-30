# Beslenme bölümü: tasarım notu

Durum (2026-12-30): tasarım aşamasında, kod yazılmadı. Grup dersi işi bittikten sonra ayrı bir dalda başlanacak.

**Kararlaştırıldı** = kullanıcıyla konuşulup kabul edildi. **Öneri** = henüz tek tek onaylanmadı, başlamadan önce gözden geçirilecek.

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
- Başlangıçta yaklaşık 150 hazır yemek: kalori, protein, karbonhidrat, yağ, porsiyon.
- Liste sunucuda durur (hazır egzersizler gibi migration ile eklenir); yeni yemek eklemek uygulama güncellemesi istemez.
- Değerler 100 gram üzerinden saklanır, porsiyonlar bunun üstüne tanımlanır (ör. "1 kase = 250 g").
- Değerler arayüzde "yaklaşık" diye belirtilir.
- Öğrenci listede olmayan yemeği adı ve kalorisiyle kendisi ekleyebilir.
- Hazır yemeğin değerini yanlış bulan öğrenci düzeltebilir; bu yalnızca kendi kopyasını etkiler, ortak liste değişmez.

### Profil ve kalori hesabı
- Eldeki bilgiler (cinsiyet, doğum tarihi, boy, kilo) yeniden sorulmaz, yalnızca eksikler sorulur.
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
- Öğrenci kilosunu kendisi girebilir. Kayıt hemen görünür, "Öğrenci girdi" etiketi taşır, onay beklemez.
- Kilo onay istemez; onay yalnızca hedef içindir.
- Kilo belirgin değişirse (2-3 kg) hedefi koyana (öğrenci ya da hoca) "Hedef güncellensin mi?" diye sorulur; o zamana kadar eski hedef geçerlidir.
- Öğrencinin girdiği kilo hocanın ölçümünü değiştirmez ve silmez. Hesapta en yeni kilo kullanılır, kimin girdiği yazar.
- Olağan dışı girişte (ör. bir haftada 10 kg fark) öğrenciye "Doğru mu?" diye sorulur.

## Öneri

### Hoca ve görünürlük
- Birden fazla hocada da tek hedef olur; öğrenci beslenmesini hangi hocanın takip edeceğini seçer, onay ona gider.
- Hocayla çalışma bitince hoca yeni kayıtları göremez; öğrenci kendi geçmişini görmeye devam eder.

### Kayıt
- Öğün yazmak istemeyen için günlük "Uydum / Kısmen / Uymadım" seçeneği.
- Son yenenler ve "dünü kopyala"; bir kayıt 10-15 saniyeyi geçmemeli.
- Porsiyonlar günlük dille ("1 kepçe", "1 dilim"), gram da girilebilir.
- Yemeğin değerleri kayda kopyalanır; yemek sonradan düzeltilse de geçmiş günler değişmez.
- Geçmiş güne kayıt eklenebilir.
- Hatırlatma bildirimi varsayılan kapalı.

### Hedef
- Kaloriyle birlikte kiloya göre protein hedefi önerilir; ikisi birlikte kaydedilir, onay varsa birlikte onaylanır.
- Antrenman kalorisi ayrıca eklenmez (hareket düzeyi zaten içerir).
- Hedef aşılınca suçlayıcı dil ve kırmızı uyarı yok: "Hedefin 200 kcal üstünde".

### Güvenlik
- Hedefin bir alt sınırı olur; kim koyarsa koysun altına inemez. Sınır değeri uzmana danışılıp belirlenecek.
- 18 yaş altı, hamilelik, emzirme, yeme bozukluğu ya da ilgili hastalıkta otomatik hedef verilmez; doktora ya da diyetisyene yönlendirilir.
- Sekmeyi gizleme ayarı yok: hedef belirlenene kadar sekme yalnızca sihirbazı tanıtır, bildirim göndermez.
- Öğrenci Beslenme ekranından "Takibi bırak" diyebilir: hedef ve bildirimler durur, sekme başlangıç haline döner, geçmiş silinmez.

### Gizlilik ve mağaza
- Beslenme kaydı sağlık verisi gibi ele alınır: sağlık verisi rızası yoksa bölüm açılmaz.
- Gizlilik metni, `PRIVACY_VERSION`, web sayfası ve `pt-server` `privacy.json` birlikte güncellenir.
- "Hesabımı sil" beslenme kayıtlarını, hedefleri ve öğrencinin eklediği yemekleri de siler.
- Hesabın yönteminin kaynağı uygulamada gösterilir; mağaza veri beyanları güncellenir (kurallar o tarihte yeniden kontrol edilecek).
- Büyük özellik olduğu için `eas update` ile değil, mağaza sürümüyle çıkar.

## İlk sürümde yok

Barkod, öğün fotoğrafı, ayrıntılı grafikler, hocanın yemek listesi yazması, diyetisyen rolü.

## Başlamadan önce

- [ ] "Öneri" bölümünü onayla
- [ ] 3-5 hocaya beslenmeyi şu an nasıl takip ettiklerini sor
- [ ] Hukukçu (en geç yayından önce): "Spor eğitmeni, uygulama üzerinden öğrencisine günlük kalori ve protein hedefi verebilir ya da onaylayabilir mi?"
- [ ] Hukukçu (en geç yayından önce): beslenme verisi için KVKK metni
- [ ] Yemek değerlerinin kaynağını seç ve kullanım koşullarını kontrol et (adaylar: USDA, TürKomp)
- [ ] Kalori alt sınırını belirle

Yayından önce 3-5 öğrenciyle iki hafta denenecek; ölçüt, iki hafta sonunda kaç kişinin hâlâ kayıt girdiği.
