# Gizlilik metni taslağı: beslenme ve kişisel antrenman

Durum: taslak, hukukçu incelemesini bekliyor. Uygulamadaki metin (`src/lib/privacy.ts`, sürüm 2026-12-29) değişmedi.
Aşağıda yalnızca değişen yerler var; yazmayan bölümler aynı kalır. **[YENİ]** eklenen, **[DEĞİŞTİ]** eskisinin yerine geçen cümledir.

## 1. Metin değişiklikleri

### Hangi verileri işliyoruz?

**[YENİ]** "Antrenman" maddesinden sonra:

> • Kendi antrenmanlarınız: hocanızdan bağımsız olarak takviminize eklediğiniz antrenmanların günü, saati, süresi, egzersizleri ve girdiğiniz setler; kendiniz için yazdığınız programlar.

**[DEĞİŞTİ]** "Sağlık verileri" maddesi:

> • Sağlık verileri: kilo, boy, yağ oranı, çevre ve deri kıvrımı ölçüleri; sağlık formu (PAR-Q+) yanıtları; beslenme bilgileri. Bunlar özel nitelikli kişisel veri olarak korunur ve yalnızca açık rızanızla işlenir.
> • Beslenme bilgileri şunlardır: hedefiniz (kilo vermek, korumak, almak), günlük hareket düzeyiniz, kalori, protein, yağ ve karbonhidrat hedefiniz ile kimin belirlediği ve onayladığı, yediklerinizin adı, miktarı, öğünü ve günü, kendi eklediğiniz ya da düzelttiğiniz yemekler.
> • Beslenme hedefi hesaplanmadan önce hamilelik, emzirme, yeme bozukluğu ya da beslenmeyi etkileyen bir hastalık olup olmadığını sorarız. Yalnızca "en az biri var" ya da "yok" yanıtını saklarız; hangisi olduğunu sormaz ve kaydetmeyiz.

### Neden işliyoruz ve hukuki sebebi ne?

**[DEĞİŞTİ]** Birinci madde (sonuna "kendi antrenmanlarınızı kaydetmenizi sağlamak" eklendi):

> • Hesabınızı oluşturmak, hocalarla öğrencileri eşleştirmek, salon üyeliğini, dersleri, paketleri ve antrenmanları yönetmek, kendi antrenmanlarınızı kaydetmenizi sağlamak: sözleşmenin kurulması ve ifası (KVKK m. 5/2-c).

**[DEĞİŞTİ]** "Sağlık verileri" maddesi:

> • Sağlık verileri: açık rızanız (KVKK m. 6). Ölçümlerinizi ve sağlık formunuzu antrenmanınızın size uygun planlanması için, beslenme bilgilerinizi günlük hedefinizi hesaplamak ve yediklerinizi takip etmeniz için işleriz. Rıza vermezseniz ölçüm, sağlık formu ve beslenme kaydedilemez; uygulamanın geri kalanını kullanmaya devam edersiniz.

**[YENİ]** Bölümün sonuna:

> • Beslenme hedefi; boy, kilo, yaş, cinsiyet, hareket düzeyi ve hedefinizden genel bir formülle kendiliğinden hesaplanan bir öneridir, değiştirebilirsiniz. 18 yaşından küçükseniz ya da sağlık sorusuna "en az biri var" derseniz hedef verilmez. Bu hesap tıbbi tavsiye ya da kişiye özel diyet değildir.

### Verilerinizi kimler görür?

**[YENİ]** "Birden fazla hocayla çalışıyorsanız" maddesinden sonra:

> • Beslenmeniz: yalnızca beslenmenizi takip etmesi için seçtiğiniz hoca görür. Bu hoca günlük hedefinizi, onay durumunu ve hedef konduğundan beri belirgin kilo değişiminizi görür; size hedef verilemiyorsa bunu görür, nedenini görmez. Yediklerinizi ve günlük toplamlarınızı, izin vermeden önceki günler dahil, ancak siz izin verirseniz görür. İzni istediğiniz zaman geri alabilirsiniz. Takibi bıraktığınızda ya da çalışmanız bittiğinde hoca bunları artık göremez.
> • Girdiğiniz kilo ölçümlerinize yazılır; çalışması süren her hocanız görür.
> • Kendi antrenmanlarınız: yalnızca siz görürsünüz. İzin verdiğiniz hoca son 30 günü ve önümüzdeki 14 günü görür, değiştiremez. İzin her hoca için ayrıdır ve istediğiniz zaman geri alabilirsiniz.

**[DEĞİŞTİ]** "Salon yönetimi" maddesindeki "Ölçümleriniz, sağlık formunuz ve antrenmanlarınız salon yönetimine gösterilmez." cümlesi:

> Ölçümleriniz, sağlık formunuz, beslenmeniz, derslerdeki ve kendi eklediğiniz antrenmanlarınız salon yönetimine gösterilmez.

### Ne kadar süre saklıyoruz?

**[DEĞİŞTİ]** Silinenlerin sayıldığı cümle:

> Hesabınızı Profil ekranından silebilirsiniz: e-posta, telefon, doğum tarihi, cinsiyet, boy, ölçümleriniz, sağlık formunuz, beslenme bilgileriniz, kendi antrenmanlarınız ve hocalarınızın sizin için tuttuğu notlar silinir. Yazdığınız programlar, adınız "(hesap silindi)" ekiyle kalacak şekilde saklanır.

**[DEĞİŞTİ]** Rızanın geri alındığı cümle:

> Sağlık verileri için verdiğiniz açık rızayı Profil ekranından geri alabilirsiniz; bu durumda boyunuz, ölçümleriniz, sağlık formunuz ve beslenme bilgileriniz silinir.

**[YENİ]** Bölümün sonuna:

> Beslenme takibini bırakmak kayıtlarınızı silmez: hedefiniz kapanır, hocanız artık göremez, geçmişiniz size açık kalır. Silmek için kayıtları tek tek silebilir ya da sağlık verisi rızanızı geri alabilirsiniz (ölçümleriniz ve sağlık formunuz da silinir).

## 2. Uygulamadaki kısa metinler

**Açık rıza kutusu** (`src/components/privacy-gate.tsx`):

> Sağlık verilerimin (vücut ölçümleri, sağlık formu ve beslenme bilgileri) işlenmesine açık rıza veriyorum. İsteğe bağlı. Vermezsen ölçüm, sağlık formu ve beslenme kaydedilemez; sonra Profil'den değiştirebilirsin.

**Aynı ekrandaki özet**, salon cümlesinin sonu:

> … ölçümlerini, sağlık formunu, beslenmeni ve antrenmanlarını göremez.

**Hesap silme sayfası** (`PublicPages.kt` ve `cn-k.github.io/fitle/delete-account.html`), silinenler:

> E-posta, telefon, doğum tarihi, cinsiyet, boy, vücut ölçümleriniz, sağlık formunuz (PAR-Q+), beslenme bilgileriniz, kendi antrenmanlarınız ve hocalarınızın sizin için tuttuğu notlar silinir; aktif çalışmalarınız sona erer.

## 3. Kodda düzeltilmesi gerekenler

- [ ] Hesap silinince kişinin yazdığı programlar silinmiyor (`AccountService.kt`). Hocanın programı öğrencilerine atanmış olabileceği için kalması gerekebilir; hiçbir öğrenciye atanmamış programlar silinebilir. Silinirse yukarıdaki "Yazdığınız programlar…" cümlesi değişir.
- [ ] Metin değişince çıkan onay ekranında rıza kutusu, eskiden rıza vermiş kişide işaretli geliyor (`privacy-gate.tsx`). Rızanın kapsamı genişlediği için boş gelmeli. Ama boş bırakıp devam eden kişinin ölçümleri silinir; önce uyarı gösterilmeli.

## 4. Hukukçuya sorulacaklar

1. Eski açık rıza yalnızca "vücut ölçümleri ve sağlık formu" için alındı. Beslenme için yeniden rıza almamız gerekir mi, yoksa yeni metnin onaylanması yeter mi?
2. Beslenme için ölçümlerden ayrı bir rıza kutusu gerekir mi? Şu an tek rıza hepsini kapsıyor; yalnızca beslenmeden vazgeçmek isteyen ölçümlerini de siliyor.
3. Yediklerinin listesi sağlık verisi sayılır mı? Biz öyle kabul ettik.
4. Kişisel antrenman kayıtları (ör. koşu süresi) sağlık verisi sayılır mı? Şu an rıza istemiyoruz, sözleşmenin ifasına dayandırıyoruz.
5. Hocanın hedef koyması ya da onaylaması, metinde "tıbbi tavsiye ya da kişiye özel diyet değildir" yazmasına rağmen sorun olur mu? Olursa hedefin hoca tarafından onaylandığını anlatan kısımlar çıkar.
6. 18 yaş altındakilerin yemek kaydı ve açık rızası için veli onayı gerekir mi?
7. Eskiden kalanlar: yurt dışına aktarımın dayanağı (KVKK m. 9) ve veri sorumlusunun açık adresi.

## 5. Onaylandıktan sonra değişecek yerler

- [ ] `src/lib/privacy.ts` metin ve `PRIVACY_VERSION` (herkesten yeniden onay istenir)
- [ ] `src/components/privacy-gate.tsx` rıza kutusu ve özet
- [ ] `pt-server` `src/main/resources/privacy.json` ve `web/PublicPages.kt` hesap silme sayfası
- [ ] `cn-k.github.io/fitle` `privacy.html` ve `delete-account.html`
- [ ] Soru 1'in cevabına göre: eski rızası olanlara beslenmeden önce yeniden sormak
