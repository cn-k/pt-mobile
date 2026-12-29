# Beslenme bölümü: tasarım notu

Durum (2026-12-29): tasarım aşamasında, kod yazılmadı. Grup dersi işi bittikten sonra ayrı bir dalda başlanacak.

**Kararlaştırıldı** = kullanıcıyla konuşulup kabul edildi. **Öneri** = henüz tek tek onaylanmadı, başlamadan önce gözden geçirilecek.

## Amaç

Hoca günlük kalori hedefini belirler, öğrenci yediğini kaydeder, hoca gidişatı görür.
Hoca yemek listesi ya da diyet yazmaz. Arayüzde "diyet" yerine "beslenme", "hedef" ve "takip" denir (kişiye özel diyet yazmak diyetisyenlik alanına girebilir, hukukçuya sorulacak).

## Kararlaştırıldı

### Yemekler
- Başlangıçta yaklaşık 150 hazır yemek: kalori, protein, karbonhidrat, yağ, porsiyon.
- Liste sunucuda durur (hazır egzersizler gibi migration ile eklenir); yeni yemek eklemek uygulama güncellemesi istemez.
- Değerler arayüzde "yaklaşık" diye belirtilir.
- Öğrenci listede olmayan yemeği adı ve kalorisiyle kendisi ekleyebilir.

### Profil ve kalori hesabı
- Eldeki bilgiler (cinsiyet, doğum tarihi, boy, kilo) yeniden sorulmaz, yalnızca eksikler sorulur.
- Yeni sorular: günlük hareket düzeyi ve hedef (kilo ver / koru / kilo al).
- Formül Mifflin-St Jeor: `10 × kg + 6,25 × cm − 5 × yaş + 5` (erkek) ya da `− 161` (kadın), sonuç hareket katsayısıyla çarpılır, hedefe göre azaltılır ya da artırılır.
- Hesap bir öneridir; hoca onaylayınca ya da değiştirince geçerli olur.

### Kilo girişi ve onay
- Öğrenci kilosunu kendisi girebilir. Kayıt hemen görünür, "Öğrenci girdi" etiketi taşır, onay beklemez.
- Hoca kiloyu değil kalori hedefini onaylar. Onaya kadar öğrenci öneriyi "Hoca onayı bekliyor" notuyla görür.
- Sonraki kilo girişleri onay istemez. Kilo belirgin değişirse (2-3 kg) hocaya "Hedef güncellensin mi?" diye sorulur; o zamana kadar eski hedef geçerlidir.
- Öğrencinin girdiği kilo hocanın ölçümünü değiştirmez ve silmez. Hesapta en yeni kilo kullanılır, kimin girdiği yazar.
- Olağan dışı girişte (ör. bir haftada 10 kg fark) öğrenciye "Doğru mu?" diye sorulur.

## Öneri

### Hoca ve görünürlük
- Birden fazla hocada tek hedef olur; öğrenci beslenmesini hangi hocanın takip edeceğini seçer.
- Bölüm öğrenci bazında açılır, varsayılan kapalıdır.
- Hoca günlük toplamları görür; öğün ayrıntısını öğrenci isterse açar.
- Hocayla çalışma bitince hoca yeni kayıtları göremez; öğrenci kendi geçmişini görmeye devam eder.

### Kayıt
- Öğün yazmak istemeyen için günlük "Uydum / Kısmen / Uymadım" seçeneği.
- Son yenenler ve "dünü kopyala"; bir kayıt 10-15 saniyeyi geçmemeli.
- Porsiyonlar günlük dille ("1 kepçe", "1 dilim"), gram da girilebilir.
- Yemeğin değerleri kayda kopyalanır; yemek sonradan düzeltilse de geçmiş günler değişmez.
- Geçmiş güne kayıt eklenebilir.
- Hatırlatma bildirimi varsayılan kapalı.

### Hedef
- Kaloriyle birlikte kiloya göre protein hedefi önerilir, hoca ikisini birlikte onaylar.
- Antrenman kalorisi ayrıca eklenmez (hareket düzeyi zaten içerir).
- Hedef aşılınca suçlayıcı dil ve kırmızı uyarı yok: "Hedefin 200 kcal üstünde".

### Güvenlik
- Hedefin bir alt sınırı olur; hoca da altına inemez. Sınır değeri uzmana danışılıp belirlenecek.
- 18 yaş altı, hamilelik, emzirme, yeme bozukluğu ya da ilgili hastalıkta otomatik hedef verilmez; doktora ya da diyetisyene yönlendirilir.
- Öğrenci bölümü istediği an kapatabilir ve kalori sayılarını gizleyebilir.

### Gizlilik ve mağaza
- Beslenme kaydı sağlık verisi gibi ele alınır: sağlık verisi rızası yoksa bölüm açılmaz.
- Gizlilik metni, `PRIVACY_VERSION`, web sayfası ve `pt-server` `privacy.json` birlikte güncellenir.
- "Hesabımı sil" beslenme kayıtlarını, hedefleri ve öğrencinin eklediği yemekleri de siler.
- Hesabın yönteminin kaynağı uygulamada gösterilir; mağaza veri beyanları güncellenir (kurallar o tarihte yeniden kontrol edilecek).
- Büyük özellik olduğu için `eas update` ile değil, mağaza sürümüyle çıkar.

## İlk sürümde yok

Barkod, öğün fotoğrafı, ayrıntılı grafikler, hocanın yemek listesi yazması.

## Başlamadan önce

- [ ] "Öneri" bölümünü onayla
- [ ] 3-5 hocaya beslenmeyi şu an nasıl takip ettiklerini sor
- [ ] Hukukçu: hocanın kalori hedefi vermesi, KVKK metni
- [ ] Yemek değerlerinin kaynağını seç ve kullanım koşullarını kontrol et (adaylar: USDA, TürKomp)
- [ ] Kalori alt sınırını belirle

Yayından önce 3-5 öğrenciyle iki hafta denenecek; ölçüt, iki hafta sonunda kaç kişinin hâlâ kayıt girdiği.
